"""Strict AR HUD Constraint Formatter for Rokid monochrome waveguide glasses.

Enforces:
- <= 18 CJK chars or <= 36 ASCII chars per line (max 36 display units: CJK=2, ASCII=1)
- <= 4 lines per HUD frame
- <= 12s estimated TTS spoken duration & < 25 English words (or <= 54 CJK chars)
"""

import re
from typing import List, Tuple
from .models import HUDFrame, HUDMetrics

MAX_LINES = 4
MAX_DISPLAY_UNITS = 36  # 18 CJK chars * 2 = 36, or 36 ASCII chars * 1 = 36
MAX_TTS_SECONDS = 12.0
MAX_EN_TTS_WORDS = 24  # Strictly < 25 words
MAX_ZH_TTS_CHARS = 54


def _is_cjk(ch: str) -> bool:
    code = ord(ch)
    return (
        0x4E00 <= code <= 0x9FFF
        or 0x3400 <= code <= 0x4DBF
        or 0x3000 <= code <= 0x303F
        or 0xFF00 <= code <= 0xFFEF
        or 0x3040 <= code <= 0x30FF
    )


def char_display_width(ch: str) -> int:
    """Return 2 for CJK/fullwidth characters and 1 for ASCII/halfwidth."""
    return 2 if _is_cjk(ch) else 1


def line_display_width(text: str) -> int:
    """Compute total display width units of a single line."""
    return sum(char_display_width(c) for c in text)


def count_cjk_and_ascii(text: str) -> Tuple[int, int]:
    """Count CJK characters and ASCII characters in a line."""
    cjk = sum(1 for c in text if _is_cjk(c))
    ascii_cnt = len(text) - cjk
    return cjk, ascii_cnt


def wrap_line_to_budget(text: str, max_units: int = MAX_DISPLAY_UNITS) -> List[str]:
    """Wrap a string into lines that strictly respect max_units (<=36 units)."""
    cleaned = re.sub(r"\s+", " ", text.strip())
    if not cleaned:
        return []

    lines: List[str] = []
    current = ""
    current_units = 0

    for ch in cleaned:
        w = char_display_width(ch)
        if current_units + w > max_units:
            lines.append(current.rstrip())
            current = "" if ch == " " else ch
            current_units = 0 if ch == " " else w
        else:
            current += ch
            current_units += w

    if current.strip():
        lines.append(current.rstrip())
    return lines


def truncate_line_to_budget(text: str, max_units: int = MAX_DISPLAY_UNITS) -> str:
    """Truncate a single line with ellipsis if it exceeds max_units."""
    if line_display_width(text) <= max_units:
        return text
    out = ""
    units = 0
    for ch in text:
        w = char_display_width(ch)
        if units + w > max_units - 2:
            return out.rstrip() + ".."
        out += ch
        units += w
    return out


def clamp_tts_summary(text: str, lang: str = "en") -> str:
    """Ensure TTS summary is < 25 English words and <= 12s spoken duration."""
    cleaned = re.sub(r"\s+", " ", text.strip())
    if not cleaned:
        return "Done." if lang == "en" else "已完成。"

    cjk_count = sum(1 for c in cleaned if _is_cjk(c))
    if cjk_count > len(cleaned) * 0.3:
        # Chinese-dominant TTS: ~4.5 chars/sec -> 54 chars <= 12s
        if len(cleaned) <= MAX_ZH_TTS_CHARS:
            return cleaned
        return cleaned[: MAX_ZH_TTS_CHARS - 1].rstrip("，,、 ") + "。"

    # English-dominant TTS: strictly < 25 words (~2.3 words/sec -> <= 10.5s)
    words = cleaned.split(" ")
    if len(words) <= MAX_EN_TTS_WORDS:
        return cleaned
    return " ".join(words[:MAX_EN_TTS_WORDS]).rstrip(",;:") + "."


def estimate_tts_seconds(text: str) -> float:
    """Estimate spoken TTS duration in seconds."""
    cjk_count = sum(1 for c in text if _is_cjk(c))
    if cjk_count > len(text) * 0.3:
        return round(max(0.8, len(text) / 4.5), 2)
    words = [w for w in re.split(r"\s+", text.strip()) if w]
    return round(max(0.8, len(words) / 2.3), 2)


def count_tts_words(text: str) -> int:
    """Count spoken words (whitespace-delimited for EN, char count for ZH)."""
    cjk_count = sum(1 for c in text if _is_cjk(c))
    if cjk_count > len(text) * 0.3:
        return cjk_count
    return len([w for w in re.split(r"\s+", text.strip()) if w])


def format_hud_frame(raw_lines: List[str], raw_tts: str, lang: str = "en") -> HUDFrame:
    """Format raw lines and TTS summary into a strictly compliant AR HUDFrame."""
    wrapped: List[str] = []
    for raw in raw_lines:
        if not raw or not raw.strip():
            continue
        wrapped.extend(wrap_line_to_budget(raw, MAX_DISPLAY_UNITS))

    if not wrapped:
        wrapped = ["GlanceMate Ready"]

    if len(wrapped) > MAX_LINES:
        kept = wrapped[: MAX_LINES - 1]
        last = truncate_line_to_budget(wrapped[MAX_LINES - 1], MAX_DISPLAY_UNITS)
        wrapped = kept + [last]

    final_lines = [truncate_line_to_budget(line, MAX_DISPLAY_UNITS) for line in wrapped[:MAX_LINES]]
    tts = clamp_tts_summary(raw_tts, lang=lang)

    max_units = max((line_display_width(l) for l in final_lines), default=0)
    max_cjk = max((count_cjk_and_ascii(l)[0] for l in final_lines), default=0)
    max_ascii = max((count_cjk_and_ascii(l)[1] for l in final_lines), default=0)
    tts_words = count_tts_words(tts)
    tts_sec = estimate_tts_seconds(tts)

    within_budget = (
        len(final_lines) <= MAX_LINES
        and max_units <= MAX_DISPLAY_UNITS
        and tts_sec <= MAX_TTS_SECONDS
        and (tts_words < 25 if not any(_is_cjk(c) for c in tts) else tts_words <= MAX_ZH_TTS_CHARS)
    )

    metrics = HUDMetrics(
        line_count=len(final_lines),
        max_display_units=max_units,
        max_cjk_chars_in_line=max_cjk,
        max_ascii_chars_in_line=max_ascii,
        tts_word_count=tts_words,
        estimated_tts_seconds=tts_sec,
        within_hud_budget=within_budget,
    )
    return HUDFrame(lines=final_lines, tts_summary=tts, metrics=metrics)
