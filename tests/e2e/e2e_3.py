import asyncio, json
from playwright.async_api import async_playwright
from seed import SEED
BASE = 'http://127.0.0.1:8765/apex/'
FAKE = "window.Capacitor = { isNativePlatform: function(){return true}, getPlatform: function(){return 'android'}, platform:'android', Plugins: {} };"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(service_workers='block'); await ctx.add_init_script(SEED); page = await ctx.new_page()
        await page.goto(BASE + 'manifest.webmanifest')
        await page.evaluate("() => { localStorage.clear(); localStorage.setItem('apexps:products','[1]'); localStorage.setItem('apexps:dbLockHash','h'); }")
        await page.goto(BASE + 'index.html?apex_module=store')
        await page.wait_for_function('typeof window.showSection === "function" && showSection.__apexGuard', timeout=30000)
        # «پاک‌کردنِ همه‌چیز» در استور (مثلِ خروجِ کامل) → دادهٔ پمپ و پلتفرم سالم
        r = await page.evaluate('''() => { localStorage.clear();
            var all = []; var n = Object.getOwnPropertyDescriptor(Storage.prototype,'length'); 
            return { pumpProducts: window.__APEX.rawGet('apexps:products'), pumpLock: window.__APEX.rawGet('apexps:dbLockHash'),
                     active: window.__APEX.rawGet('__apex:active_module'), storeLen: localStorage.length }; }''')
        print('1 store clear():', r)
        # لینکِ «#» در همین صفحه می‌ماند
        await page.evaluate("() => { var a=document.createElement('a'); a.href='#'; a.id='tst-a'; a.textContent='x'; document.body.appendChild(a); a.click(); }")
        await page.wait_for_timeout(300)
        print('2 hash link stays:', page.url)
        # تغییرِ کسب‌وکار از داخلِ ماژول
        await page.evaluate("() => window.__APEX.switchBusiness()")
        await page.wait_for_selector('.apex-shell', timeout=15000)
        print('3 switchBusiness -> shell, module key:', await page.evaluate("() => window.__APEX.rawGet('__apex:active_module')"))
        await ctx.close()
        # بروزرسانیِ نصبی از مخزنِ اپیکس، فقط فایل‌های همان هویت
        ctx = await b.new_context(service_workers='block'); await ctx.add_init_script(SEED); await ctx.add_init_script(FAKE); page = await ctx.new_page()
        urls = []
        async def gh(route):
            urls.append(route.request.url)
            rel = {'tag_name':'v2.0.1','assets':[{'name':'APEX-2.0.1.apk','browser_download_url':'u1'},{'name':'APEX-pump-2.0.1.apk','browser_download_url':'u2'},
                   {'name':'APEX_2.0.1_x64-setup.exe','browser_download_url':'u3'},{'name':'APEX-pump_2.0.1_x64-setup.exe','browser_download_url':'u4'}]}
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(rel))
        await ctx.route('https://api.github.com/**', gh)
        await page.goto(BASE + 'index.html?apex_module=pump')
        await page.wait_for_function('typeof window.showSection === "function"', timeout=30000)
        # FLAVOR در وب 'web' است؛ برای آزمون، هویتِ نصب را pump می‌گذاریم
        await page.evaluate("() => { APEX_CONFIG.FLAVOR = 'pump'; }")
        res = await page.evaluate("() => fetch('https://api.github.com/repos/Jouyajan002/apex-pump-station-manager/releases/latest').then(r => r.json())")
        print('4 releases:', urls, [a['name'] for a in res['assets']])
        await b.close()
asyncio.run(main())
