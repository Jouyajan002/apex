import os
# ساختِ حساب از صفحهٔ عمومیِ APEX: مسیرِ موفق و ناموفق؛ صفحهٔ قدیمیِ «ساخت اکانت جدید» نباید دیده شود
import asyncio, json, sys
from urllib.parse import urlparse
from playwright.async_api import async_playwright
U = 'https://osddigmzfrxiryzerlro.supabase.co'
BASE = sys.argv[1] if len(sys.argv) > 1 else '/apex/'
MOD = sys.argv[2] if len(sys.argv) > 2 else 'store'
OK = []; BAD = []
def check(n, c, x=''):
    (OK if c else BAD).append(n); print(('PASS ' if c else 'FAIL ') + n, str(x)[:300])
async def run(b, fail_module_check):
    ctx = await b.new_context(service_workers='block', viewport={'width': 1200, 'height': 900})
    log = []; st = {'lic': 0}
    async def h(route):
        req = route.request; u = urlparse(req.url); p = u.path
        body = {}
        try: body = json.loads(req.post_data or '{}')
        except Exception: pass
        log.append(req.method + ' ' + p)
        J = lambda o, s=200: route.fulfill(status=s, content_type='application/json', body=json.dumps(o))
        if p.endswith('/rpc/apex_check_license'):
            st['lic'] += 1
            if fail_module_check and st['lic'] >= 2: return await J({'ok': True, 'valid': False, 'error': 'already_used'})
            return await J({'ok': True, 'valid': True, 'business_type': MOD, 'code': body.get('p_code'), 'expires_at': None})
        if p.endswith('/rpc/check_license') or p.endswith('/rpc/apex_check_license_legacy'):
            return await J({'ok': True, 'valid': True, 'code': body.get('p_code')})
        if p.startswith('/auth/v1/signup') or p.startswith('/auth/v1/token'):
            return await J({'access_token': 'tok', 'refresh_token': 'r', 'expires_in': 3600, 'expires_at': 9999999999, 'token_type': 'bearer', 'user': {'id': 'u-new', 'email': body.get('email', 't@x.com')}})
        if p.startswith('/auth/v1/user'): return await J({'id': 'u-new', 'email': 'new@x.com'})
        if p.endswith('/rpc/apex_my_workspaces'): return await J([{'workspace_id': 'ws-n', 'business_type': MOD, 'role': 'owner', 'is_owner': True, 'name': 'Biz', 'permissions': []}])
        if p.endswith('/rpc/apex_bootstrap_workspace'): return await J({'ok': True, 'workspace_id': 'ws-n', 'business_type': MOD, 'created': True})
        if p.endswith('/rpc/bootstrap_workspace'): return await J('ws-n')
        if 'claim' in p: return await J({'ok': True, 'code': 'X', 'expires_at': None})
        if 'device' in p: return await J({'ok': True, 'status': 'approved'})
        if 'license' in p: return await J({'ok': True, 'active': True, 'valid': True})
        if req.method == 'GET': return await J([])
        return await J({'ok': True})
    await ctx.route(U + '/**', h)
    await ctx.route('https://api.github.com/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: None if "reading 'addEventListener'" in str(e) else errs.append(str(e)[:200]))
    page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await page.goto('http://127.0.0.1:8765' + BASE + 'index.html')
    await page.wait_for_selector('.apex-tabs', timeout=30000)
    await page.click('.apex-tabs button[data-tab="register"]')
    await page.click('.apex-type[data-type="%s"]' % MOD)
    for k, v in [('r-name', 'علی رضایی'), ('r-biz', 'دکان تست'), ('r-phone', '0700000000'), ('r-email', 'new@x.com'), ('r-pw', 'abc123'), ('r-pw2', 'abc123'), ('r-code', 'APEX-AAAA-BBBB-CCCC')]:
        await page.fill('#' + k, v)
    await page.click('#apex-submit')
    seen_old = False
    for i in range(60):
        await page.wait_for_timeout(500)
        try:
            v = await page.evaluate(("""() => { var p = document.getElementById('auth-panel-register'); var t = document.querySelector('#auth-screen-overlay .auth-tab[data-tab="register"]');
                var vis = function (e) { if (!e) return false; var r = e.getBoundingClientRect(); if (!r.width || !r.height) return false; var c = getComputedStyle(e); if (c.visibility === 'hidden' || c.display === 'none') return false;
                    var o = e; while (o) { var cs = getComputedStyle(o); if (cs.opacity === '0' || cs.visibility === 'hidden') return false; o = o.parentElement; } return true; };
                var o=document.getElementById('auth-screen-overlay'); var acc = localStorage.getItem('%sjouya_user_account');
                return [vis(p) && getComputedStyle(p).display !== 'none', vis(t), !!document.querySelector('.apex-shell'), !!acc && (!o || getComputedStyle(o).display==='none')]; }""") % (''))
        except Exception:
            continue
        if v[0] or v[1]: seen_old = True
        if fail_module_check and v[2] and i > 2: break
        if not fail_module_check and v[3]: break
    await page.screenshot(path='/tmp/apx/reg_%s_%s.png' % (MOD, 'fail' if fail_module_check else 'ok'))
    if fail_module_check:
        r = await page.evaluate("() => [!!document.querySelector('.apex-shell'), (document.getElementById('apex-note')||{}).textContent, (document.getElementById('r-name')||{}).value, (document.getElementById('r-code')||{}).value, (document.getElementById('r-pw')||{}).value, document.querySelector('.apex-tabs button.on') && document.querySelector('.apex-tabs button.on').getAttribute('data-tab')]")
        check(MOD + ' REG fail: back on APEX register page with message + fields (no password)', r[0] and r[1] and r[2] == 'علی رضایی' and r[3] == 'APEX-AAAA-BBBB-CCCC' and not r[4] and r[5] == 'register', r)
    else:
        r = await page.evaluate("() => [!!document.querySelector('.section.active'), (function(){ var o=document.getElementById('auth-screen-overlay'); return !o || getComputedStyle(o).display==='none'; })(), (JSON.parse(localStorage.getItem('%sjouya_user_account')||'null')||{}).email]" % (''))
        check(MOD + ' REG ok: account created and app opened', r[0] and r[1] and r[2] == 'new@x.com', r)
    check(MOD + ' REG old «ساخت اکانت جدید» page never visible', not seen_old)
    print('calls:', sorted(set(x for x in log if '/rest/' in x or '/auth/' in x))[:30])
    if errs: print('errs', errs)
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        await run(b, False); await run(b, True)
        await b.close()
    print('PASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
