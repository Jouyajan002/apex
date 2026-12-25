# آزمونِ مرورگریِ APEX EDUCATION (2.1.23): مهمان، ساختِ حساب با کد (چند برنامه)، ورود، همگام‌سازی، حاضریِ الکترونیکی، واتساپ، فیس، امتحان، گزارش، و بازشدن روی نسخهٔ نصب‌شدهٔ قبلی
import asyncio, sys, json, os, time, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
U = 'https://osddigmzfrxiryzerlro.supabase.co'
BASE = 'http://127.0.0.1:8765/apex/index.html'
OK = []; BAD = []
def check(name, cond, extra=''):
    (OK if cond else BAD).append(name); print(('PASS ' if cond else 'FAIL ') + name, str(extra)[:300] if extra != '' else '')

class Srv:
    def __init__(self):
        self.rows = {}; self.calls = []; self.lic = {'ok': True, 'active': True, 'expired': False, 'expires_at': '2027-12-30', 'max_devices': 3, 'plan': 'store', 'mode': 'online'}
        self.ws = [{'workspace_id': 'ws-edu', 'name': 'لیسهٔ نمونه', 'business_type': 'education', 'is_owner': True, 'role': 'owner', 'permissions': []},
                   {'workspace_id': 'ws-store', 'name': 'دکان', 'business_type': 'store', 'is_owner': True, 'role': 'owner', 'permissions': []}]
        self.wa = {'ok': True, 'enabled': False, 'has_token': False}
        self.sent = []
    def ts(self):
        return time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime()) + '.%06d+00:00' % (int(time.time() * 1e6) % 1000000)
    async def handle(self, route):
        r = route.request; url = r.url; m = r.method
        body = None
        try: body = json.loads(r.post_data) if r.post_data else None
        except Exception: body = None
        self.calls.append((m, url.replace(U, ''), body))
        J = lambda o, s=200: route.fulfill(status=s, content_type='application/json', body=json.dumps(o))
        tok = {'access_token': 'at', 'refresh_token': 'rt', 'expires_in': 3600, 'user': {'id': 'u-1', 'email': 'a@b.co'}}
        if '/auth/v1/signup' in url: return await J(tok)
        if '/auth/v1/token' in url: return await J(tok)
        if '/auth/v1/recover' in url: return await J({})
        if '/functions/v1/apex-session' in url:
            self.forked = body
            return await J({'ok': True, 'session': {'access_token': 'at2', 'refresh_token': 'rt2', 'expires_in': 3600, 'user': {'id': 'u-1', 'email': 'a@b.co'}}})
        if '/functions/v1/apex-wa' in url:
            if not self.wa['enabled']: return await J({'error': 'not_configured'}, 409)
            if body.get('test'): return await J({'ok': True})
            self.sent += body['messages']
            return await J({'ok': True, 'results': [{'id': x['id'], 'ok': True} for x in body['messages']]})
        if '/rest/v1/rpc/' in url:
            fn = url.split('/rpc/')[1].split('?')[0]
            res = {'apex_my_workspaces': self.ws, 'license_status': self.lic, 'register_device': {'ok': True, 'allowed': True},
                   'apex_bootstrap_workspace': {'ok': True, 'workspace_id': 'ws-edu', 'created': True}, 'claim_license': {'ok': True},
                   'apex_wa_config_status': self.wa, 'apex_wa_config_set': {'ok': True}, 'apex_available_modules': [],
                   'apex_check_license': {'valid': True, 'business_type': 'education'}}.get(fn, {'ok': True})
            if fn == 'apex_wa_config_set': self.wa = {'ok': True, 'enabled': body['p'].get('enabled'), 'has_token': True, 'phone_number_id': body['p'].get('phone_number_id')}
            return await J(res)
        if '/rest/v1/edu_records' in url:
            if m == 'POST':
                out = []
                for x in body:
                    k = (x['workspace_id'], x['collection'], x['record_id'])
                    row = dict(x); row['updated_at'] = self.ts(); self.rows[k] = row; out.append(row)
                return await J(out, 201)
            after = re.search(r'updated_at=gt\.([^&]+)', url); after = __import__('urllib.parse').parse.unquote(after.group(1)) if after else ''
            ws = re.search(r'workspace_id=eq\.([^&]+)', url).group(1)
            rows = sorted([v for k, v in self.rows.items() if k[0] == ws and v['updated_at'] > after], key=lambda v: v['updated_at'])
            return await J(rows)
        return await J([])

async def newctx(b, srv, W=1366, init=''):
    mob = W < 600
    ctx = await b.new_context(service_workers='block', viewport={'width': W, 'height': 900 if not mob else 820}, is_mobile=mob, has_touch=mob)
    if init: await ctx.add_init_script(init)
    await ctx.route(U + '/**', srv.handle)
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)[:200]))
    page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    return ctx, page, errs

async def ready(page):
    await page.wait_for_function("() => window.EDUI && document.getElementById('e-view') && document.getElementById('e-view').children.length > 0", timeout=30000)
    await page.wait_for_timeout(500)

async def btn(page, text, scope='body'):
    await page.evaluate("([t, s]) => { const b = [...document.querySelectorAll(s + ' button')].filter(x => x.getClientRects().length && x.textContent.trim().indexOf(t) !== -1).pop(); if (!b) throw new Error('no button ' + t); b.click(); }", [text, scope])
    await page.wait_for_timeout(250)

GUEST = "localStorage.setItem('apexedu:apx_guest','1'); localStorage.setItem('__apex:active_module','education');"

async def guest_flow(b, W):
    srv = Srv()
    ctx, page, errs = await newctx(b, srv, W, GUEST)
    await page.goto(BASE + '?apex_module=education'); await ready(page)
    check(f'[{W}] guest: dashboard shows (store-style header + bottom bar)', await page.evaluate("() => !!document.querySelector('.e-top #nd-profile-btn') && document.querySelector('.e-bnav button.on').textContent.indexOf('صفحه اصلی') >= 0"))
    check(f'[{W}] splash with APEX Education logo shown then removed', await page.evaluate("() => !document.getElementById('jouya-boot-loader') || document.getElementById('jouya-boot-loader').classList.contains('out')"))
    check(f'[{W}] guest: banner shows days left', await page.evaluate("() => /مهمان/.test(document.getElementById('e-banner').textContent)"))
    tech = await page.evaluate("() => /ماژول|module|workspace|token/i.test(document.body.innerText.replace(/WhatsApp/g,''))")
    check(f'[{W}] no technical words on dashboard', not tech)
    # صنف
    await page.evaluate("() => EDUI.go('classes')"); await btn(page, 'صنفِ تازه')
    await page.fill('#c-name', 'صنفِ اول'); await page.fill('#c-sec', 'الف'); await page.fill('#c-fee', '1000')
    await btn(page, 'ذخیره', '.dlg'); await page.wait_for_timeout(300)
    check(f'[{W}] class created', await page.evaluate("() => EDU.DB.all('classes').length === 1"))
    # متعلم
    await page.evaluate("() => EDUI.go('students')"); await btn(page, 'اضافه کردن')
    await page.fill('#f-name', 'احمد کریمی'); await page.fill('#f-father', 'محمود'); await page.fill('#f-guardian', 'محمود کریمی'); await page.fill('#f-phone', '0799123456')
    await page.select_option('#f-class', index=1)
    await btn(page, 'ذخیره', '.dlg'); await page.wait_for_timeout(300)
    st = await page.evaluate("() => EDU.DB.all('students')[0]")
    check(f'[{W}] student created with code', st and st['code'] == 'S1001', st and st.get('code'))
    await page.evaluate("() => { const c = EDU.DB.all('classes')[0]; EDU.DB.put('students', {name:'زهرا', classId:c.id, phone:'0700111222', guardian:'علی', status:'active', code:'S1002'}); EDU.DB.put('students', {name:'مریم', classId:c.id, status:'active', code:'S1003'}); }")
    # ورود با اسکن
    await page.evaluate("() => EDUI.go('gate')"); await page.wait_for_timeout(300)
    await page.fill('#g-scan', 's1001'); await page.press('#g-scan', 'Enter'); await page.wait_for_timeout(500)
    res = await page.evaluate("() => document.getElementById('g-res').className + '|' + document.getElementById('g-res').innerText")
    check(f'[{W}] gate scan: entry recorded', 'in' in res.split('|')[0] and 'احمد' in res, res[:80])
    mark = await page.evaluate("() => { const s = EDU.DB.all('students').find(x=>x.code==='S1001'); return EDUI.d.markOf(s.id, EDU.today(), s.classId); }")
    check(f'[{W}] gate entry marks attendance', mark in ('p', 'l'), mark)
    wa = await page.evaluate("() => EDU.DB.all('walog').map(m => [m.kind, m.status, m.to, m.text])")
    check(f'[{W}] parent WhatsApp queued (manual mode)', len(wa) == 1 and wa[0][1] == 'pending' and 'احمد' in wa[0][3], wa)
    await page.fill('#g-scan', 'S1001'); await page.press('#g-scan', 'Enter'); await page.wait_for_timeout(300)
    dup = await page.evaluate("() => document.getElementById('g-res').innerText")
    check(f'[{W}] gate: repeated scan within a minute not duplicated', 'همین الان' in dup and len(await page.evaluate("() => EDU.DB.all('gate')")) == 1)
    await page.fill('#g-scan', 'XXXX'); await page.press('#g-scan', 'Enter'); await page.wait_for_timeout(300)
    check(f'[{W}] gate: unknown code shows error', await page.evaluate("() => document.getElementById('g-res').classList.contains('err')"))
    # حاضری
    await page.evaluate("() => EDUI.go('att')"); await page.wait_for_timeout(300)
    await btn(page, 'باقی غایب'); await page.wait_for_timeout(400)
    cnt = await page.evaluate("() => { const r = EDU.DB.all('att')[0]; return Object.values(r.marks).sort().join(''); }")
    check(f'[{W}] attendance: rest absent keeps present', cnt in ('aap', 'aal'), cnt)
    await page.evaluate("() => { window.__opened = []; window.open = function (u) { window.__opened.push(u); return {}; }; }")
    await btn(page, 'پیام به والدینِ غایبین'); await page.wait_for_timeout(400)
    # (2.1.25) متنِ رسمی و قابلِ ویرایش پیش از ارسال
    pv = await page.evaluate("() => { const t = document.querySelector('.ov #wc-t'); return t ? t.value : ''; }")
    check(f'[{W}] absent WhatsApp: formal editable text shown first', pv.startswith('السلام علیکم') and 'غیرحاضر' in pv and 'ادارهٔ' in pv and '{' not in pv, pv)
    await page.click('.ov .btn.wa'); await page.wait_for_timeout(400)
    ab = await page.evaluate("() => EDU.DB.all('walog').filter(m=>m.kind==='absent').length")
    check(f'[{W}] absent WhatsApp only for students with phone', ab == 1, ab)
    # کلیک روی دکمهٔ حاضری (زنده)
    await page.evaluate("() => { const b = document.querySelectorAll('.att')[2].querySelector('[data-v=e]'); b.click(); }"); await page.wait_for_timeout(400)
    ee = await page.evaluate("() => document.querySelectorAll('.att')[2].querySelector('[data-v=e]').classList.contains('on')")
    check(f'[{W}] attendance toggle live', ee)
    # فیس
    await page.evaluate("() => EDUI.go('fees')"); await page.click('.pg-tool'); await btn(page, 'ثبتِ فیسِ ماهانه'); await page.wait_for_timeout(200)
    pv = await page.evaluate("() => document.getElementById('g-pv').innerText")
    await btn(page, 'ثبت', '.dlg'); await page.wait_for_timeout(300)
    n = await page.evaluate("() => EDU.DB.all('inv').length")
    check(f'[{W}] monthly fees generated for 3', n == 3, pv)
    await page.click('.pg-tool'); await btn(page, 'ثبتِ فیسِ ماهانه'); await page.wait_for_timeout(200)
    pv2 = await page.evaluate("() => document.getElementById('g-pv').innerText"); await page.keyboard.press('Escape')
    check(f'[{W}] monthly fees not duplicated', 'قبلاً' in pv2, pv2)
    sid = await page.evaluate("() => EDU.DB.all('students').find(x=>x.code==='S1001').id")
    await page.evaluate(f"() => EDUI.payForm('{sid}')"); await page.wait_for_timeout(300)
    amt = await page.input_value('#pf-a')
    check(f'[{W}] pay form prefilled with balance', E2N(amt) == 1000, amt)
    await page.fill('#pf-a', '600'); await btn(page, 'ثبتِ دریافت', '.dlg'); await page.wait_for_timeout(300)
    bal = await page.evaluate(f"() => EDUI.d.balance('{sid}')")
    check(f'[{W}] balance after payment live', bal == 400, bal)
    # امتحان
    await page.evaluate("() => { const c = EDU.DB.all('classes')[0]; const x = EDU.DB.put('exams', {title:'چهارنیم‌ماهه', classId:c.id, date:EDU.today(), subjects:[{name:'ریاضی',max:100,pass:40},{name:'دری',max:50,pass:20}]}); EDUI.go('exams', {id:x.id}); }")
    await page.wait_for_timeout(400)
    await page.fill('input.mk >> nth=0', '۹۰'); await page.fill('input.mk >> nth=1', '45'); await page.wait_for_timeout(900)
    tot = await page.evaluate("() => document.querySelector('[data-tot]').innerText")
    check(f'[{W}] exam marks total live (Persian digits accepted)', '۱۳۵' in tot, tot)
    # گزارش‌ها و دیگر بخش‌ها بی‌خطا
    for sec in ['reports', 'tt', 'exp', 'notices', 'wa', 'settings', 'staff', 'dash']:
        await page.evaluate(f"() => EDUI.go('{sec}')"); await page.wait_for_timeout(250)
        await page.screenshot(path=f'/tmp/apx/EDU2_{sec}_{W}.png')
        bad = await page.evaluate("() => /نمایشِ این بخش ممکن نشد/.test(document.getElementById('e-view').innerText)")
        check(f'[{W}] section {sec} renders', not bad)
    for tab in ['att', 'attsum', 'fees', 'exam', 'fin', 'gate']:
        await page.evaluate(f"() => EDUI.go('reports', {{tab:'{tab}'}})"); await page.wait_for_timeout(200)
        bad = await page.evaluate("() => /نمایشِ این بخش ممکن نشد/.test(document.getElementById('e-view').innerText)")
        check(f'[{W}] report {tab} renders', not bad)
    await page.screenshot(path=f'/tmp/apx/EDU_dash_{W}.png', full_page=False)
    await page.evaluate("() => EDUI.go('gate')"); await page.wait_for_timeout(300); await page.screenshot(path=f'/tmp/apx/EDU_gate_{W}.png')
    await page.evaluate("() => EDUI.go('att')"); await page.wait_for_timeout(300); await page.screenshot(path=f'/tmp/apx/EDU_att_{W}.png')
    # پس از ۷ روز: فقط دیدن
    await page.evaluate("() => { localStorage.setItem('apexedu:guest_start', String(Date.now() - 8*86400000)); EDUI.banner(); }")
    can = await page.evaluate("() => EDU.Auth.canWrite()")
    msg = await page.evaluate("() => document.getElementById('e-banner').innerText")
    check(f'[{W}] guest expired: read-only with purchase message', (not can) and 'مهمانی شما تمام شده است' in msg, msg[:80])
    # داده‌ها بعد از بازکردنِ دوباره سرِ جایش (IndexedDB)
    await page.reload(); await ready(page)
    n2 = await page.evaluate("() => [EDU.DB.all('students').length, EDU.DB.all('pay').length, EDU.DB.all('marks').length]")
    check(f'[{W}] data persists after reload', n2 == [3, 1, 1], n2)
    check(f'[{W}] no page errors', not errs, errs)
    await ctx.close()

def E2N(s):
    s = str(s).translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹', '0123456789')).replace(',', '')
    try: return float(s)
    except Exception: return None

SESS = "localStorage.setItem('apexedu:jouya_sync_session', JSON.stringify({access_token:'at', refresh_token:'rt', expires_at: Math.floor(Date.now()/1000)+3600, email:'a@b.co', user_id:'u-1', workspaceId:'ws-edu', role:'owner'})); localStorage.setItem('__apex:active_module','education');"

async def sync_flow(b):
    srv = Srv()
    srv.rows[('ws-edu', 'classes', 'c-remote')] = {'workspace_id': 'ws-edu', 'collection': 'classes', 'record_id': 'c-remote', 'data': {'id': 'c-remote', 'name': 'صنفِ نهم', 'fee': 1500}, 'deleted_at': None, 'updated_at': '2026-12-01T00:00:00+00:00'}
    ctx, page, errs = await newctx(b, srv, 1366, SESS)
    await page.goto(BASE + '?apex_module=education'); await ready(page); await page.wait_for_timeout(2500)
    check('sync: remote class pulled', await page.evaluate("() => !!EDU.DB.get('classes','c-remote')"))
    await page.evaluate("() => EDU.DB.put('students', {name:'نوید', classId:'c-remote', status:'active', code:'S1001'})")
    await page.wait_for_timeout(3500)
    pushed = [k for k in srv.rows if k[1] == 'students']
    check('sync: new student pushed to school records', len(pushed) == 1, pushed)
    hdr = [c for c in srv.calls if c[0] == 'POST' and 'edu_records' in c[1]]
    check('sync: push uses upsert on workspace/collection/record', hdr and 'on_conflict=workspace_id,collection,record_id' in hdr[-1][1])
    check('sync: device registered', any('register_device' in c[1] for c in srv.calls))
    # حذف → deleted_at
    await page.evaluate("() => EDU.DB.del('students', EDU.DB.all('students')[0].id)"); await page.wait_for_timeout(3500)
    row = [v for k, v in srv.rows.items() if k[1] == 'students'][0]
    check('sync: delete sent as deleted_at (soft)', bool(row['deleted_at']))
    # تغییرِ دستگاهِ دیگر
    srv.rows[('ws-edu', 'students', 's-x')] = {'workspace_id': 'ws-edu', 'collection': 'students', 'record_id': 's-x', 'data': {'id': 's-x', 'name': 'از دستگاهِ دیگر', 'classId': 'c-remote', 'status': 'active'}, 'deleted_at': None, 'updated_at': srv.ts()}
    await page.evaluate("() => EDU.Sync.run()"); await page.wait_for_timeout(800)
    check('sync: other device change appears live', await page.evaluate("() => !!EDU.DB.get('students','s-x')"))
    # «کسب‌وکارهای من» → برنامهٔ دیگر
    await page.evaluate("() => EDUI.go('dash')"); await page.wait_for_timeout(300)
    # (2.1.32) «کسب‌وکارهای بیشتر من» زیرِ نامِ مکتب در صفحهٔ اصلی؛ پروفایل فقط اپلیکیشنِ فعلی
    await page.wait_for_timeout(1300)
    await page.evaluate("() => { var b = document.querySelector('#apx-mb .apx-mb-btn'); if (b) b.click(); }"); await page.wait_for_timeout(400)
    mm = await page.evaluate("() => (document.getElementById('apx-mb-pop') || {}).innerText || ''")
    check('«کسب‌وکارهای بیشتر من» (under the school name) lists the other app (store) for switching', 'اپیکس استور منیجر' in mm and 'دکان' in mm, mm[:200])
    await page.evaluate("() => { var p = document.getElementById('apx-mb-pop'); if (p) document.body.click(); }")
    await page.click('#nd-profile-btn'); await page.wait_for_timeout(700)
    await page.click('#nd-profile-btn')
    # کدِ ختم‌شده → فقط دیدن
    srv.lic = {'ok': True, 'active': True, 'expired': True, 'expires_at': '2026-01-01'}
    await page.evaluate("() => EDU.Auth.license().then(EDUI.banner)"); await page.wait_for_timeout(400)
    check('expired license: banner + read-only', await page.evaluate("() => !EDU.Auth.canWrite() && /تمام شده/.test(document.getElementById('e-banner').innerText)"))
    # واتساپِ خودکار
    srv.lic = {'ok': True, 'active': True, 'expired': False}
    await page.evaluate("() => EDU.Auth.license()"); await page.wait_for_timeout(300)
    await page.evaluate("() => EDUI.go('settings', {tab:'wa'})"); await page.wait_for_timeout(300)
    await page.check('input[name=wm][value=auto]'); await page.fill('#wa-pid', '123456'); await page.fill('#wa-tok', 'secret-token'); await page.fill('#wa-tpl', 'school_notice')
    await btn(page, 'ذخیرهٔ روشِ ارسال'); await page.wait_for_timeout(800)
    setcall = [c for c in srv.calls if 'apex_wa_config_set' in c[1]]
    check('WA settings saved via server (token not stored locally)', setcall and setcall[-1][2]['p']['token'] == 'secret-token' and 'secret-token' not in await page.evaluate("() => JSON.stringify(localStorage)"))
    check('WA automatic mode on', await page.evaluate("() => EDU.WA.auto()"))
    await page.evaluate("() => { EDU.DB.put('students', {id:'s-wa', name:'سمیر', classId:'c-remote', phone:'0788000111', guardian:'کریم', status:'active', code:'S2001'}); }")
    await page.evaluate("() => EDUI.go('gate')"); await page.wait_for_timeout(300)
    await page.fill('#g-scan', 'S2001'); await page.press('#g-scan', 'Enter'); await page.wait_for_timeout(1200)
    check('WA auto: entry message sent through server', len(srv.sent) == 1 and srv.sent[0]['to'] == '0788000111' and srv.sent[0]['params'], srv.sent)
    st = await page.evaluate("() => EDU.DB.all('walog').map(m=>m.status)")
    check('WA auto: log marked sent', st == ['sent'], st)
    check('sync: no page errors', not errs, errs)
    await ctx.close()

HOOK = """(() => { let A; Object.defineProperty(window, '__APEX', { configurable: true, get(){ return A; }, set(v){ A = v; if (!window.__hoSet && window.__HO) { v.handoff = window.__HO; window.__hoSet = 1; } } }); })();"""

async def register_flow(b):
    srv = Srv()
    init = GUEST + "localStorage.setItem('apexedu:guest_start', String(Date.now()));"
    ctx, page, errs = await newctx(b, srv, 1366, init)
    await page.goto(BASE + '?apex_module=education'); await ready(page)
    await page.evaluate("() => { const c = EDU.DB.put('classes', {name:'صنفِ دوم'}); EDU.DB.put('students', {name:'مهمان‌شاگرد', classId:c.id, status:'active', code:'S1001'}); }")
    await page.wait_for_timeout(300)
    # ساختِ حساب از صفحهٔ آغاز (همان کاری که صفحهٔ آغاز به برنامه می‌دهد)
    await ctx.add_init_script("window.__HO = {mode:'register', f:{fullName:'مدیر', bizName:'لیسهٔ امید', phone:'0700', address:'کابل', email:'a@b.co', password:'secret1', code:'ABCD-EFGH-IJKL'}};" + HOOK)
    await page.goto(BASE + '?apex_module=education'); await ready(page); await page.wait_for_timeout(2500)
    calls = [c[1].split('?')[0] for c in srv.calls]
    check('register: account created then school created then code claimed', '/auth/v1/signup' in calls and any('apex_bootstrap_workspace' in c for c in calls) and any('claim_license' in c for c in calls))
    boot = [c for c in srv.calls if 'apex_bootstrap_workspace' in c[1]][0][2]
    check('register: school created as education', boot['p_type'] == 'education' and boot['p_name'] == 'لیسهٔ امید', boot)
    claim = [c for c in srv.calls if 'claim_license' in c[1]][0][2]
    check('register: one multi-app code passed as-is', claim['p_code'] == 'ABCD-EFGH-IJKL', claim)
    name = await page.evaluate("() => EDUI.d.settings().name")
    check('register: school name set', name == 'لیسهٔ امید', name)
    moved = await page.evaluate("() => EDU.DB.all('students').map(s=>s.name)")
    check('register: guest data kept in new school', 'مهمان‌شاگرد' in moved, moved)
    check('register: guest mode ended', await page.evaluate("() => !EDU.Auth.isGuest() && EDU.Auth.signedIn()"))
    pushed = [k for k in srv.rows if k[1] == 'students']
    await page.wait_for_timeout(3000)
    pushed = [k for k in srv.rows if k[1] == 'students']
    check('register: guest data pushed to server', len(pushed) == 1, pushed)
    check('register: no page errors', not errs, errs)
    await ctx.close()

# نسخهٔ نصب‌شدهٔ قبلی: لانچر «ایجوکیشن» را نمی‌شناسد → از پروفایلِ فروشگاه/کسب‌وکارهای من باز شود
OLD = """(() => { let C, first = true; Object.defineProperty(window, 'APEX_CONFIG', { configurable: true, get(){ return C; }, set(v){ if (first && v && v.modules) { v.modules = v.modules.filter(m => m.id !== 'education'); first = false; } C = v; } }); })();"""

async def old_install(b):
    sys.path.insert(0, '/tmp/dj')
    from seed import SEED
    srv = Srv()
    ctx, page, errs = await newctx(b, srv, 1366, OLD + SEED + "localStorage.setItem('__apex:active_module','store');" + SESS.replace("localStorage.setItem('__apex:active_module','education');", ''))
    await page.goto(BASE); await page.wait_for_function("typeof window.showSection === 'function' && !!window.APEX_PROFILE", timeout=40000); await page.wait_for_timeout(1500)
    known = await page.evaluate("() => !!(window.__APEX.moduleById && window.__APEX.moduleById('education'))")
    check('old install: launcher does not know education', not known)
    await page.evaluate("() => window.APEX_PROFILE.switchTo('education')")
    await ready(page); await page.wait_for_timeout(800)
    check('old install: education opened from store', await page.evaluate("() => !!window.EDU && !!document.querySelector('.e-bnav')"))
    # بازکردنِ دوبارهٔ برنامه → دوباره ایجوکیشن (نه فروشگاه)
    await page.goto(BASE); await page.wait_for_function("() => window.EDUI && document.getElementById('e-view') && document.getElementById('e-view').children.length > 0", timeout=40000)
    check('old install: reopen returns to education', await page.evaluate("() => !!window.EDU"))
    check('old install: no page errors', not [e for e in errs if "addEventListener" not in e], errs)
    await ctx.close()

async def shell_lists(b):
    srv = Srv()
    ctx, page, errs = await newctx(b, srv, 1366, "localStorage.setItem('__apex:auth', JSON.stringify({tab:'register'}));")
    await page.goto(BASE); await page.wait_for_timeout(2500)
    txt = await page.evaluate("() => document.body.innerText")
    check('APEX start page lists APEX EDUCATION', 'اپیکس ایجوکیشن' in txt)
    check('APEX start page has no technical word «ماژول»', 'ماژول' not in txt)
    await page.screenshot(path='/tmp/apx/EDU_shell.png')
    await ctx.close()

async def avail(b):
    sys.path.insert(0, '/tmp/dj')
    from seed import SEED
    srv = Srv()
    ctx, page, errs = await newctx(b, srv, 1366, SEED + "localStorage.setItem('__apex:active_module','store');")
    await page.goto(BASE + '?apex_module=store'); await page.wait_for_function("typeof window.showSection === 'function' && !!window.APEX_PROFILE && !!window.APEX_PROFILE.checkAvailable", timeout=40000); await page.wait_for_timeout(1500)
    await page.evaluate("""() => { const B = window.APEX_BRIDGE; window.__rpc = []; B.session = () => ({access_token:'x', workspaceId:'ws-1', email:'a@b.co'});
      B.onUnified = true;
      B.rpc = (fn, body) => { window.__rpc.push([fn, body]);
        if (fn === 'apex_available_modules') return Promise.resolve(window.__rpc.filter(x=>x[0]==='claim_license').length ? [] : [{business_type:'education', code:'AAAA-BBBB-EDUCATION', name:'اپیکس ایجوکیشن'}]);
        if (fn === 'apex_bootstrap_workspace') return Promise.resolve({ok:true, workspace_id:'ws-e'});
        if (fn === 'claim_license') return Promise.resolve({ok:true});
        if (fn === 'apex_my_workspaces') return Promise.resolve([]);
        return Promise.resolve({ok:true}); }; }""")
    snap = "() => JSON.stringify(Object.keys(localStorage).filter(k => k.indexOf('__apex:') !== 0 && k.indexOf('apexedu:') !== 0).sort().map(k => [k, localStorage.getItem(k)]))"
    before = await page.evaluate(snap)
    await page.evaluate("() => window.APEX_PROFILE.checkAvailable(true)"); await page.wait_for_timeout(600)
    t = await page.evaluate("() => document.body.innerText")
    check('store: new app offered after admin approval', 'برنامهٔ تازه برای حسابِ شما' in t and 'اپیکس ایجوکیشن' in t)
    check('store: offer has no technical words', 'ماژول' not in t)
    await page.evaluate("() => document.getElementById('apx-av-ok').click()"); await page.wait_for_timeout(800)
    calls = await page.evaluate("() => window.__rpc.map(x => x[0] + ':' + JSON.stringify(x[1]))")
    check('store: add app = create school + claim its code', any('apex_bootstrap_workspace:{"p_type":"education"' in c for c in calls) and any('claim_license:{"p_code":"AAAA-BBBB-EDUCATION","p_workspace":"ws-e"}' in c for c in calls), calls)
    t2 = await page.evaluate("() => document.body.innerText")
    check('store: confirmation with go-to button', 'افزوده شد' in t2 and 'رفتن به' in t2)
    after = await page.evaluate(snap)
    check('store: existing store data untouched', before == after and len(before) > 10, len(before))
    check('store: no page errors', not [e for e in errs if 'addEventListener' not in e], errs)
    await ctx.close()

async def switching(b):
    sys.path.insert(0, '/tmp/dj')
    from seed import SEED
    # ۱) مهمانِ ایجوکیشن → استور (مهمان) → دوباره ایجوکیشن، از «برنامه‌های من» در پروفایل؛ بی صفحهٔ ورود
    srv = Srv()
    ctx, page, errs = await newctx(b, srv, 1366, "if (!sessionStorage.getItem('__t')) { sessionStorage.setItem('__t','1'); localStorage.setItem('apexedu:apx_guest','1'); localStorage.setItem('__apex:active_module','education'); }")
    await page.goto(BASE + '?apex_module=education'); await ready(page)
    await page.evaluate("() => EDU.DB.put('classes', {name:'صنفِ مهمان'})"); await page.wait_for_timeout(300)
    await page.click('#nd-profile-btn'); await page.wait_for_timeout(600)
    pop = await page.evaluate("() => document.getElementById('nd-profile-pop').innerText")
    check('guest: profile shows «برنامه‌های من» with all three apps', 'برنامه‌های من' in pop and 'اپیکس استور منیجر' in pop and 'اپیکس پمپ استیشن' in pop and 'اپیکس ایجوکیشن' in pop, pop[:300])
    check('guest: profile has no staff-login / technical items', 'ورودِ کاربر' not in pop and 'ماژول' not in pop)
    await page.evaluate("() => [...document.querySelectorAll('#apx-pp-biz [data-biz]')].find(b => b.getAttribute('data-biz') === 'store').click()")
    await page.wait_for_function("typeof window.showSection === 'function' && window.JouyaDemo && window.JouyaDemo.isActive && window.JouyaDemo.isActive()", timeout=40000)
    await page.wait_for_timeout(1500)
    auth_vis = await page.evaluate("() => { var o = document.getElementById('auth-screen-overlay'); return !!(o && o.offsetParent && getComputedStyle(o).opacity !== '0'); }")
    check('guest edu → store: opens store as guest, no login page', not auth_vis)
    await page.evaluate("() => window.APEX_PROFILE.switchTo('education')")
    await ready(page)
    st = await page.evaluate("() => [EDU.Auth.isGuest(), EDU.DB.all('classes').map(c => c.name)]")
    check('store guest → education: back to the same guest data (no mixing)', st[0] and st[1] == ['صنفِ مهمان'], st)
    check('switching: no page errors', not [e for e in errs if 'addEventListener' not in e], errs)
    await ctx.close()
    # ۲) حسابِ واردشدهٔ استور → ایجوکیشن بی‌پرسیدنِ رمز (نشستِ جدا)
    srv = Srv()
    ctx, page, errs = await newctx(b, srv, 1366, SEED + "if (!sessionStorage.getItem('__t')) { sessionStorage.setItem('__t','1'); localStorage.setItem('__apex:active_module','store'); localStorage.setItem('__apex:acct_ws', JSON.stringify({at:Date.now(), email:'a@b.co', list:[{workspace_id:'ws-store', name:'دکان', business_type:'store', role:'owner'},{workspace_id:'ws-edu', name:'لیسه', business_type:'education', role:'owner'}]})); }")
    await page.goto(BASE + '?apex_module=store'); await page.wait_for_function("typeof window.showSection === 'function' && !!window.APEX_PROFILE", timeout=40000); await page.wait_for_timeout(1200)
    await page.evaluate("() => { const B = window.APEX_BRIDGE; B.session = () => ({access_token:'at', workspaceId:'ws-store', email:'a@b.co'}); }")
    # (2.1.32) پروفایل فقط اپلیکیشنِ فعلی؛ رفتن به برنامه‌های دیگرِ حساب از «کسب‌وکارهای بیشتر من» زیرِ نامِ کسب‌وکار
    await page.evaluate("() => { showSection('dashboard'); }"); await page.wait_for_timeout(1600)
    await page.evaluate("() => { ndToggleProfile({stopPropagation(){}}); }"); await page.wait_for_timeout(600)
    pop = await page.evaluate("() => (document.getElementById('nd-profile-pop') || {}).innerText || ''")
    check('store (signed-in): profile shows only the current app', 'اپلیکیشنِ فعلی' in pop and 'اپیکس استور منیجر' in pop and 'برنامه‌های من' not in pop, pop[-200:])
    await page.evaluate("() => { if (window.ndCloseProfile) ndCloseProfile(); var b = document.querySelector('#apx-mb .apx-mb-btn'); if (b) b.click(); }"); await page.wait_for_timeout(400)
    mb = await page.evaluate("() => (document.getElementById('apx-mb-pop') || {}).innerText || ''")
    check('store (signed-in): «کسب‌وکارهای بیشتر من» lists education', 'اپیکس ایجوکیشن' in mb, mb)
    await page.evaluate("() => document.querySelector('#apx-mb-pop [data-mb=education]').click()")
    await page.wait_for_function("() => window.EDU && window.EDUI && document.getElementById('e-view') && document.getElementById('e-view').children.length > 0", timeout=40000)
    await page.wait_for_timeout(800)
    st = await page.evaluate("() => [EDU.Auth.signedIn(), (EDU.Auth.session() || {}).workspaceId, (EDU.Auth.session() || {}).refresh_token]")
    check('store → education: signed in without asking password (own session)', st == [True, 'ws-edu', 'rt2'], st)
    check('store → education: fork asked only for education', getattr(srv, 'forked', None) == {'module': 'education'}, getattr(srv, 'forked', None))
    # ۳) ایجوکیشن → استور که روی این دستگاه نشست ندارد: فقط تأییدِ رمز در همین صفحه (نه صفحهٔ ورود)
    await page.evaluate("() => window.APEX_PROFILE.switchTo('store')"); await page.wait_for_timeout(500)
    t = await page.evaluate("() => document.body.innerText")
    check('education → store (first time on device): password confirm in place, no login page', 'رفتن به «اپیکس استور منیجر»' in t, t[-200:])
    check('switch 2/3: no page errors', not [e for e in errs if 'addEventListener' not in e], errs)
    await ctx.close()

async def ui_bits(b):
    srv = Srv()
    ctx, page, errs = await newctx(b, srv, 1366, GUEST)
    await page.goto(BASE + '?apex_module=education'); await ready(page)
    await page.evaluate("() => { const c = EDU.DB.put('classes', {name:'صنفِ اول'}); EDU.DB.put('students', {name:'نوید', classId:c.id, status:'active', code:'S1001', phone:'0700111222'}); EDUI.go('students'); }")
    await page.wait_for_timeout(400)
    head = await page.evaluate("() => [!!document.querySelector('.pg-head .pg-back'), document.querySelector('.pg-head h2').textContent, !!document.querySelector('.pg-search'), !!document.querySelector('.e-fab')]")
    check('list page: navy header with back, title, search and add button (like store)', head[0] and head[1] == 'لیست متعلمین' and head[2] and head[3], head)
    await page.click('.lst .kb'); await page.wait_for_timeout(300)
    items = await page.evaluate("() => [...document.querySelectorAll('.kbm button')].map(b => b.textContent.trim())")
    check('row ⋮ menu has related actions', all(x in items for x in ['پروفایل و حساب', 'ویرایش', 'دریافتِ فیس', 'پیام به والدین', 'چاپِ کارت', 'حذف']), items)
    await page.click('.kbm button >> text=دریافتِ فیس'); await page.wait_for_timeout(300)
    check('⋮ → دریافتِ فیس opens payment for that student', await page.evaluate("() => document.querySelector('.dlg .dh b').textContent === 'دریافتِ فیس' && document.getElementById('pf-s').selectedOptions[0].textContent.indexOf('نوید') === 0"))
    await page.keyboard.press('Escape')
    await page.evaluate("() => EDUI.go('dash')"); await page.wait_for_timeout(300)
    await page.click('#e-menu'); await page.wait_for_timeout(300)
    dr = await page.evaluate("() => document.querySelector('.e-drawer').innerText")
    check('☰ drawer like store settings (with logout)', 'تنظیمات' in dr and 'اطلاعات مکتب' in dr and 'خروج' in dr, dr[:120])
    await page.click('.e-drawer [data-k=dark]'); await page.wait_for_timeout(200)
    check('dark mode uses the same body.dark-mode as store', await page.evaluate("() => document.body.classList.contains('dark-mode') && localStorage.getItem('apexedu:dark') === '1'"))
    await page.click('.e-dov'); await page.wait_for_timeout(200)
    await page.screenshot(path='/tmp/apx/EDU2_dark.png')
    for sec in ['att', 'fees', 'exp', 'exams', 'classes', 'staff', 'wa', 'notices', 'tt', 'reports', 'settings', 'gate']:
        await page.evaluate(f"() => EDUI.go('{sec}')"); await page.wait_for_timeout(200)
        ok = await page.evaluate("() => !!document.querySelector('.pg-head .pg-back') && !/نمایشِ این بخش ممکن نشد/.test(document.body.innerText)")
        check(f'page {sec}: unified header', ok)
    tech = await page.evaluate("() => /ماژول/.test(document.body.innerText)")
    check('no technical words in education', not tech)
    check('ui bits: no page errors', not errs, errs)
    await ctx.close()

async def main():
    which = sys.argv[1:] or ['guest', 'sync', 'reg', 'old', 'shell', 'avail', 'switch', 'ui']
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if 'guest' in which:
            await guest_flow(b, 1366); await guest_flow(b, 390)
        if 'sync' in which: await sync_flow(b)
        if 'reg' in which: await register_flow(b)
        if 'old' in which: await old_install(b)
        if 'shell' in which: await shell_lists(b)
        if 'avail' in which: await avail(b)
        if 'switch' in which: await switching(b)
        if 'ui' in which: await ui_bits(b)
        await b.close()
    print('\nRESULT: %d pass, %d fail' % (len(OK), len(BAD)))
    if BAD: print('FAILED:', BAD)

asyncio.run(main())
