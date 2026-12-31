<script def>
{
  "navigationBarTitleText": "镜译通",
  "description": "镜译通纯端侧AR HUD主页面：当用户说打开镜译通、镜译通、翻译菜单、菜单汇率、查过敏原、小票AA算账、路牌指引、T2登机口怎么走、P0300故障码或打断播报时立即打开本页面。所有入参均可选，无参数直接展示默认HUD。",
  "schema": {
    "data": {
      "type": "object",
      "properties": {
        "mode": {
          "type": "string",
          "enum": ["menu", "receipt", "sign", "tech"],
          "description": "可选场景模式：menu(菜单翻译汇率与过敏原)、receipt(小票AA算账)、sign(机场地铁与路牌指引)、tech(OBD/硬件故障排查)。"
        },
        "utterance": {
          "type": "string",
          "description": "可选用户语音原文，如打开镜译通、翻译菜单、3人AA算账、T2登机口怎么走、P0300报错或打断播报。"
        },
        "ocrText": {
          "type": "string",
          "description": "可选眼镜识别到的菜单、小票、路牌或仪表盘错误码文本。"
        },
        "splitCount": {
          "type": "integer",
          "description": "可选小票AA人数。"
        }
      }
    }
  }
}
</script>

<script setup>
import {
  MODE_DEFINITIONS,
  classifyIntent,
  createBargeInState,
  applyBargeInAction,
  evaluatePreset,
  evaluateQuery,
} from '../../utils/engine.js';

const FOCUS_INDEX_SAMPLE = 4;
const FOCUS_INDEX_BARGE = 5;
const FOCUS_COUNT = 6; // 0..3: 4 modes, 4: 切换样本, 5: 暂停/恢复播报

// Real Rokid Glasses capacitive temple touchpad burst-coalescing & bounce guards:
// A single physical swipe along the capacitive temple strip can emit multiple
// rapid ArrowDown/ArrowUp events (~30-250ms apart) plus finger-lift rebound.
// Leading-edge acceptance with continuous-stream idle-gap suppression ensures
// strictly 1 option step per physical swipe with zero unintended skips.
const SWIPE_IDLE_GAP_MS = 300;
const SWIPE_MIN_STEP_MS = 360;
const SWIPE_REVERSE_COOLDOWN_MS = 220;
const ENTER_COOLDOWN_MS = 220;
const POST_ENTER_NAV_GUARD_MS = 200;
const LAUNCH_ENTER_TAIL_MS = 450;

function normalizeFocusIndex(index) {
  const parsed = Number.parseInt(String(index), 10);
  if (!Number.isFinite(parsed)) return 0;
  return ((parsed % FOCUS_COUNT) + FOCUS_COUNT) % FOCUS_COUNT;
}

function getFocusTargetName(focusIndex, paused) {
  const norm = normalizeFocusIndex(focusIndex);
  if (norm >= 0 && norm < MODE_DEFINITIONS.length) {
    return MODE_DEFINITIONS[norm].shortLabel;
  }
  if (norm === FOCUS_INDEX_SAMPLE) return '切换样本';
  return paused ? '恢复播报' : '暂停播报';
}

function buildFocusHint(focusIndex, paused) {
  const norm = normalizeFocusIndex(focusIndex);
  const target = getFocusTargetName(norm, paused);
  return `焦点 ${norm + 1}/${FOCUS_COUNT} ${target} · 单击确认 · 返回退出`;
}

function buildTabs(activeIndex, focusIndex) {
  return MODE_DEFINITIONS.map((def) => {
    const isActive = def.index === activeIndex;
    const isFocused = def.index === focusIndex;
    let cls = 'mode-tab';
    let textCls = 'mode-tab-text';
    if (isActive) {
      cls += ' mode-tab-active';
      textCls += ' mode-tab-text-active';
    }
    if (isFocused) {
      cls += ' mode-tab-focused';
      textCls += ' mode-tab-text-focused';
    }
    return {
      id: def.id,
      index: def.index,
      label: isFocused ? `▶ ${def.shortLabel}` : def.shortLabel,
      active: isActive,
      focused: isFocused,
      cls,
      textCls,
    };
  });
}

function buildControlsState(modeIndex, sampleIndex, sampleCount, paused, focusIndex) {
  const normFocus = normalizeFocusIndex(focusIndex);
  const sampleFocused = normFocus === FOCUS_INDEX_SAMPLE;
  const bargeFocused = normFocus === FOCUS_INDEX_BARGE;
  const sampleBase = `切换样本 (${sampleIndex + 1}/${sampleCount})`;
  const bargeBase = paused ? '恢复播报' : '暂停播报';

  return {
    focusIndex: normFocus,
    hintText: buildFocusHint(normFocus, paused),
    tabs: buildTabs(modeIndex, normFocus),
    sampleBtnLabel: sampleFocused ? `▶ ${sampleBase}` : sampleBase,
    sampleBtnCls: sampleFocused ? 'ctrl-btn ctrl-btn-focused' : 'ctrl-btn',
    sampleBtnTextCls: sampleFocused ? 'ctrl-btn-text ctrl-btn-text-focused' : 'ctrl-btn-text',
    bargeBtnLabel: bargeFocused ? `▶ ${bargeBase}` : bargeBase,
    bargeBtnCls: bargeFocused
      ? 'ctrl-btn ctrl-btn-focused'
      : paused
        ? 'ctrl-btn ctrl-btn-active'
        : 'ctrl-btn',
    bargeBtnTextCls: bargeFocused
      ? 'ctrl-btn-text ctrl-btn-text-focused'
      : paused
        ? 'ctrl-btn-text ctrl-btn-text-active'
        : 'ctrl-btn-text',
  };
}

function buildHudLineItems(lines, severity) {
  return (lines || []).slice(0, 4).map((text, idx) => {
    let textCls = 'hud-line-body';
    if (idx === 0) {
      textCls = 'hud-line-primary';
    } else if (
      text.indexOf('[WARN]') === 0 ||
      text.indexOf('[ERR]') === 0 ||
      text.indexOf('[PAUSED]') === 0
    ) {
      textCls = 'hud-line-alert';
    } else if (idx === 3) {
      textCls = 'hud-line-meta';
    }
    if (severity === 'paused' && idx === 0) {
      textCls = 'hud-line-alert';
    }
    return {
      id: `line-${idx}`,
      text,
      textCls,
    };
  });
}

function resolvePanelClass(severity) {
  if (severity === 'error' || severity === 'warn' || severity === 'paused') {
    return 'hud-panel hud-panel-alert';
  }
  return 'hud-panel';
}

function buildViewState(
  result,
  modeIndex,
  sampleIndex,
  sampleCount,
  sampleLabel,
  bargeIn,
  focusIndex = modeIndex,
) {
  const paused = Boolean(bargeIn && bargeIn.paused);
  const metrics = (result && result.hud && result.hud.metrics) || {
    lineCount: 0,
    maxDisplayUnits: 0,
  };
  const controls = buildControlsState(modeIndex, sampleIndex, sampleCount, paused, focusIndex);

  return {
    modeIndex,
    sampleIndex,
    sampleCount,
    sampleLabel,
    modeCode: result.modeCode || '01/04 MENU',
    sampleCounter: `${sampleIndex + 1}/${sampleCount}`,
    badge: result.badge || '[OK]',
    severity: result.severity || 'ok',
    paused,
    statusLabel: paused ? 'PAUSED' : 'LIVE',
    statusDotCls: paused ? 'status-dot status-dot-paused' : 'status-dot status-dot-live',
    panelCls: resolvePanelClass(result.severity),
    ...controls,
    hudLines: buildHudLineItems(result.hud ? result.hud.lines : [], result.severity),
    footerMeta: `${metrics.lineCount}L/${metrics.maxDisplayUnits}U | ${sampleLabel}`,
  };
}

const INITIAL_BARGE_IN = createBargeInState();
const INITIAL_RESULT = evaluatePreset(0, 0, INITIAL_BARGE_IN);
const INITIAL_VIEW = buildViewState(
  INITIAL_RESULT,
  0,
  INITIAL_RESULT.sampleIndex,
  INITIAL_RESULT.sampleCount,
  INITIAL_RESULT.sampleLabel,
  INITIAL_BARGE_IN,
  0,
);

export default {
  data: {
    ...INITIAL_VIEW,
    ready: false,
  },

  _bargeIn: createBargeInState(),
  _customQuery: null,
  _lastEnterAt: 0,
  _lastNavEventAt: 0,
  _lastNavStepAt: 0,
  _lastNavDir: 0,
  _shownAt: 0,
  _enterDownSeen: false,

  onLoad(query) {
    this._bargeIn = createBargeInState();
    this._customQuery = null;
    this._lastEnterAt = 0;
    this._lastNavEventAt = 0;
    this._lastNavStepAt = 0;
    this._lastNavDir = 0;
    this._shownAt = Date.now();
    this._enterDownSeen = false;

    let rawInput = {};
    if (typeof query === 'string' && query.trim()) {
      rawInput = { utterance: query.trim() };
    } else if (query && typeof query === 'object') {
      rawInput = query.data && typeof query.data === 'object' ? { ...query, ...query.data } : query;
    }
    const input = rawInput;
    const rawUtterance =
      input.utterance ||
      input.text ||
      input.query ||
      input.prompt ||
      input.keyword ||
      input.input ||
      input.content ||
      '';
    let utterance = typeof rawUtterance === 'string' ? rawUtterance.trim() : '';
    const ocrText =
      typeof input.ocrText === 'string'
        ? input.ocrText.trim()
        : typeof input.ocr_text === 'string'
          ? input.ocr_text.trim()
          : '';
    const rawSplit = input.splitCount != null ? Number.parseInt(String(input.splitCount), 10) : null;
    const splitCount = Number.isFinite(rawSplit) && rawSplit > 0 ? rawSplit : null;

    let result;
    let modeIndex = 0;
    let sampleIndex = 0;
    let sampleCount = MODE_DEFINITIONS[0].samples.length;
    let sampleLabel = MODE_DEFINITIONS[0].samples[0].label;

    // Consume transport commands once. Re-rendering must never replay a pause.
    const action = classifyIntent(utterance);
    if (action === 'barge_in_pause' || action === 'barge_in_resume') {
      if (action === 'barge_in_pause') {
        this._bargeIn = applyBargeInAction(this._bargeIn, 'barge_in');
      }
      utterance = '';
    }
    if (utterance || ocrText) {
      this._customQuery = {
        mode: typeof input.mode === 'string' ? input.mode.toLowerCase() : null,
        utterance,
        ocrText,
        splitCount,
      };
      result = evaluateQuery({
        ...this._customQuery,
        bargeIn: this._bargeIn,
      });
      this._bargeIn = result.bargeIn || this._bargeIn;
      modeIndex = result.modeIndex || 0;
      sampleCount = 1;
      sampleLabel = '实时端侧解析';
    } else {
      if (typeof input.mode === 'string') {
        const found = MODE_DEFINITIONS.find((m) => m.id === input.mode.toLowerCase());
        if (found) modeIndex = found.index;
      }
      result = evaluatePreset(modeIndex, 0, this._bargeIn);
      sampleIndex = result.sampleIndex;
      sampleCount = result.sampleCount;
      sampleLabel = result.sampleLabel;
    }

    const patch = buildViewState(
      result,
      modeIndex,
      sampleIndex,
      sampleCount,
      sampleLabel,
      this._bargeIn,
      modeIndex,
    );
    this.setData(patch);
    console.log(
      `[GlanceMate] Page onLoad: mode=${result.mode} focus=${modeIndex} lines=${result.hud.metrics.lineCount} latency=${result.latencyMs}ms`,
    );
  },

  onShow() {
    this._shownAt = Date.now();
    this._enterDownSeen = false;
    this._resetNavGate();
    console.log('[GlanceMate] Page onShow');
  },

  onReady() {
    this.setData({ ready: true });
    console.log('[GlanceMate] Page onReady: first frame presented');
  },

  onHide() {
    this._enterDownSeen = false;
    this._resetNavGate();
    console.log('[GlanceMate] Page onHide');
  },

  onUnload() {
    this._customQuery = null;
    this._enterDownSeen = false;
    this._lastEnterAt = 0;
    this._shownAt = 0;
    this._resetNavGate();
    console.log('[GlanceMate] Page onUnload');
  },

  renderCurrent(modeIndex, sampleIndex, focusIndex) {
    let result;
    let nextSampleIndex = sampleIndex;
    let sampleCount;
    let sampleLabel;

    if (this._customQuery) {
      result = evaluateQuery({
        ...this._customQuery,
        bargeIn: this._bargeIn,
      });
      nextSampleIndex = 0;
      sampleCount = 1;
      sampleLabel = '实时端侧解析';
    } else {
      result = evaluatePreset(modeIndex, sampleIndex, this._bargeIn);
      nextSampleIndex = result.sampleIndex;
      sampleCount = result.sampleCount;
      sampleLabel = result.sampleLabel;
    }

    const targetFocus =
      focusIndex != null
        ? normalizeFocusIndex(focusIndex)
        : normalizeFocusIndex(this.data.focusIndex);

    const patch = buildViewState(
      result,
      result.modeIndex,
      nextSampleIndex,
      sampleCount,
      sampleLabel,
      this._bargeIn,
      targetFocus,
    );
    this.setData(patch);
    console.log(
      `[GlanceMate] HUD update: mode=${result.mode} sample=${nextSampleIndex + 1}/${sampleCount} focus=${targetFocus} paused=${this._bargeIn.paused}`,
    );
  },

  setFocus(nextIndex) {
    const normFocus = normalizeFocusIndex(nextIndex);
    const controls = buildControlsState(
      this.data.modeIndex || 0,
      this.data.sampleIndex || 0,
      this.data.sampleCount || 1,
      Boolean(this.data.paused),
      normFocus,
    );
    this.setData(controls);
    console.log(`[GlanceMate] Focus update: index=${normFocus}`);
  },

  focusNext() {
    this.setFocus((this.data.focusIndex || 0) + 1);
  },

  focusPrev() {
    this.setFocus((this.data.focusIndex || 0) - 1);
  },

  activateFocused() {
    this._resetNavGate();
    const focusIdx = normalizeFocusIndex(this.data.focusIndex);
    console.log(`[GlanceMate] Activate focused: index=${focusIdx}`);
    if (focusIdx >= 0 && focusIdx < MODE_DEFINITIONS.length) {
      this.switchToMode(focusIdx);
      return;
    }
    if (focusIdx === FOCUS_INDEX_SAMPLE) {
      this.nextSample();
      return;
    }
    if (focusIdx === FOCUS_INDEX_BARGE) {
      this.toggleBargeIn();
    }
  },

  switchToMode(nextIndex) {
    const count = MODE_DEFINITIONS.length;
    const normalized = ((nextIndex % count) + count) % count;
    this._customQuery = null;
    if (this._bargeIn && this._bargeIn.paused) {
      this._bargeIn = applyBargeInAction(this._bargeIn, 'resume');
    }
    this.renderCurrent(normalized, 0, normalized);
  },

  selectMode(event) {
    const rawIdx =
      event && event.currentTarget && event.currentTarget.dataset
        ? event.currentTarget.dataset.index
        : event && event.target && event.target.dataset
          ? event.target.dataset.index
          : 0;
    const parsed = Number.parseInt(String(rawIdx), 10);
    this.switchToMode(Number.isFinite(parsed) ? parsed : 0);
  },

  prevMode() {
    this.switchToMode((this.data.modeIndex || 0) - 1);
  },

  nextMode() {
    this.switchToMode((this.data.modeIndex || 0) + 1);
  },

  nextSample() {
    const hadCustomQuery = Boolean(this._customQuery);
    this._customQuery = null;
    if (this._bargeIn && this._bargeIn.paused) {
      this._bargeIn = applyBargeInAction(this._bargeIn, 'resume');
    }
    const modeCount = MODE_DEFINITIONS.length;
    const rawMode = Number.parseInt(String(this.data.modeIndex || 0), 10);
    const modeIdx = Number.isFinite(rawMode)
      ? ((rawMode % modeCount) + modeCount) % modeCount
      : 0;
    const samples = MODE_DEFINITIONS[modeIdx].samples;
    const nextIdx = hadCustomQuery
      ? 0
      : (((this.data.sampleIndex || 0) + 1) % samples.length + samples.length) % samples.length;
    this.renderCurrent(modeIdx, nextIdx, FOCUS_INDEX_SAMPLE);
  },

  toggleBargeIn() {
    this._bargeIn = applyBargeInAction(this._bargeIn, 'toggle');
    this.renderCurrent(
      this.data.modeIndex || 0,
      this.data.sampleIndex || 0,
      FOCUS_INDEX_BARGE,
    );
  },

  resumeBargeIn() {
    this._bargeIn = applyBargeInAction(this._bargeIn, 'resume');
    this.renderCurrent(
      this.data.modeIndex || 0,
      this.data.sampleIndex || 0,
      this.data.focusIndex,
    );
  },

  _resetNavGate() {
    this._lastNavEventAt = 0;
    this._lastNavStepAt = 0;
    this._lastNavDir = 0;
  },

  _consumeTempleNav(dir, event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    const now = Date.now();

    // Guard against backwards wall-clock jumps (e.g. NTP sync on glasses)
    if (this._lastNavEventAt > now || this._lastNavStepAt > now) {
      this._resetNavGate();
    }
    if (this._lastEnterAt > now) {
      this._lastEnterAt = 0;
    }

    if (event && event.repeat) {
      if (dir === this._lastNavDir) {
        this._lastNavEventAt = now;
      }
      console.log(`[GlanceMate] Swipe suppressed (repeat): dir=${dir}`);
      return false;
    }

    // Filter stray swipe tick caused by fingertip lift immediately after Enter tap
    if (this._lastEnterAt > 0 && now - this._lastEnterAt < POST_ENTER_NAV_GUARD_MS) {
      console.log(
        `[GlanceMate] Swipe suppressed (post-enter guard): dt=${now - this._lastEnterAt}ms`,
      );
      return false;
    }

    const gapSinceLastRaw = this._lastNavEventAt > 0 ? now - this._lastNavEventAt : Infinity;
    const gapSinceLastStep = this._lastNavStepAt > 0 ? now - this._lastNavStepAt : Infinity;

    if (this._lastNavDir === dir) {
      // Continuous same-direction burst from one physical finger swipe:
      // refresh raw timestamp so even a slow full-temple slide moves strictly 1 option.
      this._lastNavEventAt = now;
      if (gapSinceLastRaw < SWIPE_IDLE_GAP_MS || gapSinceLastStep < SWIPE_MIN_STEP_MS) {
        console.log(
          `[GlanceMate] Swipe suppressed (same-dir burst): dir=${dir} rawGap=${gapSinceLastRaw}ms stepGap=${gapSinceLastStep}ms`,
        );
        return false;
      }
    } else if (this._lastNavDir !== 0) {
      // Opposite direction: suppress capacitive finger-lift rebound without extending burst window
      if (gapSinceLastRaw < SWIPE_REVERSE_COOLDOWN_MS) {
        console.log(
          `[GlanceMate] Swipe suppressed (reverse bounce): dir=${dir} rawGap=${gapSinceLastRaw}ms`,
        );
        return false;
      }
      this._lastNavEventAt = now;
    } else {
      this._lastNavEventAt = now;
    }

    this._lastNavDir = dir;
    this._lastNavStepAt = now;
    if (dir > 0) {
      this.focusNext();
    } else {
      this.focusPrev();
    }
    return true;
  },

  onKeyDown(event) {
    const code = event && event.code ? event.code : '';
    if (code === 'Enter') {
      this._enterDownSeen = true;
    }
    console.log('[GlanceMate] onKeyDown:', code);
  },

  onKeyUp(event) {
    const code = event && event.code ? event.code : '';
    console.log('[GlanceMate] onKeyUp:', code);

    if (code === 'ArrowDown' || code === 'ArrowRight') {
      this._consumeTempleNav(1, event);
      return;
    }

    if (code === 'ArrowUp' || code === 'ArrowLeft') {
      this._consumeTempleNav(-1, event);
      return;
    }

    if (code === 'Enter') {
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      if (event && event.repeat) {
        console.log('[GlanceMate] Enter suppressed (repeat)');
        return;
      }
      const now = Date.now();
      if (this._shownAt > now) {
        this._shownAt = now;
      }
      if (this._lastEnterAt > now) {
        this._lastEnterAt = 0;
      }
      // Ignore stray Enter keyup tail from the host launcher tap that opened this page
      if (!this._enterDownSeen && this._shownAt > 0 && now - this._shownAt < LAUNCH_ENTER_TAIL_MS) {
        console.log(`[GlanceMate] Enter suppressed (launch tail): dt=${now - this._shownAt}ms`);
        return;
      }
      this._enterDownSeen = false;
      if (now - this._lastEnterAt >= ENTER_COOLDOWN_MS) {
        this._lastEnterAt = now;
        this.activateFocused();
      }
      return;
    }

    if (code === 'Backspace') {
      if (event && event.repeat) {
        if (typeof event.preventDefault === 'function') {
          event.preventDefault();
        }
        console.log('[GlanceMate] Backspace suppressed (repeat)');
        return;
      }
      if (this.data.paused) {
        if (event && typeof event.preventDefault === 'function') {
          event.preventDefault();
        }
        this.resumeBargeIn();
      }
    }
  },

  onVoiceWakeup(event) {
    // Both touch and voice wakeups interrupt playback without logging input.
    if (!this._bargeIn.paused) {
      this._bargeIn = applyBargeInAction(this._bargeIn, 'barge_in');
      this.renderCurrent(
        this.data.modeIndex || 0,
        this.data.sampleIndex || 0,
        this.data.focusIndex,
      );
    }
  },
};
</script>

<page>
  <view class="hud-page">
    <view class="top-bar">
      <view class="brand-group">
        <text class="brand-title">GLANCEMATE 镜译通</text>
        <text class="brand-tag">ON-DEVICE</text>
      </view>
      <view class="status-group">
        <view class="{{statusDotCls}}"></view>
        <text class="status-label">{{statusLabel}}</text>
      </view>
    </view>

    <view class="mode-strip">
      <view
        class="{{item.cls}}"
        ink:for="{{tabs}}"
        ink:key="id"
        data-index="{{item.index}}"
        bindtap="selectMode"
      >
        <text class="{{item.textCls}}">{{item.label}}</text>
      </view>
    </view>

    <view class="{{panelCls}}">
      <view class="panel-head">
        <text class="panel-code">{{modeCode}}</text>
        <text class="panel-badge">{{badge}} {{sampleCounter}}</text>
      </view>

      <view class="panel-divider"></view>

      <view class="hud-lines">
        <text
          class="{{item.textCls}}"
          ink:for="{{hudLines}}"
          ink:key="id"
        >{{item.text}}</text>
      </view>
    </view>

    <view class="controls-row">
      <view class="{{sampleBtnCls}}" bindtap="nextSample">
        <text class="{{sampleBtnTextCls}}">{{sampleBtnLabel}}</text>
      </view>
      <view class="{{bargeBtnCls}}" bindtap="toggleBargeIn">
        <text class="{{bargeBtnTextCls}}">{{bargeBtnLabel}}</text>
      </view>
    </view>

    <view class="footer-bar">
      <text class="footer-hint">{{hintText}}</text>
      <text class="footer-meta">{{footerMeta}}</text>
    </view>
  </view>
</page>

<style>
.hud-page {
  --gm-primary: #40ff5e;
  --gm-primary-72: rgba(64, 255, 94, 0.72);
  --gm-primary-48: rgba(64, 255, 94, 0.48);
  --gm-primary-24: rgba(64, 255, 94, 0.24);
  --gm-primary-12: rgba(64, 255, 94, 0.12);
  --gm-primary-06: rgba(64, 255, 94, 0.06);
  --gm-bg: #000000;

  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100vh;
  padding: 12px 16px;
  box-sizing: border-box;
  background-color: var(--gm-bg, #000000);
  color: var(--gm-primary-72, rgba(64, 255, 94, 0.72));
  gap: 8px;
  overflow: hidden;
}

.top-bar {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  height: 22px;
}

.brand-group {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.brand-title {
  font-family: sans-serif;
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  color: var(--gm-primary, #40ff5e);
}

.brand-tag {
  font-family: monospace;
  font-size: 10px;
  font-weight: 400;
  line-height: 14px;
  color: var(--gm-primary-48, rgba(64, 255, 94, 0.48));
  border: 1px solid rgba(64, 255, 94, 0.24);
  border-radius: 4px;
  padding: 1px 6px;
}

.status-group {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 4px;
  box-sizing: border-box;
}

.status-dot-live {
  background-color: #40ff5e;
  border: 1px solid #40ff5e;
}

.status-dot-paused {
  background-color: #000000;
  border: 1px solid #40ff5e;
}

.status-label {
  font-family: monospace;
  font-size: 11px;
  font-weight: 500;
  line-height: 14px;
  color: var(--gm-primary, #40ff5e);
}

.mode-strip {
  display: flex;
  flex-direction: row;
  width: 100%;
  gap: 8px;
}

.mode-tab {
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
  flex: 1 1 0;
  height: 30px;
  border: 1px solid rgba(64, 255, 94, 0.48);
  border-radius: 4px;
  background-color: #000000;
  box-sizing: border-box;
  padding: 0 4px;
}

.mode-tab:hover {
  border: 1px solid rgba(64, 255, 94, 0.48);
  background-color: #000000;
}

.mode-tab-active {
  border: 1px solid rgba(64, 255, 94, 0.72);
  border-bottom: 2px solid rgba(64, 255, 94, 0.72);
  background-color: #000000;
}

.mode-tab-active:hover {
  border: 1px solid rgba(64, 255, 94, 0.72);
  border-bottom: 2px solid rgba(64, 255, 94, 0.72);
  background-color: #000000;
}

.mode-tab-focused {
  border: 2px solid #40ff5e;
  background-color: rgba(64, 255, 94, 0.22);
}

.mode-tab-focused:hover {
  border: 2px solid #40ff5e;
  background-color: rgba(64, 255, 94, 0.22);
}

.mode-tab-text {
  font-family: sans-serif;
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  color: var(--gm-primary-48, rgba(64, 255, 94, 0.48));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mode-tab-text-active {
  color: var(--gm-primary-72, rgba(64, 255, 94, 0.72));
}

.mode-tab-text-focused {
  color: var(--gm-primary, #40ff5e);
}

.hud-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  flex: 1 1 0;
  padding: 10px 12px;
  box-sizing: border-box;
  border: 1px solid rgba(64, 255, 94, 0.48);
  border-radius: 6px;
  background-color: #000000;
  gap: 6px;
  overflow: hidden;
}

.hud-panel-alert {
  border-width: 1px;
  border-style: dashed;
  border-color: rgba(64, 255, 94, 0.72);
  background-color: rgba(64, 255, 94, 0.06);
}

.panel-head {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  height: 18px;
}

.panel-code {
  font-family: monospace;
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  color: var(--gm-primary-48, rgba(64, 255, 94, 0.48));
}

.panel-badge {
  font-family: monospace;
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  color: var(--gm-primary, #40ff5e);
}

.panel-divider {
  width: 100%;
  height: 1px;
  background-color: rgba(64, 255, 94, 0.24);
}

.hud-lines {
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 6px;
  padding-top: 2px;
}

.hud-line-primary {
  width: 100%;
  font-family: sans-serif;
  font-size: 16px;
  font-weight: 500;
  line-height: 22px;
  color: var(--gm-primary, #40ff5e);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hud-line-body {
  width: 100%;
  font-family: sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: var(--gm-primary-72, rgba(64, 255, 94, 0.72));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hud-line-alert {
  width: 100%;
  font-family: sans-serif;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  color: var(--gm-primary, #40ff5e);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hud-line-meta {
  width: 100%;
  font-family: monospace;
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  color: var(--gm-primary-48, rgba(64, 255, 94, 0.48));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.controls-row {
  display: flex;
  flex-direction: row;
  width: 100%;
  gap: 8px;
}

.ctrl-btn {
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
  flex: 1 1 0;
  height: 32px;
  border: 1px solid rgba(64, 255, 94, 0.48);
  border-radius: 4px;
  background-color: #000000;
  box-sizing: border-box;
  padding: 0 8px;
}

.ctrl-btn:hover {
  border: 1px solid rgba(64, 255, 94, 0.48);
  background-color: #000000;
}

.ctrl-btn:active {
  background-color: rgba(64, 255, 94, 0.22);
  border-color: #40ff5e;
}

.ctrl-btn-active {
  border-width: 1px;
  border-style: dashed;
  border-color: rgba(64, 255, 94, 0.72);
  background-color: rgba(64, 255, 94, 0.06);
}

.ctrl-btn-active:hover {
  border-width: 1px;
  border-style: dashed;
  border-color: rgba(64, 255, 94, 0.72);
  background-color: rgba(64, 255, 94, 0.06);
}

.ctrl-btn-focused {
  border-width: 2px;
  border-style: solid;
  border-color: #40ff5e;
  background-color: rgba(64, 255, 94, 0.22);
}

.ctrl-btn-focused:hover {
  border-width: 2px;
  border-style: solid;
  border-color: #40ff5e;
  background-color: rgba(64, 255, 94, 0.22);
}

.ctrl-btn-text {
  font-family: sans-serif;
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  color: var(--gm-primary-72, rgba(64, 255, 94, 0.72));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ctrl-btn-text-active {
  color: var(--gm-primary-72, rgba(64, 255, 94, 0.72));
}

.ctrl-btn-text-focused {
  color: var(--gm-primary, #40ff5e);
}

.footer-bar {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  height: 16px;
  gap: 8px;
}

.footer-hint {
  font-family: sans-serif;
  font-size: 10px;
  font-weight: 400;
  line-height: 14px;
  color: var(--gm-primary-72, rgba(64, 255, 94, 0.72));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.footer-meta {
  font-family: monospace;
  font-size: 10px;
  font-weight: 400;
  line-height: 14px;
  color: var(--gm-primary-48, rgba(64, 255, 94, 0.48));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
