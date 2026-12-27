DO $$
BEGIN
  ASSERT to_regnamespace('catalog_private') IS NOT NULL, 'expansion missing';
  ASSERT EXISTS(SELECT 1 FROM k1_cutover_rehearsal.associations WHERE actor='72000000-0000-4000-8000-000000000002'), 'compatible pre-gate write missing';
  ASSERT has_function_privilege('authenticated','public.create_review_with_entity(text,text,public.entity_type,text,text,text,text,text,text,numeric,boolean,text,text,text,text,text,text,date,text)','EXECUTE'), 'gate already applied';
  PERFORM k1_cutover_rehearsal.assert_historical_rows();
END;
$$;
