/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX — پل (bridge.js)
 * ---------------------------------------------------------------------------
 *  پیش از هر اسکریپتِ ماژول اجرا می‌شود و ماژول را «بدونِ تغییرِ حتی یک خط از کدش» به
 *  پلتفرمِ مشترک وصل می‌کند:
 *    ۱) جداسازیِ حافظه: کلیدهای ماژولِ دیگر و پلتفرم از دیدِ ماژول پنهان‌اند (هیچ
 *       «پاک‌سازیِ همه‌چیزِ» یک ماژول به دادهٔ ماژولِ دیگر نمی‌رسد).
 *    ۲) نقطهٔ مشترکِ ابری: یک پروژهٔ Supabase، با فضای کاریِ جدا برای هر نوعِ کسب‌وکار
 *       (bootstrap_workspace و check_license بر اساسِ نوعِ ماژول).
 *    ۳) نقش‌ها و صلاحیت‌ها روی دستگاه (تغییرِ نقش فقط با رمزِ مدیر = رمزِ قفلِ برنامه) +
 *       مدیریتِ اعضای حسابِ ابری.
 *    ۴) بروزرسانی: نسخهٔ نصبیِ تازه از مخزنِ اپیکس، و بروزرسانیِ مستقیم (بدونِ نصب).
 *  هر بخش در try جداگانه است؛ خطای یک بخش ماژول را از کار نمی‌اندازد.
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    if (window.__apexBridge) return;
    window.__apexBridge = true;

    var CFG = window.APEX_CONFIG || {};
    var A = window.__APEX || {};
    var SP = window.Storage && Storage.prototype;
    var LSO = null; try { LSO = window.localStorage; } catch (e) {}
    // دسترسیِ خام (پیش از هر لایهٔ ماژول) — فقط برای کلیدهای «__apex:» خودِ پلتفرم
    var _get = SP && SP.getItem, _set = SP && SP.setItem, _rem = SP && SP.removeItem, _key = SP && SP.key, _clear = SP && SP.clear;
    var _lenDesc = SP && Object.getOwnPropertyDescriptor(SP, 'length');
    function rawLen() { try { return _lenDesc.get.call(LSO); } catch (e) { return 0; } }
    function rget(k) { try { return _get.call(LSO, k); } catch (e) { return null; } }
    function rset(k, v) { try { _set.call(LSO, k, v); } catch (e) {} }
    function rdel(k) { try { _rem.call(LSO, k); } catch (e) {} }
    function rjson(k, d) { try { var v = JSON.parse(rget(k)); return v == null ? d : v; } catch (e) { return d; } }

    var P = '__apex:';
    var MOD = (A.current && A.current.module) || rget(P + 'active_module') || 'store';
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
    (function () {
        var list = (window.APEX_CONFIG && window.APEX_CONFIG.modules) || null;
        if (!list) return;
        APX_EXTRA_MODS.forEach(function (m) { if (!list.some(function (x) { return x.id === m.id; })) list.push(m); });
    })();
    // ═══ (APEX 2.1.28) گزارشِ تشخیصی (فقط رویدادهای فنی؛ هیچ نام، عدد یا متنِ واردشدهٔ کاربر ثبت نمی‌شود) ═══
    //  آغاز/آماده‌شدنِ برنامه، نسخه‌ها، خطاهای برنامه، مرحلهٔ ناموفقِ راه‌اندازی، «ثبتی که به بارگذاریِ دوباره رسید»
    //  و بسته‌شدنِ ناگهانیِ صفحه (بدونِ خروجِ عادی). روی خودِ دستگاه نگه داشته می‌شود (حداکثر ۲۰۰ رویداد) و با
    //  دکمهٔ «ارسالِ گزارش» در پروفایل (یا خودکار پس از رویدادِ مهم) به سرور فرستاده می‌شود.
    var APEX_DIAG = (function () {
        var KEY = P + 'diag', DEV_KEY = P + 'diag_dev', ALIVE = P + 'diag_alive', MAX = 200, t0 = Date.now();
        function dev() { var d = rget(DEV_KEY); if (!d) { d = 'D' + Math.random().toString(36).slice(2, 8).toUpperCase(); rset(DEV_KEY, d); } return d; }
        function all() { var a = rjson(KEY, []); return Array.isArray(a) ? a : []; }
        function log(ev, d) {
            try {
                var a = all(); a.push({ t: Date.now(), m: MOD, ev: String(ev).slice(0, 40), d: d || null });
                if (a.length > MAX) a = a.slice(a.length - MAX);
                rset(KEY, JSON.stringify(a));
            } catch (e) {}
        }
        function vers() {
            var c = window.__APEX && window.__APEX.current;
            return { mod: MOD, shell: CFG.SHELL_VERSION || '', build: CFG.BUILD_CODE || 0, bundle: c && c.bundle ? c.bundle.version : null, core: c && c.core ? c.core.version : null };
        }
        function upload(force) {
            var url = String(CFG.supabaseUrl || '').replace(/\/+$/, ''), key = CFG.supabaseAnonKey;
            var a = all(); if (!url || !key || !a.length) return Promise.resolve(null);
            var sent = +(rget(P + 'diag_sent') || 0), fresh = a.filter(function (x) { return x.t > sent; });
            if (!fresh.length && !force) return Promise.resolve(null);
            var body = { p_device: dev(), p_module: MOD, p_info: { v: vers(), ua: String(navigator.userAgent || '').slice(0, 220), mem: (navigator.deviceMemory || null), w: (window.innerWidth || 0) + 'x' + (window.innerHeight || 0) }, p_events: (force ? a : fresh).slice(-MAX) };
            return fetch(url + '/rest/v1/rpc/apex_diag_submit', { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (j) { if (j && j.ok) rset(P + 'diag_sent', String(a[a.length - 1].t)); return j; })
                .catch(function () { return null; });
        }
        // آغاز: اگر نشستِ قبلی بی‌خروجِ عادی تمام شده بود (مثلاً WebView بسته/خراب شد) ثبت می‌شود
        try {
            var al = rjson(ALIVE, null);
            if (al && al.alive) log('abrupt_end', { prev_mod: al.m, prev_age_s: Math.round((Date.now() - al.t) / 1000), last: al.last || null });
        } catch (e) {}
        var lastAct = null;
        function alive(on) { try { rset(ALIVE, JSON.stringify({ alive: !!on, t: Date.now(), m: MOD, last: lastAct })); } catch (e) {} }
        log('boot', vers()); alive(true);
        try {
            document.addEventListener('click', function (e) {
                var el = e.target && e.target.closest ? e.target.closest('button, a, [onclick], .bottom-nav *') : null;
                if (!el) return;
                lastAct = { k: 'click', id: el.id || '', c: String(el.className || '').slice(0, 40), sec: (document.querySelector('.section.active') || {}).id || '', at: Date.now() };
                alive(true);
            }, true);
            window.addEventListener('pagehide', function () { log('page_close', { last: lastAct, up_s: Math.round((Date.now() - t0) / 1000) }); alive(false); });
            window.addEventListener('error', function (e) { log('error', { msg: String(e && (e.message || (e.error && e.error.message)) || '').slice(0, 200), src: String(e && e.filename || '').split('/').pop().slice(0, 40), ln: e && e.lineno, col: e && e.colno, last: lastAct }); });
            window.addEventListener('unhandledrejection', function (e) { var r = e && e.reason; log('rejection', { msg: String(r && (r.message || r) || '').slice(0, 200), last: lastAct }); });
        } catch (e) {}
        return { log: log, all: all, upload: upload, device: dev, versions: vers, last: function () { return lastAct; } };
    })();
    window.APEX_DIAG = APEX_DIAG;

    // ═══ (APEX 2.1.28) «ثبت» هرگز صفحه را دوباره بار نمی‌کند ═══
    //  فورم‌های برنامه نشانیِ ارسال ندارند و همیشه با برنامه ذخیره می‌شوند. اگر روی دستگاهی دکمهٔ «ثبت» هنوز به
    //  برنامه وصل نشده باشد (خطا در راه‌اندازی)، مرورگر فورم را «ارسال» می‌کرد و صفحه از نو بار می‌شد و هیچ چیز
    //  ذخیره نمی‌شد. این‌جا آن ارسال گرفته می‌شود، دکمه‌ها دوباره وصل می‌شوند و همان «ثبت» یک بار دیگر انجام می‌شود.
    try {
        var _healed = {};
        window.addEventListener('submit', function (e) {
            var f = e.target;
            if (!f || f.tagName !== 'FORM' || e.defaultPrevented || f.getAttribute('action')) return;
            e.preventDefault();
            var fid = f.id || '';
            APEX_DIAG.log('native_submit', { form: fid, had: typeof f.onsubmit, sec: (document.querySelector('.section.active') || {}).id || '' });
            if (!_healed[fid] && typeof f.onsubmit !== 'function' && typeof window.setupEventListeners === 'function') {
                _healed[fid] = 1;
                try { window.setupEventListeners(); } catch (x) { APEX_DIAG.log('heal_fail', { msg: String(x && x.message || x).slice(0, 200) }); }
                if (typeof f.onsubmit === 'function') {
                    APEX_DIAG.log('healed', { form: fid });
                    setTimeout(function () { try { if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); } catch (x) {} }, 0);
                    setTimeout(function () { try { APEX_DIAG.upload(); } catch (x) {} }, 3000);
                    return;
                }
            }
            setTimeout(function () { try { APEX_DIAG.upload(); } catch (x) {} }, 1500);
            try { (window.APEX_BRIDGE && window.APEX_BRIDGE.toast ? window.APEX_BRIDGE.toast : function (m) { alert(m); })('ثبت انجام نشد. لطفاً یک بار برنامه را ببندید و دوباره باز کنید.'); } catch (x) {}
        }, false);
    } catch (e) {}

    var APX_K_WANT = '__apex:want_module';
    function apxRaw(k, v) {
        var A0 = window.__APEX || {};
        try { if (v === undefined) return A0.rawGet ? A0.rawGet(k) : localStorage.getItem(k); if (v === null) { if (A0.rawDel) A0.rawDel(k); else localStorage.removeItem(k); return; } if (A0.rawSet) A0.rawSet(k, v); else localStorage.setItem(k, v); } catch (e) { return null; }
    }
    function apxModDef(id) { var l = (window.APEX_CONFIG && window.APEX_CONFIG.modules) || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
    function apxLauncherKnows(id) { var A0 = window.__APEX || {}; try { var L0 = window.__APX_LAUNCHER_IDS; if (Array.isArray(L0) && L0.indexOf(id) === -1) return false; return !!(A0.moduleById && A0.moduleById(id)); } catch (e) { return false; } }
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
    var ME = null; MODS.forEach(function (m) { if (m.id === MOD) ME = m; });
    if (!ME) ME = { id: MOD, title: MOD, storagePrefix: '' };
    var NATIVE = (function () {
        try { if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return 'android'; } catch (e) {}
        return (window.__TAURI_INTERNALS__ || window.__TAURI__) ? 'windows' : '';
    })();
    function modTitle(id) { for (var i = 0; i < MODS.length; i++) if (MODS[i].id === id) return MODS[i].title; return id; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    // ═════════════════════════ ۱) جداسازیِ حافظه ═════════════════════════
    //  پمپ استیشن با apex-ns.js خودش فقط کلیدهای «apexps:» را می‌بیند. ماژولی که پیشوند
    //  ندارد (استور) تا امروز همهٔ کلیدهای دامنه را می‌دید؛ این‌جا کلیدهای ماژول‌های دیگر و
    //  پلتفرم فقط از «پیمایش» (key/length/clear) پنهان می‌شوند. نامِ کلیدهای خودِ ماژول و
    //  خواندن/نوشتنِ آن‌ها هیچ تغییری نمی‌کند.
    try {
        if (SP && LSO && !ME.storagePrefix) {
            var hidden = [P];
            MODS.forEach(function (m) { if (m.storagePrefix && m.id !== MOD) hidden.push(m.storagePrefix); });
            var isHidden = function (k) { for (var i = 0; i < hidden.length; i++) if (k.indexOf(hidden[i]) === 0) return true; return false; };
            var visible = function (st) {
                var out = [], n = _lenDesc.get.call(st), i, k;
                for (i = 0; i < n; i++) { k = _key.call(st, i); if (k != null && !isHidden(k)) out.push(k); }
                return out;
            };
            SP.key = function (i) {
                if (this !== LSO) return _key.call(this, i);
                var a = visible(this); return (i >= 0 && i < a.length) ? a[i] : null;
            };
            SP.clear = function () {
                if (this !== LSO) return _clear.call(this);
                var self = this; visible(this).forEach(function (k) { try { _rem.call(self, k); } catch (e) {} });
            };
            Object.defineProperty(SP, 'length', {
                configurable: true, enumerable: true,
                get: function () { return this === LSO ? visible(this).length : _lenDesc.get.call(this); }
            });
        }
    } catch (e) { try { console.warn('[apex] storage isolation', e); } catch (_) {} }

    // ═════════════════════════ ۲) پروژهٔ ابری ═════════════════════════
    var UNIFIED = String(CFG.supabaseUrl || '').replace(/\/+$/, '');
    var ON_UNIFIED = !!UNIFIED && (MOD !== 'pump' || CFG.pumpOnUnified === true);
    // (2.1.26) حساب‌ها و کدهای پمپ استیشن به سرورِ واحد منتقل شد. نشستی که هنوز از سرورِ قدیمیِ پمپ است
    //  روی سرورِ واحد کار نمی‌کند (ثبت و همگام‌سازی ناکام می‌شد) → فقط همان نشست برداشته می‌شود تا کاربر یک بار
    //  با همان ایمیل و رمز وارد شود. اطلاعاتِ روی دستگاه، اکانت و کد دست نمی‌خورد.
    try {
        if (ON_UNIFIED && MOD === 'pump') {
            var _lp = (CFG.legacyProjects && CFG.legacyProjects.pump && CFG.legacyProjects.pump.url) || '';
            var _lref = (String(_lp).match(/^https?:\/\/([^.]+)\./) || [])[1];
            var _pp = (MODS.filter(function (m) { return m.id === 'pump'; })[0] || {}).storagePrefix || 'apexps:';
            var _ss = rjson(_pp + 'jouya_sync_session', null);
            if (_lref && _ss && _ss.access_token) {
                var _pl = String(_ss.access_token).split('.')[1] || '';
                _pl = JSON.parse(decodeURIComponent(escape(atob(_pl.replace(/-/g, '+').replace(/_/g, '/')))));
                if (_pl && String(_pl.iss || '').indexOf(_lref) !== -1) {
                    rdel(_pp + 'jouya_sync_session');
                    rset(_pp + 'jouya_session_logged_out', '1');
                    rset(P + 'pump_relogin', String(Date.now()));
                }
            }
        }
    } catch (e) {}
    try {
        if (ON_UNIFIED) {
            var _cfgVal;
            Object.defineProperty(window, 'JOUYA_SYNC_CONFIG', {
                configurable: true, enumerable: true,
                get: function () { return _cfgVal; },
                set: function (v) {
                    if (v && typeof v === 'object') { v.url = UNIFIED; v.anonKey = CFG.supabaseAnonKey; v.apexModule = MOD; }
                    _cfgVal = v;
                }
            });
        }
    } catch (e) {}

    // ─── ابزارِ پیام و پنجره (مستقل از ظاهرِ ماژول) ───
    var CSS = '' +
        '.apx-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147483647;background:#1e293b;color:#fff;' +
        'font:14px/1.7 Vazirmatn,Tahoma,sans-serif;direction:rtl;padding:12px 16px;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.3);max-width:92vw;display:flex;gap:10px;align-items:center}' +
        '.apx-toast button{background:#fff;color:#1e293b;border:0;border-radius:8px;padding:6px 12px;font:inherit;font-weight:700;cursor:pointer}' +
        '.apx-ov{position:fixed;inset:0;z-index:2147483646;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl}' +
        '.apx-dlg{background:#fff;color:#0f172a;border-radius:16px;max-width:560px;width:100%;max-height:92vh;overflow:auto;padding:18px;font:14px/1.8 Vazirmatn,Tahoma,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,.35)}' +
        '.apx-dlg h3{margin:0 0 8px;font-size:17px}.apx-dlg h4{margin:14px 0 6px;font-size:15px}.apx-dlg p{margin:6px 0;color:#334155}' +
        '.apx-dlg .apx-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}' +
        '.apx-btn{border:0;border-radius:10px;padding:9px 14px;font:inherit;font-weight:700;cursor:pointer;background:#e2e8f0;color:#0f172a}' +
        '.apx-btn.pri{background:#2563eb;color:#fff}.apx-btn.dan{background:#dc2626;color:#fff}.apx-btn[disabled]{opacity:.5;cursor:default}' +
        '.apx-roles{display:grid;gap:6px}.apx-roles label{display:flex;gap:8px;align-items:flex-start;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;cursor:pointer}' +
        '.apx-roles label.cur{border-color:#2563eb;background:#eff6ff}.apx-roles small{display:block;color:#64748b;font-size:12px}' +
        '.apx-roles input[type=radio]{width:auto!important;min-width:0!important;height:auto!important;flex:0 0 auto;margin:7px 0 0!important;padding:0!important;box-shadow:none!important}' +
        '.apx-roles label>span{flex:1 1 auto;text-align:right}' +
        '.apx-in{width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:10px;padding:9px 10px;font:inherit;margin-top:6px}' +
        '.apx-err{color:#dc2626;min-height:1.6em;font-size:13px}.apx-muted{color:#64748b;font-size:12.5px}' +
        '.apx-mem{display:flex;gap:6px;align-items:center;justify-content:space-between;border-bottom:1px solid #f1f5f9;padding:6px 0;flex-wrap:wrap}' +
        '#nd-profile-btn{position:relative}.apx-role-chip{position:absolute;bottom:-6px;left:50%;transform:translateX(-50%);white-space:nowrap;' +
        'background:#f59e0b;color:#111;font:700 9.5px/1.5 Vazirmatn,Tahoma,sans-serif;padding:0 6px;border-radius:999px;pointer-events:none}' +
        '.apx-denied{opacity:.45!important}' +
        'html.apx-no-charts #weekly-sales-chart,html.apx-no-charts #financial-chart{display:none!important}' +
        'html.dark-mode .apx-dlg,body.dark-mode .apx-dlg{background:#1e293b;color:#f1f5f9}html.dark-mode .apx-dlg p,body.dark-mode .apx-dlg p{color:#cbd5e1}';
    function injectCss() {
        if (document.getElementById('apx-css')) return;
        var s = document.createElement('style'); s.id = 'apx-css'; s.textContent = CSS;
        (document.head || document.documentElement).appendChild(s);
    }
    function toast(html, btn, ms) {
        injectCss();
        var t = document.createElement('div'); t.className = 'apx-toast'; t.innerHTML = '<span>' + html + '</span>';
        if (btn) { var b = document.createElement('button'); b.textContent = btn.label; b.onclick = function () { t.remove(); btn.fn(); }; t.appendChild(b); }
        (document.body || document.documentElement).appendChild(t);
        setTimeout(function () { try { t.remove(); } catch (e) {} }, ms || 6000);
    }
    function dialog(html) {
        injectCss();
        var ov = document.createElement('div'); ov.className = 'apx-ov';
        ov.innerHTML = '<div class="apx-dlg">' + html + '</div>';
        (document.body || document.documentElement).appendChild(ov);
        return { el: ov, close: function () { try { ov.remove(); } catch (e) {} }, $: function (q) { return ov.querySelector(q); } };
    }

    // ═════════════════════════ ۳) لایهٔ شبکه ═════════════════════════
    var _fetch = window.fetch;
    var LEGACY_REPOS = MODS.map(function (m) { return m.legacyRepo; }).filter(Boolean);
    function jsonResp(obj, status) {
        return new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
    }
    function rpcUrl(fn) { return UNIFIED + '/rest/v1/rpc/' + fn; }
    function postRpc(fn, body, init) {
        return _fetch.call(window, rpcUrl(fn), { method: 'POST', headers: (init && init.headers) || {}, body: JSON.stringify(body || {}) });
    }
    function bodyOf(init) { try { return JSON.parse((init && init.body) || '{}') || {}; } catch (e) { return {}; } }

    // bootstrap_workspace (قدیمی، فقط uuid برمی‌گرداند) → فضای کاریِ «همین نوعِ کسب‌وکار»
    function bootstrapFor(init, original) {
        var name = bodyOf(init).p_name || null;
        return postRpc('apex_my_workspaces', {}, init).then(function (r) {
            if (r.status === 404) return original();                    // SQLِ اپیکس هنوز اجرا نشده
            if (!r.ok) return r;
            return r.json().then(function (list) {
                list = Array.isArray(list) ? list : [];
                rset(P + 'acct_ws', JSON.stringify({ at: Date.now(), list: list }));
                var mine = list.filter(function (w) { return w.business_type === MOD; });
                var other = list.filter(function (w) { return w.business_type !== MOD; });
                if (rget(P + 'add_business') === MOD) { rdel(P + 'add_business'); other = []; }
                var go = function () {
                    return postRpc('apex_bootstrap_workspace', { p_type: MOD, p_name: name }, init).then(function (r2) {
                        if (!r2.ok) return r2;
                        return r2.json().then(function (j) {
                            if (!j || !j.ok) return jsonResp({ message: (j && j.error) || 'bootstrap_failed', code: 'APEX' }, 400);
                            var w = null; list.forEach(function (x) { if (x.workspace_id === j.workspace_id) w = x; });
                            rset(P + 'cloud_role:' + MOD, (w && w.role) || j.role || 'owner');
                            saveMe(w, null);
                            rset(P + 'ws:' + MOD, j.workspace_id);
                            if (j.created) { try { audit(j.workspace_id, 'client.workspace_created', { module: MOD }, init); } catch (e) {} }
                            return jsonResp(j.workspace_id, 200);
                        });
                    });
                };
                if (mine.length || !other.length) return go();
                // این حساب فقط کسب‌وکارِ دیگری دارد → از کاربر بپرس (فضای خالیِ ناخواسته ساخته نشود)
                return new Promise(function (resolve) {
                    var types = []; other.forEach(function (w) { if (types.indexOf(w.business_type) === -1) types.push(w.business_type); });
                    var d = dialog('<h3>این حساب برای «' + esc(modTitle(types[0])) + '» است</h3>' +
                        '<p>با این ایمیل، کسب‌وکارِ «' + esc(types.map(modTitle).join('، ')) + '» ثبت شده و هنوز «' + esc(ME.title) + '» ندارد.</p>' +
                        '<div class="apx-row">' + types.map(function (t) { return '<button class="apx-btn pri" data-go="' + esc(t) + '">باز کردنِ ' + esc(modTitle(t)) + '</button>'; }).join('') +
                        '<button class="apx-btn" data-new="1">ساختنِ «' + esc(ME.title) + '» برای همین حساب</button></div>' +
                        '<p class="apx-muted">در «' + esc(modTitle(types[0])) + '» یک بار دیگر با همین ایمیل وارد شوید.</p>');
                    d.el.addEventListener('click', function (ev) {
                        var b = ev.target.closest('button'); if (!b) return;
                        if (b.getAttribute('data-go')) {
                            var tgo = b.getAttribute('data-go');
                            d.close(); resolve(jsonResp({ message: 'switch_module', code: 'APEX' }, 409));
                            setTimeout(function () { if (A.openAuth) A.openAuth({ tab: 'login', module: tgo }); }, 50);
                        } else if (b.getAttribute('data-new')) { d.close(); resolve(go()); }
                    });
                });
            });
        }).catch(function () { return original(); });
    }

    // check_license (فرمِ ثبت‌نام) → همراه با نوعِ کسب‌وکار
    function checkLicenseFor(init, original) {
        var b = bodyOf(init);
        return postRpc('apex_check_license', { p_code: b.p_code, p_type: MOD }, init).then(function (r) {
            if (r.status === 404) return original();
            if (!r.ok) return r;
            return r.clone().json().then(function (j) {
                if (j && j.error === 'wrong_type' && j.business_type) {
                    var t = j.business_type;
                    toast('این کدِ فعال‌سازی برای «' + esc(modTitle(t)) + '» است.', { label: 'رفتن به ' + modTitle(t), fn: function () {
                        if (A.openAuth) A.openAuth({ tab: 'register', module: t });
                    } }, 15000);
                }
                return r;
            }).catch(function () { return r; });
        }).catch(function () { return original(); });
    }

    function filterReleaseJson(data) {
        var pat = (CFG.RELEASE_ASSETS || {})[CFG.FLAVOR];
        var re = pat ? new RegExp(pat, 'i') : /^$/;
        var fix = function (rel) {
            if (rel && Array.isArray(rel.assets)) rel.assets = rel.assets.filter(function (a) { return re.test(String(a && a.name || '')); });
            return rel;
        };
        return Array.isArray(data) ? data.map(fix) : fix(data);
    }

    if (typeof _fetch === 'function') {
        window.fetch = function (input, init) {
            var self = this, args = arguments;
            var original = function () { return _fetch.apply(self === window || !self ? window : self, args); };
            if (typeof input !== 'string') return original();
            var url = input, method = String((init && init.method) || 'GET').toUpperCase();
            try {
                // ── Supabase (فقط پروژهٔ مشترک) ──
                if (ON_UNIFIED && url.indexOf(UNIFIED + '/rest/v1/') === 0) {
                    var path = url.slice(UNIFIED.length + 9);
                    if (method === 'POST' && /^rpc\/bootstrap_workspace(\?|$)/.test(path)) return bootstrapFor(init, original);
                    if (method === 'POST' && /^rpc\/check_license(\?|$)/.test(path)) return checkLicenseFor(init, original);
                    if (method === 'GET' && /^announcements\?/.test(path)) {
                        var fu = url + '&or=(module.is.null,module.eq.' + encodeURIComponent(MOD) + ')';
                        return _fetch.call(window, fu, init).then(function (r) { return r.status === 400 ? original() : r; }, function () { return original(); });
                    }
                    if (MOD !== 'store' && method === 'GET' && /^app_config\?/.test(path) && path.indexOf('key=eq.dashboard_tagline') !== -1) {
                        return _fetch.call(window, url.replace('key=eq.dashboard_tagline', 'key=eq.' + encodeURIComponent(MOD + '.dashboard_tagline')), init);
                    }
                }
                // ── نسخهٔ نصبیِ تازه: از مخزنِ اپیکس، فقط فایل‌های همین هویتِ نصب ──
                if (NATIVE && CFG.USE_RELEASES_REPO && CFG.RELEASES_REPO && url.indexOf('https://api.github.com/repos/') === 0) {
                    for (var i = 0; i < LEGACY_REPOS.length; i++) {
                        var pre = 'https://api.github.com/repos/' + LEGACY_REPOS[i] + '/releases';
                        if (url.indexOf(pre) === 0) {
                            var nu = 'https://api.github.com/repos/' + CFG.RELEASES_REPO + '/releases' + url.slice(pre.length);
                            return _fetch.call(window, nu, init).then(function (r) {
                                if (!r.ok) return r;
                                return r.json().then(function (j) { return jsonResp(filterReleaseJson(j), r.status); });
                            });
                        }
                    }
                }
            } catch (e) {}
            return original();
        };
    }

    // ═════════════════════════ ۴) Service Workerِ ماژول ═════════════════════════
    //  اپیکس یک Service Workerِ ریشه دارد. SWِ داخلِ پوشهٔ ماژول ثبت نمی‌شود (کشِ جدا و
    //  پاک‌کردنِ کشِ دیگران را نمی‌خواهیم). به ماژول همان ثبتِ ریشه داده می‌شود.
    try {
        var SWC = navigator.serviceWorker;
        if (SWC && typeof SWC.register === 'function') {
            var _reg = SWC.register.bind(SWC);
            SWC.register = function (u, o) {
                var abs = ''; try { abs = new URL(u, document.baseURI).pathname; } catch (e) {}
                if (abs.indexOf('/modules/') !== -1) {
                    return SWC.getRegistration(new URL('../../', document.baseURI).href).then(function (r) { return r || { scope: '' }; });
                }
                return _reg(u, o);
            };
        }
    } catch (e) {}

    // ═════════════════════════ ۵) لینک‌های «#» ═════════════════════════
    //  صفحه با <base href="modules/…/"> باز شده؛ لینکِ «#» بدونِ این اصلاح به نشانیِ پوشهٔ
    //  ماژول می‌رفت. رفتارِ قبلی (ماندن در همین صفحه) حفظ می‌شود.
    document.addEventListener('click', function (e) {
        try {
            var a = e.target && e.target.closest && e.target.closest('a[href^="#"]');
            if (!a) return;
            e.preventDefault();
            var h = a.getAttribute('href');
            if (h && h.length > 1) { try { location.hash = h; } catch (_) {} }
        } catch (_) {}
    }, true);

    // ═════════════════════════ ۶) نقش‌ها و صلاحیت‌ها ═════════════════════════
    var ROLES = [
        { id: 'owner', fa: 'مالک', d: 'همهٔ بخش‌ها، تنظیمات، اعضا و نقش‌ها' },
        { id: 'manager', fa: 'مدیر', d: 'همه‌چیز به‌جز حذفِ کاملِ دیتابیس، لایسنس و نقش‌ها' },
        { id: 'accountant', fa: 'حسابدار', d: 'فروش، خرید، صندوق، مصارف، اشخاص و گزارش‌ها' },
        { id: 'cashier', fa: 'فروشنده / صندوق‌دار', d: 'ثبتِ فروش و دریافت، ثبتِ مشتری؛ بدونِ قیمتِ خرید و گزارشِ مفاد' },
        { id: 'storekeeper', fa: 'انباردار / متصدی پمپ', d: 'اجناس، گدام، ذخایر و قرائتِ میتر' },
        { id: 'viewer', fa: 'بیننده', d: 'فقط مشاهده؛ هیچ ثبت و ویرایشی' }
    ];
    // همان جدولِ apex_role_permissions در سرور (01_apex_core.sql)
    var ALL = ['sales.create', 'purchases.create', 'records.edit_delete', 'finance.manage', 'inventory.manage', 'inventory.view',
        'costs.view', 'persons.manage', 'persons.create_customer', 'persons.view', 'settings.manage', 'data.wipe', 'license.manage', 'roles.manage'];
    // نامِ فارسیِ صلاحیت‌ها (همان apex_permissions.name_fa در سرور)
    var PERM_FA = { 'sales.create': 'ثبت فروش و دریافت', 'purchases.create': 'ثبت خرید و پرداخت', 'records.edit_delete': 'ویرایش و حذف بل‌های قبلی',
        'finance.manage': 'صندوق، مصارف و تبادلهٔ ارز', 'inventory.manage': 'اجناس، گدام و موجودی', 'inventory.view': 'مشاهدهٔ اجناس و گدام',
        'costs.view': 'قیمت خرید و گزارش مفاد', 'persons.manage': 'مدیریت اشخاص و کارمندان', 'persons.create_customer': 'ثبت مشتری',
        'persons.view': 'مشاهدهٔ اشخاص', 'settings.manage': 'تنظیمات، پشتیبان و بازیابی', 'data.wipe': 'حذف کامل دیتابیس',
        'license.manage': 'لایسنس', 'roles.manage': 'کاربران، نقش‌ها و صلاحیت‌ها' };
    var PERMS = {
        owner: ALL,
        manager: ['sales.create', 'purchases.create', 'records.edit_delete', 'finance.manage', 'inventory.manage', 'inventory.view', 'costs.view',
            'persons.manage', 'persons.create_customer', 'persons.view', 'settings.manage'],
        accountant: ['sales.create', 'purchases.create', 'records.edit_delete', 'finance.manage', 'inventory.view', 'costs.view',
            'persons.manage', 'persons.create_customer', 'persons.view'],
        cashier: ['sales.create', 'inventory.view', 'persons.create_customer', 'persons.view'],
        storekeeper: ['inventory.manage', 'inventory.view'],
        viewer: ['inventory.view', 'costs.view', 'persons.view']
    };
    var RANK = { owner: 1, manager: 2, accountant: 3, cashier: 4, storekeeper: 4, viewer: 6 };
    function roleFa(id) { for (var i = 0; i < ROLES.length; i++) if (ROLES[i].id === id) return ROLES[i].fa; return id; }
    function deviceRole() { var r = rjson(P + 'role', null); return (r && PERMS[r.role]) ? r.role : 'owner'; }
    function cloudRole() { var r = rget(P + 'cloud_role:' + MOD); return PERMS[r] ? r : 'owner'; }
    // (APEX 2.1.3) نقشِ مؤثر = نقشِ «کاربرِ واردشده» در این کسب‌وکار (مالک یا کارمند با نام کاربری).
    //  «نقشِ دستگاه» دیگر اثری ندارد؛ هر کارمند با نام کاربری و رمزِ خودش و با نقشِ خودش وارد می‌شود.
    function effRole() { return cloudRole(); }
    // صلاحیت‌های دستیِ کارمند (اگر مالک تعیین کرده باشد) جای صلاحیت‌های پیش‌فرضِ نقش را می‌گیرد
    function permsList() {
        var c = rjson(P + 'perms:' + MOD, null);
        if (c && Array.isArray(c.list) && c.custom) return c.list;
        return PERMS[effRole()] || [];
    }
    function can(p) { return permsList().indexOf(p) !== -1; }
    // کاربرِ واردشده (برای «ثبت توسط» و پروفایل)
    function me() {
        var u = rjson(P + 'user:' + MOD, null) || {};
        var r = effRole();
        return { userId: u.userId || null, login: u.login || '', name: u.name || '', role: r, roleFa: myRoleLabel(), isOwner: r === 'owner' };
    }
    function saveMe(w, login) {
        if (!w) return;
        var S = session();
        rset(P + 'cloud_role:' + MOD, w.role || 'owner');
        rset(P + 'perms:' + MOD, JSON.stringify({ custom: !!w.custom_perms, list: Array.isArray(w.permissions) ? w.permissions : [] }));
        var prev = rjson(P + 'user:' + MOD, null) || {};
        var nm = w.display_name || (w.role === 'owner' ? '' : (w.username || '')) || '';
        rset(P + 'user:' + MOD, JSON.stringify({ userId: w.user_id || prev.userId || null,
            login: login || w.username || (S && S.email) || prev.login || '', name: nm, role: w.role || 'owner', at: Date.now() }));
    }
    function canAny(list) { for (var i = 0; i < list.length; i++) if (can(list[i])) return true; return false; }
    // (2.1.25) پیامِ کوتاه و یکسان؛ بدونِ نامِ کارمند و جزئیاتِ فنی
    var _dnAt = 0;
    function denied() { if (Date.now() - _dnAt < 800) return; _dnAt = Date.now(); toast('دسترسی محدود است.', null, 3000); }
    // نامِ نقش: اگر مالک برای کارمند «نام نقش» تعریف کرده، همان؛ وگرنه نامِ نقشِ پیش‌فرض
    function myRoleLabel() { var r = effRole(); if (r === 'owner') return roleFa(r); try { var m = myGrants(); if (m && m.roleName) return m.roleName; } catch (e) {} return roleFa(r); }

    // بخش‌ها (showSection) → صلاحیتِ لازم
    var SECTION_PERMS = {
        'sales-form': ['sales.create'], 'sale-return-form': ['sales.create'], 'proforma-order-form': ['sales.create'],
        'delivery-form': ['sales.create'], 'create-return': ['sales.create'], 'receipt-form': ['sales.create'],
        'purchase-form': ['purchases.create'], 'purchase-return-form': ['purchases.create'], 'payment-form': ['purchases.create'],
        'expense-form': ['finance.manage'], 'cashbox-form': ['finance.manage'], 'cashbox-transfer-form-section': ['finance.manage'],
        'cashbox-deposit-form-section': ['finance.manage'], 'cashbox-withdraw-form-section': ['finance.manage'],
        'currency-convert-form': ['finance.manage'], 'emp-overtime-form': ['persons.manage'], 'emp-ot-form': ['persons.manage'],
        'employee-form': ['persons.manage'],
        'product-form': ['inventory.manage'], 'product-adj-form': ['inventory.manage'], 'service-form': ['inventory.manage'],
        'meter-form': ['inventory.manage'], 'meter-reading-form': ['inventory.manage'],
        'person-form': ['persons.manage', 'persons.create_customer'],
        'financial': ['costs.view'], 'reports': ['costs.view'], 'cash-boxes': ['costs.view', 'finance.manage'],
        'cashbox-transactions-list': ['costs.view', 'finance.manage'], 'fx-list': ['costs.view', 'finance.manage'],
        'expenses': ['costs.view', 'finance.manage'], 'employee-management': ['persons.manage'], 'employees-section': ['persons.manage'],
        'purchases-list': ['costs.view', 'purchases.create'], 'purchase-returns-list': ['costs.view', 'purchases.create'],
        'payments-list': ['costs.view', 'purchases.create'], 'changelog-list': ['costs.view'],
        'products-list': ['inventory.view'], 'product-detail': ['inventory.view'], 'product-inout-list': ['inventory.view'],
        'services-list': ['inventory.view'], 'meter-readings-list': ['inventory.view'],
        'persons-list': ['persons.view'], 'person-detail': ['persons.view'], 'person-transactions-list': ['persons.view'],
        'person-info-list': ['persons.view'],
        'settings': ['settings.manage'], 'backup': ['settings.manage'],
        // (APEX 2.1.6) شرکا و مضاربت (امور مالی) + گزینه‌های کارمند
        'apx-partners': ['finance.manage'], 'apx-partner-form': ['finance.manage'], 'apx-partner-tx': ['finance.manage'],
        'apx-partner-hist': ['finance.manage'], 'apx-emp-ops': ['persons.manage']
    };
    // زیربخش‌های تنظیمات (ssbOpenSub) → صلاحیتِ لازم
    var SSB_PERMS = {
        store: ['settings.manage'], sarafi: ['finance.manage'], backup: ['settings.manage'], tools: ['settings.manage'],
        excel: ['settings.manage'], dbinit: ['settings.manage'], 'delete': ['data.wipe'], invoice: ['settings.manage'],
        currency: ['settings.manage'], notes: ['settings.manage'], security: ['roles.manage'], datasettings: ['settings.manage'],
        serversync: ['settings.manage'], barcode: ['inventory.view']
    };
    // توابعِ سراسریِ ماژول که تغییر/حذف انجام می‌دهند → صلاحیتِ لازم
    var FN_PERMS = {
        deleteTransaction: 'records.edit_delete', editTransaction: 'records.edit_delete', deletePersonTransaction: 'records.edit_delete',
        deleteProductInoutTransaction: 'records.edit_delete', deleteWarehouseTransfer: 'records.edit_delete',
        editWarehouseTransfer: 'records.edit_delete', deleteCashboxLogEntry: 'records.edit_delete', editCashboxLogEntry: 'records.edit_delete',
        deleteExpense: 'records.edit_delete', editExpense: 'records.edit_delete',
        deletePerson: 'persons.manage', editPerson: 'persons.manage', deleteEmployee: 'persons.manage', editEmployee: 'persons.manage',
        deleteProduct: 'inventory.manage', deleteService: 'inventory.manage', deleteInitialStock: 'inventory.manage',
        deleteCashbox: 'finance.manage', editCashbox: 'finance.manage',
        restoreFromBackup: 'settings.manage', deleteBackup: 'settings.manage', removeDbLock: 'roles.manage'
    };
    // ═════════════════════════ (APEX 2.1.4) «تعریف نقش و دسترسی»ِ کارمند (صلاحیت‌های ریز) ═════════════════════════
    //  همان فهرستِ صفحهٔ «تعریف نقش» (۶۶ صلاحیت). مالک هیچ‌وقت محدود نمی‌شود. برای کارمندی که مالک برایش
    //  نقش تعریف کرده، این صلاحیت‌ها روی بخش‌ها، ثبت، ویرایش/حذف و فهرست‌ها اعمال می‌شود؛ در سرور هم
    //  صلاحیت‌های کلیِ متناظر (همان ۱۴ صلاحیتِ قبلی) ذخیره می‌شود. سطح‌ها: ۰ = هیچ‌کدام/مجاز نیست،
    //  ۱ = «ثبت خود» (فقط رکوردهایی که خودِ کارمند ثبت کرده) یا «مجاز است»، ۲ = همه.
    var GRANT_GROUPS = [
        { id: 'special', title: 'مجوز ویژه', icon: 'shield', type: 2, items: [['s.manager', 'دسترسی مدیر']] },
        { id: 'create', title: 'مجوز ثبت اطلاعات', icon: 'plus', type: 2, items: [
            ['c.person', 'ثبت شخص'], ['c.sale', 'ثبت فروش'], ['c.purchase', 'ثبت خرید'], ['c.receipt', 'ثبت دریافت'], ['c.payment', 'ثبت پرداخت'],
            ['c.product', 'ثبت جنس'], ['c.in', 'ثبت ورودی جنس'], ['c.out', 'ثبت خروجی جنس'], ['c.warehouse', 'ثبت گدام'], ['c.service', 'ثبت خدمات'],
            ['c.cashbox', 'ثبت خزانه'], ['c.bank', 'ثبت حساب بانک'], ['c.transfer', 'انتقال بین خزانه'], ['c.deposit', 'ثبت افزودن به خزانه'],
            ['c.withdraw', 'ثبت برداشت از خزانه'], ['c.expense', 'ثبت مصارف'], ['c.preturn', 'ثبت برگشت از خرید'], ['c.sreturn', 'ثبت برگشت از فروش'],
            ['c.order', 'ثبت سفارش'], ['c.currency', 'ثبت ارز'], ['c.fx', 'ثبت تبدیل ارز']] },
        { id: 'view', title: 'مجوز نمایش اطلاعات', icon: 'eye', type: 3, items: [
            ['v.person', 'نمایش شخص'], ['v.sale', 'نمایش فروش'], ['v.purchase', 'نمایش خرید'], ['v.receipt', 'نمایش دریافت'], ['v.payment', 'نمایش پرداخت'],
            ['v.product', 'نمایش جنس'], ['v.in', 'نمایش ورودی جنس'], ['v.out', 'نمایش خروجی جنس'], ['v.warehouse', 'نمایش گدام'], ['v.service', 'نمایش خدمات'],
            ['v.cashbox', 'نمایش خزانه'], ['v.bank', 'نمایش حساب بانکی'], ['v.transfer', 'نمایش انتقال بین خزانه'], ['v.deposit', 'نمایش افزودن به خزانه'],
            ['v.withdraw', 'نمایش برداشت از خزانه'], ['v.expense', 'نمایش مصارف'], ['v.preturn', 'نمایش برگشت از خرید'], ['v.sreturn', 'نمایش برگشت از فروش'],
            ['v.order', 'نمایش سفارش'], ['v.price', 'نمایش قیمت'], ['v.stock', 'نمایش موجودی'], ['v.reports', 'نمایش بخش گزارشات'],
            ['v.charts', 'نمایش گراف'], ['v.financial', 'نمایش وضعیت مالی']] },
        { id: 'edit', title: 'مجوز ویرایش اطلاعات', icon: 'edit', type: 3, items: [
            ['e.person', 'ویرایش شخص'], ['e.sale', 'ویرایش فروش'], ['e.purchase', 'ویرایش خرید'], ['e.receipt', 'ویرایش دریافت'], ['e.payment', 'ویرایش پرداخت'],
            ['e.product', 'ویرایش جنس'], ['e.in', 'ویرایش ورودی جنس'], ['e.out', 'ویرایش خروجی جنس'], ['e.warehouse', 'ویرایش گدام'], ['e.service', 'ویرایش خدمات'],
            ['e.cashbox', 'ویرایش خزانه'], ['e.bank', 'ویرایش حساب بانکی'], ['e.deposit', 'ویرایش افزودن به خزانه'], ['e.withdraw', 'ویرایش برداشت از خزانه'],
            ['e.expense', 'ویرایش مصارف'], ['e.preturn', 'ویرایش برگشت از خرید'], ['e.sreturn', 'ویرایش برگشت از فروش'], ['e.order', 'ویرایش سفارش'],
            ['e.currency', 'ویرایش ارز'], ['e.fx', 'ویرایش تبدیل ارز']] },
        // (2.1.25) امور مالی با جزئیات: شرکا و مضاربت + کارمندان (هر کار جدا)
        { id: 'finance', title: 'مجوزهای امور مالی (شرکا و کارمندان)', icon: 'wallet', type: 2, items: [
            ['f.p.view', 'نمایش شرکا و مضاربت'], ['f.p.create', 'ثبت شریک جدید'], ['f.p.edit', 'ویرایش اطلاعات شریک'], ['f.p.delete', 'حذف شریک'],
            ['f.p.capital', 'افزایش و کاهش سرمایهٔ شریک'], ['f.p.allocate', 'تخصیص مفاد و ضرر'], ['f.p.pay', 'پرداخت مفاد و برداشت علی‌الحساب'],
            ['f.p.convert', 'تبدیل مفاد به سرمایه'], ['f.p.transfer', 'انتقال سهم بین شرکا'], ['f.p.settle', 'تصفیه حساب شریک'], ['f.p.journal', 'نمایش روزنامچهٔ شریک'],
            ['f.e.view', 'نمایش کارمندان'], ['f.e.salary', 'تغییر معاش کارمند'], ['f.e.pay', 'پرداخت معاش'], ['f.e.ot', 'ثبت اضافه‌کاری'],
            ['f.e.att', 'ثبت حاضری و غیرحاضری کارمند'], ['f.e.journal', 'نمایش روزنامچهٔ کارمند'], ['f.e.contract', 'چاپ قرارداد کارمند']] }
    ];
    // صلاحیتِ تازهٔ امور مالی که مالک هنوز برایش تصمیم نگرفته → همان رفتارِ قبلی (هیچ کارمندی ناگهان محدود نشود)
    var _FB_FIN = ['c.cashbox', 'c.bank', 'c.transfer', 'c.deposit', 'c.withdraw', 'c.expense', 'c.fx', 'c.currency', 'e.cashbox', 'e.bank', 'e.currency', 'e.fx'];
    var _FB_EMP = ['c.person', 'e.person'];
    function finFallback(id) { return id === 'f.e.pay' ? ['c.purchase', 'c.payment', 'c.preturn'] : (id.indexOf('f.p.') === 0 ? _FB_FIN : _FB_EMP); }
    // گرنت‌ها → همان ۱۴ صلاحیتِ کلیِ سرور (برای کنترلِ نوشتن در سرور و بخش‌های نگاشت‌نشده)
    function grantsToPerms(g) {
        g = g || {};
        var on = function () { for (var i = 0; i < arguments.length; i++) if ((g[arguments[i]] || 0) > 0) return true; return false; };
        var out = [];
        var add = function (p, c) { if (c && out.indexOf(p) === -1) out.push(p); };
        add('sales.create', on('c.sale', 'c.receipt', 'c.sreturn', 'c.order'));
        add('purchases.create', on('c.purchase', 'c.payment', 'c.preturn'));
        add('records.edit_delete', on('e.sale', 'e.purchase', 'e.receipt', 'e.payment', 'e.in', 'e.out', 'e.deposit', 'e.withdraw', 'e.expense', 'e.preturn', 'e.sreturn', 'e.order', 'e.fx'));
        add('finance.manage', on('c.cashbox', 'c.bank', 'c.transfer', 'c.deposit', 'c.withdraw', 'c.expense', 'c.fx', 'c.currency', 'e.cashbox', 'e.bank', 'e.currency', 'e.fx'));
        add('inventory.manage', on('c.product', 'c.in', 'c.out', 'c.warehouse', 'c.service', 'e.product', 'e.warehouse', 'e.service'));
        add('inventory.view', on('v.product', 'v.in', 'v.out', 'v.warehouse', 'v.service', 'v.stock', 'c.sale', 'c.purchase'));
        add('costs.view', on('v.price', 'v.reports', 'v.financial'));
        add('persons.manage', on('e.person'));
        add('persons.create_customer', on('c.person'));
        add('persons.view', on('v.person', 'c.person', 'e.person'));
        // (2.1.25) امور مالیِ با جزئیات → همان صلاحیت‌های کلیِ سرور (برای ذخیره و همگام‌سازی)
        //  (همان صلاحیت‌های قبلیِ هر کارمند تغییر نمی‌کند؛ فقط اگر کارِ تازه‌ای داده شود ثبتِ آن در سرور ممکن می‌شود)
        add('finance.manage', on('f.p.create', 'f.p.edit', 'f.p.delete', 'f.p.capital', 'f.p.allocate', 'f.p.pay', 'f.p.convert', 'f.p.transfer', 'f.p.settle'));
        add('purchases.create', on('f.e.pay'));
        add('persons.create_customer', out.indexOf('persons.manage') === -1 && on('f.e.salary', 'f.e.att', 'f.e.ot'));
        add('persons.view', on('f.e.view', 'f.e.salary', 'f.e.att', 'f.e.ot', 'f.e.journal', 'f.e.contract'));
        return out;
    }
    // صلاحیت‌های کلیِ قبلی → گرنت (برای کارمندی که با فورمِ قبلی ساخته شده بود)
    function permsToGrants(list) {
        var g = {}, has = function (p) { return (list || []).indexOf(p) !== -1; };
        var set = function (ids, v) { ids.forEach(function (k) { if ((g[k] || 0) < v) g[k] = v; }); };
        if (has('sales.create')) set(['c.sale', 'c.receipt', 'c.sreturn', 'c.order', 'v.sale', 'v.receipt', 'v.sreturn', 'v.order'], 1), set(['v.sale', 'v.receipt', 'v.sreturn', 'v.order'], 2);
        if (has('purchases.create')) set(['c.purchase', 'c.payment', 'c.preturn'], 1), set(['v.purchase', 'v.payment', 'v.preturn'], 2);
        if (has('records.edit_delete')) set(['e.sale', 'e.purchase', 'e.receipt', 'e.payment', 'e.in', 'e.out', 'e.deposit', 'e.withdraw', 'e.expense', 'e.preturn', 'e.sreturn', 'e.order', 'e.fx'], 2);
        if (has('finance.manage')) set(['c.cashbox', 'c.bank', 'c.transfer', 'c.deposit', 'c.withdraw', 'c.expense', 'c.fx', 'c.currency'], 1), set(['v.cashbox', 'v.bank', 'v.transfer', 'v.deposit', 'v.withdraw', 'v.expense', 'e.cashbox', 'e.bank', 'e.currency'], 2);
        if (has('inventory.manage')) set(['c.product', 'c.in', 'c.out', 'c.warehouse', 'c.service'], 1), set(['e.product', 'e.warehouse', 'e.service'], 2);
        if (has('inventory.view')) set(['v.product', 'v.in', 'v.out', 'v.warehouse', 'v.service', 'v.stock'], 2);
        if (has('costs.view')) set(['v.price', 'v.reports', 'v.financial', 'v.charts'], 2);
        if (has('persons.manage')) set(['c.person'], 1), set(['v.person', 'e.person'], 2);
        if (has('persons.create_customer')) set(['c.person'], 1);
        if (has('persons.view')) set(['v.person'], 2);
        return fillFin(g);
    }
    // (2.1.25) برای کارمندانِ قبلی: صلاحیت‌های تازهٔ امور مالی از صلاحیت‌های قبلی پُر می‌شود (همان دسترسیِ قبلی)
    function fillFin(g) {
        g = g || {};
        var grp = null; for (var i = 0; i < GRANT_GROUPS.length; i++) if (GRANT_GROUPS[i].id === 'finance') grp = GRANT_GROUPS[i];
        if (!grp) return g;
        grp.items.forEach(function (it) {
            var id = it[0]; if (g[id] !== undefined) return;
            var fb = finFallback(id), v = (g['s.manager'] || 0) > 0 ? 1 : 0;
            for (var j = 0; j < fb.length && !v; j++) if ((g[fb[j]] || 0) > 0) v = 1;
            g[id] = v;
        });
        return g;
    }
    // صلاحیت‌های ریزِ همین کارمند: از رکوردِ همان شخص (apexUser) که مالک ساخته و با همه سینک می‌شود
    var _gCache = { at: 0, v: null };
    function myGrants() {
        if (Date.now() - _gCache.at < 1500) return _gCache.v;
        var v = null;
        try {
            var r = effRole();
            if (r !== 'owner') {
                var uid = (rjson(P + 'user:' + MOD, null) || {}).userId;
                if (uid && typeof db !== 'undefined' && db && typeof db.getPersons === 'function') {
                    var ps = db.getPersons() || [];
                    for (var i = 0; i < ps.length; i++) {
                        var au = ps[i] && ps[i].apexUser;
                        if (au && au.userId === uid && au.grants && typeof au.grants === 'object') { v = { g: au.grants, roleName: au.roleName || '' }; break; }
                    }
                }
            }
        } catch (e) { v = null; }
        _gCache = { at: Date.now(), v: v };
        return v;
    }
    function lvl(id) {
        var m = myGrants(); if (!m) return null; if ((m.g['s.manager'] || 0) > 0) return 2;
        if (m.g[id] === undefined && /^f\.[pe]\./.test(id)) {   // (2.1.25) هنوز تعیین نشده → از صلاحیت‌های قبلی
            var fb = finFallback(id);
            for (var i = 0; i < fb.length; i++) if ((m.g[fb[i]] || 0) > 0) return 1;
            return 0;
        }
        return m.g[id] || 0;
    }
    function lvlAny(ids) { var best = 0; for (var i = 0; i < ids.length; i++) { var l = lvl(ids[i]); if (l === null) return null; if (l > best) best = l; } return best; }
    function isMine(rec) { try { var uid = (rjson(P + 'user:' + MOD, null) || {}).userId; return !!(rec && rec.createdBy && uid && rec.createdBy.userId === uid); } catch (e) { return false; } }
    // بخش → صلاحیت‌ها (کافی است یکی از آن‌ها فعال باشد)
    var SEC_GRANTS = {
        'person-form': ['c.person'], 'sales-form': ['c.sale'], 'delivery-form': ['c.sale'], 'meter-reading-form': ['c.sale'],
        'purchase-form': ['c.purchase'], 'receipt-form': ['c.receipt'], 'payment-form': ['c.payment'],
        'product-form': ['c.product'], 'meter-form': ['c.product'], 'product-adj-form': ['c.in', 'c.out'], 'service-form': ['c.service'],
        'cashbox-form': ['c.cashbox', 'c.bank'], 'cashbox-transfer-form-section': ['c.transfer'], 'cashbox-deposit-form-section': ['c.deposit'],
        'cashbox-withdraw-form-section': ['c.withdraw'], 'expense-form': ['c.expense'], 'purchase-return-form': ['c.preturn'],
        'sale-return-form': ['c.sreturn'], 'create-return': ['c.sreturn', 'c.preturn'], 'proforma-order-form': ['c.order'], 'currency-convert-form': ['c.fx'],
        'persons-list': ['v.person'], 'person-detail': ['v.person'], 'person-transactions-list': ['v.person'], 'person-info-list': ['v.person'],
        'sales-list': ['v.sale'], 'meter-readings-list': ['v.sale'], 'purchases-list': ['v.purchase'], 'receipts-list': ['v.receipt'], 'payments-list': ['v.payment'],
        'transactions-list': ['v.sale', 'v.purchase', 'v.receipt', 'v.payment'],
        'products-list': ['v.product'], 'product-detail': ['v.product'], 'product-inout-list': ['v.in', 'v.out'], 'services-list': ['v.service'],
        'cash-boxes': ['v.cashbox', 'v.bank'], 'cashbox-transactions-list': ['v.transfer', 'v.deposit', 'v.withdraw'], 'expenses': ['v.expense'],
        'purchase-returns-list': ['v.preturn'], 'sales-returns-list': ['v.sreturn'], 'return-transactions': ['v.sreturn', 'v.preturn'], 'proforma-list': ['v.order'],
        'fx-list': ['c.fx', 'e.fx'], 'reports': ['v.reports'], 'financial': ['v.financial'],
        'employee-management': ['f.e.view'], 'employees-section': ['f.e.view'], 'employee-form': ['c.person'],
        'emp-overtime-form': ['f.e.ot'], 'emp-ot-form': ['f.e.ot'],
        'apx-emp-ops': ['f.e.salary', 'f.e.att', 'f.e.journal'],
        'apx-partners': ['f.p.view'], 'apx-partner-hist': ['f.p.journal'], 'apx-partner-form': ['f.p.create', 'f.p.edit'],
        'apx-partner-tx': ['f.p.capital', 'f.p.allocate', 'f.p.pay', 'f.p.convert', 'f.p.transfer', 'f.p.settle']
    };
    var SSB_GRANTS = { currency: ['c.currency', 'e.currency'], sarafi: ['c.fx', 'e.fx', 'c.currency'] };
    function secOk(id) {
        var g = SEC_GRANTS[id];
        if (g) { var l = lvlAny(g); if (l !== null) return l > 0; }
        var p = SECTION_PERMS[id]; return !p || canAny(p);
    }
    function ssbOk(k) {
        var g = SSB_GRANTS[k];
        if (g) { var l = lvlAny(g); if (l !== null) return l > 0; }
        var p = SSB_PERMS[k]; return !p || canAny(p);
    }
    // معامله → نوعِ صلاحیت
    function txKind(t) {
        if (!t) return null;
        switch (t.type) {
            case 'فروش': return 'sale'; case 'خرید': return 'purchase'; case 'دریافت': return 'receipt'; case 'پرداخت': return 'payment';
            case 'برگشت': return t.returnType === 'خرید' ? 'preturn' : 'sreturn'; case 'پیش‌فاکتور': return 'order';
            default: return null;
        }
    }
    function findIn(getter, id) {
        try { if (typeof db === 'undefined' || !db || typeof db[getter] !== 'function') return null; var l = db[getter]() || []; for (var i = 0; i < l.length; i++) if (l[i] && l[i].id == id) return l[i]; } catch (e) {}
        return null;
    }
    // ویرایش/حذف: «همه» → مجاز؛ «ثبت خود» → فقط رکوردی که خودِ کارمند ثبت کرده؛ «هیچ‌کدام» → نه
    function editOk(item, rec) { var l = lvl(item); if (l === null) return null; if (l >= 2) return true; if (l === 1) return isMine(rec); return false; }
    var FN_GRANTS = {
        editTransaction: function (id) { var t = findIn('getTransactions', id), k = txKind(t); return k ? editOk('e.' + k, t) : null; },
        deleteTransaction: function (id) { var t = findIn('getTransactions', id), k = txKind(t); return k ? editOk('e.' + k, t) : null; },
        editPerson: function (id) { return editOk('e.person', findIn('getPersons', id)); },
        deletePerson: function (id) { return editOk('e.person', findIn('getPersons', id)); },
        editEmployee: function (id) { return editOk('e.person', findIn('getPersons', id)); },
        deleteEmployee: function (id) { return editOk('e.person', findIn('getPersons', id)); },
        showPersonForm: function (id) { return id ? editOk('e.person', findIn('getPersons', id)) : null; },
        deleteProduct: function (id) { return editOk('e.product', findIn('getProducts', id)); },
        showProductForm: function (id) { return id ? editOk('e.product', findIn('getProducts', id)) : null; },
        deleteService: function (id) { return editOk('e.service', findIn('getServices', id)); },
        showServiceForm: function (id) { return id ? editOk('e.service', findIn('getServices', id)) : null; },
        editExpense: function (id) { return editOk('e.expense', findIn('getExpenses', id)); },
        deleteExpense: function (id) { return editOk('e.expense', findIn('getExpenses', id)); },
        editCashbox: function (id) { var l = lvlAny(['e.cashbox', 'e.bank']); return l === null ? null : l > 0; },
        deleteCashbox: function (id) { var l = lvlAny(['e.cashbox', 'e.bank']); return l === null ? null : l > 0; },
        editCashboxLogEntry: function () { var l = lvlAny(['e.deposit', 'e.withdraw']); return l === null ? null : l > 0; },
        deleteCashboxLogEntry: function () { var l = lvlAny(['e.deposit', 'e.withdraw']); return l === null ? null : l > 0; },
        deleteProductInoutTransaction: function () { var l = lvlAny(['e.in', 'e.out']); return l === null ? null : l > 0; },
        editWarehouseTransfer: function () { var l = lvl('e.warehouse'); return l === null ? null : l > 0; },
        deleteWarehouseTransfer: function () { var l = lvl('e.warehouse'); return l === null ? null : l > 0; },
        deleteWarehouseConfirm: function () { var l = lvl('e.warehouse'); return l === null ? null : l > 0; },
        promptAddWarehouse: function () { var l = lvl('c.warehouse'); return l === null ? null : l > 0; },
        _fxEdit: function () { var l = lvl('e.fx'); return l === null ? null : l > 0; },
        _fxDelete: function () { var l = lvl('e.fx'); return l === null ? null : l > 0; },
        openCurrencyModal: function () { var l = lvlAny(['c.currency', 'e.currency']); return l === null ? null : l > 0; },
        // (2.1.25) کارمندان
        apexEmpSalaryOpen: function () { var l = lvl('f.e.pay'); return l === null ? null : l > 0; },
        apexEmpOtOpen: function () { var l = lvl('f.e.ot'); return l === null ? null : l > 0; },
        apexEmpPrintContract: function () { var l = lvl('f.e.contract'); return l === null ? null : l > 0; },
        apexEmpPrintContractFor: function () { var l = lvl('f.e.contract'); return l === null ? null : l > 0; }
    };
    // (2.1.25) دکمه‌های شرکا و گزینه‌های کارمند (داخلِ صفحه‌ها) → صلاحیتِ لازم
    var P_OPS = { increase: 'f.p.capital', decrease: 'f.p.capital', allocate: 'f.p.allocate', loss: 'f.p.allocate', profit: 'f.p.pay', advance: 'f.p.pay',
        convert: 'f.p.convert', transfer: 'f.p.transfer', settle: 'f.p.settle', history: 'f.p.journal', edit: 'f.p.edit', 'delete': 'f.p.delete' };
    var E_OPS = { salary: 'f.e.salary', attendance: 'f.e.att', history: 'f.e.journal' };
    function finNeed(el) {
        if (!el || !el.closest) return null;
        var b = el.closest('[data-op][data-pid]'); if (b) return P_OPS[b.getAttribute('data-op')] || null;
        if (el.closest('#apb-fab')) return 'f.p.create';
        b = el.closest('[data-apb]'); if (b) return E_OPS[b.getAttribute('data-apb')] || null;
        b = el.closest('#apb-etabs button[data-p]'); if (b) return E_OPS[b.getAttribute('data-p')] || null;
        if (el.closest('#apb-salsave')) return 'f.e.salary';
        if (el.closest('#apb-attsave')) return 'f.e.att';
        return null;
    }
    function finOk(need) { var l = lvl(need); return l === null || l > 0; }
    function markFin(root) {
        try {
            (root || document).querySelectorAll('[data-op][data-pid], #apb-fab, [data-apb], #apb-etabs button[data-p]').forEach(function (el) {
                var n = finNeed(el); el.classList.toggle('apx-denied', !!(n && !finOk(n)));
            });
        } catch (e) {}
    }
    document.addEventListener('click', function (e) {
        var n = finNeed(e.target);
        if (n && !finOk(n)) { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); denied(); return; }
        if (e.target.closest && e.target.closest('.product-card-kebab')) setTimeout(function () { markFin(); }, 0);
    }, true);
    // «نمایش … : ثبت خود» → فهرست فقط رکوردهای خودِ کارمند (فقط هنگامِ ساختنِ همان فهرست؛ محاسبات دست نمی‌خورد)
    var OWN_LISTS = {
        loadSalesList: ['v.sale', 'getTransactions', function (t) { return t && t.type === 'فروش'; }],
        loadPurchasesList: ['v.purchase', 'getTransactions', function (t) { return t && t.type === 'خرید'; }],
        loadReceiptsList: ['v.receipt', 'getTransactions', function (t) { return t && t.type === 'دریافت'; }],
        loadPaymentsList: ['v.payment', 'getTransactions', function (t) { return t && t.type === 'پرداخت'; }],
        loadSalesReturnsList: ['v.sreturn', 'getTransactions', function (t) { return t && t.type === 'برگشت' && t.returnType !== 'خرید'; }],
        loadPurchaseReturnsList: ['v.preturn', 'getTransactions', function (t) { return t && t.type === 'برگشت' && t.returnType === 'خرید'; }],
        loadProformaList: ['v.order', 'getTransactions', function (t) { return t && t.type === 'پیش‌فاکتور'; }],
        loadExpensesList: ['v.expense', 'getExpenses', function () { return true; }],
        loadPersonsList: ['v.person', 'getPersons', function () { return true; }],
        loadProductsList: ['v.product', 'getProducts', function () { return true; }]
    };
    function wrapOwnList(name) {
        var f = window[name], spec = OWN_LISTS[name];
        if (typeof f !== 'function' || f.__apexOwn || typeof db === 'undefined' || !db) return;
        var g = function () {
            if (lvl(spec[0]) !== 1 || typeof db[spec[1]] !== 'function') return f.apply(this, arguments);
            var o = db[spec[1]], keep = spec[2];
            db[spec[1]] = function () {
                var r = o.apply(db, arguments);
                return Array.isArray(r) ? r.filter(function (x) { return !keep(x) || isMine(x); }) : r;
            };
            try { return f.apply(this, arguments); } finally { db[spec[1]] = o; }
        };
        g.__apexOwn = true;
        try { window[name] = g; } catch (e) {}
    }

    function guardFn(name, check, label) {
        var f = window[name];
        if (typeof f !== 'function' || f.__apexGuard) return !!(f && f.__apexGuard);
        var g = function () {
            if (!check.apply(this, arguments)) { denied(label); return undefined; }
            return f.apply(this, arguments);
        };
        g.__apexGuard = true; g.__apexOrig = f;
        try { window[name] = g; } catch (e) { return false; }
        return window[name] === g;
    }
    function installGuards() {
        var done = 0, total = 0;
        total++; if (guardFn('showSection', function (id) { return secOk(id); }, 'این بخش')) done++;
        total++; if (guardFn('ssbOpenSub', function (k) { return ssbOk(k); }, 'این تنظیم')) done++;
        var names = Object.keys(FN_PERMS);
        Object.keys(FN_GRANTS).forEach(function (n) { if (names.indexOf(n) === -1) names.push(n); });
        names.forEach(function (n) {
            if (typeof window[n] !== 'function') return;
            total++; if (guardFn(n, function () {
                var gr = FN_GRANTS[n] ? FN_GRANTS[n].apply(this, arguments) : null;   // نقشِ تعریف‌شده (اگر هست)
                if (gr !== null && gr !== undefined) return gr;
                return FN_PERMS[n] ? can(FN_PERMS[n]) : true;                       // همان قاعدهٔ قبلی
            }, 'این کار')) done++;
        });
        Object.keys(OWN_LISTS).forEach(function (n) { try { wrapOwnList(n); } catch (e) {} });
        return done === total && typeof window.showSection === 'function';
    }
    function applyRoleUI() {
        _gCache.at = 0;   // صلاحیت‌های ریز از رکوردِ تازهٔ کارمند خوانده شود
        try {
            document.querySelectorAll('[onclick*="showSection("]').forEach(function (el) {
                var m = /showSection\(\s*['"]([^'"]+)['"]/.exec(el.getAttribute('onclick') || '');
                el.classList.toggle('apx-denied', !!(m && !secOk(m[1])));
            });
            document.querySelectorAll('#ssb-main-list [onclick*="ssbOpenSub("]').forEach(function (el) {
                var m = /ssbOpenSub\(\s*['"]([^'"]+)['"]/.exec(el.getAttribute('onclick') || '');
                el.classList.toggle('apx-denied', !!(m && !ssbOk(m[1])));
            });
            markFin();
            // «نمایش گراف: هیچ‌کدام» → گراف‌های داشبورد پنهان
            var gc = lvl('v.charts');
            document.documentElement.classList.toggle('apx-no-charts', gc === 0);
            // نقشِ غیرِ مالک کنارِ دکمهٔ پروفایلِ هدر دیده می‌شود (تغییرِ نقش از همان پروفایل)
            var r = effRole(), pb = document.getElementById('nd-profile-btn'), chip = document.getElementById('apx-role-chip');
            if (pb && r !== 'owner') {
                if (!chip) { injectCss(); chip = document.createElement('span'); chip.id = 'apx-role-chip'; chip.className = 'apx-role-chip'; pb.appendChild(chip); }
                chip.textContent = myRoleLabel();
            } else if (chip) chip.remove();
        } catch (e) {}
    }

    // رمزِ مدیر = رمزِ قفلِ همین برنامه (dbLockHash، با همان تابعِ خودِ ماژول)
    function hasAdminPass() { try { return !!localStorage.getItem('dbLockHash'); } catch (e) { return false; } }
    function verifyAdmin(pw) {
        try {
            if (typeof window._hashLockPass !== 'function' || !pw) return false;
            var h = window._hashLockPass(pw), st = localStorage.getItem('dbLockHash') || '';
            if (st && h === st) return true;
            if (typeof window._lockMasterHash === 'function' && h === window._lockMasterHash()) return true;
        } catch (e) {}
        return false;
    }
    function session() { try { var S = window.JouyaSync && window.JouyaSync.session && window.JouyaSync.session(); return S && S.access_token ? S : null; } catch (e) { return null; } }
    function authHeaders(S) { return { 'apikey': CFG.supabaseAnonKey, 'Authorization': 'Bearer ' + S.access_token, 'Content-Type': 'application/json' }; }
    function rpc(fn, body) {
        var S = session(); if (!S || !ON_UNIFIED) return Promise.reject(new Error('no_session'));
        return _fetch.call(window, rpcUrl(fn), { method: 'POST', headers: authHeaders(S), body: JSON.stringify(body || {}) })
            .then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} if (!r.ok) { var er = new Error((j && j.message) || ('HTTP ' + r.status)); er.status = r.status; throw er; } return j; }); });
    }
    function wsId() { var S = session(); return (S && S.workspaceId) || rget(P + 'ws:' + MOD) || null; }

    // ═════════════════════════ (APEX 2.1.3) کاربرانِ کسب‌وکار: ورود با نام کاربری ═════════════════════════
    //  مالک با ایمیلِ خودش و هر کارمند با «نام کاربری» (که مالک در فورمِ کارمند ساخته) وارد می‌شود.
    //  جابه‌جاییِ کاربر روی همین دستگاه «هیچ داده‌ای پاک نمی‌کند»: هر دو عضوِ همین کسب‌وکارند و دادهٔ
    //  دستگاه همان دادهٔ همین کسب‌وکار است. پیش از جابه‌جایی همهٔ تغییراتِ محلی به سرور فرستاده می‌شود.
    var STAFF_DOMAIN = '@apex-staff.example.com';
    function loginEmail(x) { x = String(x || '').trim().toLowerCase(); return x.indexOf('@') >= 0 ? x : (x ? x + STAFF_DOMAIN : ''); }
    function loginLabel(email) { email = String(email || ''); return email.slice(-STAFF_DOMAIN.length) === STAFF_DOMAIN ? email.slice(0, -STAFF_DOMAIN.length) : email; }
    function refreshMe() {
        var S = session(), ws = wsId();
        if (!S || !ws || !ON_UNIFIED) return Promise.resolve(null);
        return rpc('apex_my_workspaces', {}).then(function (list) {
            if (!Array.isArray(list)) return null;
            rset(P + 'acct_ws', JSON.stringify({ at: Date.now(), list: list }));
            var w = null; list.forEach(function (x) { if (x.workspace_id === ws) w = x; });
            if (w) { saveMe(w, loginLabel(S.email)); try { applyRoleUI(); } catch (e) {} }
            return w;
        }).catch(function () { return null; });
    }
    function staffList() {
        var ws = wsId();
        if (!ws || !session()) return Promise.resolve(rjson(P + 'staff:' + MOD, []) || []);
        return rpc('apex_staff_list', { p_ws: ws }).then(function (j) {
            var l = (j && j.ok && Array.isArray(j.users)) ? j.users : null;
            if (l) { rset(P + 'staff:' + MOD, JSON.stringify(l)); return l; }
            return rjson(P + 'staff:' + MOD, []) || [];
        }).catch(function () { return rjson(P + 'staff:' + MOD, []) || []; });
    }
    function userLogin(login, password) {
        var email = loginEmail(login), ws = wsId();
        if (!email || !password) return Promise.reject(new Error('نام کاربری و رمز را بنویسید'));
        if (!ws) return Promise.reject(new Error('این دستگاه هنوز به حسابِ کسب‌وکار وصل نیست'));
        if (!ON_UNIFIED) return Promise.reject(new Error('این بخش فقط روی سرورِ مشترکِ APEX کار می‌کند'));
        var tok = null;
        return _fetch.call(window, UNIFIED + '/auth/v1/token?grant_type=password', { method: 'POST',
            headers: { apikey: CFG.supabaseAnonKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email, password: password }) })
            .then(function (r) {
                return r.json().catch(function () { return {}; }).then(function (j) {
                    if (!r.ok || !j.access_token) throw new Error(r.status >= 500 ? 'سرور در دسترس نیست' : 'نام کاربری یا رمز نادرست است (یا حساب غیرفعال است)');
                    tok = j; return j;
                });
            }, function () { throw new Error('برای ورودِ کاربر اینترنت لازم است'); })
            .then(function () {
                return _fetch.call(window, rpcUrl('apex_my_workspaces'), { method: 'POST', headers: authHeaders(tok), body: '{}' })
                    .then(function (r) { return r.json(); });
            })
            .then(function (list) {
                var w = null; (Array.isArray(list) ? list : []).forEach(function (x) { if (x.workspace_id === ws) w = x; });
                if (!w) throw new Error('این کاربر عضوِ همین کسب‌وکار نیست');
                // ۱) همهٔ تغییراتِ محلیِ کاربرِ فعلی اول به سرور برود
                var J = window.JouyaSync;
                var flush = Promise.resolve();
                try { if (J && J.pushNow) flush = Promise.race([Promise.resolve(J.pushNow()), new Promise(function (res) { setTimeout(res, 8000); })]); } catch (e) {}
                return flush.then(function () {
                    try { if (J && J.stop) J.stop(); } catch (e) {}
                    // ۲) نشستِ همین کسب‌وکار به کاربرِ تازه سپرده می‌شود (داده دست نمی‌خورد)
                    var cur = {}; try { cur = JSON.parse(localStorage.getItem('jouya_sync_session') || '{}') || {}; } catch (e) {}
                    cur.access_token = tok.access_token; cur.refresh_token = tok.refresh_token;
                    cur.expires_at = Date.now() + ((tok.expires_in || 3600) * 1000);
                    cur.email = (tok.user && tok.user.email) || email; cur.workspaceId = ws;
                    localStorage.setItem('jouya_sync_session', JSON.stringify(cur));
                    w.user_id = (tok.user && tok.user.id) || null;
                    saveMe(w, loginLabel(cur.email));
                    try { audit(ws, 'client.user_login', { login: loginLabel(cur.email), role: w.role, module: MOD }, { headers: authHeaders(tok) }); } catch (e) {}
                    return w;
                });
            });
    }
    function audit(ws, action, detail, init) {
        if (!ws || !ON_UNIFIED) return;
        var h = init && init.headers ? init.headers : (session() ? authHeaders(session()) : null);
        if (!h) return;
        _fetch.call(window, rpcUrl('apex_log'), { method: 'POST', headers: h, body: JSON.stringify({ p_ws: ws, p_action: action, p_detail: detail || {} }) }).catch(function () {});
    }

    // ═════════════════════════ ۷) حسابِ مشترک: ورود و ساختِ حساب در صفحهٔ اپیکس ═════════════════════════
    //  ورود/ثبت‌نام/فراموشیِ رمز/مهمان فقط در صفحهٔ اپیکس انجام می‌شود (نوعیتِ کسب‌وکار همان‌جا
    //  انتخاب می‌شود). صفحهٔ اپیکس داده‌ها را «در حافظه» (window.__APEX.handoff) به ماژول می‌دهد و
    //  این‌جا با همان فرم‌ها و منطقِ خودِ ماژول اجرا می‌شود (ساختِ حساب، فعال‌سازی، سینک…).
    var handoffUsed = false;
    function authOverlay() {
        var o = document.getElementById('auth-screen-overlay');
        if (!o) return null;
        try { var cs = getComputedStyle(o); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return null; } catch (e) {}
        return o;
    }
    function guestActive() { try { return !!(window.JouyaDemo && window.JouyaDemo.status().active); } catch (e) { return false; } }
    function setVal(id, v) {
        var el = document.getElementById(id); if (!el) return;
        el.value = v == null ? '' : v;
        try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    }
    function prefillEmail() {
        try { var S = window.JouyaSync && window.JouyaSync.session && window.JouyaSync.session(); if (S && S.email) return S.email; } catch (e) {}
        // (2.1.26) پس از خروج: ایمیلِ همان اکانتِ روی دستگاه (فقط برای پرکردنِ فرمِ ورود)
        try { var ac = JSON.parse(localStorage.getItem('jouya_user_account') || 'null'); if (ac && ac.email) return String(ac.email); } catch (e) {}
        return '';
    }
    function backToApex(tab) {
        if (A.openAuth) A.openAuth({ tab: tab || 'login', module: MOD, email: prefillEmail() });
    }

    // پیش از ورود به حسابِ موجود: اگر روی این دستگاه دادهٔ دورهٔ مهمانی هست، اول فایلِ JSON
    // گرفته و داده کنار گذاشته می‌شود تا با اطلاعاتِ آن حساب قاطی نشود.
    function guardGuestBeforeLogin(next) {
        var G = window.APEX_GUEST;
        if (!G || !G.hasGuestData()) return next();
        var d = dialog('<h3>اطلاعاتِ دورهٔ مهمانی</h3><p>روی این دستگاه اطلاعاتِ دورهٔ مهمانی ذخیره است. برای این‌که با اطلاعاتِ حسابِ شما ' +
            'قاطی نشود، اول یک فایلِ JSON از آن ذخیره و سپس از این دستگاه کنار گذاشته می‌شود.</p>' +
            '<p class="apx-muted">اگر می‌خواهید همین اطلاعات در حسابِ تازه بماند، به‌جای ورود «ساختِ حساب» را انتخاب کنید.</p>' +
            '<div class="apx-row"><button class="apx-btn pri" data-k="go">ذخیرهٔ فایل و ورود</button><button class="apx-btn" data-k="new">ساختِ حساب</button>' +
            '<button class="apx-btn" data-k="x">انصراف</button></div>');
        d.el.addEventListener('click', function (ev) {
            var k = ev.target.getAttribute && ev.target.getAttribute('data-k'); if (!k) return;
            d.close();
            if (k === 'new') { G.activate(MOD); return; }
            if (k !== 'go') { backToApex('login'); return; }
            G.exportJson().then(function (res) {
                if (!res || !res.ok) { toast('ذخیرهٔ فایل انجام نشد؛ ورود متوقف شد تا اطلاعات از بین نرود.', null, 7000); backToApex('login'); return; }
                G.clearGuestData();
                next();
            });
        });
    }

    // (APEX 2.1.3) «ساخت اکانت جدید»ِ قدیمیِ ماژول دیگر به کاربر نشان داده نمی‌شود؛ ساختِ حساب فقط از
    //  صفحهٔ عمومیِ APEX است. فرمِ قدیمی فقط پنهانی، برای انجامِ همان کارِ قبلی (ساختِ حساب، فعال‌سازی،
    //  سینک) به‌کار می‌رود. اگر خطایی پیش آمد، کاربر با همان پیام و اطلاعاتِ پرشده (بی‌رمز) به صفحهٔ APEX برمی‌گردد.
    var REG_BUSY_TXT = 'در حالِ ساختِ حساب و فعال‌سازی…';
    // ═════ (2.1.31) صفحهٔ «در حالِ…» با همان لوگو و طرحِ صفحهٔ بارگذاریِ همین برنامه ═════
    //  هنگامِ ورود/ساختِ حساب/خروج، به‌جای فرمِ ورودِ قدیمیِ برنامه همین صفحه دیده می‌شود (فقط یک صفحهٔ ورود: صفحهٔ اپیکس).
    var _busyOrig = null, _busyOn = false, _busyMo = null;
    function appTitle() { return (ME && ME.title) || modTitle(MOD); }
    function busyScreen(on, txt) {
        try {
            var L = document.getElementById('jouya-boot-loader'), de = document.documentElement;
            if (!L) return false;
            var tx = L.querySelector('.jbl-text');
            if (on) {
                if (tx && _busyOrig == null) _busyOrig = tx.textContent;
                if (tx && txt) tx.textContent = txt;
                if (!document.getElementById('apx-busy-css')) {
                    var bc = document.createElement('style'); bc.id = 'apx-busy-css';
                    bc.textContent = 'html.apx-busy #jouya-boot-loader{display:flex!important;position:fixed!important;inset:0!important;z-index:2147482000!important;' +
                        'align-items:center!important;justify-content:center!important;background:#ffffff!important;direction:rtl;opacity:1!important;pointer-events:auto!important;' +
                        "font-family:Estedad,'Vazirmatn','Segoe UI',Tahoma,sans-serif;transition:none!important}";
                    (document.head || document.documentElement).appendChild(bc);
                }
                de.classList.add('apx-busy');
                _busyOn = true;
                // اگر خودِ برنامه در این میان پرسشی پرسید (پنجره با دکمه)، صفحهٔ «در حالِ…» کنار می‌رود تا کاربر پاسخ دهد
                if (!_busyMo && window.MutationObserver && document.body) {
                    _busyMo = new MutationObserver(function (ms) {
                        if (!_busyOn) return;
                        ms.forEach(function (m) {
                            Array.prototype.forEach.call(m.addedNodes || [], function (n) {
                                try {
                                    // پنجره‌های خودِ اپیکس (apx-ov) همیشه روی همین صفحه دیده می‌شوند؛ فقط پرسشِ خودِ برنامه آن را کنار می‌زند
                                    if (!n || n.nodeType !== 1 || /^(apx-|jouya-boot)/.test(n.id || '') || (n.classList && n.classList.contains('apx-ov'))) return;
                                    var cs = getComputedStyle(n);
                                    if (cs.position === 'fixed' && (+cs.zIndex || 0) >= 9000 && n.querySelector && n.querySelector('button,input,select')) busyScreen(false);
                                } catch (e) {}
                            });
                        });
                    });
                    _busyMo.observe(document.body, { childList: true });
                }
            } else if (_busyOn) {
                _busyOn = false;
                de.classList.remove('apx-busy');
                try { if (tx && _busyOrig != null) tx.textContent = _busyOrig; } catch (e) {}
            }
            return true;
        } catch (e) { return false; }
    }
    function regBusy(on, txt) {
        // صفحهٔ «در حالِ…» با پایانِ واقعیِ ورود (بسته‌شدنِ صفحهٔ ورودِ برنامه) برداشته می‌شود، نه زودتر
        if (on) { try { busyScreen(true, txt ? String(txt).replace('در حالِ ورود…', 'در حالِ ورود به حسابِ ' + appTitle() + '…') : 'در حالِ ساختِ حسابِ ' + appTitle() + '…'); } catch (e) {} }
        try {
            document.documentElement.classList.toggle('apx-reg-busy', !!on);
            var ov = document.getElementById('auth-screen-overlay'), card = ov && ov.querySelector('.auth-card');
            var el = document.getElementById('apx-reg-busy-msg');
            if (on && card && !el) {
                el = document.createElement('div'); el.id = 'apx-reg-busy-msg';
                card.insertBefore(el, card.firstChild);
            }
            if (on && el) el.textContent = txt || REG_BUSY_TXT;
        } catch (e) {}
    }
    function regBackToApex(h, msg, toLogin) {
        var f = h.f || {};
        regBusy(false);
        var o = { tab: toLogin ? 'login' : 'register', module: MOD, email: f.email || '', error: String(msg || '').replace(/<[^>]*>/g, '') };
        if (!toLogin) o.f = { fullName: f.fullName || '', bizName: f.bizName || '', phone: f.phone || '', address: f.address || '', email: f.email || '', code: f.code || '' };
        try { if (A.openAuth) A.openAuth(o); } catch (e) {}
    }
    // هر جا ماژول خودش به «ساخت اکانت جدید» برود (مثلاً «اکانتی روی این دستگاه نیست») → صفحهٔ APEX
    var _regHandoff = false;
    function noOldRegister() {
        var UI = window.AuthUI;
        if (!UI || UI.__apxNoReg || typeof UI.switchTab !== 'function') return;
        var o = UI.switchTab;
        UI.switchTab = function (tab) {
            if (tab === 'register' && !_regHandoff) { backToApex('register'); return; }
            return o.apply(this, arguments);
        };
        UI.__apxNoReg = true;
    }
    function watchRegister(h, UI) {
        var active = true, registered = false, orig = UI.showAlert;
        var stop = function () { if (!active) return; active = false; if (UI.showAlert !== orig) UI.showAlert = orig; };
        UI.showAlert = function (type, msg) {
            if (active && type === 'success') registered = true;
            if (active && type === 'error') {
                var m = String(msg || '');
                var toLogin = registered || (/ایمیل/.test(m) && /قبلاً/.test(m));
                stop();
                setTimeout(function () { regBackToApex(h, m, toLogin); }, 60);
                return;
            }
            return orig.apply(this, arguments);
        };
        // پایان: صفحهٔ ورودِ ماژول بسته شد (حساب ساخته و وارد شد) یا گاردِ زمان
        var n = 0, t = setInterval(function () {
            n++;
            if (!authOverlay() || n > 240) { clearInterval(t); stop(); regBusy(false); if (n > 240) busyScreen(false); }
        }, 500);
    }

    function watchLoginHandoff(h, UI) {
        var active = true, orig = UI.showAlert;
        var stop = function () { if (!active) return; active = false; if (UI.showAlert !== orig) UI.showAlert = orig; };
        UI.showAlert = function (type, msg) {
            if (active && type === 'error') {
                var m = String(msg || '');
                stop();
                setTimeout(function () {
                    regBusy(false);
                    try { if (A.openAuth) A.openAuth({ tab: 'login', module: MOD, email: h.email || '', error: m.replace(/<[^>]*>/g, '') }); } catch (e) {}
                }, 60);
                return;
            }
            return orig.apply(this, arguments);
        };
        var n = 0, t = setInterval(function () {
            n++;
            if (!authOverlay() || n > 240) { clearInterval(t); stop(); regBusy(false); if (n > 240) busyScreen(false); }
        }, 500);
    }

    // ═════ (2.1.30) وضعیتِ ورودِ همین برنامه برای گزارشِ تشخیصی (بی‌نام و بی‌ایمیل؛ ایمیل فقط به‌صورتِ نشانِ درهم) ═════
    function _eh(x) { x = lowerEmail(x); if (!x) return ''; var h = 5381; for (var i = 0; i < x.length; i++) h = ((h << 5) + h + x.charCodeAt(i)) >>> 0; return h.toString(36); }
    function authSnap() {
        var o = {};
        try {
            var S = session(), ac = null;
            try { ac = window.AuthDB && window.AuthDB.getAccount && window.AuthDB.getAccount(); } catch (e) {}
            o.acct = !!ac; o.ae = _eh(ac && ac.email); o.se = _eh(S && S.email); o.sess = !!S; o.ws = !!wsId();
            try { o.lo = !!(window.AuthDB && window.AuthDB.isLoggedOut && window.AuthDB.isLoggedOut()); } catch (e) {}
            try { var L = window.AuthDB && window.AuthDB.getLicense && window.AuthDB.getLicense(); o.lic = !!(L && L.code); } catch (e) {}
            try { o.linked = !!(window.JouyaAuth && window.JouyaAuth.isLinked && window.JouyaAuth.isLinked()); } catch (e) {}
            o.demo = demoOn(); o.ro = guestRO();
            var oe = document.getElementById('auth-screen-overlay'); o.ov = oe ? (authOverlay() ? 'vis' : 'hid') : 'none';
            o.hide = document.documentElement.classList.contains('apx-hide-auth'); o.boot = bootBusy();
            try { o.aok = localStorage.getItem('jouya_android_login_ok') || ''; } catch (e) {}
            o.h = A.handoff ? A.handoff.mode : (A.handoffActive ? 'active' : '');
        } catch (e) { o.err = String((e && e.message) || e).slice(0, 80); }
        return o;
    }
    // (2.1.30) «خروج از حساب» همیشه به صفحهٔ ورودِ اپیکس می‌رسد — هر حالتی که برنامه پس از بارگذاریِ دوباره داشته باشد
    //  (پیش از این روی بعضی گوشی‌ها برنامه پس از خروج دوباره با صفحهٔ خالی و بی‌حساب باز می‌شد). منطقِ خروجِ خودِ ماژول
    //  همان قبلی است (تغییرهای همگام‌نشده اول به سرور؛ هیچ داده‌ای پاک نمی‌شود)؛ فقط مقصدِ پس از آن قطعی شد.
    var _afterLogout = false;
    try {
        var _alo = rjson(P + 'after_logout', null);
        if (_alo) { rdel(P + 'after_logout'); if (_alo.m === MOD && Date.now() - (+_alo.at || 0) < 180000 && !A.handoff) _afterLogout = true; }
    } catch (e) {}
    if (_afterLogout) {
        _afterLogout = false;
        try { APEX_DIAG.log('after_logout', { early: 1 }); } catch (e) {}
        var _alShow = function () { busyScreen(true, 'در حالِ خروج از حسابِ ' + appTitle() + '…'); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _alShow); else _alShow();
        try { if (A.openAuth) A.openAuth({ tab: 'login', module: MOD, email: prefillEmail() }); } catch (e) {}
    }
    (function wrapLogout(n) {
        var U = window.AuthUI;
        if (U && typeof U._confirmLogout === 'function') {
            if (U._confirmLogout.__apx) return;
            var f = U._confirmLogout;
            U._confirmLogout = function () {
                try { rset(P + 'after_logout', JSON.stringify({ m: MOD, at: Date.now() })); APEX_DIAG.log('logout', authSnap()); } catch (e) {}
                // (2.1.31) پس از خروج مستقیم صفحهٔ ورودِ اپیکس (بی‌بارگذاریِ دوبارهٔ کلِ برنامه) — همان منطقِ خروجِ برنامه
                try { var _ao = JSON.stringify({ tab: 'login', module: MOD, email: prefillEmail() }); if (A.rawSet) A.rawSet(P + 'auth', _ao); else rset(P + 'auth', _ao); } catch (e) {}
                busyScreen(true, 'در حالِ خروج از حسابِ ' + appTitle() + '…');
                return f.apply(this, arguments);
            };
            U._confirmLogout.__apx = 1;
            return;
        }
        if (n < 240) setTimeout(function () { wrapLogout(n + 1); }, 500);
    })(0);

    // ═════ (2.1.29) ورود با حسابی دیگر، وقتی همین برنامه روی این دستگاه هنوز با حسابِ قبلی باز است ═════
    //  پیش از این، اگر ماژول از قبل وارد بود (حسابِ دیگر، حسابِ فقط‌محلی، یا مهمانیِ تمام‌شده)، صفحهٔ ورودِ
    //  ماژول ساخته نمی‌شد و ورودِ صفحهٔ اپیکس بی‌صدا کنار گذاشته می‌شد؛ کاربر حسابِ قبلی (یا برنامهٔ خالی)
    //  را می‌دید و اطلاعاتِ حسابِ خودش روی این دستگاه نمی‌آمد. اکنون همان «خروج از حساب»ِ خودِ ماژول انجام
    //  می‌شود (تغییرهای همگام‌نشدهٔ حسابِ قبلی اول به سرورِ خودش فرستاده می‌شود؛ هیچ داده‌ای پاک نمی‌شود)
    //  و سپس ورود با حسابِ انتخاب‌شده ادامه می‌یابد — دقیقاً مثلِ وقتی که کاربر خودش خارج و دوباره وارد شود.
    function lowerEmail(x) { return String(x || '').trim().toLowerCase(); }
    function handoffEmail(h) { return lowerEmail(h && (h.mode === 'register' ? (h.f || {}).email : h.email)); }
    function moduleAcctEmail() {
        var S = session(); if (S && S.email) return lowerEmail(S.email);
        try { var a = window.AuthDB && window.AuthDB.getAccount && window.AuthDB.getAccount(); return lowerEmail(a && a.email); } catch (e) { return ''; }
    }
    // برنامه واقعاً با همین حساب وارد و به سرور وصل است؟ (نشستِ ابریِ همین ایمیل)
    function inAs(em) { var S = session(); return !!(S && em && lowerEmail(S.email) === em); }
    function demoOn() { try { return !!(window.JouyaDemo && window.JouyaDemo.isActive && window.JouyaDemo.isActive()); } catch (e) { return false; } }
    function guestRO() { try { return !!(window.APEX_GUEST && window.APEX_GUEST.isExpiredMode && window.APEX_GUEST.isExpiredMode()); } catch (e) { return false; } }
    function needAcctSwitch(h) {
        if (!h || (h.mode !== 'login' && h.mode !== 'register') || h._sw) return false;
        if (!window.AuthUI || !window.AuthDB || typeof window.AuthDB.logoutSession !== 'function') return false;   // فقط استور/پمپ
        var em = handoffEmail(h); if (!em) return false;
        // بی‌اینترنت حسابِ دیگر باز نمی‌شود؛ پس حسابِ فعلی هم بسته نمی‌شود (تغییرهایش اول باید به سرورش برسد)
        if (navigator.onLine === false) return false;
        if (demoOn() || guestRO()) return h.mode === 'login';         // مهمان → ورود: اول اطلاعاتِ مهمان (ساختِ حساب: اطلاعاتِ مهمان در حسابِ تازه می‌ماند)
        var cur = moduleAcctEmail();
        if (!cur) return h.mode === 'login';                           // (2.1.30) برنامه بی‌هیچ حسابی باز مانده است
        if (cur !== em) return true;                                   // حسابِ دیگری در همین برنامه باز است
        if (cur === em && !session()) return true;   // همان حساب ولی وصل به سرور نیست
        return false;
    }
    function switchAccountThen(h) {
        h._sw = 1;
        try { var _sn = authSnap(); _sn.mode = h.mode; _sn.he = _eh(handoffEmail(h)); APEX_DIAG.log('ho_switch', _sn); } catch (e) {}
        var msg = document.createElement('div');
        msg.id = 'apx-acct-switch';
        msg.style.cssText = 'position:fixed;inset:0;background:#f1f5f9;z-index:2147483646;display:flex;align-items:center;justify-content:center;font:700 15px Vazirmatn,Tahoma,sans-serif;direction:rtl;color:#475569';
        msg.textContent = 'در حالِ ورود…';
        var finish = function () {
            if (finish.done) return; finish.done = true;
            var reload = function () {
                if (A.handoffReload) { A.handoffReload(h, MOD); return; }
                try { location.reload(); } catch (e) {}
            };
            try {
                if (window.JouyaStore && typeof window.JouyaStore.whenSaved === 'function') {
                    var t = setTimeout(reload, 8000);
                    window.JouyaStore.whenSaved().then(function () { clearTimeout(t); reload(); }, function () { clearTimeout(t); reload(); });
                    return;
                }
            } catch (e) {}
            reload();
        };
        var logout = function () {
            if (!busyScreen(true, 'در حالِ ورود به حسابِ ' + appTitle() + '…')) { try { (document.body || document.documentElement).appendChild(msg); } catch (e) {} }
            // همان کارهای «خروج از حساب»ِ ماژول (AuthUI._confirmLogout)، بی‌پنجرهٔ تأیید و بی‌بارگذاریِ خودکارش
            try { ['jouya_gdrive_token', 'jouya_gdrive_email', 'jouya_gdrive_name'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
            try { window.AuthDB.logoutSession(); } catch (e) {}
            try {
                if (window.JouyaAuth && typeof window.JouyaAuth.logout === 'function') {
                    Promise.resolve(window.JouyaAuth.logout()).catch(function () {}).then(finish);
                    setTimeout(finish, 8000);
                    return;
                }
                if (window.JouyaSync && typeof window.JouyaSync.signOut === 'function') window.JouyaSync.signOut();
            } catch (e) {}
            setTimeout(finish, 300);
        };
        // مهمان: همان قاعدهٔ همیشگی — اول فایلِ JSONِ اطلاعاتِ مهمان، بعد ورود (تا با حساب قاطی نشود)
        if (h.mode === 'login' && (demoOn() || guestRO())) { guardGuestBeforeLogin(logout); return; }
        logout();
    }

    var _forgotUntil = 0;
    function runHandoff(h) {
        handoffUsed = true;
        if (h.mode === 'register' || h.mode === 'login') A.handoffActive = true;   // تا پایانِ کار، صفحهٔ ورود بماند
        if (h.mode === 'register') rset(P + 'add_business', MOD);   // ساختِ همین نوع، حتی اگر ایمیل کسب‌وکارِ دیگری هم دارد
        // (2.1.25) مهمان: صفحهٔ ورودِ قدیمی اصلاً نشان داده نشود؛ مستقیم برنامه به‌صورتِ مهمان باز شود
        if (h.mode !== 'guest') showAuthUI();
        var UI = window.AuthUI;
        try {
            if (h.mode === 'register') {
                regBusy(true);
                watchRegister(h, UI);
                noOldRegister();
                _regHandoff = true;
                try { UI.switchTab('register'); } finally { _regHandoff = false; }
                var f = h.f || {};
                setVal('auth-reg-fullname', f.fullName); setVal('auth-reg-store', f.bizName);
                setVal('auth-reg-phone', f.phone); setVal('auth-reg-address', f.address);
                setVal('auth-reg-email', f.email); setVal('auth-reg-password', f.password);
                setVal('auth-reg-password2', f.password); setVal('auth-reg-license', f.code);
                if (f.logo) {
                    UI._logoData = f.logo;
                    var pv = document.getElementById('auth-logo-preview');
                    if (pv) pv.innerHTML = '<img src="' + f.logo + '" style="max-width:100%;max-height:100%;border-radius:8px">';
                }
                UI.handleRegister();
            } else if (h.mode === 'login') {
                // (APEX 2.1.3) صفحهٔ ورودِ قدیمیِ ماژول دیده نشود؛ خطا → صفحهٔ ورودِ APEX با همان پیام
                regBusy(true, 'در حالِ ورود…');
                watchLoginHandoff(h, UI);
                UI.switchTab('login');
                setVal('auth-login-email', h.email); setVal('auth-login-password', h.password);
                guardGuestBeforeLogin(function () { UI.handleLogin(); });
            } else if (h.mode === 'forgot') {
                _forgotUntil = Date.now() + 10 * 60 * 1000;   // فرمِ «فراموشیِ رمز» تا ۱۰ دقیقه بماند
                UI.openForgotPassword();
                setTimeout(function () { setVal('auth-forgot-email', h.email); }, 50);
            } else if (h.mode === 'guest') {
                var okG = false;
                if (window.JouyaDemo) okG = window.JouyaDemo.start() !== false;
                if (okG) { _guestUntil = Date.now() + 30000; try { rset(P + 'guest:' + MOD, '1'); rdel(P + 'guest_go:' + MOD); } catch (e) {} }
                else showAuthUI();   // مهمانی ممکن نبود (پیامِ خودِ برنامه دیده شود)
            }
        } catch (e) { try { console.warn('[apex] handoff', e); } catch (_) {} }
    }

    // دکمهٔ «صفحهٔ حسابِ اپیکس» روی فرمِ ماژول (وقتی کاربر به هر دلیل این‌جا مانده است)
    function addBackLink(ov) {
        if (!ov || document.getElementById('apx-auth-back')) return;
        var box = ov.querySelector('.auth-tabs') || ov.firstElementChild || ov;
        var b = document.createElement('button');
        b.id = 'apx-auth-back'; b.type = 'button'; b.textContent = '← صفحهٔ حسابِ APEX';
        b.style.cssText = 'display:block;margin:0 auto 10px;background:none;border:0;color:#2563eb;font:inherit;font-weight:700;cursor:pointer';
        b.onclick = function () { backToApex('login'); };
        try { box.parentNode.insertBefore(b, box); } catch (e) {}
    }

    // صفحهٔ ورودِ ماژول تا تصمیم پنهان می‌ماند (تا پیش از رفتن به صفحهٔ اپیکس دیده نشود)
    function showAuthUI() { try { document.documentElement.classList.remove('apx-hide-auth'); } catch (e) {} }
    // ماژول هنوز در حالِ بارگذاریِ فایل‌هایش است؟ (لودرِ بوتِ index.htmlِ ماژول)
    function bootBusy() { try { var bt = window.__apexBoot; return !!(bt && typeof bt.booting === 'function' && bt.booting()); } catch (e) { return false; } }
    // شروعِ مهمانی در جریان است (شروعِ JouyaDemo ناهمگام است) → تا فعال‌شدنش صفحهٔ ورود نه دیده شود نه به صفحهٔ اپیکس برگردد
    var _guestUntil = 0;
    function guestStarting() {
        if (!_guestUntil) return false;
        var act = false; try { act = !!(window.JouyaDemo && window.JouyaDemo.isActive()); } catch (e) {}
        if (act || Date.now() > _guestUntil) { _guestUntil = 0; return false; }
        return true;
    }
    try {
        document.documentElement.classList.add('apx-hide-auth');
        var hs = document.createElement('style');
        hs.textContent = 'html.apx-hide-auth #auth-screen-overlay{opacity:0!important;pointer-events:none!important}' +
            // (APEX 2.1.3) تبِ «ساخت اکانت جدید»ِ قدیمی برداشته شد؛ هنگامِ ساختِ حساب فقط پیامِ «در حال…»
            '#auth-screen-overlay .auth-tab[data-tab="register"]{display:none!important}' +
            'html.apx-reg-busy #auth-screen-overlay .auth-card>*:not(#apx-reg-busy-msg){visibility:hidden!important}' +
            '#apx-reg-busy-msg{display:none}html.apx-reg-busy #apx-reg-busy-msg{display:block;text-align:center;padding:40px 10px;font-weight:700;color:#1e3a5f}';
        (document.head || document.documentElement).appendChild(hs);
        // گاردِ زمان: ۸ ثانیه «پس از پایانِ بارگذاریِ ماژول» (نه از لحظهٔ شروع)؛ روی گوشیِ کُند بارگذاری خودش
        // بیش از ۸ ثانیه طول می‌کشد و صفحهٔ ورودِ ماژول نباید پیش از تصمیمِ نهایی دیده شود. (2.1.27)
        (function () {
            var t0 = Date.now(), tb = 0;
            var iv = setInterval(function () {
                if (!bootBusy()) { if (!tb) tb = Date.now(); if (Date.now() - tb >= 8000) { clearInterval(iv); showAuthUI(); return; } }
                if (Date.now() - t0 > 120000) { clearInterval(iv); showAuthUI(); }
            }, 250);
        })();
    } catch (e) {}

    // (2.1.26) صفحهٔ ورودِ ماژول که فقط به دستِ همین پل پنهان است (apx-hide-auth) هم «هست» حساب شود؛
    //  وگرنه پس از «خروج از حساب» تا ۸ ثانیه داشبوردِ ماژول بی‌حساب دیده و قابلِ کلیک می‌ماند.
    function hiddenOverlay() {
        try {
            if (!document.documentElement.classList.contains('apx-hide-auth')) return null;
            if (bootBusy()) return null;   // تا پایانِ بارگذاری تصمیمی گرفته نمی‌شود
            var o = document.getElementById('auth-screen-overlay'); if (!o) return null;
            var cs = getComputedStyle(o); if (cs.display === 'none' || cs.visibility === 'hidden') return null;
            return o;
        } catch (e) { return null; }
    }
    // (2.1.31) نامِ کسب‌وکار در سرِ داشبورد همیشه همان نامِ تنظیمات باشد (پس از ورود/همگام‌سازی هم تازه شود)
    function brandFix() {
        try {
            var el = document.getElementById('dashboard-store-info-panel');
            if (!el || !window.db || typeof window.db.getSettings !== 'function') return;
            var n = String((window.db.getSettings() || {}).storeName || '').trim();
            var shown = function () { var x = el.querySelector('.dsi-name'); return x ? String(x.textContent || '').trim() : ''; };
            if (!n || shown() === n) return;
            try { if (typeof window._renderDashboardStoreInfo === 'function') window._renderDashboardStoreInfo(); } catch (e) {}
            // (2.1.33) اگر نمایشِ قبلی نام را ننوشت (مثلاً راه‌اندازیِ ناقص در نسخهٔ پیشینِ اندروید)، مستقیم از همان رندرِ داشبورد
            if (shown() !== n) { try { if (typeof window.ndRenderBrand === 'function') window.ndRenderBrand(); } catch (e) {} }
        } catch (e) {}
    }
    try {
        var _bfT = null;
        window.addEventListener('jouya-data-change', function () { clearTimeout(_bfT); _bfT = setTimeout(brandFix, 500); });
    } catch (e) {}
    var _bootLogged = false;
    function bootDone() {
        if (_bootLogged || bootBusy()) return;
        _bootLogged = true;
        setTimeout(function () {
            try {
                var st = (window.__apexBoot && window.__apexBoot.stats) || null, pf = document.getElementById('personForm');
                var nm = document.querySelector('#dashboard-store-info-panel .dsi-name'), sn = '';
                try { sn = String(((window.db && window.db.getSettings && window.db.getSettings()) || {}).storeName || ''); } catch (e) {}
                APEX_DIAG.log('boot_done', { st: st, pf: pf ? typeof pf.onsubmit : 'none', nl: sn.length, bl: nm ? String(nm.textContent || '').trim().length : -1, s: authSnap() });
            } catch (e) {}
            brandFix();
        }, 1500);
        var k = 0, iv = setInterval(function () { brandFix(); if (++k >= 10) { clearInterval(iv); setInterval(brandFix, 10000); } }, 3000);
    }
    var _hoIdle = 0, _hoGone = 0;
    function watchAuth() {
        var stable = 0, waited = 0;
        var t = setInterval(function () {
            bootDone();
            var ov = authOverlay() || (A.handoff || A.handoffActive ? null : hiddenOverlay());
            noOldRegister();
            // ورود/ساختِ حساب کامل شد. (2.1.29) فقط وقتی صفحهٔ ورود واقعاً رفته باشد (برداشته شده یا چند لحظه پیاپی
            //  پنهان)؛ پنهان‌شدنِ یک‌لحظه‌ایِ آن در میانهٔ ورود (گوشیِ کُند، حسابِ چندبرنامه‌ای) دیگر کاربر را به
            //  صفحهٔ ورودِ اپیکس برنمی‌گرداند.
            if (A.handoffActive && !A.handoff) {
                if (!ov) { if (!document.getElementById('auth-screen-overlay') || ++_hoGone >= 4) { A.handoffActive = false; _hoGone = 0; busyScreen(false); setTimeout(brandFix, 800); setTimeout(brandFix, 4000); } }
                else _hoGone = 0;
            }
            // (2.1.30) پس از «خروج از حساب» → همان لحظه صفحهٔ ورودِ اپیکس (برنامه هر حالتی داشته باشد)
            if (_afterLogout && !A.handoff && !bootBusy()) {
                _afterLogout = false; clearInterval(t);
                var _as = authSnap();
                try { APEX_DIAG.log(_as.ov === 'none' ? 'logout_loop' : 'after_logout', _as); } catch (e) {}
                try { if (window.AuthDB && window.AuthDB.logoutSession && !window.AuthDB.isLoggedOut()) window.AuthDB.logoutSession(); } catch (e) {}
                if (guestActive()) { backToApex('login'); return; }
                var _gone = false, _go = function () { if (_gone) return; _gone = true; backToApex('login'); };
                if (_as.ov === 'none') { try { var _ut = setTimeout(_go, 2500); APEX_DIAG.upload().then(function () { clearTimeout(_ut); _go(); }, _go); return; } catch (e) {} }
                try { if (window.JouyaStore && typeof window.JouyaStore.whenSaved === 'function') { var _tt = setTimeout(_go, 3000); window.JouyaStore.whenSaved().then(function () { clearTimeout(_tt); _go(); }, function () { clearTimeout(_tt); _go(); }); return; } } catch (e) {}
                _go(); return;
            }
            // ۱) کاری که صفحهٔ اپیکس فرستاده
            if (A.handoff) {
                waited++;
                // (2.1.25) صفحهٔ ورودِ ماژول ساخته شده ولی هنوز پنهان است (تا صفحهٔ قدیمی دیده نشود) → کار همان لحظه انجام شود
                var ovEl = ov || document.getElementById('auth-screen-overlay');
                if (A.handoff.mode === 'guest' && ovEl && window.JouyaDemo) { var hg = A.handoff; A.handoff = null; runHandoff(hg); return; }
                if (ovEl && window.AuthUI && (ov || waited >= 3)) { var h = A.handoff; A.handoff = null; try { APEX_DIAG.log('ho_run', { mode: h.mode, he: _eh(handoffEmail(h)), sw: !!h._sw, s: authSnap() }); } catch (e) {} runHandoff(h); return; }
                // (2.1.29) برنامه از قبل با حسابِ دیگری (یا فقط‌محلی/مهمان) باز است → خروج از آن و ورود با حسابِ انتخاب‌شده
                if (!ovEl && !bootBusy()) {
                    _hoIdle++;
                    if (_hoIdle >= 4 && needAcctSwitch(A.handoff)) { var hs2 = A.handoff; A.handoff = null; handoffUsed = true; switchAccountThen(hs2); return; }
                    // (2.1.30) پس از خروج از حسابِ قبلی هم صفحهٔ ورودِ برنامه ساخته نشد → همان صفحهٔ ورود ساخته و ورود ادامه یابد
                    var hx = A.handoff;
                    if (_hoIdle >= 6 && hx._sw && !hx._forced && (hx.mode === 'login' || hx.mode === 'register') && handoffEmail(hx) && !inAs(handoffEmail(hx)) &&
                        window.AuthUI && typeof window.AuthUI._buildAuthScreen === 'function' && navigator.onLine !== false) {
                        hx._forced = 1;
                        try { APEX_DIAG.log('ho_force', authSnap()); } catch (e) {}
                        try { if (window.AuthDB && !window.AuthDB.isLoggedOut()) window.AuthDB.logoutSession(); } catch (e) {}
                        try { window.AuthUI._buildAuthScreen(); } catch (e) {}
                        waited = 0; return;
                    }
                } else _hoIdle = 0;
                if (waited > 60) {   // ماژول از قبل وارد بود
                    var hd = A.handoff; A.handoff = null; handoffUsed = true;
                    // (2.1.30) اگر با حسابِ دیگری جز حسابِ خواسته‌شده باز مانده، بی‌صدا رها نمی‌شود: گزارش + بازگشت به صفحهٔ ورود
                    try {
                        var _ds = authSnap(); _ds.mode = hd.mode; _ds.he = _eh(handoffEmail(hd)); _ds.sw = !!hd._sw;
                        var _bad = (hd.mode === 'login' || hd.mode === 'register') && handoffEmail(hd) && !inAs(handoffEmail(hd));
                        APEX_DIAG.log(_bad ? 'ho_fail' : 'ho_drop', _ds);
                        if (_bad && A.openAuth && window.AuthUI) {
                            clearInterval(t);
                            APEX_DIAG.upload();
                            setTimeout(function () { A.openAuth({ tab: 'login', module: MOD, email: hd.mode === 'register' ? (hd.f || {}).email : hd.email, error: 'ورود به این برنامه کامل نشد؛ لطفاً دوباره وارد شوید.' }); }, 1200);
                        }
                    } catch (e) {}
                }
                return;
            }
            // (2.1.25) رفتن به همین برنامه به‌صورتِ مهمان در راه بود ولی برنامه پیش از شروع بسته شد → همان مهمانی ادامه یابد
            try {
                var gg = +(rget(P + 'guest_go:' + MOD) || 0);
                if (gg && !session() && window.JouyaDemo && document.getElementById('auth-screen-overlay')) {
                    rdel(P + 'guest_go:' + MOD);
                    if (Date.now() - gg < 7 * 86400000) { runHandoff({ mode: 'guest' }); return; }
                }
            } catch (e) {}
            if (guestStarting()) { try { document.documentElement.classList.add('apx-hide-auth'); } catch (e) {} stable = 0; return; }
            if (!ov) { stable = 0; return; }
            if (A.handoffActive || Date.now() < _forgotUntil) { showAuthUI(); addBackLink(ov); stable = 0; return; }
            // ۲) صفحهٔ ورود/ساختِ حسابِ خودِ ماژول (پس از خروج، پایانِ مهمانی، …) → همیشه صفحهٔ اپیکس
            //    (APEX 2.1.3: صفحهٔ قدیمیِ «ساخت اکانت جدید» دیگر به کاربر نشان داده نمی‌شود)
            if (++stable >= 3) {
                clearInterval(t);
                var rp = document.getElementById('auth-panel-register');
                var wantReg = (rp && rp.classList.contains('active')) || (function () { try { return localStorage.getItem('__jouya_demo_goto_register') === '1'; } catch (e) { return false; } })();
                try { localStorage.removeItem('__jouya_demo_goto_register'); } catch (e) {}
                backToApex(wantReg ? 'register' : 'login');
            }
        }, 350);
    }

    function applyNewBiz() {
        var nb = rjson(P + 'newbiz:' + MOD, null);
        if (!nb || typeof nb !== 'object') return true;
        if (nb.at && Date.now() - nb.at > 30 * 86400000) { rdel(P + 'newbiz:' + MOD); return true; }
        try {
            var UIx = window.EDUI || window.HOSUI;
            if (UIx && UIx.d && UIx.d.settings && UIx.d.saveSettings) {
                if (!(window.EDU || window.HOS).Auth.session()) return false;
                var st = UIx.d.settings(), o = {};
                if (!st.name && nb.name) o.name = nb.name;
                if (!st.phone && nb.phone) o.phone = nb.phone;
                if (!st.address && nb.address) o.address = nb.address;
                if (Object.keys(o).length) UIx.d.saveSettings(o);
                rdel(P + 'newbiz:' + MOD); return true;
            }
            if (window.db && typeof db.getSettings === 'function' && typeof db.saveSettings === 'function') {
                if (!session()) return false;
                var s0 = db.getSettings() || {}, ch = false;
                var DEF_N = { '': 1, 'فروشگاه من': 1, 'پمپ استیشن من': 1 }, DEF_P = { '': 1, '۰۷۸۰۰۰۰۰۰۰': 1 }, DEF_A = { '': 1, 'کابل، افغانستان': 1 };
                if (nb.name && DEF_N[String(s0.storeName || '').trim()]) { s0.storeName = nb.name; ch = true; }
                if (nb.phone && DEF_P[String(s0.storePhone || '').trim()]) { s0.storePhone = nb.phone; ch = true; }
                if (nb.address && DEF_A[String(s0.storeAddress || '').trim()]) { s0.storeAddress = nb.address; ch = true; }
                if (ch) db.saveSettings(s0);
                rdel(P + 'newbiz:' + MOD); return true;
            }
        } catch (e) {}
        return false;
    }
    // ═════════════════════════ ۸) راه‌اندازی پس از بالا آمدنِ ماژول ═════════════════════════
    function onReady() {
        var tries = 0;
        var t = setInterval(function () {
            tries++;
            var ok = installGuards();
            applyRoleUI();
            if ((ok && tries > 4) || tries > 40) clearInterval(t);
        }, 500);
        // (APEX 2.1.4) نقشِ تعریف‌شدهٔ کارمند با سینک می‌آید/تغییر می‌کند → نمای منو و گراف‌ها تازه شود
        var _rt = null;
        window.addEventListener('jouya-data-change', function () {
            if (effRole() === 'owner') return;
            clearTimeout(_rt); _rt = setTimeout(function () { try { applyRoleUI(); } catch (e) {} }, 400);
        });
        // (APEX 2.1.3) نقش و صلاحیت‌های کاربرِ واردشده از سرور تازه شود (تغییراتِ مالک فوراً اعمال شود)
        setTimeout(function () { try { refreshMe(); } catch (e) {} }, 3000);
        // (2.1.26) اپلیکیشنی که از «افزودنِ اپلیکیشن» ساخته شد: نام، تماس و آدرسِ واردشده یک بار در اطلاعاتِ همان برنامه
        //  نوشته می‌شود (فقط اگر خالی یا مقدارِ پیش‌فرض باشد؛ اطلاعاتی که کاربر نوشته دست نمی‌خورد).
        var _nbTry = 0, _nbT = setInterval(function () { if (++_nbTry > 40 || applyNewBiz()) clearInterval(_nbT); }, 1500);
        // (APEX 2.1.3) پشتیبانِ خودکارِ روزانه (پس از بالا آمدنِ کاملِ برنامه)
        setTimeout(function () { try { safeDaily(); } catch (e) {} }, 20000);
        // (2.1.28) گزارشِ تشخیصی: زمانِ آماده‌شدن؛ و اگر رویدادِ مهمی (بسته‌شدنِ ناگهانی، خطای راه‌اندازی، ثبتِ ناموفق)
        //  ثبت شده بود، خودکار به سرور فرستاده می‌شود تا پشتیبانی بدونِ کارِ اضافهٔ کاربر ببیند.
        try {
            var _bootInfo = { up_ms: Date.now() - ((window.performance && performance.timing && performance.timing.navigationStart) || Date.now()), ps: typeof window.psSwitchTab, forms: (function () { var o = {}; ['personForm', 'productForm', 'salesForm', 'expenseForm'].forEach(function (id) { var f = document.getElementById(id); if (f) o[id] = typeof f.onsubmit; }); return o; })() };
            _bootInfo.auth = authSnap();
            try { var _u = rjson(P + 'mods_used', []); if (!Array.isArray(_u)) _u = []; if (_u.indexOf(MOD) === -1) { _u.push(MOD); rset(P + 'mods_used', JSON.stringify(_u.slice(-8))); } } catch (e) {}
            APEX_DIAG.log('ready', _bootInfo);
            setTimeout(function () { try { APEX_DIAG.log('auth5', authSnap()); } catch (e) {} }, 5000);
            // (2.1.28) بستهٔ بروزرسانی همین که برنامه کامل بالا آمد «سالم» حساب می‌شود (نه ۶ ثانیه بعد)؛ پیش از این اگر کاربر
            //  در همان چند ثانیه چیزی ثبت می‌کرد و صفحه دوباره بار می‌شد، نسخهٔ تازه «خراب» حساب و نسخهٔ قدیمیِ نصبی باز می‌شد.
            try { var _tr = rjson(P + 'ota_trial', null); if (_tr) APEX_DIAG.log('ota_trial', _tr); var _bad = rjson(P + 'ota_bad', null); if (_bad && Object.keys(_bad).length) APEX_DIAG.log('ota_bad', _bad); } catch (e) {}
            try { if (A.OTA) A.OTA.confirm(); } catch (e) {}
            setTimeout(function () {
                var sent = +(rget(P + 'diag_sent') || 0);
                var imp = APEX_DIAG.all().some(function (x) { return x.t > sent && /^(abrupt_end|init_fail|native_submit|heal_fail|logout|after_logout|logout_loop|ho_run|ho_switch|ho_drop|ho_fail|ho_force|ota_check|ota_mirror)$/.test(x.ev); });
                if (imp) APEX_DIAG.upload();
            }, 10000);
        } catch (e) {}
        // بروزرسانیِ مستقیم: نسخهٔ فعلی سالم بالا آمد → تأیید؛ سپس بستهٔ تازه در پس‌زمینه
        setTimeout(function () {
            try { if (A.OTA) A.OTA.confirm(); } catch (e) {}
            try {
                var _used = rjson(P + 'mods_used', []); if (!Array.isArray(_used)) _used = [];
                var _others = _used.filter(function (x) { return x !== MOD && x !== 'core'; });
                var _nb = !!(A.current && !A.current.bundle), _lf = +(rget(P + 'ota_force_at') || 0), _force = NATIVE && _nb && Date.now() - _lf > 10 * 60000;
                // (2.1.33) دریافتِ بسته‌ای که نیمه‌کاره ماند (بسته‌شدنِ برنامه/رفتن به اپِ دیگر در حینِ دانلود) یا ناموفق بود،
                //  ۳۰ دقیقه منتظر نمی‌ماند: در بازشدنِ بعدی و هر ۲ دقیقه دوباره امتحان می‌شود. اول بستهٔ همین اپ و هسته
                //  (کوچک‌تر و لازم‌تر)، بعد اپ‌های دیگرِ همین دستگاه.
                var _inflight = +(rget(P + 'ota_inflight') || 0), _retry = rjson(P + 'ota_retry', null);
                if (NATIVE && (_inflight || (_retry && _retry.n))) _force = true;
                if (_force) rset(P + 'ota_force_at', String(Date.now()));
                var _tries = 0;
                // (core 2.1.22) آینهٔ بروزرسانی: اگر github.io در دسترس نبود یا جواب نداد (در برخی شبکه‌ها
                //  بارها «Failed to fetch» دیده شد)، همان بسته‌ها از آینهٔ سرورِ اپیکس گرفته می‌شوند. برنامه هر
                //  بسته را مثلِ همیشه با sha256 و امضای خودش می‌سنجد؛ بستهٔ بی‌امضا هرگز ذخیره یا اجرا نمی‌شود.
                //  درخواستِ manifest بیش از ۲۵ ثانیه منتظر نمی‌ماند تا بروزرسانی گیر نکند.
                var _OTA_MIRROR = 'https://osddigmzfrxiryzerlro.supabase.co/storage/v1/object/public/apex-ota/';
                var _otaWB = (function () { try { var C = window.APEX_CONFIG || {}; if (C.ENV === 'test') return ''; var w = String(C.WEB_BASE || '').replace(/\/?$/, '/'); return w === 'https://jouyajan002.github.io/apex/' ? w : ''; } catch (e) { return ''; } })();
                var _otaFetch = function (mirror, fn) {
                    var of = window.fetch;
                    if (!_otaWB || typeof of !== 'function') return mirror ? Promise.resolve(null) : Promise.resolve().then(fn);
                    var wrap = function (u, o) {
                        try {
                            var s = typeof u === 'string' ? u : '';
                            if (s && s.indexOf(_otaWB + 'bundles/') === 0) {
                                var man = s.indexOf(_otaWB + 'bundles/manifest.json') === 0;
                                if (mirror) s = _OTA_MIRROR + s.slice(_otaWB.length);
                                var o2 = {}, k, ac = window.AbortController ? new AbortController() : null, tm = null;
                                for (k in (o || {})) o2[k] = o[k];
                                if (ac) { o2.signal = ac.signal; tm = setTimeout(function () { try { ac.abort(); } catch (e) {} }, man ? 25000 : 900000); }
                                return of.call(window, s, o2).then(function (r) { if (tm) clearTimeout(tm); return r; }, function (e) { if (tm) clearTimeout(tm); throw e; });
                            }
                        } catch (e) {}
                        return of.apply(window, arguments);
                    };
                    window.fetch = wrap;
                    var done = function () { if (window.fetch === wrap) window.fetch = of; };
                    return Promise.resolve().then(fn).then(function (r) { done(); return r; }, function (e) { done(); throw e; });
                };
                var _otaCheck = function (ids, opt) {
                    return _otaFetch(false, function () { return A.OTA.check(ids, opt); }).then(function (r) {
                        var failed = (r && r.error) || (Array.isArray(r) && r.some(function (x) { return String(x).charAt(0) === '✗'; }));
                        if (!failed || !_otaWB) return r;
                        return _otaFetch(true, function () { return A.OTA.check(ids, { force: true }); }).then(function (m) {
                            try { APEX_DIAG.log('ota_mirror', { r: Array.isArray(m) ? m.slice(0, 8) : m }); } catch (e) {}
                            if (!Array.isArray(m)) return r;
                            var ok1 = Array.isArray(r) ? r.filter(function (x) { return String(x).charAt(0) !== '✗'; }) : [];
                            return ok1.concat(m.map(function (x) { return String(x).charAt(0) === '✗' ? String(x).replace('✗ ', '✗ mirror ') : x + ' (mirror)'; }));
                        }, function () { return r; });
                    });
                };
                try { A.otaCheck = _otaCheck; } catch (e) {}   // برای پشتیبانی/آزمون: همان بررسی با آینه
                var _run = function (forced) {
                    if (!(A.OTA && NATIVE)) return;
                    rset(P + 'ota_inflight', String(Date.now()));
                    var _opt = forced ? { force: true } : undefined, _all = [];
                    _otaCheck([MOD, 'core'], _opt).then(function (r1) {
                        if (r1 && r1.skipped) return r1;
                        if (Array.isArray(r1)) _all = _all.concat(r1);
                        if (r1 && r1.error) _all.push('✗ manifest: ' + r1.error);
                        if (!_others.length) return _all;
                        return _otaCheck(_others, { force: true }).then(function (r2) {
                            if (Array.isArray(r2)) _all = _all.concat(r2);
                            if (r2 && r2.error) _all.push('✗ manifest: ' + r2.error);
                            return _all;
                        });
                    }).then(function (res) {
                        rdel(P + 'ota_inflight');
                        if (!Array.isArray(res)) return;
                        var bad = res.filter(function (x) { return x.charAt(0) === '✗'; });
                        try { if (res.length) APEX_DIAG.log('ota_check', { r: res.slice(0, 8), f: !!forced }); } catch (e) {}
                        if (bad.length) {
                            var rt = rjson(P + 'ota_retry', null) || { n: 0 }; rt.n = (rt.n || 0) + 1; rt.at = Date.now();
                            rset(P + 'ota_retry', JSON.stringify(rt));
                            if (++_tries < 6) setTimeout(function () { _run(true); }, 120000);
                        } else { rdel(P + 'ota_retry'); }
                        if (res.length > bad.length) {
                            try { safeSave('preupdate'); } catch (e) {}   // (APEX 2.1.3) پیش از اجرای نسخهٔ تازه
                            // (2.1.34) بروزرسانیِ بی‌صدا (مثلِ واتساپ): پیامِ «باز کردنِ دوباره» نشان داده نمی‌شود؛
                            //  نسخهٔ دریافت‌شده در بازشدنِ بعدیِ برنامه اجرا می‌شود و تغییراتِ آن در «اعلان‌ها» می‌آید.
                        }
                    }).catch(function () { rdel(P + 'ota_inflight'); });
                };
                _run(_force);
            } catch (e) {}
        }, 6000);
    }
    if (document.readyState === 'complete') onReady();
    else window.addEventListener('load', onReady);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchAuth); else watchAuth();

    // ═════════════════════════ (APEX 2.1.3) پشتیبانِ خودکارِ محلی ═════════════════════════
    //  لایهٔ ایمنیِ داده برای هر تغییرِ بعدی: کلِ اطلاعاتِ همین کسب‌وکار (همان قالبِ «دانلود JSON» که
    //  با «ورود JSON» برمی‌گردد) روی خودِ دستگاه نگه داشته می‌شود:
    //   • روزانه یک نسخه (۳ روزِ آخر)
    //   • «پیش از بروزرسانی»: همین که نسخهٔ تازه دریافت شد و پیش از اجرای آن (۲ نسخهٔ آخر)
    //  فقط خواندن است؛ هیچ داده‌ای تغییر نمی‌کند و چیزی به سرور فرستاده نمی‌شود.
    var SAFE_DB = 'apex_safety_' + MOD, SAFE_ST = 'snaps', SAFE_KEEP = { daily: 3, preupdate: 2 };
    function safeOpen() {
        return new Promise(function (res, rej) {
            try {
                var r = indexedDB.open(SAFE_DB, 1);
                r.onupgradeneeded = function () { r.result.createObjectStore(SAFE_ST, { keyPath: 'id' }); };
                r.onsuccess = function () { res(r.result); };
                r.onerror = function () { rej(r.error); };
            } catch (e) { rej(e); }
        });
    }
    function safeTx(mode, fn) {
        return safeOpen().then(function (db) {
            return new Promise(function (res, rej) {
                var t = db.transaction(SAFE_ST, mode), st = t.objectStore(SAFE_ST), out;
                try { out = fn(st); } catch (e) { rej(e); return; }
                t.oncomplete = function () { db.close(); res(out && out.result !== undefined ? out.result : out); };
                t.onerror = function () { db.close(); rej(t.error); };
            });
        });
    }
    function safeList() {
        return safeTx('readonly', function (st) { return st.getAll(); }).then(function (all) {
            return (all || []).map(function (x) { return { id: x.id, kind: x.kind, at: x.at, size: x.size, ver: x.ver }; })
                .sort(function (a, b) { return b.at - a.at; });
        });
    }
    function safeExport() {
        var D = window.db;
        if (!D || typeof D.exportData !== 'function') return null;
        var r = D.exportData();
        if (!r || !r.success || !r.data) return null;
        return JSON.stringify(r.data);
    }
    function curVer() {
        var c = (window.__APEX && window.__APEX.current) || {};
        return ((c.bundle && c.bundle.version) || CFG.SHELL_VERSION || '') + '/' + ((c.core && c.core.version) || '');
    }
    function safeSave(kind) {
        var json = null;
        try { json = safeExport(); } catch (e) { json = null; }
        if (!json || json.length < 20) return Promise.resolve(false);
        var now = Date.now(), rec = { id: kind + ':' + now, kind: kind, at: now, size: json.length, ver: curVer(), data: json };
        return safeTx('readwrite', function (st) { st.put(rec); }).then(function () {
            return safeTx('readonly', function (st) { return st.getAllKeys(); });
        }).then(function (keys) {
            var mine = (keys || []).filter(function (k) { return String(k).indexOf(kind + ':') === 0; })
                .sort(function (a, b) { return Number(String(b).split(':')[1]) - Number(String(a).split(':')[1]); });
            var drop = mine.slice(SAFE_KEEP[kind] || 2);
            if (!drop.length) return true;
            return safeTx('readwrite', function (st) { drop.forEach(function (k) { st.delete(k); }); }).then(function () { return true; });
        }).catch(function () { return false; });
    }
    function safeDaily() {
        var day = new Date().toISOString().slice(0, 10);
        if (rget(P + 'safety_day:' + MOD) === day) return;
        safeSave('daily').then(function (ok) { if (ok) rset(P + 'safety_day:' + MOD, day); });
    }
    function safeDownload(id) {
        return safeTx('readonly', function (st) { return st.get(id); }).then(function (rec) {
            if (!rec || !rec.data) throw new Error('not_found');
            var d = new Date(rec.at), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
            var name = 'APEX-' + MOD + '-' + (rec.kind === 'preupdate' ? 'pre-update' : 'auto') + '-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '.json';
            var pretty = rec.data; try { pretty = JSON.stringify(JSON.parse(rec.data), null, 2); } catch (e) {}
            if (typeof window.__hbSaveJsonFilePick === 'function') return window.__hbSaveJsonFilePick(pretty, name);
            var a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([pretty], { type: 'application/json' }));
            a.download = name; document.body.appendChild(a); a.click();
            setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 1500);
            return { ok: true };
        });
    }
    // کارتِ «پشتیبان‌های خودکار» در تنظیمات › اطلاعات (#apx-safety-list)
    function safeRender() {
        var box = document.getElementById('apx-safety-list');
        if (!box || box.__busy) return;
        box.__busy = true;
        safeList().then(function (list) {
            box.__busy = false;
            if (!list.length) { box.innerHTML = '<div style="font-size:.8rem;color:#94a3b8;">هنوز پشتیبانِ خودکاری ساخته نشده است.</div>'; return; }
            box.innerHTML = list.map(function (x) {
                var d = new Date(x.at), when = '';
                try { when = d.toLocaleString('fa-AF', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { when = d.toISOString().slice(0, 16).replace('T', ' '); }
                return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px dashed #e2e8f0;">' +
                    '<span style="font-size:.82rem;"><b>' + (x.kind === 'preupdate' ? 'پیش از بروزرسانی' : 'روزانه') + '</b> · ' + esc(when) +
                    ' <span style="color:#94a3b8;">(' + Math.max(1, Math.round(x.size / 1024)) + ' KB)</span></span>' +
                    '<button type="button" class="ssb-btn ssb-btn-primary" data-safe="' + esc(x.id) + '" style="padding:4px 10px;font-size:.78rem;"><i class="fas fa-download"></i> دانلود JSON</button></div>';
            }).join('');
            Array.prototype.forEach.call(box.querySelectorAll('[data-safe]'), function (b) {
                b.onclick = function () { safeDownload(b.getAttribute('data-safe')).catch(function () { toast('فایلِ پشتیبان پیدا نشد.'); }); };
            });
        }, function () { box.__busy = false; box.innerHTML = '<div style="font-size:.8rem;color:#94a3b8;">پشتیبانِ خودکار روی این دستگاه در دسترس نیست.</div>'; });
    }
    try {
        new MutationObserver(function () { var b = document.getElementById('apx-safety-list'); if (b && !b.__done) { b.__done = true; safeRender(); } })
            .observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}

    // ═════════════════════════ (APEX 2.1.3) «درباره ما» و «خروج» همیشه در سایدبارِ تنظیمات ═════════════════════════
    //  ماژول این دو گزینه را فقط یک‌بار (۱–۱.۵ ثانیه پس از ورود) می‌افزود؛ اگر فهرست دیرتر ساخته یا
    //  دوباره رسم می‌شد (مثلاً در پمپ استیشن / موبایل) یا کاربر مهمان بود، «خروج» دیده نمی‌شد.
    //  حالا هر بار که فهرست ساخته/عوض شود، اگر نبودند همان دو گزینه افزوده می‌شوند. منطقِ خروج همان قبلی است.
    function ensureSidebarItems() {
        var list = document.getElementById('ssb-main-list');
        if (!list) return;
        var UI = window.AuthUI, guest = guestActive();
        if (!list.querySelector('[data-about-item]') && UI && typeof UI.openAboutModal === 'function') {
            var a = document.createElement('li');
            a.setAttribute('data-about-item', '1'); a.style.cursor = 'pointer';
            a.onclick = function () { UI.openAboutModal(); };
            a.innerHTML = '<span class="ssb-item-icon"><i class="fas fa-info-circle"></i></span><span class="ssb-item-label">درباره ما</span><i class="fas fa-chevron-left ssb-arrow"></i>';
            list.appendChild(a);
        }
        var lo = list.querySelector('[data-logout-item]');
        if (!lo && (guest || (UI && typeof UI.handleLogout === 'function'))) {
            lo = document.createElement('li');
            lo.setAttribute('data-logout-item', '1'); lo.setAttribute('data-apx-logout', '1'); lo.style.cursor = 'pointer';
            lo.style.marginTop = '8px'; lo.style.borderTop = '1px solid var(--border-color, #e2e8f0)'; lo.style.paddingTop = '8px';
            lo.innerHTML = '<span class="ssb-item-icon" style="color:#ef4444;"><i class="fas fa-sign-out-alt"></i></span><span class="ssb-item-label" style="color:#ef4444;"></span><i class="fas fa-chevron-left ssb-arrow"></i>';
            list.appendChild(lo);
        }
        if (lo) {
            // مهمان: «خروج» فقط به صفحهٔ حسابِ APEX می‌برد — هرگز «خروج از حساب»ِ ماژول (که دادهٔ محلی را
            // پاک می‌کند) برای مهمان اجرا نمی‌شود؛ تصمیم لحظهٔ کلیک گرفته می‌شود.
            lo.onclick = function (ev) {
                try { if (ev) { ev.preventDefault(); ev.stopPropagation(); } } catch (e) {}
                if (guestActive()) { backToApex('login'); return; }
                if (window.AuthUI && typeof window.AuthUI.handleLogout === 'function') window.AuthUI.handleLogout();
            };
            var lab = lo.querySelector('.ssb-item-label'), want = guest ? 'خروج از حالتِ مهمان' : 'خروج از حساب';
            if (lab && lab.textContent !== want) lab.textContent = want;
        }
    }
    try {
        var _sbT = null;
        new MutationObserver(function () { clearTimeout(_sbT); _sbT = setTimeout(function () { try { ensureSidebarItems(); } catch (e) {} }, 120); })
            .observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}

    // ═════════════════════════ API برای پرونده‌های دیگرِ هسته ═════════════════════════
    // (APEX 2.1.3) محیطِ تست: نشانِ همیشگیِ «نسخهٔ تست» روی صفحهٔ ماژول هم (فقط در ساختِ --env test)
    if (CFG && CFG.ENV === 'test') {
        var _tb = function () {
            if (!document.body || document.getElementById('apex-test-badge')) return;
            var d = document.createElement('div');
            d.id = 'apex-test-badge';
            d.textContent = 'نسخهٔ تست';
            d.style.cssText = 'position:fixed;z-index:2147483647;top:0;left:50%;transform:translateX(-50%);background:#dc2626;color:#fff;font:bold 11px/1.6 Tahoma,sans-serif;padding:1px 12px;border-radius:0 0 8px 8px;pointer-events:none;';
            document.body.appendChild(d);
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _tb); else _tb();
    }
    // (2.1.23) نسخهٔ نصب‌شدهٔ قبلی، برنامهٔ تازه‌ای را که کاربر آخرین بار باز کرده بود نمی‌شناسد و برنامهٔ دیگری را
    //  باز کرده است → پس از بارگذاری، همان برنامهٔ انتخابیِ کاربر باز شود.
    try {
        var _want = rget(P + 'want_module');
        if (_want && _want !== MOD && apxModDef(_want) && !apxLauncherKnows(_want) && apxHasSession(_want)) {
            // (2.1.31) از صفحهٔ تمیز (نه نوشتن روی همین برنامه؛ وگرنه لایه‌های این برنامه در برنامهٔ تازه می‌ماند)
            window.addEventListener('load', function () { setTimeout(function () { try { if (A.rawSet) A.rawSet(P + 'auth', JSON.stringify({ launch: _want })); else rset(P + 'auth', JSON.stringify({ launch: _want })); location.reload(); } catch (e) {} }, 300); });
        }
    } catch (e) {}
    window.APEX_BRIDGE = {
        module: MOD, me: ME, modules: MODS, onUnified: ON_UNIFIED, native: NATIVE, P: P,
        role: effRole, deviceRole: deviceRole, cloudRole: cloudRole, can: can, roleFa: roleFa, ROLES: ROLES,
        ALL_PERMS: ALL, ROLE_PERMS: PERMS, PERM_FA: PERM_FA, permsList: permsList, user: me, refreshMe: refreshMe, staffList: staffList,
        userLogin: userLogin, loginEmail: loginEmail, loginLabel: loginLabel,
        setDeviceRole: function (to) { rset(P + 'role', JSON.stringify({ role: to, at: Date.now() })); applyRoleUI(); },
        applyRoleUI: applyRoleUI, hasAdminPass: hasAdminPass, verifyAdmin: verifyAdmin,
        session: session, rpc: rpc, wsId: wsId, audit: audit, modTitle: modTitle,
        rget: rget, rset: rset, rdel: rdel, rjson: rjson, esc: esc, toast: toast, dialog: dialog, injectCss: injectCss,
        backToApex: backToApex,
        GRANT_GROUPS: GRANT_GROUPS, grantsToPerms: grantsToPerms, permsToGrants: permsToGrants, grantLevel: lvl, fillGrants: fillFin, myGrants: function () { _gCache.at = 0; return myGrants(); },
        safety: { list: safeList, save: safeSave, download: safeDownload }
    };
})();
