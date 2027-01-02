-- V18 / F04, F05, F23: owner-only transactional published-ratio rebuild.
-- Rehearse on isolated data first; retain exact original index and ACL inventory.
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
SET LOCAL search_path = public, pg_catalog;

DO $ratio_basis$
DECLARE
  mv regclass := 'public.mv_company_ttm_ratios'::regclass;
  mv_owner oid;
  old_indexes text[];
  old_acl jsonb;
  item record;
  statement text;
  old_count bigint;
  new_count bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid=mv AND attname='roe_profit_basis' AND NOT attisdropped) THEN
    -- Fresh/bootstrap and already-applied databases have the new definition.
    IF NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid=mv AND attname='roe_equity_period_end' AND NOT attisdropped)
       OR pg_get_viewdef(mv,true) NOT LIKE '%consecutive_gaps%' THEN
      RAISE EXCEPTION 'Unexpected partially applied V18 ratio definition';
    END IF;
    RETURN;
  END IF;
  SELECT count(*) INTO old_count FROM public.companies;

  -- Rebuild only the published ratio view;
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
    RAISE EXCEPTION 'Unexpected ratio view metadata; review ratio migration manually';
  END IF;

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
  EXECUTE $serving$CREATE MATERIALIZED VIEW public.mv_company_ttm_ratios AS
WITH latest_annual AS (
    SELECT DISTINCT ON (company_id)
        company_id,
        sales AS annual_sales,
        operating_profit AS annual_op,
        net_profit AS annual_np,
        equity_capital,
        reserves,
        (equity_capital + reserves) AS net_worth,
        borrowings AS total_debt,
        (equity_capital + reserves + borrowings) AS capital_employed,
        (operating_profit - depreciation) AS ebit,
        eps AS annual_eps,
        dividend_payout_percent,
        period_end AS annual_period_end
    FROM financial_statements
    WHERE statement_type = 'annual' AND reporting_type = 'consolidated'
    ORDER BY company_id, period_end DESC
),
annual_3yr_ago AS (
    SELECT DISTINCT ON (company_id)
        company_id,
        sales AS sales_3yr,
        net_profit AS np_3yr
    FROM financial_statements
    WHERE statement_type = 'annual' AND reporting_type = 'consolidated'
      AND period_end <= (CURRENT_DATE - INTERVAL '3 years')
    ORDER BY company_id, period_end DESC
),
annual_5yr_ago AS (
    SELECT DISTINCT ON (company_id)
        company_id,
        sales AS sales_5yr,
        net_profit AS np_5yr
    FROM financial_statements
    WHERE statement_type = 'annual' AND reporting_type = 'consolidated'
      AND period_end <= (CURRENT_DATE - INTERVAL '5 years')
    ORDER BY company_id, period_end DESC
),
quarter_totals AS (
    SELECT
        company_id,
        CASE WHEN COUNT(sales) = 4 THEN SUM(sales) END AS ttm_sales,
        CASE WHEN COUNT(operating_profit) = 4 THEN SUM(operating_profit) END AS ttm_op,
        CASE WHEN COUNT(net_profit) = 4 THEN SUM(net_profit) END AS ttm_np,
        CASE WHEN COUNT(eps) = 4 THEN SUM(eps) END AS ttm_eps,
        CASE WHEN COUNT(interest) = 4 THEN SUM(interest) END AS ttm_interest,
        COUNT(*) AS qtr_count,
        COUNT(*) FILTER (WHERE next_older_gap BETWEEN 75 AND 110 AND rn < 4) AS consecutive_gaps,
        MIN(period_end) AS min_qtr_end,
        MAX(period_end) AS max_qtr_end
    FROM (
        SELECT company_id, sales, operating_profit, net_profit, eps, interest, period_end,
               ROW_NUMBER() OVER (PARTITION BY company_id ORDER BY period_end DESC) as rn,
               period_end - LEAD(period_end) OVER (PARTITION BY company_id ORDER BY period_end DESC) AS next_older_gap
        FROM financial_statements
        WHERE statement_type = 'quarterly' AND reporting_type = 'consolidated'
    ) q
    WHERE q.rn <= 4
    GROUP BY company_id
),
ttm_quarters AS (
    -- All three adjacent quarter gaps must be plausible; span alone is insufficient.
    SELECT * FROM quarter_totals
    WHERE qtr_count = 4 AND consecutive_gaps = 3
      AND (max_qtr_end - min_qtr_end) BETWEEN 250 AND 300
)
SELECT
    c.id AS company_id,
    c.symbol,
    c.name,
    c.sector,
    c.industry,
    c.current_price,
    c.market_cap,
    c.high_52w,
    c.low_52w,
    c.face_value,
    -- Valuation Ratios (require 4 consecutive quarters spanning 250-300 days; F04)
    CASE
        WHEN tq.ttm_eps > 0 AND c.current_price > 0 THEN ROUND((c.current_price / tq.ttm_eps)::numeric, 2)
        ELSE NULL
    END AS pe_ratio,

    CASE
        WHEN COALESCE(la.net_worth, 0) > 0 AND c.shares_outstanding > 0 THEN
            ROUND((c.current_price / (la.net_worth / c.shares_outstanding))::numeric, 2)
        ELSE NULL
    END AS price_to_book,

    CASE
        WHEN COALESCE(la.net_worth, 0) > 0 AND c.shares_outstanding > 0 THEN
            ROUND((la.net_worth / c.shares_outstanding)::numeric, 2)
        ELSE 0.00
    END AS book_value,

    -- Profitability Ratios
    -- ROCE: EBIT / Capital Employed * 100
    CASE
        WHEN COALESCE(la.capital_employed, 0) > 0 THEN
            ROUND(((la.ebit / la.capital_employed) * 100)::numeric, 2)
        ELSE NULL
    END AS roce,

    -- ROE: Net Profit / Net Worth * 100 (handles negative equity safely)
    CASE
        WHEN COALESCE(la.net_worth, 0) > 0 THEN
            ROUND(((
              CASE WHEN tq.company_id IS NOT NULL
                   THEN tq.ttm_np ELSE la.annual_np END
              / la.net_worth) * 100)::numeric, 2)
        ELSE NULL
    END AS roe,

    -- Operating Margin % (NULL when sales <= 0 or missing; F56)
    CASE
        WHEN COALESCE(
          CASE WHEN tq.company_id IS NOT NULL
               THEN tq.ttm_sales ELSE la.annual_sales END, 0
        ) > 0 THEN
            ROUND(((
              CASE WHEN tq.company_id IS NOT NULL
                   THEN tq.ttm_op ELSE la.annual_op END
              / CASE WHEN tq.company_id IS NOT NULL
                     THEN tq.ttm_sales ELSE la.annual_sales END
            ) * 100)::numeric, 2)
        ELSE NULL
    END AS opm_percent,

    -- Leverage
    CASE
        WHEN COALESCE(la.net_worth, 0) > 0 THEN
            ROUND((la.total_debt / la.net_worth)::numeric, 2)
        ELSE NULL
    END AS debt_to_equity,

    COALESCE(la.total_debt, 0) AS total_debt,

    -- Interest Coverage
    CASE
        WHEN COALESCE(tq.ttm_interest, 0) > 0 THEN
            ROUND((la.ebit / tq.ttm_interest)::numeric, 2)
        ELSE 99.99
    END AS interest_coverage,

    -- Absolute Fundamentals
    tq.ttm_sales AS ttm_sales,
    tq.ttm_np AS ttm_net_profit,
    tq.ttm_eps AS ttm_eps,

    -- Growth CAGRs
    CASE
        WHEN COALESCE(a3.sales_3yr, 0) > 0 AND COALESCE(la.annual_sales, 0) > 0 THEN
            ROUND((((POWER((la.annual_sales / a3.sales_3yr)::float, (1.0/3.0)) - 1.0) * 100))::numeric, 2)
        ELSE 0.00
    END AS sales_growth_3yr,

    CASE
        WHEN COALESCE(a5.sales_5yr, 0) > 0 AND COALESCE(la.annual_sales, 0) > 0 THEN
            ROUND((((POWER((la.annual_sales / a5.sales_5yr)::float, (1.0/5.0)) - 1.0) * 100))::numeric, 2)
        ELSE 0.00
    END AS sales_growth_5yr,

    CASE
        WHEN COALESCE(a3.np_3yr, 0) > 0 AND COALESCE(la.annual_np, 0) > 0 THEN
            ROUND((((POWER((la.annual_np / a3.np_3yr)::float, (1.0/3.0)) - 1.0) * 100))::numeric, 2)
        ELSE 0.00
    END AS profit_growth_3yr,

    CASE
        WHEN COALESCE(a5.np_5yr, 0) > 0 AND COALESCE(la.annual_np, 0) > 0 THEN
            ROUND((((POWER((la.annual_np / a5.np_5yr)::float, (1.0/5.0)) - 1.0) * 100))::numeric, 2)
        ELSE 0.00
    END AS profit_growth_5yr,

    -- Dividend Yield %
    CASE
        WHEN COALESCE(la.dividend_payout_percent, 0) > 0 AND COALESCE(la.annual_eps, tq.ttm_eps, 0) > 0 AND COALESCE(c.current_price, 0) > 0 THEN
            LEAST(25.00, ROUND((((COALESCE(la.annual_eps, tq.ttm_eps) * la.dividend_payout_percent / 100.0) / c.current_price) * 100)::numeric, 2))
        WHEN la.dividend_payout_percent = 0 THEN 0.00
        ELSE NULL
    END AS dividend_yield,

    -- EV / EBITDA
    ROUND(((c.market_cap + COALESCE(la.total_debt, 0)) / GREATEST(COALESCE(tq.ttm_op, la.annual_op, 1), 1))::numeric, 2) AS ev_to_ebitda,

    -- PEG Ratio
    CASE
        WHEN COALESCE(a3.np_3yr, 0) > 0 AND COALESCE(la.annual_np, 0) > 0 AND (POWER((la.annual_np / a3.np_3yr)::float, (1.0/3.0)) - 1.0) > 0.01 AND COALESCE(tq.ttm_eps, 0) > 0 THEN
            ROUND(((c.current_price / tq.ttm_eps) / (((POWER((la.annual_np / a3.np_3yr)::float, (1.0/3.0)) - 1.0) * 100)))::numeric, 2)
        ELSE NULL
    END AS peg_ratio,

    CURRENT_TIMESTAMP AS refreshed_at,
    'consolidated'::text AS reporting_basis,
    CASE WHEN la.net_worth > 0 AND tq.company_id IS NOT NULL AND tq.ttm_np IS NOT NULL THEN 'TTM'
         WHEN la.net_worth > 0 AND tq.company_id IS NULL AND la.annual_np IS NOT NULL THEN 'ANNUAL'
         ELSE NULL END::text AS roe_profit_basis,
    CASE WHEN la.net_worth > 0 AND tq.company_id IS NOT NULL AND tq.ttm_np IS NOT NULL THEN tq.max_qtr_end
         WHEN la.net_worth > 0 AND tq.company_id IS NULL AND la.annual_np IS NOT NULL THEN la.annual_period_end
         ELSE NULL END::text AS roe_profit_period_end,
    CASE WHEN la.net_worth > 0 AND (CASE WHEN tq.company_id IS NOT NULL THEN tq.ttm_np ELSE la.annual_np END) IS NOT NULL
         THEN la.annual_period_end ELSE NULL END::text AS roe_equity_period_end

FROM companies c
LEFT JOIN latest_annual la ON la.company_id = c.id
LEFT JOIN annual_3yr_ago a3 ON a3.company_id = c.id
LEFT JOIN annual_5yr_ago a5 ON a5.company_id = c.id
LEFT JOIN ttm_quarters tq ON tq.company_id = c.id$serving$;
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
  SELECT count(*) INTO new_count FROM public.mv_company_ttm_ratios;
  IF new_count <> old_count THEN
    RAISE EXCEPTION 'Ratio view row count drift: expected %, got %', old_count, new_count;
  END IF;
END;
$ratio_basis$;
