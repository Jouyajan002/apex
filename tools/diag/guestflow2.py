import asyncio, sys, json, time
from playwright.async_api import async_playwright
BASE = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 390
NATIVE = len(sys.argv) > 3 and sys.argv[3] == 'native'
FAKE = "window.Capacitor = { isNativePlatform: function(){return true}, getPlatform: function(){return 'android'}, platform:'android', Plugins: {} };"
async def main():
    async with async_playwright() as p:
        import os
        b = await p.chromium.launch(args=['--no-sandbox'], **({'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}))
        mob = W < 600
        ctx = await b.new_context(service_workers='block', viewport={'width': W, 'height': 800}, is_mobile=mob, has_touch=mob)
        if NATIVE: await ctx.add_init_script(FAKE)
        await ctx.route('https://**.supabase.co/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
        await ctx.route('https://accounts.google.com/**', lambda r: r.abort())
        pg = await ctx.new_page(); errs = []; cons = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('console', lambda m: cons.append(m.type + ' ' + m.text[:200]) if m.type in ('error',) else None)
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(BASE); await pg.wait_for_timeout(3000)
        await pg.get_by_text('ساختِ حساب', exact=True).first.click(); await pg.wait_for_timeout(500)
        await pg.get_by_text('اپیکس پمپ استیشن').first.click(); await pg.wait_for_timeout(400)
        await pg.get_by_text('امتحان به').first.click()
        t0 = time.time()
        for i in range(60):
            await pg.wait_for_timeout(1000)
            try:
                st = await pg.evaluate("() => [typeof window.showSection, typeof window.psSwitchTab, typeof db, document.title]")
            except Exception as e: st = ['ERR', str(e)[:60]]
            if st[0] == 'function' and st[1] == 'function': break
        print('boot', round(time.time() - t0, 1), st)
        pg.on('framenavigated', lambda f: print('NAV', round(time.time()-t0,1), f.url[:80]) if f == pg.main_frame else None)
        for i in range(16):
            await pg.wait_for_timeout(500)
            try: print(round(time.time()-t0,1), await pg.evaluate("() => [document.title, document.documentElement.className, !!document.getElementById('auth-screen-overlay'), (function(){var o=document.getElementById('auth-screen-overlay'); return o ? getComputedStyle(o).display + '/' + getComputedStyle(o).opacity : ''})(), Object.keys(localStorage).filter(k => /guest|demo|auth|logged|module/.test(k)).map(k => k + '=' + String(localStorage.getItem(k)).slice(0,30)).join(' | ')]"))
            except Exception as e: print('ERR', str(e)[:80])
        await pg.screenshot(path=f'/tmp/apx/g_{W}_1.png')
        st = await pg.evaluate("""() => ({ ps: typeof window.psSwitchTab, guest: (window.JouyaDemo && JouyaDemo.isActive && JouyaDemo.isActive()), cur: JSON.stringify(window.__APEX && window.__APEX.current), title: document.title,
            overlay: !!document.getElementById('auth-screen-overlay'), html: document.documentElement.className })""")
        print('state', st)
        print('errs', errs[:6], 'console', cons[:6])
        await b.close()
asyncio.run(main())
