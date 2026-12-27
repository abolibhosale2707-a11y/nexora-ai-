// Tiny JSON file store for virtual portfolio, price alerts and the company universe cache.
// No external database is needed for a single-user deployment. Writes are atomic.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '..', 'data');

function fileFor(name) {
  if (!/^[a-z0-9_-]+$/i.test(name)) throw new Error('Bad store name.');
  return path.join(DATA_DIR, `${name}.json`);
}

export function readStore(name, fallback) {
  try {
    const file = fileFor(name);
    if (!fs.existsSync(file)) return structuredClone(fallback);
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    console.warn(`[store] Could not read ${name}: ${error.message}`);
    return structuredClone(fallback);
  }
}

export function writeStore(name, data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const file = fileFor(name);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
  return file;
}
