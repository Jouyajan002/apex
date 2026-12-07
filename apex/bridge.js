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
        '.apx-badge{position:fixed;top:8px;left:8px;z-index:2147483000;background:#f59e0b;color:#111;font:12px/1.6 Vazirmatn,Tahoma,sans-serif;' +
        'padding:3px 10px;border-radius:999px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.2);direction:rtl}' +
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
                var mine = list.filter(function (w) { return w.business_type === MOD; });
                var other = list.filter(function (w) { return w.business_type !== MOD; });
                var go = function () {
                    return postRpc('apex_bootstrap_workspace', { p_type: MOD, p_name: name }, init).then(function (r2) {
                        if (!r2.ok) return r2;
                        return r2.json().then(function (j) {
                            if (!j || !j.ok) return jsonResp({ message: (j && j.error) || 'bootstrap_failed', code: 'APEX' }, 400);
                            var w = null; list.forEach(function (x) { if (x.workspace_id === j.workspace_id) w = x; });
                            rset(P + 'cloud_role:' + MOD, (w && w.role) || j.role || 'owner');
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
                            rset(P + 'active_module', b.getAttribute('data-go')); rset(P + 'entry_intent', 'login');
                            d.close(); resolve(jsonResp({ message: 'switch_module', code: 'APEX' }, 409));
                            setTimeout(function () { location.reload(); }, 50);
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
                        rset(P + 'active_module', t); rset(P + 'entry_intent', 'register'); location.reload();
                    } }, 15000);
                }
                return r;
            }).catch(function () { return r; });
        }).catch(function () { return original(); });
    }

    function filterReleaseJson(data) {
        var tok = 'apex-' + String(CFG.FLAVOR || '').toLowerCase();
        var fix = function (rel) {
            if (rel && Array.isArray(rel.assets)) rel.assets = rel.assets.filter(function (a) { return String(a && a.name || '').toLowerCase().indexOf(tok) === 0; });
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
    // نقشِ مؤثر: نقشِ دستگاه، اما هرگز بالاتر از نقشِ حسابِ ابری در این کسب‌وکار
    function effRole() {
        var d = deviceRole(), c = cloudRole();
        if (c === 'owner') return d;
        if (d === 'owner' || RANK[d] < RANK[c]) return c;
        if (c === 'storekeeper' && d === 'cashier') return 'viewer';
        if (c === 'cashier' && d === 'storekeeper') return 'viewer';
        return d;
    }
    function can(p) { return (PERMS[effRole()] || []).indexOf(p) !== -1; }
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
            var r = effRole(), b = document.getElementById('apx-role-badge');
            if (r !== 'owner') {
                if (!b) { injectCss(); b = document.createElement('div'); b.id = 'apx-role-badge'; b.className = 'apx-badge'; b.onclick = openRolesPanel; document.body.appendChild(b); }
                b.textContent = 'نقش: ' + roleFa(r);
            } else if (b) b.remove();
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
    function audit(ws, action, detail, init) {
        if (!ws || !ON_UNIFIED) return;
        var h = init && init.headers ? init.headers : (session() ? authHeaders(session()) : null);
        if (!h) return;
        _fetch.call(window, rpcUrl('apex_log'), { method: 'POST', headers: h, body: JSON.stringify({ p_ws: ws, p_action: action, p_detail: detail || {} }) }).catch(function () {});
    }

    function askAdmin(title, then) {
        if (!hasAdminPass()) {
            var d0 = dialog('<h3>' + esc(title) + '</h3><p>برای تغییرِ نقش، اول باید «رمزِ مدیر» ساخته شود. رمزِ مدیر همان رمزِ قفلِ برنامه است ' +
                '(تنظیمات › تنظیمات › امنیت). پس از ساختن، همین رمز برنامه را هم باز می‌کند.</p>' +
                '<div class="apx-row">' + (can('roles.manage') ? '<button class="apx-btn pri" data-k="sec">ساختنِ رمزِ مدیر</button>' : '') +
                '<button class="apx-btn" data-k="x">بستن</button></div>');
            d0.el.addEventListener('click', function (ev) {
                var k = ev.target.getAttribute && ev.target.getAttribute('data-k'); if (!k) return;
                d0.close();
                if (k === 'sec') { try { closeRolesPanel(); window.openSidebar && window.openSidebar(); window.ssbOpenSub && window.ssbOpenSub('security'); } catch (e) {} }
            });
            return;
        }
        var d = dialog('<h3>' + esc(title) + '</h3><p>رمزِ مدیر (همان رمزی که برنامه را باز می‌کند) را وارد کنید.</p>' +
            '<input class="apx-in" type="password" autocomplete="off" id="apx-pw"><div class="apx-err" id="apx-pw-err"></div>' +
            '<div class="apx-row"><button class="apx-btn pri" id="apx-pw-ok">تأیید</button><button class="apx-btn" id="apx-pw-x">انصراف</button></div>');
        var inp = d.$('#apx-pw'), fails = 0;
        setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
        var ok = function () {
            if (verifyAdmin(inp.value)) { d.close(); then(); return; }
            fails++; inp.value = ''; d.$('#apx-pw-err').textContent = 'رمز نادرست است' + (fails >= 3 ? ' (' + fails + ' بار)' : '');
        };
        d.$('#apx-pw-ok').onclick = ok;
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); });
        d.$('#apx-pw-x').onclick = d.close;
    }

    var _panel = null;
    function closeRolesPanel() { if (_panel) { _panel.close(); _panel = null; } }
    function openRolesPanel() {
        closeRolesPanel();
        var dr = deviceRole(), er = effRole(), cr = cloudRole();
        var html = '<h3>نقش‌ها و اعضا</h3>' +
            '<p>نقشِ فعلیِ این دستگاه: <b>' + esc(roleFa(er)) + '</b>' + (cr !== 'owner' ? ' <span class="apx-muted">(نقشِ حسابِ ابریِ شما: ' + esc(roleFa(cr)) + ')</span>' : '') + '</p>' +
            '<h4>تغییرِ نقشِ این دستگاه</h4><div class="apx-roles">' +
            ROLES.map(function (r) {
                return '<label class="' + (r.id === dr ? 'cur' : '') + '"><input type="radio" name="apx-role" value="' + r.id + '"' + (r.id === dr ? ' checked' : '') + '>' +
                    '<span><b>' + esc(r.fa) + '</b><small>' + esc(r.d) + '</small></span></label>';
            }).join('') + '</div>' +
            '<div class="apx-row"><button class="apx-btn pri" id="apx-role-save">ذخیرهٔ نقش (با رمزِ مدیر)</button></div>' +
            '<p class="apx-muted">رمزِ مدیر همان رمزِ قفلِ برنامه است و از «تنظیمات › امنیت» قابلِ تغییر است (فقط برای مالک).</p>' +
            '<div id="apx-members"></div><div id="apx-biz"></div>' +
            '<div class="apx-row"><button class="apx-btn" id="apx-close">بستن</button></div>';
        _panel = dialog(html);
        var p = _panel;
        p.$('#apx-close').onclick = closeRolesPanel;
        p.$('#apx-role-save').onclick = function () {
            var sel = p.el.querySelector('input[name="apx-role"]:checked'); if (!sel) return;
            var to = sel.value, from = deviceRole();
            if (to === from) { toast('نقش همان است.'); return; }
            askAdmin('تغییرِ نقش به «' + roleFa(to) + '»', function () {
                rset(P + 'role', JSON.stringify({ role: to, at: Date.now() }));
                audit(wsId(), 'client.role_changed', { from: from, to: to, module: MOD });
                closeRolesPanel(); applyRoleUI();
                toast('نقشِ این دستگاه: ' + esc(roleFa(effRole())));
                try { if (window.showSection && window.showSection.__apexOrig) window.showSection('dashboard'); } catch (e) {}
            });
        };
        renderMembers(p.$('#apx-members'));
        renderBusinesses(p.$('#apx-biz'));
    }

    function renderBusinesses(box) {
        if (!box || MODS.length < 2) return;
        box.innerHTML = '<h4>کسب‌وکارها</h4><p class="apx-muted">هر کسب‌وکار دادهٔ جدا دارد؛ رفتن به دیگری هیچ داده‌ای را پاک نمی‌کند.</p><div class="apx-row">' +
            MODS.filter(function (m) { return m.id !== MOD; }).map(function (m) { return '<button class="apx-btn" data-biz="' + esc(m.id) + '">رفتن به ' + esc(m.title) + '</button>'; }).join('') + '</div>';
        box.addEventListener('click', function (ev) {
            var id = ev.target.getAttribute && ev.target.getAttribute('data-biz'); if (!id) return;
            rset(P + 'active_module', id); rdel(P + 'entry_intent');
            try { if (window.JouyaSync && window.JouyaSync.pushNow) window.JouyaSync.pushNow(); } catch (e) {}
            setTimeout(function () { location.reload(); }, 600);
        });
    }

    function renderMembers(box) {
        if (!box) return;
        var ws = wsId();
        if (!ON_UNIFIED) { box.innerHTML = '<h4>اعضای حساب</h4><p class="apx-muted">پس از انتقالِ این کسب‌وکار به سرورِ مشترکِ اپیکس فعال می‌شود.</p>'; return; }
        if (!session() || !ws) { box.innerHTML = '<h4>اعضای حساب</h4><p class="apx-muted">برای افزودنِ کارمند به حسابِ ابری، اول وارد حساب شوید.</p>'; return; }
        if (!can('roles.manage')) { box.innerHTML = ''; return; }
        box.innerHTML = '<h4>اعضای حسابِ ابری</h4><p class="apx-muted">هر کارمند با ایمیلِ خودش در اپیکس ثبت‌نام کند؛ سپس این‌جا اضافه شود. پس از ورود، داده‌های همین کسب‌وکار را با نقشِ تعیین‌شده می‌بیند.</p>' +
            '<div id="apx-mem-list" class="apx-muted">در حال بارگذاری…</div>' +
            '<input class="apx-in" id="apx-mem-email" type="email" placeholder="ایمیلِ کارمند">' +
            '<select class="apx-in" id="apx-mem-role">' + ROLES.filter(function (r) { return r.id !== 'owner'; }).map(function (r) { return '<option value="' + r.id + '">' + esc(r.fa) + '</option>'; }).join('') + '</select>' +
            '<div class="apx-err" id="apx-mem-err"></div><div class="apx-row"><button class="apx-btn pri" id="apx-mem-add">افزودنِ عضو</button></div>';
        var list = box.querySelector('#apx-mem-list'), err = box.querySelector('#apx-mem-err');
        var load = function () {
            rpc('apex_list_members', { p_ws: ws }).then(function (rows) {
                if (rows && rows.ok === false) { list.textContent = memberErr(rows.error); return; }
                rows = Array.isArray(rows) ? rows : (rows && rows.members) || [];
                if (!rows.length) { list.textContent = 'عضوی نیست.'; return; }
                list.innerHTML = rows.map(function (m) {
                    var uid = m.user_id, own = !!m.is_owner;
                    return '<div class="apx-mem"><span>' + esc(m.email || uid) + ' — <b>' + esc(roleFa(m.role)) + '</b></span>' + (own ? '' :
                        '<span><select data-u="' + esc(uid) + '" class="apx-mem-sel">' + ROLES.filter(function (r) { return r.id !== 'owner'; }).map(function (r) {
                            return '<option value="' + r.id + '"' + (r.id === m.role ? ' selected' : '') + '>' + esc(r.fa) + '</option>'; }).join('') + '</select> ' +
                        '<button class="apx-btn dan" data-rm="' + esc(uid) + '">حذف</button></span>') + '</div>';
                }).join('');
            }).catch(function (e) { list.textContent = 'بارگذاری نشد: ' + e.message; });
        };
        load();
        box.querySelector('#apx-mem-add').onclick = function () {
            var email = box.querySelector('#apx-mem-email').value.trim(), role = box.querySelector('#apx-mem-role').value;
            if (!email) { err.textContent = 'ایمیل را بنویسید'; return; }
            askAdmin('افزودنِ ' + email + ' به‌عنوانِ «' + roleFa(role) + '»', function () {
                rpc('apex_add_member', { p_ws: ws, p_email: email, p_role: role }).then(function (j) {
                    if (j && j.ok === false) { err.textContent = memberErr(j.error); return; }
                    err.textContent = ''; box.querySelector('#apx-mem-email').value = ''; load(); toast('عضو اضافه شد');
                }).catch(function (e) { err.textContent = e.message; });
            });
        };
        list.addEventListener('change', function (ev) {
            var s = ev.target; if (!s.classList || !s.classList.contains('apx-mem-sel')) return;
            askAdmin('تغییرِ نقشِ عضو', function () {
                rpc('apex_set_member_role', { p_ws: ws, p_user: s.getAttribute('data-u'), p_role: s.value })
                    .then(function (j) { if (j && j.ok === false) err.textContent = memberErr(j.error); load(); })
                    .catch(function (e) { err.textContent = e.message; load(); });
            });
        });
        list.addEventListener('click', function (ev) {
            var u = ev.target.getAttribute && ev.target.getAttribute('data-rm'); if (!u) return;
            askAdmin('حذفِ عضو از حساب', function () {
                rpc('apex_remove_member', { p_ws: ws, p_user: u })
                    .then(function (j) { if (j && j.ok === false) err.textContent = memberErr(j.error); load(); })
                    .catch(function (e) { err.textContent = e.message; });
            });
        });
    }
    function memberErr(code) {
        return ({ user_not_found: 'کاربری با این ایمیل در اپیکس ثبت‌نام نکرده است', forbidden: 'اجازه ندارید', bad_role: 'نقش نامعتبر است',
            owner_fixed: 'نقشِ مالکِ کسب‌وکار قابلِ تغییر یا حذف نیست', already_member: 'این کاربر از قبل عضو است',
            not_member: 'این کاربر عضو نیست' })[code] || (code || 'ناموفق');
    }

    // افزودنِ گزینهٔ «نقش‌ها و اعضا» به فهرستِ تنظیماتِ ماژول
    function addSettingsItem() {
        var ul = document.getElementById('ssb-main-list');
        if (!ul || document.getElementById('apx-ssb-roles')) return !!ul;
        var li = document.createElement('li'); li.id = 'apx-ssb-roles';
        li.innerHTML = '<span class="ssb-item-icon"><i class="fas fa-user-shield"></i></span><span class="ssb-item-label">نقش‌ها و اعضا</span><i class="fas fa-chevron-left ssb-arrow"></i>';
        li.addEventListener('click', function () { try { window.closeSidebar && window.closeSidebar(); } catch (e) {} openRolesPanel(); });
        var tools = ul.querySelector('[onclick*="ssbOpenSub(\'tools\')"]');
        if (tools && tools.nextSibling) ul.insertBefore(li, tools.nextSibling); else ul.appendChild(li);
        return true;
    }

    // ═════════════════════════ ۷) راه‌اندازی پس از بالا آمدنِ ماژول ═════════════════════════
    function onReady() {
        var tries = 0;
        var t = setInterval(function () {
            tries++;
            var ok = installGuards();
            addSettingsItem();
            applyRoleUI();
            if ((ok && tries > 4) || tries > 40) clearInterval(t);
        }, 500);
        // ورود/ثبت‌نامِ انتخاب‌شده در صفحهٔ اپیکس
        var intent = rget(P + 'entry_intent');
        if (intent) {
            var n = 0, ti = setInterval(function () {
                n++;
                var tab = document.querySelector('.auth-tab[data-tab="' + (intent === 'register' ? 'register' : 'login') + '"]');
                if (tab && tab.offsetParent !== null) { try { tab.click(); } catch (e) {} rdel(P + 'entry_intent'); clearInterval(ti); }
                else if (n > 40 || session()) { rdel(P + 'entry_intent'); clearInterval(ti); }
            }, 400);
        }
        // بروزرسانیِ مستقیم: نسخهٔ فعلی سالم بالا آمد → تأیید؛ سپس بستهٔ تازه در پس‌زمینه
        setTimeout(function () {
            try { if (A.OTA) A.OTA.confirm(); } catch (e) {}
            try {
                if (A.OTA && NATIVE) A.OTA.check([MOD, 'core']).then(function (res) {
                    if (Array.isArray(res) && res.some(function (x) { return x.charAt(0) !== '✗'; })) {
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

    window.APEX_BRIDGE = { module: MOD, role: effRole, deviceRole: deviceRole, can: can, openRoles: openRolesPanel, onUnified: ON_UNIFIED };
})();
