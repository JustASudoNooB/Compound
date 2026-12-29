/* The app sends a "board": today, this week, this month, goals. These functions roll it on to a new day,
   lay entries on top that the app has not collected yet, find an item by its words, and print it. */

export const DAY = /^\d{4}-\d{2}-\d{2}$/;
const utc = ds => new Date(ds + 'T00:00:00Z');
export const addDays = (ds, n) => { const d = utc(ds); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const weekStart = ds => addDays(ds, -((utc(ds).getUTCDay() + 6) % 7));
export const monthEnd = ds => { const d = utc(ds.slice(0, 7) + '-01'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); };
export const nice = ds => utc(ds).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
// the user's own day: their time zone, and the hour at which they said a day ends
export function localDay(now, tz, ends) {
  const at = new Date(now - (ends || 0) * 3600000);
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at); }
  catch { return at.toISOString().slice(0, 10); }
}
export function clock(now, tz) { try { return new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(now)); } catch { return new Date(now).toISOString().slice(11, 16); } }

const arr = x => Array.isArray(x) ? x : [];
export function tidy(b) {
  b = b && typeof b === 'object' ? structuredClone(b) : {};
  for (const k of ['today', 'due', 'ahead', 'goals', 'later', 'missed', 'last14days']) b[k] = arr(b[k]);
  for (const [k, l] of [['thisWeek', ['repeats', 'dated']], ['thisMonth', ['repeats', 'dated', 'checkpoints']]]) { b[k] = b[k] && typeof b[k] === 'object' ? b[k] : {}; for (const x of l) b[k][x] = arr(b[k][x]); }
  return b;
}
const once = lists => { const seen = new Set(); return lists.flat().filter(x => x && !seen.has(x.id) && seen.add(x.id)); };

export function roll(b, today) {
  if (!b.day || b.day >= today) return b;
  const out = tidy(b), ahead = out.ahead.find(a => a.day === today), blank = x => ({ ...x, done: false, info: undefined });
  const dated = once([b.due, b.thisWeek.dated, b.thisMonth.dated]).filter(x => !x.done);
  out.today = arr(ahead && ahead.study).concat(b.today.filter(x => /^(habit|chore):/.test(x.id)).map(blank));
  out.due = dated.filter(x => x.due && x.due <= today).map(x => ({ ...x, late: x.due < today }));
  if (today > (b.thisWeek.to || '')) {
    const from = weekStart(today), to = addDays(from, 6);
    out.thisWeek = { from, to, repeats: b.thisWeek.repeats.map(x => ({ ...x, n: 0, done: false })), dated: dated.filter(x => x.due && x.due <= to) };
  }
  if (today.slice(0, 7) !== b.thisMonth.month) out.thisMonth = { month: today.slice(0, 7), repeats: b.thisMonth.repeats.map(x => ({ ...x, n: 0, done: false })), dated: dated.filter(x => x.due && x.due <= monthEnd(today)), checkpoints: [] };
  out.sent = b.day; out.day = today; out.closed = false;
  return out;
}

const groups = b => [b.today, b.due, b.thisWeek.repeats, b.thisWeek.dated, b.thisMonth.repeats, b.thisMonth.dated, b.goals.flatMap(g => arr(g.steps)), b.later];
export function lay(b, entries) {
  b = tidy(b); b.waiting = [];
  for (const e of entries) {
    const o = e.op; if (!o || e.n <= (b.after || 0)) continue;
    b.waiting.push(e);
    if (o.do === 'tick') for (const g of groups(b)) for (const x of g) {
      if (x.id !== o.id || (/^(habit|task|chore|prep):/.test(x.id) && e.day !== b.day)) continue;
      if (x.of) { x.n = Math.max(0, (x.n || 0) + (o.on === false ? -1 : 1) * (o.n || 1)); x.done = x.n >= x.of; } else x.done = o.on !== false;
    }
    if (o.do === 'study' && e.day === b.day) for (const x of b.today) if ((x.id === 'prep:ml' && o.mlItem) || (x.id === 'prep:speak' && o.commDone)) x.done = true;
    if (o.do === 'add') {
      const id = 'cl' + e.n, it = { id: 'once:' + id, t: o.t, done: false, who: o.who || undefined };
      if (o.when === 'daily') b.today.push({ ...it, id: 'habit:' + id });
      else if (o.when === 'today' || (o.when === 'date' && o.date === b.day)) b.today.push({ ...it, id: 'task:' + id, info: o.at });
      else if (o.when === 'weekly') b.thisWeek.repeats.push({ ...it, id: 'rec:' + id, n: 0, of: o.times || 1 });
      else if (o.when === 'monthly') b.thisMonth.repeats.push({ ...it, id: 'rec:' + id, n: 0, of: o.times || 1 });
      else if (o.when === 'later') b.later.push({ id: 'parked:' + id, t: o.t, until: o.date });
      else if (o.when === 'goal') b.goals.push({ id: 'goal:short|' + id, t: o.t, due: o.date, steps: arr(o.steps).map((s, i) => ({ id: `step:short|${id}|${id}-${i}`, t: s, done: false })) });
      else { const base = o.date || b.day; it.due = o.when === 'week' ? addDays(weekStart(base), 6) : o.when === 'month' ? monthEnd(base) : base; (o.when === 'month' ? b.thisMonth.dated : it.due <= (b.thisWeek.to || '') ? b.thisWeek.dated : b.thisMonth.dated).push(it); }
    }
    if (o.do === 'drop') { const cut = l => l.filter(x => x.id !== o.id); b.today = cut(b.today); b.due = cut(b.due); b.later = cut(b.later); for (const k of ['repeats', 'dated']) { b.thisWeek[k] = cut(b.thisWeek[k]); b.thisMonth[k] = cut(b.thisMonth[k]); } }
  }
  return b;
}

const SKIP = new Set('a an and at by did do done finished for from i in it my of on or the this to today was week with'.split(' '));
const words = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(w => w && !SKIP.has(w));
export const plain = s => words(s).join(' ');
const hit = (w, list) => list.some(x => x === w || (w.length > 2 && x.startsWith(w)) || (x.length > 3 && w.startsWith(x)));
// one item, or the closest few when it is not clear which one is meant
export function find(b, what) {
  const all = groups(b), s = String(what || '').trim();
  for (const g of all) { const x = g.find(y => y.id === s); if (x) return { item: x }; }
  const w = words(s); if (!w.length) return { near: [] };
  const scored = all.flatMap((g, i) => g.map(x => { const t = words(x.t); return { x, i, share: w.filter(y => hit(y, t)).length / w.length }; })).filter(y => y.share > 0);
  const best = Math.max(0, ...scored.map(y => y.share)), top = once([scored.filter(y => y.share === best).map(y => y.x)]);
  if (best >= .6) {
    if (top.length === 1) return { item: top[0] };
    for (let i = 0; i < all.length; i++) { const here = scored.filter(y => y.share === best && y.i === i); if (here.length === 1) return { item: here[0].x }; if (here.length) break; }
  }
  return { near: once([scored.sort((p, q) => q.share - p.share).map(y => y.x)]).slice(0, 5) };
}
export const twin = (b, text) => { const p = plain(text); return p ? groups(b).slice(0, 6).concat([b.later]).flat().find(x => plain(x.t) === p) : undefined; };

export const opText = o => o.do === 'tick' ? (o.on === false ? 'undo ' : 'tick ') + (o.t || o.id) : o.do === 'add' ? 'add ' + o.t : o.do === 'drop' ? 'remove ' + (o.t || o.id) : o.do === 'plan' ? 'load a plan' : 'study: ' + studyText(o);
export const studyText = o => [o.cfaH && o.cfaH + ' h CFA', o.qs && o.qs + ' questions' + (o.correct != null ? ', ' + o.correct + ' right' : ''), arr(o.readings).length && 'finished ' + o.readings.join(', '), o.mlMin && o.mlMin + ' min ML', o.mlItem && 'ML item done', o.commDone && 'speaking done', o.testPct != null && 'topic test ' + o.testPct + '%', o.mockPct != null && 'mock ' + o.mockPct + '%', o.errLog && 'error log written'].filter(Boolean).join(', ');

const line = x => `[${x.of > 1 ? (x.n || 0) + '/' + x.of : x.done ? 'x' : ' '}] ${x.id} · ${x.t}` + [x.info, x.who && 'for ' + x.who, x.late ? 'overdue since ' + nice(x.due) : x.due && 'by ' + nice(x.due)].filter(Boolean).map(s => ' · ' + s).join('');
const tally = l => l.reduce((a, x) => { const of = x.of || 1; a[0] += x.of ? Math.min(x.n || 0, of) : x.done ? 1 : 0; a[1] += of; return a; }, [0, 0]).join(' of ');
export function show(b) {
  const out = [], put = (title, list) => { if (list.length) out.push('', title, ...list.map(line)); };
  out.push(`${nice(b.day)}${b.week ? ' · study ' + b.week : ''}${b.plan ? ' · plan: ' + b.plan : ''}${b.closed ? ' · day closed' : ''}`);
  if (b.sent) out.push(`The app was last open on ${nice(b.sent)}, so today's list comes from the plan. Nothing ticked in the app today is known yet.`);
  put(`TODAY, ${tally(b.today)} done`, b.today);
  put('DUE NOW', b.due.filter(x => !x.done));
  put(`EVERY WEEK, ${tally(b.thisWeek.repeats)} done since ${b.thisWeek.from ? nice(b.thisWeek.from) : 'Monday'}`, b.thisWeek.repeats);
  put('THIS WEEK, DATED', b.thisWeek.dated.filter(x => !b.due.some(y => y.id === x.id && !y.done)));
  put('EVERY MONTH', b.thisMonth.repeats);
  put('THIS MONTH, DATED', b.thisMonth.dated.filter(x => !b.due.concat(b.thisWeek.dated).some(y => y.id === x.id)));
  put('STUDY CHECKPOINTS THIS MONTH', b.thisMonth.checkpoints);
  if (b.goals.length) out.push('', 'GOALS', ...b.goals.flatMap(g => [`${g.t}${g.due ? ' · ' + g.due : ''}${g.status ? ' · ' + g.status : ''}`, ...arr(g.steps).map(s => '  ' + line(s))]));
  if (b.study) out.push('', `STUDY · rank ${b.study.rank} · streak ${b.study.streak} · ${b.study.xp} xp (${b.study.ahead_of_par >= 0 ? '+' : ''}${b.study.ahead_of_par} against plan)`, ...arr(b.study.week_checks).map(c => '  ' + c));
  if (b.last14days.length) out.push('', 'KEPT, LAST DAYS: ' + b.last14days.map(d => `${nice(d.day)} ${d.kept}/${d.of}`).join(', '));
  if (b.later.length) out.push('', 'OPENS LATER', ...b.later.map(x => `${x.id} · ${x.t}${x.until ? ' · from ' + nice(x.until) : ''}`));
  const ahead = b.ahead.find(a => a.day === addDays(b.day, 1)); if (ahead) out.push('', 'TOMORROW: ' + ahead.study.map(x => x.t).join(' | '));
  if (b.waiting && b.waiting.length) out.push('', `WAITING FOR THE APP TO OPEN (${b.waiting.length}): ` + b.waiting.slice(-12).map(e => opText(e.op)).join('; '));
  if (b.failed && b.failed.length) out.push('', 'COULD NOT BE APPLIED IN THE APP: ' + b.failed.map(e => opText(e.op)).join('; '));
  return out.join('\n');
}
