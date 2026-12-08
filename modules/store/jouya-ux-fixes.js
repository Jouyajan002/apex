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
        'product-adj-form': 1, 'emp-overtime-form': 1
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
