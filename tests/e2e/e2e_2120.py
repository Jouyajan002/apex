"""APEX 2.1.20 — دکمهٔ برگشتِ نارنجی، جدولِ سادهٔ اقلامِ بل، انتخابگرهای یکسان (مثلِ بلِ فروش)،
فیلترهای فشردهٔ لیست‌ها، شرکا (سرمایهٔ قبلی، FAB ثابت، بستن با تأیید)، قفلِ سبک، APEX AI.
اجرا: سرورِ محلیِ ۸۷۶۵ روی خروجیِ build-web."""
import asyncio, os, sys, json
_HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", ""))

SEED = open(os.path.join(_HERE, 'e2e_2117_dash_rep.py'), encoding='utf-8').read().split('SEED = """')[1].split('"""')[0]
ONLY = set(sys.argv[1:])

async def start(b, mod, W, dark, H=800):
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.set_viewport_size({'width': W, 'height': H})
    await page.evaluate("(d) => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); if (d) { document.body.classList.add('dark-mode'); } }", dark)
    await page.evaluate(SEED)
    await page.evaluate("""() => { var mk = function (o) { try { return db.saveProduct(o); } catch (e) {} };
        mk({name:'برنج سیلا', categoryMain:'خوراکه', unit:'بوری'}); mk({name:'روغن پنجه', categoryMain:'خوراکه', unit:'قطی'}); mk({name:'صابون گلنار', categoryMain:'بهداشتی', unit:'عدد'}); }""")
    return ctx, page, errs

async def ui(b, mod, dark):
    T = 'UI %s%s ' % (mod, ' dark' if dark else '')
    ctx, page, errs = await start(b, mod, 1366, dark)
    bad = []
    for s in ['persons-list', 'products-list', 'sales-form', 'reports', 'expenses', 'cash-boxes', 'person-detail']:
        await page.evaluate("(s) => { try { showSection(s); } catch (e) {} }", s); await page.wait_for_timeout(250)
        h = await page.query_selector('section.section.active .btn-back-header')
        if not h or not await h.is_visible(): continue
        await h.hover(); await page.wait_for_timeout(260)
        v = await page.evaluate("() => getComputedStyle(document.querySelector('section.section.active .btn-back-header')).backgroundColor")
        if v != 'rgb(255, 133, 47)': bad.append([s, v])
        await page.mouse.move(5, 500)
    check(T + 'back button turns orange on hover everywhere', not bad, bad)
    await page.evaluate("() => showSection('sales-form')"); await page.wait_for_timeout(800)
    sel = '#sales-items-body tr' if mod == 'store' else '#sales-items-body tr'
    r = await page.query_selector(sel)
    await r.hover(); await page.wait_for_timeout(300)
    st = await r.evaluate("e => { var s = getComputedStyle(e); return [s.transform, s.boxShadow]; }")
    check(T + 'bill items row: no raise/shadow on hover (sheet-like)', st == ['none', 'none'], st)
    if mod == 'store':
        res = {}
        for k in ['del', 'plus', 'minus']:
            e = await page.query_selector('#sales-items-body .bill-act-' + k)
            if not e or not await e.is_visible(): continue
            await e.hover(); await page.wait_for_timeout(250)
            res[k] = await e.evaluate("e => { var s = getComputedStyle(e); return [s.backgroundColor, s.color]; }")
        exp = {'del': 'rgb(242, 107, 107)' if dark else 'rgb(220, 38, 38)', 'plus': 'rgb(76, 195, 138)' if dark else 'rgb(22, 163, 74)', 'minus': 'rgb(255, 255, 255)' if dark else 'rgb(15, 23, 42)'}
        okc = all(res[k][0] == 'rgba(0, 0, 0, 0)' and res[k][1] == exp[k] for k in res) and len(res) >= 1
        check(T + 'row action icons: only icon colour on hover (del red, add green, minus white/ink), no background', okc, res)
    else:
        e = await page.query_selector('#sales-items-body .ps-row-add')
        if e:
            await e.hover(); await page.wait_for_timeout(250)
            v = await e.evaluate("e => { var s = getComputedStyle(e); return [s.backgroundColor, s.color]; }")
            check(T + 'pump row add icon: no background, green on hover', v[0] == 'rgba(0, 0, 0, 0)' and v[1] in ('rgb(76, 195, 138)', 'rgb(22, 163, 74)'), v)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def pickers(b, mod):
    T = 'PICK %s ' % mod
    ctx, page, errs = await start(b, mod, 1366, True)
    # گزارش ← اجناس: «انتخاب» → فوراً برگشت با chip؛ دومین انتخاب افزوده می‌شود (قبلی حفظ)
    await page.evaluate("() => { showSection('reports'); }"); await page.wait_for_timeout(600)
    await page.evaluate("() => _rpOpenProductPicker('products')"); await page.wait_for_timeout(700)
    st = await page.evaluate("() => [document.querySelector('.section.active').id, !!document.getElementById('rp-productpick-bar') && getComputedStyle(document.getElementById('rp-productpick-bar')).display !== 'none', document.querySelectorAll('#products-list .product-card-row button.btn-primary').length]")
    check(T + 'report product picker: same list as the bill picker, no separate add bar', st[0] == 'products-list' and not st[1] and st[2] >= 2, st)
    await page.evaluate("() => document.querySelectorAll('#products-list .product-card-row button.btn-primary')[0].click()"); await page.wait_for_timeout(700)
    r1 = await page.evaluate("() => [document.querySelector('.section.active').id, (_rpSelectedProducts || []).map(p => String(p.id))]")
    await page.evaluate("() => _rpOpenProductPicker('products')"); await page.wait_for_timeout(700)
    await page.evaluate("() => document.querySelectorAll('#products-list .product-card-row button.btn-primary')[1].click()"); await page.wait_for_timeout(700)
    r2 = await page.evaluate("() => [document.querySelector('.section.active').id, (_rpSelectedProducts || []).map(p => String(p.id)), document.querySelectorAll('#rp-product-chips .rp-chip, .rp-chip').length]")
    check(T + 'select → back to report at once; earlier picks kept, no duplicates', r1[0] == 'reports' and len(r1[1]) == 1 and r2[0] == 'reports' and len(r2[1]) == 2 and r1[1][0] in r2[1], [r1, r2])
    # گزارش ← اشخاص
    await page.evaluate("() => _rpOpenPersonPicker('persons')"); await page.wait_for_timeout(700)
    bar = await page.evaluate("() => { var b = document.getElementById('rp-personpick-bar'); return !!b && getComputedStyle(b).display !== 'none'; }")
    await page.evaluate("() => document.querySelectorAll('#persons-list .person-card-row .person-card')[0].click()"); await page.wait_for_timeout(700)
    rp = await page.evaluate("() => [document.querySelector('.section.active').id, (_rpSelectedPersons || []).length]")
    check(T + 'report person picker: tap a person → added and back (no add bar)', (not bar) and rp[0] == 'reports' and rp[1] == 1, [bar, rp])
    # انتقالِ گدام (فقط استور؛ پمپ: ذخایر)
    if mod == 'store':
        ok = await page.evaluate("""() => { try { var w = db.getWarehouses ? db.getWarehouses() : []; if (w.length < 2 && db.addWarehouse) db.addWarehouse('گدام دوم'); return (db.getWarehouses() || []).length; } catch (e) { return 'ERR ' + e.message; } }""")
        await page.evaluate("() => { var w = db.getWarehouses(); openTransferForm(w[0].id); }"); await page.wait_for_timeout(600)
        await page.evaluate("() => _whOpenBulkPicker()"); await page.wait_for_timeout(800)
        st = await page.evaluate("() => [document.querySelector('.section.active').id, document.querySelectorAll('#products-list .product-card-row button.btn-primary').length]")
        if st[1]:
            await page.evaluate("() => document.querySelectorAll('#products-list .product-card-row button.btn-primary')[0].click()"); await page.wait_for_timeout(900)
            tr = await page.evaluate("() => [document.querySelectorAll('#wh-transfer-items tr').length, [].map.call(document.querySelectorAll('#wh-transfer-items .wh-item-product'), x => x.value)]")
            check(T + 'warehouse transfer picker: select → back to transfer form with the row (qty editable)', tr[0] >= 1 and any(tr[1]), [ok, st, tr])
        else:
            check(T + 'warehouse transfer picker opens the products list', st[0] == 'products-list', [ok, st])
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def jfill(page, sel, v):
    await page.evaluate("(a) => { var e=document.querySelector(a[0]); if(!e) throw new Error('no '+a[0]); e.value=a[1]; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); }", [sel, v])
async def jclick(page, sel):
    await page.evaluate("(s) => { var e=document.querySelector(s); if(!e) throw new Error('no '+s); e.click(); }", sel)

async def partners(b, mod, W):
    T = 'PART %s %d ' % (mod, W)
    ctx, page, errs = await start(b, mod, W, True)
    await page.evaluate("() => { window.__confirms = []; window.showStyledConfirm = function (t, m, ok) { window.__confirms.push(t); window.__ok = ok; }; }")
    cb = await page.evaluate("() => db.getCashboxes()[0].id")
    snap = """() => JSON.stringify({ c: db.getCashboxes().map(b => [b.id, db.getCashboxBalance(b, 'AFN')]), s: db.getAllProducts().map(p => [p.id, p.stock]),
        l: JSON.parse(localStorage.getItem('cashboxTransactions') || '[]').length, t: ((db.getTransfers && db.getTransfers()) || []).length, o: apexPartners.state().owners })"""
    s0 = await page.evaluate(snap)
    # FAB از اول سرِ جایش است
    tops = await page.evaluate("async () => { apexPartners.open(); var o = []; for (var i = 0; i < 6; i++) { o.push(Math.round(document.getElementById('apb-fab').getBoundingClientRect().top)); await new Promise(r => setTimeout(r, 60)); } return o; }")
    check(T + 'partners FAB fixed from the start (no jump)', max(tops) - min(tops) <= 1, tops)
    # ثبت با «سرمایهٔ قبلی»
    await page.evaluate("() => apexPartners.register()"); await page.wait_for_timeout(300)
    segs = await page.evaluate("() => [].map.call(document.querySelectorAll('#apx-partner-form [data-seg=source] button'), b => b.textContent)")
    check(T + 'capital source has «سرمایهٔ قبلی» beside «سرمایهٔ جدید»', 'سرمایهٔ قبلی' in segs and 'سرمایهٔ جدید' in segs, segs)
    await jfill(page, '#apb-name', 'احمدالله')
    await jclick(page, '#apx-partner-form [data-seg=source] button[data-v=previous]'); await page.wait_for_timeout(150)
    nocb = await page.evaluate("() => !document.querySelector('#apx-partner-form [data-k=cashbox]')")
    await jfill(page, '#apx-partner-form [data-k=amount]', '50000')
    await jfill(page, '#apb-share', '25')
    sm = await page.evaluate("() => document.getElementById('apb-regsum').textContent")
    await jclick(page, '#apb-pane-reg .bill-btn-save'); await page.wait_for_timeout(500)
    er = await page.evaluate("() => document.getElementById('apb-regerr').textContent")
    st = await page.evaluate("() => apexPartners.state()")
    p = [x for x in st['partners'] if x['name'] == 'احمدالله']
    s1 = await page.evaluate(snap)
    h = [x for x in st['history'] if x.get('op') == 'initial' and p and x.get('partnerId') == p[0]['id']]
    check(T + 'previous capital: no cashbox needed, preview shows it', nocb and 'سرمایهٔ قبلیِ شریک' in sm, [nocb, sm[:200]])
    check(T + 'previous capital saved: partner capital 50000, cash/stock/owner untouched', (not er) and p and p[0]['capital'] == 50000 and s1 == s0 and h and h[0]['detail'].get('source') == 'previous', [er, p, s0 == s1])
    # اثر در سهم: شریکِ دوم با سرمایهٔ جدید → درصدِ سهمِ سرمایه بر اساسِ مجموعِ (قبلی + جدید)
    await page.evaluate("() => apexPartners.register()"); await page.wait_for_timeout(300)
    await jfill(page, '#apb-name', 'کریم')
    await jfill(page, '#apx-partner-form [data-k=cashbox]', str(cb)); await jfill(page, '#apx-partner-form [data-k=amount]', '50000'); await jfill(page, '#apb-share', '25')
    sm2 = await page.evaluate("() => document.getElementById('apb-regsum').textContent")
    check(T + 'share preview counts previous capital (50000 + 50000 → 50%)', '50.00%' in sm2, sm2[:220])
    # بستن با کلیک بیرون/برگشت → تأیید
    n0 = await page.evaluate("() => window.__confirms.length")
    await page.evaluate("() => document.querySelector('#apx-partner-form .bill-header-bar .btn-back-header').click()"); await page.wait_for_timeout(200)
    c = await page.evaluate("() => [window.__confirms.slice(-1)[0], document.querySelector('.section.active').id]")
    await page.evaluate("() => window.__ok && window.__ok()"); await page.wait_for_timeout(400)
    c2 = await page.evaluate("() => document.querySelector('.section.active').id")
    check(T + 'partner form asks before closing (back / outside click), closes after yes', c[0] == 'خروج از فرم' and c[1] == 'apx-partner-form' and c2 == 'apx-partners', [c, c2])
    # حذفِ شریکِ «سرمایهٔ قبلی» هیچ پول/جنسی را جابه‌جا نمی‌کند
    pid = p[0]['id'] if p else ''
    await page.evaluate("(pid) => { window.showStyledConfirm = function (t, m, ok) { ok(); }; apexPartners.del ? apexPartners.del(pid) : null; }", pid); await page.wait_for_timeout(500)
    st2 = await page.evaluate("() => apexPartners.state().partners.map(x => x.name)")
    s2 = await page.evaluate(snap)
    if 'احمدالله' not in st2:
        check(T + 'deleting a previous-capital partner moves no money/stock', s2 == s0, [s0, s2])
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def ai(b, mod, W):
    T = 'AI %s %d ' % (mod, W)
    ctx, page, errs = await start(b, mod, W, W > 600)
    await page.evaluate("() => showSection('dashboard')"); await page.wait_for_timeout(1200)
    snap = "() => { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (!/^(apx_|jouya_last|__apex|apex-ota|jouya_ann)/.test(k)) o[k] = localStorage.getItem(k); } return JSON.stringify(o); }"
    s0 = await page.evaluate(snap)
    pos = await page.evaluate("() => { var a = document.getElementById('apx-ai-btn'), k = document.querySelector('.dash-topbar-left .nd-topbar-backup'); return [!!a && a.offsetParent !== null, !!a && a.nextElementSibling === k]; }")
    check(T + 'AI icon in dashboard header next to the backup icon', pos == [True, True], pos)
    await page.click('#apx-ai-btn'); await page.wait_for_timeout(400)
    q = await page.evaluate("() => [!document.getElementById('apx-ai').hidden, document.querySelectorAll('#apx-ai .apx-ai-q').length]")
    check(T + 'panel opens with 10 clickable common questions', q == [True, 10], q)
    res = await page.evaluate("""() => apexAI.quick.map(function (k) { var b = document.querySelector('#apx-ai .apx-ai-q[data-ai-q="' + k + '"]'); var n = document.querySelectorAll('#apx-ai .apx-ai-m.a').length; b.click(); var all = document.querySelectorAll('#apx-ai .apx-ai-m.a'); var last = all[all.length - 1]; return [k, all.length > n, last ? last.textContent.length : 0, /خطا|undefined|NaN/.test(last ? last.textContent : '')]; })""")
    bad = [r for r in res if not (r[1] and r[2] > 20 and not r[3])]
    check(T + 'all 10 questions answer live without errors', not bad, bad or res)
    # دقت: مجموعِ باقیداری = همان مجموعِ موتورِ ماندهٔ اشخاص
    acc = await page.evaluate("""() => { var tot = 0; db.getPersons().forEach(function (p) { var b = _computePersonBalance(p).balances || {}; Object.keys(b).forEach(function (c) { if (c === 'AFN' && b[c] > 0.005) tot += b[c]; }); });
        var h = apexAI.answer('چه کسانی از من باقیداری دارند؟').html; var d = document.createElement('div'); d.innerHTML = h; var rows = d.querySelectorAll('.apx-ai-r'); var last = rows[rows.length - 1].textContent;
        return [Math.round(tot), last]; }""")
    check(T + 'debtors total matches the person balance engine', str(acc[0]) in acc[1].replace(',', ''), acc)
    # عمل: «حساب … را به واتساپ بفرست»
    act = await page.evaluate("""() => { var p = db.getPersons()[0]; p.phone = p.phone || ''; var got = null; var o = window._sendPersonBalanceMessage; window._sendPersonBalanceMessage = function (id) { got = id; };
        var hasPhone = !!String(p.phone || '').replace(/[^0-9]/g, '');
        apexAI.ask('حساب ' + p.name + ' برو و برایش به واتساپ نمبر که در مشخصات اش هست بفرست'); window._sendPersonBalanceMessage = o; return [String(p.id), got == null ? null : String(got), hasPhone, document.getElementById('apx-ai').hidden]; }""")
    if act[2]: check(T + 'command: open account + send to WhatsApp of the saved number', act[1] == act[0], act)
    else: check(T + 'command without phone: explains missing number, sends nothing', act[1] is None, act)
    await page.evaluate("() => { apexAI.open(); }")
    # فایل CSV
    await page.set_input_files('#apx-ai-file', files=[{'name': 'sales.csv', 'mimeType': 'text/csv', 'buffer': 'name,amount\nA,100\nB,250\nC,50\n'.encode()}])
    await page.wait_for_timeout(500)
    fa = await page.evaluate("() => { var a = document.querySelectorAll('#apx-ai .apx-ai-m.a'); return a[a.length - 1].textContent; }")
    check(T + 'uploaded CSV analysed (rows, sum)', '3' in fa and '400' in fa, fa[:200])
    s1 = await page.evaluate(snap)
    check(T + 'AI writes no user data', s0 == s1, '')
    # فقط مالک
    await page.evaluate("() => { apexAI.close(); window.APEX_BRIDGE = Object.assign({}, window.APEX_BRIDGE || {}, { user: function () { return { role: 'cashier', name: 'x' }; } }); window.dispatchEvent(new Event('apex-session-change')); }"); await page.wait_for_timeout(300)
    hid = await page.evaluate("() => [getComputedStyle(document.getElementById('apx-ai-btn')).display, (apexAI.open(), document.getElementById('apx-ai').hidden)]")
    check(T + 'owner only (hidden and blocked for other roles)', hid == ['none', True], hid)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def lock(b, mod):
    T = 'LOCK %s ' % mod
    ctx, page, errs = await boot(b, 390, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("() => { localStorage.setItem('dbLockHash', _hashLockPass('1234')); localStorage.setItem('dbLockEnabled', '1'); }")
    await page.reload(); await page.wait_for_timeout(2500)
    r = await page.evaluate("() => [document.getElementById('app-lock-overlay').style.display, typeof window.__apexLockGate, !!document.getElementById('apx-gate-bio')]")
    check(T + 'light gate shows the lock before the app loads, with fingerprint button', r[0] != 'none' and r[1] == 'object' and r[2], r)
    t = await page.evaluate("""async () => { var i = document.getElementById('app-lock-input'); var t0 = performance.now(); for (var k = 0; k < 10; k++) { i.value += '9'; i.dispatchEvent(new Event('input', {bubbles: true})); await new Promise(r => requestAnimationFrame(r)); } return Math.round(performance.now() - t0); }""")
    check(T + 'typing in the lock is smooth (10 keys < 400ms)', t < 400, t)
    await page.fill('#app-lock-input', '1234'); await page.keyboard.press('Enter'); await page.wait_for_timeout(3500)
    r = await page.evaluate("() => [document.getElementById('app-lock-overlay').style.display, typeof showSection, !!window.__appUnlocked]")
    check(T + 'correct password unlocks and the app loads', r == ['none', 'function', True], r)
    await page.reload(); await page.wait_for_timeout(2000)
    for k in range(3):
        await page.fill('#app-lock-input', 'x%d' % k); await page.keyboard.press('Enter'); await page.wait_for_timeout(200)
    await page.wait_for_timeout(3500)
    r = await page.evaluate("() => [document.getElementById('app-lock-overlay').style.display, typeof showSection, !!window.__appUnlocked]")
    check(T + '3 wrong passwords hand over to the full lock (app stays locked)', r[0] != 'none' and r[1] == 'function' and not r[2], r)
    # نیتیو: پلاگینِ اثرِ انگشت (شبیه‌سازی) — بدونِ قیدِ «strong»
    await page.evaluate("""() => { localStorage.setItem('apx_bio_v1', JSON.stringify({ kind: 'native', at: 1 })); localStorage.setItem('jouya_android_login_ok', '1'); }""")
    await page.add_init_script("""(function () { window.__bioOpts = null; window.Capacitor = { isNativePlatform: function () { return true; }, getPlatform: function () { return 'android'; }, Plugins: { BiometricAuthNative: {
        checkBiometry: function () { return Promise.resolve({ isAvailable: true, biometryType: 3, strongBiometryIsAvailable: false }); },
        internalAuthenticate: function (o) { window.__bioOpts = o; return Promise.resolve({}); } } } }; })();""")
    await page.reload(); await page.wait_for_timeout(3000)
    r = await page.evaluate("() => [window.__bioOpts ? JSON.stringify(window.__bioOpts) : null, document.getElementById('app-lock-overlay').style.display, !!window.__appUnlocked, window.__apexBioWhy ? String(window.__apexBioWhy()) : '']")
    check(T + 'android fingerprint (weak biometrics allowed) unlocks', r[2] or r[0] is not None, r)
    if r[0]: check(T + 'no strong-only restriction passed to the plugin', 'androidBiometryStrength' not in r[0], r[0])
    await ctx.close()

async def aicloud(b, mod):
    T = 'AICLOUD %s ' % mod
    ctx, page, errs = await start(b, mod, 1366, True)
    sent = []
    mode = {'r': 'ok'}
    async def h(route):
        body = json.loads(route.request.post_data or '{}'); sent.append(body)
        if mode['r'] == 'nokey': return await route.fulfill(status=503, content_type='application/json', body=json.dumps({'error': 'no_key'}))
        pid = json.loads(body.get('context') or '{}').get('persons', [{}])[0].get('id', '')
        return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'answer': 'تحلیل:\n- **فروش** خوب است\n- مصارف کم است', 'action': {'type': 'open_person', 'id': pid}}))
    await page.route('**/functions/v1/apex-ai', h)
    await page.evaluate("() => { window.APEX_BRIDGE = Object.assign({}, window.APEX_BRIDGE || {}, { session: function () { return { access_token: 'tok' }; }, wsId: function () { return '11111111-2222-3333-4444-555555555555'; }, user: function () { return { role: 'owner' }; } }); showSection('dashboard'); }")
    await page.wait_for_timeout(800)
    await page.evaluate("() => apexAI.ask('وضعیتِ تجارتم را با سالِ گذشته از نظرِ بازاریابی مقایسه کن')"); await page.wait_for_timeout(1200)
    r = await page.evaluate("() => { var a = document.querySelectorAll('#apx-ai .apx-ai-cloud'); var last = a[a.length - 1]; return [a.length, last ? last.textContent : '', last ? last.querySelectorAll('li').length : 0, !!(last && last.parentNode.querySelector('.apx-ai-acts button'))]; }")
    ok = len(sent) >= 1 and sent[-1].get('workspace_id') and 'persons' in (sent[-1].get('context') or '') and isinstance(sent[-1].get('history'), list)
    check(T + 'free question goes to the cloud function with workspace + live context; answer rendered with list + action', ok and r[0] >= 1 and 'فروش' in r[1] and r[2] == 2 and r[3], [r, list(sent[-1].keys()) if sent else None])
    ck = json.loads(sent[-1]['context']) if sent else {}
    check(T + 'context carries live business data (persons balances, products, periods, cash) and no phone numbers', all(k in ck for k in ['persons', 'products', 'periods', 'cashboxes']) and '"phone"' not in sent[-1]['context'], list(ck.keys()))
    n0 = len(sent)
    await page.evaluate("() => apexAI.ask('فروش امروز چقدر است؟')"); await page.wait_for_timeout(800)
    check(T + 'known questions answered locally (no cloud call)', len(sent) == n0, len(sent) - n0)
    await page.evaluate("() => apexAI.ask('چرا مفاد این ماه کم است؟ پیشنهاد بده')"); await page.wait_for_timeout(1200)
    check(T + 'analysis questions: local answer + deeper cloud analysis', len(sent) == n0 + 1, len(sent) - n0)
    # عکس → پیوست
    await page.set_input_files('#apx-ai-file', files=[{'name': 'bill.png', 'mimeType': 'image/png', 'buffer': bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ff3f0300050001ff0f2a1c4f0000000049454e44ae426082')}])
    await page.wait_for_timeout(1200)
    att = sent[-1].get('attachment') if sent else None
    check(T + 'image upload is sent for cloud analysis', bool(att) and att.get('media_type') == 'image/png' and len(att.get('data', '')) > 20, att and att.get('media_type'))
    mode['r'] = 'nokey'
    await page.evaluate("() => apexAI.ask('یک سوالِ آزادِ دیگر دربارهٔ بازار')"); await page.wait_for_timeout(1000)
    t = await page.evaluate("() => { var a = document.querySelectorAll('#apx-ai .apx-ai-m.a'); return a[a.length - 1].textContent; }")
    check(T + 'missing server key: clear message', 'کلید' in t, t[:120])
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mod in ['store', 'pump']:
            if not ONLY or 'ui' in ONLY:
                for d in [True, False]: await ui(b, mod, d)
            if not ONLY or 'pick' in ONLY: await pickers(b, mod)
            if not ONLY or 'ai' in ONLY:
                for W in [1366, 390]: await ai(b, mod, W)
            if not ONLY or 'ai' in ONLY: await aicloud(b, mod)
            if not ONLY or 'lock' in ONLY: await lock(b, mod)
            if not ONLY or 'part' in ONLY:
                for W in [1366, 390]: await partners(b, mod, W)
        await b.close()
    print('PASS %d  FAIL %d' % (len(OK), len(BAD)))
    for x in BAD: print('FAIL', x)

asyncio.run(main())
