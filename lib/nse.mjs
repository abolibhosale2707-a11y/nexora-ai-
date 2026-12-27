// Official NSE MCP client.
// The MCP SDK does the JSON-RPC handshake, SSE parsing, headers and reconnects.
// This wrapper adds: one polite queue per server, spacing, retries, soft-error checks.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class NseToolError extends Error {
  constructor(message, tool, details = {}) {
    super(message);
    this.name = 'NseToolError';
    this.tool = tool;
    this.details = details;
    this.isToolError = true;
  }
}

export class NseMcpClient {
  constructor({ name, label, url, minSpacingMs = 180 }) {
    this.name = name;
    this.label = label;
    this.url = url;
    this.minSpacingMs = minSpacingMs;
    this._client = null;
    this._transport = null;
    this._queue = Promise.resolve();
    this._lastCallAt = 0;
  }

  _enqueue(task) {
    const run = this._queue.then(task, task);
    this._queue = run.catch(() => {});
    return run;
  }

  async _connect() {
    if (this._client) return this._client;
    const transport = new StreamableHTTPClientTransport(new URL(this.url), {
      requestInit: {
        headers: {
          'User-Agent': 'nexora-ai/1.0 (educational dashboard; one polite client)',
        },
      },
    });
    transport.onclose = () => {
      this._client = null;
      this._transport = null;
    };
    const client = new Client({ name: 'nexora-ai', version: '1.0.0' });
    await client.connect(transport);
    this._client = client;
    this._transport = transport;
    return client;
  }

  async _reset() {
    const transport = this._transport;
    this._client = null;
    this._transport = null;
    if (transport) {
      try {
        await transport.close();
      } catch {
        // The old connection is already gone.
      }
    }
  }

  async close() {
    await this._reset();
  }

  async _pace() {
    const wait = Math.max(0, this.minSpacingMs - (Date.now() - this._lastCallAt));
    if (wait) await sleep(wait);
    this._lastCallAt = Date.now();
  }

  async listTools() {
    return this._enqueue(async () => {
      await this._pace();
      const client = await this._connect();
      const result = await client.listTools();
      return result.tools || [];
    });
  }

  async call(name, args = {}, { timeoutMs = 25000 } = {}) {
    return this._enqueue(async () => {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        await this._pace();
        try {
          const client = await this._connect();
          const result = await client.callTool(
            { name, arguments: args },
            undefined,
            { timeout: timeoutMs },
          );
          const text = (result.content || [])
            .filter((item) => item.type === 'text')
            .map((item) => item.text)
            .join('\n');
          if (result.isError) {
            throw new NseToolError(text || `${name} returned an error`, name);
          }
          let data;
          try {
            data = JSON.parse(text);
          } catch {
            data = text;
          }
          // NSE often sends a soft error: HTTP 200 and isError false, but {error: ...}.
          if (
            data &&
            typeof data === 'object' &&
            !Array.isArray(data) &&
            typeof data.error === 'string'
          ) {
            throw new NseToolError(
              data.error + (data.hint ? ` (${data.hint})` : ''),
              name,
              data,
            );
          }
          return data;
        } catch (error) {
          if (error instanceof NseToolError) throw error;
          await this._reset();
          if (attempt === 1) {
            throw new Error(`${this.label} could not run ${name}: ${error?.message || error}`);
          }
          await sleep(800);
        }
      }
      return null;
    });
  }
}
