"""
Tests for 10-Year Institutional Financial Model Excel generator and Portfolio Analytics.
"""

from __future__ import annotations

import io

import openpyxl
from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual
from app.services.financial_export import export_company_financial_model


def test_export_company_financial_model(db_session: Session):
    # Setup test company and annual data
    company = Company(
        symbol="TESTEXCEL",
        name="Test Excel Corp",
        sector="Information Technology",
        industry="Software",
        market_cap=50000.0,
        current_price=1250.0,
        pe=22.5,
    )
    db_session.add(company)

    annual = Annual(
        symbol="TESTEXCEL",
        fiscal_year=2025,
        revenue=10000.0,
        operating_profit=2500.0,
        opm_pct=25.0,
        pbt=2200.0,
        net_profit=1800.0,
        eps=45.0,
        total_equity=12000.0,
        total_debt=1500.0,
        roe=15.0,
        roce=18.5,
        debt_to_equity=0.12,
        operating_cash_flow=2000.0,
        free_cash_flow=1600.0,
    )
    db_session.add(annual)
    db_session.commit()

    # Generate Excel workbook
    stream = export_company_financial_model(db_session, "TESTEXCEL")
    assert isinstance(stream, io.BytesIO)

    # Validate workbook structure with openpyxl
    wb = openpyxl.load_workbook(stream)
    assert "Executive Summary" in wb.sheetnames
    assert "10Y Financial Statements" in wb.sheetnames

    ws_summary = wb["Executive Summary"]
    assert "Test Excel Corp (TESTEXCEL)" in ws_summary["A1"].value
    assert ws_summary["A5"].value == "Metric / Model"

    ws_fin = wb["10Y Financial Statements"]
    assert "Financial Line Item (₹ Cr)" in ws_fin["A1"].value
    assert "FY25" in [cell.value for cell in ws_fin[1]]
