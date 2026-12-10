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
        'product-adj-form': 1, 'emp-ot-form': 1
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



// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.3 — پمپ استیشن) «قیمت فروش دوم» مثلِ استور منیجر
//  در فرمِ ذخیره به هر ارز ثبت می‌شود؛ در بلِ فروش با کلیک روی فیلدِ «قیمت» دو قیمتِ آخر
//  و «قیمت فروش دوم» برای انتخاب پیشنهاد می‌شود. هیچ محاسبه‌ای تغییر نمی‌کند.
// ════════════════════════════════════════════════════════════════════════════════
(function () {
    if (typeof document === 'undefined' || window.__apexP2Sug) return;
    window.__apexP2Sug = true;
    function num(v) { var n = parseFloat(v); return isNaN(n) ? NaN : n; }
    function fmt(v) { try { return (typeof formatNumber === 'function') ? formatNumber(v) : String(v); } catch (e) { return String(v); } }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    var css = document.createElement('style');
    css.id = 'apex-213-p2-css';
    css.textContent =
        '.apx-p2-cell{grid-column:1 / -1 !important;}' +
        '.apx-psug{position:fixed;z-index:99990;background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,.16);' +
            'min-width:170px;max-width:260px;padding:4px;direction:rtl;font-size:12.5px;}' +
        '.apx-psug button{display:flex;justify-content:space-between;gap:10px;width:100%;border:none;background:none;padding:7px 9px;border-radius:7px;cursor:pointer;font-family:inherit;color:#0f172a;text-align:right;}' +
        '.apx-psug button:hover,.apx-psug button:focus{background:#eef2ff;outline:none;}' +
        '.apx-psug .apx-psug-l{color:#64748b;font-size:11.5px;white-space:nowrap;}' +
        '.apx-psug .apx-psug-v{font-weight:700;white-space:nowrap;}';
    (document.head || document.documentElement).appendChild(css);
    function billCtx(el) {
        if (!el || !el.closest) return null;
        var sb = el.closest('#sales-items-body'), pb = el.closest('#purchase-items-body');
        if (!sb && !pb) return null;
        var isP = !!pb;
        var row = el.closest(isP ? '.purchase-item-row' : '.item-row');
        if (!row) return null;
        var hid = row.querySelector(isP ? '.purchase-item-product' : '.item-product');
        // سطرِ تیل: قیمت در «.ps-price» و به واحدِ واردشده (لیتر/تن/…) است
        var ps = !!(el.classList && el.classList.contains('ps-price'));
        var price = ps ? el : row.querySelector(isP ? '.purchase-item-price' : '.item-price');
        var pid = hid ? String(hid.value || '').trim() : '';
        if (!pid || /^svc-/i.test(pid) || pid === 'WASTE-BILL' || !price) return null;
        var prod = null;
        try { prod = ((db.getAllProducts && db.getAllProducts()) || db.getProducts() || []).find(function (p) { return String(p.id) === pid; }) || null; } catch (e) {}
        if (!prod) return null;
        var curEl = document.getElementById(isP ? 'purchase-currency' : 'sales-currency');
        var cur = (curEl && curEl.value) || ((typeof _baseCur === 'function') ? _baseCur() : 'AFN');
        // ضریبِ «واحدِ اصلیِ ذخیره → واحدِ واردشده» (همان تبدیلِ قیمتِ پیشنهادیِ خودِ پمپ)
        var factor = 1;
        if (ps) {
            factor = null;
            try {
                var PS = window.PumpStation, unitSel = row.querySelector('.ps-unit');
                var unit = (unitSel && unitSel.value) || prod.unit;
                var g = parseFloat((row.querySelector('.ps-gravity') || {}).value) || (PS.tankGravity ? PS.tankGravity(prod) : 0);
                var f = PS.primaryPerUnit ? PS.primaryPerUnit(prod, unit, g) : null;
                if (f > 0) factor = f; else if (unit === prod.unit) factor = 1;
            } catch (e) { factor = null; }
            if (factor == null) return null;
        }
        return { isP: isP, row: row, price: price, prod: prod, pid: pid, cur: cur, factor: factor,
                 kind: isP ? 'purchase' : 'sale', unit: (row.dataset && row.dataset.unitType === 'secondary') ? 'secondary' : 'primary' };
    }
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
        var k = function (v) { return Math.round(v * c.factor * 10000) / 10000; };
        var items = lastPrices(c, 2).map(function (x) { return { l: (c.isP ? 'آخرین خرید' : 'آخرین فروش') + (x.d ? ' · ' + x.d : ''), v: k(x.v) }; });
        var p2 = secondPrice(c);
        if (p2 != null) items.push({ l: 'قیمت فروش دوم', v: k(p2) });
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
        if (el && el.classList && (el.classList.contains('item-price') || el.classList.contains('purchase-item-price') || el.classList.contains('ps-price'))) openSug(el);
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSug(); }, true);
    document.addEventListener('input', function (e) {
        var box = document.getElementById('apx-psug');
        if (box && box._apxInput === e.target) closeSug();
    }, true);
    window.addEventListener('scroll', function () { closeSug(); }, true);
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
        'product-adj-form', 'emp-ot-form', 'meter-form', 'meter-reading-form'];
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
        if (el.closest && el.closest('.modal, [role="dialog"], .apex-ovl, #ble-modal, #_dual_cal_overlay')) return;
        if (_pass === el) { _pass = null; return; }                    // تأیید شده
        e.preventDefault(); e.stopImmediatePropagation();
        var go = function () { _pass = el; try { el.click(); } catch (er) { _pass = null; } };
        var msg = 'آیا از خروج از این فرم اطمینان دارید؟\nاطلاعاتی که ذخیره نکرده‌اید از بین می‌رود.';
        if (typeof window.showStyledConfirm === 'function') window.showStyledConfirm('خروج از فرم', msg, go);
        else if (window.confirm(msg.replace(/\n/g, ' '))) go();
    }, true);
})();

// ════════════════════════════════════════════════════════════════════════════════
//  (APEX 2.1.4 — پمپ استیشن) کارمند: «تعریف نقش و دسترسی» (نام نقش، نام کاربری، پسورد و ۶۶ صلاحیت)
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
        if (u.grants && typeof u.grants === 'object') return clone(u.grants);
        var b = B() || {};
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
        var ICON = { shield: 'fa-shield-halved', plus: 'fa-square-plus', eye: 'fa-eye', edit: 'fa-pen-to-square' };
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
    // پمپ استیشن: savePerson خروجیِ _apexEmpCollect را نمی‌خواند؛ پس تصمیم پیش از savePerson گرفته می‌شود
    // و _apexEmpCollect فقط کاربرِ تأییدشده از سرور را به رکورد می‌افزاید.
    var _origCollect = window._apexEmpCollect;
    var _origSave = window.savePerson;
    if (typeof _origCollect !== 'function' || typeof _origSave !== 'function') return;
    window._apexEmpCollect = function (pd) {
        var r = _origCollect.apply(this, arguments);
        if (_pass && pd) pd.apexUser = (_pass === 'clear') ? null : _pass;
        return r;
    };
    window.savePerson = function () {
        if (_pass) return _origSave.apply(this, arguments);
        if (_busy) return;
        var cat = $('person-category'), nm = $('person-name');
        var pd = { category: cat ? cat.value : '', name: nm ? String(nm.value || '').trim() : '' };
        // اگر خودِ فرم خطا دارد (حساب قبلی بی‌نوع)، همان پیامِ قبلی؛ سرور دست نمی‌خورد
        var prevEl = $('person-previous-account'), atEl = $('person-account-type');
        var prev = prevEl ? (parseFloat(prevEl.value) || 0) : 0, at = atEl ? atEl.value : '';
        if (prev > 0 && (!at || at === 'بدون حساب')) return _origSave.apply(this, arguments);
        if (decide(pd) === false) return;
        return _origSave.apply(this, arguments);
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
