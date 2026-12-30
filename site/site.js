/* APEX — سایت رسمی. فهرستِ اپلیکیشن‌ها، دانلودها و تعرفه‌ها زنده از سرورِ اپیکس خوانده می‌شود؛
   اپلیکیشنِ تازه یا نسخهٔ تازه بدونِ تغییرِ این فایل روی سایت می‌آید. */
(function () {
  'use strict';
  var S = window.APEX_SITE || {};
  var $ = function (q, r) { return (r || document).querySelector(q); };
  var $$ = function (q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); };
  var fa = function (n, d) { return Number(n || 0).toLocaleString('fa-AF', { maximumFractionDigits: d == null ? 2 : d }); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ───────── آیکن‌ها (SVG سبک، بدونِ کتابخانهٔ بیرونی) ───────── */
  var P = {
    spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6',
    download: 'M12 3v12M7 10l5 5 5-5M5 21h14', play: 'M7 4l12 8-12 8z', check: 'M5 12l5 5 9-10',
    drop: 'M12 3c3.5 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.5 6-11z', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    plus: 'M12 5v14M5 12h14', print: 'M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z',
    refresh: 'M20 11A8 8 0 1 0 18 17M20 4v7h-7', tag: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01', card: 'M3 6h18v12H3zM3 10h18M7 15h4',
    wa: 'M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z',
    book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7', users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M18 14a6 6 0 0 1 4 7',
    info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-5M12 8h.01', chat: 'M4 5h16v11H8l-4 4z',
    phone: 'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z',
    mail: 'M3 5h18v14H3zM3 6l9 7 9-7', x: 'M6 6l12 12M18 6L6 18', sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
    moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z', menu: 'M4 6h16M4 12h16M4 18h16',
    store: 'M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6', fuel: 'M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M6 8h6M14 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3',
    school: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5', hospital: 'M4 21V5h16v16M9 21v-4h6v4M12 8v5M9.5 10.5h5',
    pills: 'M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7zM7 10l7 7', food: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-3 5-3 8h3v10',
    helmet: 'M3 18h18M5 18v-3a7 7 0 0 1 14 0v3M10 8V5h4v3', app: 'M5 3h14v18H5zM10 18h4',
    android: 'M7 10h10v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1zM7 9a5 5 0 0 1 10 0M9 6.5L8 5M15 6.5L16 5M4.5 11v5M19.5 11v5', windows: 'M3 5l8-1v8H3zM13 3.8L21 3v9h-8zM3 13h8v7l-8-1zM13 13h8v8l-8-1z',
    web: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', ios: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2',
    share: 'M12 3v12M8 7l4-4 4 4M5 12v8h14v-8', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2'
  };
  var MAPI = { 'fa-droplet': 'drop', 'fa-store': 'store', 'fa-gas-pump': 'fuel', 'fa-graduation-cap': 'school', 'fa-hospital': 'hospital', 'fa-pills': 'pills', 'fa-utensils': 'food', 'fa-helmet-safety': 'helmet' };
  function ic(n) { var d = P[n] || P[MAPI[n]] || P.app; return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  function paintIcons(r) { $$('[data-i]', r).forEach(function (e) { if (!e.__i) { e.__i = 1; e.innerHTML = ic(e.getAttribute('data-i')); } }); }

  /* ───────── کمک‌ها ───────── */
  function toast(t) { var e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e.__t); e.__t = setTimeout(function () { e.classList.remove('on'); }, 2600); }
  function wa(t) { return 'https://wa.me/' + S.wa + '?text=' + encodeURIComponent(t); }
  function logq(topic, app, ch) {
    try { fetch(S.api + '/rest/v1/site_inquiries', { method: 'POST', keepalive: true, headers: { apikey: S.key, Authorization: 'Bearer ' + S.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ topic: String(topic || '').slice(0, 60), app_id: app || null, channel: ch || 'whatsapp' }) }); } catch (e) {}
  }
  function openWA(text, topic, app) { logq(topic || 'site', app); window.open(wa(text), '_blank', 'noopener'); }
  function dlg(html) { $('#dlgBody').innerHTML = html; paintIcons($('#dlgBody')); var d = $('#dlg'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  function rest(path) {
    return fetch(S.api + '/rest/v1/' + path, { headers: { apikey: S.key, Authorization: 'Bearer ' + S.key } }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function rpc(fn, args) {
    return fetch(S.api + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: S.key, Authorization: 'Bearer ' + S.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function dlUrl(app, p) { return S.api + '/functions/v1/apex-dl?app=' + encodeURIComponent(app) + '&p=' + p + '&back=' + encodeURIComponent(location.href.split('#')[0]); }
  function size(b) { if (!b) return ''; var m = b / 1048576; return fa(m, m < 10 ? 1 : 0) + ' مگابایت'; }
  var PL = { android: ['android', 'اندروید'], windows: ['windows', 'ویندوز ۱۰ و ۱۱'], windows7: ['windows', 'ویندوز ۷ و ۸'], web: ['web', 'نسخهٔ وب'], ios: ['ios', 'آیفون'] };
  var ST = { live: ['', 'آماده'], beta: ['beta', 'نسخهٔ آزمایشی'], soon: ['soon', 'به‌زودی'], dev: ['dev', 'در حال ساخت'] };
  var dev = (function () { var u = navigator.userAgent; if (/android/i.test(u)) return 'android'; if (/iphone|ipad|ipod/i.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) return 'ios'; if (/Windows NT 6\.[0-2]/.test(u)) return 'windows7'; if (/windows/i.test(u)) return 'windows'; return 'web'; })();

  /* ───────── داده‌ها ───────── */
  var APPS = [], LATEST = [], SHOP = null;
  function latestFor(app, p) { return LATEST.filter(function (r) { return r.app_id === app && r.platform === p; })[0]; }
  function platformsOf(a) {
    var src = a.dl_app || a.id, set = {};
    (Array.isArray(a.platforms) ? a.platforms : []).forEach(function (p) { set[p] = 1; });
    LATEST.forEach(function (r) { if (r.app_id === src) set[r.platform] = 1; });
    if (a.web_url) set.web = 1;
    return ['android', 'windows', 'windows7', 'web', 'ios'].filter(function (p) { return set[p]; });
  }
  function load() {
    var cat = rest('site_apps?select=*&order=sort.asc').catch(function () {
      return fetch('apps-catalog.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { return j.apps || []; }).catch(function () { return []; });
    });
    var lat = rest('site_latest?select=*').catch(function () { return []; });
    var shop = rpc('shop_public_config').catch(function () { return null; });
    return Promise.all([cat, lat, shop]).then(function (r) {
      APPS = (r[0] || []).filter(function (a) { return a && a.visible !== false; }).sort(function (x, y) { return (x.sort || 99) - (y.sort || 99); });
      LATEST = r[1] || []; SHOP = r[2];
    });
  }

  /* ───────── محصولات ───────── */
  function appCard(a) {
    var st = ST[a.status] || ST.live, soon = a.status === 'soon' || a.status === 'dev', pls = platformsOf(a);
    var feats = (Array.isArray(a.features) ? a.features : []).slice(0, 5).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('');
    var acts = '';
    if (soon) {
      acts = '<button class="btn ghost sm" data-soon="' + esc(a.id) + '">' + ic('bell') + 'خبرم کنید</button>';
    } else {
      acts = '<a class="btn sm" href="#download" data-pick="' + esc(a.id) + '">' + ic('download') + 'دانلود</a>';
      if (a.is_free) acts += '<button class="btn ghost sm" data-share="' + esc(a.id) + '">' + ic('share') + 'معرفی به دوستان</button>';
      else acts += '<button class="btn ghost sm" data-demo="' + esc(a.id) + '">' + ic('play') + 'درخواست دمو</button>';
    }
    return '<article class="card app reveal' + (soon ? ' soon' : '') + '" style="--c:' + esc(a.color || '#3b82f6') + '">' +
      '<div class="row"><div class="ic">' + ic(a.icon) + '</div><div class="grow"><h3>' + esc(a.name_fa) + '</h3><div class="en">' + esc(a.name_en || '') + '</div></div>' +
      '<span class="badge ' + st[0] + '">' + st[1] + '</span>' + (a.is_free ? '<span class="badge free">رایگان</span>' : '') + '</div>' +
      (a.tagline ? '<b style="font-size:15px">' + esc(a.tagline) + '</b>' : '') +
      (a.description ? '<p style="font-size:14px">' + esc(a.description) + '</p>' : '') +
      (feats ? '<ul class="feats">' + feats + '</ul>' : '') +
      (pls.length ? '<div class="plats">' + pls.map(function (p) { return '<span class="plat">' + PL[p][1] + '</span>'; }).join('') + '</div>' : '') +
      '<div class="acts">' + acts + '</div></article>';
  }
  function renderApps() {
    var box = $('#apps');
    if (!APPS.length) { box.innerHTML = '<div class="card">فهرستِ اپلیکیشن‌ها بارگذاری نشد. لطفاً صفحه را تازه کنید.</div>'; return; }
    box.innerHTML = APPS.map(appCard).join('');
    var live = APPS.filter(function (a) { return a.status === 'live' || a.status === 'beta'; }).length;
    count($('[data-count=apps]'), APPS.length); count($('[data-count=live]'), live);
    var fA = $('#fApps'); fA.innerHTML = '<h4>محصولات</h4>' + APPS.map(function (a) { return '<a href="#products">' + esc(a.name_fa) + '</a>'; }).join('');
    $('#cApp').innerHTML = '<option value="">— عمومی —</option>' + APPS.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.name_fa) + '</option>'; }).join('');
    observe(box);
  }
  function byId(id) { return APPS.filter(function (a) { return a.id === id; })[0]; }

  /* ───────── دانلود ───────── */
  var dlSel = '';
  function renderDl() {
    var avail = APPS.filter(function (a) { return a.status !== 'soon' && a.status !== 'dev' && platformsOf(a).length; });
    if (!avail.length) return;
    if (!dlSel || !byId(dlSel)) dlSel = avail[0].id;
    $('#dlTabs').innerHTML = avail.map(function (a) { return '<button class="chip' + (a.id === dlSel ? ' on' : '') + '" data-dl="' + esc(a.id) + '">' + esc(a.name_fa) + '</button>'; }).join('');
    var a = byId(dlSel), src = a.dl_app || a.id;
    var pls = platformsOf(a).sort(function (x, y) { return (y === dev) - (x === dev); });
    $('#dlGrid').innerHTML = pls.map(function (p) {
      var r = latestFor(src, p), rec = p === dev, btn;
      if (p === 'ios') btn = '<button class="btn sm" data-ios="' + esc(a.id) + '">' + ic('ios') + 'راهنمای نصب روی آیفون</button>';
      else if (p === 'web') btn = (a.web_url || a.id === 'bloodbank') ? '<a class="btn sm" href="' + esc(webOf(a)) + '" target="_blank" rel="noopener">' + ic('web') + 'باز کردن</a>' : '<button class="btn sm" disabled>به‌زودی</button>';
      else if (r) btn = '<a class="btn sm" href="' + dlUrl(a.id, p) + '" data-dlog="' + esc(a.id) + ':' + p + '">' + ic('download') + 'دانلود</a>';
      else btn = '<button class="btn ghost sm" data-soonp="' + esc(a.id) + ':' + p + '">' + ic('clock') + 'به‌زودی</button>';
      var meta = r ? ('نسخهٔ <span class="ltr">' + esc(r.version) + '</span>' + (r.size_bytes ? ' · ' + size(r.size_bytes) : '')) : (p === 'web' ? 'بدونِ نصب، در مرورگر' : p === 'ios' ? 'نصب از Safari به شکلِ اپلیکیشن' : 'به‌زودی آماده می‌شود');
      return '<div class="card dl' + (rec ? ' rec' : '') + '"><div class="row">' + ic(PL[p][0]) + '<b>' + PL[p][1] + '</b>' + (rec ? '<span class="grow"></span><span class="rec-tag">دستگاهِ شما</span>' : '') + '</div><div class="meta">' + meta + '</div>' + btn + '</div>';
    }).join('');
    var note = a.id === 'bloodbank' ? 'اپیکس خون‌یار رایگان است. نسخهٔ وب روی هر گوشی (آیفون هم) نصب می‌شود و با هر درخواستِ تازه خبر می‌دهد.'
      : (a.dl_app && a.dl_app !== a.id) ? 'این اپلیکیشن داخلِ برنامهٔ اپیکس است: همان برنامه را نصب کنید و پس از ورود، «' + esc(a.name_fa) + '» را انتخاب کنید.'
      : 'اگر اندروید اجازهٔ نصب نداد: تنظیمات › امنیت › اجازهٔ نصب از این منبع را روشن کنید.';
    $('#dlNote').innerHTML = note;
  }
  function webOf(a) { if (a.id === 'bloodbank') return a.web_url || 'khunyar/'; return dlUrl(a.id, 'web'); }

  /* ───────── تعرفه‌ها (همان قیمت‌های سیستمِ اپیکس) ───────── */
  var mode = 'online';
  var FALLBACK = { rate: 70, plans: [
    { id: 'basic', name: 'ابتدایی', tagline: 'برای دکان‌های کوچک', features: ['خرید، فروش و برگشت', 'دریافت و پرداخت، قرض و طلب', 'موجودی اجناس', 'گزارش سادهٔ مفاد', 'بارکدخوان و چاپ بل', 'یک ارز، یک خزانه و یک گدام', 'بکاپ، بازیابی و خروجی اطلاعات'], price_offline: 50, price_online: 50, price_renew: 30, devices_offline: 1, devices_online: 2 },
    { id: 'store', name: 'فروشگاهی', tagline: 'برای فروشگاه‌های فعال', features: ['تمام امکانات ابتدایی', 'واحد فرعی اجناس', 'چند خزانه و حساب بانکی', 'چاپ لیبل بارکد', 'حساب کارمندان', 'بکاپ، بازیابی و خروجی اطلاعات'], price_offline: 80, price_online: 100, price_renew: 40, devices_offline: 1, devices_online: 3 },
    { id: 'business', name: 'تجارتی', tagline: 'برای عمده‌فروشان و تجارت‌های بزرگ‌تر', features: ['تمام امکانات فروشگاهی', 'چندارزی و صرافی', 'چند گدام', 'معاشات و اضافه‌کاری', 'گزارش‌های پیشرفته', 'بکاپ، بازیابی و خروجی اطلاعات'], price_offline: 150, price_online: 150, price_renew: 50, devices_offline: 1, devices_online: 3 }],
    terms: ['هر لایسنس برای یک تجارت و یک شعبه است.', 'دستگاه و شعبهٔ اضافه با قیمت جدا.', 'نسخهٔ آفلاین تمدید اجباری ندارد؛ فقط یک‌بار هنگام فعال‌سازی به اینترنت نیاز است.'] };
  function renderPlans() {
    var cfg = SHOP && Array.isArray(SHOP.plans) && SHOP.plans.length ? SHOP : FALLBACK, rate = +cfg.rate || 70;
    $$('#mode button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === mode); });
    var ps = cfg.plans, popIdx = Math.min(1, ps.length - 1);
    $('#planList').innerHTML = ps.map(function (p, i) {
      var price = +(mode === 'online' ? p.price_online : p.price_offline), devs = mode === 'online' ? p.devices_online : p.devices_offline;
      var extra = [fa(devs) + ' دستگاه', mode === 'online' ? 'همگام‌سازی میان دستگاه‌ها' : 'کار کامل بدونِ انترنت', mode === 'online' ? 'تمدید سالانه ' + fa(p.price_renew) + ' دالر' : 'بدونِ تمدیدِ اجباری'];
      var li = extra.concat(p.features || []).map(function (f) { return '<li>' + ic('check') + '<span>' + esc(f) + '</span></li>'; }).join('');
      return '<div class="card plan reveal' + (i === popIdx ? ' pop' : '') + '">' + (i === popIdx ? '<span class="badge beta pop-tag">پرفروش</span>' : '') +
        '<div><h3>' + esc(p.name) + '</h3><p style="font-size:14px">' + esc(p.tagline || '') + '</p></div>' +
        '<div class="price">' + fa(price) + ' <small>دالر</small></div><div class="af">حدود ' + fa(Math.round(price * rate / 10) * 10, 0) + ' افغانی</div>' +
        '<ul>' + li + '</ul><button class="btn' + (i === popIdx ? '' : ' ghost') + '" data-plan="' + esc(p.id) + '">' + ic('wa') + 'سفارش در واتساپ</button></div>';
    }).join('');
    $('#terms').innerHTML = (cfg.terms || []).map(function (t) { return '<div class="row">' + ic('info') + '<span>' + esc(t) + '</span></div>'; }).join('');
    observe($('#planList'));
    $('#planList').__cfg = cfg;
  }
  function orderPlan(id) {
    var cfg = $('#planList').__cfg || FALLBACK, p = (cfg.plans || []).filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var price = +(mode === 'online' ? p.price_online : p.price_offline);
    var msg = 'سلام اپیکس، می‌خواهم اشتراکِ اپیکس استور منیجر را بخرم.\nنسخه: ' + p.name + ' — ' + (mode === 'online' ? 'آنلاین' : 'آفلاین') + '\nقیمت: ' + price + ' دالر\nلطفاً روشِ پرداخت و فعال‌سازی را بفرستید.';
    dlg('<h3>سفارشِ نسخهٔ ' + esc(p.name) + '</h3><p style="white-space:pre-line">' + esc(msg) + '</p><div class="row wrapx"><a class="btn wa" target="_blank" rel="noopener" href="' + wa(msg) + '" data-log="plan:' + esc(p.id) + '">' + ic('wa') + 'ارسال در واتساپ</a><a class="btn ghost" href="mailto:' + S.mail + '?subject=' + encodeURIComponent('سفارش اشتراک APEX') + '&body=' + encodeURIComponent(msg) + '">' + ic('mail') + 'ارسال با ایمیل</a></div><p class="note">پس از هماهنگیِ پرداخت، کدِ فعال‌سازی برایتان فرستاده می‌شود.</p>');
  }

  /* ───────── آکادمی و تیم ───────── */
  function renderAcademy() {
    var eps = [['پمپ استیشن', 'ثبت بل فروش تیل', '۱'], ['پمپ استیشن', 'بل خرید و برگشت', '۲'], ['پمپ استیشن', 'خرید نسیه و نقد', '۳'], ['استور منیجر', 'از نصب تا اولین فروش', '—'], ['اپیکس خون‌یار', 'ثبت‌نام و ثبت درخواست خون', '—'], ['آیفون', 'نصب اپیکس خون‌یار روی آیفون', '—']];
    $('#acad').innerHTML = eps.map(function (e) {
      return '<div class="card ep reveal"><div class="thumb">' + ic('play') + '<span>به‌زودی</span></div><b>' + esc(e[1]) + '</b><div class="muted" style="font-size:13px">سلسلهٔ آموزشیِ ' + esc(e[0]) + (e[2] !== '—' ? ' · قسمت ' + e[2] : '') + '</div></div>';
    }).join('') + '<div class="card ep reveal" style="align-content:center"><b>ویدیوی آموزشیِ بخشِ خاصی می‌خواهید؟</b><p style="font-size:14px">بخشِ مورد نظر را بگویید تا در سلسلهٔ آموزشی اضافه شود.</p><button class="btn ghost sm" data-wa="سلام اپیکس، برای این بخش ویدیوی آموزشی می‌خواهم: " data-topic="academy">' + ic('wa') + 'درخواست آموزش</button></div>';
    var roles = [['مدیریت', 'رهبری و برنامه‌ریزی'], ['تیم برنامه‌نویسی', 'ساختِ اپلیکیشن‌ها'], ['طراحی و تجربهٔ کاربر', 'ساده و زیبا'], ['پشتیبانی و آموزش', 'همیشه در کنار شما'], ['فروش و نمایندگی', 'ولایات افغانستان']];
    $('#teamGrid').innerHTML = roles.map(function (r) { return '<div class="card member reveal"><div class="av">' + ic('users') + '</div><b>' + r[0] + '</b><span class="muted" style="font-size:13px">' + r[1] + '</span><span class="badge soon">معرفی به‌زودی</span></div>'; }).join('');
    observe($('#acad')); observe($('#teamGrid'));
  }

  /* ───────── دمو ۱: بل ───────── */
  var items = [['شکر ۵۰ کیلو', 2, 3200], ['روغن ۵ لیتر', 3, 1450], ['برنج سیلا ۲۵ کیلو', 1, 2900]];
  function bRender() {
    $('#bItems').innerHTML = items.map(function (it, i) {
      return '<div class="item"><input class="in" data-k="0" data-x="' + i + '" value="' + esc(it[0]) + '" aria-label="نام جنس"><input class="in" type="number" min="0" data-k="1" data-x="' + i + '" value="' + it[1] + '" aria-label="تعداد" inputmode="decimal"><input class="in" type="number" min="0" data-k="2" data-x="' + i + '" value="' + it[2] + '" aria-label="قیمت" inputmode="decimal"><button type="button" data-rm="' + i + '" aria-label="حذف">' + ic('x') + '</button></div>';
    }).join('');
    bOut();
  }
  function bOut() {
    var cur = $('#bCur').value, sym = cur === 'USD' ? '$' : '؋', sub = 0;
    var rows = items.map(function (it, i) { var t = (+it[1] || 0) * (+it[2] || 0); sub += t; return '<tr><td>' + fa(i + 1) + '</td><td>' + esc(it[0]) + '</td><td>' + fa(it[1]) + '</td><td>' + fa(it[2]) + '</td><td>' + fa(t) + '</td></tr>'; }).join('');
    var disc = Math.min(+$('#bDisc').value || 0, sub), tot = sub - disc, pv = $('#bPaid').value, paid = pv === '' ? tot : Math.min(+pv || 0, tot), due = tot - paid;
    var d = new Date(), num = 'F-' + String(1000 + (d.getMinutes() * 7 + d.getSeconds()) % 9000);
    var date = ''; try { date = d.toLocaleDateString('fa-AF-u-ca-persian', { year: 'numeric', month: 'long', day: 'numeric' }); } catch (e) { date = d.toLocaleDateString(); }
    $('#bOut').innerHTML = '<h4>' + esc($('#bShop').value || 'فروشگاه') + '</h4><div class="s">بل ' + esc($('#bType').value) + ' · ' + num + ' · ' + date + '</div><div style="margin-top:8px;font-size:13px">مشتری: <b>' + esc($('#bCust').value || 'نقدی') + '</b></div>' +
      '<table><thead><tr><th>#</th><th>جنس</th><th>تعداد</th><th>قیمت</th><th>جمع</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="tot"><span>جمع کل</span><b>' + fa(sub) + ' ' + sym + '</b></div>' + (disc ? '<div class="tot"><span>تخفیف</span><b>' + fa(disc) + ' ' + sym + '</b></div>' : '') +
      '<div class="tot big"><span>قابل پرداخت</span><span>' + fa(tot) + ' ' + sym + '</span></div><div class="tot"><span>پرداخت‌شده</span><b>' + fa(paid) + ' ' + sym + '</b></div>' +
      (due > 0 ? '<div class="tot" style="color:#b91c1c"><span>باقی (قرض بر مشتری)</span><b>' + fa(due) + ' ' + sym + '</b></div>' : '') +
      '<div class="s" style="margin-top:10px">در اپیکس، فقط مبلغِ واقعاً پرداخت‌شده در خزانه ثبت می‌شود و باقی به حسابِ مشتری می‌رود.</div><div class="s">ساخته‌شده با APEX Store Manager</div>';
  }
  function printHtml(title, inner, css) {
    var w = window.open('', '_blank', 'width=420,height=640'); if (!w) { toast('اجازهٔ باز شدنِ پنجره را بدهید'); return; }
    w.document.write('<!doctype html><html dir="rtl" lang="fa"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font-family:Tahoma,sans-serif;margin:12px;color:#111}table{width:100%;border-collapse:collapse}th,td{padding:5px 3px;border-bottom:1px dashed #bbb;text-align:right;font-size:13px}h4{text-align:center;margin:0}.s{text-align:center;color:#555;font-size:11px}.tot{display:flex;justify-content:space-between;padding:3px 0}.big{font-weight:900;border-top:2px solid #111;margin-top:5px;padding-top:6px}' + (css || '') + '</style></head><body>' + inner + '<script>onload=function(){setTimeout(function(){print()},250)}<\/script></body></html>');
    w.document.close();
  }

  /* ───────── دمو ۲: بارکد (همان الگوریتمِ اپیکس) ───────── */
  var C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
  function c128Codes(s) {
    // B برای متن؛ C برای رقم‌های جفت (فشرده‌تر) — مثلِ اپیکس
    var codes = [], i = 0, set;
    var allDigits = /^\d+$/.test(s) && s.length % 2 === 0 && s.length >= 4;
    if (allDigits) { set = 'C'; codes.push(105); for (; i < s.length; i += 2) codes.push(+s.substr(i, 2)); }
    else { set = 'B'; codes.push(104); for (; i < s.length; i++) { var c = s.charCodeAt(i); if (c < 32 || c > 126) c = 63; codes.push(c - 32); } }
    var sum = codes[0]; for (var k = 1; k < codes.length; k++) sum += codes[k] * k;
    codes.push(sum % 103); codes.push(106); return codes;
  }
  function c128Modules(s) { return c128Codes(s).map(function (c) { return C128[c]; }).join(''); }
  var EL = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  var EPAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  function eanCheck(s12) { var sum = 0; for (var i = 0; i < 12; i++) sum += (+s12[i]) * (i % 2 ? 3 : 1); return (10 - sum % 10) % 10; }
  function eanBits(code) {
    var f = +code[0], par = EPAR[f], b = '101';
    for (var i = 1; i <= 6; i++) { var L = EL[+code[i]]; b += par[i - 1] === 'L' ? L : L.split('').map(function (x) { return x === '1' ? '0' : '1'; }).reverse().join(''); }
    b += '01010';
    for (var j = 7; j <= 12; j++) b += EL[+code[j]].split('').map(function (x) { return x === '1' ? '0' : '1'; }).join('');
    return b + '101';
  }
  function newInternal() { var s = String(20 + Math.floor(Math.random() * 10)); while (s.length < 12) s += Math.floor(Math.random() * 10); return s + eanCheck(s); }
  function barSvg(kind, code, mw, h) {
    var bits = '', guards = null;
    if (kind === 'ean13') { bits = eanBits(code); guards = [[0, 3], [45, 50], [92, 95]]; }
    else { var mods = c128Modules(code), bar = true; mods.split('').forEach(function (w) { for (var n = 0; n < +w; n++) bits += bar ? '1' : '0'; bar = !bar; }); }
    var q = 10 * mw, W = bits.length * mw + q * 2, th = h + 18, rects = '';
    for (var i = 0; i < bits.length; i++) {
      if (bits[i] !== '1') continue;
      var j = i; while (j + 1 < bits.length && bits[j + 1] === '1') j++;
      var g = guards && guards.some(function (r) { return i >= r[0] && i < r[1]; });
      rects += '<rect x="' + (q + i * mw) + '" y="0" width="' + ((j - i + 1) * mw) + '" height="' + (g ? h + 8 : h) + '"/>';
      i = j;
    }
    var txt = kind === 'ean13' ? code[0] + '  ' + code.substr(1, 6) + '  ' + code.substr(7) : code;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + th + '" viewBox="0 0 ' + W + ' ' + th + '"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">' + rects + '</g><text x="' + (W / 2) + '" y="' + (th - 2) + '" font-family="monospace" font-size="13" text-anchor="middle" fill="#000">' + esc(txt) + '</text></svg>';
  }
  function lRender() {
    var kind = $('#lType').value, raw = ($('#lCode').value || '').trim(), code, info;
    if (kind === 'ean13') {
      var dg = raw.replace(/\D/g, '');
      if (!dg) { if (!$('#lCode').__auto) $('#lCode').__auto = newInternal(); code = $('#lCode').__auto; info = 'کدِ داخلیِ تولیدشده (پیشوند ' + fa(code.substr(0, 2), 0) + ')'; }
      else if (dg.length === 12) { code = dg + eanCheck(dg); info = 'رقمِ کنترل خودکار اضافه شد: ' + code[12]; }
      else if (dg.length === 13) { code = dg; info = eanCheck(dg.substr(0, 12)) === +dg[12] ? 'رقمِ کنترل درست است ✓' : 'رقمِ کنترل نادرست است؛ درستش ' + eanCheck(dg.substr(0, 12)) + ' است'; if (eanCheck(dg.substr(0, 12)) !== +dg[12]) code = dg.substr(0, 12) + eanCheck(dg.substr(0, 12)); }
      else { code = $('#lCode').__auto || ($('#lCode').__auto = newInternal()); info = 'EAN-13 باید ۱۲ یا ۱۳ رقم باشد'; }
    } else { code = raw || 'APX-' + ($('#lCode').__auto || newInternal()).substr(0, 8); info = 'CODE 128 حروف و ارقامِ انگلیسی را می‌پذیرد'; }
    var mw = +$('#lW').value, h = +$('#lH').value, sz = $('#lSize').value.split('x');
    var svg = barSvg(kind, code, mw, h);
    $('#lOut').style.width = Math.min(380, +sz[0] * 6.4) + 'px';
    $('#lOut').innerHTML = '<div class="nm">' + esc($('#lName').value) + '</div>' + svg + '<div class="pr">' + fa($('#lPrice').value) + ' ؋</div>';
    $('#lInfo').textContent = info + ' · لیبل ' + sz[0] + '×' + sz[1] + ' mm';
    $('#lOut').__print = { svg: svg, sz: sz };
  }

  /* ───────── دمو ۳: مفاد با چند ارز ───────── */
  function fxCalc(rate) { var q = +$('#fQty').value || 0, cost = q * (+$('#fBuy').value || 0), sell = q * (+$('#fSell').value || 0); return { profitAfn: sell - cost * rate, cost: cost, sell: sell }; }
  function fRender() {
    var rate = +$('#fRate').value, r = fxCalc(rate), r0 = fxCalc(+$('#fRate0').value || rate);
    $('#fRateV').textContent = fa(rate) + ' افغانی';
    $('#fRes').innerHTML = '<span class="' + (r.profitAfn >= 0 ? 'pos' : 'neg') + '">' + (r.profitAfn >= 0 ? '' : '−') + fa(Math.abs(r.profitAfn), 0) + ' افغانی</span>';
    $('#fSub').innerHTML = 'فروش ' + fa(r.sell, 0) + ' ؋ · قیمت تمام‌شده ' + fa(r.cost) + ' $ (' + fa(r.cost * rate, 0) + ' ؋)<br>در مقایسه با نرخِ روزِ خرید: ' + (r.profitAfn - r0.profitAfn >= 0 ? '+' : '−') + fa(Math.abs(r.profitAfn - r0.profitAfn), 0) + ' ؋';
    var xs = [], min = 60, max = 80, W = 400, H = 160, pts = [], lo = Infinity, hi = -Infinity;
    for (var x = min; x <= max; x += 1) { var v = fxCalc(x).profitAfn; xs.push([x, v]); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    lo = Math.min(lo, 0); hi = Math.max(hi, 0); var span = (hi - lo) || 1;
    var X = function (x) { return W - 20 - (x - min) / (max - min) * (W - 40); }, Y = function (v) { return 10 + (hi - v) / span * (H - 30); };
    xs.forEach(function (p) { pts.push(X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)); });
    $('#fChart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '"><line x1="20" x2="' + (W - 20) + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="currentColor" opacity=".25" stroke-dasharray="4 4"/><polyline points="' + pts.join(' ') + '" fill="none" stroke="#60a5fa" stroke-width="3"/><circle cx="' + X(rate) + '" cy="' + Y(r.profitAfn) + '" r="6" fill="' + (r.profitAfn >= 0 ? '#34d399' : '#f43f5e') + '"/><text x="' + (W - 20) + '" y="' + (H - 2) + '" font-size="11" fill="currentColor" opacity=".6" text-anchor="end">نرخ ' + fa(min) + '</text><text x="20" y="' + (H - 2) + '" font-size="11" fill="currentColor" opacity=".6">نرخ ' + fa(max) + '</text></svg>';
  }

  /* ───────── دمو ۴: تیل ───────── */
  function uRender() {
    var a = +$('#uA').value || 0, b = +$('#uB').value || 0, t = +$('#uT').value || 0, rate = +$('#uRate').value || 0, credit = +$('#uC').value || 0;
    if (b < a) { $('#uRes').innerHTML = '<span class="neg">میترِ ختم کمتر از آغاز است</span>'; $('#uSub').textContent = ''; $('#uBars').innerHTML = ''; return; }
    var lit = Math.max(0, b - a - t), amt = lit * rate, cash = Math.max(0, amt - credit);
    $('#uRes').innerHTML = fa(lit) + ' لیتر ' + esc($('#uType').value) + ' · ' + fa(amt, 0) + ' ؋';
    $('#uSub').innerHTML = 'تفاوتِ میتر ' + fa(b - a) + ' لیتر، منهای تیلِ آزمایشی ' + fa(t) + ' لیتر.<br>نقدِ قابل تسلیمی به خزانه: <b class="pos">' + fa(cash, 0) + ' ؋</b> · قرض: ' + fa(Math.min(credit, amt), 0) + ' ؋';
    var tot = amt || 1;
    $('#uBars').innerHTML = '<i style="height:100%;animation:none" title="کل"></i><i style="height:' + (cash / tot * 100) + '%;background:linear-gradient(#34d399,#059669);animation:none" title="نقد"></i><i style="height:' + (Math.min(credit, amt) / tot * 100) + '%;background:linear-gradient(#fbbf24,#d97706);animation:none" title="قرض"></i>';
  }

  /* ───────── راهنمای آیفون ───────── */
  function iosGuide(id) {
    var a = byId(id) || {}, url = a.id === 'bloodbank' ? new URL(webOf(a), location.href).href : '';
    dlg('<h3>نصب ' + esc(a.name_fa || 'اپیکس') + ' روی آیفون</h3><ol class="steps"><li>لینک را در مرورگرِ <b>Safari</b> باز کنید (نه کروم).</li><li>دکمهٔ «اشتراک» ' + ic('share') + ' را در پایینِ صفحه بزنید.</li><li>گزینهٔ <b>Add to Home Screen</b> (افزودن به صفحهٔ اصلی) را انتخاب کنید.</li><li>«Add» را بزنید؛ آیکن روی صفحهٔ گوشی می‌آید.</li><li>از همان آیکن باز کنید و در «حسابِ من»، خبرداری را روشن کنید.</li></ol>' +
      (url ? '<div class="row wrapx"><a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener">' + ic('web') + 'باز کردن لینک</a><button class="btn ghost" data-copy="' + esc(url) + '">کاپی لینک</button></div>' : '') + '<p class="note">خبرداری روی آیفون از iOS نسخهٔ ۱۶٫۴ به بالا و فقط وقتی از آیکنِ صفحهٔ اصلی باز شود کار می‌کند.</p>');
  }

  /* ───────── شمارنده‌ها و نمایش ───────── */
  function count(el, n) { if (!el) return; var s = 0, st = performance.now(); (function f(t) { var k = Math.min(1, (t - st) / 900); el.textContent = fa(Math.round(n * k), 0); if (k < 1) requestAnimationFrame(f); })(st); }
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' }) : null;
  function observe(root) { $$('.reveal:not(.in)', root).forEach(function (e) { if (io) io.observe(e); else e.classList.add('in'); }); }

  /* ───────── رویدادها ───────── */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-wa],[data-plan],[data-soon],[data-soonp],[data-demo],[data-share],[data-ios],[data-dl],[data-pick],[data-copy],[data-rm],[data-d],[data-m],[data-log],[data-dlog]');
    if (!t) return;
    var d = t.dataset;
    if (d.wa != null) { e.preventDefault(); openWA(d.wa, d.topic); }
    else if (d.plan) orderPlan(d.plan);
    else if (d.soon) { var a = byId(d.soon) || {}; dlg('<h3>' + esc(a.name_fa) + ' — ' + (a.status === 'dev' ? 'در حال ساخت' : 'به‌زودی') + '</h3><p>' + esc(a.description || 'این اپلیکیشن به‌زودی منتشر می‌شود.') + '</p><p>این اپلیکیشن ' + (a.status === 'dev' ? 'در حال ساخت است' : 'به‌زودی منتشر می‌شود') + '. اگر می‌خواهید همان روزِ انتشار خبر شوید یا نیازِ خاصی دارید، برای ما پیام بفرستید.</p><button class="btn wa" data-wa="' + esc('سلام اپیکس، وقتی «' + a.name_fa + '» آماده شد مرا خبر کنید.') + '" data-topic="notify:' + esc(a.id) + '">' + ic('wa') + 'خبرم کنید</button>'); }
    else if (d.soonp) { var sp = d.soonp.split(':'), ap = byId(sp[0]) || {}; dlg('<h3>' + esc(ap.name_fa) + ' برای ' + PL[sp[1]][1] + '</h3><p>نسخهٔ این دستگاه در حالِ آماده‌سازی است و به‌محضِ انتشار، همین‌جا قابلِ دانلود می‌شود.</p><button class="btn wa" data-wa="' + esc('سلام اپیکس، نسخهٔ ' + PL[sp[1]][1] + 'ِ «' + ap.name_fa + '» را می‌خواهم.') + '" data-topic="notify-platform">' + ic('wa') + 'خبرم کنید</button>'); }
    else if (d.demo) { var am = byId(d.demo) || {}; openWA('سلام اپیکس، برای «' + am.name_fa + '» درخواستِ نمایش (دمو) و معلومات قیمت دارم.', 'demo', am.id); }
    else if (d.share) { var as = byId(d.share) || {}, link = location.href.split('#')[0] + '#download', txt = as.name_fa + ' — ' + (as.tagline || '') + '\n' + link; if (navigator.share) navigator.share({ title: as.name_fa, text: txt, url: link }).catch(function () {}); else window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener'); }
    else if (d.ios) iosGuide(d.ios);
    else if (d.dl) { dlSel = d.dl; renderDl(); }
    else if (d.pick) { dlSel = d.pick; renderDl(); }
    else if (d.copy) { e.preventDefault(); (navigator.clipboard ? navigator.clipboard.writeText(d.copy) : Promise.reject()).then(function () { toast('لینک کاپی شد'); }).catch(function () { prompt('لینک:', d.copy); }); }
    else if (d.rm) { items.splice(+d.rm, 1); bRender(); }
    else if (d.d) { $$('#demoTabs .chip').forEach(function (b) { b.classList.toggle('on', b === t); }); $$('.demo').forEach(function (x) { x.classList.toggle('on', x.id === 'd-' + d.d); }); }
    else if (d.m) { mode = d.m; renderPlans(); }
    else if (d.log) logq(d.log, null);
    else if (d.dlog) { var q = d.dlog.split(':'); logq('download:' + q[1], q[0], 'download'); }
  });
  function bindDemo() {
    $('#bItems').addEventListener('input', function (e) { var x = e.target.dataset.x; if (x == null) return; items[+x][+e.target.dataset.k] = e.target.dataset.k === '0' ? e.target.value : e.target.value; bOut(); });
    ['#bShop', '#bCust', '#bCur', '#bDisc', '#bPaid', '#bType'].forEach(function (q) { $(q).addEventListener('input', bOut); });
    $('#bAdd').onclick = function () { items.push(['جنس تازه', 1, 100]); bRender(); var l = $$('#bItems .item'); l[l.length - 1].querySelector('input').select(); };
    $('#bPrint').onclick = function () { printHtml('بل', $('#bOut').innerHTML); };
    ['#lName', '#lType', '#lCode', '#lPrice', '#lSize', '#lW', '#lH'].forEach(function (q) { $(q).addEventListener('input', lRender); });
    $('#lNew').onclick = function () { $('#lCode').value = ''; $('#lCode').__auto = newInternal(); lRender(); };
    $('#lPrint').onclick = function () { var p = $('#lOut').__print; printHtml('لیبل', '<div style="width:' + p.sz[0] + 'mm;height:' + p.sz[1] + 'mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1mm;text-align:center"><b style="font-size:10pt">' + esc($('#lName').value) + '</b>' + p.svg.replace('<svg ', '<svg style="max-width:96%;height:auto" ') + '<b style="font-size:12pt">' + fa($('#lPrice').value) + ' ؋</b></div>', '@page{size:' + p.sz[0] + 'mm ' + p.sz[1] + 'mm;margin:0}body{margin:0}'); };
    ['#fQty', '#fBuy', '#fSell', '#fRate0', '#fRate'].forEach(function (q) { $(q).addEventListener('input', fRender); });
    ['#uType', '#uRate', '#uA', '#uB', '#uT', '#uC'].forEach(function (q) { $(q).addEventListener('input', uRender); });
    bRender(); lRender(); fRender(); uRender();
  }
  function bindContact() {
    var T = { buy: 'خرید اشتراک', demo: 'درخواست نمایش (دمو)', support: 'پشتیبانی', train: 'آموزش', custom: 'نرم‌افزار سفارشی', partner: 'همکاری و نمایندگی' };
    function msg() {
      var a = byId($('#cApp').value), n = $('#cName').value.trim(), c = $('#cCity').value.trim(), m = $('#cMsg').value.trim();
      return 'سلام اپیکس،\nموضوع: ' + T[$('#cTopic').value] + (a ? '\nاپلیکیشن: ' + a.name_fa : '') + (n ? '\nنام: ' + n : '') + (c ? '\nشهر: ' + c : '') + (m ? '\n' + m : '');
    }
    $('#cForm').addEventListener('submit', function (e) { e.preventDefault(); openWA(msg(), 'contact:' + $('#cTopic').value, $('#cApp').value || null); });
    $('#cMail').onclick = function () { logq('contact:' + $('#cTopic').value, $('#cApp').value || null, 'email'); location.href = 'mailto:' + S.mail + '?subject=' + encodeURIComponent('APEX — ' + T[$('#cTopic').value]) + '&body=' + encodeURIComponent(msg()); };
  }
  function theme(light) { document.body.classList.toggle('light', light); $('#theme').innerHTML = ic(light ? 'moon' : 'sun'); try { localStorage.setItem('apxTheme', light ? 'l' : 'd'); } catch (e) {} }
  function boot() {
    paintIcons(document);
    var saved = ''; try { saved = localStorage.getItem('apxTheme') || ''; } catch (e) {}
    theme(saved === 'l');
    $('#theme').onclick = function () { theme(!document.body.classList.contains('light')); };
    $('#burger').innerHTML = ic('menu');
    $('#burger').onclick = function () { var o = $('#nav').classList.toggle('open'); this.setAttribute('aria-expanded', o); };
    $$('#nav a').forEach(function (a) { a.addEventListener('click', function () { $('#nav').classList.remove('open'); }); });
    var hdr = $('#hdr'); addEventListener('scroll', function () { hdr.classList.toggle('scrolled', scrollY > 10); }, { passive: true });
    $('#yr').textContent = new Date().getFullYear();
    $$('[data-tick]').forEach(function (e) { count(e, +e.getAttribute('data-tick')); });
    // نشانهٔ بخشِ فعال در منو
    if (io) { var so = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) $$('#nav a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id); }); }); }, { rootMargin: '-45% 0px -50% 0px' }); $$('main section[id]').forEach(function (s) { so.observe(s); }); }
    if (location.hash === '#dl-unavailable') { toast('این فایل هنوز آماده نیست؛ کمی بعد دوباره امتحان کنید'); history.replaceState(null, '', location.pathname + '#download'); }
    observe(document); bindDemo(); bindContact(); renderAcademy(); renderPlans();
    load().then(function () { renderApps(); renderDl(); renderPlans(); }).catch(function () { renderApps(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
