import os
_HERE = os.path.dirname(os.path.abspath(__file__))
# آزمونِ قاعدهٔ «تبادله ارز» (2.1.8): «آمد» واردِ مقصد (یا همان مبدأ)، «رفت» خارج از مبدأ + «اصلاحِ تبادلاتِ قبلی» — استور و پمپ
import asyncio, json, sys
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
PATHS = {'store': '/apex/index.html?apex_module=store', 'pump': '/apex/index.html?apex_module=pump'}
HELP = r"""() => {
  window.__T = {
    P: function(name){ return db.savePerson({name:name, category:'مشتری', currency:'AFN'}).data.id; },
    pay: function(pid, type, cur, amt){ return db.saveTransaction({type:type, personId:pid, currency:cur, amount:amt, totalAmount:amt, date:'1405/09/10 10:00:00 AM'}).data; },
    pb: function(pid){ var p = db.getPersons().find(x=>x.id==pid); var b = buildPersonLedger(p).balances; return JSON.parse(JSON.stringify(b)); },
    cb: function(id, cur){ var b = db.getCashboxes().find(x=>x.id==id); return db.getCashboxBalance(b, cur); },
    boxes: function(){ return db.getCashboxes().map(b=>b.id); }
  };
}"""
STORE_DO = r"""(o) => {
  openCurrencyConversion(null);
  var st = _fxSt(); st.src = o.sk; st.dst = o.dk || st.src; _fxApplyKinds();
  var set = (id, v) => { var e = document.getElementById(id); e.value = v; };
  if (o.sk === 'cashbox') _ccBoxOptions('cc-from-cashbox', o.si); else { set('cc-from-person', o.si); set('cc-from-person-search', db.getPersons().find(p=>p.id==o.si).name); }
  if (o.dk === 'cashbox') _ccBoxOptions('cc-to-cashbox', o.di);
  else if (o.dk === 'person') { set('cc-to-person', o.di); set('cc-to-person-search', db.getPersons().find(p=>p.id==o.di).name); }
  else { if (st.dst === 'cashbox') set('cc-to-cashbox', ''); else { set('cc-to-person', ''); set('cc-to-person-search', ''); } }
  set('cc-from-cur', o.ac); set('cc-to-cur', o.bc); set('cc-amount', o.a); set('cc-final', o.b); set('cc-rate', o.b / o.a);
  _ccSubmit();
}"""
PUMP_DO = r"""(o) => {
  apexSarafiOpen({ src: {kind:o.sk, id:o.si}, dst: o.dk ? {kind:o.dk, id:o.di} : {kind:'none'} });
  var set = (id, v) => { var e = document.getElementById(id); e.value = v; };
  set('fx-cur-a', o.ac); set('fx-cur-b', o.bc); set('fx-amt-a', o.a); set('fx-amt-b', o.b); set('fx-rate', o.b / o.a);
  _fxSave();
}"""
OLD_STORE = r"""([box, pa, pb]) => {
  var bn = db.getCashboxes().find(b=>b.id==box).name, na = db.getPersons().find(p=>p.id==pa).name, nb = db.getPersons().find(p=>p.id==pb).name;
  var m1 = {v:2, flow:2, id:'fx_o215_c', src:{k:'cashbox', id:box, name:bn}, dst:null, a:{amt:10, cur:'USD'}, b:{amt:670, cur:'AFN'}, rate:67, op:'multiply', date:'1405/09/20 10:00:00 AM', notes:'', createdAt:'2026-12-10T00:00:00Z'};
  m1.store = {inn: m1.b, out: m1.a};
  db.updateCashboxBalance(box, 10, 'out', 'USD'); db.updateCashboxBalance(box, 670, 'in', 'AFN');
  _logCashboxTransaction(box, {type:'transfer_out', amount:10, currency:'USD', datetime:m1.date, fxId:m1.id, fx:m1, pairKey:m1.id, description:'old'});
  _logCashboxTransaction(box, {type:'transfer_in', amount:670, currency:'AFN', datetime:m1.date, fxId:m1.id, fx:m1, pairKey:m1.id, description:'old'});
  var m2 = {v:2, flow:2, id:'fx_o215_p', src:{k:'person', id:pa, name:na}, dst:{k:'person', id:pb, name:nb}, a:{amt:100, cur:'USD'}, b:{amt:6700, cur:'AFN'}, rate:67, op:'multiply', date:'1405/09/20 11:00:00 AM', notes:'', createdAt:'2026-12-10T00:00:00Z'};
  m2.store = {inn: m2.a, out: m2.b};
  db.saveTransaction({type:'صرافی', personId:pa, currency:'USD', fromCurrency:'USD', fromAmount:100, toCurrency:'USD', toAmount:0, convGroup:'g1', convSign:-1, date:m2.date, fxId:m2.id, fx:m2});
  db.saveTransaction({type:'صرافی', personId:pb, currency:'AFN', fromCurrency:'AFN', fromAmount:0, toCurrency:'AFN', toAmount:6700, convGroup:'g1', convSign:-1, date:m2.date, fxId:m2.id, fx:m2});
}"""
OLD_PUMP = r"""([box, pa, pb]) => {
  var bn = db.getCashboxes().find(b=>b.id==box).name, na = db.getPersons().find(p=>p.id==pa).name, nb = db.getPersons().find(p=>p.id==pb).name;
  var M = function (id, sk, si, sn, dk, di, dn, a, b) { return {fxId:id, fxNew:true, fxFlow:2, fxStoreIn:'b', fxFrom:'USD', fxAmtA:a, fxTo:'AFN', fxAmtB:b, fxRate:67, fxOp:'mul', fxSrcKind:sk, fxSrcId:String(si), fxSrcName:sn, fxDstKind:dk, fxDstId:String(di||''), fxDstName:dn||'', fxDate:'1405/09/20 10:00:00 AM'}; };
  var m1 = M('fx_o215_c', 'cashbox', box, bn, 'none', '', '', 10, 670);
  db.updateCashboxBalance(box, 10, 'out', 'USD'); db.updateCashboxBalance(box, 670, 'in', 'AFN');
  _logCashboxTransaction(box, Object.assign({type:'transfer_out', amount:10, currency:'USD', datetime:m1.fxDate, description:'old', pairKey:'fx_o215_c'}, m1));
  _logCashboxTransaction(box, Object.assign({type:'transfer_in', amount:670, currency:'AFN', datetime:m1.fxDate, description:'old', pairKey:'fx_o215_c'}, m1));
  var m2 = M('fx_o215_p', 'person', pa, na, 'person', pb, nb, 100, 6700); m2.fxStoreIn = 'a';
  db.saveTransaction(Object.assign({type:'صرافی', personId:pa, currency:'USD', fromCurrency:'USD', fromAmount:100, toCurrency:'USD', toAmount:0, convGroup:'fx_o215_p', convSign:-1, date:m2.fxDate}, m2));
  db.saveTransaction(Object.assign({type:'صرافی', personId:pb, currency:'AFN', fromCurrency:'AFN', fromAmount:0, toCurrency:'AFN', toAmount:6700, convGroup:'fx_o215_p', convSign:-1, date:m2.fxDate}, m2));
}"""
async def run(b, mod):
    T = mod[0].upper() + '-FX '
    ctx, page, errs = await boot(b, 1300, path=PATHS[mod])
    await page.evaluate(HELP)
    DO = STORE_DO if mod == 'store' else PUMP_DO
    async def do(o):
        await page.evaluate(DO, o); await page.wait_for_timeout(900)
        await page.evaluate("() => { var m=document.getElementById('messageModal'); if (m) m.style.display='none'; }")
    def d(a, b2, cur): return round((a.get(cur, 0) or 0) - (b2.get(cur, 0) or 0), 2)
    # 1) داخلِ حسابِ شخص — بدهکارِ دالری (مثلِ تصویر): دالر صفر، افغانی ۶۷۰۰۰ به سمتِ بدهی
    p1 = await page.evaluate("() => { var id = __T.P('آزمون صرافی ۱'); __T.pay(id, 'پرداخت', 'USD', 1000); __T.pay(id, 'دریافت', 'AFN', 411453); return id; }")
    b0 = await page.evaluate("(id) => __T.pb(id)", p1)
    await do({'sk': 'person', 'si': p1, 'dk': None, 'ac': 'USD', 'bc': 'AFN', 'a': 1000, 'b': 67000})
    b1 = await page.evaluate("(id) => __T.pb(id)", p1)
    check(T + 'inside person (USD debtor): USD 1000→0, AFN −411,453→−344,453', b0.get('USD') == 1000 and b1.get('USD', 0) == 0 and d(b1, b0, 'AFN') == 67000 and round(b1['AFN']) == -344453, [b0, b1])
    lab = await page.evaluate("(id) => { var p = db.getPersons().find(x=>x.id==id); return buildPersonLedger(p).rows.filter(r=>r.type==='صرافی').map(r=>[r.label, r.currency, r.amount]); }", p1)
    check(T + 'ledger labels: آمد 1000 USD, رفت 67000 AFN', sorted(map(tuple, lab)) == sorted([('تبدیل ارز آمد', 'USD', 1000), ('تبدیل ارز رفت', 'AFN', 67000)]), lab)
    # 2) داخلِ حسابِ شخص — طلبکارِ دالری: طلبِ دالر کم، طلبِ افغانی زیاد
    p2 = await page.evaluate("() => { var id = __T.P('آزمون صرافی ۲'); __T.pay(id, 'دریافت', 'USD', 1000); return id; }")
    b0 = await page.evaluate("(id) => __T.pb(id)", p2)
    await do({'sk': 'person', 'si': p2, 'dk': None, 'ac': 'USD', 'bc': 'AFN', 'a': 1000, 'b': 67000})
    b1 = await page.evaluate("(id) => __T.pb(id)", p2)
    check(T + 'inside person (USD creditor): آمد USD → طلبکار −2000, رفت AFN → باقیدار 67000', b0.get('USD') == -1000 and b1.get('USD') == -2000 and b1.get('AFN') == 67000, [b0, b1])
    bx = await page.evaluate("() => { while (__T.boxes().length < 2) db.saveCashbox({name:'خزانه آزمون ' + __T.boxes().length, currency:'AFN', balance:0}); return __T.boxes(); }")
    c1, c2 = bx[0], bx[1]
    g = lambda i, c: page.evaluate("([i,c]) => __T.cb(i,c)", [i, c])
    # 3) داخلِ خزانه
    u0, a0 = await g(c1, 'USD'), await g(c1, 'AFN')
    await do({'sk': 'cashbox', 'si': c1, 'dk': None, 'ac': 'USD', 'bc': 'AFN', 'a': 100, 'b': 6700})
    u1, a1 = await g(c1, 'USD'), await g(c1, 'AFN')
    check(T + 'inside cashbox: آمد USD +100, رفت AFN −6700', round(u1 - u0, 2) == 100 and round(a1 - a0, 2) == -6700, [u0, u1, a0, a1])
    # 4) خزانه → خزانه
    su0, da0 = await g(c1, 'USD'), await g(c2, 'AFN')
    sa0, du0 = await g(c1, 'AFN'), await g(c2, 'USD')
    await do({'sk': 'cashbox', 'si': c1, 'dk': 'cashbox', 'di': c2, 'ac': 'USD', 'bc': 'AFN', 'a': 50, 'b': 3350})
    su1, da1 = await g(c1, 'USD'), await g(c2, 'AFN')
    sa1, du1 = await g(c1, 'AFN'), await g(c2, 'USD')
    check(T + 'cashbox→cashbox: src رفت AFN −3350, dst آمد USD +50', round(sa1 - sa0, 2) == -3350 and round(du1 - du0, 2) == 50 and su1 == su0 and da1 == da0, [sa0, sa1, du0, du1])
    # 5) شخص → شخص (حواله): از حسابِ مبدأ کسر، به حسابِ مقصد افزوده
    pa = await page.evaluate("() => { var id = __T.P('مبدأ حواله'); __T.pay(id, 'دریافت', 'USD', 500); return id; }")
    pb_ = await page.evaluate("() => __T.P('مقصد حواله')")
    A0, B0 = await page.evaluate("(id) => __T.pb(id)", pa), await page.evaluate("(id) => __T.pb(id)", pb_)
    await do({'sk': 'person', 'si': pa, 'dk': 'person', 'di': pb_, 'ac': 'USD', 'bc': 'AFN', 'a': 200, 'b': 13400})
    A1, B1 = await page.evaluate("(id) => __T.pb(id)", pa), await page.evaluate("(id) => __T.pb(id)", pb_)
    check(T + 'person→person: src رفت AFN باقیدار 13400, dst آمد USD طلبکار 200', A0.get('USD') == -500 and A1.get('USD') == -500 and A1.get('AFN') == 13400 and B1.get('USD') == -200, [A0, A1, B1])
    # 6) خزانه → شخص
    cu0 = await g(c1, 'USD'); pc = await page.evaluate("() => __T.P('گیرنده از خزانه')")
    await do({'sk': 'cashbox', 'si': c1, 'dk': 'person', 'di': pc, 'ac': 'USD', 'bc': 'AFN', 'a': 10, 'b': 670})
    cu1 = await g(c1, 'USD'); P1 = await page.evaluate("(id) => __T.pb(id)", pc)
    check(T + 'cashbox→person: box USD −10, person owes AFN 670', round(cu1 - cu0, 2) == -10 and P1.get('AFN') == 670, [cu0, cu1, P1])
    # 7) شخص → خزانه
    ca0 = await g(c2, 'AFN'); pd = await page.evaluate("() => __T.P('دهنده به خزانه')")
    await do({'sk': 'person', 'si': pd, 'dk': 'cashbox', 'di': c2, 'ac': 'USD', 'bc': 'AFN', 'a': 20, 'b': 1340})
    ca1 = await g(c2, 'AFN'); P2 = await page.evaluate("(id) => __T.pb(id)", pd)
    check(T + 'person→cashbox: person credit USD 20, box AFN +1340', round(ca1 - ca0, 2) == 1340 and P2.get('USD') == -20, [ca0, ca1, P2])
    # 8) ویرایشِ همان تبادله بدونِ تغییر → اثرها ثابت
    p8 = p1
    before = await page.evaluate("(id) => __T.pb(id)", p8)
    if mod == 'store':
        fid = await page.evaluate("(id) => db.getTransactions().find(t => t.type==='صرافی' && t.personId==id).fxId", p8)
        await page.evaluate("(f) => _fxEdit(f)", fid); await page.wait_for_timeout(300)
        vals = await page.evaluate("() => ['cc-amount','cc-from-cur','cc-final','cc-to-cur','cc-from-person'].map(i=>document.getElementById(i).value)")
        await page.evaluate("() => _ccSubmit()")
    else:
        fid = await page.evaluate("(id) => db.getTransactions().find(t => t.type==='صرافی' && t.personId==id).fxId", p8)
        await page.evaluate("(f) => _fxEdit(f)", fid); await page.wait_for_timeout(300)
        vals = await page.evaluate("() => ['fx-amt-a','fx-cur-a','fx-amt-b','fx-cur-b','fx-src-person'].map(i=>document.getElementById(i).value)")
        await page.evaluate("() => _fxSave()")
    await page.wait_for_timeout(900)
    after = await page.evaluate("(id) => __T.pb(id)", p8)
    n = await page.evaluate("(id) => db.getTransactions().filter(t => t.type==='صرافی' && t.personId==id).length", p8)
    check(T + 'edit opens entered values; re-save keeps effects, no duplicate', vals[:4] == ['1000', 'USD', '67000', 'AFN'] and str(vals[4]) == str(p8) and before == after and n == 1, [vals, before, after, n])
    # 9) سندِ v1.6.10 (flow=1، جهتِ اشتباه) → «ویرایش» + «ثبت» درست می‌کند
    p9 = await page.evaluate("() => { var id = __T.P('سند قدیمی'); __T.pay(id, 'پرداخت', 'USD', 1000); __T.pay(id, 'دریافت', 'AFN', 411453); return id; }")
    if mod == 'store':
        await page.evaluate("""(id) => { var fxId = 'fx_old_1'; var nm = db.getPersons().find(p=>p.id==id).name;
            var meta = {v:2, flow:1, id:fxId, src:{k:'person', id:id, name:nm}, dst:null, a:{amt:1000, cur:'USD'}, b:{amt:67000, cur:'AFN'}, rate:67, op:'multiply', date:'1405/09/19 4:34:29 PM', notes:'', createdAt:new Date().toISOString()};
            meta.store = {inn: meta.a, out: meta.b};
            db.saveTransaction({type:'صرافی', personId:id, currency:'USD', fromCurrency:'AFN', fromAmount:67000, toCurrency:'USD', toAmount:1000, convSign:1, rateUsed:67, date:meta.date, fxId:fxId, fx:meta}); }""", p9)
    else:
        await page.evaluate("""(id) => { var fxId = 'fx_old_1'; var nm = db.getPersons().find(p=>p.id==id).name;
            db.saveTransaction({type:'صرافی', personId:id, currency:'AFN', fromCurrency:'AFN', fromAmount:67000, toCurrency:'USD', toAmount:1000, convSign:1, rateUsed:67, date:'1405/09/19 4:34:29 PM',
              fxId:fxId, fxNew:true, fxFlow:1, fxFrom:'USD', fxAmtA:1000, fxTo:'AFN', fxAmtB:67000, fxRate:67, fxOp:'mul', fxSrcKind:'person', fxSrcId:String(id), fxSrcName:nm, fxDstKind:'none', fxDstId:'', fxDstName:'', fxDate:'1405/09/19 4:34:29 PM'}); }""", p9)
    bad = await page.evaluate("(id) => __T.pb(id)", p9)
    if mod == 'store':
        await page.evaluate("() => _fxEdit('fx_old_1')"); await page.wait_for_timeout(300); await page.evaluate("() => _ccSubmit()")
    else:
        await page.evaluate("() => _fxEdit('fx_old_1')"); await page.wait_for_timeout(300); await page.evaluate("() => _fxSave()")
    await page.wait_for_timeout(900)
    good = await page.evaluate("(id) => __T.pb(id)", p9)
    check(T + 'old v1.6.10 doc (USD 2000 debtor) fixed by edit+save → USD 0, AFN −344,453', bad.get('USD') == 2000 and good.get('USD', 0) == 0 and round(good['AFN']) == -344453, [bad, good])
    # 11) سندهای 2.1.5 (fx.flow=2) با جهتِ قبلی → در «اصلاحِ تبادلاتِ قبلی» دیده و فقط با تأیید اصلاح می‌شوند
    if mod == 'store':
        await page.evaluate(OLD_STORE, [c1, pa, pb_])
    else:
        await page.evaluate(OLD_PUMP, [c1, pa, pb_])
    await page.wait_for_timeout(300)
    cu_bad = await g(c1, 'USD'); ca_bad = await g(c1, 'AFN')
    A_bad, B_bad = await page.evaluate("(id) => __T.pb(id)", pa), await page.evaluate("(id) => __T.pb(id)", pb_)
    pend = await page.evaluate("() => apexFxFixPending().map(p => p.id)")
    check(T + 'fixer lists only the two old wrong docs', sorted(pend) == ['fx_o215_c', 'fx_o215_p'], pend)
    await page.evaluate("() => { showSection('fx-list'); if (typeof loadFxList==='function') loadFxList(); else fxRender(); }"); await page.wait_for_timeout(300)
    bar = await page.evaluate("() => { var b = document.getElementById('apx-fxfix-bar'); return b ? b.textContent : ''; }")
    check(T + 'banner shown on fx list', '2 تبادلهٔ قبلی' in bar, bar)
    await page.evaluate("() => apexFxFixOpen()"); await page.wait_for_timeout(200)
    rows = await page.evaluate("() => document.querySelectorAll('#apx-fxfix .apx-fxfix-row').length")
    same_before = (await g(c1, 'USD')) == cu_bad
    await page.evaluate("() => document.querySelector('#apx-fxfix .apx-fxfix-cancel').click()")
    check(T + 'dialog lists before→after and changes nothing until confirmed', rows == 2 and same_before, [rows, same_before])
    await page.evaluate("() => apexFxFixOpen()"); await page.wait_for_timeout(200)
    dis = await page.evaluate("() => document.querySelector('#apx-fxfix .apx-fxfix-ok').disabled")
    await page.evaluate("() => { document.querySelector('#apx-fxfix .apx-fxfix-all').click(); }")
    n_sel = await page.evaluate("() => document.querySelectorAll('#apx-fxfix .apx-fxfix-ck:checked').length")
    await page.evaluate("() => document.querySelector('#apx-fxfix .apx-fxfix-cancel').click()")
    check(T + 'nothing selected by default; select-all selects both', dis and n_sel == 2, [dis, n_sel])
    await page.evaluate("() => apexFxFixAll(['fx_o215_c', 'fx_o215_p'])"); await page.wait_for_timeout(700)
    await page.evaluate("() => { var m=document.getElementById('messageModal'); if (m) m.style.display='none'; }")
    cu_ok = await g(c1, 'USD'); ca_ok = await g(c1, 'AFN')
    A_ok, B_ok = await page.evaluate("(id) => __T.pb(id)", pa), await page.evaluate("(id) => __T.pb(id)", pb_)
    check(T + 'fixed cashbox doc: USD +10→+10 (was −10), AFN −670 (was +670)', round(cu_ok - cu_bad, 2) == 20 and round(ca_ok - ca_bad, 2) == -1340, [cu_bad, cu_ok, ca_bad, ca_ok])
    # قبلی: مبدأ باقیدار USD 100 ، مقصد طلبکار AFN 6700 → درست: مبدأ باقیدار AFN 6700 ، مقصد طلبکار USD 100
    check(T + 'fixed person→person doc: src USD −100 & AFN +6700, dst AFN +6700 & USD −100', round(A_ok.get('USD', 0) - A_bad.get('USD', 0), 2) == -100 and round(A_ok.get('AFN', 0) - A_bad.get('AFN', 0), 2) == 6700 and round(B_ok.get('AFN', 0) - B_bad.get('AFN', 0), 2) == 6700 and round(B_ok.get('USD', 0) - B_bad.get('USD', 0), 2) == -100, [A_bad, A_ok, B_bad, B_ok])
    left = await page.evaluate("() => apexFxFixPending().length")
    nfx = await page.evaluate("() => db.getTransactions().filter(t => t.fxId === 'fx_o215_p').length")
    check(T + 'nothing left to fix; no duplicate docs', left == 0 and nfx == 2, [left, nfx])
    # 10) لیست تبادلات و مفاد — بدون خطا
    if mod == 'store':
        ok = await page.evaluate("() => { showSection('fx-list'); loadFxList(); return document.querySelectorAll('#fx-tbody tr').length; }")
    else:
        ok = await page.evaluate("() => { showSection('fx-list'); fxRender(); return _fxCollect().length; }")
    check(T + 'fx list renders', ok >= 8, ok)
    check(T + 'no page errors', not errs, errs)
    await ctx.close()

async def main():
    which = sys.argv[1:] or ['store', 'pump']
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for m in which:
            try: await run(b, m)
            except Exception as e: check(m + ' crashed', False, repr(e)[:500])
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
