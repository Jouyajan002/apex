/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX HOSPITAL — هسته: تاریخِ هجریِ شمسی، حافظهٔ محلی (IndexedDB)، حساب، همگام‌سازی، واتساپ
 *  همهٔ اطلاعاتِ شفاخانه اول روی همین دستگاه ذخیره می‌شود (بی‌اینترنت هم کار می‌کند) و هر وقت
 *  اینترنت بود با سرورِ مشترکِ APEX (جدولِ hos_records، جدا برای هر شفاخانه) همگام می‌شود.
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    var CFG = window.APEX_CONFIG;
    if (!CFG) { try { location.replace('../../index.html?apex_module=hospital'); } catch (e) {} return; }
    var A = window.__APEX || {};
    var PFX = 'apexhos:';
    var URL0 = CFG.supabaseUrl, KEY = CFG.supabaseAnonKey;
    var NATIVE = false; try { NATIVE = !!(A.isNative && A.isNative()); } catch (e) {}
    var _fetch = window.fetch.bind(window);

    // ─────────── ابزار ───────────
    function lget(k) { try { return localStorage.getItem(PFX + k); } catch (e) { return null; } }
    function lset(k, v) { try { if (v == null) localStorage.removeItem(PFX + k); else localStorage.setItem(PFX + k, v); } catch (e) {} }
    function ljson(k, d) { try { var v = JSON.parse(lget(k)); return v == null ? d : v; } catch (e) { return d; } }
    function uid() {
        try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
    }
    function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    var FA = '۰۱۲۳۴۵۶۷۸۹', AR = '٠١٢٣٤٥٦٧٨٩';
    function fa(x) { return String(x == null ? '' : x).replace(/\d/g, function (d) { return FA[d]; }); }
    function en(x) { return String(x == null ? '' : x).replace(/[۰-۹]/g, function (d) { return FA.indexOf(d); }).replace(/[٠-٩]/g, function (d) { return AR.indexOf(d); }); }
    function num(x) { var n = parseFloat(en(x).replace(/[,،\s]/g, '')); return isFinite(n) ? n : 0; }
    function money(n) { n = Math.round((+n || 0) * 100) / 100; return fa(n.toLocaleString('en-US')); }
    function pad(n) { return (n < 10 ? '0' : '') + n; }

    // ─────────── تاریخِ هجریِ شمسی (افغانستان) ───────────
    var JM = ['حمل', 'ثور', 'جوزا', 'سرطان', 'اسد', 'سنبله', 'میزان', 'عقرب', 'قوس', 'جدی', 'دلو', 'حوت'];
    var WD = ['یک‌شنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
    function div(a, b) { return ~~(a / b); }
    function mod(a, b) { return a - ~~(a / b) * b; }
    function jalCal(jy) {
        var br = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
        var gy = jy + 621, leapJ = -14, jp = br[0], jm, jump = 0, leap, leapG, march, n, i;
        for (i = 1; i < br.length; i++) { jm = br[i]; jump = jm - jp; if (jy < jm) break; leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = jm; }
        n = jy - jp; leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
        if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
        leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150; march = 20 + leapJ - leapG;
        if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
        leap = mod(mod(n + 1, 33) - 1, 4); if (leap === -1) leap = 4;
        return { leap: leap, gy: gy, march: march };
    }
    function g2d(gy, gm, gd) { var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408; return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752; }
    function d2g(jdn) { var j = 4 * jdn + 139361631; j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908; var i = div(mod(j, 1461), 4) * 5 + 308; var gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1; return { gy: div(j, 1461) - 100100 + div(8 - gm, 6), gm: gm, gd: gd }; }
    function j2d(jy, jm, jd) { var r = jalCal(jy); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; }
    function d2j(jdn) {
        var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy), k = jdn - g2d(gy, 3, r.march), jm, jd;
        if (k >= 0) { if (k <= 185) { return { jy: jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 }; } k -= 186; }
        else { jy -= 1; k += 179; if (r.leap === 1) k += 1; }
        jm = 7 + div(k, 30); jd = mod(k, 30) + 1; return { jy: jy, jm: jm, jd: jd };
    }
    function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function today() { return isoOf(new Date()); }
    function nowTime() { var d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
    function isoParts(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; }
    function toJ(iso) { var p = isoParts(iso); return p ? d2j(g2d(p.y, p.m, p.d)) : null; }
    function fromJ(jy, jm, jd) { var g = d2g(j2d(jy, jm, jd)); return g.gy + '-' + pad(g.gm) + '-' + pad(g.gd); }
    function jdate(iso) { var j = toJ(iso); return j ? fa(j.jy + '/' + pad(j.jm) + '/' + pad(j.jd)) : ''; }
    function jlong(iso) { var j = toJ(iso); return j ? fa(j.jd) + ' ' + JM[j.jm - 1] + ' ' + fa(j.jy) : ''; }
    function weekday(iso) { var p = isoParts(iso); return p ? WD[new Date(p.y, p.m - 1, p.d).getDay()] : ''; }
    function parseJ(s) {
        var m = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/.exec(en(String(s || '').trim()));
        if (!m) return null;
        var jy = +m[1], jm = +m[2], jd = +m[3];
        if (jm < 1 || jm > 12 || jd < 1 || jd > (jm <= 6 ? 31 : 30)) return null;
        if (jm === 12 && jd === 30 && jalCal(jy).leap !== 0) return null;
        return fromJ(jy, jm, jd);
    }
    function monthKey(iso) { var j = toJ(iso || today()); return j.jy + '-' + pad(j.jm); }
    function monthName(key) { var a = String(key || '').split('-'); return a.length === 2 ? JM[(+a[1]) - 1] + ' ' + fa(a[0]) : String(key || ''); }
    function monthLen(jy, jm) { return jm <= 6 ? 31 : jm <= 11 ? 30 : (jalCal(jy).leap === 0 ? 30 : 29); }
    function monthRange(key) { var a = String(key).split('-'), jy = +a[0], jm = +a[1]; return [fromJ(jy, jm, 1), fromJ(jy, jm, monthLen(jy, jm))]; }
    function monthShift(key, n) { var a = String(key).split('-'), t = (+a[0]) * 12 + (+a[1] - 1) + n; return Math.floor(t / 12) + '-' + pad(t % 12 + 1); }
    function addDays(iso, n) { var p = isoParts(iso), d = new Date(p.y, p.m - 1, p.d + n); return isoOf(d); }
    function daysBetween(a, b) { var p = isoParts(a), q = isoParts(b); return Math.round((new Date(q.y, q.m - 1, q.d) - new Date(p.y, p.m - 1, p.d)) / 86400000); }
    function fmtTime(t) { return fa(t || ''); }
    function fmtTs(ms) { if (!ms) return ''; var d = new Date(ms); return jdate(isoOf(d)) + ' ' + fa(pad(d.getHours()) + ':' + pad(d.getMinutes())); }

    // ─────────── رویدادها ───────────
    var LS = {};
    function on(ev, fn) { (LS[ev] = LS[ev] || []).push(fn); }
    function emit(ev, x) { (LS[ev] || []).slice().forEach(function (fn) { try { fn(x); } catch (e) { try { console.warn('[hos]', ev, e); } catch (_) {} } }); }

    // ─────────── حافظهٔ محلی ───────────
    //  هر رکورد: {k, s(محدوده: شناسهٔ شفاخانه یا guest), c(مجموعه), id, d(داده), u(زمانِ تغییر), del, dirty, sv(زمانِ سرور)}
    var IDB = null, MEM = {}, SCOPE = null;
    function idbOpen() {
        return new Promise(function (res) {
            try {
                if (!window.indexedDB) return res(null);
                var r = indexedDB.open('apexhos_store', 1);
                r.onupgradeneeded = function () {
                    var db = r.result;
                    if (!db.objectStoreNames.contains('rec')) { var st = db.createObjectStore('rec', { keyPath: 'k' }); st.createIndex('s', 's', { unique: false }); }
                    if (!db.objectStoreNames.contains('bak')) db.createObjectStore('bak', { keyPath: 'id' });
                };
                r.onsuccess = function () { IDB = r.result; res(IDB); };
                r.onerror = function () { res(null); };
                r.onblocked = function () { res(null); };
            } catch (e) { res(null); }
        });
    }
    function tx(store, mode, fn) {
        return new Promise(function (res, rej) {
            if (!IDB) return rej(new Error('no_idb'));
            var t = IDB.transaction(store, mode), st = t.objectStore(store), out;
            try { out = fn(st); } catch (e) { return rej(e); }
            t.oncomplete = function () { res(out && 'result' in out ? out.result : out); };
            t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error); };
        });
    }
    function lsKey(scope) { return 'recs:' + scope; }
    function loadScope(scope) {
        SCOPE = scope; MEM = {};
        var put = function (r) { (MEM[r.c] = MEM[r.c] || {})[r.id] = r; };
        if (!IDB) { var o = ljson(lsKey(scope), {}); Object.keys(o).forEach(function (k) { put(o[k]); }); return Promise.resolve(); }
        return tx('rec', 'readonly', function (st) { return st.index('s').getAll(scope); }).then(function (rows) { (rows || []).forEach(put); });
    }
    var _lsTimer = null;
    function persist(r) {
        if (IDB) return tx('rec', 'readwrite', function (st) { st.put(r); }).catch(function (e) { try { console.warn('[hos] save', e); } catch (_) {} });
        clearTimeout(_lsTimer);
        _lsTimer = setTimeout(function () { var o = {}; Object.keys(MEM).forEach(function (c) { Object.keys(MEM[c]).forEach(function (id) { var x = MEM[c][id]; o[x.k] = x; }); }); lset(lsKey(SCOPE), JSON.stringify(o)); }, 200);
        return Promise.resolve();
    }
    function persistMany(list) {
        if (!list.length) return Promise.resolve();
        if (IDB) return tx('rec', 'readwrite', function (st) { list.forEach(function (r) { st.put(r); }); });
        return persist(list[0]);
    }
    function mk(c, id, d, extra) { var r = { k: SCOPE + '|' + c + '|' + id, s: SCOPE, c: c, id: id, d: d, u: Date.now(), del: false, dirty: true, sv: null }; if (extra) for (var x in extra) r[x] = extra[x]; return r; }
    var DB = {
        all: function (c) { var m = MEM[c] || {}, out = []; for (var id in m) if (!m[id].del) out.push(m[id].d); return out; },
        get: function (c, id) { var r = MEM[c] && MEM[c][id]; return r && !r.del ? r.d : null; },
        count: function (c) { return DB.all(c).length; },
        put: function (c, d, quiet) {
            if (!SCOPE) throw new Error('no_scope');
            d = clone(d); if (!d.id) d.id = uid();
            var old = MEM[c] && MEM[c][d.id];
            if (!d.createdAt) d.createdAt = (old && old.d && old.d.createdAt) || Date.now();
            d.updatedAt = Date.now();
            var r = mk(c, d.id, d, old ? { sv: old.sv } : null);
            (MEM[c] = MEM[c] || {})[d.id] = r;
            persist(r);
            if (!quiet) { emit('change', { c: c, id: d.id }); Sync.soon(); }
            return d;
        },
        putMany: function (c, list) {
            var recs = list.map(function (d) {
                d = clone(d); if (!d.id) d.id = uid();
                var old = MEM[c] && MEM[c][d.id];
                if (!d.createdAt) d.createdAt = (old && old.d && old.d.createdAt) || Date.now();
                d.updatedAt = Date.now();
                var r = mk(c, d.id, d, old ? { sv: old.sv } : null); (MEM[c] = MEM[c] || {})[d.id] = r; return r;
            });
            persistMany(recs); emit('change', { c: c }); Sync.soon();
            return recs.map(function (r) { return r.d; });
        },
        del: function (c, id) {
            var old = MEM[c] && MEM[c][id]; if (!old) return;
            var r = mk(c, id, old.d, { del: true, sv: old.sv });
            MEM[c][id] = r; persist(r); emit('change', { c: c, id: id }); Sync.soon();
        },
        dirty: function () { var out = []; Object.keys(MEM).forEach(function (c) { Object.keys(MEM[c]).forEach(function (id) { if (MEM[c][id].dirty) out.push(MEM[c][id]); }); }); return out; },
        scope: function () { return SCOPE; },
        // اطلاعاتِ کامل برای پشتیبان (JSON) — همان قالب با «ورودِ اطلاعات» برمی‌گردد
        exportObj: function () {
            var o = { app: 'apex-hospital', version: 1, at: new Date().toISOString(), data: {} };
            Object.keys(MEM).forEach(function (c) { var l = DB.all(c); if (l.length) o.data[c] = l; });
            return o;
        },
        importObj: function (o) {
            if (!o || o.app !== 'apex-hospital' || !o.data) throw new Error('bad_file');
            var n = 0;
            Object.keys(o.data).forEach(function (c) {
                if (!/^[a-z_]{2,20}$/.test(c) || !Array.isArray(o.data[c])) return;
                var recs = o.data[c].filter(function (d) { return d && d.id; }).map(function (d) { var old = MEM[c] && MEM[c][d.id]; var r = mk(c, d.id, clone(d), old ? { sv: old.sv } : null); (MEM[c] = MEM[c] || {})[d.id] = r; n++; return r; });
                persistMany(recs);
            });
            emit('change', {}); Sync.soon();
            return n;
        },
        // انتقالِ اطلاعاتِ یک محدوده (مثلاً مهمان) به محدودهٔ فعلی — هیچ‌چیز از مبدأ پاک نمی‌شود
        copyFrom: function (from) {
            if (!from || from === SCOPE) return Promise.resolve(0);
            var take = function (rows) {
                var recs = (rows || []).filter(function (r) { return !r.del; }).map(function (r) {
                    var cur = MEM[r.c] && MEM[r.c][r.id]; if (cur && !cur.del) return null;
                    var x = mk(r.c, r.id, clone(r.d)); (MEM[r.c] = MEM[r.c] || {})[r.id] = x; return x;
                }).filter(Boolean);
                return persistMany(recs).then(function () { emit('change', {}); Sync.soon(); return recs.length; });
            };
            if (!IDB) { var o = ljson(lsKey(from), {}); return take(Object.keys(o).map(function (k) { return o[k]; })); }
            return tx('rec', 'readonly', function (st) { return st.index('s').getAll(from); }).then(take);
        },
        scopeCount: function (scope) {
            if (!IDB) { var o = ljson(lsKey(scope), {}); return Promise.resolve(Object.keys(o).filter(function (k) { return !o[k].del; }).length); }
            return tx('rec', 'readonly', function (st) { return st.index('s').count(scope); }).catch(function () { return 0; });
        }
    };

    // پشتیبانِ خودکارِ روزانه روی همین دستگاه (۷ نسخهٔ آخر)
    function autoBackup() {
        if (!IDB || !SCOPE) return;
        var day = today(); if (lget('bak_day:' + SCOPE) === day) return;
        var o = DB.exportObj(); if (!Object.keys(o.data).length) return;
        tx('bak', 'readwrite', function (st) { st.put({ id: SCOPE + '|' + day, s: SCOPE, day: day, json: JSON.stringify(o) }); })
            .then(function () { lset('bak_day:' + SCOPE, day); return tx('bak', 'readonly', function (st) { return st.getAllKeys(); }); })
            .then(function (keys) {
                var mine = (keys || []).filter(function (k) { return String(k).indexOf(SCOPE + '|') === 0; }).sort().reverse().slice(7);
                if (mine.length) tx('bak', 'readwrite', function (st) { mine.forEach(function (k) { st.delete(k); }); });
            }).catch(function () {});
    }
    function backups() {
        if (!IDB || !SCOPE) return Promise.resolve([]);
        return tx('bak', 'readonly', function (st) { return st.getAll(); }).then(function (l) { return (l || []).filter(function (b) { return b.s === SCOPE; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; }); });
    }

    // ─────────── حساب (سرورِ مشترکِ APEX) ───────────
    var S = ljson('jouya_sync_session', null);
    function devKey() { var k = lget('device_key'); if (!k) { k = uid(); lset('device_key', k); } return k; }
    function headers(extra) {
        var h = { apikey: KEY, 'Content-Type': 'application/json', 'x-jouya-device': devKey() };
        if (NATIVE) h['x-jouya-native'] = '1';
        if (S && S.access_token) h.Authorization = 'Bearer ' + S.access_token;
        if (extra) for (var x in extra) h[x] = extra[x];
        return h;
    }
    function saveS() { if (S) lset('jouya_sync_session', JSON.stringify(S)); else lset('jouya_sync_session', null); }
    function jfetch(url, opt) {
        return _fetch(url, opt).then(function (r) {
            return r.text().then(function (t) {
                var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
                if (!r.ok) { var e = new Error((j && (j.error_description || j.msg || j.message || j.error)) || ('HTTP ' + r.status)); e.status = r.status; e.body = j; throw e; }
                return j;
            });
        });
    }
    function authCall(path, body) {
        return jfetch(URL0 + '/auth/v1/' + path, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    }
    function setTok(j, extra) {
        var keep = S || {};
        S = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || (Math.floor(Date.now() / 1000) + (j.expires_in || 3600)),
              user_id: (j.user && j.user.id) || keep.user_id, email: ((j.user && j.user.email) || keep.email || '').toLowerCase(),
              workspaceId: keep.workspaceId || null, wsName: keep.wsName || '', role: keep.role || 'owner' };
        if (extra) for (var x in extra) S[x] = extra[x];
        saveS();
    }
    var _ref = null;
    function fresh() {
        if (!S || !S.refresh_token) return Promise.reject(Object.assign(new Error('no_session'), { status: 401 }));
        if (S.expires_at && S.expires_at * 1000 - Date.now() > 90000) return Promise.resolve();
        if (_ref) return _ref;
        _ref = authCall('token?grant_type=refresh_token', { refresh_token: S.refresh_token }).then(function (j) { setTok(j); _ref = null; }, function (e) {
            _ref = null;
            if (e.status === 400 || e.status === 401) { emit('auth_lost'); }
            throw e;
        });
        return _ref;
    }
    function rpc(fn, body) {
        return fresh().then(function () { return jfetch(URL0 + '/rest/v1/rpc/' + fn, { method: 'POST', headers: headers(), body: JSON.stringify(body || {}) }); });
    }
    function rest(path, opt) {
        opt = opt || {};
        return fresh().then(function () { return jfetch(URL0 + '/rest/v1/' + path, { method: opt.method || 'GET', headers: headers(opt.headers), body: opt.body ? JSON.stringify(opt.body) : undefined }); });
    }
    function fn(name, body) {
        return fresh().then(function () { return jfetch(URL0 + '/functions/v1/' + name, { method: 'POST', headers: headers(), body: JSON.stringify(body || {}) }); });
    }
    var LIC_ERR = { not_found: 'کدِ فعال‌سازی پیدا نشد.', wrong_type: 'این کدِ فعال‌سازی برای «اپیکس ایجوکیشن» نیست.', inactive: 'این کد غیرفعال است.',
        expired: 'مدتِ این کد تمام شده است.', already_used: 'این کد قبلاً استفاده شده است.', not_workspace_member: 'این حساب به این شفاخانه دسترسی ندارد.' };
    var Auth = {
        session: function () { return S; },
        signedIn: function () { return !!(S && S.refresh_token); },
        isGuest: function () { return !Auth.signedIn() && lget('apx_guest') === '1'; },
        guestStart: function () { var t = +(lget('guest_start') || 0); return t || 0; },
        guestDaysLeft: function () { var t = Auth.guestStart(); if (!t) return 7; return Math.max(0, 7 - Math.floor((Date.now() - t) / 86400000)); },
        startGuest: function () {
            if (!lget('guest_start')) lset('guest_start', String(Date.now()));
            lset('apx_guest', '1');
        },
        login: function (email, password) {
            return authCall('token?grant_type=password', { email: String(email || '').trim().toLowerCase(), password: password }).then(function (j) { S = null; setTok(j); return Auth.pickWorkspace(); });
        },
        // ثبتِ نام (یا ادامه با حسابِ موجود)، ساختِ شفاخانه و فعال‌سازی با کد
        register: function (f) {
            var email = String(f.email || '').trim().toLowerCase(), pw = f.password || '';
            return authCall('signup', { email: email, password: pw, data: { full_name: f.fullName || '', phone: f.phone || '' } }).then(function (j) {
                if (j && j.access_token) { S = null; setTok(j); return; }
                return authCall('token?grant_type=password', { email: email, password: pw }).then(function (j2) { S = null; setTok(j2); });
            }, function (e) {
                var m = String((e && e.message) || '');
                if (/registered|exists/i.test(m)) return authCall('token?grant_type=password', { email: email, password: pw }).then(function (j2) { S = null; setTok(j2); }, function () { throw new Error('این ایمیل قبلاً حساب دارد و رمز درست نیست.'); });
                throw e;
            }).then(function () {
                return Auth.activate(f.code, f.bizName);
            });
        },
        activate: function (code, name) {
            return rpc('apex_bootstrap_workspace', { p_type: 'hospital', p_name: name || null }).then(function (j) {
                if (!j || !j.ok || !j.workspace_id) throw new Error('ساختِ شفاخانه روی سرور ممکن نشد (' + ((j && j.error) || '') + ').');
                S.workspaceId = j.workspace_id; S.wsName = name || S.wsName || ''; S.role = j.role || 'owner'; saveS();
                if (!code) return j;
                return rpc('claim_license', { p_code: String(code).trim().toUpperCase(), p_workspace: j.workspace_id }).then(function (c) {
                    if (!c || !c.ok) { var er = new Error(LIC_ERR[c && c.error] || 'فعال‌سازی ممکن نشد.'); er.code = c && c.error; throw er; }
                    return j;
                });
            });
        },
        adopt: function (sess) {
            if (!sess || !sess.access_token || !sess.refresh_token) return Promise.reject(new Error('bad_session'));
            S = null; setTok(sess); return Auth.pickWorkspace();
        },
        pickWorkspace: function () {
            return rpc('apex_my_workspaces', {}).then(function (list) {
                list = Array.isArray(list) ? list : [];
                try { (A.rawSet || function () {})('__apex:acct_ws', JSON.stringify({ at: Date.now(), list: list, email: (S && S.email) || '' })); } catch (e) {}
                var w = list.filter(function (x) { return x.business_type === 'hospital'; })[0];
                if (!w) return { none: true, others: list.map(function (x) { return x.business_type; }) };
                S.workspaceId = w.workspace_id; S.wsName = w.name || ''; S.role = w.is_owner ? 'owner' : (w.role || 'staff');
                S.perms = w.permissions || []; S.license = w.license || null; saveS();
                return { ws: w };
            });
        },
        license: function () {
            if (!S || !S.workspaceId) return Promise.resolve(null);
            return rpc('license_status', { p_workspace: S.workspaceId }).then(function (j) { if (j && j.ok) { S.license = j; saveS(); lset('lic_cache', JSON.stringify(j)); } return j; });
        },
        device: function () {
            if (!S || !S.workspaceId) return Promise.resolve({ ok: true, allowed: true });
            var name = (NATIVE ? 'نسخهٔ نصبی' : 'مرورگر') + ' — ' + (navigator.platform || '');
            return rpc('register_device', { p_workspace: S.workspaceId, p_device: devKey(), p_name: name });
        },
        forgot: function (email) { return authCall('recover', { email: String(email || '').trim().toLowerCase() }); },
        logout: function () {
            try { Sync.push(); } catch (e) {}
            S = null; saveS(); lset('apx_guest', null);
        },
        changePassword: function (pw) {
            return fresh().then(function () { return jfetch(URL0 + '/auth/v1/user', { method: 'PUT', headers: headers(), body: JSON.stringify({ password: pw }) }); });
        },
        canWrite: function () {
            if (Auth.isGuest()) return Auth.guestDaysLeft() > 0;
            var L = S && S.license; if (L && (L.active === false || L.expired)) return false;
            return true;
        },
        isOwner: function () { return Auth.isGuest() || !S || S.role === 'owner' || S.role === 'manager' || S.role === 'admin'; }
    };

    // ─────────── همگام‌سازی ───────────
    var Sync = {
        state: 'idle', last: +(lget('sync_last') || 0), err: '',
        _t: null, _busy: false,
        on: function () { return Auth.signedIn() && S && S.workspaceId && SCOPE === S.workspaceId; },
        soon: function () { if (!Sync.on()) return; clearTimeout(Sync._t); Sync._t = setTimeout(function () { Sync.run(); }, 2500); },
        set: function (st, err) { Sync.state = st; Sync.err = err || ''; emit('sync', st); },
        push: function () {
            if (!Sync.on()) return Promise.resolve(0);
            var ws = S.workspaceId, list = DB.dirty();
            if (!list.length) return Promise.resolve(0);
            var chunks = []; for (var i = 0; i < list.length; i += 200) chunks.push(list.slice(i, i + 200));
            var n = 0;
            return chunks.reduce(function (p, ch) {
                return p.then(function () {
                    var body = ch.map(function (r) { return { workspace_id: ws, collection: r.c, record_id: r.id, data: r.d, deleted_at: r.del ? new Date(r.u).toISOString() : null, device_key: devKey() }; });
                    return rest('hos_records?on_conflict=workspace_id,collection,record_id', { method: 'POST', body: body, headers: { Prefer: 'resolution=merge-duplicates,return=representation' } }).then(function (rows) {
                        var by = {}; (rows || []).forEach(function (x) { by[x.collection + '|' + x.record_id] = x.updated_at; });
                        var done = [];
                        ch.forEach(function (r) {
                            var cur = MEM[r.c] && MEM[r.c][r.id];
                            if (cur && cur.u === r.u) { cur.dirty = false; cur.sv = by[r.c + '|' + r.id] || cur.sv; done.push(cur); }
                        });
                        n += done.length; return persistMany(done);
                    });
                });
            }, Promise.resolve()).then(function () { return n; });
        },
        pull: function () {
            if (!Sync.on()) return Promise.resolve(0);
            var ws = S.workspaceId, ck = 'cursor:' + ws, cur = lget(ck) || '1970-01-01T00:00:00Z', got = 0;
            var since = cur === '1970-01-01T00:00:00Z' ? cur : new Date(Date.parse(cur) - 120000).toISOString();   // هم‌پوشانیِ ۲ دقیقه (تراکنش‌های هم‌زمان)
            var page = function (after) {
                return rest('hos_records?select=collection,record_id,data,deleted_at,updated_at&workspace_id=eq.' + ws + '&updated_at=gt.' + encodeURIComponent(after) + '&order=updated_at.asc&limit=1000').then(function (rows) {
                    rows = rows || [];
                    var save = [], maxTs = after;
                    rows.forEach(function (x) {
                        if (x.updated_at > maxTs) maxTs = x.updated_at;
                        var c = x.collection, id = x.record_id, local = MEM[c] && MEM[c][id];
                        if (local && local.sv && local.sv >= x.updated_at) return;          // همین نسخه را داریم
                        if (local && local.dirty) return;                                    // تغییرِ محلیِ ارسال‌نشده برنده است (بعداً فرستاده می‌شود)
                        var r = mk(c, id, x.data || {}, { del: !!x.deleted_at, dirty: false, sv: x.updated_at, u: Date.parse(x.updated_at) || Date.now() });
                        (MEM[c] = MEM[c] || {})[id] = r; save.push(r);
                    });
                    got += save.length;
                    return persistMany(save).then(function () {
                        if (maxTs > cur) { cur = maxTs; lset(ck, cur); }
                        if (rows.length >= 1000) return page(maxTs);
                    });
                });
            };
            return page(since).then(function () { if (got) emit('change', { remote: true }); return got; });
        },
        run: function () {
            if (!Sync.on() || Sync._busy) return Promise.resolve();
            if (navigator.onLine === false) { Sync.set('offline'); return Promise.resolve(); }
            Sync._busy = true; Sync.set('busy');
            return Sync.push().then(function () { return Sync.pull(); }).then(function () { return Sync.push(); }).then(function () {
                Sync._busy = false; Sync.last = Date.now(); lset('sync_last', String(Sync.last)); Sync.set('ok');
            }, function (e) {
                Sync._busy = false; Sync.set('err', (e && e.message) || 'خطا');
                if (e && e.status === 401) emit('auth_lost');
            });
        }
    };
    setInterval(function () { if (Sync.on() && document.visibilityState !== 'hidden') Sync.run(); }, 30000);
    window.addEventListener('online', function () { Sync.run(); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') Sync.run(); });
    window.addEventListener('pagehide', function () { try { Sync.push(); } catch (e) {} });
    // سازگاری با بخش‌های مشترکِ APEX (پروفایل، کسب‌وکارهای من، …)
    window.JouyaSync = {
        session: function () { return S ? { access_token: S.access_token, refresh_token: S.refresh_token, email: S.email, workspaceId: S.workspaceId, user: { id: S.user_id, email: S.email } } : null; },
        pushNow: function () { return Sync.push(); }
    };

    // ─────────── واتساپ ───────────
    function intlPhone(p) {
        var d = en(p).replace(/[^\d+]/g, '').replace(/^\+/, '');
        if (d.indexOf('00') === 0) d = d.slice(2);
        if (d.length === 10 && d.charAt(0) === '0') d = '93' + d.slice(1);
        if (d.length === 9 && d.charAt(0) === '7') d = '93' + d;
        return d;
    }
    function fill(tpl, v) { return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? String(v[k]) : m; }); }
    function invoke(cmd, args) {
        var T = window.__TAURI__, f = (T && ((T.core && T.core.invoke) || (T.tauri && T.tauri.invoke))) || (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke);
        if (!f) return Promise.reject(new Error('no_tauri'));
        try { return Promise.resolve(f(cmd, args || {})); } catch (e) { return Promise.reject(e); }
    }
    function openExt(url) {
        if (window.__TAURI__ || window.__TAURI_INTERNALS__) return invoke('hb_open_uri', { uri: url });
        try { var w = window.open(url, '_blank'); if (!w) location.href = url; } catch (e) { location.href = url; }
        return Promise.resolve();
    }
    var WA = {
        status: ljson('wa_status', null),
        auto: function () { var s = WA.status; return !!(s && s.enabled && s.has_token && Auth.signedIn() && lget('wa_mode') !== 'manual'); },
        refresh: function () {
            if (!Auth.signedIn() || !S.workspaceId) return Promise.resolve(null);
            return rpc('apex_wa_config_status', { p_ws: S.workspaceId }).then(function (j) { WA.status = j || null; lset('wa_status', JSON.stringify(WA.status)); emit('wa', j); return j; }).catch(function () { return WA.status; });
        },
        link: function (to, text) { return 'https://wa.me/' + intlPhone(to) + '?text=' + encodeURIComponent(text || ''); },
        open: function (to, text) {
            var p = intlPhone(to);
            if (window.__TAURI__ || window.__TAURI_INTERNALS__) {
                return invoke('hb_open_uri', { uri: 'whatsapp://send?phone=' + p + '&text=' + encodeURIComponent(text || '') })
                    .catch(function () { return openExt(WA.link(to, text)); });
            }
            return openExt(WA.link(to, text));
        },
        // پیام‌ها در «صندوقِ پیام‌ها» ثبت و (اگر ارسالِ خودکار فعال است) فرستاده می‌شوند
        queue: function (msgs) {
            msgs = (msgs || []).filter(function (m) { return m && intlPhone(m.to).length >= 10 && m.text; });
            if (!msgs.length) return Promise.resolve({ queued: 0 });
            var recs = DB.putMany('walog', msgs.map(function (m) { return { to: m.to, text: m.text, params: m.params || null, sid: m.sid || null, kind: m.kind || 'other', status: 'pending', at: Date.now() }; }));
            if (WA.auto()) return WA.sendPending(recs.map(function (r) { return r.id; })).then(function (r) { return { queued: recs.length, sent: r.sent, failed: r.failed }; });
            return Promise.resolve({ queued: recs.length, manual: true });
        },
        sendPending: function (ids) {
            var list = DB.all('walog').filter(function (m) { return (ids ? ids.indexOf(m.id) !== -1 : (m.status === 'pending' || m.status === 'failed')); });
            if (!list.length || !WA.auto()) return Promise.resolve({ sent: 0, failed: 0 });
            var sent = 0, failed = 0, chunks = [];
            for (var i = 0; i < list.length; i += 50) chunks.push(list.slice(i, i + 50));
            return chunks.reduce(function (p, ch) {
                return p.then(function () {
                    return fn('apex-wa', { workspace_id: S.workspaceId, messages: ch.map(function (m) { return { id: m.id, to: m.to, text: m.text, params: m.params || [] }; }) }).then(function (j) {
                        var res = {}; ((j && j.results) || []).forEach(function (x) { res[x.id] = x; });
                        DB.putMany('walog', ch.map(function (m) { var x = res[m.id]; m.status = x && x.ok ? 'sent' : 'failed'; m.error = x && !x.ok ? x.error : null; m.sentAt = x && x.ok ? Date.now() : null; if (x && x.ok) sent++; else failed++; return m; }));
                    }, function (e) {
                        failed += ch.length;
                        DB.putMany('walog', ch.map(function (m) { m.status = 'failed'; m.error = (e && e.body && e.body.error) || (e && e.message) || 'network'; return m; }));
                        if (e && e.status === 409) { WA.status = Object.assign({}, WA.status || {}, { enabled: false }); lset('wa_status', JSON.stringify(WA.status)); }
                    });
                });
            }, Promise.resolve()).then(function () { return { sent: sent, failed: failed }; });
        },
        intl: intlPhone, fill: fill
    };

    // ─────────── بارگذاری ───────────
    function boot(scope) { return (IDB ? Promise.resolve(IDB) : idbOpen()).then(function () { return loadScope(scope); }).then(function () { emit('change', { boot: true }); setTimeout(autoBackup, 15000); }); }

    window.HOS = {
        CFG: CFG, A: A, NATIVE: NATIVE, PFX: PFX,
        lget: lget, lset: lset, ljson: ljson, uid: uid, esc: esc, fa: fa, en: en, num: num, money: money, pad: pad, clone: clone,
        JM: JM, today: today, nowTime: nowTime, toJ: toJ, fromJ: fromJ, jdate: jdate, jlong: jlong, weekday: weekday, parseJ: parseJ,
        monthKey: monthKey, monthName: monthName, monthRange: monthRange, monthShift: monthShift, monthLen: monthLen, addDays: addDays, daysBetween: daysBetween, fmtTime: fmtTime, fmtTs: fmtTs, isoOf: isoOf,
        on: on, emit: emit, DB: DB, Auth: Auth, Sync: Sync, WA: WA, rpc: rpc, fn: fn, boot: boot, openDb: idbOpen, backups: backups, openExt: openExt, LIC_ERR: LIC_ERR, devKey: devKey
    };
})();
