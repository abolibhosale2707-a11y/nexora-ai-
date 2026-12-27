// NEXORA AI ASSISTANT — natural-language router.
// 1. A small router finds the intent and stock/index symbols.
// 2. It fetches only the NSE MCP data that the question needs.
// 3. Guided mode writes a careful answer locally. AI mode asks an LLM to explain the same
//    grounded data in better prose. The LLM never gets to invent prices.
import { ALIAS_ROWS, COMPANY_NAMES, fmtNum, inr, longDate, pct, toNum } from './analysis.mjs';
import {
  MR_ADVICE_RE, MR_COMPARE_RE, MR_BULLISH_SCAN_RE, MR_UNUSUAL_VOLUME_RE, MR_EXPLAIN_TERMS_RE, MR_EXPLAIN_TRIGGER_RE,
  MR_MARKET_RE, MR_MOVERS_RE, MR_MOVERS_STRONG_RE, MR_HELP_SUGGESTIONS,
  explainAnswerMr, composeMrHelp, composeMrAnswer, mrFollowUps,
} from './assistant-mr.mjs';

const STOP_TOKENS = new Set([
  'NSE', 'BSE', 'AI', 'RSI', 'SMA', 'DMA', 'EMA', 'MACD', 'ATR', 'VWAP', 'PE', 'PB', 'ROE', 'ROC', 'EPS', 'VIX',
  'IPO', 'FII', 'DII', 'FNO', 'F&O', 'ETF', 'OHLC', 'OHLCV', 'LTP', 'MCP', 'TOP', 'BUY', 'SELL', 'HOLD', 'USD',
  'INR', 'YOY', 'QOQ', 'TTM', 'NIFTY', 'BANKNIFTY', 'SENSEX', 'INDIA', 'THE', 'AND', 'FOR', 'VS', 'IS', 'ARE',
  'WHAT', 'WHY', 'HOW', 'CAN', 'YOU', 'ME', 'MY', 'IN', 'ON', 'OF', 'TO', 'A', 'AN', 'IT', 'BE', 'OR', 'DO',
  'DOES', 'DID', 'STOCK', 'STOCKS', 'SHARE', 'SHARES', 'MARKET', 'TODAY', 'BANK', 'FIN', 'IT', 'AUTO', 'FMCG',
  'NIFTY50', 'TATA', 'LIST', 'SHOW', 'FIND', 'ANY', 'ALL', 'NOW', 'PRICE', 'NEWS', 'THAN', 'WITH', 'ABOVE',
]);

const MARKET_RE = /\b(market|nifty|nifty 50|bank nifty|index|indices|sensex|breadth|vix|sector|sectors|rally|falling|fall|crash|recover|overview|mood)\b/i;
const MARKET_CONTEXT_RE = /\b(market|nifty|index|indices|sector|sectors|breadth|vix)\b/i;
const MOVERS_RE = /\b(top|gainers?|losers?|most active|active|turnover|movers?)\b/i;
const MOVERS_STRONG_RE = /\b(gainers?|losers?|most active|movers?|turnover|by volume)\b/i;
const COMPARE_RE = /\b(compare|vs\.?|versus|better than)\b/i;
const ADVICE_RE = /\b(should i (buy|sell|invest|hold)|buy or sell|target price|price target|will .* (rise|fall|go up|go down|jump|crash)|multibagger|recommend(ation)?|give me a tip)\b/i;
const BULLISH_SCAN_RE = /\b(bullish|bearish)\b.*\b(stocks?|nifty|nifty 50|signals?|screener|list)\b|\b(stocks?|signals?)\b.*\b(bullish|bearish)\b|\b(show|find|list)\b.*\b(bullish|bearish)\b/i;
const UNUSUAL_VOLUME_RE = /\b(unusual|abnormal|spike|spiking|surge|surged|high)\b.*\b(volume|volumes)\b|\bvolume\b.*\b(spike|unusual|surge|high)\b/i;
const EXPLAIN_RE = /\b(rsi|macd|sma|ema|bollinger|atr|vwap|moving average|support and resistance)\b/i;
const EXPLAIN_TRIGGER_RE = /\b(explain|what is|what are|what does|meaning|how (do|does|to)|define|difference between)\b/i;

export const HELP_SUGGESTIONS = [
  'Analyze RELIANCE.',
  'Compare TCS and INFY.',
  'Show NIFTY 50 bullish stocks.',
  'Explain today\'s market trend.',
  'Find stocks with unusual volume.',
  'Explain RSI and MACD.',
  'Analyze BANK NIFTY.',
];

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isAdviceQuestion(question) {
  return ADVICE_RE.test(question);
}

// Returns stock symbols in the order they appear in the question.
export async function extractSymbols(question, resolveSymbol) {
  const lower = question.toLowerCase();
  const found = new Map();
  for (const row of ALIAS_ROWS) {
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(row.alias)}(?=$|[^a-z0-9])`, 'i');
    const match = re.exec(lower);
    if (!match) continue;
    const index = match.index + match[1].length;
    const prev = found.get(row.symbol);
    if (!prev || index < prev.index) found.set(row.symbol, { symbol: row.symbol, index });
  }
  // Unknown UPPERCASE tickers (for example IRFC) are checked against NSE.
  const tokens = question.match(/\b[A-Z][A-Z0-9&-]{1,14}\b/g) || [];
  for (const token of tokens) {
    if (STOP_TOKENS.has(token.toUpperCase())) continue;
    if ([...found.values()].some((item) => item.symbol === token)) continue;
    let symbol = token;
    if (!COMPANY_NAMES[symbol]) {
      if (!resolveSymbol) continue;
      try {
        symbol = await resolveSymbol(token);
      } catch {
        symbol = null;
      }
      if (!symbol) continue;
    }
    if (!found.has(symbol)) found.set(symbol, { symbol, index: question.indexOf(token) });
  }
  return [...found.values()].sort((a, b) => a.index - b.index).map((item) => item.symbol);
}

export function briefStock(s) {
  return {
    symbol: s.symbol,
    name: s.name,
    asOf: s.asOfLabel,
    latestSessionClose: s.asOf,
    quote: s.quote,
    averages: s.averages,
    rsi14: s.rsi14,
    indicators: {
      macd: s.indicators?.macd, bollinger: s.indicators?.bollinger, atr14: s.indicators?.atr14,
      atrPct: s.indicators?.atrPct, ema: s.indicators?.ema, vwap: s.indicators?.vwap,
      smaTrend: s.indicators?.sma?.trend,
    },
    volatility: s.volatility,
    levels: s.levels,
    volume: s.volume,
    range52Week: s.range,
    performance: s.performance,
    relativeStrength: s.relative,
    technicalTilt: { label: s.tilt, scoreOutOf100: s.score, strength: s.strength, counts: s.counts },
    signals: s.signals.map((x) => ({ label: x.label, direction: x.direction, detail: x.detail })),
    note: 'Technical tilt comes from transparent rules. It is not a forecast or investment advice.',
  };
}

export function briefMarket(d) {
  return {
    dataAsOf: d.sessionLabel,
    sessionDate: d.sessionDate,
    isFinalClose: d.final,
    freshnessNote: d.freshnessNote,
    benchmark: d.benchmark,
    marketSignal: d.marketSignal,
    breadth: d.breadth,
    vix: d.vix,
    sectorPerformance: {
      gainers: d.sectors.gainers, losers: d.sectors.losers, unchanged: d.sectors.unchanged,
      topGainers: d.sectors.all.slice(0, 5).map((x) => ({ name: x.name, changePct: x.changePct })),
      topLosers: d.sectors.all.slice().reverse().slice(0, 5).map((x) => ({ name: x.name, changePct: x.changePct })),
    },
    keyIndices: d.indices.map((x) => ({ name: x.name, last: x.last, changePct: x.changePct })),
    nifty50Movers: d.niftyMovers,
    allSecuritiesMovers: d.allMovers,
    fiftyTwoWeekExtremes: d.fiftyTwoWeek ? { newHighs: d.fiftyTwoWeek.newHighs, newLows: d.fiftyTwoWeek.newLows } : null,
    mostActiveByValue: d.mostActive,
    note: 'All prices are latest available NSE data. Intraday data is delayed by 1-3 minutes. The market may be closed.',
  };
}

function listStockMoveLines(s, limit = 5) {
  const lines = [];
  const g = s.niftyMovers?.gainers || [];
  const l = s.niftyMovers?.losers || [];
  if (g.length) lines.push(`- **Nifty 50 gainers:** ${g.slice(0, limit).map((x) => `**${x.symbol}** ${pct(x.percChange ?? x.changePct)}`).join(', ')}.`);
  if (l.length) lines.push(`- **Nifty 50 losers:** ${l.slice(0, limit).map((x) => `**${x.symbol}** ${pct(x.percChange ?? x.changePct)}`).join(', ')}.`);
  return lines;
}

function marketIntroLines(m) {
  const lines = [];
  const b = m.benchmark;
  const cp = toNum(b.changePct, 0);
  const move = Math.abs(cp) < 0.005 ? 'flat' : `${cp > 0 ? 'up' : 'down'} **${fmtNum(Math.abs(cp))}%**`;
  lines.push(`The Nifty 50 closed at **${fmtNum(b.last)}** on **${m.dataAsOf}**, ${move}.`);
  if (m.breadth) {
    const br = m.breadth;
    lines.push(`- **Breadth:** ${fmtNum(br.advances, 0)} advances against ${fmtNum(br.declines, 0)} declines (A/D ratio ${fmtNum(br.ad_ratio)}). ${br.unchanged} stocks were unchanged.`);
  }
  if (m.sectorPerformance) {
    const sp = m.sectorPerformance;
    const worst = sp.topLosers[0];
    const best = sp.topGainers[0];
    const total = sp.gainers + sp.losers + sp.unchanged;
    let text = `- **Sector participation:** ${sp.gainers} of ${total} sector indices rose and ${sp.losers} fell.`;
    if (sp.losers > sp.gainers && worst) text += ` The weakest was ${worst.name} (${pct(worst.changePct)}).`;
    else if (best) text += ` The best was ${best.name} (${pct(best.changePct)}).`;
    lines.push(text);
  }
  if (m.vix) {
    const v = m.vix;
    const pctile = v.percentile !== null && v.percentile !== undefined ? ` It sits at the ${fmtNum(v.percentile, 0)}th percentile of its one-year range.` : '';
    lines.push(`- **Volatility:** India VIX is **${fmtNum(v.last)}**, ${v.changePct < 0 ? 'down' : 'up'} ${fmtNum(Math.abs(v.changePct))}% today.${pctile}`);
  }
  if (m.nifty50Movers && (m.nifty50Movers.gainers?.length || m.nifty50Movers.losers?.length)) {
    lines.push(...listStockMoveLines(m, 3).map((line) => line.replace('- **Nifty 50', '- **Nifty 50 stocks:')));
  }
  return lines;
}

function marketHeadline(m) {
  const sig = m.marketSignal;
  return `**Market view: ${sig.tilt} tilt** · score ${sig.score > 0 ? '+' : ''}${sig.score}/100`;
}

function headerWord(value) {
  const n = toNum(value, 0);
  if (Math.abs(n) < 0.005) return 'flat at';
  return `${n > 0 ? 'up' : 'down'} **${fmtNum(Math.abs(n))}%**`;
}

function changeViewLine(s) {
  const range = s.range52Week;
  const belowShort = s.averages.sma20 !== null && s.quote.price < s.averages.sma20;
  if (s.technicalTilt.label === 'Bearish') {
    const first = belowShort
      ? `A sustained close back above the 20-day average (${inr(s.averages.sma20)}) and then the 50-day average (${inr(s.averages.sma50)}) with stronger volume would weaken the bearish tilt.`
      : `A sustained close back above the 50-day average (${inr(s.averages.sma50)}) with stronger volume would weaken the bearish tilt.`;
    return `${first} A fall below the 52-week low (${inr(range.low)}) would point to more weakness.`;
  }
  if (s.technicalTilt.label === 'Bullish') {
    return `A close below the 50-day average (${inr(s.averages.sma50)}) would weaken the bullish tilt. A move above the 52-week high (${inr(range.high)}) with strong volume would support it.`;
  }
  return `A close above the 50-day average (${inr(s.averages.sma50)}) or below the 52-week low (${inr(range.low)}) would give a clearer direction.`;
}

function signedScore(value) {
  const n = toNum(value, 0);
  return `${n > 0 ? '+' : ''}${n}`;
}

function points(value) {
  const n = toNum(value, null);
  if (n === null) return '—';
  return `${n > 0 ? '+' : ''}${fmtNum(n)} pp`;
}

const INDICATOR_TEXT = {
  rsi: '**RSI (Relative Strength Index)** measures recent momentum on a 0–100 scale. Above 70 is often called overbought (price stretched), below 30 oversold (price beaten down). NEXORA AI uses Wilder\'s 14-day RSI on daily closes. It describes momentum; it does not predict the next move.',
  macd: '**MACD (Moving Average Convergence Divergence)** is the gap between the 12-day and 26-day exponential moving averages, with a 9-day signal line. MACD above its signal line is read as positive momentum, below as negative. A fresh cross is a "crossover" and is only a short-term momentum clue, not a guarantee.',
  sma: '**SMA (Simple Moving Average)** is the plain average of the last N closes. The 20-day, 50-day and 200-day averages show short, medium and long-term trend direction. Price above a rising average is usually read as strength; price below as weakness.',
  ema: '**EMA (Exponential Moving Average)** gives more weight to recent closes than an SMA. NEXORA AI uses EMA 9, 21 and 50. When EMA 9 is above EMA 21, short-term momentum is positive. EMA crosses react faster than SMA crosses, and also give more false signals.',
  bollinger: '**Bollinger Bands** are a 20-day average with bands two standard deviations above and below. Wide bands mean volatile trading; narrow bands mean calm. Price near the upper band is relatively strong, near the lower band relatively weak. Touching a band is not by itself a buy or sell signal.',
  atr: '**ATR (Average True Range)** is the average daily trading range over 14 days. It measures how much a stock normally moves in a day. NEXORA AI also shows ATR as a % of price, which helps compare a volatile small-cap with a steady large-cap.',
  vwap: '**VWAP (Volume-Weighted Average Price)** is the average price weighted by traded quantity for a session. NEXORA AI estimates the latest session\'s VWAP as traded value ÷ traded quantity from the NSE history row. It is a session reference price, not a trading signal.',
  'moving average': 'A **moving average** smooths daily closes over a chosen window. Price above the 20-day, 50-day and 200-day averages suggests an uptrend; below all three suggests a downtrend. NEXORA AI shows SMA 20/50/100/200 and EMA 9/21/50.',
  'support and resistance': '**Support** is a price area where buying appeared before; **resistance** is an area where selling appeared before. NEXORA AI places them from swing highs and lows in recent daily data. They are reference areas, not guaranteed floors or ceilings.',
};

function explainAnswer(question) {
  const q = question.toLowerCase();
  const keys = ['rsi', 'macd', 'sma', 'ema', 'bollinger', 'atr', 'vwap', 'moving average', 'support and resistance']
    .filter((k) => new RegExp(`\\b${escapeRegExp(k)}\\b`).test(q));
  const picked = keys.length ? keys : ['rsi', 'macd'];
  const lines = [];
  for (const k of picked) {
    const text = INDICATOR_TEXT[k];
    if (text) lines.push(text, '');
  }
  lines.push('Each stock page shows live readings from the underlying NSE data, and the AI Signals / Screener pages show the rules NEXORA AI applies. Indicators describe past price action; they cannot guarantee future prices.');
  return lines.join('\n').trim();
}

export function composeLocalAnswer(intent, grounding, { advice = false } = {}) {
  const lines = [];

  if (intent === 'explain') {
    return grounding.explanation;
  }

  if (intent === 'stock') {
    const s = grounding.stock;
    if (advice) {
      lines.push('I cannot tell you whether to buy or sell a stock, and I cannot predict its price. Here is a factual read of the latest NSE data instead.', '');
    }
    lines.push(`**${s.symbol} — ${s.name}**`);
    lines.push(`${s.symbol} closed at **${inr(s.quote.price)}** on ${s.asOf}, ${headerWord(s.quote.changePct)}.`);
    lines.push('');
    const tilt = s.technicalTilt;
    lines.push(`**Technical tilt: ${tilt.label}** · score ${signedScore(tilt.scoreOutOf100)}/100 (${tilt.strength.toLowerCase()})`);
    lines.push(`_${tilt.counts.bullish} bullish, ${tilt.counts.bearish} bearish and ${tilt.counts.neutral} neutral checks._`);
    lines.push('');
    for (const signal of s.signals.slice(0, 8)) lines.push(`- **${signal.label}:** ${signal.detail}`);
    lines.push('');
    const ind = s.indicators || {};
    const extra = [];
    if (ind.macd?.line !== null && ind.macd?.line !== undefined) extra.push(`MACD ${fmtNum(ind.macd.line, 3)} vs signal ${fmtNum(ind.macd.signal, 3)} (${ind.macd.trend})`);
    if (ind.ema?.ema9 !== null && ind.ema?.ema9 !== undefined) extra.push(`EMA 9 ${inr(ind.ema.ema9)} vs EMA 21 ${inr(ind.ema.ema21)}`);
    if (ind.bollinger?.upper !== null && ind.bollinger?.upper !== undefined) extra.push(`Bollinger ${inr(ind.bollinger.lower)}–${inr(ind.bollinger.upper)}`);
    if (ind.atr14 !== null && ind.atr14 !== undefined) extra.push(`ATR (14) ${inr(ind.atr14)} (${fmtNum(ind.atrPct)}% of price)`);
    if (ind.vwap !== null && ind.vwap !== undefined) extra.push(`Latest-session VWAP ≈ ${inr(ind.vwap)}`);
    if (extra.length) {
      lines.push(`**Technical read:** ${extra.join('; ')}.`);
      lines.push('');
    }
    if (s.levels) {
      lines.push(`**Support / resistance:** support ${s.levels.support.map((v) => inr(v)).join(', ')}; resistance ${s.levels.resistance.map((v) => inr(v)).join(', ')}.`);
      lines.push('');
    }
    lines.push(`**What would change the view:** ${changeViewLine(s)}`);
    if (grounding.market) {
      const m = grounding.market;
      lines.push('', `**Market context:** Nifty 50 ${headerWord(m.benchmark.changePct)} on ${m.dataAsOf}; the overall market tilt is **${m.marketSignal.tilt.toLowerCase()}**. ${m.marketSignal.bottomLine}`);
    }
    return lines.join('\n');
  }

  if (intent === 'compare') {
    const [a, b] = grounding.stocks;
    if (advice) lines.push('I cannot tell you which stock to buy. Here is a side-by-side comparison of the latest NSE data.', '');
    lines.push(`**${a.symbol} vs ${b.symbol} — latest session (${grounding.dataAsOf})**`, '');
    lines.push(`| Metric | ${a.symbol} | ${b.symbol} |`, '|---|---:|---:|');
    lines.push(`| Close | ${inr(a.quote.price)} | ${inr(b.quote.price)} |`);
    lines.push(`| 1-day change | ${pct(a.quote.changePct)} | ${pct(b.quote.changePct)} |`);
    lines.push(`| 1-week return | ${pct(a.performance['1W']?.returnPct)} | ${pct(b.performance['1W']?.returnPct)} |`);
    lines.push(`| 1-month return | ${pct(a.performance['1M']?.returnPct)} | ${pct(b.performance['1M']?.returnPct)} |`);
    lines.push(`| 3-month return | ${pct(a.performance['3M']?.returnPct)} | ${pct(b.performance['3M']?.returnPct)} |`);
    lines.push(`| RSI (14) | ${fmtNum(a.rsi14)} | ${fmtNum(b.rsi14)} |`);
    lines.push(`| Technical tilt | ${a.technicalTilt.label} (${signedScore(a.technicalTilt.scoreOutOf100)}) | ${b.technicalTilt.label} (${signedScore(b.technicalTilt.scoreOutOf100)}) |`);
    lines.push('');
    const scoreOf = (s) => toNum(s.technicalTilt.scoreOutOf100, 0);
    const leader = scoreOf(a) >= scoreOf(b) ? a : b;
    const laggard = leader === a ? b : a;
    const read = [`${leader.symbol} has the stronger technical tilt (${signedScore(scoreOf(leader))} vs ${signedScore(scoreOf(laggard))}).`];
    const oneA = toNum(a.performance['1M']?.returnPct, null);
    const oneB = toNum(b.performance['1M']?.returnPct, null);
    if (oneA !== null && oneB !== null) {
      const stronger = oneA >= oneB ? a : b;
      const weaker = stronger === a ? b : a;
      read.push(`${stronger.symbol} has better 1-month momentum (${pct(stronger.performance['1M'].returnPct)} vs ${pct(weaker.performance['1M'].returnPct)}).`);
    }
    if (a.rsi14 !== null && b.rsi14 !== null) {
      const higher = a.rsi14 >= b.rsi14 ? a : b;
      read.push(`${higher.symbol} has the higher RSI (${fmtNum(higher.rsi14)} vs ${fmtNum(higher === a ? b.rsi14 : a.rsi14)}).`);
    }
    lines.push(`**Read:** ${read.join(' ')}`, '', '_Market cap and per-stock valuation are not provided by the NSE MCP servers._');
    return lines.join('\n');
  }

  if (intent === 'bullish_scan') {
    const g = grounding.scan;
    const dir = g.direction;
    lines.push(`**${dir === 'Bullish' ? 'Bullish' : 'Bearish'} stocks in the NEXORA scan**`);
    lines.push(`Latest daily data: ${g.scannedAt} · scanned **${g.symbolsScanned}** liquid NSE stocks.`);
    lines.push('');
    if (!g.rows.length) {
      lines.push(`No stock in the scanned universe currently meets the **${dir.toLowerCase()}** quick-tilt threshold (±25).`);
    } else {
      g.rows.slice(0, 10).forEach((r) => {
        lines.push(`- **${r.symbol}** — ${inr(r.price)} (${pct(r.changePct)}) · quick tilt score ${signedScore(r.score)}/100 · RSI ${fmtNum(r.rsi14)} · ${r.counts.bullish} bullish / ${r.counts.bearish} bearish checks`);
      });
    }
    lines.push('');
    lines.push(`**Universe:** NSE MCP does not publish the full NIFTY 50 constituent list, so the scan covers the NEXORA liquid universe: watchlist, popular NSE heavyweights and today's Nifty movers. Days covered: 3 months of daily closes.`);
    lines.push('**Method:** 7 equal-weight checks (price vs SMA 20 and 50, EMA 9 vs 21, MACD vs signal, RSI 14, volume confirmation, 1-month momentum). The Stock Analyzer adds 52-week range and relative strength for a full 8-check score. Not investment advice.');
    return lines.join('\n');
  }

  if (intent === 'unusual_volume') {
    const g = grounding.scan;
    lines.push('**Unusual volume — NEXORA scan**');
    lines.push(`Latest daily data: ${g.scannedAt} · scanned **${g.symbolsScanned}** liquid NSE stocks. An "unusual" day here means volume of at least 1.5× the 20-day average.`);
    lines.push('');
    const rows = g.rows;
    if (!rows.length) {
      lines.push('No stock in the scanned universe traded at 1.5× its 20-day average volume on the latest session. The highest ratios were:');
      lines.push('');
      g.topRatios.forEach((r) => lines.push(`- **${r.symbol}** — ${inr(r.price)} (${pct(r.changePct)}) · volume ${fmtNum(r.volumeRatio)}× the 20-day average · RSI ${fmtNum(r.rsi14)}`));
    } else {
      rows.forEach((r) => lines.push(`- **${r.symbol}** — ${inr(r.price)} (${pct(r.changePct)}) · volume **${fmtNum(r.volumeRatio)}×** the 20-day average · quick tilt ${r.tilt} (${signedScore(r.score)})`));
    }
    lines.push('');
    lines.push('_Volume describes participation. Heavy volume on an up day confirms buying; on a down day it confirms selling. It is not a prediction. The universe is the NEXORA liquid scan list._');
    return lines.join('\n');
  }

  if (intent === 'index') {
    const x = grounding.index;
    if (advice) lines.push('I cannot predict index levels. Here is a factual read of the latest NSE data instead.', '');
    lines.push(`**${x.index} — latest session (${x.asOfLabel})**`);
    lines.push(`${x.index} closed at **${fmtNum(x.close)}** points, ${headerWord(x.returns['1D'])} for the day.`);
    lines.push('');
    lines.push(`- **Returns:** 1W ${pct(x.returns['1W'])} · 1M ${pct(x.returns['1M'])} · 3M ${pct(x.returns['3M'])} · 6M ${pct(x.returns['6M'])} · 1Y ${pct(x.returns['1Y'])}`);
    if (x.high52w !== null) lines.push(`- **52-week range:** ${fmtNum(x.low52w)} – ${fmtNum(x.high52w)}${x.position52w !== null ? ` (at ${fmtNum(x.position52w)}% of the range)` : ''}`);
    if (x.sma20 !== null) lines.push(`- **Averages and momentum:** 20-day average ${fmtNum(x.sma20)}, 50-day average ${fmtNum(x.sma50)}, RSI (14) ${fmtNum(x.rsi14)}`);
    lines.push(`- **Trend read:** ${x.trend}.`);
    lines.push('');
    lines.push(`**What would change the view:** a sustained move back ${x.trend.startsWith('Up') ? 'below' : 'above'} the 20-day average (${fmtNum(x.sma20)}) would shift the short-term trend read.`);
    lines.push('_Indices are quoted in points, not rupees. Technical reads are descriptive, not forecasts or investment advice._');
    return lines.join('\n');
  }

  if (intent === 'market' || intent === 'movers') {
    const m = grounding.market;
    lines.push(marketHeadline(m));
    lines.push(...marketIntroLines(m));
    lines.push('', `**Bottom line:** ${m.marketSignal.bottomLine}`);
    if (intent === 'movers') {
      const all = m.allSecuritiesMovers;
      if (all?.gainers?.length) {
        lines.push('', '**Top gainers — all securities**');
        all.gainers.slice(0, 5).forEach((x, i) => lines.push(`${i + 1}. **${x.symbol}** (${x.series}) — ${inr(x.price)}, ${pct(x.changePct)}`));
      }
      if (all?.losers?.length) {
        lines.push('', '**Top losers — all securities**');
        all.losers.slice(0, 5).forEach((x, i) => lines.push(`${i + 1}. **${x.symbol}** (${x.series}) — ${inr(x.price)}, ${pct(x.changePct)}`));
      }
      if (m.mostActiveByValue?.length) {
        lines.push('', '**Most active by turnover**');
        m.mostActiveByValue.slice(0, 5).forEach((x, i) => lines.push(`${i + 1}. **${x.symbol}** — ${inr(x.close)}, ${pct(x.changePct)} · ${inr(x.tradedValueCr)} Cr`));
      }
      lines.push('', '_The all-securities list can include SME, bond and call-auction series. Check the series before comparing them with mainboard stocks._');
    }
    return lines.join('\n');
  }

  return composeHelpAnswer();
}

export function composeHelpAnswer() {
  return [
    'I am the NEXORA AI Assistant. I answer questions about the NSE market and listed stocks using the official NSE MCP servers.',
    '',
    'Try one of these:',
    ...HELP_SUGGESTIONS.map((q) => `- ${q}`),
    '',
    'I can explain price moves, breadth, sector performance, moving averages, RSI, MACD, volume, support and resistance, and 52-week ranges. I cannot predict prices or tell you to buy or sell.',
  ].join('\n');
}

export function llmConfig() {
  const apiKey = (process.env.LLM_API_KEY || '').trim();
  const baseUrl = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').trim().replace(/\/+$/, '');
  const model = (process.env.LLM_MODEL || 'gpt-4o-mini').trim();
  return { enabled: Boolean(apiKey), apiKey, baseUrl, model };
}

async function callLlm(question, grounding, { intent, advice, lang = 'en' }) {
  const config = llmConfig();
  if (!config.enabled) throw new Error('LLM is not configured.');
  const system = [
    'You are the NEXORA AI Assistant, an educational Indian stock-market assistant branded NEXORA AI (tagline: Intelligence Beyond Markets).',
    'Answer ONLY from the NSE MCP data in GROUNDING. If a fact is missing, say it is not available.',
    'Always state the data date. Never call the data real-time: say "latest available" or "delayed intraday".',
    'Never give buy/sell recommendations, price targets, or predictions. Explain bullish and bearish signals as possibilities, not guarantees.',
    'If the user asks whether to buy or sell, say you cannot advise and give a neutral factual read instead.',
    'Use Indian number formatting (₹ and lakh/crore where useful). Indices are in points, not rupees.',
    'Do not invent news, prices or indicators. Do not call this investment advice.',
    'Keep the answer under 230 words. Use short markdown sections and bullets. No links. End with one short line: "Not investment advice."',
    ...(lang === 'mr' ? ['Write the entire answer in simple Marathi using Devanagari script. Keep stock symbols, company names, NSE terms, indicator abbreviations (RSI, MACD, SMA, EMA, ATR, VWAP), numbers and the ₹ symbol unchanged. End with one short line: "हा गुंतवणूक सल्ला नाही."'] : []),
  ].join(' ');
  const user = JSON.stringify({ question, intent, asksForAdvice: advice, grounding });
  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({
      model: config.model, temperature: 0.2, max_tokens: 700,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    const body = (await response.text()).slice(0, 300);
    throw new Error(`LLM HTTP ${response.status}: ${body}`);
  }
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  const text = Array.isArray(content) ? content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('') : content;
  if (!text || !text.trim()) throw new Error('LLM returned an empty answer.');
  return text.trim();
}

/**
 * @param {string} question
 * @param {{ getStock: Function, getDashboard: Function, resolveSymbol: Function, runScan: Function, getIndexAnalysis: Function, detectIndex: Function }} deps
 */
export async function answerQuestion(question, deps, options = {}) {
  const clean = String(question || '').trim().slice(0, 600);
  const lang = options?.lang === 'mr' || options?.lang === 'en' ? options.lang : (/[\u0900-\u097F]/.test(clean) ? 'mr' : 'en');
  const mr = lang === 'mr';
  const helpFollow = mr ? MR_HELP_SUGGESTIONS : HELP_SUGGESTIONS;
  const base = { question: clean, disclaimer: mr ? 'फक्त शैक्षणिक माहिती. हा गुंतवणूक सल्ला नाही.' : 'Educational information only. Not investment advice.', generatedAt: new Date().toISOString() };
  if (clean.length < 3) {
    return { ...base, intent: 'help', mode: 'guided', answer: mr ? composeMrHelp() : composeHelpAnswer(), dataAsOf: null, dataAsOfLabel: null, toolsUsed: [], followUps: helpFollow };
  }

  const advice = isAdviceQuestion(clean) || MR_ADVICE_RE.test(clean);
  const lower = clean.toLowerCase();

  // Definitions and "explain X" questions do not need market data.
  if ((EXPLAIN_RE.test(lower) || MR_EXPLAIN_TERMS_RE.test(clean)) && (EXPLAIN_TRIGGER_RE.test(lower) || MR_EXPLAIN_TRIGGER_RE.test(clean)) && !/analy[sz]e|price|quote|today|market/.test(lower)) {
    return {
      ...base, intent: 'explain', mode: 'guided', answer: mr ? explainAnswerMr(clean) : explainAnswer(clean),
      dataAsOf: null, dataAsOfLabel: null, toolsUsed: [], followUps: helpFollow,
    };
  }

  const symbols = await extractSymbols(clean, deps.resolveSymbol);
  const wantsCompare = (COMPARE_RE.test(clean) || MR_COMPARE_RE.test(clean)) && symbols.length >= 2;
  const wantsMarketContext = MARKET_CONTEXT_RE.test(clean) || /(बाजार|मार्केट|निफ्टी|इंडेक्स|सेक्टर)/.test(clean);
  const indexName = deps.detectIndex ? deps.detectIndex(clean) : null;

  let intent = 'help';
  let grounding = {};
  let toolsUsed = [];
  let dataAsOf = null;

  try {
    if (wantsCompare) {
      const [a, b] = await Promise.all([deps.getStock(symbols[0]), deps.getStock(symbols[1])]);
      intent = 'compare';
      dataAsOf = a.asOf;
      grounding = { stocks: [briefStock(a), briefStock(b)], dataAsOf: longDate(dataAsOf) };
      toolsUsed = [...new Set([...a.toolsUsed, ...b.toolsUsed])];
    } else if (symbols.length >= 1) {
      const stock = await deps.getStock(symbols[0]);
      const dashboard = wantsMarketContext ? await deps.getDashboard() : null;
      intent = 'stock';
      dataAsOf = stock.asOf;
      grounding = { stock: briefStock(stock), dataAsOf: stock.asOfLabel, ...(dashboard ? { market: briefMarket(dashboard) } : {}) };
      toolsUsed = [...new Set([...stock.toolsUsed, ...(dashboard ? ['cm_get_market_wrap', 'get_market_breadth', 'get_market_mood'] : [])])];
    } else if (BULLISH_SCAN_RE.test(clean) || MR_BULLISH_SCAN_RE.test(clean)) {
      const scan = await deps.runScan();
      const bearWord = /\bbearish\b|बेअरिश|मंदी/i.test(clean);
      const bullWord = /\bbullish\b|बुलिश|तेजी/i.test(clean);
      const direction = bearWord && !bullWord ? 'Bearish' : 'Bullish';
      const rows = scan.rows.filter((r) => r.tilt === direction).sort((a, b) => (direction === 'Bullish' ? b.score - a.score : a.score - b.score));
      intent = 'bullish_scan';
      dataAsOf = rows[0]?.priceDate || scan.rows[0]?.priceDate || null;
      grounding = { scan: { direction, rows, scannedAt: dataAsOf ? longDate(dataAsOf) : longDate(scan.scannedAt), symbolsScanned: scan.symbolsScanned } };
      toolsUsed = ['get_stock_history', 'get_bulk_quote'];
    } else if (UNUSUAL_VOLUME_RE.test(clean) || MR_UNUSUAL_VOLUME_RE.test(clean)) {
      const scan = await deps.runScan();
      const rows = scan.rows.filter((r) => r.unusualVolume).sort((a, b) => (b.volumeRatio ?? 0) - (a.volumeRatio ?? 0));
      const topRatios = scan.rows.slice().sort((a, b) => (b.volumeRatio ?? 0) - (a.volumeRatio ?? 0)).slice(0, 5);
      intent = 'unusual_volume';
      dataAsOf = rows[0]?.priceDate || scan.rows[0]?.priceDate || null;
      grounding = { scan: { rows, topRatios, scannedAt: dataAsOf ? longDate(dataAsOf) : longDate(scan.scannedAt), symbolsScanned: scan.symbolsScanned } };
      toolsUsed = ['get_stock_history', 'get_bulk_quote'];
    } else if (indexName) {
      const idx = await deps.getIndexAnalysis(indexName);
      intent = 'index';
      dataAsOf = idx.asOf;
      grounding = { index: idx };
      toolsUsed = idx.toolsUsed;
    } else if ((MOVERS_RE.test(clean) || MR_MOVERS_RE.test(clean)) && (MOVERS_STRONG_RE.test(clean) || MR_MOVERS_STRONG_RE.test(clean))) {
      const dashboard = await deps.getDashboard();
      intent = 'movers';
      dataAsOf = `${dashboard.nifty.historyWindow.to}T15:30:00`;
      grounding = { market: briefMarket(dashboard), dataAsOf: dashboard.sessionLabel };
      toolsUsed = ['cm_get_market_wrap', 'nse_get_market_movers', 'get_market_breadth', 'get_top_by_volume'];
    } else if (MARKET_RE.test(clean) || MR_MARKET_RE.test(clean)) {
      const dashboard = await deps.getDashboard();
      intent = 'market';
      dataAsOf = `${dashboard.nifty.historyWindow.to}T15:30:00`;
      grounding = { market: briefMarket(dashboard), dataAsOf: dashboard.sessionLabel };
      toolsUsed = ['cm_get_market_wrap', 'cm_get_live_indices', 'get_market_breadth', 'get_market_mood'];
    }
  } catch (error) {
    console.error('[assistant] NSE data error:', error.message);
    return {
      ...base, intent: 'error', mode: 'guided',
      answer: mr
        ? `या प्रश्नासाठी आवश्यक NSE डेटा मिळू शकला नाही. ${error.message}\n\nNSE सर्व्हर कधीकधी 502/504 एरर देतात किंवा 1-2 मिनिटे टाइमआउट होतात. थोड्या वेळाने पुन्हा प्रयत्न करा.`
        : `I could not get the NSE data needed for that question. ${error.message}\n\nNSE servers sometimes return 502/504 errors or time out for 1-2 minutes. Wait a moment and try again.`,
      dataAsOf: null, dataAsOfLabel: null, toolsUsed: [], followUps: helpFollow,
    };
  }

  if (intent === 'help') {
    return { ...base, intent, mode: 'guided', answer: mr ? composeMrHelp() : composeHelpAnswer(), dataAsOf: null, dataAsOfLabel: null, toolsUsed: [], followUps: helpFollow };
  }

  const local = mr ? composeMrAnswer(intent, grounding, { advice }) : composeLocalAnswer(intent, grounding, { advice });
  const config = llmConfig();
  let mode = 'guided';
  let answer = local;
  if (config.enabled) {
    try {
      answer = await callLlm(clean, grounding, { intent, advice, lang });
      mode = 'ai';
    } catch (error) {
      console.error('[assistant] AI writer failed:', error.message);
      answer = mr
        ? `${local}\n\n_AI लेखकाशी संपर्क होऊ शकला नाही, म्हणून हे उत्तर गाइडेड मोडमधून आले आहे. LLM_API_KEY, LLM_BASE_URL आणि LLM_MODEL तपासा._`
        : `${local}\n\n_The AI writer could not be reached, so this answer comes from Guided mode. Check LLM_API_KEY, LLM_BASE_URL and LLM_MODEL._`;
    }
  }

  const enFollowUps = intent === 'stock'
    ? [`Compare ${symbols[0]} with a peer`, 'How is the overall market?', 'What does the RSI reading mean?']
    : intent === 'compare'
      ? ['How is the overall market?', `Is ${symbols[0]} above its 50-day average?`, 'Show top gainers and losers']
      : intent === 'index'
        ? ['How is the overall market?', 'Analyze RELIANCE.', 'Show NIFTY 50 bullish stocks.']
        : intent === 'bullish_scan' || intent === 'unusual_volume'
          ? ['Analyze RELIANCE.', 'Explain today\'s market trend.', 'Compare TCS and INFY.']
          : ['Explain today\'s market trend.', 'Compare TCS and INFY.', 'Show NIFTY 50 bullish stocks.'];
  const followUps = mr ? mrFollowUps(intent, symbols) : enFollowUps;
  const label = grounding.dataAsOf || (dataAsOf ? longDate(dataAsOf) : null);

  return { ...base, intent, mode, answer, dataAsOf, dataAsOfLabel: label, toolsUsed, followUps };
}
