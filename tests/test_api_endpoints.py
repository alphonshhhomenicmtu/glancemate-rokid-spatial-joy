"""End-to-end FastAPI endpoint tests for GlanceMate / 镜译通."""

from fastapi.testclient import TestClient
from src.main import app

client = TestClient(app)


def test_health_and_simulator_html() -> None:
    """Verify /health and / (AR HUD simulator HTML) return 200 OK."""
    r_health = client.get("/health")
    assert r_health.status_code == 200
    assert r_health.json()["status"] == "ok"

    r_home = client.get("/")
    assert r_home.status_code == 200
    assert "GlanceMate" in r_home.text


def test_skill_menu_allergen_and_hud_budget() -> None:
    """Verify menu_translate_price returns allergen warning + compliant HUD."""
    resp = client.post(
        "/api/aiui/skill",
        json={
            "utterance": "帮我翻译这个菜单多少钱，我有花生过敏",
            "ocr_text": "Pad Thai with crushed peanut ฿280",
            "dietary_profile": ["peanut"],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["intent"] == "menu_translate_price"
    assert data["hud"]["metrics"]["within_hud_budget"] is True
    assert data["details"]["currency"] == "THB"
    assert any(a["key"] == "peanut" for a in data["details"]["allergens"])


def test_skill_receipt_split_endpoint() -> None:
    """Verify receipt_split_audit endpoint computes exact AA split."""
    resp = client.post(
        "/api/aiui/skill",
        json={
            "utterance": "Split this receipt 4 ways",
            "ocr_text": "Pizza 30.00\nSalad 10.00\nTotal $40.00",
            "split_count": 4,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["intent"] == "receipt_split_audit"
    assert data["details"]["per_person_orig"] == 10.0
    assert data["hud"]["metrics"]["within_hud_budget"] is True


def test_skill_sign_nav_and_tech_error() -> None:
    """Verify sign_nav_brief and tech_error_copilot endpoints."""
    r1 = client.post(
        "/api/aiui/skill",
        json={"utterance": "Which way to Terminal 2?", "ocr_text": "Terminal 2 Departures"},
    )
    assert r1.status_code == 200
    assert r1.json()["intent"] == "sign_nav_brief"

    r2 = client.post(
        "/api/aiui/skill",
        json={"utterance": "仪表盘报错 P0300 怎么修"},
    )
    assert r2.status_code == 200
    assert r2.json()["intent"] == "tech_error_copilot"
    assert r2.json()["details"]["error_code"] == "P0300"


def test_metis_callback_format() -> None:
    """Verify Rokid Metis callback endpoint conforms to {code: 1, data: {success: true}}."""
    resp = client.post(
        "/api/aiui/metis-callback",
        json={"utterance": "E502 error on router", "account_id": "rokid-user-42"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["code"] == 1
    assert body["data"]["success"] is True
    assert body["data"]["metis_payload"]["account_id"] == "rokid-user-42"


def test_agora_endpoints_and_malformed_guard() -> None:
    """Verify /api/agora/session and /api/agora/webhook including 400/422 guards."""
    r_sess = client.post(
        "/api/agora/session",
        json={"agent_id": "test-a1", "action": "barge_in", "played_ms": 400, "scheduled_ms": 2000},
    )
    assert r_sess.status_code == 200
    assert r_sess.json()["data"]["status"] == "interrupted"

    r_bad_evt = client.post(
        "/api/agora/webhook",
        json={"eventType": 404, "noticeId": "n1", "payload": {"turns": []}},
    )
    assert r_bad_evt.status_code == 400

    r_empty_utt = client.post("/api/aiui/skill", json={"utterance": ""})
    assert r_empty_utt.status_code == 422
