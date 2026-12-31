"""Pydantic schemas for GlanceMate AIUI Skill, AR HUD, and Agora v2 webhooks."""

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator


class IntentType(str, Enum):
    """Supported high-frequency smart-glasses voice intents."""

    MENU_TRANSLATE_PRICE = "menu_translate_price"
    RECEIPT_SPLIT_AUDIT = "receipt_split_audit"
    SIGN_NAV_BRIEF = "sign_nav_brief"
    TECH_ERROR_COPILOT = "tech_error_copilot"
    AGORA_VOICE_SESSION = "agora_voice_session"


class LanguageMode(str, Enum):
    """Supported output language modes."""

    AUTO = "auto"
    ZH = "zh"
    EN = "en"


class AIUISkillRequest(BaseModel):
    """Incoming request from Rokid AIUI Studio skill or HUD simulator."""

    utterance: str = Field(..., min_length=1, max_length=1000, description="User voice transcript")
    ocr_text: Optional[str] = Field(default=None, max_length=4000, description="Optional camera OCR text")
    image_base64: Optional[str] = Field(default=None, max_length=2_000_000, description="Optional base64-encoded camera frame")
    session_id: str = Field(default="demo-session-01", min_length=1, max_length=128)
    account_id: str = Field(default="rokid-demo-user", min_length=1, max_length=128)
    lang: LanguageMode = Field(default=LanguageMode.AUTO)
    split_count: Optional[int] = Field(default=None, ge=1, le=50, description="Optional AA split headcount")
    dietary_profile: List[str] = Field(default_factory=list, max_length=20, description="User allergen/dietary flags")
    force_intent: Optional[IntentType] = Field(default=None, description="Optional explicit intent override")

    @field_validator("dietary_profile")
    @classmethod
    def _bound_dietary_items(cls, items: List[str]) -> List[str]:
        return [str(x).strip()[:64] for x in items if str(x).strip()]

    @field_validator("utterance")
    @classmethod
    def _reject_blank_utterance(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("utterance must not be empty or whitespace-only")
        return cleaned


class HUDMetrics(BaseModel):
    """Verification metrics for AR waveguide HUD constraints."""

    line_count: int
    max_display_units: int
    max_cjk_chars_in_line: int
    max_ascii_chars_in_line: int
    tts_word_count: int
    estimated_tts_seconds: float
    within_hud_budget: bool


class HUDFrame(BaseModel):
    """Formatted output ready for Rokid monochrome green waveguide HUD + TTS."""

    lines: List[str] = Field(..., max_length=4)
    tts_summary: str
    metrics: HUDMetrics


class AIUISkillResponse(BaseModel):
    """Unified response returned to Rokid AIUI Studio & HUD Simulator."""

    code: int = 1
    message: str = "success"
    intent: IntentType
    confidence: float = Field(..., ge=0.0, le=1.0)
    language: str
    hud: HUDFrame
    details: Dict[str, Any] = Field(default_factory=dict)
    latency_ms: float
    mode: str = "offline_deterministic"


class RokidMetisCallbackPayload(BaseModel):
    """Rokid Metis cloud callback schema (https://rcs.rokid.com/metis/callback/message)."""

    message_id: str
    account_id: str
    message: Dict[str, Any]


class AgoraTurnAction(str, Enum):
    """Agora Conversational AI session actions."""

    START = "start"
    BARGE_IN = "barge_in"
    FINISH_TURN = "finish_turn"
    QUERY_TURNS = "query_turns"
    STOP = "stop"


class AgoraSessionRequest(BaseModel):
    """Request to manage or simulate an Agora Conversational AI v2 voice turn."""

    agent_id: str = Field(default="glancemate-agora-agent", min_length=1, max_length=128)
    channel_name: str = Field(default="rokid-glasses-ch1", min_length=1, max_length=128)
    action: AgoraTurnAction
    played_ms: Optional[int] = Field(default=None, ge=0, le=600000)
    scheduled_ms: Optional[int] = Field(default=None, ge=0, le=600000)
    user_utterance: Optional[str] = Field(default=None, max_length=500)


class AgoraWebhook112Event(BaseModel):
    """Agora Conversational AI `112` Turns Finished webhook event payload."""

    eventType: int = Field(..., description="Expected 112 for Turns Finished")
    noticeId: str = Field(..., min_length=1)
    productId: Optional[str] = None
    payload: Dict[str, Any]
