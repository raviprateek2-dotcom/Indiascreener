"""
Bhavcopy parser -- pure function tests, no network or database needed.
Uses the real column layout confirmed via scripts/verify_bhavcopy_followup.py
against a live NSE file (2026-07-31), not a guessed shape.
"""

from __future__ import annotations

import io
import zipfile

import pytest

from app.services.bhavcopy.parser import BhavcopyParseError, parse_bhavcopy_ohlc

_HEADER = (
    "TradDt,BizDt,Sgmt,Src,FinInstrmTp,FinInstrmId,ISIN,TckrSymb,SctySrs,XpryDt,"
    "FininstrmActlXpryDt,StrkPric,OptnTp,FinInstrmNm,OpnPric,HghPric,LwPric,ClsPric,"
    "LastPric,PrvsClsgPric,UndrlygPric,SttlmPric,OpnIntrst,ChngInOpnIntrst,TtlTradgVol,"
    "TtlTrfVal,TtlNbOfTxsExctd,SsnId,NewBrdLotQty,Rmks,Rsvd1,Rsvd2,Rsvd3,Rsvd4"
)


def _eq_row(symbol: str, open_: float, high: float, low: float, close: float, volume: int) -> str:
    return (
        f"2026-07-31,2026-07-31,CM,NSE,STK,12345,INE000000000,{symbol},EQ,,,,,{symbol} LTD,"
        f"{open_},{high},{low},{close},{close},{open_},,,,,{volume},0,0,F1,1,,,,,"
    )


def _bond_row(symbol: str) -> str:
    return (
        f"2026-07-31,2026-07-31,CM,NSE,STK,19078,IN0020200104,{symbol},GB,,,,,"
        f"2.5%GOLDBONDS2028SR-III,14093.00,14093.00,14093.00,14093.00,14093.00,14067.92,,"
        "14091.00,,,1,14093.00,1,F1,1,,,,,"
    )


def _make_zip(csv_text: str, inner_name: str = "BhavCopy_test.csv") -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as zf:
        zf.writestr(inner_name, csv_text)
    return buffer.getvalue()


def test_parses_real_equity_rows() -> None:
    csv_text = "\n".join(
        [_HEADER, _eq_row("TCS", 4090, 4130, 4080, 4111, 1000000), _bond_row("SGBJUN28")]
    )
    result = parse_bhavcopy_ohlc(_make_zip(csv_text))

    assert "TCS" in result
    assert result["TCS"] == {
        "open": 4090.0,
        "high": 4130.0,
        "low": 4080.0,
        "close": 4111.0,
        "volume": 1000000,
    }


def test_non_equity_series_excluded() -> None:
    csv_text = "\n".join(
        [_HEADER, _eq_row("TCS", 4090, 4130, 4080, 4111, 1000000), _bond_row("SGBJUN28")]
    )
    result = parse_bhavcopy_ohlc(_make_zip(csv_text))
    assert "SGBJUN28" not in result


def test_multiple_real_symbols_all_present() -> None:
    csv_text = "\n".join(
        [
            _HEADER,
            _eq_row("TCS", 4090, 4130, 4080, 4111, 1000000),
            _eq_row("RELIANCE", 1295, 1310, 1293, 1308, 8000000),
            _eq_row("INFY", 1119, 1139, 1107, 1130, 14000000),
        ]
    )
    result = parse_bhavcopy_ohlc(_make_zip(csv_text))
    assert set(result) == {"TCS", "RELIANCE", "INFY"}


def test_empty_zip_raises_parse_error() -> None:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w"):
        pass
    with pytest.raises(BhavcopyParseError):
        parse_bhavcopy_ohlc(buffer.getvalue())


def test_not_a_zip_raises_parse_error() -> None:
    with pytest.raises(BhavcopyParseError):
        parse_bhavcopy_ohlc(b"this is not a zip file")


def test_unexpected_column_layout_raises_parse_error() -> None:
    csv_text = "col1,col2\nval1,val2"
    with pytest.raises(BhavcopyParseError):
        parse_bhavcopy_ohlc(_make_zip(csv_text))


def test_row_with_unparseable_price_is_skipped_not_crashed() -> None:
    bad_row = _eq_row("BADCO", 100, 110, 90, 105, 1000).replace(",105,", ",NOT_A_NUMBER,")
    csv_text = "\n".join([_HEADER, _eq_row("TCS", 4090, 4130, 4080, 4111, 1000000), bad_row])
    result = parse_bhavcopy_ohlc(_make_zip(csv_text))
    assert "TCS" in result
    assert "BADCO" not in result
