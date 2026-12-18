# (APEX 2.1.15) فاز ۲: طرحِ داشبورد، امور مالی و گزارش‌ها (v9) — فقط ظاهر؛ همهٔ دکمه‌ها همان کار را می‌کنند
import os, asyncio, sys
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
SEED = open(os.path.join(_HERE, 'e2e_2114_p1.py')).read().split('SEED = """')[1].split('"""')[0]
async def run(b, mod, W, dark):
    T = mod[0].upper() + str(W) + ('d' if dark else '') + '-P2 '
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("(d) => { var o=document.getElementById('auth-screen-overlay'); if (o) o.remove(); if (d) document.body.classList.add('dark-mode'); }", dark)
    await page.evaluate(SEED); await page.evaluate("() => showSection('dashboard')"); await page.wait_for_timeout(1500)
    # آخرین معاملات → ردیف‌های فهرست، کلیک همان viewTransaction
    rl = await page.evaluate("() => [].filter.call(document.querySelectorAll('#dashboard .nd-recent .apx-lr'), x => x.getClientRects().length).map(x => x.textContent.replace(/\\s+/g,' ').trim())")
    check(T + 'recent transactions shown as list rows', len(rl) == 3 and 'اجمل برقی' in rl[0], rl)
    tbl = await page.evaluate("() => { var t = document.querySelector('#dashboard .nd-recent table'); return t && !t.getClientRects().length; }")
    check(T + 'old table hidden (kept for its click handlers)', tbl, tbl)
    await page.evaluate("() => { window.__vt = []; var f = window.viewTransaction; window.viewTransaction = function (id) { window.__vt.push(String(id)); }; window.__vtOrig = f; }")
    await page.evaluate("() => document.querySelector('#dashboard .nd-recent .apx-lr').click()"); await page.wait_for_timeout(200)
    vt = await page.evaluate("() => { var r = window.__vt.slice(); window.viewTransaction = window.__vtOrig; return [r, String(db.getTransactions().slice(-1)[0].id)]; }")
    check(T + 'row click opens the same transaction', len(vt[0]) == 1 and vt[0][0] == vt[1], vt)
    # بعد از ثبتِ تازه، فهرست تازه می‌شود
    await page.evaluate("() => { var p = db.getPersons()[0]; db.saveTransaction({type:'خرید', personId:p.id, supplierName:'شرکت آریا', billNumber:'PUR-9', date:'1405/09/27', currency:'AFN', totalAmount:100, amount:100, items:[]}); if (typeof updateDashboard === 'function') updateDashboard(); else showSection('dashboard'); }"); await page.wait_for_timeout(1200)
    n = await page.evaluate("() => document.querySelectorAll('#dashboard .nd-recent .apx-lr').length")
    check(T + 'list rows follow dashboard refresh', n >= 3, n)
    # دسترسیِ سریع: نام‌ها سالم (بیش از ۲ سطر نمی‌شوند) و دکمه همان تابع را صدا می‌زند
    qa = await page.evaluate("() => [].filter.call(document.querySelectorAll('#dashboard .nd-qa'), x => x.getClientRects().length).map(x => { var s = x.querySelector('span'); var lh = parseFloat(getComputedStyle(s).lineHeight) || 18; return Math.round(s.getBoundingClientRect().height / lh); })")
    check(T + 'shortcut labels not broken (<=2 lines)', len(qa) >= 8 and max(qa) <= 2, qa)
    oc = await page.evaluate("() => document.querySelector('#dashboard .nd-qa').getAttribute('onclick')")
    check(T + 'shortcut keeps its action', oc and 'Form' in oc, oc)
    # انتخابِ ماژول: یک ماژول → پنهان؛ دو ماژول → دیده می‌شود
    sel = await page.evaluate("() => !!document.getElementById('apx-modpick')")
    check(T + 'single-module account: no module picker', not sel, sel)
    await page.evaluate("() => { window.APEX_PROFILE = { businesses: function () { return [{type:'store', title:'اپیکس استور منیجر'}, {type:'pump', title:'اپیکس پمپ استیشن'}]; }, switchTo: function (t) { window.__sw = t; } }; window.__apxDash.modPick(); }")
    mp = await page.evaluate("() => { var s = document.getElementById('apx-modpick'); if (!s) return null; s.value = s.options[0].value === (window.APEX_BRIDGE||{}).module ? s.options[1].value : s.options[0].value; s.dispatchEvent(new Event('change')); return [s.options.length, window.__sw]; }")
    check(T + 'multi-module account: picker shows and switches', mp and mp[0] == 2 and mp[1] in ('store', 'pump'), mp)
    # امور مالی: کارت‌ها و دکمه‌ها همان
    await page.evaluate("() => showSection('financial')"); await page.wait_for_timeout(700)
    fin = await page.evaluate("() => [document.querySelectorAll('#cash-boxes-list .fin-cb-card').length, (document.getElementById('total-cash-afn')||{}).textContent, (document.querySelector('.fin-transfer-btn')||{}).getAttribute && document.querySelector('.fin-transfer-btn').getAttribute('onclick')]")
    check(T + 'finance vault cards and transfer button intact', fin[0] >= 1 and fin[1] and 'openCurrencyConversion' in (fin[2] or ''), fin)
    # گزارش‌ها: دکمه‌های ارز کار می‌کنند
    await page.evaluate("() => showSection('reports')"); await page.wait_for_timeout(800)
    await page.click('#reports .rp-cur-btn[data-mode="base"]'); await page.wait_for_timeout(300)
    cm = await page.evaluate("() => [document.getElementById('rp-cur-mode').value, document.querySelector('#reports .rp-cur-btn.active').getAttribute('data-mode')]")
    check(T + 'report currency switch works', cm == ['base', 'base'], cm)
    rows = await page.evaluate("() => { var b = document.querySelector('#reports .rp-cur-box'); var t = [].map.call(b.querySelectorAll('.rp-cur-btn'), x => Math.round(x.getBoundingClientRect().top)); return new Set(t).size; }")
    check(T + 'currency buttons in one row', rows == 1, rows)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mod, W, dark in [('store', 1366, False), ('store', 390, True), ('pump', 390, False), ('pump', 1366, True), ('store', 340, False)]:
            await run(b, mod, W, dark)
        await b.close()
    print('PASS', len(OK) if isinstance(OK, list) else OK, 'FAIL', len(BAD) if isinstance(BAD, list) else BAD, BAD)
asyncio.run(main())
