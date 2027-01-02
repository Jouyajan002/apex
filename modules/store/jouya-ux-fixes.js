/**
 * jouya-ux-fixes.js — بهبودهای رابطِ کاربری (افزودنی و غیرمخرب)
 * =============================================================================
 * این فایل «هیچ منطقِ موجودی را تغییر نمی‌دهد». فقط سه رفتارِ خواسته‌شده را به‌صورتِ
 * لایهٔ افزودنی و با رویدادهای capture روی document می‌نشاند، تا script.js و بقیهٔ
 * فایل‌ها «بایت‌به‌بایت» دست‌نخورده بمانند. بعد از همهٔ اسکریپت‌ها بارگذاری می‌شود.
 *
 *   (b) دیالوگِ تاییدِ «خروج از فرم» — هنگامِ زدنِ دکمهٔ بازگشت در فرم‌های
 *       فروش/خرید/دریافت/پرداختِ فوری، مصرفِ جدید و همهٔ فرم‌های دیگر، دقیقاً با
 *       همان دیالوگِ استایل‌دارِ برنامه (showStyledConfirm / #confirmModal) می‌پرسد.
 *
 *   (c) پاک‌شدنِ خودکارِ فیلدهای عددیِ «۰» در موبایل — در فرم‌ها، با نخستین کلیک/فوکوس
 *       روی یک فیلدِ عددی که مقدارش «۰» است، صفر پاک می‌شود تا کاربر مستقیم عدد را
 *       بنویسد. فیلدهایی که مقدارِ واقعیِ ذخیره‌شده دارند (غیرصفر) هرگز خودکار پاک
 *       نمی‌شوند؛ یعنی حالتِ ویرایش کاملاً دستی می‌ماند. اگر کاربر چیزی ننویسد و
 *       بیرون بزند، «۰» برمی‌گردد تا محاسبات نشکند.
 *
 *   (d) بروزرسانیِ زندهٔ گزارش‌ها هنگامِ تغییرِ نرخِ ارز — وقتی نرخی ثبت/ویرایش/حذف
 *       شود، رویدادِ 'jouya:rates-changed' شنیده می‌شود و داده‌های مشتق دوباره ساخته
 *       و گزارشِ باز/داشبورد تازه می‌شوند (سود دسته‌ها، ردیفِ سود و زیان، ضرر/سودِ
 *       تسعیرِ ارزی و… بر اساسِ نرخِ تازه).
 * =============================================================================
 */
(function () {
    'use strict';

    // ── نشانهٔ محیطِ اجرا برای CSS: روی اپِ اندروید (Capacitor) صفتِ data-jruntime=android
    //    روی <html> گذاشته می‌شود تا قواعدِ ظاهریِ مخصوصِ اندروید (مثلِ کوچک‌تر کردنِ محتوای
    //    پاپ‌آپِ مرتب‌سازی/فیلتر) فقط در اپِ اندروید اعمال شوند. هیچ منطقی تغییر نمی‌کند و اگر
    //    قبلاً «tauri» ست شده باشد دست نمی‌خورد. ───────────────────────────────────────────
    try {
        var _isAndroidApp = false;
        try {
            var _C = window.Capacitor;
            if (_C) {
                var _p = (typeof _C.getPlatform === 'function') ? _C.getPlatform() : (_C.platform || '');
                if (_p === 'android') _isAndroidApp = true;
            }
            if (window.__JOUYA_RUNTIME === 'android') _isAndroidApp = true;
        } catch (e) {}
        if (_isAndroidApp && document.documentElement && !document.documentElement.getAttribute('data-jruntime')) {
            document.documentElement.setAttribute('data-jruntime', 'android');
        }
    } catch (e) {}

    // ── بخش‌هایی که «فرمِ ورودِ داده» هستند؛ خروج از این‌ها تایید می‌خواهد ──────────
    var FORM_SECTIONS = {
        'sales-form': 1, 'purchase-form': 1, 'receipt-form': 1, 'payment-form': 1,
        'expense-form': 1, 'person-form': 1, 'product-form': 1, 'service-form': 1,
        'employee-form': 1, 'sale-return-form': 1, 'purchase-return-form': 1,
        'proforma-order-form': 1, 'cashbox-form': 1,
        'cashbox-transfer-form-section': 1, 'cashbox-deposit-form-section': 1,
        'cashbox-withdraw-form-section': 1, 'currency-convert-form': 1,
        'product-adj-form': 1, 'emp-overtime-form': 1,
        'apx-partner-form': 1   // (2.1.20) فورمِ شریک هم مثلِ دیگر فورم‌ها پیش از خروج می‌پرسد
    };

    function activeFormSectionId() {
        try {
            for (var id in FORM_SECTIONS) {
                if (!FORM_SECTIONS.hasOwnProperty(id)) continue;
                var el = document.getElementById(id);
                if (el && el.classList && el.classList.contains('active')) return id;
            }
        } catch (e) {}
        return null;
    }

    // ══════════════════════════════════════════════════════════════════════════
    //  (b) تاییدِ خروج از فرم
    // ══════════════════════════════════════════════════════════════════════════
    function askLeave(onYes) {
        var title = 'خروج از فرم';
        var msg   = 'آیا از خروج از این فرم اطمینان دارید؟\nاطلاعاتی که ذخیره نکرده‌اید از بین می‌رود.';
        if (typeof window.showStyledConfirm === 'function') {
            window.showStyledConfirm(title, msg, onYes);
        } else if (window.confirm(msg.replace(/\n/g, ' '))) {
            onYes();
        }
    }

    // روی کلیکِ دکمهٔ بازگشت (و back سخت‌افزاریِ اندروید که همین دکمه را کلیک می‌کند)
    document.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.btn-back-header') : null;
        if (!btn) return;
        // بارِ دوم (پس از تایید) بگذار عبور کند
        if (btn.getAttribute('data-jq-back-ok') === '1') { btn.removeAttribute('data-jq-back-ok'); return; }
        // فقط وقتی روی یک بخشِ «فرم» هستیم
        if (!activeFormSectionId()) return;

        e.preventDefault();
        e.stopImmediatePropagation();
        askLeave(function () {
            try { btn.setAttribute('data-jq-back-ok', '1'); btn.click(); } catch (err) {}
        });
    }, true); // فازِ capture تا پیش از onclickِ درون‌خطیِ دکمه اجرا شود

    // ══════════════════════════════════════════════════════════════════════════
    //  (c) پاک‌شدنِ خودکارِ فیلدِ عددیِ «صفر» در موبایل
    // ══════════════════════════════════════════════════════════════════════════
    function isMobileLike() {
        try {
            if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function'
                && window.Capacitor.isNativePlatform()) return true;
        } catch (e) {}
        try { if ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0) return true; } catch (e) {}
        try { if ((window.innerWidth || 0) <= 768) return true; } catch (e) {}
        return false;
    }

    // «صفر» به هر شکل (لاتین/فارسی/عربی، با یا بدون اعشار)
    function isZeroLike(v) {
        var s = String(v == null ? '' : v).trim();
        if (s === '') return false;                 // خالی را دست نمی‌زنیم
        // ارقامِ فارسی/عربی → لاتین
        s = s.replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
             .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
             .replace(/[,٬\s]/g, '').replace(/٫/g, '.');
        return /^0+(\.0+)?$/.test(s);
    }

    function isNumericField(el) {
        if (!el || el.tagName !== 'INPUT') return false;
        if (el.disabled || el.readOnly) return false;
        var t = (el.getAttribute('type') || 'text').toLowerCase();
        if (t === 'number') return true;
        var im = (el.getAttribute('inputmode') || '').toLowerCase();
        if (im === 'numeric' || im === 'decimal') return true;
        // فیلدهای عددیِ شناخته‌شده‌ای که type=text دارند ولی مقدارشان عدد است
        if (el.classList && (el.classList.contains('num-input') || el.classList.contains('price-input'))) return true;
        return false;
    }

    document.addEventListener('focusin', function (e) {
        if (!isMobileLike()) return;
        var el = e.target;
        if (!isNumericField(el)) return;
        if (!activeFormSectionId()) return;             // فقط داخلِ فرم‌ها
        if (el.getAttribute('data-jq-touched') === '1') return; // قبلاً دست‌خورده
        if (isZeroLike(el.value)) {
            el.setAttribute('data-jq-cleared', '1');
            el.value = '';
            // برای اینکه جای‌نما درست بیفتد
            try { el.setSelectionRange(0, 0); } catch (err) {}
        }
    }, true);

    // وقتی کاربر عدد نوشت، دیگر «دست‌خورده» است و خودکار پاک نمی‌شود
    document.addEventListener('input', function (e) {
        var el = e.target;
        if (!isNumericField(el)) return;
        if (String(el.value || '').trim() !== '') {
            el.setAttribute('data-jq-touched', '1');
            el.removeAttribute('data-jq-cleared');
        }
    }, true);

    // اگر فیلدِ پاک‌شده را خالی رها کرد، «۰» برگردد تا محاسبات نشکند
    document.addEventListener('focusout', function (e) {
        var el = e.target;
        if (!isNumericField(el)) return;
        if (el.getAttribute('data-jq-cleared') === '1' && String(el.value || '').trim() === '') {
            el.value = '0';
            el.removeAttribute('data-jq-cleared');
            try {
                // تا هر شنوندهٔ محاسباتیِ موجود مقدارِ بازگشته را ببیند
                el.dispatchEvent(new Event('input', { bubbles: true }));
            } catch (err) {}
        }
    }, true);

    // ══════════════════════════════════════════════════════════════════════════
    //  (d) بروزرسانیِ زندهٔ گزارش‌ها با تغییرِ نرخِ ارز
    // ══════════════════════════════════════════════════════════════════════════
    var _ratesT = null;
    function refreshAfterRates() {
        // کشِ FIFO/سود دوباره ساخته می‌شود (امضاء شاملِ نرخ‌هاست؛ rebuild کش را باطل می‌کند)
        try { if (typeof window.rebuildAllDerivedData === 'function') window.rebuildAllDerivedData(); } catch (e) {}
        // گزارشِ بازِ فعلی دوباره اجرا شود (سود دسته‌ها/سود و زیان/تسعیر ارزی)
        try { if (typeof window._rpRerunLast === 'function') window._rpRerunLast(); } catch (e) {}
        try { if (typeof window._rpInvalidateCashboxCache === 'function') window._rpInvalidateCashboxCache(); } catch (e) {}
        // داشبورد و کارت‌ها
        try { if (typeof window.loadDashboard === 'function') window.loadDashboard(); } catch (e) {}
        try { if (typeof window.updateDashboardCards === 'function') window.updateDashboardCards(); } catch (e) {}
    }
    window.addEventListener('jouya:rates-changed', function () {
        if (_ratesT) clearTimeout(_ratesT);
        _ratesT = setTimeout(refreshAfterRates, 160);
    });

    // اگر اپ هنگامِ بارگذاری این فایل آماده بود، چیزی لازم نیست؛ همه‌چیز رویدادمحور است.
})();

// ============================================================================
//  (APEX) بارکدخوان در بلِ فروش و بلِ خرید
//  ----------------------------------------------------------------------------
//  بارکدخوان مثلِ کیبورد، حروفِ کد را پشتِ‌سرِ‌هم و خیلی سریع تایپ می‌کند و در آخر Enter (یا Tab)
//  می‌زند. این بخش همان «تایپِ سریع» را می‌شناسد و:
//    • اگر همان جنس قبلاً در بل باشد → یک عدد به «تعدادِ» همان سطر اضافه می‌شود؛
//    • اگر جنسِ تازه باشد → دقیقاً مثلِ حالتِ عادی در سطرِ خالیِ بعدی ثبت می‌شود
//      (همان handleProductSearchKey؛ قیمت، واحد و سطرِ خالیِ تازه مثلِ قبل).
//  حروفِ کد که در هر فیلدی تایپ شده باشند به مقدارِ قبلی برگردانده می‌شوند.
//  اگر کدِ خوانده‌شده با کد/بارکدِ هیچ جنسی دقیقاً یکی نباشد، هیچ کاری نمی‌شود و همه‌چیز مثلِ قبل است.
//  تایپِ دستیِ کاربر (کند) هیچ تغییری نمی‌کند. پیش‌فاکتور و فرم‌های دیگر دست نخورده‌اند.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apexScanInstalled) return;
    window.__apexScanInstalled = true;

    var GAP = 60;        // بیشترین فاصلهٔ دو حرف در تایپِ بارکدخوان (میلی‌ثانیه)
    var END_GAP = 250;   // بیشترین فاصلهٔ آخرین حرف تا Enter/Tab
    var MIN_LEN = 3;     // کمترین طولِ کد

    var buf = [];        // [{k: حرفِ e.key, c: حرف از e.code, t: زمان}]
    var snap = null;     // وضعیتِ فیلد پیش از نخستین حرفِ همین رشتهٔ سریع
    var eatKeyUp = '';   // keyupِ همان Enter/Tab که مصرف شد، به فیلد نرسد

    function now(e) { return (e && e.timeStamp) || (window.performance && performance.now ? performance.now() : Date.now()); }

    function cfg() {
        var sec = document.querySelector('.section.active');
        if (!sec) return null;
        if (sec.id === 'sales-form') return { p: false, body: document.getElementById('sales-items-body'), row: '.item-row', hid: '.item-product', qty: '.item-quantity' };
        if (sec.id === 'purchase-form') return { p: true, body: document.getElementById('purchase-items-body'), row: '.purchase-item-row', hid: '.purchase-item-product', qty: '.purchase-item-quantity' };
        return null;
    }
    function editable(el) {
        if (!el || !el.tagName) return false;
        var tag = el.tagName.toUpperCase();
        return tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'INPUT' || !!el.isContentEditable;
    }
    // فقط وقتی فوکِس داخلِ جدولِ اقلامِ بل است یا روی هیچ فیلدِ نوشتنی نیست
    function inScope(c, el) {
        if (!c || !c.body) return false;
        if (el && c.body.contains(el)) return true;
        return !editable(el);
    }
    function codeChar(e) {
        var c = e.code || '';
        var m = /^(?:Digit|Numpad)([0-9])$/.exec(c); if (m) return m[1];
        m = /^Key([A-Z])$/.exec(c); if (m) return e.shiftKey ? m[1] : m[1].toLowerCase();
        if (c === 'Minus' || c === 'NumpadSubtract') return '-';
        if (c === 'Period' || c === 'NumpadDecimal') return '.';
        if (c === 'Slash' || c === 'NumpadDivide') return '/';
        if (c === 'Space') return ' ';
        return '';
    }
    function takeSnap(el) {
        if (!el || !editable(el) || el.tagName.toUpperCase() === 'SELECT') return null;
        var s = { el: el, v: el.value };
        var w = el.closest && el.closest('.product-search-wrapper');
        if (w) {
            s.hid = w.querySelector('input[type="hidden"]');
            s.hv = s.hid ? s.hid.value : '';
            s.ds = { matchId: el.dataset.matchId || '', matchName: el.dataset.matchName || '', matchSvc: el.dataset.matchSvc || '' };
        }
        return s;
    }
    function closeResults() {
        document.querySelectorAll('.product-search-results').forEach(function (r) { r.style.display = 'none'; r.innerHTML = ''; });
        var dd = document.getElementById('_psr_body_dd');
        if (dd) {
            dd.style.display = 'none'; dd.innerHTML = '';
            if (dd._scrollHandler) { window.removeEventListener('scroll', dd._scrollHandler, true); dd._scrollHandler = null; }
            dd._activeWrapper = null; dd._activeInput = null;
        }
    }
    function restore(s, c) {
        if (!s || !s.el || !document.contains(s.el)) return;
        try { s.el.value = s.v; } catch (e) {}
        if (s.hid) s.hid.value = s.hv;
        if (s.ds) { s.el.dataset.matchId = s.ds.matchId; s.el.dataset.matchName = s.ds.matchName; s.el.dataset.matchSvc = s.ds.matchSvc; }
        // اگر حروف در «تعداد/قیمت/تخفیفِ» یک سطر نشسته بودند، جمعِ همان سطر دوباره حساب شود
        var row = s.el.closest && s.el.closest(c.row);
        if (row && !s.hid) {
            try {
                if (c.p) { if (typeof updatePurchaseItemTotal === 'function') updatePurchaseItemTotal(s.el); }
                else if (typeof updateItemTotal === 'function') updateItemTotal(s.el);
            } catch (e) {}
        }
    }
    function findProduct(code) {
        var q = _apexBcLatin(code).toLowerCase();
        if (!q) return null;
        var list = (typeof db !== 'undefined' && db.getProducts) ? (db.getProducts() || []) : [];
        for (var i = 0; i < list.length; i++) {
            var p = list[i];
            if (!p) continue;
            if ((p.code && _apexBcLatin(p.code).toLowerCase() === q) || (p.barcode && _apexBcLatin(p.barcode).toLowerCase() === q)) return p;
        }
        return null;
    }
    function rows(c) { return Array.prototype.slice.call(c.body.querySelectorAll(c.row)); }
    function emptyLastRow(c) {
        var rs = rows(c), last = rs[rs.length - 1];
        var h = last && last.querySelector(c.hid);
        if (last && h && !h.value) return last;
        var nr = c.p ? (typeof addPurchaseItem === 'function' ? addPurchaseItem() : null) : (typeof addSalesItem === 'function' ? addSalesItem() : null);
        return nr || null;
    }
    function focusNext(c) {
        setTimeout(function () {
            var r = emptyLastRow(c);
            var inp = r && r.querySelector('.product-search-input');
            if (inp) { try { inp.focus(); } catch (e) {} }
        }, 0);
    }

    function apply(c, p) {
        // ۱) همان جنس با واحدِ اصلی در بل هست → یک عدد به تعداد
        var hit = null;
        rows(c).forEach(function (r) {
            if (hit) return;
            var h = r.querySelector(c.hid);
            if (h && String(h.value) === String(p.id) && (r.dataset.unitType || 'primary') === 'primary') hit = r;
        });
        if (hit) {
            var q = hit.querySelector(c.qty);
            if (q) {
                var cur = parseFloat(_apexBcLatin(q.value)) || 0;
                q.value = String(cur + 1);
                try {
                    if (c.p) { if (typeof updatePurchaseItemTotal === 'function') updatePurchaseItemTotal(q); }
                    else if (typeof updateItemTotal === 'function') updateItemTotal(q);
                } catch (e) {}
            }
            focusNext(c);
            return;
        }
        // ۲) جنسِ تازه → سطرِ خالیِ بعدی، دقیقاً با همان راهِ عادیِ انتخابِ جنس
        var row = emptyLastRow(c);
        var inp = row && row.querySelector('.product-search-input');
        if (!inp || typeof handleProductSearchKey !== 'function') return;
        inp.dataset.matchId = String(p.id);
        inp.dataset.matchName = p.name || '';
        inp.dataset.matchSvc = '';
        handleProductSearchKey({ key: 'Enter', preventDefault: function () {} }, inp, c.p);
        focusNext(c);
    }

    document.addEventListener('keydown', function (e) {
        var k = e.key;
        var t = now(e);
        if (k === 'Enter' || k === 'Tab') {
            var b = buf, s = snap;
            buf = []; snap = null;
            if (e.ctrlKey || e.altKey || e.metaKey || b.length < MIN_LEN) return;
            if (t - b[b.length - 1].t > END_GAP) return;
            for (var i = 1; i < b.length; i++) if (b[i].t - b[i - 1].t > GAP) return;
            var c = cfg();
            if (!inScope(c, e.target)) return;
            var p = findProduct(b.map(function (x) { return x.k; }).join(''));
            if (!p) {
                var alt = b.map(function (x) { return x.c; }).join('');
                if (alt.length === b.length) p = findProduct(alt);
            }
            if (!p) return;   // کدِ ناشناخته → رفتارِ عادیِ برنامه
            e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
            eatKeyUp = k;
            restore(s, c);
            closeResults();
            apply(c, p);
            return;
        }
        if (e.ctrlKey || e.altKey || e.metaKey || !k || k.length !== 1) {
            if (k !== 'Shift') { buf = []; snap = null; }
            return;
        }
        var last = buf[buf.length - 1];
        if (!last || t - last.t > GAP) { buf = []; snap = takeSnap(e.target); }
        buf.push({ k: k, c: codeChar(e), t: t });
        if (buf.length > 64) buf.shift();
    }, true);

    document.addEventListener('keyup', function (e) {
        if (eatKeyUp && e.key === eatKeyUp) {
            eatKeyUp = '';
            e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
        }
    }, true);
})();

// ============================================================================
//  (APEX 2.1.2) تغییراتِ استور منیجر
//   ۱) ویرایشِ جنس از لیستِ انتخاب (گدام) و برگشت به همان لیست با حالتِ انتخاب
//   ۲) چرخِ موس عددِ فیلدهای عددی را عوض نکند
//   ۳) بلِ فروش/خرید: آیکنِ «ثبتِ این قیمت برای جنس» + پیشنهادِ دو قیمتِ آخر و قیمتِ فروشِ دوم
//   ۴) موبایل/اندروید: در بل اول فقط «نام، تعداد، قیمت»؛ پس از انتخابِ جنس بقیهٔ ستون‌ها
//   ۵) تقویم: تاریخِ میلادی در فیلد همان‌طور که انتخاب شده دیده می‌شود؛ مقدارِ ذخیره‌شده
//      (و همهٔ ترتیب‌ها، گزارش‌ها و محاسبات) همان معادلِ شمسی می‌ماند.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apex212) return;
    window.__apex212 = true;

    function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
    function num(v) { var n = parseFloat((typeof _apexBcLatin === 'function') ? _apexBcLatin(v) : v); return isNaN(n) ? NaN : n; }
    function fmt(v) { try { return (typeof formatNumber === 'function') ? formatNumber(v) : String(v); } catch (e) { return String(v); } }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function toast(msg, type) { try { if (typeof showToast === 'function') { showToast(msg, type || 'success'); return; } } catch (e) {} }

    var css = document.createElement('style');
    css.id = 'apex-212-css';
    css.textContent =
        '.apx-pick-edit{margin-inline-start:6px;border:1px solid #cbd5e1;background:#fff;color:#1e3a5f;border-radius:8px;padding:4px 9px;font-size:12px;cursor:pointer;}' +
        '.apx-pick-edit:hover{background:#eef2ff;}' +
        '.apx-p2-cell{grid-column:1 / -1 !important;}' +
        'td.apx-price-td{position:relative;}' +
        '.apx-setprice{position:absolute;top:2px;inset-inline-start:2px;width:18px;height:18px;padding:0;border:none;border-radius:50%;' +
            'background:#e0f2fe;color:#0369a1;font-size:9px;line-height:18px;text-align:center;cursor:pointer;opacity:.9;z-index:2;}' +
        '.apx-setprice:hover{background:#0369a1;color:#fff;}' +
        '.apx-psug{position:fixed;z-index:99990;background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,.16);' +
            'min-width:170px;max-width:260px;padding:4px;direction:rtl;font-size:12.5px;}' +
        '.apx-psug button{display:flex;justify-content:space-between;gap:10px;width:100%;border:none;background:none;padding:7px 9px;border-radius:7px;cursor:pointer;font-family:inherit;color:#0f172a;text-align:right;}' +
        '.apx-psug button:hover,.apx-psug button:focus{background:#eef2ff;outline:none;}' +
        '.apx-psug .apx-psug-l{color:#64748b;font-size:11.5px;white-space:nowrap;}' +
        '.apx-psug .apx-psug-v{font-weight:700;white-space:nowrap;}' +
        '@media (max-width:768px){' +
            '#sales-items-table.apx-bill-empty tr>:nth-child(1),#sales-items-table.apx-bill-empty tr>:nth-child(4),#sales-items-table.apx-bill-empty tr>:nth-child(n+6),' +
            '#purchase-items-table.apx-bill-empty tr>:nth-child(1),#purchase-items-table.apx-bill-empty tr>:nth-child(4),#purchase-items-table.apx-bill-empty tr>:nth-child(n+6){display:none !important;}' +
            '#sales-items-table.apx-bill-empty col:nth-child(1),#sales-items-table.apx-bill-empty col:nth-child(4),#sales-items-table.apx-bill-empty col:nth-child(n+6),' +
            '#purchase-items-table.apx-bill-empty col:nth-child(1),#purchase-items-table.apx-bill-empty col:nth-child(4),#purchase-items-table.apx-bill-empty col:nth-child(n+6){display:none !important;}' +
            '#sales-items-table.apx-bill-empty tfoot,#purchase-items-table.apx-bill-empty tfoot{display:none !important;}' +
            '#sales-items-table tr.apx-entry>:nth-child(1),#sales-items-table tr.apx-entry>:nth-child(4),#sales-items-table tr.apx-entry>:nth-child(n+6),' +
            '#purchase-items-table tr.apx-entry>:nth-child(1),#purchase-items-table tr.apx-entry>:nth-child(4),#purchase-items-table tr.apx-entry>:nth-child(n+6){display:none !important;}' +
            '#sales-items-body .apex-field-add,#purchase-items-body .apex-field-add{display:none !important;}' +
        '}';
    (document.head || document.documentElement).appendChild(css);

    // ─────────────── ۱) ویرایشِ جنس از لیستِ انتخاب (گدام) ───────────────
    window._apexPickEditProduct = function (id) {
        window.__apexPickEdit = String(id);
        if (typeof showProductForm === 'function') showProductForm(id);
    };
    // پس از ثبت/برگشت از فورمِ جنس: همان لیستِ انتخاب، با دکمه‌های «انتخاب» و دکمهٔ برگشت به بل
    window._apexPickEditReturn = function () {
        if (window.__apexPickEdit == null) return false;
        window.__apexPickEdit = null;
        var ret = (typeof _productPickerReturnSection !== 'undefined') ? _productPickerReturnSection : null;
        if (typeof showSection === 'function') showSection('products-list');
        if (typeof loadProductsList === 'function') loadProductsList();
        setTimeout(function () { try { if (ret && typeof _setupPickerBackButton === 'function') _setupPickerBackButton('products-list', ret); } catch (e) {} }, 0);
        return true;
    };

    // ─────────────── ۲) چرخِ موس روی فیلدِ عددی ───────────────
    document.addEventListener('wheel', function (e) {
        var el = document.activeElement;
        if (el && el.tagName === 'INPUT' && String(el.type).toLowerCase() === 'number' && (e.target === el || (el.contains && el.contains(e.target)))) {
            try { el.blur(); } catch (er) {}
        }
    }, { passive: true, capture: true });

    // ─────────────── ۳) قیمت در بلِ فروش/خرید ───────────────
    function billCtx(el) {
        if (!el || !el.closest) return null;
        var sb = el.closest('#sales-items-body'), pb = el.closest('#purchase-items-body');
        if (!sb && !pb) return null;
        var isP = !!pb;
        var row = el.closest(isP ? '.purchase-item-row' : '.item-row');
        if (!row) return null;
        var hid = row.querySelector(isP ? '.purchase-item-product' : '.item-product');
        var price = row.querySelector(isP ? '.purchase-item-price' : '.item-price');
        var pid = hid ? String(hid.value || '').trim() : '';
        if (!pid || /^svc-/i.test(pid) || pid === 'WASTE-BILL' || !price) return null;
        var prod = null;
        try { prod = ((db.getAllProducts && db.getAllProducts()) || db.getProducts() || []).find(function (p) { return String(p.id) === pid; }) || null; } catch (e) {}
        if (!prod) return null;
        var curEl = document.getElementById(isP ? 'purchase-currency' : 'sales-currency');
        var cur = (curEl && curEl.value) || ((typeof _baseCur === 'function') ? _baseCur() : 'AFN');
        return { isP: isP, row: row, price: price, prod: prod, pid: pid, cur: cur,
                 kind: isP ? 'purchase' : 'sale', unit: (row.dataset && row.dataset.unitType === 'secondary') ? 'secondary' : 'primary' };
    }
    // (APEX 2.1.5) سطری که قیمتش از «قیمت فروش دوم» گرفته شده: مقایسه و ثبت روی «قیمت فروش دوم»ِ جنس
    function isP2Row(c) {
        if (!c || c.isP || c.unit !== 'primary' || !c.row || !c.row.dataset) return false;
        if (c.row.dataset.apxP2 !== '1') return false;
        if (c.row.dataset.apxP2Pid !== c.pid) { delete c.row.dataset.apxP2; delete c.row.dataset.apxP2Pid; return false; }
        return true;
    }
    function refPrice(c) {
        if (isP2Row(c)) { var v2 = secondPrice(c); return v2 == null ? 0 : v2; }
        try { return parseFloat(_resolveProductPrice(c.prod, c.cur, c.kind, c.unit).price) || 0; } catch (e) { return 0; }
    }
    // قیمتِ خرید در این سیستم «آخرین قیمتِ خرید» است و با هر خرید خودکار تازه می‌شود؛ برای جنسی
    // که در همین ارز خرید دارد، ثبتِ دستی ماندگار نیست (ثبتِ همین بل خودش قیمت را به‌روز می‌کند).
    function hasPurchaseIn(c) {
        try {
            return ((db.getTransactions && db.getTransactions()) || []).some(function (t) {
                return t && t.type === 'خرید' && (t.currency || ((typeof _baseCur === 'function') ? _baseCur() : '')) === c.cur && Array.isArray(t.items) &&
                    t.items.some(function (it) { return it && String(it.productId) === c.pid && parseFloat(it.price) > 0; });
            });
        } catch (e) { return false; }
    }
    function evalRow(c) {
        if (!c) return;
        var td = c.price.closest('td');
        if (!td) return;
        var btn = td.querySelector('.apx-setprice');
        var v = num(c.price.value);
        var show = !isNaN(v) && v >= 0 && c.price.value !== '' && Math.abs(v - refPrice(c)) > 0.004 && !(c.isP && hasPurchaseIn(c));
        if (!show) { if (btn) btn.remove(); return; }
        td.classList.add('apx-price-td');
        if (!btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'apx-setprice';
            btn.innerHTML = '<i class="fas fa-floppy-disk"></i>';
            btn.addEventListener('mousedown', function (e) { e.preventDefault(); });   // فوکِسِ فیلدِ قیمت نپرد
            btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); applyToProduct(billCtx(c.price)); });
            td.appendChild(btn);
        }
        btn.title = c.isP ? 'ثبتِ این قیمت به‌عنوانِ قیمتِ خریدِ جنس' : (isP2Row(c) ? 'ثبتِ این قیمت به‌عنوانِ قیمتِ فروشِ دومِ جنس' : 'ثبتِ این قیمت به‌عنوانِ قیمتِ فروشِ جنس');
    }
    function applyToProduct(c) {
        if (!c) return;
        var v = num(c.price.value);
        if (isNaN(v) || v < 0) return;
        if (isP2Row(c)) return applyP2(c, v);
        var sec = (c.unit === 'secondary');
        var mapKey = c.isP ? (sec ? 'secondaryPurchasePrices' : 'purchasePrices') : (sec ? 'secondarySalePrices' : 'salePrices');
        var legA = c.isP ? (sec ? 'secondaryPurchasePriceAFN' : 'purchasePriceAFN') : (sec ? 'secondarySalePriceAFN' : 'salePriceAFN');
        var legU = c.isP ? (sec ? 'secondaryPurchasePriceUSD' : 'purchasePriceUSD') : (sec ? 'secondarySalePriceUSD' : 'salePriceUSD');
        var p = c.prod;
        var m = Object.assign({}, (p[mapKey] && typeof p[mapKey] === 'object' && !Array.isArray(p[mapKey])) ? p[mapKey] : {});
        m[c.cur] = v;
        var patch = { id: p.id, name: p.name, unit: p.unit };
        patch[mapKey] = m;
        if (c.cur === 'AFN') patch[legA] = v;
        if (c.cur === 'USD') patch[legU] = v;
        var r = null;
        try { r = db.saveProduct(patch); } catch (e) { r = { success: false, error: e && e.message }; }
        if (!r || !r.success) { toast('قیمتِ جنس ذخیره نشد' + (r && r.error ? ': ' + r.error : ''), 'error'); return; }
        try { if (typeof addChangelog === 'function') addChangelog('ویرایش', 'جنس', patch, (c.isP ? 'به‌روزرسانیِ قیمتِ خرید' : 'به‌روزرسانیِ قیمتِ فروش') + ' از بل'); } catch (e) {}
        var lbl = c.cur;
        try { if (typeof getCurrencyLabel === 'function') lbl = getCurrencyLabel(c.cur); } catch (e) {}
        toast((c.isP ? 'قیمتِ خریدِ «' : 'قیمتِ فروشِ «') + p.name + '» ' + fmt(v) + ' ' + lbl + ' شد', 'success');
        evalRow(billCtx(c.price));
    }
    // «قیمت فروش دوم»ِ همان ارزِ بل در جنس ثبت می‌شود (قیمتِ اول دست نمی‌خورد)
    function applyP2(c, v) {
        var p = c.prod;
        var m = Object.assign({}, (p.salePrices2 && typeof p.salePrices2 === 'object' && !Array.isArray(p.salePrices2)) ? p.salePrices2 : {});
        m[c.cur] = v;
        var patch = { id: p.id, name: p.name, unit: p.unit, salePrices2: m };
        var r = null;
        try { r = db.saveProduct(patch); } catch (e) { r = { success: false, error: e && e.message }; }
        if (!r || !r.success) { toast('قیمتِ جنس ذخیره نشد' + (r && r.error ? ': ' + r.error : ''), 'error'); return; }
        try { if (typeof addChangelog === 'function') addChangelog('ویرایش', 'جنس', patch, 'به‌روزرسانیِ قیمتِ فروشِ دوم از بل'); } catch (e) {}
        var lbl = c.cur;
        try { if (typeof getCurrencyLabel === 'function') lbl = getCurrencyLabel(c.cur); } catch (e) {}
        toast('قیمتِ فروشِ دومِ «' + p.name + '» ' + fmt(v) + ' ' + lbl + ' شد', 'success');
        evalRow(billCtx(c.price));
    }
    ['input', 'change'].forEach(function (t) {
        document.addEventListener(t, function (e) {
            var el = e.target;
            if (!el || !el.classList || !(el.classList.contains('item-price') || el.classList.contains('purchase-item-price'))) return;
            evalRow(billCtx(el));
        }, true);
    });
    // پس از ثبتِ «ویرایش جنس در بل»، قیمتِ همان سطر دوباره سنجیده شود
    if (typeof window._bleSave === 'function' && !window._bleSave.__apx212) {
        var _origBle = window._bleSave;
        window._bleSave = function () {
            var r = _origBle.apply(this, arguments);
            setTimeout(function () { $all('#sales-items-body .item-price, #purchase-items-body .purchase-item-price').forEach(function (el) { evalRow(billCtx(el)); }); }, 0);
            return r;
        };
        window._bleSave.__apx212 = true;
    }

    // تبدیلِ شمسی→میلادیِ سراسری که _hbDateToMs (ترتیبِ تاریخ‌ها) به آن نیاز دارد؛ پیش‌تر فقط پس از
    // بازشدنِ تقویم ساخته می‌شد و تا آن زمان همهٔ تاریخ‌های شمسی در ترتیب «صفر» حساب می‌شدند.
    if (typeof window._jalaliToGregorian !== 'function' && typeof jalaliToGregorian === 'function') {
        window._jalaliToGregorian = function (jy, jm, jd) { var g = jalaliToGregorian(jy, jm, jd); return new Date(g[0], g[1] - 1, g[2]); };
    }
    // پیشنهادها هنگامِ کلیک روی فیلدِ قیمت
    function dateMs(s) { try { return (typeof _hbDateToMs === 'function') ? (_hbDateToMs(s) || 0) : 0; } catch (e) { return 0; } }
    function lastPrices(c, n) {
        var out = [], seen = {};
        var type = c.isP ? 'خرید' : 'فروش';
        var txs = [];
        try { txs = (db.getTransactions && db.getTransactions()) || []; } catch (e) {}
        txs = txs.filter(function (t) { return t && t.type === type && (t.currency || '') === c.cur && Array.isArray(t.items); });
        txs.sort(function (a, b) {
            var d = dateMs(b.date) - dateMs(a.date);
            return d !== 0 ? d : ((parseFloat(b.id) || 0) - (parseFloat(a.id) || 0));
        });
        for (var i = 0; i < txs.length && out.length < n; i++) {
            var its = txs[i].items;
            for (var j = 0; j < its.length && out.length < n; j++) {
                var it = its[j];
                if (!it || String(it.productId) !== c.pid || (it.unitType || 'primary') !== c.unit) continue;
                var pv = parseFloat(it.price);
                if (isNaN(pv)) continue;
                var k = String(Math.round(pv * 100));
                if (seen[k]) continue;
                seen[k] = 1;
                out.push({ v: pv, d: String(txs[i].date || '').split(' ')[0] });
            }
        }
        return out;
    }
    function secondPrice(c) {
        if (c.isP || c.unit !== 'primary') return null;
        var m = c.prod.salePrices2;
        if (!m || typeof m !== 'object') return null;
        var v = parseFloat(m[c.cur]);
        if (v > 0) return v;
        try {
            var codes = Object.keys(m).filter(function (k) { return parseFloat(m[k]) > 0; });
            for (var i = 0; i < codes.length; i++) {
                var cv = CurrencySystem.convert(parseFloat(m[codes[i]]), codes[i], c.cur, 'sell');
                if (cv == null) cv = CurrencySystem.convert(parseFloat(m[codes[i]]), codes[i], c.cur, 'rate');
                if (cv != null) return Math.round((cv + Number.EPSILON) * 100) / 100;
            }
        } catch (e) {}
        return null;
    }
    function closeSug() { var d = document.getElementById('apx-psug'); if (d) d.remove(); }
    function openSug(el) {
        closeSug();
        var c = billCtx(el);
        if (!c) return;
        var items = lastPrices(c, 2).map(function (x) { return { l: (c.isP ? 'آخرین خرید' : 'آخرین فروش') + (x.d ? ' · ' + x.d : ''), v: x.v }; });
        var p2 = secondPrice(c);
        if (p2 != null) items.push({ l: 'قیمت فروش دوم', v: p2, p2: true });
        if (!items.length) return;
        var box = document.createElement('div');
        box.id = 'apx-psug';
        box.className = 'apx-psug';
        box.innerHTML = items.map(function (x, i) {
            return '<button type="button" data-i="' + i + '"><span class="apx-psug-l">' + esc(x.l) + '</span><span class="apx-psug-v">' + esc(fmt(x.v)) + '</span></button>';
        }).join('');
        document.body.appendChild(box);
        var r = el.getBoundingClientRect();
        var w = box.offsetWidth, h = box.offsetHeight;
        var left = Math.min(Math.max(4, r.right - w), (window.innerWidth || 0) - w - 4);
        var top = r.bottom + 4;
        if (top + h > (window.innerHeight || 0) - 4) top = Math.max(4, r.top - h - 4);
        box.style.left = Math.max(4, left) + 'px';
        box.style.top = top + 'px';
        box._apxInput = el;
        box.addEventListener('mousedown', function (e) { e.preventDefault(); });
        box.addEventListener('click', function (e) {
            var b = e.target.closest ? e.target.closest('button[data-i]') : null;
            if (!b) return;
            var x = items[parseInt(b.getAttribute('data-i'), 10)];
            closeSug();
            if (!x) return;
            // (2.1.5) انتخابِ «قیمت فروش دوم» سطر را نشان می‌زند تا تغییر و ثبتِ قیمت روی قیمتِ دومِ جنس برود
            try {
                if (x.p2) { c.row.dataset.apxP2 = '1'; c.row.dataset.apxP2Pid = c.pid; }
                else { delete c.row.dataset.apxP2; delete c.row.dataset.apxP2Pid; }
            } catch (er) {}
            el.value = String(x.v);
            try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (er) {}
            try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (er) {}
        });
    }
    document.addEventListener('click', function (e) {
        var el = e.target;
        var box = document.getElementById('apx-psug');
        if (box && (box.contains(el) || box._apxInput === el)) return;
        closeSug();
        if (el && el.classList && (el.classList.contains('item-price') || el.classList.contains('purchase-item-price'))) openSug(el);
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSug(); }, true);
    document.addEventListener('input', function (e) {
        var box = document.getElementById('apx-psug');
        if (box && box._apxInput === e.target) closeSug();
    }, true);
    window.addEventListener('scroll', function () { closeSug(); }, true);

    // ─────────────── ۴) موبایل: ستون‌های بل تا پیش از انتخابِ جنس ───────────────
    // (APEX 2.1.3) موبایل: سطرِ ورودی (سطرِ خالیِ پایانی) همیشه فقط «نام، تعداد، قیمت» دارد —
    // حتی وقتی سطرهای بالا جنس دارند و همهٔ ستون‌ها دیده می‌شوند. ستون‌های دیگرِ همان سطر پنهان و
    // سه خانهٔ دیدنی با colspan پهن می‌شوند. با انتخابِ جنس، همان سطر عادی و کامل می‌شود.
    var MQ = window.matchMedia ? window.matchMedia('(max-width: 768px)') : null;
    function isMob() { return !!(MQ && MQ.matches); }
    var ENTRY_SPAN = { 1: 2, 2: 2, 4: 5 };   // اندیسِ خانه → colspan (نام = # + نام، تعداد = تعداد + واحد، قیمت = تا آخر)
    function syncEntryRow(t, hidSel, tableHas) {
        $all('tbody > tr', t).forEach(function (r) {
            var h = r.querySelector(hidSel);
            var entry = !!(h && !String(h.value || '').trim() && !(r.dataset && r.dataset.serviceId));
            var on = isMob() && tableHas && entry && r.cells && r.cells.length >= 9;
            if (on === r.classList.contains('apx-entry')) return;
            r.classList.toggle('apx-entry', on);
            for (var i = 0; i < r.cells.length; i++) {
                var c = r.cells[i];
                if (on && ENTRY_SPAN[i]) { if (c.__apxSpan == null) c.__apxSpan = c.colSpan; c.colSpan = ENTRY_SPAN[i]; }
                else if (!on && c.__apxSpan != null) { c.colSpan = c.__apxSpan; c.__apxSpan = null; }
            }
        });
    }
    function syncBillCols() {
        [['sales-items-table', '.item-product'], ['purchase-items-table', '.purchase-item-product']].forEach(function (x) {
            var t = document.getElementById(x[0]);
            if (!t) return;
            var has = $all('tbody ' + x[1], t).some(function (h) { return !!String(h.value || '').trim(); });
            try { syncEntryRow(t, x[1], has); } catch (e) {}
            if (t.classList.contains('apx-bill-empty') === !has) return;
            t.classList.toggle('apx-bill-empty', !has);
            try { if (typeof _bfcSchedule === 'function') _bfcSchedule(x[0]); } catch (e) {}
        });
    }
    try { if (MQ) (MQ.addEventListener ? MQ.addEventListener('change', syncBillCols) : MQ.addListener(syncBillCols)); } catch (e) {}
    ['sales-items-body', 'purchase-items-body'].forEach(function (id) {
        var b = document.getElementById(id);
        if (b && typeof MutationObserver === 'function') new MutationObserver(function () { syncBillCols(); }).observe(b, { childList: true, subtree: true });
    });
    ['input', 'change', 'click'].forEach(function (t) { document.addEventListener(t, function () { setTimeout(syncBillCols, 0); }, true); });
    syncBillCols();
    window.apexSyncBillCols = syncBillCols;

    // ─────────────── ۵) تاریخِ میلادی در فیلدِ تاریخ ───────────────
    var VD = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    var CAL_KEY = 'apx_cal_mode';
    function latin(s) { try { return (typeof toEnglishDigits === 'function') ? toEnglishDigits(String(s)) : String(s); } catch (e) { return String(s); } }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    var RX = /^\s*(\d{3,4})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})(.*)$/;
    function g2j(v) {            // میلادی → شمسی (برای همهٔ کدهایی که مقدار را می‌خوانند)
        var m = RX.exec(latin(v || ''));
        if (!m || parseInt(m[1], 10) < 1700 || typeof gregorianToJalali !== 'function') return v;
        var j = gregorianToJalali(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
        return j[0] + '/' + p2(j[1]) + '/' + p2(j[2]) + m[4];
    }
    function j2g(v) {            // شمسی → میلادی (فقط برای نمایش در فیلد)
        var m = RX.exec(latin(v || ''));
        if (!m || parseInt(m[1], 10) >= 1700 || typeof jalaliToGregorian !== 'function') return v;
        var g = jalaliToGregorian(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
        return g[0] + '/' + p2(g[1]) + '/' + p2(g[2]) + m[4];
    }
    function readModes() { try { return JSON.parse(localStorage.getItem(CAL_KEY) || '{}') || {}; } catch (e) { return {}; } }
    function saveMode(id, mode) {
        if (!id) return;
        try { var m = readModes(); if (mode === 'g') m[id] = 'g'; else delete m[id]; localStorage.setItem(CAL_KEY, JSON.stringify(m)); } catch (e) {}
    }
    function install(el) {
        if (!el || el.__apxCal || !VD || el.tagName !== 'INPUT') return;
        el.__apxCal = true;
        Object.defineProperty(el, 'value', {
            configurable: true, enumerable: true,
            get: function () { var v = VD.get.call(el); return el.__apxCalMode === 'g' ? g2j(v) : v; },
            set: function (v) { VD.set.call(el, el.__apxCalMode === 'g' ? j2g(v) : v); }
        });
    }
    function setMode(el, mode) {
        if (!el) return;
        install(el);
        var canon = el.value;                 // مقدارِ شمسی (با حالتِ فعلی)
        el.__apxCalMode = (mode === 'g') ? 'g' : 's';
        el.value = canon;                     // نمایش با حالتِ تازه
        saveMode(el.id, el.__apxCalMode);
    }
    function applySaved(el) {
        if (!el || !el.id || el.__apxCal) return;
        if (readModes()[el.id] === 'g') setMode(el, 'g');
    }
    window.apexCalSetMode = setMode;
    // انتخاب از تقویمِ دوگانه: تبِ میلادی → فیلد میلادی می‌ماند؛ تبِ شمسی → شمسی
    if (typeof window.selectDualCalDate === 'function' && !window.selectDualCalDate.__apx212) {
        var _origSel = window.selectDualCalDate;
        window.selectDualCalDate = function (btn, mode, targetInputId) {
            var el = document.getElementById(targetInputId);
            if (el) {
                install(el);
                el.__apxCalMode = (mode === 'miladi') ? 'g' : 's';
                saveMode(el.id, el.__apxCalMode);
            }
            return _origSel.apply(this, arguments);
        };
        window.selectDualCalDate.__apx212 = true;
    }
    if (typeof window.openDualCalendarPicker === 'function' && !window.openDualCalendarPicker.__apx212) {
        var _origOpen = window.openDualCalendarPicker;
        window.openDualCalendarPicker = function (targetInputId) {
            try { applySaved(document.getElementById(targetInputId)); } catch (e) {}
            return _origOpen.apply(this, arguments);
        };
        window.openDualCalendarPicker.__apx212 = true;
    }
    // فیلدهایی که قبلاً میلادی انتخاب شده‌اند، از ابتدا میلادی نمایش داده شوند
    try { Object.keys(readModes()).forEach(function (id) { applySaved(document.getElementById(id)); }); } catch (e) {}
    document.addEventListener('focusin', function (e) { try { applySaved(e.target); } catch (er) {} }, true);
})();

// ============================================================================
//  (APEX 2.1.3) ترمیمِ اجناس از فایلِ پشتیبان
//  ‑ فقط اجناسی که (۱) به نسخهٔ قدیمی‌ترِ خودشان برگشته‌اند (تاریخِ ویرایشِ فعلی از تاریخِ
//    همان جنس در فایلِ پشتیبان عقب‌تر است) یا (۲) قیمت‌هایشان خالی (null) شده و موجودیِ
//    اولیه‌شان صفر شده، از روی فایلِ پشتیبان ترمیم می‌شوند.
//  ‑ فروش، خرید، اشخاص، حساب‌ها و اجناسِ تازه‌تر دست نمی‌خورند؛ موجودی دوباره از دادهٔ خام
//    محاسبه می‌شود. پیش از هر تغییر فهرستِ کامل نشان داده می‌شود و نسخهٔ قبلی برای
//    «برگرداندن» نگه داشته می‌شود.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.apexProductRepairPreview) return;
    var UNDO_KEY = 'apx_repair_undo';
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function latin(s) { try { return (typeof toEnglishDigits === 'function') ? toEnglishDigits(String(s)) : String(s); } catch (e) { return String(s); } }
    function tkey(s) {
        var m = /(\d{3,4})\/(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?\s*(AM|PM|ق\.ظ|ب\.ظ)?)?/i.exec(latin(s || ''));
        if (!m) return null;
        var h = parseInt(m[4] || '0', 10) % 12, ap = (m[7] || '').toUpperCase();
        if (ap === 'PM' || ap === 'ب.ظ') h += 12; else if (!ap) h = parseInt(m[4] || '0', 10);
        return (((parseInt(m[1], 10) * 13 + parseInt(m[2], 10)) * 32 + parseInt(m[3], 10)) * 24 + h) * 3600 + parseInt(m[5] || '0', 10) * 60 + parseInt(m[6] || '0', 10);
    }
    function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
    function emptyish(v) { return v === null || v === undefined || (isObj(v) && !Object.keys(v).length); }
    function allZero(o) { return isObj(o) && Object.keys(o).every(function (k) { return !(parseFloat(o[k]) || 0); }); }
    var ZERO_KEYS = ['initialStock', 'secondaryInitialStock', '_batchInitialCostAFN', '_batchInitialCostUSD'];
    var DERIVED = { stock: 1, id: 1 };

    function plan(current, backup) {
        var bById = {};
        (backup || []).forEach(function (b) { if (b && b.id != null) bById[String(b.id)] = b; });
        var out = [];
        (current || []).forEach(function (c) {
            if (!c || c.id == null) return;
            var b = bById[String(c.id)];
            if (!b) return;
            var kc = tkey(c.updatedAt), kb = tkey(b.updatedAt);
            var back = (kc != null && kb != null && kc < kb);
            // رکوردِ ناقص: فیلدهایی که همان جنس در فایلِ پشتیبان داشت (و فرمِ جنس همیشه می‌نویسد) حالا اصلاً نیستند
            var sparse = ['salePriceAFN', 'purchasePriceAFN', 'hasSecondaryUnit', 'secondaryUnit', 'expiryDate'].some(function (k) {
                return Object.prototype.hasOwnProperty.call(b, k) && b[k] !== null && (!Object.prototype.hasOwnProperty.call(c, k) || c[k] === null);
            });
            if (!back && !sparse) return;
            var next = JSON.parse(JSON.stringify(c)), changed = [];
            Object.keys(b).forEach(function (k) {
                if (DERIVED[k] || k === 'updatedAt' || k === 'createdAt') return;
                var bv = b[k], cv = c[k], take = false;
                if (back) take = JSON.stringify(cv) !== JSON.stringify(bv);
                else if (emptyish(cv) && !emptyish(bv)) take = true;
                else if (ZERO_KEYS.indexOf(k) !== -1 && !(parseFloat(cv) || 0) && (parseFloat(bv) || 0)) take = true;
                else if (k === '_batchInitialCosts' && allZero(cv) && isObj(bv) && !allZero(bv)) take = true;
                if (take) { next[k] = JSON.parse(JSON.stringify(bv)); changed.push(k); }
            });
            if (!changed.length) return;
            out.push({ id: c.id, name: c.name || b.name, reason: back ? 'برگشت به نسخهٔ قدیمی (' + (c.updatedAt || '') + ' ← ' + (b.updatedAt || '') + ')' : 'رکوردِ ناقص (بخشی از فیلدها پاک شده)',
                       before: c, after: next, fields: changed });
        });
        return out;
    }
    window.apexProductRepairPlan = plan;   // برای آزمون

    function priceOf(p, kind) {
        var m = p && p[kind + 'Prices'];
        var v = (isObj(m) && m.AFN != null) ? m.AFN : p && p[kind + 'PriceAFN'];
        return (v == null || v === '') ? '—' : v;
    }
    function modal(html) {
        var old = document.getElementById('apx-repair-modal'); if (old) old.remove();
        var d = document.createElement('div');
        d.id = 'apx-repair-modal';
        d.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:12px;direction:rtl;';
        d.innerHTML = '<div style="background:#fff;color:#0f172a;border-radius:14px;max-width:820px;width:100%;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 20px 50px rgba(0,0,0,.3);">' + html + '</div>';
        document.body.appendChild(d);
        return d;
    }
    function readFile(inp) {
        return new Promise(function (res, rej) {
            var f = inp && inp.files && inp.files[0];
            if (!f) { rej(new Error('ابتدا فایلِ JSONِ پشتیبان را انتخاب کنید')); return; }
            var r = new FileReader();
            r.onload = function () { try { res(JSON.parse(r.result)); } catch (e) { rej(new Error('فایل JSONِ معتبر نیست')); } };
            r.onerror = function () { rej(new Error('خواندنِ فایل ناموفق بود')); };
            r.readAsText(f);
        });
    }
    var _pending = null;
    window.apexProductRepairPreview = function () {
        readFile(document.getElementById('apx-repair-file')).then(function (bk) {
            var backup = Array.isArray(bk && bk.products) ? bk.products : null;
            if (!backup) throw new Error('در این فایل فهرستِ اجناس نیست');
            var current = JSON.parse(localStorage.getItem('products') || '[]');
            var items = plan(current, backup);
            var missing = backup.filter(function (b) { return !current.some(function (c) { return String(c.id) === String(b.id); }); });
            _pending = { items: items };
            var rows = items.map(function (it, i) {
                return '<tr style="border-bottom:1px solid #e2e8f0;"><td style="padding:6px;">' + (i + 1) + '</td><td style="padding:6px;font-weight:600;">' + esc(it.name) +
                    '<div style="font-size:11px;color:#64748b;font-weight:400;">' + esc(it.reason) + '</div></td>' +
                    '<td style="padding:6px;white-space:nowrap;">' + esc(it.before.initialStock == null ? '—' : it.before.initialStock) + ' ← <b>' + esc(it.after.initialStock == null ? '—' : it.after.initialStock) + '</b></td>' +
                    '<td style="padding:6px;white-space:nowrap;">' + esc(priceOf(it.before, 'sale')) + ' ← <b>' + esc(priceOf(it.after, 'sale')) + '</b></td>' +
                    '<td style="padding:6px;white-space:nowrap;">' + esc(priceOf(it.before, 'purchase')) + ' ← <b>' + esc(priceOf(it.after, 'purchase')) + '</b></td></tr>';
            }).join('');
            var undo = localStorage.getItem(UNDO_KEY);
            modal('<div style="padding:14px 16px;border-bottom:1px solid #e2e8f0;font-weight:700;font-size:15px;">ترمیمِ اجناس — ' + items.length + ' جنس</div>' +
                '<div style="padding:10px 16px;overflow:auto;font-size:12.5px;">' +
                (items.length ? '<p style="margin:0 0 8px;color:#475569;line-height:1.8;">موجودیِ اولیه و قیمت‌های این اجناس از فایلِ پشتیبان برمی‌گردد (فعلی ← پس از ترمیم). موجودیِ فعلیِ هر جنس سپس از روی همین موجودیِ اولیه و همهٔ فروش‌ها و خریدها دوباره حساب می‌شود.</p>' +
                    '<table style="width:100%;border-collapse:collapse;"><thead><tr style="background:#f1f5f9;"><th style="padding:6px;">#</th><th style="padding:6px;text-align:right;">جنس</th><th style="padding:6px;">موجودیِ اولیه</th><th style="padding:6px;">قیمتِ فروش</th><th style="padding:6px;">قیمتِ خرید</th></tr></thead><tbody>' + rows + '</tbody></table>'
                    : '<p style="color:#16a34a;">هیچ جنسِ آسیب‌دیده‌ای پیدا نشد؛ چیزی تغییر نمی‌کند.</p>') +
                (missing.length ? '<p style="margin-top:10px;color:#b45309;">' + missing.length + ' جنسِ فایلِ پشتیبان اکنون در برنامه نیست (' + esc(missing.slice(0, 8).map(function (m) { return m.name; }).join('، ')) + (missing.length > 8 ? '، …' : '') + '). این‌ها خودکار برگردانده نمی‌شوند.</p>' : '') +
                '</div><div style="padding:12px 16px;border-top:1px solid #e2e8f0;display:flex;gap:8px;flex-wrap:wrap;">' +
                (items.length ? '<button type="button" onclick="apexProductRepairApply()" style="background:#16a34a;color:#fff;border:0;border-radius:9px;padding:8px 16px;font:inherit;cursor:pointer;">ترمیمِ ' + items.length + ' جنس</button>' : '') +
                (undo ? '<button type="button" onclick="apexProductRepairUndo()" style="background:#fff;color:#b91c1c;border:1px solid #fecaca;border-radius:9px;padding:8px 16px;font:inherit;cursor:pointer;">برگرداندنِ آخرین ترمیم</button>' : '') +
                '<button type="button" onclick="document.getElementById(\'apx-repair-modal\').remove()" style="background:#f1f5f9;color:#0f172a;border:0;border-radius:9px;padding:8px 16px;font:inherit;cursor:pointer;">بستن</button></div>');
        }).catch(function (e) { alert(e.message || String(e)); });
    };
    function after() {
        try { if (typeof rebuildAllDerivedData === 'function') rebuildAllDerivedData(); } catch (e) {}
        try { window.dispatchEvent(new CustomEvent('jouya-data-change', { detail: { reason: 'product-repair' } })); } catch (e) {}
        try { if (typeof loadProductsList === 'function') loadProductsList(); } catch (e) {}
        try { if (typeof loadDashboard === 'function') loadDashboard(); } catch (e) {}
    }
    window.apexProductRepairApply = function () {
        if (!_pending || !_pending.items.length) return;
        var current = JSON.parse(localStorage.getItem('products') || '[]');
        var byId = {}; current.forEach(function (p, i) { if (p) byId[String(p.id)] = i; });
        var now = (typeof db !== 'undefined' && db.getCurrentDate) ? db.getCurrentDate() : '';
        var undo = [], n = 0;
        _pending.items.forEach(function (it) {
            var i = byId[String(it.id)];
            if (i == null) return;
            undo.push(current[i]);
            var next = it.after;
            next.stock = current[i].stock;      // موجودی را rebuild از دادهٔ خام می‌سازد
            next.updatedAt = now;
            current[i] = next; n++;
        });
        try { localStorage.setItem(UNDO_KEY, JSON.stringify({ at: now, items: undo })); } catch (e) {}
        localStorage.setItem('products', JSON.stringify(current));
        after();
        _pending = null;
        var m = document.getElementById('apx-repair-modal'); if (m) m.remove();
        alert(n + ' جنس ترمیم شد و موجودی‌ها دوباره محاسبه شدند.');
    };
    window.apexProductRepairUndo = function () {
        var u = null; try { u = JSON.parse(localStorage.getItem(UNDO_KEY) || 'null'); } catch (e) {}
        if (!u || !Array.isArray(u.items) || !u.items.length) return;
        if (!confirm('آخرین ترمیم برگردانده شود؟ (' + u.items.length + ' جنس)')) return;
        var current = JSON.parse(localStorage.getItem('products') || '[]');
        var byId = {}; current.forEach(function (p, i) { if (p) byId[String(p.id)] = i; });
        var now = (typeof db !== 'undefined' && db.getCurrentDate) ? db.getCurrentDate() : '';
        u.items.forEach(function (p) { var i = byId[String(p.id)]; if (i != null) { var x = JSON.parse(JSON.stringify(p)); x.stock = current[i].stock; x.updatedAt = now; current[i] = x; } });
        localStorage.setItem('products', JSON.stringify(current));
        localStorage.removeItem(UNDO_KEY);
        after();
        var m = document.getElementById('apx-repair-modal'); if (m) m.remove();
        alert('ترمیم برگردانده شد.');
    };
})();

// ============================================================================
//  (APEX 2.1.3) خروج از فرمِ باز از «هر جای دیگر» هم تأیید می‌خواهد
//  پیش‌تر فقط دکمهٔ برگشتِ خودِ فرم می‌پرسید؛ حالا منوی پایین، سایدبار، هدر و هر پیوندی که
//  به بخشِ دیگری می‌رود (showSection / فرم‌های دیگر) هم، وقتی فرمی باز است، اول می‌پرسد.
//  کلیک‌های داخلِ خودِ فرم (گدام، ثبت جنس، تقویم، …) و پنجره‌هایی که از فرم باز می‌شوند
//  دست نمی‌خورند. ثبتِ فرم (که خودش به لیست برمی‌گردد) هم بدونِ پرسش انجام می‌شود.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apexLeaveGuard) return;
    window.__apexLeaveGuard = true;
    var FORMS = ['sales-form', 'purchase-form', 'receipt-form', 'payment-form', 'expense-form', 'person-form', 'product-form',
        'service-form', 'employee-form', 'sale-return-form', 'purchase-return-form', 'proforma-order-form', 'cashbox-form',
        'cashbox-transfer-form-section', 'cashbox-deposit-form-section', 'cashbox-withdraw-form-section', 'currency-convert-form',
        'product-adj-form', 'emp-overtime-form', 'apx-partner-form'];
    function activeForm() {
        for (var i = 0; i < FORMS.length; i++) {
            var el = document.getElementById(FORMS[i]);
            if (el && el.classList.contains('active')) return el;
        }
        return null;
    }
    // عنصری که «جابه‌جاییِ بخش» انجام می‌دهد
    var NAV_RX = /showSection\(|show[A-Za-z]*Form\(|ssbOpen|openSidebar|toggleSidebar|ndOpen|showPersonDetail\(|showProductDetail\(|pickProductFromGrandTotal|location\.(href|reload)/;
    function navTarget(t) {
        var el = t && t.closest ? t.closest('[onclick], a[href]') : null;
        if (!el) return null;
        var oc = el.getAttribute('onclick') || '';
        if (NAV_RX.test(oc)) return el;
        if (el.closest('.bottom-nav')) return el;
        return null;
    }
    var _pass = null;
    document.addEventListener('click', function (e) {
        var form = activeForm();
        if (!form) return;
        var el = navTarget(e.target);
        if (!el || form.contains(el)) return;                         // داخلِ خودِ فرم: عادی
        if (el.classList && el.classList.contains('btn-back-header')) return;   // دکمهٔ برگشت: منطقِ قبلی
        if (el.closest && el.closest('.modal, [role="dialog"], #apx-repair-modal, .apex-ovl, #ble-modal, #_dual_cal_overlay')) return;
        if (_pass === el) { _pass = null; return; }                    // تأیید شده
        e.preventDefault(); e.stopImmediatePropagation();
        var go = function () { _pass = el; try { el.click(); } catch (er) { _pass = null; } };
        var msg = 'آیا از خروج از این فرم اطمینان دارید؟\nاطلاعاتی که ذخیره نکرده‌اید از بین می‌رود.';
        if (typeof window.showStyledConfirm === 'function') window.showStyledConfirm('خروج از فرم', msg, go);
        else if (window.confirm(msg.replace(/\n/g, ' '))) go();
    }, true);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.4) کارمند: «تعریف نقش و دسترسی» (نام نقش، نام کاربری، پسورد و ۶۶ صلاحیت)
//  با انتخابِ کتگوری «کارمند» در فورمِ ثبت شخص، دکمهٔ «تعریف نقش و دسترسی» دیده می‌شود.
//  صفحهٔ نقش داخلِ همین فورم باز می‌شود و عنوانِ پنجره «تعریف نقش» می‌شود. صلاحیت‌ها اول در
//  فورمِ کارمند نگهداری می‌شوند؛ ثبتِ نهایی (ساختنِ کاربر در سرور + ذخیرهٔ شخص) با «ذخیره فرد» است.
//  فقط برای مالک (صلاحیتِ «کاربران، نقش‌ها و صلاحیت‌ها») و فقط آنلاین. رمز هرگز ذخیره نمی‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexStaffForm) return;
    window.__apexStaffForm = true;
    var RX = /^[a-z0-9][a-z0-9._-]{2,31}$/;
    function B() { return window.APEX_BRIDGE || null; }
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function fa(n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); }
    function clone(o) { return JSON.parse(JSON.stringify(o || {})); }
    function msg(t) { try { showMessage('خطا', t); } catch (e) { alert(t); } }
    function allowed() {
        var b = B();
        try { return !!(b && b.can && b.can('roles.manage')); } catch (e) { return false; }
    }
    function online() { var b = B(); try { return !!(b && b.session && b.session() && b.wsId && b.wsId()); } catch (e) { return false; } }
    var NEED_ONLINE = 'برای ساختنِ نام کاربری باید با حسابِ آنلاینِ APEX (ایمیل و رمز) وارد شده باشید و انترنت وصل باشد.';
    var LINK_SUB = 'نام کاربری، پسورد و صلاحیت‌های کارمند';
    function isEmp() { var c = $('person-category'); return !!(c && c.value === 'کارمند'); }
    function groups() { var b = B() || {}; return b.GRANT_GROUPS || []; }
    function total() { return groups().reduce(function (n, g) { return n + g.items.length; }, 0); }
    function activeCount(g) { var n = 0; Object.keys(g || {}).forEach(function (k) { if (g[k] > 0) n++; }); return n; }
    function roleFa(r) { var b = B(); try { return (b && b.roleFa) ? b.roleFa(r) : r; } catch (e) { return r; } }

    var css = document.createElement('style');
    css.id = 'apex-214-role-css';
    css.textContent =
        '.apr-link{width:100%;background:#fff;border:1px solid #d7dce3;border-radius:13px;min-height:66px;display:flex;align-items:center;gap:12px;padding:12px 14px;margin:0 0 12px;text-align:right;font:inherit;font-weight:700;color:#152333;cursor:pointer;box-sizing:border-box;}' +
        '.apr-link .apr-ic{width:36px;height:36px;background:#e8eef5;border-radius:10px;display:grid;place-items:center;color:#1c385a;flex:none;}' +
        '.apr-link .apr-tx{flex:1;min-width:0;}.apr-link small{display:block;color:#788493;font-weight:400;font-size:11px;margin-top:5px;}' +
        '.apr-link .apr-chev{color:#1c385a;font-size:13px;}' +
        '#apx-role-page{padding:16px 14px 0;color:#152333;}' +
        '.apr-intro{display:flex;align-items:center;gap:12px;margin-bottom:15px;}.apr-intro .apr-ic{width:43px;height:43px;border-radius:12px;background:#e0e8f1;display:grid;place-items:center;color:#1c385a;flex:none;}' +
        '.apr-intro h2{font-size:17px;margin:0 0 4px;}.apr-intro p{font-size:11px;color:#788493;margin:0;}' +
        '.apr-cap{font-size:12px;font-weight:700;color:#1c385a;margin:17px 2px 8px;}' +
        '.apr-cred{background:#fff;border:1px solid #d7dce3;border-radius:14px;padding:12px;margin-bottom:14px;}.apr-cred .apr-cap{margin:0 1px 11px;}' +
        '.apr-f{display:flex;align-items:center;gap:12px;background:#f8fafc;border:1px solid #d7dce3;border-radius:13px;min-height:49px;padding:0 13px;margin-bottom:9px;box-sizing:border-box;}' +
        '.apr-f>i{color:#1c385a;width:18px;text-align:center;}' +
        '.apr-f input{border:0!important;background:transparent!important;outline:0!important;flex:1;min-width:0;width:100%;padding:12px 0!important;box-shadow:none!important;font:inherit;color:inherit;margin:0!important;height:auto!important;}' +
        '.apr-f:focus-within{border-color:#83a8d9;box-shadow:0 0 0 2px #b4cbed65;}' +
        '.apr-eye{background:transparent!important;border:0!important;padding:6px!important;color:#1c385a!important;cursor:pointer;width:auto!important;box-shadow:none!important;}' +
        '.apr-note{font-size:11px;color:#788493;line-height:1.7;margin:6px 2px;}' +
        '.apr-sum{display:grid;grid-template-columns:repeat(3,1fr);background:#fff;border:1px solid #d7dce3;border-radius:13px;padding:12px 0;margin-bottom:12px;}' +
        '.apr-stat{text-align:center;}.apr-stat+.apr-stat{border-right:1px solid #d7dce3;}.apr-stat b{display:block;font-size:21px;color:#1c385a;margin-bottom:5px;}' +
        '.apr-stat:nth-child(2) b{color:#008a75;}.apr-stat span{font-size:11px;color:#788493;}' +
        '.apr-search{background:#fff;min-height:52px;margin-bottom:12px;}' +
        '.apr-sec{background:#fff;border:1px solid #d7dce3;border-radius:13px;margin-bottom:11px;overflow:hidden;}' +
        '.apr-head{width:100%;display:flex;align-items:center;gap:10px;padding:14px 12px;background:#1c385a!important;color:#fff!important;text-align:right;border:0;font:inherit;cursor:pointer;border-radius:0!important;}' +
        '.apr-head strong{flex:1;font-size:14px;}.apr-head .apr-count{background:#ffffff19;color:#dce9f2;padding:4px 7px;border-radius:6px;font-size:11px;}' +
        '.apr-head .apr-chv{font-size:12px;transition:transform .15s;}.apr-sec.open .apr-chv{transform:rotate(180deg);}' +
        '.apr-body{display:none;}.apr-sec.open .apr-body{display:block;}' +
        '.apr-tools{display:flex;flex-wrap:wrap;gap:6px;padding:9px;border-bottom:1px solid #d7dce3;align-items:center;background:#f8fafc;}' +
        '.apr-tools span{font-size:10px;color:#788493;margin-left:auto;}' +
        '.apr-tools button{background:#fff;border:1px solid #d7dce3;border-radius:7px;padding:5px 7px;font:inherit;font-size:11px;cursor:pointer;color:#152333;width:auto;}' +
        '.apr-perm{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.55fr);align-items:center;gap:8px;padding:9px 10px;min-height:56px;border-bottom:1px solid #e3e8ee;}' +
        '.apr-perm:nth-child(even){background:#f4f7fa;}.apr-perm:last-child{border-bottom:0;}.apr-pn{font-size:13px;line-height:1.5;}' +
        '.apr-seg{display:flex;gap:2px;background:#e5ebf1;padding:3px;border-radius:9px;min-width:0;}' +
        '.apr-seg button{flex:1;min-width:0;background:transparent;border:0;border-radius:7px;font:inherit;font-size:10px;padding:8px 2px;white-space:nowrap;color:#536174;min-height:34px;cursor:pointer;}' +
        '.apr-seg.three button:nth-child(2){flex:1.5;}.apr-seg button.active{background:#1c385a;color:#fff;font-weight:700;}' +
        '.apr-seg button.active[data-value="0"]{background:#fff;color:#526174;box-shadow:0 1px 3px #23344a15;}' +
        '.apr-empty{text-align:center;background:#fff;padding:16px;border-radius:12px;color:#788493;}' +
        '.apr-hide{display:none!important;}' +
        '.apr-toast{position:fixed;z-index:100000;bottom:88px;left:50%;transform:translateX(-50%);background:#152c47;color:#fff;border-radius:10px;padding:12px 15px;font-size:12px;width:max-content;max-width:90%;line-height:1.6;box-shadow:0 3px 10px #0002;pointer-events:none;}' +
        '.apr-foot{position:sticky;bottom:0;background:#fff;display:flex;gap:8px;padding:12px 14px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #d7dce3;margin:14px -14px 0;z-index:6;}' +
        '.apr-foot button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:46px;border-radius:10px;padding:10px 15px;font:inherit;font-weight:700;white-space:nowrap;border:0;cursor:pointer;}' +
        '.apr-foot .apr-ok{flex:1;background:#1c385a;color:#fff;}.apr-foot .apr-no{background:#dfe5ed;color:#152333;}' +
        'html.apx-role-open .bottom-nav,html.apx-role-open .quick-actions{display:none!important;}' +
        '@media(min-width:560px){.apr-perm{grid-template-columns:1fr 1.2fr;padding:12px 18px;}.apr-seg button{font-size:12px;}}' +
        '@media(max-width:350px){.apr-perm{padding-inline:7px;gap:4px;}.apr-seg button{font-size:9px;}}' +
        'body.dark-mode .apr-link,body.dark-mode .apr-cred,body.dark-mode .apr-sum,body.dark-mode .apr-sec,body.dark-mode .apr-empty,body.dark-mode .apr-foot,body.dark-mode .apr-search{background:#1e293b;color:#f1f5f9;border-color:#334155;}' +
        'body.dark-mode #apx-role-page{color:#f1f5f9;}body.dark-mode .apr-f{background:#0f172a;border-color:#334155;}body.dark-mode .apr-f>i,body.dark-mode .apr-eye,body.dark-mode .apr-cap{color:#93c5fd!important;}' +
        'body.dark-mode .apr-perm{border-color:#334155;}body.dark-mode .apr-perm:nth-child(even){background:#172033;}body.dark-mode .apr-tools{background:#172033;border-color:#334155;}' +
        'body.dark-mode .apr-tools button{background:#0f172a;color:#e2e8f0;border-color:#334155;}body.dark-mode .apr-seg{background:#0f172a;}body.dark-mode .apr-seg button{color:#cbd5e1;}' +
        'body.dark-mode .apr-seg button.active[data-value="0"]{background:#334155;color:#e2e8f0;}body.dark-mode .apr-stat b,body.dark-mode .apr-link .apr-ic,body.dark-mode .apr-intro .apr-ic{color:#93c5fd;}' +
        'body.dark-mode .apr-link .apr-ic,body.dark-mode .apr-intro .apr-ic{background:#0f172a;}body.dark-mode .apr-foot .apr-no{background:#334155;color:#f1f5f9;}';
    (document.head || document.documentElement).appendChild(css);

    // ── وضعیت ──
    var cur = null;        // کاربرِ فعلیِ همین شخص (person.apexUser)
    var assigned = null;   // نقشی که در صفحهٔ نقش تأیید شده و هنوز با «ذخیره فرد» ثبت نشده
    var draft = {};        // صلاحیت‌های در حالِ تنظیم
    var isOpen = false, prevTitle = '';

    function grantsOf(u) {
        if (!u) return {};
        var b = B() || {};
        if (u.grants && typeof u.grants === 'object') { var g0 = clone(u.grants); try { if (b.fillGrants) g0 = b.fillGrants(g0); } catch (e) {} return g0; }
        if (u.role === 'manager' && !u.custom) return { 's.manager': 1 };
        var list = (u.custom && Array.isArray(u.perms)) ? u.perms : ((b.ROLE_PERMS || {})[u.role] || []);
        try { return b.permsToGrants ? b.permsToGrants(list) : {}; } catch (e) { return {}; }
    }
    function statusText() {
        if (assigned && assigned.clear) return 'ورودِ این کارمند با «ذخیره فرد» غیرفعال می‌شود';
        var a = assigned || (cur && cur.userId ? { roleName: cur.roleName || roleFa(cur.role), username: cur.username, grants: grantsOf(cur) } : null);
        if (!a) return LINK_SUB;
        return (a.roleName || '') + ' • ' + (a.username || '') + ' • ' + fa(activeCount(a.grants)) + ' صلاحیت فعال';
    }

    function buildLink() {
        if ($('apx-role-link')) return $('apx-role-link');
        var foot = document.querySelector('#person-form .bill-footer');
        if (!foot || !foot.parentNode) return null;
        var btn = document.createElement('button');
        btn.type = 'button'; btn.id = 'apx-role-link'; btn.className = 'apr-link'; btn.style.display = 'none';
        btn.innerHTML = '<span class="apr-ic"><i class="fas fa-user-shield"></i></span>' +
            '<span class="apr-tx">تعریف نقش و دسترسی<small id="roleStatus">' + LINK_SUB + '</small></span>' +
            '<i class="fas fa-chevron-left apr-chev"></i>';
        foot.parentNode.insertBefore(btn, foot);
        btn.addEventListener('click', openRole);
        var cat = $('person-category');
        if (cat) cat.addEventListener('change', sync);
        return btn;
    }
    function buildPage() {
        if ($('apx-role-page')) return $('apx-role-page');
        var layout = $('person-bill-layout');
        if (!layout) return null;
        var pg = document.createElement('div');
        pg.id = 'apx-role-page'; pg.className = 'apr-hide';
        pg.innerHTML =
            '<div class="apr-intro"><span class="apr-ic"><i class="fas fa-user-shield"></i></span><div><h2>تعریف نقش و دسترسی</h2><p id="apr-for">تنظیم حساب کاربری کارمند</p></div></div>' +
            '<div class="apr-cred"><div class="apr-cap">حساب کاربری</div>' +
            '<div class="apr-f"><i class="fas fa-briefcase"></i><input id="apr-role-name" placeholder="نام نقش (مثلاً فروشنده)" aria-label="نام نقش" autocomplete="off"></div>' +
            '<div class="apr-f"><i class="fas fa-user"></i><input id="apr-username" placeholder="نام کاربری" aria-label="نام کاربری" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" style="text-align:left;direction:ltr;"></div>' +
            '<div class="apr-f"><i class="fas fa-lock"></i><input id="apr-password" type="password" placeholder="پسورد" aria-label="پسورد" dir="ltr" autocomplete="new-password" minlength="8" style="text-align:left;direction:ltr;">' +
            '<button type="button" id="apr-eye" class="apr-eye" aria-label="نمایش یا پنهان کردن پسورد"><i class="fas fa-eye"></i></button></div>' +
            '<p class="apr-note" id="apr-pass-note">پسورد حداقل ۸ حرف باشد.</p>' +
            '<p class="apr-note apr-hide" id="apr-offline" style="color:#b45309;">' + NEED_ONLINE + '</p></div>' +
            '<div class="apr-cap">صلاحیت‌های کارمند</div>' +
            '<div class="apr-sum"><div class="apr-stat"><b id="apr-total"></b><span>تمام صلاحیت‌ها</span></div><div class="apr-stat"><b id="apr-allowed"></b><span>صلاحیت فعال</span></div><div class="apr-stat"><b id="apr-denied"></b><span>بدون دسترسی</span></div></div>' +
            '<div class="apr-f apr-search"><i class="fas fa-search"></i><input id="apr-search" type="search" placeholder="جستجوی صلاحیت" aria-label="جستجوی صلاحیت" autocomplete="off"></div>' +
            '<div id="apr-sections"></div><div id="apr-empty" class="apr-empty apr-hide">صلاحیتی پیدا نشد.</div>' +
            '<p class="apr-note">صلاحیت‌ها ابتدا در فورم کارمند نگهداری می‌شوند؛ ثبت نهایی با ذخیره فرد انجام می‌شود.</p>' +
            '<div class="apr-foot"><button type="button" class="apr-ok" id="apr-apply"><i class="fas fa-check"></i> ذخیره نقش و بازگشت</button>' +
            '<button type="button" class="apr-no" id="apr-cancel">لغو</button></div>';
        layout.appendChild(pg);
        var root = $('apr-sections');
        var ICON = { shield: 'fa-shield-halved', plus: 'fa-square-plus', eye: 'fa-eye', edit: 'fa-pen-to-square', wallet: 'fa-wallet' };
        groups().forEach(function (g) {
            var sec = document.createElement('section');
            sec.className = 'apr-sec' + (g.id === 'special' ? ' open' : ''); sec.dataset.group = g.id;
            var head = document.createElement('button');
            head.type = 'button'; head.className = 'apr-head';
            head.innerHTML = '<i class="fas ' + (ICON[g.icon] || 'fa-shield-halved') + '"></i><strong>' + esc(g.title) + '</strong><span class="apr-count" id="apr-count-' + g.id + '"></span><i class="fas fa-chevron-down apr-chv"></i>';
            head.setAttribute('aria-expanded', sec.classList.contains('open'));
            head.addEventListener('click', function () { sec.classList.toggle('open'); head.setAttribute('aria-expanded', sec.classList.contains('open')); });
            sec.appendChild(head);
            var body = document.createElement('div'); body.className = 'apr-body';
            var opts = g.type === 2 ? [[1, 'مجاز است'], [0, 'مجاز نیست']] : [[2, 'همه'], [1, 'ثبت خود'], [0, 'هیچ‌کدام']];
            if (g.id !== 'special') {
                var tools = document.createElement('div'); tools.className = 'apr-tools';
                tools.innerHTML = '<span>تنظیم یک‌جای بخش</span>';
                (g.type === 2 ? [[1, 'همه مجاز'], [0, 'لغو همه']] : [[2, 'همه'], [1, 'ثبت خود'], [0, 'هیچ‌کدام']]).forEach(function (o) {
                    var bt = document.createElement('button'); bt.type = 'button'; bt.textContent = o[1];
                    bt.addEventListener('click', function () {
                        body.querySelectorAll('.apr-perm:not(.apr-hide)').forEach(function (r) { draft[r.dataset.id] = o[0]; });
                        refresh();
                    });
                    tools.appendChild(bt);
                });
                body.appendChild(tools);
            }
            g.items.forEach(function (it) {
                var r = document.createElement('div'); r.className = 'apr-perm'; r.dataset.id = it[0]; r.dataset.name = it[1];
                var t = document.createElement('span'); t.className = 'apr-pn'; t.textContent = it[1]; r.appendChild(t);
                var seg = document.createElement('div'); seg.className = 'apr-seg' + (g.type === 3 ? ' three' : '');
                seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', it[1]);
                opts.forEach(function (o) {
                    var bt = document.createElement('button'); bt.type = 'button'; bt.dataset.value = o[0]; bt.textContent = o[1];
                    bt.title = (o[0] === 1 && g.type === 3) ? 'ثبت توسط همین کارمند' : o[1];
                    bt.addEventListener('click', function () { draft[it[0]] = o[0]; refresh(); });
                    seg.appendChild(bt);
                });
                r.appendChild(seg); body.appendChild(r);
            });
            sec.appendChild(body); root.appendChild(sec);
        });
        var norm = function (s) { return String(s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, ' ').trim(); };
        $('apr-search').addEventListener('input', function () {
            var q = norm(this.value), hits = 0;
            Array.prototype.forEach.call(root.children, function (sec) {
                var n = 0;
                sec.querySelectorAll('.apr-perm').forEach(function (row) { var hit = !q || norm(row.dataset.name).indexOf(q) !== -1; row.classList.toggle('apr-hide', !hit); if (hit) n++; });
                sec.classList.toggle('apr-hide', n === 0);
                if (q && n) { sec.classList.add('open'); sec.querySelector('.apr-head').setAttribute('aria-expanded', 'true'); }
                hits += n;
            });
            $('apr-empty').classList.toggle('apr-hide', hits > 0);
        });
        $('apr-eye').addEventListener('click', function () {
            var p = $('apr-password'); p.type = p.type === 'password' ? 'text' : 'password';
            this.innerHTML = '<i class="fas ' + (p.type === 'password' ? 'fa-eye' : 'fa-eye-slash') + '"></i>';
        });
        $('apr-apply').addEventListener('click', applyRole);
        $('apr-cancel').addEventListener('click', function () { show(false); });
        // دکمهٔ برگشتِ هدر (و برگشتِ اندروید که همین دکمه را می‌زند): وقتی صفحهٔ نقش باز است فقط به فورمِ
        // کارمند برمی‌گردد (روی window تا پیش از پرسشِ «خروج از فرم» اجرا شود)
        window.addEventListener('click', function (e) {
            if (!isOpen) return;
            var bk = e.target && e.target.closest ? e.target.closest('#person-form .btn-back-header') : null;
            if (!bk) return;
            e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
            show(false);
        }, true);
        return pg;
    }
    function refresh() {
        var act = 0;
        groups().forEach(function (g) {
            var n = 0, sec = document.querySelector('#apr-sections [data-group="' + g.id + '"]');
            g.items.forEach(function (it) {
                var v = draft[it[0]] || 0; if (v) n++;
                if (sec) sec.querySelectorAll('[data-id="' + it[0] + '"] .apr-seg button').forEach(function (b) {
                    var sel = +b.dataset.value === v; b.classList.toggle('active', sel); b.setAttribute('aria-pressed', sel);
                });
            });
            act += n;
            var c = $('apr-count-' + g.id); if (c) c.textContent = fa(n) + ' از ' + fa(g.items.length);
        });
        var t = total();
        $('apr-total').textContent = fa(t); $('apr-allowed').textContent = fa(act); $('apr-denied').textContent = fa(t - act);
    }
    function show(on) {
        var pg = buildPage(); if (!pg) return;
        var layout = $('person-bill-layout'), body = layout ? layout.querySelector('.bill-body') : null, title = $('person-form-title');
        if (on && !isOpen) prevTitle = title ? title.textContent : '';
        isOpen = !!on;
        if (body) body.classList.toggle('apr-hide', isOpen);
        pg.classList.toggle('apr-hide', !isOpen);
        document.documentElement.classList.toggle('apx-role-open', isOpen);
        if (title) title.textContent = isOpen ? 'تعریف نقش' : (prevTitle || 'ثبت کارمند');
        try { var sc = document.querySelector('#person-form'); if (sc) sc.scrollTop = 0; window.scrollTo(0, 0); } catch (e) {}
    }
    function openRole() {
        if (!buildPage()) return;
        var src = assigned && !assigned.clear ? assigned : null;
        draft = src ? clone(src.grants) : grantsOf(cur);
        $('apr-role-name').value = src ? src.roleName : (cur && cur.userId ? (cur.roleName || roleFa(cur.role)) : '');
        $('apr-username').value = src ? src.username : (cur && cur.userId && !(assigned && assigned.clear) ? (cur.username || '') : '');
        $('apr-password').value = src ? (src.password || '') : '';
        $('apr-password').type = 'password'; $('apr-eye').innerHTML = '<i class="fas fa-eye"></i>';
        var hasUser = !!(cur && cur.userId);
        $('apr-password').placeholder = hasUser ? 'پسورد (برای تغییر بنویسید)' : 'پسورد';
        $('apr-pass-note').textContent = hasUser ? 'پسورد حداقل ۸ حرف باشد. برای نگه‌داشتنِ پسوردِ فعلی خالی بگذارید.' : 'پسورد حداقل ۸ حرف باشد.';
        $('apr-offline').classList.toggle('apr-hide', online());
        var nm = $('person-name'), n = nm ? String(nm.value || '').trim() : '';
        $('apr-for').textContent = n ? 'کارمند: ' + n : 'تنظیم حساب کاربری کارمند';
        $('apr-search').value = ''; $('apr-search').dispatchEvent(new Event('input'));
        refresh(); show(true);
    }
    var _toastT = null;
    function toast(t) {
        // مثلِ فایلِ نمونه: پیامِ کوتاه پایینِ صفحه که جلوی لمسِ دکمه‌ها را نمی‌گیرد
        var el = $('apr-toast');
        if (!el) { el = document.createElement('div'); el.id = 'apr-toast'; el.className = 'apr-toast'; el.setAttribute('role', 'status'); (document.body || document.documentElement).appendChild(el); }
        el.textContent = t; el.classList.remove('apr-hide');
        clearTimeout(_toastT); _toastT = setTimeout(function () { el.classList.add('apr-hide'); }, 2600);
    }
    function applyRole() {
        var rn = String($('apr-role-name').value || '').trim();
        var un = String($('apr-username').value || '').trim().toLowerCase();
        var pw = $('apr-password').value || '';
        var hasUser = !!(cur && cur.userId);
        // کارمندی که کاربر دارد و نام کاربری‌اش پاک شد → ورودش غیرفعال شود (همان منطقِ قبلی)
        if (!un && hasUser) {
            if (!window.confirm('نام کاربری خالی است. ورودِ این کارمند غیرفعال شود؟ (اطلاعاتش می‌ماند)')) return;
            assigned = { clear: true };
            $('roleStatus').textContent = statusText(); show(false); return;
        }
        if (!rn || !un) { msg('نام نقش و نام کاربری را وارد کنید.'); return; }
        if (!RX.test(un)) { msg(ERR.bad_username); return; }
        if ((!hasUser || pw) && pw.length < 8) { msg(ERR.weak_password); return; }
        assigned = { roleName: rn, username: un, password: pw, grants: clone(draft) };
        $('roleStatus').textContent = statusText();
        show(false);
        toast('نقش به فورم کارمند اضافه شد.');
    }
    function sync() {
        var l = buildLink(); if (!l) return;
        var on = isEmp() && allowed();
        l.style.display = on ? '' : 'none';
        if (!on && isOpen) show(false);
        // عنوانِ پنجره مثلِ فایلِ نمونه: «ثبت کارمند» (و هنگامِ بازبودنِ صفحهٔ نقش «تعریف نقش»)
        var t = $('person-form-title'), f = $('personForm');
        if (t && !isOpen && f && !f.dataset.editId && (t.textContent === 'ثبت شخص' || t.textContent === 'ثبت کارمند')) t.textContent = isEmp() ? 'ثبت کارمند' : 'ثبت شخص';
        var st = $('roleStatus'); if (st) st.textContent = statusText();
    }
    function fill(person) {
        if (!buildLink()) return;
        if (isOpen) show(false);
        cur = (person && person.apexUser) || null;
        assigned = null; draft = {};
        sync();
    }

    var _origMode = window._apexPersonEmpMode;
    if (typeof _origMode === 'function') {
        window._apexPersonEmpMode = function () { var r = _origMode.apply(this, arguments); try { sync(); } catch (e) {} return r; };
    }
    var _origLoad = window._apexEmpFormLoad;
    if (typeof _origLoad === 'function') {
        window._apexEmpFormLoad = function (person) { var r = _origLoad.apply(this, arguments); try { fill(person); } catch (e) {} return r; };
    }

    var ERR = {
        forbidden: 'شما صلاحیتِ ساختن و تغییرِ کاربران را ندارید.',
        bad_username: 'نام کاربری باید ۳ تا ۳۲ حرفِ انگلیسیِ کوچک، عدد، نقطه، خط تیره یا زیرخط باشد و با حرف یا عدد شروع شود.',
        bad_role: 'نقش را تعریف کنید.',
        username_taken: 'این نام کاربری قبلاً گرفته شده است؛ نامِ دیگری بنویسید.',
        weak_password: 'پسورد حداقل ۸ حرف باشد.',
        owner_fixed: 'حسابِ مالک را نمی‌توان از اینجا تغییر داد.',
        not_member: 'این کاربر در این کسب‌وکار نیست.'
    };
    function errText(e) {
        if (e && e.message === 'no_session') return 'برای ساختنِ کاربر باید با حسابِ ابری وارد باشید و اتصالِ انترنت برقرار باشد.';
        if (e && e.status === 404) return 'بخشِ کاربران هنوز در سرور فعال نشده است.';
        return 'ذخیرهٔ کاربر ناموفق بود؛ اتصالِ انترنت را بررسی کنید و دوباره کوشش کنید.';
    }
    var _pass = null, _busy = false;
    function submitBtn() { return document.querySelector('#personForm [type="submit"]'); }
    function setBusy(on) { _busy = on; var b = submitBtn(); if (b) b.disabled = !!on; }
    function rerun(apexUser, after) {
        _pass = apexUser;
        try { window.savePerson(); } finally { _pass = null; }
        assigned = null;
        if (after) try { after(); } catch (e) {}
    }
    function sameSet(a, b) { a = (a || []).slice().sort(); b = (b || []).slice().sort(); return a.join('|') === b.join('|'); }

    // تصمیم هنگامِ «ذخیره فرد»: true = ذخیرهٔ عادی ادامه یابد؛ false = اول کاربر در سرور ثبت شود (بعد خودکار ذخیره می‌شود)
    function decide(pd) {
        if (!pd || pd.category !== 'کارمند' || !allowed() || !assigned) return true;
        if (isOpen) show(false);
        var b = B();
        var editId = ($('personForm') && $('personForm').dataset.editId) || '';
        if (assigned.clear) {
            if (!(cur && cur.userId)) { assigned = null; return true; }
            if (!online()) { msg(NEED_ONLINE); return false; }
            if (navigator.onLine === false) { msg('برای غیرفعال‌کردنِ ورودِ کارمند، اتصالِ انترنت لازم است.'); return false; }
            setBusy(true);
            b.rpc('apex_staff_disable', { p_ws: b.wsId(), p_user: cur.userId }).then(function (res) {
                setBusy(false);
                if (!res || (!res.ok && res.error !== 'not_member')) { msg(ERR[res && res.error] || errText(null)); return; }
                rerun('clear');
            }, function (e) { setBusy(false); msg(errText(e)); });
            return false;
        }
        var g = assigned.grants || {};
        var special = (g['s.manager'] || 0) > 0;
        var role = special ? 'manager' : 'accountant';
        var perms = special ? null : (b.grantsToPerms ? b.grantsToPerms(g) : []);
        var custom = !special;
        var un = assigned.username, pw = assigned.password || '';
        var au = { username: un, role: role, custom: custom, perms: perms, roleName: assigned.roleName, grants: clone(g), userId: cur && cur.userId };
        // نام کاربری، پسورد و صلاحیت‌های سرور تغییر نکرده → فقط نام نقش/صلاحیت‌های ریز در رکورد ذخیره می‌شود
        if (cur && cur.userId && cur.username === un && !pw && cur.role === role && !!cur.custom === custom && (!custom || sameSet(cur.perms, perms))) {
            rerun(au); return false;
        }
        if (!RX.test(un)) { msg(ERR.bad_username); return false; }
        if ((!(cur && cur.userId) || pw) && pw.length < 8) { msg(ERR.weak_password); return false; }
        if (!online()) { msg(NEED_ONLINE); return false; }
        if (navigator.onLine === false) { msg('برای ساختن یا تغییرِ کاربر، اتصالِ انترنت لازم است.'); return false; }
        setBusy(true);
        b.rpc('apex_staff_save', {
            p_ws: b.wsId(), p_username: un, p_password: pw || null, p_role: role,
            p_perms: perms, p_person_id: editId ? String(editId) : null, p_name: pd.name || null
        }).then(function (res) {
            setBusy(false);
            if (!res || !res.ok) { msg(ERR[res && res.error] || errText(null)); return; }
            au.username = res.username || un; au.userId = res.user_id;
            rerun(au, editId ? null : function () {
                // شخصِ تازه: شناسهٔ شخص را به کاربر وصل کن (بی‌رمز = رمز تغییر نمی‌کند)
                var p = null; try { p = (db.getPersons() || []).find(function (x) { return x.apexUser && x.apexUser.userId === res.user_id; }); } catch (e) {}
                if (p) b.rpc('apex_staff_save', { p_ws: b.wsId(), p_username: au.username, p_password: null, p_role: role,
                    p_perms: perms, p_person_id: String(p.id), p_name: p.name || null }).catch(function () {});
            });
        }, function (e) { setBusy(false); msg(errText(e)); });
        return false;
    }
    var _origCollect = window._apexEmpCollect;
    if (typeof _origCollect !== 'function') return;
    window._apexEmpCollect = function (pd) {
        var r = _origCollect.apply(this, arguments);
        if (r === false) return false;
        if (_pass) { pd.apexUser = (_pass === 'clear') ? null : _pass; return r; }
        if (_busy) return false;
        if (decide(pd) === false) return false;
        return r;
    };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.3) «ثبت توسط»: کاربر، نقش، تاریخ و ساعتِ ثبت — و جداگانه آخرین ویرایش
//  فقط دو فیلدِ اطلاعاتی (createdBy / updatedBy) به رکورد افزوده می‌شود؛ هیچ محاسبه‌ای
//  به آن‌ها وابسته نیست. رکوردهای قدیمی (پیش از این نسخه) به نامِ مالک با زمانِ خودِ رکورد.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexStampBy) return;
    window.__apexStampBy = true;
    var WD = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
    var ROLE_FA = { owner: 'مالک', manager: 'مدیر', accountant: 'حسابدار', cashier: 'فروشنده / صندوق‌دار', storekeeper: 'انباردار', viewer: 'بیننده' };
    function B() { return window.APEX_BRIDGE || null; }
    function ownerName() {
        var n = '';
        // (APEX 2.1.8) نامِ حسابِ ذخیره‌شده روی دستگاه فقط وقتی که همان حسابِ واردشدهٔ فعلی باشد؛ پیش‌تر نامِ
        // حسابِ دیگری که قبلاً روی همین دستگاه وارد شده بود (مثلاً فروشگاهِ دیگر) به‌عنوانِ «مالک» ثبت می‌شد.
        var se = '';
        try { var ss = JSON.parse(localStorage.getItem('jouya_sync_session') || 'null'); if (ss && ss.email) se = String(ss.email).trim().toLowerCase(); } catch (e) {}
        try { var a = JSON.parse(localStorage.getItem('jouya_user_account') || 'null'); if (a && a.fullName && (!se || !a.email || String(a.email).trim().toLowerCase() === se)) n = String(a.fullName).trim(); } catch (e) {}
        if (!n) { try { var s = JSON.parse(localStorage.getItem('settings') || '{}') || {}; n = String(s.storeOwner || s.ownerName || '').trim(); } catch (e) {} }
        return n || 'مالک';
    }
    function who() {
        var b = B(), u = null;
        try { u = b && b.user ? b.user() : null; } catch (e) {}
        var role = (u && u.role) || 'owner';
        var name = (u && u.name) || '';
        if (role === 'owner') name = ownerName();   // (2.1.8) مالکِ فروشگاه همیشه با نامِ مالکِ همین فروشگاه
        if (!name && u && u.login) { try { name = b.loginLabel(u.login); } catch (e) { name = u.login; } }
        return { userId: (u && u.userId) || null, name: name || '—', role: role, at: new Date().toISOString() };
    }
    function roleFa(r) { var b = B(); try { if (b && b.roleFa) { var f = b.roleFa(r); if (f && f !== r) return f; } } catch (e) {} return ROLE_FA[r] || r || ''; }

    // ── مهر زدن هنگامِ ذخیره (ثبتِ تازه → createdBy؛ ویرایشِ رکوردِ موجود → updatedBy) ──
    var LISTS = { savePerson: 'getPersons', saveProduct: '_getProductsRaw', saveTransaction: 'getTransactions', saveExpense: 'getExpenses' };
    function wrapOn(inst) {
        if (!inst || inst.__apexStamped) return;
        inst.__apexStamped = true;
        Object.keys(LISTS).forEach(function (m) {
            var orig = inst[m];
            if (typeof orig !== 'function') return;
            inst[m] = function (data) {
                var arg = data;
                try {
                    if (data && typeof data === 'object' && !Array.isArray(data)) {
                        var getter = inst[LISTS[m]] || (m === 'saveProduct' ? inst.getProducts : null);
                        var exists = false;
                        if (data.id != null && typeof getter === 'function') {
                            var list = getter.call(inst) || [];
                            for (var i = 0; i < list.length; i++) if (list[i] && list[i].id == data.id) { exists = true; break; }
                        }
                        arg = Object.assign({}, data);
                        if (exists) arg.updatedBy = who();
                        else if (!arg.createdBy) arg.createdBy = who();
                    }
                } catch (e) { arg = data; }
                return orig.call(this, arg);
            };
            try { for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) inst[m][k] = orig[k]; } catch (e) {}
        });
    }
    try { if (typeof db !== 'undefined') wrapOn(db); } catch (e) {}
    document.addEventListener('DOMContentLoaded', function () { try { if (window.db) wrapOn(window.db); } catch (e) {} });

    // ── نمایش ──
    function fmtIso(iso) {
        var t = Date.parse(iso); if (isNaN(t)) return String(iso || '');
        var n = new Date(t), d = new Date(t + (270 + n.getTimezoneOffset()) * 60000);   // ساعتِ افغانستان
        var dp = '';
        try { if (typeof PersianDate !== 'undefined') dp = new PersianDate(d).format('YYYY/MM/DD'); } catch (e) {}
        if (!dp) dp = d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
        var h = d.getHours(), ap = h >= 12 ? 'PM' : 'AM', h12 = h % 12 || 12;
        var p2 = function (x) { return x < 10 ? '0' + x : '' + x; };
        var out = WD[d.getDay()] + '  ' + dp + '  ' + h12 + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()) + ' ' + ap;
        try { if (typeof getNumberSystem === 'function' && getNumberSystem() === 'fa' && typeof toPersianDigits === 'function') out = toPersianDigits(out); } catch (e) {}
        return out;
    }
    function timeOf(by, fallback) {
        if (by && by.at) return fmtIso(by.at);
        var f = fallback || '';
        if (/^\d{4}-\d{2}-\d{2}T/.test(f)) return fmtIso(f);
        try { if (typeof getNumberSystem === 'function' && getNumberSystem() === 'fa' && typeof toPersianDigits === 'function') f = toPersianDigits(f); } catch (e) {}
        return f;
    }
    function label(by) {
        if (!by) return ownerName() + ' (' + roleFa('owner') + ')';
        var r = roleFa(by.role);
        // (2.1.8) رکوردهای «مالک» با نامِ مالکِ همین فروشگاه نشان داده می‌شوند (نامِ ذخیره‌شدهٔ قدیمی گاهی از حسابِ دیگری بود)
        var nm = (by.role === 'owner') ? ownerName() : (by.name || '—');
        return nm + (r ? ' (' + r + ')' : '');
    }
    function paint(userId, dtId, rec) {
        var u = document.getElementById(userId), t = document.getElementById(dtId);
        if (!rec) return;
        if (u) u.textContent = label(rec.createdBy);
        if (t) {
            var s = timeOf(rec.createdBy, rec.createdAt || rec.date || '');
            if (rec.updatedBy) s += '  •  آخرین ویرایش: ' + label(rec.updatedBy) + '  ' + timeOf(rec.updatedBy, '');
            t.textContent = s;
        }
    }
    function find(getter, id) {
        try { var l = (typeof db !== 'undefined' && db[getter]) ? db[getter]() : []; for (var i = 0; i < l.length; i++) if (l[i] && l[i].id == id) return l[i]; } catch (e) {}
        return null;
    }
    function after(name, fn) {
        var orig = window[name];
        if (typeof orig !== 'function') return;
        window[name] = function () { var r = orig.apply(this, arguments); try { fn.apply(this, arguments); } catch (e) {} return r; };
    }
    // ساعتِ زندهٔ فوتر جای «زمانِ ثبت» را می‌گرفت؛ حالا فوتر زمانِ خودِ رکورد را نشان می‌دهد
    window._psdClockTick = function () {};
    window._pdClockTick = function () {};
    after('_renderPersonDetail', function (id) { paint('psd-user', 'psd-datetime', find('getPersons', id)); });
    after('_renderProductDetail', function (id) {
        paint('pdc-user', 'pdc-datetime', find('getProducts', id) || find('_getProductsRaw', id));
    });
    after('showTxDetail', function (id) { paint('txd-user', 'txd-datetime', (id && typeof id === 'object') ? id : find('getTransactions', id)); });
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.3) پس از دریافتِ اطلاعات از سرور، نام/لوگوی فروشگاه در سایدبار و داشبورد
//  همان لحظه تازه شود (روی دستگاهِ تازه قبلاً «فروشگاه من» می‌ماند). فقط نمایش.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof window === 'undefined' || window.__apexHeaderRefresh) return;
    window.__apexHeaderRefresh = true;
    var t = null;
    window.addEventListener('jouya-data-change', function (e) {
        if (!(e && e.detail && e.detail.remote)) return;
        clearTimeout(t);
        t = setTimeout(function () {
            try { if (typeof updateHeaderInfo === 'function') updateHeaderInfo(); } catch (x) {}
            try { if (typeof _renderDashboardStoreInfo === 'function') _renderDashboardStoreInfo(); } catch (x) {}
        }, 300);
    });
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.5) بل‌های فروش و خرید: «اطلاعات بیشتر» بدونِ باز/بسته شدن (نصفِ ارتفاعِ قبلی) و
//  فیلدِ تازهٔ «جزئیات در بل» پیش از آن. متنِ «جزئیات در بل» روی همان سند (billDetails) ذخیره و در
//  چاپِ بل زیرِ سطرِ «باقیمانده» و بالای آدرسِ فوتر، به‌صورتِ یک سطرِ منظم می‌آید.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexBillDetails) return;
    window.__apexBillDetails = true;
    var FORMS = [
        { key: 'sales', section: 'sales-form', form: 'salesForm', types: ['فروش', 'پیش‌فاکتور'] },
        { key: 'purchase', section: 'purchase-form', form: 'purchaseForm', types: ['خرید'] }
    ];
    function $(id) { return document.getElementById(id); }
    var css = document.createElement('style');
    css.id = 'apex-215-billdet-css';
    css.textContent =
        '.bill-receive-row.apx-no-more{grid-template-columns:1.8fr 1fr !important;}' +
        '.apx-note-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;}' +
        '.apx-note-grid > .bill-field.bill-field-textarea{margin-top:0 !important;padding-top:6px !important;padding-bottom:6px !important;}' +
        '.apx-note-grid textarea{height:2.4em !important;min-height:2.4em !important;resize:vertical;}' +
        '@media (max-width:768px){.apx-note-grid{grid-template-columns:1fr;gap:10px;}.bill-receive-row.apx-no-more{grid-template-columns:1fr !important;}}' +
        '.section.apex-dlg .apx-note-grid{grid-template-columns:1fr !important;}';
    (document.head || document.documentElement).appendChild(css);

    function build(f) {
        var panel = $(f.key + '-more-panel'), notes = $(f.key + '-notes');
        if (!panel || !notes) return false;
        if ($(f.key + '-bill-details')) return true;
        // دکمهٔ «اطلاعات بیشتر» برداشته و بخش همیشه باز
        var tg = document.querySelector('#' + f.section + ' .bill-more-toggle[onclick*="billToggleMore(\'' + f.key + '\')"]');
        if (tg) { tg.style.display = 'none'; if (tg.parentNode && tg.parentNode.classList.contains('bill-receive-row')) tg.parentNode.classList.add('apx-no-more'); }
        panel.classList.add('open', 'apex-more-always');
        var nf = notes.closest('.bill-field');
        if (!nf) return false;
        var grid = document.createElement('div');
        grid.className = 'apx-note-grid';
        nf.parentNode.insertBefore(grid, nf);
        var df = document.createElement('div');
        df.className = 'bill-field bill-field-textarea';
        df.innerHTML = '<textarea id="' + f.key + '-bill-details" rows="1" placeholder="جزئیات در بل" aria-label="جزئیات در بل"></textarea>';
        grid.appendChild(df);
        grid.appendChild(nf);
        notes.setAttribute('rows', '1');
        notes.setAttribute('placeholder', 'اطلاعات بیشتر');
        notes.setAttribute('aria-label', 'اطلاعات بیشتر');
        return true;
    }
    function buildAll() { var ok = true; FORMS.forEach(function (f) { if (!build(f)) ok = false; }); return ok; }
    if (!buildAll()) {
        var tries = 0, t = setInterval(function () { if (buildAll() || ++tries > 60) clearInterval(t); }, 500);
    }

    function activeForm(type) {
        for (var i = 0; i < FORMS.length; i++) {
            var f = FORMS[i];
            if (f.types.indexOf(type) === -1) continue;
            var sec = $(f.section);
            if (sec && sec.classList.contains('active')) return f;
        }
        return null;
    }
    // ثبت: «جزئیات در بل» روی همان سند (فقط وقتی همان فرم باز است)
    function wrapSave() {
        if (typeof db === 'undefined' || !db || typeof db.saveTransaction !== 'function') return false;
        if (db.saveTransaction.__apxBillDet) return true;
        var orig = db.saveTransaction;
        var w = function (tx) {
            try {
                if (tx && typeof tx === 'object') {
                    var f = activeForm(tx.type);
                    var el = f && $(f.key + '-bill-details');
                    if (el) tx.billDetails = String(el.value || '').trim();
                }
            } catch (e) {}
            return orig.apply(this, arguments);
        };
        w.__apxBillDet = true;
        db.saveTransaction = w;
        return true;
    }
    // بلِ تازه = خالی؛ ویرایشِ بل = همان متنِ ذخیره‌شده
    function fillAfterInit(f) {
        var el = $(f.key + '-bill-details');
        if (el) el.value = '';
        setTimeout(function () {
            try {
                var fm = $(f.form), id = fm && fm.dataset.editId;
                var x = $(f.key + '-bill-details');
                if (!id || !x) return;
                var tx = ((db.getTransactions && db.getTransactions()) || []).find(function (t) { return t && String(t.id) === String(id); });
                if (tx) x.value = tx.billDetails || '';
            } catch (e) {}
        }, 0);
    }
    function wrapInit(name, f) {
        var o = window[name];
        if (typeof o !== 'function' || o.__apxBillDet) return typeof o === 'function';
        var w = function () { var r = o.apply(this, arguments); try { fillAfterInit(f); } catch (e) {} return r; };
        w.__apxBillDet = true;
        try { window[name] = w; } catch (e) {}
        return true;
    }
    function wrapReset(name, f) {
        var o = window[name];
        if (typeof o !== 'function' || o.__apxBillDet) return;
        var w = function () { var r = o.apply(this, arguments); try { var el = $(f.key + '-bill-details'); if (el) el.value = ''; } catch (e) {} return r; };
        w.__apxBillDet = true;
        try { window[name] = w; } catch (e) {}
    }
    var n = 0, it = setInterval(function () {
        var a = wrapSave();
        var b = wrapInit('initSalesForm', FORMS[0]) & wrapInit('initPurchaseForm', FORMS[1]);
        wrapReset('resetSalesForm', FORMS[0]); wrapReset('resetPurchaseForm', FORMS[1]);
        if ((a && b) || ++n > 60) clearInterval(it);
    }, 300);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.5) جستجوها با هر ورودِ تازه ریست می‌شوند: ورود به «اشخاص»، «اجناس» یا «خدمات» از هر
//  جای دیگر (داشبورد، بل، انتخابگر و…) با جستجوی خالی و فهرستِ کامل است. برگشت از صفحه‌های همان
//  فهرست (جزئیات، فورم، معاملات) جستجو را نگه می‌دارد. فهرست‌های بازِ جستجوی بل هم با رفتن بسته می‌شوند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexSearchReset) return;
    window.__apexSearchReset = true;
    var LISTS = {
        'persons-list': { input: 'global-search-persons', kids: ['person-detail', 'person-form', 'person-transactions-list', 'person-info-list', 'tx-detail'] },
        'products-list': { input: 'global-search-products', kids: ['product-detail', 'product-form', 'product-inout-list', 'product-adj-form', 'tx-detail'] },
        'services-list': { input: 'global-search-services', kids: ['service-form'] }
    };
    function closeDrops() {
        try { if (typeof _apexPsnClose === 'function') _apexPsnClose(); } catch (e) {}
        try {
            var bdd = document.getElementById('_psr_body_dd');
            if (bdd && bdd.style.display !== 'none') {
                bdd.style.display = 'none'; bdd.innerHTML = '';
                if (bdd._scrollHandler) { window.removeEventListener('scroll', bdd._scrollHandler, true); bdd._scrollHandler = null; }
            }
        } catch (e) {}
    }
    function wrap() {
        var o = window.showSection;
        if (typeof o !== 'function') return false;
        if (o.__apxSearchReset) return true;
        var w = function (id) {
            try {
                var act = document.querySelector('.section.active');
                var prev = act ? act.id : '';
                var L = LISTS[id];
                if (L && prev !== id && L.kids.indexOf(prev) === -1) {
                    var el = document.getElementById(L.input);
                    if (el && el.value) { el.value = ''; try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) {} }
                }
                if (prev !== id) closeDrops();
            } catch (e) {}
            return o.apply(this, arguments);
        };
        w.__apxSearchReset = true;
        // نشانه‌های بسته‌بندی‌های دیگر (مثلِ کنترلِ نقش) روی همان تابع بماند
        try { Object.keys(o).forEach(function (k) { if (!(k in w)) w[k] = o[k]; }); } catch (e) {}
        try { window.showSection = w; } catch (e) {}
        return true;
    }
    if (!wrap()) { var n = 0, t = setInterval(function () { if (wrap() || ++n > 60) clearInterval(t); }, 300); }
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.5) داشبورد: هر کارت دکمهٔ «بستن» دارد؛ کارتِ بسته‌شده پنهان و کارت‌های دیگرِ همان
//  ستون/ناحیه جایش را می‌گیرند. از منوی سه‌نقطهٔ کنارِ زنگِ اعلانات با تیکِ هر کارت دوباره در
//  جای خودش برمی‌گردد. انتخاب‌ها فقط روی همین دستگاه نگه داشته می‌شوند (به داده‌ها کاری ندارد).
//  کارتِ تازهٔ «گردش محصولات»: ۱۰ گردشِ آخرِ اجناس (فروش، خرید، برگشت‌ها) با طرفِ حساب و قیمت؛
//  کلیک روی هر سطر همان بل را باز می‌کند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexDashCards) return;
    window.__apexDashCards = true;
    var PUMP = /apexps|pump/i.test(String((window.APEX_BRIDGE && window.APEX_BRIDGE.module) || '')) || !!document.getElementById('nd-meters-card');
    var KEY = 'apex-dash-hidden-cards';
    var CARDS = [
        ['quick', '.nd-quick'], ['fx', '.nd-fx'], ['fin', '.nd-fin'], ['chart', '.nd-chart'], ['cats', '.nd-cats'],
        ['meters', '.nd-meters'], ['recent', '.nd-recent'], ['moves', '.nd-moves'], ['lists', '.nd-lists']
    ];
    function $(s) { return document.querySelector(s); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function getHidden() { try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
    function setHidden(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} }
    function cardEl(sel) { return document.querySelector('#dashboard ' + sel); }
    // کارتی که خودِ برنامه همیشه پنهان نگه می‌دارد (مثلاً «کتگوری» در پمپ) مدیریت نمی‌شود
    function managed() {
        return CARDS.filter(function (c) {
            var el = cardEl(c[1]);
            return el && !(el.getAttribute('aria-hidden') === 'true' && !el.classList.contains('apx-dc-off'));
        });
    }
    function titleOf(el) { var t = el && el.querySelector('.nd-card-title'); return t ? t.textContent.trim() : ''; }

    var css = document.createElement('style');
    css.id = 'apex-215-dash-css';
    css.textContent =
        '#dashboard .nd-card.apx-dc-off{display:none !important;}' +
        '#dashboard .apx-dc-empty{display:none !important;}' +
        '#dashboard .nd-card-head .apx-dc-x{flex:0 0 auto;width:24px;height:24px;border:0;border-radius:7px;background:transparent;color:var(--nd-text-soft,#64748b);cursor:pointer;display:inline-grid;place-items:center;font-size:.8rem;padding:0;margin-inline-start:auto;}' +
        '#dashboard .nd-card-head .apx-dc-x:hover{background:rgba(220,38,38,.10);color:#dc2626;}' +
        '#dashboard .nd-card-head .nd-seeall + .apx-dc-x,#dashboard .nd-card-head .nd-card-act + .apx-dc-x{margin-inline-start:6px;}' +
        // (2.1.32) «مشاهده همه» کنارِ دکمهٔ بستن (×) — نه در وسطِ سرِ کارت
        '#dashboard .nd-card-head > .nd-seeall{margin-inline-start:auto;}' +
        // (2.1.33) دکمهٔ ویرایشِ «نرخ ارز» (و هر دکمهٔ عملِ سرِ کارت) کنارِ دکمهٔ بستن (×)
        '#dashboard .nd-card-head > .nd-card-act{margin-inline-start:auto;}' +
        '#dashboard .nd-cols.apx-dc-solo > .nd-colA,#dashboard .nd-cols.apx-dc-solo > .nd-colB{flex:1 1 auto !important;max-width:100% !important;}' +
        '#dashboard .nd-card.apx-dc-fill{flex:1 1 auto !important;}' +
        '.apx-dc-menu{position:fixed;z-index:100050;min-width:220px;max-width:92vw;background:var(--nd-card,#fff);color:var(--nd-text,#0f172a);border:1px solid var(--nd-border,#e2e8f0);border-radius:12px;box-shadow:0 10px 30px rgba(15,23,42,.18);padding:8px;direction:rtl;font-family:inherit;}' +
        '.apx-dc-menu h4{margin:2px 6px 6px;font-size:.8rem;color:var(--nd-text-soft,#64748b);font-weight:700;}' +
        '.apx-dc-menu label{display:flex;align-items:center;gap:10px;padding:8px 8px;border-radius:8px;cursor:pointer;font-size:.86rem;font-weight:600;}' +
        '.apx-dc-menu label:hover{background:var(--nd-card-head,#f1f5f9);}' +
        '.apx-dc-menu input{width:17px;height:17px;accent-color:#1e3a5f;margin:0;flex:0 0 auto;}' +
        '.apx-dc-menu .apx-dc-all{display:block;width:100%;margin-top:6px;border:0;border-top:1px solid var(--nd-border,#e2e8f0);background:transparent;color:#1e3a5f;font:inherit;font-weight:700;font-size:.8rem;padding:9px 6px 4px;cursor:pointer;text-align:center;}' +
        'body.dark-mode .apx-dc-menu .apx-dc-all{color:#93c5fd;}' +
        '#dashboard .nd-recent-table.nd-moves-table th:nth-child(1),#dashboard .nd-recent-table.nd-moves-table td:nth-child(1){width:31%;}' +
        '#dashboard .nd-recent-table.nd-moves-table th:nth-child(2),#dashboard .nd-recent-table.nd-moves-table td:nth-child(2){width:23%;}' +
        '#dashboard .nd-recent-table.nd-moves-table th:nth-child(3),#dashboard .nd-recent-table.nd-moves-table td:nth-child(3){width:24%;}' +
        '#dashboard .nd-recent-table.nd-moves-table th:nth-child(4),#dashboard .nd-recent-table.nd-moves-table td:nth-child(4){width:22%;}' +
        '.dash-topbar #apx-dc-kebab{padding:6px 6px;}' +
        '@media (max-width:480px){.dash-topbar .dash-topbar-left .dash-topbar-bell{padding:6px 5px;}.dash-topbar #apx-dc-kebab{padding:6px 3px;font-size:1.1rem;}' +
        '#dashboard .nd-recent-table.nd-moves-table th:nth-child(1),#dashboard .nd-recent-table.nd-moves-table td:nth-child(1){width:26%;}' +
        '#dashboard .nd-recent-table.nd-moves-table th:nth-child(2),#dashboard .nd-recent-table.nd-moves-table td:nth-child(2){width:20%;}' +
        '#dashboard .nd-recent-table.nd-moves-table th:nth-child(4),#dashboard .nd-recent-table.nd-moves-table td:nth-child(4){width:30%;}}' +
        // گوشی‌های باریک: جای دکمهٔ سه‌نقطه — تاریخ/ساعت کمی ریزتر و هرگز بیرون از نوار نمی‌زند
        '@media (max-width:400px){.dash-topbar .dash-topbar-datetime{font-size:.56rem !important;min-width:0;overflow:hidden;}' +
        '.dash-topbar .dash-topbar-left .dash-topbar-bell{padding:6px 4px;}.dash-topbar #apx-dc-kebab{padding:6px 2px;}}' +
        '#dashboard .nd-mv-qty{display:block;font-size:.66rem;color:var(--nd-text-soft,#64748b);overflow:hidden;text-overflow:ellipsis;}' +
        '#dashboard .nd-mv-empty{color:var(--nd-text-soft,#64748b);text-align:center;padding:16px 0 !important;white-space:normal !important;}' +
        '#dashboard .nd-moves > .nd-card-body{overflow:auto;}' +
        // دسکتاپ: «آخرین معامله» همان اندازهٔ قبلی را نگه می‌دارد و «گردش محصولات» بیشترِ فضای آزاد را می‌گیرد
        '@media (min-width:769px){#dashboard .nd-grid.nd-fit .nd-moves{flex:3 1 0;min-height:0;}#dashboard .nd-grid.nd-fit .nd-moves > .nd-card-body{overflow:auto;}}' +
        '@media (max-width:768px){#dashboard .nd-moves{order:7;flex:0 0 auto !important;width:100% !important;max-width:100% !important;min-width:0 !important;}#dashboard .nd-moves > .nd-card-body{max-height:none;}}';
    (document.head || document.documentElement).appendChild(css);

    // ─────────── کارتِ «گردش محصولات» ───────────
    function buildMoves() {
        if ($('#dashboard .nd-moves')) return true;
        var recent = $('#dashboard .nd-recent');
        if (!recent || !recent.parentNode) return false;
        var c = document.createElement('div');
        c.className = 'nd-card nd-moves';
        c.innerHTML = '<div class="nd-card-head"><span class="nd-card-title">گردش محصولات</span></div>' +
            '<div class="nd-card-body"><table class="nd-recent-table nd-moves-table"><thead><tr><th>' + (PUMP ? 'محصول' : 'جنس') + '</th><th>نوع</th><th>طرف حساب</th><th>قیمت</th></tr></thead>' +
            '<tbody id="nd-moves-body"></tbody></table></div>';
        recent.parentNode.insertBefore(c, recent.nextSibling);
        return true;
    }
    var _rows = [];
    function num(v) { try { return (typeof ndNum === 'function') ? ndNum(v) : String(Math.round(v * 100) / 100); } catch (e) { return String(v); } }
    function curLbl(c) { try { return (typeof ndCurLabel === 'function') ? ndCurLabel(c) : c; } catch (e) { return c; } }
    function baseCode() { try { return (typeof ndBaseCode === 'function') ? ndBaseCode() : ((typeof _baseCur === 'function') ? _baseCur() : 'AFN'); } catch (e) { return 'AFN'; } }
    function renderMoves() {
        var tb = document.getElementById('nd-moves-body');
        if (!tb) return;
        var out = [];
        try {
            var prods = {};
            try { ((db.getAllProducts && db.getAllProducts()) || db.getProducts() || []).forEach(function (p) { if (p) prods[String(p.id)] = p; }); } catch (e) {}
            var txs = (db.getTransactions() || []).filter(function (t) {
                return t && Array.isArray(t.items) && t.items.length && (t.type === 'فروش' || t.type === 'خرید' || t.type === 'برگشت');
            });
            txs.sort(function (a, b) {
                if (typeof __hbRepAsc === 'function') return __hbRepAsc(b, a);
                var ta = String(a.date || a.createdAt || ''), tb2 = String(b.date || b.createdAt || '');
                if (ta === tb2) return (parseFloat(b.id) || 0) - (parseFloat(a.id) || 0);
                return ta < tb2 ? 1 : -1;
            });
            for (var i = 0; i < txs.length && out.length < 5; i++) {
                var t = txs[i];
                var type = t.type === 'برگشت' ? ('برگشت از ' + (t.returnType || '')) : t.type;
                var party = t.personName || t.customerName || t.supplierName || t.partyName || '---';
                var cur = t.currency || baseCode();
                for (var j = 0; j < t.items.length && out.length < 5; j++) {
                    var it = t.items[j];
                    if (!it || it.isService || it.productId == null || /^svc-/i.test(String(it.productId)) || String(it.productId) === 'WASTE-BILL') continue;
                    var p = prods[String(it.productId)];
                    var name = it.productName || it.name || (p && p.name) || '---';
                    var qty = parseFloat(it.quantity) || 0, unit = it.unit || (p && p.unit) || '';
                    var price = parseFloat(it.price) || 0;
                    var cls = 'nd-tx-' + (type.indexOf('فروش') === 0 ? 'sale' : (type.indexOf('خرید') === 0 ? 'buy' : 'ret'));
                    out.push('<tr onclick="if(typeof viewTransaction===\'function\')viewTransaction(' + JSON.stringify(t.id).replace(/"/g, '&quot;') + ')" title="' + esc(name + ' — ' + type) + '">' +
                        '<td>' + esc(name) + (qty ? '<span class="nd-mv-qty">' + esc(num(qty) + (unit ? ' ' + unit : '')) + '</span>' : '') + '</td>' +
                        '<td><span class="nd-tx-type ' + cls + '">' + esc(type) + '</span></td>' +
                        '<td class="nd-tx-party">' + esc(party) + '</td>' +
                        '<td class="nd-tx-amt">' + esc(num(price) + ' ' + curLbl(cur)) + '</td></tr>');
                }
            }
        } catch (e) { out = []; }
        _rows = out;
        tb.innerHTML = out.length ? out.join('') : '<tr><td colspan="4" class="nd-mv-empty">هنوز گردشی برای اجناس ثبت نشده است</td></tr>';
    }
    // دسکتاپ (بلندیِ قفل‌شدهٔ داشبورد): هنگامِ سنجش یک سطر، پس از آن همهٔ ۱۰ سطر (با پیمایشِ داخلِ کارت)
    function movesMeasureMode(on) {
        var tb = document.getElementById('nd-moves-body');
        if (!tb || !_rows.length) return;
        tb.innerHTML = _rows.join('');   // (APEX 2.1.17) همان ۵ ردیف هم در سنجش و هم در نمایش
    }

    // ─────────── بستن / بازکردنِ کارت‌ها ───────────
    function relayout() {
        var grid = document.getElementById('nd-grid');
        if (!grid) return;
        var vis = function (el) { return el && !el.classList.contains('apx-dc-off') && el.style.display !== 'none' && el.getAttribute('aria-hidden') !== 'true'; };
        ['.nd-colA', '.nd-colB', '.nd-left'].forEach(function (s) {
            var box = grid.querySelector(s); if (!box) return;
            var cards = Array.prototype.filter.call(box.children, function (x) { return x.classList && x.classList.contains('nd-card'); });
            var shown = cards.filter(vis);
            box.classList.toggle('apx-dc-empty', cards.length > 0 && shown.length === 0);
            cards.forEach(function (x) { x.classList.toggle('apx-dc-fill', shown.length === 1 && shown[0] === x); });
        });
        var lf = grid.querySelector('.nd-left'), mv = grid.querySelector('.nd-moves'), rc = grid.querySelector('.nd-recent');
        if (lf) lf.classList.toggle('apx-mv', vis(mv) && vis(rc));
        var cols = grid.querySelector('.nd-cols');
        if (cols) {
            var a = cols.querySelector('.nd-colA'), b = cols.querySelector('.nd-colB');
            var ae = !a || a.classList.contains('apx-dc-empty'), be = !b || b.classList.contains('apx-dc-empty');
            cols.classList.toggle('apx-dc-empty', ae && be);
            cols.classList.toggle('apx-dc-solo', ae !== be);
        }
        // نوارِ «دسترسی سریع» تنها کارتِ ناحیهٔ راست شد → همان بلندی را بگیرد
        var q = grid.querySelector('.nd-quick');
        if (q) q.classList.toggle('apx-dc-fill', vis(q) && !!cols && cols.classList.contains('apx-dc-empty'));
    }
    function apply() {
        var hid = getHidden();
        managed().forEach(function (c) {
            var el = cardEl(c[1]);
            el.classList.toggle('apx-dc-off', hid.indexOf(c[0]) !== -1);
            var head = el.querySelector('.nd-card-head');
            if (head && !head.querySelector('.apx-dc-x')) {
                var x = document.createElement('button');
                x.type = 'button'; x.className = 'apx-dc-x'; x.title = 'بستنِ این کارت'; x.setAttribute('aria-label', 'بستنِ ' + titleOf(el));
                x.innerHTML = '<i class="fas fa-xmark"></i>';
                x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); setCard(c[0], false); });
                head.appendChild(x);
            }
        });
        relayout();
    }
    function refit() {
        try { if (typeof ndFitDashboardHeight === 'function') { ndFitDashboardHeight(); setTimeout(ndFitDashboardHeight, 150); } } catch (e) {}
        try { window.dispatchEvent(new Event('resize')); } catch (e) {}
    }
    function setCard(key, show) {
        var hid = getHidden().filter(function (k) { return k !== key; });
        if (!show) hid.push(key);
        setHidden(hid);
        apply();
        refit();
        syncMenu();
    }

    // ─────────── منوی سه‌نقطه کنارِ زنگِ اعلانات ───────────
    function buildKebab() {
        if (document.getElementById('apx-dc-kebab')) return true;
        var left = $('#dashboard .dash-topbar-left');
        if (!left) return false;
        var bell = left.querySelector('[onclick*="apexNotifOpen"]') || left.lastElementChild;
        var k = document.createElement('button');
        k.type = 'button'; k.id = 'apx-dc-kebab'; k.className = 'dash-topbar-bell'; k.title = 'کارت‌های داشبورد';
        k.setAttribute('aria-label', 'کارت‌های داشبورد'); k.setAttribute('aria-haspopup', 'menu');
        k.innerHTML = '<i class="fas fa-ellipsis-vertical"></i>';
        k.addEventListener('click', function (e) { e.stopPropagation(); toggleMenu(k); });
        if (bell && bell.parentNode === left) left.insertBefore(k, bell.nextSibling); else left.appendChild(k);
        return true;
    }
    function menuHtml() {
        var hid = getHidden();
        return '<h4>نمایشِ کارت‌های داشبورد</h4>' + managed().map(function (c) {
            var el = cardEl(c[1]);
            return '<label><input type="checkbox" data-k="' + c[0] + '"' + (hid.indexOf(c[0]) === -1 ? ' checked' : '') + '><span>' + esc(titleOf(el) || c[0]) + '</span></label>';
        }).join('') + '<button type="button" class="apx-dc-all">نمایشِ همهٔ کارت‌ها</button>';
    }
    function syncMenu() {
        var m = document.getElementById('apx-dc-menu'); if (!m) return;
        var hid = getHidden();
        Array.prototype.forEach.call(m.querySelectorAll('input[data-k]'), function (i) { i.checked = hid.indexOf(i.getAttribute('data-k')) === -1; });
    }
    function closeMenu() { var m = document.getElementById('apx-dc-menu'); if (m) m.remove(); document.removeEventListener('click', outside, true); }
    function outside(e) { var m = document.getElementById('apx-dc-menu'); if (m && !m.contains(e.target) && e.target.closest && !e.target.closest('#apx-dc-kebab')) closeMenu(); }
    function toggleMenu(btn) {
        if (document.getElementById('apx-dc-menu')) { closeMenu(); return; }
        var m = document.createElement('div');
        m.id = 'apx-dc-menu'; m.className = 'apx-dc-menu'; m.setAttribute('role', 'menu');
        m.innerHTML = menuHtml();
        document.body.appendChild(m);
        var r = btn.getBoundingClientRect(), w = m.offsetWidth;
        m.style.top = (r.bottom + 6) + 'px';
        m.style.left = Math.max(8, Math.min(r.left, (window.innerWidth || 0) - w - 8)) + 'px';
        m.addEventListener('change', function (e) { var k = e.target && e.target.getAttribute('data-k'); if (k) setCard(k, !!e.target.checked); });
        m.querySelector('.apx-dc-all').addEventListener('click', function () { setHidden([]); apply(); refit(); syncMenu(); });
        setTimeout(function () { document.addEventListener('click', outside, true); }, 0);
    }

    // ─────────── اتصال ───────────
    function wrapFns() {
        var ok = true;
        var r = window.ndRenderDashboard;
        if (typeof r === 'function' && !r.__apxDash) {
            var w = function () {
                try { buildMoves(); buildKebab(); apply(); renderMoves(); movesMeasureMode(true); } catch (e) {}
                var out = r.apply(this, arguments);
                try { relayout(); } catch (e) {}
                return out;
            };
            w.__apxDash = true;
            try { window.ndRenderDashboard = w; } catch (e) {}
        } else if (typeof r !== 'function') ok = false;
        var f = window.ndFitDashboardHeight;
        if (typeof f === 'function' && !f.__apxDash) {
            var wf = function () {
                try { movesMeasureMode(true); } catch (e) {}
                var out = f.apply(this, arguments);
                try { movesMeasureMode(false); } catch (e) {}
                return out;
            };
            wf.__apxDash = true;
            try { window.ndFitDashboardHeight = wf; } catch (e) {}
        } else if (typeof f !== 'function') ok = false;
        return ok;
    }
    function boot() {
        if (!buildMoves()) return false;
        buildKebab(); apply(); renderMoves();
        return true;
    }
    var n = 0, t = setInterval(function () {
        var a = boot(), b = wrapFns();
        if ((a && b) || ++n > 80) { clearInterval(t); try { refit(); } catch (e) {} }
    }, 250);
    // دادهٔ تازه (ثبت، سینک) → فهرستِ گردش تازه شود
    var _mt = null;
    window.addEventListener('jouya-data-change', function () {
        clearTimeout(_mt);
        _mt = setTimeout(function () { try { renderMoves(); var g = document.getElementById('nd-grid'); if (g && g.classList.contains('nd-fit')) { movesMeasureMode(true); movesMeasureMode(false); } } catch (e) {} }, 400);
    });
    window.apexDashCards = { show: function (k) { setCard(k, true); }, hide: function (k) { setCard(k, false); }, hidden: getHidden, renderMoves: renderMoves };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.6) بل‌های خرید/فروش: «حمل و نقل» و «تاریخ انقضاء» از بخشِ همیشه‌بازِ «اطلاعات بیشتر»ِ بلِ
//  خرید پنهان می‌شوند (فیلدها در صفحه می‌مانند تا مقدارِ بل‌های قدیمی دست‌نخورده ذخیره شود؛ انقضاء در
//  فورمِ ثبتِ جنس است). دو فیلدِ «نوت» (چاپ می‌شود) و «اطلاعات بیشتر» (داخلی) با عنوانِ کوچک منظم شدند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexBill216) return;
    window.__apexBill216 = true;
    var css = document.createElement('style');
    css.id = 'apex-216-bill-css';
    css.textContent =
        '#purchase-more-panel > .bill-top-row.apx-hide-ship{display:none !important;}' +
        '.apx-note-grid > .bill-field.bill-field-textarea{position:relative;padding-top:18px !important;}' +
        '.apx-note-grid .apx-nlbl{position:absolute;top:3px;right:12px;font-size:.68rem;font-weight:700;color:var(--text-muted,#64748b);pointer-events:none;}' +
        '.apx-note-grid textarea{width:100%;box-sizing:border-box;}';
    (document.head || document.documentElement).appendChild(css);
    function lbl(id, text) {
        var t = document.getElementById(id); if (!t) return false;
        var f = t.closest('.bill-field'); if (!f) return false;
        if (!f.querySelector('.apx-nlbl')) { var s = document.createElement('span'); s.className = 'apx-nlbl'; s.textContent = text; f.insertBefore(s, f.firstChild); }
        return true;
    }
    function run() {
        var ok = true;
        var sh = document.getElementById('purchase-shipping');
        var row = sh && sh.closest('.bill-top-row');
        if (row && row.closest('#purchase-more-panel')) row.classList.add('apx-hide-ship'); else ok = false;
        ['sales', 'purchase'].forEach(function (k) {
            var d = document.getElementById(k + '-bill-details'), n = document.getElementById(k + '-notes');
            if (!d || !n) { ok = false; return; }
            d.setAttribute('placeholder', 'نوتِ بل — زیرِ مهر و امضاء چاپ می‌شود');
            d.setAttribute('aria-label', 'نوت بل');
            n.setAttribute('placeholder', 'اطلاعات بیشتر — داخلی، چاپ نمی‌شود');
            lbl(k + '-bill-details', 'نوت');
            lbl(k + '-notes', 'اطلاعات بیشتر');
        });
        return ok;
    }
    if (!run()) { var i = 0, t = setInterval(function () { if (run() || ++i > 60) clearInterval(t); }, 500); }
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.6) لیست‌های «معاملات شخص»، «معاملات خزانه» و «ورودی و خروجی جنس» — چیدمانِ جدولیِ تازه
//  (مطابقِ فایل‌های طراحی). فقط ظاهر عوض می‌شود: داده‌ها، مانده‌ها و محاسبات همان مقادیری‌اند که
//  خودِ برنامه به سازندهٔ کارت (_ptx/_cbtx/_inoutSalesCardHtml) می‌دهد؛ کلیک روی ردیف و منوی سه‌نقطه
//  همان رفتارِ قبلی را دارد. فیلترها (دوره، جستجو، نوع، ارز، ورودی/خروجی) و ترتیبِ تاریخ فقط
//  ردیف‌های ساخته‌شده را پنهان/جابه‌جا می‌کنند؛ هیچ داده‌ای نوشته یا تغییر داده نمی‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexLists216) return;
    window.__apexLists216 = true;

    function $(id) { return document.getElementById(id); }
    function nd(s) { return String(s == null ? '' : s).replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }); }
    function norm(s) { return nd(s).toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\-٬,\/:‌]/g, ''); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function txt(h) { var d = document.createElement('div'); d.innerHTML = String(h == null ? '' : h); return (d.textContent || '').trim(); }
    function curName(c) { try { if (typeof getCurrencyLabel === 'function') return getCurrencyLabel(c); } catch (e) {} return c || ''; }
    function fmtN(n) { try { if (typeof formatNumber === 'function') return formatNumber(n); } catch (e) {} return String(n); }

    // ---- تاریخِ شمسی (ساعتِ کابل) ----
    var FMT = null;
    try { FMT = new Intl.DateTimeFormat('en-US-u-ca-persian', { timeZone: 'Asia/Kabul', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) {}
    function dayOf(d) {
        if (!FMT) return 0;
        var v = {}; FMT.formatToParts(d).forEach(function (p) { v[p.type] = nd(p.value); });
        return (+v.year) * 10000 + (+v.month) * 100 + (+v.day);
    }
    function today(off) { return dayOf(new Date(Date.now() + (off || 0) * 86400000)); }
    function leap(y) {
        if (!FMT) return false;
        for (var d = 19; d <= 22; d++) {
            var v = {}; FMT.formatToParts(new Date(Date.UTC(y + 622, 2, d, 6))).forEach(function (p) { v[p.type] = nd(p.value); });
            if (+v.year === y && +v.month === 12 && +v.day === 30) return true;
        }
        return false;
    }
    function parseDay(s) {
        var a = nd(s).trim().match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
        if (!a) return 0;
        var y = +a[1], m = +a[2], d = +a[3];
        return (m && m <= 12 && d && d <= (m <= 6 ? 31 : m < 12 ? 30 : (leap(y) ? 30 : 29))) ? y * 10000 + m * 100 + d : 0;
    }
    function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
    // «1405/08/22 9:05:00 AM» → {k:14050822, d:'1405/08/22', t:'9:05 AM'} ؛ ISO هم پشتیبانی می‌شود
    function splitDT(s) {
        var raw = String(s == null ? '' : s).trim(), n = nd(raw);
        var m = n.match(/(1[2-5]\d\d)[\/\-](\d{1,2})[\/\-](\d{1,2})/);
        if (m) {
            var i = n.indexOf(m[0]);
            var t = raw.substr(i + m[0].length).trim().replace(/(\d{1,2}:\d{2}):\d{2}/, '$1');
            return { k: (+m[1]) * 10000 + (+m[2]) * 100 + (+m[3]), d: raw.substr(i, m[0].length), t: t };
        }
        if (/^(19|20)\d\d-\d\d-\d\d/.test(n)) {
            var dt = new Date(n);
            if (!isNaN(dt)) {
                var k = dayOf(dt);
                if (k) return { k: k, d: Math.floor(k / 10000) + '/' + pad(Math.floor(k / 100) % 100) + '/' + pad(k % 100), t: '' };
            }
        }
        return { k: 0, d: (raw && raw !== '-' && raw !== '---') ? raw : '—', t: '' };
    }
    function billTxt(b) { b = String(b == null ? '' : b).trim(); return (!b || b === 'ندارد' || b === '-' || b === '—' || b === 'undefined' || b === 'null') ? '—' : b; }

    // ---- رنگِ ردیف (نوار و آیکن) ----
    var PTX_IN = ['دریافت', 'خرید', 'برگشت از فروش', 'معاش', 'اضافه کاری'];
    var PTX_OUT = ['فروش', 'پرداخت', 'برگشت از خرید', 'پرداخت از حساب قبلی'];
    function ptxTone(t) {
        t = String(t || '');
        if (t.indexOf('تبدیل') !== -1 || t.indexOf('صرافی') !== -1) return 'fx';
        if (PTX_IN.indexOf(t) !== -1) return 'in';
        if (PTX_OUT.indexOf(t) !== -1) return 'out';
        if (t.indexOf('برگشت از فروش') !== -1 || t.indexOf('دریافت') === 0) return 'in';
        if (t.indexOf('برگشت از خرید') !== -1 || t.indexOf('پرداخت') === 0) return 'out';
        return 'nt';
    }
    var CB_OUT = ['خرید', 'پرداخت', 'مصرف', 'برداشت از حساب', 'برداشت مبلغ از حساب', 'انتقال خروجی'];

    // ════════════════ سازنده‌های تازهٔ ردیف ════════════════
    function cell(inner, cls, data) {
        var attrs = '';
        Object.keys(data || {}).forEach(function (k) { attrs += ' data-' + k + '="' + esc(data[k]) + '"'; });
        return '<td class="sales-card-cell apx-lc"><div class="sales-card apx-li ' + cls + '"' + attrs + '>' + inner + '</div></td>' +
               '<td class="sales-card-hidden-cell" aria-hidden="true"></td>';
    }

    // معاملات شخص — o: { icon, typeText, billNo, timeText, amountText '(AFN)7,400', balanceHtml 'N ؋ (بدهکار)', ... }
    function ptxCard(o) {
        o = o || {};
        var t = String(o.typeText || '-'), tone = ptxTone(t), dt = splitDT(o.timeText);
        var am = String(o.amountText || ''), cur = '', num = am;
        var mm = am.match(/^\s*\(([^)]*)\)\s*(.*)$/); if (mm) { cur = mm[1]; num = mm[2]; }
        var bh = txt(o.balanceHtml), bs = 'z', bl = 'تصفیه', bn = bh;
        var mb = bh.match(/^(.*?)\s*\((بدهکار|طلبکار|تسویه)\)\s*$/);
        if (mb) { bn = mb[1]; bs = mb[2] === 'بدهکار' ? 'out' : (mb[2] === 'طلبکار' ? 'in' : 'z'); bl = mb[2] === 'بدهکار' ? 'باقیداری' : (mb[2] === 'طلبکار' ? 'طلبکار' : 'تصفیه'); }
        bn = bn.replace(/\s*[^\d.,٬۰-۹\s-]+\s*$/, '').trim() || '0';   // نمادِ ارز کنار عدد برداشته می‌شود
        var inner =
            '<div class="apx-c1"><span class="apx-ic">' + (o.icon || '<i class="fas fa-exchange-alt"></i>') + '</span><b class="apx-ty">' + t + '</b></div>' +
            '<div class="apx-c2"><span class="apx-bill">' + esc(billTxt(o.billNo)) + '</span><small class="apx-day">' + esc(dt.d) + '</small>' + (dt.t ? '<small class="apx-tm">' + esc(dt.t) + '</small>' : '') + '</div>' +
            '<div class="apx-c3"><bdi>' + esc(num || '-') + '</bdi><small>' + esc(curName(cur)) + '</small></div>' +
            '<div class="apx-c4"><bdi>' + esc(bn) + '</bdi><small class="apx-' + bs + '">' + bl + '</small></div>' +
            '<div class="apx-c5">' + (o.kebabHtml || '') + '</div>';
        return cell(inner, 'apx-' + tone, { d: dt.k, t: t, cur: cur, bs: bs, bn: bn, bl: bl });
    }

    // معاملات خزانه — o: { icon, typeText, billNo, timeText, reasonText, amountText 'N lbl', totalText, totalCls, badgeCls, kebabHtml }
    function cbtxCard(o) {
        o = o || {};
        var t = String(o.typeText || '-'), dt = splitDT(o.timeText);
        var tone = (o.badgeCls === 'badge-green') ? 'in' : (CB_OUT.indexOf(t) !== -1 ? 'out' : 'nt');
        function sp(s) { s = String(s || '').trim(); var i = s.indexOf(' '); return i === -1 ? [s, ''] : [s.substr(0, i), s.substr(i + 1).trim()]; }
        var a = sp(o.amountText), b = sp(o.totalText);
        var reason = String(o.reasonText || '').trim();
        var bill = billTxt(o.billNo);
        var inner =
            '<div class="apx-c1"><span class="apx-ic">' + (o.icon || '<i class="fas fa-wallet"></i>') + '</span><b class="apx-ty">' + esc(t) + '</b>' +
                (reason && reason !== '-' ? '<small class="apx-why">' + esc(reason) + '</small>' : '') + '</div>' +
            '<div class="apx-c2"><small class="apx-day">' + esc(dt.d) + '</small>' + (dt.t ? '<span class="apx-tm2">' + esc(dt.t) + '</span>' : '') +
                (bill !== '—' ? '<small class="apx-bill2">' + esc(bill) + '</small>' : '') + '</div>' +
            '<div class="apx-c3"><bdi class="apx-amt">' + esc(a[0]) + '</bdi><small>' + esc(a[1]) + '</small></div>' +
            '<div class="apx-c4' + (o.totalCls === 'is-remaining' ? ' apx-neg' : '') + '"><bdi>' + esc(b[0]) + '</bdi><small>' + esc(b[1]) + '</small></div>' +
            '<div class="apx-c5">' + (o.kebabHtml || '') + '</div>';
        return cell(inner, 'apx-' + tone, { d: dt.k, t: t, cur: a[1], k: tone });
    }

    // (2.1.41) «۶۴۹ بسته و ۳ عدد»: عددِ اول بزرگ و بقیه زیرِ آن (مثلِ ستونِ مقدار) تا متن از کارت بیرون نرود
    function stockCell(h) {
        h = String(h == null || h === '' ? '—' : h);
        var m = h.match(/^\u200F?([−\-]?[\d.,٬۰-۹]+)\s+([\s\S]+)$/);
        return m ? '<bdi>' + m[1] + '</bdi><small>' + m[2] + '</small>' : h;
    }
    // ورودی و خروجی جنس — o: { icon, moveText, partyText, billNo, dateText, qtyText, priceText, stockHtml, stockCls, kebabHtml }
    function inoutCard(o) {
        o = o || {};
        var mv = String(o.moveText || ''), q = nd(String(o.qtyText || '').trim());
        var dir = /^[−\-]/.test(q) ? 'out' : (/^\+/.test(q) ? 'in' : (mv.indexOf('خروج') === 0 || mv.indexOf('برگشت از خرید') !== -1 ? 'out' : 'in'));
        var sub = mv;
        var pm = mv.match(/^(ورود|خروج)\s*\((.*)\)\s*$/);
        if (pm) sub = pm[2]; else if (mv === 'ورود' || mv === 'خروج') sub = (mv === 'ورود' ? 'ورودی جدید' : 'خروجی جدید');   // (2.1.43) همان نامِ فورمِ سه‌نقطهٔ جنس (فقط نام)
        var cat = mv.indexOf('برگشت از خرید') !== -1 ? 'rp' : (mv.indexOf('برگشت از فروش') !== -1 ? 'rs' : (dir === 'in' ? 'inc' : 'out'));
        var qm = String(o.qtyText || '').trim().match(/^([+\-−])?\s*([^\s]+)\s*(.*)$/);
        var qn = qm ? qm[2] : String(o.qtyText || ''), qu = qm ? qm[3] : '';
        var party = String(o.partyText || '').trim();
        if (party === '-' || party === '—' || party === '---') party = '';
        var dt = splitDT(o.dateText);
        var inner =
            '<div class="apx-c1"><span class="apx-ic">' + (o.icon || '') + '</span><b class="apx-ty">' + (dir === 'in' ? 'ورود' : 'خروج') + '</b>' +
                (party ? '<span class="apx-party">' + esc(party) + '</span>' : '') + '<small class="apx-why">' + esc(sub) + '</small></div>' +
            '<div class="apx-c2"><span class="apx-bill">' + esc(billTxt(o.billNo)) + '</span><small class="apx-day">' + esc(dt.d) + '</small></div>' +
            '<div class="apx-c3 apx-qty"><bdi>' + (dir === 'in' ? '+' : '−') + esc(qn) + '</bdi>' + (qu ? '<small>' + esc(qu) + '</small>' : '') + '</div>' +
            '<div class="apx-c4 apx-price">' + (o.priceText || '—') + '</div>' +
            '<div class="apx-c6 ' + (o.stockCls === 'is-remaining' ? 'apx-neg' : '') + '">' + stockCell(o.stockHtml) + '</div>' +
            '<div class="apx-c5">' + (o.kebabHtml || '') + '</div>';
        return cell(inner, 'apx-' + dir, { d: dt.k, t: sub, k: cat });
    }

    // ════════════════ (2.1.11) لیست‌های دیگر: تبدیلِ کارتِ قدیمی به همین چیدمان ════════════════
    // فقط ظاهرِ ردیفی که خودِ برنامه ساخته عوض می‌شود: متن‌ها همان متن‌های کارت‌اند؛ دکمهٔ سه‌نقطه (با همان
    // رویدادها) جابه‌جا می‌شود و کلیکِ ردیف (روی tr) دست نمی‌خورد.
    var ST_IN = ['فروش', 'دریافت', 'برگشت از خرید', 'برگشت خرید'];
    var ST_OUT = ['خرید', 'پرداخت', 'برگشت از فروش', 'برگشت فروش', 'مصرف'];
    function storeTone(t) {
        t = String(t || '');
        if (/تبدیل|صرافی|تبادله/.test(t)) return 'fx';
        if (ST_IN.indexOf(t) !== -1) return 'in';
        if (ST_OUT.indexOf(t) !== -1) return 'out';
        return 'nt';
    }
    function lv(t) { t = String(t || '').replace(/\s+/g, ' ').trim(); var i = t.indexOf(':'); return i === -1 ? ['', t] : [t.slice(0, i).trim(), t.slice(i + 1).trim()]; }
    function blank(v) { v = String(v == null ? '' : v).trim(); return !v || v === '-' || v === '—' || v === '---' || v === 'ندارد'; }
    function curCode(sym) { sym = String(sym || '').trim(); return sym === '$' ? 'USD' : (sym === '؋' ? 'AFN' : sym); }
    function money(v) {   // «(AFN)7,400» یا «7,400 افغانی» → {n, cur}
        v = String(v || '').trim();
        var m = v.match(/^\(([^)]*)\)\s*(.*)$/); if (m) return { n: m[2].trim(), cur: curCode(m[1]) };
        m = v.match(/^([\d.,٬۰-۹\-−]+)\s+(.+)$/); if (m) return { n: m[1], cur: m[2].trim() };
        return { n: v, cur: '' };
    }
    var BILL_KEYS = /^(بل نمبر|شماره خرید|شماره رسید|شماره پرداخت|شماره برگشت|شماره سفارش|نمبر|مرجع|شماره)$/;
    var DATE_KEYS = /^(زمان|تاریخ)$/;
    function genInner(o) {
        var dt = splitDT(o.date), tone = o.tone || storeTone(o.type);
        var am = money(o.amount);
        var st = o.status || {}, stHtml;
        if (st.num != null && st.num !== '') stHtml = '<bdi>' + esc(st.num) + '</bdi><small class="apx-' + (st.cls || 'z') + '">' + esc(st.label || '') + '</small>';
        else if (st.label) stHtml = '<b class="apx-st apx-' + (st.cls || 'z') + '">' + esc(st.label) + '</b>';
        else stHtml = '<small>—</small>';
        var inner =
            '<div class="apx-c1"><span class="apx-ic">' + (o.icon || '<i class="fas fa-receipt"></i>') + '</span><b class="apx-ty">' + esc(o.type || '—') + '</b>' +
                (o.party ? '<span class="apx-party">' + esc(o.party) + '</span>' : '') + '</div>' +
            '<div class="apx-c2"><span class="apx-bill">' + esc(billTxt(o.bill)) + '</span><small class="apx-day">' + esc(dt.d) + '</small>' + (dt.t ? '<small class="apx-tm">' + esc(dt.t) + '</small>' : '') + '</div>' +
            '<div class="apx-c3"><bdi>' + esc(blank(am.n) ? '—' : am.n) + '</bdi>' + (am.cur ? '<small>' + esc(/^[A-Z]{3}$/.test(am.cur) ? curName(am.cur) : am.cur) + '</small>' : '') + '</div>' +
            '<div class="apx-c4">' + stHtml + '</div>' +
            '<div class="apx-c5"></div>';
        return { html: cell(inner, 'apx-' + tone, { d: dt.k, t: o.type || '', cur: am.cur }), extras: o.extras || [] };
    }
    function mount(tr, built, actions) {
        tr.innerHTML = built.html;
        var c5 = tr.querySelector('.apx-c5');
        if (c5 && actions) actions.forEach(function (b) { c5.appendChild(b); });
        var ex = (built.extras || []).filter(function (x) { return !blank(x[1]); });
        if (ex.length) {
            var sub = document.createElement('div'); sub.className = 'apx-lsub2';
            sub.innerHTML = ex.map(function (x) { return '<span>' + (x[0] ? '<b>' + esc(x[0]) + ':</b> ' : '') + esc(x[1]) + '</span>'; }).join('');
            tr.querySelector('.apx-lc').appendChild(sub);
        }
        tr.setAttribute('data-apx-conv', '1');
    }
    // کارتِ «sales-card» (فروش، خرید، دریافت، پرداخت، فهرست معاملات، تغییرات، برگشت‌ها در پمپ)
    function convA(tr, L) {
        var card = tr.querySelector('.sales-card'); if (!card || card.classList.contains('apx-li')) return;
        if (!card.querySelector('.sales-card-main')) return;
        var icon = (card.querySelector('.sales-card-icon') || {}).innerHTML || '';
        var name = ((card.querySelector('.sales-card-name') || {}).textContent || '').trim();
        var meta = [], used = {};
        var items = card.querySelectorAll('.sales-card-meta .sales-card-meta-item');
        if (items.length) items.forEach(function (it) {
            var lb = it.querySelector('.sales-meta-label'), va = it.querySelector('.sales-meta-val');
            if (lb) meta.push([(lb.textContent || '').replace(/:\s*$/, '').trim(), ((va || it).textContent || '').replace(lb.textContent, '').trim()]);
            else meta.push(['', (it.textContent || '').trim()]);
        });
        else { var mm = card.querySelector('.sales-card-meta'); if (mm) [].forEach.call(mm.children, function (k) { meta.push(lv(k.textContent)); }); }
        function take(re) { for (var i = 0; i < meta.length; i++) if (!used[i] && re.test(meta[i][0])) { used[i] = 1; return meta[i][1]; } return ''; }
        var type = take(/^نوع$/), bill = take(BILL_KEYS), date = take(DATE_KEYS);
        var amEl = card.querySelector('.sales-card-amount'), am = amEl ? lv(amEl.textContent) : ['', ''];
        if (!type) type = L.dtype || am[0] || name;
        var party = (L.nameIsType ? '' : name); if (blank(party)) party = '';
        if (L.nameIsType) type = name || type;
        var stEl = card.querySelector('.sales-card-remaining'), status = {};
        if (stEl) {
            var cls = stEl.classList.contains('is-remaining') ? 'out' : (stEl.classList.contains('is-overpaid') ? 'in' : 'z');
            var a = lv(stEl.textContent), lbl = a[0], val = a[1];
            if (lbl === 'وضعیت' && val.indexOf(':') !== -1) { var b = lv(val); lbl = b[0]; val = b[1]; cls = 'out'; }
            var mv = money(val);
            if (/[\d۰-۹]/.test(mv.n) && !/[^\d.,٬۰-۹\-−\s]/.test(mv.n)) status = { num: mv.n, label: lbl || 'وضعیت', cls: cls };
            else status = { label: val || lbl, cls: cls };
            if (L.nameIsType && lbl && !blank(val) && !status.num) { status = { label: val, cls: 'z' }; }
        }
        var extras = meta.filter(function (x, i) { return !used[i]; });
        var acts = [].slice.call(card.querySelectorAll('.sales-card-actions .sales-card-kebab, .sales-card-actions .action-trigger-btn'));
        mount(tr, genInner({ icon: icon, type: type, party: party, bill: bill, date: date, amount: am[1], status: status, extras: extras, tone: L.tone }), acts);
    }
    // کارتِ «apex-rl-card» (برگشت‌ها و سفارش‌ها در فروشگاه)
    function convB(tr, L) {
        var card = tr.querySelector('.apex-rl-card'); if (!card) return;
        var icon = (card.querySelector('.person-card-avatar') || {}).innerHTML || '';
        var name = ((card.querySelector('.person-card-name') || {}).textContent || '').trim();
        var badge = card.querySelector('.apex-rl-badge');
        var f = [].map.call(card.querySelectorAll('.person-card-balance'), function (x) { return lv(x.textContent); }), used = {};
        function take(re) { for (var i = 0; i < f.length; i++) if (!used[i] && re.test(f[i][0])) { used[i] = 1; return f[i][1]; } return ''; }
        var bill = take(BILL_KEYS), date = take(DATE_KEYS), amount = take(/مبلغ/);
        var status = badge ? { label: (badge.textContent || '').trim(), cls: badge.classList.contains('is-ok') ? 'in' : 'out' } : {};
        var extras = f.filter(function (x, i) { return !used[i]; });
        var acts = [].slice.call(card.querySelectorAll('.person-card-actions .action-trigger-btn, .person-card-actions button'));
        tr.className = 'sales-card-row';
        mount(tr, genInner({ icon: icon, type: L.dtype || name, party: blank(name) ? '' : name, bill: bill, date: date, amount: amount, status: status, extras: extras, tone: L.tone }), acts);
    }
    // ردیف‌هایی که برنامه با _txdMakeRowClickable کلیک‌پذیر می‌کند شناسهٔ معامله را نگه می‌دارند (برای جستجوی یادداشت)
    (function hookRowId() {
        var f = window._txdMakeRowClickable;
        if (typeof f !== 'function') { setTimeout(hookRowId, 400); return; }
        if (f.__apxId) return;
        var w = function (row, txId) { try { if (row && row.dataset && txId != null && !row.dataset.txId) row.dataset.txId = String(txId); } catch (e) {} return f.apply(this, arguments); };
        w.__apxId = true;
        window._txdMakeRowClickable = w;
    })();
    function convertRows(L) {
        if (!L.tbody) return;
        [].forEach.call(L.tbody.querySelectorAll(':scope > tr'), function (tr) {
            if (tr.getAttribute('data-apx-conv')) return;
            try { if (tr.querySelector('.apex-rl-card')) convB(tr, L); else if (tr.classList.contains('sales-card-row')) convA(tr, L); } catch (e) { try { console.warn('apex list conv:', e); } catch (_) {} }
        });
    }

    window._ptxSalesCardHtml = ptxCard;
    window._cbtxSalesCardHtml = cbtxCard;
    window._inoutSalesCardHtml = inoutCard;

    // ════════════════ CSS ════════════════
    var css = document.createElement('style');
    css.id = 'apex-216-lists-css';
    css.textContent = [
        '.apx-lsec{--apx-in:#125bc1;--apx-out:#C51610;--apx-fx:#ac4900;--apx-sin:#288cff;--apx-sout:#FF2D20;--apx-sfx:#ff852f;--apx-snt:#94a3b8;--apx-tint:rgba(100,116,139,.08);}',
        'body.dark-mode .apx-lsec{--apx-in:#4CC38A;--apx-out:#F26B6B;--apx-fx:#FF852F;--apx-sin:#4CC38A;--apx-sout:#F26B6B;--apx-sfx:#FF852F;--apx-snt:#5A5A52;--apx-tint:rgba(242,241,236,.05);}',
        '.apx-lsec .list-header-filter .filter-icons-left,.apx-lsec .sort-menu,.apx-lsec .filter-menu,#cashbox-transactions-summary.apx-off{display:none !important;}',
        '.apx-lbar{max-width:1000px;margin:12px auto 10px;padding:0 12px;display:flex;flex-direction:column;gap:9px;box-sizing:border-box;}',
        '.apx-lbar *{box-sizing:border-box;}',
        '.apx-lrow{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:stretch;}',
        '.apx-lnav{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;}',
        '.apx-lnav button,.apx-lflow button,.apx-lrep{font:inherit;font-size:13px;min-height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:transparent !important;color:var(--text-muted,#64748b);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;}',
        '.apx-lnav button[aria-pressed=true]{color:var(--primary,#2563eb);border-color:var(--primary,#2563eb);font-weight:700;}',
        '.apx-ldate{display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;}',
        '.apx-ldate[hidden]{display:none !important;}',
        '.apx-ldate input{width:130px;height:38px;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:transparent;color:var(--text-main,#0f172a);text-align:center;direction:ltr;font:inherit;}',
        '.apx-ldate button{min-height:38px;padding:0 16px;border-radius:10px;border:1px solid var(--primary,#2563eb);background:transparent;color:var(--primary,#2563eb);font:inherit;font-weight:700;cursor:pointer;}',
        '.apx-lmsg{color:var(--apx-out);font-size:12px;text-align:center;min-height:0;}.apx-lmsg:empty{display:none;}',
        '.apx-lfind{flex:1 1 260px;min-width:0;display:flex;align-items:center;gap:6px;height:42px;padding:0 10px;border-radius:11px;border:1px solid var(--border-color,#cbd5e1);background:transparent;color:var(--text-muted,#64748b);}',
        '.apx-lfind:focus-within{border-color:var(--primary,#2563eb);}',
        '.apx-lfind input{flex:1;min-width:0;border:0 !important;outline:0;background:transparent !important;color:var(--text-main,#0f172a);font:inherit;font-size:13px;height:100%;padding:0 !important;box-shadow:none !important;}',
        '.apx-lsel{display:flex;gap:6px;}',
        '.apx-lsel select{height:42px;min-width:130px;border-radius:11px;border:1px solid var(--border-color,#cbd5e1);background:transparent;color:var(--text-main,#0f172a);font:inherit;font-size:13px;padding:0 8px;}',
        '.apx-lsel select option{background:var(--bg-surface,#fff);color:var(--text-main,#0f172a);}',
        '.apx-chip{display:grid;grid-template-columns:1fr auto;align-items:center;gap:0 10px;min-width:150px;padding:6px 12px;border-radius:12px;border:1px solid var(--border-color,#cbd5e1);}',
        '.apx-chip span{grid-column:1/-1;color:var(--text-muted,#64748b);font-size:11.5px;}.apx-chip bdi{font-size:10.5px;margin-right:3px;}',
        '.apx-chip strong{font-size:19px;direction:ltr;text-align:right;color:var(--text-main,#0f172a);}.apx-chip b{font-size:12.5px;}',
        '.apx-lsec .apx-in{color:var(--apx-in);}.apx-lsec .apx-out{color:var(--apx-out);}.apx-lsec .apx-z{color:var(--text-muted,#64748b);}',
        '.apx-lflow{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;}',
        '.apx-lflow button{min-height:34px;padding:0 11px;}',
        '.apx-lflow button .apx-ck{width:15px;height:15px;border:1.6px solid currentColor;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;font-size:9px;}',
        '.apx-lflow button[aria-pressed=true].apx-fin{color:var(--apx-in);border-color:var(--apx-in);}',
        '.apx-lflow button[aria-pressed=true].apx-fout{color:var(--apx-out);border-color:var(--apx-out);}',
        '.apx-lflow button[aria-pressed=false] .apx-ck i{display:none;}',
        '.apx-lcount{font-size:11.5px;color:var(--text-muted,#64748b);margin-inline-start:6px;}',
        '.apx-cbtop{display:flex;align-items:flex-start;gap:8px;justify-content:center;flex-wrap:wrap;}',
        '.apx-cbsum{flex:1 1 420px;max-width:620px;border:1px solid var(--border-color,#cbd5e1);border-radius:14px;overflow:hidden;}',
        '.apx-cbsum .apx-sl{display:grid;grid-template-columns:19% 26% 26% 29%;align-items:center;text-align:center;padding:8px 2px;font-size:14.5px;color:var(--text-main,#0f172a);}',
        '.apx-cbsum .apx-sl + .apx-sl{border-top:1px solid var(--border-color,#e2e8f0);}',
        '.apx-cbsum .apx-sl.apx-sh{color:var(--text-muted,#64748b);background:var(--apx-tint);font-size:12px;padding:6px 2px;}',
        '.apx-cbsum .apx-sl b{direction:ltr;}.apx-cbsum .apx-sl b:first-child{direction:rtl;font-size:13px;}.apx-cbsum .apx-sl small{display:block;font-size:10px;color:var(--text-muted,#64748b);font-weight:400;}',
        '.apx-lrep{color:var(--warning,#d97706);border-color:var(--warning,#d97706);font-weight:700;}',
        // ---- جدول ----
        '.apx-lsec .table-container{max-width:none !important;width:auto !important;margin:0 !important;border:0 !important;border-radius:0 !important;overflow:visible !important;background:transparent !important;padding:4px clamp(0px,1.6vw,28px) 130px !important;box-shadow:none !important;height:auto !important;max-height:none !important;}',
        '.apx-lsec table.sales-cards-table{width:100% !important;}',
        '.apx-sortbtn i{color:var(--warning,#d97706);}',
        '.apx-lhead{display:grid;align-items:center;text-align:center;background:var(--apx-tint);color:var(--text-muted,#64748b);font-size:12px;line-height:1.35;min-height:46px;}',
        '.apx-lhead > span{padding:6px 2px;}',
        '.apx-lhead .apx-sort{font:inherit;color:inherit;background:transparent;border:0;cursor:pointer;display:inline-flex;align-items:center;gap:5px;padding:4px 6px;}',
        '.apx-lhead .apx-sort i{color:var(--warning,#d97706);font-size:14px;}',
        '.apx-lsec table.sales-cards-table{margin:0 !important;}',
        '.apx-lsec tbody{padding:0 !important;margin:0 !important;gap:0 !important;}',
        '.apx-lsec tr.sales-card-row{margin:0 0 10px !important;padding:0 !important;border:1px solid var(--border-color,#e2e8f0) !important;background:var(--bg-surface,#fff) !important;box-shadow:0 1px 3px rgba(15,23,42,.05) !important;border-radius:14px !important;overflow:hidden !important;opacity:1;}',
        '.apx-lsec tr.sales-card-row.apx-fh,.apx-lsec tr.sales-card-row.apx-fh[style]{display:none !important;}',
        '.apx-lsec td.apx-lc{display:block !important;padding:0 !important;border:0 !important;background:transparent !important;height:auto !important;width:auto !important;}',
        '.apx-lsec tr.sales-card-row > td.sales-card-hidden-cell{display:none !important;}',
        '.apx-lsec .sales-card.apx-li{display:grid !important;align-items:center;text-align:center;min-height:86px;padding:8px 0 !important;margin:0 !important;border:0 !important;border-radius:0 !important;background:transparent !important;box-shadow:none !important;position:relative;gap:0 !important;font-weight:700;color:var(--text-main,#0f172a);}',
        '.apx-lsec tr.sales-card-row:hover .apx-li{background:var(--apx-tint) !important;}',
        '#person-transactions-list .apx-li,#person-transactions-list .apx-lhead{grid-template-columns:25% 23% 23% minmax(0,1fr) 30px;}',
        '#cashbox-transactions-list .apx-li,#cashbox-transactions-list .apx-lhead{grid-template-columns:29% 24% 21% minmax(0,1fr) 30px;}',
        '#product-inout-list .apx-li,#product-inout-list .apx-lhead{grid-template-columns:30% 21% 13% 17% minmax(0,1fr) 30px;}',
        '.apx-li > div{min-width:0;overflow-wrap:anywhere;}',
        '.apx-li small{display:block;font-weight:400;font-size:11.5px;color:var(--text-muted,#64748b);margin-top:2px;}',
        '.apx-li .apx-c1{position:relative;text-align:right;padding:4px 36px 4px 4px;align-self:stretch;display:flex;flex-direction:column;justify-content:center;}',
        '.apx-li .apx-c1::before{content:"";position:absolute;right:0;top:12%;height:76%;width:7px;border-radius:6px 0 0 6px;background:var(--apx-snt);}',
        '.apx-li.apx-in .apx-c1::before{background:var(--apx-sin);}.apx-li.apx-out .apx-c1::before{background:var(--apx-sout);}.apx-li.apx-fx .apx-c1::before{background:var(--apx-sfx);}',
        '.apx-li .apx-ic{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:15px;width:18px;text-align:center;color:var(--text-muted,#64748b);}',
        '.apx-li.apx-in .apx-ic,.apx-li.apx-in .apx-ty{color:var(--apx-in);}.apx-li.apx-out .apx-ic,.apx-li.apx-out .apx-ty{color:var(--apx-out);}.apx-li.apx-fx .apx-ic,.apx-li.apx-fx .apx-ty{color:var(--apx-fx);}',
        '.apx-li .apx-ty{font-size:13.5px;line-height:1.5;}',
        '.apx-li .apx-why{color:var(--text-main,#0f172a);font-size:11.5px;}',
        '.apx-li .apx-party{font-size:12px;font-weight:500;color:var(--text-main,#0f172a);}',
        '.apx-li .apx-bill{display:block;direction:ltr;font-size:12px;font-weight:500;}',
        '.apx-li .apx-day{direction:ltr;}.apx-li .apx-tm{direction:ltr;font-size:11px;}',
        '.apx-li .apx-tm2{display:block;direction:ltr;font-size:13px;margin-top:2px;}.apx-li .apx-bill2{direction:ltr;font-size:10.5px;}',
        '.apx-li .apx-c3 bdi,.apx-li .apx-c4 bdi{font-size:17px;direction:ltr;display:inline-block;}',
        '#cashbox-transactions-list .apx-li.apx-in .apx-amt{color:var(--apx-in);}#cashbox-transactions-list .apx-li.apx-out .apx-amt{color:var(--apx-out);}',
        '#cashbox-transactions-list .apx-li.apx-in .apx-amt::before{content:"+";}#cashbox-transactions-list .apx-li.apx-out .apx-amt::before{content:"\\2212";}',
        '.apx-li .apx-neg,.apx-li .apx-neg bdi{color:#ad6200;}body.dark-mode .apx-li .apx-neg,body.dark-mode .apx-li .apx-neg bdi{color:#ffbf3f;}',
        '.apx-li.apx-in .apx-qty bdi{color:var(--apx-in);}.apx-li.apx-out .apx-qty bdi{color:var(--apx-out);}',
        '.apx-li .apx-price{font-weight:400;font-size:13.5px;}.apx-li .apx-c6{font-size:14px;}',
        '.apx-li .apx-c5{display:flex;align-items:center;justify-content:center;}',
        '.apx-li .apx-c5 .sales-card-kebab{position:static !important;margin:0 !important;width:26px;height:30px;background:transparent !important;border:0 !important;box-shadow:none !important;color:var(--text-muted,#64748b) !important;}',
        '.apx-lsub{display:grid;grid-template-columns:22% 40% 38%;align-items:center;text-align:center;font-size:12px;margin:0 10px 8px 36px;padding:5px 0;border-radius:8px;background:var(--apx-tint);color:var(--text-main,#0f172a);}',
        '.apx-lsub span{font-weight:400;}.apx-lsub b{font-weight:700;}',
        '.apx-lempty{padding:22px;text-align:center;color:var(--text-muted,#64748b);font-size:13px;}',
        '#transactions-list .apx-li,#sales-list .apx-li,#purchases-list .apx-li,#receipts-list .apx-li,#payments-list .apx-li,#sales-returns-list .apx-li,#purchase-returns-list .apx-li,#changelog-list .apx-li,#proforma-list .apx-li{grid-template-columns:27% 22% 22% minmax(0,1fr) 30px;}',
        '.apx-li .apx-st{font-size:12.5px;}',
        '.apx-li .apx-party{display:block;white-space:normal !important;overflow-wrap:anywhere;line-height:1.35;}',
        '.apx-li .apx-c1 .apx-ty{white-space:normal !important;}',
        '.apx-lsub2{display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:center;font-size:11.5px;margin:0 10px 8px 36px;padding:5px 8px;border-radius:8px;background:var(--apx-tint);color:var(--text-main,#0f172a);font-weight:400;}',
        '.apx-lsub2 b{font-weight:700;color:var(--text-muted,#64748b);}',
        '@media (max-width:600px){',
        '  .apx-lbar{padding:0 6px;margin-top:8px;}',
        '  .apx-lnav button{flex:1 1 auto;padding:0 6px;font-size:12px;}',
        '  .apx-lsel{flex-basis:100%;}.apx-lsel select{flex:1;min-width:0;}',
        '  .apx-chip{flex:1 1 140px;min-width:0;}',
        '  .apx-lsec .table-container{margin:0 6px 14px !important;}',
        '  .apx-li small,.apx-li .apx-why{font-size:10.5px;}.apx-li .apx-ty{font-size:12px;}',
        '  .apx-li .apx-c1{padding-right:30px;}.apx-li .apx-ic{right:10px;font-size:13px;}',
        '  .apx-li .apx-c3 bdi,.apx-li .apx-c4 bdi{font-size:14px;}.apx-li .apx-bill{font-size:10.5px;}.apx-li .apx-price{font-size:12px;}',
        '  #person-transactions-list .apx-li,#person-transactions-list .apx-lhead{grid-template-columns:25% 22% 23% minmax(0,1fr) 22px;}',
        '  #cashbox-transactions-list .apx-li,#cashbox-transactions-list .apx-lhead{grid-template-columns:30% 23% 21% minmax(0,1fr) 22px;}',
        '  #product-inout-list .apx-li,#product-inout-list .apx-lhead{grid-template-columns:29% 21% 14% 17% minmax(0,1fr) 22px;}',
        '  #transactions-list .apx-li,#sales-list .apx-li,#purchases-list .apx-li,#receipts-list .apx-li,#payments-list .apx-li,#sales-returns-list .apx-li,#purchase-returns-list .apx-li,#changelog-list .apx-li,#proforma-list .apx-li{grid-template-columns:27% 22% 22% minmax(0,1fr) 22px;}',
        '  .apx-lsub2{font-size:10.5px;margin-left:6px;margin-right:30px;}',
        '  .apx-lhead{font-size:11px;}.apx-lsub{font-size:11px;margin-left:6px;margin-right:30px;}',
        '  .apx-cbsum .apx-sl{font-size:13px;}.apx-cbsum{flex-basis:100%;}',
        '}'
    ].join('\n').replace(/\.apx-lsec/g, ':is(#person-transactions-list,#cashbox-transactions-list,#product-inout-list,#transactions-list,#sales-list,#purchases-list,#receipts-list,#payments-list,#sales-returns-list,#purchase-returns-list,#changelog-list,#proforma-list).apx-lsec');
    (document.head || document.documentElement).appendChild(css);

    // ════════════════ موتورِ مشترکِ فیلتر/ترتیب ════════════════
    var NAV = ['همه', 'امروز', 'هفتهٔ پیش', 'ماه پیش', 'بازهٔ زمانی'];
    var LISTS = {
        person: {
            sec: 'person-transactions-list', table: 'person-transactions-table', search: 'global-search-person-transactions',
            head: ['نوع معامله', '#نمبر بل<br>تاریخ', 'مبلغ کل<br>و ارز', 'مانده پس از<br>معامله', ''],
            key: function () { var s = $('person-transactions-list'); return s ? s.getAttribute('data-person-id') : ''; },
            types: true, curs: true
        },
        cash: {
            sec: 'cashbox-transactions-list', table: 'cashbox-txlist-table', search: 'global-search-cashbox-transactions',
            head: ['نوع و علت', '#تاریخ<br>و ساعت', 'مبلغ', 'موجودی<br>پس از معامله', ''],
            key: function () { var s = $('cashbox-transactions-list'); return s ? s.getAttribute('data-cashbox-id') : ''; },
            types: true, curs: true,
            flow: [['in', 'ورودی', 'apx-fin'], ['out', 'خروجی', 'apx-fout']]
        },
        inout: {
            sec: 'product-inout-list', table: 'product-inout-table', search: 'global-search-product-inout',
            head: ['نوع معامله<br>نام طرف', '#نمبر بل<br>تاریخ', 'مقدار', 'قیمت فی واحد', 'موجودی', ''],
            key: function () { return String(window._currentInoutProductId == null ? '' : window._currentInoutProductId); },
            flow: [['inc', 'ورود', 'apx-fin'], ['out', 'خروج', 'apx-fout'], ['rp', 'برگشت خرید', 'apx-fout'], ['rs', 'برگشت فروش', 'apx-fin']]
        },
        // (2.1.11) لیست‌های دیگر — همان کارت و همان فیلترها
        txall: { sec: 'transactions-list', table: 'transactions-table', search: 'global-search-transactions', conv: true, types: true, curs: true, key: function () { return ''; } },
        sales: { sec: 'sales-list', table: 'sales-list-table', search: 'global-search-sales-list', conv: true, dtype: 'فروش', curs: true, key: function () { return ''; } },
        purch: { sec: 'purchases-list', table: 'purchases-list-table', search: 'global-search-purchases-list', conv: true, dtype: 'خرید', curs: true, key: function () { return ''; } },
        recv: { sec: 'receipts-list', table: 'receipts-list-table', search: 'global-search-receipts-list', conv: true, dtype: 'دریافت', curs: true, key: function () { return ''; } },
        pay: { sec: 'payments-list', table: 'payments-list-table', search: 'global-search-payments-list', conv: true, dtype: 'پرداخت', curs: true, key: function () { return ''; } },
        sret: { sec: 'sales-returns-list', table: 'sales-returns-list-table', search: 'global-search-sales-returns-list', conv: true, dtype: 'برگشت از فروش', curs: true, key: function () { return ''; } },
        pret: { sec: 'purchase-returns-list', table: 'purchase-returns-list-table', search: 'global-search-purchase-returns-list', conv: true, dtype: 'برگشت از خرید', curs: true, key: function () { return ''; } },
        orders: { sec: 'proforma-list', table: 'proforma-list-table', search: 'global-search-proforma-list', conv: true, dtype: 'سفارش', tone: 'nt', curs: true, key: function () { return ''; } },
        changes: { sec: 'changelog-list', table: 'changelog-list-table', search: 'global-search-changelog-list', conv: true, nameIsType: true, tone: 'nt', types: true, noun: 'مورد', key: function () { return ''; } }
    };
    function freshState(L) {
        var st = { mode: 0, lo: 0, hi: Infinity, asc: false, q: '', type: '', cur: '', off: {} };
        return st;
    }

    function build(name) {
        var L = LISTS[name], sec = $(L.sec), table = $(L.table);
        if (!sec || !table) return false;
        if (L.bar) return true;
        var tc = table.closest('.table-container');
        if (!tc) return false;
        L.st = freshState(L);
        sec.classList.add('apx-lsec');
        if (name === 'cash') { var os = $('cashbox-transactions-summary'); if (os) os.classList.add('apx-off'); }
        var bar = document.createElement('div');
        bar.className = 'apx-lbar';
        bar.id = 'apx-lbar-' + name;
        var h = '';
        if (name === 'person') h += '<div class="apx-lrow apx-lsumrow"><span class="apx-chips" style="display:contents"></span>' + selHtml() + '</div>';
        if (name === 'cash') h += '<div class="apx-cbtop"><div class="apx-cbsum"></div><button type="button" class="apx-lrep"><i class="fas fa-file-arrow-down"></i> دریافت گزارش</button></div>';
        h += '<div class="apx-lnav" role="group" aria-label="دورهٔ زمانی">' + NAV.map(function (t, i) { return '<button type="button" data-p="' + i + '" aria-pressed="' + (i === 0) + '">' + t + '</button>'; }).join('') +
            '<button type="button" class="apx-sortbtn" aria-label="تغییرِ ترتیبِ تاریخ" title="تغییرِ ترتیبِ تاریخ (جدید/قدیم)"><i class="fas fa-arrow-down-wide-short"></i> تاریخ</button></div>';
        h += '<form class="apx-ldate" hidden><input class="apx-from" placeholder="1405/08/01" aria-label="از تاریخ شمسی" autocomplete="off"><span>تا</span><input class="apx-to" placeholder="1405/09/30" aria-label="تا تاریخ شمسی" autocomplete="off"><button type="submit">اعمال</button></form><div class="apx-lmsg" role="status"></div>';
        if (name === 'cash') h += '<div class="apx-lrow">' + selHtml() + '</div>';
        if (L.conv && (L.types || L.curs)) h += '<div class="apx-lrow"><span class="apx-lsel">' +
            (L.types ? '<select data-s="type" aria-label="نوع"><option value="">همه</option></select>' : '') +
            (L.curs ? '<select data-s="cur" aria-label="ارز"><option value="">همه ارزها</option></select>' : '') + '</span></div>';
        if (L.flow) h += '<div class="apx-lflow">' + L.flow.map(function (f) { return '<button type="button" class="' + f[2] + '" data-f="' + f[0] + '" aria-pressed="true"><span class="apx-ck"><i class="fas fa-check"></i></span>' + f[1] + '</button>'; }).join('') + '<span class="apx-lcount"></span></div>';
        else h += '<div class="apx-lflow"><span class="apx-lcount"></span></div>';
        bar.innerHTML = h;
        var header = sec.querySelector('.list-header-filter');
        var anchor = tc;
        // نوار بالای جدول؛ جدول در همان جای خودش می‌ماند
        anchor.parentNode.insertBefore(bar, anchor);
        L.bar = bar; L.tbody = table.querySelector('tbody');
        // جستجو داخلِ هدر (همان نوارِ جستجوی هدرِ این صفحه، مثلِ صفحه‌های دیگر)؛ فیلترِ ردیف‌ها با همین نوار
        L.q = L.search ? $(L.search) : null;
        if (L.q) {
            L.q.removeAttribute('onkeyup'); L.q.onkeyup = null;
            L.q.setAttribute('placeholder', 'جستجو: بل، مبلغ، نام، تاریخ یا یادداشت');
            L.q.addEventListener('input', function () { L.st.q = L.q.value; apply(name); });
        }
        // رویدادها
        bar.querySelectorAll('.apx-lnav button').forEach(function (b) { b.addEventListener('click', function () { period(name, +b.getAttribute('data-p')); }); });
        bar.querySelector('.apx-ldate').addEventListener('submit', function (e) { e.preventDefault(); period(name, 4, true); });
        bar.querySelectorAll('select').forEach(function (s) { s.addEventListener('change', function () { L.st[s.getAttribute('data-s')] = s.value; apply(name); }); });
        bar.querySelectorAll('.apx-lflow button').forEach(function (b) { b.addEventListener('click', function () { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); L.st.off[b.getAttribute('data-f')] = !on; apply(name); }); });
        bar.querySelector('.apx-sortbtn').addEventListener('click', function () { L.st.asc = !L.st.asc; reorder(name); apply(name); });
        var rep = bar.querySelector('.apx-lrep');
        if (rep) rep.addEventListener('click', function () { var id = L.key(); if (id && typeof generateCashboxReport === 'function') generateCashboxReport(id); });
        // ساختِ دوبارهٔ tbody توسطِ برنامه → تزئین
        if (L.tbody && typeof MutationObserver !== 'undefined') {
            L.mo = new MutationObserver(function () { if (_sch[name]) { clearTimeout(_sch[name]); _sch[name] = 0; } try { decorate(name); } catch (e) { schedule(name); } try { L.mo.takeRecords(); } catch (e) {} });   // (2.1.22) آراستن پیش از نمایش
            L.mo.observe(L.tbody, { childList: true });
        }
        schedule(name);
        return true;
    }
    function selHtml() {
        return '<span class="apx-lsel"><select data-s="type" aria-label="نوع معامله"><option value="">همه معاملات</option></select><select data-s="cur" aria-label="ارز"><option value="">همه ارزها</option></select></span>';
    }

    function period(name, i, fromForm) {
        var L = LISTS[name], st = L.st, bar = L.bar;
        var form = bar.querySelector('.apx-ldate'), msg = bar.querySelector('.apx-lmsg');
        bar.querySelectorAll('.apx-lnav button').forEach(function (b, j) { b.setAttribute('aria-pressed', String(i === j)); });
        form.hidden = i !== 4; msg.textContent = '';
        var now = today(0), wd = (new Date(Date.now() + 16200000).getUTCDay() + 1) % 7;
        if (i === 0) { st.lo = 0; st.hi = Infinity; }
        else if (i === 1) { st.lo = st.hi = now; }
        else if (i === 2) { st.lo = today(-wd - 7); st.hi = today(-wd - 1); }
        else if (i === 3) { st.hi = today(-(now % 100)); st.lo = st.hi - st.hi % 100 + 1; }
        else if (i === 4) {
            if (!fromForm) { st.mode = 4; var fi = form.querySelector('.apx-from'); if (fi && !fi.value) { fi.value = String(Math.floor(now / 100)).replace(/(\d{4})(\d{2})/, '$1/$2') + '/01'; form.querySelector('.apx-to').value = String(now).replace(/(\d{4})(\d{2})(\d{2})/, '$1/$2/$3'); } fi && fi.focus(); return; }
            var a = parseDay(form.querySelector('.apx-from').value), b = parseDay(form.querySelector('.apx-to').value);
            if (!a || !b || a > b) { msg.textContent = 'تاریخ آغاز و پایان را به شکل ۱۴۰۵/۰۸/۲۵ وارد کنید.'; return; }
            st.lo = a; st.hi = b;
        }
        st.mode = i;
        apply(name);
    }

    function rows(L) { return L.tbody ? Array.prototype.slice.call(L.tbody.querySelectorAll(':scope > tr.sales-card-row')) : []; }

    var _sch = {};
    function schedule(name) {
        if (_sch[name]) return;
        _sch[name] = setTimeout(function () { _sch[name] = 0; try { decorate(name); } catch (e) { try { console.warn('apex lists:', e); } catch (_) {} } }, 0);
    }

    function decorate(name) {
        var L = LISTS[name];
        if (!L.bar || !L.tbody) return;
        // ورود به شخص/خزانه/جنسِ دیگر → فیلترها از نو
        var k = L.key();
        if (k !== L.lastKey) { L.lastKey = k; resetUi(name); }
        if (L.conv) convertRows(L);
        var rs = rows(L), n = 0;
        if (L.q && L.st.q !== L.q.value) L.st.q = L.q.value;
        rs.forEach(function (r) { if (!r.hasAttribute('data-apx-i')) r.setAttribute('data-apx-i', String(n)); n++; });
        if (name === 'person') { personSubs(rs); personChips(L, rs); }
        fillSelects(L, rs);
        if (L.st.asc) reorder(name);
        apply(name);
    }

    function resetUi(name) {
        var L = LISTS[name];
        L.st = freshState(L);
        var bar = L.bar;
        bar.querySelectorAll('.apx-lnav button').forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === 0)); });
        bar.querySelector('.apx-ldate').hidden = true;
        bar.querySelector('.apx-lmsg').textContent = '';
        if (L.q) L.q.value = '';
        bar.querySelectorAll('select').forEach(function (s) { s.value = ''; });
        bar.querySelectorAll('.apx-lflow button').forEach(function (b) { b.setAttribute('aria-pressed', 'true'); });
    }

    function reorder(name) {
        var L = LISTS[name], rs = rows(L);
        if (!rs.length) return;
        var sorted = rs.slice().sort(function (a, b) { return (+a.getAttribute('data-apx-i')) - (+b.getAttribute('data-apx-i')); });
        if (L.st.asc) sorted.reverse();
        var same = sorted.every(function (r, i) { return r === rs[i]; });
        if (!same) {
            var tail = null;   // ردیف‌های دیگرِ tbody (مثلاً پیامِ خالی) پس از ردیف‌ها می‌مانند
            sorted.forEach(function (r) { L.tbody.appendChild(r); });
            if (L.mo) L.mo.takeRecords();
        }
        var ic = L.bar.querySelector('.apx-sortbtn i');
        if (ic) ic.className = 'fas ' + (L.st.asc ? 'fa-arrow-up-short-wide' : 'fa-arrow-down-wide-short');
    }

    function fillSelects(L, rs) {
        L.bar.querySelectorAll('select').forEach(function (s) {
            var which = s.getAttribute('data-s'), seen = {}, opts = [];
            rs.forEach(function (r) {
                var li = r.querySelector('.apx-li'); if (!li) return;
                var v = which === 'type' ? li.getAttribute('data-t') : li.getAttribute('data-cur');
                if (!v || seen[v]) return; seen[v] = 1; opts.push(v);
            });
            var cur = s.value;
            var first = which === 'type' ? (s.options[0] && s.options[0].value === '' ? s.options[0].text : 'همه معاملات') : 'همه ارزها';
            s.innerHTML = '<option value="">' + first + '</option>' + opts.map(function (v) {
                var lbl = (which === 'cur' && /^[A-Z]{3}$/.test(v)) ? (curName(v) + ' (' + v + ')') : v;
                return '<option value="' + esc(v) + '">' + esc(lbl) + '</option>';
            }).join('');
            s.value = seen[cur] ? cur : '';
            L.st[which] = s.value;
        });
    }

    // (2.1.14) جستجو در «یادداشت» و «اطلاعاتِ بیشتر»ِ فورم (که در کارت دیده نمی‌شوند) + یادداشتِ بلِ مرتبط
    var NOTE_KEY = /note|desc|comment|remark|detail|memo|explan|reason|shipping|driver|vehicle|plate|address|ref/i;
    function txText(tx) {
        var out = [];
        if (!tx || typeof tx !== 'object') return '';
        Object.keys(tx).forEach(function (k) {
            var v = tx[k];
            if ((typeof v === 'string' || typeof v === 'number') && NOTE_KEY.test(k) && String(v).trim()) out.push(String(v));
        });
        return out.join(' ');
    }
    function noteHay(r, ctx) {
        var id = r.dataset ? r.dataset.txId : null;
        if (id == null || id === '') return '';
        if (r.__apxHayId === id && r.__apxHay != null) return r.__apxHay;
        if (!ctx.map) {
            ctx.map = {}; ctx.bills = {};
            var all = []; try { all = (db && db.getTransactions) ? (db.getTransactions() || []) : []; } catch (e) { all = []; }
            all.forEach(function (t) { if (!t) return; ctx.map[String(t.id)] = t; if (t.billNumber) ctx.bills[String(t.billNumber)] = t; });
        }
        var tx = ctx.map[String(id)], h = txText(tx);
        if (tx) {   // رسید/پرداختِ مرتبط با بل: یادداشتِ همان بل هم
            var link = tx.relatedInvoice || tx.relatedBill || tx.invoiceNumber || tx.billRef || '';
            var b = link ? ctx.bills[String(link)] : null;
            if (b && b !== tx) h += ' ' + txText(b);
        }
        r.__apxHayId = id; r.__apxHay = h;
        return h;
    }
    function apply(name) {
        var L = LISTS[name], st = L.st, key = norm(st.q), shown = 0, total = 0, hctx = {};
        rows(L).forEach(function (r) {
            var li = r.querySelector('.apx-li');
            if (!li) return;
            total++;
            var d = +li.getAttribute('data-d') || 0, ok = true;
            if (st.mode !== 0) ok = d >= st.lo && d <= st.hi;
            if (ok && st.type) ok = li.getAttribute('data-t') === st.type;
            if (ok && st.cur) ok = li.getAttribute('data-cur') === st.cur;
            if (ok && li.getAttribute('data-k') && st.off[li.getAttribute('data-k')]) ok = false;
            if (ok && key) ok = norm(r.textContent).indexOf(key) !== -1 || norm(noteHay(r, hctx)).indexOf(key) !== -1;
            r.classList.toggle('apx-fh', !ok);
            if (ok) shown++;
        });
        var c = L.bar.querySelector('.apx-lcount');
        if (c) c.textContent = total ? (shown + ' از ' + total + ' ' + (L.noun || 'معامله')) : '';
        var em = L.tbody && L.tbody.parentNode && L.tbody.parentNode.parentNode ? L.tbody.parentNode.parentNode.querySelector('.apx-lempty') : null;
        if (total && !shown) {
            if (!em) { em = document.createElement('div'); em.className = 'apx-lempty'; L.tbody.parentNode.parentNode.appendChild(em); }
            em.textContent = 'در این فیلتر ' + (L.noun ? L.noun + 'ی' : 'معامله‌ای') + ' پیدا نشد.';
        } else if (em) em.remove();
        if (name === 'cash') cashSummary(L);
    }

    // ---- معاملات شخص: سطرِ وضعیتِ بل + ماندهٔ فعلیِ هر ارز ----
    function personSubs(rs) {
        var all = null;
        rs.forEach(function (r) {
            if (r.querySelector('.apx-lsub')) return;
            var id = r.dataset.txId; if (id == null || id === '') return;
            var li = r.querySelector('.apx-li'); if (!li) return;
            var t = li.getAttribute('data-t') || '';
            var isBill = (t === 'فروش' || t === 'خرید' || t === 'برگشت از فروش' || t === 'برگشت از خرید');
            if (!isBill) return;
            if (!all) { try { all = (db && db.getTransactions) ? (db.getTransactions() || []) : []; } catch (e) { all = []; } }
            var tx = all.find(function (x) { return x && String(x.id) === String(id); });
            if (!tx) return;
            var total = parseFloat(tx.totalAmount || tx.amount || 0) || 0, rem;
            if (tx.type === 'برگشت') rem = (tx.remaining != null) ? (parseFloat(tx.remaining) || 0) : total;
            else { try { rem = (typeof calculateTxRemaining === 'function') ? (parseFloat(calculateTxRemaining(tx)) || 0) : total; } catch (e) { rem = total; } }
            var paid = Math.max(0, Math.round((total - rem) * 100) / 100);
            var st = (Math.abs(rem) < 0.005) ? 'تصفیهٔ بل' : (paid > 0 ? 'قسمی' : (tx.type === 'برگشت' ? 'در حساب' : 'نسیه'));
            var lbl = (t === 'فروش' || t === 'برگشت از خرید') ? 'دریافت' : 'پرداخت';
            var cn = curName(tx.currency || li.getAttribute('data-cur'));
            var sub = document.createElement('div');
            sub.className = 'apx-lsub';
            sub.innerHTML = '<b>' + st + '</b><span>' + lbl + ' ' + esc(fmtN(paid)) + ' ' + esc(cn) + '</span><span>باقی بل <b>' + esc(fmtN(Math.max(0, rem))) + '</b> ' + esc(cn) + '</span>';
            li.parentNode.appendChild(sub);
        });
    }
    function personChips(L, rs) {
        var box = L.bar.querySelector('.apx-chips'); if (!box) return;
        var sorted = rs.slice().sort(function (a, b) { return (+a.getAttribute('data-apx-i')) - (+b.getAttribute('data-apx-i')); });
        var seen = {}, out = [];
        sorted.forEach(function (r) {
            var li = r.querySelector('.apx-li'); if (!li) return;
            var c = li.getAttribute('data-cur'); if (!c || seen[c]) return;
            seen[c] = 1;
            var bs = li.getAttribute('data-bs') || 'z';
            out.push('<div class="apx-chip"><span>' + esc(curName(c)) + ' <bdi>' + esc(c) + '</bdi></span><strong>' + esc(li.getAttribute('data-bn') || '0') + '</strong><b class="apx-' + bs + '">' + esc(li.getAttribute('data-bl') || '') + '</b></div>');
        });
        box.innerHTML = out.join('');
    }

    // ---- معاملات خزانه: «ارز | جمع ورود | جمع خروج | موجودی فعلی» برای ردیف‌های نمایش‌داده‌شده ----
    function cashSummary(L) {
        var box = L.bar.querySelector('.apx-cbsum'); if (!box) return;
        var bal = {}, order = [];
        var os = $('cashbox-transactions-summary');
        if (os) os.querySelectorAll('.cbtx-sum-row').forEach(function (row) {
            var sp = row.querySelectorAll('span');
            if (sp.length < 5) return;
            var v = (sp[4].textContent || '').replace(/^[^:]*:\s*/, '').trim(), i = v.indexOf(' ');
            var lbl = i === -1 ? '' : v.substr(i + 1).trim(), num = i === -1 ? v : v.substr(0, i);
            if (!lbl) return;
            if (!(lbl in bal)) order.push(lbl);
            bal[lbl] = num;
        });
        var sums = {};
        rows(L).forEach(function (r) {
            if (r.classList.contains('apx-fh')) return;
            var li = r.querySelector('.apx-li'); if (!li) return;
            var c = li.getAttribute('data-cur') || '', k = li.getAttribute('data-k');
            var a = parseFloat(r.dataset.amount) || 0;
            if (!sums[c]) sums[c] = { i: 0, o: 0 };
            if (k === 'in') sums[c].i += a; else if (k === 'out') sums[c].o += a;
            if (!(c in bal) && order.indexOf(c) === -1) order.push(c);
        });
        var f = L.st.cur;
        var lines = order.filter(function (c) { return !f || f === c; }).map(function (c) {
            var s = sums[c] || { i: 0, o: 0 };
            return '<div class="apx-sl"><b>' + esc(c) + '</b><b class="apx-in">' + esc(fmtN(Math.round(s.i * 100) / 100)) + '</b><b class="apx-out">' + esc(fmtN(Math.round(s.o * 100) / 100)) + '</b><b>' + esc(bal[c] != null ? bal[c] : '—') + '</b></div>';
        });
        box.innerHTML = '<div class="apx-sl apx-sh"><span>ارز</span><span>جمع ورود</span><span>جمع خروج</span><span>موجودی فعلی</span></div>' +
            (lines.join('') || '<div class="apx-sl"><span style="grid-column:1/-1;color:var(--text-muted,#64748b);font-size:12px;">بدون معامله</span></div>');
    }

    function buildAll() { var ok = true; Object.keys(LISTS).forEach(function (n) { if (!build(n)) ok = false; }); return ok; }
    function boot() { if (!buildAll()) { var i = 0, t = setInterval(function () { if (buildAll() || ++i > 80) clearInterval(t); }, 400); } }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
    window.apexLists216 = { decorate: decorate, apply: apply, period: period, LISTS: LISTS };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.8) حالتِ تاریک — پالتِ تازهٔ صاحبِ برنامه (گرم و خوانا):
//  زمینه #11120F، کارت‌ها #1F201D، سرِ جدول #292927، خط‌ها #34352F، متن #F2F1EC، متنِ دوم #A3A29A،
//  تأکیدِ نارنجی #FF852F (متنِ روی نارنجی تیره #11120F). رنگ‌های #192C43 و #401A19 به کار نمی‌روند.
//  ۱) همهٔ قاعده‌های موجودِ «dark-mode» (CSSِ برنامه و استایل‌های تزریقی) در زمانِ اجرا به این
//     پالت نگاشت می‌شوند (رنگ‌های معنایی مثل سبز/سرخ/زرد دست نمی‌خورند).
//  ۲) یک لایهٔ تکمیلی برای سطح‌هایی که پیش‌تر در حالتِ تاریک رنگِ روشن داشتند.
//  فقط ظاهر است؛ هیچ داده یا تنظیمی (جز همان کلیدِ قبلیِ darkMode) نوشته نمی‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexXDark) return;
    window.__apexXDark = true;

    var MAP = {
        // زمینه‌های خیلی تیره → #11120F
        '15,23,42': '17,18,15', '2,6,23': '17,18,15', '11,18,32': '17,18,15', '11,18,34': '17,18,15', '17,24,39': '17,18,15', '17,28,51': '17,18,15', '12,19,34': '17,18,15',
        // سطح‌ها (کارت/پنل) → #1F201D
        '30,41,59': '31,32,29', '23,32,51': '31,32,29', '22,35,58': '31,32,29', '23,34,54': '31,32,29', '23,35,58': '31,32,29',
        '22,32,50': '31,32,29', '26,38,64': '31,32,29', '22,38,61': '31,32,29', '31,41,55': '31,32,29', '30,58,95': '31,32,29',
        // سطحِ برجسته/هاور → #292927
        '39,52,73': '41,41,39', '38,52,74': '41,41,39', '37,51,71': '41,41,39', '34,52,82': '41,41,39', '43,58,82': '41,41,39', '45,74,122': '41,41,39', '55,65,81': '41,41,39',
        // خط و حاشیه → #34352F
        '51,65,85': '52,53,48', '71,85,105': '66,67,61', '75,85,99': '66,67,61',
        // متنِ دوم → #A3A29A
        '148,163,184': '163,162,154', '133,149,171': '163,162,154', '147,180,222': '163,162,154', '100,116,139': '138,137,128', '156,163,175': '163,162,154',
        // متنِ اصلی → #F2F1EC
        '241,245,249': '242,241,236', '226,232,240': '242,241,236', '248,250,252': '242,241,236', '219,230,247': '242,241,236', '203,213,225': '214,212,204', '229,231,235': '242,241,236',
        // آبی‌های تأکید → نارنجیِ #FF852F
        '59,130,246': '255,133,47', '37,99,235': '255,133,47', '96,165,250': '255,133,47', '147,197,253': '255,133,47', '191,219,254': '255,133,47', '99,102,241': '255,133,47',
        '30,58,138': '92,45,12'
    };
    function hex2rgb(h) {
        h = h.replace('#', '');
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        return parseInt(h.substr(0, 2), 16) + ',' + parseInt(h.substr(2, 2), 16) + ',' + parseInt(h.substr(4, 2), 16);
    }
    function mapVal(v) {
        if (!v || v.indexOf('var(') === 0 && v.indexOf('#') === -1 && v.indexOf('rgb') === -1) return v;
        var out = v.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/g, function (m, r, g, b, a) {
            var k = r + ',' + g + ',' + b, t = MAP[k];
            if (!t) return m;
            return a ? 'rgba(' + t + a + ')' : 'rgb(' + t + ')';
        });
        out = out.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, function (m) {
            var t = MAP[hex2rgb(m)];
            return t ? 'rgb(' + t + ')' : m;
        });
        return out;
    }
    // (2.1.8) زمینهٔ نارنجی با متنِ سفید خوانا نیست (کنتراست ۲٫۶): متنِ روشنِ همان قاعده تیره (#11120F) می‌شود
    function accentText(changes, st) {
        var bg = changes.some(function (c) { return /^background/.test(c[0]) && /rgba?\(\s*255\s*,\s*133\s*,\s*47/.test(c[1]); });
        if (!bg) return;
        if (changes.some(function (c) { return c[0] === 'color'; })) return;
        var t = trip(st.getPropertyValue('color') || ''); if (!t) return;
        var q = t.split(',').map(Number); if ((0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]) < 200) return;
        changes.push(['color', 'rgb(17,18,15)', st.getPropertyPriority('color')]);
    }
    var done = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
    function isDarkSel(s) { return /\bdark-mode\b/.test(s); }
    function fixRule(rule, parent, idx) {
        if (!rule) return 0;
        if (rule.cssRules && !rule.selectorText) {   // @media / @supports
            var n = 0; for (var i = rule.cssRules.length - 1; i >= 0; i--) n += fixRule(rule.cssRules[i], rule, i); return n;
        }
        var sel = rule.selectorText; if (!sel || !isDarkSel(sel)) return 0;
        var st = rule.style, changes = [];
        for (var j = 0; j < st.length; j++) {
            var p = st[j], v = st.getPropertyValue(p), nv = mapVal(v);
            if (nv !== v) changes.push([p, nv, st.getPropertyPriority(p)]);
        }
        ['background', 'border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'border-color', 'outline', 'color'].forEach(function (p) {
            var v = st.getPropertyValue(p);
            if (!v || v.indexOf('var(') === -1) return;
            var nv = navyFix(p, v, sel, false);
            if (nv != null) changes.push([p, mapVal(nv), st.getPropertyPriority(p)]);
        });
        if (!changes.length) return 0;
        accentText(changes, st);
        var parts = sel.split(',');
        var darkParts = parts.filter(function (s) { return isDarkSel(s); });
        if (darkParts.length === parts.length) {
            changes.forEach(function (c) { st.setProperty(c[0], c[1], c[2]); });
        } else if (parent && parent.insertRule) {
            // قاعدهٔ مختلط: فقط بخشِ تاریک یک قاعدهٔ تازه می‌گیرد؛ حالتِ روشن دست نمی‌خورد
            var body = changes.map(function (c) { return c[0] + ':' + c[1] + (c[2] ? ' !important' : ''); }).join(';');
            try { parent.insertRule(darkParts.join(',') + '{' + body + '}', idx + 1); } catch (e) {}
        }
        return changes.length;
    }
    // قاعده‌های عادی (حالتِ روشن) که رنگِ سرمه‌ایِ برند دارند: یک نسخهٔ «body.dark-mode …» با رنگِ
    // مناسبِ تاریک کنارشان ساخته می‌شود (خودِ قاعدهٔ روشن دست نمی‌خورد).
    var NAVY = { '30,58,95': 1, '27,42,74': 1, '36,59,94': 1, '22,44,74': 1, '30,58,96': 1 };
    var SLATE_TXT = { '30,41,59': 1, '15,23,42': 1, '51,65,85': 1, '27,42,74': 1, '30,58,95': 1, '17,24,39': 1, '31,41,55': 1 };
    var NAVYVARS = {};
    var SKIP = /preview|print|invoice|bill-paper|bset-pv|hdr-logo|@page/i;
    function trip(v) {
        var m = String(v).trim().match(/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/); if (m) return hex2rgb(m[0]);
        m = String(v).match(/^\s*rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/); return m ? m[1] + ',' + m[2] + ',' + m[3] : '';
    }
    function collectVars(rule) {
        if (rule && rule.cssRules && !rule.selectorText) { for (var i = 0; i < rule.cssRules.length; i++) collectVars(rule.cssRules[i]); return; }
        if (!rule || !rule.style || !rule.selectorText || isDarkSel(rule.selectorText)) return;
        for (var j = 0; j < rule.style.length; j++) {
            var p = rule.style[j]; if (p.indexOf('--') !== 0) continue;
            var t = trip(rule.style.getPropertyValue(p));
            if (NAVY[t] || t === '30,41,59') NAVYVARS[p] = t;
        }
    }
    function navyFix(prop, v, sel, lightBg) {
        var hit = false, isText = (prop === 'color' || prop === '-webkit-text-fill-color');
        if (isText && lightBg) return null;
        v = v.replace(/var\(\s*(--[\w-]+)\s*(,[^)]*)?\)/g, function (m, name, fb) { return NAVYVARS[name] ? 'rgb(' + NAVYVARS[name] + ')' : (fb ? fb.replace(/^,\s*/, '') : m); });
        v = v.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, function (m) { return 'rgb(' + hex2rgb(m) + ')'; });
        var out = v.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/g, function (m, r, g, b, a) {
            var k = r + ',' + g + ',' + b;
            if (isText ? !SLATE_TXT[k] : !(NAVY[k] || (k === '30,41,59' && /^background/.test(prop)))) return m;
            hit = true;
            var t;
            if (isText) t = '242,241,236';
            else if (prop.indexOf('border') !== -1 || prop.indexOf('outline') !== -1 || prop === 'box-shadow') t = '52,53,48';
            else if (/active|btn|fab|button|selected|badge|tab|chip|toggle|switch|primary|-on\b|checked/i.test(sel)) t = '255,133,47';
            else t = '31,32,29';
            return a ? 'rgba(' + t + a + ')' : 'rgb(' + t + ')';
        });
        return hit ? out : null;
    }
    function darkSel(sel) {
        var parts = sel.split(','), out = [];
        parts.forEach(function (p) {
            p = p.trim(); if (!p || SKIP.test(p)) return;
            if (/^(:root|html)\b/.test(p)) return;
            if (/^body\b/.test(p)) out.push(p.replace(/^body/, 'body.dark-mode'));
            else out.push('body.dark-mode ' + p);
        });
        return out.join(',');
    }
    function genDark(rule, parent, idx) {
        if (!rule || !parent || !parent.insertRule) return;
        var sel = rule.selectorText; if (!sel || isDarkSel(sel) || SKIP.test(sel)) return;
        var st = rule.style, decl = [];
        var bgT = trip(st.getPropertyValue('background-color')), lightBg = false;
        if (bgT) { var q = bgT.split(',').map(Number); lightBg = (0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]) > 150; }
        for (var j = 0; j < st.length; j++) {
            var p = st[j];
            if (!/^(color|background-color|background-image|border-(top|right|bottom|left)-color|outline-color|box-shadow|-webkit-text-fill-color)$/.test(p)) continue;
            var v = st.getPropertyValue(p), nv = navyFix(p, v, sel, lightBg);
            if (nv != null) decl.push(p + ':' + nv + (st.getPropertyPriority(p) ? ' !important' : ''));
        }
        ['background', 'border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'border-color', 'outline'].forEach(function (p) {
            var v = st.getPropertyValue(p);
            if (!v || v.indexOf('var(') === -1) return;
            var nv = navyFix(p, v, sel, lightBg);
            if (nv != null) decl.push(p + ':' + nv + (st.getPropertyPriority(p) ? ' !important' : ''));
        });
        if (!decl.length) return;
        var _ch = decl.map(function (d) { var k = d.indexOf(':'); return [d.slice(0, k), d.slice(k + 1), '']; }), _n = _ch.length;
        accentText(_ch, st);
        if (_ch.length > _n) decl.push(_ch[_n][0] + ':' + _ch[_n][1] + (_ch[_n][2] ? ' !important' : ''));
        var ds = darkSel(sel); if (!ds) return;
        try { parent.insertRule(ds + '{' + decl.join(';') + '}', idx + 1); } catch (e) {}
    }
    function walkGen(rule, parent, idx) {
        if (rule && rule.cssRules && !rule.selectorText) { for (var i = rule.cssRules.length - 1; i >= 0; i--) walkGen(rule.cssRules[i], rule, i); return; }
        genDark(rule, parent, idx);
    }
    function fixSheet(sh) {
        if (!sh || (done && done.has(sh))) return;
        var rules; try { rules = sh.cssRules; } catch (e) { return; }   // برگهٔ دامنهٔ دیگر
        if (!rules) return;
        if (done) done.add(sh);
        if (sh.ownerNode && sh.ownerNode.id === 'apex-216-xdark-css') return;
        for (var i = rules.length - 1; i >= 0; i--) { try { fixRule(rules[i], sh, i); } catch (e) {} }
        for (var c = 0; c < rules.length; c++) { try { collectVars(rules[c]); } catch (e) {} }
        for (var k = rules.length - 1; k >= 0; k--) { try { walkGen(rules[k], sh, k); } catch (e) {} }
    }
    function fixAll() {
        // (2.1.34) فقط برگه‌های تازه پیمایش می‌شوند (متغیرهای برگه‌های قبلی از پیش جمع شده‌اند) — سریع‌تر روی دستگاه‌های ضعیف
        var ss = document.styleSheets, fresh = [];
        for (var i = 0; i < ss.length; i++) { if (!(done && done.has(ss[i]))) fresh.push(ss[i]); }
        for (var f = 0; f < fresh.length; f++) { try { var rr = fresh[f].cssRules; for (var c = 0; c < rr.length; c++) collectVars(rr[c]); } catch (e) {} }
        for (var j = 0; j < fresh.length; j++) fixSheet(fresh[j]);
    }

    // ---- لایهٔ تکمیلیِ X ----
    var B = 'body.dark-mode';
    var css = document.createElement('style');
    css.id = 'apex-216-xdark-css';
    css.textContent = [
        B + '{--bg-body:#11120F;--bg-surface:#1F201D;--bg-sidebar:#11120F;--bg-input:#11120F;--text-main:#F2F1EC;--text-muted:#A3A29A;--text-on-dark:#F2F1EC;--text-inverse:#11120F;' +
            '--border-color:#34352F;--border-focus:#FF852F;--table-head-bg:#292927;--table-head-text:#F2F1EC;--table-row-hover:rgba(242,241,236,.03);--table-border:#34352F;' +
            '--primary:#FF852F;--primary-gradient:linear-gradient(135deg,#FF852F 0%,#E9741F 100%);--info:#FF852F;--accent:#FFB37A;' +
            '--shadow-sm:none;--shadow-md:0 0 0 1px #34352F;--shadow-lg:0 8px 28px rgba(0,0,0,.55),0 0 0 1px #34352F;--shadow-input:0 0 0 2px rgba(255,133,47,.35);' +
            '--nd-bg:#11120F;--nd-card:#1F201D;--nd-card-head:#1F201D;--nd-border:#34352F;--nd-text:#F2F1EC;--nd-text-soft:#A3A29A;--nd-shadow:none;--nd-donut-empty:#34352F;' +
            'background:#11120F !important;color:#F2F1EC;color-scheme:dark;}',
        'html:has(body.dark-mode){background:#11120F;color-scheme:dark;}',
        B + ' .main-content,' + B + ' .content,' + B + ' .section,' + B + ' main{background-color:transparent;}',
        // نوارهای بالا (سرتیترِ لیست/فورم)
        B + ' .list-header-filter,' + B + ' .bill-header-bar,' + B + ' .section-header,' + B + ' .dash-topbar,' + B + ' .top-bar,' + B + ' .header-bar{background:rgba(17,18,15,.92) !important;border-bottom:1px solid #34352F !important;box-shadow:none !important;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);}',
        // سایدبار و نوارِ پایین
        B + ' .sidebar,' + B + ' .settings-sidebar{background:#11120F !important;border-left:1px solid #34352F !important;border-right:1px solid #34352F !important;}',
        B + ' .bottom-nav,' + B + ' .mobile-bottom-nav,' + B + ' .bottom-navigation,' + B + ' nav.bottom-bar{background:rgba(17,18,15,.94) !important;border-top:1px solid #34352F !important;box-shadow:none !important;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);}',
        // ورودی‌ها
        B + ' input:not([type=checkbox]):not([type=radio]):not([type=color]):not([type=range]),' + B + ' select,' + B + ' textarea{background-color:#11120F;color:#F2F1EC;border-color:#34352F;}',
        B + ' input:focus,' + B + ' select:focus,' + B + ' textarea:focus{border-color:#FF852F !important;box-shadow:0 0 0 1px #FF852F !important;}',
        B + ' input::placeholder,' + B + ' textarea::placeholder{color:#8A897F !important;opacity:1;}',
        B + ' select option{background:#1F201D;color:#F2F1EC;}',
        B + ' .bill-field{background-color:#11120F !important;border-color:#34352F !important;}',
        B + ' .bill-field input,' + B + ' .bill-field select,' + B + ' .bill-field textarea{background:transparent !important;}',
        // کارت‌ها و سطح‌های عمومی
        B + ' .card,' + B + ' .stat-card,' + B + ' .modal-content,' + B + ' .bill-layout,' + B + ' .form-container,' + B + ' .settings-card,' + B + ' .cash-box-card,' + B + ' .fin-cb-card,' + B + ' .person-card,' + B + ' .product-card,' + B + ' .sales-card,' + B + ' .filter-menu,' + B + ' .sort-menu{background-color:#1F201D !important;border-color:#34352F !important;color:#F2F1EC;box-shadow:none !important;}',
        B + ' .apx-lsec .sales-card.apx-li{background:transparent !important;}',
        B + ' .table-container,' + B + ' table{background-color:#11120F;border-color:#34352F;}',
        B + ' th{background-color:#292927 !important;color:#F2F1EC !important;border-color:#34352F !important;}',
        B + ' td{border-color:#34352F;}',
        B + ' tbody tr:hover{background-color:rgba(242,241,236,.03);}',
        // منوها و پنجره‌های شناور (برخی رنگِ روشنِ inline دارند)
        B + ' .floating-action-toolbar,' + B + ' .dropdown-menu,' + B + ' .context-menu,' + B + ' .apx-dc-menu{background:#11120F !important;border:1px solid #34352F !important;box-shadow:0 8px 28px rgba(0,0,0,.55),0 0 0 1px #34352F !important;color:#F2F1EC !important;}',
        B + ' .floating-action-toolbar button span{color:#F2F1EC !important;}',
        B + ' .floating-action-toolbar button:hover{background:rgba(242,241,236,.06) !important;}',
        B + ' .modal,' + B + ' .modal-overlay,' + B + ' .apex-modal-backdrop{background-color:rgba(0,0,0,.6);}',
        B + ' .modal-content,' + B + ' .apex-dlg-card,' + B + ' .swal2-popup{background:#11120F !important;border:1px solid #34352F !important;border-radius:16px;color:#F2F1EC !important;}',
        // دکمه‌ها
        B + ' .btn-primary,' + B + ' button.primary,' + B + ' .bill-btn-save{background:#FF852F !important;border-color:#FF852F !important;color:#11120F !important;}',
        B + ' .btn-primary:hover,' + B + ' .bill-btn-save:hover{background:#E9741F !important;}',
        B + ' .btn-secondary{background:transparent !important;border:1px solid #5A5A52 !important;color:#F2F1EC !important;}',
        B + ' a{color:#FF852F;}',
        // اسکرول‌بار
        B + ' ::-webkit-scrollbar{width:10px;height:10px;}' + B + ' ::-webkit-scrollbar-track{background:#11120F;}' + B + ' ::-webkit-scrollbar-thumb{background:#34352F;border-radius:8px;border:2px solid #11120F;}',
        // لیست‌های تازهٔ 2.1.6
        B + ' .apx-lsec .table-container{background:transparent !important;border:0 !important;}',
        B + ' .apx-lsec tr.sales-card-row{background:#1F201D !important;border-color:#34352F !important;box-shadow:none !important;}',
        B + ' .apx-lhead{background:#292927;color:#A3A29A;}',
        B + ' .apx-lsec{--apx-in:#4CC38A;--apx-sin:#4CC38A;--apx-out:#F26B6B;--apx-sout:#F26B6B;--apx-fx:#FF852F;--apx-sfx:#FF852F;--apx-snt:#5A5A52;--apx-tint:rgba(242,241,236,.04);}',
        // داشبورد
        B + ' #dashboard .nd-card{background:#1F201D !important;border-color:#34352F !important;}',
        B + ' #dashboard .nd-card-head{background:#1F201D !important;border-bottom-color:#34352F !important;}',
        // دکمه‌ها و کارت‌هایی که در حالتِ تاریک هم رنگِ روشن داشتند
        B + ' .bill-pill:not(#_x):not(.bill-pill-active),' + B + ' .rp-cur-btn:not(#_x):not(.active),' + B + ' .fin-transfer-btn-new:not(#_x){background:transparent !important;border:1px solid #5A5A52 !important;color:#F2F1EC !important;}',
        B + ' .bill-pill:not(#_x):not(.bill-pill-active) i,' + B + ' .fin-transfer-btn-new:not(#_x) i{color:#FF852F !important;}',
        B + ' .bill-pill:not(#_x):not(.bill-pill-active):hover,' + B + ' .rp-cur-btn:not(#_x):not(.active):hover{background:rgba(242,241,236,.08) !important;}',
        B + ' .wk-btn.active:not(#_x){background:#FF852F !important;color:#11120F !important;border-color:#FF852F !important;}',
        B + ' .cash-box-card.fin-cb-card.fin-cb-beige:not(#_x){background:#1F201D !important;color:#F2F1EC !important;box-shadow:0 0 0 1px #34352F, 5px -5px 0 0 #FF852F !important;}',
        B + ' .fin-cb-card.fin-cb-beige:not(#_x) .fin-cb-name,' + B + ' .fin-cb-card.fin-cb-beige:not(#_x) .fin-cb-kebab,' + B + ' .fin-cb-card.fin-cb-beige:not(#_x) *{color:#F2F1EC !important;}',
        B + ' .cash-box-card.fin-cb-card.fin-cb-navy:not(#_x){background:#11120F !important;color:#F2F1EC !important;box-shadow:0 0 0 1px #34352F !important;}',
        B + ' .bottom-nav .nav-btn:not(#_x){color:#A3A29A !important;}' + B + ' .bottom-nav .nav-btn:not(#_x) span{color:inherit !important;}',
        B + ' .bottom-nav .nav-btn.active:not(#_x){background:#FF852F !important;color:#11120F !important;box-shadow:none !important;}',
        B + ' .bill-btn-cancel:not(#_x),' + B + ' .bill-btn-print:not(#_x){background:transparent !important;border:1px solid #5A5A52 !important;color:#F2F1EC !important;box-shadow:none !important;}',
        B + ' .bill-btn-cancel:not(#_x):hover,' + B + ' .bill-btn-print:not(#_x):hover{background:rgba(242,241,236,.08) !important;}',
        B + ' .pdc-badge:not(#_x),' + B + ' .pdc-badge:not(#_x) *{color:#11120F !important;}',
        B + ' .receipt-dest-tab.is-active:not(#_x),' + B + ' .receipt-dest-tab.is-active:not(#_x) *{color:#11120F !important;}',
        // (2.1.9) فورم‌ها: بدونِ پنلِ رنگیِ پشتِ فیلدها؛ فقط قابِ خودِ فیلدها دیده می‌شود
        B + ' .bill-layout:not(#_x):not(#_y){background:#11120F !important;background-color:#11120F !important;}',
        B + ' .bill-items-box:not(#_x):not(#_y),' + B + ' .bill-actionbar:not(#_x):not(#_y),' + B + ' .bill-field:not(#_x):not(#_y),' + B + ' .bill-inline-field:not(#_x):not(#_y),' + B + ' .bill-receive-field:not(#_x):not(#_y),' + B + ' input.bill-inline-input:not(#_x):not(#_y),' + B + ' .ps-fields-cell:not(#_x):not(#_y){background:transparent !important;background-color:transparent !important;}',
        // فیلدهایی که قاب نداشتند و فقط با رنگِ زمینه دیده می‌شدند، قابِ نازک می‌گیرند
        B + ' .receipt-dest-pane > .bill-inline-field:not(#_x):not(#_y),' + B + ' .bill-inline-field--amount:not(#_x):not(#_y){border:1px solid rgba(255,255,255,.16) !important;border-radius:12px !important;}',
        // فهرستِ بازشوِ select رنگِ خودش را از select می‌گیرد؛ پس زمینهٔ select هم‌رنگِ صفحه (نه شفاف) می‌ماند
        B + ' select.bill-inline-input:not(#_x):not(#_y),' + B + ' select.mc-add-cur-select:not(#_x):not(#_y){background-color:#11120F !important;}',
        // (2.1.11) نوارِ جستجوی سرِ همهٔ لیست‌ها (برگشت‌ها و سفارش‌ها سفید مانده بودند)
        B + ' .list-header-filter input[type=text]:not(#_x):not(#_y),' + B + ' .list-header-filter input[type=search]:not(#_x):not(#_y){background:#1F201D !important;color:#F2F1EC !important;border-color:#34352F !important;}',
        B + ' #persons-table th:not(#_x),' + B + ' #returns-table th:not(#_x),' + B + ' #expenses-table th:not(#_x){background:#292927 !important;color:#F2F1EC !important;border-color:#34352F !important;}',
        // (2.1.11) منوی دانلودِ گزارش (PDF/Excel)
        B + ' .rp-dl-menu:not(#_x){background:#1F201D !important;border:1px solid #34352F !important;box-shadow:0 10px 28px rgba(0,0,0,.55) !important;}',
        B + ' .rp-dl-menu:not(#_x) button{color:#F2F1EC !important;background:transparent !important;}',
        B + ' .rp-dl-menu:not(#_x) button:hover{background:#292927 !important;}',
        B + ' .rp-dl-menu:not(#_x) button i.fa-file-pdf{color:#F26B6B !important;}' + B + ' .rp-dl-menu:not(#_x) button i.fa-file-excel{color:#4CC38A !important;}',
        // (2.1.11) کارتِ «خلاصه معاملات» داشبورد
        B + ' .day-summary-overlay:not(#_x){background:rgba(0,0,0,.6) !important;}',
        B + ' .day-summary-card:not(#_x){background:#1F201D !important;background-image:none !important;border:1px solid #34352F !important;box-shadow:0 18px 50px rgba(0,0,0,.6) !important;}',
        B + ' .day-summary-card:not(#_x) .dsc-row{background:#292927 !important;border:1px solid #34352F !important;}',
        B + ' .day-summary-card:not(#_x) .dsc-row-sep{border-top:2px solid #3D3E38 !important;}',
        B + ' .day-summary-card:not(#_x) .dsc-title,' + B + ' .day-summary-card:not(#_x) .dsc-name,' + B + ' .day-summary-card:not(#_x) .dsc-val{color:#F2F1EC !important;}',
        B + ' .day-summary-card:not(#_x) .dsc-title-icon{color:#FF852F !important;}',
        B + ' .day-summary-card:not(#_x) .dsc-unit-badge{color:#A3A29A !important;}',
        B + ' .day-summary-card:not(#_x) .dsc-toggle{background:#292927 !important;color:#F2F1EC !important;border:1px solid #34352F !important;}',
        // (2.1.11) دکمه‌های پنجرهٔ پیام/تأیید
        B + ' .btn-secondary:not(#_x):not(#_y){background:#292927 !important;background-image:none !important;color:#F2F1EC !important;border:1px solid #34352F !important;}',
        B + ' .btn-danger:not(#_x):not(#_y){background:#DC2626 !important;background-image:none !important;color:#FFFFFF !important;border-color:#DC2626 !important;}',
        // (2.1.11) کلیدِ روشن/خاموشِ سایدبار، دکمهٔ فیلترِ «تسلیم‌دهی»، دکمهٔ اصلیِ سایدبار
        B + ' .ssb-toggle-pill:not(.active):not(#_x){background:#34352F !important;}',
        B + ' .filter-icon-btn:not(#_x):not(#_y){background:#292927 !important;color:#F2F1EC !important;border-color:#34352F !important;}',
        B + ' .ssb-btn-primary:not(#_x):not(#_y),' + B + ' .ssb-btn-primary:not(#_x):not(#_y) *{color:#11120F !important;}',
        // (2.1.9) دکمه‌های سه‌نقطه: بدونِ زمینه، نقطه‌ها سفید
        [' .action-trigger-btn', ' .sales-card-kebab', ' .product-card-kebab', ' .person-card-kebab', ' .wh-dots', ' .fin-cb-kebab', ' .cbtx-kebab'].map(function (k) { return B + k + ':not(#_x):not(#_y)'; }).join(',') +
            '{background:transparent !important;background-color:transparent !important;border-color:transparent !important;box-shadow:none !important;color:#FFFFFF !important;}',
        [' .action-trigger-btn', ' .sales-card-kebab', ' .product-card-kebab', ' .person-card-kebab', ' .wh-dots', ' .fin-cb-kebab', ' .cbtx-kebab'].map(function (k) { return B + k + ':not(#_x):not(#_y) *'; }).join(',') +
            '{color:#FFFFFF !important;fill:#FFFFFF !important;}',
        B + ' .receipt-dest-tab:not(#_x):not(.is-active){background:transparent !important;border-color:#34352F !important;color:#F2F1EC !important;}',
        B + ' .fin-cb-card .fin-cb-kebab:not(#_x){background:transparent !important;color:#F2F1EC !important;}',
        // فورم‌های بل
        B + ' .bill-more-panel,' + B + ' .bill-items-table,' + B + ' .bill-body{background-color:transparent;}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(css);

    fixAll();
    // استایل‌هایی که بعداً اضافه می‌شوند هم نگاشت شوند
    if (typeof MutationObserver !== 'undefined') {
        var t = 0;
        // (2.1.34) نگاشت پیش از نخستین نقاشیِ صفحه انجام شود (نه ۵۰ میلی‌ثانیه بعد) تا رنگ‌های قدیمی لحظه‌ای دیده نشوند
        new MutationObserver(function () { if (t) return; t = 1; try { fixAll(); } catch (e) {} t = 0; })
            .observe(document.head || document.documentElement, { childList: true, subtree: true });
    }
    window.addEventListener('load', function () { setTimeout(fixAll, 0); });
    window.apexXDarkFix = fixAll;
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.6) امور مالی ← «شرکا و مضاربت» + گزینه‌های کارمند (تغییر معاش، حاضری، روزنامچه)
//  • شرکا: ثبتِ شریک (سرمایهٔ پول/جنس/دارایی، جدید یا موجود)، سهم و شرایط، و عملیاتِ شریک از منوی ⋮.
//    پولِ شریک از همان مسیرِ فورمِ «افزودن/برداشت خزانه» (updateCashboxBalance + لاگِ خزانه) وارد/خارج
//    می‌شود؛ جنسِ شریک از همان مسیرِ «ورودی/خروجیِ جنس» (saveTransfer + adjustProductStockById).
//    دفترِ شرکا در کلیدِ apex-partners نگه‌داری و از مسیرِ store_settings میانِ دستگاه‌ها همگام می‌شود.
//  • کارمندان: تغییرِ معاش با تاریخِ اجرا (معاشِ قبلی در تاریخچه می‌ماند؛ معاشِ کارمند از تاریخِ اجرا
//    عوض می‌شود)، حاضری دستی/دستگاه (CSV یا attlog دستگاه‌های ZKTeco)، کسرِ پیشنهادی و روزنامچه.
//    هیچ پرداختی خودکار انجام نمی‌شود و محاسبهٔ معاش/پرداختیِ موجود تغییر نمی‌کند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexBiz216) return;
    window.__apexBiz216 = true;

    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function en(s) { return String(s == null ? '' : s).replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/٫/g, '.').replace(/[٬,]/g, ''); }
    function num(v) { var n = parseFloat(en(v)); return isFinite(n) ? n : 0; }
    function r2(n) { return Math.round((+n + Number.EPSILON) * 100) / 100; }
    function fmt(n) { try { if (typeof formatNumber === 'function') return formatNumber(r2(n)); } catch (e) {} return String(r2(n)); }
    function base() { try { return (typeof _baseCur === 'function') ? _baseCur() : 'AFN'; } catch (e) { return 'AFN'; } }
    function curLbl(c) { try { return (typeof getCurrencyLabel === 'function') ? getCurrencyLabel(c) : c; } catch (e) { return c; } }
    function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
    function msg(t, m) { try { if (typeof showMessage === 'function') return showMessage(t, m); } catch (e) {} alert(m); }
    function toast(m) { try { if (typeof showToast === 'function') return showToast(m, 'success'); } catch (e) {} }
    function rd(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return (v && typeof v === 'object') ? v : d; } catch (e) { return d; } }
    function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { msg('خطا', 'ذخیره ممکن نشد: ' + (e && e.message)); return false; } try { window.dispatchEvent(new CustomEvent('jouya-data-change', { detail: { reason: k } })); } catch (e) {} return true; }
    function clone(o) { return JSON.parse(JSON.stringify(o)); }

    // ---- تاریخِ شمسی ----
    var FMT = null;
    try { FMT = new Intl.DateTimeFormat('en-US-u-ca-persian', { timeZone: 'Asia/Kabul', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) {}
    function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
    function jToday() {
        if (!FMT) return '';
        var v = {}; FMT.formatToParts(new Date()).forEach(function (p) { v[p.type] = en(p.value); });
        return v.year + '/' + pad(v.month) + '/' + pad(v.day);
    }
    function jNorm(s) { var m = en(s).trim().match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/); return m ? (m[1] + '/' + pad(m[2]) + '/' + pad(m[3])) : ''; }
    function jValid(s) { var m = jNorm(s).match(/^(\d{4})\/(\d{2})\/(\d{2})$/); if (!m) return false; var mo = +m[2], d = +m[3]; return mo >= 1 && mo <= 12 && d >= 1 && d <= (mo <= 6 ? 31 : 30); }
    function nowTime() { try { var t = (typeof _nowJalaliDateTime === 'function') ? _nowJalaliDateTime() : ''; var i = t.indexOf(' '); return i === -1 ? '' : t.substr(i + 1); } catch (e) { return ''; } }
    function stamp() { return (typeof _nowJalaliDateTime === 'function') ? _nowJalaliDateTime() : new Date().toISOString(); }
    // میلادی (از دستگاه) ← شمسی
    function g2j(iso) { try { var d = new Date(iso + 'T12:00:00Z'); if (isNaN(d) || !FMT) return ''; var v = {}; FMT.formatToParts(d).forEach(function (p) { v[p.type] = en(p.value); }); return v.year + '/' + pad(v.month) + '/' + pad(v.day); } catch (e) { return ''; } }

    // ---- سطوحِ مشترکِ رابط ----
    var css = document.createElement('style');
    css.id = 'apex-216-biz-css';
    css.textContent = [
        '.apb-page .bill-body{display:flex;flex-direction:column;gap:12px;}',
        '.apb-dbar{display:flex;gap:8px;margin-bottom:10px;}.apb-dbar .apb-add{flex:1;}',
        '.apb-sec{font-weight:800;font-size:.95rem;color:var(--text-main,#0f172a);display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;}',
        '.apb-sec small{font-weight:500;color:var(--text-muted,#64748b);font-size:.75rem;}',
        '.apb-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}',
        '@media (max-width:700px){.apb-grid{grid-template-columns:1fr;}}',
        '.apb-seg{display:flex;gap:4px;padding:3px;border:1px solid var(--border-color,#cbd5e1);border-radius:11px;}',
        '.apb-seg button{flex:1;min-height:36px;border:0;border-radius:8px;background:transparent;color:var(--text-muted,#64748b);font:inherit;font-weight:700;cursor:pointer;}',
        '.apb-seg button.active{background:var(--primary,#2563eb);color:#fff;}',
        '.apb-panel{border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:9px;}',
        '.apb-panelhead{display:flex;justify-content:space-between;align-items:center;font-weight:800;}',
        '.apb-sum{border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:4px 12px;}',
        '.apb-line{display:flex;justify-content:space-between;gap:10px;padding:6px 0;font-size:.86rem;}',
        '.apb-line + .apb-line{border-top:1px dashed var(--border-color,#e2e8f0);}',
        '.apb-line span{color:var(--text-muted,#64748b);}.apb-line b{direction:ltr;}',
        '.apb-pos{color:#16a34a;}.apb-neg{color:#dc2626;}body.dark-mode .apb-pos{color:#00ba7c;}body.dark-mode .apb-neg{color:#f4212e;}',
        '.apb-hint{font-size:.78rem;color:var(--text-muted,#64748b);line-height:1.7;}',
        '.apb-err{display:none;color:#dc2626;font-size:.85rem;font-weight:700;padding:8px 10px;border:1px solid rgba(220,38,38,.35);border-radius:10px;}',
        '.apb-err.show{display:block;}',
        '.apb-ro{flex:1;padding:0 6px;color:var(--text-main,#0f172a);font-size:.88rem;}',
        '.apb-add{border:1px dashed var(--border-color,#94a3b8);background:transparent;color:var(--primary,#2563eb);border-radius:11px;min-height:40px;font:inherit;font-weight:700;cursor:pointer;}',
        '.apb-rm{border:0;background:transparent;color:#dc2626;font:inherit;font-size:.8rem;cursor:pointer;}',
        '.apb-check{display:flex;align-items:center;gap:8px;font-size:.88rem;}',
        '.apb-list{margin:14px 0;padding:0 clamp(0px,1.6vw,28px) 110px;display:flex;flex-direction:column;gap:10px;}',
        '.apb-card{border:1px solid var(--border-color,#e2e8f0);border-radius:14px;background:var(--bg-surface,#fff);padding:12px 14px;display:grid;grid-template-columns:minmax(0,1.4fr) repeat(4,minmax(0,1fr)) 34px;gap:8px;align-items:center;position:relative;}',
        '.apb-card h4{margin:0;font-size:1rem;}.apb-card p{margin:2px 0 0;font-size:.76rem;color:var(--text-muted,#64748b);}',
        '.apb-kv{font-size:.74rem;color:var(--text-muted,#64748b);}.apb-kv b{display:block;font-size:.95rem;color:var(--text-main,#0f172a);direction:ltr;text-align:right;}',
        '.apb-pill{display:inline-block;font-size:.7rem;padding:1px 8px;border-radius:20px;border:1px solid currentColor;margin-right:6px;}',
        '.apb-pill.on{color:#16a34a;}.apb-pill.off{color:#94a3b8;}',
        '@media (max-width:700px){.apb-card{grid-template-columns:1fr 1fr 34px;}.apb-card .apb-head{grid-column:1/3;}.apb-card .apb-k{grid-column:auto;}.apb-card .product-card-actions{grid-column:3;grid-row:1;}}',
        '.apb-owner{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;font-size:.82rem;color:var(--text-muted,#64748b);}',
        '.apb-owner button{border:1px solid var(--border-color,#cbd5e1);background:transparent;border-radius:10px;padding:5px 10px;font:inherit;color:var(--text-main,#0f172a);cursor:pointer;}',
        '.apb-hist{border:1px solid var(--border-color,#e2e8f0);border-radius:12px;padding:10px 12px;}',
        '.apb-hist .top{display:flex;justify-content:space-between;gap:8px;font-weight:700;}.apb-hist p{margin:4px 0;font-size:.82rem;}.apb-hist small{color:var(--text-muted,#64748b);font-size:.74rem;}',
        '.apb-tabs{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;}',
        '.apb-tabs button{min-height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:transparent;color:var(--text-muted,#64748b);font:inherit;font-weight:700;cursor:pointer;}',
        '.apb-tabs button.active{color:var(--primary,#2563eb);border-color:var(--primary,#2563eb);}',
        '.apb-empty{text-align:center;color:var(--text-muted,#64748b);padding:26px 8px;}',
        '.apb-rec{border:1px solid var(--border-color,#e2e8f0);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:4px;}',
        '.apb-rec .top{display:flex;justify-content:space-between;align-items:center;gap:8px;}',
        '.apb-tag{font-size:.72rem;border-radius:20px;padding:1px 9px;border:1px solid var(--border-color,#cbd5e1);color:var(--text-muted,#64748b);}',
        '.apb-ghost{border:1px solid var(--border-color,#cbd5e1);background:transparent;border-radius:10px;min-height:36px;padding:0 12px;font:inherit;color:var(--text-main,#0f172a);cursor:pointer;}',
        '.apb-file{position:relative;overflow:hidden;display:inline-flex;align-items:center;}.apb-file input{position:absolute;inset:0;opacity:0;cursor:pointer;}',
        '.apb-map{display:grid;grid-template-columns:1fr 130px;gap:6px 10px;align-items:center;font-size:.85rem;}',
        '.apb-map input{height:34px;border-radius:9px;border:1px solid var(--border-color,#cbd5e1);background:transparent;color:var(--text-main,#0f172a);text-align:center;direction:ltr;}',
        '.apb-page .bill-field .apb-cur{max-width:110px;}',
        '.apb-check input{width:auto !important;height:auto !important;margin:0 !important;flex:0 0 auto;}',
        '.apb-hdr .list-header-filter{background:#1e3a5f !important;border-bottom:none !important;padding:14px 30px;margin-left:-30px !important;margin-right:-30px !important;gap:14px;box-shadow:0 2px 8px rgba(0,0,0,.12);}',
        '.apb-hdr .section-title-in-filter{color:#fff;font-size:1.15rem;font-weight:800;white-space:nowrap;flex:0 0 auto;}',
        '.apb-hdr .section-title-in-filter .btn-back-header{background:rgba(255,255,255,.14) !important;border:none !important;box-shadow:none !important;}',
        '.apb-hdr .section-title-in-filter .btn-back-header:hover{background:rgba(255,255,255,.26) !important;transform:none !important;}',
        '.apb-hdr .section-title-in-filter .btn-back-header i{color:#fff !important;}',
        '.apb-hdr .list-header-filter > input[type=text]{background:#fff;border:1px solid #fff;color:#1e293b;}',
        '.apb-hdr .list-header-filter > input[type=text]::placeholder{color:#94a3b8;}',
        '@media (max-width:768px){.apb-hdr .list-header-filter{padding:12px 14px;margin-left:-14px !important;margin-right:-14px !important;}}',
        '.apb-card{cursor:pointer;}',
        '.person-row-menu button.apb-del,.person-row-menu button.apb-del i{color:#dc2626 !important;}',
        '.apb-hchips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:12px;}',
        '.apb-hchip{min-width:150px;border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:6px 12px;display:flex;flex-direction:column;}',
        '.apb-hchip span{font-size:.72rem;color:var(--text-muted,#64748b);}.apb-hchip b{font-size:1.05rem;direction:ltr;text-align:right;color:var(--text-main,#0f172a);}.apb-hchip small{font-size:.7rem;font-weight:400;}',
        '.apb-hrow{display:grid;grid-template-columns:34% 22% 20% minmax(0,1fr);align-items:center;min-height:86px;padding:8px 0;margin-bottom:10px;border:1px solid var(--border-color,#e2e8f0);border-radius:14px;background:var(--bg-surface,#fff);text-align:center;position:relative;overflow:hidden;--apb-st:#94a3b8;--apb-ac:var(--text-muted,#64748b);}',
        '.apb-hrow.apb-in{--apb-st:#288cff;--apb-ac:#125bc1;}.apb-hrow.apb-out{--apb-st:#FF2D20;--apb-ac:#C51610;}',
        'body.dark-mode .apb-hrow.apb-in{--apb-st:#4CC38A;--apb-ac:#4CC38A;}body.dark-mode .apb-hrow.apb-out{--apb-st:#F26B6B;--apb-ac:#F26B6B;}',
        '.apb-hrow > div{min-width:0;overflow-wrap:anywhere;display:flex;flex-direction:column;}',
        '.apb-hrow small{font-size:.72rem;color:var(--text-muted,#64748b);font-weight:400;margin-top:2px;}',
        '.apb-hrow .h1{position:relative;text-align:right;padding:4px 40px 4px 6px;align-self:stretch;justify-content:center;}',
        '.apb-hrow .h1::before{content:"";position:absolute;right:0;top:12%;height:76%;width:7px;border-radius:6px 0 0 6px;background:var(--apb-st);}',
        '.apb-hrow .h1 i{position:absolute;right:14px;top:50%;transform:translateY(-50%);color:var(--apb-ac);}',
        '.apb-hrow .h1 b{color:var(--apb-ac);font-size:.92rem;}',
        '.apb-hrow .h2 span{font-size:.82rem;}.apb-hrow bdi{font-size:1.05rem;font-weight:700;direction:ltr;color:var(--text-main,#0f172a);}',
        '.apb-hrow.apb-in .h3 bdi{color:var(--apb-ac);}.apb-hrow.apb-out .h3 bdi{color:var(--apb-ac);}',
        '@media (max-width:600px){.apb-hrow{grid-template-columns:36% 22% 20% minmax(0,1fr);}.apb-hrow .h1{padding-right:32px;}.apb-hrow .h1 i{right:11px;}.apb-hrow bdi{font-size:.9rem;}.apb-hrow small{font-size:.66rem;}}',
        '@media (max-width:600px){#financial .financial-tabs-centered .fin-tab[data-tab="partners"]{font-size:0.66rem !important;gap:5px !important;padding-left:9px !important;padding-right:9px !important;white-space:nowrap !important;}' +
        '#financial .financial-tabs-centered .fin-tab[data-tab="partners"] > i{font-size:0.86rem !important;margin:0 !important;}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(css);

    function field(icon, inner, extra) { return '<div class="bill-field' + (extra ? ' ' + extra : '') + '"><i class="fas ' + icon + ' bill-field-icon"></i>' + inner + '</div>'; }
    function dateField(id, ph) {
        return '<div class="bill-field"><i class="fas fa-calendar-alt bill-field-icon bill-field-icon-btn" role="button" tabindex="0" title="انتخاب تاریخ" onclick="openDateOnlyCalendarPicker(\'' + id + '\',this)"></i>' +
            '<input type="text" id="' + id + '" class="jalali-date" placeholder="' + esc(ph) + '" autocomplete="off"></div>';
    }
    function opts(list, v) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
    function line(a, b, cls) { return '<div class="apb-line"><span>' + esc(a) + '</span><b class="' + (cls || '') + '">' + esc(b) + '</b></div>'; }
    function seg(key, list, v) { return '<div class="apb-seg" data-seg="' + key + '">' + list.map(function (o) { return '<button type="button" data-v="' + o[0] + '" class="' + (o[0] === v ? 'active' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
    function err(id, m) { var e = $(id); if (!e) return; e.textContent = m || ''; e.classList.toggle('show', !!m); }

    function mountSection(id, title, back, bodyHtml, formId) {
        if ($(id)) return $(id);
        var anchor = $('employee-management');
        if (!anchor || !anchor.parentNode) return null;
        var sec = document.createElement('section');
        sec.id = id; sec.className = 'section apb-page';
        sec.innerHTML = '<form class="bill-form" id="' + (formId || id + '-form') + '" novalidate><div class="bill-layout"><div class="bill-header-bar">' +
            '<button type="button" class="btn-back-header" data-back="1" title="برگشت"><i class="fas fa-arrow-right"></i></button>' +
            '<h3 class="bill-header-title">' + esc(title) + '</h3></div><div class="bill-body">' + bodyHtml + '</div></div></form>';
        anchor.parentNode.insertBefore(sec, anchor.nextSibling);
        sec.querySelector('[data-back]').addEventListener('click', back);
        return sec;
    }
    function go(id) { if (typeof showSection === 'function') showSection(id); }
    function backToFinancial() { go('financial'); }

    // ════════════════════════════════════════════════════════════════
    //  شرکا و مضاربت
    // ════════════════════════════════════════════════════════════════
    var PKEY = 'apex-partners';
    var CONTRACTS = [['general', 'شراکت عمومی تجارت'], ['store', 'شراکت فروشگاه'], ['project', 'پروژه / فعالیت مشخص']];
    var KINDS = [['capital', 'سرمایه‌ای'], ['service', 'خدماتی'], ['mixed', 'سرمایه و خدمات'], ['mudaraba', 'مضاربت'], ['other', 'سایر']];
    var ROLES = [['investor', 'سرمایه‌گذار'], ['manager', 'مدیر / عامل'], ['both', 'سرمایه‌گذار و مدیر'], ['service', 'ارائه‌کنندهٔ خدمات'], ['other', 'سایر']];
    var PERIODS = [['monthly', 'ماهانه'], ['quarter', 'سه‌ماهه'], ['annual', 'سالانه'], ['end', 'ختمِ شراکت'], ['other', 'حسبِ توافق']];
    var OPS = [['increase', 'افزایش سرمایه', 'fa-arrow-trend-up'], ['decrease', 'کاهش سرمایه', 'fa-arrow-trend-down'], ['allocate', 'تخصیص مفاد', 'fa-chart-pie'],
        ['profit', 'پرداخت مفاد', 'fa-hand-holding-dollar'], ['advance', 'برداشت علی‌الحساب', 'fa-money-bill-transfer'], ['convert', 'تبدیل مفاد به سرمایه', 'fa-arrows-rotate'],
        ['loss', 'تخصیص ضرر', 'fa-chart-line'], ['transfer', 'انتقال سهم بین شرکا', 'fa-people-arrows'], ['settle', 'تصفیه حساب', 'fa-flag-checkered']];
    function nameOf(list, k) { var f = list.filter(function (x) { return x[0] === k; })[0]; return f ? f[1] : k; }
    function pState() {
        var s = rd(PKEY, null);
        if (!s || !Array.isArray(s.partners)) s = { v: 1, partners: [], history: [], assets: {}, owners: {}, ownerAlloc: {} };
        s.history = s.history || []; s.assets = s.assets || {}; s.owners = s.owners || {}; s.ownerAlloc = s.ownerAlloc || {};
        return s;
    }
    function currentCapital(s, contract) { return num(s.owners[contract]) + s.partners.filter(function (p) { return p.contract === contract && p.status === 'active'; }).reduce(function (a, p) { return a + num(p.capital); }, 0); }

    // دارایی‌های واقعیِ APEX
    function cashboxes() { try { return (db.getCashboxes && db.getCashboxes()) || []; } catch (e) { return []; } }
    function cbBal(box, cur) { try { return (db.getCashboxBalance) ? (parseFloat(db.getCashboxBalance(box, cur)) || 0) : (parseFloat(box.balance) || 0); } catch (e) { return 0; } }
    function currencies() { var c = []; try { if (typeof CurrencySystem !== 'undefined' && CurrencySystem.getCurrencies) c = CurrencySystem.getCurrencies() || []; } catch (e) {} if (!c.length) c = [{ code: base() }]; return c.map(function (x) { return x.code; }); }
    function rateOf(cur) { if (cur === base()) return 1; try { var r = (typeof _dayRateFor === 'function') ? _dayRateFor(cur) : null; return r > 0 ? r : ''; } catch (e) { return ''; } }
    function products() { try { return (db.getAllProducts && db.getAllProducts()) || (db.getProducts && db.getProducts()) || []; } catch (e) { return []; } }
    function prodById(id) { return products().filter(function (p) { return String(p.id) === String(id); })[0] || null; }
    function bookUnit(p) {
        try { var w = (typeof _wavgPurchaseCapitalEngine === 'function') ? _wavgPurchaseCapitalEngine().wavgUnit(p, base()) : null; if (w != null && w > 0) return w; } catch (e) {}
        var b = base(); return num(p['purchasePrice' + b]) || num(p.purchasePriceAFN) || num(p.purchasePrice) || 0;
    }
    function whName(p) { try { var id = (p && p.warehouseId) || 'wh_main'; var w = ((db.getWarehouses && db.getWarehouses()) || []).filter(function (x) { return String(x.id) === String(id); })[0]; return { id: id, name: (w && w.name) || 'گدام اصلی' }; } catch (e) { return { id: 'wh_main', name: 'گدام اصلی' }; } }

    function newRow() { return { id: 'r' + uid(), source: 'new', type: 'money', cashbox: '', currency: base(), amount: '', rate: '', product: '', qty: '', price: '', asset: '', note: '', owner: 'original' }; }
    function rowRate(r) { return r.currency === base() ? 1 : num(r.rate); }
    function rowValue(r) { return r.type === 'goods' ? num(r.qty) * num(r.price) : num(r.amount); }   // در ارزِ ردیف (برای جنس: ارزِ پایه)
    function rowBase(r) { return r.type === 'money' ? rowValue(r) * rowRate(r) : rowValue(r); }
    function rowName(r) {
        if (r.type === 'money') { var b = cashboxes().filter(function (x) { return String(x.id) === String(r.cashbox); })[0]; return (b ? b.name : (r.source === 'previous' ? 'سرمایهٔ قبلی در گردش' : 'خزانه')) + ' · ' + r.currency; }
        if (r.type === 'goods') { var p = prodById(r.product); return 'جنس: ' + (p ? p.name : (r.source === 'previous' ? 'اجناسِ در گردش' : '—')); }
        return 'دارایی: ' + (r.asset || '—');
    }
    function rowText(r) { return r.type === 'money' ? fmt(rowValue(r)) + ' ' + r.currency : r.type === 'goods' ? fmt(num(r.qty)) + ' × ' + fmt(num(r.price)) + ' = ' + fmt(rowValue(r)) + ' ' + base() : fmt(rowValue(r)) + ' ' + base(); }
    function validateRow(r, out) {
        // (2.1.20) سرمایهٔ قبلی: پول/جنسِ شریک که از قبل در گردشِ تجارت است → فقط ارزش لازم است (خزانه/گدام تغییر نمی‌کند)
        if (r.source === 'previous') {
            if (r.type === 'goods') { if (!(num(r.qty) > 0) || !(num(r.price) > 0)) return 'تعداد و ارزشِ فی واحدِ جنس باید بیشتر از صفر باشد.'; return ''; }
            if (r.type === 'fixed' && !String(r.asset || '').trim()) return 'نامِ دارایی را بنویسید.';
            if (!(num(r.amount) > 0)) return 'ارزشِ سرمایهٔ قبلی باید بیشتر از صفر باشد.';
            if (r.type === 'money' && r.currency !== base() && !(num(r.rate) > 0)) return 'نرخِ تبدیلِ ' + r.currency + ' به ' + base() + ' را وارد کنید.';
            return '';
        }
        if (r.type === 'money') {
            if (!r.cashbox) return 'خزانه را انتخاب کنید.';
            if (!(num(r.amount) > 0)) return 'مقدارِ پول باید بیشتر از صفر باشد.';
            if (r.currency !== base() && !(num(r.rate) > 0)) return 'نرخِ تبدیلِ ' + r.currency + ' به ' + base() + ' را وارد کنید.';
        } else if (r.type === 'goods') {
            if (!prodById(r.product)) return 'جنس را انتخاب کنید.';
            if (!(num(r.qty) > 0) || !(num(r.price) > 0)) return 'تعداد و ارزشِ فی واحدِ جنس باید بیشتر از صفر باشد.';
        } else {
            if (!String(r.asset || '').trim()) return 'نامِ دارایی را بنویسید.';
            if (!(num(r.amount) > 0)) return 'ارزشِ دارایی باید بیشتر از صفر باشد.';
        }
        return '';
    }
    // بررسیِ موجودیِ دارایی برای خروج یا انتقالِ مالکیت (بدونِ تغییر)
    function available(s, r) {
        if (r.type === 'money') { var b = cashboxes().filter(function (x) { return String(x.id) === String(r.cashbox); })[0]; return b ? cbBal(b, r.currency) : 0; }
        if (r.type === 'goods') { var p = prodById(r.product); return p ? num(p.stock) : 0; }
        return num(s.assets[String(r.asset).trim()]);
    }
    function needed(r) { return r.type === 'goods' ? num(r.qty) : r.type === 'money' ? rowValue(r) : rowBase(r); }
    // اعمالِ فیزیکی روی دیتابیسِ APEX — فقط پس از عبورِ همهٔ بررسی‌ها صدا زده می‌شود
    function physical(s, r, sign, date, desc, ref) {
        var dt = date + (nowTime() ? ' ' + nowTime() : '');
        if (r.type === 'money') {
            var id = parseInt(r.cashbox, 10), amt = r2(rowValue(r));
            db.updateCashboxBalance(id, amt, sign > 0 ? 'in' : 'out', r.currency);
            if (typeof _logCashboxTransaction === 'function') _logCashboxTransaction(id, {
                type: sign > 0 ? 'deposit_external' : 'withdraw_external', amount: amt, currency: r.currency, datetime: dt,
                notes: desc, description: desc, partnerRef: ref
            });
        } else if (r.type === 'goods') {
            var p = prodById(r.product), q = num(r.qty), unit = num(r.price), w = whName(p);
            var it = { name: p.name || '', unit: p.unit || '', quantity: q, price: unit, currency: base(), rateUsed: 1, baseCurrency: base(), unitCostBase: unit, costBase: r2(unit * q) };
            var rec = { adj: sign > 0 ? 'in' : 'out', date: dt, note: desc, notes: desc, items: [it], partnerRef: ref };
            if (sign > 0) { it.destProductId = p.id; rec.toId = w.id; rec.toName = w.name; } else { it.srcProductId = p.id; rec.fromId = w.id; rec.fromName = w.name; }
            var res = db.saveTransfer ? db.saveTransfer(rec) : { success: false };
            if (!res || !res.success) throw new Error((res && res.error) || 'ثبتِ جنس ناموفق بود.');
            if (db.adjustProductStockById) db.adjustProductStockById(p.id, sign > 0 ? q : -q);
            try { if (typeof _fifoProfitCache !== 'undefined' && _fifoProfitCache) { _fifoProfitCache.sig = null; _fifoProfitCache.maps = null; _fifoProfitCache.at = 0; } } catch (e) {}
        } else {
            var k = String(r.asset).trim();
            s.assets[k] = r2(num(s.assets[k]) + sign * rowBase(r));
        }
    }
    function checkOut(s, r) {
        var e = validateRow(r); if (e) return e;
        var av = available(s, r);
        if (needed(r) > av + 1e-6) return 'موجودیِ «' + rowName(r) + '» کافی نیست (موجودی: ' + fmt(av) + ').';
        if (r.type === 'goods') {
            var p = prodById(r.product), bu = bookUnit(p);
            if (bu > 0 && Math.abs(num(r.price) - bu) > 0.01) return 'برای خروجِ جنس، ارزشِ فی واحد باید برابرِ بهای دفتری (' + fmt(bu) + ' ' + base() + ') باشد.';
        }
        return '';
    }
    function hist(s, p, op, amount, desc, date, detail) {
        s.history.unshift({ id: uid(), partner: p.name, partnerId: p.id, contract: p.contract, op: op, amount: r2(amount), desc: desc, date: date, registered: stamp(), detail: detail || {} });
    }

    // ---- ردیفِ دارایی (فرمِ ثبت و فرمِ عملیات) ----
    function rowHtml(r, mode, idx, count) {
        var tx = mode === 'tx', p = r.id, h = '';
        h += '<div class="apb-panel" data-row="' + p + '"><div class="apb-panelhead"><span>' + (tx ? 'دارایی / حسابِ مربوطه' : 'ردیفِ سرمایه ' + (idx + 1)) + '</span>' +
            (!tx && count > 1 ? '<button type="button" class="apb-rm" data-rm="' + p + '">حذفِ ردیف</button>' : '') + '</div>';
        if (!tx) h += seg('source', [['new', 'سرمایهٔ جدید'], ['previous', 'سرمایهٔ قبلی'], ['existing', 'سرمایهٔ موجود']], r.source);
        var prev = !tx && r.source === 'previous';
        if (prev) h += '<div class="apb-hint">سرمایهٔ قبلیِ شریک که از پیش در تجارت (به‌شکلِ پول یا جنس) در گردش است. فقط ارزشِ آن به سرمایهٔ شریک و سرمایهٔ قرارداد افزوده می‌شود؛ خزانه، گدام و سرمایهٔ مالک تغییر نمی‌کند.</div>';
        h += seg('type', [['money', 'پول'], ['goods', 'جنس'], ['fixed', 'دارایی']], r.type);
        if (r.type === 'money' && prev) {
            h += field('fa-wallet', '<input type="number" data-k="amount" min="0" step="any" placeholder="ارزشِ سرمایهٔ قبلی" value="' + esc(r.amount) + '"><select data-k="currency" class="apb-cur">' + opts(currencies().map(function (c) { return [c, c]; }), r.currency) + '</select>', 'apex-amt-field');
            if (r.currency !== base()) h += field('fa-right-left', '<input type="number" data-k="rate" min="0" step="any" placeholder="نرخِ یک ' + esc(r.currency) + ' به ' + esc(base()) + '" value="' + esc(r.rate) + '">');
        } else if (r.type === 'goods' && prev) {
            h += field('fa-box', '<select data-k="product"><option value="">اجناسِ در گردش (اختیاری: انتخابِ جنس)</option>' + opts(products().map(function (x) { return [String(x.id), (x.name || '') + ' — ' + whName(x).name]; }), r.product) + '</select>');
            h += '<div class="apb-grid">' + field('fa-cubes', '<input type="number" data-k="qty" min="0" step="any" placeholder="تعداد" value="' + esc(r.qty) + '">') +
                field('fa-tag', '<input type="number" data-k="price" min="0" step="any" placeholder="ارزشِ فی واحد (' + esc(base()) + ')" value="' + esc(r.price) + '">') + '</div>';
        } else if (r.type === 'money') {
            var boxes = cashboxes();
            h += field('fa-university', '<select data-k="cashbox"><option value="">' + (tx ? 'انتخابِ خزانه' : (r.source === 'existing' ? 'محلِ سرمایهٔ موجود (خزانه)' : 'محلِ ورودِ سرمایه (خزانه)')) + '</option>' +
                opts(boxes.map(function (b) { return [String(b.id), b.name]; }), r.cashbox) + '</select>');
            var bx = boxes.filter(function (x) { return String(x.id) === String(r.cashbox); })[0];
            if (bx) h += '<div class="apb-hint">موجودیِ فعلیِ خزانه: <b>' + fmt(cbBal(bx, r.currency)) + ' ' + esc(r.currency) + '</b></div>';
            h += field('fa-wallet', '<input type="number" data-k="amount" min="0" step="any" placeholder="مقدارِ پول" value="' + esc(r.amount) + '"><select data-k="currency" class="apb-cur">' + opts(currencies().map(function (c) { return [c, c]; }), r.currency) + '</select>', 'apex-amt-field');
            if (r.currency !== base()) h += field('fa-right-left', '<input type="number" data-k="rate" min="0" step="any" placeholder="نرخِ یک ' + esc(r.currency) + ' به ' + esc(base()) + '" value="' + esc(r.rate) + '">');
        } else if (r.type === 'goods') {
            var ps = products();
            h += field('fa-box', '<select data-k="product"><option value="">انتخابِ جنس</option>' + opts(ps.map(function (x) { return [String(x.id), (x.name || '') + ' — ' + whName(x).name]; }), r.product) + '</select>');
            var pr = prodById(r.product);
            if (pr) h += '<div class="apb-hint">موجودیِ فعلی: <b>' + fmt(num(pr.stock)) + ' ' + esc(pr.unit || '') + '</b> · بهای دفتریِ فی واحد: <b>' + fmt(bookUnit(pr)) + ' ' + esc(base()) + '</b></div>';
            h += '<div class="apb-grid">' + field('fa-cubes', '<input type="number" data-k="qty" min="0" step="any" placeholder="تعداد" value="' + esc(r.qty) + '">') +
                field('fa-tag', '<input type="number" data-k="price" min="0" step="any" placeholder="ارزشِ فی واحد (' + esc(base()) + ')" value="' + esc(r.price) + '">') + '</div>';
        } else {
            h += field('fa-building', '<input type="text" data-k="asset" placeholder="نامِ دارایی (مثلاً موتر، تجهیزات، زمین)" value="' + esc(r.asset) + '" list="apb-asset-list">');
            h += field('fa-coins', '<input type="number" data-k="amount" min="0" step="any" placeholder="ارزشِ دارایی (' + esc(base()) + ')" value="' + esc(r.amount) + '">');
            h += field('fa-note-sticky', '<input type="text" data-k="note" placeholder="مشخصات، نمبر یا محل" value="' + esc(r.note) + '">');
        }
        if (!tx && r.source === 'existing') {
            var s = pState(), contract = ($('apb-contract') || {}).value || ''; if (contract === '__add__') contract = '';
            h += field('fa-users', '<select data-k="owner">' + opts([['original', 'مالک / سرمایهٔ قبلیِ تجارت']].concat(s.partners.filter(function (x) { return x.contract === contract && x.status === 'active'; }).map(function (x) { return [x.id, x.name]; })), r.owner) + '</select>');
            h += '<div class="apb-hint">موجودیِ خزانه، گدام یا دارایی تغییر نمی‌کند؛ فقط مالکیتِ سرمایه انتقال می‌یابد.</div>';
        }
        h += '<div class="apb-line"><span>مجموعِ ارزش</span><b data-total="1">' + esc(rowText(r)) + (r.type === 'money' && r.currency !== base() ? ' = ' + fmt(rowBase(r)) + ' ' + base() : '') + '</b></div></div>';
        return h;
    }
    function bindRows(box, rows, rerender, preview) {
        box.querySelectorAll('[data-row]').forEach(function (el) {
            var r = rows.filter(function (x) { return x.id === el.getAttribute('data-row'); })[0]; if (!r) return;
            el.querySelectorAll('[data-seg]').forEach(function (sg) {
                sg.addEventListener('click', function (e) {
                    var b = e.target.closest('button[data-v]'); if (!b) return;
                    r[sg.getAttribute('data-seg')] = b.getAttribute('data-v'); rerender();
                });
            });
            el.querySelectorAll('[data-k]').forEach(function (x) {
                var k = x.getAttribute('data-k');
                x.addEventListener(x.tagName === 'SELECT' ? 'change' : 'input', function () {
                    r[k] = x.value;
                    if (k === 'currency') { r.rate = String(rateOf(r.currency) || ''); rerender(); return; }
                    if (k === 'cashbox') { rerender(); return; }
                    if (k === 'product') { var p = prodById(r.product); if (p && preview && preview.out) r.price = String(r2(bookUnit(p))); rerender(); return; }
                    var t = el.querySelector('[data-total]');
                    if (t) t.textContent = rowText(r) + (r.type === 'money' && r.currency !== base() ? ' = ' + fmt(rowBase(r)) + ' ' + base() : '');
                    if (preview && preview.fn) preview.fn();
                });
            });
            var rm = el.querySelector('[data-rm]');
            if (rm) rm.addEventListener('click', function () { var i = rows.indexOf(r); if (i !== -1) rows.splice(i, 1); rerender(); });
        });
    }

    // ---- فهرستِ شرکا ----
    function buildPartners() {
        if ($('apx-partners')) return true;
        var anchor = $('employee-management'); if (!anchor) return false;
        var sec = document.createElement('section');
        sec.id = 'apx-partners'; sec.className = 'section apb-page apb-hdr';
        sec.innerHTML = '<div class="list-header-filter"><h3 class="section-title-in-filter"><button class="btn-back-header" data-back="1" title="برگشت به امور مالی"><i class="fas fa-arrow-right"></i></button> <span class="apb-ttl">شرکا و مضاربت</span></h3>' +
            '<input type="text" id="apb-psearch" placeholder="جستجوی شرکا (نام، قرارداد، نوع...)" autocomplete="off"></div>' +
            '<div class="apb-list"><div class="apb-dbar"><button type="button" class="apb-add" id="apb-distbtn"><i class="fas fa-chart-pie"></i> تقسیمِ مفاد بر اساسِ سهم</button></div>' +
            '<div class="apb-owner" id="apb-owners"></div><div id="apb-plist" style="display:flex;flex-direction:column;gap:10px;"></div></div>' +
            '<button type="button" class="person-fab-add" id="apb-fab"><i class="fas fa-plus"></i> ثبت شریک جدید</button>' +
            '<datalist id="apb-asset-list"></datalist>';
        anchor.parentNode.insertBefore(sec, anchor.nextSibling);
        sec.querySelector('[data-back]').addEventListener('click', backToFinancial);
        $('apb-fab').addEventListener('click', function () { openRegister(); });
        $('apb-distbtn').addEventListener('click', function () { openDist(); });
        $('apb-psearch').addEventListener('input', renderPartners);
        return true;
    }
    function renderPartners() {
        var s = pState(), box = $('apb-plist'); if (!box) return;
        var q = String(($('apb-psearch') || {}).value || '').trim().toLowerCase();
        $('apb-owners').innerHTML = 'سرمایهٔ مالک (پیش از شرکا): ' + contractList(s).map(function (c) {
            return '<button type="button" data-owner="' + c[0] + '">' + esc(c[1]) + ': <b>' + fmt(num(s.owners[c[0]])) + ' ' + esc(base()) + '</b> <i class="fas fa-pen"></i></button>';
        }).join('');
        $('apb-owners').querySelectorAll('[data-owner]').forEach(function (b) {
            b.addEventListener('click', function () {
                var c = b.getAttribute('data-owner'), cur = num(s.owners[c]);
                var v = prompt('سرمایهٔ فعلیِ مالک در «' + nameOf(CONTRACTS, c) + '» به ' + base() + ' (برای محاسبهٔ درصدِ سهم و انتقالِ سرمایهٔ موجود):', String(cur));
                if (v == null) return;
                var n = num(v); if (n < 0) { msg('خطا', 'مقدار معتبر نیست.'); return; }
                var st = pState(); st.owners[c] = r2(n);
                hist(st, { name: 'مالک', id: 'owner', contract: c }, 'owner', n, 'تنظیمِ سرمایهٔ مالک: ' + fmt(cur) + ' ← ' + fmt(n) + ' ' + base(), jToday());
                wr(PKEY, st); renderPartners();
            });
        });
        var list = s.partners.filter(function (p) { return !q || (p.name + ' ' + nameOf(CONTRACTS, p.contract) + ' ' + nameOf(KINDS, p.kind) + ' ' + nameOf(ROLES, p.role)).toLowerCase().indexOf(q) !== -1; });
        var dl = $('apb-asset-list'); if (dl) dl.innerHTML = Object.keys(s.assets).map(function (k) { return '<option value="' + esc(k) + '">'; }).join('');
        if (!list.length) { box.innerHTML = '<div class="apb-empty">' + (s.partners.length ? 'شریکی با این جستجو پیدا نشد.' : 'تا هنوز شریکی ثبت نشده است. از دکمهٔ «ثبت شریک جدید» شروع کنید.') + '</div>'; return; }
        box.innerHTML = list.map(function (p) {
            var cc = currentCapital(s, p.contract), share = (cc > 0 && p.status === 'active') ? (num(p.capital) / cc * 100) : 0;
            var menu = p.status === 'active' ? OPS.map(function (o) { return '<button type="button" data-op="' + o[0] + '" data-pid="' + p.id + '"><i class="fas ' + o[2] + '"></i> ' + o[1] + '</button>'; }).join('') : '';
            menu += '<button type="button" data-op="history" data-pid="' + p.id + '"><i class="fas fa-clock-rotate-left"></i> روزنامچه</button>';
            menu += '<button type="button" data-op="edit" data-pid="' + p.id + '"><i class="fas fa-pen"></i> ویرایش</button>';
            menu += '<button type="button" data-op="delete" data-pid="' + p.id + '" class="apb-del"><i class="fas fa-trash"></i> حذف</button>';
            return '<div class="apb-card" data-pcard="' + p.id + '"><div class="apb-head"><h4>' + esc(p.name) + '<span class="apb-pill ' + (p.status === 'active' ? 'on' : 'off') + '">' + (p.status === 'active' ? 'فعال' : 'ختم‌شده') + '</span></h4>' +
                '<p>' + esc([nameOf(CONTRACTS, p.contract), nameOf(KINDS, p.kind), nameOf(ROLES, p.role)].filter(function (x) { return x; }).join(' · ') || '—') + '</p></div>' +
                '<div class="apb-kv apb-k">سرمایهٔ فعلی<b>' + fmt(p.capital) + ' ' + esc(base()) + '</b></div>' +
                '<div class="apb-kv apb-k">سهم از سرمایه / مفاد<b>' + share.toFixed(2) + '% / ' + fmt(p.share) + '%</b></div>' +
                '<div class="apb-kv apb-k">مفادِ قابلِ پرداخت<b>' + fmt(p.profit) + '</b></div>' +
                '<div class="apb-kv apb-k">ارزشِ خالصِ سهم<b>' + fmt(num(p.capital) + num(p.profit) - num(p.advance)) + '</b></div>' +
                '<div class="product-card-actions"><button class="product-card-kebab" type="button" onclick="togglePersonRowMenu(this, event)" title="عملیات شریک"><i class="fas fa-ellipsis-v"></i></button>' +
                '<div class="person-row-menu">' + menu + '</div></div></div>';
        }).join('');
        box.querySelectorAll('[data-pcard]').forEach(function (c) {
            c.addEventListener('click', function (e) { if (e.target.closest('.product-card-actions')) return; openHistory(c.getAttribute('data-pcard')); });
        });
        box.querySelectorAll('[data-op]').forEach(function (b) {
            b.addEventListener('click', function (e) {
                e.stopPropagation();
                try { document.querySelectorAll('.person-row-menu.open,.person-row-menu.show').forEach(function (m) { m.classList.remove('open', 'show'); }); } catch (_) {}
                var op = b.getAttribute('data-op'), pid = b.getAttribute('data-pid');
                if (op === 'history') openHistory(pid); else if (op === 'edit') openEdit(pid); else if (op === 'delete') delPartner(pid); else openTx(pid, op);
            });
        });
    }
    function openPartners() { if (!buildPartners()) return; go('apx-partners'); renderPartners(); }
    // ═══ (2.1.33) تقسیمِ مفاد بر اساسِ سهم — مفادِ خالصِ دوره از گزارشِ مفادِ همین سیستم (قابلِ ویرایش) ═══
    //  • مفاد: هر شریک به اندازهٔ «سهم از مفاد»ِ قراردادش؛ باقی‌مانده (۱۰۰ − مجموعِ سهم‌ها) سهمِ مالک.
    //  • ضرر: فقط صاحبانِ سرمایه (مالک و شرکای دارای سرمایه) به نسبتِ سرمایه؛ شریکِ خدماتی/عاملِ مضاربت سهمی در ضرر
    //    ندارد (فقط زحمتش از دست می‌رود). ضرر از سرمایهٔ همان شریک کم می‌شود.
    //  • هر دوره فقط یک بار (دوره‌های هم‌پوشان پذیرفته نمی‌شود)؛ آخرین تقسیم تا وقتی مفادش پرداخت نشده قابلِ لغو است.
    var DIST = { contract: '' };
    function sysNet(from, to) {
        if (typeof _rpProfitAggregate !== 'function') return null;
        var sv = [window._rpPsPersons, window._rpPsProducts, window._rpPsServices];
        try {
            try { window._rpPsPersons = []; window._rpPsProducts = []; window._rpPsServices = false; } catch (e) {}
            var a = _rpProfitAggregate(from, to) || {};
            return { gross: num(a.grossBase), exp: num(a.expBase), net: num(a.netBase) };
        } catch (e) { return null; }
        finally { try { window._rpPsPersons = sv[0]; window._rpPsProducts = sv[1]; window._rpPsServices = sv[2]; } catch (e) {} }
    }
    function distPlan(s, contract, net) {
        var ps = s.partners.filter(function (p) { return p.contract === contract && p.status === 'active'; });
        var tot = r2(ps.reduce(function (a, p) { return a + num(p.share); }, 0));
        var out = { rows: [], owner: { amount: 0, pct: r2(Math.max(0, 100 - tot)), note: '' }, tot: tot, err: '' };
        if (tot > 100.00001) { out.err = 'مجموعِ «سهم از مفاد»ِ شرکای این قرارداد ' + fmt(tot) + '٪ است؛ باید ۱۰۰٪ یا کمتر باشد (از «ویرایش» درست کنید).'; return out; }
        if (net > 0) {
            var used = 0;
            ps.forEach(function (p) { var a = r2(net * num(p.share) / 100); used = r2(used + a); out.rows.push({ pid: p.id, name: p.name, pct: num(p.share), amount: a, type: 'profit' }); });
            out.owner.amount = r2(net - used);
        } else if (net < 0) {
            var L = r2(-net), O = num(s.owners[contract]), bearers = ps.filter(function (p) { return num(p.capital) > 0; });
            var capTot = O + bearers.reduce(function (a, p) { return a + num(p.capital); }, 0), takenL = 0;
            ps.forEach(function (p) {
                if (!(num(p.capital) > 0) || !(capTot > 0)) { out.rows.push({ pid: p.id, name: p.name, pct: 0, amount: 0, type: 'loss', note: 'بدونِ سرمایه — سهمی در ضرر ندارد' }); return; }
                var pc = num(p.capital) / capTot * 100, a = Math.min(r2(L * num(p.capital) / capTot), num(p.capital));
                takenL = r2(takenL + a);
                out.rows.push({ pid: p.id, name: p.name, pct: r2(pc), amount: -a, type: 'loss' });
            });
            out.owner.amount = -r2(L - takenL);
            out.owner.pct = capTot > 0 ? r2(O / capTot * 100) : 100;
            if (!(capTot > 0)) out.owner.note = 'هیچ سرمایه‌ای ثبت نشده؛ ضرر به حسابِ مالک';
        }
        return out;
    }
    function lastDist(s, contract) { var l = (s.distributions || []).filter(function (d) { return d.contract === contract; }); return l.length ? l[l.length - 1] : null; }
    function jNext(d) {   // روزِ بعد از یک تاریخِ شمسی
        var m = jNorm(d).match(/^(\d{4})\/(\d{2})\/(\d{2})$/); if (!m) return '';
        var y = +m[1], mo = +m[2], dd = +m[3] + 1, len = mo <= 6 ? 31 : (mo <= 11 ? 30 : 30);
        if (dd > len) { dd = 1; mo++; if (mo > 12) { mo = 1; y++; } }
        return y + '/' + pad(mo) + '/' + pad(dd);
    }
    function buildDist() {
        if ($('apx-partner-dist')) return true;
        var body =
            '<div class="apb-sec">قرارداد و دوره <small>مفادِ خالص از گزارشِ مفادِ همین سیستم</small></div>' +
            field('fa-users', '<select id="apb-dcontract"></select>') +
            '<div class="apb-grid">' + dateField('apb-dfrom', 'از تاریخ') + dateField('apb-dto', 'تا تاریخ') + '</div>' +
            '<div class="apb-sum" id="apb-dsys"></div>' +
            '<div class="apb-sec">مفادِ خالصِ قابلِ تقسیم <small>' + esc(base()) + ' — منفی یعنی ضرر</small></div>' +
            field('fa-coins', '<input type="number" id="apb-dnet" step="any" placeholder="مفادِ خالص (' + esc(base()) + ')">') +
            '<div class="apb-hint">مقدار از گزارشِ «مفاد خالص» برای همین دوره گرفته شده است؛ اگر لازم است (مثلاً مفادِ یک پروژهٔ مشخص) آن را عوض کنید.</div>' +
            '<div class="apb-sec">سهمِ هر شریک</div><div class="apb-sum" id="apb-dtable"></div>' +
            '<div class="apb-err" id="apb-derr" role="alert"></div>' +
            '<div class="bill-footer"><span class="bill-footer-actions"><button type="button" class="bill-btn-cancel" id="apb-dcancel">لغو</button>' +
            '<button type="submit" class="bill-btn-save"><i class="fas fa-chart-pie"></i> ثبتِ تقسیم</button></span></div>' +
            '<div class="apb-sec">تقسیم‌های قبلیِ این قرارداد</div><div id="apb-dlog"></div>';
        var sec = mountSection('apx-partner-dist', 'تقسیمِ مفادِ شرکا', function () { openPartners(); }, body, 'apx-partner-dist-form');
        if (!sec) return false;
        sec.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); saveDist(); });
        $('apb-dcancel').addEventListener('click', function () { openPartners(); });
        $('apb-dcontract').addEventListener('change', function () { DIST.contract = this.value; distDefaults(); });
        ['apb-dfrom', 'apb-dto'].forEach(function (id) { ['change', 'input', 'blur'].forEach(function (ev) { $(id).addEventListener(ev, function () { distSys(true); }); }); });
        $('apb-dnet').addEventListener('input', distRender);
        return true;
    }
    function distDefaults() {
        var s = pState(), c = DIST.contract, ld = lastDist(s, c);
        var first = s.partners.filter(function (p) { return p.contract === c; }).map(function (p) { return jNorm(p.from); }).filter(function (x) { return x; }).sort()[0] || '';
        $('apb-dfrom').value = ld ? jNext(ld.to) : (first || jToday());
        $('apb-dto').value = jToday();
        distSys(true);
        distLog();
    }
    function distSys(setNet) {
        var f = jNorm($('apb-dfrom').value), t = jNorm($('apb-dto').value), box = $('apb-dsys');
        if (!jValid(f) || !jValid(t) || t < f) { box.innerHTML = line('دوره', 'تاریخِ معتبر انتخاب کنید'); if (setNet) $('apb-dnet').value = ''; distRender(); return; }
        var r = sysNet(f, t);
        if (!r) { box.innerHTML = line('گزارشِ مفاد', 'در دسترس نیست — مبلغ را دستی وارد کنید'); distRender(); return; }
        box.innerHTML = line('مفادِ فروش', fmt(r.gross) + ' ' + base()) + line('مصارف (شاملِ معاشِ پرداخت‌شده)', fmt(r.exp) + ' ' + base()) +
            line('مفادِ خالصِ دوره', fmt(r.net) + ' ' + base(), r.net >= 0 ? 'apb-pos' : 'apb-neg');
        if (setNet) $('apb-dnet').value = String(r2(r.net));
        distRender();
    }
    function distRender() {
        var s = pState(), c = DIST.contract, net = num($('apb-dnet').value), pl = distPlan(s, c, net), h = '';
        err('apb-derr', pl.err);
        if (!pl.rows.length && !net) { $('apb-dtable').innerHTML = line('—', 'شریکِ فعالی در این قرارداد نیست یا مفاد صفر است'); return; }
        if (net >= 0) {
            pl.rows.forEach(function (r) { h += line(r.name + ' · ' + fmt(r.pct) + '٪', '+' + fmt(r.amount) + ' ' + base(), 'apb-pos'); });
            h += line('مالک · ' + fmt(pl.owner.pct) + '٪', '+' + fmt(pl.owner.amount) + ' ' + base(), 'apb-pos');
        } else {
            pl.rows.forEach(function (r) { h += line(r.name + (r.note ? ' — ' + r.note : ' · ' + fmt(r.pct) + '٪ سرمایه'), r.amount ? '−' + fmt(-r.amount) + ' ' + base() : '0', r.amount ? 'apb-neg' : ''); });
            h += line('مالک' + (pl.owner.note ? ' — ' + pl.owner.note : ' · ' + fmt(pl.owner.pct) + '٪ سرمایه'), '−' + fmt(-pl.owner.amount) + ' ' + base(), 'apb-neg');
        }
        h += line('مجموع', fmt(net) + ' ' + base(), net >= 0 ? 'apb-pos' : 'apb-neg');
        $('apb-dtable').innerHTML = h;
    }
    function distLog() {
        var s = pState(), c = DIST.contract, l = (s.distributions || []).filter(function (d) { return d.contract === c; }), box = $('apb-dlog');
        if (!l.length) { box.innerHTML = '<div class="apb-empty">هنوز تقسیمی ثبت نشده است.</div>'; return; }
        box.innerHTML = l.slice().reverse().map(function (d, i) {
            return '<div class="apb-sum" style="margin-bottom:8px;">' + line(d.from + ' تا ' + d.to, fmt(d.net) + ' ' + base(), d.net >= 0 ? 'apb-pos' : 'apb-neg') +
                d.rows.map(function (r) { return line(r.name, (r.amount >= 0 ? '+' : '−') + fmt(Math.abs(r.amount))); }).join('') + line('مالک', (d.owner.amount >= 0 ? '+' : '−') + fmt(Math.abs(d.owner.amount))) +
                (i === 0 ? '<button type="button" class="apb-add" data-undo="' + d.id + '" style="width:100%;margin-top:6px;"><i class="fas fa-rotate-left"></i> لغوِ این تقسیم</button>' : '') + '</div>';
        }).join('');
        box.querySelectorAll('[data-undo]').forEach(function (b) { b.addEventListener('click', function () { undoDist(b.getAttribute('data-undo')); }); });
    }
    function saveDist() {
        err('apb-derr', '');
        try {
            var s = pState(), c = DIST.contract, from = jNorm($('apb-dfrom').value), to = jNorm($('apb-dto').value), net = r2(num($('apb-dnet').value));
            if (!jValid(from) || !jValid(to) || to < from) throw new Error('دورهٔ تقسیم را درست انتخاب کنید (از تاریخ ≤ تا تاریخ).');
            if (!net) throw new Error('مفادِ خالصِ دوره صفر است؛ چیزی برای تقسیم نیست.');
            var ov = (s.distributions || []).filter(function (d) { return d.contract === c && d.from <= to && from <= d.to; })[0];
            if (ov) throw new Error('برای دورهٔ ' + ov.from + ' تا ' + ov.to + ' قبلاً مفاد تقسیم شده است؛ دوره‌ها نباید هم‌پوشانی داشته باشند.');
            var pl = distPlan(s, c, net); if (pl.err) throw new Error(pl.err);
            var id = 'd' + uid(), desc = (net >= 0 ? 'تقسیمِ مفاد' : 'تقسیمِ ضرر') + ' — ' + nameOf(contractList(s), c) + ' · دورهٔ ' + from + ' تا ' + to;
            pl.rows.forEach(function (r) {
                var p = s.partners.filter(function (x) { return x.id === r.pid; })[0]; if (!p || !r.amount) return;
                if (r.amount > 0) { p.profit = r2(num(p.profit) + r.amount); hist(s, p, 'allocate', r.amount, desc + ' · سهم ' + fmt(r.pct) + '٪', to, { dist: id, pct: r.pct, net: net }); }
                else { p.capital = r2(num(p.capital) + r.amount); hist(s, p, 'loss', -r.amount, desc + ' · ' + fmt(r.pct) + '٪ سرمایه', to, { dist: id, pct: r.pct, net: net }); }
            });
            s.ownerProfit = s.ownerProfit || {};
            var oa = pl.owner.amount, ownerCapCut = 0;
            if (oa < 0 && num(s.owners[c]) > 0) { ownerCapCut = Math.min(num(s.owners[c]), -oa); s.owners[c] = r2(num(s.owners[c]) - ownerCapCut); }
            if (oa > 0) s.ownerProfit[c] = r2(num(s.ownerProfit[c]) + oa);
            if (oa) hist(s, { name: 'مالک', id: 'owner', contract: c }, oa > 0 ? 'allocate' : 'loss', Math.abs(oa), desc + ' · سهمِ مالک', to, { dist: id });
            s.distributions = s.distributions || [];
            s.distributions.push({ id: id, contract: c, from: from, to: to, net: net, date: jToday(), stamp: stamp(),
                rows: pl.rows.map(function (r) { return { pid: r.pid, name: r.name, pct: r.pct, amount: r.amount }; }), owner: { amount: oa, pct: pl.owner.pct, capCut: r2(ownerCapCut) } });
            wr(PKEY, s);
            try { if (typeof addChangelog === 'function') addChangelog('ثبت', 'تقسیم مفاد شرکا', { contract: c, net: net }, desc); } catch (e) {}
            toast(net >= 0 ? 'مفاد بر اساسِ سهم تقسیم شد.' : 'ضرر بر اساسِ سرمایه تقسیم شد.');
            openPartners();
        } catch (e) { err('apb-derr', e.message || String(e)); }
    }
    function undoDist(id) {
        var s = pState(), d = (s.distributions || []).filter(function (x) { return x.id === id; })[0]; if (!d) return;
        var last = lastDist(s, d.contract); if (!last || last.id !== id) { msg('خطا', 'فقط آخرین تقسیمِ همین قرارداد قابلِ لغو است.'); return; }
        var bad = d.rows.filter(function (r) { var p = s.partners.filter(function (x) { return x.id === r.pid; })[0]; return r.amount > 0 && (!p || num(p.profit) < r.amount - 0.005); })[0];
        if (bad) { msg('خطا', 'بخشی از مفادِ «' + bad.name + '» پرداخت یا به سرمایه تبدیل شده است؛ لغوِ این تقسیم ممکن نیست.'); return; }
        if (!confirm('تقسیمِ دورهٔ ' + d.from + ' تا ' + d.to + ' لغو شود؟')) return;
        d.rows.forEach(function (r) {
            var p = s.partners.filter(function (x) { return x.id === r.pid; })[0]; if (!p || !r.amount) return;
            if (r.amount > 0) p.profit = r2(num(p.profit) - r.amount); else p.capital = r2(num(p.capital) - r.amount);
            hist(s, p, 'edit', Math.abs(r.amount), 'لغوِ تقسیمِ دورهٔ ' + d.from + ' تا ' + d.to, jToday(), { undo: id });
        });
        s.ownerProfit = s.ownerProfit || {};
        if (d.owner.amount > 0) s.ownerProfit[d.contract] = r2(num(s.ownerProfit[d.contract]) - d.owner.amount);
        if (d.owner.capCut) s.owners[d.contract] = r2(num(s.owners[d.contract]) + d.owner.capCut);
        s.distributions = s.distributions.filter(function (x) { return x.id !== id; });
        wr(PKEY, s); toast('تقسیم لغو شد.'); distRender(); distLog();
    }
    function openDist(contract) {
        if (!buildPartners() || !buildDist()) return;
        var s = pState(), list = contractList(s);
        var withP = list.filter(function (c) { return s.partners.some(function (p) { return p.contract === c[0] && p.status === 'active'; }); });
        DIST.contract = contract || (withP[0] || list[0] || [''])[0];
        $('apb-dcontract').innerHTML = opts(list, DIST.contract);
        go('apx-partner-dist');
        distDefaults();
    }

    // ---- پنجرهٔ شریک: «ثبت شریک جدید» و «تراکنش شریک» (در دسکتاپ پنجرهٔ جداگانه مثلِ ثبتِ کارمند) ----
    var REG = { rows: [] }, WIN = { pane: 'reg' };
    // گزینه‌های قابلِ افزودن (اختیاری): نوع، نقش، قرارداد، دورهٔ تقسیم — گزینهٔ تازهٔ کاربر در دفترِ شرکا ذخیره می‌شود
    var CUSTOM = { kind: ['apb-kind', KINDS, 'نوعِ شراکت (اختیاری)'], role: ['apb-role', ROLES, 'نقشِ شریک (اختیاری)'],
        contract: ['apb-contract', CONTRACTS, 'قرارداد / محدودهٔ شراکت (اختیاری)'], period: ['apb-period', PERIODS, 'دورهٔ تقسیمِ مفاد (اختیاری)'] };
    function customOf(s, key) { return ((s.custom && s.custom[key]) || []).filter(function (x) { return x && String(x).trim(); }); }
    function contractList(s) { return CONTRACTS.concat(customOf(s, 'contract').map(function (x) { return [x, x]; })); }
    function fillCustom(key, value) {
        var c = CUSTOM[key], el = $(c[0]); if (!el) return;
        var s = pState(), list = c[1].concat(customOf(s, key).map(function (x) { return [x, x]; }));
        el.innerHTML = '<option value="">' + esc(c[2]) + '</option>' + opts(list, value == null ? '' : value) + '<option value="__add__">＋ افزودن…</option>';
        el.value = value == null ? '' : value;
        el.setAttribute('data-prev', el.value);
    }
    function bindCustom(key, after) {
        var el = $(CUSTOM[key][0]);
        el.addEventListener('change', function () {
            if (el.value !== '__add__') { el.setAttribute('data-prev', el.value); if (after) after(); return; }
            var t = prompt('گزینهٔ تازه را بنویسید:', '');
            t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
            if (!t) { el.value = el.getAttribute('data-prev') || ''; return; }
            var st = pState(); st.custom = st.custom || {};
            var arr = st.custom[key] = Array.isArray(st.custom[key]) ? st.custom[key] : [];
            var exists = CUSTOM[key][1].filter(function (o) { return o[1] === t || o[0] === t; })[0];
            if (exists) { fillCustom(key, exists[0]); if (after) after(); return; }
            if (arr.indexOf(t) === -1) { arr.push(t); wr(PKEY, st); }
            fillCustom(key, t); if (after) after();
        });
    }
    function winPane(p) {
        WIN.pane = p;
        $('apb-ptabs').querySelectorAll('button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-p') === p); });
        $('apb-pane-reg').style.display = p === 'reg' ? 'flex' : 'none';
        $('apb-pane-tx').style.display = p === 'tx' ? 'flex' : 'none';
        winTitle();
    }
    function winTitle() {
        var t = document.querySelector('#apx-partner-form .bill-header-title'); if (!t) return;
        if (WIN.pane === 'reg') { t.textContent = REG.edit ? 'ویرایش شریک' : 'ثبت شریک جدید'; return; }
        var p = txPartner();
        t.textContent = nameOf(OPS.map(function (o) { return [o[0], o[1]]; }), TX.op) + (p ? ' — ' + p.name : '');
    }
    function buildRegister() {
        if ($('apx-partner-form')) return true;
        var body =
            '<div class="apb-tabs" id="apb-ptabs"><button type="button" data-p="reg" class="active">ثبت شریک جدید</button><button type="button" data-p="tx">تراکنش شریک</button></div>' +
            '<div id="apb-pane-reg" style="display:flex;flex-direction:column;gap:12px;">' +
            '<div class="apb-sec">مشخصاتِ شریک <small>قراردادِ شراکت</small></div>' +
            field('fa-user', '<input type="text" id="apb-name" placeholder="نامِ شریک" autocomplete="off">') +
            '<div class="apb-grid">' + field('fa-list', '<select id="apb-kind"></select>') + field('fa-user-tie', '<select id="apb-role"></select>') + '</div>' +
            field('fa-users', '<select id="apb-contract"></select>') +
            '<div id="apb-capblock"><div class="apb-sec">سرمایهٔ ابتدایی <small>پول، جنس و دارایی</small></div><div id="apb-rows" style="display:flex;flex-direction:column;gap:10px;"></div>' +
            '<button type="button" class="apb-add" id="apb-addrow" style="width:100%;margin-top:10px;">＋ افزودنِ سرمایه</button><div class="apb-sum" id="apb-regsum" style="margin-top:10px;"></div></div>' +
            '<div class="apb-sec">سهم و شرایطِ شراکت</div>' +
            '<div class="apb-grid">' + field('fa-percent', '<input type="number" id="apb-share" min="0" max="100" step="any" placeholder="سهم از مفاد (%)">') +
            field('fa-scale-balanced', '<span class="apb-ro" id="apb-lossrule">سهم از ضرر: به نسبتِ سرمایه</span>') +
            dateField('apb-from', 'از تاریخ') + dateField('apb-to', 'تا تاریخ') + '</div>' +
            '<label class="apb-check"><input type="checkbox" id="apb-open" checked> بدونِ تاریخِ ختم</label>' +
            field('fa-calendar-check', '<select id="apb-period"></select>') +
            '<div class="bill-field bill-field-textarea"><textarea id="apb-note" rows="2" placeholder="اطلاعاتِ بیشتر"></textarea></div>' +
            '<div class="apb-hint" id="apb-regstamp"></div><div class="apb-err" id="apb-regerr" role="alert"></div>' +
            '<div class="bill-footer"><span class="bill-footer-actions"><button type="button" class="bill-btn-cancel" data-wcancel="1">لغو</button>' +
            '<button type="submit" class="bill-btn-save"><i class="fas fa-folder"></i> ثبت</button></span></div></div>' +
            '<div id="apb-pane-tx" style="display:none;flex-direction:column;gap:12px;">' +
            '<div class="apb-sec">مشخصاتِ تراکنش <small>امورِ مالیِ شرکا</small></div>' +
            field('fa-user', '<select id="apb-txpsel"></select>') +
            field('fa-list', '<select id="apb-txop">' + opts(OPS.map(function (o) { return [o[0], o[1]]; }), 'increase') + '</select>') +
            '<div id="apb-txasset" style="display:flex;flex-direction:column;gap:10px;"></div>' +
            dateField('apb-txdate', 'تاریخِ تراکنش') +
            field('fa-receipt', '<input type="text" id="apb-txreceipt" placeholder="رسید نمبر (اختیاری)">') +
            '<div class="bill-field bill-field-textarea"><textarea id="apb-txnote" rows="2" placeholder="اطلاعاتِ بیشتر"></textarea></div>' +
            '<div class="apb-sec">تأثیر روی حساب‌ها</div><div class="apb-sum" id="apb-txsum"></div>' +
            '<div class="apb-err" id="apb-txerr" role="alert"></div>' +
            '<div class="bill-footer"><span class="bill-footer-actions"><button type="button" class="bill-btn-cancel" data-wcancel="1">لغو</button>' +
            '<button type="submit" class="bill-btn-save"><i class="fas fa-folder"></i> ثبت</button></span></div></div>';
        var sec = mountSection('apx-partner-form', 'ثبت شریک جدید', function () { openPartners(); }, body);
        if (!sec) return false;
        sec.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); if (WIN.pane === 'tx') saveTx(); else saveRegister(); });
        sec.querySelectorAll('[data-wcancel]').forEach(function (b) { b.addEventListener('click', function () { openPartners(); }); });
        $('apb-ptabs').querySelectorAll('button').forEach(function (b) {
            b.addEventListener('click', function () {
                var p = b.getAttribute('data-p');
                if (p === 'tx') { fillTxPartners(TX.pid); renderTxAsset(); }
                winPane(p);
            });
        });
        $('apb-addrow').addEventListener('click', function () { REG.rows.push(newRow()); renderRegRows(); });
        bindCustom('kind', function () {
            var k = $('apb-kind').value;
            $('apb-capblock').style.display = k === 'service' ? 'none' : '';
            $('apb-lossrule').textContent = 'سهم از ضرر: ' + (k === 'mudaraba' ? 'بر عهدهٔ سرمایه‌گذار' : k === 'service' ? 'بدونِ ضررِ مالیِ عادی' : 'به نسبتِ سرمایه');
            if (k === 'service') fillCustom('role', 'service');
            if (k === 'mudaraba') fillCustom('role', 'investor');
            regPreview();
        });
        bindCustom('role', regPreview);
        bindCustom('contract', function () { REG.rows.forEach(function (r) { r.owner = 'original'; }); renderRegRows(); });
        bindCustom('period', null);
        $('apb-open').addEventListener('change', function () { $('apb-to').disabled = $('apb-open').checked; if ($('apb-to').disabled) $('apb-to').value = ''; });
        $('apb-txop').addEventListener('change', function () { TX.op = $('apb-txop').value; TX.r = newRow(); renderTxAsset(); winTitle(); });
        $('apb-txpsel').addEventListener('change', function () { TX.pid = $('apb-txpsel').value; TX.target = ''; renderTxAsset(); winTitle(); });
        return true;
    }
    function fillTxPartners(pid) {
        var s = pState(), act = s.partners.filter(function (p) { return p.status === 'active'; });
        $('apb-txpsel').innerHTML = '<option value="">انتخابِ شریک</option>' + opts(act.map(function (p) { return [p.id, p.name + (p.contract ? ' · ' + nameOf(CONTRACTS, p.contract) : '')]; }), pid || '');
        TX.pid = act.some(function (p) { return p.id === pid; }) ? pid : '';
        $('apb-txpsel').value = TX.pid;
    }
    function renderRegRows() {
        var box = $('apb-rows');
        box.innerHTML = REG.rows.map(function (r, i) { return rowHtml(r, 'reg', i, REG.rows.length); }).join('');
        bindRows(box, REG.rows, renderRegRows, { fn: regPreview });
        regPreview();
    }
    function regList() { var k = $('apb-kind').value, role = $('apb-role').value; return (k === 'service' || (k === 'mudaraba' && role === 'manager')) ? [] : REG.rows; }
    function regPreview() {
        var s = pState(), list = regList(), total = 0, nw = 0;
        var pv = 0;
        list.forEach(function (r) { var v = rowBase(r); total += v; if (r.source === 'new') nw += v; else if (r.source === 'previous') pv += v; });
        var bs = currentCapital(s, $('apb-contract').value), den = bs + nw + pv;
        $('apb-regsum').innerHTML = line('سرمایهٔ قبلیِ قرارداد', fmt(bs) + ' ' + base()) + line('سرمایهٔ جدیدِ ورودی', '+' + fmt(nw) + ' ' + base(), 'apb-pos') +
            (pv ? line('سرمایهٔ قبلیِ شریک (در گردش)', '+' + fmt(pv) + ' ' + base(), 'apb-pos') : '') +
            line('سرمایهٔ شریک', fmt(total) + ' ' + base()) + line('سهمِ محاسبه‌شده از سرمایه', den > 0 ? (total / den * 100).toFixed(2) + '%' : '0%') +
            '<div class="apb-hint">ارزِ مبنا ' + esc(base()) + ' است؛ سهم از مفاد جداگانه تعیین می‌شود.</div>';
    }
    function openRegister() {
        if (!buildPartners() || !buildRegister()) return;
        REG.rows = [newRow()]; REG.edit = null;
        try { $('apb-contract').disabled = false; $('apb-ptabs').querySelector('[data-p="reg"]').textContent = 'ثبت شریک جدید'; $('apb-ptabs').querySelector('[data-p="tx"]').style.display = ''; } catch (e) {}
        ['apb-name', 'apb-share', 'apb-note', 'apb-to'].forEach(function (id) { $(id).value = ''; });
        fillCustom('kind', ''); fillCustom('role', ''); fillCustom('contract', ''); fillCustom('period', '');
        $('apb-open').checked = true; $('apb-to').disabled = true; $('apb-from').value = jToday();
        $('apb-capblock').style.display = ''; $('apb-lossrule').textContent = 'سهم از ضرر: به نسبتِ سرمایه';
        $('apb-regstamp').textContent = 'زمانِ ثبت: ' + stamp() + ' (خودکار)';
        err('apb-regerr', '');
        TX = { pid: '', op: 'increase', r: newRow(), internal: '', target: '' };
        $('apb-txop').value = 'increase'; $('apb-txdate').value = jToday(); $('apb-txreceipt').value = ''; $('apb-txnote').value = ''; err('apb-txerr', '');
        winPane('reg');
        go('apx-partner-form'); renderRegRows();
        // برخی مسیرهای عمومی فیلدهای تاریخِ خالی را با «اکنون» پر می‌کنند؛ «تا تاریخ» تا وقتی انتخاب نشده خالی بماند
        var _clrTo = function () { try { if ($('apb-open').checked) $('apb-to').value = ''; if (!jValid($('apb-from').value)) $('apb-from').value = jToday(); else $('apb-from').value = jNorm($('apb-from').value); } catch (e) {} };
        setTimeout(_clrTo, 0); setTimeout(_clrTo, 400);
        setTimeout(function () { try { $('apb-name').focus(); } catch (e) {} }, 50);
    }
    function saveRegister() {
        err('apb-regerr', '');
        if (REG.edit) return saveEdit();
        try {
            var clean = function (v) { return v === '__add__' ? '' : (v || ''); };
            var s = pState(), name = $('apb-name').value.trim(), contract = clean($('apb-contract').value), kind = clean($('apb-kind').value), role = clean($('apb-role').value);
            var share = num($('apb-share').value), from = jNorm($('apb-from').value), to = jNorm($('apb-to').value);
            if (!name) throw new Error('نامِ شریک را وارد کنید.');
            if (!jValid(from)) throw new Error('تاریخِ آغاز را به شکلِ ۱۴۰۵/۰۸/۲۵ وارد کنید.');
            if (!$('apb-open').checked && (!jValid(to) || to < from)) throw new Error('تاریخِ ختمِ معتبر انتخاب کنید.');
            if (share < 0 || share > 100) throw new Error('سهم از مفاد باید بین ۰ تا ۱۰۰ باشد.');
            if (s.partners.some(function (p) { return p.contract === contract && p.status === 'active' && p.name.toLowerCase() === name.toLowerCase(); })) throw new Error('این شریک در همین قرارداد قبلاً ثبت شده است.');
            if (s.partners.filter(function (p) { return p.contract === contract && p.status === 'active'; }).reduce(function (a, p) { return a + num(p.share); }, 0) + share > 100.00001) throw new Error('مجموعِ درصدِ مفادِ شرکای این قرارداد نباید از ۱۰۰ بیشتر شود.');
            if (kind === 'mudaraba' && role === 'manager' && REG.rows.some(function (r) { return rowValue(r) > 0; })) throw new Error('عاملِ بدونِ سرمایه در مضاربت نباید سرمایهٔ مالی ثبت کند؛ نقش را بررسی کنید.');
            var list = regList();
            if ((kind === 'capital' || kind === 'mixed') && !list.some(function (r) { return rowValue(r) > 0; })) throw new Error('برای شراکتِ سرمایه‌ای، حداقل یک ردیفِ سرمایه وارد کنید.');
            var p = { id: uid(), name: name, contract: contract, kind: kind, role: role, share: share, from: from, to: $('apb-open').checked ? '' : to, period: clean($('apb-period').value), note: $('apb-note').value.trim(), created: stamp(), capital: 0, profit: 0, advance: 0, status: 'active' };
            // ۱) همهٔ بررسی‌ها پیش از هر نوشتن
            var alloc = clone(s.ownerAlloc), owners = clone(s.owners), partnersCap = {};
            list.forEach(function (r) {
                var e = validateRow(r); if (e) throw new Error(e);
                if (r.source === 'existing') {
                    var key = contract + '|' + r.type + '|' + (r.type === 'money' ? r.cashbox + '|' + r.currency : r.type === 'goods' ? r.product : String(r.asset).trim());
                    var need = needed(r), av = available(s, r);
                    if (num(alloc[key]) + need > av + 1e-6) throw new Error('مقدارِ قابلِ تخصیص از «' + rowName(r) + '» کافی نیست (موجودی: ' + fmt(av) + ').');
                    alloc[key] = num(alloc[key]) + need;
                    var v = rowBase(r);
                    if (r.owner === 'original') { if (num(owners[contract]) < v - 1e-6) throw new Error('سرمایهٔ مالک برای انتقال کافی نیست؛ ابتدا «سرمایهٔ مالک» را در صفحهٔ شرکا ثبت کنید.'); owners[contract] = num(owners[contract]) - v; }
                    else { var op = s.partners.filter(function (x) { return x.id === r.owner && x.contract === contract; })[0]; partnersCap[r.owner] = (partnersCap[r.owner] == null ? num(op && op.capital) : partnersCap[r.owner]) - v; if (!op || partnersCap[r.owner] < -1e-6) throw new Error('سرمایهٔ شریکِ انتقال‌دهنده کافی نیست.'); }
                }
            });
            // ۲) اعمال
            s.ownerAlloc = alloc; s.owners = owners;
            Object.keys(partnersCap).forEach(function (id) { var op = s.partners.filter(function (x) { return x.id === id; })[0]; if (op) { var dv = num(op.capital) - partnersCap[id]; op.capital = r2(partnersCap[id]); hist(s, op, 'transferOut', dv, 'انتقالِ مالکیتِ سرمایه به ' + name, from); } });
            list.forEach(function (r) {
                var v = rowBase(r), d = (r.source === 'new' ? 'ورودِ سرمایهٔ شریک ' : r.source === 'previous' ? 'ثبتِ سرمایهٔ قبلیِ شریک (در گردش) ' : 'انتقالِ مالکیت به شریک ') + name + ': ' + rowName(r) + ' · ' + rowText(r);
                if (r.source === 'new') physical(s, r, 1, from, d, p.id);
                p.capital = r2(p.capital + v);
                hist(s, p, 'initial', v, d, from, clone(r));
            });
            s.partners.push(p);
            hist(s, p, 'register', 0, 'ثبتِ قرارداد و سهمِ مفاد ' + share + '٪', from);
            wr(PKEY, s);
            try { if (typeof addChangelog === 'function') addChangelog('ثبت', 'ثبت شریک', { name: name, capital: p.capital }, 'ثبتِ شریک ' + name); } catch (e) {}
            toast('شریک و سرمایهٔ او ثبت شد.');
            openPartners();
        } catch (e) { err('apb-regerr', e.message || String(e)); }
    }

    // ---- (APEX 2.1.8) ویرایش و حذفِ شریک ----
    // ویرایش: مشخصات و شرایط (نام، نوع، نقش، سهمِ مفاد، تاریخ‌ها، دوره، یادداشت). سرمایه فقط با عملیاتِ شریک
    // تغییر می‌کند و قرارداد قفل است (تخصیص‌های سرمایهٔ موجود به آن وابسته‌اند).
    function openEdit(pid) {
        var s0 = pState(), p = s0.partners.filter(function (x) { return x.id === pid; })[0];
        if (!p) { msg('خطا', 'این شریک پیدا نشد.'); return; }
        openRegister();
        REG.edit = pid; REG.rows = [];
        $('apb-name').value = p.name || '';
        fillCustom('kind', p.kind || ''); fillCustom('role', p.role || ''); fillCustom('contract', p.contract || ''); fillCustom('period', p.period || '');
        $('apb-contract').disabled = true;
        $('apb-share').value = (p.share == null ? '' : p.share);
        $('apb-from').value = p.from || '';
        $('apb-open').checked = !p.to; $('apb-to').disabled = !p.to; $('apb-to').value = p.to || '';
        $('apb-note').value = p.note || '';
        $('apb-capblock').style.display = 'none';
        $('apb-regstamp').textContent = 'ثبت: ' + (p.created || '—') + (p.edited ? ' · آخرین ویرایش: ' + p.edited : '');
        try { $('apb-ptabs').querySelector('[data-p="reg"]').textContent = 'ویرایش شریک'; $('apb-ptabs').querySelector('[data-p="tx"]').style.display = 'none'; } catch (e) {}
        winTitle();
        var keep = function () { try { $('apb-from').value = p.from || $('apb-from').value; $('apb-to').value = p.to || ''; } catch (e) {} };
        setTimeout(keep, 0); setTimeout(keep, 450);
    }
    function saveEdit() {
        try {
            var clean = function (v) { return v === '__add__' ? '' : (v || ''); };
            var s = pState(), p = s.partners.filter(function (x) { return x.id === REG.edit; })[0];
            if (!p) throw new Error('این شریک پیدا نشد.');
            var name = $('apb-name').value.trim(), kind = clean($('apb-kind').value), role = clean($('apb-role').value);
            var share = num($('apb-share').value), from = jNorm($('apb-from').value), to = $('apb-open').checked ? '' : jNorm($('apb-to').value);
            if (!name) throw new Error('نامِ شریک را وارد کنید.');
            if (!jValid(from)) throw new Error('تاریخِ آغاز را به شکلِ ۱۴۰۵/۰۸/۲۵ وارد کنید.');
            if (to && (!jValid(to) || to < from)) throw new Error('تاریخِ ختمِ معتبر انتخاب کنید.');
            if (!$('apb-open').checked && !to) throw new Error('تاریخِ ختمِ معتبر انتخاب کنید.');
            if (share < 0 || share > 100) throw new Error('سهم از مفاد باید بین ۰ تا ۱۰۰ باشد.');
            var others = s.partners.filter(function (x) { return x.id !== p.id && x.contract === p.contract && x.status === 'active'; });
            if (p.status === 'active' && others.some(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })) throw new Error('شریکی با همین نام در همین قرارداد ثبت است.');
            if (p.status === 'active' && others.reduce(function (a, x) { return a + num(x.share); }, 0) + share > 100.00001) throw new Error('مجموعِ درصدِ مفادِ شرکای این قرارداد نباید از ۱۰۰ بیشتر شود.');
            var ch = [], set = function (k, v, label, show) { if (String(p[k] == null ? '' : p[k]) !== String(v)) { ch.push(label + ': ' + (show ? show(p[k]) : (p[k] || '—')) + ' ← ' + (show ? show(v) : (v || '—'))); p[k] = v; } };
            var oldName = p.name;
            set('name', name, 'نام'); set('kind', kind, 'نوع', function (v) { return v ? nameOf(KINDS, v) : '—'; }); set('role', role, 'نقش', function (v) { return v ? nameOf(ROLES, v) : '—'; });
            set('share', share, 'سهم از مفاد', function (v) { return fmt(num(v)) + '٪'; }); set('from', from, 'از تاریخ'); set('to', to, 'تا تاریخ');
            set('period', clean($('apb-period').value), 'دورهٔ تقسیم', function (v) { return v ? nameOf(PERIODS, v) : '—'; }); set('note', $('apb-note').value.trim(), 'یادداشت');
            if (!ch.length) { toast('تغییری داده نشد.'); openPartners(); return; }
            if (oldName !== name) s.history.forEach(function (h) { if (h.partnerId === p.id) h.partner = name; });
            p.edited = stamp();
            hist(s, p, 'edit', 0, 'ویرایش — ' + ch.join(' · '), jToday());
            wr(PKEY, s);
            try { if (typeof addChangelog === 'function') addChangelog('ویرایش', 'ویرایش شریک', { id: p.id, name: name, changes: ch }, 'ویرایشِ شریک ' + name + ': ' + ch.join('، ')); } catch (e) {}
            REG.edit = null;
            toast('مشخصاتِ شریک ویرایش شد.');
            openPartners();
        } catch (e) { err('apb-regerr', e.message || String(e)); }
    }
    // حذف: شریک و روزنامچه‌اش حذف و همهٔ اثرهای فیزیکیِ ثبت‌شده به نامِ او برگشت داده می‌شود (پول به/از خزانه،
    // جنس به/از گدام، دارایی، سرمایهٔ مالکِ منتقل‌شده). اگر با شریکِ دیگری انتقالِ سهم داشته باشد، حذف انجام نمی‌شود
    // تا حسابِ شریکِ دیگر به‌هم نخورد.
    function delPlan(s, p) {
        var logs = []; try { logs = JSON.parse(localStorage.getItem('cashboxTransactions') || '[]') || []; } catch (e) { logs = []; }
        var trs = []; try { trs = (db.getTransfers && db.getTransfers()) || []; } catch (e) { trs = []; }
        var H = s.history.filter(function (h) { return h.partnerId === p.id; });
        var cross = H.some(function (h) { return h.op === 'transfer' || h.op === 'transferIn' || h.op === 'transferOut' || (h.op === 'initial' && h.detail && h.detail.source === 'existing' && h.detail.owner && h.detail.owner !== 'original'); });
        var L = logs.filter(function (l) { return l && l.partnerRef === p.id; });
        var T = trs.filter(function (t) { return t && t.partnerRef === p.id; });
        return { H: H, L: L, T: T, cross: cross, logs: logs };
    }
    function delPartner(pid) {
        var s = pState(), p = s.partners.filter(function (x) { return x.id === pid; })[0];
        if (!p) { msg('خطا', 'این شریک پیدا نشد.'); return; }
        var P = delPlan(s, p);
        if (P.cross) { msg('حذف ممکن نیست', 'شریکِ «' + p.name + '» با شریکِ دیگری انتقالِ سهم/سرمایه دارد؛ حذفِ او حسابِ شریکِ دیگر را هم تغییر می‌دهد. ابتدا انتقال را با عملیاتِ شریک برگردانید.'); return; }
        var lines = [];
        P.L.forEach(function (l) { lines.push((l.type === 'deposit_external' ? 'خروج از خزانه: ' : 'ورود به خزانه: ') + fmt(num(l.amount)) + ' ' + (l.currency || '')); });
        P.T.forEach(function (t) { (t.items || []).forEach(function (it) { lines.push((t.adj === 'in' ? 'کسر از گدام: ' : 'برگشت به گدام: ') + fmt(num(it.quantity)) + ' ' + (it.name || '')); }); });
        var txt = 'شریکِ «' + p.name + '» و روزنامچهٔ او حذف می‌شود' + (lines.length ? ' و این اثرها برگشت داده می‌شوند:\n' + lines.join('\n') : '.') + '\nادامه می‌دهید؟';
        var run = function () {
            try {
                var st = pState(), pp = st.partners.filter(function (x) { return x.id === pid; })[0]; if (!pp) return;
                var Q = delPlan(st, pp); if (Q.cross) return;
                // ۱) پول
                var rm = {};
                Q.L.forEach(function (l) { rm[l.id] = 1; var a = num(l.amount); if (a > 0 && l.cashboxId != null) db.updateCashboxBalance(parseInt(l.cashboxId, 10), a, l.type === 'deposit_external' ? 'out' : 'in', l.currency || undefined); });
                if (Q.L.length) localStorage.setItem('cashboxTransactions', JSON.stringify(Q.logs.filter(function (l) { return !(l && rm[l.id]); })));
                // ۲) جنس
                Q.T.forEach(function (t) {
                    (t.items || []).forEach(function (it) {
                        var id = t.adj === 'in' ? it.destProductId : it.srcProductId, q = num(it.quantity);
                        if (id != null && q && db.adjustProductStockById) db.adjustProductStockById(id, t.adj === 'in' ? -q : q);
                    });
                    if (db.deleteTransfer) db.deleteTransfer(t.id);
                });
                try { if (typeof _fifoProfitCache !== 'undefined' && _fifoProfitCache) { _fifoProfitCache.sig = null; _fifoProfitCache.maps = null; _fifoProfitCache.at = 0; } } catch (e) {}
                // ۳) دارایی و سرمایه/تخصیصِ مالک
                Q.H.forEach(function (h) {
                    var r = h.detail; if (!r || !r.type) return;
                    if (r.source === 'previous' && h.op === 'initial') return;   // (2.1.20) سرمایهٔ قبلی اثرِ فیزیکی نداشت
                    var sign = ({ initial: 1, increase: 1, decrease: -1, profit: -1, advance: -1, settle: -1 })[h.op]; if (!sign) return;
                    if (r.source === 'existing' && h.op === 'initial') {
                        var key = pp.contract + '|' + r.type + '|' + (r.type === 'money' ? r.cashbox + '|' + r.currency : r.type === 'goods' ? r.product : String(r.asset).trim());
                        st.ownerAlloc[key] = r2(Math.max(0, num(st.ownerAlloc[key]) - needed(r)));
                        if (r.owner === 'original') st.owners[pp.contract] = r2(num(st.owners[pp.contract]) + rowBase(r));
                        return;
                    }
                    if (r.type === 'asset') { var k = String(r.asset).trim(); st.assets[k] = r2(num(st.assets[k]) - sign * rowBase(r)); }
                });
                st.partners = st.partners.filter(function (x) { return x.id !== pid; });
                var removedHist = st.history.filter(function (h) { return h.partnerId === pid; });
                st.history = st.history.filter(function (h) { return h.partnerId !== pid; });
                wr(PKEY, st);
                try { if (typeof addChangelog === 'function') addChangelog('حذف', 'حذف شریک', { partner: pp, history: removedHist }, 'حذفِ شریک ' + pp.name); } catch (e) {}
                try { if (typeof loadCashboxes === 'function') loadCashboxes(); if (typeof finUpdateCashTotals === 'function') finUpdateCashTotals(); } catch (e) {}
                try { window.dispatchEvent(new CustomEvent('jouya-data-change', { detail: { reason: 'partner-delete' } })); } catch (e) {}
                toast('شریک حذف شد.');
                openPartners();
            } catch (e) { msg('خطا', 'حذفِ شریک انجام نشد: ' + (e && e.message)); }
        };
        if (typeof showStyledConfirm === 'function') showStyledConfirm('حذف شریک', txt, run); else if (confirm(txt)) run();
    }

    // ---- فرمِ عملیاتِ شریک ----
    var TX = { pid: '', op: 'increase', r: null };
    function isPhys(op) { return ['increase', 'decrease', 'profit', 'advance', 'settle'].indexOf(op) !== -1; }
    function txPartner(s) { return (s || pState()).partners.filter(function (p) { return p.id === TX.pid; })[0] || null; }
    function renderTxAsset() {
        var s = pState(), p = txPartner(s), op = TX.op, box = $('apb-txasset'), h = '';
        if (isPhys(op)) {
            h = rowHtml(TX.r, 'tx', 0, 1);
            if (op === 'settle') h += '<div class="apb-hint">در تصفیهٔ کامل، ارزشِ خروج باید برابرِ سرمایه + مفادِ تخصیص‌یافته − برداشتِ قبلی باشد: <b>' + fmt(p ? num(p.capital) + num(p.profit) - num(p.advance) : 0) + ' ' + esc(base()) + '</b></div>';
        } else {
            h = field('fa-coins', '<input type="number" id="apb-txamt" min="0" step="any" placeholder="مقدار (' + esc(base()) + ')" value="' + esc(TX.internal || '') + '">');
            if (op === 'transfer') h += field('fa-users', '<select id="apb-txtarget"><option value="">شریکِ دریافت‌کنندهٔ سهم</option>' +
                opts(s.partners.filter(function (x) { return p && x.id !== p.id && x.contract === p.contract && x.status === 'active'; }).map(function (x) { return [x.id, x.name]; }), TX.target || '') + '</select>');
        }
        box.innerHTML = h;
        if (isPhys(op)) bindRows(box, [TX.r], renderTxAsset, { fn: txPreview, out: op !== 'increase' });
        else {
            $('apb-txamt').addEventListener('input', function () { TX.internal = this.value; txPreview(); });
            if ($('apb-txtarget')) $('apb-txtarget').addEventListener('change', function () { TX.target = this.value; txPreview(); });
        }
        txPreview();
    }
    function txValue() { return isPhys(TX.op) ? rowBase(TX.r) : num(TX.internal); }
    function txPreview() {
        var p = txPartner(), op = TX.op, v = txValue(), a = fmt(v) + ' ' + base(), h = '';
        h = p ? line('سرمایهٔ فعلیِ شریک', fmt(p.capital) + ' ' + base()) + line('مفادِ قابلِ پرداخت', fmt(p.profit) + ' ' + base()) + line('برداشتِ علی‌الحساب', fmt(p.advance) + ' ' + base()) : line('شریک', 'انتخاب نشده');
        if (isPhys(op)) h += line(rowName(TX.r), (op === 'increase' ? '+' : '−') + rowText(TX.r), op === 'increase' ? 'apb-pos' : 'apb-neg');
        if (op === 'increase') h += line('سرمایهٔ شریک', '+' + a, 'apb-pos');
        else if (op === 'decrease' || op === 'loss' || op === 'transfer') { h += line('سرمایهٔ شریک', '−' + a, 'apb-neg'); if (op === 'transfer') h += line('سرمایهٔ شریکِ دریافت‌کننده', '+' + a, 'apb-pos'); }
        else if (op === 'allocate') h += line('مفادِ قابلِ پرداخت', '+' + a, 'apb-pos') + line('دارایی‌های تجارت', 'بدونِ تغییر');
        else if (op === 'profit') h += line('مفادِ قابلِ پرداخت', '−' + a, 'apb-neg');
        else if (op === 'advance') h += line('برداشتِ علی‌الحساب', '+' + a);
        else if (op === 'convert') h += line('مفادِ قابلِ پرداخت', '−' + a, 'apb-neg') + line('سرمایهٔ شریک', '+' + a, 'apb-pos');
        else if (op === 'settle') h += line('مبلغِ تصفیهٔ لازم', fmt(p ? num(p.capital) + num(p.profit) - num(p.advance) : 0) + ' ' + base()) + line('وضعیت پس از تصفیه', 'ختم‌شده');
        $('apb-txsum').innerHTML = h;
    }
    function openTx(pid, op) {
        if (!buildPartners() || !buildRegister()) return;
        TX = { pid: pid || '', op: op || 'increase', r: newRow(), internal: '', target: '' };
        fillTxPartners(TX.pid);
        $('apb-txop').value = TX.op;
        $('apb-txdate').value = jToday(); $('apb-txreceipt').value = ''; $('apb-txnote').value = '';
        err('apb-txerr', '');
        winPane('tx');
        go('apx-partner-form'); renderTxAsset(); winTitle();
    }
    function saveTx() {
        err('apb-txerr', '');
        try {
            var s = pState(), p = txPartner(s), op = TX.op, r = TX.r, date = jNorm($('apb-txdate').value);
            if (!p) throw new Error('شریک را انتخاب کنید.');
            if (p.status !== 'active') throw new Error('حسابِ این شریک ختم شده است.');
            if (!jValid(date)) throw new Error('تاریخِ تراکنش را به شکلِ ۱۴۰۵/۰۸/۲۵ وارد کنید.');
            var v = txValue();
            if (!(v > 0) || !isFinite(v)) throw new Error('مقدارِ معتبر وارد کنید.');
            var rc = $('apb-txreceipt').value.trim(), note = $('apb-txnote').value.trim();
            var opName = nameOf(OPS.map(function (o) { return [o[0], o[1]]; }), op);
            var desc = opName + ' — شریک ' + p.name + (isPhys(op) ? ' · ' + rowName(r) + ' · ' + rowText(r) : ' · حسابِ داخلی') + (rc ? ' · رسید ' + rc : '') + (note ? ' · ' + note : '');
            var target = null;
            if (op === 'decrease' && v > num(p.capital) + 1e-6) throw new Error('سرمایهٔ شریک کافی نیست.');
            if (op === 'profit' && v > num(p.profit) + 1e-6) throw new Error('مفادِ تخصیص‌یافته کافی نیست.');
            if (op === 'convert' && v > num(p.profit) + 1e-6) throw new Error('مفادِ قابلِ تبدیل کافی نیست.');
            if (op === 'loss' && v > num(p.capital) + 1e-6) throw new Error('ضرر بیشتر از سرمایهٔ شریک است.');
            if (op === 'transfer') {
                target = s.partners.filter(function (x) { return x.id === TX.target && x.contract === p.contract && x.id !== p.id && x.status === 'active'; })[0];
                if (!target || v > num(p.capital) + 1e-6) throw new Error('شریکِ دریافت‌کننده یا مقدارِ سرمایه معتبر نیست.');
            }
            if (op === 'settle' && Math.abs(v - (num(p.capital) + num(p.profit) - num(p.advance))) > 0.01) throw new Error('مقدارِ پرداخت با ارزشِ تصفیه (' + fmt(num(p.capital) + num(p.profit) - num(p.advance)) + ' ' + base() + ') برابر نیست.');
            // بررسیِ دارایی پس از قاعده‌های خودِ عملیه (پیامِ دقیق‌تر)، و پیش از هر نوشتن
            if (isPhys(op)) { var e0 = op === 'increase' ? validateRow(r) : checkOut(s, r); if (e0) throw new Error(e0); }
            // اعمال
            if (op === 'increase') { physical(s, r, 1, date, desc, p.id); p.capital = r2(num(p.capital) + v); }
            else if (op === 'decrease') { physical(s, r, -1, date, desc, p.id); p.capital = r2(num(p.capital) - v); }
            else if (op === 'allocate') p.profit = r2(num(p.profit) + v);
            else if (op === 'profit') { physical(s, r, -1, date, desc, p.id); p.profit = r2(num(p.profit) - v); }
            else if (op === 'advance') { physical(s, r, -1, date, desc, p.id); p.advance = r2(num(p.advance) + v); }
            else if (op === 'convert') { p.profit = r2(num(p.profit) - v); p.capital = r2(num(p.capital) + v); }
            else if (op === 'loss') p.capital = r2(num(p.capital) - v);
            else if (op === 'transfer') { p.capital = r2(num(p.capital) - v); target.capital = r2(num(target.capital) + v); hist(s, target, 'transferIn', v, 'دریافتِ سهم از ' + p.name, date); }
            else if (op === 'settle') { physical(s, r, -1, date, desc, p.id); p.capital = 0; p.profit = 0; p.advance = 0; p.status = 'closed'; p.closed = date; }
            hist(s, p, op, v, desc, date, isPhys(op) ? clone(r) : {});
            wr(PKEY, s);
            try { if (typeof addChangelog === 'function') addChangelog('ثبت', 'تراکنش شریک', { partner: p.name, op: opName, amount: v }, desc); } catch (e) {}
            toast('تراکنشِ شریک ثبت شد.');
            openHistory(p.id);
        } catch (e) { err('apb-txerr', e.message || String(e)); }
    }

    // ---- روزنامچهٔ شرکا ----
    var HOP = { initial: 'سرمایهٔ ابتدایی', register: 'ثبتِ شریک', transferIn: 'دریافتِ سهم', transferOut: 'انتقالِ سرمایهٔ موجود', owner: 'سرمایهٔ مالک', edit: 'ویرایشِ شریک' };
    // اثرِ هر عملیه روی حسابِ شریک (برای «ارزشِ خالص پس از معامله»)
    var HEFF = { initial: [1, 0, 0], increase: [1, 0, 0], decrease: [-1, 0, 0], allocate: [0, 1, 0], profit: [0, -1, 0], advance: [0, 0, 1],
        convert: [1, -1, 0], loss: [-1, 0, 0], transferIn: [1, 0, 0], transferOut: [-1, 0, 0] };
    var HTONE = { initial: 'in', increase: 'in', allocate: 'in', convert: 'in', transferIn: 'in', decrease: 'out', profit: 'out', advance: 'out', loss: 'out', transferOut: 'out', settle: 'out' };
    var HICON = { initial: 'fa-sack-dollar', register: 'fa-file-signature', transferIn: 'fa-people-arrows', transferOut: 'fa-people-arrows', owner: 'fa-user-tie', edit: 'fa-pen' };
    function buildHistory() {
        if ($('apx-partner-hist')) return true;
        var anchor = $('employee-management'); if (!anchor) return false;
        var sec = document.createElement('section');
        sec.id = 'apx-partner-hist'; sec.className = 'section apb-page apb-hdr';
        sec.innerHTML = '<div class="list-header-filter"><h3 class="section-title-in-filter"><button class="btn-back-header" data-back="1" title="برگشت"><i class="fas fa-arrow-right"></i></button> <span id="apb-htitle">معاملات شریک</span></h3>' +
            '<input type="text" id="apb-hsearch" placeholder="جستجو: نوعِ معامله، مبلغ، تاریخ یا رسید" autocomplete="off"></div>' +
            '<div class="apb-list"><div class="apb-hchips" id="apb-hchips"></div><div id="apb-hrows"></div></div>';
        anchor.parentNode.insertBefore(sec, anchor.nextSibling);
        sec.querySelector('[data-back]').addEventListener('click', function () { openPartners(); });
        $('apb-hsearch').addEventListener('input', function () { renderHistory(); });
        return true;
    }
    var HIST = { pid: '' };
    function renderHistory() {
        var s = pState(), pid = HIST.pid, p = s.partners.filter(function (x) { return x.id === pid; })[0];
        var q = String(($('apb-hsearch') || {}).value || '').trim().toLowerCase();
        var all = s.history.filter(function (h) { return !pid || h.partnerId === pid; });
        // ارزشِ خالص پس از هر معامله (از قدیم به جدید)
        var c = 0, pr = 0, ad = 0, net = {};
        all.slice().reverse().forEach(function (h) {
            if (h.op === 'settle') { c = 0; pr = 0; ad = 0; }
            else { var e = HEFF[h.op]; if (e) { c += e[0] * num(h.amount); pr += e[1] * num(h.amount); ad += e[2] * num(h.amount); } }
            net[h.id] = r2(c + pr - ad);
        });
        $('apb-hchips').innerHTML = p ? [['سرمایهٔ فعلی', p.capital], ['مفادِ قابلِ پرداخت', p.profit], ['برداشتِ علی‌الحساب', p.advance], ['ارزشِ خالصِ سهم', num(p.capital) + num(p.profit) - num(p.advance)]].map(function (x) {
            return '<div class="apb-hchip"><span>' + x[0] + '</span><b>' + fmt(x[1]) + ' <small>' + esc(base()) + '</small></b></div>';
        }).join('') : '';
        var opName = function (op) { return HOP[op] || nameOf(OPS.map(function (o) { return [o[0], o[1]]; }), op); };
        var list = all.filter(function (h) { return !q || (opName(h.op) + ' ' + h.desc + ' ' + h.date + ' ' + h.amount + ' ' + h.partner).toLowerCase().indexOf(q) !== -1; });
        $('apb-hrows').innerHTML = list.length ? list.map(function (h) {
            var tone = HTONE[h.op] || 'nt', ic = HICON[h.op] || ((OPS.filter(function (o) { return o[0] === h.op; })[0] || [])[2] || 'fa-circle-dot');
            var d = String(h.desc || '').replace(/^[^—]*—\s*/, '');
            return '<div class="apb-hrow apb-' + tone + '"><div class="h1"><i class="fas ' + ic + '"></i><b>' + esc(opName(h.op)) + '</b>' + (pid ? '' : '<small>' + esc(h.partner) + '</small>') + '<small>' + esc(d) + '</small></div>' +
                '<div class="h2"><span dir="ltr">' + esc(h.date) + '</span><small dir="ltr">' + esc(String(h.registered || '').replace(/^\S+\s*/, '')) + '</small></div>' +
                '<div class="h3"><bdi>' + fmt(h.amount) + '</bdi><small>' + esc(base()) + '</small></div>' +
                '<div class="h4">' + (net[h.id] != null && h.op !== 'register' && h.op !== 'owner' ? '<bdi>' + fmt(net[h.id]) + '</bdi><small>ارزشِ خالص پس از معامله</small>' : '<small>—</small>') + '</div></div>';
        }).join('') : '<div class="apb-empty">' + (all.length ? 'معامله‌ای با این جستجو پیدا نشد.' : 'هنوز معامله‌ای ثبت نشده است.') + '</div>';
    }
    function openHistory(pid) {
        if (!buildPartners() || !buildHistory()) return;
        var s = pState(), p = s.partners.filter(function (x) { return x.id === pid; })[0];
        HIST.pid = pid || '';
        $('apb-htitle').textContent = p ? 'معاملات ' + p.name : 'معاملات شرکا';
        $('apb-hsearch').value = '';
        go('apx-partner-hist'); renderHistory();
    }

    // ---- تبِ «شرکا و مضاربت» در امور مالی ----
    function installTab() {
        var wrap = document.querySelector('.financial-tabs-centered');
        if (!wrap) return false;
        if (!wrap.querySelector('[data-tab="partners"]')) {
            var b = document.createElement('button');
            b.className = 'fin-tab'; b.setAttribute('data-tab', 'partners'); b.type = 'button';
            b.innerHTML = '<i class="fas fa-handshake"></i> شرکا و مضاربت';
            b.addEventListener('click', function (e) { e.preventDefault(); openPartners(); });
            wrap.insertBefore(b, wrap.firstChild);
        }
        var o = window.switchFinancialTab;
        if (typeof o === 'function' && !o.__apb) {
            var w = function (tab) { if (tab === 'partners') { openPartners(); return; } return o.apply(this, arguments); };
            Object.keys(o).forEach(function (k) { try { w[k] = o[k]; } catch (e) {} });
            w.__apb = true; window.switchFinancialTab = w;
        }
        return true;
    }

    // ════════════════════════════════════════════════════════════════
    //  کارمندان: تغییرِ معاش، حاضری و غیرحاضری، روزنامچه
    // ════════════════════════════════════════════════════════════════
    var HKEY = 'apex-emp-hr';
    function hr() { var s = rd(HKEY, null); if (!s || typeof s !== 'object') s = {}; s.cfg = s.cfg || {}; s.salary = Array.isArray(s.salary) ? s.salary : []; s.devmap = s.devmap || {}; return s; }
    function attKey(date) { return 'apex-att-' + jNorm(date).replace(/\//g, '').slice(0, 6); }
    function attRead(date) { var s = rd(attKey(date), null); if (!s || !Array.isArray(s.rows)) s = { rows: [], audit: [] }; s.audit = s.audit || []; return s; }
    function attAll() {
        var out = [], aud = [];
        try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && /^apex-att-\d{6}$/.test(k)) { var v = rd(k, null); if (v && Array.isArray(v.rows)) { out = out.concat(v.rows); aud = aud.concat(v.audit || []); } } } } catch (e) {}
        return { rows: out, audit: aud };
    }
    function employees() { try { return (db.getPersons() || []).filter(function (p) { return p.category === 'کارمند'; }); } catch (e) { return []; } }
    function empById(id) { return employees().filter(function (p) { return String(p.id) === String(id); })[0] || null; }
    function empCur(e) { return (e && e.salaryCurrency) || base(); }
    function cfgOf(e) { var c = hr().cfg[String(e.id)] || {}; return { start: c.start || '08:00', end: c.end || '16:00', days: num(c.days) || 30, deduct: c.deduct !== false }; }
    // معاشِ مؤثر در یک تاریخ: آخرین تغییرِ معاش تا آن تاریخ؛ پیش از نخستین تغییر، معاشِ «قبل» از آن
    function salaryAt(e, date) {
        var list = hr().salary.filter(function (r) { return String(r.emp) === String(e.id); }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
        var cur = null;
        list.forEach(function (r) { if (r.date <= date) cur = r.amount; });
        if (cur != null) return num(cur);
        if (list.length) return num(list[0].old);
        return num(e.salary);
    }
    function salaryBefore(e, date) {
        var list = hr().salary.filter(function (r) { return String(r.emp) === String(e.id) && r.date < date; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
        if (list.length) return num(list[list.length - 1].amount);
        var later = hr().salary.filter(function (r) { return String(r.emp) === String(e.id); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
        return later.length ? num(later[0].old) : num(e.salary);
    }
    // تغییرهای رسیده (تاریخِ اجرا ≤ امروز) روی معاشِ خودِ کارمند نوشته می‌شوند (یک‌بار)
    function applyDueSalaries() {
        var s = hr(), today = jToday(), changed = false;
        if (!today) return;
        var byEmp = {};
        s.salary.forEach(function (r) { if (!r.applied && r.date <= today) (byEmp[r.emp] = byEmp[r.emp] || []).push(r); });
        Object.keys(byEmp).forEach(function (id) {
            var e = empById(id); if (!e) return;
            var latest = byEmp[id].sort(function (a, b) { return a.date < b.date ? -1 : 1; }).pop();
            try {
                var res = db.savePerson({ id: e.id, name: e.name, salary: (typeof e.salary === 'number') ? num(latest.amount) : String(latest.amount) });
                if (res && res.success) { byEmp[id].concat([latest]).forEach(function (r) { r.applied = true; }); changed = true; }
            } catch (x) {}
        });
        if (changed) wr(HKEY, s);
    }
    function minutes(t) { var m = String(t || '').match(/^([01]?\d|2[0-3]):([0-5]\d)$/); return m ? (+m[1]) * 60 + (+m[2]) : NaN; }
    function dur(m) { return isFinite(m) ? Math.floor(m / 60) + ' س ' + pad(Math.round(m % 60)) + ' د' : '—'; }

    var EO = { emp: '', page: 'salary', type: 'increase', status: 'present', mode: 'manual', hist: 'salary', editing: false, editKey: '', source: 'دستی', groups: [] };
    function buildEmpOps() {
        if ($('apx-emp-ops')) return true;
        var body =
            '<div class="apb-tabs" id="apb-etabs"><button type="button" data-p="salary" class="active">تغییرِ معاش</button><button type="button" data-p="attendance">حاضری و غیرحاضری</button><button type="button" data-p="history">روزنامچه</button></div>' +
            field('fa-user', '<select id="apb-emp"></select>') +
            '<div class="apb-sum" id="apb-empinfo"></div>' +
            // ---- تغییرِ معاش ----
            '<div id="apb-pg-salary" style="display:flex;flex-direction:column;gap:10px;">' +
            '<div class="apb-sec">نوعِ تغییرِ معاش</div>' + seg('chg', [['increase', 'افزایشِ معاش'], ['decrease', 'کاهشِ معاش']], 'increase') +
            field('fa-wallet', '<input type="number" id="apb-newsal" min="0" step="any" placeholder="معاشِ جدید"><span class="apb-ro" id="apb-salcur" style="flex:0 0 auto"></span>') +
            '<div class="apb-sum">' + '<div class="apb-line"><span>مقدارِ تغییر نسبت به معاشِ پیش از تاریخِ اجرا</span><b id="apb-delta">—</b></div><div class="apb-line"><span>درصدِ تغییر</span><b id="apb-pct">—</b></div></div>' +
            dateField('apb-saldate', 'تاریخِ اجرا') +
            '<div class="bill-field bill-field-textarea"><textarea id="apb-salreason" rows="2" placeholder="دلیلِ تغییرِ معاش"></textarea></div>' +
            '<div class="apb-hint">معاشِ قبلی در تاریخچه حفظ می‌شود و معاشِ جدید از تاریخِ اجرا تطبیق می‌شود؛ هنگامِ ثبت هیچ پولی انتقال نمی‌یابد.</div>' +
            '<div class="apb-err" id="apb-salerr"></div>' +
            '<div class="bill-footer"><span class="bill-footer-actions"><button type="button" class="bill-btn-cancel" data-cancel="1">لغو</button><button type="button" class="bill-btn-save" id="apb-salsave"><i class="fas fa-folder"></i> ثبت</button></span></div></div>' +
            // ---- حاضری ----
            '<div id="apb-pg-attendance" style="display:none;flex-direction:column;gap:10px;">' +
            seg('mode', [['manual', 'ثبتِ دستی'], ['device', 'دستگاهِ اثرِ انگشت']], 'manual') +
            '<div id="apb-manual" style="display:flex;flex-direction:column;gap:10px;">' +
            dateField('apb-attdate', 'تاریخِ حاضری') +
            '<div class="apb-sec">وضعیتِ حاضری</div>' + seg('st', [['present', 'حاضر'], ['absent', 'غیرحاضر'], ['leave', 'رخصتی']], 'present') +
            '<div class="apb-grid" id="apb-present">' + field('fa-right-to-bracket', '<input type="time" id="apb-in" value="08:00" aria-label="ساعتِ ورود">') + field('fa-right-from-bracket', '<input type="time" id="apb-out" value="16:00" aria-label="ساعتِ خروج">') + '</div>' +
            '<div id="apb-absent" style="display:none;flex-direction:column;gap:10px;">' + field('fa-clock', '<select id="apb-abstype"><option value="full">یک روزِ کامل</option><option value="hours">به ساعت</option></select>') +
            '<div id="apb-hoursf" style="display:none">' + field('fa-hourglass-half', '<input type="number" id="apb-abshours" min="0.25" max="24" step="0.25" value="2" placeholder="تعدادِ ساعاتِ غیرحاضری">') + '</div></div>' +
            '<div id="apb-leave" style="display:none">' + field('fa-plane-departure', '<select id="apb-leavetype"><option value="paid">با معاش (تأییدشده)</option><option value="unpaid">بدونِ معاش</option></select>') + '</div>' +
            '<div class="apb-sum"><div class="apb-line"><span>وقتِ کاری</span><b id="apb-shift"></b></div><div class="apb-line"><span>مبنای معاشِ روزانه</span><b id="apb-basis"></b></div><div class="apb-line"><span>قاعدهٔ کسرِ معاش</span><b id="apb-policy"></b></div>' +
            '<div class="apb-line"><span>ساعاتِ کار / تأخیر</span><b id="apb-work">—</b></div><div class="apb-line"><span>خروجِ پیش از وقت / اضافه‌کاری</span><b id="apb-other">—</b></div>' +
            '<div class="apb-line"><span><b>کسرِ پیشنهادیِ معاش</b></span><b id="apb-ded" class="apb-neg">0</b></div><div class="apb-hint" id="apb-calcnote"></div></div>' +
            '<details><summary class="apb-hint">تنظیمِ قراردادِ کاریِ همین کارمند (وقتِ کار، روزهای ماه، کسر)</summary><div class="apb-grid" style="margin-top:8px;">' +
            field('fa-clock', '<input type="time" id="apb-cstart" aria-label="آغازِ وقتِ کار">') + field('fa-clock', '<input type="time" id="apb-cend" aria-label="ختمِ وقتِ کار">') +
            field('fa-calendar-days', '<input type="number" id="apb-cdays" min="1" max="31" placeholder="روزهای مبنای ماه">') +
            field('fa-scale-balanced', '<select id="apb-cdeduct"><option value="1">کسر به تناسبِ ساعاتِ غیرحاضری</option><option value="0">بدونِ کسرِ غیابت</option></select>') +
            '</div><button type="button" class="apb-ghost" id="apb-csave" style="margin-top:8px;">ذخیرهٔ قرارداد</button></details>' +
            '<div class="bill-field bill-field-textarea"><textarea id="apb-attreason" rows="2" placeholder="اطلاعاتِ بیشتر / دلیل"></textarea></div>' +
            '<div class="apb-hint" id="apb-edithint" style="display:none">در حالِ اصلاحِ رکورد؛ نسخهٔ قبلی در تاریخچه حفظ می‌شود.</div>' +
            '<div class="apb-err" id="apb-atterr"></div>' +
            '<div class="bill-footer"><span class="bill-footer-actions"><button type="button" class="bill-btn-cancel" data-cancel="1">لغو</button><button type="button" class="bill-btn-save" id="apb-attsave"><i class="fas fa-folder"></i> ثبت</button></span></div></div>' +
            // ---- دستگاه ----
            '<div id="apb-device" style="display:none;flex-direction:column;gap:10px;">' +
            '<div class="apb-panel"><div class="apb-panelhead"><span>دریافتِ اطلاعاتِ حاضری از دستگاه</span><span class="apb-tag">CSV / attlog</span></div>' +
            '<div class="apb-hint">از دستگاهِ اثرِ انگشت (ZKTeco و مشابه) گزارشِ حاضری را با فلش (USB) خروجی بگیرید (فایلِ <b>attlog.dat</b> یا <b>CSV</b>) و این‌جا وارد کنید. هر سطر: شمارهٔ کارمند در دستگاه، تاریخ و ساعت، ورود/خروج. اگر جهت در فایل نباشد، نخستین ثبتِ روز «ورود» و آخرین «خروج» حساب می‌شود.</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;"><label class="apb-ghost apb-file"><i class="fas fa-file-import"></i>&nbsp;وارد کردنِ فایل<input type="file" id="apb-csv" accept=".csv,.dat,.txt,text/csv,text/plain"></label><button type="button" class="apb-ghost" id="apb-csvsample"><i class="fas fa-download"></i> نمونهٔ CSV</button></div>' +
            '<div class="apb-err" id="apb-deverr"></div></div>' +
            '<div class="apb-panel"><div class="apb-panelhead"><span>شمارهٔ هر کارمند در دستگاه</span></div><div class="apb-map" id="apb-devmap"></div><button type="button" class="apb-ghost" id="apb-mapsave">ذخیرهٔ شماره‌ها</button></div>' +
            '<div class="apb-sec">اطلاعاتِ دریافت‌شده / نیازمندِ بررسی</div><div id="apb-devrecs" class="apb-empty">هنوز اطلاعاتی دریافت نشده است.</div>' +
            '<div class="apb-hint">نبودِ اثرِ انگشت یا ناقص بودنِ ورود و خروج به‌تنهایی غیرحاضریِ قطعی نیست؛ پس از بررسی و تأییدِ مسئول، حاضری ثبت می‌شود.</div></div>' +
            '</div>' +
            // ---- روزنامچه ----
            '<div id="apb-pg-history" style="display:none;flex-direction:column;gap:10px;">' + seg('hist', [['salary', 'تاریخچهٔ معاش'], ['attendance', 'روزنامچهٔ حاضری']], 'salary') + '<div id="apb-hrecs" style="display:flex;flex-direction:column;gap:8px;"></div></div>';
        var sec = mountSection('apx-emp-ops', 'گزینه‌های کارمند', function () { go('employee-management'); }, body);
        if (!sec) return false;
        sec.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); });
        $('apb-etabs').querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { empPage(b.getAttribute('data-p')); }); });
        sec.querySelectorAll('[data-cancel]').forEach(function (b) { b.addEventListener('click', function () { go('employee-management'); }); });
        sec.querySelectorAll('[data-seg]').forEach(function (sg) {
            sg.addEventListener('click', function (e) {
                var b = e.target.closest('button[data-v]'); if (!b) return;
                var k = sg.getAttribute('data-seg'), v = b.getAttribute('data-v');
                sg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
                if (k === 'chg') { EO.type = v; salRender(); }
                else if (k === 'st') { EO.status = v; attShow(); }
                else if (k === 'mode') { EO.mode = v; $('apb-manual').style.display = v === 'manual' ? 'flex' : 'none'; $('apb-device').style.display = v === 'device' ? 'flex' : 'none'; if (v === 'device') devMap(); }
                else if (k === 'hist') { EO.hist = v; histRender(); }
            });
        });
        $('apb-emp').addEventListener('change', function () { EO.emp = this.value; empInfo(); resetAtt(); salRender(); if (EO.page === 'history') histRender(); });
        ['apb-newsal', 'apb-saldate'].forEach(function (id) { $(id).addEventListener('input', salRender); $(id).addEventListener('change', salRender); });
        ['apb-attdate', 'apb-in', 'apb-out', 'apb-abstype', 'apb-abshours', 'apb-leavetype'].forEach(function (id) { $(id).addEventListener('input', attRender); $(id).addEventListener('change', attRender); });
        $('apb-salsave').addEventListener('click', salSave);
        $('apb-attsave').addEventListener('click', attSave);
        $('apb-csave').addEventListener('click', cfgSave);
        $('apb-csv').addEventListener('change', devFile);
        $('apb-csvsample').addEventListener('click', devSample);
        $('apb-mapsave').addEventListener('click', mapSave);
        return true;
    }
    function selEmp() { return empById(EO.emp); }
    function money(n, e) { return fmt(n) + ' ' + empCur(e); }
    function empInfo() {
        var e = selEmp(); if (!e) { $('apb-empinfo').innerHTML = ''; return; }
        $('apb-empinfo').innerHTML = line('سمت', e.jobPosition || e.position || 'کارمند') + line('معاشِ فعلی', money(salaryAt(e, jToday()), e));
    }
    function empPage(p) {
        EO.page = p;
        $('apb-etabs').querySelectorAll('button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-p') === p); });
        ['salary', 'attendance', 'history'].forEach(function (k) { $('apb-pg-' + k).style.display = k === p ? 'flex' : 'none'; });
        var t = document.querySelector('#apx-emp-ops .bill-header-title'); if (t) t.textContent = { salary: 'تغییر معاش کارمند', attendance: 'حاضری و غیرحاضری', history: 'روزنامچهٔ کارمند' }[p];
        if (p === 'history') histRender();
        if (p === 'attendance') attRender();
    }
    function openEmpOps(empId, page) {
        if (!buildEmpOps()) return;
        var list = employees();
        $('apb-emp').innerHTML = list.map(function (e) { return '<option value="' + esc(e.id) + '">' + esc(e.name) + '</option>'; }).join('');
        EO.emp = String(empId != null ? empId : (list[0] && list[0].id) || '');
        $('apb-emp').value = EO.emp;
        $('apb-newsal').value = ''; $('apb-salreason').value = ''; $('apb-saldate').value = jToday(); err('apb-salerr', '');
        EO.type = 'increase'; document.querySelectorAll('#apx-emp-ops [data-seg="chg"] button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-v') === 'increase'); });
        empInfo(); resetAtt(); salRender();
        go('apx-emp-ops'); empPage(page || 'salary');
    }
    // تغییرِ معاش
    function salRender() {
        var e = selEmp(); if (!e) return;
        var d = jNorm($('apb-saldate').value) || jToday(), old = salaryBefore(e, d), n = $('apb-newsal').value, delta = num(n) - old;
        $('apb-salcur').textContent = empCur(e);
        $('apb-delta').textContent = n === '' ? '—' : (delta > 0 ? '+' : '') + money(delta, e);
        $('apb-pct').textContent = (n === '' || !old) ? '—' : (delta > 0 ? '+' : '') + fmt(delta / old * 100) + '%';
        $('apb-delta').className = $('apb-pct').className = delta >= 0 ? 'apb-pos' : 'apb-neg';
        err('apb-salerr', '');
    }
    function salSave() {
        var e = selEmp(); if (!e) { err('apb-salerr', 'کارمند را انتخاب کنید.'); return; }
        var s = hr(), date = jNorm($('apb-saldate').value), amount = num($('apb-newsal').value), reason = $('apb-salreason').value.trim(), old = salaryBefore(e, date), m = '';
        var mine = s.salary.filter(function (r) { return String(r.emp) === String(e.id); });
        if (!jValid(date) || $('apb-newsal').value === '' || amount < 0 || !reason) m = 'معلومات را کامل کنید (معاشِ جدید، تاریخِ اجرا و دلیل).';
        else if (mine.some(function (r) { return r.date === date; })) m = 'در این تاریخ تغییرِ معاش قبلاً ثبت شده است.';
        else if (mine.some(function (r) { return r.date > date; })) m = 'ثبتِ تغییر پیش از یک تغییرِ جدیدتر مجاز نیست.';
        else if (attAll().rows.some(function (r) { return String(r.emp) === String(e.id) && r.date >= date; })) m = 'برای این دوره حاضری ثبت شده است؛ تاریخِ اجرا را پس از آخرین حاضری بگذارید.';
        else if (EO.type === 'increase' ? amount <= old : amount >= old) m = 'مقدارِ معاشِ جدید با نوعِ تغییر (' + (EO.type === 'increase' ? 'افزایش' : 'کاهش') + ') مطابقت ندارد.';
        if (m) { err('apb-salerr', m); return; }
        s.salary.push({ emp: String(e.id), date: date, old: old, amount: amount, type: EO.type, reason: reason, cur: empCur(e), stamp: stamp(), applied: false });
        wr(HKEY, s);
        applyDueSalaries();
        try { if (typeof addChangelog === 'function') addChangelog('ثبت', 'تغییر معاش', { name: e.name, old: old, amount: amount }, 'تغییرِ معاشِ ' + e.name + ' از ' + fmt(old) + ' به ' + fmt(amount) + ' (اجرا: ' + date + ')'); } catch (x) {}
        toast('تغییرِ معاش ثبت شد.');
        $('apb-newsal').value = ''; $('apb-salreason').value = '';
        empInfo(); salRender();
        try { if (typeof loadEmployeesList === 'function') loadEmployeesList(); } catch (x) {}
    }
    // حاضری
    function resetAtt() {
        var e = selEmp(); if (!e) return;
        var c = cfgOf(e);
        $('apb-attdate').value = jToday(); $('apb-in').value = c.start; $('apb-out').value = c.end; $('apb-attreason').value = '';
        $('apb-cstart').value = c.start; $('apb-cend').value = c.end; $('apb-cdays').value = c.days; $('apb-cdeduct').value = c.deduct ? '1' : '0';
        EO.editing = false; EO.source = 'دستی'; $('apb-edithint').style.display = 'none';
        EO.status = 'present'; document.querySelectorAll('#apx-emp-ops [data-seg="st"] button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-v') === 'present'); });
        attShow();
    }
    function attShow() {
        $('apb-present').style.display = EO.status === 'present' ? 'grid' : 'none';
        $('apb-absent').style.display = EO.status === 'absent' ? 'flex' : 'none';
        $('apb-leave').style.display = EO.status === 'leave' ? 'block' : 'none';
        attRender();
    }
    function calc() {
        var e = selEmp(); if (!e) return { error: 'کارمند را انتخاب کنید.' };
        var c = cfgOf(e), date = jNorm($('apb-attdate').value), salary = salaryAt(e, date || jToday());
        var start = minutes(c.start), end = minutes(c.end), shift = end - start, day = salary / c.days;
        var o = { e: e, c: c, date: date, salary: salary, shift: shift, day: day, work: 0, late: 0, early: 0, extra: 0, missing: 0, deduction: 0, error: '' };
        if (!(shift > 0)) { o.error = 'وقتِ کاریِ قرارداد معتبر نیست.'; return o; }
        if (EO.status === 'present') {
            var a = minutes($('apb-in').value), b = minutes($('apb-out').value);
            if (!isFinite(a) || !isFinite(b) || b <= a) o.error = 'ساعتِ ورود و خروج معتبر نیست.';
            else { o.work = b - a; o.late = Math.min(shift, Math.max(0, a - start)); o.early = Math.min(shift, Math.max(0, end - b)); o.missing = shift - Math.max(0, Math.min(end, b) - Math.max(start, a)); o.extra = Math.max(0, b - Math.max(end, a)); }
        } else if (EO.status === 'absent') {
            o.missing = $('apb-abstype').value === 'full' ? shift : num($('apb-abshours').value) * 60;
            if (!(o.missing > 0) || o.missing > shift) o.error = 'مدتِ غیرحاضری باید بیشتر از صفر و در حدِ ساعاتِ قرارداد باشد.';
        } else if ($('apb-leavetype').value === 'unpaid') o.missing = shift;
        o.deduction = o.error ? 0 : r2(EO.status === 'leave' && $('apb-leavetype').value === 'unpaid' ? day : (c.deduct ? day * o.missing / shift : 0));
        return o;
    }
    function attRender() {
        var o = calc(); if (!o.e) return;
        $('apb-hoursf').style.display = $('apb-abstype').value === 'hours' ? 'block' : 'none';
        $('apb-shift').textContent = o.c.start + ' – ' + o.c.end;
        $('apb-basis').textContent = o.c.days + ' روز / ' + money(r2(o.day), o.e);
        $('apb-policy').textContent = o.c.deduct ? 'به تناسبِ ساعاتِ غیرحاضری' : 'بدونِ کسرِ غیابت';
        $('apb-work').textContent = EO.status === 'present' ? dur(o.work) + ' / ' + dur(o.late) : '—';
        $('apb-other').textContent = EO.status === 'present' ? dur(o.early) + ' / ' + dur(o.extra) : '—';
        $('apb-ded').textContent = money(o.deduction, o.e);
        $('apb-calcnote').textContent = o.error || 'کسر بر اساسِ معاشِ مؤثر در تاریخِ حاضری است؛ اضافه‌کاری فقط به‌صورتِ ساعات ثبت می‌شود، نه مبلغِ قابلِ پرداخت.';
        err('apb-atterr', '');
    }
    function attSave() {
        var o = calc(), reason = $('apb-attreason').value.trim(), m = o.error;
        if (!m && (!jValid(o.date) || o.date > jToday())) m = 'تاریخِ حاضری باید معتبر و حداکثر امروز باشد.';
        var month = o.date ? attRead(o.date) : null;
        var prev = month ? month.rows.filter(function (r) { return String(r.emp) === String(o.e.id) && r.date === o.date; })[0] : null;
        if (!m && prev && !EO.editing) m = 'حاضریِ این کارمند در این تاریخ ثبت شده است؛ از روزنامچه اصلاح کنید.';
        if (!m && EO.editing && EO.editKey !== String(o.e.id) + '|' + o.date) m = 'در اصلاح، کارمند و تاریخِ رکورد را تغییر ندهید.';
        if (!m && EO.editing && !reason) m = 'دلیلِ اصلاح را وارد کنید.';
        if (m) { err('apb-atterr', m); return; }
        var rec = { emp: String(o.e.id), date: o.date, status: EO.status, source: EO.editing ? 'اصلاحِ دستی' : EO.source, in: EO.status === 'present' ? $('apb-in').value : '', out: EO.status === 'present' ? $('apb-out').value : '',
            absenceType: $('apb-abstype').value, absHours: $('apb-abshours').value, leaveType: $('apb-leavetype').value, deduction: o.deduction, salary: o.salary, cur: empCur(o.e),
            work: o.work, late: o.late, early: o.early, extra: o.extra, missing: o.missing, reason: reason, stamp: stamp() };
        if (prev) { month.audit.push(Object.assign({}, prev, { replaced: rec.stamp })); month.rows = month.rows.filter(function (r) { return r !== prev; }); }
        month.rows.push(rec);
        wr(attKey(o.date), month);
        toast('حاضری ثبت شد؛ کسرِ معاش برای محاسبهٔ بعدی ذخیره گردید.');
        EO.editing = false; $('apb-edithint').style.display = 'none'; $('apb-attreason').value = '';
        devRender();
    }
    function cfgSave() {
        var e = selEmp(); if (!e) return;
        var st = $('apb-cstart').value, en_ = $('apb-cend').value, days = num($('apb-cdays').value);
        if (!(minutes(en_) > minutes(st)) || !(days >= 1 && days <= 31)) { err('apb-atterr', 'وقتِ کار یا روزهای مبنا معتبر نیست.'); return; }
        var s = hr(); s.cfg[String(e.id)] = { start: st, end: en_, days: days, deduct: $('apb-cdeduct').value === '1' };
        wr(HKEY, s); toast('قراردادِ کاریِ کارمند ذخیره شد.'); attRender();
    }
    function openRecord(r, src) {
        empPage('attendance');
        EO.mode = 'manual'; $('apb-manual').style.display = 'flex'; $('apb-device').style.display = 'none';
        document.querySelectorAll('#apx-emp-ops [data-seg="mode"] button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-v') === 'manual'); });
        EO.emp = String(r.emp); $('apb-emp').value = EO.emp; empInfo();
        $('apb-attdate').value = r.date; $('apb-in').value = r.in || ''; $('apb-out').value = r.out || '';
        $('apb-abstype').value = r.absenceType || 'full'; $('apb-abshours').value = r.absHours || 2; $('apb-leavetype').value = r.leaveType || 'paid';
        $('apb-attreason').value = '';
        EO.source = src === 'edit' ? 'دستی' : src; EO.editing = src === 'edit'; EO.editKey = String(r.emp) + '|' + r.date;
        $('apb-edithint').style.display = EO.editing ? 'block' : 'none';
        EO.status = r.status || 'present';
        document.querySelectorAll('#apx-emp-ops [data-seg="st"] button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-v') === EO.status); });
        attShow();
    }
    // دستگاه
    function devMap() {
        var s = hr();
        $('apb-devmap').innerHTML = employees().map(function (e) {
            var v = s.devmap[String(e.id)] != null ? s.devmap[String(e.id)] : String(e.id);
            return '<span>' + esc(e.name) + '</span><input data-emp="' + esc(e.id) + '" value="' + esc(v) + '" inputmode="numeric" aria-label="شمارهٔ ' + esc(e.name) + ' در دستگاه">';
        }).join('') || '<span class="apb-hint">کارمندی ثبت نشده است.</span>';
        devRender();
    }
    function mapSave() {
        var s = hr(), seen = {}, dup = '';
        $('apb-devmap').querySelectorAll('input[data-emp]').forEach(function (i) { var v = en(i.value).trim(); if (v) { if (seen[v]) dup = v; seen[v] = 1; } s.devmap[i.getAttribute('data-emp')] = v; });
        if (dup) { err('apb-deverr', 'شمارهٔ «' + dup + '» برای دو کارمند تکرار شده است.'); return; }
        wr(HKEY, s); err('apb-deverr', ''); toast('شماره‌های دستگاه ذخیره شد.');
        if (EO.lastText) parseDevice(EO.lastText);
    }
    function empByDevice(code) {
        var s = hr(), c = en(code).trim().replace(/^0+(?=\d)/, '');
        var hit = employees().filter(function (e) { var v = s.devmap[String(e.id)] != null ? s.devmap[String(e.id)] : String(e.id); return en(v).trim().replace(/^0+(?=\d)/, '') === c; })[0];
        return hit || null;
    }
    // CSV: employee_id,date,time,direction  یا  attlog (ZKTeco): «ID<TAB>YYYY-MM-DD HH:MM:SS<TAB>verify<TAB>state…»
    function parseDevice(text) {
        EO.lastText = text;
        var lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/), map = {}, bad = 0, unknown = {};
        lines.forEach(function (ln) {
            var L = String(ln).replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).trim(); if (!L) return;
            if (/^employee_id\s*,/i.test(L)) return;
            var id, date, time, dir = '';
            var mC = L.split(',').map(function (x) { return x.trim().replace(/^"|"$/g, ''); });
            if (mC.length >= 3 && /\d/.test(mC[0]) && /\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/.test(mC[1])) { id = mC[0]; date = mC[1]; time = mC[2]; dir = (mC[3] || '').toUpperCase(); }
            else {
                var m = L.match(/^(\S+)\s+(\d{4}[-\/]\d{1,2}[-\/]\d{1,2})\s+(\d{1,2}:\d{2})(?::\d{2})?(?:\s+(\d+))?(?:\s+(\d+))?/);
                if (!m) { bad++; return; }
                id = m[1]; date = m[2]; time = m[3]; var stt = m[5]; dir = stt === '0' ? 'IN' : stt === '1' ? 'OUT' : '';
            }
            var p = date.replace(/\//g, '-').split('-'), y = +p[0];
            var jd = y < 1700 ? jNorm(date) : g2j(p[0] + '-' + pad(p[1]) + '-' + pad(p[2]));
            if (!jValid(jd) || !isFinite(minutes(time.slice(0, 5)))) { bad++; return; }
            var e = empByDevice(id); if (!e) { unknown[id] = 1; return; }
            var key = e.id + '|' + jd;
            if (!map[key]) map[key] = { emp: String(e.id), date: jd, ev: {} };
            var t5 = time.length === 4 ? '0' + time : time.slice(0, 5);
            map[key].ev[t5 + '|' + dir] = { time: t5, dir: dir };
        });
        EO.groups = Object.keys(map).map(function (k) {
            var g = map[k], ev = Object.keys(g.ev).map(function (x) { return g.ev[x]; }).sort(function (a, b) { return a.time < b.time ? -1 : 1; });
            var ins = ev.filter(function (x) { return x.dir === 'IN'; }), outs = ev.filter(function (x) { return x.dir === 'OUT'; });
            var tin = ins.length ? ins[0].time : (ev.length ? ev[0].time : ''), tout = outs.length ? outs[outs.length - 1].time : (ev.length > 1 ? ev[ev.length - 1].time : '');
            var valid = !!(tin && tout && tin < tout);
            return { emp: g.emp, date: g.date, events: ev, in: tin, out: tout, valid: valid };
        }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
        var notes = [];
        if (bad) notes.push(bad + ' سطرِ نامعتبر نادیده گرفته شد.');
        var uk = Object.keys(unknown); if (uk.length) notes.push('شماره‌های بی‌کارمند در دستگاه: ' + uk.join('، ') + ' — شمارهٔ کارمندان را در بخشِ پایین تنظیم کنید.');
        err('apb-deverr', notes.join(' '));
        devRender();
    }
    function devRender() {
        var el = $('apb-devrecs'); if (!el) return;
        if (!EO.groups.length) { el.className = 'apb-empty'; el.textContent = 'هنوز اطلاعاتی دریافت نشده است.'; return; }
        var all = attAll().rows;
        el.className = ''; el.style.display = 'flex'; el.style.flexDirection = 'column'; el.style.gap = '8px';
        el.innerHTML = EO.groups.map(function (g, i) {
            var e = empById(g.emp), done = all.some(function (r) { return String(r.emp) === g.emp && r.date === g.date; });
            return '<div class="apb-rec"><div class="top"><b>' + esc(e ? e.name : g.emp) + '</b><span class="apb-tag">' + (done ? 'ثبت شده' : g.valid ? 'آمادهٔ بررسی' : 'ناقص / نیازمندِ بررسی') + '</span></div>' +
                '<div class="apb-hint">' + esc(g.date) + ' · ورود / خروج: <b dir="ltr">' + esc(g.in || '—') + ' / ' + esc(g.out || '—') + '</b></div>' +
                '<div class="apb-hint">' + g.events.map(function (x) { return esc(x.time + ' ' + (x.dir === 'IN' ? 'ورود' : x.dir === 'OUT' ? 'خروج' : 'ثبت')); }).join(' | ') + '</div>' +
                (done ? '' : '<div><button type="button" class="apb-ghost" data-review="' + i + '">بررسی و ثبتِ حاضری</button></div>') + '</div>';
        }).join('');
        el.querySelectorAll('[data-review]').forEach(function (b) { b.addEventListener('click', function () { var g = EO.groups[+b.getAttribute('data-review')]; openRecord({ emp: g.emp, date: g.date, in: g.in, out: g.out, status: 'present' }, 'دستگاهِ اثرِ انگشت'); }); });
    }
    function devFile(e) {
        var f = e.target.files && e.target.files[0]; if (!f) return;
        if (f.size > 5000000) { err('apb-deverr', 'فایل بیش از حد بزرگ است.'); e.target.value = ''; return; }
        var rdr = new FileReader();
        rdr.onload = function () { try { parseDevice(String(rdr.result || '')); } catch (x) { err('apb-deverr', x.message); } };
        rdr.readAsText(f); e.target.value = '';
    }
    function devSample() {
        var d = new Date(), iso = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
        var ids = employees().slice(0, 3).map(function (x) { var v = hr().devmap[String(x.id)]; return v != null && v !== '' ? v : String(x.id); });
        if (!ids.length) ids = ['101'];
        var t = 'employee_id,date,time,direction\n' + ids.map(function (id) { return id + ',' + iso + ',08:05,IN\n' + id + ',' + iso + ',16:00,OUT'; }).join('\n') + '\n';
        try {
            var url = URL.createObjectURL(new Blob(['﻿' + t], { type: 'text/csv' })), a = document.createElement('a');
            a.href = url; a.download = 'APEX-Fingerprint-Sample.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        } catch (x) {}
    }
    // روزنامچه
    function histRender() {
        var el = $('apb-hrecs'), e = selEmp(); if (!el) return;
        if (EO.hist === 'salary') {
            var rows = hr().salary.filter(function (r) { return !e || String(r.emp) === String(e.id); }).slice().reverse();
            el.innerHTML = rows.length ? rows.map(function (r) {
                var em = empById(r.emp);
                return '<div class="apb-rec"><div class="top"><b>' + esc(em ? em.name : r.emp) + '</b><span class="apb-tag">' + (r.date > jToday() ? 'در انتظارِ اجرا' : 'اجرا شده') + '</span></div>' +
                    '<div class="apb-hint">تاریخِ اجرا: ' + esc(r.date) + '</div>' + line('معاشِ قبلی', fmt(r.old) + ' ' + (r.cur || base())) + line('معاشِ جدید', fmt(r.amount) + ' ' + (r.cur || base())) +
                    '<div>' + esc(r.reason) + '</div><small class="apb-hint">زمانِ ثبت: ' + esc(r.stamp) + '</small></div>';
            }).join('') : '<div class="apb-empty">هنوز تغییرِ معاش ثبت نشده است.</div>';
        } else {
            var A = attAll(), LB = { present: 'حاضر', absent: 'غیرحاضر', leave: 'رخصتی' };
            var list = A.rows.filter(function (r) { return !e || String(r.emp) === String(e.id); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
            var tot = {}; list.forEach(function (r) { var k = r.date.slice(0, 7); tot[k] = (tot[k] || 0) + num(r.deduction); });
            el.innerHTML = (Object.keys(tot).length ? '<div class="apb-sum">' + Object.keys(tot).sort().reverse().map(function (k) { return line('مجموعِ کسرِ پیشنهادیِ ماهِ ' + k, fmt(tot[k]) + ' ' + empCur(e)); }).join('') + '</div>' : '') +
                (list.length ? list.map(function (r, i) {
                    var em = empById(r.emp), vers = A.audit.filter(function (x) { return String(x.emp) === String(r.emp) && x.date === r.date; });
                    return '<div class="apb-rec"><div class="top"><b>' + esc(em ? em.name : r.emp) + '</b><span class="apb-tag">' + LB[r.status] + '</span></div>' +
                        '<div class="apb-hint">' + esc(r.date) + ' · ' + esc(r.source || 'دستی') + '</div>' +
                        (r.status === 'present' ? line('ورود / خروج', r.in + ' / ' + r.out) : '') + line('کسرِ معاش', fmt(r.deduction) + ' ' + (r.cur || base()), 'apb-neg') +
                        (r.reason ? '<div>' + esc(r.reason) + '</div>' : '') + '<small class="apb-hint">زمانِ ثبت: ' + esc(r.stamp) + '</small>' +
                        (vers.length ? '<details><summary class="apb-hint">تاریخچهٔ اصلاحات (' + vers.length + ')</summary>' + vers.map(function (x) { return '<div class="apb-hint">' + LB[x.status] + ' · ' + fmt(x.deduction) + ' · ' + esc(x.reason || 'بدونِ توضیح') + ' · ' + esc(x.stamp) + '</div>'; }).join('') + '</details>' : '') +
                        '<div><button type="button" class="apb-ghost" data-edit="' + i + '">اصلاحِ رکورد</button></div></div>';
                }).join('') : '<div class="apb-empty">هنوز حاضری ثبت نشده است.</div>');
            el.querySelectorAll('[data-edit]').forEach(function (b) { b.addEventListener('click', function () { openRecord(list[+b.getAttribute('data-edit')], 'edit'); }); });
        }
    }
    // ⋮ کارت‌های کارمند → گزینه‌های تازه
    function decorateEmployees() {
        document.querySelectorAll('#employees-table .person-row-menu').forEach(function (menu) {
            if (menu.querySelector('[data-apb]')) return;
            var ed = menu.querySelector('button[onclick*="editEmployee("]'); if (!ed) return;
            var m = (ed.getAttribute('onclick') || '').match(/editEmployee\(\s*['"]?([^'")]+)/); if (!m) return;
            var id = m[1];
            [['salary', 'fa-money-bill-trend-up', 'تغییرِ معاش'], ['attendance', 'fa-user-check', 'حاضری و غیرحاضری'], ['history', 'fa-clock-rotate-left', 'روزنامچه']].forEach(function (o) {
                var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-apb', o[0]);
                b.innerHTML = '<i class="fas ' + o[1] + '"></i> ' + o[2];
                b.addEventListener('click', function (e) { e.stopPropagation(); try { menu.classList.remove('open', 'show'); } catch (_) {} openEmpOps(id, o[0]); });
                menu.insertBefore(b, ed);
            });
        });
    }
    function wrapEmpList() {
        var o = window.loadEmployeesList;
        if (typeof o !== 'function' || o.__apb) return typeof o === 'function';
        var w = function () { var r = o.apply(this, arguments); try { decorateEmployees(); } catch (e) {} return r; };
        Object.keys(o).forEach(function (k) { try { w[k] = o[k]; } catch (e) {} });
        w.__apb = true; window.loadEmployeesList = w;
        return true;
    }

    // پنجره‌های جداگانهٔ دسکتاپ (همان سازوکارِ فورمِ ثبتِ کارمند/شخص)
    function wrapDlg() {
        var o = window._apexDlgIds;
        if (typeof o !== 'function') return false;
        if (o.__apb) return true;
        var w = function () {
            var r = o.apply(this, arguments) || {};
            if (Array.isArray(r)) return r.concat(['apx-partner-form', 'apx-emp-ops']);   // نسخهٔ پمپ: فهرست
            r['apx-partner-form'] = 1; r['apx-emp-ops'] = 1; return r;                    // نسخهٔ فروشگاه: نقشه
        };
        w.__apb = true; window._apexDlgIds = w;
        return true;
    }
    function boot() {
        wrapDlg();
        var ok = installTab() & wrapEmpList();
        try { decorateEmployees(); } catch (e) {}
        return !!ok;
    }
    function start() {
        if (!boot()) { var i = 0, t = setInterval(function () { if (boot() || ++i > 80) clearInterval(t); }, 400); }
        setTimeout(function () { try { applyDueSalaries(); } catch (e) {} }, 4000);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    window.apexPartners = { open: openPartners, register: openRegister, tx: openTx, history: openHistory, state: pState, edit: openEdit, del: delPartner };
    window.apexEmpOps = { open: openEmpOps, parse: parseDevice, salaryAt: function (id, d) { var e = empById(id); return e ? salaryAt(e, d || jToday()) : null; }, applyDue: applyDueSalaries };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.8) «اصلاحِ تبادلاتِ قبلی» — قاعدهٔ «آمد/رفت»
//  تبادله‌هایی که پیش از 2.1.8 ثبت شده و اثرشان با قاعدهٔ «آمد = واردِ مقصد، رفت = خارج از مبدأ»
//  نمی‌خواند (داخلِ خزانه، خزانه→خزانه، داخلِ حسابِ شخص، شخص→شخص) در «لیست تبادلات» با یک نوار نشان
//  داده می‌شوند. کاربر فهرستِ «اکنون → پس از اصلاح» را می‌بیند و فقط مواردی که خودش انتخاب و تأیید کند اصلاح می‌شوند؛
//  اصلاح همان «ویرایش و ثبتِ دوباره» است (اثرِ قبلی کامل برداشته و با قاعدهٔ درست ثبت می‌شود).
//  تبادله‌های خزانه↔شخص دست نمی‌خورند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx218fx) return; window.__apx218fx = true;
    var isPump = function () { return typeof _fxSave === 'function'; };
    var num = function (v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; };
    var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    var fmt = function (v) { try { return (typeof formatNumber === 'function') ? formatNumber(Math.round(v * 100) / 100) : String(Math.round(v * 100) / 100); } catch (e) { return String(v); } };
    var curL = function (c) { try { return (typeof getCurrencyLabel === 'function') ? getCurrencyLabel(c) : c; } catch (e) { return c; } };
    var nameOf = function (k, id) {
        try {
            var L = k === 'cashbox' ? ((db.getCashboxes && db.getCashboxes()) || []) : ((db.getPersons && db.getPersons()) || []);
            var x = L.find(function (q) { return String(q.id) === String(id); }); return x ? (x.name || '') : '';
        } catch (e) { return ''; }
    };
    // رکوردهای تازه (غیرِ legacy) به یک شکلِ واحد
    function records() {
        var out = [];
        try {
            (_fxCollect() || []).forEach(function (r) {
                if (!r || r.legacy) return;
                if (isPump()) {
                    if (!r.fxId || !r.srcKind || !r.srcId) return;
                    var dk = (r.dstKind === 'cashbox' || r.dstKind === 'person') && r.dstId ? r.dstKind : null;
                    out.push({ id: String(r.fxId), raw: r, srcK: r.srcKind, srcId: String(r.srcId), dstK: dk, dstId: dk ? String(r.dstId) : '',
                        aCur: r.fromCur, A: num(r.amtA), bCur: r.toCur, B: num(r.amtB), date: r.date || '', created: r.created || '',
                        rate: r.rate, op: r.op, notes: r.notes || '', flow: r.flow || 0 });
                } else {
                    if (!r.id || String(r.id).indexOf('fx_') !== 0 || !r.src || !r.a || !r.b) return;
                    var d = (r.dst && r.dst.k && r.dst.id != null) ? r.dst : null;
                    out.push({ id: String(r.id), raw: r, srcK: r.src.k, srcId: String(r.src.id), dstK: d ? d.k : null, dstId: d ? String(d.id) : '',
                        aCur: r.a.cur, A: num(r.a.amt), bCur: r.b.cur, B: num(r.b.amt), date: r.date || '', created: r.createdAt || '',
                        rate: r.rate, op: r.op, notes: r.notes || '', flow: r.flow || 0 });
                }
            });
        } catch (e) {}
        return out.filter(function (x) { return x.A > 0 && x.B > 0 && x.aCur && x.bCur && (!x.dstK || x.dstK === x.srcK); });
    }
    // اثرِ درست با قاعدهٔ «آمد/رفت» (خزانه: ورود+ ، شخص: باقیدار+): «آمد» واردِ مقصد (یا همان مبدأ)، «رفت» خارج از مبدأ
    function expected(x) {
        var dId = x.dstK ? x.dstId : x.srcId, box = (x.srcK === 'cashbox');
        return [{ k: x.srcK, id: x.srcId, cur: x.bCur, amt: box ? -x.B : +x.B }, { k: x.srcK, id: dId, cur: x.aCur, amt: box ? +x.A : -x.A }];
    }
    function actual(x) {
        try { return isPump() ? (_fxEffects(x.raw) || []) : (_fxEffects(x.id, null) || []); } catch (e) { return []; }
    }
    function sum(list) {
        var m = {};
        list.forEach(function (e) { var k = e.k + '|' + String(e.id) + '|' + e.cur; m[k] = (m[k] || 0) + num(e.amt); });
        Object.keys(m).forEach(function (k) { if (Math.abs(m[k]) < 0.005) delete m[k]; });
        return m;
    }
    function same(a, b) {
        var ka = Object.keys(a), kb = Object.keys(b);
        if (ka.length !== kb.length) return false;
        return ka.every(function (k) { return b[k] != null && Math.abs(a[k] - b[k]) < 0.01; });
    }
    function pending() {
        var out = [];
        records().forEach(function (x) {
            var act = actual(x); if (!act.length) return;   // سندهایش روی این دستگاه نیست
            var e = expected(x);
            if (!same(sum(act), sum(e))) out.push({ x: x, before: act, after: e });
        });
        return out;
    }
    function effTxt(list) {
        return list.map(function (e) {
            var a = num(e.amt), nm = nameOf(e.k, e.id) || (e.k === 'cashbox' ? 'خزانه' : 'شخص');
            if (e.k === 'cashbox') return esc(nm) + ': ' + (a >= 0 ? 'ورود ' : 'خروج ') + fmt(Math.abs(a)) + ' ' + esc(curL(e.cur));
            return esc(nm) + ': ' + (a >= 0 ? 'باقیدار ' : 'طلبکار ') + fmt(Math.abs(a)) + ' ' + esc(curL(e.cur));
        }).join('<br>');
    }
    function applyOne(x) {
        if (isPump()) {
            var f = { srcKind: x.srcK, srcId: x.srcId, dstKind: x.dstK || 'none', dstId: x.dstK ? x.dstId : '',
                fromCur: x.aCur, toCur: x.bCur, amtA: x.A, amtB: x.B, rate: num(x.rate), op: x.op || 'mul', date: x.date, notes: x.notes };
            return !!_fxApplyRecord(f, { id: x.id, rec: x.raw, createdAt: x.created || '' }, true);
        }
        var g = { src: { k: x.srcK, id: x.srcId, name: nameOf(x.srcK, x.srcId) },
            dst: x.dstK ? { k: x.dstK, id: x.dstId, name: nameOf(x.dstK, x.dstId) } : null,
            a: { amt: x.A, cur: x.aCur }, b: { amt: x.B, cur: x.bCur }, rate: num(x.rate), op: x.op || 'multiply', date: x.date, notes: x.notes };
        return !!_fxApplyRecord(g, { id: x.id, rec: null, createdAt: x.created || null }, true);
    }
    function refresh() {
        try { if (isPump()) { if (typeof _fxRefreshAll === 'function') _fxRefreshAll(); if (typeof fxRender === 'function') fxRender(); }
              else { if (typeof loadFxList === 'function') loadFxList(); if (typeof loadCashboxes === 'function') loadCashboxes(); if (typeof loadPersonsList === 'function') loadPersonsList(); if (typeof finUpdateCashTotals === 'function') finUpdateCashTotals(); } } catch (e) {}
    }
    function fixAll(ids) {
        var P = pending(), ok = 0, bad = 0;
        if (Array.isArray(ids)) P = P.filter(function (p) { return ids.indexOf(p.x.id) >= 0; });
        if (!P.length) return;
        P.forEach(function (p) { try { if (applyOne(p.x)) ok++; else bad++; } catch (e) { bad++; console.error('fx fix:', e); } });
        try { if (typeof addChangelog === 'function') addChangelog('ویرایش', 'تبادله ارز', { fixed: ok, failed: bad, rule: 'آمد/رفت 2.1.8' }, 'اصلاحِ ' + ok + ' تبادلهٔ قبلی با قاعدهٔ «آمد/رفت»'); } catch (e) {}
        close(); refresh();
        try { showMessage(bad ? 'توجه' : 'موفقیت', ok + ' تبادله اصلاح شد' + (bad ? ('؛ ' + bad + ' تبادله اصلاح نشد (سندِ آن روی این دستگاه کامل نیست).') : '.')); } catch (e) {}
    }
    function close() { var o = document.getElementById('apx-fxfix'); if (o) o.remove(); }
    function open() {
        close();
        var P = pending();
        var rows = P.map(function (p) {
            var x = p.x;
            var sides = esc(nameOf(x.srcK, x.srcId) || '—') + (x.dstK ? (' ← ' + esc(nameOf(x.dstK, x.dstId) || '—')) : '');
            return '<div class="apx-fxfix-row"><div class="apx-fxfix-h"><label><input type="checkbox" class="apx-fxfix-ck" value="' + esc(x.id) + '"> <b>' + sides + '</b></label><span>' + esc(x.date) + '</span></div>' +
                '<div class="apx-fxfix-amt">آمد ' + fmt(x.A) + ' ' + esc(curL(x.aCur)) + ' — رفت ' + fmt(x.B) + ' ' + esc(curL(x.bCur)) + '</div>' +
                '<div class="apx-fxfix-cmp"><div><small>اکنون</small>' + effTxt(p.before) + '</div><div><small>پس از اصلاح</small>' + effTxt(p.after) + '</div></div></div>';
        }).join('');
        var o = document.createElement('div'); o.id = 'apx-fxfix';
        o.innerHTML = '<div class="apx-fxfix-card" role="dialog" aria-modal="true">' +
            '<div class="apx-fxfix-top"><b>اصلاحِ تبادلاتِ قبلی (' + P.length + ')</b><button type="button" class="apx-fxfix-x" aria-label="بستن">&times;</button></div>' +
            '<p class="apx-fxfix-note">این تبادله‌ها با قاعدهٔ «آمد = واردِ مقصد، رفت = خارج از مبدأ» ثبت نشده‌اند. هر کدام را که می‌خواهید اصلاح شود انتخاب کنید؛ اثرِ قبلیِ آن برداشته و با همان مبالغ، تاریخ و یادداشت دوباره ثبت می‌شود. مواردِ انتخاب‌نشده و معاملاتِ دیگر دست نمی‌خورند.</p>' +
            '<div class="apx-fxfix-list">' + (rows || '<p>موردی برای اصلاح نیست.</p>') + '</div>' +
            '<div class="apx-fxfix-btns"><button type="button" class="apx-fxfix-ok" disabled>اصلاحِ انتخاب‌شده‌ها</button><button type="button" class="apx-fxfix-all"' + (P.length ? '' : ' disabled') + '>انتخابِ همه</button><button type="button" class="apx-fxfix-cancel">بستن</button></div></div>';
        document.body.appendChild(o);
        o.querySelector('.apx-fxfix-x').onclick = close;
        o.querySelector('.apx-fxfix-cancel').onclick = close;
        o.addEventListener('click', function (e) { if (e.target === o) close(); });
        var sel = function () { return [].map.call(o.querySelectorAll('.apx-fxfix-ck:checked'), function (c) { return c.value; }); };
        var okBtn = o.querySelector('.apx-fxfix-ok');
        var upd = function () { var n = sel().length; okBtn.disabled = !n; okBtn.textContent = n ? ('اصلاحِ ' + n + ' مورد') : 'اصلاحِ انتخاب‌شده‌ها'; };
        [].forEach.call(o.querySelectorAll('.apx-fxfix-ck'), function (c) { c.onchange = upd; });
        o.querySelector('.apx-fxfix-all').onclick = function () { [].forEach.call(o.querySelectorAll('.apx-fxfix-ck'), function (c) { c.checked = true; }); upd(); };
        okBtn.onclick = function () {
            var ids = sel(); if (!ids.length) return;
            var msg = ids.length + ' تبادله با قاعدهٔ «آمد/رفت» دوباره ثبت می‌شود. ادامه می‌دهید؟';
            var go = function () { fixAll(ids); };
            if (typeof showStyledConfirm === 'function') showStyledConfirm('اصلاحِ تبادلات', msg, go);
            else if (confirm(msg)) go();
        };
    }
    function banner() {
        var sec = document.getElementById('fx-list'); if (!sec) return;
        var n = 0; try { n = pending().length; } catch (e) { n = 0; }
        var b = document.getElementById('apx-fxfix-bar');
        if (!n) { if (b) b.remove(); return; }
        if (!b) {
            b = document.createElement('div'); b.id = 'apx-fxfix-bar';
            var head = sec.querySelector('.list-header-filter');
            if (head && head.nextSibling) sec.insertBefore(b, head.nextSibling); else sec.appendChild(b);
        }
        b.innerHTML = '<i class="fas fa-triangle-exclamation"></i><span>' + n + ' تبادلهٔ قبلی با قاعدهٔ «آمد/رفت» هم‌خوان نیست.</span><button type="button">بررسی و اصلاح</button>';
        b.querySelector('button').onclick = open;
    }
    window.apexFxFixPending = function () { try { return pending().map(function (p) { return { id: p.x.id, before: p.before, after: p.after }; }); } catch (e) { return []; } };
    window.apexFxFixOpen = open;
    window.apexFxFixAll = fixAll;
    function wrap() {
        var name = isPump() ? 'fxRender' : 'loadFxList';
        var fn = window[name];
        if (typeof fn !== 'function' || fn.__apx218) return !!(fn && fn.__apx218);
        var w = function () { var r = fn.apply(this, arguments); try { banner(); } catch (e) {} return r; };
        w.__apx218 = true; window[name] = w;
        return true;
    }
    if (!wrap()) { var t = 0, iv = setInterval(function () { if (wrap() || ++t > 40) clearInterval(iv); }, 500); }
    var css = document.createElement('style'); css.id = 'apex-218-fxfix-css';
    css.textContent =
        '#apx-fxfix-bar{display:flex;align-items:center;gap:10px;margin:8px clamp(0px,1.6vw,28px);padding:10px 14px;border-radius:12px;' +
        'background:rgba(255,133,47,.12);border:1px solid rgba(255,133,47,.45);color:var(--text-main,#1e293b);font-size:14px}' +
        '#apx-fxfix-bar i{color:#FF852F}#apx-fxfix-bar span{flex:1}' +
        '#apx-fxfix-bar button,.apx-fxfix-ok{background:#FF852F;color:#11120F;border:0;border-radius:10px;padding:8px 14px;font-weight:700;cursor:pointer;font-family:inherit}' +
        '#apx-fxfix{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:12px}' +
        '.apx-fxfix-card{direction:rtl;background:var(--bg-surface,#fff);color:var(--text-main,#1e293b);border-radius:16px;width:min(640px,100%);max-height:90vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
        '.apx-fxfix-top{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid var(--border-color,#e2e8f0)}' +
        '.apx-fxfix-x{background:none;border:0;font-size:24px;color:inherit;cursor:pointer}' +
        '.apx-fxfix-note{margin:10px 16px;font-size:13px;color:var(--text-muted,#64748b);line-height:1.8}' +
        '.apx-fxfix-list{overflow:auto;padding:0 16px;flex:1}' +
        '.apx-fxfix-row{border:1px solid var(--border-color,#e2e8f0);border-radius:12px;padding:10px 12px;margin-bottom:10px}' +
        '.apx-fxfix-h{display:flex;justify-content:space-between;gap:8px;font-size:14px}.apx-fxfix-h span{color:var(--text-muted,#64748b);font-size:12px}' +
        '.apx-fxfix-amt{margin:6px 0;font-size:13px}' +
        '.apx-fxfix-cmp{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12.5px;line-height:1.8}' +
        '.apx-fxfix-cmp>div{background:var(--bg-body,#f8fafc);border-radius:10px;padding:6px 8px}.apx-fxfix-cmp small{display:block;color:var(--text-muted,#64748b)}' +
        '.apx-fxfix-btns{display:flex;gap:8px;padding:12px 16px;border-top:1px solid var(--border-color,#e2e8f0)}' +
        '.apx-fxfix-cancel{background:transparent;border:1px solid var(--border-color,#cbd5e1);color:inherit;border-radius:10px;padding:8px 14px;cursor:pointer;font-family:inherit}' +
        '.apx-fxfix-ok[disabled],.apx-fxfix-all[disabled]{opacity:.5;cursor:default}' +
        '.apx-fxfix-all{background:transparent;border:1px solid #FF852F;color:inherit;border-radius:10px;padding:8px 14px;cursor:pointer;font-family:inherit}' +
        '.apx-fxfix-h label{display:flex;align-items:center;gap:6px;cursor:pointer}.apx-fxfix-ck{width:18px;height:18px;accent-color:#FF852F}';
    (document.head || document.documentElement).appendChild(css);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.8) سبک‌سازیِ اجرا — بدونِ تغییر در داده، منطق یا خروجی
//  • Intl.NumberFormat / Intl.DateTimeFormat: ساختنِ دوبارهٔ فرمت‌کننده برای هر عدد پرهزینه است (در
//    رسمِ داشبورد و لیست‌ها هزاران بار). نمونه‌های یکسان (همان locale و همان تنظیمات) یک‌بار ساخته و
//    دوباره به‌کار می‌روند؛ خروجی دقیقاً همان است.
//  • نمودارها بدونِ انیمیشن رسم می‌شوند (همان نمودار، بی‌درنگ؛ بارِ CPU در دستگاه‌های ضعیف کم می‌شود).
//  • تبدیلِ ارقام (فارسی/انگلیسی) فقط روی بخشِ نمایان انجام می‌شود و با نمایان‌شدنِ هر بخش، پیش از رسم
//    دوباره اجرا می‌شود (در script.js).
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (typeof window === 'undefined' || window.__apx218perf) return;
    window.__apx218perf = true;
    // ── ۱) فرمت‌کننده‌های Intl ──
    function cacheCtor(name) {
        try {
            var Orig = Intl[name];
            if (typeof Orig !== 'function' || Orig.__apxCached) return;
            var cache = Object.create(null), n = 0;
            var W = function (locales, options) {
                var key;
                try { key = JSON.stringify([locales === undefined ? null : locales, options === undefined ? null : options]); } catch (e) { key = null; }
                if (key != null && cache[key]) return cache[key];
                var inst = new Orig(locales, options);
                if (key != null && n < 200) { cache[key] = inst; n++; }
                return inst;
            };
            W.prototype = Orig.prototype;
            Object.getOwnPropertyNames(Orig).forEach(function (k) {
                if (k === 'prototype' || k === 'length' || k === 'name' || k === 'caller' || k === 'arguments') return;
                try { W[k] = Orig[k]; } catch (e) {}
            });
            W.__apxCached = true;
            Intl[name] = W;
        } catch (e) {}
    }
    cacheCtor('NumberFormat');
    cacheCtor('DateTimeFormat');
    // ── ۲) نمودار بدونِ انیمیشن ──
    function chartDefaults() {
        try { if (window.Chart && Chart.defaults && Chart.defaults.animation !== false) Chart.defaults.animation = false; return !!window.Chart; } catch (e) { return false; }
    }
    if (!chartDefaults()) { var ct = 0, iv = setInterval(function () { if (chartDefaults() || ++ct > 30) clearInterval(iv); }, 1000); }
    // ── ۳) تبدیلِ ارقام فقط برای بخشِ نمایان: وقتی صفحه‌ای نمایان شد، پیش از رسم یک‌بار اجرا شود ──
    function watchSections() {
        if (!document.body || typeof MutationObserver === 'undefined') return false;
        var was = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
        new MutationObserver(function (ms) {
            var hit = false;
            for (var i = 0; i < ms.length; i++) {
                var t = ms[i].target;
                if (!t || t.tagName !== 'SECTION' || !t.classList || !t.classList.contains('section')) continue;
                var on = t.classList.contains('active');
                var before = was ? was.get(t) : undefined;
                if (was) was.set(t, on);
                if (on && before !== true) hit = true;   // فقط وقتی بخشی تازه نمایان شده است
            }
            if (hit) { try { if (typeof _ansSchedule === 'function') _ansSchedule(); } catch (e) {} }
        }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
        try { if (was) document.querySelectorAll('section.section').forEach(function (sx) { was.set(sx, sx.classList.contains('active')); }); } catch (e) {}
        return true;
    }
    if (!watchSections()) document.addEventListener('DOMContentLoaded', watchSections);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.11) چند اصلاحِ ظاهری
//  • سرِ داشبورد: دکمهٔ ⋮ و دکمه‌های کنارِ آن هرگز فشرده/پنهان نمی‌شوند؛ تاریخ و ساعت در صفحه‌های باریک
//    کوتاه می‌شود (…) تا جا برای دکمه‌ها بماند.
//  • سایدبارِ تنظیمات: آیکن‌های «زبان» و «حالت تاریک» فقط در فهرستِ اصلی؛ داخلِ زیرصفحه‌ها پنهان.
//  • حالتِ تاریک: دکمهٔ انتخابِ فایل (لوگو و …) هم‌رنگِ برنامه.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx219ui) return; window.__apx219ui = true;
    var css = document.createElement('style'); css.id = 'apex-219-ui-css';
    css.textContent =
        '.dash-topbar{min-width:0;}' +
        '.dash-topbar .dash-topbar-left,.dash-topbar .dash-topbar-right{flex-shrink:0;}' +
        '.dash-topbar .dash-topbar-left > button,.dash-topbar .dash-topbar-right > button{flex-shrink:0;min-width:28px;justify-content:center;}' +
        '.dash-topbar #apx-dc-kebab{min-width:28px !important;padding-left:6px !important;padding-right:6px !important;}' +
        '.dash-topbar .dash-topbar-datetime{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;}' +
        '#settings-sidebar.apx-ssb-in-sub .ssb-top-tools{display:none !important;}' +
        'body.dark-mode input[type=file]::file-selector-button{background:#292927;color:#F2F1EC;border:1px solid #34352F;border-radius:8px;padding:6px 12px;margin-inline-end:8px;font-family:inherit;cursor:pointer;}' +
        'body.dark-mode input[type=file]{color:#A3A29A;}';
    (document.head || document.documentElement).appendChild(css);
    function watchSidebar() {
        var sb = document.getElementById('settings-sidebar'), back = document.getElementById('ssb-back-btn');
        if (!sb || !back || typeof MutationObserver === 'undefined') return false;
        var sync = function () { var sub = back.classList.contains('visible'); sb.classList.toggle('apx-ssb-in-sub', sub); };
        new MutationObserver(sync).observe(back, { attributes: true, attributeFilter: ['class'] });
        sync();
        return true;
    }
    if (!watchSidebar()) { var t = 0, iv = setInterval(function () { if (watchSidebar() || ++t > 40) clearInterval(iv); }, 500); }
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.11) «تاریخ سررسید» در فورم‌های فروش، خرید، دریافت و پرداخت + یادآوری در «مرکز اعلانات»
//  • یک فیلدِ اختیاری؛ روی خودِ معامله به‌نامِ dueDate ذخیره می‌شود (هیچ محاسبه‌ای عوض نمی‌شود).
//    در فورمِ پرداخت نامش «آخرین مهلت پرداخت» است.
//  • با همگام‌سازی به همهٔ کاربرانِ همین حساب می‌رسد؛ هر دستگاه یادآوری را خودش از داده می‌سازد.
//  • از روزِ سررسید، یادآوری در «مرکز اعلانات» دیده می‌شود و نقطهٔ قرمزِ زنگ روشن می‌گردد؛
//    هر دو روز یک‌بار دوباره روشن می‌شود تا وقتی بل تسویه شود (فروش/خرید) یا کاربر «بستن» بزند.
//  • کلیک روی یادآوری همان فورم را در حالتِ ویرایش باز می‌کند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2111due) return; window.__apx2111due = true;

    var FORMS = [
        { key: 'sales',    sec: 'sales-form',    form: 'salesForm',    type: 'فروش',   anchor: 'sales-notes',         label: 'تاریخ سررسید (اختیاری)',        title: 'سررسیدِ فروش' },
        { key: 'purchase', sec: 'purchase-form', form: 'purchaseForm', type: 'خرید',   anchor: 'purchase-notes',      label: 'تاریخ سررسید (اختیاری)',        title: 'سررسیدِ خرید' },
        { key: 'receipt',  sec: 'receipt-form',  form: 'receiptForm',  type: 'دریافت', anchor: 'receipt-description', label: 'تاریخ سررسید (اختیاری)',        title: 'سررسیدِ دریافت' },
        { key: 'payment',  sec: 'payment-form',  form: 'paymentForm',  type: 'پرداخت', anchor: 'payment-description', label: 'آخرین مهلت پرداخت (اختیاری)', title: 'آخرین مهلتِ پرداخت' }
    ];
    var SEEN_KEY = 'apx_due_seen_v1', HIDE_KEY = 'apx_due_hidden_v1', REPEAT = 2;

    function en(s) { try { return (typeof toEnglishDigits === 'function') ? toEnglishDigits(String(s)) : String(s); } catch (e) { return String(s); } }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function fieldId(f) { return 'apx-due-' + f.key; }
    function byType(t) { for (var i = 0; i < FORMS.length; i++) if (FORMS[i].type === t) return FORMS[i]; return null; }
    function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
    function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

    // ── تاریخ: «1405/10/01» (شمسی) یا «2026/12/22» (میلادی) → شمارهٔ روز ──
    function dayNo(s) {
        var m = en(s || '').trim().match(/(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
        if (!m) return null;
        var y = +m[1], mo = +m[2], d = +m[3], g;
        if (y < 1700) { if (typeof jalaliToGregorian !== 'function') return null; g = jalaliToGregorian(y, mo, d); }
        else g = [y, mo, d];
        if (!g || !g[0]) return null;
        return Math.round(Date.UTC(g[0], g[1] - 1, g[2]) / 86400000);
    }
    function todayNo() { var n = afNow(); return Math.round(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 86400000); }
    function dueVal(s) { return en(s || '').replace(/\s+/g, ' ').trim(); }
    // ساعتِ سررسید به دقیقه (اختیاری؛ «3:05:00 PM» یا «15:05»)
    function dueMin(s) {
        var m = en(s || '').match(/\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2}\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/);
        if (!m) return null;
        var h = +m[1], mi = +m[2], ap = (m[3] || '').toUpperCase();
        if (ap === 'PM' && h < 12) h += 12; if (ap === 'AM' && h === 12) h = 0;
        return (h > 23 || mi > 59) ? null : h * 60 + mi;
    }
    function afNow() { try { return (typeof _getAfghNow === 'function') ? _getAfghNow() : new Date(); } catch (e) { return new Date(); } }
    function dateOnly(s) { var m = en(s || '').match(/\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2}/); return m ? m[0] : String(s || '').trim(); }

    // ── فیلد در فورم ──
    function mountField(f) {
        if (document.getElementById(fieldId(f))) return;
        var anchor = document.getElementById(f.anchor);
        if (!anchor) return;
        var box = anchor.closest('.bill-field-textarea') || anchor.parentNode;
        var panel = box.closest('.bill-more-panel');
        var before = box;
        if (panel) {   // پنلِ «اطلاعات بیشتر» گاهی بسته است؛ فیلد بیرون و پیش از آن می‌نشیند تا همیشه دیده شود
            before = panel;
            var prev = panel.previousElementSibling;
            if (prev && prev.classList && prev.classList.contains('bill-more-toggle')) before = prev;
        }
        var wrap = document.createElement('div');
        wrap.className = 'bill-field bill-field-icononly apx-due-wrap';
        wrap.id = fieldId(f) + '-wrap';
        wrap.innerHTML = '<i class="fas fa-hourglass-half bill-field-icon bill-field-icon-btn" role="button" tabindex="0" title="انتخاب تاریخ"></i>' +
            '<input type="text" id="' + fieldId(f) + '" class="apx-due-input" data-no-default="1" placeholder="' + esc(f.label) + '" autocomplete="off">' +
            '<button type="button" class="apx-due-clear" title="پاک کردن" aria-label="پاک کردن"><i class="fas fa-times"></i></button>';
        before.parentNode.insertBefore(wrap, before);
        var inp = wrap.querySelector('input');
        wrap.querySelector('.bill-field-icon').addEventListener('click', function () {
            // (2.1.12) همان تقویمِ «تاریخ و ساعت» که دیگر فیلدهای تاریخ دارند
            if (typeof openDualCalendarPicker === 'function') openDualCalendarPicker(fieldId(f), this);
        });
        wrap.querySelector('.apx-due-clear').addEventListener('click', function () { inp.value = ''; inp.dataset.touched = '1'; syncClear(wrap, inp); });
        var mark = function () { inp.dataset.touched = '1'; syncClear(wrap, inp); };
        inp.addEventListener('input', mark); inp.addEventListener('change', mark);
        syncClear(wrap, inp);
    }
    function syncClear(wrap, inp) { wrap.classList.toggle('has-val', !!String(inp.value || '').trim()); }
    function setField(f, v) {
        var inp = document.getElementById(fieldId(f)); if (!inp) return;
        inp.value = v ? dueVal(v) : ''; delete inp.dataset.touched; delete inp.dataset.auto; delete inp.dataset.autoVal;
        syncClear(inp.parentNode, inp);
    }
    function mountAll() { FORMS.forEach(mountField); }

    function secVisible(id) {
        var s = document.getElementById(id);
        if (!s) return false;
        if (s.classList.contains('active')) return true;
        try { return !!(s.offsetParent || s.getClientRects().length); } catch (e) { return false; }
    }

    // ── ذخیره: فقط اولین معاملهٔ هم‌نوعِ فورمِ باز در همان کلیک (لِنگِ اصلی) ──
    var busy = {};
    function hookDb() {
        if (typeof db === 'undefined' || !db || typeof db.saveTransaction !== 'function') return false;
        if (db.saveTransaction.__apxDue) return true;
        var orig = db.saveTransaction;
        var wrapped = function (tx) {
            try {
                var f = tx && byType(tx.type);
                if (f && !busy[f.key] && secVisible(f.sec)) {
                    var inp = document.getElementById(fieldId(f));
                    if (inp) {
                        busy[f.key] = true;
                        setTimeout(function () { busy[f.key] = false; }, 0);
                        var v = dueVal(inp.value);
                        // (2.1.18) تاریخِ پیش‌فرضِ «همین لحظه» فقط نمایش است؛ تنها اگر کاربر آن را عوض کند ذخیره می‌شود
                        if (inp.dataset.auto === '1' && inp.dataset.touched !== '1' && String(inp.value || '').trim() === String(inp.dataset.autoVal || '').trim()) { /* همان پیش‌فرضِ دست‌نخورده: ذخیره نمی‌شود */ }
                        else if (v) tx.dueDate = v;
                        else if (inp.dataset.touched === '1') tx.dueDate = '';
                    }
                }
            } catch (e) {}
            return orig.apply(this, arguments);
        };
        wrapped.__apxDue = true;
        db.saveTransaction = wrapped;
        return true;
    }

    // ── ویرایش: مقدارِ ذخیره‌شده در فیلد؛ ریستِ فورم: خالی ──
    function hookFns() {
        if (typeof window.editTransaction === 'function' && !window.editTransaction.__apxDue) {
            var oe = window.editTransaction;
            window.editTransaction = function (id) {
                var r = oe.apply(this, arguments);
                try {
                    var tx = (db.getTransactions() || []).find(function (t) { return t.id == id; });
                    var f = tx && byType(tx.type);
                    if (f) {
                        var due = tx.dueDate || '';
                        [0, 450, 900].forEach(function (ms) {
                            setTimeout(function () {
                                var inp = document.getElementById(fieldId(f));
                                if (inp && inp.dataset.touched !== '1') setField(f, due);
                            }, ms);
                        });
                    }
                } catch (e) {}
                return r;
            };
            window.editTransaction.__apxDue = true;
        }
        [['resetSalesForm', 'sales'], ['resetPurchaseForm', 'purchase'], ['resetReceiptForm', 'receipt'], ['resetPaymentForm', 'payment']].forEach(function (p) {
            var fn = window[p[0]];
            if (typeof fn !== 'function' || fn.__apxDue) return;
            var w = function () {
                var r = fn.apply(this, arguments);
                try { for (var i = 0; i < FORMS.length; i++) if (FORMS[i].key === p[1]) setField(FORMS[i], ''); } catch (e) {}
                return r;
            };
            w.__apxDue = true;
            window[p[0]] = w;
        });
    }

    // ── یادآوری‌ها ──
    function reminders() {
        var out = [];
        if (typeof db === 'undefined' || !db || !db.getTransactions) return out;
        var txs; try { txs = db.getTransactions() || []; } catch (e) { return out; }
        var today = todayNo(), hidden = lsGet(HIDE_KEY);
        txs.forEach(function (tx) {
            if (!tx || !tx.dueDate) return;
            var f = byType(tx.type); if (!f) return;
            if (tx.deleted || tx.isDeleted || tx.status === 'لغو شده') return;
            var dn = dayNo(tx.dueDate); if (dn == null || dn > today) return;
            if (dn === today) {   // روزِ سررسید: اگر ساعت داده شده، از همان ساعت به بعد
                var dm = dueMin(tx.dueDate), nw = afNow();
                if (dm != null && nw.getHours() * 60 + nw.getMinutes() < dm) return;
            }
            var rem = null;
            if (f.key === 'sales' || f.key === 'purchase') {
                try { rem = (typeof calculateTxRemaining === 'function') ? calculateTxRemaining(tx) : null; } catch (e) { rem = null; }
                if (rem != null && rem <= 0.005) return;
            }
            var hk = tx.id + '|' + dateOnly(tx.dueDate);
            if (hidden[hk]) return;
            out.push({ tx: tx, f: f, late: today - dn, slot: Math.floor((today - dn) / REPEAT), rem: rem, key: hk });
        });
        out.sort(function (a, b) { return b.late - a.late; });
        return out;
    }
    function hasNew() {
        var seen = lsGet(SEEN_KEY), list = reminders();
        for (var i = 0; i < list.length; i++) { var s = seen[list[i].key]; if (s == null || s < list[i].slot) return true; }
        return false;
    }
    function markSeen(list) {
        var seen = lsGet(SEEN_KEY), keep = {};
        list.forEach(function (r) { keep[r.key] = Math.max(r.slot, seen[r.key] == null ? -1 : seen[r.key]); });
        lsSet(SEEN_KEY, keep);
    }

    var lastSrv = false, origBadge = null;
    function hookBadge() {
        if (typeof window.jouyaAnnSetBadge !== 'function' || window.jouyaAnnSetBadge.__apxDue) return;
        origBadge = window.jouyaAnnSetBadge;
        var w = function (show) { lastSrv = !!show; var d = false; try { d = hasNew(); } catch (e) {} return origBadge.call(this, lastSrv || d); };
        w.__apxDue = true;
        window.jouyaAnnSetBadge = w;
    }
    function refreshBadge() { try { if (origBadge) origBadge(lastSrv || hasNew()); } catch (e) {} }

    function curName(c) {
        try { var x = (typeof CurrencySystem !== 'undefined' && CurrencySystem.getCurrency) ? CurrencySystem.getCurrency(c) : null; return (x && (x.nameLocal || x.name)) || c || ''; } catch (e) { return c || ''; }
    }
    function num(n) { try { return (typeof formatNumber === 'function') ? formatNumber(n) : String(n); } catch (e) { return String(n); } }
    function party(tx) { return tx.customerName || tx.personName || tx.supplierName || tx.payeeName || ''; }

    function render(box) {
        var list = reminders();
        if (!list.length) { box.innerHTML = ''; box.style.display = 'none'; return; }
        var seen = lsGet(SEEN_KEY);
        box.style.display = '';
        var h = '<div class="apx-due-head"><i class="fas fa-hourglass-half"></i><span>یادآوریِ سررسیدها</span><b>' + num(list.length) + '</b></div>';
        list.forEach(function (r) {
            var tx = r.tx, isNew = (seen[r.key] == null || seen[r.key] < r.slot);
            var when = r.late === 0 ? 'امروز سررسید است' : (num(r.late) + ' روز از سررسید گذشته');
            var amt = (r.rem != null) ? ('باقی: ' + num(Math.round(r.rem * 100) / 100)) : ('مبلغ: ' + num(parseFloat(tx.amount || tx.totalAmount || 0)));
            var bill = tx.billNumber || tx.reference || '';
            h += '<article class="apx-due-card t-' + r.f.key + (isNew ? ' is-new' : '') + '" data-id="' + esc(tx.id) + '" tabindex="0" role="button">' +
                '<div class="apx-due-ico"><i class="fas fa-calendar-day"></i></div>' +
                '<div class="apx-due-main">' +
                    '<div class="apx-due-top"><b>' + esc(r.f.title) + '</b>' + (bill ? '<span class="apx-due-bill">' + esc(bill) + '</span>' : '') + (isNew ? '<span class="apx-due-new">جدید</span>' : '') + '</div>' +
                    (party(tx) ? '<div class="apx-due-party">' + esc(party(tx)) + '</div>' : '') +
                    '<div class="apx-due-meta"><span class="apx-due-when' + (r.late > 0 ? ' late' : '') + '"><i class="far fa-clock"></i> ' + esc(when) + ' — ' + esc(dueVal(tx.dueDate)) + '</span>' +
                    '<span class="apx-due-amt">' + esc(amt) + ' ' + esc(curName(tx.currency)) + '</span></div>' +
                '</div>' +
                '<button type="button" class="apx-due-x" data-key="' + esc(r.key) + '" title="بستنِ این یادآوری"><i class="fas fa-times"></i></button>' +
            '</article>';
        });
        box.innerHTML = h;
        markSeen(list);
        refreshBadge();
    }
    function closeCenter() {
        try { if (typeof _apexOvlClose === 'function') { if (document.getElementById('apex-ann-ovl')) _apexOvlClose('apex-ann-ovl', true); if (document.getElementById('apex-notif')) _apexOvlClose('apex-notif'); } } catch (e) {}
        ['apex-ann-ovl', 'apex-notif'].forEach(function (id) { var o = document.getElementById(id); if (o && o.parentNode) o.parentNode.removeChild(o); });
    }
    function attachBox() {
        var list = document.getElementById('apex-nt-list') || document.getElementById('aan-list');
        if (!list || document.getElementById('apx-due-box')) return;
        var box = document.createElement('div'); box.id = 'apx-due-box'; box.className = 'apx-due-box';
        list.parentNode.insertBefore(box, list);
        box.addEventListener('click', function (ev) {
            var x = ev.target.closest('.apx-due-x');
            if (x) {
                ev.stopPropagation();
                var hd = lsGet(HIDE_KEY); hd[x.getAttribute('data-key')] = 1; lsSet(HIDE_KEY, hd);
                render(box); return;
            }
            var c = ev.target.closest('.apx-due-card'); if (!c) return;
            var id = c.getAttribute('data-id');
            closeCenter();
            setTimeout(function () {
                try { if (typeof editTransaction === 'function') editTransaction(isNaN(+id) ? id : +id); else if (typeof viewTransaction === 'function') viewTransaction(id); } catch (e) {}
            }, 60);
        });
        box.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.classList.contains('apx-due-card')) ev.target.click(); });
        render(box);
    }
    function hookCenter() {
        ['apexNotifOpen', 'apexAnnOpen'].forEach(function (n) {
            var fn = window[n];
            if (typeof fn !== 'function' || fn.__apxDue) return;
            var w = function () { var r = fn.apply(this, arguments); try { attachBox(); } catch (e) {} return r; };
            w.__apxDue = true;
            window[n] = w;
        });
    }

    var css = document.createElement('style'); css.id = 'apex-2111-due-css';
    css.textContent =
        '.apx-due-wrap{position:relative;}' +
        '.apx-due-wrap .apx-due-clear{display:none;position:absolute;left:8px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:#94a3b8;cursor:pointer;padding:4px 6px;font-size:12px;}' +
        '.apx-due-wrap.has-val .apx-due-clear{display:block;}' +
        '.apx-due-wrap.has-val input{padding-left:28px !important;}' +
        '#sales-form.apex-order-mode .apx-due-wrap{display:none !important;}' +
        '.apx-due-box{display:flex;flex-direction:column;gap:8px;margin:0 0 14px;}' +
        '.apx-due-head{display:flex;align-items:center;gap:8px;font-weight:800;font-size:13.5px;color:#0f172a;padding:2px 4px;}' +
        '.apx-due-head i{color:#ea580c;}' +
        '.apx-due-head b{margin-inline-start:auto;background:#ea580c;color:#fff;border-radius:999px;font-size:11px;padding:1px 8px;}' +
        '.apx-due-card{position:relative;display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid #e2e8f0;border-inline-start:4px solid #ea580c;border-radius:12px;padding:10px 12px;cursor:pointer;text-align:right;}' +
        '.apx-due-card:hover{box-shadow:0 2px 10px rgba(15,23,42,.08);}' +
        '.apx-due-card.t-purchase,.apx-due-card.t-payment{border-inline-start-color:#dc2626;}' +
        '.apx-due-card.t-sales,.apx-due-card.t-receipt{border-inline-start-color:#16a34a;}' +
        '.apx-due-ico{flex:0 0 34px;height:34px;border-radius:10px;background:#fff7ed;color:#ea580c;display:flex;align-items:center;justify-content:center;}' +
        '.apx-due-main{flex:1 1 auto;min-width:0;}' +
        '.apx-due-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13px;color:#0f172a;}' +
        '.apx-due-bill{font-size:11.5px;color:#64748b;background:#f1f5f9;border-radius:6px;padding:1px 6px;}' +
        '.apx-due-new{font-size:10.5px;color:#fff;background:#dc2626;border-radius:999px;padding:1px 7px;}' +
        '.apx-due-party{font-size:12.5px;color:#334155;margin-top:2px;overflow-wrap:anywhere;}' +
        '.apx-due-meta{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:4px;font-size:11.5px;color:#64748b;}' +
        '.apx-due-when.late{color:#dc2626;font-weight:700;}' +
        '.apx-due-amt{font-weight:700;color:#0f172a;}' +
        '.apx-due-x{flex:0 0 auto;border:0;background:transparent;color:#94a3b8;cursor:pointer;padding:2px 6px;font-size:13px;}' +
        'body.dark-mode .apx-due-head{color:#F2F1EC;}' +
        'body.dark-mode .apx-due-head i{color:#FF852F;}' +
        'body.dark-mode .apx-due-head b{background:#FF852F;color:#11120F;}' +
        'body.dark-mode .apx-due-card{background:#1F201D;border-color:#34352F;}' +
        'body.dark-mode .apx-due-card.t-sales,body.dark-mode .apx-due-card.t-receipt{border-inline-start-color:#4CC38A;}' +
        'body.dark-mode .apx-due-card.t-purchase,body.dark-mode .apx-due-card.t-payment{border-inline-start-color:#F26B6B;}' +
        'body.dark-mode .apx-due-ico{background:#292927;color:#FF852F;}' +
        'body.dark-mode .apx-due-top,body.dark-mode .apx-due-amt{color:#F2F1EC;}' +
        'body.dark-mode .apx-due-party{color:#E4E3DD;}' +
        'body.dark-mode .apx-due-meta,body.dark-mode .apx-due-x,body.dark-mode .apx-due-wrap .apx-due-clear{color:#A3A29A;}' +
        'body.dark-mode .apx-due-bill{background:#292927;color:#A3A29A;}' +
        'body.dark-mode .apx-due-when.late{color:#F26B6B;}';
    (document.head || document.documentElement).appendChild(css);

    function boot() {
        mountAll(); hookFns(); hookCenter(); hookBadge();
        var okDb = hookDb();
        refreshBadge();
        return okDb;
    }
    var tries = 0;
    (function retry() {
        var ok = false; try { ok = boot(); } catch (e) {}
        if (!ok && ++tries < 60) setTimeout(retry, 500);
    })();
    // فورم‌ها گاهی بعداً ساخته/بازسازی می‌شوند؛ و سررسیدها با گذشتِ روز و همگام‌سازی تازه می‌شوند
    setInterval(function () { try { boot(); } catch (e) {} }, 60000);

    // ── (2.1.18) صدای آلارم برای سررسیدهای دیده‌نشده؛ با بازکردنِ اعلان‌ها (دیده‌شدن) خاموش می‌شود ──
    var AC = null, ringing = false, lastRing = 0;
    function ac() {
        if (AC) return AC;
        try { var C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); } catch (e) { AC = null; }
        return AC;
    }
    function unlock() { var c = ac(); if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} } }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, unlock, { capture: true, passive: true }); });
    function beep(c, at, f, d) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(f, at);
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + d);
        o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + d + 0.02);
    }
    function ring() {
        var c = ac(); if (!c) return;
        if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
        if (c.state !== 'running') return;
        var t = c.currentTime + 0.05;
        for (var i = 0; i < 3; i++) { beep(c, t + i * 0.55, 988, 0.22); beep(c, t + i * 0.55 + 0.25, 784, 0.22); }
        try { if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]); } catch (e) {}
        lastRing = Date.now();
    }
    function alarmTick() {
        var on = false; try { on = !document.hidden && hasNew(); } catch (e) { on = false; }
        ringing = on;
        window.__apxDueAlarm = on;
        if (on && Date.now() - lastRing > 7500) ring();
    }
    setInterval(alarmTick, 4000);
    setTimeout(alarmTick, 4000);
    window.__apxDueRing = { tick: alarmTick, ring: ring, on: function () { return ringing; } };
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { try { refreshBadge(); } catch (e) {} } });
    window.addEventListener('focus', function () { try { mountAll(); refreshBadge(); } catch (e) {} });
    window.__apxDue = { dueMin: dueMin, reminders: reminders, hasNew: hasNew, dayNo: dayNo, refreshBadge: refreshBadge, mountAll: mountAll };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.12) تقویمِ «تاریخ و ساعت»: انتخابِ دستیِ ساعت و دقیقه + رنگِ هماهنگ با حالتِ روشن/تاریک
//  • تقویمِ اصلی (openDualCalendarPicker) که همهٔ فیلدهای تاریخ از آن استفاده می‌کنند، حالا
//    به‌جای نمایشِ فقط «ساعت ثبت»، ساعت/دقیقه/AM-PM را قابلِ تایپ و انتخاب می‌کند.
//    تا کاربر ساعت را عوض نکرده، رفتار مثل قبل است (ساعتِ همان لحظه ثبت می‌شود).
//  • «تأیید ساعت» فقط ساعتِ فیلد را عوض می‌کند و تاریخِ موجود را نگه می‌دارد.
//  • رنگ‌ها: حالت روشن سرمه‌ایِ سرِ صفحه؛ حالت تاریک همان پالتِ تاریکِ برنامه.
//  • سرِ داشبورد: تاریخ و ساعت کنارِ آیکن‌های اعلان (نه وسط).
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2112dtp) return; window.__apx2112dtp = true;

    var ST = null;   // وضعیتِ ساعتِ تقویمِ باز
    function pad(n) { return String(n).padStart(2, '0'); }
    function en(s) { try { return (typeof toEnglishDigits === 'function') ? toEnglishDigits(String(s)) : String(s); } catch (e) { return String(s); } }
    function now() { try { return (typeof _getAfghNow === 'function') ? _getAfghNow() : new Date(); } catch (e) { return new Date(); } }
    function fromDate(d) { var h = d.getHours(); return { h: (h % 12) || 12, m: d.getMinutes(), s: d.getSeconds(), ap: h >= 12 ? 'PM' : 'AM' }; }
    function timeStr(t, withSec) { return t.h + ':' + pad(t.m) + ':' + pad(withSec ? t.s : 0) + ' ' + t.ap; }
    function curTime() { return ST && ST.touched ? timeStr(ST.t, false) : timeStr(fromDate(now()), true); }

    function readUI() {
        if (!ST || !ST.box) return;
        var h = parseInt(en(ST.box.querySelector('.apx-dt-h').value), 10);
        var m = parseInt(en(ST.box.querySelector('.apx-dt-m').value), 10);
        if (isNaN(h)) h = ST.t.h; if (isNaN(m)) m = ST.t.m;
        h = Math.min(12, Math.max(1, h)); m = Math.min(59, Math.max(0, m));
        ST.t.h = h; ST.t.m = m;
    }
    function paintUI() {
        if (!ST || !ST.box) return;
        var hi = ST.box.querySelector('.apx-dt-h'), mi = ST.box.querySelector('.apx-dt-m');
        if (document.activeElement !== hi) hi.value = ST.t.h;
        if (document.activeElement !== mi) mi.value = pad(ST.t.m);
        [].forEach.call(ST.box.querySelectorAll('.apx-dt-ap'), function (b) { b.classList.toggle('on', b.getAttribute('data-ap') === ST.t.ap); });
        ST.box.querySelector('.apx-dt-live').style.display = ST.touched ? 'none' : '';
    }
    function touch() { if (!ST) return; readUI(); ST.touched = true; paintUI(); }

    function enhance(targetId) {
        var ov = document.getElementById('_dual_cal_overlay');
        if (!ov || ov.__apx) return;
        ov.__apx = true;
        var box = ov.firstElementChild; if (!box) return;
        box.classList.add('apx-dcal');
        var kids = box.children;
        if (kids[0]) kids[0].classList.add('apx-dcal-hdr');
        var tabs = kids[2];
        if (tabs) {
            tabs.classList.add('apx-dcal-tabs');
            var tb = tabs.querySelectorAll('button');
            var mark = function (i) { [].forEach.call(tb, function (b, j) { b.classList.toggle('on', j === i); }); };
            [].forEach.call(tb, function (b, i) { b.addEventListener('click', function () { mark(i); }); });
            mark(0);
        }
        ST = { id: targetId, touched: false, t: fromDate(now()), box: box };
        var bar = kids[1];
        if (bar) {
            bar.className = 'apx-dt-bar';
            bar.removeAttribute('style');
            bar.innerHTML =
                '<i class="fas fa-clock apx-dt-ic"></i><span class="apx-dt-lbl">ساعت:</span>' +
                '<input class="apx-dt-h" type="number" inputmode="numeric" min="1" max="12" step="1" aria-label="ساعت">' +
                '<span class="apx-dt-colon">:</span>' +
                '<input class="apx-dt-m" type="number" inputmode="numeric" min="0" max="59" step="1" aria-label="دقیقه">' +
                '<span class="apx-dt-aps"><button type="button" class="apx-dt-ap" data-ap="AM">AM</button><button type="button" class="apx-dt-ap" data-ap="PM">PM</button></span>' +
                '<span class="apx-dt-live" title="تا ساعت را عوض نکنید، ساعتِ همین لحظه ثبت می‌شود">اکنون</span>' +
                '<span class="apx-dt-acts"><button type="button" class="apx-dt-now" title="ساعتِ همین لحظه"><i class="fas fa-redo-alt"></i></button>' +
                '<button type="button" class="apx-dt-ok" title="فقط ساعتِ فیلد را عوض کن و تاریخ را نگه دار"><i class="fas fa-check"></i> تأیید ساعت</button></span>';
            var hi = bar.querySelector('.apx-dt-h'), mi = bar.querySelector('.apx-dt-m');
            [hi, mi].forEach(function (el) {
                el.addEventListener('input', touch);
                el.addEventListener('change', function () { touch(); paintUI(); });
                el.addEventListener('focus', function () { try { el.select(); } catch (e) {} });
                el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); bar.querySelector('.apx-dt-ok').click(); } });
            });
            [].forEach.call(bar.querySelectorAll('.apx-dt-ap'), function (b) {
                b.addEventListener('click', function () { readUI(); ST.t.ap = b.getAttribute('data-ap'); ST.touched = true; paintUI(); });
            });
            bar.querySelector('.apx-dt-now').addEventListener('click', function () { ST.touched = false; ST.t = fromDate(now()); paintUI(); });
            bar.querySelector('.apx-dt-ok').addEventListener('click', function () {
                readUI();
                var inp = document.getElementById(ST.id); if (!inp) return;
                var dm = en(inp.value || '').match(/\d{4}\/\d{1,2}\/\d{1,2}/);
                var d = dm ? dm[0] : ((typeof PersianDate === 'function') ? new PersianDate(now()).format('YYYY/MM/DD') : '');
                inp.value = d + ' ' + curTime();
                inp.dispatchEvent(new Event('change', { bubbles: true }));
                ov.remove();
            });
            paintUI();
            var tick = setInterval(function () {
                if (!document.body.contains(ov)) { clearInterval(tick); if (ST && ST.box === box) ST = null; return; }
                if (!ST.touched) { ST.t = fromDate(now()); paintUI(); }
            }, 1000);
        }
    }

    // نوارِ ساعت تقویم را کمی بلندتر کرده؛ اگر پایینِ صفحه جا نیست، بالای فیلد باز شود
    function place(anchor) {
        var ov = document.getElementById('_dual_cal_overlay'); if (!ov || !anchor) return;
        var box = ov.firstElementChild; if (!box) return;
        var H = box.scrollHeight, r = box.getBoundingClientRect(), a = anchor.getBoundingClientRect(), vh = window.innerHeight;
        if (r.top + H <= vh - 8) return;
        var up = a.top - H - 4;
        if (up >= 4) { box.style.top = up + 'px'; box.style.maxHeight = (vh - up - 8) + 'px'; }
        else if (vh - a.bottom < a.top) { box.style.top = '4px'; box.style.maxHeight = Math.max(200, a.top - 8) + 'px'; }
    }
    function hook() {
        var o = window.openDualCalendarPicker;
        if (typeof o === 'function' && !o.__apx2112) {
            var w = function (id) {
                var had = !!document.getElementById('_dual_cal_overlay');
                var r = o.apply(this, arguments);
                if (!had) { try { enhance(id); place(arguments[1] || document.getElementById(id)); } catch (e) {} }
                return r;
            };
            w.__apx2112 = true;
            window.openDualCalendarPicker = w;
        }
        var s = window.selectDualCalDate;
        if (typeof s === 'function' && !s.__apx2112) {
            var w2 = function (btn, mode, id) {
                // تا ساعت دستی عوض نشده: دقیقاً رفتارِ قبلی
                if (!ST || !ST.touched || ST.id !== id) return s.apply(this, arguments);
                readUI();
                var inp = document.getElementById(id); if (!inp) return;
                var y, m, d;
                if (mode === 'shamsi') { y = btn.getAttribute('data-sh-y'); m = btn.getAttribute('data-sh-m'); d = btn.getAttribute('data-sh-d'); }
                else {
                    y = btn.getAttribute('data-mi-y'); m = btn.getAttribute('data-mi-m'); d = btn.getAttribute('data-mi-d');
                    if (typeof gregorianToJalali === 'function') { var j = gregorianToJalali(parseInt(y, 10), parseInt(m, 10), parseInt(d, 10)); y = j[0]; m = j[1]; d = j[2]; }
                }
                inp.value = y + '/' + pad(m) + '/' + pad(d) + ' ' + curTime();
                inp.dispatchEvent(new Event('change', { bubbles: true }));
                var ov = document.getElementById('_dual_cal_overlay'); if (ov) ov.remove();
            };
            w2.__apx2112 = true;
            window.selectDualCalDate = w2;
        }
        return typeof o === 'function';
    }

    var N = '#1E3A5F', I = ':not(#_x)';
    var B = 'body.dark-mode ';
    var css = document.createElement('style'); css.id = 'apex-2112-dtp-css';
    css.textContent = [
        // ── روشن ──
        '.apx-dcal' + I + '{border-color:#E2E8F0 !important;border-radius:14px !important;box-shadow:0 10px 30px rgba(15,23,42,.18) !important;}',
        '.apx-dcal .apx-dcal-hdr' + I + '{background:' + N + ' !important;}',
        '.apx-dcal .apx-dcal-hdr button' + I + '{background:rgba(255,255,255,.16) !important;}',
        '.apx-dcal .apx-dcal-tabs' + I + '{border-bottom:1px solid #E2E8F0 !important;}',
        '.apx-dcal .apx-dcal-tabs button' + I + '{background:#fff !important;color:#64748B !important;font-weight:600 !important;border-bottom:2px solid transparent !important;}',
        '.apx-dcal .apx-dcal-tabs button.on' + I + '{background:#EEF2F7 !important;color:' + N + ' !important;font-weight:800 !important;border-bottom-color:' + N + ' !important;}',
        '.apx-dcal select' + I + '{background:#fff !important;color:#1E293B !important;border:1px solid #CBD5E1 !important;}',
        '.apx-dcal [data-sh-d]' + I + ',.apx-dcal [data-mi-d]' + I + '{background:#F8FAFC !important;border-color:#E2E8F0 !important;color:#1E293B !important;}',
        '.apx-dcal [data-sh-d]:hover' + I + ',.apx-dcal [data-mi-d]:hover' + I + '{background:#E8EEF6 !important;border-color:' + N + ' !important;color:' + N + ' !important;}',
        '.apx-dcal ._dcal_today' + I + ',.apx-dcal ._dcal_today:hover' + I + '{background:' + N + ' !important;border-color:' + N + ' !important;color:#fff !important;}',
        '.apx-dt-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 12px;background:#F1F5F9;border-bottom:1px solid #E2E8F0;font-size:.8rem;color:#475569;}',
        '.apx-dt-ic{color:' + N + ';}',
        '.apx-dt-bar input{width:46px;height:30px;padding:0 4px;text-align:center;border:1px solid #CBD5E1;border-radius:8px;background:#fff;color:#1E293B;font:inherit;font-weight:700;direction:ltr;-moz-appearance:textfield;}',
        '.apx-dt-bar input::-webkit-outer-spin-button,.apx-dt-bar input::-webkit-inner-spin-button{opacity:1;}',
        '.apx-dt-bar input:focus{outline:none;border-color:' + N + ';box-shadow:0 0 0 2px rgba(30,58,95,.15);}',
        '.apx-dt-colon{font-weight:800;color:#1E293B;}',
        '.apx-dt-aps{display:inline-flex;border:1px solid #CBD5E1;border-radius:8px;overflow:hidden;direction:ltr;}',
        '.apx-dt-ap{border:0;background:#fff;color:#64748B;padding:0 8px;height:28px;font:inherit;font-size:.74rem;font-weight:700;cursor:pointer;}',
        '.apx-dt-ap.on{background:' + N + ';color:#fff;}',
        '.apx-dt-live{font-size:.7rem;color:#16A34A;background:#DCFCE7;border-radius:999px;padding:1px 7px;}',
        '.apx-dt-acts{display:inline-flex;gap:6px;margin-inline-start:auto;}',
        '.apx-dt-now,.apx-dt-ok{border:1px solid #CBD5E1;background:#fff;color:' + N + ';border-radius:8px;height:28px;padding:0 8px;font:inherit;font-size:.74rem;font-weight:700;cursor:pointer;white-space:nowrap;}',
        '.apx-dt-ok{background:' + N + ';border-color:' + N + ';color:#fff;}',
        // ── تاریک ──
        B + '.apx-dcal' + I + '{background:#1F201D !important;border-color:#34352F !important;box-shadow:0 10px 30px rgba(0,0,0,.55) !important;}',
        B + '.apx-dcal .apx-dcal-hdr' + I + '{background:#292927 !important;color:#F2F1EC !important;border-bottom:1px solid #34352F !important;}',
        B + '.apx-dcal .apx-dcal-hdr i' + I + '{color:#FF852F !important;}',
        B + '.apx-dcal .apx-dcal-hdr button' + I + '{background:#34352F !important;color:#F2F1EC !important;}',
        B + '.apx-dcal .apx-dcal-hdr button i' + I + '{color:#F2F1EC !important;}',
        B + '.apx-dcal .apx-dcal-tabs' + I + '{border-bottom-color:#34352F !important;}',
        B + '.apx-dcal .apx-dcal-tabs button' + I + '{background:#1F201D !important;color:#A3A29A !important;}',
        B + '.apx-dcal .apx-dcal-tabs button.on' + I + '{background:#292927 !important;color:#FF852F !important;border-bottom-color:#FF852F !important;}',
        B + '.apx-dcal label' + I + '{color:#A3A29A !important;}',
        B + '.apx-dcal select' + I + '{background:#11120F !important;color:#F2F1EC !important;border-color:#34352F !important;}',
        B + '.apx-dcal [data-sh-d]' + I + ',' + B + '.apx-dcal [data-mi-d]' + I + '{background:#292927 !important;border-color:#34352F !important;color:#F2F1EC !important;}',
        B + '.apx-dcal [data-sh-d]:hover' + I + ',' + B + '.apx-dcal [data-mi-d]:hover' + I + '{background:#34352F !important;border-color:#FF852F !important;color:#FF852F !important;}',
        B + '.apx-dcal ._dcal_today' + I + ',' + B + '.apx-dcal ._dcal_today:hover' + I + '{background:#FF852F !important;border-color:#FF852F !important;color:#11120F !important;}',
        B + '.apx-dt-bar{background:#292927;border-bottom-color:#34352F;color:#A3A29A;}',
        B + '.apx-dt-ic{color:#FF852F;}',
        B + '.apx-dt-bar input{background:#11120F;border-color:#34352F;color:#F2F1EC;color-scheme:dark;}',
        B + '.apx-dt-bar input:focus{border-color:#FF852F;box-shadow:0 0 0 2px rgba(255,133,47,.2);}',
        B + '.apx-dt-colon{color:#F2F1EC;}',
        B + '.apx-dt-aps{border-color:#34352F;}',
        B + '.apx-dt-ap{background:#11120F;color:#A3A29A;}',
        B + '.apx-dt-ap.on{background:#FF852F;color:#11120F;}',
        B + '.apx-dt-live{background:#192C24;color:#4CC38A;}',
        B + '.apx-dt-now{background:#11120F;border-color:#34352F;color:#F2F1EC;}',
        B + '.apx-dt-ok{background:#FF852F;border-color:#FF852F;color:#11120F;}',
        // تقویمِ «تاریخ انقضا» در حالت تاریک (در حالت روشن کهربایی می‌ماند)
        B + '#_date_only_cal_overlay > div' + I + '{background:#1F201D !important;border-color:#34352F !important;}',
        B + '#_date_only_cal_overlay > div > div:first-child' + I + '{background:#292927 !important;color:#F2F1EC !important;}',
        B + '#_date_only_cal_overlay > div > div:first-child i' + I + '{color:#FF852F !important;}',
        B + '#_date_only_cal_overlay > div > div:first-child button' + I + '{background:#34352F !important;}',
        B + '#_date_only_cal_overlay > div > div:first-child button i' + I + '{color:#F2F1EC !important;}',
        B + '#_date_only_cal_overlay > div > div:nth-child(2)' + I + '{border-bottom-color:#34352F !important;}',
        B + '#_date_only_cal_overlay > div > div:nth-child(2) button' + I + '{background:#1F201D !important;color:#A3A29A !important;}',
        B + '#_date_only_cal_overlay label' + I + '{color:#A3A29A !important;}',
        B + '#_date_only_cal_overlay select' + I + '{background:#11120F !important;color:#F2F1EC !important;border-color:#34352F !important;}',
        B + '#_date_only_cal_overlay button[onclick*="select"]' + I + '{background:#292927 !important;border-color:#34352F !important;color:#F2F1EC !important;}',
        B + '#_date_only_cal_overlay button[onclick*="select"]:hover' + I + '{border-color:#FF852F !important;color:#FF852F !important;}',
        // ── سرِ داشبورد: تاریخ/ساعت کنارِ آیکن‌های اعلان ──
        '#dash-topbar .dash-topbar-datetime' + I + '{text-align:end !important;padding-inline-end:10px !important;padding-inline-start:8px !important;}',
        // موبایل: جا کم است؛ به‌جای بریدنِ ساعت، متن در دو سطرِ کوچک کنارِ آیکن‌ها می‌شکند
        '@media (max-width:640px){#dash-topbar .dash-topbar-datetime' + I + '{white-space:normal !important;overflow:hidden !important;text-overflow:clip !important;display:-webkit-box !important;-webkit-box-orient:vertical !important;-webkit-line-clamp:2 !important;line-height:1.3 !important;font-size:10.5px !important;padding-inline-end:6px !important;max-height:2.7em !important;}}',
        '@media (max-width:360px){#dash-topbar .dash-topbar-datetime' + I + '{-webkit-line-clamp:3 !important;font-size:9.5px !important;line-height:1.2 !important;max-height:3.6em !important;}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(css);

    var tries = 0;
    (function retry() { var ok = false; try { ok = hook(); } catch (e) {} if (!ok && ++tries < 60) setTimeout(retry, 500); })();
    setInterval(function () { try { hook(); } catch (e) {} }, 60000);
    window.__apxDtp = { state: function () { return ST; } };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.14) «حالتِ فقط‌خواندنی» — پایانِ دورهٔ مهمانی و پایانِ اعتبارِ کدِ فعال‌سازی
//  • برنامه کامل باز می‌شود: همهٔ بخش‌ها، فهرست‌ها، گزارش‌ها و فورم‌ها دیده می‌شوند؛ نوارِ بالا یا
//    صفحهٔ قفلِ تمام‌صفحه دیگر نیست (هیچ فاصلهٔ اضافی در هدر).
//  • فقط «ثبت/ذخیره/حذف» بسته است: با زدنِ آن‌ها یک پنجره می‌آید:
//      مهمان  ← ساختِ حساب با کدِ فعال‌سازی، ورود، دانلودِ اطلاعات (JSON)
//      لیسنس  ← تماس با تیم APEX برای تمدید، بررسیِ دوبارهٔ اعتبار، دانلودِ اطلاعات (JSON)
//  • هیچ داده‌ای پاک یا عوض نمی‌شود؛ همگام‌سازی (دریافت از سرور) مثلِ قبل ادامه دارد.
//  • دو لایه: (۱) دکمه‌های ثبت/ذخیره/حذف پیش از اجرا؛ (۲) نوشتن‌های db که کاربر آغاز کرده (پشتیبان).
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.APEX_RO) return;

    var reasons = {};             // guest | license → info
    var lastAct = 0;              // آخرین کارِ واقعیِ کاربر (کلیک/کلید)
    var shownOnce = {};
    var WINDOW_MS = 3000;

    function active() { return Object.keys(reasons).length > 0; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function mainReason() { return reasons.license ? 'license' : (reasons.guest ? 'guest' : null); }

    // ── پنجرهٔ پیام (سبک، بدونِ وابستگی) ──
    function exportJson() {
        try { if (window.APEX_GUEST && typeof window.APEX_GUEST.exportJson === 'function') return window.APEX_GUEST.exportJson(); } catch (e) {}
        try {
            var D = (typeof db !== 'undefined' && db) ? db : window.db;
            var r = (D && typeof D.exportData === 'function') ? D.exportData() : null;
            var data = (r && r.success) ? r.data : r;
            var text = JSON.stringify(data, null, 2);
            var name = 'APEX-backup-' + new Date().toISOString().slice(0, 10) + '.json';
            if (typeof window.__hbSaveJsonFile === 'function') return window.__hbSaveJsonFile(text, name);
            var a = document.createElement('a'); a.download = name;
            a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 30000);
        } catch (e) {}
    }
    function close() { var d = document.getElementById('apx-ro-dlg'); if (d) d.remove(); }
    function dialog(fromAction) {
        var r = mainReason(); if (!r) return;
        close();
        var info = reasons[r] || {}, guest = r === 'guest';
        var title = guest ? 'دورهٔ مهمانی تمام شده است' : 'مدت اعتبارِ کدِ فعال‌سازی تمام شده است';
        var body = guest
            ? 'همهٔ بخش‌ها و اطلاعاتِ شما باز است و دیده می‌شود، ولی ثبتِ اطلاعاتِ تازه بسته است. برای ادامهٔ کار یک حسابِ کاربری با کدِ فعال‌سازی بسازید؛ همهٔ اطلاعاتِ دورهٔ مهمانی به همان حساب منتقل می‌شود و از بین نمی‌رود.'
            : 'برای تمدیدِ اعتبارِ استفاده از سیستم با تیم APEX تماس بگیرید. همهٔ اطلاعاتِ شما محفوظ است؛ می‌توانید همهٔ بخش‌ها را ببینید و اطلاعاتِ خود را دانلود کنید، ولی ثبتِ اطلاعاتِ تازه تا تمدید بسته است.';
        var rows = '';
        if (!guest) {
            if (info.status) rows += '<div class="apx-ro-row"><span>وضعیت</span><b>' + esc(info.status) + '</b></div>';
            if (info.expires) rows += '<div class="apx-ro-row"><span>اعتبار تا</span><b>' + esc(info.expires) + '</b></div>';
            if (info.code) rows += '<div class="apx-ro-row"><span>کدِ فعال‌سازی</span><b dir="ltr">' + esc(info.code) + '</b></div>';
        }
        var d = document.createElement('div');
        d.id = 'apx-ro-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('dir', 'rtl');
        d.innerHTML = '<div class="apx-ro-card">' +
            '<div class="apx-ro-ico"><i class="fas ' + (guest ? 'fa-hourglass-end' : 'fa-lock') + '"></i></div>' +
            '<h3>' + title + '</h3>' +
            (fromAction ? '<p class="apx-ro-act">این ثبت انجام نشد.</p>' : '') +
            '<p>' + body + '</p>' + (rows ? '<div class="apx-ro-rows">' + rows + '</div>' : '') +
            '<div class="apx-ro-btns">' +
            (guest
                ? '<button type="button" class="pri" data-ro="act"><i class="fas fa-user-plus"></i> ساختِ حساب با کدِ فعال‌سازی</button>' +
                  '<button type="button" data-ro="login"><i class="fas fa-right-to-bracket"></i> ورود به حساب</button>'
                : '<button type="button" class="pri" data-ro="recheck"><i class="fas fa-rotate-right"></i> بررسیِ دوبارهٔ اعتبار</button>') +
            '<button type="button" data-ro="json"><i class="fas fa-download"></i> دانلودِ اطلاعات (JSON)</button>' +
            '<button type="button" data-ro="x">بستن</button></div>' +
            '<div class="apx-ro-msg" aria-live="polite"></div></div>';
        d.addEventListener('click', function (ev) {
            if (ev.target === d) { close(); return; }
            var b = ev.target.closest ? ev.target.closest('[data-ro]') : null; if (!b) return;
            var k = b.getAttribute('data-ro'), msg = d.querySelector('.apx-ro-msg');
            if (k === 'x') close();
            else if (k === 'json') exportJson();
            else if (k === 'act' || k === 'login') {
                close();
                try { if (window.APEX_GUEST && window.APEX_GUEST.activate) window.APEX_GUEST.activate(null, k === 'act' ? 'register' : 'login'); } catch (e) {}
            } else if (k === 'recheck') {
                b.disabled = true; if (msg) msg.textContent = 'در حالِ بررسی با سرور…';
                Promise.resolve().then(function () { return info.recheck ? info.recheck() : null; }).then(function (res) {
                    b.disabled = false;
                    if (!reasons.license) { close(); return; }
                    if (msg) msg.textContent = (res === null || res === false) ? 'اتصال به سرور برقرار نشد؛ اینترنت را بررسی کنید.' : 'اعتبار هنوز تمدید نشده است.';
                }, function () { b.disabled = false; if (msg) msg.textContent = 'اتصال به سرور برقرار نشد؛ اینترنت را بررسی کنید.'; });
            }
        });
        document.body.appendChild(d);
        try { d.querySelector('[data-ro]').focus(); } catch (e) {}
    }

    // ── لایهٔ ۱: دکمه‌های ثبت/ذخیره/حذف ──
    var FREE_ZONE = '#apx-ro-dlg, #auth-screen-overlay, #apex-root, .apx-ov, #apex-license-lock, #apex-lic-lock, #apx-guest-bar, #jouya-pp-overlay, .jouya-pp-bar, #app-lock-screen, .app-lock-screen, #apx-lock, #app-lock-overlay, #apx-lk-dlg';
    var WRITE_CALL = /\b(save|submit|delete|remove|confirm|import|restore|apply(?!Filter)|record|register|transfer)[A-Za-z]*\s*\(/i;
    var WRITE_TXT = /^\s*(ثبت|ذخیره|حذف|تأیید|تایید|ثبت و چاپ|ذخیره و چاپ)/;
    var SAFE_TXT = /(دانلود|چاپ|گزارش|PDF|Excel|JSON|بستن|لغو|انصراف|جستجو|فیلتر|نمایش|بازگشت|خروج|ورود|print|export|download|search|filter|cancel|close|preview)/i;
    function isWrite(el) {
        if (!el || (el.closest && el.closest(FREE_ZONE))) return false;
        var txt = (el.textContent || el.value || '').replace(/\s+/g, ' ').trim();
        var oc = (el.getAttribute('onclick') || '') + ' ' + (el.id || '');
        if (SAFE_TXT.test(txt) || /export|print|download|backup|search|filter|close|cancel|preview|report|billRegisterProduct/i.test(oc)) return false;
        if (WRITE_CALL.test(oc) || /(^|[-_\s])(save|submit|delete)([-_\s]|$)/i.test(el.id || '')) return true;
        var inForm = !!(el.closest && el.closest('form, .modal, [class*="modal"], .bill-actionbar, .form-actions, .section form, .apex-dlg, .swal2-actions'));
        if (inForm && (el.type === 'submit' || WRITE_TXT.test(txt))) return true;
        return false;
    }
    function onClick(e) {
        if (!e.isTrusted) return;
        lastAct = Date.now();
        if (!active()) return;
        var el = e.target && e.target.closest ? e.target.closest('button, [role="button"], a, input[type="submit"], input[type="button"]') : null;
        if (!el || !isWrite(el)) return;
        e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
        dialog(true);
    }
    window.addEventListener('click', onClick, true);
    ['pointerdown', 'keydown', 'submit', 'touchend'].forEach(function (t) {
        window.addEventListener(t, function (e) { if (e.isTrusted) lastAct = Date.now(); }, true);
    });

    // ── لایهٔ ۲: نوشتن‌های db که کاربر آغاز کرده (پشتیبان؛ همگام‌سازی از db استفاده نمی‌کند) ──
    var DB_WRITE = /^(save|update|delete|add|remove|import|set|adjust|rename|create)[A-Z]/;
    var DB_SKIP = { updateDashboard: 1, updateLowStockCount: 1, setActiveWarehouseId: 1 };
    function hookDb() {
        var d = null;
        try { d = (typeof db !== 'undefined' && db) ? db : window.db; } catch (e) { d = window.db; }
        if (!d || d.__apxRo) return !!d;
        var names = {}, p = d;
        while (p && p !== Object.prototype) { Object.getOwnPropertyNames(p).forEach(function (n) { names[n] = 1; }); p = Object.getPrototypeOf(p); }
        Object.keys(names).forEach(function (n) {
            if (!DB_WRITE.test(n) || DB_SKIP[n] || typeof d[n] !== 'function') return;
            var orig = d[n];
            d[n] = function () {
                if (active() && (Date.now() - lastAct) < WINDOW_MS) {
                    setTimeout(function () { dialog(true); }, 0);
                    return { success: false, error: 'read_only', message: 'ثبت در حالتِ فقط‌خواندنی بسته است.' };
                }
                return orig.apply(this, arguments);
            };
        });
        d.__apxRo = true;
        return true;
    }
    (function retry(n) { if (!hookDb() && n < 80) setTimeout(function () { retry(n + 1); }, 250); })(0);

    var css = document.createElement('style'); css.id = 'apex-2114-ro-css';
    css.textContent =
        '#apx-ro-dlg{position:fixed;inset:0;z-index:2147483600;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit;}' +
        '#apx-ro-dlg .apx-ro-card{width:100%;max-width:420px;max-height:92vh;overflow:auto;background:#fff;color:#0f172a;border-radius:18px;padding:20px 18px 16px;box-shadow:0 18px 50px rgba(0,0,0,.25);text-align:center;}' +
        '#apx-ro-dlg .apx-ro-ico{width:54px;height:54px;margin:0 auto 10px;border-radius:16px;background:#fff7ed;color:#ea580c;display:flex;align-items:center;justify-content:center;font-size:23px;}' +
        '#apx-ro-dlg h3{margin:0 0 8px;font-size:16.5px;}' +
        '#apx-ro-dlg p{margin:0 0 12px;font-size:13px;line-height:2;color:#475569;}' +
        '#apx-ro-dlg .apx-ro-act{color:#dc2626;font-weight:700;margin-bottom:6px;}' +
        '#apx-ro-dlg .apx-ro-rows{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:6px 12px;margin:0 0 12px;text-align:right;font-size:12.5px;}' +
        '#apx-ro-dlg .apx-ro-row{display:flex;justify-content:space-between;gap:10px;padding:4px 0;}#apx-ro-dlg .apx-ro-row span{color:#64748b;}' +
        '#apx-ro-dlg .apx-ro-btns{display:grid;gap:7px;}' +
        '#apx-ro-dlg .apx-ro-btns button{border:1px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:11px;min-height:42px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:7px;}' +
        '#apx-ro-dlg .apx-ro-btns button.pri{background:#1E3A5F;border-color:#1E3A5F;color:#fff;}' +
        '#apx-ro-dlg .apx-ro-btns button:disabled{opacity:.6;}' +
        '#apx-ro-dlg .apx-ro-msg{min-height:18px;margin-top:8px;font-size:12px;color:#b45309;}' +
        'body.dark-mode #apx-ro-dlg{background:rgba(0,0,0,.6);}' +
        'body.dark-mode #apx-ro-dlg .apx-ro-card{background:#1F201D;color:#F2F1EC;border:1px solid #34352F;}' +
        'body.dark-mode #apx-ro-dlg p{color:#A3A29A;}' +
        'body.dark-mode #apx-ro-dlg .apx-ro-ico{background:#292927;color:#FF852F;}' +
        'body.dark-mode #apx-ro-dlg .apx-ro-rows{background:#292927;border-color:#34352F;}body.dark-mode #apx-ro-dlg .apx-ro-row span{color:#A3A29A;}' +
        'body.dark-mode #apx-ro-dlg .apx-ro-btns button{background:#11120F;border-color:#34352F;color:#F2F1EC;}' +
        'body.dark-mode #apx-ro-dlg .apx-ro-btns button.pri{background:#FF852F;border-color:#FF852F;color:#11120F;}' +
        'body.dark-mode #apx-ro-dlg .apx-ro-msg{color:#FFB269;}';
    (document.head || document.documentElement).appendChild(css);

    window.APEX_RO = {
        enable: function (reason, info) {
            var was = !!reasons[reason];
            reasons[reason] = info || {};
            hookDb();
            try { document.documentElement.classList.add('apx-ro-on'); } catch (e) {}
            // یک‌بار در هر نشست، هنگامِ ورود به این حالت، پیام دیده شود
            if (!was && !shownOnce[reason]) {
                shownOnce[reason] = true;
                var show = function () { if (reasons[reason] && !document.getElementById('apx-ro-dlg')) dialog(false); };
                if (document.body) setTimeout(show, 400); else document.addEventListener('DOMContentLoaded', function () { setTimeout(show, 400); });
            }
        },
        disable: function (reason) {
            if (!reasons[reason]) return;
            delete reasons[reason];
            if (!active()) { try { document.documentElement.classList.remove('apx-ro-on'); } catch (e) {} close(); }
        },
        active: active,
        reasons: function () { return Object.keys(reasons); },
        show: function () { dialog(false); },
        _isWrite: isWrite
    };
})();
// اگر نگهبانِ لیسنس پیش از این فایل صفحهٔ قفل را ساخته بود، دوباره ارزیابی شود تا به حالتِ فقط‌خواندنی برود
setTimeout(function () {
    try { if (document.getElementById('apex-license-lock') && !document.querySelector('#apex-license-lock[data-pending]') && window.APEXLicenseGuard) window.APEXLicenseGuard.apply(); } catch (e) {}
    try { if (document.getElementById('apex-lic-lock') && window.ApexLicenseGuard) window.ApexLicenseGuard.evaluate(); } catch (e) {}
}, 0);

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.14) امور مالی: چهار تب در یک ردیف با آیکن بالای نام (منعطف برای همهٔ اندازه‌ها)
//                صفحهٔ قفلِ برنامه: سبک و روان (بی‌انیمیشنِ پس‌زمینه و بی‌فیلترِ blur)
//  فقط ظاهر عوض می‌شود؛ منطقِ تب‌ها و منطقِ قفل (رمز، رمزِ مدیر، کدهای بازیابی) دست نخورده است.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2114ui) return; window.__apx2114ui = true;
    var T = '#financial .financial-tabs-centered:not(#_x)', B = 'body.dark-mode ';
    var css = document.createElement('style'); css.id = 'apex-2114-ui-css';
    css.textContent = [
        // ── تب‌های امور مالی ──
        T + '{display:grid !important;grid-template-columns:repeat(4,minmax(0,1fr)) !important;gap:7px !important;padding:4px 8px !important;max-width:760px !important;margin:0 auto !important;width:100% !important;box-sizing:border-box !important;flex-wrap:nowrap !important;}',
        T + ' > .fin-tab:not(#_y){display:flex !important;flex-direction:column !important;align-items:center !important;justify-content:center !important;gap:6px !important;min-height:66px !important;height:auto !important;padding:9px 4px 8px !important;width:auto !important;min-width:0 !important;max-width:none !important;margin:0 !important;flex:none !important;font-size:12.5px !important;line-height:1.35 !important;white-space:normal !important;text-align:center !important;overflow-wrap:anywhere !important;border-radius:14px !important;}',
        T + ' > .fin-tab:not(#_y) > i{font-size:20px !important;margin:0 !important;line-height:1 !important;width:auto !important;height:auto !important;}',
        T + ' > .fin-tab[data-tab="cashbox"]:not(#_y){order:1 !important;}',
        T + ' > .fin-tab[data-tab="employee-management"]:not(#_y){order:2 !important;}',
        T + ' > .fin-tab[data-tab="partners"]:not(#_y){order:3 !important;}',
        T + ' > .fin-tab[data-tab="expenses"]:not(#_y){order:4 !important;}',
        '@media (max-width:420px){' + T + '{gap:5px !important;padding:4px 4px !important;}' + T + ' > .fin-tab:not(#_y){min-height:60px !important;font-size:11.5px !important;gap:5px !important;padding:8px 2px 7px !important;border-radius:12px !important;}' + T + ' > .fin-tab:not(#_y) > i{font-size:18px !important;}}',
        '@media (max-width:340px){' + T + ' > .fin-tab:not(#_y){font-size:10.5px !important;min-height:56px !important;}' + T + ' > .fin-tab:not(#_y) > i{font-size:16px !important;}}'

    ].join('\n');
    (document.head || document.documentElement).appendChild(css);

    // ورودِ سریع‌تر پس از رمزِ درست (همان کارها، بی‌انتظارِ ۱٫۱ ثانیه‌ای)
    function fastUnlock() {
        var f = window._lockUnlockSuccess;
        if (typeof f !== 'function') return false;
        if (f.__apxFast) return true;
        var w = function (viaRecovery) {
            try {
                var overlay = document.getElementById('app-lock-overlay');
                var card = overlay ? overlay.querySelector('.jlk-card') : null;
                var inp = document.getElementById('app-lock-input');
                var err = document.getElementById('app-lock-error');
                var sup = document.getElementById('app-lock-support');
                if (err) err.textContent = '';
                if (sup) sup.style.display = 'none';
                if (inp) inp.value = '';
                window.__appUnlocked = true;
                if (card) card.classList.add('jlk-success');
                if (viaRecovery) { try { if (typeof ssbShowMsg === 'function') ssbShowMsg('ورود با کدِ بازیابی انجام شد. لطفاً از بخش «امنیت» رمز عبور را به‌روزرسانی کنید.'); } catch (_) {} }
                setTimeout(function () {
                    if (overlay) { overlay.style.display = 'none'; overlay.classList.remove('jlk-fadeout'); }
                    if (card) card.classList.remove('jlk-success');
                }, 120);
            } catch (e) { return f.apply(this, arguments); }
        };
        w.__apxFast = true;
        window._lockUnlockSuccess = w;
        return true;
    }
    (function retry(n) { if (!fastUnlock() && n < 40) setTimeout(function () { retry(n + 1); }, 250); })(0);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.15) داشبورد مطابقِ طرحِ v9: کارت‌های نرم، دسترسیِ سریع با کاشیِ رنگی، نمودار با
//  دکمه‌های قرصی، «آخرین معاملات» و «گردشِ محصولات» به‌شکلِ ردیف‌های فهرست، فهرست‌ها با آیکنِ رنگی،
//  دکمهٔ انتخاب‌شدهٔ نوارِ پایین نارنجی، و انتخابِ ماژول فقط برای حساب‌های چندماژوله.
//  فقط ظاهر: همهٔ دکمه‌ها همان کارِ قبلی را می‌کنند؛ هیچ محاسبه یا داده‌ای عوض نمی‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2115dash) return; window.__apx2115dash = true;

    var D = '#dashboard', X = ':not(#_x)', DK = 'body.dark-mode ';
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    // رنگ‌های چهارگانهٔ v9 (نارنجی، بنفش، آبی، سرخ)
    var HUES = [['#AE4400', '#FF8B3020', '#FF9449'], ['#7842CB', '#A274FF20', '#B994FF'], ['#176BD4', '#3294FF20', '#66ACFF'], ['#D63139', '#FF54541C', '#FF6262']];
    var css = [];
    function hue(sel, i) {
        css.push(sel + X + '{--apx-hue:' + HUES[i][0] + ';--apx-soft:' + HUES[i][1] + ';}');
        css.push(DK + sel + X + '{--apx-hue:' + HUES[i][2] + ';}');
    }

    // ── پایه ──
    css.push(D + X + '{--apx-bg:#F5F5F3;--apx-paper:#FFFFFF;--apx-ink:#21211F;--apx-muted:#646460;--apx-line:#E8E7E3;--apx-tint:#F1F1EE;--apx-acc:#AE4400;}');
    css.push(DK + D + X + '{--apx-bg:#101010;--apx-paper:#1E1E1E;--apx-ink:#FAF9F6;--apx-muted:#BBB9B4;--apx-line:#333333;--apx-tint:#292927;--apx-acc:#FF9449;}');
    css.push(D + '.section.active' + X + ',' + D + X + ' .nd-grid{background:var(--apx-bg) !important;}');

    // ── کارت‌ها ──
    css.push(D + ' .nd-card' + X + '{background:var(--apx-paper) !important;border:1px solid var(--apx-line) !important;border-radius:18px !important;box-shadow:none !important;overflow:hidden;}');
    css.push(D + ' .nd-card' + X + ' > .nd-card-head{background:transparent !important;border:0 !important;padding:12px 14px 4px !important;min-height:0 !important;}');
    css.push(D + ' .nd-card' + X + ' .nd-card-title{font-size:15px !important;font-weight:800 !important;color:var(--apx-ink) !important;}');
    css.push(D + ' .nd-card' + X + ' .nd-seeall{background:transparent !important;border:0 !important;color:var(--apx-acc) !important;font-size:12px !important;font-weight:700 !important;padding:2px 4px !important;box-shadow:none !important;}');
    css.push(D + ' .nd-card' + X + ' .apx-dc-x{color:var(--apx-muted) !important;background:transparent !important;opacity:.7;}');
    css.push(D + ' .nd-card' + X + ' > .nd-card-body{padding:8px 14px 14px !important;background:transparent !important;}');

    // ── سرِ داشبورد: نامِ کسب‌وکار + جستجو (بی‌شعار) ──
    css.push(D + X + ' .nd-headrow{display:flex !important;flex-direction:column !important;align-items:stretch !important;gap:10px !important;height:auto !important;}');
    css.push(D + X + ' .nd-brand{display:flex !important;align-items:center !important;gap:10px !important;min-height:0 !important;width:auto !important;}');
    css.push(D + X + ' .nd-brand .dsi-logo-wrap{width:40px !important;height:40px !important;min-width:40px !important;border-radius:12px !important;background:#FF8B301C !important;color:var(--apx-acc) !important;border:0 !important;box-shadow:none !important;display:flex !important;align-items:center !important;justify-content:center !important;overflow:hidden;}');
    css.push(D + X + ' .nd-brand .dsi-logo-wrap i{font-size:18px !important;color:var(--apx-acc) !important;}');
    css.push(D + X + ' .nd-brand .dsi-logo-wrap img{width:100% !important;height:100% !important;object-fit:cover !important;}');
    css.push(D + X + ' .nd-brand .dsi-name{font-size:clamp(15px,4.4vw,21px) !important;font-weight:800 !important;color:var(--apx-ink) !important;line-height:1.35 !important;white-space:normal !important;overflow-wrap:anywhere !important;}');
    css.push(D + X + ' .nd-brand .nd-brand-text{min-width:0 !important;flex:1 1 auto !important;}');
    css.push(D + X + ' .nd-search{width:100% !important;}');
    css.push(D + X + ' .nd-search-hint{display:none !important;}');
    css.push('@media (min-width:900px){' + D + X + ' .nd-headrow{flex-direction:row !important;align-items:center !important;}' + D + X + ' .nd-search{width:44% !important;flex:none !important;}' + D + X + ' .nd-brand{flex:1 1 auto !important;}}');
    css.push(D + X + ' .nd-search-row{background:var(--apx-paper) !important;border:1px solid var(--apx-line) !important;border-radius:13px !important;min-height:44px !important;box-shadow:none !important;}');
    css.push(D + X + ' .nd-search-row input{background:transparent !important;color:var(--apx-ink) !important;border:0 !important;box-shadow:none !important;}');
    css.push(D + X + ' .nd-search-row:focus-within{border-color:#FF852F !important;}');

    // ── دسترسیِ سریع: کاشی‌های رنگی ──
    css.push(D + X + ' .nd-qa-row{display:grid !important;grid-template-columns:repeat(4,minmax(0,1fr)) !important;gap:10px 4px !important;}');
    css.push('@media (min-width:760px){' + D + X + ' .nd-qa-row{grid-template-columns:repeat(8,minmax(0,1fr)) !important;}}');
    css.push(D + X + ' .nd-qa{display:flex !important;flex-direction:column !important;align-items:center !important;justify-content:flex-start !important;gap:6px !important;background:transparent !important;border:0 !important;box-shadow:none !important;padding:2px 0 !important;min-width:0 !important;width:auto !important;height:auto !important;min-height:0 !important;color:var(--apx-ink) !important;font-size:12px !important;font-weight:700 !important;line-height:1.5 !important;text-align:center !important;white-space:normal !important;}');
    css.push(D + X + ' .nd-qa::before,' + D + X + ' .nd-qa::after{display:none !important;}');
    css.push(D + X + ' .nd-qa > i{width:42px !important;height:42px !important;border-radius:13px !important;display:flex !important;align-items:center !important;justify-content:center !important;font-size:17px !important;background:var(--apx-soft) !important;color:var(--apx-hue) !important;margin:0 !important;position:relative;}');
    css.push(D + X + ' .nd-qa > span{display:block !important;width:100% !important;max-width:none !important;min-width:0 !important;color:var(--apx-ink) !important;font-size:12px !important;word-break:normal !important;overflow-wrap:break-word !important;white-space:normal !important;writing-mode:horizontal-tb !important;}');
    css.push(D + X + ' .nd-qa{width:100% !important;max-width:none !important;flex:none !important;}');
    // جدول‌های باقی‌مانده (مثلِ «قرائتِ میتر»ِ پمپ) و دکمهٔ «نرخ ارز، خزانه‌ها…»
    css.push(D + X + ' .nd-card table thead th{background:var(--apx-tint) !important;color:var(--apx-muted) !important;font-weight:600 !important;border:0 !important;}');
    css.push(D + X + ' .nd-card table td{border-color:var(--apx-line) !important;color:var(--apx-ink);}');
    css.push(D + X + ' .jouya-info-toggle{background:var(--apx-tint) !important;color:var(--apx-ink) !important;border:1px solid var(--apx-line) !important;border-radius:12px !important;box-shadow:none !important;}');
    css.push(D + X + ' .jouya-info-toggle i{color:var(--apx-acc) !important;}');
    css.push(D + X + ' .nd-qa:hover > i{filter:brightness(1.05);}');
    for (var q = 0; q < 8; q++) hue(D + ' .nd-qa-row > .nd-qa:nth-child(' + (q + 1) + ')', q % 4);

    // ── نمودار: دکمه‌های قرصی و ردیفِ آمار ──
    css.push(D + X + ' .weekly-period-btns{background:var(--apx-bg) !important;border-radius:10px !important;padding:3px !important;gap:2px !important;display:inline-flex !important;border:0 !important;}');
    css.push(D + X + ' .wk-btn{background:transparent !important;border:0 !important;color:var(--apx-muted) !important;font-size:11.5px !important;min-height:29px !important;padding:0 10px !important;border-radius:8px !important;box-shadow:none !important;}');
    css.push(D + X + ' .wk-btn.active{background:#FF852F !important;color:#221508 !important;font-weight:800 !important;}');
    css.push(D + X + ' .weekly-chart-legend{color:var(--apx-muted) !important;font-size:11px !important;}');
    css.push(D + X + ' .weekly-chart-footer{border-top:1px solid var(--apx-line) !important;margin-top:10px !important;padding-top:8px !important;display:grid !important;grid-template-columns:repeat(auto-fit,minmax(0,1fr)) !important;gap:0 !important;background:transparent !important;}');
    css.push(D + X + ' .wk-footer-item{text-align:center !important;background:transparent !important;border:0 !important;padding:2px 4px !important;}');
    css.push(D + X + ' .wk-footer-item + .wk-footer-item{border-inline-start:1px solid var(--apx-line) !important;}');
    css.push(D + X + ' .wk-footer-label{display:block !important;color:var(--apx-muted) !important;font-size:11px !important;}');
    css.push(D + X + ' .wk-footer-val{display:block !important;color:var(--apx-ink) !important;font-size:15px !important;font-weight:800 !important;}');

    // ── وضعیتِ مالی ──
    css.push(D + X + ' .nd-fin-row{border:0 !important;border-top:1px solid var(--apx-line) !important;padding:9px 2px !important;background:transparent !important;}');
    css.push(D + X + ' .nd-fin-row:first-child{border-top:0 !important;}');
    css.push(D + X + ' .nd-fin-label{color:var(--apx-muted) !important;font-size:12.5px !important;font-weight:700 !important;}');
    css.push(D + X + ' .nd-fin-vals .nd-money{background:transparent !important;border:0 !important;padding:0 !important;}');
    css.push(D + X + ' .nd-fin-vals .nd-money b{color:var(--apx-ink) !important;font-size:15px !important;}');
    css.push(D + X + ' .nd-fin-vals .nd-money i{color:var(--apx-muted) !important;font-style:normal !important;font-size:11px !important;}');

    // ── فهرست‌ها: شبکهٔ دوستونه با آیکنِ رنگی ──
    css.push(D + X + ' .nd-list-grid{display:grid !important;grid-template-columns:1fr 1fr !important;gap:6px !important;}');
    css.push(D + X + ' .nd-lbtn{justify-content:flex-start !important;text-align:right !important;background:var(--apx-tint) !important;border:1px solid var(--apx-line) !important;border-inline-start-width:1px !important;border-radius:11px !important;min-height:44px !important;padding:8px 10px !important;font-size:12px !important;font-weight:700 !important;color:var(--apx-ink) !important;box-shadow:none !important;gap:8px !important;}');
    css.push(D + X + ' .nd-lbtn::before,' + D + X + ' .nd-lbtn::after{display:none !important;}');
    css.push(D + X + ' .nd-lbtn > i{color:var(--apx-hue) !important;font-size:15px !important;}');
    for (var l = 0; l < 12; l++) hue(D + ' .nd-list-grid > .nd-lbtn:nth-child(' + (l + 1) + ')', l % 4);

    // ── ردیف‌های «آخرین معاملات» / «گردشِ محصولات» (v9) ──
    css.push(D + ' .apx-dl' + X + '{display:block;}');
    css.push(D + ' table.apx-dl-hide' + X + '{display:none !important;}');
    css.push('.apx-lr{width:100%;display:flex;align-items:center;gap:9px;text-align:right;padding:10px 3px;min-height:58px;border:0;border-radius:0;background:transparent;position:relative;cursor:pointer;color:var(--apx-ink);font:inherit;overflow-wrap:anywhere;}');
    css.push('.apx-lr + .apx-lr{border-top:1px solid var(--apx-line);}');
    css.push('.apx-lr:hover{background:rgba(136,136,136,.07);}');
    css.push('.apx-lr::before{content:"";width:4px;height:34px;border-radius:9px;background:var(--apx-hue);flex:none;}');
    css.push('.apx-lr .apx-lt{width:32px;height:32px;border-radius:10px;background:var(--apx-soft);color:var(--apx-hue);display:flex;align-items:center;justify-content:center;flex:none;font-size:14px;}');
    css.push('.apx-lr .apx-lg{flex:1 1 auto;min-width:0;}');
    css.push('.apx-lr .apx-lg b,.apx-lr .apx-le b{display:block;font-size:13px;font-weight:800;color:var(--apx-ink);}');
    css.push('.apx-lr small{display:block;font-size:11px;color:var(--apx-muted);margin-top:1px;}');
    css.push('.apx-lr .apx-le{text-align:left;max-width:44%;flex:none;}');
    css.push('.apx-lr .apx-le small{color:var(--apx-hue);}');
    css.push('.apx-lr-c0{--apx-hue:#AE4400;--apx-soft:#FF8B3020;}.apx-lr-c1{--apx-hue:#7842CB;--apx-soft:#A274FF20;}.apx-lr-c2{--apx-hue:#176BD4;--apx-soft:#3294FF20;}.apx-lr-c3{--apx-hue:#D63139;--apx-soft:#FF54541C;}');
    css.push(DK + '.apx-lr-c0{--apx-hue:#FF9449;}' + DK + '.apx-lr-c1{--apx-hue:#B994FF;}' + DK + '.apx-lr-c2{--apx-hue:#66ACFF;}' + DK + '.apx-lr-c3{--apx-hue:#FF6262;}');
    css.push('.apx-dl-empty{padding:14px 4px;text-align:center;color:var(--apx-muted);font-size:12px;}');

    // ── انتخابِ ماژول (فقط حسابِ چندماژوله) ──
    css.push('#apx-modpick{flex:none;height:40px;border:1px solid var(--apx-line);background:var(--apx-paper);color:var(--apx-ink);border-radius:11px;padding:0 8px;font:inherit;font-size:13px;cursor:pointer;max-width:46%;}');
    css.push('#apx-modpick:focus-visible{outline:2px solid #FF852F;}');

    // ── نوارِ پایین: دکمهٔ انتخاب‌شده نارنجی (همهٔ بخش‌ها) ──
    css.push('.bottom-nav .nav-btn.active' + X + '{background:#FF852F !important;color:#251607 !important;border-radius:14px !important;box-shadow:none !important;}');
    css.push('.bottom-nav .nav-btn.active' + X + ' i,.bottom-nav .nav-btn.active' + X + ' span{color:#251607 !important;}');

    var st = document.createElement('style'); st.id = 'apex-2115-dash-css'; st.textContent = css.join('\n');
    (document.head || document.documentElement).appendChild(st);

    // ── تبدیلِ جدول‌های داشبورد به ردیف‌های فهرست ──
    var TYPE_HUE = { 'فروش': 0, 'خرید': 1, 'دریافت': 2, 'پرداخت': 3, 'برگشت از فروش': 0, 'برگشت از خرید': 1, 'سفارش': 2, 'مصرف': 3 };
    var TYPE_ICON = { 'فروش': 'fa-bag-shopping', 'خرید': 'fa-cart-shopping', 'دریافت': 'fa-download', 'پرداخت': 'fa-upload', 'برگشت از فروش': 'fa-arrow-left-long', 'برگشت از خرید': 'fa-arrow-right-long', 'سفارش': 'fa-file-import', 'مصرف': 'fa-file-invoice' };
    var _txMap = null, _txAt = 0;
    function txById(id) {
        if (!_txMap || Date.now() - _txAt > 1500) {
            _txMap = {}; _txAt = Date.now();
            try { ((typeof db !== 'undefined' && db) ? db : window.db).getTransactions().forEach(function (t) { if (t) _txMap[String(t.id)] = t; }); } catch (e) {}
        }
        return _txMap[String(id)] || null;
    }
    function when(tx) {
        if (!tx) return '';
        var d = String(tx.date || '').trim();
        return d;
    }
    function convert(table, kind) {
        if (!table || !table.tBodies[0]) return;
        var body = table.tBodies[0], host = table.parentNode;
        var list = host.querySelector(':scope > .apx-dl[data-k="' + kind + '"]');
        if (!list) { list = document.createElement('div'); list.className = 'apx-dl'; list.setAttribute('data-k', kind); host.insertBefore(list, table); }
        table.classList.add('apx-dl-hide');
        var rows = [].slice.call(body.rows), h = '';
        rows.forEach(function (tr, i) {
            var c = tr.cells;
            if (c.length < 3) { h += '<div class="apx-dl-empty">' + esc(tr.textContent.trim()) + '</div>'; return; }
            var t = (c[0].textContent || '').trim();
            var oc = tr.getAttribute('onclick') || '';
            var m = oc.match(/viewTransaction\((['"]?)([^'")]+)\1\)/), tx = m ? txById(m[2]) : null;
            var hk = TYPE_HUE.hasOwnProperty(t) ? TYPE_HUE[t] : 2, ic = TYPE_ICON[t] || 'fa-receipt';
            var title, sub, amt, end;
            if (kind === 'recent') {
                title = (c[1].textContent || '').trim(); amt = (c[2].textContent || '').trim(); end = (c[3] ? c[3].textContent : '').trim();
                sub = t + (tx ? ' · ' + when(tx) : '');
            } else {   // گردشِ محصولات: جنس، نوع، طرفِ حساب، قیمت
                var qn = c[0].querySelector('.nd-mv-qty'), qt = qn ? (qn.textContent || '').trim() : '';   // (2.1.17) نام و مقدار جدا
                title = qn ? ((c[0].textContent || '').replace(qn.textContent || '', '').trim() + (qt ? ' — ' + qt : '')) : (c[0].textContent || '').trim(); t = (c[1].textContent || '').trim();
                hk = TYPE_HUE.hasOwnProperty(t) ? TYPE_HUE[t] : 2; ic = TYPE_ICON[t] || 'fa-box';
                sub = t + ' · ' + (c[2].textContent || '').trim(); amt = (c[3] ? c[3].textContent : '').trim(); end = '';
            }
            h += '<button type="button" class="apx-lr apx-lr-c' + hk + '" data-i="' + i + '"><span class="apx-lt"><i class="fas ' + ic + '"></i></span>' +
                '<span class="apx-lg"><b><bdi>' + esc(title) + '</bdi></b><small>' + esc(sub) + '</small></span>' +
                '<span class="apx-le"><b><bdi>' + esc(amt) + '</bdi></b>' + (end ? '<small>' + esc(end) + '</small>' : '') + '</span></button>';
        });
        list.innerHTML = h || '<div class="apx-dl-empty">موردی نیست.</div>';
        list.onclick = function (ev) {
            var b = ev.target.closest ? ev.target.closest('.apx-lr') : null; if (!b) return;
            var tr = body.rows[+b.getAttribute('data-i')]; if (tr) tr.click();
        };
    }
    function watch(sel, kind) {
        var t = document.querySelector(sel);
        if (!t || t.__apxDl) return !!t;
        t.__apxDl = true;
        var run = function () { try { convert(t, kind); } catch (e) {} };
        run();
        try { new MutationObserver(run).observe(t.tBodies[0] || t, { childList: true, subtree: true, characterData: true }); } catch (e) {}
        return true;
    }

    // ── انتخابِ ماژول در سرِ داشبورد ──
    function modPick() {
        var brand = document.querySelector('#dashboard .nd-brand');
        if (!brand) return;
        var P = window.APEX_PROFILE, list = [];
        try { list = (P && P.businesses) ? P.businesses() : []; } catch (e) { list = []; }
        var sel = document.getElementById('apx-modpick');
        // (2.1.32) «کسب‌وکارهای بیشتر من» (هستهٔ APEX) جای این انتخاب‌گر را گرفته است
        if (list.length < 2 || (P && P.moreBiz)) { if (sel) sel.remove(); return; }
        var cur = (window.APEX_BRIDGE && window.APEX_BRIDGE.module) || '';
        var sig = list.map(function (x) { return x.type + ':' + (x.title || ''); }).join('|') + '#' + cur;
        if (sel && sel.getAttribute('data-sig') === sig) return;
        if (!sel) { sel = document.createElement('select'); sel.id = 'apx-modpick'; sel.setAttribute('aria-label', 'تغییرِ ماژول'); brand.appendChild(sel); }
        sel.setAttribute('data-sig', sig);
        sel.innerHTML = list.map(function (x) { return '<option value="' + esc(x.type) + '"' + (x.type === cur ? ' selected' : '') + '>' + esc(x.title || x.type) + '</option>'; }).join('');
        sel.onchange = function () {
            var v = sel.value; if (v === cur) return;
            try { P.switchTo(v); } catch (e) {}
            setTimeout(function () { sel.value = cur; }, 300);
        };
    }

    function boot() {
        var a = watch('#dashboard .nd-recent table', 'recent');
        var b = watch('#dashboard .nd-moves table', 'moves');
        try { modPick(); } catch (e) {}
        return a && b;
    }
    (function retry(n) { if (!boot() && n < 60) setTimeout(function () { retry(n + 1); }, 500); })(0);
    setInterval(function () { try { modPick(); } catch (e) {} }, 30000);
    window.__apxDash = { boot: boot, modPick: modPick };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.15) امور مالی و گزارش‌ها مطابقِ طرحِ v9 (فقط ظاهر؛ منطق و محاسبات دست‌نخورده)
//  • خزانه‌ها: کارتِ «موجودیِ تمامیِ خزانه‌ها» با ارزها در ستون‌های جدا، دکمهٔ تبدیلِ ارزِ تمام‌عرض،
//    کارت‌های خزانه با لبهٔ نارنجی/زمینهٔ متناوب، دکمهٔ «خزانه جدید» نارنجیِ گرد.
//  • گزارش‌ها: «ارزها» در یک ردیف قرصی، فهرست‌های انتخاب دو ستونه، کارتِ نتیجه با ردیف‌های تمیز.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2115fr) return; window.__apx2115fr = true;
    var F = '#financial', R = '#reports', X = ':not(#_x)', DK = 'body.dark-mode ';
    var c = [];
    // پالت (همان v9)
    c.push(F + X + ',' + R + X + '{--apx-bg:#F5F5F3;--apx-paper:#FFFFFF;--apx-ink:#21211F;--apx-muted:#646460;--apx-line:#E8E7E3;--apx-tint:#F1F1EE;--apx-acc:#AE4400;--apx-green:#087963;}');
    c.push(DK + F + X + ',' + DK + R + X + '{--apx-bg:#101010;--apx-paper:#1E1E1E;--apx-ink:#FAF9F6;--apx-muted:#BBB9B4;--apx-line:#333333;--apx-tint:#282828;--apx-acc:#FF9449;--apx-green:#6FDFBE;}');

    // ── خزانه‌ها ──
    c.push(F + X + ' .fin-balance-bar{background:var(--apx-paper) !important;background-image:none !important;border:1px solid var(--apx-line) !important;border-radius:14px !important;box-shadow:none !important;padding:13px !important;display:flex !important;flex-direction:column !important;align-items:stretch !important;gap:10px !important;color:var(--apx-ink) !important;}');
    c.push('@media (min-width:760px){' + F + X + ' .fin-balance-bar{max-width:720px !important;margin-left:auto !important;margin-right:auto !important;}' + R + X + ' .rp-filterbar{max-width:760px !important;margin-left:auto !important;margin-right:auto !important;}}');
    c.push(F + X + ' .fin-balance-info{display:flex !important;flex-direction:column !important;align-items:center !important;gap:8px !important;width:100% !important;}');
    c.push(F + X + ' .fin-balance-label{color:var(--apx-ink) !important;font-size:15px !important;font-weight:800 !important;text-align:center !important;}');
    c.push(F + X + ' .fin-balance-amounts{display:flex !important;flex-wrap:wrap !important;justify-content:center !important;gap:0 !important;width:100% !important;}');
    c.push(F + X + ' .fin-bal-amt{flex:1 1 0 !important;min-width:0 !important;text-align:center !important;color:var(--apx-ink) !important;font-size:clamp(15px,4.5vw,19px) !important;font-weight:800 !important;padding:2px 6px !important;overflow-wrap:anywhere !important;background:transparent !important;}');
    c.push(F + X + ' .fin-bal-amt:not([style*="none"]) + .fin-bal-amt:not([style*="none"]){border-inline-start:1px solid var(--apx-line) !important;}');
    c.push(F + X + ' .fin-transfer-btn{position:static !important;inset:auto !important;transform:none !important;width:100% !important;min-height:37px !important;justify-content:center !important;background:transparent !important;border:1px solid var(--apx-line) !important;color:var(--apx-ink) !important;border-radius:11px !important;font-size:12px !important;font-weight:700 !important;box-shadow:none !important;gap:7px !important;margin:0 !important;}');
    c.push(F + X + ' .fin-transfer-btn i{color:var(--apx-green) !important;background:transparent !important;}');
    c.push(F + X + ' .fin-cb-card{background:var(--apx-paper) !important;background-image:none !important;border:1px solid var(--apx-line) !important;border-radius:16px !important;padding:12px 14px !important;min-height:84px !important;color:var(--apx-ink) !important;box-shadow:none !important;position:relative !important;}');
    c.push(F + X + ' #cash-boxes-list .fin-cb-card:nth-child(odd){box-shadow:2px -3px 0 -1px #FF8937 !important;}');
    c.push(F + X + ' #cash-boxes-list .fin-cb-card:nth-child(even){background:var(--apx-bg) !important;}');
    c.push(F + X + ' .fin-cb-name{color:var(--apx-ink) !important;font-size:16px !important;font-weight:800 !important;display:flex !important;align-items:center !important;gap:7px !important;overflow-wrap:anywhere !important;}');
    c.push(F + X + ' .fin-cb-name::before{content:"\\f555";font-family:"Font Awesome 6 Free","Font Awesome 5 Free";font-weight:900;font-size:14px;color:var(--apx-acc);flex:none;}');
    c.push(F + X + ' .fin-cb-balance{color:var(--apx-ink) !important;font-size:15px !important;font-weight:800 !important;text-align:left !important;margin-inline-start:21% !important;margin-top:2px !important;}');
    c.push(F + X + ' .fin-cb-kebab{background:transparent !important;border:0 !important;box-shadow:none !important;color:var(--apx-muted) !important;}');
    c.push(F + X + ' #floating-add-btn .person-fab-add,' + '#floating-add-btn' + X + ' .person-fab-add{background:#FF852F !important;color:#201509 !important;border:0 !important;box-shadow:0 5px 15px rgba(0,0,0,.2) !important;}');

    // ── گزارش‌ها: ارزها در یک ردیف ──
    c.push(R + X + ' .rp-filterbar{background:transparent !important;border:0 !important;box-shadow:none !important;}');
    c.push(R + X + ' .rp-cur-box{display:grid !important;grid-template-columns:auto repeat(3,minmax(0,1fr)) !important;align-items:center !important;gap:4px !important;padding:5px !important;background:var(--apx-paper) !important;border:1px solid var(--apx-line) !important;border-radius:13px !important;box-shadow:none !important;width:100% !important;box-sizing:border-box !important;}');
    c.push(R + X + ' .rp-cur-caption{padding:0 7px !important;font-weight:800 !important;font-size:12px !important;color:var(--apx-ink) !important;}');
    c.push(R + X + ' .rp-cur-btn{min-height:36px !important;padding:3px 4px !important;white-space:nowrap !important;border:1px solid transparent !important;border-radius:9px !important;background:transparent !important;color:var(--apx-ink) !important;font-size:12px !important;font-weight:700 !important;box-shadow:none !important;}');
    c.push(R + X + ' .rp-cur-btn.active{background:#FF872F !important;border-color:#FF872F !important;color:#23190E !important;}');
    c.push(R + X + ' .rp-cur-onebar{grid-column:1/-1 !important;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;}');
    c.push(R + X + ' .rp-cur-pill{border-radius:9px !important;min-height:30px !important;}');
    c.push(R + X + ' .rp-cur-pill.active{background:#FF872F !important;border-color:#FF872F !important;color:#23190E !important;}');
    // نوعِ گزارش و زمان کنارِ هم
    c.push(R + X + ' .rp-filterbar > .rp-filters-row{display:grid !important;grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:8px 9px !important;align-items:center !important;}');
    c.push(R + X + ' .rp-filterbar > .rp-filters-row > .rp-cur-group{grid-column:1/-1 !important;}');
    c.push(R + X + ' .rp-filterbar > .rp-filters-row > .rp-group{min-width:0 !important;width:auto !important;flex:none !important;margin:0 !important;}');
    c.push(R + X + ' .rp-select,' + R + X + ' .rp-input{height:44px !important;border-radius:11px !important;background:var(--apx-paper) !important;border:1px solid var(--apx-line) !important;color:var(--apx-ink) !important;font-size:13px !important;box-shadow:none !important;width:100% !important;min-width:0 !important;text-overflow:ellipsis;}');
    c.push(R + X + ' .rp-label{color:var(--apx-ink) !important;font-weight:700 !important;}');
    c.push(R + X + ' input[type=checkbox]{accent-color:#FF852F !important;}');
    // کارتِ نتیجه
    c.push(R + X + ' .rp-persons-card,' + R + X + ' .pdc-card{background:var(--apx-paper) !important;border:1px solid var(--apx-line) !important;border-radius:16px !important;box-shadow:none !important;}');
    c.push(R + X + ' .pdc-card > .dash-card-head{background:transparent !important;border:0 !important;padding:10px 12px !important;}');
    c.push(R + X + ' .pdc-card .dash-card-title{color:var(--apx-ink) !important;font-size:14px !important;font-weight:800 !important;}');
    c.push(R + X + ' .pdc-card .dash-card-title i{color:var(--apx-acc) !important;}');
    c.push(R + X + ' .pdc-rows{border:1px solid var(--apx-line) !important;border-radius:12px !important;overflow:hidden !important;background:transparent !important;}');
    c.push(R + X + ' .pdc-row{min-height:43px !important;padding:7px 8px !important;border:0 !important;border-top:1px solid var(--apx-line) !important;background:transparent !important;font-size:12px !important;color:var(--apx-ink) !important;}');
    c.push(R + X + ' .pdc-rows > .pdc-row:first-child{border-top:0 !important;}');
    c.push(R + X + ' .pdc-row-label{font-weight:800 !important;color:var(--apx-ink) !important;}');
    c.push(R + X + ' .pdc-row:last-child .pdc-row-label{color:var(--apx-acc) !important;}');
    c.push(R + X + ' .rp-dl-btn{border:1px solid var(--apx-line) !important;background:transparent !important;color:var(--apx-acc) !important;min-height:31px !important;width:31px !important;border-radius:9px !important;box-shadow:none !important;}');

    var st = document.createElement('style'); st.id = 'apex-2115-finrep-css'; st.textContent = c.join('\n');
    (document.head || document.documentElement).appendChild(st);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.16) قفلِ برنامه: بازیابیِ رمز با ایمیلِ خودِ کاربر + بازکردن توسطِ تیمِ APEX + اثرِ انگشت
//  • «فراموشیِ رمز؟ بازیابی با ایمیل»: یک کدِ ۶ رقمی به ایمیلِ حساب فرستاده می‌شود؛ با کدِ درست،
//    کاربر رمزِ تازهٔ قفل را همین‌جا می‌سازد و وارد می‌شود. (فقط قفلِ همین دستگاه؛ هیچ داده‌ای پاک نمی‌شود)
//  • تیمِ APEX از سرور «اجازهٔ بازکردن» می‌دهد (admin_lock_reset)؛ صفحهٔ قفلِ دستگاهِ مالک با اینترنت
//    آن را یک‌بار مصرف می‌کند و همان فرمِ «رمزِ تازه» را نشان می‌دهد.
//  • اثرِ انگشت: ویندوز/وب با Windows Hello یا قفلِ دستگاه (WebAuthn)، اندروید با حسگرِ گوشی
//    (افزونهٔ BiometricAuthNative در APKِ تازه). از «تنظیمات ← امنیت» روشن می‌شود و فقط روی همین دستگاه است.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2116lock) return; window.__apx2116lock = true;

    var BIO_KEY = 'apx_bio_v1';
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function cfg() { return window.APEX_CONFIG || {}; }
    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
    function lockVisible() { var o = $('app-lock-overlay'); return !!(o && o.style.display && o.style.display !== 'none'); }
    function hash(p) { return (typeof _hashLockPass === 'function') ? _hashLockPass(p) : null; }
    function acctEmail() {
        try { var B = window.APEX_BRIDGE, S = B && B.session && B.session(); if (S && S.email) return String(S.email); } catch (e) {}
        try { var J = window.JouyaSync && window.JouyaSync.session && window.JouyaSync.session(); if (J && J.email) return String(J.email); } catch (e) {}
        try { var u = JSON.parse(lsGet('jouya_user_account') || 'null'); if (u && u.email) return String(u.email); } catch (e) {}
        return '';
    }
    function isStaff(e) { return /@apex-staff\.example\.com$/i.test(e || ''); }
    function maskEmail(e) { var m = String(e).split('@'); if (m.length !== 2) return e; var n = m[0]; return (n.length <= 2 ? n[0] + '*' : n.slice(0, 2) + '***' + n.slice(-1)) + '@' + m[1]; }
    function api(path, body) {
        var C = cfg(), url = C.supabaseUrl, key = C.supabaseAnonKey;
        if (!url || !key) return Promise.reject(new Error('no_server'));
        return fetch(url + path, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
            .then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} return { ok: r.ok, status: r.status, json: j }; }); });
    }
    function unlockDone(msg) {
        try { if (typeof _lockUnlockSuccess === 'function') _lockUnlockSuccess(false); else { var o = $('app-lock-overlay'); if (o) o.style.display = 'none'; window.__appUnlocked = true; } } catch (e) {}
        if (msg) setTimeout(function () { try { if (typeof ssbShowMsg === 'function') ssbShowMsg(msg); } catch (e) {} }, 250);
    }

    // ── پنجرهٔ کوچکِ روی صفحهٔ قفل ──
    function dlg(html) {
        close();
        var d = document.createElement('div'); d.id = 'apx-lk-dlg'; d.setAttribute('dir', 'rtl'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
        d.innerHTML = '<div class="apx-lk-card">' + html + '<div class="apx-lk-msg" aria-live="polite"></div></div>';
        d.addEventListener('click', function (e) { if (e.target === d) close(); });
        document.body.appendChild(d);
        var f = d.querySelector('input'); if (f) setTimeout(function () { try { f.focus(); } catch (e) {} }, 50);
        return d;
    }
    function close() { var d = $('apx-lk-dlg'); if (d) d.remove(); }
    function msg(t, bad) { var m = document.querySelector('#apx-lk-dlg .apx-lk-msg'); if (m) { m.textContent = t || ''; m.classList.toggle('bad', !!bad); } }

    // ── رمزِ تازهٔ قفل (پس از تأییدِ ایمیل یا اجازهٔ تیم) ──
    function newPassForm(reason) {
        var d = dlg('<div class="apx-lk-ico ok"><i class="fas fa-shield-check fa-shield-alt"></i></div><h3>رمزِ تازهٔ قفل</h3>' +
            '<p>' + esc(reason) + ' یک رمزِ تازه برای قفلِ همین دستگاه بسازید.</p>' +
            '<input type="password" id="apx-lk-n1" placeholder="رمزِ تازه (حداقل ۳ نویسه)" autocomplete="new-password">' +
            '<input type="password" id="apx-lk-n2" placeholder="تکرارِ رمزِ تازه" autocomplete="new-password">' +
            '<button type="button" class="pri" id="apx-lk-save"><i class="fas fa-check"></i> ثبتِ رمز و ورود</button>');
        var save = function () {
            var a = $('apx-lk-n1').value || '', b = $('apx-lk-n2').value || '';
            if (a.length < 3) { msg('رمز باید حداقل ۳ نویسه باشد.', true); return; }
            if (a !== b) { msg('تکرارِ رمز با رمز یکی نیست.', true); return; }
            var h = hash(a); if (!h) { msg('خطا در ساختِ رمز.', true); return; }
            lsSet('dbLockHash', h); lsSet('dbLockEnabled', '1');
            close(); unlockDone('رمزِ تازهٔ قفل ثبت شد ✓');
        };
        $('apx-lk-save').onclick = save;
        $('apx-lk-n2').addEventListener('keydown', function (e) { if (e.key === 'Enter') save(); });
        return d;
    }

    // ── بازیابی با ایمیل ──
    var lastSend = 0;
    function emailRecovery() {
        var em = acctEmail();
        if (!em) {
            dlg('<div class="apx-lk-ico"><i class="fas fa-envelope"></i></div><h3>بازیابی با ایمیل</h3><p>این دستگاه به حسابِ ابری وصل نیست، پس ایمیلی برای فرستادنِ کد نداریم. از کدهای بازیابی استفاده کنید یا با تیم APEX تماس بگیرید.</p><button type="button" data-x>بستن</button>');
            document.querySelector('#apx-lk-dlg [data-x]').onclick = close; return;
        }
        if (isStaff(em)) {
            dlg('<div class="apx-lk-ico"><i class="fas fa-user-tie"></i></div><h3>بازیابی با ایمیل</h3><p>این دستگاه با حسابِ کارمند وارد شده است. برای بازکردنِ قفل از مالکِ کسب‌وکار یا تیم APEX کمک بگیرید.</p><button type="button" data-x>بستن</button>');
            document.querySelector('#apx-lk-dlg [data-x]').onclick = close; return;
        }
        dlg('<div class="apx-lk-ico"><i class="fas fa-envelope-open-text"></i></div><h3>بازیابیِ رمز با ایمیل</h3>' +
            '<p>یک کدِ یک‌بارمصرف به ایمیلِ حسابِ شما <b dir="ltr">' + esc(maskEmail(em)) + '</b> فرستاده می‌شود.</p>' +
            '<button type="button" class="pri" id="apx-lk-send"><i class="fas fa-paper-plane"></i> فرستادنِ کد به ایمیل</button>' +
            '<div id="apx-lk-step2" hidden><input type="text" id="apx-lk-code" inputmode="numeric" maxlength="10" placeholder="کدِ ایمیل‌شده" dir="ltr" autocomplete="one-time-code">' +
            '<button type="button" class="pri" id="apx-lk-verify"><i class="fas fa-check"></i> تأییدِ کد</button></div>' +
            '<button type="button" data-x>بستن</button>');
        document.querySelector('#apx-lk-dlg [data-x]').onclick = close;
        var send = $('apx-lk-send');
        send.onclick = function () {
            if (Date.now() - lastSend < 60000) { msg('یک دقیقه صبر کنید و دوباره بفرستید.', true); return; }
            if (navigator.onLine === false) { msg('برای فرستادنِ کد به اینترنت نیاز است.', true); return; }
            send.disabled = true; msg('در حالِ فرستادن…');
            api('/auth/v1/otp', { email: em, create_user: false }).then(function (r) {
                send.disabled = false;
                if (r.ok) {
                    lastSend = Date.now(); $('apx-lk-step2').hidden = false; send.innerHTML = '<i class="fas fa-redo"></i> فرستادنِ دوباره';
                    msg('کد فرستاده شد. صندوقِ ایمیل (و پوشهٔ Spam) را ببینید.'); try { $('apx-lk-code').focus(); } catch (e) {}
                } else if (r.status === 429) msg('درخواست‌ها زیاد بود؛ چند دقیقه بعد دوباره امتحان کنید.', true);
                else msg('فرستادنِ ایمیل انجام نشد. بعداً امتحان کنید یا با تیم APEX تماس بگیرید.', true);
            }, function () { send.disabled = false; msg('اتصال به سرور برقرار نشد.', true); });
        };
        var verify = function () {
            var code = String($('apx-lk-code').value || '').replace(/\s+/g, '');
            if (!/^\d{6,10}$/.test(code)) { msg('کدِ ایمیل‌شده را درست بنویسید.', true); return; }
            var vb = $('apx-lk-verify'); vb.disabled = true; msg('در حالِ بررسی…');
            api('/auth/v1/verify', { type: 'email', email: em, token: code }).then(function (r) {
                if (r.ok && r.json && r.json.access_token) return r;
                return api('/auth/v1/verify', { type: 'magiclink', email: em, token: code });
            }).then(function (r) {
                vb.disabled = false;
                if (r.ok && r.json && r.json.access_token) newPassForm('ایمیلِ شما تأیید شد.');
                else msg('کد نادرست است یا مهلتش تمام شده است.', true);
            }, function () { vb.disabled = false; msg('اتصال به سرور برقرار نشد.', true); });
        };
        $('apx-lk-verify').onclick = verify;
        $('apx-lk-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') verify(); });
    }

    // ── اجازهٔ بازکردن از تیمِ APEX (یک‌بار مصرف، فقط مالک) ──
    var teamTries = 0, teamBusy = false;
    function checkTeamReset() {
        if (teamBusy || !lockVisible() || navigator.onLine === false) return;
        var B = window.APEX_BRIDGE;
        if (!B || !B.rpc || !B.session || !B.session() || !B.wsId || !B.wsId()) return;
        if (++teamTries > 20) return;
        teamBusy = true;
        var dev = ''; try { dev = (B.rget && B.rget('__apex:device')) || ''; } catch (e) {}
        B.rpc('apex_lock_reset_take', { p_ws: B.wsId(), p_device: dev || navigator.userAgent.slice(0, 60) }).then(function (j) {
            teamBusy = false;
            if (j && j.reset && lockVisible()) newPassForm('تیمِ APEX اجازهٔ بازکردنِ قفل را داده است.');
        }, function () { teamBusy = false; });
    }

    // ── اثرِ انگشت ──
    function b64u(buf) { var s = '', b = new Uint8Array(buf); for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
    function unb64u(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var r = atob(s), b = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b.buffer; }
    function rnd(n) { var b = new Uint8Array(n); (window.crypto || window.msCrypto).getRandomValues(b); return b; }
    function nativeBio() {
        try {
            var C = window.Capacitor; if (!C || !(C.isNativePlatform ? C.isNativePlatform() : C.isNative)) return null;
            if (C.isPluginAvailable && !C.isPluginAvailable('BiometricAuthNative')) return null;
            return (C.Plugins && C.Plugins.BiometricAuthNative) || (C.registerPlugin ? C.registerPlugin('BiometricAuthNative') : null);
        } catch (e) { return null; }
    }
    function bioSupport() {
        var N = nativeBio();
        if (N) return Promise.resolve(N.checkBiometry()).then(function (r) { return (r && (r.isAvailable || r.strongBiometryIsAvailable)) ? 'native' : null; }, function () { return null; });
        if (window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable && window.isSecureContext !== false)
            return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(function (ok) { return ok ? 'webauthn' : null; }, function () { return null; });
        return Promise.resolve(null);
    }
    function bioState() { try { return JSON.parse(lsGet(BIO_KEY) || 'null'); } catch (e) { return null; } }
    function nativeAuth(N, reason) {
        return N.internalAuthenticate({ reason: reason, cancelTitle: 'انصراف', allowDeviceCredential: false,
            androidTitle: 'ورود با اثرِ انگشت', androidSubtitle: reason, androidConfirmationRequired: false });   // (2.1.20) بدونِ شرطِ «قوی»: هر حسگرِ قابلِ استفاده
    }
    function bioEnroll() {
        return bioSupport().then(function (kind) {
            if (!kind) throw new Error('unsupported');
            if (kind === 'native') return nativeAuth(nativeBio(), 'تأییدِ اثرِ انگشت برای ورود به APEX').then(function () { return { kind: 'native', at: Date.now() }; });
            var em = acctEmail() || 'apex-user';
            return navigator.credentials.create({ publicKey: {
                challenge: rnd(32), rp: { name: 'APEX' },
                user: { id: rnd(16), name: em, displayName: em },
                pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
                authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
                timeout: 60000, attestation: 'none' } }).then(function (c) { return { kind: 'webauthn', id: b64u(c.rawId), at: Date.now() }; });
        }).then(function (st) { lsSet(BIO_KEY, JSON.stringify(st)); return st; });
    }
    function bioVerify() {
        var st = bioState(); if (!st) return Promise.reject(new Error('not_enrolled'));
        if (st.kind === 'native') { var N = nativeBio(); if (!N) return Promise.reject(new Error('unsupported')); return nativeAuth(N, 'برای ورود به APEX انگشت را روی حسگر بگذارید'); }
        return navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64u(st.id) }], userVerification: 'required', timeout: 60000 } })
            .then(function (a) { if (!a) throw new Error('cancel'); return a; });
    }
    function isNativeApp() { try { var C = window.Capacitor; return !!(C && (C.isNativePlatform ? C.isNativePlatform() : C.isNative)); } catch (e) { return false; } }
    function noBioMsg() {
        return isNativeApp() ? 'برای ورود با اثرِ انگشت، نسخهٔ تازهٔ برنامهٔ اندروید (APK) را نصب کنید؛ تا آن وقت با رمز وارد شوید.'
            : 'این دستگاه یا مرورگر حسگرِ اثرِ انگشت/Windows Hello ندارد (یا قفلِ صفحهٔ دستگاه خاموش است)؛ با رمز وارد شوید.';
    }
    function bioLogin() {
        var err = $('app-lock-error');
        if (!bioState()) {   // هنوز روی این دستگاه ثبت نشده: همین‌جا با حسگر ثبت و وارد شود
            bioSupport().then(function (k) {
                if (!k) { if (err) err.textContent = noBioMsg(); return; }
                bioEnroll().then(function () { unlockDone('اثرِ انگشت روی این دستگاه فعال شد ✓'); },
                    function (e) { if (err) err.textContent = (window.__apexGate && window.__apexGate.why) ? window.__apexGate.why(e) : 'اثرِ انگشت تأیید نشد. دوباره امتحان کنید یا با رمز وارد شوید.'; });
            });
            return;
        }
        bioVerify().then(function () { unlockDone(''); }, function (e) {
            if (err) err.textContent = (e && /not_enrolled|unsupported/.test(e.message)) ? noBioMsg() : ((window.__apexGate && window.__apexGate.why) ? window.__apexGate.why(e) : 'اثرِ انگشت تأیید نشد. دوباره امتحان کنید یا رمز را بنویسید.');
        });
    }

    // ── دکمه‌ها روی صفحهٔ قفل ──
    var autoBio = false, bioChecked = '';
    function decorateLock() {
        if (!lockVisible()) { bioChecked = ''; autoBio = false; return; }
        var o = $('app-lock-overlay'); if (!o) return;
        var hint = o.querySelector('.jlk-hint');
        if (hint && !$('apx-lk-actions')) {
            var a = document.createElement('div'); a.id = 'apx-lk-actions'; a.className = 'apx-lk-actions';
            a.innerHTML = '<button type="button" id="apx-lk-bio" class="apx-lk-bio" hidden><i class="fas fa-fingerprint"></i> ورود با اثرِ انگشت</button>' +
                '<button type="button" id="apx-lk-forgot" class="apx-lk-link"><i class="fas fa-envelope"></i> فراموشیِ رمز؟ بازیابی با ایمیل</button>';
            hint.parentNode.insertBefore(a, hint.nextSibling);
            $('apx-lk-forgot').onclick = emailRecovery;
            $('apx-lk-bio').onclick = bioLogin;
        }
        var st = bioState(), bb = $('apx-lk-bio'), key = st ? (st.kind + ':' + (st.at || '')) : 'none';
        if (bb && bioChecked !== key) {   // اگر وضعیتِ اثرِ انگشت عوض شد، دوباره بررسی شود
            bioChecked = key;
            bb.hidden = false;   // (2.1.18) همیشه هر دو راه: رمز و اثرِ انگشت
            if (st) bioSupport().then(function (k) {
                // اندروید: یک‌بار خودکار حسگر را نشان بده
                if (k === 'native' && lockVisible() && !autoBio) { autoBio = true; setTimeout(bioLogin, 350); }
            });
        }
    }

    // ── تنظیمات ← امنیت: کارتِ اثرِ انگشت ──
    function decorateSettings() {
        var host = $('ssb-lock-controls-card'); if (!host || $('apx-bio-card')) return;
        var c = document.createElement('div'); c.className = 'ssb-card'; c.id = 'apx-bio-card';
        c.innerHTML = '<h4><i class="fas fa-fingerprint"></i> ورود با اثرِ انگشت</h4>' +
            '<p style="font-size:0.85rem;color:#94a3b8;margin-bottom:10px;line-height:1.7;">روی همین دستگاه، صفحهٔ قفل را با اثرِ انگشت یا Windows Hello باز کنید. رمزِ قفل هم مثلِ قبل کار می‌کند.</p>' +
            '<div id="apx-bio-st" style="font-size:.85rem;margin-bottom:10px;"></div>' +
            '<button type="button" class="ssb-btn ssb-btn-primary" id="apx-bio-on"><i class="fas fa-fingerprint"></i> فعال‌سازیِ اثرِ انگشت</button>' +
            '<button type="button" class="ssb-btn ssb-btn-warning" id="apx-bio-off" style="margin-top:8px;"><i class="fas fa-times"></i> خاموش کردنِ اثرِ انگشت</button>';
        host.parentNode.insertBefore(c, host.nextSibling);
        var paint = function () {
            var st = bioState();
            bioSupport().then(function (k) {
                var s = $('apx-bio-st'); if (!s) return;
                if (!k && window.__apexBioSupport && window.__apexBioWhy) {   // (2.1.20) علتِ دقیق
                    window.__apexBioSupport().then(function (r) { var s2 = $('apx-bio-st'); if (s2 && !r.k) s2.innerHTML = '<span style="color:#b45309">' + window.__apexBioWhy({ why: r.why }) + '</span>'; });
                }
                s.innerHTML = !k ? '<span style="color:#b45309">' + noBioMsg() + '</span>'
                    : (st ? '<span style="color:#16a34a"><i class="fas fa-check-circle"></i> فعال است</span>' : '<span>خاموش</span>');
                $('apx-bio-on').hidden = !k || !!st; $('apx-bio-off').hidden = !st;
            });
        };
        $('apx-bio-on').onclick = function () {
            var hasPass = false; try { hasPass = !!lsGet('dbLockHash'); } catch (e) {}
            if (!hasPass) { try { ssbShowMsg('اول رمزِ قفل را در همین بخش ثبت کنید؛ اثرِ انگشت کنارِ رمز کار می‌کند.', true); } catch (e) {} return; }
            bioEnroll().then(function () { try { ssbShowMsg('اثرِ انگشت فعال شد ✓'); } catch (e) {} paint(); },
                function (e) { try { ssbShowMsg(window.__apexBioWhy ? window.__apexBioWhy(e) : 'فعال‌سازیِ اثرِ انگشت انجام نشد یا لغو شد.', true); } catch (x) {} paint(); });
        };
        $('apx-bio-off').onclick = function () { lsDel(BIO_KEY); try { ssbShowMsg('اثرِ انگشت خاموش شد.'); } catch (e) {} paint(); };
        paint();
    }

    var css = document.createElement('style'); css.id = 'apex-2116-lock-css';
    css.textContent =
        '.apx-lk-actions{display:flex;flex-direction:column;gap:8px;margin-top:10px;}' +
        '.apx-lk-bio{min-height:44px;border-radius:12px;border:1px solid #1E3A5F;background:#fff;color:#1E3A5F;font:inherit;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;}' +
        '.apx-lk-bio i{font-size:18px;}' +
        '.apx-lk-link{border:0;background:transparent;color:#1E3A5F;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;padding:4px;text-decoration:underline;text-underline-offset:3px;}' +
        'body.dark-mode .apx-lk-bio{background:#11120F;border-color:#FF852F;color:#FF852F;}' +
        'body.dark-mode .apx-lk-link{color:#FF9449;}' +
        '#apx-lk-dlg{position:fixed;inset:0;z-index:2147483640;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;padding:16px;}' +
        '#apx-lk-dlg .apx-lk-card{width:100%;max-width:380px;background:#fff;color:#0f172a;border-radius:18px;padding:18px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.25);display:flex;flex-direction:column;gap:9px;}' +
        '#apx-lk-dlg h3{margin:0;font-size:16px;}#apx-lk-dlg p{margin:0;font-size:12.8px;line-height:1.9;color:#475569;}' +
        '#apx-lk-dlg .apx-lk-ico{width:50px;height:50px;margin:0 auto;border-radius:15px;background:#EEF2F7;color:#1E3A5F;display:flex;align-items:center;justify-content:center;font-size:21px;}' +
        '#apx-lk-dlg .apx-lk-ico.ok{background:#DCFCE7;color:#16A34A;}' +
        '#apx-lk-dlg input{width:100%;box-sizing:border-box;height:44px;border:1px solid #CBD5E1;border-radius:11px;padding:0 12px;font:inherit;font-size:15px;text-align:center;letter-spacing:1px;background:#fff;color:#0f172a;margin-bottom:6px;}' +
        '#apx-lk-dlg button{min-height:42px;border-radius:11px;border:1px solid #CBD5E1;background:#fff;color:#0f172a;font:inherit;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:7px;width:100%;}' +
        '#apx-lk-dlg button.pri{background:#1E3A5F;border-color:#1E3A5F;color:#fff;}#apx-lk-dlg button:disabled{opacity:.6;}' +
        '#apx-lk-dlg .apx-lk-msg{min-height:16px;font-size:12px;color:#16a34a;}#apx-lk-dlg .apx-lk-msg.bad{color:#dc2626;}' +
        'body.dark-mode #apx-lk-dlg{background:rgba(0,0,0,.6);}' +
        'body.dark-mode #apx-lk-dlg .apx-lk-card{background:#1F201D;color:#F2F1EC;border:1px solid #34352F;}body.dark-mode #apx-lk-dlg p{color:#A3A29A;}' +
        'body.dark-mode #apx-lk-dlg .apx-lk-ico{background:#292927;color:#FF852F;}' +
        'body.dark-mode #apx-lk-dlg input,body.dark-mode #apx-lk-dlg button{background:#11120F;border-color:#34352F;color:#F2F1EC;}' +
        'body.dark-mode #apx-lk-dlg button.pri{background:#FF852F;border-color:#FF852F;color:#11120F;}' +
        'body.dark-mode #apx-lk-dlg .apx-lk-msg{color:#4CC38A;}body.dark-mode #apx-lk-dlg .apx-lk-msg.bad{color:#F26B6B;}';
    (document.head || document.documentElement).appendChild(css);

    function tick() { try { decorateLock(); } catch (e) {} try { decorateSettings(); } catch (e) {} }
    var _tq = 0;
    function queue() { if (_tq) return; _tq = setTimeout(function () { _tq = 0; tick(); }, 250); }
    tick();
    // (2.1.18) سبک: فقط خودِ صفحهٔ قفل دیده می‌شود (قبلاً تمامِ تغییراتِ صفحه زیرِ نظر بود)
    (function watchOverlay() {
        var o = $('app-lock-overlay');
        if (!o) { setTimeout(watchOverlay, 400); return; }
        try { new MutationObserver(queue).observe(o, { attributes: true, attributeFilter: ['style'] }); } catch (e) {}
    })();
    setInterval(function () { if (lockVisible() || ($('ssb-lock-controls-card') && !$('apx-bio-card'))) tick(); }, 1000);
    setTimeout(checkTeamReset, 2500);
    setInterval(checkTeamReset, 30000);
    window.__apxLock = { emailRecovery: emailRecovery, newPassForm: newPassForm, bioSupport: bioSupport, bioEnroll: bioEnroll, bioVerify: bioVerify, checkTeamReset: checkTeamReset, state: bioState };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.17) داشبورد: «آخرین معاملات» و «گردشِ محصولات» هر کدام ۵ ردیف (همهٔ نسخه‌ها)، و در
//  ویب/دسکتاپ کلِ داشبورد به بزرگ‌ترین اندازه‌ای که بدونِ اسکرول در صفحه جا می‌شود بزرگ/کوچک می‌شود.
//  فقط چیدمان و اندازه: هیچ عدد، محاسبه یا داده‌ای عوض نمی‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2117fit) return; window.__apx2117fit = true;

    var ROWS = 5, SMAX = 1.8, SMIN = 0.45, MINW = 1100;   // MINW: کم‌ترین پهنای چیدمانِ سه‌ستونه (تا متن‌ها نشکنند)

    // ── ۵ ردیف برای «آخرین معاملات» ──
    function trimRecent() {
        try {
            var tb = document.getElementById('nd-recent-body');
            if (!tb || tb.querySelector('.nd-recent-empty')) return;
            while (tb.rows.length > ROWS) tb.deleteRow(tb.rows.length - 1);
            for (var i = 0; i < tb.rows.length; i++) {          // ردیف‌های پنهانِ پمپ (nd-recent-extra) پیدا شوند
                if (tb.rows[i].style.display === 'none') tb.rows[i].style.display = '';
            }
            if (Array.isArray(window.__ndRecentRows) && window.__ndRecentRows.length > ROWS) window.__ndRecentRows = window.__ndRecentRows.slice(0, ROWS);
        } catch (e) {}
    }
    function wrapRecent() {
        var r = window.ndRenderRecent;
        if (typeof r === 'function' && !r.__apx2117) {
            var w = function () { var out = r.apply(this, arguments); trimRecent(); return out; };
            w.__apx2117 = true;
            try { window.ndRenderRecent = w; } catch (e) {}
        }
        try { window._ndFillRecent = trimRecent; window._ndRecentReset = trimRecent; } catch (e) {}
        trimRecent();
    }

    // ── جاگیریِ داشبورد در ویب/دسکتاپ: بزرگ‌ترین مقیاسِ ممکن بدونِ اسکرول ──
    var orig = window.ndFitDashboardHeight;
    function deficit(g) { try { return (typeof ndDashDeficit === 'function') ? ndDashDeficit(g) : (g.scrollHeight - g.clientHeight); } catch (e) { return 0; } }
    function clearScale(g) {
        try { if (typeof ndClearDashScale === 'function') ndClearDashScale(g); else { g.style.transform = ''; g.style.transformOrigin = ''; g.style.width = ''; g.style.marginBottom = ''; } } catch (e) {}
    }
    function setH(g, h) { g.style.height = h + 'px'; g.style.maxHeight = h + 'px'; }
    // بلندیِ لازم برای دیده‌شدنِ کاملِ همه‌چیز (با پهنای فعلی)، از یک بلندیِ کم آغاز
    function need(g, from, cap) {
        var h = from;
        for (var i = 0; i < 16; i++) {
            setH(g, h);
            var d = deficit(g);
            if (d <= 1) return h;
            h = h + d + 4;
            if (h > cap) return cap;
        }
        return h;
    }
    function chartDpr(s) {
        try {
            var c = window._advStatsChart;
            if (!c || !c.options) return;
            var want = (window.devicePixelRatio || 1) * Math.max(1, s);
            if (c.options.devicePixelRatio !== want) { c.options.devicePixelRatio = want; c.resize && c.resize(); }
        } catch (e) {}
    }
    function fit() {
        var grid = document.getElementById('nd-grid');
        var sec = document.getElementById('dashboard');
        var active = !!(sec && sec.classList.contains('active'));
        if (!grid || (window.innerWidth || 0) <= 768 || !active || typeof orig !== 'function') {
            var o = (typeof orig === 'function') ? orig.apply(this, arguments) : undefined;
            trimRecent();
            return o;
        }
        try {
            if (document.body) document.body.classList.add('nd-dash-fit');
            clearScale(grid); trimRecent();
            var top = grid.getBoundingClientRect().top;
            var vh = window.innerHeight || document.documentElement.clientHeight || 0;
            var bottom = vh, bn = document.querySelector('.bottom-nav');
            if (bn) { var br = bn.getBoundingClientRect(); if (br.height > 0 && br.top > 0 && br.top < vh) bottom = br.top; }
            var avail = Math.floor(bottom - top - 8);
            if (!(avail > 220)) return;
            grid.classList.add('nd-fit');
            var cv = document.getElementById('weekly-sales-chart');
            if (cv) { cv.style.height = '60px'; cv.style.maxHeight = '60px'; }

            // ۱) بلندیِ لازم در پهنای کامل → مقیاسِ نخست
            var H = need(grid, Math.max(200, Math.floor(avail / SMAX)), avail / SMIN);
            var pw = (grid.parentElement && grid.parentElement.clientWidth) || grid.clientWidth || window.innerWidth;
            var capW = pw / MINW;                     // نمایشگرِ باریک (مثلِ تبلتِ ایستاده): ستون‌ها تنگ نشوند
            var s = Math.max(SMIN, Math.min(SMAX, capW, avail / H));
            // ۲) با پهنای مقیاس‌خورده دوباره سنجیده می‌شود (شکستنِ متن‌ها عوض می‌شود)
            var rtl = false;
            try { rtl = getComputedStyle(grid).direction === 'rtl'; } catch (e) {}
            var applyS = function (v) {
                if (Math.abs(v - 1) < 0.015) { clearScale(grid); setH(grid, avail); return 1; }
                grid.style.width = (100 / v) + '%';
                grid.style.transformOrigin = rtl ? 'top right' : 'top left';
                grid.style.transform = 'scale(' + v + ')';
                setH(grid, Math.floor(avail / v));
                grid.style.marginBottom = Math.round(avail - avail / v) + 'px';
                return v;
            };
            for (var k = 0; k < 8; k++) {
                s = applyS(s);
                var d = deficit(grid);                // خواندن → چیدمانِ تازه
                if (d <= 1 || s <= SMIN) break;
                var ns = avail / (avail / s + d + 4);
                if (ns >= s) ns = s * 0.97;
                s = Math.max(SMIN, ns);
            }
            grid.setAttribute('data-apx-scale', String(Math.round(s * 1000) / 1000));
            try { if (typeof ndSizeChartCanvas === 'function') ndSizeChartCanvas(); } catch (e) {}
            chartDpr(s);
            trimRecent();
            try {
                var cb = document.querySelector('#dashboard .nd-chart > .nd-card-body');
                if (cb && cv) setTimeout(function () {
                    try {
                        var over = cb.scrollHeight - cb.clientHeight;
                        if (over > 1) {
                            var nh = Math.max(60, (parseInt(cv.style.height, 10) || 60) - over - 2);
                            cv.style.height = nh + 'px'; cv.style.maxHeight = nh + 'px';
                            if (window._advStatsChart && window._advStatsChart.resize) window._advStatsChart.resize();
                        }
                    } catch (e3) {}
                }, 90);
            } catch (e) {}
            try { if (typeof ndFitBrandText === 'function') ndFitBrandText(); } catch (e) {}
        } catch (e) {}
    }
    if (typeof orig === 'function') { try { window.ndFitDashboardHeight = fit; } catch (e) {} }

    // ── کارتِ «آخرین معاملات» در ویب/دسکتاپ: ردیف‌ها پهن و بلندتر تا فضای کارت پر و خوانا باشد ──
    var css = '@media (min-width:769px){' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-recent{flex:1 1 auto !important;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-left.apx-mv .nd-moves{flex:1 1 auto !important;min-height:0 !important;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-moves > .nd-card-body{overflow:hidden !important;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-fx{flex:0 0 auto !important;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-fx > .nd-card-body{overflow:hidden !important;}' +   // بدونِ نوارِ پیمایشِ چندپیکسلی؛ کمبودِ واقعی را جاگیری می‌سنجد
        // ردیف‌های فشرده‌تر؛ اگر کارت بلندتر بود، ردیف‌ها یک‌دست فضای کارت را پر می‌کنند
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-recent,#dashboard:not(#_y) .nd-grid.nd-fit .nd-moves{display:flex !important;flex-direction:column !important;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-recent > .nd-card-body,#dashboard:not(#_y) .nd-grid.nd-fit .nd-moves > .nd-card-body{flex:1 1 auto !important;min-height:0 !important;display:flex !important;flex-direction:column !important;padding-top:2px !important;padding-bottom:8px !important;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .apx-dl{flex:1 1 auto;display:flex !important;flex-direction:column;min-height:0;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .apx-lr{flex:1 1 auto;min-height:42px;max-height:76px;padding:4px 3px;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .apx-lr::before{height:26px;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .apx-lr .apx-lt{width:28px;height:28px;font-size:13px;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .apx-lr small{margin-top:0;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-card > .nd-card-head{padding-top:9px !important;padding-bottom:2px !important;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-list-grid{gap:5px !important;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-lbtn{min-height:36px !important;padding-top:5px !important;padding-bottom:5px !important;}' +
        '#dashboard:not(#_y) .nd-grid.nd-fit .nd-lists > .nd-card-body{padding-top:4px !important;padding-bottom:10px !important;}' +
        '}' +
        // موبایل: ۵ ردیف کامل و بدونِ پیمایشِ داخلِ کارت
        '@media (max-width:768px){#dashboard:not(#_y) .nd-recent > .nd-card-body,#dashboard:not(#_y) .nd-moves > .nd-card-body{max-height:none !important;height:auto !important;overflow:visible !important;}}';
    try { var st = document.createElement('style'); st.id = 'apx-2117-fit'; st.textContent = css; (document.head || document.documentElement).appendChild(st); } catch (e) {}

    var n = 0, t = setInterval(function () {
        if (typeof window.ndRenderRecent === 'function') { wrapRecent(); }
        if (typeof orig !== 'function' && typeof window.ndFitDashboardHeight === 'function') { orig = window.ndFitDashboardHeight; window.ndFitDashboardHeight = fit; }
        if (++n > 40) clearInterval(t);
    }, 250);
    wrapRecent();
    window.__apxDashFit = { fit: fit, trimRecent: trimRecent };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.17) گزارش‌های باز (اشخاص، خزانه/مالی، اجناس، مفاد، کارمند، و PDFِ بخشِ گزارش‌ها) لحظه‌ای:
//  اگر هنگامِ بازبودنِ پیش‌نمایشِ گزارش اطلاعات عوض شود (ثبت/ویرایش، یا رسیدنِ اطلاعات از دستگاهِ
//  دیگر)، همان گزارش با همان فیلترها دوباره ساخته می‌شود؛ پس PDF/اشتراکی که از آن گرفته می‌شود همیشه
//  آخرین اطلاعات را دارد. خودِ محاسبهٔ گزارش‌ها دست نمی‌خورد — همان تابعِ قبلی دوباره اجرا می‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2117rep) return; window.__apx2117rep = true;

    var NAMES = ['generatePersonReport', 'generateCashboxReport', '_rpPersonsPdf', 'downloadPersonReportFile', 'downloadCategoryReportFile',
        'downloadProductsReport', 'downloadAllPersonsReport', 'downloadAllFinanceReport', 'downloadProfitReport', '_apexEmpReport', 'PumpStation.meterReportPdf'];
    function owner(n) { var i = n.indexOf('.'); return i < 0 ? [window, n] : [window[n.slice(0, i)], n.slice(i + 1)]; }
    function getFn(n) { var o = owner(n); return o[0] ? o[0][o[1]] : undefined; }
    var cur = null, live = null, seq = 0, dry = null;

    function wrapOverlay() {
        var o = window.__ppOpenMobileOverlay;
        if (typeof o !== 'function' || o.__apx2117) return typeof o === 'function';
        var w = function (rawHtml, assetsHead, extraCss, meta) {
            if (dry) { dry.push([rawHtml, assetsHead, extraCss, meta]); return; }
            var out = o.apply(this, arguments);
            try {
                var ov = document.getElementById('jouya-pp-overlay');
                if (ov) {
                    if (cur && !(meta && meta.billRegen)) { ov.setAttribute('data-apx-live', String(cur.id)); live = { id: cur.id, name: cur.name, args: cur.args }; }
                    else { ov.removeAttribute('data-apx-live'); live = null; }
                }
            } catch (e) {}
            return out;
        };
        w.__apx2117 = true;
        try { window.__ppOpenMobileOverlay = w; } catch (e) {}
        return true;
    }
    function wrapGen(n) {
        var f = getFn(n), own = owner(n);
        if (typeof f !== 'function' || f.__apx2117) return;
        var w = function () {
            var outer = !cur;
            if (outer) cur = { id: ++seq, name: n, args: Array.prototype.slice.call(arguments) };
            try { return f.apply(this, arguments); } finally { if (outer) cur = null; }
        };
        w.__apx2117 = true;
        try { own[0][own[1]] = w; } catch (e) {}
    }
    function wrapAll() { var ok = wrapOverlay(); NAMES.forEach(wrapGen); return ok; }

    // جای پیمایشِ کاربر در پیش‌نمایش نگه داشته می‌شود
    function scrollState(ov) {
        var st = [];
        try {
            Array.prototype.forEach.call(ov.querySelectorAll('*'), function (e) { if (e.scrollTop > 0 && e.className) st.push([String(e.className).split(' ')[0], e.scrollTop, e.scrollLeft]); });
            var fr = ov.querySelector('iframe'); if (fr && fr.contentWindow) st.push(['#frame', fr.contentWindow.scrollY || 0, fr.contentWindow.scrollX || 0]);
        } catch (e) {}
        return st;
    }
    function restore(st) {
        var go = function () {
            try {
                var ov = document.getElementById('jouya-pp-overlay'); if (!ov) return;
                st.forEach(function (s) {
                    if (s[0] === '#frame') { var fr = ov.querySelector('iframe'); if (fr && fr.contentWindow) fr.contentWindow.scrollTo(s[2], s[1]); return; }
                    var e = ov.querySelector('.' + s[0].replace(/[^\w-]/g, '')); if (e) { e.scrollTop = s[1]; e.scrollLeft = s[2]; }
                });
            } catch (e) {}
        };
        setTimeout(go, 80); setTimeout(go, 350);
    }

    var tries = 0, timer = null;
    function refresh() {
        timer = null;
        var ov = document.getElementById('jouya-pp-overlay');
        if (!ov || !live || ov.getAttribute('data-apx-live') !== String(live.id)) return;
        if (document.getElementById('jouya-pp-sharemenu') || ov.querySelector('.jouya-pp-busy')) {   // کاربر در حالِ اشتراک است → کمی بعد
            if (++tries < 40) timer = setTimeout(refresh, 1000);
            return;
        }
        tries = 0;
        var f = getFn(live.name);
        if (typeof f !== 'function') return;
        // ساختِ دوباره بدونِ نمایش (پیام‌ها خاموش) تا سندِ تازه به دست آید
        var calls = [], sm = window.showMessage;
        dry = calls;
        try { window.showMessage = function () {}; f.apply(owner(live.name)[0], live.args); } catch (e) {}
        finally { dry = null; window.showMessage = sm; }
        if (calls.length !== 1) return;                 // گزارش دیگر ساخته نمی‌شود (مثلاً حذفِ شخص) → همان قبلی می‌ماند
        var st = scrollState(ov), keep = live;
        // اورلیِ قبلی با بستنِ عادیِ خودش پاک می‌شود (شنونده‌ها برداشته شوند)، ولی پنجرهٔ چاپِ باز بسته نشود
        try {
            var cl = window.__jouyaPreviewOverlayClose, hb = window.__hbCloseTauriPrintWindow;
            if (typeof cl === 'function') {
                if (typeof hb === 'function') window.__hbCloseTauriPrintWindow = function () {};
                try { cl(); } finally { if (typeof hb === 'function') window.__hbCloseTauriPrintWindow = hb; }
            }
        } catch (e) {}
        cur = keep;
        try { window.__ppOpenMobileOverlay.apply(window, calls[0]); } catch (e) {} finally { cur = null; }
        restore(st);
    }
    function schedule() { if (!live) return; clearTimeout(timer); tries = 0; timer = setTimeout(refresh, 450); }
    window.addEventListener('jouya-data-change', schedule);
    window.addEventListener('jouya-currency-change', schedule);

    var n = 0, t = setInterval(function () { wrapAll(); if (++n > 60) clearInterval(t); }, 300);   // توابعی که دیرتر بار می‌شوند (مثلِ پمپ) هم پوشانده شوند
    wrapAll();
    window.__apxRepLive = { refresh: refresh, state: function () { return live; } };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.18) امور مالی: تب‌ها داخلِ هدرِ همین بخش (ثابت)، عنوانِ هدر و نوارِ جستجو نظر به تبِ
//  انتخاب‌شده، تبِ فعال نارنجی، پیش‌فرض «خزانه‌ها». دکمه‌های مرتب‌سازی/فیلترِ پیشرفتهٔ هدر برداشته شد و
//  گزینه‌های فیلترِ هر تب زیرِ هدر (مثلِ لیستِ معاملاتِ شخص و خزانه) آمده است. کانتینرِ دورِ خزانه‌ها
//  برداشته شد. فقط نمایش و فیلترِ نمایشی؛ همان صفحه‌ها، همان توابع و همان محاسبات.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2118fin) return; window.__apx2118fin = true;
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function nd(s) { return String(s == null ? '' : s).replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }); }
    function norm(s) { return nd(s).toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c]+/g, ' ').trim(); }

    var TABS = [
        { k: 'cashbox', sec: 'financial', t: 'خزانه‌ها', ic: 'fa-university', ph: 'جستجوی خزانه‌ها (نام، ارز، موجودی)' },
        { k: 'employee-management', sec: 'employee-management', t: 'کارمندان', ic: 'fa-users', ph: 'جستجوی کارمندان (نام، سمت، وضعیت...)', q: 'global-search-employees-page' },
        { k: 'partners', sec: 'apx-partners', t: 'شرکا و مضاربت', ic: 'fa-handshake', ph: 'جستجوی شرکا (نام، قرارداد، نوع...)', q: 'apb-psearch' },
        { k: 'expenses', sec: 'expenses', t: 'مصارفات', ic: 'fa-clipboard', ph: 'جستجوی مصارف (نوع، کتگوری، خزانه، مبلغ...)', q: 'global-search-expenses-page' }
    ];
    function tabOfSec(id) { for (var i = 0; i < TABS.length; i++) if (TABS[i].sec === id) return TABS[i]; return null; }
    var Q = {}, cur = null;

    // ── سبک ──
    var css = [
        '.apx-fh{flex-wrap:wrap !important;row-gap:10px !important;height:auto !important;min-height:0 !important;}',
        '.apx-fh > h3{flex:0 0 auto;}',
        '.apx-fh > input{flex:1 1 220px;min-width:0;}',
        '.apx-fh-tabs{flex:1 0 100%;order:9;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;max-width:760px;margin:0 auto;}',
        '.apx-fh-tabs button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:52px;padding:6px 4px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#fff;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;line-height:1.3;transition:background .15s,color .15s;}',
        '.apx-fh-tabs button i{font-size:16px;}',
        '.apx-fh-tabs button span{display:block;width:100%;text-align:center;white-space:normal;}',
        '.apx-fh-tabs button:hover{background:rgba(255,255,255,.16);}',
        '.apx-fh-tabs button[aria-selected="true"]{background:#FF852F !important;border-color:#FF852F !important;color:#221508 !important;}',
        'body.dark-mode .apx-fh-tabs button{border-color:#34352F;background:#292927;color:#F2F1EC;}',
        'body.dark-mode .apx-fh-tabs button[aria-selected="true"]{color:#11120F !important;}',
        '@media (max-width:420px){.apx-fh-tabs button{font-size:11px;min-height:48px;}}',
        // نوارِ تب‌ها زیرِ هدر (ویب/دسکتاپ)
        '.apx-fh-tabbar{position:sticky;z-index:10;background:var(--bg-body,#F0F3F8);padding:12px 16px 10px;border-bottom:1px solid #E8E7E3;}',
        '.apx-fh-tabbar .apx-fh-tabs{margin:0 auto;max-width:820px;gap:10px;}',
        '.apx-fh-tabbar .apx-fh-tabs button{background:#fff;border:1px solid #E2E8F0;color:#1E3A5F;min-height:58px;font-size:13px;box-shadow:0 1px 2px rgba(15,23,42,.04);}',
        '.apx-fh-tabbar .apx-fh-tabs button:hover{background:#F8FAFC;border-color:#CBD5E1;}',
        '.apx-fh-tabbar .apx-fh-tabs button i{font-size:18px;}',
        'body.dark-mode .apx-fh-tabbar{background:#11120F;border-bottom-color:#34352F;}',
        'body.dark-mode .apx-fh-tabbar .apx-fh-tabs button{background:#1F201D;border-color:#34352F;color:#F2F1EC;}',
        'body.dark-mode .apx-fh-tabbar .apx-fh-tabs button:hover{background:#292927;}',
        // هدرِ قدیمیِ صفحه‌های این گروه، تب‌های قدیمی و منوهای مرتب‌سازی/فیلترِ هدر
        'section.apx-fh-on > .list-header-filter:not(.apx-fh){display:none !important;}',
        '#financial.apx-fh-on .financial-tabs-wrapper{display:none !important;}',
        'section.apx-fh-on > .sort-menu,section.apx-fh-on > .filter-menu{display:none !important;}',
        // کانتینرِ دورِ خزانه‌ها
        '#financial #fin-cashbox.fin-panel{border:0 !important;background:transparent !important;box-shadow:none !important;padding:8px 14px !important;border-radius:0 !important;}',
        '@media (max-width:600px){#financial #fin-cashbox.fin-panel{padding:6px 4px !important;}}',
        '.apx-fbar{margin:12px auto 6px !important;}',
        '.apx-fbar .apx-lsel label{display:none;}',
        '.apx-fh-hide{display:none !important;}',
        // (2.1.43) عنوان و نوارِ جستجو همیشه در یک ردیف؛ جستجو به اندازهٔ جای خالیِ هر دستگاه دراز می‌شود
        'body .apx-fh:not(#_y) > h3{flex:0 1 auto !important;min-width:0 !important;white-space:nowrap !important;overflow:hidden;}',
        'body .apx-fh:not(#_y) > h3 .apx-fh-t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
        'body .apx-fh:not(#_y) > input#apx-fh-q{flex:1 1 120px !important;min-width:110px !important;width:auto !important;max-width:none !important;}'
    ].join('\n');
    try { var st = document.createElement('style'); st.id = 'apx-2118-fin'; st.textContent = css; document.head.appendChild(st); } catch (e) {}

    // ── هدرِ مشترک ──
    var fh = null;
    function cleanTitle(h) {
        var h3 = h && h.querySelector('h3'); if (!h3) return;
        Array.prototype.slice.call(h3.childNodes).forEach(function (n) { if (n.nodeType === 3 && /\S/.test(n.nodeValue)) n.parentNode.removeChild(n); });
        if (!h3.__apxCt) { h3.__apxCt = 1; try { new MutationObserver(function () { cleanTitle(h); }).observe(h3, { childList: true }); } catch (e) {} }
    }
    function buildHead() {
        if (fh) return fh;
        fh = document.createElement('div');
        fh.className = 'list-header-filter apx-fh';
        fh.id = 'apx-fh';
        fh.innerHTML = '<h3 class="section-title-in-filter"><button class="btn-back-header" type="button" title="برگشت"><i class="fas fa-arrow-right"></i></button> <span class="apx-fh-t">خزانه‌ها</span></h3>' +
            '<input type="text" id="apx-fh-q" autocomplete="off" placeholder="">' +
            '<div class="apx-fh-tabs" id="apx-fh-tabs" role="tablist" aria-label="تب‌های امور مالی">' + TABS.map(function (t) {
                return '<button type="button" role="tab" data-k="' + t.k + '" aria-selected="false"><i class="fas ' + t.ic + '"></i><span>' + esc(t.t) + '</span></button>';
            }).join('') + '</div>';
        fh.querySelector('.btn-back-header').addEventListener('click', function () { try { showSection('dashboard'); } catch (e) {} });
        fh.querySelectorAll('#apx-fh-tabs button').forEach(function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-k')); }); });
        var qi = fh.querySelector('#apx-fh-q');
        // (2.1.37) مصارف: جستجو با کمی مکث (پس از آخرین حرف) و بدونِ ساختنِ دوبارهٔ کلِ فهرست
        var _qT = null;
        qi.addEventListener('input', function () {
            if (!cur) return; Q[cur.k] = qi.value;
            if (cur.k === 'expenses') { var t0 = cur; clearTimeout(_qT); _qT = setTimeout(function () { if (cur === t0) expQuick(); }, 160); return; }
            search(cur);
        });
        return fh;
    }
    function go(k) {
        if (cur && cur.k === k) return;
        try { if (typeof switchFinancialTab === 'function') { if (k === 'cashbox') { showSection('financial'); switchFinancialTab('cashbox'); } else switchFinancialTab(k); } } catch (e) { try { console.warn('fin tab', e); } catch (_) {} }
        setTimeout(sync, 0);
    }

    // ── جستجو ──
    function search(t) {
        var v = Q[t.k] || '';
        if (t.k === 'cashbox') { cashApply(); return; }
        if (t.k === 'expenses') { expApply(); return; }
        var src = t.q ? $(t.q) : null;
        if (src) {
            src.value = v;
            if (t.k === 'employee-management') { try { searchEmployeesList(v); } catch (e) {} empCount(); }
            else { try { src.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} partApply(); }
        }
    }

    // ── نوارِ فیلترِ هر تب (زیرِ هدر، مثلِ لیستِ معاملات) ──
    var NAV = ['همه', 'امروز', 'هفتهٔ پیش', 'ماه پیش', 'بازهٔ زمانی'];
    var FMT = null;
    try { FMT = new Intl.DateTimeFormat('en-US-u-ca-persian', { timeZone: 'Asia/Kabul', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) {}
    function dayOf(d) { if (!FMT) return 0; var v = {}; FMT.formatToParts(d).forEach(function (p) { v[p.type] = nd(p.value); }); return (+v.year) * 10000 + (+v.month) * 100 + (+v.day); }
    function today(off) { return dayOf(new Date(Date.now() + (off || 0) * 86400000)); }
    function dstr(n) { n = String(n); return n.slice(0, 4) + '/' + n.slice(4, 6) + '/' + n.slice(6, 8); }
    function parseDay(s) { var a = nd(s).trim().match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/); return a ? (+a[1]) * 10000 + (+a[2]) * 100 + (+a[3]) : 0; }

    function mkBar(id, inner, beforeEl) {
        var b = $(id);
        if (b) return b;
        if (!beforeEl || !beforeEl.parentNode) return null;
        b = document.createElement('div');
        b.className = 'apx-lbar apx-fbar'; b.id = id;
        b.innerHTML = inner;
        beforeEl.parentNode.insertBefore(b, beforeEl);
        return b;
    }
    function count(bar, shown, total, noun) { var c = bar && bar.querySelector('.apx-lcount'); if (c) { var v = total ? (shown + ' از ' + total + ' ' + noun) : ''; if (c.textContent !== v) c.textContent = v; } }

    // خزانه‌ها: ارز + ترتیب
    function cashCards() { var p = $('fin-cashbox'); return p ? Array.prototype.slice.call(p.querySelectorAll('.cash-box-card')) : []; }
    function cashBar() {
        var list = document.querySelector('#fin-cashbox .cash-boxes-list') || document.querySelector('#fin-cashbox .cash-boxes-dashboard');
        var bar = mkBar('apx-fbar-cash', '<div class="apx-lrow"><span class="apx-lsel"><select data-s="cur" aria-label="ارز"><option value="">همه ارزها</option></select>' +
            '<select data-s="sort" aria-label="ترتیب"><option value="">ترتیبِ ثبت</option><option value="name">نام (الف تا ی)</option><option value="bal-desc">موجودی (بیشتر به کمتر)</option><option value="bal-asc">موجودی (کمتر به بیشتر)</option></select></span></div>' +
            '<div class="apx-lflow"><span class="apx-lcount"></span></div>', list);
        if (bar && !bar.__on) { bar.__on = 1; bar.querySelectorAll('select').forEach(function (s) { s.addEventListener('change', cashApply); }); }
        return bar;
    }
    function balOf(c) { var b = c.querySelector('.fin-cb-balance'); var n = parseFloat(nd(b ? b.textContent : '').replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; }
    function cashApply() {
        var bar = cashBar(); if (!bar) return;
        var cards = cashCards(), cs = bar.querySelector('[data-s="cur"]'), ss = bar.querySelector('[data-s="sort"]');
        var seen = {}, opts = [];
        cards.forEach(function (c, i) { if (!c.hasAttribute('data-apx-o')) c.setAttribute('data-apx-o', String(i)); var v = c.getAttribute('data-currency'); if (v && !seen[v]) { seen[v] = 1; opts.push(v); } });
        var cv = cs.value;
        var _csH = '<option value="">همه ارزها</option>' + opts.map(function (v) { var l = v; try { if (typeof getCurrencyLabel === 'function') l = getCurrencyLabel(v) + ' (' + v + ')'; } catch (e) {} return '<option value="' + esc(v) + '">' + esc(l) + '</option>'; }).join('');
        if (cs.__h !== _csH) { cs.innerHTML = _csH; cs.__h = _csH; }
        var _cv2 = opts.indexOf(cv) !== -1 ? cv : ''; if (cs.value !== _cv2) cs.value = _cv2;
        var q = norm(Q.cashbox || ''), shown = 0;
        cards.forEach(function (c) {
            var ok = (!cs.value || c.getAttribute('data-currency') === cs.value) && (!q || norm(c.textContent).indexOf(q) !== -1 || norm(c.getAttribute('data-currency')).indexOf(q) !== -1);
            c.classList.toggle('apx-fh-hide', !ok); if (ok) shown++;
        });
        var mode = ss.value, parent = cards.length ? cards[0].parentNode : null;
        if (parent) {
            var sorted = cards.slice().sort(function (a, b) {
                if (mode === 'name') return String(a.querySelector('.fin-cb-name') ? a.querySelector('.fin-cb-name').textContent : '').localeCompare(String(b.querySelector('.fin-cb-name') ? b.querySelector('.fin-cb-name').textContent : ''), 'fa');
                if (mode === 'bal-desc') return balOf(b) - balOf(a);
                if (mode === 'bal-asc') return balOf(a) - balOf(b);
                return (+a.getAttribute('data-apx-o')) - (+b.getAttribute('data-apx-o'));
            });
            if (!sorted.every(function (c, i) { return c === cards[i]; })) { muteCash = true; sorted.forEach(function (c) { parent.appendChild(c); }); setTimeout(function () { muteCash = false; }, 0); }
        }
        count(bar, shown, cards.length, 'خزانه');
    }
    var muteCash = false;

    // کارمندان: ترتیب
    function empBar() {
        var tc = $('employees-table'); tc = tc && tc.closest('.table-container');
        var orig = document.querySelector('#sort-menu-employees-page select');
        var bar = mkBar('apx-fbar-emp', '<div class="apx-lrow"><span class="apx-lsel"></span></div><div class="apx-lflow"><span class="apx-lcount"></span></div>', tc);
        if (bar && orig && !bar.__on) {
            bar.__on = 1;
            orig.setAttribute('aria-label', 'مرتب‌سازی');
            bar.querySelector('.apx-lsel').appendChild(orig);   // همان انتخابگرِ مرتب‌سازیِ قبلی (همان کار)
        }
        return bar;
    }
    function real(r) { return !!(r.dataset && (r.dataset.name || r.dataset.amount || r.dataset.salary || r.dataset.search)) || r.cells.length > 1; }
    function empRows() { return Array.prototype.slice.call(document.querySelectorAll('#employees-table tbody tr.product-card-row')).filter(real); }
    function empCount() { var bar = empBar(); var rs = empRows(); count(bar, rs.filter(function (r) { return r.style.display !== 'none'; }).length, rs.length, 'کارمند'); }

    // شرکا: وضعیت + نوعِ قرارداد
    function partBar() {
        var list = document.querySelector('#apx-partners .apb-list');
        var bar = mkBar('apx-fbar-part', '<div class="apx-lnav" role="group" aria-label="وضعیت"><button type="button" data-st="" aria-pressed="true">همه</button><button type="button" data-st="on" aria-pressed="false">فعال</button><button type="button" data-st="off" aria-pressed="false">ختم‌شده</button></div>' +
            '<div class="apx-lrow"><span class="apx-lsel"><select data-s="ct" aria-label="نوعِ قرارداد"><option value="">همه قراردادها</option><option>شراکت عمومی تجارت</option><option>شراکت فروشگاه</option><option>پروژه / فعالیت مشخص</option></select></span></div>' +
            '<div class="apx-lflow"><span class="apx-lcount"></span></div>', list);
        if (bar && !bar.__on) {
            bar.__on = 1;
            bar.querySelectorAll('[data-st]').forEach(function (b) { b.addEventListener('click', function () { bar.querySelectorAll('[data-st]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); partApply(); }); });
            bar.querySelector('select').addEventListener('change', partApply);
        }
        return bar;
    }
    function partApply() {
        var bar = partBar(); if (!bar) return;
        var st = (bar.querySelector('[data-st][aria-pressed="true"]') || {}).getAttribute ? bar.querySelector('[data-st][aria-pressed="true"]').getAttribute('data-st') : '';
        var ct = bar.querySelector('select').value;
        var cards = Array.prototype.slice.call(document.querySelectorAll('#apb-plist .apb-card')), shown = 0;
        cards.forEach(function (c) {
            var pill = c.querySelector('.apb-pill'), p = c.querySelector('.apb-head p');
            var ok = (!st || (pill && pill.classList.contains(st))) && (!ct || (p && p.textContent.indexOf(ct) !== -1));
            c.classList.toggle('apx-fh-hide', !ok); if (ok) shown++;
        });
        count(bar, shown, cards.length, 'شریک');
    }

    // مصارف: دورهٔ زمانی + کتگوری + ترتیب (همان فیلتر/مرتب‌سازیِ قبلی)
    var expMode = 0;
    function expBar() {
        var tc = $('expenses-table'); tc = tc && tc.closest('.table-container');
        var bar = mkBar('apx-fbar-exp', '<div class="apx-lnav" role="group" aria-label="دورهٔ زمانی">' + NAV.map(function (t, i) { return '<button type="button" data-p="' + i + '" aria-pressed="' + (i === 0) + '">' + t + '</button>'; }).join('') + '</div>' +
            '<form class="apx-ldate" hidden><input class="apx-from" placeholder="1405/08/01" aria-label="از تاریخ شمسی" autocomplete="off"><span>تا</span><input class="apx-to" placeholder="1405/09/30" aria-label="تا تاریخ شمسی" autocomplete="off"><button type="submit">نمایش</button><span class="apx-lmsg"></span></form>' +
            '<div class="apx-lrow"><span class="apx-lsel"></span></div><div class="apx-lflow"><span class="apx-lcount"></span></div>', tc);
        if (bar && !bar.__on) {
            bar.__on = 1;
            var cat = $('filter-expense-category'), srt = document.querySelector('#sort-menu-expenses-page select');
            if (cat) { cat.setAttribute('aria-label', 'کتگوری'); cat.removeAttribute('onchange'); cat.onchange = null; cat.addEventListener('change', expApply); if (cat.options[0] && cat.options[0].value === 'all') cat.options[0].text = 'همه کتگوری‌ها'; bar.querySelector('.apx-lsel').appendChild(cat); }
            if (srt) { srt.setAttribute('aria-label', 'مرتب‌سازی'); bar.querySelector('.apx-lsel').appendChild(srt); }
            bar.querySelectorAll('[data-p]').forEach(function (b) { b.addEventListener('click', function () { expPeriod(+b.getAttribute('data-p')); }); });
            bar.querySelector('.apx-ldate').addEventListener('submit', function (e) { e.preventDefault(); expPeriod(4, true); });
        }
        return bar;
    }
    function expPeriod(i, fromForm) {
        var bar = expBar(); if (!bar) return;
        var form = bar.querySelector('.apx-ldate'), msg = bar.querySelector('.apx-lmsg'), f = $('filter-expense-from'), t = $('filter-expense-to');
        bar.querySelectorAll('[data-p]').forEach(function (b, j) { b.setAttribute('aria-pressed', String(i === j)); });
        form.hidden = i !== 4; msg.textContent = '';
        var now = today(0), wd = (new Date(Date.now() + 16200000).getUTCDay() + 1) % 7, lo = '', hi = '';
        if (i === 1) { lo = hi = dstr(now); }
        else if (i === 2) { lo = dstr(today(-wd - 7)); hi = dstr(today(-wd - 1)); }
        else if (i === 3) { var h = today(-(now % 100)); hi = dstr(h); lo = dstr(h - h % 100 + 1); }
        else if (i === 4) {
            var fi = form.querySelector('.apx-from'), ti = form.querySelector('.apx-to');
            if (!fromForm) { if (!fi.value) { fi.value = dstr(now - now % 100 + 1); ti.value = dstr(now); } }
            var a = parseDay(fi.value), z = parseDay(ti.value);
            if (!a || !z || a > z) { msg.textContent = 'تاریخ آغاز و پایان را به شکل ۱۴۰۵/۰۸/۲۵ وارد کنید.'; return; }
            lo = dstr(a); hi = dstr(z);
        }
        if (f) f.value = lo; if (t) t.value = hi;
        expMode = i;
        expApply();
    }
    var muteExp = false;
    function expApply() {
        var bar = expBar(); if (!bar) return;
        muteExp = true;
        try {
            var cat0 = $('filter-expense-category'); if (cat0 && cat0.options[0] && cat0.options[0].value === 'all' && cat0.options[0].text !== 'همه کتگوری‌ها') cat0.options[0].text = 'همه کتگوری‌ها';
            // (2.1.39) دورهٔ «همه»: فیلترِ تاریخ خالی بماند (پرشدنِ خودکارِ فیلدِ تاریخ با «امروز» همهٔ مصارف را پنهان می‌کرد)
            if (expMode === 0) { var _f0 = $('filter-expense-from'), _t0 = $('filter-expense-to'); if (_f0 && _f0.value) _f0.value = ''; if (_t0 && _t0.value) _t0.value = ''; }
            try { if (typeof filterExpenses === 'function') filterExpenses(); } catch (e) {}
            var rs = Array.prototype.slice.call(document.querySelectorAll('#expenses-table tbody tr.product-card-row')).filter(real);
            var vis = rs.map(function (r) { return r.style.display !== 'none'; });
            rs.forEach(function (r, i) { r.__apxFv = vis[i]; });   // نتیجهٔ فیلترها (بدونِ جستجو) برای مسیرِ سریعِ جستجو
            var q = Q.expenses || '';
            if (q) { try { searchExpensesList(q); } catch (e) {} rs.forEach(function (r, i) { r.style.display = (vis[i] && r.style.display !== 'none') ? '' : 'none'; }); }
            var srt = bar.querySelector('select[aria-label="مرتب‌سازی"]');
            if (srt && srt.value && srt.value !== 'date-desc') { try { sortExpensesList(srt.value); } catch (e) {} }
            // ترتیبِ پایه (همان ترتیبِ انتخاب‌شده) برای برگشت پس از پاک‌کردنِ جستجو
            Array.prototype.slice.call(document.querySelectorAll('#expenses-table tbody tr.product-card-row')).filter(real).forEach(function (r, i) { r.__apxBase = i; });
            expRank(rs, q);
            count(bar, rs.filter(function (r) { return r.style.display !== 'none'; }).length, rs.length, 'مصرف');
        } finally { setTimeout(function () { muteExp = false; }, 0); }
    }

    // (2.1.39) ترتیبِ نتایجِ جستجوی مصارف: نزدیک‌ترین نتیجه‌ها بالا (مثلاً همان مبلغِ دقیق یا همان شخص)،
    //  هم‌امتیازها به همان ترتیبِ انتخاب‌شده؛ با پاک‌شدنِ جستجو ترتیبِ قبلی برمی‌گردد. فقط جای ردیف‌ها عوض می‌شود.
    function expRank(rs, q) {
        var tb = document.querySelector('#expenses-table tbody'); if (!tb || !rs.length) return;
        if (rs.some(function (r) { return r.__apxBase === undefined || r.parentNode !== tb; })) return;
        var cur0 = Array.prototype.slice.call(tb.querySelectorAll('tr.product-card-row')).filter(real);
        if (cur0.length !== rs.length) return;
        var want = rs.slice().sort(function (a, b) {
            if (q) {
                var va = a.style.display !== 'none', vb = b.style.display !== 'none';
                if (va !== vb) return va ? -1 : 1;
                if (va) { var d = (b.__apxScore || 0) - (a.__apxScore || 0); if (d) return d; }
            }
            return a.__apxBase - b.__apxBase;
        });
        if (want.every(function (r, i) { return r === cur0[i]; })) return;
        var anchor = cur0[cur0.length - 1].nextSibling;
        want.forEach(function (r) { tb.insertBefore(r, anchor); });
    }

    // (2.1.37) مسیرِ سریعِ جستجوی مصارف: فیلترها همان نتیجهٔ قبلی‌اند؛ فقط جستجو دوباره اعمال می‌شود.
    //  اگر فهرست تازه ساخته شده یا ترتیبِ غیرپیش‌فرض فعال است، همان مسیرِ کامل (expApply).
    function expQuick() {
        var bar = expBar(); if (!bar) return;
        var rs = Array.prototype.slice.call(document.querySelectorAll('#expenses-table tbody tr.product-card-row')).filter(real);
        var srt = bar.querySelector('select[aria-label="مرتب‌سازی"]');
        if (!rs.length || (srt && srt.value && srt.value !== 'date-desc') || rs.some(function (r) { return r.__apxFv === undefined; })) { expApply(); return; }
        muteExp = true;
        try {
            var q = Q.expenses || '';
            if (q) { try { searchExpensesList(q); } catch (e) {} }
            rs.forEach(function (r) { var want = (r.__apxFv && (!q || r.style.display !== 'none')) ? '' : 'none'; if (r.style.display !== want) r.style.display = want; });
            expRank(rs, q);
            count(bar, rs.filter(function (r) { return r.style.display !== 'none'; }).length, rs.length, 'مصرف');
        } finally { setTimeout(function () { muteExp = false; }, 0); }
    }

    // ── نشاندنِ هدر روی صفحهٔ فعال ──
    // (2.1.19) ویب/دسکتاپ: تب‌ها زیرِ هدر و بالای فیلترها (نوارِ ثابت)؛ موبایل: مثلِ قبل داخلِ هدر
    var tabBar = null;
    function wide() { return (window.innerWidth || 0) > 768; }
    function placeTabs(act, h) {
        var tabs = $('apx-fh-tabs'); if (!tabs) return;
        if (!tabBar) { tabBar = document.createElement('div'); tabBar.id = 'apx-fh-tabbar'; tabBar.className = 'apx-fh-tabbar'; }
        if (wide()) {
            if (tabs.parentNode !== tabBar) tabBar.appendChild(tabs);
            if (tabBar.parentNode !== act || tabBar.previousElementSibling !== h) act.insertBefore(tabBar, h.nextSibling);
            tabBar.style.top = (h.offsetHeight || 0) + 'px';
        } else {
            if (tabs.parentNode !== h) h.appendChild(tabs);
            if (tabBar.parentNode) tabBar.parentNode.removeChild(tabBar);
        }
    }
    var _rz = null;
    window.addEventListener('resize', function () { clearTimeout(_rz); _rz = setTimeout(function () { if (cur) { try { sync(); } catch (e) {} } }, 120); });
    function sync() {
        var act = document.querySelector('.section.active');
        var t = act ? tabOfSec(act.id) : null;
        if (t && t.k === 'cashbox') {   // در «امور مالی» فقط پنلِ خزانه‌ها تب است
            var p = $('fin-cashbox'); if (p && p.style.display === 'none') t = null;
        }
        if (!t) { cur = null; return; }
        var h = buildHead();
        if (h.parentNode !== act) act.insertBefore(h, act.firstChild);
        placeTabs(act, h);
        if (!act.classList.contains('apx-fh-on')) act.classList.add('apx-fh-on');
        var _fresh = !cur || cur.k !== t.k;   // (2.1.37) ورودِ تازه به همین تب
        cur = t;
        var _ht = h.querySelector('.apx-fh-t'); if (_ht.textContent !== t.t) _ht.textContent = t.t;
        // (2.1.43) کدِ قدیمیِ عنوانِ «امور مالی» گاهی متنِ اضافه در همین عنوان می‌گذاشت، عنوان دراز می‌شد و جستجو
        //  به ردیفِ پایین می‌رفت؛ عنوان فقط دکمهٔ برگشت + نامِ تب بماند.
        cleanTitle(h);
        var qi = h.querySelector('#apx-fh-q'); if (qi.placeholder !== t.ph) qi.placeholder = t.ph; if (qi.value !== (Q[t.k] || '')) qi.value = Q[t.k] || '';
        document.querySelectorAll('#apx-fh-tabs button').forEach(function (b) { var _sv = String(b.getAttribute('data-k') === t.k); if (b.getAttribute('aria-selected') !== _sv) b.setAttribute('aria-selected', _sv); });
        // نوارِ فیلترِ همان تب
        if (t.k === 'cashbox') cashApply();
        else if (t.k === 'employee-management') { empBar(); if (Q[t.k]) search(t); else empCount(); }
        else if (t.k === 'partners') { partBar(); if (Q[t.k]) search(t); else partApply(); }
        // (2.1.37) فهرستِ مصارف فقط هنگامِ ورود به تب دوباره ساخته/فیلتر می‌شود؛ فراخوانی‌های تکراریِ
        //  sync (لایه‌های پیچیده بر showSection و تایمرها) دیگر هر بار کلِ فهرست را از نو نمی‌سازند.
        //  هر بار که برنامه فهرست را دوباره بسازد (ثبت/ویرایش/حذف)، دیدبانِ همان فهرست (watch) فیلترها را دوباره اعمال می‌کند.
        else if (t.k === 'expenses') { expBar(); if (_fresh) expApply(); }
        watch();
    }

    // بازسازیِ فهرست‌ها توسطِ برنامه → فیلترِ همان تب دوباره
    var watched = false, _t = null;
    function later(fn) { clearTimeout(_t); _t = setTimeout(fn, 60); }
    function watch() {
        if (watched || typeof MutationObserver === 'undefined') return;
        var a = $('fin-cashbox'), b = document.querySelector('#employees-table tbody'), c = $('apb-plist'), d = document.querySelector('#expenses-table tbody');
        if (!a || !b || !d) return;
        watched = true;
        new MutationObserver(function () { if (!muteCash && cur && cur.k === 'cashbox') later(cashApply); }).observe(a, { childList: true, subtree: true });
        new MutationObserver(function () { if (cur && cur.k === 'employee-management') later(function () { var c0 = cur; if (!c0 || c0.k !== 'employee-management') return; if (Q[c0.k]) search(c0); else empCount(); }); }).observe(b, { childList: true });
        new MutationObserver(function () { if (!muteExp && cur && cur.k === 'expenses') later(expApply); }).observe(d, { childList: true });
        if (c) new MutationObserver(function () { if (cur && cur.k === 'partners') later(partApply); }).observe(c, { childList: true });
    }

    function wrap() {
        var s = window.showSection;
        if (typeof s !== 'function' || s.__apx2118) return typeof s === 'function';
        var w = function () { var out = s.apply(this, arguments); try { sync(); } catch (e) {} setTimeout(function () { try { sync(); } catch (e) {} }, 30); return out; };
        Object.keys(s).forEach(function (k) { try { w[k] = s[k]; } catch (e) {} });
        w.__apx2118 = true;
        try { window.showSection = w; } catch (e) {}
        var f = window.switchFinancialTab;
        if (typeof f === 'function' && !f.__apx2118) {
            var wf = function () { var out = f.apply(this, arguments); setTimeout(function () { try { sync(); } catch (e) {} }, 0); return out; };
            Object.keys(f).forEach(function (k) { try { wf[k] = f[k]; } catch (e) {} });
            wf.__apx2118 = true; window.switchFinancialTab = wf;
        }
        return true;
    }
    var n = 0, tm = setInterval(function () { wrap(); try { sync(); } catch (e) {} if (++n > 40) clearInterval(tm); }, 300);
    wrap();
    window.__apxFinHub = { sync: sync, go: go, state: function () { return { tab: cur && cur.k, q: Q }; } };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.18) فورم‌ها:
//  • تاریخِ سررسید به‌طورِ پیش‌فرض تاریخ و ساعتِ همین لحظه را نشان می‌دهد (مثلِ دیگر فیلدهای تاریخ) و دستی
//    قابلِ اصلاح است؛ فقط وقتی کاربر آن را عوض کند ذخیره می‌شود (یادآوریِ بی‌جا ساخته نمی‌شود).
//  • ویب/دسکتاپ: سررسید در کنارِ «دریافتی/پرداختی» و «انتخاب خزانه».
//  • «نوت» و «اطلاعات بیشتر» بدونِ کانتینر/عنوانِ داخلی و با آیکن (مثلِ دیگر فورم‌ها).
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2118form) return; window.__apx2118form = true;
    function $(id) { return document.getElementById(id); }
    var DUE = [['sales', 'sales-form'], ['purchase', 'purchase-form'], ['receipt', 'receipt-form'], ['payment', 'payment-form']];

    function nowStr() { try { if (typeof _nowJalaliDateTime === 'function') return _nowJalaliDateTime(); } catch (e) {} return ''; }
    function shown(id) { var s = $(id); return !!(s && (s.classList.contains('active') || s.offsetParent)); }
    function fillDefaults() {
        DUE.forEach(function (d) {
            var inp = $('apx-due-' + d[0]);
            if (!inp || !shown(d[1])) return;
            if (inp.dataset.touched === '1' || String(inp.value || '').trim()) return;
            var v = nowStr(); if (!v) return;
            inp.value = v; inp.dataset.auto = '1'; inp.dataset.autoVal = v;
            if (inp.parentNode && inp.parentNode.classList) inp.parentNode.classList.add('has-val');
        });
    }

    // سررسید کنارِ دریافتی/پرداختی و خزانه
    function place() {
        ['sales', 'purchase'].forEach(function (k) {
            var w = $('apx-due-' + k + '-wrap'); if (!w) return;
            var row = w.parentNode && w.parentNode.querySelector(':scope > .bill-receive-row');
            if (!row) { var sec = $(k + '-form'); row = sec && sec.querySelector('.bill-receive-row'); }
            if (row && w.parentNode !== row) { row.appendChild(w); row.classList.add('apx-due-in'); }
        });
        [['receipt', 'receipt-cashbox'], ['payment', 'payment-cashbox']].forEach(function (p) {
            var w = $('apx-due-' + p[0] + '-wrap'); if (!w || w.parentNode && w.parentNode.classList.contains('apx-due-pair')) return;
            var sel = $(p[1]); if (!sel) return;
            var fld = sel.closest('.bill-field') || sel.parentNode;
            if (!fld || !fld.parentNode) return;
            var pair = document.createElement('div'); pair.className = 'apx-due-pair';
            fld.parentNode.insertBefore(pair, fld);
            pair.appendChild(fld); pair.appendChild(w);
        });
    }

    // نوت / اطلاعات بیشتر با آیکن
    var TA = [['sales-bill-details', 'fa-note-sticky'], ['sales-notes', 'fa-circle-info'], ['purchase-bill-details', 'fa-note-sticky'], ['purchase-notes', 'fa-circle-info'],
        ['receipt-description', 'fa-circle-info'], ['payment-description', 'fa-circle-info'], ['sale-return-notes', 'fa-circle-info'], ['purchase-return-notes', 'fa-circle-info']];
    function icons() {
        TA.forEach(function (t) {
            var ta = $(t[0]); if (!ta) return;
            var f = ta.closest('.bill-field-textarea') || ta.parentNode;
            if (!f || f.querySelector(':scope > .apx-ta-ic')) return;
            var i = document.createElement('i'); i.className = 'fas ' + t[1] + ' bill-field-icon apx-ta-ic'; i.setAttribute('aria-hidden', 'true');
            f.insertBefore(i, f.firstChild);
            f.classList.add('apx-ta');
        });
    }

    var css = [
        // بدونِ عنوانِ داخلی (کانتینر) — همان شکلِ «اطلاعات بیشتر» در فورمِ دریافتی
        '.apx-note-grid .apx-nlbl{display:none !important;}',
        '.apx-note-grid > .bill-field.bill-field-textarea{padding-top:12px !important;padding-bottom:12px !important;}',
        '.bill-field-textarea.apx-ta{display:flex !important;align-items:flex-start !important;gap:10px !important;}',
        '.bill-field-textarea.apx-ta > .apx-ta-ic{flex:0 0 auto;margin-top:13px;}',
        '.bill-field-textarea.apx-ta > textarea{flex:1 1 auto;min-width:0;padding-right:0 !important;}',
        '.apx-due-pair{display:flex;flex-direction:column;gap:inherit;}',
        '@media (min-width:769px){' +
            '#sales-form:not(.apex-order-mode) .bill-receive-row.apx-due-in,#purchase-form .bill-receive-row.apx-due-in{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr) !important;}' +
            '.bill-receive-row.apx-due-in > .bill-more-toggle{display:none !important;}' +
            '.bill-receive-row.apx-due-in > .apx-due-wrap{margin:0 !important;align-self:start;min-height:54px;}' +
            '.apx-due-pair{flex-direction:row;align-items:stretch;gap:12px;}' +
            '.apx-due-pair > *{flex:1 1 0;min-width:0;margin-top:0 !important;margin-bottom:0 !important;}' +
        '}',
        '@media (max-width:768px){.apx-due-pair{gap:12px;}.apx-due-pair > *{margin:0 !important;}}'
    ].join('\n');
    try { var st = document.createElement('style'); st.id = 'apx-2118-form'; st.textContent = css; document.head.appendChild(st); } catch (e) {}

    function tick() { try { place(); icons(); fillDefaults(); } catch (e) {} }
    setInterval(tick, 1200);
    document.addEventListener('focusin', function (e) { if (e.target && e.target.classList && e.target.classList.contains('apx-due-input')) { /* کاربر فیلد را باز کرد */ } }, true);
    var s0 = window.showSection;
    if (typeof s0 === 'function' && !s0.__apx2118f) {
        var w = function () { var o = s0.apply(this, arguments); setTimeout(tick, 40); return o; };
        Object.keys(s0).forEach(function (k) { try { w[k] = s0[k]; } catch (e) {} });
        w.__apx2118f = true; w.__apx2118 = s0.__apx2118; window.showSection = w;
    }
    setTimeout(tick, 300);
    window.__apxForm2118 = { tick: tick, fill: fillDefaults };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.18) «اشخاص» و «اجناس» مطابقِ طرحِ v9: کارت‌های خلاصه (قابلِ کلیک برای فیلتر)، فیلترها و
//  مرتب‌سازیِ هدر زیرِ هدر و همیشه دیده‌شونده (همان کنترل‌های قبلی با همان کار)، شمار و «پاک کردن»،
//  و فهرستِ یکپارچه با آیکن/نام/جزئیات، مقدارِ رنگی، وضعیت و سه‌نقطه. دکمه‌های مرتب‌سازی و فیلترِ
//  پیشرفته از هدر برداشته شد. فقط نمایش: ارقام از همان ردیف‌های برنامه خوانده می‌شود؛ محاسبه‌ای عوض نمی‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (window.__apx2118dir) return; window.__apx2118dir = true;
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function nd(s) { return String(s == null ? '' : s).replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }); }
    function num(s) { var n = parseFloat(nd(s).replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; }
    function fmt(n) { try { if (typeof formatNumber === 'function') return formatNumber(n); } catch (e) {} return String(Math.round(n * 100) / 100); }
    function curName(c) {
        var code = c === '$' ? 'USD' : c;
        try { var x = (typeof CurrencySystem !== 'undefined' && CurrencySystem.getCurrency) ? CurrencySystem.getCurrency(code) : null; if (x && (x.nameLocal || x.name)) return x.nameLocal || x.name; } catch (e) {}
        return code === 'AFN' ? 'افغانی' : code === 'USD' ? 'دالر' : code;
    }
    var DB = function () { return (typeof db !== 'undefined' && db) ? db : window.db; };

    var K = {
        persons: { sec: 'persons-list', table: 'persons-table', search: 'global-search-persons', noun: 'شخص', sort: 'sort-menu-persons', filter: 'filter-menu-persons',
            labels: ['نام شخص', 'مانده', 'وضعیت'], tags: [['baqi', 'باقیداری', 'apx-red'], ['talab', 'طلب', 'apx-blue'], ['z', 'تصفیه', 'apx-grey']], pill: 'filter-person-type', hideSel: ['filter-person-balance'] },
        products: { sec: 'products-list', table: 'products-table', search: 'global-search-products', noun: 'جنس', sort: 'sort-menu-products', filter: 'filter-menu-products',
            labels: ['نام جنس', 'موجودی', 'قیمت فروش'], tags: [['ok', 'موجود', 'apx-green'], ['low', 'کمبود', 'apx-orange'], ['out', 'تمام‌شده', 'apx-grey']], pill: 'filter-product-category', hideSel: ['filter-stock-status'] }
    };
    // (2.1.20) فیلترهای فشرده مثلِ «لیست ورودی و خروجی جنس»: دکمه‌های نوع/کتگوری + تیک‌های وضعیت (همه روشن)
    var OFF = { persons: {}, products: {} };

    // ── ساختِ نوارِ زیرِ هدر ──
    function build(k) {
        var L = K[k], sec = $(L.sec), table = $(L.table);
        if (!sec || !table) return false;
        if (k === 'products' && $('ps-transfer-btn')) return true;   // پمپ: «ذخایر» صفحهٔ جداگانهٔ خودش را دارد
        if (sec.querySelector('.apx-dbar')) return true;
        var tc = table.closest('.table-container'); if (!tc) return false;
        sec.classList.add('apx-dir', 'apx-dir-' + k);
        // دکمه‌های مرتب‌سازی/فیلترِ پیشرفتهٔ هدر برداشته می‌شوند (کنترل‌هایشان پایین‌تر می‌آیند)
        sec.querySelectorAll('.list-header-filter .filter-icon-btn').forEach(function (b) {
            var oc = b.getAttribute('onclick') || '';
            if (/toggleSortMenu|toggleFilterMenu/.test(oc)) b.classList.add('apx-dhide');
        });
        var bar = document.createElement('div');
        bar.className = 'apx-dbar';
        bar.innerHTML = '<div class="apx-dnav"><span class="apx-dpills" role="group"></span><span class="apx-dctl"></span></div>' +
            '<div class="apx-dflow">' + L.tags.map(function (t) {
                return '<button type="button" class="apx-dm ' + t[2] + '" data-t="' + t[0] + '" aria-pressed="true"><span class="apx-ck"><i class="fas fa-check"></i></span><span class="apx-dml">' + t[1] + '</span><span class="apx-dmv"></span></button>';
            }).join('') + '<span class="apx-dcount"></span><button type="button" class="apx-dreset">همه</button></div>';
        tc.parentNode.insertBefore(bar, tc);
        // همان منوهای فیلتر و مرتب‌سازی (با همان کار) داخلِ نوار
        var ctl = bar.querySelector('.apx-dctl');
        var fm = $(L.filter), sm = $(L.sort);
        if (fm) { ctl.appendChild(fm); fm.classList.add('apx-dinline'); }
        if (sm) {
            ctl.appendChild(sm); sm.classList.add('apx-dinline');
            var sel = sm.querySelector('select');
            if (sel && !sel.querySelector('option[value=""]')) {
                var o = document.createElement('option'); o.value = ''; o.textContent = 'ترتیبِ پیش‌فرض'; sel.insertBefore(o, sel.firstChild); sel.value = '';
                var oc = sel.getAttribute('onchange') || ''; sel.removeAttribute('onchange'); sel.onchange = null;
                sel.addEventListener('change', function () {
                    if (!sel.value) { reload(k); return; }
                    try { if (k === 'persons') sortPersonsList(sel.value); else sortProductsList(sel.value); } catch (e) {}
                    later(k);
                });
            }
        }
        // سرِ ستون‌های فهرست
        var lab = document.createElement('div'); lab.className = 'apx-dlab';
        lab.innerHTML = L.labels.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '<span></span>';
        tc.insertBefore(lab, tc.firstChild);
        tc.classList.add('apx-dledger');

        bar.querySelectorAll('.apx-dm').forEach(function (b) {
            b.addEventListener('click', function () { var t = b.getAttribute('data-t'); OFF[k][t] = !OFF[k][t]; apply(k); });
        });
        bar.querySelector('.apx-dreset').addEventListener('click', function () { resetAll(k); });
        var q = $(L.search); if (q) q.addEventListener('input', function () { later(k); });
        var tb = table.querySelector('tbody');
        if (tb && typeof MutationObserver !== 'undefined') { var mo = new MutationObserver(function () { clearTimeout(_t[k]); try { decorate(k); apply(k); } catch (e) { later(k); } try { mo.takeRecords(); } catch (e) {} }); mo.observe(tb, { childList: true }); }   // (2.1.22) پیش از نمایش
        later(k);
        return true;
    }
    function reload(k) {
        try { if (typeof applyAdvancedFilter === 'function') applyAdvancedFilter(k); else if (k === 'persons') loadPersonsList(); else loadProductsList(); } catch (e) {}
        var L = K[k]; [L.filter, L.sort].forEach(function (id) { var m = $(id); if (m) m.style.display = ''; });
        later(k);
    }
    function resetAll(k) {
        var L = K[k]; OFF[k] = {};
        var fm = $(L.filter); if (fm) fm.querySelectorAll('select').forEach(function (s) { s.value = s.options[0] ? s.options[0].value : 'all'; });
        var sm = $(L.sort), ss = sm && sm.querySelector('select'); if (ss) ss.value = '';
        var q = $(L.search); if (q) q.value = '';
        reload(k);
    }

    var _t = {};
    function later(k) { clearTimeout(_t[k]); _t[k] = setTimeout(function () { try { decorate(k); apply(k); } catch (e) { try { console.warn('apx dir', e); } catch (_) {} } }, 30); }

    // ── تزئینِ ردیف‌ها ──
    var pmap = null, pmapAt = 0;
    function persons() {
        if (pmap && Date.now() - pmapAt < 1500) return pmap;
        pmap = {}; pmapAt = Date.now();
        try { (DB().getPersons() || []).forEach(function (p) { pmap[String(p.id)] = p; }); } catch (e) {}
        return pmap;
    }
    var prmap = null, prAt = 0;
    function products() {
        if (prmap && Date.now() - prAt < 1500) return prmap;
        prmap = {}; prAt = Date.now();
        try { var d = DB(); ((d.getAllProducts && d.getAllProducts()) || d.getProducts() || []).forEach(function (p) { prmap[String(p.id)] = p; }); } catch (e) {}
        return prmap;
    }
    function idOf(card, re) {
        var h = card.outerHTML.match(re);
        return h ? h[1] : '';
    }
    function parts(t) {   // «85,405($)-9,403(AFN)» → [{n, c}]
        var out = [], re = /([\d.,٬۰-۹]+)\s*\(([^)]+)\)/g, m;
        t = String(t || '');
        while ((m = re.exec(t))) out.push({ n: num(m[1]), c: m[2] === '$' ? 'USD' : m[2] });
        return out;
    }
    function decorate(k) {
        var L = K[k], table = $(L.table); if (!table) return;
        if (k === 'persons') {
            var pm = persons();
            table.querySelectorAll('tbody .person-card').forEach(function (c) {
                var bal = c.querySelector('.person-card-balance span'), deb = c.querySelector('.person-card-debt span');
                var sig = (bal ? bal.textContent : '') + '|' + (deb ? deb.textContent : '');
                if (c.getAttribute('data-apx-sig') === sig && c.classList.contains('apx-dd')) return;
                if (!c.querySelector('.person-card-name')) return;   // ردیفِ انتخابگر یا نوعِ دیگر
                c.setAttribute('data-apx-sig', sig);
                var id = idOf(c, /showPersonTransactions\((\d+)\)|deletePerson\((\d+)\)|ActionBar\(event,\s*(\d+)\)/);
                if (!id) { var mm = c.outerHTML.match(/(?:showPersonTransactions|showPersonForm|deletePerson)\((\d+)\)|ActionBar\(event,\s*(\d+)\)/); id = mm ? (mm[1] || mm[2]) : ''; }
                var p = pm[String(id)] || null;
                var B = parts(bal ? bal.textContent : ''), D = parts(deb ? deb.textContent : '');
                var tag = B.length ? 'baqi' : (D.length ? 'talab' : 'none');
                c.setAttribute('data-apx-t', tag);
                c.classList.add('apx-dd');
                var main = c.querySelector('.person-card-main');
                var sub = c.querySelector('.apx-dsub');
                var subTxt = p ? [p.phone, p.category].filter(function (x) { return x && String(x).trim(); }).join(' · ') : '';
                if (main) {
                    var nm = main.querySelector('.person-card-name');
                    if (main.children.length > 2 && !main.querySelector('.apx-did')) subTxt = '';
                    if (nm && !nm.parentNode.classList.contains('apx-did')) { var w = document.createElement('div'); w.className = 'apx-did'; nm.parentNode.insertBefore(w, nm); w.appendChild(nm); }
                    if (!sub) { sub = document.createElement('small'); sub.className = 'apx-dsub'; var host = main.querySelector('.apx-did'); (host || main).appendChild(sub); }
                    sub.textContent = subTxt; sub.hidden = !subTxt;
                }
                var v = c.querySelector(':scope > .apx-dval');
                if (!v) { v = document.createElement('div'); v.className = 'apx-dval'; var act = c.querySelector('.person-card-actions'); c.insertBefore(v, act); }
                var lines = B.map(function (x) { return '<div class="apx-red"><bdi dir="ltr">' + fmt(x.n) + '</bdi><small>' + esc(curName(x.c)) + '</small></div>'; })
                    .concat(D.map(function (x) { return '<div class="apx-blue"><bdi dir="ltr">' + fmt(x.n) + '</bdi><small>' + esc(curName(x.c)) + '</small></div>'; }));
                v.innerHTML = lines.join('') || '<div class="apx-grey"><bdi>0</bdi><small>تصفیه</small></div>';
                var tg = c.querySelector(':scope > .apx-dtag');
                if (!tg) { tg = document.createElement('div'); tg.className = 'apx-dtag'; c.insertBefore(tg, c.querySelector('.person-card-actions')); }
                tg.innerHTML = tag === 'baqi' && D.length ? '<span class="apx-red">باقیداری</span><span class="apx-blue">طلب</span>'
                    : '<span class="' + (tag === 'baqi' ? 'apx-red' : tag === 'talab' ? 'apx-blue' : 'apx-grey') + '">' + (tag === 'baqi' ? 'باقیداری' : tag === 'talab' ? 'طلب' : 'تصفیه') + '</span>';
                c.style.setProperty('--apx-mark', tag === 'baqi' ? '#D63139' : tag === 'talab' ? '#176BD4' : '#A3A29A');
            });
        } else {
            var prm = products();
            table.querySelectorAll('tbody .product-card').forEach(function (c) {
                var cells = c.querySelectorAll(':scope > .product-card-cell-data');
                if (!cells.length) return;
                var sig = Array.prototype.map.call(cells, function (x) { return x.textContent; }).join('|');
                if (c.getAttribute('data-apx-sig') === sig && c.classList.contains('apx-dd')) return;
                c.setAttribute('data-apx-sig', sig);
                var id = idOf(c, /ActionBar\(event,\s*(\d+)\)/);
                var p = prm[String(id)] || null;
                var stockTxt = '', priceTxt = '';
                cells.forEach(function (x) { var t = x.textContent || ''; var s = x.querySelector('span'); if (/موجودی/.test(t)) stockTxt = s ? s.textContent : t; else if (/قیمت/.test(t)) priceTxt = s ? s.textContent : t; });
                // (2.1.41) «۳۵ کارتن و ۱۵ بسته»: فقط عددِ اول (واحدِ اصلی) بزرگ نوشته شود و بقیه زیرِ آن — قبلاً همهٔ رقم‌ها پشتِ هم (۳۵۱۵) می‌شدند
                var _sm = String(stockTxt).replace(/[\u200f\u200e]/g, '').trim().match(/^(-?[\d.,٬۰-۹]+)\s*(.*)$/);
                var st = _sm ? num(_sm[1]) : num(stockTxt), unit = _sm ? _sm[2].trim() : String(stockTxt).replace(/[\u200f\u200e]/g, '').replace(/[-\d.,٬۰-۹\s]+/, '').trim();
                var min = p ? (parseFloat(p.minStock) || 5) : 5;
                var tag = st <= 0 ? 'out' : (st <= min ? 'low' : 'ok');
                c.setAttribute('data-apx-t', tag);
                c.classList.add('apx-dd');
                var main = c.querySelector('.product-card-main');
                var nm = main && main.querySelector('.product-card-name');
                if (nm && !nm.parentNode.classList.contains('apx-did')) { var w2 = document.createElement('div'); w2.className = 'apx-did'; nm.parentNode.insertBefore(w2, nm); w2.appendChild(nm); }
                var sub = c.querySelector('.apx-dsub');
                var extra = main && Array.prototype.some.call(main.children, function (x) { return !/product-card-img|apx-did|product-card-name/.test(x.className || ''); });
                var subTxt = extra ? '' : p ? [p.categoryMain || p.category, p.code].filter(function (x) { return x && String(x).trim(); }).join(' · ') : '';
                if (!sub && main) { sub = document.createElement('small'); sub.className = 'apx-dsub'; (main.querySelector('.apx-did') || main).appendChild(sub); }
                if (sub) { sub.textContent = subTxt; sub.hidden = !subTxt; }
                var act = c.querySelector('.product-card-actions');
                var v = c.querySelector(':scope > .apx-dval');
                if (!v) { v = document.createElement('div'); v.className = 'apx-dval'; c.insertBefore(v, act); }
                var cls = tag === 'out' ? 'apx-grey' : tag === 'low' ? 'apx-orange' : 'apx-green';
                // (2.1.42) واحدِ اصلی/فرعی همیشه نوشته شود (مثلِ لیستِ ورودی و خروجی)؛ وضعیتِ کمبود/تمام‌شده کنارِ آن در قوس
                var _u2 = unit || (p ? String(p.unit || '').trim() : ''), _sl = tag === 'ok' ? '' : (tag === 'low' ? 'کمبود' : 'تمام‌شده');
                v.innerHTML = '<div class="' + cls + '"><bdi dir="ltr">' + esc(fmt(st)) + '</bdi><small>' + esc(_u2 ? (_u2 + (_sl ? ' (' + _sl + ')' : '')) : (_sl || 'موجود')) + '</small></div>';
                var pr = c.querySelector(':scope > .apx-dprice');
                if (!pr) { pr = document.createElement('div'); pr.className = 'apx-dprice'; c.insertBefore(pr, act); }
                var pt = String(priceTxt || '').trim();
                var pm2 = pt.match(/^([\d.,٬۰-۹\s]+)\s*(.*)$/);
                pr.innerHTML = (!pt || pt === '—' || pt === '-') ? '<div><bdi>—</bdi></div>' : (pm2 ? '<div><bdi dir="ltr">' + esc(pm2[1].trim()) + '</bdi><small>' + esc(pm2[2]) + '</small></div>' : '<div><bdi>' + esc(pt) + '</bdi></div>');
                c.style.setProperty('--apx-mark', tag === 'out' ? '#A3A29A' : tag === 'low' ? '#E8A33C' : '#2F9E6B');
            });
        }
    }

    // ── دکمه‌های نوع (اشخاص) / کتگوری (اجناس) — همان select اصلی را تنظیم می‌کنند ──
    function pills(k) {
        var L = K[k], sec = $(L.sec); if (!sec) return;
        var box = sec.querySelector('.apx-dpills'), sel = $(L.pill); if (!box || !sel) return;
        var opts = [];
        Array.prototype.forEach.call(sel.options, function (o) { opts.push([o.value, o.value === 'all' ? 'همه' : o.textContent]); });
        if (k === 'products') {
            try { var d = DB(); ((d.getProducts && d.getProducts()) || []).forEach(function (p) { var c = p.categoryMain; if (c && !opts.some(function (o) { return o[0] === c; })) opts.push([c, c]); }); } catch (e) {}
        }
        var sig = opts.map(function (o) { return o[0]; }).join('|') + '#' + sel.value;
        if (box.getAttribute('data-sig') === sig) return;
        box.setAttribute('data-sig', sig);
        if (k === 'products') {
            // (2.1.23) کتگوری‌ها یک فیلترِ کشویِ جدا (مثلِ فیلترِ موجودی) تا با زیاد شدنِ کتگوری‌ها بی‌نظمی نشود
            box.innerHTML = '<select class="apx-dcat" aria-label="کتگوری">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (sel.value === o[0] ? ' selected' : '') + '>' + esc(o[0] === 'all' ? 'همهٔ کتگوری‌ها' : o[1]) + '</option>'; }).join('') + '</select>';
            var cs = box.querySelector('select');
            cs.addEventListener('change', function () {
                var v = cs.value;
                if (!sel.querySelector('option[value="' + v.replace(/"/g, '\\"') + '"]')) { var o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o); }
                sel.value = v;
                try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
                try { if (typeof applyAdvancedFilter === 'function') applyAdvancedFilter(k); } catch (e) {}
                later(k);
            });
            return;
        }
        box.innerHTML = opts.map(function (o) { return '<button type="button" data-v="' + esc(o[0]) + '" aria-pressed="' + (sel.value === o[0]) + '">' + esc(o[1]) + '</button>'; }).join('');
        box.querySelectorAll('button').forEach(function (b) {
            b.addEventListener('click', function () {
                var v = b.getAttribute('data-v');
                if (!sel.querySelector('option[value="' + v.replace(/"/g, '\\"') + '"]')) { var o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o); }
                sel.value = v;
                try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
                try { if (typeof applyAdvancedFilter === 'function') applyAdvancedFilter(k); } catch (e) {}
                var L2 = K[k]; [L2.filter, L2.sort].forEach(function (id) { var m = $(id); if (m) m.style.display = ''; });
                later(k);
            });
        });
    }

    // ── فیلترِ کارت‌ها + شمار + خلاصه ──
    function apply(k) {
        var L = K[k], sec = $(L.sec), table = $(L.table); if (!sec || !table) return;
        var bar = sec.querySelector('.apx-dbar'); if (!bar) return;
        var FIRST = { 'filter-person-type': 'همه انواع', 'filter-person-balance': 'همه حساب‌ها', 'filter-product-category': 'همه کتگوری‌ها', 'filter-stock-status': 'همه وضعیت‌ها' };
        Object.keys(FIRST).forEach(function (id) { var s0 = $(id); if (s0 && s0.options[0] && s0.options[0].value === 'all' && s0.options[0].text !== FIRST[id]) s0.options[0].text = FIRST[id]; });
        var rows = Array.prototype.slice.call(table.querySelectorAll('tbody > tr')).filter(function (r) { return r.querySelector('.apx-dd'); });
        var off = OFF[k], shown = 0, sum = {}, cnt = { ok: 0, out: 0, low: 0, z: 0, baqi: 0, talab: 0 };
        (L.hideSel || []).forEach(function (id) { var hs = $(id); if (hs && hs.value !== 'all' && hs.querySelector('option[value="all"]')) { hs.value = 'all'; } });
        pills(k);
        rows.forEach(function (r) {
            var c = r.querySelector('.apx-dd'), t = c.getAttribute('data-apx-t');
            if (k === 'persons') {
                var B = parts((c.querySelector('.person-card-balance span') || {}).textContent), D = parts((c.querySelector('.person-card-debt span') || {}).textContent);
                B.forEach(function (x) { sum.baqi = sum.baqi || {}; sum.baqi[x.c] = (sum.baqi[x.c] || 0) + x.n; });
                D.forEach(function (x) { sum.talab = sum.talab || {}; sum.talab[x.c] = (sum.talab[x.c] || 0) + x.n; });
                var tg = []; if (B.length) tg.push('baqi'); if (D.length) tg.push('talab'); if (!tg.length) tg.push('z');
                tg.forEach(function (x) { cnt[x]++; });
                var ok = tg.some(function (x) { return !off[x]; });
            } else { cnt[t] = (cnt[t] || 0) + 1; var ok = !off[t]; }
            r.classList.toggle('apx-dhide', !ok);
            if (ok && r.style.display !== 'none') shown++;
        });
        bar.querySelectorAll('.apx-dm').forEach(function (b) {
            var t = b.getAttribute('data-t'), v = b.querySelector('.apx-dmv');
            b.setAttribute('aria-pressed', String(!off[t]));
            if (k === 'persons' && t !== 'z') {
                var m = sum[t] || {}, keys = Object.keys(m).sort(function (a, z) { return a === 'AFN' ? -1 : z === 'AFN' ? 1 : a.localeCompare(z); });
                v.innerHTML = keys.length ? keys.map(function (c) { return '<b><bdi dir="ltr">' + fmt(m[c]) + '</bdi><em>' + esc(curName(c)) + '</em></b>'; }).join('<i>·</i>') : '<b><bdi>0</bdi></b>';
            } else v.innerHTML = '<b><bdi>' + fmt(cnt[t] || 0) + '</bdi></b>';
        });
        var any = Object.keys(off).some(function (x) { return off[x]; });
        var fm = $(L.filter); if (fm) fm.querySelectorAll('select').forEach(function (s) { if (s.value && s.value !== 'all') any = true; });
        var q = $(L.search); if (q && q.value.trim()) any = true;
        var ss = $(L.sort) && $(L.sort).querySelector('select'); if (ss && ss.value) any = true;
        bar.querySelector('.apx-dcount').textContent = fmt(shown) + ' ' + L.noun;
        var rb = bar.querySelector('.apx-dreset'); rb.textContent = any ? 'پاک کردن' : 'همه'; rb.classList.toggle('on', any);
    }

    // ── سبک ──
    var D = '.apx-dir', X = ':not(#_d)';
    var css = [
        D + ' .list-header-filter .apx-dhide{display:none !important;}',
        '.apx-dbar{display:flex;flex-direction:column;align-items:center;gap:8px;margin:10px auto 8px;padding:0 10px;width:100%;box-sizing:border-box;}',
        '.apx-dbar *{box-sizing:border-box;}',
        '.apx-dnav,.apx-dflow{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center;max-width:100%;}',
        '.apx-dpills{display:contents;}',
        '.apx-dpills button,.apx-dm,.apx-dctl .apx-dinline select{font:inherit !important;font-size:13px !important;min-height:34px !important;height:34px !important;padding:0 12px !important;border-radius:10px !important;border:1px solid #E8E7E3 !important;background:transparent !important;color:#646460 !important;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;box-shadow:none !important;}',
        '.apx-dpills button[aria-pressed="true"]{color:#AE4400 !important;border-color:#FF852F !important;font-weight:700;}',
        '.apx-dctl{display:inline-flex;gap:6px;align-items:center;}',
        '.apx-dctl .filter-menu.apx-dinline{display:none !important;}',
        '.apx-dctl .sort-menu.apx-dinline{display:contents !important;position:static !important;}',
        '.apx-dctl .apx-dinline h4,.apx-dctl .apx-dinline label{display:none !important;}',
        '.apx-dctl .apx-dinline select{width:auto !important;min-width:0 !important;max-width:190px !important;line-height:normal !important;padding:0 8px !important;color:#21211F !important;}',
        '.apx-dm .apx-ck{width:15px;height:15px;border:1.6px solid currentColor;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;font-size:9px;}',
        '.apx-dm[aria-pressed="false"] .apx-ck i{display:none;}',
        '.apx-dm[aria-pressed="false"]{opacity:.75;}',
        '.apx-dm .apx-dml{font-weight:700;}',
        '.apx-dmv{display:inline-flex;align-items:baseline;gap:4px;font-size:12.5px;}',
        '.apx-dmv b{font-weight:800;display:inline-flex;align-items:baseline;gap:3px;}.apx-dmv em{font-style:normal;font-size:10.5px;font-weight:600;opacity:.8;}.apx-dmv i{font-style:normal;opacity:.6;}',
        '.apx-dm.apx-red[aria-pressed="true"]{color:#D63139 !important;border-color:#D63139 !important;}.apx-dm.apx-blue[aria-pressed="true"]{color:#176BD4 !important;border-color:#176BD4 !important;}',
        '.apx-dm.apx-green[aria-pressed="true"]{color:#2F9E6B !important;border-color:#2F9E6B !important;}.apx-dm.apx-orange[aria-pressed="true"]{color:#C2410C !important;border-color:#C2410C !important;}',
        '.apx-dm.apx-grey[aria-pressed="true"]{color:#21211F !important;border-color:#A3A29A !important;}',
        '.apx-dcount{font-size:11.5px;color:#646460;margin-inline-start:4px;}',
        '.apx-dreset{border:0;background:transparent;color:#AE4400;font:inherit;font-size:12px;font-weight:700;cursor:pointer;padding:2px 6px;}',
        '.apx-dreset:not(.on){display:none;}',
        // فهرستِ یکپارچه
        D + ' .apx-dledger' + X + '{max-width:none;margin:0 auto 90px !important;border:1px solid #E8E7E3 !important;border-radius:18px !important;background:#fff !important;overflow:hidden !important;padding:0 !important;box-shadow:none !important;width:calc(100% - 24px);}',
        D + ' .apx-dlab{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr) minmax(0,1fr) 40px;gap:8px;padding:10px 16px;background:#F1F1EE;color:#646460;font-size:12px;font-weight:600;border-bottom:1px solid #E8E7E3;}',
        D + ' .apx-dlab span:nth-child(n+2){text-align:center;}',
        D + ' .apx-dledger table,' + D + ' .apx-dledger tbody,' + D + ' .apx-dledger tr,' + D + ' .apx-dledger td{display:block !important;width:100% !important;border:0 !important;padding:0 !important;margin:0 !important;background:transparent !important;box-shadow:none !important;}',
        D + ' .apx-dledger thead{display:none !important;}',
        D + ' .apx-dledger tr + tr{border-top:1px solid #E8E7E3 !important;}',
        '#persons-list #persons-table > tbody > tr.apx-dhide:not(#_x),#products-list #products-table > tbody > tr.apx-dhide:not(#_x){display:none !important;}',
        D + ' .apx-dd' + X + '{display:grid !important;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr) minmax(0,1fr) 40px !important;gap:8px !important;align-items:center !important;padding:12px 16px !important;margin:0 !important;border:0 !important;border-radius:0 !important;box-shadow:none !important;background:transparent !important;position:relative;min-height:66px;}',
        D + ' .apx-dd' + X + '::after{content:"";position:absolute;right:0;top:12px;bottom:12px;width:4px;border-radius:4px 0 0 4px;background:var(--apx-mark,#A3A29A);}',
        D + ' .apx-dd:hover{background:rgba(136,136,136,.06) !important;}',
        D + ' .apx-dd > .person-card-balance,' + D + ' .apx-dd > .person-card-debt,' + D + ' .apx-dd > .product-card-cell-data{display:none !important;}',
        D + ' .apx-dd .person-card-main,' + D + ' .apx-dd .product-card-main{display:flex !important;align-items:center !important;gap:10px !important;min-width:0 !important;margin:0 !important;}',
        D + ' .apx-did{display:flex;flex-direction:column;min-width:0;gap:2px;}',
        D + ' .apx-did .person-card-name,' + D + ' .apx-did .product-card-name{font-size:14px !important;font-weight:800 !important;white-space:normal !important;overflow-wrap:anywhere;}',
        D + ' .apx-dsub{font-size:11.5px;color:#646460;overflow-wrap:anywhere;}',
        D + ' .apx-dd .person-card-avatar,' + D + ' .apx-dd .product-card-img{width:40px !important;height:40px !important;min-width:40px !important;border-radius:12px !important;background:#F1F1EE !important;color:var(--apx-mark,#646460) !important;display:flex !important;align-items:center !important;justify-content:center !important;overflow:hidden;}',
        D + ' .apx-dval,' + D + ' .apx-dprice,' + D + ' .apx-dtag{text-align:center;display:flex;flex-direction:column;gap:3px;align-items:center;min-width:0;}',
        D + ' .apx-dval > div,' + D + ' .apx-dprice > div{display:flex;flex-direction:column;align-items:center;line-height:1.25;}',
        D + ' .apx-dval bdi,' + D + ' .apx-dprice bdi{font-size:15px;font-weight:800;}',
        D + ' .apx-dval small,' + D + ' .apx-dprice small{font-size:11px;color:#646460;font-weight:600;}',
        D + ' .apx-red{color:#D63139;}' + D + ' .apx-blue{color:#176BD4;}' + D + ' .apx-green{color:#2F9E6B;}' + D + ' .apx-grey{color:#646460;}' + D + ' .apx-orange{color:#C2410C;}',
        D + ' .apx-dtag span{font-size:12.5px;font-weight:800;}',
        D + ' .apx-dd .person-card-actions,' + D + ' .apx-dd .product-card-actions{position:relative !important;justify-self:end !important;margin:0 !important;grid-column:4 !important;grid-row:1 !important;left:auto !important;right:auto !important;top:auto !important;bottom:auto !important;transform:none !important;}',
        D + ' .apx-dd > .person-card-main,' + D + ' .apx-dd > .product-card-main{grid-column:1 !important;grid-row:1 !important;}',
        D + ' .apx-dd > .apx-dval{grid-column:2 !important;grid-row:1 !important;}',
        D + ' .apx-dd > .apx-dtag,' + D + ' .apx-dd > .apx-dprice{grid-column:3 !important;grid-row:1 !important;}',
        '@media (max-width:600px){' +
            D + ' .apx-dlab,' + D + ' .apx-dd' + X + '{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) minmax(0,.9fr) 30px !important;padding-left:8px !important;padding-right:12px !important;gap:6px !important;}' +
            D + ' .apx-dd .person-card-avatar,' + D + ' .apx-dd .product-card-img{width:34px !important;height:34px !important;min-width:34px !important;}' +
            D + ' .apx-did .person-card-name,' + D + ' .apx-did .product-card-name{font-size:13px !important;}' +
            D + ' .apx-dval bdi,' + D + ' .apx-dprice bdi{font-size:13.5px;}' +
            '.apx-dpills button,.apx-dm,.apx-dctl .apx-dinline select{font-size:12px !important;height:32px !important;min-height:32px !important;padding:0 9px !important;}' +
            '.apx-dbar{padding:0 6px;}' + D + ' .apx-dledger' + X + '{width:calc(100% - 12px);}' +
        '}',
        // تاریک
        'body.dark-mode .apx-dpills button,body.dark-mode .apx-dm,body.dark-mode .apx-dctl .apx-dinline select{border-color:#34352F !important;color:#A3A29A !important;}',
        'body.dark-mode .apx-dctl .apx-dinline select{color:#F2F1EC !important;background:#11120F !important;}',
        'body.dark-mode .apx-dpills button[aria-pressed="true"]{color:#FF852F !important;border-color:#FF852F !important;}',
        'body.dark-mode .apx-dm.apx-red[aria-pressed="true"],body.dark-mode ' + D + ' .apx-red{color:#F26B6B !important;border-color:#F26B6B !important;}',
        'body.dark-mode .apx-dm.apx-blue[aria-pressed="true"],body.dark-mode ' + D + ' .apx-blue{color:#66ACFF !important;border-color:#66ACFF !important;}',
        'body.dark-mode .apx-dm.apx-green[aria-pressed="true"],body.dark-mode ' + D + ' .apx-green{color:#4CC38A !important;border-color:#4CC38A !important;}',
        'body.dark-mode .apx-dm.apx-orange[aria-pressed="true"],body.dark-mode ' + D + ' .apx-orange{color:#FF9449 !important;border-color:#FF9449 !important;}',
        'body.dark-mode .apx-dm.apx-grey[aria-pressed="true"]{color:#F2F1EC !important;border-color:#5A5A52 !important;}body.dark-mode ' + D + ' .apx-grey{color:#A3A29A;}',
        'body.dark-mode .apx-dcount{color:#A3A29A;}',
        'body.dark-mode .apx-dreset{color:#FF9449;}',
        'body.dark-mode ' + D + ' .apx-dledger' + X + '{background:#1F201D !important;border-color:#34352F !important;}',
        'body.dark-mode ' + D + ' .apx-dlab{background:#292927;color:#A3A29A;border-color:#34352F;}',
        'body.dark-mode ' + D + ' .apx-dledger tr + tr{border-top-color:#34352F !important;}',
        'body.dark-mode ' + D + ' .apx-dsub,body.dark-mode ' + D + ' .apx-dval small,body.dark-mode ' + D + ' .apx-dprice small{color:#A3A29A;}',
        'body.dark-mode ' + D + ' .apx-dd .person-card-avatar,body.dark-mode ' + D + ' .apx-dd .product-card-img{background:#292927 !important;}',
        'body.dark-mode ' + D + ' .apx-did .person-card-name,body.dark-mode ' + D + ' .apx-did .product-card-name,body.dark-mode ' + D + ' .apx-dprice bdi{color:#F2F1EC !important;}'
    ].join('\n');
    try { var st = document.createElement('style'); st.id = 'apx-2118-dir'; st.textContent = css; document.head.appendChild(st); } catch (e) {}

    function boot() { var a = build('persons'), b = build('products'); return a && b; }
    var n = 0, t = setInterval(function () { if (boot() || ++n > 80) clearInterval(t); }, 400);
    boot();
    window.addEventListener('jouya-data-change', function () { pmap = prmap = null; later('persons'); later('products'); });
    window.__apxDir = { decorate: decorate, apply: apply, later: later, reset: resetAll };
})();
// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.20) ظاهر و انتخاب
//   ۱) دکمهٔ برگشت در همهٔ صفحه‌ها با رفتنِ موس نارنجی می‌شود (روشن و تاریک)
//   ۲) جدولِ «اجناس و خدمات» در بل‌ها مثلِ شیتِ اکسل ساده است: با رفتنِ موس ردیف بلند/سایه‌دار نمی‌شود؛
//      آیکن‌های عملیاتِ آخرِ هر ردیف فقط رنگِ خودشان عوض می‌شود (حذف سرخ، افزودن سبز، کم‌کردن سفید/تیره)
//   ۳) انتخابِ اجناس/اشخاص برای «انتقالِ گدام» و «گزارش» درست مثلِ انتخابِ جنس از گدام در بلِ فروش:
//      روی «انتخاب» (یا کارتِ شخص) بزنید → همان لحظه افزوده و به فورم برگردانده می‌شود؛ نوارِ جداگانهٔ
//      «افزودن به …» دیگر نیست. انتخاب‌های قبلی حفظ می‌شوند. منطقِ فورم‌ها/گزارش‌ها دست نخورده است.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apex2120ui) return;
    window.__apex2120ui = true;

    var OR = '#FF852F';
    var BACK = '.btn-back-header,.ssb-back-btn,.jouya-pp-back,.apex-ovl-back';
    function hov(sel) { return sel.split(',').map(function (s) { return 'body ' + s + ':hover:not(#_b):not(#_c),body ' + s + ':focus-visible:not(#_b):not(#_c)'; }).join(','); }
    var BILLT = '.ps-items-table,#sales-items-table,#purchase-items-table,#sr-items-table,#pr-items-table,.bill-flex-table,.bill-items-box table';
    function rowHov(sel) { return sel.split(',').map(function (s) { return 'body ' + s + ' tbody tr:hover:not(#_r)'; }).join(','); }

    var css = [
        hov(BACK) + '{background:' + OR + ' !important;background-image:none !important;color:#fff !important;border-color:' + OR + ' !important;}',
        hov(BACK).replace(/:hover:not\(#_b\):not\(#_c\)/g, ':hover:not(#_b):not(#_c) i').replace(/:focus-visible:not\(#_b\):not\(#_c\)/g, ':focus-visible:not(#_b):not(#_c) i') + '{color:#fff !important;}',
        // جدولِ اقلامِ بل: بدونِ بلندشدن/سایه
        rowHov(BILLT) + '{transform:none !important;box-shadow:none !important;z-index:auto !important;border-radius:0 !important;background-color:rgba(100,116,139,.05) !important;}',
        rowHov(BILLT).replace(/body /g, 'body.dark-mode ') + '{background-color:rgba(242,241,236,.03) !important;}',
        // پمپ: دکمه‌های «+» و «حذف» آخرِ ردیف — فقط آیکن (بدونِ پس‌زمینه)، رنگ با رفتنِ موس
        'body .ps-row-add:not(#_a),body .ps-row-del:not(#_a){background:transparent !important;box-shadow:none !important;border:0 !important;color:#64748b !important;}',
        'body.dark-mode .ps-row-add:not(#_a),body.dark-mode .ps-row-del:not(#_a){color:#A3A29A !important;}',
        'body .ps-row-add:hover:not(#_a){color:#16a34a !important;}body .ps-row-del:hover:not(#_a){color:#dc2626 !important;}',
        'body.dark-mode .ps-row-add:hover:not(#_a){color:#4CC38A !important;}body.dark-mode .ps-row-del:hover:not(#_a){color:#F26B6B !important;}',
        // آیکن‌های عملیات: فقط رنگِ آیکن
        'body .bill-act-btn:hover:not(#_a),body .bill-act-btn:focus-visible:not(#_a),body .bill-act-btn:active:not(#_a){background:transparent !important;box-shadow:none !important;}',
        'body .bill-act-btn.bill-act-del:hover:not(#_a){color:#dc2626 !important;}',
        'body .bill-act-btn.bill-act-plus:hover:not(#_a){color:#16a34a !important;}',
        'body .bill-act-btn.bill-act-minus:hover:not(#_a){color:#0f172a !important;}',
        'body .bill-act-btn.bill-act-more:hover:not(#_a){color:' + OR + ' !important;}',
        'body.dark-mode .bill-act-btn.bill-act-del:hover:not(#_a){color:#F26B6B !important;}',
        'body.dark-mode .bill-act-btn.bill-act-plus:hover:not(#_a){color:#4CC38A !important;}',
        'body.dark-mode .bill-act-btn.bill-act-minus:hover:not(#_a){color:#ffffff !important;}',
        // پمپ: دکمهٔ حذفِ ردیفِ بل (btn-icon btn-danger) — فقط رنگِ آیکن
        'body #sales-items-body .btn-icon.btn-danger:hover:not(#_a),body #purchase-items-body .btn-icon.btn-danger:hover:not(#_a){box-shadow:none !important;transform:none !important;}',
        // FABِ «ثبت شریک جدید»/«ثبت جدید» از همان ابتدا سرِ جایش بماند (انیمیشنِ ورود فقط شفافیت، بدونِ جابه‌جایی)
        '@keyframes apxFadeOnly{from{opacity:0}to{opacity:1}}',
        '#apx-partners.section.active,#employee-management.section.active,#expenses.section.active,#financial.section.active,#cash-boxes.section.active{animation:apxFadeOnly .25s ease !important;transform:none !important;}',
        // انتخابگرها: نشانگرِ تیک و نوارِ پایین دیگر لازم نیست
        '#products-list .rp-pick-check,#persons-list .rp-pick-check{display:none !important;}',
        '#rp-productpick-bar,#rp-personpick-bar{display:none !important;}'
    ].join('\n');
    try { var st = document.createElement('style'); st.id = 'apx-2120-ui'; st.textContent = css; (document.head || document.documentElement).appendChild(st); } catch (e) {}

    // ── انتخابِ تکی و برگشتِ فوری (مثلِ بلِ فروش) ──
    function wrapPick(toggleName, confirmName, stateGetter) {
        var orig = window[toggleName];
        if (typeof orig !== 'function' || orig.__apx2120) return false;
        var w = function (item) {
            var S = stateGetter();
            if (!S || !item) return orig.apply(this, arguments);
            var id = String(item.id);
            // انتخاب‌های قبلی حفظ می‌شوند؛ تکرار اضافه نمی‌شود
            if (!S.selected[id]) S.selected[id] = { id: id, name: item.name || id };
            var c = window[confirmName];
            if (typeof c === 'function') return c();
            return orig.apply(this, arguments);
        };
        w.__apx2120 = true;
        window[toggleName] = w;
        return true;
    }
    function hook() {
        var a = wrapPick('_rpToggleProductPick', '_rpConfirmProductPick', function () { return (typeof _rpProductPick !== 'undefined') ? _rpProductPick : null; });
        var b = wrapPick('_rpTogglePersonPick', '_rpConfirmPersonPick', function () { return (typeof _rpPersonPick !== 'undefined') ? _rpPersonPick : null; });
        // نوارِ «افزودن به …» ساخته نمی‌شود (دکمهٔ برگشت همان «لغو» است)
        ['_rpRenderProductPickBar', '_rpRenderPersonPickBar'].forEach(function (n) {
            var o = window[n];
            if (typeof o === 'function' && !o.__apx2120) {
                var f = function () { var id = n === '_rpRenderProductPickBar' ? 'rp-productpick-bar' : 'rp-personpick-bar'; var el = document.getElementById(id); if (el) el.remove(); };
                f.__apx2120 = true; window[n] = f;
            }
        });
        return (window._rpToggleProductPick && window._rpToggleProductPick.__apx2120) && (window._rpTogglePersonPick && window._rpTogglePersonPick.__apx2120);
    }
    // انتخابِ اجناس برای «گزارشِ اجناس»: ریستِ async بخشِ گزارش (onReportSectionChange → «همه اجناس»)
    // انتخابِ تازه را پاک می‌کرد؛ یک‌بار پس از برگشت از انتخابگر همان انتخاب دوباره گذاشته می‌شود.
    var keepP = null;
    function hookRp() {
        var c = window._rpConfirmProductPick, o = window.onReportSectionChange;
        if (typeof c !== 'function' || typeof o !== 'function') return false;
        if (!c.__apx2120) {
            var wc = function () {
                var tg = (typeof _rpProductPick !== 'undefined' && _rpProductPick) ? _rpProductPick.target : null;
                var r = c.apply(this, arguments);
                try { if (tg === 'products' && typeof _rpSelectedProducts !== 'undefined' && _rpSelectedProducts && _rpSelectedProducts.length) keepP = { list: _rpSelectedProducts.slice(), t: Date.now() }; } catch (e) {}
                return r;
            };
            wc.__apx2120 = true; window._rpConfirmProductPick = wc;
        }
        if (!o.__apx2120) {
            var wo = function (v) {
                var r = o.apply(this, arguments);
                if (v === 'products' && keepP && Date.now() - keepP.t < 4000) {
                    var k = keepP; keepP = null;
                    try {
                        _rpSelectedProducts = k.list.slice();
                        document.querySelectorAll('input[name="rp-product-scope"]').forEach(function (x) { x.checked = (x.value === 'single'); });
                        var sw = document.getElementById('rp-product-single-wrap'); if (sw) sw.style.display = 'block';
                        var cw = document.getElementById('rp-product-category-wrap'); if (cw) cw.style.display = 'none';
                        if (typeof _rpRenderProductChips === 'function') _rpRenderProductChips();
                        if (typeof _rpLive === 'function') _rpLive();
                    } catch (e) {}
                }
                return r;
            };
            wo.__apx2120 = true; window.onReportSectionChange = wo;
        }
        return true;
    }
    if (!hookRp()) { var n2 = 0, t2 = setInterval(function () { if (hookRp() || ++n2 > 60) clearInterval(t2); }, 300); }
    if (!hook()) { var n = 0, t = setInterval(function () { if (hook() || ++n > 60) clearInterval(t); }, 300); }
})();
// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.20) کارمندان، مصارفات و شرکا — همان فهرستِ یکپارچه و فیلترهای فشردهٔ اشخاص/اجناس
//  فقط ظاهر: ردیف‌ها همان کارت‌های خودِ برنامه‌اند (کلیک، منوی ⋮ و همهٔ عملیات همان است)؛
//  مقدارها از همان متنِ کارت خوانده و در ستون‌ها نشان داده می‌شوند. هیچ داده‌ای نوشته نمی‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apex2120fin) return;
    window.__apex2120fin = true;
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function txt(el) { return el ? String(el.textContent || '').trim() : ''; }

    var L = {
        emp: { table: 'employees-table', labels: ['نام کارمند', 'معاش', 'وضعیت'] },
        exp: { table: 'expenses-table', labels: ['مصرف', 'مبلغ', 'تاریخ'] }
    };
    // «کلید: مقدار» های کارت
    function cells(card) {
        var m = {};
        card.querySelectorAll(':scope > .product-card-cell-data').forEach(function (c) {
            var s = c.querySelector('span'), t = txt(c), k = t.split(':')[0].trim();
            m[k] = s ? txt(s) : t.substr(t.indexOf(':') + 1).trim();
        });
        return m;
    }
    function splitAmt(v) { var m = String(v || '').match(/^([\d.,٬\-−]+)\s*(.*)$/); return m ? [m[1], m[2]] : [v, '']; }

    function decorate(k) {
        var C = L[k], table = $(C.table); if (!table) return;
        var tc = table.closest('.table-container'); if (!tc) return;
        tc.classList.add('apx-fl', 'apx-fl-' + k);
        if (!tc.querySelector(':scope > .apx-flab')) {
            var lab = document.createElement('div'); lab.className = 'apx-flab';
            lab.innerHTML = C.labels.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '<span></span>';
            tc.insertBefore(lab, tc.firstChild);
        }
        var any = false;
        table.querySelectorAll('tbody > tr.product-card-row > td > .product-card').forEach(function (card) {
            var m = cells(card); if (!Object.keys(m).length) return;
            any = true;
            var sig = JSON.stringify(m) + txt(card.querySelector('.product-card-name'));
            if (card.getAttribute('data-apx-fsig') === sig) return;
            card.setAttribute('data-apx-fsig', sig);
            card.classList.add('apx-fr');
            card.querySelectorAll(':scope > .apx-fv').forEach(function (x) { x.remove(); });
            var main = card.querySelector('.product-card-main'), name = card.querySelector('.product-card-name');
            var sub = '', v1 = '', v2 = '', mark = '#A3A29A';
            if (k === 'emp') {
                sub = m['سمت'] || '';
                var a = splitAmt(m['معاش']); v1 = '<bdi dir="ltr">' + esc(a[0]) + '</bdi><small>' + esc(a[1]) + '</small>';
                var on = !/غیر/.test(m['کارمند'] || '');
                v2 = '<span class="' + (on ? 'apx-fg' : 'apx-fx') + '">' + esc(m['کارمند'] || '') + '</span>';
                mark = on ? '#2F9E6B' : '#A3A29A';
            } else {
                sub = [m['کتگوری'], m['خزانه']].filter(function (x) { return x && x !== '-'; }).join(' · ');
                var note = m['اطلاعات']; if (note && note !== '-' && note !== '—') sub += (sub ? ' · ' : '') + note;
                var b = splitAmt(m['مبلغ']); v1 = '<bdi dir="ltr" class="apx-fx2">' + esc(b[0]) + '</bdi><small>' + esc(b[1]) + '</small>';
                var d = String(m['زمان'] || '').split(/\s+/); v2 = '<bdi>' + esc(d[0] || '') + '</bdi>' + (d[1] ? '<small>' + esc(d.slice(1).join(' ')) + '</small>' : '');
                mark = '#D63139';
            }
            card.style.setProperty('--apx-mark', mark);
            if (main && name) {
                var id = main.querySelector('.apx-fid');
                if (!id) { id = document.createElement('div'); id.className = 'apx-fid'; name.parentNode.insertBefore(id, name); id.appendChild(name); }
                var sb = id.querySelector('.apx-fsub'); if (!sb) { sb = document.createElement('span'); sb.className = 'apx-fsub'; id.appendChild(sb); }
                sb.textContent = sub;
            }
            var e1 = document.createElement('div'); e1.className = 'apx-fv apx-fv1'; e1.innerHTML = v1;
            var e2 = document.createElement('div'); e2.className = 'apx-fv apx-fv2'; e2.innerHTML = v2;
            var act = card.querySelector(':scope > .product-card-actions');
            card.insertBefore(e1, act || null); card.insertBefore(e2, act || null);
        });
        tc.classList.toggle('apx-fl-empty', !any);
    }
    function decoratePart() {
        var list = $('apb-plist'); if (!list) return;
        list.classList.add('apx-fl', 'apx-fl-part');
        var cards = list.querySelectorAll(':scope > .apb-card');
        list.classList.toggle('apx-fl-empty', !cards.length);
        if (cards.length && !(list.firstElementChild && list.firstElementChild.classList.contains('apx-flab'))) {
            var lab = document.createElement('div'); lab.className = 'apx-flab';
            lab.innerHTML = '<span>شریک</span><span>سرمایهٔ فعلی</span><span>سهم سرمایه / مفاد</span><span>مفادِ قابلِ پرداخت</span><span>ارزشِ خالصِ سهم</span><span></span>';
            list.insertBefore(lab, list.firstChild);
        }
        cards.forEach(function (c) {
            var on = !!c.querySelector('.apb-pill.on');
            c.style.setProperty('--apx-mark', on ? '#2F9E6B' : '#A3A29A');
        });
    }
    var _t = {};
    function later(k) { clearTimeout(_t[k]); _t[k] = setTimeout(function () { try { if (k === 'part') decoratePart(); else decorate(k); } catch (e) { try { console.warn('apx fin2120', e); } catch (_) {} } }, 30); }
    var hooked = {};
    function hook() {
        ['emp', 'exp'].forEach(function (k) {
            if (hooked[k]) return;
            var t = $(L[k].table), tb = t && t.querySelector('tbody'); if (!tb) return;
            hooked[k] = true;
            if (typeof MutationObserver !== 'undefined') { var mo = new MutationObserver(function () { clearTimeout(_t[k]); try { decorate(k); } catch (e) { later(k); } try { mo.takeRecords(); } catch (e) {} }); mo.observe(tb, { childList: true }); }
            later(k);
        });
        if (!hooked.part) {
            var pl = $('apb-plist');
            if (pl) { hooked.part = true; if (typeof MutationObserver !== 'undefined') { var mp = new MutationObserver(function () { clearTimeout(_t.part); try { decoratePart(); } catch (e) { later('part'); } try { mp.takeRecords(); } catch (e) {} }); mp.observe(pl, { childList: true }); } later('part'); }
        }
        return hooked.emp && hooked.exp && hooked.part;
    }
    var n = 0, t = setInterval(function () { if (hook() || ++n > 150) clearInterval(t); }, 400);
    window.addEventListener('jouya-data-change', function () { later('emp'); later('exp'); later('part'); });

    // ── سبک ──
    var G = 'minmax(0,1.7fr) minmax(0,1fr) minmax(0,1fr) 40px', GP = 'minmax(0,1.5fr) repeat(4,minmax(0,1fr)) 40px';
    var FL = '.apx-fl:not(#_f):not(#_h):not(#_i)', T = FL + ' :is(#employees-table,#expenses-table)', R = T + ' .apx-fr:not(#_g)';
    var FB = ':is(#apx-fbar-exp,#apx-fbar-part,#apx-fbar-emp)';
    var css = [
        // فیلترهای فشرده (یک ردیفِ وسط‌چین)
        FB + '{display:flex !important;flex-direction:row !important;flex-wrap:wrap !important;justify-content:center !important;align-items:center !important;gap:6px !important;max-width:none !important;margin:10px auto 8px !important;}',
        FB + ' .apx-lrow,' + FB + ' .apx-lnav,' + FB + ' .apx-lflow,' + FB + ' .apx-lsel{display:contents !important;}',
        FB + ' .apx-ldate{flex-basis:100%;}',
        FB + ' .apx-lnav button,' + FB + ' select{font:inherit !important;font-size:13px !important;height:34px !important;min-height:34px !important;padding:0 12px !important;border-radius:10px !important;min-width:0 !important;width:auto !important;max-width:200px !important;line-height:normal !important;flex:0 0 auto !important;}',
        FB + ' .apx-lcount{font-size:11.5px;margin-inline-start:4px;}',
        // فهرستِ یکپارچه
        FL + '{border:1px solid #E8E7E3 !important;border-radius:18px !important;background:#fff !important;padding:0 !important;margin:0 auto 90px !important;width:calc(100% - 24px) !important;max-width:none !important;box-shadow:none !important;overflow:visible !important;display:block !important;min-height:0 !important;height:auto !important;max-height:none !important;}',
        T + '{min-height:0 !important;height:auto !important;}',
        '.apx-fl.apx-fl-empty .apx-flab{display:none;}',
        '.apx-fl .apx-flab{display:grid;grid-template-columns:' + G + ';gap:8px;padding:10px 16px;background:#F1F1EE;color:#646460;font-size:12px;font-weight:600;border-bottom:1px solid #E8E7E3;border-radius:18px 18px 0 0;}',
        '.apx-fl-part .apx-flab{grid-template-columns:' + GP + ';}',
        '.apx-fl .apx-flab span:nth-child(n+2){text-align:center;}',
        T + ',' + T + ' tbody,' + T + ' tr,' + T + ' td{display:block !important;width:100% !important;border:0 !important;padding:0 !important;margin:0 !important;background:transparent !important;box-shadow:none !important;}',
        T + ' thead{display:none !important;}',
        T + ' tbody > tr + tr,.apx-fl-part > .apb-card + .apb-card{border-top:1px solid #E8E7E3 !important;}',
        R + ',.apx-fl-part > .apb-card:not(#_f){display:grid !important;grid-template-columns:' + G + ' !important;gap:8px !important;align-items:center !important;padding:12px 16px !important;margin:0 !important;border:0 !important;border-radius:0 !important;box-shadow:none !important;background:transparent !important;position:relative !important;min-height:0 !important;transform:none !important;}',
        '.apx-fl-part > .apb-card:not(#_f){grid-template-columns:' + GP + ' !important;}',
        R + '::after,.apx-fl-part > .apb-card:not(#_f)::after{content:"";position:absolute;right:0;top:12px;bottom:12px;width:4px;border-radius:4px 0 0 4px;background:var(--apx-mark,#A3A29A);}',
        R + ':hover,.apx-fl-part > .apb-card:hover{background:rgba(136,136,136,.06) !important;}',
        R + ' > .product-card-cell-data{display:none !important;}',
        R + ' > .product-card-main{grid-column:1 !important;grid-row:1 !important;display:flex !important;align-items:center !important;gap:10px !important;min-width:0 !important;margin:0 !important;}',
        '.apx-fl .apx-fid{display:flex;flex-direction:column;min-width:0;gap:2px;}',
        R + ' .apx-fid .product-card-name{font-size:14px !important;font-weight:800 !important;white-space:normal !important;overflow-wrap:anywhere;}',
        '.apx-fl .apx-fsub{font-size:11.5px;color:#646460;overflow-wrap:anywhere;}.apx-fl .apx-fsub:empty{display:none;}',
        R + ' .product-card-img{width:40px !important;height:40px !important;min-width:40px !important;border-radius:12px !important;background:#F1F1EE !important;color:var(--apx-mark,#646460) !important;display:flex !important;align-items:center !important;justify-content:center !important;}',
        '.apx-fl .apx-fv{text-align:center;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;line-height:1.25;}',
        '.apx-fl .apx-fv bdi{font-size:15px;font-weight:800;}.apx-fl .apx-fv small{font-size:11px;color:#646460;font-weight:600;}',
        R + ' > .apx-fv1{grid-column:2 !important;grid-row:1 !important;display:flex !important;}' + R + ' > .apx-fv2{grid-column:3 !important;grid-row:1 !important;display:flex !important;}',
        '.apx-fl .apx-fv span{font-size:12.5px;font-weight:800;}.apx-fl .apx-fg{color:#2F9E6B;}.apx-fl .apx-fx{color:#646460;}.apx-fl .apx-fx2{color:#D63139;}',
        R + ' > .product-card-actions{grid-column:4 !important;grid-row:1 !important;justify-self:end !important;position:relative !important;margin:0 !important;left:auto !important;right:auto !important;top:auto !important;transform:none !important;}',
        // شرکا
        '.apx-fl-part{gap:0 !important;}',
        '.apx-fl-part > .apb-card > .apb-head{grid-column:1;min-width:0;margin:0 !important;}',
        '.apx-fl-part > .apb-card > .apb-head h4{margin:0 !important;font-size:14px;font-weight:800;display:flex;align-items:center;gap:6px;flex-wrap:wrap;}',
        '.apx-fl-part > .apb-card > .apb-head p{margin:2px 0 0 !important;font-size:11.5px;color:#646460;}',
        '.apx-fl-part > .apb-card > .apb-kv{font-size:0 !important;text-align:center;margin:0 !important;padding:0 !important;border:0 !important;background:transparent !important;min-width:0;}',
        '.apx-fl-part > .apb-card > .apb-kv b{font-size:14.5px !important;font-weight:800;display:block;}',
        '.apx-fl-part > .apb-card > .product-card-actions{grid-column:6;justify-self:end;position:relative;}',
        '@media (max-width:600px){' +
            '.apx-fl .apx-flab,' + R + '{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) minmax(0,.9fr) 30px !important;padding-left:8px !important;padding-right:12px !important;gap:6px !important;}' +
            FL + '{width:calc(100% - 12px) !important;}' +
            R + ' .product-card-img{width:34px !important;height:34px !important;min-width:34px !important;}' +
            '.apx-fl .apx-fv bdi{font-size:13.5px;}' +
            '.apx-fl-part .apx-flab{display:none;}' +
            '.apx-fl-part > .apb-card:not(#_f){grid-template-columns:minmax(0,1fr) minmax(0,1fr) 30px !important;padding-left:8px !important;padding-right:12px !important;row-gap:8px !important;}' +
            '.apx-fl-part > .apb-card > .apb-head{grid-column:1 / 3 !important;grid-row:1 !important;}' +
            '.apx-fl-part > .apb-card > .product-card-actions{grid-column:3 !important;grid-row:1 !important;}' +
            '.apx-fl-part > .apb-card > :nth-child(2){grid-column:1 !important;grid-row:2 !important;}.apx-fl-part > .apb-card > :nth-child(3){grid-column:2 / 4 !important;grid-row:2 !important;}' +
            '.apx-fl-part > .apb-card > :nth-child(4){grid-column:1 !important;grid-row:3 !important;}.apx-fl-part > .apb-card > :nth-child(5){grid-column:2 / 4 !important;grid-row:3 !important;}' +
            '.apx-fl-part > .apb-card > .apb-kv{font-size:11px !important;color:#646460;text-align:right;}' +
            FB + ' .apx-lnav button,' + FB + ' select{font-size:12px !important;height:32px !important;min-height:32px !important;padding:0 9px !important;}' +
        '}',
        // تاریک
        'body.dark-mode ' + FL + '{background:#1F201D !important;border-color:#34352F !important;}',
        'body.dark-mode .apx-fl .apx-flab{background:#292927;color:#A3A29A;border-color:#34352F;}',
        'body.dark-mode ' + T + ' tbody > tr + tr,body.dark-mode .apx-fl-part > .apb-card + .apb-card{border-top-color:#34352F !important;}',
        'body.dark-mode .apx-fl .apx-fsub,body.dark-mode .apx-fl .apx-fv small,body.dark-mode .apx-fl-part > .apb-card > .apb-head p{color:#A3A29A;}',
        'body.dark-mode ' + R + ' .product-card-img{background:#292927 !important;}',
        'body.dark-mode .apx-fl .apx-fid .product-card-name,body.dark-mode .apx-fl .apx-fv bdi:not(.apx-fx2),body.dark-mode .apx-fl-part > .apb-card > .apb-head h4{color:#F2F1EC !important;}',
        'body.dark-mode .apx-fl .apx-fg{color:#4CC38A;}body.dark-mode .apx-fl .apx-fx{color:#A3A29A;}body.dark-mode .apx-fl .apx-fx2{color:#F26B6B;}',
        '@media (max-width:600px){body.dark-mode .apx-fl-part > .apb-card > .apb-kv{color:#A3A29A;}}'
    ].join('\n');
    try { var st = document.createElement('style'); st.id = 'apx-2120-fin'; st.textContent = css; (document.head || document.documentElement).appendChild(st); } catch (e) {}
})();
// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.20) APEX AI — دستیارِ مالک
//  آیکن کنارِ پشتیبان‌گیری در هدرِ داشبورد → پنلِ جداگانه (مثلِ مرکزِ اعلانات): گفتگو، بارگذاریِ
//  فایل برای تحلیل، ورودیِ صوتی (در صورتِ پشتیبانیِ دستگاه)، و ۱۰ پرسشِ پرکاربردِ مالک با جوابِ زنده.
//  فقط برای مالک. همهٔ پاسخ‌ها از همان موتورهای خودِ برنامه (ماندهٔ اشخاص، مفادِ FIFO، خزانه‌ها، موجودی)
//  خوانده می‌شوند؛ هیچ داده‌ای نوشته یا تغییر داده نمی‌شود. گفتگو فقط در حافظهٔ همین صفحه است.
//  عملیات: بازکردنِ حسابِ شخص و ارسالِ خلاصهٔ حساب به واتساپِ همان شماره‌ای که در مشخصاتِ او ثبت است.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apex2120ai) return;
    window.__apex2120ai = true;

    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function nd(s) { return String(s == null ? '' : s).replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }); }
    function norm(s) { return nd(s).toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[ۀة]/g, 'ه').replace(/[أإآ]/g, 'ا').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[\s\u200c\-_.،,؟?!:؛]/g, ''); }
    function num(v) { var n = parseFloat(nd(v)); return isNaN(n) ? 0 : n; }
    function fmt(n) { n = Math.round((+n || 0) * 100) / 100; try { if (typeof formatNumber === 'function') return formatNumber(n); } catch (e) {} return String(n); }
    function cur(c) { try { if (typeof getCurrencyLabel === 'function') return getCurrencyLabel(c) || c; } catch (e) {} return c || ''; }
    function base() { try { if (typeof CurrencySystem !== 'undefined' && CurrencySystem.getBaseCode) return CurrencySystem.getBaseCode(); } catch (e) {} return 'AFN'; }
    function D() { return (typeof db !== 'undefined' && db) ? db : window.db; }
    function safe(f, d) { try { var r = f(); return r == null ? d : r; } catch (e) { return d; } }
    function txs() { return safe(function () { return D().getTransactions() || []; }, []); }
    function persons() { return safe(function () { return D().getPersons() || []; }, []); }
    function products() { return safe(function () { var d = D(); return (d.getAllProducts && d.getAllProducts()) || d.getProducts() || []; }, []); }
    function expenses() { return safe(function () { return D().getExpenses() || []; }, []); }
    function cashboxes() { return safe(function () { return D().getCashboxes() || []; }, []); }
    function currencies() { var c = safe(function () { return (CurrencySystem.getCurrencies() || []).map(function (x) { return x.code || x; }); }, []); if (c.indexOf(base()) < 0) c.unshift(base()); return c; }
    function fmtMap(m) { var k = Object.keys(m || {}).filter(function (c) { return Math.abs(m[c]) > 0.004; }).sort(function (a, b) { return a === base() ? -1 : b === base() ? 1 : a.localeCompare(b); }); return k.length ? k.map(function (c) { return '<b dir="ltr">' + fmt(m[c]) + '</b> ' + esc(cur(c)); }).join(' · ') : '<b>0</b>'; }
    function add(m, c, v) { m[c] = (m[c] || 0) + v; }

    // ── نقش: فقط مالک ──
    function isOwner() {
        try { var b = window.APEX_BRIDGE, u = b && b.user ? b.user() : null; return !u || !u.role || u.role === 'owner'; } catch (e) { return true; }
    }

    // ── تاریخِ شمسی (ساعتِ کابل) ──
    var FMT = null;
    try { FMT = new Intl.DateTimeFormat('en-US-u-ca-persian', { timeZone: 'Asia/Kabul', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) {}
    function dayOf(d) { if (!FMT) return 0; var v = {}; FMT.formatToParts(d).forEach(function (p) { v[p.type] = nd(p.value); }); return (+v.year) * 10000 + (+v.month) * 100 + (+v.day); }
    function today(off) { return dayOf(new Date(Date.now() + (off || 0) * 86400000)); }
    function keyOf(s) { var m = nd(s).match(/(1[2-5]\d\d)[\/\-](\d{1,2})[\/\-](\d{1,2})/); return m ? (+m[1]) * 10000 + (+m[2]) * 100 + (+m[3]) : 0; }
    function txKey(t) { return keyOf(t && (t.date || t.dateTime || t.createdAt)); }
    function period(q) {
        var t = today();
        if (/دیروز/.test(q)) { var y = today(-1); return { name: 'دیروز', ok: function (k) { return k === y; } }; }
        if (/امروز/.test(q)) return { name: 'امروز', ok: function (k) { return k === t; } };
        if (/هفته/.test(q)) { var s = {}; for (var i = 0; i < 7; i++) s[today(-i)] = 1; return { name: 'هفت روزِ اخیر', ok: function (k) { return !!s[k]; } }; }
        if (/امسال|سال/.test(q)) return { name: 'امسال', ok: function (k) { return Math.floor(k / 10000) === Math.floor(t / 10000); } };
        if (/ماه/.test(q)) return { name: 'این ماه', ok: function (k) { return Math.floor(k / 100) === Math.floor(t / 100); } };
        return null;
    }
    function P(name) { return period(name); }

    // ── موتورها (فقط خواندن) ──
    function balances(p) {
        var b = safe(function () { return (_computePersonBalance(p) || {}).balances; }, null) || {};
        var out = {}; Object.keys(b).forEach(function (c) { var v = Math.round((parseFloat(b[c]) || 0) * 100) / 100; if (Math.abs(v) >= 0.005) out[c] = v; });
        return out;
    }
    function sumTx(type, per) {
        var m = {}, n = 0;
        txs().forEach(function (t) { if (t.type !== type || !per.ok(txKey(t))) return; n++; add(m, t.currency || base(), num(t.totalAmount || t.amount)); });
        return { m: m, n: n };
    }
    function salesOf(per) { return txs().filter(function (t) { return t.type === 'فروش' && per.ok(txKey(t)); }); }
    function expOf(per) { return expenses().filter(function (e) { return per.ok(keyOf(e.date || e.dateTime || e.createdAt)); }); }
    function profitOf(per) { return safe(function () { return _computeProfitSummary(salesOf(per), expOf(per), products()); }, null); }
    function cbBal(b) { var m = {}; currencies().forEach(function (c) { var v = safe(function () { return parseFloat(D().getCashboxBalance(b, c)) || 0; }, 0); if (Math.abs(v) > 0.004) m[c] = v; }); return m; }
    function debtTable(sign) {
        var rows = [];
        persons().forEach(function (p) {
            var b = balances(p), m = {}, tot = 0;
            Object.keys(b).forEach(function (c) { if (sign > 0 ? b[c] > 0 : b[c] < 0) { m[c] = Math.abs(b[c]); tot += Math.abs(b[c]) * rate(c); } });
            if (Object.keys(m).length) rows.push({ p: p, m: m, tot: tot });
        });
        rows.sort(function (a, b) { return b.tot - a.tot; });
        return rows;
    }
    function rate(c) { if (c === base()) return 1; var r = safe(function () { return (typeof _dayRateFor === 'function') ? _dayRateFor(c) : 0; }, 0); return r > 0 ? r : 1; }

    // ── پاسخ‌ها ──
    function card(title, rows, tips, actions) {
        var h = '<div class="apx-ai-card"><div class="apx-ai-ct">' + title + '</div>';
        if (rows && rows.length) h += '<div class="apx-ai-rows">' + rows.map(function (r) { return '<div class="apx-ai-r"><span>' + r[0] + '</span><span>' + r[1] + '</span></div>'; }).join('') + '</div>';
        if (tips && tips.length) h += '<div class="apx-ai-tips">' + tips.map(function (t) { return '<div><i class="fas fa-lightbulb"></i> ' + t + '</div>'; }).join('') + '</div>';
        h += '</div>';
        return { html: h, actions: actions || [] };
    }
    var A = {
        today: function () {
            var per = P('امروز'), r = [];
            [['فروش', 'فروش'], ['خرید', 'خرید'], ['دریافت', 'دریافت'], ['پرداخت', 'پرداخت']].forEach(function (x) { var s = sumTx(x[0], per); r.push([x[1] + ' (' + fmt(s.n) + ')', fmtMap(s.m)]); });
            var em = {}; expOf(per).forEach(function (e) { add(em, e.currency || base(), num(e.amount)); }); r.push(['مصارف', fmtMap(em)]);
            var pf = profitOf(per); if (pf) r.push(['مفادِ خالص', fmtMap(pf.netByCur)]);
            var tips = []; if (!sumTx('فروش', per).n) tips.push('امروز هنوز فروشی ثبت نشده است.');
            return card('خلاصهٔ امروز', r, tips);
        },
        sales: function (q) {
            var per = period(q) || P('امروز'), s = sumTx('فروش', per), pf = profitOf(per);
            var r = [['تعدادِ بل‌ها', '<b>' + fmt(s.n) + '</b>'], ['مجموعِ فروش', fmtMap(s.m)]];
            if (pf) r.push(['مفادِ ناخالص', fmtMap(pf.grossByCur)]);
            var rem = {}; salesOf(per).forEach(function (t) { var v = safe(function () { return calculateTxRemaining(t); }, num(t.remaining)); if (v > 0) add(rem, t.currency || base(), v); });
            r.push(['باقی‌ماندهٔ دریافت‌نشده', fmtMap(rem)]);
            var tips = []; if (Object.keys(rem).length) tips.push('بخشی از فروشِ ' + per.name + ' هنوز دریافت نشده؛ فهرستِ باقیداران را پیگیری کنید.');
            return card('فروشِ ' + per.name, r, tips);
        },
        profit: function (q) {
            var per = period(q) || P('ماه'), pf = profitOf(per);
            if (!pf) return card('مفادِ ' + per.name, [['', 'محاسبهٔ مفاد در دسترس نیست']]);
            var r = [['مفادِ ناخالصِ فروش', fmtMap(pf.grossByCur)], ['تخفیف‌ها', fmtMap(pf.discByCur)], ['مصارف', fmtMap(pf.expByCur)], ['مفادِ خالص', fmtMap(pf.netByCur)]];
            if (pf.base) r.push(['مفادِ خالص به ' + esc(cur(pf.base)), '<b dir="ltr">' + fmt(pf.netBase) + '</b>']);
            var tips = [];
            if (pf.grossBase > 0 && pf.expBase / pf.grossBase > 0.5) tips.push('مصارف بیش از نیمِ مفادِ ناخالص است؛ بزرگ‌ترین کتگوری‌های مصرف را بررسی کنید.');
            if (pf.netBase < 0) tips.push('مفادِ خالص منفی است؛ قیمت‌های فروش و مصارف را بازبینی کنید.');
            if (pf.estimated) tips.push('برخی قیمت‌های خرید تخمینی است (قیمتِ خرید برای بعضی اجناس ثبت نشده).');
            return card('مفاد و زیانِ ' + per.name, r, tips);
        },
        cash: function () {
            var r = [], tot = {};
            cashboxes().forEach(function (b) { var m = cbBal(b); Object.keys(m).forEach(function (c) { add(tot, c, m[c]); }); r.push([esc(b.name || 'خزانه'), fmtMap(m)]); });
            r.push(['<b>مجموع</b>', fmtMap(tot)]);
            var tips = []; Object.keys(tot).forEach(function (c) { if (tot[c] < 0) tips.push('موجودیِ ' + esc(cur(c)) + ' منفی است؛ ثبت‌های خزانه را بررسی کنید.'); });
            return card('موجودیِ خزانه‌ها', r, tips);
        },
        debtors: function () {
            var rows = debtTable(1), tot = {}; rows.forEach(function (x) { Object.keys(x.m).forEach(function (c) { add(tot, c, x.m[c]); }); });
            var r = rows.slice(0, 10).map(function (x) { return ['<a href="#" data-ai-person="' + esc(x.p.id) + '">' + esc(x.p.name) + '</a>', fmtMap(x.m)]; });
            r.push(['<b>مجموعِ باقیداری (' + fmt(rows.length) + ' نفر)</b>', fmtMap(tot)]);
            var tips = rows.length ? ['برای یادآوری بنویسید: «حسابِ ' + esc(rows[0].p.name) + ' را به واتساپ بفرست».'] : ['هیچ کس از شما باقیداری ندارد.'];
            return card('بیشترین باقیداران (از شما باقی دارند)', r, tips);
        },
        creditors: function () {
            var rows = debtTable(-1), tot = {}; rows.forEach(function (x) { Object.keys(x.m).forEach(function (c) { add(tot, c, x.m[c]); }); });
            var r = rows.slice(0, 10).map(function (x) { return ['<a href="#" data-ai-person="' + esc(x.p.id) + '">' + esc(x.p.name) + '</a>', fmtMap(x.m)]; });
            r.push(['<b>مجموعِ طلبِ دیگران (' + fmt(rows.length) + ' نفر)</b>', fmtMap(tot)]);
            return card('به این اشخاص بدهکارید (طلب دارند)', r, rows.length ? ['پیش از پرداخت، موجودیِ خزانه‌ها را با «موجودیِ خزانه‌ها» مقایسه کنید.'] : ['به هیچ کس بدهکار نیستید.']);
        },
        stock: function () {
            var out = [], low = [];
            products().forEach(function (p) { var s = num(p.stock), mn = num(p.minStock) || 5; if (s <= 0) out.push(p); else if (s <= mn) low.push(p); });
            var r = out.slice(0, 15).map(function (p) { return ['<span class="apx-ai-out">' + esc(p.name) + '</span>', 'تمام‌شده (' + fmt(num(p.stock)) + ' ' + esc(p.unit || '') + ')']; })
                .concat(low.slice(0, 15).map(function (p) { return ['<span class="apx-ai-low">' + esc(p.name) + '</span>', 'کمبود: ' + fmt(num(p.stock)) + ' ' + esc(p.unit || '')]; }));
            r.push(['<b>جمع</b>', fmt(out.length) + ' تمام‌شده · ' + fmt(low.length) + ' کمبود']);
            return card('اجناسِ تمام‌شده و کمبود', r, (out.length || low.length) ? ['برای اجناسِ پرفروشِ تمام‌شده زودتر سفارشِ خرید بدهید.'] : ['موجودیِ همهٔ اجناس کافی است.']);
        },
        top: function (q) {
            var per = period(q) || P('ماه'), m = {};
            salesOf(per).forEach(function (t) { (t.items || []).forEach(function (it) { var id = String(it.productId || it.name || ''); if (!id || /^svc-/i.test(id)) return; var x = m[id] || (m[id] = { n: it.productName || it.name || id, q: 0, a: {} }); x.q += num(it.quantity); add(x.a, t.currency || base(), num(it.quantity) * num(it.price)); }); });
            var arr = Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.q - a.q; });
            var r = arr.slice(0, 10).map(function (x, i) { return [(i + 1) + '. ' + esc(x.n), fmt(x.q) + ' عدد · ' + fmtMap(x.a)]; });
            return card('پرفروش‌ترین اجناسِ ' + per.name, r.length ? r : [['', 'فروشی در این دوره ثبت نشده']], arr.length ? ['موجودیِ این اجناس را همیشه بالاتر از حدِ کمبود نگه دارید.'] : []);
        },
        expenses: function (q) {
            var per = period(q) || P('ماه'), byCat = {}, tot = {};
            expOf(per).forEach(function (e) { var c = e.category || 'سایر'; byCat[c] = byCat[c] || {}; add(byCat[c], e.currency || base(), num(e.amount)); add(tot, e.currency || base(), num(e.amount)); });
            var r = Object.keys(byCat).map(function (c) { return [esc(c), fmtMap(byCat[c])]; });
            if (!r.length) r.push(['', 'در این دوره مصرفی ثبت نشده است']);
            r.push(['<b>مجموع</b>', fmtMap(tot)]);
            var pf = profitOf(per), tips = [];
            if (pf && pf.grossBase > 0 && pf.expBase > 0) tips.push('مصارف ' + fmt(pf.expBase / pf.grossBase * 100) + '٪ مفادِ ناخالصِ همین دوره است.');
            return card('مصارفِ ' + per.name, r, tips);
        },
        stockValue: function () {
            var v = safe(function () { return _computeCapitalBase(products()); }, null);
            var r = [['تعدادِ اجناس', fmt(products().length)]];
            if (v) r.push(['ارزشِ موجودی به بهای خرید', '<b dir="ltr">' + fmt(v.buyBase) + '</b> ' + esc(cur(v.base || base()))]);
            return card('ارزشِ موجودیِ گدام', r, v && v.estimated ? ['بخشی از ارزش تخمینی است (قیمتِ خریدِ بعضی اجناس ثبت نشده).'] : []);
        },
        summary: function () {
            var d = debtTable(1), c = debtTable(-1), td = {}, tc = {}, cash = {};
            d.forEach(function (x) { Object.keys(x.m).forEach(function (k) { add(td, k, x.m[k]); }); });
            c.forEach(function (x) { Object.keys(x.m).forEach(function (k) { add(tc, k, x.m[k]); }); });
            cashboxes().forEach(function (b) { var m = cbBal(b); Object.keys(m).forEach(function (k) { add(cash, k, m[k]); }); });
            return card('وضعیتِ کلیِ تجارت', [['نقدِ خزانه‌ها', fmtMap(cash)], ['باقیداری (طلبِ شما از دیگران)', fmtMap(td)], ['طلبِ دیگران از شما', fmtMap(tc)]]);
        }
    };
    var QUICK = [
        ['today', 'خلاصهٔ امروز چیست؟', 'fa-calendar-day'], ['sales', 'فروشِ امروز چقدر است؟', 'fa-cart-shopping'], ['profit', 'مفادِ این ماه چقدر است؟', 'fa-chart-line'],
        ['cash', 'موجودیِ خزانه‌ها چقدر است؟', 'fa-vault'], ['debtors', 'چه کسانی از من باقیداری دارند؟', 'fa-user-clock'], ['creditors', 'من به چه کسانی بدهکارم؟', 'fa-hand-holding-dollar'],
        ['stock', 'کدام اجناس تمام شده یا کمبود دارند؟', 'fa-boxes-stacked'], ['top', 'پرفروش‌ترین اجناسِ این ماه کدام‌اند؟', 'fa-ranking-star'], ['expenses', 'مصارفِ این ماه چقدر است؟', 'fa-receipt'],
        ['stockValue', 'ارزشِ موجودیِ گدام چقدر است؟', 'fa-warehouse']
    ];

    // ── شخص / جنس در متنِ پرسش ──
    function findIn(list, q, key) {
        var nq = norm(q), best = null;
        list.forEach(function (x) { var n = norm(x[key] || ''); if (n.length >= 2 && nq.indexOf(n) !== -1 && (!best || n.length > norm(best[key]).length)) best = x; });
        return best;
    }
    function personAnswer(p, q) {
        var b = balances(p), r = [];
        Object.keys(b).forEach(function (c) { r.push([b[c] > 0 ? 'باقیداری (به شما بدهکار)' : 'طلب (شما به او بدهکارید)', '<b dir="ltr">' + fmt(Math.abs(b[c])) + '</b> ' + esc(cur(c))]); });
        if (!r.length) r.push(['وضعیتِ حساب', 'تصفیه است']);
        var mine = txs().filter(function (t) { return t.personId == p.id || t.customerId == p.id || t.supplierId == p.id; }).sort(function (a, z) { return txKey(z) - txKey(a); }).slice(0, 5);
        mine.forEach(function (t) { r.push([esc(t.type) + ' · ' + esc(String(t.date || '').split(' ')[0]), '<b dir="ltr">' + fmt(num(t.totalAmount || t.amount)) + '</b> ' + esc(cur(t.currency || base()))]); });
        var phone = String(p.phone || '').replace(/[^0-9+]/g, '');
        var acts = [{ label: 'نمایشِ حساب', icon: 'fa-file-invoice', run: function () { close(); safe(function () { showPersonTransactions(p.id); }); } }];
        if (phone) acts.push({ label: 'ارسالِ خلاصهٔ حساب در واتساپ', icon: 'fa-brands fa-whatsapp', wa: true, run: function () { safe(function () { _sendPersonBalanceMessage(p.id); }); } });
        var tips = []; if (!phone) tips.push('برای ارسال در واتساپ، شمارهٔ تماسِ این شخص را در مشخصاتش ثبت کنید.');
        if (Object.keys(b).some(function (c) { return b[c] > 0; })) tips.push('این شخص به شما باقی دارد؛ می‌توانید خلاصهٔ حساب را برایش بفرستید.');
        var res = card('حسابِ ' + esc(p.name) + (phone ? ' <small dir="ltr">' + esc(p.phone) + '</small>' : ''), r, tips, acts);
        // دستورِ صریح: «… حساب … به واتساپ بفرست» / «حساب … را باز کن/برو»
        var wantWa = /واتس|واتساپ|whatsapp|wa\b/.test(q) && /بفرست|ارسال|روان|send/.test(q);
        var wantGo = /برو|باز\s*کن|نشان\s*بده|نمایش/.test(q);
        res.auto = function () {
            if (wantWa && phone) { if (wantGo) { close(); safe(function () { showPersonTransactions(p.id); }); } safe(function () { _sendPersonBalanceMessage(p.id); }); return 'خلاصهٔ حسابِ ' + esc(p.name) + ' برای ارسال به شمارهٔ ' + esc(p.phone) + ' در واتساپ آماده شد.'; }
            if (wantWa && !phone) return 'برای ' + esc(p.name) + ' شمارهٔ تماس ثبت نشده است.';
            if (wantGo) { setTimeout(function () { close(); safe(function () { showPersonTransactions(p.id); }); }, 900); return 'حسابِ ' + esc(p.name) + ' باز می‌شود…'; }
            return '';
        };
        return res;
    }
    function productAnswer(p, q) {
        var r = [['موجودی', '<b dir="ltr">' + fmt(num(p.stock)) + '</b> ' + esc(p.unit || '')]];
        var sp = p.salePrices || {}, pp = p.purchasePrices || {};
        Object.keys(sp).forEach(function (c) { if (num(sp[c]) > 0) r.push(['قیمتِ فروش', '<b dir="ltr">' + fmt(sp[c]) + '</b> ' + esc(cur(c))]); });
        if (!Object.keys(sp).length && num(p.salePriceAFN) > 0) r.push(['قیمتِ فروش', '<b dir="ltr">' + fmt(p.salePriceAFN) + '</b> ' + esc(cur('AFN'))]);
        Object.keys(pp).forEach(function (c) { if (num(pp[c]) > 0) r.push(['قیمتِ خرید', '<b dir="ltr">' + fmt(pp[c]) + '</b> ' + esc(cur(c))]); });
        var per = P('ماه'), q2 = 0; salesOf(per).forEach(function (t) { (t.items || []).forEach(function (it) { if (String(it.productId) === String(p.id)) q2 += num(it.quantity); }); });
        r.push(['فروشِ این ماه', fmt(q2) + ' ' + esc(p.unit || '')]);
        var tips = []; if (num(p.stock) <= 0) tips.push('این جنس تمام شده است.'); else if (num(p.stock) <= (num(p.minStock) || 5)) tips.push('موجودیِ این جنس کم است.');
        return card('جنس: ' + esc(p.name), r, tips, [{ label: 'لیستِ ورودی و خروجی', icon: 'fa-right-left', run: function () { close(); safe(function () { showProductInOutList(p.id); }); } }]);
    }
    function route(q) {
        var n = norm(q);
        var p = findIn(persons(), q, 'name');
        if (p && /حساب|بیلانس|باقی|طلب|بدهی|واتس|برو|باز|نشان|مانده/.test(n + q)) return personAnswer(p, q);
        var pr = findIn(products(), q, 'name');
        if (pr && !p) return productAnswer(pr, q);
        if (/خلاصه.*امروز|امروز.*خلاصه|گزارش.*امروز/.test(q)) return A.today();
        if (/باقیدار|بدهکار.*(من|به من)|از\s*من.*باقی|طلب.*من.*از/.test(q) && !/بدهکارم|طلب\s*دارند/.test(q)) return A.debtors();
        if (/بدهکارم|طلب\s*دارند|به\s*چه\s*کس/.test(q)) return A.creditors();
        if (/مفاد|سود|زیان|ضرر/.test(q)) return A.profit(q);
        if (/پرفروش|بیشترین\s*فروش|پر\s*فروش/.test(q)) return A.top(q);
        if (/فروش/.test(q)) return A.sales(q);
        if (/خزانه|صندوق|نقد|پول/.test(q)) return A.cash();
        if (/ارزش.*(موجودی|گدام|انبار)|(موجودی|گدام|انبار).*ارزش/.test(q)) return A.stockValue();
        if (/تمام|کمبود|موجودی|گدام|انبار/.test(q)) return A.stock();
        if (/مصرف|مصارف|هزینه/.test(q)) return A.expenses(q);
        if (/وضعیت|کلی|چطور|حال\s*تجارت/.test(q)) return A.summary();
        if (p) return personAnswer(p, q);
        return { html: '<div class="apx-ai-card"><div class="apx-ai-ct">متوجه نشدم</div><div class="apx-ai-tips"><div>می‌توانید یکی از پرسش‌های بالا را بزنید یا مثلاً بنویسید: «حسابِ ' + esc((persons()[0] || {}).name || 'احمد') + ' را به واتساپ بفرست»، «مفادِ امروز»، «موجودیِ برنج».</div></div></div>', actions: [], fallback: true };
    }

    // ── تحلیلِ فایل (فقط روی همین دستگاه) ──
    function analyzeRows(name, rows) {
        if (!rows.length) return card('فایل: ' + esc(name), [['', 'داده‌ای پیدا نشد']]);
        var head = rows[0].map(function (x) { return String(x == null ? '' : x).trim(); }), body = rows.slice(1).filter(function (r) { return r.some(function (x) { return String(x == null ? '' : x).trim(); }); });
        var r = [['تعدادِ ردیف‌ها', fmt(body.length)], ['ستون‌ها', esc(head.filter(Boolean).join('، ') || '—')]];
        head.forEach(function (h, i) {
            var vals = body.map(function (b) { return parseFloat(nd(String(b[i] == null ? '' : b[i])).replace(/[,٬\s]/g, '')); }).filter(function (v) { return !isNaN(v); });
            if (vals.length >= Math.max(1, body.length * 0.6)) {
                var s = vals.reduce(function (a, v) { return a + v; }, 0);
                r.push(['«' + esc(h || ('ستون ' + (i + 1))) + '»', 'جمع: <b dir="ltr">' + fmt(s) + '</b> · میانگین: <b dir="ltr">' + fmt(s / vals.length) + '</b> · کمترین/بیشترین: <b dir="ltr">' + fmt(Math.min.apply(null, vals)) + ' / ' + fmt(Math.max.apply(null, vals)) + '</b>']);
            }
        });
        return card('تحلیلِ فایل: ' + esc(name), r, ['فایل فقط روی همین دستگاه خوانده شد و در جایی ذخیره یا ارسال نشد.']);
    }
    function parseCSV(t) { var d = (t.split('\n')[0].split('\t').length > t.split('\n')[0].split(',').length) ? '\t' : ','; return t.split(/\r?\n/).map(function (l) { return l.split(d); }); }
    function handleFile(f) {
        if (!f) return;
        var nm = f.name || 'فایل', ext = (nm.split('.').pop() || '').toLowerCase();
        say('user', '<i class="fas fa-paperclip"></i> ' + esc(nm));
        if (/^(csv|txt|tsv|json)$/.test(ext)) {
            var fr = new FileReader();
            fr.onload = function () {
                var t = String(fr.result || ''), rows;
                if (ext === 'json') { try { var j = JSON.parse(t); var arr = Array.isArray(j) ? j : (j && typeof j === 'object' ? Object.keys(j).map(function (k) { return { key: k, value: j[k] }; }) : []); var ks = arr.length && typeof arr[0] === 'object' ? Object.keys(arr[0]) : ['value']; rows = [ks].concat(arr.map(function (o) { return ks.map(function (k) { return o && typeof o === 'object' ? o[k] : o; }); })); } catch (e) { rows = []; } }
                else rows = parseCSV(t);
                reply(analyzeRows(nm, rows));
            };
            fr.readAsText(f); return;
        }
        if (/^(xlsx|xls)$/.test(ext)) {
            var go = function () {
                var fr2 = new FileReader();
                fr2.onload = function () { try { var wb = XLSX.read(new Uint8Array(fr2.result), { type: 'array' }); var ws = wb.Sheets[wb.SheetNames[0]]; reply(analyzeRows(nm + ' — ' + wb.SheetNames[0], XLSX.utils.sheet_to_json(ws, { header: 1 }))); } catch (e) { reply(card('فایل: ' + esc(nm), [['', 'خواندنِ فایلِ اکسل ممکن نشد']])); } };
                fr2.readAsArrayBuffer(f);
            };
            if (window.XLSX) go(); else { var s = document.createElement('script'); s.src = 'xlsx.full.min.js'; s.onload = go; s.onerror = function () { reply(card('فایل: ' + esc(nm), [['', 'کتابخانهٔ اکسل بارگذاری نشد']])); }; document.head.appendChild(s); }
            return;
        }
        var mt = f.type || (ext === 'pdf' ? 'application/pdf' : ''), isImg = /^image\/(jpeg|png|gif|webp)$/.test(mt), isPdf = mt === 'application/pdf';
        if ((isImg && f.size <= 5 * 1048576) || (isPdf && f.size <= 8 * 1048576)) {
            var fr3 = new FileReader();
            fr3.onload = function () {
                var d = String(fr3.result || ''), i = d.indexOf(',');
                var q = String(($('apx-ai-q') || {}).value || '').trim(); if (q) { $('apx-ai-q').value = ''; say('user', esc(q)); }
                askCloud(q || 'این ' + (isPdf ? 'سند' : 'عکس') + ' را تحلیل کن و اگر به داده‌های تجارتِ من مربوط است مقایسه کن.', { media_type: mt, data: d.slice(i + 1) }, 'در حال تحلیلِ فایل…');
            };
            fr3.readAsDataURL(f); return;
        }
        reply(card('فایل: ' + esc(nm), [['نوع', esc(ext.toUpperCase())], ['اندازه', fmt(Math.round((f.size || 0) / 1024)) + ' KB']],
            [(isImg || isPdf) ? 'فایل بزرگ است (حداکثر عکس ۵ و PDF ۸ مگابایت).' : 'این نوع فایل پشتیبانی نمی‌شود. CSV، Excel، TXT، JSON، عکس و PDF را بفرستید.']));
    }

    // ── هوشِ مصنوعیِ ابری (Supabase Edge Function «apex-ai»؛ کلید فقط روی سرور) ──
    var HIST = [];
    function hist(role, text) { text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 1500); if (text) { HIST.push({ role: role, text: text }); if (HIST.length > 12) HIST = HIST.slice(-12); } }
    function textOf(html) { var d = document.createElement('div'); d.innerHTML = html; return d.textContent || ''; }
    function context() {
        var b = base(), C = {};
        C.store = safe(function () { return (D().getSettings() || {}).storeName; }, '') || '';
        C.module = safe(function () { return window.APEX_BRIDGE && APEX_BRIDGE.modTitle ? APEX_BRIDGE.modTitle() : ''; }, '');
        C.base_currency = b; C.today = String(today()).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1/$2/$3');
        C.cashboxes = cashboxes().map(function (x) { return { name: x.name, balances: cbBal(x) }; });
        C.persons = persons().slice(0, 600).map(function (p) { return { id: String(p.id), name: p.name, category: p.category || '', has_phone: !!String(p.phone || '').replace(/[^0-9]/g, ''), balance: balances(p) }; });
        C.products = products().slice(0, 700).map(function (p) { return { id: String(p.id), name: p.name, category: p.categoryMain || '', unit: p.unit || '', stock: num(p.stock), min_stock: num(p.minStock) || 5, sale: p.salePrices || (num(p.salePriceAFN) ? { AFN: num(p.salePriceAFN) } : {}), buy: p.purchasePrices || (num(p.purchasePriceAFN) ? { AFN: num(p.purchasePriceAFN) } : {}) }; });
        C.periods = {};
        ['امروز', 'هفته', 'ماه', 'امسال'].forEach(function (k) {
            var per = P(k), o = {};
            ['فروش', 'خرید', 'دریافت', 'پرداخت'].forEach(function (t) { var x = sumTx(t, per); o[t] = { count: x.n, totals: x.m }; });
            var em = {}; expOf(per).forEach(function (e) { add(em, e.currency || b, num(e.amount)); }); o['مصارف'] = em;
            var pf = profitOf(per); if (pf) o['مفاد'] = { gross: pf.grossByCur, discounts: pf.discByCur, expenses: pf.expByCur, net: pf.netByCur, net_base: pf.netBase };
            C.periods[per.name] = o;
        });
        var ec = {}; expOf(P('ماه')).forEach(function (e) { var c = e.category || 'سایر'; ec[c] = ec[c] || {}; add(ec[c], e.currency || b, num(e.amount)); }); C.expenses_by_category_month = ec;
        var cv = safe(function () { return _computeCapitalBase(products()); }, null); if (cv) C.inventory_value = { amount: cv.buyBase, currency: cv.base || b };
        var pn = {}; persons().forEach(function (p) { pn[String(p.id)] = p.name; });
        C.recent_transactions = txs().slice().sort(function (a, z) { return txKey(z) - txKey(a); }).slice(0, 120).map(function (t) {
            return { date: String(t.date || '').split(' ')[0], type: t.type, person: pn[String(t.personId || t.customerId || t.supplierId || '')] || t.customerName || '', amount: num(t.totalAmount || t.amount), currency: t.currency || b,
                remaining: safe(function () { return calculateTxRemaining(t); }, null), bill: t.billNumber || '', items: (t.items || []).slice(0, 6).map(function (i) { return [i.productName || i.name || '', num(i.quantity), num(i.price)]; }) };
        });
        var s = JSON.stringify(C);
        while (s.length > 76000 && C.recent_transactions.length > 10) { C.recent_transactions = C.recent_transactions.slice(0, Math.floor(C.recent_transactions.length * 0.7)); s = JSON.stringify(C); }
        while (s.length > 76000 && C.products.length > 50) { C.products = C.products.slice(0, Math.floor(C.products.length * 0.7)); s = JSON.stringify(C); }
        return s;
    }
    var CLOUD_ERR = {
        no_session: 'برای پاسخِ هوشِ مصنوعیِ ابری باید با حسابِ مالک آنلاین وارد شده باشید (داده‌ها همگام باشند).',
        no_key: 'سرویسِ ابریِ APEX AI روی سرور نصب است، ولی کلیدِ Anthropic هنوز در Supabase ثبت نشده است.',
        owner_only: 'این بخش فقط برای مالکِ همین کسب‌وکار است.',
        rate: 'پرسش‌ها زیاد شد؛ یک دقیقه بعد دوباره امتحان کنید.',
        auth: 'نشستِ ورود منقضی شده است؛ یک بار از حساب خارج و دوباره وارد شوید.',
        net: 'اتصال به سرویسِ ابری ممکن نشد؛ اینترنت را بررسی کنید.'
    };
    function cloud(q, att) {
        var B = window.APEX_BRIDGE, CFG = window.APEX_CONFIG || {};
        var S = safe(function () { return B.session(); }, null), ws = safe(function () { return B.wsId(); }, null);
        if (!S || !S.access_token || !ws || !CFG.supabaseUrl) return Promise.resolve({ error: 'no_session' });
        var body = { workspace_id: ws, question: q || '', context: context(), history: HIST.slice(-8) };
        if (att) body.attachment = att;
        return fetch(String(CFG.supabaseUrl).replace(/\/+$/, '') + '/functions/v1/apex-ai', {
            method: 'POST', headers: { 'apikey': CFG.supabaseAnonKey, 'Authorization': 'Bearer ' + S.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok && !j.error) j.error = r.status === 401 ? 'auth' : 'upstream'; return j; }); }, function () { return { error: 'net' }; });
    }
    function md(t) {
        var lines = esc(t).split('\n'), out = '', inList = false;
        lines.forEach(function (l) {
            l = l.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
            var m = l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
            if (m) { if (!inList) { out += '<ul class="apx-ai-ul">'; inList = true; } out += '<li>' + m[1] + '</li>'; return; }
            if (inList) { out += '</ul>'; inList = false; }
            var h = l.match(/^#{1,4}\s+(.*)$/); if (h) { out += '<div class="apx-ai-ct">' + h[1] + '</div>'; return; }
            out += l.trim() ? '<div>' + l + '</div>' : '<div class="apx-ai-sp"></div>';
        });
        if (inList) out += '</ul>';
        return out;
    }
    function askCloud(q, att, label) {
        var m = say('ai', '<div class="apx-ai-think"><span></span><span></span><span></span> ' + esc(label || 'در حال تحلیل…') + '</div>');
        return cloud(q, att).then(function (r) {
            if (m) m.remove();
            if (!r || r.error || !r.answer) {
                var e = (r && r.error) || 'net', t = CLOUD_ERR[e] || ('پاسخِ ابری آماده نشد' + (r && r.detail ? ' (' + esc(r.detail) + ')' : '') + '.');
                say('ai', '<div class="apx-ai-card"><div class="apx-ai-tips"><div><i class="fas fa-cloud"></i> ' + t + '</div></div></div>');
                return;
            }
            var acts = [];
            if (r.action) {
                var p = persons().filter(function (x) { return String(x.id) === r.action.id; })[0], pr = products().filter(function (x) { return String(x.id) === r.action.id; })[0];
                if (p && r.action.type === 'open_person') acts.push({ label: 'نمایشِ حسابِ ' + p.name, icon: 'fa-file-invoice', run: function () { close(); safe(function () { showPersonTransactions(p.id); }); } });
                if (p && r.action.type === 'whatsapp_person' && String(p.phone || '').replace(/[^0-9]/g, '')) acts.push({ label: 'ارسالِ خلاصهٔ حسابِ ' + p.name + ' در واتساپ', icon: 'fa-brands fa-whatsapp', wa: true, run: function () { safe(function () { _sendPersonBalanceMessage(p.id); }); } });
                if (pr && r.action.type === 'open_product') acts.push({ label: 'ورودی و خروجیِ ' + pr.name, icon: 'fa-right-left', run: function () { close(); safe(function () { showProductInOutList(pr.id); }); } });
            }
            hist('assistant', r.answer);
            reply({ html: '<div class="apx-ai-card apx-ai-cloud">' + md(r.answer) + '</div>', actions: acts });
        });
    }
    var DEEP = /تحلیل|پیشنهاد|توصیه|چرا|مقایسه|پیش.?بینی|راهکار|بهتر|چطور|چگونه|ارزیابی|روند|استراتژی|مشوره|نظر/;

    // ── پنل ──
    var CSS = [
        '.apx-ai-btn i{background:linear-gradient(135deg,#FF852F,#AE4400);-webkit-background-clip:text;background-clip:text;color:transparent !important;}',
        '#apx-ai{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;background:#F6F6F3;color:#21211F;direction:rtl;font-family:inherit;}',
        '#apx-ai[hidden]{display:none !important;}',
        // (2.1.22) اسکرول فقط داخلِ پنجره؛ صفحهٔ پشت (داشبورد) تکان نخورد
        '#apx-ai{height:100vh;height:100dvh;overscroll-behavior:contain;}',
        '#apx-ai .apx-ai-log{min-height:0;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;}',
        'html.apx-ai-open,html.apx-ai-open body{overflow:hidden !important;overscroll-behavior:none !important;}',
        '#apx-ai .apx-ai-bar{display:flex;align-items:center;gap:10px;padding:12px 14px;background:#1E3A5F;color:#fff;padding-top:max(12px,env(safe-area-inset-top));}',
        '#apx-ai .apx-ai-bar b{flex:1;font-size:16px;display:flex;align-items:center;gap:8px;}',
        '#apx-ai .apx-ai-bar b small{font-size:11px;font-weight:600;opacity:.75;}',
        '#apx-ai .apx-ai-ib{width:38px;height:38px;border-radius:10px;border:0;background:rgba(255,255,255,.12);color:#fff;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:15px;}',
        '#apx-ai .apx-ai-ib:hover{background:#FF852F;}',
        '#apx-ai .apx-ai-log{flex:1;overflow:auto;padding:14px 12px 8px;display:flex;flex-direction:column;gap:10px;width:100%;max-width:920px;margin:0 auto;box-sizing:border-box;}',
        '#apx-ai .apx-ai-m{max-width:88%;padding:10px 12px;border-radius:14px;font-size:13.5px;line-height:1.7;box-sizing:border-box;}',
        '#apx-ai .apx-ai-m.u{align-self:flex-start;background:#FF852F;color:#201509;border-bottom-right-radius:4px;}',
        '#apx-ai .apx-ai-m.a{align-self:flex-end;background:#fff;border:1px solid #E8E7E3;border-bottom-left-radius:4px;width:88%;}',
        '#apx-ai .apx-ai-ct{font-weight:800;font-size:14px;margin-bottom:6px;}#apx-ai .apx-ai-ct small{font-weight:600;opacity:.7;margin-inline-start:6px;}',
        '#apx-ai .apx-ai-rows{display:flex;flex-direction:column;}',
        '#apx-ai .apx-ai-r{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-top:1px solid #EEEDE9;}#apx-ai .apx-ai-r:first-child{border-top:0;}',
        '#apx-ai .apx-ai-r span:last-child{text-align:left;}',
        '#apx-ai .apx-ai-r a{color:#176BD4;text-decoration:none;font-weight:700;}',
        '#apx-ai .apx-ai-out{color:#D63139;font-weight:700;}#apx-ai .apx-ai-low{color:#C2410C;font-weight:700;}',
        '#apx-ai .apx-ai-tips{margin-top:8px;padding:8px 10px;border-radius:10px;background:#FFF4EA;color:#7A3A00;font-size:12.5px;display:flex;flex-direction:column;gap:4px;}',
        '#apx-ai .apx-ai-tips i{color:#FF852F;}',
        '#apx-ai .apx-ai-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;}',
        '#apx-ai .apx-ai-acts button,#apx-ai .apx-ai-q{font:inherit;font-size:12.5px;border-radius:10px;border:1px solid #E8E7E3;background:#fff;color:#21211F;padding:7px 11px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;}',
        '#apx-ai .apx-ai-acts button:hover,#apx-ai .apx-ai-q:hover{border-color:#FF852F;color:#AE4400;}',
        '#apx-ai .apx-ai-acts button.wa{background:#25D366;border-color:#25D366;color:#fff;}',
        '#apx-ai .apx-ai-qs{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px;margin-top:8px;}',
        '#apx-ai .apx-ai-q i{color:#FF852F;width:16px;text-align:center;}',
        '#apx-ai .apx-ai-in{display:flex;align-items:flex-end;gap:6px;padding:10px 12px;padding-bottom:max(10px,env(safe-area-inset-bottom));border-top:1px solid #E8E7E3;background:#fff;width:100%;box-sizing:border-box;}',
        '#apx-ai .apx-ai-in > div{display:flex;align-items:flex-end;gap:6px;width:100%;max-width:920px;margin:0 auto;}',
        '#apx-ai textarea{flex:1;min-height:42px;max-height:130px;resize:none;border:1px solid #E8E7E3;border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;background:#F6F6F3;color:inherit;outline:0;box-sizing:border-box;}',
        '#apx-ai textarea:focus{border-color:#FF852F;}',
        '#apx-ai .apx-ai-tb{width:42px;height:42px;flex:0 0 42px;border-radius:12px;border:1px solid #E8E7E3;background:#fff;color:#646460;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:16px;}',
        '#apx-ai .apx-ai-tb:hover{color:#AE4400;border-color:#FF852F;}',
        '#apx-ai .apx-ai-tb.send{background:#FF852F;border-color:#FF852F;color:#201509;}',
        '#apx-ai .apx-ai-tb.rec{background:#D63139;border-color:#D63139;color:#fff;animation:apxAiPulse 1s infinite;}',
        '@keyframes apxAiPulse{50%{opacity:.6}}',
        '#apx-ai .apx-ai-ul{margin:4px 0;padding-inline-start:18px;}#apx-ai .apx-ai-ul li{margin:2px 0;}#apx-ai .apx-ai-sp{height:6px;}',
        '#apx-ai .apx-ai-think{display:flex;align-items:center;gap:4px;color:#646460;font-size:12.5px;}',
        '#apx-ai .apx-ai-think span{width:6px;height:6px;border-radius:50%;background:#FF852F;animation:apxAiDot 1s infinite;}#apx-ai .apx-ai-think span:nth-child(2){animation-delay:.15s}#apx-ai .apx-ai-think span:nth-child(3){animation-delay:.3s}',
        '@keyframes apxAiDot{50%{opacity:.25;transform:translateY(-2px)}}',
        '#apx-ai .apx-ai-deep{margin-top:6px;}',
        // تاریک (همان تمِ برنامه)
        'body.dark-mode #apx-ai{background:#11120F;color:#F2F1EC;}',
        'body.dark-mode #apx-ai .apx-ai-bar{background:#1F201D;border-bottom:1px solid #34352F;}',
        'body.dark-mode #apx-ai .apx-ai-m.a{background:#1F201D;border-color:#34352F;}',
        'body.dark-mode #apx-ai .apx-ai-r{border-color:#34352F;}',
        'body.dark-mode #apx-ai .apx-ai-r a{color:#66ACFF;}',
        'body.dark-mode #apx-ai .apx-ai-out{color:#F26B6B;}body.dark-mode #apx-ai .apx-ai-low{color:#FF9449;}',
        'body.dark-mode #apx-ai .apx-ai-tips{background:#2A1F14;color:#FFC79A;}',
        'body.dark-mode #apx-ai .apx-ai-acts button,body.dark-mode #apx-ai .apx-ai-q,body.dark-mode #apx-ai .apx-ai-tb{background:#1F201D;border-color:#34352F;color:#F2F1EC;}',
        'body.dark-mode #apx-ai .apx-ai-tb.send{background:#FF852F;border-color:#FF852F;color:#201509;}',
        'body.dark-mode #apx-ai .apx-ai-in{background:#1F201D;border-color:#34352F;}',
        'body.dark-mode #apx-ai textarea{background:#11120F;border-color:#34352F;}'
    ].join('\n');
    try { var st = document.createElement('style'); st.id = 'apx-2120-ai'; st.textContent = CSS; (document.head || document.documentElement).appendChild(st); } catch (e) {}

    var rec = null;
    function build() {
        if ($('apx-ai')) return $('apx-ai');
        var el = document.createElement('div'); el.id = 'apx-ai'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'APEX AI');
        el.innerHTML = '<div class="apx-ai-bar"><button type="button" class="apx-ai-ib apx-ai-close" title="برگشت"><i class="fas fa-arrow-right"></i></button>' +
            '<b><i class="fas fa-wand-magic-sparkles"></i> APEX AI <small>دستیارِ مالک</small></b>' +
            '<button type="button" class="apx-ai-ib apx-ai-new" title="گفتگوی تازه"><i class="fas fa-rotate-right"></i></button></div>' +
            '<div class="apx-ai-log" id="apx-ai-log"></div>' +
            '<div class="apx-ai-in"><div><input type="file" id="apx-ai-file" accept=".csv,.txt,.tsv,.json,.xlsx,.xls,.pdf,image/*" hidden>' +
            '<button type="button" class="apx-ai-tb apx-ai-att" title="بارگذاریِ فایل برای تحلیل"><i class="fas fa-paperclip"></i></button>' +
            '<button type="button" class="apx-ai-tb apx-ai-mic" title="ورودیِ صوتی"><i class="fas fa-microphone"></i></button>' +
            '<textarea id="apx-ai-q" rows="1" placeholder="بپرسید یا دستور بدهید…"></textarea>' +
            '<button type="button" class="apx-ai-tb send apx-ai-send" title="ارسال"><i class="fas fa-paper-plane"></i></button></div></div>';
        document.body.appendChild(el);
        el.querySelector('.apx-ai-close').addEventListener('click', close);
        el.querySelector('.apx-ai-new').addEventListener('click', function () { $('apx-ai-log').innerHTML = ''; HIST = []; intro(); });
        el.querySelector('.apx-ai-send').addEventListener('click', send);
        el.querySelector('.apx-ai-att').addEventListener('click', function () { $('apx-ai-file').click(); });
        $('apx-ai-file').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; handleFile(f); });
        el.querySelector('.apx-ai-mic').addEventListener('click', voice);
        var ta = $('apx-ai-q');
        ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
        ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(130, ta.scrollHeight) + 'px'; });
        el.addEventListener('click', function (e) {
            var a = e.target.closest && e.target.closest('[data-ai-person]');
            if (a) { e.preventDefault(); var p = persons().filter(function (x) { return String(x.id) === a.getAttribute('data-ai-person'); })[0]; if (p) { say('user', esc(p.name)); reply(personAnswer(p, '')); } }
            var qb = e.target.closest && e.target.closest('[data-ai-q]');
            if (qb) { var k = qb.getAttribute('data-ai-q'), t = qb.getAttribute('data-ai-t'), rr = A[k](t); say('user', esc(t)); reply(rr); hist('user', t); hist('assistant', textOf(rr.html)); }
        });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !el.hidden) close(); });
        return el;
    }
    function say(who, html) {
        var log = $('apx-ai-log'); if (!log) return null;
        var m = document.createElement('div'); m.className = 'apx-ai-m ' + (who === 'user' ? 'u' : 'a'); m.innerHTML = html;
        log.appendChild(m); log.scrollTop = log.scrollHeight;
        return m;
    }
    function reply(res) {
        if (!res) return;
        var m = say('ai', res.html);
        if (m && res.actions && res.actions.length) {
            var box = document.createElement('div'); box.className = 'apx-ai-acts';
            res.actions.forEach(function (a) {
                var b = document.createElement('button'); b.type = 'button'; if (a.wa) b.className = 'wa';
                b.innerHTML = '<i class="' + (/fa-brands/.test(a.icon) ? a.icon : 'fas ' + a.icon) + '"></i> ' + esc(a.label);
                b.addEventListener('click', function () { a.run(); });
                box.appendChild(b);
            });
            m.appendChild(box);
        }
        if (res.auto) { var t = res.auto(); if (t) say('ai', '<div class="apx-ai-card"><div class="apx-ai-ct"><i class="fas fa-circle-check" style="color:#4CC38A"></i> ' + t + '</div></div>'); }
        var log = $('apx-ai-log'); if (log) log.scrollTop = log.scrollHeight;
    }
    function intro() {
        say('ai', '<div class="apx-ai-card"><div class="apx-ai-ct">سلام! من APEX AI هستم.</div><div>از داده‌های همین تجارت جواب می‌دهم، تحلیل و پیشنهاد می‌کنم، و می‌توانم حسابِ اشخاص را باز کنم یا خلاصهٔ حساب را به واتساپِ آن‌ها بفرستم. پرسش‌های آزاد، تحلیل‌ها و عکس/PDF برای جواب به سرویسِ هوشِ مصنوعیِ ابری (همراه با خلاصهٔ دادهٔ همین تجارت) فرستاده می‌شوند. پرسش‌های پرکاربرد:</div>' +
            '<div class="apx-ai-qs">' + QUICK.map(function (q) { return '<button type="button" class="apx-ai-q" data-ai-q="' + q[0] + '" data-ai-t="' + esc(q[1]) + '"><i class="fas ' + q[2] + '"></i>' + esc(q[1]) + '</button>'; }).join('') + '</div></div>');
    }
    function send() {
        var ta = $('apx-ai-q'); if (!ta) return;
        var q = String(ta.value || '').trim(); if (!q) return;
        ta.value = ''; ta.style.height = 'auto';
        say('user', esc(q));
        var res; try { res = route(q); } catch (e) { res = card('خطا', [['', 'پاسخ آماده نشد: ' + esc(e && e.message)]]); }
        if (res && res.fallback) { askCloud(q); hist('user', q); return; }
        reply(res);
        hist('user', q); hist('assistant', textOf(res.html));
        if (DEEP.test(q)) askCloud(q, null, 'تحلیلِ عمیق‌تر…');
    }
    function voice() {
        var SR = window.SpeechRecognition || window.webkitSpeechRecognition, mic = document.querySelector('#apx-ai .apx-ai-mic');
        if (!SR) { say('ai', '<div class="apx-ai-card"><div class="apx-ai-tips"><div>ورودیِ صوتی روی این دستگاه/مرورگر پشتیبانی نمی‌شود. می‌توانید از میکروفونِ کیبوردِ گوشی (تایپِ صوتی) استفاده کنید.</div></div></div>'); return; }
        if (rec) { try { rec.stop(); } catch (e) {} return; }
        try {
            rec = new SR(); rec.lang = 'fa-IR'; rec.interimResults = true; rec.maxAlternatives = 1;
            var ta = $('apx-ai-q'), finalT = '';
            rec.onresult = function (e) { var s = ''; for (var i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) finalT += e.results[i][0].transcript; else s += e.results[i][0].transcript; } ta.value = (finalT + s).trim(); };
            rec.onerror = function (e) { say('ai', '<div class="apx-ai-card"><div class="apx-ai-tips"><div>ورودیِ صوتی ممکن نشد (' + esc(e && e.error) + ').</div></div></div>'); };
            rec.onend = function () { mic.classList.remove('rec'); rec = null; if (finalT.trim()) send(); };
            mic.classList.add('rec'); rec.start();
        } catch (e) { rec = null; mic.classList.remove('rec'); }
    }
    function open() {
        if (!isOwner()) { try { showMessage('APEX AI', 'APEX AI فقط برای مالک در دسترس است.'); } catch (e) {} return; }
        var el = build(); el.hidden = false;
        try { document.documentElement.classList.add('apx-ai-open'); } catch (e) {}
        if (!$('apx-ai-log').children.length) intro();
        setTimeout(function () { try { $('apx-ai-q').focus(); } catch (e) {} }, 60);
    }
    function close() { var el = $('apx-ai'); if (el) el.hidden = true; try { document.documentElement.classList.remove('apx-ai-open'); } catch (e) {} if (rec) { try { rec.stop(); } catch (e) {} } }
    window.apexAI = { open: open, close: close, ask: function (q) { open(); $('apx-ai-q').value = q; send(); }, answer: route, quick: QUICK.map(function (q) { return q[0]; }) };

    // ── آیکن کنارِ پشتیبان‌گیری ──
    function mount() {
        var bk = document.querySelector('.dash-topbar-left .nd-topbar-backup');
        if (!bk) return false;
        var b = $('apx-ai-btn');
        if (!b) {
            b = document.createElement('button'); b.id = 'apx-ai-btn'; b.type = 'button'; b.className = 'dash-topbar-bell apx-ai-btn'; b.title = 'APEX AI — دستیارِ مالک';
            b.innerHTML = '<i class="fas fa-wand-magic-sparkles"></i>';
            b.addEventListener('click', open);
            bk.parentNode.insertBefore(b, bk);
        }
        b.style.display = isOwner() ? '' : 'none';
        return true;
    }
    var n = 0, t = setInterval(function () { if (mount() && ++n > 3) clearInterval(t); else if (++n > 120) clearInterval(t); }, 500);
    window.addEventListener('apex-session-change', function () { mount(); });
})();
// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.22) روانیِ جابه‌جایی و چند اصلاحِ ظاهری — فقط ظاهر/رفتارِ نمایش؛ هیچ داده یا منطقی تغییر نمی‌کند
//   ۱) جابه‌جاییِ بخش‌ها: ورودِ کوتاه و نرمِ بخش (فقط شفافیت، بدونِ جابه‌جایی)؛ ردیف‌ها پیش از نمایش آراسته می‌شوند
//   ۲) فیلترها: متنِ هیچ فیلتر/ترتیبی (به‌ویژه در اندروید و وبِ موبایل) بریده یا ناپدید نشود
//   ۳) «لیست ورودی و خروجی جنس»: نمبرِ بل و تاریخ نزدیکِ نامِ معامله، جای کافی برای سه‌نقطه؛ زدنِ سه‌نقطه کارت را باز نمی‌کند
//   ۴) دسکتاپ/وب: متنِ ردیف‌های لیست‌ها کمی بزرگ‌تر
//   ۵) موبایل: نوارِ جستجوی «لیست اشخاص» مثلِ «لیست اجناس» در خطِ زیرِ عنوان
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apex2122ui) return;
    window.__apex2122ui = true;

    var ARROW = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%238A8A85' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")";
    var BAR = ':is(.apx-dbar,.apx-lbar,#apx-fbar-exp,#apx-fbar-part,#apx-fbar-emp,#apx-fbar-cash)';
    var X = ':not(#_k):not(#_l)';
    var css = [
        // ۱) ورودِ بخش‌ها: کوتاه و فقط شفافیت (پیش‌تر ۰٫۳۵ ثانیه از شفافیتِ صفر با جابه‌جایی)
        '@keyframes apxSecIn{from{opacity:.55}to{opacity:1}}',
        'body section.section.active:not(.apex-dlg):not(.apex-dlg-host):not(#_s){animation:apxSecIn .14s ease-out both !important;}',
        // ۲) فیلترهای فشرده: هیچ دکمه/انتخابگری فشرده نشود؛ در صورتِ کمبودِ جا به خطِ بعد برود
        BAR + ' button' + X + ',' + BAR + ' select' + X + ',' + BAR + ' .apx-chip' + X + '{flex-shrink:0 !important;max-width:100% !important;}',
        BAR + ' select' + X + '{-webkit-appearance:none !important;appearance:none !important;height:auto !important;min-height:34px !important;line-height:1.4 !important;' +
            'padding:6px 12px 6px 28px !important;background-image:' + ARROW + ' !important;background-repeat:no-repeat !important;background-position:left 10px center !important;background-size:10px 6px !important;' +
            'width:auto !important;min-width:-webkit-max-content !important;min-width:max-content !important;text-overflow:clip !important;white-space:nowrap !important;box-sizing:border-box !important;}',
        BAR + ' select' + X + ' option{white-space:normal;}',
        BAR + ' button' + X + '{height:auto !important;min-height:34px !important;line-height:1.35 !important;white-space:nowrap !important;}',
        '@media (max-width:600px){' + BAR + ' select' + X + ',' + BAR + ' button' + X + '{min-height:32px !important;}}',
        // ۳) ورودی و خروجیِ جنس
        'body #product-inout-list .apx-li' + X + ',body #product-inout-list .apx-lhead' + X + '{grid-template-columns:24% 20% 14% 17% minmax(0,1fr) 48px !important;}',
        'body #product-inout-list .apx-li .apx-c5' + X + '{align-self:stretch !important;min-height:44px;cursor:pointer;}',
        'body #product-inout-list .apx-li .apx-c5 .sales-card-kebab' + X + '{width:40px !important;height:40px !important;border-radius:10px !important;}',
        '@media (max-width:600px){body #product-inout-list .apx-li' + X + ',body #product-inout-list .apx-lhead' + X + '{grid-template-columns:25% 19% 14% 16% minmax(0,1fr) 40px !important;}' +
            'body #product-inout-list .apx-li .apx-c5 .sales-card-kebab' + X + '{width:36px !important;height:40px !important;}}',
        // ۴) دسکتاپ/وب: متنِ ردیف‌ها کمی بزرگ‌تر
        '@media (min-width:769px){' +
            'body .apx-li .apx-ty' + X + '{font-size:14.5px !important;}body .apx-li small' + X + ',body .apx-li .apx-why' + X + '{font-size:12.5px !important;}' +
            'body .apx-li .apx-party' + X + ',body .apx-li .apx-bill' + X + '{font-size:13px !important;}body .apx-li .apx-tm' + X + '{font-size:12px !important;}body .apx-li .apx-tm2' + X + '{font-size:14px !important;}' +
            'body .apx-li .apx-bill2' + X + '{font-size:11.5px !important;}body .apx-li .apx-c3 bdi' + X + ',body .apx-li .apx-c4 bdi' + X + '{font-size:18px !important;}' +
            'body .apx-li .apx-price' + X + '{font-size:14.5px !important;}body .apx-li .apx-c6' + X + '{font-size:15px !important;}body .apx-li .apx-st' + X + '{font-size:13.5px !important;}' +
            'body .apx-dir .apx-did .person-card-name' + X + ',body .apx-dir .apx-did .product-card-name' + X + '{font-size:15px !important;}' +
            'body .apx-dir .apx-dsub' + X + '{font-size:12.5px !important;}body .apx-dir .apx-dval bdi' + X + ',body .apx-dir .apx-dprice bdi' + X + '{font-size:16.5px !important;}' +
            'body .apx-dir .apx-dval small' + X + ',body .apx-dir .apx-dprice small' + X + '{font-size:12px !important;}body .apx-dir .apx-dtag span' + X + '{font-size:13.5px !important;}' +
            'body .apx-fl .apx-fid .product-card-name' + X + '{font-size:15px !important;}body .apx-fl .apx-fsub' + X + '{font-size:12.5px !important;}' +
            'body .apx-fl .apx-fv bdi' + X + '{font-size:16.5px !important;}body .apx-fl .apx-fv small' + X + '{font-size:12px !important;}body .apx-fl .apx-fv span' + X + '{font-size:13.5px !important;}' +
            'body .apx-fl-part > .apb-card > .apb-head h4' + X + '{font-size:15px !important;}body .apx-fl-part > .apb-card > .apb-kv b' + X + '{font-size:15.5px !important;}' +
        '}',
        // ۵) موبایل: جستجوی اشخاص در خطِ زیرِ عنوان (مثلِ اجناس)
        '@media (max-width:600px){body #persons-list .list-header-filter' + X + '{flex-wrap:wrap !important;}' +
            'body #persons-list #global-search-persons' + X + '{flex:1 1 100% !important;order:20 !important;width:100% !important;min-width:0 !important;max-width:none !important;margin-inline:0 !important;}}'
    ].join('\n');
    try { var st = document.createElement('style'); st.id = 'apx-2122-ui'; st.textContent = css; (document.head || document.documentElement).appendChild(st); } catch (e) {}

    // ۳) سه‌نقطهٔ ورودی و خروجی: زدن روی خانهٔ سه‌نقطه (یا خودِ دکمه) فقط منوی عملیات را باز کند، نه کارتِ معامله را
    function onKebabCell(e) {
        var t = e.target; if (!t || !t.closest) return;
        var cell = t.closest('#product-inout-list .apx-li .apx-c5'); if (!cell) return;
        e.stopPropagation();
        if (e.type !== 'click') return;
        e.preventDefault();
        var btn = cell.querySelector('.sales-card-kebab'); if (!btn) return;
        try { btn.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false, cancelable: true, view: window })); } catch (er) {}
    }
    document.addEventListener('click', onKebabCell, true);
})();
// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.23) ویرایشِ «برگشت از فروش» و «برگشت از خرید»
//  «ویرایش» از لیستِ برگشت‌ها (و هر جای دیگر که editTransaction صدا می‌شود) همان فورمِ برگشت را با
//  همان اقلام، مقدارها، قیمت‌ها، خزانه، رفاند و یادداشت باز می‌کند. هنگامِ ذخیره:
//   ۱) اثرِ برگشتِ قبلی با همان مسیرِ «حذف»ِ خودِ برنامه برگردانده می‌شود (موجودی، خزانه، حساب)
//   ۲) برگشتِ تازه با همان مسیرِ «ثبتِ برگشت»ِ خودِ برنامه (با همهٔ کنترل‌ها) ثبت می‌شود
//   ۳) اگر ثبت به هر دلیل انجام نشد، همه چیز دقیقاً به حالتِ پیش از ویرایش برمی‌گردد.
//  هیچ منطقِ محاسبه‌ای تغییر نمی‌کند؛ فقط از همان دو مسیرِ موجود استفاده می‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apex2123ret) return;
    window.__apex2123ret = true;
    var ED = null;   // { id, kind: 'sale'|'purchase', bill, createdAt }
    function $(id) { return document.getElementById(id); }
    function D() { return (typeof db !== 'undefined' && db) ? db : window.db; }
    function setv(id, v) { var e = $(id); if (!e || v == null) return; e.value = String(v); try { e.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} }
    function cashOf(tx) { var c = tx.currency; var m = tx.cashAmounts || {}; var v = parseFloat(m[c]); if (!isNaN(v)) return v; var t = parseFloat(tx.totalAmount || tx.amount) || 0, r = parseFloat(tx.remaining) || 0; return Math.max(0, t - r); }
    function title(on, kind) {
        var sec = $(kind === 'sale' ? 'sale-return-form' : 'purchase-return-form'); if (!sec) return;
        var h = sec.querySelector('.bill-header-title'); if (!h) return;
        if (!h.hasAttribute('data-apx-t0')) h.setAttribute('data-apx-t0', h.textContent);
        h.textContent = on ? ('ویرایشِ ' + h.getAttribute('data-apx-t0')) : h.getAttribute('data-apx-t0');
    }

    function openEdit(tx) {
        var sale = tx.returnType !== 'خرید';
        var kind = sale ? 'sale' : 'purchase', p = sale ? 'sr' : 'pr';
        var pid = sale ? (tx.customerId != null ? tx.customerId : tx.personId) : (tx.supplierId != null ? tx.supplierId : tx.personId);
        if (sale) showSaleReturnForm(pid); else showPurchaseReturnForm(pid);
        ED = { id: tx.id, kind: kind, bill: tx.billNumber || '', createdAt: tx.createdAt || '' };
        title(true, kind);
        setTimeout(function () {
            try {
                if (tx.currency) { setv(p + '-currency', tx.currency); try { (sale ? onSaleReturnCurrencyChange : onPurchaseReturnCurrencyChange)(); } catch (e) {} }
                setv(p + '-date', tx.date || '');
                setv(p + '-bill-number', tx.billNumber || '');
                if (tx.cashboxId != null) setv(p + '-cashbox', tx.cashboxId);
                setv(p + '-notes', tx.notes || '');
                var body = $(p + '-items-body'); if (body) body.innerHTML = '';
                (tx.items || []).forEach(function (it) {
                    if (!it) return;
                    var oid = sale ? it.origSaleId : it.origPurchaseId;
                    var info = null; try { info = oid != null ? (sale ? _saleReturnInfo(oid) : _purchaseReturnInfo(oid)) : null; } catch (e) {}
                    var src = info && (info.items || []).filter(function (x) { return x.index == it.origItemIndex; })[0];
                    var q = parseFloat(it.quantity) || 0;
                    var d = {
                        productId: it.productId, productName: it.productName || it.name || (src && (src.productName || src.name)) || '',
                        origItemIndex: it.origItemIndex, quantity: q,
                        returnable: (src ? (parseFloat(src.returnableQty) || 0) : 0) + q,   // همین برگشت هنوز در «برگشت‌شده» حساب است
                        soldQty: src ? (src.soldQty != null ? src.soldQty : src.quantity) : q,
                        unitType: it.unitType || (src && src.unitType) || 'primary', secondaryFactor: it.secondaryFactor != null ? it.secondaryFactor : (src && src.secondaryFactor),
                        price: src && src.price != null ? src.price : it.price, discount: src && src.discount != null ? src.discount : 0, lockName: true
                    };
                    if (sale) d.origSaleId = oid; else d.origPurchaseId = oid;
                    var tr = (sale ? srAddReturnRow : prAddReturnRow)(d);
                    var pr = tr && tr.querySelector('.' + p + '-price');
                    if (pr && it.price != null && it.price !== '') { pr.value = it.price; try { pr.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} }
                });
                try { (sale ? srRecalc : prRecalc)(); } catch (e) {}
                setv(p + '-cash-refund', cashOf(tx));
                try { (sale ? srRecalc : prRecalc)(); } catch (e) {}
            } catch (e) { try { console.warn('apx ret edit', e); } catch (_) {} }
        }, 120);
    }

    // همهٔ کلیدهای حافظه (برای برگرداندنِ کامل در صورتِ ناکامی)
    function snap() { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; }
    function restore(o) {
        var now = snap();
        Object.keys(now).forEach(function (k) { if (!(k in o)) { try { localStorage.removeItem(k); } catch (e) {} } });
        Object.keys(o).forEach(function (k) { if (now[k] !== o[k]) { try { localStorage.setItem(k, o[k]); } catch (e) {} } });
    }
    function silentDelete(id) {
        var sc = window.showConfirm, st = window.showToast, sm = window.showMessage;
        window.showConfirm = function (t, m, ok) { try { ok && ok(); } catch (e) { throw e; } };
        window.showToast = function () {}; window.showMessage = function () {};
        try { deleteTransaction(id); }
        finally { window.showConfirm = sc; window.showToast = st; window.showMessage = sm; }
        return !(D().getTransactions() || []).some(function (t) { return t.id == id; });
    }
    function wrapSave(name, kind) {
        var o = window[name]; if (typeof o !== 'function' || o.__apx2123) return;
        var w = function () {
            if (!ED || ED.kind !== kind) return o.apply(this, arguments);
            var ed = ED, before = snap(), old = (D().getTransactions() || []).filter(function (t) { return t.id == ed.id; })[0];
            if (!old) { ED = null; title(false, kind); return o.apply(this, arguments); }
            var tx = null;
            try {
                if (!silentDelete(ed.id)) throw new Error('reverse_failed');
                tx = o.apply(this, arguments);
            } catch (e) { tx = null; try { console.warn('apx ret edit save', e); } catch (_) {} }
            if (!tx) { restore(before); try { (kind === 'sale' ? loadSalesReturnsList : loadPurchaseReturnsList)(); } catch (e) {} return null; }
            try {
                // همان نمبرِ بل و زمانِ ساختِ قبلی بماند
                var all = D().getTransactions() || [], nt = all.filter(function (t) { return t.id == tx.id; })[0];
                if (nt && ed.createdAt) { nt.createdAt = ed.createdAt; nt.editedAt = new Date().toISOString(); localStorage.setItem('transactions', JSON.stringify(all)); }
                if (typeof addChangelog === 'function') addChangelog('ویرایش', 'برگشت', nt || tx, 'ویرایشِ برگشت ' + (ed.bill || ''));
            } catch (e) {}
            ED = null; title(false, kind);
            try { (kind === 'sale' ? loadSalesReturnsList : loadPurchaseReturnsList)(); } catch (e) {}
            try { if (typeof loadDashboard === 'function') loadDashboard(); if (typeof instantUpdateAll === 'function') instantUpdateAll(); if (typeof refreshOpenReport === 'function') refreshOpenReport(); } catch (e) {}
            try { window.dispatchEvent(new Event('jouya-data-change')); } catch (e) {}
            return tx;
        };
        w.__apx2123 = true; window[name] = w;
    }
    function wrapOpen(name, kind) {   // فورمِ تازه (نه ویرایش) → حالتِ ویرایش پاک شود
        var o = window[name]; if (typeof o !== 'function' || o.__apx2123) return;
        var w = function () { ED = null; title(false, kind); return o.apply(this, arguments); };
        w.__apx2123 = true; window[name] = w;
    }
    function hook() {
        if (typeof window.editTransaction !== 'function' || typeof window.saveSaleReturn !== 'function' || typeof window.showSaleReturnForm !== 'function') return false;
        wrapOpen('showSaleReturnForm', 'sale'); wrapOpen('showPurchaseReturnForm', 'purchase');
        wrapOpen('goBackFromSaleReturn', 'sale'); wrapOpen('goBackFromPurchaseReturn', 'purchase');
        wrapSave('saveSaleReturn', 'sale'); wrapSave('savePurchaseReturn', 'purchase');
        var oe = window.editTransaction;
        if (!oe.__apx2123) {
            var we = function (id) {
                try {
                    var tx = (D().getTransactions() || []).filter(function (t) { return t.id == id; })[0];
                    if (tx && tx.type === 'برگشت' && (tx.items || []).length) {
                        var sale = tx.returnType !== 'خرید';
                        var sf = sale ? window.showSaleReturnForm : window.showPurchaseReturnForm;
                        if (typeof sf === 'function') {
                            var o2 = sf.__apx2123 ? null : null;   // wrapOpen ED را پاک می‌کند؛ openEdit بعد از آن ED را می‌گذارد
                            openEdit(tx); return;
                        }
                    }
                } catch (e) {}
                return oe.apply(this, arguments);
            };
            we.__apx2123 = true; window.editTransaction = we;
        }
        return true;
    }
    if (!hook()) { var n = 0, t = setInterval(function () { if (hook() || ++n > 80) clearInterval(t); }, 300); }
    window.__apxRetEdit = { state: function () { return ED; } };
})();
// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.23) ظاهر
//   ۱) منوی سه‌نقطه در موبایل/وبِ موبایل (مثلاً شرکا و مضاربت با ۱۲ عملیه): روی نوارِ پایین می‌آید،
//      هرگز زیرِ آن پنهان نمی‌شود و اگر جا کم بود داخلِ خودش اسکرول می‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apex2123ui) return;
    window.__apex2123ui = true;
    var M = 'body .person-row-menu:is(.open,.show):not(#_m):not(#_n)';
    var css = [
        '@media (max-width:768px){' +
            M + '{z-index:100050 !important;bottom:var(--apx-bnav-h,0px) !important;max-height:calc(100vh - var(--apx-bnav-h,0px) - 64px) !important;max-height:calc(100dvh - var(--apx-bnav-h,0px) - 64px) !important;overflow-y:auto !important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;' +
                'padding-bottom:calc(10px + env(safe-area-inset-bottom)) !important;box-sizing:border-box !important;}' +
            M + ' > button{flex-shrink:0 !important;}' +
        '}'
    ].join('\n');
    // ارتفاعِ نوارِ پایین (منو بالای آن باز شود، نه زیرِ آن)
    function navH() {
        try {
            var n = document.querySelector('.bottom-nav'), h = 0;
            if (n && getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden') { var r = n.getBoundingClientRect(); if (r.bottom >= innerHeight - 2) h = Math.round(r.height); }
            document.documentElement.style.setProperty('--apx-bnav-h', h + 'px');
        } catch (e) {}
    }
    navH(); window.addEventListener('resize', navH);
    document.addEventListener('click', function () { setTimeout(navH, 0); }, true);
    // ۲) فیلترِ فعال (کتگوری/وضعیت/نوع/جستجو) با «مرتب‌سازی» یا تغییرِ زندهٔ داده‌ها از بین نرود
    var FL = {
        loadProductsList: { k: 'products', sel: ['filter-product-category', 'filter-stock-status'], q: 'global-search-products' },
        loadPersonsList: { k: 'persons', sel: ['filter-person-type', 'filter-person-balance'], q: 'global-search-persons' }
    };
    var busy = false;
    function active(c) {
        var on = c.sel.some(function (id) { var e = document.getElementById(id); return e && e.value && e.value !== 'all'; });
        var q = document.getElementById(c.q); return on || !!(q && String(q.value || '').trim());
    }
    function wrapList() {
        var done = 0;
        Object.keys(FL).forEach(function (n) {
            var o = window[n], c = FL[n];
            if (typeof o !== 'function') return;
            if (o.__apx2123f) { done++; return; }
            var w = function () {
                if (!arguments.length && !busy && typeof applyAdvancedFilter === 'function' && active(c)) {
                    busy = true;
                    try { applyAdvancedFilter(c.k); return; } catch (e) { } finally { busy = false; }
                }
                return o.apply(this, arguments);
            };
            w.__apx2123f = true; window[n] = w; done++;
        });
        return done === 2;
    }
    if (!wrapList()) { var nw = 0, tw = setInterval(function () { if (wrapList() || ++nw > 80) clearInterval(tw); }, 300); }

    try { var st = document.createElement('style'); st.id = 'apx-2123-ui'; st.textContent = css; (document.head || document.documentElement).appendChild(st); } catch (e) {}
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (2.1.33) مصارفات: خلاصهٔ آماری بالای فیلتر — مثلِ «جمع ورود/خروج» در معاملاتِ خزانه.
//  از همان ردیف‌هایی ساخته می‌شود که فعلاً نمایش داده می‌شوند (فیلترِ کتگوری/تاریخ و جستجو)؛
//  به تفکیکِ ارز (تعداد، مجموع، بیشترین) و به تفکیکِ کتگوری. فقط نمایش است.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexExpStats) return;
    window.__apexExpStats = true;
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function fmtN(n) { n = Math.round((+n || 0) * 100) / 100; try { if (typeof formatNumber === 'function') return formatNumber(n); } catch (e) {} return String(n); }
    function curName(c) { try { return (typeof getCurrencyLabel === 'function') ? getCurrencyLabel(c) : c; } catch (e) { return c; } }
    var css = document.createElement('style');
    css.textContent =
        '#apx-expstats{display:flex;flex-direction:column;gap:8px;margin:6px 0 10px;}' +
        '#apx-expstats .apx-esh{font-size:12px;font-weight:800;color:var(--text-muted,#64748b);display:flex;justify-content:space-between;gap:8px;}' +
        '#apx-expstats .apx-ecs{border:1px solid var(--border-color,#cbd5e1);border-radius:14px;overflow:hidden;}' +
        '#apx-expstats .apx-ecs .apx-el{display:grid;grid-template-columns:22% 18% 32% 28%;align-items:center;text-align:center;padding:8px 2px;font-size:14px;color:var(--text-main,#0f172a);}' +
        '#apx-expstats .apx-ecs .apx-el + .apx-el{border-top:1px solid var(--border-color,#e2e8f0);}' +
        '#apx-expstats .apx-ecs .apx-el.apx-eh{color:var(--text-muted,#64748b);background:var(--apx-tint,rgba(148,163,184,.12));font-size:12px;padding:6px 2px;}' +
        '#apx-expstats .apx-ecs .apx-el b{direction:ltr;}#apx-expstats .apx-ecs .apx-el b.apx-eo{color:#ef4444;}' +
        '#apx-expstats .apx-ecats{display:flex;flex-wrap:wrap;gap:6px;}' +
        '#apx-expstats .apx-ecat{border:1px solid var(--border-color,#cbd5e1);border-radius:999px;padding:4px 10px;font-size:12px;display:inline-flex;gap:6px;align-items:center;background:var(--card-bg,transparent);color:var(--text-main,#0f172a);cursor:pointer;}' +
        '#apx-expstats .apx-ecat b{direction:ltr;color:#ef4444;}#apx-expstats .apx-ecat.on{border-color:#f97316;box-shadow:0 0 0 1px #f97316 inset;}' +
        'body.dark-mode #apx-expstats .apx-ecs .apx-el{color:#F2F1EC;}body.dark-mode #apx-expstats .apx-ecat{color:#F2F1EC;}';
    (document.head || document.documentElement).appendChild(css);
    function host() {
        var sec = $('expenses'); if (!sec) return null;
        var box = $('apx-expstats');
        if (!box) {
            box = document.createElement('div'); box.id = 'apx-expstats';
            var anchor = $('sort-menu-expenses-page') || sec.querySelector('.table-container');
            if (!anchor || !anchor.parentNode) return null;
            anchor.parentNode.insertBefore(box, anchor);
            box.addEventListener('click', function (e) {
                var c = e.target.closest && e.target.closest('[data-ecat]'); if (!c) return;
                var sel = $('filter-expense-category'); if (!sel) return;
                var v = c.getAttribute('data-ecat');
                var has = Array.prototype.some.call(sel.options, function (o) { return o.value === v; });
                if (!has) { var o = document.createElement('option'); o.value = v; o.textContent = v; sel.appendChild(o); }
                sel.value = (sel.value === v) ? 'all' : v;
                try { if (typeof filterExpenses === 'function') filterExpenses(); } catch (x) {}
                paint();
            });
        }
        return box;
    }
    var _catObs = null;
    function syncCats() {
        var sel = $('filter-expense-category'); if (!sel) return;
        // فهرست با هر بارگذاریِ مصارف از نو ساخته می‌شود؛ همان لحظه برچسب و کتگوری‌ها دوباره هماهنگ شوند
        if (_catObs !== sel) { _catObs = sel; try { new MutationObserver(function () { try { syncCats(); } catch (e) {} }).observe(sel, { childList: true }); } catch (e) {} }
        var have = {}; Array.prototype.forEach.call(sel.options, function (o) { have[o.value] = 1; });
        var found = {}, list = [];
        Array.prototype.forEach.call(document.querySelectorAll('#expenses-table tbody tr.product-card-row'), function (r) {
            var k = r.dataset.category; if (k && !found[k]) { found[k] = 1; list.push(k); }
        });
        list.sort(function (a, b) { return a.localeCompare(b, 'fa'); }).forEach(function (k) {
            if (have[k]) return; var o = document.createElement('option'); o.value = k; o.textContent = k; sel.appendChild(o); have[k] = 1;
        });
        if (sel.options[0] && sel.options[0].value === 'all' && sel.options[0].text !== 'همه کتگوری‌ها') sel.options[0].text = 'همه کتگوری‌ها';
    }
    var _sig = '';
    function paint() {
        var box = host(); if (!box) return;
        var rows = document.querySelectorAll('#expenses-table tbody tr.product-card-row');
        var byCur = {}, byCat = {}, order = [], n = 0, base = '';
        try { base = (typeof _baseCur === 'function') ? _baseCur() : 'AFN'; } catch (e) { base = 'AFN'; }
        Array.prototype.forEach.call(rows, function (r) {
            if (r.style.display === 'none') return;
            var a = parseFloat(r.dataset.amount) || 0, c = r.dataset.cur || base, k = r.dataset.category || 'بدونِ کتگوری';
            n++;
            if (!byCur[c]) { byCur[c] = { n: 0, s: 0, mx: 0 }; order.push(c); }
            byCur[c].n++; byCur[c].s += a; if (a > byCur[c].mx) byCur[c].mx = a;
            byCat[k] = byCat[k] || {}; byCat[k][c] = (byCat[k][c] || 0) + a;
        });
        order.sort(function (x, y) { return x === base ? -1 : y === base ? 1 : (x < y ? -1 : 1); });
        var sel = ($('filter-expense-category') || {}).value || 'all';
        var f = ($('filter-expense-from') || {}).value || '', t = ($('filter-expense-to') || {}).value || '';
        var sig = n + '|' + JSON.stringify(byCur) + '|' + JSON.stringify(byCat) + '|' + sel + f + t;
        if (sig === _sig && box.innerHTML) return; _sig = sig;
        var scope = [sel !== 'all' ? 'کتگوری: ' + sel : '', f ? 'از ' + f : '', t ? 'تا ' + t : ''].filter(Boolean).join(' · ') || 'همه';
        var h = '<div class="apx-esh"><span><i class="fas fa-chart-simple"></i> خلاصهٔ مصارف</span><span>' + esc(scope) + ' · ' + fmtN(n) + ' مورد</span></div>';
        h += '<div class="apx-ecs"><div class="apx-el apx-eh"><span>ارز</span><span>تعداد</span><span>مجموع مصارف</span><span>بیشترین</span></div>' +
            (order.length ? order.map(function (c) { var v = byCur[c]; return '<div class="apx-el"><b style="direction:rtl">' + esc(curName(c)) + '</b><b>' + fmtN(v.n) + '</b><b class="apx-eo">' + fmtN(v.s) + '</b><b>' + fmtN(v.mx) + '</b></div>'; }).join('')
                : '<div class="apx-el"><span style="grid-column:1/-1;color:var(--text-muted,#64748b);font-size:12px;">مصرفی با این فیلتر نیست</span></div>') + '</div>';
        var cats = Object.keys(byCat).sort(function (x, y) {
            var sx = 0, sy = 0; Object.keys(byCat[x]).forEach(function (c) { sx += byCat[x][c]; }); Object.keys(byCat[y]).forEach(function (c) { sy += byCat[y][c]; }); return sy - sx;
        });
        // (2.1.36) کتگوری‌ها دیگر به‌صورتِ دکمه‌های پراگنده نمی‌آیند؛ همه در فیلترِ «همه کتگوری‌ها»
        //  کنارِ «جدیدترین» جمع می‌شوند (کتگوری‌هایی که در داده هست ولی در فهرست نیست اضافه می‌شود).
        syncCats();
        box.innerHTML = h;
    }
    var tm = 0;
    function later() { if (tm) return; tm = setTimeout(function () { tm = 0; try { paint(); } catch (e) {} }, 60); }
    function hook() {
        var tb = document.querySelector('#expenses-table tbody');
        if (!tb || tb.__apxStat) return !!tb;
        tb.__apxStat = true;
        try { new MutationObserver(later).observe(tb, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] }); } catch (e) {}
        ['filter-expense-category', 'filter-expense-from', 'filter-expense-to', 'global-search-expenses-page'].forEach(function (id) {
            var el = $(id); if (el) { el.addEventListener('change', later); el.addEventListener('input', later); el.addEventListener('keyup', later); }
        });
        later();
        return true;
    }
    function boot() { if (!hook()) { var i = 0, t2 = setInterval(function () { if (hook() || ++i > 80) clearInterval(t2); }, 500); } }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
    window.addEventListener('jouya-data-change', later);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (2.1.34) فورمِ ثبتِ جنس/ذخیره: انتخابِ ارز داخلِ خودِ فیلدهای قیمت (خرید، فروش، فروشِ دوم)
//  — مثلِ فورمِ تبادلِ ارز. فقط رابطِ کاربری است: برای هر نوعِ قیمت یک فیلد با فهرستِ ارزهای سیستم
//  نمایش داده می‌شود و عدد در همان فیلدِ قدیمیِ همان ارز (ارزِ پایه یا ردیفِ ارزِ دیگر) نوشته می‌شود؛
//  ذخیره، خواندن و همهٔ محاسبه‌ها همان قبلی است. قیمت‌های چند ارز هم‌زمان محفوظ می‌مانند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (typeof document === 'undefined' || window.__apxPriceCur) return; window.__apxPriceCur = true;
    var GROUPS = [
        { k: 'buy', base: 'product-purchase-price-afn', x: 'product-purchase-price-x-', cell: 'product-main-cell', icon: 'fa-money-bill', ph: 'قیمت خرید' },
        { k: 'buy2', base: 'product-secondary-purchase-price-afn', x: 'product-secondary-purchase-price-x-', cell: 'product-sec-cell', icon: 'fa-money-bill', ph: 'قیمت خرید (واحد فرعی)' },
        { k: 'sell', base: 'product-sale-price-afn', x: 'product-sale-price-x-', cell: 'product-main-cell', icon: 'fa-money-bill', ph: 'قیمت فروش' },
        { k: 'sell2u', base: 'product-secondary-sale-price-afn', x: 'product-secondary-sale-price-x-', cell: 'product-sec-cell', icon: 'fa-money-bill', ph: 'قیمت فروش (واحد فرعی)' },
        { k: 'p2', base: 'product-sale-price2-base', x: 'product-sale-price2-x-', cell: 'apx-p2-cell', icon: 'fa-tags', ph: 'قیمت فروش دوم' }
    ];
    var CUR = {}, wasActive = false;
    function $(id) { return document.getElementById(id); }
    function base() { try { return (typeof _baseCur === 'function') ? _baseCur() : 'AFN'; } catch (e) { return 'AFN'; } }
    function curs() {
        var b = base(), out = [{ code: b }];
        try { if (typeof CurrencySystem !== 'undefined' && CurrencySystem.getCurrencies) CurrencySystem.getCurrencies().forEach(function (c) { if (c && c.code && c.code !== b) out.push({ code: c.code }); }); } catch (e) {}
        return out;
    }
    function nameOf(code) {
        try { var c = (typeof CurrencySystem !== 'undefined' && CurrencySystem.getCurrency) ? CurrencySystem.getCurrency(code) : null; if (c && (c.nameLocal || c.name)) return c.nameLocal || c.name; } catch (e) {}
        return code;
    }
    function real(g, code, create) {
        if (code === base()) return $(g.base);
        var el = $(g.x + code);
        if (!el && create && typeof _renderExtraCurrencyPriceRows === 'function' && typeof _mcActiveCurrencyCodes !== 'undefined') {
            // ردیفِ همان ارز را بساز (مقدارهای ردیف‌های موجود حفظ می‌شود)
            var keep = {};
            document.querySelectorAll('#productForm .mc-price-row input').forEach(function (i) { if (i.id) keep[i.id] = i.value; });
            if (_mcActiveCurrencyCodes.indexOf(code) === -1) _mcActiveCurrencyCodes.push(code);
            _renderExtraCurrencyPriceRows();
            Object.keys(keep).forEach(function (id) { var i = $(id); if (i) i.value = keep[id]; });
            el = $(g.x + code);
        }
        return el;
    }
    function fire(el) { try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} }
    function proxyOf(g) { return document.querySelector('#productForm [data-apx-pcx="' + g.k + '"]'); }
    function build() {
        var form = $('productForm'); if (!form) return false;
        var made = false;
        GROUPS.forEach(function (g) {
            var b = $(g.base); if (!b) return;
            var cell = b.closest('.bill-field'); if (!cell) return;
            if (proxyOf(g)) return;
            var p = document.createElement('div');
            p.className = 'bill-field bill-field-icononly apx-pcx ' + g.cell;
            p.setAttribute('data-apx-pcx', g.k);
            p.innerHTML = '<i class="fas ' + g.icon + ' bill-field-icon"></i>' +
                '<input type="number" step="any" inputmode="decimal" class="apx-pcx-in" autocomplete="off">' +
                '<span class="apx-pcx-sep"></span><label class="apx-pcx-cw"><select class="apx-pcx-cur" aria-label="ارز"></select><i class="fas fa-chevron-down"></i></label>';
            cell.parentNode.insertBefore(p, cell);
            cell.classList.add('apx-pcx-hid');
            var inp = p.querySelector('input'), sel = p.querySelector('select');
            inp.addEventListener('input', function () {
                var r = real(g, CUR[g.k] || base(), true); if (!r) return;
                r.value = inp.value; fire(r);
                setTimeout(sync, 0);
            });
            sel.addEventListener('change', function () {
                CUR[g.k] = sel.value;
                var r = real(g, sel.value, true);
                inp.value = r ? r.value : '';
                label(g, p);
            });
            made = true;
        });
        return made;
    }
    function label(g, p) {
        var c = CUR[g.k] || base();
        var inp = p.querySelector('input'); if (inp) inp.placeholder = g.ph + ' (' + nameOf(c) + ')';
    }
    function fillOpts(p, g) {
        var sel = p.querySelector('select'), list = curs(), sig = list.map(function (c) { return c.code; }).join(',');
        if (sel.getAttribute('data-sig') !== sig) {
            sel.innerHTML = list.map(function (c) { return '<option value="' + c.code + '">' + c.code + '</option>'; }).join('');
            sel.setAttribute('data-sig', sig);
        }
        if (sel.value !== (CUR[g.k] || base())) sel.value = CUR[g.k] || base();
    }
    function pickDefault(g) {
        var b = $(g.base);
        if (b && b.value !== '' && parseFloat(b.value)) return base();
        var list = curs();
        for (var i = 1; i < list.length; i++) { var r = $(g.x + list[i].code); if (r && r.value !== '' && parseFloat(r.value)) return list[i].code; }
        return base();
    }
    function sync(reset) {
        GROUPS.forEach(function (g) {
            var p = proxyOf(g); if (!p) return;
            if (reset || !CUR[g.k] || curs().every(function (c) { return c.code !== CUR[g.k]; })) CUR[g.k] = pickDefault(g);
            fillOpts(p, g); label(g, p);
            var inp = p.querySelector('input');
            if (document.activeElement === inp) return;
            var r = real(g, CUR[g.k], false), v = r ? r.value : '';
            if (inp.value !== v) inp.value = v;
        });
    }
    function tick() {
        var sec = $('product-form'), active = !!(sec && sec.classList.contains('active'));
        if (!active) { wasActive = false; return; }
        build();
        sync(!wasActive);
        wasActive = true;
    }
    var css = document.createElement('style');
    css.textContent =
        '#productForm .apx-pcx-hid,#productForm .mc-price-row,#productForm .mc-add-cur-wrap{display:none !important;}' +
        '#productForm .apx-pcx{position:relative;}' +
        '#productForm .apx-pcx .apx-pcx-in{flex:1;min-width:0;}' +
        '#productForm .apx-pcx .apx-pcx-sep{width:1px;align-self:stretch;margin:8px 6px;background:currentColor;opacity:.22;}' +
        '#productForm .apx-pcx{align-items:center;}#productForm .apx-pcx .apx-pcx-cw{position:relative;display:inline-flex;align-items:center;align-self:center;height:100%;gap:6px;padding:0 4px 0 2px;cursor:pointer;flex:0 0 auto;}' +
        '#productForm .apx-pcx .apx-pcx-cur{appearance:none;-webkit-appearance:none;border:0 !important;background:transparent !important;box-shadow:none !important;font:inherit;font-weight:800;font-size:.95rem;padding:0 2px !important;margin:0;color:inherit;cursor:pointer;width:auto;min-width:3.2em;direction:ltr;text-align:center;outline:none;}' +
        '#productForm .apx-pcx .apx-pcx-cw i{font-size:.72rem;opacity:.6;pointer-events:none;}';
    (document.head || document.documentElement).appendChild(css);
    setInterval(function () { try { tick(); } catch (e) {} }, 400);
    document.addEventListener('input', function (e) {
        if (e.target && e.target.closest && e.target.closest('#productForm') && !(e.target.classList && e.target.classList.contains('apx-pcx-in'))) setTimeout(function () { try { sync(false); } catch (x) {} }, 0);
    }, true);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (2.1.34) عدد با بیش از دو رقمِ اعشار در همهٔ فیلدهای عددی پذیرفته شود (مثلاً قیمتِ ۱٫۱۹۶ یا ثقلِ ۰٫۷۲۵).
//  مرورگر فیلدهایی را که step="0.01" دارند با «Please enter a valid value» رد می‌کرد؛ پیش از ثبت، step به any
//  تبدیل می‌شود. فقط اعتبارسنجیِ مرورگر است؛ خواندن و ذخیرهٔ عدد همان قبلی است.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apxStepAny) return; window.__apxStepAny = true;
    function fix(root) {
        try { (root || document).querySelectorAll('input[type="number"]:not([step="any"])').forEach(function (i) { var s = i.getAttribute('step'); if (!s || /^0?\.\d+$|^0?\.0*1$/.test(s) || parseFloat(s) < 1) i.setAttribute('step', 'any'); }); } catch (e) {}
    }
    function onEv(e) { var t = e.target; var f = t && t.closest ? (t.closest('form') || t.closest('section')) : null; fix(f || document); }
    document.addEventListener('focusin', onEv, true);
    document.addEventListener('pointerdown', onEv, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter') onEv(e); }, true);
    document.addEventListener('invalid', function (e) { var t = e.target; if (t && t.type === 'number' && t.validity && t.validity.stepMismatch) { t.setAttribute('step', 'any'); } }, true);
    setTimeout(function () { fix(document); }, 1500);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (2.1.34) صفحهٔ «تعریف نقش و دسترسی» در حالتِ تاریک با پالتِ خودِ برنامه (نه سرمه‌ای):
//  سرِ بخش‌ها مثلِ سرِ جدول‌ها، فیلدها بدونِ زمینهٔ اضافه، دکمهٔ تأیید نارنجیِ برنامه. فقط ظاهر.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apxRoleDark) return; window.__apxRoleDark = true;
    var st = document.createElement('style');
    st.textContent =
        'body.dark-mode .apr-head{background:#292927!important;color:#F2F1EC!important;}' +
        'body.dark-mode .apr-head .apr-count{background:rgba(255,255,255,.08);color:#A3A29A;}' +
        'body.dark-mode .apr-sec,body.dark-mode .apr-cred,body.dark-mode .apr-sum,body.dark-mode .apr-link,body.dark-mode .apr-empty,body.dark-mode .apr-foot{background:#1F201D!important;border-color:#34352F!important;}' +
        'body.dark-mode .apr-search,body.dark-mode .apr-search input,body.dark-mode .apr-f,body.dark-mode .apr-f input{background:transparent!important;}' +
        'body.dark-mode .apr-search,body.dark-mode .apr-f{border-color:#34352F!important;}' +
        'body.dark-mode .apr-perm{border-color:#34352F;}body.dark-mode .apr-perm:nth-child(even){background:transparent;}' +
        'body.dark-mode .apr-tools{background:transparent;border-color:#34352F;}body.dark-mode .apr-tools button{background:transparent;border-color:#34352F;color:#F2F1EC;}' +
        'body.dark-mode .apr-seg{background:#292927;}body.dark-mode .apr-seg button{color:#A3A29A;}' +
        'body.dark-mode .apr-seg button.active{background:#FF852F;color:#11120F;}' +
        'body.dark-mode .apr-seg button.active[data-value="0"]{background:#42433D;color:#F2F1EC;box-shadow:none;}' +
        'body.dark-mode .apr-foot .apr-ok{background:#FF852F;color:#11120F;}body.dark-mode .apr-foot .apr-no{background:#292927;color:#F2F1EC;}' +
        'body.dark-mode .apr-f>i,body.dark-mode .apr-eye,body.dark-mode .apr-cap,body.dark-mode .apr-stat b,body.dark-mode .apr-link .apr-ic,body.dark-mode .apr-intro .apr-ic{color:#FF852F!important;}' +
        'body.dark-mode .apr-link .apr-ic,body.dark-mode .apr-intro .apr-ic{background:#292927;}' +
        '.apr-perm:nth-child(even){background:transparent;}';
    (document.head || document.documentElement).appendChild(st);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (2.1.34) سرعت روی دستگاه‌های ضعیف: ردیف‌های فهرست‌های بلند که بیرون از صفحه‌اند رسم نمی‌شوند
//  (content-visibility) تا وقتی به آن‌ها اسکرول شود. همهٔ ردیف‌ها در صفحه می‌مانند؛ پس جست‌وجو،
//  فیلتر، جمع‌ها و چاپ دقیقاً مثلِ قبل کار می‌کنند. فقط رسمِ صفحه سبک‌تر می‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apxCV) return; window.__apxCV = true;
    try { if (!(window.CSS && CSS.supports && CSS.supports('content-visibility', 'auto'))) return; } catch (e) { return; }
    var st = document.createElement('style');
    st.textContent = '@media screen{' +
        '.apx-lsec tbody>tr.sales-card-row,.apx-dledger tbody>tr{content-visibility:auto;contain-intrinsic-size:auto 76px;}' +
        '}';
    (document.head || document.documentElement).appendChild(st);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (2.1.35) منوی سه‌نقطهٔ ردیف‌ها (کارمندان، مصارف، اشخاص، …) در موبایل و اندروید درست باز شود.
//  علت: ردیفِ دارای «رندرِ سبک» (content-visibility/contain) یا بزرگ‌نمایی (transform) جای منوی
//  «شیتِ پایین» را به خودِ ردیف محدود می‌کرد و منو بالای صفحه زیرِ سرِ بخش پنهان می‌شد.
//  فقط تا وقتی منوی همان ردیف باز است این محدودیت برداشته می‌شود؛ گزینه‌ها همان قبلی‌اند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apxRowMenuFix) return; window.__apxRowMenuFix = true;
    var st = document.createElement('style');
    st.textContent =
        'tr.apx-mopen,tr:has(.person-row-menu.open){content-visibility:visible!important;contain:none!important;transform:none!important;position:relative;z-index:100000!important;}' +
        'tr.apx-mopen .product-card,tr.apx-mopen .person-card,tr.apx-mopen .sales-card,tr.apx-mopen td,' +
        'tr:has(.person-row-menu.open) .product-card,tr:has(.person-row-menu.open) td{transform:none!important;contain:none!important;content-visibility:visible!important;filter:none!important;}';
    (document.head || document.documentElement).appendChild(st);
    function sync() {
        try {
            var on = document.querySelectorAll('.person-row-menu.open'), keep = [];
            for (var i = 0; i < on.length; i++) { var tr = on[i].closest('tr'); if (tr) { tr.classList.add('apx-mopen'); keep.push(tr); } }
            var was = document.querySelectorAll('tr.apx-mopen');
            for (var j = 0; j < was.length; j++) if (keep.indexOf(was[j]) === -1) was[j].classList.remove('apx-mopen');
        } catch (e) {}
    }
    function wrap() {
        var f = window.togglePersonRowMenu;
        if (typeof f !== 'function' || f.__apxMenuFix) return;
        var w = function () { var r = f.apply(this, arguments); sync(); return r; };
        w.__apxMenuFix = true;
        window.togglePersonRowMenu = w;
    }
    wrap(); var n = 0, iv = setInterval(function () { wrap(); if (++n > 40) clearInterval(iv); }, 300);
    document.addEventListener('click', function () { setTimeout(sync, 0); }, true);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (2.1.35) «تخفیف»، «هزینهٔ حمل و نقل / مصرف انتقال» و «ضایعات» در بل‌ها — در موبایل و اپِ اندروید
//  به‌شکلِ یک پنجرهٔ کوچکِ وسطِ صفحه باز می‌شوند (سرخط، فیلدِ بزرگ با واحد، انتخابِ نوع به‌شکلِ
//  دکمه‌های کنارِهم، نتیجه، «پاک کردن» و «تطبیق»). همان فیلدها و همان توابعِ قبلی استفاده می‌شوند؛
//  فقط ظاهر عوض شده است. در دسکتاپ مثلِ قبل.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apxBillDlg) return; window.__apxBillDlg = true;
    var IDS = ['sales-discount-panel', 'purchase-discount-panel', 'purchase-shipping-panel', 'sales-transport-panel', 'sales-wastage-panel'];
    function $(id) { return document.getElementById(id); }
    function isMobile() {
        try { if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return true; } catch (e) {}
        return !!(window.matchMedia && window.matchMedia('(max-width: 760px)').matches);
    }
    function kindOf(id) { return /discount/.test(id) ? 'disc' : (/wastage/.test(id) ? 'waste' : 'ship'); }
    function isP(id) { return id.indexOf('purchase') === 0; }
    function curName(id) {
        var s = $(isP(id) ? 'purchase-currency' : 'sales-currency');
        var t = s && s.options && s.selectedIndex >= 0 ? s.options[s.selectedIndex].textContent : '';
        t = String(t || '').replace(/\s*\(.*\)\s*/, '').trim();
        return t || 'افغانی';
    }
    function input(p) { return p.querySelector('input[type="number"], .bill-disc-field'); }
    function fire(el, ev) { try { el.dispatchEvent(new Event(ev, { bubbles: true })); } catch (e) {} }
    function title(p) {
        var b = p.parentElement && p.parentElement.querySelector('.bill-pill');
        var k = kindOf(p.id);
        if (k === 'disc') return { t: 'تخفیف بل', i: 'fa-percent' };
        if (k === 'waste') return { t: 'ضایعات', i: 'fa-recycle' };
        var t = (b && (b.textContent || '').trim()) || 'هزینهٔ حمل و نقل';
        if (/حمل/.test(t)) t = 'هزینهٔ حمل و نقل';
        return { t: t, i: (b && b.querySelector('i') && /truck-fast/.test(b.querySelector('i').className)) ? 'fa-truck-fast' : 'fa-truck' };
    }
    function unit(p) {
        var k = kindOf(p.id);
        if (k === 'waste') return '٪';
        if (k === 'disc') { var r = p.querySelector('input[type=radio][value="percent"]'); if (r && r.checked) return '٪'; }
        return curName(p.id);
    }
    function result(p) {
        var k = kindOf(p.id), cur = curName(p.id);
        if (k === 'disc') { var s = $(isP(p.id) ? 'purchase-total-discount' : 'sales-total-discount'); return (s ? s.textContent.trim() : '0') + ' ' + cur; }
        if (k === 'waste') { var w = $('sales-total-wastage'); return (w ? w.textContent.trim() : '0'); }
        var i = input(p); var v = i ? (parseFloat(String(i.value || '0').replace(/[^\d.\-]/g, '')) || 0) : 0;
        try { if (typeof formatNumber === 'function') return formatNumber(v) + ' ' + cur; } catch (e) {}
        return v.toLocaleString('en-US') + ' ' + cur;
    }
    function enhance(p) {
        if (p.__apxDlg) return; p.__apxDlg = true;
        var tt = title(p), k = kindOf(p.id);
        var head = document.createElement('div'); head.className = 'apx-bd-head';
        head.innerHTML = '<span class="apx-bd-ttl"><i class="fas ' + tt.i + '"></i> ' + tt.t + '</span><button type="button" class="apx-bd-x" aria-label="بستن"><i class="fas fa-times"></i></button>';
        p.insertBefore(head, p.firstChild);
        var inp = input(p);
        if (inp) {
            var wrap = document.createElement('div'); wrap.className = 'apx-bd-inrow';
            inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
            var u = document.createElement('span'); u.className = 'apx-bd-unit'; wrap.appendChild(u);
        }
        var labels = [].slice.call(p.querySelectorAll('label.discount-type-radio'));
        if (labels.length) {
            var seg = document.createElement('div'); seg.className = 'apx-bd-seg';
            if (k === 'ship' && p.querySelector('input[name="purchase-shipping-method"]')) {
                var cap = document.createElement('div'); cap.className = 'apx-bd-cap'; cap.textContent = 'تقسیم کرایه بر اساس';
                labels[0].parentNode.insertBefore(cap, labels[0]);
            }
            labels[0].parentNode.insertBefore(seg, labels[0]);
            labels.forEach(function (l) {
                var sp = l.querySelector('span'); if (sp && !sp.getAttribute('data-short')) sp.setAttribute('data-short', sp.textContent.replace(/^بر اساسِ?\s*/, '').replace(/\s*\(.*\)\s*$/, '').replace(/^درصد$/, 'فیصدی'));
                seg.appendChild(l);
            });
        }
        var foot = document.createElement('div'); foot.className = 'apx-bd-foot';
        foot.innerHTML = '<span class="apx-bd-res"></span><span class="apx-bd-btns"><button type="button" class="apx-bd-clr">پاک کردن</button><button type="button" class="apx-bd-ok">تطبیق</button></span>';
        p.appendChild(foot);
        head.querySelector('.apx-bd-x').addEventListener('click', function (e) { e.stopPropagation(); close(p); });
        foot.querySelector('.apx-bd-clr').addEventListener('click', function (e) {
            e.stopPropagation(); var i = input(p); if (i) { i.value = '0'; fire(i, 'input'); fire(i, 'change'); } refresh(p);
        });
        foot.querySelector('.apx-bd-ok').addEventListener('click', function (e) {
            e.stopPropagation(); var i = input(p); if (i) fire(i, 'change'); close(p);
        });
        p.addEventListener('input', function () { setTimeout(function () { refresh(p); }, 0); });
        p.addEventListener('change', function () { setTimeout(function () { refresh(p); }, 0); });
    }
    function refresh(p) {
        var u = p.querySelector('.apx-bd-unit'); if (u) u.textContent = unit(p);
        var r = p.querySelector('.apx-bd-res'); if (r) r.textContent = result(p);
        [].slice.call(p.querySelectorAll('label.discount-type-radio')).forEach(function (l) { var i = l.querySelector('input'); l.classList.toggle('apx-on', !!(i && i.checked)); });
    }
    // پس‌زمینه کنارِ خودِ پنجره ساخته می‌شود (هم‌لایه با آن) تا روی پنجره نیفتد
    function backdrop(show, p) {
        var bd = $('apx-bd-back');
        if (show) {
            if (bd && p && bd.nextSibling !== p) { bd.remove(); bd = null; }
            if (!bd) {
                bd = document.createElement('div'); bd.id = 'apx-bd-back';
                bd.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); IDS.forEach(function (id) { var q = $(id); if (q && q.classList.contains('open')) close(q); }); });
                if (p && p.parentNode) p.parentNode.insertBefore(bd, p); else document.body.appendChild(bd);
            }
        }
        if (!show && bd) bd.remove();
    }
    function close(p) { p.classList.remove('open'); }
    function onChange(p) {
        var open = p.classList.contains('open');
        if (open && isMobile()) {
            enhance(p); if (!p.classList.contains('apx-bdlg')) p.classList.add('apx-bdlg'); refresh(p); backdrop(true, p);
            var i = input(p); if (i) setTimeout(function () { try { i.focus(); i.select(); } catch (e) {} }, 60);
        } else {
            if (p.classList.contains('apx-bdlg')) p.classList.remove('apx-bdlg');
            var any = IDS.some(function (id) { var q = $(id); return q && q.classList.contains('apx-bdlg'); });
            if (!any) backdrop(false);
        }
    }
    var mo = new MutationObserver(function (list) { list.forEach(function (m) { if (m.target && m.target.id && IDS.indexOf(m.target.id) !== -1) onChange(m.target); }); });
    function bind() { IDS.forEach(function (id) { var p = $(id); if (p && !p.__apxObs) { p.__apxObs = true; mo.observe(p, { attributes: true, attributeFilter: ['class'] }); } }); }
    bind(); var n = 0, iv = setInterval(function () { bind(); if (++n > 30) clearInterval(iv); }, 500);
    // پنجره باز است و کاربر بیرون از آن (غیر از پس‌زمینه) کلیک کرد → همان رفتارِ قبلیِ برنامه
    var css = document.createElement('style');
    css.textContent =
        '#apx-bd-back{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:100190;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);}' +
        '.bill-discount-panel.apx-bdlg.open{position:fixed!important;left:50%!important;right:auto!important;top:50%!important;bottom:auto!important;transform:translate(-50%,-50%)!important;z-index:100200!important;' +
            'width:min(92vw,400px)!important;max-width:92vw!important;display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;align-items:stretch!important;gap:12px!important;' +
            'padding:16px!important;margin:0!important;border-radius:18px!important;background:#fff!important;border:1px solid #e2e8f0!important;box-shadow:0 24px 60px rgba(0,0,0,.28)!important;direction:rtl;}' +
        '.apx-bdlg .apx-bd-head,.apx-bdlg .apx-bd-foot,.apx-bdlg .apx-bd-inrow,.apx-bdlg .apx-bd-seg,.apx-bdlg .apx-bd-cap{display:flex!important;}' +
        '.bill-discount-panel:not(.apx-bdlg) .apx-bd-head,.bill-discount-panel:not(.apx-bdlg) .apx-bd-foot,.bill-discount-panel:not(.apx-bdlg) .apx-bd-unit,.bill-discount-panel:not(.apx-bdlg) .apx-bd-cap{display:none!important;}' +
        '.bill-discount-panel:not(.apx-bdlg) .apx-bd-inrow,.bill-discount-panel:not(.apx-bdlg) .apx-bd-seg{display:contents!important;}' +
        '.apx-bdlg .apx-bd-head{align-items:center;justify-content:space-between;}' +
        '.apx-bdlg .apx-bd-ttl{font-weight:800;font-size:1.05rem;color:#0f172a;display:flex;align-items:center;gap:8px;}' +
        '.apx-bdlg .apx-bd-ttl i{color:#FF852F;}' +
        '.apx-bdlg .apx-bd-x{width:34px;height:34px;border-radius:10px;border:none;background:#f1f5f9;color:#475569;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;}' +
        '.apx-bdlg .apx-bd-inrow{position:relative;align-items:center;border:1.5px solid #FF852F;border-radius:12px;background:transparent;padding:0 12px;height:50px;}' +
        '.apx-bdlg .apx-bd-inrow .bill-disc-field{flex:1;width:auto!important;min-width:0;height:46px!important;border:0!important;background:transparent!important;box-shadow:none!important;font-size:1.15rem!important;font-weight:800;padding:0!important;outline:none;color:inherit!important;text-align:right;}' +
        '.apx-bdlg .apx-bd-unit{flex:0 0 auto;color:#64748b;font-weight:700;font-size:.92rem;padding-inline-start:10px;}' +
        '.apx-bdlg .apx-bd-cap{font-size:.85rem;font-weight:700;color:#64748b;margin-bottom:-4px;}' +
        '.apx-bdlg .apx-bd-seg{gap:4px;padding:4px;border-radius:12px;background:#f1f5f9;}' +
        '.apx-bdlg .apx-bd-seg label.discount-type-radio{flex:1;margin:0!important;display:flex!important;align-items:center;justify-content:center;height:40px;border-radius:9px;cursor:pointer;position:relative;font-weight:800;font-size:.92rem;color:#475569;}' +
        '.apx-bdlg .apx-bd-seg label.discount-type-radio input{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px;}' +
        '.apx-bdlg .apx-bd-seg label.discount-type-radio span{font-size:0!important;}' +
        '.apx-bdlg .apx-bd-seg label.discount-type-radio span::after{content:attr(data-short);font-size:.92rem;}' +
        '.apx-bdlg .apx-bd-seg label.discount-type-radio.apx-on{background:#FF852F;color:#fff;box-shadow:0 4px 12px rgba(255,133,47,.35);}' +
        '.apx-bdlg .bill-disc-result{display:none!important;}' +
        '.apx-bdlg .apx-bd-foot{align-items:center;justify-content:space-between;gap:10px;}' +
        '.apx-bdlg .apx-bd-res{color:#FF852F;font-weight:800;font-size:.95rem;direction:rtl;}' +
        '.apx-bdlg .apx-bd-btns{display:flex;gap:8px;}' +
        '.apx-bdlg .apx-bd-clr{height:44px;padding:0 16px;border-radius:12px;border:none;background:#f1f5f9;color:#334155;font:inherit;font-weight:700;cursor:pointer;}' +
        '.apx-bdlg .apx-bd-ok{height:44px;padding:0 22px;border-radius:12px;border:none;background:#FF852F;color:#fff;font:inherit;font-weight:800;cursor:pointer;box-shadow:0 6px 16px rgba(255,133,47,.35);}' +
        'body.dark-mode .bill-discount-panel.apx-bdlg.open{background:#1F201D!important;border-color:#34352F!important;}' +
        'body.dark-mode .apx-bdlg .apx-bd-ttl{color:#F2F1EC;}' +
        'body.dark-mode .apx-bdlg .apx-bd-x,body.dark-mode .apx-bdlg .apx-bd-clr{background:#292927;color:#F2F1EC;}' +
        'body.dark-mode .apx-bdlg .apx-bd-seg{background:#292927;}' +
        'body.dark-mode .apx-bdlg .apx-bd-seg label.discount-type-radio{color:#A3A29A;}' +
        'body.dark-mode .apx-bdlg .apx-bd-seg label.discount-type-radio.apx-on{color:#11120F;}' +
        'body.dark-mode .apx-bdlg .apx-bd-ok{color:#11120F;}' +
        'body.dark-mode .apx-bdlg .apx-bd-unit,body.dark-mode .apx-bdlg .apx-bd-cap{color:#A3A29A;}' +
        'body.dark-mode .apx-bdlg .apx-bd-inrow .bill-disc-field{color:#F2F1EC!important;}' +
        'body .bill-discount-panel.bill-discount-inline.apx-bdlg .apx-bd-inrow .bill-disc-field,body.dark-mode .bill-discount-panel.bill-discount-inline.apx-bdlg .apx-bd-inrow .bill-disc-field{background:transparent!important;border:0!important;box-shadow:none!important;}' +
        '.apx-bdlg .apx-bd-seg label.discount-type-radio span{color:inherit!important;background:transparent!important;}' +
        '.apx-bdlg .apx-bd-seg label.discount-type-radio span::after{color:inherit;}';
    (document.head || document.documentElement).appendChild(css);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (2.1.35) حالتِ تاریک: لیستِ «آخرین خرید / آخرین فروش» زیرِ فیلدِ قیمت در بل‌ها، دکمهٔ ویرایشِ
//  کنارِ انتخابِ جنس و سرِ صفحه‌های کارمند با رنگ‌های خودِ برنامه (به‌جای زمینهٔ سفید). فقط ظاهر.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apxDarkPops) return; window.__apxDarkPops = true;
    var st = document.createElement('style');
    st.textContent =
        'body.dark-mode .apx-psug{background:#1F201D!important;border-color:#34352F!important;box-shadow:0 10px 28px rgba(0,0,0,.55)!important;}' +
        'body.dark-mode .apx-psug button{color:#F2F1EC!important;}' +
        'body.dark-mode .apx-psug button:hover,body.dark-mode .apx-psug button:focus{background:#292927!important;}' +
        'body.dark-mode .apx-psug .apx-psug-l{color:#A3A29A!important;}' +
        'body.dark-mode .apx-psug .apx-psug-v{color:#FF852F!important;}' +
        'body.dark-mode .apx-pick-edit{background:#292927!important;border-color:#34352F!important;color:#F2F1EC!important;}' +
        'body.dark-mode .apx-pick-edit:hover{background:#34352F!important;}' +
        'body.dark-mode .apb-hdr .list-header-filter{background:#1F201D!important;}' +
        'body.dark-mode .apb-hdr .list-header-filter > input[type=text]{background:#11120F!important;border-color:#34352F!important;color:#F2F1EC!important;}' +
        'body.dark-mode #_unitSwitcherDropdown{background:#1F201D!important;border-color:#34352F!important;box-shadow:0 10px 28px rgba(0,0,0,.55)!important;}' +
        'body.dark-mode #_unitSwitcherDropdown button{color:#F2F1EC!important;}body.dark-mode #_unitSwitcherDropdown button:hover{background:#292927!important;}' +
        'body.dark-mode #_unitSwitcherDropdown > div{background:#34352F!important;border-color:#34352F!important;}';
    (document.head || document.documentElement).appendChild(st);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (2.1.35) جستجوی مصارف: «مصارف حاجی یونس» همهٔ مصارفِ مرتبط با او را پیدا می‌کند — نامِ شخص،
//  عنوان، کتگوری، خزانه، یادداشت، تاریخ و مبلغ جستجو می‌شوند؛ کلمه‌ها جدا جدا (به هر ترتیب) و
//  کلمه‌های عمومی مثلِ «مصارف/مصرف» نادیده گرفته می‌شوند؛ ی/ك عربی و نیم‌فاصله یکسان حساب می‌شوند.
//  خلاصهٔ بالای لیست (جمعِ هر ارز و کتگوری) از ردیف‌های پیداشده ساخته می‌شود. داده‌ها دست نمی‌خورند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apxExpSearch) return; window.__apxExpSearch = true;
    var STOP = { 'مصارف': 1, 'مصرف': 1, 'مصارفات': 1, 'مصرفات': 1, 'هزینه': 1, 'هزینه‌ها': 1, 'هزینه‌های': 1, 'هزینههای': 1, 'های': 1, 'برای': 1, 'از': 1, 'به': 1, 'و': 1, 'ی': 1 };
    function norm(v) {
        return String(v == null ? '' : v)
            .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
            .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
            .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه').replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و')
            .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[\u200c\u200d\u200e\u200f]/g, '')
            .replace(/٫/g, '.').toLowerCase();
    }
    function personName(e, persons) {
        if (!e) return '';
        var n = e.personName || e.recipientName || e.paidTo || e.payee || '';
        if (!n && e.personId != null) { var p = persons[String(e.personId)]; if (p) n = p.name || ''; }
        return n;
    }
    window.searchExpensesList = function (q) {
        var raw = norm(String(q || '').trim());
        var rows = document.querySelectorAll('#expenses-table tbody tr.product-card-row');
        if (!raw) { rows.forEach(function (r) { r.style.display = ''; }); return; }
        var toks = raw.split(/\s+/).filter(Boolean), real = toks.filter(function (t) { return !STOP[t]; });
        if (!real.length) real = toks;
        var ex = [], ps = {};
        try { ex = db.getExpenses() || []; } catch (e) {}
        try { (db.getPersons() || []).forEach(function (p) { if (p && p.id != null) ps[String(p.id)] = p; }); } catch (e) {}
        var byId = {}; ex.forEach(function (e) { if (e && e.id != null) byId[String(e.id)] = e; });
        rows.forEach(function (row) {
            var m = String(row.innerHTML).match(/(?:edit|delete|view|show)Expense[A-Za-z]*\(\s*['"]?(\d+)/);
            var e = m ? byId[m[1]] : null;
            var amt = String(row.dataset.amount == null ? '' : row.dataset.amount);
            // (2.1.37) فقط مقدارها (نه برچسب‌هایی مثلِ «خزانه:»، «مبلغ:» که در همهٔ کارت‌ها هست)
            var vals = Array.prototype.map.call(row.querySelectorAll('.product-card-name, .product-card-cell-data span'), function (x) { return x.textContent; }).join(' ');
            var hay = norm((row.dataset.search || '') + ' ' + vals + ' ' + (e ? [personName(e, ps), e.title, e.description, e.category, e.notes, e.cashboxName, e.date, e.currency, e.amount].join(' ') : ''));
            var hayN = hay.replace(/[,٬،\s]/g, '');
            var hit = hay.indexOf(raw) !== -1 || real.every(function (t) {
                if (hay.indexOf(t) !== -1) return true;
                var nt = t.replace(/[,٬،]/g, '');
                return /^[0-9.]+$/.test(nt) && (hayN.indexOf(nt) !== -1 || amt.indexOf(nt) !== -1);
            });
            row.style.display = hit ? '' : 'none';
            // (2.1.39) امتیازِ نزدیکیِ نتیجه برای ترتیبِ نتایج (فقط ترتیبِ نمایش؛ فیلتر همان بالا است)
            var sc = 0;
            if (hit) {
                var pn = e ? norm(personName(e, ps)) : '', tt = norm(row.querySelector('.product-card-name') ? row.querySelector('.product-card-name').textContent : (e && e.title) || '');
                var amtN = parseFloat(amt); 
                real.forEach(function (t) {
                    var nt = t.replace(/[,٬،]/g, '');
                    if (/^[0-9]+(\.[0-9]+)?$/.test(nt)) {
                        if (!isNaN(amtN) && Math.abs(amtN - parseFloat(nt)) < 0.005) sc += 100;
                        else if (amt.indexOf(nt) !== -1) sc += 20;
                        else if (hayN.indexOf(nt) !== -1) sc += 5;
                    } else {
                        if (pn && pn === t) sc += 70; else if (pn && pn.indexOf(t) === 0) sc += 55; else if (pn && pn.indexOf(t) !== -1) sc += 40;
                        if (tt && tt.indexOf(t) === 0) sc += 35; else if (tt && tt.indexOf(t) !== -1) sc += 25;
                        if (hay.indexOf(t) !== -1) sc += 5;
                    }
                });
                if (real.length > 1 && ((pn && pn.indexOf(raw) !== -1) || (tt && tt.indexOf(raw) !== -1))) sc += 20;
            }
            row.__apxScore = sc;
        });
    };
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (2.1.35) امور مالی › خزانه‌ها در موبایل و اپِ اندروید: کارتِ «موجودی تمام خزانه‌ها» (جمعِ هر ارز،
//  تعدادِ حساب‌ها، «انتقال پول» و «تبدیل ارز»)، نوارِ جستجو با دکمهٔ نارنجیِ «+» برای خزانهٔ جدید،
//  و کارت‌های خزانه به‌شکلِ ردیف (آیکن، نام، نوع، موجودی، سه‌نقطه). اعداد همان اعدادِ خودِ برنامه‌اند و
//  دکمه‌ها همان توابعِ قبلی را صدا می‌زنند؛ هیچ محاسبه‌ای عوض نشده. در دسکتاپ مثلِ قبل.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apxTreasury) return; window.__apxTreasury = true;
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function mobile() {
        try { if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return true; } catch (e) {}
        return (window.innerWidth || 0) <= 768;
    }
    var TYPES = { 'بانک': { t: 'بانک', i: 'fa-building-columns', c: 'apx-tc-bank' }, 'صرافی': { t: 'صرافی', i: 'fa-money-bill-transfer', c: 'apx-tc-sar' } };
    function typeOf(cb) { var t = cb && (cb.type || cb.cashboxType) || 'خزانه'; return TYPES[t] || { t: 'صندوق', i: 'fa-wallet', c: 'apx-tc-box' }; }
    function boxes() { try { return db.getCashboxes() || []; } catch (e) { return []; } }
    function amountOf(el) {
        if (!el || el.style.display === 'none' || !String(el.textContent || '').trim()) return null;
        var t = String(el.textContent).trim();
        var num = t.replace(/[^\d۰-۹٠-٩.,٫٬\-−]/g, '').trim();
        return { num: num || '0', neg: /[\-−]/.test(t), color: el.style.color || '' };
    }
    // جمعِ هر ارز — همان قاعدهٔ نمایشِ موجودیِ کارت‌ها (نگاشتِ balances یا balance/currency)
    function totals(list) {
        var t = {}, order = [];
        list.forEach(function (b) {
            var m = (b && b.balances && typeof b.balances === 'object' && !Array.isArray(b.balances)) ? b.balances : null, any = false;
            if (m) Object.keys(m).forEach(function (c) { var v = parseFloat(m[c]) || 0; if (Math.abs(v) > 0.0001) { any = true; if (!(c in t)) { t[c] = 0; order.push(c); } t[c] += v; } });
            if (!any && b && b.balance != null && b.currency) { var v2 = parseFloat(b.balance) || 0; if (Math.abs(v2) > 0.0001) { if (!(b.currency in t)) { t[b.currency] = 0; order.push(b.currency); } t[b.currency] += v2; } }
        });
        var base = 'AFN'; try { if (typeof _baseCur === 'function') base = _baseCur(); } catch (e) {}
        if (!order.length) { t[base] = 0; order.push(base); }
        order.sort(function (x, y) { return x === base ? -1 : y === base ? 1 : 0; });
        return order.map(function (c) { return { c: c, v: Math.round(t[c] * 100) / 100 }; });
    }
    function curLab(c) {
        try { if (typeof CurrencySystem !== 'undefined' && CurrencySystem.getCurrency) { var x = CurrencySystem.getCurrency(c); if (x && x.nameLocal) return x.nameLocal; } } catch (e) {}
        try { if (typeof getCurrencyLabel === 'function') return getCurrencyLabel(c); } catch (e) {}
        return c;
    }
    function fmtN(v) { try { if (typeof formatNumber === 'function') return formatNumber(v); } catch (e) {} return String(v); }
    function sumHtml() {
        var list = boxes(), n = list.length;
        var cols = totals(list).map(function (x) {
            return '<div class="apx-ts-col"><div class="apx-ts-lab">' + esc(curLab(x.c)) + ' <span class="apx-ts-chip">' + esc(x.c) + '</span></div>' +
                '<div class="apx-ts-amt' + (x.v < 0 ? ' apx-neg' : '') + '" dir="ltr">' + esc(fmtN(x.v)) + '</div></div>';
        });
        return '<div class="apx-ts-head"><span class="apx-ts-ttl">موجودی تمام خزانه‌ها</span><span class="apx-ts-n">' + n + ' حساب</span></div>' +
            '<div class="apx-ts-cols">' + cols.join('<span class="apx-ts-sep"></span>') + '</div>' +
            '<div class="apx-ts-acts"><button type="button" data-a="transfer"><i class="fas fa-paper-plane apx-ts-tr"></i> انتقال پول</button>' +
            '<span class="apx-ts-sep"></span><button type="button" data-a="convert"><i class="fas fa-right-left apx-ts-cv"></i> تبدیل ارز</button></div>';
    }
    function decorateCards() {
        var map = {}; boxes().forEach(function (b) { if (b && b.id != null) map[String(b.id)] = b; });
        var grid = document.querySelector('#cash-boxes-list > div'); if (grid && !grid.classList.contains('apx-tgrid')) grid.classList.add('apx-tgrid');
        document.querySelectorAll('#cash-boxes-list .fin-cb-card').forEach(function (card) {
            var id = String(card.id || '').replace('cashbox-card-', ''), cb = map[id];
            var ty = typeOf(cb);
            var ic = card.querySelector(':scope > .apx-tc-ic');
            if (!ic) { ic = document.createElement('span'); ic.className = 'apx-tc-ic'; card.insertBefore(ic, card.firstChild); }
            var want = '<i class="fas ' + ty.i + '"></i>';
            if (ic.innerHTML !== want) ic.innerHTML = want;
            if (ic.className !== 'apx-tc-ic ' + ty.c) ic.className = 'apx-tc-ic ' + ty.c;
            var info = card.querySelector('.fin-cb-info'), nm = info && info.querySelector('.fin-cb-name');
            if (nm && !info.querySelector('.apx-tc-type')) { var s = document.createElement('div'); s.className = 'apx-tc-type'; nm.parentNode.insertBefore(s, nm.nextSibling); }
            var tyEl = info && info.querySelector('.apx-tc-type'); if (tyEl && tyEl.textContent !== ty.t) tyEl.textContent = ty.t;
            var bal = card.querySelector(':scope > .apx-tc-bal');
            if (!bal) { bal = document.createElement('div'); bal.className = 'apx-tc-bal'; var k = card.querySelector('.fin-cb-kebab'); card.insertBefore(bal, k || null); }
            if (info) info.querySelectorAll('.fin-cb-balance').forEach(function (b) { bal.appendChild(b); });
        });
    }
    function tick() {
        var panel = $('fin-cashbox');
        // (2.1.36) طرحِ موبایل همیشه آماده است (نه فقط وقتی تب دیده می‌شود) تا هنگامِ ورود به
        //  تبِ خزانه‌ها طرحِ قدیمی حتی یک لحظه هم دیده نشود؛ فقط پنهان‌کردنِ جستجوی سرِ صفحه و دکمهٔ
        //  شناورِ «+» به دیده‌شدنِ همین تب بسته است.
        // (2.1.38) نسخهٔ کمپیوتر و ویب هم همان طرحِ اندروید را می‌گیرد (منعطف به عرضِ صفحه)؛
        //  فقط دکمهٔ «خزانه جدید» در دسکتاپ همان دکمهٔ شناورِ قبلی در جای خودش می‌ماند (apx-tdesk).
        var mob = true, desk = !mobile();
        if (document.body.classList.contains('apx-tmob') !== mob) document.body.classList.toggle('apx-tmob', mob);
        if (document.body.classList.contains('apx-tdesk') !== desk) document.body.classList.toggle('apx-tdesk', desk);
        var on = !!(panel && mob && panel.getClientRects().length && panel.style.display !== 'none');
        if (document.body.classList.contains('apx-tcash') !== on) document.body.classList.toggle('apx-tcash', on);
        if (!panel) return;
        if (!mob) return;
        var bar = panel.querySelector('.fin-balance-bar');
        var sum = $('apx-tsum');
        if (!sum && bar) {
            sum = document.createElement('div'); sum.id = 'apx-tsum'; sum.className = 'apx-tsum';
            bar.parentNode.insertBefore(sum, bar);
            sum.addEventListener('click', function (e) {
                var b = e.target.closest && e.target.closest('[data-a]'); if (!b) return;
                try {
                    if (b.getAttribute('data-a') === 'transfer') { if (typeof toggleFinCashboxTransferPanel === 'function') toggleFinCashboxTransferPanel(); }
                    else if (typeof openCurrencyConversion === 'function') openCurrencyConversion(null);
                } catch (x) { console.warn(x); }
            });
        }
        if (sum) { var h = sumHtml(); if (sum.__h !== h) { sum.innerHTML = h; sum.__h = h; } }
        var sr = $('apx-tsrch');
        if (!sr && sum) {
            sr = document.createElement('div'); sr.id = 'apx-tsrch'; sr.className = 'apx-tsrch';
            sr.innerHTML = '<label class="apx-ts-q"><i class="fas fa-magnifying-glass"></i><input type="text" autocomplete="off" placeholder="جستجو با نام، ارز یا مبلغ"></label>' +
                '<button type="button" class="apx-ts-add" title="خزانه جدید" aria-label="خزانه جدید"><i class="fas fa-plus"></i></button>';
            sum.parentNode.insertBefore(sr, sum.nextSibling);
            var qi = sr.querySelector('input');
            qi.addEventListener('input', function () { var hq = $('apx-fh-q'); if (hq) { hq.value = qi.value; try { hq.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} } });
            sr.querySelector('.apx-ts-add').addEventListener('click', function () { try { if (typeof showCashboxForm === 'function') showCashboxForm(); } catch (e) { console.warn(e); } });
        }
        if (sr) { var hq = $('apx-fh-q'), qi2 = sr.querySelector('input'); if (hq && document.activeElement !== qi2 && qi2.value !== hq.value) qi2.value = hq.value; }
        decorateCards();
        // ردیف‌های تازه پیش از نقاشیِ صفحه آراسته شوند
        var lst = $('cash-boxes-list');
        if (lst && lst !== _obsList) { _obsList = lst; try { new MutationObserver(function () { try { if (document.body.classList.contains('apx-tmob')) decorateCards(); } catch (e) {} }).observe(lst, { childList: true, subtree: true }); } catch (e) {} }
    }
    var _obsList = null;
    setInterval(function () { try { tick(); } catch (e) {} }, 400);
    try { tick(); } catch (e) {}
    // ورود به امور مالی یا تعویضِ تب: همان لحظه (پیش از نقاشیِ صفحه) آماده شود
    //  (با دیدبانِ کلاس/استایلِ خودِ بخش و تب؛ تابعی بسته‌بندی نمی‌شود)
    var _obsNav = {};
    function watchNav() {
        ['financial', 'fin-cashbox'].forEach(function (id) {
            var el = $(id); if (!el || _obsNav[id] === el) return; _obsNav[id] = el;
            try { new MutationObserver(function () { try { tick(); } catch (e) {} }).observe(el, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] }); } catch (e) {}
        });
    }
    watchNav(); var nn = 0, nv = setInterval(function () { watchNav(); if (++nn > 40) clearInterval(nv); }, 300);
    window.addEventListener('resize', function () { try { tick(); } catch (e) {} });
    var st = document.createElement('style');
    st.textContent = '@media (max-width:768px){' +
        '#apx-tsum{display:flex!important;}' +
        '}' +
        '#apx-tsum{display:none;}' +
        'body.apx-tmob #apx-tsum{display:flex!important;}' +
        // (2.1.43) جستجوی خزانه‌ها در هدر (مثلِ دیگر تب‌ها) و دکمهٔ «خزانه جدید» همان دکمهٔ شناورِ دیگر تب‌ها؛
        //  نوارِ جستجو/افزودنِ داخلِ صفحه دیگر نشان داده نمی‌شود (دسکتاپ: دکمهٔ افزودن همان جای قبلی).
        '#apx-tsrch{display:none!important;}' +
        'body.apx-tmob #financial:not(#_y) #fin-cashbox .fin-balance-bar,body.apx-tmob #financial:not(#_y) #fin-cashbox .fin-cashbox-actions-row-injected{display:none!important;}' +
        '.apx-tsum{flex-direction:column;gap:12px;padding:16px;margin:12px 0 10px;border-radius:18px;background:linear-gradient(160deg,#fff,#f8fafc);border:1px solid #e2e8f0;}' +
        '.apx-ts-head{display:flex;justify-content:space-between;align-items:center;gap:8px;}' +
        '.apx-ts-ttl{font-weight:800;font-size:1.02rem;}' +
        '.apx-ts-n{font-size:.8rem;color:#64748b;font-weight:700;}' +
        '.apx-ts-cols{display:flex;flex-wrap:wrap;align-items:stretch;row-gap:10px;}' +
        '.apx-ts-col{flex:1 1 40%;display:flex;flex-direction:column;align-items:center;gap:6px;padding:4px 0;}' +
        '.apx-ts-lab{font-size:.82rem;color:#64748b;font-weight:700;display:flex;align-items:center;gap:6px;}' +
        '.apx-ts-chip{font-size:.68rem;font-weight:800;border-radius:6px;padding:1px 6px;background:#e2e8f0;color:#334155;direction:ltr;}' +
        '.apx-ts-amt{font-size:1.35rem;font-weight:900;}' +
        '.apx-ts-amt.apx-neg{color:#e5484d;}' +
        '.apx-ts-sep{width:1px;background:#e2e8f0;align-self:stretch;margin:0 4px;}' +
        '.apx-ts-acts{display:flex;align-items:center;border-top:1px solid #e2e8f0;padding-top:10px;}' +
        '.apx-ts-acts button{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:none;background:transparent;font:inherit;font-weight:700;font-size:.9rem;color:inherit;cursor:pointer;padding:6px;}' +
        '.apx-ts-tr{color:#FF852F;}.apx-ts-cv{color:#10b981;}' +
        '.apx-tsrch{align-items:center;gap:10px;margin:0 0 10px;}' +
        '.apx-ts-q{flex:1;display:flex;align-items:center;gap:10px;height:50px;padding:0 14px;border-radius:14px;border:1.5px solid #FF852F;background:transparent;}' +
        '.apx-ts-q i{color:#94a3b8;}' +
        'body.apx-tmob #financial:not(#_y) .apx-ts-q input,.apx-ts-q input{flex:1;min-width:0;border:0!important;background:transparent!important;box-shadow:none!important;outline:none;font:inherit;font-size:.95rem;color:inherit;height:46px;padding:0!important;}' +
        '.apx-ts-add{flex:0 0 52px;width:52px;height:50px;border-radius:14px;border:none;background:#FF852F;color:#fff;font-size:1.2rem;cursor:pointer;box-shadow:0 6px 16px rgba(255,133,47,.35);}' +
        'body.apx-tmob #financial:not(#_y) #cash-boxes-list > div{grid-template-columns:1fr!important;gap:10px!important;}' +
        'body.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-card:not(.apx-fh-hide):not([style*="display: none"]):not([style*="display:none"]){display:grid!important;}body.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-card{grid-template-columns:auto 1fr auto auto;align-items:center;gap:12px;min-height:0!important;height:auto!important;padding:14px!important;border-radius:16px!important;background:#fff!important;border:1px solid #e2e8f0!important;box-shadow:none!important;}' +
        'body.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-card::before,body.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-card::after{display:none!important;}' +
        'body.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-info{display:flex!important;flex-direction:column;gap:3px;min-width:0;padding:0!important;}' +
        'body.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-name{font-weight:800!important;font-size:1rem!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0!important;}' +
        'body.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-name i,body.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-name::before,body.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-name::after{display:none!important;}' +
        '.apx-tc-type{font-size:.8rem;color:#64748b;font-weight:600;}' +
        '.apx-tc-ic{display:none;}' +
        'body.apx-tmob .apx-tc-ic{width:46px;height:46px;border-radius:12px;display:inline-flex!important;align-items:center;justify-content:center;font-size:1.15rem;}' +
        '.apx-tc-ic.apx-tc-bank{background:rgba(59,130,246,.14);color:#3b82f6;}.apx-tc-ic.apx-tc-box{background:rgba(255,133,47,.15);color:#FF852F;}.apx-tc-ic.apx-tc-sar{background:rgba(139,92,246,.15);color:#8b5cf6;}' +
        'body.apx-tmob .apx-tc-bal{display:flex;flex-direction:column;align-items:flex-start;gap:2px;}' +
        'body.apx-tmob #financial:not(#_y) .apx-tc-bal .fin-cb-balance{font-weight:800!important;font-size:.95rem!important;white-space:nowrap;margin:0!important;text-align:left!important;}' +
        'body:not(.apx-tmob) .apx-tc-bal{display:contents;}body:not(.apx-tmob) .apx-tc-type{display:none;}' +
        'body.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-kebab{position:static!important;width:34px;height:34px;}' +
        'body.dark-mode .apx-tsum{background:linear-gradient(160deg,#24251F,#1A1B17);border-color:#34352F;}' +
        'body.dark-mode .apx-ts-n,body.dark-mode .apx-ts-lab,body.dark-mode .apx-tc-type{color:#A3A29A;}' +
        'body.dark-mode .apx-ts-chip{background:#34352F;color:#F2F1EC;}' +
        'body.dark-mode .apx-ts-sep{background:#34352F;}body.dark-mode .apx-ts-acts{border-top-color:#34352F;}' +
        'body.dark-mode .apx-ts-add{color:#11120F;}' +
        'body.dark-mode.apx-tmob #financial:not(#_y) #cash-boxes-list .fin-cb-card{background:#1F201D!important;border-color:#34352F!important;}' +
        // (2.1.38) دسکتاپ/ویب: همان کارت‌ها در چند ستونِ منعطف، کارتِ موجودی و جستجو هم‌عرضِ فهرست
        'body.apx-tdesk .apx-ts-add{display:none!important;}' +
        'body.apx-tmob.apx-tdesk #financial:not(#_y) #cash-boxes-list > div{grid-template-columns:repeat(auto-fill,minmax(300px,1fr))!important;gap:14px!important;}' +
        'body.apx-tdesk #apx-tsum,body.apx-tdesk #apx-tsrch,body.apx-tmob.apx-tdesk #financial:not(#_y) #cash-boxes-list{max-width:none!important;width:auto!important;margin-left:0!important;margin-right:0!important;box-sizing:border-box;}' +
        'body.apx-tdesk #apx-tsum{margin-top:14px;}' +
        '@media (min-width:1100px){body.apx-tdesk .apx-ts-col{flex:1 1 22%;}}' +
        'body.apx-tmob.apx-tdesk #financial:not(#_y) #cash-boxes-list .fin-cb-card{min-height:76px;transition:box-shadow .15s,transform .15s;}' +
        'body.apx-tmob.apx-tdesk #financial:not(#_y) #cash-boxes-list .fin-cb-card:hover{box-shadow:0 6px 18px rgba(15,23,42,.08)!important;}';
    (document.head || document.documentElement).appendChild(st);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.37) «لیست تسلیم‌دهی» با همان رابطِ یکپارچهٔ «لیست اجناس»: نوارِ فیلتر (ترتیب + تیک‌های
//  «در انتظار / نیمه‌تسلیم / تکمیل» با شمار)، سرِ ستون‌ها و ردیف‌های کارتی (آیکن، مشتری، بل و تاریخ،
//  باقیِ تسلیم، مبلغ و وضعیتِ پرداخت، سه‌نقطه). فقط ظاهر: داده، محاسبهٔ باقیِ تسلیم، جستجو، فیلترِ
//  پیشرفته، ترتیب و همهٔ عملیات همان کدِ قبلیِ delivery-list.js است (ردیف‌ها همان <tr> با همان dataset‌اند).
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (typeof document === 'undefined' || window.__apxDeliv) return; window.__apxDeliv = true;
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function fmt(n) { try { if (typeof formatNumber === 'function') return formatNumber(n); } catch (e) {} return String(Math.round(n * 100) / 100); }
    var TAGS = [['wait', 'در انتظار', 'apx-orange', '#E8A33C'], ['part', 'نیمه‌تسلیم', 'apx-blue', '#176BD4'], ['done', 'تکمیل‌شده', 'apx-green', '#2F9E6B']];
    var OFF = {};
    function txt(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }

    function install() {
        var sec = $('delivery-list'), table = $('delivery-list-table');
        if (!sec || !table) return false;
        if (sec.__apxDl) return true;
        var tc = table.closest('.table-container'); if (!tc) return false;
        sec.__apxDl = true;
        sec.classList.add('apx-dir', 'apx-dir-delivery');
        sec.querySelectorAll('.list-header-filter .filter-icon-btn').forEach(function (b) {
            if (/toggleSortMenu/.test(b.getAttribute('onclick') || '')) b.classList.add('apx-dhide');
        });
        var bar = document.createElement('div');
        bar.className = 'apx-dbar';
        bar.innerHTML = '<div class="apx-dnav"><span class="apx-dctl"></span></div>' +
            '<div class="apx-dflow">' + TAGS.map(function (t) {
                return '<button type="button" class="apx-dm ' + t[2] + '" data-t="' + t[0] + '" aria-pressed="true"><span class="apx-ck"><i class="fas fa-check"></i></span><span class="apx-dml">' + t[1] + '</span><span class="apx-dmv"></span></button>';
            }).join('') + '<span class="apx-dcount"></span><button type="button" class="apx-dreset">همه</button></div>';
        tc.parentNode.insertBefore(bar, tc);
        var sm = $('sort-menu-delivery-list');
        if (sm) { bar.querySelector('.apx-dctl').appendChild(sm); sm.classList.add('apx-dinline'); var ss = sm.querySelector('select'); if (ss) ss.setAttribute('aria-label', 'ترتیب'); }
        var lab = document.createElement('div'); lab.className = 'apx-dlab';
        lab.innerHTML = '<span>مشتری و بل</span><span>باقیِ تسلیم</span><span>مبلغ</span><span></span>';
        tc.insertBefore(lab, tc.firstChild);
        tc.classList.add('apx-dledger');
        bar.querySelectorAll('.apx-dm').forEach(function (b) {
            b.addEventListener('click', function () { var t = b.getAttribute('data-t'); OFF[t] = !OFF[t]; apply(); });
        });
        bar.querySelector('.apx-dreset').addEventListener('click', function () {
            OFF = {};
            var q = $('global-search-delivery-list'); if (q) q.value = '';
            var fm = $('filter-menu-delivery-list');
            if (fm) { fm.querySelectorAll('input').forEach(function (i) { i.value = ''; }); fm.querySelectorAll('select').forEach(function (s) { s.value = s.options[0] ? s.options[0].value : 'all'; }); }
            var ss2 = sm && sm.querySelector('select'); if (ss2) ss2.value = 'date-desc';
            try { if (typeof loadDeliveriesList === 'function') loadDeliveriesList(); } catch (e) {}
            later();
        });
        var q = $('global-search-delivery-list'); if (q) q.addEventListener('input', function () { later(); });
        var tb = table.querySelector('tbody');
        if (tb && typeof MutationObserver !== 'undefined') {
            var mo = new MutationObserver(function () { try { decorate(); apply(); } catch (e) {} try { mo.takeRecords(); } catch (e) {} });
            mo.observe(tb, { childList: true });
        }
        // نمایشِ ردیف‌ها (فیلتر/جستجوی خودِ لیست) → شمار
        if (tb && typeof MutationObserver !== 'undefined') {
            new MutationObserver(function () { later(); }).observe(tb, { attributes: true, subtree: true, attributeFilter: ['style'] });
        }
        decorate(); apply();
        return true;
    }
    var _t = null;
    function later() { clearTimeout(_t); _t = setTimeout(function () { try { decorate(); apply(); } catch (e) {} }, 40); }

    function deliveries() {
        var m = {};
        try { ((window._deliveryDB && window._deliveryDB.getAll()) || []).forEach(function (d) { if (d && d.id != null) m[String(d.id)] = d; }); } catch (e) {}
        return m;
    }
    function decorate() {
        var table = $('delivery-list-table'); if (!table) return;
        var rows = Array.prototype.slice.call(table.querySelectorAll('tbody > tr')).filter(function (r) { return !r.__apxDl && r.cells && r.cells.length >= 7; });
        if (!rows.length) return;
        var M = deliveries();
        rows.forEach(function (tr) {
            var c = tr.cells;
            var date = txt(c[0]), bill = txt(c[1]), cust = txt(c[2]), amount = txt(c[4]);
            var dm = date.match(/(\d{4}\/\d{1,2}\/\d{1,2})/), dpart = dm ? [dm[1], date.replace(dm[1], '').trim()] : [date, ''];
            var statusHtml = c[5].innerHTML, actHtml = c[6].innerHTML;
            var m = actHtml.match(/showDeliveryActionBar\(event,\s*(\d+)\)/);
            var d = m ? M[m[1]] : null;
            var st = null;
            try { if (d && window._deliveryDB && window._deliveryDB.computeStats) st = window._deliveryDB.computeStats(d); } catch (e) {}
            var orig = st ? st.totalSumOriginal : 0, rem = st ? st.totalSumRemaining : 0, del = st ? st.totalSumDelivered : 0;
            var tag = (st && orig > 0) ? (rem <= 0 ? 'done' : (del > 0 ? 'part' : 'wait')) : (/تکمیل/.test(txt(c[3])) ? 'done' : 'wait');
            var T = TAGS.filter(function (x) { return x[0] === tag; })[0];
            var am = amount.match(/^([\d.,٬۰-۹\-]+)\s*(.*)$/);
            var val = tag === 'done'
                ? '<div class="apx-green"><bdi>تکمیل</bdi><small>تسلیم شد</small></div>'
                : (st && orig > 0
                    ? '<div class="' + T[2] + '"><bdi dir="ltr">' + esc(fmt(rem)) + '</bdi><small>از ' + esc(fmt(orig)) + '</small></div>'
                    : '<div class="' + T[2] + '"><bdi>' + esc(txt(c[3]) || '—') + '</bdi></div>');
            var price = '<div><bdi dir="ltr">' + esc(am ? am[1] : amount) + '</bdi><small>' + esc(am ? am[2] : '') + '</small></div><div class="apx-dlst">' + statusHtml + '</div>';
            var act = actHtml.replace('action-trigger-btn"', 'action-trigger-btn product-card-kebab" onclick="showDeliveryActionBar(event, ' + (m ? m[1] : 0) + ')"').replace('fa-ellipsis-h', 'fa-ellipsis-v');
            tr.__apxDl = true;
            tr.classList.add('product-card-row');
            tr.setAttribute('data-apx-t', tag);
            tr.innerHTML = '<td class="product-card-cell"><div class="product-card apx-dd apx-dlv" style="--apx-mark:' + T[3] + '">' +
                '<div class="product-card-main"><div class="product-card-img"><i class="fas fa-dolly"></i></div><div class="apx-did"><div class="product-card-name">' + esc(cust || '-') + '</div>' +
                '<small class="apx-dsub"><bdi>' + esc(bill) + '</bdi></small><small class="apx-dsub apx-dldt"><bdi dir="ltr">' + esc(dpart[0]) + '<span class="apx-dltm">' + esc(dpart[1] ? ' ' + dpart[1].replace(/(\d{1,2}:\d{2}):\d{2}/, '$1') : '') + '</span></bdi></small></div></div>' +
                '<div class="apx-dval">' + val + '</div><div class="apx-dprice">' + price + '</div>' +
                '<div class="product-card-actions">' + act + '</div></div></td><td class="apx-dlh" hidden></td>';
        });
    }
    function apply() {
        var sec = $('delivery-list'), table = $('delivery-list-table'); if (!sec || !table) return;
        var bar = sec.querySelector('.apx-dbar'); if (!bar) return;
        var rows = Array.prototype.slice.call(table.querySelectorAll('tbody > tr')).filter(function (r) { return r.__apxDl; });
        var cnt = { wait: 0, part: 0, done: 0 }, shown = 0;
        rows.forEach(function (r) {
            var t = r.getAttribute('data-apx-t') || 'wait'; cnt[t] = (cnt[t] || 0) + 1;
            var hide = !!OFF[t];
            if (r.classList.contains('apx-dhide') !== hide) r.classList.toggle('apx-dhide', hide);
            if (!hide && r.style.display !== 'none') shown++;
        });
        bar.querySelectorAll('.apx-dm').forEach(function (b) {
            var t = b.getAttribute('data-t'), v = b.querySelector('.apx-dmv'), on = String(!OFF[t]);
            if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
            var h = '<b><bdi>' + fmt(cnt[t] || 0) + '</bdi></b>'; if (v.innerHTML !== h) v.innerHTML = h;
        });
        var any = Object.keys(OFF).some(function (x) { return OFF[x]; });
        var q = $('global-search-delivery-list'); if (q && q.value.trim()) any = true;
        var fm = $('filter-menu-delivery-list'); if (fm) { fm.querySelectorAll('input').forEach(function (i) { if (i.value) any = true; }); fm.querySelectorAll('select').forEach(function (s) { if (s.value && s.value !== 'all') any = true; }); }
        var ct = bar.querySelector('.apx-dcount'), ctv = fmt(shown) + ' تسلیم‌دهی'; if (ct.textContent !== ctv) ct.textContent = ctv;
        var rb = bar.querySelector('.apx-dreset'), rbt = any ? 'پاک کردن' : 'همه'; if (rb.textContent !== rbt) rb.textContent = rbt; if (rb.classList.contains('on') !== any) rb.classList.toggle('on', any);
    }

    var css = [
        '#delivery-list #delivery-list-table > tbody > tr.apx-dhide:not(#_x){display:none !important;}',
        '#delivery-list .apx-dledger .apx-dlh{display:none !important;}',
        '.apx-dir-delivery .apx-dd .apx-did{overflow:hidden;}.apx-dir-delivery .apx-dldt{font-size:10.5px !important;opacity:.85;}',
        '@media (max-width:600px){.apx-dir-delivery .apx-dltm{display:none;}}',
        '#delivery-list .apx-dledger table,#delivery-list .apx-dledger tbody,#delivery-list .apx-dledger tr,#delivery-list .apx-dledger td{min-width:0 !important;max-width:100% !important;}',
        '#delivery-list .apx-dledger:not(#_d){overflow-x:hidden !important;}',
        '.apx-dir-delivery .apx-dprice .apx-dlst{margin-top:2px;}',
        '.apx-dir-delivery .apx-dprice .apx-dlst .badge{font-size:10.5px !important;padding:1px 7px !important;border-radius:8px !important;white-space:nowrap;}',
        '.apx-dir-delivery .apx-dledger:not(#_d){margin-bottom:10px !important;}',
        '.apx-dir-delivery #delivery-list-total-bar{width:calc(100% - 24px);margin:0 auto 90px !important;border-radius:14px !important;box-sizing:border-box;}',
        '.apx-dir-delivery .apx-dd .action-trigger-btn.product-card-kebab{width:34px !important;height:34px !important;min-width:0 !important;padding:0 !important;border-radius:10px !important;display:inline-flex !important;align-items:center !important;justify-content:center !important;}',
        '@media (max-width:600px){.apx-dir-delivery .apx-dd .action-trigger-btn.product-card-kebab{width:28px !important;height:30px !important;}.apx-dir-delivery .apx-dd .product-card-actions{width:30px;}}'
    ].join('\n');
    try { var st = document.createElement('style'); st.id = 'apx-2137-deliv'; st.textContent = css; document.head.appendChild(st); } catch (e) {}

    var n = 0, tm = setInterval(function () { if (install() || ++n > 80) clearInterval(tm); }, 400);
    install();
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.38) منوی عملیاتِ هر خزانه (سه‌نقطه) در کمپیوتر و ویب دیگر پایینِ صفحه بیرون نمی‌افتد:
//  پس از باز شدن، اگر جا کم بود کمی بالاتر و در پهلوی دکمه (راست یا چپ، هر کدام جا داشت) قرار می‌گیرد؛
//  اگر صفحه از قدِ منو کوتاه‌تر بود، منو داخلِ صفحه با اسکرول باز می‌شود. خودِ عملیات‌ها همان قبلی‌اند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (typeof window === 'undefined' || window.__apxCbMenuFit) return; window.__apxCbMenuFit = true;
    function fit(tb, br) {
        if (!tb || !br || !tb.isConnected) return;
        var cs = getComputedStyle(tb); if (cs.position !== 'absolute') return;   // حالتِ برگه‌ای (موبایل) دست نمی‌خورد
        var vw = document.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight, M = 8, G = 10;
        tb.style.maxHeight = ''; tb.style.overflowY = '';
        var w = tb.offsetWidth, h = tb.offsetHeight;
        if (h > vh - 2 * M) { tb.style.maxHeight = (vh - 2 * M) + 'px'; tb.style.overflowY = 'auto'; h = vh - 2 * M; }
        var left = br.right + G;
        if (left + w > vw - M) left = br.left - w - G;
        if (left < M) left = Math.max(M, Math.min(vw - w - M, br.left));
        var top = br.top;
        if (top + h > vh - M) top = vh - M - h;
        if (top < M) top = M;
        var sx = window.pageXOffset || document.documentElement.scrollLeft || 0, sy = window.pageYOffset || document.documentElement.scrollTop || 0;
        tb.style.left = (left + sx) + 'px'; tb.style.top = (top + sy) + 'px';
    }
    function wrap() {
        var f = window.showCashboxActionBar; if (typeof f !== 'function' || f.__apxFit) return !!f;
        var w = function (event) {
            var br = null; try { br = event && event.currentTarget && event.currentTarget.getBoundingClientRect ? event.currentTarget.getBoundingClientRect() : null; } catch (e) {}
            var r = f.apply(this, arguments);
            try { fit(window.currentCashboxToolbar || document.querySelector('.floating-action-toolbar[data-cashbox-id]'), br); } catch (e) {}
            return r;
        };
        w.__apxFit = true; window.showCashboxActionBar = w; return true;
    }
    var n = 0, tm = setInterval(function () { if (wrap() || ++n > 60) clearInterval(tm); }, 500);
    wrap();
})();

// ============================================================================
// (2.1.40) «انتقال پول» در تبِ خزانه‌ها: به‌جای پنلِ پایینِ صفحه، مثلِ فورمِ «ثبت شخص» و «ثبت جنس»
//  یک صفحهٔ جدا با دکمهٔ برگشت باز می‌شود (در موبایل صفحهٔ کامل؛ در کمپیوتر و وب پنجره، مثلِ
//  دیگر فورم‌ها). همان فیلدها و همان توابعِ قبلی (finCashboxTransferRecalc / executeFinCashboxTransfer)
//  به کار می‌روند؛ فقط جای نمایش و ظاهرِ آن‌ها عوض شده است. هیچ منطقِ ثبت یا محاسبه تغییر نکرده.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apxTrfPage) return;
    window.__apxTrfPage = true;
    var SID = 'apx-fin-transfer';
    var S = { open: false, mov: [] };
    function $(i) { return document.getElementById(i); }

    // در کمپیوتر و وب، مثلِ دیگر فورم‌ها پنجره باشد
    try {
        var _ids = window._apexDlgIds;
        if (typeof _ids === 'function') window._apexDlgIds = function () { var r = _ids.apply(this, arguments) || {}; r[SID] = 1; return r; };
    } catch (e) {}

    function css() {
        if ($('apx-trf-css')) return;
        var st = document.createElement('style'); st.id = 'apx-trf-css';
        st.textContent =
            '#' + SID + ' .apx-trf-radios{display:flex;align-items:center;gap:18px;padding:0 4px;min-height:46px;}' +
            '#' + SID + ' .apx-trf-radios label{display:inline-flex!important;align-items:center;gap:6px;cursor:pointer;font-weight:600;margin:0!important;}' +
            '#' + SID + ' .apx-trf-radios input{width:18px;height:18px;margin:0;}' +
            '#' + SID + ' .apx-trf-cap{font-size:12px;font-weight:600;opacity:.75;margin:6px 6px -4px;}' +
            '#' + SID + ' .bill-field select,#' + SID + ' .bill-field input[type=number],#' + SID + ' .bill-field input[type=text]{width:100%;min-width:0;}' +
            '#' + SID + ' #fin-cb-tx-result{font-weight:800;}';
        document.head.appendChild(st);
    }

    function ensure() {
        var s = $(SID); if (s) return s;
        var ref = $('person-form') || document.querySelector('main .section');
        if (!ref || !ref.parentNode) return null;
        css();
        s = document.createElement('section'); s.id = SID; s.className = 'section';
        s.innerHTML =
            '<div class="bill-form"><div class="bill-layout">' +
            '<div class="bill-header-bar"><button type="button" class="btn-back-header" title="برگشت"><i class="fas fa-arrow-right"></i></button>' +
            '<h3 class="bill-header-title">انتقال پول بین خزانه‌ها</h3></div>' +
            '<div class="bill-body"><div class="apex-stack" id="apx-trf-stack"></div>' +
            '<div class="bill-footer"><span class="bill-footer-actions">' +
            '<button type="button" class="bill-btn-save" id="apx-trf-save"><i class="fas fa-paper-plane"></i> انتقال مبلغ</button>' +
            '<button type="button" class="bill-btn-cancel" id="apx-trf-cancel"><i class="fas fa-times"></i> لغو</button>' +
            '</span></div></div></div></div>';
        ref.parentNode.insertBefore(s, ref.nextSibling);
        s.querySelector('.btn-back-header').addEventListener('click', function () { close(); });
        $('apx-trf-cancel').addEventListener('click', function () { close(); });
        $('apx-trf-save').addEventListener('click', function () { if (typeof executeFinCashboxTransfer === 'function') executeFinCashboxTransfer(); });
        return s;
    }

    function take(el, dest, cls) {
        if (!el || !dest) return;
        S.mov.push({ el: el, parent: el.parentNode, next: el.nextSibling, style: el.getAttribute('style'), cls: cls || '' });
        el.removeAttribute('style');
        if (cls) el.classList.add(cls);
        dest.appendChild(el);
    }
    function restore() {
        for (var i = S.mov.length - 1; i >= 0; i--) {
            var m = S.mov[i];
            try {
                if (m.cls) m.el.classList.remove(m.cls);
                if (m.style != null) m.el.setAttribute('style', m.style); else m.el.removeAttribute('style');
                if (m.parent) m.parent.insertBefore(m.el, (m.next && m.next.parentNode === m.parent) ? m.next : null);
            } catch (e) {}
        }
        S.mov = [];
    }
    function field(stack, icon, cap) {
        if (cap) { var c = document.createElement('div'); c.className = 'apx-trf-cap'; c.textContent = cap; stack.appendChild(c); }
        var f = document.createElement('div'); f.className = 'bill-field bill-field-icononly';
        f.innerHTML = '<i class="fas ' + icon + ' bill-field-icon"></i>';
        stack.appendChild(f); return f;
    }

    function build() {
        var st = $('apx-trf-stack'); if (!st) return false;
        st.innerHTML = '';
        var from = $('fin-cb-tx-from'), to = $('fin-cb-tx-to');
        if (!from || !to || !$('fin-cb-tx-amount')) return false;
        take(from, field(st, 'fa-university', 'از خزانه (مبدأ)'), 'bill-inline-input');
        if ($('fin-cb-tx-from-currency')) take($('fin-cb-tx-from-currency'), field(st, 'fa-coins'), 'bill-inline-input');
        take($('fin-cb-tx-amount'), field(st, 'fa-money-bill-wave'));
        take(to, field(st, 'fa-university', 'به خزانه (مقصد)'), 'bill-inline-input');
        if ($('fin-cb-tx-to-currency')) take($('fin-cb-tx-to-currency'), field(st, 'fa-coins'), 'bill-inline-input');
        if ($('fin-cb-tx-rate')) take($('fin-cb-tx-rate'), field(st, 'fa-percent', 'معادل / نرخ روز (اگر ارزها فرق دارند)'));
        var op = document.querySelector('input[name="fin-cb-tx-op"]');
        var rg = op && op.closest('div');
        if (rg && rg.id !== 'fin-cashbox-transfer-panel') { var rf = field(st, 'fa-calculator'); take(rg, rf, 'apx-trf-radios'); }
        if ($('fin-cb-tx-result')) take($('fin-cb-tx-result'), field(st, 'fa-equals', 'مبلغ نهایی (در خزانهٔ مقصد)'));
        if ($('fin-cb-tx-date')) take($('fin-cb-tx-date'), field(st, 'fa-calendar-alt', 'تاریخ و ساعت انتقال'));
        return true;
    }

    function goBack() {
        try { showSection('financial'); } catch (e) {}
        setTimeout(function () { try { if (typeof switchFinancialTab === 'function') switchFinancialTab('cashbox'); } catch (e) {} }, 100);
    }
    function close() {
        var p = $('fin-cashbox-transfer-panel');
        restore();
        if (p) p.style.display = 'none';
        var was = S.open; S.open = false;
        var s = $(SID);
        if (was || (s && s.classList.contains('active'))) goBack();
    }

    function install() {
        var orig = window.toggleFinCashboxTransferPanel;
        if (typeof orig !== 'function' || orig.__apxTrf) return !!(orig && orig.__apxTrf);
        var w = function () {
            var p = $('fin-cashbox-transfer-panel');
            var s0 = $(SID);
            if (S.open && s0 && s0.classList.contains('active')) { close(); return; }   // بستن (لغو، برگشت یا پس از ثبتِ موفق)
            // (2.1.42) به درخواستِ کاربر: دکمهٔ «انتقال پول» کنارِ «تبدیل ارز» همان فورمِ «انتقال پول بین خزانه‌ها»ِ
            //  منوی سه‌نقطهٔ کارتِ خزانه را باز می‌کند (فورمِ جداگانهٔ همین دکمه دیگر استفاده نمی‌شود).
            try { if (window.apxOpenCbTransferForm && window.apxOpenCbTransferForm()) return; } catch (e) {}
            if (S.open) { restore(); S.open = false; }                                   // صفحه رها شده بود → از نو
            if (!p) return orig.apply(this, arguments);
            var s = ensure();
            if (!s) return orig.apply(this, arguments);
            p.style.display = 'none';
            var r = orig.apply(this, arguments);              // همان پرکردنِ فهرستِ خزانه‌ها و پاک‌کردنِ فیلدها
            p.style.display = 'none';                          // پنلِ پایینِ صفحه دیگر نشان داده نمی‌شود
            try { var fo = $('fin-cb-tx-from'), to = $('fin-cb-tx-to'); if (fo && fo.options[0]) fo.options[0].text = 'خزانهٔ مبدأ را انتخاب کنید'; if (to && to.options[0]) to.options[0].text = 'خزانهٔ مقصد را انتخاب کنید'; } catch (e) {}
            try { if (typeof finCashboxTransferRecalc === 'function') finCashboxTransferRecalc(); } catch (e) {}
            if (!build()) { restore(); p.style.display = 'block'; return r; }
            S.open = true;
            try { showSection(SID); } catch (e) {}
            try { var b = s.querySelector('.bill-body'); if (b) b.scrollTop = 0; window.scrollTo(0, 0); } catch (e) {}
            return r;
        };
        w.__apxTrf = true;
        window.toggleFinCashboxTransferPanel = w;
        return true;
    }
    if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 60) clearInterval(iv); }, 500); }

    // (2.1.42) فورمِ «انتقال پول بین خزانه‌ها» (همان فورمِ منوی سه‌نقطهٔ کارتِ خزانه)؛ خزانهٔ مبدأ = پیش‌فرض یا اولین،
    //  که در خودِ فورم قابلِ تغییر است. اگر خزانه‌ای نباشد false (رفتارِ قبلی).
    window.apxOpenCbTransferForm = function (fromId) {
        if (typeof window.showCashboxTransferForm !== 'function' || !$('cashbox-transfer-form-section')) return false;
        var list = []; try { list = (typeof db !== 'undefined' && db.getCashboxes && db.getCashboxes()) || []; } catch (e) {}
        list = list.filter(function (c) { return c && c.id != null && !c.deleted && !c.deletedAt && !c._deleted; });
        if (!list.length) return false;
        var pick = null;
        if (fromId != null) pick = list.filter(function (c) { return c.id == fromId; })[0] || null;
        if (!pick) pick = list.filter(function (c) { return c.isDefault; })[0] || list[0];
        window.showCashboxTransferForm(pick.id);
        var sec = $('cashbox-transfer-form-section');
        return !!(sec && (sec.classList.contains('active') || sec.getClientRects().length));
    };
    // (2.1.41) «انتقال پول بین خزانه‌ها» از منوی سه‌نقطهٔ هر خزانه هم همین صفحه را باز کند (خزانهٔ مبدأ از پیش انتخاب)
    window.apxOpenFinTransfer = function (fromId) {
        if (!$('fin-cashbox-transfer-panel') || typeof window.toggleFinCashboxTransferPanel !== 'function' || !window.toggleFinCashboxTransferPanel.__apxTrf) return false;
        if (S.open) close();
        window.toggleFinCashboxTransferPanel();
        if (!S.open) return false;
        try {
            var f = $('fin-cb-tx-from');
            if (f && fromId != null && Array.prototype.some.call(f.options, function (o) { return o.value == fromId; })) {
                f.value = String(fromId);
                f.dispatchEvent(new Event('change', { bubbles: true }));
                if (typeof finCashboxTransferRecalc === 'function') finCashboxTransferRecalc();
            }
        } catch (e) {}
        return true;
    };
    function wrapAct() {
        var o = window.performCashboxAction;
        if (typeof o !== 'function') return false;
        if (o.__apxTrf) return true;
        var w = function (cashboxId, action) {
            if (action === 'transfer') {
                try { if (typeof closeCashboxActionBar === 'function') closeCashboxActionBar(); } catch (e) {}
                try { if (window.apxOpenFinTransfer(cashboxId)) return; } catch (e) {}
            }
            return o.apply(this, arguments);
        };
        w.__apxTrf = true;
        window.performCashboxAction = w;
        return true;
    }
    // (2.1.42) منوی سه‌نقطه دوباره فورمِ خودش (showCashboxTransferForm) را باز می‌کند؛ wrapAct نصب نمی‌شود.
    void wrapAct;
})();

// ============================================================================
// (2.1.41) نوارهای جستجو روی نتیجهٔ جستجوی قبلی «قفل» نمی‌شوند:
//  ۱) اجناس و اشخاص گاهی فقط با نتیجه‌های جستجوی قبلی دوباره ساخته می‌شوند (مثلاً برگشت از صفحهٔ
//     جنس، یا بروزرسانیِ فهرست وقتی جستجو نوشته است). اگر جستجو عوض یا پاک شود، اول فهرستِ کامل
//     (با همان فیلترهای کتگوری/وضعیت) دوباره ساخته می‌شود و بعد جستجوی تازه روی همهٔ ردیف‌ها اجرا می‌شود.
//  ۲) جستجوها فقط با «keyup» اجرا می‌شدند؛ پاک‌کردن با دکمهٔ کیبوردِ موبایل یا پیشنهادِ کیبورد
//     گاهی keyup نمی‌دهد. حالا با هر تغییرِ متن (input) هم همان جستجوی خودِ همان فهرست اجرا می‌شود.
//  فقط نمایش است؛ به داده‌ها کاری ندارد.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apxSearchUnlock) return;
    window.__apxSearchUnlock = true;
    var NAR = { products: '', persons: '' };
    function q(k) { var el = document.getElementById('global-search-' + k); return el ? String(el.value || '').trim().toLowerCase() : ''; }
    function wrapAAF() {
        var o = window.applyAdvancedFilter;
        if (typeof o !== 'function') return false;
        if (o.__apxNar) return true;
        var w = function (section) {
            var r = o.apply(this, arguments);
            try { if (section === 'products' || section === 'persons') NAR[section] = q(section); } catch (e) {}
            return r;
        };
        w.__apxNar = true;
        try { Object.keys(o).forEach(function (k) { if (!(k in w)) w[k] = o[k]; }); } catch (e) {}
        window.applyAdvancedFilter = w;
        return true;
    }
    function wrapLoad(name, k) {
        var o = window[name];
        if (typeof o !== 'function') return false;
        if (o.__apxNarL) return true;
        var w = function () {
            var full = !arguments.length && !q(k);
            var r = o.apply(this, arguments);
            if (full) NAR[k] = '';
            // (2.1.42) هر بازسازی که با متنِ جستجو (یا فهرستِ ازپیش‌فیلترشده) انجام شد، ممکن است فقط همان نتیجه را بسازد
            //  (مثلاً برگشت از «ورودی و خروجیِ جنس»)؛ پس با تغییرِ جستجو، اول فهرستِ کامل ساخته شود.
            else { try { var _qq = q(k); if (_qq) NAR[k] = _qq; } catch (e) {} }
            return r;
        };
        w.__apxNarL = true;
        try { Object.keys(o).forEach(function (kk) { if (!(kk in w)) w[kk] = o[kk]; }); } catch (e) {}
        window[name] = w;
        return true;
    }
    function install() {
        var a = wrapAAF(), b = wrapLoad('loadProductsList', 'products'), c = wrapLoad('loadPersonsList', 'persons');
        return a && b && c;
    }
    if (!install()) { var n = 0, iv = setInterval(function () { if (install() || ++n > 80) clearInterval(iv); }, 300); }

    // فهرستِ کامل (با فیلترهای دیگر) وقتی ردیف‌های موجود فقط نتیجهٔ جستجوی قبلی‌اند
    function unlock(k, el) {
        var nq = q(k);
        if (!NAR[k] || NAR[k] === nq) return;
        var v = el.value;
        try {
            el.value = '';
            if (typeof window.applyAdvancedFilter === 'function') window.applyAdvancedFilter(k);
        } catch (e) {}
        el.value = v;
        NAR[k] = '';
    }
    var T = {};
    document.addEventListener('input', function (e) {
        var el = e.target;
        if (!el || !el.id || el.id.indexOf('global-search-') !== 0) return;
        var oc = el.getAttribute('onkeyup');
        if (!oc) return;
        var id = el.id;
        clearTimeout(T[id]);
        T[id] = setTimeout(function () {
            try {
                var k = id.replace('global-search-', '');
                if (k === 'products' || k === 'persons') unlock(k, el);
                if (typeof el.onkeyup === 'function') el.onkeyup.call(el, { type: 'keyup', target: el, currentTarget: el });
            } catch (x) {}
        }, 120);
    }, true);
    // keyup هم (کیبوردِ کمپیوتر) پیش از جستجو باز شود
    document.addEventListener('keyup', function (e) {
        var el = e.target;
        if (!el || (el.id !== 'global-search-products' && el.id !== 'global-search-persons')) return;
        try { unlock(el.id.replace('global-search-', ''), el); } catch (x) {}
    }, true);
})();

// ============================================================================
// (2.1.41) متن‌های کارت‌ها در موبایل از کارت بیرون نروند و روی هم نیفتند: خانه‌های کارت‌ها
//  «nowrap»ِ جدول را به ارث می‌بردند؛ حالا متن در همان خانه به خطِ بعد می‌رود (عددها یک‌تکه می‌مانند).
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apxCardFit) return;
    window.__apxCardFit = true;
    var X = ':not(#_fit)';
    var st = document.createElement('style'); st.id = 'apx-card-fit';
    st.textContent = [
        'body .apx-li' + X + ' > div{white-space:normal !important;min-width:0;overflow-wrap:anywhere;}',
        'body .apx-li' + X + ' bdi{white-space:nowrap;}',
        'body .apx-li' + X + ' .apx-c6 bdi{display:inline-block;direction:ltr;font-weight:700;}',
        'body .apx-li' + X + ' .apx-c6 small{line-height:1.3;}',
        'body .apx-dir' + X + ' .product-card > div,body .apx-dir' + X + ' .person-card > div{min-width:0;}',
        'body .apx-dir' + X + ' .apx-dval,body .apx-dir' + X + ' .apx-dprice,body .apx-dir' + X + ' .apx-did,body .apx-dir' + X + ' .apx-dtag{white-space:normal !important;overflow-wrap:anywhere;}',
        'body .apx-dir' + X + ' .apx-dval bdi,body .apx-dir' + X + ' .apx-dprice bdi{white-space:nowrap;}',
        'body .apx-dir' + X + ' .apx-dval small,body .apx-dir' + X + ' .apx-dprice small{line-height:1.3;}',
        'body .apx-fl' + X + ' .apx-fv,body .apx-fl' + X + ' .apx-fid{white-space:normal !important;min-width:0;overflow-wrap:anywhere;}',
        'body .apx-fl' + X + ' .apx-fv bdi{white-space:nowrap;}',
        // هدرِ امور مالی (عنوان + تب‌ها) در صفحهٔ ستونی فشرده نشود؛ قبلاً پایینِ تب‌ها زیرِ محتوا می‌رفت (در حالتِ روشن دیده می‌شد)
        'body section.apx-fh-on' + X + ' > .apx-fh,body .apx-fh-tabbar' + X + '{flex-shrink:0 !important;}',
        '@media (max-width:600px){body .apx-fl' + X + ' .apx-fv2 bdi{font-size:12px !important;white-space:normal;overflow-wrap:anywhere;}body .apx-fl' + X + ' .apx-fv2 small{font-size:10.5px !important;}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
})();

// ============================================================================
// (2.1.42) ویرایشِ بلِ فروش یا خریدِ ثبت‌شده: زیرِ فیلدِ «دریافتی/پرداختی»، حسابِ فعلیِ همان شخص
//  (در ارزِ بل، از همان دفترِ حسابِ برنامه buildPersonLedger) با رنگِ زرد نشان داده می‌شود:
//  «قابل دریافت» یعنی شخص به ما بدهکار است، «قابل پرداخت» یعنی ما به شخص بدهکاریم.
//  فقط نمایش است؛ هیچ محاسبه، ذخیره یا حسابی تغییر نمی‌کند. در بلِ تازه نشان داده نمی‌شود.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apxEditPrevBal) return;
    window.__apxEditPrevBal = true;
    var CFG = [
        { sec: 'sales-form', form: 'salesForm', anchor: 'remaining-status', person: 'qs-customer', cur: 'sales-currency', side: 'sale' },
        { sec: 'purchase-form', form: 'purchaseForm', anchor: 'purchase-remaining-status', person: 'qp-supplier', cur: 'purchase-currency', side: 'purchase' }
    ];
    function $(i) { return document.getElementById(i); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    var st = document.createElement('style'); st.id = 'apx-edit-prevbal-css';
    st.textContent = [
        '.apx-prevbal{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;padding:6px 10px;border-radius:8px;',
        'background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.45);color:#b45309;font-size:12.5px;font-weight:600;line-height:1.5;margin-bottom:4px;box-sizing:border-box;}',
        '.apx-prevbal i{color:#f59e0b;}',
        '.apx-prevbal b{font-weight:800;direction:ltr;unicode-bidi:isolate;white-space:nowrap;}',
        'body.dark-mode .apx-prevbal{background:rgba(251,191,36,.12);border-color:rgba(251,191,36,.45);color:#fbbf24;}',
        'body.dark-mode .apx-prevbal i{color:#fbbf24;}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
    function balanceOf(pid, cur) {
        if (pid == null || pid === '' || typeof buildPersonLedger !== 'function' || typeof db === 'undefined' || !db || !db.getPersons) return null;
        var person = (db.getPersons() || []).find(function (p) { return p && p.id == pid; });
        if (!person) return null;
        var L = buildPersonLedger(person) || {};
        var v = parseFloat((L.balances || {})[cur]) || 0;
        return Math.round(v * 100) / 100;
    }
    function money(v, cur) {
        try { if (typeof formatAmountWithCurrency === 'function') return formatAmountWithCurrency(v, cur); } catch (e) {}
        try { if (typeof formatNumber === 'function') return formatNumber(v) + ' ' + cur; } catch (e) {}
        return v + ' ' + cur;
    }
    var last = {};
    function one(c) {
        var form = $(c.form), anchor = $(c.anchor), sec = $(c.sec);
        var box = $('apx-prevbal-' + c.side);
        var editing = !!(form && form.dataset && form.dataset.editId && sec && sec.classList.contains('active'));
        if (!editing || !anchor) { if (box) box.remove(); last[c.side] = ''; return; }
        var pidEl = $(c.person), curEl = $(c.cur);
        var pid = pidEl ? pidEl.value : '';
        if (!pid) {
            try { var tx = (db.getTransactions() || []).find(function (t) { return t && t.id == form.dataset.editId; }); if (tx) pid = c.side === 'sale' ? (tx.customerId != null ? tx.customerId : tx.personId) : (tx.supplierId != null ? tx.supplierId : tx.personId); } catch (e) {}
        }
        var cur = (curEl && curEl.value) || ((typeof _baseCur === 'function') ? _baseCur() : 'AFN');
        var sig = [form.dataset.editId, pid, cur].join('|');
        if (box && last[c.side] === sig) return;
        var bal = null; try { bal = balanceOf(pid, cur); } catch (e) { bal = null; }
        if (bal === null || Math.abs(bal) < 0.005) { if (box) box.remove(); last[c.side] = sig; return; }
        if (!box) { box = document.createElement('div'); box.id = 'apx-prevbal-' + c.side; box.className = 'apx-prevbal'; }
        if (box.parentNode !== anchor.parentNode || box.previousSibling !== anchor) anchor.parentNode.insertBefore(box, anchor.nextSibling);
        var lbl = bal > 0 ? 'قابل دریافت از شخص' : 'قابل پرداخت به شخص';
        box.innerHTML = '<i class="fas fa-wallet"></i><span>حساب قبلی — ' + lbl + ':</span><b>' + esc(money(Math.abs(bal), cur)) + '</b>';
        last[c.side] = sig;
    }
    function tick() { CFG.forEach(function (c) { try { one(c); } catch (e) {} }); }
    setInterval(tick, 700);
    document.addEventListener('change', function (e) { var id = e.target && e.target.id; if (id === 'sales-currency' || id === 'purchase-currency') setTimeout(tick, 50); }, true);
})();

// ============================================================================
// (2.1.43) نوارِ «ثبت توسط / آخرین ویرایش» پایینِ صفحه‌های جزئیات و فورم‌ها: متنِ کوچک‌تر و جمع‌وجورتر
//  (متناسب با هر دستگاه) تا جای کمتری بگیرد. فقط اندازهٔ نوشته/فاصله؛ محتوا همان است.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apxAuditSm) return;
    window.__apxAuditSm = true;
    var st = document.createElement('style'); st.id = 'apx-audit-small';
    st.textContent = [
        'body .pdc-footer:not(.txd-footer):not(#_y),body .txd-footer-center:not(#_y),body #apb-regstamp:not(#_y){font-size:12.5px !important;line-height:1.55 !important;padding:6px 14px !important;gap:6px !important;}',
        'body .pdc-footer:not(.txd-footer):not(#_y) *,body .txd-footer-center:not(#_y) *,body #apb-regstamp:not(#_y) *{font-size:inherit !important;line-height:inherit !important;}',
        'body .pdc-footer:not(#_y) i,body .txd-footer-center:not(#_y) i{font-size:.95em !important;}',
        'body .pdc-footer:not(#_y) strong,body .txd-footer-center:not(#_y) strong{font-weight:700 !important;}',
        'body .txd-footer-center:not(#_y){flex-wrap:wrap;justify-content:center;row-gap:2px !important;border-radius:16px !important;}',
        '@media (max-width:600px){body .pdc-footer:not(.txd-footer):not(#_y),body .txd-footer-center:not(#_y),body #apb-regstamp:not(#_y){font-size:11px !important;padding:5px 10px !important;gap:4px !important;}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
})();

// ============================================================================
// (2.1.43) منوهای شناورِ سه‌نقطه در همهٔ لیست‌ها (اجناس، اشخاص و ...): اگر پایینِ منو از صفحه بیرون
//  می‌افتاد، منو به اندازهٔ لازم بالا می‌آید تا همهٔ عملیات دیده شوند (همان کاری که قبلاً برای منوی
//  خزانه‌ها شد). اگر صفحه از قدِ منو کوتاه‌تر باشد، منو داخلِ صفحه با اسکرول باز می‌شود.
//  فقط جای نمایش؛ خودِ عملیات‌ها و باز/بسته شدنِ منو همان قبلی‌اند. برگه‌های پایینِ صفحهٔ موبایل دست نمی‌خورند.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apxMenuFitAll) return;
    window.__apxMenuFitAll = true;
    var SEL = '.floating-action-toolbar, .clog-action-bar, .person-actions-menu';
    function fitV(el) {
        try {
            if (!el || !el.isConnected) return;
            var cs = getComputedStyle(el);
            if (cs.position !== 'absolute' && cs.position !== 'fixed') return;
            if (el.style.bottom && el.style.bottom !== 'auto') return;          // برگهٔ پایینِ صفحه
            var vh = window.innerHeight || document.documentElement.clientHeight, M = 8;
            var r = el.getBoundingClientRect();
            if (!(r.height > 0)) return;
            if (r.height > vh - 2 * M) { el.style.maxHeight = (vh - 2 * M) + 'px'; el.style.overflowY = 'auto'; r = el.getBoundingClientRect(); }
            var d = 0;
            if (r.bottom > vh - M) d = r.bottom - (vh - M);
            if (r.top - d < M) d = r.top - M;
            if (d <= 0.5) return;
            var t = parseFloat(el.style.top);
            if (isNaN(t)) t = cs.position === 'fixed' ? r.top : r.top + (window.pageYOffset || document.documentElement.scrollTop || 0);
            el.style.top = (t - d) + 'px';
        } catch (e) {}
    }
    function later(el) { requestAnimationFrame(function () { fitV(el); setTimeout(function () { fitV(el); }, 60); }); }
    try {
        new MutationObserver(function (muts) {
            // منوها مستقیماً در body گذاشته می‌شوند؛ فقط همان‌ها بررسی می‌شوند (سبک)
            for (var i = 0; i < muts.length; i++) {
                var mu = muts[i], b = document.body;
                if (mu.type === 'childList') {
                    if (mu.target !== b) continue;
                    for (var j = 0; j < mu.addedNodes.length; j++) { var n = mu.addedNodes[j]; if (n && n.nodeType === 1 && n.matches && n.matches(SEL)) later(n); }
                } else if (mu.target && mu.target.parentNode === b && mu.target.matches && mu.target.matches(SEL) && !mu.target.__apxFitting) {
                    later(mu.target);
                }
            }
        }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    } catch (e) {}
})();

// ============================================================================
// (2.1.43) جستجوی شخص در بل‌های فروش/خرید، دریافت/پرداخت، برگشت‌ها و هر جای دیگری که شخص جستجو
//  و انتخاب می‌شود: روبروی نامِ هر شخص، بیلانسِ نهاییِ همان لحظهٔ او (از همان دفترِ حسابِ برنامه،
//  buildPersonLedger) با رنگِ بیلانس نوشته می‌شود — «باقیدار» (سرخ) یا «طلبکار» (سبز) یا «تسویه».
//  فقط نمایش است؛ انتخابِ شخص، جستجو و هیچ حسابی تغییر نمی‌کند.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apxPsnBal) return;
    window.__apxPsnBal = true;
    var st = document.createElement('style'); st.id = 'apx-psn-bal-css';
    st.textContent = [
        '.apx-psn-bal{font-size:11.5px;font-weight:800;white-space:nowrap;direction:rtl;unicode-bidi:isolate;line-height:1.5;}',
        '.apex-psn-item .apx-psn-bal{margin-right:auto;flex:0 0 auto;}',
        '.apex-psn-item .apex-psn-phone + .apx-psn-bal{margin-right:8px;}',
        '.search-item .apx-psn-bal{display:block;margin-top:2px;}',
        '.apx-psn-bal.apx-due{color:#dc2626;}.apx-psn-bal.apx-cred{color:#16a34a;}.apx-psn-bal.apx-zero{color:#94a3b8;font-weight:700;}',
        'body.dark-mode .apx-psn-bal.apx-due{color:#f87171;}body.dark-mode .apx-psn-bal.apx-cred{color:#4ade80;}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function fmt(v) { try { if (typeof formatNumber === 'function') return formatNumber(v); } catch (e) {} return String(Math.round(v * 100) / 100); }
    function lab(c) { try { if (typeof getCurrencyLabel === 'function') return getCurrencyLabel(c) || c; } catch (e) {} return c; }
    function personOf(pid) {
        try { var l = db.getPersons() || []; for (var i = 0; i < l.length; i++) if (l[i] && l[i].id == pid) return l[i]; } catch (e) {}
        return null;
    }
    // بیلانسِ نهایی: مثبت = شخص باقیدار است، منفی = شخص طلبکار است (همان قاعدهٔ لیستِ اشخاص)
    function badge(pid) {
        var p = personOf(pid); if (!p || typeof buildPersonLedger !== 'function') return null;
        var L = null; try { L = buildPersonLedger(p) || {}; } catch (e) { return null; }
        var b = L.balances || {}, parts = [], due = 0, cred = 0;
        Object.keys(b).forEach(function (c) {
            var v = Math.round((parseFloat(b[c]) || 0) * 100) / 100;
            if (Math.abs(v) < 0.005) return;
            if (v > 0) due++; else cred++;
            parts.push(fmt(Math.abs(v)) + ' ' + lab(c) + ' ' + (v > 0 ? 'باقیدار' : 'طلبکار'));
        });
        var el = document.createElement('span');
        el.className = 'apx-psn-bal ' + (!parts.length ? 'apx-zero' : (due && !cred ? 'apx-due' : (cred && !due ? 'apx-cred' : 'apx-due')));
        el.textContent = parts.length ? parts.join(' · ') : 'تسویه';
        return el;
    }
    function paint(item, pid) {
        if (!item || pid == null || pid === '') return;
        var old = item.querySelector('.apx-psn-bal'); if (old) old.remove();
        var b = badge(pid); if (!b) return;
        item.appendChild(b);
    }
    // ۱) فهرستِ یکپارچهٔ جستجوی شخص در بل‌ها (apex-psn)
    function paintDD(dd) { var it = dd.querySelectorAll('.apex-psn-item[data-pid]'); for (var i = 0; i < it.length && i < 12; i++) if (!it[i].querySelector('.apx-psn-bal')) paint(it[i], it[i].getAttribute('data-pid')); }
    var ddObs = null;
    function hookDD() {
        var dd = document.getElementById('_apex_psn_dd'); if (!dd) return false;
        if (dd.__apxBal) return true; dd.__apxBal = 1;
        try { ddObs = new MutationObserver(function () { paintDD(dd); }); ddObs.observe(dd, { childList: true }); } catch (e) {}
        paintDD(dd); return true;
    }
    var n1 = 0, t1 = setInterval(function () { if (hookDD() && ++n1 > 2) clearInterval(t1); if (n1 === 0 && document.readyState === 'complete') {} }, 800);
    try { new MutationObserver(function (m) { for (var i = 0; i < m.length; i++) for (var j = 0; j < m[i].addedNodes.length; j++) if (m[i].addedNodes[j].id === '_apex_psn_dd') hookDD(); }).observe(document.body || document.documentElement, { childList: true }); } catch (e) {}
    // ۲) فهرست‌های کشوییِ قدیمی‌تر (renderSearchResults) — شناسهٔ هر ردیف از همان فهرست گرفته می‌شود
    function wrapRSR() {
        var f = window.renderSearchResults; if (typeof f !== 'function' || f.__apxBal) return !!f;
        var w = function (list, container) {
            var r = f.apply(this, arguments);
            try {
                if (container && Array.isArray(list)) {
                    var items = container.querySelectorAll('.search-item');
                    for (var i = 0; i < items.length && i < list.length && i < 30; i++) {
                        var p = list[i]; if (!p || p.id == null || !p.name) continue;
                        items[i].setAttribute('data-pid', p.id);
                        paint(items[i], p.id);
                    }
                }
            } catch (e) {}
            return r;
        };
        w.__apxBal = true; window.renderSearchResults = w; return true;
    }
    var n2 = 0, t2 = setInterval(function () { if (wrapRSR() || ++n2 > 60) clearInterval(t2); }, 500);
    wrapRSR();
})();

// ============================================================================
//  (APEX 2.1.44) سه دکمهٔ تازه در بلِ فروش و بلِ خرید — بعد از «ثبت جنس»
//   • «سطر جدید»  : فورمِ کوچک؛ یک قلمِ دلخواه (جنس یا خدمت) بدونِ انتخاب از گدام یا
//                   فهرستِ خدمات به لیستِ بل افزوده می‌شود. این قلم دقیقاً مثلِ «خدمت»
//                   ذخیره می‌شود (productId = SVC-X…، isService) تا همهٔ محاسبه‌ها
//                   (حسابِ شخص، معاملات، راپورِ مفاد، چاپ) همان راهِ آزموده‌شدهٔ خدمات
//                   را بروند و موجودیِ گدام هیچ تغییری نکند.
//   • «اسکن بارکد»: کمرهٔ موبایل (با اجازهٔ کاربر) بارکد را می‌خواند و جنس دقیقاً مثلِ
//                   بارکدخوانِ کمپیوتر به بل افزوده می‌شود. اگر کمره اجازه نداشت، از راهِ
//                   «عکس گرفتن از بارکد» کار می‌کند (بدونِ نیاز به نسخهٔ تازهٔ اپ).
//   • «تبدیل ارز» : فورمِ کوچکِ تبدیل به نرخِ روز (از سیستم یا دستی)؛ مبلغِ تبدیل‌شده
//                   در صورتِ نیاز با همان «سطر جدید» به بل افزوده می‌شود.
//  هیچ منطقِ ثبت، حساب یا گزارشی تغییر نکرده است؛ فقط سطرِ بل ساخته می‌شود.
// ============================================================================
(function () {
    if (typeof document === 'undefined' || window.__apxBillTools) return;
    window.__apxBillTools = true;
    var d = document;
    function $(id) { return d.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function toEn(s) {
        return String(s == null ? '' : s)
            .replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); })
            .replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); })
            .replace(/[٫]/g, '.').replace(/[٬،,]/g, '').replace(/[×xX]/g, '*').replace(/[÷]/g, '/');
    }
    // ماشین‌حسابِ داخلِ فیلد: فقط عدد و + - * / ( ) — هیچ کدِ دیگری اجرا نمی‌شود
    function calc(v) {
        var s = toEn(v).replace(/\s+/g, '');
        if (s === '') return 0;
        if (!/^[0-9.+\-*/()]+$/.test(s)) return NaN;
        try { var r = Function('"use strict";return (' + s + ');')(); return (typeof r === 'number' && isFinite(r)) ? r : NaN; } catch (e) { return NaN; }
    }
    function R(n, p) { var m = Math.pow(10, p == null ? 6 : p); return Math.round((+n || 0) * m) / m; }
    function fmt(n) { try { return (typeof formatNumber === 'function') ? formatNumber(n) : String(R(n, 2)); } catch (e) { return String(R(n, 2)); } }
    function toast(msg, err) {
        try { if (typeof showToast === 'function') { showToast(msg, err ? 'error' : 'success'); return; } } catch (e) {}
        try { if (typeof ssbShowMsg === 'function') { ssbShowMsg(msg, !!err); return; } } catch (e) {}
    }
    function baseCur() { try { return (typeof _baseCur === 'function') ? _baseCur() : 'AFN'; } catch (e) { return 'AFN'; } }
    function billCur(isP) { var el = $(isP ? 'purchase-currency' : 'sales-currency'); return (el && el.value) || baseCur(); }
    function curList() {
        var out = [];
        try {
            if (typeof CurrencySystem !== 'undefined' && CurrencySystem.getCurrencies) {
                (CurrencySystem.getCurrencies() || []).forEach(function (c) { if (c && c.code) out.push({ code: c.code, name: c.name || c.code }); });
            }
        } catch (e) {}
        if (!out.length) {
            var sel = $('sales-currency');
            if (sel) Array.prototype.forEach.call(sel.options, function (o) { if (o.value) out.push({ code: o.value, name: o.textContent || o.value }); });
        }
        if (!out.length) out = [{ code: 'AFN', name: 'افغانی' }, { code: 'USD', name: 'دالر' }];
        return out;
    }
    function isMobile() { try { return window.matchMedia('(max-width: 768px), (hover: none) and (pointer: coarse)').matches; } catch (e) { return false; } }

    // ── استایل ────────────────────────────────────────────────────────────────
    function css() {
        if ($('apx-bt-css')) return;
        var s = d.createElement('style'); s.id = 'apx-bt-css';
        s.textContent = [
            '.bill-pill.apx-bt-new i{color:#059669}.bill-pill.apx-bt-scan i{color:#7c3aed}.bill-pill.apx-bt-fx i{color:#d97706}',
            '.apx-bt-modal .modal-content.ble-modal-content{max-width:min(460px,calc(100vw - 24px))}',
            '.apx-bt-modal .apx-bt-body{display:flex;flex-direction:column;gap:10px;background:transparent}',
            '.apx-bt-modal .bill-field{min-height:50px;padding:0 12px;gap:8px}',
            '.apx-bt-modal .bill-field>input{padding:12px 2px;font-size:1rem}',
            '.apx-bt-modal .apx-bt-lbl{flex:0 0 auto;font-weight:800;color:var(--bill-navy-2,#1e293b);white-space:nowrap;font-size:.92rem}',
            '.apx-bt-modal .apx-bt-num{text-align:center;direction:ltr}',
            '.apx-bt-modal .apx-bt-calc{flex:0 0 auto;border:none;background:transparent;color:var(--bill-navy,#1e3a5f);cursor:pointer;width:34px;height:34px;border-radius:8px;font-size:1rem;display:inline-flex;align-items:center;justify-content:center}',
            '.apx-bt-modal .apx-bt-calc:hover{background:rgba(30,58,95,.08)}',
            '.apx-bt-modal .apx-bt-cur{flex:0 0 auto;width:auto;min-width:72px;max-width:46%;background:#e2e8f0;color:#0f172a;border:none;border-radius:8px;padding:6px 10px;margin:0;font-weight:700;font-size:.9rem;direction:ltr;text-align:center;cursor:pointer}',
            '.apx-bt-modal .apx-bt-curtag{flex:0 0 auto;background:#e2e8f0;color:#0f172a;border-radius:8px;padding:6px 10px;font-weight:700;font-size:.9rem;direction:ltr}',
            '.apx-bt-modal .apx-bt-ops{display:inline-flex;flex:0 0 auto;border-radius:8px;overflow:hidden}',
            '.apx-bt-modal .apx-bt-op{border:none;background:#e2e8f0;color:#334155;width:34px;height:34px;font-size:1.15rem;cursor:pointer;font-family:inherit;line-height:1}',
            '.apx-bt-modal .apx-bt-op.is-on{background:var(--bill-navy,#1e3a5f);color:#fff}',
            '.apx-bt-modal .apx-bt-sum{display:flex;justify-content:space-between;align-items:center;font-weight:800;color:var(--bill-navy-2,#1e293b);padding:2px 4px}',
            '.apx-bt-modal .apx-bt-sum bdi{direction:ltr}',
            '.apx-bt-modal .apx-bt-hint{font-size:.8rem;color:#64748b;padding:0 4px;line-height:1.6}',
            '.apx-bt-modal .bill-field.apx-bt-bad{border-color:#dc2626!important;box-shadow:0 0 0 1px #dc2626 inset}',
            '.apx-bt-modal .modal-footer.bill-footer{justify-content:center}',
            '.apx-bt-modal .modal-footer .bill-footer-actions{width:100%;justify-content:center;flex-wrap:wrap}',
            '.apx-bt-modal .bill-btn-save,.apx-bt-modal .bill-btn-cancel{min-width:150px;justify-content:center;display:inline-flex;align-items:center;gap:8px}',
            '.apx-bt-modal .bill-btn-cancel{background:#e2e8f0;color:#1e293b;border:none;border-radius:9px;padding:11px 20px;font-weight:700;cursor:pointer}',
            '.apx-bt-modal .apx-bt-cam{position:relative;width:100%;aspect-ratio:4/3;background:#0f172a;border-radius:12px;overflow:hidden}',
            '.apx-bt-modal .apx-bt-cam video{width:100%;height:100%;object-fit:cover;display:block}',
            '.apx-bt-modal .apx-bt-frame{position:absolute;left:8%;right:8%;top:30%;bottom:30%;border:2px solid rgba(255,255,255,.85);border-radius:10px;box-shadow:0 0 0 999px rgba(0,0,0,.28);pointer-events:none}',
            '.apx-bt-modal .apx-bt-line{position:absolute;left:10%;right:10%;top:50%;height:2px;background:#ef4444;box-shadow:0 0 8px #ef4444;pointer-events:none;animation:apxBtScan 1.6s ease-in-out infinite}',
            '@keyframes apxBtScan{0%,100%{transform:translateY(-34px)}50%{transform:translateY(34px)}}',
            '.apx-bt-modal .apx-bt-camoff{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#e2e8f0;text-align:center;padding:16px;font-size:.95rem;line-height:1.7}',
            '.apx-bt-modal .apx-bt-camoff i{font-size:2.2rem;color:#94a3b8}',
            '.apx-bt-modal .apx-bt-status{min-height:24px;text-align:center;font-weight:700;color:var(--bill-navy-2,#1e293b)}',
            '.apx-bt-modal .apx-bt-status.ok{color:#059669}.apx-bt-modal .apx-bt-status.err{color:#dc2626}',
            '.apx-bt-modal .apx-bt-btnrow{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}',
            '.apx-bt-modal .apx-bt-btnrow button{flex:1 1 140px}',
            'body.dark-mode .apx-bt-modal .apx-bt-lbl,body.dark-mode .apx-bt-modal .apx-bt-sum,body.dark-mode .apx-bt-modal .apx-bt-status{color:#e2e8f0}',
            'body.dark-mode .apx-bt-modal .apx-bt-cur,body.dark-mode .apx-bt-modal .apx-bt-curtag,body.dark-mode .apx-bt-modal .apx-bt-op{background:#334155;color:#f1f5f9}',
            'body.dark-mode .apx-bt-modal .apx-bt-op.is-on{background:#3b82f6;color:#fff}',
            'body.dark-mode .apx-bt-modal .apx-bt-calc{color:#93c5fd}',
            'body.dark-mode .apx-bt-modal .bill-btn-cancel{background:#334155;color:#f1f5f9}',
            'body.dark-mode .apx-bt-modal .apx-bt-hint{color:#94a3b8}',
            // (2.1.44) موبایل/اندروید: در نتایجِ جستجوی جنس داخلِ بل، بارکد کنارِ نام دیده نشود
            //  (تطبیقِ بارکد در پشتِ صحنه مثلِ قبل کار می‌کند؛ ساخت و تنظیماتِ بارکد دست‌نخورده)
            '@media (max-width:768px),(hover:none) and (pointer:coarse){#_psr_body_dd .apx-psr-code,.product-search-results .apx-psr-code{display:none!important}}',
            // پمپ استیشن: سطرِ دلخواهِ کارتی — همان شکلِ سطرهای تیل
            '.ps-items-table tbody tr.apx-adhoc-card{display:grid;grid-template-columns:54px minmax(0,1fr);height:auto!important;max-height:none!important;overflow:visible!important;border-bottom:1px solid var(--bill-line,#d8dee9)}',
            '.ps-items-table tbody tr.apx-adhoc-card>td{border:none!important;padding:0!important;background:transparent!important;display:block;height:auto!important;max-height:none!important;overflow:visible!important;white-space:normal!important;width:auto!important;min-width:0!important;max-width:100%!important}',
            '.ps-items-table tbody tr.apx-adhoc-card>td.apx-ac-num{display:flex!important;flex-direction:column;align-items:center;justify-content:flex-start;gap:6px;padding:8px 0!important;border-left:1px solid var(--bill-line,#d8dee9)!important}',
            '.ps-items-table tbody tr.apx-adhoc-card>td.apx-ac-fields{background:var(--bill-card,#fff)!important}',
            'body.dark-mode .ps-items-table tbody tr.apx-adhoc-card>td.apx-ac-fields{background:#1e293b!important}',
            '.apx-ac-grid .apx-ac-title .product-search-wrapper{flex:1 1 auto;min-width:0}',
            '.apx-ac-grid .apx-ac-title .product-search-input{width:100%;border:0!important;background:transparent!important;box-shadow:none!important;padding:11px 2px;font-weight:700;color:inherit}',
            '.apx-ac-grid .ps-f>input{text-align:center;direction:ltr;min-width:0}',
            '.apx-ac-grid .ps-f .ps-ph{font-size:.8rem}',
            '@media (max-width:900px){.ps-items-table tbody tr.apx-adhoc-card{grid-template-columns:44px minmax(0,1fr)}.apx-ac-grid .apx-ac-title{grid-column:1/-1}}',
            '@media (max-width:600px){.apx-bt-modal .modal-content.ble-modal-content{margin:auto 0 0!important;max-width:100%!important;width:100%!important;min-width:0!important;border-radius:16px 16px 0 0!important;position:fixed;left:0;right:0;bottom:0;max-height:92vh;overflow:auto}',
            '.apx-bt-modal .ble-header{border-radius:16px 16px 0 0}.apx-bt-modal .modal-body{padding:12px 12px}.apx-bt-modal .bill-btn-save,.apx-bt-modal .bill-btn-cancel{min-width:0;flex:1 1 auto}}'
        ].join('\n');
        (d.head || d.documentElement).appendChild(s);
    }

    // ── دکمه‌ها در نوارِ عملیاتِ بل (بعد از «ثبت جنس»، پیش از «مجموعه») ──
    function pills(isP) {
        var k = isP ? 'true' : 'false';
        return '<button type="button" class="bill-pill apx-bt-pill apx-bt-new" onclick="apxBillNewRow(' + k + ')" title="افزودن سطرِ دلخواه (جنس یا خدمت) به لیستِ بل"><i class="fas fa-list-ul"></i> سطر جدید</button>' +
            '<button type="button" class="bill-pill apx-bt-pill apx-bt-scan" onclick="apxBillScan(' + k + ')" title="اسکنِ بارکد با کمره"><i class="fas fa-barcode"></i> اسکن بارکد</button>' +
            '<button type="button" class="bill-pill apx-bt-pill apx-bt-fx" onclick="apxBillFx(' + k + ')" title="تبدیل ارز به نرخِ روز"><i class="fas fa-exchange-alt"></i> تبدیل ارز</button>';
    }
    function injectPills() {
        [['salesForm', false], ['purchaseForm', true]].forEach(function (x) {
            var f = $(x[0]); if (!f) return;
            var bar = f.querySelector('.bill-actionbar'); if (!bar || bar.querySelector('.apx-bt-pill')) return;
            var g = bar.querySelector(':scope > .bill-grand');
            var tmp = d.createElement('div'); tmp.innerHTML = pills(x[1]);
            while (tmp.firstChild) bar.insertBefore(tmp.firstChild, g || null);
        });
    }

    // ── پنجرهٔ کوچک (همان ظاهرِ فورمِ کوچکِ «ویرایشِ قلم در بل») ──
    function closeModal() {
        stopCam();
        var m = $('apx-bt-modal'); if (m) m.remove();
    }
    function openModal(title, bodyHtml, footHtml) {
        closeModal(); css();
        var ov = d.createElement('div');
        ov.className = 'modal ble-modal apx-bt-modal';
        ov.id = 'apx-bt-modal';
        ov.style.display = 'block';
        ov.innerHTML =
            '<div class="modal-content wh-modal-content ble-modal-content">' +
                '<div class="bill-header-bar ble-header">' +
                    '<button type="button" class="btn-back-header" data-apx-close data-close title="برگشت"><i class="fas fa-arrow-right"></i></button>' +
                    '<h3 class="bill-header-title">' + esc(title) + '</h3>' +
                '</div>' +
                '<div class="modal-body"><div class="bill-layout apx-bt-body">' + bodyHtml + '</div></div>' +
                (footHtml ? '<div class="modal-footer bill-footer"><span class="bill-footer-actions">' + footHtml + '</span></div>' : '') +
            '</div>';
        ov.addEventListener('click', function (e) { if (e.target === ov) closeModal(); });
        d.body.appendChild(ov);
        return ov;
    }
    function numField(id, icon, label, val, tag, extra) {
        return '<div class="bill-field apx-bt-f">' +
            '<i class="' + icon + ' bill-field-icon"></i>' +
            '<span class="apx-bt-lbl">' + esc(label) + '</span>' +
            '<input type="text" inputmode="decimal" autocomplete="off" id="' + id + '" class="apx-bt-num" value="' + esc(val) + '" placeholder="0">' +
            (tag ? '<span class="apx-bt-curtag">' + esc(tag) + '</span>' : '') +
            (extra || '') +
            '<button type="button" class="apx-bt-calc" tabindex="-1" data-calc="' + id + '" title="ماشین‌حساب: مثلاً 12*50 یا 700+80 بنویسید"><i class="fas fa-calculator"></i></button>' +
        '</div>';
    }
    function wireCalc(ov, onChange) {
        ov.querySelectorAll('.apx-bt-num').forEach(function (inp) {
            var done = function () {
                var raw = String(inp.value || '').trim();
                if (raw === '') return;
                var n = calc(raw);
                var f = inp.closest('.bill-field');
                if (isNaN(n)) { if (f) f.classList.add('apx-bt-bad'); return; }
                if (f) f.classList.remove('apx-bt-bad');
                if (/[+\-*/()×÷]/.test(toEn(raw).replace(/^-/, ''))) inp.value = String(R(n, 6));
                if (onChange) onChange(inp);
            };
            inp.addEventListener('blur', done);
            inp.addEventListener('input', function () { var f = inp.closest('.bill-field'); if (f) f.classList.remove('apx-bt-bad'); if (onChange) onChange(inp); });
            inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); done(); } });
        });
        ov.querySelectorAll('.apx-bt-calc').forEach(function (b) {
            b.addEventListener('click', function () {
                var inp = $(b.getAttribute('data-calc')); if (!inp) return;
                var n = calc(inp.value);
                var f = inp.closest('.bill-field');
                if (isNaN(n)) { if (f) f.classList.add('apx-bt-bad'); toast('محاسبه درست نیست؛ فقط عدد و + − × ÷ بنویسید', true); return; }
                if (f) f.classList.remove('apx-bt-bad');
                inp.value = String(R(n, 6));
                if (onChange) onChange(inp);
                try { inp.focus(); } catch (e) {}
            });
        });
    }

    // ── ساختِ سطرِ دلخواه در بل (همان شکلِ سطرِ «خدمت») ──
    function newKey() { return 'X' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    function isAdhocId(v) { return /^SVC-X/.test(String(v == null ? '' : v)); }
    function buildRow(isP, o) {
        var key = o.key || newKey();
        var tr = d.createElement('tr');
        var qty = R(o.qty, 6), price = R(o.price, 6), disc = R(o.disc, 6);
        var nameCell = '<div class="product-search-wrapper" style="position:relative;">' +
            '<input type="text" class="product-search-input form-control" value="' + esc(o.title) + '" readonly>' +
            '<input type="hidden" class="' + (isP ? 'purchase-item-product' : 'item-product') + '" value="SVC-' + key + '">' +
            '</div>';
        var tbx = bodyOf(isP);
        if (tbx && tbx.closest && tbx.closest('.ps-items-table')) {
            // پمپ استیشن: سطرهای بل کارتی‌اند؛ سطرِ دلخواه هم به همان شکلِ کارتی (همان کلاس‌های ps-f)
            var P = isP ? 'purchase-item-' : 'item-';
            var upd = isP ? 'updatePurchaseItemTotal(this)' : 'updateItemTotal(this)';
            tr.className = (isP ? 'purchase-item-row' : 'item-row') + ' apx-adhoc-card';
            tr.innerHTML =
                '<td class="apx-ac-num"><span class="ps-num">1</span>' +
                    '<button type="button" class="ps-row-del" tabindex="-1" onclick="' + (isP ? 'removePurchaseItem(this)' : 'removeItem(this)') + '" title="حذف سطر"><i class="fas fa-trash"></i></button></td>' +
                '<td class="apx-ac-fields"><div class="ps-grid apx-ac-grid">' +
                    '<div class="ps-f apx-ac-title" title="عنوان">' + nameCell.replace('class="product-search-input form-control"', 'class="product-search-input"') + '</div>' +
                    '<label class="ps-f" title="مقدار - تعداد"><i class="fas fa-list-ol"></i><span class="ps-ph">مقدار</span><input type="number" class="' + P + 'quantity" value="' + qty + '" min="0" step="any" onchange="' + upd + '" oninput="' + upd + '"></label>' +
                    (isP ? '<label class="ps-f" title="واحد"><i class="far fa-clone"></i><span class="ps-ph">واحد</span><input type="text" class="purchase-item-unit" value="' + esc(o.unit || 'عدد') + '"></label>'
                         : '<div class="ps-f ps-f-ro" title="واحد"><i class="far fa-clone"></i><span class="ps-ph">واحد</span><span class="item-unit ps-total-val">' + esc(o.unit || 'عدد') + '</span></div>') +
                    '<label class="ps-f" title="قیمت"><i class="fas fa-tag"></i><span class="ps-ph">قیمت</span><input type="number" class="' + P + 'price" step="any" value="' + price + '" onchange="' + upd + '" oninput="' + upd + '"></label>' +
                    '<label class="ps-f" title="تخفیف"><i class="fas fa-percent"></i><span class="ps-ph">تخفیف</span><input type="number" class="' + P + 'discount" step="any" value="' + disc + '" onchange="' + upd + '" oninput="' + upd + '"></label>' +
                    '<div class="ps-f ps-f-ro" title="مجموعه"><i class="fas fa-cube"></i><span class="ps-ph">مجموعه</span><span class="' + P + 'total ps-total-val" data-raw="0"></span></div>' +
                '</div></td>';
        } else if (isP) {
            tr.className = 'purchase-item-row';
            tr.innerHTML =
                '<td style="text-align:center;"></td>' +
                '<td>' + nameCell + '</td>' +
                '<td><input type="number" class="purchase-item-quantity" value="' + qty + '" min="0" step="any" onchange="updatePurchaseItemTotal(this)" oninput="updatePurchaseItemTotal(this)" style="width:100%;"></td>' +
                '<td><input type="text" class="purchase-item-unit" value="' + esc(o.unit || 'عدد') + '" style="width:100%;"></td>' +
                '<td><input type="number" class="purchase-item-price" step="0.01" value="' + price + '" onchange="updatePurchaseItemTotal(this)" oninput="updatePurchaseItemTotal(this)" style="width:100%;"></td>' +
                '<td><input type="number" class="purchase-item-discount" value="' + disc + '" step="0.01" onchange="updatePurchaseItemTotal(this)" oninput="updatePurchaseItemTotal(this)" style="width:100%;"></td>' +
                '<td><span class="purchase-item-total">۰</span></td>' +
                '<td><button type="button" class="btn-icon btn-danger" onclick="removePurchaseItem(this)"><i class="fas fa-trash"></i></button></td>';
        } else {
            tr.className = 'item-row';
            tr.innerHTML =
                '<td style="width:36px;text-align:center;"></td>' +
                '<td style="min-width:280px;width:100%;flex:1;">' + nameCell + '</td>' +
                '<td style="width:70px;"><input type="number" class="item-quantity" value="' + qty + '" min="0" step="any" onchange="updateItemTotal(this)" oninput="updateItemTotal(this)" style="width:100%;"></td>' +
                '<td style="width:50px;"><span class="item-unit">' + esc(o.unit || 'عدد') + '</span></td>' +
                '<td style="width:90px;"><input type="number" class="item-price" step="0.01" value="' + price + '" onchange="updateItemTotal(this)" oninput="updateItemTotal(this)" style="width:100%;"></td>' +
                '<td style="width:75px;"><input type="number" class="item-discount" value="' + disc + '" step="0.01" onchange="updateItemTotal(this)" oninput="updateItemTotal(this)" style="width:100%;"></td>' +
                '<td style="width:110px;"><span class="item-total" data-raw="0">۰</span></td>' +
                '<td style="width:50px;"><button type="button" class="btn-icon btn-danger" onclick="removeItem(this)"><i class="fas fa-trash"></i></button></td>';
        }
        tr.dataset.serviceId = key;
        tr.dataset.apxAdhoc = '1';
        tr.dataset.unitType = 'primary';
        tr.dataset.secondaryFactor = '';
        if (o.details) tr.dataset.lineDetails = String(o.details);
        if (o.lineCost != null && String(o.lineCost) !== '') tr.dataset.lineCost = String(o.lineCost);
        return tr;
    }
    function rowSel(isP) { return isP ? '.purchase-item-row' : '.item-row'; }
    function hidSel(isP) { return isP ? '.purchase-item-product' : '.item-product'; }
    function bodyOf(isP) { return $(isP ? 'purchase-items-body' : 'sales-items-body'); }
    function isEmptyRow(r, isP) {
        if (!r || (r.dataset && r.dataset.wastage === '1')) return false;
        var h = r.querySelector(hidSel(isP));
        if (h && h.value) return false;
        var f = r.querySelector('.ps-fuel'); if (f && f.value) return false;
        var pr = r.querySelector(isP ? '.purchase-item-price' : '.item-price');
        var pv = pr ? String(pr.value || '').trim() : '';
        return !pv || pv === '0';
    }
    function recalcRow(tr, isP) {
        var p = tr.querySelector(isP ? '.purchase-item-price' : '.item-price');
        try {
            if (isP) { if (typeof updatePurchaseItemTotal === 'function') updatePurchaseItemTotal(p); }
            else if (typeof updateItemTotal === 'function') updateItemTotal(p);
        } catch (e) { console.warn('apx row total:', e); }
    }
    function renumber(isP) {
        try {
            if (isP) { if (typeof updatePurchaseRowNumbers === 'function') updatePurchaseRowNumbers(); }
            else if (typeof updateRowNumbers === 'function') updateRowNumbers();
        } catch (e) {}
    }
    function totals(isP) {
        try {
            if (isP) { if (typeof calculatePurchaseTotal === 'function') calculatePurchaseTotal(); }
            else if (typeof calculateSalesTotal === 'function') calculateSalesTotal();
        } catch (e) {}
    }
    function addRowToBill(isP, o) {
        var tb = bodyOf(isP); if (!tb) return null;
        // سطرهای خالی برداشته می‌شوند (مثلِ افزودنِ خدمت) و پس از سطرِ تازه یک سطرِ خالی می‌ماند
        Array.prototype.slice.call(tb.querySelectorAll(rowSel(isP))).forEach(function (r) { if (isEmptyRow(r, isP)) r.remove(); });
        var tr = buildRow(isP, o);
        var waste = tb.querySelector(rowSel(isP) + '[data-wastage="1"]');
        tb.insertBefore(tr, waste || null);
        renumber(isP);
        recalcRow(tr, isP);
        totals(isP);
        try { if (isP) { if (typeof addPurchaseItem === 'function') addPurchaseItem(); } else if (typeof addSalesItem === 'function') addSalesItem(); } catch (e) {}
        renumber(isP);
        return tr;
    }

    // ── «سطر جدید» ──
    var UNITS = ['عدد', 'دانه', 'جوره', 'بسته', 'کارتن', 'کارتون', 'کیلو', 'گرام', 'سیر', 'متر', 'لیتر', 'ساعت', 'روز', 'ماه', 'خدمت'];
    window.apxBillNewRow = function (isP, pre) {
        isP = !!isP; pre = pre || {};
        var cur = billCur(isP);
        var body =
            '<div class="bill-field apx-bt-f"><i class="fas fa-pen bill-field-icon"></i>' +
                '<input type="text" id="apx-nr-title" autocomplete="off" placeholder="عنوان (نامِ جنس یا خدمت)" value="' + esc(pre.title || '') + '"></div>' +
            numField('apx-nr-qty', 'fas fa-list-ol', 'مقدار - تعداد', pre.qty != null ? pre.qty : 1) +
            '<div class="bill-field apx-bt-f"><i class="far fa-clone bill-field-icon"></i><span class="apx-bt-lbl">واحد</span>' +
                '<input type="text" id="apx-nr-unit" list="apx-nr-units" autocomplete="off" value="' + esc(pre.unit || 'عدد') + '">' +
                '<datalist id="apx-nr-units">' + UNITS.map(function (u) { return '<option value="' + esc(u) + '">'; }).join('') + '</datalist></div>' +
            numField('apx-nr-price', 'fas fa-tag', (isP ? 'قیمت خرید' : 'قیمت فروش'), pre.price != null ? pre.price : '', cur) +
            numField('apx-nr-disc', 'fas fa-percent', 'تخفیف', pre.disc != null ? pre.disc : 0, cur) +
            '<div class="bill-field bill-field-textarea apx-bt-f"><textarea id="apx-nr-det" rows="2" placeholder="شرح در فاکتور (اختیاری)">' + esc(pre.details || '') + '</textarea></div>' +
            '<div class="apx-bt-sum"><span>مجموعهٔ این سطر</span><span><bdi id="apx-nr-sum">0</bdi> ' + esc(cur) + '</span></div>';
        var foot = '<button type="button" class="bill-btn-save" id="apx-nr-add"><i class="fas fa-plus"></i> افزودن ردیف به لیست</button>';
        var ov = openModal('سطر جدید', body, foot);
        var sum = function () {
            var q = calc($('apx-nr-qty').value), p = calc($('apx-nr-price').value), ds = calc($('apx-nr-disc').value);
            var t = (isNaN(q) || isNaN(p)) ? 0 : q * p - (isNaN(ds) ? 0 : ds);
            $('apx-nr-sum').textContent = fmt(R(t, 2));
        };
        wireCalc(ov, sum); sum();
        var bad = function (id, msg) {
            var el = $(id), f = el && el.closest('.bill-field');
            if (f) f.classList.add('apx-bt-bad');
            toast(msg, true);
            try { el.focus(); } catch (e) {}
            return false;
        };
        $('apx-nr-title').addEventListener('input', function () { var f = this.closest('.bill-field'); if (f) f.classList.remove('apx-bt-bad'); });
        $('apx-nr-add').addEventListener('click', function () {
            var title = String($('apx-nr-title').value || '').trim();
            var q = calc($('apx-nr-qty').value), p = calc($('apx-nr-price').value), ds = calc($('apx-nr-disc').value || '0');
            if (!title) return bad('apx-nr-title', 'عنوانِ سطر را بنویسید');
            if (isNaN(q) || !(q > 0)) return bad('apx-nr-qty', 'مقدار/تعداد باید بیشتر از صفر باشد');
            if (isNaN(p) || !(p > 0)) return bad('apx-nr-price', (isP ? 'قیمت خرید' : 'قیمت فروش') + ' باید بیشتر از صفر باشد');
            if (isNaN(ds) || ds < 0) return bad('apx-nr-disc', 'تخفیف درست نیست');
            if (ds > q * p) return bad('apx-nr-disc', 'تخفیف از مجموعهٔ سطر بیشتر است');
            var unit = String($('apx-nr-unit').value || '').trim() || 'عدد';
            var det = String($('apx-nr-det').value || '').trim();
            var tr = addRowToBill(isP, { title: title, qty: q, unit: unit, price: p, disc: ds, details: det });
            closeModal();
            if (tr) toast('«' + title + '» به لیستِ بل افزوده شد');
        });
        setTimeout(function () { var t = $('apx-nr-title'); if (t && !pre.title) { try { t.focus(); } catch (e) {} } }, 60);
    };

    // ── بازکردنِ بلِ ذخیره‌شده: سطرهای دلخواه با همان شکل و «شرح در فاکتور» برگردند ──
    function itemToRow(it) {
        return {
            key: String(it.productId).slice(4), title: it.productName || '', qty: it.quantity, unit: it.unit || 'عدد',
            price: it.price, disc: it.discount || 0, details: it.details || '',
            lineCost: (it.lineCost != null ? it.lineCost : null)
        };
    }
    function restoreAdhoc(tx) {
        var isP = tx.type === 'خرید';
        var items = (tx.items || []).filter(function (it) { return it && !it.isWastage; });
        if (!items.some(function (it) { return isAdhocId(it.productId); })) return;
        var formId = isP ? 'purchaseForm' : 'salesForm';
        var tries = 0;
        var tick = function () {
            tries++;
            var form = $(formId), tb = bodyOf(isP);
            var rows = tb ? Array.prototype.slice.call(tb.querySelectorAll(rowSel(isP))).filter(function (r) { return !(r.dataset && r.dataset.wastage === '1'); }) : [];
            if (!(form && String(form.dataset.editId || '') === String(tx.id) && rows.length >= items.length)) { if (tries < 80) setTimeout(tick, 60); return; }
            setTimeout(function () {
                var rs = Array.prototype.slice.call(tb.querySelectorAll(rowSel(isP))).filter(function (r) { return !(r.dataset && r.dataset.wastage === '1'); });
                var changed = false;
                items.forEach(function (it, i) {
                    if (!isAdhocId(it.productId)) return;
                    var old = rs[i]; if (!old) return;
                    var h = old.querySelector(hidSel(isP));
                    if (old.dataset.apxAdhoc === '1' && h && h.value === String(it.productId)) return;
                    var nr = buildRow(isP, itemToRow(it));
                    old.parentNode.replaceChild(nr, old);
                    recalcRow(nr, isP);
                    changed = true;
                });
                if (changed) { renumber(isP); totals(isP); }
            }, 160);
        };
        setTimeout(tick, 120);
    }
    var editWrapped = false;
    function wrapEdit() {
        var orig = window.editTransaction;
        if (editWrapped || typeof orig !== 'function' || orig.__apxBt) return;
        editWrapped = true;
        var w = function (id) {
            var r = orig.apply(this, arguments);
            try {
                var tx = (db.getTransactions ? db.getTransactions() : []).find(function (t) { return String(t.id) === String(id); });
                if (tx && (tx.type === 'فروش' || tx.type === 'خرید' || tx.type === 'پیش‌فاکتور')) restoreAdhoc(tx);
            } catch (e) { console.warn('apx adhoc restore:', e); }
            return r;
        };
        w.__apxBt = true;
        window.editTransaction = w;
    }

    // ── «تبدیل ارز» ──
    var fxSt = { op: 'multiply' };
    function sysRate(f, t) {
        if (!f || !t) return 0;
        if (f === t) return 1;
        try { if (typeof CurrencySystem !== 'undefined' && CurrencySystem.convert) { var r = CurrencySystem.convert(1, f, t, 'rate'); if (r != null && r > 0) return r; } } catch (e) {}
        return 0;
    }
    window.apxBillFx = function (isP) {
        isP = !!isP;
        var to = billCur(isP);
        var list = curList();
        var from = (list.filter(function (c) { return c.code !== to; })[0] || {}).code || to;
        var opts = list.map(function (c) { return '<option value="' + esc(c.code) + '"' + (c.code === from ? ' selected' : '') + '>' + esc(c.code) + '</option>'; }).join('');
        var body =
            '<div class="bill-field apx-bt-f"><i class="fas fa-arrow-down-long bill-field-icon"></i><span class="apx-bt-lbl">مبلغ</span>' +
                '<input type="text" inputmode="decimal" autocomplete="off" id="apx-fx-a" class="apx-bt-num" placeholder="0">' +
                '<select id="apx-fx-from" class="apx-bt-cur" title="ارز">' + opts + '</select>' +
                '<button type="button" class="apx-bt-calc" tabindex="-1" data-calc="apx-fx-a" title="ماشین‌حساب"><i class="fas fa-calculator"></i></button></div>' +
            '<div class="bill-field apx-bt-f"><i class="fas fa-scale-balanced bill-field-icon"></i><span class="apx-bt-lbl">نرخ</span>' +
                '<input type="text" inputmode="decimal" autocomplete="off" id="apx-fx-r" class="apx-bt-num" placeholder="0">' +
                '<span class="apx-bt-ops"><button type="button" class="apx-bt-op" data-op="divide" title="تقسیم">&divide;</button><button type="button" class="apx-bt-op" data-op="multiply" title="ضرب">&times;</button></span></div>' +
            '<div class="bill-field apx-bt-f"><i class="fas fa-arrow-up-long bill-field-icon"></i><span class="apx-bt-lbl">مبلغ تبدیل‌شده</span>' +
                '<input type="text" inputmode="decimal" autocomplete="off" id="apx-fx-b" class="apx-bt-num" placeholder="0">' +
                '<span class="apx-bt-curtag" title="ارزِ همین بل">' + esc(to) + '</span></div>' +
            '<div class="apx-bt-hint" id="apx-fx-hint"></div>';
        var foot = '<button type="button" class="bill-btn-save" id="apx-fx-add"><i class="fas fa-plus"></i> افزودن به بل</button>' +
            '<button type="button" class="bill-btn-cancel" data-apx-close data-close>بستن</button>';
        var ov = openModal('تبدیل ارز', body, foot);
        var A = $('apx-fx-a'), B = $('apx-fx-b'), Rt = $('apx-fx-r'), F = $('apx-fx-from');
        var setOp = function (op) {
            fxSt.op = op === 'divide' ? 'divide' : 'multiply';
            ov.querySelectorAll('.apx-bt-op').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-op') === fxSt.op); });
        };
        var hint = function (src) {
            var h = $('apx-fx-hint'); if (!h) return;
            h.textContent = src === 'sys' ? 'نرخ از «نرخ روز»ِ سیستم گرفته شد؛ می‌توانید آن را تغییر دهید.'
                : (src === 'none' ? 'نرخِ روز برای این ارز ثبت نشده؛ نرخ را خودتان بنویسید.' : '');
        };
        var recalc = function (which) {
            var a = calc(A.value), b = calc(B.value), r = calc(Rt.value);
            a = isNaN(a) ? 0 : a; b = isNaN(b) ? 0 : b; r = isNaN(r) ? 0 : r;
            if (which === 'b') {
                if (a > 0 && b > 0) Rt.value = String(R(fxSt.op === 'divide' ? a / b : b / a, 6));
                else if (r > 0 && b > 0) A.value = String(R(fxSt.op === 'divide' ? b * r : b / r, 4));
            } else if (a > 0 && r > 0) {
                B.value = String(R(fxSt.op === 'divide' ? a / r : a * r, 2));
            } else if (which === 'a' || which === 'r') { B.value = ''; }
        };
        var suggest = function () {
            var f = F.value;
            if (f === to) { Rt.value = '1'; setOp('multiply'); hint(''); recalc('r'); return; }
            var r = sysRate(f, to);
            if (r > 0) {
                if (r >= 1) { Rt.value = String(R(r, 6)); setOp('multiply'); }
                else { Rt.value = String(R(1 / r, 6)); setOp('divide'); }
                hint('sys');
            } else { Rt.value = ''; hint('none'); }
            recalc('r');
        };
        wireCalc(ov, function (inp) { recalc(inp === B ? 'b' : 'a'); });
        ov.querySelectorAll('.apx-bt-op').forEach(function (b) { b.addEventListener('click', function () { setOp(b.getAttribute('data-op')); recalc('r'); }); });
        F.addEventListener('change', suggest);
        suggest();
        $('apx-fx-add').addEventListener('click', function () {
            var a = calc(A.value), b = calc(B.value), r = calc(Rt.value);
            if (isNaN(b) || !(b > 0)) { var fb = B.closest('.bill-field'); if (fb) fb.classList.add('apx-bt-bad'); toast('مبلغِ تبدیل‌شده خالی است', true); return; }
            var f = F.value;
            var opS = fxSt.op === 'divide' ? ' ÷ ' : ' × ';
            var title = (a > 0) ? ('تبدیل ارز: ' + R(a, 4) + ' ' + f) : 'تبدیل ارز';
            var det = (a > 0 && r > 0) ? (R(a, 4) + ' ' + f + opS + R(r, 6) + ' = ' + R(b, 2) + ' ' + to) : '';
            closeModal();
            window.apxBillNewRow(isP, { title: title, qty: 1, unit: 'عدد', price: R(b, 2), disc: 0, details: det });
        });
        setTimeout(function () { try { A.focus(); } catch (e) {} }, 60);
    };

    // ── «اسکن بارکد» ─────────────────────────────────────────────────────────
    function findProduct(code) {
        var q = toEn(code).trim().toLowerCase();
        if (!q) return null;
        var alts = [q];
        if (/^0\d{12}$/.test(q)) alts.push(q.slice(1));          // UPC-A که به‌صورتِ EAN-13 خوانده شد
        if (/^\d{12}$/.test(q)) alts.push('0' + q);
        var list = (typeof db !== 'undefined' && db.getProducts) ? (db.getProducts() || []) : [];
        for (var i = 0; i < list.length; i++) {
            var p = list[i]; if (!p) continue;
            var c1 = p.code ? toEn(p.code).trim().toLowerCase() : '', c2 = p.barcode ? toEn(p.barcode).trim().toLowerCase() : '';
            if ((c1 && alts.indexOf(c1) !== -1) || (c2 && alts.indexOf(c2) !== -1)) return p;
        }
        return null;
    }
    // افزودنِ جنسِ پیداشده — عیناً مثلِ بارکدخوانِ کمپیوتر
    function applyProduct(isP, p) {
        var tb = bodyOf(isP); if (!tb || !p) return false;
        var rows = Array.prototype.slice.call(tb.querySelectorAll(rowSel(isP)));
        var hit = null;
        rows.forEach(function (r) {
            if (hit) return;
            var h = r.querySelector(hidSel(isP));
            if (h && String(h.value) === String(p.id) && (r.dataset.unitType || 'primary') === 'primary') hit = r;
        });
        if (hit) {
            if (hit.classList.contains('ps-row') && window.PumpStation) {
                var pq = hit.querySelector('.ps-qty');
                if (pq) { pq.value = String((parseFloat(toEn(pq.value)) || 0) + 1); try { PumpStation.recalcRow(hit); } catch (e) {} }
                return true;
            }
            var q = hit.querySelector(isP ? '.purchase-item-quantity' : '.item-quantity');
            if (q) {
                q.value = String((parseFloat(toEn(q.value)) || 0) + 1);
                try { if (isP) updatePurchaseItemTotal(q); else updateItemTotal(q); } catch (e) {}
            }
            return true;
        }
        var row = null;
        for (var i = rows.length - 1; i >= 0; i--) { if (isEmptyRow(rows[i], isP)) { row = rows[i]; break; } }
        if (!row) { try { row = isP ? addPurchaseItem() : addSalesItem(); } catch (e) { row = null; } }
        if (!row) return false;
        if (row.classList.contains('ps-row') && window.PumpStation && PumpStation.setRowTank) {
            try { PumpStation.setRowTank(row, p.id); PumpStation.recalcRow(row); } catch (e) { console.warn(e); }
            return true;
        }
        var inp = row.querySelector('.product-search-input');
        if (!inp || typeof handleProductSearchKey !== 'function') return false;
        inp.dataset.matchId = String(p.id);
        inp.dataset.matchName = p.name || '';
        inp.dataset.matchSvc = '';
        handleProductSearchKey({ key: 'Enter', preventDefault: function () {} }, inp, isP);
        try { if (d.activeElement && d.activeElement.blur && isMobile()) d.activeElement.blur(); } catch (e) {}
        return true;
    }

    // رمزگشای بارکد (EAN-13 / UPC-A / EAN-8 / CODE 128 / CODE 39) — بدونِ هیچ کتابخانهٔ بیرونی،
    // برای دستگاه‌هایی که BarcodeDetector ندارند. روی چند خطِ افقیِ تصویر، هر دو جهت.
    var DEC = (function () {
        var Lw = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(function (s) { return s.split('').map(Number); });
        var Gw = Lw.map(function (a) { return a.slice().reverse(); });
        var PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
        var P128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
            '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
            '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
            '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
            '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
            '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
            '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
            '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
            '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
            '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
            '114131', '311141', '411131', '211412', '211214', '211232', '2331112'].map(function (s) { return s.split('').map(Number); });
        var C39 = { '000110100': '0', '100100001': '1', '001100001': '2', '101100000': '3', '000110001': '4', '100110000': '5', '001110000': '6', '000100101': '7', '100100100': '8', '001100100': '9',
            '100001001': 'A', '001001001': 'B', '101001000': 'C', '000011001': 'D', '100011000': 'E', '001011000': 'F', '000001101': 'G', '100001100': 'H', '001001100': 'I', '000011100': 'J',
            '100000011': 'K', '001000011': 'L', '101000010': 'M', '000010011': 'N', '100010010': 'O', '001010010': 'P', '000000111': 'Q', '100000110': 'R', '001000110': 'S', '000010110': 'T',
            '110000001': 'U', '011000001': 'V', '111000000': 'W', '010010001': 'X', '110010000': 'Y', '011010000': 'Z', '010000101': '-', '110000100': '.', '011000100': ' ', '010101000': '$',
            '010100010': '/', '010001010': '+', '000101010': '%', '010010100': '*' };
        function gs1ok(s) { var sum = 0; for (var i = 0; i < s.length - 1; i++) { var dd = +s.charAt(s.length - 2 - i); sum += (i % 2 === 0) ? dd * 3 : dd; } return (10 - sum % 10) % 10 === +s.charAt(s.length - 1); }
        function match(runs, i, n, pats, mods) {
            var tot = 0; for (var k = 0; k < n; k++) tot += runs[i + k];
            if (!tot) return [-1, 99];
            var sc = mods / tot, best = -1, bd = 99;
            for (var p = 0; p < pats.length; p++) {
                var pt = pats[p]; if (pt.length !== n) continue;
                var dist = 0; for (var j = 0; j < n; j++) dist += Math.abs(runs[i + j] * sc - pt[j]);
                if (dist < bd) { bd = dist; best = p; }
            }
            return [best, bd];
        }
        function quiet(runs, s, mw, k) { return s === 0 || runs[s - 1] >= k * mw; }
        function guardOk(runs, i, n, mw) { for (var k = 0; k < n; k++) { var r = runs[i + k] / mw; if (r < 0.4 || r > 2.1) return false; } return true; }
        function ean(runs, s) {   // runs[s] = نخستین میلهٔ تاریک
            if (s + 59 <= runs.length) {
                var tot = 0; for (var k = 0; k < 59; k++) tot += runs[s + k];
                var mw = tot / 95;
                if (quiet(runs, s, mw, 4) && guardOk(runs, s, 3, mw) && guardOk(runs, s + 27, 5, mw) && guardOk(runs, s + 56, 3, mw)) {
                    var out = '', par = '', okk = true;
                    for (var g = 0; g < 6 && okk; g++) {
                        var mL = match(runs, s + 3 + g * 4, 4, Lw, 7), mG = match(runs, s + 3 + g * 4, 4, Gw, 7);
                        var use = mL[1] <= mG[1] ? mL : mG;
                        if (use[1] > 1.6) okk = false; else { out += use[0]; par += (use === mL ? 'L' : 'G'); }
                    }
                    for (var h = 0; h < 6 && okk; h++) {
                        var mR = match(runs, s + 32 + h * 4, 4, Lw, 7);
                        if (mR[1] > 1.6) okk = false; else out += mR[0];
                    }
                    if (okk) {
                        var fd = PAR.indexOf(par);
                        if (fd !== -1 && gs1ok(fd + out)) return String(fd) + out;
                    }
                }
            }
            if (s + 43 <= runs.length) {
                var t8 = 0; for (var q = 0; q < 43; q++) t8 += runs[s + q];
                var m8 = t8 / 67;
                if (quiet(runs, s, m8, 4) && guardOk(runs, s, 3, m8) && guardOk(runs, s + 19, 5, m8) && guardOk(runs, s + 40, 3, m8)) {
                    var o8 = '', ok8 = true;
                    for (var a = 0; a < 4 && ok8; a++) { var x = match(runs, s + 3 + a * 4, 4, Lw, 7); if (x[1] > 1.6) ok8 = false; else o8 += x[0]; }
                    for (var b = 0; b < 4 && ok8; b++) { var y = match(runs, s + 24 + b * 4, 4, Lw, 7); if (y[1] > 1.6) ok8 = false; else o8 += y[0]; }
                    if (ok8 && gs1ok(o8)) return o8;
                }
            }
            return null;
        }
        // CODE 128 با «فاصلهٔ لبه‌به‌لبه» (مجموعِ هر دو عنصرِ پیاپی) — در برابرِ پهن/باریک‌شدنِ چاپ و تارشدنِ عکس مقاوم است
        var T128 = P128.map(function (p) { var t = []; for (var i = 0; i < p.length - 2; i++) t.push(p[i] + p[i + 1]); return t; });
        function m128(runs, i, n, mods, lo, hi) {
            var tot = 0; for (var k = 0; k < n; k++) tot += runs[i + k];
            if (!tot) return [-1, 99];
            var sc = mods / tot, tv = [];
            for (var a = 0; a < n - 2; a++) tv.push((runs[i + a] + runs[i + a + 1]) * sc);
            var best = -1, bd = 99;
            for (var p = lo; p <= hi; p++) {
                var T = T128[p]; if (T.length !== tv.length) continue;
                var dist = 0; for (var j = 0; j < tv.length; j++) dist += Math.abs(tv[j] - T[j]);
                if (dist < bd) { bd = dist; best = p; }
            }
            return [best, bd];
        }
        function c128(runs, s) {
            var t0 = 0; for (var z = 0; z < 6 && s + z < runs.length; z++) t0 += runs[s + z];
            if (!quiet(runs, s, t0 / 11, 5)) return null;
            var st = m128(runs, s, 6, 11, 103, 105);
            var st2 = m128(runs, s, 6, 11, 0, 105);
            if (st2[0] !== st[0]) return null;
            if (st[1] > 1.2) return null;
            var vals = [st[0]], i = s + 6;
            while (i + 6 <= runs.length) {
                if (i + 7 <= runs.length) {
                    var sp = m128(runs, i, 7, 13, 106, 106);
                    var spx = m128(runs, i, 6, 11, 0, 105);
                    if (sp[1] < 1.6 && !(spx[1] < sp[1] * 0.6)) {
                        var chk = vals[0]; for (var v = 1; v < vals.length - 1; v++) chk += vals[v] * v;
                        if (vals.length < 2 || chk % 103 !== vals[vals.length - 1]) return null;
                        var set = vals[0] === 103 ? 'A' : (vals[0] === 104 ? 'B' : 'C'), txt = '';
                        for (var u = 1; u < vals.length - 1; u++) {
                            var c = vals[u];
                            if (set === 'C') { if (c < 100) txt += (c < 10 ? '0' : '') + c; else if (c === 100) set = 'B'; else if (c === 101) set = 'A'; }
                            else if (c === 99) set = 'C';
                            else if (c === 100 && set === 'A') set = 'B';
                            else if (c === 101 && set === 'B') set = 'A';
                            else if (c < 96) txt += (set === 'A' && c >= 64) ? String.fromCharCode(c - 64) : String.fromCharCode(c + 32);
                        }
                        return txt || null;
                    }
                }
                var m = m128(runs, i, 6, 11, 0, 105);
                if (m[1] > 1.8) return null;
                vals.push(m[0]); i += 6;
                if (vals.length > 80) return null;
            }
            return null;
        }
        function c39(runs, s) {
            var txt = '', i = s, n = 0;
            while (i + 9 <= runs.length) {
                var seg = runs.slice(i, i + 9), srt = seg.slice().sort(function (a, b) { return a - b; });
                var thr = (srt[5] + srt[6]) / 2;     // سه پهن از نه
                if (srt[6] < srt[5] * 1.6 || srt[5] > srt[0] * 1.9 || srt[8] > srt[6] * 1.9) return null;   // نسبتِ پهن/باریکِ نامعتبر
                var key = seg.map(function (w) { return w > thr ? '1' : '0'; }).join('');
                var ch = C39[key];
                if (ch == null) return null;
                if (n === 0 && ch !== '*') return null;
                if (n === 0 && !quiet(runs, s, srt[0], 5)) return null;
                if (n > 0 && ch === '*') return txt.length ? txt : null;
                if (n > 0) txt += ch;
                n++; i += 10;               // نه عنصر + فاصلهٔ بینِ حروف
                if (n > 60) return null;
            }
            return null;
        }
        function runsOf(line) {
            var n = line.length, mn = 255, mx = 0, i;
            for (i = 0; i < n; i++) { if (line[i] < mn) mn = line[i]; if (line[i] > mx) mx = line[i]; }
            if (mx - mn < 40) return null;
            var thr = (mn + mx) / 2, runs = [], cur = line[0] < thr, len = 0, first = cur;
            for (i = 0; i < n; i++) { var dk = line[i] < thr; if (dk === cur) len++; else { runs.push(len); cur = dk; len = 1; } }
            runs.push(len);
            return { runs: runs, firstDark: first };
        }
        function tryRuns(runs, firstDark) {
            for (var s = firstDark ? 0 : 1; s < runs.length - 20; s += 2) {
                var r = ean(runs, s) || c128(runs, s) || c39(runs, s);
                if (r) return r;
            }
            return null;
        }
        function up(line, f) {     // بزرگ‌نماییِ خطی برای دقتِ زیرپیکسلیِ لبه‌ها
            var n = line.length, out = new Uint8Array((n - 1) * f + 1);
            for (var i = 0; i < n - 1; i++) for (var k = 0; k < f; k++) out[i * f + k] = (line[i] * (f - k) + line[i + 1] * k) / f;
            out[out.length - 1] = line[n - 1];
            return out;
        }
        function decodeLine(line) {
            return decodeLine1(line) || (line.length < 2400 ? decodeLine1(up(line, 4)) : null);
        }
        function decodeLine1(line) {
            var o = runsOf(line); if (!o) return null;
            var r = tryRuns(o.runs, o.firstDark);
            if (r) return r;
            var rv = o.runs.slice().reverse();
            var lastDark = (o.runs.length % 2 === 1) ? o.firstDark : !o.firstDark;
            return tryRuns(rv, lastDark);
        }
        // gray: Uint8Array w×h ؛ rows: کدام خطوط
        function decode(gray, w, h) {
            var votes = {}, best = null, bv = 0;
            for (var k = 0; k < 40; k++) {
                var y = Math.round(h * (0.15 + 0.7 * ((k * 17) % 40) / 39));
                var line = gray.subarray(y * w, y * w + w);
                // هموارسازیِ سه‌نقطه‌ای
                var sm = new Uint8Array(w);
                for (var x = 0; x < w; x++) sm[x] = (line[Math.max(0, x - 1)] + 2 * line[x] + line[Math.min(w - 1, x + 1)]) >> 2;
                var r = decodeLine(sm);
                if (r) { votes[r] = (votes[r] || 0) + 1; if (votes[r] > bv) { bv = votes[r]; best = r; } if (bv >= 2) return best; }
            }
            return null;   // دست‌کم دو خطِ جدا باید یک نتیجه بدهند — جلوی خواندنِ اشتباه گرفته می‌شود
        }
        return { decode: decode, decodeLine: decodeLine };
    })();
    window.__apxBarcodeDecoder = DEC;   // برای آزمایش

    function grayFrom(src, sw, sh, maxW) {
        var w = Math.min(maxW || 960, sw), h = Math.round(sh * w / sw);
        var cv = d.createElement('canvas'); cv.width = w; cv.height = h;
        var cx = cv.getContext('2d', { willReadFrequently: true });
        cx.drawImage(src, 0, 0, w, h);
        var px = cx.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
        for (var i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
        return { g: g, w: w, h: h, cv: cv };
    }
    var detector = null;
    function getDetector() {
        if (detector !== null) return detector;
        detector = false;
        try {
            if ('BarcodeDetector' in window) {
                try { detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] }); }
                catch (e) { detector = new window.BarcodeDetector(); }
            }
        } catch (e) { detector = false; }
        return detector;
    }
    function detectIn(src, sw, sh) {
        var det = getDetector();
        var js = function () {
            try {
                var a = grayFrom(src, sw, sh, 960); var r = DEC.decode(a.g, a.w, a.h);
                if (!r && sw > 1400) { var b = grayFrom(src, sw, sh, 1600); r = DEC.decode(b.g, b.w, b.h); }
                return r;
            } catch (e) { return null; }
        };
        if (det) {
            return det.detect(src).then(function (list) {
                var v = list && list[0] && (list[0].rawValue || '');
                return v || js();
            }).catch(function () { return js(); });
        }
        return Promise.resolve(js());
    }

    var cam = { stream: null, raf: 0, busy: false, lastCode: '', lastAt: 0, isP: false };
    function stopCam() {
        try { if (cam.raf) clearTimeout(cam.raf); } catch (e) {}
        cam.raf = 0;
        try { if (cam.stream) cam.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        cam.stream = null;
    }
    function status(msg, cls) { var s = $('apx-sc-status'); if (s) { s.textContent = msg; s.className = 'apx-bt-status' + (cls ? ' ' + cls : ''); } }
    function beep() {
        try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) {}
        try {
            var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            var ac = beep.ac || (beep.ac = new AC()); var o = ac.createOscillator(), g = ac.createGain();
            o.frequency.value = 1350; g.gain.value = 0.08; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.09);
        } catch (e) {}
    }
    function gotCode(code) {
        code = toEn(code).trim();
        if (!code) return false;
        var now = Date.now();
        if (code === cam.lastCode && now - cam.lastAt < 2200) return false;
        cam.lastCode = code; cam.lastAt = now;
        var p = findProduct(code);
        if (!p) { status('بارکد ' + code + ' در لیستِ اجناس پیدا نشد', 'err'); return false; }
        var ok = applyProduct(cam.isP, p);
        if (ok) { beep(); status('✓ «' + (p.name || '') + '» به بل افزوده شد — بارکدِ بعدی را نشان دهید', 'ok'); toast('«' + (p.name || '') + '» افزوده شد'); }
        else status('افزودنِ «' + (p.name || '') + '» ممکن نشد', 'err');
        return ok;
    }
    function loop() {
        var v = $('apx-sc-video');
        if (!v || !cam.stream) return;
        if (!cam.busy && v.readyState >= 2 && v.videoWidth) {
            cam.busy = true;
            detectIn(v, v.videoWidth, v.videoHeight).then(function (code) { cam.busy = false; if (code) gotCode(code); })
                .catch(function () { cam.busy = false; });
        }
        cam.raf = setTimeout(loop, 220);
    }
    function camOff(msg) {
        var box = $('apx-sc-cam'); if (!box) return;
        var off = box.querySelector('.apx-bt-camoff');
        if (!off) { off = d.createElement('div'); off.className = 'apx-bt-camoff'; box.appendChild(off); }
        off.innerHTML = '<i class="fas fa-camera"></i><div>' + esc(msg) + '</div>';
        var fr = box.querySelector('.apx-bt-frame'), ln = box.querySelector('.apx-bt-line');
        if (fr) fr.style.display = 'none'; if (ln) ln.style.display = 'none';
    }
    function startCam() {
        var v = $('apx-sc-video'); if (!v) return;
        if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) || !window.isSecureContext) {
            camOff('کمرهٔ زنده در این دستگاه در دسترس نیست. با دکمهٔ «عکس از بارکد» از بارکد عکس بگیرید.');
            return;
        }
        status('در انتظارِ اجازهٔ کمره…');
        navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
            .then(function (s) {
                if (!$('apx-sc-video')) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
                cam.stream = s;
                v.srcObject = s;
                v.setAttribute('playsinline', ''); v.muted = true;
                var p = v.play(); if (p && p.catch) p.catch(function () {});
                status('بارکد را داخلِ کادر بگیرید');
                loop();
            })
            .catch(function (err) {
                var nm = err && err.name;
                var nat = false; try { nat = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) {}
                if (nat && (nm === 'NotAllowedError' || nm === 'SecurityError')) {
                    camOff('دکمهٔ «عکس از بارکد» را بزنید؛ کمرهٔ گوشی باز می‌شود و پس از گرفتنِ عکس، جنس خودکار به بل افزوده می‌شود.');
                    status(''); return;
                }
                camOff(nm === 'NotAllowedError' || nm === 'SecurityError'
                    ? 'اجازهٔ کمره داده نشد. برای اسکنِ زنده، اجازهٔ کمره را برای اپ/مرورگر روشن کنید؛ یا با دکمهٔ «عکس از بارکد» از بارکد عکس بگیرید.'
                    : (nm === 'NotFoundError' ? 'کمره‌ای پیدا نشد. در کمپیوتر از بارکدخوان استفاده کنید؛ یا از بارکد عکس بگیرید.'
                        : 'کمره باز نشد. با دکمهٔ «عکس از بارکد» از بارکد عکس بگیرید.'));
                status('');
            });
    }
    function fromPhoto(file) {
        if (!file) return;
        status('در حالِ خواندنِ عکس…');
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
            detectIn(img, img.naturalWidth, img.naturalHeight).then(function (code) {
                URL.revokeObjectURL(url);
                if (code) { cam.lastCode = ''; gotCode(code); }
                else status('بارکد در عکس خوانده نشد؛ دوباره و نزدیک‌تر (روشن و بدونِ لرزش) عکس بگیرید', 'err');
            });
        };
        img.onerror = function () { URL.revokeObjectURL(url); status('عکس باز نشد', 'err'); };
        img.src = url;
    }
    window.apxBillScan = function (isP) {
        isP = !!isP;
        cam.isP = isP; cam.lastCode = ''; cam.lastAt = 0;
        var body =
            '<div class="apx-bt-cam" id="apx-sc-cam"><video id="apx-sc-video" playsinline muted autoplay></video>' +
                '<div class="apx-bt-frame"></div><div class="apx-bt-line"></div></div>' +
            '<div class="apx-bt-status" id="apx-sc-status"></div>' +
            '<div class="apx-bt-btnrow">' +
                '<button type="button" class="bill-btn-cancel" id="apx-sc-photo"><i class="fas fa-camera"></i> عکس از بارکد</button>' +
            '</div>' +
            '<input type="file" id="apx-sc-file" accept="image/*" capture="environment" style="display:none">' +
            '<div class="apx-bt-hint">بارکدِ هر جنس را جلوی کمره بگیرید؛ جنس خودکار به لیستِ بل افزوده می‌شود و اگر از قبل در بل باشد یک عدد به تعدادش اضافه می‌شود.</div>';
        var foot = '<button type="button" class="bill-btn-save" data-apx-close data-close><i class="fas fa-check"></i> تمام</button>';
        openModal('اسکن بارکد', body, foot);
        $('apx-sc-photo').addEventListener('click', function () { var f = $('apx-sc-file'); if (f) { f.value = ''; f.click(); } });
        $('apx-sc-file').addEventListener('change', function () { fromPhoto(this.files && this.files[0]); });
        startCam();
    };

    // بستنِ پنجره: پیش از «تاییدِ خروج از فرم» (که روی هر .btn-back-header می‌نشیند) گرفته می‌شود،
    // تا بستنِ همین پنجرهٔ کوچک از بلِ باز بیرون نبرد. دکمهٔ «برگشتِ» اندروید هم همین دکمه را می‌زند.
    window.addEventListener('click', function (e) {
        var t = e.target, b = t && t.closest ? t.closest('#apx-bt-modal [data-apx-close]') : null;
        if (!b) return;
        e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
        closeModal();
    }, true);

    // ── آغاز ──
    function init() {
        css();
        injectPills();
        wrapEdit();
    }
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
    setTimeout(function () { injectPills(); wrapEdit(); }, 1500);
    d.addEventListener('visibilitychange', function () { if (d.hidden) stopCam(); });
})();
