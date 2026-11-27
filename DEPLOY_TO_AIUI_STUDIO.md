# Deploy GlanceMate / 镜译通 to Rokid AIUI Studio (Day-1 Guide)

> **Zero physical glasses required** — Rokid AIUI Studio provides a full browser simulator and direct store publishing to start accruing weekly rolling cash + 30% live invocation score.

## Step 1: Host the FastAPI Skill Backend

Deploy this repository to any HTTPS endpoint (e.g. Aliyun ECS, Tencent Cloud, Railway, or Fly.io):

```bash
pip install -r requirements.txt
uvicorn src.main:app --host 0.0.0.0 --port 8000
```

Optional environment variables (leave unset for deterministic offline mode):
- `GLANCEMATE_OFFLINE_MOCK=false`
- `VLM_BASE_URL=https://your-vlm-endpoint/v1` (e.g. `Qwen2.5-VL` / `Qwen3` on GPU)
- `VLM_API_KEY=...`
- `ROKID_AGENT_ID=glancemate-aiui-agent`
- `ROKID_SK=...`
- `AGORA_APP_ID=...` (for Agora Conversational AI Special Prize)

## Step 2: Import into Rokid AIUI Studio

1. Open **Rokid AIUI Studio** (`https://aiui-global.rokid.com/` or domestic `open.rokid.com` AIUI Studio).
2. Create a new AIUI Agent project (`GlanceMate 镜译通`).
3. Copy the files from `aiui_studio/` into your AIUI Studio workspace:
   - `aiui_studio/app.json`
   - `aiui_studio/app.js` — update `SKILL_ENDPOINT` to your HTTPS URL (`https://<your-domain>/api/aiui/skill`)
   - `aiui_studio/pages/index/index.ink`
4. Click **Preview / Simulate** in AIUI Studio to verify monochrome green HUD rendering (`#00ff88`, 4-line budget).

## Step 3: Connect Agora Conversational AI (Stackable Special Prize)

1. In Agora Console, enable **Conversational AI Engine v2**.
2. Point the webhook callback URL to `https://<your-domain>/api/agora/webhook` (handles `112` Turns Finished events and barge-in playback metrics).
3. Test barge-in via `POST /api/agora/session` with `{"action": "barge_in"}`.

## Step 4: Publish & Drive Weekly Rolling Invocations

1. Submit the Agent in Rokid AIUI Studio for Store review.
2. Share the 5 daily high-frequency triggers (`翻译菜单`, `小票AA`, `路牌指引`, `错误码排查`, `语音打断`) in the Rokid developer community to maximize daily active invocations (30% of final score + weekly rolling cash!).
