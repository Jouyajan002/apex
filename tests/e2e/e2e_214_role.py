import os
_HERE = os.path.dirname(os.path.abspath(__file__))
# آزمونِ «تعریف نقش و دسترسی» (2.1.4) — استور و پمپ
import asyncio, json, sys
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
src = src.replace("&& !!window.__apexStaffForm', timeout=40000)", "&& !!window.__apexStaffForm && !!window.__apexStampBy', timeout=40000)")
exec(src)
PATHS = {'store': '/apex/index.html?apex_module=store', 'pump': '/apex/index.html?apex_module=pump'}

async def role(b, mod, W=1300):
    T = mod[0].upper() + ('M' if W < 600 else '') + '-ROLE '
    ctx, page, errs = await boot(b, W, path=PATHS[mod])
    await page.evaluate(STUB)
    await page.evaluate("() => showPersonForm()"); await page.wait_for_timeout(500)
    await page.fill('#person-name', 'علی کارمند')
    await page.select_option('#person-category', 'کارمند'); await page.wait_for_timeout(400)
    st = await page.evaluate("() => { var l=document.getElementById('apx-role-link'); return [!!l && l.getBoundingClientRect().height > 0, l && l.innerText, !!document.getElementById('apx-staff-box'), !!document.getElementById('person-username')]; }")
    check(T + 'role link visible, old fields gone', st[0] and 'تعریف نقش و دسترسی' in st[1] and 'نام کاربری، پسورد و صلاحیت‌های کارمند' in st[1] and not st[2] and not st[3], st)
    t0 = await page.evaluate("() => document.getElementById('person-form-title').textContent")
    await page.screenshot(path=f'/tmp/t214_{mod}{W}_form.png')
    await page.click('#apx-role-link'); await page.wait_for_timeout(400)
    st = await page.evaluate("""() => { var pg=document.getElementById('apx-role-page'), bd=document.querySelector('#person-bill-layout .bill-body'), nav=document.querySelector('.bottom-nav');
        return [document.getElementById('person-form-title').textContent, pg.getBoundingClientRect().height > 0, bd.getBoundingClientRect().height, nav ? getComputedStyle(nav).display : 'none',
          document.querySelectorAll('#apr-sections .apr-perm').length, document.getElementById('apr-total').textContent, document.getElementById('apr-allowed').textContent,
          [...document.querySelectorAll('#apr-sections .apr-sec')].map(s=>s.classList.contains('open')), document.getElementById('apr-for').textContent,
          [...document.querySelectorAll('.apr-count')].map(c=>c.textContent)]; }""")
    check(T + 'page open: title «تعریف نقش», form hidden, nav hidden', st[0] == 'تعریف نقش' and st[1] and st[2] == 0 and st[3] == 'none', st[:4])
    check(T + '84 permissions (incl. finance), stats, special open', st[4] == 84 and st[5] == '۸۴' and st[6] == '۰' and st[7] == [True, False, False, False, False] and st[8] == 'کارمند: علی کارمند', st[4:])
    await page.screenshot(path=f'/tmp/t214_{mod}{W}_role.png', full_page=False)
    # search
    await page.fill('#apr-search', 'خزانه'); await page.wait_for_timeout(200)
    n = await page.evaluate("() => document.querySelectorAll('#apr-sections .apr-perm:not(.apr-hide)').length")
    await page.fill('#apr-search', 'zzz'); await page.wait_for_timeout(200)
    e = await page.evaluate("() => !document.getElementById('apr-empty').classList.contains('apr-hide')")
    await page.fill('#apr-search', 'ي'); await page.fill('#apr-search', ''); await page.wait_for_timeout(100)
    check(T + 'search filters + empty state', n == 11 and e, [n, e])
    # create: همه مجاز ; view: ثبت خود for all; edit فروش = همه
    await page.evaluate("""() => { var s=q=>document.querySelector(q);
        s('#apr-sections [data-group="create"] .apr-head').click();
        [...s('#apr-sections [data-group="create"] .apr-tools').querySelectorAll('button')].find(b=>b.textContent==='همه مجاز').click();
        s('#apr-sections [data-group="view"] .apr-head').click();
        [...s('#apr-sections [data-group="view"] .apr-tools').querySelectorAll('button')].find(b=>b.textContent==='ثبت خود').click();
        s('#apr-sections [data-id="e.sale"] [data-value="2"]').click();
        s('#apr-sections [data-id="v.charts"] [data-value="0"]').click(); }""")
    st = await page.evaluate("() => [document.getElementById('apr-allowed').textContent, document.getElementById('apr-count-create').textContent, document.getElementById('apr-count-view').textContent]")
    check(T + 'tools + segments update counts', st == ['۴۵', '۲۱ از ۲۱', '۲۳ از ۲۴'], st)
    # apply validation
    await page.click('#apr-apply'); await page.wait_for_timeout(300)
    v1 = await page.evaluate("() => [document.body.innerText.indexOf('نام نقش و نام کاربری را وارد کنید') >= 0, document.getElementById('person-form-title').textContent]")
    await page.evaluate("() => { var m=document.getElementById('messageModal'); if (m) m.style.display='none'; }")
    await page.fill('#apr-role-name', 'فروشنده'); await page.fill('#apr-username', 'Ali.K'); await page.fill('#apr-password', '1234567')
    await page.click('#apr-apply'); await page.wait_for_timeout(300)
    v2 = await page.evaluate("() => [document.body.innerText.indexOf('پسورد حداقل ۸ حرف باشد') >= 0, document.getElementById('person-form-title').textContent]")
    await page.evaluate("() => { var m=document.getElementById('messageModal'); if (m) m.style.display='none'; }")
    check(T + 'apply validation (role+username, password ≥ 8)', v1 == [True, 'تعریف نقش'] and v2[0] and v2[1] == 'تعریف نقش', [v1, v2])
    await page.click('#apr-eye'); tp = await page.evaluate("() => document.getElementById('apr-password').type"); await page.click('#apr-eye')
    check(T + 'eye toggles password', tp == 'text', tp)
    await page.fill('#apr-password', '12345678')
    await page.click('#apr-apply'); await page.wait_for_timeout(400)
    st = await page.evaluate("() => [document.getElementById('person-form-title').textContent, document.getElementById('roleStatus').textContent, document.querySelector('#person-bill-layout .bill-body').getBoundingClientRect().height > 0, window.__rpc.length, document.body.innerText.indexOf('نقش به فورم کارمند اضافه شد') >= 0]")
    check(T + 'apply → back to form, title restored, status, no RPC yet', st[0] == t0 and st[1] == 'فروشنده • ali.k • ۴۵ صلاحیت فعال' and st[2] and st[3] == 0, st + [t0])
    # reopen keeps draft; cancel discards changes
    await page.click('#apx-role-link'); await page.wait_for_timeout(200)
    await page.evaluate("() => document.querySelector('#apr-sections [data-id=\"c.sale\"] [data-value=\"0\"]').click()")
    await page.click('#apr-cancel'); await page.wait_for_timeout(200)
    await page.click('#apx-role-link'); await page.wait_for_timeout(200)
    st = await page.evaluate("() => [document.getElementById('apr-username').value, document.getElementById('apr-allowed').textContent]")
    # header back button closes role page only
    await page.evaluate("() => document.querySelector('#person-form .btn-back-header').click()"); await page.wait_for_timeout(300)
    st2 = await page.evaluate("() => [document.getElementById('person-form-title').textContent, getComputedStyle(document.getElementById('person-form')).display !== 'none', document.querySelector('#person-bill-layout .bill-body').getBoundingClientRect().height > 0]")
    check(T + 'cancel keeps applied role; header back closes only role page', st == ['ali.k', '۴۵'] and st2 == [t0, True, True], [st, st2])
    # save person
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(900)
    calls, ps = await page.evaluate("() => [window.__rpc, db.getPersons().filter(p=>p.name==='علی کارمند')]")
    c0 = calls[0][1] if calls else {}
    check(T + 'save → RPC apex_staff_save (accountant + derived perms)', calls and calls[0][0] == 'apex_staff_save' and c0['p_username'] == 'ali.k' and c0['p_password'] == '12345678'
          and c0['p_role'] == 'accountant' and 'sales.create' in c0['p_perms'] and 'roles.manage' not in c0['p_perms'] and 'settings.manage' not in c0['p_perms'], calls[:1])
    au = ps[0].get('apexUser', {}) if ps else {}
    check(T + 'person saved with roleName/grants/userId, no password', len(ps) == 1 and au.get('userId') == 'u-1' and au.get('roleName') == 'فروشنده' and au.get('grants', {}).get('e.sale') == 2
          and au['grants'].get('v.sale') == 1 and 'password' not in json.dumps(ps[0]) and '12345678' not in json.dumps(ps[0]), au)
    check(T + 'new person linked (2nd call)', len(calls) == 2 and calls[1][1]['p_person_id'] == str(ps[0]['id']) and calls[1][1]['p_password'] is None, calls[1:])
    leak = await page.evaluate("() => Object.keys(localStorage).filter(k => (localStorage.getItem(k)||'').indexOf('12345678') >= 0)")
    check(T + 'password not stored locally', leak == [], leak)
    pid = ps[0]['id']
    # edit w/o role change → no RPC
    await page.evaluate("() => { window.__rpc = []; }")
    await page.evaluate("(id) => showPersonForm(id)", pid); await page.wait_for_timeout(700)
    s = await page.evaluate("() => document.getElementById('roleStatus').textContent")
    await page.fill('#person-phone', '0700')
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(700)
    r = await page.evaluate("(id) => [window.__rpc.length, db.getPersons().find(p=>p.id==id)]", pid)
    check(T + 'edit shows status; save w/o role change: no RPC, apexUser kept', s.translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹', '0123456789')) == 'فروشنده • ali.k • 63 صلاحیت فعال' and r[0] == 0 and r[1]['phone'] == '0700' and r[1]['apexUser']['grants']['e.sale'] == 2, [s, r[0]])
    # edit: change only roleName (local) → no RPC, saved
    await page.evaluate("(id) => showPersonForm(id)", pid); await page.wait_for_timeout(600)
    await page.click('#apx-role-link'); await page.wait_for_timeout(200)
    f = await page.evaluate("() => [document.getElementById('apr-role-name').value, document.getElementById('apr-username').value, document.getElementById('apr-password').value, document.getElementById('apr-password').placeholder, document.getElementById('apr-allowed').textContent]")
    await page.fill('#apr-role-name', 'صندوق‌دار'); await page.click('#apr-apply'); await page.wait_for_timeout(200)
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(700)
    r = await page.evaluate("(id) => [window.__rpc.length, db.getPersons().find(p=>p.id==id).apexUser.roleName]", pid)
    check(T + 'edit loads role (no password); roleName-only change saved locally', f[:3] == ['فروشنده', 'ali.k', ''] and 'برای تغییر' in f[3] and f[4] == '۶۳' and r == [0, 'صندوق‌دار'], [f, r])
    # edit: manager → RPC role manager, perms null
    await page.evaluate("(id) => showPersonForm(id)", pid); await page.wait_for_timeout(600)
    await page.click('#apx-role-link'); await page.wait_for_timeout(200)
    await page.evaluate("() => document.querySelector('#apr-sections [data-id=\"s.manager\"] [data-value=\"1\"]').click()")
    await page.click('#apr-apply'); await page.wait_for_timeout(200)
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(700)
    calls = await page.evaluate("() => window.__rpc")
    check(T + 'manager grant → role manager, perms null, no password', len(calls) == 1 and calls[0][1]['p_role'] == 'manager' and calls[0][1]['p_perms'] is None and calls[0][1]['p_password'] is None and calls[0][1]['p_person_id'] == str(pid), calls)
    # server error → not saved
    await page.evaluate("() => { window.__rpc = []; window.__rpcRes = {ok:false, error:'username_taken'}; }")
    await page.evaluate("(id) => showPersonForm(id)", pid); await page.wait_for_timeout(600)
    await page.click('#apx-role-link'); await page.fill('#apr-username', 'taken1'); await page.click('#apr-apply')
    await page.fill('#person-phone', '0799')
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(700)
    r = await page.evaluate("(id) => [window.__rpc.length, db.getPersons().find(p=>p.id==id), document.body.innerText.indexOf('قبلاً گرفته شده') >= 0]", pid)
    check(T + 'server error → not saved, message', r[0] == 1 and r[1]['phone'] == '0700' and r[1]['apexUser']['username'] == 'ali.k' and r[2], [r[0], r[1].get('phone'), r[2]])
    await page.evaluate("() => { var m=document.getElementById('messageModal'); if (m) m.style.display='none'; window.__rpc=[]; window.__rpcRes=null; }")
    # clear username → disable
    await page.evaluate("(id) => showPersonForm(id)", pid); await page.wait_for_timeout(600)
    await page.click('#apx-role-link'); await page.fill('#apr-username', ''); await page.click('#apr-apply'); await page.wait_for_timeout(200)
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(700)
    r = await page.evaluate("(id) => [window.__rpc, db.getPersons().find(p=>p.id==id).apexUser]", pid)
    check(T + 'clearing username disables login', len(r[0]) == 1 and r[0][0][0] == 'apex_staff_disable' and r[1] is None, r)
    # old-style staff (coarse perms only) opens with derived grants
    old = await page.evaluate("""() => { var p = db.savePerson({name:'قدیمی', category:'کارمند', apexUser:{username:'old1', role:'cashier', custom:false, perms:null, userId:'u-old'}}).data; return p.id; }""")
    await page.evaluate("(id) => showPersonForm(id)", old); await page.wait_for_timeout(600)
    s = await page.evaluate("() => document.getElementById('roleStatus').textContent")
    await page.click('#apx-role-link'); await page.wait_for_timeout(200)
    g = await page.evaluate("() => [document.getElementById('apr-role-name').value, document.querySelector('#apr-sections [data-id=\"c.sale\"] button.active').dataset.value, document.querySelector('#apr-sections [data-id=\"c.purchase\"] button.active').dataset.value]")
    await page.click('#apr-cancel')
    check(T + 'existing staff (old perms) → derived grants', g[0] and g[1] == '1' and g[2] == '0' and 'old1' in s, [s, g])
    # non-employee / non-owner
    await page.evaluate("() => showPersonForm()"); await page.wait_for_timeout(400)
    opts = await page.evaluate("() => [...document.getElementById('person-category').options].map(o=>o.value).filter(v=>v && v!=='کارمند')")
    if opts: await page.select_option('#person-category', opts[0]); await page.wait_for_timeout(200)
    vis = await page.evaluate("() => document.getElementById('apx-role-link').style.display")
    await page.evaluate(f"() => {{ var B = window.APEX_BRIDGE; B.rset(B.P + 'cloud_role:{mod}', 'cashier'); B.rset(B.P + 'perms:{mod}', JSON.stringify({{custom:false, list:[]}})); showPersonForm(); }}")
    await page.wait_for_timeout(300)
    await page.select_option('#person-category', 'کارمند'); await page.wait_for_timeout(200)
    vis2 = await page.evaluate("() => document.getElementById('apx-role-link').style.display")
    await page.evaluate(f"() => {{ var B = window.APEX_BRIDGE; B.rset(B.P + 'cloud_role:{mod}', 'owner'); }}")
    check(T + 'link hidden for non-employee and non-owner', vis == 'none' and vis2 == 'none', [opts[:1], vis, vis2])
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def enforce(b, mod):
    T = mod[0].upper() + '-ENF '
    ctx, page, errs = await boot(b, 1300, path=PATHS[mod])
    r = await page.evaluate(f"""() => {{
        var B = window.APEX_BRIDGE, M = '{mod}';
        var g = {{'c.sale':1, 'v.sale':1, 'e.sale':1, 'v.person':2, 'v.charts':0, 'v.product':2}};
        var me = db.savePerson({{name:'کارمند الف', category:'کارمند', apexUser:{{username:'emp1', role:'accountant', custom:true, perms:B.grantsToPerms(g), userId:'u-e', roleName:'فروشنده', grants:g}}}}).data;
        var mine = db.saveTransaction({{type:'فروش', currency:'AFN', date:'1405/09/18', items:[], total:0, invoiceNumber:'MINE-1', createdBy:{{userId:'u-e', name:'e', role:'accountant'}}}}).data;
        var other = db.saveTransaction({{type:'فروش', currency:'AFN', date:'1405/09/18', items:[], total:0, invoiceNumber:'OTHER-1', createdBy:{{userId:'u-x', name:'x', role:'owner'}}}}).data;
        var pur = db.saveTransaction({{type:'خرید', currency:'AFN', date:'1405/09/18', items:[], total:0}}).data;
        B.rset(B.P + 'cloud_role:' + M, 'accountant');
        B.rset(B.P + 'perms:' + M, JSON.stringify({{custom:true, list:B.grantsToPerms(g)}}));
        B.rset(B.P + 'user:' + M, JSON.stringify({{userId:'u-e', login:'emp1', name:'کارمند الف'}}));
        B.applyRoleUI(); B.myGrants();
        return {{mine: mine.id, other: other.id, pur: pur.id, total: db.getTransactions().length}};
    }}""")
    await page.wait_for_timeout(300)
    def sec(id): return page.evaluate("(id) => { try { showSection(id); } catch (e) {} var s=document.getElementById(id); return !!s && s.classList.contains('active'); }", id)
    a = [await sec('sales-form'), await sec('sales-list'), await sec('purchase-form'), await sec('purchases-list'), await sec('expense-form'), await sec('reports'), await sec('settings')]
    check(T + 'sections: sale form/list ok; purchase/expense/reports/settings denied', a == [True, True, False, False, False, False, False], a)
    await sec('sales-list'); await page.wait_for_timeout(600)
    cnt = await page.evaluate("() => document.querySelectorAll('#sales-list .apx-row, #sales-list .transaction-item, #sales-list .bill-row, #sales-list li, #sales-list tr').length")
    txt = await page.evaluate("() => document.getElementById('sales-list').innerText")
    check(T + 'sales list «ثبت خود» shows only own (1 of 2)', (await page.evaluate("() => [].filter.call(document.querySelectorAll('#sales-list-table tbody > tr'), r => r.querySelector('.sales-card') && r.getClientRects().length).length")) == 1, [cnt, txt[:200]])
    n = await page.evaluate("() => db.getTransactions().length")
    check(T + 'db getters intact after list', n == r['total'], [n, r['total']])
    e = await page.evaluate("""(r) => { var hit = []; var o1 = window.editTransaction.__apexOrig; 
        var calls = 0; var g = window.editTransaction; window.editTransaction.__apexOrig = o1;
        var B = window.APEX_BRIDGE; return [B.grantLevel('e.sale'), B.grantLevel('e.purchase'), B.grantLevel('v.charts'), document.documentElement.classList.contains('apx-no-charts'), B.user().roleFa]; }""", r)
    check(T + 'grant levels, no-charts class, role label', e == [1, 0, 0, True, 'فروشنده'], e)
    d = await page.evaluate("""(r) => { var n0 = db.getTransactions().length; deleteTransaction(r.other); var n1 = db.getTransactions().length; deleteTransaction(r.pur); var n2 = db.getTransactions().length; return [n0, n1, n2]; }""", r)
    check(T + 'cannot delete other\'s sale or a purchase', d[0] == d[1] == d[2], d)
    # owner unchanged
    o = await page.evaluate(f"""() => {{ var B = window.APEX_BRIDGE; B.rset(B.P + 'cloud_role:{mod}', 'owner'); B.rset(B.P + 'perms:{mod}', JSON.stringify({{custom:false, list:[]}})); B.rset(B.P + 'user:{mod}', JSON.stringify({{userId:'u-own'}})); B.myGrants(); B.applyRoleUI();
        return [B.grantLevel('e.sale'), document.documentElement.classList.contains('apx-no-charts')]; }}""")
    a = [await sec('purchase-form'), await sec('reports'), await sec('settings')]
    await sec('sales-list'); await page.wait_for_timeout(600)
    txt = await page.evaluate("() => document.getElementById('sales-list').innerText")
    check(T + 'owner: no grant limits, all sections, full list', o == [None, False] and a == [True, True, True] and (await page.evaluate("() => [].filter.call(document.querySelectorAll('#sales-list-table tbody > tr'), r => r.querySelector('.sales-card') && r.getClientRects().length).length")) == 2, [o, a])
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def main():
    which = sys.argv[1:] or ['store', 'pump']
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in which:
            for fn, args in [(role, (m,)), (role, (m, 390)), (enforce, (m,))]:
                try: await fn(b, *args)
                except Exception as e: check(f'{m} {fn.__name__} crashed', False, repr(e)[:400])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
