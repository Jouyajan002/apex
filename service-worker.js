/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX — Service Workerِ ریشه (فقط نسخهٔ وب / PWA؛ نسخه‌های نصبی SW ندارند)
 *  ‑ همیشه «اول شبکه»: آنلاین → تازه‌ترین نسخه؛ آفلاین → آخرین نسخهٔ ذخیره‌شده.
 *  ‑ فقط درخواست‌های GETِ هم‌مبدأ؛ Supabase و هر دامنهٔ دیگر دست‌نخورده می‌ماند.
 *  ‑ باز کردنِ مستقیمِ پوشهٔ یک ماژول به لانچر هدایت می‌شود (تا پل و جداسازی همیشه فعال باشد).
 * ═══════════════════════════════════════════════════════════════════════════ */
var CACHE = 'apex-root-v2';
var CORE = ['./', './index.html', './manifest.webmanifest', './apex/config.js', './apex/launcher.js',
            './apex/bridge.js', './apex/guest.js', './apex/profile.js', './apex/shell.js', './apex/shell.css',
            './apex/icons/icon-192.png', './apex/icons/favicon.ico'];

self.addEventListener('install', function (e) {
    e.waitUntil(caches.open(CACHE).then(function (c) {
        return Promise.all(CORE.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); }));
    }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
    e.waitUntil(caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { if (k.indexOf('apex-root-') === 0 && k !== CACHE) return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); }));
});

function networkFirst(req) {
    return fetch(req).then(function (res) {
        // (2.1.27) نشانیِ بدونِ ?b=… ذخیره می‌شود تا با هر انتشار، حافظهٔ آفلاین بزرگ‌تر نشود
        if (res && res.ok && res.type === 'basic') { var c = res.clone(), u = new URL(req.url); caches.open(CACHE).then(function (cc) { cc.put(u.origin + u.pathname, c); }); }
        return res;
    }).catch(function () {
        return caches.open(CACHE).then(function (cc) { return cc.match(req, { ignoreSearch: true }); }).then(function (m) {
            return m || Response.error();
        });
    });
}

self.addEventListener('fetch', function (e) {
    var req = e.request;
    if (req.method !== 'GET') return;
    var url; try { url = new URL(req.url); } catch (x) { return; }
    if (url.origin !== self.location.origin) return;
    var scope = new URL(self.registration.scope);
    if (url.pathname.indexOf(scope.pathname) !== 0) return;
    var rel = url.pathname.slice(scope.pathname.length);
    if (/(^|\/)version\.json$/i.test(rel)) return;                    // همیشه از شبکه

    if (req.mode === 'navigate') {
        var m = /^modules\/([a-z0-9_-]+)\/(index\.html)?$/i.exec(rel);
        if (m) { e.respondWith(Response.redirect(scope.href + '?apex_module=' + encodeURIComponent(m[1]), 302)); return; }
        e.respondWith(fetch(req).then(function (res) {
            if (res && res.ok && (rel === '' || rel === 'index.html')) { var c = res.clone(); caches.open(CACHE).then(function (cc) { cc.put('./index.html', c); }); }
            return res;
        }).catch(function () {
            return caches.open(CACHE).then(function (cc) { return cc.match(req, { ignoreSearch: true }).then(function (r) { return r || cc.match('./index.html'); }); });
        }));
        return;
    }
    e.respondWith(networkFirst(req));
});

self.addEventListener('message', function (e) {
    if (e.data === 'skipWaiting' || (e.data && e.data.type === 'SKIP_WAITING')) self.skipWaiting();
});
