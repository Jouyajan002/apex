/* ════════════════════════════════════════════════════════════════════════════════
   (APEX 2.1.20) دروازهٔ سبکِ قفلِ برنامه
   اگر قفل فعال باشد، پیش از اجرای اسکریپت‌های سنگینِ برنامه فقط همین صفحهٔ رمز اجرا می‌شود؛ پس
   صفحه فوراً باز می‌شود و تایپِ رمز بدونِ تأخیر است. پس از ورود، برنامه مثلِ همیشه بار می‌شود.
   - رمزِ کاربر و کدهای بازیابی با همان الگوریتم و همان کلیدهای قبلی بررسی می‌شوند (چیزی تغییر نمی‌کند).
   - اثرِ انگشت (اندروید: افزونهٔ BiometricAuthNative؛ ویندوز/وب: WebAuthn) همان ثبتِ قبلی (apx_bio_v1) را
     به‌کار می‌برد؛ اگر هنوز ثبت نشده، از همین‌جا ثبت و وارد می‌شود.
   - «فراموشیِ رمز» یا ۳ تلاشِ نادرست → برنامه زیرِ قفل بار می‌شود و قفلِ کاملِ قبلی (بازیابی با ایمیل،
     رمزِ پشتیبانی، بازگشاییِ تیمِ APEX) مثلِ قبل در دسترس است.
   ════════════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    function g(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function s(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    // ابزارهای اثرِ انگشت برای بخشِ تنظیمات هم (حتی وقتی قفل خاموش است)
    window.__apexBioWhy = why; window.__apexBioSupport = support;
    if (window.__appUnlocked || window.__apexLockGate) return;
    if (!(g('dbLockEnabled') === '1' && g('dbLockHash'))) return;
    var ov = document.getElementById('app-lock-overlay');
    if (!ov) return;

    var open = null, done = false, fails = 0;
    window.__apexLockGate = new Promise(function (r) { open = r; });
    try { if (g('darkMode') === '1' && document.body) document.body.classList.add('dark-mode'); } catch (e) {}
    try {
        var css = document.createElement('style'); css.id = 'apx-gate-css';
        css.textContent = '.apx-lk-actions{display:flex;flex-direction:column;gap:8px;margin-top:10px;}' +
            '.apx-lk-bio{min-height:44px;border-radius:12px;border:1px solid #1E3A5F;background:#fff;color:#1E3A5F;font:inherit;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;}' +
            '.apx-lk-bio i{font-size:18px;}' +
            '.apx-lk-link{border:0;background:transparent;color:#1E3A5F;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;padding:4px;text-decoration:underline;text-underline-offset:3px;}' +
            'body.dark-mode .apx-lk-bio{background:#11120F;border-color:#FF852F;color:#FF852F;}body.dark-mode .apx-lk-link{color:#FF9449;}';
        document.head.appendChild(css);
    } catch (e) {}
    ov.style.display = 'flex';
    ov.classList.add('apx-gate');

    function $(id) { return document.getElementById(id); }
    function hash(str) {   // همان _hashLockPass
        str = String(str == null ? '' : str);
        var h = 5381;
        for (var i = 0; i < str.length; i++) { h = ((h << 5) + h) + str.charCodeAt(i); h = h & h; }
        return 'h' + (h >>> 0).toString(16) + 'L' + str.length;
    }
    function normRec(v) { return String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
    function err(t) { var e = $('app-lock-error'); if (e) e.textContent = t || ''; }
    function cleanup() { var a = $('apx-gate-act'); if (a && a.parentNode) a.parentNode.removeChild(a); ov.classList.remove('apx-gate'); }
    function unlock() {
        if (done) return; done = true;
        window.__appUnlocked = true;
        var i = $('app-lock-input'); if (i) i.value = '';
        err(''); cleanup();
        ov.style.display = 'none';
        open(true);
    }
    // برنامه زیرِ قفل بار شود (قفلِ کاملِ قبلی ادامه می‌دهد)
    function release(msg) {
        if (done) return; done = true;
        cleanup();
        open(false);
        if (msg) setTimeout(function () { err(msg); }, 50);
    }
    window.__apexLockGateRelease = release;

    // تا وقتی برنامه بار نشده، دکمه و Enter همین را صدا می‌زنند (بعداً تابعِ اصلیِ برنامه جایگزین می‌شود)
    window._tryUnlockApp = function () {
        if (done) return;
        var i = $('app-lock-input'), v = i ? i.value : '';
        if (!v) { err('لطفاً رمز یا کدِ بازیابی را وارد کنید'); return; }
        var h = hash(v);
        if (h === g('dbLockHash')) { unlock(); return; }
        try {
            var rh = JSON.parse(g('dbLockRecoveryHashes') || '[]'); if (!Array.isArray(rh)) rh = [];
            var k = rh.indexOf(hash(normRec(v)));
            if (k >= 0) { rh.splice(k, 1); s('dbLockRecoveryHashes', JSON.stringify(rh)); unlock(); return; }
        } catch (e) {}
        fails++;
        if (i) { i.value = ''; try { i.focus(); } catch (e) {} }
        if (fails >= 3) { release('رمز یا کدِ بازیابی نادرست است. اگر رمز را فراموش کرده‌اید، گزینهٔ «فراموشیِ رمز» را بزنید.'); return; }
        err('رمز یا کدِ بازیابی نادرست است');
    };

    // ── اثرِ انگشت ──
    var BIO = 'apx_bio_v1';
    function bioSt() { try { return JSON.parse(g(BIO) || 'null'); } catch (e) { return null; } }
    function nativeApp() { try { var C = window.Capacitor; return !!(C && (C.isNativePlatform ? C.isNativePlatform() : C.isNative)); } catch (e) { return false; } }
    function nat() {
        try {
            var C = window.Capacitor; if (!nativeApp()) return null;
            if (C.isPluginAvailable && !C.isPluginAvailable('BiometricAuthNative')) return null;
            return (C.Plugins && C.Plugins.BiometricAuthNative) || (C.registerPlugin ? C.registerPlugin('BiometricAuthNative') : null);
        } catch (e) { return null; }
    }
    function b64u(b) { var s0 = '', a = new Uint8Array(b); for (var i = 0; i < a.length; i++) s0 += String.fromCharCode(a[i]); return btoa(s0).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
    function unb64u(t) { t = String(t).replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; var b = atob(t), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
    function rnd(n) { var a = new Uint8Array(n); (window.crypto || window.msCrypto).getRandomValues(a); return a; }
    function support() {
        var N = nat();
        if (N) return Promise.resolve(N.checkBiometry()).then(function (r) { return (r && (r.isAvailable || r.strongBiometryIsAvailable)) ? { k: 'native' } : { k: null, why: (r && (r.reason || r.code)) || 'no-biometry' }; },
            function (e) { return { k: null, why: (e && (e.code || e.message)) || 'check-failed' }; });
        if (nativeApp()) return Promise.resolve({ k: null, why: 'no-plugin' });
        if (window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable && window.isSecureContext !== false)
            return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(function (ok) { return ok ? { k: 'webauthn' } : { k: null, why: 'no-platform-authenticator' }; }, function () { return { k: null, why: 'no-platform-authenticator' }; });
        return Promise.resolve({ k: null, why: 'no-webauthn' });
    }
    function nAuth(N, reason) {
        // بدونِ androidBiometryStrength: پیش‌فرضِ افزونه (هر نوع اثرِ انگشت/چهرهٔ قابلِ استفاده)
        return N.internalAuthenticate({ reason: reason, cancelTitle: 'انصراف', allowDeviceCredential: false,
            androidTitle: 'ورود به APEX', androidSubtitle: reason, androidConfirmationRequired: false });
    }
    function acct() { try { var u = JSON.parse(g('jouya_user_account') || 'null'); if (u && u.email) return String(u.email); } catch (e) {} return 'apex-user'; }
    function enroll() {
        return support().then(function (r) {
            if (!r.k) { var x = new Error('unsupported'); x.why = r.why; throw x; }
            if (r.k === 'native') return nAuth(nat(), 'برای فعال‌سازیِ ورود با اثرِ انگشت، انگشت را روی حسگر بگذارید').then(function () { return { kind: 'native', at: Date.now() }; });
            var em = acct();
            return navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: 'APEX' }, user: { id: rnd(16), name: em, displayName: em },
                pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
                authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000, attestation: 'none' } })
                .then(function (c) { return { kind: 'webauthn', id: b64u(c.rawId), at: Date.now() }; });
        }).then(function (st) { s(BIO, JSON.stringify(st)); return st; });
    }
    function verify(st) {
        if (st.kind === 'native') { var N = nat(); if (!N) { var x = new Error('unsupported'); x.why = 'no-plugin'; return Promise.reject(x); } return nAuth(N, 'برای ورود به APEX انگشت را روی حسگر بگذارید'); }
        return navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64u(st.id) }], userVerification: 'required', timeout: 60000 } })
            .then(function (a) { if (!a) throw new Error('cancel'); return a; });
    }
    function why(e) {
        var w = (e && (e.why || e.code || e.message || e.name)) || '';
        if (/no-plugin/.test(w)) return 'نسخهٔ نصب‌شدهٔ برنامهٔ اندروید افزونهٔ اثرِ انگشت را ندارد؛ برنامه را از صفحهٔ دانلودِ APEX دوباره نصب کنید (اطلاعاتِ شما حفظ می‌شود). تا آن وقت با رمز وارد شوید.';
        if (/biometryNotEnrolled|not.?enrolled|NONE_ENROLLED/i.test(w)) return 'روی این گوشی هنوز اثرِ انگشتی ثبت نشده است؛ از تنظیماتِ گوشی اثرِ انگشت را ثبت کنید، سپس دوباره امتحان کنید.';
        if (/biometryNotAvailable|no-biometry|HW_UNAVAILABLE|NO_HARDWARE/i.test(w)) return 'حسگرِ اثرِ انگشتِ این دستگاه در دسترس نیست؛ با رمز وارد شوید.';
        if (/no-platform-authenticator|no-webauthn/.test(w)) return 'این دستگاه یا مرورگر حسگرِ اثرِ انگشت/Windows Hello ندارد (یا قفلِ صفحهٔ دستگاه خاموش است)؛ با رمز وارد شوید.';
        if (/userCancel|cancel|NotAllowedError|AbortError/i.test(w)) return 'اثرِ انگشت لغو شد. دوباره بزنید یا رمز را بنویسید.';
        return 'اثرِ انگشت تأیید نشد. دوباره امتحان کنید یا رمز را بنویسید.' + (w ? ' (' + String(w).slice(0, 60) + ')' : '');
    }
    var busy = false;
    function bio() {
        if (done || busy) return; busy = true; err('');
        var st = bioSt();
        var p = st ? verify(st) : enroll();
        p.then(function () { busy = false; unlock(); }, function (e) { busy = false; err(why(e)); });
    }

    // ── دکمه‌ها ──
    var hint = ov.querySelector('.jlk-hint');
    var a = document.createElement('div'); a.id = 'apx-gate-act'; a.className = 'apx-lk-actions';
    a.innerHTML = '<button type="button" id="apx-gate-bio" class="apx-lk-bio"><i class="fas fa-fingerprint"></i> ورود با اثرِ انگشت</button>' +
        '<button type="button" id="apx-gate-forgot" class="apx-lk-link"><i class="fas fa-envelope"></i> فراموشیِ رمز؟</button>';
    if (hint && hint.parentNode) hint.parentNode.insertBefore(a, hint.nextSibling); else (ov.querySelector('.jlk-card') || ov).appendChild(a);
    $('apx-gate-bio').addEventListener('click', bio);
    $('apx-gate-forgot').addEventListener('click', function () {
        release('');
        // وقتی برنامه بار شد، گفت‌وگوی بازیابی باز شود
        var n = 0, t = setInterval(function () { n++; if (window.__apxLock && window.__apxLock.emailRecovery) { clearInterval(t); try { window.__apxLock.emailRecovery(); } catch (e) {} } else if (n > 120) clearInterval(t); }, 100);
    });
    var inp = $('app-lock-input');
    if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 30);
    // اندروید با اثرِ انگشتِ ثبت‌شده: خودکار یک بار درخواست شود
    var st0 = bioSt();
    if (st0 && st0.kind === 'native' && nat()) setTimeout(bio, 350);

    window.__apexGate = { unlock: unlock, release: release, bio: bio, support: support, why: why };
})();
