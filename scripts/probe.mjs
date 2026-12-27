#!/usr/bin/env node
// NEXORA AI — quick live check for the two official NSE MCP servers.
// Run: npm run probe
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const CM_URL = process.env.NSE_CM_URL || 'https://mcp.nseindia.in/cmmkt/mcp';
const BHAV_URL = process.env.NSE_BHAVCOPY_URL || 'https://mcp.nseindia.in/bhavcopy/cm/mcp';

function parseContent(result) {
  const text = (result.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function open(url) {
  const transport = new StreamableHTTPClientTransport(new URL(url), {
    requestInit: { headers: { 'User-Agent': 'nexora-ai-probe/1.0 (educational)' } },
  });
  const client = new Client({ name: 'nexora-ai-probe', version: '1.0.0' });
  await client.connect(transport);
  return { client, transport };
}

async function call(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 25000 });
  if (result.isError) throw new Error(`${name}: ${JSON.stringify(result.content).slice(0, 200)}`);
  return parseContent(result);
}

async function probe(label, url, run) {
  console.log(`\n== ${label} ==`);
  console.log(`URL: ${url}`);
  const started = Date.now();
  let client;
  let transport;
  try {
    ({ client, transport } = await open(url));
    const server = client.getServerVersion();
    console.log(`PASS  connect  server=${server?.name} ${server?.version}`);
    const tools = await client.listTools();
    console.log(`PASS  tools/list  ${tools.tools.length} tools`);
    console.log(`      ${tools.tools.map((t) => t.name).join(', ')}`);
    await run(client);
    console.log(`PASS  data calls  (${((Date.now() - started) / 1000).toFixed(1)}s)`);
    await transport.close();
    return true;
  } catch (error) {
    console.error(`FAIL  ${error?.message || error}`);
    try {
      if (transport) await transport.close();
    } catch {
      // ignore
    }
    return false;
  }
}

const cmOk = await probe('cm-market (delayed intraday snapshots)', CM_URL, async (client) => {
  const status = await call(client, 'cm_get_data_status');
  console.log('      gainers cache crawled:', status?.indices?.gainers?.lastCrawled || 'unknown');
  await new Promise((r) => setTimeout(r, 250));
  const nifty = await call(client, 'cm_get_index_quote', { indexName: 'NIFTY 50' });
  console.log(`      NIFTY 50: ${nifty?.index?.last} (${nifty?.index?.percChange}%)`);
  console.log(`      NSE timestamp on the quote: ${nifty?.nseTimestamp}`);
  console.log(`      Server response generated at: ${nifty?.updatedAt}`);
  await new Promise((r) => setTimeout(r, 250));
  const stock = await call(client, 'cm_get_stock_quote', { symbol: 'RELIANCE' });
  console.log(`      RELIANCE: ₹${stock?.stock?.lastTradedPrice} (${stock?.stock?.perChange}%), quote time ${stock?.stock?.latestTimestamp}`);
});

const bhavOk = await probe('nse-bhavcopy (end-of-day history)', BHAV_URL, async (client) => {
  const cache = await call(client, 'get_cache_status');
  console.log('      cache status:', JSON.stringify(cache).slice(0, 260));
  await new Promise((r) => setTimeout(r, 250));
  const quotes = await call(client, 'get_bulk_quote', { symbols: ['RELIANCE', 'TCS', 'HDFCBANK'] });
  for (const q of quotes?.quotes || []) {
    console.log(`      ${q.symbol}: close ₹${q.close} (${q.pct_change}%) on ${q.date}`);
  }
});

console.log('\n--- What this check means ---');
console.log('PASS means NSE answered the MCP request at the moment of this probe.');
console.log('It does not mean the price is real-time. cm-market is delayed by 1-3 minutes when the market is open.');
console.log('Outside market hours, the newest data is the close of the latest trading session.');
console.log('NSE can still return 502/504 or time out later. The dashboard handles that with a cache and retry.');

process.exit(cmOk && bhavOk ? 0 : 1);
