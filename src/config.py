"""Environment-driven configuration for GlanceMate / 镜译通.

Defaults to deterministic offline mode (zero API keys required for tests/demo).
"""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    """Application runtime settings loaded from environment variables."""

    offline_mock: bool = os.getenv("GLANCEMATE_OFFLINE_MOCK", "true").lower() in ("1", "true", "yes")
    host: str = os.getenv("GLANCEMATE_HOST", "127.0.0.1")
    port: int = int(os.getenv("GLANCEMATE_PORT", "8000"))

    # Rokid AIUI / Metis integration
    rokid_agent_id: str = os.getenv("ROKID_AGENT_ID", "glancemate-aiui-agent")
    rokid_sk: str = os.getenv("ROKID_SK", "")

    # Agora Conversational AI v2 (local state-machine / sandbox adapter + 112 webhook)
    agora_app_id: str = os.getenv("AGORA_APP_ID", "")
    agora_customer_id: str = os.getenv("AGORA_CUSTOMER_ID", "")
    agora_customer_secret: str = os.getenv("AGORA_CUSTOMER_SECRET", "")
    agora_webhook_secret: str = os.getenv("AGORA_WEBHOOK_SECRET", "")

    # OpenAI-compatible VLM/LLM endpoint (e.g., Qwen2.5-VL / Qwen3)
    vlm_base_url: str = os.getenv("VLM_BASE_URL", "")
    vlm_api_key: str = os.getenv("VLM_API_KEY", "")
    vlm_model: str = os.getenv("VLM_MODEL", "Qwen/Qwen2.5-VL-72B-Instruct")

    @property
    def has_vlm(self) -> bool:
        """Return True when an external VLM endpoint is configured and mock mode is off."""
        return bool(self.vlm_base_url and not self.offline_mock)

    @property
    def has_agora_credentials(self) -> bool:
        """Return True when Agora App ID is configured."""
        return bool(self.agora_app_id and not self.offline_mock)


def get_settings() -> Settings:
    """Return current settings snapshot."""
    return Settings()
