"""FastAPI application for GlanceMate / 镜译通 (Rokid Spatial Joy 2026 AIUI Skill)."""

import uuid
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .agora_adapter import agora_manager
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

app = FastAPI(
    title="GlanceMate / 镜译通 — Rokid AIUI Skill",
    description="High-Frequency Voice-First AR Glasses Travel, Menu, Receipt & Tech-Sign Copilot",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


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


@app.post("/api/agora/webhook")
async def agora_webhook(event: AgoraWebhook112Event) -> dict:
    """Ingest Agora Conversational AI `112` Turns Finished webhook event."""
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
