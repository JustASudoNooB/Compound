/* The helper in bell/: ownership, the queue, Claude's tools and the alerts. Runs without Cloudflare: storage and fetch are stand-ins. */
let pass = 0, fail = 0;
const check = (name, ok, more) => { if (ok) pass++; else { fail++; console.log('  FAIL', name, more === undefined ? '' : JSON.stringify(more).slice(0, 600)); } };

class Store {
  constructor() { this.m = new Map(); this.alarmAt = null; }
  async get(k) { if (!Array.isArray(k)) return structuredClone(this.m.get(k)); return new Map(k.filter(x => this.m.has(x)).map(x => [x, structuredClone(this.m.get(x))])); }
  async put(k, v) { for (const [a, b] of typeof k === 'string' ? [[k, v]] : Object.entries(k)) this.m.set(a, structuredClone(b)); }
  async delete(k) { let n = 0; for (const x of [].concat(k)) if (this.m.delete(x)) n++; return n; }
  async list({ prefix = '', start = '', end, limit = 1e9 } = {}) { return new Map([...this.m.entries()].filter(([k]) => k.startsWith(prefix) && k >= start && (end === undefined || k < end)).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(0, limit)); }
  async setAlarm(t) { this.alarmAt = t; }
  async deleteAlarm() { this.alarmAt = null; }
}

(async function () {
  const { Bell, default: worker } = await import('../bell/src/index.js');
  const { roll, tidy, lay, find, addDays, weekStart, monthEnd, localDay } = await import('../bell/src/board.js');
  const { TOOLS } = await import('../bell/src/tools.js');
  const push = await import('../bell/src/push.js');

  const store = new Store(), bell = new Bell({ storage: store }), KEY = 'k'.repeat(32), today = localDay(Date.now(), 'Asia/Kolkata', 3);
  const env = { BELL: { idFromName: x => x, get: () => bell } };
  const call = async (path, body, key = KEY, headers = {}) => { const r = await worker.fetch(new Request('https://b.example.workers.dev' + path, { method: body === undefined ? 'GET' : 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }), env); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { s: r.status, j, t, h: r.headers }; };

  /* dates */
  check('week starts on Monday', weekStart('2027-01-03') === '2026-12-28' && weekStart('2026-12-28') === '2026-12-28');
  check('month end', monthEnd('2027-02-10') === '2027-02-28' && monthEnd('2026-12-29') === '2026-12-31');
  check('a day can end at 03:00', localDay(Date.parse('2026-12-29T20:30:00Z'), 'Asia/Kolkata', 3) === '2026-12-29' && localDay(Date.parse('2026-12-29T22:30:00Z'), 'Asia/Kolkata', 3) === '2026-12-30');

  /* ownership */
  check('nothing before a claim', (await call('/api/inbox?after=0')).s === 401);
  check('a short key cannot claim', (await call('/api/claim', {}, 'short')).s === 401);
  const c = await call('/api/claim', {});
  check('first device claims', c.s === 200 && c.j.vapid.length === 87 && c.j.mcp.length === 48 && c.j.n === 0, c.j);
  const again = await call('/api/claim', {});
  check('claiming again gives the same', again.j.vapid === c.j.vapid && again.j.mcp === c.j.mcp);
  const thief = await call('/api/claim', {}, 'z'.repeat(32));
  check('another key is refused', thief.s === 409 && thief.j.error === 'taken' && !thief.j.mcp);
  check('another key reads nothing', (await call('/api/inbox?after=0', undefined, 'z'.repeat(32))).j.error === 'wrong key');
  check('the key itself is never stored', !JSON.stringify([...store.m]).includes(KEY));
  check('browsers may call it', (await worker.fetch(new Request('https://b.example.workers.dev/api/plan', { method: 'OPTIONS' }), env)).headers.get('Access-Control-Allow-Headers').includes('Authorization'));
  const page = await call('/');
  check('the front page leads back to Compound', page.s === 200 && page.t.includes('#bell=') && Buffer.from(/#bell=([\w-]+)/.exec(page.t)[1], 'base64url').toString() === 'https://b.example.workers.dev|');

  /* the board */
  const ws = weekStart(today), we = addDays(ws, 6), board = { day: today, at: 'x', after: 0, missed: [], plan: '2027', week: 'week 1 of 20',
    today: [{ id: 'prep:cfa', t: 'CFA: Economics 2 (Reading 13)', done: false, info: '3 h · 20 questions' }, { id: 'habit:pl-gym', t: '🏋️ Gym, 1 hour', done: false }, { id: 'habit:pl-jp', t: '🇯🇵 Japanese, 5 minutes', done: true }],
    due: [{ id: 'once:passport', t: 'Check the passport', done: false, due: today }],
    thisWeek: { from: ws, to: we, repeats: [{ id: 'rec:leetcode', t: 'LeetCode: one SQL and one Python', done: false, n: 0, of: 2 }, { id: 'rec:friend', t: 'Explain a topic to a friend', done: false, n: 0, of: 1 }], dated: [{ id: 'once:passport', t: 'Check the passport', done: false, due: today }] },
    thisMonth: { month: today.slice(0, 7), repeats: [{ id: 'rec:toast', t: 'Toastmasters meeting', done: false, n: 0, of: 1 }], dated: [], checkpoints: [] },
    goals: [{ id: 'goal:long|pl-cfa', t: 'Pass CFA Level I', due: '2027-05-14', status: 'on pace', steps: [{ id: 'step:long|pl-cfa|pl-cfa-0', t: 'First pass by 21 March', done: false }] }],
    later: [{ id: 'parked:kosh', t: 'Kosh expense tracker', until: '2027-05-15' }], ahead: [{ day: addDays(today, 1), study: [{ id: 'prep:cfa', t: 'CFA: Economics 3 and 4', done: false }] }],
    study: { rank: 'Rookie', streak: 2, xp: 300, ahead_of_par: -84, week_checks: ['CFA hours: 3 of 21'] }, last14days: [{ day: today, kept: 1, of: 4 }] };
  const soon = Date.now() + 60000, plan = { tz: 'Asia/Kolkata', ends: 3, alarms: [{ at: soon + 5000, tag: 'evening ' + today, title: 'Close out today', body: 'Two open' }, { at: soon, tag: 'block 540 ' + today, title: 'Economics 2', body: 'Starts at 09:00' }, { at: Date.now() - 1000, tag: 'old', title: 'past' }], days: { [today]: { date: today, tasks: ['x'] }, [addDays(today, -40)]: { date: 'old' }, nonsense: 1 }, board };
  const p = await call('/api/plan', plan);
  check('the plan is taken', p.s === 200 && p.j.alarms === 2, p.j);
  check('the nearest alert is set', Math.abs(store.alarmAt - soon) < 1000, store.alarmAt - soon);
  check('old days are dropped', !store.m.has('day:' + addDays(today, -40)) && store.m.has('day:' + today) && !store.m.has('day:nonsense'));

  /* Claude, older clients */
  const mcp = '/mcp/' + c.j.mcp, rpc = async (method, params, extra = {}, headers = {}) => call(mcp, { jsonrpc: '2.0', id: 1, method, params, ...extra }, '', headers);
  check('a wrong address is not found', (await call('/mcp/' + 'a'.repeat(48), { jsonrpc: '2.0', id: 1, method: 'tools/list' })).s === 404);
  check('GET is not allowed', (await call(mcp)).s === 405);
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
  check('initialize', init.j.result.protocolVersion === '2025-06-18' && init.j.result.instructions.includes('mark_done') && !('resultType' in init.j.result));
  check('initialize with an unknown version offers ours', (await rpc('initialize', { protocolVersion: '1999-01-01' })).j.result.protocolVersion === '2025-11-25');
  check('a notification gets 202', (await call(mcp, { jsonrpc: '2.0', method: 'notifications/initialized' })).s === 202);
  const tl = (await rpc('tools/list')).j.result.tools;
  check('tools are listed with schemas', tl.length === TOOLS.length && tl.every(t => t.description && t.inputSchema.type === 'object' && t.annotations.title));
  check('unknown method', (await rpc('nope')).j.error.code === -32601);
  check('unknown tool', (await rpc('tools/call', { name: 'nope' })).j.error.code === -32602);

  /* Claude, clients that send their version with each request */
  const meta = v => ({ _meta: { 'io.modelcontextprotocol/protocolVersion': v, 'io.modelcontextprotocol/clientCapabilities': {} } });
  const disc = await rpc('server/discover', meta('2026-07-28'), {}, { 'MCP-Protocol-Version': '2026-07-28', 'Mcp-Method': 'server/discover' });
  check('discover', disc.s === 200 && disc.j.result.resultType === 'complete' && disc.j.result.supportedVersions[0] === '2026-07-28' && disc.j.result.ttlMs > 0 && disc.j.result._meta['io.modelcontextprotocol/serverInfo'].name === 'compound');
  const old = await rpc('tools/list', meta('2031-01-01'));
  check('an unsupported version is named', old.s === 400 && old.j.error.code === -32022 && old.j.error.data.supported.includes('2026-07-28'));
  check('mismatched headers are refused', (await rpc('tools/list', meta('2026-07-28'), {}, { 'Mcp-Method': 'tools/call' })).j.error.code === -32020);
  check('unknown method is 404', (await rpc('nope', meta('2026-07-28'))).s === 404);
  check('lists carry a cache hint', (await rpc('tools/list', meta('2026-07-28'))).j.result.cacheScope === 'private');

  /* tools */
  const tool = async (name, args) => { const r = (await rpc('tools/call', { name, arguments: args })).j.result; return { t: r.content[0].text, bad: !!r.isError }; };
  const inbox = async n => (await call('/api/inbox?after=' + n)).j.items;
  let r = await tool('read_today', {});
  check('today is readable', /TODAY, 1 of 3 done/.test(r.t) && r.t.includes('[ ] habit:pl-gym') && r.t.includes('[x] habit:pl-jp') && r.t.includes('[0/2] rec:leetcode') && r.t.includes('DUE NOW') && r.t.includes('TOMORROW: CFA: Economics 3 and 4'), r.t);
  r = await tool('mark_done', { items: [{ item: 'gym' }, { item: 'rec:leetcode', times: 2 }, { item: 'japanese' }, { item: 'flying lessons' }] });
  check('ticks by words and by id', r.t.includes('Done: 🏋️ Gym, 1 hour.') && r.t.includes('LeetCode: one SQL and one Python (2 of 2)') && r.t.includes('Already done: 🇯🇵 Japanese') && r.t.includes('Not clear: "flying lessons"'), r.t);
  let q = await inbox(0);
  check('only real changes are queued', q.length === 2 && q[0].n === 1 && q[0].op.do === 'tick' && q[0].op.id === 'habit:pl-gym' && q[0].op.on === true && q[0].day === today && q[1].op.n === 2, q);
  r = await tool('read_today', {});
  check('Claude sees its own entries before the app does', r.t.includes('[x] habit:pl-gym') && r.t.includes('[2/2] rec:leetcode') && r.t.includes('WAITING FOR THE APP TO OPEN (2)'), r.t);
  r = await tool('mark_done', { items: [{ item: 'gym' }] });
  check('the same tick twice is one entry', r.t.startsWith('Already done') && !r.bad && (await inbox(2)).length === 0, r.t);
  r = await tool('mark_done', { items: [{ item: 'passport' }, { item: 'first pass' }, { item: 'gym', day: 'yesterday' }, { item: 'gym', day: '2099-01-01' }] });
  check('dated items, goal steps and yesterday', r.t.includes('Done: Check the passport.') && r.t.includes('Done: First pass by 21 March.') && /Done: 🏋️ Gym, 1 hour, /.test(r.t) && r.t.includes('must be today or earlier'), r.t);
  r = await tool('log_study', { cfa_hours: 2.5, questions: 20, right_first_time: 14, readings_finished: ['Econ 2'], speaking_done: true });
  q = await inbox(5);
  check('study is logged', r.t.includes('2.5 h CFA, 20 questions, 14 right, finished Econ 2, speaking done') && q.length === 1 && q[0].op.cfaH === 2.5 && q[0].op.commDone === true && !('mlMin' in q[0].op), [r, q]);
  check('impossible numbers are refused', (await tool('log_study', { questions: 5, right_first_time: 9 })).bad && (await tool('log_study', {})).bad && (await inbox(6)).length === 0);
  r = await tool('add_items', { items: [{ text: 'Book the flat visit', when: 'by', date: addDays(today, 5), for: 'UBS start' }, { text: 'Call the placement unit', when: 'date' }, { text: 'gym 1 hour', when: 'daily' }, { text: 'Read one risk article', when: 'weekly', times: 2 }] });
  q = await inbox(6);
  check('adding, with a missing date and a repeat caught', r.t.includes('Added: Book the flat visit') && r.t.includes('it needs a date') && r.t.includes('Already there: 🏋️ Gym') && r.t.includes('2 times every week') && q.length === 2 && q[0].op.who === 'UBS start', r.t);
  r = await tool('read_today', {});
  check('new items are listed at once', r.t.includes('Read one risk article') && r.t.includes('Book the flat visit'), r.t);
  r = await tool('mark_done', { items: [{ item: 'risk article' }] });
  check('and can be ticked at once', r.t.includes('(1 of 2)') && (await inbox(8))[0].op.id === 'rec:cl8', r.t);
  await tool('save_note', { text: 'Finished the reading on the train', at: '9:05' });
  await tool('write_chapter', { title: 'Day one', body: 'It began.' });
  q = await inbox(9);
  check('notes and chapters keep the shape the app expects', q[0].t.startsWith('Finished') && q[0].at === '09:05' && q[1].chapter === true && q[1].title === 'Day one' && !q[0].op, q);
  check('a plan has to be a plan', (await tool('load_plan', { plan: { a: 1 } })).bad && !(await tool('load_plan', { plan: { compoundPlan: 1, daily: [] } })).bad && (await inbox(11))[0].op.pack.compoundPlan === 1);
  r = await tool('remove_items', { items: ['toastmasters', 'step:long|pl-cfa|pl-cfa-0'] });
  check('removing', r.t.includes('Removed: Toastmasters meeting.') && r.t.includes('only be changed in the app') && (await inbox(12))[0].op.do === 'drop', r.t);
  check('past days', (await tool('read_days', { from: today })).t.includes('"tasks"') && (await tool('read_days', { from: '2020-01-01', to: '2020-01-02' })).t.startsWith('Nothing'));

  /* the app collected everything, one entry failed */
  await call('/api/plan', { ...plan, board: { ...board, after: 13, missed: [2] } });
  r = await tool('read_today', {});
  check('collected entries stop waiting, failures are named', !r.t.includes('WAITING') && r.t.includes('COULD NOT BE APPLIED IN THE APP: tick LeetCode'), r.t);

  /* a new day before the app is opened */
  const next = addDays(today, 1), rolled = roll(tidy(board), next);
  check('tomorrow comes from the plan', rolled.day === next && rolled.today[0].t === 'CFA: Economics 3 and 4' && rolled.today.length === 3 && rolled.today.every(x => !x.done) && rolled.due[0].late === true && rolled.sent === today, rolled.today);
  const nw = roll(tidy({ ...board, thisWeek: { ...board.thisWeek, repeats: [{ id: 'rec:a', t: 'a', n: 2, of: 2, done: true }] } }), addDays(we, 1));
  check('a new week starts at zero', nw.thisWeek.repeats[0].n === 0 && !nw.thisWeek.repeats[0].done && nw.thisWeek.from === addDays(we, 1));
  check('two alike are not guessed', !find(tidy({ today: [{ id: 'task:1', t: 'Call Raghav about money' }, { id: 'task:2', t: 'Call Raghav about stock' }] }), 'call raghav').item);
  check('undo lowers a count', lay(tidy({ day: today, thisWeek: { repeats: [{ id: 'rec:a', t: 'a', n: 2, of: 2, done: true }] } }), [{ n: 1, day: today, op: { do: 'tick', id: 'rec:a', on: false } }]).thisWeek.repeats[0].n === 1);

  /* alerts */
  const b64 = push.b64u, un = push.unb64u, P = { name: 'ECDH', namedCurve: 'P-256' };
  const pub = un('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
  const pair = { privateKey: await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', x: b64(pub.slice(1, 33)), y: b64(pub.slice(33)), ext: true }, P, true, ['deriveBits']), publicKey: await crypto.subtle.importKey('raw', pub, P, true, []) };
  const sealed = await push.seal({ keys: { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' } }, 'When I grow up, I want to be a watermelon', { pair, salt: un('DGv6ra1nlYgDCS1FRnbzlw') });
  check('encryption matches the example in RFC 8291', b64(sealed) === 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  const phone = await crypto.subtle.generateKey(P, true, ['deriveBits']), sub = (n) => ({ endpoint: 'https://push.example/' + n, keys: { p256dh: null, auth: b64(crypto.getRandomValues(new Uint8Array(16))) } });
  const one = sub('live'), gone = sub('gone'); one.keys.p256dh = gone.keys.p256dh = b64(await crypto.subtle.exportKey('raw', phone.publicKey));
  check('devices register', (await call('/api/device', { sub: one, name: 'Phone' })).s === 200 && (await call('/api/device', { sub: gone, name: 'Old' })).s === 200 && (await call('/api/device', { sub: { endpoint: 'http://x' } })).s === 400);
  const sent = [], real = globalThis.fetch; globalThis.fetch = async (u, o) => { sent.push({ u, o }); return new Response(null, { status: u.endsWith('gone') ? 410 : 201 }); };
  const test = await call('/api/test', {});
  check('a test alert goes out and a dead device is forgotten', test.j.sent.length === 2 && test.j.sent.some(x => x.status === 201) && (await store.list({ prefix: 'dev:' })).size === 1, test.j);
  const m = sent.find(x => x.u.endsWith('live')), auth = /^vapid t=([^,]+), k=(.+)$/.exec(m.o.headers.Authorization), [h64, c64, s64] = auth[1].split('.');
  const vk = await crypto.subtle.importKey('raw', un(auth[2]), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), claims = JSON.parse(Buffer.from(c64, 'base64url'));
  check('the alert is signed by the owner key', auth[2] === c.j.vapid && await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, vk, un(s64), new TextEncoder().encode(h64 + '.' + c64)) && claims.aud === 'https://push.example' && claims.exp * 1000 > Date.now() && claims.exp * 1000 < Date.now() + 86400000 && /^https:/.test(claims.sub), claims);
  const open = async (body, s) => { const te = new TextEncoder(), d = new Uint8Array(body), salt = d.slice(0, 16), as = d.slice(21, 86), hk = async (sa, ikm, info, l) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sa, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), l * 8)); const ec = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', as, P, false, []) }, phone.privateKey, 256), ikm = await hk(un(s.keys.auth), new Uint8Array(ec), Buffer.concat([te.encode('WebPush: info\0'), un(s.keys.p256dh), as]), 32); const k = await crypto.subtle.importKey('raw', await hk(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']); const t = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: await hk(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12) }, k, d.slice(86))); return JSON.parse(new TextDecoder().decode(t.slice(0, -1))); };
  check('the phone can read it', (await open(m.o.body, one)).title === 'Compound can ring');
  sent.length = 0; const now = Date.now; Date.now = () => soon + 100; await bell.alarm();
  check('the first alert rings once, the next is set', sent.length === 1 && (await open(sent[0].o.body, one)).title === 'Economics 2' && store.alarmAt >= soon + 5000, sent.length);
  await call('/api/plan', plan);
  check('a rung alert does not come back', (await store.get('alarms')).every(a => !a.tag.startsWith('block')));
  sent.length = 0; Date.now = () => soon + 3 * 3600000; await bell.alarm(); Date.now = now;
  check('an alert hours late stays silent', sent.length === 0 && store.alarmAt === null);
  await call('/api/device', { remove: one.endpoint });
  check('a device can leave', (await store.list({ prefix: 'dev:' })).size === 0);
  globalThis.fetch = real;

  console.log(`bell: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
