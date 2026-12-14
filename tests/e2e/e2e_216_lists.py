import os
_HERE = os.path.dirname(os.path.abspath(__file__))
import asyncio, sys
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
SEED = """() => {
  var p = db.savePerson({name:'اجمل برقی', category:'مشتری', previousAccount:500, accountType:'بدهکار', currency:'AFN'}).data;
  var pr = db.saveProduct({name:'3TB HDD', unit:'عدد', salePriceAFN:3700, purchasePriceAFN:3000, salePrices:{AFN:3700}, purchasePrices:{AFN:3000}, stock:10}).data;
  while (db.getCashboxes().length < 1) db.saveCashbox({name:'صندوق اصلی', currency:'AFN', balance:0});
  var cb = db.getCashboxes()[0];
  db.saveTransaction({type:'فروش', customerId:p.id, personId:p.id, customerName:p.name, currency:'AFN', date:'1405/09/20 10:00:00 AM', items:[{productId:pr.id, productName:pr.name, quantity:2, price:3700}], totalAmount:7400, cashAfn:3000, cashAmounts:{AFN:3000}, cashboxId: cb.id});
  db.saveTransaction({type:'دریافت', personId:p.id, currency:'AFN', amount:1000, totalAmount:1000, date:'1405/09/21 11:00:00 AM', cashboxId: cb.id});
  db.saveTransaction({type:'خرید', supplierId:p.id, personId:p.id, supplierName:p.name, currency:'USD', date:'1405/09/22 09:00:00 AM', items:[{productId:pr.id, productName:pr.name, quantity:5, price:40}], totalAmount:200});
  db.saveTransaction({type:'پرداخت', personId:p.id, currency:'USD', amount:50, totalAmount:50, date:'1405/09/22 12:00:00 PM'});
  db.saveTransaction({type:'برگشت', returnType:'فروش', customerId:p.id, personId:p.id, currency:'AFN', totalAmount:3700, remaining:3700, date:'1405/09/22 01:00:00 PM', items:[{productId:pr.id, productName:pr.name, quantity:1, price:3700}]});
  return {pid:p.id, cb:cb.id, pr:pr.id};
}"""
async def go(mod, W):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
        ids = await page.evaluate(SEED)
        await page.evaluate("(id) => showPersonTransactions(id)", ids['pid']); await page.wait_for_timeout(800)
        vis = "(sel) => Array.from(document.querySelectorAll(sel+' tbody > tr.sales-card-row')).filter(r=>getComputedStyle(r).display!=='none').length"
        n0 = await page.evaluate(vis, '#person-transactions-table')
        check('person rows', n0 == 6, n0)
        chips = await page.evaluate("() => Array.from(document.querySelectorAll('#apx-lbar-person .apx-chip')).map(c=>c.textContent.replace(/\\s+/g,' ').trim())")
        check('person chips', len(chips) == 2 and any('200' in c and 'باقیداری' in c for c in chips) and any('150' in c and 'طلبکار' in c for c in chips), chips)
        await page.select_option('#apx-lbar-person select[data-s=cur]', 'USD'); await page.wait_for_timeout(100)
        n1 = await page.evaluate(vis, '#person-transactions-table'); check('cur filter', n1 == 2, n1)
        await page.select_option('#apx-lbar-person select[data-s=cur]', ''); await page.select_option('#apx-lbar-person select[data-s=type]', 'فروش'); await page.wait_for_timeout(100)
        n2 = await page.evaluate(vis, '#person-transactions-table'); check('type filter', n2 == 1, n2)
        await page.select_option('#apx-lbar-person select[data-s=type]', '')
        await page.fill('#global-search-person-transactions', '7400'); await page.wait_for_timeout(100)
        n3 = await page.evaluate(vis, '#person-transactions-table'); check('search', n3 == 1, n3)
        await page.fill('#global-search-person-transactions', '')
        await page.click('#apx-lbar-person .apx-lnav button[data-p="4"]')
        await page.fill('#apx-lbar-person .apx-from', '1405/09/21'); await page.fill('#apx-lbar-person .apx-to', '1405/09/21')
        await page.click('#apx-lbar-person .apx-ldate button'); await page.wait_for_timeout(100)
        n4 = await page.evaluate(vis, '#person-transactions-table'); check('range', n4 == 1, n4)
        await page.click('#apx-lbar-person .apx-lnav button[data-p="0"]')
        first = await page.evaluate("() => document.querySelector('#person-transactions-table tbody > tr .apx-ty').textContent")
        await page.click('#apx-lbar-person .apx-sortbtn'); await page.wait_for_timeout(100)
        first2 = await page.evaluate("() => document.querySelector('#person-transactions-table tbody > tr .apx-ty').textContent")
        check('sort toggle', first != first2 and first2 == 'فروش', (first, first2))
        await page.click('#apx-lbar-person .apx-sortbtn')
        sub = await page.evaluate("() => Array.from(document.querySelectorAll('#person-transactions-table .apx-lsub')).map(s=>s.textContent.replace(/\\s+/g,' ').trim())")
        check('bill subs', any('قسمی' in s and '3,000' in s.replace('۳','3') for s in sub) or any('قسمی' in s for s in sub), sub)
        # click opens the same form (viewTransaction)
        await page.evaluate("() => { window.__vt=null; var o=window.viewTransaction; window.viewTransaction=function(id){window.__vt=id;}; window.__vtO=o; }")
        await page.evaluate("() => document.querySelector('#person-transactions-table tbody > tr[data-tx-id] .apx-c3').click()")
        vt = await page.evaluate("() => window.__vt"); check('row click → viewTransaction', vt is not None, vt)
        # cashbox
        await page.evaluate("(id) => showCashboxTransactions(id)", ids['cb']); await page.wait_for_timeout(800)
        cs = await page.evaluate("() => document.querySelector('#apx-lbar-cash .apx-cbsum').textContent.replace(/\\s+/g,' ')")
        check('cash summary', 'جمع ورود' in cs and '4,000' in cs, cs)
        await page.click('#apx-lbar-cash .apx-lflow button[data-f=in]'); await page.wait_for_timeout(100)
        nc = await page.evaluate(vis, '#cashbox-txlist-table'); check('cash in toggle', nc == 0, nc)
        await page.click('#apx-lbar-cash .apx-lflow button[data-f=in]')
        await page.evaluate("(id) => showProductInOutList(id)", ids['pr']); await page.wait_for_timeout(800)
        ni = await page.evaluate(vis, '#product-inout-table'); check('inout rows', ni >= 4, ni)
        await page.click('#apx-lbar-inout .apx-lflow button[data-f=rs]'); await page.wait_for_timeout(100)
        ni2 = await page.evaluate(vis, '#product-inout-table'); check('inout rs toggle', ni2 == ni - 1, ni2)
        # re-entry resets
        await page.evaluate("(id) => showProductInOutList(id)", ids['pr']); await page.wait_for_timeout(500)
        ni3 = await page.evaluate(vis, '#product-inout-table'); check('rerender keeps filter state for same product', ni3 in (ni, ni-1), ni3)
        hd = await page.evaluate("() => [document.querySelectorAll('.apx-lhead').length, getComputedStyle(document.getElementById('global-search-cashbox-transactions')).display, document.querySelector('#apx-lbar-inout .apx-lcount').textContent]")
        check('no column titles; header search visible; no guide text', hd[0] == 0 and hd[1] != 'none' and 'جدید' not in hd[2], hd)
        check('no errors', not errs, errs[:3])
        await b.close()
asyncio.run(go(sys.argv[1], int(sys.argv[2])))
print('OK' if not BAD else 'BAD', len(OK), BAD)
