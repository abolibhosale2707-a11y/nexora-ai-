// Dynamic NSE company universe. Built from the official cm-market tool cm_get_equity_stocks,
// which returns at most 500 stocks per call, so we query every prefix (A-Z, 0-9) and merge.
// Cached to disk for 12 hours. Delisted or suspended scrips drop out of the live list naturally.
import { companyMeta, toNum } from './analysis.mjs';

const PREFIXES = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];
const CACHE_HOURS = 12;

export class Universe {
  constructor({ callEquity, log = console, dataDirStore }) {
    this.callEquity = callEquity; // (prefix) => cm_get_equity_stocks result
    this.log = log;
    this.dataDirStore = dataDirStore; // { read, write }
    this.items = [];
    this.updatedAt = null;
    this.building = null;
    this.error = null;
    this.names = {};
  }

  get ready() {
    return this.items.length > 0;
  }

  loadFromDisk() {
    try {
      const saved = this.dataDirStore.read();
      if (saved?.items?.length) {
        this.items = saved.items;
        this.updatedAt = saved.updatedAt;
        this.names = saved.names || {};
        return true;
      }
    } catch (error) {
      this.log.warn?.('[universe] disk cache read failed:', error.message);
    }
    return false;
  }

  isFresh() {
    if (!this.items.length || !this.updatedAt) return false;
    return Date.now() - Date.parse(this.updatedAt) < CACHE_HOURS * 3600 * 1000;
  }

  recordNames(map) {
    let changed = false;
    for (const [symbol, name] of Object.entries(map || {})) {
      if (name && this.names[symbol] !== name) {
        this.names[symbol] = name;
        changed = true;
      }
    }
    if (changed && this.ready) this.persist();
  }

  persist() {
    try {
      this.dataDirStore.write({ items: this.items, updatedAt: this.updatedAt, names: this.names });
    } catch (error) {
      this.log.warn?.('[universe] disk cache write failed:', error.message);
    }
  }

  async build() {
    if (this.building) return this.building;
    this.building = (async () => {
      this.error = null;
      const started = Date.now();
      const bySymbol = new Map();
      let failed = 0;
      for (const prefix of PREFIXES) {
        if (this._stop) break;
        try {
          const res = await this.callEquity(prefix);
          for (const row of res?.stocks || []) {
            const symbol = String(row.symbol || '').trim().toUpperCase();
            if (!symbol || bySymbol.has(symbol)) continue;
            if (!['EQ', 'BE', 'BL', 'BT', 'IL', 'IQ'].includes(row.series)) continue;
            const meta = companyMeta(symbol, this.names);
            bySymbol.set(symbol, {
              symbol,
              name: meta.name,
              sector: meta.sector,
              industry: meta.industry,
              series: row.series || 'EQ',
              price: toNum(row.lastTradedPrice, null),
              changePct: toNum(row.perChange, null),
              open: toNum(row.openPrice, null),
              high: toNum(row.highPrice, null),
              low: toNum(row.lowPrice, null),
              prevClose: toNum(row.preClosePrice, null),
              volume: toNum(row.volume, null),
              valueCr: toNum(row.value, null),
              high52w: toNum(row.fiftyTwoWeekHigh, null),
              low52w: toNum(row.fiftyTwoWeekLow, null),
              change30dPct: toNum(row.perChange30d, null),
              asOf: row.latestTimestamp || null,
            });
          }
        } catch (error) {
          failed += 1;
          this.log.warn?.(`[universe] prefix ${prefix} failed: ${error.message}`);
        }
      }
      if (bySymbol.size < 50) {
        throw new Error(`NSE returned only ${bySymbol.size} equity symbols; universe build failed.`);
      }
      // Apply harvested names and metadata again in case they arrived after the build started.
      for (const item of bySymbol.values()) {
        const meta = companyMeta(item.symbol, this.names);
        item.name = meta.name;
        item.sector = meta.sector;
        item.industry = meta.industry;
      }
      this.items = [...bySymbol.values()].sort((a, b) => a.symbol.localeCompare(b.symbol));
      this.updatedAt = new Date().toISOString();
      this.persist();
      this.log.log?.(`[universe] built ${this.items.length} NSE equity symbols in ${((Date.now() - started) / 1000).toFixed(1)}s (${failed} prefix failures)`);
      return this.items;
    })();
    try {
      return await this.building;
    } catch (error) {
      this.error = error.message;
      throw error;
    } finally {
      this.building = null;
    }
  }

  async ensure() {
    if (this.isFresh()) return this.items;
    if (this.building) return this.building;
    // Disk items exist but are old: serve old items and refresh in the background.
    if (this.items.length) {
      this.build().catch(() => {});
      return this.items;
    }
    return this.build();
  }

  stop() {
    this._stop = true;
  }

  search({ q = '', sector = '', page = 1, pageSize = 50, sort = 'symbol', order = 'asc' } = {}) {
    const query = String(q || '').trim().toLowerCase();
    const sectorFilter = String(sector || '').trim().toLowerCase();
    let rows = this.items;
    if (sectorFilter) rows = rows.filter((r) => (r.sector || '').toLowerCase() === sectorFilter);
    if (query) {
      rows = rows.filter((r) =>
        r.symbol.toLowerCase().includes(query)
        || (r.name || '').toLowerCase().includes(query)
        || (r.sector || '').toLowerCase().includes(query)
        || (r.industry || '').toLowerCase().includes(query));
      const starts = (v) => (String(v || '').toLowerCase().startsWith(query) ? 0 : 1);
      rows = rows.slice().sort((a, b) => starts(a.symbol) - starts(b.symbol) || starts(a.name) - starts(b.name) || a.symbol.localeCompare(b.symbol));
    } else {
      const dir = order === 'desc' ? -1 : 1;
      const key = ['price', 'changePct', 'volume', 'valueCr', 'change30dPct'].includes(sort) ? sort : 'symbol';
      rows = rows.slice().sort((a, b) => {
        if (key === 'symbol') return dir * a.symbol.localeCompare(b.symbol);
        return dir * ((toNum(a[key], -Infinity)) - (toNum(b[key], -Infinity)));
      });
    }
    const total = rows.length;
    const size = Math.min(Math.max(Number(pageSize) || 50, 1), 200);
    const totalPages = Math.max(1, Math.ceil(total / size));
    const current = Math.min(Math.max(Number(page) || 1, 1), totalPages);
    return {
      total, page: current, pageSize: size, totalPages,
      items: rows.slice((current - 1) * size, current * size),
      updatedAt: this.updatedAt,
    };
  }

  sectors() {
    const counts = new Map();
    for (const item of this.items) {
      const key = item.sector || 'Unclassified';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return [...counts.entries()].map(([sector, count]) => ({ sector, count })).sort((a, b) => b.count - a.count);
  }
}
