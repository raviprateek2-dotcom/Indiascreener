"""add Prompt 17 Slice A fundamentals fields to annual

Revision ID: 905a6386eb00
Revises: f4a1c8e93b56
Create Date: 2026-08-09

Same reasoning as a1e5c7d92f04 (operating_profit/opm_pct): all of these
fields are already present in /stock's stockFinancialMap.{INC,BAL,CAS}
response -- confirmed for real against the captured Reliance/TCS/
Infosys/Bajaj Finance/HDFC Bank samples in
backend/scripts/output/prompt3_raw_responses.json, not assumed -- and
were simply never persisted. No new API call, no new endpoint.

Real, confirmed finding from that spot-check: several of these fields
are legitimately absent for banks (HDFC Bank) and, for the
inventory/current-asset fields specifically, for NBFCs too (Bajaj
Finance) -- their financial-statement format doesn't have a
COGS/gross-profit or inventory/current-asset/liability structure the
way a manufacturing or services company's does. Every column here is
therefore nullable, and a NULL for those sectors is a correct
reflection of the real filing, not a data-quality gap.

Raw field -> column mapping (all from stockFinancialMap.{INC,BAL,CAS}):
  INC.GrossProfit                    -> gross_profit
  INC.CostofRevenueTotal             -> cost_of_revenue
  INC.Depreciation/Amortization      -> depreciation_amortization
  INC.InterestInc(Exp)Net-Non-OpTotal -> interest_expense (sign-flipped
                                          in the parser to a positive
                                          expense magnitude)
  INC.ProvisionforIncomeTaxes        -> income_tax_expense
  INC.NetIncomeBeforeTaxes           -> income_before_tax
  BAL.TotalAssets                    -> total_assets (was already
                                          fetched for roce/asset_turnover
                                          but never persisted itself)
  BAL.TotalEquity                    -> total_equity (same -- already
                                          fetched for roe/debt_to_equity/
                                          equity_multiplier)
  BAL.TotalDebt                      -> total_debt
  BAL.Cash                           -> cash
  BAL.TotalCurrentAssets             -> total_current_assets
  BAL.TotalCurrentLiabilities         -> total_current_liabilities (was
                                          already fetched for roce but
                                          never persisted itself)
  BAL.TotalInventory                 -> total_inventory
  BAL.AccountsReceivable-TradeNet    -> accounts_receivable
  BAL.AccountsPayable                -> accounts_payable
  BAL.Property/Plant/EquipmentTotal-Net -> net_ppe
  CAS.CashfromOperatingActivities    -> operating_cash_flow
  CAS.CapitalExpenditures            -> capital_expenditures

Plus derived ratios computed once in the parser at ingestion time (same
established pattern as net_margin/asset_turnover/equity_multiplier,
which are also parser-computed rather than query-time-computed):
gross_margin, ebitda, ebitda_margin, current_ratio, quick_ratio,
inventory_days, receivable_days, payable_days, cash_conversion_cycle,
fixed_asset_turnover, interest_coverage, net_debt_to_ebitda, roa, roic,
ocf_to_net_profit, fcf, fcf_capex_intensity.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "905a6386eb00"
down_revision: str | None = "f4a1c8e93b56"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None

_RAW_NUMERIC_20_2 = [
    "gross_profit",
    "cost_of_revenue",
    "depreciation_amortization",
    "interest_expense",
    "income_tax_expense",
    "income_before_tax",
    "total_assets",
    "total_equity",
    "total_debt",
    "cash",
    "total_current_assets",
    "total_current_liabilities",
    "total_inventory",
    "accounts_receivable",
    "accounts_payable",
    "net_ppe",
    "operating_cash_flow",
    "capital_expenditures",
    "ebitda",
    "fcf",
]

_DERIVED_NUMERIC_9_4 = [
    "gross_margin",
    "ebitda_margin",
    "current_ratio",
    "quick_ratio",
    "inventory_days",
    "receivable_days",
    "payable_days",
    "cash_conversion_cycle",
    "fixed_asset_turnover",
    "interest_coverage",
    "net_debt_to_ebitda",
    "roa",
    "roic",
    "ocf_to_net_profit",
    "fcf_capex_intensity",
]


def upgrade() -> None:
    for col in _RAW_NUMERIC_20_2:
        op.add_column(
            "annual", sa.Column(col, sa.Numeric(20, 2), nullable=True), schema="fundamentals"
        )
    for col in _DERIVED_NUMERIC_9_4:
        op.add_column(
            "annual", sa.Column(col, sa.Numeric(9, 4), nullable=True), schema="fundamentals"
        )


def downgrade() -> None:
    for col in [*_DERIVED_NUMERIC_9_4, *_RAW_NUMERIC_20_2]:
        op.drop_column("annual", col, schema="fundamentals")
