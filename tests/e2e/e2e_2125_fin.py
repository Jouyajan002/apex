import os
_HERE = os.path.dirname(os.path.abspath(__file__))
# آزمونِ صلاحیت‌های ریزِ امور مالی (2.1.25) — استور و پمپ
#  • گروهِ «مجوزهای امور مالی» در صفحهٔ تعریف نقش
#  • کارمندِ قبلی (بدونِ صلاحیت‌های تازه) همان دسترسیِ قبلی را دارد و صلاحیت‌های سرور تغییر نمی‌کند
#  • اجرا شدنِ زنده (بدونِ بارگذاریِ دوباره) و پیامِ کوتاهِ «دسترسی محدود است.» بدونِ نام و جزئیات
import asyncio, json, sys
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
src = src.replace("&& !!window.__apexStaffForm', timeout=40000)", "&& !!window.__apexStaffForm && !!window.__apexStampBy', timeout=40000)")
exec(src)
PATHS = {'store': '/apex/index.html?apex_module=store', 'pump': '/apex/index.html?apex_module=pump'}

SETUP = """(a) => {
    var B = window.APEX_BRIDGE, M = a.mod, g = a.g;
    var old = db.getPersons().filter(function (p) { return p.apexUser && p.apexUser.userId === 'u-e'; });
    old.forEach(function (p) { try { db.deletePerson(p.id); } catch (e) {} });
    db.savePerson({name:'کارمند الف', category:'کارمند', apexUser:{username:'emp1', role:'accountant', custom:true, perms:B.grantsToPerms(g), userId:'u-e', roleName:'محاسب', grants:g}});
    B.rset(B.P + 'cloud_role:' + M, 'accountant');
    B.rset(B.P + 'perms:' + M, JSON.stringify({custom:true, list:B.grantsToPerms(g)}));
    B.rset(B.P + 'user:' + M, JSON.stringify({userId:'u-e', login:'emp1', name:'کارمند الف'}));
    B.applyRoleUI(); B.myGrants();
    return true;
}"""

async def fin(b, mod):
    T = mod[0].upper() + '-FIN '
    ctx, page, errs = await boot(b, 1300, path=PATHS[mod])
    # ۱) گروهِ تازه در فهرستِ صلاحیت‌ها
    g = await page.evaluate("() => { var G = window.APEX_BRIDGE.GRANT_GROUPS, f = G.filter(x => x.id === 'finance')[0]; return [G.length, f && f.title, f && f.items.length, f && f.type]; }")
    check(T + 'finance group (18 detailed items)', g == [5, 'مجوزهای امور مالی (شرکا و کارمندان)', 18, 2], g)

    # ۲) کارمندِ قبلی: صلاحیت‌های تازه از صلاحیت‌های قبلی، صلاحیت‌های سرور بدونِ تغییر
    r = await page.evaluate("""() => { var B = window.APEX_BRIDGE;
        var g1 = {'c.cashbox':1, 'c.person':1, 'v.person':2}, g2 = {'c.sale':1, 'v.sale':2};
        var p1 = B.grantsToPerms(g1).slice().sort().join(','), f1 = B.fillGrants(JSON.parse(JSON.stringify(g1))), q1 = B.grantsToPerms(f1).slice().sort().join(',');
        var p2 = B.grantsToPerms(g2).slice().sort().join(','), f2 = B.fillGrants(JSON.parse(JSON.stringify(g2))), q2 = B.grantsToPerms(f2).slice().sort().join(',');
        var p3 = B.permsToGrants(['finance.manage', 'persons.manage', 'persons.view']);
        return [p1 === q1, p2 === q2, f1['f.p.capital'], f1['f.e.salary'], f1['f.e.pay'], f2['f.p.view'], f2['f.e.view'], p3['f.p.settle'], p3['f.e.att']]; }""")
    check(T + 'old employees: same access, server perms unchanged', r == [True, True, 1, 1, 0, 0, 0, 1, 1], r)

    # ۳) کارمندِ قبلی بدونِ صلاحیت‌های تازه (grants قدیمی) → از روی صلاحیت‌های قبلی
    await page.evaluate(SETUP, {'mod': mod, 'g': {'c.cashbox': 1, 'v.cashbox': 2, 'c.person': 1, 'v.person': 2}})
    lv = await page.evaluate("() => { var B = window.APEX_BRIDGE; return ['f.p.view','f.p.capital','f.e.view','f.e.salary','f.e.pay'].map(B.grantLevel); }")
    check(T + 'stored old grants → fallback levels', lv == [1, 1, 1, 1, 0], lv)

    # ۴) صلاحیت‌های ریز: دیدنِ شرکا بلی، تغییرِ سرمایه نه؛ حاضری بلی، تغییرِ معاش نه
    G = {'c.sale': 1, 'v.sale': 2, 'f.p.view': 1, 'f.p.journal': 1, 'f.p.create': 0, 'f.p.capital': 0, 'f.p.pay': 1, 'f.p.edit': 0, 'f.p.delete': 0,
         'f.p.allocate': 0, 'f.p.convert': 0, 'f.p.transfer': 0, 'f.p.settle': 0,
         'f.e.view': 1, 'f.e.salary': 0, 'f.e.att': 1, 'f.e.journal': 1, 'f.e.pay': 0, 'f.e.ot': 0, 'f.e.contract': 0}
    await page.evaluate(SETUP, {'mod': mod, 'g': G})
    await page.wait_for_timeout(300)
    def sec(id): return page.evaluate("(id) => { try { showSection(id); } catch (e) {} var s=document.getElementById(id); return !!s && s.classList.contains('active'); }", id)
    a = [await sec('employee-management')]
    check(T + 'employees list allowed (f.e.view)', a == [True], a)
    # دکمه‌ها (همان نشانه‌های صفحهٔ شرکا و گزینه‌های کارمند) → کلیک: اجرا نشود + پیامِ کوتاه
    c = await page.evaluate("""() => {
        document.querySelectorAll('.apx-toast').forEach(t => t.remove());
        var box = document.createElement('div'); box.id = 't-fin'; document.body.appendChild(box);
        box.innerHTML = '<button data-op="increase" data-pid="p1">a</button><button data-op="profit" data-pid="p1">b</button>' +
                        '<button data-op="history" data-pid="p1">c</button><button data-op="delete" data-pid="p1">d</button>' +
                        '<button data-apb="salary">e</button><button data-apb="attendance">f</button><button id="apb-fab">g</button>';
        var hit = [];
        box.querySelectorAll('button').forEach(function (b, i) { b.addEventListener('click', function () { hit.push(i); }); });
        window.__finHit = hit; return true; }""")
    out = []
    for i in range(7):
        await page.evaluate("(i) => { document.querySelectorAll('.apx-toast').forEach(t => t.remove()); document.querySelectorAll('#t-fin button')[i].click(); }", i)
        await page.wait_for_timeout(50)
        out.append(await page.evaluate("() => [...document.querySelectorAll('.apx-toast')].map(t => t.textContent).join('|')"))
        await page.wait_for_timeout(850)
    hit = await page.evaluate("() => window.__finHit")
    check(T + 'denied actions blocked; allowed run', hit == [1, 2, 5], hit)
    check(T + 'message only «دسترسی محدود است.» (no name/role/details)', out[0] == 'دسترسی محدود است.' and out[3] == 'دسترسی محدود است.' and out[4] == 'دسترسی محدود است.' and out[6] == 'دسترسی محدود است.' and out[1] == '' and out[2] == '' and out[5] == '' and all('کارمند' not in x and 'محاسب' not in x for x in out), out)
    d = await page.evaluate("() => { window.APEX_BRIDGE.applyRoleUI(); return [...document.querySelectorAll('#t-fin button')].map(b => b.classList.contains('apx-denied') ? 1 : 0); }")
    check(T + 'denied buttons dimmed', d == [1, 0, 0, 1, 1, 0, 1], d)
    # تابع‌های گارد شده (پرداختِ معاش، اضافه‌کاری، قرارداد)
    f = await page.evaluate("""() => { document.querySelectorAll('.apx-toast').forEach(t => t.remove());
        var r = []; ['apexEmpSalaryOpen', 'apexEmpOtOpen', 'apexEmpPrintContractFor'].forEach(function (n) { r.push(typeof window[n] === 'function'); });
        try { apexEmpSalaryOpen(null); } catch (e) {}
        var s = document.getElementById('payment-form'); r.push(!!(s && s.classList.contains('active')));
        r.push([...document.querySelectorAll('.apx-toast')].map(t => t.textContent).join('|'));
        return r; }""")
    check(T + 'salary payment denied (f.e.pay = 0)', f[3] is False and f[4] == 'دسترسی محدود است.', f)

    # ۵) زنده: مالک صلاحیت را تغییر می‌دهد → بدونِ بارگذاریِ دوباره اعمال می‌شود
    G2 = dict(G); G2['f.p.capital'] = 1; G2['f.e.salary'] = 1
    await page.evaluate("""(g) => { var B = window.APEX_BRIDGE; var p = db.getPersons().filter(x => x.apexUser && x.apexUser.userId === 'u-e')[0];
        p.apexUser.grants = g; db.savePerson(p); try { window.dispatchEvent(new Event('jouya-data-change')); } catch (e) {} }""", G2)
    await page.wait_for_timeout(1800)
    await page.evaluate("() => { window.__finHit.length = 0; document.querySelectorAll('#t-fin button')[0].click(); document.querySelectorAll('#t-fin button')[4].click(); }")
    hit = await page.evaluate("() => window.__finHit")
    check(T + 'live update: newly granted actions run', hit == [0, 4], hit)

    # ۶) پیامِ کلی برای همهٔ بخش‌ها هم کوتاه است
    m = await page.evaluate("""() => { document.querySelectorAll('.apx-toast').forEach(t => t.remove()); try { showSection('settings'); } catch (e) {}
        return [document.getElementById('settings').classList.contains('active'), [...document.querySelectorAll('.apx-toast')].map(t => t.textContent).join('|')]; }""")
    check(T + 'section denial message is short', m == [False, 'دسترسی محدود است.'], m)

    # ۷) مالک: بدونِ محدودیت
    o = await page.evaluate(f"""() => {{ var B = window.APEX_BRIDGE; B.rset(B.P + 'cloud_role:{mod}', 'owner'); B.rset(B.P + 'perms:{mod}', JSON.stringify({{custom:false, list:[]}})); B.rset(B.P + 'user:{mod}', JSON.stringify({{userId:'u-own'}})); B.myGrants(); B.applyRoleUI();
        window.__finHit.length = 0; document.querySelectorAll('#t-fin button').forEach(b => b.click()); return [B.grantLevel('f.p.settle'), window.__finHit.length]; }}""")
    check(T + 'owner: no limits', o == [None, 7], o)
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def roleui(b, mod):
    T = mod[0].upper() + '-FINUI '
    ctx, page, errs = await boot(b, 1300, path=PATHS[mod])
    await page.evaluate(STUB)
    await page.evaluate("() => showPersonForm()"); await page.wait_for_timeout(500)
    await page.fill('#person-name', 'کارمند مالی')
    await page.select_option('#person-category', 'کارمند'); await page.wait_for_timeout(400)
    await page.click('#apx-role-link'); await page.wait_for_timeout(400)
    st = await page.evaluate("""() => { var secs = [...document.querySelectorAll('#apr-sections .apr-sec')], f = secs[secs.length - 1];
        return [secs.length, f.innerText.indexOf('مجوزهای امور مالی') !== -1, f.querySelectorAll('.apr-perm').length, f.textContent.indexOf('تصفیه حساب شریک') !== -1, f.textContent.indexOf('تغییر معاش کارمند') !== -1]; }""")
    check(T + 'role page shows finance group with detailed items', st == [5, True, 18, True, True], st)
    await page.screenshot(path=f'/tmp/t2125_{mod}_role.png')
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def main():
    which = sys.argv[1:] or ['store', 'pump']
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in which:
            for fn in [fin, roleui]:
                try: await fn(b, m)
                except Exception as e: check(f'{m} {fn.__name__} crashed', False, repr(e)[:400])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
