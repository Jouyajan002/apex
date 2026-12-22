# آزمونِ واتساپِ APEX EDUCATION (2.1.25): متنِ رسمی، آماده و قابلِ ویرایش پیش از ارسال، مطابقِ همان بخش
import asyncio, sys, os, json
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_2123_edu.py')).read().split('async def guest_flow')[0]
exec(src)

SEED = """() => {
    const D = EDU.DB;
    D.put('settings', Object.assign(D.get('settings','main') || {}, { id: 'main', name: 'لیسهٔ عالی نور', currency: 'افغانی' }));
    D.put('classes', { id: 'c1', name: 'صنف هفتم', section: 'الف', fee: 1000 });
    D.put('students', { id: 's1', name: 'احمد کریمی', guardian: 'محمود کریمی', classId: 'c1', phone: '0799123456', status: 'active', code: 'S1001' });
    D.put('students', { id: 's2', name: 'زهرا احمدی', guardian: 'نجیب احمدی', classId: 'c1', phone: '0788111222', status: 'active', code: 'S1002' });
    D.put('students', { id: 's3', name: 'بی‌شماره', guardian: 'ولی', classId: 'c1', status: 'active', code: 'S1003' });
    D.put('staff', { id: 't1', name: 'استاد رحیم', phone: '0777000111', status: 'active', code: 'T101', role: 'استاد' });
    window.__opened = []; window.open = function (u) { window.__opened.push(u); return {}; };
    return true; }"""
TXT = "() => { const t = document.querySelector('.ov #wc-t'); return t ? [document.querySelector('.ov .dh b').textContent, t.value, (document.querySelector('.ov #wc-pv')||{}).textContent || '', document.querySelector('.ov .wa-to').innerText] : null; }"
def formal(t): return t.startswith('السلام علیکم') and 'با احترام' in t and '{' not in t

async def run(b, W):
    T = f'[{W}] '
    srv = Srv()
    ctx, page, errs = await newctx(b, srv, W, GUEST)
    await page.goto(BASE + '?apex_module=education'); await ready(page)
    await page.evaluate(SEED); await page.wait_for_timeout(300)
    async def close_ov(): await page.evaluate("() => document.querySelectorAll('.ov').forEach(o => o.remove())")

    # ۱) پیام به یک ولی (کارتِ متعلم)
    await page.evaluate("() => EDUI.msgDlg([EDU.DB.get('students','s1')])"); await page.wait_for_timeout(200)
    t = await page.evaluate(TXT)
    check(T + 'single parent: formal editable text with name/school', t and formal(t[1]) and 'محمود کریمی' in t[1] and 'لیسهٔ عالی نور' in t[1] and '0799123456' in t[3], t)
    await page.fill('.ov #wc-t', t[1].replace('با احترام', 'لطفاً فردا با ادارهٔ مکتب تماس بگیرید.\nبا احترام'))
    await page.click('.ov .btn.wa'); await page.wait_for_timeout(300)
    o = await page.evaluate("() => [window.__opened.slice(-1)[0] || '', EDU.DB.all('walog').filter(m => m.kind === 'msg').map(m => [m.status, m.text])]")
    check(T + 'single parent (manual): WhatsApp opens with the edited text, logged as sent', 'wa.me/93799123456' in o[0] and 'فردا' in __import__('urllib.parse').parse.unquote(o[0]) and o[1] and o[1][0][0] == 'sent' and 'فردا' in o[1][0][1], o)

    # ۲) پیام به چند ولی (صنف): [ ] برای هر نفر، پیش‌نمایش
    await page.evaluate("() => EDUI.msgDlg(EDU.DB.all('students'))"); await page.wait_for_timeout(200)
    t = await page.evaluate(TXT)
    check(T + 'group: labels in [ ], 2 recipients (without number skipped), preview of first', t and '[نام ولی]' in t[1] and '{' not in t[1] and '۲' in t[3] and 'محمود کریمی' in t[2] and 'لیسهٔ عالی نور' in t[2], t)
    await page.fill('.ov #wc-t', 'السلام علیکم محترم [نام ولی]،\nجلسهٔ والدین [نام متعلم] روز شنبه است.\nبا احترام')
    pv = await page.evaluate("() => document.querySelector('.ov #wc-pv').textContent")
    check(T + 'group: preview updates live while editing', 'جلسهٔ والدین احمد کریمی' in pv, pv)
    await page.click('.ov .btn.wa'); await page.wait_for_timeout(300)
    w = await page.evaluate("() => EDU.DB.all('walog').filter(m => m.kind === 'msg' && m.status === 'pending').map(m => [m.to, m.text, m.params])")
    check(T + 'group: each parent gets own filled text; queued', len(w) == 2 and any('زهرا احمدی' in x[1] and 'نجیب احمدی' in x[1] for x in w) and all('\n' not in x[2][0] for x in w), w)

    # ۳) یادآوریِ فیس
    await page.evaluate("() => { EDU.DB.put('inv', { sid: 's1', amount: 1500, date: EDU.today(), month: EDU.today().slice(0,7) }); EDUI.go('fees', { tab: 'due' }); }"); await page.wait_for_timeout(500)
    await page.evaluate("() => document.getElementById('f-rem') && document.getElementById('f-rem').click()"); await page.wait_for_timeout(300)
    t = await page.evaluate(TXT)
    check(T + 'fee reminder: formal, own title, amount and finance office', t and 'صنف صنف' not in t[1] and 'یادآوریِ فیس' in t[0] and formal(t[1]) and 'باقی‌ماندهٔ فیس' in t[1] and 'ادارهٔ مالی' in t[1], t)
    await close_ov()

    # ۴) رسیدِ فیس
    await page.evaluate("() => EDUI.payForm('s1')"); await page.wait_for_timeout(300)
    await page.fill('#pf-a', '500'); await page.check('#pf-wa')
    await page.evaluate("() => { const b = [...document.querySelectorAll('.ov .btn.pri')].pop(); b.click(); }"); await page.wait_for_timeout(400)
    t = await page.evaluate(TXT)
    check(T + 'fee receipt: formal text with receipt number and balance', t and 'رسیدِ فیس' in t[0] and t[1].startswith('السلام علیکم') and 'ادارهٔ مالی' in t[1] and 'شمارهٔ رسید' in t[1] and 'باقی‌ماندهٔ فیس' in t[1] and '۵۰۰' in t[1], t)
    await close_ov()

    # ۵) غیرحاضری (حاضریِ صنف)
    await page.evaluate("() => EDUI.go('att')"); await page.wait_for_timeout(400)
    try:
        await btn(page, 'باقی غایب'); await page.wait_for_timeout(300)
        await btn(page, 'پیام به والدینِ غایبین'); await page.wait_for_timeout(300)
        t = await page.evaluate(TXT)
        check(T + 'absence: formal text, own title', bool(t) and 'غیرحاضری' in t[0] and formal(t[2] or t[1]) and 'غیرحاضر' in (t[2] or t[1]), t)
        await page.evaluate("() => document.querySelector('.ov .btn:not(.wa)') && [...document.querySelectorAll('.ov .df .btn')].pop().click()"); await page.wait_for_timeout(200)
        n = await page.evaluate("() => { const r = EDU.DB.all('att')[0]; return Object.keys(r.notified || {}).filter(k => r.notified[k]).length; }")
        check(T + 'absence: cancel does not mark as notified', n == 0, n)
    except Exception as e:
        check(T + 'absence flow', False, repr(e)[:200])
    await close_ov()

    # ۶) نتیجهٔ امتحان
    await page.evaluate("() => { EDU.DB.put('exams', { id: 'x1', title: 'امتحان چهارنیم‌ماهه', classId: 'c1', date: EDU.today(), subjects: [{ name: 'ریاضی', max: 100, pass: 40 }] }); EDU.DB.put('marks', { id: 'x1|s1', examId: 'x1', sid: 's1', s: { 'ریاضی': 88 } }); EDU.DB.put('marks', { id: 'x1|s2', examId: 'x1', sid: 's2', s: { 'ریاضی': 72 } }); EDUI.go('exams', { id: 'x1' }); }"); await page.wait_for_timeout(500)
    has = await page.evaluate("() => !!document.getElementById('x-wa')")
    if has:
        await page.evaluate("() => document.getElementById('x-wa').click()"); await page.wait_for_timeout(300)
        t = await page.evaluate(TXT)
        check(T + 'exam results: formal, exam name in title and text', t and 'امتحان چهارنیم‌ماهه' in t[0] and '[نام امتحان]' in t[1] and '[مجموع نمرات]' in t[1] and 'امتحان چهارنیم‌ماهه' in t[2], t)
        await close_ov()
    else:
        check(T + 'exam results view available', False, 'no #x-wa')

    # ۷) اعلان
    await page.evaluate("() => EDUI.noticeForm()"); await page.wait_for_timeout(200)
    await page.fill('#n-t', 'رخصتی عمومی'); await page.fill('#n-b', 'مکتب روز پنجشنبه رخصت است.')
    await page.evaluate("() => [...document.querySelectorAll('.ov .btn.pri')].pop().click()"); await page.wait_for_timeout(400)
    t = await page.evaluate(TXT)
    check(T + 'notice: formal text with title and body', t and 'اعلان' in t[0] and 'رخصتی عمومی' in t[2] and 'پنجشنبه' in t[2] and 'با احترام' in t[2], t)
    await page.click('.ov .btn.wa'); await page.wait_for_timeout(300)
    ns = await page.evaluate("() => EDU.DB.all('notices').map(n => n.sent)")
    check(T + 'notice saved and sent count recorded after send', ns == [2], ns)

    # ۸) کارمند
    await page.evaluate("() => { EDUI.go('staff'); }"); await page.wait_for_timeout(400)
    ok = await page.evaluate("""() => { const r = document.querySelector('#e-view .rw[data-id="t1"] .kb, #e-view [data-id="t1"] .kb'); if (!r) return false; r.click(); const b = [...document.querySelectorAll('.kbm button')].find(x => /واتساپ/.test(x.textContent)); if (!b) return false; b.click(); return true; }""")
    await page.wait_for_timeout(300)
    t = await page.evaluate(TXT)
    check(T + 'staff: formal editable message (not empty)', ok and t and 'استاد رحیم' in t[1] and t[1].startswith('السلام علیکم'), [ok, t])
    await close_ov()

    # ۹) تنظیمات: متن‌ها بدونِ { }، و ذخیره به همان شکلِ قبلی
    await page.evaluate("() => EDUI.go('settings', { tab: 'wa' })"); await page.wait_for_timeout(400)
    st = await page.evaluate("() => [...document.querySelectorAll('.st-tpl')].map(t => [t.getAttribute('data-k'), t.value])")
    check(T + 'settings: 10 message texts, readable [ ] words, no { }', len(st) == 10 and all('{' not in v for k, v in st) and any('[نام متعلم]' in v for k, v in st), [len(st)])
    await page.evaluate("() => { const t = document.querySelector('.st-tpl[data-k=tplFee]'); t.value = t.value.replace('خواهشمندیم', 'لطفاً'); }")
    await page.evaluate("() => document.getElementById('st-save').click()"); await page.wait_for_timeout(300)
    sv = await page.evaluate("() => EDU.DB.get('settings','main').tplFee")
    check(T + 'settings: saved with placeholders kept', '{student}' in sv and '{amount}' in sv and 'لطفاً' in sv, sv)
    # کاربرِ قبلی که متن را تغییر داده بود: دست نمی‌خورد؛ متنِ پیش‌فرضِ قبلی → رسمیِ تازه
    r = await page.evaluate("""() => { const D = EDU.DB, s = D.get('settings','main');
        s.tplIn = 'محترم {guardian}، فرزندِ شما {student} ساعتِ {time} وارد {school} شد.'; s.tplOut = 'متنِ خودِ کاربر {student}'; D.put('settings', s);
        const x = EDUI.d.settings(); return [x.tplIn.indexOf('السلام علیکم') === 0, x.tplOut, D.get('settings','main').tplIn.indexOf('محترم') === 0]; }""")
    check(T + 'old default upgraded on read; user text untouched; stored data unchanged', r == [True, 'متنِ خودِ کاربر {student}', True], r)
    tech = await page.evaluate("() => /\\{|template|token|param/i.test([...document.querySelectorAll('.st-tpl')].map(t=>t.value).join(' '))")
    check(T + 'no technical words in message texts', not tech)
    check(T + 'no page errors', not errs, errs)
    await page.screenshot(path=f'/tmp/t2125_eduwa_{W}.png')
    await ctx.close()

def toN(s): return s

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for W in [1366, 390]:
            try: await run(b, W)
            except Exception as e: check(f'[{W}] crashed', False, repr(e)[:400])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
