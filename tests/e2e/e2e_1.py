import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8765/apex/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(service_workers='block')
        page = await ctx.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)[:200]))
        page.on('console', lambda m: errs.append('CONSOLE ' + m.type + ' ' + m.text[:160]) if m.type == 'error' else None)
        await page.goto(BASE)
        await page.wait_for_selector('.apex-card', timeout=15000)
        cards = await page.eval_on_selector_all('.apex-card h3', 'els => els.map(e => e.textContent)')
        print('1 shell cards:', cards)
        await page.click('.apex-card[data-m="store"]')
        await page.click('#apex-act [data-i="register"]')
        await page.wait_for_function('typeof window.showSection === "function"', timeout=30000)
        await page.wait_for_timeout(5000)
        r = await page.evaluate('''() => ({
            url: location.href, base: document.baseURI,
            cfg: window.JOUYA_SYNC_CONFIG && window.JOUYA_SYNC_CONFIG.url,
            guard: !!(window.showSection && window.showSection.__apexGuard),
            regTab: (document.querySelector('.auth-tab.active')||{}).dataset ? document.querySelector('.auth-tab.active') && document.querySelector('.auth-tab.active').dataset.tab : null,
            rolesItem: !!document.getElementById('apx-ssb-roles'),
            mod: window.APEX_BRIDGE && window.APEX_BRIDGE.module,
            lsLen: localStorage.length,
            raw: Object.keys(localStorage),
            loaderGone: !document.querySelector('#app-loader') || getComputedStyle(document.querySelector('#app-loader')).display
        })''')
        print('2 store:', json.dumps(r, ensure_ascii=False))
        await page.screenshot(path='/tmp/apx/s_store.png')
        # isolation: put a pump key + check store doesn't see it
        r2 = await page.evaluate('''() => { localStorage.setItem('zz_store_key','1');
            Storage.prototype.setItem.call(localStorage,'apexps:secret','x'); // goes through store's setItem → raw
            var ks=[]; for (var i=0;i<localStorage.length;i++) ks.push(localStorage.key(i));
            return {sees_apexps: ks.some(k=>k.indexOf('apexps:')===0), sees_apex: ks.some(k=>k.indexOf('__apex:')===0), n: ks.length, total: Object.keys(localStorage).length}; }''')
        print('3 isolation:', r2)
        print('ERRORS:', len(errs)); [print('  ', e) for e in errs[:25]]
        await b.close()
asyncio.run(main())
