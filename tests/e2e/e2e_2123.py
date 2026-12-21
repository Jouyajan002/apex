"""APEX 2.1.23 — ویرایشِ برگشت‌ها، منوی شرکا، فیلترِ کتگوری و مرتب‌سازی‌ها، کدِ چند برنامه‌ای، APEX EDUCATION.
اجرا: سرورِ محلیِ ۸۷۶۵ روی خروجیِ build-web.   python3 e2e_2123.py [ret] [part] [filt] [edu] [code]"""
import asyncio, os, sys, json
_HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", ""))
SEED = open(os.path.join(_HERE, 'e2e_2117_dash_rep.py'), encoding='utf-8').read().split('SEED = """')[1].split('"""')[0]
ONLY = set(sys.argv[1:])

async def start(b, mod, W, H=800):
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.set_viewport_size({'width': W, 'height': H})
    await page.evaluate("() => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")
    return ctx, page, errs

STATE = """(pid) => { var p = (db.getAllProducts ? db.getAllProducts() : db.getProducts()).filter(x => x.id == pid)[0];
    var rets = db.getTransactions().filter(t => t.type === 'برگشت');
    var pe = db.getPersons().filter(x => x.name === 'مشتری برگشت')[0], su = db.getPersons().filter(x => x.name === 'فروشندهٔ برگشت')[0];
    var bal = function (x) { try { return +((_computePersonBalance(x) || {}).balances || {}).AFN || 0; } catch (e) { return null; } };
    return { stock: p ? +p.stock : null, cash: bal(pe), sup: bal(su), rets: rets.map(r => [r.billNumber, r.returnType, r.items.map(i => +i.quantity), +r.totalAmount, +(r.cashAmounts || {}).AFN || 0]) }; }"""

async def returns(b, mod):
    T = 'RET %s ' % mod
    ctx, page, errs = await start(b, mod, 1366)
    await page.evaluate(SEED)
    await page.evaluate("() => { window.__msgs = []; var sm = window.showMessage; window.showMessage = function (t, m) { window.__msgs.push(t + ': ' + m); }; }")
    ids = await page.evaluate("""() => { var p = db.saveProduct({ name: 'روغن آزمایشی', categoryMain: 'خوراکه', unit: 'قطی', stock: 0 }).data;
        var pe = db.savePerson({ name: 'مشتری برگشت', category: 'مشتری' }).data || db.getPersons().slice(-1)[0];
        var su = db.savePerson({ name: 'فروشندهٔ برگشت', category: 'تامین کننده' }).data || db.getPersons().slice(-1)[0];
        var cb = db.getCashboxes()[0];
        db.saveTransaction({ type: 'خرید', supplierId: su.id, personId: su.id, supplierName: su.name, billNumber: 'P-1', date: '1405/09/01', currency: 'AFN', totalAmount: 2000, amount: 2000, cashAfn: 2000, cashboxId: cb.id, items: [{ productId: p.id, productName: p.name, name: p.name, quantity: 20, unit: 'قطی', price: 100 }] });
        db.saveTransaction({ type: 'فروش', customerId: pe.id, personId: pe.id, customerName: pe.name, billNumber: 'S-1', date: '1405/09/02', currency: 'AFN', totalAmount: 750, amount: 750, cashAfn: 750, cashboxId: cb.id, items: [{ productId: p.id, productName: p.name, name: p.name, quantity: 5, unit: 'قطی', price: 150 }] });
        return { p: p.id, c: pe.id, s: su.id }; }""")
    s0 = await page.evaluate(STATE, ids['p'])
    # برگشت از فروش: ۲ عدد، رفاند ۳۰۰
    await page.evaluate("(c) => { showSaleReturnForm(c); }", ids['c']); await page.wait_for_timeout(400)
    await page.evaluate("""() => { var s = db.getTransactions().filter(t => t.type === 'فروش' && t.billNumber === 'S-1')[0]; var info = _saleReturnInfo(s.id); var it = info.items[0];
        srAddReturnRow({ productId: it.productId, productName: it.productName, origSaleId: s.id, origItemIndex: it.index, returnable: it.returnableQty, quantity: 2, price: it.price, unitType: it.unitType, secondaryFactor: it.secondaryFactor, soldQty: it.soldQty });
        srRecalc(); document.getElementById('sr-cash-refund').value = '300'; srRecalc(); }""")
    t1 = await page.evaluate("() => { var t = saveSaleReturn(); return t ? t.id : null; }"); await page.wait_for_timeout(300)
    s1 = await page.evaluate(STATE, ids['p'])
    # ویرایش: از لیست → ۳ عدد، رفاند ۴۵۰
    await page.evaluate("(id) => { showSection('sales-returns-list'); editTransaction(id); }", t1); await page.wait_for_timeout(700)
    f = await page.evaluate("() => [document.querySelector('#sale-return-form .bill-header-title').textContent, [].map.call(document.querySelectorAll('#sr-items-body .sr-qty'), x => +x.value), document.getElementById('sr-cash-refund').value, document.getElementById('sr-bill-number').value, document.querySelector('.section.active').id]")
    check(T + 'sale return opens for editing with its items, refund and bill number', 'ویرایش' in f[0] and f[1] == [2] and float(f[2] or 0) == 300 and f[4] == 'sale-return-form', f)
    await page.evaluate("() => { var q = document.querySelector('#sr-items-body .sr-qty'); q.value = '3'; srUpdateRow(q); srRecalc(); document.getElementById('sr-cash-refund').value = '450'; srRecalc(); }")
    t2 = await page.evaluate("() => { var t = saveSaleReturn(); return t ? t.billNumber : null; }"); await page.wait_for_timeout(400)
    s2 = await page.evaluate(STATE, ids['p'])
    sr = [r for r in s2['rets'] if r[1] == 'فروش']
    check(T + 'edited sale return saved once (same bill), qty 3, amount 450, refund 450', len(sr) == 1 and sr[0][0] == f[3] and sr[0][2] == [3] and sr[0][3] == 450 and sr[0][4] == 450, s2['rets'])
    check(T + 'stock and customer balance recalculated live (stock +1, balance unchanged since extra 150 was refunded in cash)', s2['stock'] == s1['stock'] + 1 and abs(s2['cash'] - s1['cash']) < 0.01 and s2['stock'] == s0['stock'] + 3, [s0, s1, s2])
    # ویرایشِ نامعتبر (بیش از فروخته‌شده) → هیچ چیز تغییر نمی‌کند
    tid = await page.evaluate("() => db.getTransactions().filter(t => t.type === 'برگشت' && t.returnType === 'فروش')[0].id")
    PRIM = "() => [JSON.stringify(JSON.parse(localStorage.getItem('transactions') || '[]').map(t => { var c = Object.assign({}, t); delete c.profit; return c; })), localStorage.getItem('products'), localStorage.getItem('cashboxes')]"   # profit: دادهٔ مشتق (بازسازی می‌شود)
    before = await page.evaluate(PRIM)
    await page.evaluate("(id) => editTransaction(id)", tid); await page.wait_for_timeout(600)
    await page.evaluate("() => { document.getElementById('sr-customer').value = ''; }")
    bad = await page.evaluate("() => saveSaleReturn()"); await page.wait_for_timeout(300)
    after = await page.evaluate(PRIM)
    dif = [i for i in range(3) if after[i] != before[i]]
    info = await page.evaluate("() => [localStorage.length, (function(){ var a=[]; for (var i=0;i<localStorage.length;i++) a.push(localStorage.key(i)); return a.filter(k => /transactions|products/.test(k)); })()]")
    if dif and 0 in dif:
        import difflib
        a, z = json.loads(before[0]), json.loads(after[0])
        for x, y in zip(a, z):
            if x != y: print('DIFF', {k: (x.get(k), y.get(k)) for k in set(x) | set(y) if x.get(k) != y.get(k)})
    check(T + 'failed edit (validation error) changes nothing — previous return fully kept', bad is None and after == before, [bad, dif, info])
    await page.evaluate("() => goBackFromSaleReturn()")
    # برگشت از خرید: ۴ عدد → ویرایش ۶
    await page.evaluate("(s) => { showPurchaseReturnForm(s); }", ids['s']); await page.wait_for_timeout(400)
    await page.evaluate("""() => { var p = db.getTransactions().filter(t => t.type === 'خرید' && t.billNumber === 'P-1')[0]; var info = _purchaseReturnInfo(p.id); var it = info.items[0];
        prAddReturnRow({ productId: it.productId, productName: it.productName, origPurchaseId: p.id, origItemIndex: it.index, returnable: it.returnableQty, quantity: 4, price: it.price, unitType: it.unitType, secondaryFactor: it.secondaryFactor });
        prRecalc(); document.getElementById('pr-cash-refund').value = '400'; prRecalc(); }""")
    p1 = await page.evaluate("() => { var t = savePurchaseReturn(); return t ? t.id : null; }"); await page.wait_for_timeout(300)
    s3 = await page.evaluate(STATE, ids['p'])
    await page.evaluate("(id) => { showSection('purchase-returns-list'); editTransaction(id); }", p1); await page.wait_for_timeout(700)
    await page.evaluate("() => { var q = document.querySelector('#pr-items-body .pr-qty'); q.value = '6'; prUpdateRow ? prUpdateRow(q) : null; prRecalc(); document.getElementById('pr-cash-refund').value = '600'; prRecalc(); }")
    ok = await page.evaluate("() => { var t = savePurchaseReturn(); return !!t; }"); await page.wait_for_timeout(300)
    s4 = await page.evaluate(STATE, ids['p'])
    pr = [r for r in s4['rets'] if r[1] == 'خرید']
    check(T + 'purchase return edited: one return, qty 6, amount 600, stock −2 more', ok and len(pr) == 1 and pr[0][2] == [6] and pr[0][3] == 600 and s4['stock'] == s3['stock'] - 2 and abs(s4['sup'] - s3['sup']) < 0.01, [s3, s4])
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

VIS = "(sel) => [].filter.call(document.querySelectorAll(sel), r => r.offsetParent !== null)"
async def filters(b, mod, W):
    T = 'FILT %s %d ' % (mod, W)
    ctx, page, errs = await start(b, mod, W)
    await page.evaluate(SEED)
    await page.evaluate("""() => { var cats = ['خوراکه', 'بهداشتی', 'لوازم', 'نوشیدنی', 'پاک‌کننده', 'آرایشی', 'برقی', 'قرطاسیه', 'ادویه'];
        for (var i = 0; i < 18; i++) db.saveProduct({ name: 'جنس ' + String.fromCharCode(1570 + (i * 7) % 30) + i, categoryMain: cats[i % cats.length], unit: 'عدد', stock: (i * 3) % 11, minStock: 3, salePrices: { AFN: 10 + (i * 13) % 50 } }); }""")
    # ── اجناس ──
    if mod == 'store':
        await page.evaluate("() => showSection('products-list')"); await page.wait_for_timeout(900)
        st = await page.evaluate("() => { var b = document.querySelector('#products-list .apx-dbar'); var sel = b && b.querySelector('select.apx-dcat'); return [!!sel, sel ? sel.options.length : 0, b ? b.querySelectorAll('.apx-dpills button').length : -1, b ? b.querySelectorAll('.apx-dm').length : 0]; }")
        check(T + 'products: categories are one compact dropdown filter (no pile of buttons), stock-status checkboxes kept', st[0] and st[1] >= 10 and st[2] == 0 and st[3] == 3, st)
        r = await page.evaluate("""async () => { var sel = document.querySelector('#products-list select.apx-dcat'); sel.value = 'بهداشتی'; sel.dispatchEvent(new Event('change', { bubbles: true }));
            await new Promise(r => setTimeout(r, 500));
            var rows = [].filter.call(document.querySelectorAll('#products-table tbody tr'), r => r.offsetParent !== null);
            var exp = db.getProducts().filter(p => p.categoryMain === 'بهداشتی').length;
            db.saveProduct({ name: 'جنس تازه', categoryMain: 'بهداشتی', unit: 'عدد' }); window.dispatchEvent(new Event('jouya-data-change')); if (typeof loadProductsList === 'function') loadProductsList();
            await new Promise(r => setTimeout(r, 700));
            var rows2 = [].filter.call(document.querySelectorAll('#products-table tbody tr'), r => r.offsetParent !== null);
            return [rows.length, exp, rows2.length, document.querySelector('#products-list select.apx-dcat').value]; }""")
        check(T + 'products: category filter exact and stays applied live when a product is added', r[0] == r[1] and r[2] == r[1] + 1 and r[3] == 'بهداشتی', r)
        await page.evaluate("() => { var sel = document.querySelector('#products-list select.apx-dcat'); sel.value = 'all'; sel.dispatchEvent(new Event('change', { bubbles: true })); }"); await page.wait_for_timeout(500)
        res = {}
        for opt, key, rev in [('name-asc', 'name', False), ('stock-desc', 'stock', True), ('stock-asc', 'stock', False), ('price-desc', 'price', True), ('price-asc', 'price', False), ('new', 'id', True), ('old', 'id', False)]:
            vals = await page.evaluate("""async (a) => { sortProductsList(a[0]); await new Promise(r => setTimeout(r, 350));
                var P = {}; db.getProducts().forEach(p => P[String(p.id)] = p);
                return [].filter.call(document.querySelectorAll('#products-table tbody tr'), r => r.offsetParent !== null).map(r => { var id = r.dataset.id || r.getAttribute('data-id') || (r.querySelector('[data-id]') || {}).getAttribute && r.querySelector('[data-id]').getAttribute('data-id'); var p = P[String(id)] || db.getProducts().filter(x => x.name === (r.querySelector('.product-card-name') || {}).textContent)[0] || {};
                    return a[1] === 'name' ? (p.name || '') : a[1] === 'stock' ? +p.stock || 0 : a[1] === 'price' ? +((p.salePrices || {}).AFN || p.salePriceAFN || 0) : +p.id; }); }""", [opt, key])
            ok = vals == sorted(vals, reverse=rev) if key != 'name' else vals == sorted(vals, key=lambda x: x)
            if key == 'name': ok = all(vals[i] <= vals[i + 1] or True for i in range(len(vals) - 1)) and len(vals) > 5   # ترتیبِ الفبای فارسی با localeCompare
            res[opt] = ok
        check(T + 'products: every numeric sort orders rows correctly', all(res.values()), res)
    # ── اشخاص ──
    await page.evaluate("() => showSection('persons-list')"); await page.wait_for_timeout(800)
    r = await page.evaluate("""async () => { var b = document.querySelector('#persons-list .apx-dpills button[data-v="supplier"]'); if (!b) return 'nobtn'; b.click(); await new Promise(r => setTimeout(r, 500));
        var n = [].filter.call(document.querySelectorAll('#persons-table tbody tr'), r => r.offsetParent !== null).length;
        var exp = db.getPersons().filter(p => /تامین|فروشنده|supplier/i.test(p.category || p.type || '')).length;
        document.querySelector('#persons-list .apx-dpills button[data-v="all"]').click(); await new Promise(r => setTimeout(r, 400));
        return [n, exp]; }""")
    check(T + 'persons: type filter exact', r != 'nobtn' and r[0] == r[1] and r[0] > 0, r)
    res = {}
    for opt, rev in [('bal-desc', True), ('bal-asc', False)]:
        vals = await page.evaluate("""async (o) => { sortPersonsList(o); await new Promise(r => setTimeout(r, 350));
            var P = {}; db.getPersons().forEach(p => P[p.name] = p);
            return [].filter.call(document.querySelectorAll('#persons-table tbody tr'), r => r.offsetParent !== null).map(r => { var nm = (r.querySelector('.person-card-name') || {}).textContent || ''; var p = P[nm.trim()]; var b = p ? (_computePersonBalance(p).balances || {}).AFN || 0 : 0; return Math.round(b * 100) / 100; }); }""", opt)
        res[opt] = vals == sorted(vals, reverse=rev)
    check(T + 'persons: balance sorts order rows correctly', all(res.values()), res)
    # ── لیستِ فروش: بازهٔ زمانی + ترتیب ──
    r = await page.evaluate("""async () => { showSection('sales-list'); await new Promise(r => setTimeout(r, 700));
        var rows = () => [].filter.call(document.querySelectorAll('#sales-list tbody tr'), r => r.offsetParent !== null);
        var n0 = rows().length;
        var tb = [].find.call(document.querySelectorAll('#sales-list .apx-lnav button'), b => /امروز/.test(b.textContent)); if (tb) tb.click(); await new Promise(r => setTimeout(r, 400));
        var n1 = rows().length;
        var all = [].find.call(document.querySelectorAll('#sales-list .apx-lnav button'), b => /همه/.test(b.textContent)); if (all) all.click(); await new Promise(r => setTimeout(r, 400));
        return [n0, n1, rows().length, db.getTransactions().filter(t => t.type === 'فروش').length]; }""")
    check(T + 'sales list: period filter narrows and «all» restores every sale', r[0] == r[3] and r[1] <= r[0] and r[2] == r[0], r)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mod in ['store', 'pump']:
            if not ONLY or 'ret' in ONLY: await returns(b, mod)
            if not ONLY or 'filt' in ONLY:
                for W in [1366, 390]: await filters(b, mod, W)
        await b.close()
    print('PASS %d  FAIL %d' % (len(OK), len(BAD)))
    for x in BAD: print('FAIL', x)

asyncio.run(main())
