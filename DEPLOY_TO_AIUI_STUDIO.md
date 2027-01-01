# Deploy GlanceMate / 镜译通 (`v1.0.9`) to Rokid AIUI Studio

> **Pure On-Device Offline AIUI 1.3.0 (`v1.0.9`) — Zero external backend, zero Network permission, and zero physical glasses required to simulate and package.**

## Step 1: Import the Core On-Device AIUI Studio Package (`aiui_studio/`)

1. Open **Rokid AIUI Studio** (`https://aiui-global.rokid.com/` or domestic `https://aiui.rokid.com/`).
2. Create or open the AIUI Agent project (`镜译通GlanceMate`, canonical version **`v1.0.9`**).
3. Import `aiui_studio/` directly from GitHub or local files:
   - `aiui_studio/app.json`
   - `aiui_studio/app.js` (pure offline on-device `v1.0.9` — **zero external backend or Cloud Run URL needed**)
   - `aiui_studio/pages/index/index.ink`
   - `aiui_studio/utils/engine.js`
4. Click **Preview / Simulate** in AIUI Studio to verify monochrome green HUD rendering (`#40ff5e` on `#000000`, `<= 4` lines, `<= 36` display units, and 6-focus temple swipe loop).
5. In Store permissions, declare **only** Microphone, Speaker, and optional Camera (leave Network and Rokid account unchecked for the offline build).

## Step 2 (Optional, Disabled by Default): Local Companion Reference Backend & Simulator

Not required for the Rokid AIUI Store package. For local browser HUD simulation or opt-in VLM development:

```bash
pip install -r requirements.txt
uvicorn src.main:app --host 127.0.0.1 --port 8000
```

Optional environment variables (unset by default -> deterministic offline mode, zero disk persistence):
- `GLANCEMATE_OFFLINE_MOCK=true` (default)
- `VLM_BASE_URL=https://your-vlm-endpoint/v1` (opt-in OpenAI-compatible VLM hook when `GLANCEMATE_OFFLINE_MOCK=false`)
- `VLM_API_KEY=...`
- `ROKID_AGENT_ID=glancemate-aiui-agent`
- `AGORA_APP_ID=...` (enables `sandbox_credentials_configured` labeling on the local in-memory reference state machine; `outbound_http_sent: false`)
- `AGORA_WEBHOOK_SECRET=...` (enables `X-Agora-Signature` HMAC-SHA256 verification on `POST /api/agora/webhook`)

## Step 3 (Optional Reference Only): Local In-Memory Agora v2 Protocol Adapter

- `POST /api/agora/session` runs a local in-memory deterministic barge-in state machine (`outbound_http_sent: false`, zero disk archival, disabled in the on-device glasses build).
- `POST /api/agora/webhook` validates Agora `eventType: 112` (`Turns Finished`) webhook signatures in memory when `AGORA_WEBHOOK_SECRET` is configured.

## Step 4: Verify Locally Before Build & Review (`163 / 163` PASS)

```bash
PYTHONDONTWRITEBYTECODE=1 python3 -m pytest -q                          # 94/94 PASS
node scripts/verify_aiui_v103.mjs                                       # 39/39 PASS
PYTHONDONTWRITEBYTECODE=1 python3 scripts/wave9r_blind_adversarial.py   # 30/30 PASS (Docker x86_64 C.UTF-8/C)
bash scripts/export_static_studio.sh                                    # dist-static/ ready (0 broken links)
```
