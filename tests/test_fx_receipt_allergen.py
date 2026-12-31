"""Tests for FX conversion, receipt AA split arithmetic, and 100%-recall allergen guard."""

import pytest
from src.fx_and_allergen import (
    FX_TO_CNY,
    audit_receipt,
    convert_to_cny,
    detect_allergens,
    detect_currency_and_amount,
)


@pytest.mark.parametrize("currency,amount,expected_cny", [
    ("JPY", 1000.0, round(1000.0 * FX_TO_CNY["JPY"], 2)),
    ("EUR", 20.0, round(20.0 * FX_TO_CNY["EUR"], 2)),
    ("USD", 15.5, round(15.5 * FX_TO_CNY["USD"], 2)),
    ("GBP", 10.0, round(10.0 * FX_TO_CNY["GBP"], 2)),
    ("THB", 500.0, round(500.0 * FX_TO_CNY["THB"], 2)),
])
def test_fx_conversion_exact(currency: str, amount: float, expected_cny: float) -> None:
    """Verify exact FX conversion arithmetic across 5 travel currencies."""
    assert convert_to_cny(amount, currency) == expected_cny


def test_currency_detection_formats() -> None:
    """Verify symbol-prefix and unit-suffix currency parsing."""
    assert detect_currency_and_amount("Tonkotsu Ramen ¥1800") == ("JPY", 1800.0)
    assert detect_currency_and_amount("€24.50 Pasta") == ("EUR", 24.5)
    assert detect_currency_and_amount("350 THB") == ("THB", 350.0)


@pytest.mark.parametrize("text,expected", [
    ("豚骨拉面 ¥1800", ("JPY", 1800.0)),
    ("寿司 ¥680", ("JPY", 680.0)),
    ("刺身 ¥1200", ("JPY", 1200.0)),
    ("天妇罗 ¥900", ("JPY", 900.0)),
    ("寿喜烧 ¥3500", ("JPY", 3500.0)),
    ("大阪烧 ¥1100", ("JPY", 1100.0)),
    ("章鱼烧 ¥700", ("JPY", 700.0)),
    ("豚骨拉面 合计 ¥1800", ("CNY", 1800.0)),
    ("宫保鸡丁 寿司 ¥48", ("CNY", 48.0)),
    ("豚骨拉面 ¥1800\n合计 ¥1800", ("JPY", 1800.0)),
])
def test_japanese_dish_yen_defaults_to_jpy(text: str, expected: tuple) -> None:
    """Japanese dish names with ¥ are JPY unless the same line is a Chinese bill or dish."""
    assert detect_currency_and_amount(text) == expected


def test_chinese_yuan_bill_stays_cny() -> None:
    """Bare ¥ on a Chinese bill is CNY, including amounts at or above 200."""
    assert detect_currency_and_amount("合计 ¥280") == ("CNY", 280.0)
    assert detect_currency_and_amount("宫保鸡丁 ¥48") == ("CNY", 48.0)
    assert detect_currency_and_amount("日元 ¥1800") == ("JPY", 1800.0)
    res = audit_receipt("拉面 180\n饮料 100\n合计 ¥280", split_count=2)
    assert res["currency"] == "CNY"
    assert res["total"] == 280.0
    assert res["total_cny"] == 280.0
    assert res["per_person_cny"] == 140.0


def test_receipt_aa_split_with_tax_and_tip() -> None:
    """Verify receipt line-item sum, tax, tip, and 3-way AA split arithmetic."""
    receipt = "Ramen 12.50\nGyoza 6.50\nTax 1.50\nTip 3.50\nTotal $24.00"
    res = audit_receipt(receipt, split_count=3)
    assert res["currency"] == "USD"
    assert res["items_sum"] == 19.0
    assert res["tax"] == 1.5
    assert res["tip"] == 3.5
    assert res["total"] == 24.0
    assert res["split_count"] == 3
    assert res["per_person_orig"] == 8.0
    assert res["per_person_cny"] == round(convert_to_cny(24.0, "USD") / 3, 2)
    assert res["discrepancy"] == 0.0


def test_receipt_discrepancy_detection() -> None:
    """Verify receipt audit flags arithmetic overcharges."""
    receipt = "Coffee 5.00\nBagel 5.00\nTotal $15.00"
    res = audit_receipt(receipt, split_count=2)
    assert res["items_sum"] == 10.0
    assert res["total"] == 15.0
    assert res["discrepancy"] == 5.0


@pytest.mark.parametrize("utterance,expected_split", [
    ("Split this receipt between 4 people", 4),
    ("Split this receipt between 4", 4),
    ("split by 4", 4),
    ("divide by 3", 3),
    ("帮我算一下这张小票5个人AA每人多少钱", 5),
])
def test_receipt_split_count_inferred_without_fake_line_item(utterance: str, expected_split: int) -> None:
    """Voice split commands must extract exact split count and never corrupt items_sum/discrepancy."""
    combined = f"Pasta $12.00\nSalad $8.00\nTotal $20.00\n{utterance}"
    res = audit_receipt(combined)
    assert res["split_count"] == expected_split
    assert res["items_sum"] == 20.0
    assert res["total"] == 20.0
    assert res["discrepancy"] == 0.0
    assert res["per_person_orig"] == round(20.0 / expected_split, 2)


def test_receipt_rmb_currency_word_not_misparsed_as_split_count() -> None:
    """'280人民币' or '100人员' must never be parsed as 280 or 100 people splitting the bill."""
    res_single = audit_receipt("拉面 180\n饮料 100\n合计 280人民币")
    assert res_single["currency"] == "CNY"
    assert res_single["split_count"] == 1
    assert res_single["per_person_cny"] == 280.0

    res_three = audit_receipt("一共280人民币，3个人AA\n拉面 180\n饮料 100\n合计 ¥280")
    assert res_three["split_count"] == 3
    assert res_three["per_person_cny"] == round(280.0 / 3, 2)

    res_year_guard = audit_receipt("Order 2026人\nTea $10.00\nTotal $10.00")
    assert res_year_guard["split_count"] == 1
    assert res_year_guard["per_person_orig"] == 10.0



@pytest.mark.parametrize("dish_text,expected_key", [
    ("Pad Thai with crushed peanut", "peanut"),
    ("Satay chicken skewers", "peanut"),
    ("秘制花生酱拌面", "peanut"),
    ("Grilled Shrimp Tempura", "shellfish"),
    ("Ebi Fry & Kani Salad", "shellfish"),
    ("蒜蓉粉丝蒸扇贝", "shellfish"),
    ("Classic Wheat Ramen with Soy Sauce", "gluten"),
    ("soy-sauce chicken", "gluten"),
    ("soysauce", "gluten"),
    ("生抽蒸鱼", "gluten"),
    ("Tonkotsu Ramen with Chashu", "pork"),
    ("Tonkatsu curry", "pork"),
    ("香煎培根意面", "pork"),
    ("Four Cheese Margherita Pizza", "dairy"),
    ("乳酪蛋糕", "dairy"),
    ("contains dairy", "dairy"),
    ("Kung Pao Chicken", "peanut"),
    ("宫保鸡丁", "peanut"),
])
def test_allergen_100_percent_recall(dish_text: str, expected_key: str) -> None:
    """Verify 100% recall on hidden allergen & dietary traps."""
    hits = detect_allergens(dish_text, dietary_profile=[expected_key])
    keys = {h["key"] for h in hits}
    assert expected_key in keys, f"Missed {expected_key} in {dish_text}; got {keys}"
    matched = [h for h in hits if h["key"] == expected_key][0]
    assert matched["in_user_profile"] == "yes"
