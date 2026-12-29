// The helper from bell/ on localhost with memory for storage, for the browser test. Usage: node tests/bell_server.mjs 8813
import http from 'node:http';
import { Bell, default as worker } from '../bell/src/index.js';
class Store {
  constructor() { this.m = new Map(); this.t = null; }
  async get(k) { return Array.isArray(k) ? new Map(k.filter(x => this.m.has(x)).map(x => [x, structuredClone(this.m.get(x))])) : structuredClone(this.m.get(k)); }
  async put(k, v) { for (const [a, b] of typeof k === 'string' ? [[k, v]] : Object.entries(k)) this.m.set(a, structuredClone(b)); }
  async delete(k) { for (const x of [].concat(k)) this.m.delete(x); }
  async list({ prefix = '', start = '', end, limit = 1e9 } = {}) { return new Map([...this.m.entries()].filter(([k]) => k.startsWith(prefix) && k >= start && (end === undefined || k < end)).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(0, limit)); }
  async setAlarm(at) { clearTimeout(this.t); this.t = setTimeout(() => bell.alarm(), Math.min(2 ** 31 - 1, Math.max(0, at - Date.now()))); }
  async deleteAlarm() { clearTimeout(this.t); }
}
const bell = new Bell({ storage: new Store() }), env = { BELL: { idFromName: x => x, get: () => bell } }, port = +process.argv[2] || 8813;
http.createServer(async (q, a) => {
  const parts = []; for await (const p of q) parts.push(p);
  const r = await worker.fetch(new Request(`http://localhost:${port}${q.url}`, { method: q.method, headers: q.headers, body: q.method === 'POST' ? Buffer.concat(parts) : undefined }), env);
  a.writeHead(r.status, Object.fromEntries(r.headers)); a.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, '127.0.0.1');
