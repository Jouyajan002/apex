# APEX 2.1.29 — چند دستگاه و چند حساب (پمپ استیشن و استور منیجر)
#   دستگاهِ «کمپیوتر» با حسابِ پمپ وارد می‌شود و یک شخص و یک ذخیره ثبت می‌کند (به سرور می‌رود).
#   دستگاهِ «گوشی» (اندروید) در حالت‌های گوناگون همان حساب را باز می‌کند و باید همان اطلاعات را ببیند:
#     fresh  : گوشیِ تازه
#     guest  : پیش‌تر پمپ را «امتحانی (مهمان)» باز کرده بود
#     other  : پیش‌تر با حسابِ دیگری (استور + پمپِ مهمان) کار می‌کرد و از آن خارج شده
#   سپس: بستن و بازکردنِ دوبارهٔ برنامه روی گوشی → همان برنامه (نه صفحهٔ ورودِ APEX)
#         ثبت روی گوشی → روی کمپیوتر هم دیده شود
# اجرا:  python3 e2e_2129_xdev.py <BASE> <fresh|guest|other> [module=pump|store]
import asyncio, json, sys, time, os, re, itertools
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/apex/index.html'
SCEN = sys.argv[2] if len(sys.argv) > 2 else 'fresh'
MOD = sys.argv[3] if len(sys.argv) > 3 else 'pump'
U = 'https://osddigmzfrxiryzerlro.supabase.co'
OTH = 'store' if MOD != 'store' else 'pump'   # برنامهٔ دومِ همین حساب در آزمونِ multi
FAKE = ("window.Capacitor = { isNativePlatform: function(){return true}, getPlatform: function(){return 'android'}, platform:'android', Plugins: {"
        " App: { addListener: function(ev, cb){ (window.__capCbs = window.__capCbs || {}); (window.__capCbs[ev] = window.__capCbs[ev] || []).push(cb); return { remove: function(){} }; }, exitApp: function(){ window.__capExited = 1; } } } };"
        "window.__capBack = function(){ ((window.__capCbs || {}).backButton || []).forEach(function(f){ try { f({ canGoBack: false }); } catch (e) {} }); };"
        # برنامهٔ واقعیِ اندروید (Capacitor) روی خودِ document یک addEventListenerِ جدا می‌گذارد (برای deviceready)
        "(function(){ var nat = document.addEventListener; document.addEventListener = function(t, h, o){ if (t === 'deviceready') { setTimeout(h, 0); return; } return nat.call(document, t, h, o); }; })();")
ACC = {   # ایمیل → (رمز، شناسهٔ کاربر، فهرستِ کسب‌وکارها)
    'owner@x.com': ('pw123456', 'u-a', [('ws-a-' + MOD, MOD, 'کسب‌وکارِ آزمون')] + ([('ws-a-' + OTH, OTH, 'برنامهٔ دوم')] if SCEN == 'multi' else [('ws-a-' + OTH, OTH, 'برنامهٔ دوم'), ('ws-a-education', 'education', 'برنامهٔ سوم')] if SCEN == 'apps3' else [])),
    'other@x.com': ('pw123456', 'u-b', [('ws-b-store', 'store', 'دکانِ دیگر')] + ([('ws-b-' + MOD, MOD, 'حسابِ دیگر')] if SCEN in ('stale', 'killov') and MOD != 'store' else [])),
}
R = []
LOGOUT_TXT = []
def check(n, c, info=''):
    R.append((bool(c), n)); print(('PASS' if c else 'FAIL'), n, json.dumps(info, ensure_ascii=False)[:400] if info != '' else '', flush=True)

class Srv:
    def __init__(s): s.T = {}; s.seq = itertools.count(1); s.log = []
    def now(s):
        t = time.time(); n = next(s.seq)
        return time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime(t)) + '.%06d+00:00' % ((int(t * 1e6) % 1000000 // 1000) * 1000 + n % 1000)
    def who(s, req):
        a = req.headers.get('authorization', '')
        m = re.match(r'Bearer tok-(.+)$', a)
        return m.group(1) if m and m.group(1) in ACC else None
    async def h(s, r):
        if getattr(s, 'offline', False): return await r.abort('internetdisconnected')
        req = r.request; u = urlparse(req.url); p = u.path; q = parse_qs(u.query); m = req.method
        try: body = json.loads(req.post_data) if req.post_data else None
        except Exception: body = None
        J = lambda o, st=200: r.fulfill(status=st, content_type='application/json', body=json.dumps(o, ensure_ascii=False))
        ua = 'phone' if 'Android' in (req.headers.get('user-agent') or '') or getattr(s, 'cur', '') == 'phone' else 'pc'
        if p.startswith('/auth/v1/'):
            if 'logout' in p: return await r.fulfill(status=204, body='')
            if 'token' in p:
                e = (body or {}).get('email')
                if q.get('grant_type') == ['password']:
                    if e not in ACC or (body or {}).get('password') != ACC[e][0]:
                        return await J({'error': 'invalid_grant', 'error_description': 'Invalid login credentials'}, 400)
                else:
                    e = (body or {}).get('refresh_token', '').replace('rt-', '') or 'owner@x.com'
                s.log.append(('token', e))
                return await J({'access_token': 'tok-' + e, 'refresh_token': 'rt-' + e, 'expires_in': 3600, 'expires_at': int(time.time()) + 3600, 'token_type': 'bearer', 'user': {'id': ACC[e][1], 'email': e}})
            e = s.who(req) or 'owner@x.com'
            return await J({'id': ACC[e][1], 'email': e})
        if p.startswith('/functions/v1/apex-session'):   # نشستِ جدا برای برنامهٔ دیگرِ همین حساب
            e = s.who(req)
            if not e: return await J({'error': 'jwt'}, 401)
            return await J({'session': {'access_token': 'tok-' + e, 'refresh_token': 'rt-' + e, 'expires_in': 3600, 'expires_at': int(time.time()) + 3600, 'token_type': 'bearer', 'user': {'id': ACC[e][1], 'email': e}}})
        if '/rpc/' in p:
            fn = p.split('/rpc/')[1]; e = s.who(req)
            if 'license' in fn: return await J({'ok': True, 'status': 'active', 'active': True, 'valid': True, 'expired': False, 'expires_at': None, 'business_type': MOD})
            if 'device' in fn: return await J({'ok': True, 'status': 'approved', 'approved': True, 'allowed': True})
            if fn == 'apex_my_workspaces':
                if not e: return await J({'message': 'jwt'}, 401)
                return await J([{'workspace_id': w, 'business_type': t, 'name': n, 'role': 'owner', 'is_owner': True, 'permissions': []} for (w, t, n) in ACC[e][2]])
            if fn == 'apex_bootstrap_workspace':
                if not e: return await J({'message': 'jwt'}, 401)
                bt = (body or {}).get('p_type') or (body or {}).get('p_business_type') or MOD
                for (w, t, n) in ACC[e][2]:
                    if t == bt: return await J({'ok': True, 'workspace_id': w, 'business_type': t, 'created': False, 'role': 'owner'})
                w = 'ws-new-' + e.split('@')[0] + '-' + bt; ACC[e][2].append((w, bt, 'تازه'))
                return await J({'ok': True, 'workspace_id': w, 'business_type': bt, 'created': True, 'role': 'owner'})
            if fn == 'apex_available_modules': return await J([])
            if fn == 'apex_diag_submit':
                s.diag = getattr(s, 'diag', []) + [((body or {}).get('p_module'), [x.get('ev') for x in ((body or {}).get('p_events') or [])])]
                return await J({'ok': True, 'code': (body or {}).get('p_device')})
            return await J({'ok': True})
        if p.startswith('/rest/v1/'):
            t = p.split('/rest/v1/')[1]; Tb = s.T.setdefault(t, {}); e = s.who(req)
            mine = [w for (w, _, _) in ACC[e][2]] if e else []
            if m in ('GET', 'HEAD'):
                wq = (q.get('workspace_id') or [''])[0].replace('eq.', '')
                rs = [x for x in Tb.values() if x.get('workspace_id') in mine and (not wq or x.get('workspace_id') == wq)]
                if wq: s.log.append(('pull', ua, t, wq))
                if 'or' in q:
                    mm = re.fullmatch(r'\(updated_at\.gt\."([^"]+)",and\(updated_at\.eq\."([^"]+)",record_id\.gt\."([^"]+)"\)\)', q['or'][0])
                    if mm:
                        a, _, rid = mm.groups(); rs = [x for x in rs if x['updated_at'] > a or (x['updated_at'] == a and x['record_id'] > rid)]
                if 'updated_at' in q:
                    v = q['updated_at'][0]
                    if v.startswith('gte.'): rs = [x for x in rs if x['updated_at'] >= v[4:]]
                    elif v.startswith('gt.'): rs = [x for x in rs if x['updated_at'] > v[3:]]
                rs.sort(key=lambda x: (x['updated_at'], x['record_id']))
                if 'limit' in q: rs = rs[:int(q['limit'][0])]
                if 'select' in q and q['select'][0] != '*':
                    cols = q['select'][0].split(','); rs = [{c: x.get(c) for c in cols} for x in rs]
                return await J(rs)
            if m in ('POST', 'PATCH'):
                if getattr(s, 'slow', 0): await asyncio.sleep(s.slow)
                out = []
                for row in (body if isinstance(body, list) else [body or {}]):
                    w = row.get('workspace_id')
                    if w not in mine: return await J({'message': 'rls'}, 403)
                    key = w + '|' + str(row.get('record_id'))
                    old = Tb.get(key, {}); new = dict(old); new.update(row); new['updated_at'] = s.now(); new['revision'] = old.get('revision', 0) + 1
                    Tb[key] = new; out.append(new); s.log.append(('push', ua, t, w))
                return await J(out, 201)
            return await J([])
        return await J({})
    def names(s, t, ws):
        out = []
        for x in s.T.get(t, {}).values():
            if x.get('workspace_id') == ws and not x.get('deleted'):
                d = x.get('data') or {}
                if isinstance(d, dict) and d.get('name'): out.append(d['name'])
        return out

async def main():
    srv = Srv()
    WS = 'ws-a-' + MOD
    async with async_playwright() as p:
        ch = os.environ.get('CHROME', '/usr/bin/google-chrome')
        b = await p.chromium.launch(args=['--no-sandbox'], **({'executable_path': ch} if os.path.exists(ch) else {}))
        errs = []
        async def page(ctx, tag):
            pg = await ctx.new_page()
            pg.on('pageerror', lambda e: None if "reading 'addEventListener'" in str(e) or '__jouyaDec' in str(e) else errs.append(tag + ': ' + str(e)[:200]))
            pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
            if os.environ.get('THROTTLE') and tag.startswith('phone'):
                cdp = await ctx.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': float(os.environ['THROTTLE'])})
            if os.environ.get('LOGCON'): pg.on('console', lambda m: print('CON', tag, m.type, m.text[:220]))
            return pg
        async def state(pg):
            try:
                return await pg.evaluate("""() => { var S = null; try { S = window.JouyaSync && JouyaSync.session && JouyaSync.session(); } catch (e) {}
                  var g = null; try { g = JouyaDemo.isActive(); } catch (e) {}
                  var ed = null; try { var es = (window.EDU || window.HOS) && (window.EDU || window.HOS).Auth.session(); ed = es && es.email || null; } catch (e) {}
                  return { title: document.title, shell: !!document.getElementById('l-email') || !!document.querySelector('.apex-tabs'), db: typeof db !== 'undefined',
                    mod: (window.APEX_BRIDGE || {}).module || null, email: S && S.email || null, ws: S && S.workspaceId || null, guest: g,
                    persons: typeof db !== 'undefined' && db.getPersons ? (db.getPersons() || []).map(x => x.name) : null,
                    edu: ed, biz: [...document.querySelectorAll('#apx-pp-biz [data-biz]')].map(b => b.getAttribute('data-biz') + ':' + (((b.querySelector('small') || {}).textContent || '').trim())),
                    brand: ((document.querySelector('#dashboard-store-info-panel .dsi-name') || {}).textContent || '').trim(),
                    note: ((document.querySelector('.apex-note, #apex-note, .apex-err, .apx-err') || {}).innerText || '').slice(0, 160),
                    ov: !!document.getElementById('auth-screen-overlay') && getComputedStyle(document.getElementById('auth-screen-overlay')).display !== 'none' && !document.documentElement.classList.contains('apx-hide-auth'),
                    pops: [...document.querySelectorAll('.apx-ov')].map(x => x.innerText.slice(0, 120)) }; }""")
            except Exception as e: return {'nav': str(e)[:60]}
        async def wait_in(pg, cond, limit=60, label=''):
            st = None; t0 = time.time()
            while time.time() - t0 < limit:
                await pg.wait_for_timeout(500)
                st = await state(pg)
                if os.environ.get('DBG'): print('ST', round(time.time() - t0, 1), json.dumps({k: st.get(k) for k in ('title', 'shell', 'db', 'mod', 'email', 'ws', 'ov', 'note', 'pops')}, ensure_ascii=False)[:300])
                # پنجرهٔ «اطلاعاتِ دورهٔ مهمانی» → «ذخیرهٔ فایل و ورود»
                if st.get('pops') and any('دورهٔ مهمانی' in x for x in st['pops']):
                    await pg.evaluate("() => { var b = document.querySelector('.apx-ov [data-k=go]'); if (b) b.click(); }")
                if cond(st): return st, round(time.time() - t0, 1)
            return st, None
        async def shell_login(pg, email):
            await pg.wait_for_selector('.apex-tabs', timeout=40000)
            await pg.click('.apex-tabs button[data-tab="login"]'); await pg.wait_for_timeout(300)
            await pg.fill('#l-email', email); await pg.fill('#l-pw', 'pw123456')
            await pg.click('#apex-submit')
        async def to_shell(pg):
            # خروج از حساب (یا از مهمانی) مثلِ کاربر: AuthUI.handleLogout + تأیید
            await pg.evaluate("() => { try { AuthUI.handleLogout(); } catch (e) {} }"); await pg.wait_for_timeout(600)
            await pg.evaluate("() => { var b = [...document.querySelectorAll('button')].find(x => x.offsetParent && /خروج/.test(x.textContent) && x.closest('.modal, .jouya-modal, [role=dialog], .auth-modal, .apx-ov, div[style*=fixed]')); if (b) b.click(); else if (AuthUI._confirmLogout) AuthUI._confirmLogout(); }")
            st, t = await wait_in(pg, lambda s: s.get('shell') and not s.get('db'), 30)
            return t is not None

        # ── ۱) کمپیوتر: ورود با حسابِ owner و ثبتِ یک شخص ──
        PC = await b.new_context(service_workers='block', viewport={'width': 1366, 'height': 768})
        await PC.route(U + '/**', srv.h); await PC.route('https://accounts.google.com/**', lambda r: r.abort())
        pc = await page(PC, 'pc')
        await pc.goto(os.environ.get('PCBASE') or BASE); await shell_login(pc, 'owner@x.com')
        if SCEN in ('multi', 'apps3'):
            await pc.wait_for_selector(f'#apex-choose [data-go="{MOD}"]', timeout=30000); await pc.click(f'#apex-choose [data-go="{MOD}"]')
        st, t = await wait_in(pc, lambda s: s.get('db') and s.get('email') == 'owner@x.com' and not s.get('ov'), 90)
        check(f'[{MOD} {SCEN}] PC: signed in to the {MOD} account', t is not None, st)
        await pc.wait_for_timeout(2500)
        await pc.evaluate("() => db.savePerson({name: 'شخصِ کمپیوتر', category: 'مشتری', phone: '0700000001'})")
        await pc.evaluate("() => { var st = db.getSettings() || {}; st.storeName = 'نامِ کسب‌وکارِ آزمون'; db.saveSettings(st); }")
        await pc.evaluate("() => JouyaSync.pushNow()"); await pc.wait_for_timeout(3000)
        check(f'[{MOD} {SCEN}] PC: person reached the server', 'شخصِ کمپیوتر' in srv.names('persons', WS), srv.names('persons', WS))

        # ── ۲) گوشی ──
        PH = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 800}, is_mobile=True, has_touch=True,
                                 user_agent='Mozilla/5.0 (Linux; Android 10; SM-G885F Build/QP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36')
        await PH.add_init_script(FAKE)
        # (killov) چیزی روی گوشی اولین صفحهٔ ورودِ برنامه را در هر بارگذاری برمی‌دارد (حالتی که روی گوشیِ کاربر دیده شد:
        #  پس از «خروج از حساب» برنامه دوباره بی‌حساب باز می‌شد)
        await PH.add_init_script("""(function(){ try { if (localStorage.getItem('__t_kill_ov') !== '1') return; var done = false;
          var kill = function(){ if (done) return; var o = document.getElementById('auth-screen-overlay'); if (o) { done = true; o.remove(); try { document.body.style.overflow = ''; } catch (e) {} } };
          setInterval(kill, 30); try { new MutationObserver(kill).observe(document, { childList: true, subtree: true }); } catch (e) {} } catch (e) {} })();""")
        if os.environ.get('KTRACE'):
            await PH.add_init_script("""(function(){ var SP = Storage.prototype, r = SP.removeItem, st = SP.setItem;
              SP.removeItem = function(k){ if (/active_module|__apex:auth/.test(k)) console.log('KTR del ' + k + ' ' + (new Error().stack || '').split('\\n').slice(2, 6).join(' | ')); return r.apply(this, arguments); };
              SP.setItem = function(k, v){ if (/active_module|__apex:auth/.test(k)) console.log('KTR set ' + k + '=' + v); return st.apply(this, arguments); };
              try { var ks = []; for (var i = 0; i < localStorage.length; i++) { var kk = localStorage.key(i); if (/sync_session|want_module|active_module/.test(kk)) ks.push(kk + '=' + String(localStorage.getItem(kk)).slice(0, 30)); } console.log('KTR keys ' + location.pathname + ' ' + ks.join(' ; ')); } catch (e) {} })();""")
        if os.environ.get('TRACE'):
            await PH.add_init_script("""(function(){ var v; Object.defineProperty(window, '__APEX', { configurable: true, get: function(){ return v; }, set: function(x){ v = x;
              ['openAuth', 'switchBusiness', 'handoffReload', 'showShell'].forEach(function(n){ var f = x && x[n]; if (typeof f === 'function') x[n] = function(){ console.log('XAUTH ' + n + ' ' + JSON.stringify([].slice.call(arguments)).slice(0, 200) + ' ' + (new Error().stack || '').split('\\n').slice(2, 7).join(' | ')); return f.apply(this, arguments); }; }); } }); })();""")
        # «۸ روز بعد» (پایانِ مهمانی) — فقط وقتی آزمون بخواهد
        await PH.add_init_script("(function(){ try { if (localStorage.getItem('__t_future') === '1') { var n = Date.now; Date.now = function(){ return n() + 8 * 86400000; }; } } catch (e) {} })();")
        await PH.route(U + '/**', srv.h); await PH.route('https://accounts.google.com/**', lambda r: r.abort())
        ph = await page(PH, 'phone')
        await ph.goto(BASE)
        if os.environ.get('OTA'):   # برنامهٔ نصبیِ قدیمی (APK) + بروزرسانیِ مستقیمِ امروز
            await ph.wait_for_timeout(2500)
            res = await ph.evaluate("() => window.__APEX.OTA.check(['pump', 'store', 'education', 'hospital', 'core'], {force: true})")
            await ph.reload(); await ph.wait_for_timeout(2500)
            cur = await ph.evaluate("() => JSON.stringify(window.__APEX.current || null)")
            print('OTA', json.dumps(res)[:300], cur[:200])
        T = f'[{MOD} {SCEN}] phone: '
        if SCEN in ('stale', 'killov'):
            # همین برنامه با حسابِ دیگری روی گوشی باز بود؛ کاربر (بی‌خروج از آن) به صفحهٔ اپیکس رفت و با حسابِ خودش وارد شد
            await shell_login(ph, 'other@x.com')
            if MOD != 'store':
                await ph.wait_for_selector(f'#apex-choose [data-go="{MOD}"]', timeout=30000)
                await ph.click(f'#apex-choose [data-go="{MOD}"]')
            st, t = await wait_in(ph, lambda s: s.get('db') and s.get('email') == 'other@x.com' and s.get('mod') == MOD and not s.get('ov'), 90)
            check(T + f'{MOD} open with another account first', t is not None, st)
            await ph.wait_for_timeout(2500)
            await ph.evaluate("() => { db.savePerson({name: 'شخصِ حسابِ دیگر', category: 'مشتری', phone: '0700000007'}); JouyaSync.pushNow(); }")
            await ph.wait_for_timeout(2500)
            if SCEN == 'killov':
                await ph.evaluate("() => __APEX.rawSet('__t_kill_ov', '1')")
                await ph.evaluate("() => { var li = document.querySelector('#ssb-main-list [data-logout-item]'); if (li) li.click(); else AuthUI.handleLogout(); }")
                await ph.wait_for_timeout(700)
                await ph.evaluate("() => { var b = [...document.querySelectorAll('#logout-confirm-overlay button')].find(x => /خارج/.test(x.textContent)); if (b) b.click(); }")
                st, t = await wait_in(ph, lambda s: s.get('shell') and not s.get('db'), 40)
                check(T + 'logout while the app hides its sign-in screen → still the APEX sign-in page', t is not None, st)
            else:
                await ph.evaluate("() => __APEX.openAuth({tab: 'login'})")
                st, t = await wait_in(ph, lambda s: s.get('shell'), 30)
        if SCEN in ('guest', 'other', 'guestx', 'loop'):
            if SCEN == 'other':
                await shell_login(ph, 'other@x.com')
                st, t = await wait_in(ph, lambda s: s.get('db') and s.get('email') == 'other@x.com' and not s.get('ov'), 90)
                check(T + 'worked with another account first', t is not None, st)
                await ph.wait_for_timeout(2000)
                await to_shell(ph)
            # مهمان در همین ماژول (امتحانی)
            await ph.wait_for_selector('.apex-tabs', timeout=40000)
            await ph.click('.apex-tabs button[data-tab="register"]'); await ph.wait_for_timeout(500)
            await ph.click(f'.apex-type[data-type="{MOD}"]'); await ph.wait_for_timeout(400)
            await ph.get_by_text('امتحان به').first.click()
            st, t = await wait_in(ph, lambda s: s.get('db') and s.get('guest'), 90)
            check(T + 'guest (trial) opened', t is not None, st)
            await ph.wait_for_timeout(2500)
            await ph.evaluate("() => db.savePerson({name: 'شخصِ مهمان', category: 'مشتری', phone: '0700000009'})")
            DEMO_ST = await ph.evaluate("() => localStorage.getItem('__jouya_demo_state')")
            await ph.wait_for_timeout(800)
            if SCEN == 'guestx':   # هفتهٔ مهمانی تمام شد → برنامه فقط‌خواندنی؛ کاربر «ورود به حساب» را می‌زند
                await ph.evaluate("() => { __APEX.rawSet('__t_future', '1'); }")
                await ph.reload()
                st, t = await wait_in(ph, lambda s: s.get('db') and (s.get('pops') or s.get('mod')), 60)
                await ph.wait_for_timeout(4000)
                ro = await ph.evaluate("() => [!!(window.APEX_GUEST && APEX_GUEST.isExpiredMode()), (function(){try{return JouyaDemo.isActive()}catch(e){return null}})()]")
                check(T + 'guest week over: app read-only', ro[0], ro)
            # مهمان → «ورود به حساب»: یا از پروفایل (APEX_GUEST.activate) یا با بستن/بازکردن و خروج
            await ph.evaluate(f"() => APEX_GUEST.activate('{MOD}', 'login')")
            st, t = await wait_in(ph, lambda s: s.get('shell'), 30)
            check(T + 'from guest to the APEX sign-in page', t is not None, st)
        await shell_login(ph, 'owner@x.com')
        if SCEN in ('multi', 'apps3'):
            await ph.wait_for_selector(f'#apex-choose [data-go="{MOD}"]', timeout=30000); await ph.click(f'#apex-choose [data-go="{MOD}"]')
        seen_card, seen_busy = 0, set()
        for _ in range(60):
            await ph.wait_for_timeout(120)
            try:
                r = await ph.evaluate("() => { var o = document.getElementById('auth-screen-overlay'), de = document.documentElement, L = document.getElementById('jouya-boot-loader');"
                                      " var lv = !!(L && getComputedStyle(L).display !== 'none' && +getComputedStyle(L).opacity > 0.5);"
                                      " var cardVis = !!(o && getComputedStyle(o).opacity !== '0' && getComputedStyle(o).display !== 'none' && !de.classList.contains('apx-hide-auth') && !lv);"
                                      " return [cardVis, lv ? (L.querySelector('.jbl-text') || {}).textContent : '']; }")
                if r[0]: seen_card += 1
                if r[1]: seen_busy.add(r[1])
            except Exception: pass
        check(T + 'sign-in: the app\'s old login form is never shown (only the APEX page + loading screen)', seen_card == 0, [seen_card, sorted(seen_busy)])
        st, t = await wait_in(ph, lambda s: s.get('db') and s.get('email') == 'owner@x.com' and s.get('ws') == WS and not s.get('ov') and 'شخصِ کمپیوتر' in (s.get('persons') or []), 90)
        check(T + 'signed in: the account opens with the PC data (synced)', t is not None, st)
        if os.environ.get('EARLY'):
            await b.close(); f = [n for ok, n in R if not ok]; print('PASS', len(R) - len(f), 'FAIL', len(f), f, flush=True); return
        pulls = [x for x in srv.log if x[0] == 'pull' and x[1] == 'phone' and x[3] == WS]
        check(T + 'phone pulled from the account workspace', bool(pulls), len(pulls))
        st, t = await wait_in(ph, lambda s: s.get('brand') == 'نامِ کسب‌وکارِ آزمون', 30)
        check(T + 'business name shown on the dashboard (from the account)', t is not None, (st or {}).get('brand'))
        check(T + 'no guest / other-account data mixed into the account', not ({'شخصِ مهمان', 'شخصِ حسابِ دیگر'} & set(((st or {}).get('persons') or []) + srv.names('persons', WS))), (st or {}).get('persons'))
        if SCEN in ('stale', 'killov'):
            check(T + "the other account's data is still on its own server space", 'شخصِ حسابِ دیگر' in srv.names('persons', 'ws-b-' + MOD), srv.names('persons', 'ws-b-' + MOD))

        # ── ۳) ثبت روی گوشی → کمپیوتر ──
        await ph.wait_for_timeout(2000)
        await ph.evaluate("() => db.savePerson({name: 'شخصِ گوشی', category: 'مشتری', phone: '0700000002'})")
        await ph.evaluate("() => JouyaSync.pushNow()"); await ph.wait_for_timeout(3000)
        check(T + 'person saved on phone reached the server', 'شخصِ گوشی' in srv.names('persons', WS), srv.names('persons', WS))
        await pc.evaluate("() => JouyaSync.pullNow()"); await pc.wait_for_timeout(3000)
        pcp = await pc.evaluate("() => (db.getPersons() || []).map(x => x.name)")
        check(f'[{MOD} {SCEN}] PC: sees the person added on the phone', 'شخصِ گوشی' in pcp, pcp)

        # ── خروج از حساب از سایدبار (مسیرِ کاربر) → صفحهٔ ورودِ اپیکس؛ ورودِ دوباره → همان اطلاعات ──
        async def sidebar_logout(pg):
            await pg.evaluate("() => { var li = document.querySelector('#ssb-main-list [data-logout-item]'); if (li) li.click(); else AuthUI.handleLogout(); }")
            await pg.wait_for_timeout(700)
            await pg.evaluate("() => { var b = [...document.querySelectorAll('#logout-confirm-overlay button')].find(x => /خارج/.test(x.textContent)); if (b) b.click(); }")
            for _ in range(10):
                try:
                    await pg.wait_for_timeout(100)
                    LOGOUT_TXT.append(await pg.evaluate("() => { var L = document.getElementById('jouya-boot-loader'); return L && getComputedStyle(L).display !== 'none' && getComputedStyle(L).opacity !== '0' ? (L.querySelector('.jbl-text') || {}).textContent : ''; }"))
                except Exception as e: LOGOUT_TXT.append('nav')
            return await wait_in(pg, lambda s: s.get('shell') and not s.get('db'), 40)
        if SCEN == 'loop':   # نشانِ مهمانیِ کهنه کنارِ حسابِ واقعی مانده است (حالتی که برنامه پس از خروج دوباره بی‌حساب باز می‌شد)
            await ph.evaluate("(v) => localStorage.setItem('__jouya_demo_state', v)", DEMO_ST)
            await ph.reload(); await wait_in(ph, lambda s: s.get('db') and not s.get('ov'), 60); await ph.wait_for_timeout(2500)
        LOGOUT_TXT.clear()
        await ph.evaluate("() => { var st = db.getSettings() || {}; st.storeSlogan = 'تغییرِ همگام‌نشده'; db.saveSettings(st); }")   # تا خروج اول آن را بفرستد
        srv.slow = 1.5
        st, t = await sidebar_logout(ph)
        srv.slow = 0
        check(T + 'sidebar «خروج از حساب» → APEX sign-in page (not the app again)', t is not None, st)
        check(T + 'logout shows «در حالِ خروج از حسابِ …» on the app loading screen', any('خروج از حساب' in (x or '') for x in LOGOUT_TXT), sorted(set(map(str, LOGOUT_TXT))))
        check(T + 'unsynced change was sent before logout', any(x[0] == 'push' and x[2] == 'store_settings' for x in srv.log[-40:]), '')
        await shell_login(ph, 'owner@x.com')
        if SCEN in ('multi', 'apps3'):
            await ph.wait_for_selector(f'#apex-choose [data-go="{MOD}"]', timeout=30000); await ph.click(f'#apex-choose [data-go="{MOD}"]')
        st, t = await wait_in(ph, lambda s: s.get('db') and s.get('email') == 'owner@x.com' and s.get('ws') == WS and not s.get('ov') and {'شخصِ کمپیوتر', 'شخصِ گوشی'} <= set(s.get('persons') or []), 90)
        check(T + 'sign in again after logout: same account data', t is not None, st)
        # ── (apps3) سه برنامه در یک حساب: رفت‌وآمد میانِ هر سه از «پروفایل»؛ هر برنامه اطلاعاتِ خودش ──
        if SCEN == 'apps3':
            async def prof_list():
                for _ in range(10):
                    await ph.evaluate("() => { var p = document.getElementById('nd-profile-pop'); if (p && window.ndCloseProfile) ndCloseProfile(); var b = document.getElementById('nd-profile-btn'); if (b) b.click(); }")
                    await ph.wait_for_timeout(1500)
                    st = await state(ph)
                    if len(st.get('biz') or []) >= 1: break
                await ph.evaluate("() => { if (window.ndCloseProfile) ndCloseProfile(); }")
                return st.get('biz') or []
            async def more_list():
                # (2.1.32) «کسب‌وکارهای بیشتر من» زیرِ نامِ کسب‌وکار در صفحهٔ اصلی
                for _ in range(20):
                    r = await ph.evaluate("() => { var b = document.querySelector('#apx-mb .apx-mb-btn'); if (!b || !b.offsetParent) return null; var p = document.getElementById('apx-mb-pop'); if (!p) b.click(); p = document.getElementById('apx-mb-pop'); var l = p ? [...p.querySelectorAll('[data-mb]')].map(x => x.getAttribute('data-mb')) : []; var cs = getComputedStyle(b); return { l: l, bg: cs.backgroundColor, under: !!b.closest('.nd-brand-text, .apx-mb-after') }; }")
                    if r and r['l']: return r
                    await ph.wait_for_timeout(500)
                return r
            async def sw3(to):
                mm = await more_list()
                clicked = await ph.evaluate(f"() => {{ var b = document.querySelector('#apx-mb-pop [data-mb=\"{to}\"]'); if (!b) return false; b.click(); return true; }}")
                if not clicked: await ph.evaluate(f"() => APEX_PROFILE.switchTo('{to}')")
                MB.append((to, clicked, mm))
                for _ in range(20):
                    await ph.wait_for_timeout(400)
                    try:
                        if await ph.evaluate("() => !!document.getElementById('apx-sw-pw')"):
                            await ph.fill('#apx-sw-pw', 'pw123456'); await ph.click('#apx-sw-ok'); break
                    except Exception: break
                if to in ('education', 'hospital'):
                    return await wait_in(ph, lambda s: s.get('mod') == to and s.get('edu') == 'owner@x.com' and not s.get('shell'), 90)
                return await wait_in(ph, lambda s: s.get('db') and s.get('mod') == to and s.get('email') == 'owner@x.com' and not s.get('ov') and not s.get('shell'), 90)
            MB = []
            for to in (OTH, 'education', MOD, 'education', OTH, MOD):
                st, t = await sw3(to)
                lst = await prof_list()
                mm = await more_list()
                await ph.evaluate("() => { var p = document.getElementById('apx-mb-pop'); if (p) document.body.click(); }")
                others = {MOD, OTH, 'education'} - {to}
                okl = [x.split(':')[0] for x in lst] == [to] and mm and set(mm['l']) == others and mm['under'] and mm['bg'] in ('rgba(0, 0, 0, 0)', 'transparent')
                check(T + f'→ {to}: opened; «کسب‌وکارهای بیشتر من» (no background, under the name) lists the other two apps; profile shows only the current app', t is not None and okl, [lst, mm, {k: st.get(k) for k in ('mod', 'shell', 'email', 'edu', 'title', 'note', 'pops')} if st else None])
            check(T + 'every switch went through the dashboard dropdown item', all(c for _, c, _ in MB), MB)
            st = await state(ph)
            check(T + f'{MOD}: own data intact after the round trip', 'شخصِ گوشی' in (st.get('persons') or []) and st.get('ws') == WS, st.get('persons'))
            # (2.1.33) رفتن به اپِ دیگرِ حساب از همین منو، بستنِ برنامه و بازکردنِ دوباره → همان اپ، واردشده (بی‌صفحهٔ ورود)
            for to in ('education', OTH):
                st, t = await sw3(to)
                for k in range(2):
                    ph2 = await page(PH, 'phone-r%d' % k); await ph.close(); ph = ph2
                    await ph.goto(BASE)
                    if to in ('education', 'hospital'):
                        st, t = await wait_in(ph, lambda s: s.get('mod') == to and s.get('edu') == 'owner@x.com' and not s.get('shell'), 60)
                    else:
                        st, t = await wait_in(ph, lambda s: s.get('db') and s.get('mod') == to and s.get('email') == 'owner@x.com' and not s.get('ov') and not s.get('shell'), 60)
                    await ph.wait_for_timeout(2500); st2 = await state(ph)
                    ok = t is not None and st2.get('mod') == to and not st2.get('shell') and not st2.get('ov') and (st2.get('edu') if to in ('education', 'hospital') else st2.get('email')) == 'owner@x.com'
                    check(T + f'switched to {to} from the dashboard menu, closed the app, reopen #{k + 1}: {to} opens signed in', ok, {kk: st2.get(kk) for kk in ('mod', 'shell', 'ov', 'email', 'edu', 'title')})
                srv.offline = True
                ph2 = await page(PH, 'phone-ro'); await ph.close(); ph = ph2
                try: await ph.goto(BASE)
                except Exception: pass
                if to in ('education', 'hospital'):
                    st, t = await wait_in(ph, lambda s: s.get('mod') == to and s.get('edu') == 'owner@x.com' and not s.get('shell'), 60)
                else:
                    st, t = await wait_in(ph, lambda s: s.get('db') and s.get('mod') == to and s.get('email') == 'owner@x.com' and not s.get('ov') and not s.get('shell'), 60)
                check(T + f'… and offline too: {to} opens signed in', t is not None, {kk: (st or {}).get(kk) for kk in ('mod', 'shell', 'ov', 'email', 'edu')})
                srv.offline = False
            st, t = await sw3(MOD)
            check(T + f'back to {MOD} from the menu after the reopen checks', t is not None and 'شخصِ گوشی' in (st.get('persons') or []), (st or {}).get('persons'))
        # ── (multi) جابه‌جایی میانِ برنامه‌های همین حساب: آنلاین، سپس آفلاین؛ بازکردنِ دوباره → آخرین برنامه ──
        if SCEN == 'multi':
            async def switch(to):
                await ph.evaluate(f"() => APEX_PROFILE.switchTo('{to}')")
                for _ in range(20):
                    await ph.wait_for_timeout(400)
                    try:
                        if await ph.evaluate("() => !!document.getElementById('apx-sw-pw')"):
                            await ph.fill('#apx-sw-pw', 'pw123456'); await ph.click('#apx-sw-ok'); break
                    except Exception: break
                return await wait_in(ph, lambda s: s.get('db') and s.get('mod') == to and s.get('email') == 'owner@x.com' and not s.get('ov') and not s.get('shell'), 60)
            st, t = await switch(OTH)
            check(T + 'switch to the other app (same account) online', t is not None and st.get('ws') == 'ws-a-' + OTH, st)
            st, t = await switch(MOD)
            check(T + f'switch back to {MOD} online: its data is there', t is not None and 'شخصِ گوشی' in (st.get('persons') or []), st)
            srv.offline = True
            st, t = await switch(OTH)
            check(T + 'switch to the other app offline', t is not None, st)
            st, t = await switch(MOD)
            check(T + f'switch back to {MOD} offline', t is not None and 'شخصِ گوشی' in (st.get('persons') or []), st)
            st, t = await switch(OTH)
            srv.offline = False
            ph2 = await page(PH, 'phone-m'); await ph.close(); ph = ph2
            await ph.goto(BASE)
            st, t = await wait_in(ph, lambda s: s.get('db') and s.get('mod') == OTH and s.get('email') == 'owner@x.com' and not s.get('ov') and not s.get('shell'), 60)
            check(T + 'reopen after switching: the last app (the other app) opens', t is not None, st)
            st, t = await switch(MOD)
            check(T + f'and back to {MOD}', t is not None, st)
        # ── ۴) بستن و بازکردنِ برنامه روی گوشی (برنامهٔ نصبی: صفحه از اول بار می‌شود) ──
        for k in range(2):
            ph2 = await page(PH, 'phone2')
            await ph.close(); ph = ph2
            await ph.goto(BASE)
            st, t = await wait_in(ph, lambda s: s.get('db') and s.get('email') == 'owner@x.com' and not s.get('ov'), 60)
            await ph.wait_for_timeout(3000); st2 = await state(ph)
            check(T + f'reopen #{k + 1}: the same app opens directly (not the APEX sign-in / chooser)', t is not None and not st2.get('shell') and st2.get('mod') == MOD and st2.get('email') == 'owner@x.com', st2)
        # نسخهٔ پیشین روی اندروید نشانِ «ورود روی همین نصب» را گاهی نمی‌گذاشت → بازکردنِ دوباره نباید به صفحهٔ ورود برود
        if MOD == 'pump':
            await ph.evaluate("() => __APEX.rawDel('apexps:jouya_android_login_ok')")
            ph2 = await page(PH, 'phone2b'); await ph.close(); ph = ph2
            await ph.goto(BASE)
            st, t = await wait_in(ph, lambda s: s.get('db') and s.get('email') == 'owner@x.com' and not s.get('ov'), 60)
            await ph.wait_for_timeout(3000); st2 = await state(ph)
            check(T + 'reopen (installation without the old Android login mark): same app, not the sign-in page', t is not None and not st2.get('shell') and st2.get('mod') == MOD, st2)
        # بی‌اینترنت هم (فایل‌های برنامهٔ نصبی روی خودِ گوشی است؛ فقط سرور در دسترس نیست)
        srv.offline = True
        ph2 = await page(PH, 'phone3'); await ph.close(); ph = ph2
        try: await ph.goto(BASE)
        except Exception as e: print('offline goto', str(e)[:80])
        st, t = await wait_in(ph, lambda s: s.get('db') and not s.get('ov') and not s.get('shell'), 60)
        await ph.wait_for_timeout(2000); st2 = await state(ph)
        check(T + 'reopen offline: same app with its data', t is not None and st2.get('mod') == MOD and 'شخصِ گوشی' in (st2.get('persons') or []), st2)
        srv.offline = False
        if SCEN == 'killov':
            evs = set(e for _, l in getattr(srv, 'diag', []) for e in l)
            check(f'[{MOD} {SCEN}] diagnostic report reached the server with the sign-in/logout trail', 'logout' in evs and ('ho_force' in evs or 'ho_run' in evs), sorted(evs))
        check(f'[{MOD} {SCEN}] no page errors', not errs, errs[:4])
        await b.close()
    f = [n for ok, n in R if not ok]
    print('PASS', len(R) - len(f), 'FAIL', len(f), f, flush=True)
asyncio.run(main())
