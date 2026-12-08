import asyncio, json
from playwright.async_api import async_playwright
from seed import SEED
NAT = 'http://127.0.0.1:8765/nat/'
FAKE = "window.Capacitor = { isNativePlatform: function(){return true}, getPlatform: function(){return 'android'}, platform:'android', Plugins: {} };"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(service_workers='block'); await ctx.add_init_script(SEED); await ctx.add_init_script(FAKE); page = await ctx.new_page()
        await page.goto(NAT + 'index.html?apex_module=store')
        await page.wait_for_function('!!(window.__APEX && window.__APEX.OTA)', timeout=30000)
        print('install:', await page.evaluate("() => window.__APEX.OTA.check(['store'], {force:true})"))
        print('stored:', await page.evaluate("() => window.__APEX.OTA.get('store').then(r => r && r.version)"))
        rv = open('/tmp/apx/rvb/manifest.json').read()
        await page.route('**/nat/bundles/manifest.json*', lambda route: asyncio.ensure_future(route.fulfill(status=200, content_type='application/json', body=rv)))
        print('after revoke check:', await page.evaluate("() => window.__APEX.OTA.check(['store'], {force:true})"))
        print('stored:', await page.evaluate("() => window.__APEX.OTA.get('store').then(r => r ? r.version : null)"), '| bad:', await page.evaluate("() => window.__APEX.rawGet('__apex:ota_bad')"))
        await b.close()
asyncio.run(main())
