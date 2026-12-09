import os
# همان داده و همان عملیات روی نسخهٔ فعلیِ کاربران (main) و نسخهٔ تازه → نتیجهٔ محاسبات باید یکی باشد
import asyncio, json, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e2e_213.py')).read().replace("asyncio.run(main())", "")
src = src.replace("&& !!window.__apexStaffForm', timeout=40000)", "', timeout=40000)")
exec(src)
A = json.load(open('/tmp/dj/after.json'))
KEYS = ['persons', 'products', 'warehouses', 'warehouseTransfers', 'transactions', 'expenses', 'cashboxes', 'settings', 'returns', 'cashboxTransactions', 'services']
OPS = """() => {
  var out = {};
  try { rebuildAllDerivedData(); } catch (e) { out.rebuildErr = String(e); }
  var P = db.getAllProducts ? db.getAllProducts() : db.getProducts();
  out.stock = {}; P.forEach(function (p) { out.stock[p.id] = [p.stock, p.purchasePriceAFN, JSON.stringify(p.purchasePrices || {})]; });
  out.cash = {}; (db.getCashboxes() || []).forEach(function (c) { out.cash[c.id] = JSON.stringify(c.balances || c.balance || {}); });
  out.persons = {}; (db.getPersons() || []).forEach(function (p) { try { out.persons[p.id] = JSON.stringify(typeof calculatePersonBalance === 'function' ? calculatePersonBalance(p.id) : null); } catch (e) { out.persons[p.id] = 'err'; } });
  return out;
}"""
async def one(b, base, mod, data):
    ctx, page, errs = await boot(b, 1300, path=base + 'index.html?apex_module=' + mod)
    if data:
        await page.evaluate("(d) => { Object.keys(d).forEach(k => localStorage.setItem(k, d[k])); }", data)
        await page.reload(); await page.wait_for_function('typeof db !== "undefined" && !!db.saveProduct', timeout=40000); await page.wait_for_timeout(2500)
    else:
        await page.evaluate("""() => {
          var t = db.saveProduct({name:'دیزل', code:'T1', unit:'لیتر', categoryMain:'دیزل', initialStock:1000, capacity:50000, salePrices:{AFN:70}, purchasePrices:{AFN:60}}).data;
          var c = db.savePerson({name:'مشتری الف', category:'مشتری'}).data;
          db.saveTransaction({type:'خرید', currency:'AFN', date:'1405/09/10', personId:c.id, items:[{productId:t.id, quantity:500, price:62, unitType:'primary'}], total:31000, paid:0});
          db.saveTransaction({type:'فروش', currency:'AFN', date:'1405/09/11', personId:c.id, items:[{productId:t.id, quantity:120, price:71, unitType:'primary'}], total:8520, paid:5000});
          db.saveTransaction({type:'فروش', currency:'AFN', date:'1405/09/12', personId:c.id, items:[{productId:t.id, quantity:30, price:70, unitType:'primary'}], total:2100, paid:2100});
        }""")
    r = await page.evaluate(OPS)
    await ctx.close()
    return r
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        data = {k: json.dumps(A[k]) for k in KEYS if k in A}; data['activeWarehouseId'] = A['activeWarehouseId']
        for mod, d in [('store', data), ('pump', None)]:
            old = await one(b, '/apexmain/', mod, d); new = await one(b, '/apex/', mod, d)
            if mod == 'pump':   # شناسه‌ها زمانی‌اند → مقایسه به ترتیب
                norm = lambda r: {k: sorted(v.values()) for k, v in r.items() if isinstance(v, dict)}
                same = norm(old) == norm(new)
            else:
                same = {k: v for k, v in old.items()} == {k: v for k, v in new.items()}
            diff = [k for k in old if old.get(k) != new.get(k)]
            check(mod + ' CALC identical to current production (stock, purchase price, cashboxes, person balances)', same, diff if not same else len(old.get('stock', {})))
        await b.close()
    print('PASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
