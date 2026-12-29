-- F49: owner-only, separately approved correction. Never auto-run on deploy.
-- Metropolitan Stock Exchange circular MSE/LIST/16211/2024 (23 Oct 2024):
-- https://www.msei.in/SX-Content/Circulars/2024/October/Circular-16211.pdf
-- NSE circular NSE/CML/64562 (15 Oct 2024):
-- https://nsearchives.nseindia.com/content/circulars/CML64562.pdf
-- Effective 28 Oct 2024: INE089A01023 -> INE089A01031; INR 5 -> INR 1.
-- Execute in a single owner transaction on a reviewed target. A recovery
-- branch and approval are required for production. No share-count, price,
-- corporate-action, historical-statement or listing-evidence values change.
LOCK TABLE public.companies IN SHARE ROW EXCLUSIVE MODE;
DO $identity$
DECLARE
  issuer public.companies%ROWTYPE;
  matched integer;
  changed integer;
BEGIN
  SELECT count(*) INTO matched FROM public.companies
  WHERE symbol = 'DRREDDY' OR isin IN ('INE089A01023', 'INE089A01031');
  IF matched <> 1 THEN
    RAISE EXCEPTION 'F49: expected one unambiguous issuer, found %', matched;
  END IF;
  SELECT * INTO STRICT issuer FROM public.companies WHERE symbol = 'DRREDDY' FOR UPDATE;
  IF issuer.bse_code IS DISTINCT FROM '500124' OR issuer.nse_symbol IS DISTINCT FROM 'DRREDDY'
     OR issuer.isin NOT IN ('INE089A01023', 'INE089A01031') OR issuer.face_value NOT IN (1, 5)
     OR issuer.as_of IS NULL OR issuer.as_of < DATE '2024-10-28' THEN
    RAISE EXCEPTION 'F49: unexpected issuer identity, face value, or as-of date';
  END IF;
  IF issuer.isin = 'INE089A01031' AND issuer.face_value = 1 THEN
    RETURN;
  END IF;
  UPDATE public.companies SET isin = 'INE089A01031', face_value = 1, updated_at = clock_timestamp()
  WHERE id = issuer.id AND isin = issuer.isin AND face_value = issuer.face_value;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN RAISE EXCEPTION 'F49: issuer update count %', changed; END IF;
  REFRESH MATERIALIZED VIEW public.mv_company_ttm_ratios;
  IF NOT EXISTS (SELECT 1 FROM public.mv_company_ttm_ratios WHERE company_id = issuer.id AND face_value = 1) THEN
    RAISE EXCEPTION 'F49: ratio view face value did not reconcile';
  END IF;
END;
$identity$;
