// NEXORA AI — English / Marathi (मराठी) translation engine.
// - English is the default. The choice is saved in localStorage ("nexora-lang").
// - Static and dynamic UI text is translated in place with a dictionary (public/i18n/mr.json)
//   plus a few pattern rules for sentences that contain numbers.
// - Stock symbols, company names, NSE terms, indicator abbreviations and numbers are never changed.
// - The DOM observer translates new content (async renders, toasts, popovers) while Marathi is active.

let current = 'en';
let dict = {};
const PATTERNS = [];
const trackedText = new Set();
const trackedAttrs = [];
const originalsText = new WeakMap();
const originalsAttr = new WeakMap();
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'NOSCRIPT']);
const SKIP_SELECTOR = '.md, [data-no-i18n], .msg.user, .mono';
let observer = null;

export function getLang() {
  return current;
}
export function isMr() {
  return current === 'mr';
}

// Translate a single English string. vars replace {name} placeholders.
export function t(en, vars) {
  let out = current === 'mr' && Object.prototype.hasOwnProperty.call(dict, en) ? dict[en] : en;
  if (vars) for (const k of Object.keys(vars)) out = out.split(`{${k}}`).join(String(vars[k]));
  return out;
}

function addPattern(re, rep) {
  PATTERNS.push([re, rep]);
}

function lookup(core) {
  if (Object.prototype.hasOwnProperty.call(dict, core)) return dict[core];
  for (const [re, rep] of PATTERNS) {
    if (re.test(core)) return core.replace(re, rep);
  }
  return undefined;
}

function shouldSkip(el) {
  if (!el || el.nodeType !== 1) return false;
  if (SKIP_TAGS.has(el.tagName)) return true;
  return Boolean(el.closest && el.closest(SKIP_SELECTOR));
}

function translateTextNode(node) {
  if (current !== 'mr' || !node || node.nodeType !== 3) return;
  const raw = node.nodeValue;
  if (!raw || !/[A-Za-z]/.test(raw)) return;
  if (shouldSkip(node.parentElement)) return;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
  const core = m ? m[2] : raw;
  if (!core) return;
  const out = lookup(core);
  if (out === undefined || out === core) return;
  if (!originalsText.has(node)) originalsText.set(node, raw);
  trackedText.add(node);
  const next = `${m[1]}${out}${m[3]}`;
  if (raw !== next) node.nodeValue = next;
}

const ATTRS = ['placeholder', 'title', 'aria-label'];
function translateAttrs(el) {
  if (current !== 'mr' || !el || el.nodeType !== 1 || !el.getAttribute) return;
  if (shouldSkip(el)) return;
  let saved = originalsAttr.get(el);
  let touched = false;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (!v) continue;
    const out = lookup(v.trim());
    if (out && out !== v.trim()) {
      if (!saved) { saved = {}; originalsAttr.set(el, saved); }
      if (!(a in saved)) saved[a] = v;
      el.setAttribute(a, out);
      touched = true;
    }
  }
  if (touched && !trackedAttrs.includes(el)) trackedAttrs.push(el);
}

function translateTree(root) {
  if (current !== 'mr' || !root) return;
  if (root.nodeType === 3) { translateTextNode(root); return; }
  if (root.nodeType !== 1) return;
  if (root.matches && root.matches(SKIP_SELECTOR)) return;
  translateAttrs(root);
  if (root.querySelectorAll) root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(translateAttrs);
  if (root.tagName && SKIP_TAGS.has(root.tagName)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let n;
  while ((n = walker.nextNode())) nodes.push(n);
  for (const node of nodes) translateTextNode(node);
}

export function translateDom(root = document.body) {
  translateTree(root);
}

function restoreEnglish() {
  for (const node of trackedText) {
    if (node.isConnected) {
      const orig = originalsText.get(node);
      if (orig !== undefined) node.nodeValue = orig;
    }
  }
  trackedText.clear();
  for (const el of trackedAttrs) {
    if (el.isConnected) {
      const saved = originalsAttr.get(el);
      if (saved) for (const a of Object.keys(saved)) el.setAttribute(a, saved[a]);
    }
  }
  trackedAttrs.length = 0;
}

export function applyLangUi() {
  document.querySelectorAll('[data-lang]').forEach((b) => {
    const on = b.dataset.lang === current;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  document.querySelectorAll('[data-lang-label]').forEach((el) => {
    el.textContent = current === 'mr' ? 'मराठी' : 'English';
  });
}

export function setLang(lang) {
  const next = lang === 'mr' ? 'mr' : 'en';
  if (next === current) return current;
  current = next;
  try { localStorage.setItem('nexora-lang', next); } catch { /* private mode */ }
  document.documentElement.lang = next === 'mr' ? 'mr' : 'en';
  document.documentElement.dataset.lang = next;
  if (next === 'en') restoreEnglish();
  else translateDom(document.body);
  applyLangUi();
  return current;
}

// Translate plain strings produced by templates (numbers, symbols, dates stay as they are).
export function translateString(en) {
  if (current !== 'mr') return en;
  const out = lookup(en);
  return out === undefined ? en : out;
}

function startObserver() {
  if (observer || typeof MutationObserver === 'undefined') return;
  observer = new MutationObserver((mutations) => {
    if (current !== 'mr') return;
    for (const m of mutations) {
      if (m.type === 'characterData') translateTextNode(m.target);
      else if (m.type === 'attributes') translateAttrs(m.target);
      else if (m.type === 'childList') {
        for (const node of m.addedNodes) translateTree(node);
      }
    }
  });
  observer.observe(document.body, {
    childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'],
  });
}

export async function initI18n() {
  try { current = localStorage.getItem('nexora-lang') === 'mr' ? 'mr' : 'en'; } catch { current = 'en'; }
  try {
    const res = await fetch('/i18n/mr.json');
    if (res.ok) dict = await res.json();
  } catch { dict = {}; }
  document.documentElement.lang = current === 'mr' ? 'mr' : 'en';
  document.documentElement.dataset.lang = current;
  startObserver();
  applyLangUi();
  if (current === 'mr') translateDom(document.body);
  return current;
}

// Pattern rules for sentences that include live numbers or symbols.
// This file only registers them; they are active only while Marathi is selected.
addPattern(/^Showing (\d+) of (\d+) · scanned (\d+) liquid NSE stocks · latest close (.+?) · quick 7-check tilt$/, '$2 पैकी $1 स्टॉक्स · $3 लिक्विड NSE स्टॉक्स स्कॅन · शेवटचा बंद $4 · 7-चेक क्विक टिल्ट');
addPattern(/^([A-Z0-9&-]+) added to your watchlist\.$/, '$1 तुमच्या वॉचलिस्टमध्ये जोडले.');
addPattern(/^([A-Z0-9&-]+) removed from your watchlist\.$/, '$1 तुमच्या वॉचलिस्टमधून काढले.');
addPattern(/^([A-Z0-9&-]+) is already in your watchlist\.$/, '$1 आधीपासून तुमच्या वॉचलिस्टमध्ये आहे.');
addPattern(/^(\d+) (stock|stocks) in your watchlist$/, 'तुमच्या वॉचलिस्टमध्ये $1 $2');
addPattern(/^(\d+) of (\d+) scanned stocks traded at 1\.5× or more of their 20-day average volume\. Latest close (.+?)\.$/, 'स्कॅन केलेल्या $2 पैकी $1 स्टॉक्सचा व्हॉल्यूम त्यांच्या 20-दिवसीय सरासरीच्या 1.5× किंवा अधिक होता. शेवटचा बंद $3.');
addPattern(/^(\d+) active (alert|alerts) · recent triggers$/, '$1 सक्रिय अलर्ट · अलीकडील ट्रिगर');
addPattern(/^(\d+) active (alert|alerts) · no triggered alerts yet$/, '$1 सक्रिय अलर्ट · अजून कोणताही अलर्ट ट्रिगर झालेला नाही');
addPattern(/^Alert scheduler running · checks every (\d+)s$/, 'अलर्ट शेड्युलर सुरू आहे · दर $1 सेकंदाला तपासणी');
addPattern(/^Good morning, investor$/, 'शुभ सकाळ, गुंतवणूकदार');
addPattern(/^Good afternoon, investor$/, 'शुभ दुपार, गुंतवणूकदार');
addPattern(/^Good evening, investor$/, 'शुभ संध्याकाळ, गुंतवणूकदार');
addPattern(/^NSE market overview · (.+)$/, 'NSE मार्केट आढावा · $1');
addPattern(/^Final close · (.+)$/, 'अंतिम बंद भाव · $1');
addPattern(/^(Delayed intraday|Delayed) · (.+)$/, 'विलंबित इंट्राइडे · $2');
addPattern(/^([-+−]?[\d.,]+) pts$/, '$1 अंक');
addPattern(/^Latest daily data: (.+?) · scanned (\d+) liquid NSE stocks\.$/, 'ताजी दैनिक डेटा: $1 · $2 लिक्विड NSE स्टॉक्स स्कॅन केले.');
addPattern(/^(\d+) holdings?$/, '$1 होल्डिंग्ज');
addPattern(/^Limit (\d+) · latest close from NSE bhavcopy · click a card to open the full analysis$/, 'मर्यादा $1 · NSE bhavcopy मधील शेवटचा बंद भाव · संपूर्ण विश्लेषणासाठी कार्डवर क्लिक करा');
addPattern(/^Close date (.+)$/, 'बंद भाव तारीख $1');
addPattern(/^Monitoring active · checks every (\d+)s$/, 'निरीक्षण सुरू आहे · दर $1 सेकंदाला तपासणी');
addPattern(/^(\d+) NSE tools? · (.+)$/, '$1 NSE टूल्स · $2');
addPattern(/^Appearance, data sources, configuration and data-quality limits for NEXORA AI \(v(.+)\)\.$/, 'NEXORA AI (v$1) साठी दिसणे, डेटा स्रोत, कॉन्फिगरेशन आणि डेटा गुणवत्ता मर्यादा.');
addPattern(/^Paper trading only — no real orders are placed\. Prices as of (.+?)\. Starting virtual cash (.+?)\.$/, 'फक्त पेपर ट्रेडिंग — प्रत्यक्ष ऑर्डर दिली जात नाही. भाव: $1. सुरुवातीची व्हर्च्युअल रोख: $2.');
