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
                    if (el && el.value) el.value = '';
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
            for (var i = 0; i < txs.length && out.length < 10; i++) {
                var t = txs[i];
                var type = t.type === 'برگشت' ? ('برگشت از ' + (t.returnType || '')) : t.type;
                var party = t.personName || t.customerName || t.supplierName || t.partyName || '---';
                var cur = t.currency || baseCode();
                for (var j = 0; j < t.items.length && out.length < 10; j++) {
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
        tb.innerHTML = on ? _rows.slice(0, 1).join('') : _rows.join('');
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
