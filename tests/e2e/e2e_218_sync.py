# (APEX 2.1.8) آزمونِ رفعِ «تکرارِ اجناس در سرور»:
#  1) دستگاهی که ۱۲۰۰ جنس را محلی دارد ولی snapshot ندارد، پیش از دریافتِ همهٔ صفحه‌ها چیزی ارسال نکند
#     (پیش‌تر پس از صفحهٔ اول، ۲۰۰ جنسِ باقی با پیشوندِ این دستگاه دوباره ساخته می‌شد).
#  2) tombstoneِ ردیفی غیر از ردیفِ شناخته‌شدهٔ زنده، رکوردِ محلی را پاک نکند.
#  3) tombstoneِ ادغام‌شده (_apxDupOf) رکورد را پاک نکند و نشانیِ ابری را به ردیفِ اصلی منتقل کند.
#  4) حذفِ واقعی (همان ردیفِ شناخته‌شده) هنوز حذف کند.
#  5) «ارسال به سرور» (migrate) برای رکوردِ شناخته‌شده همان record_id را به‌کار ببرد.
import os, asyncio, json, re, sys
from urllib.parse import urlparse, parse_qs
_HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, _HERE)
from playwright.async_api import async_playwright
from seed import SEED
U = 'https://osddigmzfrxiryzerlro.supabase.co'
MOD = sys.argv[1] if len(sys.argv) > 1 else 'store'
T1 = '2026-12-09T06:00:00.000001+00:00'
def prod(i): return {'id': 500000 + i, 'name': 'BULK%d' % i, 'unit': 'عدد', 'initialStock': 1, 'stock': 1, 'salePrices': {'AFN': 1}, 'purchasePrices': {'AFN': 1}}
ROWS = [{'record_id': 'other:%d' % (500000 + i), 'updated_at': T1, 'revision': 1, 'deleted_at': None, 'device_key': 'other', 'data': prod(i)} for i in range(1200)]
LOCAL = [prod(i) for i in range(1200)]
EXTRA = []   # ردیف‌هایی که در مرحلهٔ ۲ به بعد اضافه می‌شوند
LOG = []; POSTS = []
def filt(q, rows):
    lim = int(q.get('limit', ['1000'])[0])
    if 'updated_at' in q:
        s = q['updated_at'][0][4:]; rows = [r for r in rows if r['updated_at'] >= s]
    elif 'or' in q:
        m = re.fullmatch(r'\(updated_at\.gt\."([^"]+)",and\(updated_at\.eq\."([^"]+)",record_id\.gt\."([^"]+)"\)\)', q['or'][0])
        a, b, rid = m.groups()
        rows = [r for r in rows if r['updated_at'] > a or (r['updated_at'] == a and r['record_id'] > rid)]
    return sorted(rows, key=lambda r: (r['updated_at'], r['record_id']))[:lim]
SESS = ("localStorage.setItem('jouya_sync_session', JSON.stringify({access_token:'tok', refresh_token:'r', expires_at: Date.now()+99999999, workspaceId:'ws-1', email:'t@x.com'}));"
        "localStorage.setItem('jouya_sync_workspace','ws-1'); localStorage.setItem('jouya_sync_migrated','true');"
        "['', 'apexps:'].forEach(function(P){ localStorage.setItem(P+'jouya_sync_session', localStorage.getItem('jouya_sync_session')); localStorage.setItem(P+'jouya_sync_workspace','ws-1'); localStorage.setItem(P+'jouya_sync_migrated','true');"
        " if(!localStorage.getItem(P+'__t218')){localStorage.setItem(P+'__t218','1'); localStorage.setItem(P+'products', JSON.stringify(%s));} });") % json.dumps(LOCAL)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(service_workers='block', viewport={'width': 1300, 'height': 900})
        await ctx.add_init_script(SEED + ';' + SESS)
        async def h(route):
            req = route.request; u = urlparse(req.url); q = parse_qs(u.query)
            if req.method == 'GET' and u.path == '/rest/v1/products' and 'order' in q:
                rows = filt(q, ROWS + EXTRA); LOG.append(len(rows))
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps(rows))
            if req.method == 'POST' and u.path.startswith('/rest/v1/') and 'rpc' not in u.path:
                body = json.loads(req.post_data or '[]'); POSTS.append((u.path, body))
                out = [{'record_id': r['record_id'], 'revision': 2, 'updated_at': '2026-12-09T07:00:00+00:00'} for r in body]
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps(out))
            if req.method == 'HEAD' or ('count' in (req.headers.get('prefer') or '')):
                return await route.fulfill(status=200, headers={'content-range': '0-0/1200'}, content_type='application/json', body='[]')
            if 'device' in req.url: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'status': 'approved'}))
            if 'license' in req.url: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'active': True, 'valid': True}))
            return await route.fulfill(status=200, content_type='application/json', body='[]')
        await ctx.route(U + '/**', h)
        page = await ctx.new_page(); errs = []
        page.on('pageerror', lambda e: None if "reading 'addEventListener'" in str(e) else errs.append(str(e)[:200]))
        await page.goto('http://127.0.0.1:8765/' + os.environ.get('APX_BASE', 'apex') + '/index.html?apex_module=' + MOD)
        await page.wait_for_function('typeof db !== "undefined" && !!window.JouyaSync && !!window.JouyaSync.pullNow', timeout=40000)
        await page.evaluate("() => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")
        await page.wait_for_timeout(6000)
        for i in range(3):
            await page.evaluate("() => window.JouyaSync.pullNow()"); await page.wait_for_timeout(700)
        await page.evaluate("() => window.JouyaSync.pushNow && window.JouyaSync.pushNow()"); await page.wait_for_timeout(1500)
        dup = [r['record_id'] for (pth, body) in POSTS if pth.endswith('/products') for r in body if str((r.get('data') or {}).get('id', '')).startswith('50') and not r['record_id'].startswith('other:')]
        n = await page.evaluate("() => (JSON.parse(localStorage.getItem('products'))||[]).filter(p => /^BULK/.test(p.name)).length")
        snapn = await page.evaluate("() => Object.keys((JSON.parse(localStorage.getItem('jouya_sync_snapshot')||'{}').products)||{}).length")
        print(('PASS' if not dup and n == 1200 and snapn >= 1200 else 'FAIL'), '1) no duplicate upload of already-cloud products', len(dup), dup[:3], n, snapn, LOG[:6])

        # 2) tombstone of a foreign duplicate row (different rid) must not delete
        EXTRA.append({'record_id': 'D-X:500001', 'updated_at': '2026-12-09T08:00:00+00:00', 'revision': 3, 'deleted_at': '2026-12-09T08:00:00+00:00', 'device_key': 'D-X', 'data': prod(1)})
        # 3) merged tombstone of the known row → keep record, re-point rid
        d2 = dict(prod(2)); d2['_apxDupOf'] = 'keep:500002'
        EXTRA.append({'record_id': 'other:500002', 'updated_at': '2026-12-09T08:00:01+00:00', 'revision': 3, 'deleted_at': '2026-12-09T08:00:01+00:00', 'device_key': 'other', 'data': d2})
        # 4) real delete of the known row
        EXTRA.append({'record_id': 'other:500003', 'updated_at': '2026-12-09T08:00:02+00:00', 'revision': 3, 'deleted_at': '2026-12-09T08:00:02+00:00', 'device_key': 'other', 'data': prod(3)})
        for i in range(2):
            await page.evaluate("() => window.JouyaSync.pullNow()"); await page.wait_for_timeout(700)
        st = await page.evaluate("""() => { var a = JSON.parse(localStorage.getItem('products'))||[]; var s = (JSON.parse(localStorage.getItem('jouya_sync_snapshot')||'{}').products)||{};
            var has = function (id) { return a.some(function (p) { return p.id === id; }); };
            return { p1: has(500001), p2: has(500002), p3: has(500003), rid2: (s['500002']||{}).rid, rid1: (s['500001']||{}).rid, dupField: a.some(function (p) { return p._apxDupOf; }) }; }""")
        print(('PASS' if st['p1'] and st['rid1'] == 'other:500001' else 'FAIL'), '2) foreign duplicate tombstone ignored', st)
        print(('PASS' if st['p2'] and st['rid2'] == 'keep:500002' and not st['dupField'] else 'FAIL'), '3) merged tombstone keeps record and re-points rid', st)
        print(('PASS' if not st['p3'] else 'FAIL'), '4) real delete still deletes', st)

        # 5) migrate reuses known record_id
        POSTS.clear()
        try:
            await page.evaluate("() => window.JouyaSync.migrate('ws-1').catch(function(){})"); await page.wait_for_timeout(2500)
        except Exception as e: print('migrate err', e)
        rr = {str(r['data']['id']): r['record_id'] for (pth, body) in POSTS if pth.endswith('/products') for r in body if r.get('data') and 'id' in r['data']}
        print(('PASS' if rr.get('500010') == 'other:500010' and rr.get('500002') == 'keep:500002' else 'FAIL'), '5) migrate reuses cloud record_id', rr.get('500010'), rr.get('500002'), len(rr))
        print('errs', errs)
        await b.close()
asyncio.run(main())
