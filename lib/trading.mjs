// Virtual portfolio maths and price-alert conditions. No real orders are ever placed.
import { toNum } from './analysis.mjs';

export const ALERT_TYPES = {
  price_above: { label: 'Price above', param: 'value', unit: '₹' },
  price_below: { label: 'Price below', param: 'value', unit: '₹' },
  pct_move_up: { label: 'Rises by % or more in a day', param: 'value', unit: '%' },
  pct_move_down: { label: 'Falls by % or more in a day', param: 'value', unit: '%' },
  rsi_above: { label: 'RSI (14) above', param: 'value', unit: '' },
  rsi_below: { label: 'RSI (14) below', param: 'value', unit: '' },
  macd_cross_bullish: { label: 'MACD bullish crossover', param: null, unit: '' },
  macd_cross_bearish: { label: 'MACD bearish crossover', param: null, unit: '' },
  sma_cross_bullish: { label: 'SMA 20 crosses above SMA 50', param: null, unit: '' },
  sma_cross_bearish: { label: 'SMA 20 crosses below SMA 50', param: null, unit: '' },
  unusual_volume: { label: 'Unusual volume (× 20-day average)', param: 'value', unit: '×' },
};

export function validateAlertInput(input) {
  const symbol = String(input?.symbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9&-]{2,20}$/.test(symbol)) return { error: 'Enter a valid NSE symbol.' };
  const type = String(input?.type || '');
  const spec = ALERT_TYPES[type];
  if (!spec) return { error: 'Choose a supported alert condition.' };
  let value = null;
  if (spec.param) {
    const raw = input?.value;
    value = Number(raw);
    if (!Number.isFinite(value)) return { error: `Enter a number for "${spec.label}".` };
    if (value <= 0) return { error: 'The alert value must be greater than zero.' };
    if (type.startsWith('rsi_') && value > 100) return { error: 'RSI must be between 0 and 100.' };
    if (type === 'unusual_volume' && (value < 0.5 || value > 20)) return { error: 'Use a volume multiple between 0.5 and 20.' };
    if (type.startsWith('pct_move_') && value > 50) return { error: 'Use a daily move threshold up to 50%.' };
  }
  const note = String(input?.note || '').trim().slice(0, 120);
  return { alert: { symbol, type, value, note } };
}

export function describeAlert(alert) {
  const spec = ALERT_TYPES[alert.type];
  if (!spec) return `${alert.symbol} alert`;
  if (!spec.param) return `${alert.symbol}: ${spec.label}`;
  if (spec.unit === '₹') return `${alert.symbol}: ${spec.label} ₹${alert.value}`;
  return `${alert.symbol}: ${spec.label} ${alert.value}${spec.unit}`;
}

// metrics: { price, changePct, rsi14, macd:{line,signal,prevLine,prevSignal}, sma20, sma50, prevSma20, prevSma50, volumeRatio }
export function evaluateAlert(alert, m) {
  if (!m) return { triggered: false, detail: 'No market data available.' };
  const crossedUp = (a, b, pa, pb) => [a, b, pa, pb].every((v) => v !== null && v !== undefined) && pa <= pb && a > b;
  const crossedDown = (a, b, pa, pb) => [a, b, pa, pb].every((v) => v !== null && v !== undefined) && pa >= pb && a < b;
  switch (alert.type) {
    case 'price_above':
      return { triggered: m.price >= alert.value, detail: `Price ${m.price} vs ${alert.value}` };
    case 'price_below':
      return { triggered: m.price <= alert.value, detail: `Price ${m.price} vs ${alert.value}` };
    case 'pct_move_up':
      return { triggered: m.changePct >= alert.value, detail: `Day change ${m.changePct}% vs +${alert.value}%` };
    case 'pct_move_down':
      return { triggered: m.changePct <= -alert.value, detail: `Day change ${m.changePct}% vs -${alert.value}%` };
    case 'rsi_above':
      return { triggered: m.rsi14 !== null && m.rsi14 >= alert.value, detail: `RSI ${m.rsi14} vs ${alert.value}` };
    case 'rsi_below':
      return { triggered: m.rsi14 !== null && m.rsi14 <= alert.value, detail: `RSI ${m.rsi14} vs ${alert.value}` };
    case 'macd_cross_bullish':
      return { triggered: crossedUp(m.macd?.line, m.macd?.signal, m.macd?.prevLine, m.macd?.prevSignal), detail: `MACD ${m.macd?.line} vs signal ${m.macd?.signal}` };
    case 'macd_cross_bearish':
      return { triggered: crossedDown(m.macd?.line, m.macd?.signal, m.macd?.prevLine, m.macd?.prevSignal), detail: `MACD ${m.macd?.line} vs signal ${m.macd?.signal}` };
    case 'sma_cross_bullish':
      return { triggered: crossedUp(m.sma20, m.sma50, m.prevSma20, m.prevSma50), detail: `SMA20 ${m.sma20} vs SMA50 ${m.sma50}` };
    case 'sma_cross_bearish':
      return { triggered: crossedDown(m.sma20, m.sma50, m.prevSma20, m.prevSma50), detail: `SMA20 ${m.sma20} vs SMA50 ${m.sma50}` };
    case 'unusual_volume':
      return { triggered: m.volumeRatio !== null && m.volumeRatio >= alert.value, detail: `Volume ${m.volumeRatio}× vs ${alert.value}×` };
    default:
      return { triggered: false, detail: 'Unknown condition.' };
  }
}

// ---------------------------------------------------------------------------
// Virtual portfolio (average-cost method, long-only, no charges)
// ---------------------------------------------------------------------------
export function emptyPortfolio(startingCash = 1000000) {
  return { startingCash, transactions: [] };
}

export function addTransaction(portfolio, input) {
  const symbol = String(input?.symbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9&-]{2,20}$/.test(symbol)) return { error: 'Enter a valid NSE symbol.' };
  const type = String(input?.type || '').toUpperCase();
  if (!['BUY', 'SELL'].includes(type)) return { error: 'Transaction type must be BUY or SELL.' };
  const qty = Math.floor(Number(input?.qty));
  if (!Number.isFinite(qty) || qty <= 0) return { error: 'Quantity must be a whole number above zero.' };
  const price = Number(input?.price);
  if (!Number.isFinite(price) || price <= 0) return { error: 'Price must be a number above zero.' };
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(input?.date || '')) ? input.date : new Date().toISOString().slice(0, 10);
  if (Date.parse(date) > Date.now() + 86400000) return { error: 'Date cannot be in the future.' };

  const tx = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, type, symbol, qty, price: Math.round(price * 100) / 100, date, createdAt: new Date().toISOString() };
  const next = { ...portfolio, transactions: [...portfolio.transactions, tx] };
  const state = computePortfolio(next, {});
  if (state.error) return { error: state.error };
  if (state.cash < -0.005) return { error: 'Not enough virtual cash for this purchase.' };
  if (type === 'SELL') {
    const held = holdingsAt(next.transactions, tx.createdAt).get(symbol)?.qty || 0;
    if (held < qty) return { error: `You hold only ${held} share(s) of ${symbol}.` };
  }
  return { portfolio: next, transaction: tx };
}

// Holdings from transactions up to (and including) an optional cutoff ISO time.
function holdingsAt(transactions, cutoffIso = null) {
  const rows = transactions
    .filter((t) => !cutoffIso || t.createdAt <= cutoffIso)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const map = new Map();
  let realized = 0;
  for (const tx of rows) {
    const h = map.get(tx.symbol) || { qty: 0, avgCost: 0, realized: 0, buyValue: 0 };
    if (tx.type === 'BUY') {
      const total = h.qty * h.avgCost + tx.qty * tx.price;
      h.qty += tx.qty;
      h.avgCost = h.qty ? total / h.qty : 0;
      h.buyValue += tx.qty * tx.price;
    } else if (tx.qty <= h.qty) {
      const pnl = (tx.price - h.avgCost) * tx.qty;
      h.realized += pnl;
      realized += pnl;
      h.qty -= tx.qty;
      if (h.qty === 0) h.avgCost = 0;
    }
    map.set(tx.symbol, h);
  }
  return map;
}

export function computePortfolio(portfolio, quotes = {}, names = {}) {
  const holdingsMap = holdingsAt(portfolio.transactions);
  let invalidSell = false;
  // Validate sells chronologically against holdings.
  const ordered = portfolio.transactions.slice().sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const runQty = new Map();
  for (const tx of ordered) {
    const q = runQty.get(tx.symbol) || 0;
    if (tx.type === 'SELL') {
      if (tx.qty > q) { invalidSell = true; break; }
      runQty.set(tx.symbol, q - tx.qty);
    } else {
      runQty.set(tx.symbol, q + tx.qty);
    }
  }
  if (invalidSell) return { error: 'A sell transaction exceeds the shares held at that date.' };

  const investedTotal = portfolio.transactions.reduce((s, t) => s + (t.type === 'BUY' ? t.qty * t.price : 0), 0);
  const proceedsTotal = portfolio.transactions.reduce((s, t) => s + (t.type === 'SELL' ? t.qty * t.price : 0), 0);
  const cash = portfolio.startingCash - investedTotal + proceedsTotal;

  let realized = 0;
  const holdings = [];
  for (const [symbol, h] of holdingsMap.entries()) {
    if (h.qty > 0) {
      const q = quotes instanceof Map ? quotes.get(symbol) : quotes[symbol];
      const price = toNum(q?.close, null);
      const invested = h.qty * h.avgCost;
      const currentValue = price !== null ? h.qty * price : null;
      holdings.push({
        symbol,
        name: names[symbol] || q?.name || symbol,
        qty: h.qty,
        avgCost: Math.round(h.avgCost * 100) / 100,
        invested: Math.round(invested * 100) / 100,
        currentPrice: price,
        currentValue: currentValue !== null ? Math.round(currentValue * 100) / 100 : null,
        dayChangePct: toNum(q?.changePct, null),
        unrealizedPnl: currentValue !== null ? Math.round((currentValue - invested) * 100) / 100 : null,
        unrealizedPnlPct: currentValue !== null && invested ? Math.round(((currentValue - invested) / invested) * 10000) / 100 : null,
        priceDate: q?.date || null,
      });
    }
    realized += h.realized;
  }
  const totalInvested = holdings.reduce((s, h) => s + h.invested, 0);
  const holdingsValue = holdings.reduce((s, h) => s + (h.currentValue || 0), 0);
  const missingPrices = holdings.filter((h) => h.currentPrice === null).map((h) => h.symbol);
  const portfolioValue = cash + holdingsValue + holdings.filter((h) => h.currentPrice === null).reduce((s, h) => s + h.invested, 0);
  holdings.forEach((h) => { h.allocationPct = portfolioValue > 0 && h.currentValue !== null ? Math.round((h.currentValue / portfolioValue) * 1000) / 10 : null; });
  holdings.sort((a, b) => (b.currentValue || 0) - (a.currentValue || 0));
  const unrealized = holdings.reduce((s, h) => s + (h.unrealizedPnl || 0), 0);
  return {
    startingCash: portfolio.startingCash,
    cash: Math.round(cash * 100) / 100,
    totalInvested: Math.round(totalInvested * 100) / 100,
    holdingsValue: Math.round(holdingsValue * 100) / 100,
    portfolioValue: Math.round(portfolioValue * 100) / 100,
    realizedPnl: Math.round(realized * 100) / 100,
    unrealizedPnl: Math.round(unrealized * 100) / 100,
    totalPnl: Math.round((realized + unrealized) * 100) / 100,
    totalReturnPct: Math.round(((portfolioValue - portfolio.startingCash) / portfolio.startingCash) * 10000) / 100,
    holdings,
    missingPrices,
    transactions: portfolio.transactions.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}
