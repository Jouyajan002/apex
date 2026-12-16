# (APEX 2.1.8) «شرکا و مضاربت»: ⋮ «ویرایش» و «حذف» — ویرایشِ مشخصات و حذف با برگشتِ کاملِ اثرها
import os, asyncio, sys
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
SEED = """() => {
  while (db.getCashboxes().length < 1) db.saveCashbox({name:'صندوق اصلی', currency:'AFN', balance:0});
  var cb = db.getCashboxes()[0];
  var pr = db.saveProduct({name:'HDD', unit:'عدد', salePriceAFN:3700, purchasePriceAFN:3000, salePrices:{AFN:3700}, purchasePrices:{AFN:3000}, stock:10}).data;
  return {cb: cb.id, pr: pr.id};
}"""
async def jfill(page, sel, v):
    await page.evaluate("(a) => { var e=document.querySelector(a[0]); if(!e) throw new Error('no '+a[0]); e.value=a[1]; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); }", [sel, v])
async def jclick(page, sel):
    await page.evaluate("(s) => { var e=document.querySelector(s); if(!e) throw new Error('no '+s); e.click(); }", sel)
async def run(b, mod, W):
    T = mod[0].upper() + str(W) + '-PART '
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("() => { var o=document.getElementById('auth-screen-overlay'); if (o) o.remove(); window.showStyledConfirm = function(t, m, ok){ window.__lastConfirm = m; ok(); }; }")
    ids = await page.evaluate(SEED)
    bal = "(id) => { var b = db.getCashboxes().find(c=>c.id==id); return db.getCashboxBalance(b,'AFN'); }"
    stock = "(id) => parseFloat(db.getAllProducts().find(p=>p.id==id).stock)"
    b0 = await page.evaluate(bal, ids['cb']); s0 = await page.evaluate(stock, ids['pr'])
    nlog0 = await page.evaluate("() => JSON.parse(localStorage.getItem('cashboxTransactions')||'[]').length")
    await page.evaluate("() => apexPartners.open()"); await page.wait_for_timeout(300)
    async def register(name, share, kind='money', amt='10000'):
        await page.evaluate("() => apexPartners.register()"); await page.wait_for_timeout(300)
        await jfill(page, '#apb-name', name)
        if kind == 'goods':
            await jclick(page, '#apx-partner-form [data-seg=type] button[data-v=goods]'); await page.wait_for_timeout(150)
            await jfill(page, '#apx-partner-form [data-k=product]', str(ids['pr']))
            await jfill(page, '#apx-partner-form [data-k=qty]', '2'); await jfill(page, '#apx-partner-form [data-k=price]', '3000')
        else:
            await jfill(page, '#apx-partner-form [data-k=cashbox]', str(ids['cb'])); await jfill(page, '#apx-partner-form [data-k=amount]', amt)
        await jfill(page, '#apb-share', str(share))
        await jclick(page, '#apb-pane-reg .bill-btn-save'); await page.wait_for_timeout(400)
        return await page.evaluate("() => document.getElementById('apb-regerr').textContent")
    e1 = await register('احمد', 30)
    pid = await page.evaluate("() => apexPartners.state().partners[0].id")
    # تراکنش‌ها: افزایشِ سرمایه با جنس، تخصیص و پرداختِ مفاد از خزانه
    await page.evaluate("(pid) => apexPartners.tx(pid, 'increase')", pid); await page.wait_for_timeout(300)
    await jclick(page, '#apb-pane-tx [data-seg=type] button[data-v=goods]'); await page.wait_for_timeout(150)
    await jfill(page, '#apb-pane-tx [data-k=product]', str(ids['pr'])); await jfill(page, '#apb-pane-tx [data-k=qty]', '3'); await jfill(page, '#apb-pane-tx [data-k=price]', '3000')
    await jclick(page, '#apb-pane-tx .bill-btn-save'); await page.wait_for_timeout(400)
    await page.evaluate("(pid) => apexPartners.tx(pid, 'allocate')", pid); await page.wait_for_timeout(300)
    await jfill(page, '#apb-txamt', '2000'); await jclick(page, '#apb-pane-tx .bill-btn-save'); await page.wait_for_timeout(400)
    await page.evaluate("(pid) => apexPartners.tx(pid, 'profit')", pid); await page.wait_for_timeout(300)
    await jfill(page, '#apb-pane-tx [data-k=cashbox]', str(ids['cb'])); await jfill(page, '#apb-pane-tx [data-k=amount]', '500')
    await jclick(page, '#apb-pane-tx .bill-btn-save'); await page.wait_for_timeout(400)
    st = await page.evaluate("() => apexPartners.state().partners[0]")
    b1 = await page.evaluate(bal, ids['cb']); s1 = await page.evaluate(stock, ids['pr'])
    check(T + 'setup: capital 19000, profit 1500, cash +9500, stock +3', not e1 and st['capital'] == 19000 and st['profit'] == 1500 and abs(b1 - b0 - 9500) < .01 and abs(s1 - s0 - 3) < 1e-9, (e1, st, b0, b1, s0, s1))
    # منوی ⋮
    await page.evaluate("() => apexPartners.open()"); await page.wait_for_timeout(300)
    ops = await page.evaluate("() => [].map.call(document.querySelectorAll('#apb-plist .person-row-menu button[data-op]'), b => b.getAttribute('data-op'))")
    check(T + 'kebab has edit and delete', 'edit' in ops and 'delete' in ops, ops)
    # ویرایش
    await jclick(page, '#apb-plist .person-row-menu button[data-op=edit]'); await page.wait_for_timeout(400)
    ev = await page.evaluate("() => [document.querySelector('#apx-partner-form .bill-header-title').textContent, document.getElementById('apb-name').value, document.getElementById('apb-share').value, document.getElementById('apb-contract').disabled, getComputedStyle(document.getElementById('apb-capblock')).display]")
    check(T + 'edit opens with values, contract locked, capital hidden', ev[0] == 'ویرایش شریک' and ev[1] == 'احمد' and str(ev[2]) == '30' and ev[3] and ev[4] == 'none', ev)
    await jfill(page, '#apb-name', 'احمد کریمی'); await jfill(page, '#apb-share', '40'); await jfill(page, '#apb-note', 'یادداشت تازه')
    await jclick(page, '#apb-pane-reg .bill-btn-save'); await page.wait_for_timeout(400)
    st = await page.evaluate("() => apexPartners.state()")
    p = st['partners'][0]
    hn = set(h['partner'] for h in st['history'] if h['partnerId'] == pid)
    check(T + 'edit saved; capital untouched; history renamed; edit logged', len(st['partners']) == 1 and p['name'] == 'احمد کریمی' and p['share'] == 40 and p['note'] == 'یادداشت تازه' and p['capital'] == 19000 and hn == {'احمد کریمی'} and st['history'][0]['op'] == 'edit', (p, hn, st['history'][0]))
    b2 = await page.evaluate(bal, ids['cb'])
    check(T + 'edit changes no money', abs(b2 - b1) < .01, (b1, b2))
    # سهمِ بیش از ۱۰۰
    await page.evaluate("(pid) => apexPartners.edit(pid)", pid); await page.wait_for_timeout(300)
    await jfill(page, '#apb-share', '120'); await jclick(page, '#apb-pane-reg .bill-btn-save'); await page.wait_for_timeout(300)
    er = await page.evaluate("() => document.getElementById('apb-regerr').textContent")
    check(T + 'invalid edit blocked', 'بین ۰ تا ۱۰۰' in er, er)
    # ثبتِ شریکِ تازه پس از ویرایش هنوز «ثبت شریک جدید» است
    await page.evaluate("() => apexPartners.register()"); await page.wait_for_timeout(300)
    rt = await page.evaluate("() => [document.querySelector('#apx-partner-form .bill-header-title').textContent, document.getElementById('apb-contract').disabled, document.getElementById('apb-name').value]")
    check(T + 'register form reset after edit', rt == ['ثبت شریک جدید', False, ''], rt)
    # حذف با برگشتِ کامل
    await page.evaluate("() => apexPartners.open()"); await page.wait_for_timeout(300)
    await jclick(page, '#apb-plist .person-row-menu button[data-op=delete]'); await page.wait_for_timeout(500)
    st = await page.evaluate("() => apexPartners.state()")
    b3 = await page.evaluate(bal, ids['cb']); s3 = await page.evaluate(stock, ids['pr'])
    nlog3 = await page.evaluate("() => JSON.parse(localStorage.getItem('cashboxTransactions')||'[]').filter(l => l.partnerRef).length")
    ntr = await page.evaluate("() => (db.getTransfers()||[]).filter(t => t.partnerRef).length")
    msgc = await page.evaluate("() => window.__lastConfirm || ''")
    check(T + 'delete: partner + history removed, cash/stock back to start, no partner logs', len(st['partners']) == 0 and not [h for h in st['history'] if h['partnerId'] == pid] and abs(b3 - b0) < .01 and abs(s3 - s0) < 1e-9 and nlog3 == 0 and ntr == 0, (len(st['partners']), b0, b3, s0, s3, nlog3, ntr))
    check(T + 'delete confirmation lists reversals', 'خزانه' in msgc and 'گدام' in msgc, msgc[:200])
    # انتقالِ سهم بینِ دو شریک → حذف مسدود
    await register('الف', 20, amt='1000'); await register('ب', 20, amt='1000')
    pa, pb = await page.evaluate("() => apexPartners.state().partners.map(p => p.id)")
    await page.evaluate("(pid) => apexPartners.tx(pid, 'transfer')", pa); await page.wait_for_timeout(300)
    await jfill(page, '#apb-txamt', '100'); await jfill(page, '#apb-txtarget', pb); await jclick(page, '#apb-pane-tx .bill-btn-save'); await page.wait_for_timeout(400)
    await page.evaluate("() => { var m=document.getElementById('messageModal'); if (m) m.style.display='none'; }")
    await page.evaluate("(pid) => apexPartners.del(pid)", pb); await page.wait_for_timeout(300)
    n = await page.evaluate("() => apexPartners.state().partners.length")
    check(T + 'delete blocked when shares were transferred between partners', n == 2, n)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m, w in [('store', 1366), ('pump', 390)]:
            try: await run(b, m, w)
            except Exception as e: check(m + ' crashed', False, repr(e)[:400])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
