# آزمونِ 2.1.26: «افزودنِ اپلیکیشن» در پروفایل (دیالوگِ داخلِ برنامه)، ساختِ حساب فقط با یک برنامه،
# خروج از حساب (بی‌تأخیر به صفحهٔ ورودِ APEX و پس از بازکردنِ دوباره هم بیرون می‌ماند)، نشستِ قدیمیِ پمپ
import asyncio, json, sys, os, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from seed import SEED
U = 'https://osddigmzfrxiryzerlro.supabase.co'
BASE = 'http://127.0.0.1:8765/apex/index.html'
OK, BAD = [], []
def check(n, c, info=''):
    (OK if c else BAD).append(n); print(('PASS ' if c else 'FAIL ') + n, json.dumps(info, ensure_ascii=False)[:400] if info != '' else '')
PFX = {'store': '', 'pump': 'apexps:'}

def sess(mod, tok='at'):
    p = PFX[mod]
    return f"""(function(){{ if (localStorage.getItem('__t_s')) return; localStorage.setItem('__t_s','1');
 localStorage.setItem('{p}jouya_sync_session', JSON.stringify({{access_token:'{tok}', refresh_token:'rt', expires_at: Math.floor(Date.now()/1000)+3600, email:'t@x.com', user_id:'u-1'}}));
 localStorage.setItem('{p}jouya_sync_workspace','ws-1'); localStorage.setItem('__apex:active_module','{mod}'); localStorage.setItem('__apex:cloud_role:{mod}','owner');
 localStorage.setItem('__apex:acct_ws', JSON.stringify({{at: Date.now(), email:'t@x.com', list:[{{workspace_id:'ws-1', business_type:'{mod}', name:'T', role:'owner'}}]}})); }})();"""

class Srv:
    def __init__(s): s.calls = []; s.lic = {'APEX-GOOD-0001-AAAA': 'hospital', 'APEX-PUMP-0001-BBBB': 'pump'}; s.used = set()
    async def h(s, r):
        u = r.request.url
        body = {}
        try: body = json.loads(r.request.post_data or '{}')
        except Exception: pass
        if '/rpc/' in u: s.calls.append([u.split('/rpc/')[1].split('?')[0], body])
        if 'device' in u: return await r.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'status': 'approved'}))
        if 'apex_check_license' in u:
            c = body.get('p_code'); t = body.get('p_type')
            if c not in s.lic: j = {'valid': False, 'error': 'not_found'}
            elif c in s.used: j = {'valid': False, 'error': 'already_used', 'business_type': s.lic[c]}
            elif t and s.lic[c] != t: j = {'valid': False, 'error': 'wrong_type', 'business_type': s.lic[c]}
            else: j = {'valid': True, 'business_type': s.lic[c], 'expires_at': None}
            return await r.fulfill(status=200, content_type='application/json', body=json.dumps(j))
        if 'apex_bootstrap_workspace' in u: return await r.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'workspace_id': 'ws-new-' + body.get('p_type', ''), 'created': True, 'role': 'owner'}))
        if 'apex_claim_license' in u:
            s.added = body.get('p_workspace')
            return await r.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True}))
        if 'apex_my_workspaces' in u:
            l = [{'workspace_id': 'ws-1', 'business_type': 'store', 'name': 'T', 'role': 'owner'}]
            if getattr(s, 'added', None): l.append({'workspace_id': s.added, 'business_type': s.added.replace('ws-new-', ''), 'name': 'شفاخانهٔ نور', 'role': 'owner'})
            return await r.fulfill(status=200, content_type='application/json', body=json.dumps(l))
        if 'license' in u: return await r.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'active': True, 'valid': True, 'expires_at': None}))
        if '/auth/v1/logout' in u: return await r.fulfill(status=204, body='')
        if '/auth/v1/user' in u: return await r.fulfill(status=200, content_type='application/json', body=json.dumps({'id': 'u-1', 'email': 't@x.com'}))
        if '/auth/v1/token' in u: return await r.fulfill(status=200, content_type='application/json', body=json.dumps({'access_token': 'at2', 'refresh_token': 'rt2', 'expires_in': 3600, 'user': {'id': 'u-1', 'email': 't@x.com'}}))
        await r.fulfill(status=200, content_type='application/json', body='[]')

async def ctxp(b, W, init, seed=True):
    mob = W < 600
    ctx = await b.new_context(service_workers='block', viewport={'width': W, 'height': 860}, is_mobile=mob, has_touch=mob)
    if seed: await ctx.add_init_script(SEED)
    for i in init: await ctx.add_init_script(i)
    srv = Srv(); await ctx.route(U + '/**', srv.h)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: None if "reading 'addEventListener'" in str(e) else errs.append(str(e)[:160]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    return ctx, pg, srv, errs

async def ready(pg):
    await pg.wait_for_function('typeof window.showSection === "function" && typeof db !== "undefined" && !!window.APEX_PROFILE', timeout=40000)
    await pg.wait_for_timeout(2000)

async def open_pp(pg):
    await pg.evaluate("() => ndToggleProfile({stopPropagation(){}})"); await pg.wait_for_timeout(300)

async def addapp(b, W):
    T = f'[{W}] ADD '
    ctx, pg, srv, errs = await ctxp(b, W, [sess('store')])
    await pg.goto(BASE); await ready(pg)
    await open_pp(pg)
    # (2.1.32) پروفایل: فقط اپلیکیشنِ فعلی + «مجموعهٔ اپیکس» (اپلیکیشن‌های فعال‌نشده → فعال‌سازی با کد)
    st = await pg.evaluate("() => { const w = document.getElementById('apx-pp-suitewrap'); return [!!w && !w.hidden && w.offsetParent !== null, w && w.innerText, [...document.querySelectorAll('#apx-pp-suite [data-aa]')].map(b => b.getAttribute('data-aa')), [...document.querySelectorAll('#apx-pp-biz [data-biz]')].map(b => b.getAttribute('data-biz'))]; }")
    check(T + 'profile shows «مجموعهٔ اپیکس» with the apps not yet activated; current app only above it', st[0] and 'مجموعهٔ اپیکس' in st[1] and st[2] == ['pump', 'education', 'hospital'] and st[3] == ['store'], st)
    await pg.evaluate("() => document.querySelector('#apx-pp-suite [data-aa=pump]').click()"); await pg.wait_for_timeout(300)
    d = await pg.evaluate("() => { const o = document.querySelector('.apx-ov'); return o ? [[...o.querySelectorAll('input[name=aa-t]')].map(i => i.value), o.querySelector('#aa-bl').textContent, o.innerText] : null; }")
    check(T + 'in-app dialog: only apps not in account, code + business fields', d and d[0] == ['pump', 'education', 'hospital'] and d[1] == 'نامِ پمپ استیشن' and 'کدِ فعال‌سازی' in d[2], d and d[:2])
    tech = await pg.evaluate("() => /workspace|token|license|module|rpc|supabase/i.test(document.querySelector('.apx-ov').innerText)")
    check(T + 'dialog has no technical words', not tech)
    await pg.check('input[name=aa-t][value=hospital]'); await pg.wait_for_timeout(100)
    lab = await pg.evaluate("() => document.querySelector('#aa-bl').textContent")
    check(T + 'business label follows chosen app', lab == 'نامِ شفاخانه یا کلینیک', lab)
    # کدِ نادرست / کدِ برنامهٔ دیگر
    await pg.fill('#aa-code', 'APEX-PUMP-0001-BBBB'); await pg.fill('#aa-name', 'شفاخانهٔ نور'); await pg.click('#aa-ok'); await pg.wait_for_timeout(700)
    e1 = await pg.evaluate("() => document.getElementById('aa-err').textContent")
    check(T + 'code of another app → friendly message', 'مخصوصِ «اپیکس پمپ استیشن»' in e1, e1)
    await pg.fill('#aa-code', 'apex-xxxx'); await pg.click('#aa-ok'); await pg.wait_for_timeout(700)
    e2 = await pg.evaluate("() => document.getElementById('aa-err').textContent")
    check(T + 'wrong code → friendly message', e2 == 'این کدِ فعال‌سازی درست نیست.', e2)
    srv.calls.clear()
    await pg.fill('#aa-code', 'apex-good-0001-aaaa'); await pg.fill('#aa-phone', '0700123456'); await pg.fill('#aa-addr', 'هرات'); await pg.click('#aa-ok'); await pg.wait_for_timeout(1200)
    seq = [c[0] for c in srv.calls if c[0] in ('apex_check_license', 'apex_bootstrap_workspace', 'apex_claim_license')]
    args = {c[0]: c[1] for c in srv.calls}
    check(T + 'check → create → activate, with same account', seq == ['apex_check_license', 'apex_bootstrap_workspace', 'apex_claim_license'] and args['apex_bootstrap_workspace'] == {'p_type': 'hospital', 'p_name': 'شفاخانهٔ نور'} and args['apex_claim_license'] == {'p_code': 'APEX-GOOD-0001-AAAA', 'p_workspace': 'ws-new-hospital'}, [seq, args.get('apex_bootstrap_workspace')])
    ok = await pg.evaluate("""() => { const o = document.querySelector('.apx-ov'); const nb = JSON.parse(localStorage.getItem('__apex:newbiz:hospital') || 'null'); const ws = JSON.parse(localStorage.getItem('__apex:acct_ws') || '{}');
        return [o && o.innerText.indexOf('اضافه شد') !== -1, nb && [nb.name, nb.phone, nb.address], (ws.list || []).map(w => w.business_type)]; }""")
    check(T + 'success dialog; business info kept for the new app; app list updated', ok[0] and ok[1] == ['شفاخانهٔ نور', '0700123456', 'هرات'] and 'hospital' in ok[2] and 'store' in ok[2], ok)
    local = await pg.evaluate("() => [(db.getProducts()||[]).length, localStorage.getItem('jouya_sync_workspace')]")
    check(T + 'current app data/workspace untouched', local[1] == 'ws-1', local)
    await pg.evaluate("() => document.querySelectorAll('.apx-ov').forEach(o => o.remove())")
    await open_pp(pg)
    lst = await pg.evaluate("() => [APEX_PROFILE.more().map(x => x.type), [...document.querySelectorAll('#apx-pp-suite [data-aa]')].map(b => b.getAttribute('data-aa'))]")
    check(T + '«کسب‌وکارهای بیشتر من» now lists the new app; «مجموعهٔ اپیکس» no longer offers it', 'hospital' in lst[0] and 'hospital' not in lst[1], lst)
    await pg.screenshot(path=f'/tmp/t2126_addapp_{W}.png')
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def employee(b):
    ctx, pg, srv, errs = await ctxp(b, 1300, [sess('store'), "localStorage.setItem('__apex:cloud_role:store','cashier');"])
    await pg.goto(BASE); await ready(pg); await open_pp(pg)
    st = await pg.evaluate("() => [!!document.getElementById('apx-pp-addapp'), document.querySelectorAll('#apx-pp-suite [data-aa]').length]")
    check('employee: no «افزودنِ اپلیکیشن» / activation entries', not st[0] and not st[1], st)
    await ctx.close()

async def signup(b):
    ctx, pg, srv, errs = await ctxp(b, 1300, [], seed=False)
    await pg.goto(BASE); await pg.wait_for_timeout(2500)
    await pg.evaluate("() => { const b = document.querySelector('.apex-tabs button[data-tab=register]'); if (b) b.click(); }"); await pg.wait_for_timeout(300)
    r = await pg.evaluate("() => [document.querySelector('.apex-types') && document.querySelector('.apex-types').getAttribute('role'), [...document.querySelectorAll('.apex-type')].map(x => x.getAttribute('role')), !!document.querySelector('.apex-thint')]")
    check('SIGNUP: one app per account (radio), no multi-app hint', r[0] == 'radiogroup' and set(r[1]) == {'radio'} and not r[2], r)
    await pg.evaluate("() => document.querySelector('.apex-type[data-type=pump]').click()"); await pg.evaluate("() => document.querySelector('.apex-type[data-type=store]').click()")
    sel = await pg.evaluate("() => [...document.querySelectorAll('.apex-type.sel')].map(x => x.getAttribute('data-type'))")
    check('SIGNUP: selecting another app replaces the selection', sel == ['store'], sel)
    await ctx.close()

async def logout(b, mod):
    T = f'LOGOUT {mod} '
    ctx, pg, srv, errs = await ctxp(b, 1300, [sess(mod)])
    await pg.goto(BASE); await ready(pg)
    await pg.evaluate("() => window.AuthUI.handleLogout()"); await pg.wait_for_timeout(300)
    await pg.evaluate("() => window.AuthUI._confirmLogout()")
    t0 = None
    for i in range(20):
        await pg.wait_for_timeout(500)
        try:
            if await pg.evaluate("() => !!document.querySelector('.apex-tabs') && !window.showSection"): t0 = (i + 1) * 0.5; break
        except Exception: pass
    check(T + 'goes to APEX sign-in page', t0 is not None and t0 <= 7, t0)
    p2 = await ctx.new_page(); await pg.close()
    await p2.goto(BASE)
    t1 = None
    for i in range(16):
        await p2.wait_for_timeout(500)
        try:
            if await p2.evaluate("() => !!document.querySelector('.apex-tabs') && !window.showSection"): t1 = (i + 1) * 0.5; break
        except Exception: pass
    check(T + 'reopen after logout stays signed out (sign-in page within 3s)', t1 is not None and t1 <= 3, t1)
    await ctx.close()

def tok(ref):
    e = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    return e({'alg': 'HS256'}) + '.' + e({'iss': f'https://{ref}.supabase.co/auth/v1', 'sub': 'u-1'}) + '.sig'

async def legacy(b):
    ctx, pg, srv, errs = await ctxp(b, 1300, [sess('pump', tok('nixdzurhksbpxyqagemg')), "if(!localStorage.getItem('__t_p')){localStorage.setItem('__t_p','1');localStorage.setItem('apexps:products', JSON.stringify([{id:1,name:'دیزل'}]));}"])
    await pg.goto(BASE); await pg.wait_for_timeout(7000)
    r = await pg.evaluate("() => [!!document.querySelector('.apex-tabs'), !!window.showSection, (localStorage.getItem('apexps:products')||'').indexOf('دیزل') !== -1, !!localStorage.getItem('apexps:jouya_user_account'), !!localStorage.getItem('apexps:jouya_sync_session'), (document.getElementById('l-email')||{}).value]")
    check('PUMP old-server session → sign in once; device data and account kept, email prefilled', r == [True, False, True, True, False, 't@x.com'], r)
    await ctx.close()
    ctx, pg, srv, errs = await ctxp(b, 1300, [sess('pump', tok('osddigmzfrxiryzerlro'))])
    await pg.goto(BASE); await ready(pg)
    r = await pg.evaluate("() => [!!window.showSection, (window.APEX_BRIDGE||{}).module]")
    check('PUMP unified-server session kept (stays in app)', r == [True, 'pump'], r)
    await ctx.close()

async def main():
    which = sys.argv[1:] or ['add', 'emp', 'signup', 'logout', 'legacy']
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        jobs = []
        if 'add' in which: jobs += [lambda: addapp(b, 1366), lambda: addapp(b, 390)]
        if 'emp' in which: jobs += [lambda: employee(b)]
        if 'signup' in which: jobs += [lambda: signup(b)]
        if 'logout' in which: jobs += [lambda: logout(b, 'pump'), lambda: logout(b, 'store')]
        if 'legacy' in which: jobs += [lambda: legacy(b)]
        for j in jobs:
            try: await j()
            except Exception as e: check('crashed', False, repr(e)[:400])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
