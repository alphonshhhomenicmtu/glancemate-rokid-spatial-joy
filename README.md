# 镜译通 GlanceMate - Rokid Spatial Joy 2026 AIUI Agent

> **已通过 Rokid AIUI 应用商店审核上线（`v1.0.9` · 镜译通）**
> 面向 Rokid 单绿色透明光学眼镜的纯端侧 AR HUD 随行智能体（AIUI 1.3.0 + FastAPI / Agora v2 参考后端）。

- **公开源码仓库**：https://github.com/alphonshhhomenicmtu/glancemate-rokid-spatial-joy
- **免登录展示页与交互沙盘**：https://alphonshhhomenicmtu.github.io/glancemate-rokid-spatial-joy/
- **本地回归状态（未发布）**：`80/80` Python `pytest` 全绿 · `34/34` Rokid AIUI 端侧与镜腿防抖回归全绿 · `gitleaks` 全仓 `0` 密钥泄露

## 核心版本里程碑（v1.0.9 已上线）

1. **纯端侧确定性引擎（AIUI 1.3.0，零外网阻塞）**：
   - `aiui_studio/utils/engine.js` 在眼镜端离线完成意图路由、5 种旅行货币汇率换算、5 类忌口关键词提示、多人小票 AA 算账、路牌下一步指引与 OBD-II / 硬件故障排查，本地预设引擎回归阈值 `< 50ms`，无需任何外网 API Key。
2. **实机镜腿触控防跳格稳定化（v1.0.9 硬件交互门控）**：
   - 针对 Rokid 眼镜电容式镜腿触控条单次物理滑动易触发高频脉冲和抬指回弹的问题，`aiui_studio/pages/index/index.ink` 实现 **Leading-Edge 单步突发聚合防抖门控**（`300ms` 同向连续滑动静默窗口 + `360ms` 最小步长 + `220ms` 反向回弹过滤 + `repeat` / 开屏尾键 `450ms` / 单击后 `200ms` 抬指防误触），确保每次滑动严格步进 1 项、在 6 个交互控件（4 场景模式 +「切换样本」+「暂停/恢复播报」）间精准循环并同步显示 `焦点 1/6..6/6` 与 `▶ ` 高亮框。
3. **5 大高频随行眼镜意图 + 单绿光学安全预算**：
   - `menu_translate_price`：外文菜单速译 + `JPY/EUR/USD/GBP/THB -> CNY` 确定性换算 + 花生/海鲜贝类/麸质/猪肉（非清真）/乳制品忌口预警。
   - `receipt_split_audit`：多币种小票明细核对、税费/小费抽取、多算差额告警与多人 AA 分摊（支持中英文自然语音人数抽取且不把语音指令误算作菜品行）。
   - `sign_nav_brief`：机场/地铁/禁入标识速译与单句可执行方向指引。
   - `tech_error_copilot`：免手持 OBD-II 与硬件错误码诊断（`P0300`、`E401`、`E502`、`OVERHEAT`）。
   - `agora_voice_session`：语音打断（Barge-In）暂停/恢复播报与 Agora Conversational AI v2 `112` Turns Finished Webhook 适配。
   - 严格单绿光波导 HUD 预算：每帧 `<= 4` 行、每行 `<= 36` 显示单位（`18` 汉字 / `36` ASCII）、TTS 口播 `< 25` 英文词 / `<= 12s`。

## 一键本地验证（零密钥、全离线）

```bash
git clone https://github.com/alphonshhhomenicmtu/glancemate-rokid-spatial-joy.git
cd glancemate-rokid-spatial-joy

# 1. 运行 Python 后端与引擎回归测试（80/80 PASS）
PYTHONDONTWRITEBYTECODE=1 python3 -m pytest -q

# 2. 运行 Rokid AIUI 1.3.0 端侧引擎与 v1.0.9 镜腿防抖自动化回归（34/34 PASS）
node scripts/verify_aiui_v103.mjs

# 3. 启动 FastAPI 后端与交互式单绿波导 HUD 模拟器
python3 -m uvicorn src.main:app --host 127.0.0.1 --port 8000
# 浏览器打开 http://127.0.0.1:8000/
```

所有测试与离线模式默认启用 `GLANCEMATE_OFFLINE_MOCK=true`，`ROKID_SK`、`AGORA_APP_ID`、`AGORA_CUSTOMER_ID`、`AGORA_CUSTOMER_SECRET` 与 `VLM_API_KEY` 在 `src/config.py` 中默认为空字符串，不读取任何外部密钥。如需外接 OpenAI 兼容 VLM（如 `Qwen2.5-VL`），可通过环境变量注入 `VLM_BASE_URL`。

## 评审演示与在线展示（GitHub Pages）

静态展示页：[`docs/index.html`](docs/index.html)（GitHub Pages 镜像），内置配音演示视频、三张单绿光波导 HUD 实拍截图与商店图标；点击 [`docs/demo-sandbox.html`](docs/demo-sandbox.html) 可免登录体验 8 个离线确定性场景与 `v1.0.9` 镜腿 6 焦点循环交互模拟器（零 CDN、零外部 API 调用）。

| 文件 | 说明 |
| --- | --- |
| [`docs/demo-narrated-1080p.mp4`](docs/demo-narrated-1080p.mp4) | 配音演示视频，H.264 + AAC，1920x1080，30 fps，**50.500 s**，2.0 MB，响度 **-14.0 LUFS**。 |
| [`docs/hud-menu-translate.png`](docs/hud-menu-translate.png) | 单绿波导 HUD 截图（1076x462）：`MENU_TRANSLATE_PRICE` 豚骨拉面 `JPY 1800 ≈ ¥86.40` + 麸质/猪肉预警。 |
| [`docs/hud-receipt-split.png`](docs/hud-receipt-split.png) | 单绿波导 HUD 截图（1076x462）：`RECEIPT_SPLIT_AUDIT` `USD 24.00` 3 人 AA 与税费小费拆解。 |
| [`docs/hud-allergen-alert.png`](docs/hud-allergen-alert.png) | 单绿波导 HUD 截图（1076x462）：`ALLERGEN_ALERT` 泰式炒河粉花生过敏拦截。 |
| [`docs/demo-sandbox.html`](docs/demo-sandbox.html) | 独立静态评审沙盘：8 个离线引擎场景 + v1.0.9 镜腿 6 焦点键盘交互演示，无 CDN 依赖。 |
| [`docs/store-icon-512.png`](docs/store-icon-512.png) | Rokid AIUI 商店自定义图标（512x512 RGB PNG）。 |

## 可选云端 Skill 部署与静态导出

### Cloud Run（可选参考后端）

`scripts/deploy_cloudrun_skill.sh` 默认仅执行 dry-run 打印命令，不会调用云端服务。如需部署参考后端，请显式传入你自己的 `--project <your-gcp-project-id>` 与 `--deploy` 参数；脚本不读取也不打印任何密钥。

```bash
scripts/deploy_cloudrun_skill.sh
scripts/deploy_cloudrun_skill.sh --project <your-gcp-project-id> --deploy
```

### ModelScope 静态空间导出

`scripts/export_static_studio.sh` 会从 `docs/` 生成本地 `dist-static/` 静态发布包（含 `index.html`、`demo-sandbox.html`、配音视频、HUD 截图、512 图标与无密钥 `ms_deploy.json`），不修改 `docs/` 源文件。

```bash
bash scripts/export_static_studio.sh
```

## 目录结构

- `aiui_studio/`：已审核上线的 Rokid AIUI 1.3.0 纯端侧工程（`app.json`、`app.js`、`AGENTS.md`、`pages/index/index.ink`、`utils/engine.js`，版本 `1.0.9`）。
- `src/`：FastAPI 参考后端、双语意图路由、FX/过敏原/小票审计引擎、4 行单绿 HUD 格式化器与 Agora v2 适配器。
- `web/`：本地暗绿单绿波导 HUD 交互模拟器与实时行宽/耗时遥测面板。
- `tests/`：Python 自动化回归与语音意图套件（`80/80 PASS`，全离线）。
- `scripts/`：AIUI 端侧与镜腿防抖回归脚本（`verify_aiui_v103.mjs`，`34/34 PASS`）、静态导出脚本与 Cloud Run dry-run 脚本。
- `docs/`：GitHub Pages 静态展示页、交互沙盘、配音视频、HUD 截图与商店图标。
- `.env.example`：空白凭据占位模板；`.gitignore` 排除 `.env`、`dist-static/`、虚拟环境与缓存文件。
