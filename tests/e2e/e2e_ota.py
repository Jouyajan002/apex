import asyncio, json
from playwright.async_api import async_playwright
from seed import SEED
NAT = 'http://127.0.0.1:8765/nat/'
FAKE = "window.Capacitor = { isNativePlatform: function(){return true}, getPlatform: function(){return 'android'}, platform:'android', Plugins: {} };"
async def boot(page):
    await page.wait_for_function('typeof window.showSection === "function"', timeout=40000)
async def info(page):
    return await page.evaluate('''() => ({ cur: window.__APEX.current, marker: window.__otaMarker || null,
        meta: !!document.querySelector('meta[name="apex-ota-marker"]'), trial: window.__APEX.rawGet('__apex:ota_trial'),
        bad: window.__APEX.rawGet('__apex:ota_bad') })''')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(service_workers='block'); await ctx.add_init_script(SEED); await ctx.add_init_script(FAKE)
        page = await ctx.new_page(); errs = []
        page.on('pageerror', lambda e: errs.append(str(e)[:140]))
        await page.goto(NAT + 'index.html?apex_module=store'); await boot(page)
        print('1 first launch:', await info(page))
        await page.wait_for_selector('.apx-toast button', timeout=40000)
        print('  toast:', await page.text_content('.apx-toast'))
        await page.evaluate("() => document.querySelector('.apx-toast button').click()")
        await page.wait_for_timeout(1500); await boot(page); await page.wait_for_timeout(500)
        print('2 after reload (bundle):', await info(page))
        await page.wait_for_timeout(7000)
        print('3 after 7s (confirmed):', await info(page))
        # بازگشتِ خودکار: دو بار پشتِ‌هم بالا نیامدن
        await page.evaluate("() => window.__APEX.rawSet('__apex:ota_trial', JSON.stringify({module:'store', code:20101, attempts:2}))")
        await page.reload(); await boot(page); await page.wait_for_timeout(500)
        print('4 rollback:', await info(page))
        # بستهٔ دست‌کاری‌شده رد می‌شود
        await page.evaluate("() => { window.__APEX.rawDel('__apex:ota_bad'); window.__APEX.rawDel('__apex:ota_lastcheck'); }")
        await page.route('**/nat/bundles/store-2.1.1.json', lambda route: asyncio.ensure_future(tamper(route)))
        res = await page.evaluate("() => window.__APEX.OTA.check(['store'], {force:true})")
        print('5 tampered:', res)
        await page.unroute('**/nat/bundles/store-2.1.1.json')
        res = await page.evaluate("() => window.__APEX.OTA.check(['store'], {force:true})")
        print('6 genuine again:', res)
        print('errors:', errs[:6])
        await b.close()
async def tamper(route):
    resp = await route.fetch(); body = (await resp.body()).replace(b'2.1.1', b'2.1.9', 1)
    await route.fulfill(response=resp, body=body)
asyncio.run(main())
