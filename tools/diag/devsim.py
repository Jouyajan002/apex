# شبیه‌سازِ گوشیِ اندروید: برنامهٔ نصبیِ 2.1.0 + بسته‌های بروزرسانیِ مستقیم (OTA) از کدِ امروز
# سرورِ ساختگیِ «حافظه‌دار»: هر چه برنامه می‌فرستد نگه می‌دارد و هنگامِ دریافت برمی‌گرداند.
import asyncio, json, sys, time, base64, re
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
DEV = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8793/'
W = int(sys.argv[2]) if len(sys.argv) > 2 else 390
OTA = (sys.argv[3] if len(sys.argv) > 3 else '1') == '1'
U = 'https://osddigmzfrxiryzerlro.supabase.co'
def jwt(sub='u-1', ref='osddigmzfrxiryzerlro'):
    h = base64.urlsafe_b64encode(b'{"alg":"HS256","typ":"JWT"}').decode().rstrip('=')
    p = base64.urlsafe_b64encode(json.dumps({'iss': f'https://{ref}.supabase.co/auth/v1', 'sub': sub, 'role': 'authenticated', 'exp': int(time.time()) + 3600, 'email': 'pump@x.com'}).encode()).decode().rstrip('=')
    return h + '.' + p + '.sig'
TOK = jwt()
FAKE = "window.Capacitor = { isNativePlatform: function(){return true}, getPlatform: function(){return 'android'}, platform:'android', Plugins: {} };"
INIT = """(function(){ try { if (localStorage.getItem('__dev_init')) return; localStorage.setItem('__dev_init','1');
  var acc = JSON.stringify({ email: 'pump@x.com', fullName: 'مالک پمپ', storeName: 'پمپ نور' });
  var lic = JSON.stringify({ code: 'APEX-PUMP-0001-BBBB', source: 'cloud' });
  localStorage.setItem('apexps:jouya_user_account', acc); localStorage.setItem('apexps:jouya_license_info', lic);
  localStorage.setItem('apexps:jouya_sync_session', JSON.stringify({access_token: '%TOK%', refresh_token: 'rt', expires_at: Math.floor(Date.now()/1000)+3600, email: 'pump@x.com', user_id: 'u-1', workspaceId: 'ws-p'}));
  localStorage.setItem('apexps:jouya_sync_workspace', 'ws-p'); localStorage.setItem('apexps:jouya_sync_migrated', 'true'); localStorage.setItem('apexps:jouya_cloud_linked', '1');
  localStorage.setItem('apexps:jouya_android_login_ok', '1');
  localStorage.setItem('__apex:active_module', 'pump'); localStorage.setItem('__apex:cloud_role:pump', 'owner');
  localStorage.setItem('__apex:acct_ws', JSON.stringify({at: Date.now(), email: 'pump@x.com', list: [{workspace_id: 'ws-p', business_type: 'pump', name: 'پمپ نور', role: 'owner'}]}));
} catch (e) {} })();""".replace('%TOK%', TOK)

class Srv:
    def __init__(s): s.rows = {}; s.rev = 0; s.log = []; s.rpc = []
    def now(s): return time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime()) + '.%06d+00:00' % (int(time.time() * 1e6) % 1000000)
    async def h(s, r):
        req = r.request; u = urlparse(req.url); path = u.path; q = parse_qs(u.query); m = req.method
        body = None
        try: body = json.loads(req.post_data) if req.post_data else None
        except Exception: body = None
        J = lambda o, st=200: r.fulfill(status=st, content_type='application/json', body=json.dumps(o))
        if path.startswith('/auth/v1/'):
            if 'logout' in path: return await r.fulfill(status=204, body='')
            if 'user' in path: return await J({'id': 'u-1', 'email': 'pump@x.com'})
            if 'token' in path:
                if q.get('grant_type') == ['password'] and (body or {}).get('password') != 'pw123456': return await J({'error': 'invalid_grant', 'error_description': 'Invalid login credentials'}, 400)
                return await J({'access_token': jwt(), 'refresh_token': 'rt2', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600, 'token_type': 'bearer', 'user': {'id': 'u-1', 'email': 'pump@x.com'}})
            return await J({})
        if path.startswith('/rest/v1/rpc/'):
            fn = path.split('/rpc/')[1]; s.rpc.append(fn)
            if fn in ('license_status', 'apex_license_status'): return await J({'ok': True, 'status': 'active', 'active': True, 'valid': True, 'expired': False, 'expires_at': None, 'licensed': True})
            if 'device' in fn: return await J({'ok': True, 'status': 'approved', 'approved': True})
            if fn == 'apex_my_workspaces': return await J([{'workspace_id': 'ws-p', 'business_type': 'pump', 'name': 'پمپ نور', 'role': 'owner'}])
            if fn in ('my_workspaces', 'list_my_workspaces'): return await J([{'workspace_id': 'ws-p', 'id': 'ws-p', 'business_type': 'pump', 'name': 'پمپ نور', 'role': 'owner'}])
            if fn == 'my_role' or fn == 'apex_my_role': return await J('owner')
            return await J({'ok': True})
        if path.startswith('/rest/v1/'):
            t = path.split('/rest/v1/')[1]
            if m == 'POST' and isinstance(body, list) and t not in ('sync_conflicts',):
                out = []
                for row in body:
                    s.rev += 1; rid = row.get('record_id')
                    rec = dict(row); rec['revision'] = s.rev; rec['updated_at'] = s.now()
                    s.rows.setdefault(t, {})[rid] = rec; out.append(rec); s.log.append(('UP', t, rid))
                if 'select=' in (u.query or ''): out = [{k: v for k, v in o.items() if k in ('record_id', 'revision', 'updated_at', 'deleted_at')} for o in out]
                return await J(out, 201)
            if m == 'PATCH':
                return await J([])
            if m in ('GET', 'HEAD'):
                rows = list(s.rows.get(t, {}).values())
                if m == 'HEAD': return await r.fulfill(status=200, headers={'content-range': '0-0/%d' % len(rows)}, body='')
                return await J(rows)
            return await J([])
        return await J([])

async def main():
    R = []
    def check(n, c, info=''):
        R.append((bool(c), n)); print(('PASS' if c else 'FAIL'), n, json.dumps(info, ensure_ascii=False)[:400] if info != '' else '')
    async with async_playwright() as p:
        import os
        b = await p.chromium.launch(args=['--no-sandbox'], **({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
        mob = W < 600
        ctx = await b.new_context(service_workers='block', viewport={'width': W, 'height': 800 if mob else 768}, is_mobile=mob, has_touch=mob,
                                  user_agent='Mozilla/5.0 (Linux; Android 12; SM-A125F Build/SP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36' if mob else None)
        await ctx.add_init_script(FAKE); await ctx.add_init_script(INIT)
        srv = Srv(); await ctx.route(U + '/**', srv.h)
        await ctx.route('https://accounts.google.com/**', lambda r: r.abort())
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        async def ready(t=45000):
            await pg.wait_for_function("() => typeof window.showSection === 'function' && typeof db !== 'undefined' && !!window.JouyaSync", timeout=t)
            await pg.wait_for_timeout(2500)
        await pg.goto(DEV + 'index.html')
        await ready()
        cur = await pg.evaluate("() => JSON.stringify(window.__APEX && window.__APEX.current)")
        print('first launch', cur)
        if OTA:
            res = await pg.evaluate("() => window.__APEX.OTA.check(['pump', 'core'], {force: true})")
            print('OTA check', res)
            await pg.reload(); await ready()
            cur = await pg.evaluate("() => JSON.stringify(window.__APEX && window.__APEX.current)")
            check('OTA: pump 2.1.23 + core 2.1.12 running', '2.1.23' in cur and '2.1.12' in cur, cur)
        h = await pg.evaluate("() => [typeof window.psSwitchTab, typeof window.PumpStation, typeof window.JouyaSync.pushNow, !!window.APEX_PROFILE, !!(window.JouyaSync.session && window.JouyaSync.session())]")
        check('pump code fully loaded (tanks, sync, profile, session)', h == ['function', 'object', 'function', True, True], h)
        print('ERRS-after-boot', errs[:6])
        await pg.screenshot(path=f'/tmp/apx/dev_{W}_dash.png')
        await b.close()
    f = [n for ok, n in R if not ok]
    print('PASS', len(R) - len(f), 'FAIL', len(f), f)
asyncio.run(main())
