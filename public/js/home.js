// NEXORA AI — clean, minimal home dashboard (light fintech style).
// All values come from the existing NEXORA AI APIs (official NSE MCP data). No fake prices.
import {
  api, state, esc, num, inr, pct, dirOf, tiltBadge, signed, icon, shortDateY, isNum,
  toast, showError, lineChart,
} from './core.js';
import { t, translateString } from './i18n.js';

const AVATAR_COLORS = ['#2563eb', '#0891b2', '#7c3aed', '#db2777', '#d97706', '#15803d', '#0f766e', '#b45309'];
const HOUR_FMT = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false });
const HOME_INDICES = ['NIFTY 50', 'NIFTY BANK', 'NIFTY NEXT 50', 'NIFTY IT', 'NIFTY AUTO'];

function avatarColor(sym) {
  let h = 7;
  for (const ch of String(sym || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
function initials(sym) {
  return String(sym || '').replace(/[^A-Z0-9]/gi, '').slice(0, 2).toUpperCase() || 'NX';
}
export function logoDot(sym) {
  const c = avatarColor(sym);
  return `<span class="hm-logo" style="color:${c};background:${c}1f" aria-hidden="true">${esc(initials(sym))}</span>`;
}
export function starBtn(symbol, on) {
  return `<button type="button" class="hm-star${on ? ' is-on' : ''}" data-wl="${esc(symbol)}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${on ? 'Remove' : 'Add'} ${esc(symbol)} ${on ? 'from' : 'to'} watchlist" title="${t(on ? 'Remove from watchlist' : 'Add to watchlist')}">${icon('star')}</button>`;
}
export function changeChip(v, big = false) {
  const d = dirOf(v);
  const arrow = d === 'up' ? '▲' : d === 'down' ? '▼' : '•';
  return `<span class="hm-chg ${d}${big ? ' lg' : ''}">${arrow} ${pct(v)}</span>`;
}
export function refreshPill(d) {
  const pill = document.getElementById('freshPill');
  const text = document.getElementById('freshText');
  if (!pill || !text || !d) return;
  pill.className = `fresh-pill${d.final ? ' is-final' : ''}`;
  text.textContent = t('{state} · {date}', { state: t(d.final ? 'Final close' : 'Delayed intraday'), date: d.sessionLabel });
  pill.title = `${d.freshnessNote} ${t('Source: official NSE MCP servers.')}`;
}

// Compact, consistent stock card used on Home.
function stockCard(r, inWl) {
  const p = r.price ?? r.close;
  const sub = r.sector || r.industry || (r.series && r.series !== 'EQ' ? `Series ${r.series}` : 'NSE equity');
  const metaBits = [];
  if (isNum(r.rsi14)) metaBits.push(`RSI ${num(r.rsi14)}`);
  if (r.tilt) metaBits.push(translateString(r.tilt));
  const nm = r.name && r.name !== r.symbol ? r.name : r.symbol;
  return `<article class="hm-stock">
    <div class="hm-stock-top">
      <a class="hm-stock-main" href="#/analyzer/${encodeURIComponent(r.symbol)}">
        ${logoDot(r.symbol)}
        <span class="hm-stock-id"><strong>${esc(nm)}</strong><small>${esc(r.symbol)} · ${esc(sub)}</small></span>
      </a>
      ${starBtn(r.symbol, inWl)}
    </div>
    <a class="hm-stock-foot" href="#/analyzer/${encodeURIComponent(r.symbol)}">
      <span class="hm-stock-price"><span class="hm-price">${inr(p)}</span>${metaBits.length ? `<small class="hm-meta">${esc(metaBits.join(' · '))}</small>` : ''}</span>
      ${changeChip(r.changePct)}
    </a>
  </article>`;
}

function moverCol(title, rows, cls) {
  if (!rows?.length) return `<div class="hm-mover-col"><h4><i class="hm-dot ${cls}"></i>${esc(title)}</h4><p class="small muted">${t('No data.')}</p></div>`;
  return `<div class="hm-mover-col"><h4><i class="hm-dot ${cls}"></i>${esc(title)}</h4>${rows.slice(0, 5).map((x) => {
    const hasName = x.name && x.name !== x.symbol;
    return `<a class="hm-row" href="#/analyzer/${encodeURIComponent(x.symbol)}">
      ${logoDot(x.symbol)}
      <span class="hm-row-id"><strong>${esc(hasName ? x.name : x.symbol)}</strong><small>${esc(x.symbol)}${x.series && x.series !== 'EQ' ? ` · ${esc(x.series)}` : ''}</small></span>
      <span class="hm-row-right"><span class="hm-price sm">${inr(x.price)}</span>${changeChip(x.changePct)}</span>
    </a>`;
  }).join('')}</div>`;
}

function indexCard(x) {
  const chg = Number(x.changePct);
  const pts = isNum(x.change) ? t('{n} pts', { n: `${x.change > 0 ? '+' : ''}${num(x.change)}` }) : '';
  return `<div class="hm-idx">
    <span class="hm-idx-name">${esc(x.name)}</span>
    <div class="hm-idx-val">${num(x.last)}</div>
    <div class="hm-idx-foot">
      ${changeChip(chg)}
      <span class="hm-idx-pts">${esc(pts)}</span>
    </div>
  </div>`;
}

// ===========================================================================
// HOME DASHBOARD
// ===========================================================================
export async function renderHome(container, _params, opts = {}) {
  container.innerHTML = `<div class="hm">
    <div class="skeleton sk-lg" style="width:34%"></div>
    <div class="skeleton sk-line" style="width:52%"></div>
    <div class="hm-idx-grid mt-20">${Array.from({ length: 5 }, () => '<div class="skeleton" style="height:118px;border-radius:18px"></div>').join('')}</div>
    <div class="hm-grid-trend mt-20"><div class="skeleton sk-chart"></div><div class="skeleton sk-chart"></div></div>
  </div>`;

  let d;
  let wl;
  try {
    [d, wl] = await Promise.all([
      api(`/api/dashboard${opts.force ? '?refresh=1' : ''}`),
      api('/api/watchlist').catch(() => null),
    ]);
    state.dashboard = d;
    refreshPill(d);
  } catch (error) {
    container.innerHTML = `<div class="hm"><div class="hm-top"><div><p class="hm-kicker">${t('Market home')}</p><h1 class="hm-title">${t('Market overview')}</h1></div></div><div id="hmError"></div></div>`;
    showError(container.querySelector('#hmError'), error, () => renderHome(container, _params, { force: true }));
    return;
  }

  // Liquid-universe scan loads after the first paint (discover cards).
  const scanPromise = api(`/api/signals${opts.force ? '?refresh=1' : ''}`).then((s) => { state.scan = s; return s; }).catch(() => null);
  let wlRows = wl?.rows || [];
  let wlSet = new Set(wl?.symbols || []);

  const hour = Number(HOUR_FMT.format(new Date()));
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const b = d.benchmark || {};
  const sig = d.marketSignal || {};
  const br = d.breadth || {};
  const vix = d.vix;
  const idx = d.indices || [];
  const hist = d.nifty?.history || [];
  const ret = d.nifty?.returns || {};
  const byName = new Map(idx.map((x) => [String(x.name || '').toUpperCase(), x]));
  if (!byName.has('NIFTY 50')) byName.set('NIFTY 50', { name: 'NIFTY 50', last: b.last, change: b.change, changePct: b.changePct });
  const idxCards = HOME_INDICES.map((name) => byName.get(name)).filter(Boolean);

  container.innerHTML = `<div class="hm">
    ${d.warnings?.length ? `<div class="note-box warn mb-16"><span>⚠</span><span><b>${t('Some optional panels did not refresh.')}</b> ${esc(d.warnings.slice(0, 3).join(' · '))}</span></div>` : ''}
    ${d.stale ? `<div class="note-box warn mb-16"><span>⚠</span><span>${esc(d.warning || t('Showing cached data because NSE did not answer the refresh.'))}</span></div>` : ''}

    <section class="hm-top">
      <div>
        <p class="hm-kicker">${icon('signals')} NEXORA AI · ${t('Market home')}</p>
        <h1 class="hm-title">${t(greet)}, ${t('investor')}</h1>
        <p class="hm-sub">${t('NSE market overview')} · <strong>${esc(d.sessionLabel)}</strong></p>
      </div>
      <div class="hm-top-pills">
        <span class="hm-pill ${d.final ? 'is-final' : ''}"><span class="dot"></span>${d.final ? t('Final close') : t('Delayed')} · ${esc(d.sessionLabel)}</span>
        <a class="btn btn-primary btn-sm hm-ask" href="#/assistant">${icon('assistant')} ${t('Ask NEXORA AI')}</a>
      </div>
    </section>

    <section aria-label="${t('Market indices')}">
      <div class="hm-idx-grid">${idxCards.map(indexCard).join('')}</div>
    </section>

    <section class="hm-grid-trend mt-20">
      <article class="hm-card">
        <div class="hm-card-head">
          <div><h3>${t('Nifty 50 trend')}</h3><p>${t('Daily closes from NSE history · {n} trading days', { n: hist.length })}</p></div>
          <div class="hm-trend-tools">
            <span class="chg" id="hmRangeReturn"></span>
            <div class="tabs" id="hmRangeTabs">
              <button type="button" class="tab" data-range="1M">1M</button>
              <button type="button" class="tab is-active" data-range="3M">3M</button>
            </div>
          </div>
        </div>
        <div id="hmTrendChart"></div>
        <div class="hm-returns">
          ${['1W', '1M', '3M', '6M', '1Y'].map((k) => `<div class="hm-ret"><span>${esc(t('{r} return', { r: k }))}</span><strong class="${dirOf(ret[k]?.return_pct)}">${pct(ret[k]?.return_pct)}</strong></div>`).join('')}
        </div>
        <p class="hm-fine" id="hmChartWindow"></p>
      </article>

      <article class="hm-card hm-pulse">
        <div class="hm-card-head">
          <div><h3>${t('Market pulse')}</h3><p>${t('AI market signal')} · ${esc(d.sessionLabel)}</p></div>
          ${tiltBadge(sig.tilt)}
        </div>
        <div class="hm-signal-row">
          <div class="hm-signal-score"><strong>${signed(sig.score)}</strong><small>/100 ${t('weighted score')}</small></div>
          <div class="hm-signal-copy">
            <p><span class="only-en">${esc(sig.aiSummary || sig.summary || '')}</span><span class="only-mr">${esc(t('NIFTY 50 {chg} to {val} points. {adv} stocks advanced and {dec} declined. The overall market tilt is {tilt} (score {score}/100).', { chg: pct(b.changePct), val: num(b.last), adv: num(br.advances, 0), dec: num(br.declines, 0), tilt: translateString(sig.tilt || 'Neutral'), score: signed(sig.score) }))}</span></p>
            <small class="muted">${t('{a} bullish · {b} bearish · {c} neutral checks', { a: sig.counts?.bullish || 0, b: sig.counts?.bearish || 0, c: sig.counts?.neutral || 0 })}</small>
          </div>
        </div>
        <div class="hm-breadth">
          <div class="hm-breadth-labels"><span>${t('Advances')} <b class="up">${num(br.advances, 0)}</b></span><span>${t('Unchanged')} <b>${num(br.unchanged, 0)}</b></span><span>${t('Declines')} <b class="down">${num(br.declines, 0)}</b></span></div>
          <div class="breadth-bar"><span class="adv" style="width:${br.totalStocks ? (br.advances / br.totalStocks) * 100 : 0}%"></span><span class="unch" style="width:${br.totalStocks ? (br.unchanged / br.totalStocks) * 100 : 0}%"></span><span class="dec" style="width:${br.totalStocks ? (br.declines / br.totalStocks) * 100 : 0}%"></span></div>
        </div>
        <div class="hm-stats">
          <div><span>${t('A/D ratio')}</span><strong>${num(br.ad_ratio)}</strong></div>
          <div><span>India VIX</span><strong>${vix ? num(vix.last) : '—'}</strong><small class="${vix ? dirOf(vix.changePct) : ''}">${vix ? pct(vix.changePct) : 'n/a'}</small></div>
          <div><span>${t('Nifty 50 P/E')}</span><strong>${d.valuation?.pe?.current ? num(d.valuation.pe.current) : '—'}</strong><small class="muted">TTM</small></div>
          <div><span>${t('52W highs / lows')}</span><strong><span class="up">${num(d.fiftyTwoWeek?.newHighs, 0)}</span> / <span class="down">${num(d.fiftyTwoWeek?.newLows, 0)}</span></strong></div>
        </div>
      </article>
    </section>

    <section class="hm-card mt-20">
      <div class="hm-card-head">
        <div><h3>${t('Top gainers & losers')}</h3><p id="hmMoversNote"></p></div>
        <div class="tabs" id="hmMoverTabs">
          <button type="button" class="tab is-active" data-tab="nifty">NIFTY 50</button>
          <button type="button" class="tab" data-tab="all">${t('All securities')}</button>
        </div>
      </div>
      <div class="hm-movers" id="hmMovers"></div>
    </section>

    <section class="hm-grid-2 mt-20">
      <article class="hm-card">
        <div class="hm-card-head">
          <div><h3>${t('Most active stocks')}</h3><p>${t('Highest traded value (turnover) on NSE')}</p></div>
          <a class="hm-link" href="#/screener">${t('Scanner')} ${icon('arrow')}</a>
        </div>
        <div class="hm-list">
          ${(d.mostActive || []).length ? d.mostActive.slice(0, 6).map((x) => `<a class="hm-row" href="#/analyzer/${encodeURIComponent(x.symbol)}">
            ${logoDot(x.symbol)}
            <span class="hm-row-id"><strong>${esc(x.symbol)}</strong><small>${isNum(x.tradedValueCr) ? esc(t('{v} Cr turnover', { v: `₹${num(x.tradedValueCr)}` })) : t('Turnover n/a')} · ${esc(x.series || 'EQ')}</small></span>
            <span class="hm-row-right"><span class="hm-price sm">${inr(x.close)}</span>${changeChip(x.changePct)}</span>
          </a>`).join('') : `<p class="small muted">${t('Most-active data is not available right now.')}</p>`}
        </div>
      </article>

      <article class="hm-card" id="hmWatch">
        <div class="hm-card-head">
          <div><h3>${t('Your watchlist')}</h3><p>${t('Tap ★ on any stock card to add or remove a stock')}</p></div>
          <a class="hm-link" href="#/watchlist">${t('Open watchlist')} ${icon('arrow')}</a>
        </div>
        <div class="hm-list hm-wl-row" id="hmWatchRow"></div>
      </article>
    </section>

    <section class="hm-card hm-discover mt-20" id="hmDiscover">
      <div class="hm-card-head">
        <div><h3>${t('Discover stocks')}</h3><p id="hmDiscoverCount">${t('Loading the NEXORA liquid-universe scan…')}</p></div>
        <div class="hm-search-wrap">
          ${icon('search')}
          <input id="hmStockSearch" type="search" placeholder="${t('Search stocks, companies, sectors...')}" autocomplete="off" spellcheck="false" aria-label="${t('Search stocks, companies and sectors')}">
        </div>
      </div>
      <div class="hm-filters" id="hmFilters" role="group" aria-label="${t('Stock filters')}">
        <button type="button" class="hm-chip is-active" data-filter="all">${t('All')}</button>
        <button type="button" class="hm-chip" data-filter="gainers">${t('Gainers')}</button>
        <button type="button" class="hm-chip" data-filter="losers">${t('Losers')}</button>
        <button type="button" class="hm-chip" data-filter="bullish">${t('Bullish')}</button>
        <button type="button" class="hm-chip" data-filter="bearish">${t('Bearish')}</button>
        <button type="button" class="hm-chip" data-filter="watch">${t('Watchlist')}</button>
      </div>
      <div class="hm-stock-grid" id="hmStocks">${Array.from({ length: 6 }, () => '<div class="skeleton" style="height:108px;border-radius:18px"></div>').join('')}</div>
      <div class="hm-more" id="hmMore"></div>
      <p class="hm-fine">${t('Scan covers your watchlist, popular NSE heavyweights and today\'s Nifty movers. For all listed NSE symbols open')} <a href="#/stocks">${t('All NSE Stocks')}</a>.</p>
    </section>

    <p class="hm-disclaimer">${esc(d.freshnessNote)} NSE timestamp: ${esc(d.nseTimestampLabel || d.sessionLabel)}. ${t('Source: official NSE MCP servers (cm-market + nse-bhavcopy). Educational information only — not investment advice.')}</p>
  </div>`;

  // ----- Nifty 50 trend chart -----
  const chartEl = container.querySelector('#hmTrendChart');
  const rangeInfo = container.querySelector('#hmRangeReturn');
  const winEl = container.querySelector('#hmChartWindow');
  const drawTrend = (range) => {
    const rows = hist.slice(-(range === '1M' ? 22 : hist.length));
    lineChart(chartEl, {
      series: [{ name: 'Nifty 50', color: '#2563eb', points: rows.map((r) => ({ date: r.date, value: r.close })) }],
      height: 220, valueFormat: (v) => num(v, 0), dateFormat: shortDateY,
    });
    if (rows.length > 1) {
      const r = ((rows.at(-1).close / rows[0].close) - 1) * 100;
      rangeInfo.className = `chg ${dirOf(r)}`;
      rangeInfo.textContent = t('{p} in {r}', { p: pct(r), r: range });
      winEl.textContent = t('{a} → {b} · {n} trading days · daily close (NSE bhavcopy)', { a: shortDateY(rows[0].date), b: shortDateY(rows.at(-1).date), n: rows.length });
    }
  };
  drawTrend('3M');
  container.querySelectorAll('#hmRangeTabs .tab').forEach((btn) => btn.addEventListener('click', () => {
    container.querySelectorAll('#hmRangeTabs .tab').forEach((x) => x.classList.toggle('is-active', x === btn));
    drawTrend(btn.dataset.range);
  }));

  // ----- Gainers / losers tabs -----
  const drawMovers = (tab) => {
    const box = container.querySelector('#hmMovers');
    const note = container.querySelector('#hmMoversNote');
    const gainers = t('Top gainers');
    const losers = t('Top losers');
    if (tab === 'nifty') {
      const m = d.niftyMovers || {};
      box.innerHTML = moverCol(gainers, (m.gainers || []).map((x) => ({ ...x, price: x.price ?? x.ltp, changePct: x.changePct ?? x.percChange })), 'up')
        + moverCol(losers, (m.losers || []).map((x) => ({ ...x, price: x.price ?? x.ltp, changePct: x.changePct ?? x.percChange })), 'down');
      note.textContent = 'NIFTY 50 · NSE cm-market (nse_get_market_movers)';
    } else {
      const m = d.allMovers || {};
      box.innerHTML = moverCol(gainers, m.gainers || [], 'up') + moverCol(losers, m.losers || [], 'down');
      note.textContent = t('All securities · NSE cm-market (nse_get_market_movers)');
    }
  };
  drawMovers('nifty');
  container.querySelectorAll('#hmMoverTabs .tab').forEach((btn) => btn.addEventListener('click', () => {
    container.querySelectorAll('#hmMoverTabs .tab').forEach((x) => x.classList.toggle('is-active', x === btn));
    drawMovers(btn.dataset.tab);
  }));

  // ----- Watchlist interactivity -----
  const watchRow = container.querySelector('#hmWatchRow');
  const drawWatchRow = () => {
    if (!wlRows.length) {
      watchRow.innerHTML = `<div class="hm-wl-empty">${icon('star')}<span>${t('Your watchlist is empty. Tap ★ on any stock card below, or open the Watchlist page to add a stock.')}</span><a class="btn btn-outline btn-sm" href="#/watchlist">${t('Add stocks')}</a></div>`;
      return;
    }
    watchRow.innerHTML = wlRows.map((r) => `<div class="hm-wl-item">
      <a class="hm-wl-main" href="#/analyzer/${encodeURIComponent(r.symbol)}">
        ${logoDot(r.symbol)}
        <span class="hm-stock-id"><strong>${esc(r.symbol)}</strong><small>${esc(r.name && r.name !== r.symbol ? r.name : (r.sector || 'NSE equity'))}</small></span>
      </a>
      <div class="hm-wl-foot">
        <span class="hm-price">${inr(r.close)}</span>
        ${changeChip(r.changePct)}
        ${starBtn(r.symbol, true)}
      </div>
    </div>`).join('');
  };
  drawWatchRow();

  let scanData = null;
  async function toggleWatch(symbol, add) {
    try {
      const res = await api('/api/watchlist', { method: 'POST', body: { action: add ? 'add' : 'remove', symbol } });
      wlRows = res.rows || [];
      wlSet = new Set(res.symbols || []);
      toast(t(add ? '{sym} added to your watchlist.' : '{sym} removed from your watchlist.', { sym: symbol }));
      drawWatchRow();
      drawStocks();
    } catch (error) {
      toast(error.message, 'err');
    }
  }
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-wl]');
    if (!btn || !container.contains(btn)) return;
    e.preventDefault();
    const sym = btn.dataset.wl;
    toggleWatch(sym, !wlSet.has(sym));
  });

  // ----- Discover stocks (from the scan) -----
  let showAllStocks = false;
  const dState = { q: '', filter: 'all' };
  const stockBox = container.querySelector('#hmStocks');
  const moreBox = container.querySelector('#hmMore');
  const countEl = container.querySelector('#hmDiscoverCount');

  function drawStocks() {
    if (!scanData) return;
    const q = dState.q.trim().toLowerCase();
    let rows = scanData.rows.filter((r) => {
      if (q && !(`${r.symbol} ${r.name || ''} ${r.sector || ''} ${r.industry || ''}`.toLowerCase().includes(q))) return false;
      if (dState.filter === 'gainers') return Number(r.changePct) > 0;
      if (dState.filter === 'losers') return Number(r.changePct) < 0;
      if (dState.filter === 'bullish') return r.tilt === 'Bullish';
      if (dState.filter === 'bearish') return r.tilt === 'Bearish';
      if (dState.filter === 'watch') return wlSet.has(r.symbol);
      return true;
    });
    if (dState.filter === 'gainers') rows.sort((a, b2) => (b2.changePct ?? -99) - (a.changePct ?? -99));
    else if (dState.filter === 'losers') rows.sort((a, b2) => (a.changePct ?? 99) - (b2.changePct ?? 99));
    else if (dState.filter === 'bullish' || dState.filter === 'bearish') rows.sort((a, b2) => (b2.score ?? -999) - (a.score ?? -999));
    else rows.sort((a, b2) => (b2.volumeRatio ?? 0) - (a.volumeRatio ?? 0));

    const total = rows.length;
    const visible = showAllStocks ? rows : rows.slice(0, 12);
    stockBox.innerHTML = visible.length
      ? visible.map((r) => stockCard(r, wlSet.has(r.symbol))).join('')
      : `<div class="empty hm-empty"><div class="e-ico">${icon('search')}</div><h3>${dState.filter === 'watch' && !q ? t('No watchlist stocks in this scan yet') : t('No stocks match this filter')}</h3><p>${dState.filter === 'watch' && !q ? t('Add stocks from the All filter or the Watchlist page. New symbols join the scan after the next refresh (up to 15 minutes).') : t('Try another search word or clear the filter.')}</p></div>`;
    moreBox.innerHTML = total > 12 ? `<button type="button" class="btn btn-outline btn-sm" id="hmMoreBtn">${showAllStocks ? t('Show fewer') : t('Show all {n} stocks', { n: total })}</button>` : '';
    moreBox.querySelector('#hmMoreBtn')?.addEventListener('click', () => { showAllStocks = !showAllStocks; drawStocks(); });
    countEl.textContent = t('Showing {a} of {b} · scanned {c} liquid NSE stocks · latest close {d} · quick 7-check tilt', {
      a: visible.length, b: total, c: scanData.symbolsScanned, d: shortDateY(scanData.rows[0]?.priceDate || ''),
    });
  }

  container.querySelector('#hmStockSearch').addEventListener('input', (e) => { dState.q = e.target.value; showAllStocks = false; drawStocks(); });
  container.querySelectorAll('#hmFilters .hm-chip').forEach((btn) => btn.addEventListener('click', () => {
    container.querySelectorAll('#hmFilters .hm-chip').forEach((x) => x.classList.toggle('is-active', x === btn));
    dState.filter = btn.dataset.filter;
    showAllStocks = false;
    drawStocks();
  }));

  scanPromise.then((s) => {
    if (!container.isConnected) return;
    if (!s) {
      stockBox.innerHTML = `<div class="empty hm-empty"><h3>${t('Scan is not available right now')}</h3><p>${t('NSE did not answer the volume scan. Tap Refresh in the top bar to retry, or use Smart Search above.')}</p></div>`;
      countEl.textContent = t('Scan unavailable');
      return;
    }
    scanData = s;
    drawStocks();
  });
}
