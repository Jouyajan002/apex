# (APEX 2.1.8) «ثبت شده توسط»: نامِ مالک از همین فروشگاه، نه از حسابِ دیگری که قبلاً روی دستگاه وارد شده بود
import os, asyncio, sys
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
async def run(b, mod):
    T = mod[0].upper() + '-OWNER '
    ctx, page, errs = await boot(b, 1366, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("() => { var o=document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")
    r = await page.evaluate("""() => {
        localStorage.setItem('jouya_user_account', JSON.stringify({email:'other@shop.com', fullName:'زمان الدین حقجو'}));
        localStorage.setItem('jouya_sync_session', JSON.stringify({email:'adalatcomputer@gmail.com', workspaceId:'ws-x'}));
        var s = JSON.parse(localStorage.getItem('settings')||'{}'); s.storeOwner = 'محمد داود محمدی'; localStorage.setItem('settings', JSON.stringify(s));
        var p = db.savePerson({name:'مشتری آزمون', category:'مشتری', currency:'AFN'}).data;
        var q = db.savePerson({name:'قدیمی', category:'مشتری', currency:'AFN', createdBy:{name:'زمان الدین حقجو', role:'owner', userId:null, at:'2026-12-10T10:00:00Z'}}).data;
        return [db.getPersons().find(x=>x.id==p.id).createdBy, p.id, q.id];
    }""")
    check(T + 'new record stamped with this store owner', r[0]['name'] == 'محمد داود محمدی' and r[0]['role'] == 'owner', r[0])
    shown = []
    for pid in (r[1], r[2]):
        await page.evaluate("(id) => { if (typeof showPersonDetail==='function') showPersonDetail(id); else _renderPersonDetail(id); }", pid); await page.wait_for_timeout(500)
        shown.append(await page.evaluate("() => (document.getElementById('psd-user')||{}).textContent || ''"))
    check(T + 'detail footer shows this store owner (new + old records)', all('محمد داود محمدی' in x and 'حقجو' not in x for x in shown), shown)
    m = await page.evaluate("""() => { localStorage.setItem('jouya_user_account', JSON.stringify({email:'adalatcomputer@gmail.com', fullName:'محمد داود'}));
        var p = db.savePerson({name:'مشتری ۲', category:'مشتری', currency:'AFN'}).data; return db.getPersons().find(x=>x.id==p.id).createdBy.name; }""")
    check(T + 'matching account full name still used', m == 'محمد داود', m)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in ['store', 'pump']:
            try: await run(b, m)
            except Exception as e: check(m + ' crashed', False, repr(e)[:400])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
