-- Preserve historical rows; exclude unverified global tags from ranking.
-- Manual editorial assertions are treated as unweighted signals because the
-- former inference upsert could inflate even a manual row. They are not facts.
-- Review likes/bookmarks retain author affinity, not a song preference.
-- Starter defaults are source context, never music-specific evidence. Existing
-- RPC signatures, SECURITY DEFINER principals, ACLs, cursors and budgets remain.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';

CREATE OR REPLACE FUNCTION public.get_recommended_review_ids(
  p_limit integer DEFAULT 8,
  p_cursor_score numeric DEFAULT NULL,
  p_cursor_created_at timestamp with time zone DEFAULT NULL,
  p_cursor_id uuid DEFAULT NULL
)
RETURNS TABLE (
  review_id uuid,
  score numeric,
  reason text,
  created_at timestamp with time zone
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
WITH viewer AS MATERIALIZED (
  SELECT auth.uid() AS user_id
),
bounded AS (
  SELECT greatest(1, least(coalesce(p_limit, 8), 30)) AS page_limit
),
candidate_budget AS (
  SELECT greatest(480, least(720, page_limit * 24)) AS candidate_limit
  FROM bounded
),
explicit_preferences AS (
  SELECT
    upt.tag_id,
    sum(upt.weight) AS preference_weight
  FROM public.user_preference_tags upt
  JOIN viewer v ON v.user_id = upt.user_id
  GROUP BY upt.tag_id
),
positive_entities AS (
  SELECT
    entity_id,
    sum(signal_weight) AS signal_weight
  FROM (
    SELECT r.entity_id, greatest(0.2, r.rating / 5.0) * 1.6 AS signal_weight
    FROM public.reviews r
    JOIN viewer v ON v.user_id = r.author_id
    WHERE r.rating >= 3.5

    UNION ALL

    SELECT li.entity_id, 1.25 AS signal_weight
    FROM public.entity_library_items li
    JOIN viewer v ON v.user_id = li.user_id
    WHERE li.item_type = 'library'
  ) signals
  GROUP BY entity_id
),
negative_entities AS (
  SELECT DISTINCT r.entity_id
  FROM public.reviews r
  JOIN viewer v ON v.user_id = r.author_id
  WHERE r.rating <= 2
),
inferred_preferences AS (
  SELECT
    ept.tag_id,
    sum(least(pe.signal_weight, 4) * 0.7) AS preference_weight
  FROM positive_entities pe
  JOIN public.entity_preference_tags ept ON ept.entity_id = pe.entity_id AND ept.source = 'manual'
  GROUP BY ept.tag_id
),
taste_profile AS (
  SELECT
    tag_id,
    least(sum(preference_weight), 6) AS preference_weight
  FROM (
    SELECT tag_id, preference_weight
    FROM explicit_preferences

    UNION ALL

    SELECT tag_id, preference_weight
    FROM inferred_preferences
  ) preferences
  GROUP BY tag_id
),
followed_authors AS (
  SELECT pf.following_id AS author_id
  FROM public.profile_follows pf
  JOIN viewer v ON v.user_id = pf.follower_id
),
affinity_authors AS (
  SELECT
    author_id,
    least(sum(signal_weight), 5) AS affinity_weight
  FROM (
    SELECT r.author_id, 1.15 AS signal_weight
    FROM public.review_likes rl
    JOIN public.reviews r ON r.id = rl.review_id
    JOIN viewer v ON v.user_id = rl.user_id
    WHERE r.author_id <> v.user_id

    UNION ALL

    SELECT r.author_id, 1.35 AS signal_weight
    FROM public.review_bookmarks rb
    JOIN public.reviews r ON r.id = rb.review_id
    JOIN viewer v ON v.user_id = rb.user_id
    WHERE r.author_id <> v.user_id
  ) authors
  GROUP BY author_id
),
candidate_reviews AS MATERIALIZED (
  SELECT r.*
  FROM public.reviews r
  CROSS JOIN viewer v
  WHERE v.user_id IS NOT NULL
    AND r.author_id <> v.user_id
    AND r.created_at >= now() - interval '365 days'
  ORDER BY r.created_at DESC, r.id DESC
  LIMIT (SELECT candidate_limit FROM candidate_budget)
),
entity_taste AS (
  SELECT
    r.id AS review_id,
    least(sum(tp.preference_weight), 6) AS entity_taste_score
  FROM candidate_reviews r
  JOIN public.entity_preference_tags ept ON ept.entity_id = r.entity_id AND ept.source = 'manual'
  JOIN taste_profile tp ON tp.tag_id = ept.tag_id
  GROUP BY r.id
),
author_taste AS (
  SELECT
    r.id AS review_id,
    least(sum(tp.preference_weight * upt.weight), 4) AS author_taste_score
  FROM candidate_reviews r
  JOIN public.user_preference_tags upt ON upt.user_id = r.author_id
  JOIN taste_profile tp ON tp.tag_id = upt.tag_id
  GROUP BY r.id
),
scored AS (
  SELECT
    r.id,
    r.author_id,
    r.entity_id,
    r.created_at,
    coalesce(et.entity_taste_score, 0) AS entity_taste_score,
    coalesce(at.author_taste_score, 0) AS author_taste_score,
    CASE WHEN fa.author_id IS NOT NULL THEN 1 ELSE 0 END AS follow_score,
    coalesce(pe.signal_weight, 0) AS familiar_entity_score,
    coalesce(aa.affinity_weight, 0) AS author_affinity_score,
    CASE WHEN ne.entity_id IS NOT NULL THEN 1 ELSE 0 END AS negative_entity_score,
    CASE
      WHEN char_length(trim(coalesce(r.body, ''))) >= 280 THEN 0.85
      WHEN char_length(trim(coalesce(r.body, ''))) >= 120 THEN 0.55
      WHEN nullif(trim(coalesce(r.body, '')), '') IS NOT NULL THEN 0.3
      WHEN nullif(trim(coalesce(r.title, '')), '') IS NOT NULL THEN 0.12
      ELSE 0
    END AS review_depth_score,
    (
      coalesce(et.entity_taste_score, 0) * 1.75
      + coalesce(at.author_taste_score, 0) * 0.9
      + CASE WHEN fa.author_id IS NOT NULL THEN 2.25 ELSE 0 END
      + least(coalesce(pe.signal_weight, 0), 4) * 1.15
      + coalesce(aa.affinity_weight, 0) * 0.6
      + greatest(0, r.rating - 3) * 0.22
      + ln(1 + greatest(r.likes_count, 0)) * 0.22
      + ln(1 + greatest(r.comments_count, 0)) * 0.24
      + (1 / (1 + greatest(extract(epoch FROM (now() - r.created_at)) / 86400, 0) / 21.0))
      - CASE WHEN ne.entity_id IS NOT NULL THEN 2.4 ELSE 0 END
    ) AS base_score
  FROM candidate_reviews r
  LEFT JOIN entity_taste et ON et.review_id = r.id
  LEFT JOIN author_taste at ON at.review_id = r.id
  LEFT JOIN followed_authors fa ON fa.author_id = r.author_id
  LEFT JOIN positive_entities pe ON pe.entity_id = r.entity_id
  LEFT JOIN affinity_authors aa ON aa.author_id = r.author_id
  LEFT JOIN negative_entities ne ON ne.entity_id = r.entity_id
),
diversified AS (
  SELECT
    scored.*,
    row_number() OVER (
      PARTITION BY scored.author_id
      ORDER BY (scored.base_score + scored.review_depth_score) DESC, scored.created_at DESC, scored.id DESC
    ) AS author_rank,
    row_number() OVER (
      PARTITION BY scored.entity_id
      ORDER BY (scored.base_score + scored.review_depth_score) DESC, scored.created_at DESC, scored.id DESC
    ) AS entity_rank
  FROM scored
),
finalized AS (
  SELECT
    d.id,
    d.created_at,
    round(greatest(
      d.base_score
      + d.review_depth_score
      - greatest(d.author_rank - 1, 0) * 0.55
      - greatest(d.entity_rank - 1, 0) * 0.95,
      0
    )::numeric, 4) AS final_score,
    CASE
      WHEN d.entity_taste_score >= greatest(
        d.author_taste_score,
        d.follow_score,
        d.familiar_entity_score,
        d.author_affinity_score,
        0.01
      ) THEN 'entity_taste'
      WHEN d.author_taste_score > 0 THEN 'taste_match'
      WHEN d.follow_score > 0 THEN 'following'
      WHEN d.familiar_entity_score > 0 THEN 'familiar_entity'
      WHEN d.author_affinity_score > 0 THEN 'author_affinity'
      ELSE 'popular_recent'
    END AS reason
  FROM diversified d
)
SELECT
  f.id AS review_id,
  f.final_score AS score,
  f.reason,
  f.created_at
FROM finalized f
CROSS JOIN bounded b
WHERE (
    p_cursor_score IS NULL
    OR f.final_score < p_cursor_score
    OR (
      f.final_score = p_cursor_score
      AND p_cursor_created_at IS NOT NULL
      AND f.created_at < p_cursor_created_at
    )
    OR (
      f.final_score = p_cursor_score
      AND p_cursor_created_at IS NOT NULL
      AND f.created_at = p_cursor_created_at
      AND p_cursor_id IS NOT NULL
      AND f.id < p_cursor_id
    )
  )
ORDER BY f.final_score DESC, f.created_at DESC, f.id DESC
LIMIT (SELECT page_limit + 1 FROM bounded);
$$;

CREATE OR REPLACE FUNCTION public.get_starter_tracks_for_surface(
  p_limit integer DEFAULT 6,
  p_surface text DEFAULT 'home',
  p_context_key text DEFAULT NULL,
  p_exclude_provider_ids text[] DEFAULT '{}'::text[]
)
RETURNS TABLE (
  id uuid,
  provider text,
  provider_id text,
  type public.entity_type,
  title text,
  artist_name text,
  cover_url text,
  deezer_url text,
  prompt text,
  editorial_note text,
  collection_slug text,
  collection_title text,
  matched_tag_count integer,
  score numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
WITH bounded AS (
  SELECT
    greatest(1, least(coalesce(p_limit, 6), 12)) AS page_limit,
    left(coalesce(nullif(btrim(lower(p_surface)), ''), 'home'), 48) AS surface,
    left(coalesce(nullif(btrim(lower(p_context_key)), ''), 'global'), 120) AS context_key,
    coalesce(p_exclude_provider_ids, '{}'::text[]) AS excluded_provider_ids,
    auth.uid() AS viewer_id
),
lane_config AS (
  SELECT
    bounded.page_limit,
    greatest(
      1,
      least(4, ceiling(bounded.page_limit::numeric / 3)::integer)
    ) AS source_quota
  FROM bounded
),
viewer_tags AS (
  SELECT
    upt.tag_id,
    greatest(upt.weight, 0.1) AS preference_weight
  FROM public.user_preference_tags upt
  CROSS JOIN bounded
  WHERE bounded.viewer_id IS NOT NULL
    AND upt.user_id = bounded.viewer_id
),
active_source_items AS (
  SELECT
    item.starter_track_id,
    min(item.source_position) AS source_position,
    max(item.last_seen_at) AS last_seen_at
  FROM public.starter_source_items item
  JOIN public.starter_sources source
    ON source.id = item.source_id
    AND source.is_active
  WHERE item.status = 'synced'
    AND item.starter_track_id IS NOT NULL
    AND item.removed_at IS NULL
  GROUP BY item.starter_track_id
),
track_taste AS (
  SELECT
    stt.starter_track_id,
    count(DISTINCT vt.tag_id)::integer AS matched_tag_count,
    sum(vt.preference_weight * stt.weight)::numeric AS taste_score
  FROM public.starter_track_tags stt
  JOIN public.starter_tracks st ON st.id = stt.starter_track_id
  JOIN viewer_tags vt ON vt.tag_id = stt.tag_id
  JOIN public.preference_tags pt ON pt.id = stt.tag_id
  WHERE NOT EXISTS (
    SELECT 1 FROM catalog_private.starter_default_quarantine q
    WHERE q.provider = st.provider AND q.provider_id = st.provider_id AND q.type = st.type
      AND (q.tag_id = stt.tag_id OR q.tag_slug = pt.slug)
  )
  GROUP BY stt.starter_track_id
),
published_collections AS (
  SELECT
    eci.starter_track_id,
    (array_agg(ec.slug ORDER BY ec.sort_order, eci.position))[1] AS collection_slug,
    (array_agg(ec.title ORDER BY ec.sort_order, eci.position))[1] AS collection_title,
    min(eci.position) AS editorial_position
  FROM public.editorial_collection_items eci
  JOIN public.editorial_collections ec
    ON ec.id = eci.collection_id
    AND ec.is_published
  GROUP BY eci.starter_track_id
),
ranked AS (
  SELECT
    st.id,
    collection.collection_slug,
    collection.collection_title,
    coalesce(taste.matched_tag_count, 0) AS matched_tag_count,
    (
      coalesce(taste.taste_score, 0)
      + CASE WHEN st.is_featured THEN 0.35 ELSE 0 END
      + CASE WHEN collection.starter_track_id IS NOT NULL THEN 0.2 ELSE 0 END
      + CASE WHEN source_item.starter_track_id IS NOT NULL THEN 0.08 ELSE 0 END
    )::numeric AS base_score,
    (
      get_byte(
        decode(
          substr(
            md5(
              st.id::text
              || ':'
              || coalesce(bounded.viewer_id::text, 'anon')
              || ':'
              || bounded.surface
              || ':'
              || bounded.context_key
              || ':'
              || current_date::text
            ),
            1,
            2
          ),
          'hex'
        ),
        0
      )::numeric / 255.0
    ) AS rotation_score,
    (
      get_byte(
        decode(
          substr(
            md5(
              st.id::text
              || ':source:'
              || coalesce(bounded.viewer_id::text, 'anon')
              || ':'
              || bounded.surface
              || ':'
              || bounded.context_key
              || ':'
              || current_date::text
            ),
            1,
            2
          ),
          'hex'
        ),
        0
      )::numeric / 255.0
    ) AS source_rotation_score,
    CASE
      WHEN bounded.surface IN ('track', 'profile', 'review') THEN 0.45
      WHEN bounded.surface IN ('studio', 'search', 'saved', 'notifications', 'activity', 'home') THEN 0.28
      ELSE 0.18
    END AS rotation_weight,
    coalesce(
      collection.editorial_position,
      st.sort_order
    ) AS editorial_position,
    source_item.source_position,
    source_item.last_seen_at AS source_last_seen_at,
    (source_item.starter_track_id IS NOT NULL) AS has_active_source,
    st.is_featured,
    st.sort_order,
    st.created_at
  FROM public.starter_tracks st
  CROSS JOIN bounded
  LEFT JOIN track_taste taste
    ON taste.starter_track_id = st.id
  LEFT JOIN published_collections collection
    ON collection.starter_track_id = st.id
  LEFT JOIN active_source_items source_item
    ON source_item.starter_track_id = st.id
  WHERE st.is_active
    AND NOT (st.provider_id = ANY(bounded.excluded_provider_ids))
    AND NOT EXISTS (
      SELECT 1
      FROM public.entities reviewed_entity
      JOIN public.reviews viewer_review
        ON viewer_review.entity_id = reviewed_entity.id
      WHERE bounded.viewer_id IS NOT NULL
        AND viewer_review.author_id = bounded.viewer_id
        AND reviewed_entity.provider = st.provider
        AND reviewed_entity.provider_id = st.provider_id
        AND reviewed_entity.type = st.type
    )
),
scored_base AS (
  SELECT
    ranked.*,
    (ranked.base_score + ranked.rotation_score * ranked.rotation_weight)::numeric AS score,
    (
      ranked.base_score * 0.45
      + ranked.source_rotation_score * 0.55
    )::numeric AS source_score
  FROM ranked
),
scored AS (
  SELECT
    scored_base.*,
    row_number() OVER (
      ORDER BY
        scored_base.score DESC,
        scored_base.matched_tag_count DESC,
        scored_base.is_featured DESC,
        scored_base.editorial_position ASC,
        scored_base.sort_order ASC,
        scored_base.created_at DESC,
        scored_base.id DESC
    ) AS personalized_rank,
    row_number() OVER (
      PARTITION BY scored_base.has_active_source
      ORDER BY
        scored_base.source_score DESC,
        scored_base.source_position ASC NULLS LAST,
        scored_base.source_last_seen_at DESC NULLS LAST,
        scored_base.created_at DESC,
        scored_base.id DESC
    ) AS source_rank
  FROM scored_base
),
selected AS (
  SELECT
    scored.*,
    1 AS lane_priority,
    (scored.source_rank * 3) AS lane_order
  FROM scored
  CROSS JOIN lane_config
  WHERE scored.has_active_source
    AND scored.source_rank <= lane_config.source_quota

  UNION ALL

  SELECT
    scored.*,
    2 AS lane_priority,
    (
      scored.personalized_rank
      + floor((scored.personalized_rank - 1)::numeric / 2)::integer
    ) AS lane_order
  FROM scored
  CROSS JOIN lane_config
  WHERE scored.personalized_rank <= lane_config.page_limit + lane_config.source_quota
),
deduped AS (
  SELECT DISTINCT ON (selected.id)
    selected.*
  FROM selected
  ORDER BY
    selected.id,
    selected.lane_priority ASC,
    selected.score DESC
)
SELECT
  deduped.id,
  st.provider,
  st.provider_id,
  st.type,
  st.title,
  st.artist_name,
  st.cover_url,
  st.deezer_url,
  st.prompt,
  st.editorial_note,
  deduped.collection_slug,
  deduped.collection_title,
  deduped.matched_tag_count,
  deduped.score
FROM deduped
JOIN public.starter_tracks st ON st.id = deduped.id
ORDER BY
  deduped.lane_order ASC,
  deduped.score DESC,
  deduped.id DESC
LIMIT (SELECT page_limit FROM bounded);
$$;

CREATE OR REPLACE FUNCTION public.get_starter_tracks(
  p_limit integer DEFAULT 6
)
RETURNS TABLE (
  id uuid,
  provider text,
  provider_id text,
  type public.entity_type,
  title text,
  artist_name text,
  cover_url text,
  deezer_url text,
  prompt text,
  editorial_note text,
  collection_slug text,
  collection_title text,
  matched_tag_count integer,
  score numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
WITH bounded AS (
  SELECT greatest(1, least(coalesce(p_limit, 6), 12)) AS page_limit
),
viewer_tags AS (
  SELECT
    upt.tag_id,
    greatest(upt.weight, 0.1) AS preference_weight
  FROM public.user_preference_tags upt
  WHERE upt.user_id = auth.uid()
),
scored AS (
  SELECT
    st.id,
    st.provider,
    st.provider_id,
    st.type,
    st.title,
    st.artist_name,
    st.cover_url,
    st.deezer_url,
    st.prompt,
    st.editorial_note,
    (
      array_agg(ec.slug ORDER BY ec.sort_order, eci.position)
        FILTER (WHERE ec.id IS NOT NULL)
    )[1] AS collection_slug,
    (
      array_agg(ec.title ORDER BY ec.sort_order, eci.position)
        FILTER (WHERE ec.id IS NOT NULL)
    )[1] AS collection_title,
    count(DISTINCT vt.tag_id)::integer AS matched_tag_count,
    (
      coalesce(sum(vt.preference_weight * stt.weight), 0)
      + CASE WHEN st.is_featured THEN 0.35 ELSE 0 END
      + CASE WHEN bool_or(ec.id IS NOT NULL) THEN 0.2 ELSE 0 END
    )::numeric AS score,
    coalesce(
      min(eci.position) FILTER (WHERE ec.id IS NOT NULL),
      st.sort_order
    ) AS editorial_position,
    st.is_featured,
    st.sort_order,
    st.created_at
  FROM public.starter_tracks st
  LEFT JOIN public.starter_track_tags stt
    ON stt.starter_track_id = st.id
   AND NOT EXISTS (
    SELECT 1 FROM catalog_private.starter_default_quarantine q
    JOIN public.preference_tags pt ON pt.id = stt.tag_id
    WHERE q.provider = st.provider AND q.provider_id = st.provider_id AND q.type = st.type
      AND (q.tag_id = stt.tag_id OR q.tag_slug = pt.slug)
  )
  LEFT JOIN viewer_tags vt
    ON vt.tag_id = stt.tag_id
  LEFT JOIN public.editorial_collection_items eci
    ON eci.starter_track_id = st.id
  LEFT JOIN public.editorial_collections ec
    ON ec.id = eci.collection_id
    AND ec.is_published
  WHERE st.is_active
    AND NOT EXISTS (
      SELECT 1
      FROM public.entities reviewed_entity
      JOIN public.reviews viewer_review
        ON viewer_review.entity_id = reviewed_entity.id
      WHERE viewer_review.author_id = auth.uid()
        AND reviewed_entity.provider = st.provider
        AND reviewed_entity.provider_id = st.provider_id
        AND reviewed_entity.type = st.type
    )
  GROUP BY
    st.id,
    st.provider,
    st.provider_id,
    st.type,
    st.title,
    st.artist_name,
    st.cover_url,
    st.deezer_url,
    st.prompt,
    st.editorial_note,
    st.is_featured,
    st.sort_order,
    st.created_at
)
SELECT
  scored.id,
  scored.provider,
  scored.provider_id,
  scored.type,
  scored.title,
  scored.artist_name,
  scored.cover_url,
  scored.deezer_url,
  scored.prompt,
  scored.editorial_note,
  scored.collection_slug,
  scored.collection_title,
  scored.matched_tag_count,
  scored.score
FROM scored
CROSS JOIN bounded
ORDER BY
  scored.score DESC,
  scored.is_featured DESC,
  scored.editorial_position ASC,
  scored.sort_order ASC,
  scored.created_at DESC,
  scored.id DESC
LIMIT (SELECT page_limit FROM bounded);
$$;

COMMIT;
