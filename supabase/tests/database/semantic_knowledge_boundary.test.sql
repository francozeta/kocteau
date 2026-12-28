BEGIN;
SELECT '1..1';
INSERT INTO auth.users (id,aud,role,email,raw_app_meta_data,raw_user_meta_data) VALUES ('a0000000-0000-4000-8000-000000000001','authenticated','authenticated','r11-listener@example.invalid','{}','{}'),('a0000000-0000-4000-8000-000000000002','authenticated','authenticated','r11-curator@example.invalid','{}','{}');
INSERT INTO public.profiles(id,username,onboarded,taste_onboarded) VALUES ('a0000000-0000-4000-8000-000000000001','r11_listener',true,true),('a0000000-0000-4000-8000-000000000002','r11_curator',true,true) ON CONFLICT(id) DO UPDATE SET username=excluded.username;
INSERT INTO public.profile_roles(user_id,role) VALUES ('a0000000-0000-4000-8000-000000000002','curator');
INSERT INTO public.preference_tags(id,kind,slug,label) VALUES ('b0000000-0000-4000-8000-000000000001','genre','r11-default','R11 default'),('b0000000-0000-4000-8000-000000000002','style','r11-reviewed','R11 reviewed'),('b0000000-0000-4000-8000-000000000003','mood','r11-inferred','R11 inferred'),('b0000000-0000-4000-8000-000000000004','style','r11-manual','R11 manual'),('b0000000-0000-4000-8000-000000000005','scene','r11-stale','R11 stale'),('b0000000-0000-4000-8000-000000000006','genre','r11-listener-only','R11 listener only');
INSERT INTO public.user_preference_tags(user_id,tag_id,weight,source) VALUES ('a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000006',3,'onboarding');
INSERT INTO public.entities(id,provider,provider_id,type,title,artist_name) VALUES ('c0000000-0000-4000-8000-000000000001','deezer','919191001','track','R11 track','R11 artist'), ('c0000001-0000-4000-8000-000000000002','deezer','919191002','track','R11 other','R11 artist');
INSERT INTO public.starter_tracks(id,provider,provider_id,type,title,artist_name) VALUES ('d0000000-0000-4000-8000-000000000001','deezer','919191001','track','R11 track','R11 artist');
INSERT INTO public.starter_sources(id,provider,provider_source_id,title,url,default_tag_slugs) VALUES ('e0000000-0000-4000-8000-000000000001','apple_music','r11fixture','R11 source','https://example.invalid',ARRAY['r11-default']);
INSERT INTO public.starter_source_items(source_id,source_item_id,source_position,title,starter_track_id,status) VALUES ('e0000000-0000-4000-8000-000000000001','fixture',1,'R11 track','d0000000-0000-4000-8000-000000000001','synced');
INSERT INTO public.starter_track_tags(starter_track_id,tag_id,weight) SELECT 'd0000000-0000-4000-8000-000000000001',id,1.25 FROM public.preference_tags WHERE slug IN ('r11-default','r11-reviewed','r11-inferred','r11-manual');
INSERT INTO public.entity_preference_tags(entity_id,tag_id,source,weight) VALUES ('c0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','system',2),('c0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000003','inferred',0.5),('c0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000004','manual',0.8),('c0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000005','system',1);
CREATE TEMP TABLE r11_before AS SELECT * FROM public.entity_preference_tags WHERE entity_id IN ('c0000000-0000-4000-8000-000000000001','c0000001-0000-4000-8000-000000000002');
DO $$ BEGIN
IF EXISTS((SELECT * FROM r11_before EXCEPT SELECT * FROM public.entity_preference_tags) UNION ALL (SELECT * FROM public.entity_preference_tags WHERE entity_id IN ('c0000000-0000-4000-8000-000000000001','c0000001-0000-4000-8000-000000000002') EXCEPT SELECT * FROM r11_before)) THEN RAISE EXCEPTION 'migration altered historical tags'; END IF;
IF has_function_privilege('anon','public.infer_entity_preference_tags_from_user(uuid,numeric)','execute') THEN RAISE EXCEPTION 'anon inference grant'; END IF;
IF (SELECT prosecdef FROM pg_proc WHERE oid='public.infer_entity_preference_tags_from_user(uuid,numeric)'::regprocedure) THEN RAISE EXCEPTION 'legacy inference privileged'; END IF;
IF has_function_privilege('authenticated','public.sync_entity_tags_from_starter_track(uuid,text,text,public.entity_type,numeric)','execute') THEN RAISE EXCEPTION 'listener sync grant'; END IF;
IF has_function_privilege('anon','public.sync_entity_tags_from_starter_track(uuid,text,text,public.entity_type,numeric)','execute') THEN RAISE EXCEPTION 'anon sync grant'; END IF;
END $$;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',false);
DO $$ BEGIN
IF public.infer_entity_preference_tags_from_user('c0000001-0000-4000-8000-000000000002',99) <> 0 THEN RAISE EXCEPTION 'legacy inference not inert'; END IF;
IF public.infer_entity_preference_tags_from_user('c0000000-0000-4000-8000-000000000001',99) <> 0 THEN RAISE EXCEPTION 'legacy inference rewrote historical'; END IF;
BEGIN PERFORM public.sync_entity_tags_from_starter_track('c0000000-0000-4000-8000-000000000001','deezer','919191001','track',99); RAISE EXCEPTION 'listener sync permitted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
BEGIN PERFORM public.upsert_starter_track('deezer','919191001','track','bad'); RAISE EXCEPTION 'listener curated'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN IF EXISTS((SELECT * FROM r11_before EXCEPT SELECT * FROM public.entity_preference_tags) UNION ALL (SELECT * FROM public.entity_preference_tags WHERE entity_id IN ('c0000000-0000-4000-8000-000000000001','c0000001-0000-4000-8000-000000000002') EXCEPT SELECT * FROM r11_before)) THEN RAISE EXCEPTION 'listener mutated tags'; END IF; END $$;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',false);
SELECT (public.upsert_starter_track('deezer','919191001','track','R11 track','R11 artist',null,null,null,'Human-curated fixture',false,true,ARRAY['b0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-000000000004']::uuid[],'starter-picks')).id;
RESET ROLE;
DO $$ BEGIN
IF NOT EXISTS(SELECT 1 FROM public.entity_preference_tags WHERE entity_id='c0000000-0000-4000-8000-000000000001' AND tag_id='b0000000-0000-4000-8000-000000000002' AND source='system' AND weight=1.25) THEN RAISE EXCEPTION 'curator projection broken'; END IF;
IF EXISTS(SELECT 1 FROM public.entity_preference_tags WHERE entity_id='c0000000-0000-4000-8000-000000000001' AND tag_id='b0000000-0000-4000-8000-000000000005') THEN RAISE EXCEPTION 'explicit curate removal failed'; END IF;
IF EXISTS(SELECT * FROM r11_before WHERE tag_id IN ('b0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-000000000004') EXCEPT SELECT * FROM public.entity_preference_tags) THEN RAISE EXCEPTION 'history provenance overwritten'; END IF;
IF EXISTS(SELECT 1 FROM public.entity_preference_tags WHERE entity_id='c0000001-0000-4000-8000-000000000002') THEN RAISE EXCEPTION 'unreviewed entity contaminated'; END IF;
END $$;

-- Source edits may not implicitly turn old defaults into independent tags.
DO $$ BEGIN
IF has_schema_privilege('authenticated','catalog_private','USAGE') THEN RAISE EXCEPTION 'private schema exposed'; END IF;
IF has_table_privilege('authenticated','catalog_private.starter_default_quarantine','INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'quarantine writable by browser'; END IF;
IF has_table_privilege('authenticated','public.entity_preference_tags','INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'direct global tag writes allowed'; END IF;
END $$;

SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',false);
-- Capture a new default, then clear and deactivate the source.
UPDATE public.starter_sources SET default_tag_slugs=ARRAY['r11-listener-only'] WHERE id='e0000000-0000-4000-8000-000000000001';
UPDATE public.starter_sources SET default_tag_slugs=ARRAY[]::text[], is_active=false WHERE id='e0000000-0000-4000-8000-000000000001';
UPDATE public.starter_source_items SET status='removed', starter_track_id=NULL WHERE source_id='e0000000-0000-4000-8000-000000000001';
SELECT (public.upsert_starter_track('deezer','919191001','track','R11 track','R11 artist',null,null,null,'Same pick after source edit',false,true,ARRAY['b0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000006','b0000000-0000-4000-8000-000000000002']::uuid[],'starter-picks')).id;
RESET ROLE;
DO $$ BEGIN
IF EXISTS(SELECT 1 FROM public.entity_preference_tags WHERE entity_id='c0000000-0000-4000-8000-000000000001' AND tag_id='b0000000-0000-4000-8000-000000000006') THEN RAISE EXCEPTION 'changed default rehabilitated'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.entity_preference_tags WHERE entity_id='c0000000-0000-4000-8000-000000000001' AND tag_id='b0000000-0000-4000-8000-000000000001' AND source='system' AND weight=2) THEN RAISE EXCEPTION 'historical default changed'; END IF;
END $$;

SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',false);
DELETE FROM public.starter_sources WHERE id='e0000000-0000-4000-8000-000000000001';
INSERT INTO public.starter_sources(id,provider,provider_source_id,title,url,default_tag_slugs) VALUES ('e0000001-0000-4000-8000-000000000001','apple_music','r11fixture','Reimported fixture','https://example.invalid',ARRAY[]::text[]);
INSERT INTO public.starter_source_items(source_id,source_item_id,source_position,title,starter_track_id,status) VALUES ('e0000001-0000-4000-8000-000000000001','fixture',1,'R11 track','d0000000-0000-4000-8000-000000000001','synced');
SELECT (public.upsert_starter_track('deezer','919191001','track','R11 track','R11 artist',null,null,null,'Reimported pick',false,true,ARRAY['b0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000006','b0000000-0000-4000-8000-000000000002']::uuid[],'starter-picks')).id;
RESET ROLE;
DO $$ BEGIN
IF EXISTS(SELECT 1 FROM public.entity_preference_tags WHERE entity_id='c0000000-0000-4000-8000-000000000001' AND tag_id='b0000000-0000-4000-8000-000000000006') THEN RAISE EXCEPTION 'reimport rehabilitated default'; END IF;
IF (SELECT count(*) FROM catalog_private.starter_default_quarantine WHERE provider='deezer' AND provider_id='919191001' AND tag_slug IN ('r11-default','r11-listener-only')) <> 2 THEN RAISE EXCEPTION 'durable default provenance missing'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.entity_preference_tags WHERE entity_id='c0000000-0000-4000-8000-000000000001' AND tag_id='b0000000-0000-4000-8000-000000000001' AND source='system' AND weight=2) THEN RAISE EXCEPTION 'historical default changed on reimport'; END IF;
END $$;
SELECT 'ok 1 - listener knowledge writes inert/denied; historical tags and curator authority retained';
ROLLBACK;
