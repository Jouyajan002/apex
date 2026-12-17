# (APEX 2.1.12) تقویمِ تاریخ و ساعت: ساعت/دقیقهٔ دستی، رنگِ تم، سررسیدِ ساعت‌دار، تاریخ/ساعتِ سرِ داشبورد
import os, asyncio, sys, re
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
OPEN = "(id) => document.querySelector('[onclick*=\"openDualCalendarPicker(\\'' + id + '\\'\"]').click()"
async def run(b, mod, W, dark):
    T = mod[0].upper() + str(W) + ('d' if dark else '') + '-DTP '
    ctx, page, errs = await boot(b, W, path='/apex/index.html?apex_module=' + mod)
    await page.evaluate("(d) => { var o=document.getElementById('auth-screen-overlay'); if (o) o.remove(); if (d) document.body.classList.add('dark-mode'); showSection('sales-form'); }", dark)
    await page.wait_for_timeout(600)
    # بدونِ دست‌زدن به ساعت: مثلِ قبل (ساعتِ همین لحظه با ثانیه)
    await page.evaluate(OPEN, 'sales-date'); await page.wait_for_timeout(300)
    bar = await page.evaluate("() => !!document.querySelector('#_dual_cal_overlay .apx-dt-h') && !!document.querySelector('#_dual_cal_overlay .apx-dt-m')")
    check(T + 'hour/minute inputs in picker', bar, bar)
    await page.click('#_dual_cal_overlay [data-sh-d="10"]'); await page.wait_for_timeout(200)
    v = await page.evaluate("() => document.getElementById('sales-date').value")
    check(T + 'untouched time = current time (old behaviour)', re.match(r'^\d{4}/\d{2}/10 \d{1,2}:\d{2}:\d{2} (AM|PM)$', v) is not None, v)
    # ساعت و دقیقهٔ دستی
    await page.evaluate(OPEN, 'sales-date'); await page.wait_for_timeout(300)
    await page.fill('#_dual_cal_overlay .apx-dt-h', '4'); await page.fill('#_dual_cal_overlay .apx-dt-m', '7')
    await page.click('#_dual_cal_overlay .apx-dt-ap[data-ap="PM"]')
    await page.click('#_dual_cal_overlay [data-sh-d="15"]'); await page.wait_for_timeout(200)
    v = await page.evaluate("() => document.getElementById('sales-date').value")
    check(T + 'manual hour/minute applied on day pick', v.endswith('/15 4:07:00 PM'), v)
    await page.evaluate(OPEN, 'sales-date'); await page.wait_for_timeout(300)
    await page.click('#_dual_cal_overlay .apx-dcal-tabs button:nth-child(2)'); await page.wait_for_timeout(200)
    await page.fill('#_dual_cal_overlay .apx-dt-h', '11'); await page.fill('#_dual_cal_overlay .apx-dt-m', '45'); await page.click('#_dual_cal_overlay .apx-dt-ap[data-ap="AM"]')
    await page.click('#_dual_cal_overlay [data-mi-d="1"]'); await page.wait_for_timeout(200)
    v = await page.evaluate("() => document.getElementById('sales-date').value")
    check(T + 'gregorian tab → shamsi + manual time', re.match(r'^14\d\d/\d{2}/\d{2} 11:45:00 AM$', v) is not None, v)
    await page.evaluate(OPEN, 'sales-date'); await page.wait_for_timeout(300)
    await page.fill('#_dual_cal_overlay .apx-dt-h', '9'); await page.fill('#_dual_cal_overlay .apx-dt-m', '30')
    await page.click('#_dual_cal_overlay .apx-dt-ap[data-ap="AM"]'); await page.click('#_dual_cal_overlay .apx-dt-ok'); await page.wait_for_timeout(200)
    v2 = await page.evaluate("() => [document.getElementById('sales-date').value, !!document.getElementById('_dual_cal_overlay')]")
    check(T + '«تأیید ساعت» keeps date, sets time, closes', v2[0] == v.split(' ')[0] + ' 9:30:00 AM' and not v2[1], [v, v2])
    # رنگِ تم
    await page.evaluate(OPEN, 'sales-date'); await page.wait_for_timeout(300)
    col = await page.evaluate("() => { var b = document.querySelector('#_dual_cal_overlay .apx-dcal'); var h = b.querySelector('.apx-dcal-hdr'); var t = b.querySelector('._dcal_today'); return [getComputedStyle(b).backgroundColor, getComputedStyle(h).backgroundImage, getComputedStyle(h).backgroundColor, getComputedStyle(t).backgroundColor]; }")
    exp = ['rgb(31, 32, 29)', 'none', 'rgb(41, 41, 39)', 'rgb(255, 133, 47)'] if dark else ['rgb(255, 255, 255)', 'none', 'rgb(30, 58, 95)', 'rgb(30, 58, 95)']
    check(T + 'calendar themed', col == exp, col)
    await page.evaluate("() => document.getElementById('_dual_cal_overlay').remove()")
    # سررسید: فیلد از همین تقویم و ساعت ثبت می‌شود
    await page.evaluate("() => document.querySelector('#apx-due-sales-wrap .bill-field-icon').click()"); await page.wait_for_timeout(300)
    await page.fill('#_dual_cal_overlay .apx-dt-h', '3'); await page.fill('#_dual_cal_overlay .apx-dt-m', '05'); await page.click('#_dual_cal_overlay .apx-dt-ap[data-ap="PM"]')
    await page.click('#_dual_cal_overlay [data-sh-d="20"]'); await page.wait_for_timeout(200)
    d = await page.evaluate("() => [document.getElementById('apx-due-sales').value, window.__apxDue.dueMin(document.getElementById('apx-due-sales').value)]")
    check(T + 'due field takes date + time', d[0].endswith('/20 3:05:00 PM') and d[1] == 15 * 60 + 5, d)
    # یادآوریِ امروز پیش از ساعتش فعال نیست، بعد از آن فعال است
    r = await page.evaluate("""() => { var n = _getAfghNow(); var j = gregorianToJalali(n.getFullYear(), n.getMonth()+1, n.getDate());
        var d = j[0] + '/' + String(j[1]).padStart(2,'0') + '/' + String(j[2]).padStart(2,'0');
        var fmt = function (mins) { var h = Math.floor(mins/60), m = mins%60; return d + ' ' + ((h%12)||12) + ':' + String(m).padStart(2,'0') + ':00 ' + (h >= 12 ? 'PM' : 'AM'); };
        var nm = n.getHours()*60 + n.getMinutes();
        var later = db.saveTransaction({type:'دریافت', amount:10, currency:'AFN', date:d, dueDate: fmt(Math.min(1439, nm + 30)), personName:'L'}).data.id;
        var earlier = db.saveTransaction({type:'دریافت', amount:10, currency:'AFN', date:d, dueDate: fmt(Math.max(0, nm - 30)), personName:'E'}).data.id;
        var ids = window.__apxDue.reminders().map(x => x.tx.id); return [nm, ids.indexOf(later) >= 0, ids.indexOf(earlier) >= 0]; }""")
    if 30 <= r[0] <= 1409:
        check(T + 'due today: waits for its time', r[1] is False and r[2] is True, r)
    # سرِ داشبورد
    await page.evaluate("() => showSection('dashboard')"); await page.wait_for_timeout(500)
    tb = await page.evaluate("""() => { var d = document.getElementById('dash-topbar-datetime'), l = document.querySelector('#dash-topbar .dash-topbar-left'), m = document.getElementById('apx-dc-kebab') || l;
        var r = document.createRange(); r.selectNodeContents(d); var t = r.getBoundingClientRect(); var cs = getComputedStyle(d);
        return [Math.round(t.left - l.getBoundingClientRect().right), cs.textAlign, (d.scrollWidth <= d.clientWidth + 1 && (cs.webkitLineClamp === 'none' || !cs.webkitLineClamp || d.scrollHeight <= d.clientHeight + 3)), m.getBoundingClientRect().width > 0]; }""")
    check(T + 'datetime sits next to bell icons, not clipped, ⋮ visible', tb[1] in ('end', 'left') and -2 <= tb[0] <= 40 and tb[2] and tb[3], tb)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mod, W, dark in [('store', 1366, False), ('store', 390, True), ('pump', 390, False), ('pump', 1366, True), ('store', 360, False)]:
            await run(b, mod, W, dark)
        await b.close()
    print('PASS', len(OK) if isinstance(OK, list) else OK, 'FAIL', len(BAD) if isinstance(BAD, list) else BAD, BAD)
asyncio.run(main())
