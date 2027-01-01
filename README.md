# 镜译通 GlanceMate - Rokid Spatial Joy 2026 AIUI Agent

> **已通过 Rokid AIUI 应用商店审核上线（`v1.0.9` · 镜译通）**
> 面向 Rokid 单绿色（`#40ff5e`）透明光波导眼镜的**纯端侧离线** AR HUD 随行智能体（AIUI 1.3.0）；仓库同时附带默认禁用的可选本地参考伴生后端（FastAPI HUD 模拟器）。

- **公开源码仓库**：https://github.com/alphonshhhomenicmtu/glancemate-rokid-spatial-joy
- **免登录展示页与 8 场景交互沙盘**：https://alphonshhhomenicmtu.github.io/glancemate-rokid-spatial-joy/
- **离线验证状态（共 `163 / 163` 项全绿）**：`94/94` Python `pytest` · `39/39` Rokid AIUI 端侧与镜腿防抖回归 · `30/30` 边界与安全对抗基准（macOS `arm64` + Linux `x86_64` Docker `C.UTF-8` / `C` 双 locale）· `gitleaks` 全仓 `0` 密钥泄露

## 核心架构边界：纯端侧离线引擎 vs. 可选伴生参考后端

1. **核心眼镜端运行包（`aiui_studio/`，默认 `100%` 离线纯端侧）**：
   - `aiui_studio/utils/engine.js` 与 `aiui_studio/pages/index/index.ink` 直接运行于 Rokid AIUI 1.3.0 端侧环境，**零网络请求、零云端域名依赖、零账号档案、零写盘存储**。
   - **OCR 与语音输入边界**：端侧引擎接收宿主系统传入的语音转写（ASR）和相机 OCR 文本；若设备在完全断网环境下未提供端侧 OCR，仍可直接通过语音口述金额、菜名或故障码完成实时换算与排查。
   - **离线汇率基准**：内置 5 币种参考汇率（`JPY/EUR/USD/GBP/THB -> CNY`，参考基准日 **2026-12**），仅作旅行消费快速估算，实际结算请以发卡行实时牌价为准。
2. **可选伴生参考后端（`src/` + `web/`，默认关闭 / 仅开发测试用）**：
   - 仅用于本地浏览器模拟单绿光波导 HUD、压力测试或开发者自行显式开启 OpenAI 兼容视觉模型（`VLM_BASE_URL`）。
   - `src/agora_adapter.py` 为**纯本地内存态协议参考状态机与 `112` Webhook 验签接收器**（默认 `outbound_http_sent: false`，不发起任何 Agora 外网 REST 请求，不落盘、不建用户档案）。商店上架的纯端侧版本不包含任何云端外呼。

## 真实端到端延迟预算与局部引擎实测

纯文本规则层的计算耗时不等于真实 AR 眼镜佩戴的端到端延迟，分段拆解如下：

| 链路环节 | 实测 / 预期耗时 | 说明 |
| --- | --- | --- |
| 麦克风收音 + 宿主系统 ASR 转写 | `~300 – 800 ms` | 由 Rokid 眼镜系统语音链路决定 |
| 相机取帧 + 宿主 OCR 文本提取 | `~200 – 600 ms` | 仅在看图识字时发生；纯语音口述跳过此项 |
| **镜译通本地规则引擎派发（`engine.js`）** | **`0.022 ms` P50 / `0.034 ms` P95**（桌面 Node v24，n=4,000；端侧预算 `< 50 ms`） | **仅纯文本解析、换算与安全规则派发耗时**，不含 ASR/OCR/TTS，不引入云端大模型 1–3 s 推理等待 |
| 宿主系统 TTS 首包播报 | `~150 – 300 ms` | 单句短口播 `< 25` 英文词 / `<= 12s` |

## 核心版本能力（`v1.0.9`）

1. **实机镜腿触控防跳格门控**：
   - `aiui_studio/pages/index/index.ink` 针对电容式镜腿单次滑动高频脉冲与抬指回弹，实现 **Leading-Edge 单步突发聚合防抖**（`300ms` 同向静默窗口 + `360ms` 最小步长 + `220ms` 反向回弹过滤 + 开屏尾键 `450ms` / 单击后 `200ms` 保护），确保每次滑动严格步进 1 项，在 6 个控件（4 场景模式 +「切换样本」+「暂停/恢复播报」）间循环并同步显示 `焦点 1/6..6/6` 与 `▶ ` 高亮框；暂停态通过语音“继续”或镜腿返回手势无损恢复（PC 模拟器调试时映射为 `Backspace`）。
2. **5 大高频随行意图 + 单绿光波导安全预算（`#40ff5e` on `#000000`）**：
   - `menu_translate_price`：外文菜单速译 + `JPY/EUR/USD/GBP/THB -> CNY`（2026-12 参考汇率）+ 花生/甲壳类海鲜/麸质/猪肉（非清真）/乳制品 5 类忌口提示。
   - `receipt_split_audit`：多币种小票核对、税费/小费与负折扣校验、缺总额防呆拒算与多人 AA 分摊。
   - `sign_nav_brief`：机场/地铁指引与禁行标识（`STAFF ONLY` / `NO ENTRY`）强制安全覆写，零距离幻觉。
   - `tech_error_copilot`：针对 **OBD-II 诊断仪屏幕 / 车载工程诊断屏或语音口述故障码** 的离线排查（`P0300`、`E401`、`E502`、`OVERHEAT`）。说明：普通家用车仪表盘通常仅亮发动机故障灯（MIL），获取数字码 `P0300` 需外接 OBD-II 诊断仪或口述代码，相机 OCR 仅识别屏幕可见文本/图标。
   - `agora_voice_session`：端侧本地语音即时打断（说“停一下”暂停播报，说“继续”或轻触镜腿返回恢复），纯端侧零外网。
   - **单绿光波导规范**：统一采用 `#40ff5e` 高亮单绿叠纯黑 `#000000`（透明无发光降功耗控温），严格 `<= 4` 行、`<= 36` 显示单位（`18` 汉字 / `36` ASCII），并以 `[WARN]` / `[ERR]` / `[NAV]` / `[OK]` 前缀区分优先级。

> **安全与辅助参考边界声明**：本工具输出的过敏原预警、汇率估算与故障码排查建议均仅基于当前 OCR 识别或口述文本提供辅助参考；**未检出过敏原不代表菜品不含过敏原**，饮食健康、医疗及行车安全决策请务必以实物配料标签、店员确认与专业检修为准，严禁在驾驶操作中分散注意力。

## 一键本地验证（零密钥、全离线 · 163/163 PASS）

```bash
git clone https://github.com/alphonshhhomenicmtu/glancemate-rokid-spatial-joy.git
cd glancemate-rokid-spatial-joy

# 1. Python 后端与引擎回归测试（94/94 PASS）
PYTHONDONTWRITEBYTECODE=1 python3 -m pytest -q

# 2. Rokid AIUI 1.3.0 端侧引擎与 v1.0.9 镜腿防抖回归（39/39 PASS）
node scripts/verify_aiui_v103.mjs

# 3. 30 项边界与安全对抗基准（30/30 PASS：全角日币、负折扣、BiDi/ANSI 剥离、禁行覆写、输入防护）
PYTHONDONTWRITEBYTECODE=1 python3 scripts/wave9r_blind_adversarial.py

# 4. 启动可选本地参考后端与单绿波导 HUD 模拟器（含 Optical POV 透视模式）
python3 -m uvicorn src.main:app --host 127.0.0.1 --port 8000
# 浏览器打开 http://127.0.0.1:8000/
```

所有测试默认启用 `GLANCEMATE_OFFLINE_MOCK=true`，`src/config.py` 中外部凭据默认为空字符串，不发起任何外网请求。

## 评审演示与在线展示（GitHub Pages）

静态展示页：[`docs/index.html`](docs/index.html)（GitHub Pages 镜像），内置配音演示视频、单绿光波导 HUD 截图与商店图标；点击 [`docs/demo-sandbox.html`](docs/demo-sandbox.html) 可免登录体验 **8 个离线确定性场景**、Optical POV 光波导透视模拟、自定义 OCR 对抗测试与 `v1.0.9` 镜腿 6 焦点循环（零 CDN、零外部 API 调用）。

| 文件 | 说明 |
| --- | --- |
| [`docs/demo-narrated-1080p.mp4`](docs/demo-narrated-1080p.mp4) | 配音演示视频，H.264 + AAC，1920x1080，30 fps，**50.500 s**，2.0 MB，响度 **-14.0 LUFS**。 |
| [`docs/hud-menu-translate.png`](docs/hud-menu-translate.png) | 单绿波导 HUD 截图（1076x462）：`MENU_TRANSLATE_PRICE` 豚骨拉面 `JPY 1800 ≈ ¥86.40` + 麸质/猪肉预警。 |
| [`docs/hud-receipt-split.png`](docs/hud-receipt-split.png) | 单绿波导 HUD 截图（1076x462）：`RECEIPT_SPLIT_AUDIT` `USD 24.00` 3 人 AA 与税费小费拆解。 |
| [`docs/hud-allergen-alert.png`](docs/hud-allergen-alert.png) | 单绿波导 HUD 截图（1076x462）：`ALLERGEN_ALERT` 泰式炒河粉花生过敏拦截。 |
| [`docs/demo-sandbox.html`](docs/demo-sandbox.html) | 独立静态评审沙盘：8 个离线引擎场景 + Optical POV + 对抗探针 + v1.0.9 镜腿 6 焦点模拟，零 CDN。 |
| [`docs/store-icon-512.png`](docs/store-icon-512.png) | Rokid AIUI 商店自定义图标（512x512 RGB PNG）。 |

## 静态导出与可选伴生脚本

### 静态空间导出

`scripts/export_static_studio.sh` 会从 `docs/` 生成自包含本地 `dist-static/` 静态发布包（零断链校验，不修改 `docs/` 源文件）：

```bash
bash scripts/export_static_studio.sh
```

### 可选伴生参考后端部署（默认禁用，纯端侧上架无需部署）

`scripts/deploy_cloudrun_skill.sh` 仅用于开发者主动选择运行可选云端参考后端时的 dry-run 模板，默认不会调用云端服务。

## 目录结构

- `aiui_studio/`：已审核上线的 Rokid AIUI 1.3.0 **纯端侧离线工程**（`app.json`、`app.js`、`AGENTS.md`、`pages/index/index.ink`、`utils/engine.js`，版本 `1.0.9`）。
- `src/`：可选本地 FastAPI 参考后端、双语意图路由、FX/过敏原/小票审计引擎、4 行单绿 HUD 格式化器与本地内存态 Agora v2 参考状态机。
- `web/`：本地 `#40ff5e` 单绿波导 HUD 交互模拟器与实时行宽/规则耗时遥测面板。
- `tests/`：Python 自动化回归与语音意图套件（`94/94 PASS`，全离线）。
- `scripts/`：AIUI 端侧与镜腿防抖回归脚本（`verify_aiui_v103.mjs`，`39/39 PASS`）、30 项边界与安全对抗脚本（`wave9r_blind_adversarial.py`，`30/30 PASS`）与静态导出脚本。
- `docs/`：GitHub Pages 静态展示页、8 场景交互沙盘、配音视频、HUD 截图与商店图标。
- `.env.example`：空白凭据占位模板；`.gitignore` 排除 `.env`、`dist-static/`、`archive/`、虚拟环境与缓存文件。
