import asyncio, json, importlib.util, sys
from playwright.async_api import async_playwright
spec = importlib.util.spec_from_file_location('a', 'e2e_v21_a.py'); 
BASE = 'http://127.0.0.1:8765/apex/'
U = 'https://osddigmzfrxiryzerlro.supabase.co'
src = open('e2e_v21_a.py').read(); ns = {}
exec(src.split('async def main')[0], ns); mock = ns['mock']
HASH = """function(start, seen){ var str=String(start)+'|'+String(seen)+'|JOUYA::demo::v1::9f3a'; var h=5381,i=str.length; while(i){h=(h*33)^str.charCodeAt(--i);} return (h>>>0).toString(36); }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # ── پروفایل: نقش و کسب‌وکارها
        ctx = await b.new_context(service_workers='block', viewport={'width': 1200, 'height': 900}); seen = []
        await mock(ctx, seen, lic={'valid': True, 'business_type': 'store', 'shared': True},
                   ws=[{'workspace_id': 'ws-store', 'business_type': 'store', 'role': 'owner', 'name': 'فروشگاه نمونه'}, {'workspace_id': 'p', 'business_type': 'pump', 'role': 'owner', 'name': 'پمپ نمونه'}])
        page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)[:150]))
        await page.goto(BASE + 'index.html'); await page.wait_for_selector('.apex-type')
        await page.click('.apex-type[data-type="store"]')
        for k, v in [('r-name','احمد'),('r-biz','فروشگاه نمونه'),('r-email','a@x.com'),('r-pw','secret1'),('r-pw2','secret1'),('r-code','APEX-1')]:
            await page.fill('#' + k, v)
        await page.click('#apex-submit')
        await page.wait_for_function("() => window.APEX_BRIDGE && APEX_BRIDGE.module === 'store'", timeout=30000)
        await page.wait_for_timeout(8000)
        print('   seen:', [x[:90] for x in seen][:14])
        print('   sess0:', await page.evaluate("() => { try { return JSON.stringify(JouyaSync.session()).slice(0,200) } catch(e) { return String(e) } }"))
        await page.reload(); await page.wait_for_function("() => typeof ndToggleProfile === 'function' && ndToggleProfile.__apexProfile", timeout=30000)
        await page.wait_for_timeout(2500)
        await page.evaluate("() => { var dg=document.getElementById('devguard-lock'); if (dg) dg.remove(); document.querySelectorAll('[id*=devguard],[class*=devguard]').forEach(e=>e.remove()); }")
        await page.evaluate("() => ndToggleProfile({stopPropagation(){}})")
        await page.wait_for_timeout(600)
        info = await page.evaluate("() => ({ pp: !!document.getElementById('apx-pp'), biz: [...document.querySelectorAll('#apx-pp-biz [data-biz]')].map(b => b.dataset.biz + (b.classList.contains('cur')?'*':'')), text: (document.getElementById('apx-pp')||{}).innerText })")
        print('B1 profile:', info['pp'], info['biz']); print('   ', (info['text'] or '').replace('\n',' | ')[:220])
        await page.screenshot(path='/tmp/apx/v21_profile.png')
        await page.evaluate("() => document.querySelector('#apx-pp [data-a=role]').click()")
        await page.wait_for_timeout(300)
        print('B2 roles dialog:', await page.evaluate("() => !!document.querySelector('.apx-dlg input[name=apx-role]')"))
        # نقشِ صندوق‌دار با رمزِ مدیر (رمزِ قفل)
        await page.evaluate("() => { localStorage.setItem('dbLockHash', _hashLockPass('1234')); document.querySelector('input[name=apx-role][value=cashier]').checked = true; document.getElementById('apx-role-save').click(); }")
        await page.wait_for_timeout(200)
        await page.evaluate("() => { document.getElementById('apx-pw').value='1234'; document.getElementById('apx-pw-ok').click(); }")
        await page.wait_for_timeout(1200)
        print('B3 role now:', await page.evaluate("() => [APEX_BRIDGE.role(), (document.getElementById('apx-role-chip')||{}).textContent]"))
        # تعویضِ کسب‌وکار → پمپ (بدونِ نشست → رمز → ورود در ماژولِ پمپ)
        print('   cache:', await page.evaluate("() => window.__APEX.rawGet('__apex:acct_ws')"), '| sess:', await page.evaluate("() => !!(window.JouyaSync && JouyaSync.session && JouyaSync.session() && JouyaSync.session().access_token)"))
        await page.evaluate("() => APEX_PROFILE.switchTo('pump')")
        await page.wait_for_selector('#apx-sw-pw'); await page.evaluate("() => { var e=document.getElementById('apx-sw-em'); if (e) e.value='a@x.com'; }"); await page.fill('#apx-sw-pw', 'secret1'); await page.evaluate("() => document.getElementById('apx-sw-ok').click()")
        await page.wait_for_timeout(1500)
        print('   after ok:', await page.evaluate("() => ({ err: (document.getElementById('apx-sw-err')||{}).textContent, mod: window.__APEX.rawGet('__apex:active_module'), url: location.href })"))
        await page.wait_for_function("() => window.APEX_BRIDGE && APEX_BRIDGE.module === 'pump'", timeout=30000)
        await page.wait_for_timeout(8000)
        print('B4 switched:', await page.evaluate("() => ({ mod: APEX_BRIDGE.module, acct: (JSON.parse(localStorage.getItem('jouya_user_account')||'null')||{}).email, ss: sessionStorage.length, role: APEX_BRIDGE.role() })"))
        print('   errors:', errs[:3]); await ctx.close()

        # ── مهمان: شروع ← پایانِ مهلت ← اطلاعات می‌ماند، عملیه بسته، دانلودِ JSON
        ctx = await b.new_context(service_workers='block', viewport={'width': 1200, 'height': 900}, accept_downloads=True); page = await ctx.new_page()
        await page.goto(BASE + 'index.html'); await page.wait_for_selector('.apex-type')
        await page.click('.apex-type[data-type="store"]'); await page.click('#apex-guest')
        await page.wait_for_function("() => window.JouyaDemo && JouyaDemo.isActive()", timeout=30000)
        await page.wait_for_timeout(3000)
        await page.evaluate("() => { var p = JSON.parse(localStorage.getItem('products')||'[]'); p.push({id: 999001, name: 'جنسِ مهمان', price: 10}); localStorage.setItem('products', JSON.stringify(p)); }")
        await page.evaluate("(H) => { var hf = eval('(' + H + ')'); var st = Date.now() - 8*86400000, seen = Date.now() - 86400000; localStorage.setItem('__jouya_demo_state', JSON.stringify({start: st, seen: seen, sig: hf(st, seen)})); }", HASH)
        await page.reload(); await page.wait_for_selector('#apx-guest-bar', timeout=30000)
        await page.wait_for_timeout(1500)
        before = await page.evaluate("() => JSON.parse(localStorage.getItem('products')||'[]').some(p => p.id === 999001)")
        await page.mouse.click(600, 500); await page.wait_for_timeout(400)
        msg = await page.evaluate("() => (document.querySelector('.apx-ov[data-guest] p')||{}).textContent")
        await page.screenshot(path='/tmp/apx/v21_guest_expired.png')
        await page.evaluate("() => document.querySelector('.apx-ov[data-guest] [data-g=x]').click()")
        async with page.expect_download(timeout=15000) as dl:
            await page.evaluate("() => document.querySelector('#apx-guest-bar [data-g=json]').click()")
        d = await dl.value; path = await d.path(); data = json.load(open(path, encoding='utf-8'))
        print('G1 data kept:', before, '| blocked msg:', msg)
        print('G2 json:', d.suggested_filename, '| has guest product:', any(x.get('id') == 999001 for x in data.get('products', [])))
        # «ساختِ حساب» از نوارِ مهمان → صفحهٔ APEX با همان کسب‌وکار
        await page.evaluate("() => document.querySelector('#apx-guest-bar [data-g=act]').click()")
        await page.wait_for_selector('.apex-shell', timeout=15000)
        print('G3 activate →', await page.evaluate("() => ({ tab: document.querySelector('.apex-tabs button.on').dataset.tab, type: (document.querySelector('.apex-type.sel')||{}).dataset.type, info: (document.querySelector('.apex-info')||{}).textContent })"))
        # ساختِ حساب پس از مهمانی → اطلاعاتِ مهمان در حسابِ تازه می‌ماند
        seen2 = []; await mock(ctx, seen2, lic={'valid': True, 'business_type': 'store', 'shared': True})
        for k, v in [('r-name','احمد'),('r-biz','فروشگاه'),('r-email','g@x.com'),('r-pw','secret1'),('r-pw2','secret1'),('r-code','APEX-2')]:
            await page.fill('#' + k, v)
        await page.click('#apex-submit')
        await page.wait_for_function("() => window.APEX_BRIDGE && APEX_BRIDGE.module === 'store'", timeout=30000)
        await page.wait_for_timeout(9000)
        print('G4 after register:', await page.evaluate("""() => ({ acct: (JSON.parse(localStorage.getItem('jouya_user_account')||'null')||{}).email,
            guestProduct: JSON.parse(localStorage.getItem('products')||'[]').some(p => p.id === 999001), demo: JouyaDemo.isActive(),
            bar: !!document.getElementById('apx-guest-bar'), blocked: APEX_GUEST.isExpiredMode() })"""))
        await ctx.close()
        # ورود به حسابِ «موجود» با اطلاعاتِ مهمان → اول JSON، سپس کنار گذاشتن (قاطی نمی‌شود)
        ctx = await b.new_context(service_workers='block', accept_downloads=True); page = await ctx.new_page(); seen3 = []
        await mock(ctx, seen3, ws=[{'workspace_id': 's', 'business_type': 'store', 'role': 'owner'}])
        await page.goto(BASE + 'index.html'); await page.wait_for_selector('.apex-type')
        await page.click('.apex-type[data-type="store"]'); await page.click('#apex-guest')
        await page.wait_for_function("() => window.JouyaDemo && JouyaDemo.isActive()", timeout=30000); await page.wait_for_timeout(2500)
        await page.evaluate("() => { localStorage.setItem('products', JSON.stringify([{id: 777, name: 'مهمان'}])); }")
        await page.evaluate("() => window.__APEX.openAuth({tab:'login', module:'store'})")
        await page.wait_for_selector('#l-email', timeout=15000)
        await page.fill('#l-email', 'a@x.com'); await page.fill('#l-pw', 'secret1'); await page.click('#apex-submit')
        await page.wait_for_selector('.apx-dlg [data-k=go]', timeout=30000)
        async with page.expect_download(timeout=15000) as dl:
            await page.evaluate("() => document.querySelector('.apx-dlg [data-k=go]').click()")
        d = await dl.value
        await page.wait_for_timeout(6000)
        print('G5 login with guest data: file', d.suggested_filename, '|', await page.evaluate("""() => ({ guestLeft: JSON.parse(localStorage.getItem('products')||'[]').some(p => p.id === 777), demo: JouyaDemo.isActive(),
            acct: (JSON.parse(localStorage.getItem('jouya_user_account')||'null')||{}).email })"""))
        await ctx.close(); await b.close()
asyncio.run(main())
