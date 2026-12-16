# (APEX 2.1.8) سبک‌سازی: خروجیِ یکسان، کارِ کمتر
import os, asyncio, sys
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
async def run(b, mod):
    T = mod[0].upper() + '-PERF '
    ctx, page, errs = await boot(b, 1366, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("() => { var o=document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")
    r = await page.evaluate("""() => { var a = new Intl.NumberFormat('fa-IR'), b = new Intl.NumberFormat('fa-IR'), c = new Intl.NumberFormat('en-US', {maximumFractionDigits: 2});
        var sys = getNumberSystem(); var want = (sys === 'en' ? '1,234,567.5' : '۱٬۲۳۴٬۵۶۷٫۵');
        return [a === b, a instanceof Intl.NumberFormat, a.format(1234567.5), formatNumber(1234567.5) === want, c.format(3.14159), Intl.NumberFormat.supportedLocalesOf(['fa-IR']).length, window.Chart ? Chart.defaults.animation : 'nochart']; }""")
    check(T + 'Intl formatter reused, same output; chart animation off', r[0] and r[1] and r[2] == '۱٬۲۳۴٬۵۶۷٫۵' and r[3] and r[4] == '3.14' and r[5] == 1 and r[6] is False, r)
    # بخشی که در حالتِ پنهان پر شده، هنگامِ نمایش پیش از رسم فارسی می‌شود
    await page.evaluate("() => { if (typeof setNumberSystem === 'function') setNumberSystem('fa'); else localStorage.setItem('numberSystem', 'fa'); showSection('dashboard'); }"); await page.wait_for_timeout(500)
    got = await page.evaluate("""() => new Promise(function (res) {
        var sec = document.getElementById('persons-list'); var d = document.createElement('div'); d.id = 'apx-t-digits'; d.textContent = 'مبلغ ۱۲۳۴۵';
        sec.appendChild(d);
        setTimeout(function () {
            var hiddenVal = d.textContent;
            showSection('persons-list');
            requestAnimationFrame(function () { requestAnimationFrame(function () { res([hiddenVal, d.textContent]); }); });
        }, 1200);
    })""")
    check(T + 'hidden section not scanned; converted when shown (before next paint)', got[1] == 'مبلغ 12345', got)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in ['store', 'pump']:
            try: await run(b, m)
            except Exception as e: check(m + ' crashed', False, repr(e)[:400])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
