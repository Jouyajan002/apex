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
    function refPrice(c) {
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
        btn.title = c.isP ? 'ثبتِ این قیمت به‌عنوانِ قیمتِ خریدِ جنس' : 'ثبتِ این قیمت به‌عنوانِ قیمتِ فروشِ جنس';
    }
    function applyToProduct(c) {
        if (!c) return;
        var v = num(c.price.value);
        if (isNaN(v) || v < 0) return;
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
        if (p2 != null) items.push({ l: 'قیمت فروش دوم', v: p2 });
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
        'product-adj-form', 'emp-overtime-form'];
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
//  (APEX 2.1.3) کارمند: «نام کاربری»، «رمز»، «ساحه صلاحیت» و «صلاحیت‌ها»
//  فقط برای کسی که صلاحیتِ «کاربران، نقش‌ها و صلاحیت‌ها» دارد (مالک) و فقط آنلاین.
//  کاربر اول در سرور ساخته می‌شود؛ اگر ناموفق بود شخص ذخیره نمی‌شود و خطا نشان داده می‌شود.
//  رمز هرگز در دستگاه یا رکوردِ شخص ذخیره نمی‌شود.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexStaffForm) return;
    window.__apexStaffForm = true;
    var RX = /^[a-z0-9][a-z0-9._-]{2,31}$/;
    function B() { return window.APEX_BRIDGE || null; }
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function msg(t) { try { showMessage('خطا', t); } catch (e) { alert(t); } }
    function allowed() {
        var b = B();
        // فیلدها برای مالک همیشه دیده می‌شوند؛ اگر حسابِ آنلاین وصل نیست، هنگامِ ذخیره پیامِ روشن داده می‌شود
        try { return !!(b && b.can && b.can('roles.manage')); } catch (e) { return false; }
    }
    function online() { var b = B(); try { return !!(b && b.session && b.session() && b.wsId && b.wsId()); } catch (e) { return false; } }
    var NEED_ONLINE = 'برای ساختنِ نام کاربری باید با حسابِ آنلاینِ APEX (ایمیل و رمز) وارد شده باشید و انترنت وصل باشد.';
    function isEmp() { var c = $('person-category'); return !!(c && c.value === 'کارمند'); }

    var css = document.createElement('style');
    css.id = 'apex-213-staff-css';
    css.textContent =
        '.apx-staff-box{display:flex;flex-direction:column;gap:12px;}' +
        '.apx-staff-box .apx-perm-toggle{margin:0;width:100%;}' +
        '#person-form.apex-dlg .apx-perm-toggle{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;width:auto !important;background:transparent;border:none;padding:0 4px;margin-top:-4px;cursor:pointer;font-family:inherit;font-size:.85rem;font-weight:700;color:var(--bill-navy-2,#26436b);box-shadow:none;}' +
        '#person-form.apex-dlg .apx-perm-toggle i{font-size:.7rem;}' +
        'body.dark-mode #person-form.apex-dlg .apx-perm-toggle{color:#cbd5e1;}' +
        '#apx-perm-panel{border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;background:#f8fafc;}' +
        '.apx-perm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px 14px;}' +
        '.apx-perm-grid label{display:flex;align-items:center;gap:8px;font-size:13px;color:#1e293b;cursor:pointer;}' +
        '.apx-perm-grid input{width:16px;height:16px;flex:0 0 auto;}' +
        '.apx-perm-note{font-size:12px;color:#64748b;margin-bottom:8px;}';
    (document.head || document.documentElement).appendChild(css);

    function build() {
        if ($('apx-staff-box')) return $('apx-staff-box');
        var sal = $('person-salary');
        var anchor = sal ? sal.closest('.bill-field') : null;
        if (!anchor || !anchor.parentNode) return null;
        var b = B() || {};
        var roles = (b.ROLES || []).filter(function (r) { return r.id !== 'owner'; });
        var perms = (b.ALL_PERMS || []), fa = b.PERM_FA || {};
        var box = document.createElement('div');
        box.id = 'apx-staff-box';
        box.className = 'apx-staff-box';
        box.style.display = 'none';
        box.innerHTML =
            '<div class="apx-perm-note" id="apx-staff-offline" style="display:none;margin:0;">' + NEED_ONLINE + '</div>' +
            '<div class="bill-field bill-field-icononly"><i class="fas fa-circle-user bill-field-icon"></i>' +
            '<input type="text" id="person-username" placeholder="نام کاربری" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" style="text-align:left;direction:ltr;"></div>' +
            '<div class="bill-field bill-field-icononly"><i class="fas fa-key bill-field-icon"></i>' +
            '<input type="password" id="person-password" placeholder="رمز" dir="ltr" autocomplete="new-password" style="text-align:left;direction:ltr;"></div>' +
            '<div class="bill-field bill-field-icononly"><i class="fas fa-user-shield bill-field-icon"></i>' +
            '<select id="person-role" class="bill-inline-input"><option value="">ساحه صلاحیت</option>' +
            roles.map(function (r) { return '<option value="' + esc(r.id) + '">ساحه صلاحیت: ' + esc(r.fa) + '</option>'; }).join('') +
            '</select></div>' +
            '<button type="button" class="bill-more-toggle apx-perm-toggle" id="apx-perm-toggle"><i class="fas fa-chevron-down"></i> صلاحیت‌ها</button>' +
            '<div class="bill-more-panel" id="apx-perm-panel"><div class="apx-perm-note">با انتخابِ «ساحه صلاحیت» صلاحیت‌های آن نقش علامت می‌خورد؛ می‌توانید دستی کم یا زیاد کنید.</div>' +
            '<div class="apx-perm-grid">' + perms.map(function (p) {
                return '<label><input type="checkbox" class="apx-perm-cb" value="' + esc(p) + '"> ' + esc(fa[p] || p) + '</label>';
            }).join('') + '</div></div>';
        anchor.parentNode.insertBefore(box, anchor.nextSibling);
        $('apx-perm-toggle').addEventListener('click', function () { $('apx-perm-panel').classList.toggle('open'); });
        $('person-role').addEventListener('change', function () { setChecks(roleDefaults(this.value)); });
        var cat = $('person-category');
        if (cat) cat.addEventListener('change', sync);
        return box;
    }
    function roleDefaults(role) { var b = B() || {}; return ((b.ROLE_PERMS || {})[role] || []).slice(); }
    function setChecks(list) {
        Array.prototype.forEach.call(document.querySelectorAll('#apx-perm-panel .apx-perm-cb'), function (cb) { cb.checked = list.indexOf(cb.value) !== -1; });
    }
    function getChecks() {
        return Array.prototype.filter.call(document.querySelectorAll('#apx-perm-panel .apx-perm-cb'), function (cb) { return cb.checked; })
            .map(function (cb) { return cb.value; });
    }
    function sameSet(a, b) { a = (a || []).slice().sort(); b = (b || []).slice().sort(); return a.join('|') === b.join('|'); }
    function sync() {
        var box = build(); if (!box) return;
        box.style.display = (isEmp() && allowed()) ? '' : 'none';
        var off = $('apx-staff-offline'); if (off) off.style.display = online() ? 'none' : '';
    }
    function curUser(editId) {
        if (!editId) return null;
        try { var p = (db.getPersons() || []).find(function (x) { return x.id == editId; }); return (p && p.apexUser) || null; } catch (e) { return null; }
    }
    function fill(person) {
        if (!build()) return;
        var u = (person && person.apexUser) || null;
        $('person-username').value = u ? (u.username || '') : '';
        $('person-password').value = '';
        $('person-password').placeholder = (u && u.userId) ? 'رمز (برای تغییر بنویسید)' : 'رمز';
        $('person-role').value = u ? (u.role || '') : '';
        setChecks(u ? ((u.custom && Array.isArray(u.perms)) ? u.perms : roleDefaults(u.role)) : []);
        $('apx-perm-panel').classList.remove('open');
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
        bad_role: 'ساحه صلاحیت را انتخاب کنید.',
        username_taken: 'این نام کاربری قبلاً گرفته شده است؛ نامِ دیگری بنویسید.',
        weak_password: 'رمز باید دست‌کم ۶ حرف باشد.',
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
        try { savePerson(); } finally { _pass = null; }
        if (after) try { after(); } catch (e) {}
    }

    var _origCollect = window._apexEmpCollect;
    if (typeof _origCollect !== 'function') return;
    window._apexEmpCollect = function (pd) {
        var r = _origCollect.apply(this, arguments);
        if (r === false) return false;
        if (_pass) { pd.apexUser = (_pass === 'clear') ? null : _pass; return r; }
        if (_busy) return false;
        var box = $('apx-staff-box');
        if (!pd || pd.category !== 'کارمند' || !box || box.style.display === 'none') return r;

        var b = B();
        var editId = ($('personForm') && $('personForm').dataset.editId) || '';
        var cur = curUser(editId);
        var un = String($('person-username').value || '').trim().toLowerCase();
        var pw = $('person-password').value || '';
        var role = $('person-role').value || '';
        var checks = getChecks();
        var custom = role ? !sameSet(checks, roleDefaults(role)) : false;

        // نام کاربری خالی شد → ورودِ این کارمند غیرفعال شود (داده‌هایش می‌ماند)
        if (!un) {
            if (!(cur && cur.userId)) return r;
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
        // بدونِ تغییر → همان کاربرِ قبلی (رکورد دست نمی‌خورد)
        if (cur && cur.userId && cur.username === un && !pw && cur.role === role &&
            !!cur.custom === custom && (!custom || sameSet(cur.perms, checks))) return r;

        if (!RX.test(un)) { msg(ERR.bad_username); return false; }
        if (!role) { msg(ERR.bad_role); return false; }
        if ((!(cur && cur.userId) || pw) && pw.length < 6) { msg(ERR.weak_password); return false; }
        if (!online()) { msg(NEED_ONLINE); return false; }
        if (navigator.onLine === false) { msg('برای ساختن یا تغییرِ کاربر، اتصالِ انترنت لازم است.'); return false; }

        setBusy(true);
        b.rpc('apex_staff_save', {
            p_ws: b.wsId(), p_username: un, p_password: pw || null, p_role: role,
            p_perms: custom ? checks : null, p_person_id: editId ? String(editId) : null, p_name: pd.name || null
        }).then(function (res) {
            setBusy(false);
            if (!res || !res.ok) { msg(ERR[res && res.error] || errText(null)); return; }
            var au = { username: res.username || un, role: role, custom: custom, perms: custom ? checks : null, userId: res.user_id };
            $('person-password').value = '';
            rerun(au, editId ? null : function () {
                // شخصِ تازه: شناسهٔ شخص را به کاربر وصل کن (بی‌رمز = رمز تغییر نمی‌کند)
                var p = null; try { p = (db.getPersons() || []).find(function (x) { return x.apexUser && x.apexUser.userId === res.user_id; }); } catch (e) {}
                if (p) b.rpc('apex_staff_save', { p_ws: b.wsId(), p_username: au.username, p_password: null, p_role: role,
                    p_perms: au.perms, p_person_id: String(p.id), p_name: p.name || null }).catch(function () {});
            });
        }, function (e) { setBusy(false); msg(errText(e)); });
        return false;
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
        try { var a = JSON.parse(localStorage.getItem('jouya_user_account') || 'null'); if (a && a.fullName) n = String(a.fullName).trim(); } catch (e) {}
        if (!n) { try { var s = JSON.parse(localStorage.getItem('settings') || '{}') || {}; n = String(s.storeOwner || s.ownerName || '').trim(); } catch (e) {} }
        return n || 'مالک';
    }
    function who() {
        var b = B(), u = null;
        try { u = b && b.user ? b.user() : null; } catch (e) {}
        var role = (u && u.role) || 'owner';
        var name = (u && u.name) || '';
        if (!name && role === 'owner') name = ownerName();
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
        return (by.name || '—') + (r ? ' (' + r + ')' : '');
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
