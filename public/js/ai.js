// NEXORA AI — AI Analysis hub (bottom navigation destination).
// Composes existing APIs: market signal, stock indicator snapshot and the liquidity scan.
import { api, state, esc, num, inr, pct, dirOf, tiltBadge, signed, icon, shortDateY, isNum, showError } from './core.js';
import { logoDot, refreshPill } from './home.js';

export async function renderAiAnalysis(container, _params, opts = {}) {
  const head = `<div class="hm-top">
      <div><p class="hm-kicker">${icon('signals')} NEXORA AI</p><h1 class="hm-title">AI Analysis</h1>
      <p class="hm-sub">Market insights, stock analysis, technical indicators, signals, backtesting and portfolio analytics — all calculated from official NSE MCP data.</p></div>
      <div class="hm-top-pills"><a class="btn btn-primary btn-sm" href="#/assistant">${icon('assistant')} Ask NEXORA AI</a></div>
    </div>`;
  container.innerHTML = `<div class="hm">${head}<div class="hm-grid-2 mt-16"><div class="skeleton sk-chart"></div><div class="skeleton sk-chart"></div></div></div>`;

  let d;
  let scan = null;
  let stock = null;
  try {
    [d, scan, stock] = await Promise.all([
      api(`/api/dashboard${opts.force ? '?refresh=1' : ''}`),
      api(`/api/signals${opts.force ? '?refresh=1' : ''}`).catch(() => null),
      api('/api/stock/RELIANCE').catch(() => null),
    ]);
    state.dashboard = d;
    if (scan) state.scan = scan;
    refreshPill(d);
  } catch (error) {
    container.innerHTML = `<div class="hm">${head}<div id="aiErr" class="mt-16"></div></div>`;
    showError(container.querySelector('#aiErr'), error, () => renderAiAnalysis(container, _params, { force: true }));
    return;
  }

  const sig = d.marketSignal || {};
  const ind = stock?.indicators || {};
  const scanRows = scan?.rows || [];
  const counts = { Bullish: 0, Bearish: 0, Neutral: 0 };
  for (const r of scanRows) counts[r.tilt] = (counts[r.tilt] || 0) + 1;

  const pick = (tilt) => scanRows
    .filter((r) => r.tilt === tilt)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 5)
    .map((r) => `<a class="hm-row" href="#/analyzer/${encodeURIComponent(r.symbol)}">${logoDot(r.symbol)}<span class="hm-row-id"><strong>${esc(r.symbol)}</strong><small>${esc(r.name && r.name !== r.symbol ? r.name : '')}${isNum(r.rsi14) ? ` · RSI ${num(r.rsi14)}` : ''}</small></span><span class="hm-row-right"><span class="hm-price sm">${inr(r.price)}</span><span class="hm-chg ${dirOf(r.changePct)}">${pct(r.changePct)}</span></span></a>`).join('')
    || '<p class="small muted">No names in this group on the latest scan.</p>';

  const rsiText = !isNum(ind.rsi14) ? 'Not enough data' : ind.rsi14 > 70 ? 'Overbought' : ind.rsi14 < 30 ? 'Oversold' : ind.rsi14 >= 55 ? 'Positive momentum' : ind.rsi14 <= 45 ? 'Weak momentum' : 'Neutral';

  container.innerHTML = `<div class="hm">
    ${head}
    ${d.stale ? `<div class="note-box warn mb-12"><span>⚠</span><span>${esc(d.warning || 'Showing cached data because NSE did not answer the refresh.')}</span></div>` : ''}

    <section class="hm-grid-2 mt-16">
      <article class="hm-card">
        <div class="hm-card-head">
          <div><h3>AI Market Insights</h3><p>Weighted rule-based market signal · ${esc(d.sessionLabel)} · source: NSE MCP</p></div>
          ${tiltBadge(sig.tilt)}
        </div>
        <div class="hm-signal-row">
          <div class="hm-signal-score"><strong>${signed(sig.score)}</strong><small>/100 weighted score</small></div>
          <div class="hm-signal-copy"><p>${esc(sig.aiSummary || sig.summary || '')}</p><small class="muted">${sig.counts?.bullish || 0} bullish · ${sig.counts?.bearish || 0} bearish · ${sig.counts?.neutral || 0} neutral checks</small></div>
        </div>
        <div class="signal-list mt-12">${(sig.checks || []).map((c) => `<div class="signal-row"><span class="s-dot ${esc(c.direction)}"></span><div><strong>${esc(c.label)}</strong><p>${esc(c.detail)}</p></div><span class="signal-weight">w ${c.weight}</span></div>`).join('')}</div>
        <p class="hm-fine">Signals are descriptive checks on latest available NSE data. They can be wrong and are not predictions.</p>
      </article>

      <article class="hm-card">
        <div class="hm-card-head">
          <div><h3>Technical Indicators · ${esc(stock?.symbol || 'RELIANCE')}</h3><p>${stock ? `${esc(stock.name)} · ${inr(stock.quote?.price)} (${pct(stock.quote?.changePct)}) · ${esc(stock.asOfLabel || '')}` : 'Stock snapshot unavailable'}</p></div>
          ${stock ? tiltBadge(stock.tilt) : ''}
        </div>
        ${stock ? `<div class="hm-ind-grid hm-ind-grid-4">
          <div class="hm-ind"><span>RSI (14)</span><strong>${num(ind.rsi14)}</strong><small>${esc(rsiText)}</small></div>
          <div class="hm-ind"><span>MACD (12,26,9)</span><strong>${isNum(ind.macd?.line) ? num(ind.macd.line, 3) : '—'}</strong><small>Signal ${num(ind.macd?.signal, 3)} · ${esc(ind.macd?.trend || '—')}</small></div>
          <div class="hm-ind"><span>EMA 9 / 21</span><strong>${num(ind.ema?.ema9)} / ${num(ind.ema?.ema21)}</strong><small>${ind.ema?.trend ? `Trend: ${esc(ind.ema.trend)}` : 'Not enough data'}</small></div>
          <div class="hm-ind"><span>VWAP (latest)</span><strong>${inr(ind.vwap)}</strong><small>Traded value ÷ volume</small></div>
          <div class="hm-ind"><span>ATR (14)</span><strong>${inr(ind.atr14)}</strong><small>${isNum(ind.atrPct) ? `${num(ind.atrPct)}% of price` : '—'}</small></div>
          <div class="hm-ind"><span>Bollinger upper</span><strong>${inr(ind.bollinger?.upper)}</strong><small>20D, 2σ</small></div>
          <div class="hm-ind"><span>SMA 50</span><strong>${inr(ind.sma?.sma50)}</strong><small>Price ${stock.quote?.price >= ind.sma?.sma50 ? 'above' : 'below'}</small></div>
          <div class="hm-ind"><span>Signal score</span><strong>${signed(stock.score)}/100</strong><small>${esc(stock.tilt)} · 8 weighted checks</small></div>
        </div>
        <div class="hm-ind-links">
          <a class="hm-link" href="#/analyzer/${encodeURIComponent(stock.symbol)}">Open full analysis, chart &amp; indicators ${icon('arrow')}</a>
          <a class="hm-link" href="#/assistant?q=${encodeURIComponent(`Explain RSI and MACD for ${stock.symbol}.`)}">Ask NEXORA AI ${icon('arrow')}</a>
        </div>` : '<p class="small muted">The stock snapshot could not be loaded from NSE right now. Open the Stock Analyzer to try again.</p>'}
        <p class="hm-fine">Indicators use daily NSE data. Values need enough history; any indicator that cannot be computed shows “—”, never a guess. VWAP is for the latest session.</p>
      </article>
    </section>

    <section class="hm-card mt-16">
      <div class="hm-card-head">
        <div><h3>Buy / Sell Signal Analysis</h3><p>Quick 7-check tilt across ${scan ? `${scan.symbolsScanned} liquid NSE stocks` : 'the liquid universe'} · latest close ${esc(shortDateY(scan?.rows?.[0]?.priceDate || d.sessionDate))}</p></div>
        <a class="hm-link" href="#/signals">Open AI Signals ${icon('arrow')}</a>
      </div>
      ${scan ? `<div class="hm-mix-row">
          <span class="hm-mix bullish">Bullish ${counts.Bullish}</span>
          <span class="hm-mix bearish">Bearish ${counts.Bearish}</span>
          <span class="hm-mix neutral">Neutral ${counts.Neutral}</span>
          <a class="hm-chip" href="#/screener">Filter in Screener →</a>
        </div>
        <div class="hm-grid-2 mt-12">
          <div><h4 class="hm-subhead">Top bullish names</h4><div class="hm-list">${pick('Bullish')}</div></div>
          <div><h4 class="hm-subhead">Top bearish names</h4><div class="hm-list">${pick('Bearish')}</div></div>
        </div>` : '<p class="small muted">The signal scan is not available right now. Open AI Signals to retry.</p>'}
      <p class="hm-fine">${esc(scan?.method || 'Scores are descriptive checks, not buy or sell recommendations.')}</p>
    </section>

    <section class="hm-ai mt-16">
      <div class="hm-ai-head">
        <div><p class="hm-kicker">${icon('signals')} NEXORA AI toolkit</p><h2>Explore every AI feature</h2><p class="hm-sec-note">Each tool opens a full page with real NSE data, timestamps and explained calculations.</p></div>
      </div>
      <div class="hm-ai-grid">
        <a class="hm-ai-card hm-ai-link" href="#/assistant"><span class="hm-ai-ico">${icon('assistant')}</span><h3>NEXORA AI Assistant</h3><p class="hm-ai-text">Ask “Analyze RELIANCE”, “Compare TCS and INFY”, “Show NIFTY 50 bullish stocks” or “Find stocks with unusual volume”.</p><span class="hm-link">Open Assistant ${icon('arrow')}</span></a>
        <a class="hm-ai-card hm-ai-link" href="#/analyzer/RELIANCE"><span class="hm-ai-ico">${icon('analyzer')}</span><h3>AI Stock Analysis</h3><p class="hm-ai-text">Trend, technical analysis, bullish and bearish factors, risks, support and resistance, plus candlestick charts with overlays.</p><span class="hm-link">Open Stock Analyzer ${icon('arrow')}</span></a>
        <a class="hm-ai-card hm-ai-link" href="#/signals"><span class="hm-ai-ico">${icon('signals')}</span><h3>AI Signals</h3><p class="hm-ai-text">Bullish, bearish and neutral names with the exact checks behind each tilt, and unusual volume stocks.</p><span class="hm-link">Open AI Signals ${icon('arrow')}</span></a>
        <a class="hm-ai-card hm-ai-link" href="#/backtest"><span class="hm-ai-ico">${icon('backtest')}</span><h3>Strategy Backtesting</h3><p class="hm-ai-text">RSI, MACD, SMA and EMA crossover strategies on real NSE history with costs, slippage and no look-ahead bias.</p><span class="hm-link">Open Backtesting ${icon('arrow')}</span></a>
        <a class="hm-ai-card hm-ai-link" href="#/portfolio"><span class="hm-ai-ico">${icon('portfolio')}</span><h3>Portfolio Analytics</h3><p class="hm-ai-text">Virtual portfolio value, invested amount, realised and unrealised P/L, allocation and performance curve.</p><span class="hm-link">Open My Portfolio ${icon('arrow')}</span></a>
        <a class="hm-ai-card hm-ai-link" href="#/screener"><span class="hm-ai-ico">${icon('screener')}</span><h3>Stock Screener</h3><p class="hm-ai-text">Filter by RSI, volume, price, crossovers, breakouts and tilt. Sort results and export to CSV.</p><span class="hm-link">Open Screener ${icon('arrow')}</span></a>
        <a class="hm-ai-card hm-ai-link" href="#/compare"><span class="hm-ai-ico">${icon('compare')}</span><h3>Stock Comparison</h3><p class="hm-ai-text">Compare up to four stocks on returns, RSI, MACD, moving averages, volume and relative strength.</p><span class="hm-link">Open Comparison ${icon('arrow')}</span></a>
        <a class="hm-ai-card hm-ai-link" href="#/heatmap"><span class="hm-ai-ico">${icon('heatmap')}</span><h3>Market Heatmap</h3><p class="hm-ai-text">Sector and stock tiles coloured by move. Click any tile to open its full analysis.</p><span class="hm-link">Open Heatmap ${icon('arrow')}</span></a>
      </div>
    </section>

    <p class="hm-disclaimer">${esc(d.freshnessNote)} NSE timestamp: ${esc(d.nseTimestampLabel || d.sessionLabel)}. Source: cm-market + nse-bhavcopy (official NSE MCP). Educational information only — not investment advice.</p>
  </div>`;
}
