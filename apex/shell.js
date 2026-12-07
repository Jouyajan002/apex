/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX — صفحهٔ آغاز: انتخابِ نوعِ کسب‌وکار (فقط وقتی دستگاه هنوز کسب‌وکاری ندارد،
 *  یا کاربر «تغییرِ کسب‌وکار» را زده است). ورود/ثبت‌نام و کدِ فعال‌سازی در خودِ ماژول
 *  انجام می‌شود؛ کدِ فعال‌سازی فقط برای همان نوعِ کسب‌وکار پذیرفته می‌شود.
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    var CFG = window.APEX_CONFIG || {};
    var ICONS = {
        store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 13v7h14v-7"/><path d="M10 20v-4h4v4"/></svg>',
        pump: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16"/><path d="M3 21h13"/><path d="M7 7h5v4H7z"/><path d="M15 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3"/></svg>'
    };
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function showNativeWindow() {
        try {
            var T = window.__TAURI__; if (!T || !T.window) return;
            var get = T.window.getCurrentWindow || T.window.getCurrent; if (typeof get !== 'function') return;
            var W = get.call(T.window); if (W && W.show) { W.show(); if (W.setFocus) W.setFocus(); }
        } catch (e) {}
    }

    function render(ctx) {
        var A = window.__APEX, existing = (ctx && ctx.existing) || [];
        var root = document.getElementById('apex-boot') || document.body;
        var mods = CFG.modules || [];
        root.innerHTML =
            '<div class="apex-shell">' +
            '<div class="apex-head"><h1 class="apex-logo">اپیکس <span>APEX</span></h1>' +
            '<p class="apex-tag">یک برنامه برای کسب‌وکارِ شما — فروشگاه، پمپ استیشن و …</p></div>' +
            '<div class="apex-q">نوعِ کسب‌وکارِ خود را انتخاب کنید</div>' +
            '<div class="apex-cards">' + mods.map(function (m) {
                return '<button type="button" class="apex-card" data-m="' + esc(m.id) + '">' +
                    (existing.indexOf(m.id) !== -1 ? '<span class="apex-has">اطلاعاتِ این دستگاه</span>' : '') +
                    (ICONS[m.icon] || '') + '<h3>' + esc(m.title) + '</h3><p>' + esc(m.subtitle) + '</p></button>';
            }).join('') + '</div>' +
            '<div class="apex-act" id="apex-act">' +
            '<button type="button" class="apex-btn pri" data-i="register">ساختنِ حسابِ تازه (با کدِ فعال‌سازی)</button>' +
            '<button type="button" class="apex-btn sec" data-i="login">ورود به حسابِ موجود</button>' +
            '<button type="button" class="apex-btn sec" data-i="open" style="display:none">ادامه با اطلاعاتِ این دستگاه</button>' +
            '</div>' +
            '<p class="apex-note">کدِ فعال‌سازیِ هر کسب‌وکار فقط برای همان نوع معتبر است. اگر از قبل حساب دارید، همان کسب‌وکار را انتخاب و با ایمیلِ خود وارد شوید؛ ' +
            'اطلاعات و کدِ فعال‌سازیِ قبلیِ شما بدونِ تغییر می‌ماند. با یک ایمیل می‌توانید چند کسب‌وکارِ جدا داشته باشید.</p>' +
            '<div class="apex-foot">APEX ' + esc(CFG.SHELL_VERSION || '') + '</div>' +
            '</div>';
        var sel = null, act = root.querySelector('#apex-act'), openBtn = act.querySelector('[data-i="open"]');
        root.querySelectorAll('.apex-card').forEach(function (c) {
            c.addEventListener('click', function () {
                root.querySelectorAll('.apex-card').forEach(function (x) { x.classList.remove('sel'); });
                c.classList.add('sel'); sel = c.getAttribute('data-m');
                act.classList.add('on');
                openBtn.style.display = existing.indexOf(sel) !== -1 ? '' : 'none';
                try { act.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
            });
        });
        act.addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b || !sel || !A) return;
            var i = b.getAttribute('data-i');
            A.launch(sel, i === 'open' ? '' : i);
        });
        showNativeWindow();
    }
    window.APEX_SHELL = { render: render };
})();
