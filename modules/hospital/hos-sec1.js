/* APEX HOSPITAL — داشبورد، مریضان، نوبت‌ها و معاینه، بخش‌ها، داکتران و کارمندان، بستر، عملیات */
(function () {
    'use strict';
    var E = window.HOS, UI = window.HOSUI; if (!E || !UI) return;
    var DB = E.DB, Auth = E.Auth, WA = E.WA, esc = E.esc, fa = E.fa, money = E.money, H = UI.h, D = UI.d;
    var $ = H.$, $$ = H.$$, toast = H.toast, dlg = H.dlg, ask = H.ask, opt = H.opt, val = H.val;
    function cur() { return esc(D.settings().currency || ''); }
    UI.cur = cur;

    // ── انتخاب‌گرها ──
    function patPicker(id, sel) {
        var l = D.patients(); if (sel && !l.some(function (p) { return p.id === sel; })) { var p0 = D.pat(sel); if (p0) l.unshift(p0); }
        return '<div class="bar" style="margin:0;gap:6px"><input class="in" id="' + id + '-q" placeholder="جستجوی نام، شمارهٔ پرونده یا تلفن…" autocomplete="off" style="flex:1"><button type="button" class="btn sm" id="' + id + '-new" title="مریضِ جدید"><i class="fas fa-user-plus"></i>جدید</button></div>' +
            '<select class="in" id="' + id + '" size="5" style="margin-top:6px;height:auto">' + l.map(function (p) { return '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.name + (p.father ? ' ولد/بنت ' + p.father : '') + ' — ' + (p.mrn || '') + (p.phone ? ' — ' + p.phone : '')) + '</option>'; }).join('') + '</select>';
    }
    function bindPat(d, id, onPick) {
        var q = d.$('#' + id + '-q'), s = d.$('#' + id), nb = d.$('#' + id + '-new');
        q.oninput = function () { var v = E.en(q.value.trim()).toUpperCase(); [].forEach.call(s.options, function (o) { o.hidden = v && E.en(o.textContent).toUpperCase().indexOf(v) === -1; }); var f = [].filter.call(s.options, function (o) { return !o.hidden; })[0]; if (f) { s.value = f.value; onPick && onPick(f.value); } };
        s.onchange = function () { onPick && onPick(s.value); };
        if (nb) nb.onclick = function () { patForm(null, function (p) { var o = document.createElement('option'); o.value = p.id; o.textContent = p.name + ' — ' + p.mrn; s.insertBefore(o, s.firstChild); s.value = p.id; q.value = ''; [].forEach.call(s.options, function (x) { x.hidden = false; }); onPick && onPick(p.id); }); };
        if (s.value && onPick) onPick(s.value);
    }
    UI.patPicker = patPicker; UI.bindPat = bindPat;
    function depOpts(sel, empty, kind) { return opt(D.deps().filter(function (d) { return !kind || d.kind === kind; }).map(function (d) { return { v: d.id, l: d.name }; }), sel, empty); }
    function docOpts(sel, depId, empty) { return opt(D.doctors(depId).map(function (s) { return { v: s.id, l: s.name + (s.spec ? ' — ' + s.spec : '') }; }), sel, empty == null ? 'بدونِ داکترِ مشخص' : empty); }
    UI.depOpts = depOpts; UI.docOpts = docOpts;
    function payChk(id, on, label) { return '<label class="chk"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '> ' + (label || 'پول همین حالا دریافت شد') + '</label>'; }
    UI.payChk = payChk;
    function stPill(c, t) { return '<span class="pill ' + c + '">' + t + '</span>'; }
    UI.stPill = stPill;

    // ═════════════ داشبورد ═════════════
    UI.reg('dash', { title: 'صفحه اصلی', render: function (el) {
        var t = E.today(), set = D.settings(), mk = E.monthKey(t), r = E.monthRange(mk);
        var vis = DB.all('visits').filter(function (v) { return v.date === t && v.status !== 'cancel'; });
        var wait = vis.filter(function (v) { return v.status === 'wait' || v.status === 'in'; }).length, done = vis.filter(function (v) { return v.status === 'done'; }).length;
        var bi = D.bedsInfo(), labP = DB.all('labs').filter(function (x) { return x.status !== 'done'; }).length, radP = DB.all('rads').filter(function (x) { return x.status !== 'done'; }).length;
        var todayIn = 0, monIn = 0, monExp = 0; DB.all('pays').forEach(function (p) { var a = +p.amount || 0; if (p.date === t) todayIn += a; if (p.date >= r[0] && p.date <= r[1]) monIn += a; });
        DB.all('exp').forEach(function (x) { if (x.date >= r[0] && x.date <= r[1]) monExp += +x.amount || 0; });
        var bal = D.balances(), due = 0, dueN = 0; Object.keys(bal).forEach(function (k) { if (bal[k] > 0.009) { due += bal[k]; dueN++; } });
        var stk = D.stocks(), low = 0, expS = 0, lim = E.addDays(t, 60); D.drugs().forEach(function (d) { if ((stk[d.id] || 0) <= (+d.min || 0)) low++; if (d.expiry && d.expiry <= lim && (stk[d.id] || 0) > 0) expS++; });
        var ops = DB.all('ops').filter(function (o) { return o.status === 'plan' && o.date === t; }).length;
        var pend = DB.all('walog').filter(function (m) { return m.status === 'pending' || m.status === 'failed'; }).length;
        var kv = function (l, v, c, sm) { return '<div class="r"><span>' + l + '</span><b class="' + (c || '') + '">' + v + (sm ? '<small>' + sm + '</small>' : '') + '</b></div>'; };
        var QA = [['pat', 'fa-user-plus', 'مریض جدید', 'c3'], ['visit', 'fa-ticket', 'نوبت جدید', 'c1'], ['lab', 'fa-flask', 'معاینهٔ لابراتوار', 'c6'], ['rad', 'fa-x-ray', 'رادیولوژی', 'c2'],
            ['sale', 'fa-pills', 'فروش دوا', 'c5'], ['admit', 'fa-bed-pulse', 'بستر کردن', 'c8'], ['pay', 'fa-money-bill-wave', 'دریافت پول', 'c4'], ['wa', 'fa-whatsapp', 'پیام‌های واتساپ', 'c7']];
        var qa = QA.map(function (q) { return '<button data-qa="' + q[0] + '"><span class="qi ' + q[3] + '"><i class="' + (q[0] === 'wa' ? 'fab ' : 'fas ') + q[1] + '"></i>' + (q[0] === 'wa' && pend ? '<span class="qd" style="background:#ef4444">' + fa(Math.min(pend, 9)) + '</span>' : '') + '</span>' + q[2] + '</button>'; }).join('');
        // ۷ روزِ گذشته: مراجعین
        var days = []; for (var i = 6; i >= 0; i--) days.push(E.addDays(t, -i));
        var byDay = {}; DB.all('visits').forEach(function (v) { if (v.status !== 'cancel' && days.indexOf(v.date) !== -1) byDay[v.date] = (byDay[v.date] || 0) + 1; });
        var mx = Math.max.apply(null, days.map(function (d) { return byDay[d] || 0; }).concat([1]));
        var chart = '<div class="dchart" style="display:flex;align-items:flex-end;gap:8px;height:150px;padding:8px 4px 0">' + days.map(function (d) {
            var v = byDay[d] || 0;
            return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end" title="' + E.jdate(d) + '"><small class="muted" style="font-size:10.5px">' + (v ? fa(v) : '') + '</small><div style="width:100%;max-width:30px;border-radius:7px 7px 3px 3px;background:' + (v ? 'var(--org)' : 'var(--soft)') + ';height:' + (v ? Math.max(6, v * 100 / mx) : 5) + '%"></div><small class="muted" style="font-size:10.5px;white-space:nowrap">' + E.weekday(d) + '</small></div>';
        }).join('') + '</div>';
        var depCards = D.deps().filter(function (d) { return d.kind === 'clinic'; }).map(function (d) {
            var n = 0, w = 0; vis.forEach(function (v) { if (v.depId === d.id) { n++; if (v.status === 'wait' || v.status === 'in') w++; } });
            return '<button data-dep="' + d.id + '"><i class="fas ' + esc(d.icon || 'fa-stethoscope') + '" style="color:var(--org)"></i>' + esc(d.name) + '<small class="muted" style="margin-inline-start:auto">' + fa(n) + (w ? ' · ' + fa(w) + ' منتظر' : '') + '</small></button>';
        }).join('');
        var feed = vis.slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }).slice(0, 6).map(function (v) {
            var p = D.pat(v.pid); if (!p) return '';
            var c = v.status === 'done' ? 'var(--ok)' : v.status === 'in' ? 'var(--blue)' : 'var(--warn)';
            return '<div class="it" data-visit="' + v.id + '" style="cursor:pointer"><span class="bar4" style="background:' + c + '"></span><span class="ic qi c1" style="width:30px;height:30px;font-size:12px"><b>' + fa(v.token || '') + '</b></span>' +
                '<div class="tx"><b>' + esc(p.name) + '</b><small>' + esc(D.depName(v.depId)) + (v.docId ? ' · ' + esc(D.docName(v.docId)) : '') + '</small></div><div class="vl">' + fa(v.time || '') + '<small>' + VST[v.status] + '</small></div></div>';
        }).join('');
        var LISTS = [['patients', 'fa-hospital-user', 'لیست مریضان', '#2563eb'], ['opd', 'fa-ticket', 'لیست نوبت‌ها', '#c2410c'], ['deps', 'fa-sitemap', 'بخش‌های شفاخانه', '#16a34a'], ['doctors', 'fa-user-doctor', 'داکتران و کارمندان', '#7c3aed'],
            ['lab', 'fa-flask', 'لابراتوار', '#0369a1'], ['rad', 'fa-x-ray', 'رادیولوژی', '#be185d'], ['pharm', 'fa-pills', 'دواخانه', '#a16207'], ['ipd', 'fa-bed-pulse', 'بستر و وارد‌ها', '#dc2626'],
            ['ops', 'fa-syringe', 'عملیات جراحی', '#0f766e'], ['fin', 'fa-file-invoice-dollar', 'بل‌ها و دریافت‌ها', '#ea580c'], ['exp', 'fa-receipt', 'مصارف و معاشات', '#64748b'], ['services', 'fa-tags', 'نرخ‌نامهٔ خدمات', '#0891b2']];
        var lists = LISTS.map(function (l) { return '<button data-go="' + l[0] + '"><i class="fas ' + l[1] + '" style="color:' + l[3] + '"></i>' + l[2] + '</button>'; }).join('');
        var c = cur();
        el.innerHTML = UI.topbar() + '<div class="e-body e-dash"><div id="e-banner"></div>' +
            '<div class="dash-grid"><div class="dash-col">' +
            '<div class="biz-row">' + (set.logo ? '<span class="bi lg" style="background-image:url(' + esc(set.logo) + ')"></span>' : '<span class="bi"><i class="fas fa-hospital"></i></span>') + '<b>' + esc(set.name || (Auth.session() && Auth.session().wsName) || 'شفاخانهٔ من') + '</b></div>' +
            '<div class="card"><h3>وضعیتِ امروز<span class="sp"></span><small class="muted" style="font-weight:600">' + E.weekday(t) + ' ' + E.jlong(t) + '</small></h3><div class="kv">' +
            kv('مراجعینِ امروز', fa(vis.length)) + kv('در انتظارِ داکتر', fa(wait), wait ? 'o' : '') + kv('معاینه‌شده', fa(done), 'g') + kv('بستر (اشغال / مجموع)', fa(bi.used) + ' / ' + fa(bi.total)) +
            kv('لابراتوار در انتظار', fa(labP), labP ? 'o' : '') + kv('رادیولوژی در انتظار', fa(radP), radP ? 'o' : '') + kv('عملیاتِ امروز', fa(ops)) + '</div></div>' +
            '<div class="card"><h3>وضعیتِ مالی<span class="sp"></span><small class="muted" style="font-weight:600">' + E.monthName(mk) + '</small></h3><div class="kv">' +
            kv('دریافتِ امروز', money(todayIn), 'g', c) + kv('دریافتِ ماه', money(monIn), 'g', c) + kv('مصارفِ ماه', money(monExp), '', c) + kv('خالصِ ماه', money(monIn - monExp), monIn - monExp >= 0 ? 'g' : 'rd', c) +
            kv('باقی‌داران (' + fa(dueN) + ' نفر)', money(due), due ? 'rd' : '', c) + '</div></div>' +
            ((low || expS) ? '<div class="card" style="border-color:#fed7aa"><h3><i class="fas fa-triangle-exclamation" style="color:var(--warn)"></i>هشدارِ دواخانه</h3><div class="kv">' + kv('کم یا ختم‌شده', fa(low), low ? 'rd' : '') + kv('نزدیکِ تاریخِ انقضا (۶۰ روز)', fa(expS), expS ? 'o' : '') + '</div><button class="btn sm" data-go="pharm" style="margin-top:8px">دیدنِ دواخانه</button></div>' : '') +
            '</div>' +
            '<div class="dash-col"><div style="position:relative"><div class="gsearch" style="margin:0"><i class="fas fa-magnifying-glass"></i><input id="d-q" placeholder="جستجو روی تمام بخش ها" autocomplete="off"></div><div id="d-res" class="gres-pop" hidden style="top:50px"></div></div>' +
            '<div class="card"><h3>دسترسی سریع/روزنامچه</h3><div class="qa">' + qa + '</div></div>' +
            '<div class="card dc-chart"><h3>مراجعینِ هفت روزِ اخیر</h3>' + chart + '</div>' +
            '<div class="card dc-deps"><h3>بخش‌ها (امروز)<span class="sp"></span><button class="lnk" data-go="deps">مدیریتِ بخش‌ها</button></h3><div class="lists">' + (depCards || H.empty('fa-sitemap', 'هنوز بخشی ثبت نشده است')) + '</div></div></div>' +
            '<div class="dash-col"><div class="card dc-feed"><h3>آخرین نوبت‌ها<span class="sp"></span><button class="lnk" data-go="opd">مشاهده همه</button></h3><div class="feed">' + (feed || H.empty('fa-ticket', 'امروز هنوز نوبتی ثبت نشده')) + '</div></div>' +
            '<div class="card"><h3>لیست ها</h3><div class="lists">' + lists + '</div></div></div></div></div>';
        UI.bindTop(el);
        $$('[data-go]', el).forEach(function (b) { b.onclick = function () { UI.go(b.getAttribute('data-go')); }; });
        $$('[data-dep]', el).forEach(function (b) { b.onclick = function () { UI.go('opd', { dep: b.getAttribute('data-dep'), date: E.today() }); }; });
        $$('[data-visit]', el).forEach(function (b) { b.onclick = function () { var v = DB.get('visits', b.getAttribute('data-visit')); if (v) UI.kmenu(b, visitMenu(v)); }; });
        $$('[data-qa]', el).forEach(function (b) { b.onclick = function () {
            var q = b.getAttribute('data-qa');
            if (q === 'pat') patForm();
            else if (q === 'visit') visitForm();
            else if (q === 'lab') UI.labForm && UI.labForm();
            else if (q === 'rad') UI.radForm && UI.radForm();
            else if (q === 'sale') UI.saleForm && UI.saleForm();
            else if (q === 'admit') admitForm();
            else if (q === 'pay') UI.payForm && UI.payForm();
            else UI.go(q);
        }; });
        var q = $('#d-q', el), res = $('#d-res', el);
        q.oninput = function () {
            var v = E.en(q.value.trim()).toUpperCase(); if (!v) { res.hidden = true; return; }
            var m = function (x) { return x && E.en(String(x)).toUpperCase().indexOf(v) !== -1; };
            var out = [];
            D.patients(true).forEach(function (p) { if (m(p.name) || m(p.mrn) || m(p.phone) || m(p.father)) out.push(['p', p.id, p.name, 'مریض · پرونده ' + fa(p.mrn || '') + (p.phone ? ' · ' + p.phone : ''), 'fa-hospital-user']); });
            D.staff(null, true).forEach(function (s) { if (m(s.name) || m(s.code) || m(s.phone) || m(s.spec)) out.push(['s', s.id, s.name, (KIND[s.kind] || '') + (s.spec ? ' · ' + s.spec : ''), 'fa-user-doctor']); });
            D.deps().forEach(function (d) { if (m(d.name)) out.push(['d', d.id, d.name, 'بخش', 'fa-sitemap']); });
            D.drugs().forEach(function (d) { if (m(d.name) || m(d.code)) out.push(['g', d.id, d.name, 'دوا · موجودی ' + fa(D.stock(d.id)), 'fa-pills']); });
            res.hidden = false;
            res.innerHTML = out.slice(0, 12).map(function (o, i) { return '<div class="li" style="cursor:pointer;padding:8px" data-i="' + i + '"><i class="fas ' + o[4] + '" style="color:var(--org);width:20px"></i><div class="sp"><b>' + esc(o[2]) + '</b><small>' + esc(o[3]) + '</small></div></div>'; }).join('') || '<div class="muted" style="padding:10px">چیزی پیدا نشد</div>';
            $$('[data-i]', res).forEach(function (d) { d.onclick = function () { var o = out[+d.getAttribute('data-i')]; res.hidden = true; q.value = ''; if (o[0] === 'p') patView(o[1]); else if (o[0] === 's') UI.go('doctors'); else if (o[0] === 'g') UI.go('pharm'); else UI.go('opd', { dep: o[1] }); }; });
        };
        q.onblur = function () { setTimeout(function () { res.hidden = true; }, 200); };
    } });

    // ═════════════ مریضان ═════════════
    var BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    function patForm(p, done) {
        if (H.ro()) return;
        p = p || {};
        var d = dlg({ title: p.id ? 'ویرایشِ مریض' : 'ثبتِ مریضِ جدید', body:
            '<div class="fg"><div><label>نامِ مکمل *</label><input class="in" id="p-name" value="' + esc(p.name || '') + '"></div><div><label>نامِ پدر / شوهر</label><input class="in" id="p-father" value="' + esc(p.father || '') + '"></div>' +
            '<div><label>جنسیت</label><select class="in" id="p-gen">' + opt([{ v: 'm', l: 'مرد' }, { v: 'f', l: 'زن' }], p.gender || 'm') + '</select></div><div><label>عمر (سال)</label><input class="in" id="p-age" inputmode="numeric" value="' + esc(p.age || '') + '"></div>' +
            '<div><label>شمارهٔ تماس (واتساپ)</label><input class="in" id="p-phone" dir="ltr" inputmode="tel" value="' + esc(p.phone || '') + '" placeholder="07xxxxxxxx"></div><div><label>گروپِ خون</label><select class="in" id="p-blood">' + opt(BLOOD, p.blood || '', 'نامعلوم') + '</select></div>' +
            '<div class="full"><label>آدرس</label><input class="in" id="p-addr" value="' + esc(p.address || '') + '"></div>' +
            '<div><label>حساسیت (الرژی)</label><input class="in" id="p-alg" value="' + esc(p.allergy || '') + '" placeholder="مثلاً پنسلین"></div><div><label>تذکره / شناسه</label><input class="in" id="p-nid" value="' + esc(p.nid || '') + '"></div>' +
            '<div class="full"><label>یادداشت</label><input class="in" id="p-note" value="' + esc(p.note || '') + '"></div></div>' +
            (p.mrn ? '<p class="muted">شمارهٔ پرونده: <b>' + fa(p.mrn) + '</b></p>' : ''),
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                var n = val(d, 'p-name'); if (!n) { toast('نامِ مریض را بنویسید.', true); return false; }
                var o = Object.assign({}, p, { name: n, father: val(d, 'p-father'), gender: val(d, 'p-gen'), age: E.num(val(d, 'p-age')) || '', phone: E.en(val(d, 'p-phone')), blood: val(d, 'p-blood'), address: val(d, 'p-addr'), allergy: val(d, 'p-alg'), nid: val(d, 'p-nid'), note: val(d, 'p-note') });
                if (!o.mrn) o.mrn = D.nextCode('mrn');
                if (!o.status) o.status = 'active';
                var x = DB.put('patients', o); d.close(); toast(p.id ? 'ذخیره شد.' : 'مریض ثبت شد — پرونده ' + fa(x.mrn) + '.');
                if (done) done(x);
            } }, { label: 'انصراف' }] });
    }
    UI.patForm = patForm;
    function patItems(id) {
        var p = D.pat(id); if (!p) return [];
        return [{ icon: 'fa-id-card', label: 'پروفایل و سابقه', fn: function () { patView(id); } },
            { icon: 'fa-ticket', label: 'نوبتِ جدید', fn: function () { visitForm({ pid: id }); } },
            { icon: 'fa-flask', label: 'معاینهٔ لابراتوار', fn: function () { UI.labForm && UI.labForm({ pid: id }); } },
            { icon: 'fa-x-ray', label: 'رادیولوژی', fn: function () { UI.radForm && UI.radForm({ pid: id }); } },
            { icon: 'fa-bed-pulse', label: 'بستر کردن', fn: function () { admitForm({ pid: id }); } },
            { icon: 'fa-syringe', label: 'تعیینِ عملیات', fn: function () { opForm({ pid: id }); } },
            { icon: 'fa-money-bill-wave', label: 'دریافتِ پول', fn: function () { UI.payForm && UI.payForm(id); } },
            { icon: 'fa-file-invoice', label: 'صورت‌حساب', fn: function () { UI.statement && UI.statement(id); } },
            p.phone ? { icon: 'fa-whatsapp', fab: true, label: 'پیامِ واتساپ', fn: function () { msgPat([p]); } } : null,
            { icon: 'fa-pen', label: 'ویرایش', fn: function () { patForm(D.pat(id)); } },
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { delPat(id); } }];
    }
    UI.patItems = patItems;
    function delPat(id) {
        if (H.ro()) return; var p = D.pat(id); if (!p) return;
        var used = ['visits', 'labs', 'rads', 'adm', 'ops', 'bills', 'pays'].some(function (c) { return DB.all(c).some(function (x) { return x.pid === id; }); });
        if (used) { ask('برای این مریض سابقه ثبت شده است. پرونده «غیرفعال» شود تا سابقه بماند؟', 'غیرفعال').then(function (ok) { if (ok) { p.status = 'off'; DB.put('patients', p); } }); return; }
        ask('مریض «' + esc(p.name) + '» حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('patients', id); });
    }
    function msgPat(list) {
        var rows = (list || []).filter(function (p) { return p && p.phone; }).map(function (p) { return { to: p.phone, v: D.vars(p), sid: p.id, kind: 'msg', name: p.name }; });
        UI.waCompose({ title: rows.length > 1 ? 'پیامِ واتساپ به مریضان' : 'پیامِ واتساپ به مریض', tpl: D.settings().tplMsg, rows: rows, kind: 'msg' });
    }
    UI.msgPat = msgPat;
    var PQ = { q: '', st: 'active' };
    UI.reg('patients', { title: 'لیست مریضان', render: function (el) {
        var bal = D.balances(), adm = {}; D.admitted().forEach(function (a) { adm[a.pid] = a; });
        var l = D.patients(true).filter(function (p) {
            if (PQ.st === 'active' && p.status === 'off') return false; if (PQ.st === 'off' && p.status !== 'off') return false;
            if (PQ.st === 'in' && !adm[p.id]) return false; if (PQ.st === 'due' && !((bal[p.id] || 0) > 0.009)) return false;
            if (!PQ.q) return true; var v = E.en(PQ.q).toUpperCase(); return [p.name, p.mrn, p.phone, p.father, p.nid].some(function (x) { return x && E.en(String(x)).toUpperCase().indexOf(v) !== -1; });
        });
        var body = UI.page(el, { title: 'لیست مریضان', search: { ph: 'جستجوی مریض (نام، پرونده، تلفن)', value: PQ.q, on: function (v) { PQ.q = v; UI.refresh(); } },
            tools: [{ icon: 'fas fa-ellipsis-vertical', title: 'گزینه‌ها', menu: function () { return [
                { icon: 'fa-whatsapp', fab: true, label: 'پیام به مریضانِ همین فهرست', fn: function () { msgPat(l); } },
                { icon: 'fa-file-csv', label: 'خروجیِ اکسل', fn: function () { H.saveFile('patients-' + E.today() + '.csv', H.csv([['پرونده', 'نام', 'پدر', 'جنسیت', 'عمر', 'تلفن', 'آدرس', 'باقی']].concat(l.map(function (p) { return [p.mrn, p.name, p.father, D.GEN[p.gender] || '', p.age, p.phone, p.address, bal[p.id] || 0]; }))), 'text/csv'); } }]; } }],
            fab: { label: 'مریض جدید', icon: 'fa-user-plus', fn: function () { patForm(); } } });
        body.insertAdjacentHTML('beforeend', UI.tiles([['patients', 'fa-hospital-user', 'مریضان', 'patients'], ['opd', 'fa-ticket', 'نوبت‌ها', 'opd'], ['ipd', 'fa-bed-pulse', 'بسترشده‌ها', 'ipd'], ['due', 'fa-hand-holding-dollar', 'باقی‌داران', 'fin', { tab: 'due' }]], 'patients') +
            '<div class="pills">' + UI.pills([['active', 'فعال'], ['in', 'بستر (' + fa(Object.keys(adm).length) + ')'], ['due', 'باقی‌دار'], ['off', 'غیرفعال'], ['all', 'همه']], PQ.st, 'f') + '</div>' +
            '<div class="cnt">' + fa(l.length) + ' مریض</div>' + (l.length ? '<div class="lst"><table><thead><tr><th>مریض</th><th class="hm">پرونده</th><th class="hm">جنسیت / عمر</th><th class="hm">تماس</th><th class="c">باقی</th><th></th></tr></thead><tbody>' +
            l.slice(0, 400).map(function (p) { var b = bal[p.id] || 0; return '<tr class="rw" data-id="' + p.id + '"><td class="st" style="--sc:' + (adm[p.id] ? '#dc2626' : p.status === 'off' ? '#94a3b8' : '#2563eb') + '"><div class="who">' + H.avatar(p) + '<div><b>' + esc(p.name) + (adm[p.id] ? ' <span class="pill r">بستر</span>' : '') + '</b><small>' + esc(p.father ? 'ولد/بنت ' + p.father : '') + '</small></div></div></td>' +
                '<td class="hm">' + fa(p.mrn || '') + '</td><td class="hm">' + (D.GEN[p.gender] || '') + (D.ageOf(p) ? ' · ' + fa(D.ageOf(p)) + ' سال' : '') + '</td><td class="hm"><span class="ph">' + esc(p.phone || '—') + '</span></td><td class="c">' + (b > 0.009 ? '<span class="v" style="color:var(--bad)">' + money(b) + '</span>' : '<span class="muted">—</span>') + '</td><td class="k">' + UI.kb(p.id) + '</td></tr>'; }).join('') +
            '</tbody></table></div>' : '<div class="card">' + H.empty('fa-hospital-user', PQ.q ? 'مریضی پیدا نشد.' : 'هنوز مریضی ثبت نشده است.') + '</div>'));
        UI.bindTiles(body);
        $$('[data-f]', body).forEach(function (b) { b.onclick = function () { PQ.st = b.getAttribute('data-f'); UI.refresh(); }; });
        UI.bindRows(body, function (id) { patView(id); }, patItems);
    } });
    // پروفایل و سابقهٔ کاملِ مریض
    function patView(id) {
        var p = D.pat(id); if (!p) return;
        var c = cur(), bal = D.balance(id);
        var vis = DB.all('visits').filter(function (v) { return v.pid === id && v.status !== 'cancel'; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        var labs = DB.all('labs').filter(function (x) { return x.pid === id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        var rads = DB.all('rads').filter(function (x) { return x.pid === id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        var adms = DB.all('adm').filter(function (x) { return x.pid === id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        var ops = DB.all('ops').filter(function (x) { return x.pid === id; });
        var li = function (a, b, cc) { return '<div class="li"><div class="sp"><b>' + a + '</b><small>' + b + '</small></div>' + (cc || '') + '</div>'; };
        var sec = function (t, arr) { return '<h4 style="margin:12px 0 6px">' + t + '</h4><div class="list">' + (arr.join('') || '<span class="muted">—</span>') + '</div>'; };
        var d = dlg({ title: 'پروندهٔ مریض', size: 'lg', body:
            '<div class="who" style="margin-bottom:10px">' + H.avatar(p) + '<div><b style="font-size:16px">' + esc(p.name) + '</b><small>' + esc([p.father ? 'ولد/بنت ' + p.father : '', D.GEN[p.gender], D.ageOf(p) ? fa(D.ageOf(p)) + ' سال' : '', 'پرونده ' + fa(p.mrn || '')].filter(Boolean).join(' · ')) + '</small></div></div>' +
            '<div class="kpis"><div class="kpi"><div class="ic b"><i class="fas fa-ticket"></i></div><div><b>' + fa(vis.length) + '</b><span>مراجعه</span></div></div><div class="kpi"><div class="ic o"><i class="fas fa-flask"></i></div><div><b>' + fa(labs.length) + '</b><span>معاینهٔ لابراتوار</span></div></div>' +
            '<div class="kpi"><div class="ic r"><i class="fas fa-bed-pulse"></i></div><div><b>' + fa(adms.length) + '</b><span>بستر</span></div></div><div class="kpi"><div class="ic ' + (bal > 0 ? 'r' : 'g') + '"><i class="fas fa-wallet"></i></div><div><b>' + money(Math.abs(bal)) + '</b><span>' + (bal > 0.009 ? 'باقی' : bal < -0.009 ? 'پیش‌پرداخت' : 'تسویه') + ' ' + c + '</span></div></div></div>' +
            '<div class="grid2"><div>' +
            '<h4 style="margin:4px 0 6px">مشخصات</h4><div class="list">' + [['تماس', p.phone ? '<span class="ph">' + esc(p.phone) + '</span>' : ''], ['آدرس', esc(p.address || '')], ['گروپِ خون', esc(p.blood || '')], ['حساسیت', p.allergy ? '<b style="color:var(--bad)">' + esc(p.allergy) + '</b>' : ''], ['تذکره', esc(p.nid || '')], ['یادداشت', esc(p.note || '')]].filter(function (x) { return x[1]; }).map(function (x) { return '<div class="li"><span class="muted" style="width:90px">' + x[0] + '</span><div class="sp">' + x[1] + '</div></div>'; }).join('') + '</div>' +
            sec('مراجعات و معاینه', vis.slice(0, 15).map(function (v) { return li(E.jdate(v.date) + ' — ' + esc(D.depName(v.depId)), esc([v.docId ? D.docName(v.docId) : '', v.dx ? 'تشخیص: ' + v.dx : '', (v.rx || []).length ? fa(v.rx.length) + ' قلم دوا' : ''].filter(Boolean).join(' · ')), '<button class="btn sm" data-rx="' + v.id + '">نسخه</button>'); })) +
            sec('عملیات', ops.map(function (o) { return li(esc(o.name), E.jdate(o.date) + ' · ' + OPST[o.status]); })) +
            '</div><div>' +
            sec('لابراتوار', labs.slice(0, 15).map(function (x) { return li(E.jdate(x.date) + ' — شماره ' + fa(x.no), esc((x.items || []).map(function (i) { return i.name; }).join('، ')), '<button class="btn sm" data-lab="' + x.id + '">' + (x.status === 'done' ? 'نتیجه' : 'در انتظار') + '</button>'); })) +
            sec('رادیولوژی', rads.slice(0, 10).map(function (x) { return li(E.jdate(x.date) + ' — ' + esc(RADT[x.type] || x.type), esc(x.part || '') + ' · ' + (x.status === 'done' ? 'گزارش آماده' : 'در انتظار')); })) +
            sec('بستر', adms.map(function (a) { var w = DB.get('wards', a.wardId); return li(esc(w ? w.name : '') + ' — بستر ' + fa(a.bed || ''), E.jdate(a.date) + (a.out ? ' تا ' + E.jdate(a.out) : ' (اکنون بستر)')); })) +
            '</div></div>',
            buttons: [{ label: '<i class="fas fa-ticket"></i>نوبت', cls: 'pri', fn: function (dd) { dd.close(); visitForm({ pid: id }); } },
                { label: '<i class="fas fa-money-bill-wave"></i>دریافت', fn: function (dd) { dd.close(); UI.payForm && UI.payForm(id); } },
                { label: '<i class="fas fa-file-invoice"></i>صورت‌حساب', fn: function () { UI.statement && UI.statement(id); return false; } },
                { label: '<i class="fab fa-whatsapp"></i>واتساپ', cls: 'wa', fn: function () { if (!p.phone) { toast('شمارهٔ تماسِ مریض ثبت نشده است.', true); return false; } msgPat([p]); return false; } },
                { label: '<i class="fas fa-pen"></i>ویرایش', fn: function (dd) { dd.close(); patForm(p); } }] });
        d.$$('[data-rx]').forEach(function (b) { b.onclick = function () { var v = DB.get('visits', b.getAttribute('data-rx')); if (v) printRx(v); }; });
        d.$$('[data-lab]').forEach(function (b) { b.onclick = function () { var x = DB.get('labs', b.getAttribute('data-lab')); if (x && UI.labResult) { d.close(); UI.labResult(x); } }; });
    }
    UI.patView = patView;

    // ═════════════ نوبت‌ها و معاینه (OPD) ═════════════
    var VST = { wait: 'در انتظار', 'in': 'نزدِ داکتر', done: 'معاینه شد', cancel: 'لغو شد' };
    var VSC = { wait: 'o', 'in': 'b', done: 'g', cancel: 'm' };
    UI.VST = VST;
    function visitForm(o) {
        if (H.ro()) return;
        o = o || {};
        if (!D.deps().length) { toast('اول بخش‌های شفاخانه را ثبت کنید.', true); UI.go('deps'); return; }
        var dep0 = o.depId || (D.deps().filter(function (x) { return x.kind === 'clinic'; })[0] || D.deps()[0]).id;
        var d = dlg({ title: 'ثبتِ نوبتِ جدید', body: '<label class="fl">مریض</label>' + patPicker('v-p', o.pid) +
            '<div class="fg" style="margin-top:8px"><div><label>بخش</label><select class="in" id="v-dep">' + depOpts(dep0) + '</select></div><div><label>داکتر</label><select class="in" id="v-doc">' + docOpts('', dep0) + '</select></div>' +
            '<div><label>تاریخ</label>' + H.jIn('v-d', E.today()) + '</div><div><label>فیسِ معاینه (' + cur() + ')</label><input class="in" id="v-fee" inputmode="decimal"></div>' +
            '<div class="full"><label>شکایتِ مریض</label><input class="in" id="v-c" placeholder="مثلاً تب و سردردی از دو روز"></div></div>' +
            payChk('v-pay', true) + '<label class="chk"><input type="checkbox" id="v-tk"> چاپِ کارتِ نوبت</label><label class="chk"><input type="checkbox" id="v-wa"> اطلاع به مریض از راهِ واتساپ</label>',
            buttons: [{ label: 'ثبتِ نوبت', cls: 'pri', fn: function () {
                var pid = val(d, 'v-p'), dep = val(d, 'v-dep'), doc = val(d, 'v-doc'), dt = H.rdJ(d, 'v-d', true), fee = E.num(val(d, 'v-fee'));
                if (!pid) { toast('مریض را انتخاب کنید.', true); return false; } if (dt === undefined) return false; dt = dt || E.today();
                var v = DB.put('visits', { pid: pid, depId: dep, docId: doc || null, date: dt, time: E.nowTime(), token: D.token(dep, dt), status: 'wait', fee: fee, complaint: val(d, 'v-c') });
                if (fee > 0) { var r = D.charge({ pid: pid, date: dt, src: { c: 'visits', id: v.id }, pay: d.$('#v-pay').checked, items: [{ name: 'فیسِ معاینه — ' + D.depName(dep), qty: 1, price: fee, kind: 'consult', depId: dep, docId: doc || null }] }); v.billId = r.bill.id; DB.put('visits', v); }
                var tk = d.$('#v-tk').checked, wa = d.$('#v-wa').checked; d.close();
                toast('نوبت ثبت شد — شمارهٔ ' + fa(v.token) + '.');
                if (tk) printToken(v);
                if (wa) waVisit(v);
            } }, { label: 'انصراف' }],
            onOpen: function (dd) {
                var setFee = function () { var s = D.person(dd.$('#v-doc').value), dp = D.dep(dd.$('#v-dep').value); dd.$('#v-fee').value = s && +s.fee ? s.fee : dp && +dp.fee ? dp.fee : ''; };
                dd.$('#v-dep').onchange = function () { dd.$('#v-doc').innerHTML = docOpts('', this.value); setFee(); };
                dd.$('#v-doc').onchange = setFee; setFee();
                bindPat(dd, 'v-p');
            } });
    }
    UI.visitForm = visitForm;
    function waVisit(v) { var p = D.pat(v.pid); if (!p || !p.phone) { toast('شمارهٔ واتساپِ مریض ثبت نشده است.', true); return; } UI.waCompose({ title: 'اطلاعِ نوبت به مریض', tpl: D.settings().tplVisit, kind: 'visit', rows: [{ to: p.phone, sid: p.id, name: p.name, kind: 'visit', v: D.vars(p, { dep: D.depName(v.depId), doctor: v.docId ? D.docName(v.docId) : 'داکترِ نوبتی', date: E.jdate(v.date), token: fa(v.token) }) }] }); }
    function printToken(v) {
        var p = D.pat(v.pid) || {};
        H.printHTML('کارتِ نوبت', '<div class="card" style="text-align:center"><div style="font-size:13px">' + esc(D.depName(v.depId)) + '</div><div style="font-size:54px;font-weight:800;line-height:1.2">' + fa(v.token) + '</div><div><b>' + esc(p.name || '') + '</b> — پرونده ' + fa(p.mrn || '') + '</div><div class="muted">' + (v.docId ? esc(D.docName(v.docId)) + ' · ' : '') + E.jdate(v.date) + ' · ' + fa(v.time || '') + '</div></div>');
    }
    var FREQ = ['روزانه ۱ بار', 'روزانه ۲ بار', 'روزانه ۳ بار', 'روزانه ۴ بار', 'هر ۸ ساعت', 'هر ۱۲ ساعت', 'شب‌ها', 'پیش از غذا', 'پس از غذا', 'هنگام ضرورت'];
    function rxRow(r) { r = r || {}; return '<tr class="rxr"><td><input class="in rx-d" list="rx-drugs" value="' + esc(r.d || '') + '" placeholder="نامِ دوا"></td><td><input class="in rx-o" value="' + esc(r.dose || '') + '" placeholder="مقدار" style="width:80px"></td><td><select class="in rx-f">' + opt(FREQ, r.freq || 'روزانه ۲ بار') + '</select></td><td><input class="in rx-n" inputmode="numeric" value="' + esc(r.days || '') + '" placeholder="روز" style="width:60px"></td><td><button type="button" class="ibtn rx-x" title="حذف"><i class="fas fa-times"></i></button></td></tr>'; }
    function consult(v) {
        if (H.ro()) return;
        var p = D.pat(v.pid) || {}, vt = v.vitals || {};
        if (v.status === 'wait') { v.status = 'in'; v.inAt = Date.now(); v = DB.put('visits', v); }
        var d = dlg({ title: 'معاینه — ' + esc(p.name || ''), size: 'lg', sticky: true, body:
            '<div class="muted" style="margin-bottom:8px">' + esc([D.GEN[p.gender], D.ageOf(p) ? fa(D.ageOf(p)) + ' سال' : '', 'پرونده ' + fa(p.mrn || ''), D.depName(v.depId), 'نوبت ' + fa(v.token)].filter(Boolean).join(' · ')) + (p.allergy ? ' · <b style="color:var(--bad)">حساسیت: ' + esc(p.allergy) + '</b>' : '') + '</div>' +
            '<div class="fg"><div><label>فشارِ خون</label><input class="in" id="c-bp" dir="ltr" value="' + esc(vt.bp || '') + '" placeholder="120/80"></div><div><label>حرارت (°C)</label><input class="in" id="c-t" dir="ltr" value="' + esc(vt.temp || '') + '"></div>' +
            '<div><label>نبض</label><input class="in" id="c-pl" dir="ltr" value="' + esc(vt.pulse || '') + '"></div><div><label>وزن (kg)</label><input class="in" id="c-w" dir="ltr" value="' + esc(vt.wt || '') + '"></div><div><label>اکسیجن (SpO₂ %)</label><input class="in" id="c-o2" dir="ltr" value="' + esc(vt.spo2 || '') + '"></div>' +
            '<div class="full"><label>شکایت و سابقه</label><textarea class="in" id="c-c" rows="2">' + esc(v.complaint || '') + '</textarea></div>' +
            '<div class="full"><label>تشخیص</label><input class="in" id="c-dx" value="' + esc(v.dx || '') + '"></div>' +
            '<div class="full"><label>هدایات و یادداشت</label><textarea class="in" id="c-n" rows="2">' + esc(v.note || '') + '</textarea></div></div>' +
            '<h4 style="margin:10px 0 6px">نسخه (ادویه)</h4><datalist id="rx-drugs">' + D.drugs().map(function (g) { return '<option value="' + esc(g.name + (g.strength ? ' ' + g.strength : '')) + '">'; }).join('') + '</datalist>' +
            '<div class="lst"><table><tbody id="c-rx">' + ((v.rx || []).length ? v.rx.map(rxRow).join('') : rxRow()) + '</tbody></table></div><button type="button" class="btn sm" id="c-add" style="margin-top:6px"><i class="fas fa-plus"></i>دوای دیگر</button>' +
            '<div class="fg" style="margin-top:8px"><div><label>مراجعهٔ بعدی</label>' + H.jIn('c-next', v.next || '') + '</div></div>',
            buttons: [{ label: 'ذخیره و ختمِ معاینه', cls: 'pri', fn: function () { if (save('done') === false) return false; d.close(); toast('معاینه ثبت شد.'); } },
                { label: '<i class="fas fa-print"></i>ذخیره و چاپِ نسخه', fn: function () { var x = save('done'); if (x === false) return false; d.close(); printRx(x); } },
                { label: '<i class="fas fa-flask"></i>لابراتوار', fn: function () { var x = save(); if (x === false) return false; d.close(); UI.labForm && UI.labForm({ pid: v.pid, docId: v.docId, visitId: v.id }); } },
                { label: 'ذخیره (بعداً ادامه)', fn: function () { if (save() === false) return false; d.close(); } }, { label: 'بستن' }] });
        function save(st) {
            var nx = H.rdJ(d, 'c-next'); if (nx === undefined) return false;
            var x = DB.get('visits', v.id) || v;
            x.vitals = { bp: E.en(val(d, 'c-bp')), temp: E.en(val(d, 'c-t')), pulse: E.en(val(d, 'c-pl')), wt: E.en(val(d, 'c-w')), spo2: E.en(val(d, 'c-o2')) };
            x.complaint = val(d, 'c-c'); x.dx = val(d, 'c-dx'); x.note = val(d, 'c-n'); x.next = nx || '';
            x.rx = d.$$('.rxr').map(function (r) { return { d: r.querySelector('.rx-d').value.trim(), dose: r.querySelector('.rx-o').value.trim(), freq: r.querySelector('.rx-f').value, days: E.en(r.querySelector('.rx-n').value.trim()) }; }).filter(function (r) { return r.d; });
            if (st) { x.status = st; x.doneAt = Date.now(); }
            return DB.put('visits', x);
        }
        var bindX = function () { d.$$('.rx-x').forEach(function (b) { b.onclick = function () { var tr = b.closest('tr'); if (d.$$('.rxr').length > 1) tr.remove(); else tr.querySelectorAll('input').forEach(function (i) { i.value = ''; }); }; }); };
        d.$('#c-add').onclick = function () { d.$('#c-rx').insertAdjacentHTML('beforeend', rxRow()); bindX(); };
        bindX();
    }
    UI.consult = consult;
    function rxText(v) { return (v.rx || []).map(function (r, i) { return fa(i + 1) + '. ' + r.d + (r.dose ? ' — ' + r.dose : '') + (r.freq ? ' — ' + r.freq : '') + (r.days ? ' — ' + fa(r.days) + ' روز' : ''); }).join('\n'); }
    function printRx(v) {
        var p = D.pat(v.pid) || {}, vt = v.vitals || {};
        var vit = [['فشار', vt.bp], ['حرارت', vt.temp], ['نبض', vt.pulse], ['وزن', vt.wt], ['SpO₂', vt.spo2]].filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ': ' + esc(x[1]); }).join(' — ');
        H.printHTML('نسخهٔ داکتر', '<table><tr><th>مریض</th><td>' + esc(p.name || '') + (p.father ? ' ولد/بنت ' + esc(p.father) : '') + '</td><th>پرونده</th><td>' + fa(p.mrn || '') + '</td></tr><tr><th>جنسیت / عمر</th><td>' + (D.GEN[p.gender] || '') + (D.ageOf(p) ? ' — ' + fa(D.ageOf(p)) + ' سال' : '') + '</td><th>تاریخ</th><td>' + E.jdate(v.date) + '</td></tr>' +
            '<tr><th>بخش</th><td>' + esc(D.depName(v.depId)) + '</td><th>داکتر</th><td>' + esc(v.docId ? D.docName(v.docId) : '') + '</td></tr>' + (p.allergy ? '<tr><th>حساسیت</th><td colspan="3"><b>' + esc(p.allergy) + '</b></td></tr>' : '') + '</table>' +
            (vit ? '<p>' + vit + '</p>' : '') + (v.dx ? '<p><b>تشخیص:</b> ' + esc(v.dx) + '</p>' : '') +
            '<h2 style="font-size:22px;margin:10px 0">℞</h2><table><tr><th class="c">#</th><th>دوا</th><th>مقدار</th><th>طریقهٔ استفاده</th><th class="c">مدت</th></tr>' + (v.rx || []).map(function (r, i) { return '<tr><td class="c">' + fa(i + 1) + '</td><td dir="ltr" style="text-align:right">' + esc(r.d) + '</td><td>' + esc(r.dose || '') + '</td><td>' + esc(r.freq || '') + '</td><td class="c">' + (r.days ? fa(r.days) + ' روز' : '') + '</td></tr>'; }).join('') + '</table>' +
            (v.note ? '<p><b>هدایات:</b> ' + esc(v.note) + '</p>' : '') + (v.next ? '<p><b>مراجعهٔ بعدی:</b> ' + E.jdate(v.next) + '</p>' : '') + '<p style="margin-top:50px">امضا و مهرِ داکتر: ____________________</p>');
    }
    UI.printRx = printRx;
    function visitMenu(v) {
        var p = D.pat(v.pid) || {};
        return [{ icon: 'fa-stethoscope', label: v.status === 'done' ? 'دیدن / اصلاحِ معاینه' : 'شروعِ معاینه', fn: function () { consult(v); } },
            (v.rx || []).length ? { icon: 'fa-prescription', label: 'چاپِ نسخه', fn: function () { printRx(v); } } : null,
            { icon: 'fa-ticket', label: 'چاپِ کارتِ نوبت', fn: function () { printToken(v); } },
            { icon: 'fa-flask', label: 'معاینهٔ لابراتوار', fn: function () { UI.labForm && UI.labForm({ pid: v.pid, docId: v.docId, visitId: v.id }); } },
            { icon: 'fa-x-ray', label: 'رادیولوژی', fn: function () { UI.radForm && UI.radForm({ pid: v.pid, docId: v.docId }); } },
            { icon: 'fa-bed-pulse', label: 'بستر کردن', fn: function () { admitForm({ pid: v.pid, docId: v.docId, depId: v.depId }); } },
            p.phone ? { icon: 'fa-whatsapp', fab: true, label: 'اطلاعِ نوبت به مریض', fn: function () { waVisit(v); } } : null,
            p.phone && (v.rx || []).length ? { icon: 'fa-whatsapp', fab: true, label: 'فرستادنِ نسخه به مریض', fn: function () { UI.waCompose({ title: 'نسخهٔ داکتر به مریض', tpl: D.settings().tplRx, kind: 'rx', rows: [{ to: p.phone, sid: p.id, name: p.name, kind: 'rx', v: D.vars(p, { doctor: v.docId ? D.docName(v.docId) : '', date: E.jdate(v.date), rx: rxText(v) }) }] }); } } : null,
            { icon: 'fa-id-card', label: 'پروندهٔ مریض', fn: function () { patView(v.pid); } },
            v.status !== 'cancel' && v.status !== 'done' ? { icon: 'fa-ban', label: 'لغوِ نوبت', fn: function () { if (H.ro()) return; ask('نوبت لغو شود؟' + (v.billId ? ' (بلِ همین نوبت هم حذف می‌شود؛ پولِ دریافت‌شده در حسابِ مریض می‌ماند)' : ''), 'لغو', true).then(function (ok) { if (!ok) return; v.status = 'cancel'; if (v.billId) { DB.del('bills', v.billId); v.billId = null; } DB.put('visits', v); }); } } : null,
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('این نوبت حذف شود؟', 'حذف', true).then(function (ok) { if (ok) { if (v.billId) DB.del('bills', v.billId); DB.del('visits', v.id); } }); } }];
    }
    UI.visitMenu = visitMenu;
    var OQ = { date: '', dep: '', st: 'open', q: '' };
    UI.reg('opd', { title: 'نوبت‌ها و معاینه', render: function (el, arg) {
        if (arg) { if (arg.dep != null) OQ.dep = arg.dep; if (arg.date) OQ.date = arg.date; }
        var dt = OQ.date || E.today();
        var all = DB.all('visits').filter(function (v) { return v.date === dt && (!OQ.dep || v.depId === OQ.dep); });
        var l = all.filter(function (v) { if (OQ.st === 'open' && !(v.status === 'wait' || v.status === 'in')) return false; if (OQ.st === 'done' && v.status !== 'done') return false; if (OQ.st === 'cancel' && v.status !== 'cancel') return false;
            if (!OQ.q) return true; var p = D.pat(v.pid) || {}, q = E.en(OQ.q).toUpperCase(); return [p.name, p.mrn, p.phone, v.token].some(function (x) { return x != null && E.en(String(x)).toUpperCase().indexOf(q) !== -1; }); })
            .sort(function (a, b) { return (a.depId || '').localeCompare(b.depId || '') || (+a.token || 0) - (+b.token || 0); });
        var cnt = function (s) { return all.filter(function (v) { return s === 'open' ? v.status === 'wait' || v.status === 'in' : v.status === s; }).length; };
        var body = UI.page(el, { title: 'نوبت‌ها و معاینه', search: { ph: 'جستجوی مریض یا شمارهٔ نوبت', value: OQ.q, on: function (v) { OQ.q = v; UI.refresh(); } },
            tools: [{ icon: 'fas fa-ellipsis-vertical', title: 'گزینه‌ها', menu: function () { return [{ icon: 'fa-file-csv', label: 'خروجیِ اکسل', fn: function () { H.saveFile('visits-' + dt + '.csv', H.csv([['نوبت', 'مریض', 'پرونده', 'بخش', 'داکتر', 'ساعت', 'وضعیت', 'تشخیص']].concat(l.map(function (v) { var p = D.pat(v.pid) || {}; return [v.token, p.name, p.mrn, D.depName(v.depId), v.docId ? D.docName(v.docId) : '', v.time, VST[v.status], v.dx || '']; }))), 'text/csv'); } }]; } }],
            fab: { label: 'نوبت جدید', icon: 'fa-plus', fn: function () { visitForm({ depId: OQ.dep || null }); } } });
        body.insertAdjacentHTML('beforeend', UI.tiles([['opd', 'fa-ticket', 'نوبت‌ها', 'opd'], ['lab', 'fa-flask', 'لابراتوار', 'lab'], ['rad', 'fa-x-ray', 'رادیولوژی', 'rad'], ['ops', 'fa-syringe', 'عملیات', 'ops'], ['deps', 'fa-sitemap', 'بخش‌ها', 'deps'], ['doctors', 'fa-user-doctor', 'داکتران', 'doctors']], 'opd') +
            '<div class="pills"><button class="pb" id="o-prev"><i class="fas fa-chevron-right"></i></button><input class="pb" id="o-d" value="' + E.jdate(dt) + '" style="width:118px" dir="ltr"><button class="pb" id="o-next"><i class="fas fa-chevron-left"></i></button><select class="pb" id="o-dep">' + depOpts(OQ.dep, 'همهٔ بخش‌ها') + '</select></div>' +
            '<div class="pills">' + UI.pills([['open', 'در انتظار (' + fa(cnt('open')) + ')'], ['done', 'معاینه‌شده (' + fa(cnt('done')) + ')'], ['cancel', 'لغوشده'], ['all', 'همه (' + fa(all.length) + ')']], OQ.st, 'f') + '</div>' +
            '<div class="cnt">' + fa(l.length) + ' نوبت — ' + E.weekday(dt) + ' ' + E.jdate(dt) + '</div>' +
            (l.length ? '<div class="lst"><table><thead><tr><th class="c">نوبت</th><th>مریض</th><th class="hm">بخش / داکتر</th><th class="c hm">ساعت</th><th class="c">وضعیت</th><th></th></tr></thead><tbody>' + l.map(function (v) {
                var p = D.pat(v.pid) || {};
                return '<tr class="rw" data-id="' + v.id + '"><td class="c st" style="--sc:' + ({ wait: '#d97706', 'in': '#2563eb', done: '#16a34a', cancel: '#94a3b8' }[v.status]) + '"><b style="font-size:18px">' + fa(v.token || '') + '</b></td><td><div class="who">' + H.avatar(p) + '<div><b>' + esc(p.name || '') + '</b><small>' + esc([fa(p.mrn || ''), D.ageOf(p) ? fa(D.ageOf(p)) + ' سال' : '', v.dx || v.complaint || ''].filter(Boolean).join(' · ')) + '</small></div></div></td>' +
                    '<td class="hm">' + esc(D.depName(v.depId)) + '<br><small class="muted">' + esc(v.docId ? D.docName(v.docId) : '') + '</small></td><td class="c hm">' + fa(v.time || '') + '</td><td class="c">' + stPill(VSC[v.status], VST[v.status]) + '</td><td class="k">' + UI.kb(v.id) + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-ticket', 'نوبتی نیست.') + '</div>'));
        UI.bindTiles(body);
        $$('[data-f]', body).forEach(function (b) { b.onclick = function () { OQ.st = b.getAttribute('data-f'); UI.refresh(); }; });
        $('#o-dep', body).onchange = function () { OQ.dep = this.value; UI.refresh(); };
        $('#o-d', body).onchange = function () { var x = E.parseJ(this.value); if (!x) { toast('تاریخ را به شکلِ ۱۴۰۵/۰۱/۱۵ بنویسید.', true); return; } OQ.date = x; UI.refresh(); };
        $('#o-prev', body).onclick = function () { OQ.date = E.addDays(dt, -1); UI.refresh(); };
        $('#o-next', body).onclick = function () { OQ.date = E.addDays(dt, 1); UI.refresh(); };
        UI.bindRows(body, function (id) { var v = DB.get('visits', id); if (v && v.status !== 'cancel') consult(v); }, function (id) { var v = DB.get('visits', id); return v ? visitMenu(v) : []; });
    } });

    // ═════════════ بخش‌های شفاخانه ═════════════
    var DKIND = { clinic: 'بخشِ معاینه (کلینیک)', lab: 'لابراتوار', rad: 'رادیولوژی', pharm: 'دواخانه', ward: 'بستر', admin: 'اداری', other: 'دیگر' };
    UI.DKIND = DKIND;
    var ICONS = ['fa-stethoscope', 'fa-truck-medical', 'fa-baby', 'fa-person-pregnant', 'fa-user-doctor', 'fa-bone', 'fa-eye', 'fa-ear-listen', 'fa-tooth', 'fa-heart-pulse', 'fa-brain', 'fa-lungs', 'fa-hand-dots', 'fa-flask', 'fa-x-ray', 'fa-pills', 'fa-bed-pulse', 'fa-syringe', 'fa-wheelchair', 'fa-hospital', 'fa-briefcase-medical'];
    function depForm(x) {
        if (H.ro()) return; x = x || {};
        var d = dlg({ title: x.id ? 'ویرایشِ بخش' : 'بخشِ جدید', size: 'sm', body: '<label class="fl">نامِ بخش *</label><input class="in" id="dp-n" value="' + esc(x.name || '') + '" placeholder="مثلاً داخله، اطفال، عاجل">' +
            '<label class="fl">نوع</label><select class="in" id="dp-k">' + opt(Object.keys(DKIND).map(function (k) { return { v: k, l: DKIND[k] }; }), x.kind || 'clinic') + '</select>' +
            '<label class="fl">فیسِ عادیِ معاینه (' + cur() + ')</label><input class="in" id="dp-f" inputmode="decimal" value="' + esc(x.fee || '') + '">' +
            '<label class="fl">نشان</label><div class="ico-pick" id="dp-i">' + ICONS.map(function (i) { return '<button type="button" data-i="' + i + '" class="' + ((x.icon || 'fa-stethoscope') === i ? 'on' : '') + '"><i class="fas ' + i + '"></i></button>'; }).join('') + '</div>' +
            '<label class="fl">مسئولِ بخش / تلفن</label><input class="in" id="dp-h" value="' + esc(x.head || '') + '">',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                var n = val(d, 'dp-n'); if (!n) { toast('نامِ بخش را بنویسید.', true); return false; }
                if (D.deps(true).some(function (y) { return y.id !== x.id && y.name === n; })) { toast('بخشی با همین نام هست.', true); return false; }
                var ic = d.$('#dp-i button.on');
                DB.put('deps', Object.assign({}, x, { name: n, kind: val(d, 'dp-k'), fee: E.num(val(d, 'dp-f')), icon: ic ? ic.getAttribute('data-i') : 'fa-stethoscope', head: val(d, 'dp-h'), active: x.active !== false, order: x.order || (D.deps(true).length + 1) }));
                d.close(); toast('ذخیره شد.');
            } }, { label: 'انصراف' }],
            onOpen: function (dd) { dd.$$('#dp-i button').forEach(function (b) { b.onclick = function () { dd.$$('#dp-i button').forEach(function (z) { z.classList.remove('on'); }); b.classList.add('on'); }; }); } });
    }
    UI.depForm = depForm;
    UI.reg('deps', { title: 'بخش‌های شفاخانه', render: function (el) {
        var t = E.today(), l = D.deps(true);
        var body = UI.page(el, { title: 'بخش‌های شفاخانه', fab: { label: 'بخش جدید', icon: 'fa-plus', fn: function () { depForm(); } } });
        body.insertAdjacentHTML('beforeend', '<p class="muted" style="margin:0 0 8px;line-height:2">هر بخشِ شفاخانه را این‌جا اضافه، ویرایش یا غیرفعال کنید. داکتران، نوبت‌ها، خدمات و درآمد به تفکیکِ بخش‌ها دیده می‌شود.</p><div class="cnt">' + fa(l.length) + ' بخش</div>' +
            (l.length ? '<div class="lst"><table><thead><tr><th>بخش</th><th class="hm">نوع</th><th class="c">داکتران</th><th class="c">نوبتِ امروز</th><th class="c hm">فیسِ معاینه</th><th></th></tr></thead><tbody>' + l.map(function (x) {
                var docs = D.staff('doctor').filter(function (s) { return s.depId === x.id; }).length, n = DB.all('visits').filter(function (v) { return v.depId === x.id && v.date === t && v.status !== 'cancel'; }).length;
                return '<tr class="rw" data-id="' + x.id + '"><td class="st" style="--sc:' + (x.active === false ? '#94a3b8' : '#ea580c') + '"><div class="who"><span class="av" style="background:var(--orgS);color:var(--org)"><i class="fas ' + esc(x.icon || 'fa-stethoscope') + '"></i></span><div><b>' + esc(x.name) + (x.active === false ? ' <span class="pill m">غیرفعال</span>' : '') + '</b><small>' + esc(x.head || '') + '</small></div></div></td><td class="hm">' + (DKIND[x.kind] || '') + '</td><td class="c">' + fa(docs) + '</td><td class="c">' + fa(n) + '</td><td class="c hm">' + (x.fee ? money(x.fee) : '—') + '</td><td class="k">' + UI.kb(x.id) + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-sitemap', 'هنوز بخشی ثبت نشده است.') + '</div>'));
        UI.bindRows(body, function (id) { UI.go('opd', { dep: id, date: E.today() }); }, function (id) { var x = DB.get('deps', id); if (!x) return []; return [
            { icon: 'fa-ticket', label: 'نوبت‌های همین بخش', fn: function () { UI.go('opd', { dep: id, date: E.today() }); } },
            { icon: 'fa-plus', label: 'نوبتِ جدید در همین بخش', fn: function () { visitForm({ depId: id }); } },
            { icon: 'fa-user-doctor', label: 'داکترانِ همین بخش', fn: function () { UI.go('doctors', { dep: id }); } },
            { icon: 'fa-pen', label: 'ویرایش', fn: function () { depForm(x); } },
            { icon: x.active === false ? 'fa-toggle-on' : 'fa-toggle-off', label: x.active === false ? 'فعال کردن' : 'غیرفعال کردن', fn: function () { if (H.ro()) return; x.active = x.active === false; DB.put('deps', x); } },
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; var used = ['visits', 'staff', 'wards', 'services', 'ops'].some(function (c) { return DB.all(c).some(function (y) { return y.depId === id; }); }); if (used) { toast('برای این بخش سابقه ثبت شده است؛ می‌توانید آن را غیرفعال کنید.', true); return; } ask('بخشِ «' + esc(x.name) + '» حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('deps', id); }); } }]; });
    } });

    // ═════════════ داکتران و کارمندان ═════════════
    var KIND = { doctor: 'داکتر', nurse: 'نرس / قابله', tech: 'تکنالوژست', staff: 'کارمندِ اداری', other: 'دیگر' };
    UI.KIND = KIND;
    function staffForm(s) {
        if (H.ro()) return; s = s || {};
        var d = dlg({ title: s.id ? 'ویرایش' : 'ثبتِ داکتر یا کارمند', body: '<div class="fg"><div><label>نامِ مکمل *</label><input class="in" id="s-n" value="' + esc(s.name || '') + '"></div><div><label>وظیفه</label><select class="in" id="s-k">' + opt(Object.keys(KIND).map(function (k) { return { v: k, l: KIND[k] }; }), s.kind || 'doctor') + '</select></div>' +
            '<div><label>بخش</label><select class="in" id="s-d">' + depOpts(s.depId || '', 'همهٔ بخش‌ها') + '</select></div><div><label>تخصص / رتبه</label><input class="in" id="s-sp" value="' + esc(s.spec || '') + '" placeholder="مثلاً متخصصِ داخله"></div>' +
            '<div><label>شمارهٔ تماس (واتساپ)</label><input class="in" id="s-ph" dir="ltr" value="' + esc(s.phone || '') + '"></div><div><label>فیسِ معاینه (' + cur() + ')</label><input class="in" id="s-f" inputmode="decimal" value="' + esc(s.fee || '') + '"></div>' +
            '<div><label>سهمِ داکتر از خدمات (٪)</label><input class="in" id="s-sh" inputmode="decimal" value="' + esc(s.share || '') + '" placeholder="مثلاً ۵۰"></div><div><label>معاشِ ماهانه (' + cur() + ')</label><input class="in" id="s-sal" inputmode="decimal" value="' + esc(s.salary || '') + '"></div></div>',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                var n = val(d, 's-n'); if (!n) { toast('نام را بنویسید.', true); return false; }
                var o = Object.assign({}, s, { name: n, kind: val(d, 's-k'), depId: val(d, 's-d') || null, spec: val(d, 's-sp'), phone: E.en(val(d, 's-ph')), fee: E.num(val(d, 's-f')), share: Math.min(100, E.num(val(d, 's-sh'))), salary: E.num(val(d, 's-sal')), status: s.status || 'active' });
                if (!o.code) o.code = D.nextCode('staff');
                DB.put('staff', o); d.close(); toast('ذخیره شد.');
            } }, { label: 'انصراف' }] });
    }
    UI.staffForm = staffForm;
    var SQ = { k: '', q: '', dep: '' };
    UI.reg('doctors', { title: 'داکتران و کارمندان', render: function (el, arg) {
        if (arg && arg.dep != null) SQ.dep = arg.dep;
        var l = D.staff(null, true).filter(function (s) { return (!SQ.k || s.kind === SQ.k || (SQ.k === 'left' && s.status === 'left')) && (SQ.k === 'left' || s.status !== 'left') && (!SQ.dep || s.depId === SQ.dep) && (!SQ.q || [s.name, s.spec, s.phone, s.code].some(function (x) { return x && String(x).indexOf(SQ.q) !== -1; })); });
        var body = UI.page(el, { title: 'داکتران و کارمندان', search: { ph: 'جستجوی نام، تخصص یا تلفن', value: SQ.q, on: function (v) { SQ.q = v; UI.refresh(); } }, fab: { label: 'ثبت جدید', icon: 'fa-user-plus', fn: function () { staffForm(); } } });
        body.insertAdjacentHTML('beforeend', '<div class="pills">' + UI.pills([['', 'همه'], ['doctor', 'داکتران'], ['nurse', 'نرس‌ها'], ['tech', 'تکنالوژست‌ها'], ['staff', 'اداری'], ['left', 'منفک']], SQ.k, 'f') + '<select class="pb" id="s-dep">' + depOpts(SQ.dep, 'همهٔ بخش‌ها') + '</select></div>' +
            '<div class="cnt">' + fa(l.length) + ' نفر</div>' + (l.length ? '<div class="lst"><table><thead><tr><th>نام</th><th class="hm">بخش</th><th class="hm">تماس</th><th class="c hm">فیس</th><th class="c hm">سهم</th><th></th></tr></thead><tbody>' + l.map(function (s) {
                return '<tr class="rw" data-id="' + s.id + '"><td class="st" style="--sc:' + (s.status === 'left' ? '#94a3b8' : s.kind === 'doctor' ? '#2563eb' : '#16a34a') + '"><div class="who">' + H.avatar(s) + '<div><b>' + esc(s.name) + '</b><small>' + esc([KIND[s.kind], s.spec, s.code].filter(Boolean).join(' · ')) + '</small></div></div></td><td class="hm">' + esc(s.depId ? D.depName(s.depId) : 'همهٔ بخش‌ها') + '</td><td class="hm"><span class="ph">' + esc(s.phone || '—') + '</span></td><td class="c hm">' + (s.fee ? money(s.fee) : '—') + '</td><td class="c hm">' + (s.share ? fa(s.share) + '٪' : '—') + '</td><td class="k">' + UI.kb(s.id) + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-user-doctor', 'هنوز کسی ثبت نشده است.') + '</div>'));
        $$('[data-f]', body).forEach(function (b) { b.onclick = function () { SQ.k = b.getAttribute('data-f'); UI.refresh(); }; });
        $('#s-dep', body).onchange = function () { SQ.dep = this.value; UI.refresh(); };
        UI.bindRows(body, null, function (id) { var s = DB.get('staff', id); if (!s) return []; return [
            { icon: 'fa-pen', label: 'ویرایش', fn: function () { staffForm(s); } },
            s.kind === 'doctor' ? { icon: 'fa-ticket', label: 'نوبت‌های امروز', fn: function () { UI.go('opd', { date: E.today(), dep: '' }); } } : null,
            s.kind === 'doctor' ? { icon: 'fa-percent', label: 'گزارشِ سهمِ داکتر', fn: function () { UI.go('reports', { tab: 'share' }); } } : null,
            { icon: 'fa-money-check-dollar', label: 'پرداختِ معاش', fn: function () { UI.expForm && UI.expForm({ cat: 'معاش', staffId: id, amount: s.salary || '' }); } },
            s.phone ? { icon: 'fa-whatsapp', fab: true, label: 'پیامِ واتساپ', fn: function () { var st = D.settings(); UI.waCompose({ title: 'پیامِ واتساپ به ' + s.name, tpl: st.tplStaff, kind: 'staff', rows: [{ to: s.phone, kind: 'staff', name: s.name, v: { name: (s.kind === 'doctor' ? 'داکتر ' : '') + s.name, hospital: st.name || 'شفاخانه', date: E.jdate(E.today()) } }] }); } } : null,
            { icon: s.status === 'left' ? 'fa-user-check' : 'fa-user-slash', label: s.status === 'left' ? 'دوباره فعال' : 'منفک کردن', fn: function () { if (H.ro()) return; s.status = s.status === 'left' ? 'active' : 'left'; DB.put('staff', s); } },
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; var used = ['visits', 'labs', 'ops', 'adm'].some(function (c) { return DB.all(c).some(function (x) { return x.docId === id; }); }); if (used) { toast('برای این شخص سابقه ثبت شده است؛ می‌توانید او را منفک کنید.', true); return; } ask('«' + esc(s.name) + '» حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('staff', id); }); } }]; });
    } });

    // ═════════════ بستر (IPD) و وارد‌ها ═════════════
    function wardForm(w) {
        if (H.ro()) return; w = w || {};
        var d = dlg({ title: w.id ? 'ویرایشِ وارد' : 'واردِ جدید', size: 'sm', body: '<label class="fl">نامِ وارد / اتاق *</label><input class="in" id="w-n" value="' + esc(w.name || '') + '" placeholder="مثلاً واردِ داخلهٔ مردانه">' +
            '<label class="fl">بخش</label><select class="in" id="w-d">' + depOpts(w.depId || '', 'بدونِ بخشِ مشخص') + '</select>' +
            '<div class="fg"><div><label>تعدادِ بستر</label><input class="in" id="w-b" inputmode="numeric" value="' + esc(w.beds || '') + '"></div><div><label>نرخِ هر شب (' + cur() + ')</label><input class="in" id="w-r" inputmode="decimal" value="' + esc(w.rate || '') + '"></div></div>',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                var n = val(d, 'w-n'), b = Math.max(1, Math.min(200, E.num(val(d, 'w-b')) || 0)); if (!n || !E.num(val(d, 'w-b'))) { toast('نام و تعدادِ بستر را بنویسید.', true); return false; }
                var used = D.admitted().filter(function (a) { return a.wardId === w.id; }).reduce(function (m, a) { return Math.max(m, +a.bed || 0); }, 0);
                if (w.id && b < used) { toast('بسترِ شمارهٔ ' + fa(used) + ' اکنون اشغال است.', true); return false; }
                DB.put('wards', Object.assign({}, w, { name: n, depId: val(d, 'w-d') || null, beds: b, rate: E.num(val(d, 'w-r')) })); d.close(); toast('ذخیره شد.');
            } }, { label: 'انصراف' }] });
    }
    function freeBeds(wid) { var w = DB.get('wards', wid); if (!w) return []; var used = {}; D.admitted().forEach(function (a) { if (a.wardId === wid) used[a.bed] = 1; }); var r = []; for (var i = 1; i <= (+w.beds || 0); i++) if (!used[i]) r.push(i); return r; }
    function admitForm(o) {
        if (H.ro()) return; o = o || {};
        var W = D.wards(); if (!W.length) { toast('اول وارد‌ها و بسترها را ثبت کنید.', true); UI.go('ipd', { tab: 'wards' }); wardForm(); return; }
        var w0 = o.wardId || (W.filter(function (w) { return freeBeds(w.id).length; })[0] || W[0]).id;
        var d = dlg({ title: 'بستر کردنِ مریض', body: '<label class="fl">مریض</label>' + patPicker('a-p', o.pid) +
            '<div class="fg" style="margin-top:8px"><div><label>وارد</label><select class="in" id="a-w">' + opt(W.map(function (w) { return { v: w.id, l: w.name + ' (' + fa(freeBeds(w.id).length) + ' خالی)' }; }), w0) + '</select></div><div><label>بستر</label><select class="in" id="a-b"></select></div>' +
            '<div><label>داکترِ معالج</label><select class="in" id="a-doc">' + docOpts(o.docId || '', null) + '</select></div><div><label>تاریخِ بستر</label>' + H.jIn('a-d', E.today()) + '</div>' +
            '<div><label>نرخِ هر شب (' + cur() + ')</label><input class="in" id="a-r" inputmode="decimal"></div><div><label>پیش‌پرداخت (' + cur() + ')</label><input class="in" id="a-dp" inputmode="decimal" placeholder="اختیاری"></div>' +
            '<div class="full"><label>علتِ بستر / تشخیص</label><input class="in" id="a-why"></div></div><label class="chk"><input type="checkbox" id="a-wa"> اطلاع به مریض یا وارثین از راهِ واتساپ</label>',
            buttons: [{ label: 'بستر کردن', cls: 'pri', fn: function () {
                var pid = val(d, 'a-p'), wid = val(d, 'a-w'), bed = +val(d, 'a-b'), dt = H.rdJ(d, 'a-d', true);
                if (!pid) { toast('مریض را انتخاب کنید.', true); return false; } if (!bed) { toast('بسترِ خالی نیست.', true); return false; } if (dt === undefined) return false;
                if (D.admitted().some(function (a) { return a.pid === pid; })) { toast('این مریض اکنون بستر است.', true); return false; }
                var w = DB.get('wards', wid);
                var a = DB.put('adm', { pid: pid, wardId: wid, bed: bed, depId: w && w.depId || null, docId: val(d, 'a-doc') || null, date: dt || E.today(), reason: val(d, 'a-why'), rate: E.num(val(d, 'a-r')), status: 'in' });
                var dep = E.num(val(d, 'a-dp')); if (dep > 0) DB.put('pays', { pid: pid, amount: dep, date: a.date, method: 'نقد', note: 'پیش‌پرداختِ بستر', no: D.nextCode('receipt') });
                var wa = d.$('#a-wa').checked; d.close(); toast('مریض بستر شد.');
                if (wa) waAdm(a, 'tplAdmit');
            } }, { label: 'انصراف' }],
            onOpen: function (dd) {
                var fill = function () { var w = DB.get('wards', dd.$('#a-w').value), fb = freeBeds(w && w.id); dd.$('#a-b').innerHTML = fb.length ? fb.map(function (n) { return '<option value="' + n + '">بستر ' + fa(n) + '</option>'; }).join('') : '<option value="">بسترِ خالی نیست</option>'; dd.$('#a-r').value = w && w.rate ? w.rate : ''; };
                dd.$('#a-w').onchange = fill; fill(); bindPat(dd, 'a-p');
            } });
    }
    UI.admitForm = admitForm;
    function waAdm(a, tk) { var p = D.pat(a.pid), w = DB.get('wards', a.wardId) || {}; if (!p || !p.phone) { toast('شمارهٔ واتساپِ مریض ثبت نشده است.', true); return; } UI.waCompose({ title: tk === 'tplAdmit' ? 'اطلاعِ بستر' : 'اطلاعِ رخصت از شفاخانه', tpl: D.settings()[tk], kind: 'adm', rows: [{ to: p.phone, sid: p.id, name: p.name, kind: 'adm', v: D.vars(p, { ward: w.name || '', bed: fa(a.bed || ''), doctor: a.docId ? D.docName(a.docId) : '', date: E.jdate(tk === 'tplAdmit' ? a.date : a.out || E.today()) }) }] }); }
    function stayDays(a, out) { return Math.max(1, E.daysBetween(a.date, out || E.today())); }
    function discharge(a) {
        if (H.ro()) return;
        var p = D.pat(a.pid) || {}, w = DB.get('wards', a.wardId) || {};
        var d = dlg({ title: 'رخصت از شفاخانه — ' + esc(p.name || ''), size: 'sm', body: '<div class="muted" style="margin-bottom:8px">' + esc(w.name || '') + ' · بستر ' + fa(a.bed) + ' · از ' + E.jdate(a.date) + '</div>' +
            '<div class="fg"><div><label>تاریخِ رخصت</label>' + H.jIn('dc-d', E.today()) + '</div><div><label>نرخِ هر شب</label><input class="in" id="dc-r" inputmode="decimal" value="' + esc(a.rate || w.rate || 0) + '"></div></div>' +
            '<div id="dc-sum" class="card" style="margin:8px 0;padding:10px"></div><label class="fl">خلاصهٔ رخصت و هدایات</label><textarea class="in" id="dc-n" rows="3"></textarea>' +
            payChk('dc-pay', false, 'پولِ بستر همین حالا دریافت شد') + '<label class="chk"><input type="checkbox" id="dc-pr" checked> چاپِ خلاصهٔ رخصت</label><label class="chk"><input type="checkbox" id="dc-wa"> اطلاع به مریض از راهِ واتساپ</label>',
            buttons: [{ label: 'ثبتِ رخصت', cls: 'pri', fn: function () {
                var dt = H.rdJ(d, 'dc-d', true); if (dt === undefined) return false; dt = dt || E.today();
                if (dt < a.date) { toast('تاریخِ رخصت پیش از تاریخِ بستر است.', true); return false; }
                var rate = E.num(val(d, 'dc-r')), n = stayDays(a, dt);
                a.out = dt; a.outNote = val(d, 'dc-n'); a.status = 'out'; a.rate = rate;
                if (rate > 0) { var r = D.charge({ pid: a.pid, date: dt, src: { c: 'adm', id: a.id }, pay: d.$('#dc-pay').checked, items: [{ name: 'بستر — ' + (w.name || '') + ' (' + fa(n) + ' شب)', qty: n, price: rate, kind: 'bed', depId: a.depId || w.depId || null, docId: a.docId || null }] }); a.billId = r.bill.id; }
                DB.put('adm', a);
                var pr = d.$('#dc-pr').checked, wa = d.$('#dc-wa').checked; d.close(); toast('رخصت ثبت شد.');
                if (pr) printDischarge(a); if (wa) waAdm(a, 'tplDischarge');
            } }, { label: 'انصراف' }],
            onOpen: function (dd) { var up = function () { var dt = E.parseJ(dd.$('#dc-d').value) || E.today(), n = stayDays(a, dt), r = E.num(dd.$('#dc-r').value); dd.$('#dc-sum').innerHTML = 'مدتِ بستر: <b>' + fa(n) + ' شب</b> · مبلغ: <b>' + money(n * r) + ' ' + cur() + '</b> · باقیِ فعلیِ مریض: <b>' + money(D.balance(a.pid)) + '</b>'; }; dd.$('#dc-d').addEventListener('input', up); dd.$('#dc-r').addEventListener('input', up); up(); } });
    }
    function printDischarge(a) {
        var p = D.pat(a.pid) || {}, w = DB.get('wards', a.wardId) || {};
        H.printHTML('خلاصهٔ رخصت از شفاخانه', '<table><tr><th>مریض</th><td>' + esc(p.name || '') + (p.father ? ' ولد/بنت ' + esc(p.father) : '') + '</td><th>پرونده</th><td>' + fa(p.mrn || '') + '</td></tr><tr><th>وارد / بستر</th><td>' + esc(w.name || '') + ' — ' + fa(a.bed) + '</td><th>داکترِ معالج</th><td>' + esc(a.docId ? D.docName(a.docId) : '') + '</td></tr>' +
            '<tr><th>تاریخِ بستر</th><td>' + E.jdate(a.date) + '</td><th>تاریخِ رخصت</th><td>' + E.jdate(a.out || '') + '</td></tr><tr><th>علتِ بستر</th><td colspan="3">' + esc(a.reason || '') + '</td></tr><tr><th>خلاصه و هدایات</th><td colspan="3" style="white-space:pre-wrap">' + esc(a.outNote || '') + '</td></tr>' +
            '<tr><th>باقیِ حسابِ مریض</th><td colspan="3">' + money(D.balance(a.pid)) + ' ' + cur() + '</td></tr></table><p style="margin-top:50px">امضا و مهرِ داکتر: ____________________</p>');
    }
    function transfer(a) {
        if (H.ro()) return;
        var W = D.wards();
        var d = dlg({ title: 'تبدیلِ بستر', size: 'sm', body: '<label class="fl">وارد</label><select class="in" id="t-w">' + opt(W.map(function (w) { return { v: w.id, l: w.name }; }), a.wardId) + '</select><label class="fl">بستر</label><select class="in" id="t-b"></select>',
            buttons: [{ label: 'تبدیل', cls: 'pri', fn: function () { var b = +val(d, 't-b'); if (!b) return false; var w = DB.get('wards', val(d, 't-w')); a.wardId = w.id; a.bed = b; a.depId = w.depId || a.depId; DB.put('adm', a); d.close(); toast('بستر تبدیل شد.'); } }, { label: 'انصراف' }],
            onOpen: function (dd) { var f = function () { var fb = freeBeds(dd.$('#t-w').value); dd.$('#t-b').innerHTML = fb.map(function (n) { return '<option value="' + n + '">بستر ' + fa(n) + '</option>'; }).join('') || '<option value="">بسترِ خالی نیست</option>'; }; dd.$('#t-w').onchange = f; f(); } });
    }
    var IQ = { tab: 'beds' };
    UI.reg('ipd', { title: 'بستر و وارد‌ها', render: function (el, arg) {
        if (arg && arg.tab) IQ.tab = arg.tab;
        var W = D.wards(), adm = D.admitted(), bi = D.bedsInfo();
        var body = UI.page(el, { title: 'بستر و وارد‌ها', fab: IQ.tab === 'wards' ? { label: 'واردِ جدید', icon: 'fa-plus', fn: function () { wardForm(); } } : { label: 'بستر کردن', icon: 'fa-bed-pulse', fn: function () { admitForm(); } } });
        var h = '<div class="kpis"><div class="kpi"><div class="ic r"><i class="fas fa-bed-pulse"></i></div><div><b>' + fa(bi.used) + '</b><span>بستر اشغال</span></div></div><div class="kpi"><div class="ic g"><i class="fas fa-bed"></i></div><div><b>' + fa(Math.max(0, bi.total - bi.used)) + '</b><span>بستر خالی</span></div></div><div class="kpi"><div class="ic b"><i class="fas fa-percent"></i></div><div><b>' + fa(bi.total ? Math.round(bi.used * 100 / bi.total) : 0) + '٪</b><span>اشغال</span></div></div></div>' +
            '<div class="pills">' + UI.pills([['beds', 'نقشهٔ بسترها'], ['in', 'بسترشده‌ها (' + fa(adm.length) + ')'], ['out', 'رخصت‌شده‌ها'], ['wards', 'وارد‌ها']], IQ.tab, 'f') + '</div>';
        if (IQ.tab === 'beds') {
            h += W.length ? W.map(function (w) {
                var by = {}; adm.forEach(function (a) { if (a.wardId === w.id) by[a.bed] = a; });
                var cells = ''; for (var i = 1; i <= (+w.beds || 0); i++) { var a = by[i], p = a && D.pat(a.pid); cells += '<button class="bed ' + (a ? 'on' : '') + '" data-ward="' + w.id + '" data-bed="' + i + '"' + (a ? ' data-adm="' + a.id + '"' : '') + '><i class="fas ' + (a ? 'fa-bed-pulse' : 'fa-bed') + '"></i><b>' + fa(i) + '</b><small>' + esc(p ? p.name : 'خالی') + '</small></button>'; }
                return '<div class="card"><h3>' + esc(w.name) + '<span class="sp"></span><small class="muted">' + esc(w.depId ? D.depName(w.depId) : '') + ' · ' + fa(Object.keys(by).length) + ' / ' + fa(w.beds) + '</small></h3><div class="beds">' + cells + '</div></div>';
            }).join('') : '<div class="card">' + H.empty('fa-bed', 'هنوز واردی ثبت نشده است.') + '<div class="bar" style="justify-content:center"><button class="btn pri" id="i-addw">ثبتِ واردِ جدید</button></div></div>';
        } else if (IQ.tab === 'in' || IQ.tab === 'out') {
            var l = DB.all('adm').filter(function (a) { return a.status === IQ.tab; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
            h += '<div class="cnt">' + fa(l.length) + ' مریض</div>' + (l.length ? '<div class="lst"><table><thead><tr><th>مریض</th><th class="hm">وارد / بستر</th><th class="c">از</th><th class="c">' + (IQ.tab === 'in' ? 'روز' : 'تا') + '</th><th></th></tr></thead><tbody>' + l.slice(0, 300).map(function (a) {
                var p = D.pat(a.pid) || {}, w = DB.get('wards', a.wardId) || {};
                return '<tr class="rw" data-id="' + a.id + '"><td class="st" style="--sc:' + (a.status === 'in' ? '#dc2626' : '#16a34a') + '"><div class="who">' + H.avatar(p) + '<div><b>' + esc(p.name || '') + '</b><small>' + esc([a.reason, a.docId ? D.docName(a.docId) : ''].filter(Boolean).join(' · ')) + '</small></div></div></td><td class="hm">' + esc(w.name || '') + ' — ' + fa(a.bed) + '</td><td class="c">' + E.jdate(a.date) + '</td><td class="c">' + (a.status === 'in' ? fa(stayDays(a)) : E.jdate(a.out || '')) + '</td><td class="k">' + UI.kb(a.id) + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-bed', 'موردی نیست.') + '</div>');
        } else {
            h += W.length ? '<div class="lst"><table><thead><tr><th>وارد</th><th class="hm">بخش</th><th class="c">بستر</th><th class="c">نرخِ شب</th><th></th></tr></thead><tbody>' + W.map(function (w) { return '<tr class="rw" data-id="' + w.id + '"><td class="st" style="--sc:#7c3aed"><b>' + esc(w.name) + '</b></td><td class="hm">' + esc(w.depId ? D.depName(w.depId) : '—') + '</td><td class="c">' + fa(w.beds) + '</td><td class="c">' + money(w.rate || 0) + '</td><td class="k">' + UI.kb(w.id) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-bed', 'هنوز واردی ثبت نشده است.') + '</div>';
        }
        body.insertAdjacentHTML('beforeend', h);
        $$('[data-f]', body).forEach(function (b) { b.onclick = function () { IQ.tab = b.getAttribute('data-f'); UI.refresh(); }; });
        var aw = $('#i-addw', body); if (aw) aw.onclick = function () { wardForm(); };
        var admMenu = function (id) { var a = DB.get('adm', id); if (!a) return []; var p = D.pat(a.pid) || {}; return [
            a.status === 'in' ? { icon: 'fa-person-walking-arrow-right', label: 'رخصت از شفاخانه', fn: function () { discharge(a); } } : { icon: 'fa-print', label: 'چاپِ خلاصهٔ رخصت', fn: function () { printDischarge(a); } },
            a.status === 'in' ? { icon: 'fa-right-left', label: 'تبدیلِ بستر', fn: function () { transfer(a); } } : null,
            { icon: 'fa-flask', label: 'معاینهٔ لابراتوار', fn: function () { UI.labForm && UI.labForm({ pid: a.pid, docId: a.docId }); } },
            { icon: 'fa-pills', label: 'دوا از دواخانه', fn: function () { UI.saleForm && UI.saleForm({ pid: a.pid }); } },
            { icon: 'fa-money-bill-wave', label: 'دریافتِ پول', fn: function () { UI.payForm && UI.payForm(a.pid); } },
            { icon: 'fa-id-card', label: 'پروندهٔ مریض', fn: function () { patView(a.pid); } },
            p.phone ? { icon: 'fa-whatsapp', fab: true, label: a.status === 'in' ? 'اطلاعِ بستر' : 'اطلاعِ رخصت', fn: function () { waAdm(a, a.status === 'in' ? 'tplAdmit' : 'tplDischarge'); } } : null,
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('این ثبتِ بستر حذف شود؟' + (a.billId ? ' (بلِ همین بستر هم حذف می‌شود)' : ''), 'حذف', true).then(function (ok) { if (ok) { if (a.billId) DB.del('bills', a.billId); DB.del('adm', id); } }); } }]; };
        if (IQ.tab === 'beds') $$('.bed', body).forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-adm'); if (id) UI.kmenu(b, admMenu(id)); else admitForm({ wardId: b.getAttribute('data-ward') }); }; });
        else if (IQ.tab === 'wards') UI.bindRows(body, null, function (id) { var w = DB.get('wards', id); return w ? [{ icon: 'fa-pen', label: 'ویرایش', fn: function () { wardForm(w); } }, '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; if (DB.all('adm').some(function (a) { return a.wardId === id; })) { toast('برای این وارد سابقهٔ بستر ثبت شده است.', true); return; } ask('وارد «' + esc(w.name) + '» حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('wards', id); }); } }] : []; });
        else UI.bindRows(body, null, admMenu);
    } });

    // ═════════════ عملیاتِ جراحی ═════════════
    var OPST = { plan: 'تعیین‌شده', done: 'انجام شد', cancel: 'لغو شد' };
    UI.OPST = OPST;
    function opForm(o) {
        if (H.ro()) return; o = o || {};
        var d = dlg({ title: o.id ? 'ویرایشِ عملیات' : 'تعیینِ عملیات', body: (o.id ? '' : '<label class="fl">مریض</label>' + patPicker('op-p', o.pid)) +
            '<div class="fg" style="margin-top:8px"><div class="full"><label>نامِ عملیات *</label><input class="in" id="op-n" value="' + esc(o.name || '') + '" placeholder="مثلاً اپندکتومی، سزارین"></div>' +
            '<div><label>بخش</label><select class="in" id="op-dep">' + depOpts(o.depId || '', 'انتخاب') + '</select></div><div><label>جراح</label><select class="in" id="op-doc">' + docOpts(o.docId || '', null) + '</select></div>' +
            '<div><label>تاریخ</label>' + H.jIn('op-d', o.date || E.today()) + '</div><div><label>ساعت</label><input class="in" type="time" id="op-t" value="' + esc(o.time || '') + '"></div>' +
            '<div><label>اتاقِ عملیات</label><input class="in" id="op-r" value="' + esc(o.room || '') + '"></div><div><label>نوعِ بیهوشی</label><select class="in" id="op-an">' + opt(['عمومی', 'نخاعی', 'موضعی', 'بدونِ بیهوشی'], o.anesth || 'عمومی') + '</select></div>' +
            '<div><label>هزینهٔ عملیات (' + cur() + ')</label><input class="in" id="op-pr" inputmode="decimal" value="' + esc(o.price || '') + '"></div><div><label>یادداشت</label><input class="in" id="op-no" value="' + esc(o.note || '') + '"></div></div>' +
            (o.id ? '' : '<label class="chk"><input type="checkbox" id="op-wa"> اطلاع به مریض از راهِ واتساپ</label>'),
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                var pid = o.pid || val(d, 'op-p'), n = val(d, 'op-n'), dt = H.rdJ(d, 'op-d', true);
                if (!pid) { toast('مریض را انتخاب کنید.', true); return false; } if (!n) { toast('نامِ عملیات را بنویسید.', true); return false; } if (dt === undefined) return false;
                var x = DB.put('ops', Object.assign({}, o, { pid: pid, name: n, depId: val(d, 'op-dep') || null, docId: val(d, 'op-doc') || null, date: dt || E.today(), time: val(d, 'op-t'), room: val(d, 'op-r'), anesth: val(d, 'op-an'), price: E.num(val(d, 'op-pr')), note: val(d, 'op-no'), status: o.status || 'plan' }));
                var wa = d.$('#op-wa') && d.$('#op-wa').checked; d.close(); toast('ذخیره شد.');
                if (wa) waOp(x);
            } }, { label: 'انصراف' }],
            onOpen: function (dd) { if (!o.id) bindPat(dd, 'op-p'); } });
    }
    UI.opForm = opForm;
    function waOp(x) { var p = D.pat(x.pid); if (!p || !p.phone) { toast('شمارهٔ واتساپِ مریض ثبت نشده است.', true); return; } UI.waCompose({ title: 'اطلاعِ وقتِ عملیات', tpl: D.settings().tplSurgery, kind: 'op', rows: [{ to: p.phone, sid: p.id, name: p.name, kind: 'op', v: D.vars(p, { name: x.name, date: E.jdate(x.date), time: fa(x.time || ''), doctor: x.docId ? D.docName(x.docId) : '' }) }] }); }
    function opDone(x) {
        if (H.ro()) return;
        var d = dlg({ title: 'ثبتِ انجامِ عملیات', size: 'sm', body: '<p style="margin:0 0 8px">' + esc(x.name) + ' — ' + esc((D.pat(x.pid) || {}).name || '') + '</p><label class="fl">هزینهٔ عملیات (' + cur() + ')</label><input class="in" id="od-p" inputmode="decimal" value="' + esc(x.price || 0) + '"><label class="fl">گزارشِ عملیات</label><textarea class="in" id="od-r" rows="3">' + esc(x.report || '') + '</textarea>' + payChk('od-pay', false),
            buttons: [{ label: 'ثبت', cls: 'pri', fn: function () {
                var pr = E.num(val(d, 'od-p')); x.price = pr; x.report = val(d, 'od-r'); x.status = 'done';
                if (pr > 0 && !x.billId) { var r = D.charge({ pid: x.pid, date: x.date, src: { c: 'ops', id: x.id }, pay: d.$('#od-pay').checked, items: [{ name: 'عملیات — ' + x.name, qty: 1, price: pr, kind: 'surgery', depId: x.depId, docId: x.docId }] }); x.billId = r.bill.id; }
                DB.put('ops', x); d.close(); toast('ثبت شد.');
            } }, { label: 'انصراف' }] });
    }
    var OPQ = { st: 'plan' };
    UI.reg('ops', { title: 'عملیات جراحی', render: function (el) {
        var l = DB.all('ops').filter(function (o) { return OPQ.st === 'all' || o.status === OPQ.st; }).sort(function (a, b) { return OPQ.st === 'plan' ? ((a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1) : (a.date < b.date ? 1 : -1); });
        var body = UI.page(el, { title: 'عملیات جراحی', fab: { label: 'تعیینِ عملیات', icon: 'fa-plus', fn: function () { opForm(); } } });
        body.insertAdjacentHTML('beforeend', '<div class="pills">' + UI.pills([['plan', 'تعیین‌شده'], ['done', 'انجام‌شده'], ['cancel', 'لغوشده'], ['all', 'همه']], OPQ.st, 'f') + '</div><div class="cnt">' + fa(l.length) + ' عملیات</div>' +
            (l.length ? '<div class="lst"><table><thead><tr><th>عملیات / مریض</th><th class="hm">جراح</th><th class="c">تاریخ</th><th class="c hm">هزینه</th><th class="c">وضعیت</th><th></th></tr></thead><tbody>' + l.slice(0, 300).map(function (o) {
                var p = D.pat(o.pid) || {};
                return '<tr class="rw" data-id="' + o.id + '"><td class="st" style="--sc:' + ({ plan: '#d97706', done: '#16a34a', cancel: '#94a3b8' }[o.status]) + '"><b>' + esc(o.name) + '</b><br><small class="muted">' + esc(p.name || '') + ' · ' + fa(p.mrn || '') + '</small></td><td class="hm">' + esc(o.docId ? D.docName(o.docId) : '—') + '</td><td class="c">' + E.jdate(o.date) + (o.time ? '<br><small class="muted">' + fa(o.time) + '</small>' : '') + '</td><td class="c hm">' + money(o.price || 0) + '</td><td class="c">' + stPill({ plan: 'o', done: 'g', cancel: 'm' }[o.status], OPST[o.status]) + '</td><td class="k">' + UI.kb(o.id) + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-syringe', 'عملیاتی نیست.') + '</div>'));
        $$('[data-f]', body).forEach(function (b) { b.onclick = function () { OPQ.st = b.getAttribute('data-f'); UI.refresh(); }; });
        UI.bindRows(body, null, function (id) { var o = DB.get('ops', id); if (!o) return []; var p = D.pat(o.pid) || {}; return [
            o.status === 'plan' ? { icon: 'fa-circle-check', label: 'ثبتِ انجامِ عملیات', fn: function () { opDone(o); } } : null,
            { icon: 'fa-pen', label: 'ویرایش', fn: function () { opForm(o); } },
            { icon: 'fa-print', label: 'چاپ', fn: function () { H.printHTML('عملیات — ' + o.name, '<table><tr><th>مریض</th><td>' + esc(p.name || '') + ' — پرونده ' + fa(p.mrn || '') + '</td></tr><tr><th>عملیات</th><td>' + esc(o.name) + '</td></tr><tr><th>جراح</th><td>' + esc(o.docId ? D.docName(o.docId) : '') + '</td></tr><tr><th>تاریخ و ساعت</th><td>' + E.jdate(o.date) + ' ' + fa(o.time || '') + '</td></tr><tr><th>اتاق / بیهوشی</th><td>' + esc((o.room || '') + ' — ' + (o.anesth || '')) + '</td></tr><tr><th>گزارش</th><td style="white-space:pre-wrap">' + esc(o.report || o.note || '') + '</td></tr></table>'); } },
            p.phone ? { icon: 'fa-whatsapp', fab: true, label: 'اطلاعِ وقتِ عملیات', fn: function () { waOp(o); } } : null,
            o.status === 'plan' ? { icon: 'fa-ban', label: 'لغو', fn: function () { if (H.ro()) return; o.status = 'cancel'; DB.put('ops', o); } } : null,
            { icon: 'fa-id-card', label: 'پروندهٔ مریض', fn: function () { patView(o.pid); } },
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('این عملیات حذف شود؟' + (o.billId ? ' (بلِ آن هم حذف می‌شود)' : ''), 'حذف', true).then(function (ok) { if (ok) { if (o.billId) DB.del('bills', o.billId); DB.del('ops', id); } }); } }]; });
    } });

    // تصویر (لوگو) کوچک‌شده
    function resizeImg(file, max) {
        return new Promise(function (res, rej) {
            var fr = new FileReader(); fr.onerror = rej;
            fr.onload = function () { var im = new Image(); im.onload = function () { var s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/png')); }; im.onerror = rej; im.src = fr.result; };
            fr.readAsDataURL(file);
        });
    }
    UI.resizeImg = resizeImg;
})();
