-- R1.1: stop conflating a review author's taste with facts about a work.
-- Preserve every existing entity/preference-tag row. Old deployed servers can
-- still call the legacy inference RPC, but it has no privileges or side effects.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE OR REPLACE FUNCTION public.infer_entity_preference_tags_from_user(
  p_entity_id uuid,
  p_signal_weight numeric DEFAULT 0.45
)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$ SELECT 0::integer; $$;

REVOKE ALL ON FUNCTION public.infer_entity_preference_tags_from_user(uuid,numeric)
  FROM PUBLIC, anon, authenticated, service_role;
-- Backward compatible with old server code; no database reads or writes.
GRANT EXECUTE ON FUNCTION public.infer_entity_preference_tags_from_user(uuid,numeric)
  TO authenticated, service_role;

-- Record source-default provenance by canonical starter identity, independent
-- of mutable playlist links/defaults. There is deliberately no cascade to the
-- playlist, item, or tag: removing or reimporting a source cannot certify an
-- old default as independent curation. This is not a new ranking surface.
CREATE TABLE catalog_private.starter_default_quarantine (
  provider text NOT NULL,
  provider_id text NOT NULL,
  type public.entity_type NOT NULL,
  tag_slug text NOT NULL,
  tag_id uuid,
  PRIMARY KEY (provider, provider_id, type, tag_slug)
);
ALTER TABLE catalog_private.starter_default_quarantine ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON catalog_private.starter_default_quarantine FROM PUBLIC, anon, authenticated, service_role;

-- Exclude concurrent source edits between the historical snapshot and trigger installation.
LOCK TABLE public.starter_sources, public.starter_source_items IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO catalog_private.starter_default_quarantine
  (provider, provider_id, type, tag_slug, tag_id)
SELECT DISTINCT st.provider, st.provider_id, st.type, slug.value, pt.id
FROM public.starter_source_items item
JOIN public.starter_tracks st ON st.id = item.starter_track_id
JOIN public.starter_sources src ON src.id = item.source_id
CROSS JOIN LATERAL unnest(src.default_tag_slugs) slug(value)
LEFT JOIN public.preference_tags pt ON pt.slug = slug.value
WHERE slug.value IS NOT NULL
ON CONFLICT DO NOTHING;

-- Capture newly linked identities and changed defaults monotonically. Both
-- triggers are internal, owner-executed, and have no public RPC permissions.
CREATE FUNCTION catalog_private.capture_starter_item_defaults()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.source_id IS NOT DISTINCT FROM OLD.source_id
      AND NEW.starter_track_id IS NOT DISTINCT FROM OLD.starter_track_id THEN
      RETURN NEW;
    END IF;
  END IF;
  -- Serialize a new link with changes to the source's default metadata.
  -- The source update must see this link, or the link must see the new defaults.
  PERFORM 1 FROM public.starter_sources WHERE id = NEW.source_id FOR SHARE;
  INSERT INTO catalog_private.starter_default_quarantine
    (provider, provider_id, type, tag_slug, tag_id)
  SELECT DISTINCT st.provider, st.provider_id, st.type, slug.value, pt.id
  FROM public.starter_tracks st
  JOIN public.starter_sources src ON src.id = NEW.source_id
  CROSS JOIN LATERAL unnest(src.default_tag_slugs) slug(value)
  LEFT JOIN public.preference_tags pt ON pt.slug = slug.value
  WHERE st.id = NEW.starter_track_id AND slug.value IS NOT NULL
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE FUNCTION catalog_private.capture_starter_source_defaults()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO catalog_private.starter_default_quarantine
    (provider, provider_id, type, tag_slug, tag_id)
  SELECT DISTINCT st.provider, st.provider_id, st.type, slug.value, pt.id
  FROM public.starter_source_items item
  JOIN public.starter_tracks st ON st.id = item.starter_track_id
  CROSS JOIN LATERAL unnest(OLD.default_tag_slugs || NEW.default_tag_slugs) slug(value)
  LEFT JOIN public.preference_tags pt ON pt.slug = slug.value
  WHERE item.source_id = NEW.id AND slug.value IS NOT NULL
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION catalog_private.capture_starter_item_defaults() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION catalog_private.capture_starter_source_defaults() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER capture_starter_item_defaults
AFTER INSERT OR UPDATE OF source_id, starter_track_id ON public.starter_source_items
FOR EACH ROW EXECUTE FUNCTION catalog_private.capture_starter_item_defaults();
CREATE TRIGGER capture_starter_source_defaults
AFTER UPDATE OF default_tag_slugs ON public.starter_sources
FOR EACH ROW WHEN (OLD.default_tag_slugs IS DISTINCT FROM NEW.default_tag_slugs)
EXECUTE FUNCTION catalog_private.capture_starter_source_defaults();

-- The existing role-gated curator upsert runs as the owner and can still
-- project independently selected starter tags. Direct listener invocation is
-- no longer allowed. Source defaults are playlist context, not track evidence.
CREATE OR REPLACE FUNCTION public.sync_entity_tags_from_starter_track(
  p_entity_id uuid,
  p_provider text,
  p_provider_id text,
  p_type public.entity_type,
  p_signal_weight numeric DEFAULT 1
)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
WITH starter AS (
  SELECT st.id, st.provider, st.provider_id, st.type
  FROM public.starter_tracks st
  JOIN public.entities entity
    ON entity.id = p_entity_id
    AND entity.provider = st.provider
    AND entity.provider_id = st.provider_id
    AND entity.type = st.type
  WHERE st.provider = p_provider
    AND st.provider_id = p_provider_id
    AND st.type = p_type
    AND st.is_active
    AND p_entity_id IS NOT NULL
  LIMIT 1
), source_defaults AS (
  SELECT DISTINCT preference.id AS tag_id
  FROM starter
  JOIN catalog_private.starter_default_quarantine q
    ON q.provider = starter.provider AND q.provider_id = starter.provider_id AND q.type = starter.type
  JOIN public.preference_tags preference
    ON preference.id = q.tag_id OR preference.slug = q.tag_slug
  UNION
  -- Also cover a current link inside a statement before its AFTER trigger runs.
  SELECT DISTINCT preference.id AS tag_id
  FROM starter
  JOIN public.starter_source_items item ON item.starter_track_id = starter.id
  JOIN public.starter_sources source ON source.id = item.source_id
  JOIN public.preference_tags preference ON preference.slug = ANY(source.default_tag_slugs)
), current_tags AS (
  SELECT stt.tag_id, stt.weight
  FROM starter
  JOIN public.starter_track_tags stt ON stt.starter_track_id = starter.id
  WHERE NOT EXISTS (SELECT 1 FROM source_defaults d WHERE d.tag_id = stt.tag_id)
), deleted AS (
  DELETE FROM public.entity_preference_tags ept
  WHERE ept.entity_id = p_entity_id AND ept.source = 'system'
    AND EXISTS (SELECT 1 FROM starter)
    AND NOT EXISTS (SELECT 1 FROM source_defaults d WHERE d.tag_id = ept.tag_id)
    AND NOT EXISTS (SELECT 1 FROM current_tags t WHERE t.tag_id = ept.tag_id)
  RETURNING 1
), upserted AS (
  INSERT INTO public.entity_preference_tags (entity_id, tag_id, source, weight, updated_at)
  SELECT p_entity_id, t.tag_id, 'system', t.weight, now() FROM current_tags t
  ON CONFLICT (entity_id, tag_id) DO UPDATE SET
    weight = EXCLUDED.weight, updated_at = now()
  WHERE public.entity_preference_tags.source = 'system'
    AND public.entity_preference_tags.weight IS DISTINCT FROM EXCLUDED.weight
  RETURNING 1
)
SELECT ((SELECT count(*) FROM upserted) + (SELECT count(*) FROM deleted))::integer;
$$;

REVOKE ALL ON FUNCTION public.sync_entity_tags_from_starter_track(uuid,text,text,public.entity_type,numeric)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_entity_tags_from_starter_track(uuid,text,text,public.entity_type,numeric)
  TO service_role;
-- Browser roles may retain SELECT but cannot directly modify global tags.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.entity_preference_tags FROM PUBLIC, anon, authenticated;

-- The function owner remains able to execute from upsert_starter_track, which
-- checks private curator roles. No direct authenticated grant is restored.
COMMIT;
