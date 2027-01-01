"""APEX 2.1.18 — امور مالی (تب‌ها در هدر)، سررسید (پیش‌فرضِ همین لحظه، فقط با تغییرِ کاربر ذخیره، آلارم)،
نوت/اطلاعات بیشتر با آیکن، قفلِ سبک + اثرِ انگشت همیشه، اشخاص/اجناس مطابقِ v9، و ساختِ حسابِ چندماژوله.
اجرا: سرورِ محلیِ ۸۷۶۵ روی خروجیِ build-web."""
import asyncio, os, sys, json
_HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", ""))

SEED = open(os.path.join(_HERE, 'e2e_2117_dash_rep.py'), encoding='utf-8').read().split('SEED = """')[1].split('"""')[0]

async def fin(b, mod, W, dark):
    T = 'FIN %s %d%s ' % (mod, W, 'd' if dark else '')
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("(d) => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); if (d) document.body.classList.add('dark-mode'); }", dark)
    await page.evaluate(SEED)
    await page.evaluate("""() => { db.saveCashbox({name:'میوند بانک', currency:'AFN', balance:0}); db.saveCashbox({name:'صرافی', currency:'USD', balance:0});
        var cb = db.getCashboxes()[0];
        if (db.saveExpense) { db.saveExpense({title:'کرایه دکان', category:'کرایه', amount:5000, currency:'AFN', date:'1405/09/20', cashboxId: cb.id}); db.saveExpense({title:'برق', category:'برق', amount:700, currency:'AFN', date:'1405/09/01', cashboxId: cb.id}); } }""")
    await page.evaluate("() => showSection('financial')"); await page.wait_for_timeout(900)
    st = await page.evaluate("""() => { var h = document.getElementById('apx-fh'); var a = document.querySelector('.section.active');
        return [!!h && a.contains(h), a.id, h && h.querySelector('.apx-fh-t').textContent, [].map.call(document.querySelectorAll('.apx-fh-tabs [aria-selected=true]'), x => x.textContent.trim()),
            getComputedStyle(document.querySelector('.apx-fh-tabs [aria-selected=true]')).backgroundColor, getComputedStyle(document.querySelector('#financial .financial-tabs-wrapper')).display,
            getComputedStyle(document.getElementById('fin-cashbox')).borderTopWidth,
            [].filter.call(document.querySelectorAll('.section.active .list-header-filter .filter-icon-btn'), x => x.offsetParent && /fa-bars|fa-filter/.test(x.innerHTML)).length]; }""")
    check(T + 'cashbox default; tabs inside header; orange active; old tabs hidden; no container; no sort/filter in header',
          st[0] and st[1] == 'financial' and st[2] == 'خزانه‌ها' and st[3] == ['خزانه‌ها'] and st[4] == 'rgb(255, 133, 47)' and st[5] == 'none' and st[6] == '0px' and st[7] == 0, st)
    pl = await page.evaluate("""() => { var t = document.getElementById('apx-fh-tabs'), h = document.getElementById('apx-fh'), bar = document.getElementById('apx-fh-tabbar');
        return [h.contains(t), !!bar && bar.contains(t), bar ? Math.round(bar.getBoundingClientRect().top - h.getBoundingClientRect().bottom) : null,
            bar && document.getElementById('apx-fbar-cash') ? !!(bar.compareDocumentPosition(document.getElementById('apx-fbar-cash')) & 4) : null]; }""")
    if W > 768: check(T + '(2.1.19) desktop/web: tabs below the header, above the filters', (not pl[0]) and pl[1] and abs(pl[2]) <= 2 and pl[3], pl)
    else: check(T + 'mobile: tabs stay in the header', pl[0], pl)
    # جستجو و فیلترِ خزانه‌ها
    # (2.1.35) موبایل: جستجوی خزانه‌ها در نوارِ «جستجو + دکمهٔ نارنجیِ +» زیرِ کارتِ موجودی
    # (2.1.38) کمپیوتر و ویب هم همان طرحِ اندروید (جستجوی زیرِ کارتِ موجودی)
    # (2.1.43) جستجوی خزانه‌ها در هدر (مثلِ دیگر تب‌ها) و «خزانه جدید» همان دکمهٔ شناور؛ نوارِ داخلِ صفحه پنهان
    QS = '#apx-fh-q'
    await page.fill(QS, 'میوند'); await page.wait_for_timeout(300)
    n = await page.evaluate("() => [].filter.call(document.querySelectorAll('#fin-cashbox .cash-box-card'), c => c.offsetParent).length")
    check(T + 'cashbox search filters cards', n == 1, n)
    ui = await page.evaluate("() => { var sr = document.getElementById('apx-tsrch'), q = document.getElementById('apx-fh-q'); return [!!document.querySelector('#apx-tsum .apx-ts-amt'), !!(q && q.getClientRects().length), getComputedStyle(document.querySelector('#fin-cashbox .fin-balance-bar')).display, !!document.querySelector('#fin-cashbox .apx-tc-ic'), sr ? getComputedStyle(sr).display : 'none', [].filter.call(document.querySelectorAll('#fab-add, #floating-add-btn'), e => e.getClientRects().length && getComputedStyle(e).display !== 'none').length]; }")
    if W <= 768:
        check(T + '(2.1.43) mobile treasury: summary card, search in header, floating add button, cards with icon', ui[0] and ui[1] and ui[2] == 'none' and ui[3] and ui[4] == 'none' and ui[5] >= 1, ui)
    else:
        check(T + '(2.1.43) desktop treasury: search in header, add button stays the floating one', ui[0] and ui[1] and ui[2] == 'none' and ui[3] and ui[4] == 'none' and ui[5] >= 1, ui)
    await page.fill(QS, ''); await page.wait_for_timeout(200)
    await page.select_option('#apx-fbar-cash [data-s="cur"]', 'USD'); await page.wait_for_timeout(200)
    n = await page.evaluate("() => [[].filter.call(document.querySelectorAll('#fin-cashbox .cash-box-card'), c => c.offsetParent).length, document.querySelector('#apx-fbar-cash .apx-lcount').textContent]")
    check(T + 'cashbox currency filter below header', n[0] == 1 and '1' in n[1], n)
    # تب‌ها
    for k, sec, title in [('employee-management', 'employee-management', 'کارمندان'), ('partners', 'apx-partners', 'شرکا و مضاربت'), ('expenses', 'expenses', 'مصارفات'), ('cashbox', 'financial', 'خزانه‌ها')]:
        await page.click('.apx-fh-tabs [data-k="%s"]' % k); await page.wait_for_timeout(700)
        r = await page.evaluate("""() => { var a = document.querySelector('.section.active'), h = document.getElementById('apx-fh');
            return [a.id, a.contains(h), h.querySelector('.apx-fh-t').textContent, document.getElementById('apx-fh-q').placeholder, [].map.call(document.querySelectorAll('.apx-fh-tabs [aria-selected=true]'), x => x.textContent.trim()),
                [].filter.call(a.querySelectorAll(':scope > .list-header-filter'), x => x.offsetParent).length, window.scrollY]; }""")
        check(T + 'tab ' + k + ': same header, title + search change, one header visible', r[0] == sec and r[1] and r[2] == title and r[4] == [title] and r[5] == 1, r)
    # مصارف: فیلترِ کتگوری و دوره زیرِ هدر + جستجوی هدر
    await page.click('.apx-fh-tabs [data-k="expenses"]'); await page.wait_for_timeout(800)
    e = await page.evaluate("""() => { var bar = document.getElementById('apx-fbar-exp'); var rows = () => [].filter.call(document.querySelectorAll('#expenses-table tbody tr.product-card-row'), r => r.style.display !== 'none' && (r.dataset.amount || r.cells.length > 1)).length;
        return [!!bar, !!bar && !!bar.querySelector('#filter-expense-category'), rows()]; }""")
    check(T + 'expenses filter bar (category, period, sort) below header', e[0] and e[1], e)
    if e[2] >= 2:
        await page.fill('#apx-fh-q', 'کرایه'); await page.wait_for_timeout(300)
        c = await page.evaluate("() => [].filter.call(document.querySelectorAll('#expenses-table tbody tr.product-card-row'), r => r.style.display !== 'none').length")
        check(T + 'expenses header search', c == 1, c)
        await page.fill('#apx-fh-q', ''); await page.wait_for_timeout(300)
        await page.click('#apx-fbar-exp [data-p="4"]'); await page.fill('#apx-fbar-exp .apx-from', '1405/09/15'); await page.fill('#apx-fbar-exp .apx-to', '1405/09/30')
        await page.click('#apx-fbar-exp .apx-ldate button[type=submit]'); await page.wait_for_timeout(300)
        c = await page.evaluate("() => [].filter.call(document.querySelectorAll('#expenses-table tbody tr.product-card-row'), r => r.style.display !== 'none').length")
        check(T + 'expenses date range', c == 1, c)
    # جستجوی هر تب جدا می‌ماند
    await page.click('.apx-fh-tabs [data-k="employee-management"]'); await page.wait_for_timeout(500)
    await page.fill('#apx-fh-q', 'زید'); await page.wait_for_timeout(200)
    await page.click('.apx-fh-tabs [data-k="cashbox"]'); await page.wait_for_timeout(500)
    q1 = await page.evaluate("() => document.getElementById('apx-fh-q').value")
    await page.click('.apx-fh-tabs [data-k="employee-management"]'); await page.wait_for_timeout(500)
    q2 = await page.evaluate("() => document.getElementById('apx-fh-q').value")
    check(T + 'each tab keeps its own search', q1 == '' and q2 == 'زید', [q1, q2])
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def forms(b, mod, W):
    T = 'FORM %s %d ' % (mod, W)
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("() => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")
    await page.evaluate(SEED)
    await page.evaluate("() => showSection('sales-form')"); await page.wait_for_timeout(1600)
    r = await page.evaluate("() => { var i = document.getElementById('apx-due-sales'); return [i.value, i.dataset.auto || '', /^\\d{4}\\/\\d{2}\\/\\d{2} \\d{1,2}:\\d{2}:\\d{2} (AM|PM)$/.test(i.value)]; }")
    check(T + 'due field shows now (date + time) by default', r[2] and r[1] == '1', r)
    if W > 768:
        pos = await page.evaluate("""() => { var w = document.getElementById('apx-due-sales-wrap'), row = w.parentNode; var a = w.getBoundingClientRect(), c = document.getElementById('sales-cash-afn').getBoundingClientRect();
            return [row.classList.contains('bill-receive-row'), Math.abs(a.top - c.top) < 30]; }""")
        check(T + 'due beside received + cashbox (desktop)', pos[0] and pos[1], pos)
        pos = await page.evaluate("""() => { showSection('receipt-form'); return new Promise(r => setTimeout(() => { var w = document.getElementById('apx-due-receipt-wrap'), s = document.getElementById('receipt-cashbox').closest('.bill-field') || document.getElementById('receipt-cashbox');
            var a = w.getBoundingClientRect(), c = s.getBoundingClientRect(); r([w.parentNode.className, Math.abs(a.top - c.top) < 30]); }, 1600)); }""")
        check(T + 'receipt due beside cashbox (desktop)', pos[1], pos)
        await page.evaluate("() => showSection('sales-form')"); await page.wait_for_timeout(600)
    # نوت / اطلاعات بیشتر: بدونِ عنوانِ داخلی و با آیکن
    r = await page.evaluate("""() => ['sales-notes', 'receipt-description'].map(id => { var t = document.getElementById(id); var f = t && (t.closest('.bill-field-textarea') || t.parentNode); var l = f && f.querySelector('.apx-nlbl');
        return [!!(f && f.querySelector('.apx-ta-ic')), !l || getComputedStyle(l).display === 'none']; })""")
    check(T + 'note / more-info fields: icon, no inner label', all(x[0] and x[1] for x in r), r)
    # ذخیره: پیش‌فرض ذخیره نمی‌شود؛ تغییرِ کاربر ذخیره می‌شود
    r = await page.evaluate("""() => { var f = window.__apxForm2118; var i = document.getElementById('apx-due-sales');
        var tx1 = {type:'فروش', amount: 1, totalAmount: 1, currency:'AFN', date:'1405/09/28', items: []}; db.saveTransaction(tx1);
        return new Promise(res => setTimeout(() => {   // هر ثبت یک کلیکِ جدا است
            i.value = '1405/10/05 9:00:00 AM'; i.dispatchEvent(new Event('input', {bubbles: true}));
            var tx2 = {type:'فروش', amount: 2, totalAmount: 2, currency:'AFN', date:'1405/09/28', items: []}; db.saveTransaction(tx2);
            res([tx1.dueDate || '', tx2.dueDate || '']); }, 50)); }""")
    check(T + 'untouched default not saved; edited due saved', r[0] == '' and r[1] == '1405/10/05 9:00:00 AM', r)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def alarm(b, mod):
    T = 'ALARM %s ' % mod
    ctx, page, errs = await boot(b, 1366, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("() => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")
    await page.evaluate("""() => { window.__beeps = 0; var C = window.AudioContext; window.AudioContext = function () { var c = new C(); var o = c.createOscillator.bind(c); c.createOscillator = function () { window.__beeps++; return o(); }; return c; };
        db.saveTransaction({type:'دریافت', personId: 1, personName:'تست', amount: 100, currency:'AFN', date:'1405/09/01', dueDate:'1405/09/02', items: []}); }""")
    await page.mouse.click(5, 300)   # کلیکِ کاربر → اجازهٔ صدا
    await page.evaluate("() => window.__apxDueRing.tick()"); await page.wait_for_timeout(600)
    a = await page.evaluate("() => [window.__apxDueRing.on(), window.__beeps]")
    check(T + 'unseen due reminder rings an alarm', a[0] and a[1] > 0, a)
    await page.evaluate("() => { if (typeof apexNotifOpen === 'function') apexNotifOpen(); else if (typeof apexAnnOpen === 'function') apexAnnOpen(); }"); await page.wait_for_timeout(800)
    await page.evaluate("() => window.__apxDueRing.tick()"); await page.wait_for_timeout(300)
    b2 = await page.evaluate("() => { var n = window.__beeps; return new Promise(r => setTimeout(() => { window.__apxDueRing.tick(); r([window.__apxDueRing.on(), window.__beeps - n]); }, 500)); }")
    check(T + 'alarm stops after the reminders are seen', (not b2[0]) and b2[1] == 0, b2)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def lock(b, mod, W):
    T = 'LOCK %s %d ' % (mod, W)
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("() => { localStorage.setItem('dbLockHash', _hashLockPass('1234')); localStorage.setItem('dbLockEnabled', '1'); }")
    await ctx.add_init_script("""(() => { window.__lkAt = null; var iv = setInterval(() => { var o = document.getElementById('app-lock-overlay'); if (o && o.style.display === 'flex') { window.__lkAt = window.__lkAt || {dcl: document.readyState, scripts: typeof showSection};   /* (2.1.20) قفلِ سبک پیش از برنامه، _tryUnlockApp موقتِ خودش را دارد */ clearInterval(iv); } }, 5); })()""")
    await page.reload(); await page.wait_for_timeout(3500)
    r = await page.evaluate("() => [window.__lkAt, document.getElementById('app-lock-overlay').style.display, !!(document.getElementById('apx-lk-bio') || document.getElementById('apx-gate-bio')) && !(document.getElementById('apx-lk-bio') || document.getElementById('apx-gate-bio')).hidden, !!document.getElementById('app-lock-input')]")
    check(T + 'lock appears before the heavy scripts; password + fingerprint both shown', r[0] and r[0]['scripts'] == 'undefined' and r[1] == 'flex' and r[2] and r[3], r)
    await page.evaluate("() => (document.getElementById('apx-gate-bio') || document.getElementById('apx-lk-bio')).click()"); await page.wait_for_timeout(500)
    m = await page.evaluate("() => document.getElementById('app-lock-error').textContent")
    check(T + 'fingerprint without sensor: clear message, password still works', len(m) > 10, m)
    await page.fill('#app-lock-input', '1234'); await page.evaluate("() => _tryUnlockApp()"); await page.wait_for_timeout(1500)
    check(T + 'password unlock', await page.evaluate("() => document.getElementById('app-lock-overlay').style.display") == 'none')
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

PSEED = """() => { var mk = function (o) { var r = db.saveProduct(o); return r && r.data; };
  mk({name:'برنج سیلا', code:'P-1', categoryMain:'خوراکه', unit:'بوری', minStock:5}); mk({name:'روغن پنجه', categoryMain:'خوراکه', unit:'قطی'}); mk({name:'صابون', categoryMain:'بهداشتی', unit:'عدد'});
  db.getPersons().forEach(function (p, i) { if (i % 2) { p.category = 'تامین کننده'; try { db.savePerson(p); } catch (e) {} } });
  loadProductsList(); loadPersonsList(); }"""
async def directory(b, mod, W, dark):
    T = 'DIR %s %d%s ' % (mod, W, 'd' if dark else '')
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("(d) => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); if (d) document.body.classList.add('dark-mode'); }", dark)
    await page.evaluate(SEED); await page.evaluate(PSEED)
    await page.evaluate("() => showSection('persons-list')"); await page.wait_for_timeout(1000)
    r = await page.evaluate("""() => { var s = document.getElementById('persons-list');
        var hdrBtns = [].filter.call(s.querySelectorAll('.list-header-filter .filter-icon-btn'), x => x.offsetParent && /fa-bars|fa-filter/.test(x.innerHTML)).length;
        var rows = [].filter.call(s.querySelectorAll('#persons-table tbody tr'), r => r.offsetParent && r.querySelector('.apx-dd'));
        var cnt = s.querySelector('.apx-dcount').textContent;
        var fm = document.getElementById('filter-menu-persons'), sm = document.getElementById('sort-menu-persons');
        return [hdrBtns, rows.length, cnt, !!fm && !!fm.closest('.apx-dbar') && s.querySelectorAll('.apx-dpills button').length >= 3, !!sm && !!sm.closest('.apx-dbar'),
            s.querySelectorAll('.apx-dm').length, rows.every(r => r.querySelector('.apx-dval') && r.querySelector('.apx-dtag')), document.documentElement.scrollWidth <= innerWidth + 1]; }""")
    check(T + 'persons: no sort/filter in header; compact type pills + sort + status checkboxes; ledger rows', r[0] == 0 and r[1] == 8 and '8' in r[2] and r[3] and r[4] and r[5] == 3 and r[6] and r[7], r)
    # کارتِ خلاصه → فیلتر
    tot = await page.evaluate("() => [].map.call(document.querySelectorAll('#persons-list .apx-dm'), b => b.querySelector('.apx-dmv').textContent)")
    await page.click('#persons-list .apx-dm[data-t="talab"]'); await page.click('#persons-list .apx-dm[data-t="z"]'); await page.wait_for_timeout(300)   # (2.1.20) تیک‌ها: فقط باقیداران روشن
    r2 = await page.evaluate("() => [[].filter.call(document.querySelectorAll('#persons-table tbody tr'), r => r.offsetParent).length, [].every.call(document.querySelectorAll('#persons-table tbody tr'), r => !r.offsetParent || r.querySelector('.apx-dd').getAttribute('data-apx-t') === 'baqi'), document.querySelector('#persons-list .apx-dreset').textContent]")
    check(T + 'summary card filters debtors; reset label', r2[0] > 0 and r2[0] < 8 and r2[1] and r2[2] == 'پاک کردن', [tot, r2])
    await page.click('#persons-list .apx-dreset'); await page.wait_for_timeout(500)
    n = await page.evaluate("() => [].filter.call(document.querySelectorAll('#persons-table tbody tr'), r => r.offsetParent).length")
    check(T + 'reset shows all', n == 8, n)
    # همان فیلترِ قبلی (نوع) هنوز کار می‌کند
    exp = await page.evaluate("() => db.getPersons().filter(p => p.category === 'تامین کننده').length")
    await page.click('#persons-list .apx-dpills button[data-v="supplier"]'); await page.wait_for_timeout(700)
    n2 = await page.evaluate("() => [].filter.call(document.querySelectorAll('#persons-table tbody tr'), r => r.offsetParent).length")
    check(T + 'existing type filter still works (type pills)', n2 == exp and 0 < n2 < 8, [n2, exp])
    await page.click('#persons-list .apx-dpills button[data-v="all"]'); await page.wait_for_timeout(500)
    # جستجو
    await page.fill('#global-search-persons', 'کریم'); await page.keyboard.up('m'); await page.wait_for_timeout(900)
    n3 = await page.evaluate("() => [].filter.call(document.querySelectorAll('#persons-table tbody tr'), r => r.offsetParent).length")
    check(T + 'header search still works', n3 == 1, n3)
    if mod == 'store':
        await page.evaluate("() => showSection('products-list')"); await page.wait_for_timeout(1000)
        p = await page.evaluate("""() => { var s = document.getElementById('products-list');
            var hdr = [].filter.call(s.querySelectorAll('.list-header-filter .filter-icon-btn'), x => x.offsetParent && /fa-bars|fa-filter/.test(x.innerHTML)).length;
            var wh = !!document.getElementById('warehouse-select-btn') && !!document.getElementById('warehouse-select-btn').offsetParent;
            var rows = [].filter.call(s.querySelectorAll('#products-table tbody tr'), r => r.offsetParent && r.querySelector('.apx-dd'));
            return [hdr, wh, rows.length, s.querySelectorAll('.apx-dm').length, !!document.getElementById('filter-stock-status').closest('.apx-dbar'), rows.every(r => r.querySelector('.apx-dval') && r.querySelector('.apx-dprice')),
                s.querySelector('.apx-dm[data-t=out] .apx-dmv').textContent.trim()]; }""")
        check(T + 'products: header keeps warehouse only; 3 status cards; filters below; ledger rows', p[0] == 0 and p[1] and p[2] == 3 and p[3] == 3 and p[4] and p[5] and p[6] == '3', p)
        await page.click('#products-list .apx-dm[data-t="out"]'); await page.wait_for_timeout(300)
        n4 = await page.evaluate("() => [].filter.call(document.querySelectorAll('#products-table tbody tr'), r => r.offsetParent).length")
        check(T + 'products status checkbox filters (out unticked → hidden)', n4 == 0, n4)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def signup(b):
    T = 'SIGNUP '
    ctx = await b.new_context(service_workers='block', viewport={'width': 1366, 'height': 900})
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)[:160]))
    BUNDLE = {'APEX-MULT-I000-CODE': [('pump', True, None), ('store', True, None)], 'APEX-STOR-ONLY-CODE': [('store', True, None)], 'APEX-PUMP-ONLY-CODE': [('pump', True, None)]}
    async def h(route):
        url = route.request.url; body = json.loads(route.request.post_data or '{}')
        if url.endswith('/rpc/apex_check_bundle'):
            mods = BUNDLE.get(body.get('p_code'), [])
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'valid': bool(mods), 'modules': [{'business_type': t, 'usable': u, 'error': e} for t, u, e in mods]} if mods else {'valid': False, 'error': 'not_found'}))
        if url.endswith('/rpc/apex_check_license'):
            c, t = body.get('p_code'), body.get('p_type')
            mods = BUNDLE.get(c)
            if not mods: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'valid': False, 'error': 'not_found'}))
            if t and t not in [m[0] for m in mods]: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'valid': False, 'error': 'wrong_type', 'business_type': mods[0][0]}))
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'valid': True, 'business_type': t}))
        return await route.fulfill(status=200, content_type='application/json', body='[]')
    await ctx.route('**/rest/v1/**', h)
    await page.goto('http://127.0.0.1:8765/apex/index.html'); await page.wait_for_timeout(2500)
    await page.evaluate("() => { window.__launched = []; window.__APEX.launch = function (t) { window.__launched.push([t, window.__APEX.handoff && window.__APEX.handoff.f && window.__APEX.handoff.f.code]); }; var t = document.querySelector('.apex-tabs [data-tab=register]'); if (t) t.click(); }")
    await page.wait_for_timeout(300)
    async def fill(code):
        for k, v in [('r-name', 'احمد'), ('r-biz', 'نمونه'), ('r-email', 'a@b.co'), ('r-pw', '123456'), ('r-pw2', '123456'), ('r-code', code)]:
            await page.fill('#' + k, v)
    async def reset():
        await page.evaluate("() => { window.__launched = []; window.__APEX.rawDel('__apex:pending_mods'); document.getElementById('apex-submit').disabled = false; }")
    r = await page.evaluate("() => [document.querySelector('.apex-types').getAttribute('role'), [].map.call(document.querySelectorAll('.apex-type[data-type]'), x => x.getAttribute('role')), !!document.querySelector('.apex-thint')]")
    check(T + 'module cards are multi-select (checkbox) with a hint', r[0] == 'group' and r[1] == ['checkbox'] * 4 and r[2], r)
    await page.click('.apex-type[data-type="store"]'); await page.click('.apex-type[data-type="pump"]')
    sel = await page.evaluate("() => [].map.call(document.querySelectorAll('.apex-type.sel'), x => x.getAttribute('data-type'))")
    check(T + 'both modules can be selected', sorted(sel) == ['pump', 'store'], sel)
    # ۱) کدِ چندماژوله برای هر دو
    await fill('apex-mult-i000-code'); await page.click('#apex-submit'); await page.wait_for_timeout(900)
    r = await page.evaluate("() => [window.__launched, JSON.parse(window.__APEX.rawGet('__apex:pending_mods') || 'null')]")
    check(T + 'bundle code + 2 modules: first launched, second pending with the same code', r[0] and r[0][0][1] == 'APEX-MULT-I000-CODE' and r[1] and len(r[1]['list']) == 1 and r[1]['list'][0]['type'] != r[0][0][0] and not r[1]['list'][0].get('code') and r[1]['code'] == 'APEX-MULT-I000-CODE', r)
    # ۲) کدِ یک‌ماژوله → کدِ جدا برای ماژولِ دیگر
    await reset(); await fill('APEX-STOR-ONLY-CODE'); await page.click('#apex-submit'); await page.wait_for_timeout(900)
    r = await page.evaluate("() => [!document.getElementById('apex-xcodes').hidden, !!document.getElementById('r-code-pump'), window.__launched.length]")
    check(T + 'single-module code: asks a separate code for the other module', r[0] and r[1] and r[2] == 0, r)
    await page.click('#apex-submit'); await page.wait_for_timeout(500)
    e = await page.evaluate("() => (document.querySelector('[data-for=\"r-code-pump\"]') || {}).textContent")
    check(T + 'missing second code → error, nothing launched', bool(e) and await page.evaluate("() => window.__launched.length") == 0, e)
    await page.fill('#r-code-pump', 'APEX-STOR-ONLY-CODE'); await page.click('#apex-submit'); await page.wait_for_timeout(900)
    e = await page.evaluate("() => [(document.querySelector('[data-for=\"r-code-pump\"]') || {}).textContent, window.__launched.length]")
    check(T + 'wrong module code for pump → clear error', 'استور' in e[0] or 'مخصوص' in e[0], e)
    await page.fill('#r-code-pump', 'apex-pump-only-code'); await page.click('#apex-submit'); await page.wait_for_timeout(900)
    r = await page.evaluate("() => [window.__launched, JSON.parse(window.__APEX.rawGet('__apex:pending_mods') || 'null')]")
    check(T + 'two codes: store launched with its code, pump pending with its own code', r[0] and r[0][0] == ['store', 'APEX-STOR-ONLY-CODE'] and r[1]['list'][0] == {'type': 'pump', 'name': 'نمونه', 'code': 'APEX-PUMP-ONLY-CODE'}, r)
    # ۳) یک ماژول: مثلِ قبل
    await reset(); await page.click('.apex-type[data-type="pump"]')
    await fill('APEX-STOR-ONLY-CODE'); await page.click('#apex-submit'); await page.wait_for_timeout(900)
    r = await page.evaluate("() => [window.__launched, window.__APEX.rawGet('__apex:pending_mods'), [].map.call(document.querySelectorAll('.apex-type.sel'), x => x.getAttribute('data-type'))]")
    check(T + 'one module selected: behaves as before (no pending)', r[0] and r[0][0][0] == 'store' and r[1] is None, r)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def pending_codes(b, mod):
    T = 'PENDING %s ' % mod
    ctx, page, errs = await boot(b, 1366, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("() => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")
    r = await page.evaluate("""(m) => { var B = window.APEX_BRIDGE; window.__rpc = [];
        B.session = function () { return {access_token:'x', workspaceId:'ws-1', email:'a@b.co'}; };
        B.rpc = function (fn, body) { window.__rpc.push([fn, body]);
            if (fn === 'apex_bootstrap_workspace') return Promise.resolve({ok:true, workspace_id:'ws-' + body.p_type, created:true});
            if (fn === 'claim_license') return Promise.resolve({ok:true});
            return Promise.resolve([]); };
        var other = m === 'store' ? 'pump' : 'store';
        B.rset(B.P + 'pending_mods', JSON.stringify({at: Date.now(), email:'a@b.co', code:'APEX-MAIN-CODE', list:[{type: other, name:'نمونه', code:'APEX-OTHER-CODE'}]}));
        window.APEX_PROFILE.processPending();
        return new Promise(res => setTimeout(() => res([window.__rpc, B.rget(B.P + 'pending_mods')]), 600)); }""", mod)
    claims = [x[1] for x in r[0] if x[0] == 'claim_license']
    check(T + 'pending module claimed with its own code', claims and claims[0]['p_code'] == 'APEX-OTHER-CODE' and r[1] is None, r)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def run():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # (2.1.26) ساختِ اکانت فقط یک برنامه می‌گیرد؛ برنامه‌های دیگر از پروفایل اضافه می‌شوند → e2e_2126_addapp.py
        # await signup(b)
        for mod in ['store', 'pump']:
            await pending_codes(b, mod)
            for W, dark in [(1366, False), (390, True)]:
                await fin(b, mod, W, dark)
                await forms(b, mod, W)
                await lock(b, mod, W)
                await directory(b, mod, W, dark)
            await alarm(b, mod)
        await b.close()
    print('PASS', len(OK), 'FAIL', len(BAD))
    for x in BAD: print('  ', x)

if __name__ == '__main__':
    asyncio.run(run())
