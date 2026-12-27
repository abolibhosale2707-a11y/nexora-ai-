// NEXORA AI ASSISTANT — Marathi (मराठी) guided writer and Marathi intent keywords.
// Uses the same grounded NSE data as the English writer. Never invents numbers.
import { fmtNum, inr, pct, toNum } from './analysis.mjs';

export const MR_HELP_SUGGESTIONS = [
  'RELIANCE चे विश्लेषण करा.',
  'TCS आणि INFY ची तुलना करा.',
  'NIFTY 50 मधील बुलिश स्टॉक्स दाखवा.',
  'आजचा बाजार ट्रेंड समजावून सांगा.',
  'असामान्य व्हॉल्यूम असलेले स्टॉक्स शोधा.',
  'RSI आणि MACD समजावून सांगा.',
  'BANK NIFTY चे विश्लेषण करा.',
];

// Marathi keyword patterns (Devanagari). English questions still work while Marathi is selected.
export const MR_ADVICE_RE = /(खरेदी करू|विक्री करू|खरेदी करावी|विकाव[ाे]|विकू का|घ्यावा का|घेऊ का|गुंतवणूक करावी|टार्गेट भाव|भविष्यवाणी|शिफारस|मल्टीबॅगर|टिप दे|नफा होईल का)/;
export const MR_COMPARE_RE = /(तुलना|विरुद्ध|पेक्षा चांगल|पेक्षा उत्तम)/;
export const MR_BULLISH_RE = /(बुलिश|बेअरिश|तेजी|मंदी)/;
export const MR_BULLISH_SCAN_RE = /(बुलिश|बेअरिश|तेजी|मंदी)[\s\S]*(स्टॉक|शेअर|यादी|सिग्नल)|(स्टॉक|शेअर|यादी|सिग्नल)[\s\S]*(बुलिश|बेअरिश|तेजी|मंदी)/;
export const MR_UNUSUAL_VOLUME_RE = /(असामान्य|असाधारण|उच्च|जास्त|स्पाइक|वाढलेला)[\s\S]*(व्हॉल्यूम|वॉल्यूम)|(व्हॉल्यूम|वॉल्यूम)[\s\S]*(जास्त|असामान्य|स्पाइक|उच्च|वाढ)/;
export const MR_EXPLAIN_TERMS_RE = /(rsi|macd|sma|ema|बोलिंजर|bollinger|atr|vwap|मूव्हिंग अॅव्हरेज|सपोर्ट|रेझिस्टन्स)/;
export const MR_EXPLAIN_TRIGGER_RE = /(समजावून|समजून|म्हणजे काय|काय आहे|काय असते|काय असतो|अर्थ काय|फरक काय|फरक सांगा|माहिती दे|माहिती सांग|explain)/;
export const MR_MARKET_RE = /(बाजार|मार्केट|निफ्टी|इंडेक्स|सेक्टर|व्हीआयएक्स|मूड|रॅली|घसरण|आढावा|सारांश|मार्केट कसे)/;
export const MR_MOVERS_RE = /(गेनर्स|लूझर्स|टॉप|मोस्ट एक्टिव्ह|मूव्हर्स|सर्वाधिक सक्रिय|टर्नओव्हर)/;
export const MR_MOVERS_STRONG_RE = /(गेनर्स|लूझर्स|मोस्ट एक्टिव्ह|मूव्हर्स|सर्वाधिक सक्रिय|टर्नओव्हर|वधारलेले|घसरलेले)/;

export function tiltMr(label) {
  const x = String(label || '').toLowerCase();
  if (x.includes('bull')) return 'बुलिश (तेजीकडे)';
  if (x.includes('bear')) return 'बेअरिश (मंदीकडे)';
  return 'तटस्थ';
}
function strengthMr(label) {
  const x = String(label || '').toLowerCase();
  if (x.includes('strong')) return 'मजबूत';
  if (x.includes('moderate')) return 'मध्यम';
  if (x.includes('mild') || x.includes('weak')) return 'सौम्य';
  return label || '—';
}
function moveWord(v) {
  const n = toNum(v, 0);
  if (Math.abs(n) < 0.005) return 'जवळपास स्थिर';
  return `${n > 0 ? 'वधारले' : 'घसरले'} **${fmtNum(Math.abs(n))}%**`;
}
function scoreStr(v) {
  const n = toNum(v, 0);
  return `${n > 0 ? '+' : ''}${n}`;
}

const MR_INDICATOR_TEXT = {
  rsi: '**RSI (Relative Strength Index)** हे 0–100 च्या प्रमाणात अलीकडील गती दाखवते. 70 च्या वर असल्यास स्टॉक जास्त खरेदी झाल्याचे (ओव्हरबॉट) आणि 30 च्या खाली असल्यास जास्त विकला गेल्याचे (ओव्हरसोल्ड) म्हणतात. NEXORA AI दैनिक बंद भावांवर 14 दिवसांचे RSI वापरते. हे केवळ गतीचे वर्णन आहे, पुढील भावाचा अंदाज नाही.',
  macd: '**MACD (Moving Average Convergence Divergence)** म्हणजे 12 दिवसांच्या आणि 26 दिवसांच्या EMA मधील फरक, आणि त्यासोबत 9 दिवसांची सिग्नल लाइन. MACD सिग्नल लाइनच्या वर असल्यास सकारात्मक गती आणि खाली असल्यास कमकुवत गती मानली जाते. नवीन क्रॉसओव्हर हा फक्त अल्पकालीन संकेत असतो, हमी नाही.',
  sma: '**SMA (Simple Moving Average)** म्हणजे गेल्या काही बंद भावांची साधी सरासरी. 20, 50 आणि 200 दिवसांची सरासरी अल्प, मध्यम आणि दीर्घकालीन ट्रेंड दाखवते. भाव वाढत्या सरासरीच्या वर असल्यास ताकद आणि खाली असल्यास कमकुवतपणा मानला जातो.',
  ema: '**EMA (Exponential Moving Average)** अलीकडील भावांना जास्त महत्त्व देते. NEXORA AI EMA 9, 21 आणि 50 वापरते. EMA 9 हे EMA 21 च्या वर असल्यास अल्पकालीन गती सकारात्मक असते. EMA क्रॉस SMA पेक्षा लवकर बदल दाखवतो, पण खोटे संकेतही जास्त देऊ शकतो.',
  bollinger: '**बोलिंजर बँड्स** म्हणजे 20 दिवसांची सरासरी आणि तिच्या वर-खाली दोन प्रमाणित विचलनांचे बँड. रुंद बँड म्हणजे जास्त अस्थिरता, अरुंद बँड म्हणजे शांत बाजार. भाव वरच्या बँडजवळ असल्यास तुलनेने मजबूत आणि खालच्या बँडजवळ असल्यास कमकुवत मानला जातो. बँडला स्पर्श होणे हा एकटा खरेदी-विक्रीचा संकेत नाही.',
  atr: '**ATR (Average True Range)** म्हणजे 14 दिवसांतील सरासरी दैनिक चढ-उतार. स्टॉक साधारणपणे एका दिवसात किती हलतो हे ते दाखवते. भावाच्या टक्केवारीत दाखवलेले ATR अस्थिर छोट्या कंपनीची स्थिर मोठ्या कंपनीशी तुलना करण्यास मदत करते.',
  vwap: '**VWAP (Volume-Weighted Average Price)** म्हणजे व्यवहार झालेल्या संख्येने भारित केलेला सरासरी भाव. NEXORA AI ताज्या सेशनचा VWAP ट्रेडिंग मूल्य ÷ व्यवहार संख्या याने काढते. हा सेशनचा संदर्भ भाव आहे, स्वतंत्र ट्रेडिंग सिग्नल नाही.',
  'moving average': '**मूव्हिंग अॅव्हरेज** दैनिक बंद भावांची ठराविक कालावधीवरील सरासरी असते. भाव 20, 50 आणि 200 दिवसांच्या सरासरीच्या वर असल्यास तेजीचा आणि तिन्हीच्या खाली असल्यास मंदीचा संकेत मानला जातो. NEXORA AI SMA 20/50/100/200 आणि EMA 9/21/50 दाखवते.',
  'support and resistance': '**सपोर्ट** म्हणजे असा भावपातळी परिसर जिथे आधी खरेदी झाली होती; **रेझिस्टन्स** म्हणजे जिथे आधी विक्री झाली होती. NEXORA AI हे अलीकडील दैनिक डेटातील महत्त्वाच्या उच्च-निम्न बिंदूंवरून ठरवते. हे संदर्भ परिसर आहेत, हमी दिलेले पातळी नाहीत.',
};

export function explainAnswerMr(question) {
  const q = question.toLowerCase();
  const keys = ['rsi', 'macd', 'sma', 'ema', 'bollinger', 'atr', 'vwap', 'moving average', 'support and resistance'];
  const picked = [];
  for (const k of keys) {
    if (k === 'bollinger' && /(bollinger|बोलिंजर)/i.test(question)) picked.push(k);
    else if (k === 'moving average' && /(moving average|मूव्हिंग अॅव्हरेज)/i.test(question)) picked.push(k);
    else if (k === 'support and resistance' && /(support|resistance|सपोर्ट|रेझिस्टन्स)/i.test(question)) picked.push(k);
    else if (['rsi', 'macd', 'sma', 'ema', 'atr', 'vwap'].includes(k) && new RegExp(`\\b${k}\\b`, 'i').test(q)) picked.push(k);
  }
  const useKeys = picked.length ? [...new Set(picked)] : ['rsi', 'macd'];
  const lines = [];
  for (const k of useKeys) {
    if (MR_INDICATOR_TEXT[k]) lines.push(MR_INDICATOR_TEXT[k], '');
  }
  lines.push('प्रत्येक स्टॉक पेजवर खऱ्या NSE डेटावरील ताजी मूल्ये दिसतात, तर AI सिग्नल्स आणि स्क्रीनर पेजवर NEXORA AI वापरत असलेले नियम दिसतात. इंडिकेटर्स गेलेल्या भावाचे वर्णन करतात; ते भविष्यातील भावाची हमी देऊ शकत नाहीत.');
  return lines.join('\n').trim();
}

export function composeMrHelp() {
  return [
    'मी NEXORA AI असिस्टंट आहे. अधिकृत NSE MCP सर्व्हर वापरून NSE बाजार आणि सूचीबद्ध स्टॉक्सबद्दलच्या प्रश्नांची उत्तरे मी देतो.',
    '',
    'खालीलपैकी कोणताही प्रश्न विचारून पहा:',
    ...MR_HELP_SUGGESTIONS.map((q) => `- ${q}`),
    '',
    'मी भावातील बदल, मार्केट ब्रेड्थ, सेक्टर कामगिरी, मूव्हिंग अॅव्हरेज, RSI, MACD, व्हॉल्यूम, सपोर्ट-रेझिस्टन्स आणि 52-आठवडे रेंज समजावून सांगू शकतो. मी भावाचा अंदाज देऊ शकत नाही किंवा खरेदी-विक्रीचा सल्ला देऊ शकत नाही.',
  ].join('\n');
}

export function composeMrAnswer(intent, grounding, { advice = false } = {}) {
  const lines = [];

  if (intent === 'stock') {
    const s = grounding.stock;
    if (advice) lines.push('स्टॉक खरेदी करावा की विकावा हा सल्ला मी देऊ शकत नाही आणि भावाचा अंदाजही देऊ शकत नाही. त्याऐवजी ताज्या NSE डेटाचे तथ्यात्मक वाचन खाली दिले आहे.', '');
    lines.push(`**${s.symbol} — ${s.name}**`);
    lines.push(`${s.symbol} चा शेवटचा बंद भाव **${inr(s.quote.price)}** (${s.asOf}) असून तो ${moveWord(s.quote.changePct)}.`, '');
    const tilt = s.technicalTilt;
    lines.push(`**तांत्रिक झुकाव: ${tiltMr(tilt.label)}** · स्कोअर ${scoreStr(tilt.scoreOutOf100)}/100 (${strengthMr(tilt.strength)} ताकद)`);
    lines.push(`_${tilt.counts.bullish} बुलिश, ${tilt.counts.bearish} बेअरिश आणि ${tilt.counts.neutral} तटस्थ चेक्स._`, '');
    const ind = s.indicators || {};
    const extra = [];
    if (ind.macd?.line !== null && ind.macd?.line !== undefined) extra.push(`MACD ${fmtNum(ind.macd.line, 3)} विरुद्ध सिग्नल ${fmtNum(ind.macd.signal, 3)}`);
    if (ind.ema?.ema9 !== null && ind.ema?.ema9 !== undefined) extra.push(`EMA 9 ${inr(ind.ema.ema9)} विरुद्ध EMA 21 ${inr(ind.ema.ema21)}`);
    if (s.rsi14 !== null && s.rsi14 !== undefined) extra.push(`RSI (14) ${fmtNum(s.rsi14)}`);
    if (ind.bollinger?.upper !== null && ind.bollinger?.upper !== undefined) extra.push(`बोलिंजर बँड ${inr(ind.bollinger.lower)}–${inr(ind.bollinger.upper)}`);
    if (ind.atr14 !== null && ind.atr14 !== undefined) extra.push(`ATR (14) ${inr(ind.atr14)} (भावाच्या ${fmtNum(ind.atrPct)}%)`);
    if (ind.vwap !== null && ind.vwap !== undefined) extra.push(`ताज्या सेशनचा VWAP ≈ ${inr(ind.vwap)}`);
    if (extra.length) { lines.push(`**तांत्रिक वाचन:** ${extra.join('; ')}.`, ''); }
    if (s.levels) {
      lines.push(`**सपोर्ट / रेझिस्टन्स:** सपोर्ट ${s.levels.support.map((v) => inr(v)).join(', ')}; रेझिस्टन्स ${s.levels.resistance.map((v) => inr(v)).join(', ')}.`, '');
    }
    const belowShort = s.averages.sma20 !== null && s.quote.price < s.averages.sma20;
    if (tilt.label === 'Bearish') {
      const first = belowShort
        ? `20 दिवसांच्या सरासरीच्या (${inr(s.averages.sma20)}) वर आणि त्यानंतर 50 दिवसांच्या सरासरीच्या (${inr(s.averages.sma50)}) वर जास्त व्हॉल्यूमसह टिकून राहिल्यास बेअरिश झुकाव कमकुवत होईल.`
        : `50 दिवसांच्या सरासरीच्या (${inr(s.averages.sma50)}) वर जास्त व्हॉल्यूमसह टिकून राहिल्यास बेअरिश झुकाव कमकुवत होईल.`;
      lines.push(`**दृष्टिकोन कधी बदलेल:** ${first} 52-आठवड्यांच्या निम्न भावाच्या (${inr(s.range52Week.low)}) खाली घसरण झाल्यास अधिक कमकुवतपणा दिसेल.`);
    } else if (tilt.label === 'Bullish') {
      lines.push(`**दृष्टिकोन कधी बदलेल:** 50 दिवसांच्या सरासरीच्या (${inr(s.averages.sma50)}) खाली बंद झाल्यास बुलिश झुकाव कमकुवत होईल. 52-आठवड्यांच्या उच्च भावाच्या (${inr(s.range52Week.high)}) वर मजबूत व्हॉल्यूमसह गेल्यास त्याला आधार मिळेल.`);
    } else {
      lines.push(`**दृष्टिकोन कधी बदलेल:** 50 दिवसांच्या सरासरीच्या (${inr(s.averages.sma50)}) वर किंवा 52-आठवड्यांच्या निम्न भावाच्या (${inr(s.range52Week.low)}) खाली बंद झाल्यास दिशा अधिक स्पष्ट होईल.`);
    }
    if (grounding.market) {
      const m = grounding.market;
      lines.push('', `**बाजार संदर्भ:** ${m.dataAsOf} रोजी NIFTY 50 ${moveWord(m.benchmark.changePct)}; एकूण बाजाराचा झुकाव **${tiltMr(m.marketSignal.tilt)}** आहे.`);
    }
    lines.push('', '_सविस्तर सिग्नल तपशील स्टॉक विश्लेषक पेजवर पहा. हे वर्णनात्मक वाचन आहे, गुंतवणूक सल्ला नाही._');
    return lines.join('\n');
  }

  if (intent === 'compare') {
    const [a, b] = grounding.stocks;
    if (advice) lines.push('कोणता स्टॉक खरेदी करावा हा सल्ला मी देऊ शकत नाही. ताज्या NSE डेटाची बाजू-बाजूने तुलना खाली दिली आहे.', '');
    lines.push(`**${a.symbol} विरुद्ध ${b.symbol} — ताजे सेशन (${grounding.dataAsOf})**`, '');
    lines.push(`| मापदंड | ${a.symbol} | ${b.symbol} |`, '|---|---:|---:|');
    lines.push(`| बंद भाव | ${inr(a.quote.price)} | ${inr(b.quote.price)} |`);
    lines.push(`| 1-दिवस बदल | ${pct(a.quote.changePct)} | ${pct(b.quote.changePct)} |`);
    lines.push(`| 1-आठवडा परतावा | ${pct(a.performance['1W']?.returnPct)} | ${pct(b.performance['1W']?.returnPct)} |`);
    lines.push(`| 1-महिना परतावा | ${pct(a.performance['1M']?.returnPct)} | ${pct(b.performance['1M']?.returnPct)} |`);
    lines.push(`| 3-महिने परतावा | ${pct(a.performance['3M']?.returnPct)} | ${pct(b.performance['3M']?.returnPct)} |`);
    lines.push(`| RSI (14) | ${fmtNum(a.rsi14)} | ${fmtNum(b.rsi14)} |`);
    lines.push(`| तांत्रिक झुकाव | ${tiltMr(a.technicalTilt.label)} (${scoreStr(a.technicalTilt.scoreOutOf100)}) | ${tiltMr(b.technicalTilt.label)} (${scoreStr(b.technicalTilt.scoreOutOf100)}) |`, '');
    const scoreOf = (s) => toNum(s.technicalTilt.scoreOutOf100, 0);
    const leader = scoreOf(a) >= scoreOf(b) ? a : b;
    const laggard = leader === a ? b : a;
    const read = [`${leader.symbol} चा तांत्रिक झुकाव अधिक मजबूत आहे (${scoreStr(scoreOf(leader))} विरुद्ध ${scoreStr(scoreOf(laggard))}).`];
    const oneA = toNum(a.performance['1M']?.returnPct, null);
    const oneB = toNum(b.performance['1M']?.returnPct, null);
    if (oneA !== null && oneB !== null) {
      const stronger = oneA >= oneB ? a : b;
      const weaker = stronger === a ? b : a;
      read.push(`${stronger.symbol} चा 1-महिन्याचा परतावा चांगला आहे (${pct(stronger.performance['1M'].returnPct)} विरुद्ध ${pct(weaker.performance['1M'].returnPct)}).`);
    }
    if (a.rsi14 !== null && b.rsi14 !== null) {
      const higher = a.rsi14 >= b.rsi14 ? a : b;
      read.push(`${higher.symbol} चे RSI जास्त आहे (${fmtNum(higher.rsi14)} विरुद्ध ${fmtNum(higher === a ? b.rsi14 : a.rsi14)}).`);
    }
    lines.push(`**निष्कर्ष:** ${read.join(' ')}`, '', '_मार्केट कॅप आणि प्रति-स्टॉक मूल्यमापन NSE MCP सर्व्हर देत नाहीत._');
    return lines.join('\n');
  }

  if (intent === 'bullish_scan') {
    const g = grounding.scan;
    const dir = g.direction;
    lines.push(`**NEXORA स्कॅनमधील ${dir === 'Bullish' ? 'बुलिश (तेजीकडे झुकलेले)' : 'बेअरिश (मंदीकडे झुकलेले)'} स्टॉक्स**`);
    lines.push(`ताजा दैनिक डेटा: ${g.scannedAt} · **${fmtNum(g.symbolsScanned, 0)}** लिक्विड NSE स्टॉक्स स्कॅन केले.`, '');
    if (!g.rows.length) {
      lines.push(`स्कॅन केलेल्या युनिव्हर्समध्ये सध्या **${dir === 'Bullish' ? 'बुलिश' : 'बेअरिश'}** क्विक-टिल्ट मर्यादा (±25) पूर्ण करणारा एकही स्टॉक नाही.`);
    } else {
      g.rows.slice(0, 10).forEach((r) => {
        lines.push(`- **${r.symbol}** — ${inr(r.price)} (${pct(r.changePct)}) · क्विक टिल्ट स्कोअर ${scoreStr(r.score)}/100 · RSI ${fmtNum(r.rsi14)} · ${r.counts.bullish} बुलिश / ${r.counts.bearish} बेअरिश चेक्स`);
      });
    }
    lines.push('');
    lines.push('**युनिव्हर्स:** NSE MCP संपूर्ण NIFTY 50 कंपन्यांची यादी देत नाही, म्हणून स्कॅनमध्ये NEXORA लिक्विड युनिव्हर्स येते: तुमची वॉचलिस्ट, लोकप्रिय NSE मोठ्या कंपन्या आणि आजचे Nifty मूव्हर्स. कालावधी: 3 महिन्यांचे दैनिक बंद भाव.');
    lines.push('**पद्धत:** 7 समान-वजनाचे चेक्स (भाव विरुद्ध SMA 20 व 50, EMA 9 विरुद्ध 21, MACD विरुद्ध सिग्नल, RSI 14, व्हॉल्यूम पुष्टी, 1-महिन्याचा गती). स्टॉक विश्लेषक पेज 52-आठवडे रेंज आणि सापेक्ष ताकद जोडून पूर्ण 8-चेक स्कोअर देते. हा गुंतवणूक सल्ला नाही.');
    return lines.join('\n');
  }

  if (intent === 'unusual_volume') {
    const g = grounding.scan;
    lines.push('**असामान्य व्हॉल्यूम — NEXORA स्कॅन**');
    lines.push(`ताजा दैनिक डेटा: ${g.scannedAt} · **${fmtNum(g.symbolsScanned, 0)}** लिक्विड NSE स्टॉक्स स्कॅन केले. येथे "असामान्य" म्हणजे व्हॉल्यूम 20-दिवसीय सरासरीच्या कमीत कमी 1.5× इतका.`, '');
    const rows = g.rows;
    if (!rows.length) {
      lines.push('ताज्या सेशनमध्ये स्कॅन केलेल्या युनिव्हर्समधील कोणत्याही स्टॉकचा व्हॉल्यूम त्याच्या 20-दिवसीय सरासरीच्या 1.5× इतका नव्हता. सर्वाधिक प्रमाण असलेले स्टॉक्स:');
      lines.push('');
      g.topRatios.forEach((r) => lines.push(`- **${r.symbol}** — ${inr(r.price)} (${pct(r.changePct)}) · व्हॉल्यूम 20-दिवसीय सरासरीच्या ${fmtNum(r.volumeRatio)}× · RSI ${fmtNum(r.rsi14)}`));
    } else {
      rows.forEach((r) => lines.push(`- **${r.symbol}** — ${inr(r.price)} (${pct(r.changePct)}) · व्हॉल्यूम 20-दिवसीय सरासरीच्या **${fmtNum(r.volumeRatio)}×** · क्विक टिल्ट ${tiltMr(r.tilt)} (${scoreStr(r.score)})`));
    }
    lines.push('');
    lines.push('_व्हॉल्यूम व्यवहारातील सहभाग दाखवतो. भाव वाढलेल्या दिवशी जास्त व्हॉल्यूम खरेदीची आणि घसरलेल्या दिवशी विक्रीची पुष्टी करतो. हा अंदाज नाही. युनिव्हर्स म्हणजे NEXORA लिक्विड स्कॅन यादी._');
    return lines.join('\n');
  }

  if (intent === 'index') {
    const x = grounding.index;
    if (advice) lines.push('इंडेक्सच्या पातळीचा अंदाज मी देऊ शकत नाही. त्याऐवजी ताज्या NSE डेटाचे तथ्यात्मक वाचन खाली दिले आहे.', '');
    lines.push(`**${x.index} — ताजे सेशन (${x.asOfLabel})**`);
    lines.push(`${x.index} **${fmtNum(x.close)}** अंकांवर बंद झाला; दिवसभरात ${moveWord(x.returns['1D'])}.`, '');
    lines.push(`- **परतावे:** 1W ${pct(x.returns['1W'])} · 1M ${pct(x.returns['1M'])} · 3M ${pct(x.returns['3M'])} · 6M ${pct(x.returns['6M'])} · 1Y ${pct(x.returns['1Y'])}`);
    if (x.high52w !== null) lines.push(`- **52-आठवडे रेंज:** ${fmtNum(x.low52w)} – ${fmtNum(x.high52w)}${x.position52w !== null ? ` (रेंजच्या ${fmtNum(x.position52w)}% वर)` : ''}`);
    if (x.sma20 !== null) lines.push(`- **सरासरी आणि गती:** 20-दिवसीय सरासरी ${fmtNum(x.sma20)}, 50-दिवसीय सरासरी ${fmtNum(x.sma50)}, RSI (14) ${fmtNum(x.rsi14)}`);
    const t = String(x.trend || '');
    const trendText = t.startsWith('Up') ? 'वर (दोन्ही सरासरींच्या वर — सकारात्मक)' : t.startsWith('Down') ? 'खाली (दोन्ही सरासरींच्या खाली — कमकुवत)' : 'मिश्र (सरासरींच्या आसपास)';
    lines.push(`- **ट्रेंड वाचन:** ${trendText}.`, '');
    lines.push(`**दृष्टिकोन कधी बदलेल:** 20-दिवसीय सरासरीच्या (${fmtNum(x.sma20)}) ${t.startsWith('Up') ? 'खाली' : 'वर'} टिकून राहिल्यास अल्पकालीन ट्रेंड वाचन बदलेल.`);
    lines.push('_इंडेक्स रुपयांऐवजी अंकांत असतात. तांत्रिक वाचन वर्णनात्मक आहे, अंदाज किंवा गुंतवणूक सल्ला नाही._');
    return lines.join('\n');
  }

  if (intent === 'market' || intent === 'movers') {
    const m = grounding.market;
    const sig = m.marketSignal;
    lines.push(`**मार्केट दृष्टिकोन: ${tiltMr(sig.tilt)} झुकाव** · स्कोअर ${scoreStr(sig.score)}/100`);
    lines.push(`NIFTY 50 **${m.dataAsOf}** रोजी **${fmtNum(m.benchmark.last)}** अंकांवर बंद झाला; दिवसभरात ${moveWord(m.benchmark.changePct)}.`);
    if (m.breadth) {
      const br = m.breadth;
      lines.push(`- **मार्केट ब्रेड्थ:** ${fmtNum(br.advances, 0)} स्टॉक्स वधारले विरुद्ध ${fmtNum(br.declines, 0)} घसरले (A/D प्रमाण ${fmtNum(br.ad_ratio)}). ${br.unchanged} स्टॉक्स अपरिवर्तित.`);
    }
    if (m.sectorPerformance) {
      const sp = m.sectorPerformance;
      const total = sp.gainers + sp.losers + sp.unchanged;
      const best = sp.topGainers[0];
      const worst = sp.topLosers[0];
      let text = `- **सेक्टर सहभाग:** ${total} पैकी ${sp.gainers} सेक्टर इंडेक्स वधारले आणि ${sp.losers} घसरले.`;
      if (sp.losers > sp.gainers && worst) text += ` सर्वात कमकुवत ${worst.name} (${pct(worst.changePct)}) होता.`;
      else if (best) text += ` सर्वात मजबूत ${best.name} (${pct(best.changePct)}) होता.`;
      lines.push(text);
    }
    if (m.vix) {
      const v = m.vix;
      lines.push(`- **अस्थिरता:** India VIX **${fmtNum(v.last)}** वर आहे, आज ${v.changePct < 0 ? 'घसरला' : 'वधारला'} ${fmtNum(Math.abs(v.changePct))}%.`);
    }
    if (m.nifty50Movers && (m.nifty50Movers.gainers?.length || m.nifty50Movers.losers?.length)) {
      const g = m.nifty50Movers.gainers || [];
      const l = m.nifty50Movers.losers || [];
      if (g.length) lines.push(`- **NIFTY 50 गेनर्स:** ${g.slice(0, 3).map((x) => `**${x.symbol}** ${pct(x.percChange ?? x.changePct)}`).join(', ')}.`);
      if (l.length) lines.push(`- **NIFTY 50 लूझर्स:** ${l.slice(0, 3).map((x) => `**${x.symbol}** ${pct(x.percChange ?? x.changePct)}`).join(', ')}.`);
    }
    lines.push('', `**एकूण:** बाजाराचा झुकाव **${tiltMr(sig.tilt)}** आहे (स्कोअर ${scoreStr(sig.score)}/100). हे वर्णनात्मक चेक्स आहेत, भविष्यवाणी नाही.`);
    if (intent === 'movers') {
      const all = m.allSecuritiesMovers;
      if (all?.gainers?.length) {
        lines.push('', '**टॉप गेनर्स — सर्व सिक्युरिटीज**');
        all.gainers.slice(0, 5).forEach((x, i) => lines.push(`${i + 1}. **${x.symbol}** (${x.series}) — ${inr(x.price)}, ${pct(x.changePct)}`));
      }
      if (all?.losers?.length) {
        lines.push('', '**टॉप लूझर्स — सर्व सिक्युरिटीज**');
        all.losers.slice(0, 5).forEach((x, i) => lines.push(`${i + 1}. **${x.symbol}** (${x.series}) — ${inr(x.price)}, ${pct(x.changePct)}`));
      }
      if (m.mostActiveByValue?.length) {
        lines.push('', '**टर्नओव्हरनुसार सर्वाधिक सक्रिय**');
        m.mostActiveByValue.slice(0, 5).forEach((x, i) => lines.push(`${i + 1}. **${x.symbol}** — ${inr(x.close)}, ${pct(x.changePct)} · ${inr(x.tradedValueCr)} कोटी`));
      }
      lines.push('', '_सर्व सिक्युरिटीज यादीत SME, बॉन्ड आणि कॉल-ऑक्शन सिरीज असू शकतात. मुख्य बाजारातील स्टॉक्सशी तुलना करण्यापूर्वी सिरीज तपासा._');
    }
    return lines.join('\n');
  }

  return composeMrHelp();
}

export function mrFollowUps(intent, symbols = []) {
  if (intent === 'stock') return [`${symbols[0]} ची समवयस्क स्टॉकशी तुलना करा`, 'एकूण बाजार कसा आहे?', 'RSI वाचनाचा अर्थ काय आहे?'];
  if (intent === 'compare') return ['एकूण बाजार कसा आहे?', `${symbols[0]} 50 दिवसांच्या सरासरीच्या वर आहे का?`, 'टॉप गेनर्स आणि लूझर्स दाखवा'];
  if (intent === 'index') return ['एकूण बाजार कसा आहे?', 'RELIANCE चे विश्लेषण करा.', 'NIFTY 50 मधील बुलिश स्टॉक्स दाखवा.'];
  if (intent === 'bullish_scan' || intent === 'unusual_volume') return ['RELIANCE चे विश्लेषण करा.', 'आजचा बाजार ट्रेंड समजावून सांगा.', 'TCS आणि INFY ची तुलना करा.'];
  return ['आजचा बाजार ट्रेंड समजावून सांगा.', 'TCS आणि INFY ची तुलना करा.', 'NIFTY 50 मधील बुलिश स्टॉक्स दाखवा.'];
}
