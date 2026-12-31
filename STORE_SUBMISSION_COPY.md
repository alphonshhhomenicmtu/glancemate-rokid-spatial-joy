# GlanceMate / 镜译通 — Rokid AIUI Store & Agora Special Prize Copy (`v1.0.9`)

> Compliant bilingual submission fields for **Rokid Spatial Joy 2026** (canonical version **`v1.0.9`**; compliant with Rokid AIUI Store publish rules: no absolute claims such as `"100%"`, `"Official"`, or `"TOP 1"`, and descriptions within the 500-character limit).

---

## 1. Skill Name / 技能名称

- **中文主名称**：`镜译通GlanceMate`（13 字符，≤ 20 字符上限）
- **English Name**：`GlanceMate — AR Waveguide Copilot`
- **Wake / Invocation Tag**：`镜译通` / `GlanceMate`

---

## 2. One-Sentence Hook / 一句话亮点

- **中文（≤40字）**：`专为AR光波导眼镜打造的纯端侧随行副驾：菜单汇算与忌口提示、小票AA核账、路牌指引与故障排查，严格4行HUD与即时语音打断。`
- **English (≤25 words)**：`On-device voice-first AR waveguide copilot: menu FX and allergen guard, receipt AA split, sign guidance, fault triage, and instant voice barge-in.`

---

## 3. Store-Compliant Detailed Description / 商店合规详细介绍（≤ 500 字）

### 中文版（Rokid AIUI 商店详情页，242 字 ≤ 500 字上限）

镜译通（GlanceMate，`v1.0.9`）面向 Rokid 单绿色光波导眼镜打造，采用 AIUI 1.3.0 纯端侧确定性引擎，无需外网 API 密钥即可秒级响应，严格遵守单帧 `≤ 4` 行、`≤ 36` 显示宽度单位（18 汉字 / 36 ASCII）与 `≤ 12s` 短口播预算：

1. 菜单速译与汇率换算：支持 JPY/EUR/USD/GBP/THB 转 CNY，并提示花生、甲壳类海鲜、麸质、猪肉与乳制品 5 类常见过敏原；
2. 小票核账与多人 AA：提取明细、税费与小费，核对差额并计算人均分摊；
3. 路牌与禁行指引：识别航站楼/登机口与禁行标识，不虚构距离；
4. 故障码排查：离线解释 P0300、E401、E502、OVERHEAT 处置步骤；
5. 即时语音打断：说“停一下”立即暂停播报，并配合镜腿 6 焦点防跳格循环。

### English Version (Global / Judge Summary, 488 chars ≤ 500-char cap)

GlanceMate (`v1.0.9`) is an on-device AR waveguide copilot for Rokid glasses (AIUI 1.3.0), enforcing `<= 4` lines, `<= 36` display units, and `<= 12s` TTS with zero external API key required:

1. Menu Translation, FX & 5-Category Allergen Guard (`JPY/EUR/USD/GBP/THB -> CNY`; peanut, shellfish, gluten, pork, dairy);
2. Receipt Audit & AA Split (line items, tax, tip, discrepancy check);
3. Sign & Restricted-Zone Guidance (zero invented distances);
4. Tech Fault Triage (`P0300`, `E401`, `E502`, `OVERHEAT`);
5. Voice Barge-In pause/resume + anti-skip 6-focus temple swipe loop.

---

## 4. 5 Sample Voice Utterances / 5条推荐语音示例

1. **菜单翻译+过敏原**
   - 中文：`帮我翻译这个菜单多少钱，我有花生过敏`
   - English: `How much is this menu item in CNY and any shellfish?`
2. **小票多人 AA 核账**
   - 中文：`帮我算一下这张小票3个人AA每人多少钱`
   - English: `Audit this receipt total and split it among 3 people.`
3. **机场/地铁指示牌指引**
   - 中文：`这个机场路牌写的是去哪里怎么走？`
   - English: `Where does this Terminal 2 boarding gate sign lead?`
4. **设备/车载故障码排查**
   - 中文：`仪表盘报错 P0300 怎么处理？`
   - English: `How do I troubleshoot OBD-II error code P0300?`
5. **语音随时打断**
   - 中文：`打断播报，停一下`
   - English: `Stop speaking, barge in now.`

---

## 5. Technical Highlights / 技术亮点（`v1.0.9` 实测数据）

- **Canonical Release Version**: `v1.0.9` unified across `aiui_studio/app.js`, `aiui_studio/package.json`, `src/main.py`, and all docs.
- **Automated Verification**: **`94 / 94` Python `pytest`** (`0` failed, `0` skipped) + **`39 / 39` AIUI 1.3.0 contract & temple anti-skip checks** (`node scripts/verify_aiui_v103.mjs`, `0` failed, `0` skipped) + **`30 / 30` Wave-9R blind adversarial checks** (`python3 scripts/wave9r_blind_adversarial.py`, `9/30 -> 30/30`, verified on macOS `arm64` and Linux `x86_64` Docker `C.UTF-8`/`C` dual locales), zero external secrets required (`GLANCEMATE_OFFLINE_MOCK=true`).
- **AR HUD Constraint Compliance**: Verified across all automated tests enforcing `<= 4` lines, `<= 36` display width units, and `<= 12s` TTS (`< 25` English words).
- **Bilingual Intent Classification**: `32 / 32` on the bilingual CN/EN utterance set in `tests/test_intent_router.py`.
- **Allergen Safety Coverage**: All 18 dish fixtures in `tests/test_fx_receipt_allergen.py` trigger the expected allergen key (`peanut`, `shellfish`, `gluten`, `pork`, `dairy`).
- **Optional Reference Backend & VLM Hook**: Pure on-device `aiui_studio/` runs locally without a server; `src/` provides an optional FastAPI reference backend with an OpenAI-compatible VLM hook (`VLM_BASE_URL`) when configured.

---

## 6. Agora Conversational AI Special Prize Scope / 声网专项奖架构与诚实边界说明

- **On-Device vs Reference Backend Scope**: On-device `aiui_studio/` (`v1.0.9`) handles barge-in pause/resume locally on glasses without outbound network calls. In the optional FastAPI reference backend, `src/agora_adapter.py` implements a **local deterministic Agora Conversational AI v2 state machine + `112` Turns Finished webhook receiver** (`POST /api/agora/session`, `POST /api/agora/webhook`).
- **Honest Adapter Mode Labeling**: `src/agora_adapter.py` makes **zero outbound Agora REST HTTP calls** by default and explicitly returns `outbound_http_sent: false` with `mode: "offline_mock"` (when unset) or `mode: "sandbox_credentials_configured"` (when `AGORA_APP_ID` is set with `GLANCEMATE_OFFLINE_MOCK=false`) rather than falsely claiming live REST execution.
- **Webhook `112` Security & Telemetry**: Validates and ingests `eventType: 112` (`Turns Finished`) payloads, enforces optional `X-Agora-Signature` HMAC-SHA256 verification when `AGORA_WEBHOOK_SECRET` is configured, and rejects malformed payloads cleanly (`400` / `401` / `422`).

---

## 7. Pre-Submission Checklist / 上架与评审自查清单

- [x] **On-Device AIUI Package (`v1.0.9`)**: `aiui_studio/` (`app.json`, `app.js`, `pages/index/index.ink`, `utils/engine.js`) runs fully on-device with zero external Cloud Run host dependency.
- [x] **Store 3.1 Compliance**: Zero forbidden absolute claims (`100%`, `Official`, `TOP 1`); descriptions within 500-character limit.
- [x] **Verified Test Parity**: `94/94` pytest + `39/39` AIUI checks (`0` failed, `0` skipped); `gitleaks = 0` leaks.
- [x] **Static Showcase Export**: `bash scripts/export_static_studio.sh` builds self-contained `dist-static/` with `0` broken links.
- [ ] **Live Agora REST Wiring (Only If Claiming Live Cloud REST)**: If submitting for live Agora cloud REST execution beyond the local state machine & `112` webhook receiver, wire authenticated HTTP calls to Agora v2 `/interrupt` and `/turns` endpoints with live credentials in environment variables.
