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
