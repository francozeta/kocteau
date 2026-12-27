BEGIN;
SET LOCAL plpgsql.check_asserts = on;

CREATE FUNCTION k1_cutover_rehearsal.assert_gate() RETURNS void
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE actor text;
BEGIN
  FOREACH actor IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    ASSERT NOT has_function_privilege(actor,'public.create_review_with_entity(text,text,public.entity_type,text,text,text,text,text,text,numeric,boolean,text,text,text,text,text,text,date,text)','EXECUTE'), 'legacy publish grant restored';
    ASSERT NOT has_function_privilege(actor,'public.set_entity_library_item(uuid,text,boolean,text)','EXECUTE'), 'legacy library grant restored';
  END LOOP;
  FOREACH actor IN ARRAY ARRAY['anon','authenticated'] LOOP
    ASSERT NOT has_table_privilege(actor,'public.entities','INSERT');
    ASSERT NOT has_table_privilege(actor,'public.entities','UPDATE');
    ASSERT NOT has_table_privilege(actor,'public.artists','INSERT');
    ASSERT NOT has_table_privilege(actor,'public.artists','UPDATE');
    ASSERT NOT has_table_privilege(actor,'public.reviews','INSERT');
    ASSERT NOT has_column_privilege(actor,'public.reviews','entity_id','UPDATE');
    ASSERT NOT has_table_privilege(actor,'public.entity_library_items','INSERT');
    ASSERT NOT has_table_privilege(actor,'public.entity_library_items','UPDATE');
    ASSERT NOT has_table_privilege(actor,'public.entity_library_items','DELETE');
    ASSERT NOT has_function_privilege(actor,'public.publish_catalog_review(uuid,text,public.entity_type,text,numeric,text,text,boolean,jsonb)','EXECUTE');
    ASSERT NOT has_function_privilege(actor,'public.set_verified_library_item(uuid,text,boolean,text,uuid,jsonb)','EXECUTE');
    ASSERT NOT has_function_privilege(actor,'public.materialize_catalog_entity(text,public.entity_type,text,jsonb)','EXECUTE');
  END LOOP;
  ASSERT has_table_privilege('anon','public.reviews','SELECT'), 'public reviews lost read access';
  ASSERT has_table_privilege('anon','public.entities','SELECT'), 'public catalog lost read access';
END;
$$;
SELECT k1_cutover_rehearsal.assert_gate();
SELECT k1_cutover_rehearsal.assert_historical_rows();

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','72000000-0000-4000-8000-000000000003',true);
DO $$
DECLARE entity uuid;
BEGIN
  SELECT id INTO STRICT entity FROM public.entities WHERE provider='deezer' AND type='track' AND provider_id='9908701';
  BEGIN
    PERFORM public.create_review_with_entity('deezer','9908701','track','Stale overwrite',p_rating=>4);
    RAISE EXCEPTION 'legacy publish unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.set_entity_library_item(entity,'library',true,'track:hero');
    RAISE EXCEPTION 'legacy save unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.entities SET title='Stale overwrite' WHERE id=entity;
    RAISE EXCEPTION 'direct overwrite unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END;
$$;
RESET ROLE;

-- The same compatible handler protocol still works with the gate closed.
SET LOCAL ROLE service_role;
DO $$
DECLARE entity uuid;
BEGIN
  SELECT id INTO STRICT entity FROM public.entities WHERE provider='deezer' AND type='track' AND provider_id='9908701';
  ASSERT (SELECT entity_id=entity FROM public.publish_catalog_review('72000000-0000-4000-8000-000000000003','deezer','track','9908701',5,'After gate','After gate body'));
  ASSERT (SELECT entity_id=entity FROM public.set_verified_library_item('72000000-0000-4000-8000-000000000003','9908701',true,'track:hero'));
END;
$$;
RESET ROLE;

INSERT INTO k1_cutover_rehearsal.associations(actor,review,library_item)
SELECT r.author_id,to_jsonb(r),to_jsonb(li)
FROM public.reviews r JOIN public.entity_library_items li ON li.user_id=r.author_id AND li.entity_id=r.entity_id
JOIN public.entities e ON e.id=r.entity_id
WHERE e.provider='deezer' AND e.type='track' AND e.provider_id='9908701'
AND r.author_id='72000000-0000-4000-8000-000000000003';
DO $$
BEGIN
  ASSERT (SELECT count(*)=3 FROM k1_cutover_rehearsal.associations);
  PERFORM k1_cutover_rehearsal.assert_historical_rows();
  PERFORM k1_cutover_rehearsal.assert_gate();
END;
$$;
SELECT 'K1 PASS: restrictive gate denies stale writers, preserves all rows, compatible publish/save committed' AS result;
COMMIT;
