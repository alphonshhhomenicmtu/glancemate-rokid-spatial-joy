# Deploy GlanceMate / 镜译通 (`v1.0.9`) to Rokid AIUI Studio

> **Pure On-Device AIUI 1.3.0 (`v1.0.9`) — Zero external backend or physical glasses required to simulate and package.**

## Step 1: Import the On-Device AIUI Studio Package (`aiui_studio/`)

1. Open **Rokid AIUI Studio** (`https://aiui-global.rokid.com/` or domestic `https://aiui.rokid.com/`).
2. Create or open the AIUI Agent project (`镜译通GlanceMate`, canonical version **`v1.0.9`**).
3. Import `aiui_studio/` directly from GitHub or local files:
   - `aiui_studio/app.json`
   - `aiui_studio/app.js` (pure on-device `v1.0.9` — **no external `SKILL_ENDPOINT` or Cloud Run URL needed**)
   - `aiui_studio/pages/index/index.ink`
   - `aiui_studio/utils/engine.js`
4. Click **Preview / Simulate** in AIUI Studio to verify monochrome green HUD rendering (`#40ff5e` on `#000000`, `<= 4` lines, `<= 36` display units, and 6-focus temple swipe loop).

## Step 2 (Optional): Run the FastAPI Reference Backend & Local Simulator

If you also want to run the optional Python FastAPI reference server (`src/`, `v1.0.9`) and browser HUD simulator:

```bash
pip install -r requirements.txt
uvicorn src.main:app --host 127.0.0.1 --port 8000
```

Optional environment variables (leave unset for deterministic offline mode):
- `GLANCEMATE_OFFLINE_MOCK=true` (default)
- `VLM_BASE_URL=https://your-vlm-endpoint/v1` (OpenAI-compatible VLM hook when `GLANCEMATE_OFFLINE_MOCK=false`)
- `VLM_API_KEY=...`
- `ROKID_AGENT_ID=glancemate-aiui-agent`
- `AGORA_APP_ID=...` (enables `sandbox_credentials_configured` labeling on the local Agora v2 adapter; `outbound_http_sent: false`)
- `AGORA_WEBHOOK_SECRET=...` (enables `X-Agora-Signature` HMAC-SHA256 verification on `POST /api/agora/webhook`)

## Step 3 (Optional): Agora Conversational AI v2 Reference Adapter

- `POST /api/agora/session` runs the local deterministic barge-in state machine (`offline_mock` or `sandbox_credentials_configured`, zero outbound REST requests by default).
- `POST /api/agora/webhook` validates and ingests Agora `eventType: 112` (`Turns Finished`) webhooks with optional HMAC-SHA256 verification (`AGORA_WEBHOOK_SECRET`).

## Step 4: Verify Locally Before Build & Review

```bash
PYTHONDONTWRITEBYTECODE=1 python3 -m pytest -q       # 94/94 PASS
node scripts/verify_aiui_v103.mjs                    # 39/39 PASS
PYTHONDONTWRITEBYTECODE=1 python3 scripts/wave9r_blind_adversarial.py  # 30/30 PASS (Docker x86_64 C.UTF-8/C)
bash scripts/export_static_studio.sh                 # dist-static/ ready (0 broken links)
```
