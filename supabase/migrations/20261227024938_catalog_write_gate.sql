BEGIN;
-- Deploy only with the compatible server handlers. The previous public
-- entry points cannot remain usable after this gate.
REVOKE INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.entities,public.artists FROM PUBLIC,anon,authenticated;
DROP POLICY IF EXISTS entities_insert_auth ON public.entities;
DROP POLICY IF EXISTS entities_update_auth ON public.entities;
REVOKE INSERT,UPDATE,TRUNCATE,REFERENCES,TRIGGER ON public.reviews FROM PUBLIC,anon,authenticated;
REVOKE DELETE ON public.reviews FROM PUBLIC,anon;
DROP POLICY IF EXISTS reviews_insert_own ON public.reviews;
GRANT UPDATE(title,body,rating,is_pinned) ON public.reviews TO authenticated;
REVOKE INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.entity_library_items FROM PUBLIC,anon,authenticated;
DROP POLICY IF EXISTS "Users can insert their entity library items" ON public.entity_library_items;
DROP POLICY IF EXISTS "Users can update their entity library items" ON public.entity_library_items;
DROP POLICY IF EXISTS "Users can delete their entity library items" ON public.entity_library_items;
REVOKE ALL ON FUNCTION public.create_review_with_entity(
  text,text,public.entity_type,text,text,text,text,text,text,numeric,boolean,text,text,text,text,text,text,date,text
) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.set_entity_library_item(uuid,text,boolean,text) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
