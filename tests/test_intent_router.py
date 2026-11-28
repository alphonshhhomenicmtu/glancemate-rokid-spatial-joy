"""Voice intent classification accuracy tests (32 bilingual CN/EN utterances)."""

import pytest
from src.intent_router import classify_intent, detect_language
from src.models import IntentType

EVAL_CASES = [
    # 1. menu_translate_price (CN + EN)
    ("帮我翻译这个菜单多少钱", "Tonkotsu Ramen ¥1800", IntentType.MENU_TRANSLATE_PRICE),
    ("这道菜含不含花生和海鲜？", "Pad Thai ฿280", IntentType.MENU_TRANSLATE_PRICE),
    ("日元1800折合人民币多少", None, IntentType.MENU_TRANSLATE_PRICE),
    ("这个是清真的吗？有没有猪肉", "Pork Katsu", IntentType.MENU_TRANSLATE_PRICE),
    ("How much is this menu dish in CNY?", "€24.50", IntentType.MENU_TRANSLATE_PRICE),
    ("Does this ramen contain gluten or shellfish?", None, IntentType.MENU_TRANSLATE_PRICE),
    ("Translate this menu price tag for me", "$18.99", IntentType.MENU_TRANSLATE_PRICE),
    ("Any peanut allergy risk in this satay?", None, IntentType.MENU_TRANSLATE_PRICE),
    # 2. receipt_split_audit (CN + EN)
    ("帮我算一下这张小票3个人AA每人多少钱", "Total $24.00", IntentType.RECEIPT_SPLIT_AUDIT),
    ("账单总计多少，含税和小费吗", "Tax 2.50 Tip 4.00 Total 36.50", IntentType.RECEIPT_SPLIT_AUDIT),
    ("4个人平摊这顿饭怎么分", "Subtotal 4000 JPY", IntentType.RECEIPT_SPLIT_AUDIT),
    ("核对一下发票明细有没有多算", None, IntentType.RECEIPT_SPLIT_AUDIT),
    ("Split this receipt between 4 people", "Total €68.00", IntentType.RECEIPT_SPLIT_AUDIT),
    ("Audit the bill for tax and tip", "Service charge 10%", IntentType.RECEIPT_SPLIT_AUDIT),
    ("How much per person on this check?", "Total £45.00", IntentType.RECEIPT_SPLIT_AUDIT),
    # 3. sign_nav_brief (CN + EN)
    ("这个机场路牌写的是去哪里", "Terminal 2 Departures", IntentType.SIGN_NAV_BRIEF),
    ("地铁换乘2号站台怎么走", "Platform 2 Transfer", IntentType.SIGN_NAV_BRIEF),
    ("前面那个出口标识是什么意思", "Exit B3", IntentType.SIGN_NAV_BRIEF),
    ("登机口在左转还是直走", "Boarding Gate A14", IntentType.SIGN_NAV_BRIEF),
    ("Which way to Terminal 2 boarding gate?", None, IntentType.SIGN_NAV_BRIEF),
    ("Translate this street sign and give directions", "No Entry", IntentType.SIGN_NAV_BRIEF),
    ("Where is the subway exit from here?", "Exit C", IntentType.SIGN_NAV_BRIEF),
    # 4. tech_error_copilot (CN + EN)
    ("仪表盘报错 P0300 怎么处理", None, IntentType.TECH_ERROR_COPILOT),
    ("路由器指示灯闪烁报 E502 错误码", None, IntentType.TECH_ERROR_COPILOT),
    ("服务器告警过热怎么排查", None, IntentType.TECH_ERROR_COPILOT),
    ("这个故障灯亮了是什么原因", "Check Engine", IntentType.TECH_ERROR_COPILOT),
    ("Diagnose error code E401 on this dashboard", None, IntentType.TECH_ERROR_COPILOT),
    ("Server fault 0x800F0922 troubleshooting steps", None, IntentType.TECH_ERROR_COPILOT),
    # 5. agora_voice_session (CN + EN)
    ("打断播报，停一下", None, IntentType.AGORA_VOICE_SESSION),
    ("开启 Agora 声网语音会话", None, IntentType.AGORA_VOICE_SESSION),
    ("Barge in and stop talking now", None, IntentType.AGORA_VOICE_SESSION),
    ("Query Agora turn state for this session", None, IntentType.AGORA_VOICE_SESSION),
]


@pytest.mark.parametrize("utt,ocr", [
    ("帮我算一下这张小票3个人AA每人多少钱", "Total $24.00"),
    ("3个人AA多少钱", "¥1800"),
    ("我们平摊这顿", "合计 ¥280"),
    ("每人多少", "Total €68.00"),
])
def test_split_bill_cues_beat_priced_ocr(utt: str, ocr: str) -> None:
    """AA / 平摊 / 每人 with a price in the OCR stays on the bill-split intent."""
    predicted, _conf = classify_intent(utt, ocr)
    assert predicted == IntentType.RECEIPT_SPLIT_AUDIT


def test_menu_price_without_split_cue_stays_menu() -> None:
    """A menu question with a yen OCR line is still menu translation."""
    predicted, _conf = classify_intent("帮我翻译这个菜单多少钱", "Tonkotsu Ramen ¥1800")
    assert predicted == IntentType.MENU_TRANSLATE_PRICE


def test_bilingual_intent_eval_accuracy_ge_95_percent() -> None:
    """Verify >= 95% intent accuracy across 32 bilingual CN/EN everyday utterances."""
    correct = 0
    failures = []
    for utt, ocr, expected in EVAL_CASES:
        predicted, conf = classify_intent(utt, ocr)
        if predicted == expected:
            correct += 1
        else:
            failures.append((utt, expected.value, predicted.value, conf))
    accuracy = correct / len(EVAL_CASES)
    assert accuracy >= 0.95, f"Accuracy {accuracy:.2%} < 95%. Failures: {failures}"


@pytest.mark.parametrize("utt,expected_lang", [
    ("帮我看看这个菜单多少钱", "zh"),
    ("How much is this in CNY?", "en"),
    ("这个路牌怎么走", "zh"),
    ("Where is Gate B12?", "en"),
])
def test_language_detection(utt: str, expected_lang: str) -> None:
    """Verify bilingual language detection."""
    assert detect_language(utt) == expected_lang
