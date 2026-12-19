"""APEX 2.1.22 — جابه‌جاییِ روانِ بخش‌ها (بدونِ نمایشِ طرحِ قبلی)، فیلترهای بدونِ بریدگی در اندروید/موبایل،
سه‌نقطهٔ ورودی و خروجیِ جنس بدونِ بازشدنِ کارت، متنِ بزرگ‌ترِ ردیف‌ها در دسکتاپ، جستجوی اشخاص زیرِ عنوان در موبایل،
اسکرولِ APEX AI فقط داخلِ پنجره. اجرا: سرورِ محلیِ ۸۷۶۵ روی خروجیِ build-web."""
import asyncio, os, sys, json
_HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", ""))
SEED = open(os.path.join(_HERE, 'e2e_2117_dash_rep.py'), encoding='utf-8').read().split('SEED = """')[1].split('"""')[0]

FRAMES = """(z) => new Promise(res => {
    var log = [];
    function raw() { var s = document.querySelector('section.section.active'); if (!s) return -1;
        return [].filter.call(s.querySelectorAll('tbody .product-card, tbody .person-card, tbody .sales-card'), c => !c.classList.contains('apx-dd') && !c.classList.contains('apx-li') && !c.classList.contains('apx-fr')).length; }
    var n = 0; function f() { var s = document.querySelector('section.section.active'); log.push([s && s.id, raw(), s ? +getComputedStyle(s).opacity : 0]); if (++n < 14) requestAnimationFrame(f); else res(log); }
    setTimeout(() => { var b = [].find.call(document.querySelectorAll('.bottom-nav button, .nav-btn'), b => (b.getAttribute('onclick') || '').indexOf("'" + z + "'") >= 0); if (b) b.click(); else showSection(z); requestAnimationFrame(f); }, 20);
})"""

async def run(b, mod, W):
    T = '%s %d ' % (mod, W)
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.set_viewport_size({'width': W, 'height': 800})
    await page.evaluate("() => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); document.documentElement.setAttribute('data-jruntime', innerWidth < 600 ? 'android' : ''); }")
    await page.evaluate(SEED)
    await page.evaluate("() => { for (var i = 0; i < 30; i++) db.saveProduct({name: 'جنس ' + i, categoryMain: i % 2 ? 'خوراکه' : 'بهداشتی', unit: 'عدد'}); }")
    # ۱) جابه‌جایی
    bad = []
    pairs = [('persons-list', 'products-list'), ('products-list', 'persons-list'), ('dashboard', 'sales-list'), ('sales-list', 'receipts-list')]
    if mod == 'pump': pairs = [('dashboard', 'persons-list'), ('reports', 'persons-list'), ('dashboard', 'sales-list'), ('sales-list', 'receipts-list')]   # «ذخایر» طرحِ خودِ پمپ است
    for a, z in pairs:
        await page.evaluate("(a) => showSection(a)", a); await page.wait_for_timeout(900)
        fr = await page.evaluate(FRAMES, z)
        shown = [f for f in fr if f[0] == z]
        if not shown or any(f[1] > 0 for f in shown) or shown[0][2] < 0.5: bad.append([a, z, fr[:4]])
    check(T + 'switching sections: new rows already in the new design on the first frame; short fade (no blank)', not bad, bad)
    an = await page.evaluate("() => { var s = document.querySelector('section.section.active'); var c = getComputedStyle(s); return [c.animationName, c.animationDuration]; }")
    check(T + 'section entry animation is short and opacity-only', an[0] == 'apxSecIn' and float(an[1].rstrip('s')) <= 0.2, an)
    # ۲) فیلترها: متن کامل دیده شود
    clip = []
    for s in ['persons-list', 'products-list']:
        await page.evaluate("(s) => showSection(s)", s); await page.wait_for_timeout(600)
        r = await page.evaluate("""() => [].filter.call(document.querySelectorAll('section.section.active .apx-dbar select, section.section.active .apx-dbar button'), e => e.offsetParent).map(e => {
            var c = getComputedStyle(e); var inner = e.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom);
            return [e.tagName, (e.tagName === 'SELECT' ? e.options[e.selectedIndex].text : e.textContent).trim().slice(0, 14), Math.round(inner), Math.round(parseFloat(c.fontSize)), e.scrollWidth <= e.clientWidth + 2]; })""")
        clip += [x for x in r if x[2] < x[3] or not x[4]]
    check(T + 'filters/sort: text fully visible (no vertical/horizontal clipping)', not clip, clip)
    # ۳) ورودی و خروجی
    if mod == 'store':
        await page.evaluate("""() => { var p = db.getProducts()[0]; var cb = db.getCashboxes()[0], pe = db.getPersons()[0];
            for (var i = 0; i < 3; i++) db.saveTransaction({type: i % 2 ? 'فروش' : 'خرید', customerId: pe.id, personId: pe.id, customerName: pe.name, billNumber: 'BL-7' + i, date: '1405/09/1' + i, currency: 'AFN', totalAmount: 900, amount: 900, cashAfn: 900, cashboxId: cb.id, items: [{productId: p.id, productName: p.name, name: p.name, quantity: 2, unit: 'عدد', price: 450}]});
            showProductInOutList(p.id); window.__op = null; window.viewTransaction = function (id) { window.__op = id; }; }""")
        await page.wait_for_timeout(900)
        box = await page.evaluate("() => { var c = document.querySelectorAll('#product-inout-list .apx-li .apx-c5')[1]; var r = c.querySelector('.sales-card-kebab').getBoundingClientRect(), rc = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, Math.round(rc.width), Math.round(r.width)]; }")
        await page.mouse.move(box[0], box[1]); await page.wait_for_timeout(120); await page.mouse.click(box[0], box[1]); await page.wait_for_timeout(400)
        k = await page.evaluate("() => { var t = document.querySelector('.floating-action-toolbar'); return [window.__op, !!t, t ? t.textContent.trim() : '']; }")
        check(T + 'inout: kebab opens edit/delete without opening the transaction card; wider kebab cell', k[0] is None and k[1] and 'حذف' in k[2] and box[2] >= 34, [k, box])
        await page.mouse.move(5, 5); await page.wait_for_timeout(700)
        g = await page.evaluate("() => { var c = document.querySelector('#product-inout-list .apx-li'); var a = c.querySelector('.apx-c1').getBoundingClientRect(), b = c.querySelector('.apx-c2').getBoundingClientRect(); return [Math.round(a.width), Math.round(c.getBoundingClientRect().width)]; }")
        check(T + 'inout: bill/date moved closer to the name (narrower name column)', g[0] <= g[1] * 0.27, g)
    # ۴) دسکتاپ: متنِ بزرگ‌تر
    if W > 768:
        await page.evaluate("() => showSection('persons-list')"); await page.wait_for_timeout(600)
        fs = await page.evaluate("() => [parseFloat(getComputedStyle(document.querySelector('#persons-list .apx-did .person-card-name')).fontSize), parseFloat(getComputedStyle(document.querySelector('#persons-list .apx-dval bdi')).fontSize)]")
        check(T + 'desktop: list row text slightly larger', fs[0] == 15 and fs[1] == 16.5, fs)
    # ۵) موبایل: جستجوی اشخاص زیرِ عنوان
    if W < 600:
        await page.evaluate("() => showSection('persons-list')"); await page.wait_for_timeout(500)
        h = await page.evaluate("() => { var t = document.querySelector('#persons-list .section-title-in-filter').getBoundingClientRect(), q = document.getElementById('global-search-persons').getBoundingClientRect(); return [Math.round(t.bottom), Math.round(q.top), Math.round(q.width), innerWidth]; }")
        check(T + 'mobile: persons search on its own line below the title (like products)', h[1] >= h[0] - 2 and h[2] > h[3] * 0.8, h)
    # ۶) APEX AI: صفحهٔ پشت قفل
    await page.evaluate("() => { showSection('dashboard'); apexAI.open(); }"); await page.wait_for_timeout(300)
    l = await page.evaluate("() => [document.documentElement.classList.contains('apx-ai-open'), getComputedStyle(document.documentElement).overflowY, getComputedStyle(document.body).overflowY, getComputedStyle(document.getElementById('apx-ai-log')).overscrollBehaviorY]")
    await page.evaluate("() => apexAI.close()")
    l2 = await page.evaluate("() => document.documentElement.classList.contains('apx-ai-open')")
    check(T + 'APEX AI: background page locked while open, scroll stays inside; unlocked after close', l[0] and l[1] == 'hidden' and l[2] == 'hidden' and l[3] == 'contain' and not l2, [l, l2])
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mod in ['store', 'pump']:
            for W in [1366, 412, 360]: await run(b, mod, W)
        await b.close()
    print('PASS %d  FAIL %d' % (len(OK), len(BAD)))
    for x in BAD: print('FAIL', x)

asyncio.run(main())
