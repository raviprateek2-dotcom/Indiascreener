"""
_extract_ratio_or_amount -- a real bug fix, not a new feature. The
previous code took the last column of a /corporate_actions row
unconditionally; scripts/verify_dividend_data.py's real run against
BAJFINANCE/ITC confirmed the `dividends` table's real header is
['Record Date', 'Ex-Date', 'Dividend Percentage', 'Details'], meaning
the last column is the long free-text Details field, not the
percentage -- silently truncated to 64 characters by
CorporateAction.ratio_or_amount's column width. See app/worker.py's
_extract_ratio_or_amount docstring for the full story.
"""

from __future__ import annotations

from app.worker import _extract_ratio_or_amount

# Real header confirmed via scripts/verify_dividend_data.py against
# BAJFINANCE and ITC's actual /corporate_actions responses.
DIVIDEND_HEADER = ["Record Date", "Ex-Date", "Dividend Percentage", "Details"]


def test_extracts_percentage_column_not_the_last_details_column() -> None:
    row = ["27-05-2026", "27-05-2026", "800%", "Recommended Final Dividend of Rs 8/- per share..."]
    assert _extract_ratio_or_amount(DIVIDEND_HEADER, row) == "800%"


def test_case_insensitive_header_match() -> None:
    header = ["Record Date", "Ex-Date", "DIVIDEND PERCENTAGE", "Details"]
    row = ["27-05-2026", "27-05-2026", "800%", "some details text"]
    assert _extract_ratio_or_amount(header, row) == "800%"


def test_matches_ratio_keyword_for_split_bonus_style_headers() -> None:
    # splits/bonus/rights headers weren't independently verified this
    # session (only dividends was) -- this covers the plausible case that
    # they use a "Ratio" column name instead of "Percentage".
    header = ["Record Date", "Ex-Date", "Ratio", "Details"]
    row = ["10-09-2016", "10-09-2016", "2:10", "some details text"]
    assert _extract_ratio_or_amount(header, row) == "2:10"


def test_falls_back_to_second_to_last_column_when_no_header_match() -> None:
    # No recognizable header name -- assumes the pattern seen in the one
    # verified table (short value, then a trailing free-text column).
    header = ["Col A", "Col B", "Col C", "Col D"]
    row = ["10-09-2016", "x", "short-value", "a long free-text paragraph"]
    assert _extract_ratio_or_amount(header, row) == "short-value"


def test_returns_none_for_row_with_fewer_than_two_columns() -> None:
    assert _extract_ratio_or_amount(DIVIDEND_HEADER, ["only-one"]) is None
    assert _extract_ratio_or_amount(DIVIDEND_HEADER, []) is None


def test_handles_missing_or_empty_header() -> None:
    row = ["10-09-2016", "10-09-2016", "600%", "details text"]
    # No header at all -- falls back to the positional heuristic.
    assert _extract_ratio_or_amount([], row) == "600%"
