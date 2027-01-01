# GlanceMate / 镜译通 - Rokid AIUI Store Publication Kit (`v1.0.9`)

> **Release Architecture (`v1.0.9`)**: Core Rokid AIUI 1.3.0 package **`v1.0.9` (`镜译通`)** runs **100% locally on glasses** (`aiui_studio/app.js`, `aiui_studio/pages/index/index.ink`, `aiui_studio/utils/engine.js`) with **zero external backend host, zero network permission, zero disk writes, and zero user profile archival**. Local offline verification: **`163 / 163` PASS** (`94/94` pytest + `39/39` `node scripts/verify_aiui_v103.mjs` + `30/30` adversarial safety suite; `0` failed, `0` skipped).

Turnkey paste pack for the Rokid Spatial Joy 2026 AIUI Store submission. Official store submission is the AIUI Studio review package: an AIX build plus 3 to 5 preview files uploaded in Build & Review (at least one image and one video). GitHub (`https://github.com/alphonshhhomenicmtu/glancemate-rokid-spatial-joy`) is a supported way to import the project into Studio (not the store submission URL). GitHub Pages (`https://alphonshhhomenicmtu.github.io/glancemate-rokid-spatial-joy/`) is a preview mirror only.

Studio publish rules (`jsar-project/AIUI`, `documentation/0-guide/bundle/publish.en-US.md`): agent name ≤ 20 characters, feature description ≤ 500 characters, opening message ≤ 300, custom icon required, 3 to 5 preview files (≥ 1 image and ≥ 1 video). Do not include "Official", "TOP 1", "100% accurate", or "permanently available" in public store copy.

## 1. Store Metadata Fields

| Field | Paste |
| --- | --- |
| Agent name | `镜译通GlanceMate` (13 characters) |
| Category | Travel / daily life (dining, receipts, wayfinding, diagnostic reference) |
| Version | Canonical repo package version is `1.0.9` across `aiui_studio/package.json`, `aiui_studio/app.js`, and `src/main.py`. |
| Agent ID | Studio assigns this. Local skill id in code is `glancemate-aiui-agent` (`ROKID_AGENT_ID`). |

**Feature description (中文, 232 characters ≤ 500):**

```
镜译通为 Rokid 单绿光波导眼镜（#40ff5e）打造的纯端侧离线随行助手，不依赖外网、不写盘、不建档案。对着菜单、小票、路牌或诊断仪故障码说一句，镜片最多显示 4 行并播一段短提示：支持 5 币种参考汇率（2026-12 离线基准）换算人民币、5 类常见过敏原提示、小票税费核对与 AA 分摊、路牌与禁行覆写指引，以及 OBD-II 诊断屏/口述故障码（如 P0300、E401）排查；说“停一下”立即打断，说“继续”或轻触镜腿返回恢复。所有提示仅供辅助参考，饮食与行车决策请以实物标签和专业检修为准。
```

**Feature description (English, 495 characters ≤ 500):**

```
GlanceMate is an offline on-device voice skill for Rokid monochrome green (#40ff5e) waveguide glasses—no external server, no disk storage, no user profiling. Shows at most 4 lines and speaks a short prompt: 5-currency FX reference conversion (2026-12 offline rates), 5-category allergen cues, receipt audit and AA split, sign and restricted-area guidance, and OBD-II scanner or spoken code help (P0300, E401, E502). Say stop to pause and resume via voice or temple back gesture. Reference aid only.
```

**Opening message (中文, 67 characters):**

```
直接说你看见的内容：翻译菜单、核对小票、这个路牌怎么走、诊断仪报错 P0300 怎么办，或说停一下。画面保持四行，提示仅供参考。
```

**Opening message (English, 174 characters):**

```
Say what you are looking at: translate this menu, check this receipt, which way does this sign point, what does OBD code P0300 mean, or stop. Four lines max; reference only.
```

Wake phrase for community notes (not the name field): `镜译通` / `GlanceMate`.

## 2. Icon & Visual Consistency (`#40ff5e` on `#000000`)

File: `docs/store-icon-512.png`

- 512×512 RGB PNG, square, no type, no QR code, no watermark.
- Waveguide HUD palette unified to `#40ff5e` monochrome green on `#000000` (pure black is transparent on optical waveguides, lowering lit-pixel power and lens heat).
- Preview stills in the repo: `docs/hud-menu-translate.png`, `docs/hud-receipt-split.png`, `docs/hud-allergen-alert.png` (1076×462), plus 8-scene interactive sandbox `docs/demo-sandbox.html` (including Scene 8 restricted-zone override `STAFF ONLY`). Do not upload `docs/glancemate-deck.pdf` as a screenshot.

## 3. Intents & Hardware/OCR Boundaries

Core on-device engine: `aiui_studio/utils/engine.js` (also mirrored in optional reference backend `src/intent_router.py`). Five intents:

| Intent id | What the wearer says | HUD behavior & boundary |
| --- | --- | --- |
| `menu_translate_price` | 翻译这份菜单 / How much is this menu dish in CNY? | Reference FX (`JPY/EUR/USD/GBP/THB -> CNY`, 2026-12 offline table) + peanut/shellfish/gluten/pork/dairy cues (reference only; no hit does not guarantee allergen-free) |
| `receipt_split_audit` | 核对这张发票 / Split this receipt between 4 people | Line items, tax, tip, negative discounts, missing-total guard, per-person split |
| `sign_nav_brief` | 这个路牌怎么走 / Which way to Terminal 2 boarding gate? | At most 4 lines, restricted-area (`STAFF ONLY`) override, zero invented distances |
| `tech_error_copilot` | 诊断仪报错 P0300 怎么处理 / Diagnose OBD code P0300 | Explains codes shown on an OBD-II scanner / diagnostic screen or spoken aloud (`P0300`, `E401`, `E502`, `OVERHEAT`). Standard car dashboards only show the MIL warning lamp, not raw `P0300` text; camera OCR reads visible text/icons only |
| `agora_voice_session` | 停一下 / Barge in and stop talking now | On-device immediate TTS pause (`[PAUSED]`); resume via voice ("继续") or temple return gesture (PC simulator maps to `Backspace`) |

- **HUD budget**: `<= 4` lines, `<= 36` display units per line (`18` CJK / `36` ASCII), spoken summary `< 25` English words / `<= 12s`.
- **Latency transparency**: `0.022 ms` P50 / `0.034 ms` P95 (desktop Node v24, n=4,000) measures deterministic text-rule dispatch only. Real glasses E2E latency is dominated by host system ASR (`~300–800 ms`), camera OCR (`~200–600 ms` when used), local rule dispatch (`< 50 ms`), and TTS first-byte (`~150–300 ms`).
- **OCR source boundary**: The on-device engine consumes OCR text provided by the host glasses/runtime or falls back cleanly to pure voice queries when offline OCR is unavailable.

## 4. Privacy & Permissions (Strictly Aligned With Pure On-Device Code)

Declare **only** what the submitted on-device AIX package actually uses (minimum-necessary principle):

### A. Core On-Device AIUI Store Release (`v1.0.9`, Default — Recommended Submission)

| Permission | Declare? | Purpose text to paste |
| --- | --- | --- |
| Microphone | **Yes** | 接收当次语音转写，在眼镜端离线识别五类高频意图与打断指令。 |
| Speaker | **Yes** | 播放不超过约 12 秒的短提示，说“停一下”立即暂停。 |
| Camera | **Yes (optional)** | 仅在用户对着菜单、小票、路牌或诊断仪屏幕时获取当帧文本识别输入，不上传、不写盘。 |
| Network | **No (unchecked)** | 纯端侧离线版本不发起任何外网或云端请求。 |
| Rokid account & personal data | **No (unchecked)** | 纯端侧离线版本不读取账号、不建用户档案、不落盘保存记录。 |

### B. Optional Companion Reference Backend (`src/`, Opt-In Only — Disabled by Default)

The Python FastAPI server in `src/` is **not** required for the Rokid AIUI Store build. Only if a developer separately hosts `src/` and explicitly sets `GLANCEMATE_OFFLINE_MOCK=false` + `VLM_BASE_URL` would outbound network calls occur (and in that opt-in case, Network permission and VLM privacy notice must be declared). Likewise, `src/agora_adapter.py` is a local in-memory state machine + `112` webhook signature verifier (`outbound_http_sent: false`, zero disk persistence); do not claim live Agora cloud REST execution unless cloud auth and privacy disclosures are added first.

## 5. Demo Script (About 40 Seconds)

Each spoken line passes the 32-utterance router suite (`32/32`). Studio recommends 15–45 s MP4 (≤ 60 s, ≤ 50 MB) plus 3 to 5 preview files.

| Sec | Say | Visual / OCR Context | Expect (`#40ff5e` on `#000000`, ≤ 4 lines) |
| --- | --- | --- | --- |
| 0–3 | （待命亮起四行） | Icon + `GlanceMate Ready` | `#40ff5e` monochrome green HUD, ≤ 4 lines |
| 3–12 | 帮我翻译这个菜单多少钱 | Menu: `豚骨拉面 ¥1800` | `menu_translate_price`, CNY reference figure + gluten/pork cue |
| 12–20 | 核对一下发票明细有没有多算 | Short receipt with tax/tip | `receipt_split_audit`, total check & per-person split |
| 20–28 | 这个机场路牌写的是去哪里 | Sign: `Terminal 2 Departures` / `STAFF ONLY` | `sign_nav_brief`, one direction or restricted-zone override |
| 28–35 | 诊断仪报错 P0300 怎么处理 | OBD-II scanner screen (`P0300`) or spoken code | `tech_error_copilot`, safe check + reference disclaimer |
| 35–40 | 停一下 | Mid TTS | Local barge-in pause (`[PAUSED]`); resume via voice or temple back gesture |

Primary preview video `docs/demo-narrated-1080p.mp4`: H.264 + AAC, 1920×1080, 30 fps, **50.500 s**, 2.0 MB, **−14.0 LUFS**.
Static showcase (zero broken links): `docs/index.html` and `docs/demo-sandbox.html` (exported to `dist-static/` via `bash scripts/export_static_studio.sh`).

## 6. Store Submission Steps (Deadline: 2027-01-28)

- Submission window closes **2027-01-28** (finals mid-March 2027; scoring: **70% judges + 30% real store usage**).
- Import `aiui_studio/` (`app.json`, `app.js`, `pages/index/index.ink`, `utils/engine.js`) directly in Rokid AIUI Studio (`https://aiui-global.rokid.com/` or `https://aiui.rokid.com/`). No external backend URL is needed.
- Verify the 8 offline scenes and 6-focus temple swipe loop in Preview / Simulate.
- Upload `docs/store-icon-512.png`, `docs/hud-menu-translate.png`, `docs/hud-receipt-split.png`, `docs/hud-allergen-alert.png`, and `docs/demo-narrated-1080p.mp4` (4–5 preview files), paste Section 1 metadata, and select **only** the Section 4A on-device permissions.

## 7. Verified Offline Test Checklist (`163 / 163` PASS)

```bash
cd glancemate-rokid-spatial-joy
PYTHONDONTWRITEBYTECODE=1 python3 -m pytest -q
node scripts/verify_aiui_v103.mjs
PYTHONDONTWRITEBYTECODE=1 python3 scripts/wave9r_blind_adversarial.py
bash scripts/export_static_studio.sh
```

| Check | Result |
| --- | --- |
| Python backend & engine suite (`pytest`) | **94 / 94 PASS** (`0` failed, `0` skipped) |
| AIUI 1.3.0 on-device contract & temple anti-skip checks (`verify_aiui_v103.mjs`) | **39 / 39 PASS** (`0` failed, `0` skipped) |
| Boundary & safety adversarial suite (`wave9r_blind_adversarial.py`, Python + JS + Linux `x86_64` Docker `C.UTF-8`/`C`) | **30 / 30 PASS** |
| **Total automated verification** | **`163 / 163 PASS`** |
| Bilingual intent router (`tests/test_intent_router.py`) | **32 / 32 PASS** |
| Allergen dish fixtures (`tests/test_fx_receipt_allergen.py`) | **18 / 18 PASS** |
| Secret hygiene (`gitleaks`) | **`0` leaks** (`GLANCEMATE_OFFLINE_MOCK=true`, empty env defaults) |
| Static showcase export (`export_static_studio.sh`) | **`dist-static/` built, `0` broken links** |
