/* The Plan page: loading a plan, ticking by day, week and month, entries from Claude, sync between two devices.
   The plan in this file is made up. */
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  .replace('<script src="./library.js"></script>', () => '<script>' + fs.readFileSync(path.join(ROOT, 'library.js'), 'utf8') + '</script>');
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const check = (l, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + l + (c || x === undefined ? '' : '  [' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 500) + ']')); if (!c) fails++; };
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const rel = n => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return iso(d); };
const T = rel(0), wd = (new Date().getDay() + 6) % 7, WS = rel(-wd), WE = rel(6 - wd), ME = iso(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0));
const J = JSON.stringify;

const pack = { compoundPlan: 1, id: 'sample', rev: 1, name: 'Sample year',
  daily: [{ id: 'walk', t: 'Walk, 30 minutes', emoji: '🚶', match: ['walk'] }, { id: 'read', t: 'Read ten pages', emoji: '📖' }],
  weekly: [{ id: 'swim', t: 'Swim', times: 2 }, { id: 'old', t: 'Ended last week', times: 1, to: rel(-wd - 1) }, { id: 'next', t: 'Starts next week', times: 1, from: rel(7 - wd) }],
  monthly: [{ id: 'budget', t: 'Go through the budget', times: 1 }],
  once: [{ id: 'dentist', t: 'Book the dentist', from: T, to: T }, { id: 'late', t: 'Renew the library card', from: rel(-20), to: rel(-10), who: 'the library' }, { id: 'week', t: 'Fix the bicycle', from: WS, to: WE }, { id: 'big', t: 'Choose a course', from: T, to: ME, big: 1 }],
  goals: [{ id: 'run', t: 'Run ten kilometres', due: rel(200), note: 'Slowly.', steps: ['Three kilometres', 'Five kilometres'] }, { id: 'sea', t: 'Swim in the sea', due: rel(900), long: 1, steps: [] }],
  parked: [{ id: 'piano', t: 'Learn the piano', until: rel(100) }] };

async function boot(seed, fetchImpl) {
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://example.org/Compound/', beforeParse(w) {
    Object.keys(seed || {}).forEach(k => w.localStorage.setItem(k, seed[k]));
    w.Audio = function () { return { play: () => Promise.resolve(), pause() {}, addEventListener() {} }; };
    w.scrollTo = () => {}; w.fetch = fetchImpl || (() => Promise.reject(new Error('offline')));
    w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} }));
    w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.Response = Response;
    Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
    w.errors = []; w.addEventListener('error', e => w.errors.push(e.message)); w.addEventListener('unhandledrejection', e => w.errors.push(String(e.reason))); } });
  await wait(450); return dom.window;
}
const get = (w, k) => JSON.parse(w.localStorage.getItem('compound:' + k) || 'null');
const xp = w => (get(w, 'meta:app') || {}).bonusXp || 0;

(async () => {
  const base = { 'compound:meta:app': J({ lastActiveDate: T }), 'compound-looks-seen': '4',
    'compound:meta:habits': J({ list: [{ id: 'h1', name: 'Evening walk', emoji: '🌳', hue: 120, createdAt: rel(-30) }], log: { [rel(-1)]: { h1: 1 }, [rel(-2)]: { h1: 1 } }, perfect: {}, weekBonus: {}, miles: {} }),
    'compound:meta:goals': J({ longTerm: [], shortTerm: [{ id: 'mine', title: 'My own goal', stats: { planned: 0, completed: 0 }, steps: [] }] }) };
  let w = await boot(base), d = w.document, q = s => d.querySelector(s), qa = s => [...d.querySelectorAll(s)], text = () => q('#viewRoot').textContent;
  const tab = async t => { q('[data-tab="' + t + '"]').click(); await wait(30); }, view = async v => { q('.pl-seg [data-v="' + v + '"]').click(); await wait(30); };
  const row = s => qa('.pl-row').find(r => r.textContent.includes(s)), tick = async s => { row(s).querySelector('.tick').click(); await wait(30); };

  console.log('--- loading a plan');
  check('Today shows no plan strip before there is a plan', !/Plan ·/.test(text()));
  await tab('plan');
  check('an existing habit shows without a plan', !!row('Evening walk'));
  q('[data-pl="paste"]').click(); await wait(30);
  q('#plText').value = 'Here is your plan:\n```json\n{ broken'; q('#plUse').click(); await wait(60);
  check('an incomplete plan is refused and nothing changes', !!q('#plText') && !get(w, 'meta:plan'));
  q('#plText').value = 'Here is your plan:\n```json\n' + J(pack) + '\n```\nCopy all of it.'; q('#plUse').click(); await wait(300);
  let P = get(w, 'meta:plan'), H = get(w, 'meta:habits'), G = get(w, 'meta:goals');
  check('the plan is stored', P && P.id === 'sample' && Object.keys(P.once).length === 4 && Object.keys(P.rec).length === 4 && Object.keys(P.parked).length === 1);
  check('a habit already kept is reused, with its history', H.list.length === 2 && P.map.walk === 'h1' && H.list[0].name === 'Evening walk' && H.log[rel(-1)].h1 === 1 && H.list[1].name === 'Read ten pages', H.list);
  check('goals are added next to his own', G.shortTerm.length === 2 && G.shortTerm[0].id === 'mine' && G.longTerm.length === 1 && G.shortTerm[1].steps.length === 2);

  console.log('--- today');
  check('due and overdue items lead', /Due now/.test(text()) && !!row('Book the dentist') && row('Renew the library card').classList.contains('late') && /for the library/.test(row('Renew the library card').textContent), text());
  check('daily items and open weekly ones are there', !!row('Evening walk') && !!row('Read ten pages') && /Still open this week/.test(text()) && !!row('Swim') && !!row('Fix the bicycle'));
  check('items outside their dates are not', !row('Ended last week') && !row('Starts next week'));
  check('the count starts at zero', /0 of 4/.test(q('.pl-t').textContent), q('.pl-t').textContent);
  let x0 = xp(w);
  await tick('Read ten pages');
  check('ticking a daily item is the same tick as in Habits', get(w, 'meta:habits').log[T][P.map.read] && row('Read ten pages').classList.contains('done') && /1 of 4/.test(q('.pl-t').textContent) && xp(w) - x0 === 5, xp(w) - x0);
  await tick('Read ten pages'); check('and it can be undone', !(get(w, 'meta:habits').log[T] || {})[P.map.read] && xp(w) === x0);
  await tick('Book the dentist'); check('a dated item is ticked with +20 xp and stays visible today', !!get(w, 'meta:plan').once.dentist.done && xp(w) - x0 === 20 && row('Book the dentist').classList.contains('done'));
  await tick('Swim'); check('a twice-a-week item counts', get(w, 'meta:plan').log['W' + WS].swim.n === 1 && /1\/2/.test(row('Swim').textContent));
  await tick('Swim'); check('done twice, it leaves the open list', !row('Swim') && get(w, 'meta:plan').log['W' + WS].swim.n === 2);

  console.log('--- week, month, year');
  await view('week');
  check('the week shows seven days and the repeats', qa('.pl-bars div').length === 7 && /2\/2/.test(row('Swim').textContent) && !!row('Fix the bicycle') && !!row('Renew the library card'));
  row('Swim').querySelector('[data-pl="less"]').click(); await wait(30);
  check('one less works', get(w, 'meta:plan').log['W' + WS].swim.n === 1);
  q('[data-pl="nav"][data-n="1"]').click(); await wait(30);
  check('next week shows what starts then, not yet tickable', !!row('Starts next week') && row('Starts next week').querySelector('.tick').disabled);
  q('[data-pl="nav"][data-n="-1"]').click(); q('[data-pl="nav"][data-n="-1"]').click(); await wait(30);
  check('last week shows what ran then', !!row('Ended last week') && !row('Starts next week'));
  await view('month');
  check('the month shows monthly and larger dated items', !!row('Go through the budget') && !!row('Choose a course') && /Daily items kept/.test(text()));
  await tick('Go through the budget'); check('a monthly tick is kept under the month', get(w, 'meta:plan').log['M' + T.slice(0, 7)].budget.n === 1);
  await view('year');
  check('goals and parked items are on the year view', /Run ten kilometres/.test(text()) && /Swim in the sea/.test(text()) && /Learn the piano/.test(text()) && /My own goal/.test(text()));
  x0 = xp(w); await tick('Three kilometres'); check('a goal step ticks here too', get(w, 'meta:goals').shortTerm[1].steps[0].done && xp(w) > x0);

  console.log('--- adding and removing');
  const add = async (t, when) => { q('#plNew').value = t; q('#plWhen').value = when; q('[data-pl="add"]').click(); await wait(40); };
  await add('Water the plants', 'week'); check('an item for this week', !!row('Water the plants') && q('.pl-seg .on').dataset.v === 'week');
  await add('Stretch', 'daily'); check('a daily item becomes a habit', get(w, 'meta:habits').list.some(h => h.name === 'Stretch') && !!row('Stretch'));
  await add('Post the letter', 'today'); check('an item for today becomes a task of today', get(w, 'day:' + T).tasks.some(t => t.text === 'Post the letter') && /Just today/.test(text()));
  await add('<img src=x onerror=alert(1)>', 'month'); check('typed text is never run as code', !q('#viewRoot img[src="x"]') && !!row('<img src=x'));
  q('[data-pl="edit"]').click(); await wait(30); row('<img src=x').querySelector('[data-pl="drop"]').click(); await wait(30);
  check('removing', !row('<img src=x')); q('[data-pl="edit"]').click(); await wait(30);
  await tab('today'); check('Today carries a plan strip', /Plan · \d+ of \d+ today/.test(text()), text().slice(0, 300));

  console.log('--- a newer plan');
  await tab('plan'); q('[data-pl="paste"]').click(); await wait(30);
  q('#plText').value = J({ ...pack, rev: 2, weekly: [{ id: 'swim', t: 'Swim, one kilometre', times: 3 }], remove: ['once:big'] }); q('#plUse').click(); await wait(300);
  P = get(w, 'meta:plan');
  check('ticks survive, texts change, removed items go', P.rec.swim.t === 'Swim, one kilometre' && P.rec.swim.times === 3 && P.log['W' + WS].swim.n === 1 && !!P.once.dentist.done && P.once.big.x === 1 && P.log['M' + T.slice(0, 7)].budget.n === 1);
  check('nothing is added twice', get(w, 'meta:habits').list.length === 3 && get(w, 'meta:goals').shortTerm.length === 2 && get(w, 'meta:goals').shortTerm[1].steps[0].done);
  check('no errors so far', w.errors.length === 0, w.errors.join('|'));

  console.log('--- entries from Claude');
  const { Bell, default: worker } = await import('../bell/src/index.js');
  class Store { constructor() { this.m = new Map(); } async get(k) { return Array.isArray(k) ? new Map(k.filter(x => this.m.has(x)).map(x => [x, structuredClone(this.m.get(x))])) : structuredClone(this.m.get(k)); } async put(k, v) { for (const [a, b] of typeof k === 'string' ? [[k, v]] : Object.entries(k)) this.m.set(a, structuredClone(b)); } async delete(k) { for (const x of [].concat(k)) this.m.delete(x); } async list({ prefix = '', start = '', end, limit = 1e9 } = {}) { return new Map([...this.m.entries()].filter(([k]) => k.startsWith(prefix) && k >= start && (end === undefined || k < end)).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(0, limit)); } async setAlarm() {} async deleteAlarm() {} }
  const bell = new Bell({ storage: new Store() }), env = { BELL: { idFromName: x => x, get: () => bell } }, URL0 = 'https://bell.example.workers.dev';
  const net = (u, o) => String(u).startsWith(URL0) ? worker.fetch(new Request(u, { method: (o && o.method) || 'GET', headers: o && o.headers, body: o && o.body }), env) : Promise.reject(new Error('offline'));
  const dump = x => Object.fromEntries(Object.keys(x.localStorage).map(k => [k, x.localStorage.getItem(k)]));
  const seed1 = dump(w); w.close(); w = await boot(seed1, net); d = w.document;
  await tab('plan'); q('[data-pl="bell"]').click(); await wait(30);
  check('the connect card shows before connecting', !!q('.pl-top [data-pl="bell"]'));
  q('#blUrl').value = 'bell.example.workers.dev'; q('#blGo').click(); await wait(400);
  check('the connect card goes as soon as it is connected', !q('.pl-top') && !!q('#blMcp'));
  const conf = JSON.parse(w.localStorage.getItem('compound-bell'));
  check('Compound connects to its helper', conf && conf.mcp.length === 48 && conf.key.length >= 32, conf);
  check('the key is not part of the ledger, so it is never exported or synced', !Object.keys(dump(w)).filter(k => k.startsWith('compound:')).some(k => dump(w)[k].includes(conf.key)));
  const tool = async (name, args) => { const r = await (await net(URL0 + '/mcp/' + conf.mcp, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: J({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args || {} } }) })).json(); return r.result.content[0].text; };
  let r = await tool('read_today');
  check('Claude reads the same day', r.includes('Evening walk') && r.includes('Swim, one kilometre') && r.includes('[1/3] rec:swim') && r.includes('Run ten kilometres') && r.includes('Learn the piano'), r);
  r = await tool('mark_done', { items: [{ item: 'walk' }, { item: 'swim', times: 2 }, { item: 'bicycle' }, { item: 'library card' }, { item: 'five kilometres' }, { item: 'letter' }] });
  check('and ticks from a chat', (r.match(/Done:/g) || []).length === 6, r);
  await tool('add_items', { items: [{ text: 'Buy running shoes', when: 'week' }, { text: 'Cold shower', when: 'daily' }, { text: 'Visit the museum', when: 'by', date: rel(20), for: 'a friend' }] });
  await tool('save_note', { text: 'Walked along the river and it rained' });
  d.dispatchEvent(new w.Event('visibilitychange')); await wait(500);
  P = get(w, 'meta:plan'); H = get(w, 'meta:habits');
  check('the open app takes it in by itself', H.log[T].h1 && P.log['W' + WS].swim.n === 3 && !!P.once.week.done && !!P.once.late.done && get(w, 'meta:goals').shortTerm[1].steps[1].done && get(w, 'day:' + T).tasks.find(t => t.text === 'Post the letter').completed, P);
  check('new objectives too', Object.values(P.once).some(o => o.t === 'Buy running shoes' && o.to === WE) && H.list.some(h => h.name === 'Cold shower') && Object.values(P.once).some(o => o.t === 'Visit the museum' && o.who === 'a friend' && o.to === rel(20)));
  check('and the note is in the story', J(get(w, 'story:' + T)).includes('along the river'));
  await wait(4600);
  r = await tool('read_today'); check('Claude sees that it arrived', !r.includes('WAITING') && r.includes('[3/3] rec:swim') && r.includes('Buy running shoes'), r);
  const before = J([get(w, 'meta:plan').log, xp(w)]); d.dispatchEvent(new w.Event('visibilitychange')); await wait(200);
  check('nothing is applied twice', J([get(w, 'meta:plan').log, xp(w)]) === before);
  bell.queue([{ day: T, op: { do: 'tick', id: 'rec:nothere', t: 'A ghost', on: true } }]); await wait(20); d.dispatchEvent(new w.Event('visibilitychange')); await wait(4800);
  r = await tool('read_today'); check('an entry that could not be used is reported back', r.includes('COULD NOT BE APPLIED IN THE APP: tick A ghost'), r.slice(-300));

  console.log('--- two devices');
  const M = (k, a, b) => JSON.parse(w.__compoundMerge('compound:' + k, J(a), J(b), 2, 1));
  const m = M('meta:plan', { rec: { a: { t: 'new text', up: '2' } }, once: { o: { t: 'o', done: null, up: '1' } }, log: { W1: { a: { n: 1, up: '1' } } }, ops: { 1: 'x' } }, { rec: { a: { t: 'old text', up: '1' }, b: { t: 'only there', up: '1' } }, once: { o: { t: 'o', done: '2027', up: '3' } }, log: { W1: { a: { n: 2, up: '5' } }, W2: { a: { n: 1, up: '1' } } }, ops: { 2: 'x' } });
  check('the newest edit of each item wins, whoever made it', m.rec.a.t === 'new text' && !!m.rec.b && m.once.o.done === '2027' && m.log.W1.a.n === 2 && m.log.W2.a.n === 1 && m.ops[1] && m.ops[2], m);
  const link = URL0 + '|' + conf.key, second = await boot({ 'compound:meta:app': J({ lastActiveDate: T }), 'compound-looks-seen': '4' }, net);
  second.location.hash = '#bell=' + Buffer.from(link).toString('base64url'); await wait(100); second.document.getElementById('blGo').click(); await wait(500);
  const s2 = get(second, 'meta:plan'), h2 = get(second, 'meta:habits');
  check('a second device without sync catches up from the helper', s2 && Object.values(s2.once).some(o => o.t === 'Buy running shoes') && h2.list.some(h => h.name === 'Cold shower'), s2);
  check('no errors', w.errors.concat(second.errors).length === 0, w.errors.concat(second.errors).join('|'));
  console.log(fails ? fails + ' FAILURES' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
