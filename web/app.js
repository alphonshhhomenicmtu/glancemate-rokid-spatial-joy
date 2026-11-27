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
      utterance: "仪表盘报错 P0300 怎么处理？",
      ocr_text: "OBD-II Fault Code: P0300",
      split_count: 1,
      dietary_profile: "",
    },
    agora_barge: {
      utterance: "打断播报，停一下",
      ocr_text: "",
      split_count: 1,
      dietary_profile: "",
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

  const latencies = [];

  function renderResult(data) {
    const hud = data.hud;
    els.hudIntent.textContent = String(data.intent || "").toUpperCase();
    els.hudLines.innerHTML = "";
    (hud.lines || []).forEach((line) => {
      const div = document.createElement("div");
      div.className = "hud-line";
      div.textContent = line;
      els.hudLines.appendChild(div);
    });

    els.ttsText.textContent = hud.tts_summary;
    els.hudTtsLabel.textContent = `TTS: ${hud.metrics.estimated_tts_seconds}s`;
    els.mLines.textContent = `${hud.metrics.line_count} / 4`;
    els.mWidth.textContent = `${hud.metrics.max_display_units} / 36u`;
    els.mTts.textContent = `${hud.metrics.estimated_tts_seconds}s / 12s`;
    els.mLatency.textContent = `${data.latency_ms} ms`;

    els.budgetBadge.textContent = hud.metrics.within_hud_budget ? "WITHIN BUDGET" : "OVER BUDGET";
    els.confBadge.textContent = `Conf: ${data.confidence}`;

    if (data.details && data.details.status) {
      els.hudAgoraState.textContent = `Agora: ${data.details.status}`;
    } else {
      els.hudAgoraState.textContent = "Agora: listening";
    }

    latencies.push(Number(data.latency_ms) || 1);
    const sorted = [...latencies].sort((a, b) => a - b);
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    els.p95Pill.textContent = `p95: ${p95.toFixed(1)} ms`;
    els.rawJson.textContent = JSON.stringify(data, null, 2);
  }

  async function runSkill() {
    const dietaryList = els.dietary.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      utterance: els.utterance.value.trim(),
      ocr_text: els.ocr.value.trim() || null,
      split_count: parseInt(els.split.value || "1", 10),
      dietary_profile: dietaryList,
    };

    try {
      const resp = await fetch("/api/aiui/skill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      renderResult(data);
    } catch (err) {
      els.rawJson.textContent = JSON.stringify({ error: String(err) }, null, 2);
    }
  }

  async function triggerBargeIn() {
    try {
      const resp = await fetch("/api/agora/session", {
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
      });
      const data = await resp.json();
      els.hudAgoraState.textContent = `Agora: ${data.data.status}`;
      els.rawJson.textContent = JSON.stringify(data, null, 2);
    } catch (err) {
      els.rawJson.textContent = JSON.stringify({ error: String(err) }, null, 2);
    }
  }

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      els.utterance.value = p.utterance;
      els.ocr.value = p.ocr_text;
      els.split.value = String(p.split_count);
      els.dietary.value = p.dietary_profile;
      runSkill();
    });
  });

  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    runSkill();
  });

  els.bargeBtn.addEventListener("click", triggerBargeIn);

  // Run initial scenario on load
  runSkill();
})();
