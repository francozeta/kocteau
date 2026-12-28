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
-- Disposable synthetic fixtures only.
INSERT INTO public.reviews(id,author_id,entity_id,rating,title,body) VALUES
('f0000001-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000001',4,'Reader fixture','Test'),
('f0000002-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000002','c0000001-0000-4000-8000-000000000002',4,'Reader fixture 2','Test');
INSERT INTO public.user_preference_tags(user_id,tag_id,weight,source) VALUES ('a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001',1,'onboarding');
CREATE TEMP TABLE r2_tags AS SELECT * FROM public.entity_preference_tags;
CREATE TEMP TABLE r2_starter_tags AS SELECT * FROM public.starter_track_tags;
CREATE TEMP TABLE r2_reviews AS SELECT * FROM public.reviews;
CREATE TEMP TABLE r2_acl AS SELECT oid, proacl FROM pg_proc WHERE oid IN ('public.get_recommended_review_ids(integer,numeric,timestamptz,uuid)'::regprocedure,'public.get_starter_tracks(integer)'::regprocedure,'public.get_starter_tracks_for_surface(integer,text,text,text[])'::regprocedure);
SELECT set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',false);
DO $$ BEGIN
ASSERT NOT EXISTS((SELECT * FROM r2_tags EXCEPT SELECT * FROM public.entity_preference_tags) UNION ALL (SELECT * FROM public.entity_preference_tags EXCEPT SELECT * FROM r2_tags));
ASSERT NOT EXISTS((SELECT * FROM r2_starter_tags EXCEPT SELECT * FROM public.starter_track_tags) UNION ALL (SELECT * FROM public.starter_track_tags EXCEPT SELECT * FROM r2_starter_tags));
ASSERT NOT EXISTS((SELECT * FROM r2_reviews EXCEPT SELECT * FROM public.reviews) UNION ALL (SELECT * FROM public.reviews EXCEPT SELECT * FROM r2_reviews));
ASSERT NOT has_function_privilege('anon','public.get_recommended_review_ids(integer,numeric,timestamptz,uuid)','EXECUTE');
ASSERT has_function_privilege('authenticated','public.get_recommended_review_ids(integer,numeric,timestamptz,uuid)','EXECUTE');
ASSERT NOT EXISTS(SELECT 1 FROM r2_acl a JOIN pg_proc p ON p.oid=a.oid WHERE p.proacl IS DISTINCT FROM a.proacl);
ASSERT (SELECT reason<>'entity_taste' FROM public.get_recommended_review_ids(30) WHERE review_id='f0000001-0000-4000-8000-000000000001');
ASSERT (SELECT matched_tag_count=0 FROM public.get_starter_tracks_for_surface(12,'search','r2',ARRAY(SELECT provider_id FROM public.starter_tracks WHERE provider_id<>'919191001')) WHERE provider_id='919191001');
ASSERT NOT EXISTS(SELECT 1 FROM public.get_starter_tracks(12) WHERE provider_id='919191001' AND matched_tag_count>0);
END $$;
-- Clearing or deleting a source and reimporting must not make its old
-- defaults taste matches again. Ranking reads the private durable snapshot.
UPDATE public.starter_sources SET default_tag_slugs=ARRAY[]::text[], is_active=false WHERE id='e0000000-0000-4000-8000-000000000001';
DELETE FROM public.starter_sources WHERE id='e0000000-0000-4000-8000-000000000001';
INSERT INTO public.starter_sources(id,provider,provider_source_id,title,url,default_tag_slugs) VALUES ('e0000001-0000-4000-8000-000000000001','apple_music','r11fixture','Reimported fixture','https://example.invalid',ARRAY[]::text[]);
INSERT INTO public.starter_source_items(source_id,source_item_id,source_position,title,starter_track_id,status) VALUES ('e0000001-0000-4000-8000-000000000001','fixture',1,'R11 track','d0000000-0000-4000-8000-000000000001','synced');
DO $$ BEGIN
ASSERT (SELECT matched_tag_count=0 FROM public.get_starter_tracks_for_surface(12,'search','r2',ARRAY(SELECT provider_id FROM public.starter_tracks WHERE provider_id<>'919191001')) WHERE provider_id='919191001');
ASSERT NOT EXISTS(SELECT 1 FROM public.get_starter_tracks(12) WHERE provider_id='919191001' AND matched_tag_count>0);
END $$;
INSERT INTO public.user_preference_tags(user_id,tag_id,weight,source) VALUES ('a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000004',2,'onboarding');
CREATE TEMP TABLE r2_manual_score AS SELECT * FROM public.get_recommended_review_ids(30);
UPDATE public.entity_preference_tags SET weight=3 WHERE entity_id='c0000000-0000-4000-8000-000000000001' AND source='manual';
DO $$ BEGIN
ASSERT EXISTS(SELECT 1 FROM r2_manual_score WHERE review_id='f0000001-0000-4000-8000-000000000001' AND reason='entity_taste');
ASSERT NOT EXISTS((SELECT * FROM r2_manual_score EXCEPT SELECT * FROM public.get_recommended_review_ids(30)) UNION ALL (SELECT * FROM public.get_recommended_review_ids(30) EXCEPT SELECT * FROM r2_manual_score));
END $$;

-- A bookmarked review is still useful for author affinity, but must not
-- turn the song into a personal preference.
DELETE FROM public.user_preference_tags
WHERE user_id='a0000000-0000-4000-8000-000000000001' AND tag_id='b0000000-0000-4000-8000-000000000004';
INSERT INTO public.review_bookmarks(user_id,review_id) VALUES
('a0000000-0000-4000-8000-000000000001','f0000001-0000-4000-8000-000000000001');
DO $$ BEGIN
ASSERT (SELECT reason='author_affinity' FROM public.get_recommended_review_ids(30) WHERE review_id='f0000001-0000-4000-8000-000000000001');
END $$;
-- The current Library is the intentional music-save source. The old table
-- remains untouched, but cannot silently stand in for a current save.
INSERT INTO public.entity_library_items(user_id,entity_id,item_type,source)
VALUES('a0000000-0000-4000-8000-000000000001','c0000001-0000-4000-8000-000000000002','library','fixture');
DO $$ BEGIN
ASSERT (SELECT reason='familiar_entity' FROM public.get_recommended_review_ids(30) WHERE review_id='f0000002-0000-4000-8000-000000000002');
END $$;

-- Verify the unchanged keyset contract across two stable pages.
CREATE TEMP TABLE r2_page_one AS SELECT * FROM public.get_recommended_review_ids(1) LIMIT 1;
DO $$ BEGIN
ASSERT (SELECT count(*) FROM r2_page_one)=1;
ASSERT EXISTS(
  SELECT 1 FROM r2_page_one p
    CROSS JOIN LATERAL public.get_recommended_review_ids(1,p.score,p.created_at,p.review_id) next_page
  WHERE next_page.review_id<>p.review_id
);
ASSERT NOT EXISTS(
  SELECT 1 FROM r2_page_one p
    CROSS JOIN LATERAL public.get_recommended_review_ids(1,p.score,p.created_at,p.review_id) next_page
  WHERE next_page.review_id=p.review_id
);
END $$;

SELECT 'ok 1 - legacy provenance is quarantined and review reading stays distinct';
ROLLBACK;
