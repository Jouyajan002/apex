/* APEX HOSPITAL — لابراتوار، رادیولوژی، دواخانه، امور مالی، مصارف، نرخ‌نامه، گزارش‌ها، واتساپ، تنظیمات */
(function () {
    'use strict';
    var E = window.HOS, UI = window.HOSUI; if (!E || !UI) return;
    var DB = E.DB, Auth = E.Auth, WA = E.WA, esc = E.esc, fa = E.fa, money = E.money, H = UI.h, D = UI.d;
    var $ = H.$, $$ = H.$$, toast = H.toast, dlg = H.dlg, ask = H.ask, opt = H.opt, val = H.val, cur = UI.cur;
    function depOf(kind) { var d = D.deps().filter(function (x) { return x.kind === kind; })[0]; return d ? d.id : null; }
    function monthOpts(sel, n) { var m = E.monthKey(E.today()), o = []; for (var i = 0; i < (n || 12); i++) { var k = E.monthShift(m, -i); o.push({ v: k, l: E.monthName(k) }); } return opt(o, sel); }
    UI.monthOpts = monthOpts;
    function patName(pid, name) { var p = pid && D.pat(pid); return p ? p.name : (name || 'مراجعِ آزاد'); }

    // ═════════════ لابراتوار ═════════════
    function testsBox(sel) {
        var g = {}; DB.all('labtests').sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).forEach(function (t) { (g[t.group || 'دیگر'] = g[t.group || 'دیگر'] || []).push(t); });
        return '<input class="in" id="lt-q" placeholder="جستجوی معاینه…" style="margin-bottom:6px"><div class="tchk" id="lt-box">' + Object.keys(g).map(function (k) { return '<h5>' + esc(k) + '</h5>' + g[k].map(function (t) { return '<label data-n="' + esc(t.name) + '"><input type="checkbox" class="lt-c" value="' + t.id + '"' + (sel && sel.indexOf(t.id) !== -1 ? ' checked' : '') + '>' + esc(t.name) + ' <small class="muted">' + money(t.price || 0) + '</small></label>'; }).join(''); }).join('') + '</div>';
    }
    function labForm(o) {
        if (H.ro()) return; o = o || {};
        if (!DB.all('labtests').length) { toast('اول فهرستِ معاینه‌های لابراتوار را ثبت کنید.', true); UI.go('lab', { tab: 'tests' }); return; }
        var d = dlg({ title: 'درخواستِ معاینهٔ لابراتوار', size: 'lg', body: '<div class="grid2"><div><label class="fl">مریض</label>' + UI.patPicker('l-p', o.pid) +
            '<div class="fg" style="margin-top:8px"><div><label>داکترِ درخواست‌کننده</label><select class="in" id="l-doc">' + UI.docOpts(o.docId || '', null) + '</select></div><div><label>تاریخ</label>' + H.jIn('l-d', E.today()) + '</div></div></div>' +
            '<div><label class="fl">معاینه‌ها</label>' + testsBox() + '</div></div><div class="sumbox"><span>مجموع</span><span id="l-sum">۰</span></div>' + UI.payChk('l-pay', true),
            buttons: [{ label: 'ثبتِ درخواست', cls: 'pri', fn: function () {
                var pid = val(d, 'l-p'), dt = H.rdJ(d, 'l-d', true), ids = d.$$('.lt-c').filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
                if (!pid) { toast('مریض را انتخاب کنید.', true); return false; } if (!ids.length) { toast('حداقل یک معاینه را انتخاب کنید.', true); return false; } if (dt === undefined) return false;
                var items = ids.map(function (id) { var t = DB.get('labtests', id); return { tid: id, name: t.name, price: +t.price || 0, unit: t.unit || '', range: t.range || '', res: '' }; });
                var x = DB.put('labs', { no: D.nextCode('lab'), pid: pid, docId: val(d, 'l-doc') || null, visitId: o.visitId || null, date: dt || E.today(), items: items, status: 'pending' });
                var tot = items.reduce(function (s, i) { return s + i.price; }, 0);
                if (tot > 0) { var r = D.charge({ pid: pid, date: x.date, src: { c: 'labs', id: x.id }, pay: d.$('#l-pay').checked, items: items.map(function (i) { return { name: 'لابراتوار — ' + i.name, qty: 1, price: i.price, kind: 'lab', depId: depOf('lab'), docId: x.docId }; }) }); x.billId = r.bill.id; DB.put('labs', x); }
                d.close(); toast('درخواست ثبت شد — شمارهٔ ' + fa(x.no) + '.');
            } }, { label: 'انصراف' }],
            onOpen: function (dd) {
                UI.bindPat(dd, 'l-p');
                var up = function () { var s = 0; dd.$$('.lt-c').forEach(function (c) { if (c.checked) { var t = DB.get('labtests', c.value); s += +(t && t.price) || 0; } }); dd.$('#l-sum').textContent = money(s) + ' ' + D.settings().currency; };
                dd.$$('.lt-c').forEach(function (c) { c.onchange = up; });
                dd.$('#lt-q').oninput = function () { var v = this.value.trim().toUpperCase(); dd.$$('#lt-box label').forEach(function (l) { l.hidden = v && l.getAttribute('data-n').toUpperCase().indexOf(v) === -1; }); };
            } });
    }
    UI.labForm = labForm;
    function flagOf(res, range) {
        var v = parseFloat(E.en(String(res || ''))), r = E.en(String(range || ''));
        if (isNaN(v) || !r) return '';
        var m = r.match(/([\d.]+)\s*-\s*([\d.]+)/); if (m) return v < +m[1] ? 'L' : v > +m[2] ? 'H' : '';
        m = r.match(/<\s*([\d.]+)/); if (m) return v >= +m[1] ? 'H' : '';
        m = r.match(/>\s*([\d.]+)/); if (m) return v <= +m[1] ? 'L' : '';
        return '';
    }
    function labResult(x) {
        if (H.ro()) return;
        var p = D.pat(x.pid) || {};
        var d = dlg({ title: 'نتیجهٔ لابراتوار — شماره ' + fa(x.no), size: 'lg', body: '<div class="muted" style="margin-bottom:8px">' + esc(p.name || '') + ' · پرونده ' + fa(p.mrn || '') + ' · ' + E.jdate(x.date) + '</div><div class="lst"><table><thead><tr><th>معاینه</th><th>نتیجه</th><th class="hm">واحد</th><th class="hm">حدِ نورمال</th></tr></thead><tbody>' +
            (x.items || []).map(function (i, k) { return '<tr><td>' + esc(i.name) + '</td><td><input class="in lr" data-k="' + k + '" value="' + esc(i.res || '') + '" dir="ltr"></td><td class="hm">' + esc(i.unit || '') + '</td><td class="hm">' + esc(i.range || '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
            '<label class="fl">نظرِ لابراتوار</label><input class="in" id="lr-n" value="' + esc(x.note || '') + '"><label class="chk"><input type="checkbox" id="lr-pr" checked> چاپِ گزارش</label>',
            buttons: [{ label: 'ثبتِ نتیجه', cls: 'pri', fn: function () {
                d.$$('.lr').forEach(function (i) { var it = x.items[+i.getAttribute('data-k')]; it.res = i.value.trim(); it.flag = flagOf(it.res, it.range); });
                x.note = val(d, 'lr-n'); x.status = x.items.every(function (i) { return i.res; }) ? 'done' : 'pending'; if (x.status === 'done') x.doneAt = Date.now();
                DB.put('labs', x); var pr = d.$('#lr-pr').checked; d.close(); toast(x.status === 'done' ? 'نتیجه ثبت شد.' : 'نتیجه‌های ناتمام ذخیره شد.');
                if (pr) printLab(x);
            } }, { label: 'انصراف' }] });
    }
    UI.labResult = labResult;
    function printLab(x) {
        var p = D.pat(x.pid) || {};
        H.printHTML('گزارشِ لابراتوار — شمارهٔ ' + fa(x.no), '<table><tr><th>مریض</th><td>' + esc(p.name || '') + '</td><th>پرونده</th><td>' + fa(p.mrn || '') + '</td></tr><tr><th>جنسیت / عمر</th><td>' + (D.GEN[p.gender] || '') + (D.ageOf(p) ? ' — ' + fa(D.ageOf(p)) + ' سال' : '') + '</td><th>تاریخ</th><td>' + E.jdate(x.date) + '</td></tr><tr><th>داکتر</th><td colspan="3">' + esc(x.docId ? D.docName(x.docId) : '') + '</td></tr></table>' +
            '<table><tr><th>معاینه</th><th class="c">نتیجه</th><th class="c">واحد</th><th class="c">حدِ نورمال</th></tr>' + (x.items || []).map(function (i) { return '<tr><td dir="ltr" style="text-align:right">' + esc(i.name) + '</td><td class="c" style="' + (i.flag ? 'font-weight:800' : '') + '">' + esc(i.res || '') + (i.flag ? ' (' + (i.flag === 'H' ? 'بلند' : 'پایین') + ')' : '') + '</td><td class="c">' + esc(i.unit || '') + '</td><td class="c">' + esc(i.range || '') + '</td></tr>'; }).join('') + '</table>' +
            (x.note ? '<p><b>نظرِ لابراتوار:</b> ' + esc(x.note) + '</p>' : '') + '<p style="margin-top:40px">امضای مسئولِ لابراتوار: ____________________</p>');
    }
    function waLab(x) { var p = D.pat(x.pid); if (!p || !p.phone) { toast('شمارهٔ واتساپِ مریض ثبت نشده است.', true); return; } UI.waCompose({ title: 'نتیجهٔ لابراتوار به مریض', tpl: D.settings().tplLab, kind: 'lab', rows: [{ to: p.phone, sid: p.id, name: p.name, kind: 'lab', v: D.vars(p, { no: fa(x.no), date: E.jdate(x.date), results: (x.items || []).filter(function (i) { return i.res; }).map(function (i) { return i.name + ': ' + i.res + (i.unit ? ' ' + i.unit : '') + (i.flag ? ' (' + (i.flag === 'H' ? 'بلند' : 'پایین') + ')' : ''); }).join('\n') }) }] }); }
    function testForm(t) {
        if (H.ro()) return; t = t || {};
        var groups = {}; DB.all('labtests').forEach(function (x) { if (x.group) groups[x.group] = 1; });
        var d = dlg({ title: t.id ? 'ویرایشِ معاینه' : 'معاینهٔ جدید', size: 'sm', body: '<label class="fl">نامِ معاینه *</label><input class="in" id="t-n" value="' + esc(t.name || '') + '"><label class="fl">گروپ</label><input class="in" id="t-g" list="t-gl" value="' + esc(t.group || '') + '"><datalist id="t-gl">' + Object.keys(groups).map(function (g) { return '<option value="' + esc(g) + '">'; }).join('') + '</datalist>' +
            '<div class="fg"><div><label>قیمت (' + cur() + ')</label><input class="in" id="t-p" inputmode="decimal" value="' + esc(t.price || '') + '"></div><div><label>واحد</label><input class="in" id="t-u" dir="ltr" value="' + esc(t.unit || '') + '"></div></div><label class="fl">حدِ نورمال</label><input class="in" id="t-r" dir="ltr" value="' + esc(t.range || '') + '" placeholder="مثلاً 70 - 110">',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () { var n = val(d, 't-n'); if (!n) { toast('نامِ معاینه را بنویسید.', true); return false; } DB.put('labtests', Object.assign({}, t, { name: n, group: val(d, 't-g'), price: E.num(val(d, 't-p')), unit: val(d, 't-u'), range: val(d, 't-r') })); d.close(); toast('ذخیره شد.'); } }, { label: 'انصراف' }] });
    }
    var LQ = { tab: 'pending', q: '' };
    UI.reg('lab', { title: 'لابراتوار', render: function (el, arg) {
        if (arg && arg.tab) LQ.tab = arg.tab;
        var body = UI.page(el, { title: 'لابراتوار', search: { ph: LQ.tab === 'tests' ? 'جستجوی معاینه' : 'جستجوی مریض یا شماره', value: LQ.q, on: function (v) { LQ.q = v; UI.refresh(); } },
            fab: LQ.tab === 'tests' ? { label: 'معاینهٔ جدید', icon: 'fa-plus', fn: function () { testForm(); } } : { label: 'درخواستِ جدید', icon: 'fa-plus', fn: function () { labForm(); } } });
        var pend = DB.all('labs').filter(function (x) { return x.status !== 'done'; }).length, h = '<div class="pills">' + UI.pills([['pending', 'در انتظارِ نتیجه (' + fa(pend) + ')'], ['done', 'نتیجه‌دار'], ['tests', 'فهرست و نرخِ معاینه‌ها']], LQ.tab, 'f') + '</div>';
        if (LQ.tab === 'tests') {
            var t = DB.all('labtests').filter(function (x) { return !LQ.q || String(x.name).toUpperCase().indexOf(LQ.q.toUpperCase()) !== -1; }).sort(function (a, b) { return String(a.group || '').localeCompare(String(b.group || '')) || String(a.name).localeCompare(String(b.name)); });
            h += '<div class="cnt">' + fa(t.length) + ' معاینه</div>' + (t.length ? '<div class="lst"><table><thead><tr><th>معاینه</th><th class="hm">گروپ</th><th class="c hm">حدِ نورمال</th><th class="c">قیمت</th><th></th></tr></thead><tbody>' + t.map(function (x) { return '<tr class="rw" data-id="' + x.id + '"><td class="st" style="--sc:#0369a1" dir="ltr"><b>' + esc(x.name) + '</b></td><td class="hm">' + esc(x.group || '') + '</td><td class="c hm" dir="ltr">' + esc((x.range || '') + (x.unit ? ' ' + x.unit : '')) + '</td><td class="c">' + money(x.price || 0) + '</td><td class="k">' + UI.kb(x.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-flask', 'معاینه‌ای ثبت نشده است.') + '</div>');
        } else {
            var l = DB.all('labs').filter(function (x) { if (LQ.tab === 'done' ? x.status !== 'done' : x.status === 'done') return false; if (!LQ.q) return true; var p = D.pat(x.pid) || {}; return [p.name, p.mrn, x.no].some(function (y) { return y != null && E.en(String(y)).indexOf(E.en(LQ.q)) !== -1; }); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0); });
            h += '<div class="cnt">' + fa(l.length) + ' درخواست</div>' + (l.length ? '<div class="lst"><table><thead><tr><th class="c">شماره</th><th>مریض</th><th class="hm">معاینه‌ها</th><th class="c">تاریخ</th><th></th></tr></thead><tbody>' + l.slice(0, 300).map(function (x) { var p = D.pat(x.pid) || {}, fl = (x.items || []).some(function (i) { return i.flag; }); return '<tr class="rw" data-id="' + x.id + '"><td class="c st" style="--sc:' + (x.status === 'done' ? '#16a34a' : '#d97706') + '"><b>' + fa(x.no) + '</b></td><td><b>' + esc(p.name || '') + '</b><br><small class="muted">' + fa(p.mrn || '') + (x.docId ? ' · ' + esc(D.docName(x.docId)) : '') + '</small></td><td class="hm" style="max-width:300px"><small>' + esc((x.items || []).map(function (i) { return i.name; }).join('، ')) + '</small>' + (fl ? ' <span class="pill r">غیرنورمال</span>' : '') + '</td><td class="c">' + E.jdate(x.date) + '</td><td class="k">' + UI.kb(x.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-flask', 'درخواستی نیست.') + '</div>');
        }
        body.insertAdjacentHTML('beforeend', h);
        $$('[data-f]', body).forEach(function (b) { b.onclick = function () { LQ.tab = b.getAttribute('data-f'); UI.refresh(); }; });
        if (LQ.tab === 'tests') UI.bindRows(body, function (id) { testForm(DB.get('labtests', id)); }, function (id) { var t = DB.get('labtests', id); return [{ icon: 'fa-pen', label: 'ویرایش', fn: function () { testForm(t); } }, '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('معاینهٔ «' + esc(t.name) + '» از فهرست حذف شود؟ (سابقهٔ مریضان دست نمی‌خورد)', 'حذف', true).then(function (ok) { if (ok) DB.del('labtests', id); }); } }]; });
        else UI.bindRows(body, function (id) { labResult(DB.get('labs', id)); }, function (id) { var x = DB.get('labs', id); if (!x) return []; var p = D.pat(x.pid) || {}; return [
            { icon: 'fa-vial-circle-check', label: x.status === 'done' ? 'اصلاحِ نتیجه' : 'ثبتِ نتیجه', fn: function () { labResult(x); } },
            { icon: 'fa-print', label: 'چاپِ گزارش', fn: function () { printLab(x); } },
            p.phone && x.status === 'done' ? { icon: 'fa-whatsapp', fab: true, label: 'فرستادنِ نتیجه به مریض', fn: function () { waLab(x); } } : null,
            { icon: 'fa-id-card', label: 'پروندهٔ مریض', fn: function () { UI.patView(x.pid); } },
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('این درخواست حذف شود؟' + (x.billId ? ' (بلِ آن هم حذف می‌شود)' : ''), 'حذف', true).then(function (ok) { if (ok) { if (x.billId) DB.del('bills', x.billId); DB.del('labs', id); } }); } }]; });
    } });

    // ═════════════ رادیولوژی ═════════════
    var RADT = { xray: 'ایکسری', us: 'التراساوند', ct: 'سی‌تی اسکن', mri: 'ام‌آر‌آی', ecg: 'ای‌سی‌جی', echo: 'اکوکاردیوگرافی', other: 'دیگر' };
    window.RADT = RADT;
    function radForm(o) {
        if (H.ro()) return; o = o || {};
        var d = dlg({ title: 'درخواستِ رادیولوژی', body: '<label class="fl">مریض</label>' + UI.patPicker('r-p', o.pid) +
            '<div class="fg" style="margin-top:8px"><div><label>نوع</label><select class="in" id="r-t">' + opt(Object.keys(RADT).map(function (k) { return { v: k, l: RADT[k] }; }), 'xray') + '</select></div><div><label>ناحیه / عضو</label><input class="in" id="r-part" placeholder="مثلاً قفسهٔ سینه"></div>' +
            '<div><label>داکترِ درخواست‌کننده</label><select class="in" id="r-doc">' + UI.docOpts(o.docId || '', null) + '</select></div><div><label>قیمت (' + cur() + ')</label><input class="in" id="r-pr" inputmode="decimal"></div><div><label>تاریخ</label>' + H.jIn('r-d', E.today()) + '</div></div>' + UI.payChk('r-pay', true),
            buttons: [{ label: 'ثبتِ درخواست', cls: 'pri', fn: function () {
                var pid = val(d, 'r-p'), dt = H.rdJ(d, 'r-d', true); if (!pid) { toast('مریض را انتخاب کنید.', true); return false; } if (dt === undefined) return false;
                var x = DB.put('rads', { no: D.nextCode('rad'), pid: pid, type: val(d, 'r-t'), part: val(d, 'r-part'), docId: val(d, 'r-doc') || null, price: E.num(val(d, 'r-pr')), date: dt || E.today(), status: 'pending' });
                if (x.price > 0) { var r = D.charge({ pid: pid, date: x.date, src: { c: 'rads', id: x.id }, pay: d.$('#r-pay').checked, items: [{ name: RADT[x.type] + (x.part ? ' — ' + x.part : ''), qty: 1, price: x.price, kind: 'rad', depId: depOf('rad'), docId: x.docId }] }); x.billId = r.bill.id; DB.put('rads', x); }
                d.close(); toast('درخواست ثبت شد.');
            } }, { label: 'انصراف' }],
            onOpen: function (dd) { UI.bindPat(dd, 'r-p'); var last = {}; DB.all('rads').forEach(function (x) { if (x.price) last[x.type] = x.price; }); var sp = function () { dd.$('#r-pr').value = last[dd.$('#r-t').value] || ''; }; dd.$('#r-t').onchange = sp; sp(); } });
    }
    UI.radForm = radForm;
    function radReport(x) {
        if (H.ro()) return;
        var d = dlg({ title: 'گزارشِ ' + RADT[x.type] + ' — ' + esc((D.pat(x.pid) || {}).name || ''), body: '<label class="fl">یافته‌ها</label><textarea class="in" id="rr-f" rows="6">' + esc(x.report || '') + '</textarea><label class="fl">نتیجه‌گیری</label><textarea class="in" id="rr-i" rows="2">' + esc(x.impression || '') + '</textarea><label class="chk"><input type="checkbox" id="rr-pr" checked> چاپِ گزارش</label>',
            buttons: [{ label: 'ثبتِ گزارش', cls: 'pri', fn: function () { x.report = val(d, 'rr-f'); x.impression = val(d, 'rr-i'); x.status = x.report || x.impression ? 'done' : 'pending'; DB.put('rads', x); var pr = d.$('#rr-pr').checked; d.close(); toast('ثبت شد.'); if (pr) printRad(x); } }, { label: 'انصراف' }] });
    }
    function printRad(x) { var p = D.pat(x.pid) || {}; H.printHTML('گزارشِ ' + RADT[x.type], '<table><tr><th>مریض</th><td>' + esc(p.name || '') + ' — پرونده ' + fa(p.mrn || '') + '</td></tr><tr><th>معاینه</th><td>' + RADT[x.type] + (x.part ? ' — ' + esc(x.part) : '') + '</td></tr><tr><th>تاریخ</th><td>' + E.jdate(x.date) + '</td></tr><tr><th>داکتر</th><td>' + esc(x.docId ? D.docName(x.docId) : '') + '</td></tr></table><h2>یافته‌ها</h2><div style="white-space:pre-wrap;line-height:2">' + esc(x.report || '') + '</div>' + (x.impression ? '<h2>نتیجه‌گیری</h2><div style="white-space:pre-wrap;line-height:2">' + esc(x.impression) + '</div>' : '') + '<p style="margin-top:40px">امضای داکترِ رادیولوژی: ____________________</p>'); }
    var RQ0 = { tab: 'pending' };
    UI.reg('rad', { title: 'رادیولوژی', render: function (el) {
        var l = DB.all('rads').filter(function (x) { return RQ0.tab === 'done' ? x.status === 'done' : x.status !== 'done'; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        var body = UI.page(el, { title: 'رادیولوژی و التراساوند', fab: { label: 'درخواستِ جدید', icon: 'fa-plus', fn: function () { radForm(); } } });
        body.insertAdjacentHTML('beforeend', '<div class="pills">' + UI.pills([['pending', 'در انتظارِ گزارش'], ['done', 'گزارش‌دار']], RQ0.tab, 'f') + '</div><div class="cnt">' + fa(l.length) + ' درخواست</div>' +
            (l.length ? '<div class="lst"><table><thead><tr><th>مریض</th><th>معاینه</th><th class="c">تاریخ</th><th class="c hm">قیمت</th><th></th></tr></thead><tbody>' + l.slice(0, 300).map(function (x) { var p = D.pat(x.pid) || {}; return '<tr class="rw" data-id="' + x.id + '"><td class="st" style="--sc:' + (x.status === 'done' ? '#16a34a' : '#be185d') + '"><b>' + esc(p.name || '') + '</b><br><small class="muted">' + fa(p.mrn || '') + '</small></td><td>' + RADT[x.type] + '<br><small class="muted">' + esc(x.part || '') + '</small></td><td class="c">' + E.jdate(x.date) + '</td><td class="c hm">' + money(x.price || 0) + '</td><td class="k">' + UI.kb(x.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-x-ray', 'درخواستی نیست.') + '</div>'));
        $$('[data-f]', body).forEach(function (b) { b.onclick = function () { RQ0.tab = b.getAttribute('data-f'); UI.refresh(); }; });
        UI.bindRows(body, function (id) { radReport(DB.get('rads', id)); }, function (id) { var x = DB.get('rads', id); if (!x) return []; var p = D.pat(x.pid) || {}; return [
            { icon: 'fa-file-medical', label: x.status === 'done' ? 'اصلاحِ گزارش' : 'ثبتِ گزارش', fn: function () { radReport(x); } },
            x.status === 'done' ? { icon: 'fa-print', label: 'چاپِ گزارش', fn: function () { printRad(x); } } : null,
            p.phone && x.status === 'done' ? { icon: 'fa-whatsapp', fab: true, label: 'اطلاع به مریض', fn: function () { UI.waCompose({ title: 'اطلاعِ آماده شدنِ گزارش', tpl: D.settings().tplRad, kind: 'rad', rows: [{ to: p.phone, sid: p.id, name: p.name, kind: 'rad', v: D.vars(p, { type: RADT[x.type] + (x.part ? ' (' + x.part + ')' : ''), date: E.jdate(x.date) }) }] }); } } : null,
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('این درخواست حذف شود؟' + (x.billId ? ' (بلِ آن هم حذف می‌شود)' : ''), 'حذف', true).then(function (ok) { if (ok) { if (x.billId) DB.del('bills', x.billId); DB.del('rads', id); } }); } }]; });
    } });

    // ═════════════ دواخانه ═════════════
    var FORMS = ['تابلیت', 'کپسول', 'شربت', 'زرق', 'سیروم', 'قطره', 'پماد', 'اسپری', 'سپوزیتوری', 'لوازمِ طبی', 'دیگر'];
    function drugForm(g) {
        if (H.ro()) return; g = g || {};
        var d = dlg({ title: g.id ? 'ویرایشِ دوا' : 'دوای جدید', body: '<div class="fg"><div class="full"><label>نامِ دوا *</label><input class="in" id="g-n" dir="auto" value="' + esc(g.name || '') + '"></div><div><label>شکل</label><select class="in" id="g-f">' + opt(FORMS, g.form || 'تابلیت') + '</select></div><div><label>مقدار (قوت)</label><input class="in" id="g-s" dir="ltr" value="' + esc(g.strength || '') + '" placeholder="500mg"></div>' +
            '<div><label>قیمتِ فروش (' + cur() + ')</label><input class="in" id="g-p" inputmode="decimal" value="' + esc(g.price || '') + '"></div><div><label>قیمتِ خرید</label><input class="in" id="g-c" inputmode="decimal" value="' + esc(g.cost || '') + '"></div>' +
            '<div><label>حدِ هشدارِ موجودی</label><input class="in" id="g-m" inputmode="numeric" value="' + esc(g.min || '') + '"></div><div><label>بارکد / کود</label><input class="in" id="g-b" dir="ltr" value="' + esc(g.code || '') + '"></div></div>' +
            (g.id ? '' : '<div class="fg"><div><label>موجودیِ اول</label><input class="in" id="g-q" inputmode="numeric"></div><div><label>تاریخِ انقضا</label>' + H.jIn('g-e', '') + '</div></div>'),
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                var n = val(d, 'g-n'); if (!n) { toast('نامِ دوا را بنویسید.', true); return false; }
                var ex = g.id ? g.expiry : H.rdJ(d, 'g-e'); if (ex === undefined) return false;
                var x = DB.put('drugs', Object.assign({}, g, { name: n, form: val(d, 'g-f'), strength: val(d, 'g-s'), price: E.num(val(d, 'g-p')), cost: E.num(val(d, 'g-c')), min: E.num(val(d, 'g-m')), code: val(d, 'g-b'), expiry: ex || g.expiry || '', active: true }));
                var q = !g.id && E.num(val(d, 'g-q')); if (q > 0) DB.put('drugin', { drugId: x.id, qty: q, cost: x.cost, expiry: ex || '', date: E.today(), kind: 'in', note: 'موجودیِ اول' });
                d.close(); toast('ذخیره شد.');
            } }, { label: 'انصراف' }] });
    }
    function drugSel(id, sel) { var st = D.stocks(); return '<select class="in" id="' + id + '">' + D.drugs().map(function (g) { return '<option value="' + g.id + '"' + (g.id === sel ? ' selected' : '') + '>' + esc(g.name + (g.strength ? ' ' + g.strength : '') + ' — موجودی ' + (st[g.id] || 0)) + '</option>'; }).join('') + '</select>'; }
    function purchaseForm(o) {
        if (H.ro()) return; o = o || {};
        if (!D.drugs().length) { toast('اول دوا را در فهرست ثبت کنید.', true); drugForm(); return; }
        var d = dlg({ title: 'خرید / واردِ دوا', body: '<label class="fl">دوا</label>' + drugSel('pi-g', o.drugId) + '<div class="fg" style="margin-top:8px"><div><label>تعداد *</label><input class="in" id="pi-q" inputmode="numeric"></div><div><label>قیمتِ خریدِ هر دانه</label><input class="in" id="pi-c" inputmode="decimal"></div>' +
            '<div><label>تاریخِ انقضا</label>' + H.jIn('pi-e', '') + '</div><div><label>تاریخِ خرید</label>' + H.jIn('pi-d', E.today()) + '</div><div class="full"><label>شرکت / فروشنده</label><input class="in" id="pi-s"></div></div><label class="chk"><input type="checkbox" id="pi-x"> پولِ خرید در مصارف ثبت شود</label>',
            buttons: [{ label: 'ثبت', cls: 'pri', fn: function () {
                var q = E.num(val(d, 'pi-q')), ex = H.rdJ(d, 'pi-e'), dt = H.rdJ(d, 'pi-d', true); if (!(q > 0)) { toast('تعداد را بنویسید.', true); return false; } if (ex === undefined || dt === undefined) return false;
                var g = DB.get('drugs', val(d, 'pi-g')), c = E.num(val(d, 'pi-c'));
                DB.put('drugin', { drugId: g.id, qty: q, cost: c, expiry: ex || '', date: dt || E.today(), supplier: val(d, 'pi-s'), kind: 'in' });
                if (c > 0) g.cost = c; if (ex && (!g.expiry || ex < g.expiry || D.stock(g.id) <= q)) g.expiry = ex; DB.put('drugs', g);
                if (d.$('#pi-x').checked && c * q > 0) DB.put('exp', { cat: 'ادویه و لوازم', amount: c * q, date: dt || E.today(), note: 'خریدِ ' + g.name + ' (' + q + ' دانه)' });
                d.close(); toast('ثبت شد.');
            } }, { label: 'انصراف' }],
            onOpen: function (dd) { var f = function () { var g = DB.get('drugs', dd.$('#pi-g').value); dd.$('#pi-c').value = g && g.cost || ''; }; dd.$('#pi-g').onchange = f; f(); } });
    }
    function saleRow() { return '<tr class="sr"><td>' + drugSel('', '').replace('<select class="in" id="">', '<select class="in s-g">') + '</td><td><input class="in s-q" inputmode="numeric" value="1" style="width:70px"></td><td><input class="in s-p" inputmode="decimal" style="width:90px"></td><td class="s-t c">۰</td><td><button type="button" class="ibtn s-x"><i class="fas fa-times"></i></button></td></tr>'; }
    function saleForm(o) {
        if (H.ro()) return; o = o || {};
        if (!D.drugs().length) { toast('اول دوا را در فهرست ثبت کنید.', true); UI.go('pharm'); return; }
        var d = dlg({ title: 'فروشِ دوا', size: 'lg', body: '<div class="fg"><div><label>مریض</label><select class="in" id="sl-p">' + opt(D.patients().map(function (p) { return { v: p.id, l: p.name + ' — ' + p.mrn }; }), o.pid || '', 'مراجعِ آزاد (بدونِ پرونده)') + '</select></div><div><label>نامِ خریدار (مراجعِ آزاد)</label><input class="in" id="sl-n"></div></div>' +
            '<div class="lst" style="margin-top:8px"><table><thead><tr><th>دوا</th><th>تعداد</th><th>قیمت</th><th class="c">مجموع</th><th></th></tr></thead><tbody id="sl-rows">' + saleRow() + '</tbody></table></div><button type="button" class="btn sm" id="sl-add" style="margin-top:6px"><i class="fas fa-plus"></i>قلمِ دیگر</button>' +
            '<div class="fg" style="margin-top:8px"><div><label>تخفیف</label><input class="in" id="sl-dc" inputmode="decimal" value="0"></div><div><label>تاریخ</label>' + H.jIn('sl-d', E.today()) + '</div></div><div class="sumbox"><span>قابلِ پرداخت</span><span id="sl-sum">۰</span></div>' +
            UI.payChk('sl-pay', true) + '<label class="chk"><input type="checkbox" id="sl-pr"> چاپِ رسید</label>',
            buttons: [{ label: 'ثبتِ فروش', cls: 'pri', fn: function () {
                var st = D.stocks(), items = [], bad = '';
                d.$$('.sr').forEach(function (r) { var g = DB.get('drugs', r.querySelector('.s-g').value), q = E.num(r.querySelector('.s-q').value), p = E.num(r.querySelector('.s-p').value); if (!g || !(q > 0)) return; var used = items.filter(function (i) { return i.drugId === g.id; }).reduce(function (s, i) { return s + i.qty; }, 0); if (q + used > (st[g.id] || 0)) bad = g.name; items.push({ drugId: g.id, name: g.name + (g.strength ? ' ' + g.strength : ''), qty: q, price: p, cost: +g.cost || 0 }); });
                if (!items.length) { toast('دوا و تعداد را بنویسید.', true); return false; }
                if (bad) { toast('موجودیِ «' + esc(bad) + '» کافی نیست.', true); return false; }
                var dt = H.rdJ(d, 'sl-d', true); if (dt === undefined) return false;
                var pid = val(d, 'sl-p') || null, paid = d.$('#sl-pay').checked;
                if (!pid && !paid) { toast('فروشِ قرضه فقط برای مریضِ پرونده‌دار ممکن است.', true); return false; }
                var s = DB.put('sales', { no: D.nextCode('sale'), pid: pid, name: pid ? '' : val(d, 'sl-n'), date: dt || E.today(), items: items, discount: E.num(val(d, 'sl-dc')) });
                var r = D.charge({ pid: pid, name: s.name, date: s.date, src: { c: 'sales', id: s.id }, pay: paid, discount: s.discount, items: items.map(function (i) { return { name: 'دوا — ' + i.name, qty: i.qty, price: i.price, kind: 'pharm', depId: depOf('pharm') }; }) });
                s.billId = r.bill.id; s.total = r.bill.total; DB.put('sales', s);
                var pr = d.$('#sl-pr').checked; d.close(); toast('فروش ثبت شد.'); if (pr) printBill(r.bill);
            } }, { label: 'انصراف' }],
            onOpen: function (dd) {
                var up = function () { var t = 0; dd.$$('.sr').forEach(function (r) { var x = E.num(r.querySelector('.s-q').value) * E.num(r.querySelector('.s-p').value); t += x; r.querySelector('.s-t').textContent = money(x); }); dd.$('#sl-sum').textContent = money(Math.max(0, t - E.num(dd.$('#sl-dc').value))) + ' ' + D.settings().currency; };
                var bind = function () { dd.$$('.sr').forEach(function (r) { if (r._b) return; r._b = 1; var sg = r.querySelector('.s-g'), sp = r.querySelector('.s-p'); var fp = function () { var g = DB.get('drugs', sg.value); sp.value = g && g.price || ''; up(); }; sg.onchange = fp; r.querySelector('.s-q').oninput = up; sp.oninput = up; r.querySelector('.s-x').onclick = function () { if (dd.$$('.sr').length > 1) { r.remove(); up(); } }; fp(); }); };
                dd.$('#sl-add').onclick = function () { dd.$('#sl-rows').insertAdjacentHTML('beforeend', saleRow()); bind(); };
                dd.$('#sl-dc').oninput = up; bind();
            } });
    }
    UI.saleForm = saleForm;
    var GQ = { tab: 'stock', q: '' };
    UI.reg('pharm', { title: 'دواخانه', render: function (el) {
        var st = D.stocks(), t = E.today(), lim = E.addDays(t, 60);
        var body = UI.page(el, { title: 'دواخانه', search: { ph: 'جستجوی دوا', value: GQ.q, on: function (v) { GQ.q = v; UI.refresh(); } },
            tools: [{ icon: 'fas fa-ellipsis-vertical', title: 'گزینه‌ها', menu: function () { return [{ icon: 'fa-plus', label: 'دوای جدید', fn: function () { drugForm(); } }, { icon: 'fa-truck-ramp-box', label: 'خرید / واردِ دوا', fn: function () { purchaseForm(); } }, { icon: 'fa-file-csv', label: 'خروجیِ اکسلِ موجودی', fn: function () { H.saveFile('pharmacy-' + t + '.csv', H.csv([['دوا', 'شکل', 'مقدار', 'موجودی', 'قیمتِ فروش', 'قیمتِ خرید', 'انقضا']].concat(D.drugs().map(function (g) { return [g.name, g.form, g.strength, st[g.id] || 0, g.price, g.cost, g.expiry ? E.jdate(g.expiry) : '']; }))), 'text/csv'); } }]; } }],
            fab: GQ.tab === 'stock' ? { label: 'دوای جدید', icon: 'fa-plus', fn: function () { drugForm(); } } : GQ.tab === 'in' ? { label: 'خرید / وارد', icon: 'fa-plus', fn: function () { purchaseForm(); } } : { label: 'فروشِ دوا', icon: 'fa-cart-plus', fn: function () { saleForm(); } } });
        var low = D.drugs().filter(function (g) { return (st[g.id] || 0) <= (+g.min || 0); }), exps = D.drugs().filter(function (g) { return g.expiry && g.expiry <= lim && (st[g.id] || 0) > 0; });
        var h = UI.tiles([['fin', 'fa-file-invoice-dollar', 'بل‌ها', 'fin'], ['pharm', 'fa-pills', 'دواخانه', 'pharm'], ['exp', 'fa-receipt', 'مصارف', 'exp'], ['services', 'fa-tags', 'نرخ‌نامه', 'services']], 'pharm') +
            '<div class="pills">' + UI.pills([['stock', 'موجودی'], ['alert', 'هشدارها (' + fa(low.length + exps.length) + ')'], ['sales', 'فروش‌ها'], ['in', 'خریدها']], GQ.tab, 'f') + '</div>';
        var q = GQ.q.toUpperCase(), m = function (x) { return !q || String(x || '').toUpperCase().indexOf(q) !== -1; };
        if (GQ.tab === 'stock' || GQ.tab === 'alert') {
            var l = (GQ.tab === 'alert' ? low.concat(exps.filter(function (g) { return low.indexOf(g) === -1; })) : D.drugs()).filter(function (g) { return m(g.name) || m(g.code); });
            h += '<div class="cnt">' + fa(l.length) + ' دوا</div>' + (l.length ? '<div class="lst"><table><thead><tr><th>دوا</th><th class="c">موجودی</th><th class="c hm">قیمت</th><th class="c hm">انقضا</th><th></th></tr></thead><tbody>' + l.map(function (g) { var s = st[g.id] || 0, lw = s <= (+g.min || 0), ex = g.expiry && g.expiry <= lim; return '<tr class="rw" data-id="' + g.id + '"><td class="st" style="--sc:' + (lw ? '#dc2626' : ex ? '#d97706' : '#16a34a') + '" dir="auto"><b>' + esc(g.name) + '</b><br><small class="muted">' + esc([g.form, g.strength].filter(Boolean).join(' · ')) + '</small></td><td class="c"><b style="color:' + (lw ? 'var(--bad)' : 'inherit') + '">' + fa(s) + '</b></td><td class="c hm">' + money(g.price || 0) + '</td><td class="c hm">' + (g.expiry ? '<span style="color:' + (g.expiry < t ? 'var(--bad)' : ex ? 'var(--warn)' : 'inherit') + '">' + E.jdate(g.expiry) + '</span>' : '—') + '</td><td class="k">' + UI.kb(g.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-pills', GQ.tab === 'alert' ? 'هشداری نیست.' : 'دوایی ثبت نشده است.') + '</div>');
        } else if (GQ.tab === 'sales') {
            var sl = DB.all('sales').filter(function (s) { return m(patName(s.pid, s.name)) || m(s.no); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0); });
            h += '<div class="cnt">' + fa(sl.length) + ' فروش</div>' + (sl.length ? '<div class="lst"><table><thead><tr><th class="c">شماره</th><th>خریدار</th><th class="hm">اقلام</th><th class="c">تاریخ</th><th class="c">مبلغ</th><th></th></tr></thead><tbody>' + sl.slice(0, 300).map(function (s) { return '<tr class="rw" data-id="' + s.id + '"><td class="c st" style="--sc:#a16207">' + fa(s.no) + '</td><td>' + esc(patName(s.pid, s.name)) + '</td><td class="hm"><small>' + esc((s.items || []).map(function (i) { return i.name + ' × ' + i.qty; }).join('، ')) + '</small></td><td class="c">' + E.jdate(s.date) + '</td><td class="c">' + money(s.total || 0) + '</td><td class="k">' + UI.kb(s.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-cart-shopping', 'فروشی نیست.') + '</div>');
        } else {
            var il = DB.all('drugin').filter(function (x) { var g = DB.get('drugs', x.drugId); return g && (m(g.name) || m(x.supplier)); }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
            h += '<div class="cnt">' + fa(il.length) + ' ثبت</div>' + (il.length ? '<div class="lst"><table><thead><tr><th>دوا</th><th class="c">تعداد</th><th class="c hm">قیمتِ خرید</th><th class="c hm">انقضا</th><th class="c">تاریخ</th><th></th></tr></thead><tbody>' + il.slice(0, 300).map(function (x) { var g = DB.get('drugs', x.drugId) || {}; return '<tr class="rw" data-id="' + x.id + '"><td class="st" style="--sc:' + (x.qty < 0 ? '#dc2626' : '#0369a1') + '" dir="auto"><b>' + esc(g.name || '') + '</b><br><small class="muted">' + esc(x.supplier || x.note || '') + '</small></td><td class="c">' + fa(x.qty) + '</td><td class="c hm">' + money(x.cost || 0) + '</td><td class="c hm">' + (x.expiry ? E.jdate(x.expiry) : '—') + '</td><td class="c">' + E.jdate(x.date) + '</td><td class="k">' + UI.kb(x.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-truck-ramp-box', 'خریدی ثبت نشده است.') + '</div>');
        }
        body.insertAdjacentHTML('beforeend', h);
        UI.bindTiles(body);
        $$('[data-f]', body).forEach(function (b) { b.onclick = function () { GQ.tab = b.getAttribute('data-f'); UI.refresh(); }; });
        if (GQ.tab === 'stock' || GQ.tab === 'alert') UI.bindRows(body, null, function (id) { var g = DB.get('drugs', id); if (!g) return []; return [
            { icon: 'fa-cart-plus', label: 'فروش', fn: function () { saleForm(); } }, { icon: 'fa-truck-ramp-box', label: 'خرید / وارد', fn: function () { purchaseForm({ drugId: id }); } },
            { icon: 'fa-scale-balanced', label: 'اصلاحِ موجودی', fn: function () { if (H.ro()) return; var d = dlg({ title: 'اصلاحِ موجودی — ' + esc(g.name), size: 'sm', body: '<p class="muted">موجودیِ فعلی: ' + fa(D.stock(id)) + '</p><label class="fl">موجودیِ درست</label><input class="in" id="aj-q" inputmode="numeric"><label class="fl">علت</label><input class="in" id="aj-n" placeholder="مثلاً ختمِ تاریخ، شکستن">', buttons: [{ label: 'ثبت', cls: 'pri', fn: function () { var v = val(d, 'aj-q'); if (v === '') return false; var diff = E.num(v) - D.stock(id); if (diff) DB.put('drugin', { drugId: id, qty: diff, date: E.today(), kind: 'adj', note: val(d, 'aj-n') || 'اصلاحِ موجودی' }); d.close(); } }, { label: 'انصراف' }] }); } },
            { icon: 'fa-pen', label: 'ویرایش', fn: function () { drugForm(g); } },
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; var used = DB.all('sales').some(function (s) { return (s.items || []).some(function (i) { return i.drugId === id; }); }); ask(used ? 'این دوا سابقهٔ فروش دارد؛ از فهرست پنهان شود؟' : 'دوای «' + esc(g.name) + '» حذف شود؟', used ? 'پنهان' : 'حذف', true).then(function (ok) { if (!ok) return; if (used) { g.active = false; DB.put('drugs', g); } else { DB.all('drugin').forEach(function (x) { if (x.drugId === id) DB.del('drugin', x.id); }); DB.del('drugs', id); } }); } }]; });
        else if (GQ.tab === 'sales') UI.bindRows(body, null, function (id) { var s = DB.get('sales', id); if (!s) return []; var b = s.billId && DB.get('bills', s.billId); return [
            b ? { icon: 'fa-print', label: 'چاپِ رسید', fn: function () { printBill(b); } } : null,
            '-', { icon: 'fa-trash-can', label: 'حذف (دوا به موجودی برمی‌گردد)', danger: true, fn: function () { if (H.ro()) return; ask('این فروش حذف شود؟ پولِ دریافت‌شدهٔ همین فروش هم حذف می‌شود.', 'حذف', true).then(function (ok) { if (!ok) return; if (s.billId) { DB.all('pays').forEach(function (p) { if (p.billId === s.billId) DB.del('pays', p.id); }); DB.del('bills', s.billId); } DB.del('sales', id); }); } }]; });
        else UI.bindRows(body, null, function (id) { return [{ icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('این ثبت حذف شود؟ موجودی به همان اندازه تغییر می‌کند.', 'حذف', true).then(function (ok) { if (ok) DB.del('drugin', id); }); } }]; });
    } });

    // ═════════════ امور مالی: بل‌ها، دریافت‌ها، باقی‌داران ═════════════
    var BK = { consult: 'معاینه', lab: 'لابراتوار', rad: 'رادیولوژی', pharm: 'دواخانه', bed: 'بستر', surgery: 'عملیات', proc: 'خدمات', other: 'دیگر' };
    UI.BK = BK;
    function printBill(b) {
        var p = b.pid && D.pat(b.pid), paid = D.paidOf(b.id);
        H.printHTML('بل — شمارهٔ ' + fa(b.no), '<table><tr><th>مریض / خریدار</th><td>' + esc(p ? p.name + ' — پرونده ' + p.mrn : (b.name || 'مراجعِ آزاد')) + '</td><th>تاریخ</th><td>' + E.jdate(b.date) + '</td></tr></table>' +
            '<table><tr><th class="c">#</th><th>شرح</th><th class="c">تعداد</th><th class="c">قیمت</th><th class="c">مجموع</th></tr>' + (b.items || []).map(function (i, k) { return '<tr><td class="c">' + fa(k + 1) + '</td><td>' + esc(i.name) + '</td><td class="c">' + fa(i.qty || 1) + '</td><td class="c">' + money(i.price) + '</td><td class="c">' + money((+i.qty || 1) * (+i.price || 0)) + '</td></tr>'; }).join('') +
            (b.discount ? '<tr><td colspan="4">تخفیف</td><td class="c">' + money(b.discount) + '</td></tr>' : '') + '<tr><th colspan="4">مجموع</th><th class="c">' + money(D.billTotal(b)) + ' ' + cur() + '</th></tr><tr><td colspan="4">دریافت‌شده</td><td class="c">' + money(paid) + '</td></tr><tr><td colspan="4">باقی</td><td class="c">' + money(Math.max(0, D.billTotal(b) - paid)) + '</td></tr></table>' +
            (p ? '<p>باقیِ کلِ حسابِ مریض: <b>' + money(D.balance(p.id)) + ' ' + cur() + '</b></p>' : '') + '<p style="margin-top:40px">امضا و مهر: ____________________</p>');
    }
    UI.printBill = printBill;
    function receipt(p) {
        var x = p.pid && D.pat(p.pid);
        H.printHTML('رسیدِ دریافت — شمارهٔ ' + fa(p.no || ''), '<table><tr><th>دریافت از</th><td>' + esc(x ? x.name + ' — پرونده ' + x.mrn : 'مراجعِ آزاد') + '</td></tr><tr><th>تاریخ</th><td>' + E.jdate(p.date) + '</td></tr><tr><th>مبلغ</th><td><b>' + money(p.amount) + ' ' + cur() + '</b></td></tr><tr><th>روش</th><td>' + esc(p.method || 'نقد') + '</td></tr>' + (p.note ? '<tr><th>یادداشت</th><td>' + esc(p.note) + '</td></tr>' : '') + (x ? '<tr><th>باقیِ فعلی</th><td>' + money(D.balance(x.id)) + ' ' + cur() + '</td></tr>' : '') + '</table><p style="margin-top:40px">امضا و مهر: ____________________</p>');
    }
    function waPay(pay) { var p = pay.pid && D.pat(pay.pid); if (!p || !p.phone) { toast('شمارهٔ واتساپِ مریض ثبت نشده است.', true); return; } UI.waCompose({ title: 'رسیدِ دریافت به واتساپ', tpl: D.settings().tplPay, kind: 'pay', rows: [{ to: p.phone, sid: p.id, name: p.name, kind: 'pay', v: D.vars(p, { amount: money(pay.amount), date: E.jdate(pay.date), receipt: fa(pay.no), balance: money(D.balance(p.id)) }) }] }); }
    function payForm(pid) {
        if (H.ro()) return;
        if (!D.patients().length) { toast('اول مریض را ثبت کنید.', true); return; }
        var d = dlg({ title: 'دریافتِ پول از مریض', body: '<label class="fl">مریض</label>' + UI.patPicker('pf-p', pid) + '<div id="pf-b" class="muted" style="margin:8px 0"></div>' +
            '<div class="fg"><div><label>مبلغ *</label><input class="in" id="pf-a" inputmode="decimal"></div><div><label>تاریخ</label>' + H.jIn('pf-d', E.today()) + '</div><div><label>روش</label><select class="in" id="pf-m">' + opt(['نقد', 'بانک', 'حواله', 'موبایل‌منی', 'بیمه'], 'نقد') + '</select></div><div><label>یادداشت</label><input class="in" id="pf-n"></div></div>' +
            '<label class="chk"><input type="checkbox" id="pf-pr"> چاپِ رسید</label><label class="chk"><input type="checkbox" id="pf-wa"> رسید به واتساپِ مریض</label>',
            buttons: [{ label: 'ثبتِ دریافت', cls: 'pri', fn: function () {
                var p = val(d, 'pf-p'), a = E.num(val(d, 'pf-a')), dt = H.rdJ(d, 'pf-d', true);
                if (!p) { toast('مریض را انتخاب کنید.', true); return false; } if (!(a > 0)) { toast('مبلغ را بنویسید.', true); return false; } if (dt === undefined) return false;
                var x = DB.put('pays', { pid: p, amount: a, date: dt || E.today(), method: val(d, 'pf-m'), note: val(d, 'pf-n'), no: D.nextCode('receipt') });
                var pr = d.$('#pf-pr').checked, wa = d.$('#pf-wa').checked; d.close(); toast('دریافت ثبت شد — رسید ' + fa(x.no) + '.');
                if (pr) receipt(x); if (wa) waPay(x);
            } }, { label: 'انصراف' }],
            onOpen: function (dd) { UI.bindPat(dd, 'pf-p', function (id) { var b = D.balance(id); dd.$('#pf-b').innerHTML = 'باقیِ حساب: <b style="color:' + (b > 0 ? 'var(--bad)' : 'var(--ok)') + '">' + money(b) + ' ' + cur() + '</b>'; if (b > 0) dd.$('#pf-a').value = b; }); } });
    }
    UI.payForm = payForm;
    function billForm(pid) {
        if (H.ro()) return;
        var sv = DB.all('services').sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
        var row = function () { return '<tr class="br"><td><input class="in b-n" list="b-sv" placeholder="خدمت"></td><td><input class="in b-q" inputmode="numeric" value="1" style="width:60px"></td><td><input class="in b-p" inputmode="decimal" style="width:100px"></td><td><button type="button" class="ibtn b-x"><i class="fas fa-times"></i></button></td></tr>'; };
        var d = dlg({ title: 'بلِ خدمات', size: 'lg', body: '<label class="fl">مریض</label>' + UI.patPicker('bf-p', pid) + '<datalist id="b-sv">' + sv.map(function (s) { return '<option value="' + esc(s.name) + '">'; }).join('') + '</datalist>' +
            '<div class="lst" style="margin-top:8px"><table><thead><tr><th>خدمت</th><th>تعداد</th><th>قیمت</th><th></th></tr></thead><tbody id="bf-rows">' + row() + '</tbody></table></div><button type="button" class="btn sm" id="bf-add" style="margin-top:6px"><i class="fas fa-plus"></i>قلمِ دیگر</button>' +
            '<div class="fg" style="margin-top:8px"><div><label>تخفیف</label><input class="in" id="bf-dc" inputmode="decimal" value="0"></div><div><label>تاریخ</label>' + H.jIn('bf-d', E.today()) + '</div></div><div class="sumbox"><span>مجموع</span><span id="bf-sum">۰</span></div>' + UI.payChk('bf-pay', true) + '<label class="chk"><input type="checkbox" id="bf-pr"> چاپِ بل</label>',
            buttons: [{ label: 'ثبتِ بل', cls: 'pri', fn: function () {
                var p = val(d, 'bf-p'), dt = H.rdJ(d, 'bf-d', true); if (!p) { toast('مریض را انتخاب کنید.', true); return false; } if (dt === undefined) return false;
                var items = d.$$('.br').map(function (r) { var n = r.querySelector('.b-n').value.trim(), s = sv.filter(function (x) { return x.name === n; })[0]; return { name: n, qty: E.num(r.querySelector('.b-q').value) || 1, price: E.num(r.querySelector('.b-p').value), kind: s ? s.kind || 'proc' : 'proc', depId: s ? s.depId || null : null }; }).filter(function (i) { return i.name && i.price > 0; });
                if (!items.length) { toast('خدمت و قیمت را بنویسید.', true); return false; }
                var r = D.charge({ pid: p, date: dt || E.today(), items: items, discount: E.num(val(d, 'bf-dc')), pay: d.$('#bf-pay').checked });
                var pr = d.$('#bf-pr').checked; d.close(); toast('بل ثبت شد — شمارهٔ ' + fa(r.bill.no) + '.'); if (pr) printBill(r.bill);
            } }, { label: 'انصراف' }],
            onOpen: function (dd) {
                UI.bindPat(dd, 'bf-p');
                var up = function () { var t = 0; dd.$$('.br').forEach(function (r) { t += (E.num(r.querySelector('.b-q').value) || 1) * E.num(r.querySelector('.b-p').value); }); dd.$('#bf-sum').textContent = money(Math.max(0, t - E.num(dd.$('#bf-dc').value))) + ' ' + D.settings().currency; };
                var bind = function () { dd.$$('.br').forEach(function (r) { if (r._b) return; r._b = 1; var n = r.querySelector('.b-n'); n.onchange = function () { var s = sv.filter(function (x) { return x.name === n.value.trim(); })[0]; if (s) r.querySelector('.b-p').value = s.price || ''; up(); }; r.querySelector('.b-q').oninput = up; r.querySelector('.b-p').oninput = up; r.querySelector('.b-x').onclick = function () { if (dd.$$('.br').length > 1) { r.remove(); up(); } }; }); };
                dd.$('#bf-add').onclick = function () { dd.$('#bf-rows').insertAdjacentHTML('beforeend', row()); bind(); }; dd.$('#bf-dc').oninput = up; bind();
            } });
    }
    UI.billForm = billForm;
    function statement(pid) {
        var p = D.pat(pid); if (!p) return;
        var rows = [];
        DB.all('bills').forEach(function (b) { if (b.pid === pid) rows.push({ d: b.date, t: 'بل ' + fa(b.no) + ' — ' + (b.items || []).map(function (i) { return i.name; }).join('، '), a: D.billTotal(b), k: 'b' }); });
        DB.all('pays').forEach(function (x) { if (x.pid === pid) rows.push({ d: x.date, t: 'دریافت — رسید ' + fa(x.no || '') + (x.note ? ' (' + x.note + ')' : ''), a: +x.amount || 0, k: 'p' }); });
        rows.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
        var run = 0;
        H.printHTML('صورت‌حسابِ مریض', '<table><tr><th>مریض</th><td>' + esc(p.name) + ' — پرونده ' + fa(p.mrn || '') + '</td></tr></table><table><tr><th>تاریخ</th><th>شرح</th><th class="c">بدهی</th><th class="c">دریافت</th><th class="c">باقی</th></tr>' + rows.map(function (r) { run += r.k === 'b' ? r.a : -r.a; return '<tr><td>' + E.jdate(r.d) + '</td><td>' + esc(r.t) + '</td><td class="c">' + (r.k === 'b' ? money(r.a) : '') + '</td><td class="c">' + (r.k === 'p' ? money(r.a) : '') + '</td><td class="c">' + money(run) + '</td></tr>'; }).join('') + '</table><p>باقیِ نهایی: <b>' + money(run) + ' ' + cur() + '</b></p>');
    }
    UI.statement = statement;
    var FQ = { tab: 'bills', m: '', q: '' };
    UI.reg('fin', { title: 'امور مالی', render: function (el, arg) {
        if (arg && arg.tab) FQ.tab = arg.tab;
        var mk = FQ.m || E.monthKey(E.today()), r = E.monthRange(mk), bal = D.balances();
        var billed = 0, got = 0, due = 0; DB.all('bills').forEach(function (b) { if (b.date >= r[0] && b.date <= r[1]) billed += D.billTotal(b); }); DB.all('pays').forEach(function (p) { if (p.date >= r[0] && p.date <= r[1]) got += +p.amount || 0; }); Object.keys(bal).forEach(function (k) { if (bal[k] > 0.009) due += bal[k]; });
        var q = FQ.q, mq = function (pid, name, no) { if (!q) return true; var p = pid && D.pat(pid); return [p && p.name, p && p.mrn, name, no].some(function (x) { return x != null && E.en(String(x)).indexOf(E.en(q)) !== -1; }); };
        var body = UI.page(el, { title: 'امور مالی', search: { ph: 'جستجوی مریض، شمارهٔ بل یا رسید', value: FQ.q, on: function (v) { FQ.q = v; UI.refresh(); } },
            tools: [{ icon: 'fas fa-ellipsis-vertical', title: 'گزینه‌ها', menu: function () { return [{ icon: 'fa-file-invoice', label: 'بلِ خدمات', fn: function () { billForm(); } }, { icon: 'fa-money-bill-wave', label: 'دریافتِ پول', fn: function () { payForm(); } }, { icon: 'fa-receipt', label: 'مصرفِ جدید', fn: function () { UI.expForm(); } }]; } }],
            fab: FQ.tab === 'pays' || FQ.tab === 'due' ? { label: 'دریافتِ پول', icon: 'fa-money-bill-wave', fn: function () { payForm(); } } : { label: 'بلِ جدید', icon: 'fa-plus', fn: function () { billForm(); } } });
        var h = UI.tiles([['fin', 'fa-file-invoice-dollar', 'بل‌ها و دریافت‌ها', 'fin'], ['pharm', 'fa-pills', 'دواخانه', 'pharm'], ['exp', 'fa-receipt', 'مصارف و معاشات', 'exp'], ['services', 'fa-tags', 'نرخ‌نامه', 'services']], 'fin') +
            '<div class="kpis"><div class="kpi"><div class="ic b"><i class="fas fa-file-invoice"></i></div><div><b>' + money(billed) + '</b><span>خدماتِ ' + E.monthName(mk) + '</span></div></div><div class="kpi"><div class="ic g"><i class="fas fa-sack-dollar"></i></div><div><b>' + money(got) + '</b><span>دریافتِ ' + E.monthName(mk) + '</span></div></div><div class="kpi"><div class="ic r"><i class="fas fa-hand-holding-dollar"></i></div><div><b>' + money(due) + '</b><span>مجموعِ باقی</span></div></div></div>' +
            '<div class="pills">' + UI.pills([['bills', 'بل‌ها'], ['pays', 'دریافت‌ها'], ['due', 'باقی‌داران']], FQ.tab, 'f') + (FQ.tab !== 'due' ? '<select class="pb" id="f-m">' + monthOpts(mk, 24) + '</select>' : '') + '</div>';
        if (FQ.tab === 'bills') {
            var bl = DB.all('bills').filter(function (b) { return b.date >= r[0] && b.date <= r[1] && mq(b.pid, b.name, b.no); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0); });
            h += '<div class="cnt">' + fa(bl.length) + ' بل</div>' + (bl.length ? '<div class="lst"><table><thead><tr><th class="c">شماره</th><th>مریض</th><th class="hm">شرح</th><th class="c">تاریخ</th><th class="c">مبلغ</th><th class="c hm">وضعیت</th><th></th></tr></thead><tbody>' + bl.slice(0, 400).map(function (b) { var t = D.billTotal(b), pd = D.paidOf(b.id); return '<tr class="rw" data-id="' + b.id + '"><td class="c st" style="--sc:' + (pd >= t - 0.009 ? '#16a34a' : '#dc2626') + '">' + fa(b.no) + '</td><td>' + esc(patName(b.pid, b.name)) + '</td><td class="hm" style="max-width:280px"><small>' + esc((b.items || []).map(function (i) { return i.name; }).join('، ')) + '</small></td><td class="c">' + E.jdate(b.date) + '</td><td class="c">' + money(t) + '</td><td class="c hm">' + (pd >= t - 0.009 ? UI.stPill('g', 'پرداخت‌شده') : pd > 0 ? UI.stPill('o', 'نیمه') : UI.stPill('r', 'قرض')) + '</td><td class="k">' + UI.kb(b.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-file-invoice', 'بلی نیست.') + '</div>');
        } else if (FQ.tab === 'pays') {
            var pl = DB.all('pays').filter(function (p) { return p.date >= r[0] && p.date <= r[1] && mq(p.pid, '', p.no); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0); });
            h += '<div class="cnt">' + fa(pl.length) + ' دریافت</div>' + (pl.length ? '<div class="lst"><table><thead><tr><th class="c">رسید</th><th>از</th><th class="c hm">روش</th><th class="c">تاریخ</th><th class="c">مبلغ</th><th></th></tr></thead><tbody>' + pl.slice(0, 400).map(function (p) { return '<tr class="rw" data-id="' + p.id + '"><td class="c st" style="--sc:#16a34a">' + fa(p.no || '') + '</td><td>' + esc(patName(p.pid)) + (p.note ? '<br><small class="muted">' + esc(p.note) + '</small>' : '') + '</td><td class="c hm">' + esc(p.method || 'نقد') + '</td><td class="c">' + E.jdate(p.date) + '</td><td class="c"><b style="color:var(--ok)">' + money(p.amount) + '</b></td><td class="k">' + UI.kb(p.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-sack-dollar', 'دریافتی نیست.') + '</div>');
        } else {
            var dl = Object.keys(bal).filter(function (k) { return bal[k] > 0.009 && D.pat(k) && mq(k); }).map(function (k) { return { p: D.pat(k), b: bal[k] }; }).sort(function (a, b) { return b.b - a.b; });
            h += dl.length ? '<div class="bar" style="justify-content:center"><label class="chk" style="margin:0"><input type="checkbox" id="f-all" checked> انتخابِ همه</label><button class="btn wa" id="f-rem"><i class="fab fa-whatsapp"></i>یادآوری به انتخاب‌شده‌ها</button></div><div class="cnt">' + fa(dl.length) + ' باقی‌دار</div><div class="lst"><table><thead><tr><th></th><th>مریض</th><th class="hm">تماس</th><th class="c">باقی</th><th></th></tr></thead><tbody>' + dl.map(function (x) { return '<tr class="rw" data-id="' + x.p.id + '"><td class="st" style="--sc:#dc2626;width:40px"><input type="checkbox" class="f-ck" value="' + x.p.id + '" checked style="width:18px;height:18px;accent-color:var(--org)"></td><td><b>' + esc(x.p.name) + '</b><br><small class="muted">' + fa(x.p.mrn || '') + '</small></td><td class="hm"><span class="ph">' + esc(x.p.phone || '—') + '</span></td><td class="c"><b style="color:var(--bad)">' + money(x.b) + '</b></td><td class="k">' + UI.kb(x.p.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-circle-check', 'هیچ باقی‌ای نیست.') + '</div>';
        }
        body.insertAdjacentHTML('beforeend', h);
        UI.bindTiles(body);
        $$('[data-f]', body).forEach(function (b) { b.onclick = function () { FQ.tab = b.getAttribute('data-f'); UI.refresh(); }; });
        var fm = $('#f-m', body); if (fm) fm.onchange = function () { FQ.m = this.value; UI.refresh(); };
        if (FQ.tab === 'bills') UI.bindRows(body, function (id) { printBill(DB.get('bills', id)); }, function (id) { var b = DB.get('bills', id); if (!b) return []; var due2 = D.billTotal(b) - D.paidOf(id); return [
            { icon: 'fa-print', label: 'چاپِ بل', fn: function () { printBill(b); } },
            b.pid && due2 > 0.009 ? { icon: 'fa-money-bill-wave', label: 'دریافتِ پولِ همین بل', fn: function () { if (H.ro()) return; var x = DB.put('pays', { pid: b.pid, billId: id, amount: due2, date: E.today(), method: 'نقد', no: D.nextCode('receipt') }); toast('دریافت ثبت شد — رسید ' + fa(x.no) + '.'); } } : null,
            b.pid ? { icon: 'fa-id-card', label: 'پروندهٔ مریض', fn: function () { UI.patView(b.pid); } } : null,
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; if (b.src) { toast('این بل از بخشِ «' + ({ visits: 'نوبت‌ها', labs: 'لابراتوار', rads: 'رادیولوژی', sales: 'دواخانه', adm: 'بستر', ops: 'عملیات' }[b.src.c] || '') + '» ساخته شده؛ از همان‌جا حذف کنید.', true); return; } ask('بلِ شمارهٔ ' + fa(b.no) + ' حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('bills', id); }); } }]; });
        else if (FQ.tab === 'pays') UI.bindRows(body, function (id) { receipt(DB.get('pays', id)); }, function (id) { var p = DB.get('pays', id); if (!p) return []; return [{ icon: 'fa-print', label: 'چاپِ رسید', fn: function () { receipt(p); } }, p.pid ? { icon: 'fa-whatsapp', fab: true, label: 'رسید به واتساپ', fn: function () { waPay(p); } } : null, '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('رسیدِ ' + fa(p.no || '') + ' حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('pays', id); }); } }]; });
        else {
            var all = $('#f-all', body); if (all) all.onchange = function () { $$('.f-ck', body).forEach(function (c) { c.checked = all.checked; }); };
            var rem = $('#f-rem', body); if (rem) rem.onclick = function () { remind($$('.f-ck', body).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }), bal); };
            UI.bindRows(body, function (id) { UI.patView(id); }, function (id) { return [{ icon: 'fa-money-bill-wave', label: 'دریافتِ پول', fn: function () { payForm(id); } }, { icon: 'fa-file-invoice', label: 'صورت‌حساب', fn: function () { statement(id); } }, { icon: 'fa-whatsapp', fab: true, label: 'یادآوری', fn: function () { remind([id], bal); } }]; });
        }
    } });
    function remind(ids, bal) {
        if (H.ro()) return;
        var rows = ids.map(function (id) { var p = D.pat(id); if (!p || !p.phone) return null; return { to: p.phone, v: D.vars(p, { balance: money(bal[id] || D.balance(id)) }), sid: id, kind: 'due', name: p.name }; }).filter(Boolean);
        if (!rows.length) { toast('برای انتخاب‌شده‌ها شمارهٔ واتساپ ثبت نشده است.', true); return; }
        UI.waCompose({ title: 'یادآوریِ باقی‌مانده', tpl: D.settings().tplDue, rows: rows, kind: 'due', word: 'یادآوری' });
    }

    // ═════════════ مصارف و معاشات ═════════════
    var CATS = ['معاش', 'کرایه', 'برق و آب', 'ادویه و لوازم', 'تجهیزات', 'ترمیمات', 'غذا', 'تیل و جنراتور', 'متفرقه'];
    function expForm(x) {
        if (H.ro()) return; x = x || {};
        var d = dlg({ title: x.id ? 'ویرایشِ مصرف' : 'مصرفِ جدید', size: 'sm', body: '<label class="fl">نوع</label><select class="in" id="x-c">' + opt(CATS, x.cat || 'متفرقه') + '</select><div id="x-sw"><label class="fl">کارمند</label><select class="in" id="x-s">' + opt(D.staff().map(function (s) { return { v: s.id, l: s.name }; }), x.staffId || '', 'انتخاب') + '</select></div>' +
            '<div class="fg"><div><label>مبلغ *</label><input class="in" id="x-a" inputmode="decimal" value="' + esc(x.amount || '') + '"></div><div><label>تاریخ</label>' + H.jIn('x-d', x.date || E.today()) + '</div></div><label class="fl">شرح</label><input class="in" id="x-n" value="' + esc(x.note || '') + '">',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () { var a = E.num(val(d, 'x-a')), dt = H.rdJ(d, 'x-d', true); if (!(a > 0)) { toast('مبلغ را بنویسید.', true); return false; } if (dt === undefined) return false; var c = val(d, 'x-c'); DB.put('exp', Object.assign({}, x, { cat: c, staffId: c === 'معاش' ? val(d, 'x-s') || null : null, amount: a, date: dt || E.today(), note: val(d, 'x-n') })); d.close(); toast('ذخیره شد.'); } }, { label: 'انصراف' }],
            onOpen: function (dd) { var f = function () { dd.$('#x-sw').hidden = dd.$('#x-c').value !== 'معاش'; }; dd.$('#x-c').onchange = f; f(); dd.$('#x-s').onchange = function () { var s = D.person(this.value); if (s && s.salary && !dd.$('#x-a').value) dd.$('#x-a').value = s.salary; }; } });
    }
    UI.expForm = expForm;
    var XQ = { m: '' };
    UI.reg('exp', { title: 'مصارف و معاشات', render: function (el) {
        var mk = XQ.m || E.monthKey(E.today()), r = E.monthRange(mk), l = DB.all('exp').filter(function (x) { return x.date >= r[0] && x.date <= r[1]; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        var tot = l.reduce(function (s, x) { return s + (+x.amount || 0); }, 0), by = {}; l.forEach(function (x) { by[x.cat] = (by[x.cat] || 0) + (+x.amount || 0); });
        var body = UI.page(el, { title: 'مصارف و معاشات', fab: { label: 'مصرفِ جدید', icon: 'fa-plus', fn: function () { expForm(); } } });
        body.insertAdjacentHTML('beforeend', UI.tiles([['fin', 'fa-file-invoice-dollar', 'بل‌ها و دریافت‌ها', 'fin'], ['pharm', 'fa-pills', 'دواخانه', 'pharm'], ['exp', 'fa-receipt', 'مصارف و معاشات', 'exp'], ['services', 'fa-tags', 'نرخ‌نامه', 'services']], 'exp') +
            '<div class="pills"><select class="pb" id="x-m">' + monthOpts(mk, 24) + '</select>' + Object.keys(by).map(function (k) { return '<span class="pb">' + esc(k) + ': ' + money(by[k]) + '</span>'; }).join('') + '</div><div class="cnt">' + fa(l.length) + ' مصرف — ' + money(tot) + ' ' + cur() + '</div>' +
            (l.length ? '<div class="lst"><table><thead><tr><th>نوع</th><th class="hm">شرح</th><th class="c">تاریخ</th><th class="c">مبلغ</th><th></th></tr></thead><tbody>' + l.map(function (x) { return '<tr class="rw" data-id="' + x.id + '"><td class="st" style="--sc:#dc2626"><b>' + esc(x.cat) + '</b>' + (x.staffId ? '<br><small class="muted">' + esc((D.person(x.staffId) || {}).name || '') + '</small>' : '') + '</td><td class="hm">' + esc(x.note || '') + '</td><td class="c">' + E.jdate(x.date) + '</td><td class="c">' + money(x.amount) + '</td><td class="k">' + UI.kb(x.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-receipt', 'در این ماه مصرفی ثبت نشده است.') + '</div>'));
        UI.bindTiles(body);
        $('#x-m', body).onchange = function () { XQ.m = this.value; UI.refresh(); };
        UI.bindRows(body, function (id) { expForm(DB.get('exp', id)); }, function (id) { var x = DB.get('exp', id); return [{ icon: 'fa-pen', label: 'ویرایش', fn: function () { expForm(x); } }, '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('این مصرف حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('exp', id); }); } }]; });
    } });

    // ═════════════ نرخ‌نامهٔ خدمات ═════════════
    function svcForm(s) {
        if (H.ro()) return; s = s || {};
        var d = dlg({ title: s.id ? 'ویرایشِ خدمت' : 'خدمتِ جدید', size: 'sm', body: '<label class="fl">نامِ خدمت *</label><input class="in" id="v-n" value="' + esc(s.name || '') + '" placeholder="مثلاً پانسمان، زرق، نبولایزر"><label class="fl">بخش</label><select class="in" id="v-d">' + UI.depOpts(s.depId || '', 'عمومی') + '</select>' +
            '<label class="fl">نوع</label><select class="in" id="v-k">' + opt(Object.keys(BK).map(function (k) { return { v: k, l: BK[k] }; }), s.kind || 'proc') + '</select><label class="fl">قیمت (' + cur() + ')</label><input class="in" id="v-p" inputmode="decimal" value="' + esc(s.price || '') + '">',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () { var n = val(d, 'v-n'); if (!n) { toast('نامِ خدمت را بنویسید.', true); return false; } DB.put('services', Object.assign({}, s, { name: n, depId: val(d, 'v-d') || null, kind: val(d, 'v-k'), price: E.num(val(d, 'v-p')) })); d.close(); toast('ذخیره شد.'); } }, { label: 'انصراف' }] });
    }
    UI.reg('services', { title: 'نرخ‌نامهٔ خدمات', render: function (el) {
        var l = DB.all('services').sort(function (a, b) { return String(a.depId || '').localeCompare(String(b.depId || '')) || String(a.name).localeCompare(String(b.name)); });
        var body = UI.page(el, { title: 'نرخ‌نامهٔ خدمات', fab: { label: 'خدمتِ جدید', icon: 'fa-plus', fn: function () { svcForm(); } } });
        body.insertAdjacentHTML('beforeend', '<p class="muted" style="margin:0 0 8px;line-height:2">قیمتِ خدماتِ شفاخانه را این‌جا ثبت کنید تا در بلِ خدمات خودکار نوشته شود. قیمتِ معاینه‌های لابراتوار در بخشِ لابراتوار و فیسِ معاینه در بخش‌ها و داکتران ثبت می‌شود.</p><div class="cnt">' + fa(l.length) + ' خدمت</div>' +
            (l.length ? '<div class="lst"><table><thead><tr><th>خدمت</th><th class="hm">بخش</th><th class="c hm">نوع</th><th class="c">قیمت</th><th></th></tr></thead><tbody>' + l.map(function (s) { return '<tr class="rw" data-id="' + s.id + '"><td class="st" style="--sc:#0891b2"><b>' + esc(s.name) + '</b></td><td class="hm">' + esc(s.depId ? D.depName(s.depId) : 'عمومی') + '</td><td class="c hm">' + (BK[s.kind] || '') + '</td><td class="c">' + money(s.price || 0) + '</td><td class="k">' + UI.kb(s.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-tags', 'هنوز خدمتی ثبت نشده است.') + '</div>'));
        UI.bindRows(body, function (id) { svcForm(DB.get('services', id)); }, function (id) { var s = DB.get('services', id); return [{ icon: 'fa-pen', label: 'ویرایش', fn: function () { svcForm(s); } }, '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('خدمتِ «' + esc(s.name) + '» حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('services', id); }); } }]; });
    } });

    // ═════════════ گزارش‌ها ═════════════
    var RQ = { tab: 'day', month: '', day: '' };
    UI.reg('reports', { title: 'گزارش‌ها', render: function (el, arg) {
        if (arg) for (var k in arg) RQ[k] = arg[k];
        var mk = RQ.month || E.monthKey(E.today()), r = E.monthRange(mk), day = RQ.day || E.today();
        var tabs = [['day', 'گزارشِ روزانه'], ['dep', 'درآمدِ بخش‌ها'], ['share', 'سهمِ داکتران'], ['visits', 'مراجعین'], ['labrad', 'لابراتوار و رادیولوژی'], ['pharm', 'دواخانه'], ['beds', 'بستر'], ['fin', 'درآمد و مصرف']];
        var head = [], rows = [], title = '', ctl = '', html = '', money_cols = [];
        var inR = function (d) { return d >= r[0] && d <= r[1]; };
        var items = function (pred) { var out = []; DB.all('bills').forEach(function (b) { if (pred(b.date)) (b.items || []).forEach(function (i) { var t = (+i.qty || 1) * (+i.price || 0); out.push({ b: b, i: i, t: t }); }); }); return out; };
        if (RQ.tab === 'day') {
            title = 'گزارشِ روزِ ' + E.weekday(day) + ' ' + E.jdate(day); ctl = '<input class="pb" id="r-day" value="' + E.jdate(day) + '" style="width:118px" dir="ltr">';
            head = ['شرح', 'تعداد', 'مبلغ']; money_cols = [2];
            var it = items(function (d) { return d === day; }), byK = {}; it.forEach(function (x) { var k = BK[x.i.kind] || 'دیگر'; var y = byK[k] || (byK[k] = [0, 0]); y[0] += +x.i.qty || 1; y[1] += x.t; });
            Object.keys(byK).forEach(function (k) { rows.push(['خدمات — ' + k, byK[k][0], byK[k][1]]); });
            var byM = {}; DB.all('pays').forEach(function (p) { if (p.date === day) { var y = byM[p.method || 'نقد'] || (byM[p.method || 'نقد'] = [0, 0]); y[0]++; y[1] += +p.amount || 0; } });
            Object.keys(byM).forEach(function (k) { rows.push(['دریافت — ' + k, byM[k][0], byM[k][1]]); });
            var ex = DB.all('exp').filter(function (x) { return x.date === day; }); if (ex.length) rows.push(['مصارف', ex.length, ex.reduce(function (s, x) { return s + (+x.amount || 0); }, 0)]);
            var vv = DB.all('visits').filter(function (v) { return v.date === day && v.status !== 'cancel'; }); rows.push(['مراجعین (نوبت)', vv.length, 0]);
        } else if (RQ.tab === 'dep') {
            title = 'درآمدِ بخش‌ها — ' + E.monthName(mk); head = ['بخش', 'تعدادِ خدمات', 'مبلغِ خدمات']; money_cols = [2];
            var byD = {}; items(inR).forEach(function (x) { var k = x.i.depId || ''; var y = byD[k] || (byD[k] = [0, 0]); y[0] += +x.i.qty || 1; y[1] += x.t; });
            rows = Object.keys(byD).map(function (k) { return [k ? D.depName(k) : 'عمومی', byD[k][0], byD[k][1]]; }).sort(function (a, b) { return b[2] - a[2]; });
        } else if (RQ.tab === 'share') {
            title = 'سهمِ داکتران — ' + E.monthName(mk); head = ['داکتر', 'خدمات', 'مبلغِ خدمات', 'سهم ٪', 'سهمِ داکتر']; money_cols = [2, 4];
            var byS = {}; items(inR).forEach(function (x) { if (!x.i.docId || x.i.kind === 'pharm') return; var y = byS[x.i.docId] || (byS[x.i.docId] = [0, 0]); y[0] += +x.i.qty || 1; y[1] += x.t; });
            rows = Object.keys(byS).map(function (k) { var s = D.person(k) || {}, sh = +s.share || 0; return [s.name || '—', byS[k][0], byS[k][1], sh, Math.round(byS[k][1] * sh) / 100]; }).sort(function (a, b) { return b[2] - a[2]; });
        } else if (RQ.tab === 'visits') {
            title = 'مراجعین — ' + E.monthName(mk); head = ['بخش', 'داکتر', 'مراجعه', 'معاینه‌شده', 'لغوشده'];
            var byV = {}; DB.all('visits').forEach(function (v) { if (!inR(v.date)) return; var k = (v.depId || '') + '|' + (v.docId || ''); var y = byV[k] || (byV[k] = [0, 0, 0]); if (v.status === 'cancel') y[2]++; else { y[0]++; if (v.status === 'done') y[1]++; } });
            rows = Object.keys(byV).map(function (k) { var p = k.split('|'); return [D.depName(p[0]), p[1] ? D.docName(p[1]) : '—', byV[k][0], byV[k][1], byV[k][2]]; }).sort(function (a, b) { return b[2] - a[2]; });
        } else if (RQ.tab === 'labrad') {
            title = 'لابراتوار و رادیولوژی — ' + E.monthName(mk); head = ['معاینه', 'تعداد', 'مبلغ']; money_cols = [2];
            var byT = {}; DB.all('labs').forEach(function (x) { if (!inR(x.date)) return; (x.items || []).forEach(function (i) { var y = byT['لابراتوار — ' + i.name] || (byT['لابراتوار — ' + i.name] = [0, 0]); y[0]++; y[1] += +i.price || 0; }); });
            DB.all('rads').forEach(function (x) { if (!inR(x.date)) return; var k = (window.RADT[x.type] || x.type); var y = byT[k] || (byT[k] = [0, 0]); y[0]++; y[1] += +x.price || 0; });
            rows = Object.keys(byT).map(function (k) { return [k, byT[k][0], byT[k][1]]; }).sort(function (a, b) { return b[1] - a[1]; });
        } else if (RQ.tab === 'pharm') {
            title = 'فروشِ دواخانه — ' + E.monthName(mk); head = ['دوا', 'تعداد', 'فروش', 'قیمتِ خرید', 'مفادِ تخمینی']; money_cols = [2, 3, 4];
            var byG = {}; DB.all('sales').forEach(function (s) { if (!inR(s.date)) return; (s.items || []).forEach(function (i) { var y = byG[i.name] || (byG[i.name] = [0, 0, 0]); y[0] += +i.qty || 0; y[1] += (+i.qty || 0) * (+i.price || 0); y[2] += (+i.qty || 0) * (+i.cost || 0); }); });
            rows = Object.keys(byG).map(function (k) { return [k, byG[k][0], byG[k][1], byG[k][2], byG[k][1] - byG[k][2]]; }).sort(function (a, b) { return b[2] - a[2]; });
        } else if (RQ.tab === 'beds') {
            title = 'وضعیتِ بسترها (اکنون)'; head = ['وارد', 'بستر', 'اشغال', 'خالی', 'اشغال ٪'];
            rows = D.wards().map(function (w) { var u = D.admitted().filter(function (a) { return a.wardId === w.id; }).length; return [w.name, +w.beds || 0, u, Math.max(0, (+w.beds || 0) - u), w.beds ? Math.round(u * 100 / w.beds) : 0]; });
        } else {
            title = 'درآمد و مصرفِ ۱۲ ماهِ اخیر'; head = ['ماه', 'دریافت‌ها', 'مصارف', 'خالص']; money_cols = [1, 2, 3];
            var cm = E.monthKey(E.today());
            for (var i = 11; i >= 0; i--) { var m = E.monthShift(cm, -i), rr = E.monthRange(m), a = 0, b = 0; DB.all('pays').forEach(function (p) { if (p.date >= rr[0] && p.date <= rr[1]) a += +p.amount || 0; }); DB.all('exp').forEach(function (x) { if (x.date >= rr[0] && x.date <= rr[1]) b += +x.amount || 0; }); rows.push([E.monthName(m), a, b, a - b]); }
            var mxv = Math.max.apply(null, rows.map(function (q) { return Math.max(q[1], q[2]); }).concat([1]));
            html = '<div style="display:flex;align-items:flex-end;gap:8px;height:170px;margin-bottom:14px">' + rows.map(function (q) { return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:3px" title="' + esc(q[0]) + '"><div style="display:flex;gap:2px;align-items:flex-end;height:100%;width:100%;justify-content:center"><div style="width:40%;max-width:16px;background:var(--ok);border-radius:4px 4px 0 0;height:' + Math.max(2, q[1] * 100 / mxv) + '%"></div><div style="width:40%;max-width:16px;background:var(--bad);border-radius:4px 4px 0 0;height:' + Math.max(2, q[2] * 100 / mxv) + '%"></div></div><small class="muted" style="font-size:10px;white-space:nowrap">' + esc(q[0].split(' ')[0]) + '</small></div>'; }).join('') + '</div><div class="bar"><span class="pill g">دریافت‌ها</span><span class="pill r">مصارف</span></div>';
        }
        if (['dep', 'share', 'visits', 'labrad', 'pharm'].indexOf(RQ.tab) !== -1) ctl = '<select class="pb" id="r-m">' + monthOpts(mk, 24) + '</select>';
        if (rows.length && ['dep', 'share', 'labrad', 'pharm', 'day'].indexOf(RQ.tab) !== -1) { var tr = ['مجموع']; for (var c = 1; c < head.length; c++) tr.push(head[c].indexOf('٪') !== -1 ? '' : rows.reduce(function (s, q) { return s + (+q[c] || 0); }, 0)); if (RQ.tab !== 'day') rows.push(tr); }
        var cell = function (v, i) { return typeof v === 'number' ? (money_cols.indexOf(i) !== -1 ? money(v) : fa(v)) : esc(v); };
        var table = rows.length ? '<div class="lst"><table><thead><tr>' + head.map(function (h, i) { return '<th' + (i ? ' class="c"' : '') + '>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (q) { return '<tr' + (q[0] === 'مجموع' ? ' style="font-weight:800"' : '') + '>' + q.map(function (v, i) { return '<td' + (i ? ' class="c"' : '') + '>' + cell(v, i) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' : H.empty('fa-chart-column', 'اطلاعاتی برای نمایش نیست.');
        var body = UI.page(el, { title: 'گزارشات', tools: [{ icon: 'fas fa-file-csv', title: 'خروجیِ اکسل', fn: function () { H.saveFile('report-' + RQ.tab + '-' + E.today() + '.csv', H.csv([head].concat(rows)), 'text/csv'); } }, { icon: 'fas fa-print', title: 'چاپ', fn: function () { H.printHTML(title, '<table><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>' + rows.map(function (q) { return '<tr>' + q.map(function (v, i) { return '<td' + (i ? ' class="c"' : '') + '>' + cell(v, i) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'); } }] });
        body.insertAdjacentHTML('beforeend', '<div class="pills">' + UI.pills(tabs, RQ.tab, 't') + '</div>' + (ctl ? '<div class="pills">' + ctl + '</div>' : '') + '<div class="card"><h3>' + esc(title) + '</h3>' + html + table + '</div>');
        $$('[data-t]', body).forEach(function (b) { b.onclick = function () { RQ.tab = b.getAttribute('data-t'); UI.refresh(); }; });
        var m2 = $('#r-m', body); if (m2) m2.onchange = function () { RQ.month = this.value; UI.refresh(); };
        var dy = $('#r-day', body); if (dy) dy.onchange = function () { var v = E.parseJ(this.value); if (!v) { toast('تاریخ را به شکلِ ۱۴۰۵/۰۱/۱۵ بنویسید.', true); return; } RQ.day = v; UI.refresh(); };
    } });

    // ═════════════ پیام‌های واتساپ ═════════════
    var WQ = { st: 'pending', q: '' };
    var WK = { visit: 'نوبت', lab: 'لابراتوار', rad: 'رادیولوژی', rx: 'نسخه', pay: 'رسید', due: 'یادآوری', adm: 'بستر', op: 'عملیات', staff: 'کارمند', msg: 'پیام', other: 'پیام' };
    UI.reg('wa', { title: 'پیام‌های واتساپ', render: function (el) {
        var auto = WA.auto(), all = DB.all('walog');
        var l = all.filter(function (m) { return (WQ.st === 'all' || (WQ.st === 'pending' ? (m.status === 'pending' || m.status === 'failed') : m.status === WQ.st)) && (!WQ.q || (m.text + ' ' + m.to).indexOf(WQ.q) !== -1); }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
        var pend = all.filter(function (m) { return m.status === 'pending' || m.status === 'failed'; });
        var manual = function (m) { WA.open(m.to, m.text); m.status = 'sent'; m.sentAt = Date.now(); m.error = null; DB.put('walog', m); };
        var sendOne = function (m) { if (auto) { m.status = 'pending'; DB.put('walog', m, true); WA.sendPending([m.id]).then(function (r) { toast(r.sent ? 'فرستاده شد.' : 'ارسال ناموفق بود.', !r.sent); UI.refresh(); }); } else manual(m); };
        var body = UI.page(el, { title: 'پیام‌های واتساپ', search: { ph: 'جستجوی پیام‌ها (متن یا شماره)', value: WQ.q, on: function (v) { WQ.q = v; UI.refresh(); } },
            tools: [{ icon: 'fas fa-ellipsis-vertical', title: 'گزینه‌ها', menu: function () { return [
                { icon: 'fa-gear', label: 'تنظیمِ واتساپ', fn: function () { UI.go('settings', { tab: 'wa' }); } },
                pend.length ? { icon: 'fa-ban', label: 'رد کردنِ همهٔ ارسال‌نشده‌ها', fn: function () { ask('همهٔ ' + fa(pend.length) + ' پیامِ ارسال‌نشده رد شوند؟', 'رد کردن', true).then(function (ok) { if (ok) DB.putMany('walog', pend.map(function (m) { m.status = 'skipped'; return m; })); }); } } : null]; } }],
            fab: pend.length ? { label: auto ? 'ارسالِ همه (' + fa(pend.length) + ')' : 'ارسالِ بعدی', icon: 'fa-paper-plane', fn: function () {
                if (auto) { WA.sendPending().then(function (r) { toast(fa(r.sent) + ' فرستاده شد' + (r.failed ? '، ' + fa(r.failed) + ' ناموفق' : '') + '.', !!r.failed); UI.refresh(); }); }
                else { var m = pend.sort(function (a, b) { return (a.at || 0) - (b.at || 0); })[0]; if (m) manual(m); }
            } } : null });
        body.insertAdjacentHTML('beforeend', '<div class="card" style="display:flex;gap:12px;align-items:center"><span class="qi c5" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center;font-size:18px"><i class="fab fa-whatsapp"></i></span><div style="flex:1"><b>' + (auto ? 'ارسالِ خودکار فعال است' : 'ارسال با برنامهٔ واتساپِ همین دستگاه') + '</b><div class="muted" style="font-size:12.5px;line-height:1.9">' + (auto ? 'پیام‌ها خودبه‌خود از شمارهٔ واتساپِ شفاخانه فرستاده می‌شوند.' : 'هر پیام با زدنِ «ارسال» در واتساپ باز می‌شود؛ فقط دکمهٔ فرستادن را در واتساپ بزنید.') + '</div></div><button class="btn sm" id="w-set">تنظیم</button></div>' +
            '<div class="pills">' + UI.pills([['pending', 'ارسال‌نشده (' + fa(pend.length) + ')'], ['sent', 'فرستاده‌شده'], ['all', 'همه']], WQ.st, 'w') + '</div><div class="cnt">' + fa(l.length) + ' پیام</div>' +
            (l.length ? '<div class="lst"><table><thead><tr><th>گیرنده</th><th>متن</th><th class="c hm">زمان</th><th class="c">وضعیت</th><th></th></tr></thead><tbody>' + l.slice(0, 300).map(function (m) {
                var s = m.sid && D.pat(m.sid), sc = m.status === 'sent' ? '#16a34a' : m.status === 'failed' ? '#dc2626' : m.status === 'skipped' ? '#94a3b8' : '#d97706';
                return '<tr class="rw" data-id="' + m.id + '"><td class="st" style="--sc:' + sc + '"><b>' + esc(s ? s.name : '') + '</b><br><span class="ph muted" style="font-size:12px">' + esc(m.to) + '</span><br><small class="muted">' + (WK[m.kind] || '') + '</small></td><td style="max-width:380px"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + esc(m.text) + '">' + esc(m.text) + '</div>' + (m.error ? '<small style="color:var(--bad)">ارسال ممکن نشد</small>' : '') + '</td>' +
                    '<td class="c hm muted" style="font-size:12px">' + E.fmtTs(m.at) + '</td><td class="c"><span class="pill ' + (m.status === 'sent' ? 'g' : m.status === 'failed' ? 'r' : m.status === 'skipped' ? 'm' : 'o') + '">' + ({ sent: 'فرستاده شد', failed: 'ناموفق', pending: 'در انتظار', skipped: 'رد شد' }[m.status] || m.status) + '</span></td><td class="k">' + UI.kb(m.id) + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-comments', 'پیامی نیست.') + '</div>'));
        $('#w-set', body).onclick = function () { UI.go('settings', { tab: 'wa' }); };
        $$('[data-w]', body).forEach(function (b) { b.onclick = function () { WQ.st = b.getAttribute('data-w'); UI.refresh(); }; });
        UI.bindRows(body, function (id) { var m = DB.get('walog', id); if (m && m.status !== 'sent') sendOne(m); }, function (id) { var m = DB.get('walog', id); if (!m) return []; return [
            { icon: m.status === 'sent' ? 'fa-rotate-right' : 'fa-paper-plane', label: m.status === 'sent' ? 'فرستادنِ دوباره' : 'ارسال', fn: function () { sendOne(m); } },
            { icon: 'fa-copy', label: 'کاپیِ متن', fn: function () { try { navigator.clipboard.writeText(m.text); toast('کاپی شد.'); } catch (e) {} } },
            m.sid && D.pat(m.sid) ? { icon: 'fa-id-card', label: 'پروندهٔ مریض', fn: function () { UI.patView(m.sid); } } : null,
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { DB.del('walog', id); } }]; });
    } });

    // ═════════════ تنظیمات ═════════════
    var STAB = 'school';
    var TPLS = [['tplVisit', 'نوبت'], ['tplLab', 'نتیجهٔ لابراتوار'], ['tplRad', 'گزارشِ رادیولوژی'], ['tplRx', 'نسخهٔ داکتر'], ['tplPay', 'رسیدِ دریافت'], ['tplDue', 'یادآوریِ باقی‌مانده'], ['tplAdmit', 'بستر شدن'], ['tplDischarge', 'رخصت از شفاخانه'], ['tplSurgery', 'وقتِ عملیات'], ['tplMsg', 'پیامِ عمومی به مریض'], ['tplStaff', 'پیام به داکتران و کارمندان']];
    UI.reg('settings', { title: 'تنظیمات', noAuto: true, onChange: function () {}, render: function (el, arg) {
        if (arg && arg.tab) STAB = arg.tab;
        var st = D.settings(), S = Auth.session(), owner = Auth.isOwner();
        var tabs = [['school', 'شفاخانه'], ['wa', 'واتساپ'], ['data', 'پشتیبان و اطلاعات'], ['acc', 'حساب']];
        var h = '<div class="pills">' + UI.pills(tabs, STAB, 't') + '</div><div class="card">';
        if (STAB === 'school') {
            h += '<div class="fg"><div><label>نامِ شفاخانه یا کلینیک</label><input class="in" id="st-name" value="' + esc(st.name) + '"></div><div><label>نامِ رئیس / مسئول</label><input class="in" id="st-owner" value="' + esc(st.owner || '') + '"></div><div><label>شمارهٔ تماس</label><input class="in" id="st-phone" dir="ltr" value="' + esc(st.phone) + '"></div>' +
                '<div class="full"><label>آدرس</label><input class="in" id="st-addr" value="' + esc(st.address) + '"></div><div><label>شمارهٔ جوازِ وزارتِ صحت</label><input class="in" id="st-lic" value="' + esc(st.license || '') + '"></div><div><label>واحدِ پول</label><input class="in" id="st-cur" value="' + esc(st.currency) + '"></div>' +
                '<div class="full"><label>نشان (لوگو)</label><div class="bar" style="margin:0">' + (st.logo ? '<img src="' + esc(st.logo) + '" style="width:54px;height:54px;object-fit:contain;border-radius:8px;border:1px solid var(--line)">' : '') + '<input type="file" accept="image/*" id="st-logo">' + (st.logo ? '<button class="btn sm" id="st-lx">حذف</button>' : '') + '</div></div></div>' +
                '<div class="bar" style="margin-top:14px"><button class="btn pri" id="st-save">ذخیره</button></div>';
        } else if (STAB === 'wa') {
            var ws = WA.status || {}, mode = E.lget('wa_mode') || 'auto';
            h += '<h3><i class="fab fa-whatsapp" style="color:#16a34a"></i>متنِ پیام‌ها</h3><p class="muted" style="margin:0 0 6px;line-height:2">کلمه‌های داخلِ [ ] برای هر مریض خودکار نوشته می‌شود؛ مثلاً [نام مریض]، [نام داکتر]، [بخش]، [تاریخ]، [شمارهٔ نوبت]، [نام شفاخانه]، [مبلغ]. پیش از هر ارسال هم متن را می‌توانید ویرایش کنید.</p>' +
                TPLS.map(function (x) { return '<label class="fl">' + x[1] + '</label><textarea class="in st-tpl" data-k="' + x[0] + '" rows="4">' + esc(UI.waLab.toLab(st[x[0]])) + '</textarea>'; }).join('') +
                '<div class="bar" style="margin-top:10px"><button class="btn pri" id="st-save">ذخیرهٔ پیام‌ها</button><button class="btn" id="st-def">بازگشت به متن‌های پیش‌فرض</button></div></div><div class="card">' +
                '<h3><i class="fas fa-paper-plane"></i>روشِ ارسال</h3>' +
                '<label class="chk"><input type="radio" name="wm" value="manual"' + (mode === 'manual' || !ws.enabled ? ' checked' : '') + '> با برنامهٔ واتساپِ همین دستگاه (برای هر پیام، واتساپ باز می‌شود و شما «ارسال» را می‌زنید)</label>' +
                '<label class="chk"><input type="radio" name="wm" value="auto"' + (mode !== 'manual' && ws.enabled ? ' checked' : '') + (S ? '' : ' disabled') + '> خودکار از شمارهٔ رسمیِ واتساپِ شفاخانه (WhatsApp Business)</label>' +
                (!S ? '<p class="muted">ارسالِ خودکار پس از ساختِ حساب فعال می‌شود.</p>' : !owner ? '<p class="muted">تنظیمِ ارسالِ خودکار فقط از حسابِ مالکِ شفاخانه ممکن است.</p>' :
                '<div id="wa-cfg"' + (mode !== 'manual' && ws.enabled ? '' : ' hidden') + '><p class="muted" style="line-height:2">برای ارسالِ خودکار، شمارهٔ واتساپِ بیزنسِ شفاخانه را در «WhatsApp Manager» متا ثبت کنید و این دو مورد را از همان‌جا بنویسید. این معلومات فقط روی سرورِ امن نگهداری می‌شود.' + (ws.has_token ? ' <span class="pill g">ثبت شده است</span>' : '') + '</p>' +
                '<div class="fg"><div><label>شناسهٔ شماره (Phone number ID)</label><input class="in" id="wa-pid" dir="ltr" value="' + esc(ws.phone_number_id || '') + '"></div><div><label>رمزِ دسترسی' + (ws.has_token ? ' (خالی = همان قبلی)' : '') + '</label><input class="in" id="wa-tok" type="password" dir="ltr" autocomplete="off"></div>' +
                '<div><label>نامِ قالبِ پیام (اختیاری)</label><input class="in" id="wa-tpl" dir="ltr" value="' + esc(ws.template || '') + '" placeholder="hospital_notice"></div><div><label>زبانِ قالب</label><input class="in" id="wa-lang" dir="ltr" value="' + esc(ws.lang || 'fa') + '"></div></div></div>' +
                '<div class="bar"><button class="btn pri" id="wa-save">ذخیرهٔ روشِ ارسال</button><button class="btn" id="wa-test"' + (ws.enabled ? '' : ' hidden') + '>آزمایشِ اتصال</button><span class="muted" id="wa-msg"></span></div>');
        } else if (STAB === 'data') {
            h += '<h3><i class="fas fa-download"></i>پشتیبان</h3><p class="muted" style="line-height:2;margin:0 0 8px">همهٔ اطلاعاتِ شفاخانه در یک فایل. با «واردکردن» دوباره برمی‌گردد (اطلاعاتِ فعلی پاک نمی‌شود).' + (S ? ' اطلاعات روی سرور هم همگام است.' : '') + '</p>' +
                '<div class="bar"><button class="btn pri" id="dt-exp"><i class="fas fa-download"></i>دانلودِ پشتیبان</button><label class="btn"><i class="fas fa-upload"></i>واردکردنِ پشتیبان<input type="file" accept=".json,application/json" id="dt-imp" hidden></label></div>' +
                '<h3 style="margin-top:16px"><i class="fas fa-clock-rotate-left"></i>پشتیبان‌های خودکارِ همین دستگاه</h3><div id="dt-bak" class="list"><span class="muted">…</span></div><div id="dt-guest"></div>';
        } else {
            var L = (S && S.license) || {};
            h += S ? '<div class="list"><div class="li"><span class="muted" style="width:140px">ایمیل</span><div class="sp ph">' + esc(S.email) + '</div></div><div class="li"><span class="muted" style="width:140px">نقش</span><div class="sp">' + (S.role === 'owner' ? 'مالک' : 'کارمند') + '</div></div>' +
                '<div class="li"><span class="muted" style="width:140px">کدِ فعال‌سازی</span><div class="sp">' + (L.active === false ? '<span class="pill r">غیرفعال</span>' : L.expired ? '<span class="pill r">ختم شده</span>' : '<span class="pill g">فعال</span>') + (L.expires_at ? ' تا ' + E.jdate(L.expires_at) : '') + (L.max_devices ? ' · ' + fa(L.max_devices) + ' دستگاه' : '') + '</div></div>' +
                '<div class="li"><span class="muted" style="width:140px">آخرین همگام‌سازی</span><div class="sp">' + (E.Sync.last ? E.fmtTs(E.Sync.last) : '—') + '</div></div></div>' +
                '<div class="bar" style="margin-top:12px"><button class="btn" id="ac-renew">کدِ فعال‌سازیِ تازه</button><button class="btn" id="ac-sync"><i class="fas fa-rotate"></i>همگام‌سازیِ کامل</button></div>'
                : '<p>حالتِ مهمان: ' + fa(Auth.guestDaysLeft()) + ' روز باقی‌مانده. اطلاعات فقط روی همین دستگاه است.</p><button class="btn pri" id="ac-reg">ساختِ حساب با کدِ فعال‌سازی</button>';
        }
        h += '</div>';
        UI.page(el, { title: 'تنظیمات' }).insertAdjacentHTML('beforeend', h);
        $$('[data-t]', el).forEach(function (b) { b.onclick = function () { STAB = b.getAttribute('data-t'); UI.refresh(); }; });
        var save = $('#st-save', el);
        if (save) save.onclick = function () {
            if (H.ro() || H.ownerOnly()) return;
            var o = {};
            if (STAB === 'school') o = { name: $('#st-name', el).value.trim(), phone: $('#st-phone', el).value.trim(), owner: $('#st-owner', el).value.trim(), address: $('#st-addr', el).value.trim(), license: $('#st-lic', el).value.trim(), currency: $('#st-cur', el).value.trim() };
            else if (STAB === 'wa') $$('.st-tpl', el).forEach(function (t) { o[t.getAttribute('data-k')] = UI.waLab.labToKeys(t.value.trim()) || D.DEF[t.getAttribute('data-k')]; });
            D.saveSettings(o); toast('ذخیره شد.');
        };
        var df = $('#st-def', el); if (df) df.onclick = function () { if (H.ro() || H.ownerOnly()) return; ask('متنِ همهٔ پیام‌ها به متنِ رسمیِ پیش‌فرض برگردد؟', 'بلی').then(function (ok) { if (!ok) return; var o = {}; TPLS.forEach(function (x) { o[x[0]] = D.DEF[x[0]]; }); D.saveSettings(o); UI.refresh(); }); };
        var lg = $('#st-logo', el); if (lg) lg.onchange = function () { if (H.ro() || H.ownerOnly()) return; var f = this.files[0]; if (f) UI.resizeImg(f, 256).then(function (u) { D.saveSettings({ logo: u }); UI.refresh(); }); };
        var lx = $('#st-lx', el); if (lx) lx.onclick = function () { if (H.ro()) return; D.saveSettings({ logo: '' }); UI.refresh(); };
        if (STAB === 'wa') {
            $$('input[name=wm]', el).forEach(function (r) { r.onchange = function () { var c = $('#wa-cfg', el); if (c) c.hidden = r.value !== 'auto'; }; });
            var ws2 = $('#wa-save', el);
            if (ws2) ws2.onclick = function () {
                var m = ($$('input[name=wm]', el).filter(function (r) { return r.checked; })[0] || {}).value || 'manual';
                E.lset('wa_mode', m);
                if (m === 'manual' && !(WA.status && WA.status.enabled)) { toast('ذخیره شد.'); UI.refresh(); return; }
                var p = { enabled: m === 'auto', phone_number_id: $('#wa-pid', el).value.trim(), template: $('#wa-tpl', el).value.trim(), lang: $('#wa-lang', el).value.trim() || 'fa' };
                var tok = $('#wa-tok', el).value.trim(); if (tok) p.token = tok;
                if (m === 'auto' && (!p.phone_number_id || (!tok && !(WA.status && WA.status.has_token)))) { $('#wa-msg', el).textContent = 'شناسهٔ شماره و رمزِ دسترسی لازم است.'; return; }
                $('#wa-msg', el).textContent = 'در حالِ ذخیره…';
                E.rpc('apex_wa_config_set', { p_ws: S.workspaceId, p: p }).then(function (j) { if (!j || !j.ok) throw new Error(j && j.error === 'owner_only' ? 'فقط مالکِ شفاخانه' : 'ذخیره نشد'); return WA.refresh(); }).then(function () { toast('ذخیره شد.'); UI.refresh(); }, function (e) { $('#wa-msg', el).textContent = e.message; });
            };
            var wt = $('#wa-test', el);
            if (wt) wt.onclick = function () { $('#wa-msg', el).textContent = 'در حالِ آزمایش…'; E.fn('apex-wa', { workspace_id: S.workspaceId, test: true }).then(function (j) { $('#wa-msg', el).textContent = j && j.ok ? 'اتصال درست است.' : 'تنظیم کامل نیست.'; }, function (e) { $('#wa-msg', el).textContent = e.status === 409 ? 'ارسالِ خودکار هنوز کامل تنظیم نشده است.' : 'آزمایش ناموفق بود.'; }); };
        }
        if (STAB === 'data') {
            $('#dt-exp', el).onclick = function () { H.saveFile('APEX-hospital-' + E.today() + '.json', JSON.stringify(DB.exportObj(), null, 1), 'application/json'); };
            $('#dt-imp', el).onchange = function () {
                if (H.ro()) return; var f = this.files[0]; if (!f) return; var fr = new FileReader();
                fr.onload = function () { try { var o = JSON.parse(fr.result); ask('اطلاعاتِ فایل (' + fa(Object.keys(o.data || {}).reduce(function (s, k) { return s + (o.data[k] || []).length; }, 0)) + ' مورد) وارد شود؟ اطلاعاتِ فعلی پاک نمی‌شود.', 'واردکردن').then(function (ok) { if (ok) { var n = DB.importObj(o); toast(fa(n) + ' مورد وارد شد.'); } }); } catch (e) { toast('این فایل پشتیبانِ اپیکس هاسپیتل نیست.', true); } };
                fr.readAsText(f);
            };
            E.backups().then(function (l) {
                var b = $('#dt-bak', el); if (!b) return;
                b.innerHTML = l.length ? l.map(function (x) { return '<div class="li"><i class="fas fa-file-zipper muted"></i><div class="sp"><b>' + E.weekday(x.day) + ' ' + E.jdate(x.day) + '</b><small>' + fa(Math.round(x.json.length / 1024)) + ' کیلوبایت</small></div><button class="btn sm" data-b="' + esc(x.id) + '">دانلود</button></div>'; }).join('') : '<span class="muted">هنوز پشتیبانِ خودکاری ساخته نشده است (روزانه ساخته می‌شود).</span>';
                $$('[data-b]', b).forEach(function (btn) { btn.onclick = function () { var x = l.filter(function (q) { return q.id === btn.getAttribute('data-b'); })[0]; if (x) H.saveFile('APEX-hospital-auto-' + x.day + '.json', x.json, 'application/json'); }; });
            });
            if (S && S.workspaceId) DB.scopeCount('guest').then(function (n) {
                var g = $('#dt-guest', el); if (!g || !n) return;
                g.innerHTML = '<h3 style="margin-top:16px"><i class="fas fa-user-clock"></i>اطلاعاتِ دورهٔ مهمانی</h3><p class="muted">روی این دستگاه ' + fa(n) + ' موردِ ثبت‌شده در حالتِ مهمان هست.</p><button class="btn" id="dt-g">انتقال به حسابِ شفاخانه</button>';
                $('#dt-g', g).onclick = function () { if (H.ro()) return; ask('اطلاعاتِ دورهٔ مهمانی به همین شفاخانه اضافه شود؟ (مواردِ موجود تغییر نمی‌کنند)', 'انتقال').then(function (ok) { if (ok) DB.copyFrom('guest').then(function (k) { toast(fa(k) + ' مورد منتقل شد.'); }); }); };
            });
        }
        if (STAB === 'acc') {
            var rn = $('#ac-renew', el); if (rn) rn.onclick = function () { UI.renew && UI.renew(); };
            var sy = $('#ac-sync', el); if (sy) sy.onclick = function () { E.lset('cursor:' + S.workspaceId, null); E.Sync.run().then(function () { toast(E.Sync.state === 'ok' ? 'همگام‌سازیِ کامل انجام شد.' : 'همگام‌سازی ممکن نشد.', E.Sync.state !== 'ok'); UI.refresh(); }); };
            var rg = $('#ac-reg', el); if (rg) rg.onclick = function () { if (E.A.openAuth) E.A.openAuth({ tab: 'register', module: 'hospital', guest: true }); };
        }
    } });
})();
