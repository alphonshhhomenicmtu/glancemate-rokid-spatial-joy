# GlanceMate / 镜译通 - Rokid AIUI Store publication kit

> **Live Store Status (2026-12)**: Pure on-device Rokid AIUI 1.3.0 release **`v1.0.9` (`镜译通`)** is **approved live** on Rokid AIUI Store (`aiui_studio/app.js`, `aiui_studio/pages/index/index.ink`, `aiui_studio/utils/engine.js`, zero external backend host required, single-step temple swipe burst-coalescing across 6 cyclic controls; `66/66` pytest + `25/25` `node scripts/verify_aiui_v103.mjs` PASS). Historical v1.0.0 store-copy and Cloud Run notes are preserved below for reference.

Turnkey paste pack for the Spatial Joy 2026 AIUI weekly board. Official store submission is the AIUI Studio review package: an AIX build plus 3 to 5 preview files uploaded in Build & Review (at least one image and one video). GitHub (https://github.com/alphonshhhomenicmtu/glancemate-rokid-spatial-joy) is a supported way to import the project into Studio. It is not the store submission URL. GitHub Pages (https://alphonshhhomenicmtu.github.io/glancemate-rokid-spatial-joy/) is a preview mirror only. `STORE_SUBMISSION_COPY.md` is the longer bilingual brief. `DEPLOY_TO_AIUI_STUDIO.md` is the host-and-import sequence.

Studio form rules below are from the AIUI publish guide (`jsar-project/AIUI`, `documentation/0-guide/bundle/publish.en-US.md`): agent name ≤ 20 characters, feature description ≤ 500 characters, opening message preferably ≤ 300, custom icon required, 3 to 5 preview files with at least one image and one video. Do not put “Official”, “TOP 1”, “100% accurate”, or “permanently available” in the public fields. The weekly TOP1 cash cap is a contest fact, not store copy.

## 1. Paste these fields

| Field | Paste |
| --- | --- |
| Agent name | `镜译通GlanceMate` (13 characters) |
| Category | Travel / daily life. Pick the closest live category for dining, receipts, and wayfinding. |
| Version | Leave the Studio counter alone. Repo package version is `1.0.0` in `aiui_studio/app.json`. |
| Agent ID | Studio assigns this. Local skill id in code is `glancemate-aiui-agent` (`ROKID_AGENT_ID`). |

**Feature description (中文, 200 characters):**

```
镜译通给 Rokid 光波导眼镜用。对着菜单、小票、路牌或故障码说一句，镜片上最多显示 4 行，并播一段短提示。不配置密钥时走离线结果：把日元、欧元、美元、英镑、泰铢换成人民币，标出花生、甲壳类、麸质、猪肉和乳制品，核对税费、小费和人均分摊，把指示牌收成下一步方向，并解释 P0300、E401、E502 这类代码。说“停一下”会打断当前播报。相机画面只随当次请求发送，技能本身不写盘、不建用户档案。
```

**Feature description (English, 494 characters):**

```
GlanceMate is a voice skill for Rokid glasses. Say what you see on a menu, receipt, sign, or fault code. The lens shows at most four lines and speaks a short prompt. With no API key it converts JPY, EUR, USD, GBP, and THB into CNY, flags peanut, shellfish, gluten, pork, and dairy, checks tax, tip, and a per-person split, turns a sign into the next step, and explains codes such as P0300, E401, and E502. Say stop to cut playback. A camera frame is used only for that request and is not saved.
```

**Opening message (中文, 61 characters):**

```
直接说你看见的东西就行：翻译这份菜单、核对这张发票、这个路牌怎么走、报错 P0300 怎么办，或者说停一下。画面只留四行。
```

**Opening message (English, 159 characters):**

```
Say what you are looking at: translate this menu, check this invoice, which way does this sign point, what does P0300 mean, or stop. The lens keeps four lines.
```

Wake phrase for the community post, not the name field: `镜译通` / `GlanceMate`.

## 2. Icon

File: `docs/store-icon-512.png`

- 512×512 RGB PNG, square, no type, no QR code, no watermark.
- Mark: green ring, two lens outlines, four short waveguide bars in `#00ff88` on a dark green field.
- Studio rejects a flat color block or a flat color with only text. Upload this file in place of the default icon.
- If the form also asks for a 1:1 preview still, use this icon plus the two HUD screenshots already in the repo: `docs/hud-menu-translate.png` and `docs/hud-receipt-split.png` (both 1076×462). Do not upload the PDF as if it were a screenshot.

## 3. Intents

Router: `src/intent_router.py`. Skill entry: `POST /api/aiui/skill`. Five ids:

| Intent id | What the wearer says | HUD job |
| --- | --- | --- |
| `menu_translate_price` | 翻译这份菜单 / How much is this menu dish in CNY? | Price in CNY for JPY, EUR, USD, GBP, THB, plus peanut, shellfish, gluten, pork, dairy flags |
| `receipt_split_audit` | 核对这张发票 / Split this receipt between 4 people | Line items, tax, tip, total gap, per-person share |
| `sign_nav_brief` | 这个路牌怎么走 / Which way to Terminal 2 boarding gate? | At most four lines and one next step |
| `tech_error_copilot` | 报错 P0300 怎么办 / Diagnose error code E401 | Short cause and one safe check for codes such as P0300, E401, E502 |
| `agora_voice_session` | 停一下 / Barge in and stop talking now | Cut TTS. `POST /api/agora/session`. `112` turns land on `POST /api/agora/webhook` |

HUD budget enforced in `src/hud_formatter.py`: ≤ 4 lines, ≤ 18 CJK or ≤ 36 ASCII per line (≤ 36 display units), spoken line under 25 English words and about 12 seconds.

`帮我算一下这张小票3个人AA每人多少钱` with a price in the OCR routes to `receipt_split_audit`. The 32-utterance set in `tests/test_intent_router.py` is **32/32**. The filmed demo line can stay `核对这张发票`.

`aiui_studio/app.js` still points at `https://your-deployed-host.example.com/api/aiui/skill`. That host is a placeholder. Replace it with the real HTTPS origin before review. Offline tests do not need that host.

## 4. Privacy and permissions

Declare only what the code does.

| Permission | Declare? | Purpose text to paste |
| --- | --- | --- |
| Microphone | Yes | 接收一句语音转写，用来判断上面五个意图。 |
| Speaker | Yes | 播放不超过约 12 秒的短提示，说“停一下”即停。 |
| Camera | Yes, optional | 只在用户对着菜单、小票或路牌时读取当帧 OCR 或 `image_base64`。技能不把画面写入磁盘。 |
| Network | Yes, when a backend is hosted | 把当次请求发到开发者自己的 `/api/aiui/skill`。不配置外部模型时，结果在服务进程内算完。 |
| Rokid account and other personal data | Only if Studio injects `account_id` | `account_id` 只放进当次回包和 Metis 回调，当作会话标识。默认值是 `rokid-demo-user`。不建档案、不卖名单。 |

Data path:

- Default `GLANCEMATE_OFFLINE_MOCK=true`. `ROKID_SK`, `AGORA_APP_ID`, `AGORA_CUSTOMER_ID`, `AGORA_CUSTOMER_SECRET`, `VLM_API_KEY` default to empty strings in `src/config.py`. Nothing in the repo is a live key.
- A VLM call happens only when offline mock is off and `VLM_BASE_URL` is set (`src/skills.py`, 3.5s timeout). That request can include the utterance and a frame. Say so in the listing if you turn it on.
- `dietary_profile` stays on the request. It is not written to a database. There is no database in this repo.
- The local simulator sets CORS to `*` in `src/main.py`. Tighten that allow-list on a public host before the weekly board depends on it.
- Agora customer secrets stay in the host environment. The adapter’s offline state machine runs with them unset.

## 5. Demo script (about 40 seconds)

Use this order. Each spoken line is in the 32-utterance set, which scores 32/32. Record at 1:1 if you can. Studio recommends 15–45 seconds, MP4, at most 60 seconds, at most about 50 MB, and 3 to 5 preview files.

| Sec | Say | Also in view | Expect |
| --- | --- | --- | --- |
| 0–3 | （不说话，亮起四行待命） | Icon and the words GlanceMate Ready | Green `#00ff88` HUD, four lines max |
| 3–12 | 帮我翻译这个菜单多少钱 | Menu still: `Tonkotsu Ramen ¥1800` | `menu_translate_price`, CNY figure, no extra paragraph |
| 12–20 | 核对一下发票明细有没有多算 | A short receipt with tax and tip | `receipt_split_audit`, per-person figure |
| 20–28 | 这个机场路牌写的是去哪里 | Sign: `Terminal 2 Departures` | `sign_nav_brief`, one direction |
| 28–35 | 仪表盘报错 P0300 怎么处理 | None | `tech_error_copilot`, one check |
| 35–40 | 停一下 | Mid TTS | `agora_voice_session`, playback stops |

English take, same beats: “How much is this menu dish in CNY?”, “Split this receipt between 4 people”, “Which way to Terminal 2 boarding gate?”, “Diagnose error code E401 on this dashboard”, “Barge in and stop talking now”.

Primary preview video `docs/demo-narrated-1080p.mp4`: H.264 + AAC, 1920×1080, 30 fps, **50.500 s**, 2.0 MB, integrated loudness **−14.0 LUFS** (ffmpeg `ebur128`). It is inside the 60-second cap and under 50 MB. It is 16:9, and the guide recommends 1:1. Use it as the video in the preview set. `docs/demo-1080p.mp4` is the earlier silent 60.0 s take (1.32 MB). Keep the silent file only if the form still has a spare slot. Add a square cut if review asks for 1:1.

Static showcase, same four files: `docs/index.html`.

`docs/glancemate-deck.pdf` is **6 pages**. The first page still says `37/37` and that the tests finished in 0.39s. The suite is now 61 passed. Do not quote the slide clock or the slide count in the form. The PDF is also not a substitute for a JPG/PNG screenshot.

## 6. Weekly-board submission

The store form does not take a GitHub or GitHub Pages URL. Package the agent as AIX, then submit that build in AIUI Studio with 3 to 5 preview files (this pack uses four: one icon, two HUD stills, one video). GitHub import only loads the project into Studio. The Pages site is a preview mirror.

Contest clock, from the 2026-11-02 NetEase report of the organizer announcement (page still HTTP 200 on 2026-11-27, `https://www.163.com/dy/article/LANIRPQ205269O3G.html`):

- Submit window through **2027-01-28**. Finals mid-March 2027.
- AIUI track: submit, compliance review, Agent Store listing, weekly score, then submit again.
- Score: **70% judges + 30% real usage** after listing.
- Weekly TOP5 are paid. **TOP1 is capped at ¥2,000.** The ¥5,000,000 season pool and the ¥2,100,000 AI-track pool are not the weekly prize. Do not put either number, or “TOP 1”, in the store description.
- Agora Conversational AI is a stackable special prize. Point the v2 webhook at `https://<your-domain>/api/agora/webhook` only after the host is really yours.

Steps:

1. Open `https://aiui-global.rokid.com/` (HTTP 200). Domestic shell `https://open.rokid.com/` and `https://aiui.rokid.com/` also returned HTTP 200.
2. Import the project from GitHub (`alphonshhhomenicmtu/glancemate-rokid-spatial-joy`) or from the local `aiui_studio/` files (`app.json`, `app.js`, `pages/index/index.ink`). Set `SKILL_ENDPOINT` to the live `https://<your-domain>/api/aiui/skill`. The import URL is not what you submit to the store.
3. Simulate the five lines in section 5. Confirm four green lines and a short TTS.
4. Build & Review: paste section 1, upload `docs/store-icon-512.png`, declare section 4.
5. Preview set (need 3 to 5 files, ≥1 image and ≥1 video). Upload these four, in this order: `docs/store-icon-512.png`, `docs/hud-menu-translate.png`, `docs/hud-receipt-split.png`, `docs/demo-narrated-1080p.mp4`. Add a square recut only if review asks for 1:1. Skip the PDF unless the form has a separate deck slot.
6. Submit for review. After approval, the skill can enter the weekly board. Usage is 30% of that score, so the five spoken triggers have to be ones real people can repeat: 翻译菜单, 核对发票, 路牌怎么走, 故障码, 停一下.

## 7. Test checklist (this run)

Command, from the repo root, no secrets:

```bash
cd glancemate-rokid-spatial-joy
PYTHONDONTWRITEBYTECODE=1 python3 -m pytest -q
node scripts/verify_aiui_v103.mjs
```

Result on 2026-12-09: **66 passed** (`pytest`) + **25/25 checks passed** (`verify_aiui_v103.mjs`). `README.md` and `docs/index.html` cite **66/66** and **25/25**. Do not quote a slide clock in the form.

| Check | Result |
| --- | --- |
| Collected cases | 61 |
| Intent set | 32/32 on the 32-utterance set in `tests/test_intent_router.py` |
| Allergen dishes in `tests/test_fx_receipt_allergen.py` | 18/18 of that parametrized list hit the expected key |
| HUD | 4-line and TTS budget tests passed |
| Agora | Barge-in lifecycle, `112` ingest, wrong event type rejected, malformed turns rejected |
| HTTP | `/health`, `/api/aiui/skill`, Metis-shaped callback, `/api/agora/session`, `/api/agora/webhook` |
| Secrets in repo | No committed key. Settings read env vars and default to empty. Matches on “token” are the E401 help string and the currency tokenizer, not credentials. |
| Placeholder host | `https://your-deployed-host.example.com/api/aiui/skill` is not a deployment. |
| `https://aiui-global.rokid.com/` | HTTP 200 |
| `https://open.rokid.com/` | HTTP 200 |
| `https://aiui.rokid.com/` | HTTP 200 |
| `https://rcs.rokid.com/metis/callback/message` | HTTP 200. A bare GET returns JSON `code: 10001` (`系统异常`). The host is up. An empty GET is not a valid callback. |
| `https://api.agora.io/` | HTTP 404 on `/` |
| `https://api.agora.io/api/conversational-ai-agent/v2/projects/demo/agents/demo/turns` | HTTP 401 without credentials. The path is live. |
| `https://docs.agora.io/en/conversational-ai/overview/product-overview` | HTTP 200 |
| `http://127.0.0.1:8000/` | Local simulator only. Not checked as a public URL. |

Before you click submit: replace the placeholder endpoint. The AA sentence with a priced OCR line now routes to `receipt_split_audit`.
