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
    // ═══ (APEX 2.1.23) برنامه‌های تازه (مثلِ «اپیکس ایجوکیشن») روی نسخه‌های نصب‌شدهٔ قبلی ═══
    //  لانچرِ نصب‌شده فقط برنامه‌هایی را می‌شناسد که هنگامِ نصب بوده‌اند. این‌جا (که با بروزرسانیِ مستقیم
    //  تازه می‌شود) برنامهٔ تازه با همان روشِ لانچر باز می‌شود: بستهٔ امضاشده‌اش (اگر نصب نیست) گرفته و بعد اجرا.
    var APX_EXTRA_MODS = [
        { id: 'education', title: 'اپیکس ایجوکیشن', short: 'مکتب و آموزشگاه',
          subtitle: 'مکتب و مرکزِ آموزشی: متعلمین، حاضری، فیس، امتحانات و واتساپِ والدین',
          bizLabel: 'نامِ مکتب یا مرکزِ آموزشی', icon: 'education', storagePrefix: 'apexedu:', idbName: 'apexedu_store' },
        { id: 'hospital', title: 'اپیکس هاسپیتل', short: 'شفاخانه و کلینیک',
          subtitle: 'شفاخانه و کلینیک: مریضان، نوبت و معاینه، لابراتوار، دواخانه، بستر و بل',
          bizLabel: 'نامِ شفاخانه یا کلینیک', icon: 'hospital', storagePrefix: 'apexhos:', idbName: 'apexhos_store' }
    ];
    // (2.1.33) فهرستِ برنامه‌هایی که خودِ لانچرِ نصب‌شده می‌شناسد — پیش از افزودنِ برنامه‌های تازه به همان فهرست
    //  (پیش‌تر پس از افزودن، «لانچر آن را می‌شناسد» همیشه درست برمی‌گشت و بازکردنِ دوبارهٔ برنامه روی اپیکس ایجوکیشن
    //  در نسخهٔ نصبی به صفحهٔ اپیکس می‌رسید).
    var APX_LAUNCHER_IDS = Array.isArray(window.__APX_LAUNCHER_IDS) ? window.__APX_LAUNCHER_IDS : ((window.APEX_CONFIG && window.APEX_CONFIG.modules) || []).map(function (m) { return m && m.id; });
    try { if (!Array.isArray(window.__APX_LAUNCHER_IDS)) window.__APX_LAUNCHER_IDS = APX_LAUNCHER_IDS; } catch (e) {}
    (function () {
        var list = (window.APEX_CONFIG && window.APEX_CONFIG.modules) || null;
        if (!list) return;
        APX_EXTRA_MODS.forEach(function (m) { if (!list.some(function (x) { return x.id === m.id; })) list.push(m); });
    })();
    var APX_K_WANT = '__apex:want_module';
    function apxRaw(k, v) {
        var A0 = window.__APEX || {};
        try { if (v === undefined) return A0.rawGet ? A0.rawGet(k) : localStorage.getItem(k); if (v === null) { if (A0.rawDel) A0.rawDel(k); else localStorage.removeItem(k); return; } if (A0.rawSet) A0.rawSet(k, v); else localStorage.setItem(k, v); } catch (e) { return null; }
    }
    function apxModDef(id) { var l = (window.APEX_CONFIG && window.APEX_CONFIG.modules) || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
    function apxLauncherKnows(id) { var A0 = window.__APEX || {}; try { return APX_LAUNCHER_IDS.indexOf(id) !== -1 && !!(A0.moduleById && A0.moduleById(id)); } catch (e) { return false; } }
    function apxHasSession(id) {
        var m = apxModDef(id); if (!m) return false;
        try { if (apxRaw((m.storagePrefix || '') + 'apx_guest') === '1') return true; var o = JSON.parse(apxRaw((m.storagePrefix || '') + 'jouya_sync_session') || 'null'); return !!(o && (o.refresh_token || o.access_token)); } catch (e) { return false; }
    }
    var APX_MIME = { js: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
    function apxBlob(text, p, absBase) {
        var ext = (p.split('.').pop() || '').toLowerCase();
        if (ext === 'css' && absBase) text = String(text).replace(/url\(\s*(['"]?)(?!data:|https?:|blob:|#|\/)([^'")]+)\1\s*\)/g, function (_, q, u) { return 'url(' + q + new URL(u, absBase).href + q + ')'; });
        return URL.createObjectURL(new Blob([text], { type: (APX_MIME[ext] || 'text/plain') + ';charset=utf-8' }));
    }
    function apxLaunchAny(id, handoff) {
        var A0 = window.__APEX || {};
        apxRaw(APX_K_WANT, id);
        if (handoff !== undefined) A0.handoff = handoff || null;
        var extra = APX_EXTRA_MODS.some(function (m) { return m.id === id; });
        if (apxLauncherKnows(id) && !(extra && A0.isNative && A0.isNative())) { A0.launch(id); return Promise.resolve(true); }
        var OTA = A0.OTA, root = new URL('./', (window.__APEX_ROOT || (location.origin + location.pathname))).href;
        var folder = 'modules/' + id + '/', absBase = new URL(folder, root).href, coreBase = new URL('apex/', root).href;
        var native = !!(A0.isNative && A0.isNative());
        var getB = function () { return OTA ? OTA.active(id) : Promise.resolve(null); };
        return Promise.all([OTA ? OTA.active('core') : null, getB()]).then(function (r) {
            var cb = r[0], b = r[1];
            if (!b && native && OTA) return OTA.check([id], { force: true }).then(getB).then(function (b2) { return [cb, b2]; });
            return [cb, b];
        }).then(function (r) {
            var cb = r[0], b = r[1];
            var curls = {};
            if (cb && cb.files) Object.keys(cb.files).forEach(function (p) { if (p.indexOf('apex/') === 0 && /\.(js|css)$/i.test(p)) curls[p.slice(5)] = apxBlob(cb.files[p], p, coreBase); });
            var cu = function (f) { return curls[f] || (coreBase + f); };
            var html = (b && b.files && b.files['index.html'] != null) ? Promise.resolve(b.files['index.html'])
                : fetch(absBase + 'index.html', { cache: 'no-cache' }).then(function (x) { if (!x.ok) throw new Error('index.html ' + x.status); return x.text(); });
            return html.then(function (h) {
                if (b) h = h.replace(/(\s(?:src|href)\s*=\s*)(["'])([^"'#?]+)((?:\?[^"']*)?)\2/g, function (all, pre, q, p) {
                    if (b.files[p] == null || /\.html$/i.test(p)) return all; return pre + q + apxBlob(b.files[p], p, absBase) + q; });
                var C0 = window.APEX_CONFIG || {};
                var head = '<base href="' + absBase + '"><script src="' + cu('config.js') + '"><\/script>' +
                    '<script>window.APEX_CONFIG&&(window.APEX_CONFIG.FLAVOR=' + JSON.stringify(C0.FLAVOR) + ',window.APEX_CONFIG.BUILD_CODE=' + (C0.BUILD_CODE || 0) +
                    ',window.APEX_CONFIG.SHELL_VERSION=' + JSON.stringify(C0.SHELL_VERSION) + ',window.APEX_CONFIG.OTA_PUBLIC_KEY_JWK=' + JSON.stringify(C0.OTA_PUBLIC_KEY_JWK || null) + ');' +
                    '(function(){var C=window.APEX_CONFIG||{},U=' + JSON.stringify(curls) + ',B=' + JSON.stringify(coreBase) + ';' +
                    '(C.coreScripts||["bridge.js"]).forEach(function(f){document.write(\'<script src="\'+(U[f]||B+f)+\'"><\\/script>\')})})();<\/script>';
                h = /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, function (x) { return x + head; }) : head + h;
                window.__APEX_ROOT = root;
                A0.current = { module: id, bundle: b ? { version: b.version, version_code: b.version_code } : null, core: cb ? { version: cb.version, version_code: cb.version_code } : null, intent: '' };
                apxRaw('__apex:active_module', id);
                document.open(); document.write(h); document.close();
                return true;
            });
        }).catch(function (e) {
            apxRaw(APX_K_WANT, null);
            try { alert('باز کردنِ برنامه ممکن نشد. لطفاً اینترنت را بررسی و دوباره امتحان کنید.'); } catch (_) {}
            return false;
        });
    }
    window.APEX_LAUNCH_ANY = apxLaunchAny; window.APEX_HAS_SESSION = apxHasSession;
    var ICONS = {
        hospital: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14"/><path d="M12 8v6"/><path d="M9 11h6"/><path d="M10 21v-3h4v3"/></svg>',
        education: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5-10-5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/><path d="M22 9v6"/></svg>',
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
        // (2.1.31) بازکردنِ برنامه از صفحهٔ تمیز (درخواستِ «برنامه‌های من» یا بازگشت به آخرین برنامه)
        try {
            var LQ = ctx && ctx.opts && ctx.opts.auth && ctx.opts.auth.launch;
            if (LQ && apxModDef(LQ)) { apxLaunchAny(LQ); return; }
        } catch (e) {}
        // (2.1.23) آخرین برنامه‌ای که کاربر باز کرده بود و لانچرِ نصب‌شده آن را نمی‌شناسد → مستقیم همان
        try {
            var W = apxRaw(APX_K_WANT);
            if (!(ctx && ctx.opts && ctx.opts.auth) && W && apxModDef(W) && !apxLauncherKnows(W) && apxHasSession(W)) { apxLaunchAny(W); return; }
        } catch (e) {}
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
            b.onclick = function () { apxLaunchAny(b.getAttribute('data-open')); };
        });
        view();
        showNativeWindow();
    }

    // (APEX 2.1.18) در «ساختِ حساب» چند ماژول هم‌زمان قابلِ انتخاب است (هر ماژول اطلاعاتِ جدای خودش را دارد)
    // (2.1.26) در «ساختِ حساب» فقط یک برنامه انتخاب می‌شود؛ برنامه‌های دیگر بعداً از پروفایل («افزودنِ اپلیکیشن») اضافه می‌شوند.
    function multi() { return false; }
    function selTypes() { if (!Array.isArray(state.types)) state.types = state.type ? [state.type] : []; return state.types; }
    function isSel(id) { return multi() ? selTypes().indexOf(id) !== -1 : state.type === id; }
    function typeCards() {
        var mt = multi();
        return '<div class="apex-types" role="' + (mt ? 'group' : 'radiogroup') + '" aria-label="نوعیتِ کسب‌وکار">' + MODS.map(function (m) {
            return '<button type="button" role="' + (mt ? 'checkbox' : 'radio') + '" class="apex-type' + (isSel(m.id) ? ' sel' : '') + '" data-type="' + esc(m.id) + '" aria-checked="' + isSel(m.id) + '">' +
                (ICONS[m.icon] || '') + '<span><b>' + esc(m.title) + '</b><small>' + esc(m.subtitle) + '</small></span></button>';
        }).join('') + '</div>' + (mt ? '<div class="apex-thint">می‌توانید یک یا چند برنامه را انتخاب کنید؛ هر برنامه اطلاعاتِ جدای خودش را دارد.</div>' : '');
    }
    function paintTypes() {
        root.querySelectorAll('.apex-type[data-type]').forEach(function (x) { var on = isSel(x.getAttribute('data-type')); x.classList.toggle('sel', on); x.setAttribute('aria-checked', on); });
    }
    function bindTypes(onChange) {
        root.querySelectorAll('.apex-type[data-type]').forEach(function (b) {
            b.onclick = function () {
                var id = b.getAttribute('data-type');
                if (multi()) {
                    var t = selTypes(), i = t.indexOf(id);
                    if (i === -1) t.push(id); else t.splice(i, 1);
                    state.type = t[0] || null;
                    hideExtraCodes();
                } else { state.type = id; state.types = [id]; }
                paintTypes();
                onChange && onChange();
            };
        });
    }
    // کدهای جدا برای ماژول‌هایی که کدِ اصلی پوشش نمی‌دهد
    function hideExtraCodes() { var x = document.getElementById('apex-xcodes'); if (x) { x.hidden = true; x.innerHTML = ''; } state.xcodeFor = null; }
    function showExtraCodes(types) {
        var x = document.getElementById('apex-xcodes'); if (!x) return;
        var old = {}; x.querySelectorAll('input[data-xt]').forEach(function (i) { old[i.getAttribute('data-xt')] = i.value; });
        state.xcodeFor = types.slice();
        x.innerHTML = '<div class="apex-sec">کدِ فعال‌سازیِ برنامه‌های دیگر</div><p class="apex-bundle-p">کدِ بالا این برنامه‌ها را پوشش نمی‌دهد؛ برای هر کدام کدِ فعال‌سازیِ جدا بنویسید (یا کدِ چندبرنامهه بگیرید).</p>' +
            types.map(function (t) {
                var m = mod(t);
                return '<label class="apex-f"><span>کدِ فعال‌سازیِ «' + esc(m ? m.title : t) + '» <i>*</i></span><input type="text" data-xt="' + esc(t) + '" id="r-code-' + esc(t) + '" dir="ltr" placeholder="APEX-XXXX-XXXX-XXXX" style="text-transform:uppercase;letter-spacing:1px;font-family:monospace" value="' + esc(old[t] || '') + '"><em class="apex-err" data-for="r-code-' + esc(t) + '"></em></label>';
            }).join('');
        x.hidden = false;
        try { x.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
    }
    // (APEX 2.1.5) مثلِ صفحه‌های قبلیِ ماژول‌ها: چشمِ نمایشِ رمز و راهنمای زیرِ فیلد
    var EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
    var EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.5 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
    function field(id, label, type, ph, req, extra, hint) {
        var pw = (type === 'password');
        return '<label class="apex-f"><span>' + esc(label) + (req ? ' <i>*</i>' : '') + '</span>' +
            (pw ? '<span class="apex-pw">' : '') +
            '<input id="' + id + '" type="' + (type || 'text') + '" placeholder="' + esc(ph || '') + '"' + (extra || '') + '>' +
            (pw ? '<button type="button" class="apex-eye" data-eye="' + id + '" aria-label="نمایش یا پنهان کردنِ رمز">' + EYE + '</button></span>' : '') +
            (hint ? '<small class="apex-hint">' + esc(hint) + '</small>' : '') +
            '<em class="apex-err" data-for="' + id + '"></em></label>';
    }
    function bindEyes() {
        root.querySelectorAll('[data-eye]').forEach(function (b) {
            b.onclick = function (e) {
                e.preventDefault();
                var i = document.getElementById(b.getAttribute('data-eye')); if (!i) return;
                var show = i.type === 'password';
                i.type = show ? 'text' : 'password';
                b.innerHTML = show ? EYE_OFF : EYE;
            };
        });
    }
    // Enter: فیلدِ بعدی، و در آخرین فیلد همان دکمهٔ اصلی
    function bindEnter(ids, submit) {
        ids.forEach(function (id, k) {
            var el = document.getElementById(id); if (!el) return;
            el.addEventListener('keydown', function (e) {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                var nx = ids[k + 1] && document.getElementById(ids[k + 1]);
                if (nx) nx.focus(); else submit();
            });
        });
    }
    function anotherDevice() {
        var old = document.getElementById('apex-dev-info'); if (old) old.remove();
        var d = document.createElement('div');
        d.id = 'apex-dev-info'; d.className = 'apex-modal';
        d.innerHTML = '<div class="apex-modal-card" role="dialog" aria-modal="true"><h3>ورود از دستگاهِ جدید</h3>' +
            '<p>برای ورود از کامپیوتر یا گوشیِ دیگر مرحلهٔ اضافه لازم نیست؛ در همین فرمِ ورود <b>همان ایمیل و رمزی</b> را بنویسید که هنگامِ ساختِ حساب انتخاب کرده بودید.</p>' +
            '<div class="apex-ok">برنامه اطلاعاتِ شما را خودکار از سرور بازیابی می‌کند.</div>' +
            '<button type="button" class="apex-btn pri wide" id="apex-dev-ok">متوجه شدم</button></div>';
        (root || document.body).appendChild(d);
        var close = function () { d.remove(); };
        d.onclick = function (e) { if (e.target === d) close(); };
        document.getElementById('apex-dev-ok').onclick = close;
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
                field('r-email', 'ایمیل', 'email', 'example@gmail.com', true, ' dir="ltr" autocomplete="email"', 'از این ایمیل برای ورود و نگه‌داریِ خودکارِ اطلاعاتِ شما در سرور استفاده می‌شود.') +
                '<div class="apex-grid">' +
                field('r-pw', 'رمز عبور', 'password', 'حداقل ۶ حرف', true, ' autocomplete="new-password"') +
                field('r-pw2', 'تکرارِ رمز', 'password', '', true, ' autocomplete="new-password"') +
                '</div>' +
                '<div class="apex-f"><span>لوگو (اختیاری)</span><label class="apex-file"><input id="r-logo" type="file" accept="image/*" hidden>' +
                '<b>انتخابِ تصویر</b><em id="r-logo-name">انتخاب نشده</em><i class="apex-logo-pv" id="r-logo-pv" aria-hidden="true"></i></label></div>' +
                field('r-code', 'کدِ فعال‌سازی', 'text', 'APEX-XXXX-XXXX-XXXX', true, ' dir="ltr" style="text-transform:uppercase;letter-spacing:1px;font-family:monospace"', 'کدِ فعال‌سازی را از فروشنده دریافت کنید و اینجا بنویسید.') +
                '<div id="apex-bundle" class="apex-bundle" hidden></div>' +
                '<div id="apex-xcodes" class="apex-bundle" hidden></div>' +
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
                var pv = document.getElementById('r-logo-pv'); if (pv) { pv.style.backgroundImage = ''; pv.classList.remove('on'); }
                if (!f) return;
                var rd = new FileReader(); rd.onload = function () {
                    state.logo = rd.result;
                    if (pv) { pv.style.backgroundImage = 'url("' + String(rd.result).replace(/"/g, '%22') + '")'; pv.classList.add('on'); }
                }; rd.readAsDataURL(f);
            };
            bindEyes();
            bindEnter(['r-name', 'r-biz', 'r-phone', 'r-addr', 'r-email', 'r-pw', 'r-pw2', 'r-code'], register);
            document.getElementById('apex-submit').onclick = register;
            document.getElementById('apex-guest').onclick = guest;
            document.getElementById('r-code').addEventListener('input', function () { if (state.bundleMods) { hideBundle(); note(''); } });
        } else {
            v.innerHTML =
                field('l-email', 'ایمیل یا نام کاربری', 'text', 'example@gmail.com', true, ' dir="ltr" autocomplete="username" autocapitalize="off" spellcheck="false"') +
                field('l-pw', 'رمز عبور', 'password', '', true, ' autocomplete="current-password"') +
                '<div id="apex-note" class="apex-note2"></div>' +
                '<button type="button" id="apex-submit" class="apex-btn pri wide">ورود</button>' +
                '<button type="button" id="apex-forgot" class="apex-link">رمز را فراموش کرده‌اید؟</button>' +
                '<button type="button" id="apex-another" class="apex-link apex-link-mut">از کامپیوتر یا گوشیِ دیگری وارد می‌شوید؟</button>' +
                '<div id="apex-choose"></div>';
            if (state.auth.email) document.getElementById('l-email').value = state.auth.email;
            if (state.auth.error) note(state.auth.error, 'bad');
            document.getElementById('apex-submit').onclick = login;
            bindEyes();
            bindEnter(['l-email', 'l-pw'], login);
            document.getElementById('apex-forgot').onclick = forgot;
            document.getElementById('apex-another').onclick = anotherDevice;
        }
    }

    // ─────────── (APEX 2.1.16) کدِ فعال‌سازیِ چندماژوله ───────────
    function hideBundle() { var b = document.getElementById('apex-bundle'); if (b) { b.hidden = true; b.innerHTML = ''; } state.bundleMods = null; }
    function bundleChosen() {
        var b = document.getElementById('apex-bundle');
        if (!b || b.hidden || !state.bundleMods) return null;
        return [].slice.call(b.querySelectorAll('input[type=checkbox]:checked:not(:disabled)')).map(function (x) { return x.value; });
    }
    function showBundle(code, mods) {
        var b = document.getElementById('apex-bundle'); if (!b) return;
        state.bundleCode = code;
        state.bundleMods = mods.filter(function (x) { return x.usable; }).map(function (x) { return x.business_type; });
        b.innerHTML = '<div class="apex-sec">برنامه‌های این کدِ فعال‌سازی</div>' +
            '<p class="apex-bundle-p">این کد برای چند برنامه است. برنامه‌هایی را که می‌خواهید با همین حساب فعال شوند انتخاب کنید؛ هر برنامه اطلاعاتِ جدای خودش را دارد.</p>' +
            mods.map(function (x) {
                var m = mod(x.business_type), dis = !x.usable;
                return '<label class="apex-bmod' + (dis ? ' dis' : '') + '"><input type="checkbox" value="' + esc(x.business_type) + '"' + (dis ? ' disabled' : ' checked') + '>' +
                    '<span><b>' + esc(m ? m.title : x.business_type) + '</b>' + (dis ? '<small>' + esc(LIC_ERR[x.error] || 'قابلِ استفاده نیست') + '</small>' : (m && m.subtitle ? '<small>' + esc(m.subtitle) + '</small>' : '')) + '</span></label>';
            }).join('') + '<em class="apex-err" data-for="apex-bundle"></em>';
        b.hidden = false;
        b.querySelectorAll('input[type=checkbox]').forEach(function (c) { c.onchange = function () { err('apex-bundle', ''); }; });
        if (!state.bundleMods.length) { err('r-code', 'همهٔ برنامه‌های این کد قبلاً استفاده شده یا غیرفعال است.'); return; }
        note('برنامه‌ها را انتخاب کنید و دوباره «ساختِ حساب و فعال‌سازی» را بزنید.', '');
        try { b.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
    }

    function go(type, h) {
        apxLaunchAny(type, h || null);
    }

    // ─────────── ساختِ حساب ───────────
    function register() {
        var ok = true;
        ['r-name', 'r-biz', 'r-email', 'r-pw', 'r-pw2', 'r-code', 'apex-type'].forEach(function (id) { err(id, ''); });
        note('');
        var bundleSel = bundleChosen();   // (APEX 2.1.16) کدِ چندماژوله: ماژول‌های تیک‌خورده
        // نوعیت اگر انتخاب نشده باشد، از خودِ کدِ فعال‌سازی خوانده می‌شود (پس از بررسیِ کد)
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
        // (APEX 2.1.18) چند ماژول انتخاب شده: کدِ اصلی + در صورتِ نیاز کدِ جدا برای هر ماژولِ دیگر
        if (multi() && selTypes().length > 1) { registerMulti(code); return; }
        // (2.1.26) فقط همان برنامهٔ انتخاب‌شده ساخته می‌شود (کدِ چندبرنامه‌ای هم برای همان برنامه به کار می‌رود)
        if (state.type) { hideBundle(); finishRegister(code, null); return; }
        if (!bundleSel || state.bundleCode !== code) {
            busy(true, 'در حال بررسیِ کدِ فعال‌سازی…');
            post(CFG.supabaseUrl + '/rest/v1/rpc/apex_check_bundle', CFG.supabaseAnonKey, { p_code: code }).then(function (r) {
                var j = r && r.ok ? r.json : null;
                var mods = (j && Array.isArray(j.modules)) ? j.modules.filter(function (x) { return mod(x.business_type); }) : [];
                if (mods.length > 1) { busy(false, 'ساختِ حساب و فعال‌سازی'); err('apex-type', 'نوعیتِ کسب‌وکار را انتخاب کنید.'); return; }
                hideBundle(); state.bundleCode = code; state.bundleMods = null;
                if (!state.type && mods.length === 1) {   // کدِ یک‌ماژوله: نوعیت از خودِ کد
                    state.type = mods[0].business_type;
                    root.querySelectorAll('.apex-type').forEach(function (x) { var on = x.getAttribute('data-type') === state.type; x.classList.toggle('sel', on); x.setAttribute('aria-checked', on); });
                }
                finishRegister(code, null);
            }, function () { hideBundle(); state.bundleCode = code; state.bundleMods = null; finishRegister(code, null); });
            return;
        }
        if (!bundleSel.length) { err('apex-bundle', 'حداقل یک برنامه را انتخاب کنید.'); return; }
        finishRegister(code, bundleSel);
    }
    function registerMulti(code) {
        var want = selTypes().filter(function (t) { return mod(t); });
        busy(true, 'در حال بررسیِ کدهای فعال‌سازی…');
        hideBundle();
        post(CFG.supabaseUrl + '/rest/v1/rpc/apex_check_bundle', CFG.supabaseAnonKey, { p_code: code }).then(function (r) {
            var j = r && r.ok ? r.json : null;
            var mods = (j && Array.isArray(j.modules)) ? j.modules : [];
            var covered = want.filter(function (t) { return mods.some(function (x) { return x.business_type === t && x.usable; }); });
            if (!covered.length) {
                busy(false, 'ساختِ حساب و فعال‌سازی');
                var bad = mods.length ? (LIC_ERR[mods[0].error] || 'این کد برای برنامه‌های انتخاب‌شده نیست.') : 'کدِ فعال‌سازی معتبر نیست.';
                err('r-code', bad); return;
            }
            var rest = want.filter(function (t) { return covered.indexOf(t) === -1; });
            if (rest.length) {
                var same = state.xcodeFor && state.xcodeFor.join(',') === rest.join(',');
                if (!same) { busy(false, 'ساختِ حساب و فعال‌سازی'); showExtraCodes(rest); note('کدِ برنامه‌های دیگر را بنویسید و دوباره «ساختِ حساب و فعال‌سازی» را بزنید.', ''); return; }
                var xs = rest.map(function (t) { var i = document.getElementById('r-code-' + t); return { type: t, code: String(i ? i.value : '').trim().toUpperCase() }; });
                var miss = xs.filter(function (x) { return !x.code; });
                if (miss.length) { busy(false, 'ساختِ حساب و فعال‌سازی'); miss.forEach(function (x) { err('r-code-' + x.type, 'کدِ این برنامه را بنویسید.'); }); return; }
                // هر کدِ جدا برای همان ماژول بررسی می‌شود
                Promise.all(xs.map(function (x) {
                    return post(CFG.supabaseUrl + '/rest/v1/rpc/apex_check_license', CFG.supabaseAnonKey, { p_code: x.code, p_type: x.type }).then(function (rr) { return { x: x, j: rr && rr.ok ? rr.json : null }; }, function () { return { x: x, j: null }; });
                })).then(function (res) {
                    var badOne = false;
                    res.forEach(function (o) {
                        if (o.j && o.j.valid === false) {
                            badOne = true;
                            err('r-code-' + o.x.type, o.j.error === 'wrong_type' ? ('این کد مخصوصِ «' + ((mod(o.j.business_type) || {}).title || o.j.business_type) + '» است.') : (LIC_ERR[o.j.error] || 'کدِ فعال‌سازی معتبر نیست.'));
                        }
                    });
                    if (badOne) { busy(false, 'ساختِ حساب و فعال‌سازی'); return; }
                    finishRegister(code, covered, xs);
                });
                return;
            }
            hideExtraCodes();
            finishRegister(code, covered, []);
        }, function () { busy(false, 'ساختِ حساب و فعال‌سازی'); note('اتصال به سرور برقرار نشد؛ برای ساختِ حساب اینترنت لازم است.', 'bad'); });
    }
    function finishRegister(code, bundleSel, xcodes) {
        var email = val('r-email').toLowerCase(), pw = document.getElementById('r-pw').value || '';
        var type = state.type;
        var extra = [];
        if (bundleSel && bundleSel.length) {
            if (bundleSel.indexOf(type) < 0) type = bundleSel[0];
            extra = bundleSel.filter(function (t) { return t !== type; });
        }
        var extraCodes = {}; (xcodes || []).forEach(function (x) { if (x && x.type && x.code && x.type !== type) { extraCodes[x.type] = x.code; if (extra.indexOf(x.type) === -1) extra.push(x.type); } });
        if (!type) { busy(false, 'ساختِ حساب و فعال‌سازی'); err('apex-type', 'نوعیتِ کسب‌وکار را انتخاب کنید.'); return; }
        // ماژول‌های دیگرِ همین کد پس از ساختِ حساب (در خودِ برنامه) ساخته و فعال می‌شوند
        try {
            if (extra.length) window.__APEX.rawSet('__apex:pending_mods', JSON.stringify({ at: Date.now(), email: email, code: code,
                list: extra.map(function (t) { var o = { type: t, name: val('r-biz') }; if (extraCodes[t]) o.code = extraCodes[t]; return o; }) }));
            else window.__APEX.rawDel('__apex:pending_mods');
        } catch (e) {}
        var prj = projectFor(type);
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
