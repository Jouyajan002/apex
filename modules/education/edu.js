/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX EDUCATION — برنامهٔ مکتب و مرکزِ آموزشی
 *  بخش‌ها: داشبورد، ورود و خروج (حاضریِ الکترونیکی)، حاضریِ صنف، متعلمین، صنف‌ها، فیس،
 *  امتحانات و نتایج، تقسیمِ اوقات، استادان و کارمندان، مصارف، اعلانات، پیام‌های واتساپ، گزارش‌ها، تنظیمات
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    var E = window.EDU; if (!E) return;
    var A = E.A, DB = E.DB, Auth = E.Auth, Sync = E.Sync, WA = E.WA, esc = E.esc, fa = E.fa, money = E.money;
    var ROOT = document.getElementById('edu-root');
    // کارِ ورود/ساختِ حساب که صفحهٔ آغازِ APEX فرستاده (پیش از بخشِ مشترک برداشته می‌شود)
    var HO = A.handoff || null; A.handoff = null; A.handoffActive = false;
    var UI = window.EDUI = { sections: {}, order: [] };

    // ═════════════ ابزارِ نما ═════════════
    function $(s, el) { return (el || document).querySelector(s); }
    function $$(s, el) { return [].slice.call((el || document).querySelectorAll(s)); }
    function toast(msg, bad, act) {
        var t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : '');
        t.innerHTML = '<span>' + msg + '</span>' + (act ? '<button class="btn sm">' + esc(act.label) + '</button>' : '');
        if (act) t.querySelector('button').onclick = function () { t.remove(); act.fn(); };
        document.body.appendChild(t); setTimeout(function () { t.remove(); }, act ? 8000 : 3200);
    }
    function dlg(o) {
        var ov = document.createElement('div'); ov.className = 'ov';
        ov.innerHTML = '<div class="dlg ' + (o.size || '') + '"><div class="dh"><b>' + o.title + '</b><button class="ibtn" data-x><i class="fas fa-times"></i></button></div>' +
            '<div class="db">' + (o.body || '') + '</div>' + (o.buttons && o.buttons.length ? '<div class="df"></div>' : '') + '</div>';
        var close = function () { ov.remove(); document.removeEventListener('keydown', key); if (o.onClose) o.onClose(); };
        var key = function (e) { if (e.key === 'Escape') close(); };
        document.addEventListener('keydown', key);
        ov.querySelector('[data-x]').onclick = close;
        ov.addEventListener('mousedown', function (e) { if (e.target === ov && !o.sticky) close(); });
        var df = ov.querySelector('.df');
        (o.buttons || []).forEach(function (b) {
            var x = document.createElement('button'); x.className = 'btn ' + (b.cls || ''); x.innerHTML = b.label;
            x.onclick = function () { if (b.fn) { if (b.fn(api) === false) return; } else close(); };
            df.appendChild(x);
        });
        document.body.appendChild(ov);
        var api = { el: ov, close: close, $: function (s) { return ov.querySelector(s); }, $$: function (s) { return [].slice.call(ov.querySelectorAll(s)); } };
        if (o.onOpen) o.onOpen(api);
        var f = ov.querySelector('.db input:not([type=checkbox]):not([readonly]),.db select'); if (f && !o.noFocus && window.innerWidth > 860) setTimeout(function () { try { f.focus(); } catch (e) {} }, 30);
        return api;
    }
    function ask(text, okLabel, bad) {
        return new Promise(function (res) {
            dlg({ title: 'تأیید', size: 'sm', body: '<p style="margin:0;line-height:2">' + text + '</p>', onClose: function () { res(false); },
                buttons: [{ label: okLabel || 'بلی', cls: bad ? 'bad' : 'pri', fn: function (d) { d.el.remove(); res(true); return false; } }, { label: 'انصراف' }] });
        });
    }
    function jIn(id, iso, ph) { return '<input class="in" id="' + id + '" value="' + (iso ? E.jdate(iso) : '') + '" placeholder="' + (ph || 'مثلاً ' + E.jdate(E.today())) + '" inputmode="numeric" dir="ltr" style="text-align:right">'; }
    function rdJ(api, id, req) { var el = api.$('#' + id), v = el ? el.value.trim() : ''; if (!v) return req ? undefined : ''; var iso = E.parseJ(v); if (!iso) { el.focus(); toast('تاریخ را به شکلِ ۱۴۰۵/۰۱/۱۵ بنویسید.', true); return undefined; } return iso; }
    function opt(list, sel, empty) { return (empty != null ? '<option value="">' + esc(empty) + '</option>' : '') + list.map(function (x) { var v = typeof x === 'object' ? x.v : x, l = typeof x === 'object' ? x.l : x; return '<option value="' + esc(v) + '"' + (String(sel) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join(''); }
    function val(api, id) { var e = api.$('#' + id); return e ? String(e.value || '').trim() : ''; }
    function initials(n) { n = String(n || '').trim(); return esc(n ? n.charAt(0) : '؟'); }
    function avatar(p) { return '<span class="av">' + (p && p.photo ? '<img src="' + esc(p.photo) + '" alt="">' : initials(p && p.name)) + '</span>'; }
    function empty(icon, text) { return '<div class="empty"><i class="fas ' + icon + '"></i>' + text + '</div>'; }
    function ro() { if (Auth.canWrite()) return false; toast(Auth.isGuest() ? 'مهمانی شما تمام شده است. لطف نموده کد فعال‌سازی خریداری کنید.' : 'مدتِ کدِ فعال‌سازیِ مکتب تمام شده است؛ برای ادامهٔ کار کدِ تازه وارد کنید.', true); return true; }
    function ownerOnly() { if (Auth.isOwner()) return false; toast('این بخش فقط برای مدیرِ مکتب است.', true); return true; }
    function saveFile(name, text, mime) {
        var T = window.__TAURI__, inv = T && ((T.core && T.core.invoke) || (T.tauri && T.tauri.invoke));
        if (inv) {
            var bytes = [0xEF, 0xBB, 0xBF].concat(Array.from(new TextEncoder().encode(text)));
            return Promise.resolve(inv('hb_write_file', { dest: 'downloads', fileName: name, bytes: bytes })).then(function (p) { toast('در پوشهٔ دانلود ذخیره شد.'); try { inv('hb_reveal_in_dir', { path: p }); } catch (e) {} }, function () { toast('ذخیرهٔ فایل ممکن نشد.', true); });
        }
        var blob = new Blob(['\ufeff' + text], { type: (mime || 'text/plain') + ';charset=utf-8' });
        try {
            if (window.Capacitor && navigator.canShare && navigator.canShare({ files: [new File([blob], name)] })) return navigator.share({ files: [new File([blob], name, { type: blob.type })], title: name }).catch(function () {});
        } catch (e) {}
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        return Promise.resolve();
    }
    function csv(rows) { return rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n'); }
    function printHTML(title, html) {
        var st = settings();
        var doc = '<!DOCTYPE html><html dir="rtl" lang="fa"><head><meta charset="utf-8"><title>' + esc(title) + '</title><base href="' + document.baseURI + '">' +
            '<link rel="stylesheet" href="../store/assets/fonts/estedad.css"><style>body{font-family:Estedad,Tahoma,sans-serif;color:#000;margin:18px;font-size:13px}' +
            'h1{font-size:18px;margin:0}h2{font-size:15px;margin:14px 0 8px}.hd{display:flex;align-items:center;gap:12px;border-bottom:2px solid #1e3a8a;padding-bottom:8px;margin-bottom:12px}.hd img{width:54px;height:54px;object-fit:contain}' +
            'table{width:100%;border-collapse:collapse;margin:6px 0}th,td{border:1px solid #999;padding:5px 6px;text-align:right}th{background:#eef2ff}.c{text-align:center}.muted{color:#555}' +
            '.card{border:1px solid #333;border-radius:10px;padding:10px;display:inline-block;width:320px;margin:6px;vertical-align:top;page-break-inside:avoid}@page{margin:12mm}</style></head><body>' +
            '<div class="hd">' + (st.logo ? '<img src="' + esc(st.logo) + '">' : '') + '<div><h1>' + esc(st.name || 'مکتب') + '</h1><div class="muted">' + esc([st.address, st.phone].filter(Boolean).join(' — ')) + '</div></div><div style="margin-inline-start:auto" class="muted">' + E.jdate(E.today()) + '</div></div>' +
            '<h2>' + esc(title) + '</h2>' + html + '</body></html>';
        var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px';
        document.body.appendChild(f);
        var d = f.contentWindow.document; d.open(); d.write(doc); d.close();
        setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('چاپ ممکن نشد.', true); } setTimeout(function () { f.remove(); }, 60000); }, 600);
    }
    UI.h = { $: $, $$: $$, toast: toast, dlg: dlg, ask: ask, jIn: jIn, rdJ: rdJ, opt: opt, val: val, avatar: avatar, empty: empty, ro: ro, ownerOnly: ownerOnly, saveFile: saveFile, csv: csv, printHTML: printHTML };

    // ═════════════ داده‌ها و محاسبات ═════════════
    var DEF = {
        name: '', phone: '', address: '', logo: '', year: '', currency: 'افغانی',
        startTime: '07:30', lateAfter: '07:45', endTime: '12:30', periods: 6, days: [6, 0, 1, 2, 3],
        notifyIn: true, notifyOut: true, notifyAbsent: true, notifyLate: false,
        tplIn: 'محترم {guardian}، فرزندِ شما {student} ساعتِ {time} وارد {school} شد.',
        tplOut: 'محترم {guardian}، فرزندِ شما {student} ساعتِ {time} از {school} خارج شد.',
        tplAbsent: 'محترم {guardian}، فرزندِ شما {student} امروز ({date}) در {school} غیرحاضر است. لطفاً با مکتب تماس بگیرید.',
        tplLate: 'محترم {guardian}، فرزندِ شما {student} امروز با تأخیر (ساعتِ {time}) به {school} رسید.',
        tplFee: 'محترم {guardian}، باقیِ فیسِ {student} در {school} مبلغِ {amount} {currency} است. لطفاً در اولین فرصت پرداخت کنید.',
        tplResult: 'محترم {guardian}، نتیجهٔ {exam} فرزندِ شما {student}: مجموع {total} از {max} ({percent}٪) — {grade}.',
        nextStudent: 1001, nextStaff: 101, nextReceipt: 1
    };
    function settings() { return Object.assign({}, DEF, DB.get('settings', 'main') || {}); }
    function saveSettings(o) { var s = Object.assign(DB.get('settings', 'main') || {}, o, { id: 'main' }); DB.put('settings', s); }
    function nextCode(kind) {
        var s = settings(), k = kind === 'staff' ? 'nextStaff' : kind === 'receipt' ? 'nextReceipt' : 'nextStudent';
        var list = kind === 'staff' ? DB.all('staff') : kind === 'receipt' ? DB.all('pay') : DB.all('students');
        var pre = kind === 'staff' ? 'T' : kind === 'receipt' ? '' : 'S';
        var used = {}; list.forEach(function (x) { used[String(kind === 'receipt' ? x.no : x.code)] = 1; });
        var n = +s[k] || DEF[k]; while (used[pre + n]) n++;
        var o = {}; o[k] = n + 1; saveSettings(o);
        return pre + n;
    }
    var classes = function () { return DB.all('classes').sort(function (a, b) { return (+a.order || 0) - (+b.order || 0) || String(a.name).localeCompare(String(b.name), 'fa'); }); };
    var cls = function (id) { return DB.get('classes', id); };
    var clsName = function (id) { var c = cls(id); return c ? (c.name + (c.section ? ' — ' + c.section : '')) : '—'; };
    var students = function (all) { return DB.all('students').filter(function (s) { return all || s.status !== 'left'; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'fa'); }); };
    var inClass = function (cid) { return students().filter(function (s) { return s.classId === cid; }).sort(function (a, b) { return (+a.roll || 9999) - (+b.roll || 9999) || String(a.name).localeCompare(String(b.name), 'fa'); }); };
    var staff = function (all) { return DB.all('staff').filter(function (s) { return all || s.status !== 'left'; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'fa'); }); };
    function stuFee(s) { if (s.fee !== '' && s.fee != null && !isNaN(+s.fee)) return +s.fee; var c = cls(s.classId); return c ? (+c.fee || 0) : 0; }
    function balance(sid) {
        var b = 0;
        DB.all('inv').forEach(function (i) { if (i.sid === sid) b += (+i.amount || 0) - (+i.discount || 0); });
        DB.all('pay').forEach(function (p) { if (p.sid === sid) b -= (+p.amount || 0); });
        return Math.round(b * 100) / 100;
    }
    function balances() {
        var m = {};
        DB.all('inv').forEach(function (i) { m[i.sid] = (m[i.sid] || 0) + (+i.amount || 0) - (+i.discount || 0); });
        DB.all('pay').forEach(function (p) { m[p.sid] = (m[p.sid] || 0) - (+p.amount || 0); });
        return m;
    }
    function attRec(cid, date) { return DB.get('att', cid + '|' + date); }
    function markOf(sid, date, cid) { var r = attRec(cid, date); return r && r.marks ? r.marks[sid] || '' : ''; }
    function setMark(cid, date, sid, v, quiet) {
        var r = attRec(cid, date) || { id: cid + '|' + date, classId: cid, date: date, marks: {}, notified: {} };
        r.marks = r.marks || {}; if (v) r.marks[sid] = v; else delete r.marks[sid];
        DB.put('att', r, quiet); return r;
    }
    function dayStats(date) {
        var st = { total: 0, p: 0, a: 0, l: 0, e: 0, un: 0 }, byC = {};
        DB.all('att').forEach(function (r) { if (r.date === date) byC[r.classId] = r.marks || {}; });
        students().forEach(function (s) { st.total++; var m = (byC[s.classId] || {})[s.id]; if (m) st[m]++; else st.un++; });
        return st;
    }
    function grade(pct) { return pct >= 90 ? 'عالی' : pct >= 75 ? 'خیلی خوب' : pct >= 60 ? 'خوب' : pct >= 50 ? 'قابلِ قبول' : 'ناکام'; }
    function vars(s, extra) {
        var st = settings();
        var o = { student: s ? s.name : '', guardian: s ? (s.guardian || 'والدِ محترم') : '', class: s ? clsName(s.classId) : '', school: st.name || 'مکتب', date: E.jdate(E.today()), time: fa(E.nowTime()), currency: st.currency || '' };
        if (extra) for (var k in extra) o[k] = extra[k];
        return o;
    }
    UI.d = { DEF: DEF, settings: settings, saveSettings: saveSettings, nextCode: nextCode, classes: classes, cls: cls, clsName: clsName, students: students, inClass: inClass, staff: staff,
        stuFee: stuFee, balance: balance, balances: balances, attRec: attRec, markOf: markOf, setMark: setMark, dayStats: dayStats, grade: grade, vars: vars };
    var MK = { p: 'حاضر', a: 'غایب', l: 'تأخیر', e: 'رخصت' };
    var MKC = { p: 'g', a: 'r', l: 'o', e: 'b' };
    UI.MK = MK; UI.MKC = MKC;

    // ═════════════ چارچوب ═════════════
    var CUR = 'dash', CUR_ARG = null;
    function reg(id, o) { o.id = id; UI.sections[id] = o; if (UI.order.indexOf(id) === -1) UI.order.push(id); }
    UI.reg = reg;
    function go(id, arg) {
        if (!UI.sections[id]) id = 'dash';
        var sec = UI.sections[id];
        if (sec.owner && !Auth.isOwner()) { toast('این بخش فقط برای مدیرِ مکتب است.', true); return; }
        CUR = id; CUR_ARG = arg == null ? null : arg; E.lset('sec', id);
        $$('.e-nav button,.e-bnav button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-s') === id); });
        $('#e-title').textContent = sec.title;
        var body = $('#e-body'); body.innerHTML = '';
        try { sec.render(body, CUR_ARG); } catch (e) { body.innerHTML = empty('fa-triangle-exclamation', 'نمایشِ این بخش ممکن نشد: ' + esc(e.message)); try { console.error(e); } catch (_) {} }
        window.scrollTo(0, 0);
    }
    UI.go = go;
    function refresh() { var sec = UI.sections[CUR]; if (!sec || !$('#e-body')) return; if (sec.live === false) return; var y = window.scrollY; var body = $('#e-body'); var foc = document.activeElement && document.activeElement.id; body.innerHTML = ''; try { sec.render(body, CUR_ARG); } catch (e) {} window.scrollTo(0, y); if (foc) { var f = document.getElementById(foc); if (f) try { f.focus(); } catch (e) {} } }
    UI.refresh = refresh;
    var _rt = null;
    E.on('change', function (x) { if (x && x.boot) return; clearTimeout(_rt); _rt = setTimeout(function () { var sec = UI.sections[CUR] || {}; if (sec.onChange) { try { sec.onChange(); } catch (e) {} } else if ((x && x.remote) || !sec.noAuto) refresh(); updBadges(); }, x && x.remote ? 50 : 120); });
    function updBadges() {
        var n = DB.all('walog').filter(function (m) { return m.status === 'pending' || m.status === 'failed'; }).length;
        $$('[data-badge=wa]').forEach(function (b) { b.textContent = fa(n); b.hidden = !n; });
    }
    function syncDot() {
        var d = $('#e-sync'); if (!d) return;
        var s = Sync.state; d.className = 'e-sync ' + (s === 'ok' ? 'ok' : s === 'busy' ? 'busy' : s === 'err' ? 'err' : '');
        var b = d.parentNode; if (b) b.title = !Auth.signedIn() ? 'حالتِ مهمان (فقط روی همین دستگاه)' : s === 'ok' ? 'همگام شد — ' + E.fmtTs(Sync.last) : s === 'busy' ? 'در حالِ همگام‌سازی…' : s === 'offline' ? 'بی‌اینترنت؛ پس از وصل شدن همگام می‌شود' : s === 'err' ? 'همگام‌سازی ناموفق: ' + Sync.err : 'همگام‌سازی';
    }
    E.on('sync', syncDot);

    var NAV = [
        ['dash', 'fa-gauge-high', 'داشبورد'], ['gate', 'fa-id-card-clip', 'ورود و خروج'], ['att', 'fa-clipboard-check', 'حاضریِ صنف'],
        ['students', 'fa-user-graduate', 'متعلمین'], ['classes', 'fa-chalkboard', 'صنف‌ها'], ['fees', 'fa-money-bill-wave', 'فیس'],
        ['exams', 'fa-file-signature', 'امتحانات و نتایج'], ['tt', 'fa-table-cells', 'تقسیمِ اوقات'], ['staff', 'fa-chalkboard-user', 'استادان و کارمندان'],
        ['exp', 'fa-receipt', 'مصارف'], ['notices', 'fa-bullhorn', 'اعلانات'], ['wa', 'fa-whatsapp', 'پیام‌های واتساپ'], ['reports', 'fa-chart-column', 'گزارش‌ها'], ['settings', 'fa-gear', 'تنظیمات']
    ];
    function shell() {
        var st = settings();
        ROOT.innerHTML =
            '<div class="e-app"><aside class="e-side"><div class="e-brand"><div class="lg">' + (st.logo ? '<img src="' + esc(st.logo) + '">' : '<i class="fas fa-graduation-cap"></i>') + '</div><div><b id="e-sname">' + esc(st.name || (Auth.session() && Auth.session().wsName) || 'اپیکس ایجوکیشن') + '</b><small>اپیکس ایجوکیشن</small></div></div>' +
            '<nav class="e-nav">' + NAV.map(function (n) { return '<button data-s="' + n[0] + '"><i class="' + (n[0] === 'wa' ? 'fab ' : 'fas ') + n[1] + '"></i><span>' + n[2] + '</span>' + (n[0] === 'wa' ? '<span class="badge" data-badge="wa" hidden></span>' : '') + '</button>'; }).join('') + '</nav></aside>' +
            '<main class="e-main"><header class="e-top"><h1 id="e-title"></h1>' +
            '<button class="ib" id="e-syncb"><span class="e-sync" id="e-sync"></span></button>' +
            '<button class="ib" id="e-dark" title="حالتِ تاریک/روشن"><i class="fas fa-circle-half-stroke"></i></button>' +
            '<div style="position:relative"><button class="ib" id="e-me" title="حساب"><i class="fas fa-user"></i></button></div></header>' +
            '<div id="e-banner"></div><div class="e-body" id="e-body"></div></main></div>' +
            '<nav class="e-bnav">' + [['dash', 'fa-gauge-high', 'خانه'], ['gate', 'fa-id-card-clip', 'ورود/خروج'], ['att', 'fa-clipboard-check', 'حاضری'], ['students', 'fa-user-graduate', 'متعلمین'], ['more', 'fa-bars', 'بیشتر']]
                .map(function (n) { return '<button data-s="' + n[0] + '"><i class="fas ' + n[1] + '"></i>' + n[2] + '</button>'; }).join('') + '</nav>';
        $$('.e-nav button, .e-bnav button').forEach(function (b) { b.onclick = function () { var s = b.getAttribute('data-s'); if (s === 'more') moreMenu(); else go(s); }; });
        $('#e-dark').onclick = function () { var on = !document.documentElement.classList.contains('edu-dark'); document.documentElement.classList.toggle('edu-dark', on); E.lset('dark', on ? '1' : '0'); };
        $('#e-syncb').onclick = function () { if (!Auth.signedIn()) { toast('در حالتِ مهمان اطلاعات فقط روی همین دستگاه است. برای همگام‌سازی حساب بسازید.'); return; } Sync.run().then(function () { toast(Sync.state === 'ok' ? 'همگام شد.' : 'همگام‌سازی ممکن نشد: ' + esc(Sync.err), Sync.state !== 'ok'); }); };
        $('#e-me').onclick = function (ev) { ev.stopPropagation(); meMenu(this.parentNode); };
        banner(); syncDot(); updBadges();
    }
    function moreMenu() {
        var d = dlg({ title: 'همهٔ بخش‌ها', size: 'sm', body: '<div class="list">' + NAV.map(function (n) { return '<button class="btn" data-s="' + n[0] + '" style="justify-content:flex-start;margin-bottom:6px;width:100%"><i class="' + (n[0] === 'wa' ? 'fab ' : 'fas ') + n[1] + '" style="width:22px"></i>' + n[2] + (n[0] === 'wa' ? ' <span class="pill o" data-badge="wa" hidden></span>' : '') + '</button>'; }).join('') + '</div>' });
        d.$$('[data-s]').forEach(function (b) { b.onclick = function () { d.close(); go(b.getAttribute('data-s')); }; });
        updBadges();
    }
    function meMenu(host) {
        var old = $('.menu', host); if (old) { old.remove(); return; }
        var S = Auth.session(), m = document.createElement('div'); m.className = 'menu';
        var biz = [];
        try { var c = JSON.parse((A.rawGet ? A.rawGet('__apex:acct_ws') : localStorage.getItem('__apex:acct_ws')) || 'null'); biz = ((c && c.list) || []).filter(function (w) { return w.business_type !== 'education'; }); } catch (e) {}
        var title = function (t) { var l = (E.CFG.modules || []).filter(function (x) { return x.id === t; })[0]; return l ? l.title : t; };
        m.innerHTML = (S ? '<div class="hd">' + esc(S.email || '') + (S.role && S.role !== 'owner' ? ' — ' + esc(S.role) : '') + '</div>' : '<div class="hd">حالتِ مهمان — ' + fa(Auth.guestDaysLeft()) + ' روز باقی‌مانده</div>') +
            (biz.length ? '<hr><div class="hd">کسب‌وکارهای من</div>' + biz.map(function (w) { return '<button data-biz="' + esc(w.business_type) + '"><i class="fas fa-right-left"></i>' + esc(title(w.business_type)) + (w.name ? ' — ' + esc(w.name) : '') + '</button>'; }).join('') : '') +
            '<hr>' + (S ? '<button data-a="pw"><i class="fas fa-key"></i>تغییرِ رمز</button>' : '<button data-a="reg"><i class="fas fa-user-plus"></i>ساختِ حساب با کدِ فعال‌سازی</button>') +
            '<button data-a="settings"><i class="fas fa-gear"></i>تنظیمات</button>' +
            (A.switchBusiness ? '<button data-a="home"><i class="fas fa-house"></i>صفحهٔ آغازِ APEX</button>' : '') +
            '<button data-a="out" style="color:var(--bad)"><i class="fas fa-right-from-bracket"></i>' + (S ? 'خروج از حساب' : 'خروج از حالتِ مهمان') + '</button>';
        host.appendChild(m);
        var close = function () { m.remove(); document.removeEventListener('click', close); };
        setTimeout(function () { document.addEventListener('click', close); }, 0);
        m.addEventListener('click', function (ev) {
            var b = ev.target.closest('button'); if (!b) return;
            var a = b.getAttribute('data-a'), t = b.getAttribute('data-biz'); close();
            if (t) { if (window.APEX_PROFILE && window.APEX_PROFILE.switchTo) window.APEX_PROFILE.switchTo(t); else toast('رفتن به این برنامه از صفحهٔ آغازِ APEX ممکن است.'); return; }
            if (a === 'settings') go('settings');
            else if (a === 'pw') changePw();
            else if (a === 'reg') toRegister();
            else if (a === 'home') { Sync.push().catch(function () {}).then(function () { try { (A.rawDel || function () {})('__apex:want_module'); } catch (e) {} A.switchBusiness(); }); }
            else if (a === 'out') logout();
        });
    }
    function changePw() {
        dlg({ title: 'تغییرِ رمزِ حساب', size: 'sm', body: '<label class="fl">رمزِ تازه (حداقل ۶ حرف)</label><input class="in" type="password" id="p1" autocomplete="new-password"><label class="fl">تکرارِ رمز</label><input class="in" type="password" id="p2" autocomplete="new-password"><div class="err" id="pe"></div>',
            buttons: [{ label: 'ذخیره', cls: 'pri', fn: function (d) {
                var a = d.$('#p1').value, b = d.$('#p2').value;
                if (a.length < 6) { d.$('#pe').textContent = 'رمز باید حداقل ۶ حرف باشد.'; return false; }
                if (a !== b) { d.$('#pe').textContent = 'تکرارِ رمز یکی نیست.'; return false; }
                Auth.changePassword(a).then(function () { d.close(); toast('رمز تغییر کرد.'); }, function (e) { d.$('#pe').textContent = 'تغییرِ رمز ممکن نشد: ' + e.message; });
                return false;
            } }, { label: 'انصراف' }] });
    }
    function toRegister() {
        Sync.push().catch(function () {}).then(function () {
            if (A.openAuth) A.openAuth({ tab: 'register', module: 'education', guest: Auth.isGuest(), email: (Auth.session() || {}).email || '' });
            else toast('صفحهٔ ساختِ حساب در دسترس نیست.', true);
        });
    }
    function logout() {
        ask(Auth.signedIn() ? 'از حساب خارج می‌شوید. اطلاعاتِ مکتب روی سرور و همین دستگاه محفوظ می‌ماند.' : 'از حالتِ مهمان خارج می‌شوید. اطلاعاتِ دورهٔ مهمانی روی همین دستگاه می‌ماند.', 'خروج').then(function (ok) {
            if (!ok) return;
            var done = function () { Auth.logout(); try { (A.rawDel || function () {})('__apex:want_module'); } catch (e) {} if (A.openAuth) A.openAuth({ tab: 'login', module: 'education' }); else location.reload(); };
            Sync.push().then(done, done);
        });
    }
    function banner() {
        var b = $('#e-banner'); if (!b) return;
        var h = '';
        if (Auth.isGuest()) {
            var left = Auth.guestDaysLeft();
            h = left > 0 ? '<div class="e-banner"><i class="fas fa-user-clock"></i><span>حالتِ مهمان: ' + fa(left) + ' روز باقی‌مانده. اطلاعات فقط روی همین دستگاه است.</span><span class="sp"></span><button class="btn sm pri" data-reg>ساختِ حساب با کدِ فعال‌سازی</button></div>'
                : '<div class="e-banner"><i class="fas fa-lock"></i><span>مهمانی شما تمام شده است. لطف نموده کد فعال‌سازی خریداری کنید.</span><span class="sp"></span><button class="btn sm" data-json>دانلودِ اطلاعات (JSON)</button><button class="btn sm pri" data-reg>ساختِ حساب با کدِ فعال‌سازی</button></div>';
        } else {
            var L = (Auth.session() || {}).license;
            if (L && (L.active === false || L.expired)) h = '<div class="e-banner"><i class="fas fa-lock"></i><span>' + (L.expired ? 'مدتِ کدِ فعال‌سازیِ مکتب تمام شده است' : 'کدِ فعال‌سازیِ مکتب فعال نیست') + '. اطلاعات دیده می‌شود ولی تغییر ممکن نیست.</span><span class="sp"></span><button class="btn sm pri" data-renew>واردکردنِ کدِ تازه</button></div>';
            else if (L && L.expires_at) { var dl = E.daysBetween(E.today(), L.expires_at); if (dl >= 0 && dl <= 10) h = '<div class="e-banner"><i class="fas fa-hourglass-half"></i><span>' + fa(dl) + ' روز تا ختمِ کدِ فعال‌سازی مانده است.</span><span class="sp"></span><button class="btn sm" data-renew>تمدید با کدِ تازه</button></div>'; }
        }
        b.innerHTML = h;
        var r = $('[data-reg]', b); if (r) r.onclick = toRegister;
        var j = $('[data-json]', b); if (j) j.onclick = function () { saveFile('APEX-education-' + E.today() + '.json', JSON.stringify(DB.exportObj(), null, 1), 'application/json'); };
        var n = $('[data-renew]', b); if (n) n.onclick = renew;
    }
    UI.banner = banner;
    UI.renew = function () { renew(); };
    function renew() {
        dlg({ title: 'کدِ فعال‌سازیِ تازه', size: 'sm', body: '<p class="muted" style="margin:0 0 8px">کدِ تازه را که از تیمِ APEX گرفته‌اید بنویسید؛ همهٔ اطلاعاتِ مکتب سرِ جایش می‌ماند.</p><input class="in" id="rc" dir="ltr" placeholder="XXXX-XXXX-XXXX"><div class="err" id="re"></div>',
            buttons: [{ label: 'فعال‌سازی', cls: 'pri', fn: function (d) {
                var c = d.$('#rc').value.trim(); if (!c) { d.$('#re').textContent = 'کد را بنویسید.'; return false; }
                d.$('#re').textContent = 'در حالِ بررسی…';
                E.rpc('claim_license', { p_code: c.toUpperCase(), p_workspace: Auth.session().workspaceId }).then(function (j) {
                    if (!j || !j.ok) throw new Error(E.LIC_ERR[j && j.error] || 'فعال‌سازی ممکن نشد.');
                    return Auth.license();
                }).then(function () { d.close(); banner(); toast('کدِ تازه فعال شد.'); refresh(); }, function (e) { d.$('#re').textContent = e.message; });
                return false;
            } }, { label: 'انصراف' }] });
    }

    // ═════════════ صفحه‌های ورود (وقتی کارِ ورود از صفحهٔ آغاز نیامده) ═════════════
    function authBox(inner) { ROOT.innerHTML = '<div class="auth"><div class="box"><div class="lg"><i class="fas fa-graduation-cap"></i></div>' + inner + '</div></div>'; }
    function busy(text) { authBox('<h2>اپیکس ایجوکیشن</h2><p>' + esc(text) + '</p><div class="prog" style="margin-top:10px"><i style="width:60%;background:var(--pri)"></i></div>'); }
    function failBox(title, text, back) {
        authBox('<h2>' + esc(title) + '</h2><p>' + text + '</p><button class="btn pri" id="fb-back">بازگشت به صفحهٔ حسابِ APEX</button>');
        $('#fb-back').onclick = function () { if (A.openAuth) A.openAuth(back || { tab: 'login', module: 'education' }); else location.reload(); };
    }
    function noEduBox(others) {
        var title = function (t) { var l = (E.CFG.modules || []).filter(function (x) { return x.id === t; })[0]; return l ? l.title : t; };
        authBox('<h2>«اپیکس ایجوکیشن» برای این حساب فعال نیست</h2><p>اگر کدِ فعال‌سازیِ مکتب را دارید، این‌جا بنویسید؛ مکتب با همین حساب ساخته و فعال می‌شود. ' +
            (others && others.length ? 'برنامه‌های فعلیِ شما (' + esc(others.map(title).join('، ')) + ') دست نمی‌خورند.' : '') + '</p>' +
            '<input class="in" id="nb-name" placeholder="نامِ مکتب یا مرکزِ آموزشی"><input class="in" id="nb-code" dir="ltr" placeholder="کدِ فعال‌سازی"><div class="err" id="nb-e"></div>' +
            '<button class="btn pri" id="nb-ok">فعال‌سازی</button><button class="btn" id="nb-x">بازگشت</button>');
        $('#nb-x').onclick = function () { Auth.logout(); if (A.openAuth) A.openAuth({ tab: 'login', module: 'education' }); };
        $('#nb-ok').onclick = function () {
            var c = $('#nb-code').value.trim(), n = $('#nb-name').value.trim();
            if (!c) { $('#nb-e').textContent = 'کدِ فعال‌سازی را بنویسید.'; return; }
            this.disabled = true; $('#nb-e').textContent = 'در حالِ فعال‌سازی…';
            var me = this;
            E.rpc('apex_check_license', { p_code: c, p_type: 'education' }).then(function (j) {
                if (!j || !j.valid) throw new Error(E.LIC_ERR[j && j.error] || 'کدِ فعال‌سازی معتبر نیست.');
                return Auth.activate(c, n);
            }).then(function () { return Auth.pickWorkspace(); }).then(function () { if (n) pendingName = n; enter(); }, function (e) { me.disabled = false; $('#nb-e').textContent = e.message; });
        };
    }
    var pendingName = '', pendingInfo = null;

    function processHandoff(h) {
        if (h.mode === 'guest') {
            Auth.startGuest(); enter(); return;   // پس از ۷ روز: برنامه دیده می‌شود ولی تغییر ممکن نیست
        }
        if (h.mode === 'login') {
            busy('در حالِ ورود…');
            Auth.login(h.email, h.password).then(function (r) { if (r && r.none) noEduBox(r.others); else enter(true); }, function (e) {
                if (e && !e.status) {   // بی‌اینترنت: اگر همین حساب قبلاً روی این دستگاه بوده، ادامه با اطلاعاتِ محلی
                    var last = E.ljson('last_session', null);
                    if (last && last.email === String(h.email || '').toLowerCase()) { toast('بی‌اینترنت: با اطلاعاتِ همین دستگاه ادامه می‌دهید.'); enter(); return; }
                    failBox('ورود ممکن نشد', 'برای ورودِ اول روی این دستگاه اینترنت لازم است.'); return;
                }
                var m = /invalid|credentials/i.test(e.message) ? 'ایمیل (یا نام کاربری) یا رمز نادرست است.' : /confirm/i.test(e.message) ? 'ایمیلِ حساب هنوز تأیید نشده است؛ پیامِ تأیید را در ایمیلِ خود باز کنید.' : esc(e.message);
                failBox('ورود ممکن نشد', m);
            });
            return;
        }
        if (h.mode === 'register') {
            var f = h.f || {};
            busy('در حالِ ساختِ حساب و فعال‌سازیِ مکتب…');
            var wasGuest = E.lget('apx_guest') === '1';
            Auth.register(f).then(function () { return Auth.pickWorkspace(); }).then(function () {
                pendingName = f.bizName || ''; pendingInfo = { phone: f.phone || '', address: f.address || '', logo: f.logo || '' };
                E.lset('apx_guest', null);
                enter(true, wasGuest);
            }, function (e) {
                var S = Auth.session();
                if (S && S.workspaceId && e && e.code) { // حساب ساخته شد ولی کد نه
                    failBox('حساب ساخته شد؛ کد فعال نشد', esc(e.message) + ' — پس از ورود، از «واردکردنِ کدِ تازه» دوباره امتحان کنید.', { tab: 'login', module: 'education', email: f.email });
                    return;
                }
                failBox('ساختِ حساب ممکن نشد', esc(e && e.message || 'خطا'), { tab: 'register', module: 'education' });
            });
            return;
        }
        if (h.mode === 'forgot') {
            busy('در حالِ فرستادنِ ایمیل…');
            Auth.forgot(h.email).then(function () { failBox('ایمیل فرستاده شد', 'پیوندِ تغییرِ رمز به ایمیلِ شما فرستاده شد.'); }, function (e) { failBox('فرستادن ممکن نشد', esc(e.message)); });
            return;
        }
        start();
    }

    // ورود به برنامه: بارگذاریِ اطلاعاتِ همین مکتب (یا مهمان)، همگام‌سازی و نمایش
    function enter(fresh, fromGuest) {
        var S = Auth.session();
        var scope = S && S.workspaceId ? S.workspaceId : 'guest';
        try { (A.rawSet || function () {})('__apex:active_module', 'education'); (A.rawSet || function () {})('__apex:want_module', 'education'); } catch (e) {}
        if (S && S.workspaceId) E.lset('last_session', JSON.stringify({ email: S.email, ws: S.workspaceId }));
        busy('در حالِ بارگذاری…');
        E.boot(scope).then(function () {
            if (fromGuest && scope !== 'guest') return DB.copyFrom('guest').then(function (n) { if (n) toast('اطلاعاتِ دورهٔ مهمانی (' + fa(n) + ' مورد) به حسابِ مکتب منتقل شد.'); });
        }).then(function () {
            if (pendingName || pendingInfo) {
                var o = {}; if (pendingName) o.name = pendingName;
                if (pendingInfo) { if (pendingInfo.phone) o.phone = pendingInfo.phone; if (pendingInfo.address) o.address = pendingInfo.address; if (pendingInfo.logo) o.logo = pendingInfo.logo; }
                if (!DB.get('settings', 'main') || !settings().name) saveSettings(o);
                pendingName = ''; pendingInfo = null;
            }
            shell();
            var first = E.lget('sec');
            go(UI.sections[first] ? first : 'dash');
            if (Auth.signedIn()) {
                Sync.run().then(function () { if (!settings().name && S.wsName) saveSettings({ name: S.wsName }); var n = $('#e-sname'); if (n) n.textContent = settings().name || S.wsName || 'اپیکس ایجوکیشن'; });
                Auth.license().then(banner).catch(function () {});
                Auth.device().then(function (j) {
                    if (j && j.ok && j.allowed === false) failBox('تعدادِ دستگاه‌ها تکمیل است', 'این کدِ فعال‌سازی برای ' + fa(j.max || '') + ' دستگاه است و همه استفاده شده‌اند. برای افزودنِ دستگاه با تیمِ APEX تماس بگیرید یا دستگاهِ دیگری را آزاد کنید.');
                }).catch(function () {});
                WA.refresh();
                if (fresh) Auth.pickWorkspace().catch(function () {});
            }
        }, function (e) { failBox('بارگذاری ممکن نشد', esc(e && e.message)); });
    }
    E.on('auth_lost', function () { toast('نشستِ حساب تمام شده است؛ لطفاً دوباره وارد شوید.', true, { label: 'ورود', fn: function () { Auth.logout(); if (A.openAuth) A.openAuth({ tab: 'login', module: 'education', email: (E.ljson('last_session', {}) || {}).email }); } }); });

    function start() {
        if (HO) { var h = HO; HO = null; processHandoff(h); return; }
        if (Auth.signedIn()) { enter(); return; }
        if (Auth.isGuest()) { enter(); return; }
        if (A.openAuth) A.openAuth({ tab: 'login', module: 'education' });
        else authBox('<h2>اپیکس ایجوکیشن</h2><p>برای ورود، برنامهٔ APEX را باز کنید.</p>');
    }
    UI.start = start;
    UI.enter = enter;
    // ثبتِ بخش‌ها در فایل‌های بعدی؛ شروع پس از بارگذاریِ همهٔ فایل‌ها
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
})();
