DO $$
BEGIN
  ASSERT to_regnamespace('catalog_private') IS NULL, 'expansion already applied';
  PERFORM k1_cutover_rehearsal.assert_historical_rows();
END;
$$;
