/* اپیکس خون‌یار — سرویس‌ورکر: کارِ آفلاینِ پوسته و خبرداری */
var V = 'khunyar-1.0.0';
var SHELL = ['./', 'index.html', 'style.css?v=1.0.0', 'config.js?v=1.0.0', 'data.js?v=1.0.0', 'native.js?v=1.0.0', 'app.js?v=1.0.0', 'manifest.webmanifest',
  'icons/icon-96.png', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/Vazirmatn-Regular.woff2', 'fonts/Vazirmatn-Medium.woff2', 'fonts/Vazirmatn-Bold.woff2'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;            // سرور و نقشه: همیشه تازه
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(function () { return caches.match('index.html'); })); return; }
  e.respondWith(caches.match(e.request).then(function (r) { return r || fetch(e.request).then(function (res) { if (res.ok) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(e.request, cp); }); } return res; }); }));
});
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'اپیکس خون‌یار', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'درخواستِ تازهٔ خون', {
    body: d.body || '', tag: d.tag || 'khunyar', renotify: true, requireInteraction: true, dir: 'rtl', lang: 'fa',
    icon: 'icons/icon-192.png', badge: 'icons/icon-96.png', vibrate: [200, 100, 200, 100, 300], data: { url: d.url || './#/requests' }
  }).then(function () { if (self.navigator && self.navigator.setAppBadge) return self.navigator.setAppBadge(1).catch(function () {}); }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './#/requests';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ('focus' in cs[i]) { cs[i].postMessage({ url: url }); return cs[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});
