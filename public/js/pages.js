// NEXORA AI — page modules: All NSE Stocks, Smart Search, AI Signals, Screener,
// Comparison, Virtual Portfolio, Price Alerts, Backtesting and the AI Assistant.
import {
  api, state, esc, num, inr, pct, compactNum, chg, dirOf, tiltBadge, signed, icon, shortDate, shortDateY, isNum,
  dateTimeLabel, toast, showError, getRecent, addRecent, clearRecent, SERIES_COLORS, lineChart, donutSvg, renderMarkdown,
} from './core.js';
import { getLang, t } from './i18n.js';

const POPULAR_SYMBOLS = ['RELIANCE', 'TCS', 'HDFCBANK', 'ICICIBANK', 'INFY', 'SBIN', 'BHARTIARTL', 'ITC'];
const POPULAR_OPTIONS = ['RELIANCE', 'TCS', 'HDFCBANK', 'ICICIBANK', 'INFY', 'SBIN', 'BHARTIARTL', 'ITC', 'LT', 'AXISBANK', 'KOTAKBANK', 'HINDUNILVR', 'HCLTECH', 'WIPRO', 'TECHM', 'MARUTI', 'TATASTEEL', 'HINDALCO', 'SUNPHARMA', 'BAJFINANCE', 'ADANIENT', 'POWERGRID', 'NTPC', 'ONGC', 'COALINDIA', 'TITAN', 'NESTLEIND', 'CIPLA', 'DRREDDY', 'EICHERMOT', 'HEROMOTOCO', 'BAJAJ-AUTO', 'M&M', 'TRENT', 'DLF', 'BEL', 'HAL', 'IRCTC', 'PAYTM', 'ETERNAL', 'GRASIM'];
const INDEX_NAMES = ['NIFTY 50', 'NIFTY BANK', 'NIFTY NEXT 50', 'NIFTY IT', 'NIFTY AUTO', 'NIFTY FMCG'];

function symbolOptions(current) {
  const list = [...new Set([current, ...POPULAR_SYMBOLS].filter(Boolean))];
  return list.map((s) => `<option value="${esc(s)}"${s === current ? ' selected' : ''}>${esc(s)}</option>`).join('');
}

function downloadCsv(filename, rows) {
  const csv = rows.map((r) => r.map((c) => {
    const v = c === null || c === undefined ? '' : String(c);
    return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }).join(',')).join('\r\n');
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ===========================================================================
// ALL NSE STOCKS (paginated company database)
// ===========================================================================
export async function renderStocks(container, _params, opts = {}) {
  const ui = { q: '', sector: '', sort: 'symbol', order: 'asc', page: 1, pageSize: 25 };
  let sectors = [];
  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('stocks')} Company database</div><h1 class="page-title">All NSE stocks</h1>
      <p class="page-sub">Live NSE equity list built from <code>cm_get_equity_stocks</code> across every prefix (A–Z, 0–9). Search by symbol, name or sector. Click any row for the full Stock Analyzer.</p></div>
      <div class="page-actions"><button class="btn btn-outline btn-sm" id="universeReload" type="button">${icon('refresh')} Refresh list</button></div>
    </div>
    <section class="surface">
      <div class="form-grid">
        <div class="field" style="grid-column: span 2; min-width: 200px"><label for="stQ">Search company</label><div class="input-icon">${icon('search')}<input id="stQ" type="search" placeholder="Symbol, company name or sector…" autocomplete="off"></div></div>
        <div class="field"><label for="stSector">Sector</label><select id="stSector"><option value="">All sectors</option></select></div>
        <div class="field"><label for="stSort">Sort by</label><select id="stSort">
          <option value="symbol|asc">Symbol (A → Z)</option>
          <option value="symbol|desc">Symbol (Z → A)</option>
          <option value="price|desc">Price (high → low)</option>
          <option value="price|asc">Price (low → high)</option>
          <option value="changePct|desc">Day change (high → low)</option>
          <option value="valueCr|desc">Traded value (high → low)</option>
          <option value="volume|desc">Volume (high → low)</option>
          <option value="change30dPct|desc">30-day change (high → low)</option>
        </select></div>
        <div class="field"><label for="stPageSize">Rows per page</label><select id="stPageSize"><option>25</option><option>50</option><option>100</option></select></div>
      </div>
      <div id="stMeta" class="small muted mt-12">Loading the NSE equity list…</div>
    </section>
    <div id="stTable" class="mt-16"><div class="skeleton sk-chart"></div></div>
    <div id="stPager"></div>`;

  const tableEl = container.querySelector('#stTable');
  const metaEl = container.querySelector('#stMeta');
  const pagerEl = container.querySelector('#stPager');
  const sectorSel = container.querySelector('#stSector');

  async function load() {
    const params = new URLSearchParams({ q: ui.q, sector: ui.sector, page: String(ui.page), pageSize: String(ui.pageSize), sort: ui.sort, order: ui.order });
    tableEl.innerHTML = `<div class="skeleton sk-chart"></div>`;
    metaEl.textContent = 'Loading companies from the NSE equity list…';
    try {
      const data = await api(`/api/companies?${params.toString()}${opts.force ? '&_=' + Date.now() : ''}`);
      opts.force = false;
      sectors = data.sectors || [];
      if (sectorSel.options.length <= 1) {
        sectorSel.innerHTML = `<option value="">All sectors</option>${sectors.map((s) => `<option value="${esc(s.sector)}">${esc(s.sector === 'Unclassified' ? 'Unclassified (sector not published by NSE MCP)' : s.sector)} (${s.count})</option>`).join('')}`;
        sectorSel.value = ui.sector;
      }
      metaEl.innerHTML = `<strong>${num(data.total, 0)}</strong> NSE equity symbols · page ${data.page} of ${data.totalPages} · list updated ${esc(dateTimeLabel(data.updatedAt))} · Source: ${esc(data.source)}`;
      if (!data.items.length) {
        tableEl.innerHTML = `<div class="surface"><div class="empty"><div class="e-ico">${icon('search')}</div><h3>No companies matched</h3><p>Try a different symbol, name or sector. The NSE equity list only includes currently listed scrips.</p></div></div>`;
        pagerEl.innerHTML = '';
        return;
      }
      tableEl.innerHTML = `<div class="table-wrap"><table class="data">
        <thead><tr><th>Symbol</th><th>Company</th><th>Sector</th><th>Sector / industry</th><th class="right">Price</th><th class="right">1D</th><th class="right">30D</th><th class="right">Volume</th><th class="right">Traded value</th><th class="right">52W range</th></tr></thead>
        <tbody>${data.items.map((r) => `<tr class="is-clickable" data-symbol="${esc(r.symbol)}">
          <td><span class="sym-link">${esc(r.symbol)}</span><span class="cell-sub">${esc(r.series)}</span></td>
          <td class="cell-main">${esc(r.name)}</td>
          <td>${r.sector ? `<span class="badge badge-neutral">${esc(r.sector)}</span>` : '<span class="muted small">—</span>'}</td>
          <td class="small muted">${r.industry ? esc(r.industry) : 'Not published by NSE MCP'}</td>
          <td class="right mono">${inr(r.price)}</td><td class="right">${chg(r.changePct)}</td>
          <td class="right chg ${dirOf(r.change30dPct)}">${pct(r.change30dPct)}</td>
          <td class="right mono">${compactNum(r.volume)}</td>
          <td class="right mono">${isFinite(r.valueCr) ? `₹${num(r.valueCr)} Cr` : '—'}</td>
          <td class="right mono small">${num(r.low52w)} – ${num(r.high52w)}</td>
        </tr>`).join('')}</tbody></table></div>
        <div class="note-box mt-12"><span>ℹ</span><span><b>About this list:</b> ${esc(data.note)} Table prices are the latest available live equity snapshot from NSE (delayed when the market is open).</span></div>`;
      tableEl.querySelectorAll('tr[data-symbol]').forEach((tr) => tr.addEventListener('click', () => { location.hash = `#/analyzer/${encodeURIComponent(tr.dataset.symbol)}`; }));
      // pager
      const pages = [];
      const cur = data.page; const total = data.totalPages;
      const add = (n) => { if (n >= 1 && n <= total && !pages.includes(n)) pages.push(n); };
      add(1); for (let n = cur - 2; n <= cur + 2; n += 1) add(n); add(total);
      pages.sort((a, b) => a - b);
      let last = 0; let btns = '';
      for (const n of pages) {
        if (last && n - last > 1) btns += '<span class="muted">…</span>';
        btns += `<button type="button" class="page-btn ${n === cur ? 'is-active' : ''}" data-page="${n}">${n}</button>`;
        last = n;
      }
      pagerEl.innerHTML = `<div class="pagination"><span>Showing ${(cur - 1) * data.pageSize + 1}–${Math.min(cur * data.pageSize, data.total)} of ${num(data.total, 0)}</span><div class="pages"><button type="button" class="page-btn" data-page="${cur - 1}" ${cur <= 1 ? 'disabled' : ''}>Prev</button>${btns}<button type="button" class="page-btn" data-page="${cur + 1}" ${cur >= total ? 'disabled' : ''}>Next</button></div></div>`;
      pagerEl.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => { if (b.disabled) return; ui.page = Number(b.dataset.page); load(); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
    } catch (error) {
      metaEl.textContent = '';
      pagerEl.innerHTML = '';
      showError(tableEl, error, () => load());
    }
  }
  let timer;
  const qInput = container.querySelector('#stQ');
  qInput.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { ui.q = qInput.value.trim(); ui.page = 1; load(); }, 260); });
  sectorSel.addEventListener('change', () => { ui.sector = sectorSel.value; ui.page = 1; load(); });
  container.querySelector('#stSort').addEventListener('change', (e) => { [ui.sort, ui.order] = e.target.value.split('|'); ui.page = 1; load(); });
  container.querySelector('#stPageSize').addEventListener('change', (e) => { ui.pageSize = Number(e.target.value); ui.page = 1; load(); });
  container.querySelector('#universeReload').addEventListener('click', async () => {
    try { await api('/api/companies/refresh', { method: 'POST' }); toast('Company list rebuild started in the background.'); } catch (e) { toast(e.message, 'err'); }
  });
  await load();
}

// ===========================================================================
// SMART SEARCH
// ===========================================================================
export async function renderSearch(container) {
  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('search')} Smart search</div><h1 class="page-title">Find any NSE stock</h1>
      <p class="page-sub">Search by company name, NSE symbol, sector or industry. Instant results from the NSE equity list and NSE symbol search. Use ↑ ↓ and Enter in the top search bar for keyboard navigation.</p></div>
    </div>
    <section class="surface">
      <div class="field"><label for="ssInput">Search NSE stocks</label>
        <div class="input-icon" style="max-width:640px">${icon('search')}<input id="ssInput" type="search" placeholder="Try “Infosys”, “TCS”, “Energy” or “Bank”…" autocomplete="off" style="height:44px;font-size:15px"></div>
      </div>
      <div class="row mt-12" id="ssFilter">
        <span class="small muted">Filter:</span>
        <button type="button" class="chip is-active" data-filter="all">All</button>
        <button type="button" class="chip" data-filter="symbol">Symbol</button>
        <button type="button" class="chip" data-filter="name">Company name</button>
        <button type="button" class="chip" data-filter="sector">Sector</button>
      </div>
      <div class="mt-12"><div class="kicker">Recent searches</div><div class="row mt-8" id="ssRecent"></div></div>
      <div class="mt-12"><div class="kicker">Popular stocks</div><div class="row mt-8" id="ssPopular"></div></div>
    </section>
    <section class="surface mt-16" id="ssResultsWrap">
      <div class="surface-head"><div><span class="kicker">Results</span><h2 id="ssTitle">Start typing to search</h2></div><span class="card-note" id="ssNote"></span></div>
      <div id="ssResults"><div class="empty"><div class="e-ico">${icon('search')}</div><h3>Search the NSE universe</h3><p>Type at least one letter. Results cover popular names, the live NSE equity list (3,000+ symbols) and NSE's own symbol search. Recent searches and popular stocks are one click away.</p></div></div>
    </section>`;

  const input = container.querySelector('#ssInput');
  const resultsEl = container.querySelector('#ssResults');
  const titleEl = container.querySelector('#ssTitle');
  const noteEl = container.querySelector('#ssNote');
  let filter = 'all';
  let lastResults = [];

  const drawRecent = () => {
    const recent = getRecent();
    const box = container.querySelector('#ssRecent');
    box.innerHTML = recent.length ? recent.map((r) => `<a class="chip" href="#/analyzer/${encodeURIComponent(r.symbol)}" data-recent="${esc(r.symbol)}"><span class="mono">${esc(r.symbol)}</span><span class="muted">${esc(r.name || '')}</span></a>`).join('') + '<button type="button" class="chip" id="ssClearRecent">Clear</button>' : '<span class="small muted">No recent searches yet. Open a stock and it will appear here.</span>';
    box.querySelector('#ssClearRecent')?.addEventListener('click', () => { clearRecent(); drawRecent(); });
  };
  container.querySelector('#ssPopular').innerHTML = POPULAR_SYMBOLS.map((s) => `<a class="chip" href="#/analyzer/${encodeURIComponent(s)}">${esc(s)}</a>`).join('');
  drawRecent();

  const drawResults = () => {
    const map = (rows) => {
      if (filter === 'all') return rows;
      if (filter === 'symbol') return rows.filter((r) => r.symbol.toLowerCase().includes(input.value.trim().toLowerCase()));
      if (filter === 'name') return rows.filter((r) => (r.name || '').toLowerCase().includes(input.value.trim().toLowerCase()));
      return rows.filter((r) => `${r.sector || ''} ${r.industry || ''}`.toLowerCase().includes(input.value.trim().toLowerCase()));
    };
    const rows = map(lastResults);
    if (!rows.length) {
      resultsEl.innerHTML = `<div class="empty"><div class="e-ico">${icon('search')}</div><h3>No matches</h3><p>Try the NSE ticker symbol, for example RELIANCE or TCS. Sector and name matches depend on the NEXORA classified list; NSE MCP does not publish a sector field for every stock.</p></div>`;
      return;
    }
    resultsEl.innerHTML = `<div class="table-wrap"><table class="data"><thead><tr><th>Symbol</th><th>Company</th><th>Sector</th><th class="right">Price</th><th class="right">1D</th><th>Source</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr class="is-clickable" data-symbol="${esc(r.symbol)}"><td><span class="sym-link">${esc(r.symbol)}</span></td><td class="cell-main">${esc(r.name || r.symbol)}</td><td>${r.sector ? `<span class="badge badge-neutral">${esc(r.sector)}</span>` : '<span class="muted small">—</span>'}</td><td class="right mono">${r.price !== undefined && r.price !== null ? inr(r.price) : (r.lastClose !== undefined && r.lastClose !== null ? inr(r.lastClose) : '—')}</td><td class="right">${chg(r.changePct)}</td><td class="small muted">${esc(r.source || '')}</td><td class="right"><span class="btn btn-ghost btn-sm">Analyze ${icon('arrow')}</span></td></tr>`).join('')}</tbody></table></div>`;
    resultsEl.querySelectorAll('tr[data-symbol]').forEach((tr) => tr.addEventListener('click', () => {
      const item = rows.find((r) => r.symbol === tr.dataset.symbol);
      addRecent(item || { symbol: tr.dataset.symbol });
      location.hash = `#/analyzer/${encodeURIComponent(tr.dataset.symbol)}`;
    }));
  };

  let timer;
  let seq = 0;
  const run = async () => {
    const q = input.value.trim();
    if (!q) { titleEl.textContent = 'Start typing to search'; noteEl.textContent = ''; lastResults = []; drawResults(); return; }
    const mySeq = ++seq;
    titleEl.textContent = `Searching “${q}”…`;
    noteEl.textContent = '';
    resultsEl.innerHTML = '<div class="skeleton sk-line"></div><div class="skeleton sk-line"></div><div class="skeleton sk-line" style="width:60%"></div>';
    try {
      const data = await api(`/api/search?q=${encodeURIComponent(q)}`);
      if (mySeq !== seq) return;
      lastResults = data.results || [];
      titleEl.textContent = `${lastResults.length} result${lastResults.length === 1 ? '' : 's'} for “${q}”`;
      noteEl.textContent = 'Click a row to open the Stock Analyzer.';
      drawResults();
    } catch (error) {
      if (mySeq !== seq) return;
      titleEl.textContent = 'Search failed';
      showError(resultsEl, error, run);
    }
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 220); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && lastResults.length) { addRecent(lastResults[0]); location.hash = `#/analyzer/${encodeURIComponent(lastResults[0].symbol)}`; } });
  container.querySelectorAll('#ssFilter .chip').forEach((b) => b.addEventListener('click', () => {
    container.querySelectorAll('#ssFilter .chip').forEach((x) => x.classList.toggle('is-active', x === b));
    filter = b.dataset.filter; drawResults();
  }));
  input.focus();
}

// ===========================================================================
// AI SIGNALS
// ===========================================================================
export async function renderSignals(container, _params, opts = {}) {
  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('signals')} AI signals</div><h1 class="page-title">AI signals</h1>
      <p class="page-sub">Transparent rule-based tilt across the NEXORA liquid universe. Every signal shows its score and the checks behind it. Signals describe the latest data — they are not predictions.</p></div>
      <div class="page-actions"><button class="btn btn-outline btn-sm" id="sigRefresh" type="button">${icon('refresh')} Rescan from NSE</button></div>
    </div>
    <div id="sigLoading"><div class="skeleton sk-chart"></div><div class="note-box mt-12"><span>⏳</span><span><strong>Building the scan…</strong> The backend fetches 3 months of daily history for each stock in the liquid universe (watchlist + popular NSE heavyweights + today's Nifty movers). This takes about 20 seconds the first time and is cached for 15 minutes.</span></div></div>
    <div id="sigBody" hidden></div>`;
  const bodyEl = container.querySelector('#sigBody');
  const loadingEl = container.querySelector('#sigLoading');
  container.querySelector('#sigRefresh').addEventListener('click', async () => {
    loadingEl.hidden = false; bodyEl.hidden = true;
    await loadScan(true);
  });

  async function loadScan(force = false) {
    try {
      const [scan, dash] = await Promise.all([
        api(`/api/signals${force ? '?refresh=1' : ''}`),
        api('/api/dashboard').catch(() => state.dashboard),
      ]);
      if (dash?.benchmark) state.dashboard = dash;
      state.scan = scan;
      scanData = scan; dashData = dash;
      loadingEl.hidden = true; bodyEl.hidden = false;
      drawSignals(bodyEl, scan, dash);
    } catch (error) {
      loadingEl.innerHTML = `<div id="sigErr"></div>`;
      showError(loadingEl.querySelector('#sigErr'), error, () => loadScan(true));
    }
  }
  let scanData = null; let dashData = null;
  await loadScan(Boolean(opts.force));
}

function drawSignals(root, scan, dash) {
  const rows = scan.rows || [];
  const counts = { Bullish: 0, Bearish: 0, Neutral: 0 };
  for (const r of rows) counts[r.tilt] = (counts[r.tilt] || 0) + 1;
  const unusual = rows.filter((r) => r.unusualVolume).length;
  const breakout = rows.filter((r) => r.breakout).length;
  const sig = dash?.marketSignal;

  root.innerHTML = `
    <section class="grid cols-4">
      <div class="kpi"><div class="kpi-label">Bullish signals</div><div class="kpi-value up">${counts.Bullish}</div><div class="kpi-foot">Score ≥ +25 on 7 quick checks</div></div>
      <div class="kpi"><div class="kpi-label">Bearish signals</div><div class="kpi-value down">${counts.Bearish}</div><div class="kpi-foot">Score ≤ −25 on 7 quick checks</div></div>
      <div class="kpi"><div class="kpi-label">Neutral</div><div class="kpi-value">${counts.Neutral}</div><div class="kpi-foot">Mixed evidence</div></div>
      <div class="kpi"><div class="kpi-label">Unusual volume</div><div class="kpi-value">${unusual}</div><div class="kpi-foot">≥ 1.5× 20-day average · ${breakout} breakout candidate${breakout === 1 ? '' : 's'}</div></div>
    </section>
    <section class="grid cols-2-1 mt-16">
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Scan</span><h2>Liquid universe quick tilt</h2><span class="card-note">${esc(scan.symbolsScanned)} of ${esc(scan.symbolsRequested)} symbols scanned · data for ${esc(shortDateY(rows[0]?.priceDate || ''))} · scan cache ${esc(dateTimeLabel(scan.scannedAt))}</span></div>
          <div class="tabs" id="sigTabs">
            <button type="button" class="tab is-active" data-tilt="All">All</button>
            <button type="button" class="tab" data-tilt="Bullish">Bullish</button>
            <button type="button" class="tab" data-tilt="Bearish">Bearish</button>
            <button type="button" class="tab" data-tilt="Neutral">Neutral</button>
          </div>
        </div>
        <div class="row mb-12"><div class="input-icon" style="flex:1;min-width:180px">${icon('search')}<input id="sigSearch" type="search" placeholder="Filter by symbol or name…" aria-label="Filter signals"></div></div>
        <div id="sigTable"></div>
        <div class="note-box mt-12"><span>ℹ</span><span><b>Method:</b> ${esc(scan.method)}</span></div>
        <div class="note-box mt-12"><span>ℹ</span><span><b>Universe:</b> ${esc(scan.note)} ${scan.failed?.length ? `Skipped: ${esc(scan.failed.map((f) => f.symbol).join(', '))}.` : ''}</span></div>
      </article>
      <div class="stack">
        ${sig ? `<article class="surface">
          <div class="surface-head"><div><span class="kicker">Market context</span><h2>Overall market tilt</h2></div>${tiltBadge(sig.tilt)}</div>
          <div class="row"><span class="kpi-value">${signed(sig.score)}<span class="muted" style="font-size:14px">/100</span></span><span class="small muted">${sig.counts.bullish} bullish · ${sig.counts.bearish} bearish · ${sig.counts.neutral} neutral checks</span></div>
          <div class="signal-list mt-12">${sig.checks.map((c) => `<div class="signal-row"><span class="s-dot ${esc(c.direction)}"></span><div><strong>${esc(c.label)}</strong><p>${esc(c.detail)}</p></div><span class="signal-weight">w ${c.weight}</span></div>`).join('')}</div>
          <p class="small muted mt-12">${esc(dash.freshnessNote)} Latest session: ${esc(dash.sessionLabel)}.</p>
        </article>` : ''}
        <article class="surface">
          <div class="surface-head"><div><span class="kicker">What the signal means</span><h2>How to read this</h2></div></div>
          <ul style="margin:0;padding-left:18px;color:var(--text-2);font-size:12.5px;line-height:1.6;display:flex;flex-direction:column;gap:6px">
            <li><strong>Quick tilt</strong> uses 7 equal checks on 3 months of daily data: price vs SMA 20, price vs SMA 50, EMA 9 vs EMA 21, MACD vs signal, RSI 14, volume confirmation and 1-month momentum.</li>
            <li>Score ≥ +25 = Bullish, ≤ −25 = Bearish, else Neutral. Strength: |score| ≥ 60 strong, ≥ 35 moderate.</li>
            <li>For the fuller 8-check score (adds 200-day average, 52-week range and relative strength vs Nifty 50), open the Stock Analyzer.</li>
            <li>Signals describe the latest data. They are not forecasts, recommendations or guarantees.</li>
          </ul>
        </article>
      </div>
    </section>`;

  let tilt = 'All'; let q = '';
  const tableEl = root.querySelector('#sigTable');
  const drawTable = () => {
    const list = rows.filter((r) => (tilt === 'All' || r.tilt === tilt) && (!q || r.symbol.includes(q) || (r.name || '').toUpperCase().includes(q)))
      .slice().sort((a, b) => (tilt === 'Bearish' ? a.score - b.score : b.score - a.score) || a.symbol.localeCompare(b.symbol));
    if (!list.length) {
      tableEl.innerHTML = `<div class="empty"><div class="e-ico">${icon('signals')}</div><h3>No stocks match</h3><p>No name in the scanned universe meets this filter right now.</p></div>`;
      return;
    }
    tableEl.innerHTML = `<div class="table-wrap"><table class="data"><thead><tr><th>Stock</th><th class="right">Price</th><th class="right">1D</th><th>Quick tilt</th><th class="right">RSI</th><th>MACD</th><th>EMA 9/21</th><th class="right">Vol vs avg</th><th class="right">1M</th><th>Breakout</th></tr></thead><tbody>${list.map((r) => `<tr class="is-clickable" data-symbol="${esc(r.symbol)}" title="${esc((r.checks || []).map((c) => `${c.label}: ${c.direction}`).join(' · '))}">
      <td><span class="sym-link">${esc(r.symbol)}</span><span class="cell-sub">${esc(r.name)}</span></td>
      <td class="right mono">${inr(r.price)}</td><td class="right">${chg(r.changePct)}</td>
      <td>${tiltBadge(r.tilt)} <span class="mono small ${r.score > 0 ? 'up' : r.score < 0 ? 'down' : 'muted'}">${signed(r.score)}</span></td>
      <td class="right mono">${num(r.rsi14)}</td>
      <td><span class="badge ${r.macdTrend === 'bullish' ? 'badge-bull' : 'badge-bear'}">${r.macdTrend === 'bullish' ? 'Bullish' : 'Bearish'}</span></td>
      <td><span class="badge ${r.emaTrend === 'bullish' ? 'badge-bull' : 'badge-bear'}">${r.emaTrend === 'bullish' ? 'Bullish' : 'Bearish'}</span></td>
      <td class="right mono ${r.unusualVolume ? 'up' : ''}">${num(r.volumeRatio)}×</td>
      <td class="right chg ${dirOf(r.return20d)}">${pct(r.return20d)}</td>
      <td>${r.breakout ? '<span class="badge badge-teal">Breakout</span>' : r.breakdown ? '<span class="badge badge-bear">Breakdown</span>' : '<span class="muted small">—</span>'}</td>
    </tr>`).join('')}</tbody></table></div>`;
    tableEl.querySelectorAll('tr[data-symbol]').forEach((tr) => tr.addEventListener('click', () => { location.hash = `#/analyzer/${encodeURIComponent(tr.dataset.symbol)}`; }));
  };
  root.querySelectorAll('#sigTabs .tab').forEach((b) => b.addEventListener('click', () => {
    root.querySelectorAll('#sigTabs .tab').forEach((x) => x.classList.toggle('is-active', x === b));
    tilt = b.dataset.tilt; drawTable();
  }));
  root.querySelector('#sigSearch').addEventListener('input', (e) => { q = e.target.value.trim().toUpperCase(); drawTable(); });
  drawTable();
}

// ===========================================================================
// STOCK SCREENER
// ===========================================================================
export async function renderScreener(container, _params, opts = {}) {
  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('screener')} Stock screener</div><h1 class="page-title">Advanced stock screener</h1>
      <p class="page-sub">Screen the NEXORA liquid-universe scan (watchlist + popular NSE heavyweights + Nifty movers) with real daily indicators. Filter, sort and export the results to CSV.</p></div>
      <div class="page-actions"><button class="btn btn-primary btn-sm" id="scrExport" type="button">${icon('download')} Export CSV</button></div>
    </div>
    <div id="scrLoading"><div class="skeleton sk-chart"></div><div class="note-box mt-12"><span>⏳</span><span>Loading the latest signal scan. If this is the first request, the backend needs about 20 seconds to scan the liquid universe and cache it.</span></div></div>
    <div id="scrBody" hidden></div>`;
  const loadingEl = container.querySelector('#scrLoading');
  const bodyEl = container.querySelector('#scrBody');
  let scan;
  try {
    scan = await api(`/api/signals${opts.force ? '?refresh=1' : ''}`);
    state.scan = scan;
  } catch (error) {
    loadingEl.innerHTML = '<div id="scrErr"></div>';
    showError(loadingEl.querySelector('#scrErr'), error, () => renderScreener(container, _params, { force: true }));
    return;
  }
  loadingEl.hidden = true; bodyEl.hidden = false;
  const rows = scan.rows || [];
  const sectors = [...new Set(rows.map((r) => r.sector).filter(Boolean))].sort();

  bodyEl.innerHTML = `
    <section class="surface">
      <div class="surface-head"><div><span class="kicker">Filters</span><h2>Build your screen</h2></div><span class="card-note">Universe: ${esc(scan.symbolsScanned)} stocks · ${esc(scan.note)}</span></div>
      <div class="form-grid">
        <div class="field"><label for="fq">Symbol or company</label><input id="fq" type="search" placeholder="e.g. TATA, RELIANCE" autocomplete="off"></div>
        <div class="field"><label for="fsector">Sector</label><select id="fsector"><option value="">All sectors</option>${sectors.map((s) => `<option>${esc(s)}</option>`).join('')}</select></div>
        <div class="field"><label for="ftilt">Signal</label><select id="ftilt"><option value="">Any</option><option>Bullish</option><option>Neutral</option><option>Bearish</option></select></div>
        <div class="field"><label for="fpmin">Price min (₹)</label><input id="fpmin" type="number" min="0" step="0.01" placeholder="0"></div>
        <div class="field"><label for="fpmax">Price max (₹)</label><input id="fpmax" type="number" min="0" step="0.01" placeholder="Any"></div>
        <div class="field"><label for="frmin">RSI min</label><input id="frmin" type="number" min="0" max="100" step="0.1" placeholder="0"></div>
        <div class="field"><label for="frmax">RSI max</label><input id="frmax" type="number" min="0" max="100" step="0.1" placeholder="100"></div>
        <div class="field"><label for="fvol">Volume ≥ × 20-day avg</label><input id="fvol" type="number" min="0" step="0.1" placeholder="e.g. 1.5"></div>
        <div class="field"><label for="fchg">Day change ≥ %</label><input id="fchg" type="number" step="0.1" placeholder="e.g. 1"></div>
        <div class="field"><label for="fmcap">Market cap (₹ Cr)</label><input id="fmcap" type="number" disabled placeholder="Not available"></div>
        <div class="field"><label for="fmacd">MACD trend</label><select id="fmacd"><option value="">Any</option><option value="bullish">Bullish (MACD above signal)</option><option value="bearish">Bearish (MACD below signal)</option></select></div>
        <div class="field"><label for="fema">EMA 9 vs EMA 21</label><select id="fema"><option value="">Any</option><option value="bullish">Bullish (EMA 9 above 21)</option><option value="bearish">Bearish (EMA 9 below 21)</option></select></div>
        <div class="field"><label for="fsma">SMA trend (SMA 20 vs 50)</label><select id="fsma"><option value="">Any</option><option value="bullish">Bullish (SMA 20 above 50)</option><option value="bearish">Bearish (SMA 20 below 50)</option></select></div>
        <div class="field"><label for="fsort">Sort by</label><select id="fsort"><option value="score-desc">Tilt score (high → low)</option><option value="score-asc">Tilt score (low → high)</option><option value="rsi-desc">RSI (high → low)</option><option value="rsi-asc">RSI (low → high)</option><option value="vol-desc">Volume multiple (high → low)</option><option value="chg-desc">Day change (high → low)</option><option value="chg-asc">Day change (low → high)</option><option value="price-desc">Price (high → low)</option><option value="price-asc">Price (low → high)</option></select></div>
        <div class="field" style="justify-content:flex-end"><button type="button" class="btn btn-ghost" id="freset">Reset filters</button></div>
      </div>
      <div class="row mt-12">
        <label class="check-row"><input type="checkbox" id="fbreak"> Breakout candidates only</label>
        <label class="check-row"><input type="checkbox" id="funusual"> Unusual volume only</label>
        <span class="small muted">Market cap filter is disabled because NSE MCP does not provide per-stock market capitalisation.</span>
      </div>
    </section>
    <section class="surface mt-16">
      <div class="surface-head"><div><span class="kicker">Results</span><h2 id="scrTitle">—</h2></div><span class="card-note" id="scrMeta"></span></div>
      <div id="scrTable"></div>
      <div class="note-box mt-12"><span>ℹ</span><span><b>Quick scan data:</b> indicators come from 3 months of daily NSE history per stock. "SMA trend" compares SMA 20 with SMA 50; "breakout" means the close is above the highest high of the previous 20 sessions. Sectors are shown for the NEXORA classified list. Not investment advice.</span></div>
    </section>`;

  let filtered = [];
  const $ = (id) => bodyEl.querySelector(`#${id}`);
  const getFilters = () => ({
    q: $('fq').value.trim().toUpperCase(),
    sector: $('fsector').value,
    tilt: $('ftilt').value,
    pmin: $('fpmin').value === '' ? null : Number($('fpmin').value),
    pmax: $('fpmax').value === '' ? null : Number($('fpmax').value),
    rmin: $('frmin').value === '' ? null : Number($('frmin').value),
    rmax: $('frmax').value === '' ? null : Number($('frmax').value),
    vol: $('fvol').value === '' ? null : Number($('fvol').value),
    chg: $('fchg').value === '' ? null : Number($('fchg').value),
    macd: $('fmacd').value, ema: $('fema').value, sma: $('fsma').value,
    breakout: $('fbreak').checked, unusual: $('funusual').checked,
    sort: $('fsort').value,
  });

  const apply = () => {
    const f = getFilters();
    filtered = rows.filter((r) => {
      if (f.q && !r.symbol.includes(f.q) && !(r.name || '').toUpperCase().includes(f.q)) return false;
      if (f.sector && r.sector !== f.sector) return false;
      if (f.tilt && r.tilt !== f.tilt) return false;
      if (f.pmin !== null && !(r.price >= f.pmin)) return false;
      if (f.pmax !== null && !(r.price <= f.pmax)) return false;
      if (f.rmin !== null && !(r.rsi14 >= f.rmin)) return false;
      if (f.rmax !== null && !(r.rsi14 <= f.rmax)) return false;
      if (f.vol !== null && !(r.volumeRatio >= f.vol)) return false;
      if (f.chg !== null && !(r.changePct >= f.chg)) return false;
      if (f.macd && r.macdTrend !== f.macd) return false;
      if (f.ema && r.emaTrend !== f.ema) return false;
      if (f.sma && r.smaTrend !== f.sma) return false;
      if (f.breakout && !r.breakout) return false;
      if (f.unusual && !r.unusualVolume) return false;
      return true;
    });
    const [key, dir] = f.sort.split('-');
    const mult = dir === 'asc' ? 1 : -1;
    const val = (r) => (key === 'score' ? r.score : r[key]);
    filtered.sort((a, b) => mult * ((val(a) ?? -Infinity) - (val(b) ?? -Infinity)) || a.symbol.localeCompare(b.symbol));
    $('scrTitle').textContent = `${filtered.length} stock${filtered.length === 1 ? '' : 's'} match`;
    $('scrMeta').textContent = `Data for ${shortDateY(rows[0]?.priceDate || '')} · scan ${dateTimeLabel(scan.scannedAt)}`;
    const tableEl = $('scrTable');
    if (!filtered.length) {
      tableEl.innerHTML = `<div class="empty"><div class="e-ico">${icon('screener')}</div><h3>No stocks pass these filters</h3><p>Relax a filter or press Reset. The screener only covers the NEXORA liquid universe, not every listed company.</p></div>`;
      return;
    }
    tableEl.innerHTML = `<div class="table-wrap"><table class="data"><thead><tr><th>Stock</th><th>Sector</th><th class="right">Price</th><th class="right">1D</th><th class="right">RSI</th><th class="right">Vol ×</th><th>SMA 20/50</th><th>EMA 9/21</th><th>MACD</th><th class="right">1M</th><th>Tilt</th><th class="right">Score</th><th>Flags</th></tr></thead><tbody>${filtered.map((r) => `<tr class="is-clickable" data-symbol="${esc(r.symbol)}">
      <td><span class="sym-link">${esc(r.symbol)}</span><span class="cell-sub">${esc(r.name)}</span></td>
      <td class="small">${esc(r.sector || '—')}</td><td class="right mono">${inr(r.price)}</td><td class="right">${chg(r.changePct)}</td>
      <td class="right mono">${num(r.rsi14)}</td><td class="right mono ${r.unusualVolume ? 'up' : ''}">${num(r.volumeRatio)}×</td>
      <td><span class="badge ${r.smaTrend === 'bullish' ? 'badge-bull' : r.smaTrend === 'bearish' ? 'badge-bear' : 'badge-neutral'}">${r.smaTrend === 'bullish' ? 'Bull' : r.smaTrend === 'bearish' ? 'Bear' : '—'}</span></td>
      <td><span class="badge ${r.emaTrend === 'bullish' ? 'badge-bull' : 'badge-bear'}">${r.emaTrend === 'bullish' ? 'Bull' : 'Bear'}</span></td>
      <td><span class="badge ${r.macdTrend === 'bullish' ? 'badge-bull' : 'badge-bear'}">${r.macdTrend === 'bullish' ? 'Bull' : 'Bear'}</span></td>
      <td class="right chg ${dirOf(r.return20d)}">${pct(r.return20d)}</td>
      <td>${tiltBadge(r.tilt)}</td><td class="right mono ${r.score > 0 ? 'up' : r.score < 0 ? 'down' : 'muted'}">${signed(r.score)}</td>
      <td>${r.breakout ? '<span class="badge badge-teal">Breakout</span>' : ''}${r.unusualVolume ? '<span class="badge badge-amber">Volume</span>' : ''}${r.breakdown ? '<span class="badge badge-bear">Breakdown</span>' : ''}</td>
    </tr>`).join('')}</tbody></table></div>`;
    tableEl.querySelectorAll('tr[data-symbol]').forEach((tr) => tr.addEventListener('click', () => { location.hash = `#/analyzer/${encodeURIComponent(tr.dataset.symbol)}`; }));
  };
  ['fq', 'fpmin', 'fpmax', 'frmin', 'frmax', 'fvol', 'fchg'].forEach((id) => $(id).addEventListener('input', apply));
  ['fsector', 'ftilt', 'fmacd', 'fema', 'fsma', 'fsort', 'fbreak', 'funusual'].forEach((id) => $(id).addEventListener('change', apply));
  $('freset').addEventListener('click', () => {
    ['fq', 'fpmin', 'fpmax', 'frmin', 'frmax', 'fvol', 'fchg'].forEach((id) => { $(id).value = ''; });
    ['fsector', 'ftilt', 'fmacd', 'fema', 'fsma'].forEach((id) => { $(id).value = ''; });
    $('fsort').value = 'score-desc'; $('fbreak').checked = false; $('funusual').checked = false;
    apply();
  });
  container.querySelector('#scrExport').addEventListener('click', () => {
    if (!filtered.length) { toast('Nothing to export. Adjust the filters first.', 'err'); return; }
    const header = ['Symbol', 'Company', 'Sector', 'Series', 'Price', 'ChangePct', 'RSI14', 'VolumeRatio', 'SMA20', 'SMA50', 'EMA9', 'EMA21', 'MACD', 'MACDSignal', 'MACDTrend', 'EMATrend', 'SMATrend', 'Return20dPct', 'Breakout', 'UnusualVolume', 'Tilt', 'Score', 'BullishChecks', 'BearishChecks', 'DataDate'];
    const csvRows = [header, ...filtered.map((r) => [r.symbol, r.name, r.sector || '', r.series, r.price, r.changePct, r.rsi14, r.volumeRatio, r.sma20, r.sma50, r.ema9, r.ema21, r.macd?.line, r.macd?.signal, r.macdTrend, r.emaTrend, r.smaTrend, r.return20d, r.breakout, r.unusualVolume, r.tilt, r.score, r.counts?.bullish, r.counts?.bearish, r.priceDate])];
    downloadCsv(`nexora-screener-${new Date().toISOString().slice(0, 10)}.csv`, csvRows);
    toast(`Exported ${filtered.length} stocks to CSV.`);
  });
  apply();
}

// ===========================================================================
// STOCK COMPARISON
// ===========================================================================
export async function renderCompare(container, _params, opts = {}) {
  const initial = (opts.query?.symbols || '').toUpperCase().split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const startSymbols = initial.length >= 2 ? initial : ['TCS', 'INFY'];
  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('compare')} Stock comparison</div><h1 class="page-title">Compare up to four stocks</h1>
      <p class="page-sub">Side-by-side price, returns, RSI, MACD, moving averages, volume and available fundamentals from real NSE data. Metrics unavailable from NSE MCP stay clearly empty.</p></div>
    </div>
    <section class="surface">
      <div class="form-grid">
        <div class="field" style="grid-column: span 2; min-width: 220px"><label for="cmpInput">NSE symbols (comma separated, 2–4)</label><input id="cmpInput" type="text" placeholder="e.g. TCS, INFY, RELIANCE" value="${esc(startSymbols.join(', '))}" autocomplete="off"></div>
        <div class="field" style="justify-content:flex-end"><button class="btn btn-primary" id="cmpGo" type="button">${icon('compare')} Compare</button></div>
      </div>
      <div class="row mt-12"><span class="small muted">Presets:</span>
        <button type="button" class="chip" data-preset="TCS,INFY">TCS vs INFY</button>
        <button type="button" class="chip" data-preset="HDFCBANK,ICICIBANK,SBIN,AXISBANK">Bank quartet</button>
        <button type="button" class="chip" data-preset="RELIANCE,ONGC,COALINDIA,NTPC">Energy &amp; utilities</button>
        <button type="button" class="chip" data-preset="TCS,INFY,HCLTECH,WIPRO">IT quartet</button>
      </div>
    </section>
    <div id="cmpBody" class="mt-16"></div>`;

  const input = container.querySelector('#cmpInput');
  const bodyEl = container.querySelector('#cmpBody');
  const go = async () => {
    const symbols = [...new Set(input.value.toUpperCase().split(/[\s,]+/).map((s) => s.trim()).filter(Boolean))];
    if (symbols.length < 2) { toast('Enter at least two NSE symbols.', 'err'); return; }
    if (symbols.length > 4) { toast('You can compare up to four stocks.', 'err'); return; }
    bodyEl.innerHTML = `<div class="surface"><div class="skeleton sk-chart"></div><div class="note-box mt-12"><span>⏳</span><span>Loading full analysis for ${esc(symbols.join(', '))}…</span></div></div>`;
    try {
      const data = await api(`/api/compare?symbols=${encodeURIComponent(symbols.join(','))}${opts.force ? '&refresh=1' : ''}`);
      opts.force = false;
      history.replaceState(null, '', `#/compare?symbols=${encodeURIComponent(symbols.join(','))}`);
      drawCompare(bodyEl, data);
    } catch (error) { showError(bodyEl, error, go); }
  };
  container.querySelector('#cmpGo').addEventListener('click', go);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  container.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.preset.split(',').join(', '); go(); }));
  await go();
}

function drawCompare(root, data) {
  const stocks = data.stocks || [];
  const cols = stocks.map((s, i) => ({ ...s, color: SERIES_COLORS[i % SERIES_COLORS.length] }));
  const fmtRow = (label, fn, cls = '') => `<tr><td>${esc(label)}</td>${cols.map((s) => `<td class="right ${cls}">${fn(s)}</td>`).join('')}</tr>`;
  const returnCell = (key) => cols.map((s) => `<td class="right chg ${dirOf(s.metrics[key])}">${pct(s.metrics[key])}</td>`).join('');
  const rowReturn = (label, key) => `<tr><td>${esc(label)}</td>${returnCell(key)}</tr>`;
  const tableRows = [
    fmtRow('Price (latest close)', (s) => inr(s.metrics.price)),
    `<tr><td>1-day change</td>${cols.map((s) => `<td class="right">${chg(s.metrics.changePct)}</td>`).join('')}</tr>`,
    rowReturn('1-week return', '1W'), rowReturn('1-month return', '1M'), rowReturn('3-month return', '3M'), rowReturn('6-month return', '6M'), rowReturn('1-year return', '1Y'),
    fmtRow('RSI (14)', (s) => num(s.metrics.rsi14)),
    fmtRow('MACD line', (s) => num(s.metrics.macdLine, 3)), fmtRow('MACD signal', (s) => num(s.metrics.macdSignal, 3)),
    fmtRow('MACD read', (s) => s.metrics.macdTrend || '—'),
    fmtRow('SMA 20', (s) => inr(s.metrics.sma20)), fmtRow('SMA 50', (s) => inr(s.metrics.sma50)), fmtRow('SMA 100', (s) => inr(s.metrics.sma100)), fmtRow('SMA 200', (s) => inr(s.metrics.sma200)),
    fmtRow('EMA 9', (s) => inr(s.metrics.ema9)), fmtRow('EMA 21', (s) => inr(s.metrics.ema21)), fmtRow('EMA read', (s) => s.metrics.emaTrend || '—'),
    fmtRow('Volume vs 20D avg', (s) => (s.metrics.volumeRatio !== null && s.metrics.volumeRatio !== undefined ? `${num(s.metrics.volumeRatio)}×` : '—')),
    fmtRow('Latest volume', (s) => compactNum(s.metrics.volume)),
    fmtRow('52-week high / low', (s) => `${num(s.metrics.high52w)} / ${num(s.metrics.low52w)}`),
    fmtRow('52-week position', (s) => (s.metrics.position52w !== null && s.metrics.position52w !== undefined ? `${num(s.metrics.position52w)}%` : '—')),
    fmtRow('Annualised volatility (30D)', (s) => (s.metrics.volatilityAnnualizedPct !== null && s.metrics.volatilityAnnualizedPct !== undefined ? `${num(s.metrics.volatilityAnnualizedPct)}%` : '—')),
    fmtRow('Beta vs Nifty 50 (3M)', (s) => num(s.metrics.beta)), fmtRow('Correlation vs Nifty 50 (3M)', (s) => num(s.metrics.correlation)),
    fmtRow('Market cap', () => '<span class="muted small">Not provided by NSE MCP</span>'),
    fmtRow('P/E · P/B · dividend yield (stock)', () => '<span class="muted small">Not provided by NSE MCP</span>'),
    `<tr><td>Technical tilt (full 8-check)</td>${cols.map((s) => `<td class="right">${tiltBadge(s.metrics.tilt)} <span class="mono small">${signed(s.metrics.score)}</span></td>`).join('')}</tr>`,
  ].join('');

  root.innerHTML = `
    <section class="grid cols-2-1">
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Price performance</span><h2>Normalised 3-month price chart</h2></div><span class="card-note">Each stock starts at 100 · daily closes</span></div>
        <div id="cmpChart"></div>
        <div class="chart-legend">${cols.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.symbol)}</span>`).join('')}</div>
        <p class="small muted mt-12">Chart uses the latest 3 months of daily NSE closes (the history window returned by NSE MCP for each stock). Hover for values.</p>
      </article>
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Ranking</span><h2>6-month return &amp; drawdown</h2></div><span class="card-note">NSE compare_stocks</span></div>
        ${data.ranked?.rows?.length ? `<div class="table-wrap"><table class="data" style="min-width:0"><thead><tr><th>Rank</th><th>Stock</th><th class="right">6M return</th><th class="right">Max drawdown</th></tr></thead><tbody>${data.ranked.rows.map((r, i) => `<tr><td class="mono">${i + 1}</td><td><a class="sym-link" href="#/analyzer/${encodeURIComponent(r.symbol)}">${esc(r.symbol)}</a></td><td class="right chg ${dirOf(r.returnPct)}">${pct(r.returnPct)}</td><td class="right mono down">−${num(Math.abs(r.maxDrawdownPct ?? 0))}%</td></tr>`).join('')}</tbody></table></div>
          <p class="small muted mt-12">Best 6-month performer: <strong>${esc(data.ranked.bestPerformer || '—')}</strong> · weakest: <strong>${esc(data.ranked.worstPerformer || '—')}</strong> (${esc(data.ranked.fromDate || '')} → ${esc(data.ranked.toDate || '')}).</p>` : '<div class="empty"><p>6-month ranking is not available right now.</p></div>'}
        <div class="note-box mt-12"><span>ℹ</span><span>${esc(data.note || '')}</span></div>
      </article>
    </section>
    <section class="surface mt-16">
      <div class="surface-head"><div><span class="kicker">Comparison table</span><h2>${cols.map((s) => esc(s.symbol)).join(' vs ')}</h2></div><span class="card-note">Latest data: ${esc(cols[0]?.asOfLabel || '')} · click a symbol for its full analyzer</span></div>
      <div class="table-wrap"><table class="data compare-table"><thead><tr><th>Metric</th>${cols.map((s) => `<th class="right"><a class="sym-link" href="#/analyzer/${encodeURIComponent(s.symbol)}">${esc(s.symbol)}</a><span class="cell-sub">${esc(s.name || '')}</span></th>`).join('')}</tr></thead><tbody>${tableRows}</tbody></table></div>
    </section>`;

  const chartEl = root.querySelector('#cmpChart');
  lineChart(chartEl, {
    height: 290, area: false, legend: false,
    valueFormat: (v) => num(v, 1), dateFormat: shortDateY,
    series: cols.map((s) => {
      const base = s.series[0]?.close || 1;
      return { name: s.symbol, color: s.color, points: s.series.map((p) => ({ date: p.date, value: (p.close / base) * 100 })) };
    }),
  });
}

// ===========================================================================
// MY PORTFOLIO (virtual paper trading)
// ===========================================================================
export async function renderPortfolio(container, _params, opts = {}) {
  container.innerHTML = `<div class="page-head"><div><div class="eyebrow">Virtual portfolio</div><h1 class="page-title">My portfolio</h1><p class="page-sub">Loading your paper-trading portfolio…</p></div></div><div class="skeleton sk-chart"></div>`;
  let p;
  try { p = await api(`/api/portfolio${opts.force ? `?_=${Date.now()}` : ''}`); }
  catch (error) { showError(container, error, () => renderPortfolio(container, _params, { force: true })); return; }
  if (p.error) { container.innerHTML = `<div class="page-head"><div><div class="eyebrow">Virtual portfolio</div><h1 class="page-title">My portfolio</h1></div></div><div id="pfErr"></div>`; showError(container.querySelector('#pfErr'), new Error(p.error)); return; }
  state.portfolio = p;
  drawPortfolio(container, p);
  bindPortfolio(container);
}

function drawPortfolio(container, p) {
  const holdings = p.holdings || [];
  const colors = SERIES_COLORS;
  const isEmpty = !(p.transactions || []).length;
  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('portfolio')} Virtual portfolio</div><h1 class="page-title">My portfolio</h1>
      <p class="page-sub">Paper trading only — no real orders are placed. ${isEmpty ? 'Add your first virtual trade to start tracking performance.' : `Prices as of ${esc(p.priceAsOf ? shortDateY(p.priceAsOf) : 'latest NSE data')}. Starting virtual cash ${inr(p.startingCash)}.`}</p></div>
      <div class="page-actions">
        <a class="btn btn-primary btn-sm" href="#pfTrade">${icon('portfolio')} Add virtual trade</a>
        <button class="btn btn-danger btn-sm" id="pfReset" type="button">${icon('trash')} Reset</button>
      </div>
    </div>
    ${p.warning ? `<div class="note-box warn mb-12"><span>⚠</span><span>${esc(p.warning)}</span></div>` : ''}
    <section class="kpi-grid">
      <div class="kpi"><div class="kpi-label">Portfolio value</div><div class="kpi-value">${inr(p.portfolioValue)}</div><div class="kpi-foot">Cash ${inr(p.cash)} + holdings ${inr(p.holdingsValue)}</div></div>
      <div class="kpi"><div class="kpi-label">Total invested (open positions)</div><div class="kpi-value">${inr(p.totalInvested)}</div><div class="kpi-foot">${holdings.length} holding${holdings.length === 1 ? '' : 's'}</div></div>
      <div class="kpi"><div class="kpi-label">Unrealised P/L</div><div class="kpi-value ${dirOf(p.unrealizedPnl)}">${isNum(p.unrealizedPnl) ? `${p.unrealizedPnl > 0 ? '+' : ''}${inr(p.unrealizedPnl)}` : '—'}</div><div class="kpi-foot">Marked to latest available NSE prices</div></div>
      <div class="kpi"><div class="kpi-label">Realised P/L</div><div class="kpi-value ${dirOf(p.realizedPnl)}">${p.realizedPnl > 0 ? '+' : ''}${inr(p.realizedPnl)}</div><div class="kpi-foot">Total return ${pct(p.totalReturnPct)} on starting cash</div></div>
    </section>

    <section class="surface mt-16" id="pfTrade">
      <div class="surface-head"><div><span class="kicker">Paper trade</span><h2>Add a virtual buy or sell</h2></div><span class="card-note">Simulated only · no brokerage charges</span></div>
      <form id="pfForm" class="form-grid">
        <div class="field"><label for="pfType">Type</label><select id="pfType"><option value="BUY">BUY</option><option value="SELL">SELL</option></select></div>
        <div class="field"><label for="pfSym">NSE symbol</label><input id="pfSym" type="text" list="pfSyms" placeholder="e.g. RELIANCE" autocomplete="off" required><datalist id="pfSyms">${POPULAR_SYMBOLS.map((s) => `<option value="${s}">`).join('')}</datalist></div>
        <div class="field"><label for="pfQty">Quantity</label><input id="pfQty" type="number" min="1" step="1" placeholder="e.g. 10" required></div>
        <div class="field"><label for="pfPrice">Price per share (₹)</label><input id="pfPrice" type="number" min="0.01" step="0.01" placeholder="e.g. 1228.80" required></div>
        <div class="field"><label for="pfDate">Trade date</label><input id="pfDate" type="date" value="${new Date().toISOString().slice(0, 10)}"></div>
        <div class="field" style="justify-content:flex-end"><button class="btn btn-primary" type="submit" id="pfSubmit">Add virtual trade</button></div>
      </form>
      <p class="small muted mt-12">Buying reduces virtual cash; selling adds it back. Average-cost method. Selling cannot exceed shares held on that date.</p>
    </section>

    ${isEmpty ? `<section class="surface mt-16"><div class="empty"><div class="e-ico">${icon('portfolio')}</div><h3>Your virtual portfolio is empty</h3><p>Add a paper trade above (for example BUY 10 RELIANCE at the latest close) to see holdings, allocation, profit and loss and a performance chart. No real money or orders are involved.</p></div></section>` : `
    <section class="grid cols-2-1 mt-16">
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Performance</span><h2>Portfolio value</h2></div><span class="card-note">${esc(p.performance?.from || '')} → ${esc(p.performance?.to || '')}</span></div>
        <div id="pfChart"></div>
        <p class="small muted mt-12">${esc(p.performance?.note || 'Add holdings to see the performance chart.')}</p>
      </article>
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Allocation</span><h2>Stock allocation</h2></div></div>
        ${holdings.length ? `<div class="row" style="gap:16px;align-items:center;flex-wrap:nowrap"><div>${donutSvg(holdings.map((h, i) => ({ value: h.currentValue ?? h.invested, color: colors[i % colors.length] })), 132)}</div>
        <div class="alloc-legend" style="flex:1;min-width:0">${holdings.map((h, i) => `<div class="row"><span style="display:inline-flex;gap:6px;align-items:center;min-width:0"><i style="background:${colors[i % colors.length]}"></i><a class="sym-link" href="#/analyzer/${encodeURIComponent(h.symbol)}">${esc(h.symbol)}</a></span><span class="mono small">${h.allocationPct !== null ? `${num(h.allocationPct)}%` : '—'}</span></div>`).join('')}<div class="row"><span style="display:inline-flex;gap:6px;align-items:center"><i style="background:var(--panel-3);border:1px solid var(--line)"></i><span class="small muted">Cash</span></span><span class="mono small">${p.portfolioValue ? num((p.cash / p.portfolioValue) * 100) : '0'}%</span></div></div></div>` : '<p class="small muted">No open holdings.</p>'}
      </article>
    </section>

    <section class="surface mt-16">
      <div class="surface-head"><div><span class="kicker">Holdings</span><h2>Open positions</h2></div><span class="card-note">${p.priceAsOf ? `Prices: NSE bhavcopy close ${esc(shortDateY(p.priceAsOf))}` : ''}</span></div>
      <div class="table-wrap"><table class="data"><thead><tr><th>Stock</th><th class="right">Qty</th><th class="right">Avg cost</th><th class="right">Current price</th><th class="right">Invested</th><th class="right">Current value</th><th class="right">Unrealised P/L</th><th class="right">Allocation</th></tr></thead><tbody>
        ${holdings.map((h) => `<tr><td><a class="sym-link" href="#/analyzer/${encodeURIComponent(h.symbol)}">${esc(h.symbol)}</a><span class="cell-sub">${esc(h.name)}</span></td><td class="right mono">${num(h.qty, 0)}</td><td class="right mono">${inr(h.avgCost)}</td><td class="right mono">${inr(h.currentPrice)}</td><td class="right mono">${inr(h.invested)}</td><td class="right mono">${inr(h.currentValue)}</td><td class="right mono ${dirOf(h.unrealizedPnl)}">${isNum(h.unrealizedPnl) ? `${h.unrealizedPnl > 0 ? '+' : ''}${inr(h.unrealizedPnl)} (${pct(h.unrealizedPnlPct)})` : '—'}</td><td class="right mono">${h.allocationPct !== null ? `${num(h.allocationPct)}%` : '—'}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">No open holdings.</td></tr>'}
      </tbody></table></div>
      ${p.missingPrices?.length ? `<div class="note-box warn mt-12"><span>⚠</span><span>Latest price was not available for ${esc(p.missingPrices.join(', '))}; those positions are valued at cost for now.</span></div>` : ''}
    </section>`}

    ${(p.transactions || []).length ? `<section class="surface mt-16">
      <div class="surface-head"><div><span class="kicker">Ledger</span><h2>Transaction history</h2></div><span class="card-note">${p.transactions.length} virtual trade${p.transactions.length === 1 ? '' : 's'}</span></div>
      <div class="table-wrap"><table class="data"><thead><tr><th>Date</th><th>Type</th><th>Stock</th><th class="right">Qty</th><th class="right">Price</th><th class="right">Value</th></tr></thead><tbody>
        ${p.transactions.map((t) => `<tr><td class="mono">${esc(t.date)}</td><td><span class="badge ${t.type === 'BUY' ? 'badge-bull' : 'badge-bear'}">${esc(t.type)}</span></td><td><a class="sym-link" href="#/analyzer/${encodeURIComponent(t.symbol)}">${esc(t.symbol)}</a></td><td class="right mono">${num(t.qty, 0)}</td><td class="right mono">${inr(t.price)}</td><td class="right mono">${inr(t.qty * t.price)}</td></tr>`).join('')}
      </tbody></table></div>
    </section>` : ''}
    <div class="note-box mt-16"><span>ℹ</span><span><b>Virtual portfolio only.</b> NEXORA AI never places real orders and does not connect to a broker. Values use the latest available NSE prices (delayed or end-of-day). Starting cash is ${inr(p.startingCash)} and can be changed with a reset. Not investment advice.</span></div>`;

  const chartEl = container.querySelector('#pfChart');
  if (chartEl && p.performance?.curve?.length > 1) {
    lineChart(chartEl, {
      series: [{ name: 'Portfolio value', color: '#4f8cff', points: p.performance.curve.map((c) => ({ date: c.date, value: c.value })) }],
      height: 250, valueFormat: (v) => `₹${compactNum(v)}`, dateFormat: shortDateY,
    });
  } else if (chartEl) {
    chartEl.innerHTML = `<div class="chart-empty">${icon('portfolio')}<div>No performance chart yet. Add a holding to build it.</div></div>`;
  }
}

function bindPortfolio(container) {
  const form = container.querySelector('#pfForm');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      type: container.querySelector('#pfType').value,
      symbol: container.querySelector('#pfSym').value.trim().toUpperCase(),
      qty: Number(container.querySelector('#pfQty').value),
      price: Number(container.querySelector('#pfPrice').value),
      date: container.querySelector('#pfDate').value,
    };
    const btn = container.querySelector('#pfSubmit');
    btn.disabled = true;
    try {
      const next = await api('/api/portfolio/trade', { method: 'POST', body });
      state.portfolio = next;
      toast(`${body.type} ${body.qty} ${body.symbol} added at ${inr(body.price)}.`);
      drawPortfolio(container, next);
      bindPortfolio(container);
      container.querySelector('#pfTrade')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      toast(error.message, 'err');
      btn.disabled = false;
    }
  });
  container.querySelector('#pfReset')?.addEventListener('click', async () => {
    if (!window.confirm('Reset the virtual portfolio? All simulated trades will be removed.')) return;
    try {
      const next = await api('/api/portfolio/reset', { method: 'POST', body: { confirm: true } });
      toast('Virtual portfolio reset.');
      drawPortfolio(container, next);
      bindPortfolio(container);
    } catch (error) { toast(error.message, 'err'); }
  });
}

// ===========================================================================
// PRICE ALERTS
// ===========================================================================
export async function renderAlerts(container, params = {}, opts = {}) {
  const presetSymbol = (params.query?.symbol || params.symbol || 'RELIANCE').toUpperCase();
  container.innerHTML = `<div class="page-head"><div><div class="eyebrow">Price alerts</div><h1 class="page-title">Smart price alerts</h1><p class="page-sub">Loading alert status…</p></div></div><div class="skeleton sk-chart"></div>`;
  let data;
  try { data = await api('/api/alerts'); } catch (error) { showError(container, error, () => renderAlerts(container, params, { force: true })); return; }
  state.alerts = data;
  drawAlerts(container, data, presetSymbol);
  bindAlerts(container, presetSymbol);
}

function drawAlerts(container, data, presetSymbol) {
  const s = data.scheduler || {};
  const alerts = data.alerts || [];
  const history = data.history || [];
  const active = alerts.filter((a) => a.status === 'active');
  const triggered = alerts.filter((a) => a.status !== 'active');
  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('alerts')} Price alerts</div><h1 class="page-title">Smart price alerts</h1>
      <p class="page-sub">Alerts are checked by the NEXORA AI backend on a timer using the latest available NSE data. They are not real-time tick alerts. The scheduler only runs while the server is running.</p></div>
      <div class="page-actions"><button class="btn btn-outline btn-sm" id="alCheck" type="button">${icon('refresh')} Check now</button></div>
    </div>
    <div class="alert-status ${s.running ? 'is-on' : ''}">
      <span class="dot"></span>
      <div style="flex:1"><strong>${s.running ? `Monitoring active · checks every ${s.intervalSeconds}s` : 'Monitoring is NOT running'}</strong>
      <div class="small muted">${s.running ? `Last check: ${s.lastRunAt ? esc(dateTimeLabel(s.lastRunAt)) : 'pending'} · Next check: ${s.nextRunAt ? esc(dateTimeLabel(s.nextRunAt)) : 'pending'} · ${s.activeCount} active alert${s.activeCount === 1 ? '' : 's'}` : esc(s.note || '')}</div>
      ${s.lastError ? `<div class="small" style="color:var(--amber)">Last error: ${esc(s.lastError)}</div>` : ''}
      </div>
      <span class="badge ${s.running ? 'badge-bull' : 'badge-bear'}">${s.running ? 'Scheduler running' : 'Scheduler stopped'}</span>
    </div>
    ${s.activeCount === 0 && s.running ? '<div class="note-box mt-12"><span>ℹ</span><span>The scheduler is running, but there are no active alerts to monitor. Create one below.</span></div>' : ''}
    ${!s.running ? '<div class="note-box warn mt-12"><span>⚠</span><span>The backend scheduler is stopped, so alerts are not being monitored. Restart the server to turn monitoring back on.</span></div>' : ''}

    <section class="surface mt-16">
      <div class="surface-head"><div><span class="kicker">New alert</span><h2>Create a price alert</h2></div><span class="card-note">Backend-monitored · condition checked against latest NSE data</span></div>
      <form id="alForm" class="form-grid">
        <div class="field"><label for="alSym">NSE symbol</label><input id="alSym" type="text" list="alSyms" value="${esc(presetSymbol)}" placeholder="e.g. TCS" autocomplete="off" required><datalist id="alSyms">${POPULAR_SYMBOLS.map((x) => `<option value="${x}">`).join('')}</datalist></div>
        <div class="field" style="grid-column: span 2; min-width: 200px"><label for="alType">Condition</label><select id="alType">${data.types.map((t) => `<option value="${t.type}">${esc(t.label)}</option>`).join('')}</select></div>
        <div class="field" id="alValueField"><label for="alValue"><span id="alValueLabel">Value</span></label><input id="alValue" type="number" step="0.01" min="0" placeholder="e.g. 2500" required></div>
        <div class="field" style="justify-content:flex-end"><button class="btn btn-primary" type="submit" id="alSubmit">${icon('alerts')} Create alert</button></div>
      </form>
      <p class="small muted mt-12">${esc(data.note)}</p>
    </section>

    <section class="grid cols-2 mt-16">
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Active</span><h2>Monitoring now</h2></div><span class="badge badge-blue">${active.length} active</span></div>
        ${active.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Alert</th><th>Status</th><th>Created</th><th></th></tr></thead><tbody>${active.map((a) => `<tr data-id="${esc(a.id)}"><td><a class="sym-link" href="#/analyzer/${encodeURIComponent(a.symbol)}">${esc(a.symbol)}</a><span class="cell-sub">${esc(a.description.replace(`${a.symbol}: `, ''))}${a.note ? ` · ${esc(a.note)}` : ''}</span></td><td><span class="badge badge-blue">Active</span></td><td class="small muted">${esc(dateTimeLabel(a.createdAt))}</td><td class="right"><button class="btn btn-ghost btn-sm" data-del="${esc(a.id)}" title="Delete alert">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><div class="e-ico">${icon('alerts')}</div><h3>No active alerts</h3><p>Create an alert above. The backend checks it every ${s.intervalSeconds || 60} seconds and records it in history when the condition is met.</p></div>`}
      </article>
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Triggered</span><h2>Triggered alerts</h2></div><span class="badge badge-neutral">${triggered.length} triggered</span></div>
        ${triggered.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Alert</th><th>Triggered</th><th></th></tr></thead><tbody>${triggered.map((a) => `<tr><td><a class="sym-link" href="#/analyzer/${encodeURIComponent(a.symbol)}">${esc(a.symbol)}</a><span class="cell-sub">${esc(a.description.replace(`${a.symbol}: `, ''))} · at ${inr(a.triggeredPrice)}</span></td><td class="small muted">${esc(dateTimeLabel(a.triggeredAt))}</td><td class="right"><button class="btn btn-outline btn-sm" data-rearm="${esc(a.id)}">Re-arm</button> <button class="btn btn-ghost btn-sm" data-del="${esc(a.id)}" title="Delete">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><p>No alerts have been triggered yet.</p></div>'}
      </article>
    </section>

    <section class="surface mt-16">
      <div class="surface-head"><div><span class="kicker">History</span><h2>Alert history</h2></div>${history.length ? `<button class="btn btn-ghost btn-sm" id="alClearHistory" type="button">${icon('trash')} Clear history</button>` : ''}</div>
      ${history.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Triggered at</th><th>Stock</th><th class="wrap">Message</th><th class="right">Price</th><th>Data time</th></tr></thead><tbody>${history.map((h) => `<tr><td class="small mono">${esc(dateTimeLabel(h.triggeredAt))}</td><td><a class="sym-link" href="#/analyzer/${encodeURIComponent(h.symbol)}">${esc(h.symbol)}</a></td><td class="wrap small">${esc(h.message)}</td><td class="right mono">${inr(h.price)}</td><td class="small muted">${esc(h.dataAsOfLabel || '—')}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><p>No alerts have fired yet. History appears here with the trigger time and the NSE data timestamp used.</p></div>`}
    </section>`;
}

function bindAlerts(container, presetSymbol) {
  const typeSel = container.querySelector('#alType');
  const valueField = container.querySelector('#alValueField');
  const valueInput = container.querySelector('#alValue');
  let types = state.alerts?.types || [];
  const syncValueField = () => {
    const spec = types.find((t) => t.type === typeSel.value);
    if (!spec) return;
    if (!spec.param) { valueField.classList.add('hidden'); valueInput.required = false; valueInput.value = ''; }
    else {
      valueField.classList.remove('hidden'); valueInput.required = true;
      container.querySelector('#alValueLabel').textContent = `${spec.label}${spec.unit ? ` (${spec.unit})` : ''}`;
      valueInput.placeholder = spec.type.startsWith('pct_move') ? 'e.g. 3' : spec.type.startsWith('rsi') ? 'e.g. 70' : spec.type === 'unusual_volume' ? 'e.g. 2' : 'e.g. 2500';
    }
  };
  typeSel?.addEventListener('change', syncValueField);
  syncValueField();

  const refresh = async () => { try { const data = await api('/api/alerts'); state.alerts = data; drawAlerts(container, data, presetSymbol); bindAlerts(container, presetSymbol); } catch (e) { toast(e.message, 'err'); } };
  container.querySelector('#alForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const spec = types.find((t) => t.type === typeSel.value);
    const body = { symbol: container.querySelector('#alSym').value.trim().toUpperCase(), type: typeSel.value, note: '' };
    if (spec?.param) body.value = Number(valueInput.value);
    const btn = container.querySelector('#alSubmit'); btn.disabled = true;
    try {
      const data = await api('/api/alerts', { method: 'POST', body });
      state.alerts = data;
      toast(`Alert created for ${body.symbol}. Backend monitoring is ${data.scheduler.running ? 'active' : 'stopped'}.`);
      drawAlerts(container, data, body.symbol);
      bindAlerts(container, body.symbol);
    } catch (error) { toast(error.message, 'err'); btn.disabled = false; }
  });
  container.querySelector('#alCheck')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget; btn.disabled = true;
    try {
      const res = await api('/api/alerts/check-now', { method: 'POST' });
      state.alerts = res;
      const r = res.result || {};
      toast(`Checked ${r.active ?? 0} active alert(s), triggered ${r.triggered ?? 0}.`);
      drawAlerts(container, res, presetSymbol); bindAlerts(container, presetSymbol);
    } catch (error) { toast(error.message, 'err'); btn.disabled = false; }
  });
  container.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    try { const data = await api(`/api/alerts/${encodeURIComponent(b.dataset.del)}`, { method: 'DELETE' }); state.alerts = data; toast('Alert deleted.'); drawAlerts(container, data, presetSymbol); bindAlerts(container, presetSymbol); } catch (e) { toast(e.message, 'err'); }
  }));
  container.querySelectorAll('[data-rearm]').forEach((b) => b.addEventListener('click', async () => {
    try { const data = await api(`/api/alerts/${encodeURIComponent(b.dataset.rearm)}/rearm`, { method: 'POST' }); state.alerts = data; toast('Alert re-armed. The backend will monitor it again.'); drawAlerts(container, data, presetSymbol); bindAlerts(container, presetSymbol); } catch (e) { toast(e.message, 'err'); }
  }));
  container.querySelector('#alClearHistory')?.addEventListener('click', async () => {
    try { const data = await api('/api/alerts/history', { method: 'DELETE' }); state.alerts = data; toast('Alert history cleared.'); drawAlerts(container, data, presetSymbol); bindAlerts(container, presetSymbol); } catch (e) { toast(e.message, 'err'); }
  });
}

// ===========================================================================
// STRATEGY BACKTESTING
// ===========================================================================
const STRATEGY_META = {
  rsi: { label: 'RSI (14) mean reversion', desc: 'Buy at the next open when RSI(14) closes below 30. Sell at the next open when RSI(14) closes above 70.' },
  macd: { label: 'MACD crossover (12, 26, 9)', desc: 'Buy at the next open when the MACD line crosses above its signal line. Sell when it crosses below.' },
  sma: { label: 'SMA crossover (20, 50)', desc: 'Buy at the next open when SMA 20 crosses above SMA 50. Sell when SMA 20 crosses below SMA 50.' },
  ema: { label: 'EMA crossover (9, 21)', desc: 'Buy at the next open when EMA 9 crosses above EMA 21. Sell when EMA 9 crosses below EMA 21.' },
};

export async function renderBacktest(container) {
  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('backtest')} Strategy backtesting</div><h1 class="page-title">Backtesting lab</h1>
      <p class="page-sub">Test RSI, MACD, SMA and EMA crossover strategies on genuine NSE daily history. Signals fill at the next day's open with costs and slippage — no look-ahead bias. Past results do not predict future returns.</p></div>
    </div>
    <section class="surface">
      <form id="btForm" class="form-grid">
        <div class="field"><label for="btSym">NSE symbol</label><input id="btSym" type="text" list="btSyms" value="RELIANCE" autocomplete="off" required><datalist id="btSyms">${POPULAR_SYMBOLS.map((s) => `<option value="${s}">`).join('')}</datalist></div>
        <div class="field" style="grid-column: span 2; min-width: 210px"><label for="btStrategy">Strategy</label><select id="btStrategy">${Object.entries(STRATEGY_META).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select></div>
        <div class="field"><label for="btMonths">History window</label><select id="btMonths"><option value="12">12 months</option><option value="24" selected>24 months</option><option value="36">36 months</option><option value="6">6 months</option></select></div>
        <div class="field"><label for="btCost">Cost per side (%)</label><input id="btCost" type="number" step="0.01" min="0" max="2" value="0.1"></div>
        <div class="field"><label for="btSlip">Slippage per side (%)</label><input id="btSlip" type="number" step="0.01" min="0" max="2" value="0.05"></div>
        <div class="field" style="justify-content:flex-end"><button class="btn btn-primary" type="submit" id="btRun">${icon('backtest')} Run backtest</button></div>
      </form>
      <div class="note-box info mt-12"><span>ℹ</span><span><b id="btStrategyNote">${esc(STRATEGY_META.rsi.desc)}</b> A backtest with a few trades is weak evidence. Read the limitations below every result.</span></div>
    </section>
    <div id="btBody" class="mt-16"><section class="surface"><div class="empty"><div class="e-ico">${icon('backtest')}</div><h3>Run your first backtest</h3><p>Choose a symbol, strategy and window, then press “Run backtest”. The backend pages through up to 36 months of NSE daily history (3 months per MCP call), applies the strategy and returns returns, trades, win rate, drawdown, profit factor, an equity curve and every trade.</p></div></section></div>`;

  const strategySel = container.querySelector('#btStrategy');
  strategySel.addEventListener('change', () => { container.querySelector('#btStrategyNote').textContent = STRATEGY_META[strategySel.value].desc; });
  const bodyEl = container.querySelector('#btBody');
  let lastPayload = null;

  container.querySelector('#btForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = new URLSearchParams({
      symbol: container.querySelector('#btSym').value.trim().toUpperCase(),
      strategy: strategySel.value,
      months: container.querySelector('#btMonths').value,
      costPct: container.querySelector('#btCost').value,
      slippagePct: container.querySelector('#btSlip').value,
    });
    const btn = container.querySelector('#btRun'); btn.disabled = true;
    bodyEl.innerHTML = `<div class="surface"><div class="skeleton sk-chart"></div><div class="note-box mt-12"><span>⏳</span><span><b>Fetching genuine NSE history…</b> Up to ${esc(container.querySelector('#btMonths').value)} months of daily data, in 3-month pages from the official bhavcopy MCP server. This takes a few seconds the first time and is then cached.</span></div></div>`;
    try {
      const data = await api(`/api/backtest?${q.toString()}`);
      lastPayload = data;
      drawBacktest(bodyEl, data);
    } catch (error) {
      showError(bodyEl, error, () => container.querySelector('#btForm').requestSubmit());
    } finally { btn.disabled = false; }
  });

  bodyEl.addEventListener('click', (e) => {
    if (e.target.closest('#btCsv') && lastPayload) {
      const rows = [['Entry date', 'Entry price', 'Exit date', 'Exit price', 'Quantity', 'P/L (INR)', 'P/L %'], ...lastPayload.trades.map((t) => [t.entryDate, t.entryPrice, t.exitDate, t.exitPrice, t.quantity, t.pnl, t.pnlPct])];
      downloadCsv(`nexora-backtest-${lastPayload.symbol}-${lastPayload.strategy}.csv`, rows);
      toast('Trades exported to CSV.');
    }
  });
}

function drawBacktest(root, d) {
  const m = d.metrics || {};
  const a = d.assumptions || {};
  const stratColor = '#4f8cff';
  root.innerHTML = `
    <section class="grid cols-4">
      <div class="kpi"><div class="kpi-label">Strategy total return</div><div class="kpi-value ${dirOf(m.totalReturnPct)}">${pct(m.totalReturnPct)}</div><div class="kpi-foot">Buy &amp; hold: <span class="${dirOf(m.benchmarkReturnPct)}">${pct(m.benchmarkReturnPct)}</span> · CAGR ${pct(m.cagrPct)}</div></div>
      <div class="kpi"><div class="kpi-label">Final value</div><div class="kpi-value">${inr(m.finalValue)}</div><div class="kpi-foot">From ${inr(a.startingCapital)} starting capital</div></div>
      <div class="kpi"><div class="kpi-label">Trades / win rate</div><div class="kpi-value">${m.trades}<span class="muted" style="font-size:14px"> trades</span></div><div class="kpi-foot">${m.winRatePct === null ? 'No closed trades' : `${num(m.winRatePct, 1)}% winners · avg trade ${inr(m.averageTradePnl)}`}</div></div>
      <div class="kpi"><div class="kpi-label">Max drawdown</div><div class="kpi-value down">−${num(Math.abs(m.maxDrawdownPct ?? 0))}%</div><div class="kpi-foot">Profit factor ${m.profitFactor === null ? '— (no losing trades)' : num(m.profitFactor)} · ${m.trades === 0 ? 'no trades' : 'closed trades only'}</div></div>
    </section>
    <section class="grid cols-2-1 mt-16">
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Equity curve</span><h2>${esc(d.symbol)} · ${esc(d.label)}</h2></div><span class="card-note">${esc(d.period.from)} → ${esc(d.period.to)} · ${esc(d.period.tradingDays)} trading days</span></div>
        <div id="btChart"></div>
        <div class="chart-legend"><span><i style="background:${stratColor}"></i>Strategy equity</span><span><i style="background:#f5b84d"></i>Buy &amp; hold (same start capital)</span></div>
      </article>
      <article class="surface">
        <div class="surface-head"><div><span class="kicker">Setup</span><h2>What was tested</h2></div></div>
        <div class="settings-list">
          <div class="settings-row"><span class="k">Strategy</span><span class="v">${esc(d.label)}</span></div>
          <div class="settings-row"><span class="k">Rule</span><span class="v" style="font-family:var(--sans);max-width:70%">${esc(d.description)}</span></div>
          <div class="settings-row"><span class="k">Execution</span><span class="v" style="font-family:var(--sans);max-width:70%">${esc(a.execution)}</span></div>
          <div class="settings-row"><span class="k">Cost / slippage</span><span class="v">${num(a.costPctPerSide)}% + ${num(a.slippagePctPerSide)}% per side</span></div>
          <div class="settings-row"><span class="k">Sizing</span><span class="v" style="font-family:var(--sans);max-width:70%">${esc(a.sizing)}</span></div>
        </div>
        ${d.openPosition ? `<div class="note-box mt-12"><span>ℹ</span><span><b>Open position at the end:</b> ${num(d.openPosition.quantity, 0)} shares from ${esc(d.openPosition.entryDate)} at ${inr(d.openPosition.entryPrice)}. Marked to the last close ${inr(d.openPosition.lastPrice)}; unrealised P/L ${inr(d.openPosition.unrealizedPnl)}. It is not counted as a closed trade.</span></div>` : ''}
        <p class="small muted mt-12">Data: ${esc(d.dataSource || 'NSE bhavcopy daily history')}.</p>
      </article>
    </section>
    <section class="surface mt-16">
      <div class="surface-head"><div><span class="kicker">Trades</span><h2>Trades executed</h2></div>${d.trades.length ? `<button class="btn btn-ghost btn-sm" id="btCsv" type="button">${icon('download')} Export CSV</button>` : ''}</div>
      ${d.trades.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>#</th><th>Entry date</th><th class="right">Entry price</th><th>Exit date</th><th class="right">Exit price</th><th class="right">Qty</th><th class="right">P/L</th><th class="right">P/L %</th></tr></thead><tbody>${d.trades.map((t, i) => `<tr><td class="mono">${i + 1}</td><td class="mono">${esc(t.entryDate)}</td><td class="right mono">${inr(t.entryPrice)}</td><td class="mono">${esc(t.exitDate)}</td><td class="right mono">${inr(t.exitPrice)}</td><td class="right mono">${num(t.quantity, 0)}</td><td class="right mono ${dirOf(t.pnl)}">${t.pnl > 0 ? '+' : ''}${inr(t.pnl)}</td><td class="right chg ${dirOf(t.pnlPct)}">${pct(t.pnlPct)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><div class="e-ico">${icon('backtest')}</div><h3>No completed trades in this window</h3><p>${esc(d.label)} did not produce a full buy–sell round trip on ${esc(d.symbol)} between ${esc(d.period.from)} and ${esc(d.period.to)}. Try a longer window or another strategy.</p></div>`}
    </section>
    <section class="surface mt-16">
      <div class="surface-head"><div><span class="kicker">Read this first</span><h2>Limitations &amp; assumptions</h2></div></div>
      <ul style="margin:0;padding-left:18px;color:var(--text-2);font-size:12.5px;line-height:1.65;display:flex;flex-direction:column;gap:6px">${(d.limitations || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="note-box mt-12"><span>ℹ</span><span><b>No look-ahead:</b> each signal uses only data available at that day's close and fills at the next day's open. The first 50 trading days are used to warm up indicators. This is a historical simulation, not investment advice.</span></div>
    </section>`;

  const chartEl = root.querySelector('#btChart');
  lineChart(chartEl, {
    height: 290, area: false, legend: false,
    valueFormat: (v) => `₹${compactNum(v)}`, dateFormat: shortDateY,
    series: [
      { name: 'Strategy', color: stratColor, points: d.equity.map((e) => ({ date: e.date, value: e.value })) },
      { name: 'Buy & hold', color: '#f5b84d', points: d.equity.map((e) => ({ date: e.date, value: e.benchmark })) },
    ],
  });
}

// ===========================================================================
// NEXORA AI ASSISTANT
// ===========================================================================
const SUGGESTIONS = ['Analyze RELIANCE.', 'Compare TCS and INFY.', 'Show NIFTY 50 bullish stocks.', 'Explain today\'s market trend.', 'Find stocks with unusual volume.', 'Explain RSI and MACD.', 'Analyze BANK NIFTY.'];
const SUGGESTIONS_MR = ['RELIANCE चे विश्लेषण करा.', 'TCS आणि INFY ची तुलना करा.', 'NIFTY 50 मधील बुलिश स्टॉक्स दाखवा.', 'आजचा बाजार ट्रेंड समजावून सांगा.', 'असामान्य व्हॉल्यूम असलेले स्टॉक्स शोधा.', 'RSI आणि MACD समजावून सांगा.', 'BANK NIFTY चे विश्लेषण करा.'];
const chat = { messages: [], loading: false, mode: null, autoSent: '' };

function botMessage(answer, meta = {}) {
  return { role: 'bot', text: answer, meta };
}

export async function renderAssistant(container, params = {}, _opts = {}) {
  if (!chat.messages.length) {
    const welcome = getLang() === 'mr'
      ? '**NEXORA AI असिस्टंटमध्ये स्वागत आहे.**\n\nमी अधिकृत NSE MCP सर्व्हर वापरून NSE बाजार आणि सूचीबद्ध स्टॉक्सबद्दलच्या प्रश्नांची उत्तरे देतो. खालीलपैकी एखादी सूचना वापरा किंवा स्वतःचा प्रश्न विचारा.\n\nमी नेहमी डेटा टाइमस्टॅम्प आणि वापरलेली NSE टूल्स दाखवतो. मी भाव, इंडिकेटर्स किंवा बातम्या तयार करत नाही आणि खरेदी-विक्रीचा सल्ला देत नाही.'
      : '**Welcome to the NEXORA AI Assistant.**\n\nI answer questions about the NSE market and listed stocks using the official NSE MCP servers. Try one of the suggestions below, or ask your own question.\n\nI always show the data timestamp and the NSE tools used. I never invent prices, indicators or news, and I cannot tell you to buy or sell.';
    chat.messages.push(botMessage(welcome, { dataAsOfLabel: null, toolsUsed: [], mode: 'guided', intro: true }));
  }
  if (!chat.mode) {
    try { const h = await api('/api/health'); chat.mode = h.llm?.mode === 'ai' ? `AI mode · ${h.llm.model}` : 'Guided mode · grounded in NSE MCP data'; }
    catch { chat.mode = 'Guided mode · grounded in NSE MCP data'; }
  }

  container.innerHTML = `
    <div class="page-head">
      <div><div class="eyebrow">${icon('assistant')} NEXORA AI Assistant</div><h1 class="page-title">NEXORA AI Assistant</h1>
      <p class="page-sub">Natural-language market intelligence grounded in real NSE MCP data. Answers show the data date and tools used. No invented prices, indicators or news — and no buy/sell advice.</p></div>
      <div class="page-actions"><button class="btn btn-ghost btn-sm" id="chatNew" type="button">New chat</button></div>
    </div>
    <section class="surface chat-shell">
      <div class="chat-head">
        <div class="chat-id">
          <span class="ai-orb">${icon('signals')}</span>
          <div><h2>NEXORA AI ASSISTANT</h2><p id="chatMode">${esc(chat.mode)}</p></div>
        </div>
        <span class="badge badge-teal">${esc(chat.mode.startsWith('AI') ? 'AI mode' : 'Guided mode')}</span>
      </div>
      <div class="chat-log" id="chatLog" aria-live="polite"></div>
      <div class="chat-suggestions" id="chatSuggestions">${SUGGESTIONS.map((s, i) => `<button type="button" class="chip" data-q="${esc(s)}">${esc(getLang() === 'mr' ? SUGGESTIONS_MR[i] : s)}</button>`).join('')}</div>
      <form class="chat-form" id="chatForm">
        <textarea id="chatInput" rows="1" maxlength="600" placeholder="Ask about a stock, an index, the market or an indicator…" aria-label="Ask NEXORA AI"></textarea>
        <button class="send-btn" id="chatSend" type="submit" aria-label="Send question">${icon('arrow')}</button>
      </form>
      <div class="chat-foot">Educational information only. Not investment advice. Data from official NSE MCP servers — delayed or end-of-day.</div>
    </section>`;

  const logEl = container.querySelector('#chatLog');
  const input = container.querySelector('#chatInput');
  const sendBtn = container.querySelector('#chatSend');

  const scroll = () => { logEl.scrollTop = logEl.scrollHeight; };
  const draw = () => {
    logEl.innerHTML = chat.messages.map((m, idx) => {
      if (m.role === 'user') return `<div class="msg user"><div class="msg-bubble">${esc(m.text)}</div></div>`;
      const meta = m.meta || {};
      const bits = [];
      if (!meta.intro) {
        bits.push(`<span class="badge badge-teal">${meta.mode === 'ai' ? t('AI-written answer') : t('Guided answer')}</span>`);
        if (meta.dataAsOfLabel) bits.push(`<span>${esc(t('Data: {v}', { v: meta.dataAsOfLabel }))}</span>`);
        if (meta.toolsUsed?.length) bits.push(`<span>${esc(t('{n} NSE tools · {list}', { n: meta.toolsUsed.length, list: `${meta.toolsUsed.slice(0, 3).join(', ')}${meta.toolsUsed.length > 3 ? '…' : ''}` }))}</span>`);
      }
      const isLast = idx === chat.messages.length - 1;
      const follow = isLast && !chat.loading && meta.followUps?.length ? `<div class="row" style="gap:6px">${meta.followUps.map((q) => `<button type="button" class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : '';
      return `<div class="msg bot"><div class="msg-bubble"><div class="md">${renderMarkdown(m.text)}</div></div>${bits.length ? `<div class="msg-meta">${bits.join('')}</div>` : ''}${follow}</div>`;
    }).join('') + (chat.loading ? `<div class="msg bot"><div class="msg-bubble"><span class="typing"><i></i><i></i><i></i></span> <span class="small muted">${esc(t('Fetching NSE data and writing the answer…'))}</span></div></div>` : '');
    logEl.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => ask(b.dataset.q)));
    scroll();
  };

  const ask = async (question) => {
    const q = String(question || '').trim();
    if (!q || chat.loading) return;
    chat.messages.push({ role: 'user', text: q });
    chat.loading = true;
    input.value = ''; autoGrow();
    sendBtn.disabled = true;
    draw();
    try {
      const res = await api('/api/ask', { method: 'POST', body: { question: q, lang: getLang() } });
      chat.messages.push(botMessage(res.answer || t('No answer was returned.'), { mode: res.mode, dataAsOfLabel: res.dataAsOfLabel, toolsUsed: res.toolsUsed || [], followUps: res.followUps || [] }));
    } catch (error) {
      const fallback = getLang() === 'mr'
        ? `मला उत्तर मिळू शकले नाही. ${error.message}\n\nवरच्या बारमधील कनेक्शन स्थिती पहा. NSE MCP सर्व्हर कधीकधी 1–2 मिनिटे टाइमआउट होतात.`
        : `I could not get an answer. ${error.message}\n\nCheck the connection pill in the top bar. NSE MCP servers sometimes time out for 1–2 minutes.`;
      chat.messages.push(botMessage(fallback, { mode: 'guided', toolsUsed: [], followUps: getLang() === 'mr' ? SUGGESTIONS_MR.slice(0, 3) : SUGGESTIONS.slice(0, 3) }));
    } finally {
      chat.loading = false;
      draw();
      input.focus();
    }
  };

  const autoGrow = () => { input.style.height = 'auto'; input.style.height = `${Math.min(140, input.scrollHeight)}px`; };
  input.addEventListener('input', () => { autoGrow(); sendBtn.disabled = !input.value.trim() || chat.loading; });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); }
  });
  container.querySelector('#chatForm').addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
  container.querySelector('#chatSuggestions').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) ask(b.dataset.q); });
  container.querySelector('#chatNew').addEventListener('click', () => { chat.messages = []; chat.autoSent = ''; renderAssistant(container, params); });
  sendBtn.disabled = !input.value.trim();
  draw();

  const q = params.query?.q;
  if (q && chat.autoSent !== q) { chat.autoSent = q; ask(q); }
}
