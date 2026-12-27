BEGIN;
SELECT '1..1';

INSERT INTO auth.users(id,email) VALUES
 ('71000000-0000-4000-8000-000000000001','authority-a@example.invalid'),
 ('71000000-0000-4000-8000-000000000002','authority-b@example.invalid');
INSERT INTO public.profiles(id,username,onboarded,taste_onboarded) VALUES
 ('71000000-0000-4000-8000-000000000001','authority_a',true,true),
 ('71000000-0000-4000-8000-000000000002','authority_b',true,true)
ON CONFLICT(id) DO NOTHING;

-- Effective table, column, function, and private schema privileges.
DO $$
BEGIN
  ASSERT NOT has_table_privilege('authenticated','public.entities','INSERT'), 'K1 assertion line 15';
  ASSERT NOT has_table_privilege('authenticated','public.entities','UPDATE'), 'K1 assertion line 16';
  ASSERT NOT has_table_privilege('anon','public.entities','INSERT'), 'K1 assertion line 17';
  ASSERT NOT has_table_privilege('authenticated','public.artists','UPDATE'), 'K1 assertion line 18';
  ASSERT has_table_privilege('anon','public.entities','SELECT'), 'K1 assertion line 19';
  ASSERT has_table_privilege('service_role','public.entities','INSERT'), 'K1 assertion line 20';
  ASSERT NOT has_table_privilege('authenticated','public.reviews','INSERT'), 'K1 assertion line 21';
  ASSERT NOT has_column_privilege('authenticated','public.reviews','entity_id','UPDATE'), 'K1 assertion line 22';
  ASSERT NOT has_column_privilege('authenticated','public.reviews','likes_count','UPDATE'), 'K1 assertion line 23';
  ASSERT has_column_privilege('authenticated','public.reviews','body','UPDATE'), 'K1 assertion line 24';
  ASSERT NOT has_table_privilege('authenticated','public.entity_library_items','INSERT'), 'K1 assertion line 25';
  ASSERT NOT has_function_privilege('authenticated','public.publish_catalog_review(uuid,text,public.entity_type,text,numeric,text,text,boolean,jsonb)','EXECUTE'), 'K1 assertion line 26';
  ASSERT NOT has_function_privilege('anon','public.set_verified_library_item(uuid,text,boolean,text,uuid,jsonb)','EXECUTE'), 'K1 assertion line 27';
  ASSERT NOT has_function_privilege('authenticated','public.set_entity_library_item(uuid,text,boolean,text)','EXECUTE'), 'K1 assertion line 28';
  ASSERT NOT has_function_privilege('authenticated','public.create_review_with_entity(text,text,public.entity_type,text,text,text,text,text,text,numeric,boolean,text,text,text,text,text,text,date,text)','EXECUTE'), 'K1 assertion line 29';
  ASSERT NOT has_schema_privilege('authenticated','catalog_private','USAGE'), 'K1 assertion line 30';
  ASSERT has_function_privilege('service_role','public.publish_catalog_review(uuid,text,public.entity_type,text,numeric,text,text,boolean,jsonb)','EXECUTE'), 'K1 assertion line 31';
  ASSERT NOT has_function_privilege('authenticated','public.materialize_catalog_entity(text,public.entity_type,text,jsonb)','EXECUTE');
  ASSERT has_function_privilege('service_role','public.materialize_catalog_entity(text,public.entity_type,text,jsonb)','EXECUTE');
  ASSERT NOT has_table_privilege('authenticated','public.reviews','TRUNCATE');
  ASSERT NOT has_table_privilege('anon','public.reviews','DELETE');
  ASSERT NOT has_table_privilege('authenticated','public.entity_library_items','TRIGGER');
  ASSERT NOT has_table_privilege('anon','public.entities','TRUNCATE');
  ASSERT has_table_privilege('authenticated','public.reviews','DELETE');
  ASSERT NOT has_table_privilege('authenticated','public.rate_limit_windows','INSERT');
  ASSERT NOT has_table_privilege('anon','public.rate_limit_windows','SELECT');
  ASSERT has_table_privilege('service_role','public.rate_limit_windows','UPDATE');
  ASSERT has_table_privilege('service_role','public.reviews','INSERT');
  ASSERT has_table_privilege('service_role','public.entity_library_items','DELETE');
  RAISE NOTICE 'K1 PASS: effective privileges (29 assertions)';
END;
$$;

SET LOCAL ROLE service_role;
DO $$
DECLARE
  a constant uuid := '71000000-0000-4000-8000-000000000001';
  b constant uuid := '71000000-0000-4000-8000-000000000002';
  v_review uuid;
  v_entity uuid;
  v_saved uuid;
  v_new uuid;
  v_artist uuid;
  v_album uuid;
  v_time timestamptz;
  v_count integer;
  v_metadata constant jsonb := '{"provider":"deezer","provider_id":"9901001","type":"track","title":"Original","artist_name":"Verified Artist","artist_provider_id":"9902001","album_provider_id":"9903001","album_title":"Verified Album","album_record_type":"album","album_release_date":"2018-01-02","cover_url":"https://cdn-images.dzcdn.net/images/cover/test.jpg","album_cover_url":"https://cdn-images.dzcdn.net/images/cover/test.jpg"}';
BEGIN
  BEGIN
    PERFORM public.publish_catalog_review(a,'deezer','track','9901001',4.5);
    RAISE EXCEPTION 'missing catalog must roll back';
  EXCEPTION WHEN SQLSTATE 'P0404' THEN NULL; END;
  ASSERT NOT EXISTS(SELECT 1 FROM public.entities WHERE provider_id='9901001'), 'K1 assertion line 55';
  ASSERT NOT EXISTS(SELECT 1 FROM public.rate_limit_windows WHERE identifier=a::text AND scope='write:review:create'), 'K1 assertion line 56';
  BEGIN
    PERFORM public.publish_catalog_review('71000000-0000-4000-8000-000000000099','deezer','track','9901001',4.5,p_catalog=>v_metadata);
    RAISE EXCEPTION 'foreign key must roll back cold insert';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  ASSERT NOT EXISTS(SELECT 1 FROM public.entities WHERE provider_id IN ('9901001','9903001')), 'K1 assertion line 61';
  ASSERT NOT EXISTS(SELECT 1 FROM public.artists WHERE provider_id='9902001'), 'K1 assertion line 62';
  SELECT entity_id INTO v_saved FROM public.set_verified_library_item(a,'9901001',true,'track:hero',p_catalog=>v_metadata);
  SELECT entity_id,review_id INTO v_entity,v_review FROM public.publish_catalog_review(a,'deezer','track','9901001',4.5,'My take','My body',true);
  ASSERT v_entity=v_saved, 'K1 assertion line 65';
  SELECT artist_id,parent_album_id,updated_at INTO v_artist,v_album,v_time FROM public.entities WHERE id=v_entity;
  ASSERT v_artist IS NOT NULL AND v_album IS NOT NULL, 'K1 assertion line 67';
  ASSERT (SELECT title='Verified Album' AND record_type='album' AND release_date='2018-01-02'::date FROM public.entities WHERE id=v_album), 'K1 assertion line 68';
  ASSERT (SELECT name='Verified Artist' FROM public.artists WHERE id=v_artist), 'K1 assertion line 69';
  ASSERT (SELECT count(*)=3 FROM public.catalog_enrichment_jobs WHERE target_id IN(v_artist,v_album,v_entity)), 'K1 assertion line 70';
  ASSERT (SELECT first_review_id=v_review FROM public.user_creator_perks WHERE user_id=a AND perk_key='first_reviewer_v0_builder'), 'K1 assertion line 71';
  UPDATE public.catalog_enrichment_jobs SET status='complete' WHERE target_id=v_entity;
  PERFORM public.publish_catalog_review(b,'deezer','track','9901001',3.5,p_catalog=>v_metadata||'{"title":"Stale","artist_name":"Stale Artist","album_title":"Stale Album"}');
  ASSERT (SELECT title='Original' AND updated_at=v_time FROM public.entities WHERE id=v_entity), 'K1 assertion line 74';
  ASSERT (SELECT status='complete' FROM public.catalog_enrichment_jobs WHERE target_id=v_entity), 'K1 assertion line 75';
  BEGIN
    PERFORM public.publish_catalog_review(a,'deezer','track','9901001',5);
    RAISE EXCEPTION 'duplicate review must fail';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  ASSERT (SELECT request_count=1 FROM public.rate_limit_windows WHERE identifier=a::text AND scope='write:review:create'), 'K1 assertion line 80';
  SELECT entity_id INTO v_new FROM public.publish_catalog_review(a,'deezer','track','9901002',5,p_catalog=>v_metadata||'{"provider_id":"9901002","title":"Live version","artist_name":"Stale Artist","album_title":"Stale Album"}');
  ASSERT v_new<>v_entity, 'K1 assertion line 82';
  ASSERT (SELECT name='Verified Artist' FROM public.artists WHERE id=v_artist), 'K1 assertion line 83';
  ASSERT (SELECT title='Verified Album' FROM public.entities WHERE id=v_album), 'K1 assertion line 84';
  ASSERT (SELECT parent_album_id=v_album FROM public.entities WHERE id=v_new), 'K1 assertion line 85';
  UPDATE public.entities SET title='Trusted correction' WHERE id=v_entity;
  ASSERT (SELECT id=v_review AND entity_id=v_entity AND author_id=a AND title='My take' AND body='My body' AND rating=4.5 AND is_pinned FROM public.reviews WHERE id=v_review), 'K1 assertion line 87';
  ASSERT (SELECT entity_id=v_entity FROM public.entity_library_items WHERE user_id=a AND entity_id=v_entity), 'K1 assertion line 88';
  BEGIN
    PERFORM public.set_verified_library_item(a,'9901002',true,'track:hero',p_expected_id=>v_entity);
    RAISE EXCEPTION 'mismatched UUID must fail';
  EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
  ASSERT (SELECT entity_id IS NULL AND active=false FROM public.set_verified_library_item(a,'9901999',false,'track:hero')), 'K1 assertion line 93';
  ASSERT NOT EXISTS(SELECT 1 FROM public.entities WHERE provider_id='9901999'), 'K1 assertion line 94';
  ASSERT (SELECT NOT active FROM public.set_verified_library_item(a,'9901001',false,'track:hero',p_expected_id=>v_entity)), 'K1 assertion line 95';
  ASSERT NOT EXISTS(SELECT 1 FROM public.entity_library_items WHERE user_id=a AND entity_id=v_entity), 'K1 assertion line 96';
  ASSERT (SELECT active FROM public.set_verified_library_item(a,'9901001',true,'track:hero',p_expected_id=>v_entity)), 'K1 assertion line 97';
  SELECT public.materialize_catalog_entity('deezer','track','9901003',v_metadata||'{"provider_id":"9901003","title":"Studio fixture"}') INTO v_new;
  ASSERT (SELECT artist_id=v_artist AND parent_album_id=v_album FROM public.entities WHERE id=v_new);
  ASSERT (SELECT entity_id=v_new FROM public.set_verified_library_item(b,'9901003',true,'track:hero'));
  SELECT entity_id INTO v_new FROM public.publish_catalog_review(b,'deezer','album','9903001',4.5);
  ASSERT v_new=v_album;
  RAISE NOTICE 'K1 PASS: cold/warm/rollback/relations/review preservation/library/enrichment/curation';
  -- Fixed write quota is charged in the transaction, independent of HTTP caller.
  SELECT request_count INTO v_count FROM public.rate_limit_windows WHERE identifier=a::text AND scope='write:review:create';
  FOR i IN 1..(10-v_count) LOOP
    PERFORM public.publish_catalog_review(a,'deezer','track',(9901100+i)::text,4,
      p_catalog=>v_metadata||jsonb_build_object('provider_id',(9901100+i)::text,'title','Quota fixture'));
  END LOOP;
  BEGIN
    PERFORM public.publish_catalog_review(a,'deezer','track','9901998',4,
      p_catalog=>v_metadata||'{"provider_id":"9901998"}');
    RAISE EXCEPTION 'eleventh write must fail';
  EXCEPTION WHEN SQLSTATE 'P0429' THEN NULL; END;
  ASSERT NOT EXISTS(SELECT 1 FROM public.entities WHERE provider_id='9901998'), 'K1 assertion line 110';
  ASSERT (SELECT request_count=10 FROM public.rate_limit_windows WHERE identifier=a::text AND scope='write:review:create'), 'K1 assertion line 111';
  ASSERT (SELECT request_count=2 FROM public.rate_limit_windows WHERE identifier=b::text AND scope='write:review:create'), 'K1 assertion line 112';
  UPDATE public.rate_limit_windows SET window_start=clock_timestamp()-interval '601 seconds'
    WHERE identifier=a::text AND scope='write:review:create';
  PERFORM public.publish_catalog_review(a,'deezer','track','9901998',4,p_catalog=>v_metadata||'{"provider_id":"9901998"}');
  ASSERT (SELECT request_count=1 FROM public.rate_limit_windows WHERE identifier=a::text AND scope='write:review:create'), 'K1 assertion line 116';
  SELECT request_count INTO v_count FROM public.rate_limit_windows WHERE identifier=a::text AND scope='write:entity:library';
  FOR i IN 1..(90-v_count) LOOP
    PERFORM public.set_verified_library_item(a,'9901001',true,'track:hero');
  END LOOP;
  BEGIN
    PERFORM public.set_verified_library_item(a,'9901001',false,'track:hero');
    RAISE EXCEPTION 'ninety-first write must fail';
  EXCEPTION WHEN SQLSTATE 'P0429' THEN NULL; END;
  ASSERT (SELECT request_count=90 FROM public.rate_limit_windows WHERE identifier=a::text AND scope='write:entity:library'), 'K1 assertion line 125';
  ASSERT EXISTS(SELECT 1 FROM public.entity_library_items WHERE user_id=a AND entity_id=v_entity), 'K1 assertion line 126';
  RAISE NOTICE 'K1 PASS: fixed write quotas, independent user and expiry';
END;
$$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','71000000-0000-4000-8000-000000000002',true);
DO $$
DECLARE
  a constant uuid := '71000000-0000-4000-8000-000000000001';
  b constant uuid := '71000000-0000-4000-8000-000000000002';
  v_entity uuid;
  v_count integer;
BEGIN
  SELECT id INTO v_entity FROM public.entities WHERE provider_id='9901001';
  BEGIN
    UPDATE public.entities SET title='Listener overwrite' WHERE id=v_entity;
    RAISE EXCEPTION 'listener overwrite must fail';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.entities(provider_id,title) VALUES('9901999','Fake');
    RAISE EXCEPTION 'direct catalog insertion must fail';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.reviews(author_id,entity_id,rating) VALUES(b,v_entity,5);
    RAISE EXCEPTION 'direct review insertion must fail';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.create_review_with_entity('deezer','9901001','track','Stale');
    RAISE EXCEPTION 'legacy RPC must fail';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.reviews SET body='Not mine' WHERE author_id=a AND entity_id=v_entity;
  GET DIAGNOSTICS v_count=ROW_COUNT;
  ASSERT v_count=0, 'K1 assertion line 160';
  UPDATE public.reviews SET body='My edit' WHERE author_id=b AND entity_id=v_entity;
  GET DIAGNOSTICS v_count=ROW_COUNT;
  ASSERT v_count=1, 'K1 assertion line 163';
  BEGIN
    UPDATE public.reviews SET entity_id='71000000-0000-4000-8000-000000000001' WHERE author_id=b AND entity_id=v_entity;
    RAISE EXCEPTION 'cannot reassign review identity';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.check_rate_limit('review:create',b::text,100,1);
    RAISE EXCEPTION 'caller-selected policy must fail';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.check_rate_limit('write:review:create',b::text,10,600);
    RAISE EXCEPTION 'reserved internal scope must fail';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.check_rate_limit('review:create',a::text,10,600);
    RAISE EXCEPTION 'other actor must fail';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  FOR i IN 1..10 LOOP
    ASSERT (SELECT ok FROM public.check_rate_limit('review:create',b::text,10,600)), 'K1 assertion line 181';
  END LOOP;
  ASSERT NOT (SELECT ok FROM public.check_rate_limit('review:create',b::text,10,600)), 'K1 assertion line 183';
  RAISE NOTICE 'K1 PASS: authenticated permissions, own edit, fixed preflight';
END;
$$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $$
BEGIN
  ASSERT (SELECT title='Trusted correction' FROM public.entities WHERE provider_id='9901001'), 'K1 assertion line 192';
  BEGIN
    PERFORM public.set_verified_library_item('71000000-0000-4000-8000-000000000001','9901001',true,'track:hero');
    RAISE EXCEPTION 'guest must not mutate';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'K1 PASS: guest reads and denied write';
END;
$$;
RESET ROLE;

SELECT 'ok 1 - catalog write authority, fixed quotas, materialization and preservation';
ROLLBACK;
