// NEXORA AI — core helpers: API client, formatters, markdown, toasts and SVG charts.

export const state = {
  dashboard: null,
  health: null,
  settings: null,
  scan: null,
  theme: localStorage.getItem('nexora-theme') || 'light',
};

export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  const base = (window.NEXORA_CONFIG && window.NEXORA_CONFIG.apiBase) || '';
  const url = base ? `${String(base).replace(/\/$/, '')}${path}` : path;
  try {
    res = await fetch(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Could not reach the NEXORA AI backend. Check that the server is running.', 0);
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message = data?.error || `Request failed (HTTP ${res.status}).`;
    throw new ApiError(message, res.status, data);
  }
  return data;
}

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const nf2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const nfCompact = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function isNum(v) {
  return v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
}
export function num(v, digits = 2) {
  if (!isNum(v)) return '—';
  const n = Number(v);
  if (digits === 0) return nf0.format(n);
  if (digits === 2) return nf2.format(n);
  return nfCompact.format(n);
}
export function inr(v) {
  return isNum(v) ? `₹${nf2.format(Number(v))}` : '—';
}
export function pct(v, digits = 2) {
  if (!isNum(v)) return '—';
  const n = Number(v);
  return `${n > 0 ? '+' : ''}${digits === 2 ? nf2.format(n) : nfCompact.format(n)}%`;
}
export function compactNum(v) {
  if (!isNum(v)) return '—';
  const n = Number(v);
  if (Math.abs(n) >= 1e7) return `${nfCompact.format(n / 1e7)} Cr`;
  if (Math.abs(n) >= 1e5) return `${nfCompact.format(n / 1e5)} L`;
  return nf0.format(n);
}
export function dirOf(v) {
  if (!isNum(v) || Math.abs(Number(v)) < 0.005) return 'flat';
  return Number(v) > 0 ? 'up' : 'down';
}
export function chg(v) {
  const d = dirOf(v);
  const arrow = d === 'up' ? '▲' : d === 'down' ? '▼' : '•';
  return `<span class="chg ${d}">${arrow} ${pct(v)}</span>`;
}
export function tiltBadge(tilt) {
  const t = String(tilt || 'Neutral');
  const cls = t === 'Bullish' ? 'badge-bull' : t === 'Bearish' ? 'badge-bear' : 'badge-neutral';
  return `<span class="badge ${cls}">${esc(t)}</span>`;
}
export function signed(v) {
  if (!isNum(v)) return '—';
  const n = Number(v);
  return `${n > 0 ? '+' : ''}${nfCompact.format(n)}`;
}
export function icon(name) {
  return `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function shortDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!m) return esc(String(value || ''));
  return `${+m[3]} ${MONTHS[+m[2] - 1]}`;
}
export function shortDateY(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!m) return esc(String(value || ''));
  return `${+m[3]} ${MONTHS[+m[2] - 1]} ${String(m[1]).slice(2)}`;
}
export function dateTimeLabel(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return esc(String(iso));
  return d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' IST';
}

export function toast(message, type = 'ok') {
  const host = document.getElementById('toastHost');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  host.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, 3600);
}

export function showError(container, error, retry) {
  container.innerHTML = `
    <div class="error-box">
      <div style="flex:1">
        <strong>Could not load this data</strong>
        <p>${esc(error?.message || 'Unknown error')}</p>
        ${error?.payload?.hint ? `<p class="mt-8">${esc(error.payload.hint)}</p>` : ''}
        ${retry ? `<button class="btn btn-outline btn-sm mt-12" type="button" data-retry>Try again</button>` : ''}
      </div>
    </div>`;
  if (retry) container.querySelector('[data-retry]')?.addEventListener('click', retry);
}

export function skeletonCards(n = 4, cls = 'sk-card') {
  return Array.from({ length: n }, () => `<div class="skeleton ${cls}"></div>`).join('');
}

// ---------- Recent searches ----------
export function getRecent() {
  try { return JSON.parse(localStorage.getItem('nexora-recent') || '[]'); } catch { return []; }
}
export function addRecent(item) {
  if (!item?.symbol) return;
  const list = getRecent().filter((r) => r.symbol !== item.symbol);
  list.unshift({ symbol: item.symbol, name: item.name || item.symbol, sector: item.sector || null });
  localStorage.setItem('nexora-recent', JSON.stringify(list.slice(0, 8)));
}
export function clearRecent() {
  localStorage.removeItem('nexora-recent');
}

// ---------- Markdown renderer (safe: escapes HTML first) ----------
function inlineMd(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_(.+?)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}
export function renderMarkdown(md) {
  const lines = String(md || '').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }
    // table
    if (line.trim().startsWith('|') && lines[i + 1] && /^\s*\|?[\s:-]+\|/.test(lines[i + 1])) {
      const header = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
        i += 1;
      }
      out.push(`<table><thead><tr>${header.map((h) => `<th>${inlineMd(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inlineMd(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    // unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(`<li>${inlineMd(lines[i].replace(/^\s*[-*]\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    // ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${inlineMd(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }
    // heading ###
    if (/^#{1,4}\s+/.test(line)) {
      out.push(`<h4>${inlineMd(line.replace(/^#{1,4}\s+/, ''))}</h4>`);
      i += 1;
      continue;
    }
    // paragraph
    const para = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() && !/^(\||\s*[-*]\s+|\s*\d+\.\s+|#{1,4}\s+)/.test(lines[i])) {
      para.push(lines[i]);
      i += 1;
    }
    out.push(`<p>${inlineMd(para.join(' '))}</p>`);
  }
  return out.join('');
}

// ===========================================================================
// Charts (hand-drawn SVG, no chart library)
// ===========================================================================
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';
const palette = () => ({
  grid: 'rgba(130,160,220,0.13)', text: cssVar('--muted'), green: cssVar('--green'), red: cssVar('--red'),
  blue: cssVar('--blue'), teal: cssVar('--teal'), amber: cssVar('--amber'), purple: '#a78bfa',
});
export const SERIES_COLORS = ['#4f8cff', '#22d3ee', '#f5b84d', '#a78bfa', '#22c55e', '#f4526d'];

function niceTicks(min, max, count = 4) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0];
  if (min === max) { const pad = Math.abs(min) * 0.05 || 1; min -= pad; max += pad; }
  const span = max - min;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const norm = step0 / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const start = Math.ceil(min / step) * step;
  const ticks = [];
  for (let v = start; v <= max + step * 0.001; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks.length ? ticks : [min, max];
}

function attachTooltip(wrap) {
  const tip = document.createElement('div');
  tip.className = 'chart-tooltip';
  wrap.appendChild(tip);
  return tip;
}

function positionTip(tip, wrap, clientX, clientY) {
  const rect = wrap.getBoundingClientRect();
  let x = clientX - rect.left + 14;
  let y = clientY - rect.top - 10;
  const tw = 190;
  if (x + tw > rect.width) x = clientX - rect.left - tw - 10;
  if (x < 0) x = 4;
  tip.style.left = `${Math.max(0, x)}px`;
  tip.style.top = `${Math.max(0, y)}px`;
}

/**
 * Multi-series line chart with hover tooltip.
 * opts: { series:[{name,color,points:[{date,value}]}], height, area, valueFormat, dateFormat, yZero }
 */
export function lineChart(container, opts) {
  const { series = [], height = 240, area = true, valueFormat = (v) => num(v), dateFormat = shortDateY, yZero = false } = opts;
  container.classList.add('chart-wrap');
  container.innerHTML = '';
  const clean = series.map((s, i) => ({
    name: s.name || `Series ${i + 1}`,
    color: s.color || SERIES_COLORS[i % SERIES_COLORS.length],
    area: s.area ?? area,
    points: (s.points || []).filter((p) => p && p.date && isNum(p.value)).map((p) => ({ date: p.date, value: Number(p.value) })),
  })).filter((s) => s.points.length);
  if (!clean.length) {
    container.innerHTML = `<div class="chart-empty">${icon('analyzer')}<div>No chart data available.</div></div>`;
    return;
  }
  const dateSet = new Set();
  for (const s of clean) for (const p of s.points) dateSet.add(p.date);
  const dates = [...dateSet].sort();
  const maps = clean.map((s) => new Map(s.points.map((p) => [p.date, p.value])));
  // forward-fill missing dates for multi-series comparison
  const aligned = clean.map((s, si) => {
    let last = null;
    return dates.map((d) => {
      if (maps[si].has(d)) last = maps[si].get(d);
      return last;
    });
  });
  let min = Infinity; let max = -Infinity;
  for (const arr of aligned) for (const v of arr) if (isNum(v)) { min = Math.min(min, v); max = Math.max(max, v); }
  if (yZero) { min = Math.min(0, min); max = Math.max(0, max); }
  if (!Number.isFinite(min) || !Number.isFinite(max)) min = 0, max = 1;
  const pad = (max - min) * 0.08 || Math.abs(max) * 0.05 || 1;
  const yMin = min - pad; const yMax = max + pad;
  const W = Math.max(container.clientWidth || 640, 320);
  const H = height;
  const m = { l: 8, r: 54, t: 10, b: 24 };
  const pw = W - m.l - m.r; const ph = H - m.t - m.b;
  const x = (i) => m.l + (dates.length === 1 ? pw / 2 : (i / (dates.length - 1)) * pw);
  const y = (v) => m.t + (1 - (v - yMin) / (yMax - yMin)) * ph;
  const P = palette();
  const ticksY = niceTicks(yMin, yMax, 4);
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Line chart">`;
  for (const t of ticksY) {
    const yy = y(t);
    svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" stroke="${P.grid}" stroke-width="1"/>`;
    svg += `<text x="${W - m.r + 7}" y="${yy + 3.5}" font-size="10" fill="${P.text}" font-family="IBM Plex Mono, monospace">${esc(valueFormat(t))}</text>`;
  }
  // x labels
  const xCount = Math.min(5, dates.length);
  const xIdx = new Set();
  for (let k = 0; k < xCount; k += 1) xIdx.add(Math.round((k / Math.max(1, xCount - 1)) * (dates.length - 1)));
  for (const i of xIdx) {
    svg += `<text x="${x(i)}" y="${H - 6}" font-size="10" fill="${P.text}" text-anchor="${i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'}" font-family="IBM Plex Mono, monospace">${esc(dateFormat(dates[i]))}</text>`;
  }
  function buildPath(arr) {
    let d = ''; let started = false;
    arr.forEach((v, i) => {
      if (!isNum(v)) return;
      d += `${started ? 'L' : 'M'}${x(i).toFixed(2)},${y(v).toFixed(2)}`;
      started = true;
    });
    return d;
  }
  clean.forEach((s, si) => {
    const path = buildPath(aligned[si]);
    if (!path) return;
    if (s.area && clean.length === 1) {
      const firstI = aligned[si].findIndex(isNum);
      let lastI = -1; aligned[si].forEach((v, i) => { if (isNum(v)) lastI = i; });
      const areaPath = `${path}L${x(lastI).toFixed(2)},${y(yMin).toFixed(2)}L${x(firstI).toFixed(2)},${y(yMin).toFixed(2)}Z`;
      svg += `<defs><linearGradient id="lg-${Math.random().toString(36).slice(2, 7)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity="0.28"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs>`;
      const gid = svg.match(/id="(lg-[^"]+)"/g).at(-1).slice(4, -1);
      svg += `<path d="${areaPath}" fill="url(#${gid})"/>`;
    }
    svg += `<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  svg += `<line class="cross" x1="0" x2="0" y1="${m.t}" y2="${m.t + ph}" stroke="${P.text}" stroke-dasharray="3 3" stroke-width="1" opacity="0"/>`;
  svg += clean.map((s, si) => `<circle class="mk mk-${si}" r="3.5" fill="${s.color}" stroke="${cssVar('--panel')}" stroke-width="1.5" opacity="0"/>`).join('');
  svg += `<rect class="hit" x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" fill="transparent"/>`;
  svg += '</svg>';
  let legend = '';
  if (clean.length > 1 || opts.legend === true) {
    legend = `<div class="chart-legend">${clean.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`;
  }
  container.insertAdjacentHTML('beforeend', svg + legend);
  const tip = attachTooltip(container);
  const svgEl = container.querySelector('svg');
  const cross = svgEl.querySelector('.cross');
  const hits = svgEl.querySelector('.hit');
  const marks = clean.map((_, si) => svgEl.querySelector(`.mk-${si}`));
  const onMove = (ev) => {
    const rect = svgEl.getBoundingClientRect();
    const sx = ((ev.touches?.[0]?.clientX ?? ev.clientX) - rect.left) * (W / rect.width);
    const idx = Math.max(0, Math.min(dates.length - 1, Math.round(((sx - m.l) / pw) * (dates.length - 1))));
    cross.setAttribute('x1', x(idx)); cross.setAttribute('x2', x(idx)); cross.setAttribute('opacity', '0.5');
    let rows = '';
    clean.forEach((s, si) => {
      const v = aligned[si][idx];
      if (isNum(v)) {
        marks[si].setAttribute('cx', x(idx)); marks[si].setAttribute('cy', y(v)); marks[si].setAttribute('opacity', '1');
        rows += `<div class="tt-row"><span>${esc(s.name)}</span><span style="color:${s.color}">${esc(valueFormat(v))}</span></div>`;
      } else marks[si].setAttribute('opacity', '0');
    });
    tip.innerHTML = `<strong>${esc(dateFormat(dates[idx]))}</strong>${rows}`;
    tip.classList.add('is-on');
    positionTip(tip, container, ev.touches?.[0]?.clientX ?? ev.clientX, ev.touches?.[0]?.clientY ?? ev.clientY);
  };
  const onLeave = () => {
    tip.classList.remove('is-on'); cross.setAttribute('opacity', '0');
    marks.forEach((mk) => mk.setAttribute('opacity', '0'));
  };
  hits.addEventListener('mousemove', onMove);
  hits.addEventListener('mouseleave', onLeave);
  hits.addEventListener('touchstart', onMove, { passive: true });
  hits.addEventListener('touchmove', onMove, { passive: true });
  hits.addEventListener('touchend', onLeave);
}

// ---------- Candlestick chart with overlays, RSI/MACD panels, zoom, tooltip ----------
export function mountCandle(container, config) {
  container.__candle = { overlay: 'sma', panel: 'rsi', start: null, end: null, ...config };
  renderCandle(container);
}

export function updateCandle(container, patch) {
  const cfg = container.__candle;
  if (!cfg) return;
  container.__candle = { ...cfg, ...patch };
  renderCandle(container);
}

export function renderCandle(container) {
  const cfg = container.__candle;
  if (!cfg) return;
  const { rows = [], indicators = {}, height = 470 } = cfg;
  container.classList.add('chart-wrap');
  container.innerHTML = '';
  if (!rows || rows.length < 3) {
    container.innerHTML = `<div class="chart-empty">${icon('analyzer')}<div><strong>Not enough price data</strong><br>NSE MCP does not provide enough candles for this timeframe.</div></div>`;
    return;
  }
  const total = rows.length;
  const minBars = Math.min(total, 10);
  let end = cfg.end === null || cfg.end === undefined ? total : Math.min(total, cfg.end);
  let start = cfg.start === null || cfg.start === undefined ? Math.max(0, total - Math.min(total, 62)) : Math.max(0, cfg.start);
  if (end - start < minBars) start = Math.max(0, end - minBars);
  if (start < 0) start = 0;
  container.__candle.start = start; container.__candle.end = end;
  const vis = rows.slice(start, end);
  const xs = vis.map((_, i) => start + i);
  const P = palette();
  const W = Math.max(container.clientWidth || 760, 320);
  const H = height;
  const right = 54; const left = 6;
  const pw = W - left - right - 6; const x0 = left + 3;
  const hasPanel = cfg.panel === 'rsi' || cfg.panel === 'macd';
  const volH = 54; const gap = 8; const panelH = hasPanel ? 86 : 0; const axisH = 20;
  const priceH = H - volH - gap - (hasPanel ? panelH + gap : 0) - axisH - 8;
  const priceTop = 8; const priceBottom = priceTop + priceH;
  const volTop = priceBottom + gap; const volBottom = volTop + volH;
  const panTop = volBottom + gap; const panBottom = panTop + panelH;

  let lo = Infinity; let hi = -Infinity;
  for (const r of vis) { lo = Math.min(lo, r.low); hi = Math.max(hi, r.high); }
  const pad = (hi - lo) * 0.04 || hi * 0.01 || 1;
  const yMin = lo - pad; const yMax = hi + pad;
  const y = (v) => priceTop + (1 - (v - yMin) / (yMax - yMin)) * priceH;
  const step = pw / vis.length;
  const cx = (i) => x0 + (i - start + 0.5) * step;
  let maxVol = 0; for (const r of vis) maxVol = Math.max(maxVol, r.volume || 0);
  const vy = (v) => volTop + (1 - (v || 0) / (maxVol || 1)) * (volH - 2);

  let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Candlestick chart">`;
  // grid + price labels
  for (const t of niceTicks(yMin, yMax, 4)) {
    const yy = y(t);
    svg += `<line x1="${x0}" x2="${x0 + pw}" y1="${yy}" y2="${yy}" stroke="${P.grid}"/>`;
    svg += `<text x="${W - 4}" y="${yy + 3.5}" text-anchor="end" font-size="10" fill="${P.text}" font-family="IBM Plex Mono, monospace">${num(t)}</text>`;
  }
  // Bollinger band fill
  const ov = indicators;
  const valAt = (arr, globalIdx) => (arr ? arr[globalIdx - start] : null);
  if (cfg.overlay === 'bb' && ov.bbUpper) {
    const up = []; const dn = [];
    let started = false;
    xs.forEach((gi) => {
      const u = valAt(ov.bbUpper, gi); const l = valAt(ov.bbLower, gi);
      if (isNum(u) && isNum(l)) {
        up.push(`${started ? 'L' : 'M'}${cx(gi).toFixed(1)},${y(u).toFixed(1)}`);
        dn.unshift(`${cx(gi).toFixed(1)},${y(l).toFixed(1)}`);
        started = true;
      }
    });
    if (up.length > 1) svg += `<path d="${up.join('')}L${dn.join('L')}Z" fill="${P.teal}" opacity="0.06"/>`;
  }
  // candles
  const bw = Math.max(1, Math.min(11, step * 0.62));
  xs.forEach((gi) => {
    const r = rows[gi];
    const up = r.close >= r.open;
    const color = up ? P.green : P.red;
    const x = cx(gi);
    svg += `<line x1="${x}" x2="${x}" y1="${y(r.high)}" y2="${y(r.low)}" stroke="${color}" stroke-width="1"/>`;
    const top = y(Math.max(r.open, r.close)); const bot = y(Math.min(r.open, r.close));
    svg += `<rect x="${(x - bw / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, bot - top).toFixed(1)}" fill="${color}" rx="${bw > 4 ? 1 : 0}"/>`;
    svg += `<rect x="${(x - step * 0.4).toFixed(1)}" y="${vy(r.volume).toFixed(1)}" width="${(step * 0.8).toFixed(1)}" height="${Math.max(0, volBottom - vy(r.volume)).toFixed(1)}" fill="${color}" opacity="0.32"/>`;
  });
  // overlays
  const drawLine = (arr, color, dash = '') => {
    let d = ''; let started = false;
    xs.forEach((gi) => {
      const v = valAt(arr, gi);
      if (!isNum(v)) return;
      d += `${started ? 'L' : 'M'}${cx(gi).toFixed(1)},${y(v).toFixed(1)}`;
      started = true;
    });
    if (d) svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="${dash}" stroke-linejoin="round"/>`;
  };
  if (cfg.overlay === 'sma') { drawLine(ov.sma20, P.blue); drawLine(ov.sma50, P.amber); }
  if (cfg.overlay === 'ema') { drawLine(ov.ema9, P.teal); drawLine(ov.ema21, P.purple); }
  if (cfg.overlay === 'bb') { drawLine(ov.bbUpper, P.teal, '4 3'); drawLine(ov.bbLower, P.teal, '4 3'); }
  if (cfg.overlay === 'bb') drawLine(ov.sma20, P.blue);
  // volume label
  svg += `<text x="${x0 + 2}" y="${volTop + 9}" font-size="9.5" fill="${P.text}" font-family="IBM Plex Mono, monospace">VOLUME</text>`;
  // indicator panel
  if (hasPanel) {
    svg += `<line x1="${x0}" x2="${x0 + pw}" y1="${panTop}" y2="${panTop}" stroke="${P.grid}"/>`;
    if (cfg.panel === 'rsi') {
      const rsi = ov.rsi14 || [];
      svg += `<text x="${x0 + 2}" y="${panTop + 11}" font-size="9.5" fill="${P.text}" font-family="IBM Plex Mono, monospace">RSI (14)</text>`;
      const ry = (v) => panTop + (1 - v / 100) * panelH;
      for (const lvl of [30, 70]) {
        svg += `<line x1="${x0}" x2="${x0 + pw}" y1="${ry(lvl)}" y2="${ry(lvl)}" stroke="${P.grid}" stroke-dasharray="3 3"/>`;
        svg += `<text x="${W - 4}" y="${ry(lvl) + 3}" text-anchor="end" font-size="9.5" fill="${P.text}" font-family="IBM Plex Mono, monospace">${lvl}</text>`;
      }
      let d = ''; let started = false;
      xs.forEach((gi) => {
        const v = valAt(rsi, gi);
        if (!isNum(v)) return;
        d += `${started ? 'L' : 'M'}${cx(gi).toFixed(1)},${ry(Math.max(0, Math.min(100, v))).toFixed(1)}`;
        started = true;
      });
      if (d) svg += `<path d="${d}" fill="none" stroke="${P.teal}" stroke-width="1.6"/>`;
    } else {
      const macd = ov.macd || []; const sig = ov.macdSignal || []; const hist = ov.macdHist || [];
      let maxAbs = 0.0001;
      xs.forEach((gi) => { for (const arr of [macd, sig, hist]) { const v = valAt(arr, gi); if (isNum(v)) maxAbs = Math.max(maxAbs, Math.abs(v)); } });
      const my = (v) => panTop + panelH / 2 - (v / maxAbs) * (panelH / 2 - 6);
      svg += `<text x="${x0 + 2}" y="${panTop + 11}" font-size="9.5" fill="${P.text}" font-family="IBM Plex Mono, monospace">MACD (12, 26, 9)</text>`;
      xs.forEach((gi) => {
        const v = valAt(hist, gi);
        if (!isNum(v)) return;
        const yy = my(v); const zero = panTop + panelH / 2;
        svg += `<rect x="${(cx(gi) - step * 0.3).toFixed(1)}" y="${Math.min(yy, zero).toFixed(1)}" width="${Math.max(1, step * 0.6).toFixed(1)}" height="${Math.max(1, Math.abs(yy - zero)).toFixed(1)}" fill="${v >= 0 ? P.green : P.red}" opacity="0.55"/>`;
      });
      const dl = (arr, color) => {
        let d = ''; let started = false;
        xs.forEach((gi) => { const v = valAt(arr, gi); if (!isNum(v)) return; d += `${started ? 'L' : 'M'}${cx(gi).toFixed(1)},${my(v).toFixed(1)}`; started = true; });
        if (d) svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.5"/>`;
      };
      dl(macd, P.blue); dl(sig, P.amber);
    }
  }
  // x labels
  const labelCount = Math.min(6, vis.length);
  const labIdx = new Set();
  for (let k = 0; k < labelCount; k += 1) labIdx.add(start + Math.round((k / Math.max(1, labelCount - 1)) * (vis.length - 1)));
  for (const gi of labIdx) {
    svg += `<text x="${cx(gi)}" y="${H - 5}" text-anchor="${gi === start ? 'start' : gi === end - 1 ? 'end' : 'middle'}" font-size="10" fill="${P.text}" font-family="IBM Plex Mono, monospace">${esc(shortDateY(rows[gi].date))}</text>`;
  }
  // crosshair + markers
  svg += `<line class="cross-v" x1="0" x2="0" y1="${priceTop}" y2="${panBottom || volBottom}" stroke="${P.text}" stroke-dasharray="3 3" opacity="0"/>`;
  svg += `<line class="cross-h" x1="${x0}" x2="${x0 + pw}" y1="0" y2="0" stroke="${P.text}" stroke-dasharray="3 3" opacity="0"/>`;
  svg += `<rect class="hit" x="${x0}" y="${priceTop}" width="${pw}" height="${(panBottom || volBottom) - priceTop}" fill="transparent"/>`;
  svg += '</svg>';
  container.insertAdjacentHTML('beforeend', svg);
  const tip = attachTooltip(container);
  const svgEl = container.querySelector('svg');
  const cv = svgEl.querySelector('.cross-v'); const chh = svgEl.querySelector('.cross-h');
  const hit = svgEl.querySelector('.hit');
  const onMove = (ev) => {
    const rect = svgEl.getBoundingClientRect();
    const clientX = ev.touches?.[0]?.clientX ?? ev.clientX;
    const clientY = ev.touches?.[0]?.clientY ?? ev.clientY;
    const sx = (clientX - rect.left) * (W / rect.width);
    const gi = Math.max(start, Math.min(end - 1, Math.floor((sx - x0) / step) + start));
    const r = rows[gi];
    const x = cx(gi);
    cv.setAttribute('x1', x); cv.setAttribute('x2', x); cv.setAttribute('opacity', '0.45');
    const sy = (clientY - rect.top) * (H / rect.height);
    const priceAt = yMin + (1 - (sy - priceTop) / priceH) * (yMax - yMin);
    if (sy >= priceTop && sy <= priceBottom) { chh.setAttribute('y1', sy); chh.setAttribute('y2', sy); chh.setAttribute('opacity', '0.35'); } else chh.setAttribute('opacity', '0');
    const prev = gi > 0 ? rows[gi - 1].close : r.open;
    const chPct = prev ? ((r.close - prev) / prev) * 100 : 0;
    let extra = '';
    if (cfg.panel === 'rsi') {
      const v = valAt(ov.rsi14, gi);
      if (isNum(v)) extra += `<div class="tt-row"><span>RSI (14)</span><span>${num(v)}</span></div>`;
    } else if (cfg.panel === 'macd') {
      const m = valAt(ov.macd, gi); const s = valAt(ov.macdSignal, gi);
      if (isNum(m)) extra += `<div class="tt-row"><span>MACD</span><span>${num(m, 3)}</span></div><div class="tt-row"><span>Signal</span><span>${num(s, 3)}</span></div>`;
    }
    if (isNum(priceAt)) extra += `<div class="tt-row"><span>Cursor</span><span>${num(priceAt)}</span></div>`;
    tip.innerHTML = `<strong>${esc(shortDateY(r.date))}</strong>
      <div class="tt-row"><span>Open</span><span>${num(r.open)}</span></div>
      <div class="tt-row"><span>High</span><span>${num(r.high)}</span></div>
      <div class="tt-row"><span>Low</span><span>${num(r.low)}</span></div>
      <div class="tt-row"><span>Close</span><span>${num(r.close)}</span></div>
      <div class="tt-row"><span>Change</span><span class="${chPct >= 0 ? 'up' : 'down'}">${pct(chPct)}</span></div>
      <div class="tt-row"><span>Volume</span><span>${compactNum(r.volume)}</span></div>${extra}`;
    tip.classList.add('is-on');
    positionTip(tip, container, clientX, clientY);
  };
  const onLeave = () => { tip.classList.remove('is-on'); cv.setAttribute('opacity', '0'); chh.setAttribute('opacity', '0'); };
  hit.addEventListener('mousemove', onMove);
  hit.addEventListener('mouseleave', onLeave);
  hit.addEventListener('touchstart', onMove, { passive: true });
  hit.addEventListener('touchmove', onMove, { passive: true });
  hit.addEventListener('touchend', onLeave);
  // wheel zoom around centre
  container.onwheel = (ev) => {
    if (Math.abs(ev.deltaY) < 4) return;
    ev.preventDefault();
    zoomCandle(container, ev.deltaY > 0 ? 1.12 : 0.88);
  };
}

export function zoomCandle(container, factor) {
  const cfg = container.__candle;
  if (!cfg) return;
  const total = cfg.rows.length;
  let end = cfg.end ?? total; let start = cfg.start ?? Math.max(0, total - 62);
  const count = end - start;
  const next = Math.max(Math.min(total, 10), Math.min(total, Math.round(count * factor)));
  const center = (start + end) / 2;
  let ns = Math.round(center - next / 2); let ne = ns + next;
  if (ns < 0) { ns = 0; ne = next; }
  if (ne > total) { ne = total; ns = Math.max(0, ne - next); }
  updateCandle(container, { start: ns, end: ne });
}

export function resetCandle(container, bars = 62) {
  const cfg = container.__candle;
  if (!cfg) return;
  const total = cfg.rows.length;
  updateCandle(container, { start: Math.max(0, total - bars), end: total });
}

// ---------- Simple donut / allocation ----------
export function donutSvg(items, size = 132) {
  const total = items.reduce((s, it) => s + (it.value || 0), 0);
  if (!total) return '';
  const r = 50; const c = 2 * Math.PI * r;
  let offset = 0;
  let segs = '';
  items.forEach((it, i) => {
    const frac = (it.value || 0) / total;
    const len = frac * c;
    const color = it.color || SERIES_COLORS[i % SERIES_COLORS.length];
    segs += `<circle cx="66" cy="66" r="${r}" fill="none" stroke="${color}" stroke-width="16" stroke-dasharray="${len - 1.5} ${c - len + 1.5}" stroke-dashoffset="${-offset}" transform="rotate(-90 66 66)"/>`;
    offset += len;
  });
  return `<svg viewBox="0 0 132 132" width="${size}" height="${size}" role="img" aria-label="Allocation">${segs}<text x="66" y="63" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="Manrope, sans-serif">Allocation</text><text x="66" y="78" text-anchor="middle" font-size="11" fill="var(--text)" font-family="IBM Plex Mono, monospace">${items.length} holdings</text></svg>`;
}
