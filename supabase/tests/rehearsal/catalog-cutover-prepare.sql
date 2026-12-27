BEGIN;
SET LOCAL plpgsql.check_asserts = on;

-- The staged rehearsal intentionally uses an unmigrated, disposable database.
DO $$
BEGIN
  ASSERT to_regnamespace('catalog_private') IS NULL, 'expected historical schema';
  ASSERT to_regprocedure('public.publish_catalog_review(uuid,text,public.entity_type,text,numeric,text,text,boolean,jsonb)') IS NULL, 'expansion is already installed';
  ASSERT has_function_privilege('authenticated','public.create_review_with_entity(text,text,public.entity_type,text,text,text,text,text,text,numeric,boolean,text,text,text,text,text,text,date,text)','EXECUTE'), 'legacy baseline must exist';
END;
$$;

INSERT INTO auth.users(id,email) VALUES
 ('72000000-0000-4000-8000-000000000001','cutover-a@example.invalid'),
 ('72000000-0000-4000-8000-000000000002','cutover-b@example.invalid'),
 ('72000000-0000-4000-8000-000000000003','cutover-c@example.invalid');
INSERT INTO public.profiles(id,username,onboarded,taste_onboarded) VALUES
 ('72000000-0000-4000-8000-000000000001','cutover_a',true,true),
 ('72000000-0000-4000-8000-000000000002','cutover_b',true,true),
 ('72000000-0000-4000-8000-000000000003','cutover_c',true,true)
ON CONFLICT(id) DO UPDATE SET username=EXCLUDED.username,onboarded=true,taste_onboarded=true;

-- Seed through the actual historical RPCs, not by manufacturing their rows.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','72000000-0000-4000-8000-000000000001',true);
SELECT * FROM public.create_review_with_entity(
 'deezer','9908701','track','Historical title',
 p_artist_name=>'Historical artist',p_review_title=>'Historical review',p_review_body=>'Historical body',p_rating=>4,
 p_artist_provider_id=>'9908702',p_album_provider_id=>'9908703',p_album_title=>'Historical album',
 p_album_release_date=>'2015-01-01',p_album_record_type=>'album');
SELECT * FROM public.set_entity_library_item(
 (SELECT id FROM public.entities WHERE provider='deezer' AND type='track' AND provider_id='9908701'),
 'library',true,'track:hero');
RESET ROLE;
INSERT INTO public.rate_limit_windows(scope,identifier,window_start,request_count,updated_at)
VALUES('review:create','72000000-0000-4000-8000-000000000001',clock_timestamp(),3,clock_timestamp());

-- Snapshot exact historical row values including generated short IDs.
-- This non-exposed schema exists only on the disposable rehearsal database.
CREATE SCHEMA k1_cutover_rehearsal;
REVOKE ALL ON SCHEMA k1_cutover_rehearsal FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE k1_cutover_rehearsal.catalog AS
SELECT to_jsonb(e) AS entity,to_jsonb(a) AS artist,to_jsonb(al) AS album
FROM public.entities e
JOIN public.artists a ON a.id=e.artist_id
JOIN public.entities al ON al.id=e.parent_album_id
WHERE e.provider='deezer' AND e.type='track' AND e.provider_id='9908701';

CREATE TABLE k1_cutover_rehearsal.associations(
  actor uuid PRIMARY KEY,
  review jsonb NOT NULL,
  library_item jsonb NOT NULL
);
INSERT INTO k1_cutover_rehearsal.associations(actor,review,library_item)
SELECT r.author_id,to_jsonb(r),to_jsonb(li)
FROM public.reviews r JOIN public.entity_library_items li ON li.user_id=r.author_id AND li.entity_id=r.entity_id
JOIN public.entities e ON e.id=r.entity_id
WHERE e.provider='deezer' AND e.type='track' AND e.provider_id='9908701'
AND r.author_id='72000000-0000-4000-8000-000000000001';
CREATE TABLE k1_cutover_rehearsal.legacy_window AS
SELECT to_jsonb(w) AS window FROM public.rate_limit_windows w
WHERE scope='review:create' AND identifier='72000000-0000-4000-8000-000000000001';

CREATE FUNCTION k1_cutover_rehearsal.assert_historical_rows() RETURNS void
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  ASSERT (SELECT count(*)=1 FROM k1_cutover_rehearsal.catalog), 'catalog snapshot missing';
  ASSERT (SELECT count(*)=1 FROM k1_cutover_rehearsal.legacy_window), 'window snapshot missing';
  ASSERT EXISTS(SELECT 1 FROM k1_cutover_rehearsal.associations WHERE actor='72000000-0000-4000-8000-000000000001'), 'legacy association snapshot missing';
  ASSERT EXISTS(
   SELECT 1 FROM k1_cutover_rehearsal.catalog s
   JOIN public.entities e ON e.id=(s.entity->>'id')::uuid
   JOIN public.artists a ON a.id=(s.artist->>'id')::uuid
   JOIN public.entities al ON al.id=(s.album->>'id')::uuid
   WHERE to_jsonb(e)=s.entity AND to_jsonb(a)=s.artist AND to_jsonb(al)=s.album
  ), 'historical catalog values or relations changed';
  ASSERT NOT EXISTS(
   SELECT 1 FROM k1_cutover_rehearsal.associations s
   WHERE NOT EXISTS(SELECT 1 FROM public.reviews r WHERE r.id=(s.review->>'id')::uuid AND to_jsonb(r)=s.review)
      OR NOT EXISTS(SELECT 1 FROM public.entity_library_items li WHERE li.user_id=s.actor AND li.entity_id=(s.library_item->>'entity_id')::uuid AND li.item_type='library' AND to_jsonb(li)=s.library_item)
  ), 'review UUID/content or library association changed';
  ASSERT EXISTS(
   SELECT 1 FROM k1_cutover_rehearsal.legacy_window s
   JOIN public.rate_limit_windows w ON w.scope=s.window->>'scope' AND w.identifier=s.window->>'identifier'
   WHERE to_jsonb(w)=s.window
  ), 'historical quota row changed';
END;
$$;
SELECT k1_cutover_rehearsal.assert_historical_rows();
SELECT 'K1 PASS: historical legacy publish/save and exact row snapshot' AS result;
COMMIT;
