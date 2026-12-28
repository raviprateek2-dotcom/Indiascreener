-- F52: preserve the original 16 integral digits, but represent one actual share
-- exactly in crore units. Run as owner in an explicit migration transaction,
-- on an isolated recovery branch first. This is NOT runtime DDL.
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
SET LOCAL search_path = public, pg_catalog;

DO $precision$
DECLARE
  mv regclass := 'public.mv_company_ttm_ratios'::regclass;
  mv_owner oid;
  old_view text;
  old_indexes text[];
  old_acl jsonb;
  item record;
  statement text;
  target_scale integer;
BEGIN
  SELECT numeric_scale INTO STRICT target_scale FROM information_schema.columns
  WHERE table_schema='public' AND table_name='companies' AND column_name='shares_outstanding';
  IF target_scale = 7 THEN
    RETURN;
  ELSIF target_scale <> 2 THEN
    RAISE EXCEPTION 'Unexpected company share scale: %', target_scale;
  END IF;

  -- The ratio view depends on the column type. Rebuild only this exact view;
  -- fail on unexpected metadata or dependent objects instead of CASCADE.
  SELECT relowner INTO STRICT mv_owner FROM pg_class WHERE oid=mv;
  IF mv_owner <> current_user::regrole::oid OR EXISTS (
    SELECT 1 FROM pg_class WHERE oid=mv AND
      (relkind <> 'm' OR relpersistence <> 'p' OR reloptions IS NOT NULL OR reltablespace <> 0 OR NOT relispopulated)
  ) OR obj_description(mv,'pg_class') IS NOT NULL
    OR EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid=mv AND (attacl IS NOT NULL OR col_description(mv,attnum) IS NOT NULL))
    OR EXISTS (SELECT 1 FROM pg_seclabel WHERE classoid='pg_class'::regclass AND objoid=mv)
    OR EXISTS (SELECT 1 FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid WHERE i.indrelid=mv
      AND (NOT i.indisvalid OR NOT i.indisready OR obj_description(c.oid,'pg_class') IS NOT NULL OR c.reloptions IS NOT NULL OR c.reltablespace <> 0))
  THEN
    RAISE EXCEPTION 'Unexpected ratio view metadata; review precision migration manually';
  END IF;

  SELECT pg_get_viewdef(mv,true) INTO old_view;
  SELECT array_agg(pg_get_indexdef(indexrelid) ORDER BY indexrelid) INTO old_indexes
    FROM pg_index WHERE indrelid=mv;
  IF cardinality(old_indexes) IS DISTINCT FROM 8 THEN
    RAISE EXCEPTION 'Unexpected ratio view index inventory';
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('grantee',a.grantee,'grantor',a.grantor,
    'privilege',a.privilege_type,'grantable',a.is_grantable)), '[]'::jsonb) INTO old_acl
  FROM pg_class c CROSS JOIN LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a WHERE c.oid=mv;
  IF EXISTS (SELECT 1 FROM jsonb_to_recordset(old_acl) AS a(grantor oid) WHERE grantor<>mv_owner) THEN
    RAISE EXCEPTION 'Non-owner grant chain on ratio view; manual review required';
  END IF;

  EXECUTE 'DROP MATERIALIZED VIEW public.mv_company_ttm_ratios RESTRICT';
  ALTER TABLE public.companies ALTER COLUMN shares_outstanding TYPE numeric(23,7);
  EXECUTE 'CREATE MATERIALIZED VIEW public.mv_company_ttm_ratios AS ' || old_view;
  FOREACH statement IN ARRAY old_indexes LOOP
    EXECUTE statement;
  END LOOP;

  -- Reconcile default ACLs on the recreated view with the original catalog.
  FOR item IN
    SELECT DISTINCT a.grantee FROM pg_class c CROSS JOIN LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
    WHERE c.oid='public.mv_company_ttm_ratios'::regclass AND a.grantee<>mv_owner
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.mv_company_ttm_ratios FROM %s',
      CASE WHEN item.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(item.grantee)) END);
  END LOOP;
  FOR item IN
    SELECT * FROM jsonb_to_recordset(old_acl) AS a(grantee oid,privilege text,grantable boolean)
    WHERE grantee<>mv_owner
  LOOP
    EXECUTE format('GRANT %s ON TABLE public.mv_company_ttm_ratios TO %s%s', item.privilege,
      CASE WHEN item.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(item.grantee)) END,
      CASE WHEN item.grantable THEN ' WITH GRANT OPTION' ELSE '' END);
  END LOOP;
END;
$precision$;

ALTER TABLE public.company_share_history
  ALTER COLUMN shares_outstanding TYPE numeric(23,7),
  ADD COLUMN IF NOT EXISTS source_url TEXT,
  ADD COLUMN IF NOT EXISTS source_sha256 CHAR(64),
  ADD COLUMN IF NOT EXISTS filing_reference TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
