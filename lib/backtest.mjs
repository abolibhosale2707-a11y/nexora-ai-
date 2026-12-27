// Strategy backtesting on genuine NSE daily history.
// Rules avoid look-ahead: a signal is computed from a day's close and executed at the next day's open.
// Costs and slippage are applied on both sides. Results are historical simulations, not promises.
import { emaSeries, rsiSeries, smaSeries } from './analysis.mjs';

export const STRATEGIES = {
  rsi: {
    label: 'RSI (14) mean reversion',
    description: 'Buy at the next open when RSI(14) closes below 30. Sell at the next open when RSI(14) closes above 70.',
  },
  macd: {
    label: 'MACD crossover (12, 26, 9)',
    description: 'Buy at the next open when the MACD line crosses above its signal line. Sell when it crosses below.',
  },
  sma: {
    label: 'SMA crossover (20, 50)',
    description: 'Buy at the next open when SMA 20 crosses above SMA 50. Sell when SMA 20 crosses below SMA 50.',
  },
  ema: {
    label: 'EMA crossover (9, 21)',
    description: 'Buy at the next open when EMA 9 crosses above EMA 21. Sell when EMA 9 crosses below EMA 21.',
  },
};

function buildSignals(closes, strategy) {
  const n = closes.length;
  const buy = new Array(n).fill(false);
  const sell = new Array(n).fill(false);
  if (strategy === 'rsi') {
    const rsi = rsiSeries(closes, 14);
    for (let i = 1; i < n; i += 1) {
      if (rsi[i] === null || rsi[i - 1] === null) continue;
      // State based: enter while oversold, exit while overbought.
      if (rsi[i] < 30) buy[i] = true;
      if (rsi[i] > 70) sell[i] = true;
    }
  } else {
    let fast;
    let slow;
    if (strategy === 'macd') {
      const ema12 = emaSeries(closes, 12);
      const ema26 = emaSeries(closes, 26);
      const macd = closes.map((_, i) => (ema12[i] !== null && ema26[i] !== null ? ema12[i] - ema26[i] : null));
      const first = macd.findIndex((v) => v !== null);
      const valid = macd.filter((v) => v !== null);
      const sigValid = emaSeries(valid, 9);
      const signal = new Array(n).fill(null);
      if (first >= 0) sigValid.forEach((v, i) => { if (v !== null) signal[first + i] = v; });
      fast = macd;
      slow = signal;
    } else if (strategy === 'sma') {
      fast = smaSeries(closes, 20);
      slow = smaSeries(closes, 50);
    } else {
      fast = emaSeries(closes, 9);
      slow = emaSeries(closes, 21);
    }
    for (let i = 1; i < n; i += 1) {
      if ([fast[i], slow[i], fast[i - 1], slow[i - 1]].some((v) => v === null)) continue;
      if (fast[i - 1] <= slow[i - 1] && fast[i] > slow[i]) buy[i] = true;
      if (fast[i - 1] >= slow[i - 1] && fast[i] < slow[i]) sell[i] = true;
    }
  }
  return { buy, sell };
}

export function runBacktest(rows, strategy, { startingCapital = 100000, costPct = 0.1, slippagePct = 0.05 } = {}) {
  if (!STRATEGIES[strategy]) throw new Error('Unknown strategy. Use rsi, macd, sma or ema.');
  if (!Array.isArray(rows) || rows.length < 60) {
    throw new Error('Not enough daily history to backtest this strategy. At least 60 trading days are needed.');
  }
  const data = rows.filter((r) => r.close > 0 && r.open > 0 && r.date).sort((a, b) => a.date.localeCompare(b.date));
  if (data.length < 60) throw new Error('Not enough valid daily history to backtest this strategy.');
  const closes = data.map((r) => r.close);
  const { buy, sell } = buildSignals(closes, strategy);
  const cost = costPct / 100;
  const slip = slippagePct / 100;

  let cash = startingCapital;
  let shares = 0;
  let entry = null;
  const trades = [];
  const equity = [];
  let peak = startingCapital;
  let maxDrawdownPct = 0;

  for (let i = 0; i < data.length; i += 1) {
    const row = data[i];
    // Execute yesterday's close signal at today's open (no look-ahead).
    if (i > 0) {
      if (buy[i - 1] && shares === 0 && cash > 0) {
        const fill = row.open * (1 + slip) * (1 + cost);
        shares = Math.floor(cash / fill);
        if (shares > 0) {
          cash -= shares * fill;
          entry = { date: row.date, price: fill };
        }
      } else if (sell[i - 1] && shares > 0) {
        const fill = row.open * (1 - slip) * (1 - cost);
        const proceeds = shares * fill;
        const costBasis = shares * entry.price;
        const pnl = proceeds - costBasis;
        trades.push({
          entryDate: entry.date, entryPrice: Math.round(entry.price * 100) / 100,
          exitDate: row.date, exitPrice: Math.round(fill * 100) / 100,
          quantity: shares, pnl: Math.round(pnl * 100) / 100,
          pnlPct: Math.round((pnl / costBasis) * 10000) / 100,
        });
        cash += proceeds;
        shares = 0;
        entry = null;
      }
    }
    const value = cash + shares * row.close;
    peak = Math.max(peak, value);
    const dd = peak > 0 ? ((peak - value) / peak) * 100 : 0;
    maxDrawdownPct = Math.max(maxDrawdownPct, dd);
    const benchValue = startingCapital * (row.close / data[0].close);
    equity.push({ date: row.date, value: Math.round(value * 100) / 100, benchmark: Math.round(benchValue * 100) / 100 });
  }

  // Close any open position at the last close (marked to market, not charged again).
  const last = data[data.length - 1];
  const openPosition = shares > 0
    ? { quantity: shares, entryDate: entry.date, entryPrice: Math.round(entry.price * 100) / 100, lastPrice: last.close, unrealizedPnl: Math.round((shares * last.close - shares * entry.price) * 100) / 100 }
    : null;
  const finalValue = cash + shares * last.close;
  const totalReturnPct = ((finalValue / startingCapital) - 1) * 100;
  const benchmarkReturnPct = ((last.close / data[0].close) - 1) * 100;
  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl <= 0);
  const grossProfit = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
  const firstDate = data[0].date;
  const lastDate = last.date;
  const years = Math.max((Date.parse(lastDate) - Date.parse(firstDate)) / (365.25 * 86400000), 0.01);

  return {
    strategy,
    label: STRATEGIES[strategy].label,
    description: STRATEGIES[strategy].description,
    period: { from: firstDate, to: lastDate, tradingDays: data.length },
    assumptions: {
      startingCapital, costPctPerSide: costPct, slippagePctPerSide: slippagePct,
      execution: 'Signal is computed at a day\'s close and filled at the next day\'s open, with slippage and cost on each side.',
      sizing: 'All available cash, whole shares. Long-only. No leverage, no short selling, no dividends.',
    },
    metrics: {
      finalValue: Math.round(finalValue * 100) / 100,
      totalReturnPct: Math.round(totalReturnPct * 100) / 100,
      benchmarkReturnPct: Math.round(benchmarkReturnPct * 100) / 100,
      cagrPct: Math.round(((finalValue / startingCapital) ** (1 / years) - 1) * 10000) / 100,
      trades: trades.length,
      winRatePct: trades.length ? Math.round((wins.length / trades.length) * 1000) / 10 : null,
      maxDrawdownPct: Math.round(maxDrawdownPct * 100) / 100,
      profitFactor: grossLoss > 0 ? Math.round((grossProfit / grossLoss) * 100) / 100 : (grossProfit > 0 ? null : null),
      averageTradePnl: trades.length ? Math.round((trades.reduce((s, t) => s + t.pnl, 0) / trades.length) * 100) / 100 : null,
    },
    openPosition,
    trades,
    equity,
    limitations: [
      'Uses daily closes from the official NSE bhavcopy history. NSE MCP does not provide intraday candles, so intraday strategies cannot be tested.',
      'History is not adjusted for splits and bonuses. Check corporate actions before trusting long windows.',
      'Signals fill at the next day\'s open; a real order might fill at a worse price. Cost and slippage are fixed assumptions, not live fills.',
      'No taxes, STT, stamp duty, dividends or liquidity limits are modelled. Past simulation results do not predict future returns.',
    ],
  };
}
