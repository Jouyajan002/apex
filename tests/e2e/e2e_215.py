import os
_HERE = os.path.dirname(os.path.abspath(__file__))
# آزمونِ 2.1.5 — بل (جزئیات/اطلاعات بیشتر، Tab، قیمت دوم)، جستجو، داشبورد (بستن/بازکردن، گردش محصولات)، صفحهٔ APEX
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
    T = mod[0].upper() + ('M' if W < 600 else '') + '-BILL '
    ctx, page, errs = await boot(b, W, path=PATHS[mod])
    await page.evaluate(SEEDD)
    for key, sec in [('sales', 'sales-form'), ('purchase', 'purchase-form')]:
        await page.evaluate("(s) => showSection(s)", sec); await page.wait_for_timeout(700)
        st = await page.evaluate("""(k) => { var tg=[...document.querySelectorAll('#'+k+'-form .bill-more-toggle')].filter(x=>x.getAttribute('onclick')&&x.getAttribute('onclick').indexOf("'"+k+"'")>0)[0];
            var d=document.getElementById(k+'-bill-details'), n=document.getElementById(k+'-notes');
            return [tg ? getComputedStyle(tg).display : 'none', !!d && d.getBoundingClientRect().height > 0, !!n && n.getBoundingClientRect().height > 0, d && d.placeholder, n && n.placeholder,
                    d ? Math.round(d.closest('.bill-field').getBoundingClientRect().height) : 0, n ? Math.round(n.closest('.bill-field').getBoundingClientRect().height) : 0,
                    d && n ? (d.compareDocumentPosition(n) & 4) > 0 : false]; }""", key)
        check(T + key + ': no toggle; «جزئیات در بل» before «اطلاعات بیشتر», both visible', st[0] == 'none' and st[1] and st[2] and st[3] == 'جزئیات در بل' and st[4] == 'اطلاعات بیشتر' and st[7] and abs(st[5] - st[6]) <= 2 and st[6] <= 60, st)
    await page.screenshot(path=f'/tmp/t215_{mod}{W}_purchase.png', full_page=True)
    # save stores billDetails; print shows row between totals and footer
    r = await page.evaluate("""() => { showSection('sales-form'); document.getElementById('sales-bill-details').value = 'تحویل در دکان — گرنتی ۶ ماه';
        var p = db.getPersons()[0], pr = db.getProducts()[0];
        var res = db.saveTransaction({type:'فروش', customerId:p.id, personId:p.id, customerName:p.name, currency:'AFN', date:'1405/09/21 10:00:00 AM', items:[{productId:pr.id, productName:pr.name, quantity:1, price:2500}], totalAmount:2500});
        var tx = res.data; var html = generateProfessionalInvoiceHTML(tx, db.getSettings()||{}, {paperSize:'A4'});
        var iT = html.indexOf('باقیمانده'), iD = html.indexOf('bill-xdet'), iF = html.indexOf('class="bill-ft"');
        return [tx.billDetails, iT > 0 && iD > iT && iF > iD, html.indexOf('گرنتی ۶ ماه') > 0, tx.id]; }""")
    check(T + 'save keeps billDetails; printed below remaining, above footer', r[0] == 'تحویل در دکان — گرنتی ۶ ماه' and r[1] and r[2], r[:3])
    r2 = await page.evaluate("""() => { var tx = {type:'فروش', currency:'AFN', items:[], totalAmount:0}; showSection('dashboard'); var h = generateProfessionalInvoiceHTML(tx, {}, {paperSize:'A4'}); return h.indexOf('bill-xdet') === -1; }""")
    check(T + 'no details → no row', r2, r2)
    # edit loads details; new bill clears
    await page.evaluate("(id) => editTransaction(id)", r[3]); await page.wait_for_timeout(1200)
    v = await page.evaluate("() => document.getElementById('sales-bill-details').value")
    await page.evaluate("() => { showSection('dashboard'); }"); await page.wait_for_timeout(300)
    await page.evaluate("() => showSalesForm()"); await page.wait_for_timeout(700)
    v2 = await page.evaluate("() => document.getElementById('sales-bill-details').value")
    nd = lambda x: x.translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹', '0123456789'))
    check(T + 'edit loads details; new bill is empty', nd(v) == nd('تحویل در دکان — گرنتی ۶ ماه') and v2 == '', [v, v2])
    # receipt saved from sales form isn't touched
    r3 = await page.evaluate("""() => { var p = db.getPersons()[0]; return db.saveTransaction({type:'دریافت', personId:p.id, currency:'AFN', amount:10}).data.billDetails === undefined; }""")
    check(T + 'other tx types untouched', r3, r3)
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def tabs(b):
    T = 'S-TAB '
    ctx, page, errs = await boot(b, 1300, path=PATHS['store'])
    await page.evaluate(SEEDD)
    out = {}
    for form, body, qty in [('sales-form', 'sales-items-body', '.item-quantity'), ('purchase-form', 'purchase-items-body', '.purchase-item-quantity')]:
        await page.evaluate("(f) => showSection(f)", form); await page.wait_for_timeout(800)
        loc = page.locator(f'#{body} input.product-search-input:visible').first
        await loc.click(); await page.keyboard.type('برنج'); await page.wait_for_timeout(500); await page.keyboard.press('Enter'); await page.wait_for_timeout(600)
        await page.focus(f'#{body} tr:first-child {qty}')
        seq = []
        for i in range(4):
            await page.keyboard.press('Tab'); await page.wait_for_timeout(120)
            seq.append(await page.evaluate("() => (document.activeElement.className||'').split(' ')[0]"))
        out[form] = seq
    check(T + 'purchase Tab like sale (qty → price → discount → next row)', out['sales-form'] == ['item-price', 'item-discount', 'product-search-input', 'item-quantity'] and out['purchase-form'] == ['purchase-item-price', 'purchase-item-discount', 'product-search-input', 'purchase-item-quantity'], out)
    # unit still editable by click
    await page.click('#purchase-items-body tr:first-child .purchase-item-unit'); await page.keyboard.press('End'); await page.keyboard.type('X')
    u = await page.evaluate("() => document.querySelector('#purchase-items-body tr:first-child .purchase-item-unit').value")
    check(T + 'purchase unit still editable by click', u.endswith('X'), u)
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def p2(b):
    T = 'S-P2 '
    ctx, page, errs = await boot(b, 1300, path=PATHS['store'])
    pid = await page.evaluate("() => db.saveProduct({name:'شکر', unit:'کیلو', salePriceAFN:100, purchasePriceAFN:80, salePrices:{AFN:100}, purchasePrices:{AFN:80}, salePrices2:{AFN:90}, stock:50}).data.id")
    await page.evaluate("() => { db.savePerson({name:'خریدار', category:'مشتری'}); showSection('sales-form'); }"); await page.wait_for_timeout(800)
    loc = page.locator('#sales-items-body input.product-search-input:visible').first
    await loc.click(); await page.keyboard.type('شکر'); await page.wait_for_timeout(500); await page.keyboard.press('Enter'); await page.wait_for_timeout(700)
    price = '#sales-items-body tr:first-child .item-price'
    await page.click(price); await page.wait_for_timeout(300)
    labels = await page.evaluate("() => [...document.querySelectorAll('#apx-psug button')].map(b=>b.textContent)")
    await page.evaluate("() => [...document.querySelectorAll('#apx-psug button')].find(b=>b.textContent.indexOf('قیمت فروش دوم')>=0).click()"); await page.wait_for_timeout(300)
    v0 = await page.evaluate("(s) => document.querySelector(s).value", price)
    await page.fill(price, '95'); await page.dispatch_event(price, 'input'); await page.wait_for_timeout(300)
    btn = await page.evaluate("() => { var b=document.querySelector('#sales-items-body tr:first-child .apx-setprice'); return b ? b.title : null; }")
    await page.evaluate("() => document.querySelector('#sales-items-body tr:first-child .apx-setprice').click()"); await page.wait_for_timeout(400)
    pr = await page.evaluate("(id) => { var p = db.getProducts().find(x=>x.id==id); return [p.salePrices.AFN, p.salePriceAFN, p.salePrices2.AFN]; }", pid)
    check(T + 'second price picked, edited and saved → product second price only', any('قیمت فروش دوم' in l for l in labels) and v0 == '90' and btn and 'دوم' in btn and pr == [100, 100, 95], [labels, v0, btn, pr])
    # manual price (not from second) still updates first price
    await page.fill(price, '120'); await page.evaluate("() => { var r=document.querySelector('#sales-items-body tr:first-child'); delete r.dataset.apxP2; }")
    await page.dispatch_event(price, 'input'); await page.wait_for_timeout(300)
    await page.evaluate("() => document.querySelector('#sales-items-body tr:first-child .apx-setprice').click()"); await page.wait_for_timeout(400)
    pr = await page.evaluate("(id) => { var p = db.getProducts().find(x=>x.id==id); return [p.salePrices.AFN, p.salePrices2.AFN]; }", pid)
    check(T + 'typed first price still updates first price', pr == [120, 95], pr)
    # product form shows new second price
    await page.evaluate("(id) => showProductForm(id)", pid); await page.wait_for_timeout(700)
    f = await page.evaluate("() => document.getElementById('product-sale-price2-base').value")
    check(T + 'product form shows second price 95', f == '95', f)
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def search(b, mod):
    T = mod[0].upper() + '-SRCH '
    ctx, page, errs = await boot(b, 1300, path=PATHS[mod])
    await page.evaluate(SEEDD)
    r = []
    for lst, inp in [('persons-list', 'global-search-persons'), ('products-list', 'global-search-products')]:
        await page.evaluate("(s) => showSection(s)", lst); await page.wait_for_timeout(500)
        await page.evaluate("(i) => { var e=document.getElementById(i); e.value='zzz'; }", inp)
        await page.evaluate("() => showSection('sales-form')"); await page.wait_for_timeout(500)
        await page.evaluate("(s) => showSection(s)", lst); await page.wait_for_timeout(500)
        a = await page.evaluate("(i) => document.getElementById(i).value", inp)
        # back from a child page keeps the search
        await page.evaluate("(i) => { document.getElementById(i).value='برنج'; }", inp)
        child = 'person-form' if lst == 'persons-list' else 'product-form'
        await page.evaluate("(s) => showSection(s)", child); await page.wait_for_timeout(400)
        await page.evaluate("(s) => showSection(s)", lst); await page.wait_for_timeout(400)
        c = await page.evaluate("(i) => document.getElementById(i).value", inp)
        r.append([a, c])
    # (پمپ خودش هنگامِ ورود به «ذخایر» جستجو را پاک می‌کند — رفتارِ قبلیِ همان ماژول)
    check(T + 'search reset when entering lists; kept when returning from own pages', r[0] == ['', 'برنج'] and r[1][0] == '' and (mod == 'pump' or r[1][1] == 'برنج'), r)
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def dash(b, mod, W):
    T = mod[0].upper() + ('M' if W < 600 else '') + '-DASH '
    ctx, page, errs = await boot(b, W, path=PATHS[mod])
    await page.evaluate(SEEDD)
    await page.evaluate("() => showSection('dashboard')"); await page.wait_for_timeout(1600)
    st = await page.evaluate("""() => [document.querySelectorAll('#dashboard .nd-card .apx-dc-x').length, document.querySelectorAll('#dashboard .nd-card:not([aria-hidden="true"])').length,
        document.querySelector('#nd-moves-body tr td').textContent, document.querySelectorAll('#nd-moves-body tr').length, document.documentElement.scrollWidth <= innerWidth + 1]""")
    check(T + 'every card has close; moves list 5 rows (2.1.17); no overflow', st[0] == st[1] and st[3] == 5 and 'برنج' in st[2] and st[4], st)
    # close fin + fx → colA empty, colB takes width
    w0 = await page.evaluate("() => Math.round(document.querySelector('#dashboard .nd-chart').getBoundingClientRect().width)")
    await page.evaluate("() => { document.querySelector('#dashboard .nd-fin .apx-dc-x').click(); document.querySelector('#dashboard .nd-fx .apx-dc-x').click(); }"); await page.wait_for_timeout(600)
    w1 = await page.evaluate("() => Math.round(document.querySelector('#dashboard .nd-chart').getBoundingClientRect().width)")
    hid = await page.evaluate("() => [getComputedStyle(document.querySelector('#dashboard .nd-fin')).display, JSON.parse(localStorage.getItem('apex-dash-hidden-cards')||'[]')]")
    check(T + 'closing cards hides them; neighbour grows', hid[0] == 'none' and sorted(hid[1]) == ['fin', 'fx'] and (w1 > w0 + 50 if W > 800 else True), [w0, w1, hid])
    # reload keeps closed
    await page.reload(); await page.wait_for_function('typeof window.showSection === "function" && !!window.__apexDashCards', timeout=40000); await page.wait_for_timeout(2500)
    await page.evaluate("() => showSection('dashboard')"); await page.wait_for_timeout(1200)
    k = await page.evaluate("() => getComputedStyle(document.querySelector('#dashboard .nd-fin')).display")
    # restore via kebab menu
    await page.click('#apx-dc-kebab'); await page.wait_for_timeout(300)
    items = await page.evaluate("() => [...document.querySelectorAll('#apx-dc-menu label')].map(l=>[l.textContent.trim(), l.querySelector('input').checked])")
    await page.click('#apx-dc-menu input[data-k="fin"]'); await page.wait_for_timeout(500)
    k2 = await page.evaluate("() => getComputedStyle(document.querySelector('#dashboard .nd-fin')).display")
    await page.click('#apx-dc-menu .apx-dc-all'); await page.wait_for_timeout(500)
    k3 = await page.evaluate("() => [getComputedStyle(document.querySelector('#dashboard .nd-fx')).display, JSON.parse(localStorage.getItem('apex-dash-hidden-cards')||'[]')]")
    titles = [x[0] for x in items]
    check(T + 'stays closed after reload; kebab menu restores', k == 'none' and ('وضعیت مالی', False) in [tuple(x) for x in items] and 'گردش محصولات' in titles and k2 != 'none' and k3[0] != 'none' and k3[1] == [], [k, items, k2, k3])
    # close all left cards → right takes full width (desktop)
    if W > 800:
        rw0 = await page.evaluate("() => Math.round(document.querySelector('#dashboard .nd-right').getBoundingClientRect().width)")
        await page.evaluate("() => ['recent','moves','lists'].forEach(k => apexDashCards.hide(k))"); await page.wait_for_timeout(600)
        rw1 = await page.evaluate("() => Math.round(document.querySelector('#dashboard .nd-right').getBoundingClientRect().width)")
        await page.evaluate("() => ['recent','moves','lists'].forEach(k => apexDashCards.show(k))")
        check(T + 'empty left column → right area fills', rw1 > rw0 + 200, [rw0, rw1])
    # moves row opens bill
    await page.evaluate("() => document.querySelector('#nd-moves-body tr').click()"); await page.wait_for_timeout(1000)
    act = await page.evaluate("() => [document.querySelector('.section.active').id, !!document.querySelector('#tx-detail.active, #jouya-pp-overlay, .tx-detail-modal, #transaction-detail-modal')]")
    check(T + 'moves row click opens the bill', act[0] != 'dashboard' or act[1], act)
    await page.screenshot(path=f'/tmp/t215_{mod}{W}_dash.png')
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def shell(b, W):
    T = ('M' if W < 600 else '') + 'APEX-PAGE '
    ctx = await b.new_context(service_workers='block', viewport={'width': W, 'height': 860}, is_mobile=W < 600, has_touch=W < 600)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    await pg.goto('http://127.0.0.1:8765/apex/index.html'); await pg.wait_for_selector('.apex-tabs', timeout=30000)
    await pg.click('.apex-tabs button[data-tab="register"]'); await pg.wait_for_timeout(300)
    await pg.fill('#r-pw', 'abc123'); await pg.click('[data-eye="r-pw"]'); t1 = await pg.evaluate("() => document.getElementById('r-pw').type")
    await pg.click('[data-eye="r-pw"]'); t2 = await pg.evaluate("() => document.getElementById('r-pw').type")
    hints = await pg.evaluate("() => document.querySelectorAll('.apex-hint').length")
    await pg.set_input_files('#r-logo', files=[{'name': 'l.png', 'mimeType': 'image/png', 'buffer': bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6300010000000500010d0a2db40000000049454e44ae426082')}])
    await pg.wait_for_timeout(400)
    pv = await pg.evaluate("() => [document.getElementById('r-logo-pv').classList.contains('on'), document.getElementById('r-logo-name').textContent]")
    await pg.click('#r-name'); await pg.keyboard.type('x'); await pg.keyboard.press('Enter')
    fo = await pg.evaluate("() => document.activeElement.id")
    ov = await pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1")
    check(T + 'register: eye toggle, hints, logo preview, Enter → next field, no overflow', t1 == 'text' and t2 == 'password' and hints == 2 and pv == [True, 'l.png'] and fo == 'r-biz' and ov, [t1, t2, hints, pv, fo, ov])
    await pg.click('.apex-tabs button[data-tab="login"]'); await pg.wait_for_timeout(300)
    await pg.click('#apex-another'); await pg.wait_for_timeout(200)
    m = await pg.evaluate("() => !!document.getElementById('apex-dev-info')")
    await pg.click('#apex-dev-ok'); m2 = await pg.evaluate("() => !!document.getElementById('apex-dev-info')")
    eye = await pg.evaluate("() => !!document.querySelector('[data-eye=\"l-pw\"]')")
    await pg.click('#apex-submit'); await pg.wait_for_timeout(200)
    e1 = await pg.evaluate("() => document.querySelector('.apex-err[data-for=\"l-email\"]').textContent")
    check(T + 'login: «دستگاهِ دیگر» info opens/closes, eye, validation', m and not m2 and eye and e1, [m, m2, eye, e1])
    await pg.screenshot(path=f'/tmp/t215_shell{W}.png', full_page=True)
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def main():
    # (2.1.6) «bill» با e2e_216_bill.py جایگزین شد (نوتِ بل زیرِ مهر و امضاء)؛ این‌جا فقط با نامِ صریح اجرا می‌شود
    which = sys.argv[1:] or ['tabs', 'p2', 'search', 'dash', 'shell']
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        jobs = []
        if 'bill' in which: jobs += [(bill, ('store',)), (bill, ('pump',)), (bill, ('store', 390))]
        if 'tabs' in which: jobs += [(tabs, ())]
        if 'p2' in which: jobs += [(p2, ())]
        if 'search' in which: jobs += [(search, ('store',)), (search, ('pump',))]
        if 'dash' in which: jobs += [(dash, ('store', 1366)), (dash, ('pump', 1366)), (dash, ('store', 390)), (dash, ('pump', 360))]
        if 'shell' in which: jobs += [(shell, (1280,)), (shell, (360,))]
        for fn, args in jobs:
            try: await fn(b, *args)
            except Exception as e: check(f'{fn.__name__}{args} crashed', False, repr(e)[:400])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
