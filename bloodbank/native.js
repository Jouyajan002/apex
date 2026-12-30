/* اپیکس خون‌یار — پلِ نسخهٔ اندروید (فقط داخلِ اپلیکیشنِ نصبی فعال است) */
(function () {
  'use strict';
  var Cap = window.Capacitor;
  if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform()) return;
  var P = Cap.Plugins || {}, LN = P.LocalNotifications, BR = P.BackgroundRunner, APPP = P.App;
  function seenAt() { return parseInt(localStorage.getItem('ky_seen') || '0', 10) || Date.now(); }
  function cfgToRunner() {
    if (!BR || !BR.dispatchEvent) return;
    var C = window.KY_CFG || {}, uid = '';
    try { var s = JSON.parse(localStorage.getItem('ky_session') || 'null'); uid = (s && s.user && s.user.id) || ''; } catch (e) {}
    BR.dispatchEvent({ label: 'af.apex.khunyar.check', event: 'config', details: { url: C.url, key: C.key, seen: seenAt(), uid: uid } }).catch(function () {});
  }
  window.KY_NATIVE = {
    state: function () {
      if (!LN) return Promise.resolve({ can: false, on: false, text: 'خبرداری در این نسخه در دسترس نیست' });
      return LN.checkPermissions().then(function (p) { var on = p.display === 'granted' && localStorage.getItem('ky_native_push') === '1'; return { can: true, on: on, text: on ? 'با هر درخواستِ تازه خبر می‌شوید' : 'خاموش' }; }).catch(function () { return { can: false, on: false, text: '—' }; });
    },
    enable: function (ask) {
      if (!LN) return Promise.resolve(false);
      return (ask ? LN.requestPermissions() : LN.checkPermissions()).then(function (p) {
        if (p.display !== 'granted') { if (ask && window.KY) window.KY.toast('اجازه داده نشد'); return false; }
        localStorage.setItem('ky_native_push', '1'); cfgToRunner();
        if (LN.createChannel) LN.createChannel({ id: 'requests', name: 'درخواست‌های خون', importance: 5, visibility: 1, vibration: true, lights: true, lightColor: '#E11D48' }).catch(function () {});
        if (ask && window.KY) window.KY.toast('خبرداری فعال شد');
        return true;
      });
    },
    seen: function () { cfgToRunner(); }
  };
  if (LN && LN.addListener) LN.addListener('localNotificationActionPerformed', function (a) { var id = a && a.notification && a.notification.extra && a.notification.extra.id; location.hash = id ? '#/r/' + id : '#/requests'; });
  if (APPP && APPP.addListener) {
    APPP.addListener('appStateChange', function (s) { if (s.isActive && window.KY) window.KY.poll(); else cfgToRunner(); });
    APPP.addListener('backButton', function () { if (location.hash && location.hash !== '#/') history.back(); else APPP.exitApp(); });
  }
  document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { if (localStorage.getItem('ky_native_push') !== '0') window.KY_NATIVE.enable(false); }, 1500); });
})();
