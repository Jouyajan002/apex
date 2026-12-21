/* APEX EDUCATION — داشبورد، ورود و خروج، حاضری، متعلمین، صنف‌ها، استادان */
(function () {
    'use strict';
    var E = window.EDU, UI = window.EDUI; if (!E || !UI) return;
    var DB = E.DB, Auth = E.Auth, WA = E.WA, esc = E.esc, fa = E.fa, money = E.money, H = UI.h, D = UI.d, MK = UI.MK, MKC = UI.MKC;
    var $ = H.$, $$ = H.$$, toast = H.toast, dlg = H.dlg, ask = H.ask, opt = H.opt, val = H.val;

    function classOpts(sel, empty) { return opt(D.classes().map(function (c) { return { v: c.id, l: D.clsName(c.id) }; }), sel, empty); }
    UI.classOpts = classOpts;
    function lastGate(pid, date) { var l = DB.all('gate').filter(function (g) { return g.pid === pid && g.date === date; }).sort(function (a, b) { return a.at - b.at; }); return l; }
    function gateTimes(pid, date) { var l = lastGate(pid, date), i = l.filter(function (g) { return g.type === 'in'; })[0], o = l.filter(function (g) { return g.type === 'out'; }).pop(); return { in: i ? i.time : '', out: o ? o.time : '', last: l[l.length - 1] || null }; }
    UI.gateTimes = gateTimes;
    function beep(ok) {
        try {
            var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
            var c = UI._ac || (UI._ac = new C()), o = c.createOscillator(), g = c.createGain();
            o.frequency.value = ok ? 880 : 220; o.type = 'sine'; g.gain.value = 0.08; o.connect(g); g.connect(c.destination);
            o.start(); o.stop(c.currentTime + (ok ? 0.12 : 0.35));
        } catch (e) {}
    }

    // ═════════════ داشبورد ═════════════
    UI.reg('dash', { title: 'صفحه اصلی', render: function (el) {
        var t = E.today(), st = D.dayStats(t), bal = D.balances(), due = 0, dueN = 0, set = D.settings();
        var act = D.students();
        act.forEach(function (s) { var b = bal[s.id] || 0; if (b > 0.009) { due += b; dueN++; } });
        var mk = E.monthKey(t), r = E.monthRange(mk), inc = 0, exp = 0;
        DB.all('pay').forEach(function (p) { if (p.date >= r[0] && p.date <= r[1]) inc += +p.amount || 0; });
        DB.all('exp').forEach(function (x) { if (x.date >= r[0] && x.date <= r[1]) exp += +x.amount || 0; });
        var gates = DB.all('gate').filter(function (g) { return g.date === t; }).sort(function (a, b) { return b.at - a.at; });
        var lastBy = {}; gates.slice().reverse().forEach(function (g) { lastBy[g.pid] = g; });
        var inside = Object.keys(lastBy).filter(function (k) { return lastBy[k].type === 'in' && lastBy[k].kind === 'student'; }).length;
        var marked = st.p + st.l + st.a + st.e, pct = marked ? Math.round((st.p + st.l) * 100 / marked) : 0;
        var pend = DB.all('walog').filter(function (m) { return m.status === 'pending' || m.status === 'failed'; }).length;
        var cur = esc(set.currency || '');
        var kv = function (l, v, c, sm) { return '<div class="r"><span>' + l + '</span><b class="' + (c || '') + '">' + v + (sm ? '<small>' + sm + '</small>' : '') + '</b></div>'; };
        var QA = [['gate', 'fa-id-card-clip', 'ورود و خروج', 'c1'], ['att', 'fa-clipboard-check', 'حاضری صنف', 'c2'], ['stu', 'fa-user-plus', 'متعلم جدید', 'c3'], ['pay', 'fa-money-bill-wave', 'دریافت فیس', 'c5'],
            ['exam', 'fa-file-signature', 'امتحان جدید', 'c6'], ['exp', 'fa-receipt', 'مصرف جدید', 'c4'], ['notice', 'fa-bullhorn', 'اعلان جدید', 'c8'], ['wa', 'fa-whatsapp', 'پیام‌های واتساپ', 'c7']];
        var qa = QA.map(function (q) { return '<button data-qa="' + q[0] + '"><span class="qi ' + q[3] + '"><i class="' + (q[0] === 'wa' ? 'fab ' : 'fas ') + q[1] + '"></i>' + (q[0] === 'wa' && pend ? '<span class="qd" style="background:#ef4444">' + fa(Math.min(pend, 9)) + '</span>' : '') + '</span>' + q[2] + '</button>'; }).join('');
        // ۷ روزِ گذشته
        var days = []; for (var i = 6; i >= 0; i--) days.push(E.addDays(t, -i));
        var byDay = {}; DB.all('att').forEach(function (a) { if (days.indexOf(a.date) !== -1) { var x = byDay[a.date] || (byDay[a.date] = { p: 0, n: 0 }); Object.keys(a.marks || {}).forEach(function (k) { x.n++; if (a.marks[k] === 'p' || a.marks[k] === 'l') x.p++; }); } });
        var chart = '<div style="display:flex;align-items:flex-end;gap:8px;height:150px;padding:8px 4px 0">' + days.map(function (d) {
            var x = byDay[d], v = x && x.n ? Math.round(x.p * 100 / x.n) : 0;
            return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end" title="' + E.jdate(d) + '"><small class="muted" style="font-size:10.5px">' + (x ? fa(v) + '٪' : '') + '</small><div style="width:100%;max-width:30px;border-radius:7px 7px 3px 3px;background:' + (x ? (v >= 85 ? 'var(--org)' : v >= 65 ? '#fbbf24' : 'var(--bad)') : 'var(--soft)') + ';height:' + (x ? Math.max(5, v) : 5) + '%"></div><small class="muted" style="font-size:10.5px;white-space:nowrap">' + E.weekday(d) + '</small></div>';
        }).join('') + '</div>';
        var feed = gates.slice(0, 6).map(function (g) {
            var p = g.kind === 'staff' ? DB.get('staff', g.pid) : DB.get('students', g.pid); if (!p) return '';
            return '<div class="it"><span class="bar4" style="background:' + (g.type === 'in' ? 'var(--ok)' : 'var(--blue)') + '"></span><span class="ic qi ' + (g.type === 'in' ? 'c5' : 'c3') + '" style="width:30px;height:30px"><i class="fas ' + (g.type === 'in' ? 'fa-right-to-bracket' : 'fa-right-from-bracket') + '"></i></span>' +
                '<div class="tx"><b>' + esc(p.name) + '</b><small>' + (g.kind === 'staff' ? esc(p.role || 'کارمند') : esc(D.clsName(p.classId))) + '</small></div><div class="vl">' + fa(g.time) + '<small>' + (g.type === 'in' ? 'ورود' : 'خروج') + '</small></div></div>';
        }).join('');
        var LISTS = [['students', 'fa-user-graduate', 'لیست متعلمین', '#2563eb'], ['classes', 'fa-chalkboard', 'لیست صنف‌ها', '#c2410c'], ['att', 'fa-clipboard-check', 'لیست حاضری', '#16a34a'], ['gate', 'fa-door-open', 'لیست ورود و خروج', '#7c3aed'],
            ['fees', 'fa-file-invoice-dollar', 'لیست فیس‌ها', '#0369a1'], ['exams', 'fa-file-signature', 'لیست امتحانات', '#be185d'], ['staff', 'fa-chalkboard-user', 'لیست استادان', '#a16207'], ['exp', 'fa-receipt', 'لیست مصارف', '#dc2626'],
            ['tt', 'fa-table-cells', 'تقسیمِ اوقات', '#0f766e'], ['notices', 'fa-bullhorn', 'لیست اعلانات', '#ea580c']];
        var lists = LISTS.map(function (l) { return '<button data-go="' + l[0] + '"><i class="fas ' + l[1] + '" style="color:' + l[3] + '"></i>' + l[2] + '</button>'; }).join('');
        var h = UI.topbar() + '<div class="e-body"><div id="e-banner"></div>' +
            '<div class="dash-grid"><div class="dash-col">' +
            '<div class="biz-row">' + (set.logo ? '<span class="bi lg" style="background-image:url(' + esc(set.logo) + ')"></span>' : '<span class="bi"><i class="fas fa-school"></i></span>') + '<b>' + esc(set.name || (Auth.session() && Auth.session().wsName) || 'مکتبِ من') + '</b></div>' +
            '<div class="card"><h3>وضعیتِ امروز<span class="sp"></span><small class="muted" style="font-weight:600">' + E.weekday(t) + ' ' + E.jlong(t) + '</small></h3><div class="kv">' +
            kv('متعلمینِ فعال', fa(act.length)) + kv('حاضر', fa(st.p + st.l), 'g', '(' + fa(pct) + '٪)') + kv('غایب', fa(st.a), 'rd') + kv('تأخیر', fa(st.l), 'o') + kv('ثبت‌نشده', fa(st.un)) + kv('اکنون داخلِ مکتب', fa(inside)) + '</div></div>' +
            '<div class="card"><h3>وضعیتِ مالی<span class="sp"></span><small class="muted" style="font-weight:600">' + E.monthName(mk) + '</small></h3><div class="kv">' +
            kv('دریافتِ فیس', money(inc), 'g', cur) + kv('باقیِ فیس (' + fa(dueN) + ' نفر)', money(due), 'rd', cur) + kv('مصارف', money(exp), '', cur) + kv('خالص', money(inc - exp), inc - exp >= 0 ? 'g' : 'rd', cur) + '</div></div></div>' +
            '<div class="dash-col"><div style="position:relative"><div class="gsearch" style="margin:0"><i class="fas fa-magnifying-glass"></i><input id="d-q" placeholder="جستجو روی تمام بخش ها" autocomplete="off"></div><div id="d-res" class="gres-pop" hidden style="top:50px"></div></div>' +
            '<div class="card"><h3>دسترسی سریع/روزنامچه</h3><div class="qa">' + qa + '</div></div>' +
            '<div class="card"><h3>نمودارِ حاضریِ هفتگی</h3>' + chart + '</div></div>' +
            '<div class="dash-col"><div class="card"><h3>آخرین ورود و خروج<span class="sp"></span><button class="lnk" data-go="gate">مشاهده همه</button></h3><div class="feed">' + (feed || H.empty('fa-door-closed', 'امروز هنوز ورود یا خروجی ثبت نشده')) + '</div></div>' +
            '<div class="card"><h3>لیست ها</h3><div class="lists">' + lists + '</div></div></div></div></div>';
        el.innerHTML = h;
        UI.bindTop(el);
        $$('[data-go]', el).forEach(function (b) { b.onclick = function () { UI.go(b.getAttribute('data-go')); }; });
        $$('[data-qa]', el).forEach(function (b) { b.onclick = function () {
            var q = b.getAttribute('data-qa');
            if (q === 'stu') { if (!D.classes().length) { toast('اول صنف بسازید.', true); UI.go('classes'); return; } studentForm(); }
            else if (q === 'pay') { if (UI.payForm) UI.payForm(); }
            else if (q === 'exam') { if (UI.examForm) UI.examForm(); }
            else if (q === 'exp') { if (UI.expForm) UI.expForm(); }
            else if (q === 'notice') { if (UI.noticeForm) UI.noticeForm(); }
            else UI.go(q);
        }; });
        // جستجو روی تمام بخش‌ها: متعلمین، استادان، صنف‌ها
        var q = $('#d-q', el), res = $('#d-res', el);
        q.oninput = function () {
            var v = E.en(q.value.trim()).toUpperCase(); if (!v) { res.hidden = true; return; }
            var m = function (x) { return x && String(x).toUpperCase().indexOf(v) !== -1; };
            var out = [];
            D.students(true).forEach(function (s) { if (m(s.name) || m(s.code) || m(s.phone) || m(s.father)) out.push(['s', s.id, s.name, 'متعلم · ' + D.clsName(s.classId) + ' · ' + (s.code || ''), 'fa-user-graduate']); });
            D.staff(true).forEach(function (s) { if (m(s.name) || m(s.code) || m(s.phone)) out.push(['t', s.id, s.name, (s.role || 'کارمند') + ' · ' + (s.code || ''), 'fa-chalkboard-user']); });
            D.classes().forEach(function (c) { if (m(D.clsName(c.id))) out.push(['c', c.id, D.clsName(c.id), 'صنف · ' + fa(D.inClass(c.id).length) + ' متعلم', 'fa-chalkboard']); });
            res.hidden = false;
            res.innerHTML = out.slice(0, 12).map(function (o, i) { return '<div class="li" style="cursor:pointer;padding:8px" data-i="' + i + '"><i class="fas ' + o[4] + '" style="color:var(--org);width:20px"></i><div class="sp"><b>' + esc(o[2]) + '</b><small>' + esc(o[3]) + '</small></div></div>'; }).join('') || '<div class="muted" style="padding:10px">چیزی پیدا نشد</div>';
            $$('[data-i]', res).forEach(function (d) { d.onclick = function () { var o = out[+d.getAttribute('data-i')]; res.hidden = true; q.value = ''; if (o[0] === 's') studentView(o[1]); else if (o[0] === 't') UI.go('staff'); else UI.go('students', { classId: o[1] }); }; });
        };
        q.onblur = function () { setTimeout(function () { res.hidden = true; }, 200); };
    } });

    function attTiles(cur) { return UI.tiles([['gate', 'fa-id-card-clip', 'ورود و خروج', 'gate'], ['att', 'fa-clipboard-check', 'حاضریِ صنف', 'att'], ['month', 'fa-calendar-days', 'گزارشِ ماهانه', 'reports', { tab: 'att' }]], cur); }
    // ═════════════ ورود و خروج (حاضریِ الکترونیکی) ═════════════
    var GMODE = 'auto', GLAST = null, _stream = null, _camT = null;
    function findPerson(code) {
        code = E.en(String(code || '')).trim().toUpperCase(); if (!code) return null;
        var s = DB.all('students').filter(function (x) { return String(x.code || '').toUpperCase() === code; })[0];
        if (s) return { kind: 'student', p: s };
        var t = DB.all('staff').filter(function (x) { return String(x.code || '').toUpperCase() === code; })[0];
        if (t) return { kind: 'staff', p: t };
        return null;
    }
    function gateLog(kind, p, forceType) {
        if (H.ro()) return null;
        var t = E.today(), time = E.nowTime(), l = lastGate(p.id, t), last = l[l.length - 1];
        var type = forceType || (GMODE !== 'auto' ? GMODE : (!last || last.type === 'out' ? 'in' : 'out'));
        if (last && Date.now() - last.at < 60000 && (last.type === type || (!forceType && GMODE === 'auto'))) return { dup: true, type: last.type, time: last.time, p: p, kind: kind };   // اسکنِ دوباره در یک دقیقه = همان ثبتِ قبلی
        DB.put('gate', { pid: p.id, kind: kind, type: type, date: t, time: time, at: Date.now() });
        var set = D.settings(), late = false, wa = null;
        if (kind === 'student') {
            if (type === 'in' && p.classId) {
                var cur = D.markOf(p.id, t, p.classId);
                late = time > (set.lateAfter || '23:59');
                if (!cur || cur === 'a') D.setMark(p.classId, t, p.id, late ? 'l' : 'p', true);
                else late = cur === 'l';
            }
            var want = type === 'in' ? (late && set.notifyLate ? 'late' : set.notifyIn ? 'in' : null) : (set.notifyOut ? 'out' : null);
            if (want && p.phone) {
                var text = WA.fill(want === 'late' ? set.tplLate : want === 'in' ? set.tplIn : set.tplOut, D.vars(p, { time: fa(time) }));
                wa = WA.queue([{ to: p.phone, text: text, params: [text], sid: p.id, kind: want }]);
            }
        }
        return { type: type, time: time, p: p, kind: kind, late: late, wa: wa };
    }
    UI.gateLog = gateLog;
    function showResult(box, r, code) {
        if (!box) return;
        if (!r) { box.className = 'gres err'; box.innerHTML = '<i class="fas fa-circle-xmark" style="font-size:40px;color:var(--bad)"></i><div class="big">پیدا نشد</div><div class="muted">کدِ «' + esc(code) + '» به هیچ متعلم یا کارمندی تعلق ندارد.</div>'; beep(false); return; }
        var p = r.p;
        box.className = 'gres ' + (r.type === 'in' ? 'in' : 'out');
        box.innerHTML = UI.h.avatar(p) + '<div class="big">' + esc(p.name) + '</div><div class="muted">' + (r.kind === 'staff' ? esc(p.role || 'کارمند') : esc(D.clsName(p.classId)) + ' · ' + esc(p.code || '')) + '</div>' +
            '<div style="font-size:20px;font-weight:800;color:' + (r.type === 'in' ? 'var(--ok)' : 'var(--pri)') + '"><i class="fas ' + (r.type === 'in' ? 'fa-right-to-bracket' : 'fa-right-from-bracket') + '"></i> ' + (r.type === 'in' ? 'ورود' : 'خروج') + ' — ' + fa(r.time) + '</div>' +
            (r.dup ? '<span class="pill o">همین الان ثبت شده بود</span>' : '') + (r.late ? '<span class="pill o">با تأخیر</span>' : '') +
            '<small class="muted" id="g-wa"></small>';
        beep(!r.dup);
        if (r.wa) r.wa.then(function (x) { var w = $('#g-wa'); if (!w) return; w.innerHTML = !x.queued ? '' : x.sent ? '<i class="fab fa-whatsapp" style="color:var(--ok)"></i> پیام به والدین فرستاده شد' : x.manual ? '<i class="fab fa-whatsapp"></i> پیام در «پیام‌های واتساپ» آمادهٔ ارسال است' : '<i class="fab fa-whatsapp" style="color:var(--bad)"></i> ارسالِ پیام ناموفق بود'; });
        else if (r.kind === 'student' && !p.phone && !r.dup) { var w = $('#g-wa'); if (w) w.textContent = 'شمارهٔ واتساپِ والدین ثبت نشده است.'; }
    }
    function stopCam() { try { if (_stream) _stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} _stream = null; clearTimeout(_camT); }
    UI.reg('gate', { title: 'ورود و خروج', noAuto: true, onChange: function () { if (UI._gateList && document.getElementById('g-list')) UI._gateList(); }, render: function (el) {
        stopCam();
        var t = E.today(), hasCam = 'BarcodeDetector' in window && navigator.mediaDevices;
        var body = UI.page(el, { title: 'ورود و خروج' });
        body.insertAdjacentHTML('beforeend', attTiles('gate') + '<div class="gate"><div><div class="card"><h3><i class="fas fa-barcode"></i>اسکنِ کارت یا نوشتنِ کد<span class="sp"></span>' +
            '<div class="seg" id="g-mode"><button data-m="auto">خودکار</button><button data-m="in">فقط ورود</button><button data-m="out">فقط خروج</button></div></h3>' +
            '<input class="in scan" id="g-scan" placeholder="اسکنِ کارت یا نوشتنِ کد" autocomplete="off">' +
            '<div class="bar" style="margin:10px 0 0"><input class="in grow" id="g-find" placeholder="یا جستجو با نام…">' + (hasCam ? '<button class="btn" id="g-cam"><i class="fas fa-camera"></i>کمره</button>' : '') + '</div>' +
            '<div id="g-sug" class="list"></div><div id="g-camw" hidden style="margin-top:10px"><video class="cam" id="g-video" playsinline muted></video></div></div>' +
            '<div class="gres" id="g-res"><i class="fas fa-id-card-clip" style="font-size:38px;color:var(--line)"></i><div class="muted">کارتِ متعلم یا کارمند را اسکن کنید.<br>ورودِ اول = حاضر (پس از ' + fa(D.settings().lateAfter) + ' = تأخیر) و پیام به والدین.</div></div></div>' +
            '<div class="card"><h3><i class="fas fa-list"></i>ورود و خروجِ امروز<span class="sp"></span><small class="muted">' + E.jlong(t) + '</small></h3><div class="bar"><input class="in grow" id="g-q" placeholder="جستجو…"><select class="in" id="g-f">' + opt([{ v: '', l: 'همه' }, { v: 'in', l: 'ورود' }, { v: 'out', l: 'خروج' }, { v: 'staff', l: 'کارمندان' }], '') + '</select></div><div class="list" id="g-list"></div></div></div>');
        UI.bindTiles(el);
        $$('#g-mode button', el).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === GMODE); b.onclick = function () { GMODE = b.getAttribute('data-m'); $$('#g-mode button', el).forEach(function (x) { x.classList.toggle('on', x === b); }); $('#g-scan').focus(); }; });
        var scan = $('#g-scan', el), res = $('#g-res', el);
        var doCode = function (code) {
            var f = findPerson(code); var r = f ? gateLog(f.kind, f.p) : null;
            if (f && !r) return; showResult(res, r, code); list();
        };
        scan.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); var v = scan.value; scan.value = ''; if (v.trim()) doCode(v); } };
        var find = $('#g-find', el), sug = $('#g-sug', el);
        find.oninput = function () {
            var q = find.value.trim(); if (!q) { sug.innerHTML = ''; return; }
            var all = D.students().map(function (s) { return { kind: 'student', p: s }; }).concat(D.staff().map(function (s) { return { kind: 'staff', p: s }; }));
            var m = all.filter(function (x) { return (x.p.name + ' ' + (x.p.code || '') + ' ' + (x.p.father || '')).indexOf(q) !== -1; }).slice(0, 6);
            sug.innerHTML = m.map(function (x, i) { var g = gateTimes(x.p.id, t); return '<div class="li">' + UI.h.avatar(x.p) + '<div class="sp"><b>' + esc(x.p.name) + '</b><small>' + (x.kind === 'staff' ? 'کارمند' : esc(D.clsName(x.p.classId))) + (g.in ? ' · ورود ' + fa(g.in) : '') + (g.out ? ' · خروج ' + fa(g.out) : '') + '</small></div><button class="btn sm ok" data-i="' + i + '" data-t="in">ورود</button><button class="btn sm" data-i="' + i + '" data-t="out">خروج</button></div>'; }).join('') || '<div class="muted" style="padding:8px">پیدا نشد</div>';
            $$('button[data-i]', sug).forEach(function (b) { b.onclick = function () { var x = m[+b.getAttribute('data-i')]; var r = gateLog(x.kind, x.p, b.getAttribute('data-t')); if (r) { showResult(res, r); list(); find.value = ''; sug.innerHTML = ''; scan.focus(); } }; });
        };
        var cam = $('#g-cam', el);
        if (cam) cam.onclick = function () {
            var w = $('#g-camw', el); if (_stream) { stopCam(); w.hidden = true; return; }
            var det; try { det = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] }); } catch (e) { try { det = new window.BarcodeDetector(); } catch (_) { toast('کمره برای اسکن پشتیبانی نمی‌شود.', true); return; } }
            navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (s) {
                _stream = s; w.hidden = false; var v = $('#g-video', el); v.srcObject = s; v.play();
                var lastCode = '', lastAt = 0;
                var loop = function () {
                    if (!_stream || !document.body.contains(v)) { stopCam(); return; }
                    det.detect(v).then(function (codes) {
                        var c = codes && codes[0] && codes[0].rawValue;
                        if (c && (c !== lastCode || Date.now() - lastAt > 4000)) { lastCode = c; lastAt = Date.now(); doCode(c); }
                    }).catch(function () {}).then(function () { _camT = setTimeout(loop, 350); });
                };
                loop();
            }, function () { toast('دسترسی به کمره داده نشد.', true); });
        };
        function list() {
            var q = ($('#g-q') || {}).value || '', f = ($('#g-f') || {}).value || '';
            var l = DB.all('gate').filter(function (g) { return g.date === t; }).sort(function (a, b) { return b.at - a.at; });
            var rows = l.map(function (g) { var p = g.kind === 'staff' ? DB.get('staff', g.pid) : DB.get('students', g.pid); return { g: g, p: p }; })
                .filter(function (x) { return x.p && (!q || x.p.name.indexOf(q) !== -1 || String(x.p.code || '').toUpperCase().indexOf(q.toUpperCase()) !== -1) && (!f || (f === 'staff' ? x.g.kind === 'staff' : x.g.type === f)); });
            $('#g-list').innerHTML = rows.slice(0, 200).map(function (x) {
                return '<div class="li">' + UI.h.avatar(x.p) + '<div class="sp"><b>' + esc(x.p.name) + '</b><small>' + (x.g.kind === 'staff' ? 'کارمند' : esc(D.clsName(x.p.classId))) + '</small></div><span class="pill ' + (x.g.type === 'in' ? 'g' : 'b') + '">' + (x.g.type === 'in' ? 'ورود' : 'خروج') + ' ' + fa(x.g.time) + '</span>' + UI.kb(x.g.id) + '</div>';
            }).join('') || H.empty('fa-door-closed', 'امروز چیزی ثبت نشده');
            $$('[data-kb]', $('#g-list')).forEach(function (b) { b.onclick = function (ev) {
                ev.stopPropagation(); var g = DB.get('gate', b.getAttribute('data-kb')); if (!g) return;
                UI.kmenu(b, [g.kind === 'student' ? { icon: 'fa-id-badge', label: 'پروفایلِ متعلم', fn: function () { studentView(g.pid); } } : null,
                    g.kind === 'student' ? { icon: 'fa-clipboard-check', label: 'حاضریِ صنف', fn: function () { var st = DB.get('students', g.pid); UI.go('att', { classId: st && st.classId }); } } : null,
                    { icon: 'fa-trash-can', label: 'حذفِ این ثبت', danger: true, fn: function () { if (H.ro()) return; ask('این ثبتِ ورود/خروج حذف شود؟ (حاضریِ صنف تغییر نمی‌کند)', 'حذف', true).then(function (ok) { if (ok) { DB.del('gate', g.id); list(); } }); } }]);
            }; });
        }
        UI._gateList = list;
        $('#g-q', el).oninput = list; $('#g-f', el).onchange = list;
        list();
        setTimeout(function () { scan.focus(); }, 50);
        // اسکنرِ کیبوردی: هر جای صفحه تایپ شود، به خانهٔ اسکن می‌رود
        el.addEventListener('click', function (e) { if (!e.target.closest('input,select,button,textarea')) scan.focus(); });
    } });

    // ═════════════ حاضریِ صنف ═════════════
    var ATT = { classId: '', date: '' };
    UI.reg('att', { title: 'حاضریِ صنف', render: function (el, arg) {
        if (arg && arg.classId) ATT.classId = arg.classId;
        if (arg && arg.date) ATT.date = arg.date;
        var cl = D.classes();
        var body = UI.page(el, { title: 'حاضریِ صنف', tools: [{ icon: 'fas fa-calendar-days', title: 'گزارشِ ماه', fn: function () { UI.go('reports', { tab: 'att', classId: ATT.classId, month: E.monthKey(ATT.date || E.today()) }); } }] });
        if (!cl.length) { body.insertAdjacentHTML('beforeend', attTiles('att') + '<div class="card">' + H.empty('fa-chalkboard', 'اول صنف‌ها را بسازید.') + '<div style="text-align:center"><button class="btn pri" id="a-mk">ساختِ صنف</button></div></div>'); UI.bindTiles(el); $('#a-mk', el).onclick = function () { UI.go('classes'); }; return; }
        if (!ATT.classId || !D.cls(ATT.classId)) ATT.classId = cl[0].id;
        if (!ATT.date) ATT.date = E.today();
        var cid = ATT.classId, date = ATT.date, list = D.inClass(cid), rec = D.attRec(cid, date) || {}, m = rec.marks || {}, nt = rec.notified || {};
        var c = { p: 0, a: 0, l: 0, e: 0, u: 0 }; list.forEach(function (s) { var v = m[s.id]; if (v) c[v]++; else c.u++; });
        var absToSend = list.filter(function (s) { return m[s.id] === 'a' && !nt[s.id] && s.phone; }).length;
        body.insertAdjacentHTML('beforeend', attTiles('att') + '<div class="pills"><select class="pb" id="a-c">' + classOpts(cid) + '</select>' +
            '<button class="pb" id="a-prev" title="روزِ قبل"><i class="fas fa-chevron-right"></i></button><input class="pb dt" id="a-d" value="' + E.jdate(date) + '"><button class="pb" id="a-next" title="روزِ بعد"><i class="fas fa-chevron-left"></i></button>' +
            '<button class="pb' + (date === E.today() ? ' on' : '') + '" id="a-today">امروز</button><span class="muted" style="font-size:12.5px">' + E.weekday(date) + '</span></div>' +
            '<div class="pills"><span class="chip g">حاضر ' + fa(c.p) + '</span><span class="chip r">غایب ' + fa(c.a) + '</span><span class="chip o">تأخیر ' + fa(c.l) + '</span><span class="chip b">رخصت ' + fa(c.e) + '</span><span class="chip">ثبت‌نشده ' + fa(c.u) + '</span></div>' +
            '<div class="bar" style="justify-content:center"><button class="btn ok" id="a-all"><i class="fas fa-check-double"></i>همه حاضر</button><button class="btn" id="a-rest"><i class="fas fa-user-xmark"></i>باقی غایب</button>' +
            '<button class="btn wa" id="a-wa"' + (absToSend ? '' : ' disabled') + '><i class="fab fa-whatsapp"></i>پیام به والدینِ غایبین (' + fa(absToSend) + ')</button><button class="btn" id="a-month"><i class="fas fa-calendar-days"></i>گزارشِ ماه</button></div>' +
            (list.length ? '<div class="lst"><table><thead><tr><th class="c">#</th><th>نام</th><th class="hm c">ورود / خروج</th><th class="c">حاضری</th></tr></thead><tbody>' +
                list.map(function (s, i) { var g = gateTimes(s.id, date), mv = m[s.id]; return '<tr><td class="c st" style="--sc:' + ({ p: '#16a34a', a: '#dc2626', l: '#d97706', e: '#6366f1' }[mv] || '#cbd5e1') + '">' + fa(s.roll || i + 1) + '</td><td><div class="who">' + UI.h.avatar(s) + '<div><b>' + esc(s.name) + '</b><small>' + esc(s.father ? 'فرزندِ ' + s.father : s.code || '') + '</small></div></div></td><td class="hm muted c">' + (g.in ? fa(g.in) : '—') + ' / ' + (g.out ? fa(g.out) : '—') + '</td><td class="c"><div class="att" data-s="' + s.id + '">' + ['p', 'a', 'l', 'e'].map(function (k) { return '<button data-v="' + k + '" class="' + (m[s.id] === k ? 'on' : '') + '" title="' + MK[k] + '">' + MK[k].charAt(0) + '</button>'; }).join('') + '</div>' + (nt[s.id] ? ' <i class="fab fa-whatsapp" style="color:var(--ok)" title="به والدین خبر داده شد"></i>' : '') + '</td></tr>'; }).join('') +
                '</tbody></table></div>' : '<div class="card">' + H.empty('fa-user-graduate', 'در این صنف متعلمی ثبت نشده است.') + '</div>'));
        UI.bindTiles(el);
        var setD = function (d) { ATT.date = d; UI.refresh(); };
        $('#a-c', el).onchange = function () { ATT.classId = this.value; UI.refresh(); };
        $('#a-prev', el).onclick = function () { setD(E.addDays(date, -1)); };
        $('#a-next', el).onclick = function () { setD(E.addDays(date, 1)); };
        $('#a-today', el).onclick = function () { setD(E.today()); };
        $('#a-d', el).onchange = function () { var d = E.parseJ(this.value); if (d) setD(d); else { toast('تاریخ را به شکلِ ۱۴۰۵/۰۱/۱۵ بنویسید.', true); this.value = E.jdate(date); } };
        $('#a-month', el).onclick = function () { UI.go('reports', { tab: 'att', classId: cid, month: E.monthKey(date) }); };
        var bulk = function (v, onlyEmpty) {
            if (H.ro()) return;
            var r = D.attRec(cid, date) || { id: cid + '|' + date, classId: cid, date: date, marks: {}, notified: {} };
            r.marks = r.marks || {};
            list.forEach(function (s) { if (!onlyEmpty || !r.marks[s.id]) r.marks[s.id] = v; });
            DB.put('att', r);
        };
        $('#a-all', el).onclick = function () { bulk('p', true); };
        $('#a-rest', el).onclick = function () { bulk('a', true); };
        $$('.att', el).forEach(function (g) {
            g.addEventListener('click', function (e) {
                var b = e.target.closest('button'); if (!b || H.ro()) return;
                var sid = g.getAttribute('data-s'), v = b.getAttribute('data-v');
                D.setMark(cid, date, sid, D.markOf(sid, date, cid) === v ? '' : v);
            });
        });
        $('#a-wa', el).onclick = function () {
            if (H.ro()) return;
            var r = D.attRec(cid, date); if (!r) return;
            var set = D.settings(), msgs = [];
            r.notified = r.notified || {};
            list.forEach(function (s) { if (r.marks[s.id] === 'a' && !r.notified[s.id] && s.phone) { var text = WA.fill(set.tplAbsent, D.vars(s, { date: E.jdate(date) })); msgs.push({ to: s.phone, text: text, params: [text], sid: s.id, kind: 'absent' }); r.notified[s.id] = true; } });
            DB.put('att', r);
            WA.queue(msgs).then(function (x) { toast(x.sent ? fa(x.sent) + ' پیام فرستاده شد.' : fa(x.queued) + ' پیام آمادهٔ ارسال است.', false, x.sent ? null : { label: 'ارسال', fn: function () { UI.go('wa'); } }); });
        };
    } });

    // ═════════════ متعلمین ═════════════
    var SQ = { q: '', c: '', st: 'active', sort: 'name' };
    function resizeImg(file, max) {
        return new Promise(function (res, rej) {
            var fr = new FileReader();
            fr.onload = function () { var im = new Image(); im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.82)); }; im.onerror = rej; im.src = fr.result; };
            fr.onerror = rej; fr.readAsDataURL(file);
        });
    }
    UI.resizeImg = resizeImg;
    function studentForm(s, cb) {
        if (H.ro()) return;
        s = s || { status: 'active', admission: E.today(), classId: SQ.c || '' };
        var photo = s.photo || '';
        var d = dlg({ title: s.id ? 'ویرایشِ متعلم' : 'متعلمِ تازه', size: 'lg', body:
            '<div class="fg"><div><label>نامِ کامل *</label><input class="in" id="f-name" value="' + esc(s.name || '') + '"></div>' +
            '<div><label>نامِ پدر</label><input class="in" id="f-father" value="' + esc(s.father || '') + '"></div>' +
            '<div><label>صنف *</label><select class="in" id="f-class">' + classOpts(s.classId, 'انتخابِ صنف') + '</select></div>' +
            '<div><label>نمبرِ مسلسل در صنف</label><input class="in" id="f-roll" inputmode="numeric" value="' + esc(s.roll || '') + '"></div>' +
            '<div><label>جنسیت</label><select class="in" id="f-gender">' + opt([{ v: '', l: '—' }, { v: 'm', l: 'پسر' }, { v: 'f', l: 'دختر' }], s.gender || '') + '</select></div>' +
            '<div><label>تاریخِ تولد</label>' + H.jIn('f-dob', s.dob, '۱۳۹۵/۰۱/۰۱') + '</div>' +
            '<div><label>نامِ سرپرست / والد</label><input class="in" id="f-guardian" value="' + esc(s.guardian || '') + '"></div>' +
            '<div><label>شمارهٔ واتساپِ والدین</label><input class="in" id="f-phone" dir="ltr" placeholder="07xxxxxxxx" value="' + esc(s.phone || '') + '"></div>' +
            '<div><label>شمارهٔ دوم</label><input class="in" id="f-phone2" dir="ltr" value="' + esc(s.phone2 || '') + '"></div>' +
            '<div><label>تاریخِ شمولیت</label>' + H.jIn('f-adm', s.admission) + '</div>' +
            '<div><label>فیسِ ماهانه (خالی = فیسِ صنف)</label><input class="in" id="f-fee" inputmode="decimal" value="' + esc(s.fee == null ? '' : s.fee) + '"></div>' +
            '<div><label>تخفیفِ ماهانه</label><input class="in" id="f-disc" inputmode="decimal" value="' + esc(s.discount || '') + '"></div>' +
            '<div><label>کدِ کارت</label><input class="in" id="f-code" dir="ltr" value="' + esc(s.code || '') + '" placeholder="خودکار"></div>' +
            '<div><label>وضعیت</label><select class="in" id="f-status">' + opt([{ v: 'active', l: 'فعال' }, { v: 'left', l: 'فارغ / منفک' }], s.status || 'active') + '</select></div>' +
            '<div class="full"><label>آدرس</label><input class="in" id="f-addr" value="' + esc(s.address || '') + '"></div>' +
            '<div class="full"><label>یادداشت</label><textarea class="in" id="f-notes" rows="2">' + esc(s.notes || '') + '</textarea></div>' +
            '<div class="full"><label>عکس</label><div class="bar" style="margin:0"><span id="f-ph">' + UI.h.avatar({ name: s.name, photo: photo }) + '</span><input type="file" accept="image/*" id="f-photo"><button class="btn sm" id="f-phx" type="button">حذفِ عکس</button></div></div></div>',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                var o = Object.assign({}, s);
                o.name = val(d, 'f-name'); o.father = val(d, 'f-father'); o.classId = val(d, 'f-class'); o.roll = E.en(val(d, 'f-roll'));
                o.gender = val(d, 'f-gender'); o.guardian = val(d, 'f-guardian'); o.phone = E.en(val(d, 'f-phone')); o.phone2 = E.en(val(d, 'f-phone2'));
                var fee = val(d, 'f-fee'); o.fee = fee === '' ? '' : E.num(fee); o.discount = E.num(val(d, 'f-disc')) || 0;
                o.status = val(d, 'f-status'); o.address = val(d, 'f-addr'); o.notes = val(d, 'f-notes'); o.photo = photo;
                var dob = H.rdJ(d, 'f-dob'); if (dob === undefined) return false; o.dob = dob;
                var adm = H.rdJ(d, 'f-adm'); if (adm === undefined) return false; o.admission = adm;
                if (!o.name) { toast('نامِ متعلم را بنویسید.', true); return false; }
                if (!o.classId) { toast('صنف را انتخاب کنید.', true); return false; }
                var code = E.en(val(d, 'f-code')).toUpperCase();
                if (code) { var dup = DB.all('students').concat(DB.all('staff')).filter(function (x) { return x.id !== s.id && String(x.code || '').toUpperCase() === code; })[0]; if (dup) { toast('این کدِ کارت برای «' + esc(dup.name) + '» است.', true); return false; } o.code = code; }
                else o.code = D.nextCode('student');
                var saved = DB.put('students', o); d.close(); toast('ذخیره شد.'); if (cb) cb(saved);
            } }, { label: 'انصراف' }],
            onOpen: function (d2) {
                d2.$('#f-photo').onchange = function () { var f = this.files && this.files[0]; if (!f) return; resizeImg(f, 220).then(function (u) { photo = u; d2.$('#f-ph').innerHTML = UI.h.avatar({ photo: u }); }); };
                d2.$('#f-phx').onclick = function () { photo = ''; d2.$('#f-ph').innerHTML = UI.h.avatar({ name: s.name }); };
            } });
    }
    UI.studentForm = studentForm;
    function studentView(id) {
        var s = DB.get('students', id); if (!s) return;
        var t = E.today(), mk = E.monthKey(t), r = E.monthRange(mk), yr = E.addDays(t, -365);
        var cnt = { p: 0, a: 0, l: 0, e: 0 }, cm = { p: 0, a: 0, l: 0, e: 0 };
        DB.all('att').forEach(function (a) { var v = a.marks && a.marks[id]; if (!v) return; if (a.date >= yr) cnt[v]++; if (a.date >= r[0] && a.date <= r[1]) cm[v]++; });
        var tot = cnt.p + cnt.a + cnt.l + cnt.e, pct = tot ? Math.round((cnt.p + cnt.l) * 100 / tot) : 0;
        var inv = DB.all('inv').filter(function (x) { return x.sid === id; }), pay = DB.all('pay').filter(function (x) { return x.sid === id; });
        var bal = D.balance(id), cur = esc(D.settings().currency || '');
        var tx = inv.map(function (x) { return { d: x.date || '', t: x.title || ('فیسِ ' + E.monthName(x.period)), a: (+x.amount || 0) - (+x.discount || 0), k: 'i' }; })
            .concat(pay.map(function (x) { return { d: x.date, t: 'دریافت' + (x.no ? ' (رسید ' + fa(x.no) + ')' : ''), a: -(+x.amount || 0), k: 'p' }; })).sort(function (a, b) { return a.d < b.d ? 1 : -1; }).slice(0, 12);
        var ex = DB.all('marks').filter(function (m) { return m.sid === id; }).map(function (m) { var e = DB.get('exams', m.examId); if (!e) return ''; var tt = 0, mx = 0; (e.subjects || []).forEach(function (sb) { tt += +((m.s || {})[sb.name]) || 0; mx += +sb.max || 0; }); var pc = mx ? Math.round(tt * 100 / mx) : 0; return '<div class="li"><div class="sp"><b>' + esc(e.title) + '</b><small>' + E.jdate(e.date) + '</small></div><span class="pill ' + (pc >= 50 ? 'g' : 'r') + '">' + fa(tt) + ' / ' + fa(mx) + ' — ' + fa(pc) + '٪</span></div>'; }).join('');
        var gl = DB.all('gate').filter(function (g) { return g.pid === id; }).sort(function (a, b) { return b.at - a.at; }).slice(0, 8).map(function (g) { return '<div class="li"><div class="sp"><small>' + E.weekday(g.date) + ' ' + E.jdate(g.date) + '</small></div><span class="pill ' + (g.type === 'in' ? 'g' : 'b') + '">' + (g.type === 'in' ? 'ورود' : 'خروج') + ' ' + fa(g.time) + '</span></div>'; }).join('');
        var d = dlg({ title: esc(s.name), size: 'lg', body:
            '<div class="bar"><div class="who">' + UI.h.avatar(s).replace('class="av"', 'class="av" style="width:64px;height:64px;font-size:24px"') + '<div><b style="font-size:16px">' + esc(s.name) + '</b><small>' + esc(s.father ? 'فرزندِ ' + s.father + ' · ' : '') + esc(D.clsName(s.classId)) + ' · کد ' + esc(s.code || '') + (s.status === 'left' ? ' · <span class="pill r">منفک</span>' : '') + '</small></div></div></div>' +
            '<div class="kpis"><div class="kpi"><div class="ic g"><i class="fas fa-user-check"></i></div><div><b>' + fa(pct) + '٪</b><span>حاضری (یک سال)</span></div></div>' +
            '<div class="kpi"><div class="ic r"><i class="fas fa-user-xmark"></i></div><div><b>' + fa(cm.a) + '</b><span>غیرحاضریِ ' + E.monthName(mk) + '</span></div></div>' +
            '<div class="kpi"><div class="ic o"><i class="fas fa-clock"></i></div><div><b>' + fa(cm.l) + '</b><span>تأخیرِ ' + E.monthName(mk) + '</span></div></div>' +
            '<div class="kpi"><div class="ic ' + (bal > 0 ? 'r' : 'g') + '"><i class="fas fa-wallet"></i></div><div><b>' + money(Math.abs(bal)) + '</b><span>' + (bal > 0 ? 'باقیِ فیس' : bal < 0 ? 'پیش‌پرداخت' : 'تسویه') + ' ' + cur + '</span></div></div></div>' +
            '<div class="grid2"><div><h4 style="margin:4px 0 6px">مشخصات</h4><div class="list">' +
            [['سرپرست', s.guardian], ['واتساپِ والدین', s.phone ? '<span class="ph">' + esc(s.phone) + '</span>' : ''], ['شمارهٔ دوم', s.phone2 ? '<span class="ph">' + esc(s.phone2) + '</span>' : ''], ['تاریخِ تولد', E.jdate(s.dob)], ['شمولیت', E.jdate(s.admission)], ['فیسِ ماهانه', money(D.stuFee(s)) + (s.discount ? ' (تخفیف ' + money(s.discount) + ')' : '')], ['آدرس', esc(s.address || '')], ['یادداشت', esc(s.notes || '')]]
                .filter(function (x) { return x[1]; }).map(function (x) { return '<div class="li"><span class="muted" style="width:110px">' + x[0] + '</span><div class="sp">' + (x[0] === 'سرپرست' ? esc(x[1]) : x[1]) + '</div></div>'; }).join('') + '</div>' +
            '<h4 style="margin:14px 0 6px">ورود و خروجِ اخیر</h4><div class="list">' + (gl || '<span class="muted">—</span>') + '</div></div>' +
            '<div><h4 style="margin:4px 0 6px">حسابِ فیس</h4><div class="list">' + (tx.map(function (x) { return '<div class="li"><div class="sp"><b>' + esc(x.t) + '</b><small>' + E.jdate(x.d) + '</small></div><b style="color:' + (x.k === 'p' ? 'var(--ok)' : 'var(--ink)') + '">' + money(Math.abs(x.a)) + '</b></div>'; }).join('') || '<span class="muted">—</span>') + '</div>' +
            '<h4 style="margin:14px 0 6px">نتایجِ امتحانات</h4><div class="list">' + (ex || '<span class="muted">—</span>') + '</div></div></div>',
            buttons: [{ label: '<i class="fas fa-pen"></i>ویرایش', cls: 'pri', fn: function (dd) { dd.close(); studentForm(s); } },
                { label: '<i class="fas fa-money-bill-wave"></i>دریافتِ فیس', fn: function (dd) { dd.close(); if (UI.payForm) UI.payForm(id); } },
                { label: '<i class="fab fa-whatsapp"></i>پیام به والدین', cls: 'wa', fn: function () { if (!s.phone) { toast('شمارهٔ واتساپِ والدین ثبت نشده است.', true); return false; } msgDlg([s]); return false; } },
                { label: '<i class="fas fa-id-card"></i>کارت', fn: function () { printCards([s]); return false; } },
                { label: '<i class="fas fa-trash-can"></i>حذف', cls: 'bad', fn: function (dd) {
                    if (H.ro()) return false;
                    var has = inv.length || pay.length;
                    ask(has ? 'این متعلم حسابِ فیس دارد. بهتر است وضعیت را «منفک» کنید تا سابقه بماند. باز هم حذف شود؟' : 'متعلم «' + esc(s.name) + '» حذف شود؟', 'حذف', true).then(function (ok) { if (ok) { DB.del('students', id); dd.close(); toast('حذف شد.'); } });
                    return false;
                } }] });
    }
    UI.studentView = studentView;
    function msgDlg(list) {
        var d = dlg({ title: 'پیامِ واتساپ به والدین', body: '<p class="muted" style="margin:0 0 8px">' + fa(list.length) + ' گیرنده. نام‌ها با {student} و {guardian} جای‌گذاری می‌شوند.</p><textarea class="in" id="m-t" rows="5">محترم {guardian}، </textarea>',
            buttons: [{ label: '<i class="fab fa-whatsapp"></i>ارسال', cls: 'wa', fn: function () {
                var tpl = d.$('#m-t').value.trim(); if (!tpl) return false;
                var msgs = list.filter(function (s) { return s.phone; }).map(function (s) { var text = WA.fill(tpl, D.vars(s)); return { to: s.phone, text: text, params: [text], sid: s.id, kind: 'msg' }; });
                if (msgs.length === 1 && !WA.auto()) { WA.open(msgs[0].to, msgs[0].text); d.close(); return; }
                WA.queue(msgs).then(function (x) { d.close(); toast(x.sent ? fa(x.sent) + ' پیام فرستاده شد.' : fa(x.queued) + ' پیام آمادهٔ ارسال است.', false, x.sent ? null : { label: 'ارسال', fn: function () { UI.go('wa'); } }); });
            } }, { label: 'انصراف' }] });
    }
    UI.msgDlg = msgDlg;
    // ── بارکد (Code 128-B) برای کارتِ متعلم/کارمند ──
    var C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
    function barcode(txt, h) {
        txt = String(txt || '').replace(/[^\x20-\x7e]/g, '');
        var codes = [104], sum = 104; for (var i = 0; i < txt.length; i++) { var c = txt.charCodeAt(i) - 32; codes.push(c); sum += c * (i + 1); }
        codes.push(sum % 103); codes.push(106);
        var x = 10, bars = '';
        codes.forEach(function (c) { var p = C128[c]; for (var j = 0; j < p.length; j++) { var w = +p[j]; if (j % 2 === 0) bars += '<rect x="' + x + '" y="0" width="' + w + '" height="' + h + '"/>'; x += w; } });
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (x + 10) + ' ' + h + '" width="' + (x + 10) * 1.6 + '" height="' + h + '" style="max-width:100%">' + bars + '</svg>';
    }
    UI.barcode = barcode;
    function printCards(list, kind) {
        var st = D.settings();
        var html = list.map(function (s) {
            return '<div class="card"><div style="display:flex;gap:10px;align-items:center">' + (s.photo ? '<img src="' + esc(s.photo) + '" style="width:64px;height:76px;object-fit:cover;border-radius:6px;border:1px solid #ccc">' : '<div style="width:64px;height:76px;border:1px dashed #999;border-radius:6px"></div>') +
                '<div><b style="font-size:15px">' + esc(s.name) + '</b><div class="muted">' + (kind === 'staff' ? esc(s.role || 'کارمند') : esc(s.father ? 'فرزندِ ' + s.father : '') + '<br>' + esc(D.clsName(s.classId))) + '</div><div class="muted" style="font-size:11px">' + esc(st.name || '') + (st.year ? ' — ' + esc(st.year) : '') + '</div></div></div>' +
                '<div style="text-align:center;margin-top:6px">' + barcode(s.code || '', 44) + '<div style="font-size:12px;letter-spacing:2px">' + esc(s.code || '') + '</div></div></div>';
        }).join('');
        H.printHTML(kind === 'staff' ? 'کارت‌های کارمندان' : 'کارت‌های متعلمین', html);
    }
    UI.printCards = printCards;
    function importCsv() {
        if (H.ro()) return;
        var d = dlg({ title: 'واردکردنِ متعلمین از فایلِ CSV / اکسل', body: '<p class="muted" style="margin:0 0 8px;line-height:2">فایلِ اکسل را «CSV» ذخیره کنید. ستون‌ها به این ترتیب: <b>نام، نامِ پدر، صنف، نامِ سرپرست، شمارهٔ واتساپ، فیسِ ماهانه</b>. صنف‌هایی که نیستند ساخته می‌شوند. ردیفِ اول (عنوان‌ها) اگر بود نادیده گرفته می‌شود.</p><input type="file" accept=".csv,text/csv" id="ic-f"><div id="ic-p" class="muted" style="margin-top:8px"></div>',
            buttons: [{ label: 'واردکردن', cls: 'pri', fn: function () {
                var rows = d._rows || []; if (!rows.length) { toast('فایل را انتخاب کنید.', true); return false; }
                var byName = {}; D.classes().forEach(function (c) { byName[D.clsName(c.id)] = c.id; byName[c.name] = c.id; });
                var n = 0;
                rows.forEach(function (r) {
                    var name = (r[0] || '').trim(); if (!name) return;
                    var cn = (r[2] || '').trim(), cid = byName[cn];
                    if (!cid && cn) { var c = DB.put('classes', { name: cn, order: D.classes().length + 1 }, true); cid = byName[cn] = c.id; }
                    DB.put('students', { name: name, father: (r[1] || '').trim(), classId: cid || '', guardian: (r[3] || '').trim(), phone: E.en(r[4] || '').trim(), fee: r[5] ? E.num(r[5]) : '', status: 'active', admission: E.today(), code: D.nextCode('student') }, true);
                    n++;
                });
                E.emit('change', {}); E.Sync.soon(); d.close(); toast(fa(n) + ' متعلم وارد شد.');
            } }, { label: 'انصراف' }],
            onOpen: function (dd) {
                dd.$('#ic-f').onchange = function () {
                    var f = this.files[0]; if (!f) return; var fr = new FileReader();
                    fr.onload = function () {
                        var txt = String(fr.result).replace(/^\ufeff/, ''), rows = [], row = [], cur = '', q = false;
                        for (var i = 0; i < txt.length; i++) { var ch = txt[i]; if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; } else if (ch === '"') q = true; else if (ch === ',' || ch === ';' || ch === '\t') { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch; }
                        if (cur || row.length) { row.push(cur); rows.push(row); }
                        rows = rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
                        if (rows.length && /نام|name/i.test(rows[0][0] || '')) rows.shift();
                        d._rows = rows; dd.$('#ic-p').textContent = fa(rows.length) + ' ردیف خوانده شد. نمونه: ' + (rows[0] || []).slice(0, 4).join('، ');
                    };
                    fr.readAsText(f, 'utf-8');
                };
            } });
    }
    function stuMenu(id) {
        var s = DB.get('students', id); if (!s) return [];
        return [{ icon: 'fa-id-badge', label: 'پروفایل و حساب', fn: function () { studentView(id); } },
            { icon: 'fa-pen', label: 'ویرایش', fn: function () { studentForm(DB.get('students', id)); } },
            { icon: 'fa-money-bill-wave', label: 'دریافتِ فیس', fn: function () { if (UI.payForm) UI.payForm(id); } },
            { icon: 'fa-clipboard-check', label: 'حاضریِ صنف', fn: function () { UI.go('att', { classId: s.classId }); } },
            { icon: 'fa-whatsapp', fab: true, label: 'پیام به والدین', fn: function () { if (!s.phone) { toast('شمارهٔ واتساپِ والدین ثبت نشده است.', true); return; } msgDlg([s]); } },
            { icon: 'fa-id-card', label: 'چاپِ کارت', fn: function () { printCards([s]); } },
            '-',
            { icon: s.status === 'left' ? 'fa-user-check' : 'fa-user-slash', label: s.status === 'left' ? 'فعال کردن' : 'منفک کردن', fn: function () { if (H.ro()) return; s.status = s.status === 'left' ? 'active' : 'left'; DB.put('students', s); } },
            { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () {
                if (H.ro()) return;
                var has = DB.all('inv').some(function (x) { return x.sid === id; }) || DB.all('pay').some(function (x) { return x.sid === id; });
                ask(has ? 'این متعلم حسابِ فیس دارد. بهتر است «منفک» شود تا سابقه بماند. باز هم حذف شود؟' : 'متعلم «' + esc(s.name) + '» حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('students', id); });
            } }];
    }
    UI.stuMenu = stuMenu;
    UI.reg('students', { title: 'لیست متعلمین', render: function (el, arg) {
        if (arg && arg.classId != null) SQ.c = arg.classId;
        var bal = D.balances();
        var body = UI.page(el, { title: 'لیست متعلمین', search: { ph: 'جستجوی متعلمین (نام، پدر، کد، شماره)', value: SQ.q, on: function (v) { SQ.q = v; draw(); } },
            tools: [{ icon: 'fas fa-ellipsis-vertical', title: 'گزینه‌ها', menu: function () {
                var l = UI._stuList || [];
                return [{ icon: 'fa-id-card', label: 'چاپِ کارت‌های همین فهرست', fn: function () { printCards(l); } },
                    { icon: 'fa-whatsapp', fab: true, label: 'پیام به والدینِ همین فهرست', fn: function () { msgDlg(l.filter(function (s) { return s.phone; })); } },
                    { icon: 'fa-file-csv', label: 'خروجیِ اکسل (CSV)', fn: function () { H.saveFile('students-' + E.today() + '.csv', H.csv([['کد', 'نام', 'پدر', 'صنف', 'نمبر', 'سرپرست', 'واتساپ', 'شمارهٔ دوم', 'فیسِ ماهانه', 'باقیِ فیس', 'وضعیت']].concat(l.map(function (s) { return [s.code, s.name, s.father, D.clsName(s.classId), s.roll, s.guardian, s.phone, s.phone2, D.stuFee(s), bal[s.id] || 0, s.status === 'left' ? 'منفک' : 'فعال']; }))), 'text/csv'); } },
                    { icon: 'fa-file-import', label: 'واردکردن از اکسل (CSV)', fn: importCsv },
                    { icon: 'fa-print', label: 'چاپِ فهرست', fn: function () { H.printHTML('فهرستِ متعلمین' + (SQ.c ? ' — ' + D.clsName(SQ.c) : ''), '<table><tr><th>#</th><th>کد</th><th>نام</th><th>پدر</th><th>صنف</th><th>واتساپ</th></tr>' + l.map(function (s, i) { return '<tr><td class="c">' + fa(i + 1) + '</td><td>' + esc(s.code || '') + '</td><td>' + esc(s.name) + '</td><td>' + esc(s.father || '') + '</td><td>' + esc(D.clsName(s.classId)) + '</td><td dir="ltr">' + esc(s.phone || '') + '</td></tr>'; }).join('') + '</table>'); } },
                    '-', { icon: 'fa-chalkboard', label: 'صنف‌ها', fn: function () { UI.go('classes'); } }];
            } }],
            fab: { label: 'اضافه کردن', icon: 'fa-user-plus', fn: function () { if (!D.classes().length) { toast('اول صنف بسازید.', true); UI.go('classes'); return; } studentForm(); } } });
        body.insertAdjacentHTML('beforeend', '<div class="pills">' + UI.pills([['active', 'فعال'], ['left', 'منفک'], ['all', 'همه']], SQ.st, 'st') +
            '<select class="pb" id="s-c">' + classOpts(SQ.c, 'همهٔ صنف‌ها') + '</select>' +
            '<select class="pb" id="s-sort">' + opt([{ v: 'name', l: 'ترتیبِ نام' }, { v: 'class', l: 'ترتیبِ صنف' }, { v: 'code', l: 'ترتیبِ کد' }, { v: 'due', l: 'بیشترین باقیِ فیس' }, { v: 'new', l: 'تازه‌ترین' }], SQ.sort) + '</select></div>' +
            '<div class="pills" id="s-chips"></div><div class="cnt" id="s-cnt"></div><div id="s-list"></div>');
        var draw = function () {
            var q = E.en(SQ.q.trim()).toUpperCase(), all = D.students(true).filter(function (s) { return (SQ.st === 'all' || (SQ.st === 'left' ? s.status === 'left' : s.status !== 'left')) && (!SQ.c || s.classId === SQ.c) && (!q || [s.name, s.father, s.code, s.phone, s.guardian].join(' ').toUpperCase().indexOf(q) !== -1); });
            var srt = { name: function (a, b) { return String(a.name).localeCompare(String(b.name), 'fa'); }, class: function (a, b) { return D.clsName(a.classId).localeCompare(D.clsName(b.classId), 'fa') || (+a.roll || 0) - (+b.roll || 0); }, code: function (a, b) { return String(a.code).localeCompare(String(b.code), 'en', { numeric: true }); }, due: function (a, b) { return (bal[b.id] || 0) - (bal[a.id] || 0); }, new: function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); } };
            all.sort(srt[SQ.sort] || srt.name);
            UI._stuList = all;
            var due = 0, dn = 0; all.forEach(function (s) { var b = bal[s.id] || 0; if (b > 0.009) { due += b; dn++; } });
            $('#s-chips').innerHTML = '<span class="chip r">باقیِ فیس ' + money(due) + ' <small>(' + fa(dn) + ' نفر)</small></span><span class="chip b">' + fa(all.length) + ' متعلم</span>';
            $('#s-cnt').textContent = fa(all.length) + ' از ' + fa(D.students(true).length) + ' متعلم';
            $('#s-list').innerHTML = all.length ? '<div class="lst"><table><thead><tr><th>نامِ متعلم</th><th class="hm">پدر</th><th>صنف</th><th class="hm">واتساپِ والدین</th><th class="c">باقیِ فیس</th><th></th></tr></thead><tbody>' +
                all.slice(0, 500).map(function (s) { var b = bal[s.id] || 0; return '<tr class="rw" data-id="' + s.id + '"><td class="st" style="--sc:' + (s.status === 'left' ? '#94a3b8' : b > 0.009 ? '#dc2626' : '#2563eb') + '"><div class="who">' + UI.h.avatar(s) + '<div><b>' + esc(s.name) + '</b><small>' + esc(s.code || '') + (s.status === 'left' ? ' · منفک' : '') + '</small></div></div></td><td class="hm">' + esc(s.father || '') + '</td><td>' + esc(D.clsName(s.classId)) + '</td><td class="hm"><span class="ph">' + esc(s.phone || '—') + '</span></td><td class="c"><span class="v" style="color:' + (b > 0.009 ? 'var(--bad)' : 'var(--blue)') + '">' + money(b) + '<small>' + (b > 0.009 ? 'باقی' : 'تسویه') + '</small></span></td><td class="k">' + UI.kb(s.id) + '</td></tr>'; }).join('') +
                '</tbody></table></div>' + (all.length > 500 ? '<div class="cnt" style="margin-top:8px">۵۰۰ ردیفِ اول نشان داده شد؛ برای دیدنِ بقیه جستجو کنید.</div>' : '') : '<div class="card">' + H.empty('fa-user-graduate', D.students(true).length ? 'با این فیلتر متعلمی پیدا نشد.' : 'هنوز متعلمی ثبت نشده است.') + '</div>';
            UI.bindRows($('#s-list'), studentView, stuMenu);
        };
        $$('[data-st]', body).forEach(function (b) { b.onclick = function () { SQ.st = b.getAttribute('data-st'); $$('[data-st]', body).forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; });
        $('#s-c', body).onchange = function () { SQ.c = this.value; draw(); };
        $('#s-sort', body).onchange = function () { SQ.sort = this.value; draw(); };
        draw();
    } });

    // ═════════════ صنف‌ها ═════════════
    function classForm(c) {
        if (H.ro()) return;
        c = c || { order: D.classes().length + 1 };
        var d = dlg({ title: c.id ? 'ویرایشِ صنف' : 'صنفِ تازه', body: '<div class="fg"><div><label>نامِ صنف *</label><input class="in" id="c-name" value="' + esc(c.name || '') + '" placeholder="مثلاً صنفِ اول"></div>' +
            '<div><label>شعبه / بخش</label><input class="in" id="c-sec" value="' + esc(c.section || '') + '" placeholder="الف، ب، صبح، …"></div>' +
            '<div><label>استادِ نگران</label><select class="in" id="c-t">' + opt(D.staff().map(function (t) { return { v: t.id, l: t.name }; }), c.teacherId || '', '—') + '</select></div>' +
            '<div><label>اتاق</label><input class="in" id="c-room" value="' + esc(c.room || '') + '"></div>' +
            '<div><label>فیسِ ماهانه</label><input class="in" id="c-fee" inputmode="decimal" value="' + esc(c.fee || '') + '"></div>' +
            '<div><label>ترتیبِ نمایش</label><input class="in" id="c-ord" inputmode="numeric" value="' + esc(c.order || '') + '"></div></div>',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                var o = Object.assign({}, c, { name: val(d, 'c-name'), section: val(d, 'c-sec'), teacherId: val(d, 'c-t'), room: val(d, 'c-room'), fee: E.num(val(d, 'c-fee')), order: E.num(val(d, 'c-ord')) });
                if (!o.name) { toast('نامِ صنف را بنویسید.', true); return false; }
                DB.put('classes', o); d.close(); toast('ذخیره شد.');
            } }, { label: 'انصراف' }] });
    }
    UI.classForm = classForm;
    function promote() {
        if (H.ro()) return;
        var d = dlg({ title: 'ارتقا / انتقالِ متعلمین', size: 'sm', body: '<label class="fl">از صنف</label><select class="in" id="p-a">' + classOpts('', 'انتخاب') + '</select><label class="fl">به صنف</label><select class="in" id="p-b">' + classOpts('', 'انتخاب') + '</select><p class="muted" style="line-height:1.9">همهٔ متعلمینِ فعالِ صنفِ اول به صنفِ دوم منتقل می‌شوند. سابقهٔ حاضری، فیس و نتایج سرِ جایش می‌ماند.</p>',
            buttons: [{ label: 'انتقال', cls: 'pri', fn: function () {
                var a = val(d, 'p-a'), b2 = val(d, 'p-b'); if (!a || !b2 || a === b2) { toast('دو صنفِ مختلف را انتخاب کنید.', true); return false; }
                var l = D.inClass(a); DB.putMany('students', l.map(function (s) { s.classId = b2; return s; })); d.close(); toast(fa(l.length) + ' متعلم منتقل شد.');
            } }, { label: 'انصراف' }] });
    }
    function classMenu(id) {
        var c = D.cls(id); if (!c) return [];
        return [{ icon: 'fa-user-graduate', label: 'متعلمینِ این صنف', fn: function () { UI.go('students', { classId: id }); } },
            { icon: 'fa-clipboard-check', label: 'حاضریِ امروز', fn: function () { UI.go('att', { classId: id, date: E.today() }); } },
            { icon: 'fa-table-cells', label: 'تقسیمِ اوقات', fn: function () { UI.go('tt', { classId: id }); } },
            { icon: 'fa-calendar-days', label: 'گزارشِ حاضریِ ماه', fn: function () { UI.go('reports', { tab: 'att', classId: id }); } },
            { icon: 'fa-whatsapp', fab: true, label: 'پیام به والدینِ صنف', fn: function () { msgDlg(D.inClass(id).filter(function (s) { return s.phone; })); } },
            '-', { icon: 'fa-pen', label: 'ویرایش', fn: function () { classForm(D.cls(id)); } },
            { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () {
                if (H.ro()) return;
                if (D.students(true).some(function (s) { return s.classId === id; })) { toast('اول متعلمینِ این صنف را به صنفِ دیگر ببرید.', true); return; }
                ask('صنفِ «' + esc(D.clsName(id)) + '» حذف شود؟', 'حذف', true).then(function (ok) { if (ok) DB.del('classes', id); });
            } }];
    }
    var CQ = { q: '' };
    UI.reg('classes', { title: 'لیست صنف‌ها', render: function (el) {
        var t = E.today();
        var body = UI.page(el, { title: 'لیست صنف‌ها', search: { ph: 'جستجوی صنف‌ها', value: CQ.q, on: function (v) { CQ.q = v; draw(); } },
            tools: [{ icon: 'fas fa-arrow-up-right-dots', title: 'ارتقا / انتقالِ متعلمین', fn: promote }],
            fab: { label: 'صنفِ تازه', icon: 'fa-plus', fn: function () { classForm(); } } });
        body.insertAdjacentHTML('beforeend', '<div class="cnt" id="c-cnt"></div><div id="c-list"></div>');
        var draw = function () {
            var cl = D.classes().filter(function (c) { return !CQ.q || D.clsName(c.id).indexOf(CQ.q) !== -1; });
            $('#c-cnt').textContent = fa(cl.length) + ' صنف';
            $('#c-list').innerHTML = cl.length ? '<div class="lst"><table><thead><tr><th>صنف</th><th class="c">متعلمین</th><th class="c">حاضرِ امروز</th><th class="hm">استادِ نگران</th><th class="c hm">فیسِ ماهانه</th><th></th></tr></thead><tbody>' + cl.map(function (c) {
                var list = D.inClass(c.id), rec = D.attRec(c.id, t), m = (rec && rec.marks) || {}, pr = 0; list.forEach(function (s) { if (m[s.id] === 'p' || m[s.id] === 'l') pr++; });
                var tch = c.teacherId && DB.get('staff', c.teacherId), w = list.length ? Math.round(pr * 100 / list.length) : 0;
                return '<tr class="rw" data-id="' + c.id + '"><td class="st" style="--sc:#c2410c"><div class="who"><span class="av" style="color:#c2410c;background:#ffedd5"><i class="fas fa-chalkboard"></i></span><div><b>' + esc(D.clsName(c.id)) + '</b><small>' + esc(c.room ? 'اتاق ' + c.room : '') + '</small></div></div></td>' +
                    '<td class="c"><span class="v">' + fa(list.length) + '</span></td><td class="c"><span class="v" style="color:' + (rec ? 'var(--ok)' : 'var(--mut)') + '">' + (rec ? fa(pr) : '—') + '<small>' + (rec ? fa(w) + '٪' : 'ثبت نشده') + '</small></span></td>' +
                    '<td class="hm">' + esc(tch ? tch.name : '—') + '</td><td class="c hm">' + money(c.fee || 0) + '</td><td class="k">' + UI.kb(c.id) + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-chalkboard', D.classes().length ? 'پیدا نشد.' : 'هنوز صنفی ساخته نشده است.') + '</div>';
            UI.bindRows($('#c-list'), function (id) { UI.go('students', { classId: id }); }, classMenu);
        };
        draw();
    } });

    // ═════════════ استادان و کارمندان ═════════════
    function staffForm(s) {
        if (H.ro()) return;
        s = s || { status: 'active', role: 'استاد', join: E.today() };
        var d = dlg({ title: s.id ? 'ویرایش' : 'استاد یا کارمندِ تازه', body: '<div class="fg"><div><label>نامِ کامل *</label><input class="in" id="t-name" value="' + esc(s.name || '') + '"></div>' +
            '<div><label>وظیفه</label><input class="in" id="t-role" list="t-roles" value="' + esc(s.role || '') + '"><datalist id="t-roles"><option>استاد</option><option>مدیر</option><option>معاون</option><option>محاسب</option><option>نگهبان</option><option>خدمه</option></datalist></div>' +
            '<div><label>مضمون</label><input class="in" id="t-sub" value="' + esc(s.subject || '') + '"></div>' +
            '<div><label>شمارهٔ تماس / واتساپ</label><input class="in" id="t-ph" dir="ltr" value="' + esc(s.phone || '') + '"></div>' +
            '<div><label>معاشِ ماهانه</label><input class="in" id="t-sal" inputmode="decimal" value="' + esc(s.salary || '') + '"></div>' +
            '<div><label>تاریخِ شروعِ کار</label>' + H.jIn('t-join', s.join) + '</div>' +
            '<div><label>کدِ کارت</label><input class="in" id="t-code" dir="ltr" value="' + esc(s.code || '') + '" placeholder="خودکار"></div>' +
            '<div><label>وضعیت</label><select class="in" id="t-st">' + opt([{ v: 'active', l: 'فعال' }, { v: 'left', l: 'منفک' }], s.status) + '</select></div></div>',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function () {
                var o = Object.assign({}, s, { name: val(d, 't-name'), role: val(d, 't-role'), subject: val(d, 't-sub'), phone: E.en(val(d, 't-ph')), salary: E.num(val(d, 't-sal')), status: val(d, 't-st') });
                var j = H.rdJ(d, 't-join'); if (j === undefined) return false; o.join = j;
                if (!o.name) { toast('نام را بنویسید.', true); return false; }
                var code = E.en(val(d, 't-code')).toUpperCase();
                if (code) { var dup = DB.all('students').concat(DB.all('staff')).filter(function (x) { return x.id !== s.id && String(x.code || '').toUpperCase() === code; })[0]; if (dup) { toast('این کدِ کارت برای «' + esc(dup.name) + '» است.', true); return false; } o.code = code; }
                else o.code = D.nextCode('staff');
                DB.put('staff', o); d.close(); toast('ذخیره شد.');
            } }, { label: 'انصراف' }] });
    }
    UI.staffForm = staffForm;
    function salaryForm(s) {
        if (H.ro()) return;
        var mk = E.monthKey(E.today()), months = []; for (var i = -6; i <= 1; i++) months.push(E.monthShift(mk, i));
        var paid = DB.all('exp').filter(function (x) { return x.staffId === s.id; });
        var d = dlg({ title: 'پرداختِ معاش — ' + esc(s.name), size: 'sm', body: '<label class="fl">ماه</label><select class="in" id="sl-m">' + opt(months.map(function (m) { var done = paid.some(function (x) { return x.period === m; }); return { v: m, l: E.monthName(m) + (done ? ' (پرداخت شده)' : '') }; }), mk) + '</select>' +
            '<label class="fl">مبلغ</label><input class="in" id="sl-a" inputmode="decimal" value="' + esc(s.salary || '') + '"><label class="fl">تاریخ</label>' + H.jIn('sl-d', E.today()) + '<label class="fl">یادداشت</label><input class="in" id="sl-n">',
            buttons: [{ label: 'ثبت', cls: 'pri', fn: function () {
                var a = E.num(val(d, 'sl-a')), dt = H.rdJ(d, 'sl-d', true); if (dt === undefined) return false; if (!a) { toast('مبلغ را بنویسید.', true); return false; }
                DB.put('exp', { date: dt || E.today(), cat: 'معاش', amount: a, note: 'معاشِ ' + s.name + ' — ' + E.monthName(val(d, 'sl-m')) + (val(d, 'sl-n') ? ' — ' + val(d, 'sl-n') : ''), staffId: s.id, period: val(d, 'sl-m') });
                d.close(); toast('معاش ثبت شد (در مصارف).');
            } }, { label: 'انصراف' }] });
    }
    UI.salaryForm = salaryForm;
    function staffMenu(id) {
        var s = DB.get('staff', id); if (!s) return [];
        return [{ icon: 'fa-pen', label: 'ویرایش', fn: function () { staffForm(DB.get('staff', id)); } },
            { icon: 'fa-money-check-dollar', label: 'پرداختِ معاش', fn: function () { salaryForm(s); } },
            { icon: 'fa-table-cells', label: 'برنامهٔ درسی', fn: function () { UI.go('tt', { teacher: id }); } },
            { icon: 'fa-id-card', label: 'چاپِ کارت', fn: function () { printCards([s], 'staff'); } },
            s.phone ? { icon: 'fa-whatsapp', fab: true, label: 'پیامِ واتساپ', fn: function () { WA.open(s.phone, ''); } } : null,
            '-', { icon: 'fa-trash-can', label: 'حذف', danger: true, fn: function () { if (H.ro()) return; ask('«' + esc(s.name) + '» حذف شود؟ (بهتر است وضعیت را «منفک» کنید)', 'حذف', true).then(function (ok) { if (ok) DB.del('staff', id); }); } }];
    }
    var TQ = { q: '', st: 'active' };
    UI.reg('staff', { title: 'لیست استادان و کارمندان', render: function (el) {
        var t = E.today();
        var body = UI.page(el, { title: 'استادان و کارمندان', search: { ph: 'جستجوی استادان و کارمندان', value: TQ.q, on: function (v) { TQ.q = v; draw(); } },
            tools: [{ icon: 'fas fa-id-card', title: 'چاپِ کارت‌ها', fn: function () { printCards(UI._staffList || [], 'staff'); } }],
            fab: { label: 'اضافه کردن', icon: 'fa-user-plus', fn: function () { staffForm(); } } });
        body.insertAdjacentHTML('beforeend', '<div class="pills">' + UI.pills([['active', 'فعال'], ['left', 'منفک'], ['all', 'همه']], TQ.st, 'st') + '</div><div class="cnt" id="t-cnt"></div><div id="t-list"></div>');
        var draw = function () {
            var l = D.staff(true).filter(function (s) { return (TQ.st === 'all' || (TQ.st === 'left' ? s.status === 'left' : s.status !== 'left')) && (!TQ.q || [s.name, s.role, s.subject, s.code, s.phone].join(' ').indexOf(TQ.q) !== -1); });
            UI._staffList = l;
            $('#t-cnt').textContent = fa(l.length) + ' نفر';
            $('#t-list').innerHTML = l.length ? '<div class="lst"><table><thead><tr><th>نام</th><th>وظیفه</th><th class="hm">مضمون</th><th class="hm">تماس</th><th class="c">امروز</th><th class="c hm">معاش</th><th></th></tr></thead><tbody>' + l.map(function (s) {
                var g = gateTimes(s.id, t);
                return '<tr class="rw" data-id="' + s.id + '"><td class="st" style="--sc:' + (s.status === 'left' ? '#94a3b8' : '#a16207') + '"><div class="who">' + UI.h.avatar(s) + '<div><b>' + esc(s.name) + '</b><small>' + esc(s.code || '') + '</small></div></div></td><td>' + esc(s.role || '') + '</td><td class="hm">' + esc(s.subject || '') + '</td><td class="hm"><span class="ph">' + esc(s.phone || '') + '</span></td><td class="c muted">' + (g.in ? fa(g.in) : '—') + ' / ' + (g.out ? fa(g.out) : '—') + '</td><td class="c hm">' + money(s.salary || 0) + '</td><td class="k">' + UI.kb(s.id) + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<div class="card">' + H.empty('fa-chalkboard-user', 'هنوز کسی ثبت نشده است.') + '</div>';
            UI.bindRows($('#t-list'), function (id) { staffForm(DB.get('staff', id)); }, staffMenu);
        };
        $$('[data-st]', body).forEach(function (b) { b.onclick = function () { TQ.st = b.getAttribute('data-st'); $$('[data-st]', body).forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; });
        draw();
    } });
})();
