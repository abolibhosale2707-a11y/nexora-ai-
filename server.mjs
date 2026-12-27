// NEXORA AI backend — the only part that talks to the official NSE MCP servers.
// A backend is required because NSE's MCP endpoints do not allow browser (CORS) calls,
// and because alerts, portfolio and cache state must live on the server.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './lib/env.mjs';

loadEnv();

const { NseMcpClient } = await import('./lib/nse.mjs');
const {
  DEFAULT_WATCHLIST, POPULAR_STOCKS, aggregateCandles, buildMarketSignal, buildStockView, companyMeta,
  companyName, emaSeries, friendlySectorName, lastOf, longDate, macdSeries, rsiSeries, smaSeries, toNum,
} = await import('./lib/analysis.mjs');
const { answerQuestion, llmConfig, HELP_SUGGESTIONS } = await import('./lib/assistant.mjs');
const { Universe } = await import('./lib/universe.mjs');
const { STRATEGIES, runBacktest } = await import('./lib/backtest.mjs');
const {
  ALERT_TYPES, addTransaction, computePortfolio, describeAlert, emptyPortfolio, evaluateAlert, validateAlertInput,
} = await import('./lib/trading.mjs');
const { readStore, writeStore } = await import('./lib/store.mjs');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const CACHE_TTL = Math.max(15, Number(process.env.CACHE_TTL_SECONDS || 60));
const ALERT_INTERVAL = Math.max(30, Number(process.env.ALERT_INTERVAL_SECONDS || 60));
const SCAN_TTL_MS = Math.max(5, Number(process.env.SCAN_TTL_MINUTES || 15)) * 60 * 1000;
const STARTING_CASH = Math.max(1000, Number(process.env.PORTFOLIO_STARTING_CASH || 1000000));
// Frontend origins allowed to call the API from another host (CORS).
// Exact origins ("https://nexora.vercel.app") and wildcard patterns
// ("https://*.vercel.app") are both accepted. A trailing slash is ignored.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

function originAllowed(origin) {
  if (!origin) return false;
  return ALLOWED_ORIGINS.some((allowed) => {
    if (allowed === '*' || allowed === origin) return true;
    if (!allowed.includes('*')) return false;
    const pattern = allowed
      .split('*')
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*');
    return new RegExp(`^${pattern}$`).test(origin);
  });
}

const cm = new NseMcpClient({
  name: 'cm-market',
  label: 'NSE cm-market',
  url: process.env.NSE_CM_URL || 'https://mcp.nseindia.in/cmmkt/mcp',
});
const bhav = new NseMcpClient({
  name: 'nse-bhavcopy',
  label: 'NSE nse-bhavcopy',
  url: process.env.NSE_BHAVCOPY_URL || 'https://mcp.nseindia.in/bhavcopy/cm/mcp',
});

const WATCHLIST = (process.env.WATCHLIST || DEFAULT_WATCHLIST.join(','))
  .split(',').map((s) => s.trim().toUpperCase()).filter((s) => /^[A-Z0-9&-]{2,20}$/.test(s)).slice(0, 12);

// Interactive watchlist: starts from WATCHLIST (.env) and is saved to data/watchlist.json.
const WATCHLIST_LIMIT = 20;
function loadSavedWatchlist() {
  const saved = readStore('watchlist', null);
  if (saved && Array.isArray(saved.symbols)) {
    const clean = saved.symbols
      .map((s) => String(s || '').trim().toUpperCase())
      .filter((s) => /^[A-Z0-9&-]{2,20}$/.test(s));
    const unique = [...new Set(clean)].slice(0, WATCHLIST_LIMIT);
    if (unique.length) return unique;
  }
  return [...new Set(WATCHLIST)];
}
let watchlist = loadSavedWatchlist();
function saveWatchlist() {
  writeStore('watchlist', { symbols: watchlist, updatedAt: new Date().toISOString() });
}

// ---------------------------------------------------------------------------
// Logging, cache and small helpers
// ---------------------------------------------------------------------------
function log(...args) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}
function logError(...args) {
  console.error(`[${new Date().toISOString()}]`, ...args);
}

const cache = new Map();

async function withCache(key, ttlSec, loader, { force = false } = {}) {
  const hit = cache.get(key);
  const fresh = hit && (Date.now() - hit.time) < ttlSec * 1000;
  if (hit && fresh && !force) return { value: hit.value, stale: false };
  try {
    const value = await loader();
    cache.set(key, { time: Date.now(), value });
    return { value, stale: false };
  } catch (error) {
    if (hit) {
      return {
        value: hit.value, stale: true,
        warning: `NSE refresh failed, so this is cached data from ${new Date(hit.time).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST. ${error.message}`,
      };
    }
    throw error;
  }
}

async function gather(tasks) {
  const settled = await Promise.allSettled(tasks.map((task) => task.run()));
  const out = {};
  const warnings = [];
  let fatal = null;
  tasks.forEach((task, index) => {
    const result = settled[index];
    if (result.status === 'fulfilled') out[task.key] = result.value;
    else {
      out[task.key] = null;
      if (task.required) { if (!fatal) fatal = result.reason; }
      else warnings.push(`${task.key}: ${result.reason?.message || 'not available'}`);
    }
  });
  if (fatal) throw fatal;
  return { out, warnings };
}

function httpError(message, status = 400, extra = {}) {
  const error = new Error(message);
  error.status = status;
  Object.assign(error, extra);
  return error;
}

function cleanSymbol(value) {
  const symbol = String(value || '').trim().toUpperCase();
  if (!/^[A-Z0-9&-]{2,20}$/.test(symbol)) throw httpError('That is not a valid NSE symbol.');
  return symbol;
}

function cleanSymbolList(raw, max = 4) {
  const list = String(raw || '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
  const out = [];
  for (const s of list) {
    if (!/^[A-Z0-9&-]{2,20}$/.test(s)) throw httpError(`"${s}" is not a valid NSE symbol.`);
    if (!out.includes(s)) out.push(s);
  }
  if (!out.length) throw httpError('Add at least one NSE symbol.');
  if (out.length > max) throw httpError(`Use at most ${max} symbols.`);
  return out;
}

function clampedNumber(raw, fallback, min, max) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

// ---------------------------------------------------------------------------
// Company universe (fetched from cm_get_equity_stocks, cached 12 hours on disk)
// ---------------------------------------------------------------------------
const universe = new Universe({
  callEquity: (prefix) => cm.call('cm_get_equity_stocks', { limit: 500, symbolFilter: prefix }),
  log: { log, warn: logError },
  dataDirStore: {
    read: () => readStore('universe', null),
    write: (data) => writeStore('universe', data),
  },
});
universe.loadFromDisk();

// ---------------------------------------------------------------------------
// Latest session date helper
// ---------------------------------------------------------------------------
async function latestSessionDate() {
  try {
    const dashboard = await getDashboard();
    return dashboard.nifty.historyWindow.to;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function isRecentListing(lastDate, sessionDate) {
  if (!lastDate) return false;
  const last = Date.parse(`${lastDate}T00:00:00Z`);
  const latest = Date.parse(`${sessionDate}T00:00:00Z`);
  if (!Number.isFinite(last) || !Number.isFinite(latest)) return false;
  return latest - last <= 14 * 24 * 60 * 60 * 1000 && last <= latest + 24 * 60 * 60 * 1000;
}

// ---------------------------------------------------------------------------
// Dashboard (market overview)
// ---------------------------------------------------------------------------
async function loadDashboard() {
  const { out, warnings } = await gather([
    // cm-market (delayed intraday snapshots, cached by NSE every 1-5 minutes)
    { key: 'wrap', required: true, run: () => cm.call('cm_get_market_wrap', {}) },
    { key: 'derivatives', required: true, run: () => cm.call('cm_get_live_indices', { group: 'derivatives', nameFilter: '' }) },
    { key: 'sectoral', required: false, run: () => cm.call('cm_get_live_indices', { group: 'sectoral', nameFilter: '' }) },
    { key: 'allMovers', required: false, run: () => cm.call('nse_get_market_movers', { indexName: '', limit: 6 }) },
    { key: 'niftyMovers', required: false, run: () => cm.call('nse_get_market_movers', { indexName: 'NIFTY', limit: 6 }) },
    // nse-bhavcopy (end of day)
    { key: 'breadth', required: true, run: () => bhav.call('get_market_breadth', { date: '' }) },
    { key: 'mood', required: false, run: () => bhav.call('get_market_mood', { date: '' }) },
    { key: 'niftyHistory', required: true, run: () => bhav.call('get_index_history', { indexName: 'NIFTY 50', months: 3, endDate: '' }) },
    { key: 'topValue', required: false, run: () => bhav.call('get_top_by_volume', { date: '', n: 6, sortBy: 'value' }) },
    { key: 'bulk', required: false, run: () => bhav.call('get_bulk_quote', { symbols: watchlist }) },
    { key: 'indexPerf', required: false, run: () => bhav.call('get_index_performance', { indexName: 'NIFTY 50', date: '' }) },
    { key: 'valuation', required: false, run: () => bhav.call('get_index_valuation', { indexName: 'NIFTY 50', months: 12, date: '' }) },
  ]);

  const wrap = out.wrap;
  const historyRaw = out.niftyHistory;
  const sessionDate = historyRaw.to_date;
  const sessionLabel = longDate(sessionDate);

  const benchmark = {
    name: 'Nifty 50',
    last: toNum(wrap.benchmark?.last, toNum(historyRaw.data?.at(-1)?.close)),
    change: toNum(wrap.benchmark?.change, 0),
    changePct: toNum(wrap.benchmark?.percChange, 0),
  };

  const derivatives = out.derivatives?.indices?.derivatives || [];
  const sectorRowsRaw = out.sectoral?.indices?.sectoral || [];
  const allIndicesRaw = [...derivatives, ...sectorRowsRaw];
  const wanted = ['NIFTY 50', 'NIFTY BANK', 'NIFTY NEXT 50', 'NIFTY IT', 'NIFTY AUTO', 'NIFTY FMCG'];
  const byName = new Map(allIndicesRaw.map((row) => [row.indexName, row]));
  const indices = wanted.map((name) => byName.get(name)).filter(Boolean).map((row) => ({
    name: row.indexName,
    shortName: row.indexName.replace(/^NIFTY\s*/, ''),
    last: toNum(row.last, null),
    change: toNum(row.change, null),
    changePct: toNum(row.percChange, null),
    open: toNum(row.open, null),
    high: toNum(row.high, null),
    low: toNum(row.low, null),
    previousClose: toNum(row.previousClose, null),
  }));

  const sectorsAll = sectorRowsRaw.map((row) => ({
    name: friendlySectorName(row.indexName),
    fullName: row.indexName,
    last: toNum(row.last, null),
    changePct: toNum(row.percChange, null),
  })).sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0));
  const sectors = {
    all: sectorsAll,
    total: sectorsAll.length,
    gainers: sectorsAll.filter((x) => x.changePct > 0).length,
    losers: sectorsAll.filter((x) => x.changePct < 0).length,
    unchanged: sectorsAll.filter((x) => x.changePct === 0).length,
  };

  const b = out.breadth;
  const breadth = {
    date: b.date,
    totalStocks: toNum(b.total_stocks, 0),
    advances: toNum(b.advances, 0),
    declines: toNum(b.declines, 0),
    unchanged: toNum(b.unchanged, 0),
    ad_ratio: toNum(b.ad_ratio, null),
    totalVolume: toNum(b.total_volume, 0),
  };

  const moodVix = out.mood?.india_vix;
  const vix = wrap.vix ? {
    last: toNum(wrap.vix.last, null),
    change: toNum(wrap.vix.change, null),
    changePct: toNum(wrap.vix.percChange, 0),
    percentile: toNum(moodVix?.range?.percentile, null),
    range: moodVix?.range || null,
    oneMonthDirection: moodVix?.vs_1m_ago?.direction || null,
  } : null;

  const marketSignal = buildMarketSignal({
    benchmark, breadth,
    sectors: { gainers: sectors.gainers, losers: sectors.losers, unchanged: sectors.unchanged, total: sectors.total },
    vix,
  });

  const wrapNames = new Map([...(wrap.niftyMovers?.gainers || []), ...(wrap.niftyMovers?.losers || [])].map((x) => [x.symbol, x.name]));
  if (wrapNames.size) universe.recordNames(Object.fromEntries(wrapNames));
  const fallbackNiftyMovers = {
    gainers: (wrap.niftyMovers?.gainers || []).map((x) => ({ name: x.name, symbol: x.symbol, series: 'EQ', price: toNum(x.lastPrice, null), changePct: toNum(x.percChange, null) })),
    losers: (wrap.niftyMovers?.losers || []).map((x) => ({ name: x.name, symbol: x.symbol, series: 'EQ', price: toNum(x.lastPrice, null), changePct: toNum(x.percChange, null) })),
  };
  const moversFromTool = out.niftyMovers;
  const usesToolMovers = Boolean(moversFromTool?.gainers?.length || moversFromTool?.losers?.length);
  const fromMoverTool = (x) => ({
    name: wrapNames.get(x.symbol) || companyName(x.symbol) || x.symbol,
    symbol: x.symbol,
    series: x.series || 'EQ',
    price: toNum(x.ltp, null),
    changePct: toNum(x.perChange, null),
  });
  const niftyMovers = usesToolMovers ? {
    gainers: (moversFromTool.gainers || []).map(fromMoverTool),
    losers: (moversFromTool.losers || []).map(fromMoverTool),
  } : fallbackNiftyMovers;

  const fiftyTwoWeek = {
    newHighs: toNum(wrap.fiftyTwoWeek?.newHighs, 0),
    newLows: toNum(wrap.fiftyTwoWeek?.newLows, 0),
    highs: (wrap.fiftyTwoWeek?.highs || []).slice(0, 4).map((x) => ({ symbol: x.symbol, name: x.name, price: toNum(x.lastPrice, null), changePct: toNum(x.percChange, null) })),
    lows: (wrap.fiftyTwoWeek?.lows || []).slice(0, 4).map((x) => ({ symbol: x.symbol, name: x.name, price: toNum(x.lastPrice, null), changePct: toNum(x.percChange, null) })),
  };

  const normalizeMover = (x) => ({
    symbol: x.symbol, series: x.series || '', price: toNum(x.ltp, null), changePct: toNum(x.perChange, null),
    turnover: x.turnover || '', tradedQuantity: x.trade_quantity || '',
  });
  const allMovers = out.allMovers ? {
    gainers: (out.allMovers.gainers || []).map(normalizeMover),
    losers: (out.allMovers.losers || []).map(normalizeMover),
    updatedAt: out.allMovers.gainersUpdatedAt || out.allMovers.losersUpdatedAt || null,
  } : { gainers: [], losers: [], updatedAt: null };

  const mostActive = (out.topValue?.stocks || []).map((x) => ({
    symbol: x.symbol, series: x.series || '', close: toNum(x.close, null), changePct: toNum(x.pct_change, null),
    volume: toNum(x.volume, null),
    tradedValueCr: toNum(x.traded_value, null) === null ? null : Math.round((toNum(x.traded_value) / 1e7) * 100) / 100,
  }));

  const watchlistRows = (out.bulk?.quotes || []).map((x) => {
    const meta = companyMeta(x.symbol, universe.names);
    return {
      symbol: x.symbol, name: companyName(x.symbol), sector: meta.sector || null, industry: meta.industry || null,
      close: toNum(x.close, null), changePct: toNum(x.pct_change, null),
      open: toNum(x.open, null), high: toNum(x.high, null), low: toNum(x.low, null),
      prevClose: toNum(x.prev_close, null), volume: toNum(x.volume, null), date: x.date,
    };
  });

  const niftyHistory = (historyRaw.data || []).map((row) => ({
    date: row.date, open: toNum(row.open, null), high: toNum(row.high, null), low: toNum(row.low, null),
    close: toNum(row.close, null), volume: toNum(row.volume, null), pctChange: toNum(row.pctChange, null),
    pe: toNum(row.pe, null), pb: toNum(row.pb, null), divYield: toNum(row.divYield, null),
  }));

  const final = Boolean(wrap.final);
  const freshnessNote = final
    ? 'Final close of the latest trading session. This is not a live quote.'
    : 'Intraday snapshot from the latest available NSE feed. NSE says this data is delayed by 1-3 minutes.';

  const perf = out.indexPerf;
  const valuation = out.valuation;
  const assistant = llmConfig();
  return {
    brand: { name: 'NEXORA AI', tagline: 'INTELLIGENCE BEYOND MARKETS' },
    fetchedAt: new Date().toISOString(),
    sessionDate,
    sessionLabel,
    final,
    freshnessNote,
    nseTimestamp: wrap.nseTimestamp || null,
    nseTimestampLabel: wrap.nseTimestamp ? longDate(wrap.nseTimestamp) : null,
    benchmark,
    indices,
    nifty: {
      history: niftyHistory,
      historyWindow: { from: historyRaw.from_date, to: historyRaw.to_date, tradingDays: historyRaw.trading_days },
      summary: historyRaw.summary || null,
      returns: perf?.returns || null,
      highLow52w: perf?.high_low_52w || null,
    },
    valuation: valuation && !valuation.error ? {
      date: valuation.date, pe: valuation.pe || null, pb: valuation.pb || null, divYield: valuation.div_yield_pct || null,
    } : null,
    breadth, vix, sectors, marketSignal, niftyMovers, allMovers, fiftyTwoWeek, mostActive, watchlist: watchlistRows, warnings,
    toolsUsed: ['cm_get_market_wrap', 'cm_get_live_indices', 'nse_get_market_movers', 'get_market_breadth', 'get_market_mood', 'get_index_history', 'get_top_by_volume', 'get_bulk_quote', 'get_index_performance', 'get_index_valuation'],
    assistant: {
      mode: assistant.enabled ? 'ai' : 'guided',
      model: assistant.enabled ? assistant.model : null,
      suggestions: HELP_SUGGESTIONS,
      note: assistant.enabled
        ? 'AI mode is on. Answers use the configured LLM, grounded in NSE MCP data.'
        : 'Guided mode: no AI key is set. The built-in question router answers from NSE MCP data.',
    },
    source: { label: 'Official NSE MCP servers', servers: ['cm-market', 'nse-bhavcopy'], url: 'https://www.nseindia.in/nse-mcp' },
  };
}

async function getDashboard({ force = false } = {}) {
  const result = await withCache('dashboard', CACHE_TTL, loadDashboard, { force });
  return { ...result.value, stale: result.stale, ...(result.warning ? { warning: result.warning } : {}) };
}

// ---------------------------------------------------------------------------
// Quick metrics from daily history (used by the scanner and alert checks)
// ---------------------------------------------------------------------------
function computeQuickMetrics(rows) {
  const data = (rows || []).map((r) => ({
    date: r.date, open: toNum(r.open, 0), high: toNum(r.high, 0), low: toNum(r.low, 0),
    close: toNum(r.close, 0), volume: toNum(r.volume, 0),
  })).filter((r) => r.date && r.close > 0);
  if (data.length < 25) return null;
  const closes = data.map((r) => r.close);
  const sma20s = smaSeries(closes, 20);
  const sma50s = smaSeries(closes, 50);
  const ema9s = emaSeries(closes, 9);
  const ema21s = emaSeries(closes, 21);
  const rsis = rsiSeries(closes, 14);
  const macd = macdSeries(closes);
  const n = data.length;
  const last = data[n - 1];
  const prev = data[n - 2];
  const sma20 = sma20s[n - 1];
  const prevSma20 = sma20s[n - 2];
  const sma50 = sma50s[n - 1];
  const prevSma50 = sma50s[n - 2];
  const ema9 = ema9s[n - 1];
  const ema21 = ema21s[n - 1];
  const prevEma9 = ema9s[n - 2];
  const prevEma21 = ema21s[n - 2];
  const rsi14 = rsis[n - 1];
  const macdLine = macd.macd[n - 1];
  const macdSignal = macd.signal[n - 1];
  const prevMacdLine = macd.macd[n - 2];
  const prevMacdSignal = macd.signal[n - 2];
  const volWindow = data.slice(-21, -1).map((r) => r.volume).filter((v) => v > 0);
  const avgVolume20 = volWindow.length ? volWindow.reduce((a, b) => a + b, 0) / volWindow.length : null;
  const volumeRatio = avgVolume20 ? last.volume / avgVolume20 : null;
  const changePct = prev.close ? ((last.close - prev.close) / prev.close) * 100 : 0;
  const return20d = n > 21 ? ((last.close / closes[n - 22]) - 1) * 100 : null;
  const high3m = Math.max(...data.map((r) => r.high));
  const low3m = Math.min(...data.map((r) => r.low));
  const rangePos = high3m > low3m ? ((last.close - low3m) / (high3m - low3m)) * 100 : null;
  const priorHigh20 = Math.max(...data.slice(-21, -1).map((r) => r.high));
  const breakout = last.close > priorHigh20;
  const breakdown = last.close < Math.min(...data.slice(-21, -1).map((r) => r.low));

  // Quick tilt: 7 equal checks on 3-month daily data. Clearly labelled as a quick scan in the UI.
  const checks = [];
  const add = (label, direction, detail) => checks.push({ label, direction, detail });
  const dir = (diff, tol) => (diff > tol ? 'bullish' : diff < -tol ? 'bearish' : 'neutral');
  if (sma20 !== null) add('Price vs SMA 20', dir(((last.close - sma20) / sma20) * 100, 0.2), `Price is ${((last.close - sma20) / sma20 * 100).toFixed(2)}% vs SMA 20.`);
  if (sma50 !== null) add('Price vs SMA 50', dir(((last.close - sma50) / sma50) * 100, 0.2), `Price is ${((last.close - sma50) / sma50 * 100).toFixed(2)}% vs SMA 50.`);
  const emaTrend = ema9 !== null && ema21 !== null ? (ema9 > ema21 ? 'bullish' : 'bearish') : 'neutral';
  add('EMA 9 vs EMA 21', emaTrend, emaTrend === 'bullish' ? 'EMA 9 is above EMA 21.' : 'EMA 9 is below EMA 21.');
  const macdTrend = macdLine !== null && macdSignal !== null ? (macdLine > macdSignal ? 'bullish' : 'bearish') : 'neutral';
  add('MACD vs signal', macdTrend, `MACD line ${macdLine?.toFixed(3) ?? '—'} vs signal ${macdSignal?.toFixed(3) ?? '—'}.`);
  if (rsi14 !== null) {
    const rsiDir = rsi14 > 70 || rsi14 <= 45 ? 'bearish' : rsi14 < 30 || rsi14 >= 55 ? 'bullish' : 'neutral';
    add('RSI (14)', rsiDir, `RSI (14) is ${rsi14.toFixed(2)}.`);
  }
  if (volumeRatio !== null) {
    const vDir = volumeRatio >= 1.5 ? (changePct >= 0 ? 'bullish' : 'bearish') : 'neutral';
    add('Volume confirmation', vDir, `Volume is ${volumeRatio.toFixed(2)}× the 20-day average.`);
  }
  if (return20d !== null) add('1-month momentum', return20d > 2 ? 'bullish' : return20d < -2 ? 'bearish' : 'neutral', `20-session return is ${return20d.toFixed(2)}%.`);

  const total = checks.length || 1;
  const raw = checks.reduce((s, c) => s + (c.direction === 'bullish' ? 1 : c.direction === 'bearish' ? -1 : 0), 0);
  const score = Math.round((raw / total) * 100);
  const tilt = score >= 25 ? 'Bullish' : score <= -25 ? 'Bearish' : 'Neutral';
  const counts = {
    bullish: checks.filter((c) => c.direction === 'bullish').length,
    bearish: checks.filter((c) => c.direction === 'bearish').length,
    neutral: checks.filter((c) => c.direction === 'neutral').length,
  };

  return {
    rows: data.length, from: data[0].date, to: last.date,
    price: last.close, changePct: Math.round(changePct * 100) / 100,
    rsi14: rsi14 !== null ? Math.round(rsi14 * 100) / 100 : null,
    sma20: sma20 ?? null, prevSma20: prevSma20 ?? null, sma50: sma50 ?? null, prevSma50: prevSma50 ?? null,
    ema9: ema9 ?? null, ema21: ema21 ?? null, prevEma9: prevEma9 ?? null, prevEma21: prevEma21 ?? null,
    macd: { line: macdLine ?? null, signal: macdSignal ?? null, prevLine: prevMacdLine ?? null, prevSignal: prevMacdSignal ?? null },
    macdTrend, emaTrend,
    smaTrend: sma20 !== null && sma50 !== null ? (sma20 > sma50 ? 'bullish' : 'bearish') : null,
    emaCross: [ema9, ema21, prevEma9, prevEma21].every((v) => v !== null) && prevEma9 <= prevEma21 && ema9 > ema21 ? 'bullish crossover'
      : [ema9, ema21, prevEma9, prevEma21].every((v) => v !== null) && prevEma9 >= prevEma21 && ema9 < ema21 ? 'bearish crossover' : null,
    volume: last.volume, avgVolume20: avgVolume20 !== null ? Math.round(avgVolume20) : null,
    volumeRatio: volumeRatio !== null ? Math.round(volumeRatio * 100) / 100 : null,
    unusualVolume: volumeRatio !== null && volumeRatio >= 1.5,
    return20d: return20d !== null ? Math.round(return20d * 100) / 100 : null,
    rangePos3m: rangePos !== null ? Math.round(rangePos * 100) / 100 : null,
    breakout, breakdown,
    tilt, score, counts, checks,
  };
}

// ---------------------------------------------------------------------------
// Signal scan / screener dataset. One cached scan serves AI Signals, Screener,
// unusual volume and parts of the assistant. Cached SCAN_TTL_MINUTES (default 15).
// ---------------------------------------------------------------------------
const scanState = { running: null, data: null, updatedAt: 0, error: null };

function scanUniverseSymbols() {
  const symbols = [...watchlist, ...POPULAR_STOCKS.map((s) => s.symbol)];
  if (scanState.lastMovers?.length) symbols.push(...scanState.lastMovers);
  return [...new Set(symbols)].slice(0, 44);
}

async function buildScan() {
  const symbols = scanUniverseSymbols();
  let quotes = new Map();
  try {
    const bulk = await bhav.call('get_bulk_quote', { symbols });
    quotes = new Map((bulk?.quotes || []).map((q) => [q.symbol, q]));
  } catch (error) {
    logError('[scan] bulk quote failed:', error.message);
  }
  const rows = [];
  const failed = [];
  for (const symbol of symbols) {
    try {
      const hist = await bhav.call('get_stock_history', { symbol, months: 3, endDate: '' });
      const m = computeQuickMetrics(hist?.data || []);
      if (!m) { failed.push({ symbol, reason: 'Not enough history' }); continue; }
      const meta = companyMeta(symbol, universe.names);
      const q = quotes.get(symbol);
      const quotePrice = toNum(q?.close, null);
      const quoteChange = toNum(q?.pct_change, null);
      rows.push({
        symbol,
        name: meta.name,
        sector: meta.sector,
        industry: meta.industry,
        series: q?.series || hist?.data?.at(-1)?.series || 'EQ',
        price: quotePrice ?? m.price,
        changePct: quoteChange ?? m.changePct,
        volume: toNum(q?.volume, m.volume),
        priceDate: q?.date || m.to,
        rsi14: m.rsi14,
        sma20: m.sma20 !== null ? Math.round(m.sma20 * 100) / 100 : null,
        sma50: m.sma50 !== null ? Math.round(m.sma50 * 100) / 100 : null,
        ema9: m.ema9 !== null ? Math.round(m.ema9 * 100) / 100 : null,
        ema21: m.ema21 !== null ? Math.round(m.ema21 * 100) / 100 : null,
        macd: m.macd,
        macdTrend: m.macdTrend,
        emaTrend: m.emaTrend,
        emaCross: m.emaCross,
        smaTrend: m.smaTrend,
        volumeRatio: m.volumeRatio,
        avgVolume20: m.avgVolume20,
        unusualVolume: m.unusualVolume,
        return20d: m.return20d,
        rangePos3m: m.rangePos3m,
        breakout: m.breakout,
        breakdown: m.breakdown,
        tilt: m.tilt,
        score: m.score,
        counts: m.counts,
        checks: m.checks,
        historyWindow: { from: m.from, to: m.to, tradingDays: m.rows },
      });
    } catch (error) {
      failed.push({ symbol, reason: error.message });
    }
  }
  return {
    scannedAt: new Date().toISOString(),
    symbolsRequested: symbols.length,
    symbolsScanned: rows.length,
    failed,
    rows,
    source: 'NSE nse-bhavcopy history + bulk quotes (official MCP)',
    method: 'Quick tilt: 7 equal-weight checks (price vs SMA 20, price vs SMA 50, EMA 9 vs 21, MACD vs signal, RSI 14, volume confirmation, 1-month momentum) on 3 months of daily data. For the full 8-check score with 200-day average, 52-week range and relative strength, open the Stock Analyzer.',
    note: 'This is a scan of the NEXORA liquid universe (watchlist + popular NSE heavyweights + today\'s Nifty movers). It is not every listed company.',
  };
}

async function runScan({ force = false } = {}) {
  if (!force && scanState.data && Date.now() - scanState.updatedAt < SCAN_TTL_MS) {
    return { ...scanState.data, cached: true };
  }
  if (scanState.running) return scanState.running;
  scanState.running = (async () => {
    try {
      // Pick up today's Nifty movers so the universe follows live NSE data, if the dashboard is cached.
      const dash = cache.get('dashboard');
      if (dash?.value?.niftyMovers) {
        scanState.lastMovers = [...(dash.value.niftyMovers.gainers || []), ...(dash.value.niftyMovers.losers || [])].map((x) => x.symbol).slice(0, 8);
      }
      const data = await buildScan();
      scanState.data = data;
      scanState.updatedAt = Date.now();
      scanState.error = null;
      return { ...data, cached: false };
    } catch (error) {
      scanState.error = error.message;
      if (scanState.data) return { ...scanState.data, cached: true, warning: `Scan refresh failed: ${error.message}` };
      throw error;
    } finally {
      scanState.running = null;
    }
  })();
  return scanState.running;
}

function scanStatus() {
  return {
    ready: Boolean(scanState.data),
    building: Boolean(scanState.running),
    updatedAt: scanState.updatedAt ? new Date(scanState.updatedAt).toISOString() : null,
    symbolsScanned: scanState.data?.symbolsScanned || 0,
    error: scanState.error,
  };
}

// ---------------------------------------------------------------------------
// Single stock analysis
// ---------------------------------------------------------------------------
async function loadStock(symbol) {
  const today = new Date().toISOString().slice(0, 10);
  const from = new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10);
  const { out, warnings } = await gather([
    { key: 'quote', required: true, run: () => cm.call('cm_get_stock_quote', { symbol }) },
    { key: 'history', required: true, run: () => bhav.call('get_stock_history', { symbol, months: 3, endDate: '' }) },
    { key: 'sma50', required: false, run: () => bhav.call('moving_average', { symbol, days: 50 }) },
    { key: 'sma100', required: false, run: () => bhav.call('moving_average', { symbol, days: 100 }) },
    { key: 'sma200', required: false, run: () => bhav.call('moving_average', { symbol, days: 200 }) },
    { key: 'range', required: false, run: () => bhav.call('get_52_week_high_low', { symbol }) },
    { key: 'performance', required: false, run: () => bhav.call('get_price_performance', { symbol }) },
    { key: 'relative', required: false, run: () => bhav.call('get_stock_vs_index', { symbol, indexName: 'Nifty 50', months: 3, date: '' }) },
    { key: 'volatility', required: false, run: () => bhav.call('get_volatility', { symbol, days: 30 }) },
    { key: 'corporateActions', required: false, run: () => bhav.call('get_corporate_actions', { symbol, fromDate: from, toDate: today }) },
  ]);
  const view = buildStockView({
    symbol,
    quoteResult: out.quote,
    historyResult: out.history,
    sma50Result: out.sma50,
    sma100Result: out.sma100,
    sma200Result: out.sma200,
    rangeResult: out.range,
    performanceResult: out.performance,
    relativeResult: out.relative,
    volatilityResult: out.volatility,
    corporateActionsResult: out.corporateActions,
  });
  view.warnings = warnings;
  return view;
}

async function getStock(symbol, { force = false } = {}) {
  const clean = cleanSymbol(symbol);
  const result = await withCache(`stock:${clean}`, CACHE_TTL, () => loadStock(clean), { force });
  return { ...result.value, stale: result.stale, ...(result.warning ? { warning: result.warning } : {}) };
}

// Paged daily history: NSE returns at most 3 months per call, so page back with endDate.
async function fetchHistoryPaged(symbol, months) {
  const clean = cleanSymbol(symbol);
  const want = Math.min(Math.max(Math.round(Number(months) || 12), 3), 36);
  const pages = Math.ceil(want / 3) + (want % 3 === 0 ? 0 : 1);
  const all = new Map();
  let endDate = '';
  for (let i = 0; i < pages; i += 1) {
    const res = await bhav.call('get_stock_history', { symbol: clean, months: 3, endDate });
    const rows = res?.data || [];
    for (const row of rows) if (row.date && toNum(row.close, null) !== null) all.set(row.date, row);
    const from = res?.from_date;
    if (!from || !rows.length) break;
    const prev = new Date(`${from}T00:00:00Z`);
    prev.setUTCDate(prev.getUTCDate() - 1);
    const nextEnd = prev.toISOString().slice(0, 10);
    if (nextEnd === endDate) break;
    endDate = nextEnd;
  }
  return [...all.values()]
    .map((row) => ({
      date: row.date, open: toNum(row.open, 0), high: toNum(row.high, 0), low: toNum(row.low, 0),
      close: toNum(row.close, 0), volume: toNum(row.volume, 0),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

async function getHistoryPaged(symbol, months) {
  const clean = cleanSymbol(symbol);
  const want = Math.min(Math.max(Math.round(Number(months) || 12), 3), 36);
  const { value } = await withCache(`history:${clean}:${want}`, 30 * 60, () => fetchHistoryPaged(clean, want));
  return value;
}

async function getCandles(symbol, timeframe) {
  const clean = cleanSymbol(symbol);
  const tf = String(timeframe || 'daily').toLowerCase();
  if (!['daily', 'weekly', 'monthly'].includes(tf)) {
    throw httpError('Supported timeframes are daily, weekly and monthly. NSE MCP does not provide intraday candles.');
  }
  const { value } = await withCache(`candles:${clean}:${tf}`, 30 * 60, async () => {
    if (tf === 'daily') {
      const stock = await getStock(clean);
      return { symbol: clean, timeframe: tf, rows: stock.history, historyWindow: stock.historyWindow };
    }
    const rows = await fetchHistoryPaged(clean, 12);
    const candles = aggregateCandles(rows, tf);
    return {
      symbol: clean, timeframe: tf, rows: candles,
      historyWindow: { from: rows[0]?.date || null, to: rows[rows.length - 1]?.date || null, tradingDays: rows.length },
    };
  });
  return {
    ...value,
    note: tf === 'daily'
      ? 'Daily candles come from NSE bhavcopy history (latest 3 months per call).'
      : `${tf === 'weekly' ? 'Weekly' : 'Monthly'} candles are built by combining daily NSE closes and volumes from the last 12 months. Intraday timeframes (5m, 15m, 30m, 1h) are not available from the NSE MCP servers.`,
  };
}

// ---------------------------------------------------------------------------
// Global search
// ---------------------------------------------------------------------------
async function searchSymbols(rawQuery) {
  const query = String(rawQuery || '').trim().slice(0, 40);
  if (query.length < 1) return [];
  const q = query.toLowerCase();

  // Make sure the universe build is started (non-blocking here).
  if (!universe.ready && !universe.building) universe.build().catch((e) => logError('[search] universe build:', e.message));

  const local = POPULAR_STOCKS
    .filter((s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || (s.sector || '').toLowerCase().includes(q))
    .sort((a, b) => {
      const aStart = a.symbol.toLowerCase().startsWith(q) || a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const bStart = b.symbol.toLowerCase().startsWith(q) || b.name.toLowerCase().startsWith(q) ? 0 : 1;
      return aStart - bStart || a.symbol.localeCompare(b.symbol);
    })
    .map((s) => ({ symbol: s.symbol, name: s.name, sector: s.sector, industry: s.industry, source: 'NEXORA list' }));

  const uni = universe.ready
    ? universe.items
      .filter((r) => r.symbol.toLowerCase().includes(q) || (r.name || '').toLowerCase().includes(q) || (r.sector || '').toLowerCase().includes(q) || (r.industry || '').toLowerCase().includes(q))
      .sort((a, b) => (a.symbol.toLowerCase().startsWith(q) ? 0 : 1) - (b.symbol.toLowerCase().startsWith(q) ? 0 : 1) || a.symbol.localeCompare(b.symbol))
      .slice(0, 10)
      .map((r) => ({ symbol: r.symbol, name: r.name, sector: r.sector, industry: r.industry, price: r.price, changePct: r.changePct, source: 'NSE equity list' }))
    : [];

  let remote = [];
  if (/^[a-zA-Z0-9 &.-]{1,40}$/.test(query)) {
    try {
      const res = await withCache(`search:${q}`, 300, () => bhav.call('search_symbols', { query }));
      const sessionDate = await latestSessionDate();
      remote = (res?.results || [])
        .filter((row) => isRecentListing(row.last_date, sessionDate))
        .map((row) => {
          const meta = companyMeta(row.symbol, universe.names);
          return { symbol: row.symbol, name: meta.name, sector: meta.sector, lastClose: toNum(row.last_close, null), changePct: toNum(row.pct_change, null), lastDate: row.last_date, source: 'NSE symbol search' };
        });
    } catch (error) {
      logError('[search] NSE symbol search failed:', error.message);
    }
  }

  const seen = new Set();
  const combined = [];
  for (const row of [...local, ...uni, ...remote]) {
    if (seen.has(row.symbol)) continue;
    seen.add(row.symbol);
    combined.push(row);
    if (combined.length >= 12) break;
  }
  return combined;
}

async function resolveSymbol(query) {
  const token = String(query || '').trim().toUpperCase();
  if (!token) return null;
  const exactLocal = POPULAR_STOCKS.find((s) => s.symbol === token);
  if (exactLocal) return exactLocal.symbol;
  if (universe.ready) {
    const hit = universe.items.find((r) => r.symbol === token);
    if (hit) return hit.symbol;
  }
  const results = await searchSymbols(token);
  const exact = results.find((r) => r.symbol.toUpperCase() === token);
  return exact?.symbol || results[0]?.symbol || null;
}

// ---------------------------------------------------------------------------
// Index analysis (for the assistant: "Analyze BANK NIFTY")
// ---------------------------------------------------------------------------
const INDEX_ALIASES = [
  [/बँक\s*निफ्टी|बँकनिफ्टी|बँक\s*निफ्टी\s*50|निफ्टी\s*बँक/, 'NIFTY BANK'],
  [/निफ्टी\s*नेक्स्ट\s*50|निफ्टी\s*नेक्स्ट/, 'NIFTY NEXT 50'],
  [/निफ्टी\s*आयटी|निफ्टी\s*IT\b/i, 'NIFTY IT'],
  [/निफ्टी\s*ऑटो/, 'NIFTY AUTO'],
  [/निफ्टी\s*FMCG/i, 'NIFTY FMCG'],
  [/बँक\s*nifty|nifty\s*bank|banknifty/i, 'NIFTY BANK'],
  [/nifty\s*next\s*50|nifty\s*next/i, 'NIFTY NEXT 50'],
  [/nifty\s*it\b|nifty\s*info\s*tech/i, 'NIFTY IT'],
  [/nifty\s*auto/i, 'NIFTY AUTO'],
  [/nifty\s*fmcg/i, 'NIFTY FMCG'],
  [/nifty\s*50|nifty\b/i, 'NIFTY 50'],
  [/निफ्टी\s*50|निफ्टी/, 'NIFTY 50'],
];

export function detectIndex(question) {
  for (const [re, name] of INDEX_ALIASES) if (re.test(question)) return name;
  return null;
}

async function getIndexAnalysis(name) {
  const { value } = await withCache(`index:${name}`, CACHE_TTL, async () => {
    const { out, warnings } = await gather([
      { key: 'perf', required: true, run: () => bhav.call('get_index_performance', { indexName: name, date: '' }) },
      { key: 'history', required: true, run: () => bhav.call('get_index_history', { indexName: name, months: 3, endDate: '' }) },
      { key: 'quote', required: false, run: () => cm.call('cm_get_index_quote', { indexName: name }) },
    ]);
    const rows = (out.history.data || []).map((r) => ({ date: r.date, close: toNum(r.close, 0) }));
    const closes = rows.map((r) => r.close);
    const perf = out.perf;
    const last = closes.at(-1);
    const sma20 = lastOf(smaSeries(closes, 20));
    const sma50 = lastOf(smaSeries(closes, 50));
    const rsi14 = lastOf(rsiSeries(closes, 14));
    const returns = perf?.returns || {};
    const hl = perf?.high_low_52w || null;
    const above20 = sma20 !== null && last !== undefined && last >= sma20;
    const above50 = sma50 !== null && last !== undefined && last >= sma50;
    const trend = above20 && above50 ? 'Uptrend (above 20-day and 50-day averages)'
      : !above20 && !above50 ? 'Downtrend (below 20-day and 50-day averages)'
        : above20 ? 'Short-term strength inside a weaker medium-term trend' : 'Medium-term trend intact but short-term weakness';
    const m = perf?.date || out.history.to_date;
    return {
      index: name,
      asOf: m,
      asOfLabel: longDate(m),
      close: toNum(perf?.close, last),
      returns: {
        '1D': toNum(returns['1D']?.return_pct, null), '1W': toNum(returns['1W']?.return_pct, null),
        '1M': toNum(returns['1M']?.return_pct, null), '3M': toNum(returns['3M']?.return_pct, null),
        '6M': toNum(returns['6M']?.return_pct, null), '1Y': toNum(returns['1Y']?.return_pct, null),
      },
      high52w: toNum(hl?.high, null), highDate: hl?.high_date || null,
      low52w: toNum(hl?.low, null), lowDate: hl?.low_date || null,
      position52w: toNum(hl?.position_in_range_pct, null),
      sma20: sma20 !== null ? Math.round(sma20 * 100) / 100 : null,
      sma50: sma50 !== null ? Math.round(sma50 * 100) / 100 : null,
      rsi14: rsi14 !== null ? Math.round(rsi14 * 100) / 100 : null,
      trend,
      historyWindow: { from: out.history.from_date, to: out.history.to_date, tradingDays: rows.length },
      warnings,
      toolsUsed: ['get_index_performance', 'get_index_history'],
    };
  });
  return value;
}

// ---------------------------------------------------------------------------
// Bulk quotes helper
// ---------------------------------------------------------------------------
async function getBulkQuotes(symbols) {
  const list = [...new Set(symbols.map((s) => String(s).toUpperCase()).filter((s) => /^[A-Z0-9&-]{2,20}$/.test(s)))].slice(0, 200);
  if (!list.length) return new Map();
  const key = `bulk:${list.slice().sort().join(',')}`;
  const { value } = await withCache(key, 45, () => bhav.call('get_bulk_quote', { symbols: list }));
  return new Map((value?.quotes || []).map((q) => [q.symbol, q]));
}

// ---------------------------------------------------------------------------
// Interactive watchlist (saved on the server in data/watchlist.json)
// ---------------------------------------------------------------------------
async function watchlistPayload() {
  let quotes = new Map();
  let warning = null;
  if (watchlist.length) {
    try {
      quotes = await getBulkQuotes(watchlist);
    } catch (error) {
      warning = `Watchlist quotes could not be refreshed from NSE: ${error.message}`;
    }
  }
  const rows = watchlist.map((symbol) => {
    const q = quotes.get(symbol);
    const meta = companyMeta(symbol, universe.names);
    return {
      symbol,
      name: companyName(symbol),
      sector: meta.sector || null,
      industry: meta.industry || null,
      close: toNum(q?.close, null),
      changePct: toNum(q?.pct_change, null),
      open: toNum(q?.open, null),
      high: toNum(q?.high, null),
      low: toNum(q?.low, null),
      prevClose: toNum(q?.prev_close, null),
      volume: toNum(q?.volume, null),
      date: q?.date || null,
      priceAvailable: toNum(q?.close, null) !== null,
    };
  });
  return {
    symbols: watchlist,
    rows,
    count: rows.length,
    limit: WATCHLIST_LIMIT,
    warning,
    updatedAt: new Date().toISOString(),
    source: 'NSE nse-bhavcopy get_bulk_quote + NEXORA classified list',
    note: 'Saved on this NEXORA AI server in data/watchlist.json. The same list seeds the dashboard watchlist and the signal scan universe. New symbols join the scan after the next scan refresh (up to 15 minutes).',
  };
}

// ---------------------------------------------------------------------------
// Stocks comparison (up to 4)
// ---------------------------------------------------------------------------
async function compareStocks(symbols) {
  const views = await Promise.all(symbols.map((s) => getStock(s)));
  let ranked = null;
  try {
    const rankedRes = await withCache(`compare:${symbols.slice().sort().join(',')}`, 300, () => bhav.call('compare_stocks', { symbols, months: 6 }));
    ranked = rankedRes.value;
  } catch (error) {
    logError('[compare] compare_stocks failed:', error.message);
  }
  const stocks = views.map((v) => ({
    symbol: v.symbol,
    name: v.name,
    sector: v.sector,
    industry: v.industry,
    asOf: v.asOf,
    asOfLabel: v.asOfLabel,
    metrics: {
      price: v.quote.price,
      changePct: v.quote.changePct,
      volume: v.quote.volume,
      volumeRatio: v.volume.ratio,
      marketCap: null,
      pe: null,
      pb: null,
      divYield: null,
      '1W': toNum(v.performance['1W']?.returnPct, null),
      '1M': toNum(v.performance['1M']?.returnPct, null),
      '3M': toNum(v.performance['3M']?.returnPct, null),
      '6M': toNum(v.performance['6M']?.returnPct, null),
      '1Y': toNum(v.performance['1Y']?.returnPct, null),
      rsi14: v.rsi14,
      macdLine: v.indicators.macd.line,
      macdSignal: v.indicators.macd.signal,
      macdTrend: v.indicators.macd.trend,
      sma20: v.averages.sma20,
      sma50: v.averages.sma50,
      sma100: v.averages.sma100,
      sma200: v.averages.sma200,
      ema9: v.indicators.ema.ema9,
      ema21: v.indicators.ema.ema21,
      emaTrend: v.indicators.ema.trend,
      high52w: v.range.high,
      low52w: v.range.low,
      position52w: v.range.positionPct,
      volatilityAnnualizedPct: v.volatility?.annualizedPct ?? null,
      beta: v.relative?.beta ?? null,
      correlation: v.relative?.correlation ?? null,
      tilt: v.tilt,
      score: v.score,
      counts: v.counts,
    },
    series: v.chartSeries.dates.map((d, i) => ({ date: d, close: v.chartSeries.close[i] })),
  }));
  return {
    stocks,
    ranked: ranked && !ranked.error ? {
      months: ranked.months, fromDate: ranked.from_date, toDate: ranked.to_date,
      rows: (ranked.stocks || []).map((r) => ({ symbol: r.symbol, returnPct: toNum(r.return_pct, null), maxDrawdownPct: toNum(r.max_drawdown, null) })),
      bestPerformer: ranked.best_performer || null, worstPerformer: ranked.worst_performer || null,
    } : null,
    note: 'Market cap, P/E, P/B and dividend yield per stock are not provided by the NSE MCP servers, so those cells stay empty. Index-level valuation is available on the Overview page.',
  };
}

// ---------------------------------------------------------------------------
// Virtual portfolio
// ---------------------------------------------------------------------------
function loadPortfolio() {
  const saved = readStore('portfolio', null);
  if (!saved || !Array.isArray(saved.transactions)) return emptyPortfolio(STARTING_CASH);
  return { startingCash: toNum(saved.startingCash, STARTING_CASH), transactions: saved.transactions };
}

async function portfolioPayload() {
  const portfolio = loadPortfolio();
  const held = new Set();
  for (const tx of portfolio.transactions) held.add(tx.symbol);
  let quotes = new Map();
  let warning = null;
  if (held.size) {
    try {
      quotes = await getBulkQuotes([...held]);
    } catch (error) {
      warning = `Could not fetch latest prices: ${error.message}`;
    }
  }
  const names = Object.fromEntries([...held].map((s) => [s, companyMeta(s, universe.names).name]));
  const state = computePortfolio(portfolio, quotes, names);
  if (state.error) return { error: state.error, portfolio };

  // Performance curve: current quantities marked against daily close history (approximation, labelled).
  let performance = null;
  const pricedHeld = state.holdings.filter((h) => h.currentPrice !== null);
  if (pricedHeld.length) {
    try {
      const histories = await Promise.all(pricedHeld.map(async (h) => ({ symbol: h.symbol, rows: await getStock(h.symbol).then((s) => s.history).catch(() => null) })));
      const dateSet = new Set();
      for (const h of histories) for (const r of h.rows || []) dateSet.add(r.date);
      const dates = [...dateSet].sort();
      const bySymbol = new Map(histories.map((h) => [h.symbol, new Map((h.rows || []).map((r) => [r.date, r.close]))]));
      const lastKnown = new Map();
      const curve = [];
      for (const date of dates) {
        let value = state.cash;
        for (const h of pricedHeld) {
          const map = bySymbol.get(h.symbol);
          if (map?.has(date)) lastKnown.set(h.symbol, map.get(date));
          const px = lastKnown.get(h.symbol);
          if (px !== undefined) value += h.qty * px;
        }
        curve.push({ date, value: Math.round(value * 100) / 100 });
      }
      performance = {
        curve, from: dates[0], to: dates[dates.length - 1],
        note: 'Current share quantities marked against the last 3 months of daily NSE closes, plus current virtual cash. It is a simple approximation, not a trade-by-trade replay.',
      };
    } catch (error) {
      warning = warning || `Performance curve unavailable: ${error.message}`;
    }
  }
  return { ...state, performance, warning, priceAsOf: [...quotes.values()][0]?.date || null };
}

// ---------------------------------------------------------------------------
// Price alerts + background scheduler
// ---------------------------------------------------------------------------
function loadAlertsStore() {
  const saved = readStore('alerts', null);
  if (!saved || !Array.isArray(saved.alerts)) return { alerts: [], history: [] };
  return { alerts: saved.alerts, history: saved.history || [] };
}

function saveAlertsStore(store) {
  writeStore('alerts', { alerts: store.alerts, history: store.history.slice(0, 150) });
}

async function getAlertMetrics(symbol) {
  const clean = cleanSymbol(symbol);
  const { value } = await withCache(`alertmetrics:${clean}`, 45, async () => {
    const { out, warnings } = await gather([
      { key: 'quote', required: false, run: () => cm.call('cm_get_stock_quote', { symbol: clean }) },
      { key: 'history', required: true, run: () => bhav.call('get_stock_history', { symbol: clean, months: 3, endDate: '' }) },
    ]);
    const m = computeQuickMetrics(out.history?.data || []);
    if (!m) throw new Error(`Not enough history for ${clean}.`);
    const q = out.quote?.stock;
    return {
      symbol: clean,
      name: companyMeta(clean, universe.names).name,
      price: toNum(q?.lastTradedPrice, m.price),
      changePct: toNum(q?.perChange, m.changePct),
      asOf: q?.latestTimestamp || `${m.to} 15:30:00`,
      rsi14: m.rsi14,
      macd: m.macd,
      sma20: m.sma20, sma50: m.sma50, prevSma20: m.prevSma20, prevSma50: m.prevSma50,
      volumeRatio: m.volumeRatio,
      warnings,
    };
  });
  return value;
}

const scheduler = {
  timer: null,
  running: false,
  ticking: false,
  intervalSeconds: ALERT_INTERVAL,
  lastRunAt: null,
  nextRunAt: null,
  lastError: null,
  lastChecked: 0,

  start() {
    if (this.timer) return;
    this.running = true;
    this.nextRunAt = new Date(Date.now() + this.intervalSeconds * 1000).toISOString();
    this.timer = setInterval(() => { this.tick().catch((e) => logError('[alerts] tick error:', e.message)); }, this.intervalSeconds * 1000);
    // Do not hold the process open only for the scheduler in short-lived scripts.
    if (process.env.DISABLE_SCHEDULER === '1') { clearInterval(this.timer); this.timer = null; this.running = false; }
  },

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.running = false;
  },

  async tick() {
    if (this.ticking) return { skipped: true };
    this.ticking = true;
    const startedAt = new Date().toISOString();
    this.nextRunAt = new Date(Date.now() + this.intervalSeconds * 1000).toISOString();
    const summary = { checkedAt: startedAt, active: 0, triggered: 0, errors: [] };
    try {
      const store = loadAlertsStore();
      const active = store.alerts.filter((a) => a.status === 'active');
      summary.active = active.length;
      if (!active.length) {
        this.lastRunAt = startedAt;
        this.lastError = null;
        this.lastChecked = Date.now();
        return summary;
      }
      let changed = false;
      for (const alert of active) {
        try {
          const metrics = await getAlertMetrics(alert.symbol);
          const result = evaluateAlert(alert, metrics);
          if (result.triggered) {
            alert.status = 'triggered';
            alert.triggeredAt = new Date().toISOString();
            alert.triggeredPrice = metrics.price;
            store.history.unshift({
              id: `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
              alertId: alert.id,
              symbol: alert.symbol,
              condition: describeAlert(alert),
              message: `${describeAlert(alert)} — condition met. Latest price ₹${metrics.price}, day change ${metrics.changePct}%. Data time: ${longDate(metrics.asOf)}.`,
              price: metrics.price,
              detail: result.detail,
              triggeredAt: alert.triggeredAt,
              dataAsOf: metrics.asOf,
              dataAsOfLabel: longDate(metrics.asOf),
            });
            summary.triggered += 1;
            changed = true;
          }
        } catch (error) {
          summary.errors.push({ symbol: alert.symbol, message: error.message });
        }
      }
      if (changed) saveAlertsStore(store);
      this.lastRunAt = startedAt;
      this.lastChecked = Date.now();
      this.lastError = summary.errors.length ? `${summary.errors.length} alert check(s) failed: ${summary.errors[0].message}` : null;
      if (summary.triggered || summary.errors.length) log(`[alerts] checked ${summary.active} active, triggered ${summary.triggered}, errors ${summary.errors.length}`);
      return summary;
    } catch (error) {
      this.lastError = error.message;
      logError('[alerts] tick failed:', error.message);
      return { ...summary, errors: [{ message: error.message }] };
    } finally {
      this.ticking = false;
    }
  },

  status() {
    const store = loadAlertsStore();
    return {
      running: this.running,
      intervalSeconds: this.intervalSeconds,
      lastRunAt: this.lastRunAt,
      nextRunAt: this.nextRunAt,
      lastError: this.lastError,
      activeCount: store.alerts.filter((a) => a.status === 'active').length,
      note: this.running
        ? `The backend checks active alerts every ${this.intervalSeconds} seconds. Alerts are only monitored while this server is running.`
        : 'The alert scheduler is not running in this process. Active alerts are not being monitored.',
    };
  },
};

function alertsPayload() {
  const store = loadAlertsStore();
  return {
    alerts: store.alerts.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((a) => ({ ...a, description: describeAlert(a) })),
    history: store.history.slice(0, 100),
    scheduler: scheduler.status(),
    types: Object.entries(ALERT_TYPES).map(([type, spec]) => ({ type, ...spec })),
    note: 'Alerts are evaluated by the NEXORA AI backend on a timer using latest available NSE data. They are not real-time tick alerts. When a condition is met the alert moves to history and stops; re-arm it to monitor again.',
  };
}

// ---------------------------------------------------------------------------
// Market news & events (NSE corporate actions + data-driven market events)
// ---------------------------------------------------------------------------
async function newsPayload() {
  const today = new Date();
  const from = new Date(today.getTime() - 45 * 86400000).toISOString().slice(0, 10);
  const to = new Date(today.getTime() + 120 * 86400000).toISOString().slice(0, 10);
  const dashboard = await getDashboard();
  const symbols = [...new Set([
    ...watchlist,
    ...(dashboard.niftyMovers?.gainers || []).slice(0, 3).map((x) => x.symbol),
    ...(dashboard.niftyMovers?.losers || []).slice(0, 3).map((x) => x.symbol),
  ])].slice(0, 14);
  const warnings = [];
  const actions = [];
  for (const symbol of symbols) {
    try {
      const { value } = await withCache(`ca:${symbol}:${from}:${to}`, 3600, () => bhav.call('get_corporate_actions', { symbol, fromDate: from, toDate: to }));
      for (const a of value?.actions || []) {
        const meta = companyMeta(symbol, universe.names);
        actions.push({
          id: `${symbol}-${a.exDate}-${a.actionType}`,
          symbol, name: meta.name, exDate: a.exDate, actionType: a.actionType, purpose: a.purpose,
          adjustmentFactor: toNum(a.adjustmentFactor, null),
          source: 'NSE corporate actions (nse-bhavcopy MCP)',
          link: 'https://www.nseindia.com/companies-listing/corporate-filings-actions',
          sentiment: null,
          sentimentNote: 'No news text is available from NSE MCP, so no sentiment is assigned.',
        });
      }
    } catch (error) {
      warnings.push(`${symbol}: ${error.message}`);
    }
  }
  actions.sort((a, b) => String(b.exDate).localeCompare(String(a.exDate)));

  const events = [];
  const sessionLabel = dashboard.sessionLabel;
  for (const x of dashboard.fiftyTwoWeek?.highs || []) {
    events.push({ type: '52-week high', symbol: x.symbol, title: `${x.name || companyName(x.symbol)} (${x.symbol}) hit a 52-week high at ₹${x.price}`, changePct: x.changePct, at: sessionLabel, source: 'NSE market wrap (cm-market MCP)' });
  }
  for (const x of dashboard.fiftyTwoWeek?.lows || []) {
    events.push({ type: '52-week low', symbol: x.symbol, title: `${x.name || companyName(x.symbol)} (${x.symbol}) hit a 52-week low at ₹${x.price}`, changePct: x.changePct, at: sessionLabel, source: 'NSE market wrap (cm-market MCP)' });
  }
  for (const s of (dashboard.sectors?.all || []).slice(0, 3)) {
    events.push({ type: 'sector leader', symbol: null, title: `${s.name} led sector indices at ${s.changePct > 0 ? '+' : ''}${s.changePct}%`, changePct: s.changePct, at: sessionLabel, source: 'NSE live indices (cm-market MCP)' });
  }
  for (const s of (dashboard.sectors?.all || []).slice(-3).reverse()) {
    events.push({ type: 'sector laggard', symbol: null, title: `${s.name} was the weakest sector index at ${s.changePct > 0 ? '+' : ''}${s.changePct}%`, changePct: s.changePct, at: sessionLabel, source: 'NSE live indices (cm-market MCP)' });
  }
  events.push({
    type: 'market summary', symbol: null,
    title: `Nifty 50 ${dashboard.benchmark.changePct >= 0 ? 'rose' : 'fell'} ${Math.abs(dashboard.benchmark.changePct)}% to ${dashboard.benchmark.last}; market tilt ${dashboard.marketSignal.tilt} (${dashboard.marketSignal.score > 0 ? '+' : ''}${dashboard.marketSignal.score}/100)`,
    changePct: dashboard.benchmark.changePct, at: sessionLabel, source: 'NSE market wrap + bhavcopy breadth (MCP)',
  });

  return {
    fetchedAt: new Date().toISOString(),
    sessionLabel,
    symbolsScanned: symbols,
    corporateActions: actions,
    events,
    warnings,
    note: 'The official NSE MCP servers do not provide a news feed, so NEXORA AI does not show invented headlines. This page shows real NSE corporate actions and factual market events built from the latest NSE data. Original article links are not available; each item links to NSE\'s source page instead.',
  };
}

// ---------------------------------------------------------------------------
// Health, settings
// ---------------------------------------------------------------------------
async function loadHealth() {
  const checks = await Promise.allSettled([cm.listTools(), bhav.listTools()]);
  const serverInfo = (index, key, label, url) => {
    const result = checks[index];
    if (result.status === 'fulfilled') return { key, label, url, ok: true, toolCount: result.value.length, tools: result.value.map((t) => t.name) };
    return { key, label, url, ok: false, toolCount: null, error: result.reason?.message || 'Connection failed' };
  };
  const servers = {
    'cm-market': serverInfo(0, 'cm-market', 'CM Market Live (delayed intraday)', cm.url),
    'nse-bhavcopy': serverInfo(1, 'nse-bhavcopy', 'NSE Bhavcopy (end of day)', bhav.url),
  };
  const ok = Object.values(servers).every((s) => s.ok);
  return {
    ok,
    brand: { name: 'NEXORA AI', tagline: 'INTELLIGENCE BEYOND MARKETS' },
    version: '2.0.0',
    checkedAt: new Date().toISOString(),
    servers,
    llm: llmConfig().enabled
      ? { mode: 'ai', model: llmConfig().model, baseUrl: llmConfig().baseUrl }
      : { mode: 'guided', model: null, note: 'Set LLM_API_KEY to turn on AI-written answers.' },
    scan: scanStatus(),
    universe: { ready: universe.ready, building: Boolean(universe.building), count: universe.items.length, updatedAt: universe.updatedAt, error: universe.error },
    note: 'A successful check means NSE answered now. NSE can return 502/504 or time out intermittently.',
  };
}

async function health() {
  const { value } = await withCache('health', 15, loadHealth);
  return {
    ...value,
    scan: scanStatus(),
    universe: { ready: universe.ready, building: Boolean(universe.building), count: universe.items.length, updatedAt: universe.updatedAt, error: universe.error },
    alerts: scheduler.status(),
    dataFreshness: latestDataNote(),
  };
}

function latestDataNote() {
  const dash = cache.get('dashboard');
  if (!dash) return null;
  return {
    sessionDate: dash.value.sessionDate,
    sessionLabel: dash.value.sessionLabel,
    final: dash.value.final,
    nseTimestamp: dash.value.nseTimestamp,
    freshnessNote: dash.value.freshnessNote,
  };
}

async function settingsPayload() {
  const cfg = llmConfig();
  return {
    brand: { name: 'NEXORA AI', tagline: 'INTELLIGENCE BEYOND MARKETS', product: 'AI-Powered NSE Market Intelligence' },
    version: '2.0.0',
    watchlist,
    cacheTtlSeconds: CACHE_TTL,
    scanTtlMinutes: Math.round(SCAN_TTL_MS / 60000),
    alertIntervalSeconds: ALERT_INTERVAL,
    portfolioStartingCash: STARTING_CASH,
    assistant: { mode: cfg.enabled ? 'ai' : 'guided', model: cfg.enabled ? cfg.model : null },
    sources: [
      { name: 'cm-market', url: cm.url, type: 'NSE official MCP — delayed intraday snapshots (1-3 minutes when market is open)' },
      { name: 'nse-bhavcopy', url: bhav.url, type: 'NSE official MCP — end-of-day bhavcopy history' },
    ],
    dataLimits: [
      'No intraday candles (5m, 15m, 30m, 1h) are available. Charts support daily, weekly and monthly.',
      'No per-stock market capitalisation, P/E, P/B, dividend yield, order book, FII/DII flows, delivery data or news.',
      'Stock history is not adjusted for splits and bonuses.',
      'Sector and industry labels are shown only for the NEXORA classified list; NSE MCP does not publish a per-stock sector field.',
    ],
    disclaimer: 'Educational information only. Not investment advice. NSE does not endorse this app or its output.',
  };
}

// ---------------------------------------------------------------------------
// HTTP plumbing: security headers, rate limit, CORS for allowed frontend origins
// ---------------------------------------------------------------------------
function applyCommonHeaders(res, req) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  const origin = req?.headers?.origin;
  if (originAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  }
}

function sendJson(res, status, data) {
  applyCommonHeaders(res, res.req);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function sendError(res, status, message, extra = {}) {
  sendJson(res, status, { error: message, ...extra });
}

// Simple per-IP sliding window. Protects the backend and NSE from bursts.
const RATE_LIMITS = { general: { max: 240, windowMs: 60000 }, ask: { max: 30, windowMs: 60000 } };
const rateBuckets = new Map();
function rateLimited(req, bucket) {
  const ip = req.socket.remoteAddress || 'unknown';
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const limit = RATE_LIMITS[bucket];
  let entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) { entry = { count: 0, resetAt: now + limit.windowMs }; rateBuckets.set(key, entry); }
  entry.count += 1;
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) if (now > v.resetAt) rateBuckets.delete(k);
  }
  return entry.count > limit.max ? Math.ceil((entry.resetAt - now) / 1000) : 0;
}

async function readJsonBody(req, limit = 32 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw httpError('Request body is too large.', 413);
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw httpError('Request body must be valid JSON.', 400);
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.resolve(PUBLIC_DIR, rel);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    sendError(res, 403, 'Not allowed.');
    return;
  }
  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) {
      // SPA fallback for extension-less paths
      if (!path.extname(rel)) {
        res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
        fs.createReadStream(path.join(PUBLIC_DIR, 'index.html')).pipe(res);
        return;
      }
      sendError(res, 404, 'File not found.');
      return;
    }
    applyCommonHeaders(res, req);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(filePath).pipe(res);
  });
}

async function handleApi(req, res, url) {
  const { pathname, searchParams } = url;
  const force = searchParams.get('refresh') === '1';
  const method = req.method || 'GET';

  if (method === 'GET' && pathname === '/api/health') return sendJson(res, 200, await health());
  if (method === 'GET' && pathname === '/api/settings') return sendJson(res, 200, await settingsPayload());

  if (method === 'GET' && pathname === '/api/dashboard') return sendJson(res, 200, await getDashboard({ force }));

  // Company universe
  if (method === 'GET' && pathname === '/api/companies') {
    try {
      await universe.ensure();
    } catch (error) {
      return sendError(res, 503, `The NSE equity list could not be loaded: ${error.message}`, { hint: 'NSE can time out. Wait a minute and try again.' });
    }
    const result = universe.search({
      q: searchParams.get('q') || '', sector: searchParams.get('sector') || '',
      page: searchParams.get('page'), pageSize: searchParams.get('pageSize'),
      sort: searchParams.get('sort') || 'symbol', order: searchParams.get('order') || 'asc',
    });
    return sendJson(res, 200, {
      ...result, sectors: universe.sectors(),
      source: 'NSE cm-market cm_get_equity_stocks (live equity list, all prefixes A-Z and 0-9)',
      note: 'This is the live NSE equity list. Delisted or suspended scrips drop out of it. Sector and industry are shown for the NEXORA classified list; NSE MCP does not provide a per-stock sector field.',
    });
  }
  if (method === 'POST' && pathname === '/api/companies/refresh') {
    universe.build().catch((e) => logError('[universe] refresh:', e.message));
    return sendJson(res, 202, { ok: true, note: 'Rebuilding the company list from NSE in the background.' });
  }

  // Search
  if (method === 'GET' && pathname === '/api/search') {
    const q = (searchParams.get('q') || '').slice(0, 40);
    return sendJson(res, 200, { query: q, results: await searchSymbols(q), popular: POPULAR_STOCKS.slice(0, 8).map((s) => ({ symbol: s.symbol, name: s.name, sector: s.sector })) });
  }

  // Stock analyzer
  if (method === 'GET' && pathname.startsWith('/api/stock/')) {
    const rest = pathname.slice('/api/stock/'.length).split('/');
    const symbol = decodeURIComponent(rest[0] || '');
    const sub = rest[1] || '';
    if (!sub) return sendJson(res, 200, await getStock(symbol, { force }));
    if (sub === 'candles') return sendJson(res, 200, await getCandles(symbol, searchParams.get('timeframe') || 'daily'));
    if (sub === 'history') return sendJson(res, 200, { symbol: cleanSymbol(symbol), rows: await getHistoryPaged(symbol, searchParams.get('months') || 24) });
    if (sub === 'corporate-actions') {
      const today = new Date().toISOString().slice(0, 10);
      const from = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
      const data = await bhav.call('get_corporate_actions', { symbol: cleanSymbol(symbol), fromDate: searchParams.get('from') || from, toDate: searchParams.get('to') || today });
      return sendJson(res, 200, data);
    }
    return sendError(res, 404, 'Unknown stock route.');
  }

  // Signal scan (also used by screener, unusual volume and the assistant)
  if (method === 'GET' && pathname === '/api/signals') return sendJson(res, 200, await runScan({ force }));

  // Comparison
  if (method === 'GET' && pathname === '/api/compare') {
    const symbols = cleanSymbolList(searchParams.get('symbols'), 4);
    if (symbols.length < 2) return sendError(res, 400, 'Add at least two symbols to compare.');
    return sendJson(res, 200, await compareStocks(symbols));
  }

  // Backtesting
  if (method === 'GET' && pathname === '/api/backtest') {
    const symbol = cleanSymbol(searchParams.get('symbol'));
    const strategy = String(searchParams.get('strategy') || 'rsi').toLowerCase();
    if (!STRATEGIES[strategy]) return sendError(res, 400, 'Choose one of: rsi, macd, sma, ema.');
    const months = clampedNumber(searchParams.get('months'), 24, 6, 36);
    const costPct = clampedNumber(searchParams.get('costPct'), 0.1, 0, 2);
    const slippagePct = clampedNumber(searchParams.get('slippagePct'), 0.05, 0, 2);
    const rows = await getHistoryPaged(symbol, months);
    const result = runBacktest(rows, strategy, { costPct, slippagePct });
    return sendJson(res, 200, {
      ...result, symbol, name: companyMeta(symbol, universe.names).name,
      dataSource: `NSE nse-bhavcopy daily history (${rows.length} trading days fetched in 3-month pages)`,
    });
  }

  // Interactive watchlist
  if (pathname === '/api/watchlist' && method === 'GET') return sendJson(res, 200, await watchlistPayload());
  if (pathname === '/api/watchlist' && method === 'POST') {
    const body = await readJsonBody(req);
    const action = String(body.action || '').toLowerCase();
    if (action === 'add') {
      const symbol = cleanSymbol(body.symbol);
      if (watchlist.includes(symbol)) {
        return sendJson(res, 200, { ...(await watchlistPayload()), note: `${symbol} is already in your watchlist.` });
      }
      if (watchlist.length >= WATCHLIST_LIMIT) {
        return sendError(res, 400, `Your watchlist is full. Remove a stock first (limit ${WATCHLIST_LIMIT}).`);
      }
      watchlist.push(symbol);
      saveWatchlist();
      log(`[watchlist] added ${symbol} (${watchlist.length} saved)`);
      return sendJson(res, 200, { ...(await watchlistPayload()), note: `${symbol} added to your watchlist.` });
    }
    if (action === 'remove') {
      const symbol = cleanSymbol(body.symbol);
      watchlist = watchlist.filter((s) => s !== symbol);
      saveWatchlist();
      log(`[watchlist] removed ${symbol} (${watchlist.length} saved)`);
      return sendJson(res, 200, { ...(await watchlistPayload()), note: `${symbol} removed from your watchlist.` });
    }
    return sendError(res, 400, 'Send { "action": "add" | "remove", "symbol": "TCS" }.');
  }

  // Virtual portfolio
  if (pathname === '/api/portfolio' && method === 'GET') return sendJson(res, 200, await portfolioPayload());
  if (pathname === '/api/portfolio/trade' && method === 'POST') {
    const body = await readJsonBody(req);
    const current = loadPortfolio();
    const result = addTransaction(current, body);
    if (result.error) return sendError(res, 400, result.error);
    writeStore('portfolio', result.portfolio);
    return sendJson(res, 201, await portfolioPayload());
  }
  if (pathname === '/api/portfolio/reset' && method === 'POST') {
    const body = await readJsonBody(req);
    if (body.confirm !== true) return sendError(res, 400, 'Send { "confirm": true } to reset the virtual portfolio.');
    const portfolio = emptyPortfolio(clampedNumber(body.startingCash, STARTING_CASH, 10000, 1000000000));
    writeStore('portfolio', portfolio);
    return sendJson(res, 200, await portfolioPayload());
  }

  // Alerts
  if (pathname === '/api/alerts' && method === 'GET') return sendJson(res, 200, alertsPayload());
  if (pathname === '/api/alerts' && method === 'POST') {
    const body = await readJsonBody(req);
    const checked = validateAlertInput(body);
    if (checked.error) return sendError(res, 400, checked.error);
    const store = loadAlertsStore();
    const alert = {
      id: `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      ...checked.alert,
      status: 'active',
      createdAt: new Date().toISOString(),
      triggeredAt: null,
      triggeredPrice: null,
    };
    store.alerts.unshift(alert);
    saveAlertsStore(store);
    if (!scheduler.running) scheduler.start();
    return sendJson(res, 201, alertsPayload());
  }
  if (pathname === '/api/alerts/history' && method === 'DELETE') {
    const store = loadAlertsStore();
    store.history = [];
    saveAlertsStore(store);
    return sendJson(res, 200, alertsPayload());
  }
  if (pathname === '/api/alerts/check-now' && method === 'POST') {
    const result = await scheduler.tick();
    return sendJson(res, 200, { result, ...alertsPayload() });
  }
  const alertMatch = /^\/api\/alerts\/([a-z0-9]+)(\/rearm)?$/.exec(pathname);
  if (alertMatch) {
    const id = alertMatch[1];
    const store = loadAlertsStore();
    const alert = store.alerts.find((a) => a.id === id);
    if (!alert) return sendError(res, 404, 'Alert not found.');
    if (method === 'DELETE' && !alertMatch[2]) {
      store.alerts = store.alerts.filter((a) => a.id !== id);
      saveAlertsStore(store);
      return sendJson(res, 200, alertsPayload());
    }
    if (method === 'POST' && alertMatch[2]) {
      alert.status = 'active';
      alert.triggeredAt = null;
      alert.triggeredPrice = null;
      saveAlertsStore(store);
      return sendJson(res, 200, alertsPayload());
    }
    return sendError(res, 405, 'Method not allowed for this alert route.');
  }

  // News & events
  if (method === 'GET' && pathname === '/api/news') return sendJson(res, 200, await newsPayload());

  // Settings actions
  if (method === 'POST' && pathname === '/api/cache/clear') {
    cache.clear();
    return sendJson(res, 200, { ok: true, note: 'Server cache cleared. The next request fetches fresh NSE data.' });
  }

  // Assistant
  if (method === 'POST' && pathname === '/api/ask') {
    const body = await readJsonBody(req);
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    if (question.length < 2) return sendError(res, 400, 'Type a question first.');
    if (question.length > 600) return sendError(res, 400, 'Please keep the question under 600 characters.');
    const lang = body.lang === 'mr' || body.lang === 'en' ? body.lang : undefined;
    const answer = await answerQuestion(question, {
      getDashboard: () => getDashboard(), getStock: (s) => getStock(s), resolveSymbol,
      runScan: () => runScan(), getIndexAnalysis, detectIndex, getUniverseSymbols: () => universe.items,
    }, { lang });
    return sendJson(res, 200, answer);
  }

  return sendError(res, 404, 'That API route does not exist.');
}

const server = http.createServer(async (req, res) => {
  res.req = req;
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      applyCommonHeaders(res, req);
      res.writeHead(204);
      res.end();
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      const limitedFor = rateLimited(req, url.pathname === '/api/ask' ? 'ask' : 'general');
      if (limitedFor) return sendError(res, 429, `Too many requests. Try again in ${limitedFor} seconds.`);
      await handleApi(req, res, url);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendError(res, 405, 'Method not allowed.');
    serveStatic(req, res, url.pathname);
  } catch (error) {
    const status = error?.status || (error?.isToolError ? 422 : 503);
    const message = error?.message || 'Unexpected server error.';
    if (status >= 500) logError(`[http] ${req.method} ${req.url}:`, message);
    if (!res.headersSent) {
      sendError(res, status, message, {
        hint: status === 503 ? 'NSE servers sometimes return 502/504 or time out for 1-2 minutes. Wait and try again.' : undefined,
      });
    } else {
      res.end();
    }
  }
});

server.listen(PORT, HOST, () => {
  log(`NEXORA AI is running at http://localhost:${PORT}`);
  log(`NSE MCP: ${cm.url} + ${bhav.url}`);
  log(`Assistant: ${llmConfig().enabled ? `AI mode (${llmConfig().model})` : 'Guided mode (no LLM_API_KEY set)'}`);
  log(`Alert scheduler: every ${ALERT_INTERVAL}s`);
  scheduler.start();
  if (process.env.DISABLE_WARMUP !== '1') {
    setTimeout(async () => {
      try {
        if (!universe.isFresh() && !universe.building) await universe.build();
      } catch (error) {
        logError('[warmup] universe:', error.message);
      }
    }, 10000);
  }
});

async function bootstrapWarmScan() {
  if (process.env.DISABLE_WARMUP === '1') return;
  setTimeout(async () => {
    try {
      if (!scanState.data || Date.now() - scanState.updatedAt > SCAN_TTL_MS) {
        await runScan();
        log(`[warmup] signal scan ready: ${scanStatus().symbolsScanned} symbols`);
      }
    } catch (error) {
      logError('[warmup] scan:', error.message);
    }
  }, 30000);
}
bootstrapWarmScan();

async function shutdown() {
  scheduler.stop();
  universe.stop();
  server.close();
  await Promise.allSettled([cm.close(), bhav.close()]);
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
