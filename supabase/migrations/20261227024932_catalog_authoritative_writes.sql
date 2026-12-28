BEGIN;

-- Supabase's service role bypasses RLS, but still requires explicit table
-- privileges. Hosted projects may have legacy default grants; a fresh local
-- stack must not depend on them. Grant only the existing trusted write/read
-- operations needed by K1 and catalog enrichment; no browser role receives
-- additional rights.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.entities,public.artists TO service_role;
GRANT SELECT, INSERT ON public.reviews TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entity_library_items TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.rate_limit_windows,public.catalog_enrichment_jobs TO service_role;
GRANT SELECT ON public.preference_tags,public.user_creator_perks TO service_role;
REVOKE ALL ON public.rate_limit_windows FROM PUBLIC,anon,authenticated;

-- Production already uses a rolling window keyed by scope + identifier.
-- Replayed historical schemas use a three-column primary key. Never discard
-- historical rows silently if conversion would be ambiguous.
DO $$
DECLARE
  v_columns text[];
BEGIN
  SELECT array_agg(a.attname::text ORDER BY k.ordinality)
    INTO v_columns
  FROM pg_constraint c
  CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY k(attnum, ordinality)
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
  WHERE c.conrelid = 'public.rate_limit_windows'::regclass AND c.contype = 'p';
  IF v_columns = ARRAY['scope','identifier','window_start'] THEN
    IF EXISTS (
      SELECT 1 FROM public.rate_limit_windows GROUP BY scope,identifier HAVING count(*) > 1
    ) THEN
      RAISE EXCEPTION 'Rate-limit history requires explicit reconciliation before changing its primary key.';
    END IF;
    ALTER TABLE public.rate_limit_windows DROP CONSTRAINT rate_limit_windows_pkey;
    ALTER TABLE public.rate_limit_windows ADD CONSTRAINT rate_limit_windows_pkey PRIMARY KEY(scope,identifier);
  ELSIF v_columns IS DISTINCT FROM ARRAY['scope','identifier'] THEN
    RAISE EXCEPTION 'Unexpected rate-limit schema; stop migration.';
  END IF;
END;
$$;

CREATE SCHEMA catalog_private;
REVOKE ALL ON SCHEMA catalog_private FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA catalog_private TO service_role;

-- Only trusted callers determine the scope and fixed policy. This helper is
-- not exposed to PostgREST, and the public wrapper below rejects unknown scopes.
CREATE FUNCTION catalog_private.consume_window(
  p_scope text, p_actor uuid, p_limit integer, p_seconds integer
)
RETURNS TABLE(ok boolean,current_count integer,remaining integer,reset_at timestamptz)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_start timestamptz;
  v_count integer;
BEGIN
  IF p_actor IS NULL THEN RAISE EXCEPTION 'Not authenticated.' USING ERRCODE='42501'; END IF;
  INSERT INTO public.rate_limit_windows AS w(scope,identifier,window_start,request_count,updated_at)
  VALUES(p_scope,p_actor::text,v_now,1,v_now)
  ON CONFLICT(scope,identifier) DO UPDATE
  SET window_start = CASE WHEN w.window_start <= v_now - make_interval(secs=>p_seconds) THEN v_now ELSE w.window_start END,
      request_count = CASE WHEN w.window_start <= v_now - make_interval(secs=>p_seconds) THEN 1
        ELSE least(w.request_count::bigint+1,p_limit::bigint+1)::integer END,
      updated_at = v_now
  RETURNING w.window_start,w.request_count INTO v_start,v_count;
  RETURN QUERY SELECT v_count<=p_limit,v_count,greatest(p_limit-v_count,0),v_start+make_interval(secs=>p_seconds);
END;
$$;
REVOKE ALL ON FUNCTION catalog_private.consume_window(text,uuid,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION catalog_private.consume_window(text,uuid,integer,integer) TO service_role;

-- Keep the existing signature for deployed handlers, but do not let a client
-- select an arbitrary scope, threshold, or duration.
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_scope text,p_identifier text,p_limit integer,p_window_seconds integer
)
RETURNS TABLE(ok boolean,current_count integer,remaining integer,reset_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_limit integer;
  v_seconds integer;
BEGIN
  IF v_actor IS NULL OR p_identifier IS DISTINCT FROM v_actor::text THEN
    RAISE EXCEPTION 'Rate limit identifier must match the current user.' USING ERRCODE='42501';
  END IF;
  SELECT x.max_requests,x.seconds INTO v_limit,v_seconds
  FROM (VALUES
    ('review:create',10,600),('curator-application:create',3,86400),
    ('review:update',30,600),('review:delete',12,600),
    ('review:like',120,60),('review:bookmark',90,60),
    ('entity:library',90,60),('comment:create',20,300),
    ('comment:delete',30,300),('profile:follow',40,600),
    ('notification:read',90,60),('notification:read-all',20,60),
    ('profile:revalidate',20,600),('taste:save',20,600),
    ('analytics:event',240,60),('catalog:research',12,300),
    ('curation:proposals',5,300)
  ) AS x(scope,max_requests,seconds) WHERE x.scope=p_scope;
  IF NOT FOUND OR p_limit IS DISTINCT FROM v_limit OR p_window_seconds IS DISTINCT FROM v_seconds THEN
    RAISE EXCEPTION 'Invalid rate limit configuration.' USING ERRCODE='22023';
  END IF;
  RETURN QUERY SELECT * FROM catalog_private.consume_window(p_scope,v_actor,v_limit,v_seconds);
END;
$$;
REVOKE ALL ON FUNCTION public.check_rate_limit(text,text,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text,text,integer,integer) TO authenticated;

-- A separate internal window bounds committed mutations even if a future
-- trusted handler forgets the attempt preflight. The failed cold probe rolls
-- back this counter; the successful retry counts exactly once.
CREATE FUNCTION catalog_private.assert_catalog_write_limit(p_actor uuid,p_operation text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_result record;
  v_limit integer;
  v_seconds integer;
BEGIN
  CASE p_operation
    WHEN 'review:create' THEN v_limit:=10; v_seconds:=600;
    WHEN 'entity:library' THEN v_limit:=90; v_seconds:=60;
    ELSE RAISE EXCEPTION 'Unknown write operation.' USING ERRCODE='22023';
  END CASE;
  SELECT * INTO v_result FROM catalog_private.consume_window('write:'||p_operation,p_actor,v_limit,v_seconds);
  IF NOT v_result.ok THEN
    RAISE EXCEPTION 'Catalog write rate limited.' USING ERRCODE='P0429',
      DETAIL=greatest(1,ceil(extract(epoch FROM v_result.reset_at-clock_timestamp())))::text;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION catalog_private.assert_catalog_write_limit(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION catalog_private.assert_catalog_write_limit(uuid,text) TO service_role;

-- Catalog identity comes from the exact provider tuple, never title similarity.
-- Warm reuse is a read. Cold fields are obtained from the provider by the
-- server-only adapter. Existing enrichment triggers enqueue newly inserted
-- rows; nothing here re-enqueues or overwrites an existing record.
CREATE FUNCTION catalog_private.resolve_verified_entity(
  p_provider text,p_type public.entity_type,p_provider_id text,p_expected_id uuid,
  p_catalog jsonb,p_create boolean
)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_entity uuid;
  v_artist uuid;
  v_album uuid;
  v_artist_provider_id text := p_catalog->>'artist_provider_id';
  v_album_provider_id text := p_catalog->>'album_provider_id';
BEGIN
  IF p_provider IS DISTINCT FROM 'deezer' OR p_type IS NULL OR p_type NOT IN ('track','album')
    OR p_provider_id IS NULL OR p_provider_id !~ '^[1-9][0-9]{0,19}$' OR p_create IS NULL THEN
    RAISE EXCEPTION 'Invalid music identity.' USING ERRCODE='22023';
  END IF;
  SELECT id INTO v_entity FROM public.entities
    WHERE provider=p_provider AND type=p_type AND provider_id=p_provider_id;
  IF FOUND THEN
    IF p_expected_id IS NOT NULL AND p_expected_id IS DISTINCT FROM v_entity THEN
      RAISE EXCEPTION 'Music identity does not match.' USING ERRCODE='P0409';
    END IF;
    RETURN v_entity;
  END IF;
  IF p_expected_id IS NOT NULL THEN
    RAISE EXCEPTION 'Music identity does not match.' USING ERRCODE='P0409';
  END IF;
  IF NOT p_create THEN RETURN NULL; END IF;
  IF p_catalog IS NULL THEN
    RAISE EXCEPTION 'Verified provider metadata required.' USING ERRCODE='P0404';
  END IF;
  IF jsonb_typeof(p_catalog) IS DISTINCT FROM 'object'
    OR p_catalog->>'provider' IS DISTINCT FROM p_provider
    OR p_catalog->>'provider_id' IS DISTINCT FROM p_provider_id
    OR p_catalog->>'type' IS DISTINCT FROM p_type::text
    OR coalesce(length(btrim(p_catalog->>'title')),0) NOT BETWEEN 1 AND 160
    OR length(coalesce(p_catalog->>'artist_name',''))>160
    OR length(coalesce(p_catalog->>'album_record_type',''))>40 THEN
    RAISE EXCEPTION 'Invalid verified music metadata.' USING ERRCODE='22023';
  END IF;

  -- A missing optional relationship stays missing until existing enrichment.
  -- A conflicting relationship from another provider record is not inferred.
  IF v_artist_provider_id IS NOT NULL THEN
    IF v_artist_provider_id !~ '^[1-9][0-9]{0,19}$'
      OR coalesce(length(btrim(p_catalog->>'artist_name')),0) NOT BETWEEN 1 AND 160 THEN
      RAISE EXCEPTION 'Invalid verified artist.' USING ERRCODE='22023';
    END IF;
    INSERT INTO public.artists(provider,provider_id,name,image_url,deezer_url)
    VALUES(p_provider,v_artist_provider_id,btrim(p_catalog->>'artist_name'),p_catalog->>'artist_image_url',
      'https://www.deezer.com/artist/'||v_artist_provider_id)
    ON CONFLICT(provider,provider_id) DO NOTHING RETURNING id INTO v_artist;
    IF v_artist IS NULL THEN
      SELECT id INTO STRICT v_artist FROM public.artists WHERE provider=p_provider AND provider_id=v_artist_provider_id;
    END IF;
  END IF;

  IF p_type='track' AND v_album_provider_id IS NOT NULL THEN
    IF v_album_provider_id !~ '^[1-9][0-9]{0,19}$'
      OR coalesce(length(btrim(p_catalog->>'album_title')),0) NOT BETWEEN 1 AND 160 THEN
      RAISE EXCEPTION 'Invalid verified album.' USING ERRCODE='22023';
    END IF;
    INSERT INTO public.entities(provider,provider_id,type,title,artist_name,artist_id,cover_url,deezer_url,release_date,record_type)
    VALUES(p_provider,v_album_provider_id,'album',btrim(p_catalog->>'album_title'),p_catalog->>'artist_name',v_artist,
      p_catalog->>'album_cover_url','https://www.deezer.com/album/'||v_album_provider_id,
      (p_catalog->>'album_release_date')::date,p_catalog->>'album_record_type')
    ON CONFLICT(provider,type,provider_id) DO NOTHING RETURNING id INTO v_album;
    IF v_album IS NULL THEN
      SELECT id INTO STRICT v_album FROM public.entities
        WHERE provider=p_provider AND type='album' AND provider_id=v_album_provider_id;
    END IF;
  END IF;

  INSERT INTO public.entities(provider,provider_id,type,title,artist_name,artist_id,parent_album_id,
    cover_url,deezer_url,release_date,record_type)
  VALUES(p_provider,p_provider_id,p_type,btrim(p_catalog->>'title'),p_catalog->>'artist_name',v_artist,v_album,
    p_catalog->>'cover_url','https://www.deezer.com/'||p_type::text||'/'||p_provider_id,
    CASE WHEN p_type='album' THEN (p_catalog->>'album_release_date')::date END,
    CASE WHEN p_type='album' THEN p_catalog->>'album_record_type' END)
  ON CONFLICT(provider,type,provider_id) DO NOTHING RETURNING id INTO v_entity;
  IF v_entity IS NULL THEN
    SELECT id INTO STRICT v_entity FROM public.entities
      WHERE provider=p_provider AND type=p_type AND provider_id=p_provider_id;
  END IF;
  RETURN v_entity;
END;
$$;
REVOKE ALL ON FUNCTION catalog_private.resolve_verified_entity(text,public.entity_type,text,uuid,jsonb,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION catalog_private.resolve_verified_entity(text,public.entity_type,text,uuid,jsonb,boolean) TO service_role;

-- Curator research already has its own authorization and quota. Reuse
-- materialization without creating a listener mutation.
CREATE FUNCTION public.materialize_catalog_entity(
  p_provider text,p_type public.entity_type,p_provider_id text,p_catalog jsonb
)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$
  SELECT catalog_private.resolve_verified_entity(p_provider,p_type,p_provider_id,NULL,p_catalog,true)
$$;
REVOKE ALL ON FUNCTION public.materialize_catalog_entity(text,public.entity_type,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.materialize_catalog_entity(text,public.entity_type,text,jsonb) TO service_role;

CREATE FUNCTION public.publish_catalog_review(
  p_actor uuid,p_provider text,p_type public.entity_type,p_provider_id text,
  p_rating numeric,p_review_title text DEFAULT NULL,p_review_body text DEFAULT NULL,
  p_is_pinned boolean DEFAULT false,p_catalog jsonb DEFAULT NULL
)
RETURNS TABLE(entity_id uuid,review_id uuid)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_entity uuid;
  v_review uuid;
BEGIN
  IF p_actor IS NULL OR p_rating IS NULL OR p_rating NOT BETWEEN 0.5 AND 5 OR mod(p_rating,0.5)<>0
    OR length(coalesce(p_review_title,''))>120 OR length(coalesce(p_review_body,''))>2000 THEN
    RAISE EXCEPTION 'Invalid review.' USING ERRCODE='22023';
  END IF;
  PERFORM catalog_private.assert_catalog_write_limit(p_actor,'review:create');
  v_entity:=catalog_private.resolve_verified_entity(p_provider,p_type,p_provider_id,NULL,p_catalog,true);
  INSERT INTO public.reviews(author_id,entity_id,title,body,rating,is_pinned)
    VALUES(p_actor,v_entity,p_review_title,p_review_body,p_rating,coalesce(p_is_pinned,false))
    RETURNING id INTO v_review;
  RETURN QUERY SELECT v_entity,v_review;
END;
$$;
REVOKE ALL ON FUNCTION public.publish_catalog_review(uuid,text,public.entity_type,text,numeric,text,text,boolean,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.publish_catalog_review(uuid,text,public.entity_type,text,numeric,text,text,boolean,jsonb) TO service_role;

CREATE FUNCTION public.set_verified_library_item(
  p_actor uuid,p_provider_id text,p_active boolean,p_source text,
  p_expected_id uuid DEFAULT NULL,p_catalog jsonb DEFAULT NULL
)
RETURNS TABLE(entity_id uuid,item_type text,active boolean,created_at timestamptz)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_entity uuid;
  v_created timestamptz;
BEGIN
  IF p_actor IS NULL OR p_active IS NULL OR p_source IS NULL OR p_source !~ '^[a-z0-9_:-]{2,80}$' THEN
    RAISE EXCEPTION 'Invalid library item.' USING ERRCODE='22023';
  END IF;
  PERFORM catalog_private.assert_catalog_write_limit(p_actor,'entity:library');
  v_entity:=catalog_private.resolve_verified_entity('deezer','track',p_provider_id,p_expected_id,p_catalog,p_active);
  IF p_active THEN
    INSERT INTO public.entity_library_items AS item(user_id,entity_id,item_type,source)
    VALUES(p_actor,v_entity,'library',p_source)
    ON CONFLICT ON CONSTRAINT entity_library_items_pkey DO UPDATE SET source=EXCLUDED.source,updated_at=now()
    RETURNING item.created_at INTO v_created;
  ELSE
    DELETE FROM public.entity_library_items item WHERE item.user_id=p_actor AND item.entity_id=v_entity AND item.item_type='library'
      RETURNING item.created_at INTO v_created;
  END IF;
  RETURN QUERY SELECT v_entity,'library'::text,p_active,v_created;
END;
$$;
REVOKE ALL ON FUNCTION public.set_verified_library_item(uuid,text,boolean,text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.set_verified_library_item(uuid,text,boolean,text,uuid,jsonb) TO service_role;

COMMIT;
