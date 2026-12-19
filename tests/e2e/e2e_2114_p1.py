# (APEX 2.1.14) فاز ۱: جستجوی یادداشت در فهرست‌ها، حالتِ فقط‌خواندنی (مهمان/لیسنس)، تب‌های امور مالی، صفحهٔ قفلِ سبک
import os, asyncio, sys
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
SEED = """() => {
  while (db.getCashboxes().length < 1) db.saveCashbox({name:'صندوق اصلی', currency:'AFN', balance:0});
  var cb = db.getCashboxes()[0];
  var p = (db.savePerson({name:'اجمل برقی', type:'مشتری'}).data) || db.getPersons()[0];
  db.saveTransaction({type:'فروش', customerId:p.id, personId:p.id, customerName:'اجمل برقی', billNumber:'BL-771', date:'1405/09/20', currency:'AFN', totalAmount:900, amount:900, cashAfn:900, cashboxId:cb.id, items:[], notes:'تحویل در دفتر کابل'});
  db.saveTransaction({type:'فروش', customerId:p.id, personId:p.id, customerName:'اجمل برقی', billNumber:'BL-772', date:'1405/09/21', currency:'AFN', totalAmount:500, amount:500, cashAfn:500, cashboxId:cb.id, items:[]});
  db.saveTransaction({type:'دریافت', personId:p.id, personName:'اجمل برقی', amount:300, currency:'AFN', date:'1405/09/22', cashboxId:cb.id, description:'قسط زمستانی'});
  return {cb: cb.id, pe: p.id};
}"""
VIS = "(s) => [].filter.call(document.querySelectorAll('#' + s + ' tbody > tr'), r => r.querySelector('.apx-li') && r.getClientRects().length).length"
async def search(page, sec, inp, q):
    await page.evaluate("(a) => showSection(a)", sec); await page.wait_for_timeout(700)
    await page.fill('#' + inp, q); await page.wait_for_timeout(250)
    return await page.evaluate(VIS, sec)
async def run(b, mod, W, dark):
    T = mod[0].upper() + str(W) + ('d' if dark else '') + '-P1 '
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("(d) => { var o=document.getElementById('auth-screen-overlay'); if (o) o.remove(); if (d) document.body.classList.add('dark-mode'); }", dark)
    ids = await page.evaluate(SEED)
    # ۱) جستجوی یادداشت / اطلاعاتِ بیشتر
    n = await search(page, 'sales-list', 'global-search-sales-list', 'دفتر کابل')
    check(T + 'sales list finds bill by note', n == 1, n)
    n = await search(page, 'sales-list', 'global-search-sales-list', 'BL-772')
    check(T + 'sales list still finds by bill number', n == 1, n)
    n = await search(page, 'sales-list', 'global-search-sales-list', 'چیزی-نیست')
    check(T + 'no false hits', n == 0, n)
    n = await search(page, 'receipts-list', 'global-search-receipts-list', 'زمستانی')
    check(T + 'receipt list finds by description', n >= 1, n)
    n = await search(page, 'transactions-list', 'global-search-transactions', 'دفتر کابل')
    check(T + 'all-transactions list finds by note', n >= 1, n)
    await page.fill('#global-search-transactions', '')
    # ۲) تب‌های امور مالی: یک ردیف، آیکن بالای نام
    await page.evaluate("() => showSection('financial')"); await page.wait_for_timeout(700)
    ft = await page.evaluate("""() => [].filter.call(document.querySelectorAll('#apx-fh .apx-fh-tabs button'), b => b.getClientRects().length).map(b => { var r = b.getBoundingClientRect(), i = b.querySelector('i').getBoundingClientRect(); return [(b.getAttribute('data-k') || b.getAttribute('data-tab')), Math.round(r.top), Math.round(r.left), i.bottom <= r.top + r.height / 2 + 4, b.scrollWidth <= b.clientWidth + 1]; })""")
    tops = set(x[1] for x in ft)
    order = [x[0] for x in sorted(ft, key=lambda x: -x[2])]
    check(T + 'finance: 4 tabs in one row, icon above label, no overflow', len(ft) == 4 and len(tops) == 1 and all(x[3] and x[4] for x in ft), ft)
    check(T + 'finance tab order (RTL): vaults, staff, partners, expenses', order == ['cashbox', 'employee-management', 'partners', 'expenses'], order)
    # ۳) حالتِ فقط‌خواندنی — مهمانِ تمام‌شده
    await page.evaluate("() => { localStorage.removeItem('jouya_user_account'); window.APEX_GUEST.onExpired(); }"); await page.wait_for_timeout(700)
    st = await page.evaluate("() => [window.APEX_RO.reasons(), !!document.getElementById('apx-guest-bar'), !!document.getElementById('apx-ro-dlg'), document.body.getBoundingClientRect().top]")
    check(T + 'guest expired → read-only, no top bar, notice shown once', st[0] == ['guest'] and not st[1] and st[2], st)
    await page.click('#apx-ro-dlg [data-ro="x"]')
    await page.evaluate("() => showSection('sales-form')"); await page.wait_for_timeout(500)
    opened = await page.evaluate("() => { var s = document.getElementById('sales-form'); return !!(s && s.getClientRects().length); }")
    check(T + 'forms still open', opened, opened)
    n0 = await page.evaluate("() => db.getTransactions().length")
    btn = await page.evaluate("""() => { var b = [].find.call(document.querySelectorAll('#sales-form button'), x => x.getClientRects().length && window.APEX_RO._isWrite(x)); if (!b) return null; b.setAttribute('data-t-save', '1'); return (b.textContent || '').trim().slice(0, 30); }""")
    check(T + 'sale save button recognised as a write', btn is not None, btn)
    if btn is not None:
        await page.click('[data-t-save="1"]'); await page.wait_for_timeout(400)
    d = await page.evaluate("() => [!!document.getElementById('apx-ro-dlg'), !!document.querySelector('#apx-ro-dlg [data-ro=act]'), !!document.querySelector('#apx-ro-dlg [data-ro=json]'), db.getTransactions().length]")
    check(T + 'save blocked with create-account + JSON dialog, nothing written', d[0] and d[1] and d[2] and d[3] == n0, [d, n0])
    async with page.expect_download(timeout=8000) as dl:
        await page.click('#apx-ro-dlg [data-ro="json"]')
    dlv = await dl.value
    check(T + 'JSON download works', dlv.suggested_filename.endswith('.json'), dlv.suggested_filename)
    await page.evaluate("() => { var d = document.getElementById('apx-ro-dlg'); if (d) d.remove(); }")
    # نوشتنِ db که کاربر آغاز کرده (پشتیبان)
    await page.evaluate("() => { var b = document.createElement('button'); b.id = 'tbtn'; b.textContent = 'x'; b.style.cssText = 'position:fixed;top:120px;left:20px;z-index:2147483000;width:60px;height:40px'; b.onclick = function () { window.__r = db.savePerson({name:'نباید ثبت شود'}); }; document.body.appendChild(b); }")
    await page.click('#tbtn'); await page.wait_for_timeout(300)
    r = await page.evaluate("() => [window.__r && window.__r.error, db.getPersons().some(p => p.name === 'نباید ثبت شود')]")
    check(T + 'db write from user action blocked', r[0] == 'read_only' and not r[1], r)
    # ناوبری/جستجو آزاد
    n = await search(page, 'sales-list', 'global-search-sales-list', 'دفتر کابل')
    check(T + 'lists and search still work in read-only', n == 1, n)
    # ۴) حسابِ واقعی ساخته شد → قفل برداشته می‌شود
    await page.evaluate("() => localStorage.setItem('jouya_user_account', JSON.stringify({email:'a@b.c'}))"); await page.wait_for_timeout(2600)
    st = await page.evaluate("() => window.APEX_RO.reasons()")
    check(T + 'real account → read-only removed', st == [], st)
    # ۵) لیسنسِ تمام‌شده → فقط‌خواندنی با «بررسیِ دوباره»
    await page.evaluate("() => window.APEX_RO.enable('license', {status:'تاریخ اعتبار به پایان رسیده است', expires:'۱ جدی ۱۴۰۵', recheck: function () { window.__rc = 1; return Promise.resolve(null); }})"); await page.wait_for_timeout(700)
    lic = await page.evaluate("() => [!!document.querySelector('#apx-ro-dlg [data-ro=recheck]'), !document.querySelector('#apx-ro-dlg [data-ro=act]'), (document.querySelector('#apx-ro-dlg') || {}).textContent || '']")
    check(T + 'licence dialog: contact APEX, recheck, JSON', lic[0] and lic[1] and 'APEX' in lic[2], lic[:2])
    await page.click('#apx-ro-dlg [data-ro="recheck"]'); await page.wait_for_timeout(400)
    rc = await page.evaluate("() => [window.__rc, (document.querySelector('#apx-ro-dlg .apx-ro-msg') || {}).textContent]")
    check(T + 'recheck calls server check', rc[0] == 1 and rc[1], rc)
    await page.evaluate("() => window.APEX_RO.disable('license')")
    # ۶) صفحهٔ قفلِ برنامه سبک
    await page.evaluate("() => { var o = document.getElementById('app-lock-overlay'); o.style.display = 'flex'; }"); await page.wait_for_timeout(200)
    lk = await page.evaluate("""() => { var o = document.getElementById('app-lock-overlay'), c = o.querySelector('.jlk-card'), a = getComputedStyle(o), b = getComputedStyle(o, '::before'), cc = getComputedStyle(c);
        return [a.animationName, a.backgroundImage, b.display, cc.animationName, getComputedStyle(o.querySelector('.jlk-logo')).animationName]; }""")
    check(T + 'lock screen has no heavy animation/blur', lk[0] == 'none' and lk[1] == 'none' and lk[2] == 'none' and lk[3] == 'none' and lk[4] == 'none', lk)
    await page.evaluate("() => { document.getElementById('app-lock-overlay').style.display = 'none'; }")
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mod, W, dark in [('store', 1366, False), ('store', 390, True), ('pump', 390, False), ('pump', 1366, True), ('store', 340, False)]:
            await run(b, mod, W, dark)
        await b.close()
    print('PASS', len(OK) if isinstance(OK, list) else OK, 'FAIL', len(BAD) if isinstance(BAD, list) else BAD, BAD)
asyncio.run(main())
