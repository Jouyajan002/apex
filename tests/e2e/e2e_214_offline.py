import os
_HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys
src = open(os.path.join(_HERE, 'e2e_214_role.py')).read().split("async def role(")[0]
exec(src)
async def off(b, mod):
    T = mod[0].upper() + '-OFF '
    ctx, page, errs = await boot(b, 1300, path=PATHS[mod])
    await page.evaluate("() => { window.__rpc = []; window.APEX_BRIDGE.rpc = function(fn){ window.__rpc.push(fn); return Promise.resolve({ok:true}); }; showPersonForm(); }")
    await page.wait_for_timeout(400)
    await page.fill('#person-name', 'کارمند آفلاین'); await page.select_option('#person-category', 'کارمند'); await page.wait_for_timeout(300)
    await page.click('#apx-role-link'); await page.wait_for_timeout(200)
    note = await page.evaluate("() => !document.getElementById('apr-offline').classList.contains('apr-hide')")
    await page.fill('#apr-role-name', 'x'); await page.fill('#apr-username', 'off1'); await page.fill('#apr-password', '12345678'); await page.click('#apr-apply'); await page.wait_for_timeout(200)
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(600)
    r = await page.evaluate("() => [window.__rpc.length, db.getPersons().filter(p=>p.name==='کارمند آفلاین').length, document.body.innerText.indexOf('حسابِ آنلاینِ APEX') >= 0]")
    check(T + 'offline: note shown; save with role explains, not saved', note and r == [0, 0, True], [note, r])
    await ctx.close()
    ctx, page, errs = await boot(b, 1300, path=PATHS[mod])
    await page.evaluate("() => { window.__rpc = []; window.APEX_BRIDGE.rpc = function(fn){ window.__rpc.push(fn); return Promise.resolve({ok:true}); }; showPersonForm(); }")
    await page.wait_for_timeout(400)
    await page.fill('#person-name', 'کارمند ساده'); await page.select_option('#person-category', 'کارمند'); await page.wait_for_timeout(300)
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(600)
    r = await page.evaluate("() => [window.__rpc.length, db.getPersons().filter(p=>p.name==='کارمند ساده').length]")
    check(T + 'employee without role saves normally (offline)', r == [0, 1], r)
    check(T + 'no page errors', not errs, errs)
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in ['store', 'pump']: await off(b, m)
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
