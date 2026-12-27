# NEXORA AI — AI-Powered NSE Market Intelligence

**Tagline: INTELLIGENCE BEYOND MARKETS**

NEXORA AI is a premium, responsive, AI-powered NSE stock market intelligence platform. It runs on **official NSE MCP data only** — no simulated prices, no invented news, no fake fallback quotes. Every price, indicator and answer is grounded in the two official NSE MCP servers and labelled with its data timestamp.

This is an upgrade of the existing NSE stock agent project. The working parts were preserved: the Node.js backend, the static HTML/CSS/JS frontend, the official `@modelcontextprotocol/sdk` MCP integration, the signal engine, the assistant router and the `.mcp.json` file. The project was not rewritten into an unrelated stack.

![NEXORA AI Home Dashboard](docs/nexora-home.png)

| Watchlist (saved on the server) | AI Analysis hub |
|---|---|
| ![Watchlist](docs/nexora-watchlist.png) | ![AI Analysis](docs/nexora-ai-analysis.png) |
| **Stock Analyzer** | **NEXORA AI Assistant** |
| ![Analyzer](docs/nexora-analyzer.png) | ![Assistant](docs/nexora-assistant.png) |
| **AI Signals** | **Market Heatmap** |
| ![Signals](docs/nexora-signals.png) | ![Heatmap](docs/nexora-heatmap.png) |
| **Stock Screener** | **Backtesting** |
| ![Screener](docs/nexora-screener.png) | ![Backtest](docs/nexora-backtest.png) |
| **Virtual Portfolio** | **Profile & notifications menus** |
| ![Portfolio](docs/nexora-portfolio.png) | ![Profile menu](docs/nexora-home-profile.png) |

Mobile (390 × 844 / 360 × 760): [home](docs/nexora-mobile-home.png) · [home in मराठी](docs/nexora-mobile-home-mr.png) · [discover stocks](docs/nexora-mobile-home-stocks.png) · [watchlist](docs/nexora-mobile-watchlist.png) · [AI Analysis](docs/nexora-mobile-ai.png) · [profile menu](docs/nexora-mobile-profile.png) · [analyzer](docs/nexora-mobile-analyzer.png) · [assistant](docs/nexora-mobile-assistant.png)

---

## 0. Dashboard redesign (clean, minimal, premium fintech) + English / मराठी

The whole dashboard was redesigned a second time for a calmer, more spacious, Groww-inspired look with NEXORA AI's own identity (blue accent, original logo; no Groww branding, logo or assets are used). English and Marathi (मराठी) are now supported across the application.

**Layout and style**

- **Light, clean base:** soft off-white page (`#f6f8fb`), white cards, subtle 1px borders, soft shadows, 18px radius, generous spacing between sections, and at most two cards side by side (single column on phones). Dark theme is still available from the profile menu, top bar or Settings.
- **Typography:** Inter for the interface and numbers, Noto Sans Devanagari for Marathi, IBM Plex Mono for technical tables. Bold is reserved for prices, values and headings; page titles are 22–26px (no oversized headings).
- **Compact header:** NEXORA AI logo/brand, one clean stock search bar, refresh, theme, "Ask NEXORA", notifications, language (🌐), settings and profile icons. On mobile the brand and icons stay on row 1 and the search bar drops to row 2.
- **Bottom navigation (7 items):** Home, Stocks, Watchlist, Portfolio, AI Analysis, Advanced Scanner, Backtesting — fixed bottom bar on mobile/tablet and a floating dock on desktop. The sidebar keeps all 16 pages.
- **Home, simplified:**
  - Greeting and session status with the final-close pill and an "Ask NEXORA AI" button.
  - **Five index cards only** — NIFTY 50, NIFTY BANK, NIFTY NEXT 50, NIFTY IT, NIFTY AUTO — each showing only name, value, percentage change and points change (green/red). SENSEX/FMCG cards, sparklines, OHLC lines and descriptions were removed.
  - Nifty 50 trend chart (1M/3M, 1W–1Y returns) and Market pulse (AI signal, Marathi summary in Marathi mode, breadth, A/D ratio, India VIX, Nifty P/E, 52-week highs/lows).
  - Top gainers & losers (NIFTY 50 / all securities), Most active stocks, Your watchlist strip, and Discover stocks with search, filter chips and consistent-size stock cards (logo, name, symbol, sector, price, change, RSI/tilt, watchlist star).
  - Removed from Home to cut clutter: AI features grid, popular sectors, trending stocks and quick-link row — all of these still exist on their own pages.
- **Watchlist page:** add by search with suggestions, quick-add chips, consistent cards with price/change/OHLC, Analyze / Set alert / Compare actions, saved on the server (`data/watchlist.json`, limit 20).
- **Watchlist star on cards:** add/remove instantly from Home and Watchlist.

**Language selector (English + मराठी)**

- A 🌐 button sits in the top bar next to the notifications, settings and profile icons. Its menu offers **English** (default) and **मराठी**. The choice is saved in the browser (`localStorage: nexora-lang`) and restored on the next visit; the active language is marked with a tick.
- Switching is instant and does not reload the page. New pages (Home, Watchlist, AI Analysis, Assistant) are re-rendered in the new language; existing pages are translated in place through the dictionary engine in `public/js/i18n.js` and `public/i18n/mr.json` (about 680 phrases plus pattern rules for sentences with live numbers).
- **Translated:** navigation and bottom bar, top-bar menus and tooltips, dashboard headings, index and section labels, stock cards, filters, screener labels and sort options, table headers, indicator names/explanations, signal labels, risk/backtest/portfolio/alerts/news help text and notes, loading/empty/error messages and toasts, AI Assistant welcome message, suggestions, follow-up chips and answers.
- **Never translated:** stock symbols, company names, NSE/bhavcopy terminology, indicator abbreviations (RSI, MACD, SMA, EMA, ATR, VWAP, P/E), numbers, currency values and dates.
- **Marathi layout:** Devanagari falls back to Noto Sans Devanagari, letter-spacing/tiny uppercase styles are relaxed, line-height is increased, and bottom-nav labels fit on one line at 390px and 360px widths without horizontal scrolling or overlap.
- **Coverage limit (honest):** long sentences generated from live data inside legacy pages (for example some analyzer/news descriptions and NSE event headlines) may stay in English in Marathi mode when the sentence is not in the dictionary. Headings, labels, controls and the main help/description text of every page are translated. The Market pulse summary on Home is fully Marathi (built from the same data).

**AI Assistant in both languages**

- The Assistant page sends the selected language with every question (`POST /api/ask` now accepts `lang: "en" | "mr"`).
- Marathi questions are understood directly (Devanagari keywords for stock analysis, comparison, bullish/bearish scan, unusual volume, index analysis, market trend, movers, indicator explanations, help and buy/sell advice refusal), and English questions also work while Marathi is selected — the answer is always written in the selected language.
- Guided mode now has a complete Marathi writer (`lib/assistant-mr.mjs`) covering stock analysis, stock comparison tables, bullish/bearish scan lists, unusual-volume scan, index analysis, market/movers summaries, indicator explanations (RSI, MACD, SMA, EMA, Bollinger Bands, ATR, VWAP, moving averages, support/resistance), help and error messages. Marathi answers use the same grounded NSE numbers, with Marathi follow-up chips and a Marathi disclaimer. The optional AI (LLM) writer is also instructed to answer in Marathi when Marathi is selected.
- Stock symbols like RELIANCE, TCS, INFY and index names like NIFTY 50 / BANK NIFTY are used as-is inside Marathi answers.

**Preserved:** every route, API, NSE MCP call, indicator, chart, alert, backtest, portfolio, screener, CSV export and assistant feature still works. No fake or unverified data was added anywhere.

New files in this pass: `public/js/i18n.js`, `public/i18n/mr.json`, `lib/assistant-mr.mjs`.

| Home in मराठी | Marathi AI Assistant |
|---|---|
| ![Home Marathi](docs/nexora-home-mr.png) | ![Assistant Marathi](docs/nexora-assistant-mr.png) |

---

## 1. What existed before, and what changed

The existing project was inspected first. Its stack was:

- **Backend:** Node.js (v24) HTTP server, no framework, `@modelcontextprotocol/sdk` 1.32.3 as the only dependency. No Python backend and no database existed.
- **Frontend:** static HTML/CSS/JS with hand-drawn SVG charts, no build step.
- **NSE integration:** `cm-market` (`https://mcp.nseindia.in/cmmkt/mcp`) for delayed intraday snapshots and `nse-bhavcopy` (`https://mcp.nseindia.in/bhavcopy/cm/mcp`) for end-of-day data. Both official, both without an API key.
- **State:** in-memory cache only. No portfolio, alerts, screener, heatmap, comparison, backtest, news or company database existed.

Why this architecture was kept: NSE's MCP endpoints block browser calls (CORS), the optional AI key must stay server-side, the alert scheduler and portfolio need a long-running server, and the browser app must not hold secrets. The frontend is still plain HTML/CSS/JS with SVG charts, so no build step or framework change was needed. **No major architecture change was made;** the same server and MCP wrapper were extended.

Brand was changed from the old working name to **NEXORA AI** throughout the app, package, probe, README and UI. The original `.mcp.json` integration was preserved unchanged.

---

## 2. Live verification of the NSE MCP connection

Checked again on **27 December 2026 between 14:42 and 16:50 IST** with `npm run probe` and real API/browser requests.

| Server | Endpoint | Result on 27 Dec 2026 |
|---|---|---|
| `cm-market-mcp` v1.0.0 | `https://mcp.nseindia.in/cmmkt/mcp` | **PASS** — **18 tools**; NIFTY 50 25,280.40 (−0.96%), NSE timestamp `24-Dec-2026 15:40:00`; RELIANCE ₹1,228.80 (−0.50%) |
| `nse-bhavcopy-redis-mcp` v1.0.0 | `https://mcp.nseindia.in/bhavcopy/cm/mcp` | **PASS** — **25 tools**; closes RELIANCE ₹1,228.80, TCS ₹2,474.90, HDFCBANK ₹859.80 on **2026-12-24**; history 2021-12-27 → 2026-12-24 |

### Is the data real-time?

**No. Never present it as real-time.**

- NSE documents `cm-market` as near real time but **delayed by 1–3 minutes** during market hours.
- `nse-bhavcopy` is **end-of-day** data.
- 27 December 2026 was a **Sunday**, so the newest data was the **final close of Thursday, 24 December 2026**. The app therefore shows **“Final close · 24 Dec 2026”**, not “live”.
- Live intraday behaviour during market hours was **not tested**.
- NSE can return `502`, `504` or time out for 1–2 minutes. The backend caches answers, retries once and serves the last cached copy with a warning when a refresh fails.

---

## 3. What was implemented

| # | Requirement | Status | Where / notes |
|---|---|---|---|
| 1 | Brand identity — NEXORA AI, tagline, logo | **Done** | `public/logo.svg`, `public/favicon.svg`; used in splash/loading screen, sidebar, top bar, assistant, mobile, browser title `NEXORA AI | NSE Market Intelligence`. No login screen exists (single-user tool, no accounts requested), so no login logo is used. |
| 2 | Premium UI, Groww-inspired light home + dark theme | **Done** | Clean white/light home dashboard by default (see section 0), deep navy dark theme still available; Manrope + IBM Plex Mono; responsive sidebar, top bar and bottom navigation; theme toggle (saved in browser). |
| 3 | Complete NSE stock database | **Done (with limits)** | Built live from `cm_get_equity_stocks` for prefixes A–Z and 0–9: **3,183 NSE equity symbols**. Names and sectors are shown for the NEXORA classified list (~41 names); NSE MCP has no per-stock name/sector field for the rest. Delisted/suspended scrips drop out of the live list; search filters stale NSE symbols older than 14 days. |
| 4 | Global smart search | **Done** | Prominent top-bar search “Search stocks, companies, sectors...” with autocomplete (↑ ↓ Enter Esc, `/` shortcut), recent searches, popular stocks, filters (all/symbol/name/sector); results open the Stock Analyzer. Discover section on Home adds its own stock/company/sector search with filters. |
| 5 | Main dashboard (redesigned) | **Done** | Groww-inspired Home: index cards (NIFTY 50 with sparkline, SENSEX marked unavailable with explanation, BANK, NEXT 50, IT, AUTO, FMCG), Nifty chart, market pulse, top gainers/losers, most active, trending stocks, popular sectors, watchlist strip, discover stock cards, AI features section, quick links. Timestamps and source shown. |
| 6 | Professional stock analyzer | **Done (timeframes limited)** | Quote, OHLC, volume, 52-week range, VWAP (latest session), ATR, volatility, returns, beta, relative strength, corporate actions. Indicators: RSI 14, MACD 12/26/9, SMA 20/50/100/200, EMA 9/21/50, Bollinger (20, 2σ), ATR 14, VWAP, volume analysis. Interactive candlesticks with overlay, RSI/MACD panel, zoom (+/−, wheel, reset), hover tooltip. **Timeframes: Daily, Weekly, Monthly only** — NSE MCP has no intraday candles. |
| 7 | AI stock analysis engine | **Done (rule-based)** | Overall Trend, Technical Analysis, Bullish Factors, Bearish Factors, Risk Assessment, Support & Resistance, Summary, plus 8 weighted checks that each explain why. Optional LLM wording is separate. |
| 8 | Advanced screener | **Done (with limits)** | Filters: price, RSI, day change, volume multiple, sector, tilt, SMA trend, EMA trend, MACD trend, breakout, unusual volume. Sort + CSV export. **Market cap filter is disabled** — NSE MCP gives no per-stock market cap. Universe = NEXORA liquid scan (41–44 stocks), not all 3,183. |
| 9 | Interactive heatmap | **Done** | Sector tiles, Nifty movers + watchlist + most active tiles, and liquid-universe tiles. Green/red/grey by move. Click any stock tile → analyzer. |
| 10 | Interactive watchlist + virtual portfolio | **Done** | **Watchlist:** saved on the server (`data/watchlist.json`), add/remove on Home cards and on the Watchlist page, used by the dashboard and scan universe. **Portfolio:** Paper BUY/SELL, qty, price, date; average-cost method; cash, invested, value, realised and unrealised P/L, allocation donut, value chart, holdings and transaction ledger. Stored server-side in `data/portfolio.json`. **Virtual only — no real orders.** |
| 11 | Smart price alerts | **Done** | Conditions: price above/below, daily % rise/fall, RSI above/below, MACD crossover (bull/bear), SMA 20/50 crossover (bull/bear), unusual volume. **Real backend scheduler** runs every 60 s (configurable); triggered alerts move to history with timestamps. UI shows scheduler state and warns when monitoring is off. |
| 12 | Stock comparison | **Done** | Up to 4 stocks; 28-row metric table, 6M return/drawdown ranking (`compare_stocks`), normalised 3-month chart. Market cap/P/E/P/B cells stay empty with a note. |
| 13 | Strategy backtesting | **Done** | RSI (14, 30/70), MACD crossover, SMA 20/50 crossover, EMA 9/21 crossover. Real daily history (6–36 months, paged 3 months per MCP call). Costs and slippage per side, fills at next open (no look-ahead), total return, benchmark, CAGR, trades, win rate, max drawdown, profit factor, equity curve, trade list, CSV export, limitations. |
| 14 | Market news & events | **Partially done (data limit)** | **NSE MCP has no news feed.** The page shows real NSE corporate actions (dividends, splits, bonuses with ex-dates) and factual market events (52-week highs/lows, sector leaders/laggards, session summary), with source, timestamp and an NSE link. **No headlines or sentiment are invented**; sentiment is marked "not rated". |
| 15 | NEXORA AI Assistant | **Done (AI mode untested)** | Guided mode answers from real NSE MCP tool calls for stock, index, market, movers, comparison, bullish/bearish scan, unusual volume and indicator explanations. Shows data date, mode and tools used. Optional AI mode via any OpenAI-compatible key. |
| 16 | Navigation | **Done** | Sidebar keeps the 14 pages (Overview/Home, All NSE Stocks, Smart Search, Stock Analyzer, AI Signals, Stock Screener, Market Heatmap, Stock Comparison, My Portfolio, Price Alerts, Backtesting, Market News, NEXORA AI Assistant, Settings). A fixed bottom navigation adds Home, Stocks, Watchlist, Portfolio and AI Analysis; Watchlist (`#/watchlist`) and AI Analysis (`#/ai`) are new pages. |
| 17–18 | Architecture, data reliability | **Done** | Existing Node + static frontend kept; secure env; validation; logging; cache; rate limiting; stale-cache warnings; empty/error/loading states; indicators never computed without enough data. |
| 19 | Fix existing bugs first | **Done** | Listed in section 6. |
| 20 | Responsive & mobile | **Done** | Tested at 1440×1000 and 390×844: no page overflow on any of the 14 pages; off-canvas sidebar, responsive charts and tables. |
| 21 | Security & performance | **Done** | Per-IP rate limits (240 req/min general, 30/min for assistant), body size limits, symbol/number validation, security headers, optional CORS allow-list, JSON atomic store, pagination, caching, no secrets in frontend. |
| 22 | Deployment & hosting | **Prepared, not deployed** | Split hosting ready: Vercel serves `public/` (`vercel.json`), Render runs the backend (`render.yaml`: Node web service, persistent disk at `/data`, env vars), CORS allow-list with wildcard support (`https://*.vercel.app`), frontend→backend address in `public/config.js`, beginner steps in section 11. **No live deployment was made** — it needs your own GitHub, Render and Vercel accounts. Cross-origin calls were tested locally. |
| 23 | Final testing & deliverables | **Done** | Section 5, 7, 8, 9 and 10. |

---

## 4. NSE MCP tools used

### `cm-market` (delayed intraday snapshots)

| Tool | Used for |
|---|---|
| `cm_get_market_wrap` | Overview benchmark, VIX, 52-week extremes, market signal context |
| `cm_get_live_indices` | NIFTY 50, BANK, NEXT 50, IT, AUTO, FMCG and ~21 sectoral indices |
| `nse_get_market_movers` | Top gainers/losers (NIFTY and all securities) |
| `cm_get_stock_quote` | Latest stock quote and NSE timestamp (analyzer, assistant, alerts) |
| `cm_get_equity_stocks` | Full NSE equity company list (prefix sweeps A–Z, 0–9) |
| `cm_get_index_quote` | Index quote fallback in index analysis |
| `cm_get_data_status` (in probe) | Freshness check during `npm run probe` |

### `nse-bhavcopy` (end-of-day history)

| Tool | Used for |
|---|---|
| `get_stock_history` | Daily OHLCV (3 months per call; paged for weekly/monthly candles, backtests, scan, alerts) |
| `get_bulk_quote` | Watchlist, portfolio prices, scan quotes |
| `get_index_history` | Nifty 50 chart, index trend |
| `get_index_performance` | Nifty 50 / index multi-period returns and 52-week range |
| `get_index_valuation` | Nifty 50 P/E, P/B and dividend-yield context |
| `get_market_breadth` | Advances/declines/unchanged and A/D ratio |
| `get_market_mood` | India VIX percentile |
| `get_top_by_volume` | Most active by turnover |
| `moving_average` | SMA 50, 100, 200 |
| `get_52_week_high_low` | 52-week range and position |
| `get_price_performance` | 1W/1M/3M/6M/1Y returns |
| `get_stock_vs_index` | Relative strength, beta, correlation vs Nifty 50 |
| `get_volatility` | 30-day annualised volatility |
| `get_corporate_actions` | Analyzer events, news/events page |
| `compare_stocks` | Comparison ranking (6-month return and drawdown) |
| `search_symbols` | NSE symbol search in global search |
| `get_index_movers` / `nse_lookup_symbol` / `get_ltp_by_date` / `get_volume_analysis` / `get_index_snapshot` / `get_top_movers` / `compare_indices` / `get_cache_status` / `get_index_performance` | Available; not all are used by the UI. `get_volume_analysis` and `get_top_movers` were tested during inspection. |

---

## 5. Data sources and freshness limits

- **Source:** official NSE MCP servers only — `cm-market` and `nse-bhavcopy`. No Yahoo, NSE scraping or third-party data.
- **Timestamps:** the dashboard shows “Final close” or “Delayed intraday” with the session date and the NSE quote timestamp. The assistant shows the data date and the tools used.
- **Not available from NSE MCP (and therefore not shown or invented):**
  - Intraday candles (5m, 15m, 30m, 1h) → timeframes limited to daily/weekly/monthly; weekly/monthly are aggregated from daily data.
  - Per-stock market capitalisation, P/E, P/B, dividend yield.
  - Per-stock sector/industry for all companies (only the NEXORA classified list has labels).
  - Company names for all 3,183 symbols (only classified/popular names; NSE's symbol search is ticker-based).
  - Order book, FII/DII flows, delivery data, news headlines, announcements, earnings calendar.
- **Adjusted prices:** NSE history is **not adjusted** for splits and bonuses. The analyzer flags split/bonus corporate actions and the backtester lists this as a limitation.
- **Universe scan:** AI Signals and Screener scan a liquid universe (watchlist + 40 popular NSE heavyweights + today's Nifty movers, capped at 44, ~41–42 scanned successfully). It is **not** all 3,183 listed companies; the UI and assistant state this.
- **Usage terms:** NSE's MCP page says the data is for information and learning, not commercial use, and must not be used to train or fine-tune AI models. Read [nseindia.in/nse-mcp](https://www.nseindia.in/nse-mcp) and NSE's Terms of Use before any public or commercial deployment. NSE does not endorse this app.

---

## 6. Bugs fixed

Bugs found in the inherited app and fixed during this upgrade:

1. **Empty charts / missing market data on open** — dashboard and stock routes now show skeleton loaders, then clear error boxes with a retry button, or a stale-cache warning. A single optional tool failure (sector list, mood, valuation, watchlist) no longer blanks the page.
2. **Bollinger overlay drew an invalid SVG path** (`L` before `M`) → fixed; band fill renders cleanly.
3. **Comparison 6-month ranking was empty** — cached result wrapper was read without `.value` → fixed; ranking now returns rows, best and worst performer.
4. **Portfolio showed ₹0 holdings value** — live quotes were read from a `Map` with object indexing → fixed; current price, value, unrealised P/L and performance chart now populate.
5. **Screener page crashed** — CSV export button lookup was scoped to the wrong element → fixed.
6. **Rapid navigation dropped pages** — router ignored hash changes while a slow page (news) was loading → now queues the latest navigation.
7. **Unusual volume list was always empty** at the original 2× threshold on the latest session → threshold aligned with the app's own 1.5× heavy-volume rule; labels and assistant text updated.
8. **Scan data date** in the assistant showed the scan time instead of the market data date → fixed.
9. **Oversized inline icons** in quick-action cards and cramped KPI ring on mobile → fixed with icon sizing rules.
10. **Data honesty fixes from the original build that were preserved:** official MCP SDK handshake (raw JSON-RPC did not list tools), soft-error detection (`{error:...}` inside HTTP 200), retry + stale cache fallback, stale-symbol filtering in search, missing-indicator handling (shown as “—”, never guessed).

---

## 7. Testing report

Performed on 27 December 2026 (Sunday; market closed, newest data 24 Dec 2026 final close).

**Passed**

- `npm run check` — syntax check of server, all `lib/*.mjs`, `public/js/*.js` modules.
- `npm run probe` — both NSE MCP servers PASS (18 + 25 tools, live NIFTY 50, RELIANCE and bhavcopy data).
- API smoke tests (all HTTP 200):
  - `/api/health` — `ok: true`, 2 servers, 43 tools, scheduler running.
  - `/api/dashboard` — 6 indices, 21 sectors, movers, breadth, valuation, no warnings.
  - `/api/companies` — 3,183 equity symbols built from NSE in 13.8 s; sector filter and pagination work.
  - `/api/search` — popular + universe + NSE symbol search results.
  - `/api/stock/RELIANCE` — quote, 3-month history, SMA 50/100/200 (SMA 200 official 1,309.19), RSI 30.25, MACD, EMA, Bollinger, ATR, VWAP, volatility, support/resistance, corporate actions, 8 signals, full analysis report.
  - `/api/stock/RELIANCE/candles?timeframe=weekly` — 52 weekly candles from 244 daily rows.
  - `/api/compare?symbols=TCS,INFY,RELIANCE` — 3 stocks, ranking and normalised chart data.
  - `/api/signals` — 42 symbols scanned (41–42 rows; `TATAMOTORS` not found by NSE on the check date, reported as skipped), 9 Bullish / 19–20 Bearish / 13 Neutral, 1 unusual-volume name (PAYTM 1.97×).
  - `/api/backtest` — RSI 12M on TCS: 244 days, 2 trades, +12.00% vs buy & hold −23.88%; MACD 12M: 7 trades, 42.9% win rate; SMA 12M: −6.4%; benchmark series present.
  - `/api/portfolio` — empty state; BUY 5 TCS @ ₹2,400 and SELL 2 @ ₹2,500 produced realised P/L +₹200, unrealised P/L +₹224.70 on the remaining 3, 60-point performance curve, then reset. BUY 10 RELIANCE @ ₹1,200 marked to ₹1,228.80 (+₹288) with allocation and chart.
  - `/api/alerts` — validation rejects bad symbols/conditions; created TCS price-above alert; scheduler was running; “Check now” triggered it and wrote history with price and data timestamp; delete/re-arm/clear tested; test records cleared.
  - `/api/news` — 2 real corporate actions + 11 factual events from the session.
  - `/api/settings`, `/api/cache/clear`.
  - `/api/ask` — intents verified: stock (`Analyze RELIANCE.`), compare (`Compare TCS and INFY.`), bullish scan (`Show NIFTY 50 bullish stocks.`), unusual volume, explain indicators, index (`Analyze BANK NIFTY.`), market trend, movers, advice refusal (`Should I buy RELIANCE?`). Each returned grounded answers with tools and data date.
- Browser (Chromium, Playwright) at **1440×1000** and **390×844**:
  - All 14 pages load with no console errors, no error boxes and no horizontal page overflow (mobile: 0 px overflow beyond the 9 px scrollbar offset).
  - Global search: typed “Infosys”, Enter opened `#/analyzer/INFY` with title `NEXORA AI | INFY — Stock Analyzer`.
  - Analyzer: candlestick chart draws, hover tooltip shows OHLC, change, volume, RSI; weekly switch drew 105 SVG rects and disabled daily-only overlays; Bollinger/MACD overlay switch works; zoom buttons work.
  - Screener: 41 rows initially; RSI ≥ 55 → 6 rows (all RSI values ≥ 55); Bullish filter → 9 rows; reset works; CSV export built from filtered rows.
  - Comparison: default TCS vs INFY rendered 28 metric rows, ranked table and chart.
  - Portfolio: buy/sell flow, KPIs, holdings, allocation donut, value chart.
  - Alerts: create → active → check now → triggered + history; scheduler status shown.
  - Backtest: MACD 12M on TCS rendered 4 KPI cards, 7 trades, equity vs buy-and-hold chart.
  - News/Settings: corporate actions, events, server status, configuration, actions.
  - Assistant: suggestion chips, typed questions, markdown table answer for “Compare TCS and INFY.”, metadata line “Guided answer | Data: 24 Dec 2026 | 8 NSE tools …”.
  - Theme: switched dark → light → dark; light theme renders and persists.
  - Mobile: off-canvas menu opens, overlay shows, navigation closes it and renders Analyzer; overview, analyzer, portfolio and assistant render at 390 px with no overflow.

**Home redesign checks (27 Dec 2026, after the redesign)**

- `npm run check` passes for `home.js`, `watchlist.js`, `ai.js`, `app.js`, `pages.js` and the backend.
- Watchlist API: `GET /api/watchlist` returns 8 symbols with quotes and sectors; `POST` add `BEL` → 9 saved with quote, remove → 8 saved; invalid symbol rejected with HTTP 400; `data/watchlist.json` written atomically; dashboard watchlist and scan universe use the saved list.
- Home (1440 × 1000, light default after clearing the saved theme): theme `light`, body background `rgb(245, 247, 250)`, white cards, no page overflow, no console errors; 7 index cards (NIFTY 50 with sparkline, SENSEX marked “Not in NSE data”, 5 more NSE indices); Nifty chart renders; 5 return tiles; 12 mover rows with 6 gainers and 6 losers; 12 sector tiles; 6 trending rows; 8 watchlist strip items; 12 discover cards (42 scanned, “Show all 42”); 6 NEXORA AI cards; AI focus snapshot for RELIANCE (RSI 30.25, MACD −21.57 bearish, EMA 9/21, VWAP ₹1,227.85); buy/sell mix Bullish 9 / Bearish 20 / Neutral 13 with SUNPHARMA strongest bullish; bottom dock with 5 items, Home active.
- Home interactions: Gainers filter returned 8 cards, all with positive change; search “bank” returned State Bank of India; search “zzzzzz” showed the empty state; watchlist star added PAYTM (strip 8 → 9, star filled, toast “PAYTM added to your watchlist.”) and removing it from the strip returned to 8; card links open `#/analyzer/<symbol>`.
- Top bar menus: profile menu opens with guest card, theme buttons and links; notifications menu shows “Alert scheduler running · checks every 60s” and 0 active alerts, no badge; theme switch via top bar works and persists.
- Watchlist page: bottom nav opens `#/watchlist` with 8 cards, 8 quick-add chips, no overflow; typing “Tata Motors” showed suggestion TATAMOTORS (Automobile), clicking added it (9 cards, toast) and it was removed again from the API for cleanup.
- AI Analysis page (`#/ai`): bottom nav opens it with 3 data cards, 8 indicator tiles in 2 columns, 4 market-signal checks, Bullish 9 / Bearish 20 / Neutral 13 with top names, 8 toolkit cards; no errors, no overflow.
- Mobile 390 × 844: top bar 107 px with brand + bell/settings/profile on row 1 and the 42 px search bar on row 2; index grid 2 columns; bottom navigation fixed at the bottom (71 px, 5 items); no horizontal overflow on Home, Watchlist, AI Analysis or any of the 14 existing sidebar pages (stocks, search, analyzer, signals, screener, heatmap, compare, portfolio, alerts, backtest, news, assistant, settings); mobile menu opens/closes; profile menu fits inside the 390 px width; Portfolio and Assistant load correctly when opened directly.
- Existing pages regression: all 16 routes load at 1440 px in light theme with no error boxes and no overflow; Analyzer draws 121 candle rects and 16 indicator cards; theme toggle switches light → dark → light and keeps data.

**Redesign + bilingual checks (27 Dec 2026, final pass)**

- `npm run check` passes (includes `i18n.js` and `assistant-mr.mjs`); home shows exactly the 5 required index cards with name/value/%/points only; bottom navigation has 7 items (Home, Stocks, Watchlist, Portfolio, AI Analysis, Advanced Scanner, Backtesting) and highlights the right item on Home, Stocks, Watchlist, Portfolio, AI Analysis, Advanced Scanner and Backtesting.
- Responsive: 1440×1000 no horizontal overflow on all 16 routes; 390×844 and 360×760 no page overflow on Home, Watchlist, Portfolio, AI Analysis, Advanced Scanner, Stocks, Backtesting, Alerts, Assistant and Settings; the 5 index cards give 2+2+1 (last card full width) on phones, stock cards are equal size (119px tall on desktop), Marathi bottom-nav labels fit on one line at 360px, and wide tables scroll inside their own containers.
- Marathi: switching via 🌐 translates the sidebar, bottom bar, header, Home sections, Watchlist, AI Analysis, Portfolio, Screener, Signals, Heatmap, Alerts, Settings, Search, Stocks and AI Assistant; switching back to English restores everything; the choice survives a reload (`localStorage` = `mr`). No console errors on any tested route in either language.
- Assistant API (`POST /api/ask`): Marathi stock analysis (`RELIANCE चे विश्लेषण करा.`), comparison (`TCS आणि INFY ची तुलना करा.`), market trend, bullish scan, unusual volume, bank NIFTY index analysis, RSI/MACD explanation, advice refusal and help all returned Marathi answers with the same NSE figures; English questions with `lang: "mr"` also returned Marathi; a Marathi question with `lang: "en"` returned English; English mode unchanged.
- Browser Assistant (Marathi): chips shown in Marathi, welcome message in Marathi, clicking a suggestion returned a Marathi answer with badges "गाइडेड उत्तर", "डेटा: 24 Dec 2026", "8 NSE टूल्स · …" and Marathi follow-up chips.
- Known gap: some long data-generated sentences on legacy pages (parts of analyzer/news descriptions, NSE event headlines, a few dynamic status lines) can remain in English in Marathi mode because they are not exact dictionary phrases.

**Split-hosting pre-deploy checks (27 Dec 2026, Vercel frontend → Render backend)**

- `vercel.json` parses and selects output folder `public`, framework `null`, empty build/install commands, `cleanUrls`, and `Cache-Control: no-store` for `/config.js`. `render.yaml` parses: one Node web service, `plan: starter`, disk `nexora-data` at `/data` (1 GB), `DATA_DIR=/data`, `ALLOWED_ORIGINS` and `LLM_API_KEY` marked `sync: false` (asked at creation), health check `/api/health`.
- CORS with `ALLOWED_ORIGINS` set (exact with trailing slash, second exact, wildcard `https://*.vercel-preview.example`): `Access-Control-Allow-Origin` and `Vary: Origin` returned for allowed origins; no CORS headers for `https://evil.example`; preflight `OPTIONS /api/dashboard` returns 204 with allowed headers for an allowed origin and no CORS headers for a blocked one. With `ALLOWED_ORIGINS` empty, no CORS headers are sent (same-origin only).
- Cross-origin API calls with an allowed `Origin` header: `GET /api/settings` 200 with CORS headers, `POST /api/ask` (Marathi question) 200 with a Marathi answer and CORS headers, `/api/health` `ok: true` with both NSE MCP servers connected. Static `public` served from a separate port returned `index.html` and the edited `config.js` (`apiBase` pointing at the backend) with 200.
- Not done: a real browser page on one https address calling the backend on another https address. The preview browser here only reaches the signed-in preview address and blocks other local ports and plain-http calls from a secure page, so that step must be confirmed after the live Vercel and Render deploy (section 11, Step 6). Same-origin browser behaviour is unchanged and was re-checked after the changes.

**Not verified**

- **AI mode (LLM-written answers)** — no LLM key was provided. The code path exists and falls back to Guided mode on failure, but it was not live-tested.
- **Live intraday market-hours behaviour** — checked on a Sunday. The 1–3 minute delay comes from NSE's documentation, not from a market-hours measurement.
- **Live deployment** (Render backend + Vercel frontend) — files and cross-origin HTTP behaviour are tested locally; the real deploy needs your own Render and Vercel accounts. See section 11.
- **NSE outage handling in the browser** — stale-cache and error paths were exercised through code paths and unit-style API checks, not by taking NSE offline during the browser run.
- **Uptime over time** — NSE's MCP endpoints are free and can fail intermittently.

---

## 8. Setup

| Requirement | Needed? | Notes |
|---|---|---|
| Node.js **20 or newer** | Yes | Built and tested on Node 24. |
| npm | Yes | Comes with Node. |
| Internet access | Yes | To reach `mcp.nseindia.in`. |
| NSE account or API key | **No** | Both official MCP servers are open. |
| AI provider key | Optional | Only for AI-written chat answers. Guided mode works without it. |
| Database | **No** | Runtime JSON files live in `data/` (git-ignored). |

```bash
cd nse-stock-agent
npm install            # installs @modelcontextprotocol/sdk only
cp .env.example .env   # Windows PowerShell: Copy-Item .env.example .env
npm run probe          # live check of both NSE MCP servers
npm start              # open http://localhost:3000
```

First load takes a few seconds (10 NSE calls). The company list builds in the background about 10 s after start (≈14 s) and the signal scan about 30 s after start (≈12–20 s); both are cached (12 hours on disk for the universe, 15 minutes for the scan). Press **Refresh** to bypass the 60-second cache.

### Configuration (`.env`)

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `3000` | Server port. |
| `HOST` | `0.0.0.0` | Listen interface. |
| `NSE_CM_URL` | `https://mcp.nseindia.in/cmmkt/mcp` | Official delayed intraday MCP server. |
| `NSE_BHAVCOPY_URL` | `https://mcp.nseindia.in/bhavcopy/cm/mcp` | Official end-of-day MCP server. |
| `CACHE_TTL_SECONDS` | `60` | Dashboard/stock cache (min 15). |
| `SCAN_TTL_MINUTES` | `15` | Signal-scan cache (min 5). |
| `WATCHLIST` | `RELIANCE,TCS,HDFCBANK,ICICIBANK,INFY,SBIN,BHARTIARTL,ITC` | Up to 12 symbols. |
| `PORTFOLIO_STARTING_CASH` | `1000000` | Virtual cash for a new/reset portfolio. |
| `ALERT_INTERVAL_SECONDS` | `60` | Backend alert check interval (min 30). |
| `DATA_DIR` | `./data` | Runtime JSON storage (universe cache, portfolio, alerts). |
| `ALLOWED_ORIGINS` | empty | Comma-separated frontend origins allowed by CORS (only needed for split hosting). |
| `LLM_API_KEY` | empty | Empty = Guided mode; set = AI mode. Stays on the server. |
| `LLM_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible API root. |
| `LLM_MODEL` | `gpt-4o-mini` | Model name. |

### Optional AI mode

Guided mode is on by default and needs no key. To let an LLM rewrite the grounded data:

```dotenv
LLM_API_KEY=your_key_here
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
```

Restart, then check `/api/health` → `llm.mode: "ai"`. The backend still calls the NSE tools; the LLM only rewrites the fetched data under a strict prompt (no price invention, no buy/sell advice, must state data date). If the LLM call fails, the server logs it and shows the Guided answer with a note. **AI mode was not live-tested** because no key was available.

---

## 9. How the analysis, alerts, portfolio and backtest work

### Signals (transparent rules, not predictions)

- **Stock Analyzer (full score):** 8 weighted checks, total weight 7.5 — price vs 20D/50D/200D averages, 1-month momentum, RSI(14), volume vs 20-day average, 52-week position, relative strength vs Nifty 50 over 3 months. `score = 100 × (bullish weight − bearish weight) ÷ 7.5`. ≥ +25 Bullish, ≤ −25 Bearish, else Neutral.
- **AI Signals / Screener (quick scan):** 7 equal checks on 3 months of daily data — price vs SMA 20, price vs SMA 50, EMA 9 vs 21, MACD vs signal, RSI 14, volume confirmation, 20-session momentum. Score ≥ +25 / ≤ −25. Labelled “Quick tilt” in the UI; the fuller 8-check score adds 200D, 52W and relative strength.
- **Market signal:** 4 checks (Nifty direction, breadth A/D, sector participation, India VIX), weights total 3.5.
- Every signal lists its direction, weight and reason. Signals are **descriptive and can be wrong**; they are not SEBI-registered research.

### Backtesting assumptions

- Signal computed at day *i* close → filled at day *i+1* open. No look-ahead. First 50 days warm up indicators.
- Default cost 0.1% per side + slippage 0.05% per side (both adjustable). All cash, whole shares, long-only, no leverage/shorting/dividends/taxes.
- RSI: buy when RSI(14) closes below 30, sell when above 70. MACD: 12/26/9 crossovers. SMA: 20/50 crossover. EMA: 9/21 crossover.
- Past simulation results do not predict future returns. Many strategies produce very few trades; treat small samples with caution.

### Virtual portfolio

- Server-side store `data/portfolio.json`; average-cost accounting; no brokerage charges. Buys need enough virtual cash; sells cannot exceed shares held on that date. Performance chart marks **current** quantities against the last 3 months of daily closes (labelled in the UI as an approximation).

### Price alerts — how monitoring actually works

- A real `setInterval` scheduler runs inside the backend process every `ALERT_INTERVAL_SECONDS` and checks only **active** alerts using `cm_get_stock_quote` + 3-month daily history (cached 45 s). It is not tick-level; intraday data is delayed.
- When a condition is met the alert becomes **triggered**, a history entry is written with price and data timestamp, and monitoring for that alert stops until you **Re-arm** it.
- Alerts are monitored **only while the server runs**. The UI reads live scheduler status and warns “monitoring is NOT running” if the scheduler is stopped. On hosts that sleep idle services (e.g. free tiers), alerts pause while asleep.

---

## 10. Project structure

```text
nse-stock-agent/
├── server.mjs                 # HTTP server, cache, routes, scan, alerts scheduler, portfolio, news
├── lib/
│   ├── env.mjs                # Dependency-free .env loader
│   ├── nse.mjs                # Official SDK MCP client: per-server queue, spacing, retry, soft-error check
│   ├── analysis.mjs           # Indicators (RSI, MACD, SMA/EMA, Bollinger, ATR, VWAP), signals, AI analysis report
│   ├── universe.mjs           # Dynamic NSE company list (prefix sweeps) with disk cache
│   ├── trading.mjs            # Alert validation/conditions + virtual portfolio maths
│   ├── backtest.mjs           # RSI/MACD/SMA/EMA backtester with costs and slippage
│   ├── assistant.mjs          # Intent router (English + Marathi keywords), symbol/index detection, Guided writer, optional LLM writer
│   ├── assistant-mr.mjs       # Marathi intent keywords + Marathi Guided answers and explanations
│   └── store.mjs              # Atomic JSON store in data/
├── scripts/probe.mjs          # npm run probe
├── public/
│   ├── index.html             # App shell, splash, sidebar, top bar, icon sprite
│   ├── styles.css             # Dark/light premium theme + responsive rules
│   ├── logo.svg / favicon.svg # NEXORA AI mark
│   ├── config.js              # Optional frontend apiBase for split hosting
│   ├── home.css               # Clean home, 7-item bottom nav, watchlist, AI hub, top bar menus, language selector, Marathi layout
│   ├── i18n/
│   │   └── mr.json            # English → Marathi dictionary (~680 phrases)
│   └── js/
│       ├── core.js            # API client, formatters, markdown, SVG charts (line, candle, donut)
│       ├── i18n.js            # Language state, t(), DOM translator + observer, number-pattern rules, persistence
│       ├── app.js             # Router, global search, theme, top bar menus, Analyzer, Heatmap, News, Settings
│       ├── home.js            # Home dashboard (Groww-inspired)
│       ├── watchlist.js       # Interactive watchlist page
│       ├── ai.js              # AI Analysis hub page
│       └── pages.js           # Stocks, Smart Search, AI Signals, Screener, Compare, Portfolio, Alerts, Backtest, Assistant
├── Dockerfile / .dockerignore # Container build
├── render.yaml                # Render blueprint: backend web service + disk + env vars
├── vercel.json                # Vercel config: serves public/ as the static frontend
├── .vercelignore              # Files Vercel does not need to upload
├── .env.example               # Copy to .env
├── .mcp.json                  # MCP config for Claude Code / MCP clients (unchanged)
├── package.json / package-lock.json
├── docs/                      # Screenshots used in this README
└── data/                      # Runtime JSON (git-ignored): universe cache, watchlist, portfolio, alerts
```

### API reference

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Live MCP check, tool counts, LLM mode, scan/universe/scheduler status |
| GET | `/api/settings` | Public config summary, data limits, sources |
| GET | `/api/dashboard?refresh=1` | Market overview (cached 60 s) |
| GET | `/api/companies?q=&sector=&page=&pageSize=&sort=&order=` | Paginated NSE equity database |
| POST | `/api/companies/refresh` | Rebuild the company list in the background |
| GET | `/api/search?q=` | Popular + equity-list + NSE symbol search |
| GET | `/api/stock/:symbol` | Full analyzer view + indicators + analysis + signals |
| GET | `/api/stock/:symbol/candles?timeframe=daily\|weekly\|monthly` | Candles (weekly/monthly from 12 months of daily data) |
| GET | `/api/stock/:symbol/history?months=` | Paged daily history (up to 36 months) |
| GET | `/api/signals?refresh=1` | Liquid-universe scan (AI Signals + Screener data) |
| GET | `/api/compare?symbols=A,B[,C,D]` | Comparison metrics, ranking, series |
| GET | `/api/backtest?symbol=&strategy=rsi\|macd\|sma\|ema&months=&costPct=&slippagePct=` | Backtest result |
| GET | `/api/watchlist` | Saved watchlist symbols with quotes, name, sector and limit |
| POST | `/api/watchlist` | `{action: "add" \| "remove", symbol}` — saved to `data/watchlist.json` |
| GET | `/api/portfolio` | Virtual portfolio with live prices and curve |
| POST | `/api/portfolio/trade` | `{type, symbol, qty, price, date}` |
| POST | `/api/portfolio/reset` | `{confirm: true, startingCash?}` |
| GET | `/api/alerts` | Alerts, history, scheduler status, condition types |
| POST | `/api/alerts` | `{symbol, type, value?}` |
| DELETE | `/api/alerts/:id` · POST `/api/alerts/:id/rearm` | Delete / re-arm |
| DELETE | `/api/alerts/history` · POST `/api/alerts/check-now` | Clear history / manual check |
| GET | `/api/news` | Corporate actions + factual market events |
| POST | `/api/ask` | `{question, lang?}` (`lang`: `"en"` or `"mr"`; optional) → grounded answer in that language, mode, data date, tools used |
| POST | `/api/cache/clear` | Clear server cache |

Errors return `{ "error": "...", "hint"?: "..." }` with proper HTTP status (400 validation, 404, 405, 413, 422 tool error, 429 rate limit, 503 NSE unavailable). If NSE fails and a cached copy exists, dashboard/stock routes return it with `"stale": true` and a warning.

---

## 11. Deployment instructions (beginner guide)

The app has two parts. Each part goes to the host that fits it:

| Part | What it is | Where it goes |
|---|---|---|
| Frontend | the `public` folder (HTML, CSS, JS, images) | **Vercel** (static site) |
| Backend | `server.mjs` + `lib` (Node 20+, NSE MCP, alerts, portfolio, AI) | **Render** (web service that stays running) |

Why not both on Vercel? Vercel runs a short function per request. It does not keep a program running between requests. The alert checker (every 60 seconds) and the JSON file store need a server that stays on and a disk that keeps files.

**Not deployed for you.** Deployment needs your own GitHub, Render and Vercel accounts. The files below are ready. Follow the steps in order; the first deploy takes about 15 minutes. The cross-origin setup (Vercel site → Render backend) was tested locally, but no live deploy was made from here.

### Step 1 — Put the project on GitHub

1. Unzip the project folder to your computer.
2. Create a free GitHub account, then a new **empty** repository, for example `nexora-ai` (private is fine).
3. Upload the project files to the repository. Keep the folder structure: the top of the repository must contain `server.mjs`, `render.yaml`, `vercel.json`, `package.json` and the `public` folder. GitHub's "uploading an existing file" page accepts a dragged folder.
4. Do **not** upload `node_modules`, `data` or `.env`. The `.gitignore` file already tells Git to skip them.

### Step 2 — Create the backend on Render

1. Sign up at [render.com](https://render.com) with GitHub. No credit card is needed to sign up.
2. Click **New → Blueprint** and pick your repository. Render reads `render.yaml`.
3. Render asks for two values:
   - `ALLOWED_ORIGINS`: enter `https://*.vercel.app`. This lets your Vercel site call the backend. You can replace it with your exact Vercel address in Step 5.
   - `LLM_API_KEY`: leave empty for Guided mode. Add a key later only if you want AI-written answers.
4. Check the plan. `render.yaml` uses the **Starter** plan (about US$7 per month) with a 1 GB disk. Free Render services cannot have a disk and sleep after 15 idle minutes. The disk at `/data` keeps your watchlist, portfolio, alerts and company list after restarts and deploys. Render Starter always stays on.
   - **Free option:** in `render.yaml` (on GitHub) change `plan: starter` to `plan: free`, delete the three `disk:` lines, and delete the `DATA_DIR` line. All features work, but saved portfolio and alerts reset when the service restarts or sleeps. The price is correct at the time of writing; check Render's page.
5. Click **Apply** and wait for the build (about 2–3 minutes).
6. Open your service address with `/api/health` at the end, for example `https://nexora-ai-api.onrender.com/api/health`. You should see `"ok": true` and two NSE servers. Copy the service address (without `/api/health`); you need it in Step 3.

### Step 3 — Connect the frontend to the backend

1. On GitHub, open `public/config.js` and click the pencil icon (edit).
2. Change the last line to your Render address:
   ```js
   window.NEXORA_CONFIG = { apiBase: "https://nexora-ai-api.onrender.com" };
   ```
   Use your own address from Step 2.6. Do not add a slash at the end.
3. Click **Commit changes**. This file is public and holds no secrets.

### Step 4 — Deploy the frontend on Vercel

1. Sign up at [vercel.com](https://vercel.com) with GitHub.
2. Click **Add New → Project** and pick the same repository.
3. Vercel reads `vercel.json`: framework "Other", no build command, output folder `public`. Leave every setting at its default and click **Deploy**.
4. Wait about 30 seconds. Vercel gives you an address such as `https://nexora-ai.vercel.app`.

### Step 5 — Allow your Vercel address on the backend

1. Open the Render dashboard → your service → **Environment**.
2. Set `ALLOWED_ORIGINS` to your exact Vercel address, for example `https://nexora-ai.vercel.app`. If you keep `https://*.vercel.app`, every Vercel address in your account works, including preview deploys. The exact address is stricter.
3. Click **Save changes**. Render restarts the service (about 1 minute).

### Step 6 — Test the live app

1. Open `https://nexora-ai.vercel.app` in a browser.
2. The Home page should show the five NIFTY index cards and the Nifty chart. If it shows data, the frontend and backend are talking.
3. Try Watchlist (add or remove a stock), AI Assistant (ask in English or मराठी), Portfolio (paper trade) and Alerts.
4. If the page opens but shows an error, or the browser's developer console shows a CORS message, see the troubleshooting table at the end of this README.
5. Restart the Render service (Manual Deploy → Restart) and check that your watchlist and paper-trade portfolio are still there. This proves the disk works.

### Step 7 — Later updates

- Frontend file changed: commit it on GitHub. Vercel deploys it automatically.
- Backend file changed: commit it on GitHub. Render deploys it automatically.
- Backend address changed: edit `public/config.js` and commit. Vercel deploys it again.

### Environment variables and secrets

Keys live on the backend only (Render → **Environment**, or `.env` on your own computer). They are never sent to the browser.

| Variable | Where | Needed? |
|---|---|---|
| `ALLOWED_ORIGINS` | Render | Yes for split hosting: your Vercel address, or `https://*.vercel.app`. Comma-separate more than one. A trailing slash is ignored. |
| `LLM_API_KEY` | Render | No. Optional. Turns on AI-written assistant answers. |
| `LLM_BASE_URL`, `LLM_MODEL` | render.yaml | No. Defaults fit OpenAI-compatible providers. |
| `NSE_CM_URL`, `NSE_BHAVCOPY_URL` | render.yaml | Already set. The official NSE MCP servers need no key. |
| `DATA_DIR` | render.yaml | `/data` (the disk). Local default is `./data`. |
| `WATCHLIST`, `CACHE_TTL_SECONDS`, `SCAN_TTL_MINUTES`, `ALERT_INTERVAL_SECONDS` | render.yaml | Already set. Change only if you want. |

Never put `LLM_API_KEY` or your `.env` file in `public/`, on GitHub, or in a ZIP you share. `public/config.js` holds only the public backend address.

### Other backend options (single server, Docker, VPS)

- **One server for everything:** deploy the same Render Blueprint and open the Render address directly. Leave `apiBase` empty in `public/config.js`. CORS is not needed in this mode.
- **Docker / VPS / Fly / Railway:**
  ```bash
  docker build -t nexora-ai .
  docker run -p 3000:3000 -v nexora-data:/data --env-file .env nexora-ai
  ```
- **Plain server:** `npm ci --omit=dev && npm start` behind a TLS reverse proxy (Caddy/Nginx). Open `https://your-domain/` and check `/api/health`.

### Health check and logs

- `GET /api/health` returns `ok`, server tool counts, scan/universe/scheduler state and LLM mode.
- Logs go to stdout/stderr with ISO timestamps. HTTP 5xx errors, scan/universe failures, assistant errors and alert check failures are logged.

---

## 12. Production readiness checklist

- [x] No fake/fallback market prices; failed refreshes show errors or flagged stale cache
- [x] Live vs delayed / final-close labelling with session date and NSE timestamp
- [x] Validation on symbols, numbers, quantities and dates; body size limit
- [x] API rate limiting per IP; security headers; optional CORS allow-list
- [x] Secrets only in `.env` / host env; `/api/settings` exposes no keys
- [x] Caching, retry, polite MCP queue (180 ms spacing per server)
- [x] Pagination for the 3,183-symbol company list
- [x] Meaningful loading, empty, success and error states on every page
- [x] Responsive layout tested at 1440 px and 390 px with no page overflow
- [x] Health endpoint, Dockerfile, Render blueprint (with disk), Vercel static config, `.env.example`, CORS allow-list with wildcard support
- [x] README with honest limits and troubleshooting, including beginner split-hosting steps (section 11)
- [ ] Live deployment on a real host (needs your GitHub, Render and Vercel accounts; not done here)
- [ ] AI mode tested with a real LLM key
- [ ] Live market-hours test of delayed intraday data
- [ ] Multi-user accounts / authentication (not requested; single-user tool)
- [ ] Persistent disk configured on the chosen host for `/data` (portfolio, alerts, universe cache)
- [ ] Review NSE MCP Terms of Use before any public or commercial use

---

## 13. Troubleshooting

| Problem | What to do |
|---|---|
| Live Vercel site opens but says the backend cannot be reached | Check the address in `public/config.js`: it must be your Render address, starting with `https://` and with no slash at the end. Commit the file so Vercel deploys it again. |
| Browser console shows a CORS error on the live site | On Render, set `ALLOWED_ORIGINS` to your exact Vercel address (for example `https://nexora-ai.vercel.app`), then save. Do not include a path or a trailing slash. `https://*.vercel.app` is the quick fallback. |
| Watchlist, portfolio or alerts reset after a Render restart | The service has no disk. On the Starter plan, check that the disk is mounted at `/data` and `DATA_DIR=/data`. Free services cannot keep a disk. |
| `npm run probe` says FAIL / times out | Wait 1–2 minutes and retry. NSE can tarpit bursts or return 502/504. |
| First page load is slow | Expected: dashboard makes 10 NSE calls, the universe builds for ~14 s and the scan for ~15–20 s in the background. Later loads come from cache. |
| “All NSE stocks” says the list could not be loaded | NSE timed out during the prefix sweep. Wait and press “Refresh list”. |
| Signals/Screener shows “Building the scan…” for ~20 s | Normal on first use or after cache expiry (15 min). |
| Prices look old | Expected outside market hours. Look at “Final close · date”. On a weekend the newest data is the last trading day. |
| A yellow “Some optional panels did not refresh” notice | A non-critical tool failed; the rest of the page still works. Press Refresh. |
| Alert status shows “Scheduler stopped” | The backend process is not running the scheduler (server restarted/stopped). Restart the server. Alerts only run while the server process is alive. |
| Portfolio shows “price not available” for a symbol | NSE bulk quote did not return that symbol (for example a renamed/suspended scrip). Positions are valued at cost with a warning. |
| Assistant says Guided mode | No `LLM_API_KEY` is set (default). Add one to `.env`, restart, check `/api/health`. |
| AI answer says the AI writer could not be reached | Wrong key/base URL/model, provider outage, or provider rejected parameters. Guided answer is shown instead. |
| `EADDRINUSE` | Port 3000 is busy. Set `PORT=3001` in `.env`. |
| Search does not find a company by name | Use the NSE ticker. Names are known for the classified/popular list; NSE’s own symbol search is ticker-based. |
| Fonts do not load offline | Everything still works with fallback fonts. |

---

## 14. Honest final notes

- NEXORA AI gives **educational, rule-based, descriptive intelligence** on official NSE MCP data. It is not investment advice, not a forecast and not a SEBI-registered research service. Signals can be wrong.
- The biggest gaps come from NSE MCP itself: no intraday candles, no per-stock market cap/valuation, no full per-stock sector map, and no news feed. Those are shown as unavailable rather than filled with simulated data.
- The official NSE MCP servers are free and can fail intermittently; the app is built to say so rather than hide it.
- Educational information only. Not investment advice.
