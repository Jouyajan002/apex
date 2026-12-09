import os
# آزمونِ cursorِ دوبخشی: ۱۲۰۰ رکوردِ هم‌زمان + ۱ رکوردِ بعدی؛ همه باید برسد و دانلودِ تکراری نباشد
import asyncio, json, re, sys
from urllib.parse import urlparse, parse_qs, unquote
sys.path.insert(0, '/home/claude/apex-platform/tests/e2e')
from playwright.async_api import async_playwright
from seed import SEED
U = 'https://osddigmzfrxiryzerlro.supabase.co'
T1 = '2026-12-09T06:00:00.000001+00:00'; T2 = '2026-12-09T06:05:00.5+00:00'
ROWS = [{'record_id': 'p:%04d' % i, 'updated_at': T1, 'revision': 1, 'deleted_at': None, 'device_key': 'other',
         'data': {'id': 500000 + i, 'name': 'BULK%d' % i, 'unit': 'عدد', 'initialStock': 1, 'stock': 1, 'salePrices': {'AFN': 1}, 'purchasePrices': {'AFN': 1}}} for i in range(1200)]
ROWS.append({'record_id': 'p:9999', 'updated_at': T2, 'revision': 1, 'deleted_at': None, 'device_key': 'other',
             'data': {'id': 509999, 'name': 'LATE', 'unit': 'عدد', 'initialStock': 1, 'stock': 1, 'salePrices': {'AFN': 1}, 'purchasePrices': {'AFN': 1}}})
LOG = []; POSTS = []; FAIL400 = [False]
def filt(q):
    lim = int(q.get('limit', ['1000'])[0]); rows = ROWS
    if 'updated_at' in q:
        v = q['updated_at'][0]; assert v.startswith('gte.'); s = v[4:]
        rows = [r for r in rows if r['updated_at'] >= s]; mode = 'gte'
    elif 'or' in q:
        m = re.fullmatch(r'\(updated_at\.gt\."([^"]+)",and\(updated_at\.eq\."([^"]+)",record_id\.gt\."([^"]+)"\)\)', q['or'][0])
        assert m, q['or'][0]
        a, b, rid = m.groups(); assert a == b
        rows = [r for r in rows if r['updated_at'] > a or (r['updated_at'] == a and r['record_id'] > rid)]; mode = 'keyset'
    else: mode = 'all'
    assert q.get('order', [''])[0] == 'updated_at.asc,record_id.asc', q.get('order')
    rows = sorted(rows, key=lambda r: (r['updated_at'], r['record_id']))[:lim]
    return mode, rows
SESS0 = "localStorage.setItem('jouya_sync_session', JSON.stringify({access_token:'tok', refresh_token:'r', expires_at: Date.now()+99999999, workspaceId:'ws-1', email:'t@x.com'})); localStorage.setItem('jouya_sync_workspace','ws-1'); localStorage.setItem('jouya_sync_migrated','true');"
SESS = "['', 'apexps:'].forEach(function(P){ " + SESS0.replace("localStorage.setItem('", "localStorage.setItem(P+'") + " });"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(service_workers='block', viewport={'width': 1300, 'height': 900})
        await ctx.add_init_script(SEED + ';' + SESS)
        async def h(route):
            req = route.request; u = urlparse(req.url); q = parse_qs(u.query)
            if req.method == 'GET' and u.path == '/rest/v1/products':
                mode, rows = filt(q); LOG.append((mode, len(rows)))
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps(rows))
            if req.method == 'POST' and u.path.startswith('/rest/v1/') and 'rpc' not in u.path:
                POSTS.append(req.url)
                if FAIL400[0] and 'select=' in u.query:
                    return await route.fulfill(status=400, content_type='application/json', body='{"message":"bad"}')
                body = json.loads(req.post_data or '[]')
                out = [{'record_id': r['record_id'], 'revision': 2, 'updated_at': '2026-12-09T07:00:00+00:00', 'data': r.get('data')} for r in body]
                if 'select=' in u.query: out = [{k: v for k, v in o.items() if k != 'data'} for o in out]
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps(out))
            if 'device' in req.url: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'status': 'approved'}))
            if 'license' in req.url: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'active': True, 'valid': True}))
            return await route.fulfill(status=200, content_type='application/json', body='[]')
        await ctx.route(U + '/**', h)
        page = await ctx.new_page(); errs = []
        page.on('pageerror', lambda e: None if "reading 'addEventListener'" in str(e) else errs.append(str(e)[:200]))
        await page.goto('http://127.0.0.1:8765/apex/index.html?apex_module=pump')
        await page.wait_for_function('typeof db !== "undefined" && !!window.JouyaSync && !!window.JouyaSync.pullNow', timeout=40000)
        await page.wait_for_timeout(4000)
        for i in range(4):
            await page.evaluate("() => window.JouyaSync.pullNow()"); await page.wait_for_timeout(700)
        n = await page.evaluate("() => (JSON.parse(localStorage.getItem('products'))||[]).filter(p => /^BULK|^LATE/.test(p.name)).length")
        rids = await page.evaluate("() => localStorage.getItem('jouya_sync_cursor_rids')")
        print('LOG', LOG)
        ok1 = n == 1201; ok2 = LOG[-1][1] == 0 and LOG[-2][1] == 0
        print(('PASS' if ok1 else 'FAIL'), 'all 1201 same-time records arrive', n)
        print(('PASS' if ok2 else 'FAIL'), 'no repeated downloads once caught up', LOG[-3:])
        print('rids', rids)
        d = await page.evaluate("() => (JSON.parse(localStorage.getItem('products'))||[]).find(p => p.name === 'BULK5')")
        print('LOCAL BULK5', json.dumps(d, ensure_ascii=False)[:600])
        await page.evaluate("() => { db.saveProduct({name:'NEWLOCAL', unit:'عدد', salePrices:{AFN:3}, purchasePrices:{AFN:2}}); }")
        await page.wait_for_timeout(300); await page.evaluate("() => window.JouyaSync.pushNow()"); await page.wait_for_timeout(1500)
        pp = [x for x in POSTS if '/products' in x]
        snap = await page.evaluate("() => { var s = JSON.parse(localStorage.getItem('jouya_sync_snapshot')||'{}'); var t = s.products||{}; return Object.values(t).filter(v => v.rev === 2).length; }")
        print(('PASS' if pp and 'select=record_id,revision,updated_at' in pp[-1] and snap >= 1 else 'FAIL'), 'push asks only needed columns; snapshot updated', pp[-1:] , snap)
        FAIL400[0] = True; n0 = len(POSTS)
        await page.evaluate("() => { db.saveProduct({name:'NEWLOCAL2', unit:'عدد', salePrices:{AFN:3}, purchasePrices:{AFN:2}}); }")
        await page.wait_for_timeout(300); await page.evaluate("() => window.JouyaSync.pushNow()"); await page.wait_for_timeout(1500)
        later = [x for x in POSTS[n0:] if '/products' in x]
        snap2 = await page.evaluate("() => { var s = JSON.parse(localStorage.getItem('jouya_sync_snapshot')||'{}'); var t = s.products||{}; return Object.values(t).filter(v => v.rev === 2).length; }")
        print(('PASS' if len(later) >= 2 and 'select=' in later[0] and any('select=' not in x for x in later[1:]) and snap2 > snap else 'FAIL'), 'server rejecting select → falls back to old request', [x.split('?')[1][:60] for x in later], snap2)
        print('errs', errs)
        await b.close()
asyncio.run(main())
