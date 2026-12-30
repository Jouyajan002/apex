/* اپیکس خون‌یار — برنامهٔ اصلی (سبک، بدون کتابخانهٔ اضافی) */
(function () {
  'use strict';
  var C = window.KY_CFG, D = window.KY_DATA;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function faNum(n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); }
  function enNum(s) { return String(s || '').replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }); }
  function normPhone(raw) {
    var d = enNum(raw).replace(/\D/g, '');
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.length === 10 && d[0] === '0') d = '93' + d.slice(1); else if (d.length === 9 && d[0] === '7') d = '93' + d;
    return /^[0-9]{11,15}$/.test(d) ? d : '';
  }
  function showPhone(p) { p = String(p || ''); return p.indexOf('93') === 0 ? '0' + p.slice(2) : p; }
  function ago(t) {
    var s = Math.max(0, (Date.now() - new Date(t).getTime()) / 1000);
    if (s < 60) return 'همین حالا'; if (s < 3600) return faNum(Math.floor(s / 60)) + ' دقیقه پیش';
    if (s < 86400) return faNum(Math.floor(s / 3600)) + ' ساعت پیش'; return faNum(Math.floor(s / 86400)) + ' روز پیش';
  }
  function initials(n) { n = String(n || '').trim(); return n ? n[0] : '؟'; }

  // ── آیکن‌ها (SVG سبک) ──
  var I = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
    drop: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5S5 10.2 5 15a7 7 0 0014 0c0-4.8-7-12.5-7-12.5z"/></svg>',
    dropo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2.5S5 10.2 5 15a7 7 0 0014 0c0-4.8-7-12.5-7-12.5z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.8c1.9.7 3 2.4 3.5 5.2"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 3v6a6 6 0 0012 0V3"/><path d="M12 15v2a4 4 0 008 0v-1"/><circle cx="20" cy="14" r="2"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 004 0"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    hosp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M12 8v6M9 11h6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8 3.2 4 7 4c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.8 0 6.1 4 4.6 7.6C19.5 16.4 12 21 12 21z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 12l5 5 9-10"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    gps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>'
  };

  // ── ارتباط با سرور ──
  var S = null; // نشست
  try { S = JSON.parse(localStorage.getItem('ky_session') || 'null'); } catch (e) { S = null; }
  function saveS(s) { S = s; try { if (s) localStorage.setItem('ky_session', JSON.stringify(s)); else localStorage.removeItem('ky_session'); } catch (e) {} }
  var refreshing = null;
  function token() {
    if (!S) return Promise.resolve(null);
    if (S.expires_at && S.expires_at * 1000 - Date.now() > 60000) return Promise.resolve(S.access_token);
    if (refreshing) return refreshing;
    refreshing = fetch(C.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: S.refresh_token }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) { refreshing = null; if (x.ok && x.j.access_token) { saveS(x.j); return x.j.access_token; } if (x.j && /invalid|not found|revoked/i.test(JSON.stringify(x.j))) saveS(null); return null; })
      .catch(function () { refreshing = null; return S ? S.access_token : null; });
    return refreshing;
  }
  function req(path, o) {
    o = o || {};
    return token().then(function (t) {
      var h = { apikey: C.key, Authorization: 'Bearer ' + (t || C.key) };
      if (o.body !== undefined && !(o.body instanceof Blob)) h['Content-Type'] = 'application/json';
      if (o.prefer) h.Prefer = o.prefer;
      if (o.headers) Object.keys(o.headers).forEach(function (k) { h[k] = o.headers[k]; });
      return fetch(C.url + path, { method: o.method || 'GET', headers: h, body: o.body === undefined ? undefined : (o.body instanceof Blob ? o.body : JSON.stringify(o.body)) });
    }).then(function (r) {
      if (o.raw) return r;
      return r.text().then(function (txt) {
        var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = txt; }
        if (!r.ok) { var e = new Error((j && (j.msg || j.message || j.error_description || j.error)) || ('خطا ' + r.status)); e.status = r.status; e.body = j; throw e; }
        return j;
      });
    });
  }
  var api = {
    get: function (t, q) { return req('/rest/v1/' + t + (q ? '?' + q : '')); },
    ins: function (t, row) { return req('/rest/v1/' + t, { method: 'POST', body: row, prefer: 'return=representation' }).then(function (r) { return r && r[0]; }); },
    upd: function (t, q, row) { return req('/rest/v1/' + t + '?' + q, { method: 'PATCH', body: row, prefer: 'return=representation' }); },
    del: function (t, q) { return req('/rest/v1/' + t + '?' + q, { method: 'DELETE' }); },
    add: function (t, row) { return req('/rest/v1/' + t, { method: 'POST', body: row, prefer: 'return=minimal' }); },
    ups: function (t, row) { return req('/rest/v1/' + t, { method: 'POST', body: row, prefer: 'resolution=merge-duplicates,return=minimal' }); },
    rpc: function (n, a) { return req('/rest/v1/rpc/' + n, { method: 'POST', body: a || {} }); },
    fn: function (n, b) { return req('/functions/v1/' + n, { method: 'POST', body: b || {} }); },
    count: function (t, q) {
      return req('/rest/v1/' + t + '?select=id' + (q ? '&' + q : ''), { method: 'HEAD', raw: true, prefer: 'count=exact' }).then(function (r) {
        var cr = r.headers.get('content-range') || ''; var n = parseInt(cr.split('/')[1], 10); return isNaN(n) ? 0 : n;
      });
    },
    upload: function (path, blob) {
      return req('/storage/v1/object/bb-media/' + path, { method: 'POST', body: blob, headers: { 'Content-Type': blob.type || 'image/jpeg', 'x-upsert': 'true', 'Cache-Control': '3600' } })
        .then(function () { return C.url + '/storage/v1/object/public/bb-media/' + path + '?v=' + Date.now(); });
    }
  };
  function login(phone, pw) {
    var p = normPhone(phone); if (!p) return Promise.reject(new Error('شمارهٔ تماس درست نیست'));
    return fetch(C.url + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'p' + p + '@khunyar.apex', password: pw }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(/invalid/i.test(JSON.stringify(j)) ? 'شماره یا رمز نادرست است' : 'ورود ممکن نشد'); saveS(j); return j; }); });
  }
  function uid() { return S && S.user && S.user.id; }

  // ── وضعیت ──
  var ME = null, ADMIN = false, ADS = null, ADS_AT = 0, LAST = parseInt(localStorage.getItem('ky_seen') || '0', 10) || 0, NEWN = 0;
  function loadMe() {
    if (!uid()) { ME = null; ADMIN = false; return Promise.resolve(null); }
    return Promise.all([api.get('bb_profiles', 'id=eq.' + uid() + '&select=*'), api.rpc('bb_is_admin').catch(function () { return false; })])
      .then(function (x) { ME = (x[0] && x[0][0]) || null; ADMIN = !!x[1]; return ME; })
      .catch(function (e) { if (e.status === 401) { saveS(null); ME = null; } return ME; });
  }

  // ── رابط ──
  function toast(m, ms) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, ms || 2600); }
  function sheet(html, onMount) {
    var bg = document.createElement('div'); bg.className = 'sheet-bg';
    bg.innerHTML = '<div class="sheet" role="dialog"><div class="grab"></div>' + html + '</div>';
    bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
    function close() { bg.remove(); }
    document.body.appendChild(bg); if (onMount) onMount(bg.firstChild, close);
    return close;
  }
  function confirmBox(msg, yes) {
    return new Promise(function (res) {
      sheet('<h3>' + esc(msg) + '</h3><div class="row"><button class="btn red grow" data-y>' + esc(yes || 'بلی') + '</button><button class="btn ghost grow" data-n>لغو</button></div>', function (el, close) {
        $('[data-y]', el).onclick = function () { close(); res(true); }; $('[data-n]', el).onclick = function () { close(); res(false); };
      });
    });
  }
  function pic(url, name, cls) { return url ? '<img class="pic ' + (cls || '') + '" src="' + esc(url) + '" alt="" loading="lazy">' : '<span class="pic ' + (cls || '') + '">' + esc(initials(name)) + '</span>'; }
  function waLink(num, text) { var n = normPhone(num) || String(num || '').replace(/\D/g, ''); return 'https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function telLink(num) { var n = normPhone(num); return 'tel:' + (n ? '+' + n : num); }
  function openExt(u) { try { if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser && /^https?:/.test(u)) return window.Capacitor.Plugins.Browser.open({ url: u }); } catch (e) {} window.open(u, '_blank'); }
  function shareText(title, text, url) {
    if (navigator.share) return navigator.share({ title: title, text: text, url: url }).catch(function () {});
    openExt('https://wa.me/?text=' + encodeURIComponent(text + (url ? '\n' + url : '')));
  }
  // نشانیِ عمومیِ نسخهٔ وب (برای اشتراکِ لینک از داخلِ اپلیکیشنِ نصبی) — از تنظیماتِ سرور خوانده می‌شود
  function webBase() { var w = ''; try { w = localStorage.getItem('ky_web') || ''; } catch (e) {} return w || C.web || 'https://apex-af.pages.dev/khunyar/'; }
  function appLink(hash) { var u = location.href.split('#')[0]; if (/^(capacitor|file|https?:\/\/localhost)/.test(u)) u = webBase(); return u + (hash || ''); }
  (function () {
    var u = location.href; if (!/^(capacitor|file|https?:\/\/localhost)/.test(u)) return;
    try { fetch(C.url + '/rest/v1/site_apps?id=eq.bloodbank&select=web_url', { headers: { apikey: C.key, Authorization: 'Bearer ' + C.key } }).then(function (r) { return r.ok ? r.json() : []; }).then(function (a) { var w = a && a[0] && a[0].web_url; if (w && /^https:\/\//.test(w)) localStorage.setItem('ky_web', w.replace(/#.*$/, '')); }).catch(function () {}); } catch (e) {}
  })();

  // ── تصویر (فشرده پیش از ارسال) ──
  function pickImage(max) {
    return new Promise(function (res) {
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = function () {
        var f = inp.files && inp.files[0]; if (!f) return res(null);
        var img = new Image(), url = URL.createObjectURL(f);
        img.onload = function () {
          var m = max || 720, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, m / Math.max(w, h));
          var cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
          cv.toBlob(function (b) { res(b); }, 'image/jpeg', 0.82);
        };
        img.onerror = function () { res(null); }; img.src = url;
      };
      inp.click();
    });
  }

  // ── نقشه (Leaflet فقط وقتی لازم شد بار می‌شود) ──
  var leaf = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leaf) return leaf;
    leaf = new Promise(function (res, rej) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(l);
      var s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
      s.onload = function () { res(window.L); }; s.onerror = function () { leaf = null; rej(new Error('نقشه بار نشد؛ اتصال انترنت را ببینید')); };
      document.head.appendChild(s);
    });
    return leaf;
  }
  function mkMap(el, center, zoom) {
    return loadLeaflet().then(function (L) {
      var m = L.map(el, { zoomControl: true, attributionControl: true }).setView(center, zoom || 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
      setTimeout(function () { m.invalidateSize(); }, 200);
      return m;
    });
  }
  function dropIcon(L, txt, gray) {
    return L.divIcon({ className: '', iconSize: [38, 46], iconAnchor: [19, 44], html: '<div style="width:38px;height:46px;position:relative"><svg viewBox="0 0 24 28" width="38" height="46"><path d="M12 1S3 11 3 17a9 9 0 0018 0C21 11 12 1 12 1z" fill="' + (gray ? '#64748b' : '#e11d48') + '" stroke="#fff" stroke-width="1.5"/></svg><b style="position:absolute;top:19px;left:0;right:0;text-align:center;color:#fff;font:800 10px Vazirmatn,Tahoma;direction:ltr">' + esc(txt) + '</b></div>' });
  }
  function pickLocation(start) {
    return new Promise(function (res) {
      var pos = start && start.lat ? [start.lat, start.lng] : (D.CENTER[(ME && ME.province) || 'تخار'] || D.CENTER['تخار']);
      var chosen = start && start.lat ? { lat: start.lat, lng: start.lng } : null, mk = null, map = null;
      var close = sheet('<h3>انتخاب موقعیت روی نقشه</h3><p class="small muted" style="margin-top:-6px">روی نقشه بزنید یا «موقعیت من» را انتخاب کنید.</p><div class="map" id="pkmap"></div><div class="row" style="margin-top:10px"><button class="btn ghost grow" data-me>' + I.gps + ' موقعیت من</button><button class="btn red grow" data-ok>' + I.check + ' تأیید</button></div>', function (el) {
        mkMap($('#pkmap', el), pos, chosen ? 15 : 12).then(function (m) {
          map = m;
          function put(ll) { chosen = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) }; if (mk) mk.setLatLng(ll); else mk = window.L.marker(ll, { icon: dropIcon(window.L, '') }).addTo(m); }
          if (chosen) put(chosen);
          m.on('click', function (e) { put(e.latlng); });
          $('[data-me]', el).onclick = function () { gps().then(function (p) { put(p); m.setView([p.lat, p.lng], 16); }).catch(function (e) { toast(e.message); }); };
        }).catch(function (e) { $('#pkmap', el).innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
        $('[data-ok]', el).onclick = function () { close(); res(chosen); };
      });
    });
  }
  function gps() {
    return new Promise(function (res, rej) {
      if (!navigator.geolocation) return rej(new Error('این دستگاه موقعیت را نمی‌دهد'));
      navigator.geolocation.getCurrentPosition(function (p) { res({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }); },
        function () { rej(new Error('اجازهٔ موقعیت داده نشد یا GPS خاموش است')); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    });
  }

  // ── تبلیغات ──
  function loadAds() {
    if (ADS && Date.now() - ADS_AT < 600000) return Promise.resolve(ADS);
    return api.get('bb_ads', 'select=*&order=sort.asc,id.desc').then(function (r) { ADS = r || []; ADS_AT = Date.now(); return ADS; }).catch(function () { return ADS || []; });
  }
  var seenAds = {};
  function adHtml(a) {
    return '<div class="ad" data-ad="' + a.id + '">' + (a.image_url ? '<img src="' + esc(a.image_url) + '" alt="" loading="lazy">' : '') + '<span class="tag">آگهی</span>' +
      ((a.title || a.subtitle) ? '<div class="t"><b>' + esc(a.title || '') + '</b>' + (a.subtitle ? '<small>' + esc(a.subtitle) + '</small>' : '') + '</div>' : '') + '</div>';
  }
  function bindAds(root) {
    $$('[data-ad]', root).forEach(function (el) {
      var id = +el.getAttribute('data-ad'); var a = (ADS || []).filter(function (x) { return x.id === id; })[0]; if (!a) return;
      if (!seenAds[id]) { seenAds[id] = 1; api.rpc('bb_count', { kind: 'ad_view', item: id }).catch(function () {}); }
      el.onclick = function () {
        api.rpc('bb_count', { kind: 'ad_click', item: id }).catch(function () {});
        var v = a.link_value || '';
        if (a.link_type === 'url' && /^https?:\/\//.test(v)) openExt(v);
        else if (a.link_type === 'whatsapp') openExt(waLink(v, 'سلام، از طریق اپیکس خون‌یار آگهی شما را دیدم.'));
        else if (a.link_type === 'phone') location.href = telLink(v);
        else if (a.link_type === 'doctor' && v) go('#/d/' + v);
      };
    });
  }
  function adsSlot(place, carousel) {
    var list = (ADS || []).filter(function (a) { return a.placement === place; });
    if (!list.length) return '';
    if (!carousel || list.length === 1) return adHtml(list[Math.floor(Math.random() * list.length)]);
    return '<div class="carousel" data-car>' + list.map(function (a, i) { return '<div style="' + (i ? 'display:none' : '') + '">' + adHtml(a) + '</div>'; }).join('') +
      '<div class="dots">' + list.map(function (a, i) { return '<i class="' + (i ? '' : 'on') + '"></i>'; }).join('') + '</div></div>';
  }
  var carTimer = null;
  function runCarousel(root) {
    clearInterval(carTimer);
    var c = $('[data-car]', root); if (!c) return;
    var items = $$(':scope > div:not(.dots)', c), dots = $$('.dots i', c), k = 0;
    carTimer = setInterval(function () {
      if (!c.isConnected) return clearInterval(carTimer);
      items[k].style.display = 'none'; dots[k].classList.remove('on'); k = (k + 1) % items.length; items[k].style.display = ''; dots[k].classList.add('on');
      var id = +$('[data-ad]', items[k]).getAttribute('data-ad'); if (!seenAds[id]) { seenAds[id] = 1; api.rpc('bb_count', { kind: 'ad_view', item: id }).catch(function () {}); }
    }, 5000);
  }

  // ── قالب و مسیر ──
  var APP = $('#app');
  function shell(title, opts) {
    opts = opts || {};
    var av = ME ? (ME.photo_url ? '<img class="av" src="' + esc(ME.photo_url) + '" alt="" data-go="#/me">' : '<span class="av" data-go="#/me">' + esc(initials(ME.full_name)) + '</span>') : '<button class="ib" data-go="#/login" aria-label="ورود">' + I.users + '</button>';
    APP.innerHTML = '<header class="top">' + (opts.back ? '<button class="ib back" data-back aria-label="بازگشت">' + I.back + '</button>' : '') +
      '<div class="brand">' + (opts.back ? '' : '<img src="icons/icon-96.png" alt="">') + '<div><b>' + esc(title || 'اپیکس خون‌یار') + '</b><small>' + esc(opts.sub || 'APEX Blood Bank · رایگان برای همه') + '</small></div></div>' +
      '<button class="ib" data-go="#/requests" aria-label="درخواست‌ها">' + I.bell + (NEWN ? '<span class="dot blink">' + faNum(NEWN) + '</span>' : '') + '</button>' + av + '</header>' +
      '<main id="view"></main>' +
      '<nav class="nav"><div class="nav-in">' +
      navA('#/', I.home, 'خانه') + navA('#/requests', I.dropo, 'درخواست‌ها', NEWN) +
      '<a href="#/new" aria-label="درخواست خون"><span class="fab pulse">' + I.plus + '</span></a>' +
      navA('#/donors', I.users, 'اهداکنندگان') + navA('#/doctors', I.doc, 'داکتران') + '</div></nav>';
    $$('[data-go]', APP).forEach(function (b) { b.onclick = function () { go(b.getAttribute('data-go')); }; });
    var bk = $('[data-back]', APP); if (bk) bk.onclick = function () { if (history.length > 1) history.back(); else go('#/'); };
    return $('#view');
  }
  function navA(h, ic, t, n) { var cur = (location.hash || '#/').split('?')[0]; var on = cur === h || (h !== '#/' && cur.indexOf(h) === 0); return '<a href="' + h + '" class="' + (on ? 'on' : '') + '">' + ic + (n ? '<span class="dot blink">' + faNum(n) + '</span>' : '') + '<span>' + t + '</span></a>'; }
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function needLogin(next) { if (uid()) return false; sessionStorage.setItem('ky_next', next || location.hash); go('#/login'); return true; }

  var ROUTES = [
    [/^#?\/?$/, vHome], [/^#\/requests/, vRequests], [/^#\/r\/(\d+)/, vRequest], [/^#\/new/, vNew], [/^#\/edit\/(\d+)/, vNew],
    [/^#\/donors/, vDonors], [/^#\/doctors/, vDoctors], [/^#\/d\/(\d+)/, vDoctor], [/^#\/map/, vMap], [/^#\/me/, vMe], [/^#\/profile/, vProfileEdit],
    [/^#\/login/, vLogin], [/^#\/signup/, vSignup], [/^#\/about/, vAbout], [/^#\/admin/, vAdmin], [/^#\/ios/, vIOS]
  ];
  function route() {
    var h = location.hash || '#/';
    window.scrollTo(0, 0);
    for (var i = 0; i < ROUTES.length; i++) { var m = h.match(ROUTES[i][0]); if (m) { try { ROUTES[i][1](m[1]); } catch (e) { console.error(e); } return; } }
    vHome();
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); } });

  // ── صفحه‌ها ──
  function vHome() {
    var v = shell();
    var newBar = NEWN ? '<div class="alertbar" data-go2="#/requests"><span class="b blink"></span><span class="grow">' + faNum(NEWN) + ' درخواستِ تازهٔ خون ثبت شده — همین حالا ببینید</span>' + I.back.replace('M9 6l6 6-6 6', 'M15 6l-6 6 6 6') + '</div>' : '';
    v.innerHTML = newBar +
      '<section class="hero"><h1>' + (ME ? 'سلام ' + esc(ME.full_name.split(' ')[0]) + '، ' : '') + 'یک بوتل خون، یک زندگی</h1>' +
      '<p>اهداکنندگان و نیازمندانِ خون را بدون واسطه و رایگان با هم وصل می‌کنیم.</p>' +
      '<div class="row"><a class="btn white" href="#/new">' + I.drop + ' درخواست خون</a><a class="btn glass" href="#/donors">' + I.heart + ' اهداکنندگان</a></div></section>' +
      '<div data-adtop></div>' +
      '<div class="stats" data-stats><div class="stat"><b>…</b><span>اهداکننده</span></div><div class="stat"><b>…</b><span>آمادهٔ اهدا</span></div><div class="stat"><b>…</b><span>درخواستِ باز</span></div></div>' +
      '<div class="qa"><a href="#/requests"><i style="background:#ffe4ea;color:#e11d48">' + I.drop + '</i>درخواست‌ها</a><a href="#/map"><i style="background:#dbeafe;color:#1d4ed8">' + I.map + '</i>نقشه</a>' +
      '<a href="#/doctors"><i style="background:#dcfce7;color:#15803d">' + I.doc + '</i>داکتران</a><a href="#/about"><i style="background:#fef3c7;color:#b45309">' + I.shield + '</i>راهنما</a></div>' +
      '<div class="h"><h3>درخواست‌های تازه</h3><a href="#/requests">همه</a></div><div data-latest><div class="skel"></div><div class="skel"></div></div>' +
      '<div data-admid></div>' +
      '<div class="card"><div class="h" style="margin-top:0"><h3>اهداکنندگان بر اساس گروه خون</h3></div><div class="typebar" data-types></div></div>' +
      (ME ? '' : '<div class="card center"><b>هنوز حساب ندارید؟</b><p class="muted small" style="margin:4px 0 10px">با یک شماره و رمز، در کمتر از یک دقیقه عضو شوید.</p><a class="btn red block" href="#/signup">ساختن حساب رایگان</a></div>') +
      (isIOS() && !standalone() ? '<a class="card row" href="#/ios" style="gap:10px"><span class="bt sm" style="background:#0b1f4d">' + I.plus + '</span><span class="grow"><b>نصب روی آیفون</b><br><small class="muted">بدون اپ‌استور، فقط با چند تپ</small></span></a>' : '') +
      '<p class="center small muted" style="margin-top:18px">اپیکس خون‌یار — یک خدمتِ رایگان از <b>APEX</b></p>';
    var ab = $('[data-go2]', v); if (ab) ab.onclick = function () { go('#/requests'); };
    loadAds().then(function () { $('[data-adtop]', v).innerHTML = adsSlot('home_top', true); $('[data-admid]', v).innerHTML = adsSlot('home_mid'); bindAds(v); runCarousel(v); });
    api.rpc('bb_stats').then(function (s) {
      if (!s) return;
      var st = $$('[data-stats] b', v); st[0].textContent = faNum(s.donors || 0); st[1].textContent = faNum(s.available || 0); st[2].textContent = faNum(s.open || 0);
      var bt = s.by_type || {}, mx = Math.max.apply(null, D.TYPES.map(function (t) { return bt[t] || 0; }).concat([1]));
      $('[data-types]', v).innerHTML = D.TYPES.map(function (t) { return '<div><small>' + faNum(bt[t] || 0) + '</small><i style="height:0%" data-h="' + Math.round(((bt[t] || 0) / mx) * 100) + '"></i><b>' + t + '</b></div>'; }).join('');
      requestAnimationFrame(function () { $$('[data-types] i', v).forEach(function (i) { i.style.height = Math.max(4, +i.getAttribute('data-h')) + '%'; }); });
    }).catch(function () {});
    api.get('bb_requests', 'select=*&status=eq.open&expires_at=gt.' + new Date().toISOString() + '&order=created_at.desc&limit=5').then(function (r) {
      var el = $('[data-latest]', v); if (!el) return;
      el.innerHTML = r && r.length ? r.map(reqCard).join('') : emptyBox('فعلاً درخواستِ بازی نیست. خدا را شکر!');
      bindReq(el); markSeen();
    }).catch(function () { $('[data-latest]', v).innerHTML = emptyBox('اتصال انترنت را بررسی کنید'); });
  }
  function emptyBox(t) { return '<div class="empty">' + I.dropo + '<div>' + esc(t) + '</div></div>'; }
  function urgPill(u) { return u === 'urgent' ? '<span class="pill u">فوری</span>' : u === 'today' ? '<span class="pill t">امروز</span>' : '<span class="pill n">عادی</span>'; }
  function stPill(s) { return s === 'fulfilled' ? '<span class="pill g">تأمین شد</span>' : s === 'closed' ? '<span class="pill x">بسته</span>' : ''; }
  function reqCard(r) {
    var isNew = new Date(r.created_at).getTime() > LAST && r.user_id !== uid() && r.status === 'open';
    return '<div class="card req' + (isNew ? ' new' : '') + '" data-r="' + r.id + '"><span class="bt' + (r.status !== 'open' ? ' gray' : '') + '">' + esc(r.blood_type) + '</span><div class="grow">' +
      '<div class="row" style="gap:6px"><h4 class="grow">' + (r.patient_name ? 'برای ' + esc(r.patient_name) : 'نیاز به خون ' + esc(r.blood_type)) + '</h4>' + (r.status === 'open' ? urgPill(r.urgency) : stPill(r.status)) + '</div>' +
      '<div class="meta"><span>' + I.drop + faNum(r.units) + ' بوتل</span>' + (r.hospital ? '<span>' + I.hosp + esc(r.hospital) + '</span>' : '') +
      '<span>' + I.pin + esc([r.district, r.province].filter(Boolean).join('، ')) + '</span><span>' + I.clock + ago(r.created_at) + '</span></div>' +
      (r.status === 'open' ? '<div class="acts"><a class="btn sm wa" href="' + esc(waLink(r.whatsapp || r.phone, 'سلام، درخواستِ خون ' + r.blood_type + ' شما را در اپیکس خون‌یار دیدم. می‌توانم کمک کنم.')) + '" target="_blank" rel="noopener" data-stop>' + I.wa + ' واتساپ</a><a class="btn sm ghost" href="' + esc(telLink(r.phone)) + '" data-stop>' + I.phone + ' تماس</a></div>' : '') +
      '</div></div>';
  }
  function bindReq(root) {
    $$('[data-r]', root).forEach(function (c) { c.onclick = function (e) { if (e.target.closest('[data-stop]')) return; go('#/r/' + c.getAttribute('data-r')); }; });
  }

  var RF = { bt: '', prov: '', st: 'open' };
  function vRequests() {
    var v = shell('درخواست‌های خون', { sub: 'برای کمک، مستقیم تماس بگیرید' });
    v.innerHTML = '<div class="chips" data-bt><button class="chip ' + (RF.bt ? '' : 'on') + '" data-v="">همه گروه‌ها</button>' + D.TYPES.map(function (t) { return '<button class="chip bt ' + (RF.bt === t ? 'on' : '') + '" data-v="' + t + '">' + t + '</button>'; }).join('') + '</div>' +
      '<div class="row" style="margin-bottom:10px"><select class="in grow" data-prov><option value="">همه ولایات</option>' + D.PROVINCES.map(function (p) { return '<option ' + (RF.prov === p ? 'selected' : '') + '>' + p + '</option>'; }).join('') + '</select>' +
      '<div class="seg" style="flex:0 0 auto"><button data-st="open" class="' + (RF.st === 'open' ? 'on' : '') + '">باز</button><button data-st="all" class="' + (RF.st === 'all' ? 'on' : '') + '">همه</button><button data-st="mine" class="' + (RF.st === 'mine' ? 'on' : '') + '">من</button></div></div>' +
      '<div data-adr></div><div data-list><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>';
    $$('[data-bt] .chip', v).forEach(function (b) { b.onclick = function () { RF.bt = b.getAttribute('data-v'); vRequests(); }; });
    $('[data-prov]', v).onchange = function () { RF.prov = this.value; vRequests(); };
    $$('[data-st]', v).forEach(function (b) { b.onclick = function () { if (b.getAttribute('data-st') === 'mine' && needLogin('#/requests')) return; RF.st = b.getAttribute('data-st'); vRequests(); }; });
    var q = 'select=*&order=created_at.desc&limit=60';
    if (RF.bt) q += '&blood_type=eq.' + encodeURIComponent(RF.bt);
    if (RF.prov) q += '&province=eq.' + encodeURIComponent(RF.prov);
    if (RF.st === 'open') q += '&status=eq.open&expires_at=gt.' + new Date().toISOString();
    if (RF.st === 'mine') q += '&user_id=eq.' + uid();
    loadAds().then(function () { var s = $('[data-adr]', v); if (s) { s.innerHTML = adsSlot('requests'); bindAds(s); } });
    api.get('bb_requests', q).then(function (r) {
      var el = $('[data-list]', v); el.innerHTML = r && r.length ? r.map(reqCard).join('') : emptyBox('درخواستی با این فیلتر پیدا نشد'); bindReq(el); markSeen();
    }).catch(function (e) { $('[data-list]', v).innerHTML = emptyBox(e.message); });
  }

  function vRequest(id) {
    var v = shell('جزئیاتِ درخواست', { back: 1 });
    v.innerHTML = '<div class="skel" style="height:220px"></div>';
    api.get('bb_requests', 'id=eq.' + id + '&select=*').then(function (rows) {
      var r = rows && rows[0]; if (!r) { v.innerHTML = emptyBox('این درخواست پیدا نشد'); return; }
      var mine = r.user_id === uid(), donors = D.TYPES.filter(function (t) { return D.CAN_RECEIVE[r.blood_type].indexOf(t) >= 0; });
      var canGive = ME && ME.blood_type && D.CAN_RECEIVE[r.blood_type].indexOf(ME.blood_type) >= 0;
      var text = 'نیاز ' + (D.URGENCY[r.urgency] || '') + ' به خون ' + r.blood_type + ' (' + r.units + ' بوتل)' + (r.hospital ? ' — ' + r.hospital : '') + ' — ' + [r.district, r.province].filter(Boolean).join('، ') + '\nتماس: ' + showPhone(r.phone) + '\nاپیکس خون‌یار';
      v.innerHTML = '<div class="card"><div class="row" style="gap:12px;align-items:flex-start"><span class="bt">' + esc(r.blood_type) + '</span><div class="grow"><div class="row" style="gap:6px;flex-wrap:wrap"><h3 style="margin:0;font-size:1.08rem">' + (r.patient_name ? 'برای ' + esc(r.patient_name) : 'نیاز به خون ' + esc(r.blood_type)) + '</h3>' + (r.status === 'open' ? urgPill(r.urgency) : stPill(r.status)) + '</div>' +
        '<div class="meta"><span>' + I.clock + ago(r.created_at) + '</span><span>' + I.drop + faNum(r.units) + ' بوتل</span></div></div></div>' +
        '<div class="kv" style="margin-top:12px">' + (r.hospital ? '<b>شفاخانه</b><span>' + esc(r.hospital) + '</span>' : '') + '<b>جای</b><span>' + esc([r.address, r.district, r.province].filter(Boolean).join('، ')) + '</span>' +
        '<b>تماس</b><span class="ltr">' + esc(showPhone(r.phone)) + '</span>' + (r.note ? '<b>یادداشت</b><span>' + esc(r.note) + '</span>' : '') + '<b>اهداکنندهٔ سازگار</b><span class="ltr">' + donors.join('  ') + '</span></div>' +
        (r.photo_url ? '<img src="' + esc(r.photo_url) + '" alt="" style="border-radius:14px;margin-top:12px;max-height:280px;object-fit:cover;width:100%">' : '') +
        (r.status === 'open' ? '<div class="acts"><a class="btn wa" target="_blank" rel="noopener" href="' + esc(waLink(r.whatsapp || r.phone, 'سلام، درخواستِ خون ' + r.blood_type + ' شما را در اپیکس خون‌یار دیدم. می‌توانم کمک کنم.')) + '">' + I.wa + ' واتساپ</a><a class="btn navy" href="' + esc(telLink(r.phone)) + '">' + I.phone + ' تماس</a></div>' : '') +
        '<div class="acts"><button class="btn ghost" data-share>' + I.share + ' نشر</button>' + (r.lat ? '<a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + r.lat + ',' + r.lng + '">' + I.map + ' مسیر</a>' : '') + '</div></div>' +
        (r.lat ? '<div class="map" id="rmap"></div>' : '') +
        (r.status === 'open' && !mine ? '<div class="card"><b>' + (canGive ? 'گروه خونِ شما (' + esc(ME.blood_type) + ') با این درخواست سازگار است.' : 'می‌توانید کمک کنید؟') + '</b><p class="small muted" style="margin:4px 0 10px">با زدنِ دکمه، شمارهٔ شما برای درخواست‌کننده نشان داده می‌شود تا با شما تماس بگیرد.</p><button class="btn red block" data-offer>' + I.heart + ' من خون اهدا می‌کنم</button></div>' : '') +
        (mine ? '<div class="card"><div class="h" style="margin-top:0"><h3>کسانی که آمادهٔ اهدا هستند</h3></div><div data-offers><div class="skel"></div></div>' +
          '<div class="row wrap" style="margin-top:10px">' + (r.status === 'open' ? '<button class="btn green grow" data-st="fulfilled">' + I.check + ' تأمین شد</button><button class="btn ghost grow" data-st="closed">بستن</button><a class="btn line grow" href="#/edit/' + r.id + '">ویرایش</a>' : '<button class="btn ghost grow" data-st="open">باز کردنِ دوباره</button>') + '</div></div>' : '') +
        (!mine && uid() ? '<p class="center"><button class="btn sm ghost" data-report>گزارشِ تخلف</button></p>' : '') +
        (ADMIN ? '<div class="card"><b>مدیریت</b><div class="row" style="margin-top:8px"><button class="btn sm ghost grow" data-st="closed">بستن</button><button class="btn sm red grow" data-del>حذف</button></div></div>' : '');
      $('[data-share]', v).onclick = function () { shareText('درخواست خون', text, appLink('#/r/' + r.id)); };
      if (r.lat) mkMap($('#rmap', v), [r.lat, r.lng], 15).then(function (m) { window.L.marker([r.lat, r.lng], { icon: dropIcon(window.L, r.blood_type) }).addTo(m); }).catch(function (e) { $('#rmap', v).innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
      var of = $('[data-offer]', v);
      if (of) of.onclick = function () {
        if (needLogin('#/r/' + r.id)) return;
        if (!ME) { toast('اول پروفایل خود را تکمیل کنید'); go('#/profile'); return; }
        of.disabled = true;
        api.ins('bb_offers', { request_id: r.id, donor_id: uid(), message: null }).then(function () { toast('ثبت شد؛ درخواست‌کننده شمارهٔ شما را می‌بیند. حالا هم می‌توانید مستقیم تماس بگیرید.', 4000); of.innerHTML = I.check + ' اعلام شد'; })
          .catch(function (e) { of.disabled = false; toast(/duplicate|unique/i.test(e.message) ? 'قبلاً اعلام کرده‌اید' : e.message); });
      };
      if (mine) api.rpc('bb_request_offers', { p_request: r.id }).then(function (list) {
        $('[data-offers]', v).innerHTML = list && list.length ? list.map(function (o) {
          return '<div class="person" style="padding:8px 0;border-bottom:1px dashed var(--line)">' + pic(o.photo_url, o.full_name) + '<div class="grow"><h4>' + esc(o.full_name) + ' <span class="pill n ltr">' + esc(o.blood_type || '') + '</span></h4><small class="muted">' + ago(o.created_at) + '</small></div>' +
            '<a class="icon-btn wa" target="_blank" rel="noopener" href="' + esc(waLink(o.whatsapp, 'سلام، تشکر که برای اهدای خون اعلام آمادگی کردید.')) + '">' + I.wa + '</a><a class="icon-btn call" href="' + esc(telLink(o.phone)) + '">' + I.phone + '</a></div>';
        }).join('') : '<p class="muted small">هنوز کسی اعلام نکرده. درخواست را در واتساپ نشر کنید.</p>';
      }).catch(function () {});
      $$('[data-st]', v).forEach(function (b) { b.onclick = function () { api.upd('bb_requests', 'id=eq.' + r.id, { status: b.getAttribute('data-st') }).then(function () { toast('ذخیره شد'); vRequest(id); }).catch(function (e) { toast(e.message); }); }; });
      var dl = $('[data-del]', v); if (dl) dl.onclick = function () { confirmBox('این درخواست حذف شود؟', 'حذف').then(function (y) { if (y) api.del('bb_requests', 'id=eq.' + r.id).then(function () { toast('حذف شد'); go('#/requests'); }); }); };
      var rp = $('[data-report]', v); if (rp) rp.onclick = function () { report('request', r.id); };
    }).catch(function (e) { v.innerHTML = emptyBox(e.message); });
  }
  function report(type, id) {
    sheet('<h3>گزارشِ تخلف</h3><textarea class="in" data-t placeholder="مثلاً: فروش خون، معلومات نادرست…"></textarea><button class="btn red block" style="margin-top:10px" data-s>ارسال</button>', function (el, close) {
      $('[data-s]', el).onclick = function () { api.add('bb_reports', { reporter: uid(), target_type: type, target_id: String(id), reason: $('[data-t]', el).value.slice(0, 300) }).then(function () { close(); toast('تشکر؛ گزارش به تیم رسید'); }).catch(function (e) { toast(e.message); }); };
    });
  }

  function vNew(editId) {
    if (needLogin(location.hash)) return;
    if (!ME) { toast('اول پروفایل خود را بسازید'); sessionStorage.setItem('ky_next', '#/new'); go('#/profile'); return; }
    var v = shell(editId ? 'ویرایشِ درخواست' : 'درخواستِ خون', { back: 1, sub: 'بعد از ثبت، به همه خبر داده می‌شود' });
    var F = { blood_type: '', units: 1, urgency: 'urgent', province: ME.province || 'تخار', district: ME.district || '', phone: ME.phone, whatsapp: ME.whatsapp || ME.phone, patient_name: '', hospital: '', address: '', note: '', lat: null, lng: null, photo_url: null };
    function render() {
      v.innerHTML = '<div class="card"><div class="f"><label>گروه خونِ مورد نیاز</label><div class="types" data-types>' + D.TYPES.map(function (t) { return '<button type="button" class="' + (F.blood_type === t ? 'on' : '') + '" data-t="' + t + '">' + t + '</button>'; }).join('') + '</div></div>' +
        '<div class="row" style="align-items:flex-end;gap:14px"><div class="f grow"><label>چند بوتل؟</label><div class="stepper"><button type="button" data-u="-1">−</button><b>' + faNum(F.units) + '</b><button type="button" data-u="1">+</button></div></div>' +
        '<div class="f grow"><label>فوریت</label><div class="seg"><button type="button" data-g="urgent" class="' + (F.urgency === 'urgent' ? 'on' : '') + '">فوری</button><button type="button" data-g="today" class="' + (F.urgency === 'today' ? 'on' : '') + '">امروز</button><button type="button" data-g="normal" class="' + (F.urgency === 'normal' ? 'on' : '') + '">عادی</button></div></div></div>' +
        '<div class="f"><label>نام مریض (اختیاری)</label><input class="in" data-k="patient_name" value="' + esc(F.patient_name) + '" maxlength="80"></div>' +
        '<div class="f"><label>شفاخانه</label><input class="in" data-k="hospital" value="' + esc(F.hospital) + '" placeholder="مثلاً: شفاخانهٔ ولایتی تخار" maxlength="120"></div>' +
        '<div class="row"><div class="f grow"><label>ولایت</label><select class="in" data-k="province">' + D.PROVINCES.map(function (p) { return '<option ' + (F.province === p ? 'selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>' +
        '<div class="f grow"><label>ولسوالی / شهر</label><input class="in" data-k="district" list="dl-dist" value="' + esc(F.district) + '"><datalist id="dl-dist">' + (D.DISTRICTS[F.province] || []).map(function (d) { return '<option value="' + d + '">'; }).join('') + '</datalist></div></div>' +
        '<div class="f"><label>آدرس دقیق (اختیاری)</label><input class="in" data-k="address" value="' + esc(F.address) + '" maxlength="200"></div>' +
        '<div class="f"><label>موقعیت روی نقشه (اختیاری)</label><div class="row"><button type="button" class="btn ghost grow" data-loc>' + I.pin + (F.lat ? ' موقعیت انتخاب شد ✓' : ' انتخاب روی نقشه') + '</button><button type="button" class="btn ghost" data-gps>' + I.gps + '</button></div></div>' +
        '<div class="row"><div class="f grow"><label>شمارهٔ تماس</label><input class="in ltr" style="text-align:left;width:100%" inputmode="tel" data-k="phone" value="' + esc(showPhone(F.phone)) + '"></div>' +
        '<div class="f grow"><label>واتساپ</label><input class="in ltr" style="text-align:left;width:100%" inputmode="tel" data-k="whatsapp" value="' + esc(showPhone(F.whatsapp)) + '"></div></div>' +
        '<div class="f"><label>یادداشت (اختیاری)</label><textarea class="in" data-k="note" maxlength="500" placeholder="مثلاً: عملیات جراحی ساعت ۴ عصر">' + esc(F.note) + '</textarea></div>' +
        '<div class="f"><label>عکس (اختیاری)</label><div class="upl" data-ph>' + (F.photo_url ? '<img src="' + esc(F.photo_url) + '" alt="">' : I.cam) + '<div>افزودنِ عکس</div></div></div>' +
        '<div data-err></div><button class="btn red block" data-send>' + I.drop + (editId ? ' ذخیره' : ' ثبت و خبر کردنِ همه') + '</button>' +
        '<p class="small muted center" style="margin:10px 0 0">خرید و فروشِ خون ممنوع است. اپیکس خون‌یار رایگان است.</p></div>';
      $$('[data-t]', v).forEach(function (b) { b.onclick = function () { sync(); F.blood_type = b.getAttribute('data-t'); render(); }; });
      $$('[data-u]', v).forEach(function (b) { b.onclick = function () { sync(); F.units = Math.max(1, Math.min(20, F.units + +b.getAttribute('data-u'))); render(); }; });
      $$('[data-g]', v).forEach(function (b) { b.onclick = function () { sync(); F.urgency = b.getAttribute('data-g'); render(); }; });
      $('[data-k="province"]', v).onchange = function () { sync(); render(); };
      $('[data-loc]', v).onclick = function () { sync(); pickLocation(F).then(function (p) { if (p) { F.lat = p.lat; F.lng = p.lng; } render(); }); };
      $('[data-gps]', v).onclick = function () { sync(); gps().then(function (p) { F.lat = p.lat; F.lng = p.lng; toast('موقعیتِ فعلی ثبت شد'); render(); }).catch(function (e) { toast(e.message); }); };
      $('[data-ph]', v).onclick = function () { sync(); pickImage(900).then(function (b) { if (!b) return; toast('در حال بارگذاری…'); api.upload(uid() + '/req-' + Date.now() + '.jpg', b).then(function (u) { F.photo_url = u; render(); }).catch(function (e) { toast(e.message); }); }); };
      $('[data-send]', v).onclick = send;
    }
    function sync() { $$('[data-k]', v).forEach(function (i) { F[i.getAttribute('data-k')] = i.value.trim(); }); }
    function send() {
      sync();
      var err = $('[data-err]', v), ph = normPhone(F.phone), wa = F.whatsapp ? normPhone(F.whatsapp) : '';
      if (!F.blood_type) { err.innerHTML = '<div class="err">گروه خون را انتخاب کنید</div>'; return; }
      if (!ph) { err.innerHTML = '<div class="err">شمارهٔ تماس درست نیست</div>'; return; }
      var row = { blood_type: F.blood_type, units: F.units, urgency: F.urgency, patient_name: F.patient_name || null, hospital: F.hospital || null, province: F.province, district: F.district || null, address: F.address || null, lat: F.lat, lng: F.lng, phone: ph, whatsapp: wa || null, note: F.note || null, photo_url: F.photo_url };
      var b = $('[data-send]', v); b.disabled = true;
      var p = editId ? api.upd('bb_requests', 'id=eq.' + editId, row).then(function (r) { return r && r[0]; }) : api.ins('bb_requests', Object.assign({ user_id: uid() }, row));
      p.then(function (r) {
        if (!editId && r) api.fn('bb-notify', { request_id: r.id }).catch(function () {});
        toast(editId ? 'ذخیره شد' : 'درخواست ثبت شد؛ به همه خبر داده شد', 3500); go('#/r/' + (r ? r.id : editId));
      }).catch(function (e) { b.disabled = false; err.innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
    }
    if (editId) api.get('bb_requests', 'id=eq.' + editId + '&select=*').then(function (rr) { var r = rr && rr[0]; if (!r || (r.user_id !== uid() && !ADMIN)) { go('#/requests'); return; } Object.keys(F).forEach(function (k) { if (r[k] != null) F[k] = r[k]; }); render(); });
    else render();
  }

  var DF = { bt: '', prov: '', ready: true, compat: false };
  function vDonors() {
    var v = shell('اهداکنندگان', { sub: 'مستقیم و بدون واسطه تماس بگیرید' });
    if (!uid()) {
      v.innerHTML = '<div class="card center"><div class="empty" style="padding:14px">' + I.users + '</div><b>برای دیدنِ اهداکنندگان وارد شوید</b><p class="muted small">حفظِ حریمِ شخصیِ اهداکنندگان برای ما مهم است؛ فهرست فقط برای اعضا نشان داده می‌شود.</p><div class="row"><a class="btn red grow" href="#/signup">ساختن حساب</a><a class="btn ghost grow" href="#/login">ورود</a></div></div>';
      return;
    }
    v.innerHTML = '<div class="chips" data-bt><button class="chip ' + (DF.bt ? '' : 'on') + '" data-v="">همه</button>' + D.TYPES.map(function (t) { return '<button class="chip bt ' + (DF.bt === t ? 'on' : '') + '" data-v="' + t + '">' + t + '</button>'; }).join('') + '</div>' +
      '<div class="card" style="padding:10px 14px"><div class="row"><select class="in grow" data-prov><option value="">همه ولایات</option>' + D.PROVINCES.map(function (p) { return '<option ' + (DF.prov === p ? 'selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>' +
      '<div class="switch"><span>فقط آمادهٔ اهدا (بیش از ۳ ماه از اهدای قبلی)</span><button class="tg ' + (DF.ready ? 'on' : '') + '" data-ready></button></div>' +
      (DF.bt ? '<div class="switch"><span>نشان دادنِ همه گروه‌های سازگار برای گیرندهٔ <b class="ltr">' + DF.bt + '</b></span><button class="tg ' + (DF.compat ? 'on' : '') + '" data-compat></button></div>' : '') + '</div>' +
      '<div data-list><div class="skel"></div><div class="skel"></div></div>';
    $$('[data-bt] .chip', v).forEach(function (b) { b.onclick = function () { DF.bt = b.getAttribute('data-v'); vDonors(); }; });
    $('[data-prov]', v).onchange = function () { DF.prov = this.value; vDonors(); };
    $('[data-ready]', v).onclick = function () { DF.ready = !DF.ready; vDonors(); };
    var cp = $('[data-compat]', v); if (cp) cp.onclick = function () { DF.compat = !DF.compat; vDonors(); };
    var types = DF.bt ? (DF.compat ? D.CAN_RECEIVE[DF.bt] : [DF.bt]) : [null];
    Promise.all(types.map(function (t) { return api.rpc('bb_donors', { p_blood: t, p_province: DF.prov || null, p_q: null, p_only_ready: DF.ready, p_limit: 60, p_offset: 0 }); })).then(function (all) {
      var list = [].concat.apply([], all);
      $('[data-list]', v).innerHTML = list.length ? list.map(function (d) {
        return '<div class="card person">' + pic(d.photo_url, d.full_name) + '<div class="grow"><h4>' + esc(d.full_name) + '</h4><div class="meta"><span>' + I.pin + esc([d.district, d.province].filter(Boolean).join('، ') || '—') + '</span>' + (d.donations_count ? '<span>' + I.heart + faNum(d.donations_count) + ' بار</span>' : '') + '</div>' +
          (d.ready ? '<span class="ready">● آمادهٔ اهدا</span>' : '<span class="small muted">فعلاً آماده نیست</span>') + '</div><span class="bt sm">' + esc(d.blood_type || '?') + '</span>' +
          (d.phone ? '<div class="row" style="flex-direction:column;gap:6px"><a class="icon-btn wa" target="_blank" rel="noopener" href="' + esc(waLink(d.whatsapp || d.phone, 'سلام، شما را در اپیکس خون‌یار به‌عنوان اهداکنندهٔ خون ' + (d.blood_type || '') + ' دیدم.')) + '">' + I.wa + '</a><a class="icon-btn call" href="' + esc(telLink(d.phone)) + '">' + I.phone + '</a></div>' : '') + '</div>';
      }).join('') : emptyBox('اهداکننده‌ای با این فیلتر پیدا نشد. یک درخواست ثبت کنید تا به همه خبر برسد.');
    }).catch(function (e) { $('[data-list]', v).innerHTML = emptyBox(e.message); });
  }

  var DQ = { q: '', sp: '' };
  function vDoctors() {
    var v = shell('داکتران مطرح تخار', { sub: 'پروفایل، اوقات کاری و تماس' });
    v.innerHTML = '<div data-add></div><div class="row" style="margin-bottom:10px"><div class="in row grow" style="gap:8px;padding:0 12px">' + I.search.replace('<svg', '<svg width="18" height="18" style="color:#94a3b8"') + '<input data-q placeholder="جستجوی نام یا تخصص" value="' + esc(DQ.q) + '" style="border:0;outline:0;flex:1;min-width:0;height:46px;background:transparent"></div></div><div class="chips" data-sp></div><div data-list><div class="skel"></div><div class="skel"></div></div>';
    loadAds().then(function () { var s = $('[data-add]', v); if (s) { s.innerHTML = adsSlot('doctors', true); bindAds(s); runCarousel(s); } });
    api.get('bb_doctors', 'select=id,name,title,specialty,photo_url,hospital,city,province,featured,sort&order=featured.desc,sort.asc,id.desc').then(function (list) {
      list = list || [];
      var sps = []; list.forEach(function (d) { if (d.specialty && sps.indexOf(d.specialty) < 0) sps.push(d.specialty); });
      $('[data-sp]', v).innerHTML = '<button class="chip ' + (DQ.sp ? '' : 'on') + '" data-v="">همه تخصص‌ها</button>' + sps.map(function (s) { return '<button class="chip ' + (DQ.sp === s ? 'on' : '') + '" data-v="' + esc(s) + '">' + esc(s) + '</button>'; }).join('');
      function draw() {
        var q = DQ.q.trim(), f = list.filter(function (d) { return (!DQ.sp || d.specialty === DQ.sp) && (!q || (d.name + ' ' + (d.specialty || '') + ' ' + (d.hospital || '')).indexOf(q) >= 0); });
        $('[data-list]', v).innerHTML = f.length ? f.map(function (d) {
          return '<div class="card doc" data-d="' + d.id + '">' + (d.featured ? '<span class="star">★ برگزیده</span>' : '') + pic(d.photo_url, d.name) + '<div class="grow"><h4 style="margin:0;font-weight:800">' + esc((d.title ? d.title + ' ' : '') + d.name) + '</h4><div class="small" style="color:var(--red2);font-weight:800">' + esc(d.specialty || '') + '</div><div class="meta"><span>' + I.hosp + esc(d.hospital || '—') + '</span><span>' + I.pin + esc(d.city || d.province || '') + '</span></div></div></div>';
        }).join('') : emptyBox(list.length ? 'داکتری با این جستجو پیدا نشد' : 'فهرستِ داکتران به‌زودی تکمیل می‌شود');
        $$('[data-d]', v).forEach(function (c) { c.onclick = function () { go('#/d/' + c.getAttribute('data-d')); }; });
      }
      draw();
      $$('[data-sp] .chip', v).forEach(function (b) { b.onclick = function () { DQ.sp = b.getAttribute('data-v'); $$('[data-sp] .chip', v).forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; });
      $('[data-q]', v).oninput = function () { DQ.q = this.value; draw(); };
    }).catch(function (e) { $('[data-list]', v).innerHTML = emptyBox(e.message); });
  }
  function vDoctor(id) {
    var v = shell('پروفایلِ داکتر', { back: 1 });
    v.innerHTML = '<div class="skel" style="height:260px"></div>';
    Promise.all([api.get('bb_doctors', 'id=eq.' + id + '&select=*'), loadAds()]).then(function (x) {
      var d = x[0] && x[0][0]; if (!d) { v.innerHTML = emptyBox('پیدا نشد'); return; }
      api.rpc('bb_count', { kind: 'doctor_view', item: d.id }).catch(function () {});
      var services = Array.isArray(d.services) ? d.services : [], gal = Array.isArray(d.gallery) ? d.gallery : [];
      v.innerHTML = '<div class="cover" style="' + (d.cover_url ? 'background-image:url(\'' + esc(d.cover_url) + '\')' : '') + '"></div>' +
        '<div class="dochead">' + pic(d.photo_url, d.name, 'lg') + '<h2>' + esc((d.title ? d.title + ' ' : '') + d.name) + '</h2><div style="color:var(--red2);font-weight:800">' + esc(d.specialty || '') + '</div><div class="muted small">' + esc(d.hospital || '') + '</div></div>' +
        '<div class="acts" style="margin-top:12px">' + (d.whatsapp ? '<a class="btn wa" target="_blank" rel="noopener" href="' + esc(waLink(d.whatsapp, 'سلام داکتر صاحب، از طریق اپیکس خون‌یار پروفایل شما را دیدم و می‌خواهم وقت بگیرم.')) + '">' + I.wa + ' واتساپ</a>' : '') + (d.phone ? '<a class="btn navy" href="' + esc(telLink(d.phone)) + '">' + I.phone + ' تماس</a>' : '') + '</div>' +
        '<div class="tabs" data-tabs><button class="on" data-t="about">معرفی</button><button data-t="svc">خدمات</button><button data-t="time">اوقات کاری</button><button data-t="addr">آدرس و نقشه</button><button data-t="contact">تماس</button></div><div data-tab></div>' +
        '<div data-ad>' + adsSlot('doctor_profile') + '</div>';
      bindAds(v);
      var T = {
        about: '<div class="card">' + (d.bio ? '<p style="margin:0;white-space:pre-line">' + esc(d.bio) + '</p>' : '<p class="muted">معلوماتِ بیشتر به‌زودی</p>') + (d.education ? '<div class="h"><h3>تحصیلات و تجربه</h3></div><p style="margin:0;white-space:pre-line">' + esc(d.education) + '</p>' : '') + '</div>' +
          (gal.length ? '<div class="adm-grid">' + gal.map(function (g) { return '<img class="thumb" src="' + esc(g) + '" alt="" loading="lazy">'; }).join('') + '</div>' : ''),
        svc: '<div class="card">' + (services.length ? '<ul class="list-dots">' + services.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '<p class="muted">به‌زودی</p>') + (d.fee ? '<div class="h"><h3>فیس معاینه</h3></div><p style="margin:0">' + esc(d.fee) + '</p>' : '') + '</div>',
        time: '<div class="card"><p style="margin:0;white-space:pre-line">' + esc(d.schedule || 'برای اوقات کاری تماس بگیرید') + '</p></div>',
        addr: '<div class="card"><div class="kv"><b>ولایت</b><span>' + esc(d.province || '') + '</span><b>شهر</b><span>' + esc(d.city || '') + '</span><b>آدرس</b><span>' + esc(d.address || '—') + '</span></div>' + (d.lat ? '<a class="btn ghost block" style="margin-top:10px" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + d.lat + ',' + d.lng + '">' + I.map + ' مسیر تا مطب</a>' : '') + '</div>' + (d.lat ? '<div class="map" id="dmap"></div>' : ''),
        contact: '<div class="card"><div class="kv">' + (d.phone ? '<b>تماس</b><a class="ltr" href="' + esc(telLink(d.phone)) + '">' + esc(showPhone(normPhone(d.phone) || d.phone)) + '</a>' : '') + (d.whatsapp ? '<b>واتساپ</b><a class="ltr" target="_blank" rel="noopener" href="' + esc(waLink(d.whatsapp)) + '">' + esc(showPhone(normPhone(d.whatsapp) || d.whatsapp)) + '</a>' : '') + '<b>شفاخانه</b><span>' + esc(d.hospital || '—') + '</span></div></div>'
      };
      function show(k) { $('[data-tab]', v).innerHTML = T[k]; $$('[data-tabs] button', v).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === k); }); if (k === 'addr' && d.lat) mkMap($('#dmap', v), [d.lat, d.lng], 16).then(function (m) { window.L.marker([d.lat, d.lng]).addTo(m); }).catch(function () {}); }
      $$('[data-tabs] button', v).forEach(function (b) { b.onclick = function () { show(b.getAttribute('data-t')); }; });
      show('about');
    }).catch(function (e) { v.innerHTML = emptyBox(e.message); });
  }

  function vMap() {
    var v = shell('نقشهٔ درخواست‌ها', { back: 1, sub: 'درخواست‌های باز روی نقشه' });
    v.innerHTML = '<div class="map tall" id="bigmap"></div><p class="small muted center">فقط درخواست‌هایی که موقعیت دارند نشان داده می‌شوند.</p>';
    var prov = (ME && ME.province) || 'تخار';
    mkMap($('#bigmap', v), D.CENTER[prov] || D.CENTER['تخار'], 9).then(function (m) {
      api.get('bb_requests', 'select=id,blood_type,units,hospital,lat,lng,urgency&status=eq.open&lat=not.is.null&expires_at=gt.' + new Date().toISOString() + '&limit=300').then(function (list) {
        var pts = [];
        (list || []).forEach(function (r) {
          var mk = window.L.marker([r.lat, r.lng], { icon: dropIcon(window.L, r.blood_type) }).addTo(m);
          mk.bindPopup('<div style="font-family:Vazirmatn,Tahoma;direction:rtl;text-align:right"><b>خون ' + esc(r.blood_type) + ' — ' + faNum(r.units) + ' بوتل</b><br>' + esc(r.hospital || '') + '<br><a href="#/r/' + r.id + '">جزئیات و تماس</a></div>');
          pts.push([r.lat, r.lng]);
        });
        if (pts.length > 1) m.fitBounds(pts, { padding: [40, 40], maxZoom: 13 });
        gps().then(function (p) { window.L.circleMarker([p.lat, p.lng], { radius: 8, color: '#2563eb', fillColor: '#3b82f6', fillOpacity: .8 }).addTo(m).bindPopup('موقعیت شما'); }).catch(function () {});
      });
    }).catch(function (e) { $('#bigmap', v).innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }

  function vLogin() {
    APP.innerHTML = '<div class="auth"><img class="logo" src="icons/icon-192.png" alt=""><h1>اپیکس خون‌یار</h1><p class="sub">ورود با شمارهٔ تماس</p>' +
      '<div class="card"><div class="f"><label>شمارهٔ تماس</label><input class="in ltr" style="text-align:left;width:100%" inputmode="tel" data-p placeholder="07xx xxx xxx" autocomplete="tel"></div>' +
      '<div class="f"><label>رمز</label><input class="in" type="password" data-w autocomplete="current-password"></div><div data-err></div>' +
      '<button class="btn red block" data-go>ورود</button><p class="center small" style="margin:12px 0 0">حساب ندارید؟ <a href="#/signup" style="color:var(--red);font-weight:800">ساختن حساب رایگان</a></p>' +
      '<p class="center small muted" style="margin:6px 0 0">رمز را فراموش کرده‌اید؟ <a target="_blank" rel="noopener" href="' + esc(waLink(C.support, 'سلام، رمزِ حسابِ اپیکس خون‌یار را فراموش کرده‌ام.')) + '" style="color:var(--blue);font-weight:800">پیام به پشتیبانی</a></p></div>' +
      '<p class="center small"><a href="#/" style="opacity:.8">ادامه بدون ورود ←</a></p></div>';
    var b = $('[data-go]'), e = $('[data-err]');
    function doIt() {
      b.disabled = true; e.innerHTML = '';
      login($('[data-p]').value, $('[data-w]').value).then(loadMe).then(function () { b.disabled = false; afterAuth(); }).catch(function (x) { b.disabled = false; e.innerHTML = '<div class="err">' + esc(x.message) + '</div>'; });
    }
    b.onclick = doIt; $('[data-w]').onkeydown = function (ev) { if (ev.key === 'Enter') doIt(); };
  }
  function afterAuth() {
    pushRefresh();
    if (!ME) { go('#/profile'); return; }
    var n = sessionStorage.getItem('ky_next'); sessionStorage.removeItem('ky_next'); go(n && n !== '#/login' && n !== '#/signup' ? n : '#/');
  }
  function vSignup() {
    APP.innerHTML = '<div class="auth"><img class="logo" src="icons/icon-192.png" alt=""><h1>عضویت رایگان</h1><p class="sub">کمتر از یک دقیقه</p>' +
      '<div class="card"><div class="f"><label>نام و تخلص</label><input class="in" data-n maxlength="80" autocomplete="name"></div>' +
      '<div class="f"><label>شمارهٔ تماس</label><input class="in ltr" style="text-align:left;width:100%" inputmode="tel" data-p placeholder="07xx xxx xxx" autocomplete="tel"><div class="hint">با همین شماره وارد می‌شوید.</div></div>' +
      '<div class="f"><label>رمز (حداقل ۶ حرف)</label><input class="in" type="password" data-w autocomplete="new-password"></div><div data-err></div>' +
      '<button class="btn red block" data-go>ساختن حساب</button><p class="center small" style="margin:12px 0 0">حساب دارید؟ <a href="#/login" style="color:var(--red);font-weight:800">ورود</a></p></div></div>';
    var b = $('[data-go]'), e = $('[data-err]');
    b.onclick = function () {
      var name = $('[data-n]').value.trim(), ph = $('[data-p]').value, pw = $('[data-w]').value;
      if (name.length < 2) { e.innerHTML = '<div class="err">نام را بنویسید</div>'; return; }
      if (!normPhone(ph)) { e.innerHTML = '<div class="err">شمارهٔ تماس درست نیست</div>'; return; }
      if (pw.length < 6) { e.innerHTML = '<div class="err">رمز حداقل ۶ حرف باشد</div>'; return; }
      b.disabled = true; e.innerHTML = '';
      fetch(C.url + '/functions/v1/bb-auth', { method: 'POST', headers: { apikey: C.key, Authorization: 'Bearer ' + C.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'signup', phone: ph, password: pw, full_name: name }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.msg || 'حساب ساخته نشد'); return j; }); })
        .then(function () { return login(ph, pw); })
        .then(function () { sessionStorage.setItem('ky_newname', name); return loadMe(); })
        .then(function () { b.disabled = false; go('#/profile'); })
        .catch(function (x) { b.disabled = false; e.innerHTML = '<div class="err">' + esc(x.message) + '</div>'; });
    };
  }

  function vProfileEdit() {
    if (needLogin('#/profile')) return;
    var v = shell(ME ? 'ویرایشِ پروفایل' : 'تکمیلِ پروفایل', { back: !!ME, sub: 'معلومات شما فقط برای کمک به دیگران' });
    var meta = (S.user && S.user.user_metadata) || {};
    var P = ME ? Object.assign({}, ME) : { full_name: sessionStorage.getItem('ky_newname') || meta.full_name || '', phone: meta.phone || '', whatsapp: meta.phone || '', blood_type: '', role: 'donor', is_available: true, show_phone: true, province: 'تخار', district: '', photo_url: null, gender: null, last_donation: null, bio: '' };
    function render() {
      v.innerHTML = '<div class="card center"><div style="position:relative;display:inline-block" data-ph>' + pic(P.photo_url, P.full_name, 'lg') + '<span style="position:absolute;bottom:2px;left:2px;width:32px;height:32px;border-radius:50%;background:var(--red);color:#fff;display:flex;align-items:center;justify-content:center">' + I.cam.replace('<svg', '<svg width="16" height="16"') + '</span></div><div class="small muted">برای اعتماد بیشتر، عکسِ خود را بگذارید</div></div>' +
        '<div class="card"><div class="f"><label>من</label><div class="seg"><button type="button" data-role="donor" class="' + (P.role === 'donor' ? 'on' : '') + '">اهداکننده</button><button type="button" data-role="recipient" class="' + (P.role === 'recipient' ? 'on' : '') + '">نیازمند</button><button type="button" data-role="both" class="' + (P.role === 'both' ? 'on' : '') + '">هر دو</button></div><div class="hint">هر وقت خواستید عوض کنید.</div></div>' +
        '<div class="f"><label>گروه خون</label><div class="types">' + D.TYPES.map(function (t) { return '<button type="button" class="' + (P.blood_type === t ? 'on' : '') + '" data-t="' + t + '">' + t + '</button>'; }).join('') + '</div></div>' +
        '<div class="f"><label>نام و تخلص</label><input class="in" data-k="full_name" value="' + esc(P.full_name) + '" maxlength="80"></div>' +
        '<div class="row"><div class="f grow"><label>شمارهٔ تماس</label><input class="in ltr" style="text-align:left;width:100%" inputmode="tel" data-k="phone" value="' + esc(showPhone(P.phone)) + '"></div><div class="f grow"><label>واتساپ</label><input class="in ltr" style="text-align:left;width:100%" inputmode="tel" data-k="whatsapp" value="' + esc(showPhone(P.whatsapp || '')) + '"></div></div>' +
        '<div class="row"><div class="f grow"><label>ولایت</label><select class="in" data-k="province">' + D.PROVINCES.map(function (p) { return '<option ' + (P.province === p ? 'selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div><div class="f grow"><label>ولسوالی / شهر</label><input class="in" data-k="district" list="dl-d2" value="' + esc(P.district || '') + '"><datalist id="dl-d2">' + (D.DISTRICTS[P.province] || []).map(function (d) { return '<option value="' + d + '">'; }).join('') + '</datalist></div></div>' +
        '<div class="row"><div class="f grow"><label>جنسیت</label><select class="in" data-k="gender"><option value="">—</option><option value="m" ' + (P.gender === 'm' ? 'selected' : '') + '>مرد</option><option value="f" ' + (P.gender === 'f' ? 'selected' : '') + '>زن</option></select></div>' +
        '<div class="f grow"><label>آخرین اهدای خون</label><input class="in" type="date" data-k="last_donation" value="' + esc(P.last_donation || '') + '"></div></div>' +
        '<div class="switch"><span>آمادهٔ اهدا هستم</span><button type="button" class="tg ' + (P.is_available ? 'on' : '') + '" data-tg="is_available"></button></div>' +
        '<div class="switch"><span>شمارهٔ من به نیازمندان نشان داده شود</span><button type="button" class="tg ' + (P.show_phone ? 'on' : '') + '" data-tg="show_phone"></button></div>' +
        '<div class="f" style="margin-top:10px"><label>موقعیتِ تقریبی (اختیاری)</label><button type="button" class="btn ghost block" data-loc>' + I.pin + (P.lat ? ' موقعیت ثبت شده ✓' : ' انتخاب روی نقشه') + '</button><div class="hint">موقعیتِ شما فقط تقریبی نشان داده می‌شود.</div></div>' +
        '<div data-err></div><button class="btn red block" data-save>' + I.check + ' ذخیره</button></div>';
      $$('[data-role]', v).forEach(function (b) { b.onclick = function () { sync(); P.role = b.getAttribute('data-role'); render(); }; });
      $$('[data-t]', v).forEach(function (b) { b.onclick = function () { sync(); P.blood_type = b.getAttribute('data-t'); render(); }; });
      $$('[data-tg]', v).forEach(function (b) { b.onclick = function () { sync(); var k = b.getAttribute('data-tg'); P[k] = !P[k]; render(); }; });
      $('[data-k="province"]', v).onchange = function () { sync(); render(); };
      $('[data-loc]', v).onclick = function () { sync(); pickLocation(P).then(function (p) { if (p) { P.lat = p.lat; P.lng = p.lng; } render(); }); };
      $('[data-ph]', v).onclick = function () { sync(); pickImage(600).then(function (b) { if (!b) return; toast('در حال بارگذاری…'); api.upload(uid() + '/avatar.jpg', b).then(function (u) { P.photo_url = u; render(); }).catch(function (e) { toast(e.message); }); }); };
      $('[data-save]', v).onclick = save;
    }
    function sync() { $$('[data-k]', v).forEach(function (i) { P[i.getAttribute('data-k')] = i.value.trim(); }); }
    function save() {
      sync(); var err = $('[data-err]', v), ph = normPhone(P.phone), wa = P.whatsapp ? normPhone(P.whatsapp) : '';
      if (P.full_name.length < 2) { err.innerHTML = '<div class="err">نام را بنویسید</div>'; return; }
      if (!ph) { err.innerHTML = '<div class="err">شمارهٔ تماس درست نیست</div>'; return; }
      if (P.role !== 'recipient' && !P.blood_type) { err.innerHTML = '<div class="err">برای اهداکننده، گروه خون لازم است</div>'; return; }
      var row = { full_name: P.full_name, phone: ph, whatsapp: wa || null, blood_type: P.blood_type || null, role: P.role, is_available: !!P.is_available, show_phone: !!P.show_phone, province: P.province, district: P.district || null, gender: P.gender || null, last_donation: P.last_donation || null, lat: P.lat || null, lng: P.lng || null, photo_url: P.photo_url || null, updated_at: new Date().toISOString() };
      var b = $('[data-save]', v); b.disabled = true;
      (ME ? api.upd('bb_profiles', 'id=eq.' + uid(), row) : api.ins('bb_profiles', Object.assign({ id: uid() }, row)))
        .then(loadMe).then(function () { b.disabled = false; toast('ذخیره شد'); pushRefresh(); var n = sessionStorage.getItem('ky_next'); sessionStorage.removeItem('ky_next'); go(n || '#/me'); })
        .catch(function (e) { b.disabled = false; err.innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
    }
    render();
  }

  function vMe() {
    if (needLogin('#/me')) return;
    if (!ME) { go('#/profile'); return; }
    var v = shell('حسابِ من', { back: 1 });
    var ready = ME.is_available && (!ME.last_donation || (Date.now() - new Date(ME.last_donation).getTime()) > 90 * 864e5);
    v.innerHTML = '<div class="card center">' + pic(ME.photo_url, ME.full_name, 'lg') + '<h3 style="margin:8px 0 0">' + esc(ME.full_name) + '</h3><div class="muted ltr">' + esc(showPhone(ME.phone)) + '</div>' +
      '<div class="row" style="justify-content:center;margin-top:8px;gap:6px">' + (ME.blood_type ? '<span class="pill u ltr" style="font-size:.9rem">' + esc(ME.blood_type) + '</span>' : '') + '<span class="pill n">' + ({ donor: 'اهداکننده', recipient: 'نیازمند', both: 'اهداکننده و نیازمند' })[ME.role] + '</span>' + (ME.role !== 'recipient' ? (ready ? '<span class="pill g">آمادهٔ اهدا</span>' : '<span class="pill x">فعلاً آماده نیست</span>') : '') + '</div>' +
      '<a class="btn ghost block" style="margin-top:12px" href="#/profile">' + I.gear + ' ویرایشِ پروفایل</a></div>' +
      '<div class="card"><div class="switch"><span><b>اهداکننده باشم</b><br><small class="muted">بین اهداکننده و نیازمند سریع عوض کنید</small></span><button class="tg ' + (ME.role !== 'recipient' ? 'on' : '') + '" data-role></button></div>' +
      '<div class="switch"><span><b>آمادهٔ اهدا</b></span><button class="tg ' + (ME.is_available ? 'on' : '') + '" data-av></button></div>' +
      '<div class="switch"><span><b>امروز خون اهدا کردم</b><br><small class="muted">تا ۳ ماه در فهرستِ آماده‌ها نمی‌آیید</small></span><button class="btn sm ghost" data-don>ثبت</button></div>' +
      '<div class="switch"><span><b>خبرداری از درخواست‌های تازه</b><br><small class="muted" data-pst>…</small></span><button class="btn sm red" data-push>فعال</button></div></div>' +
      '<div class="card"><a class="switch" href="#/requests" data-mine><span>درخواست‌های من</span>' + I.back.replace('M9 6l6 6-6 6', 'M15 6l-6 6 6 6') + '</a>' + (isIOS() && !standalone() ? '<a class="switch" href="#/ios"><span>نصب روی آیفون</span></a>' : '') +
      '<a class="switch" href="#/about"><span>راهنما و قوانین</span></a><a class="switch" target="_blank" rel="noopener" href="' + esc(waLink(C.support, 'سلام، دربارهٔ اپیکس خون‌یار سوال دارم.')) + '"><span>تماس با پشتیبانی</span></a>' +
      (ADMIN ? '<a class="switch" href="#/admin"><span><b style="color:var(--red)">پنل مدیریت</b></span></a>' : '') + '</div>' +
      '<div class="card"><div class="row wrap"><button class="btn ghost grow" data-pw>تغییر رمز</button><button class="btn ghost grow" data-out>خروج</button></div>' +
      '<details style="margin-top:10px"><summary class="small muted" style="cursor:pointer">تنظیمات بیشتر</summary><div style="margin-top:10px">' + (ADMIN ? '' : '<div class="row"><input class="in grow" data-code placeholder="کد مدیریت"><button class="btn sm navy" data-claim>ثبت</button></div>') +
      '<button class="btn sm line block" style="margin-top:10px;color:#be123c" data-del>حذفِ کاملِ حساب</button></div></details></div>' +
      '<p class="center small muted">نسخهٔ ' + esc(C.version) + '</p>';
    $('[data-mine]', v).onclick = function (e) { e.preventDefault(); RF.st = 'mine'; go('#/requests'); };
    $('[data-role]', v).onclick = function () { var r = ME.role === 'recipient' ? 'both' : 'recipient'; if (r !== 'recipient' && !ME.blood_type) { toast('اول گروه خون را در پروفایل ثبت کنید'); go('#/profile'); return; } api.upd('bb_profiles', 'id=eq.' + uid(), { role: r }).then(loadMe).then(vMe); };
    $('[data-av]', v).onclick = function () { api.upd('bb_profiles', 'id=eq.' + uid(), { is_available: !ME.is_available }).then(loadMe).then(vMe); };
    $('[data-don]', v).onclick = function () { confirmBox('امروز خون اهدا کردید؟ تشکر از شما!', 'بلی').then(function (y) { if (y) api.upd('bb_profiles', 'id=eq.' + uid(), { last_donation: new Date().toISOString().slice(0, 10), donations_count: (ME.donations_count || 0) + 1 }).then(loadMe).then(function () { toast('خدا اجرتان بدهد ❤'); vMe(); }); }); };
    pushState().then(function (s) { var el = $('[data-pst]', v), b = $('[data-push]', v); if (!el) return; el.textContent = s.text; if (s.on) { b.textContent = 'فعال است'; b.className = 'btn sm ghost'; } if (!s.can) b.style.display = 'none'; });
    $('[data-push]', v).onclick = function () { enablePush(true).then(function () { vMe(); }); };
    $('[data-pw]', v).onclick = function () {
      sheet('<h3>تغییر رمز</h3><input class="in" type="password" data-n placeholder="رمزِ تازه (حداقل ۶ حرف)"><button class="btn red block" style="margin-top:10px" data-s>ذخیره</button>', function (el, close) {
        $('[data-s]', el).onclick = function () { var pw = $('[data-n]', el).value; if (pw.length < 6) return toast('حداقل ۶ حرف'); api.fn('bb-auth', { action: 'change_password', password: pw }).then(function () { close(); toast('رمز تغییر کرد'); }).catch(function (e) { toast(e.message); }); };
      });
    };
    $('[data-out]', v).onclick = function () { saveS(null); ME = null; ADMIN = false; go('#/'); };
    var cl = $('[data-claim]', v); if (cl) cl.onclick = function () { api.rpc('bb_claim_admin', { p_code: $('[data-code]', v).value }).then(function (ok) { if (ok) { toast('شما مدیر شدید'); loadMe().then(vMe); } else toast('کد درست نیست'); }).catch(function (e) { toast(e.message); }); };
    $('[data-del]', v).onclick = function () { confirmBox('حساب و همهٔ درخواست‌های شما برای همیشه حذف شود؟', 'حذف کامل').then(function (y) { if (y) api.fn('bb-auth', { action: 'delete_me' }).then(function () { saveS(null); ME = null; toast('حساب حذف شد'); go('#/'); }).catch(function (e) { toast(e.message); }); }); };
  }

  function vAbout() {
    var v = shell('راهنما و قوانین', { back: 1 });
    v.innerHTML = '<div class="card"><h3 style="margin-top:0">اپیکس خون‌یار چیست؟</h3><p>یک خدمتِ کاملاً رایگان که نیازمندانِ خون را مستقیم با اهداکنندگان وصل می‌کند. هر کس درخواست ثبت کند، به همهٔ کاربرانی که انترنت دارند خبر می‌رسد.</p></div>' +
      '<div class="card"><h3 style="margin-top:0">چه کسی می‌تواند خون بدهد؟</h3><ul class="list-dots"><li>سن ۱۸ تا ۶۰ سال و وزنِ بیش از ۵۰ کیلوگرام</li><li>صحتمند، بدون تب و بدون مریضیِ ساری</li><li>حداقل ۳ ماه از اهدای قبلی گذشته باشد</li><li>پیش از اهدا غذا بخورید و آب زیاد بنوشید</li></ul><p class="small muted">تصمیمِ نهایی را همیشه داکتر یا بانکِ خونِ شفاخانه می‌گیرد.</p></div>' +
      '<div class="card"><h3 style="margin-top:0">جدولِ سازگاریِ خون</h3><div class="kv">' + D.TYPES.map(function (t) { return '<b class="ltr">' + t + '</b><span class="ltr">' + D.CAN_RECEIVE[t].join('  ') + '</span>'; }).join('') + '</div><p class="small muted">ستونِ راست: گروهِ گیرنده — ستونِ چپ: گروه‌هایی که می‌توانند به او خون بدهند.</p></div>' +
      '<div class="card"><h3 style="margin-top:0">قوانین</h3><ul class="list-dots"><li>خرید و فروشِ خون ممنوع است؛ درخواست‌های پولی را گزارش دهید.</li><li>معلوماتِ درست بنویسید و پس از تأمینِ خون، درخواست را «تأمین شد» کنید.</li><li>به حریمِ شخصیِ اهداکنندگان احترام بگذارید.</li></ul></div>' +
      '<div class="card center"><b>APEX Technologies</b><p class="small muted">پیشنهاد یا مشکل دارید؟ با تیم اپیکس در تماس شوید.</p><a class="btn wa block" target="_blank" rel="noopener" href="' + esc(waLink(C.support, 'سلام، دربارهٔ اپیکس خون‌یار پیشنهاد دارم.')) + '">' + I.wa + ' واتساپ پشتیبانی</a></div>';
  }

  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function standalone() { return window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || !!window.Capacitor; }
  function vIOS() {
    var v = shell('نصب روی آیفون', { back: 1 });
    var share = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#2563eb" stroke-width="2" style="vertical-align:middle"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/></svg>';
    v.innerHTML = '<div class="card"><h3 style="margin-top:0">بدون اپ‌استور، در سه قدم</h3><ol style="padding-right:18px;margin:0;line-height:2.1"><li>این صفحه را در <b>Safari</b> باز کنید.</li><li>دکمهٔ اشتراک‌گذاری ' + share + ' را در پایینِ صفحه بزنید.</li><li><b>Add to Home Screen</b> (افزودن به صفحهٔ اصلی) را بزنید و سپس <b>Add</b>.</li></ol>' +
      '<p class="small muted">بعد، اپیکس خون‌یار مثل یک اپلیکیشن روی صفحهٔ آیفون شما می‌آید. برای خبرداری، اپ را از همان آیکن باز کنید و در «حسابِ من» خبرداری را فعال کنید (iOS 16.4 به بالا).</p></div>';
  }

  // ── پنل مدیریت ──
  function vAdmin(sub) {
    if (needLogin('#/admin')) return;
    if (!ADMIN) { var vv = shell('پنل مدیریت', { back: 1 }); vv.innerHTML = emptyBox('این بخش فقط برای مدیران است'); return; }
    var tab = (location.hash.split('?')[1] || 'home');
    var v = shell('پنل مدیریت', { back: 1, sub: 'اپیکس خون‌یار' });
    v.innerHTML = '<div class="tabs" style="top:calc(64px + var(--safe-t))">' + [['home', 'خلاصه'], ['doctors', 'داکتران'], ['ads', 'تبلیغات'], ['reqs', 'درخواست‌ها'], ['users', 'کاربران'], ['reports', 'گزارش‌ها']].map(function (t) { return '<button data-t="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div data-body><div class="skel"></div></div>';
    $$('.tabs button', v).forEach(function (b) { b.onclick = function () { go('#/admin?' + b.getAttribute('data-t')); }; });
    var body = $('[data-body]', v);
    ({ home: admHome, doctors: admDoctors, ads: admAds, reqs: admReqs, users: admUsers, reports: admReports }[tab] || admHome)(body);
  }
  function admHome(el) {
    Promise.all([api.rpc('bb_stats'), api.get('bb_ads', 'select=id,title,views,clicks,active,placement&order=views.desc&limit=10'), api.get('bb_doctors', 'select=id,name,views&order=views.desc&limit=5')]).then(function (x) {
      var s = x[0] || {};
      el.innerHTML = '<div class="stats" style="grid-template-columns:repeat(2,1fr)"><div class="stat"><b>' + faNum(s.donors || 0) + '</b><span>اهداکننده</span></div><div class="stat"><b>' + faNum(s.available || 0) + '</b><span>آماده</span></div><div class="stat"><b>' + faNum(s.open || 0) + '</b><span>درخواستِ باز</span></div><div class="stat"><b>' + faNum(s.fulfilled || 0) + '</b><span>تأمین‌شده</span></div></div>' +
        '<div class="card" style="margin-top:12px"><b>تبلیغات (دیده‌شدن / کلیک)</b>' + ((x[1] || []).map(function (a) { return '<div class="switch"><span>' + esc(a.title) + ' <small class="muted">' + esc(a.placement) + '</small></span><span class="ltr">' + faNum(a.views) + ' / ' + faNum(a.clicks) + '</span></div>'; }).join('') || '<p class="muted small">هنوز تبلیغی نیست</p>') + '</div>' +
        '<div class="card"><b>پربازدیدترین داکتران</b>' + ((x[2] || []).map(function (d) { return '<div class="switch"><span>' + esc(d.name) + '</span><span>' + faNum(d.views) + '</span></div>'; }).join('') || '<p class="muted small">—</p>') + '</div>';
    });
  }
  function upField(label, key, obj) {
    return '<div class="f"><label>' + label + '</label><div class="upl" data-up="' + key + '">' + (obj[key] ? '<img src="' + esc(obj[key]) + '" alt="">' : I.cam) + '<div>انتخاب عکس</div></div></div>';
  }
  function bindUploads(el, obj, max) {
    $$('[data-up]', el).forEach(function (u) {
      u.onclick = function () {
        var k = u.getAttribute('data-up');
        pickImage(max || 1000).then(function (b) { if (!b) return; toast('در حال بارگذاری…'); api.upload('admin/' + k + '-' + Date.now() + '.jpg', b).then(function (url) { obj[k] = url; u.innerHTML = '<img src="' + esc(url) + '" alt=""><div>تغییر عکس</div>'; }).catch(function (e) { toast(e.message); }); });
      };
    });
  }
  function admDoctors(el) {
    api.get('bb_doctors', 'select=*&order=featured.desc,sort.asc,id.desc').then(function (list) {
      el.innerHTML = '<button class="btn red block" data-new>' + I.plus + ' افزودنِ داکتر</button><div style="margin-top:12px">' + (list || []).map(function (d) {
        return '<div class="card doc" data-e="' + d.id + '">' + pic(d.photo_url, d.name) + '<div class="grow"><b>' + esc(d.name) + '</b><div class="small muted">' + esc(d.specialty || '') + ' · ' + faNum(d.views) + ' بازدید</div></div>' + (d.active ? '' : '<span class="pill x">غیرفعال</span>') + (d.featured ? '<span class="pill t">برگزیده</span>' : '') + '</div>';
      }).join('') + '</div>';
      $('[data-new]', el).onclick = function () { docForm({ active: true, featured: false, sort: 100, province: 'تخار', services: [], gallery: [] }, el); };
      $$('[data-e]', el).forEach(function (c) { c.onclick = function () { docForm((list || []).filter(function (d) { return d.id === +c.getAttribute('data-e'); })[0], el); }; });
    });
  }
  function docForm(d, host) {
    d = Object.assign({}, d);
    var fld = function (k, l, ph, ta) { return '<div class="f"><label>' + l + '</label>' + (ta ? '<textarea class="in" data-k="' + k + '" placeholder="' + (ph || '') + '">' + esc(d[k] || '') + '</textarea>' : '<input class="in" data-k="' + k + '" value="' + esc(d[k] || '') + '" placeholder="' + (ph || '') + '">') + '</div>'; };
    sheet('<h3>' + (d.id ? 'ویرایشِ داکتر' : 'داکترِ تازه') + '</h3>' + upField('عکسِ پروفایل', 'photo_url', d) + upField('عکسِ پس‌زمینه', 'cover_url', d) +
      fld('name', 'نام') + fld('title', 'عنوان', 'مثلاً: داکتر / پروفیسور') + fld('specialty', 'تخصص', 'مثلاً: داخله، اطفال، نسایی') + fld('hospital', 'شفاخانه / کلینیک') +
      '<div class="row">' + fld('province', 'ولایت') + fld('city', 'شهر') + '</div>' + fld('address', 'آدرس') +
      '<div class="row">' + fld('phone', 'تماس') + fld('whatsapp', 'واتساپ') + '</div>' + fld('schedule', 'اوقات کاری', 'شنبه تا پنجشنبه، ۸ صبح تا ۴ عصر', 1) + fld('fee', 'فیس معاینه') +
      fld('bio', 'معرفی', '', 1) + fld('education', 'تحصیلات و تجربه', '', 1) +
      '<div class="f"><label>خدمات (هر خط یک مورد)</label><textarea class="in" data-svc>' + esc((d.services || []).join('\n')) + '</textarea></div>' +
      '<div class="f"><label>موقعیتِ مطب</label><button class="btn ghost block" data-loc>' + I.pin + (d.lat ? ' ثبت شده ✓' : ' انتخاب روی نقشه') + '</button></div>' +
      '<div class="switch"><span>فعال</span><button class="tg ' + (d.active ? 'on' : '') + '" data-tg="active"></button></div><div class="switch"><span>برگزیده (بالای فهرست)</span><button class="tg ' + (d.featured ? 'on' : '') + '" data-tg="featured"></button></div>' +
      '<div class="f"><label>ترتیب (عدد کمتر = بالاتر)</label><input class="in" data-k="sort" inputmode="numeric" value="' + esc(d.sort || 100) + '"></div>' +
      '<div class="row"><button class="btn red grow" data-s>ذخیره</button>' + (d.id ? '<button class="btn ghost" data-x style="color:#be123c">حذف</button>' : '') + '</div>', function (el, close) {
      bindUploads(el, d, 1200);
      $$('[data-tg]', el).forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-tg'); d[k] = !d[k]; b.classList.toggle('on', d[k]); }; });
      $('[data-loc]', el).onclick = function () { pickLocation(d).then(function (p) { if (p) { d.lat = p.lat; d.lng = p.lng; $('[data-loc]', el).innerHTML = I.pin + ' ثبت شده ✓'; } }); };
      $('[data-s]', el).onclick = function () {
        $$('[data-k]', el).forEach(function (i) { d[i.getAttribute('data-k')] = i.value.trim(); });
        if (!d.name) return toast('نام لازم است');
        var row = { name: d.name, title: d.title || null, specialty: d.specialty || null, photo_url: d.photo_url || null, cover_url: d.cover_url || null, hospital: d.hospital || null, province: d.province || null, city: d.city || null, address: d.address || null, lat: d.lat || null, lng: d.lng || null, phone: d.phone || null, whatsapp: d.whatsapp || null, schedule: d.schedule || null, fee: d.fee || null, bio: d.bio || null, education: d.education || null, services: $('[data-svc]', el).value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean), active: !!d.active, featured: !!d.featured, sort: parseInt(enNum(d.sort), 10) || 100, updated_at: new Date().toISOString() };
        (d.id ? api.upd('bb_doctors', 'id=eq.' + d.id, row) : api.ins('bb_doctors', row)).then(function () { close(); toast('ذخیره شد'); admDoctors(host); }).catch(function (e) { toast(e.message); });
      };
      var x = $('[data-x]', el); if (x) x.onclick = function () { confirmBox('این داکتر حذف شود؟', 'حذف').then(function (y) { if (y) api.del('bb_doctors', 'id=eq.' + d.id).then(function () { close(); admDoctors(host); }); }); };
    });
  }
  var PLACES = { home_top: 'خانه — بالا (چرخشی)', home_mid: 'خانه — میانه', requests: 'فهرستِ درخواست‌ها', doctors: 'فهرستِ داکتران', doctor_profile: 'پروفایلِ داکتر' };
  function admAds(el) {
    api.get('bb_ads', 'select=*&order=placement.asc,sort.asc,id.desc').then(function (list) {
      el.innerHTML = '<button class="btn red block" data-new>' + I.plus + ' تبلیغِ تازه</button><p class="small muted">تبلیغات فقط در جاهایی نشان داده می‌شوند که مزاحمِ کار نباشند. اندازهٔ پیشنهادی عکس: ۱۲۰۰×۵۰۰.</p>' + (list || []).map(function (a) {
        return '<div class="card" data-e="' + a.id + '" style="cursor:pointer">' + (a.image_url ? '<img class="thumb" src="' + esc(a.image_url) + '" alt="" style="height:90px">' : '') + '<div class="row" style="margin-top:8px"><b class="grow">' + esc(a.title) + '</b>' + (a.active ? '<span class="pill g">فعال</span>' : '<span class="pill x">خاموش</span>') + '</div><div class="small muted">' + esc(PLACES[a.placement] || a.placement) + ' · ' + faNum(a.views) + ' دیده‌شدن · ' + faNum(a.clicks) + ' کلیک</div></div>';
      }).join('');
      $('[data-new]', el).onclick = function () { adForm({ active: true, placement: 'home_top', link_type: 'whatsapp', sort: 100 }, el); };
      $$('[data-e]', el).forEach(function (c) { c.onclick = function () { adForm((list || []).filter(function (a) { return a.id === +c.getAttribute('data-e'); })[0], el); }; });
    });
  }
  function adForm(a, host) {
    a = Object.assign({}, a);
    sheet('<h3>' + (a.id ? 'ویرایشِ تبلیغ' : 'تبلیغِ تازه') + '</h3>' + upField('عکسِ تبلیغ', 'image_url', a) +
      '<div class="f"><label>عنوان</label><input class="in" data-k="title" value="' + esc(a.title || '') + '"></div><div class="f"><label>توضیح کوتاه</label><input class="in" data-k="subtitle" value="' + esc(a.subtitle || '') + '"></div>' +
      '<div class="f"><label>جای نمایش</label><select class="in" data-k="placement">' + Object.keys(PLACES).map(function (k) { return '<option value="' + k + '" ' + (a.placement === k ? 'selected' : '') + '>' + PLACES[k] + '</option>'; }).join('') + '</select></div>' +
      '<div class="row"><div class="f grow"><label>با زدن</label><select class="in" data-k="link_type">' + [['none', 'هیچ'], ['whatsapp', 'واتساپ'], ['phone', 'تماس'], ['url', 'سایت'], ['doctor', 'پروفایل داکتر (شماره)']].map(function (o) { return '<option value="' + o[0] + '" ' + (a.link_type === o[0] ? 'selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div><div class="f grow"><label>شماره / آدرس</label><input class="in ltr" style="text-align:left;width:100%" data-k="link_value" value="' + esc(a.link_value || '') + '"></div></div>' +
      '<div class="row"><div class="f grow"><label>از تاریخ</label><input class="in" type="date" data-k="starts_at" value="' + esc((a.starts_at || '').slice(0, 10)) + '"></div><div class="f grow"><label>تا تاریخ</label><input class="in" type="date" data-k="ends_at" value="' + esc((a.ends_at || '').slice(0, 10)) + '"></div></div>' +
      '<div class="f"><label>ترتیب</label><input class="in" data-k="sort" inputmode="numeric" value="' + esc(a.sort || 100) + '"></div>' +
      '<div class="switch"><span>فعال</span><button class="tg ' + (a.active ? 'on' : '') + '" data-tg></button></div>' +
      '<div class="row"><button class="btn red grow" data-s>ذخیره</button>' + (a.id ? '<button class="btn ghost" data-x style="color:#be123c">حذف</button>' : '') + '</div>', function (el, close) {
      bindUploads(el, a, 1400);
      $('[data-tg]', el).onclick = function () { a.active = !a.active; this.classList.toggle('on', a.active); };
      $('[data-s]', el).onclick = function () {
        $$('[data-k]', el).forEach(function (i) { a[i.getAttribute('data-k')] = i.value.trim(); });
        if (!a.title) return toast('عنوان لازم است');
        var row = { title: a.title, subtitle: a.subtitle || null, image_url: a.image_url || null, placement: a.placement, link_type: a.link_type, link_value: a.link_value || null, starts_at: a.starts_at ? a.starts_at + 'T00:00:00Z' : null, ends_at: a.ends_at ? a.ends_at + 'T23:59:59Z' : null, sort: parseInt(enNum(a.sort), 10) || 100, active: !!a.active };
        (a.id ? api.upd('bb_ads', 'id=eq.' + a.id, row) : api.ins('bb_ads', row)).then(function () { close(); ADS = null; toast('ذخیره شد'); admAds(host); }).catch(function (e) { toast(e.message); });
      };
      var x = $('[data-x]', el); if (x) x.onclick = function () { confirmBox('این تبلیغ حذف شود؟', 'حذف').then(function (y) { if (y) api.del('bb_ads', 'id=eq.' + a.id).then(function () { close(); ADS = null; admAds(host); }); }); };
    });
  }
  function admReqs(el) {
    api.get('bb_requests', 'select=*&order=created_at.desc&limit=100').then(function (list) { el.innerHTML = (list || []).map(reqCard).join('') || emptyBox('هیچ درخواستی نیست'); bindReq(el); });
  }
  function admUsers(el) {
    el.innerHTML = '<input class="in" data-q placeholder="جستجوی نام یا شماره"><div data-l style="margin-top:10px"></div>';
    function load(q) {
      api.rpc('bb_admin_users', { p_q: q || null, p_limit: 80, p_offset: 0 }).then(function (list) {
        $('[data-l]', el).innerHTML = (list || []).map(function (u) {
          return '<div class="card person">' + pic(u.photo_url, u.full_name) + '<div class="grow"><b>' + esc(u.full_name) + '</b> ' + (u.blood_type ? '<span class="pill u ltr">' + esc(u.blood_type) + '</span>' : '') + '<div class="small muted ltr">' + esc(showPhone(u.phone)) + '</div>' + (u.blocked ? '<span class="pill x">مسدود</span>' : '') + '</div>' +
            '<div class="row" style="flex-direction:column;gap:6px"><button class="btn sm ghost" data-b="' + u.id + '" data-v="' + (u.blocked ? 0 : 1) + '">' + (u.blocked ? 'باز کردن' : 'مسدود') + '</button><button class="btn sm ghost" data-pw="' + u.id + '">رمز تازه</button></div></div>';
        }).join('') || emptyBox('کاربری نیست');
        $$('[data-b]', el).forEach(function (b) { b.onclick = function () { api.upd('bb_profiles', 'id=eq.' + b.getAttribute('data-b'), { blocked: b.getAttribute('data-v') === '1' }).then(function () { load($('[data-q]', el).value); }).catch(function (e) { toast(e.message); }); }; });
        $$('[data-pw]', el).forEach(function (b) {
          b.onclick = function () {
            var pw = String(Math.floor(100000 + Math.random() * 900000));
            confirmBox('رمزِ تازهٔ این کاربر «' + faNum(pw) + '» شود؟', 'تأیید').then(function (y) { if (y) api.fn('bb-auth', { action: 'admin_reset', user_id: b.getAttribute('data-pw'), password: pw }).then(function () { toast('رمز تغییر کرد: ' + pw, 6000); }).catch(function (e) { toast(e.message); }); });
          };
        });
      });
    }
    var t = null; $('[data-q]', el).oninput = function () { var q = this.value.trim(); clearTimeout(t); t = setTimeout(function () { load(enNum(q)); }, 300); };
    load('');
  }
  function admReports(el) {
    api.get('bb_reports', 'select=*&order=created_at.desc&limit=100').then(function (list) {
      el.innerHTML = (list || []).map(function (r) { return '<div class="card"><div class="row"><b class="grow">' + (r.target_type === 'request' ? '<a href="#/r/' + esc(r.target_id) + '" style="color:var(--blue)">درخواست #' + esc(r.target_id) + '</a>' : 'پروفایل') + '</b><small class="muted">' + ago(r.created_at) + '</small></div><p style="margin:6px 0">' + esc(r.reason || '—') + '</p><button class="btn sm ghost" data-x="' + r.id + '">بایگانی</button></div>'; }).join('') || emptyBox('گزارشی نیست');
      $$('[data-x]', el).forEach(function (b) { b.onclick = function () { api.del('bb_reports', 'id=eq.' + b.getAttribute('data-x')).then(function () { admReports(el); }); }; });
    });
  }

  // ── خبرداری ──
  function b64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); var p = s.length % 4 ? 4 - s.length % 4 : 0; var raw = atob(s + '===='.slice(0, p)); var a = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i); return a; }
  function pushState() {
    if (window.KY_NATIVE) return window.KY_NATIVE.state();
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return Promise.resolve({ can: false, on: false, text: isIOS() ? 'اول اپ را به صفحهٔ اصلی آیفون اضافه کنید' : 'این مرورگر خبرداری را پشتیبانی نمی‌کند' });
    if (Notification.permission === 'denied') return Promise.resolve({ can: false, on: false, text: 'اجازهٔ خبرداری در تنظیماتِ مرورگر بسته است' });
    return navigator.serviceWorker.ready.then(function (r) { return r.pushManager.getSubscription(); }).then(function (s) { return { can: true, on: !!s && Notification.permission === 'granted', text: s ? 'با هر درخواستِ تازه خبر می‌شوید' : 'خاموش' }; }).catch(function () { return { can: true, on: false, text: 'خاموش' }; });
  }
  function enablePush(ask) {
    if (window.KY_NATIVE) return window.KY_NATIVE.enable(ask);
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { if (ask) toast(isIOS() ? 'اول اپ را به صفحهٔ اصلی اضافه کنید' : 'این مرورگر خبرداری ندارد'); return Promise.resolve(false); }
    var p = Notification.permission === 'granted' ? Promise.resolve('granted') : (ask ? Notification.requestPermission() : Promise.resolve(Notification.permission));
    return p.then(function (perm) {
      if (perm !== 'granted') { if (ask) toast('اجازه داده نشد'); return false; }
      return navigator.serviceWorker.ready.then(function (reg) {
        return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(C.vapid) }); });
      }).then(function (s) {
        var j = s.toJSON();
        return api.rpc('bb_push_save', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_blood: ME && ME.blood_type || null, p_province: ME && ME.province || null }).then(function () { if (ask) toast('خبرداری فعال شد'); return true; });
      }).catch(function (e) { if (ask) toast('فعال نشد: ' + e.message); return false; });
    });
  }
  function pushRefresh() { pushState().then(function (s) { if (s.on) enablePush(false); }); }

  // ── هشدارِ درخواست‌های تازه (حتی وقتی اپ باز است) ──
  function markSeen() { LAST = Date.now(); try { localStorage.setItem('ky_seen', String(LAST)); } catch (e) {} if (NEWN) { NEWN = 0; refreshBadges(); } if (window.KY_NATIVE) window.KY_NATIVE.seen(LAST); }
  function refreshBadges() {
    $$('.top .ib .dot, .nav .dot').forEach(function (d) { d.remove(); });
    if (!NEWN) return;
    var b = $('.top [data-go="#/requests"]'); if (b) b.insertAdjacentHTML('beforeend', '<span class="dot blink">' + faNum(NEWN) + '</span>');
    var n = $('.nav a[href="#/requests"]'); if (n) n.insertAdjacentHTML('afterbegin', '<span class="dot blink">' + faNum(NEWN) + '</span>');
    if (navigator.setAppBadge) navigator.setAppBadge(NEWN).catch(function () {});
  }
  function poll() {
    if (document.hidden) return;
    if (!LAST) { markSeen(); return; }
    var q = 'status=eq.open&created_at=gt.' + new Date(LAST).toISOString() + (uid() ? '&user_id=neq.' + uid() : '');
    api.count('bb_requests', q).then(function (n) {
      if (n !== NEWN) {
        var more = n > NEWN; NEWN = n; refreshBadges();
        var h = location.hash || '#/';
        if (more && (h === '#/' || h === '')) { var el = $('#view'); if (el && !$('.alertbar', el)) vHome(); }
        if (more) { try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) {} }
      }
    }).catch(function () {});
  }

  // ── آغاز ──
  function boot() {
    if ('serviceWorker' in navigator && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(function () {});
    if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.url) location.hash = e.data.url.replace(/^\.\//, '').replace(/^.*#/, '#'); });
    loadMe().then(function () {
      route();
      if (uid() && !ME && location.hash.indexOf('#/profile') !== 0) go('#/profile');
      pushRefresh(); poll();
      setInterval(poll, 45000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
    });
  }
  window.KY = { api: api, go: go, toast: toast, poll: poll, uid: uid };
  boot();
})();
