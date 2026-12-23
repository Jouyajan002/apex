/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX — لانچر (پایدار؛ با بروزرسانیِ مستقیم عوض نمی‌شود)
 * ---------------------------------------------------------------------------
 *  کارها:
 *   ۱) تشخیصِ کسب‌وکارِ این دستگاه (ماژولِ فعال؛ برای کاربرانِ فعلی خودکار از روی دادهٔ موجود)
 *   ۲) بروزرسانیِ مستقیم: بستهٔ امضاشدهٔ هسته و ماژول را می‌گیرد، بررسی می‌کند و نگه می‌دارد
 *   ۳) باز کردنِ ماژول در همین صفحه (پوسته + پل + ماژول) با بازگشتِ خودکار در صورتِ خرابی
 *  هیچ دادهٔ کاربر را نمی‌خواند، تغییر نمی‌دهد یا پاک نمی‌کند.
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    if (window.__APEX && window.__APEX.launcher) return;

    var CFG = window.APEX_CONFIG || {};

    // ── محیطِ تست: همهٔ داده‌های این نشانی/اپ با پیشوندِ جدا نوشته و خوانده می‌شوند ──
    //  (نسخهٔ تست و نسخهٔ اصلی روی یک دامنه‌اند؛ این لایه نمی‌گذارد هیچ داده‌ای میانشان قاطی شود.
    //   در نسخهٔ اصلی STORAGE_NS خالی است و این بخش هیچ کاری نمی‌کند.)
    (function () {
        var N = CFG.STORAGE_NS;
        if (!N || !window.Storage || Storage.prototype.__apxNs) return;
        var SP = Storage.prototype, g = SP.getItem, s = SP.setItem, r = SP.removeItem, k = SP.key;
        var ld = Object.getOwnPropertyDescriptor(SP, 'length');
        function own(st) { var a = [], n = ld.get.call(st), i, x; for (i = 0; i < n; i++) { x = k.call(st, i); if (x != null && x.indexOf(N) === 0) a.push(x); } return a; }
        SP.getItem = function (x) { return g.call(this, N + x); };
        SP.setItem = function (x, v) { return s.call(this, N + x, v); };
        SP.removeItem = function (x) { return r.call(this, N + x); };
        SP.key = function (i) { var a = own(this); return (i >= 0 && i < a.length) ? a[i].slice(N.length) : null; };
        SP.clear = function () { var st = this; own(st).forEach(function (x) { r.call(st, x); }); };
        Object.defineProperty(SP, 'length', { configurable: true, enumerable: true, get: function () { return own(this).length; } });
        SP.__apxNs = N;
        if (window.IDBFactory && IDBFactory.prototype) {
            var IP = IDBFactory.prototype, o = IP.open, d = IP.deleteDatabase, dbs = IP.databases;
            IP.open = function (name) { var a = [].slice.call(arguments); a[0] = N + name; return o.apply(this, a); };
            IP.deleteDatabase = function (name) { return d.call(this, N + name); };
            if (dbs) IP.databases = function () {
                return dbs.call(this).then(function (l) {
                    return (l || []).filter(function (x) { return x && x.name && x.name.indexOf(N) === 0; })
                        .map(function (x) { return { name: x.name.slice(N.length), version: x.version }; });
                });
            };
        }
    })();

    var LS = window.localStorage;
    // دسترسیِ خام به حافظه: متدهای اصلیِ Storage همین‌جا گرفته می‌شوند، چون بعداً ماژول‌ها
    // (apex-ns.js پیشوند می‌زند، jouya-store.js جای مقدارها را عوض می‌کند) آن‌ها را می‌پوشانند
    // و این توابع از داخلِ ماژول هم صدا زده می‌شوند (تأییدِ بروزرسانی، تغییرِ کسب‌وکار).
    var SPx = window.Storage && Storage.prototype;
    var _g = SPx.getItem, _s = SPx.setItem, _r = SPx.removeItem, _k = SPx.key;
    var _ld = Object.getOwnPropertyDescriptor(SPx, 'length');
    var rawGet = function (k) { try { return _g.call(LS, k); } catch (e) { return null; } };
    var rawSet = function (k, v) { try { _s.call(LS, k, v); } catch (e) {} };
    var rawDel = function (k) { try { _r.call(LS, k); } catch (e) {} };
    var rawKeys = function () { var a = [], n = 0, i; try { n = _ld.get.call(LS); } catch (e) {} for (i = 0; i < n; i++) { try { a.push(_k.call(LS, i)); } catch (e) {} } return a; };
    var rawJ = function (k, d) { try { var v = JSON.parse(rawGet(k)); return v == null ? d : v; } catch (e) { return d; } };

    // کلیدهای خودِ پلتفرم با پیشوندِ «__apex:» (هیچ ماژولی چنین کلیدی ندارد؛ پل آن‌ها را از
    // دیدِ ماژول‌ها پنهان می‌کند تا هیچ «پاک‌سازیِ همه‌چیزِ» ماژول به آن‌ها نرسد).
    var P = '__apex:';
    var K_MODULE = P + 'active_module';
    var K_INTENT = P + 'entry_intent';
    var K_TRIAL = P + 'ota_trial';
    var K_BAD = P + 'ota_bad';
    var K_LASTCHECK = P + 'ota_lastcheck';
    var K_DEVICE = P + 'device_id';
    var K_AUTH = P + 'auth';          // درخواستِ نمایشِ صفحهٔ حسابِ اپیکس (ورود/ساخت) — یک‌بارمصرف
    var K_HANDOFF = P + 'handoff';    // (sessionStorage) دادهٔ یک‌بارمصرفِ ورود هنگامِ جابه‌جاییِ کسب‌وکار

    function isNative() {
        try { if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) return 'android'; } catch (e) {}
        if (window.__TAURI_INTERNALS__ || window.__TAURI__) return 'windows';
        return '';
    }

    function moduleById(id) {
        var list = CFG.modules || [];
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
        return null;
    }

    // ───────────────────────── تشخیصِ دادهٔ موجود ─────────────────────────
    // کاربرِ فعلی که بروزرسانی گرفته: از روی دادهٔ خودِ دستگاه، ماژولش پیدا می‌شود.
    //  • پمپ استیشن همهٔ کلیدهایش را با پیشوندِ «apexps:» می‌نویسد (apex-ns.js).
    //  • استور منیجر کلیدهای بی‌پیشوند دارد؛ فقط کلیدهای «دادهٔ کاربر»ِ خودش (همان فهرستِ
    //    USER_DATA_KEYSِ auth-cloud.js) و نشستِ سینک نشانهٔ استفاده‌اند، نه هر کلیدی.
    var STORE_MARKERS = ['persons', 'products', 'transactions', 'expenses', 'cashboxes', 'returns',
        'warehouses', 'cashboxTransactions', 'services', 'settings', 'jouya_sync_session', 'jouya_sync_workspace'];
    function detectExisting() {
        var found = {};
        try {
            var all = rawKeys();
            for (var i = 0; i < all.length; i++) {
                var k = all[i] || '';
                if (k.indexOf(P) === 0) continue;
                (CFG.modules || []).forEach(function (m) {
                    if (m.storagePrefix && k.indexOf(m.storagePrefix) === 0) found[m.id] = true;
                });
                if (STORE_MARKERS.indexOf(k) !== -1) found.store = true;
            }
        } catch (e) {}
        var p = Promise.resolve(found);
        if (window.indexedDB && typeof indexedDB.databases === 'function') {
            p = indexedDB.databases().then(function (dbs) {
                (dbs || []).forEach(function (d) {
                    (CFG.modules || []).forEach(function (m) { if (d && d.name === m.idbName) found[m.id] = true; });
                });
                return found;
            }).catch(function () { return found; });
        }
        return p.then(function (f) { return Object.keys(f); });
    }

    // ───────────────────────── بروزرسانیِ مستقیم (OTA) ─────────────────────────
    var OTA = (function () {
        var DB = 'apex_ota', STORE = 'bundles';
        function open() {
            return new Promise(function (res, rej) {
                var r;
                try { r = indexedDB.open(DB, 1); } catch (e) { rej(e); return; }
                r.onupgradeneeded = function () { r.result.createObjectStore(STORE, { keyPath: 'module' }); };
                r.onsuccess = function () { res(r.result); };
                r.onerror = function () { rej(r.error); };
            });
        }
        function tx(mode, fn) {
            return open().then(function (db) {
                return new Promise(function (res, rej) {
                    var t = db.transaction(STORE, mode), st = t.objectStore(STORE), out = fn(st);
                    t.oncomplete = function () { db.close(); res(out && out.result !== undefined ? out.result : out); };
                    t.onerror = function () { db.close(); rej(t.error); };
                });
            });
        }
        function get(module) { return tx('readonly', function (st) { return st.get(module); }).catch(function () { return null; }); }
        function put(rec) { return tx('readwrite', function (st) { return st.put(rec); }); }
        function del(module) { return tx('readwrite', function (st) { return st.delete(module); }).catch(function () {}); }

        function hex(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16); return s; }
        function b64bytes(b64) { var bin = atob(b64), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }

        var _key = null;
        function pubKey() {
            if (_key) return _key;
            if (!CFG.OTA_PUBLIC_KEY_JWK || !window.crypto || !crypto.subtle) return Promise.reject(new Error('no_key'));
            _key = crypto.subtle.importKey('jwk', CFG.OTA_PUBLIC_KEY_JWK, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
            return _key;
        }
        // امضا روی متنِ sha256 (hex) بسته است؛ بستهٔ بدونِ امضای درست هرگز ذخیره یا اجرا نمی‌شود.
        function verify(bytes, entry) {
            return crypto.subtle.digest('SHA-256', bytes).then(function (d) {
                var h = hex(d);
                if (h !== String(entry.sha256 || '').toLowerCase()) throw new Error('hash_mismatch');
                return pubKey().then(function (k) {
                    return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, b64bytes(entry.signature), new TextEncoder().encode(h));
                }).then(function (ok) { if (!ok) throw new Error('bad_signature'); return h; });
            });
        }
        function bad() { return rawJ(K_BAD, {}); }
        function isBad(module, code) { var b = bad(); return !!(b[module] && b[module].indexOf(code) !== -1); }
        function markBad(module, code) { var b = bad(); b[module] = (b[module] || []).concat([code]).slice(-10); rawSet(K_BAD, JSON.stringify(b)); }

        // بسته‌ای که باید اجرا شود (یا null = فایل‌های خودِ برنامه)
        function active(module) {
            return get(module).then(function (rec) {
                if (!rec || !rec.files) return null;
                if ((rec.version_code || 0) <= (CFG.BUILD_CODE || 0)) { del(module); return null; }   // برنامهٔ نصب‌شده تازه‌تر است
                if (isBad(module, rec.version_code)) { del(module); return null; }
                return rec;
            });
        }

        // بررسیِ آزمایش: اگر نسخهٔ تازه دو بار پشتِ‌هم سالم بالا نیامد → کنار گذاشته می‌شود.
        function checkTrial() {
            var t = rawJ(K_TRIAL, null);
            if (!t) return Promise.resolve();
            if ((t.attempts || 0) >= 2) {
                markBad(t.module, t.code); rawDel(K_TRIAL);
                return del(t.module);
            }
            return Promise.resolve();
        }
        function beginTrial(module, code) {
            var t = rawJ(K_TRIAL, null);
            if (t && t.module === module && t.code === code) t.attempts = (t.attempts || 0) + 1;
            else t = { module: module, code: code, attempts: 1, at: Date.now() };
            rawSet(K_TRIAL, JSON.stringify(t));
        }
        function confirm() { rawDel(K_TRIAL); }

        // گرفتنِ بسته‌های تازه در پس‌زمینه (فقط در نسخهٔ نصبی؛ وب همیشه تازه است)
        function check(moduleIds, opts) {
            opts = opts || {};
            if (!isNative() || !CFG.OTA_PUBLIC_KEY_JWK || !CFG.WEB_BASE) return Promise.resolve({ skipped: true });
            if (!opts.force) {
                var last = +rawGet(K_LASTCHECK) || 0;
                if (Date.now() - last < 30 * 60 * 1000) return Promise.resolve({ skipped: 'recent' });
            }
            rawSet(K_LASTCHECK, String(Date.now()));
            var base = CFG.WEB_BASE.replace(/\/?$/, '/');
            var dev = rawGet(K_DEVICE) || (function () { var d = 'D' + Math.random().toString(36).slice(2, 10); rawSet(K_DEVICE, d); return d; })();
            return fetch(base + 'bundles/manifest.json?t=' + Date.now(), { cache: 'no-store' })
                .then(function (r) { if (!r.ok) throw new Error('manifest_' + r.status); return r.json(); })
                .then(function (man) {
                    // بستهٔ «پس‌گرفته‌شده» (revoked) فوراً کنار گذاشته می‌شود و دیگر اجرا نمی‌شود
                    var revoke = (man && man.revoked || []).reduce(function (p, r) {
                        return p.then(function () {
                            if (!r || !r.module) return;
                            markBad(r.module, r.version_code);
                            return get(r.module).then(function (cur) { if (cur && cur.version_code === r.version_code) return del(r.module); });
                        });
                    }, Promise.resolve());
                    return revoke.then(function () { return man; });
                })
                .then(function (man) {
                    var wanted = (man && man.bundles || []).filter(function (b) {
                        if (moduleIds.indexOf(b.module) === -1) return false;
                        if (b.platform && b.platform !== 'all' && b.platform !== isNative()) return false;
                        if ((b.min_build || 0) > (CFG.BUILD_CODE || 0)) return false;
                        if ((b.version_code || 0) <= (CFG.BUILD_CODE || 0)) return false;
                        if (isBad(b.module, b.version_code)) return false;
                        var pct = b.rollout_pct == null ? 100 : +b.rollout_pct;
                        var h = 0, s = dev + ':' + b.module + ':' + b.version_code;
                        for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
                        return (h % 100) < pct;
                    });
                    return wanted.reduce(function (p, b) {
                        return p.then(function (acc) {
                            return get(b.module).then(function (cur) {
                                if (cur && (cur.version_code || 0) >= b.version_code) return acc;
                                return fetch(new URL(b.url, base).href, { cache: 'no-store' })
                                    .then(function (r) { if (!r.ok) throw new Error('bundle_' + r.status); return r.arrayBuffer(); })
                                    .then(function (buf) {
                                        return verify(buf, b).then(function (h) {
                                            var j = JSON.parse(new TextDecoder().decode(buf));
                                            if (j.module !== b.module || j.version_code !== b.version_code) throw new Error('bundle_meta');
                                            var files = {};
                                            Object.keys(j.files || {}).forEach(function (p) {
                                                // v2: متنِ خام ؛ v1: base64
                                                files[p] = j.format === 'apex-bundle-v1' ? new TextDecoder().decode(b64bytes(j.files[p])) : String(j.files[p]);
                                            });
                                            return put({ module: b.module, version: j.version, version_code: j.version_code,
                                                         sha256: h, files: files, installed_at: Date.now() });
                                        });
                                    })
                                    .then(function () { acc.push(b.module + '@' + b.version); return acc; })
                                    .catch(function (e) { acc.push('✗ ' + b.module + ': ' + (e && e.message)); return acc; });
                            });
                        });
                    }, Promise.resolve([]));
                })
                .catch(function (e) { return { error: e && e.message }; });
        }
        return { active: active, check: check, checkTrial: checkTrial, beginTrial: beginTrial, confirm: confirm,
                 get: get, del: del, markBad: markBad };
    })();

    // ───────────────────────── خواندنِ فایل‌ها (بسته یا برنامه) ─────────────────────────
    var MIME = { js: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json' };
    function blobUrl(text, path, absBase) {
        var ext = (path.split('.').pop() || '').toLowerCase();
        if (ext === 'css' && absBase) {
            // آدرس‌های نسبیِ داخلِ CSS (فونت/تصویر) به پوشهٔ اصلیِ ماژول اشاره کنند
            text = text.replace(/url\(\s*(['"]?)(?!data:|https?:|blob:|#|\/)([^'")]+)\1\s*\)/g, function (_, q, u) {
                return 'url(' + q + new URL(u, absBase).href + q + ')';
            });
        }
        return URL.createObjectURL(new Blob([text], { type: (MIME[ext] || 'text/plain') + ';charset=utf-8' }));
    }
    function readFile(bundle, folder, path) {
        if (bundle && bundle.files && bundle.files[path] != null) return Promise.resolve(bundle.files[path]);
        return fetch(folder + path, { cache: isNative() ? 'default' : 'no-cache' }).then(function (r) {
            if (!r.ok) throw new Error(path + ' ' + r.status);
            return r.text();
        });
    }

    // ───────────────────────── بارگذاریِ هسته (پوسته و پل) ─────────────────────────
    //  هر پروندهٔ apex/* که در بستهٔ «core» آمده باشد از بسته خوانده می‌شود؛ بقیه از خودِ برنامه.
    var _core = null;
    var CORE_BASE = new URL('apex/', location.href).href;
    function core() {
        if (_core) return _core;
        _core = OTA.active('core').then(function (b) {
            var urls = {};
            if (b && b.files) Object.keys(b.files).forEach(function (p) {
                if (p.indexOf('apex/') === 0 && /\.(js|css)$/i.test(p)) urls[p.slice(5)] = blobUrl(b.files[p], p, CORE_BASE);
            });
            var url = function (f) { return urls[f] || (CORE_BASE + f); };
            return { bundle: b, urls: urls, url: url };
        });
        return _core;
    }
    // دادهٔ دستگاه برای یک ماژول نشستِ ابریِ فعال دارد؟ (برای جابه‌جاییِ فوریِ کسب‌وکار)
    function hasSession(moduleId) {
        var m = moduleById(moduleId); if (!m) return false;
        var v = rawGet((m.storagePrefix || '') + 'jouya_sync_session');
        try { var o = JSON.parse(v); return !!(o && (o.refresh_token || o.access_token)); } catch (e) { return false; }
    }

    // ───────────────────────── باز کردنِ ماژول ─────────────────────────
    function launch(moduleId, intent) {
        var mod = moduleById(moduleId);
        if (!mod) return showShell();
        rawSet(K_MODULE, moduleId);
        if (intent) rawSet(K_INTENT, intent);
        var folder = 'modules/' + moduleId + '/';
        var absBase = new URL(folder, location.href).href;
        return Promise.all([core(), OTA.active(moduleId)]).then(function (r) {
            var c = r[0], b = r[1];
            if (b) OTA.beginTrial(moduleId, b.version_code);
            if (c.bundle) OTA.beginTrial('core', c.bundle.version_code);
            return readFile(b, folder, 'index.html').then(function (html) {
                // (2.1.27) وب: فایل‌های ماژول با نشانِ همین ساخت خواسته می‌شوند (پس از انتشار، فایلِ کهنهٔ حافظهٔ مرورگر قاطی نشود)
                if (!b && !isNative()) {
                    var bm = /<meta name="apex-build" content="([A-Za-z0-9]+)"/.exec(html);
                    if (bm) html = html.replace(/(\s(?:src|href)\s*=\s*)(["'])([^"'#?:]+\.(?:js|css))\2/g, function (all, pre, q, p) { return pre + q + p + '?b=' + bm[1] + q; });
                }
                if (b) {
                    // فایل‌های بسته جای فایل‌های برنامه را می‌گیرند (فقط همان‌هایی که در بسته هست)
                    html = html.replace(/(\s(?:src|href)\s*=\s*)(["'])([^"'#?]+)((?:\?[^"']*)?)\2/g, function (all, pre, q, p) {
                        if (b.files[p] == null || /\.html$/i.test(p)) return all;
                        return pre + q + blobUrl(b.files[p], p, absBase) + q;
                    });
                }
                // «نصبِ برنامه» (PWA) همیشه کلِ اپیکس را نصب کند، نه پوشهٔ یک ماژول
                html = html.replace(/(<link\b[^>]*\brel\s*=\s*["']manifest["'][^>]*\bhref\s*=\s*["'])[^"']*(["'])/i,
                    function (_, a, z) { return a + new URL('manifest.webmanifest', location.href).href + z; });
                // آیکنِ زبانه/صفحه همیشه آیکنِ APEX
                html = html.replace(/(<link\b[^>]*\brel\s*=\s*["'](?:shortcut icon|icon|apple-touch-icon)["'][^>]*\bhref\s*=\s*["'])[^"']*(["'])/gi,
                    function (all, a, z) { return a + CORE_BASE + (/apple-touch/i.test(all) ? 'icons/apple-touch-icon.png' : 'icons/favicon.ico') + z; });
                // config.js ← مقدارهای همین نصب ← پرونده‌های هسته به ترتیبِ coreScripts (از configِ همان بسته)
                var head = '<base href="' + absBase + '">' +
                    '<script src="' + c.url('config.js') + '"><\/script>' +
                    '<script>window.APEX_CONFIG&&(window.APEX_CONFIG.FLAVOR=' + JSON.stringify(CFG.FLAVOR) +
                    ',window.APEX_CONFIG.BUILD_CODE=' + (CFG.BUILD_CODE || 0) +
                    ',window.APEX_CONFIG.SHELL_VERSION=' + JSON.stringify(CFG.SHELL_VERSION) +
                    ',window.APEX_CONFIG.OTA_PUBLIC_KEY_JWK=' + JSON.stringify(CFG.OTA_PUBLIC_KEY_JWK || null) + ');' +
                    '(function(){var C=window.APEX_CONFIG||{},U=' + JSON.stringify(c.urls) + ',B=' + JSON.stringify(CORE_BASE) + ';' +
                    '(C.coreScripts||["bridge.js"]).forEach(function(f){document.write(\'<script src="\'+(U[f]||B+f)+\'"><\\/script>\')})})();<\/script>';
                if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, function (h) { return h + head; });
                else html = head + html;
                window.__APEX.current = { module: moduleId, bundle: b ? { version: b.version, version_code: b.version_code } : null,
                                          core: c.bundle ? { version: c.bundle.version, version_code: c.bundle.version_code } : null,
                                          intent: rawGet(K_INTENT) || '' };
                document.open();
                document.write(html);
                document.close();
            });
        }).catch(function (e) {
            // اگر بستهٔ تازه مشکل داشت، با فایل‌های خودِ برنامه دوباره امتحان می‌شود
            var t = rawJ(K_TRIAL, null);
            if (t) { OTA.markBad(t.module, t.code); rawDel(K_TRIAL); return OTA.del(t.module).then(function () { location.reload(); }); }
            showError(e);
        });
    }

    function showShell(opts) {
        return core().then(function (c) {
            var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = c.url('shell.css'); document.head.appendChild(l);
            return new Promise(function (res, rej) {
                var s = document.createElement('script'); s.src = c.url('shell.js');
                s.onload = function () { res(); }; s.onerror = function () { rej(new Error('shell.js')); };
                document.head.appendChild(s);
            });
        }).then(function () {
            return detectExisting().then(function (existing) {
                if (window.APEX_SHELL) window.APEX_SHELL.render({ existing: existing, opts: opts || {} });
            });
        }).catch(showError);
    }

    function showError(e) {
        var el = document.getElementById('apex-boot');
        if (el) el.innerHTML = '<div class="apex-boot-err">برنامه باز نشد. لطفاً دوباره باز کنید.<br><small>' +
            String((e && e.message) || e).replace(/[<>&]/g, '') + '</small><br><button onclick="location.reload()">دوباره</button></div>';
    }

    // ثبتِ Service Workerِ ریشه (فقط نسخهٔ وب)
    function registerSW() {
        if (isNative() || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
        // همان نامِ قبلی (service-worker.js در ریشه) تا ثبتِ قدیمیِ هر کاربر خودکار جایگزین شود
        try { navigator.serviceWorker.register(new URL('service-worker.js', location.href).href, { scope: new URL('./', location.href).href }).catch(function () {}); } catch (e) {}
    }

    window.__APEX = {
        launcher: true, OTA: OTA, launch: launch, showShell: showShell, isNative: isNative,
        rawGet: rawGet, rawSet: rawSet, rawDel: rawDel, detectExisting: detectExisting, moduleById: moduleById,
        hasSession: hasSession,
        // دادهٔ یک‌بارمصرف از صفحهٔ اپیکس به ماژول (فقط در حافظه؛ هرگز در localStorage نوشته نمی‌شود)
        handoff: null,
        // همان، از داخلِ یک ماژول به ماژولِ دیگر (با بارگذاریِ دوباره): فقط در sessionStorageِ همین
        // پنجره، حداکثر ۲ دقیقه، و بلافاصله پس از خواندن پاک می‌شود.
        handoffReload: function (h, moduleId) {
            try { _s.call(window.sessionStorage, K_HANDOFF, JSON.stringify({ h: h, at: Date.now() })); } catch (e) {}
            if (moduleId && moduleById(moduleId)) rawSet(K_MODULE, moduleId);
            location.reload();
        },
        // صفحهٔ حسابِ اپیکس (ورود/ساختِ حساب) — هیچ داده‌ای پاک نمی‌شود
        openAuth: function (o) { rawSet(K_AUTH, JSON.stringify(o || {})); location.reload(); },
        // بازگشت به صفحهٔ آغاز (بدونِ پاک کردنِ هیچ داده‌ای)
        switchBusiness: function () { rawDel(K_MODULE); rawDel(K_INTENT); location.reload(); }
    };

    // ───────────────────────── شروع ─────────────────────────
    function start() {
        registerSW();
        try {
            var SS = window.sessionStorage, hv = _g.call(SS, K_HANDOFF);
            if (hv) { _r.call(SS, K_HANDOFF); var ho = JSON.parse(hv); if (ho && ho.h && Date.now() - ho.at < 120000) window.__APEX.handoff = ho.h; }
        } catch (e) {}
        OTA.checkTrial().then(function () {
            var q = new URLSearchParams(location.search);
            var forced = q.get('apex_module');
            if (forced) {
                // فقط یک بار اعمال می‌شود؛ از نشانی برداشته می‌شود تا «بازگشایی» یا «تغییرِ کسب‌وکار» گیر نکند
                q.delete('apex_module');
                try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q.toString() : '') + location.hash); } catch (e) {}
                if (moduleById(forced)) rawSet(K_MODULE, forced);
            }
            // درخواستِ صفحهٔ حسابِ اپیکس (از داخلِ ماژول: خروج، تعویضِ حساب، فعال‌سازیِ مهمان)
            var auth = rawJ(K_AUTH, null);
            if (auth) { rawDel(K_AUTH); return showShell({ auth: auth }); }
            var mod = forced || rawGet(K_MODULE);
            if (mod && moduleById(mod)) return launch(mod);
            return detectExisting().then(function (ex) {
                // کاربرِ فعلی با دادهٔ فقط یک کسب‌وکار → مستقیم همان (کدِ فعال‌سازی‌اش همان می‌ماند)
                if (ex.length === 1) return launch(ex[0]);
                return showShell();
            });
        });
    }
    start();
})();
