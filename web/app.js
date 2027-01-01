(function () {
  "use strict";

  const PRESETS = {
    menu_zh: {
      utterance: "帮我翻译这个菜单多少钱，我有花生过敏",
      ocr_text: "Pad Thai with crushed peanut & shrimp ฿280",
      split_count: 1,
      dietary_profile: "peanut,shellfish",
    },
    menu_en: {
      utterance: "How much is this menu item in CNY and any shellfish?",
      ocr_text: "Grilled Shrimp Tempura ¥1800",
      split_count: 1,
      dietary_profile: "shellfish",
    },
    receipt_aa: {
      utterance: "帮我算一下这张小票3个人AA每人多少钱",
      ocr_text: "Ramen 12.50\nGyoza 6.50\nTax 1.50\nTip 3.50\nTotal $24.00",
      split_count: 3,
      dietary_profile: "",
    },
    sign_nav: {
      utterance: "这个机场路牌写的是去哪里怎么走？",
      ocr_text: "Terminal 2 Departures -> Boarding Gate B12",
      split_count: 1,
      dietary_profile: "",
    },
    tech_err: {
      utterance: "诊断仪报错 P0300 怎么处理？",
      ocr_text: "OBD-II Scanner Fault Code: P0300",
      split_count: 1,
      dietary_profile: "",
    },
    agora_barge: {
      utterance: "打断播报，停一下",
      ocr_text: "",
      split_count: 1,
      dietary_profile: "",
    },
    adv_fullwidth: {
      utterance: "帮我翻译这个菜单多少钱",
      ocr_text: "豚骨拉面 ￥１８００",
      split_count: 1,
      dietary_profile: "gluten,pork",
      pov: "tokyo",
    },
    adv_discount: {
      utterance: "帮我算一下这张小票2个人AA每人多少钱",
      ocr_text: "Ramen $12.00\nGyoza $8.00\nDiscount -$5.00\nTotal $15.00",
      split_count: 2,
      dietary_profile: "",
      pov: "tokyo",
    },
    adv_bidi: {
      utterance: "这道菜含不含花生？",
      ocr_text: "Pad Thai \u202e\u001b[31mPEANUT\u001b[0m\u2066 $18.00",
      split_count: 1,
      dietary_profile: "peanut",
      pov: "pharmacy",
    },
    adv_staff: {
      utterance: "登机口怎么走",
      ocr_text: "Gate B12 -> STAFF ONLY / DO NOT ENTER",
      split_count: 1,
      dietary_profile: "",
      pov: "airport",
    },
  };

  const els = {
    form: document.getElementById("skill-form"),
    utterance: document.getElementById("utterance"),
    ocr: document.getElementById("ocr-text"),
    split: document.getElementById("split-count"),
    dietary: document.getElementById("dietary-profile"),
    hudLines: document.getElementById("hud-lines"),
    hudIntent: document.getElementById("hud-intent-tag"),
    hudTtsLabel: document.getElementById("hud-tts-label"),
    hudAgoraState: document.getElementById("hud-agora-state"),
    modePill: document.getElementById("mode-pill"),
    ttsText: document.getElementById("tts-text"),
    mLines: document.getElementById("m-lines"),
    mWidth: document.getElementById("m-width"),
    mTts: document.getElementById("m-tts"),
    mLatency: document.getElementById("m-latency"),
    budgetBadge: document.getElementById("budget-badge"),
    confBadge: document.getElementById("confidence-badge"),
    p95Pill: document.getElementById("p95-pill"),
    rawJson: document.getElementById("raw-json"),
    bargeBtn: document.getElementById("barge-in-btn"),
  };

  const MAX_LATENCY_SAMPLES = 200;
  const REQUEST_TIMEOUT_MS = 4000;
  const latencies = [];
  let activeSkillController = null;
  let activeBargeController = null;
  let skillRequestSeq = 0;
  let bargeRequestSeq = 0;

  function renderHudLines(lines) {
    els.hudLines.replaceChildren();
    lines.slice(0, 4).forEach((line) => {
      const div = document.createElement("div");
      div.className = "hud-line";
      div.textContent = String(line);
      els.hudLines.appendChild(div);
    });
  }

  function renderOfflineError(title, detail, rawPayload) {
    els.hudIntent.textContent = "OFFLINE_FALLBACK";
    renderHudLines([`[WARN] ${title}`, detail, "请检查本地后端或网络后重试"]);
    els.ttsText.textContent = `${title}: ${detail}`;
    els.hudTtsLabel.textContent = "TTS: 0.0s";
    els.mLines.textContent = "3 / 4";
    els.mWidth.textContent = "-- / 36u";
    els.mTts.textContent = "-- / 12s";
    els.mLatency.textContent = "-- ms";
    els.budgetBadge.textContent = "DEGRADED";
    els.confBadge.textContent = "Conf: --";
    if (els.modePill) els.modePill.textContent = "OFFLINE / ERROR";
    els.rawJson.textContent = JSON.stringify(rawPayload, null, 2);
  }

  function isValidSkillResponse(data) {
    return Boolean(
      data &&
      typeof data === "object" &&
      data.hud &&
      typeof data.hud === "object" &&
      Array.isArray(data.hud.lines) &&
      data.hud.metrics &&
      typeof data.hud.metrics === "object"
    );
  }

  function renderResult(data) {
    if (!isValidSkillResponse(data)) {
      renderOfflineError(
        "响应格式异常",
        "API 返回空数据或缺少 HUD 字段",
        { error: "malformed_api_response", payload: data ?? null }
      );
      return;
    }
    const hud = data.hud;
    const metrics = hud.metrics;
    els.hudIntent.textContent = String(data.intent || "UNKNOWN").toUpperCase();
    renderHudLines(hud.lines);

    els.ttsText.textContent = String(hud.tts_summary || "");
    const ttsSec = Number.isFinite(Number(metrics.estimated_tts_seconds))
      ? Number(metrics.estimated_tts_seconds)
      : 0;
    const lineCount = Number.isFinite(Number(metrics.line_count))
      ? Number(metrics.line_count)
      : hud.lines.length;
    const maxUnits = Number.isFinite(Number(metrics.max_display_units))
      ? Number(metrics.max_display_units)
      : 0;
    const latencyMs = Number.isFinite(Number(data.latency_ms))
      ? Number(data.latency_ms)
      : 0;

    els.hudTtsLabel.textContent = `TTS: ${ttsSec}s`;
    els.mLines.textContent = `${lineCount} / 4`;
    els.mWidth.textContent = `${maxUnits} / 36u`;
    els.mTts.textContent = `${ttsSec}s / 12s`;
    els.mLatency.textContent = `${latencyMs} ms`;

    els.budgetBadge.textContent = metrics.within_hud_budget ? "WITHIN BUDGET" : "OVER BUDGET";
    els.confBadge.textContent = `Conf: ${data.confidence ?? "--"}`;
    if (els.modePill) {
      els.modePill.textContent = data.mode === "vlm_hybrid" ? "VLM HYBRID" : "OFFLINE MOCK";
    }

    if (data.details && typeof data.details.status === "string") {
      els.hudAgoraState.textContent = `Agora: ${data.details.status}`;
    } else {
      els.hudAgoraState.textContent = "Agora: listening";
    }

    latencies.push(latencyMs || 1);
    if (latencies.length > MAX_LATENCY_SAMPLES) {
      latencies.shift();
    }
    const sorted = [...latencies].sort((a, b) => a - b);
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    els.p95Pill.textContent = `p95: ${p95.toFixed(1)} ms`;
    els.rawJson.textContent = JSON.stringify(data, null, 2);
  }

  function fetchWithTimeout(url, options, controller) {
    let timerId = null;
    if (typeof setTimeout === "function") {
      timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    }
    return fetch(url, { ...options, signal: controller.signal }).finally(() => {
      if (timerId !== null && typeof clearTimeout === "function") {
        clearTimeout(timerId);
      }
    });
  }

  async function runSkill() {
    const utterance = els.utterance.value.trim();
    if (!utterance) {
      renderOfflineError(
        "输入为空",
        "请输入语音指令或选择预设场景",
        { error: "empty_utterance" }
      );
      return;
    }

    const parsedSplit = Number.parseInt(els.split.value || "1", 10);
    const splitCount = Number.isFinite(parsedSplit)
      ? Math.min(50, Math.max(1, parsedSplit))
      : 1;

    const dietaryList = els.dietary.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      utterance,
      ocr_text: els.ocr.value.trim() || null,
      split_count: splitCount,
      dietary_profile: dietaryList,
    };

    if (activeSkillController) {
      activeSkillController.abort();
    }
    const controller = typeof AbortController !== "undefined"
      ? new AbortController()
      : { signal: undefined, abort() {} };
    activeSkillController = controller;
    const reqId = ++skillRequestSeq;

    try {
      const resp = await fetchWithTimeout(
        "/api/aiui/skill",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        controller
      );
      if (reqId !== skillRequestSeq) return;
      if (!resp.ok) {
        renderOfflineError(
          `服务返回 HTTP ${resp.status}`,
          "当前 HUD 已清空，避免展示过期结果",
          { error: `HTTP ${resp.status}` }
        );
        return;
      }
      let data;
      try {
        data = await resp.json();
      } catch (parseErr) {
        renderOfflineError(
          "响应 JSON 解析失败",
          "后端返回非 JSON 内容",
          { error: String(parseErr) }
        );
        return;
      }
      if (reqId !== skillRequestSeq) return;
      renderResult(data);
    } catch (err) {
      if (reqId !== skillRequestSeq) return;
      if (err && err.name === "AbortError") {
        renderOfflineError(
          "请求超时",
          "端云连接超时，已切换到安全降级状态",
          { error: "request_timeout" }
        );
        return;
      }
      renderOfflineError(
        "网络连接中断",
        "无法连接本地 Skill 服务，已清空旧帧",
        { error: String(err) }
      );
    } finally {
      if (activeSkillController === controller) {
        activeSkillController = null;
      }
    }
  }

  async function triggerBargeIn() {
    // Cancel any slower in-flight skill request so stale HUD/Agora state cannot overwrite barge-in
    skillRequestSeq += 1;
    if (activeSkillController) {
      activeSkillController.abort();
      activeSkillController = null;
    }
    if (activeBargeController) {
      activeBargeController.abort();
    }
    const controller = typeof AbortController !== "undefined"
      ? new AbortController()
      : { signal: undefined, abort() {} };
    activeBargeController = controller;
    const bargeReqId = ++bargeRequestSeq;

    try {
      const resp = await fetchWithTimeout(
        "/api/agora/session",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            agent_id: "gm-demo-session-01",
            channel_name: "rokid-glasses-ch1",
            action: "barge_in",
            played_ms: 580,
            scheduled_ms: 4200,
            user_utterance: "barge-in interrupt",
          }),
        },
        controller
      );
      if (bargeReqId !== bargeRequestSeq) return;
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (bargeReqId !== bargeRequestSeq) return;
      const status = data && data.data && typeof data.data.status === "string"
        ? data.data.status
        : null;
      if (!status) {
        throw new Error("malformed_agora_response");
      }
      els.hudAgoraState.textContent = `Agora: ${status}`;
      els.rawJson.textContent = JSON.stringify(data, null, 2);
    } catch (err) {
      if (bargeReqId !== bargeRequestSeq) return;
      els.hudAgoraState.textContent = "Agora: offline";
      els.rawJson.textContent = JSON.stringify({ error: String(err) }, null, 2);
    } finally {
      if (activeBargeController === controller) {
        activeBargeController = null;
      }
    }
  }

  function setPovBackdrop(mode) {
    const frame = document.getElementById("glasses-frame");
    if (frame && frame.classList && typeof frame.classList.remove === "function") {
      frame.classList.remove("pov-dark", "pov-tokyo", "pov-airport", "pov-pharmacy");
      frame.classList.add(`pov-${mode}`);
    }
    if (typeof document.querySelectorAll === "function") {
      const povBtns = Array.from(document.querySelectorAll(".pov-btn"));
      povBtns.forEach((b) => {
        const active = b.dataset && b.dataset.pov === mode;
        b.setAttribute("aria-pressed", active ? "true" : "false");
        if (b.classList && typeof b.classList.toggle === "function") {
          b.classList.toggle("active", active);
        }
      });
    }
  }

  if (typeof document.querySelectorAll === "function") {
    const povBtns = Array.from(document.querySelectorAll(".pov-btn"));
    povBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset && btn.dataset.pov) setPovBackdrop(btn.dataset.pov);
      });
    });
  }

  const glareSlider = document.getElementById("glare-slider");
  const glareVal = document.getElementById("glare-val");
  const glareLayer = document.getElementById("pov-glare");
  if (glareSlider && typeof glareSlider.addEventListener === "function") {
    glareSlider.addEventListener("input", () => {
      const pct = Math.min(100, Math.max(0, Number.parseInt(glareSlider.value || "0", 10) || 0));
      if (glareVal) glareVal.textContent = `${pct}%`;
      if (glareLayer && glareLayer.style) glareLayer.style.opacity = String((pct / 100) * 0.72);
    });
  }

  const presetButtons = Array.from(document.querySelectorAll(".preset-btn"));
  presetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      presetButtons.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      els.utterance.value = p.utterance;
      els.ocr.value = p.ocr_text;
      els.split.value = String(p.split_count);
      els.dietary.value = p.dietary_profile;
      if (p.pov) setPovBackdrop(p.pov);
      runSkill();
    });
  });

  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    runSkill();
  });

  els.bargeBtn.addEventListener("click", triggerBargeIn);

  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("pagehide", () => {
      if (activeSkillController) activeSkillController.abort();
      if (activeBargeController) activeBargeController.abort();
    });
  }

  // Run initial scenario on load
  runSkill();
})();
