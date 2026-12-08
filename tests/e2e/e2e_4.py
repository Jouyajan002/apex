import asyncio, json
from playwright.async_api import async_playwright
from seed import SEED
U = 'https://osddigmzfrxiryzerlro.supabase.co'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(service_workers='block'); await ctx.add_init_script(SEED); page = await ctx.new_page(); seen=[]
        async def h(route):
            req = route.request; seen.append(req.url.replace(U,'') + ' ' + (req.post_data or ''))
            if req.url.endswith('apex_my_workspaces'): return await route.fulfill(status=200, content_type='application/json', body='[]')
            if req.url.endswith('apex_bootstrap_workspace'): return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok':True,'workspace_id':'pw-1','business_type':'pump','created':True}))
            return await route.fulfill(status=200, content_type='application/json', body='[]')
        await ctx.route(U + '/**', h)
        await page.goto('http://127.0.0.1:8765/apex/index.html?apex_module=pump')
        await page.wait_for_function('!!window.JouyaSync && !!window.JOUYA_SYNC_CONFIG', timeout=30000)
        cfg = await page.evaluate("() => [JOUYA_SYNC_CONFIG.url, JOUYA_SYNC_CONFIG.anonKey.slice(-8), APEX_BRIDGE.onUnified]")
        r = await page.evaluate("() => fetch(JOUYA_SYNC_CONFIG.url + '/rest/v1/rpc/bootstrap_workspace', {method:'POST', headers:{}, body: JSON.stringify({p_name:'پمپ استیشن من'})}).then(r=>r.json())")
        print('pump on unified:', cfg, '| bootstrap ->', r)
        print([s for s in seen if 'rpc/apex' in s])
        await b.close()
asyncio.run(main())
