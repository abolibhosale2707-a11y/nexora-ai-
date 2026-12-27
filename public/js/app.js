// NEXORA AI — app shell: splash, theme, health, global search, router and the
// Overview, Stock Analyzer, Heatmap, News and Settings pages.
import {
  api, state, esc, num, inr, pct, compactNum, chg, dirOf, tiltBadge, signed, icon, shortDate, shortDateY,
  dateTimeLabel, toast, showError, getRecent, addRecent, SERIES_COLORS, lineChart, mountCandle, updateCandle,
  zoomCandle, resetCandle,
} from './core.js';
import {
  renderStocks, renderSearch, renderSignals, renderScreener, renderCompare, renderPortfolio,
  renderAlerts, renderBacktest, renderAssistant,
} from './pages.js';
import { renderHome } from './home.js';
import { renderWatchlist } from './watchlist.js';
import { renderAiAnalysis } from './ai.js';
import { initI18n, setLang, t, getLang } from './i18n.js';

const view = document.getElementById('view');
const ROUTE_TITLES = {
  overview: 'NSE Market Intelligence', stocks: 'All NSE Stocks', search: 'Smart Search', analyzer: 'Stock Analyzer',
  signals: 'AI Signals', screener: 'Stock Screener', heatmap: 'Market Heatmap', compare: 'Stock Comparison',
  portfolio: 'My Portfolio', watchlist: 'Watchlist', ai: 'AI Analysis', alerts: 'Price Alerts', backtest: 'Backtesting',
  news: 'Market News', assistant: 'NEXORA AI Assistant', settings: 'Settings',
};

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------
function applyTheme(theme) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = state.theme;
  localStorage.setItem('nexora-theme', state.theme);
  const btn = document.getElementById('themeBtn');
  if (btn) btn.innerHTML = icon(state.theme === 'dark' ? 'sun' : 'moon');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#070c18' : '#f1f5fb');
}

// ---------------------------------------------------------------------------
// Health + data freshness pills
// ---------------------------------------------------------------------------
async function refreshHealth() {
  const side = document.getElementById('sideStatus');
  const title = document.getElementById('sideStatusTitle');
  const text = document.getElementById('sideStatusText');
  try {
    const h = await api('/api/health');
    state.health = h;
    const tools = Object.values(h.servers).reduce((s, x) => s + (x.toolCount || 0), 0);
    if (h.ok) {
      side.className = 'side-status is-ok';
      title.textContent = 'NSE MCP connected';
      text.textContent = `${Object.keys(h.servers).length} servers · ${tools} tools`;
    } else {
      side.className = 'side-status is-bad';
      title.textContent = 'NSE MCP issue';
      text.textContent = 'One or more servers did not answer';
    }
    return h;
  } catch (error) {
    side.className = 'side-status is-bad';
    title.textContent = 'Backend unreachable';
    text.textContent = 'Could not reach the API';
    return null;
  }
}

function setFreshness(dashboard) {
  const pill = document.getElementById('freshPill');
  const text = document.getElementById('freshText');
  if (!pill || !text) return;
  if (!dashboard) {
    pill.className = 'fresh-pill is-warn';
    text.textContent = 'Data status unavailable';
    return;
  }
  pill.className = `fresh-pill ${dashboard.final ? 'is-final' : ''}`;
  text.textContent = `${dashboard.final ? 'Final close' : 'Delayed intraday'} · ${dashboard.sessionLabel}`;
  pill.title = `${dashboard.freshnessNote} Source: official NSE MCP servers.`;
}

// ---------------------------------------------------------------------------
// Global search (topbar)
// ---------------------------------------------------------------------------
const gs = {
  input: document.getElementById('globalSearch'),
  box: document.getElementById('globalResults'),
  wrap: document.getElementById('globalSearchWrap'),
  items: [],
  active: -1,
  timer: null,
};

function gsRenderSections(sections) {
  gs.items = [];
  let html = '';
  for (const sec of sections) {
    if (!sec.rows.length) continue;
    html += `<div class="gs-group">${esc(sec.label)}</div>`;
    for (const r of sec.rows) {
      const idx = gs.items.length;
      gs.items.push(r);
      const meta = r.price !== undefined && r.price !== null ? `${inr(r.price)}` : (r.price === null ? '' : (r.sector || ''));
      html += `<button type="button" class="gs-item" role="option" data-idx="${idx}">
        <span class="gs-sym">${esc(r.symbol)}</span>
        <span class="gs-name">${esc(r.name || r.symbol)}</span>
        <span class="gs-meta">${esc(r.sector || r.source || '')}${meta ? ` · ${esc(meta)}` : ''}</span>
      </button>`;
    }
  }
  gs.box.innerHTML = html || '<div class="gs-empty">No NSE symbols matched. Try a ticker like RELIANCE or TCS.</div>';
  gs.box.hidden = false;
  gs.input.setAttribute('aria-expanded', 'true');
  gs.active = -1;
  gs.box.querySelectorAll('.gs-item').forEach((el) => {
    el.addEventListener('click', () => gsChoose(gs.items[Number(el.dataset.idx)]));
  });
}
function gsChoose(item) {
  if (!item) return;
  addRecent(item);
  gsClose();
  gs.input.value = '';
  location.hash = `#/analyzer/${encodeURIComponent(item.symbol)}`;
}
function gsClose() {
  gs.box.hidden = true;
  gs.input.setAttribute('aria-expanded', 'false');
  gs.active = -1;
}
function gsShowDefault() {
  const recent = getRecent();
  gs.box.innerHTML = '';
  const sections = [];
  if (recent.length) sections.push({ label: 'Recent searches', rows: recent });
  sections.push({ label: 'Popular stocks', rows: [
    { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy' }, { symbol: 'TCS', name: 'Tata Consultancy Services', sector: 'Information Technology' },
    { symbol: 'HDFCBANK', name: 'HDFC Bank', sector: 'Financial Services' }, { symbol: 'INFY', name: 'Infosys', sector: 'Information Technology' },
    { symbol: 'ICICIBANK', name: 'ICICI Bank', sector: 'Financial Services' }, { symbol: 'SBIN', name: 'State Bank of India', sector: 'Financial Services' },
  ] });
  gsRenderSections(sections);
}
async function gsQuery(q) {
  try {
    const data = await api(`/api/search?q=${encodeURIComponent(q)}`);
    const rows = data.results || [];
    const bySource = new Map();
    for (const r of rows) {
      const key = r.source === 'NEXORA list' ? 'Popular matches' : r.source === 'NSE symbol search' ? 'NSE symbol search' : 'NSE equity list';
      if (!bySource.has(key)) bySource.set(key, []);
      bySource.get(key).push(r);
    }
    gsRenderSections([...bySource.entries()].map(([label, list]) => ({ label, rows: list })));
  } catch (error) {
    gs.box.innerHTML = `<div class="gs-empty">${esc(error.message)}</div>`;
    gs.box.hidden = false;
  }
}
function initSearch() {
  gs.input.addEventListener('focus', () => { if (!gs.input.value.trim()) gsShowDefault(); });
  gs.input.addEventListener('input', () => {
    clearTimeout(gs.timer);
    const q = gs.input.value.trim();
    if (!q) { gsShowDefault(); return; }
    gs.timer = setTimeout(() => gsQuery(q), 220);
  });
  gs.input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { gsClose(); gs.input.blur(); return; }
    if (gs.box.hidden) return;
    const total = gs.items.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!total) return;
      gs.active = e.key === 'ArrowDown' ? (gs.active + 1) % total : (gs.active - 1 + total) % total;
      gs.box.querySelectorAll('.gs-item').forEach((el, i) => el.classList.toggle('is-active', i === gs.active));
      gs.box.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const pick = gs.items[gs.active >= 0 ? gs.active : 0];
      if (pick) gsChoose(pick);
      else if (gs.input.value.trim().length >= 2) { addRecent({ symbol: gs.input.value.trim().toUpperCase() }); location.hash = `#/analyzer/${encodeURIComponent(gs.input.value.trim().toUpperCase())}`; gsClose(); }
    }
  });
  document.addEventListener('click', (e) => { if (!gs.wrap.contains(e.target)) gsClose(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
      e.preventDefault(); gs.input.focus(); gs.input.select();
    }
  });
}

// ---------------------------------------------------------------------------
// Sidebar / mobile nav
// ---------------------------------------------------------------------------
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  const open = () => { sidebar.classList.add('is-open'); overlay.classList.add('is-on'); };
  const close = () => { sidebar.classList.remove('is-open'); overlay.classList.remove('is-on'); };
  document.getElementById('menuBtn').addEventListener('click', open);
  overlay.addEventListener('click', close);
  document.getElementById('nav').addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
}

// ---------------------------------------------------------------------------
// Shared small renderers
// ---------------------------------------------------------------------------
function ring(score, label = 'SCORE') {
  const r = 38; const c = 2 * Math.PI * r;
  const s = Math.max(-100, Math.min(100, Number(score) || 0));
  const color = s > 0 ? 'var(--green)' : s < 0 ? 'var(--red)' : 'var(--muted)';
  const dash = (Math.abs(s) / 100) * c;
  return `<div class="score-ring"><svg viewBox="0 0 92 92"><circle cx="46" cy="46" r="${r}" fill="none" stroke="var(--panel-3)" stroke-width="7"/>
    <circle cx="46" cy="46" r="${r}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${(c - dash).toFixed(1)}"/></svg>
    <div class="center" style="color:${color}">${signed(s)}<small>${esc(label)}</small></div></div>`;
}

function signalRow(s) {
  return `<div class="signal-row"><span class="s-dot ${esc(s.direction)}"></span><div><strong>${esc(s.label)}</strong><p>${esc(s.detail)}</p></div><span class="signal-weight">${s.weight !== undefined ? `w ${s.weight}` : ''}</span></div>`;
}

function moverCol(title, rows, cls) {
  if (!rows?.length) return `<div class="mover-col"><h4>${esc(title)}</h4><p class="small muted">No data.</p></div>`;
  return `<div class="mover-col"><h4><span class="s-dot ${cls}" style="display:inline-block"></span>${esc(title)}</h4>
    ${rows.map((x) => `<a class="mover-row" href="#/analyzer/${encodeURIComponent(x.symbol)}">
      <span class="mr-left"><span class="mr-sym">${esc(x.symbol)}</span><span class="mr-name">${esc(x.name || x.series || '')}</span></span>
      <span class="mr-right"><span class="mr-price">${inr(x.price)}</span><br><span class="chg ${dirOf(x.changePct)}">${pct(x.changePct)}</span></span>
    </a>`).join('')}</div>`;
}

function heatTile(item, { lg = false, clickable = true } = {}) {
  const p = Number(item.changePct);
  const cls = !Number.isFinite(p) || Math.abs(p) < 0.005 ? 'is-flat' : p > 0 ? 'is-up' : 'is-down';
  const alpha = Number.isFinite(p) ? Math.min(0.58, 0.12 + (Math.abs(p) / 7) * 0.46) : 0.12;
  const inner = `<span class="ht-sym">${esc(item.title || item.symbol)}</span>
    <span class="ht-sub">${esc(item.sub || '')}</span>
    <span class="ht-chg">${pct(item.changePct)}</span>`;
  const style = `style="--a:${alpha.toFixed(2)}"`;
  if (clickable && item.symbol) return `<a class="heat-tile ${lg ? 'lg' : ''} ${cls}" ${style} href="#/analyzer/${encodeURIComponent(item.symbol)}" title="${esc(item.symbol)} · click for analysis">${inner}</a>`;
  return `<div class="heat-tile ${lg ? 'lg' : ''} ${cls}" ${style}>${inner}</div>`;
}

// ===========================================================================
// STOCK ANALYZER
// ===========================================================================
async function renderAnalyzer(container, params, opts = {}) {
  const symbol = (params.symbol || 'RELIANCE').toUpperCase();
  document.title = `NEXORA AI | ${symbol} — Stock Analyzer`;
  container.innerHTML = `<div class="page-head"><div><div class="eyebrow">Stock analyzer</div><h1 class="page-title">${esc(symbol)}</h1><p class="page-sub">Loading quote, daily history, indicators, 52-week range, volatility, corporate actions and the rule-based AI analysis…</p></div></div>
    <div class="surface"><div class="skeleton sk-line" style="width:40%"></div><div class="skeleton sk-lg"></div><div class="chart-skeleton skeleton mt-12"></div></div><div class="grid cols-2 mt-16"><div class="skeleton sk-chart"></div><div class="skeleton sk-chart"></div></div>`;
  let s;
  try {
    s = await api(`/api/stock/${encodeURIComponent(symbol)}${opts.force ? '?refresh=1' : ''}`);
    s.stale = s.stale;
    addRecent({ symbol: s.symbol, name: s.name, sector: s.sector });
  } catch (error) {
    container.innerHTML = `<div class="page-head"><div><div class="eyebrow">Stock analyzer</div><h1 class="page-title">${esc(symbol)}</h1></div></div><div id="stError"></div>`;
    showError(container.querySelector('#stError'), error, () => renderAnalyzer(container, params, { force: true }));
    return;
  }
  const A = s.analysis || {};
  const ind = s.indicators || {};
  const q = s.quote || {};
  const perf = s.performance || {};
  const initials = s.symbol.replace(/[^A-Z0-9]/g, '').slice(0, 3);

  container.innerHTML = `
    <div class="page-head">
      <div>
        <div class="eyebrow">${icon('analyzer')} Stock analyzer · NSE</div>
        <h1 class="page-title">${esc(s.name)} <span class="muted mono" style="font-size:16px">${esc(s.symbol)}</span></h1>
        <p class="page-sub">${esc(s.sector ? `${s.sector}${s.industry ? ` · ${s.industry}` : ''}` : 'Sector and industry are not published by the NSE MCP servers for this symbol')} · Series ${esc(s.series || 'EQ')} · Latest data: <strong>${esc(s.asOfLabel)}</strong></p>
      </div>
      <div class="page-actions">
        <a class="btn btn-ghost btn-sm" href="#/compare?symbols=${encodeURIComponent(s.symbol)},TCS,INFY">${icon('compare')} Compare</a>
        <a class="btn btn-ghost btn-sm" href="#/alerts?symbol=${encodeURIComponent(s.symbol)}">${icon('alerts')} Set alert</a>
        <a class="btn btn-primary btn-sm" href="#/assistant?q=${encodeURIComponent(`Analyze ${s.symbol}.`)}">${icon('signals')} Ask NEXORA</a>
      </div>
    </div>
    ${s.stale ? `<div class="note-box warn mb-12"><span>⚠</span><span>${esc(s.warning || 'Showing cached data.')}</span></div>` : ''}

    <section class="surface">
      <div class="stock-head">
        <div class="stock-title">
          <div class="stock-logo">${esc(initials)}</div>
          <div>
            <h1>${esc(s.name)}</h1>
            <div class="row"><span class="sym">${esc(s.symbol)}</span> ${tiltBadge(s.tilt)} <span class="badge badge-neutral">Quick score ${signed(s.score)}/100</span> <span class="badge badge-neutral">${esc(s.strength || '')} tilt</span></div>
          </div>
        </div>
        <div class="stock-price">
          <div class="p">${inr(q.price)}</div>
          <div class="c ${dirOf(q.changePct)}">${q.change > 0 ? '+' : ''}${num(q.change)} (${pct(q.changePct)})</div>
          <div class="small muted">${esc(s.asOfLabel)} · NSE MCP</div>
        </div>
      </div>
      <div class="stat-strip mt-16">
        ${[
          ['Prev close', inr(q.prevClose)], ['Open', inr(q.open)], ['High', inr(q.high)], ['Low', inr(q.low)],
          ['Volume', compactNum(q.volume)], ['Avg vol (20D)', compactNum(s.volume?.avg20)], ['Vol vs avg', s.volume?.ratio !== null && s.volume?.ratio !== undefined ? `${num(s.volume.ratio)}×` : '—'],
          ['52W high', inr(s.range?.high)], ['52W low', inr(s.range?.low)], ['52W position', s.range?.positionPct !== null && s.range?.positionPct !== undefined ? `${num(s.range.positionPct)}%` : '—'],
          ['VWAP (latest)', inr(ind.vwap)], ['ATR (14)', ind.atr14 !== null && ind.atr14 !== undefined ? `${inr(ind.atr14)} (${num(ind.atrPct)}%)` : '—'],
          ['Volatility (30D)', s.volatility?.annualizedPct !== null && s.volatility?.annualizedPct !== undefined ? `${num(s.volatility.annualizedPct)}% ann.` : '—'],
          ['Market cap', 'Not provided', s.marketCapNote],
        ].map(([l, v, sub]) => `<div class="stat-box"><div class="sb-l">${esc(l)}</div><div class="sb-v">${esc(v)}</div>${sub ? `<div class="sb-s">${esc(sub)}</div>` : ''}</div>`).join('')}
      </div>
    </section>

    <section class="surface mt-16">
      <div class="surface-head">
        <div><span class="kicker">Price action</span><h2>Candlestick chart &amp; indicators</h2><span class="card-note" id="tfNote">Daily candles from NSE bhavcopy history. Scroll or use +/− to zoom. Hover for values.</span></div>
        <div class="chart-controls">
          <div class="tabs" id="tfTabs">
            <button type="button" class="tab is-active" data-tf="daily">Daily</button>
            <button type="button" class="tab" data-tf="weekly">Weekly</button>
            <button type="button" class="tab" data-tf="monthly">Monthly</button>
          </div>
          <select id="ovSelect" class="field" style="height:32px;border-radius:9px;border:1px solid var(--line);background:var(--panel-2);font-weight:600;font-size:12px" aria-label="Overlay">
            <option value="sma">Overlay: SMA 20 / 50</option>
            <option value="ema">Overlay: EMA 9 / 21</option>
            <option value="bb">Overlay: Bollinger Bands</option>
            <option value="none">Overlay: none</option>
          </select>
          <select id="panelSelect" style="height:32px;border-radius:9px;border:1px solid var(--line);background:var(--panel-2);font-weight:600;font-size:12px" aria-label="Indicator panel">
            <option value="rsi">Panel: RSI (14)</option>
            <option value="macd">Panel: MACD</option>
            <option value="none">Panel: none</option>
          </select>
          <button class="icon-btn" id="zoomIn" type="button" title="Zoom in" style="width:32px;height:32px">+</button>
          <button class="icon-btn" id="zoomOut" type="button" title="Zoom out" style="width:32px;height:32px">−</button>
          <button class="btn btn-ghost btn-sm" id="zoomReset" type="button">Reset</button>
        </div>
      </div>
      <div id="candleChart"></div>
      <div class="chart-legend" id="candleLegend"></div>
      <div class="note-box mt-12"><span>ℹ</span><span><b>Timeframes:</b> daily, weekly and monthly only. The official NSE MCP servers do not provide intraday candles (5m, 15m, 30m, 1h), so those timeframes are not shown. Weekly and monthly candles are built from real daily NSE closes and volumes over 12 months.</span></div>
    </section>

    <section class="grid cols-2-1 mt-16">
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">NEXORA AI</span><h2>AI stock analysis engine</h2></div><span class="badge badge-blue">Rule-based · explains why</span></div>
        <div class="ai-banner"><span class="ai-ico">${icon('signals')}</span><div><strong>${esc(A.headline || s.summary || '')}</strong><p>${esc(A.summary || '')}</p></div></div>
        <div class="analysis-grid mt-12">
          <div class="analysis-block"><h4>Overall trend</h4><p>${esc(A.overallTrend || '—')}</p></div>
          <div class="analysis-block"><h4>Technical analysis</h4><p>${esc(A.technical || '—')}</p></div>
          <div class="analysis-block bull"><h4>Bullish factors</h4>${A.bullish?.length ? `<ul>${A.bullish.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p>No bullish checks fired on the latest data.</p>'}</div>
          <div class="analysis-block bear"><h4>Bearish factors</h4>${A.bearish?.length ? `<ul>${A.bearish.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p>No bearish checks fired on the latest data.</p>'}</div>
          <div class="analysis-block risk"><h4>Risk assessment</h4><ul>${(A.risks || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
          <div class="analysis-block"><h4>Support &amp; resistance</h4><p>${esc(A.supportResistance || '—')}</p></div>
        </div>
        <p class="small muted mt-12">${esc(A.disclaimer || 'Educational, rule-based analysis. Not investment advice and not a prediction.')}</p>
      </article>
      <div class="stack">
        <article class="surface">
          <div class="surface-head"><div><span class="kicker">Score</span><h2>Signal engine</h2></div><span class="badge badge-neutral">${s.counts?.bullish || 0} bull · ${s.counts?.bearish || 0} bear · ${s.counts?.neutral || 0} neutral</span></div>
          <div class="signal-big" style="margin-bottom:12px">${ring(s.score)}<div><div style="font-size:17px;font-weight:800">${esc(s.tilt)} tilt</div><div class="small muted">Weighted checks from latest daily data. Each check shows why.</div></div></div>
          <div class="signal-list">${(s.signals || []).map(signalRow).join('')}</div>
        </article>
        <article class="surface">
          <div class="surface-head"><div><span class="kicker">Indicators</span><h2>Technical indicator panel</h2></div><span class="card-note">Daily data</span></div>
          <div class="ind-grid">
            ${[
              ['RSI (14)', num(ind.rsi14), ind.rsi14 > 70 ? 'Overbought' : ind.rsi14 < 30 ? 'Oversold' : ind.rsi14 >= 55 ? 'Positive momentum' : ind.rsi14 <= 45 ? 'Weak momentum' : 'Neutral'],
              ['MACD (12,26,9)', ind.macd?.line !== null && ind.macd?.line !== undefined ? `${num(ind.macd.line, 3)}` : '—', `Signal ${num(ind.macd?.signal, 3)} · ${ind.macd?.trend || '—'}`],
              ['SMA 20', inr(ind.sma?.sma20), s.quote.price >= ind.sma?.sma20 ? 'Price above' : 'Price below'],
              ['SMA 50', inr(ind.sma?.sma50), s.quote.price >= ind.sma?.sma50 ? 'Price above' : 'Price below'],
              ['SMA 100', inr(ind.sma?.sma100), 'From NSE moving_average'],
              ['SMA 200', inr(ind.sma?.sma200), 'From NSE moving_average'],
              ['EMA 9', inr(ind.ema?.ema9), ind.ema?.trend ? `vs EMA 21: ${ind.ema.trend}` : '—'],
              ['EMA 21', inr(ind.ema?.ema21), 'Short-term momentum'],
              ['EMA 50', inr(ind.ema?.ema50), 'Medium-term momentum'],
              ['Bollinger upper', inr(ind.bollinger?.upper), '20D, 2σ'],
              ['Bollinger lower', inr(ind.bollinger?.lower), `Price at ${num(ind.bollinger?.percentB)}% of band`],
              ['ATR (14)', inr(ind.atr14), `${num(ind.atrPct)}% of price`],
              ['VWAP (latest)', inr(ind.vwap), 'Traded value ÷ volume'],
              ['Volume ratio', s.volume?.ratio !== null && s.volume?.ratio !== undefined ? `${num(s.volume.ratio)}×` : '—', `vs 20-day average ${compactNum(s.volume?.avg20)}`],
              ['Annualised volatility', s.volatility?.annualizedPct !== null && s.volatility?.annualizedPct !== undefined ? `${num(s.volatility.annualizedPct)}%` : '—', s.volatility?.interpretation || '30-day, NSE volatility tool'],
              ['Beta vs Nifty 50', num(s.relative?.beta), `3M correlation ${num(s.relative?.correlation)}`],
            ].map(([l, v, sub]) => `<div class="ind-card"><div class="l">${esc(l)}</div><div class="v">${esc(v)}</div><div class="s">${esc(sub || '')}</div></div>`).join('')}
          </div>
          <p class="small muted mt-12">${esc(ind.vwapNote || '')} Indicators need enough history; any indicator that cannot be computed is shown as "—" and never guessed.</p>
        </article>
      </div>
    </section>

    <section class="grid cols-2 mt-16">
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Historical performance</span><h2>Returns &amp; relative strength</h2></div><span class="card-note">${esc(s.historyWindow?.from ? `${s.historyWindow.from} → ${s.historyWindow.to}` : '')}</span></div>
        <div class="table-scroll">
          <table class="data">
            <thead><tr><th>Period</th><th class="right">${esc(s.symbol)} return</th><th class="right">3M vs Nifty 50</th></tr></thead>
            <tbody>
              ${['1W', '1M', '3M', '6M', '1Y'].map((k) => `<tr><td>${k === '1W' ? '1 week' : k === '1M' ? '1 month' : k === '3M' ? '3 months' : k === '6M' ? '6 months' : '1 year'}</td><td class="right chg ${dirOf(perf[k]?.returnPct)}">${pct(perf[k]?.returnPct)}</td><td class="right mono">${k === '3M' && s.relative ? `${pct(s.relative.outperformancePctPoints)} pp` : '—'}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div class="stat-strip mt-12">
          <div class="stat-box"><div class="sb-l">3M stock return</div><div class="sb-v">${pct(s.relative?.stockReturnPct ?? perf['3M']?.returnPct)}</div><div class="sb-s">Price return</div></div>
          <div class="stat-box"><div class="sb-l">3M Nifty 50</div><div class="sb-v">${pct(s.relative?.indexReturnPct)}</div><div class="sb-s">Benchmark</div></div>
          <div class="stat-box"><div class="sb-l">Relative strength</div><div class="sb-v ${dirOf(s.relative?.outperformancePctPoints)}">${isFinite(s.relative?.outperformancePctPoints) ? `${s.relative.outperformancePctPoints > 0 ? '+' : ''}${num(s.relative.outperformancePctPoints)} pp` : '—'}</div><div class="sb-s">3-month outperformance</div></div>
        </div>
        <p class="small muted mt-12">${s.relative?.baseDate ? `Relative strength base date: ${esc(s.relative.baseDate)}. ` : ''}NSE history is not adjusted for splits or bonuses. Check corporate actions before reading long-term returns.</p>
      </article>
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Events &amp; notes</span><h2>Corporate actions (12 months)</h2></div><span class="card-note">NSE corporate actions</span></div>
        ${s.corporateActions?.length ? `<div class="table-scroll"><table class="data"><thead><tr><th>Ex-date</th><th>Type</th><th class="wrap">Purpose</th></tr></thead><tbody>${s.corporateActions.map((a) => `<tr><td class="mono">${esc(a.exDate)}</td><td><span class="badge badge-neutral">${esc(a.actionType)}</span></td><td class="wrap">${esc(a.purpose)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><div class="e-ico">' + icon('news') + '</div><h3>No corporate actions in the last 12 months</h3><p>Dividends, splits and bonuses with an ex-date in the last year would appear here. NSE returned none for this symbol.</p></div>'}
        <div class="note-box mt-12"><span>ℹ</span><span><b>Data source:</b> ${esc(s.source)}. Tools used: ${esc((s.toolsUsed || []).join(', '))}. Market capitalisation, P/E and dividend yield per stock are not available from the NSE MCP servers and are shown as “Not provided”.</span></div>
      </article>
    </section>`;

  // ----- candle chart controller -----
  const chartEl = container.querySelector('#candleChart');
  const legendEl = container.querySelector('#candleLegend');
  const tfNote = container.querySelector('#tfNote');
  const ovSelect = container.querySelector('#ovSelect');
  const panelSelect = container.querySelector('#panelSelect');
  const tfState = { tf: 'daily', rows: s.history, indicators: s.chartSeries || {}, overlay: 'sma', panel: 'rsi' };
  const legendFor = () => {
    const parts = [['#22c55e', 'Up candle'], ['#f4526d', 'Down candle']];
    if (tfState.tf === 'daily') {
      if (tfState.overlay === 'sma') parts.push(['#4f8cff', 'SMA 20'], ['#f5b84d', 'SMA 50']);
      if (tfState.overlay === 'ema') parts.push(['#22d3ee', 'EMA 9'], ['#a78bfa', 'EMA 21']);
      if (tfState.overlay === 'bb') parts.push(['#22d3ee', 'Bollinger (20, 2σ)']);
    }
    legendEl.innerHTML = parts.map(([c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
  };
  const paint = (reset = false) => {
    const cfg = {
      rows: tfState.rows, indicators: tfState.indicators, overlay: tfState.tf === 'daily' ? tfState.overlay : 'none',
      panel: tfState.tf === 'daily' ? tfState.panel : 'none', height: 470,
    };
    if (reset) { cfg.start = null; cfg.end = null; }
    if (!chartEl.__candle || reset || chartEl.__candle.rows !== tfState.rows) mountCandle(chartEl, cfg);
    else updateCandle(chartEl, cfg);
    legendFor();
  };
  paint(true);
  ovSelect.addEventListener('change', () => { tfState.overlay = ovSelect.value; paint(); });
  panelSelect.addEventListener('change', () => { tfState.panel = panelSelect.value; paint(); });
  container.querySelector('#zoomIn').addEventListener('click', () => zoomCandle(chartEl, 0.8));
  container.querySelector('#zoomOut').addEventListener('click', () => zoomCandle(chartEl, 1.25));
  container.querySelector('#zoomReset').addEventListener('click', () => resetCandle(chartEl, tfState.tf === 'daily' ? 62 : tfState.tf === 'weekly' ? 52 : 12));

  container.querySelectorAll('#tfTabs .tab').forEach((btn) => btn.addEventListener('click', async () => {
    const tf = btn.dataset.tf;
    if (tf === tfState.tf) return;
    container.querySelectorAll('#tfTabs .tab').forEach((x) => x.classList.toggle('is-active', x === btn));
    if (tf === 'daily') {
      tfState.tf = 'daily'; tfState.rows = s.history; tfState.indicators = s.chartSeries || {};
      ovSelect.disabled = false; panelSelect.disabled = false;
      tfNote.textContent = 'Daily candles from NSE bhavcopy history. Scroll or use +/− to zoom. Hover for values.';
      paint(true);
      return;
    }
    tfNote.textContent = `Loading ${tf} candles from the last 12 months of NSE daily data…`;
    chartEl.innerHTML = '<div class="skeleton chart-skeleton"></div>';
    try {
      const data = await api(`/api/stock/${encodeURIComponent(s.symbol)}/candles?timeframe=${tf}`);
      tfState.tf = tf; tfState.rows = data.rows; tfState.indicators = {};
      tfState.overlay = 'none'; tfState.panel = 'none'; ovSelect.value = 'none'; panelSelect.value = 'none';
      ovSelect.disabled = true; panelSelect.disabled = true;
      tfNote.textContent = `${tf === 'weekly' ? 'Weekly' : 'Monthly'} candles built from ${data.historyWindow?.tradingDays || 0} daily NSE closes (${data.historyWindow?.from || '—'} → ${data.historyWindow?.to || '—'}). Overlays and RSI/MACD panels use daily data only.`;
      paint(true);
    } catch (error) {
      tfNote.textContent = 'Could not load this timeframe.';
      chartEl.innerHTML = '';
      showError(chartEl, error, () => btn.click());
    }
  }));
}

// ===========================================================================
// MARKET HEATMAP
// ===========================================================================
async function renderHeatmap(container, _params, opts = {}) {
  container.innerHTML = `<div class="page-head"><div><div class="eyebrow">Market heatmap</div><h1 class="page-title">Market heatmap</h1><p class="page-sub">Loading sectors, Nifty movers, watchlist and the liquid-universe scan…</p></div></div><div class="skeleton sk-chart"></div>`;
  let d;
  try {
    d = await api(`/api/dashboard${opts.force ? '?refresh=1' : ''}`);
    state.dashboard = d; setFreshness(d);
  } catch (error) { showError(container, error, () => renderHeatmap(container, _params, { force: true })); return; }
  const scanPromise = api('/api/signals').then((x) => x).catch(() => null);

  const stocksMap = new Map();
  const addStock = (x) => {
    const sym = x.symbol; if (!sym) return;
    const prev = stocksMap.get(sym);
    const chgPct = x.changePct ?? x.pct_change ?? x.percChange ?? null;
    if (!prev || (prev.changePct === null && chgPct !== null)) {
      stocksMap.set(sym, { symbol: sym, name: x.name || prev?.name || '', price: x.price ?? x.close ?? x.ltp ?? prev?.price ?? null, changePct: chgPct, turnoverCr: x.tradedValueCr ?? prev?.turnoverCr ?? null });
    }
  };
  (d.niftyMovers?.gainers || []).forEach(addStock);
  (d.niftyMovers?.losers || []).forEach(addStock);
  (d.watchlist || []).forEach(addStock);
  (d.mostActive || []).forEach(addStock);
  const stockTiles = [...stocksMap.values()].sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0));

  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('heatmap')} Market heatmap</div><h1 class="page-title">Market heatmap</h1><p class="page-sub">Green = positive move, red = negative move, grey = unchanged. Size of the colour shows the size of the move. Click any stock tile to open its full analysis. Latest session: <strong>${esc(d.sessionLabel)}</strong>.</p></div>
      <div class="page-actions"><span class="badge badge-blue">${d.final ? 'Final close' : 'Delayed intraday'}</span></div>
    </div>
    <section class="surface">
      <div class="surface-head"><div><span class="kicker">Breadth</span><h2>Market breadth</h2></div><div class="heat-legend"><span>−5%</span><i style="background:rgba(244,82,109,.55)"></i><i style="background:rgba(244,82,109,.25)"></i><i style="background:var(--panel-3)"></i><i style="background:rgba(34,197,94,.25)"></i><i style="background:rgba(34,197,94,.55)"></i><span>+5%</span></div></div>
      <div class="breadth-bar"><span class="adv" style="width:${d.breadth.totalStocks ? (d.breadth.advances / d.breadth.totalStocks) * 100 : 0}%"></span><span class="unch" style="width:${d.breadth.totalStocks ? (d.breadth.unchanged / d.breadth.totalStocks) * 100 : 0}%"></span><span class="dec" style="width:${d.breadth.totalStocks ? (d.breadth.declines / d.breadth.totalStocks) * 100 : 0}%"></span></div>
      <div class="breadth-legend"><span>Advances <b class="up">${num(d.breadth.advances, 0)}</b></span><span>A/D ratio <b>${num(d.breadth.ad_ratio)}</b></span><span>Declines <b class="down">${num(d.breadth.declines, 0)}</b></span></div>
    </section>
    <section class="surface mt-16">
      <div class="surface-head">
        <div><span class="kicker">Heatmap views</span><h2 id="hmTitle">Sectors</h2><p class="card-note" id="hmNote"></p></div>
        <div class="tabs" id="hmTabs">
          <button type="button" class="tab is-active" data-tab="sectors">Sectors</button>
          <button type="button" class="tab" data-tab="movers">Nifty movers &amp; watchlist</button>
          <button type="button" class="tab" data-tab="scan">Liquid universe</button>
        </div>
      </div>
      <div id="hmBody"></div>
    </section>`;

  const body = container.querySelector('#hmBody');
  const title = container.querySelector('#hmTitle');
  const note = container.querySelector('#hmNote');
  let scanData = null;
  const draw = (tab) => {
    if (tab === 'sectors') {
      title.textContent = 'Sector performance';
      note.textContent = `${d.sectors.gainers} of ${d.sectors.total} sector indices rose on ${d.sessionLabel}. Source: NSE cm-market live sectoral indices.`;
      body.innerHTML = `<div class="tile-grid heatmap-lg">${d.sectors.all.map((s) => heatTile({ title: s.name, sub: num(s.last), changePct: s.changePct }, { lg: true, clickable: false })).join('')}</div>`;
    } else if (tab === 'movers') {
      title.textContent = 'Nifty 50 movers, watchlist & most active';
      note.textContent = `${stockTiles.length} stocks from the Nifty 50 movers feed, watchlist and most-active list. Click a tile for analysis.`;
      body.innerHTML = stockTiles.length ? `<div class="tile-grid heatmap-lg">${stockTiles.map((x) => heatTile({ title: x.symbol, sub: `${inr(x.price)}${x.name ? ` · ${x.name}` : ''}`, changePct: x.changePct, symbol: x.symbol }, { lg: true })).join('')}</div>` : '<div class="empty">No mover data available.</div>';
    } else {
      title.textContent = 'Liquid universe heatmap';
      if (!scanData) {
        body.innerHTML = '<div class="skeleton sk-chart"></div>';
        scanPromise.then((s) => {
          scanData = s;
          if (s) state.scan = s;
          if (container.querySelector('#hmTabs .tab.is-active')?.dataset.tab === 'scan') draw('scan');
        });
        note.textContent = 'Loading the NEXORA liquid-universe scan (watchlist, popular NSE heavyweights and today\'s Nifty movers)…';
        return;
      }
      note.textContent = `${scanData.symbolsScanned} liquid NSE stocks scanned with 3-month daily data. Latest close ${esc(shortDateY(scanData.rows[0]?.priceDate || ''))}. Not every listed company is included.`;
      body.innerHTML = `<div class="tile-grid heatmap-lg">${scanData.rows.slice().sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0)).map((r) => heatTile({ title: r.symbol, sub: `${inr(r.price)} · ${r.tilt}`, changePct: r.changePct, symbol: r.symbol }, { lg: true })).join('')}</div>`;
    }
  };
  draw('sectors');
  container.querySelectorAll('#hmTabs .tab').forEach((btn) => btn.addEventListener('click', () => {
    container.querySelectorAll('#hmTabs .tab').forEach((x) => x.classList.toggle('is-active', x === btn));
    draw(btn.dataset.tab);
  }));
}

// ===========================================================================
// MARKET NEWS & EVENTS
// ===========================================================================
async function renderNews(container, _params, opts = {}) {
  container.innerHTML = `<div class="page-head"><div><div class="eyebrow">Market news</div><h1 class="page-title">News &amp; events</h1><p class="page-sub">Loading NSE corporate actions and factual market events…</p></div></div><div class="skeleton sk-chart"></div>`;
  let n;
  try { n = await api(`/api/news${opts.force ? '?refresh=1' : ''}`); } catch (error) { showError(container, error, () => renderNews(container, _params, { force: true })); return; }
  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('news')} Market news &amp; events</div><h1 class="page-title">News &amp; events</h1><p class="page-sub">Corporate actions and market events from real NSE data. Latest session: <strong>${esc(n.sessionLabel)}</strong>.</p></div>
      <div class="page-actions"><input id="newsFilter" class="field" placeholder="Filter by symbol…" style="height:36px;border-radius:10px;border:1px solid var(--line);background:var(--panel);padding:0 12px;font-weight:600" aria-label="Filter news by symbol"></div>
    </div>
    <div class="note-box warn mb-12"><span>⚠</span><span><b>Honest limit:</b> ${esc(n.note)}</span></div>
    ${n.warnings?.length ? `<div class="note-box mb-12"><span>ℹ</span><span>Some symbols could not be loaded: ${esc(n.warnings.slice(0, 4).join(' · '))}</span></div>` : ''}
    <section class="grid cols-2">
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">NSE corporate actions</span><h2>Corporate actions calendar</h2></div><span class="card-note">Symbols: ${esc(n.symbolsScanned.slice(0, 8).join(', '))}${n.symbolsScanned.length > 8 ? '…' : ''}</span></div>
        <div class="news-body" style="font-size:12px;margin-bottom:6px"><span class="muted">Corporate events for the watchlist and top movers, ex-dates from 45 days back to 120 days ahead. Sentiment is not assigned because NSE MCP provides no news text.</span></div>
        <div id="caList">${n.corporateActions.length ? n.corporateActions.map((a) => `
          <div class="news-item" data-sym="${esc(a.symbol)}">
            <div class="news-date">${esc(a.exDate)}</div>
            <div class="news-body">
              <h4><a class="sym-link" href="#/analyzer/${encodeURIComponent(a.symbol)}">${esc(a.symbol)}</a> <span class="badge badge-blue">${esc(a.actionType)}</span></h4>
              <p>${esc(a.purpose)} · ${esc(a.name)}</p>
              <p class="mt-8"><span class="badge badge-neutral">Sentiment: not rated</span> · Source: ${esc(a.source)} · <a href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">Open NSE corporate actions page ${icon('external')}</a></p>
            </div>
          </div>`).join('') : '<div class="empty"><div class="e-ico">' + icon('news') + '</div><h3>No corporate actions found</h3><p>No dividends, splits, bonuses or other corporate actions were returned for these symbols in the selected window.</p></div>'}</div>
      </article>
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Market events</span><h2>What the data shows</h2></div><span class="card-note">Built from NSE data</span></div>
        <div id="evList">${n.events.map((e) => `
          <div class="news-item">
            <div class="news-date">${esc(e.type)}</div>
            <div class="news-body">
              <h4>${e.symbol ? `<a class="sym-link" href="#/analyzer/${encodeURIComponent(e.symbol)}">${esc(e.symbol)}</a> · ` : ''}${esc(e.title)}</h4>
              <p>${esc(e.at)} · ${esc(e.source)}${isFinite(e.changePct) ? ` · <span class="chg ${dirOf(e.changePct)}">${pct(e.changePct)}</span>` : ''}</p>
            </div>
          </div>`).join('')}</div>
      </article>
    </section>`;
  const input = container.querySelector('#newsFilter');
  input.addEventListener('input', () => {
    const q = input.value.trim().toUpperCase();
    container.querySelectorAll('#caList .news-item').forEach((el) => { el.style.display = !q || el.dataset.sym.includes(q) ? '' : 'none'; });
  });
}

// ===========================================================================
// SETTINGS
// ===========================================================================
async function renderSettings(container, _params, opts = {}) {
  container.innerHTML = `<div class="page-head"><div><div class="eyebrow">Settings</div><h1 class="page-title">Settings</h1><p class="page-sub">Loading configuration, data sources and system status…</p></div></div><div class="skeleton sk-chart"></div>`;
  let cfg;
  let h;
  try {
    [cfg, h] = await Promise.all([api('/api/settings'), api('/api/health')]);
    state.settings = cfg; state.health = h;
  } catch (error) { showError(container, error, () => renderSettings(container, _params, { force: true })); return; }

  container.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">${icon('settings')} Settings</div><h1 class="page-title">Settings</h1><p class="page-sub">Appearance, data sources, configuration and data-quality limits for NEXORA AI (v${esc(cfg.version)}).</p></div></div>
    <div class="grid cols-2">
      <div class="stack">
        <section class="surface">
          <div class="surface-head"><div><span class="kicker">Appearance</span><h2>Theme</h2></div><span class="card-note">Saved in this browser</span></div>
          <div class="row">
            <button type="button" class="btn ${state.theme === 'dark' ? 'btn-primary' : 'btn-outline'}" data-theme-set="dark">${icon('moon')} Dark theme</button>
            <button type="button" class="btn ${state.theme === 'light' ? 'btn-primary' : 'btn-outline'}" data-theme-set="light">${icon('sun')} Light theme</button>
          </div>
          <p class="small muted mt-12">Dark theme is the default. The switch also sits in the top bar.</p>
        </section>
        <section class="surface">
          <div class="surface-head"><div><span class="kicker">Connections</span><h2>Official NSE MCP servers</h2></div><span class="badge ${h.ok ? 'badge-bull' : 'badge-bear'}">${h.ok ? 'Connected' : 'Issue'}</span></div>
          ${Object.values(h.servers).map((sv) => `<div class="settings-row"><div><strong>${esc(sv.label)}</strong><div class="small muted mono" style="word-break:break-all">${esc(sv.url)}</div></div><div style="text-align:right"><span class="badge ${sv.ok ? 'badge-bull' : 'badge-bear'}">${sv.ok ? 'OK' : 'FAIL'}</span><div class="small muted">${sv.ok ? `${sv.toolCount} tools` : esc(sv.error || '')}</div></div></div>`).join('')}
          <div class="note-box mt-12"><span>ℹ</span><span>${esc(h.note)} Last checked: ${esc(dateTimeLabel(h.checkedAt))}.</span></div>
        </section>
        <section class="surface">
          <div class="surface-head"><div><span class="kicker">Services</span><h2>Assistant, universe &amp; alerts</h2></div></div>
          <div class="settings-list">
            <div class="settings-row"><span class="k">Assistant mode</span><span class="v">${esc(cfg.assistant.mode === 'ai' ? `AI mode · ${cfg.assistant.model}` : 'Guided mode (no LLM key set)')}</span></div>
            <div class="settings-row"><span class="k">Company universe</span><span class="v">${h.universe?.ready ? `${h.universe.count} NSE equity symbols · ${esc(dateTimeLabel(h.universe.updatedAt))}` : (h.universe?.building ? 'Building from NSE…' : 'Not loaded yet')}</span></div>
            <div class="settings-row"><span class="k">Signal scan</span><span class="v">${h.scan?.ready ? `${h.scan.symbolsScanned} symbols · ${esc(dateTimeLabel(h.scan.updatedAt))}` : (h.scan?.building ? 'Scanning…' : 'Not run yet')}</span></div>
            <div class="settings-row"><span class="k">Alert scheduler</span><span class="v">${h.alerts?.running ? `Running · every ${h.alerts.intervalSeconds}s · last check ${h.alerts.lastRunAt ? esc(dateTimeLabel(h.alerts.lastRunAt)) : 'pending'}` : 'Not running'}</span></div>
            <div class="settings-row"><span class="k">Cache TTL</span><span class="v">${cfg.cacheTtlSeconds}s (scan ${cfg.scanTtlMinutes} min)</span></div>
          </div>
        </section>
      </div>
      <div class="stack">
        <section class="surface">
          <div class="surface-head"><div><span class="kicker">Configuration</span><h2>Current server settings</h2></div><span class="card-note">Set in .env</span></div>
          <div class="settings-list">
            <div class="settings-row"><span class="k">Watchlist</span><span class="v">${esc(cfg.watchlist.join(', '))}</span></div>
            <div class="settings-row"><span class="k">Portfolio starting cash</span><span class="v">${inr(cfg.portfolioStartingCash)}</span></div>
            <div class="settings-row"><span class="k">Alert check interval</span><span class="v">${cfg.alertIntervalSeconds}s</span></div>
            <div class="settings-row"><span class="k">Product</span><span class="v">${esc(cfg.brand.name)} · ${esc(cfg.brand.tagline)}</span></div>
          </div>
          <p class="small muted mt-12">To change these, edit <code>.env</code> in the project folder and restart the server. The optional LLM key stays on the server and is never sent to the browser.</p>
        </section>
        <section class="surface">
          <div class="surface-head"><div><span class="kicker">Data quality</span><h2>What the NSE MCP data does not include</h2></div></div>
          <ul class="settings-list" style="padding-left:18px;font-size:12.5px;color:var(--text-2);line-height:1.6">${cfg.dataLimits.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </section>
        <section class="surface">
          <div class="surface-head"><div><span class="kicker">Actions</span><h2>Maintenance</h2></div></div>
          <div class="row">
            <button type="button" class="btn btn-outline" id="btnClearCache">${icon('refresh')} Clear server cache</button>
            <button type="button" class="btn btn-outline" id="btnRebuildUniverse">${icon('stocks')} Refresh company list</button>
            <button type="button" class="btn btn-ghost" id="btnClearRecent">Clear recent searches</button>
            <button type="button" class="btn btn-danger" id="btnResetPortfolio"> Reset virtual portfolio</button>
          </div>
          <p class="small muted mt-12">Clearing the server cache makes the next request fetch fresh NSE data. Refreshing the company list rebuilds it from NSE in the background (about 15 seconds).</p>
        </section>
        <div class="note-box"><span>ℹ</span><span>${esc(cfg.disclaimer)}</span></div>
      </div>
    </div>`;

  container.querySelectorAll('[data-theme-set]').forEach((btn) => btn.addEventListener('click', () => {
    applyTheme(btn.dataset.themeSet);
    renderSettings(container, _params, opts);
  }));
  container.querySelector('#btnClearCache').addEventListener('click', async () => {
    try { const r = await api('/api/cache/clear', { method: 'POST' }); toast(r.note || 'Cache cleared.'); } catch (e) { toast(e.message, 'err'); }
  });
  container.querySelector('#btnRebuildUniverse').addEventListener('click', async () => {
    try { await api('/api/companies/refresh', { method: 'POST' }); toast('Company list rebuild started in the background.'); } catch (e) { toast(e.message, 'err'); }
  });
  container.querySelector('#btnClearRecent').addEventListener('click', () => { localStorage.removeItem('nexora-recent'); toast('Recent searches cleared.'); });
  container.querySelector('#btnResetPortfolio').addEventListener('click', async () => {
    if (!window.confirm('Reset the virtual portfolio? All simulated trades will be removed. This cannot be undone.')) return;
    try { await api('/api/portfolio/reset', { method: 'POST', body: { confirm: true } }); toast('Virtual portfolio reset.'); } catch (e) { toast(e.message, 'err'); }
  });
}

// ===========================================================================
// Router
// ===========================================================================
const ROUTES = {
  overview: renderHome,
  watchlist: (c, p, o) => renderWatchlist(c, p, o),
  ai: (c, p, o) => renderAiAnalysis(c, p, o),
  stocks: (c, p, o) => renderStocks(c, p, o),
  search: (c, p, o) => renderSearch(c, p, o),
  analyzer: renderAnalyzer,
  signals: (c, p, o) => renderSignals(c, p, o),
  screener: (c, p, o) => renderScreener(c, p, o),
  heatmap: renderHeatmap,
  compare: (c, p, o) => renderCompare(c, p, o),
  portfolio: (c, p, o) => renderPortfolio(c, p, o),
  alerts: (c, p, o) => renderAlerts(c, p, o),
  backtest: (c, p, o) => renderBacktest(c, p, o),
  news: renderNews,
  assistant: (c, p, o) => renderAssistant(c, p, o),
  settings: renderSettings,
};

function parseHash() {
  const raw = (location.hash || '#/overview').replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const segs = pathPart.split('/').filter(Boolean);
  const name = segs[0] || 'overview';
  const params = { symbol: segs[1] ? decodeURIComponent(segs[1]) : '' };
  const query = Object.fromEntries(new URLSearchParams(queryPart || ''));
  return { name: ROUTES[name] ? name : 'overview', params, query };
}

let rendering = false;
let pendingRender = false;
async function renderRoute(opts = {}) {
  if (rendering) { pendingRender = true; return; }
  const { name, params, query } = parseHash();
  rendering = true;
  try {
    document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('is-active', a.dataset.route === name));
    document.querySelectorAll('#bottomNav a').forEach((a) => a.classList.toggle('is-active', a.dataset.bnav === name));
    document.body.dataset.route = name;
    document.title = name === 'analyzer'
      ? `NEXORA AI | ${params.symbol || 'Stock'} — ${t('Stock Analyzer')}`
      : `NEXORA AI | ${t(ROUTE_TITLES[name] || 'NSE Market Intelligence')}`;
    window.scrollTo({ top: 0, behavior: 'instant' });
    await ROUTES[name](view, { ...params, query }, opts);
  } catch (error) {
    console.error('[route]', error);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Error</div><h1 class="page-title">Something went wrong</h1></div></div><div id="routeErr"></div>`;
    showError(view.querySelector('#routeErr'), error, () => renderRoute(opts));
  } finally {
    rendering = false;
    if (pendingRender) {
      pendingRender = false;
      renderRoute();
    }
  }
}

// ---------------------------------------------------------------------------
// Top bar: notifications and profile popovers
// ---------------------------------------------------------------------------
function initTopbar() {
  const notifBtn = document.getElementById('notifBtn');
  const notifPop = document.getElementById('notifPop');
  const profileBtn = document.getElementById('profileBtn');
  const profilePop = document.getElementById('profilePop');
  const notifBadge = document.getElementById('notifBadge');
  const notifBody = document.getElementById('notifBody');
  const langBtn = document.getElementById('langBtn');
  const langPop = document.getElementById('langPop');
  if (!notifBtn || !profileBtn) return;
  const closePops = () => {
    notifPop.hidden = true;
    profilePop.hidden = true;
    notifBtn.setAttribute('aria-expanded', 'false');
    profileBtn.setAttribute('aria-expanded', 'false');
    if (langPop) langPop.hidden = true;
    if (langBtn) langBtn.setAttribute('aria-expanded', 'false');
  };
  const refreshTitle = () => {
    const { name, params } = parseHash();
    document.title = name === 'analyzer'
      ? `NEXORA AI | ${params.symbol || 'Stock'} — ${t('Stock Analyzer')}`
      : `NEXORA AI | ${t(ROUTE_TITLES[name] || 'NSE Market Intelligence')}`;
  };
  if (langBtn && langPop) {
    langBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasOpen = !langPop.hidden;
      closePops();
      if (!wasOpen) { langPop.hidden = false; langBtn.setAttribute('aria-expanded', 'true'); }
    });
    langPop.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', async () => {
      const next = b.dataset.lang;
      closePops();
      if (next === getLang()) return;
      setLang(next);
      refreshTitle();
      // Re-render the open page so text built at render time (home, watchlist, AI hub, chat chips) uses the new language too.
      await renderRoute();
      refreshTitle();
    }));
  }
  const setBadge = (n) => {
    notifBadge.hidden = !n;
    notifBadge.textContent = n > 9 ? '9+' : String(n);
  };
  async function loadNotif() {
    notifBody.innerHTML = '<p class="small muted">Loading alerts…</p>';
    try {
      const a = await api('/api/alerts');
      const active = (a.alerts || []).filter((x) => x.status === 'active');
      const hist = (a.history || []).slice(0, 3);
      setBadge(active.length);
      notifBody.innerHTML = `
        <div class="tb-notif-status ${a.scheduler?.running ? 'is-on' : 'is-off'}"><span class="dot"></span>${a.scheduler?.running ? `Alert scheduler running · checks every ${a.scheduler.intervalSeconds}s` : 'Alert scheduler is not running — alerts are not monitored'}</div>
        <p class="small muted tb-notif-count">${active.length} active ${active.length === 1 ? 'alert' : 'alerts'} · ${hist.length ? 'recent triggers' : 'no triggered alerts yet'}</p>
        ${hist.length ? hist.map((h) => `<a class="tb-notif-item" href="#/alerts"><strong>${esc(h.symbol)}</strong><small>${esc(h.message || '')}</small><span>${esc(dateTimeLabel(h.triggeredAt))}</span></a>`).join('') : '<p class="small muted">Create price, RSI, MACD, SMA or volume alerts on the Price Alerts page. They are checked by the backend on a timer while the server runs.</p>'}
        <a class="btn btn-outline btn-sm tb-notif-manage" href="#/alerts">Open Price Alerts</a>`;
    } catch (error) {
      notifBody.innerHTML = `<p class="small muted">${esc(error.message)}</p>`;
    }
  }
  notifBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const wasOpen = !notifPop.hidden;
    closePops();
    if (!wasOpen) { notifPop.hidden = false; notifBtn.setAttribute('aria-expanded', 'true'); loadNotif(); }
  });
  profileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const wasOpen = !profilePop.hidden;
    closePops();
    if (!wasOpen) { profilePop.hidden = false; profileBtn.setAttribute('aria-expanded', 'true'); }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.tb-pop') && !e.target.closest('#notifBtn') && !e.target.closest('#profileBtn') && !e.target.closest('#langBtn')) closePops();
  });
  profilePop.querySelectorAll('[data-pop-theme]').forEach((b) => b.addEventListener('click', () => {
    applyTheme(b.dataset.popTheme);
    closePops();
    renderRoute();
  }));
  profilePop.querySelectorAll('a').forEach((a) => a.addEventListener('click', closePops));
  api('/api/alerts').then((a) => setBadge((a.alerts || []).filter((x) => x.status === 'active').length)).catch(() => {});
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
applyTheme(state.theme);
initSidebar();
initSearch();
initTopbar();
document.getElementById('themeBtn').addEventListener('click', () => {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  renderRoute();
});
document.getElementById('refreshBtn').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  if (btn.classList.contains('is-spinning')) return;
  btn.classList.add('is-spinning');
  gsClose();
  try {
    await renderRoute({ force: true });
    refreshHealth();
    toast('Refreshed from the NSE MCP servers.');
  } finally {
    btn.classList.remove('is-spinning');
  }
});
window.addEventListener('hashchange', () => renderRoute());
window.addEventListener('resize', () => { /* charts are viewBox-scaled; no redraw needed */ });

(async function boot() {
  await initI18n();
  refreshHealth();
  const started = Date.now();
  await renderRoute();
  const wait = Math.max(0, 550 - (Date.now() - started));
  setTimeout(() => document.getElementById('splash')?.classList.add('is-hidden'), wait);
})();
