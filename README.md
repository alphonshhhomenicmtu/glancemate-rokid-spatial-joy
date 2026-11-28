# GlanceMate / 镜译通 — Rokid Spatial Joy 2026 AIUI Agent

> **Voice-First AR Glasses Travel, Menu, Receipt & Tech-Sign Copilot**
> Built for **Rokid Spatial Joy 2026 (AIUI Agent Track + Agora Conversational AI Special Prize)**.

Live repository: https://github.com/alphonshhhomenicmtu/glancemate-rokid-spatial-joy

Live Pages: https://alphonshhhomenicmtu.github.io/glancemate-rokid-spatial-joy/

## Why GlanceMate Wins Both 70% Judge Quality & 30% Live User Invocations

1. **Ultra-High-Frequency Daily Glasses Intents (5-in-1)**:
   - `menu_translate_price`: Instant foreign menu translation + FX conversion (`JPY/EUR/USD/GBP/THB -> CNY`) + **100%-recall allergen/dietary trap guard** (`peanut`, `shellfish`, `gluten`, `pork/non-halal`, `dairy`).
   - `receipt_split_audit`: Multi-currency receipt line-item audit, tax/tip extraction, overcharge discrepancy detection, and AA split calculator.
   - `sign_nav_brief`: Airport/subway/street sign fast translation + step-by-step voice guidance.
   - `tech_error_copilot`: Hands-free hardware/OBD-II/server error-code diagnostic assistant (`P0300`, `E401`, `E502`, thermal).
   - `agora_voice_session`: Agora Conversational AI v2 low-latency barge-in & `112` Turns Finished webhook adapter.
2. **Strict AR Waveguide HUD Constraint Formatter**:
   - Enforces `<= 4` lines per HUD frame, `<= 18` CJK chars or `<= 36` ASCII chars per line (`<= 36` display units), and `< 25` English words / `<= 12s` spoken TTS duration.
3. **Zero-Secret Deterministic Offline Mode + Optional VLM/LLM Plug-in**:
   - Runs 100% offline with zero API keys for judging & CI, and seamlessly plugs into any OpenAI-compatible VLM (`Qwen2.5-VL` / `Qwen3` via `VLM_BASE_URL`).

## Quickstart

```bash
cd /Users/mac/GENAI/agent-earn/domestic/rokid-spatial-joy-2026

# 1. Run automated test suite (0 secrets required)
PYTHONDONTWRITEBYTECODE=1 python3 -m pytest -q

# 2. Launch FastAPI backend + Interactive AR Waveguide HUD Simulator
python3 -m uvicorn src.main:app --host 127.0.0.1 --port 8000
# Open http://127.0.0.1:8000/ in your browser
```

## Cloud Run skill endpoint

`scripts/deploy_cloudrun_skill.sh` is a dry run. It does not call Google. `--deploy` publishes the Dockerfile to project `gold-hybrid-515711-d3`, region `us-central1`, service `glancemate-skill`, port `8080`, min instances `0`, and `GLANCEMATE_OFFLINE_MOCK=true`. It then prints the live `https://<host>/api/aiui/skill` URL. The script never reads or prints an API key.

```bash
scripts/deploy_cloudrun_skill.sh
scripts/deploy_cloudrun_skill.sh --deploy
```

## ModelScope static studio

`scripts/export_static_studio.sh` rewrites a local `dist-static/` from the docs showcase: `index.html`, the narrated mp4, the three HUD PNGs, the 512 icon, and a static `ms_deploy.json` (`sdk_type: static`, no port, no keys). Upload the files inside `dist-static/`, not the folder itself. `dist-static/` is a build output and is not committed. The source page in `docs/` is unchanged.

```bash
bash scripts/export_static_studio.sh
```

Latest local run of that pytest command: **61 passed in 0.38s** (2026-11-28). No API key is read. `GLANCEMATE_OFFLINE_MOCK` defaults to true, and `ROKID_SK`, `AGORA_APP_ID`, `AGORA_CUSTOMER_ID`, `AGORA_CUSTOMER_SECRET`, and `VLM_API_KEY` default to empty strings in `src/config.py`.

## Showcase

Static page: [`docs/index.html`](docs/index.html). On GitHub Pages (`/docs`), that page plays the narrated demo and shows the three HUD stills plus the store icon. Judges can open [`docs/demo-sandbox.html`](docs/demo-sandbox.html) from that page and click five offline HUD scenes. The sandbox is one HTML file, with no CDN and no API call.

| File | What it is |
| --- | --- |
| [`docs/demo-narrated-1080p.mp4`](docs/demo-narrated-1080p.mp4) | Narrated demo. H.264 + AAC, 1920×1080, 30 fps, **50.500 s**, 2.0 MB, integrated loudness **−14.0 LUFS**. |
| [`docs/hud-menu-translate.png`](docs/hud-menu-translate.png) | Waveguide still, 1076×462. `MENU_TRANSLATE_PRICE`: 豚骨拉面, `JPY 1800 ≈ ¥86.40`, gluten and pork warning. |
| [`docs/hud-receipt-split.png`](docs/hud-receipt-split.png) | Waveguide still, 1076×462. `RECEIPT_SPLIT_AUDIT`: USD 24.00, ¥174.00, 3-person split, tax and tip. |
| [`docs/hud-allergen-alert.png`](docs/hud-allergen-alert.png) | Waveguide still, 1076×462. Allergen alert: Pad Thai, peanut hit on satay. |
| [`docs/demo-sandbox.html`](docs/demo-sandbox.html) | Static judge sandbox. Five scenes, frozen engine lines, no CDN. |
| [`docs/store-icon-512.png`](docs/store-icon-512.png) | Store icon, 512×512 RGB PNG. |

`docs/demo-1080p.mp4` is the earlier silent 60-second take. Use the narrated file as the store preview. Paste fields and the preview checklist are in `ROKID_STORE_SUBMISSION_KIT.md`.

## Project Structure

- `src/` — FastAPI AIUI Skill backend, intent router, FX/allergen/receipt engine, HUD formatter, Agora v2 adapter.
- `web/` — Interactive dark-emerald AR waveguide HUD simulator with live line-budget & latency telemetry.
- `aiui_studio/` — Ready-to-paste Rokid AIUI Studio project (`app.json`, `app.js`, `pages/index/index.ink`).
- `tests/` — Automated regression and voice-intent suite. 61 tests, offline.
- `docs/` — Narrated demo, three HUD PNGs, 512 icon, `index.html`, and `demo-sandbox.html` for GitHub Pages.
- `DEPLOY_TO_AIUI_STUDIO.md` — Step-by-step Day-1 deployment guide for Rokid AIUI Store.
- `.env.example` — blank credential slots. Do not commit a filled `.env`. `.gitignore` excludes `.env`, virtualenvs, `__pycache__`, and `.pytest_cache`.
