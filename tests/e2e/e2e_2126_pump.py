# APEX 2.1.26 — پمپ استیشن: تغییراتِ باقی‌ماندهٔ استور منیجر
#  ۱) «آخرین تغییرات» میانِ دستگاه‌ها سینک می‌شود (بالا رفتن + رسیدن از دستگاهِ دیگر)
#  ۲) چرخِ موس عددِ فیلدِ عددی را عوض نمی‌کند
#  ۳) تاریخِ میلادیِ انتخاب‌شده در فیلد میلادی دیده می‌شود؛ مقدارِ ذخیره‌شده شمسی می‌ماند
#  ۴) ویرایشِ ذخیره از لیستِ انتخابِ بل و برگشت به همان لیست با حالتِ انتخاب
import asyncio, json, sys, os
from urllib.parse import urlparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from seed import SEED
U = 'https://osddigmzfrxiryzerlro.supabase.co'
SESS0 = "localStorage.setItem('jouya_sync_session', JSON.stringify({access_token:'tok', refresh_token:'r', expires_at: Date.now()+99999999, workspaceId:'ws-1', email:'t@x.com'})); localStorage.setItem('jouya_sync_workspace','ws-1'); localStorage.setItem('jouya_sync_migrated','true');"
SESS = "['', 'apexps:'].forEach(function(P){ " + SESS0.replace("localStorage.setItem('", "localStorage.setItem(P+'") + " });"
R = []
def rep(ok, name, info=''):
    R.append((ok, name)); print(('PASS' if ok else 'FAIL'), name, json.dumps(info, ensure_ascii=False)[:300] if info != '' else '')
POSTS = []; SERVE = {'on': False}
INCOMING = [{'record_id': 'setting:changelog:777', 'updated_at': '2026-12-22T10:00:00+00:00', 'revision': 1, 'deleted_at': None, 'device_key': 'other',
             'workspace_id': 'ws-1', 'data': {'key': 'changelog:777', 'value': {'id': 777, 'ts': 1766397600000, 'action': 'ثبت', 'entity': 'ذخیره', 'description': 'از دستگاهِ دیگر'}}}]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(service_workers='block', viewport={'width': 1366, 'height': 820})
        await ctx.add_init_script(SEED + ';' + SESS + "localStorage.setItem('__apex:active_module','pump');")
        async def h(route):
            req = route.request; u = urlparse(req.url)
            if req.method == 'GET' and u.path == '/rest/v1/store_settings' and SERVE['on']:
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps(INCOMING))
            if req.method == 'POST' and u.path.startswith('/rest/v1/') and '/rpc/' not in u.path:
                body = json.loads(req.post_data or '[]')
                POSTS.append((u.path, body))
                out = [{'record_id': r['record_id'], 'revision': 2, 'updated_at': '2026-12-22T11:00:00+00:00', 'data': r.get('data')} for r in body]
                if 'select=' in (u.query or ''): out = [{k: v for k, v in o.items() if k != 'data'} for o in out]
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps(out))
            if 'license' in req.url: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'status': 'active', 'active': True, 'valid': True, 'expired': False, 'expires_at': None}))
            if 'device' in req.url: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'status': 'approved'}))
            return await route.fulfill(status=200, content_type='application/json', body='[]')
        await ctx.route(U + '/**', h)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(os.environ.get('APEX_BASE', 'http://127.0.0.1:8765/apex/index.html') + '?apex_module=pump')
        fr = None
        for _ in range(80):
            for f in pg.frames:
                try:
                    if await f.evaluate("() => typeof db !== 'undefined' && !!window.JouyaSync && !!window.JouyaSync.pushNow && typeof showSection === 'function'"):
                        fr = f; break
                except Exception: pass
            if fr: break
            await pg.wait_for_timeout(500)
        if not fr:
            rep(False, 'pump loaded'); await b.close(); return
        await pg.wait_for_timeout(3500)
        await fr.evaluate("() => { var o = document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")

        # ── ۱) «آخرین تغییرات» ──
        await fr.evaluate("() => addChangelog('ثبت', 'ذخیره', {name: 'تیلِ آزمایشی'}, 'ثبت ذخیره')")
        await pg.wait_for_timeout(300)
        await fr.evaluate("() => window.JouyaSync.pushNow()"); await pg.wait_for_timeout(2000)
        cl = [r for (path, body) in POSTS if path.endswith('/store_settings') for r in body if str(r.get('record_id', '')).startswith('setting:changelog:')]
        rep(len(cl) >= 1 and cl[0]['data']['value'].get('description') == 'ثبت ذخیره', 'CHANGELOG new entry goes up to the account (one row per entry)', [c['record_id'] for c in cl][:3])
        n0 = len(cl)
        await fr.evaluate("() => window.JouyaSync.pushNow()"); await pg.wait_for_timeout(1500)
        cl2 = [r for (path, body) in POSTS if path.endswith('/store_settings') for r in body if str(r.get('record_id', '')).startswith('setting:changelog:')]
        rep(len(cl2) == n0, 'CHANGELOG same entry is not sent again', [n0, len(cl2)])
        SERVE['on'] = True
        for _ in range(3):
            await fr.evaluate("() => window.JouyaSync.pullNow()"); await pg.wait_for_timeout(800)
        got = await fr.evaluate("() => (JSON.parse(localStorage.getItem('changelog') || '[]')).map(e => [String(e.id), e.description])")
        ids = [g[0] for g in got]
        rep('777' in ids and len(got) >= 2, 'CHANGELOG entry from another device appears here; local entries kept', got[-3:])
        SERVE['on'] = False

        # ── ۲) چرخِ موس ──
        r = await fr.evaluate("""() => { showSection('products-form' in {} ? 'x' : 'meter-readings'); var i = document.createElement('input'); i.type = 'number'; i.value = '5'; i.id = '__t_num'; document.body.appendChild(i); i.focus();
            var f1 = document.activeElement === i; i.dispatchEvent(new WheelEvent('wheel', {deltaY: 100, bubbles: true}));
            var out = [f1, document.activeElement === i, i.value]; i.remove(); return out; }""")
        rep(r[0] and not r[1] and r[2] == '5', 'WHEEL scrolling over a number field does not change it', r)

        # ── ۳) تاریخِ میلادی ──
        r = await fr.evaluate("""() => {
            var el = document.getElementById('meter-date'); if (!el) return ['no field'];
            var VD = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
            el.value = '1405/10/01 10:30';
            window.apexCalSetMode(el, 'g');
            var shown = VD.get.call(el), kept = el.value;
            window.apexCalSetMode(el, 's');
            return [shown, kept, VD.get.call(el)]; }""")
        rep(r[0] == '2026/12/22 10:30' and r[1] == '1405/10/01 10:30' and r[2] == '1405/10/01 10:30', 'DATE Gregorian shown in field, Persian date kept for saving/reports', r)
        r = await fr.evaluate("""async () => {
            var el = document.getElementById('meter-date'); el.value = '1405/10/01 10:30';
            openDualCalendarPicker('meter-date');
            await new Promise(r => setTimeout(r, 300));
            var ov = document.getElementById('_dual_cal_overlay'); if (!ov) return ['no picker'];
            // روزِ ۲۲ دسامبر ۲۰۲۶ از تبِ میلادی (همان دکمه‌ای که تقویم می‌سازد)
            var btn = document.createElement('button'); btn.type = 'button';
            btn.setAttribute('data-mi-d', '22'); btn.setAttribute('data-mi-m', '12'); btn.setAttribute('data-mi-y', '2026');
            btn.setAttribute('onclick', "selectDualCalDate(this, 'miladi', 'meter-date')"); ov.appendChild(btn);
            btn.click(); await new Promise(r => setTimeout(r, 200));
            var VD = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
            var out = [VD.get.call(el), el.value, btn.getAttribute('data-mi-y') + '/' + btn.getAttribute('data-mi-m') + '/' + btn.getAttribute('data-mi-d')];
            window.apexCalSetMode(el, 's'); return out; }""")
        ok = len(r) == 3 and r[0].startswith(r[2].split('/')[0]) and int(r[1].split('/')[0]) < 1700
        rep(ok, 'DATE picking a Gregorian day keeps it Gregorian in the field; saved value stays Persian', r)

        # ── ۴) ویرایش از لیستِ انتخاب ──
        await fr.evaluate("() => { if (!(db.getAllProducts ? db.getAllProducts() : db.getProducts()).some(p => p.name === 'تیلِ آزمونی')) db.saveProduct({name: 'تیلِ آزمونی', unit: 'لیتر', categoryMain: 'دیزل', fuelType: 'دیزل', salePrices: {AFN: 70}, purchasePrices: {AFN: 60}}); }")
        await fr.evaluate("() => { showSection('sales-form'); var i = document.querySelector('#sales-items-body .item-name, #sales-items-body input[type=text]'); showAllProductsForField(i || document.createElement('input'), false); }")
        await pg.wait_for_timeout(800)
        r = await fr.evaluate("() => [document.querySelector('.section.active') && document.querySelector('.section.active').id, document.querySelectorAll('#products-list .apx-pick-edit').length, Array.from(document.querySelectorAll('#products-list button')).filter(x => x.textContent.trim() === 'انتخاب').length]")
        rep(r[0] == 'products-list' and r[1] >= 1 and r[2] >= 1, 'PICK list shows «انتخاب» and an edit button for each item', r)
        before = await fr.evaluate("() => JSON.stringify((db.getAllProducts ? db.getAllProducts() : db.getProducts()).find(p => p.name === 'تیلِ آزمونی'))")
        await fr.evaluate("() => { var pid = (db.getAllProducts ? db.getAllProducts() : db.getProducts()).find(p => p.name === 'تیلِ آزمونی').id; var b = Array.from(document.querySelectorAll('#products-list .apx-pick-edit')).find(x => (x.getAttribute('onclick') || '').indexOf('(' + pid + ')') !== -1); b.click(); }")
        await pg.wait_for_timeout(600)
        r1 = await fr.evaluate("() => [document.querySelector('.section.active').id, (document.getElementById('productForm') || {}).dataset ? document.getElementById('productForm').dataset.editId : null]")
        await fr.evaluate("() => productFormGoBack()"); await pg.wait_for_timeout(600)
        r2 = await fr.evaluate("() => [document.querySelector('.section.active').id, document.querySelectorAll('#products-list .apx-pick-edit').length, !!_productPickerInput]")
        rep(r1[1] and r2[0] == 'products-list' and r2[1] >= 1 and r2[2], 'PICK edit opens the form; back returns to the same pick list', [r1, r2])
        await fr.evaluate("() => { var pid = (db.getAllProducts ? db.getAllProducts() : db.getProducts()).find(p => p.name === 'تیلِ آزمونی').id; var b = Array.from(document.querySelectorAll('#products-list .apx-pick-edit')).find(x => (x.getAttribute('onclick') || '').indexOf('(' + pid + ')') !== -1); b.click(); }")
        await pg.wait_for_timeout(600)
        await fr.evaluate("() => { var f = document.getElementById('productForm'); var s = f.querySelector('button[type=submit]'); if (s) s.click(); else f.requestSubmit(); }")
        await pg.wait_for_timeout(900)
        await fr.evaluate("() => { var m = document.querySelector('.modal.active .btn-primary, #message-modal.active button'); if (m) m.click(); }")
        r3 = await fr.evaluate("() => [document.querySelector('.section.active').id, document.querySelectorAll('#products-list .apx-pick-edit').length, !!_productPickerInput]")
        after = await fr.evaluate("() => JSON.stringify((db.getAllProducts ? db.getAllProducts() : db.getProducts()).find(p => p.name === 'تیلِ آزمونی'))")
        b0 = json.loads(before); a0 = json.loads(after)
        # (فرمِ ذخیره «خالی» را صفر ثبت می‌کند؛ همان رفتارِ ویرایشِ عادی)
        same = all(b0.get(k) == a0.get(k) for k in ('salePrices', 'purchasePrices', 'unit')) and float(b0.get('initialStock') or 0) == float(a0.get('initialStock') or 0)
        rep(r3[0] == 'products-list' and r3[1] >= 1 and r3[2] and same, 'PICK saving the edit returns to the pick list; item values unchanged', [r3, same])
        await fr.evaluate("() => { var b = Array.from(document.querySelectorAll('#products-list button')).find(x => x.textContent.trim() === 'انتخاب'); b && b.click(); }")
        await pg.wait_for_timeout(700)
        r4 = await fr.evaluate("() => document.querySelector('.section.active').id")
        rep(r4 == 'sales-form', 'PICK «انتخاب» still returns to the bill', r4)
        rep(not [e for e in errs if 'addEventListener' not in e], 'no page errors', errs[:3])
        await b.close()
    f = [n for ok, n in R if not ok]
    print('PASS', len(R) - len(f), 'FAIL', len(f), f)
asyncio.run(main())
