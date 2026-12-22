# آزمونِ مرورگریِ APEX HOSPITAL (2.1.25): مهمان، بخش‌ها، مریض، نوبت و معاینه، نسخه، لابراتوار، رادیولوژی،
# دواخانه، بستر و رخصت، عملیات، بل و دریافت، گزارش‌ها، واتساپِ رسمی و قابلِ ویرایش، بی‌کلمهٔ فنی
import asyncio, sys, os, json
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_2123_edu.py')).read().split('async def guest_flow')[0]
exec(src)
HGUEST = "localStorage.setItem('apexhos:apx_guest','1'); localStorage.setItem('__apex:active_module','hospital');"

async def hready(page):
    await page.wait_for_function("() => window.HOSUI && document.getElementById('e-view') && document.getElementById('e-view').children.length > 0", timeout=30000)
    await page.wait_for_timeout(500)
async def click_pri(page):
    await page.evaluate("() => { const b = [...document.querySelectorAll('.ov .df .btn.pri')].pop(); b.click(); }"); await page.wait_for_timeout(250)
TXT = "() => { const t = document.querySelector('.ov #wc-t'); return t ? [document.querySelector('.ov .dh b').textContent, t.value, (document.querySelector('.ov #wc-pv')||{}).textContent || ''] : null; }"

async def run(b, W):
    T = f'[{W}] '
    srv = Srv()
    ctx, page, errs = await newctx(b, srv, W, HGUEST)
    await page.goto(BASE + '?apex_module=hospital'); await hready(page)
    await page.evaluate("() => { window.__opened = []; window.open = function (u) { window.__opened.push(u); return {}; }; window.__printed = []; HOSUI.h.printHTML = function (t, h) { window.__printed.push([t, h]); }; }")
    s = await page.evaluate("() => [document.querySelector('.e-top #nd-profile-btn') !== null, document.querySelectorAll('.e-bnav button').length, HOS.DB.all('deps').length, HOS.DB.all('labtests').length, !!document.querySelector('.biz-row'), document.title]")
    check(T + 'guest dashboard: unified header + bottom bar, departments and lab tests prepared', s[0] and s[1] == 5 and s[2] == 15 and s[3] >= 20 and s[4] and 'APEX Hospital' in s[5], s)
    sp = await page.evaluate("() => !document.getElementById('jouya-boot-loader') || document.getElementById('jouya-boot-loader').classList.contains('out')")
    check(T + 'splash with APEX Hospital logo shown then removed', sp)
    # بخشِ تازه
    await page.evaluate("() => HOSUI.depForm()"); await page.fill('#dp-n', 'فزیوتراپی'); await page.fill('#dp-f', '250')
    await page.evaluate("() => document.querySelector('#dp-i button[data-i=fa-wheelchair]').click()"); await click_pri(page)
    d = await page.evaluate("() => HOS.DB.all('deps').filter(d => d.name === 'فزیوتراپی').map(d => [d.kind, d.fee, d.icon])")
    check(T + 'user adds a department', d == [['clinic', 250, 'fa-wheelchair']], d)
    await page.evaluate("() => HOSUI.depForm()"); await page.fill('#dp-n', 'داخله'); await click_pri(page)
    check(T + 'duplicate department name refused', await page.evaluate("() => HOS.DB.all('deps').filter(d => d.name === 'داخله').length === 1 && !!document.querySelector('.ov')"))
    await page.evaluate("() => document.querySelectorAll('.ov').forEach(o => o.remove())")
    dep = await page.evaluate("() => HOS.DB.all('deps').filter(d => d.name === 'داخله')[0].id")
    # داکتر
    await page.evaluate("() => HOSUI.staffForm()"); await page.fill('#s-n', 'احمد نوری'); await page.select_option('#s-d', dep); await page.fill('#s-sp', 'متخصص داخله'); await page.fill('#s-ph', '0700111222'); await page.fill('#s-f', '400'); await page.fill('#s-sh', '50'); await click_pri(page)
    doc = await page.evaluate("() => HOS.DB.all('staff')[0]")
    check(T + 'doctor saved with code, fee and share', doc and doc['code'] == 'D101' and doc['fee'] == 400 and doc['share'] == 50, doc and doc.get('code'))
    # مریض
    await page.evaluate("() => HOSUI.patForm()"); await page.fill('#p-name', 'کریم رحیمی'); await page.fill('#p-father', 'رحیم'); await page.fill('#p-age', '45'); await page.fill('#p-phone', '0799123456'); await page.fill('#p-alg', 'پنسلین'); await click_pri(page)
    p = await page.evaluate("() => HOS.DB.all('patients')[0]")
    check(T + 'patient registered with file number', p and p['mrn'] == '1001' and p['allergy'] == 'پنسلین', p and p.get('mrn'))
    pid = p['id']
    # نوبت
    await page.evaluate("(pid) => HOSUI.visitForm({ pid: pid })", pid); await page.wait_for_timeout(200)
    await page.select_option('#v-dep', dep); await page.wait_for_timeout(100); await page.select_option('#v-doc', doc['id']); await page.wait_for_timeout(100)
    fee = await page.evaluate("() => document.getElementById('v-fee').value")
    check(T + 'visit: doctor fee filled automatically', fee == '400', fee)
    await page.check('#v-tk'); await page.check('#v-wa'); await click_pri(page)
    v = await page.evaluate("() => HOS.DB.all('visits').map(v => [v.token, v.status, !!v.billId])")
    pays = await page.evaluate("() => HOS.DB.all('pays').map(p => p.amount)")
    check(T + 'visit: token 1, bill and payment created, token printed', v == [[1, 'wait', True]] and pays == [400] and await page.evaluate("() => window.__printed.some(x => x[0] === 'کارتِ نوبت')"), [v, pays])
    t = await page.evaluate(TXT)
    check(T + 'visit WhatsApp: formal editable text with token, doctor and department', t and t[1].startswith('السلام علیکم') and 'داخله' in t[1] and 'احمد نوری' in t[1] and 'شمارهٔ نوبت: ۱' in t[1] and '{' not in t[1], t)
    await page.click('.ov .btn.wa'); await page.wait_for_timeout(200)
    await page.evaluate("(pid) => HOSUI.visitForm({ pid: pid })", pid); await page.wait_for_timeout(150)
    await page.select_option('#v-dep', dep); await page.uncheck('#v-pay'); await click_pri(page)
    v = await page.evaluate("() => HOS.DB.all('visits').map(v => v.token).sort()")
    check(T + 'second visit same department: token 2', v == [1, 2], v)
    # معاینه و نسخه
    await page.evaluate("() => HOSUI.consult(HOS.DB.all('visits').filter(v => v.token === 1)[0])"); await page.wait_for_timeout(200)
    await page.fill('#c-bp', '130/85'); await page.fill('#c-dx', 'فشار خون بلند'); await page.fill('.rx-d', 'Amlodipine 5mg'); await page.fill('.rx-o', '۱ تابلیت'); await page.fill('.rx-n', '30')
    await page.click('#c-add'); await page.fill('.rxr:nth-child(2) .rx-d', 'Aspirin 75mg')
    await page.evaluate("() => [...document.querySelectorAll('.ov .df .btn')].find(b => /چاپِ نسخه/.test(b.textContent)).click()"); await page.wait_for_timeout(300)
    v1 = await page.evaluate("() => HOS.DB.all('visits').filter(v => v.token === 1)[0]")
    pr = await page.evaluate("() => (window.__printed.filter(x => x[0] === 'نسخهٔ داکتر').pop() || ['', ''])[1]")
    check(T + 'consultation saved (vitals, diagnosis, 2 medicines) and prescription printed with allergy', v1['status'] == 'done' and v1['vitals']['bp'] == '130/85' and len(v1['rx']) == 2 and 'Amlodipine' in pr and 'پنسلین' in pr, [v1['status'], len(v1.get('rx', []))])
    # لابراتوار
    await page.evaluate("(pid) => HOSUI.labForm({ pid: pid })", pid); await page.wait_for_timeout(200)
    await page.evaluate("() => { const l = [...document.querySelectorAll('#lt-box label')]; l.find(x => x.dataset.n.indexOf('FBS') !== -1).querySelector('input').click(); l.find(x => x.dataset.n.indexOf('Hb (') === 0).querySelector('input').click(); }")
    sm = await page.evaluate("() => document.getElementById('l-sum').textContent")
    await click_pri(page)
    lab = await page.evaluate("() => HOS.DB.all('labs')[0]")
    check(T + 'lab request: 2 tests, number, bill', lab and len(lab['items']) == 2 and lab['no'] == '1' and lab['billId'] and '۲۰۰' in sm, [sm, lab and lab.get('no')])
    await page.evaluate("() => HOSUI.labResult(HOS.DB.all('labs')[0])"); await page.wait_for_timeout(150)
    await page.evaluate("() => { const r = document.querySelectorAll('.lr'); r[0].value = '160'; r[1].value = '13'; }"); await click_pri(page)
    lab = await page.evaluate("() => HOS.DB.all('labs')[0]")
    fl = {i['name'][:3]: i.get('flag') for i in lab['items']}
    check(T + 'lab results: done, high value flagged, normal not flagged', lab['status'] == 'done' and 'H' in fl.values() and '' in fl.values(), fl)
    # رادیولوژی
    await page.evaluate("(pid) => HOSUI.radForm({ pid: pid })", pid); await page.wait_for_timeout(150); await page.select_option('#r-t', 'us'); await page.fill('#r-part', 'شکم'); await page.fill('#r-pr', '800'); await click_pri(page)
    check(T + 'radiology request with bill', await page.evaluate("() => { const r = HOS.DB.all('rads')[0]; return r && r.type === 'us' && r.price === 800 && !!r.billId; }"))
    # دواخانه
    await page.evaluate("() => HOSUI.go('pharm')"); await page.wait_for_timeout(200)
    await page.evaluate("() => document.querySelector('.e-fab').click()"); await page.wait_for_timeout(150)
    await page.fill('#g-n', 'Paracetamol'); await page.fill('#g-s', '500mg'); await page.fill('#g-p', '10'); await page.fill('#g-c', '6'); await page.fill('#g-m', '20'); await page.fill('#g-q', '100'); await click_pri(page)
    st = await page.evaluate("() => HOSUI.d.stock(HOS.DB.all('drugs')[0].id)")
    check(T + 'pharmacy: medicine with opening stock', st == 100, st)
    await page.evaluate("(pid) => HOSUI.saleForm({ pid: pid })", pid); await page.wait_for_timeout(150); await page.fill('.s-q', '5'); await page.dispatch_event('.s-q', 'input'); await page.uncheck('#sl-pay'); await click_pri(page)
    st = await page.evaluate("() => [HOSUI.d.stock(HOS.DB.all('drugs')[0].id), HOS.DB.all('sales').length]")
    check(T + 'pharmacy sale on credit to patient: stock 95', st == [95, 1], st)
    await page.evaluate("() => HOSUI.saleForm()"); await page.wait_for_timeout(150); await page.fill('.s-q', '500'); await click_pri(page)
    st = await page.evaluate("() => [HOSUI.d.stock(HOS.DB.all('drugs')[0].id), HOS.DB.all('sales').length, !!document.querySelector('.ov')]")
    check(T + 'sale above stock refused', st == [95, 1, True], st)
    await page.evaluate("() => document.querySelectorAll('.ov').forEach(o => o.remove())")
    # بستر
    await page.evaluate("() => HOSUI.go('ipd', { tab: 'wards' })"); await page.wait_for_timeout(150)
    await page.evaluate("() => document.querySelector('.e-fab').click()"); await page.wait_for_timeout(150)
    await page.fill('#w-n', 'وارد داخله مردانه'); await page.select_option('#w-d', dep); await page.fill('#w-b', '4'); await page.fill('#w-r', '1000'); await click_pri(page)
    await page.evaluate("(pid) => HOSUI.admitForm({ pid: pid })", pid); await page.wait_for_timeout(200)
    await page.evaluate("() => { const i = document.getElementById('a-d'); i.value = HOS.jdate(HOS.addDays(HOS.today(), -3)); }"); await page.fill('#a-dp', '2000'); await click_pri(page)
    a = await page.evaluate("() => [HOSUI.d.bedsInfo(), HOS.DB.all('adm').map(a => [a.bed, a.status, a.rate])]")
    check(T + 'admission: bed 1 occupied, rate from ward, deposit received', a[0] == {'total': 4, 'used': 1} and a[1] == [[1, 'in', 1000]], a)
    await page.evaluate("() => HOSUI.go('ipd', { tab: 'beds' })"); await page.wait_for_timeout(200)
    beds = await page.evaluate("() => [document.querySelectorAll('.bed').length, document.querySelectorAll('.bed.on').length]")
    check(T + 'bed map shows 4 beds, 1 occupied', beds == [4, 1], beds)
    await page.evaluate("(pid) => HOSUI.admitForm({ pid: pid })", pid); await page.wait_for_timeout(150); await click_pri(page)
    check(T + 'same patient cannot be admitted twice', await page.evaluate("() => HOS.DB.all('adm').length === 1"))
    await page.evaluate("() => document.querySelectorAll('.ov').forEach(o => o.remove())")
    await page.evaluate("() => { const b = document.querySelector('.bed.on'); b.click(); }"); await page.wait_for_timeout(150)
    await page.evaluate("() => [...document.querySelectorAll('.kbm button')].find(b => /رخصت/.test(b.textContent)).click()"); await page.wait_for_timeout(200)
    sm = await page.evaluate("() => document.getElementById('dc-sum').textContent")
    await page.fill('#dc-n', 'حالت عمومی خوب'); await click_pri(page)
    a = await page.evaluate("() => { const a = HOS.DB.all('adm')[0], b = HOS.DB.get('bills', a.billId); return [a.status, b && b.items[0].qty, b && HOSUI.d.billTotal(b), HOSUI.d.bedsInfo().used]; }")
    check(T + 'discharge: 3 nights billed (3000), bed freed, summary printed', a == ['out', 3, 3000, 0] and '۳ شب' in sm and await page.evaluate("() => window.__printed.some(x => x[0] === 'خلاصهٔ رخصت از شفاخانه')"), [a, sm])
    # عملیات
    await page.evaluate("(pid) => HOSUI.opForm({ pid: pid })", pid); await page.wait_for_timeout(150)
    await page.fill('#op-n', 'کیسهٔ صفرا'); await page.select_option('#op-doc', doc['id']); await page.fill('#op-pr', '15000'); await page.fill('#op-t', '09:30'); await click_pri(page)
    await page.evaluate("() => HOSUI.go('ops')"); await page.wait_for_timeout(150)
    await page.evaluate("() => document.querySelector('#e-view tr[data-id] .kb').click()"); await page.wait_for_timeout(100)
    await page.evaluate("() => [...document.querySelectorAll('.kbm button')].find(b => /انجامِ عملیات/.test(b.textContent)).click()"); await page.wait_for_timeout(150); await click_pri(page)
    o = await page.evaluate("() => { const o = HOS.DB.all('ops')[0]; return [o.status, !!o.billId]; }")
    check(T + 'surgery planned then done → billed', o == ['done', True], o)
    # مالی
    bal = await page.evaluate("(pid) => HOSUI.d.balance(pid)", pid)
    exp_bal = 400 + 300 + 200 + 800 + 50 + 3000 + 15000 - 400 - 200 - 800 - 2000
    check(T + 'patient balance = services − payments', abs(bal - exp_bal) < 0.01, [bal, exp_bal])
    await page.evaluate("(pid) => HOSUI.payForm(pid)", pid); await page.wait_for_timeout(200)
    pre = await page.evaluate("() => document.getElementById('pf-a').value")
    await page.fill('#pf-a', '5000'); await page.check('#pf-wa'); await click_pri(page)
    t = await page.evaluate(TXT)
    check(T + 'payment: balance prefilled; receipt WhatsApp formal with receipt number', pre == str(int(exp_bal)) and t and 'رسید' in t[0] and 'شمارهٔ رسید' in t[1] and '۵,۰۰۰' in t[1], [pre, t and t[1][:120]])
    await page.evaluate("() => document.querySelectorAll('.ov').forEach(o => o.remove())")
    bal2 = await page.evaluate("(pid) => HOSUI.d.balance(pid)", pid)
    check(T + 'balance after payment', abs(bal2 - (exp_bal - 5000)) < 0.01, bal2)
    await page.evaluate("(pid) => HOSUI.statement(pid)", pid)
    check(T + 'statement printed', await page.evaluate("() => window.__printed.some(x => x[0] === 'صورت‌حسابِ مریض')"))
    # باقی‌داران و یادآوری
    await page.evaluate("() => HOSUI.go('fin', { tab: 'due' })"); await page.wait_for_timeout(200)
    await page.evaluate("() => document.getElementById('f-rem').click()"); await page.wait_for_timeout(150)
    t = await page.evaluate(TXT)
    check(T + 'debt reminder: formal text with balance', t and 'یادآوری' in t[0] and 'باقی' in t[1] and 'ادارهٔ مالی' in t[1] and '{' not in t[1], t and t[1][:100])
    await page.evaluate("() => document.querySelectorAll('.ov').forEach(o => o.remove())")
    # گزارش‌ها
    await page.evaluate("() => HOSUI.go('reports', { tab: 'dep' })"); await page.wait_for_timeout(200)
    rp = await page.evaluate("() => [...document.querySelectorAll('#e-view .card')].pop().innerText")
    check(T + 'report: income by department', 'داخله' in rp and 'مجموع' in rp, rp[:150])
    await page.evaluate("() => HOSUI.go('reports', { tab: 'share' })"); await page.wait_for_timeout(200)
    rp = await page.evaluate("() => [...document.querySelectorAll('#e-view .card')].pop().innerText")
    check(T + 'report: doctor share 50%', 'احمد نوری' in rp and '۷,۷۰۰' in rp, rp[:200])
    for tab in ['day', 'visits', 'labrad', 'pharm', 'beds', 'fin']:
        await page.evaluate("(t) => HOSUI.go('reports', { tab: t })", tab); await page.wait_for_timeout(120)
    # همهٔ بخش‌ها بی‌خطا و بی‌کلمهٔ فنی
    bad = []
    for sct in ['dash', 'patients', 'opd', 'deps', 'doctors', 'lab', 'rad', 'pharm', 'ipd', 'ops', 'fin', 'exp', 'services', 'reports', 'wa', 'settings']:
        await page.evaluate("(s) => HOSUI.go(s)", sct); await page.wait_for_timeout(150)
        tx = await page.evaluate("() => document.getElementById('e-view').innerText")
        if 'ممکن نشد' in tx or __import__('re').search(r'workspace|token|module|undefined|null|NaN|\{', tx.replace('WhatsApp', '')): bad.append(sct)
    check(T + 'all sections render without errors or technical words', not bad, bad)
    await page.evaluate("() => HOSUI.go('settings', { tab: 'wa' })"); await page.wait_for_timeout(200)
    tp = await page.evaluate("() => [...document.querySelectorAll('.st-tpl')].map(t => t.value)")
    check(T + 'settings: 11 formal message texts with readable [ ] words', len(tp) == 11 and all('{' not in x and x.startswith('السلام علیکم') for x in tp), len(tp))
    # پروفایل و برنامه‌های من
    pp = await page.evaluate("() => { ndToggleProfile({stopPropagation(){}}); const w = document.getElementById('apx-pp-bizwrap'); const r = w && !w.hidden ? [...w.querySelectorAll('[data-biz]')].map(b => b.innerText.replace(/\\n/g, ' ')) : null; ndCloseProfile(); return r; }")
    check(T + 'profile: «برنامه‌های من» lists all apps incl. hospital', isinstance(pp, list) and len(pp) == 4 and any('هاسپیتل' in x and 'فعال' in x for x in pp), pp)
    await page.screenshot(path=f'/tmp/t2125_hos_{W}.png')
    await page.evaluate("() => HOSUI.go('dash')"); await page.wait_for_timeout(300); await page.screenshot(path=f'/tmp/t2125_hosdash_{W}.png')
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def persist(b):
    srv = Srv()
    ctx, page, errs = await newctx(b, srv, 1366, HGUEST)
    await page.goto(BASE + '?apex_module=hospital'); await hready(page)
    await page.evaluate("() => HOSUI.patForm()"); await page.fill('#p-name', 'مریض آزمایشی'); await click_pri(page)
    await page.wait_for_timeout(600)
    p2 = await ctx.new_page(); await page.close()
    await p2.goto(BASE); await hready(p2)
    r = await p2.evaluate("() => [!!window.HOSUI, HOS.DB.all('patients').length, HOS.DB.all('deps').length]")
    check('reopen: stays in hospital (guest), data kept, departments not duplicated', r == [True, 1, 15], r)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for W in [1366, 390]:
            try: await run(b, W)
            except Exception as e: check(f'[{W}] crashed', False, repr(e)[:500])
        try: await persist(b)
        except Exception as e: check('persist crashed', False, repr(e)[:400])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
