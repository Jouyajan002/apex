"""APEX 2.1.17 — داشبوردِ جاگیرِ ویب/دسکتاپ (بزرگ‌ترین اندازهٔ بدونِ اسکرول)، ۵ ردیفِ «آخرین معاملات» و
«گردشِ محصولات» در همهٔ اندازه‌ها، و گزارش‌های لحظه‌ای (پیش‌نمایشِ باز با تغییرِ اطلاعات تازه می‌شود؛
اکسل/PDFِ بخشِ گزارش‌ها آخرین اطلاعات را دارد). اجرا: سرورِ محلیِ ۸۷۶۵ روی خروجیِ build-web."""
import asyncio, os, sys, json
_HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", ""))

SEED = """() => {
  while (db.getCashboxes().length < 1) db.saveCashbox({name:'صندوق اصلی', currency:'AFN', balance:0});
  var cb = db.getCashboxes()[0];
  var names = ['اجمل برقی','کریم احمدی','شرکت نور','حاجی رحیم','فروشگاه امید','نجیب الله','ولی خان','سلیمان'];
  var ps = names.map(function (n, i) { var r = db.savePerson({name:n, type: i % 2 ? 'تامین کننده' : 'مشتری'}); return (r && r.data) || db.getPersons()[i]; });
  var goods = ['برنج سیلا','روغن پنجه','شکر سفید','چای سبز','آرد ملی','صابون'];
  for (var i = 0; i < 12; i++) {
    var p = ps[i % ps.length], d = '1405/09/' + String(10 + i).padStart(2, '0');
    if (i % 3 === 0) db.saveTransaction({type:'دریافت', personId:p.id, personName:p.name, amount:300 + i, currency:'AFN', date:d, cashboxId:cb.id});
    else db.saveTransaction({type: i % 3 === 1 ? 'فروش' : 'خرید', customerId:p.id, personId:p.id, customerName:p.name, billNumber:'BL-7' + i, date:d, currency:'AFN', totalAmount:900 + i * 13, amount:900 + i * 13, cashAfn:900, cashboxId:cb.id,
      items:[{productId:'P' + i, productName: goods[i % 6], quantity: 2 + i, unit:'بوری', price: 120 + i}]});
  }
  return {pid: ps[0].id, cb: cb.id};
}"""
PROBE = """() => { var se = document.scrollingElement, g = document.getElementById('nd-grid');
  var sc = [].filter.call(document.querySelectorAll('#dashboard *'), e => { var s = getComputedStyle(e); return e.offsetParent && /(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2; }).map(e => String(e.className).slice(0, 30));
  var vis = s => [].filter.call(document.querySelectorAll(s), e => e.offsetParent).length;
  return {docScroll: se.scrollHeight - se.clientHeight, fit: !!(g && g.classList.contains('nd-fit')), scale: parseFloat(g && g.getAttribute('data-apx-scale') || '0'), inner: sc,
          rec: vis('#dashboard .nd-recent .apx-lr'), mv: vis('#dashboard .nd-moves .apx-lr'), recRows: document.querySelectorAll('#nd-recent-body tr').length, mvRows: document.querySelectorAll('#nd-moves-body tr').length}; }"""

async def dash(b, mod, W, H, dark):
    T = 'DASH %s %dx%d%s ' % (mod, W, H, ' dark' if dark else '')
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.set_viewport_size({'width': W, 'height': H})
    await page.evaluate("(d) => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); if (d) document.body.classList.add('dark-mode'); }", dark)
    await page.evaluate(SEED); await page.evaluate("() => showSection('dashboard')"); await page.wait_for_timeout(1800)
    r = await page.evaluate(PROBE)
    check(T + '5 recent rows', r['rec'] == 5 and r['recRows'] == 5, r)
    check(T + '5 product-move rows', r['mv'] == 5 and r['mvRows'] == 5, r)
    if W > 768:
        check(T + 'no page scroll', r['docScroll'] <= 1, r)
        check(T + 'no scrolling inside cards', not r['inner'], r)
        check(T + 'locked to screen', r['fit'], r)
        if W >= 1366 and H >= 768: check(T + 'readable scale', r['scale'] >= 0.8, r)
        if H >= 1080: check(T + 'grows on big screens', r['scale'] > 1.1, r)
        # تغییرِ اندازهٔ پنجره: دوباره جا می‌گیرد
        await page.set_viewport_size({'width': W - 200, 'height': H - 100}); await page.wait_for_timeout(1200)
        r2 = await page.evaluate(PROBE)
        check(T + 'after resize still no scroll', r2['docScroll'] <= 1 and not r2['inner'] and r2['rec'] == 5, r2)
    else:
        check(T + 'mobile: cards not scrolling', not [x for x in r['inner'] if 'nd-card-body' in x], r)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

FR = "() => { var ov = document.getElementById('jouya-pp-overlay'); var f = ov && ov.querySelector('iframe'); return f && f.contentDocument ? f.contentDocument.body.innerText.replace(/,/g, '') : null; }"
async def reports(b, mod):
    T = 'REP %s ' % mod
    ctx, page, errs = await boot(b, 1366, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("() => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")
    ids = await page.evaluate(SEED)
    for gen, arg, amt in [('generatePersonReport', ids['pid'], 77777), ('generateCashboxReport', ids['cb'], 66666)]:
        await page.evaluate("([g, a]) => window[g](a)", [gen, arg]); await page.wait_for_timeout(1200)
        t0 = await page.evaluate(FR)
        check(T + gen + ' preview opened without the future amount', t0 is not None and str(amt) not in t0)
        await page.evaluate("""([ids, amt]) => { db.saveTransaction({type:'دریافت', personId: ids.pid, personName:'اجمل برقی', amount: amt, currency:'AFN', date:'1405/09/22', cashboxId: ids.cb}); window.dispatchEvent(new CustomEvent('jouya-data-change', {detail:{reason:'sync-pull', remote:true}})); }""", [ids, amt])
        await page.wait_for_timeout(1800)
        t1 = await page.evaluate(FR)
        check(T + gen + ' open preview updated live', t1 is not None and str(amt) in t1)
        check(T + gen + ' exactly one preview', await page.evaluate("() => document.querySelectorAll('#jouya-pp-overlay').length") == 1)
        await page.evaluate("() => { var c = window.__jouyaPreviewOverlayClose; if (c) c(); }"); await page.wait_for_timeout(300)
    # بخشِ گزارش‌ها: اکسل و PDF از اطلاعاتِ همان لحظه
    await page.evaluate("() => { window.__xl = []; window.showStyledConfirm = function () {}; XLSX.writeFile = function (wb) { window.__xl.push(JSON.stringify(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header: 1}))); }; showSection('reports'); }")
    await page.wait_for_timeout(700)
    await page.evaluate("() => { var s = document.getElementById('report-section-select'); if (s) { s.value = 'persons'; s.dispatchEvent(new Event('change', {bubbles: true})); } }"); await page.wait_for_timeout(500)
    await page.evaluate("() => _rpPersonsExcel('all')")
    await page.evaluate("(ids) => db.saveTransaction({type:'خرید', supplierId: ids.pid, personId: ids.pid, customerName:'اجمل برقی', amount: 31313, totalAmount: 31313, currency:'AFN', date:'1405/09/23', cashboxId: ids.cb, items: []})", ids)
    await page.evaluate("() => _rpPersonsExcel('all')")
    xl = await page.evaluate("() => window.__xl")
    check(T + 'reports Excel has the newest data', len(xl) == 2 and xl[0] != xl[1], len(xl))
    await page.evaluate("() => _rpPersonsPdf('all')"); await page.wait_for_timeout(1200)
    p0 = await page.evaluate(FR)
    await page.evaluate("(ids) => { db.saveTransaction({type:'خرید', supplierId: ids.pid, personId: ids.pid, customerName:'اجمل برقی', amount: 20000, totalAmount: 20000, currency:'AFN', date:'1405/09/24', cashboxId: ids.cb, items: []}); window.dispatchEvent(new CustomEvent('jouya-data-change', {detail: {reason: 'save'}})); }", ids)
    await page.wait_for_timeout(1800)
    p1 = await page.evaluate(FR)
    check(T + 'reports PDF preview follows new data', p0 is not None and p1 is not None and p0 != p1, (p0 or '')[:80])
    check(T + 'no page errors', not errs, errs[:3])
    if mod == 'pump':
        check(T + 'meter report PDF is live too', await page.evaluate("() => !!(window.PumpStation && PumpStation.meterReportPdf && PumpStation.meterReportPdf.__apx2117)"))
    await ctx.close()

async def run():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for mod in ['store', 'pump']:
            for W, H, dark in [(1366, 768, False), (1920, 1080, True), (1280, 720, False), (1024, 768, True), (390, 844, False)]:
                await dash(b, mod, W, H, dark)
            await reports(b, mod)
        await b.close()
    print('PASS', len(OK), 'FAIL', len(BAD))
    for x in BAD: print('  ', x)

if __name__ == '__main__':
    asyncio.run(run())
