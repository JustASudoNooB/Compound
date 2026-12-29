"""The Plan page and the link to Claude in a real browser, with the offline worker running.
Run: python3 tests/plan_browser.py   (needs node for the helper)"""
import base64, datetime, json, os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT, BELL = 8796, 8813
fails = []
def check(label, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + label + (f'  [{extra}]' if not cond and extra != '' else ''))
    if not cond: fails.append(label)
D = datetime.date.today(); today = D.isoformat(); rel = lambda n: (D + datetime.timedelta(days=n)).isoformat()
pack = {'compoundPlan': 1, 'id': 'sample', 'rev': 1, 'name': 'Sample year', 'daily': [{'id': 'walk', 't': 'Walk, 30 minutes', 'emoji': '🚶'}],
        'weekly': [{'id': 'swim', 't': 'Swim', 'times': 2}], 'monthly': [{'id': 'budget', 't': 'Go through the budget', 'times': 1}],
        'once': [{'id': 'dentist', 't': 'Book the dentist', 'from': today, 'to': today}], 'goals': [{'id': 'run', 't': 'Run ten kilometres', 'due': rel(200), 'steps': ['Three kilometres']}], 'parked': []}
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
bell = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'bell_server.mjs'), str(BELL)])
time.sleep(1.5)
def claude(mcp, name, args):
    body = json.dumps({'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call', 'params': {'name': name, 'arguments': args}}).encode()
    req = urllib.request.Request(f'http://localhost:{BELL}/mcp/{mcp}', data=body, headers={'Content-Type': 'application/json'})
    return json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req))['result']['content'][0]['text']
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='allow')
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(2500)          # the offline worker takes over
        pg.evaluate("t => { localStorage.clear(); localStorage.setItem('compound:meta:app', JSON.stringify({lastActiveDate:t})); localStorage.setItem('compound-looks-seen','9'); localStorage.setItem('compound-dawn-seen', t); }", today)
        pg.reload(); pg.wait_for_timeout(1500)
        check('the offline worker is in control', pg.evaluate("!!navigator.serviceWorker.controller"))
        S = lambda k: pg.evaluate("k => JSON.parse(localStorage.getItem('compound:' + k) || 'null')", k)

        print('--- the page')
        pg.click('[data-tab="plan"]'); pg.wait_for_timeout(200)
        pg.locator('[data-pl="paste"]').first.click(); pg.fill('#plText', json.dumps(pack)); pg.click('#plUse'); pg.wait_for_timeout(700)
        check('nothing is wider than the phone', pg.evaluate('document.documentElement.scrollWidth') <= 390, pg.evaluate('document.documentElement.scrollWidth'))
        box = pg.locator('.pl-row .tick').first.bounding_box(); check('ticks are where a thumb can reach them', box and box['width'] >= 24 and box['x'] >= 0)
        pg.locator('.pl-row', has_text='Book the dentist').locator('.tick').click(); pg.wait_for_timeout(300)
        check('a tap ticks', bool(S('meta:plan')['once']['dentist']['done']))
        for v, word in (('week', 'Swim'), ('month', 'Go through the budget'), ('year', 'Run ten kilometres')):
            pg.click(f'.pl-seg [data-v="{v}"]'); pg.wait_for_timeout(200)
            check(f'{v} view', word in pg.inner_text('#viewRoot') and pg.evaluate('document.documentElement.scrollWidth') <= 390)

        print('--- Claude')
        link = base64.urlsafe_b64encode(f'http://localhost:{BELL}|'.encode()).decode().rstrip('=')
        pg.evaluate("h => { location.hash = '#bell=' + h }", link); pg.wait_for_timeout(300)
        check('the link from the helper opens the connect screen', pg.locator('#blGo').count() == 1 and 'bell' not in pg.evaluate('location.hash'))
        pg.click('#blGo'); pg.wait_for_timeout(900)
        conf = pg.evaluate("JSON.parse(localStorage.getItem('compound-bell') || 'null')")
        check('connected', bool(conf and conf.get('mcp')), conf)
        pg.click('#blClose'); pg.click('.pl-seg [data-v="today"]'); pg.wait_for_timeout(5000)
        t = claude(conf['mcp'], 'read_today', {})
        check('Claude reads the day', 'Walk, 30 minutes' in t and '[x] once:dentist' in t and '[0/2] rec:swim' in t, t)
        poke = "document.dispatchEvent(new Event('visibilitychange'))"
        claude(conf['mcp'], 'mark_done', {'items': [{'item': 'walk'}]}); pg.evaluate(poke); pg.wait_for_timeout(900)
        check('a tick from a chat lands on the open page', pg.locator('.pl-row.done', has_text='Walk, 30 minutes').count() == 1)
        claude(conf['mcp'], 'add_items', {'items': [{'text': 'Send the form', 'when': 'today'}]}); pg.evaluate(poke); pg.wait_for_timeout(900)
        claude(conf['mcp'], 'mark_done', {'items': [{'item': 'swim'}]}); pg.evaluate(poke); pg.wait_for_timeout(900)
        check('and so do the next ones (the offline cache stays out of it)', 'Send the form' in pg.inner_text('#viewRoot') and S('meta:plan')['log'] and list(S('meta:plan')['log'].values())[0]['swim']['n'] == 1, S('meta:plan'))
        cached = pg.evaluate("(async () => { const out = []; for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) if (new URL(r.url).origin !== location.origin) out.push(r.url); return out; })()")
        check('nothing from other servers is ever cached', cached == [], cached)
        pg.wait_for_timeout(4800); t = claude(conf['mcp'], 'read_today', {})
        check('Claude sees that it arrived', 'WAITING' not in t and '[1/2] rec:swim' in t and 'Send the form' in t, t[-400:])

        print('--- without internet')
        ctx.set_offline(True); pg.reload(); pg.wait_for_timeout(1500); pg.click('[data-tab="plan"]'); pg.wait_for_timeout(200)
        pg.locator('.pl-row', has_text='Send the form').locator('.tick').click(); pg.wait_for_timeout(300)
        check('the page opens and ticks offline', any(t['text'] == 'Send the form' and t['completed'] for t in S('day:' + today)['tasks']))
        ctx.set_offline(False)
        check('no page errors', errs == [], errs)
        b.close()
finally:
    srv.kill(); bell.kill()
print(f'{len(fails)} FAILURES: {fails}' if fails else 'ALL PASSED')
sys.exit(1 if fails else 0)
