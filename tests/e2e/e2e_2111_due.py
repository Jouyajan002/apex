# (APEX 2.1.11) «تاریخ سررسید» در فورم‌های فروش/خرید/دریافت/پرداخت + یادآوری در «مرکز اعلانات»
import os, asyncio, sys
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
SEED = """() => {
  while (db.getCashboxes().length < 1) db.saveCashbox({name:'صندوق اصلی', currency:'AFN', balance:0});
  var cb = db.getCashboxes()[0];
  var pe = db.savePerson({name:'اجمل برقی', type:'مشتری', phone:'0700000000'});
  var p = (pe && pe.data) || db.getPersons().find(function(x){ return x.name === 'اجمل برقی'; });
  return {cb: cb.id, pe: p.id};
}"""
JD = """(off) => { var d = new Date(Date.now() + off*86400000); var j = gregorianToJalali(d.getFullYear(), d.getMonth()+1, d.getDate());
  return j[0] + '/' + String(j[1]).padStart(2,'0') + '/' + String(j[2]).padStart(2,'0'); }"""
async def run(b, mod, W):
    T = mod[0].upper() + str(W) + '-DUE '
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("() => { var o=document.getElementById('auth-screen-overlay'); if (o) o.remove(); try { localStorage.removeItem('apx_due_seen_v1'); localStorage.removeItem('apx_due_hidden_v1'); } catch(e){} }")
    ids = await page.evaluate(SEED)
    today = await page.evaluate(JD, 0); past2 = await page.evaluate(JD, -2); fut = await page.evaluate(JD, 5)
    # ۱) فیلد در هر چهار فورم و دیده‌شدنی
    vis = {}
    for sec, key in [('sales-form', 'sales'), ('purchase-form', 'purchase'), ('receipt-form', 'receipt'), ('payment-form', 'payment')]:
        await page.evaluate("(s) => showSection(s)", sec); await page.wait_for_timeout(350)
        vis[key] = await page.evaluate("(k) => { var i = document.getElementById('apx-due-' + k); if (!i) return null; var r = i.getBoundingClientRect(); return [r.width > 40 && r.height > 15, i.placeholder]; }", key)
    check(T + 'due field visible in all 4 forms', all(v and v[0] for v in vis.values()), vis)
    check(T + 'payment label = last payment deadline', vis['payment'] and 'آخرین مهلت پرداخت' in vis['payment'][1], vis.get('payment'))
    # ۲) ذخیره از فورمِ باز: dueDate روی معامله (بدونِ تغییرِ مبلغ‌ها)
    await page.evaluate("() => showSection('sales-form')"); await page.wait_for_timeout(300)
    await page.evaluate("(v) => { document.getElementById('apx-due-sales').value = v; }", today)
    sid = await page.evaluate("""(a) => { var r = db.saveTransaction({type:'فروش', customerId:a.pe, personId:a.pe, customerName:'اجمل برقی', personName:'اجمل برقی', billNumber:'BL-901', date:'1405/09/20', currency:'AFN', totalAmount:7400, amount:7400, cashAfn:3000, cashboxId:a.cb, items:[]});
        return (r && r.data && r.data.id) || db.getTransactions().find(function(t){ return t.billNumber==='BL-901'; }).id; }""", ids)
    tx = await page.evaluate("(id) => db.getTransactions().find(t => t.id == id)", sid)
    check(T + 'sale saved with dueDate, amounts untouched', tx.get('dueDate') == today and float(tx['totalAmount']) == 7400 and float(tx['cashAfn']) == 3000, {k: tx.get(k) for k in ('dueDate', 'totalAmount', 'cashAfn')})
    # فورمِ دیگری باز ⇒ dueDate اضافه نمی‌شود
    await page.evaluate("() => showSection('dashboard')"); await page.wait_for_timeout(300)
    oid = await page.evaluate("""(a) => { var r = db.saveTransaction({type:'فروش', customerId:a.pe, personId:a.pe, customerName:'اجمل برقی', billNumber:'BL-902', date:'1405/09/21', currency:'AFN', totalAmount:500, amount:500, cashAfn:500, cashboxId:a.cb, items:[]}); return r.data.id; }""", ids)
    o = await page.evaluate("(id) => db.getTransactions().find(t => t.id == id)", oid)
    check(T + 'no dueDate when form not open', 'dueDate' not in o, o.get('dueDate'))
    # ۳) فورمِ واقعیِ دریافت + آخرین مهلتِ پرداخت
    await page.evaluate("() => showSection('receipt-form')"); await page.wait_for_timeout(400)
    rr = await page.evaluate("""(a) => { var s = function(id, v){ var e = document.getElementById(id); if (e) { e.value = v; e.dispatchEvent(new Event('change',{bubbles:true})); } };
        s('receive-from', String(a.pe)); s('receive-from-search', 'اجمل برقی'); s('receipt-amount', '1200'); s('receipt-cashbox', String(a.cb));
        document.getElementById('apx-due-receipt').value = a.d; window.showMessage = function(){};
        var n0 = db.getTransactions().length; saveReceipt();
        var t = db.getTransactions().filter(function(x){ return x.type === 'دریافت'; }).pop(); return [db.getTransactions().length - n0, t && t.dueDate, t && t.amount, t && t.id]; }""", dict(ids, d=past2))
    check(T + 'receipt form saves dueDate', rr[0] >= 1 and rr[1] == past2 and float(rr[2]) == 1200, rr)
    rid = rr[3]
    after = await page.evaluate("() => document.getElementById('apx-due-receipt').value")
    check(T + 'field cleared after save', after == '', after)
    await page.evaluate("() => showSection('payment-form')"); await page.wait_for_timeout(300)
    await page.evaluate("(v) => { document.getElementById('apx-due-payment').value = v; }", fut)
    pid = await page.evaluate("""(a) => db.saveTransaction({type:'پرداخت', personId:a.pe, personName:'اجمل برقی', amount:800, currency:'AFN', date:'1405/09/22', cashboxId:a.cb, status:'انجام شد'}).data.id""", ids)
    # ۴) ویرایش: فیلد پر می‌شود؛ ذخیرهٔ بدونِ دست‌زدن آن را نگه می‌دارد؛ پاک‌کردن آن را حذف می‌کند
    await page.evaluate("(id) => editTransaction(id)", rid); await page.wait_for_timeout(1200)
    ev = await page.evaluate("() => document.getElementById('apx-due-receipt').value")
    check(T + 'edit fills saved due date', ev == past2, ev)
    await page.evaluate("() => { window.showMessage = function(){}; saveReceipt(); }"); await page.wait_for_timeout(300)
    kept = await page.evaluate("(id) => (db.getTransactions().find(t => t.id == id) || {}).dueDate", rid)
    check(T + 'untouched edit keeps due date', kept == past2, kept)
    # ۵) یادآوری‌ها: امروز (فروشِ باقی‌دار) و دو روز پیش (دریافت)؛ آینده و تسویه‌شده نه
    await page.evaluate("() => showSection('dashboard')"); await page.wait_for_timeout(300)
    await page.evaluate("""(a) => { db.saveTransaction({type:'فروش', customerId:a.pe, personId:a.pe, customerName:'اجمل برقی', billNumber:'BL-903', date:'1405/09/21', currency:'AFN', totalAmount:900, amount:900, cashAfn:900, cashboxId:a.cb, items:[], dueDate:a.d}); }""", dict(ids, d=past2))
    rem = await page.evaluate("() => window.__apxDue.reminders().map(r => [r.tx.billNumber || r.tx.type, r.late, r.slot])")
    names = [r[0] for r in rem]
    check(T + 'reminders: unpaid sale + receipt, not future/settled', 'BL-901' in names and 'دریافت' in names and 'BL-903' not in names and 'پرداخت' not in names and len(rem) == 2, rem)
    dot = await page.evaluate("() => { window.__apxDue.refreshBadge(); var d = document.getElementById('nd-bell-dot'); return d && getComputedStyle(d).display; }")
    check(T + 'bell dot on', dot not in (None, 'none'), dot)
    # ۶) مرکز اعلانات: کارت‌ها، دیده‌شدن، کلیک ⇒ فورم
    opener = 'apexNotifOpen' if mod == 'store' else 'apexAnnOpen'
    await page.evaluate("(n) => { window._jouyaAnnGet = function(){ return Promise.resolve([]); }; window[n](); }", opener); await page.wait_for_timeout(500)
    cards = await page.evaluate("() => [].map.call(document.querySelectorAll('#apx-due-box .apx-due-card'), c => c.textContent)")
    check(T + 'center shows 2 due cards', len(cards) == 2 and any('BL-901' in c for c in cards), cards)
    hn = await page.evaluate("() => window.__apxDue.hasNew()")
    check(T + 'seen after opening', hn is False, hn)
    # تکرارِ دو روزه: دیده‌شده در «اسلاتِ» قبلی ⇒ دوباره جدید
    await page.evaluate("() => { var s = JSON.parse(localStorage.getItem('apx_due_seen_v1')); Object.keys(s).forEach(k => { if (s[k] > 0) s[k] = 0; }); localStorage.setItem('apx_due_seen_v1', JSON.stringify(s)); }")
    hn2 = await page.evaluate("() => window.__apxDue.hasNew()")
    check(T + 'repeats every 2 days', hn2 is True, hn2)
    await page.evaluate("() => { var c = [].find.call(document.querySelectorAll('#apx-due-box .apx-due-card'), x => x.textContent.indexOf('BL-901') >= 0); c.click(); }")
    await page.wait_for_timeout(1300)
    st = await page.evaluate("() => [document.querySelector('section.section.active') && document.querySelector('section.section.active').id, (document.getElementById('salesForm')||{dataset:{}}).dataset.editId, document.getElementById('apx-due-sales').value, !!document.getElementById('apex-notif') || !!document.getElementById('apex-ann-ovl')]")
    check(T + 'click opens sale form in edit mode with due', st[0] == 'sales-form' and str(st[1]) == str(sid) and st[2] == today and not st[3], st)
    # بستنِ یک یادآوری
    await page.evaluate("() => showSection('dashboard')"); await page.wait_for_timeout(300)
    await page.evaluate("(n) => window[n]()", opener); await page.wait_for_timeout(400)
    await page.evaluate("() => document.querySelector('#apx-due-box .apx-due-x').click()"); await page.wait_for_timeout(200)
    n2 = await page.evaluate("() => document.querySelectorAll('#apx-due-box .apx-due-card').length")
    check(T + 'dismiss hides one reminder', n2 == 1, n2)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mod, W in [('store', 1366), ('pump', 390), ('store', 390), ('pump', 1366)]:
            await run(b, mod, W)
        await b.close()
    print('OK', OK, 'BAD', BAD)
asyncio.run(main())
