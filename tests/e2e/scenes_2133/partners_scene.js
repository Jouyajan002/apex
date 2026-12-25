const sl = ms => new Promise(r => setTimeout(r, ms)); const $ = id => document.getElementById(id);
function setv(el, v) { el.value = v; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }
var L = [], OK = (n, c, d) => L.push((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' :: ' + JSON.stringify(d)));
function jt0(){ return (typeof _nowJalaliDateTime==='function')?_nowJalaliDateTime():''; }
var st = () => JSON.parse(localStorage.getItem('apex-partners') || '{}');
var P = n => (st().partners || []).find(p => p.name === n);
var base = _baseCur(); if (!(db.getCashboxes() || []).length) db.saveCashbox({ name: 'خزانهٔ آزمون', balance: 0, currency: base }); var cb = (db.getCashboxes() || [])[0];
db.updateCashboxBalance(cb.id, 3000000, 'in', base); _logCashboxTransaction(cb.id, { type: 'deposit_external', amount: 3000000, currency: base, datetime: jt0(), notes: 'seed', description: 'seed' }); await sl(1500);
var bal = () => parseFloat(db.getCashboxBalance(db.getCashboxes().find(x => x.id == cb.id), base)) || 0;
var bal0 = bal();
var jt = (function () { var f = new Intl.DateTimeFormat('en-US-u-ca-persian', { timeZone: 'Asia/Kabul', year: 'numeric', month: '2-digit', day: '2-digit' }); var v = {}; f.formatToParts(new Date()).forEach(p => v[p.type] = p.value.replace(/[۰-۹]/g, c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c))); return v.year + '/' + v.month + '/' + v.day; })();
showSection('financial'); await sl(400); switchFinancialTab('partners'); await sl(900);
OK('partners tab opens', (document.querySelector('.section.active') || {}).id === 'apx-partners', (document.querySelector('.section.active') || {}).id);
async function reg(name, kind, role, share, cap) {
    $('apb-fab').click(); await sl(500);
    setv($('apb-name'), name); setv($('apb-contract'), 'store'); setv($('apb-kind'), kind); await sl(80); setv($('apb-role'), role); await sl(150);
    setv($('apb-share'), String(share)); setv($('apb-from'), jt);
    if (cap) {
        var row = $('apb-rows').querySelector('[data-row]');
        setv(row.querySelector('[data-k=cashbox]'), String(cb.id)); await sl(150);
        row = $('apb-rows').querySelector('[data-row]');
        setv(row.querySelector('[data-k=amount]'), String(cap)); await sl(100);
    }
    $('apx-partner-form').querySelector('form').dispatchEvent(new Event('submit', { cancelable: true })); await sl(700);
    var e = ($('apb-regerr') || {}).textContent || '';
    return e;
}
var e1 = await reg('احمد', 'capital', 'investor', 30, 1500000);
OK('register investor with 1,500,000 capital from cashbox', P('احمد') && P('احمد').capital === 1500000 && Math.abs(bal() - (bal0 + 1500000)) < 0.01, { e1, p: P('احمد'), b: bal() - bal0 });
var e2 = await reg('محمود', 'mudaraba', 'manager', 35, 0);
OK('register mudaraba manager (no capital)', P('محمود') && P('محمود').capital === 0, { e2 });
var e3 = await reg('کریم', 'service', 'service', 35, 0);
OK('register service partner', P('کریم') && P('کریم').share === 35, { e3 });
var e4 = await reg('زیاد', 'capital', 'investor', 10, 1000);
OK('share above 100% is refused', !P('زیاد') && /۱۰۰/.test(e4), { e4 });
// مالک
var s0 = st(); s0.owners = s0.owners || {}; s0.owners.store = 500000; localStorage.setItem('apex-partners', JSON.stringify(s0));
// تقسیمِ مفاد
showSection('financial'); await sl(200); switchFinancialTab('partners'); await sl(400);
$('apb-distbtn').click(); await sl(700);
OK('distribution page opens', (document.querySelector('.section.active') || {}).id === 'apx-partner-dist', (document.querySelector('.section.active') || {}).id);
var agg = _rpProfitAggregate($('apb-dfrom').value, $('apb-dto').value);
OK('system net prefilled from the profit report', Math.abs(parseFloat($('apb-dnet').value) - agg.netBase) < 0.01, { v: $('apb-dnet').value, n: agg.netBase });
setv($('apb-dnet'), '100000'); await sl(150);
var tbl = $('apb-dtable').innerText;
$('apx-partner-dist').querySelector('form').dispatchEvent(new Event('submit', { cancelable: true })); await sl(700);
OK('profit 100,000 split by share 30/35/35 (owner 0)', P('احمد').profit === 30000 && P('محمود').profit === 35000 && P('کریم').profit === 35000, { a: P('احمد').profit, b: P('محمود').profit, c: P('کریم').profit, tbl, err: $('apb-derr').textContent });
$('apb-distbtn').click(); await sl(600);
setv($('apb-dfrom'), jt); setv($('apb-dto'), jt); setv($('apb-dnet'), '5000'); await sl(100);
$('apx-partner-dist').querySelector('form').dispatchEvent(new Event('submit', { cancelable: true })); await sl(500);
OK('the same period cannot be divided twice', /قبلاً مفاد تقسیم شده/.test($('apb-derr').textContent) && P('احمد').profit === 30000, $('apb-derr').textContent);
// ضرر در دورهٔ بعد
var nx = (function (d) { var m = d.split('/').map(Number); m[2]++; if (m[2] > (m[1] <= 6 ? 31 : 30)) { m[2] = 1; m[1]++; if (m[1] > 12) { m[1] = 1; m[0]++; } } return m[0] + '/' + String(m[1]).padStart(2, '0') + '/' + String(m[2]).padStart(2, '0'); })(jt);
setv($('apb-dfrom'), nx); setv($('apb-dto'), nx); await sl(100); setv($('apb-dnet'), '-40000'); await sl(150);
var tbl2 = $('apb-dtable').innerText;
$('apx-partner-dist').querySelector('form').dispatchEvent(new Event('submit', { cancelable: true })); await sl(700);
var s1 = st();
OK('loss 40,000 borne by capital only: investor 30,000 (75%), owner 10,000 (25%), service/manager 0', P('احمد').capital === 1470000 && P('محمود').capital === 0 && P('کریم').capital === 0 && s1.owners.store === 490000, { a: P('احمد').capital, o: s1.owners.store, tbl2, err: $('apb-derr').textContent });
// لغوِ آخرین تقسیم (ضرر)
$('apb-distbtn').click(); await sl(600);
window.confirm = () => true;
var ub = document.querySelector('#apb-dlog [data-undo]'); if (ub) ub.click(); await sl(500);
s1 = st();
OK('undo last distribution restores capital', P('احمد').capital === 1500000 && s1.owners.store === 500000 && (s1.distributions || []).length === 1, { a: P('احمد').capital, o: s1.owners.store, n: (s1.distributions || []).length });
// پرداختِ مفادِ احمد از خزانه
showSection('financial'); await sl(200); switchFinancialTab('partners'); await sl(400);
var b1 = bal();
document.querySelector('[data-op="profit"][data-pid="' + P('احمد').id + '"]').click(); await sl(600);
var row = $('apb-txasset').querySelector('[data-row]');
setv(row.querySelector('[data-k=cashbox]'), String(cb.id)); await sl(150);
row = $('apb-txasset').querySelector('[data-row]'); setv(row.querySelector('[data-k=amount]'), '30000'); await sl(100);
$('apx-partner-form').querySelector('form').dispatchEvent(new Event('submit', { cancelable: true })); await sl(700);
OK('pay profit 30,000 to investor from cashbox', P('احمد').profit === 0 && Math.abs(b1 - bal() - 30000) < 0.01, { p: P('احمد').profit, d: b1 - bal(), err: $('apb-txerr').textContent });
// تبدیلِ مفادِ محمود به سرمایه 10,000
showSection('financial'); await sl(200); switchFinancialTab('partners'); await sl(300);
document.querySelector('[data-op="convert"][data-pid="' + P('محمود').id + '"]').click(); await sl(500);
setv($('apb-txamt'), '10000'); await sl(80);
$('apx-partner-form').querySelector('form').dispatchEvent(new Event('submit', { cancelable: true })); await sl(600);
OK('convert 10,000 profit to capital (manager)', P('محمود').profit === 25000 && P('محمود').capital === 10000, { p: P('محمود'), err: $('apb-txerr').textContent });
// تصفیهٔ کریم (۳۵٬۰۰۰)
showSection('financial'); await sl(200); switchFinancialTab('partners'); await sl(300);
var b2 = bal();
document.querySelector('[data-op="settle"][data-pid="' + P('کریم').id + '"]').click(); await sl(500);
row = $('apb-txasset').querySelector('[data-row]'); setv(row.querySelector('[data-k=cashbox]'), String(cb.id)); await sl(150);
row = $('apb-txasset').querySelector('[data-row]'); setv(row.querySelector('[data-k=amount]'), '35000'); await sl(100);
$('apx-partner-form').querySelector('form').dispatchEvent(new Event('submit', { cancelable: true })); await sl(700);
OK('settle service partner 35,000 → closed', P('کریم').status === 'closed' && Math.abs(b2 - bal() - 35000) < 0.01, { p: P('کریم'), err: $('apb-txerr').textContent });
// تقسیمِ دوم با دو شریکِ فعال (۳۰٪ و ۳۵٪) → مالک ۳۵٪
showSection('financial'); await sl(200); switchFinancialTab('partners'); await sl(300); $('apb-distbtn').click(); await sl(600);
var nx2 = (function (d) { var m = d.split('/').map(Number); m[2] += 2; if (m[2] > (m[1] <= 6 ? 31 : 30)) { m[2] -= (m[1] <= 6 ? 31 : 30); m[1]++; if (m[1] > 12) { m[1] = 1; m[0]++; } } return m[0] + '/' + String(m[1]).padStart(2, '0') + '/' + String(m[2]).padStart(2, '0'); })(jt);
setv($('apb-dfrom'), nx2); setv($('apb-dto'), nx2); await sl(100); setv($('apb-dnet'), '20000'); await sl(150);
$('apx-partner-dist').querySelector('form').dispatchEvent(new Event('submit', { cancelable: true })); await sl(700);
var s2 = st();
OK('after settle: 20,000 → investor 6,000, manager 7,000, owner 7,000 (35%)', P('احمد').profit === 6000 && P('محمود').profit === 32000 && (s2.ownerProfit || {}).store === 7000, { a: P('احمد').profit, m: P('محمود').profit, o: s2.ownerProfit, err: $('apb-derr').textContent });
var hist = (s2.history || []).filter(h => h.op === 'allocate' || h.op === 'loss').length;
OK('every allocation is written in the partners journal', hist >= 6, hist);
return L;
