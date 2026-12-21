/* APEX EDUCATION — فیس، امتحانات، تقسیمِ اوقات، مصارف، اعلانات، پیام‌های واتساپ، گزارش‌ها، تنظیمات */
(function () {
    'use strict';
    var E = window.EDU, UI = window.EDUI; if (!E || !UI) return;
    var DB = E.DB, Auth = E.Auth, WA = E.WA, esc = E.esc, fa = E.fa, money = E.money, H = UI.h, D = UI.d, MK = UI.MK;
    var $ = H.$, $$ = H.$$, toast = H.toast, dlg = H.dlg, ask = H.ask, opt = H.opt, val = H.val;
    var classOpts = function (s, e) { return UI.classOpts(s, e); };
    function monthOpts(sel, back, fwd) { var mk = E.monthKey(E.today()), l = []; for (var i = -(back || 12); i <= (fwd == null ? 2 : fwd); i++) l.push(E.monthShift(mk, i)); if (sel && l.indexOf(sel) === -1) l.push(sel); return opt(l.reverse().map(function (m) { return { v: m, l: E.monthName(m) }; }), sel || mk); }
    UI.monthOpts = monthOpts;
    function cur() { return esc(D.settings().currency || ''); }
    function stuPicker(id, sel) { return '<input class="in" id="' + id + '-q" placeholder="جستجوی نام یا کدِ متعلم…" autocomplete="off"><select class="in" id="' + id + '" size="5" style="margin-top:6px;height:auto">' + D.students().map(function (s) { return '<option value="' + s.id + '"' + (s.id === sel ? ' selected' : '') + '>' + esc(s.name + ' — ' + D.clsName(s.classId) + ' — ' + (s.code || '')) + '</option>'; }).join('') + '</select>'; }
    function bindPicker(d, id, onPick) {
        var q = d.$('#' + id + '-q'), s = d.$('#' + id);
        q.oninput = function () { var v = E.en(q.value.trim()).toUpperCase(); [].forEach.call(s.options, function (o) { o.hidden = v && o.textContent.toUpperCase().indexOf(v) === -1; }); var f = [].filter.call(s.options, function (o) { return !o.hidden; })[0]; if (f) { s.value = f.value; onPick && onPick(f.value); } };
        s.onchange = function () { onPick && onPick(s.value); };
        if (s.value && onPick) onPick(s.value);
    }

    // ═════════════ فیس ═════════════
    function receipt(p) {
        var s = DB.get('students', p.sid) || {}, bal = D.balance(p.sid);
        H.printHTML('رسیدِ فیس — شمارهٔ ' + fa(p.no || ''), '<table><tr><th>متعلم</th><td>' + esc(s.name || '') + ' (' + esc(s.code || '') + ')</td></tr><tr><th>صنف</th><td>' + esc(D.clsName(s.classId)) + '</td></tr>' +
            '<tr><th>تاریخ</th><td>' + E.jdate(p.date) + '</td></tr><tr><th>مبلغِ دریافت‌شده</th><td><b>' + money(p.amount) + ' ' + cur() + '</b></td></tr><tr><th>روش</th><td>' + esc(p.method || 'نقد') + '</td></tr>' +
            (p.note ? '<tr><th>یادداشت</th><td>' + esc(p.note) + '</td></tr>' : '') + '<tr><th>باقیِ فعلی</th><td>' + money(bal) + ' ' + cur() + '</td></tr></table><p style="margin-top:40px">امضا و مهر: ____________________</p>');
    }
    function payForm(sid) {
        if (H.ro()) return;
        if (!D.students().length) { toast('اول متعلمین را ثبت کنید.', true); return; }
        var d = dlg({ title: 'دریافتِ فیس', body: '<label class="fl">متعلم</label>' + stuPicker('pf-s', sid) + '<div id="pf-b" class="muted" style="margin:8px 0"></div>' +
            '<div class="fg"><div><label>مبلغ *</label><input class="in" id="pf-a" inputmode="decimal"></div><div><label>تاریخ</label>' + H.jIn('pf-d', E.today()) + '</div>' +
            '<div><label>روش</label><select class="in" id="pf-m">' + opt(['نقد', 'بانک', 'حواله', 'موبایل‌منی'], 'نقد') + '</select></div><div><label>یادداشت</label><input class="in" id="pf-n"></div></div>' +
            '<label class="chk"><input type="checkbox" id="pf-pr"> چاپِ رسید</label><label class="chk"><input type="checkbox" id="pf-wa"> رسید به واتساپِ والدین</label>',
            buttons: [{ label: 'ثبتِ دریافت', cls: 'pri', fn: function () {
                var s = val(d, 'pf-s'), a = E.num(val(d, 'pf-a')), dt = H.rdJ(d, 'pf-d', true);
                if (!s) { toast('متعلم را انتخاب کنید.', true); return false; } if (!(a > 0)) { toast('مبلغ را بنویسید.', true); return false; } if (dt === undefined) return false;
                var p = DB.put('pay', { sid: s, amount: a, date: dt || E.today(), method: val(d, 'pf-m'), note: val(d, 'pf-n'), no: D.nextCode('receipt') });
                d.close(); toast('دریافت ثبت شد — رسید ' + fa(p.no) + '.');
                if (d.$('#pf-pr').checked) receipt(p);
                if (d.$('#pf-wa').checked) { var st = DB.get('students', s); if (st && st.phone) { var text = 'محترم ' + (st.guardian || 'والدِ محترم') + '، مبلغِ ' + money(a) + ' ' + (D.settings().currency || '') + ' بابتِ فیسِ ' + st.name + ' در ' + (D.settings().name || 'مکتب') + ' دریافت شد (رسید ' + fa(p.no) + '). باقیِ فعلی: ' + money(D.balance(s)) + '.'; WA.queue([{ to: st.phone, text: text, params: [text], sid: s, kind: 'fee' }]); } }
            } }, { label: 'انصراف' }],
            onOpen: function (dd) { bindPicker(dd, 'pf-s', function (id) { var b = D.balance(id); dd.$('#pf-b').innerHTML = 'باقیِ فیس: <b style="color:' + (b > 0 ? 'var(--bad)' : 'var(--ok)') + '">' + money(b) + ' ' + cur() + '</b>'; if (b > 0 && !dd.$('#pf-a').value) dd.$('#pf-a').value = b; }); } });
    }
    UI.payForm = payForm;
    function genForm() {
        if (H.ro()) return;
        var d = dlg({ title: 'ثبتِ فیسِ ماهانه', size: 'sm', body: '<label class="fl">ماه</label><select class="in" id="g-m">' + monthOpts() + '</select><label class="fl">صنف</label><select class="in" id="g-c">' + classOpts('', 'همهٔ صنف‌ها') + '</select><div id="g-pv" class="muted" style="margin-top:10px;line-height:1.9"></div>',
            buttons: [{ label: 'ثبت', cls: 'pri', fn: function () {
                var r = plan(val(d, 'g-m'), val(d, 'g-c')); if (!r.list.length) { toast('فیسِ تازه‌ای برای ثبت نیست.', true); return false; }
                DB.putMany('inv', r.list); d.close(); toast('فیسِ ' + E.monthName(val(d, 'g-m')) + ' برای ' + fa(r.list.length) + ' متعلم ثبت شد.');
            } }, { label: 'انصراف' }],
            onOpen: function (dd) { var pv = function () { var r = plan(val(dd, 'g-m'), val(dd, 'g-c')); dd.$('#g-pv').innerHTML = 'برای <b>' + fa(r.list.length) + '</b> متعلم، مجموعاً <b>' + money(r.total) + ' ' + cur() + '</b> ثبت می‌شود.' + (r.skip ? '<br>' + fa(r.skip) + ' نفر قبلاً فیسِ این ماه را دارند (دوباره ثبت نمی‌شود).' : '') + (r.zero ? '<br>' + fa(r.zero) + ' نفر فیسِ ماهانه ندارند.' : ''); }; dd.$('#g-m').onchange = pv; dd.$('#g-c').onchange = pv; pv(); } });
        function plan(m, c) {
            var out = [], total = 0, skip = 0, zero = 0, r = E.monthRange(m);
            D.students().forEach(function (s) {
                if (c && s.classId !== c) return;
                if (DB.get('inv', s.id + '|' + m)) { skip++; return; }
                var f = D.stuFee(s); if (!(f > 0)) { zero++; return; }
                var dsc = Math.min(+s.discount || 0, f);
                out.push({ id: s.id + '|' + m, sid: s.id, period: m, amount: f, discount: dsc, date: r[0] }); total += f - dsc;
            });
            return { list: out, total: total, skip: skip, zero: zero };
        }
    }
    function otherFee() {
        if (H.ro()) return;
        var d = dlg({ title: 'فیسِ دیگر (شمولیت، کتاب، امتحان، ترانسپورت، …)', body: '<div class="fg"><div class="full"><label>عنوان *</label><input class="in" id="o-t" list="o-tl"><datalist id="o-tl"><option>فیسِ شمولیت</option><option>کتاب و قرطاسیه</option><option>فیسِ امتحان</option><option>ترانسپورت</option><option>یونیفورم</option></datalist></div>' +
            '<div><label>مبلغ *</label><input class="in" id="o-a" inputmode="decimal"></div><div><label>تاریخ</label>' + H.jIn('o-d', E.today()) + '</div>' +
            '<div><label>برای</label><select class="in" id="o-w">' + opt([{ v: 's', l: 'یک متعلم' }, { v: 'c', l: 'همهٔ متعلمینِ یک صنف' }, { v: 'all', l: 'همهٔ متعلمین' }], 's') + '</select></div><div id="o-cw" hidden><label>صنف</label><select class="in" id="o-c">' + classOpts('', 'انتخاب') + '</select></div></div><div id="o-sw"><label class="fl">متعلم</label>' + stuPicker('o-s') + '</div>',
            buttons: [{ label: 'ثبت', cls: 'pri', fn: function () {
                var t = val(d, 'o-t'), a = E.num(val(d, 'o-a')), w = val(d, 'o-w'), dt = H.rdJ(d, 'o-d', true);
                if (!t || !(a > 0)) { toast('عنوان و مبلغ را بنویسید.', true); return false; } if (dt === undefined) return false;
                var l = w === 's' ? [val(d, 'o-s')].filter(Boolean) : D.students().filter(function (s) { return w === 'all' || s.classId === val(d, 'o-c'); }).map(function (s) { return s.id; });
                if (!l.length) { toast('گیرنده را انتخاب کنید.', true); return false; }
                DB.putMany('inv', l.map(function (sid) { return { sid: sid, title: t, amount: a, discount: 0, date: dt || E.today() }; })); d.close(); toast('برای ' + fa(l.length) + ' متعلم ثبت شد.');
            } }, { label: 'انصراف' }],
            onOpen: function (dd) { bindPicker(dd, 'o-s'); dd.$('#o-w').onchange = function () { dd.$('#o-cw').hidden = this.value !== 'c'; dd.$('#o-sw').hidden = this.value !== 's'; }; } });
    }
    var FQ = { tab: 'due', m: '', c: '', q: '' };
    UI.reg('fees', { title: 'فیس', render: function (el, arg) {
        if (arg && arg.tab) FQ.tab = arg.tab;
        var bal = D.balances(), mk = FQ.m || E.monthKey(E.today()), r = E.monthRange(mk);
        var billed = 0, got = 0, dueAll = 0;
        DB.all('inv').forEach(function (i) { if (i.date >= r[0] && i.date <= r[1]) billed += (+i.amount || 0) - (+i.discount || 0); });
        DB.all('pay').forEach(function (p) { if (p.date >= r[0] && p.date <= r[1]) got += +p.amount || 0; });
        D.students().forEach(function (s) { if ((bal[s.id] || 0) > 0) dueAll += bal[s.id]; });
        el.innerHTML = '<div class="kpis"><div class="kpi"><div class="ic"><i class="fas fa-file-invoice"></i></div><div><b>' + money(billed) + '</b><span>فیسِ ثبت‌شدهٔ ' + E.monthName(mk) + '</span></div></div>' +
            '<div class="kpi"><div class="ic g"><i class="fas fa-sack-dollar"></i></div><div><b>' + money(got) + '</b><span>دریافتِ ' + E.monthName(mk) + '</span></div></div>' +
            '<div class="kpi"><div class="ic r"><i class="fas fa-hand-holding-dollar"></i></div><div><b>' + money(dueAll) + '</b><span>مجموعِ باقی‌ها ' + cur() + '</span></div></div></div>' +
            '<div class="card"><div class="bar"><button class="btn pri" id="f-pay"><i class="fas fa-money-bill-wave"></i>دریافتِ فیس</button><button class="btn" id="f-gen"><i class="fas fa-calendar-plus"></i>ثبتِ فیسِ ماهانه</button><button class="btn" id="f-oth"><i class="fas fa-plus"></i>فیسِ دیگر</button></div>' +
            '<div class="tabs">' + [['due', 'باقی‌داران'], ['inv', 'فیس‌های ثبت‌شده'], ['pay', 'دریافت‌ها']].map(function (t) { return '<button data-t="' + t[0] + '" class="' + (FQ.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' +
            '<div class="bar"><input class="in grow" id="f-q" placeholder="جستجوی متعلم…" value="' + esc(FQ.q) + '"><select class="in" id="f-c">' + classOpts(FQ.c, 'همهٔ صنف‌ها') + '</select>' + (FQ.tab !== 'due' ? '<select class="in" id="f-m">' + monthOpts(mk) + '</select>' : '') + '<span class="sp"></span><button class="btn" id="f-csv"><i class="fas fa-file-csv"></i>اکسل</button><button class="btn" id="f-prt"><i class="fas fa-print"></i>چاپ</button></div><div id="f-list"></div></div>';
        var rows = [], head = [];
        var match = function (s) { return s && (!FQ.c || s.classId === FQ.c) && (!FQ.q || (s.name + ' ' + (s.code || '')).toUpperCase().indexOf(E.en(FQ.q).toUpperCase()) !== -1); };
        var draw = function () {
            var L = $('#f-list'); rows = [];
            if (FQ.tab === 'due') {
                var l = D.students().filter(match).map(function (s) { return { s: s, b: bal[s.id] || 0 }; }).filter(function (x) { return x.b > 0.009; }).sort(function (a, b) { return b.b - a.b; });
                head = ['متعلم', 'صنف', 'واتساپ', 'باقی']; rows = l.map(function (x) { return [x.s.name, D.clsName(x.s.classId), x.s.phone || '', x.b]; });
                L.innerHTML = l.length ? '<div class="bar"><label class="chk" style="margin:0"><input type="checkbox" id="f-all" checked> همه</label><span class="sp"></span><button class="btn wa" id="f-rem"><i class="fab fa-whatsapp"></i>یادآوری به والدین</button></div><div class="tw"><table class="t"><thead><tr><th></th><th>متعلم</th><th>صنف</th><th class="hm">واتساپ</th><th class="num">باقی</th><th></th></tr></thead><tbody>' +
                    l.map(function (x) { return '<tr><td style="width:30px"><input type="checkbox" class="f-ck" value="' + x.s.id + '" checked></td><td><div class="who">' + UI.h.avatar(x.s) + '<div>' + esc(x.s.name) + '<small>' + esc(x.s.code || '') + '</small></div></div></td><td>' + esc(D.clsName(x.s.classId)) + '</td><td class="hm"><span class="ph">' + esc(x.s.phone || '—') + '</span></td><td class="num" style="color:var(--bad);font-weight:700">' + money(x.b) + '</td><td class="act"><button class="btn sm ok" data-pay="' + x.s.id + '">دریافت</button></td></tr>'; }).join('') + '</tbody></table></div>' : H.empty('fa-circle-check', 'هیچ باقی‌ای نیست.');
                var all = $('#f-all'); if (all) all.onchange = function () { $$('.f-ck').forEach(function (c) { c.checked = all.checked; }); };
                var rem = $('#f-rem'); if (rem) rem.onclick = function () {
                    if (H.ro()) return;
                    var ids = $$('.f-ck').filter(function (c) { return c.checked; }).map(function (c) { return c.value; }), set = D.settings();
                    var msgs = ids.map(function (id) { var s = DB.get('students', id); if (!s || !s.phone) return null; var text = WA.fill(set.tplFee, D.vars(s, { amount: money(bal[id]) })); return { to: s.phone, text: text, params: [text], sid: id, kind: 'fee' }; }).filter(Boolean);
                    if (!msgs.length) { toast('برای انتخاب‌شده‌ها شمارهٔ واتساپ ثبت نشده است.', true); return; }
                    WA.queue(msgs).then(function (x) { toast(x.sent ? fa(x.sent) + ' یادآوری فرستاده شد.' : fa(x.queued) + ' یادآوری آمادهٔ ارسال است.', false, x.sent ? null : { label: 'ارسال', fn: function () { UI.go('wa'); } }); });
                };
                $$('[data-pay]', L).forEach(function (b) { b.onclick = function () { payForm(b.getAttribute('data-pay')); }; });
            } else if (FQ.tab === 'inv') {
                var li = DB.all('inv').filter(function (i) { return i.date >= r[0] && i.date <= r[1] && match(DB.get('students', i.sid)); }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
                head = ['تاریخ', 'متعلم', 'صنف', 'عنوان', 'مبلغ', 'تخفیف', 'خالص']; rows = li.map(function (i) { var s = DB.get('students', i.sid); return [E.jdate(i.date), s.name, D.clsName(s.classId), i.title || ('فیسِ ' + E.monthName(i.period)), i.amount, i.discount || 0, (+i.amount || 0) - (+i.discount || 0)]; });
                L.innerHTML = li.length ? '<div class="tw"><table class="t"><thead><tr><th>تاریخ</th><th>متعلم</th><th class="hm">صنف</th><th>عنوان</th><th class="num">مبلغ</th><th class="num hm">تخفیف</th><th></th></tr></thead><tbody>' +
                    li.map(function (i) { var s = DB.get('students', i.sid); return '<tr><td>' + E.jdate(i.date) + '</td><td>' + esc(s.name) + '</td><td class="hm">' + esc(D.clsName(s.classId)) + '</td><td>' + esc(i.title || ('فیسِ ' + E.monthName(i.period))) + '</td><td class="num">' + money(i.amount) + '</td><td class="num hm">' + money(i.discount || 0) + '</td><td class="act"><button class="ibtn" data-ei="' + esc(i.id) + '"><i class="fas fa-pen"></i></button><button class="ibtn" data-di="' + esc(i.id) + '"><i class="fas fa-trash-can"></i></button></td></tr>'; }).join('') + '</tbody></table></div>' : H.empty('fa-file-invoice', 'در ' + E.monthName(mk) + ' فیسی ثبت نشده است.');
                $$('[data-di]', L).forEach(function (b) { b.onclick = function () { if (H.ro()) return; ask('این فیس حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('inv', b.getAttribute('data-di')); }); }; });
                $$('[data-ei]', L).forEach(function (b) { b.onclick = function () {
                    if (H.ro()) return; var i = DB.get('inv', b.getAttribute('data-ei'));
                    var d = dlg({ title: 'ویرایشِ فیس', size: 'sm', body: '<label class="fl">مبلغ</label><input class="in" id="ei-a" inputmode="decimal" value="' + esc(i.amount) + '"><label class="fl">تخفیف</label><input class="in" id="ei-d" inputmode="decimal" value="' + esc(i.discount || 0) + '"><label class="fl">یادداشت</label><input class="in" id="ei-n" value="' + esc(i.note || '') + '">',
                        buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () { i.amount = E.num(val(d, 'ei-a')); i.discount = E.num(val(d, 'ei-d')); i.note = val(d, 'ei-n'); DB.put('inv', i); d.close(); } }, { label: 'انصراف' }] });
                }; });
            } else {
                var lp = DB.all('pay').filter(function (p) { return p.date >= r[0] && p.date <= r[1] && match(DB.get('students', p.sid)); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0); });
                head = ['رسید', 'تاریخ', 'متعلم', 'صنف', 'مبلغ', 'روش', 'یادداشت']; rows = lp.map(function (p) { var s = DB.get('students', p.sid); return [p.no, E.jdate(p.date), s.name, D.clsName(s.classId), p.amount, p.method, p.note]; });
                var tot = 0; lp.forEach(function (p) { tot += +p.amount || 0; });
                L.innerHTML = lp.length ? '<div class="muted" style="margin-bottom:6px">مجموع: <b>' + money(tot) + ' ' + cur() + '</b></div><div class="tw"><table class="t"><thead><tr><th class="num">رسید</th><th>تاریخ</th><th>متعلم</th><th class="hm">صنف</th><th class="num">مبلغ</th><th class="hm">روش</th><th></th></tr></thead><tbody>' +
                    lp.map(function (p) { var s = DB.get('students', p.sid); return '<tr><td class="num">' + fa(p.no || '') + '</td><td>' + E.jdate(p.date) + '</td><td>' + esc(s.name) + '</td><td class="hm">' + esc(D.clsName(s.classId)) + '</td><td class="num" style="color:var(--ok)">' + money(p.amount) + '</td><td class="hm">' + esc(p.method || '') + '</td><td class="act"><button class="ibtn" data-rp="' + p.id + '" title="رسید"><i class="fas fa-print"></i></button><button class="ibtn" data-dp="' + p.id + '"><i class="fas fa-trash-can"></i></button></td></tr>'; }).join('') + '</tbody></table></div>' : H.empty('fa-sack-dollar', 'در ' + E.monthName(mk) + ' دریافتی ثبت نشده است.');
                $$('[data-rp]', L).forEach(function (b) { b.onclick = function () { receipt(DB.get('pay', b.getAttribute('data-rp'))); }; });
                $$('[data-dp]', L).forEach(function (b) { b.onclick = function () { if (H.ro()) return; ask('این دریافت حذف شود؟ (باقیِ متعلم دوباره زیاد می‌شود)', 'حذف', true).then(function (ok) { if (ok) DB.del('pay', b.getAttribute('data-dp')); }); }; });
            }
        };
        $$('.tabs button', el).forEach(function (b) { b.onclick = function () { FQ.tab = b.getAttribute('data-t'); UI.refresh(); }; });
        $('#f-q', el).oninput = function () { FQ.q = this.value; draw(); };
        $('#f-c', el).onchange = function () { FQ.c = this.value; draw(); };
        var fm = $('#f-m', el); if (fm) fm.onchange = function () { FQ.m = this.value; UI.refresh(); };
        $('#f-pay', el).onclick = function () { payForm(); };
        $('#f-gen', el).onclick = genForm;
        $('#f-oth', el).onclick = otherFee;
        $('#f-csv', el).onclick = function () { H.saveFile('fees-' + FQ.tab + '-' + E.today() + '.csv', H.csv([head].concat(rows)), 'text/csv'); };
        $('#f-prt', el).onclick = function () { H.printHTML({ due: 'باقی‌دارانِ فیس', inv: 'فیس‌های ثبت‌شدهٔ ' + E.monthName(mk), pay: 'دریافت‌های ' + E.monthName(mk) }[FQ.tab], '<table><tr>' + head.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(typeof c === 'number' ? money(c) : c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'); };
        draw();
    } });

    // ═════════════ امتحانات و نتایج ═════════════
    function examForm(x) {
        if (H.ro()) return;
        x = x ? E.clone(x) : { date: E.today(), subjects: [] };
        if (!x.subjects.length) { var tt = DB.get('tt', x.classId || ''), subs = {}; if (tt) Object.keys(tt.cells || {}).forEach(function (k) { if (tt.cells[k].sub) subs[tt.cells[k].sub] = 1; }); x.subjects = Object.keys(subs).map(function (n) { return { name: n, max: 100, pass: 50 }; }); }
        var row = function (s) { return '<div class="bar sub-r" style="margin:0 0 6px"><input class="in grow" data-k="name" placeholder="مضمون" value="' + esc(s.name || '') + '"><input class="in" data-k="max" style="width:90px;min-width:0" inputmode="numeric" placeholder="نمرهٔ کامل" value="' + esc(s.max || 100) + '"><input class="in" data-k="pass" style="width:90px;min-width:0" inputmode="numeric" placeholder="کامیابی" value="' + esc(s.pass || 50) + '"><button class="ibtn" data-rm><i class="fas fa-xmark"></i></button></div>'; };
        var d = dlg({ title: x.id ? 'ویرایشِ امتحان' : 'امتحانِ تازه', body: '<div class="fg"><div><label>عنوان *</label><input class="in" id="x-t" list="x-tl" value="' + esc(x.title || '') + '"><datalist id="x-tl"><option>امتحانِ چهارنیم‌ماهه</option><option>امتحانِ سالانه</option><option>امتحانِ ماهوار</option><option>آزمونِ صنفی</option></datalist></div>' +
            '<div><label>صنف *</label><select class="in" id="x-c">' + classOpts(x.classId, 'انتخاب') + '</select></div><div><label>تاریخ</label>' + H.jIn('x-d', x.date) + '</div></div>' +
            '<label class="fl">مضامین (نام، نمرهٔ کامل، نمرهٔ کامیابی)</label><div id="x-subs">' + x.subjects.map(row).join('') + '</div><button class="btn sm" id="x-add" type="button"><i class="fas fa-plus"></i>مضمون</button>',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                x.title = val(d, 'x-t'); x.classId = val(d, 'x-c'); var dt = H.rdJ(d, 'x-d', true); if (dt === undefined) return false; x.date = dt || E.today();
                x.subjects = d.$$('.sub-r').map(function (r) { return { name: r.querySelector('[data-k=name]').value.trim(), max: E.num(r.querySelector('[data-k=max]').value) || 100, pass: E.num(r.querySelector('[data-k=pass]').value) || 0 }; }).filter(function (s) { return s.name; });
                if (!x.title || !x.classId) { toast('عنوان و صنف را بنویسید.', true); return false; }
                if (!x.subjects.length) { toast('حداقل یک مضمون بنویسید.', true); return false; }
                var saved = DB.put('exams', x); d.close(); UI.go('exams', { id: saved.id });
            } }, { label: 'انصراف' }],
            onOpen: function (dd) { var box = dd.$('#x-subs'); dd.$('#x-add').onclick = function () { box.insertAdjacentHTML('beforeend', row({})); }; box.addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (b) b.parentNode.remove(); }); if (!x.subjects.length) dd.$('#x-add').click(); } });
    }
    function results(x) {
        var list = D.inClass(x.classId).concat(D.students(true).filter(function (s) { return s.status === 'left' && DB.get('marks', x.id + '|' + s.id); }));
        var mx = 0; (x.subjects || []).forEach(function (s) { mx += +s.max || 0; });
        var r = list.map(function (s) {
            var m = DB.get('marks', x.id + '|' + s.id), sc = (m && m.s) || {}, tot = 0, any = false, fail = false;
            (x.subjects || []).forEach(function (sb) { var v = sc[sb.name]; if (v !== '' && v != null) { any = true; tot += +v || 0; if ((+v || 0) < (+sb.pass || 0)) fail = true; } });
            var pct = mx ? Math.round(tot * 1000 / mx) / 10 : 0;
            return { s: s, sc: sc, tot: tot, pct: pct, any: any, fail: fail, g: fail ? 'ناکام' : D.grade(pct) };
        });
        var ranked = r.filter(function (a) { return a.any; }).sort(function (a, b) { return b.tot - a.tot; });
        ranked.forEach(function (a, i) { a.rank = i > 0 && ranked[i - 1].tot === a.tot ? ranked[i - 1].rank : i + 1; });
        return { rows: r, max: mx };
    }
    UI.examResults = results;
    UI.reg('exams', { title: 'امتحانات و نتایج', noAuto: true, onChange: function () { if (!document.querySelector('input.mk')) UI.refresh(); }, render: function (el, arg) {
        var x = arg && arg.id ? DB.get('exams', arg.id) : null;
        if (!x) {
            var l = DB.all('exams').sort(function (a, b) { return a.date < b.date ? 1 : -1; });
            el.innerHTML = '<div class="bar"><button class="btn pri" id="x-new"><i class="fas fa-plus"></i>امتحانِ تازه</button></div>' + (l.length ? '<div class="grid3">' + l.map(function (e) {
                var n = DB.all('marks').filter(function (m) { return m.examId === e.id; }).length, tot = D.inClass(e.classId).length;
                return '<div class="card" style="margin:0;cursor:pointer" data-id="' + e.id + '"><h3><i class="fas fa-file-signature" style="color:var(--pri)"></i>' + esc(e.title) + '</h3><div class="muted">' + esc(D.clsName(e.classId)) + ' · ' + E.jdate(e.date) + '</div><div class="muted">' + fa((e.subjects || []).length) + ' مضمون · نمره برای ' + fa(n) + ' از ' + fa(tot) + ' متعلم</div><div class="prog" style="margin-top:8px"><i style="width:' + (tot ? Math.round(n * 100 / tot) : 0) + '%;background:var(--pri)"></i></div></div>';
            }).join('') + '</div>' : '<div class="card">' + H.empty('fa-file-signature', 'هنوز امتحانی ساخته نشده است.') + '</div>');
            $('#x-new', el).onclick = function () { if (!D.classes().length) { toast('اول صنف بسازید.', true); return; } examForm(); };
            $$('[data-id]', el).forEach(function (c) { c.onclick = function () { UI.go('exams', { id: c.getAttribute('data-id') }); }; });
            return;
        }
        var R = results(x), subs = x.subjects || [];
        el.innerHTML = '<div class="card"><div class="bar"><button class="btn" id="x-back"><i class="fas fa-arrow-right"></i>همهٔ امتحانات</button><b style="font-size:16px">' + esc(x.title) + '</b><span class="muted">' + esc(D.clsName(x.classId)) + ' · ' + E.jdate(x.date) + '</span><span class="sp"></span>' +
            '<button class="btn" id="x-edit"><i class="fas fa-pen"></i>ویرایش</button><button class="btn" id="x-print"><i class="fas fa-print"></i>جدولِ نتایج</button><button class="btn" id="x-cards"><i class="fas fa-id-card"></i>کارنامه‌ها</button><button class="btn wa" id="x-wa"><i class="fab fa-whatsapp"></i>نتیجه به والدین</button><button class="btn bad" id="x-del"><i class="fas fa-trash-can"></i></button></div>' +
            '<p class="muted" style="margin:0 0 8px">نمره‌ها هنگامِ نوشتن ذخیره می‌شوند. نمرهٔ کامل: ' + fa(R.max) + '</p>' +
            '<div class="tw"><table class="t"><thead><tr><th>متعلم</th>' + subs.map(function (s) { return '<th class="num">' + esc(s.name) + '<br><small class="muted">' + fa(s.max) + '</small></th>'; }).join('') + '<th class="num">مجموع</th><th class="num">٪</th><th class="num">درجه</th><th class="num">رتبه</th></tr></thead><tbody>' +
            R.rows.map(function (r) { return '<tr data-s="' + r.s.id + '"><td><div class="who">' + UI.h.avatar(r.s) + '<div>' + esc(r.s.name) + '<small>' + esc(r.s.code || '') + '</small></div></div></td>' + subs.map(function (sb) { var v = r.sc[sb.name]; return '<td class="num"><input class="in mk" data-sub="' + esc(sb.name) + '" data-max="' + sb.max + '" value="' + (v == null ? '' : fa(v)) + '" inputmode="decimal" style="width:70px;min-width:0;text-align:center;padding:6px"></td>'; }).join('') +
                '<td class="num" data-tot><b>' + (r.any ? fa(r.tot) : '—') + '</b></td><td class="num" data-pct>' + (r.any ? fa(r.pct) : '—') + '</td><td class="num" data-g>' + (r.any ? '<span class="pill ' + (r.fail || r.pct < 50 ? 'r' : 'g') + '">' + r.g + '</span>' : '') + '</td><td class="num">' + (r.rank ? fa(r.rank) : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
        $('#x-back', el).onclick = function () { UI.go('exams'); };
        $('#x-edit', el).onclick = function () { examForm(x); };
        $('#x-del', el).onclick = function () { if (H.ro()) return; ask('امتحانِ «' + esc(x.title) + '» و همهٔ نمره‌هایش حذف شود؟', 'حذف', true).then(function (ok) { if (!ok) return; DB.all('marks').filter(function (m) { return m.examId === x.id; }).forEach(function (m) { DB.del('marks', m.id); }); DB.del('exams', x.id); UI.go('exams'); }); };
        var timers = {};
        $$('input.mk', el).forEach(function (inp) {
            inp.addEventListener('input', function () {
                if (!Auth.canWrite()) { H.ro(); return; }
                var tr = inp.closest('tr'), sid = tr.getAttribute('data-s'), v = inp.value.trim(), n = E.num(v), mx2 = +inp.getAttribute('data-max');
                inp.style.borderColor = v && (n < 0 || n > mx2) ? 'var(--bad)' : '';
                clearTimeout(timers[sid]); timers[sid] = setTimeout(function () {
                    var m = DB.get('marks', x.id + '|' + sid) || { id: x.id + '|' + sid, examId: x.id, sid: sid, s: {} };
                    $$('input.mk', tr).forEach(function (i2) { var vv = i2.value.trim(); if (vv === '') delete m.s[i2.getAttribute('data-sub')]; else m.s[i2.getAttribute('data-sub')] = Math.max(0, Math.min(E.num(vv), +i2.getAttribute('data-max'))); });
                    DB.put('marks', m);
                    var r = results(x).rows.filter(function (q) { return q.s.id === sid; })[0];
                    if (r) { $('[data-tot]', tr).innerHTML = '<b>' + (r.any ? fa(r.tot) : '—') + '</b>'; $('[data-pct]', tr).textContent = r.any ? fa(r.pct) : '—'; $('[data-g]', tr).innerHTML = r.any ? '<span class="pill ' + (r.fail || r.pct < 50 ? 'r' : 'g') + '">' + r.g + '</span>' : ''; }
                }, 400);
            });
            inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var all = $$('input.mk', el), i = all.indexOf(inp), cols = subs.length; var nx = all[i + cols] || all[i + 1]; if (nx) { nx.focus(); nx.select(); } } });
        });
        var table = function () { var R2 = results(x); return '<p>' + esc(D.clsName(x.classId)) + ' · ' + E.jdate(x.date) + '</p><table><tr><th>#</th><th>نام</th>' + subs.map(function (s) { return '<th class="c">' + esc(s.name) + '</th>'; }).join('') + '<th class="c">مجموع</th><th class="c">٪</th><th class="c">درجه</th><th class="c">رتبه</th></tr>' + R2.rows.map(function (r, i) { return '<tr><td class="c">' + fa(i + 1) + '</td><td>' + esc(r.s.name) + '</td>' + subs.map(function (s) { var v = r.sc[s.name]; return '<td class="c">' + (v == null ? '' : fa(v)) + '</td>'; }).join('') + '<td class="c">' + (r.any ? fa(r.tot) : '') + '</td><td class="c">' + (r.any ? fa(r.pct) : '') + '</td><td class="c">' + (r.any ? r.g : '') + '</td><td class="c">' + (r.rank ? fa(r.rank) : '') + '</td></tr>'; }).join('') + '</table>'; };
        $('#x-print', el).onclick = function () { H.printHTML('نتایجِ ' + x.title, table()); };
        $('#x-cards', el).onclick = function () {
            var R2 = results(x);
            H.printHTML('کارنامه — ' + x.title, R2.rows.filter(function (r) { return r.any; }).map(function (r) { return '<div style="page-break-after:always"><table><tr><th>نام</th><td>' + esc(r.s.name) + '</td><th>پدر</th><td>' + esc(r.s.father || '') + '</td></tr><tr><th>صنف</th><td>' + esc(D.clsName(x.classId)) + '</td><th>کد</th><td>' + esc(r.s.code || '') + '</td></tr></table><table><tr><th>مضمون</th><th class="c">نمرهٔ کامل</th><th class="c">نمرهٔ کامیابی</th><th class="c">نمرهٔ متعلم</th></tr>' + subs.map(function (s) { var v = r.sc[s.name]; return '<tr><td>' + esc(s.name) + '</td><td class="c">' + fa(s.max) + '</td><td class="c">' + fa(s.pass) + '</td><td class="c">' + (v == null ? '—' : fa(v)) + '</td></tr>'; }).join('') + '<tr><th>مجموع</th><th class="c">' + fa(R2.max) + '</th><th></th><th class="c">' + fa(r.tot) + '</th></tr></table><p>فیصدی: <b>' + fa(r.pct) + '٪</b> · درجه: <b>' + r.g + '</b> · رتبه در صنف: <b>' + fa(r.rank || '') + '</b></p><p style="margin-top:36px">امضای استادِ نگران: __________ &nbsp;&nbsp; امضای مدیر: __________</p></div>'; }).join(''));
        };
        $('#x-wa', el).onclick = function () {
            if (H.ro()) return;
            var R2 = results(x), set = D.settings();
            var msgs = R2.rows.filter(function (r) { return r.any && r.s.phone; }).map(function (r) { var text = WA.fill(set.tplResult, D.vars(r.s, { exam: x.title, total: fa(r.tot), max: fa(R2.max), percent: fa(r.pct), grade: r.g })); return { to: r.s.phone, text: text, params: [text], sid: r.s.id, kind: 'result' }; });
            if (!msgs.length) { toast('نمره یا شمارهٔ واتساپی برای فرستادن نیست.', true); return; }
            ask('نتیجهٔ ' + fa(msgs.length) + ' متعلم به والدین فرستاده شود؟', 'ارسال').then(function (ok) { if (ok) WA.queue(msgs).then(function (q) { toast(q.sent ? fa(q.sent) + ' پیام فرستاده شد.' : fa(q.queued) + ' پیام آمادهٔ ارسال است.', false, q.sent ? null : { label: 'ارسال', fn: function () { UI.go('wa'); } }); }); });
        };
    } });

    // ═════════════ تقسیمِ اوقات ═════════════
    var DAYN = { 6: 'شنبه', 0: 'یک‌شنبه', 1: 'دوشنبه', 2: 'سه‌شنبه', 3: 'چهارشنبه', 4: 'پنجشنبه', 5: 'جمعه' };
    var TT = { classId: '', teacher: '' };
    UI.reg('tt', { title: 'تقسیمِ اوقات', render: function (el, arg) {
        if (arg && arg.classId) { TT.classId = arg.classId; TT.teacher = ''; }
        var cl = D.classes(), set = D.settings(), days = (set.days || DEF_DAYS()).slice().sort(function (a, b) { return ((a + 1) % 7) - ((b + 1) % 7); }), P = Math.max(1, Math.min(12, +set.periods || 6));
        if (!cl.length) { el.innerHTML = '<div class="card">' + H.empty('fa-chalkboard', 'اول صنف‌ها را بسازید.') + '</div>'; return; }
        if (!TT.teacher && (!TT.classId || !D.cls(TT.classId))) TT.classId = cl[0].id;
        var head = '<tr><th>ساعت</th>' + days.map(function (d) { return '<th class="num">' + DAYN[d] + '</th>'; }).join('') + '</tr>';
        var grid;
        if (TT.teacher) {
            var all = DB.all('tt');
            grid = head + Array.apply(null, Array(P)).map(function (_, p) { return '<tr><th class="num">' + fa(p + 1) + '</th>' + days.map(function (d) { var hit = all.filter(function (t) { var c = (t.cells || {})[d + '|' + p]; return c && c.tid === TT.teacher; }).map(function (t) { return esc(t.cells[d + '|' + p].sub) + '<small>' + esc(D.clsName(t.classId)) + '</small>'; }); return '<td>' + (hit.join('<hr style="border:0;border-top:1px solid var(--line);margin:2px">') || '') + '</td>'; }).join('') + '</tr>'; }).join('');
        } else {
            var t = DB.get('tt', TT.classId) || { cells: {} };
            grid = head + Array.apply(null, Array(P)).map(function (_, p) { return '<tr><th class="num">' + fa(p + 1) + '</th>' + days.map(function (d) { var c = (t.cells || {})[d + '|' + p], tch = c && c.tid && DB.get('staff', c.tid); return '<td data-c="' + d + '|' + p + '">' + (c && c.sub ? esc(c.sub) + '<small>' + esc(tch ? tch.name : '') + '</small>' : '<small>+</small>') + '</td>'; }).join('') + '</tr>'; }).join('');
        }
        el.innerHTML = '<div class="card"><div class="bar"><select class="in" id="tt-c">' + classOpts(TT.teacher ? '' : TT.classId, TT.teacher ? 'انتخابِ صنف' : null) + '</select><span class="muted">یا</span><select class="in" id="tt-t">' + opt(D.staff().map(function (s) { return { v: s.id, l: s.name }; }), TT.teacher, 'برنامهٔ یک استاد') + '</select><span class="sp"></span><button class="btn" id="tt-p"><i class="fas fa-print"></i>چاپ</button></div>' +
            '<div class="tw"><table class="t tt">' + grid + '</table></div><p class="muted" style="margin:8px 0 0">' + (TT.teacher ? 'برنامهٔ هفته‌وارِ استاد از روی تقسیمِ اوقاتِ صنف‌ها.' : 'روی هر خانه بزنید تا مضمون و استاد را بنویسید. تعدادِ ساعت‌ها و روزها در «تنظیمات».') + '</p></div>';
        $('#tt-c', el).onchange = function () { if (this.value) { TT.classId = this.value; TT.teacher = ''; UI.refresh(); } };
        $('#tt-t', el).onchange = function () { TT.teacher = this.value; UI.refresh(); };
        $('#tt-p', el).onclick = function () { H.printHTML('تقسیمِ اوقات — ' + (TT.teacher ? (DB.get('staff', TT.teacher) || {}).name : D.clsName(TT.classId)), '<table>' + $('.tt', el).innerHTML.replace(/<small>\+<\/small>/g, '') + '</table>'); };
        if (!TT.teacher) $$('td[data-c]', el).forEach(function (td) { td.onclick = function () {
            if (H.ro()) return;
            var k = td.getAttribute('data-c'), t = DB.get('tt', TT.classId) || { id: TT.classId, classId: TT.classId, cells: {} }, c = (t.cells || {})[k] || {};
            var subs = {}; DB.all('tt').forEach(function (x) { Object.keys(x.cells || {}).forEach(function (kk) { if (x.cells[kk].sub) subs[x.cells[kk].sub] = 1; }); });
            var d = dlg({ title: DAYN[k.split('|')[0]] + ' — ساعتِ ' + fa(+k.split('|')[1] + 1), size: 'sm', body: '<label class="fl">مضمون</label><input class="in" id="tc-s" list="tc-sl" value="' + esc(c.sub || '') + '"><datalist id="tc-sl">' + Object.keys(subs).map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</datalist><label class="fl">استاد</label><select class="in" id="tc-t">' + opt(D.staff().map(function (s) { return { v: s.id, l: s.name + (s.subject ? ' (' + s.subject + ')' : '') }; }), c.tid || '', '—') + '</select>',
                buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                    var sub = val(d, 'tc-s'), tid = val(d, 'tc-t');
                    if (tid) { var busy = DB.all('tt').filter(function (x) { return x.classId !== TT.classId && x.cells && x.cells[k] && x.cells[k].tid === tid; })[0]; if (busy) { toast('این استاد در همین ساعت در «' + esc(D.clsName(busy.classId)) + '» درس دارد.', true); return false; } }
                    t.cells = t.cells || {}; if (sub) t.cells[k] = { sub: sub, tid: tid }; else delete t.cells[k];
                    DB.put('tt', t); d.close();
                } }, { label: 'پاک کردن', fn: function () { t.cells = t.cells || {}; delete t.cells[k]; DB.put('tt', t); d.close(); } }, { label: 'انصراف' }] });
        }; });
    } });
    function DEF_DAYS() { return [6, 0, 1, 2, 3]; }

    // ═════════════ مصارف ═════════════
    var CATS = ['معاش', 'کرایه', 'برق و آب', 'قرطاسیه', 'ترمیمات', 'ترانسپورت', 'پذیرایی', 'دیگر'];
    var XQ = { m: '', cat: '' };
    function expForm(x) {
        if (H.ro()) return;
        x = x || { date: E.today(), cat: 'دیگر' };
        var d = dlg({ title: x.id ? 'ویرایشِ مصرف' : 'مصرفِ تازه', size: 'sm', body: '<label class="fl">کتگوری</label><input class="in" id="xe-c" list="xe-cl" value="' + esc(x.cat || '') + '"><datalist id="xe-cl">' + CATS.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</datalist>' +
            '<label class="fl">مبلغ *</label><input class="in" id="xe-a" inputmode="decimal" value="' + esc(x.amount || '') + '"><label class="fl">تاریخ</label>' + H.jIn('xe-d', x.date) + '<label class="fl">شرح</label><input class="in" id="xe-n" value="' + esc(x.note || '') + '">',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                var a = E.num(val(d, 'xe-a')), dt = H.rdJ(d, 'xe-d', true); if (!(a > 0)) { toast('مبلغ را بنویسید.', true); return false; } if (dt === undefined) return false;
                DB.put('exp', Object.assign({}, x, { cat: val(d, 'xe-c') || 'دیگر', amount: a, date: dt || E.today(), note: val(d, 'xe-n') })); d.close();
            } }, { label: 'انصراف' }] });
    }
    UI.reg('exp', { title: 'مصارف', render: function (el) {
        var mk = XQ.m || E.monthKey(E.today()), r = E.monthRange(mk);
        var l = DB.all('exp').filter(function (x) { return x.date >= r[0] && x.date <= r[1] && (!XQ.cat || x.cat === XQ.cat); }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        var tot = 0, by = {}; l.forEach(function (x) { tot += +x.amount || 0; by[x.cat] = (by[x.cat] || 0) + (+x.amount || 0); });
        var cats = {}; DB.all('exp').forEach(function (x) { cats[x.cat] = 1; }); CATS.forEach(function (c) { cats[c] = 1; });
        el.innerHTML = '<div class="card"><div class="bar"><select class="in" id="xq-m">' + monthOpts(mk) + '</select><select class="in" id="xq-c">' + opt(Object.keys(cats), XQ.cat, 'همهٔ کتگوری‌ها') + '</select><span class="sp"></span><button class="btn pri" id="xq-add"><i class="fas fa-plus"></i>مصرفِ تازه</button><button class="btn" id="xq-csv"><i class="fas fa-file-csv"></i>اکسل</button></div>' +
            '<div class="bar"><span class="pill b">مجموع: ' + money(tot) + ' ' + cur() + '</span>' + Object.keys(by).map(function (c) { return '<span class="pill m">' + esc(c) + ': ' + money(by[c]) + '</span>'; }).join('') + '</div>' +
            (l.length ? '<div class="tw"><table class="t"><thead><tr><th>تاریخ</th><th>کتگوری</th><th>شرح</th><th class="num">مبلغ</th><th></th></tr></thead><tbody>' + l.map(function (x) { return '<tr><td>' + E.jdate(x.date) + '</td><td>' + esc(x.cat) + '</td><td>' + esc(x.note || '') + '</td><td class="num">' + money(x.amount) + '</td><td class="act"><button class="ibtn" data-e="' + x.id + '"><i class="fas fa-pen"></i></button><button class="ibtn" data-d="' + x.id + '"><i class="fas fa-trash-can"></i></button></td></tr>'; }).join('') + '</tbody></table></div>' : H.empty('fa-receipt', 'در ' + E.monthName(mk) + ' مصرفی ثبت نشده است.')) + '</div>';
        $('#xq-m', el).onchange = function () { XQ.m = this.value; UI.refresh(); };
        $('#xq-c', el).onchange = function () { XQ.cat = this.value; UI.refresh(); };
        $('#xq-add', el).onclick = function () { expForm(); };
        $('#xq-csv', el).onclick = function () { H.saveFile('expenses-' + mk + '.csv', H.csv([['تاریخ', 'کتگوری', 'شرح', 'مبلغ']].concat(l.map(function (x) { return [E.jdate(x.date), x.cat, x.note, x.amount]; }))), 'text/csv'); };
        $$('[data-e]', el).forEach(function (b) { b.onclick = function () { expForm(DB.get('exp', b.getAttribute('data-e'))); }; });
        $$('[data-d]', el).forEach(function (b) { b.onclick = function () { if (H.ro()) return; ask('این مصرف حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('exp', b.getAttribute('data-d')); }); }; });
    } });

    // ═════════════ اعلانات ═════════════
    UI.reg('notices', { title: 'اعلانات', render: function (el) {
        var l = DB.all('notices').sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
        el.innerHTML = '<div class="bar"><button class="btn pri" id="n-new"><i class="fas fa-bullhorn"></i>اعلانِ تازه</button></div>' + (l.length ? l.map(function (n) {
            return '<div class="card"><h3><i class="fas fa-bullhorn" style="color:var(--acc)"></i>' + esc(n.title) + '<span class="sp"></span><small class="muted">' + E.jdate(n.date) + ' · ' + (n.target ? esc(D.clsName(n.target)) : 'همهٔ مکتب') + (n.sent ? ' · واتساپ: ' + fa(n.sent) : '') + '</small><button class="ibtn" data-p="' + n.id + '"><i class="fas fa-print"></i></button><button class="ibtn" data-d="' + n.id + '"><i class="fas fa-trash-can"></i></button></h3><div style="white-space:pre-wrap;line-height:2">' + esc(n.body) + '</div></div>';
        }).join('') : '<div class="card">' + H.empty('fa-bullhorn', 'هنوز اعلانی ثبت نشده است.') + '</div>');
        $('#n-new', el).onclick = function () {
            if (H.ro()) return;
            var d = dlg({ title: 'اعلانِ تازه', body: '<label class="fl">عنوان *</label><input class="in" id="n-t"><label class="fl">متن *</label><textarea class="in" id="n-b" rows="6"></textarea><label class="fl">برای</label><select class="in" id="n-c">' + classOpts('', 'همهٔ مکتب') + '</select><label class="chk"><input type="checkbox" id="n-wa" checked> فرستادن به واتساپِ والدین</label>',
                buttons: [{ label: 'ثبت', cls: 'pri', fn: function () {
                    var t = val(d, 'n-t'), b = val(d, 'n-b'), c = val(d, 'n-c'); if (!t || !b) { toast('عنوان و متن را بنویسید.', true); return false; }
                    var n = { title: t, body: b, target: c, date: E.today(), sent: 0 };
                    if (d.$('#n-wa').checked) {
                        var seen = {}, st = D.settings();
                        var msgs = D.students().filter(function (s) { return (!c || s.classId === c) && s.phone; }).filter(function (s) { var k = WA.intl(s.phone); if (seen[k]) return false; seen[k] = 1; return true; })
                            .map(function (s) { var text = (st.name ? st.name + ' — ' : '') + t + '\n' + b; return { to: s.phone, text: text, params: [text], sid: s.id, kind: 'notice' }; });
                        n.sent = msgs.length;
                        WA.queue(msgs).then(function (x) { toast(x.sent ? fa(x.sent) + ' پیام فرستاده شد.' : fa(x.queued) + ' پیام آمادهٔ ارسال است.', false, x.sent || !x.queued ? null : { label: 'ارسال', fn: function () { UI.go('wa'); } }); });
                    }
                    DB.put('notices', n); d.close();
                } }, { label: 'انصراف' }] });
        };
        $$('[data-d]', el).forEach(function (b) { b.onclick = function () { if (H.ro()) return; ask('این اعلان حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('notices', b.getAttribute('data-d')); }); }; });
        $$('[data-p]', el).forEach(function (b) { b.onclick = function () { var n = DB.get('notices', b.getAttribute('data-p')); H.printHTML(n.title, '<div style="white-space:pre-wrap;line-height:2.2;font-size:15px">' + esc(n.body) + '</div>'); }; });
    } });

    // ═════════════ پیام‌های واتساپ ═════════════
    var WQ = { st: 'pending', q: '' };
    var KIND = { in: 'ورود', out: 'خروج', late: 'تأخیر', absent: 'غیرحاضری', fee: 'فیس', result: 'نتیجه', notice: 'اعلان', msg: 'پیام', other: 'پیام' };
    UI.reg('wa', { title: 'پیام‌های واتساپ', render: function (el) {
        var auto = WA.auto(), all = DB.all('walog');
        var l = all.filter(function (m) { return (WQ.st === 'all' || (WQ.st === 'pending' ? (m.status === 'pending' || m.status === 'failed') : m.status === WQ.st)) && (!WQ.q || (m.text + ' ' + m.to).indexOf(WQ.q) !== -1); }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
        var pend = all.filter(function (m) { return m.status === 'pending' || m.status === 'failed'; });
        el.innerHTML = '<div class="card"><h3><i class="fab fa-whatsapp" style="color:#16a34a"></i>' + (auto ? 'ارسالِ خودکار فعال است' : 'ارسال با برنامهٔ واتساپِ همین دستگاه') + '<span class="sp"></span><button class="btn sm" data-go="settings">تنظیم</button></h3>' +
            '<p class="muted" style="margin:0;line-height:2">' + (auto ? 'پیام‌ها خودبه‌خود از شمارهٔ واتساپِ مکتب به والدین فرستاده می‌شوند. پیام‌های ناموفق را می‌توانید دوباره بفرستید.' : 'هر پیام با زدنِ «ارسال» در واتساپ باز می‌شود؛ فقط دکمهٔ فرستادن را در واتساپ بزنید. برای ارسالِ خودکار، «تنظیمات ← واتساپ» را ببینید.') + '</p></div>' +
            '<div class="card"><div class="bar"><select class="in" id="w-st">' + opt([{ v: 'pending', l: 'ارسال‌نشده (' + fa(pend.length) + ')' }, { v: 'sent', l: 'فرستاده‌شده' }, { v: 'all', l: 'همه' }], WQ.st) + '</select><input class="in grow" id="w-q" placeholder="جستجو…" value="' + esc(WQ.q) + '"><span class="sp"></span>' +
            (pend.length ? (auto ? '<button class="btn wa" id="w-all"><i class="fab fa-whatsapp"></i>ارسالِ همه (' + fa(pend.length) + ')</button>' : '<button class="btn wa" id="w-next"><i class="fab fa-whatsapp"></i>ارسالِ بعدی</button>') + '<button class="btn" id="w-skip"><i class="fas fa-ban"></i>رد کردنِ همه</button>' : '') +
            '<button class="btn" id="w-clean" title="پاک کردنِ پیام‌های فرستاده‌شدهٔ قدیمی‌تر از ۳۰ روز"><i class="fas fa-broom"></i></button></div>' +
            (l.length ? '<div class="tw"><table class="t"><thead><tr><th>زمان</th><th>گیرنده</th><th class="hm">نوع</th><th>متن</th><th>وضعیت</th><th></th></tr></thead><tbody>' + l.slice(0, 300).map(function (m) {
                var s = m.sid && DB.get('students', m.sid);
                return '<tr><td class="muted" style="white-space:nowrap">' + E.fmtTs(m.at) + '</td><td>' + esc(s ? s.name : '') + '<br><span class="ph muted">' + esc(m.to) + '</span></td><td class="hm">' + (KIND[m.kind] || '') + '</td><td style="max-width:360px"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + esc(m.text) + '">' + esc(m.text) + '</div>' + (m.error ? '<small style="color:var(--bad)">' + esc(m.error) + '</small>' : '') + '</td>' +
                    '<td><span class="pill ' + (m.status === 'sent' ? 'g' : m.status === 'failed' ? 'r' : m.status === 'skipped' ? 'm' : 'o') + '">' + ({ sent: 'فرستاده شد', failed: 'ناموفق', pending: 'در انتظار', skipped: 'رد شد' }[m.status] || m.status) + '</span></td>' +
                    '<td class="act">' + (m.status !== 'sent' ? '<button class="btn sm wa" data-s="' + m.id + '">ارسال</button>' : '<button class="ibtn" data-s="' + m.id + '" title="دوباره"><i class="fas fa-rotate-right"></i></button>') + '<button class="ibtn" data-d="' + m.id + '"><i class="fas fa-trash-can"></i></button></td></tr>';
            }).join('') + '</tbody></table></div>' : H.empty('fa-comments', 'پیامی نیست.')) + '</div>';
        $$('[data-go]', el).forEach(function (b) { b.onclick = function () { UI.go('settings', { tab: 'wa' }); }; });
        $('#w-st', el).onchange = function () { WQ.st = this.value; UI.refresh(); };
        $('#w-q', el).oninput = function () { WQ.q = this.value; clearTimeout(UI._wqt); UI._wqt = setTimeout(UI.refresh, 300); };
        var manual = function (m) { WA.open(m.to, m.text); m.status = 'sent'; m.sentAt = Date.now(); m.error = null; DB.put('walog', m); };
        $$('[data-s]', el).forEach(function (b) { b.onclick = function () {
            var m = DB.get('walog', b.getAttribute('data-s')); if (!m) return;
            if (auto) { m.status = 'pending'; DB.put('walog', m, true); WA.sendPending([m.id]).then(function (r) { toast(r.sent ? 'فرستاده شد.' : 'ارسال ناموفق بود.', !r.sent); UI.refresh(); }); }
            else manual(m);
        }; });
        $$('[data-d]', el).forEach(function (b) { b.onclick = function () { DB.del('walog', b.getAttribute('data-d')); }; });
        var all2 = $('#w-all', el); if (all2) all2.onclick = function () { all2.disabled = true; all2.textContent = 'در حالِ ارسال…'; WA.sendPending().then(function (r) { toast(fa(r.sent) + ' فرستاده شد' + (r.failed ? '، ' + fa(r.failed) + ' ناموفق' : '') + '.', !!r.failed); UI.refresh(); }); };
        var nx = $('#w-next', el); if (nx) nx.onclick = function () { var m = pend.sort(function (a, b) { return (a.at || 0) - (b.at || 0); })[0]; if (m) manual(m); };
        var sk = $('#w-skip', el); if (sk) sk.onclick = function () { ask('همهٔ ' + fa(pend.length) + ' پیامِ ارسال‌نشده رد شوند؟', 'رد کردن', true).then(function (ok) { if (ok) DB.putMany('walog', pend.map(function (m) { m.status = 'skipped'; return m; })); }); };
        $('#w-clean', el).onclick = function () { var old = Date.now() - 30 * 86400000, x = all.filter(function (m) { return (m.status === 'sent' || m.status === 'skipped') && (m.at || 0) < old; }); if (!x.length) { toast('پیامِ قدیمی برای پاک کردن نیست.'); return; } ask(fa(x.length) + ' پیامِ قدیمی پاک شود؟', 'پاک کردن').then(function (ok) { if (ok) x.forEach(function (m) { DB.del('walog', m.id); }); }); };
    } });

    // ═════════════ گزارش‌ها ═════════════
    var RQ = { tab: 'att', classId: '', month: '', exam: '', from: '', to: '' };
    UI.reg('reports', { title: 'گزارش‌ها', render: function (el, arg) {
        if (arg) for (var k in arg) RQ[k] = arg[k];
        var mk = RQ.month || E.monthKey(E.today()), cl = D.classes();
        if (!RQ.classId && cl.length) RQ.classId = cl[0].id;
        var tabs = [['att', 'حاضریِ ماهانه'], ['attsum', 'حاضریِ صنف‌ها'], ['fees', 'فیسِ صنف‌ها'], ['exam', 'نتایجِ امتحان'], ['fin', 'درآمد و مصرف'], ['gate', 'ورود و خروج']];
        var head = [], rows = [], html = '', title = '', ctl = '';
        var r = E.monthRange(mk);
        if (RQ.tab === 'att') {
            var list = D.inClass(RQ.classId), days = []; for (var d = r[0]; d <= r[1]; d = E.addDays(d, 1)) days.push(d);
            var recs = {}; DB.all('att').forEach(function (a) { if (a.classId === RQ.classId && a.date >= r[0] && a.date <= r[1]) recs[a.date] = a.marks || {}; });
            var used = days.filter(function (d) { return recs[d] && Object.keys(recs[d]).length; });
            title = 'حاضریِ ' + D.clsName(RQ.classId) + ' — ' + E.monthName(mk);
            head = ['نام'].concat(used.map(function (d) { return fa(E.toJ(d).jd); })).concat(['حاضر', 'غایب', 'تأخیر', 'رخصت', '٪']);
            rows = list.map(function (s) { var c = { p: 0, a: 0, l: 0, e: 0 }; var cells = used.map(function (d) { var v = recs[d][s.id]; if (v) c[v]++; return v ? MK[v].charAt(0) : ''; }); var n = c.p + c.a + c.l + c.e; return [s.name].concat(cells).concat([c.p, c.a, c.l, c.e, n ? Math.round((c.p + c.l) * 100 / n) : 0]); });
            ctl = '<select class="in" id="r-c">' + classOpts(RQ.classId) + '</select><select class="in" id="r-m">' + monthOpts(mk, 12, 0) + '</select>';
            if (!used.length) html = H.empty('fa-calendar', 'در این ماه حاضری ثبت نشده است.');
        } else if (RQ.tab === 'attsum') {
            title = 'خلاصهٔ حاضریِ صنف‌ها — ' + E.monthName(mk);
            head = ['صنف', 'متعلمین', 'روزهای ثبت', 'حاضر', 'غایب', 'تأخیر', 'رخصت', '٪'];
            rows = cl.map(function (c) { var x = { p: 0, a: 0, l: 0, e: 0 }, dd = 0; DB.all('att').forEach(function (a) { if (a.classId === c.id && a.date >= r[0] && a.date <= r[1]) { dd++; Object.keys(a.marks || {}).forEach(function (k) { x[a.marks[k]]++; }); } }); var n = x.p + x.a + x.l + x.e; return [D.clsName(c.id), D.inClass(c.id).length, dd, x.p, x.a, x.l, x.e, n ? Math.round((x.p + x.l) * 100 / n) : 0]; });
            ctl = '<select class="in" id="r-m">' + monthOpts(mk, 12, 0) + '</select>';
        } else if (RQ.tab === 'fees') {
            title = 'فیسِ صنف‌ها — ' + E.monthName(mk);
            var bal = D.balances();
            head = ['صنف', 'متعلمین', 'فیسِ ثبت‌شدهٔ ماه', 'دریافتِ ماه', 'مجموعِ باقی', 'باقی‌داران'];
            rows = cl.map(function (c) { var st = D.inClass(c.id), ids = {}; st.forEach(function (s) { ids[s.id] = 1; }); var b = 0, g = 0, due = 0, dn = 0; DB.all('inv').forEach(function (i) { if (ids[i.sid] && i.date >= r[0] && i.date <= r[1]) b += (+i.amount || 0) - (+i.discount || 0); }); DB.all('pay').forEach(function (p) { if (ids[p.sid] && p.date >= r[0] && p.date <= r[1]) g += +p.amount || 0; }); st.forEach(function (s) { if ((bal[s.id] || 0) > 0) { due += bal[s.id]; dn++; } }); return [D.clsName(c.id), st.length, b, g, due, dn]; });
            ctl = '<select class="in" id="r-m">' + monthOpts(mk, 12, 0) + '</select>';
        } else if (RQ.tab === 'exam') {
            var ex = DB.all('exams').sort(function (a, b) { return a.date < b.date ? 1 : -1; });
            if (!RQ.exam && ex.length) RQ.exam = ex[0].id;
            var x = DB.get('exams', RQ.exam);
            ctl = '<select class="in" id="r-x">' + opt(ex.map(function (e) { return { v: e.id, l: e.title + ' — ' + D.clsName(e.classId) }; }), RQ.exam, ex.length ? null : 'امتحانی نیست') + '</select>';
            if (x) {
                var R = UI.examResults(x); title = 'نتایجِ ' + x.title + ' — ' + D.clsName(x.classId);
                head = ['رتبه', 'نام'].concat((x.subjects || []).map(function (s) { return s.name; })).concat(['مجموع', '٪', 'درجه']);
                rows = R.rows.filter(function (q) { return q.any; }).sort(function (a, b) { return a.rank - b.rank; }).map(function (q) { return [q.rank, q.s.name].concat((x.subjects || []).map(function (s) { var v = q.sc[s.name]; return v == null ? '' : v; })).concat([q.tot, q.pct, q.g]); });
            } else html = H.empty('fa-file-signature', 'امتحانی نیست.');
        } else if (RQ.tab === 'fin') {
            title = 'درآمد و مصرفِ ۱۲ ماهِ اخیر';
            head = ['ماه', 'دریافتِ فیس', 'مصارف', 'خالص'];
            var cm = E.monthKey(E.today());
            for (var i = 11; i >= 0; i--) { var m = E.monthShift(cm, -i), rr = E.monthRange(m), a = 0, b = 0; DB.all('pay').forEach(function (p) { if (p.date >= rr[0] && p.date <= rr[1]) a += +p.amount || 0; }); DB.all('exp').forEach(function (x) { if (x.date >= rr[0] && x.date <= rr[1]) b += +x.amount || 0; }); rows.push([E.monthName(m), a, b, a - b]); }
            var mxv = Math.max.apply(null, rows.map(function (q) { return Math.max(q[1], q[2]); }).concat([1]));
            html = '<div style="display:flex;align-items:flex-end;gap:8px;height:170px;margin-bottom:14px">' + rows.map(function (q) { return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:3px" title="' + esc(q[0]) + '"><div style="display:flex;gap:2px;align-items:flex-end;height:100%;width:100%;justify-content:center"><div style="width:40%;max-width:16px;background:var(--ok);border-radius:4px 4px 0 0;height:' + Math.max(2, q[1] * 100 / mxv) + '%"></div><div style="width:40%;max-width:16px;background:var(--bad);border-radius:4px 4px 0 0;height:' + Math.max(2, q[2] * 100 / mxv) + '%"></div></div><small class="muted" style="font-size:10px;white-space:nowrap">' + esc(q[0].split(' ')[0]) + '</small></div>'; }).join('') + '</div><div class="bar"><span class="pill g">دریافتِ فیس</span><span class="pill r">مصارف</span></div>';
        } else if (RQ.tab === 'gate') {
            var f = RQ.from || E.addDays(E.today(), -6), t = RQ.to || E.today();
            title = 'ورود و خروج از ' + E.jdate(f) + ' تا ' + E.jdate(t);
            ctl = '<input class="in" id="r-f" value="' + E.jdate(f) + '" style="width:120px" dir="ltr"><span class="muted">تا</span><input class="in" id="r-t" value="' + E.jdate(t) + '" style="width:120px" dir="ltr"><select class="in" id="r-c">' + classOpts(RQ.gc || '', 'همه') + '</select>';
            head = ['تاریخ', 'نام', 'صنف / وظیفه', 'ورود', 'خروج'];
            var by = {};
            DB.all('gate').forEach(function (g) { if (g.date < f || g.date > t) return; var k = g.date + '|' + g.pid; var x2 = by[k] || (by[k] = { date: g.date, pid: g.pid, kind: g.kind, in: '', out: '' }); if (g.type === 'in' && (!x2.in || g.time < x2.in)) x2.in = g.time; if (g.type === 'out' && (!x2.out || g.time > x2.out)) x2.out = g.time; });
            rows = Object.keys(by).map(function (k) { return by[k]; }).map(function (x2) { var p = x2.kind === 'staff' ? DB.get('staff', x2.pid) : DB.get('students', x2.pid); if (!p || (RQ.gc && p.classId !== RQ.gc)) return null; return [x2.date, p.name, x2.kind === 'staff' ? (p.role || 'کارمند') : D.clsName(p.classId), x2.in, x2.out]; }).filter(Boolean).sort(function (a, b) { return a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : String(a[1]).localeCompare(String(b[1]), 'fa'); }).map(function (q) { q[0] = E.jdate(q[0]); return q; });
        }
        var isMoney = { fees: [2, 3, 4], fin: [1, 2, 3] }[RQ.tab] || [];
        var cell = function (c, i) { return typeof c === 'number' ? (isMoney.indexOf(i) !== -1 ? money(c) : fa(c)) : /^\d{1,2}:\d{2}$/.test(String(c)) ? fa(c) : esc(c); };
        var table = rows.length ? '<div class="tw"><table class="t"><thead><tr>' + head.map(function (h, i) { return '<th' + (i ? ' class="num"' : '') + '>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (q) { return '<tr>' + q.map(function (c, i) { var colr = RQ.tab === 'att' && c === 'غ' ? ' style="color:var(--bad);font-weight:700"' : RQ.tab === 'att' && c === 'ت' ? ' style="color:var(--warn)"' : ''; return '<td' + (i ? ' class="num"' : '') + colr + '>' + cell(c, i) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' : '';
        el.innerHTML = '<div class="tabs">' + tabs.map(function (t) { return '<button data-t="' + t[0] + '" class="' + (RQ.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' +
            '<div class="card"><div class="bar">' + ctl + '<span class="sp"></span><button class="btn" id="r-csv"><i class="fas fa-file-csv"></i>اکسل</button><button class="btn" id="r-prt"><i class="fas fa-print"></i>چاپ</button></div><h3>' + esc(title) + '</h3>' + html + (html && RQ.tab !== 'fin' ? '' : table || (html ? '' : H.empty('fa-chart-column', 'اطلاعاتی برای نمایش نیست.'))) + '</div>';
        $$('.tabs button', el).forEach(function (b) { b.onclick = function () { RQ.tab = b.getAttribute('data-t'); UI.refresh(); }; });
        var c = $('#r-c', el); if (c) c.onchange = function () { if (RQ.tab === 'gate') RQ.gc = this.value; else RQ.classId = this.value; UI.refresh(); };
        var m2 = $('#r-m', el); if (m2) m2.onchange = function () { RQ.month = this.value; UI.refresh(); };
        var x3 = $('#r-x', el); if (x3) x3.onchange = function () { RQ.exam = this.value; UI.refresh(); };
        ['r-f', 'r-t'].forEach(function (id) { var i2 = $('#' + id, el); if (i2) i2.onchange = function () { var v = E.parseJ(this.value); if (!v) { toast('تاریخ را به شکلِ ۱۴۰۵/۰۱/۱۵ بنویسید.', true); return; } RQ[id === 'r-f' ? 'from' : 'to'] = v; UI.refresh(); }; });
        $('#r-csv', el).onclick = function () { H.saveFile('report-' + RQ.tab + '-' + E.today() + '.csv', H.csv([head].concat(rows)), 'text/csv'); };
        $('#r-prt', el).onclick = function () { H.printHTML(title, '<table><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>' + rows.map(function (q) { return '<tr>' + q.map(function (c2, i) { return '<td' + (i ? ' class="c"' : '') + '>' + cell(c2, i) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'); };
    } });

    // ═════════════ تنظیمات ═════════════
    var STAB = 'school';
    UI.reg('settings', { title: 'تنظیمات', noAuto: true, onChange: function () {}, render: function (el, arg) {
        if (arg && arg.tab) STAB = arg.tab;
        var st = D.settings(), S = Auth.session(), owner = Auth.isOwner();
        var tabs = [['school', 'مکتب'], ['att', 'حاضری و ساعت‌ها'], ['wa', 'واتساپ'], ['data', 'پشتیبان و اطلاعات'], ['acc', 'حساب']];
        var h = '<div class="tabs">' + tabs.map(function (t) { return '<button data-t="' + t[0] + '" class="' + (STAB === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div class="card">';
        if (STAB === 'school') {
            h += '<div class="fg"><div><label>نامِ مکتب یا مرکزِ آموزشی</label><input class="in" id="st-name" value="' + esc(st.name) + '"></div><div><label>شمارهٔ تماس</label><input class="in" id="st-phone" dir="ltr" value="' + esc(st.phone) + '"></div>' +
                '<div class="full"><label>آدرس</label><input class="in" id="st-addr" value="' + esc(st.address) + '"></div><div><label>سالِ تعلیمی</label><input class="in" id="st-year" value="' + esc(st.year) + '" placeholder="مثلاً ۱۴۰۵"></div><div><label>واحدِ پول</label><input class="in" id="st-cur" value="' + esc(st.currency) + '"></div>' +
                '<div class="full"><label>نشان (لوگو)</label><div class="bar" style="margin:0">' + (st.logo ? '<img src="' + esc(st.logo) + '" style="width:54px;height:54px;object-fit:contain;border-radius:8px;border:1px solid var(--line)">' : '') + '<input type="file" accept="image/*" id="st-logo">' + (st.logo ? '<button class="btn sm" id="st-lx">حذف</button>' : '') + '</div></div></div>' +
                '<div class="bar" style="margin-top:14px"><button class="btn pri" id="st-save">ذخیره</button></div>';
        } else if (STAB === 'att') {
            var days = st.days || [6, 0, 1, 2, 3];
            h += '<div class="fg"><div><label>شروعِ درس</label><input class="in" type="time" id="st-start" value="' + esc(st.startTime) + '"></div><div><label>تأخیر پس از ساعتِ</label><input class="in" type="time" id="st-late" value="' + esc(st.lateAfter) + '"></div>' +
                '<div><label>ختمِ درس</label><input class="in" type="time" id="st-end" value="' + esc(st.endTime) + '"></div><div><label>تعدادِ ساعت‌های درسی در روز</label><input class="in" id="st-per" inputmode="numeric" value="' + esc(st.periods) + '"></div></div>' +
                '<label class="fl">روزهای درسی</label><div class="bar">' + [6, 0, 1, 2, 3, 4, 5].map(function (d) { return '<label class="chk" style="margin:0 0 0 10px"><input type="checkbox" class="st-day" value="' + d + '"' + (days.indexOf(d) !== -1 ? ' checked' : '') + '>' + ({ 6: 'شنبه', 0: 'یک‌شنبه', 1: 'دوشنبه', 2: 'سه‌شنبه', 3: 'چهارشنبه', 4: 'پنجشنبه', 5: 'جمعه' })[d] + '</label>'; }).join('') + '</div>' +
                '<p class="muted" style="line-height:2">ورود پس از «تأخیر پس از ساعتِ» با نشانِ «تأخیر» ثبت می‌شود.</p><div class="bar"><button class="btn pri" id="st-save">ذخیره</button></div>';
        } else if (STAB === 'wa') {
            var ws = WA.status || {}, mode = E.lget('wa_mode') || 'auto';
            h += '<h3><i class="fab fa-whatsapp" style="color:#16a34a"></i>چه پیام‌هایی به والدین برود</h3>' +
                [['notifyIn', 'ورودِ فرزند به مکتب'], ['notifyOut', 'خروجِ فرزند از مکتب'], ['notifyLate', 'تأخیر (به‌جای پیامِ ورود)'], ['notifyAbsent', 'غیرحاضری (با دکمه در حاضریِ صنف)']].map(function (x) { return '<label class="chk"><input type="checkbox" class="st-n" data-k="' + x[0] + '"' + (st[x[0]] ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join('') +
                '<h3 style="margin-top:16px">متنِ پیام‌ها</h3><p class="muted" style="margin:0 0 6px;line-height:2">این کلمه‌ها خودکار جای‌گذاری می‌شوند: {student} نامِ متعلم، {guardian} نامِ سرپرست، {class} صنف، {time} ساعت، {date} تاریخ، {school} نامِ مکتب، {amount} مبلغ، {currency} واحدِ پول.</p>' +
                [['tplIn', 'ورود'], ['tplOut', 'خروج'], ['tplLate', 'تأخیر'], ['tplAbsent', 'غیرحاضری'], ['tplFee', 'یادآوریِ فیس'], ['tplResult', 'نتیجهٔ امتحان (+ {exam} {total} {max} {percent} {grade})']].map(function (x) { return '<label class="fl">' + x[1] + '</label><textarea class="in st-tpl" data-k="' + x[0] + '" rows="2">' + esc(st[x[0]]) + '</textarea>'; }).join('') +
                '<div class="bar" style="margin-top:10px"><button class="btn pri" id="st-save">ذخیرهٔ پیام‌ها</button></div></div><div class="card">' +
                '<h3><i class="fas fa-paper-plane"></i>روشِ ارسال</h3>' +
                '<label class="chk"><input type="radio" name="wm" value="manual"' + (mode === 'manual' || !ws.enabled ? ' checked' : '') + '> با برنامهٔ واتساپِ همین دستگاه (برای هر پیام، واتساپ باز می‌شود و شما «ارسال» را می‌زنید)</label>' +
                '<label class="chk"><input type="radio" name="wm" value="auto"' + (mode !== 'manual' && ws.enabled ? ' checked' : '') + (S ? '' : ' disabled') + '> خودکار از شمارهٔ رسمیِ واتساپِ مکتب (WhatsApp Business)</label>' +
                (!S ? '<p class="muted">ارسالِ خودکار پس از ساختِ حساب فعال می‌شود.</p>' : !owner ? '<p class="muted">تنظیمِ ارسالِ خودکار فقط از حسابِ مالکِ مکتب ممکن است.</p>' :
                '<div id="wa-cfg"' + (mode !== 'manual' && ws.enabled ? '' : ' hidden') + '><p class="muted" style="line-height:2">برای ارسالِ خودکار، شمارهٔ واتساپِ بیزنسِ مکتب را در «WhatsApp Manager» متا ثبت کنید و این دو مورد را از همان‌جا بنویسید. توکن فقط روی سرورِ امن ذخیره می‌شود و دوباره نشان داده نمی‌شود.' +
                    (ws.has_token ? ' <span class="pill g">توکن ثبت شده است</span>' : '') + '</p>' +
                '<div class="fg"><div><label>شناسهٔ شماره (Phone number ID)</label><input class="in" id="wa-pid" dir="ltr" value="' + esc(ws.phone_number_id || '') + '"></div><div><label>توکنِ دسترسی' + (ws.has_token ? ' (خالی = همان قبلی)' : '') + '</label><input class="in" id="wa-tok" type="password" dir="ltr" autocomplete="off"></div>' +
                '<div><label>نامِ قالبِ پیام (اختیاری)</label><input class="in" id="wa-tpl" dir="ltr" value="' + esc(ws.template || '') + '" placeholder="school_notice"></div><div><label>زبانِ قالب</label><input class="in" id="wa-lang" dir="ltr" value="' + esc(ws.lang || 'fa') + '"></div></div>' +
                '<p class="muted" style="line-height:2">اگر والدین در ۲۴ ساعتِ گذشته به مکتب پیام نداده باشند، واتساپ فقط «قالبِ تأییدشده» را می‌فرستد. یک قالب با یک جای‌خالی بسازید، مثلاً: «اطلاعیهٔ مکتب: {{1}}» و نامش را این‌جا بنویسید؛ متنِ کاملِ هر پیام در همان جای‌خالی گذاشته می‌شود.</p></div>' +
                '<div class="bar"><button class="btn pri" id="wa-save">ذخیرهٔ روشِ ارسال</button><button class="btn" id="wa-test"' + (ws.enabled ? '' : ' hidden') + '>آزمایشِ اتصال</button><span class="muted" id="wa-msg"></span></div>');
        } else if (STAB === 'data') {
            h += '<h3><i class="fas fa-download"></i>پشتیبان</h3><p class="muted" style="line-height:2;margin:0 0 8px">همهٔ اطلاعاتِ مکتب در یک فایلِ JSON. با «واردکردن» دوباره برمی‌گردد (اطلاعاتِ فعلی پاک نمی‌شود؛ مواردِ هم‌نام به‌روز می‌شوند).' + (S ? ' اطلاعات روی سرور هم همگام است.' : '') + '</p>' +
                '<div class="bar"><button class="btn pri" id="dt-exp"><i class="fas fa-download"></i>دانلودِ پشتیبان (JSON)</button><label class="btn"><i class="fas fa-upload"></i>واردکردنِ پشتیبان<input type="file" accept=".json,application/json" id="dt-imp" hidden></label></div>' +
                '<h3 style="margin-top:16px"><i class="fas fa-clock-rotate-left"></i>پشتیبان‌های خودکارِ همین دستگاه</h3><div id="dt-bak" class="list"><span class="muted">…</span></div><div id="dt-guest"></div>';
        } else if (STAB === 'acc') {
            var L = (S && S.license) || {};
            h += S ? '<div class="list"><div class="li"><span class="muted" style="width:140px">ایمیل</span><div class="sp ph">' + esc(S.email) + '</div></div><div class="li"><span class="muted" style="width:140px">نقش</span><div class="sp">' + (S.role === 'owner' ? 'مالک' : esc(S.role)) + '</div></div>' +
                '<div class="li"><span class="muted" style="width:140px">کدِ فعال‌سازی</span><div class="sp">' + (L.active === false ? '<span class="pill r">غیرفعال</span>' : L.expired ? '<span class="pill r">ختم شده</span>' : '<span class="pill g">فعال</span>') + (L.expires_at ? ' تا ' + E.jdate(L.expires_at) : L.mode === 'offline' ? ' دائمی' : '') + (L.max_devices ? ' · ' + fa(L.max_devices) + ' دستگاه' : '') + '</div></div>' +
                '<div class="li"><span class="muted" style="width:140px">آخرین همگام‌سازی</span><div class="sp">' + (E.Sync.last ? E.fmtTs(E.Sync.last) : '—') + '</div></div></div>' +
                '<div class="bar" style="margin-top:12px"><button class="btn" id="ac-renew">کدِ فعال‌سازیِ تازه</button><button class="btn" id="ac-sync"><i class="fas fa-rotate"></i>همگام‌سازیِ کامل</button></div>'
                : '<p>حالتِ مهمان: ' + fa(Auth.guestDaysLeft()) + ' روز باقی‌مانده. اطلاعات فقط روی همین دستگاه است.</p><button class="btn pri" id="ac-reg">ساختِ حساب با کدِ فعال‌سازی</button>';
        }
        h += '</div>';
        el.innerHTML = h;
        $$('.tabs button', el).forEach(function (b) { b.onclick = function () { STAB = b.getAttribute('data-t'); UI.refresh(); }; });
        var save = $('#st-save', el);
        if (save) save.onclick = function () {
            if (H.ro() || H.ownerOnly()) return;
            var o = {};
            if (STAB === 'school') { o = { name: val({ $: function (s) { return $(s, el); } }, 'st-name'), phone: $('#st-phone', el).value.trim(), address: $('#st-addr', el).value.trim(), year: $('#st-year', el).value.trim(), currency: $('#st-cur', el).value.trim() }; }
            else if (STAB === 'att') { o = { startTime: $('#st-start', el).value, lateAfter: $('#st-late', el).value, endTime: $('#st-end', el).value, periods: Math.max(1, Math.min(12, E.num($('#st-per', el).value) || 6)), days: $$('.st-day', el).filter(function (c) { return c.checked; }).map(function (c) { return +c.value; }) }; }
            else if (STAB === 'wa') { $$('.st-n', el).forEach(function (c) { o[c.getAttribute('data-k')] = c.checked; }); $$('.st-tpl', el).forEach(function (t) { o[t.getAttribute('data-k')] = t.value.trim() || UI.d.DEF[t.getAttribute('data-k')]; }); }
            D.saveSettings(o); toast('ذخیره شد.');
            var n = document.getElementById('e-sname'); if (n && o.name) n.textContent = o.name;
        };
        var lg = $('#st-logo', el); if (lg) lg.onchange = function () { if (H.ro() || H.ownerOnly()) return; var f = this.files[0]; if (f) UI.resizeImg(f, 256).then(function (u) { D.saveSettings({ logo: u }); UI.refresh(); }); };
        var lx = $('#st-lx', el); if (lx) lx.onclick = function () { if (H.ro()) return; D.saveSettings({ logo: '' }); UI.refresh(); };
        if (STAB === 'wa') {
            $$('input[name=wm]', el).forEach(function (r) { r.onchange = function () { var c = $('#wa-cfg', el); if (c) c.hidden = r.value !== 'auto'; }; });
            var ws2 = $('#wa-save', el);
            if (ws2) ws2.onclick = function () {
                var m = ($$('input[name=wm]', el).filter(function (r) { return r.checked; })[0] || {}).value || 'manual';
                E.lset('wa_mode', m);
                if (m === 'manual') { if (!(WA.status && WA.status.enabled)) { toast('ذخیره شد.'); UI.refresh(); return; } }
                var p = { enabled: m === 'auto', phone_number_id: $('#wa-pid', el).value.trim(), template: $('#wa-tpl', el).value.trim(), lang: $('#wa-lang', el).value.trim() || 'fa' };
                var tok = $('#wa-tok', el).value.trim(); if (tok) p.token = tok;
                if (m === 'auto' && (!p.phone_number_id || (!tok && !(WA.status && WA.status.has_token)))) { $('#wa-msg', el).textContent = 'شناسهٔ شماره و توکن لازم است.'; return; }
                $('#wa-msg', el).textContent = 'در حالِ ذخیره…';
                E.rpc('apex_wa_config_set', { p_ws: S.workspaceId, p: p }).then(function (j) {
                    if (!j || !j.ok) throw new Error(j && j.error === 'owner_only' ? 'فقط مالکِ مکتب' : 'ذخیره نشد');
                    return WA.refresh();
                }).then(function () { toast('ذخیره شد.'); UI.refresh(); }, function (e) { $('#wa-msg', el).textContent = e.message; });
            };
            var wt = $('#wa-test', el);
            if (wt) wt.onclick = function () {
                $('#wa-msg', el).textContent = 'در حالِ آزمایش…';
                E.fn('apex-wa', { workspace_id: S.workspaceId, test: true }).then(function (j) { $('#wa-msg', el).textContent = j && j.ok ? 'اتصال درست است.' : 'تنظیم کامل نیست.'; }, function (e) { $('#wa-msg', el).textContent = e.status === 409 ? 'ارسالِ خودکار هنوز کامل تنظیم نشده است.' : 'آزمایش ناموفق: ' + e.message; });
            };
        }
        if (STAB === 'data') {
            $('#dt-exp', el).onclick = function () { H.saveFile('APEX-education-' + E.today() + '.json', JSON.stringify(DB.exportObj(), null, 1), 'application/json'); };
            $('#dt-imp', el).onchange = function () {
                if (H.ro()) return; var f = this.files[0]; if (!f) return; var fr = new FileReader();
                fr.onload = function () { try { var o = JSON.parse(fr.result); ask('اطلاعاتِ فایل (' + fa(Object.keys(o.data || {}).reduce(function (s, k) { return s + (o.data[k] || []).length; }, 0)) + ' مورد) وارد شود؟ اطلاعاتِ فعلی پاک نمی‌شود.', 'واردکردن').then(function (ok) { if (ok) { var n = DB.importObj(o); toast(fa(n) + ' مورد وارد شد.'); } }); } catch (e) { toast('این فایل پشتیبانِ اپیکس ایجوکیشن نیست.', true); } };
                fr.readAsText(f);
            };
            E.backups().then(function (l) {
                var b = $('#dt-bak', el); if (!b) return;
                b.innerHTML = l.length ? l.map(function (x) { return '<div class="li"><i class="fas fa-file-zipper muted"></i><div class="sp"><b>' + E.weekday(x.day) + ' ' + E.jdate(x.day) + '</b><small>' + fa(Math.round(x.json.length / 1024)) + ' کیلوبایت</small></div><button class="btn sm" data-b="' + esc(x.id) + '">دانلود</button></div>'; }).join('') : '<span class="muted">هنوز پشتیبانِ خودکاری ساخته نشده است (روزانه ساخته می‌شود).</span>';
                $$('[data-b]', b).forEach(function (btn) { btn.onclick = function () { var x = l.filter(function (q) { return q.id === btn.getAttribute('data-b'); })[0]; if (x) H.saveFile('APEX-education-auto-' + x.day + '.json', x.json, 'application/json'); }; });
            });
            if (S && S.workspaceId) DB.scopeCount('guest').then(function (n) {
                var g = $('#dt-guest', el); if (!g || !n) return;
                g.innerHTML = '<h3 style="margin-top:16px"><i class="fas fa-user-clock"></i>اطلاعاتِ دورهٔ مهمانی</h3><p class="muted">روی این دستگاه ' + fa(n) + ' موردِ ثبت‌شده در حالتِ مهمان هست.</p><button class="btn" id="dt-g">انتقال به حسابِ مکتب</button>';
                $('#dt-g', g).onclick = function () { if (H.ro()) return; ask('اطلاعاتِ دورهٔ مهمانی به همین مکتب اضافه شود؟ (مواردِ موجود تغییر نمی‌کنند)', 'انتقال').then(function (ok) { if (ok) DB.copyFrom('guest').then(function (k) { toast(fa(k) + ' مورد منتقل شد.'); }); }); };
            });
        }
        if (STAB === 'acc') {
            var rn = $('#ac-renew', el); if (rn) rn.onclick = function () { var b = document.querySelector('[data-renew]'); if (b) b.click(); else UI.renew && UI.renew(); };
            var sy = $('#ac-sync', el); if (sy) sy.onclick = function () { E.lset('cursor:' + S.workspaceId, null); E.Sync.run().then(function () { toast(E.Sync.state === 'ok' ? 'همگام‌سازیِ کامل انجام شد.' : 'همگام‌سازی ممکن نشد.', E.Sync.state !== 'ok'); UI.refresh(); }); };
            var rg = $('#ac-reg', el); if (rg) rg.onclick = function () { if (E.A.openAuth) E.A.openAuth({ tab: 'register', module: 'education', guest: true }); };
        }
    } });
})();
