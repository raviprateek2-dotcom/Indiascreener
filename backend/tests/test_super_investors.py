"""
Unit tests for app.services.super_investors.
"""

from __future__ import annotations

from app.services.super_investors import (
    get_super_investor_detail,
    get_super_investors_list,
)


def test_get_super_investors_list() -> None:
    res = get_super_investors_list()
    assert "investors" in res
    assert res["total_investors_tracked"] > 0
    assert "disclaimer" in res
    assert "data_disclaimer" in res

    first = res["investors"][0]
    assert "slug" in first
    assert "name" in first
    assert "investing_style" in first
    assert "total_net_worth_cr" in first
    assert "top_holdings" in first
    assert len(first["top_holdings"]) <= 3


def test_get_super_investor_detail_known_slug() -> None:
    res = get_super_investor_detail("radhakishan-damani")
    assert res is not None
    assert "investor" in res
    assert res["investor"]["slug"] == "radhakishan-damani"
    assert res["investor"]["name"] == "Radhakishan Damani"
    assert len(res["investor"]["holdings"]) > 0
    assert "disclaimer" in res


def test_get_super_investor_detail_unknown_slug() -> None:
    assert get_super_investor_detail("unknown-investor-xyz") is None
