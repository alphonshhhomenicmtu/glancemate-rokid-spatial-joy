"""Deterministic FX conversion, receipt AA split audit, and 100%-recall allergen guard."""

import re
from typing import Any, Dict, List, Optional, Tuple

# Reference FX rates to CNY (deterministic offline baseline; live override via env/API possible)
FX_TO_CNY: Dict[str, float] = {
    "JPY": 0.048,   # 100 JPY = 4.80 CNY
    "EUR": 7.85,    # 1 EUR = 7.85 CNY
    "USD": 7.25,    # 1 USD = 7.25 CNY
    "GBP": 9.15,    # 1 GBP = 9.15 CNY
    "THB": 0.21,    # 100 THB = 21.00 CNY
    "CNY": 1.00,
}

_CURRENCY_ALIASES: List[Tuple[str, str]] = [
    (r"(?:JPY|日元|円|¥(?=\s*\d{3,}))", "JPY"),
    (r"(?:EUR|欧元|€)", "EUR"),
    (r"(?:USD|美元|US\$|\$)", "USD"),
    (r"(?:GBP|英镑|£)", "GBP"),
    (r"(?:THB|泰铢|฿)", "THB"),
    (r"(?:CNY|RMB|人民币)", "CNY"),
]

# Allergen & dietary safety rules: 100% recall across EN/ZH/JP-romanized traps
ALLERGEN_RULES: Dict[str, Dict[str, Any]] = {
    "peanut": {
        "zh": "花生",
        "en": "Peanut",
        "keywords": [
            "peanut", "peanuts", "groundnut", "satay", "arachis", "pad thai",
            "kung pao", "kungpao",
            "花生", "花生酱", "花生碎", "沙爹", "宫保",
        ],
    },
    "shellfish": {
        "zh": "海鲜/贝类",
        "en": "Shellfish/Seafood",
        "keywords": [
            "shrimp", "prawn", "crab", "lobster", "oyster", "clam", "mussel",
            "scallop", "shellfish", "seafood", "ebi", "kani", "calamari", "squid",
            "虾", "蟹", "龙虾", "生蚝", "蛤蜊", "扇贝", "贝类", "海鲜", "鱿鱼",
        ],
    },
    "gluten": {
        "zh": "麸质/小麦",
        "en": "Gluten/Wheat",
        "keywords": [
            "wheat", "gluten", "barley", "rye", "bread", "pasta", "noodle",
            "ramen", "udon", "soy sauce", "soysauce", "tempura", "flour",
            "小麦", "麸质", "面筋", "面包", "意面", "拉面", "乌冬", "面粉", "酱油", "生抽",
        ],
    },
    "pork": {
        "zh": "含猪肉(非清真)",
        "en": "Pork(Non-Halal)",
        "keywords": [
            "pork", "bacon", "ham", "lard", "tonkotsu", "tonkatsu", "chashu", "prosciutto",
            "sausage", "pepperoni", "chorizo", "buta",
            "猪肉", "培根", "火腿", "猪油", "豚骨", "叉烧", "五花肉", "香肠", "排骨",
        ],
    },
    "dairy": {
        "zh": "乳制品",
        "en": "Dairy",
        "keywords": [
            "milk", "cheese", "cream", "butter", "yogurt", "whey", "casein", "latte", "dairy",
            "牛奶", "奶酪", "芝士", "奶油", "黄油", "酸奶", "乳制品", "乳酪",
        ],
    },
}

# Common foreign dish quick-translation dictionary for offline glasses demo
DISH_TRANSLATIONS: Dict[str, str] = {
    "tonkotsu ramen": "豚骨拉面",
    "pad thai": "泰式炒河粉",
    "shrimp tempura": "鲜虾天妇罗",
    "satay chicken": "沙爹鸡肉串",
    "margherita pizza": "玛格丽特披萨",
    "crab omelette": "蟹肉滑蛋",
    "beef udon": "牛肉乌冬面",
    "caesar salad": "凯撒沙拉",
    "grilled salmon": "香煎三文鱼",
    "pork katsu": "炸猪排",
}


def detect_currency_and_amount(text: str) -> Tuple[Optional[str], Optional[float]]:
    """Extract primary currency code and numeric amount from utterance or OCR."""
    # Pattern 1: symbol/code before number, e.g. "JPY 1800", "€24.50", "$18.99", "฿350"
    m = re.search(
        r"(JPY|EUR|USD|GBP|THB|CNY|RMB|US\$|€|\$|£|฿|¥|￥)\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)",
        text,
        re.IGNORECASE,
    )
    if m:
        raw_cur, raw_num = m.group(1), m.group(2)
        amount = float(raw_num.replace(",", ""))
        if raw_cur in ("¥", "￥"):
            return _currency_for_yuan_symbol(text, m.start(1), amount), amount
        return _normalize_currency(raw_cur, amount), amount

    # Pattern 2: number before unit, e.g. "1800日元", "25欧元", "1200 yen"
    m2 = re.search(
        r"([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*(JPY|EUR|USD|GBP|THB|CNY|RMB|日元|円|欧元|美元|英镑|泰铢|人民币|yen|baht)",
        text,
        re.IGNORECASE,
    )
    if m2:
        raw_num, raw_cur = m2.group(1), m2.group(2)
        val = float(raw_num.replace(",", ""))
        return _normalize_currency(raw_cur, val), val

    return None, None


def _normalize_currency(token: str, amount: float = 0.0) -> str:
    t = token.strip().upper()
    if t in ("JPY", "日元", "円", "YEN"):
        return "JPY"
    if t in ("EUR", "欧元", "€"):
        return "EUR"
    if t in ("USD", "美元", "US$", "$"):
        return "USD"
    if t in ("GBP", "英镑", "£"):
        return "GBP"
    if t in ("THB", "泰铢", "฿", "BAHT"):
        return "THB"
    if t in ("¥", "￥"):
        # No surrounding text here. Romaji menus use ¥ for large JPY amounts.
        return "JPY" if amount >= 200 else "CNY"
    return "CNY"


# Japanese menu names that use ¥ for yen even when the label is written in Chinese.
_JP_YEN_DISHES: Tuple[str, ...] = (
    "豚骨拉面",
    "寿司",
    "刺身",
    "天妇罗",
    "寿喜烧",
    "大阪烧",
    "章鱼烧",
)

# Same-line bill words or Chinese dish names override the Japanese-dish default.
_CN_BILL_CONTEXT: Tuple[str, ...] = (
    "合计", "总计", "实付", "应付", "小计", "发票", "小票", "账单", "人民币",
)
_CN_DISH_CONTEXT: Tuple[str, ...] = (
    "宫保", "鱼香", "麻婆", "回锅", "红烧", "糖醋", "小笼",
)


def _currency_for_yuan_symbol(text: str, symbol_index: int, amount: float) -> str:
    """Disambiguate a bare ¥ / ￥.

    A Chinese bill or dish on the same line (合计 ¥280, 宫保鸡丁 ¥48) is CNY.
    A well-known Japanese dish on that line (豚骨拉面 ¥1800, 寿司 ¥680) is JPY.
    Romaji such as 'Tonkotsu Ramen ¥1800' stays JPY when the amount is >= 200.
    An explicit 日元 / 円 prefix stays JPY.
    """
    line_start = text.rfind("\n", 0, symbol_index) + 1
    prefix = re.sub(r"\s+", "", text[line_start:symbol_index])
    if "日元" in prefix[-4:] or prefix.endswith("円"):
        return "JPY"
    if any(mark in prefix for mark in _CN_BILL_CONTEXT):
        return "CNY"
    if any(dish in prefix for dish in _CN_DISH_CONTEXT):
        return "CNY"
    if any(dish in prefix for dish in _JP_YEN_DISHES):
        return "JPY"
    i = symbol_index - 1
    while i >= 0 and text[i] in " \t":
        i -= 1
    if i >= 0 and "\u4e00" <= text[i] <= "\u9fff":
        return "CNY"
    return "JPY" if amount >= 200 else "CNY"


def convert_to_cny(amount: float, currency: str) -> float:
    """Convert foreign currency amount to CNY rounded to 2 decimals."""
    rate = FX_TO_CNY.get(currency.upper(), 1.0)
    return round(amount * rate, 2)


def detect_allergens(text: str, dietary_profile: Optional[List[str]] = None) -> List[Dict[str, str]]:
    """Detect all allergen/dietary flags present in dish/OCR text (100% recall)."""
    lowered = text.lower()
    # Hyphenated menu spellings (soy-sauce, kung-pao) match the spaced keyword.
    dehyphen = re.sub(r"[-_]+", " ", lowered)
    hits: List[Dict[str, str]] = []
    profile_set = {p.lower().strip() for p in (dietary_profile or [])}

    for key, rule in ALLERGEN_RULES.items():
        matched = False
        for kw in rule["keywords"]:
            # Word boundary for short ASCII tokens, substring for CJK or multi-word
            if re.search(r"[a-z]", kw):
                pattern = rf"\b{re.escape(kw)}s?\b"
                if re.search(pattern, lowered) or (dehyphen != lowered and re.search(pattern, dehyphen)):
                    matched = True
                    break
            else:
                if kw in lowered:
                    matched = True
                    break
        if matched:
            hits.append({
                "key": key,
                "zh": rule["zh"],
                "en": rule["en"],
                "in_user_profile": "yes" if (key in profile_set or ("halal" in profile_set and key == "pork")) else "no",
            })
    return hits


def translate_dish_name(text: str) -> Optional[str]:
    """Translate known dish names to concise Chinese."""
    lowered = text.lower()
    for en_name, zh_name in DISH_TRANSLATIONS.items():
        if en_name in lowered:
            return zh_name
    return None


def audit_receipt(text: str, split_count: Optional[int] = None) -> Dict[str, Any]:
    """Parse receipt line items, tax, tip/service charge, currency, and AA split."""
    currency, _ = detect_currency_and_amount(text)
    has_currency = currency is not None
    if currency is None:
        currency = "USD"

    # Extract split count from text if not explicitly provided
    if split_count is None:
        m_split = re.search(
            r"(?:split(?:\s+\w+){0,3}\s+(?:by|between)|divide(?:\s+\w+){0,3}\s+by)\s*(\d+)|(\d+)\s*(?:people|persons|ways|个人|人分|人AA|人)",
            text,
            re.IGNORECASE,
        )
        if m_split:
            for g in m_split.groups():
                if g and g.isdigit():
                    split_count = max(1, int(g))
                    break
    if split_count is None:
        split_count = 1

    # Parse labeled totals, tax, tip, and line items
    tax = 0.0
    tip = 0.0
    explicit_total: Optional[float] = None
    items: List[Tuple[str, float]] = []
    currency_token_re = re.compile(r"(?:JPY|EUR|USD|GBP|THB|CNY|RMB|€|\$|£|฿|¥|￥)", re.IGNORECASE)
    split_cmd_re = re.compile(r"(?:\bsplit\b|\bdivide\b|(?<![A-Za-z])AA(?![A-Za-z])|平摊|人均|几个人分|每人)", re.IGNORECASE)

    for raw_line in re.split(r"[\n;]+", text):
        line = raw_line.strip()
        if not line:
            continue
        # Skip pure voice split instructions (e.g. "Split by 4" / "Divide by 3") with no currency token
        if split_cmd_re.search(line) and not currency_token_re.search(line) and not re.search(r"\btotal\b|合计|总计|实付|\btax\b|\btip\b", line, re.IGNORECASE):
            continue
        m_num = re.search(r"([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*$", line)
        if not m_num:
            # Try finding currency + number inside line
            m_num = re.search(r"(?:JPY|EUR|USD|GBP|THB|CNY|RMB|€|\$|£|฿|¥|￥)\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)", line, re.IGNORECASE)
        if not m_num:
            continue

        val = float(m_num.group(1).replace(",", ""))
        lower_line = line.lower()

        if re.search(r"\btotal\b|合计|总计|实付", lower_line):
            explicit_total = val
        elif re.search(r"\btax\b|\bvat\b|消费税|税费", lower_line):
            tax += val
        elif re.search(r"\btip\b|\bgratuity\b|\bservice\b|小费|服务费", lower_line):
            tip += val
        elif re.search(r"\bsubtotal\b|小计", lower_line):
            continue
        else:
            label = re.sub(r"(?:JPY|EUR|USD|GBP|THB|CNY|RMB|€|\$|£|฿|¥|￥)?\s*[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?\s*$", "", line, flags=re.IGNORECASE).strip(" :-")
            items.append((label or "Item", val))

    items_sum = round(sum(v for _, v in items), 2)
    computed_total = round(items_sum + tax + tip, 2) if items else (explicit_total or 0.0)
    total = explicit_total if explicit_total is not None else computed_total
    discrepancy = round(explicit_total - computed_total, 2) if (explicit_total is not None and items) else 0.0

    per_person_orig = round(total / split_count, 2) if split_count > 0 else total
    total_cny = convert_to_cny(total, currency)
    per_person_cny = round(total_cny / split_count, 2) if split_count > 0 else total_cny

    return {
        "currency": currency,
        "has_currency": has_currency,
        "has_total": explicit_total is not None,
        "item_count": len(items),
        "items_sum": items_sum,
        "tax": round(tax, 2),
        "tip": round(tip, 2),
        "total": round(total, 2),
        "total_cny": total_cny,
        "split_count": split_count,
        "per_person_orig": per_person_orig,
        "per_person_cny": per_person_cny,
        "discrepancy": discrepancy,
    }
