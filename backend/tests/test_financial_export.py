"""
Tests for 10-Year Institutional Financial Model Excel generator.

Uses the `db` fixture from conftest.py (savepointed real Postgres).
ZQ-prefixed symbols avoid collision with ingested data.
"""

from __future__ import annotations

import io

import openpyxl
import pytest
from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual
from app.services.financial_export import export_company_financial_model


def _seed_company(db: Session, symbol: str = "ZQEXCEL") -> Company:
    company = Company(
        symbol=symbol,
        name=f"{symbol} Corp",
        sector="Information Technology",
        industry="Software",
    )
    db.add(company)
    db.commit()
    return company


def _seed_annual(db: Session, symbol: str = "ZQEXCEL", fiscal_year: str = "2024-2025") -> Annual:
    annual = Annual(
        symbol=symbol,
        fiscal_year=fiscal_year,
        basis="consolidated",
        revenue=10000.0,
        operating_profit=2500.0,
        opm_pct=25.0,
        income_before_tax=2200.0,
        net_profit=1800.0,
        eps=45.0,
        total_equity=12000.0,
        total_debt=1500.0,
        roe=15.0,
        roce=18.5,
        debt_to_equity=0.12,
        operating_cash_flow=2000.0,
        fcf=1600.0,
    )
    db.add(annual)
    db.commit()
    return annual


# --- Happy Path ---


def test_export_generates_valid_xlsx(db: Session):
    """The generator produces a valid openpyxl-readable BytesIO stream."""
    _seed_company(db, "ZQEXCEL")
    _seed_annual(db, "ZQEXCEL")

    stream = export_company_financial_model(db, "ZQEXCEL")
    assert isinstance(stream, io.BytesIO)
    assert stream.tell() == 0

    wb = openpyxl.load_workbook(stream)
    assert "Executive Summary" in wb.sheetnames
    assert "10Y Financial Statements" in wb.sheetnames


def test_export_summary_sheet_content(db: Session):
    """Executive Summary sheet contains company name, headers, and valuation rows."""
    _seed_company(db, "ZQSUM")
    _seed_annual(db, "ZQSUM")

    stream = export_company_financial_model(db, "ZQSUM")
    wb = openpyxl.load_workbook(stream)
    ws = wb["Executive Summary"]

    assert "ZQSUM Corp (ZQSUM)" in ws["A1"].value
    assert ws["A5"].value == "Metric / Model"
    header_row = [cell.value for cell in ws[5]]
    assert "Calculated Value" in header_row
    assert "Verdict / Signal" in header_row


def test_export_financials_sheet_has_year_columns(db: Session):
    """Financial Statements sheet includes FY columns matching seeded annual data."""
    _seed_company(db, "ZQFY")
    _seed_annual(db, "ZQFY", fiscal_year="2023-2024")
    _seed_annual(db, "ZQFY", fiscal_year="2024-2025")

    stream = export_company_financial_model(db, "ZQFY")
    wb = openpyxl.load_workbook(stream)
    ws = wb["10Y Financial Statements"]

    header_values = [cell.value for cell in ws[1]]
    assert "FY24" in header_values or "FY2023-2024" in header_values
    assert "FY25" in header_values or "FY2024-2025" in header_values
    assert "Financial Line Item (₹ Cr)" in header_values


def test_export_financials_contains_all_sections(db: Session):
    """All four financial statement sections appear in the Financials sheet."""
    _seed_company(db, "ZQSEC")
    _seed_annual(db, "ZQSEC")

    stream = export_company_financial_model(db, "ZQSEC")
    wb = openpyxl.load_workbook(stream)
    ws = wb["10Y Financial Statements"]

    all_text = " ".join(str(cell.value or "") for row in ws.iter_rows() for cell in row)
    assert "INCOME STATEMENT" in all_text
    assert "BALANCE SHEET" in all_text
    assert "CASH FLOW STATEMENT" in all_text
    assert "KEY FINANCIAL RATIOS" in all_text


# --- Edge Cases ---


def test_export_unknown_symbol_raises(db: Session):
    """Requesting a non-existent symbol raises ValueError."""
    with pytest.raises(ValueError, match="not found"):
        export_company_financial_model(db, "ZQNOSUCHCOMPANY")


def test_export_case_insensitive_symbol(db: Session):
    """Symbol lookup is case-insensitive."""
    _seed_company(db, "ZQCASE")
    _seed_annual(db, "ZQCASE")

    stream = export_company_financial_model(db, "zqcase")
    assert isinstance(stream, io.BytesIO)

    wb = openpyxl.load_workbook(stream)
    assert "ZQCASE Corp (ZQCASE)" in wb["Executive Summary"]["A1"].value


def test_export_with_no_annual_data(db: Session):
    """A company with no annual data still produces a valid workbook (empty financials)."""
    _seed_company(db, "ZQNOANN")

    stream = export_company_financial_model(db, "ZQNOANN")
    wb = openpyxl.load_workbook(stream)
    assert "Executive Summary" in wb.sheetnames
    assert "10Y Financial Statements" in wb.sheetnames


def test_export_deduplicates_annual_rows(db: Session):
    """Legacy FY24 row is ignored when authentic 2023-2024 filing is present."""
    _seed_company(db, "ZQDEDUP")
    _seed_annual(db, "ZQDEDUP", fiscal_year="FY24")
    _seed_annual(db, "ZQDEDUP", fiscal_year="2023-2024")

    stream = export_company_financial_model(db, "ZQDEDUP")
    wb = openpyxl.load_workbook(stream)
    ws = wb["10Y Financial Statements"]
    header_values = [cell.value for cell in ws[1] if cell.value is not None]
    # Header should have only 1 year column plus the title column
    assert len(header_values) == 2
    assert "FY24" in header_values or "FY2023-2024" in header_values
