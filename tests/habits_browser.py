"""Habits tab in a real browser: setup, ticking, xp, streaks, board edits,
perfect day, Today strip, editor, and the sync merge of two devices' habit logs.
Run: python3 tests/habits_browser.py"""
import json, os, subprocess, sys, time, datetime
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8792
fails = []
def check(label, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + label + (f'  [{extra}]' if extra != '' else ''))
    if not cond: fails.append(label)
D = datetime.date.today(); today = D.isoformat()
ago = lambda n: (D - datetime.timedelta(days=n)).isoformat()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True).new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(400)
        pg.evaluate("t => { localStorage.clear(); localStorage.setItem('compound:meta:app', JSON.stringify({lastActiveDate:t})); localStorage.setItem('compound-looks-seen','4'); }", today)
        pg.reload(); pg.wait_for_timeout(1200)
        xp = lambda: pg.evaluate("JSON.parse(localStorage.getItem('compound:meta:app')).bonusXp || 0")
        H = lambda: pg.evaluate("JSON.parse(localStorage.getItem('compound:meta:habits') || '{}')")

        print('--- setup')
        check('Habits tab exists', pg.locator('[data-tab="habits"]').count() == 1)
        check('Today has no habit strip before setup', pg.locator('.hb-today').count() == 0)
        pg.click('[data-tab="habits"]'); pg.wait_for_timeout(200)
        check('setup offers suggestions', pg.locator('[data-hb-pick]').count() >= 15)
        pg.click('[data-hb-pick="Gym"]'); pg.click('[data-hb-pick="Cold shower"]'); pg.wait_for_timeout(100)
        pg.click('[data-hb-start]'); pg.wait_for_timeout(300)
        h = H(); names = [x['name'] for x in h['list']]
        check('habits saved from the picks', 'Cold shower' in names and 'Gym' not in names and len(names) == 8, names)
        check('a tile per habit', pg.locator('.hb-tile').count() == 8)
        check('ring starts at 0/8', '0/8' in pg.inner_text('.hb-ring'))

        print('--- ticking')
        ids = [x['id'] for x in h['list']]
        x0 = xp()
        pg.click(f'[data-hb-tick="{ids[0]}"]'); pg.wait_for_timeout(250)
        check('tick fills the tile', pg.locator(f'.hb-tile.on[data-hb-tick="{ids[0]}"]').count() == 1)
        check('tick gives 5 xp', xp() - x0 == 5, xp() - x0)
        check('ring moves to 1/8', '1/8' in pg.inner_text('.hb-ring'))
        check('floating +5 xp shown', pg.locator('.hb-float').count() >= 1)
        pg.click(f'[data-hb-tick="{ids[0]}"]'); pg.wait_for_timeout(200)
        check('untick takes the xp back', xp() == x0 and '0/8' in pg.inner_text('.hb-ring'))

        print('--- the board and past days')
        check('board has a row per habit and today highlighted', pg.locator('.hb-board tbody tr').count() == 9 and pg.locator('.hb-cell.now').count() == 8)
        check('future days cannot be ticked', pg.locator('.hb-cell:disabled').count() == 8 * (int((datetime.date(D.year + (D.month == 12), D.month % 12 + 1, 1) - datetime.timedelta(days=1)).day) - D.day))
        pg.click('[data-hb-day="-1"]'); pg.wait_for_timeout(150)
        check('can go back to yesterday', 'Yesterday' in pg.inner_text('.hb-daynav'))
        pg.click('[data-hb-day="1"]'); pg.wait_for_timeout(150)

        print('--- streaks')
        log = {ago(i): {ids[1]: 1} for i in range(1, 7)}
        pg.evaluate("([log, id0]) => { const h = JSON.parse(localStorage.getItem('compound:meta:habits')); h.list.forEach(x => x.createdAt = '2026-01-01'); Object.assign(h.log, log); localStorage.setItem('compound:meta:habits', JSON.stringify(h)); }", [log, ids[0]])
        pg.reload(); pg.wait_for_timeout(900); pg.click('[data-tab="habits"]'); pg.wait_for_timeout(200)
        check('6-day streak shows on the tile', '🔥 6' in pg.inner_text(f'[data-hb-tick="{ids[1]}"]'), pg.inner_text(f'[data-hb-tick="{ids[1]}"]'))
        pg.click(f'[data-hb-tick="{ids[1]}"]'); pg.wait_for_timeout(500)
        check('7th day celebrates the streak', pg.locator('.cele').count() == 1 and '7-day streak' in pg.inner_text('.cele'))
        pg.click('.cele'); pg.wait_for_timeout(450)
        check('streak card shows 7 and best 7', '7' in pg.inner_text('.hb-card >> nth=1'))

        print('--- perfect day')
        for i in ids:
            if not pg.locator(f'.hb-tile.on[data-hb-tick="{i}"]').count():
                pg.click(f'[data-hb-tick="{i}"]'); pg.wait_for_timeout(80)
        pg.wait_for_timeout(500)
        check('perfect day celebration', pg.locator('.cele').count() >= 1 and ('Perfect day' in pg.inner_text('body')))
        check('perfect day recorded once', H()['perfect'].get(today) == 1)
        pg.wait_for_timeout(3200)

        print('--- Today strip')
        pg.click('[data-tab="today"]'); pg.wait_for_timeout(200)
        check('Today shows habits 8/8', 'Habits 8/8' in pg.inner_text('.hb-today'))
        pg.click(f'[data-hb-dot="{ids[2]}"]'); pg.wait_for_timeout(200)
        check('quick tick from Today works', 'Habits 7/8' in pg.inner_text('.hb-today'))

        print('--- editor')
        pg.click('[data-tab="habits"]'); pg.wait_for_timeout(200)
        pg.click('[data-hb-edit]'); pg.wait_for_timeout(150)
        pg.fill('input[data-f="name"] >> nth=0', 'Gym: push day')
        pg.click('[data-rm="1"]'); pg.wait_for_timeout(100)
        pg.click('#hbAdd'); pg.fill('input[data-f="name"] >> nth=-1', 'Mock interview'); pg.click('#hbSave'); pg.wait_for_timeout(250)
        h = H(); act = [x['name'] for x in h['list'] if not x.get('archived')]
        check('rename, remove and add', act[0] == 'Gym: push day' and 'Mock interview' in act and len(act) == 8, act)
        check('removed habit keeps its history', any(x.get('archived') for x in h['list']) and h['log'][ago(1)].get(ids[1]) == 1)

        print('--- sync merge of two devices')
        merged = pg.evaluate("""() => {
          const A = JSON.stringify({ list:[{id:'a',name:'Gym'}], log:{ '2026-11-23':{a:1} }, perfect:{}, weekBonus:{} });
          const B = JSON.stringify({ list:[{id:'a',name:'Gym'},{id:'b',name:'Read'}], log:{ '2026-11-23':{b:1}, '2026-11-24':{a:1} }, perfect:{'2026-11-24':1}, weekBonus:{} });
          return window.__compoundMerge ? JSON.parse(window.__compoundMerge('compound:meta:habits', A, B, 1, 2)) : null; }""")
        check('merge keeps ticks from both devices', merged and merged['log']['2026-11-23'] == {'a': 1, 'b': 1} and merged['log']['2026-11-24'] == {'a': 1} and len(merged['list']) == 2, merged)

        print('--- flagship look')
        pg.evaluate("localStorage.setItem('compound-theme','cyber')"); pg.reload(); pg.wait_for_timeout(900)
        pg.click('[data-tab="habits"]'); pg.wait_for_timeout(300)
        check('habits render under a flagship look', pg.locator('.hb-tile').count() == 8)
        check('no errors', not errs, ' | '.join(errs)[:300])
        b.close()
finally:
    srv.terminate()
print('ALL PASSED' if not fails else f'{len(fails)} FAILURES: ' + ', '.join(fails))
sys.exit(1 if fails else 0)
