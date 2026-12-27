// NEXORA AI — Watchlist page (interactive, saved on the server in data/watchlist.json).
import { api, esc, inr, pct, dirOf, icon, toast, showError } from './core.js';
import { logoDot, starBtn, changeChip } from './home.js';
import { t } from './i18n.js';

// Well-known NSE symbols suggested for quick adding when they are not in the watchlist yet.
const QUICK_ADD = ['BEL', 'LT', 'AXISBANK', 'KOTAKBANK', 'SUNPHARMA', 'TITAN', 'MARUTI', 'TATASTEEL'];

export async function renderWatchlist(container, _params, opts = {}) {
  const head = `<div class="hm-top">
      <div><p class="hm-kicker">${icon('star')} Watchlist</p><h1 class="hm-title">My watchlist</h1>
      <p class="hm-sub">Stocks you follow. Saved on this NEXORA AI server in data/watchlist.json and used for the home watchlist and the signal scan universe.</p></div>
    </div>`;
  container.innerHTML = `<div class="hm">${head}<div class="hm-card mt-16"><div class="skeleton sk-lg" style="width:40%"></div><div class="skeleton sk-line"></div><div class="skeleton sk-line" style="width:70%"></div></div></div>`;

  let wl;
  let popular = [];
  try {
    wl = await api('/api/watchlist');
    popular = (await api('/api/search?q=').catch(() => ({ popular: [] }))).popular || [];
  } catch (error) {
    container.innerHTML = `<div class="hm">${head}<div id="wlErr" class="mt-16"></div></div>`;
    showError(container.querySelector('#wlErr'), error, () => renderWatchlist(container, _params, { force: true }));
    return;
  }
  let rows = wl.rows || [];
  let symbols = wl.symbols || [];
  const limit = wl.limit || 20;

  container.innerHTML = `<div class="hm">
    ${head}
    ${wl.warning ? `<div class="note-box warn mt-16"><span>⚠</span><span>${esc(wl.warning)}</span></div>` : ''}
    <div class="hm-card mt-16 wl-add-card">
      <div class="hm-card-head">
        <div><h3>Add a stock</h3><p>Search by company name, NSE symbol or sector. Saved instantly on the server.</p></div>
      </div>
      <div class="wl-add-wrap">
        <div class="hm-search-wrap wl-search">${icon('search')}
          <input id="wlSearch" type="search" placeholder="Search stocks, companies, sectors..." autocomplete="off" spellcheck="false" aria-label="Add a stock to the watchlist" aria-controls="wlSuggest" aria-expanded="false">
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="wlAddBtn">Add</button>
        <div class="wl-suggest" id="wlSuggest" role="listbox" hidden></div>
      </div>
      <div class="wl-quick" id="wlQuick"></div>
    </div>
    <div id="wlBody" class="mt-16"></div>
    <p class="hm-fine">${esc(t('Stocks you follow. Saved on this NEXORA AI server in data/watchlist.json and used for the home watchlist and the signal scan universe.'))} ${esc(t('Quotes: {src}. A symbol added now joins the dashboard watchlist at once; the signal scan picks it up after its next refresh (up to 15 minutes).', { src: wl.source || '' }))}</p>
  </div>`;

  const body = container.querySelector('#wlBody');
  const quick = container.querySelector('#wlQuick');
  const input = container.querySelector('#wlSearch');
  const suggest = container.querySelector('#wlSuggest');
  let sugTimer = null;
  let sugItems = [];

  function drawQuick() {
    const pool = [...new Set([...(popular || []).map((p) => p.symbol), ...QUICK_ADD])].filter((s) => !symbols.includes(s)).slice(0, 8);
    quick.innerHTML = pool.length
      ? `<span class="wl-quick-label">Quick add:</span>${pool.map((sym) => `<button type="button" class="hm-chip" data-quick="${esc(sym)}">+ ${esc(sym)}</button>`).join('')}`
      : '';
  }

  function draw() {
    drawQuick();
    if (!rows.length) {
      body.innerHTML = `<div class="hm-card"><div class="empty hm-empty"><div class="e-ico">${icon('star')}</div><h3>Your watchlist is empty</h3><p>Add a stock above, or tap ★ on any stock card on the Home page. Your watchlist is stored on this server and used by the dashboard and the signal scan.</p></div></div>`;
      return;
    }
    body.innerHTML = `<div class="wl-head"><h2>${rows.length} ${rows.length === 1 ? 'stock' : 'stocks'} in your watchlist</h2><span class="hm-sec-note">Limit ${limit} · latest close from NSE bhavcopy · click a card to open the full analysis</span></div>
      <div class="hm-stock-grid wl-grid">
        ${rows.map((r) => `<article class="hm-stock wl-card">
          <div class="hm-stock-top">
            <a class="hm-stock-main" href="#/analyzer/${encodeURIComponent(r.symbol)}">
              ${logoDot(r.symbol)}
              <span class="hm-stock-id"><strong>${esc(r.name && r.name !== r.symbol ? r.name : r.symbol)}</strong><small>${esc(r.symbol)} · ${esc(r.sector || r.industry || 'NSE equity')}</small></span>
            </a>
            ${starBtn(r.symbol, true)}
          </div>
          <a class="hm-stock-foot" href="#/analyzer/${encodeURIComponent(r.symbol)}">
            <span class="hm-stock-price"><span class="hm-price lg">${r.priceAvailable ? inr(r.close) : 'Price not available'}</span><small class="hm-meta">${r.date ? `Close date ${esc(r.date)}` : 'Quote unavailable'}</small></span>
            ${changeChip(r.changePct)}
          </a>
          <div class="wl-meta">
            <span>Open <b>${inr(r.open)}</b></span><span>High <b>${inr(r.high)}</b></span><span>Low <b>${inr(r.low)}</b></span><span>Prev close <b>${inr(r.prevClose)}</b></span>
          </div>
          <div class="wl-actions">
            <a class="btn btn-outline btn-sm" href="#/analyzer/${encodeURIComponent(r.symbol)}">Analyze</a>
            <a class="btn btn-ghost btn-sm" href="#/alerts?symbol=${encodeURIComponent(r.symbol)}">${icon('alerts')} Set alert</a>
            <a class="btn btn-ghost btn-sm" href="#/compare?symbols=${encodeURIComponent(r.symbol)},TCS,INFY">${icon('compare')} Compare</a>
          </div>
        </article>`).join('')}
      </div>`;
  }
  draw();

  async function mutate(action, symbol, okMsg) {
    try {
      const res = await api('/api/watchlist', { method: 'POST', body: { action, symbol } });
      rows = res.rows || [];
      symbols = res.symbols || [];
      toast(okMsg);
      input.value = '';
      suggest.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      draw();
      return true;
    } catch (error) {
      toast(error.message, 'err');
      return false;
    }
  }

  async function addSymbol(raw) {
    const symbol = String(raw || '').trim().toUpperCase();
    if (!/^[A-Z0-9&-]{2,20}$/.test(symbol)) {
      toast(t('Type an NSE symbol (for example TCS) or pick a company from the list.'), 'err');
      return;
    }
    await mutate('add', symbol, t('{sym} added to your watchlist.', { sym: symbol }));
  }

  function showSuggestions(items, typed) {
    sugItems = items;
    const raw = String(typed || '').trim().toUpperCase();
    const canAddRaw = /^[A-Z0-9&-]{2,20}$/.test(raw);
    if (items.length) {
      suggest.innerHTML = items.map((r, i) => `<button type="button" class="gs-item" role="option" data-sug="${i}">
        <span class="gs-sym">${esc(r.symbol)}</span>
        <span class="gs-name">${esc(r.name && r.name !== r.symbol ? r.name : r.symbol)}</span>
        <span class="gs-meta">${esc(r.sector || r.source || '')}</span>
      </button>`).join('');
    } else {
      suggest.innerHTML = `<div class="wl-sug-empty">No NSE symbols matched “${esc(typed || '')}”. NSE symbol search is ticker-based; try a ticker like RELIANCE or BEL.</div>`
        + (canAddRaw ? `<button type="button" class="gs-item" role="option" data-raw="${esc(raw)}"><span class="gs-sym">${esc(raw)}</span><span class="gs-name">Add this NSE symbol</span><span class="gs-meta">checked by the server</span></button>` : '');
    }
    suggest.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  async function querySuggestions(q) {
    try {
      const data = await api(`/api/search?q=${encodeURIComponent(q)}`);
      showSuggestions((data.results || []).slice(0, 7), q);
    } catch (error) {
      suggest.innerHTML = `<div class="wl-sug-empty">${esc(error.message)}</div>`;
      suggest.hidden = false;
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(sugTimer);
    const q = input.value.trim();
    if (!q) { suggest.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
    sugTimer = setTimeout(() => querySuggestions(q), 220);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { suggest.hidden = true; input.blur(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!suggest.hidden && sugItems.length) addSymbol(sugItems[0].symbol);
      else addSymbol(input.value);
    }
  });
  container.querySelector('#wlAddBtn').addEventListener('click', () => {
    if (!suggest.hidden && sugItems.length && input.value.trim()) addSymbol(sugItems[0].symbol);
    else addSymbol(input.value);
  });
  suggest.addEventListener('click', (e) => {
    const rawBtn = e.target.closest('[data-raw]');
    if (rawBtn) { addSymbol(rawBtn.dataset.raw); return; }
    const b = e.target.closest('[data-sug]');
    if (!b) return;
    const item = sugItems[Number(b.dataset.sug)];
    if (item) addSymbol(item.symbol);
  });
  quick.addEventListener('click', (e) => {
    const b = e.target.closest('[data-quick]');
    if (b) addSymbol(b.dataset.quick);
  });
  container.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wl]');
    if (!b || !container.contains(b)) return;
    e.preventDefault();
    mutate('remove', b.dataset.wl, t('{sym} removed from your watchlist.', { sym: b.dataset.wl }));
  });
  container.querySelector('.wl-add-card').addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => { if (!suggest.hidden) { suggest.hidden = true; input.setAttribute('aria-expanded', 'false'); } });
  void opts;
  void pct;
  void dirOf;
}
