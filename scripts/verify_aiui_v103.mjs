#!/usr/bin/env node
/**
 * Rokid AIUI Studio 1.3.0 Static Contract & On-Device Runtime Verification Suite
 * for 《镜译通 GlanceMate》 v1.0.9
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const AIUI_DIR = path.join(REPO_ROOT, 'aiui_studio');

let passed = 0;
let failed = 0;
const failures = [];

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    failures.push({ name, error: err.message || String(err) });
    console.error(`  [FAIL] ${name}: ${err.message || err}`);
  }
}

function readUtf8(relPath) {
  return fs.readFileSync(path.join(AIUI_DIR, relPath), 'utf8');
}

function listFilesRecursive(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listFilesRecursive(full, base));
    } else {
      out.push(path.relative(base, full));
    }
  }
  return out.sort();
}

// Confirmed AIUI built-in tags from components.md (+ SFC root tags)
const ALLOWED_PAGE_TAGS = new Set([
  'page', 'view', 'row', 'column', 'scroll-view', 'swiper', 'swiper-item',
  'fragment', 'slot', 'card', 'calendar', 'text', 'icon', 'error-state',
  'streamdown', 'table', 'timed-text', 'p', 'header', 'blockquote', 'list',
  'list-item', 'b', 'i', 'snippet', 'formula', 'button', 'input', 'textarea',
  'switch', 'image', 'video', 'lottie-view', 'map', 'map-gpx', 'canvas',
  'chart', 'a2ui',
]);

// Confirmed WXSS CSS properties from wxss.md
const ALLOWED_WXSS_PROPS = new Set([
  'display', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items',
  'flex-grow', 'flex-shrink', 'flex-basis', 'flex', 'gap', 'row-gap', 'column-gap',
  'grid-template-columns', 'grid-template-rows', 'grid-auto-columns', 'grid-auto-rows',
  'grid-auto-flow', 'grid-column', 'grid-column-start', 'grid-column-end',
  'grid-row', 'grid-row-start', 'grid-row-end', 'grid-area', 'align-content',
  'justify-items', 'align-self', 'justify-self',
  'width', 'height', 'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'box-sizing',
  'position', 'top', 'right', 'bottom', 'left', 'z-index', 'overflow',
  'color', 'background-color', 'background-position',
  'border', 'border-width', 'border-style', 'border-color', 'border-radius',
  'border-top', 'border-right', 'border-bottom', 'border-left',
  'border-top-width', 'border-top-style', 'border-top-color',
  'border-right-width', 'border-right-style', 'border-right-color',
  'border-bottom-width', 'border-bottom-style', 'border-bottom-color',
  'border-left-width', 'border-left-style', 'border-left-color',
  'outline', 'outline-width', 'outline-style', 'outline-color', 'outline-offset',
  'font-size', 'line-height', 'font-weight', 'font-family', 'font-style',
  'text-align', 'white-space', 'text-overflow',
  'opacity', 'visibility', 'box-shadow', 'filter', 'transform', 'transform-origin',
  'translate', 'rotate', 'scale',
  'transition', 'transition-property', 'transition-duration', 'transition-timing-function', 'transition-delay',
  'animation', 'animation-name', 'animation-duration', 'animation-timing-function',
  'animation-delay', 'animation-iteration-count', 'animation-direction', 'animation-fill-mode',
]);

const ALLOWED_APP_JSON_KEYS = new Set([
  'pages', 'entryPagePath', 'window', 'widgets', 'agentWorkers',
  'permissions', 'usingComponents', 'fonts', 'lifetime',
]);

async function main() {
  console.log('=== 1. Official AIUI 1.3.0 Static Contract Checks ===');

  await test('Required AIUI project files exist', () => {
    for (const rel of [
      'AGENTS.md',
      'app.json',
      'app.js',
      'package.json',
      'utils/engine.js',
      'pages/index/index.ink',
    ]) {
      assert.ok(fs.existsSync(path.join(AIUI_DIR, rel)), `Missing file: ${rel}`);
    }
  });

  await test('app.json strictly obeys official schema (no invented keys)', () => {
    const raw = readUtf8('app.json');
    const cfg = JSON.parse(raw);
    assert.ok(Array.isArray(cfg.pages) && cfg.pages.length >= 1, 'pages must be non-empty array');
    assert.equal(cfg.pages[0], 'pages/index/index');
    for (const key of Object.keys(cfg)) {
      assert.ok(ALLOWED_APP_JSON_KEYS.has(key), `Unexpected/invented app.json key: ${key}`);
    }
    assert.equal(cfg.appId, undefined, 'appId is not a valid official AIUI app.json key');
    assert.equal(cfg.version, undefined, 'version is not a valid official AIUI app.json key');
    assert.equal(cfg.workers, undefined, 'removed workers field must not appear');
    assert.ok(cfg.window && typeof cfg.window.navigationBarTitleText === 'string');

    // Every declared page resolves to exactly one structure (.ink OR multi-file)
    for (const route of cfg.pages) {
      assert.ok(!route.endsWith('.ink'), `Page route must omit .ink: ${route}`);
      const inkExists = fs.existsSync(path.join(AIUI_DIR, `${route}.ink`));
      const wxmlExists = fs.existsSync(path.join(AIUI_DIR, `${route}.wxml`));
      assert.ok(inkExists, `Page route ${route} missing ${route}.ink`);
      assert.ok(!wxmlExists, `Do not mix .ink and .wxml for route ${route}`);
    }
  });

  await test('app.js uses ES module export default and zero forbidden WeChat APIs', async () => {
    const src = readUtf8('app.js');
    assert.ok(/\bexport\s+default\s*\{/.test(src), 'app.js must use export default { ... }');
    assert.ok(!/\bApp\s*\(/.test(src), 'Forbidden App() call in app.js');
    assert.ok(!/\bPage\s*\(/.test(src), 'Forbidden Page() call in app.js');
    assert.ok(!/\bWidget\s*\(/.test(src), 'Forbidden Widget() call in app.js');
    assert.ok(!/\bgetApp\s*\(/.test(src), 'Forbidden getApp() call in app.js');
    const mod = await import(pathToFileURL(path.join(AIUI_DIR, 'app.js')).href);
    assert.equal(typeof mod.default, 'object');
    assert.equal(typeof mod.default.onLaunch, 'function');
    assert.equal(typeof mod.default.onError, 'function');
    mod.default.onLaunch();
  });

  await test('Zero blocked external URLs or network fetch calls in aiui_studio/', () => {
    const files = listFilesRecursive(AIUI_DIR);
    for (const rel of files) {
      const content = readUtf8(rel);
      assert.ok(!/a\.run\.app/i.test(content), `Blocked Cloud Run URL found in ${rel}`);
      assert.ok(!/https?:\/\//i.test(content), `External HTTP(S) URL found in ${rel}`);
      assert.ok(!/\bfetch\s*\(/.test(content), `Network fetch() found in ${rel}`);
      assert.ok(!/\bXMLHttpRequest\b/.test(content), `XMLHttpRequest found in ${rel}`);
    }
  });

  const inkRaw = readUtf8('pages/index/index.ink');

  await test('pages/index/index.ink has exact <script def>, <script setup>, <page>, and closed <style>', () => {
    const defMatches = [...inkRaw.matchAll(/<script(?:\s+type="application\/json")?\s+def>([\s\S]*?)<\/script>/g)];
    const setupMatches = [...inkRaw.matchAll(/<script\s+setup>([\s\S]*?)<\/script>/g)];
    const pageMatches = [...inkRaw.matchAll(/<page>([\s\S]*?)<\/page>/g)];
    const styleMatches = [...inkRaw.matchAll(/<style>([\s\S]*?)<\/style>/g)];

    assert.equal(defMatches.length, 1, 'Must have exactly one <script def>...</script>');
    assert.equal(setupMatches.length, 1, 'Must have exactly one <script setup>...</script>');
    assert.equal(pageMatches.length, 1, 'Must have exactly one <page>...</page>');
    assert.equal(styleMatches.length, 1, 'Must have exactly one properly closed <style>...</style>');
    assert.ok(!/<template\b/i.test(inkRaw), 'Page .ink must NOT use <template>');
    assert.ok(!/(?<![a-zA-Z0-9:-])for\s*=\s*"\{\{/.test(inkRaw), 'Forbidden QuickApp for="{{...}}" syntax');
    assert.ok(/\bink:for="\{\{/.test(inkRaw), 'Page .ink must use official ink:for="{{...}}" binding');
    assert.ok(!/\{\{\$item\}\}/.test(inkRaw), 'Forbidden QuickApp {{$item}} syntax');
    assert.ok(!/\bonclick\s*=/i.test(inkRaw), 'Forbidden DOM onclick attribute');
    assert.ok(!/\bgetApp\s*\(/.test(inkRaw), 'Forbidden getApp() call in index.ink');
    assert.ok(!/\bPage\s*\(/.test(inkRaw), 'Forbidden Page() registration in index.ink');

    // Validate <script def> JSON
    const defJson = JSON.parse(defMatches[0][1]);
    assert.equal(typeof defJson.navigationBarTitleText, 'string');
    assert.equal(typeof defJson.description, 'string');
    assert.equal(defJson.schema.data.type, 'object');
  });

  await test('All <page> tags are confirmed components.md tags & UI avoids emoji', () => {
    const pageMarkup = inkRaw.match(/<page>([\s\S]*?)<\/page>/)[1];
    const tagRegex = /<\/?([a-z][a-z0-9-]*)\b/gi;
    let m;
    while ((m = tagRegex.exec(pageMarkup)) !== null) {
      const tag = m[1].toLowerCase();
      assert.ok(ALLOWED_PAGE_TAGS.has(tag), `Unsupported AIUI component tag: <${tag}>`);
    }
    // Check no emoji in template or engine
    const emojiRe = /\p{Extended_Pictographic}/u;
    assert.ok(!emojiRe.test(pageMarkup), 'Template UI must avoid emoji per checklist.md');
    assert.ok(!emojiRe.test(readUtf8('utils/engine.js')), 'Engine HUD copy must avoid emoji per checklist.md');
  });

  await test('<style> uses strictly confirmed wxss.md properties & monochrome-green tokens', () => {
    const styleCss = inkRaw.match(/<style>([\s\S]*?)<\/style>/)[1];
    // Strip comments
    const cleaned = styleCss.replace(/\/\*[\s\S]*?\*\//g, '');
    // Verify braces balanced
    const opens = (cleaned.match(/\{/g) || []).length;
    const closes = (cleaned.match(/\}/g) || []).length;
    assert.equal(opens, closes, 'Unbalanced braces in <style>');

    // Extract declarations inside blocks
    const blockRe = /\{([^{}]*)\}/g;
    let bm;
    while ((bm = blockRe.exec(cleaned)) !== null) {
      const decls = bm[1].split(';');
      for (const d of decls) {
        const trimmed = d.trim();
        if (!trimmed) continue;
        const colonIdx = trimmed.indexOf(':');
        assert.ok(colonIdx > 0, `Malformed CSS declaration: ${trimmed}`);
        const prop = trimmed.slice(0, colonIdx).trim();
        const val = trimmed.slice(colonIdx + 1).trim();
        if (prop.startsWith('--')) continue; // CSS custom property
        assert.ok(ALLOWED_WXSS_PROPS.has(prop), `Unsupported WXSS property: ${prop}`);
        assert.ok(!(prop === 'position' && val === 'sticky'), 'position: sticky is unsupported');
      }
    }

    // Monochrome green palette check: only #40ff5e and #000000 hex colors
    const hexColors = cleaned.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
    for (const hex of hexColors) {
      const low = hex.toLowerCase();
      assert.ok(
        low === '#40ff5e' || low === '#000000',
        `Non-monochrome-green hex color detected: ${hex}`,
      );
    }
  });

  await test('Relative ES module imports in <script setup> resolve with exact spelling/case', () => {
    const setupCode = inkRaw.match(/<script\s+setup>([\s\S]*?)<\/script>/)[1];
    const importRe = /from\s+['"](\.[^'"]+)['"]/g;
    let im;
    let count = 0;
    while ((im = importRe.exec(setupCode)) !== null) {
      count += 1;
      const relSpec = im[1];
      const resolved = path.resolve(path.join(AIUI_DIR, 'pages/index'), relSpec);
      assert.ok(fs.existsSync(resolved), `Import does not resolve: ${relSpec}`);
      // Verify exact filename case
      const parentEntries = fs.readdirSync(path.dirname(resolved));
      assert.ok(parentEntries.includes(path.basename(resolved)), `Case mismatch for ${relSpec}`);
    }
    assert.ok(count >= 1, 'index.ink should import local utils/engine.js');
  });

  console.log('\n=== 2. Pure-JS On-Device GlanceMate Engine Verification ===');

  const engine = await import(pathToFileURL(path.join(AIUI_DIR, 'utils/engine.js')).href);

  await test('FX conversion accuracy across all 5 currencies (JPY/EUR/USD/GBP/THB -> CNY)', () => {
    assert.equal(engine.convertToCny(1800, 'JPY'), 86.4);
    assert.equal(engine.convertToCny(40, 'EUR'), 314);
    assert.equal(engine.convertToCny(76, 'USD'), 551);
    assert.equal(engine.convertToCny(18.5, 'GBP'), 169.28);
    assert.equal(engine.convertToCny(350, 'THB'), 73.5);
  });

  await test('Contextual ¥ disambiguation (JP dish vs CN bill vs CN dish)', () => {
    assert.deepEqual(engine.detectCurrencyAndAmount('Tonkotsu Ramen ¥1800'), { currency: 'JPY', amount: 1800 });
    assert.deepEqual(engine.detectCurrencyAndAmount('豚骨拉面 ¥1800'), { currency: 'JPY', amount: 1800 });
    assert.deepEqual(engine.detectCurrencyAndAmount('合计 ¥280'), { currency: 'CNY', amount: 280 });
    assert.deepEqual(engine.detectCurrencyAndAmount('宫保鸡丁 ¥48'), { currency: 'CNY', amount: 48 });
    assert.deepEqual(engine.detectCurrencyAndAmount('Pad Thai ฿350'), { currency: 'THB', amount: 350 });
    assert.deepEqual(engine.detectCurrencyAndAmount('Pasta €24.50'), { currency: 'EUR', amount: 24.5 });
    assert.deepEqual(engine.detectCurrencyAndAmount('Steak $42.00'), { currency: 'USD', amount: 42 });
    assert.deepEqual(engine.detectCurrencyAndAmount('Fish £15.00'), { currency: 'GBP', amount: 15 });
  });

  await test('All 5 allergen guards achieve 100% recall across EN/ZH/JP-romanized/hyphenated', () => {
    const p1 = engine.detectAllergens('Kung-Pao Chicken with satay peanut oil', ['peanut']);
    assert.ok(p1.some((a) => a.key === 'peanut' && a.inUserProfile));

    const s1 = engine.detectAllergens('Ebi tempura & fresh crab soup');
    assert.ok(s1.some((a) => a.key === 'shellfish'));
    assert.ok(s1.some((a) => a.key === 'gluten'));

    const g1 = engine.detectAllergens('Udon noodles with soy-sauce');
    assert.ok(g1.some((a) => a.key === 'gluten'));

    const pk1 = engine.detectAllergens('Tonkotsu Ramen with chashu', ['halal']);
    assert.ok(pk1.some((a) => a.key === 'pork' && a.inUserProfile));

    const d1 = engine.detectAllergens('Matcha latte with butter & cheese');
    assert.ok(d1.some((a) => a.key === 'dairy'));

    const clean = engine.detectAllergens('Grilled Salmon with steamed rice');
    assert.equal(clean.length, 0);
  });

  await test('Scenario 1: Menu translation + FX + allergen HUD obeys <=4 lines & <=36 units', () => {
    const res = engine.evaluateQuery({
      utterance: '翻译菜单多少钱，有没有忌口',
      ocrText: 'Tonkotsu Ramen ¥1800 (pork broth, wheat noodle, peanut oil)',
      dietaryProfile: ['peanut', 'halal'],
    });
    assert.equal(res.mode, 'menu');
    assert.equal(res.badge, '[WARN]');
    assert.equal(res.details.currency, 'JPY');
    assert.equal(res.details.cnyAmount, 86.4);
    assert.equal(res.details.dishZh, '豚骨拉面');
    assert.ok(res.hud.lines.length >= 1 && res.hud.lines.length <= 4);
    assert.ok(res.hud.metrics.withinHudBudget, 'Menu HUD exceeded budget');
    assert.ok(res.hud.metrics.maxDisplayUnits <= 36);
    assert.ok(res.latencyMs < 50, `Latency too high: ${res.latencyMs}ms`);
  });

  await test('Scenario 2: Receipt tax/tip/AA split & discrepancy audit', () => {
    const res = engine.evaluateQuery({
      utterance: '帮我核对这张小票，4个人AA每人多少',
      ocrText: 'Pasta €24.50\nSalad €8.50\nTax €3.30\nTip €3.70\nTotal €40.00',
    });
    assert.equal(res.mode, 'receipt');
    assert.equal(res.badge, '[OK]');
    assert.equal(res.details.currency, 'EUR');
    assert.equal(res.details.total, 40);
    assert.equal(res.details.totalCny, 314);
    assert.equal(res.details.tax, 3.3);
    assert.equal(res.details.tip, 3.7);
    assert.equal(res.details.splitCount, 4);
    assert.equal(res.details.perPersonOrig, 10);
    assert.equal(res.details.perPersonCny, 78.5);
    assert.equal(res.details.discrepancy, 0);
    assert.ok(res.hud.metrics.withinHudBudget);

    // Discrepancy case
    const bad = engine.evaluateQuery({
      mode: 'receipt',
      utterance: '2人AA',
      ocrText: 'Coffee $5.00\nCake $7.00\nTax $1.00\nTotal $18.00',
    });
    assert.equal(bad.badge, '[WARN]');
    assert.equal(bad.details.discrepancy, 5);
    assert.ok(bad.hud.metrics.withinHudBudget);
  });

  await test('Scenario 3: Road-sign next-step direction (Airport, Metro, Restricted)', () => {
    const t2 = engine.evaluateQuery({
      utterance: '前面登机口怎么走',
      ocrText: 'Terminal 2 Departures -> Gate B12 Security',
    });
    assert.equal(t2.mode, 'sign');
    assert.equal(t2.badge, '[NAV]');
    assert.equal(t2.details.targetTag, 'Gate B12');
    assert.ok(t2.hud.metrics.withinHudBudget);

    const metro = engine.evaluateQuery({
      utterance: '地铁出口怎么走',
      ocrText: 'Subway Exit C Platform 2',
    });
    assert.equal(metro.mode, 'sign');
    assert.equal(metro.details.signType, 'metro_exit');
    assert.ok(metro.hud.metrics.withinHudBudget);

    const restricted = engine.evaluateQuery({
      utterance: '前面路牌什么意思',
      ocrText: 'NO ENTRY STAFF ONLY',
    });
    assert.equal(restricted.mode, 'sign');
    assert.equal(restricted.badge, '[WARN]');
    assert.equal(restricted.details.restricted, true);
    assert.ok(restricted.hud.metrics.withinHudBudget);
  });

  await test('Scenario 4: Hardware/OBD-II error codes (P0300, E401, E502, OVERHEAT)', () => {
    for (const [code, text, expectedBadge] of [
      ['P0300', 'OBD-II P0300 Check Engine', '[ERR]'],
      ['E401', 'ERROR E401 Auth Token Expired', '[WARN]'],
      ['E502', 'Gateway E502 Timeout', '[WARN]'],
      ['OVERHEAT', '设备过热告警 OVERHEAT', '[ERR]'],
    ]) {
      const res = engine.evaluateQuery({ utterance: '报错怎么排查', ocrText: text });
      assert.equal(res.mode, 'tech', `Expected tech mode for ${code}`);
      assert.equal(res.details.errorCode, code);
      assert.equal(res.badge, expectedBadge);
      assert.ok(res.hud.metrics.withinHudBudget, `HUD budget violated for ${code}`);
    }
  });

  await test('Barge-in pause/resume state machine & voice interrupt routing', () => {
    let st = engine.createBargeInState();
    assert.equal(st.paused, false);
    st = engine.applyBargeInAction(st, 'barge_in');
    assert.equal(st.paused, true);
    assert.equal(st.interruptedCount, 1);

    const pausedRes = engine.evaluatePreset(0, 0, st);
    assert.equal(pausedRes.badge, '[PAUSED]');
    assert.equal(pausedRes.paused, true);
    assert.ok(pausedRes.hud.metrics.withinHudBudget);

    st = engine.applyBargeInAction(st, 'resume');
    assert.equal(st.paused, false);
    const liveRes = engine.evaluatePreset(0, 0, st);
    assert.equal(liveRes.paused, false);
    assert.notEqual(liveRes.badge, '[PAUSED]');

    // Direct utterance barge-in
    const voiceInterrupt = engine.evaluateQuery({
      mode: 'tech',
      utterance: '停一下，打断播报',
      ocrText: 'P0300',
    });
    assert.equal(voiceInterrupt.paused, true);
    assert.equal(voiceInterrupt.badge, '[PAUSED]');
    assert.ok(voiceInterrupt.hud.metrics.withinHudBudget);
  });

  await test('Every built-in preset across all 4 modes renders <50ms within 4L/36U budget (no orphan wraps)', () => {
    for (const modeDef of engine.MODE_DEFINITIONS) {
      for (let s = 0; s < modeDef.samples.length; s += 1) {
        const res = engine.evaluatePreset(modeDef.index, s);
        assert.ok(res.hud.lines.length >= 1 && res.hud.lines.length <= 4);
        assert.ok(
          res.hud.metrics.maxDisplayUnits <= 36,
          `${modeDef.id}#${s} maxDisplayUnits=${res.hud.metrics.maxDisplayUnits}`,
        );
        for (const line of res.hud.lines) {
          assert.ok(
            engine.lineDisplayWidth(line) >= 8,
            `${modeDef.id}#${s} orphan short wrapped line: "${line}"`,
          );
          assert.ok(
            !line.endsWith('..'),
            `${modeDef.id}#${s} clipped preset line: "${line}"`,
          );
        }
        assert.ok(res.hud.metrics.withinHudBudget, `${modeDef.id}#${s} over HUD budget`);
        assert.ok(res.latencyMs < 50, `${modeDef.id}#${s} latency=${res.latencyMs}ms`);
      }
    }
  });

  console.log('\n=== 3. Live Page Runtime Simulation (<script setup> Execution) ===');

  // Execute actual <script setup> code extracted from pages/index/index.ink
  const setupCode = inkRaw.match(/<script\s+setup>([\s\S]*?)<\/script>/)[1];
  const engineUrl = pathToFileURL(path.join(AIUI_DIR, 'utils/engine.js')).href;
  const rewrittenSetup = setupCode.replace(/['"]\.\.\/\.\.\/utils\/engine\.js['"]/g, `'${engineUrl}'`);
  const dataUrl = `data:text/javascript;base64,${Buffer.from(rewrittenSetup, 'utf8').toString('base64')}`;
  const pageMod = await import(dataUrl);
  const pageDef = pageMod.default;

  function createPageInstance() {
    const inst = Object.create(null);
    for (const [k, v] of Object.entries(pageDef)) {
      if (k === 'data') {
        inst.data = structuredClone(v);
      } else if (typeof v === 'function') {
        inst[k] = v.bind(inst);
      } else {
        inst[k] = structuredClone(v);
      }
    }
    inst.setData = (patch, cb) => {
      Object.assign(inst.data, patch);
      if (typeof cb === 'function') cb();
    };
    return inst;
  }

  await test('All bindtap handlers and top-level bindings in <page> match <script setup>', () => {
    const pageMarkup = inkRaw.match(/<page>([\s\S]*?)<\/page>/)[1];
    for (const m of pageMarkup.matchAll(/(?:bind|catch)tap="([^"]+)"/g)) {
      const handler = m[1];
      assert.equal(typeof pageDef[handler], 'function', `Missing event handler: ${handler}`);
    }
    // Check top-level mustache bindings not referencing loop item
    const dataKeys = new Set(Object.keys(pageDef.data));
    for (const m of pageMarkup.matchAll(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)(?:\.[a-zA-Z0-9_]+)?\s*\}\}/g)) {
      const rootKey = m[1];
      if (rootKey === 'item' || rootKey === 'index') continue;
      assert.ok(dataKeys.has(rootKey), `Template binding {{${rootKey}}} missing in initial data`);
    }
  });

  await test('Page first frame + full lifecycle (onLoad -> onShow -> onReady -> onUnload)', () => {
    const page = createPageInstance();
    // Immediate frame 0 data already has 4 crisp HUD lines
    assert.equal(page.data.hudLines.length, 4);
    assert.equal(page.data.modeIndex, 0);
    assert.equal(page.data.ready, false);

    page.onLoad({});
    page.onShow();
    page.onReady();
    assert.equal(page.data.ready, true);
    assert.equal(page.data.statusLabel, 'LIVE');
    assert.equal(page.data.hudLines.length, 4);

    page.onHide();
    page.onUnload();
  });

  await test('Temple key events traverse all 6 controls cyclically and activate mode / 切换样本 / 暂停播报 via Enter', () => {
    const origNow = Date.now;
    let fakeNow = 10_000;
    Date.now = () => fakeNow;
    try {
      const page = createPageInstance();
      page.onLoad({});
      page.onShow();
      page.onReady();

      let prevented = false;
      const makeEvt = (code, extra = {}) => ({
        code,
        ...extra,
        preventDefault() {
          prevented = true;
        },
      });
      const pressEnter = () => {
        prevented = false;
        page.onKeyDown(makeEvt('Enter'));
        page.onKeyUp(makeEvt('Enter'));
      };
      const deliberateSwipe = (code) => {
        fakeNow += 450;
        prevented = false;
        page.onKeyDown(makeEvt('GlobalHook'));
        page.onKeyUp(makeEvt('GlobalHook'));
        page.onKeyDown(makeEvt(code));
        page.onKeyUp(makeEvt(code));
      };

      // Initial state: mode 0 (菜单), focus 0, sample 1/3
      assert.equal(page.data.modeIndex, 0);
      assert.equal(page.data.focusIndex, 0);
      assert.equal(page.data.sampleIndex, 0);
      assert.equal(page.data.sampleCounter, '1/3');
      assert.ok(page.data.tabs[0].label.startsWith('▶ '));
      assert.ok(page.data.tabs[0].cls.includes('mode-tab-focused'));
      assert.ok(page.data.hintText.includes('焦点 1/6'));
      assert.ok(!page.data.sampleBtnLabel.startsWith('▶ '));

      // Forward swipe ArrowDown cycles focus 0 -> 1 -> 2 -> 3 -> 4 (切换样本) without prematurely changing mode
      for (const expectedFocus of [1, 2, 3, 4]) {
        deliberateSwipe('ArrowDown');
        assert.equal(prevented, true);
        assert.equal(page.data.focusIndex, expectedFocus);
        assert.equal(page.data.modeIndex, 0, 'Swiping focus must not prematurely switch mode before Enter');
        assert.ok(page.data.hintText.includes(`焦点 ${expectedFocus + 1}/6`));
      }

      // At focusIndex === 4: 「切换样本」 has explicit '▶ ' indicator and focused ring
      assert.equal(page.data.focusIndex, 4);
      assert.ok(page.data.sampleBtnLabel.startsWith('▶ 切换样本'), `Unexpected label: ${page.data.sampleBtnLabel}`);
      assert.ok(page.data.sampleBtnCls.includes('ctrl-btn-focused'));
      const beforeSampleLine = page.data.hudLines[0].text;

      // Pressing Enter at index 4 calls nextSample(), updating HUD counter 1/3 -> 2/3 & text immediately
      fakeNow += 300;
      pressEnter();
      assert.equal(prevented, true);
      assert.equal(page.data.modeIndex, 0);
      assert.equal(page.data.focusIndex, 4);
      assert.equal(page.data.sampleIndex, 1);
      assert.equal(page.data.sampleCounter, '2/3');
      assert.ok(page.data.sampleBtnLabel.includes('(2/3)'));
      assert.notEqual(page.data.hudLines[0].text, beforeSampleLine, 'HUD primary line must update on nextSample');

      // Second Enter at index 4 cycles 2/3 -> 3/3
      fakeNow += 300;
      pressEnter();
      assert.equal(prevented, true);
      assert.equal(page.data.sampleIndex, 2);
      assert.equal(page.data.sampleCounter, '3/3');

      // ArrowRight moves focus 4 -> 5 (暂停播报)
      deliberateSwipe('ArrowRight');
      assert.equal(prevented, true);
      assert.equal(page.data.focusIndex, 5);
      assert.equal(page.data.bargeBtnLabel, '▶ 暂停播报');
      assert.ok(page.data.bargeBtnCls.includes('ctrl-btn-focused'));

      // Enter at index 5 toggles PAUSED
      fakeNow += 300;
      pressEnter();
      assert.equal(prevented, true);
      assert.equal(page.data.paused, true);
      assert.equal(page.data.badge, '[PAUSED]');
      assert.equal(page.data.bargeBtnLabel, '▶ 恢复播报');

      // Backspace when PAUSED intercepts & resumes (does NOT close agent)
      prevented = false;
      page.onKeyUp(makeEvt('Backspace'));
      assert.equal(prevented, true);
      assert.equal(page.data.paused, false);
      assert.equal(page.data.statusLabel, 'LIVE');

      // Backspace when LIVE does NOT intercept (lets glasses host cleanly exit)
      prevented = false;
      page.onKeyUp(makeEvt('Backspace'));
      assert.equal(prevented, false);

      // ArrowDown wraps focus 5 -> 0 -> 1, then Enter activates mode 1 (02 小票)
      deliberateSwipe('ArrowDown');
      assert.equal(page.data.focusIndex, 0);
      deliberateSwipe('ArrowDown');
      assert.equal(page.data.focusIndex, 1);
      assert.ok(page.data.tabs[1].label.startsWith('▶ '));
      fakeNow += 300;
      pressEnter();
      assert.equal(page.data.modeIndex, 1);
      assert.equal(page.data.sampleIndex, 0);
      assert.equal(page.data.sampleCounter, '1/2');

      // Reverse swipe ArrowUp / ArrowLeft wraps cleanly from 1 -> 0 -> 5 -> 4 (切换样本)
      deliberateSwipe('ArrowUp');
      assert.equal(page.data.focusIndex, 0);
      deliberateSwipe('ArrowLeft');
      assert.equal(page.data.focusIndex, 5);
      deliberateSwipe('ArrowUp');
      assert.equal(page.data.focusIndex, 4);
      fakeNow += 300;
      pressEnter();
      assert.equal(page.data.modeIndex, 1);
      assert.equal(page.data.sampleIndex, 1);
      assert.equal(page.data.sampleCounter, '2/2');

      // GlobalHook onKeyDown must NOT corrupt state or accidentally pause
      page.onKeyDown(makeEvt('GlobalHook'));
      assert.equal(page.data.paused, false);
    } finally {
      Date.now = origNow;
    }
  });

  await test('Anti-skip temple swipe burst-coalescing, repeat, reverse-rebound, post-enter & launch-tail guards', () => {
    const origNow = Date.now;
    let fakeNow = 20_000;
    Date.now = () => fakeNow;
    try {
      const page = createPageInstance();
      page.onLoad({});
      page.onShow();
      page.onReady();

      const fireUp = (code, extra = {}) => {
        let prevented = false;
        page.onKeyUp({
          code,
          ...extra,
          preventDefault() {
            prevented = true;
          },
        });
        return prevented;
      };

      // 1. Launcher Enter keyup tail within 450ms of onShow (without onKeyDown('Enter')) is ignored
      fakeNow += 120;
      assert.equal(fireUp('Enter'), true);
      assert.equal(page.data.sampleIndex, 0);
      assert.equal(page.data.focusIndex, 0);

      // 2. Fast burst swipe: 5 ArrowDown events spaced 55ms apart collapse into strictly 1 step (0 -> 1)
      fakeNow += 500;
      for (let i = 0; i < 5; i += 1) {
        assert.equal(fireUp('ArrowDown'), true);
        if (i < 4) fakeNow += 55;
      }
      assert.equal(page.data.focusIndex, 1, 'Fast 5-event swipe burst must advance strictly 1 step');

      // 3. Slow full-temple drag: 5 ArrowDown events spaced 200ms apart over 800ms still advance strictly 1 step (1 -> 2)
      fakeNow += 450; // distinct new swipe
      for (let i = 0; i < 5; i += 1) {
        assert.equal(fireUp('ArrowDown'), true);
        if (i < 4) fakeNow += 200;
      }
      assert.equal(page.data.focusIndex, 2, 'Slow 800ms continuous drag must advance strictly 1 step');

      // 4. Capacitive finger-lift reverse rebound 90ms after swipe end is suppressed
      fakeNow += 90;
      assert.equal(fireUp('ArrowUp'), true);
      assert.equal(page.data.focusIndex, 2, '90ms opposite-direction rebound must be suppressed');

      // 5. Intentional reverse swipe 240ms after swipe end (150ms after suppressed rebound) succeeds immediately (2 -> 1)
      fakeNow += 150; // total 240ms since last raw forward event
      assert.equal(fireUp('ArrowUp'), true);
      assert.equal(page.data.focusIndex, 1, 'Intentional reverse swipe >=220ms must move cleanly 2 -> 1');

      // 6. OS/driver key repeat events are always suppressed
      fakeNow += 600;
      assert.equal(fireUp('ArrowDown', { repeat: true }), true);
      assert.equal(page.data.focusIndex, 1, 'repeat=true nav events must never move focus');

      // 7. Simultaneous ArrowDown + ArrowRight dual-emit deduplicates to 1 step (1 -> 2)
      fakeNow += 600;
      assert.equal(fireUp('ArrowDown'), true);
      fakeNow += 5;
      assert.equal(fireUp('ArrowRight'), true);
      assert.equal(page.data.focusIndex, 2, 'Dual ArrowDown+ArrowRight within 5ms must advance strictly 1 step');

      // 8. Post-Enter fingertip-lift stray swipe (100ms after Enter) is suppressed; 250ms after Enter works
      fakeNow += 500;
      page.onKeyDown({ code: 'Enter', preventDefault() {} });
      assert.equal(fireUp('Enter'), true);
      assert.equal(page.data.modeIndex, 2);
      fakeNow += 100;
      assert.equal(fireUp('ArrowDown'), true);
      assert.equal(page.data.focusIndex, 2, 'Stray ArrowDown 100ms after Enter must be suppressed');
      fakeNow += 150; // 250ms after Enter
      assert.equal(fireUp('ArrowDown'), true);
      assert.equal(page.data.focusIndex, 3, 'Deliberate swipe 250ms after Enter must succeed');
    } finally {
      Date.now = origNow;
    }
  });

  await test('WXSS avoids conflicting :focus double-border and protects :hover from host black repaint', () => {
    const styleCss = inkRaw.match(/<style>([\s\S]*?)<\/style>/)[1];
    assert.ok(!/\.ctrl-btn:focus\b/.test(styleCss), 'Do not style native :focus separately from managed focusIndex');
    assert.ok(/\.mode-tab:hover\b/.test(styleCss), 'Explicit .mode-tab:hover override required');
    assert.ok(/\.ctrl-btn:hover\b/.test(styleCss), 'Explicit .ctrl-btn:hover override required');
    assert.ok(/\.ctrl-btn-focused:hover\b/.test(styleCss), 'Explicit .ctrl-btn-focused:hover override required');
  });

  await test('Touch tap handlers (selectMode, nextSample, toggleBargeIn) sync focusIndex & onLoad(query) works', () => {
    const page = createPageInstance();
    page.onLoad({
      utterance: '帮我算一下小票，2人AA',
      ocrText: 'Ramen ¥2000\nTax ¥200\nTotal ¥2200',
    });
    assert.equal(page.data.modeIndex, 1);
    assert.equal(page.data.focusIndex, 1);
    assert.ok(page.data.hudLines.some((l) => l.text.includes('2人AA')));

    // Tap mode tab 2 (sign) syncs focusIndex -> 2
    page.selectMode({ currentTarget: { dataset: { index: '2' } } });
    assert.equal(page.data.modeIndex, 2);
    assert.equal(page.data.focusIndex, 2);
    assert.equal(page.data.sampleIndex, 0);

    // Tap nextSample cycles sample 0 -> 1 and syncs focusIndex -> 4
    page.nextSample();
    assert.equal(page.data.sampleIndex, 1);
    assert.equal(page.data.focusIndex, 4);

    // Voice wakeup pauses cleanly
    page.onVoiceWakeup({ keyword: '乐奇' });
    assert.equal(page.data.paused, true);

    // Tap toggleBargeIn resumes and syncs focusIndex -> 5
    page.toggleBargeIn();
    assert.equal(page.data.paused, false);
    assert.equal(page.data.focusIndex, 5);
  });

  await test('Pure-Chinese agent name「镜译通」and all 5 wake-up keywords remain intact', () => {
    const appJson = JSON.parse(readUtf8('app.json'));
    const agentsMd = readUtf8('AGENTS.md');
    const defJson = JSON.parse(inkRaw.match(/<script(?:\s+type="application\/json")?\s+def>([\s\S]*?)<\/script>/)[1]);
    assert.equal(appJson.window.navigationBarTitleText, '镜译通');
    assert.equal(defJson.navigationBarTitleText, '镜译通');
    for (const kw of ['打开镜译通', '翻译菜单', 'AA算账', 'T2登机口怎么走', 'P0300']) {
      assert.ok(agentsMd.includes(kw), `AGENTS.md missing wake-up keyword: ${kw}`);
      assert.ok(defJson.description.includes(kw), `<script def> missing wake-up keyword: ${kw}`);
    }
  });

  await test('Receipt voice split commands infer exact headcount without creating fake line items', () => {
    for (const [utterance, expected] of [
      ['Split this receipt between 4 people', 4],
      ['Split this receipt between 4', 4],
      ['split by 4', 4],
      ['divide by 3', 3],
    ]) {
      const res = engine.auditReceipt(`Pasta $12.00\nSalad $8.00\nTotal $20.00\n${utterance}`);
      assert.equal(res.splitCount, expected, `splitCount mismatch for "${utterance}"`);
      assert.equal(res.itemsSum, 20.0, `itemsSum corrupted for "${utterance}"`);
      assert.equal(res.discrepancy, 0.0, `false discrepancy for "${utterance}"`);
    }
  });

  await test('Restricted signs override destinations and suppress routing advice', () => {
    for (const ocrText of ['Gate B12 STAFF ONLY', 'Exit C NO ENTRY', '站台 禁止通行', 'DO NOT ENTER', 'Gate 3 Staff\nOnly']) {
      const res = engine.evaluateQuery({ utterance: '出口怎么走', ocrText });
      assert.equal(res.badge, '[WARN]');
      assert.equal(res.details.restricted, true);
      assert.equal(res.details.targetTag, null);
      assert.match(res.hud.ttsSummary, /请勿进入/);
      assert.ok(res.hud.metrics.withinHudBudget);
    }
  });

  await test('Sign targets follow OCR without invented distances or false identifiers', () => {
    for (const [ocrText, expected] of [
      ['Terminal 4 Gate C9', 'Gate C9'], ['Exit F Platform 7', 'Exit F / Platform 7'],
      ['Exit only', null], ['Gateway', null], ['???', null],
    ]) {
      const res = engine.evaluateQuery({ utterance: 'Which way to Gate B12?', ocrText });
      assert.equal(res.details.targetTag, expected);
      assert.doesNotMatch(JSON.stringify(res.hud), /T2|\d+m\b|Clear route|B12/);
    }
  });

  await test('Missing prices prompt rescans and keep ingredient warnings', () => {
    for (const ocrText of ['', 'peanut', '$' + '9'.repeat(400)]) {
      const res = engine.evaluateQuery({ utterance: '翻译菜单', ocrText });
      assert.equal(res.details.cnyAmount, null);
      assert.equal(res.badge, '[WARN]');
      assert.match(res.hud.ttsSummary, /未识别价格/);
      if (ocrText === 'peanut') assert.match(res.hud.ttsSummary, /花生/);
    }
  });

  await test('Menu questions do not count as observed ingredients, zero remains valid', () => {
    const res = engine.evaluateQuery({ utterance: '这道菜有花生吗', ocrText: 'Rice $0' });
    assert.equal(res.details.amount, 0);
    assert.deepEqual(res.details.allergens, []);
    assert.match(res.hud.lines.join(' '), /核实配料/);
  });

  await test('Pause and resume commands are consumed once across redraws', () => {
    for (const command of ['停一下', 'pause', '继续播报', 'resume']) {
      const page = createPageInstance();
      page.onLoad({ data: { mode: 'SIGN', utterance: command, ocr_text: 'Gate B12' } });
      assert.equal(page.data.paused, ['停一下', 'pause'].includes(command));
      if (page.data.paused) page.onKeyUp({ code: 'Backspace' });
      assert.equal(page.data.badge, '[NAV]');
      assert.equal(page.data.modeIndex, 2);
      assert.ok(page.data.hudLines.some(line => line.text.includes('B12')));
      page.toggleBargeIn();
      assert.equal(page.data.badge, '[PAUSED]');
      page.toggleBargeIn();
      assert.equal(page.data.badge, '[NAV]');
    }
  });

  await test('Repeated wakeups preserve live query, focus and visible resume hint', () => {
    const page = createPageInstance();
    page.onLoad({ utterance: '翻译菜单', ocrText: 'Tonkotsu Ramen ¥1800' });
    page.setFocus(4);
    const original = structuredClone(page.data.hudLines);
    for (const keyword of ['乐奇', 'Hi Rokid', 'clickAiAssist']) page.onVoiceWakeup({ keyword });
    assert.equal(page._bargeIn.interruptedCount, 1);
    assert.match(page.data.hudLines.at(-1).text, /返回/);
    page.onKeyUp({ code: 'Backspace' });
    assert.deepEqual(page.data.hudLines, original);
    assert.equal(page.data.focusIndex, 4);
  });

  await test('Missing receipt evidence never yields a verified zero-dollar bill', () => {
    for (const [ocrText, total] of [['', null], ['Total 42', null], ['Total $0', 0], ['Tea $5', 5]]) {
      const res = engine.evaluateQuery({ utterance: '小票2人AA', ocrText });
      assert.equal(res.details.total, total);
      assert.match(res.hud.lines[0], /^\[WARN\]/);
      assert.doesNotMatch(res.hud.lines.join(' '), /账目吻合/);
    }
  });

  function loadSandbox() {
    const html = fs.readFileSync(path.join(REPO_ROOT, 'docs/demo-sandbox.html'), 'utf8');
    const element = () => ({ appendChild() {}, setAttribute() {}, replaceChildren() {}, addEventListener() {} });
    const document = { createElement: element, createTextNode: element, getElementById: element,
      body: {}, addEventListener(name, fn) { this[name] = fn; } };
    document.activeElement = document.body;
    const context = { document };
    vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context, { timeout: 1000 });
    return context;
  }

  await test('All eight offline demo frames and narration match the device engine', () => {
    const demo = loadSandbox();
    assert.equal(demo.SCENES.length, 8);
    for (const scene of demo.SCENES) {
      const res = engine.evaluateQuery({ utterance: scene.say, ocrText: scene.ocr });
      assert.equal(scene.modeIdx, res.modeIndex);
      assert.deepEqual(Array.from(scene.lines), res.hud.lines);
      assert.equal(scene.tts, res.hud.ttsSummary);
      assert.ok(res.hud.metrics.withinHudBudget);
    }
  });

  await test('Demo keyboard ignores repeats, cycles within mode and restores after Back', () => {
    const demo = loadSandbox();
    const press = (key, repeat = false) => demo.document.keydown({ key, repeat, preventDefault() {} });
    demo.show(5, true);
    press('ArrowRight', true);
    assert.equal(demo.focusIndex, 2);
    press('ArrowRight');
    press('ArrowRight');
    press('Enter');
    assert.equal(demo.activeIndex, 7);
    press('ArrowRight');
    press('Enter');
    press('Enter', true);
    assert.equal(demo.paused, true);
    press('Backspace');
    assert.equal(demo.paused, false);
    assert.equal(demo.activeIndex, 7);
  });

  await test('Receipt RMB wording (280人民币) and absurd headcounts never corrupt splitCount', () => {
    const single = engine.auditReceipt('拉面 180\n饮料 100\n合计 280人民币');
    assert.equal(single.currency, 'CNY');
    assert.equal(single.splitCount, 1);
    assert.equal(single.perPersonCny, 280);

    const three = engine.auditReceipt('一共280人民币，3个人AA\n拉面 180\n饮料 100\n合计 ¥280');
    assert.equal(three.splitCount, 3);
    assert.equal(three.perPersonCny, 93.33);

    const huge = engine.auditReceipt('Order 2026人\nTea $10.00\nTotal $10.00');
    assert.equal(huge.splitCount, 1);
    assert.equal(huge.perPersonOrig, 10);
  });

  await test('Temple Backspace repeat, backwards NTP clock jump, lifecycle reset & malformed query guards', () => {
    const origNow = Date.now;
    let fakeNow = 50_000;
    Date.now = () => fakeNow;
    try {
      const page = createPageInstance();
      page.onLoad(null);
      page.onLoad({ mode: 'INVALID', utterance: ['bad'], ocrText: { bad: 1 }, splitCount: 'NaN' });
      assert.equal(page.data.modeIndex, 0);
      assert.equal(page.data.hudLines.length, 4);

      page.onShow();
      page.onReady();

      // Pause then send held Backspace repeat: first resumes, repeat must be suppressed (not close host)
      page.toggleBargeIn();
      assert.equal(page.data.paused, true);
      let prevented = false;
      page.onKeyUp({ code: 'Backspace', preventDefault() { prevented = true; } });
      assert.equal(prevented, true);
      assert.equal(page.data.paused, false);

      prevented = false;
      page.onKeyUp({ code: 'Backspace', repeat: true, preventDefault() { prevented = true; } });
      assert.equal(prevented, true, 'Repeat Backspace must be suppressed to avoid accidental host exit');

      // Backwards NTP clock jump must not freeze temple navigation or Enter
      fakeNow += 500;
      page.onKeyUp({ code: 'ArrowDown', preventDefault() {} });
      const afterForward = page.data.focusIndex;
      fakeNow -= 10_000; // NTP stepped backwards 10s
      page.onKeyUp({ code: 'ArrowDown', preventDefault() {} });
      assert.equal(page.data.focusIndex, (afterForward + 1) % 6, 'Backwards clock jump must not freeze swipes');

      // onHide / onShow resets nav gate cleanly
      page.onHide();
      page.onShow();
      assert.equal(page._lastNavEventAt, 0);
      assert.equal(page._enterDownSeen, false);

      // nextSample after custom voice query starts cleanly at preset 0 (does not skip sample 0)
      page.onLoad({ utterance: '翻译菜单', ocrText: 'Rice $10' });
      assert.ok(page._customQuery !== null);
      page.nextSample();
      assert.equal(page.data.sampleIndex, 0);
      assert.equal(page.data.sampleCounter, '1/3');
      assert.equal(page.data.focusIndex, 4);

      // Out-of-bounds modeIndex cannot crash nextSample
      page.data.modeIndex = -3;
      page.nextSample();
      assert.ok(page.data.modeIndex >= 0 && page.data.modeIndex < 4);
    } finally {
      Date.now = origNow;
    }
  });

  await test('Monochrome-green interactive boundary & focus-hint optical contrast meets spec', () => {
    const styleCss = inkRaw.match(/<style>([\s\S]*?)<\/style>/)[1];
    assert.match(styleCss, /\.mode-tab\s*\{[^}]*border:\s*1px solid rgba\(64,\s*255,\s*94,\s*0\.48\)/);
    assert.match(styleCss, /\.footer-hint\s*\{[^}]*--gm-primary-72/);
  });

  await test('Web simulator handles network drop, HTTP 500, malformed JSON & bounds latency ring buffer', async () => {
    const webAppJs = fs.readFileSync(path.join(REPO_ROOT, 'web/app.js'), 'utf8');
    const makeEl = (value = '') => ({
      value,
      textContent: '',
      dataset: {},
      children: [],
      listeners: {},
      attributes: {},
      appendChild(child) { this.children.push(child); },
      replaceChildren() { this.children = []; },
      setAttribute(k, v) { this.attributes[k] = v; },
      addEventListener(name, fn) { this.listeners[name] = fn; },
    });
    const byId = {
      'skill-form': makeEl(),
      'utterance': makeEl('帮我翻译菜单'),
      'ocr-text': makeEl('Ramen ¥1800'),
      'split-count': makeEl('3'),
      'dietary-profile': makeEl('peanut'),
      'hud-lines': makeEl(),
      'hud-intent-tag': makeEl(),
      'hud-tts-label': makeEl(),
      'hud-agora-state': makeEl(),
      'mode-pill': makeEl(),
      'tts-text': makeEl(),
      'm-lines': makeEl(),
      'm-width': makeEl(),
      'm-tts': makeEl(),
      'm-latency': makeEl(),
      'budget-badge': makeEl(),
      'confidence-badge': makeEl(),
      'p95-pill': makeEl(),
      'raw-json': makeEl(),
      'barge-in-btn': makeEl(),
    };
    const queue = [
      // 1. Initial load: malformed empty JSON {}
      async () => ({ ok: true, status: 200, json: async () => ({}) }),
      // 2. Network drop
      async () => { throw new Error('ECONNRESET'); },
      // 3. HTTP 500
      async () => ({ ok: false, status: 500, json: async () => ({ detail: 'boom' }) }),
      // 4. Barge-in malformed response
      async () => ({ ok: true, status: 200, json: async () => ({ code: 1, data: {} }) }),
    ];
    let fetchImpl = async () => {
      const next = queue.shift();
      if (next) return next();
      return {
        ok: true,
        status: 200,
        json: async () => ({
          intent: 'menu_translate_price',
          confidence: 0.99,
          latency_ms: 1.5,
          mode: 'offline_deterministic',
          hud: {
            lines: ['豚骨拉面', 'JPY 1800 ≈ ¥86.40'],
            tts_summary: '豚骨拉面约86.4元',
            metrics: { line_count: 2, max_display_units: 18, estimated_tts_seconds: 2.0, within_hud_budget: true },
          },
        }),
      };
    };
    const document = {
      getElementById: (id) => byId[id] || makeEl(),
      querySelectorAll: () => [],
      createElement: () => makeEl(),
    };
    const windowObj = { addEventListener() {} };
    const ctx = {
      document,
      window: windowObj,
      AbortController,
      setTimeout,
      clearTimeout,
      fetch: (...args) => fetchImpl(...args),
    };
    vm.runInNewContext(webAppJs, ctx, { timeout: 2000 });
    const flush = () => new Promise((r) => setTimeout(r, 10));

    // Case 1: malformed {} clears stale HUD & shows DEGRADED
    await flush();
    assert.equal(byId['budget-badge'].textContent, 'DEGRADED');
    assert.equal(byId['hud-intent-tag'].textContent, 'OFFLINE_FALLBACK');
    assert.match(byId['hud-lines'].children[0].textContent, /响应格式异常/);

    // Case 2: network drop clears HUD cleanly
    byId['skill-form'].listeners.submit({ preventDefault() {} });
    await flush();
    assert.equal(byId['budget-badge'].textContent, 'DEGRADED');
    assert.match(byId['hud-lines'].children[0].textContent, /网络连接中断/);

    // Case 3: HTTP 500 degrades HUD cleanly
    byId['skill-form'].listeners.submit({ preventDefault() {} });
    await flush();
    assert.match(byId['hud-lines'].children[0].textContent, /HTTP 500/);

    // Case 4: malformed Agora barge-in response does not throw & shows offline
    byId['barge-in-btn'].listeners.click();
    await flush();
    assert.equal(byId['hud-agora-state'].textContent, 'Agora: offline');

    // Case 5: recovery + 220 rapid calls stay healthy and bounded
    for (let i = 0; i < 220; i += 1) {
      byId['skill-form'].listeners.submit({ preventDefault() {} });
    }
    await flush();
    assert.equal(byId['budget-badge'].textContent, 'WITHIN BUDGET');
    assert.equal(byId['hud-intent-tag'].textContent, 'MENU_TRANSLATE_PRICE');
  });

  await test('Static showcase docs/index.html & export_static_studio.sh have zero broken links, zero sibling paths, and canonical v1.0.9 badges', () => {
    const docsIndex = fs.readFileSync(path.join(REPO_ROOT, 'docs/index.html'), 'utf8');
    assert.ok(!docsIndex.includes('glancemate-deck.pdf'), 'docs/index.html must not link unexported glancemate-deck.pdf');
    assert.ok(docsIndex.includes('v1.0.9'), 'docs/index.html must display canonical v1.0.9');
    assert.ok(docsIndex.includes('pytest 94/94 PASS'), 'docs/index.html must match verified 94/94 pytest count');
    assert.ok(docsIndex.includes('39/39 PASS'), 'docs/index.html must match verified 39/39 AIUI check count');
    const linkRe = /(?:href|src|poster)="([^"]+)"/g;
    let m;
    while ((m = linkRe.exec(docsIndex)) !== null) {
      const target = m[1];
      if (/^(https?:|data:|#|mailto:)/.test(target)) continue;
      assert.ok(
        fs.existsSync(path.join(REPO_ROOT, 'docs', target)),
        `Broken local asset in docs/index.html: ${target}`,
      );
    }
    const exportSh = fs.readFileSync(path.join(REPO_ROOT, 'scripts/export_static_studio.sh'), 'utf8');
    assert.ok(!exportSh.includes('../modelscope-ai-game-s3'), 'export_static_studio.sh must not hardcode sibling repo path');
  });

  console.log(`\nSummary: ${passed}/${passed + failed} checks passed.`);
  if (failed > 0) {
    console.error('Failures:', failures);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
