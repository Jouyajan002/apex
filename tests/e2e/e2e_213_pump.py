import os
# آزمونِ پمپ استیشن 2.1.3
import asyncio, json, sys
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e2e_213.py')).read().replace("asyncio.run(main())", "")
src = src.replace("&& !!window.__apexStaffForm', timeout=40000)", "&& !!window.__apexStaffForm && !!window.__apexStampBy', timeout=40000)")
exec(src)
PP = '/apex/index.html?apex_module=pump'
async def pstaff(b):
    ctx, page, errs = await boot(b, 1300, path=PP)
    await page.evaluate(STUB)
    await page.evaluate("() => { apexEmpAddPerson(); }"); await page.wait_for_timeout(600)
    await page.fill('#person-name', 'حمید کارمند')
    vis = await page.evaluate("() => { var b=document.getElementById('apx-staff-box'); return [document.getElementById('person-category').value, !!b && b.style.display !== 'none' && b.getBoundingClientRect().height > 0, !!b && !!b.closest('#apx-emp-fields')]; }")
    check('P-STAFF box visible for owner + کارمند (inside employee fields)', vis[0] == 'کارمند' and vis[1] and vis[2], vis)
    await page.screenshot(path='/tmp/apx/t213p_staff.png')
    await page.fill('#person-username', 'Hamid'); await page.fill('#person-password', '123456')
    await page.select_option('#person-role', 'storekeeper'); await page.wait_for_timeout(200)
    await page.evaluate("() => { window.__rpcRes = {ok:false, error:'username_taken'}; document.querySelector('#personForm').requestSubmit(); }"); await page.wait_for_timeout(800)
    r = await page.evaluate("() => [window.__rpc.length, db.getPersons().filter(p=>p.name==='حمید کارمند').length, document.body.innerText.indexOf('قبلاً گرفته شده') >= 0]")
    check('P-STAFF server refuses → person NOT saved, message', r == [1, 0, True], r)
    await page.evaluate("() => { var m=document.getElementById('messageModal'); if (m) m.style.display='none'; window.__rpc=[]; window.__rpcRes=null; }")
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(900)
    r = await page.evaluate("() => [window.__rpc, db.getPersons().filter(p=>p.name==='حمید کارمند')]")
    calls, ps = r
    check('P-STAFF created: RPC args + person saved with apexUser', len(calls) >= 1 and calls[0][1]['p_username'] == 'hamid' and calls[0][1]['p_role'] == 'storekeeper' and len(ps) == 1
          and ps[0].get('apexUser', {}).get('userId') == 'u-1' and 'password' not in json.dumps(ps[0]), [calls[:1], ps and ps[0].get('apexUser')])
    check('P-STAFF new person linked (2nd call with person id)', len(calls) == 2 and calls[1][1]['p_person_id'] == str(ps[0]['id']), calls[1:])
    leak = await page.evaluate("() => Object.keys(localStorage).filter(k => (localStorage.getItem(k)||'').indexOf('123456') >= 0)")
    check('P-STAFF password not stored locally', leak == [], leak)
    pid = ps[0]['id']
    await page.evaluate("() => { window.__rpc = []; }")
    await page.evaluate("(id) => showPersonForm(id)", pid); await page.wait_for_timeout(700)
    f = await page.evaluate("() => [document.getElementById('person-username').value, document.getElementById('person-password').value, document.getElementById('person-role').value]")
    check('P-STAFF edit loads username/role, password empty', f == ['hamid', '', 'storekeeper'], f)
    await page.fill('#person-phone', '0711')
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(700)
    r = await page.evaluate("(id) => [window.__rpc.length, db.getPersons().find(p=>p.id==id)]", pid)
    check('P-STAFF edit w/o login change: no RPC, apexUser kept', r[0] == 0 and r[1]['phone'] == '0711' and r[1]['apexUser']['userId'] == 'u-1', [r[0], r[1].get('phone')])
    await page.evaluate("(id) => showPersonForm(id)", pid); await page.wait_for_timeout(600)
    await page.fill('#person-username', '')
    await page.evaluate("() => document.querySelector('#personForm').requestSubmit()"); await page.wait_for_timeout(700)
    r = await page.evaluate("(id) => [window.__rpc, db.getPersons().find(p=>p.id==id).apexUser]", pid)
    check('P-STAFF clearing username disables', len(r[0]) == 1 and r[0][0][0] == 'apex_staff_disable' and r[1] is None, r)
    await page.evaluate("() => { showPersonForm(); }"); await page.wait_for_timeout(400)
    await page.evaluate("() => { var c=document.getElementById('person-category'); c.value='مشتری'; c.dispatchEvent(new Event('change',{bubbles:true})); }"); await page.wait_for_timeout(200)
    v = await page.evaluate("() => { var b=document.getElementById('apx-staff-box'); return !b || b.getBoundingClientRect().height === 0; }")
    check('P-STAFF hidden for customer', v)
    await page.fill('#person-name', 'مشتری ساده')
    await page.evaluate("() => { window.__rpc=[]; document.querySelector('#personForm').requestSubmit(); }"); await page.wait_for_timeout(600)
    r = await page.evaluate("() => [window.__rpc.length, db.getPersons().filter(p=>p.name==='مشتری ساده').length]")
    check('P-STAFF customer saves normally', r == [0, 1], r)
    check('P-STAFF no page errors', not errs, errs)
    await ctx.close()

async def pstamps(b):
    ctx, page, errs = await boot(b, 1300, path=PP)
    r = await page.evaluate("""() => {
        var a = db.saveProduct({name:'دیزل', code:'D1', unit:'لیتر', initialStock:100, salePrices:{AFN:70}, purchasePrices:{AFN:60}}).data;
        var B = window.APEX_BRIDGE;
        B.rset(B.P + 'cloud_role:pump', 'storekeeper');
        B.rset(B.P + 'user:pump', JSON.stringify({userId:'u-7', login:'hamid@apex-staff.example.com', name:'حمید'}));
        db.saveProduct({id: a.id, name:'دیزل', code:'D1', unit:'لیتر', salePrices:{AFN:71}});
        var p = db.getProducts().find(x => x.id == a.id);
        var pr = db.savePerson({name:'مشتری پمپ', category:'مشتری'}).data;
        var tx = db.saveTransaction({type:'دریافت', amount: 10, currency:'AFN', date:'1405/09/18'}).data;
        return {p: p, pr: pr, tx: tx};
    }""")
    p = r['p']
    check('P-STAMP product createdBy owner, updatedBy storekeeper', (p.get('createdBy') or {}).get('role') == 'owner' and (p.get('updatedBy') or {}).get('role') == 'storekeeper', [p.get('createdBy'), p.get('updatedBy')])
    check('P-STAMP person/tx createdBy storekeeper', (r['pr'].get('createdBy') or {}).get('name') == 'حمید' and (r['tx'].get('createdBy') or {}).get('role') == 'storekeeper')
    await page.evaluate("(id) => showProductDetail(id)", p['id']); await page.wait_for_timeout(700)
    ft = await page.evaluate("() => [document.getElementById('pdc-user').textContent, document.getElementById('pdc-datetime').textContent]")
    check('P-STAMP product footer: creator + last edit', 'مالک' in ft[0] and 'آخرین ویرایش' in ft[1] and 'حمید' in ft[1], ft)
    await page.evaluate("(id) => showPersonDetail(id)", r['pr']['id']); await page.wait_for_timeout(600)
    ft3 = await page.evaluate("() => [document.getElementById('psd-user').textContent, document.getElementById('psd-datetime').textContent]")
    check('P-STAMP person footer', 'حمید' in ft3[0] and len(ft3[1]) > 6, ft3)
    await page.evaluate("(id) => showTxDetail(id)", r['tx']['id']); await page.wait_for_timeout(600)
    ft4 = await page.evaluate("() => [document.getElementById('txd-user').textContent, document.getElementById('txd-datetime').textContent]")
    check('P-STAMP tx footer', 'حمید' in ft4[0] and len(ft4[1]) > 6, ft4)
    check('P-STAMP no page errors', not errs, errs)
    await ctx.close()

async def pprice(b):
    ctx, page, errs = await boot(b, 1300, path=PP)
    await page.evaluate("() => showProductForm()"); await page.wait_for_timeout(700)
    v = await page.evaluate("() => { var e=document.getElementById('product-sale-price2-base'); return e && e.getBoundingClientRect().height > 0 ? e.placeholder : null; }")
    check('P-PRICE second price field in tank form', v and 'قیمت فروش دوم' in v, v)
    await page.screenshot(path='/tmp/apx/t213p_tank.png')
    await page.fill('#product-name', 'پطرول')
    await page.evaluate("() => { ['product-category-main','product-unit'].forEach(function(id){ var e=document.getElementById(id); if (e.tagName==='SELECT') { var o=[...e.options].find(o=>o.value); if (o) e.value=o.value; } else e.value = id==='product-unit' ? 'لیتر' : 'پطرول'; e.dispatchEvent(new Event('change',{bubbles:true})); }); }")
    await page.evaluate("() => { var e=document.getElementById('product-sale-price-afn'); e.value='80'; e.dispatchEvent(new Event('input',{bubbles:true})); }")
    await page.fill('#product-sale-price2-base', '78')
    await page.evaluate("() => saveProduct()"); await page.wait_for_timeout(700)
    pr = await page.evaluate("() => db.getProducts().find(p => p.name === 'پطرول')")
    if not pr:
        print('MSG', await page.evaluate("() => { var m=document.getElementById('messageModal'); return m ? m.innerText : ''; }"))
        print('NAMES', await page.evaluate("() => db.getProducts().map(p=>p.name)"))
    check('P-PRICE saved salePrices2 + first price unchanged', pr and (pr.get('salePrices2') or {}).get('AFN') == 78 and float((pr.get('salePrices') or {}).get('AFN') or pr.get('salePriceAFN') or 0) == 80, pr and [pr.get('salePrices'), pr.get('salePrices2')])
    if pr:
        await page.evaluate("(id) => showProductForm(id)", pr['id']); await page.wait_for_timeout(700)
        v2 = await page.evaluate("() => document.getElementById('product-sale-price2-base').value")
        check('P-PRICE edit reloads second price', v2 == '78', v2)
        await page.evaluate("(id) => { db.saveTransaction({type:'فروش', currency:'AFN', date:'1405/09/17', items:[{productId:id, quantity:1, price:79, unitType:'primary'}], total:79}); }", pr['id'])
        await page.evaluate("() => { showSection('sales-form'); }"); await page.wait_for_timeout(800)
        await page.evaluate("(id) => { var r=document.querySelector('#sales-items-body .item-row'); PumpStation.setRowTank(r, id); }", pr['id'])
        pv = await page.evaluate("() => document.querySelector('#sales-items-body .item-row .ps-price').value")
        await page.click('#sales-items-body .item-row .ps-price'); await page.wait_for_timeout(400)
        sug = await page.evaluate("() => { var b=document.getElementById('apx-psug'); return b ? b.innerText : null; }")
        check('P-PRICE bill price shows last sale + second price', sug and '79' in sug and 'قیمت فروش دوم' in sug and '78' in sug, [pv, sug])
        await page.evaluate("() => { var b=[...document.querySelectorAll('#apx-psug button')].find(x => x.innerText.indexOf('قیمت فروش دوم')>=0); b.click(); }"); await page.wait_for_timeout(300)
        r = await page.evaluate("() => { var row=document.querySelector('#sales-items-body .item-row'); return [row.querySelector('.ps-price').value, row.querySelector('.item-price').value, row.dataset.psManualPrice]; }")
        check('P-PRICE choosing second price fills the fuel row price', r[0] == '78' and float(r[1] or 0) == 78 and r[2] == '1', r)
    check('P-PRICE no page errors', not errs, errs)
    await ctx.close()

async def pguard(b):
    ctx, page, errs = await boot(b, 390, path=PP)
    await page.evaluate("() => showSection('sales-form')"); await page.wait_for_timeout(700)
    await page.evaluate("() => { var e=[...document.querySelectorAll('.bottom-nav [onclick], .bottom-nav a, .bottom-nav button')].find(x => x.getBoundingClientRect().width>0); e.click(); }")
    await page.wait_for_timeout(500)
    st = await page.evaluate("() => [document.getElementById('sales-form').classList.contains('active'), document.body.innerText.indexOf('خروج از فرم') >= 0]")
    check('P-GUARD mobile bottom nav asks before leaving', st[0] and st[1], st)
    await ctx.close()
    ctx, page, errs = await boot(b, 1300, path=PP)
    await page.evaluate("() => showSection('meter-reading-form')"); await page.wait_for_timeout(700)
    act = await page.evaluate("() => document.getElementById('meter-reading-form').classList.contains('active')")
    await page.evaluate("() => { var e=[...document.querySelectorAll('[onclick*=\"showSection(\"]')].find(x => x.getBoundingClientRect().width>0 && !document.getElementById('meter-reading-form').contains(x)); e && e.click(); }")
    await page.wait_for_timeout(500)
    st = await page.evaluate("() => [document.getElementById('meter-reading-form').classList.contains('active'), document.body.innerText.indexOf('خروج از فرم') >= 0]")
    check('P-GUARD desktop: leaving meter-reading form asks', act and st[0] and st[1], [act] + st)
    await ctx.close()

async def pprofile(b):
    ctx, page, errs = await boot(b, 1300, path=PP)
    await page.evaluate("() => { try { ndToggleProfile(); } catch(e) {} }"); await page.wait_for_timeout(600)
    txt = await page.evaluate("() => { var p=document.getElementById('nd-profile-pop'); return p ? p.innerText : ''; }")
    check('P-PROFILE old buttons gone, user login present', all(x not in txt for x in ['تعویض حساب', 'افزودن کسب', 'اعضا و دسترسی']) and ('ورودِ کاربر' in txt or 'ورود کاربر' in txt), txt.replace('\n', ' | ')[:200])
    await ctx.close()

async def main():
    which = sys.argv[1:] or ['pstamps', 'pprice', 'pguard', 'pprofile']  # pstaff: فورمِ قدیمی؛ از 2.1.4 → e2e_214_role.py
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for w in which:
            try: await globals()[w](b)
            except Exception as e: check(w + ' crashed', False, repr(e)[:300])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
