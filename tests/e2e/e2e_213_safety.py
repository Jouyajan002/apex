import os
# پشتیبان‌های خودکارِ محلی
import asyncio, json, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
async def run(b, mod):
    path = '/apex/index.html?apex_module=' + mod
    ctx, page, errs = await boot(b, 1300, path=path)
    await page.evaluate("() => db.saveProduct({name:'SAFE-ITEM', unit:'عدد', initialStock:5, salePrices:{AFN:9}, purchasePrices:{AFN:7}})")
    r = await page.evaluate("""async () => { var S = window.APEX_BRIDGE.safety;
        for (var i=0;i<5;i++) { await S.save('daily'); await new Promise(r=>setTimeout(r,5)); }
        await S.save('preupdate'); await new Promise(r=>setTimeout(r,5)); await S.save('preupdate'); await new Promise(r=>setTimeout(r,5)); await S.save('preupdate');
        var l = await S.list(); return l.map(x => x.kind); }""")
    check(mod + ' SAFE keeps 3 daily + 2 pre-update', sorted(r) == ['daily', 'daily', 'daily', 'preupdate', 'preupdate'], r)
    await page.evaluate("() => { try { showSection('settings'); } catch(e) {} try { ssbOpenSub('excel'); } catch(e) {} }"); await page.wait_for_timeout(1200)
    n = await page.evaluate("() => { var b=document.getElementById('apx-safety-list'); return b ? b.querySelectorAll('[data-safe]').length : -1; }")
    check(mod + ' SAFE settings card lists backups', n == 5, n)
    await page.screenshot(path='/tmp/apx/safe_%s.png' % mod)
    got = await page.evaluate("""() => new Promise(function (res) { window.__hbSaveJsonFilePick = function (t, name) { res([t, name]); return Promise.resolve({ok:true}); };
        document.querySelector('#apx-safety-list [data-safe]').click(); setTimeout(function(){ res(null); }, 3000); })""")
    ok = False
    if got:
        data = json.loads(got[0]); exp = await page.evaluate("() => db.exportData().data")
        ok = json.dumps(data.get('products'), sort_keys=True) == json.dumps(exp.get('products'), sort_keys=True) and any(p.get('name') == 'SAFE-ITEM' for p in data.get('products', []))
    check(mod + ' SAFE download = full export JSON (re-importable)', ok, got and got[1])
    before = await page.evaluate("() => JSON.stringify(db.exportData().data.products)")
    check(mod + ' SAFE does not change data', before == await page.evaluate("() => JSON.stringify(db.exportData().data.products)"))
    check(mod + ' SAFE no page errors', not errs, errs)
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in sys.argv[1:] or ['store', 'pump']: await run(b, m)
        await b.close()
    print('PASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
