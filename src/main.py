"""FastAPI application for GlanceMate / 镜译通 (Rokid Spatial Joy 2026 AIUI Skill)."""

import json
import uuid
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError

from .agora_adapter import agora_manager, verify_agora_webhook_signature
from .config import get_settings
from .models import (
    AIUISkillRequest,
    AIUISkillResponse,
    AgoraSessionRequest,
    AgoraWebhook112Event,
    RokidMetisCallbackPayload,
)
from .skills import execute_skill

WEB_DIR = Path(__file__).resolve().parent.parent / "web"
MAX_WEBHOOK_BYTES = 262_144  # 256 KiB ceiling against oversized webhook DoS

app = FastAPI(
    title="GlanceMate / 镜译通 — Rokid AIUI Skill",
    description="High-Frequency Voice-First AR Glasses Travel, Menu, Receipt & Tech-Sign Copilot",
    version="1.0.9",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def _security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("X-Frame-Options", "DENY")
    return response


@app.get("/health")
async def health() -> dict:
    """Health check endpoint."""
    cfg = get_settings()
    return {
        "status": "ok",
        "service": "glancemate-rokid-aiui",
        "offline_mock": cfg.offline_mock,
        "has_vlm": cfg.has_vlm,
        "has_agora_credentials": cfg.has_agora_credentials,
    }


@app.post("/api/aiui/skill", response_model=AIUISkillResponse)
async def aiui_skill(req: AIUISkillRequest) -> AIUISkillResponse:
    """Primary Rokid AIUI Studio Skill endpoint returning AR HUD + TTS response."""
    return await execute_skill(req)


@app.post("/api/aiui/metis-callback")
async def aiui_metis_callback(req: AIUISkillRequest) -> dict:
    """Build a Rokid Metis callback payload (https://rcs.rokid.com/metis/callback/message)."""
    cfg = get_settings()
    skill_res = await execute_skill(req, cfg)
    metis_payload = RokidMetisCallbackPayload(
        message_id=f"gm_{uuid.uuid4().hex[:12]}",
        account_id=req.account_id,
        message={
            "agent_id": cfg.rokid_agent_id,
            "content": " | ".join(skill_res.hud.lines),
            "tool": {
                "name": "pages/index/index",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "intent": skill_res.intent.value,
                        "tts_summary": skill_res.hud.tts_summary,
                    },
                },
            },
        },
    )
    return {
        "code": 1,
        "message": "success",
        "data": {
            "success": True,
            "taskId": f"task_{uuid.uuid4().hex[:10]}",
            "metis_payload": metis_payload.model_dump(),
            "hud": skill_res.hud.model_dump(),
        },
    }


@app.post("/api/agora/session")
async def agora_session(req: AgoraSessionRequest) -> dict:
    """Manage or simulate Agora Conversational AI v2 barge-in and turn states."""
    return {"code": 1, "message": "success", "data": agora_manager.handle_action(req)}


def _reject_non_finite_constant(token: str) -> None:
    raise ValueError(f"Non-finite JSON constant rejected: {token!r}")


@app.post("/api/agora/webhook")
async def agora_webhook(request: Request) -> dict:
    """Ingest Agora Conversational AI `112` Turns Finished webhook event (optional HMAC-SHA256)."""
    raw_body = await request.body()
    if len(raw_body) > MAX_WEBHOOK_BYTES:
        raise HTTPException(status_code=413, detail="Webhook payload exceeds 256 KiB limit")
    cfg = get_settings()
    if cfg.agora_webhook_secret:
        sigs = request.headers.getlist("x-agora-signature")
        if len(sigs) != 1 or not verify_agora_webhook_signature(
            raw_body, sigs[0], cfg.agora_webhook_secret
        ):
            raise HTTPException(status_code=401, detail="Invalid or missing X-Agora-Signature")
    try:
        payload_dict = json.loads(
            raw_body.decode("utf-8"),
            parse_constant=_reject_non_finite_constant,
        )
        event = AgoraWebhook112Event.model_validate(payload_dict)
    except (UnicodeDecodeError, json.JSONDecodeError, ValueError, ValidationError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    try:
        result = agora_manager.ingest_webhook_112(event)
        return {"code": 1, "message": "success", "data": result}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


if WEB_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(WEB_DIR)), name="static")

    @app.get("/")
    async def serve_hud_simulator() -> FileResponse:
        """Serve the interactive dark-emerald AR waveguide HUD simulator."""
        return FileResponse(str(WEB_DIR / "index.html"))
