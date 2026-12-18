/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX — مهمان (نسخهٔ آزمایشی) — بخشِ مشترکِ همهٔ ماژول‌ها
 * ---------------------------------------------------------------------------
 *  شمارشِ ۷ روز و «یک‌بار روی هر دستگاه» همان منطقِ demo-mode.jsِ خودِ ماژول است.
 *  این پرونده فقط رفتارِ «پس از پایانِ مهمانی» را یکسان می‌کند:
 *    ‑ هیچ اطلاعاتی پاک نمی‌شود؛
 *    ‑ برنامه دیده می‌شود ولی هیچ عملیه‌ای انجام نمی‌شود و پیامِ
 *      «مهمانی شما تمام شده است. لطف نموده کد فعال‌سازی خریداری کنید.» نشان داده می‌شود؛
 *    ‑ دانلودِ همهٔ اطلاعات به‌صورتِ فایلِ JSON (همان قالبِ «خروجیِ اطلاعاتِ» ماژول، پس بعداً
 *      از «ورودِ اطلاعات» قابلِ برگرداندن است)؛
 *    ‑ ساختِ حساب با کدِ فعال‌سازی → همین اطلاعات در حسابِ تازه می‌ماند و همگام می‌شود؛
 *    ‑ ورود به حسابِ موجود → اول فایلِ JSON ذخیره و سپس اطلاعاتِ مهمان کنار گذاشته می‌شود
 *      (تا با اطلاعاتِ آن حساب قاطی نشود).
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    if (window.APEX_GUEST) return;
    var B = window.APEX_BRIDGE || {};
    var A = window.__APEX || {};
    var MOD = B.module || 'store';
    var MSG = 'مهمانی شما تمام شده است. لطف نموده کد فعال‌سازی خریداری کنید.';
    var expiredOn = false, lastMsgAt = 0;

    function realAccount() {
        try { var a = JSON.parse(localStorage.getItem('jouya_user_account') || 'null'); return !!(a && a.email); } catch (e) { return false; }
    }
    function demoActive() { try { return !!(window.JouyaDemo && window.JouyaDemo.isActive()); } catch (e) { return false; } }
    // دادهٔ ورود/ساختِ حساب از صفحهٔ اپیکس در راه است → صفحهٔ ورودِ ماژول باید بماند
    function holdAuth() { return !!(A.handoff || A.handoffActive); }

    // ── دانلودِ JSON ──
    function stamp() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()); }
    function collectFallback() {
        var out = {}, n = localStorage.length, i, k, v;
        for (i = 0; i < n; i++) {
            k = localStorage.key(i);
            if (!k || /^(__|jouya_sync_|jouya_cloud|jouya_gdrive|dbLock)/.test(k)) continue;
            v = localStorage.getItem(k);
            try { out[k] = JSON.parse(v); } catch (e) { out[k] = v; }
        }
        return out;
    }
    function exportJson() {
        var data = null;
        try { var r = window.db && typeof window.db.exportData === 'function' ? window.db.exportData() : null; if (r && r.success) data = r.data; } catch (e) {}
        if (!data) data = collectFallback();
        var text = JSON.stringify(data, null, 2);
        var name = 'APEX-' + MOD + '-guest-' + stamp() + '.json';
        var save = typeof window.__hbSaveJsonFile === 'function' ? window.__hbSaveJsonFile(text, name) : browserSave(text, name);
        return Promise.resolve(save).then(function (res) {
            res = res || { ok: true };
            try { if (typeof window.__hbSavedJsonMsg === 'function' && B.toast) B.toast(B.esc(window.__hbSavedJsonMsg(res)), null, 8000); } catch (e) {}
            return res;
        }).catch(function () { return browserSave(text, name); });
    }
    function browserSave(text, name) {
        try {
            var a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }));
            a.download = name; document.body.appendChild(a); a.click();
            setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 2000);
            return { ok: true };
        } catch (e) { return { ok: false }; }
    }

    // کلیدهای اطلاعاتِ کسب‌وکار (همان فهرستِ خودِ ماژول) — فقط برای «ورود به حسابِ دیگر»
    function businessKeys() {
        var keys = [];
        try { if (typeof window.__hbWipeKeys === 'function') keys = window.__hbWipeKeys(true) || []; } catch (e) {}
        try { if (!keys.length && window.JouyaSync && window.JouyaSync.ALL_BUSINESS_KEYS) keys = window.JouyaSync.ALL_BUSINESS_KEYS.slice(); } catch (e) {}
        if (!keys.length) keys = ['persons', 'products', 'transactions', 'expenses', 'cashboxes', 'cashboxTransactions', 'returns',
            'warehouses', 'warehouseTransfers', 'services', 'meters', 'meterReadings', 'jouya-currencies', 'jouya-exchange-rates',
            'jouya-reference-rates', 'backupHistory', 'dashboardStats', 'activeWarehouseId'];
        if (keys.indexOf('settings') === -1) keys.push('settings');
        return keys;
    }
    function clearGuestData() {
        businessKeys().forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
        try { if (window.JouyaDemo && window.JouyaDemo._reset) window.JouyaDemo._reset(); } catch (e) {}
        ['jouya-demo-badge', 'apx-guest-bar'].forEach(function (id) { var el = document.getElementById(id); if (el) el.remove(); });
        unblock();
    }

    // ── ساختِ حساب / ورود از صفحهٔ اپیکس (اطلاعاتِ مهمان دست‌نخورده می‌ماند) ──
    function activate(module, tab) {
        if (!A.openAuth) return false;
        A.openAuth({ tab: tab || 'register', module: module || MOD, guest: true });
        return true;
    }

    // ── حالتِ «مهمانیِ تمام‌شده» ──
    function inAllowed(t) {
        return !!(t && t.closest && t.closest('#apx-guest-bar, .apx-ov, .apx-toast'));
    }
    function showMsg() {
        if (Date.now() - lastMsgAt < 600 || document.querySelector('.apx-ov[data-guest]')) return;
        lastMsgAt = Date.now();
        var d = B.dialog('<h3>' + MSG.split('.')[0] + '</h3><p>' + MSG + '</p>' +
            '<p class="apx-muted">اطلاعاتِ شما روی این دستگاه محفوظ است و می‌توانید آن را به‌صورتِ فایلِ JSON دانلود کنید.</p>' +
            '<div class="apx-row"><button class="apx-btn pri" data-g="act">ساختِ حساب با کدِ فعال‌سازی</button>' +
            '<button class="apx-btn" data-g="json">دانلودِ اطلاعات (JSON)</button><button class="apx-btn" data-g="x">بستن</button></div>');
        d.el.setAttribute('data-guest', '1');
        d.el.addEventListener('click', function (ev) { var k = ev.target.getAttribute && ev.target.getAttribute('data-g'); if (!k) return; d.close(); act(k); });
    }
    function act(k) {
        if (k === 'act') activate(MOD, 'register');
        else if (k === 'login') activate(MOD, 'login');
        else if (k === 'json') exportJson();
    }
    function blocker(e) {
        // فقط کارِ «کاربر» بسته می‌شود؛ کلیکِ برنامه‌ای (مثلاً دانلودِ همین فایلِ JSON) آزاد است
        if (!expiredOn || !e.isTrusted || inAllowed(e.target)) return;
        if (e.type === 'keydown' && (e.key === 'Tab' || e.key === 'Shift' || e.key === 'Escape')) return;
        e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
        if (e.type === 'click' || e.type === 'submit' || e.type === 'keydown') showMsg();
    }
    var EVENTS = ['click', 'dblclick', 'submit', 'keydown', 'contextmenu', 'auxclick'];
    function block() { EVENTS.forEach(function (t) { window.addEventListener(t, blocker, true); }); }
    function unblock() { expiredOn = false; EVENTS.forEach(function (t) { window.removeEventListener(t, blocker, true); }); }
    function bar() {
        if (document.getElementById('apx-guest-bar') || !document.body) return;
        B.injectCss && B.injectCss();
        var el = document.createElement('div');
        el.id = 'apx-guest-bar';
        el.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483640;background:#b45309;color:#fff;direction:rtl;' +
            'font:700 13.5px/1.8 Vazirmatn,Tahoma,sans-serif;padding:8px 12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,.25)';
        el.innerHTML = '<span><i class="fas fa-hourglass-end"></i> ' + MSG + '</span>' +
            '<button class="apx-btn pri" data-g="act" style="padding:5px 12px">ساختِ حساب / فعال‌سازی</button>' +
            '<button class="apx-btn" data-g="json" style="padding:5px 12px">دانلودِ اطلاعات (JSON)</button>' +
            '<button class="apx-btn" data-g="login" style="padding:5px 12px">ورود به حساب</button>';
        el.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-g]'); if (b) act(b.getAttribute('data-g')); });
        document.body.appendChild(el);
    }
    // demo-mode.jsِ ماژول در پایانِ مهلت این را صدا می‌زند (به‌جای پاک‌کردن). true = رسیدگی شد.
    function onExpired() {
        if (holdAuth()) return true;            // ورود/ساختِ حساب در جریان است؛ صفحهٔ ورود بماند
        if (realAccount()) return false;
        var ov = document.getElementById('auth-screen-overlay'); if (ov) ov.remove();
        var lk = document.getElementById('jouya-demo-lock'); if (lk) lk.remove();
        var bd = document.getElementById('jouya-demo-badge'); if (bd) bd.remove();
        try { document.body.style.overflow = ''; } catch (e) {}
        // (APEX 2.1.14) حالتِ فقط‌خواندنی: همه‌چیز باز است، بی‌نوارِ بالا؛ فقط ثبت بسته است و پنجرهٔ
        //  «ساختِ حساب / دانلودِ JSON» می‌آید. اگر ماژولِ قدیمی آن را نداشت، همان رفتارِ قبلی.
        if (roOn) return true;
        if (window.APEX_RO && typeof window.APEX_RO.enable === 'function') { roOn = true; window.APEX_RO.enable('guest', {}); return true; }
        if (!roWait) {
            roWait = true;
            var n = 0;
            (function wait() {
                if (realAccount()) { roWait = false; return; }
                if (window.APEX_RO && typeof window.APEX_RO.enable === 'function') { roWait = false; roOn = true; window.APEX_RO.enable('guest', {}); return; }
                if (++n < 40) { setTimeout(wait, 250); return; }
                roWait = false;
                if (!expiredOn) { expiredOn = true; block(); }
                if (document.body) bar(); else document.addEventListener('DOMContentLoaded', bar);
            })();
        }
        return true;
    }
    var roOn = false, roWait = false;

    // حسابِ واقعی ساخته شد → حالتِ مهمان برداشته می‌شود (اطلاعات می‌ماند و در حساب همگام می‌شود)
    setInterval(function () {
        if (!realAccount()) return;
        if (roOn) { roOn = false; try { window.APEX_RO.disable('guest'); } catch (e) {} }
        if (!demoActive()) return;
        try { window.JouyaDemo._reset(); } catch (e) {}
        ['jouya-demo-badge', 'apx-guest-bar', 'jouya-demo-lock'].forEach(function (id) { var el = document.getElementById(id); if (el) el.remove(); });
        unblock();
    }, 2000);

    window.APEX_GUEST = {
        MSG: MSG, holdAuth: holdAuth, onExpired: onExpired, activate: activate, exportJson: exportJson,
        hasGuestData: function () { return demoActive() && !realAccount(); }, clearGuestData: clearGuestData,
        isExpiredMode: function () { return expiredOn || roOn; }
    };
})();
