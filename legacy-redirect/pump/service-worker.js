/* سرویس‌ورکرِ «خاموش‌کننده»: جایگزینِ سرویس‌ورکرِ نسخهٔ قبلی روی همین نشانی.
   فقط کشِ خودِ همین برنامهٔ قدیمی (پیشوندِ «apexps-») پاک می‌شود، سپس ثبت برداشته و صفحهٔ باز به
   اپیکس هدایت می‌شود. به localStorage و IndexedDB (داده‌های کاربر) دست نمی‌زند. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return String(k).indexOf('apexps-') === 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.registration.unregister(); }).then(function () {
    return self.clients.matchAll({ type: 'window' });
  }).then(function (cs) {
    cs.forEach(function (c) { try { c.navigate(new URL('../apex/?apex_module=pump', self.registration.scope).href); } catch (x) {} });
  }));
});
