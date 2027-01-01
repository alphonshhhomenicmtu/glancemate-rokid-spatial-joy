"""Regression tests for webhook, receipt parser, FX, and error-code edge cases."""

from __future__ import annotations

import hashlib
import hmac
import pytest
from fastapi.testclient import TestClient

import src.main as main_mod
from src.agora_adapter import AgoraSessionManager
from src.fx_and_allergen import audit_receipt, convert_to_cny
from src.models import AIUISkillRequest, AgoraWebhook112Event
from src.skills import _handle_tech_error_copilot


@pytest.mark.parametrize(
    "bad_body",
    [
        b'{"eventType":112,"noticeId":"n1","payload":{"agentId":"ag1","turns":[{"played_ms":NaN}]}}',
        b'{"eventType":112,"noticeId":"n2","payload":{"agentId":"ag1","turns":[{"played_ms":Infinity}]}}',
        b'{"eventType":112,"noticeId":"n3","payload":{"agentId":"ag1","turns":[{"played_ms":-Infinity}]}}',
    ],
)
def test_agora_webhook_rejects_non_finite_json(bad_body: bytes) -> None:
    client = TestClient(main_mod.app)
    resp = client.post(
        "/api/agora/webhook",
        content=bad_body,
        headers={"content-type": "application/json"},
    )
    assert resp.status_code == 422


def test_agora_webhook_rejects_duplicate_signature_headers(monkeypatch: pytest.MonkeyPatch) -> None:
    class _Cfg:
        agora_webhook_secret = "unit-test-agora-secret"
        offline_mock = True
        has_vlm = False
        has_agora_credentials = False

    monkeypatch.setattr(main_mod, "get_settings", lambda: _Cfg())
    client = TestClient(main_mod.app)
    body = b'{"eventType":112,"noticeId":"dup-sig","payload":{"agentId":"ag1","turns":[]}}'
    good_sig = "sha256=" + hmac.new(b"unit-test-agora-secret", body, hashlib.sha256).hexdigest()

    dup = client.post(
        "/api/agora/webhook",
        content=body,
        headers=[
            ("content-type", "application/json"),
            ("x-agora-signature", good_sig),
            ("x-agora-signature", "sha256=deadbeef"),
        ],
    )
    assert dup.status_code == 401

    ok = client.post(
        "/api/agora/webhook",
        content=body,
        headers=[("content-type", "application/json"), ("x-agora-signature", good_sig)],
    )
    assert ok.status_code == 200


def test_agora_webhook_interrupted_requires_strict_boolean_true() -> None:
    mgr = AgoraSessionManager()
    ev = AgoraWebhook112Event(
        eventType=112,
        noticeId="bool-check",
        payload={
            "agentId": "ag_bool",
            "turns": [
                {"turn_id": 1, "interrupted": "false"},
                {"turn_id": 2, "interrupted": "0"},
                {"turn_id": 3, "interrupted": 1},
                {"turn_id": 4, "interrupted": True},
            ],
        },
    )
    out = mgr.ingest_webhook_112(ev)
    assert out["interrupted_in_batch"] == 1


def test_audit_receipt_sub_total_tax_total_and_unsigned_discount() -> None:
    # Unsigned Discount line must subtract rather than add.
    disc = audit_receipt("Steak $100.00\nDiscount $10.00\nTotal $90.00")
    assert disc["items_sum"] == 90.0
    assert disc["total"] == 90.0
    assert disc["discrepancy"] == 0.0

    # Tax total / Sub-total after Total must not overwrite explicit_total.
    tt = audit_receipt("Pasta $20.00\nSub-total $20.00\nTotal $22.00\nTax total $2.00")
    assert tt["total"] == 22.0
    assert tt["tax"] == 2.0
    assert tt["item_count"] == 1
    assert tt["discrepancy"] == 0.0

    # Sub-total alone must not set has_total=True.
    sub_only = audit_receipt("Pasta $20.00\nSub-total $20.00")
    assert sub_only["has_total"] is False
    assert sub_only["item_count"] == 1


def test_convert_to_cny_guards_non_finite_and_bool() -> None:
    assert convert_to_cny(float("nan"), "USD") == 0.0
    assert convert_to_cny(float("inf"), "USD") == 0.0
    assert convert_to_cny(float("-inf"), "USD") == 0.0
    assert convert_to_cny(True, "USD") == 0.0  # type: ignore[arg-type]
    assert convert_to_cny(10.0, "USD") == 72.5


def test_tech_error_copilot_requires_code_boundaries() -> None:
    _, det_fp = _handle_tech_error_copilot(AIUISkillRequest(utterance="Order ID E4012345"), "en")
    assert det_fp["error_code"] == "GENERAL"

    _, det_fp2 = _handle_tech_error_copilot(AIUISkillRequest(utterance="Ref AP030099"), "en")
    assert det_fp2["error_code"] == "GENERAL"

    _, det_ok = _handle_tech_error_copilot(AIUISkillRequest(utterance="ERROR:E401 auth failed"), "en")
    assert det_ok["error_code"] == "E401"

    _, det_obd = _handle_tech_error_copilot(AIUISkillRequest(utterance="OBD-II P0300"), "en")
    assert det_obd["error_code"] == "P0300"
