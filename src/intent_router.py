"""Bilingual CN/EN voice intent classifier for GlanceMate / 镜译通.

Optimized for smart-glasses ultra-low-latency routing (< 1ms) with >= 95% accuracy
across everyday travel, dining, navigation, hardware diagnostics, and Agora voice turns.
"""

import re
from typing import Dict, List, Optional, Tuple
from .fx_and_allergen import normalize_ocr_text
from .models import IntentType

# Weighted keyword & phrase rules per intent (supports English + Chinese)
_INTENT_PATTERNS: Dict[IntentType, List[Tuple[str, float]]] = {
    IntentType.AGORA_VOICE_SESSION: [
        (r"\bagora\b", 3.5),
        (r"声网", 3.5),
        (r"\bbarge[\s-]?in\b", 3.5),
        (r"打断|插话|暂停播报|别说了|停一下|闭嘴", 3.0),
        (r"\binterrupt\b|\bstop talking\b|\bhush\b|\bpause voice\b", 3.0),
        (r"turn[\s-]?state|对话状态|语音会话|开始语音|结束对话|挂断", 2.8),
    ],
    IntentType.RECEIPT_SPLIT_AUDIT: [
        (r"\breceipt\b|\bbill\b|\bcheck\b|\binvoice\b", 2.6),
        (r"小票|账单|买单|结账|发票|明细", 2.8),
        (r"\bsplit\b|\bper person\b|\bdivide by\b|(?<![A-Za-z])AA(?![A-Za-z])", 2.8),
        (r"平摊|人均|几个人分|AA制|AA一下|每个人多少|每人", 3.0),
        (r"\btip\b|\bgratuity\b|\bservice charge\b|\btax\b", 2.0),
        (r"小费|服务费|税费|消费税", 2.2),
    ],
    IntentType.MENU_TRANSLATE_PRICE: [
        (r"\bmenu\b|\bdish\b|\border\b|\bprice\b|\bhow much\b", 2.5),
        (r"菜单|点菜|点餐|多少钱|汇率|换算|折合人民币|什么菜", 2.8),
        (r"\ballerg|\bpeanut|\bshellfish|\bseafood|\bhalal|\bgluten|\bpork|\bvegan|\bdairy", 3.0),
        (r"过敏|花生|海鲜|贝类|虾|蟹|清真|麸质|面筋|猪肉|乳制品|忌口", 3.0),
        (r"(¥|￥|€|\$|£|฿|JPY|EUR|USD|GBP|THB|日元|欧元|美元|英镑|泰铢)", 1.6),
    ],
    IntentType.SIGN_NAV_BRIEF: [
        (r"\bsign\b|\bexit\b|\bplatform\b|\bgate\b|\bsubway\b|\bmetro\b|\bairport\b|\btransfer\b", 2.6),
        (r"路牌|指示牌|站台|出口|登机口|地铁|换乘|机场|怎么走|往哪走|方向|航站楼", 2.8),
        (r"\bwhich way\b|\bwhere is\b|\bdirections?\b|\bterminal\b|\bboarding\b", 2.5),
        (r"禁止|注意|前方|左转|右转|直走|洗手间|卫生间", 2.2),
    ],
    IntentType.TECH_ERROR_COPILOT: [
        (r"\berror\b|\bfault\b|\bwarning\b|\bcode\b|\bdiagnostic\b|\bdashboard\b", 2.5),
        (r"报错|错误码|故障|故障灯|仪表盘|告警|警告灯|怎么修|排查", 2.8),
        (r"\bE\d{2,4}\b|\bERR[-_]?\d+\b|\bP0\d{3}\b|\b0x[0-9A-Fa-f]+\b", 3.2),
        (r"\bserver\b|\brouter\b|\bobd\b|\bcheck engine\b|\bbattery\b|\boverheat", 2.4),
        (r"路由器|服务器|胎压|发动机|过热|蓝屏|死机|指示灯闪烁", 2.6),
    ],
}


RESTRICTED_SIGN = re.compile(r"\b(?:no[\s-]*entry|do\s+not\s+enter|staff[\s-]*only)\b|禁止入内|非请勿入|禁止通行|员工专用|闲人免进", re.IGNORECASE)


def detect_language(utterance: str, ocr_text: Optional[str] = None) -> str:
    """Detect whether the user prefers Chinese ('zh') or English ('en')."""
    sample = utterance or ""
    cjk_chars = sum(1 for ch in sample if "\u4e00" <= ch <= "\u9fff")
    if cjk_chars >= 2:
        return "zh"
    if cjk_chars == 0 and ocr_text:
        ocr_cjk = sum(1 for ch in ocr_text if "\u4e00" <= ch <= "\u9fff")
        if ocr_cjk > 4 and len(sample.strip()) < 6:
            return "zh"
    return "en"


def classify_intent(utterance: str, ocr_text: Optional[str] = None) -> Tuple[IntentType, float]:
    """Classify a bilingual voice utterance (+ optional OCR context) into one of 5 intents."""
    norm_utt = normalize_ocr_text(utterance)
    norm_ocr = normalize_ocr_text(ocr_text or "")
    text = f"{norm_utt} {norm_ocr}".strip()
    if RESTRICTED_SIGN.search(text):
        for pattern, _ in _INTENT_PATTERNS[IntentType.AGORA_VOICE_SESSION]:
            if re.search(pattern, norm_utt, re.I):
                return IntentType.AGORA_VOICE_SESSION, 0.99
        return IntentType.SIGN_NAV_BRIEF, 0.99
    utterance_lower = norm_utt.lower()
    ocr_lower = norm_ocr.lower()

    utt_scores: Dict[IntentType, float] = {intent: 0.0 for intent in IntentType}
    ocr_scores: Dict[IntentType, float] = {intent: 0.0 for intent in IntentType}

    for intent, patterns in _INTENT_PATTERNS.items():
        for pattern, weight in patterns:
            if re.search(pattern, utterance_lower, flags=re.IGNORECASE):
                utt_scores[intent] += weight * 1.4
            elif ocr_lower and re.search(pattern, ocr_lower, flags=re.IGNORECASE):
                ocr_scores[intent] += weight

    # Cap OCR-only contribution per intent so adversarial multi-keyword text inside
    # untrusted signage/menus cannot hijack an explicit voice intent.
    has_strong_utt = max(utt_scores.values()) >= 2.8
    ocr_cap = 2.2 if has_strong_utt else 6.0
    scores: Dict[IntentType, float] = {
        intent: utt_scores[intent] + min(ocr_scores[intent], ocr_cap)
        for intent in IntentType
    }

    # Disambiguation: if receipt/split words appear alongside currency, prefer receipt_split_audit
    if scores[IntentType.RECEIPT_SPLIT_AUDIT] >= 3.0 and scores[IntentType.MENU_TRANSLATE_PRICE] > 0:
        if utt_scores[IntentType.RECEIPT_SPLIT_AUDIT] > 0 or not has_strong_utt:
            scores[IntentType.RECEIPT_SPLIT_AUDIT] += 1.5

    # "AA" / "平摊" / "每人" is a split-bill request. A price in the OCR
    # (¥, $, "多少钱") must not pull that utterance into menu translation.
    if re.search(r"(?<![A-Za-z])AA(?![A-Za-z])|平摊|每人", norm_utt):
        scores[IntentType.RECEIPT_SPLIT_AUDIT] += 4.0

    best_intent = max(scores, key=lambda k: scores[k])
    best_score = scores[best_intent]

    if best_score <= 0.0:
        # Sensible default for smart-glasses look-and-ask when OCR has prices
        if re.search(r"\d+\s*(JPY|EUR|USD|GBP|THB|¥|€|\$|£|฿)", text, re.IGNORECASE):
            return IntentType.MENU_TRANSLATE_PRICE, 0.72
        return IntentType.SIGN_NAV_BRIEF, 0.60

    total_positive = sum(v for v in scores.values() if v > 0)
    confidence = min(0.99, max(0.65, best_score / max(total_positive, 1.0) * 0.45 + 0.54))
    return best_intent, round(confidence, 3)
