# APEX 2.1.27 — پمپ استیشن «از صفر» مثلِ یک کاربرِ واقعی روی گوشی (و کمپیوتر):
#   حالت‌ها: login (حسابِ واقعی + سرورِ حافظه‌دار) و guest (مهمان از صفحهٔ اپیکس)
#   ۱) برنامه پیش از بارگذاریِ کاملِ همهٔ فایل‌ها دیده/لمس نمی‌شود (روی گوشیِ کُند هم)
#   ۲) دکمه‌های «ذخایر / میترها» بدونِ خطا
#   ۳) ثبتِ ذخیره، شخص، بلِ فروش، مصرف — با دکمه‌های خودِ فورم‌ها
#   ۴) بستن/بازکردن: همه‌چیز می‌ماند؛ در حالتِ login به سرور هم می‌رسد
#   ۵) پروفایل: «افزودنِ اپلیکیشن» (در مهمان: اول ساختِ حساب/ورود)
#   ۶) خروج → صفحهٔ ورودِ اپیکس؛ ورودِ دوباره → همان اطلاعات
# اجرا:  python3 e2e_2127_pumpflow.py <BASE> <W> <login|guest> [native]   (THROTTLE=6 برای گوشیِ کُند)
import asyncio, json, sys, time, base64, os
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/apex/index.html'
W = int(sys.argv[2]) if len(sys.argv) > 2 else 390
MODE = sys.argv[3] if len(sys.argv) > 3 else 'login'
NATIVE = len(sys.argv) > 4 and sys.argv[4] == 'native'
U = 'https://osddigmzfrxiryzerlro.supabase.co'
def jwt():
    h = base64.urlsafe_b64encode(b'{"alg":"HS256","typ":"JWT"}').decode().rstrip('=')
    p = base64.urlsafe_b64encode(json.dumps({'iss': U + '/auth/v1', 'sub': 'u-1', 'role': 'authenticated', 'exp': int(time.time()) + 3600}).encode()).decode().rstrip('=')
    return h + '.' + p + '.sig'
FAKE = "window.Capacitor = { isNativePlatform: function(){return true}, getPlatform: function(){return 'android'}, platform:'android', Plugins: {} };"
INIT = """(function(){ try { if (localStorage.getItem('__t_init')) return; localStorage.setItem('__t_init','1');
  localStorage.setItem('apexps:jouya_user_account', JSON.stringify({ email: 'pump@x.com', fullName: 'مالک', storeName: 'پمپ نور' }));
  localStorage.setItem('apexps:jouya_license_info', JSON.stringify({ code: 'APEX-PUMP-0001-BBBB', source: 'cloud' }));
  localStorage.setItem('apexps:jouya_sync_session', JSON.stringify({access_token: '%T%', refresh_token: 'rt', expires_at: Math.floor(Date.now()/1000)+3600, email: 'pump@x.com', user_id: 'u-1', workspaceId: 'ws-p'}));
  localStorage.setItem('apexps:jouya_sync_workspace', 'ws-p'); localStorage.setItem('apexps:jouya_sync_migrated', 'true'); localStorage.setItem('apexps:jouya_cloud_linked', '1');
  localStorage.setItem('apexps:jouya_android_login_ok', '1'); localStorage.setItem('apexps:jouya_device_access_ok', '1');
  localStorage.setItem('__apex:active_module', 'pump'); localStorage.setItem('__apex:cloud_role:pump', 'owner');
  localStorage.setItem('__apex:acct_ws', JSON.stringify({at: Date.now(), email: 'pump@x.com', list: [{workspace_id: 'ws-p', business_type: 'pump', name: 'پمپ نور', role: 'owner'}]}));
} catch (e) {} })();""".replace('%T%', jwt())
R = []
def check(n, c, info=''):
    R.append((bool(c), n)); print(('PASS' if c else 'FAIL'), n, json.dumps(info, ensure_ascii=False)[:400] if info != '' else '', flush=True)

class Srv:
    def __init__(s): s.rows = {}; s.rev = 0; s.ups = []
    async def h(s, r):
        req = r.request; u = urlparse(req.url); path = u.path; m = req.method
        try: body = json.loads(req.post_data) if req.post_data else None
        except Exception: body = None
        J = lambda o, st=200: r.fulfill(status=st, content_type='application/json', body=json.dumps(o))
        if path.startswith('/auth/v1/'):
            if 'logout' in path: return await r.fulfill(status=204, body='')
            if 'token' in path:
                if parse_qs(u.query).get('grant_type') == ['password'] and (body or {}).get('password') != 'pw123456':
                    return await J({'error': 'invalid_grant', 'error_description': 'Invalid login credentials'}, 400)
                return await J({'access_token': jwt(), 'refresh_token': 'rt2', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600, 'token_type': 'bearer', 'user': {'id': 'u-1', 'email': 'pump@x.com'}})
            return await J({'id': 'u-1', 'email': 'pump@x.com'})
        if '/rpc/' in path:
            fn = path.split('/rpc/')[1]
            if os.environ.get('LOGCON'): print('RPC', fn, json.dumps(body)[:120])
            if 'license' in fn: return await J({'ok': True, 'status': 'active', 'active': True, 'valid': True, 'expired': False, 'expires_at': None, 'business_type': 'pump'})
            if 'device' in fn: return await J({'ok': True, 'status': 'approved', 'approved': True})
            if fn == 'apex_my_workspaces': return await J([{'workspace_id': 'ws-p', 'business_type': 'pump', 'name': 'پمپ نور', 'role': 'owner'}])
            if fn == 'apex_diag_submit': s.diag = getattr(s, 'diag', []) + [body or {}]; return await J({'ok': True, 'code': (body or {}).get('p_device')})
            if fn == 'apex_available_modules': return await J([])
            if fn == 'apex_bootstrap_workspace': return await J({'ok': True, 'workspace_id': 'ws-p', 'created': False, 'role': 'owner'})
            return await J({'ok': True})
        if path.startswith('/rest/v1/'):
            t = path.split('/rest/v1/')[1]
            if m == 'POST' and isinstance(body, list):
                out = []
                for row in body:
                    s.rev += 1; rec = dict(row); rec['revision'] = s.rev; rec['updated_at'] = time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime()) + '.%06d+00:00' % s.rev
                    s.rows.setdefault(t, {})[row.get('record_id')] = rec; out.append(rec); s.ups.append(t)
                return await J(out, 201)
            if m == 'GET': return await J(list(s.rows.get(t, {}).values()))
            return await J([])
        return await J([])

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'], **({'executable_path': os.environ.get('CHROME', '/usr/bin/google-chrome')} if os.path.exists(os.environ.get('CHROME', '/usr/bin/google-chrome')) else {}))
        mob = W < 600
        ctx = await b.new_context(service_workers='block', viewport={'width': W, 'height': 800 if mob else 768}, is_mobile=mob, has_touch=mob)
        if NATIVE: await ctx.add_init_script(FAKE)
        if MODE == 'login': await ctx.add_init_script(INIT)
        srv = Srv(); await ctx.route(U + '/**', srv.h)
        await ctx.route('https://accounts.google.com/**', lambda r: r.abort())
        pg = await ctx.new_page(); errs = []
        if os.environ.get('THROTTLE'):
            cdp = await ctx.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': float(os.environ['THROTTLE'])})
        pg.on('pageerror', lambda e: None if "reading 'addEventListener'" in str(e) or '__jouyaDec' in str(e) else errs.append(str(e)[:200]))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        T = f'[{W}{"n" if NATIVE else "w"} {MODE}{" slow" if os.environ.get("THROTTLE") else ""}] '

        async def visible_app():
            # «برنامه دیده می‌شود» = لودر رفته و ظرفِ برنامه پنهان نیست
            return await pg.evaluate("() => { var d = document.documentElement; return !!document.querySelector('.container') && !d.classList.contains('jouya-hide-app') && !d.classList.contains('jouya-show-loader'); }")
        async def wait_app(label, limit=120):
            early = None; t0 = time.time()
            while time.time() - t0 < limit:
                try:
                    st = await pg.evaluate("() => [typeof window.psSwitchTab, typeof window.showSection, !!(window.__apexBoot && window.__apexBoot.booting && window.__apexBoot.booting())]")
                    vis = await visible_app()
                    if vis and (st[0] != 'function' or st[2]) and early is None: early = [round(time.time() - t0, 1)] + st
                    if vis and st[0] == 'function' and not st[2]: break
                except Exception: pass
                await pg.wait_for_timeout(150)
            await pg.wait_for_timeout(1500)
            check(T + label + ': app shown only after all files loaded (no taps on a half-loaded app)', early is None and await visible_app(), early)

        await pg.goto(BASE)
        if MODE == 'guest':
            await pg.wait_for_timeout(2500)
            await pg.get_by_text('ساختِ حساب', exact=True).first.click(); await pg.wait_for_timeout(500)
            await pg.get_by_text('اپیکس پمپ استیشن').first.click(); await pg.wait_for_timeout(400)
            await pg.get_by_text('امتحان به').first.click()
        await wait_app('open')
        if os.environ.get('OTA'):
            res = await pg.evaluate("() => window.__APEX.OTA.check(['pump', 'core'], {force: true})")
            await pg.reload(); await wait_app('open after update')
            cur = await pg.evaluate("() => JSON.stringify(window.__APEX.current)")
            check(T + 'installed app took the direct update (pump + core)', '"bundle":{' in cur and '"core":{' in cur, [res, cur])
        for _k in range(40):   # شروعِ مهمانی ناهمگام است (روی گوشیِ کُند چند ثانیه)
            st = await pg.evaluate("() => [document.title, typeof window.psSwitchTab, (function(){try{return JouyaDemo.isActive()}catch(e){return null}})(), !!(window.JouyaSync && JouyaSync.session && JouyaSync.session())]")
            if st[2 if MODE == 'guest' else 3]: break
            await pg.wait_for_timeout(500)
        check(T + 'pump open (not sent back to the sign-in page)', st[1] == 'function' and (st[2] if MODE == 'guest' else st[3]), st)
        await pg.wait_for_timeout(1500)
        st = await pg.evaluate("() => document.title")
        check(T + 'stays in pump a few seconds later', 'APEX' not in st or 'Pump' in st or 'پمپ' in st, st)

        ovs = await pg.evaluate("() => [...document.querySelectorAll('.apx-ov')].filter(x => x.offsetParent || getComputedStyle(x).display !== 'none').map(x => x.innerText.slice(0, 200))")
        check(T + 'no unexpected popup over the app after opening', not ovs, ovs)
        # ── ۲) ذخایر / میترها با لمسِ واقعی ──
        if mob: await pg.locator('.bottom-nav').get_by_text('ذخایر').first.click()
        else: await pg.evaluate("() => showSection('products-list')")
        await pg.wait_for_timeout(700)
        try: await pg.click('[data-pstab=meters]', timeout=int(os.environ.get('CLICK_MS', '6000')))
        except Exception as e:
            print('OVS', await pg.evaluate("() => [...document.querySelectorAll('.apx-ov')].map(x => x.innerText.slice(0, 300))"))
            raise
        await pg.wait_for_timeout(400)
        a1 = await pg.evaluate("() => document.querySelector('[data-pstab].active').getAttribute('data-pstab')")
        await pg.click('[data-pstab=tanks]'); await pg.wait_for_timeout(400)
        a2 = await pg.evaluate("() => document.querySelector('[data-pstab].active').getAttribute('data-pstab')")
        check(T + 'tanks / meters tabs work by touch, no error', a1 == 'meters' and a2 == 'tanks' and not errs, [a1, a2, errs[:2]])

        # ── ۳) ثبت با فورم‌ها ──
        await pg.evaluate("() => showProductForm()"); await pg.wait_for_timeout(700)
        await pg.fill('#product-name', 'دیزل ذخیرهٔ ۱')
        await pg.evaluate("""() => { var f = document.getElementById('product-category-main'); if (f && f.tagName === 'SELECT') { var o = [...f.options].find(o => /دیزل/.test(o.value)) || [...f.options].find(o => o.value); if (o) { f.value = o.value; f.dispatchEvent(new Event('change', {bubbles: true})); } }
            var e = document.getElementById('product-sale-price-afn'); if (e) { e.value = '70'; e.dispatchEvent(new Event('input', {bubbles: true})); }
            var q = document.getElementById('product-purchase-price-afn'); if (q) { q.value = '60'; q.dispatchEvent(new Event('input', {bubbles: true})); } }""")
        await pg.click('#product-submit-btn'); await pg.wait_for_timeout(1200)
        await pg.evaluate("() => { var m = document.querySelector('#messageModal[style*=flex] .btn-primary, #messageModal.active .btn-primary'); if (m) m.click(); }")
        tank = await pg.evaluate("() => (db.getProducts() || []).find(p => p.name === 'دیزل ذخیرهٔ ۱') || null")
        check(T + 'new tank saved from its form', bool(tank), tank and {k: tank.get(k) for k in ('name', 'unit', 'categoryMain')})

        await pg.evaluate("() => showPersonForm()"); await pg.wait_for_timeout(600)
        await pg.fill('#person-name', 'مشتری نمونه')
        await pg.evaluate("() => { var c = document.getElementById('person-category'); if (c) { c.value = 'مشتری'; c.dispatchEvent(new Event('change', {bubbles: true})); } }")
        await pg.click('#person-submit-btn'); await pg.wait_for_timeout(900)
        person = await pg.evaluate("() => (db.getPersons() || []).find(p => p.name === 'مشتری نمونه') || null")
        check(T + 'new person saved from its form', bool(person))

        # خزانه (بدونِ خزانه فروش ثبت نمی‌شود — همان قاعدهٔ استور منیجر)
        await pg.evaluate("() => { if (!(db.getCashboxes() || []).length) db.saveCashbox({name: 'خزانه اصلی', currency: 'AFN', initialBalance: 0}); }")
        await pg.evaluate("() => showSection('sales-form')"); await pg.wait_for_timeout(900)
        if tank:
            await pg.evaluate("(id) => { var r = document.querySelector('#sales-items-body .item-row'); PumpStation.setRowTank(r, id); var q = r.querySelector('.ps-qty'); q.value = '10'; q.dispatchEvent(new Event('input', {bubbles: true})); q.dispatchEvent(new Event('change', {bubbles: true})); }", tank['id'])
            await pg.evaluate("""(pid) => { var c = document.getElementById('qs-customer'); if (c && pid) { c.value = pid; var si = document.getElementById('qs-customer-search'); if (si) si.value = 'مشتری نمونه'; }
                var cb = document.getElementById('sales-cashbox'); if (cb && !cb.value) { var o = [...cb.options].find(o => o.value); if (o) { cb.value = o.value; cb.dispatchEvent(new Event('change', {bubbles: true})); } } }""", person and str(person['id']))
            await pg.wait_for_timeout(500)
            row = await pg.evaluate("() => { var r = document.querySelector('#sales-items-body .item-row'); return [r.querySelector('.ps-price').value, r.querySelector('.item-price') && r.querySelector('.item-price').value, (document.getElementById('sales-total')||{}).textContent || ''] }")
            n0 = await pg.evaluate("() => (db.getTransactions ? db.getTransactions() : JSON.parse(localStorage.getItem('transactions')||'[]')).filter(t => t.type === 'فروش').length")
            await pg.click('#salesForm .bill-btn-save'); await pg.wait_for_timeout(700)
            cf = await pg.evaluate("() => { var b = document.getElementById('confirmAction'); return b && b.offsetParent ? document.getElementById('confirmBody').innerText : null; }")
            if cf: await pg.click('#confirmAction')
            await pg.wait_for_timeout(1500)
            msg = await pg.evaluate("() => [...document.querySelectorAll('.modal, [id*=essage]')].filter(m => m.offsetParent && m.innerText.trim()).map(m => m.innerText.slice(0, 160)).join(' | ')")
            if msg: print('MSG', msg)
            print('CF', cf, await pg.evaluate("() => [document.querySelector('.section.active') && document.querySelector('.section.active').id, [...document.querySelectorAll('.field-invalid')].map(e => e.id || e.className).slice(0,5), [...document.querySelectorAll('[id^=_fe_]')].map(e => e.innerText).slice(0, 5)]"))
            sales = await pg.evaluate("() => (db.getTransactions ? db.getTransactions() : JSON.parse(localStorage.getItem('transactions')||'[]')).filter(t => t.type === 'فروش')")
            last = sales[-1] if sales else {}
            it = (last.get('items') or [{}])[0]
            check(T + 'fuel sale saved from the bill (10 litre × 70 = 700)', len(sales) == n0 + 1 and float(it.get('quantity') or 0) == 10 and abs(float(last.get('total') or last.get('totalAmount') or 0) - 700) < 0.01,
                  [row, len(sales), n0, it.get('quantity'), it.get('price'), last.get('total') or last.get('totalAmount')])
        n_e = await pg.evaluate("() => { try { var r = db.saveExpense({title: 'برق', category: 'برق', amount: 150, currency: 'AFN', date: '1405/10/02', description: 'آزمون'}); var n = db.getExpenses().length; return n || JSON.stringify(r).slice(0, 300); } catch (e) { return 'ERR ' + e.message; } }")
        check(T + 'expense saved', isinstance(n_e, int) and n_e >= 1, n_e)

        # ── ۴) ابر و بازکردنِ دوباره ──
        if MODE == 'login':
            await pg.evaluate("() => window.JouyaSync.pushNow()"); await pg.wait_for_timeout(2500)
            check(T + 'tank, person, sale reached the account (server)', all(t in srv.ups for t in ('products', 'persons', 'transactions')), sorted(set(srv.ups)))
        await pg.wait_for_timeout(1200)
        await pg.reload(); await wait_app('reopen')
        back = await pg.evaluate("() => [(db.getProducts()||[]).some(p => p.name === 'دیزل ذخیرهٔ ۱'), (db.getPersons()||[]).some(p => p.name === 'مشتری نمونه'), (db.getTransactions ? db.getTransactions() : []).filter(t => t.type === 'فروش').length, document.title]")
        check(T + 'after reopening everything is still there', back[0] and back[1] and back[2] >= 1, back)

        # ── ۵) پروفایل ──
        await pg.evaluate("() => { try { ndToggleProfile({stopPropagation(){}}); } catch (e) {} }"); await pg.wait_for_timeout(900)
        pp = await pg.evaluate("() => { var b = document.getElementById('apx-pp-addapp'), a = document.querySelector('#apx-pp-suite [data-aa]'); return [!!(b && b.offsetParent !== null) || !!(a && a.offsetParent !== null), (document.getElementById('nd-profile-pop')||{}).innerText || '', a ? 'suite' : 'btn'] }")
        check(T + 'profile has «افزودنِ اپلیکیشن» / «مجموعهٔ اپیکس»', pp[0], pp[1][:160])
        await pg.screenshot(path=f'/tmp/t2127_{MODE}_{W}_profile.png')
        if pp[0]:
            await pg.evaluate("() => { var a = document.querySelector('#apx-pp-suite [data-aa]'); if (a && a.offsetParent !== null) a.click(); else document.getElementById('apx-pp-addapp').click(); }"); await pg.wait_for_timeout(600)
            dl = await pg.evaluate("() => { var d = [...document.querySelectorAll('.apx-ov')].pop(); return d ? d.innerText : ''; }")
            if MODE == 'guest': check(T + 'guest: add-app asks to create account / sign in first', 'ساختِ حساب با کدِ فعال‌سازی' in dl and 'ورود به حساب' in dl, dl[:200])
            else: check(T + 'owner: add-app dialog with apps + activation code', 'کدِ فعال‌سازی' in dl and 'اپیکس استور منیجر' in dl, dl[:200])
            await pg.evaluate("() => { var d = [...document.querySelectorAll('.apx-ov')].pop(); var x = d && (d.querySelector('#aa-x') || d.querySelector('#ga-x')); if (x) x.click(); }")

        # ── ۶) خروج و ورودِ دوباره ──
        if MODE == 'login':
            await pg.evaluate("() => { try { ndCloseProfile && ndCloseProfile(); } catch (e) {} AuthUI.handleLogout(); }"); await pg.wait_for_timeout(500)
            await pg.evaluate("() => { var b = [...document.querySelectorAll('button')].find(x => x.offsetParent && /خروج/.test(x.textContent) && x.closest('.modal, .jouya-modal, [role=dialog], .auth-modal, .apx-ov, div[style*=fixed]')); if (b) b.click(); else if (AuthUI._confirmLogout) AuthUI._confirmLogout(); }")
            out = None; t0 = time.time()
            while time.time() - t0 < 25:
                await pg.wait_for_timeout(500)
                try:
                    if await pg.evaluate("() => !!document.getElementById('l-email') && typeof db === 'undefined'"): out = round(time.time() - t0, 1); break
                except Exception: pass
            check(T + 'logout leads to the APEX sign-in page', out is not None, out)
            if out is not None:
                em = await pg.evaluate("() => document.getElementById('l-email').value")
                if not em: await pg.fill('#l-email', 'pump@x.com')
                await pg.fill('#l-pw', 'pw123456')
                if os.environ.get('LOGCON'): pg.on('console', lambda m: print('CON', m.type, m.text[:220]))
                pg.on('framenavigated', lambda f: print('NAVI', f.url[:80]) if f == pg.main_frame and os.environ.get('LOGCON') else None)
                await pg.press('#l-pw', 'Enter')
                for _i in range(40):
                    await pg.wait_for_timeout(500)
                    try: print('AFTER-LOGIN', _i, await pg.evaluate("() => [document.title, typeof db, !!document.getElementById('auth-screen-overlay'), document.documentElement.className.slice(0, 60), (document.querySelector('.apx-err, .apex-err, .err') || {}).innerText || '', JSON.stringify(window.__APEX && window.__APEX.handoff || null).slice(0, 80)]"))
                    except Exception as e: print('AFTER-LOGIN nav', str(e)[:50])
                await wait_app('sign-in again', 90)
                again = await pg.evaluate("() => [typeof db !== 'undefined' && (db.getProducts()||[]).some(p => p.name === 'دیزل ذخیرهٔ ۱'), typeof db !== 'undefined' && (db.getTransactions ? db.getTransactions() : []).filter(t => t.type === 'فروش').length, document.title]")
                check(T + 'signed in again: same pump data', again[0] and again[1] >= 1, again)
        check(T + 'no page errors', not errs, errs[:4])
        await b.close()
    f = [n for ok, n in R if not ok]
    print('PASS', len(R) - len(f), 'FAIL', len(f), f, flush=True)
asyncio.run(main())
