/* Compound's helper: one small Worker with one Durable Object, on the owner's own Cloudflare account.
     1. Rings the owner's devices when Compound is closed.
     2. Lets Claude read the day and write into it from any chat, as a connector.
   It starts empty. The first device that connects becomes the owner, and nobody can claim it after that. */
import { newVapid, sendPush } from './push.js';
import { DAY, addDays, localDay, roll, lay, tidy } from './board.js';
import { INSTRUCTIONS, TOOLS, run } from './tools.js';

const APP = 'https://justasudonoob.github.io/Compound/';
const INFO = { name: 'compound', title: 'Compound', version: '8.1.0' };
const MODERN = ['2026-07-28'], LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const META = 'io.modelcontextprotocol/';
const KEEP_DAYS = 21, KEEP_QUEUE = 120 * 86400000;

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id', 'Access-Control-Max-Age': '86400' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const secret = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const slot = n => 'in:' + String(n).padStart(12, '0');

function home(origin) {
  const link = APP + '#bell=' + btoa(origin + '|').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Compound helper</title>
<style>body{margin:0;background:#f3efe4;color:#1f2a24;font:17px/1.5 Georgia,serif}main{max-width:34rem;margin:0 auto;padding:3rem 1.25rem}h1{font-size:1.7rem;margin:0 0 .5rem}a.b{display:block;margin:1.5rem 0;padding:1rem;border-radius:.6rem;background:#1f5c4a;color:#fff;text-align:center;text-decoration:none;font-weight:700}code{display:block;padding:.8rem;border:1px solid #cfc7b2;border-radius:.4rem;background:#fff;overflow-wrap:anywhere;user-select:all;font:15px/1.4 ui-monospace,monospace}</style>
<main><h1>Your helper is running</h1><p>One step left: connect Compound to it.</p><a class="b" href="${link}">Open Compound and connect</a><p>If Compound is installed on your home screen, open it there, go to Plan, tap Connect Claude, and paste this address:</p><code>${origin}</code></main></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/' && req.method === 'GET') return home(url.origin);
    if (!/^\/(api|mcp)\//.test(url.pathname)) return json({ error: 'not found' }, 404);
    if (+req.headers.get('Content-Length') > 1500000) return json({ error: 'too large' }, 413);
    return env.BELL.get(env.BELL.idFromName('owner')).fetch(req);
  }
};

export class Bell {
  constructor(ctx) { this.s = ctx.storage; }

  async fetch(req) {
    const url = new URL(req.url), path = url.pathname, post = req.method === 'POST';
    try {
      if (path.startsWith('/mcp/')) return await this.mcp(req, path.slice(5));
      const key = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), who = key.length >= 20 ? await sha(key) : '';
      if (path === '/api/claim' && post) return await this.claim(who);
      const conf = await this.s.get('conf');
      if (!who || !conf || conf.owner !== who) return json({ error: 'wrong key' }, 401);
      if (path === '/api/inbox' && !post) return json({ items: await this.after(+url.searchParams.get('after') || 0) });
      const body = post ? await req.json().catch(() => null) : null;
      if (!body || typeof body !== 'object') return json({ error: 'bad request' }, 400);
      if (path === '/api/plan') return await this.plan(body);
      if (path === '/api/device') return await this.device(body);
      if (path === '/api/test') return json({ sent: await this.ring({ title: 'Compound can ring', body: 'This is what an alert looks like when the app is closed.', tag: 'test' }) });
      return json({ error: 'not found' }, 404);
    } catch (e) { console.error(e && e.stack || e); return json({ error: 'failed' }, 500); }
  }

  /* ---- the owner's devices ---- */
  async claim(who) {
    if (!who) return json({ error: 'wrong key' }, 401);
    const fresh = { owner: who, mcp: secret(), vapid: await newVapid(), tz: 'UTC', ends: 0 };
    let conf = await this.s.get('conf');               // read after the slow part, so two claims cannot both win
    if (conf && conf.owner !== who) return json({ error: 'taken' }, 409);
    if (!conf) { conf = fresh; await this.s.put('conf', conf); }
    return json({ vapid: conf.vapid.pub, mcp: conf.mcp, n: (await this.s.get('n')) || 0 });
  }
  async device(b) {
    if (b.remove) { await this.s.delete('dev:' + await sha(String(b.remove))); return json({ ok: true }); }
    const s = b.sub;
    if (!s || !/^https:\/\//.test(s.endpoint || '') || !s.keys || !s.keys.p256dh || !s.keys.auth) return json({ error: 'bad request' }, 400);
    await this.s.put('dev:' + await sha(s.endpoint), { sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, name: String(b.name || '').slice(0, 40), at: Date.now() });
    return json({ ok: true });
  }
  async plan(b) {
    const now = Date.now(), conf = await this.s.get('conf'), rung = (await this.s.get('rung')) || {};
    conf.tz = String(b.tz || 'UTC').slice(0, 60); conf.ends = Math.max(0, Math.min(12, +b.ends || 0));
    const alarms = (Array.isArray(b.alarms) ? b.alarms : []).filter(a => a && a.at > now && !rung[a.tag]).slice(0, 400)
      .map(a => ({ at: +a.at, tag: String(a.tag || '').slice(0, 80), title: String(a.title || 'Compound').slice(0, 140), body: String(a.body || '').slice(0, 400) })).sort((x, y) => x.at - y.at);
    const put = { conf, alarms };
    if (b.board && DAY.test(b.board.day || '')) put.board = b.board;
    for (const [ds, f] of Object.entries(b.days || {}).slice(0, 10)) if (DAY.test(ds)) put['day:' + ds] = f;
    await this.s.put(put);
    const old = await this.s.list({ prefix: 'day:', end: 'day:' + addDays(localDay(now, conf.tz, conf.ends), -KEEP_DAYS) });
    if (old.size) await this.s.delete([...old.keys()].slice(0, 128));
    await this.arm(alarms);
    return json({ ok: true, alarms: alarms.length });
  }

  /* ---- ringing ---- */
  async arm(alarms) { if (alarms.length) await this.s.setAlarm(Math.max(alarms[0].at, Date.now() + 500)); else await this.s.deleteAlarm(); }
  async alarm() {
    const now = Date.now(), all = (await this.s.get('alarms')) || [], due = all.filter(a => a.at <= now + 2000), rest = all.filter(a => a.at > now + 2000);
    const rung = Object.fromEntries(Object.entries((await this.s.get('rung')) || {}).filter(([, at]) => now - at < 3 * 86400000));
    for (const a of due) rung[a.tag] = a.at;
    await this.s.put({ alarms: rest, rung });           // first, so a failure below can never ring twice
    await this.arm(rest);
    for (const a of due) if (now - a.at < 45 * 60000) await this.ring({ title: a.title, body: a.body, tag: a.tag.split(' ')[0] });
  }
  async ring(msg) {
    const conf = await this.s.get('conf'), devs = [...await this.s.list({ prefix: 'dev:' })];
    return Promise.all(devs.map(async ([k, d]) => {
      let status = 0;
      try { status = (await sendPush(d.sub, msg, conf.vapid, APP)).status; } catch (e) { console.error('push', e && e.message); }
      if (status === 404 || status === 410) await this.s.delete(k);      // the phone dropped this address
      return { name: d.name, status };
    }));
  }

  /* ---- the queue: what Claude saved, numbered, collected by each device ---- */
  async after(n) { return [...(await this.s.list({ prefix: 'in:', start: slot(n + 1), limit: 500 })).values()]; }
  async queue(entries) {
    let n = (await this.s.get('n')) || 0; const put = {};
    for (const e of entries) { n++; put[slot(n)] = { n, ...e, made: Date.now() }; }
    put.n = n; await this.s.put(put);
    if (n % 40 < entries.length) { const old = [...await this.s.list({ prefix: 'in:', limit: 100 })].filter(([, e]) => Date.now() - e.made > KEEP_QUEUE).map(([k]) => k); if (old.length) await this.s.delete(old); }
  }

  /* ---- Claude ---- */
  async tool(name, args) {
    const conf = await this.s.get('conf'), now = Date.now(), today = localDay(now, conf.tz, conf.ends), raw = await this.s.get('board');
    let board = null;
    if (raw) {
      const b = tidy(raw), since = await this.after(b.after || 0);
      board = lay(roll(b, today), since);
      board.failed = b.missed.length ? [...(await this.s.get(b.missed.slice(-10).map(slot))).values()].filter(e => e.op) : [];
    }
    const facts = async (from, to) => [...(await this.s.list({ prefix: 'day:', start: 'day:' + from, end: 'day:' + addDays(to, 1) })).values()];
    return run(name, args, { today, now, tz: conf.tz, board, facts, queue: e => this.queue(e) });
  }
  async mcp(req, key) {
    const conf = await this.s.get('conf');
    if (!conf || key.length !== conf.mcp.length || await sha(key) !== await sha(conf.mcp)) return json({ error: 'not found' }, 404);
    if (req.method !== 'POST') return new Response(null, { status: 405, headers: { ...CORS, Allow: 'POST' } });
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400);
    if (Array.isArray(body)) { const out = []; for (const m of body.slice(0, 20)) { const r = await this.rpc(m, null); if (r.reply) out.push(r.reply); } return out.length ? json(out) : new Response(null, { status: 202, headers: CORS }); }
    const r = await this.rpc(body, req.headers);
    return r.reply ? json(r.reply, r.status) : new Response(null, { status: 202, headers: CORS });
  }
  // both kinds of client: the older ones that open with "initialize", and those that send their version with every request
  async rpc(m, headers) {
    const { id, method, params: p = {} } = m || {}, asked = p && p._meta && p._meta[META + 'protocolVersion'], modern = asked !== undefined;
    if (id === undefined) return {};
    const fail = (code, message, status = 200, data) => ({ status, reply: { jsonrpc: '2.0', id, error: { code, message, ...(data ? { data } : {}) } } });
    const good = result => ({ status: 200, reply: { jsonrpc: '2.0', id, result: modern ? { resultType: 'complete', ...result, _meta: { [META + 'serverInfo']: INFO } } : result } });
    if (typeof method !== 'string') return fail(-32600, 'Invalid request', 400);
    if (modern) {
      if (!MODERN.includes(asked)) return fail(-32022, 'Unsupported protocol version', 400, { supported: [...MODERN, ...LEGACY], requested: String(asked) });
      const off = [['MCP-Protocol-Version', asked], ['Mcp-Method', method], ['Mcp-Name', method === 'tools/call' ? p.name : null]].find(([h, v]) => headers && v && headers.get(h) && headers.get(h) !== v);
      if (off) return fail(-32020, `Header mismatch: ${off[0]}`, 400);
    }
    const kept = { ttlMs: 3600000, cacheScope: 'private' };
    if (method === 'initialize') return good({ protocolVersion: LEGACY.includes(p.protocolVersion) ? p.protocolVersion : LEGACY[0], capabilities: { tools: {} }, serverInfo: INFO, instructions: INSTRUCTIONS });
    if (method === 'server/discover') return good({ supportedVersions: [...MODERN, ...LEGACY], capabilities: { tools: {} }, instructions: INSTRUCTIONS, ...kept });
    if (method === 'ping') return good({});
    if (method === 'tools/list') return good({ tools: TOOLS, ...(modern ? kept : {}) });
    if (method === 'resources/list') return good({ resources: [], ...(modern ? kept : {}) });
    if (method === 'resources/templates/list') return good({ resourceTemplates: [], ...(modern ? kept : {}) });
    if (method === 'prompts/list') return good({ prompts: [], ...(modern ? kept : {}) });
    if (method === 'tools/call') {
      if (!TOOLS.some(t => t.name === p.name)) return fail(-32602, `Unknown tool: ${p.name}`);
      try { return good(await this.tool(p.name, p.arguments)); }
      catch (e) { console.error(e && e.stack || e); return good({ content: [{ type: 'text', text: 'Compound\'s helper hit an error and saved nothing from this call. Try once more.' }], isError: true }); }
    }
    return fail(-32601, 'Method not found', modern ? 404 : 200);
  }
}
