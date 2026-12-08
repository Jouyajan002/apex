import asyncio, json
from playwright.async_api import async_playwright
from seed import SEED
BASE = 'http://127.0.0.1:8765/apex/'
U = 'https://osddigmzfrxiryzerlro.supabase.co'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # ── A) کاربرِ فعلیِ پمپ → خودکار پمپ ──
        ctx = await b.new_context(service_workers='block'); await ctx.add_init_script(SEED); page = await ctx.new_page()
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)[:150]))
        await page.goto(BASE + 'index.html')
        await page.evaluate("() => { localStorage.clear(); localStorage.setItem('apexps:products','[]'); localStorage.setItem('apexps:dbLockHash','x'); }")
        await page.goto(BASE + 'index.html')
        await page.wait_for_function('typeof window.showSection === "function"', timeout=30000)
        await page.wait_for_timeout(4000)
        r = await page.evaluate('''() => { var ks=[]; for (var i=0;i<localStorage.length;i++) ks.push(localStorage.key(i));
            return { mod: APEX_BRIDGE.module, ns: !!window.__APEX_NS, cfg: JOUYA_SYNC_CONFIG.url, onUnified: APEX_BRIDGE.onUnified,
                     keysSeen: ks.slice(0,40), pumpLoaded: !!window.__apexPumpStationLoaded, shellShown: !!document.querySelector('.apex-shell') }; }''')
        print('A pump auto:', json.dumps(r, ensure_ascii=False))
        # ── B) نقشِ صندوق‌دار ──
        await page.evaluate("() => Storage.prototype.setItem.call(localStorage, 'x','y')")  # noop through ns
        await page.evaluate("() => { window.__APEX.rawSet('__apex:role', JSON.stringify({role:'cashier'})); }")
        await page.reload(); await page.wait_for_function('typeof window.showSection === "function" && window.showSection.__apexGuard', timeout=30000)
        await page.wait_for_timeout(3000)
        r = await page.evaluate('''() => { var before = (document.querySelector('.section.active')||{}).id;
            showSection('purchase-form'); var after = (document.querySelector('.section.active')||{}).id;
            showSection('sales-form'); var after2 = (document.querySelector('.section.active')||{}).id;
            var dt = typeof deleteTransaction === 'function' ? deleteTransaction.__apexGuard : 'nofn';
            return { role: APEX_BRIDGE.role(), before: before, afterPurchase: after, afterSales: after2, toast: (document.querySelector('.apx-toast')||{}).textContent,
                     badge: (document.getElementById('apx-role-badge')||{}).textContent, delGuard: dt,
                     dimmed: document.querySelectorAll('.apx-denied').length }; }''')
        print('B cashier:', json.dumps(r, ensure_ascii=False))
        # ── C) تغییرِ نقش با رمزِ مدیر (رمزِ قفلِ پمپ) ──
        await page.evaluate("() => { localStorage.setItem('dbLockHash', _hashLockPass('1234')); }")
        await page.evaluate("() => APEX_PROFILE.openRoles()")
        await page.evaluate("() => { document.querySelector('input[name=\"apx-role\"][value=\"owner\"]').checked = true; }")
        await page.evaluate("() => document.getElementById('apx-role-save').click()")
        await page.evaluate("() => { document.getElementById('apx-pw').value='9999'; document.getElementById('apx-pw-ok').click(); }")
        e1 = await page.text_content('#apx-pw-err')
        await page.evaluate("() => { document.getElementById('apx-pw').value='1234'; document.getElementById('apx-pw-ok').click(); }")
        await page.wait_for_timeout(500)
        r = await page.evaluate("() => ({ role: APEX_BRIDGE.role(), raw: window.__APEX.rawGet('__apex:role'), badge: !!document.getElementById('apx-role-badge') })")
        print('C role change: wrongpw=', e1, json.dumps(r, ensure_ascii=False))
        print('A-C errors:', errs[:8])
        await ctx.close()

        # ── D) استور + سرورِ ساختگی: bootstrap/check_license/announcements ──
        ctx = await b.new_context(service_workers='block'); await ctx.add_init_script(SEED); page = await ctx.new_page()
        seen = []
        async def handler(route):
            req = route.request; url = req.url; seen.append(req.method + ' ' + url.replace(U, ''))
            if url.endswith('/rpc/apex_my_workspaces'):
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps([{'workspace_id':'p-ws','business_type':'pump','role':'owner'}]))
            if url.endswith('/rpc/apex_bootstrap_workspace'):
                body = json.loads(req.post_data or '{}')
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok':True,'workspace_id':'s-ws-'+body.get('p_type',''),'business_type':body.get('p_type'),'created':True}))
            if url.endswith('/rpc/apex_check_license'):
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'valid':False,'error':'wrong_type','business_type':'pump'}))
            if '/rest/v1/announcements' in url:
                return await route.fulfill(status=200, content_type='application/json', body='[]')
            return await route.fulfill(status=200, content_type='application/json', body='{}')
        await ctx.route(U + '/**', handler)
        await page.goto(BASE + 'index.html?apex_module=store')
        await page.wait_for_function('typeof window.showSection === "function"', timeout=30000)
        await page.wait_for_timeout(2500)
        p1 = page.evaluate("() => fetch('%s/rest/v1/rpc/bootstrap_workspace', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({p_name:'x'})}).then(r => r.text().then(t => r.status + ' ' + t))" % U)
        t1 = asyncio.ensure_future(p1)
        await page.wait_for_selector('.apx-dlg [data-new]', timeout=10000)
        dlg = await page.text_content('.apx-dlg h3')
        await page.evaluate("() => document.querySelector('.apx-dlg [data-new]').click()")
        res = await t1
        cl = await page.evaluate("() => fetch('%s/rest/v1/rpc/check_license', {method:'POST', headers:{}, body: JSON.stringify({p_code:'AB'})}).then(r => r.json())" % U)
        await page.wait_for_timeout(300)
        toast = await page.evaluate("() => (document.querySelector('.apx-toast')||{}).textContent")
        await page.evaluate("() => fetch('%s/rest/v1/announcements?select=*&order=created_at.desc&limit=1').then(r=>r.text())" % U)
        raw = await page.evaluate("() => ({ws: window.__APEX.rawGet('__apex:ws:store'), cr: window.__APEX.rawGet('__apex:cloud_role:store')})")
        print('D dialog:', dlg, '| bootstrap ->', res, '| check_license ->', cl, '| toast:', toast, '| raw:', raw)
        print('D requests:', [s for s in seen if 'rpc' in s or 'announce' in s])
        await b.close()
asyncio.run(main())
