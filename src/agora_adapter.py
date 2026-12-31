"""Agora Conversational AI v2 local barge-in state machine & 112 webhook adapter.

Implements:
- Deterministic local state machine (makes zero outbound HTTP calls by default;
  reports mode='offline_mock' when unset or 'sandbox_credentials_configured' when
  AGORA_APP_ID is present with GLANCEMATE_OFFLINE_MOCK=false)
- Official Agora v2 REST endpoint spec references:
  * POST https://api.agora.io/api/conversational-ai-agent/v2/projects/{appid}/agents/{agentId}/interrupt
  * GET  https://api.agora.io/api/conversational-ai-agent/v2/projects/{appid}/agents/{agentId}/turns
- Webhook `112` Turns Finished event ingestion with optional HMAC-SHA256 verification
"""

from dataclasses import dataclass, field
import hashlib
import hmac
from typing import Any, Dict, List
from .config import Settings, get_settings
from .models import AgoraSessionRequest, AgoraTurnAction, AgoraWebhook112Event


def verify_agora_webhook_signature(raw_body: bytes, signature_header: str, secret: str) -> bool:
    """Verify HMAC-SHA256 hex signature for incoming Agora webhook payloads."""
    if not secret or not signature_header:
        return False
    candidate = signature_header.strip()
    if candidate.lower().startswith("sha256="):
        candidate = candidate[7:].strip()
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode("ascii"), candidate.lower().encode("utf-8"))


@dataclass
class AgentTurnState:
    """In-memory state for an Agora Conversational AI voice agent session."""

    agent_id: str
    channel_name: str
    status: str = "idle"  # idle | listening | speaking | interrupted | stopped
    turn_index: int = 0
    interrupted_count: int = 0
    total_turns_seen: int = 0
    turns: List[Dict[str, Any]] = field(default_factory=list)


class AgoraSessionManager:
    """Manages Agora Conversational AI v2 session states & webhook 112 events."""

    MAX_SESSIONS = 256
    MAX_TURNS_PER_SESSION = 200

    def __init__(self, settings: Settings = None) -> None:
        self.settings = settings or get_settings()
        self._sessions: Dict[str, AgentTurnState] = {}

    def _get_or_create(self, agent_id: str, channel_name: str) -> AgentTurnState:
        if agent_id in self._sessions:
            # Refresh insertion order for bounded LRU eviction
            state = self._sessions.pop(agent_id)
            self._sessions[agent_id] = state
            return state
        if len(self._sessions) >= self.MAX_SESSIONS:
            oldest_key = next(iter(self._sessions))
            del self._sessions[oldest_key]
        state = AgentTurnState(agent_id=agent_id, channel_name=channel_name)
        self._sessions[agent_id] = state
        return state

    def _append_turn(self, state: AgentTurnState, record: Dict[str, Any]) -> None:
        state.turns.append(record)
        state.total_turns_seen += 1
        if len(state.turns) > self.MAX_TURNS_PER_SESSION:
            del state.turns[:-self.MAX_TURNS_PER_SESSION]

    def handle_action(self, req: AgoraSessionRequest) -> Dict[str, Any]:
        """Process start, barge_in, finish_turn, query_turns, or stop locally (0 outbound HTTP calls)."""
        state = self._get_or_create(req.agent_id, req.channel_name)
        app_id_masked = self.settings.agora_app_id[:4] + "***" if self.settings.agora_app_id else "offline-mock"
        adapter_mode = (
            "sandbox_credentials_configured"
            if self.settings.has_agora_credentials
            else "offline_mock"
        )

        if req.action == AgoraTurnAction.START:
            state.status = "listening"
            state.turn_index += 1
            return {
                "agent_id": state.agent_id,
                "channel_name": state.channel_name,
                "status": state.status,
                "turn_index": state.turn_index,
                "agora_app_id": app_id_masked,
                "mode": adapter_mode,
                "outbound_http_sent": False,
                "adapter_scope": "local_state_machine_and_webhook_112",
            }

        if req.action == AgoraTurnAction.BARGE_IN:
            played = req.played_ms if req.played_ms is not None else 620
            scheduled = req.scheduled_ms if req.scheduled_ms is not None else 4200
            state.status = "interrupted"
            state.interrupted_count += 1
            turn_record = {
                "turn_id": state.turn_index or 1,
                "interrupted": True,
                "played_ms": played,
                "scheduled_ms": scheduled,
                "barge_in_ratio": round(played / max(scheduled, 1), 3),
                "user_utterance": req.user_utterance or "barge-in",
            }
            self._append_turn(state, turn_record)
            return {
                "agent_id": state.agent_id,
                "status": state.status,
                "interrupted_count": state.interrupted_count,
                "last_turn": turn_record,
                "endpoint_spec": f"POST https://api.agora.io/api/conversational-ai-agent/v2/projects/{{appid}}/agents/{state.agent_id}/interrupt",
                "mode": adapter_mode,
                "outbound_http_sent": False,
                "adapter_scope": "local_state_machine_and_webhook_112",
            }

        if req.action == AgoraTurnAction.FINISH_TURN:
            played = req.played_ms if req.played_ms is not None else 3100
            scheduled = req.scheduled_ms if req.scheduled_ms is not None else 3100
            state.status = "listening"
            state.turn_index += 1
            turn_record = {
                "turn_id": state.turn_index,
                "interrupted": False,
                "played_ms": played,
                "scheduled_ms": scheduled,
                "barge_in_ratio": round(played / max(scheduled, 1), 3),
                "user_utterance": req.user_utterance or "",
            }
            self._append_turn(state, turn_record)
            return {
                "agent_id": state.agent_id,
                "status": state.status,
                "turn_index": state.turn_index,
                "last_turn": turn_record,
            }

        if req.action == AgoraTurnAction.QUERY_TURNS:
            return {
                "agent_id": state.agent_id,
                "status": state.status,
                "total_turn_count": state.total_turns_seen,
                "interrupted_count": state.interrupted_count,
                "turns": state.turns[-50:],
                "endpoint_spec": f"GET https://api.agora.io/api/conversational-ai-agent/v2/projects/{{appid}}/agents/{state.agent_id}/turns?page_index=1&page_size=50",
            }

        # STOP
        state.status = "stopped"
        return {
            "agent_id": state.agent_id,
            "status": state.status,
            "total_turn_count": state.total_turns_seen,
            "interrupted_count": state.interrupted_count,
        }

    def ingest_webhook_112(self, event: AgoraWebhook112Event) -> Dict[str, Any]:
        """Validate and ingest Agora `112` Turns Finished webhook notification."""
        if event.eventType != 112:
            raise ValueError(f"Unsupported Agora eventType={event.eventType}; expected 112")

        agent_id = str(event.payload.get("agentId") or "unknown-agent")
        channel = str(event.payload.get("channelName") or "unknown-channel")
        turns = event.payload.get("turns")
        if not isinstance(turns, list):
            raise ValueError("Webhook 112 payload.turns must be a list")

        state = self._get_or_create(agent_id, channel)
        interrupted_in_batch = 0
        ingested_in_batch = 0
        for t in turns:
            if not isinstance(t, dict):
                continue
            is_int = bool(t.get("interrupted", False))
            if is_int:
                interrupted_in_batch += 1
            self._append_turn(state, t)
            ingested_in_batch += 1
        state.interrupted_count += interrupted_in_batch
        state.turn_index = state.total_turns_seen

        return {
            "accepted": True,
            "noticeId": event.noticeId,
            "agentId": agent_id,
            "turns_ingested": ingested_in_batch,
            "interrupted_in_batch": interrupted_in_batch,
            "total_turn_count": state.total_turns_seen,
        }


agora_manager = AgoraSessionManager()
