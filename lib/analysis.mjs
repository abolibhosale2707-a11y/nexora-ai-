// NEXORA AI — analysis helpers, technical indicators and the transparent rule-based signal engine.
// Nothing here predicts prices. Every signal is a description of the latest available NSE data.

export const POPULAR_STOCKS = [
  { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy', industry: 'Oil to Chemicals' },
  { symbol: 'TCS', name: 'Tata Consultancy Services', sector: 'Information Technology', industry: 'IT Services' },
  { symbol: 'HDFCBANK', name: 'HDFC Bank', sector: 'Financial Services', industry: 'Private Bank' },
  { symbol: 'ICICIBANK', name: 'ICICI Bank', sector: 'Financial Services', industry: 'Private Bank' },
  { symbol: 'INFY', name: 'Infosys', sector: 'Information Technology', industry: 'IT Services' },
  { symbol: 'SBIN', name: 'State Bank of India', sector: 'Financial Services', industry: 'Public Sector Bank' },
  { symbol: 'BHARTIARTL', name: 'Bharti Airtel', sector: 'Telecom', industry: 'Telecom Services' },
  { symbol: 'ITC', name: 'ITC', sector: 'FMCG', industry: 'Cigarettes & Packaged Foods' },
  { symbol: 'LT', name: 'Larsen & Toubro', sector: 'Capital Goods', industry: 'Construction & Engineering' },
  { symbol: 'AXISBANK', name: 'Axis Bank', sector: 'Financial Services', industry: 'Private Bank' },
  { symbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank', sector: 'Financial Services', industry: 'Private Bank' },
  { symbol: 'HINDUNILVR', name: 'Hindustan Unilever', sector: 'FMCG', industry: 'Personal Care & Foods' },
  { symbol: 'HCLTECH', name: 'HCL Technologies', sector: 'Information Technology', industry: 'IT Services' },
  { symbol: 'WIPRO', name: 'Wipro', sector: 'Information Technology', industry: 'IT Services' },
  { symbol: 'TECHM', name: 'Tech Mahindra', sector: 'Information Technology', industry: 'IT Services' },
  { symbol: 'MARUTI', name: 'Maruti Suzuki India', sector: 'Automobile', industry: 'Passenger Vehicles' },
  { symbol: 'TATAMOTORS', name: 'Tata Motors', sector: 'Automobile', industry: 'Automobiles' },
  { symbol: 'TATASTEEL', name: 'Tata Steel', sector: 'Metals', industry: 'Iron & Steel' },
  { symbol: 'HINDALCO', name: 'Hindalco Industries', sector: 'Metals', industry: 'Aluminium' },
  { symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical Industries', sector: 'Pharmaceuticals', industry: 'Pharmaceuticals' },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance', sector: 'Financial Services', industry: 'NBFC' },
  { symbol: 'ADANIENT', name: 'Adani Enterprises', sector: 'Conglomerate', industry: 'Diversified' },
  { symbol: 'POWERGRID', name: 'Power Grid Corporation of India', sector: 'Utilities', industry: 'Power Transmission' },
  { symbol: 'NTPC', name: 'NTPC', sector: 'Utilities', industry: 'Power Generation' },
  { symbol: 'ONGC', name: 'Oil and Natural Gas Corporation', sector: 'Energy', industry: 'Oil & Gas Exploration' },
  { symbol: 'COALINDIA', name: 'Coal India', sector: 'Energy', industry: 'Coal Mining' },
  { symbol: 'TITAN', name: 'Titan Company', sector: 'Consumer Durables', industry: 'Jewellery & Watches' },
  { symbol: 'NESTLEIND', name: 'Nestle India', sector: 'FMCG', industry: 'Packaged Foods' },
  { symbol: 'CIPLA', name: 'Cipla', sector: 'Pharmaceuticals', industry: 'Pharmaceuticals' },
  { symbol: 'DRREDDY', name: "Dr. Reddy's Laboratories", sector: 'Pharmaceuticals', industry: 'Pharmaceuticals' },
  { symbol: 'EICHERMOT', name: 'Eicher Motors', sector: 'Automobile', industry: 'Two Wheelers' },
  { symbol: 'HEROMOTOCO', name: 'Hero MotoCorp', sector: 'Automobile', industry: 'Two Wheelers' },
  { symbol: 'BAJAJ-AUTO', name: 'Bajaj Auto', sector: 'Automobile', industry: 'Two Wheelers' },
  { symbol: 'M&M', name: 'Mahindra & Mahindra', sector: 'Automobile', industry: 'Automobiles' },
  { symbol: 'TRENT', name: 'Trent', sector: 'Consumer Services', industry: 'Retail' },
  { symbol: 'DLF', name: 'DLF', sector: 'Realty', industry: 'Real Estate' },
  { symbol: 'BEL', name: 'Bharat Electronics', sector: 'Capital Goods', industry: 'Defence Electronics' },
  { symbol: 'HAL', name: 'Hindustan Aeronautics', sector: 'Capital Goods', industry: 'Defence Aerospace' },
  { symbol: 'IRCTC', name: 'Indian Railway Catering and Tourism Corporation', sector: 'Consumer Services', industry: 'Railway Catering & Tourism' },
  { symbol: 'PAYTM', name: 'One 97 Communications (Paytm)', sector: 'Financial Services', industry: 'Payments' },
  { symbol: 'ETERNAL', name: 'Eternal (Zomato)', sector: 'Consumer Services', industry: 'Food Delivery' },
  { symbol: 'GRASIM', name: 'Grasim Industries', sector: 'Conglomerate', industry: 'Cement & Diversified' },
];

export const COMPANY_NAMES = Object.fromEntries(POPULAR_STOCKS.map((s) => [s.symbol, s.name]));
export const COMPANY_META = Object.fromEntries(POPULAR_STOCKS.map((s) => [s.symbol, { name: s.name, sector: s.sector, industry: s.industry }]));

export const DEFAULT_WATCHLIST = [
  'RELIANCE', 'TCS', 'HDFCBANK', 'ICICIBANK', 'INFY', 'SBIN', 'BHARTIARTL', 'ITC',
];

const EXTRA_ALIASES = {
  RELIANCE: ['reliance', 'ril', 'reliance industries'],
  TCS: ['tata consultancy', 'tata consultancy services'],
  HDFCBANK: ['hdfc bank', 'hdfc'],
  ICICIBANK: ['icici bank', 'icici'],
  INFY: ['infosys'],
  SBIN: ['sbi', 'state bank of india', 'state bank'],
  BHARTIARTL: ['bharti airtel', 'airtel', 'bharti'],
  LT: ['l&t', 'larsen', 'larsen & toubro', 'larsen and toubro'],
  AXISBANK: ['axis bank'],
  KOTAKBANK: ['kotak mahindra bank', 'kotak bank', 'kotak'],
  HINDUNILVR: ['hindustan unilever', 'hul'],
  HCLTECH: ['hcl tech', 'hcl technologies', 'hcl'],
  TECHM: ['tech mahindra'],
  TATAMOTORS: ['tata motors'],
  TATASTEEL: ['tata steel'],
  SUNPHARMA: ['sun pharma', 'sun pharmaceutical'],
  BAJFINANCE: ['bajaj finance'],
  ADANIENT: ['adani enterprises', 'adani enterprises ltd'],
  POWERGRID: ['power grid'],
  COALINDIA: ['coal india'],
  NESTLEIND: ['nestle', 'nestle india'],
  DRREDDY: ['dr reddy', 'dr. reddy', 'dr reddys'],
  EICHERMOT: ['eicher motors', 'eicher'],
  HEROMOTOCO: ['hero motocorp', 'hero moto corp'],
  'BAJAJ-AUTO': ['bajaj auto'],
  'M&M': ['mahindra & mahindra', 'mahindra and mahindra', 'mahindra'],
  ETERNAL: ['zomato', 'eternal'],
  PAYTM: ['paytm', 'one97'],
  IRCTC: ['irctc'],
  BEL: ['bharat electronics'],
  HAL: ['hindustan aeronautics'],
  GRASIM: ['grasim'],
  DIVISLAB: ['divis lab', 'divis', 'divislab'],
};

const aliasRows = [];
for (const [symbol, names] of Object.entries(EXTRA_ALIASES)) {
  aliasRows.push({ symbol, alias: symbol.toLowerCase() });
  for (const alias of names) aliasRows.push({ symbol, alias });
}
for (const { symbol } of POPULAR_STOCKS) {
  if (!aliasRows.some((row) => row.symbol === symbol && row.alias === symbol.toLowerCase())) {
    aliasRows.push({ symbol, alias: symbol.toLowerCase() });
  }
}
export const ALIAS_ROWS = aliasRows
  .filter((row) => row.alias.length >= 2)
  .sort((a, b) => b.alias.length - a.alias.length);

export function companyName(symbol) {
  return COMPANY_NAMES[symbol] || symbol;
}

export function companyMeta(symbol, names = {}) {
  const base = COMPANY_META[symbol];
  return {
    name: names[symbol] || base?.name || COMPANY_NAMES[symbol] || symbol,
    sector: base?.sector || null,
    industry: base?.industry || null,
  };
}

// NSE's sector ticks are abbreviated. These are friendlier labels for the dashboard.
const SECTOR_LABELS = {
  'AUTO': 'Auto', 'FINSRV25 50': 'Financial Services 25/50', 'FMCG': 'FMCG', 'IT': 'IT', 'MEDIA': 'Media',
  'METAL': 'Metal', 'PHARMA': 'Pharma', 'PSU BANK': 'PSU Bank', 'PVT BANK': 'Private Bank', 'REALTY': 'Realty',
  'HEALTHCARE': 'Healthcare', 'CONSR DURBL': 'Consumer Durables', 'OIL AND GAS': 'Oil & Gas',
  'MIDSML HLTH': 'Mid/Small Healthcare', 'FINSEREXBNK': 'Financial Services ex-Bank',
  'MS FIN SERV': 'Mid/Small Financial Services', 'MS IT TELCM': 'Mid/Small IT & Telecom', 'CHEMICALS': 'Chemicals',
  '500 HEALTH': 'Nifty 500 Healthcare', 'REITS REALTY': 'REITs & Realty', 'CEMENT': 'Cement',
};

export function friendlySectorName(raw) {
  const short = String(raw || '').replace(/^NIFTY\s*/, '').trim();
  return SECTOR_LABELS[short] || short;
}

export function toNum(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

const numberFmt = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compactFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function fmtNum(value, digits = 2) {
  const n = toNum(value, null);
  if (n === null) return '—';
  if (digits === 0) return intFmt.format(n);
  return digits === 2 ? numberFmt.format(n) : compactFmt.format(n);
}

export function inr(value) {
  const n = toNum(value, null);
  return n === null ? '—' : `₹${numberFmt.format(n)}`;
}

export function pct(value) {
  const n = toNum(value, null);
  if (n === null) return '—';
  return `${n > 0 ? '+' : ''}${numberFmt.format(n)}%`;
}

export function compactShares(value) {
  const n = toNum(value, null);
  if (n === null) return '—';
  if (n >= 1e7) return `${compactFmt.format(n / 1e7)} Cr`;
  if (n >= 1e5) return `${compactFmt.format(n / 1e5)} L`;
  return compactFmt.format(n);
}

export function compactCrore(value) {
  const n = toNum(value, null);
  if (n === null) return '—';
  if (n >= 100000) return `₹${compactFmt.format(n / 100000)} L Cr`;
  return `₹${compactFmt.format(n)} Cr`;
}

const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
const MONTH_NAMES = Object.keys(MONTHS);

// "24-Dec-2026 16:00:28" -> Date (UTC fields represent IST wall-clock time).
export function parseNseStamp(stamp) {
  const m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(stamp || ''));
  if (!m || MONTHS[m[2]] === undefined) return null;
  return new Date(Date.UTC(+m[3], MONTHS[m[2]], +m[1], +m[4], +m[5], +(m[6] || 0)));
}

function istClock(hour24, minute) {
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour}:${minute} ${suffix} IST`;
}

// "24-Dec-2026 16:00:28" -> "24 Dec 2026, 4:00 PM IST"; "2026-12-24" -> "24 Dec 2026"
export function longDate(value) {
  if (!value) return 'latest session';
  const stamp = parseNseStamp(value);
  if (stamp) {
    const d = stamp.getUTCDate();
    const mon = MONTH_NAMES[stamp.getUTCMonth()];
    const y = stamp.getUTCFullYear();
    return `${d} ${mon} ${y}, ${istClock(stamp.getUTCHours(), String(stamp.getUTCMinutes()).padStart(2, '0'))}`;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (m) return `${+m[3]} ${MONTH_NAMES[+m[2] - 1]} ${m[1]}`;
  return String(value);
}

function changeWord(value) {
  const n = toNum(value, 0);
  if (n > 0) return `rose ${numberFmt.format(Math.abs(n))}%`;
  if (n < 0) return `fell ${numberFmt.format(Math.abs(n))}%`;
  return 'was flat';
}

export function lastSMA(values, period) {
  if (!Array.isArray(values) || values.length < period) return null;
  const slice = values.slice(-period);
  return slice.reduce((acc, v) => acc + v, 0) / period;
}

// ---------------------------------------------------------------------------
// Indicator series. Each returns an array aligned to the input closes/highs.
// Early positions are null when there is not enough data. Never guesses.
// ---------------------------------------------------------------------------
export function smaSeries(values, period) {
  const out = new Array(values.length).fill(null);
  if (values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function emaSeries(values, period) {
  const out = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = null;
  for (let i = 0; i < values.length; i += 1) {
    if (i < period - 1) continue;
    if (prev === null) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j += 1) sum += values[j];
      prev = sum / period;
    } else {
      prev = values[i] * k + prev * (1 - k);
    }
    out[i] = prev;
  }
  return out;
}

// Wilder's RSI series.
export function rsiSeries(closes, period = 14) {
  const out = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = closes[i] - closes[i - 1];
    gains += Math.max(diff, 0);
    losses += Math.max(-diff, 0);
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < closes.length; i += 1) {
    const diff = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(diff, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-diff, 0)) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function computeRSI(closes, period = 14) {
  if (!Array.isArray(closes) || closes.length <= period) return null;
  const series = rsiSeries(closes, period);
  return series[series.length - 1];
}

export function macdSeries(closes, fast = 12, slow = 26, signalPeriod = 9) {
  const emaFast = emaSeries(closes, fast);
  const emaSlow = emaSeries(closes, slow);
  const macd = closes.map((_, i) => (emaFast[i] !== null && emaSlow[i] !== null ? emaFast[i] - emaSlow[i] : null));
  const valid = macd.filter((v) => v !== null);
  const signalValid = emaSeries(valid, signalPeriod);
  const offset = macd.findIndex((v) => v !== null);
  const signal = new Array(closes.length).fill(null);
  if (offset >= 0) signalValid.forEach((v, i) => { if (v !== null) signal[offset + i] = v; });
  const hist = macd.map((v, i) => (v !== null && signal[i] !== null ? v - signal[i] : null));
  return { macd, signal, hist };
}

export function bollingerSeries(closes, period = 20, mult = 2) {
  const middle = smaSeries(closes, period);
  const upper = new Array(closes.length).fill(null);
  const lower = new Array(closes.length).fill(null);
  for (let i = period - 1; i < closes.length; i += 1) {
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = middle[i];
    const variance = slice.reduce((acc, v) => acc + (v - mean) ** 2, 0) / period;
    const sd = Math.sqrt(variance);
    upper[i] = mean + mult * sd;
    lower[i] = mean - mult * sd;
  }
  return { upper, middle, lower };
}

export function atrSeries(highs, lows, closes, period = 14) {
  const tr = closes.map((c, i) => {
    if (i === 0) return highs[i] - lows[i];
    const prev = closes[i - 1];
    return Math.max(highs[i] - lows[i], Math.abs(highs[i] - prev), Math.abs(lows[i] - prev));
  });
  const out = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let prev = tr.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  out[period] = prev;
  for (let i = period + 1; i < closes.length; i += 1) {
    prev = (prev * (period - 1) + tr[i]) / period;
    out[i] = prev;
  }
  return out;
}

export function lastOf(series) {
  for (let i = series.length - 1; i >= 0; i -= 1) if (series[i] !== null && Number.isFinite(series[i])) return series[i];
  return null;
}

function round(value, digits = 2) {
  const n = toNum(value, null);
  if (n === null) return null;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

function directionOf(diff, tolerance) {
  if (diff > tolerance) return 'bullish';
  if (diff < -tolerance) return 'bearish';
  return 'neutral';
}

// Pivot-based support and resistance from a daily history window.
// Uses the highest/lowest closes and swing highs/lows. Descriptive, not predictive.
export function supportResistance(rows, price) {
  if (!Array.isArray(rows) || rows.length < 15) return null;
  const windowRows = rows.slice(-60);
  const highs = windowRows.map((r) => r.high).filter((v) => v > 0);
  const lows = windowRows.map((r) => r.low).filter((v) => v > 0);
  if (!highs.length || !lows.length) return null;
  const recent = windowRows.slice(-20);
  const swingHigh = Math.max(...recent.map((r) => r.high));
  const swingLow = Math.min(...recent.map((r) => r.low));
  const sortedHighs = highs.slice().sort((a, b) => b - a);
  const sortedLows = lows.slice().sort((a, b) => a - b);
  const topHigh = sortedHighs[0];
  const deepLow = sortedLows[0];
  const resistance = [...new Set([swingHigh, topHigh].map((v) => round(v)))].filter((v) => v !== null).sort((a, b) => a - b);
  const support = [...new Set([swingLow, deepLow].map((v) => round(v)))].filter((v) => v !== null).sort((a, b) => b - a);
  return {
    support,
    resistance,
    basis: `Swing levels from the last ${windowRows.length} trading days (20-day swing and ${windowRows.length}-day extreme). These are reference levels, not targets.`,
    price: round(price),
  };
}

// ---------------------------------------------------------------------------
// Signal engine (rule-based, transparent). Weights add up to 7.5.
// ---------------------------------------------------------------------------
function buildSignals(view) {
  const { quote, averages, rsi14, volume, range, performance, relative } = view;
  const price = quote.price;
  const rows = [];
  const add = (label, direction, weight, value, detail) => rows.push({ label, direction, weight, value, detail });

  if (averages.sma20 !== null) {
    const diff = ((price - averages.sma20) / averages.sma20) * 100;
    add('Short-term trend (20D)', directionOf(diff, 0.2), 0.75, `${pct(diff)} vs 20D avg`,
      `Price is ${numberFmt.format(Math.abs(diff))}% ${diff >= 0 ? 'above' : 'below'} its 20-day average (${inr(averages.sma20)}).`);
  }
  if (averages.sma50 !== null) {
    const diff = ((price - averages.sma50) / averages.sma50) * 100;
    add('Medium-term trend (50D)', directionOf(diff, 0.2), 1.25, `${pct(diff)} vs 50D avg`,
      `Price is ${numberFmt.format(Math.abs(diff))}% ${diff >= 0 ? 'above' : 'below'} its 50-day average (${inr(averages.sma50)}).`);
  }
  if (averages.sma200 !== null) {
    const diff = ((price - averages.sma200) / averages.sma200) * 100;
    add('Long-term trend (200D)', directionOf(diff, 0.2), 1.25, `${pct(diff)} vs 200D avg`,
      `Price is ${numberFmt.format(Math.abs(diff))}% ${diff >= 0 ? 'above' : 'below'} its 200-day average (${inr(averages.sma200)}).`);
  }
  const oneMonth = toNum(performance?.['1M']?.returnPct, null);
  if (oneMonth !== null) {
    const dir = oneMonth > 2 ? 'bullish' : oneMonth < -2 ? 'bearish' : 'neutral';
    add('1-month momentum', dir, 1, pct(oneMonth),
      `The stock ${oneMonth >= 0 ? 'gained' : 'lost'} ${numberFmt.format(Math.abs(oneMonth))}% in the last month.`);
  }
  if (rsi14 !== null) {
    let dir = 'neutral';
    let label = 'RSI (14) momentum';
    let detail = `RSI (14) is ${numberFmt.format(rsi14)}. Momentum is balanced.`;
    if (rsi14 > 70) {
      dir = 'bearish'; label = 'RSI (14): overbought';
      detail = `RSI (14) is ${numberFmt.format(rsi14)}. That is overbought, so the price is stretched and pullback risk is higher.`;
    } else if (rsi14 < 30) {
      dir = 'bullish'; label = 'RSI (14): oversold';
      detail = `RSI (14) is ${numberFmt.format(rsi14)}. That is oversold, so a short-term rebound is possible.`;
    } else if (rsi14 >= 55) {
      dir = 'bullish'; detail = `RSI (14) is ${numberFmt.format(rsi14)}. Momentum is positive.`;
    } else if (rsi14 <= 45) {
      dir = 'bearish'; detail = `RSI (14) is ${numberFmt.format(rsi14)}. Momentum is weak.`;
    }
    add(label, dir, 1, numberFmt.format(rsi14), detail);
  }
  const volRatio = volume.ratio;
  if (volRatio !== null) {
    let dir = 'neutral';
    let detail = `Latest volume is ${numberFmt.format(volRatio)}× the 20-day average. Volume is near normal.`;
    if (volRatio >= 1.5 && quote.change >= 0) {
      dir = 'bullish'; detail = `Latest volume is ${numberFmt.format(volRatio)}× the 20-day average. Heavy volume confirms the price rise.`;
    } else if (volRatio >= 1.5 && quote.change < 0) {
      dir = 'bearish'; detail = `Latest volume is ${numberFmt.format(volRatio)}× the 20-day average. Heavy volume confirms the price fall.`;
    } else if (volRatio <= 0.7) {
      detail = `Latest volume is ${numberFmt.format(volRatio)}× the 20-day average. Low participation gives a weak confirmation.`;
    }
    add('Volume confirmation', dir, 0.75, `${numberFmt.format(volRatio)}× avg`, detail);
  }
  if (range.positionPct !== null) {
    let dir = 'neutral';
    let detail = `Price sits at ${numberFmt.format(range.positionPct)}% of its 52-week range (${inr(range.low)} to ${inr(range.high)}).`;
    if (range.positionPct >= 70) { dir = 'bullish'; detail += ' It is near the upper end of the range.'; }
    else if (range.positionPct <= 30) { dir = 'bearish'; detail += ' It is near the lower end of the range.'; }
    add('52-week position', dir, 0.75, `${numberFmt.format(range.positionPct)}% of range`, detail);
  }
  if (relative && toNum(relative.outperformancePctPoints, null) !== null) {
    const out = relative.outperformancePctPoints;
    const dir = out > 2 ? 'bullish' : out < -2 ? 'bearish' : 'neutral';
    add('Relative strength vs Nifty 50', dir, 0.75, `${out > 0 ? '+' : ''}${numberFmt.format(out)} pp`,
      `3-month return is ${pct(relative.stockReturnPct)} versus Nifty 50 ${pct(relative.indexReturnPct)}: ${out >= 0 ? 'outperformance' : 'underperformance'} of ${numberFmt.format(Math.abs(out))} percentage points.`);
  }

  const totalWeight = rows.reduce((sum, row) => sum + row.weight, 0);
  const rawScore = rows.reduce((sum, row) => sum + (row.direction === 'bullish' ? row.weight : row.direction === 'bearish' ? -row.weight : 0), 0);
  const score = totalWeight ? Math.round((rawScore / totalWeight) * 100) : 0;
  const tilt = score >= 25 ? 'Bullish' : score <= -25 ? 'Bearish' : 'Neutral';
  const abs = Math.abs(score);
  const strength = abs >= 60 ? 'Strong' : abs >= 35 ? 'Moderate' : abs < 25 ? 'None' : 'Mild';
  const counts = {
    bullish: rows.filter((r) => r.direction === 'bullish').length,
    bearish: rows.filter((r) => r.direction === 'bearish').length,
    neutral: rows.filter((r) => r.direction === 'neutral').length,
  };
  return { signals: rows, tilt, score, strength, counts, totalWeight };
}

export function buildStockView(raw) {
  const {
    symbol, quoteResult, historyResult, sma50Result, sma100Result, sma200Result,
    rangeResult, performanceResult, relativeResult, volatilityResult, corporateActionsResult,
  } = raw;
  const q = quoteResult?.stock;
  if (!q) throw new Error(`No quote was returned for ${symbol}.`);

  const history = (historyResult?.data || [])
    .map((row) => ({
      date: row.date,
      open: toNum(row.open, 0),
      high: toNum(row.high, 0),
      low: toNum(row.low, 0),
      close: toNum(row.close, 0),
      volume: toNum(row.volume, 0),
      value: toNum(row.totalTradedValue, null),
    }))
    .filter((row) => row.date && row.close !== null);
  if (history.length < 2) throw new Error(`Price history is not available for ${symbol}.`);

  const closes = history.map((row) => row.close);
  const highs = history.map((row) => row.high);
  const lows = history.map((row) => row.low);
  const volumes = history.map((row) => row.volume);
  const lastRow = history[history.length - 1];
  const price = toNum(q.lastTradedPrice, lastRow.close);
  const prevClose = toNum(q.preClosePrice, lastRow.close);
  const change = toNum(q.change, price - prevClose);
  const changePct = toNum(q.perChange, prevClose ? ((price - prevClose) / prevClose) * 100 : 0);

  const sma20Series = smaSeries(closes, 20);
  const sma50Series = smaSeries(closes, 50);
  const ema9Series = emaSeries(closes, 9);
  const ema21Series = emaSeries(closes, 21);
  const ema50Series = emaSeries(closes, 50);
  const rsi = rsiSeries(closes, 14);
  const macd = macdSeries(closes);
  const bb = bollingerSeries(closes, 20, 2);
  const atr = atrSeries(highs, lows, closes, 14);

  const sma20 = lastOf(sma20Series);
  const sma50 = toNum(sma50Result, lastOf(sma50Series));
  const sma100 = toNum(sma100Result, null);
  const sma200 = toNum(sma200Result, null);
  const rsi14 = lastOf(rsi);

  const lastVolume = toNum(q.volume, volumes[volumes.length - 1]);
  const volWindow = volumes.slice(-20).filter((v) => v > 0);
  const avgVolume20 = volWindow.length ? volWindow.reduce((a, b) => a + b, 0) / volWindow.length : null;
  const volumeRatio = avgVolume20 ? lastVolume / avgVolume20 : null;

  const performanceRaw = performanceResult?.performance || {};
  const performance = {};
  for (const key of ['1W', '1M', '3M', '6M', '1Y']) {
    if (performanceRaw[key]) performance[key] = { returnPct: toNum(performanceRaw[key].return_pct, null), startDate: performanceRaw[key].start_date || null };
  }
  if (!performance['1M'] && closes.length > 21) {
    performance['1M'] = { returnPct: round((price / closes[closes.length - 22] - 1) * 100), startDate: history[history.length - 22].date };
  }
  if (!performance['3M']) performance['3M'] = { returnPct: round((price / closes[0] - 1) * 100), startDate: history[0].date };

  let rangeHigh = toNum(rangeResult?.['52w_high'], toNum(q.fiftyTwoWeekHigh, null));
  let rangeLow = toNum(rangeResult?.['52w_low'], toNum(q.fiftyTwoWeekLow, null));
  if (rangeHigh === null || rangeLow === null || rangeHigh <= rangeLow) {
    rangeHigh = Math.max(...highs);
    rangeLow = Math.min(...lows);
  }
  let positionPct = toNum(rangeResult?.position_in_range_pct, null);
  if (positionPct === null && rangeHigh > rangeLow) positionPct = ((price - rangeLow) / (rangeHigh - rangeLow)) * 100;

  const relative = relativeResult
    ? {
        index: relativeResult.index?.index || 'Nifty 50',
        months: toNum(relativeResult.months, 3),
        baseDate: relativeResult.base_date || null,
        stockReturnPct: toNum(relativeResult.stock?.return_pct, null),
        indexReturnPct: toNum(relativeResult.index?.return_pct, null),
        outperformancePctPoints: toNum(relativeResult.outperformance_pct_points, null),
        beta: toNum(relativeResult.beta, null),
        correlation: toNum(relativeResult.correlation, null),
      }
    : null;

  const macdLine = lastOf(macd.macd);
  const macdSignal = lastOf(macd.signal);
  const macdHist = lastOf(macd.hist);
  const prevIdx = macd.hist.length - 2;
  const prevHist = prevIdx >= 0 ? macd.hist[prevIdx] : null;
  const macdTrend = macdLine === null || macdSignal === null ? null
    : macdLine > macdSignal ? (prevHist !== null && prevHist <= 0 ? 'bullish crossover' : 'bullish')
      : (prevHist !== null && prevHist >= 0 ? 'bearish crossover' : 'bearish');

  const bbUpper = lastOf(bb.upper);
  const bbMiddle = lastOf(bb.middle);
  const bbLower = lastOf(bb.lower);
  const bbWidthPct = bbUpper !== null && bbLower !== null && bbMiddle ? ((bbUpper - bbLower) / bbMiddle) * 100 : null;
  const percentB = bbUpper !== null && bbLower !== null && bbUpper > bbLower ? ((price - bbLower) / (bbUpper - bbLower)) * 100 : null;

  const atr14 = lastOf(atr);
  const atrPct = atr14 !== null && price ? (atr14 / price) * 100 : null;

  const lastValue = lastRow.value;
  const vwap = lastValue !== null && lastRow.volume ? lastValue / lastRow.volume : null;

  const ema9 = lastOf(ema9Series);
  const ema21 = lastOf(ema21Series);
  const ema50 = lastOf(ema50Series);
  const prevSma20 = sma20Series.length > 1 ? sma20Series[sma20Series.length - 2] : null;
  const prevSma50 = sma50Series.length > 1 ? sma50Series[sma50Series.length - 2] : null;
  const smaCross = sma20 !== null && sma50 !== null && prevSma20 !== null && prevSma50 !== null
    ? (prevSma20 <= prevSma50 && sma20 > sma50 ? 'bullish crossover'
      : prevSma20 >= prevSma50 && sma20 < sma50 ? 'bearish crossover'
        : sma20 > sma50 ? 'bullish' : 'bearish')
    : (sma20 !== null && sma50 !== null ? (sma20 > sma50 ? 'bullish' : 'bearish') : null);

  const asOf = q.latestTimestamp || `${lastRow.date} 15:30:00`;
  const meta = companyMeta(symbol);
  const view = {
    symbol,
    name: meta.name,
    sector: meta.sector,
    industry: meta.industry,
    asOf,
    asOfLabel: longDate(asOf),
    fetchedAt: new Date().toISOString(),
    series: q.series || 'EQ',
    quote: {
      price,
      change: round(change),
      changePct: round(changePct),
      open: toNum(q.openPrice, null),
      high: toNum(q.highPrice, null),
      low: toNum(q.lowPrice, null),
      prevClose,
      volume: lastVolume,
      valueCr: toNum(q.value, null),
      updatedAt: quoteResult?.updatedAt || null,
    },
    // Market cap is not published by the NSE MCP tools. Kept explicit so the UI never invents it.
    marketCap: null,
    marketCapNote: 'Market capitalisation is not provided by the NSE MCP servers.',
    averages: { sma20: round(sma20), sma50: round(sma50), sma100: round(sma100), sma200: round(sma200) },
    rsi14: round(rsi14),
    volume: { last: lastVolume, avg20: round(avgVolume20), ratio: round(volumeRatio) },
    range: {
      high: rangeHigh,
      highDate: rangeResult?.['52w_high_date'] || null,
      low: rangeLow,
      lowDate: rangeResult?.['52w_low_date'] || null,
      positionPct: round(positionPct),
      fromHighPct: rangeHigh ? round(((price - rangeHigh) / rangeHigh) * 100) : null,
      fromLowPct: rangeLow ? round(((price - rangeLow) / rangeLow) * 100) : null,
    },
    performance,
    relative,
    history,
    historyWindow: { from: history[0].date, to: lastRow.date, tradingDays: history.length },
    indicators: {
      rsi14: round(rsi14),
      macd: { line: round(macdLine, 3), signal: round(macdSignal, 3), histogram: round(macdHist, 3), trend: macdTrend },
      bollinger: { upper: round(bbUpper), middle: round(bbMiddle), lower: round(bbLower), widthPct: round(bbWidthPct), percentB: round(percentB) },
      sma: { sma20: round(sma20), sma50: round(sma50), sma100: round(sma100), sma200: round(sma200), trend: smaCross },
      ema: { ema9: round(ema9), ema21: round(ema21), ema50: round(ema50), trend: ema9 !== null && ema21 !== null ? (ema9 > ema21 ? 'bullish' : 'bearish') : null },
      atr14: round(atr14),
      atrPct: round(atrPct),
      vwap: round(vwap),
      vwapNote: 'Latest session VWAP estimated from traded value ÷ traded quantity in the NSE history row.',
    },
    volatility: volatilityResult
      ? {
          dailyPct: toNum(volatilityResult.daily_volatility_pct, null),
          annualizedPct: toNum(volatilityResult.annualized_volatility_pct, null),
          interpretation: volatilityResult.interpretation || null,
          days: toNum(volatilityResult.days_analysed, null),
        }
      : null,
    levels: supportResistance(history, price),
    corporateActions: (corporateActionsResult?.actions || []).map((a) => ({
      exDate: a.exDate, actionType: a.actionType, purpose: a.purpose,
    })),
    chartSeries: {
      dates: history.map((r) => r.date),
      open: history.map((r) => r.open),
      high: highs,
      low: lows,
      close: closes,
      volume: volumes,
      sma20: sma20Series.map((v) => round(v)),
      sma50: sma50Series.map((v) => round(v)),
      ema9: ema9Series.map((v) => round(v)),
      ema21: ema21Series.map((v) => round(v)),
      bbUpper: bb.upper.map((v) => round(v)),
      bbLower: bb.lower.map((v) => round(v)),
      rsi14: rsi.map((v) => round(v)),
      macd: macd.macd.map((v) => round(v, 3)),
      macdSignal: macd.signal.map((v) => round(v, 3)),
      macdHist: macd.hist.map((v) => round(v, 3)),
    },
    source: 'NSE cm-market + NSE nse-bhavcopy (official MCP servers)',
    toolsUsed: [
      'cm_get_stock_quote', 'get_stock_history', 'moving_average', 'get_52_week_high_low',
      'get_price_performance', 'get_stock_vs_index', 'get_volatility', 'get_corporate_actions',
    ],
  };

  Object.assign(view, buildSignals(view));
  view.analysis = buildStockAnalysis(view);
  view.summary = view.analysis.headline;
  return view;
}

// Structured, rule-based analysis report. Every line comes from a computed value above.
export function buildStockAnalysis(view) {
  const price = view.quote.price;
  const ind = view.indicators;
  const trendBits = [];
  const maLine = (label, value) => {
    if (value === null || value === undefined) return null;
    const diff = ((price - value) / value) * 100;
    return `${label} ${inr(value)} (${numberFmt.format(Math.abs(diff))}% ${diff >= 0 ? 'below price' : 'above price'})`;
  };
  const maBits = [maLine('20D SMA', view.averages.sma20), maLine('50D SMA', view.averages.sma50), maLine('200D SMA', view.averages.sma200)].filter(Boolean);
  const above50 = view.averages.sma50 !== null && price >= view.averages.sma50;
  const above200 = view.averages.sma200 !== null && price >= view.averages.sma200;
  let trendLabel = 'Sideways / mixed';
  if (above50 && above200) trendLabel = 'Uptrend (above 50D and 200D averages)';
  else if (!above50 && !above200) trendLabel = 'Downtrend (below 50D and 200D averages)';
  else if (above50) trendLabel = 'Short-term strength inside a weaker long-term trend';
  else trendLabel = 'Long-term trend intact but short-term weakness';
  trendBits.push(`Trend read: ${trendLabel}.`);
  if (maBits.length) trendBits.push(`Price ${inr(price)} vs ${maBits.join(', ')}.`);
  if (ind.macd.trend) trendBits.push(`MACD is ${ind.macd.trend} (line ${fmtNum(ind.macd.line, 3)}, signal ${fmtNum(ind.macd.signal, 3)}).`);

  const techBits = [];
  if (ind.rsi14 !== null) {
    const zone = ind.rsi14 > 70 ? 'overbought' : ind.rsi14 < 30 ? 'oversold' : ind.rsi14 >= 55 ? 'positive' : ind.rsi14 <= 45 ? 'weak' : 'neutral';
    techBits.push(`RSI (14) is ${fmtNum(ind.rsi14)} (${zone}).`);
  }
  if (ind.macd.line !== null) techBits.push(`MACD histogram is ${fmtNum(ind.macd.histogram, 3)} (${ind.macd.trend || 'mixed'}).`);
  if (ind.ema.trend) techBits.push(`EMA 9 ${inr(ind.ema.ema9)} is ${ind.ema.trend === 'bullish' ? 'above' : 'below'} EMA 21 ${inr(ind.ema.ema21)}.`);
  if (ind.bollinger.upper !== null) techBits.push(`Bollinger Bands (20, 2σ): ${inr(ind.bollinger.lower)} – ${inr(ind.bollinger.upper)}; price is at ${fmtNum(ind.bollinger.percentB)}% of the band width.`);
  if (ind.atr14 !== null) techBits.push(`ATR (14) is ${inr(ind.atr14)} (${fmtNum(ind.atrPct)}% of price), a measure of normal daily swing.`);
  if (ind.vwap !== null) techBits.push(`Latest-session VWAP is about ${inr(ind.vwap)} (from traded value ÷ volume).`);
  if (view.volume.ratio !== null) techBits.push(`Latest volume is ${fmtNum(view.volume.ratio)}× the 20-day average.`);

  const bullish = view.signals.filter((s) => s.direction === 'bullish').map((s) => `${s.label}: ${s.detail}`);
  const bearish = view.signals.filter((s) => s.direction === 'bearish').map((s) => `${s.label}: ${s.detail}`);
  if (ind.macd.trend === 'bullish crossover' || ind.macd.trend === 'bullish') bullish.push(`MACD is ${ind.macd.trend} (not part of the score).`);
  if (ind.macd.trend === 'bearish crossover' || ind.macd.trend === 'bearish') bearish.push(`MACD is ${ind.macd.trend} (not part of the score).`);
  if (ind.ema.trend === 'bullish') bullish.push(`EMA 9 is above EMA 21.`);
  if (ind.ema.trend === 'bearish') bearish.push(`EMA 9 is below EMA 21.`);

  const risks = [];
  if (view.volatility?.annualizedPct !== null && view.volatility?.annualizedPct !== undefined) {
    risks.push(`Annualised volatility is ${fmtNum(view.volatility.annualizedPct)}% (${view.volatility.interpretation || 'NSE classification'}), so daily swings can be ${fmtNum(ind.atrPct)}% of price on average.`);
  } else if (ind.atrPct !== null) {
    risks.push(`ATR suggests a normal daily swing of about ${fmtNum(ind.atrPct)}% of price.`);
  }
  if (ind.rsi14 !== null && ind.rsi14 > 70) risks.push('RSI is overbought; stretched prices can pull back.');
  if (ind.rsi14 !== null && ind.rsi14 < 30) risks.push('RSI is oversold; weak momentum can continue.');
  if (view.range.positionPct !== null && view.range.positionPct <= 25) risks.push(`The price is near its 52-week low (${inr(view.range.low)}).`);
  if (view.range.positionPct !== null && view.range.positionPct >= 85) risks.push(`The price is near its 52-week high (${inr(view.range.high)}).`);
  if (view.volume.ratio !== null && view.volume.ratio >= 1.5 && view.quote.change < 0) risks.push('Heavy volume on a falling day can signal distribution (selling pressure).');
  if (view.corporateActions?.some((a) => ['SPLIT', 'BONUS'].includes(String(a.actionType).toUpperCase()) || /split|bonus/i.test(a.purpose || ''))) {
    risks.push('A split or bonus appears in recent corporate actions. NSE history is not adjusted, so old prices may look discontinuous.');
  }
  risks.push('This is technical, descriptive analysis of one window. It is not a forecast or investment advice.');
  if (!risks.length) risks.push('No specific risk flags came from the available data.');

  const levels = view.levels;
  const supportResistanceText = levels
    ? `Support: ${levels.support.map((v) => inr(v)).join(', ')}. Resistance: ${levels.resistance.map((v) => inr(v)).join(', ')}. ${levels.basis}`
    : 'Not enough daily history to place support and resistance levels.';

  const headline = `${view.symbol}: ${view.tilt.toLowerCase()} tilt (score ${view.score > 0 ? '+' : ''}${view.score}/100). ${view.counts.bullish} bullish, ${view.counts.bearish} bearish and ${view.counts.neutral} neutral checks.`;

  return {
    headline,
    tilt: view.tilt,
    score: view.score,
    strength: view.strength,
    overallTrend: trendBits.join(' '),
    technical: techBits.join(' '),
    bullish,
    bearish,
    risks,
    supportResistance: supportResistanceText,
    summary: `${view.symbol} closed at ${inr(view.quote.price)} (${pct(view.quote.changePct)}) on ${view.asOfLabel}. The rule-based check gives a ${view.tilt.toLowerCase()} tilt with score ${view.score > 0 ? '+' : ''}${view.score}/100. ${view.counts.bullish} checks are bullish and ${view.counts.bearish} are bearish. ${trendBits[0]} Not investment advice.`,
    disclaimer: 'Educational, rule-based analysis. Not investment advice and not a prediction.',
  };
}

export function buildMarketSignal({ benchmark, breadth, sectors, vix }) {
  const rows = [];
  const add = (label, direction, weight, detail) => rows.push({ label, direction, weight, detail });

  const benchChange = toNum(benchmark?.changePct, 0);
  add('Index direction', benchChange > 0.1 ? 'bullish' : benchChange < -0.1 ? 'bearish' : 'neutral', 1,
    `Nifty 50 ${changeWord(benchChange)} to ${fmtNum(benchmark?.last)} points.`);

  const adRatio = toNum(breadth?.ad_ratio, null);
  if (adRatio !== null) {
    add('Market breadth', adRatio > 1.25 ? 'bullish' : adRatio < 0.8 ? 'bearish' : 'neutral', 1,
      `${breadth.advances} advances against ${breadth.declines} declines (A/D ratio ${numberFmt.format(adRatio)}).`);
  }
  if (sectors && sectors.total > 0) {
    const upShare = sectors.gainers / sectors.total;
    add('Sector participation', upShare >= 0.6 ? 'bullish' : upShare <= 0.4 ? 'bearish' : 'neutral', 1,
      `${sectors.gainers} of ${sectors.total} sector indices rose; ${sectors.losers} fell.`);
  }
  const vixChange = toNum(vix?.changePct, null);
  if (vixChange !== null) {
    add('Volatility check', vixChange <= -3 ? 'bullish' : vixChange >= 3 ? 'bearish' : 'neutral', 0.5,
      `India VIX ${vixChange < 0 ? 'eased' : 'rose'} ${numberFmt.format(Math.abs(vixChange))}% to ${fmtNum(vix.last)}.`);
  }

  const totalWeight = rows.reduce((sum, row) => sum + row.weight, 0);
  const rawScore = rows.reduce((sum, row) => sum + (row.direction === 'bullish' ? row.weight : row.direction === 'bearish' ? -row.weight : 0), 0);
  const score = totalWeight ? Math.round((rawScore / totalWeight) * 100) : 0;
  const tilt = score >= 25 ? 'Bullish' : score <= -25 ? 'Bearish' : 'Neutral';
  const counts = {
    bullish: rows.filter((r) => r.direction === 'bullish').length,
    bearish: rows.filter((r) => r.direction === 'bearish').length,
    neutral: rows.filter((r) => r.direction === 'neutral').length,
  };

  const pieces = [];
  pieces.push(`The Nifty 50 ${changeWord(benchChange)} to ${fmtNum(benchmark?.last)} points.`);
  if (adRatio !== null) {
    const word = adRatio >= 1.5 ? 'strong' : adRatio <= 0.7 ? 'weak' : 'mixed';
    pieces.push(`Breadth was ${word}: ${breadth.advances} advances against ${breadth.declines} declines.`);
  }
  if (sectors && sectors.total > 0) pieces.push(`${sectors.losers} of ${sectors.total} sector indices fell.`);
  if (vixChange !== null) pieces.push(`India VIX ${vixChange < 0 ? 'eased' : 'rose'} ${numberFmt.format(Math.abs(vixChange))}% to ${fmtNum(vix.last)}.`);

  let bottomLine = 'The signals are mixed. Wait for a clearer direction from price and breadth.';
  if (tilt === 'Bearish' && vixChange !== null && vixChange < 0) bottomLine = 'Selling was broad, but volatility did not spike. That is a weak market, not a panic.';
  else if (tilt === 'Bearish') bottomLine = 'Price, breadth and sector participation lean negative. The balance of evidence is bearish.';
  else if (tilt === 'Bullish') bottomLine = 'Price, breadth and sector participation lean positive. The balance of evidence is bullish.';

  const checks = rows.map((r) => r.label.toLowerCase()).join(', ');
  return {
    tilt, score, counts, checks: rows, summary: pieces.join(' '), bottomLine,
    aiSummary: `${pieces.join(' ')} Rule-based market checks (${checks}) give a ${tilt.toLowerCase()} tilt, score ${score > 0 ? '+' : ''}${score}/100. ${bottomLine} This is a description of latest available data, not a forecast or investment advice.`,
  };
}

// Daily -> weekly / monthly candles from real daily rows. Used only when enough history exists.
export function aggregateCandles(rows, timeframe) {
  if (!Array.isArray(rows) || !rows.length) return [];
  if (timeframe === 'daily' || !timeframe) return rows.map((r) => ({ ...r }));
  const groups = new Map();
  for (const row of rows) {
    const d = new Date(`${row.date}T00:00:00Z`);
    let key;
    if (timeframe === 'weekly') {
      const day = d.getUTCDay() || 7;
      const monday = new Date(d);
      monday.setUTCDate(d.getUTCDate() - (day - 1));
      key = monday.toISOString().slice(0, 10);
    } else {
      key = row.date.slice(0, 7);
    }
    if (!groups.has(key)) {
      groups.set(key, { date: row.date, open: row.open, high: row.high, low: row.low, close: row.close, volume: row.volume });
    } else {
      const g = groups.get(key);
      g.date = row.date;
      g.high = Math.max(g.high, row.high);
      g.low = Math.min(g.low, row.low);
      g.close = row.close;
      g.volume += row.volume;
    }
  }
  return [...groups.values()];
}
