"""Tests for Agora Conversational AI v2 barge-in state machine & 112 webhook."""

import pytest
from src.agora_adapter import AgoraSessionManager
from src.models import AgoraSessionRequest, AgoraTurnAction, AgoraWebhook112Event


def test_agora_barge_in_and_turn_lifecycle() -> None:
    """Verify start -> barge_in -> finish_turn -> query_turns -> stop lifecycle."""
    mgr = AgoraSessionManager()
    s1 = mgr.handle_action(AgoraSessionRequest(agent_id="a1", action=AgoraTurnAction.START))
    assert s1["status"] == "listening"

    s2 = mgr.handle_action(
        AgoraSessionRequest(
            agent_id="a1",
            action=AgoraTurnAction.BARGE_IN,
            played_ms=500,
            scheduled_ms=2500,
            user_utterance="hold on",
        )
    )
    assert s2["status"] == "interrupted"
    assert s2["interrupted_count"] == 1
    assert s2["last_turn"]["barge_in_ratio"] == 0.2

    s3 = mgr.handle_action(AgoraSessionRequest(agent_id="a1", action=AgoraTurnAction.FINISH_TURN))
    assert s3["status"] == "listening"

    q = mgr.handle_action(AgoraSessionRequest(agent_id="a1", action=AgoraTurnAction.QUERY_TURNS))
    assert q["total_turn_count"] == 2
    assert q["interrupted_count"] == 1

    s4 = mgr.handle_action(AgoraSessionRequest(agent_id="a1", action=AgoraTurnAction.STOP))
    assert s4["status"] == "stopped"


def test_agora_webhook_112_ingestion() -> None:
    """Verify Agora `112` Turns Finished webhook event ingestion."""
    mgr = AgoraSessionManager()
    evt = AgoraWebhook112Event(
        eventType=112,
        noticeId="notice-abc-001",
        payload={
            "agentId": "agent-112",
            "channelName": "ch-rokid",
            "turns": [
                {"turn_id": 1, "interrupted": False, "played_ms": 2100},
                {"turn_id": 2, "interrupted": True, "played_ms": 420},
            ],
        },
    )
    res = mgr.ingest_webhook_112(evt)
    assert res["accepted"] is True
    assert res["turns_ingested"] == 2
    assert res["interrupted_in_batch"] == 1


def test_agora_webhook_rejects_wrong_event_type() -> None:
    """Reject non-112 webhook events cleanly."""
    mgr = AgoraSessionManager()
    evt = AgoraWebhook112Event(
        eventType=999,
        noticeId="notice-bad",
        payload={"agentId": "a1", "turns": []},
    )
    with pytest.raises(ValueError, match="expected 112"):
        mgr.ingest_webhook_112(evt)


def test_agora_webhook_rejects_malformed_turns() -> None:
    """Reject webhook 112 when payload.turns is not a list."""
    mgr = AgoraSessionManager()
    evt = AgoraWebhook112Event(
        eventType=112,
        noticeId="notice-bad-turns",
        payload={"agentId": "a1", "turns": "not-a-list"},
    )
    with pytest.raises(ValueError, match="must be a list"):
        mgr.ingest_webhook_112(evt)


def test_agora_memory_bounds_and_mixed_webhook_turns() -> None:
    """Ensure session/turn caches stay bounded and malformed turn items are excluded from counts."""
    mgr = AgoraSessionManager()
    for i in range(mgr.MAX_SESSIONS + 25):
        mgr.handle_action(AgoraSessionRequest(agent_id=f"agent-{i}", action=AgoraTurnAction.START))
    assert len(mgr._sessions) == mgr.MAX_SESSIONS

    for _ in range(mgr.MAX_TURNS_PER_SESSION + 30):
        mgr.handle_action(AgoraSessionRequest(agent_id="hot-agent", action=AgoraTurnAction.FINISH_TURN))
    q = mgr.handle_action(AgoraSessionRequest(agent_id="hot-agent", action=AgoraTurnAction.QUERY_TURNS))
    assert q["total_turn_count"] == mgr.MAX_TURNS_PER_SESSION + 30
    assert len(mgr._sessions["hot-agent"].turns) == mgr.MAX_TURNS_PER_SESSION
    assert len(q["turns"]) == 50

    mixed = AgoraWebhook112Event(
        eventType=112,
        noticeId="notice-mixed",
        payload={
            "agentId": "mixed-agent",
            "turns": [None, "bad", {"turn_id": 1, "interrupted": True}, 42],
        },
    )
    res = mgr.ingest_webhook_112(mixed)
    assert res["turns_ingested"] == 1
    assert res["interrupted_in_batch"] == 1
    assert res["total_turn_count"] == 1


def test_agora_mode_honestly_reports_sandbox_not_live_rest() -> None:
    """Adapter makes 0 outbound HTTP calls and must never claim mode='live_rest'."""
    from src.config import Settings

    offline_mgr = AgoraSessionManager(settings=Settings(offline_mock=True, agora_app_id=""))
    r_off = offline_mgr.handle_action(AgoraSessionRequest(agent_id="a_off", action=AgoraTurnAction.START))
    assert r_off["mode"] == "offline_mock"
    assert r_off["outbound_http_sent"] is False

    cred_mgr = AgoraSessionManager(settings=Settings(offline_mock=False, agora_app_id="demo123456"))
    r_start = cred_mgr.handle_action(AgoraSessionRequest(agent_id="a_cred", action=AgoraTurnAction.START))
    assert r_start["mode"] == "sandbox_credentials_configured"
    assert r_start["mode"] != "live_rest"
    assert r_start["outbound_http_sent"] is False
    assert r_start["adapter_scope"] == "local_state_machine_and_webhook_112"

    r_barge = cred_mgr.handle_action(AgoraSessionRequest(agent_id="a_cred", action=AgoraTurnAction.BARGE_IN))
    assert r_barge["mode"] == "sandbox_credentials_configured"
    assert r_barge["mode"] != "live_rest"
    assert r_barge["outbound_http_sent"] is False


def test_agora_webhook_hmac_verification(monkeypatch: pytest.MonkeyPatch) -> None:
    """When AGORA_WEBHOOK_SECRET is configured, /api/agora/webhook enforces HMAC-SHA256."""
    import hashlib
    import hmac
    import json
    from fastapi.testclient import TestClient
    from src.config import Settings
    import src.main as main_mod

    secret = "test_agora_webhook_hmac_secret_01"
    monkeypatch.setattr(
        main_mod,
        "get_settings",
        lambda: Settings(offline_mock=False, agora_webhook_secret=secret),
    )
    client = TestClient(main_mod.app)
    payload = {
        "eventType": 112,
        "noticeId": "notice-hmac-01",
        "payload": {
            "agentId": "agent-hmac",
            "channelName": "ch-hmac",
            "turns": [{"turn_id": 1, "interrupted": True, "played_ms": 300}],
        },
    }
    raw_body = json.dumps(payload).encode("utf-8")
    good_sig = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()

    r_missing = client.post(
        "/api/agora/webhook",
        content=raw_body,
        headers={"Content-Type": "application/json"},
    )
    assert r_missing.status_code == 401

    r_bad = client.post(
        "/api/agora/webhook",
        content=raw_body,
        headers={"Content-Type": "application/json", "X-Agora-Signature": "0" * 64},
    )
    assert r_bad.status_code == 401

    r_ok = client.post(
        "/api/agora/webhook",
        content=raw_body,
        headers={"Content-Type": "application/json", "X-Agora-Signature": good_sig},
    )
    assert r_ok.status_code == 200
    assert r_ok.json()["data"]["accepted"] is True


def test_app_version_matches_canonical_v109() -> None:
    """FastAPI app version must stay unified with aiui_studio canonical v1.0.9."""
    import json
    from pathlib import Path
    from src.main import app

    pkg = json.loads((Path(__file__).resolve().parent.parent / "aiui_studio" / "package.json").read_text("utf-8"))
    assert pkg["version"] == "1.0.9"
    assert app.version == "1.0.9"


def test_static_export_script_and_docs_have_no_broken_links_or_sibling_paths() -> None:
    """Static export must be self-contained and docs/index.html must not reference unexported glancemate-deck.pdf."""
    import re
    from pathlib import Path

    root = Path(__file__).resolve().parent.parent
    script_text = (root / "scripts" / "export_static_studio.sh").read_text("utf-8")
    assert "../modelscope-ai-game-s3" not in script_text

    docs_html = (root / "docs" / "index.html").read_text("utf-8")
    assert "glancemate-deck.pdf" not in docs_html
    for match in re.finditer(r'(?:href|src|poster)="([^"]+)"', docs_html):
        target = match.group(1)
        if target.startswith(("http://", "https://", "data:", "#", "mailto:")):
            continue
        assert (root / "docs" / target).is_file(), f"Broken local link in docs/index.html: {target}"
