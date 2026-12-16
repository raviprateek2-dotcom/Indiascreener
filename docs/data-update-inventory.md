# Indiscreener — Complete Platform Data & Update Inventory

> **Editable Reference Document** · **Snapshot Taken:** `2026-12-16 17:25 IST`  
> **Production API:** `https://indiscreener-api.vercel.app` (`dpl_7gS8ELxwzTrV4Ue8TnodUqpBc9uK`)  
> **Production Web:** `https://indiscreener.vercel.app` (`dpl_E4oMLJGyaz4e6AJXFcumS6R4KAFc`)  
> **Schedule Config:** [`vercel.json`](../vercel.json)

---

## 1. Automated Update Schedule (`vercel.json`)

All scheduled jobs run in **`Asia/Kolkata` (IST)** on Vercel (`indiscreener-api`).

| Schedule Name | Cron (`IST`) | Cadence | Function | Next Run (from `2026-12-16 16:01 IST`) | What It Updates |
|---|---|---|---|---|---|
| `daily-market-sync` | `30 18 * * 1-5` | Mon–Fri `18:30 IST` | `api/schedules/sync-market.ts` | **Today `2026-12-16 18:30 IST`** | `companies`, `price_history`, `mv_company_ttm_ratios`, `bulk_block_deals`, `documents_and_filings` (`ANNOUNCEMENT`), `shareholding_patterns`, `financial_statements` (25 cos), `market_indices`, `corporate_actions`, `market_news`, plus `phaseDFeeds` (`index_valuation_history`, `fno_ban_list`, `mutual_fund_schemes`, `index_option_chains`, `institutional_flows_daily`, `sector_fpi_flows`, `mtf_eligibility`, `slb_data`, `company_technicals`, `india_vix_history`, `ipo_tracker`, `commodity_snapshots`, `insider_trades`), `dataset_freshness`, `ingestion_runs` |
| `daily-market-article` | `0 19 * * 1-5` | Mon–Fri `19:00 IST` | `api/schedules/daily-article.ts` | **Today `2026-12-16 19:00 IST`** | Generates & inserts 1 daily market-mood article into `research_articles` |
| `alert-digest` | `0 20 * * 1-5` | Mon–Fri `20:00 IST` | `api/schedules/alert-digest.ts` | **Today `2026-12-16 20:00 IST`** | Evaluates watchlist/screen/filing/corporate-action alerts into `user_notifications` |
| `weekly-fundamentals-sync` | `0 8 * * 0` | Sunday `08:00 IST` | `api/schedules/sync-fundamentals.ts` | **Sunday `2026-12-20 08:00 IST`** | Refreshes up to 20 stalest companies (`updated_at < NOW() - 6 days`) via IndianAPI `/stock` + `/credit_ratings`, then refreshes `mv_company_ttm_ratios` |

---

## 2. Core Equities, Prices, Technicals & Fundamentals

| Dataset / Feature | Storage (Postgres Table & Key Columns) | Primary Source(s) & Pipeline | Last Updated (Prod Snapshot) | Update Schedule | Next Update |
|---|---|---|---|---|---|
| **Company Master & Live Quote** | `companies` (`symbol`, `isin`, `current_price`, `high_52w`, `low_52w`, `market_cap`, `data_source`, `as_of`, `updated_at`) | **NSE Bhavcopy** (`NSE_BHAVCOPY` via `marketAdapter.ts` → `runIngestionSync`), **IndianAPI** (`syncCompanyFromIndianApi`), **NSE Universe CSV** | `4,972` rows · `as_of: 2026-12-15` · `updated_at: 2026-12-15 13:14 UTC` (`18:44 IST`) | Daily `18:30 IST` Mon–Fri (`sync-market`) + Weekly `08:00 IST` Sun (`sync-fundamentals`, 20 cos) | `2026-12-16 18:30 IST` |
| **Daily OHLCV Price History** (`P03`) | `price_history` (`company_id`, `date`, `open`, `high`, `low`, `close`, `volume`, `delivery_volume`, `delivery_percentage`, `source`) | **NSE Bhavcopy** (`sync.ts`), **Yahoo Finance** (`priceHistoryHydrator.ts` lazy/backfill) | `1,122,695` rows · `max_date: 2026-12-16` · `created_at: 2026-12-16 09:30 UTC` | Daily `18:30 IST` Mon–Fri (`sync-market`) + lazy Yahoo hydration on miss | `2026-12-16 18:30 IST` |
| **Technical Indicators** (`P04`) | `company_technicals` (`company_id`, `as_of_date`, `session_count`, `rsi_14`, `sma_50`, `sma_200`, `macd_line`, `macd_signal`, `return_1d_pct`, `return_1m_pct`, `volume_20d_avg`) | **Derived from `price_history`** (`recomputeDailyTechnicals` in `phaseDFeeds.ts`) | `4,880` rows · `as_of_date: 2026-12-15` · `updated_at: 2026-12-16 08:22 UTC` | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`) | `2026-12-16 18:30 IST` |
| **Financial Statements (Annual & Quarterly)** (`P03`) | `financial_statements` (`company_id`, `statement_type`, `reporting_type`, `period_end`, `sales`, `operating_profit`, `net_profit`, `eps`, balance sheet & cash flow columns) | **NSE XBRL** (`syncFinancialResults(25, 1)` in `exchangeFeeds.ts` + `hydrateCompanyFinancialsIfNeeded` lazy), **IndianAPI `/stock` & `/statement`** (`sync-fundamentals.ts`) | `100,849` rows · `max_date: 2026-09-30` · `updated_at: 2026-12-16 09:21 UTC` | Daily `18:30 IST` (25 cos via NSE XBRL) + Weekly Sun `08:00 IST` (20 cos via IndianAPI) + lazy on company view | `2026-12-16 18:30 IST` |
| **Cash Flow Periods** | `financial_cash_flow_periods` (`company_id`, `reporting_type`, `period_start`, `period_end`, `cf_operating`, `cf_investing`, `cf_financing`, `cf_net`) | **NSE XBRL** (`exchangeFeeds.ts`) | `65` rows · `max_date: 2026-09-30` | Synced alongside NSE XBRL annual/quarterly ingestion | `2026-12-16 18:30 IST` |
| **Shareholding Patterns** | `shareholding_patterns` (`company_id`, `quarter_end`, `promoter_holding`, `fii_holding`, `dii_holding`, `public_holding`) | **NSE Shareholding Master** (`syncShareholdingPatterns` in `exchangeFeeds.ts`), **IndianAPI** | `20,766` rows · `max_date: 2026-11-25` · `created_at: 2026-12-14 13:13 UTC` | Daily `18:30 IST` Mon–Fri (`sync-market` → NSE SHP master) | `2026-12-16 18:30 IST` |
| **Corporate Actions** | `corporate_actions` (`company_id`, `action_type`, `ex_date`, `record_date`, `adjustment_factor`, `description`) | **NSE Corporate Actions API** (`syncCorporateActions` in `exchangeFeeds.ts`) | `12,729` rows · `max_ex_date: 2026-12-23` · `created_at: 2026-12-15 13:12 UTC` | Daily `18:30 IST` Mon–Fri (`sync-market`) | `2026-12-16 18:30 IST` |
| **Bulk & Block Deals** | `bulk_block_deals` (`company_id`, `deal_date`, `client_name`, `deal_type`, `quantity`, `trade_price`, `value_cr`) | **NSE Archives CSV** (`nsearchives.nseindia.com/content/equities/bulk.csv` & `block.csv` via `syncBulkAndBlockDeals`) | `2,225` rows · `max_date: 2026-12-15` | Daily `18:30 IST` Mon–Fri (`sync-market`) | `2026-12-16 18:30 IST` |
| **Filings & Announcements Metadata** (`P01`) | `documents_and_filings` (`company_id`, `category`, `title`, `date`, `url`, `file_size_mb`, `source`) | **NSE Corporate Announcements API** (`syncCorporateAnnouncements` in `exchangeFeeds.ts`) + BSE/NSE filing backfills | `9,338` rows · `max_date: 2026-12-15` · `created_at: 2026-12-16 08:38 UTC` | Daily `18:30 IST` Mon–Fri (`sync-market`, `ANNOUNCEMENT`) + batch for `CONCALL_TRANSCRIPT` / `FINANCIAL_RESULT` | `2026-12-16 18:30 IST` |
| **Full-Text Filing & Concall Chunks** (`P01`) | `mcp_filing_chunks` (`filing_id`, `ordinal`, `body`, `as_of`) | **Issuer PDF / Exchange XBRL & Transcript Extraction** (batch indexer) | `2,248` rows (`306` docs) · `max_date: 2026-11-14` | **Manual / Batch indexer** *(new PDFs require periodic chunking run)* | Manual / Periodic batch |
| **Analyst Consensus** (`M02`) | `analyst_consensus` (`company_id`, `estimate_date`, `coverage_count`, `mean_rating_score`, `consensus_label`, `revisions_json`) | **IndianAPI** (`syncCompanyFromIndianApi` / batch backfill) | `837` rows · `max_date: 2026-12-16` · `updated_at: 2026-12-16 08:22 UTC` | Weekly Sun `08:00 IST` (`sync-fundamentals`, 20 cos) + batch backfill | `2026-12-20 08:00 IST` |
| **Credit Rating Actions** (`M03`) | `credit_rating_actions` (`company_id`, `agency`, `instrument`, `action`, `old_grade`, `new_grade`, `outlook`, `effective_date`, `publication_title`) | **IndianAPI `/credit_ratings`** (`syncCompanyCreditRatings` in `phaseDFeeds.ts` + full-universe backfill) | `13,672` rows (`2,569` cos, `7` agencies) · `max_date: 2026-12-11` · `created_at: 2026-12-16 09:57 UTC` | Weekly Sun `08:00 IST` (`sync-fundamentals`, 20 stalest cos) | `2026-12-20 08:00 IST` |
| **Insider Trades** | `insider_trades` (`company_id`, `person_name`, `category`, `transaction_type`, `num_shares`, `value_cr`, `date`) | **NSE PIT** (`syncInsiderTrades` in `phaseDFeeds.ts`, non-fatal) | `86` rows · `max_date: 2024-03-19` · `created_at: 2026-11-30` | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`, non-fatal) | `2026-12-16 18:30 IST` |

---

## 3. Market Context, Indices, News, IPOs & Mutual Funds

| Dataset / Feature | Storage (Postgres Table) | Primary Source(s) & Pipeline | Last Updated (Prod Snapshot) | Update Schedule | Next Update |
|---|---|---|---|---|---|
| **Market Indices Live Snapshot** | `market_indices` (`symbol`, `name`, `category`, `current_value`, `change_pts`, `change_pct`, `pe_ratio`, `pb_ratio`, `dividend_yield`) | **NSE `allIndices` + Yahoo `^BSESN`** (`syncMarketIndicesAndFiiDii` in `exchangeFeeds.ts`) | `145` rows · `updated_at: 2026-12-15 13:14 UTC` | Daily `18:30 IST` Mon–Fri (`sync-market`) | `2026-12-16 18:30 IST` |
| **Daily Institutional Flows (FII/DII)** (`P05`) | `institutional_flows_daily` (`flow_date`, `category`, `gross_buy_cr`, `gross_sell_cr`, `net_flow_cr`, `cumulative_30d_cr`) | **Moneycontrol Cash FII/DII SSR** (`syncInstitutionalAndSectorFlows` in `phaseDFeeds.ts`) | `62` rows (`2026-11-03` → `2026-12-15`) | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`) | `2026-12-16 18:30 IST` |
| **Sector-Level FPI Flows** (`M04`) | `sector_fpi_flows` (`period_end`, `period_type`, `sector_name`, `net_flow_cr`, `auc_cr`, `unit`) | **Moneycontrol FPI Sectoral SSR** (`syncInstitutionalAndSectorFlows` in `phaseDFeeds.ts`) | `144` rows (`24` sectors, `2026-09-15` → `2026-11-30`) | Daily `18:30 IST` Mon–Fri (updates fortnightly when 15th/month-end publishes) | `2026-12-16 18:30 IST` *(next fortnightly data: `2026-12-15`)* |
| **Historical Index Valuations** (`M05`) | `index_valuation_history` (`index_symbol`, `obs_date`, `close_value`, `pe_ratio`, `pb_ratio`, `dividend_yield`) | **NSE Archives `ind_close_all_DDMMYYYY.csv`** (`syncIndexValuationSnapshot` in `phaseDFeeds.ts`) | `1,464` rows (`244` days across 6 indices, `2025-12-17` → `2026-12-15`) | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`) | `2026-12-16 18:30 IST` |
| **India VIX History** (`M06`) | `india_vix_history` (`obs_date`, `open_value`, `high_value`, `low_value`, `close_value`, `prev_close`, `change_pct`) | **Yahoo Finance `^INDIAVIX`** (`syncIndiaVixSnapshot` in `phaseDFeeds.ts`) | `244` rows (`2025-12-16` → `2026-12-16`) | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`) | `2026-12-16 18:30 IST` |
| **Index Constituent Membership** (`P06`/`M07`) | `index_constituent_membership` (`index_symbol`, `company_id`, `symbol`, `weight_pct`, `effective_from`, `effective_to`, `archive_complete`) | **NSE Archives `ind_nifty50list.csv` & `ind_niftybanklist.csv`** | `65` rows (`50` active `NIFTY 50` + `WIPRO` exit; `14` active `NIFTY BANK`) | **Periodic / Rebalance** (semi-annual Nifty rebalance Mar/Sep) | Next index rebalance |
| **Market News Feed** | `market_news` (`company_id`, `symbol`, `category`, `title`, `source_name`, `published_at`, `url`) | **Google News RSS / Exchange** (`syncDailyMarketNews` in `newsSync.ts`) | `9,034` rows · `max_date: 2026-12-15` · `created_at: 2026-12-15 13:15 UTC` | Daily `18:30 IST` Mon–Fri (`sync-market`) | `2026-12-16 18:30 IST` |
| **Daily Market Mood / Research Articles** | `research_articles` (`slug`, `title`, `category`, `mood`, `published_at`, `summary`, `sections`, `is_daily_mood`) | **Automated Editorial Generator** (`api/schedules/daily-article.ts`) | `57` rows · `max_date: 2026-12-15` · `created_at: 2026-12-15 13:43 UTC` | Daily `19:00 IST` Mon–Fri (`daily-market-article`) | `2026-12-16 19:00 IST` |
| **IPO Tracker** (`M08`) | `ipo_tracker` (`slug`, `company_name`, `symbol`, `status`, `open_date`, `close_date`, `listing_date`, `price_band_low`, `price_band_high`, `listing_price`) | **IndianAPI `/ipo`** (`syncIposAndCommodities` in `phaseDFeeds.ts`) | `95` rows · `as_of: 2026-12-16` | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`, when `INDIAN_API_KEY` set) | `2026-12-16 18:30 IST` |
| **Mutual Fund Schemes & NAVs** (`M09`) | `mutual_fund_schemes` (`scheme_code`, `scheme_name`, `amc_name`, `category`, `plan_type`, `nav`, `nav_date`, `return_1y_pct`, `return_3y_pct`, `return_5y_pct`, `aum_cr`) | **AMFI `NAVAll.txt`** (`syncAmfiMutualFunds` in `phaseDFeeds.ts`) + **IndianAPI `/mutual_funds`** (AUM/returns enrichment) | `3,000` rows · `max_nav_date: 2026-12-15` | Daily `18:30 IST` Mon–Fri (`sync-market` → AMFI NAVs; AUM/returns via periodic IndianAPI) | `2026-12-16 18:30 IST` |

---

## 4. Derivatives, Margin & Commodities

| Dataset / Feature | Storage (Postgres Table) | Primary Source(s) & Pipeline | Last Updated (Prod Snapshot) | Update Schedule | Next Update |
|---|---|---|---|---|---|
| **Index Option Chains & Greeks** (`M11`) | `index_option_chains` (`index_symbol`, `expiry_date`, `strike_price`, `option_type`, `ltp`, `open_interest`, `oi_change`, `volume`, `implied_vol_pct`, `delta`, `gamma`, `theta`, `vega`, `snapshot_time`) | **NSE F&O UDiFF Bhavcopy** (`BhavCopy_NSE_FO_0_0_0_YYYYMMDD_F_0000.csv.zip` + Black-Scholes IV/Greeks via `syncIndexOptionChainFromBhavcopy` in `phaseDFeeds.ts`) | `206` rows (`NIFTY` & `BANKNIFTY`, expiries up to `2027-01-25`) · `snapshot_time: 2026-12-15 10:00 UTC` | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`) | `2026-12-16 18:30 IST` |
| **F&O Ban List (MWPL)** (`M12`) | `fno_ban_list` (`exchange_date`, `symbol`, `mwpl_pct`, `status`) | **NSE Archives `fo_secban.csv`** (`syncFnoBanList` in `phaseDFeeds.ts`) | `8` rows · `max_date: 2026-12-16` | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`) | `2026-12-16 18:30 IST` |
| **MTF Eligibility & Haircuts** (`M13`) | `mtf_eligibility` (`effective_date`, `symbol`, `exchange`, `eligible`, `haircut_pct`) | **NSE Clearing VaR/ELM `C_VAR1_DDMMYYYY_6.DAT`** (`syncMtfEligibility` in `phaseDFeeds.ts`) | `6,165` rows · `max_date: 2026-12-15` | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`) | `2026-12-16 18:30 IST` |
| **SLB Eligible Securities** (`M14`) | `slb_data` (`obs_date`, `venue`, `instrument`, `tenor`, `lending_fee_pct`, `volume_shares`, `units`) | **NSE Archives `slb_elg_sec.csv`** (`syncSlbEligible` in `phaseDFeeds.ts`) | `1,138` rows · `max_date: 2026-12-16` | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`) | `2026-12-16 18:30 IST` |
| **MCX Commodity Snapshots** (`M15`) | `commodity_snapshots` (`exchange`, `contract_symbol`, `expiry_date`, `ltp`, `unit`, `open_interest`, `obs_time`) | **IndianAPI `/commodities`** (`syncIposAndCommodities` in `phaseDFeeds.ts`) | `98` rows · `obs_time: 2026-12-15 11:42 UTC` | Daily `18:30 IST` Mon–Fri (`sync-market` → `phaseDFeeds`, when `INDIAN_API_KEY` set) | `2026-12-16 18:30 IST` |

---

## 5. Indirect / Derived, Caching & Notification Layers

| Component | Storage | Trigger / Source | Last Updated (Prod Snapshot) | Update Schedule |
|---|---|---|---|---|
| **TTM Ratios Materialized View** | `mv_company_ttm_ratios` | `refreshMaterializedView()` + `VACUUM ANALYZE` | Refreshed on every `sync-market` & `sync-fundamentals` | Daily `18:30 IST` Mon–Fri + Sun `08:00 IST` |
| **Dataset Freshness & Coverage Audit** | `dataset_freshness` | Updated by `sync.ts`, `exchangeFeeds.ts`, and coverage audit runs | `coverage_*`: `2026-12-16 09:21 UTC`; `prices`/`indices`/`deals`/`announcements`: `2026-12-15 13:14 UTC` | Daily `18:30 IST` (`prices`, `indices`, `bulk_deals`, `announcements`, `financials`) + manual coverage audit |
| **Ingestion Audit Log** | `ingestion_runs` | Inserted by `sync.ts` (`PUBLISH` stage) | `34` rows | Daily `18:30 IST` Mon–Fri |
| **User Notifications & Alerts** (`P08`) | `user_notifications` (deduped by `(user_id, dedup_key)`) | `api/schedules/alert-digest.ts` | `0` rows (no opted-in alerts triggered yet) | Daily `20:00 IST` Mon–Fri (`alert-digest`) |
| **Redis / In-Memory Response Cache** | Redis (`cache.ts`) | Invalidated per-company in `sync.ts`; TTL `60s–120s` on market endpoints | Ephemeral (`60s–120s` TTL) | Automatic TTL expiry + post-sync invalidation |
| **AI Research Workspace** (`M01`, `P07`) | Stateless query over DB + `mcp_filing_chunks` | **Groq** (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`) / **Gemini** on user query | On-demand | Real-time per user request |

---

## 6. Automation Status Summary & Live Dashboard

All daily/weekly refreshers—including `recomputeDailyTechnicals` (`company_technicals`), `syncIndiaVixSnapshot` (`india_vix_history`), `syncIposAndCommodities` (`ipo_tracker` & `commodity_snapshots` when `INDIAN_API_KEY` is configured), and `syncInsiderTrades` (`insider_trades`)—are now wired into [`phaseDFeeds.ts`](../src/screener/ingestion/phaseDFeeds.ts) and [`sync-market.ts`](../api/schedules/sync-market.ts).

Live counts, `lastUpdated` dates, IST schedules, and automation status are exposed on:
- **API**: `GET /api/v1/status/inventory` ([`system.ts`](../src/screener/server/routes/system.ts))
- **Dashboard UI**: `/status` ([`page.tsx`](../apps/web/src/app/status/page.tsx))
