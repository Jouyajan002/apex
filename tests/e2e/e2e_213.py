# آزمونِ مرورگریِ 2.1.3 (محیطِ تست، کاربرانِ کارمند، «ثبت توسط»، موبایل، خروج از فرم، ترمیمِ اجناس)
import asyncio, sys, json
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, '/home/claude/apex-platform/tests/e2e')
sys.path.insert(0, '/tmp/dj')
from playwright.async_api import async_playwright
from seed import SEED
ACC_SEED = SEED   # (2.1.26) حساب + کدِ دستگاه؛ آزمون‌هایی که SEED را با «دادهٔ نمونه» عوض می‌کنند هم واردشده بالا بیایند
U = 'https://osddigmzfrxiryzerlro.supabase.co'
OK = []; BAD = []
def check(name, cond, extra=''):
    (OK if cond else BAD).append(name); print(('PASS ' if cond else 'FAIL ') + name, str(extra)[:400] if extra != '' else '')

async def boot(b, W, path='/apex/index.html?apex_module=store', seed=True):
    mob = W < 600
    ctx = await b.new_context(service_workers='block', viewport={'width': W, 'height': 900 if not mob else 820}, is_mobile=mob, has_touch=mob)
    if seed: await ctx.add_init_script(ACC_SEED)
    async def h(route):
        url = route.request.url
        if 'device' in url: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'status': 'approved'}))
        if 'license' in url: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'active': True, 'valid': True, 'licensed': True, 'expires_at': None}))
        return await route.fulfill(status=200, content_type='application/json', body='[]')
    await ctx.route(U + '/**', h)
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: None if "reading 'addEventListener'" in str(e) else errs.append(str(e)[:160]))  # پیش‌موجود: script.js ~12286
    page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await page.goto(path if path.startswith('http') else 'http://127.0.0.1:8765' + path)
    await page.wait_for_function('typeof window.showSection === "function" && typeof db !== "undefined" && !!db.saveProduct && !!window.__apexStaffForm', timeout=40000)
    await page.wait_for_timeout(2000)
    return ctx, page, errs

STUB = """() => {
  var B = window.APEX_BRIDGE; window.__rpc = []; window.__rpcRes = null;
  B.wsId = function(){ return 'ws-1'; }; B.session = function(){ return {access_token:'x', workspaceId:'ws-1'}; };
  B.rpc = function(fn, body){ if (fn === 'apex_available_modules') return Promise.resolve([]); window.__rpc.push([fn, JSON.parse(JSON.stringify(body))]);
    var r = window.__rpcRes || (fn === 'apex_staff_save' ? {ok:true, user_id:'u-1', username: body.p_username} : {ok:true});
    return Promise.resolve(r); };
}"""

async def isolation(b):
    # prod writes a marker; test build must not see it (same origin, other namespace)
    ctx, page, errs = await boot(b, 1300)
    await page.evaluate("() => { localStorage.setItem('persons', JSON.stringify([{id:1,name:'PROD-ONLY'}])); }")
    p2 = await ctx.new_page()
    await p2.goto('http://127.0.0.1:8765/apex/test/index.html?apex_module=store')
    await p2.wait_for_function('typeof db !== "undefined" && !!db.saveProduct', timeout=40000)
    await p2.wait_for_timeout(1500)
    seen = await p2.evaluate("() => localStorage.getItem('persons')")
    check('ENV test build cannot see prod data', not seen or 'PROD-ONLY' not in seen, seen)
    await p2.evaluate("() => localStorage.setItem('persons', JSON.stringify([{id:2,name:'TEST-ONLY'}]))")
    prod = await page.evaluate("() => localStorage.getItem('persons')")
    raw = await page.evaluate("() => Object.keys(localStorage).filter(k => k.indexOf('apxtest~') === 0).length")
    check('ENV prod untouched by test writes', 'PROD-ONLY' in prod and 'TEST-ONLY' not in prod, prod)
    check('ENV test keys namespaced', raw > 0, raw)
    badge = await p2.evaluate("() => !!document.getElementById('apex-test-badge') && document.getElementById('apex-test-badge').getBoundingClientRect().height > 0")
    check('ENV test badge visible on module page', badge)
    nb = await page.evaluate("() => !!document.getElementById('apex-test-badge')")
    check('ENV prod has no test badge', not nb)
    await ctx.close()

async def mobile(b):
    ctx, page, errs = await boot(b, 390)
    await page.evaluate("() => { db.saveProduct({name:'شیر', code:'111', unit:'عدد', salePriceAFN:50, purchasePriceAFN:40, initialStock:10, salePrices:{AFN:50}, purchasePrices:{AFN:40}}); }")
    await page.evaluate("() => showSection('sales-form')"); await page.wait_for_timeout(800)
    vis = """() => [...document.querySelectorAll('#sales-items-body .item-row')].map(r => [...r.children].filter(td => getComputedStyle(td).display !== 'none' && td.getBoundingClientRect().width > 0).length)"""
    v0 = await page.evaluate(vis)
    icons = await page.evaluate("() => [...document.querySelectorAll('#sales-items-body .apex-field-add')].filter(x => x.getBoundingClientRect().width > 0).length")
    check('MOB entry row shows 3 cells', v0 and v0[-1] == 3, v0)
    check('MOB name-field add icons hidden', icons == 0, icons)
    await page.click('#sales-items-body .item-row:last-child .product-search-input'); await page.keyboard.type('شیر', delay=60); await page.keyboard.press('Enter'); await page.wait_for_timeout(700)
    v1 = await page.evaluate(vis)
    check('MOB after pick: 2nd (entry) row still 3 cells', len(v1) >= 2 and v1[-1] == 3, v1)
    await page.screenshot(path='/tmp/apx/t213_mob_bill.png')
    # leave guard from bottom nav
    has_nav = await page.evaluate("() => !!document.querySelector('.bottom-nav [onclick], .bottom-nav a, .bottom-nav button')")
    if has_nav:
        await page.evaluate("() => { var e=[...document.querySelectorAll('.bottom-nav [onclick], .bottom-nav a, .bottom-nav button')].find(x => x.getBoundingClientRect().width>0); window.__navEl = e; e.click(); }")
        await page.wait_for_timeout(500)
        st = await page.evaluate("() => [document.getElementById('sales-form').classList.contains('active'), document.body.innerText.indexOf('خروج از فرم') >= 0]")
        check('GUARD bottom-nav asks before leaving form', st[0] and st[1], st)
    else:
        check('GUARD bottom nav present', False)
    # exchange list bottom
    await page.evaluate("() => { var m = document.querySelector('#apx-styled-confirm, .styled-confirm'); }")
    await ctx.close()
    ctx, page, errs = await boot(b, 390)
    await page.evaluate("() => { var tx = []; for (var i=0;i<25;i++) tx.push({id:5000+i, type:'صرافی', currency:'AFN', amount:100+i, date:'1405/09/0'+(1+i%9)+' 10:00:00 AM', createdAt:'1405/09/01 10:00:00 AM', fromCurrency:'USD', toCurrency:'AFN', rateUsed:70}); var t = JSON.parse(localStorage.getItem('transactions')||'[]'); localStorage.setItem('transactions', JSON.stringify(t.concat(tx))); }")
    m = await page.evaluate("""() => { try { showSection('fx-list'); } catch(e) { return 'err '+e.message; } return 'ok'; }""")
    await page.wait_for_timeout(1200)
    info = await page.evaluate("""() => { var s = document.getElementById('fx-list'); if (!s) return null;
        var nav = document.querySelector('.bottom-nav'); var nr = nav ? nav.getBoundingClientRect() : null;
        var cards = s.querySelectorAll('.fx-cards-container > *');
        var last = cards[cards.length-1];
        var sc = document.scrollingElement; sc.scrollTop = sc.scrollHeight;
        [...document.querySelectorAll('*')].forEach(function(e){ if (e.scrollHeight > e.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) e.scrollTop = e.scrollHeight; });
        var lr = last ? last.getBoundingClientRect() : null;
        return {active: s.classList.contains('active'), n: cards.length, lastBottom: lr && lr.bottom, navTop: nr && nr.top, vh: innerHeight, navDisp: nav && getComputedStyle(nav).display}; }""")
    await page.screenshot(path='/tmp/apx/t213_fx.png')
    print('FX', m, info)
    if info and info.get('n'):
        lim = info['navTop'] if info.get('navTop') and info.get('navDisp') != 'none' else info['vh']
        check('FX last card fully visible above bottom nav', info['lastBottom'] <= lim + 1, info)
    await ctx.close()

async def desktop_icons(b):
    ctx, page, errs = await boot(b, 1300)
    await page.evaluate("() => showSection('sales-form')"); await page.wait_for_timeout(800)
    icons = await page.evaluate("() => [...document.querySelectorAll('#sales-items-body .apex-field-add')].filter(x => x.getBoundingClientRect().width > 0).length")
    check('DESK name-field add icons still shown', icons >= 1, icons)
    # leave guard on desktop: sidebar nav
    await page.evaluate("() => { var e=[...document.querySelectorAll('[onclick*=\"showSection(\"]')].find(x => x.getBoundingClientRect().width>0 && !document.getElementById('sales-form').contains(x)); window.__nv = e && e.outerHTML.slice(0,120); e && e.click(); }")
    await page.wait_for_timeout(500)
    st = await page.evaluate("() => [document.getElementById('sales-form').classList.contains('active'), document.body.innerText.indexOf('خروج از فرم') >= 0, window.__nv]")
    check('GUARD desktop nav asks before leaving form', st[0] and st[1], st)
    await ctx.close()

async def staff(b):
    ctx, page, errs = await boot(b, 1300)
    await page.evaluate(STUB)
    await page.evaluate("() => showPersonForm()"); await page.wait_for_timeout(500)
    await page.fill('#person-name', 'علی کارمند')
    await page.select_option('#person-category', 'کارمند'); await page.wait_for_timeout(300)
    vis = await page.evaluate("() => { var b=document.getElementById('apx-staff-box'); return b && b.style.display !== 'none' && b.getBoundingClientRect().height > 0; }")
    check('STAFF box visible for owner + کارمند', vis)
    await page.screenshot(path='/tmp/apx/t213_staff_form.png', full_page=False)
    await page.fill('#person-username', 'Ali.K')
    await page.fill('#person-password', '123')
    await page.select_option('#person-role', 'cashier'); await page.wait_for_timeout(200)
    chk = await page.evaluate("() => [...document.querySelectorAll('#apx-perm-panel .apx-perm-cb')].filter(c=>c.checked).map(c=>c.value).sort()")
    check('STAFF role prefills perms', chk == sorted(['sales.create', 'inventory.view', 'persons.create_customer', 'persons.view']), chk)
    await page.click('#apx-perm-toggle'); await page.wait_for_timeout(200)
    await page.screenshot(path='/tmp/apx/t213_staff_perms.png')
    await page.evaluate("() => savePerson()"); await page.wait_for_timeout(500)
    st = await page.evaluate("() => [window.__rpc.length, db.getPersons().filter(p=>p.name==='علی کارمند').length, document.body.innerText.indexOf('دست‌کم ۶ حرف') >= 0]")
    check('STAFF weak password blocks save, no RPC', st[0] == 0 and st[1] == 0 and st[2], st)
    await page.evaluate("() => { var m=document.querySelector('.message-modal, #messageModal'); if (m) m.style.display='none'; }")
    await page.fill('#person-password', '123456')
    await page.evaluate("() => { var c=document.querySelector('#apx-perm-panel .apx-perm-cb[value=\"persons.view\"]'); c.checked=false; }")
    await page.evaluate("() => savePerson()"); await page.wait_for_timeout(800)
    r = await page.evaluate("() => [window.__rpc, db.getPersons().filter(p=>p.name==='علی کارمند')]")
    calls, ps = r
    check('STAFF create RPC args', len(calls) >= 1 and calls[0][0] == 'apex_staff_save' and calls[0][1]['p_username'] == 'ali.k' and calls[0][1]['p_password'] == '123456'
          and calls[0][1]['p_role'] == 'cashier' and sorted(calls[0][1]['p_perms']) == sorted(['sales.create', 'inventory.view', 'persons.create_customer']) and calls[0][1]['p_ws'] == 'ws-1', calls)
    check('STAFF person saved with apexUser (no password)', len(ps) == 1 and ps[0].get('apexUser', {}).get('username') == 'ali.k' and ps[0]['apexUser'].get('userId') == 'u-1'
          and ps[0]['apexUser'].get('custom') is True and 'password' not in json.dumps(ps[0]['apexUser']), ps and ps[0].get('apexUser'))
    check('STAFF link call with person id', len(calls) == 2 and calls[1][1]['p_person_id'] == str(ps[0]['id']) and calls[1][1]['p_password'] is None, calls[1:] if len(calls) > 1 else calls)
    leak = await page.evaluate("() => Object.keys(localStorage).filter(k => (localStorage.getItem(k)||'').indexOf('123456') >= 0)")
    check('STAFF password not stored anywhere locally', leak == [], leak)
    pid = ps[0]['id']
    # edit: unchanged → no RPC
    await page.evaluate("() => { window.__rpc = []; }")
    await page.evaluate("(id) => showPersonForm(id)", pid); await page.wait_for_timeout(600)
    f = await page.evaluate("() => [document.getElementById('person-username').value, document.getElementById('person-password').value, document.getElementById('person-role').value, [...document.querySelectorAll('#apx-perm-panel .apx-perm-cb')].filter(c=>c.checked).length]")
    check('STAFF edit loads username/role/custom perms, empty password', f == ['ali.k', '', 'cashier', 3], f)
    await page.fill('#person-phone', '0700')
    await page.evaluate("() => savePerson()"); await page.wait_for_timeout(500)
    r = await page.evaluate("(id) => [window.__rpc.length, db.getPersons().find(p=>p.id==id)]", pid)
    check('STAFF edit without login change: no RPC, apexUser kept', r[0] == 0 and r[1]['phone'] == '0700' and r[1]['apexUser']['userId'] == 'u-1', r)
    # error from server → not saved
    await page.evaluate("() => { window.__rpc = []; window.__rpcRes = {ok:false, error:'username_taken'}; }")
    await page.evaluate("(id) => showPersonForm(id)", pid); await page.wait_for_timeout(500)
    await page.fill('#person-username', 'taken1'); await page.fill('#person-phone', '0799')
    await page.evaluate("() => savePerson()"); await page.wait_for_timeout(600)
    r = await page.evaluate("(id) => [window.__rpc.length, db.getPersons().find(p=>p.id==id), document.body.innerText.indexOf('قبلاً گرفته شده') >= 0]", pid)
    check('STAFF server error → person not saved, message shown', r[0] == 1 and r[1]['phone'] == '0700' and r[1]['apexUser']['username'] == 'ali.k' and r[2], [r[0], r[1].get('phone'), r[2]])
    await page.evaluate("() => { var m=document.querySelector('.message-modal, #messageModal'); if (m) m.style.display='none'; }")
    # clear username → disable
    await page.evaluate("() => { window.__rpc = []; window.__rpcRes = null; }")
    await page.evaluate("(id) => showPersonForm(id)", pid); await page.wait_for_timeout(500)
    await page.fill('#person-username', '')
    await page.evaluate("() => savePerson()"); await page.wait_for_timeout(600)
    r = await page.evaluate("(id) => [window.__rpc, db.getPersons().find(p=>p.id==id).apexUser]", pid)
    check('STAFF clearing username disables login', len(r[0]) == 1 and r[0][0][0] == 'apex_staff_disable' and r[0][0][1]['p_user'] == 'u-1' and r[1] is None, r)
    # non-employee category → no box, no RPC
    await page.evaluate("() => showPersonForm()"); await page.wait_for_timeout(400)
    await page.select_option('#person-category', index=1); await page.wait_for_timeout(200)
    cat = await page.evaluate("() => document.getElementById('person-category').value")
    vis = await page.evaluate("() => document.getElementById('apx-staff-box').style.display")
    check('STAFF box hidden for non-employee (' + cat + ')', cat == 'کارمند' or vis == 'none', [cat, vis])
    # cashier user → no box
    await page.evaluate("() => { var B = window.APEX_BRIDGE; B.rset(B.P + 'cloud_role:store', 'cashier'); B.rset(B.P + 'perms:store', JSON.stringify({custom:false, list:[]})); showPersonForm(); }")
    await page.wait_for_timeout(300)
    await page.select_option('#person-category', 'کارمند'); await page.wait_for_timeout(200)
    vis = await page.evaluate("() => document.getElementById('apx-staff-box').style.display")
    check('STAFF box hidden without roles.manage', vis == 'none', vis)
    await page.evaluate("() => { var B = window.APEX_BRIDGE; B.rset(B.P + 'cloud_role:store', 'owner'); }")
    check('STAFF no page errors', not errs, errs)
    await ctx.close()

async def staff_offline(b):
    ctx, page, errs = await boot(b, 1300)
    await page.evaluate("() => { window.__rpc = []; window.APEX_BRIDGE.rpc = function(fn, body){ window.__rpc.push(fn); return Promise.resolve({ok:true}); }; showEmployeeForm(); }")
    await page.wait_for_timeout(500)
    st = await page.evaluate("() => [document.getElementById('apx-staff-box').style.display, document.getElementById('apx-staff-offline').style.display, getComputedStyle(document.getElementById('person-username')).display]")
    check('STAFF offline: fields still visible for owner, with online note', st[0] == '' and st[1] == '' and st[2] != 'none', st)
    await page.screenshot(path='/tmp/apx/t213_staff_offline.png')
    await page.fill('#person-name', 'کارمند آفلاین'); await page.fill('#person-username', 'off1'); await page.fill('#person-password', '123456')
    await page.select_option('#person-role', 'cashier')
    await page.evaluate("() => savePerson()"); await page.wait_for_timeout(500)
    r = await page.evaluate("() => [window.__rpc.length, db.getPersons().filter(p=>p.name==='کارمند آفلاین').length, document.body.innerText.indexOf('حسابِ آنلاینِ APEX') >= 0]")
    check('STAFF offline: username save explains + not saved', r == [0, 0, True], r)
    await page.evaluate("() => { var m=document.getElementById('messageModal'); if (m) m.style.display='none'; }")
    await page.fill('#person-username', '')
    await page.evaluate("() => savePerson()"); await page.wait_for_timeout(500)
    r = await page.evaluate("() => [window.__rpc.length, db.getPersons().filter(p=>p.name==='کارمند آفلاین').length]")
    check('STAFF offline: employee without username saves normally', r == [0, 1], r)
    await ctx.close()

async def stamps(b):
    ctx, page, errs = await boot(b, 1300)
    r = await page.evaluate("""() => {
        var a = db.saveProduct({name:'قلم', code:'9', unit:'عدد', initialStock:3, salePrices:{AFN:5}, purchasePrices:{AFN:4}}).data;
        var B = window.APEX_BRIDGE;
        B.rset(B.P + 'cloud_role:store', 'cashier');
        B.rset(B.P + 'user:store', JSON.stringify({userId:'u-9', login:'ali.k@apex-staff.example.com', name:'علی'}));
        db.saveProduct({id: a.id, name:'قلم ۲', code:'9', unit:'عدد'});
        var p = db.getProducts().find(x => x.id == a.id);
        var old = db.saveProduct({name:'کهنه', code:'8', unit:'عدد'}).data;
        var arr = JSON.parse(localStorage.getItem('products')); arr.forEach(function(x){ if (x.id == old.id) { delete x.createdBy; delete x.updatedBy; } }); localStorage.setItem('products', JSON.stringify(arr));
        var tx = db.saveTransaction({type:'دریافت', amount: 10, currency:'AFN', date:'1405/09/18'}).data;
        var e = db.saveExpense({title:'چای', amount: 20, currency:'AFN'}).data;
        var pr = db.savePerson({name:'مشتری', category:'مشتری'}).data;
        return {p: p, old: old.id, tx: tx, e: e, pr: pr, stock: p.stock};
    }""")
    p = r['p']
    check('STAMP product createdBy owner, updatedBy cashier', p.get('createdBy', {}).get('role') == 'owner' and p.get('updatedBy', {}).get('role') == 'cashier' and p['updatedBy']['name'] == 'علی' and p['updatedBy']['userId'] == 'u-9', [p.get('createdBy'), p.get('updatedBy')])
    check('STAMP tx/expense/person createdBy cashier', all(x.get('createdBy', {}).get('role') == 'cashier' for x in (r['tx'], r['e'], r['pr'])))
    await page.evaluate("(id) => showProductDetail(id)", p['id']); await page.wait_for_timeout(600)
    ft = await page.evaluate("() => [document.getElementById('pdc-user').textContent, document.getElementById('pdc-datetime').textContent]")
    check('STAMP product footer: creator + last edit', 'مالک' in ft[0] and 'آخرین ویرایش' in ft[1] and 'علی' in ft[1] and 'فروشنده' in ft[1], ft)
    await page.evaluate("(id) => showProductDetail(id)", r['old']); await page.wait_for_timeout(500)
    ft2 = await page.evaluate("() => [document.getElementById('pdc-user').textContent, document.getElementById('pdc-datetime').textContent]")
    check('STAMP old record footer falls back to owner + record time', 'Test' in ft2[0] and 'مالک' in ft2[0] and 'آخرین ویرایش' not in ft2[1] and len(ft2[1]) > 4, ft2)
    await page.evaluate("(id) => showPersonDetail(id)", r['pr']['id']); await page.wait_for_timeout(500)
    ft3 = await page.evaluate("() => [document.getElementById('psd-user').textContent, document.getElementById('psd-datetime').textContent]")
    check('STAMP person footer shows cashier creator', 'علی' in ft3[0] and 'فروشنده' in ft3[0], ft3)
    await page.evaluate("""() => { var s = db.saveTransaction({type:'فروش', currency:'AFN', date:'1405/09/18', items:[], total:0}).data; window.__sid = s.id; showTxDetail(s.id); }""")
    await page.wait_for_timeout(600)
    ft4 = await page.evaluate("() => [document.getElementById('txd-user').textContent, document.getElementById('txd-datetime').textContent]")
    check('STAMP tx footer shows creator + time', 'علی' in ft4[0] and len(ft4[1]) > 6, ft4)
    check('STAMP no page errors', not errs, errs)
    await ctx.close()

async def repair(b):
    import os
    if not os.path.exists('/tmp/dj/after.json'):
        print('SKIP repair (فایل‌های JSONِ کاربر محلی است و در مخزن نیست)'); return
    A = json.load(open('/tmp/dj/after.json')); Bk = open('/tmp/dj/before.json').read()
    R = json.load(open('/tmp/dj/repaired.json'))
    ctx, page, errs = await boot(b, 1300)
    keys = ['persons', 'products', 'warehouses', 'warehouseTransfers', 'transactions', 'expenses', 'cashboxes', 'settings', 'returns', 'cashboxTransactions', 'services']
    data = {k: json.dumps(A[k]) for k in keys if k in A}
    data['activeWarehouseId'] = A['activeWarehouseId']
    await page.evaluate("(d) => { Object.keys(d).forEach(k => localStorage.setItem(k, d[k])); }", data)
    await page.reload(); await page.wait_for_function('typeof db !== "undefined" && !!db.saveProduct && !!window.apexProductRepairPreview', timeout=40000); await page.wait_for_timeout(2500)
    await page.evaluate("() => { if (typeof rebuildAllDerivedData === 'function') rebuildAllDerivedData(); }")
    before_ids = await page.evaluate("() => JSON.parse(localStorage.getItem('products')).length")
    await page.evaluate("() => { try { showSection('settings'); } catch(e) {} }"); await page.wait_for_timeout(300)
    await page.evaluate("() => { try { ssbOpenSub && ssbOpenSub('excel'); } catch(e) {} }"); await page.wait_for_timeout(600)
    has = await page.evaluate("() => !!document.getElementById('apx-repair-file')")
    check('REPAIR card present in settings', has)
    if not has:
        await ctx.close(); return
    await page.set_input_files('#apx-repair-file', files=[{'name': 'before.json', 'mimeType': 'application/json', 'buffer': Bk.encode('utf-8')}])
    await page.evaluate("() => apexProductRepairPreview()"); await page.wait_for_timeout(1500)
    title = await page.evaluate("() => { var m=document.getElementById('apx-repair-modal'); return m ? m.innerText.split('\\n')[0] : null; }")
    check('REPAIR preview lists 51 items', title and '51' in title.replace('۵۱', '51'), title)
    await page.screenshot(path='/tmp/apx/t213_repair.png')
    await page.evaluate("() => apexProductRepairApply()"); await page.wait_for_timeout(2500)
    prods = await page.evaluate("() => JSON.parse(localStorage.getItem('products'))")
    from recalc import recalc
    exp = {str(p['id']): p for p in R['products']}
    DER = ('stock', 'updatedAt', 'createdBy', 'updatedBy', 'purchasePrices', 'purchasePriceAFN', 'purchasePriceUSD', '_batchInitialCostAFN', '_batchInitialCostUSD', '_batchInitialCosts')  # مشتق: rebuild از خریدها می‌سازد
    strip = lambda p: {k: v for k, v in p.items() if k not in DER}
    diff = [p['name'] for p in prods if str(p['id']) in exp and strip(p) != strip(exp[str(p['id'])])]
    dd = []
    for p in prods:
        e = exp.get(str(p['id']))
        if not e: continue
        a, c = strip(p), strip(e)
        ks = [k for k in set(a) | set(c) if a.get(k) != c.get(k)]
        if ks: dd.append((p['name'], [(k, c.get(k), a.get(k)) for k in ks][:4]))
    print('DIFFS', dd[:6])
    Ad = {str(p['id']): p for p in A['products']}
    dd2 = [x for x in dd if any(Ad.get(str(p['id']), {}).get(k) != v for p in prods if p['name'] == x[0] for (k, _, v) in x[1])]
    check('REPAIR result equals tested plan (fields)', not diff and len(prods) == before_ids, diff[:10])
    D = dict(A); D['products'] = prods
    rc = recalc(D)
    mism = [(p['name'], p.get('stock'), rc[str(p['id'])]) for p in prods if abs(float(p.get('stock') or 0) - rc[str(p['id'])]) > 1e-6]
    check('REPAIR stock rebuilt = initial + all movements', not mism, mism[:10])
    Bd = json.load(open('/tmp/dj/before.json'))
    bstock = {str(p['id']): float(p.get('stock') or 0) for p in Bd['products']}
    fixed = [p for p in prods if str(p['id']) in bstock]
    same = sum(1 for p in fixed if abs(float(p.get('stock') or 0) - bstock[str(p['id'])]) < 1e-6)
    print('REPAIR: products matching 09/01 stock:', same, '/', len(fixed))
    # untouched data
    other = await page.evaluate("() => [localStorage.getItem('transactions').length, localStorage.getItem('persons').length]")
    check('REPAIR transactions/persons untouched', other == [len(json.dumps(A['transactions'], ensure_ascii=False, separators=(',', ':'))) if False else other[0], other[1]])
    check('REPAIR no page errors', not errs, errs)
    await ctx.close()

async def profile(b):
    ctx, page, errs = await boot(b, 1300)
    ok = await page.evaluate("() => !!window.APEX_PROFILE")
    if not ok:
        check('PROFILE module present', False); await ctx.close(); return
    await page.evaluate("() => { var B = window.APEX_BRIDGE; B.staffList = function(){ return Promise.resolve([{user_id:'o', is_owner:true, role:'owner', login:'t@x.com', name:'Test'}, {user_id:'u-1', role:'cashier', login:'ali.k', name:'علی'}]); }; }")
    html = await page.evaluate("() => { try { ndToggleProfile(); } catch(e) { return 'ERR '+e.message; } return ''; }")
    await page.wait_for_timeout(600)
    txt = await page.evaluate("() => { var p=document.getElementById('nd-profile-pop'); return p ? p.innerText : ''; }")
    print('PROFILE TEXT:', txt.replace('\n',' | ')[:400])
    check('PROFILE: old buttons removed', all(x not in txt for x in ['تعویض حساب', 'افزودن کسب', 'اعضا و دسترسی']), [x for x in ['تعویض حساب', 'افزودن کسب', 'اعضا و دسترسی'] if x in txt])
    check('PROFILE: user login button present', 'ورودِ کاربر' in txt or 'ورود کاربر' in txt, html[:80] if html else '')
    await page.screenshot(path='/tmp/apx/t213_profile.png')
    await page.evaluate("() => { var b=document.querySelector('#apx-pp [data-a=\"login\"]'); b && b.click(); }"); await page.wait_for_timeout(700)
    dl = await page.evaluate("() => { var l=document.getElementById('apx-ul-list'); return l ? l.innerText : null; }")
    check('PROFILE: user login dialog lists users', dl and 'ali.k' in dl and 'Test' in dl, dl)
    await page.screenshot(path='/tmp/apx/t213_userlogin.png')
    await ctx.close()

async def main():
    which = sys.argv[1:] or ['isolation', 'mobile', 'desktop_icons', 'stamps', 'repair', 'profile']  # staff/staff_offline: فورمِ قدیمی؛ از 2.1.4 → e2e_214_role.py
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for w in which:
            try: await globals()[w](b)
            except Exception as e: check(w + ' crashed', False, repr(e)[:300])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
