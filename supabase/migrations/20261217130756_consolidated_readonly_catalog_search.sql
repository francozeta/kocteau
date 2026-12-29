-- Additive read-only endpoint. Existing RPCs remain available to older clients.
CREATE FUNCTION public.search_local_catalog(p_query text, p_scope text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $function$
SELECT CASE WHEN length(p_query) BETWEEN 2 AND 80 AND p_scope IN ('all','track','album','artist')
THEN jsonb_build_object(
  'track_title', CASE WHEN p_scope IN ('all','track') THEN (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' ORDER BY r.ordinality), '[]'::jsonb) FROM public.search_local_entities(p_query, 'track'::public.entity_type, 'title', 18) WITH ORDINALITY AS r) ELSE '[]'::jsonb END,
  'track_artist', CASE WHEN p_scope IN ('all','track') THEN (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' ORDER BY r.ordinality), '[]'::jsonb) FROM public.search_local_entities(p_query, 'track'::public.entity_type, 'artist_name', 18) WITH ORDINALITY AS r) ELSE '[]'::jsonb END,
  'album_title', CASE WHEN p_scope IN ('all','album') THEN (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' ORDER BY r.ordinality), '[]'::jsonb) FROM public.search_local_entities(p_query, 'album'::public.entity_type, 'title', 18) WITH ORDINALITY AS r) ELSE '[]'::jsonb END,
  'album_artist', CASE WHEN p_scope IN ('all','album') THEN (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' ORDER BY r.ordinality), '[]'::jsonb) FROM public.search_local_entities(p_query, 'album'::public.entity_type, 'artist_name', 18) WITH ORDINALITY AS r) ELSE '[]'::jsonb END,
  'artists', CASE WHEN p_scope IN ('all','artist') THEN (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' ORDER BY r.ordinality), '[]'::jsonb) FROM public.search_local_artists(p_query, 18) WITH ORDINALITY AS r) ELSE '[]'::jsonb END,
  'starter_title', CASE WHEN p_scope IN ('all','track') THEN (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' ORDER BY r.ordinality), '[]'::jsonb) FROM public.search_local_starter_tracks(p_query, 'title', 18) WITH ORDINALITY AS r) ELSE '[]'::jsonb END,
  'starter_artist', CASE WHEN p_scope IN ('all','track') THEN (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' ORDER BY r.ordinality), '[]'::jsonb) FROM public.search_local_starter_tracks(p_query, 'artist_name', 18) WITH ORDINALITY AS r) ELSE '[]'::jsonb END
) ELSE '{}'::jsonb END;
$function$;
REVOKE ALL ON FUNCTION public.search_local_catalog(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_local_catalog(text,text) TO anon, authenticated;
