/* What Claude can do here. Each tool returns text; writes go into the queue the app collects. */
import { DAY, addDays, nice, clock, find, twin, show, studyText } from './board.js';

export const INSTRUCTIONS = `Compound is the user's own app for what they promised themselves: daily items, weekly and monthly ones, dated tasks, a study plan, goals and a daily story. Whatever you save here shows in the app the next time it is open.

Keep it up to date in every chat, without being asked:
- They did something (studied, trained, practised, finished, skipped): mark_done or log_study in the same turn.
- They planned, promised or were given something with a time (today, this week, by a date, every month): add_items. Not for ideas they are only weighing up, nor for your own suggestions until they accept them.
- They tell you about their day: save_note, in their words, with the time.
- Before planning their day, saying how they are doing, or ticking something whose id you do not have: read_today, then use its ids.
- If you save the same thing in another personal tool (Jarvis, for example), save it here as well.
Do not ask permission for these saves; say in a few words what you saved. Ask only when you cannot tell which item or which day is meant. A question alone saves nothing.
Never save confidential information about an employer, its clients or its systems, and never passwords or account numbers. Put such work in general words ("finished the monthly report").
A day ends at the hour set in the app, and the tools already use the user's time zone.`;

const str = (description, more) => ({ type: 'string', description, ...more });
const day = str('YYYY-MM-DD, "today" or "yesterday". Default: today.');
const list = (items, max = 30) => ({ type: 'array', minItems: 1, maxItems: max, items });
const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const write = (title, idempotent) => ({ title, readOnlyHint: false, destructiveHint: false, idempotentHint: !!idempotent, openWorldHint: false });
const read = title => ({ title, readOnlyHint: true, openWorldHint: false });

export const TOOLS = [
  { name: 'read_today', annotations: read('Read today'), description: 'Everything on the plan now, with ids and what is done: today, overdue, this week, this month, goals, study rank and tomorrow. Use it before planning the day, reporting progress, or ticking an item whose id you do not have.', inputSchema: obj({}) },
  { name: 'read_days', annotations: read('Read past days'), description: 'How past days went, up to 21 days back: what was planned and kept, study numbers, habits, notes.', inputSchema: obj({ from: str('First day, YYYY-MM-DD.'), to: str('Last day, YYYY-MM-DD. Default: today.') }, ['from']) },
  { name: 'mark_done', annotations: write('Tick items'), description: 'Tick (or untick) things that are on the plan: habits, tasks, weekly and monthly items, dated items, goal steps. For study hours, questions or scores use log_study instead.', inputSchema: obj({ items: list(obj({ item: str('The id from read_today, or a few words of the item ("gym", "leetcode").'), done: { type: 'boolean', description: 'false to untick. Default true.' }, times: { type: 'integer', minimum: 1, maximum: 31, description: 'For weekly and monthly items: how many more were done. Default 1.' }, day }, ['item'])) }, ['items']) },
  { name: 'log_study', annotations: write('Log study'), description: 'Add study done on a day to the study log. Numbers are added to what is already logged for that day, so send only what is new. It ticks the study items by itself when enough is done.', inputSchema: obj({ day, cfa_hours: { type: 'number', minimum: 0, maximum: 16 }, questions: { type: 'integer', minimum: 0, maximum: 400 }, right_first_time: { type: 'integer', minimum: 0, maximum: 400 }, readings_finished: { type: 'array', items: { type: 'string' }, maxItems: 10, description: 'Short names as in the plan, such as "Econ 2" or "FSA 7".' }, error_log_written: { type: 'boolean' }, ml_minutes: { type: 'integer', minimum: 0, maximum: 600 }, ml_item_done: { type: 'boolean', description: 'The ML or code item of the day is finished.' }, speaking_done: { type: 'boolean' }, topic_test_percent: { type: 'number', minimum: 0, maximum: 100 }, mock_percent: { type: 'number', minimum: 0, maximum: 100 } }) },
  { name: 'add_items', annotations: write('Add items'), description: 'Put new objectives on the plan. when: today; date (one day, needs date); week or month (some time in the week or month of date, default the current one); by (needs date); daily, weekly, monthly (repeats; times = how many per week or month); later (parked, date = when it opens); goal (date = target, steps = parts).', inputSchema: obj({ items: list(obj({ text: str('Short and concrete, starting with a verb.', { maxLength: 140 }), when: { type: 'string', enum: ['today', 'date', 'week', 'month', 'by', 'daily', 'weekly', 'monthly', 'later', 'goal'] }, date: str('YYYY-MM-DD.'), at: str('Start time HH:MM, for today.'), minutes: { type: 'integer', minimum: 1, maximum: 600 }, times: { type: 'integer', minimum: 1, maximum: 31 }, for: str('Which goal or part of life it serves.', { maxLength: 40 }), note: str('For a goal.', { maxLength: 200 }), steps: { type: 'array', items: { type: 'string', maxLength: 80 }, maxItems: 20 } }, ['text', 'when'])) }, ['items']) },
  { name: 'remove_items', annotations: { ...write('Remove items'), destructiveHint: true }, description: 'Take items off the plan. Only when the user asks for it. Their history stays.', inputSchema: obj({ items: list(str('The id from read_today, or a few words of the item.')) }, ['items']) },
  { name: 'save_note', annotations: write('Save a moment'), description: 'Add a moment to the story of a day, in the user\'s own words.', inputSchema: obj({ text: str('What happened.', { maxLength: 600 }), at: str('HH:MM. Default: now, or none for an earlier day.'), day }, ['text']) },
  { name: 'write_chapter', annotations: write('Write the chapter', true), description: 'Save the finished chapter of a day, only when the user asks you to write it. Read the day first with read_days and use only what is there.', inputSchema: obj({ day, title: str('A short title.', { maxLength: 90 }), body: str('The chapter, plain text, blank lines between paragraphs.', { maxLength: 9000 }) }, ['title', 'body']) },
  { name: 'load_plan', annotations: write('Load a plan', true), description: 'Load or update a whole plan in Compound\'s own format ({"compoundPlan":1, ...}). Ticks already made stay.', inputSchema: obj({ plan: { type: 'object', description: 'The plan object.' } }, ['plan']) }
];

const text = (t, bad) => ({ content: [{ type: 'text', text: t }], ...(bad ? { isError: true } : {}) });
const clean = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const HM = /^([01]?\d|2[0-3]):[0-5]\d$/;
const when = (v, today) => { const s = String(v || 'today').trim().toLowerCase(); return s === 'today' ? today : s === 'yesterday' ? addDays(today, -1) : DAY.test(s) ? s : null; };
const WAIT = ' Compound shows it the next time it is open.';

/* d: { today, now, tz, board (rolled on, with waiting entries laid on top) or null, facts(from, to), queue(entries) } */
export async function run(name, a, d) {
  a = a && typeof a === 'object' ? a : {};
  const b = d.board, today = d.today;
  if (name === 'read_today') return text(b ? show(b) : 'Compound has not sent its plan yet. Ask the user to open Compound once while it is connected to the helper. add_items, log_study and save_note already work.');
  if (name === 'read_days') {
    const from = when(a.from, today), to = when(a.to, today); if (!from || !to || from > to) return text('Give the days as YYYY-MM-DD, from before to.', true);
    const got = await d.facts(from, to); return text(got.length ? got.map(f => JSON.stringify(f)).join('\n') : 'Nothing is stored for those days. Compound keeps the last 21 days it was opened on.');
  }
  if (name === 'mark_done' || name === 'remove_items') {
    const drop = name === 'remove_items', out = [], ops = [];
    for (const raw of (Array.isArray(a.items) ? a.items : []).slice(0, 30)) {
      const x = typeof raw === 'string' ? { item: raw } : raw || {}, ds = when(x.day, today), want = clean(x.item, 200);
      if (!ds || ds > today) { out.push(`Not saved: "${want}", the day must be today or earlier (YYYY-MM-DD).`); continue; }
      const f = b ? find(b, want) : /^(habit|task|chore|rec|once|step|prep|parked):./.test(want) ? { item: { id: want, t: want } } : { near: [] };
      if (!f.item) { out.push(`Not clear: "${want}".` + (f.near.length ? ' Closest: ' + f.near.map(y => `${y.id} (${y.t})`).join('; ') + '.' : ' Nothing like it is on the plan. Use add_items to put it there.')); continue; }
      const it = f.item, on = x.done !== false;
      if (!drop && /^parked:/.test(it.id)) { out.push(`"${it.t}" is parked for later, so there is nothing to tick.`); continue; }
      if (drop && /^(step|prep|chore):/.test(it.id)) { out.push(`"${it.t}" can only be changed in the app.`); continue; }
      if (!drop && !it.of && ds === (b && b.day) && !!it.done === on) { out.push(`Already ${on ? 'done' : 'open'}: ${it.t}.`); continue; }
      ops.push({ day: ds, op: drop ? { do: 'drop', id: it.id, t: it.t } : { do: 'tick', id: it.id, t: it.t, on, ...(it.of && x.times > 1 ? { n: Math.min(31, Math.round(x.times)) } : {}) } });
      if (drop) { out.push(`Removed: ${it.t}.`); continue; }
      if (it.of) it.n = Math.max(0, (it.n || 0) + (on ? 1 : -1) * Math.max(1, Math.round(x.times || 1))); else it.done = on;
      out.push((on ? 'Done: ' : 'Open again: ') + it.t + (it.of ? ` (${it.n} of ${it.of})` : '') + (ds === today ? '' : ', ' + nice(ds)) + '.');
    }
    if (!out.length) return text('Say which items.', true);
    if (ops.length) await d.queue(ops);
    return text(out.join('\n') + (ops.length ? '\n' + WAIT.trim() : ''), !ops.length && !out.some(o => /^Already/.test(o)));
  }
  if (name === 'log_study') {
    const ds = when(a.day, today); if (!ds || ds > today) return text('The day must be today or earlier (YYYY-MM-DD).', true);
    const num = (v, max) => v == null || !isFinite(+v) ? undefined : Math.max(0, Math.min(max, +v)), yes = v => typeof v === 'boolean' ? v : undefined;
    const o = { do: 'study', cfaH: num(a.cfa_hours, 16), qs: num(a.questions, 400), correct: num(a.right_first_time, 400), readings: Array.isArray(a.readings_finished) ? a.readings_finished.map(r => clean(r, 30)).filter(Boolean).slice(0, 10) : undefined, errLog: yes(a.error_log_written), mlMin: num(a.ml_minutes, 600), mlItem: yes(a.ml_item_done), commDone: yes(a.speaking_done), testPct: num(a.topic_test_percent, 100), mockPct: num(a.mock_percent, 100) };
    if (o.correct != null && o.correct > (o.qs || 0)) return text('Right first time cannot be more than the questions done.', true);
    for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
    if (Object.keys(o).length < 2) return text('Give at least one number or finished item.', true);
    await d.queue([{ day: ds, op: o }]); return text(`Logged for ${nice(ds)}: ${studyText(o) || 'updated'}.` + WAIT);
  }
  if (name === 'add_items') {
    const out = [], ops = [];
    for (const x of (Array.isArray(a.items) ? a.items : []).slice(0, 30)) {
      const t = clean(x && x.text, 140), w = x && x.when; if (!t) continue;
      const date = x.date ? when(x.date, today) : undefined;
      if (x.date && !date) { out.push(`Not saved: "${t}", the date must be YYYY-MM-DD.`); continue; }
      if ((w === 'date' || w === 'by') && !date) { out.push(`Not saved: "${t}", it needs a date.`); continue; }
      if (w === 'date' && date < today) { out.push(`Not saved: "${t}", ${nice(date)} has passed.`); continue; }
      const same = b && twin(b, t); if (same) { out.push(`Already there: ${same.t} (${same.id}).`); continue; }
      const o = { do: 'add', t, when: w, date, at: HM.test(x.at || '') ? x.at : undefined, mins: x.minutes, times: x.times, who: clean(x.for, 40) || undefined, note: clean(x.note, 200) || undefined, steps: Array.isArray(x.steps) ? x.steps.map(s => clean(s, 80)).filter(Boolean).slice(0, 20) : undefined };
      for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
      ops.push({ day: today, op: o });
      out.push(`Added: ${t} (${({ today: 'today', date: date && nice(date), week: 'this week', month: 'this month', by: 'by ' + (date && nice(date)), daily: 'every day', weekly: (x.times > 1 ? x.times + ' times ' : '') + 'every week', monthly: (x.times > 1 ? x.times + ' times ' : '') + 'every month', later: date ? 'opens ' + nice(date) : 'for later', goal: 'goal' + (date ? ' for ' + nice(date) : '') })[w] || w}).`);
    }
    if (!out.length) return text('Say what to add and when.', true);
    if (ops.length) await d.queue(ops);
    return text(out.join('\n') + (ops.length ? '\n' + WAIT.trim() : ''), !ops.length && !out.some(o => /^Already/.test(o)));
  }
  if (name === 'save_note') {
    const ds = when(a.day, today), t = clean(a.text, 600); if (!ds || ds > today || !t) return text('Give the text, and a day that is not in the future.', true);
    await d.queue([{ day: ds, t, at: HM.test(a.at || '') ? a.at.padStart(5, '0') : ds === today ? clock(d.now, d.tz) : null }]); return text(`Saved to ${nice(ds)}.` + WAIT);
  }
  if (name === 'write_chapter') {
    const ds = when(a.day, today), title = clean(a.title, 90), body = String(a.body || '').trim().slice(0, 9000); if (!ds || ds > today || !title || !body) return text('Give a title, the text, and a day that is not in the future.', true);
    await d.queue([{ day: ds, chapter: true, title, body }]); return text(`Saved the chapter of ${nice(ds)}.` + WAIT);
  }
  if (name === 'load_plan') {
    let k = a.plan; if (typeof k === 'string') try { k = JSON.parse(k); } catch { k = null; }
    if (!k || !k.compoundPlan) return text('That is not a Compound plan. It must be an object that starts with "compoundPlan": 1.', true);
    if (JSON.stringify(k).length > 120000) return text('That plan is too large.', true);
    await d.queue([{ day: today, op: { do: 'plan', pack: k } }]); return text('Plan saved.' + WAIT);
  }
  return null;
}
