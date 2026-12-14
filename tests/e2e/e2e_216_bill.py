import os
_HERE = os.path.dirname(os.path.abspath(__file__))
# آزمونِ 2.1.6 — بل: نوتِ بل (چاپ زیرِ مهر و امضاء، گزینهٔ تنظیمات)، پنهان‌شدنِ حمل‌ونقل/انقضاء در بلِ خرید
import asyncio, json, sys
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
PATHS = {'store': '/apex/index.html?apex_module=store', 'pump': '/apex/index.html?apex_module=pump'}
SEEDD = """() => {
  var p1 = db.savePerson({name:'احمد', category:'مشتری'}).data, p2 = db.savePerson({name:'شرکت نور', category:'تامین کننده'}).data;
  var a = db.saveProduct({name:'برنج', unit:'بوری', salePriceAFN:2500, purchasePriceAFN:2000, salePrices:{AFN:2500}, purchasePrices:{AFN:2000}, stock:100}).data;
  var b = db.saveProduct({name:'روغن', unit:'قطی', salePriceAFN:900, purchasePriceAFN:700, salePrices:{AFN:900}, purchasePrices:{AFN:700}, stock:100}).data;
  for (var i=0;i<7;i++) {
    db.saveTransaction({type:'فروش', customerId:p1.id, personId:p1.id, customerName:'احمد', currency:'AFN', date:'1405/09/1'+i+' 10:0'+i+':00 AM', items:[{productId:a.id, productName:'برنج', quantity:2+i, price:2500, unit:'بوری'},{productId:b.id, productName:'روغن', quantity:1, price:900, unit:'قطی'}], totalAmount:5000, paidAmount:5000});
  }
  db.saveTransaction({type:'خرید', supplierId:p2.id, personId:p2.id, supplierName:'شرکت نور', currency:'AFN', date:'1405/09/20 09:00:00 AM', items:[{productId:a.id, productName:'برنج', quantity:20, price:2000, unit:'بوری'}], totalAmount:40000});
}"""

async def bill(b, mod, W=1300):
    T = mod[0].upper() + ('M' if W < 600 else '') + '-BILL6 '
    ctx, page, errs = await boot(b, W, path=PATHS[mod])
    await page.evaluate("() => { var o=document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")
    await page.evaluate(SEEDD)
    for key, sec in [('sales', 'sales-form'), ('purchase', 'purchase-form')]:
        await page.evaluate("(s) => showSection(s)", sec); await page.wait_for_timeout(700)
        st = await page.evaluate("""(k) => { var d=document.getElementById(k+'-bill-details'), n=document.getElementById(k+'-notes');
            var lb = [...document.querySelectorAll('#'+k+'-form .apx-nlbl')].map(x=>x.textContent);
            return [!!d && d.getBoundingClientRect().height > 0, !!n && n.getBoundingClientRect().height > 0, d && d.placeholder.indexOf('نوت') === 0, n && n.placeholder.indexOf('اطلاعات بیشتر') === 0, lb]; }""", key)
        check(T + key + ': نوت + اطلاعات بیشتر visible with labels', st[0] and st[1] and st[2] and st[3] and st[4] == ['نوت', 'اطلاعات بیشتر'], st)
    sh = await page.evaluate("""() => { var s=document.getElementById('purchase-shipping'), e=document.getElementById('purchase-expiry-date');
        return [!!s, !!e, s ? s.getBoundingClientRect().height : -1, e ? e.getBoundingClientRect().height : -1]; }""")
    check(T + 'purchase: shipping & expiry hidden (kept in DOM)', sh[0] and sh[1] and sh[2] == 0 and sh[3] == 0, sh)
    r = await page.evaluate("""() => { showSection('sales-form'); document.getElementById('sales-bill-details').value = 'تحویل در دکان — گرنتی ۶ ماه';
        var p = db.getPersons()[0], pr = db.getProducts()[0];
        var res = db.saveTransaction({type:'فروش', customerId:p.id, personId:p.id, customerName:p.name, currency:'AFN', date:'1405/09/21 10:00:00 AM', items:[{productId:pr.id, productName:pr.name, quantity:1, price:2500}], totalAmount:2500});
        var tx = res.data; var html = generateProfessionalInvoiceHTML(tx, db.getSettings()||{}, {paperSize:'A4'});
        var iS = html.indexOf('مهر و امضاء</div>'), iN = html.indexOf('bill-xnote'), iT = html.indexOf('<div class="totals">');
        var off = generateProfessionalInvoiceHTML(tx, Object.assign({}, db.getSettings()||{}, {billShowBillNote:false}), {paperSize:'A4'});
        var seg = html.substring(iN, html.indexOf('</div>', iN));
        return [tx.billDetails, iS > 0 && iN > iS && iT > iN, html.indexOf('نوت:') > 0, html.indexOf('bill-xdet') === -1, off.indexOf('bill-xnote') === -1, /border/.test(seg), tx.id]; }""")
    check(T + 'print: «نوت:» under stamp/signature, inside note column, no border', r[0] == 'تحویل در دکان — گرنتی ۶ ماه' and r[1] and r[2] and r[3] and not r[5], r[:6])
    check(T + 'setting off → note not printed', r[4], r[4])
    r2 = await page.evaluate("""() => { var tx = {type:'فروش', currency:'AFN', items:[], totalAmount:0}; showSection('dashboard'); var h = generateProfessionalInvoiceHTML(tx, {}, {paperSize:'A4'}); return h.indexOf('bill-xnote') === -1; }""")
    check(T + 'no note → nothing', r2, r2)
    await page.evaluate("(id) => editTransaction(id)", r[6]); await page.wait_for_timeout(1200)
    v = await page.evaluate("() => document.getElementById('sales-bill-details').value")
    nd = lambda x: x.translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹', '0123456789'))
    check(T + 'edit loads note', nd(v) == nd('تحویل در دکان — گرنتی ۶ ماه'), v)
    # settings checkbox exists and persists
    ok = await page.evaluate("""() => { try { if (typeof apexBillSettingsOpen === 'function') apexBillSettingsOpen(); else if (typeof openBillSettings === 'function') openBillSettings(); } catch (e) {}
        return !!document.getElementById('ssb-bill-show-billnote'); }""")
    await page.wait_for_timeout(600)
    ok = ok or await page.evaluate("() => !!document.getElementById('ssb-bill-show-billnote')")
    check(T + 'bill settings has «نمایش نوت بل»', ok, ok)
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        await bill(b, 'store'); await bill(b, 'pump'); await bill(b, 'store', 390)
        await b.close()
asyncio.run(main())
print('PASS', len(OK), 'FAIL', len(BAD), BAD)
