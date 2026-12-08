import asyncio, json
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/apex/'
U = 'https://osddigmzfrxiryzerlro.supabase.co'
def J(o): return json.dumps(o)
async def mock(ctx, seen, lic=None, ws=None):
    async def h(route):
        req = route.request; url = req.url.replace(U, ''); seen.append(req.method + ' ' + url.split('?')[0] + ' ' + (req.post_data or '')[:120])
        if '/rpc/apex_check_license' in url or '/rpc/check_license' in url:
            return await route.fulfill(status=200, content_type='application/json', body=J(lic or {'valid': True, 'business_type': 'pump', 'shared': True}))
        if '/auth/v1/token' in url:
            return await route.fulfill(status=200, content_type='application/json', body=J({'access_token': 'tok', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'u1', 'email': 'a@x.com'}}))
        if '/auth/v1/signup' in url:
            return await route.fulfill(status=200, content_type='application/json', body=J({'id': 'u1', 'email': 'a@x.com'}))
        if 'device' in url:
            return await route.fulfill(status=200, content_type='application/json', body=J({'ok': True, 'status': 'approved'}))
        if '/rpc/license_status' in url or '/rpc/claim_license' in url or '/rpc/apex_claim_license' in url:
            return await route.fulfill(status=200, content_type='application/json', body=J({'ok': True, 'active': True, 'valid': True, 'licensed': True, 'expires_at': None}))
        if '/rpc/apex_my_workspaces' in url:
            return await route.fulfill(status=200, content_type='application/json', body=J(ws if ws is not None else []))
        if '/rpc/apex_bootstrap_workspace' in url:
            b = json.loads(req.post_data or '{}'); return await route.fulfill(status=200, content_type='application/json', body=J({'ok': True, 'workspace_id': 'ws-' + b.get('p_type', ''), 'business_type': b.get('p_type'), 'created': True}))
        return await route.fulfill(status=200, content_type='application/json', body='[]')
    await ctx.route(U + '/**', h)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # ── ۱) نصبِ تازه: صفحهٔ حساب → نوعیت = پمپ → ساختِ حساب → ماژولِ پمپ فعال
        ctx = await b.new_context(service_workers='block', viewport={'width': 1100, 'height': 900}); seen = []
        await mock(ctx, seen); page = await ctx.new_page(); errs = []
        page.on('pageerror', lambda e: errs.append(str(e)[:150]))
        await page.goto(BASE + 'index.html'); await page.wait_for_selector('.apex-type', timeout=15000)
        tab = await page.evaluate("() => document.querySelector('.apex-tabs button.on').textContent")
        await page.screenshot(path='/tmp/apx/v21_register.png', full_page=True)
        await page.click('#apex-submit'); await page.wait_for_timeout(200)
        errs_v = await page.evaluate("() => [...document.querySelectorAll('.apex-err')].map(e=>e.textContent).filter(Boolean)")
        await page.click('.apex-type[data-type="pump"]')
        lbl = await page.evaluate("() => document.getElementById('r-biz').closest('label').querySelector('span').textContent")
        for k, v in [('r-name','احمد'),('r-biz','پمپ نمونه'),('r-phone','0700'),('r-addr','کابل'),('r-email','a@x.com'),('r-pw','secret1'),('r-pw2','secret1'),('r-code','apex-1111-2222-3333')]:
            await page.fill('#' + k, v)
        await page.click('#apex-submit')
        await page.wait_for_function("() => window.APEX_BRIDGE && APEX_BRIDGE.module === 'pump'", timeout=30000)
        await page.wait_for_timeout(9000)
        st = await page.evaluate("""() => ({ mod: APEX_BRIDGE.module, acct: (JSON.parse(localStorage.getItem('jouya_user_account')||'null')||{}).email,
            store: ((window.db && db.getSettings && db.getSettings())||{}).storeName, overlay: !!document.getElementById('auth-screen-overlay'),
            addBiz: window.__APEX.rawGet('__apex:add_business') })""")
        print('1 tab:', tab, '| validation errors:', len(errs_v), '| biz label:', lbl)
        print('  after register:', st)
        print('  rpc:', [s for s in seen if 'rpc' in s or 'auth' in s][:8])
        await page.screenshot(path='/tmp/apx/v21_after_register.png')
        print('  page errors:', errs[:4]); await ctx.close()
        # ── ۲) کدِ نوع‌دارِ اشتباه
        ctx = await b.new_context(service_workers='block'); seen = []
        await mock(ctx, seen, lic={'valid': False, 'error': 'wrong_type', 'business_type': 'store'}); page = await ctx.new_page()
        await page.goto(BASE + 'index.html'); await page.wait_for_selector('.apex-type')
        await page.click('.apex-type[data-type="pump"]')
        for k, v in [('r-name','x'),('r-biz','y'),('r-email','b@x.com'),('r-pw','secret1'),('r-pw2','secret1'),('r-code','STORE-ONLY')]:
            await page.fill('#' + k, v)
        await page.click('#apex-submit'); await page.wait_for_timeout(800)
        print('2 wrong type:', await page.evaluate("() => document.querySelector('.apex-err[data-for=\"r-code\"]').textContent"), '| still shell:', await page.evaluate("() => !!document.querySelector('.apex-shell')"))
        await ctx.close()
        # ── ۳) ورود: حسابِ دارای دو کسب‌وکار → انتخاب → پمپ با فرمِ ورودِ پرشده
        ctx = await b.new_context(service_workers='block'); seen = []
        await mock(ctx, seen, ws=[{'workspace_id': 's', 'business_type': 'store', 'role': 'owner'}, {'workspace_id': 'p', 'business_type': 'pump', 'role': 'cashier'}]); page = await ctx.new_page()
        await page.goto(BASE + 'index.html'); await page.wait_for_selector('.apex-tabs')
        await page.click('.apex-tabs button[data-tab="login"]')
        await page.fill('#l-email', 'a@x.com'); await page.fill('#l-pw', 'secret1'); await page.click('#apex-submit')
        await page.wait_for_selector('#apex-choose [data-go]', timeout=10000)
        choices = await page.evaluate("() => [...document.querySelectorAll('#apex-choose [data-go]')].map(b=>b.dataset.go)")
        await page.click('#apex-choose [data-go="pump"]')
        await page.wait_for_function("() => window.APEX_BRIDGE && APEX_BRIDGE.module === 'pump'", timeout=30000)
        await page.wait_for_timeout(9000)
        r = await page.evaluate("() => ({ email: (document.getElementById('auth-login-email')||{}).value, handoff: window.__APEX.handoff, ov: !!document.getElementById('auth-screen-overlay'), ui: !!window.AuthUI, acct: (JSON.parse(localStorage.getItem('jouya_user_account')||'null')||{}).email, active: window.__APEX.handoffActive })")
        print('3 login choices:', choices, '| module form email:', r)
        await ctx.close()
        # ── ۴) صفحهٔ ورودِ خودِ ماژول (بی‌حساب) → صفحهٔ حسابِ APEX
        ctx = await b.new_context(service_workers='block'); page = await ctx.new_page()
        await page.goto(BASE + 'index.html?apex_module=store')
        await page.wait_for_selector('.apex-shell', timeout=20000)
        print('4 module auth → APEX shell:', await page.evaluate("() => document.querySelector('.apex-tabs button.on').dataset.tab"))
        await ctx.close(); await b.close()
asyncio.run(main())
