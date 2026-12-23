# تشخیص روی نسخهٔ منتشرشدهٔ واقعی (فقط خواندنی؛ سرورِ Supabase کاملاً شبیه‌سازی می‌شود، هیچ دادهٔ واقعی لمس نمی‌شود)
import asyncio, json, sys, time, base64
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'https://jouyajan002.github.io/apex/index.html'
def jwt():
    h = base64.urlsafe_b64encode(b'{"alg":"HS256","typ":"JWT"}').decode().rstrip('=')
    p = base64.urlsafe_b64encode(json.dumps({'iss': 'https://osddigmzfrxiryzerlro.supabase.co/auth/v1', 'sub': 'u-1', 'role': 'authenticated', 'exp': int(time.time()) + 3600}).encode()).decode().rstrip('=')
    return h + '.' + p + '.sig'
INIT = """(function(){ try { if (localStorage.getItem('__dev_init')) return; localStorage.setItem('__dev_init','1');
  var acc = JSON.stringify({ email: 'pump@x.com', fullName: 'Owner', storeName: 'Pump' });
  localStorage.setItem('apexps:jouya_user_account', acc); localStorage.setItem('apexps:jouya_license_info', JSON.stringify({ code: 'APEX-PUMP-0001-BBBB', source: 'cloud' }));
  localStorage.setItem('apexps:jouya_sync_session', JSON.stringify({access_token: '%T%', refresh_token: 'rt', expires_at: Math.floor(Date.now()/1000)+3600, email: 'pump@x.com', user_id: 'u-1', workspaceId: 'ws-p'}));
  localStorage.setItem('apexps:jouya_sync_workspace', 'ws-p'); localStorage.setItem('apexps:jouya_sync_migrated', 'true'); localStorage.setItem('apexps:jouya_cloud_linked', '1');
  localStorage.setItem('__apex:active_module', 'pump'); localStorage.setItem('__apex:cloud_role:pump', 'owner');
  localStorage.setItem('__apex:acct_ws', JSON.stringify({at: Date.now(), email: 'pump@x.com', list: [{workspace_id: 'ws-p', business_type: 'pump', name: 'Pump', role: 'owner'}]}));
} catch (e) {} })();
(function(){ window.__cap = []; window.__errs = [];
  var d = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, 'text');
  Object.defineProperty(HTMLScriptElement.prototype, 'text', { configurable: true, get: d.get, set: function (v) { try { if (v && v.length > 20000) window.__cap.push(v); } catch (e) {} return d.set.call(this, v); } });
  window.addEventListener('error', function (e) { window.__errs.push([String(e.message), e.lineno, e.colno, String(e.error && e.error.stack || '').slice(0, 600), window.__cap.length]); }, true);
})();""".replace('%T%', jwt())
class Srv:
    def __init__(s): s.rows = {}; s.rev = 0; s.ups = []
    async def h(s, r):
        req = r.request; u = urlparse(req.url); path = u.path; m = req.method
        try: body = json.loads(req.post_data) if req.post_data else None
        except Exception: body = None
        J = lambda o, st=200: r.fulfill(status=st, content_type='application/json', body=json.dumps(o))
        if path.startswith('/auth/v1/'):
            if 'logout' in path: return await r.fulfill(status=204, body='')
            if 'token' in path: return await J({'access_token': jwt(), 'refresh_token': 'rt2', 'expires_in': 3600, 'token_type': 'bearer', 'user': {'id': 'u-1', 'email': 'pump@x.com'}})
            return await J({'id': 'u-1', 'email': 'pump@x.com'})
        if '/rpc/' in path:
            fn = path.split('/rpc/')[1]
            if 'license' in fn: return await J({'ok': True, 'status': 'active', 'active': True, 'valid': True, 'expired': False, 'expires_at': None})
            if 'device' in fn: return await J({'ok': True, 'status': 'approved', 'approved': True})
            if fn == 'apex_my_workspaces': return await J([{'workspace_id': 'ws-p', 'business_type': 'pump', 'name': 'Pump', 'role': 'owner'}])
            return await J({'ok': True})
        if path.startswith('/rest/v1/'):
            t = path.split('/rest/v1/')[1]
            if m == 'POST' and isinstance(body, list):
                out = []
                for row in body:
                    s.rev += 1; rec = dict(row); rec['revision'] = s.rev; rec['updated_at'] = time.strftime('%Y-%m-%dT%H:%M:%S+00:00', time.gmtime())
                    s.rows.setdefault(t, {})[row.get('record_id')] = rec; out.append(rec); s.ups.append(t)
                return await J(out, 201)
            if m == 'GET': return await J(list(s.rows.get(t, {}).values()))
            return await J([])
        return await J([])
async def run(b, W, label):
    mob = W < 600
    ctx = await b.new_context(viewport={'width': W, 'height': 800}, is_mobile=mob, has_touch=mob, service_workers='block')
    await ctx.add_init_script(INIT)
    srv = Srv(); await ctx.route('https://osddigmzfrxiryzerlro.supabase.co/**', srv.h); await ctx.route('https://nixdzurhksbpxyqagemg.supabase.co/**', srv.h)
    pg = await ctx.new_page(); perr = []
    pg.on('pageerror', lambda e: perr.append(str(e)[:300]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    t0 = time.time()
    await pg.goto(BASE + '?apex_module=pump')
    try: await pg.wait_for_function("() => typeof window.showSection === 'function' && typeof db !== 'undefined'", timeout=60000)
    except Exception as e: print(label, 'BOOT-TIMEOUT', str(e)[:200])
    await pg.wait_for_timeout(9000)
    st = await pg.evaluate("""() => ({ ps: typeof window.psSwitchTab, PS: typeof window.PumpStation, loaded: !!window.__apexPumpStationLoaded, sync: typeof (window.JouyaSync||{}).pushNow,
        prof: !!window.APEX_PROFILE, cur: JSON.stringify(window.__APEX && window.__APEX.current), sess: !!(window.JouyaSync && window.JouyaSync.session && window.JouyaSync.session()),
        caps: window.__cap.length, capSizes: window.__cap.map(function (c) { return c.length; }), errs: window.__errs, title: document.title,
        addapp: (function(){ try { ndToggleProfile({stopPropagation:function(){}}); } catch (e) {} var x = !!document.getElementById('apx-pp-addapp'); var pop = document.getElementById('nd-profile-pop'); return [x, pop ? pop.innerText.slice(0, 400) : null]; })() })""")
    print(label, 'boot', round(time.time() - t0, 1), 's')
    print(label, json.dumps(st, ensure_ascii=False)[:3000])
    print(label, 'pageerrors', perr[:10])
    # پیرامونِ هر خطا در کدِ رمزگشایی‌شده
    for e in (st.get('errs') or [])[:6]:
        msg, ln, col, stack, nidx = e
        snip = await pg.evaluate("([i, col]) => { var c = window.__cap[i]; if (!c) return null; return c.slice(Math.max(0, col - 400), col + 200); }", [max(0, nidx - 1), col or 0])
        print(label, 'ERR', msg, ln, col, '| cap#', nidx - 1, '| snippet:', (snip or '')[:700])
    # ثبتِ یک فروش و ارسال
    try:
        r = await pg.evaluate("""async () => { var p = db.saveProduct({name:'دیزل آزمون', unit:'لیتر', categoryMain:'دیزل', fuelType:'دیزل', salePrices:{AFN:70}, purchasePrices:{AFN:60}}); 
            var t = db.saveTransaction({type:'فروش', currency:'AFN', date:'1405/10/02', items:[{productId: p.data && p.data.id, quantity: 2, price: 70}], total: 140});
            var pr = null; try { pr = await window.JouyaSync.pushNow(); } catch (e) { pr = 'ERR ' + e.message; }
            return [!!(p && p.success !== false), !!(t && t.success !== false), String(JSON.stringify(pr)).slice(0, 200)]; }""")
        print(label, 'save+push', r, 'server tables:', sorted(set(srv.ups)))
    except Exception as e: print(label, 'save+push EXC', str(e)[:300])
    # کلیکِ واقعی روی «ذخایر» و تبِ میترها
    try:
        await pg.evaluate("() => showSection('products-list')"); await pg.wait_for_timeout(800)
        await pg.evaluate("() => { var b = document.querySelector('[data-pstab=meters]'); b && b.click(); }"); await pg.wait_for_timeout(500)
        print(label, 'tabs', await pg.evaluate("() => [document.querySelector('.section.active') && document.querySelector('.section.active').id, (document.querySelector('[data-pstab].active')||{}).getAttribute ? document.querySelector('[data-pstab].active').getAttribute('data-pstab') : null]"), 'errs', perr[-3:])
    except Exception as e: print(label, 'tabs EXC', str(e)[:200])
    await pg.screenshot(path=f'/tmp/diag_{label}.png')
    await ctx.close()
async def main():
    async with async_playwright() as p:
        import os
        b = await p.chromium.launch(args=['--no-sandbox'], **({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
        for i in range(2):
            await run(b, 390, f'M{i}'); await run(b, 1366, f'D{i}')
        await b.close()
asyncio.run(main())
