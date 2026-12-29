-- This is an ACL/failure-mode rehearsal, not an actual application rollback.
-- Simulate a temporary write pause if only the incompatible build is available.
-- Never grant legacy rights; rollback the temporary pause only.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
SELECT k1_cutover_rehearsal.assert_gate();
SELECT k1_cutover_rehearsal.assert_historical_rows();
REVOKE EXECUTE ON FUNCTION public.publish_catalog_review(uuid,text,public.entity_type,text,numeric,text,text,boolean,jsonb) FROM service_role;
REVOKE EXECUTE ON FUNCTION public.set_verified_library_item(uuid,text,boolean,text,uuid,jsonb) FROM service_role;
REVOKE EXECUTE ON FUNCTION public.materialize_catalog_entity(text,public.entity_type,text,jsonb) FROM service_role;

SET LOCAL ROLE service_role;
DO $$
BEGIN
  BEGIN
    PERFORM public.publish_catalog_review('72000000-0000-4000-8000-000000000003','deezer','track','9908799',4);
    RAISE EXCEPTION 'paused compatible publish unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.set_verified_library_item('72000000-0000-4000-8000-000000000003','9908701',false,'track:hero');
    RAISE EXCEPTION 'paused compatible library unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.materialize_catalog_entity('deezer','track','9908799','{}');
    RAISE EXCEPTION 'paused Studio unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$
BEGIN
  ASSERT EXISTS(SELECT 1 FROM public.entities WHERE provider='deezer' AND type='track' AND provider_id='9908701'), 'public catalog unavailable during pause';
  ASSERT EXISTS(SELECT 1 FROM public.reviews WHERE author_id='72000000-0000-4000-8000-000000000001'), 'historical review unavailable during pause';
END;
$$;
RESET ROLE;
SELECT k1_cutover_rehearsal.assert_gate();
SELECT k1_cutover_rehearsal.assert_historical_rows();
ROLLBACK;

-- Resuming the compatible build restores only the already-gated service calls.
DO $$
BEGIN
  PERFORM k1_cutover_rehearsal.assert_gate();
  PERFORM k1_cutover_rehearsal.assert_historical_rows();
  ASSERT NOT has_function_privilege('authenticated','public.sync_entity_tags_from_starter_track(uuid,text,text,public.entity_type,numeric)','EXECUTE');
  ASSERT NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.infer_entity_preference_tags_from_user(uuid,numeric)'::regprocedure);
  ASSERT public.infer_entity_preference_tags_from_user(NULL,99)=0;
  ASSERT NOT has_table_privilege('authenticated','public.entity_preference_tags','INSERT,UPDATE,DELETE');
  ASSERT has_function_privilege('service_role','public.publish_catalog_review(uuid,text,public.entity_type,text,numeric,text,text,boolean,jsonb)','EXECUTE');
  ASSERT has_function_privilege('service_role','public.set_verified_library_item(uuid,text,boolean,text,uuid,jsonb)','EXECUTE');
  ASSERT has_function_privilege('service_role','public.materialize_catalog_entity(text,public.entity_type,text,jsonb)','EXECUTE');
END;
$$;
SELECT 'K1 PASS: simulated write pause is fail-closed; public reads survive; resume preserves restrictive ACL and identities' AS result;
