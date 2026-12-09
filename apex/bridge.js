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
        return { userId: u.userId || null, login: u.login || '', name: u.name || '', role: r, roleFa: roleFa(r), isOwner: r === 'owner' };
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
    function denied(what) { toast('اجازهٔ «' + esc(what || 'این بخش') + '» برای نقشِ «' + esc(roleFa(effRole())) + '» نیست.', null, 4500); }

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
        'settings': ['settings.manage'], 'backup': ['settings.manage']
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
        total++; if (guardFn('showSection', function (id) { var p = SECTION_PERMS[id]; return !p || canAny(p); }, 'این بخش')) done++;
        total++; if (guardFn('ssbOpenSub', function (k) { var p = SSB_PERMS[k]; return !p || canAny(p); }, 'این تنظیم')) done++;
        Object.keys(FN_PERMS).forEach(function (n) {
            if (typeof window[n] !== 'function') return;
            total++; if (guardFn(n, function () { return can(FN_PERMS[n]); }, 'این کار')) done++;
        });
        return done === total && typeof window.showSection === 'function';
    }
    function applyRoleUI() {
        try {
            document.querySelectorAll('[onclick*="showSection("]').forEach(function (el) {
                var m = /showSection\(\s*['"]([^'"]+)['"]/.exec(el.getAttribute('onclick') || '');
                var p = m && SECTION_PERMS[m[1]];
                el.classList.toggle('apx-denied', !!(p && !canAny(p)));
            });
            document.querySelectorAll('#ssb-main-list [onclick*="ssbOpenSub("]').forEach(function (el) {
                var m = /ssbOpenSub\(\s*['"]([^'"]+)['"]/.exec(el.getAttribute('onclick') || '');
                var p = m && SSB_PERMS[m[1]];
                el.classList.toggle('apx-denied', !!(p && !canAny(p)));
            });
            // نقشِ غیرِ مالک کنارِ دکمهٔ پروفایلِ هدر دیده می‌شود (تغییرِ نقش از همان پروفایل)
            var r = effRole(), pb = document.getElementById('nd-profile-btn'), chip = document.getElementById('apx-role-chip');
            if (pb && r !== 'owner') {
                if (!chip) { injectCss(); chip = document.createElement('span'); chip.id = 'apx-role-chip'; chip.className = 'apx-role-chip'; pb.appendChild(chip); }
                chip.textContent = roleFa(r);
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
    function prefillEmail() { try { var S = window.JouyaSync && window.JouyaSync.session && window.JouyaSync.session(); return (S && S.email) || ''; } catch (e) { return ''; } }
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
    function regBusy(on) {
        try {
            document.documentElement.classList.toggle('apx-reg-busy', !!on);
            var ov = document.getElementById('auth-screen-overlay'), card = ov && ov.querySelector('.auth-card');
            var el = document.getElementById('apx-reg-busy-msg');
            if (on && card && !el) {
                el = document.createElement('div'); el.id = 'apx-reg-busy-msg'; el.textContent = REG_BUSY_TXT;
                card.insertBefore(el, card.firstChild);
            }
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
            if (!authOverlay() || n > 240) { clearInterval(t); stop(); regBusy(false); }
        }, 500);
    }

    function runHandoff(h) {
        handoffUsed = true;
        if (h.mode === 'register' || h.mode === 'login') A.handoffActive = true;   // تا پایانِ کار، صفحهٔ ورود بماند
        if (h.mode === 'register') rset(P + 'add_business', MOD);   // ساختِ همین نوع، حتی اگر ایمیل کسب‌وکارِ دیگری هم دارد
        showAuthUI();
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
                UI.switchTab('login');
                setVal('auth-login-email', h.email); setVal('auth-login-password', h.password);
                guardGuestBeforeLogin(function () { UI.handleLogin(); });
            } else if (h.mode === 'forgot') {
                UI.openForgotPassword();
                setTimeout(function () { setVal('auth-forgot-email', h.email); }, 50);
            } else if (h.mode === 'guest') {
                if (window.JouyaDemo) window.JouyaDemo.start();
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
    try {
        document.documentElement.classList.add('apx-hide-auth');
        var hs = document.createElement('style');
        hs.textContent = 'html.apx-hide-auth #auth-screen-overlay{opacity:0!important;pointer-events:none!important}' +
            // (APEX 2.1.3) تبِ «ساخت اکانت جدید»ِ قدیمی برداشته شد؛ هنگامِ ساختِ حساب فقط پیامِ «در حال…»
            '#auth-screen-overlay .auth-tab[data-tab="register"]{display:none!important}' +
            'html.apx-reg-busy #auth-screen-overlay .auth-card>*:not(#apx-reg-busy-msg){visibility:hidden!important}' +
            '#apx-reg-busy-msg{display:none}html.apx-reg-busy #apx-reg-busy-msg{display:block;text-align:center;padding:40px 10px;font-weight:700;color:#1e3a5f}';
        (document.head || document.documentElement).appendChild(hs);
        setTimeout(showAuthUI, 8000);   // گاردِ زمان
    } catch (e) {}

    function watchAuth() {
        var stable = 0, waited = 0;
        var t = setInterval(function () {
            var ov = authOverlay();
            noOldRegister();
            if (A.handoffActive && !ov && !A.handoff) A.handoffActive = false;   // ورود/ساختِ حساب کامل شد
            // ۱) کاری که صفحهٔ اپیکس فرستاده
            if (A.handoff) {
                waited++;
                if (ov && window.AuthUI) { var h = A.handoff; A.handoff = null; runHandoff(h); return; }
                if (waited > 60) { A.handoff = null; handoffUsed = true; }   // ماژول از قبل وارد بود
                return;
            }
            if (!ov) { stable = 0; return; }
            if (handoffUsed || guestActive()) { showAuthUI(); addBackLink(ov); stable = 0; return; }
            // ۲) صفحهٔ ورودِ خودِ ماژول (مثلاً پس از خروج) → صفحهٔ حسابِ اپیکس
            if (++stable >= 3) { clearInterval(t); backToApex('login'); }
        }, 350);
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
        // (APEX 2.1.3) نقش و صلاحیت‌های کاربرِ واردشده از سرور تازه شود (تغییراتِ مالک فوراً اعمال شود)
        setTimeout(function () { try { refreshMe(); } catch (e) {} }, 3000);
        // (APEX 2.1.3) پشتیبانِ خودکارِ روزانه (پس از بالا آمدنِ کاملِ برنامه)
        setTimeout(function () { try { safeDaily(); } catch (e) {} }, 20000);
        // بروزرسانیِ مستقیم: نسخهٔ فعلی سالم بالا آمد → تأیید؛ سپس بستهٔ تازه در پس‌زمینه
        setTimeout(function () {
            try { if (A.OTA) A.OTA.confirm(); } catch (e) {}
            try {
                if (A.OTA && NATIVE) A.OTA.check([MOD, 'core']).then(function (res) {
                    if (Array.isArray(res) && res.some(function (x) { return x.charAt(0) !== '✗'; })) {
                        try { safeSave('preupdate'); } catch (e) {}   // (APEX 2.1.3) پیش از اجرای نسخهٔ تازه
                        toast('نسخهٔ تازه دریافت شد و آماده است.', { label: 'باز کردنِ دوباره', fn: function () {
                            try { if (window.JouyaSync && window.JouyaSync.pushNow) window.JouyaSync.pushNow(); } catch (e) {}
                            setTimeout(function () { location.reload(); }, 600);
                        } }, 60000);
                    }
                });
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
        safety: { list: safeList, save: safeSave, download: safeDownload }
    };
})();
