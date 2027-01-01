// Pure-JS on-device GlanceMate AR HUD Engine for Rokid AIUI 1.3.0
// Zero external network dependencies; deterministic <50ms execution on glasses.

export const HUD_LIMITS = {
  MAX_LINES: 4,
  MAX_DISPLAY_UNITS: 36, // <= 18 CJK chars (2 units each) or <= 36 ASCII chars (1 unit each)
  MAX_TTS_SECONDS: 12.0,
  MAX_EN_TTS_WORDS: 24,
  MAX_EN_TTS_CHARS: 140,
  MAX_ZH_TTS_CHARS: 54,
};

export const FX_TO_CNY = {
  JPY: 0.048, // 100 JPY = 4.80 CNY
  EUR: 7.85,  // 1 EUR = 7.85 CNY
  USD: 7.25,  // 1 USD = 7.25 CNY
  GBP: 9.15,  // 1 GBP = 9.15 CNY
  THB: 0.21,  // 100 THB = 21.00 CNY
  CNY: 1.0,
};

export const ALLERGEN_RULES = {
  peanut: {
    zh: '花生',
    en: 'Peanut',
    keywords: [
      'peanut', 'peanuts', 'groundnut', 'satay', 'arachis', 'pad thai',
      'kung pao', 'kungpao',
      '花生', '花生酱', '花生碎', '沙爹', '宫保',
    ],
  },
  shellfish: {
    zh: '海鲜/贝类',
    en: 'Shellfish',
    keywords: [
      'shrimp', 'prawn', 'crab', 'lobster', 'oyster', 'clam', 'mussel',
      'scallop', 'shellfish', 'seafood', 'ebi', 'kani', 'calamari', 'squid',
      '虾', '蟹', '龙虾', '生蚝', '蛤蜊', '扇贝', '贝类', '海鲜', '鱿鱼',
    ],
  },
  gluten: {
    zh: '麸质/小麦',
    en: 'Gluten',
    keywords: [
      'wheat', 'gluten', 'barley', 'rye', 'bread', 'pasta', 'noodle',
      'ramen', 'udon', 'soy sauce', 'soysauce', 'tempura', 'flour',
      '小麦', '麸质', '面筋', '面包', '意面', '拉面', '乌冬', '面粉', '酱油', '生抽',
    ],
  },
  pork: {
    zh: '猪肉(非清真)',
    en: 'Pork(Non-Halal)',
    keywords: [
      'pork', 'bacon', 'ham', 'lard', 'tonkotsu', 'tonkatsu', 'chashu', 'prosciutto',
      'sausage', 'pepperoni', 'chorizo', 'buta',
      '猪肉', '培根', '火腿', '猪油', '豚骨', '叉烧', '五花肉', '香肠', '排骨',
    ],
  },
  dairy: {
    zh: '乳制品',
    en: 'Dairy',
    keywords: [
      'milk', 'cheese', 'cream', 'butter', 'yogurt', 'whey', 'casein', 'latte', 'dairy',
      '牛奶', '奶酪', '芝士', '奶油', '黄油', '酸奶', '乳制品', '乳酪',
    ],
  },
};

export const DISH_TRANSLATIONS = {
  'tonkotsu ramen': '豚骨拉面',
  'pad thai': '泰式炒河粉',
  'shrimp tempura': '鲜虾天妇罗',
  'satay chicken': '沙爹鸡肉串',
  'margherita pizza': '玛格丽特披萨',
  'crab omelette': '蟹肉滑蛋',
  'beef udon': '牛肉乌冬面',
  'caesar salad': '凯撒沙拉',
  'grilled salmon': '香煎三文鱼',
  'pork katsu': '炸猪排',
};

const JP_YEN_DISHES = [
  '豚骨拉面', '寿司', '刺身', '天妇罗', '寿喜烧', '大阪烧', '章鱼烧',
];

const CN_BILL_CONTEXT = [
  '合计', '总计', '实付', '应付', '小计', '发票', '小票', '账单', '人民币',
];

const CN_DISH_CONTEXT = [
  '宫保', '鱼香', '麻婆', '回锅', '红烧', '糖醋', '小笼',
];

const RESTRICTED_SIGN = /\b(?:no[\s-]*entry|do\s+not\s+enter|staff[\s-]*only)\b|禁止入内|非请勿入|禁止通行|员工专用|闲人免进/i;
const SIGN_PATTERNS = [
  {
    id: 'restricted_area',
    pattern: RESTRICTED_SIGN,
    zhTitle: '禁止通行',
    enTitle: 'No entry',
    zhSteps: '请勿进入，咨询工作人员',
    enSteps: 'Stop. Ask staff for help.',
  },
  {
    id: 'airport_gate',
    pattern: /\bterminal\b|\bt\d+\b|departures|\bgate\b|航站楼|登机口/i,
    zhTitle: '航站楼 / 登机口',
    enTitle: 'Airport gate',
    zhSteps: '核对登机牌与现场指示',
    enSteps: 'Check your boarding pass.',
  },
  {
    id: 'metro_exit',
    pattern: /\bexit\b|出口|metro|subway|transfer|换乘|\bplatform\b|站台/i,
    zhTitle: '站台 / 出口',
    enTitle: 'Platform / Exit',
    zhSteps: '核对站台与现场指示',
    enSteps: 'Check platform signs.',
  },
];

export const TECH_ERROR_DB = {
  P0300: {
    code: 'P0300',
    severity: 'error',
    zhName: 'P0300 发动机随机失火',
    enName: 'P0300 Random Misfire',
    zhRisk: '动力抖动 / 三元催化过热风险',
    enRisk: 'Rough idle / catalyst overheat risk',
    zhFix: '减速靠边，检查点火线圈与火花塞',
    enFix: 'Pull over; inspect coils & spark plugs.',
  },
  E401: {
    code: 'E401',
    severity: 'warn',
    zhName: 'E401 鉴权Token失效',
    enName: 'E401 Auth Token Expired',
    zhRisk: '端云会话鉴权被拒绝',
    enRisk: 'Session authentication rejected',
    zhFix: '刷新设备Token并校验NTP时间同步',
    enFix: 'Refresh token and verify NTP sync.',
  },
  E502: {
    code: 'E502',
    severity: 'warn',
    zhName: 'E502 网关上游超时',
    enName: 'E502 Gateway Timeout',
    zhRisk: '网关转发无响应或上行丢包',
    enRisk: 'Upstream timeout or uplink packet loss',
    zhFix: '检查Wi-Fi上行或切换5G热点重试',
    enFix: 'Check Wi-Fi uplink or switch 5G.',
  },
  OVERHEAT: {
    code: 'OVERHEAT',
    severity: 'error',
    zhName: 'OVERHEAT 设备过热告警',
    enName: 'OVERHEAT Thermal Alert',
    zhRisk: '机身温升触达保护阈值',
    enRisk: 'Device thermal limit reached',
    zhFix: '暂停高负载推流，保持散热口通畅',
    enFix: 'Pause streaming and clear air vents.',
  },
};

export const MODE_DEFINITIONS = [
  {
    id: 'menu',
    index: 0,
    shortLabel: '01 菜单',
    titleZh: '菜单汇算与忌口',
    codeLabel: '01/04 MENU',
    samples: [
      {
        id: 'menu-jpy-tonkotsu',
        label: '东京豚骨拉面 JPY',
        utterance: '翻译菜单多少钱，有没有花生或猪肉过敏原',
        ocrText: 'Tonkotsu Ramen ¥1800 (pork broth, wheat noodle, peanut oil)',
        dietaryProfile: ['peanut', 'halal'],
      },
      {
        id: 'menu-thb-padthai',
        label: '曼谷炒河粉 THB',
        utterance: '帮我看下菜单换算人民币和海鲜过敏原',
        ocrText: 'Pad Thai ฿350 (shrimp, crushed peanuts, soy sauce)',
        dietaryProfile: ['peanut', 'shellfish'],
      },
      {
        id: 'menu-gbp-salmon',
        label: '伦敦煎三文鱼 GBP',
        utterance: '这个菜单换算人民币多少钱，有乳制品吗',
        ocrText: 'Grilled Salmon £18.50 (butter cream sauce)',
        dietaryProfile: ['dairy'],
      },
    ],
  },
  {
    id: 'receipt',
    index: 1,
    shortLabel: '02 小票',
    titleZh: '小票核验与AA',
    codeLabel: '02/04 RECEIPT',
    samples: [
      {
        id: 'receipt-eur-4way',
        label: '欧洲账单 4人AA',
        utterance: '帮我核对这张小票，4个人AA每人多少',
        ocrText: 'Pasta €24.50\nSalad €8.50\nTax €3.30\nTip €3.70\nTotal €40.00',
        splitCount: 4,
      },
      {
        id: 'receipt-usd-3way',
        label: '北美小票 3人AA',
        utterance: '小票含税和小费核验，3人AA平摊',
        ocrText: 'Steak $42.00; Soup $18.00; Tax $5.40; Tip $10.60; Total $76.00',
        splitCount: 3,
      },
    ],
  },
  {
    id: 'sign',
    index: 2,
    shortLabel: '03 路牌',
    titleZh: '路牌下一步指引',
    codeLabel: '03/04 SIGN',
    samples: [
      {
        id: 'sign-t2-gate',
        label: '机场T2登机口',
        utterance: '前面路牌什么意思，登机口怎么走',
        ocrText: 'Terminal 2 Departures -> Gate B12 Security',
      },
      {
        id: 'sign-metro-exit',
        label: '地铁换乘出口',
        utterance: '地铁站台和出口往哪走',
        ocrText: 'Subway Transfer Exit C -> Platform 2',
      },
      {
        id: 'sign-staff-only',
        label: '禁入区域标识',
        utterance: '这个提示牌能不能进去',
        ocrText: 'NO ENTRY - STAFF ONLY',
      },
    ],
  },
  {
    id: 'tech',
    index: 3,
    shortLabel: '04 故障',
    titleZh: 'OBD与硬件排查',
    codeLabel: '04/04 TECH',
    samples: [
      {
        id: 'tech-p0300',
        label: 'OBD-II P0300',
        utterance: '仪表盘报故障码怎么处理',
        ocrText: 'OBD-II P0300 Check Engine Misfire',
      },
      {
        id: 'tech-e401',
        label: '鉴权码 E401',
        utterance: '设备提示 E401 错误怎么排查',
        ocrText: 'ERROR E401 AUTH TOKEN EXPIRED',
      },
      {
        id: 'tech-e502',
        label: '网关码 E502',
        utterance: '终端出现 E502 报错怎么修',
        ocrText: 'HTTP E502 UPSTREAM GATEWAY TIMEOUT',
      },
      {
        id: 'tech-overheat',
        label: '过热 OVERHEAT',
        utterance: '眼镜提示过热告警怎么处理',
        ocrText: 'WARNING OVERHEAT THERMAL LIMIT',
      },
    ],
  },
];

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function round2(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

function formatCompactNumber(num) {
  const rounded = round2(num);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0$/, '');
}

const ANSI_ESCAPE_RE = /\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\))/g;
const CONTROL_AND_BIDI_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const NUM_PATTERN_SRC = '(?:[0-9]{1,3}(?:\\.[0-9]{3})+,[0-9]{1,2}|[0-9]+,[0-9]{1,2}(?![0-9])|[0-9]+(?:,[0-9]{3})*(?:\\.[0-9]+)?)';
const PREFIX_PRICE_RE = new RegExp(`(JPY|EUR|USD|GBP|THB|CNY|RMB|US\\$|€|\\$|£|฿|¥|￥)\\s*(${NUM_PATTERN_SRC})`, 'i');
const SUFFIX_PRICE_RE = new RegExp(`(${NUM_PATTERN_SRC})\\s*(JPY|EUR|USD|GBP|THB|CNY|RMB|日元|円|欧元|美元|英镑|泰铢|人民币|yen|baht|€|\\$|£|฿|¥|￥)`, 'i');

export function sanitizeHudText(text) {
  return String(text || '')
    .replace(ANSI_ESCAPE_RE, '')
    .replace(CONTROL_AND_BIDI_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeOcrText(text) {
  let out = '';
  for (const ch of String(text || '')) {
    const code = ch.codePointAt(0);
    if (code === 0x3000) {
      out += ' ';
    } else if (code >= 0xff01 && code <= 0xff5e) {
      out += String.fromCodePoint(code - 0xfee0);
    } else if (code === 0x2212) {
      out += '-';
    } else {
      out += ch;
    }
  }
  return out;
}

function parseLocalizedNumber(raw) {
  let s = String(raw || '').trim();
  if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.includes(',')) {
    const parts = s.split(',');
    if (parts.length === 2 && parts[1].length >= 1 && parts[1].length <= 2) {
      s = `${parts[0]}.${parts[1]}`;
    } else {
      s = s.replace(/,/g, '');
    }
  }
  return Number.parseFloat(s);
}

export function isCjkChar(ch) {
  if (!ch) return false;
  const code = ch.codePointAt(0);
  return (
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0x3000 && code <= 0x303f) ||
    (code >= 0xff00 && code <= 0xffef) ||
    (code >= 0x3040 && code <= 0x30ff) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff)
  );
}

function isZeroWidthCode(code) {
  return (
    (code >= 0x0300 && code <= 0x036f) ||
    (code >= 0x1ab0 && code <= 0x1aff) ||
    (code >= 0x1dc0 && code <= 0x1dff) ||
    (code >= 0x20d0 && code <= 0x20ff) ||
    (code >= 0xfe20 && code <= 0xfe2f) ||
    (code >= 0x200b && code <= 0x200f) ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069) ||
    (code >= 0xfe00 && code <= 0xfe0f) ||
    code === 0xfeff
  );
}

export function charDisplayWidth(ch) {
  if (!ch) return 0;
  const code = ch.codePointAt(0);
  if (isZeroWidthCode(code)) return 0;
  if (
    isCjkChar(ch) ||
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0x33ff) ||
    (code >= 0x20000 && code <= 0x2fa1f) ||
    (code >= 0x2600 && code <= 0x27bf) ||
    code >= 0x1f300
  ) {
    return 2;
  }
  return 1;
}

export function lineDisplayWidth(text) {
  let units = 0;
  for (const ch of String(text || '')) {
    units += charDisplayWidth(ch);
  }
  return units;
}

export function wrapLineToBudget(text, maxUnits = HUD_LIMITS.MAX_DISPLAY_UNITS) {
  const cleaned = sanitizeHudText(text);
  if (!cleaned) return [];

  const lines = [];
  let current = '';
  let currentUnits = 0;

  for (const ch of cleaned) {
    const w = charDisplayWidth(ch);
    if (w === 0) {
      if (current) current += ch;
      continue;
    }
    if (currentUnits + w > maxUnits) {
      lines.push(current.trimEnd());
      current = ch === ' ' ? '' : ch;
      currentUnits = ch === ' ' ? 0 : w;
    } else {
      current += ch;
      currentUnits += w;
    }
  }

  if (current.trim()) {
    lines.push(current.trimEnd());
  }
  return lines;
}

export function truncateLineToBudget(text, maxUnits = HUD_LIMITS.MAX_DISPLAY_UNITS) {
  const raw = sanitizeHudText(text);
  if (lineDisplayWidth(raw) <= maxUnits) {
    return raw;
  }
  let out = '';
  let units = 0;
  for (const ch of raw) {
    const w = charDisplayWidth(ch);
    if (w === 0) {
      if (out) out += ch;
      continue;
    }
    if (units + w > maxUnits - 2) {
      return `${out.trimEnd()}..`;
    }
    out += ch;
    units += w;
  }
  return out;
}

export function clampTtsSummary(text, lang = 'zh') {
  const cleaned = sanitizeHudText(text);
  if (!cleaned) {
    return lang === 'en' ? 'Done.' : '已完成。';
  }
  const cps = Array.from(cleaned);
  let cjkCount = 0;
  for (const ch of cps) {
    if (isCjkChar(ch)) cjkCount += 1;
  }
  if (cjkCount > cps.length * 0.3) {
    if (cps.length <= HUD_LIMITS.MAX_ZH_TTS_CHARS) return cleaned;
    return `${cps.slice(0, HUD_LIMITS.MAX_ZH_TTS_CHARS - 1).join('').replace(/[，,、\s]+$/, '')}。`;
  }
  let out = cleaned;
  const words = out.split(' ').filter(Boolean);
  if (words.length > HUD_LIMITS.MAX_EN_TTS_WORDS) {
    out = `${words.slice(0, HUD_LIMITS.MAX_EN_TTS_WORDS).join(' ').replace(/[,;:]+$/, '')}.`;
  }
  const outCps = Array.from(out);
  if (outCps.length > HUD_LIMITS.MAX_EN_TTS_CHARS) {
    out = `${outCps.slice(0, HUD_LIMITS.MAX_EN_TTS_CHARS - 1).join('').replace(/[,;:\s]+$/, '')}.`;
  }
  return out;
}

export function estimateTtsSeconds(text) {
  const raw = sanitizeHudText(text);
  if (!raw) return 0.8;
  const cps = Array.from(raw);
  let cjkCount = 0;
  for (const ch of cps) {
    if (isCjkChar(ch)) cjkCount += 1;
  }
  if (cjkCount > cps.length * 0.3) {
    return round2(Math.max(0.8, cps.length / 4.5));
  }
  const words = raw.split(/\s+/).filter(Boolean);
  return round2(Math.max(0.8, words.length / 2.3, cps.length / 14.0));
}

export function formatHudFrame(rawLines, rawTts, lang = 'zh') {
  const wrapped = [];
  for (const raw of rawLines || []) {
    if (!raw || !String(raw).trim()) continue;
    const parts = wrapLineToBudget(String(raw), HUD_LIMITS.MAX_DISPLAY_UNITS);
    for (const part of parts) {
      wrapped.push(part);
    }
  }

  let bounded = wrapped.length > 0 ? wrapped : ['GlanceMate 就绪'];
  if (bounded.length > HUD_LIMITS.MAX_LINES) {
    bounded = bounded.slice(0, HUD_LIMITS.MAX_LINES);
  }

  const finalLines = bounded.map((line) =>
    truncateLineToBudget(line, HUD_LIMITS.MAX_DISPLAY_UNITS),
  );
  const ttsSummary = clampTtsSummary(rawTts, lang);

  let maxDisplayUnits = 0;
  for (const line of finalLines) {
    const w = lineDisplayWidth(line);
    if (w > maxDisplayUnits) maxDisplayUnits = w;
  }

  const estimatedTtsSeconds = estimateTtsSeconds(ttsSummary);
  const withinHudBudget =
    finalLines.length <= HUD_LIMITS.MAX_LINES &&
    maxDisplayUnits <= HUD_LIMITS.MAX_DISPLAY_UNITS &&
    estimatedTtsSeconds <= HUD_LIMITS.MAX_TTS_SECONDS;

  return {
    lines: finalLines,
    ttsSummary,
    metrics: {
      lineCount: finalLines.length,
      maxDisplayUnits,
      estimatedTtsSeconds,
      withinHudBudget,
    },
  };
}

function normalizeCurrency(token, amount = 0) {
  const t = String(token || '').trim().toUpperCase();
  if (t === 'JPY' || t === '日元' || t === '円' || t === 'YEN') return 'JPY';
  if (t === 'EUR' || t === '欧元' || t === '€') return 'EUR';
  if (t === 'USD' || t === '美元' || t === 'US$' || t === '$') return 'USD';
  if (t === 'GBP' || t === '英镑' || t === '£') return 'GBP';
  if (t === 'THB' || t === '泰铢' || t === '฿' || t === 'BAHT') return 'THB';
  if (t === '¥' || t === '￥') return amount >= 200 ? 'JPY' : 'CNY';
  return 'CNY';
}

function disambiguateYuanSymbol(text, symbolIndex, amount) {
  const lineStart = text.lastIndexOf('\n', symbolIndex - 1) + 1;
  const prefix = text.slice(lineStart, symbolIndex).replace(/\s+/g, '');

  if (prefix.slice(-4).includes('日元') || prefix.endsWith('円')) return 'JPY';
  if (CN_BILL_CONTEXT.some((mark) => prefix.includes(mark))) return 'CNY';
  if (CN_DISH_CONTEXT.some((dish) => prefix.includes(dish))) return 'CNY';
  if (JP_YEN_DISHES.some((dish) => prefix.includes(dish))) return 'JPY';

  let i = symbolIndex - 1;
  while (i >= 0 && (text[i] === ' ' || text[i] === '\t')) i -= 1;
  if (i >= 0) {
    const code = text.codePointAt(i);
    if (code >= 0x4e00 && code <= 0x9fff) return 'CNY';
  }
  return amount >= 200 ? 'JPY' : 'CNY';
}

export function detectCurrencyAndAmount(text) {
  const input = normalizeOcrText(text);
  const prefixMatch = input.match(PREFIX_PRICE_RE);
  if (prefixMatch) {
    const rawCur = prefixMatch[1];
    const amount = parseLocalizedNumber(prefixMatch[2]);
    if (rawCur === '¥' || rawCur === '￥') {
      return {
        currency: disambiguateYuanSymbol(input, prefixMatch.index || 0, amount),
        amount,
      };
    }
    return { currency: normalizeCurrency(rawCur, amount), amount };
  }

  const suffixMatch = input.match(SUFFIX_PRICE_RE);
  if (suffixMatch) {
    const amount = parseLocalizedNumber(suffixMatch[1]);
    const rawCur = suffixMatch[2];
    if (rawCur === '¥' || rawCur === '￥') {
      const symPos = (suffixMatch.index || 0) + suffixMatch[0].length - rawCur.length;
      return {
        currency: disambiguateYuanSymbol(input, symPos, amount),
        amount,
      };
    }
    return { currency: normalizeCurrency(rawCur, amount), amount };
  }

  return { currency: null, amount: null };
}

export function convertToCny(amount, currency) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  const key = String(currency || 'CNY').toUpperCase();
  const rate = Object.prototype.hasOwnProperty.call(FX_TO_CNY, key) ? FX_TO_CNY[key] : 1.0;
  return round2(num * rate);
}

export function detectAllergens(text, dietaryProfile = []) {
  const lowered = normalizeOcrText(text).toLowerCase();
  const dehyphen = lowered.replace(/[-_]+/g, ' ');
  const profileSet = new Set(
    (dietaryProfile || []).map((p) => String(p).toLowerCase().trim()),
  );
  const hits = [];

  for (const [key, rule] of Object.entries(ALLERGEN_RULES)) {
    let matched = false;
    for (const kw of rule.keywords) {
      if (/[a-z]/.test(kw)) {
        const re = new RegExp(`\\b${escapeRegExp(kw)}s?\\b`, 'i');
        if (re.test(lowered) || (dehyphen !== lowered && re.test(dehyphen))) {
          matched = true;
          break;
        }
      } else if (lowered.includes(kw)) {
        matched = true;
        break;
      }
    }
    if (matched) {
      hits.push({
        key,
        zh: rule.zh,
        en: rule.en,
        inUserProfile: profileSet.has(key) || (profileSet.has('halal') && key === 'pork'),
      });
    }
  }
  return hits;
}

export function translateDishName(text) {
  const lowered = normalizeOcrText(text).toLowerCase();
  for (const [enName, zhName] of Object.entries(DISH_TRANSLATIONS)) {
    if (lowered.includes(enName)) return zhName;
  }
  return null;
}

export function auditReceipt(text, explicitSplitCount = null) {
  const input = normalizeOcrText(text);
  const detected = detectCurrencyAndAmount(input);
  const currency = detected.currency || 'USD';

  let splitCount = Number.isFinite(Number(explicitSplitCount)) && Number(explicitSplitCount) >= 1
    ? Math.min(50, Math.floor(Number(explicitSplitCount)))
    : null;
  if (splitCount == null) {
    const splitRe =
      /(?:split(?:\s+\w+){0,3}\s+(?:by|between)|divide(?:\s+\w+){0,3}\s+by)\s*(\d+)|(\d+)\s*(?:people|persons|ways|个人|人分|人AA|人(?![民员类]))/gi;
    let mSplit;
    while ((mSplit = splitRe.exec(input)) !== null) {
      const numStr = mSplit[1] || mSplit[2];
      if (!numStr) continue;
      const parsed = Number.parseInt(numStr, 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 50) {
        splitCount = parsed;
        break;
      }
    }
  }
  if (!splitCount || splitCount < 1) splitCount = 1;

  let tax = 0;
  let tip = 0;
  let explicitTotal = null;
  const items = [];
  const currencyTokenRe = /(?:JPY|EUR|USD|GBP|THB|CNY|RMB|日元|円|欧元|美元|英镑|泰铢|人民币|€|\$|£|฿|¥|￥)/i;
  const splitCmdRe = /(?:\bsplit\b|\bdivide\b|(?<![A-Za-z])AA(?![A-Za-z])|平摊|人均|几个人分|每人)/i;
  const tenderLineRe = /^\s*(?:cash|paid|tender(?:ed)?|change|visa|mastercard|amex|card|auth|approval|现金|实收|找零|刷卡)\b/i;
  const metaLineRe = /^\s*(?:table|tbl|seat|guests?|party|pax|covers?|order\s*(?:#|no\.?|id|\d)|check\s*#|receipt\s*#|invoice\s*#|date|time|tel|phone|fax|temp(?:erature)?|server|cashier|clerk|station|桌号|人数|单号|订单|日期|时间|电话)\b/i;
  const tempUnitRe = /(?:°\s*[CF]|℃|℉)\s*$/i;
  const dateTimePhoneRe = /(?:\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b|\b\d{1,2}:\d{2}(?::\d{2})?\b|\b\d{2,4}-\d{3,4}-\d{4}\b)/;
  const discountRe = /\b(?:discount|coupon|promo|voucher|rebate|off)\b|折扣|优惠|减免|满减/i;
  const unitTailSrc = '(?:\\s*(?:JPY|EUR|USD|GBP|THB|CNY|RMB|日元|円|欧元|美元|英镑|泰铢|人民币|元|yen|baht|€|\\$|£|฿|¥|￥))?';
  const endNumRe = new RegExp(`(-\\s*)?(?:(?:JPY|EUR|USD|GBP|THB|CNY|RMB|US\\$|€|\\$|£|฿|¥|￥)\\s*(-\\s*)?)?(${NUM_PATTERN_SRC})${unitTailSrc}\\s*$`, 'i');
  const inlineNumRe = new RegExp(`(-\\s*)?(?:JPY|EUR|USD|GBP|THB|CNY|RMB|US\\$|€|\\$|£|฿|¥|￥)\\s*(-\\s*)?(${NUM_PATTERN_SRC})`, 'i');
  const stripLabelRe = new RegExp(`(?:-\\s*)?(?:JPY|EUR|USD|GBP|THB|CNY|RMB|US\\$|€|\\$|£|฿|¥|￥)?\\s*(?:-\\s*)?${NUM_PATTERN_SRC}${unitTailSrc}\\s*$`, 'i');

  const rawLines = input.split(/[\n;]+/);
  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (tenderLineRe.test(line) || tempUnitRe.test(line)) continue;
    const hasLineCurrency = currencyTokenRe.test(line);
    if (!hasLineCurrency && (metaLineRe.test(line) || dateTimePhoneRe.test(line))) continue;
    if (splitCmdRe.test(line) && !hasLineCurrency && !/\btotal\b|合计|总计|实付|\btax\b|\btip\b/i.test(line)) {
      continue;
    }

    let mNum = line.match(endNumRe);
    if (!mNum) {
      mNum = line.match(inlineNumRe);
    }
    if (!mNum) continue;

    const isNegative = Boolean(mNum[1] || mNum[2]);
    const val = parseLocalizedNumber(mNum[3]);
    const lowerLine = line.toLowerCase();

    if (/\bsub[\s-]*total\b|小计/.test(lowerLine)) {
      continue;
    } else if (/\btax\b|\bvat\b|消费税|税费/.test(lowerLine)) {
      tax += val;
    } else if (/\btip\b|\bgratuity\b|\bservice\b|小费|服务费/.test(lowerLine)) {
      tip += val;
    } else if (/\btotal\b|合计|总计|实付/.test(lowerLine) && !discountRe.test(line)) {
      explicitTotal = val;
    } else {
      const signedVal = isNegative || discountRe.test(line) ? -Math.abs(val) : val;
      const label = line
        .replace(stripLabelRe, '')
        .replace(/^[\s:-]+|[\s:-]+$/g, '');
      items.push({ label: label || 'Item', amount: signedVal });
    }
  }

  const itemsSum = round2(items.reduce((acc, item) => acc + item.amount, 0));
  const computedTotal =
    items.length > 0 ? round2(itemsSum + tax + tip) : explicitTotal || 0;
  const total = explicitTotal !== null ? explicitTotal : computedTotal;
  const discrepancy =
    explicitTotal !== null && items.length > 0
      ? round2(explicitTotal - computedTotal)
      : 0;

  const perPersonOrig = round2(total / splitCount);
  const totalCny = convertToCny(total, currency);
  const perPersonCny = round2(totalCny / splitCount);

  return {
    currency,
    hasCurrency: Boolean(detected.currency),
    hasTotal: explicitTotal !== null,
    itemCount: items.length,
    itemsSum,
    tax: round2(tax),
    tip: round2(tip),
    total: round2(total),
    totalCny,
    splitCount,
    perPersonOrig,
    perPersonCny,
    discrepancy,
  };
}

export function analyzeRoadSign(utterance = '', ocrText = '', lang = 'zh') {
  const normUtt = normalizeOcrText(utterance);
  const normOcr = normalizeOcrText(ocrText);
  const combined = `${normUtt} ${normOcr}`.trim();
  let matched = null;
  for (const entry of SIGN_PATTERNS) {
    if (entry.pattern.test(combined)) {
      matched = entry;
      break;
    }
  }

  const info = matched || {
    id: 'general_sign',
    zhTitle: '方向未确认',
    enTitle: 'Direction unknown',
    zhSteps: '请重新对准路牌或询问',
    enSteps: 'Rescan or ask for help.',
  };
  const isRestricted = info.id === 'restricted_area';
  const source = normOcr.trim() || normUtt;
  const targets = [];
  if (!isRestricted) {
    const target = /\b(gate|exit|platform)\s*([a-z]?\d{1,4}[a-z]?|[a-z])\b/gi;
    let match;
    while ((match = target.exec(source)) && targets.length < 2) {
      const label = match[1][0].toUpperCase() + match[1].slice(1).toLowerCase();
      targets.push(label + ' ' + match[2].toUpperCase());
    }
  }
  const targetTag = targets.join(' / ');
  const badge = isRestricted ? '[WARN]' : '[NAV]';
  const severity = isRestricted ? 'warn' : 'info';
  const rawLines = lang === 'en'
    ? [badge + ' ' + info.enTitle, targetTag, 'Next: ' + info.enSteps]
    : [badge + ' ' + info.zhTitle, targetTag, '下一步: ' + info.zhSteps];

  const rawTts =
    lang === 'en'
      ? `${info.enTitle}. ${info.enSteps}`
      : `${info.zhTitle}：${info.zhSteps}`;

  return {
    badge,
    severity,
    hud: formatHudFrame(rawLines, rawTts, lang),
    details: {
      signType: info.id,
      targetTag: targetTag || null,
      restricted: isRestricted,
      nextStepZh: info.zhSteps,
      nextStepEn: info.enSteps,
    },
  };
}

export function diagnoseTechError(utterance = '', ocrText = '', lang = 'zh') {
  const combined = normalizeOcrText(`${utterance} ${ocrText}`).trim();
  const upper = combined.toUpperCase();

  let hitCode = null;
  for (const code of Object.keys(TECH_ERROR_DB)) {
    const codeRe = new RegExp(`(?:^|[^A-Z0-9])${escapeRegExp(code)}(?:$|[^A-Z0-9])`);
    if (codeRe.test(upper)) {
      hitCode = code;
      break;
    }
  }
  if (!hitCode && /过热|温度过高|高温|thermal/i.test(combined)) {
    hitCode = 'OVERHEAT';
  }

  const info = hitCode
    ? TECH_ERROR_DB[hitCode]
    : {
        code: 'GENERAL',
        severity: 'warn',
        zhName: '设备故障快速排查',
        enName: 'Hardware Diagnostic',
        zhRisk: '未匹配具体故障码，先做基础排查',
        enRisk: 'No exact code; run baseline check',
        zhFix: '先查供电与网络上行，再重启模块',
        enFix: 'Check power/uplink then restart.',
      };

  const badge = info.severity === 'error' ? '[ERR]' : '[WARN]';
  const rawLines =
    lang === 'en'
      ? [
          `${badge} ${info.enName}`,
          `Risk: ${info.enRisk}`,
          `Fix: ${info.enFix}`,
          'DB: P0300 / E401 / E502 / OVERHEAT',
        ]
      : [
          `${badge} ${info.zhName}`,
          `风险: ${info.zhRisk}`,
          `处置: ${info.zhFix}`,
          '离线库: P0300/E401/E502/OVERHEAT',
        ];

  const rawTts =
    lang === 'en'
      ? `${info.enName}. ${info.enFix}`
      : `${info.zhName}，建议：${info.zhFix}`;

  return {
    badge,
    severity: info.severity,
    hud: formatHudFrame(rawLines, rawTts, lang),
    details: {
      errorCode: info.code,
      diagnostic: info,
    },
  };
}

export function analyzeMenuAndAllergens(
  utterance = '',
  ocrText = '',
  dietaryProfile = [],
  lang = 'zh',
) {
  const cleanOcr = String(ocrText || '').trim();
  const combined = `${cleanOcr} ${utterance}`.trim();
  let detected = cleanOcr ? detectCurrencyAndAmount(cleanOcr) : { currency: null, amount: null };
  if (!detected.currency || !Number.isFinite(detected.amount)) {
    detected = detectCurrencyAndAmount(utterance);
  }
  if (!detected.currency || !Number.isFinite(detected.amount)) {
    detected = detectCurrencyAndAmount(combined);
  }
  const allergens = detectAllergens(cleanOcr || utterance, dietaryProfile);
  const dishZh = translateDishName(combined);
  const { currency, amount } = detected;
  if (!currency || !Number.isFinite(amount)) {
    const retry = lang === 'en' ? 'Rescan price and currency.' : '请对准价格和币种重试';
    const tags = allergens.map((a) => lang === 'en' ? a.en : a.zh).join('/');
    const warning = lang === 'en' ? 'Price unknown' : '未识别价格';
    return {
      badge: '[WARN]',
      severity: 'warn',
      hud: formatHudFrame(['[WARN] ' + warning, retry, tags], [warning, tags, retry].join(' '), lang),
      details: { currency: null, amount: null, cnyAmount: null, dishZh, allergens },
    };
  }
  const cnyAmount = convertToCny(amount, currency);

  const fxUnit = currency === 'JPY' || currency === 'THB' ? 100 : 1;
  const fxSample = convertToCny(fxUnit, currency).toFixed(2);
  const amountStr = formatCompactNumber(amount);
  const hasAllergens = allergens.length > 0;
  const badge = hasAllergens ? '[WARN]' : '[OK]';
  const severity = hasAllergens ? 'warn' : 'ok';

  let rawLines;
  let rawTts;

  if (lang === 'en') {
    const title = dishZh ? `${dishZh} | ${currency} ${amountStr}` : `Menu ${currency} ${amountStr}`;
    const priceLine = `FX: ${currency} ${amountStr} = CNY ${cnyAmount.toFixed(2)}`;
    const tags = allergens.slice(0, 3).map((a) => a.en).join('/');
    const warnLine = hasAllergens ? `[WARN] Contains: ${tags}` : '[OK] Verify ingredients';
    const rateLine = `Rate: ${fxUnit}${currency}=CNY ${fxSample} | Offline`;
    rawLines = [title, priceLine, warnLine, rateLine];
    rawTts = hasAllergens
      ? `${amountStr} ${currency} is ${cnyAmount.toFixed(1)} CNY. Warning: ${tags}.`
      : `${amountStr} ${currency} is ${cnyAmount.toFixed(1)} CNY. Check ingredients.`;
  } else {
    const title = dishZh || '菜品速译与汇算';
    const headline = `${title} | ${currency} ${amountStr} ≈ ¥${cnyAmount.toFixed(2)}`;
    const tags = allergens.slice(0, 3).map((a) => a.zh).join('+');
    const warnLine = hasAllergens ? `[WARN] 含${tags}` : '[OK] 未检出5大常见过敏原';
    const rateLine = `汇率: ${fxUnit}${currency}=¥${fxSample} | 本地离线`;
    const actionLine = hasAllergens
      ? '建议: 确认配料或换无敏替代菜'
      : '请向店员核实配料';
    rawLines = [headline, warnLine, rateLine, actionLine];
    rawTts = hasAllergens
      ? `${title}，${amountStr}${currency}约合人民币${cnyAmount.toFixed(1)}元，注意含${tags}。`
      : `${title}，${amountStr}${currency}约合人民币${cnyAmount.toFixed(1)}元，未检出常见过敏原。`;
  }

  return {
    badge,
    severity,
    hud: formatHudFrame(rawLines, rawTts, lang),
    details: {
      currency,
      amount,
      cnyAmount,
      dishZh,
      allergens,
    },
  };
}

export function analyzeReceiptSplit(
  utterance = '',
  ocrText = '',
  splitCount = null,
  lang = 'zh',
) {
  const combined = `${ocrText}\n${utterance}`.trim();
  const audit = auditReceipt(combined, splitCount);
  if (!audit.hasCurrency || (!audit.itemCount && !audit.hasTotal) ||
      ![audit.total, audit.totalCny, audit.discrepancy, audit.splitCount].every(Number.isFinite)) {
    const retry = lang === 'en' ? 'Rescan total and currency.' : '请对准小票金额和币种重试';
    return {
      badge: '[WARN]', severity: 'warn',
      hud: formatHudFrame(['[WARN]', retry], retry, lang),
      details: { total: null, currency: null, splitCount: audit.splitCount },
    };
  }
  const verified = audit.hasTotal && audit.itemCount > 0;
  const hasDiff = Math.abs(audit.discrepancy) >= 0.01;
  const badge = hasDiff || !verified ? '[WARN]' : '[OK]';
  const severity = hasDiff || !verified ? 'warn' : 'ok';

  const fxUnit = audit.currency === 'JPY' || audit.currency === 'THB' ? 100 : 1;
  const fxSample = convertToCny(fxUnit, audit.currency).toFixed(2);

  let rawLines;
  let rawTts;

  if (lang === 'en') {
    rawLines = [
      `Total: ${audit.currency} ${audit.total.toFixed(2)} (CNY ${audit.totalCny.toFixed(2)})`,
      `${audit.splitCount}P AA: ${audit.currency} ${audit.perPersonOrig.toFixed(2)} (CNY ${audit.perPersonCny.toFixed(2)})`,
      `Tax ${audit.tax.toFixed(2)} | Tip ${audit.tip.toFixed(2)}`,
      hasDiff
        ? `[WARN] Diff: ${audit.discrepancy.toFixed(2)} ${audit.currency}`
        : `[OK] Audit matched | ${fxUnit}${audit.currency}=¥${fxSample}`,
    ];
    rawTts = `Total ${audit.total.toFixed(2)} ${audit.currency}, ${audit.totalCny.toFixed(1)} CNY. Split ${audit.splitCount} ways is ${audit.perPersonCny.toFixed(1)} CNY each.`;
  } else {
    rawLines = [
      `账单合计: ${audit.currency} ${audit.total.toFixed(2)} ≈ ¥${audit.totalCny.toFixed(2)}`,
      `${audit.splitCount}人AA: ${audit.currency}${audit.perPersonOrig.toFixed(2)}/人 (¥${audit.perPersonCny.toFixed(2)})`,
      `税费 ${audit.tax.toFixed(2)} | 小费 ${audit.tip.toFixed(2)}`,
      hasDiff
        ? `[WARN] 核对差额: ${audit.discrepancy.toFixed(2)} ${audit.currency}`
        : `[OK] 账目吻合 | ${fxUnit}${audit.currency}=¥${fxSample}`,
    ];
    rawTts = `账单总计${audit.total.toFixed(2)}${audit.currency}，约合${audit.totalCny.toFixed(1)}元，${audit.splitCount}人AA每人${audit.perPersonCny.toFixed(1)}元。`;
  }

  if (!verified) {
    rawLines[3] = lang === 'en' ? '[WARN] Cannot verify total' : '[WARN] 缺少明细或合计，未核对';
  }
  if (!verified || hasDiff) {
    rawLines.unshift(rawLines.pop());
    rawTts = (lang === 'en' ? 'Check the bill. ' : '请核对账单。') + rawTts;
  }
  return {
    badge,
    severity,
    hud: formatHudFrame(rawLines, rawTts, lang),
    details: audit,
  };
}

export function createBargeInState() {
  return {
    paused: false,
    turnStatus: 'LIVE',
    interruptedCount: 0,
    lastAction: 'init',
  };
}

export function applyBargeInAction(prevState, action = 'toggle') {
  const base = prevState && typeof prevState === 'object' ? prevState : createBargeInState();
  const normalized = String(action || 'toggle').toLowerCase();
  const prevPaused = Boolean(base.paused);
  const prevCount =
    Number.isFinite(Number(base.interruptedCount)) && Number(base.interruptedCount) >= 0
      ? Math.floor(Number(base.interruptedCount))
      : 0;

  let nextPaused = prevPaused;
  let lastAction = normalized;

  if (
    normalized === 'pause' ||
    normalized === 'barge_in' ||
    normalized === 'interrupt'
  ) {
    nextPaused = true;
    lastAction = 'barge_in';
  } else if (normalized === 'resume' || normalized === 'continue') {
    nextPaused = false;
    lastAction = 'resume';
  } else {
    nextPaused = !prevPaused;
    lastAction = nextPaused ? 'barge_in' : 'resume';
  }

  return {
    paused: nextPaused,
    turnStatus: nextPaused ? 'PAUSED' : 'LIVE',
    interruptedCount: nextPaused && !prevPaused ? prevCount + 1 : prevCount,
    lastAction,
  };
}

export function detectLanguage(utterance = '', ocrText = '') {
  const sample = String(utterance || '');
  let cjkCount = 0;
  for (const ch of sample) {
    const code = ch.codePointAt(0);
    if (code >= 0x4e00 && code <= 0x9fff) cjkCount += 1;
  }
  if (cjkCount >= 2) return 'zh';
  if (cjkCount === 0 && ocrText) {
    let ocrCjk = 0;
    for (const ch of String(ocrText)) {
      const code = ch.codePointAt(0);
      if (code >= 0x4e00 && code <= 0x9fff) ocrCjk += 1;
    }
    if (ocrCjk > 4 && sample.trim().length < 6) return 'zh';
  }
  return sample.trim().length === 0 ? 'zh' : 'en';
}

export function classifyIntent(utterance = '', ocrText = '') {
  const utt = normalizeOcrText(utterance);
  const ocr = normalizeOcrText(ocrText);
  const combined = `${utt} ${ocr}`.trim();

  if (/打断|插话|暂停播报|别说了|停一下|闭嘴|\bbarge[\s-]?in\b|\binterrupt\b|\bstop talking\b|\bpause\b/i.test(utt)) {
    return 'barge_in_pause';
  }
  if (/恢复播报|继续播报|继续说|\bresume\b|\bcontinue\b/i.test(utt)) {
    return 'barge_in_resume';
  }

  if (RESTRICTED_SIGN.test(combined)) return 'sign';

  const ruleGroups = {
    receipt: [
      [/\breceipt\b|\bbill\b|\binvoice\b|小票|账单|买单|结账|发票|明细/i, 3.0],
      [/\bsplit\b|\bper person\b|\bdivide by\b|(?<![A-Za-z])AA(?![A-Za-z])|平摊|人均|几个人分|每人/i, 4.0],
      [/\btip\b|\bgratuity\b|\btax\b|\bvat\b|小费|服务费|税费|消费税/i, 2.2],
    ],
    menu: [
      [/\bmenu\b|\bdish\b|\bprice\b|\bhow much\b|菜单|点菜|点餐|多少钱|汇率|换算|折合人民币/i, 2.8],
      [/\ballerg|\bpeanut|\bshellfish|\bseafood|\bhalal|\bgluten|\bpork|\bdairy|过敏|花生|海鲜|贝类|虾|蟹|清真|麸质|猪肉|乳制品|忌口/i, 3.2],
      [/(JPY|EUR|USD|GBP|THB|日元|欧元|美元|英镑|泰铢|¥|￥|€|\$|£|฿)/i, 1.6],
    ],
    sign: [
      [/\bsign\b|\bexit\b|\bplatform\b|\bgate\b|\bsubway\b|\bmetro\b|\bairport\b|\btransfer\b|\bterminal\b|路牌|指示牌|站台|出口|登机口|地铁|换乘|机场|怎么走|往哪走|航站楼|禁止入内|staff only|no entry/i, 3.2],
    ],
    tech: [
      [/\berror\b|\bfault\b|\bwarning\b|\bobd\b|\boverheat\b|\bE\d{3,4}\b|\bP0\d{3}\b|报错|错误码|故障|仪表盘|告警|怎么修|排查|过热/i, 3.6],
    ],
  };

  const uttScores = { menu: 0, receipt: 0, sign: 0, tech: 0 };
  const ocrScores = { menu: 0, receipt: 0, sign: 0, tech: 0 };

  for (const [modeKey, rules] of Object.entries(ruleGroups)) {
    for (const [re, weight] of rules) {
      if (re.test(utt)) {
        uttScores[modeKey] += weight * 1.4;
      } else if (ocr && re.test(ocr)) {
        ocrScores[modeKey] += weight;
      }
    }
  }

  const maxUtt = Math.max(uttScores.menu, uttScores.receipt, uttScores.sign, uttScores.tech);
  const ocrCap = maxUtt >= 3.0 ? 2.2 : 6.0;
  const scores = {
    menu: uttScores.menu + Math.min(ocrScores.menu, ocrCap),
    receipt: uttScores.receipt + Math.min(ocrScores.receipt, ocrCap),
    sign: uttScores.sign + Math.min(ocrScores.sign, ocrCap),
    tech: uttScores.tech + Math.min(ocrScores.tech, ocrCap),
  };

  if (/(?<![A-Za-z])AA(?![A-Za-z])|平摊|每人/.test(utt)) {
    scores.receipt += 4.0;
  }

  let bestMode = 'menu';
  let bestScore = -1;
  for (const mode of ['receipt', 'tech', 'sign', 'menu']) {
    if (scores[mode] > bestScore) {
      bestScore = scores[mode];
      bestMode = mode;
    }
  }
  return bestScore > 0 ? bestMode : 'menu';
}

export function buildPausedOverlay(baseResult, bargeInState, lang = 'zh') {
  const savedHeadline =
    (baseResult && baseResult.hud && baseResult.hud.lines && baseResult.hud.lines[0]) ||
    '镜译通 GlanceMate';
  const rawCount = bargeInState && typeof bargeInState === 'object' ? Number(bargeInState.interruptedCount) : 1;
  const count = Number.isFinite(rawCount) && rawCount >= 1 ? Math.floor(rawCount) : 1;

  const rawLines =
    lang === 'en'
      ? [
          '[PAUSED] Voice Barge-In Active',
          truncateLineToBudget(`Held: ${savedHeadline}`),
          `Interrupts: #${count}`,
          'Press Back to resume',
        ]
      : [
          '[PAUSED] 语音播报已打断暂停',
          truncateLineToBudget(`挂起: ${savedHeadline}`),
          `打断次数: #${count}`,
          '按返回键恢复原内容',
        ];

  const rawTts =
    lang === 'en' ? 'Playback paused. Listening now.' : '已打断播报，等待指令。';

  return {
    ...baseResult,
    badge: '[PAUSED]',
    severity: 'paused',
    paused: true,
    bargeIn: bargeInState,
    hud: formatHudFrame(rawLines, rawTts, lang),
  };
}

export function evaluateQuery(params = {}) {
  const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  const safeParams = params && typeof params === 'object' ? params : {};
  const utterance = String(safeParams.utterance || '').slice(0, 1000);
  const ocrText = String(safeParams.ocrText || safeParams.ocr_text || '').slice(0, 4000);
  const dietaryProfile = Array.isArray(safeParams.dietaryProfile) ? safeParams.dietaryProfile.slice(0, 20) : [];
  const splitCount = safeParams.splitCount != null ? safeParams.splitCount : null;
  const lang = safeParams.lang || detectLanguage(utterance, ocrText);

  let bargeInState =
    safeParams.bargeIn && typeof safeParams.bargeIn === 'object'
      ? {
          ...createBargeInState(),
          ...safeParams.bargeIn,
          paused: Boolean(safeParams.bargeIn.paused),
          interruptedCount:
            Number.isFinite(Number(safeParams.bargeIn.interruptedCount)) &&
            Number(safeParams.bargeIn.interruptedCount) >= 0
              ? Math.floor(Number(safeParams.bargeIn.interruptedCount))
              : 0,
        }
      : createBargeInState();
  const requestedMode = typeof safeParams.mode === 'string' ? safeParams.mode.toLowerCase() : null;
  let mode = MODE_DEFINITIONS.some((m) => m.id === requestedMode) ? requestedMode : null;

  const detectedIntent = classifyIntent(utterance, ocrText);
  if (detectedIntent === 'barge_in_pause') {
    bargeInState = applyBargeInAction(bargeInState, 'barge_in');
    if (!mode) mode = 'menu';
  } else if (detectedIntent === 'barge_in_resume') {
    bargeInState = applyBargeInAction(bargeInState, 'resume');
    if (!mode) mode = 'menu';
  } else if (!mode) {
    mode = detectedIntent;
  }

  const modeDef =
    MODE_DEFINITIONS.find((m) => m.id === mode) || MODE_DEFINITIONS[0];

  let result;
  if (modeDef.id === 'receipt') {
    result = analyzeReceiptSplit(utterance, ocrText, splitCount, lang);
  } else if (modeDef.id === 'sign') {
    result = analyzeRoadSign(utterance, ocrText, lang);
  } else if (modeDef.id === 'tech') {
    result = diagnoseTechError(utterance, ocrText, lang);
  } else {
    result = analyzeMenuAndAllergens(utterance, ocrText, dietaryProfile, lang);
  }

  const t1 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  const latencyMs = round2(Math.max(0.1, t1 - t0));

  const assembled = {
    mode: modeDef.id,
    modeIndex: modeDef.index,
    modeLabel: modeDef.titleZh,
    modeCode: modeDef.codeLabel,
    language: lang,
    badge: result.badge,
    severity: result.severity,
    paused: Boolean(bargeInState.paused),
    bargeIn: bargeInState,
    hud: result.hud,
    details: result.details,
    latencyMs,
  };

  if (bargeInState.paused) {
    return buildPausedOverlay(assembled, bargeInState, lang);
  }
  return assembled;
}

export function evaluatePreset(modeIndex = 0, sampleIndex = 0, bargeInState = null) {
  const safeModeIdx = ((modeIndex % MODE_DEFINITIONS.length) + MODE_DEFINITIONS.length) % MODE_DEFINITIONS.length;
  const modeDef = MODE_DEFINITIONS[safeModeIdx];
  const samples = modeDef.samples;
  const safeSampleIdx = ((sampleIndex % samples.length) + samples.length) % samples.length;
  const sample = samples[safeSampleIdx];

  const evaluated = evaluateQuery({
    mode: modeDef.id,
    utterance: sample.utterance,
    ocrText: sample.ocrText,
    dietaryProfile: sample.dietaryProfile || [],
    splitCount: sample.splitCount != null ? sample.splitCount : null,
    lang: 'zh',
    bargeIn: bargeInState || createBargeInState(),
  });

  return {
    ...evaluated,
    sampleIndex: safeSampleIdx,
    sampleCount: samples.length,
    sampleLabel: sample.label,
  };
}
