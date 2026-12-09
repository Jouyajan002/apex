/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX — صفحهٔ حساب (بخشِ مشترکِ همهٔ ماژول‌ها)
 * ---------------------------------------------------------------------------
 *  ‑ ساختِ حساب: نوعیتِ کسب‌وکار یکی از گزینه‌های همین فرم است؛ کدِ فعال‌سازی (مشترک)
 *    با همان نوع بررسی می‌شود؛ پس از ساختِ حساب، ماژولِ همان کسب‌وکار فعال می‌شود.
 *  ‑ ورود: حساب در سرورِ مشترک بررسی و کسب‌وکارِ کاربر خودکار پیدا می‌شود (چند کسب‌وکار →
 *    انتخاب). بی‌اینترنت → ورودِ آفلاینِ همان ماژولی که روی دستگاه است.
 *  ‑ مهمان (۷ روز آزمایشی) و فراموشیِ رمز.
 *  کارِ نهایی (ساختِ حساب، فعال‌سازی، سینک) با منطقِ خودِ ماژول انجام می‌شود؛ این صفحه فقط
 *  اطلاعات را در حافظه (window.__APEX.handoff) به ماژول می‌دهد — هیچ رمزی ذخیره نمی‌شود.
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    var CFG = window.APEX_CONFIG || {};
    var MODS = CFG.modules || [];
    var ICONS = {
        store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 13v7h14v-7"/><path d="M10 20v-4h4v4"/></svg>',
        pump: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16"/><path d="M3 21h13"/><path d="M7 7h5v4H7z"/><path d="M15 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3"/></svg>'
    };
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function mod(id) { for (var i = 0; i < MODS.length; i++) if (MODS[i].id === id) return MODS[i]; return null; }
    function showNativeWindow() {
        try {
            var T = window.__TAURI__; if (!T || !T.window) return;
            var get = T.window.getCurrentWindow || T.window.getCurrent; if (typeof get !== 'function') return;
            var W = get.call(T.window); if (W && W.show) { W.show(); if (W.setFocus) W.setFocus(); }
        } catch (e) {}
    }

    // ─────────── سرورِ مشترک ───────────
    // پروژه‌ای که ماژولِ داده‌شده به آن وصل است (پمپ فقط اگر انتقال عقب افتاده باشد → پروژهٔ قدیمی)
    function projectFor(type) {
        var L = CFG.legacyProjects || {};
        if (type === 'pump' && CFG.pumpOnUnified !== true && L.pump) return { url: L.pump.url, key: L.pump.anonKey, legacy: true };
        return { url: CFG.supabaseUrl, key: CFG.supabaseAnonKey, legacy: false };
    }
    function post(url, key, body, token) {
        var h = { apikey: key, 'Content-Type': 'application/json' };
        if (token) h.Authorization = 'Bearer ' + token;
        return fetch(url, { method: 'POST', headers: h, body: JSON.stringify(body || {}) }).then(function (r) {
            return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} return { status: r.status, ok: r.ok, json: j }; });
        });
    }
    function signIn(prj, email, pw) { return post(prj.url + '/auth/v1/token?grant_type=password', prj.key, { email: email, password: pw }); }
    var LIC_ERR = {
        not_found: 'این کدِ فعال‌سازی پیدا نشد. لطفاً کد را دوباره بررسی کنید.',
        inactive: 'این کدِ فعال‌سازی غیرفعال است.',
        expired: 'مهلتِ این کدِ فعال‌سازی تمام شده است.',
        already_used: 'این کدِ فعال‌سازی قبلاً استفاده شده است.'
    };

    // ─────────── رابط ───────────
    var state = { tab: 'register', type: null, logo: null, existing: [], auth: {} };
    var root;

    function render(ctx) {
        root = document.getElementById('apex-boot') || document.body;
        state.existing = (ctx && ctx.existing) || [];
        state.auth = (ctx && ctx.opts && ctx.opts.auth) || {};
        state.tab = state.auth.tab || (state.existing.length ? 'login' : 'register');
        state.type = (state.auth.module && mod(state.auth.module)) ? state.auth.module : (MODS.length === 1 ? MODS[0].id : null);
        root.innerHTML =
            '<div class="apex-shell">' +
            '<div class="apex-head"><img class="apex-logo-img" src="apex/icons/icon-192.png" alt="">' +
            '<h1 class="apex-logo">APEX</h1><p class="apex-tag">یک برنامه برای کسب‌وکارِ شما</p></div>' +
            '<div class="apex-card-box">' +
            '<div class="apex-tabs"><button type="button" data-tab="login">ورود</button><button type="button" data-tab="register">ساختِ حساب</button></div>' +
            '<div id="apex-view"></div></div>' +
            (state.existing.length ? '<div class="apex-local">' + state.existing.map(function (id) {
                var m = mod(id); return m ? '<button type="button" class="apex-link" data-open="' + esc(id) + '">ادامه با اطلاعاتِ این دستگاه: ' + esc(m.title) + '</button>' : '';
            }).join('') + '</div>' : '') +
            '<div class="apex-foot">APEX ' + esc(CFG.SHELL_VERSION || '') + '</div></div>';
        root.querySelectorAll('.apex-tabs button').forEach(function (b) {
            b.onclick = function () { state.tab = b.getAttribute('data-tab'); state.auth.error = null; view(); };
        });
        root.querySelectorAll('[data-open]').forEach(function (b) {
            b.onclick = function () { window.__APEX.launch(b.getAttribute('data-open')); };
        });
        view();
        showNativeWindow();
    }

    function typeCards() {
        return '<div class="apex-types" role="radiogroup" aria-label="نوعیتِ کسب‌وکار">' + MODS.map(function (m) {
            return '<button type="button" role="radio" class="apex-type' + (state.type === m.id ? ' sel' : '') + '" data-type="' + esc(m.id) + '" aria-checked="' + (state.type === m.id) + '">' +
                (ICONS[m.icon] || '') + '<span><b>' + esc(m.title) + '</b><small>' + esc(m.subtitle) + '</small></span></button>';
        }).join('') + '</div>';
    }
    function bindTypes(onChange) {
        root.querySelectorAll('.apex-type').forEach(function (b) {
            b.onclick = function () {
                state.type = b.getAttribute('data-type');
                root.querySelectorAll('.apex-type').forEach(function (x) { var on = x === b; x.classList.toggle('sel', on); x.setAttribute('aria-checked', on); });
                onChange && onChange();
            };
        });
    }
    function field(id, label, type, ph, req, extra) {
        return '<label class="apex-f"><span>' + esc(label) + (req ? ' <i>*</i>' : '') + '</span>' +
            '<input id="' + id + '" type="' + (type || 'text') + '" placeholder="' + esc(ph || '') + '"' + (extra || '') + '><em class="apex-err" data-for="' + id + '"></em></label>';
    }
    function val(id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
    function err(id, msg) { var e = root.querySelector('.apex-err[data-for="' + id + '"]'); if (e) e.textContent = msg || ''; var i = document.getElementById(id); if (i) i.classList.toggle('bad', !!msg); }
    function note(msg, kind) { var n = document.getElementById('apex-note'); if (n) { n.textContent = msg || ''; n.className = 'apex-note2' + (kind ? ' ' + kind : ''); } }
    function busy(on, label) {
        var b = document.getElementById('apex-submit'); if (!b) return;
        b.disabled = !!on; if (label) b.textContent = label;
    }

    function view() {
        root.querySelectorAll('.apex-tabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === state.tab); });
        var v = document.getElementById('apex-view');
        if (state.tab === 'register') {
            var m = mod(state.type);
            v.innerHTML =
                (state.auth.guest ? '<div class="apex-info">اطلاعاتِ دورهٔ مهمانیِ شما روی این دستگاه محفوظ است و پس از ساختِ حساب در همان کسب‌وکار می‌ماند.</div>' : '') +
                (state.auth.add ? '<div class="apex-info">با همان ایمیل و رمزِ فعلی‌تان؛ برای کسب‌وکارِ تازه یک کدِ فعال‌سازی لازم است.</div>' : '') +
                '<div class="apex-sec">نوعیتِ کسب‌وکار <i>*</i></div>' + typeCards() + '<em class="apex-err" data-for="apex-type"></em>' +
                '<div class="apex-grid">' +
                field('r-name', 'نام و تخلص', 'text', '', true) +
                field('r-biz', m ? m.bizLabel : 'نامِ کسب‌وکار', 'text', '', true) +
                field('r-phone', 'شماره تماس', 'tel', '07xxxxxxxx', false) +
                field('r-addr', 'آدرس', 'text', 'شهر، ولایت', false) +
                '</div>' +
                field('r-email', 'ایمیل', 'email', 'example@gmail.com', true, ' dir="ltr" autocomplete="email"') +
                '<div class="apex-grid">' +
                field('r-pw', 'رمز عبور', 'password', 'حداقل ۶ حرف', true, ' autocomplete="new-password"') +
                field('r-pw2', 'تکرارِ رمز', 'password', '', true, ' autocomplete="new-password"') +
                '</div>' +
                '<div class="apex-f"><span>لوگو (اختیاری)</span><label class="apex-file"><input id="r-logo" type="file" accept="image/*" hidden>' +
                '<b>انتخابِ تصویر</b><em id="r-logo-name">انتخاب نشده</em></label></div>' +
                field('r-code', 'کدِ فعال‌سازی', 'text', 'APEX-XXXX-XXXX-XXXX', true, ' dir="ltr" style="text-transform:uppercase;letter-spacing:1px;font-family:monospace"') +
                '<div id="apex-note" class="apex-note2"></div>' +
                '<button type="button" id="apex-submit" class="apex-btn pri wide">ساختِ حساب و فعال‌سازی</button>' +
                '<div class="apex-or"><span>یا</span></div>' +
                '<button type="button" id="apex-guest" class="apex-btn sec wide">امتحان به‌عنوانِ مهمان (۷ روز، بدونِ حساب)</button>';
            bindTypes(function () { var mm = mod(state.type); var l = root.querySelector('label.apex-f input#r-biz'); if (l && mm) l.closest('label').querySelector('span').innerHTML = esc(mm.bizLabel) + ' <i>*</i>'; err('apex-type', ''); });
            if (state.auth.email) document.getElementById('r-email').value = state.auth.email;
            // (APEX 2.1.3) برگشت از ساختِ ناموفق: همان اطلاعات (بی‌رمز) و پیامِ خطا
            if (state.auth.f) {
                var pf = state.auth.f, setv = function (id, v) { var e = document.getElementById(id); if (e && v) e.value = v; };
                setv('r-name', pf.fullName); setv('r-biz', pf.bizName); setv('r-phone', pf.phone);
                setv('r-addr', pf.address); setv('r-email', pf.email); setv('r-code', pf.code);
            }
            if (state.auth.error) note(state.auth.error, 'bad');
            document.getElementById('r-logo').onchange = function (e) {
                var f = e.target.files && e.target.files[0]; state.logo = null;
                document.getElementById('r-logo-name').textContent = f ? f.name : 'انتخاب نشده';
                if (!f) return;
                var rd = new FileReader(); rd.onload = function () { state.logo = rd.result; }; rd.readAsDataURL(f);
            };
            document.getElementById('apex-submit').onclick = register;
            document.getElementById('apex-guest').onclick = guest;
        } else {
            v.innerHTML =
                field('l-email', 'ایمیل یا نام کاربری', 'text', 'example@gmail.com', true, ' dir="ltr" autocomplete="username" autocapitalize="off" spellcheck="false"') +
                field('l-pw', 'رمز عبور', 'password', '', true, ' autocomplete="current-password"') +
                '<div id="apex-note" class="apex-note2"></div>' +
                '<button type="button" id="apex-submit" class="apex-btn pri wide">ورود</button>' +
                '<button type="button" id="apex-forgot" class="apex-link">رمز را فراموش کرده‌اید؟</button>' +
                '<div id="apex-choose"></div>';
            if (state.auth.email) document.getElementById('l-email').value = state.auth.email;
            if (state.auth.error) note(state.auth.error, 'bad');
            document.getElementById('apex-submit').onclick = login;
            document.getElementById('l-pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') login(); });
            document.getElementById('apex-forgot').onclick = forgot;
        }
    }

    function go(type, h) {
        window.__APEX.handoff = h || null;
        window.__APEX.launch(type);
    }

    // ─────────── ساختِ حساب ───────────
    function register() {
        var ok = true;
        ['r-name', 'r-biz', 'r-email', 'r-pw', 'r-pw2', 'r-code', 'apex-type'].forEach(function (id) { err(id, ''); });
        note('');
        if (!state.type) { err('apex-type', 'نوعیتِ کسب‌وکار را انتخاب کنید.'); ok = false; }
        if (!val('r-name')) { err('r-name', 'نام و تخلص اجباری است.'); ok = false; }
        if (!val('r-biz')) { err('r-biz', (mod(state.type) ? mod(state.type).bizLabel : 'نامِ کسب‌وکار') + ' اجباری است.'); ok = false; }
        var email = val('r-email').toLowerCase();
        if (!email) { err('r-email', 'ایمیل اجباری است.'); ok = false; }
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err('r-email', 'فرمتِ ایمیل نادرست است.'); ok = false; }
        var pw = document.getElementById('r-pw').value || '', pw2 = document.getElementById('r-pw2').value || '';
        if (pw.trim().length < 6) { err('r-pw', 'رمز باید حداقل ۶ حرف باشد.'); ok = false; }
        if (pw !== pw2) { err('r-pw2', 'تکرارِ رمز با رمز یکی نیست.'); ok = false; }
        var code = val('r-code').toUpperCase();
        if (!code) { err('r-code', 'کدِ فعال‌سازی اجباری است.'); ok = false; }
        if (!ok) return;
        var type = state.type, prj = projectFor(type);
        var handoff = { mode: 'register', f: { fullName: val('r-name'), bizName: val('r-biz'), phone: val('r-phone'), address: val('r-addr'),
            email: email, password: pw.trim(), code: code, logo: state.logo } };
        busy(true, 'در حال بررسیِ کدِ فعال‌سازی…');
        // بررسیِ کد در نقطهٔ مشترک (برای همین نوعیت). اگر سرور در دسترس نبود، ماژول دوباره بررسی می‌کند.
        var check = prj.legacy ? Promise.resolve(null) :
            post(prj.url + '/rest/v1/rpc/apex_check_license', prj.key, { p_code: code, p_type: type }).catch(function () { return null; });
        check.then(function (r) {
            if (r && r.ok && r.json && r.json.valid === false) {
                busy(false, 'ساختِ حساب و فعال‌سازی');
                var j = r.json;
                if (j.error === 'wrong_type') err('r-code', 'این کد مخصوصِ «' + ((mod(j.business_type) || {}).title || j.business_type) + '» است.');
                else err('r-code', LIC_ERR[j.error] || 'کدِ فعال‌سازی معتبر نیست.');
                return;
            }
            busy(true, 'در حال ساختِ حساب…');
            go(type, handoff);
        });
    }

    // ─────────── ورود ───────────
    function login() {
        err('l-email', ''); err('l-pw', ''); note('');
        var email = val('l-email').toLowerCase(), pw = document.getElementById('l-pw').value || '';
        if (!email) { err('l-email', 'ایمیل یا نام کاربری را بنویسید.'); return; }
        // نامِ کاربریِ کارمند (بی‌@) → ایمیلِ داخلیِ همان کارمند
        if (email.indexOf('@') === -1) email = email + '@apex-staff.example.com';
        if (!pw) { err('l-pw', 'رمز را بنویسید.'); return; }
        var h = { mode: 'login', email: email, password: pw };
        var local = function () {
            // بی‌اینترنت: ورودِ آفلاینِ ماژولی که روی این دستگاه است
            var t = state.auth.module || window.__APEX.rawGet('__apex:active_module') || state.existing[0] || (MODS[0] && MODS[0].id);
            go(t, h);
        };
        busy(true, 'در حال ورود…');
        var uni = { url: CFG.supabaseUrl, key: CFG.supabaseAnonKey };
        signIn(uni, email, pw).then(function (r) {
            if (r.ok && r.json && r.json.access_token) return afterSignIn(r.json.access_token, email, h);
            var desc = String((r.json && (r.json.error_description || r.json.msg || r.json.error_code)) || '');
            // پیش از انتقالِ پمپ: حسابی که فقط در پروژهٔ قدیمیِ پمپ است
            var L = CFG.legacyProjects && CFG.legacyProjects.pump;
            if (CFG.pumpOnUnified !== true && L) {
                return signIn({ url: L.url, key: L.anonKey }, email, pw).then(function (r2) {
                    if (r2.ok) return go('pump', h);
                    fail(desc);
                }, local);
            }
            fail(desc);
        }, local);
    }
    function fail(desc) {
        busy(false, 'ورود');
        note(/confirm/i.test(desc) ? 'ایمیلِ شما هنوز تأیید نشده است. صندوقِ ایمیل را ببینید.' : 'ایمیل یا رمز نادرست است.', 'bad');
    }
    function afterSignIn(token, email, h) {
        return post(CFG.supabaseUrl + '/rest/v1/rpc/apex_my_workspaces', CFG.supabaseAnonKey, {}, token).then(function (r) {
            var list = (r.ok && Array.isArray(r.json)) ? r.json : null;
            if (list) window.__APEX.rawSet('__apex:acct_ws', JSON.stringify({ at: Date.now(), list: list }));
            var types = [];
            (list || []).forEach(function (w) { if (mod(w.business_type) && types.indexOf(w.business_type) === -1) types.push(w.business_type); });
            if (!list) types = state.existing.length ? state.existing.slice() : [];
            if (types.length === 1) return go(types[0], h);
            choose(types.length ? types : MODS.map(function (m) { return m.id; }), h, !types.length);
        }, function () { go(state.existing[0] || MODS[0].id, h); });
    }
    function choose(types, h, none) {
        busy(false, 'ورود');
        var last = window.__APEX.rawGet('__apex:active_module');
        var box = document.getElementById('apex-choose');
        box.innerHTML = '<div class="apex-sec">' + (none ? 'این حساب هنوز کسب‌وکاری ندارد؛ کدام را باز کنیم؟' : 'کدام کسب‌وکار را باز کنیم؟') + '</div>' +
            '<div class="apex-types">' + types.map(function (t) {
                var m = mod(t); return '<button type="button" class="apex-type' + (t === last ? ' sel' : '') + '" data-go="' + esc(t) + '">' + (ICONS[m.icon] || '') +
                    '<span><b>' + esc(m.title) + '</b><small>' + esc(m.subtitle) + '</small></span></button>';
            }).join('') + '</div>';
        box.querySelectorAll('[data-go]').forEach(function (b) {
            b.onclick = function () { var t = b.getAttribute('data-go'); if (none) window.__APEX.rawSet('__apex:add_business', t); go(t, h); };
        });
        try { box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
    }

    function forgot() {
        var email = val('l-email').toLowerCase();
        var t = state.auth.module || window.__APEX.rawGet('__apex:active_module') || state.existing[0] || MODS[0].id;
        go(t, { mode: 'forgot', email: email });
    }
    function guest() {
        if (!state.type) { err('apex-type', 'برای امتحان، نوعیتِ کسب‌وکار را انتخاب کنید.'); try { root.querySelector('.apex-types').scrollIntoView({ block: 'center' }); } catch (e) {} return; }
        go(state.type, { mode: 'guest' });
    }

    window.APEX_SHELL = { render: render };
})();
