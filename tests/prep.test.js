// Prep quest scoring: runs the engine straight out of index.html (no browser needed).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const m = html.match(/\/\* PREP-ENGINE START \*\/([\s\S]*?)\/\* PREP-ENGINE END \*\//);
let fails = 0;
const check = (l, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + l + (x !== undefined ? '  [' + x + ']' : '')); if (!c) fails++; };
check('engine found between markers', !!m);
const E = new Function(m[1] + ';return PrepEngine;')();
const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'plans', 'cfa-l1-may-2027.json'), 'utf8'));
const days = plan.days, byDate = Object.fromEntries(days.map(r => [r.date, r]));

console.log('--- plan file');
check('plan validates', E.validate(plan) === null, E.validate(plan));
check('138 days from Mon 28 Dec 2026 to the exam on 14 May 2027', days.length === 138 && days[0].date === '2026-12-28' && days[days.length - 1].date === '2027-05-14');
check('plan is revision 6 of the built-in plan', plan.meta.id === 'cfa-l1-may-2027-fast' && plan.meta.revision === 6 && new RegExp("PREP_BUILTIN = \\{ id:'" + plan.meta.id + "', rev:" + plan.meta.revision + ' \\}').test(html));
check('first pass is done on 21 March, a week before the first of six mocks', days.find(r => r.checkpoints.includes('milestone:first_pass_done')).date === '2027-03-21' && days.filter(r => r.checkpoints.some(c => c.startsWith('mock:'))).map(r => r.date).join() === '2027-03-27,2027-04-03,2027-04-17,2027-04-24,2027-05-01,2027-05-08');
check('every day but the exam has a speaking block', days.every(r => r.date === '2027-05-14' ? !r.comm_target : (r.comm_target && r.comm_minutes > 0)));
check('every reading after Quant is in it once, in Schweser order to the end of Economics', days.flatMap(r => r.readings).length === 86 && new Set(days.flatMap(r => r.readings)).size === 86 && days.flatMap(r => r.readings).slice(0, 8).join() === 'Econ 1,Econ 2,Econ 3,Econ 4,Econ 5,Econ 6,Econ 7,Econ 8');
check('Python and R revision runs every full study day from 28 Dec to 16 Jan, and the Practical Skills Module lands by 2 Jan', days.filter(r => r.date >= '2026-12-28' && r.date <= '2027-01-16' && r.cfa_hours >= 6).every(r => / · Code: /.test(r.ml_target) && r.ml_hours === 2) && days.filter(r => r.readings.includes('PSM')).map(r => r.date).join() === '2027-01-02' && days.some(r => /R 9: /.test(r.ml_target)));
check('dates are in order with no gaps', days.every((r, i) => i === 0 || r.date === E.addD(days[i - 1].date, 1)));
check('xp on offer matches the meta total', days.reduce((s, r) => s + r.xp_available, 0) === plan.meta.total_xp_available, plan.meta.total_xp_available);
check('every Sunday holds a weekly boss', days.filter(r => new Date(r.date + 'T12:00:00Z').getUTCDay() === 0).every(r => r.checkpoints.includes('weekly_boss')));
check('topic tests use Compound CFA topic ids', days.flatMap(r => r.checkpoints).filter(c => c.startsWith('topic_test:')).every(c => ['quant','econ','corp','fsa','eq','fi','der','alt','pm','eth'].includes(c.split(':')[1])));
check('plan file holds nothing personal', !/ubs|raipur/i.test(JSON.stringify(plan)));
check('bad files are refused', E.validate({}) && E.validate({ days: [{ date: 'x' }] }) && E.validate({ meta: { version: 2 }, days: [{ date: '2027-01-01', xp_available: 1 }] }));

console.log('--- one day');
const prep = log => ({ on: true, plan, log: log || {}, bosses: {}, startedOn: days[0].date });
const d1 = days[0].date, d2 = days[1].date, d3 = days[2].date;
let c = E.compute(prep(), d1);
check('empty today is pending, not missed', c.days[d1].mark === 'Pending' && c.total === 0, c.days[d1].mark + ' ' + c.total);
const full = { cfaH: byDate[d1].cfa_hours, qs: 30, correct: 22, readings: byDate[d1].readings.slice(), errLog: true, mlMin: 90, mlItem: true };
c = E.compute(prep({ [d1]: full }), d1);
check('a full day is marked Full', c.days[d1].mark === 'Full', c.days[d1].mark);
check('a full day scores work, accuracy, ML and the mark', c.days[d1].xp === 10 * byDate[d1].cfa_hours + 30 * byDate[d1].readings.length + 30 + 20 + 35 + 50, c.days[d1].xp);
check('the streak starts at 1', c.streak === 1);
c = E.compute(prep({ [d1]: Object.assign({}, full, { commDone: true }) }), d1);
check('the speaking block adds 20 xp', c.days[d1].xp === 10 * byDate[d1].cfa_hours + 30 * byDate[d1].readings.length + 30 + 20 + 35 + 50 + 20, c.days[d1].xp);
check('the speaking block alone is not the floor', E.markOf(byDate[d1], { commDone: true }) === 'Missed');
c = E.compute(prep({ [d1]: full }), d2);
check('par counts up to yesterday at 80%', c.par === Math.round(byDate[d1].xp_available * 0.8), c.par);
c = E.compute(prep({ [d1]: full }), d3);
check('an unlogged past day is Missed', c.days[d2].mark === 'Missed' && c.days[d2].xp === -50 && c.streak === 0, c.days[d2].mark + ' ' + c.days[d2].xp);
const floor = { cfaH: 0.5, qs: 15, correct: 11, errLog: true, mlMin: 10 };
c = E.compute(prep({ [d1]: full, [d2]: floor }), d3);
check('the bad-day floor keeps the streak', c.days[d2].mark === 'Floor' && c.days[d2].streak === 2, c.days[d2].mark);
check('15 questions without the error log is not the floor', E.markOf(byDate[d2], { qs: 15, correct: 10, mlMin: 10 }) === 'Missed');
check('re-logging a reading on a later day scores it once', (() => {
  const r = byDate[d1].readings[0];
  const a = E.compute(prep({ [d1]: full }), d2).total;
  const b = E.compute(prep({ [d1]: full, [d2]: Object.assign({}, floor, { readings: [r] }) }), d2).total;
  return b - a === E.compute(prep({ [d1]: full, [d2]: floor }), d2).total - a;
})());

console.log('--- streaks, shields, multiplier');
const all = {};
const kept = days.filter(r => r.date <= '2027-01-16');
kept.forEach(r => { all[r.date] = { cfaH: r.cfa_hours, qs: Math.max(15, r.questions), correct: Math.ceil(Math.max(15, r.questions) * 0.75), errLog: true, mlMin: Math.round(r.ml_hours * 60) || 10, mlItem: true, readings: r.readings.slice() }; });
c = E.compute(prep(all), '2027-01-17');
check('a month of kept days builds a streak', c.days['2027-01-16'].streak === kept.length, c.days['2027-01-16'].streak);
const sh = Math.min(2, Math.floor(kept.length / 14));
check('shields are earned every 14 days and capped at 2', sh >= 1 && c.days['2027-01-16'].shields === sh, c.days['2027-01-16'].shields);
check('the multiplier follows the streak (1.1 from 7 days, 1.2 from 21)', c.days['2027-01-16'].mult === (kept.length >= 21 ? 1.2 : 1.1), c.days['2027-01-16'].mult);
c = E.compute(prep(all), '2027-01-18');
check('a shield saves the streak on one missed day', c.days['2027-01-17'].shieldUsed && c.days['2027-01-17'].streak === kept.length && c.days['2027-01-17'].shields === sh - 1);
c = E.compute(prep(all), '2027-01-19');
check('a second miss in a row costs 150 more and ends the streak', c.days['2027-01-18'].xp === -200 && c.streak === 0, c.days['2027-01-18'].xp);

console.log('--- weekly boss');
c = E.compute(prep(all), '2027-01-17');
const sundays = Object.keys(c.bosses);
check('a boss result on each Sunday passed', sundays.length >= 2, sundays.join(','));
check('a fully kept week clears the boss', sundays.slice(1).every(s => c.bosses[s].passes >= 4), sundays.map(s => c.bosses[s].passes).join(','));
const pv = E.weekPreview(prep(all), '2027-01-14');
check('the week preview finds the coming Sunday', pv && pv.date === '2027-01-17' && pv.checks.length === 5, pv && pv.date);
c = E.compute(prep({}), '2027-01-11');
const lost = Object.values(c.bosses);
check('empty weeks lose the boss and flag a reflow', lost.length >= 2 && lost.every(b => b.xp === -200) && lost[1].flags.includes('reflow'));

console.log('--- checkpoints and the exam');
const mockDay = days.find(r => r.checkpoints.some(x => x.startsWith('mock:')));
const t = E.compute({ on: true, plan, startedOn: mockDay.date, log: { [mockDay.date]: { cfaH: 3, qs: 90, correct: 70, errLog: true, mockPct: 75, mlMin: 0 } } }, mockDay.date);
check('a mock at target adds 350', t.days[mockDay.date].parts.extra === 350, t.days[mockDay.date].parts.extra);
const ex = '2027-05-14';
check('the exam day counts when sat', E.markOf(byDate[ex], { sat: true }) === 'Full' && E.markOf(byDate[ex], {}) === 'Missed');

console.log('--- ranks');
check('rank at 0 is Candidate', E.rankFor(plan, 0).name === 'Candidate');
const topXp = plan.meta.ranks[plan.meta.ranks.length - 1].xp;
check('rank at the Partner threshold is the top', E.rankFor(plan, topXp).name === 'Partner' && E.rankFor(plan, topXp).next === null, topXp);
const mid = (plan.meta.ranks[1].xp + plan.meta.ranks[2].xp) / 2;
check('rank progress is a percentage', E.rankFor(plan, mid).pct === 50, E.rankFor(plan, mid).pct);

console.log(fails ? fails + ' FAILURES' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
