BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $$
DECLARE columns text[];
BEGIN
  SELECT array_agg(a.attname::text ORDER BY k.ordinality) INTO columns
  FROM pg_constraint c CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY k(attnum,ordinality)
  JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.attnum
  WHERE c.conrelid='public.rate_limit_windows'::regclass AND c.contype='p';
  ASSERT columns=ARRAY['scope','identifier'], 'expansion did not reconcile the quota key';
  ASSERT has_function_privilege('authenticated','public.create_review_with_entity(text,text,public.entity_type,text,text,text,text,text,text,numeric,boolean,text,text,text,text,text,text,date,text)','EXECUTE'), 'expansion alone must not cut off the legacy-compatible build';
  ASSERT has_function_privilege('authenticated','public.set_entity_library_item(uuid,text,boolean,text)','EXECUTE'), 'legacy library must survive until gate';
  ASSERT has_function_privilege('service_role','public.publish_catalog_review(uuid,text,public.entity_type,text,numeric,text,text,boolean,jsonb)','EXECUTE'), 'compatible publish is unavailable';
  ASSERT has_function_privilege('service_role','public.set_verified_library_item(uuid,text,boolean,text,uuid,jsonb)','EXECUTE'), 'compatible library is unavailable';
  ASSERT NOT has_function_privilege('authenticated','public.publish_catalog_review(uuid,text,public.entity_type,text,numeric,text,text,boolean,jsonb)','EXECUTE'), 'browser can execute new privileged RPC';
  ASSERT NOT has_function_privilege('anon','public.set_verified_library_item(uuid,text,boolean,text,uuid,jsonb)','EXECUTE'), 'guest can execute new privileged RPC';
  PERFORM k1_cutover_rehearsal.assert_historical_rows();
END;
$$;

-- The new handler protocol must succeed on the expanded schema before the gate.
SET LOCAL ROLE service_role;
DO $$
DECLARE entity uuid; review uuid;
BEGIN
  SELECT id INTO STRICT entity FROM public.entities WHERE provider='deezer' AND type='track' AND provider_id='9908701';
  ASSERT (SELECT entity_id=entity FROM public.set_verified_library_item('72000000-0000-4000-8000-000000000002','9908701',true,'track:hero'));
  SELECT review_id INTO STRICT review FROM public.publish_catalog_review('72000000-0000-4000-8000-000000000002','deezer','track','9908701',4,'Compatible review','Compatible body');
  ASSERT review IS NOT NULL;
END;
$$;
RESET ROLE;

INSERT INTO k1_cutover_rehearsal.associations(actor,review,library_item)
SELECT r.author_id,to_jsonb(r),to_jsonb(li)
FROM public.reviews r JOIN public.entity_library_items li ON li.user_id=r.author_id AND li.entity_id=r.entity_id
JOIN public.entities e ON e.id=r.entity_id
WHERE e.provider='deezer' AND e.type='track' AND e.provider_id='9908701'
AND r.author_id='72000000-0000-4000-8000-000000000002';
DO $$
BEGIN
  ASSERT EXISTS(SELECT 1 FROM k1_cutover_rehearsal.associations WHERE actor='72000000-0000-4000-8000-000000000002');
  PERFORM k1_cutover_rehearsal.assert_historical_rows();
END;
$$;
SELECT 'K1 PASS: expansion preserved history and both protocols; compatible publish/save committed' AS result;
COMMIT;
