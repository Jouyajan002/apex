import asyncio
from playwright.async_api import async_playwright
from seed import SEED
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in ['store', 'pump']:
            ctx = await b.new_context(service_workers='block'); await ctx.add_init_script(SEED); page = await ctx.new_page(); errs=[]
            page.on('pageerror', lambda e: errs.append(str(e)[:120]))
            await page.goto('http://127.0.0.1:8765/enc/index.html?apex_module=' + m)
            await page.wait_for_function('typeof window.showSection === "function" && window.showSection.__apexGuard', timeout=40000)
            await page.wait_for_timeout(2500)
            r = await page.evaluate("() => ({ dec: typeof window.__jouyaDec, mod: APEX_BRIDGE.module, sections: document.querySelectorAll('.section').length, active: (document.querySelector('.section.active')||{}).id, auth: !!document.querySelector('.auth-tab') })")
            await page.screenshot(path='/tmp/apx/enc_%s.png' % m)
            print(m, r, 'errors:', errs[:3]); await ctx.close()
        await b.close()
asyncio.run(main())
