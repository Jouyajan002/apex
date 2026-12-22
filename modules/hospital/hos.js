/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX HOSPITAL — مدیریتِ کاملِ شفاخانه و کلینیک
 *  بخش‌ها: داشبورد، مریضان، نوبت‌ها و معاینه (OPD)، بخش‌ها، داکتران و کارمندان، لابراتوار، رادیولوژی،
 *  دواخانه، بستر (IPD)، عملیات، بل و دریافت، مصارف، گزارش‌ها، پیام‌های واتساپ، تنظیمات
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    var E = window.HOS; if (!E) return;
    var A = E.A, DB = E.DB, Auth = E.Auth, Sync = E.Sync, WA = E.WA, esc = E.esc, fa = E.fa, money = E.money;
    var ROOT = document.getElementById('hos-root');
    // کارِ ورود/ساختِ حساب که صفحهٔ آغازِ APEX فرستاده (پیش از بخشِ مشترک برداشته می‌شود)
    var HO = A.handoff || null; A.handoff = null; A.handoffActive = false;
    var UI = window.HOSUI = { sections: {}, order: [] };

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
    function ro() { if (Auth.canWrite()) return false; toast(Auth.isGuest() ? 'مهمانی شما تمام شده است. لطف نموده کد فعال‌سازی خریداری کنید.' : 'مدتِ کدِ فعال‌سازیِ شفاخانه تمام شده است؛ برای ادامهٔ کار کدِ تازه وارد کنید.', true); return true; }
    function ownerOnly() { if (Auth.isOwner()) return false; toast('این بخش فقط برای مدیرِ شفاخانه است.', true); return true; }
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
            '<div class="hd">' + (st.logo ? '<img src="' + esc(st.logo) + '">' : '') + '<div><h1>' + esc(st.name || 'شفاخانه') + '</h1><div class="muted">' + esc([st.address, st.phone].filter(Boolean).join(' — ')) + '</div></div><div style="margin-inline-start:auto" class="muted">' + E.jdate(E.today()) + '</div></div>' +
            '<h2>' + esc(title) + '</h2>' + html + '</body></html>';
        var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px';
        document.body.appendChild(f);
        var d = f.contentWindow.document; d.open(); d.write(doc); d.close();
        setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('چاپ ممکن نشد.', true); } setTimeout(function () { f.remove(); }, 60000); }, 600);
    }
    UI.h = { $: $, $$: $$, toast: toast, dlg: dlg, ask: ask, jIn: jIn, rdJ: rdJ, opt: opt, val: val, avatar: avatar, empty: empty, ro: ro, ownerOnly: ownerOnly, saveFile: saveFile, csv: csv, printHTML: printHTML };

    // ═════════════ داده‌ها و محاسبات (شفاخانه) ═════════════
    var DEF = {
        name: '', phone: '', address: '', logo: '', currency: 'افغانی', owner: '', license: '',
        opdFrom: '08:00', opdTo: '16:00',
        tplVisit: 'السلام علیکم محترم {patient}،\nنوبت شما در بخش {dep} نزد {doctor} به تاریخ {date} ثبت گردید.\nشمارهٔ نوبت: {token}\nلطفاً پانزده دقیقه پیش از وقت حاضر شوید.\nبا احترام\nادارهٔ {hospital}',
        tplLab: 'السلام علیکم محترم {patient}،\nنتایج معاینات لابراتوار شما (شمارهٔ {no}) به تاریخ {date} آماده گردید.\n{results}\nلطفاً جهت مشوره به داکتر معالج خود مراجعه فرمایید.\nبا احترام\nلابراتوار {hospital}',
        tplRad: 'السلام علیکم محترم {patient}،\nگزارش {type} شما به تاریخ {date} آماده گردید. لطفاً جهت دریافت آن به بخش رادیولوژی مراجعه فرمایید.\nبا احترام\nادارهٔ {hospital}',
        tplRx: 'السلام علیکم محترم {patient}،\nنسخهٔ داکتر {doctor} به تاریخ {date}:\n{rx}\nلطفاً ادویه را طبق هدایت داکتر استفاده نمایید.\nآرزوی صحت کامل برای شما داریم.\nادارهٔ {hospital}',
        tplPay: 'السلام علیکم محترم {patient}،\nمبلغ {amount} {currency} به تاریخ {date} از جانب شما دریافت گردید.\nشمارهٔ رسید: {receipt}\nباقی‌مانده: {balance} {currency}\nاز اعتماد شما سپاسگزاریم.\nادارهٔ مالی {hospital}',
        tplDue: 'السلام علیکم محترم {patient}،\nبه اطلاع می‌رساند که مبلغ {balance} {currency} بابت خدمات صحی نزد شما باقی است.\nخواهشمندیم جهت تصفیه به ادارهٔ مالی شفاخانه مراجعه فرمایید.\nبا احترام\nادارهٔ مالی {hospital}',
        tplAdmit: 'السلام علیکم محترم {patient}،\nبستر شدن شما در {ward}، بستر شمارهٔ {bed} به تاریخ {date} ثبت گردید.\nداکتر معالج: {doctor}\nلطفاً برای ملاقات، اوقات رسمی شفاخانه را رعایت فرمایید.\nبا احترام\nادارهٔ {hospital}',
        tplDischarge: 'السلام علیکم محترم {patient}،\nرخصت شما از شفاخانه به تاریخ {date} ثبت گردید.\nلطفاً هدایات داکتر را رعایت نموده و ادویه را به‌موقع استفاده نمایید.\nآرزوی صحت کامل برای شما داریم.\nادارهٔ {hospital}',
        tplSurgery: 'السلام علیکم محترم {patient}،\nعملیات جراحی ({name}) شما به تاریخ {date} ساعت {time} تعیین گردید.\nلطفاً طبق هدایت داکتر، به‌موقع به شفاخانه حاضر شوید.\nبا احترام\nادارهٔ {hospital}',
        tplMsg: 'السلام علیکم محترم {patient}،\n\nبا احترام\nادارهٔ {hospital}',
        tplStaff: 'السلام علیکم محترم {name}،\n\nبا احترام\nادارهٔ {hospital}',
        nextMrn: 1001, nextStaff: 101, nextBill: 1, nextReceipt: 1, nextLab: 1, nextRad: 1, nextSale: 1
    };
    function settings() { return Object.assign({}, DEF, DB.get('settings', 'main') || {}); }
    function saveSettings(o) { var s = Object.assign(DB.get('settings', 'main') || {}, o, { id: 'main' }); DB.put('settings', s); }
    var CODEK = { mrn: ['nextMrn', 'patients', 'mrn', ''], staff: ['nextStaff', 'staff', 'code', 'D'], bill: ['nextBill', 'bills', 'no', ''], receipt: ['nextReceipt', 'pays', 'no', ''], lab: ['nextLab', 'labs', 'no', ''], rad: ['nextRad', 'rads', 'no', ''], sale: ['nextSale', 'sales', 'no', ''] };
    function nextCode(kind) {
        var k = CODEK[kind], s = settings(), used = {};
        DB.all(k[1]).forEach(function (x) { used[String(x[k[2]])] = 1; });
        var n = +s[k[0]] || DEF[k[0]]; while (used[k[3] + n]) n++;
        var o = {}; o[k[0]] = n + 1; saveSettings(o);
        return k[3] + n;
    }
    var byName = function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'fa'); };
    function deps(all) { return DB.all('deps').filter(function (d) { return all || d.active !== false; }).sort(function (a, b) { return (+a.order || 0) - (+b.order || 0) || byName(a, b); }); }
    function dep(id) { return DB.get('deps', id); }
    function depName(id) { var d = dep(id); return d ? d.name : '—'; }
    function staff(kind, all) { return DB.all('staff').filter(function (s) { return (all || s.status !== 'left') && (!kind || s.kind === kind); }).sort(byName); }
    function doctors(depId) { return staff('doctor').filter(function (s) { return !depId || s.depId === depId || !s.depId; }); }
    function person(id) { return DB.get('staff', id); }
    function docName(id) { var s = person(id); return s ? (s.kind === 'doctor' ? 'داکتر ' : '') + s.name : '—'; }
    function patients(all) { return DB.all('patients').filter(function (p) { return all || p.status !== 'off'; }).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }); }
    function pat(id) { return DB.get('patients', id); }
    function patLabel(p) { return p ? p.name + (p.father ? ' ولد/بنت ' + p.father : '') + ' — ' + fa(p.mrn || '') : '—'; }
    function ageOf(p) { if (!p) return ''; if (p.dob) { var y = E.toJ(p.dob).jy, ny = E.toJ(E.today()).jy; return ny - y; } return p.age || ''; }
    var GEN = { m: 'مرد', f: 'زن' };
    function billTotal(b) { var t = 0; (b.items || []).forEach(function (i) { t += (+i.qty || 1) * (+i.price || 0); }); return Math.max(0, t - (+b.discount || 0)); }
    function paidOf(billId) { var t = 0; DB.all('pays').forEach(function (p) { if (p.billId === billId) t += +p.amount || 0; }); return t; }
    function balance(pid) { var b = 0; DB.all('bills').forEach(function (x) { if (x.pid === pid) b += billTotal(x); }); DB.all('pays').forEach(function (p) { if (p.pid === pid) b -= +p.amount || 0; }); return Math.round(b * 100) / 100; }
    function balances() { var m = {}; DB.all('bills').forEach(function (x) { if (x.pid) m[x.pid] = (m[x.pid] || 0) + billTotal(x); }); DB.all('pays').forEach(function (p) { if (p.pid) m[p.pid] = (m[p.pid] || 0) - (+p.amount || 0); }); return m; }
    // ثبتِ خدمت (بل) و در صورتِ نیاز دریافتِ پول
    function charge(o) {
        var b = { pid: o.pid || null, name: o.name || '', date: o.date || E.today(), items: o.items || [], discount: +o.discount || 0, note: o.note || '', src: o.src || null, no: nextCode('bill') };
        b.total = billTotal(b);
        b = DB.put('bills', b);
        var p = null;
        if (o.pay && b.total > 0) p = DB.put('pays', { pid: b.pid, billId: b.id, amount: o.payAmount != null ? +o.payAmount : b.total, date: b.date, method: o.method || 'نقد', no: nextCode('receipt') });
        return { bill: b, pay: p };
    }
    function billOf(src) { return DB.all('bills').filter(function (b) { return b.src && b.src.c === src.c && b.src.id === src.id; })[0] || null; }
    // دواخانه: موجودی = واردات/اصلاح − فروش
    function stocks() {
        var m = {};
        DB.all('drugin').forEach(function (x) { m[x.drugId] = (m[x.drugId] || 0) + (+x.qty || 0); });
        DB.all('sales').forEach(function (s) { (s.items || []).forEach(function (i) { m[i.drugId] = (m[i.drugId] || 0) - (+i.qty || 0); }); });
        return m;
    }
    function stock(id) { return stocks()[id] || 0; }
    function drugs() { return DB.all('drugs').filter(function (d) { return d.active !== false; }).sort(byName); }
    function wards() { return DB.all('wards').sort(function (a, b) { return (+a.order || 0) - (+b.order || 0) || byName(a, b); }); }
    function admitted() { return DB.all('adm').filter(function (a) { return a.status === 'in'; }); }
    function bedsInfo() { var tot = 0; wards().forEach(function (w) { tot += +w.beds || 0; }); return { total: tot, used: admitted().length }; }
    function token(depId, date) { var n = 0; DB.all('visits').forEach(function (v) { if (v.depId === depId && v.date === date) n = Math.max(n, +v.token || 0); }); return n + 1; }
    function vars(p, extra) {
        var st = settings();
        var o = { patient: p ? p.name : '', mrn: p ? fa(p.mrn || '') : '', hospital: st.name || 'شفاخانه', date: E.jdate(E.today()), time: fa(E.nowTime()), currency: st.currency || '' };
        if (extra) for (var k in extra) o[k] = extra[k];
        return o;
    }
    // داده‌های آغازین (فقط یک بار و فقط وقتی هیچ بخشی ثبت نشده)
    var SEED_DEPS = [['عاجل (ایمرجنسی)', 'fa-truck-medical', 'clinic', 200], ['داخله', 'fa-stethoscope', 'clinic', 300], ['اطفال', 'fa-baby', 'clinic', 300], ['نسایی و ولادی', 'fa-person-pregnant', 'clinic', 300],
        ['جراحی عمومی', 'fa-user-doctor', 'clinic', 300], ['ارتوپیدی', 'fa-bone', 'clinic', 300], ['چشم', 'fa-eye', 'clinic', 300], ['گوش، گلو و بینی', 'fa-ear-listen', 'clinic', 300], ['دندان', 'fa-tooth', 'clinic', 200],
        ['قلب', 'fa-heart-pulse', 'clinic', 400], ['جلدی', 'fa-hand-dots', 'clinic', 300], ['لابراتوار', 'fa-flask', 'lab', 0], ['رادیولوژی و التراساوند', 'fa-x-ray', 'rad', 0], ['دواخانه', 'fa-pills', 'pharm', 0], ['بستر (وارد)', 'fa-bed-pulse', 'ward', 0]];
    var SEED_TESTS = [['CBC (شمارش کامل خون)', 'هماتولوژی', 300, '', ''], ['Hb (هیموگلوبین)', 'هماتولوژی', 100, 'g/dL', '12 - 17'], ['ESR', 'هماتولوژی', 100, 'mm/hr', '0 - 20'], ['گروپ خون', 'هماتولوژی', 100, '', ''],
        ['قند خون (FBS)', 'بیوشیمی', 100, 'mg/dL', '70 - 110'], ['قند خون (RBS)', 'بیوشیمی', 100, 'mg/dL', '< 140'], ['HbA1c', 'بیوشیمی', 500, '%', '4 - 5.6'], ['Urea', 'بیوشیمی', 150, 'mg/dL', '15 - 45'], ['Creatinine', 'بیوشیمی', 150, 'mg/dL', '0.6 - 1.3'],
        ['ALT (SGPT)', 'بیوشیمی', 150, 'U/L', '< 41'], ['AST (SGOT)', 'بیوشیمی', 150, 'U/L', '< 40'], ['Cholesterol', 'بیوشیمی', 150, 'mg/dL', '< 200'], ['Triglyceride', 'بیوشیمی', 150, 'mg/dL', '< 150'], ['Uric Acid', 'بیوشیمی', 150, 'mg/dL', '3.4 - 7'],
        ['معاینهٔ ادرار (GUE)', 'ادرار و مواد غایطه', 100, '', ''], ['معاینهٔ مواد غایطه (GSE)', 'ادرار و مواد غایطه', 100, '', ''], ['Widal', 'سیرولوژی', 150, '', 'منفی'], ['HBsAg', 'سیرولوژی', 200, '', 'منفی'], ['HCV', 'سیرولوژی', 200, '', 'منفی'],
        ['H. pylori', 'سیرولوژی', 250, '', 'منفی'], ['ملاریا', 'سیرولوژی', 100, '', 'منفی'], ['تست حاملگی', 'سیرولوژی', 100, '', ''], ['TSH', 'هورمون', 400, 'µIU/mL', '0.4 - 4']];
    function seed() {
        if (settings().seeded || DB.all('deps').length) return false;
        SEED_DEPS.forEach(function (d, i) { DB.put('deps', { name: d[0], icon: d[1], kind: d[2], fee: d[3], order: i + 1, active: true }, true); });
        if (!DB.all('labtests').length) SEED_TESTS.forEach(function (t) { DB.put('labtests', { name: t[0], group: t[1], price: t[2], unit: t[3], range: t[4] }, true); });
        saveSettings({ seeded: true });
        return true;
    }

    // ═════════════ واتساپ: متنِ آماده، رسمی و قابلِ ویرایش پیش از هر ارسال ═════════════
    var WL = { patient: 'نام مریض', mrn: 'شمارهٔ پرونده', dep: 'بخش', doctor: 'نام داکتر', hospital: 'نام شفاخانه', date: 'تاریخ', time: 'ساعت', token: 'شمارهٔ نوبت',
        currency: 'واحد پول', amount: 'مبلغ', balance: 'باقی‌مانده', receipt: 'شمارهٔ رسید', no: 'شماره', results: 'نتایج', type: 'نوع معاینه', ward: 'وارد', bed: 'شمارهٔ بستر',
        name: 'نام', rx: 'ادویه', title: 'عنوان', text: 'متن' };
    function toLab(t) { return String(t || '').replace(/\{(\w+)\}/g, function (m, k) { return WL[k] ? '[' + WL[k] + ']' : m; }); }
    function labToKeys(t) { var r = String(t || ''); Object.keys(WL).forEach(function (k) { r = r.split('[' + WL[k] + ']').join('{' + k + '}'); }); return r; }
    function fromLab(t, v) { return WA.fill(labToKeys(t), v || {}); }
    function oneLine(t) { return String(t || '').replace(/\s*\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').trim(); }
    function waDone(x, n) {
        var w = n || 'پیام';
        toast(x.sent ? fa(x.sent) + ' ' + w + ' فرستاده شد.' : fa(x.queued) + ' ' + w + ' آمادهٔ ارسال است.', false, x.sent || !x.queued ? null : { label: 'ارسال', fn: function () { UI.go('wa'); } });
    }
    // o: { title, tpl, rows: [{ to, v, sid, kind, name }], kind, word, onSent(msgs, x) }
    function waCompose(o) {
        var seen = {}, rows = (o.rows || []).filter(function (r) { if (!r || !r.to) return false; var k = WA.intl(r.to); if (k.length < 10 || seen[k + '|' + (r.sid || '')]) return false; seen[k + '|' + (r.sid || '')] = 1; return true; });
        if (!rows.length) { toast('شمارهٔ واتساپ برای فرستادن ثبت نشده است.', true); return null; }
        var one = rows.length === 1, start = one ? WA.fill(o.tpl, rows[0].v) : toLab(o.tpl);
        var who = one ? '<b>' + esc(rows[0].name || rows[0].v.patient || '') + '</b> <span class="ph">' + esc(rows[0].to) + '</span>' : '<b>' + fa(rows.length) + '</b> گیرنده';
        var d = dlg({ title: o.title || 'پیامِ واتساپ', body:
                '<div class="wa-to"><i class="fab fa-whatsapp"></i><span>' + (one ? 'گیرنده: ' : 'گیرندگان: ') + who + '</span></div>' +
                '<label class="fl">متنِ پیام (قابلِ ویرایش)</label><textarea class="in wa-txt" id="wc-t" rows="' + (window.innerWidth < 600 ? 8 : 9) + '">' + esc(start) + '</textarea>' +
                (one ? '' : '<p class="muted wa-hint">کلمه‌های داخلِ [ ] برای هر گیرنده خودکار نوشته می‌شود.</p><label class="fl">پیش‌نمایش (گیرندهٔ اول: ' + esc(rows[0].v.patient || rows[0].name || '') + ')</label><div class="wa-pv" id="wc-pv"></div>'),
            buttons: [{ label: '<i class="fab fa-whatsapp"></i>ارسال', cls: 'wa', fn: function () {
                var t = d.$('#wc-t').value.replace(/\s+$/, ''); if (!t.trim()) { toast('متنِ پیام را بنویسید.', true); return false; }
                var msgs = rows.map(function (r) { var text = one ? t : fromLab(t, r.v); return { to: r.to, text: text, params: [oneLine(text)], sid: r.sid || null, kind: r.kind || o.kind || 'msg' }; });
                d.close();
                if (one && !WA.auto()) {
                    WA.open(msgs[0].to, msgs[0].text);
                    try { DB.putMany('walog', [{ to: msgs[0].to, text: msgs[0].text, params: msgs[0].params, sid: msgs[0].sid, kind: msgs[0].kind, status: 'sent', at: Date.now(), sentAt: Date.now() }]); } catch (e) {}
                    if (o.onSent) o.onSent(msgs, { sent: 1, queued: 1 });
                    return;
                }
                WA.queue(msgs).then(function (x) { waDone(x, o.word); if (o.onSent) o.onSent(msgs, x); });
            } }, { label: 'انصراف' }],
            onOpen: function (dd) {
                var pv = dd.$('#wc-pv'); if (!pv) return;
                var up = function () { pv.textContent = fromLab(dd.$('#wc-t').value, rows[0].v); };
                dd.$('#wc-t').addEventListener('input', up); up();
            } });
        return d;
    }
    UI.waCompose = waCompose; UI.waDone = waDone; UI.waLab = { toLab: toLab, labToKeys: labToKeys, oneLine: oneLine, WL: WL };

    UI.d = { DEF: DEF, settings: settings, saveSettings: saveSettings, nextCode: nextCode, deps: deps, dep: dep, depName: depName, staff: staff, doctors: doctors, person: person, docName: docName,
        patients: patients, pat: pat, patLabel: patLabel, ageOf: ageOf, GEN: GEN, billTotal: billTotal, paidOf: paidOf, balance: balance, balances: balances, charge: charge, billOf: billOf,
        stocks: stocks, stock: stock, drugs: drugs, wards: wards, admitted: admitted, bedsInfo: bedsInfo, token: token, vars: vars, seed: seed };

    // ═════════════ چارچوب (هم‌شکلِ اپیکس استور منیجر) ═════════════
    var CUR = 'dash', CUR_ARG = null;
    function reg(id, o) { o.id = id; UI.sections[id] = o; if (UI.order.indexOf(id) === -1) UI.order.push(id); }
    UI.reg = reg;
    // نوارِ پایین: هر بخش زیرِ کدام دکمه است
    var BNAV = [['dash', 'fa-house', 'صفحه اصلی'], ['patients', 'fa-hospital-user', 'مریضان'], ['opd', 'fa-stethoscope', 'نوبت‌ها'], ['fin', 'fa-coins', 'امور مالی'], ['reports', 'fa-chart-column', 'گزارشات']];
    var NAVOF = { patients: 'patients', ipd: 'patients', opd: 'opd', lab: 'opd', rad: 'opd', ops: 'opd', deps: 'opd', doctors: 'opd', fin: 'fin', exp: 'fin', pharm: 'fin', services: 'fin', reports: 'reports', dash: 'dash' };
    function hideLoader() { var l = document.getElementById('jouya-boot-loader'); if (l && !l.classList.contains('out')) { l.classList.add('out'); setTimeout(function () { if (l.parentNode) l.remove(); }, 450); } }
    UI.hideLoader = hideLoader;
    function go(id, arg) {
        if (!UI.sections[id]) id = 'dash';
        var sec = UI.sections[id];
        closeMenus();
        CUR = id; CUR_ARG = arg == null ? null : arg; E.lset('sec', id);
        var nv = NAVOF[id] || '';
        $$('.e-bnav button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-s') === nv); });
        var body = $('#e-view'); body.innerHTML = '';
        try { sec.render(body, CUR_ARG); } catch (e) { body.innerHTML = '<div class="pg-body">' + empty('fa-triangle-exclamation', 'نمایشِ این بخش ممکن نشد: ' + esc(e.message)) + '</div>'; try { console.error(e); } catch (_) {} }
        banner();
        window.scrollTo(0, 0);
    }
    UI.go = go;
    function refresh() {
        var sec = UI.sections[CUR]; if (!sec || !$('#e-view')) return;
        var y = window.scrollY, body = $('#e-view'), ae = document.activeElement, foc = ae && ae.id, pos = null;
        try { if (foc && ae.selectionStart != null) pos = ae.selectionStart; } catch (e) {}
        body.innerHTML = '';
        try { sec.render(body, CUR_ARG); } catch (e) {}
        banner();
        window.scrollTo(0, y);
        if (foc) { var f = document.getElementById(foc); if (f) try { f.focus(); if (pos != null && f.setSelectionRange) f.setSelectionRange(pos, pos); } catch (e) {} }
    }
    UI.refresh = refresh;
    var _rt = null;
    E.on('change', function (x) { if (x && x.boot) return; clearTimeout(_rt); _rt = setTimeout(function () { var sec = UI.sections[CUR] || {}; if (sec.onChange) { try { sec.onChange(); } catch (e) {} } else if ((x && x.remote) || !sec.noAuto) refresh(); updBadges(); }, x && x.remote ? 50 : 120); });
    function updBadges() {
        var n = DB.all('walog').filter(function (m) { return m.status === 'pending' || m.status === 'failed'; }).length;
        $$('[data-badge=wa]').forEach(function (b) { b.textContent = fa(n); b.hidden = !n; });
    }
    UI.updBadges = updBadges;
    function syncDot() {
        var d = $('#e-sync'); if (!d) return;
        var s = Sync.state; d.className = 'fas fa-cloud e-sync ' + (s === 'ok' ? 'ok' : s === 'busy' ? 'busy' : s === 'err' ? 'err' : '');
        var b = d.parentNode; if (b) b.title = !Auth.signedIn() ? 'حالتِ مهمان (فقط روی همین دستگاه)' : s === 'ok' ? 'همگام شد — ' + E.fmtTs(Sync.last) : s === 'busy' ? 'در حالِ همگام‌سازی…' : s === 'offline' ? 'بی‌اینترنت؛ پس از وصل شدن همگام می‌شود' : s === 'err' ? 'همگام‌سازی ناموفق: ' + Sync.err : 'همگام‌سازی';
    }
    E.on('sync', syncDot);
    UI.syncDot = syncDot;

    // ── سرصفحهٔ هر بخش: دکمهٔ برگشت، عنوان، جستجو، ابزارها (مثلِ «لیست اشخاص» در استور) ──
    function page(el, o) {
        el.innerHTML = '<div class="pg-head"><button class="pg-back" title="برگشت"><i class="fas fa-arrow-right"></i></button><h2>' + esc(o.title) + '</h2>' +
            (o.search ? '<input class="pg-search" id="pg-q-' + CUR + '" placeholder="' + esc(o.search.ph || 'جستجو…') + '" value="' + esc(o.search.value || '') + '" autocomplete="off">' : '<span class="sp"></span>') +
            '<div class="pg-tools">' + (o.tools || []).map(function (t, i) { return '<button class="pg-tool" data-t="' + i + '" title="' + esc(t.title) + '"><i class="' + t.icon + '"></i></button>'; }).join('') + '</div></div>' +
            '<div class="pg-body"><div id="e-banner"></div></div>';
        $('.pg-back', el).onclick = function () { if (o.back) o.back(); else go('dash'); };
        $$('.pg-tool', el).forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); var t = o.tools[+b.getAttribute('data-t')]; if (t.menu) kmenu(b, typeof t.menu === 'function' ? t.menu() : t.menu); else t.fn(b); }; });
        if (o.search) { var q = $('.pg-search', el), tm = null; q.oninput = function () { clearTimeout(tm); var v = q.value; tm = setTimeout(function () { o.search.on(v); }, 120); }; }
        var body = $('.pg-body', el);
        if (o.fab) { var f = document.createElement('button'); f.className = 'e-fab'; f.innerHTML = '<i class="fas ' + (o.fab.icon || 'fa-plus') + '"></i><span>' + esc(o.fab.label || 'اضافه کردن') + '</span>'; f.onclick = o.fab.fn; el.appendChild(f); }
        return body;
    }
    UI.page = page;
    // ── تب‌های کاشی (مثلِ «امور مالی» در استور) ──
    // list: [[کلید، آیکن، عنوان، بخش، آرگومان]]
    var _tl = [];
    function tiles(list, cur) {
        _tl = list;
        return '<div class="tiles">' + list.map(function (t, i) { return '<button data-ti="' + i + '" class="' + (t[0] === cur ? 'on' : '') + '"><i class="fas ' + t[1] + '"></i>' + t[2] + '</button>'; }).join('') + '</div>';
    }
    function bindTiles(el) { var l = _tl; $$('.tiles button', el).forEach(function (b) { b.onclick = function () { var t = l[+b.getAttribute('data-ti')]; go(t[3], t[4] || null); }; }); }
    UI.tiles = tiles; UI.bindTiles = bindTiles;
    // ── منوی سه‌نقطه ──
    function closeMenus() { $$('.kbm').forEach(function (m) { m.remove(); }); document.removeEventListener('mousedown', _kbOut, true); }
    function _kbOut(e) { if (!e.target.closest('.kbm')) closeMenus(); }
    function kmenu(anchor, items) {
        closeMenus();
        var m = document.createElement('div'); m.className = 'kbm';
        items = (items || []).filter(Boolean);
        m.innerHTML = items.map(function (it, i) { return it === '-' ? '<hr>' : '<button data-i="' + i + '" class="' + (it.danger ? 'dg' : '') + '"><i class="' + (it.fab ? 'fab ' : 'fas ') + it.icon + '"></i>' + esc(it.label) + '</button>'; }).join('');
        document.body.appendChild(m);
        var r = anchor.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, bnav = 62;
        var left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
        var top = r.bottom + 4; if (top + h > window.innerHeight - bnav) top = Math.max(8, r.top - h - 4);
        m.style.left = left + 'px'; m.style.top = top + 'px';
        m.addEventListener('click', function (e) { var b = e.target.closest('button[data-i]'); if (!b) return; var it = items[+b.getAttribute('data-i')]; closeMenus(); if (it && it.fn) it.fn(); });
        setTimeout(function () { document.addEventListener('mousedown', _kbOut, true); }, 0);
        window.addEventListener('scroll', closeMenus, { once: true, passive: true });
    }
    UI.kmenu = kmenu;
    function kb(id) { return '<button class="kb" data-kb="' + esc(id) + '" title="گزینه‌ها"><i class="fas fa-ellipsis-vertical"></i></button>'; }
    UI.kb = kb;
    // فهرستِ قابلِ کلیک: کلیک روی سطر = کارِ اصلی؛ کلیک روی ⋮ = منوی همان سطر
    function bindRows(root, onRow, menuFor) {
        $$('tr[data-id]', root).forEach(function (tr) {
            tr.addEventListener('click', function (e) {
                var b = e.target.closest('.kb'); var id = tr.getAttribute('data-id');
                if (b) { e.stopPropagation(); kmenu(b, menuFor(id)); return; }
                if (e.target.closest('button,input,select,a')) return;
                if (onRow) onRow(id); else { var k = tr.querySelector('.kb'); if (k) kmenu(k, menuFor(id)); }
            });
        });
    }
    UI.bindRows = bindRows;
    function pills(list, cur, attr) { return list.map(function (p) { return '<button class="pb' + (String(p[0]) === String(cur) ? ' on' : '') + '" data-' + (attr || 'p') + '="' + esc(p[0]) + '">' + p[1] + '</button>'; }).join(''); }
    UI.pills = pills;

    // ═════════════ پوسته: نوارِ پایین + جای بخش‌ها ═════════════
    function shell() {
        ROOT.innerHTML = '<div id="e-view"></div><nav class="e-bnav">' + BNAV.map(function (n) {
            return '<button data-s="' + n[0] + '"><span class="pl"><i class="fas ' + n[1] + '"></i>' + n[2] + '</span></button>';
        }).join('') + '</nav>';
        $$('.e-bnav button').forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-s')); }; });
    }
    // نوارِ بالای داشبورد (☰، پروفایل، تاریخ و ساعت، ⋮، اعلانات، همگام‌سازی)
    var _clk = null;
    function topbar() {
        return '<div class="e-top"><div class="tr"><button class="tb big" id="e-menu" title="منو"><i class="fas fa-bars"></i></button>' +
            '<button class="tb big" id="nd-profile-btn" title="پروفایل کاربر"><i class="fas fa-circle-user"></i></button></div>' +
            '<span class="dt" id="e-dt"></span>' +
            '<div class="tl"><button class="tb" id="e-sync-b"><i class="fas fa-cloud e-sync" id="e-sync"></i></button>' +
            '<button class="tb" id="e-bell" title="پیام‌های واتساپ"><i class="fas fa-bell"></i><span class="dot" data-badge="wa" hidden></span></button>' +
            '<button class="tb" id="e-kebab" title="گزینه‌ها"><i class="fas fa-ellipsis-vertical"></i></button></div></div>';
    }
    function bindTop(el) {
        var tick = function () { var d = $('#e-dt'); if (!d) { clearInterval(_clk); return; } var n = new Date(); d.textContent = E.weekday(E.today()) + ' ' + E.jdate(E.today()) + ' — ' + fa(E.pad(n.getHours()) + ':' + E.pad(n.getMinutes())); };
        clearInterval(_clk); tick(); _clk = setInterval(tick, 20000);
        $('#e-menu', el).onclick = drawer;
        $('#nd-profile-btn', el).onclick = function (ev) { window.ndToggleProfile(ev); };
        $('#e-bell', el).onclick = function () { go('wa'); };
        $('#e-sync-b', el).onclick = function () { if (!Auth.signedIn()) { toast('در حالتِ مهمان اطلاعات فقط روی همین دستگاه است. برای همگام‌سازی حساب بسازید.'); return; } Sync.run().then(function () { toast(Sync.state === 'ok' ? 'همگام شد.' : 'همگام‌سازی ممکن نشد: ' + esc(Sync.err), Sync.state !== 'ok'); }); };
        $('#e-kebab', el).onclick = function (ev) {
            ev.stopPropagation();
            kmenu(this, [
                { icon: 'fa-rotate', label: 'همگام‌سازیِ اکنون', fn: function () { $('#e-sync-b').click(); } },
                { icon: document.body.classList.contains('dark-mode') ? 'fa-sun' : 'fa-moon', label: document.body.classList.contains('dark-mode') ? 'حالتِ روشن' : 'حالتِ تاریک', fn: toggleDark },
                { icon: 'fa-download', label: 'دانلودِ پشتیبان (JSON)', fn: function () { saveFile('APEX-hospital-' + E.today() + '.json', JSON.stringify(DB.exportObj(), null, 1), 'application/json'); } },
                { icon: 'fa-whatsapp', fab: true, label: 'پیام‌های واتساپ', fn: function () { go('wa'); } },
                '-',
                { icon: 'fa-gear', label: 'تنظیمات', fn: function () { go('settings'); } }
            ]);
        };
        syncDot(); updBadges();
    }
    UI.topbar = topbar; UI.bindTop = bindTop;
    function toggleDark() { var on = !document.body.classList.contains('dark-mode'); document.body.classList.toggle('dark-mode', on); E.lset('dark', on ? '1' : '0'); }
    UI.toggleDark = toggleDark;

    // ── منوی کناری (☰) — مثلِ «تنظیمات» در استور ──
    function drawer() {
        var ov = document.createElement('div'); ov.className = 'e-dov';
        var dr = document.createElement('aside'); dr.className = 'e-drawer';
        var it = function (k, ic, l, cls) { return '<button class="di ' + (cls || '') + '" data-k="' + k + '"><span class="dic"><i class="fas ' + ic + '"></i></span>' + l + '<i class="fas fa-chevron-left chev"></i></button>'; };
        dr.innerHTML = '<div class="dhd"><i class="fas fa-gear"></i><b>تنظیمات</b><button class="tbx" data-k="dark" title="حالتِ تاریک/روشن"><i class="fas ' + (document.body.classList.contains('dark-mode') ? 'fa-sun' : 'fa-moon') + '"></i></button></div><div class="dls">' +
            it('school', 'fa-hospital', 'اطلاعات شفاخانه') + it('deps', 'fa-sitemap', 'بخش‌های شفاخانه') + it('doctors', 'fa-user-doctor', 'داکتران و کارمندان') +
            it('services', 'fa-tags', 'نرخ‌نامهٔ خدمات') + it('ipd', 'fa-bed-pulse', 'بستر و وارد‌ها') + it('lab', 'fa-flask', 'لابراتوار') + it('rad', 'fa-x-ray', 'رادیولوژی') +
            it('pharm', 'fa-pills', 'دواخانه') + it('ops', 'fa-syringe', 'عملیات جراحی') + it('exp', 'fa-receipt', 'مصارف و معاشات') +
            it('settings', 'fa-sliders', 'تنظیمات') + it('about', 'fa-circle-info', 'درباره ما') +
            it('out', 'fa-right-from-bracket', Auth.signedIn() ? 'خروج از حساب' : 'خروج از حالتِ مهمان', 'out') + '</div>';
        var close = function () { ov.remove(); dr.remove(); };
        ov.onclick = close;
        dr.addEventListener('click', function (e) {
            var b = e.target.closest('[data-k]'); if (!b) return;
            var k = b.getAttribute('data-k');
            if (k === 'dark') { toggleDark(); b.innerHTML = '<i class="fas ' + (document.body.classList.contains('dark-mode') ? 'fa-sun' : 'fa-moon') + '"></i>'; return; }
            close();
            if (k === 'school') go('settings', { tab: 'school' });
            else if (k === 'out') logout();
            else if (k === 'about') about();
            else go(k);
        });
        document.body.appendChild(ov); document.body.appendChild(dr);
    }
    function about() {
        var c = (A.current && A.current.bundle && A.current.bundle.version) || (E.CFG.SHELL_VERSION || '');
        dlg({ title: 'درباره ما', size: 'sm', body: '<div style="text-align:center"><div class="hos-logo" style="width:84px;height:84px;margin:0 auto 10px;border-radius:20px"></div><b style="font-size:17px">APEX Hospital</b><p class="muted" style="line-height:2">سیستم مدیریت شفاخانه و کلینیک — بخشی از خانوادهٔ APEX<br>نسخه ' + fa(c) + '</p></div>' });
    }

    // ── پنجرهٔ پروفایل (مثلِ استور؛ «برنامه‌های من» از بخشِ مشترکِ APEX اضافه می‌شود) ──
    window.ndCloseProfile = function () { var p = document.getElementById('nd-profile-pop'); if (p) p.remove(); document.removeEventListener('click', _ppOut, true); };
    function _ppOut(e) { if (e.target.closest && (e.target.closest('#nd-profile-pop') || e.target.closest('#nd-profile-btn'))) return; window.ndCloseProfile(); }
    window.ndToggleProfile = function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        var old = document.getElementById('nd-profile-pop'); if (old) { window.ndCloseProfile(); return; }
        var st = settings(), S = Auth.session();
        var row = function (ic, lb, v) { return '<div class="nd-pp-row"><i class="fas ' + ic + '"></i><span class="nd-pp-lb">' + lb + '</span><span class="nd-pp-vl">' + esc(v || '---') + '</span></div>'; };
        var pop = document.createElement('div'); pop.id = 'nd-profile-pop'; pop.className = 'nd-profile-pop';
        pop.innerHTML = '<div class="nd-pp-head">' + (st.logo ? '<img class="lgx" src="' + esc(st.logo) + '" style="object-fit:contain">' : '<div class="lgx hos-logo"></div>') +
            '<div><div class="nd-pp-name">' + esc(st.owner || (S ? (S.email || '').split('@')[0] : 'مهمان')) + '</div><div class="nd-pp-store">' + esc(st.name || 'شفاخانهٔ من') + '</div></div></div>' +
            row('fa-phone', 'تماس', st.phone) + row('fa-envelope', 'ایمیل', S ? S.email : '') + row('fa-location-dot', 'آدرس', st.address) +
            (Auth.isGuest() ? '<div class="nd-pp-row"><i class="fas fa-user-clock"></i><span class="nd-pp-lb">حالتِ مهمان</span><span class="nd-pp-vl">' + fa(Auth.guestDaysLeft()) + ' روز</span></div>' : '') +
            '<button type="button" class="nd-pp-btn" data-a="edit"><i class="fas fa-pen"></i> ویرایش اطلاعات شفاخانه</button>' +
            (Auth.isGuest() ? '<div class="nd-pp-x"><button data-a="reg"><i class="fas fa-user-plus"></i> ساختِ حساب</button></div>' : '');
        document.body.appendChild(pop);
        pop.addEventListener('click', function (e) {
            var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
            if (a === 'edit') { window.ndCloseProfile(); go('settings', { tab: 'school' }); }
            else if (a === 'reg') { window.ndCloseProfile(); toRegister(); }
        });
        try { var btn = document.getElementById('nd-profile-btn'), r = btn.getBoundingClientRect(); pop.style.top = (r.bottom + 8) + 'px'; pop.style.right = Math.max(8, window.innerWidth - r.right) + 'px'; } catch (e) {}
        setTimeout(function () { document.addEventListener('click', _ppOut, true); }, 0);
    };
    function toRegister() {
        Sync.push().catch(function () {}).then(function () {
            if (A.openAuth) A.openAuth({ tab: 'register', module: 'hospital', guest: Auth.isGuest(), email: (Auth.session() || {}).email || '' });
            else toast('صفحهٔ ساختِ حساب در دسترس نیست.', true);
        });
    }
    UI.toRegister = toRegister;
    function logout() {
        ask(Auth.signedIn() ? 'از حساب خارج می‌شوید. اطلاعاتِ شفاخانه روی سرور و همین دستگاه محفوظ می‌ماند.' : 'از حالتِ مهمان خارج می‌شوید. اطلاعاتِ دورهٔ مهمانی روی همین دستگاه می‌ماند.', 'خروج').then(function (ok) {
            if (!ok) return;
            var done = function () { Auth.logout(); try { (A.rawDel || function () {})('__apex:want_module'); } catch (e) {} if (A.openAuth) A.openAuth({ tab: 'login', module: 'hospital' }); else location.reload(); };
            Sync.push().then(done, done);
        });
    }
    UI.logout = logout;
    function banner() {
        var b = $('#e-banner'); if (!b) return;
        var h = '';
        if (Auth.isGuest()) {
            var left = Auth.guestDaysLeft();
            h = left > 0 ? '<div class="card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-color:#fed7aa"><i class="fas fa-user-clock" style="color:var(--org)"></i><span>حالتِ مهمان: ' + fa(left) + ' روز باقی‌مانده. اطلاعات فقط روی همین دستگاه است.</span><span style="flex:1"></span><button class="btn sm pri" data-reg>ساختِ حساب با کدِ فعال‌سازی</button></div>'
                : '<div class="card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-color:#fca5a5"><i class="fas fa-lock" style="color:var(--bad)"></i><span>مهمانی شما تمام شده است. لطف نموده کد فعال‌سازی خریداری کنید.</span><span style="flex:1"></span><button class="btn sm" data-json>دانلودِ اطلاعات (JSON)</button><button class="btn sm pri" data-reg>ساختِ حساب با کدِ فعال‌سازی</button></div>';
        } else {
            var L = (Auth.session() || {}).license;
            if (L && (L.active === false || L.expired)) h = '<div class="card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-color:#fca5a5"><i class="fas fa-lock" style="color:var(--bad)"></i><span>' + (L.expired ? 'مدتِ کدِ فعال‌سازیِ شفاخانه تمام شده است' : 'کدِ فعال‌سازیِ شفاخانه فعال نیست') + '. اطلاعات دیده می‌شود ولی تغییر ممکن نیست.</span><span style="flex:1"></span><button class="btn sm pri" data-renew>واردکردنِ کدِ تازه</button></div>';
            else if (L && L.expires_at) { var dl = E.daysBetween(E.today(), L.expires_at); if (dl >= 0 && dl <= 10) h = '<div class="card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-color:#fed7aa"><i class="fas fa-hourglass-half" style="color:var(--org)"></i><span>' + fa(dl) + ' روز تا ختمِ کدِ فعال‌سازی مانده است.</span><span style="flex:1"></span><button class="btn sm" data-renew>تمدید با کدِ تازه</button></div>'; }
        }
        b.innerHTML = h;
        var r = $('[data-reg]', b); if (r) r.onclick = toRegister;
        var j = $('[data-json]', b); if (j) j.onclick = function () { saveFile('APEX-hospital-' + E.today() + '.json', JSON.stringify(DB.exportObj(), null, 1), 'application/json'); };
        var n = $('[data-renew]', b); if (n) n.onclick = renew;
    }
    UI.banner = banner;
    UI.renew = function () { renew(); };
    function renew() {
        dlg({ title: 'کدِ فعال‌سازیِ تازه', size: 'sm', body: '<p class="muted" style="margin:0 0 8px">کدِ تازه را که از تیمِ APEX گرفته‌اید بنویسید؛ همهٔ اطلاعاتِ شفاخانه سرِ جایش می‌ماند.</p><input class="in" id="rc" dir="ltr" placeholder="XXXX-XXXX-XXXX"><div class="err" id="re"></div>',
            buttons: [{ label: 'فعال‌سازی', cls: 'pri', fn: function (d) {
                var c = d.$('#rc').value.trim(); if (!c) { d.$('#re').textContent = 'کد را بنویسید.'; return false; }
                d.$('#re').textContent = 'در حالِ بررسی…';
                E.rpc('claim_license', { p_code: c.toUpperCase(), p_workspace: Auth.session().workspaceId }).then(function (j) {
                    if (!j || !j.ok) throw new Error(E.LIC_ERR[j && j.error] || 'فعال‌سازی ممکن نشد.');
                    return Auth.license();
                }).then(function () { d.close(); toast('کدِ تازه فعال شد.'); refresh(); }, function (e) { d.$('#re').textContent = e.message; });
                return false;
            } }, { label: 'انصراف' }] });
    }
    // ═════════════ صفحه‌های ورود (وقتی کارِ ورود از صفحهٔ آغاز نیامده) ═════════════
    function authBox(inner) { hideLoader(); ROOT.innerHTML = '<div class="auth"><div class="box"><div class="lgo hos-logo"></div>' + inner + '</div></div>'; }
    // هنگامِ کار، همان صفحهٔ بازشدن (لوگو + «در حال پردازش اطلاعات…») دیده می‌شود
    function busy(text) {
        var l = document.getElementById('jouya-boot-loader');
        if (l && !l.classList.contains('out')) { var t = l.querySelector('.jbl-text'); if (t) t.textContent = text; return; }
        ROOT.innerHTML = '<div class="auth"><div class="box"><div class="lgo hos-logo"></div><h2>APEX Hospital</h2><p>' + esc(text) + '</p><div class="prog"><i style="width:60%;background:var(--navy)"></i></div></div></div>';
    }
    function failBox(title, text, back) {
        authBox('<h2>' + esc(title) + '</h2><p>' + text + '</p><button class="btn pri" id="fb-back">بازگشت به صفحهٔ حسابِ APEX</button>');
        $('#fb-back').onclick = function () { if (A.openAuth) A.openAuth(back || { tab: 'login', module: 'hospital' }); else location.reload(); };
    }
    function noHosBox(others) {
        var title = function (t) { var l = (E.CFG.modules || []).filter(function (x) { return x.id === t; })[0]; return l ? l.title : t; };
        authBox('<h2>«اپیکس هاسپیتل» برای این حساب فعال نیست</h2><p>اگر کدِ فعال‌سازیِ شفاخانه را دارید، این‌جا بنویسید؛ شفاخانه با همین حساب ساخته و فعال می‌شود. ' +
            (others && others.length ? 'برنامه‌های فعلیِ شما (' + esc(others.map(title).join('، ')) + ') دست نمی‌خورند.' : '') + '</p>' +
            '<input class="in" id="nb-name" placeholder="نامِ شفاخانه یا کلینیک"><input class="in" id="nb-code" dir="ltr" placeholder="کدِ فعال‌سازی"><div class="err" id="nb-e"></div>' +
            '<button class="btn pri" id="nb-ok">فعال‌سازی</button><button class="btn" id="nb-x">بازگشت</button>');
        $('#nb-x').onclick = function () { Auth.logout(); if (A.openAuth) A.openAuth({ tab: 'login', module: 'hospital' }); };
        $('#nb-ok').onclick = function () {
            var c = $('#nb-code').value.trim(), n = $('#nb-name').value.trim();
            if (!c) { $('#nb-e').textContent = 'کدِ فعال‌سازی را بنویسید.'; return; }
            this.disabled = true; $('#nb-e').textContent = 'در حالِ فعال‌سازی…';
            var me = this;
            E.rpc('apex_check_license', { p_code: c, p_type: 'hospital' }).then(function (j) {
                if (!j || !j.valid) throw new Error(E.LIC_ERR[j && j.error] || 'کدِ فعال‌سازی معتبر نیست.');
                return Auth.activate(c, n);
            }).then(function () { return Auth.pickWorkspace(); }).then(function () { if (n) pendingName = n; enter(); }, function (e) { me.disabled = false; $('#nb-e').textContent = e.message; });
        };
    }
    var pendingName = '', pendingInfo = null;

    function processHandoff(h) {
        if (h.mode === 'guest') {
            try { (A.rawDel || function (k) { localStorage.removeItem(k); })('__apex:guest_go:hospital'); } catch (e) {}
            Auth.startGuest(); enter(); return;   // پس از ۷ روز: برنامه دیده می‌شود ولی تغییر ممکن نیست
        }
        if (h.mode === 'login') {
            busy('در حالِ ورود…');
            Auth.login(h.email, h.password).then(function (r) { if (r && r.none) noHosBox(r.others); else enter(true); }, function (e) {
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
        if (h.mode === 'session' && h.session) {   // از «برنامه‌های من»ِ برنامهٔ دیگرِ همین حساب (بی‌پرسیدنِ دوبارهٔ رمز)
            busy('در حالِ ورود…');
            Auth.adopt(h.session).then(function (r) { if (r && r.none) noHosBox(r.others); else enter(true); }, function () { failBox('ورود ممکن نشد', 'لطفاً یک بار با ایمیل و رمزِ حساب وارد شوید.', { tab: 'login', module: 'hospital', email: h.email || '' }); });
            return;
        }
        if (h.mode === 'register') {
            var f = h.f || {};
            busy('در حالِ ساختِ حساب و فعال‌سازیِ شفاخانه…');
            var wasGuest = E.lget('apx_guest') === '1';
            Auth.register(f).then(function () { return Auth.pickWorkspace(); }).then(function () {
                pendingName = f.bizName || ''; pendingInfo = { phone: f.phone || '', address: f.address || '', logo: f.logo || '' };
                E.lset('apx_guest', null);
                enter(true, wasGuest);
            }, function (e) {
                var S = Auth.session();
                if (S && S.workspaceId && e && e.code) { // حساب ساخته شد ولی کد نه
                    failBox('حساب ساخته شد؛ کد فعال نشد', esc(e.message) + ' — پس از ورود، از «واردکردنِ کدِ تازه» دوباره امتحان کنید.', { tab: 'login', module: 'hospital', email: f.email });
                    return;
                }
                failBox('ساختِ حساب ممکن نشد', esc(e && e.message || 'خطا'), { tab: 'register', module: 'hospital' });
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

    // ورود به برنامه: بارگذاریِ اطلاعاتِ همین شفاخانه (یا مهمان)، همگام‌سازی و نمایش
    function enter(fresh, fromGuest) {
        var S = Auth.session();
        var scope = S && S.workspaceId ? S.workspaceId : 'guest';
        try { (A.rawSet || function () {})('__apex:active_module', 'hospital'); (A.rawSet || function () {})('__apex:want_module', 'hospital'); } catch (e) {}
        if (S && S.workspaceId) E.lset('last_session', JSON.stringify({ email: S.email, ws: S.workspaceId }));
        busy('در حالِ بارگذاری…');
        E.boot(scope).then(function () {
            if (fromGuest && scope !== 'guest') return DB.copyFrom('guest').then(function (n) { if (n) toast('اطلاعاتِ دورهٔ مهمانی (' + fa(n) + ' مورد) به حسابِ شفاخانه منتقل شد.'); });
        }).then(function () {
            if (pendingName || pendingInfo) {
                var o = {}; if (pendingName) o.name = pendingName;
                if (pendingInfo) { if (pendingInfo.phone) o.phone = pendingInfo.phone; if (pendingInfo.address) o.address = pendingInfo.address; if (pendingInfo.logo) o.logo = pendingInfo.logo; }
                if (!DB.get('settings', 'main') || !settings().name) saveSettings(o);
                pendingName = ''; pendingInfo = null;
            }
            if (scope === 'guest') seed();
            shell();
            go('dash');
            hideLoader();
            if (Auth.signedIn()) {
                Sync.run().then(function () { if (!settings().name && S.wsName) saveSettings({ name: S.wsName }); if (Sync.state === 'ok' && seed() && CUR !== 'dash') return; if (CUR === 'dash') refresh(); });
                Auth.license().then(banner).catch(function () {});
                Auth.device().then(function (j) {
                    if (j && j.ok && j.allowed === false) failBox('تعدادِ دستگاه‌ها تکمیل است', 'این کدِ فعال‌سازی برای ' + fa(j.max || '') + ' دستگاه است و همه استفاده شده‌اند. برای افزودنِ دستگاه با تیمِ APEX تماس بگیرید یا دستگاهِ دیگری را آزاد کنید.');
                }).catch(function () {});
                WA.refresh();
                if (fresh) Auth.pickWorkspace().catch(function () {});
            }
        }, function (e) { failBox('بارگذاری ممکن نشد', esc(e && e.message)); });
    }
    E.on('auth_lost', function () { toast('نشستِ حساب تمام شده است؛ لطفاً دوباره وارد شوید.', true, { label: 'ورود', fn: function () { Auth.logout(); if (A.openAuth) A.openAuth({ tab: 'login', module: 'hospital', email: (E.ljson('last_session', {}) || {}).email }); } }); });

    function start() {
        if (HO) { var h = HO; HO = null; processHandoff(h); return; }
        if (Auth.signedIn()) { enter(); return; }
        if (Auth.isGuest()) { enter(); return; }
        // (2.1.25) رفتن به همین برنامه به‌صورتِ مهمان در راه بود ولی برنامه پیش از شروع بسته شد
        try { var gg = +((A.rawGet ? A.rawGet('__apex:guest_go:hospital') : localStorage.getItem('__apex:guest_go:hospital')) || 0); if (gg) { (A.rawDel || function (k) { localStorage.removeItem(k); })('__apex:guest_go:hospital'); Auth.startGuest(); enter(); return; } } catch (e) {}
        if (A.openAuth) A.openAuth({ tab: 'login', module: 'hospital' });
        else authBox('<h2>اپیکس هاسپیتل</h2><p>برای ورود، برنامهٔ APEX را باز کنید.</p>');
    }
    UI.start = start;
    UI.enter = enter;
    // ثبتِ بخش‌ها در فایل‌های بعدی؛ شروع پس از بارگذاریِ همهٔ فایل‌ها
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
})();
