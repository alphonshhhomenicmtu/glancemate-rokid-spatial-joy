"""Tests for strict AR HUD Constraint Formatter."""

from src.hud_formatter import (
    MAX_DISPLAY_UNITS,
    MAX_LINES,
    MAX_TTS_SECONDS,
    format_hud_frame,
    line_display_width,
)


def test_hud_enforces_max_4_lines_and_36_units() -> None:
    """Long multi-line input must be wrapped and clamped to <= 4 lines & <= 36 units."""
    raw = [
        "This is a very long English line that definitely exceeds thirty-six ASCII characters",
        "这是一段非常非常长的中文提示词绝对超过了十八个汉字的眼镜单行限制需要自动换行",
        "Line 3 extra info",
        "Line 4 extra info",
        "Line 5 should be dropped",
    ]
    frame = format_hud_frame(raw, "Short spoken summary.", lang="en")
    assert len(frame.lines) <= MAX_LINES
    for line in frame.lines:
        assert line_display_width(line) <= MAX_DISPLAY_UNITS
    assert frame.metrics.within_hud_budget is True


def test_hud_enforces_english_tts_under_25_words_and_12s() -> None:
    """English TTS summary must be strictly < 25 words and <= 12s."""
    long_tts = " ".join(f"word{i}" for i in range(40))
    frame = format_hud_frame(["HUD Line 1"], long_tts, lang="en")
    assert frame.metrics.tts_word_count < 25
    assert frame.metrics.estimated_tts_seconds <= MAX_TTS_SECONDS
    assert frame.metrics.within_hud_budget is True


def test_hud_enforces_chinese_tts_under_12s() -> None:
    """Chinese TTS summary must stay <= 12s."""
    long_zh_tts = "欢迎使用镜译通智能眼镜助手" * 8
    frame = format_hud_frame(["镜译通就绪"], long_zh_tts, lang="zh")
    assert frame.metrics.estimated_tts_seconds <= MAX_TTS_SECONDS
    assert frame.metrics.within_hud_budget is True


def test_hud_empty_input_guard() -> None:
    """Empty lines must produce a valid fallback HUD frame."""
    frame = format_hud_frame(["", "   "], "", lang="en")
    assert len(frame.lines) == 1
    assert frame.tts_summary == "Done."
    assert frame.metrics.within_hud_budget is True
