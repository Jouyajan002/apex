/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX — پروفایلِ هدرِ داشبورد (بخشِ مشترکِ همهٔ ماژول‌ها)
 * ---------------------------------------------------------------------------
 *  به پنجرهٔ «پروفایلِ کاربر» (دکمهٔ هدرِ داشبورد) این‌ها افزوده می‌شود:
 *    ‑ کاربرِ واردشده (نام + نقش) و «ورودِ کاربر»: هر کاربرِ این کسب‌وکار (مالک یا کارمندی که
 *      مالک در فورمِ کارمند برایش نام کاربری ساخته) با نام کاربری و رمزِ خودش و نقشِ خودش وارد
 *      می‌شود. جابه‌جاییِ کاربر هیچ داده‌ای پاک نمی‌کند.
 *    ‑ «کسب‌وکارهای من»: جابه‌جایی میانِ کسب‌وکارهای همین حساب (هر کدام دادهٔ جدا دارد)
 *  (APEX 2.1.3: «تعویضِ حساب»، «افزودنِ کسب‌وکار» و «اعضا و دسترسی‌ها» از این‌جا برداشته شد؛
 *   کاربران و صلاحیت‌ها از فورمِ کارمند تعیین می‌شوند.)
 *  هیچ تابع یا دادهٔ ماژول تغییر نمی‌کند؛ پنجرهٔ خودِ ماژول ساخته می‌شود و این بخش زیرِ آن می‌آید.
 * ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    if (window.APEX_PROFILE) return;
    var B = window.APEX_BRIDGE, A = window.__APEX || {}, CFG = window.APEX_CONFIG || {};
    if (!B) return;
    var esc = B.esc, MOD = B.module, P = B.P;

    var CSS = '' +
        '.apx-pp{border-top:1px solid rgba(148,163,184,.35);margin-top:10px;padding-top:8px;direction:rtl;font-family:inherit}' +
        '.apx-pp-row{display:flex;align-items:center;gap:8px;justify-content:space-between;margin:4px 0;font-size:13px}' +
        '.apx-pp-row b{font-weight:800}' +
        '.apx-pp-cap{font-size:11.5px;opacity:.7;margin:10px 0 4px;font-weight:700}' +
        '.apx-pp-biz{display:flex;flex-direction:column;gap:5px}' +
        '.apx-pp-b{display:flex;align-items:center;gap:8px;width:100%;text-align:right;border:1px solid rgba(148,163,184,.45);background:transparent;' +
        'color:inherit;border-radius:10px;padding:7px 9px;font:inherit;font-size:12.5px;cursor:pointer}' +
        '.apx-pp-b.cur{border-color:#2563eb;background:rgba(37,99,235,.08);cursor:default}' +
        '.apx-pp-b small{margin-inline-start:auto;opacity:.7;font-size:11px}' +
        '.apx-pp-act{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
        '.apx-pp-l{border:0;background:rgba(148,163,184,.18);color:inherit;border-radius:9px;padding:6px 10px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}' +
        '.apx-pp-l.pri{background:#2563eb;color:#fff}' +
        // (2.1.32) «کسب‌وکارهای بیشتر من» زیرِ نامِ کسب‌وکار در صفحهٔ اصلی — بی‌پس‌زمینه
        '#apx-modpick{display:none !important}' +
        '.apx-mb{display:block;margin-top:2px;line-height:1.2;direction:rtl}' +
        '.apx-mb-btn{border:0 !important;background:transparent !important;box-shadow:none !important;color:inherit;opacity:.78;font:inherit;font-size:12px;font-weight:700;padding:2px 0;margin:0;cursor:pointer;display:inline-flex;align-items:center;gap:5px;min-height:0;width:auto}' +
        '.apx-mb-btn:hover{opacity:1}' +
        '.apx-mb-btn i{font-size:10px;transition:transform .15s}' +
        '.apx-mb-btn[aria-expanded=true] i{transform:rotate(180deg)}' +
        '.apx-mb-after{margin:-4px 0 8px;padding:0 4px}' +
        '.apx-mb-pop{position:fixed;z-index:100060;min-width:230px;max-width:92vw;max-height:70vh;overflow:auto;background:var(--nd-card,#fff);color:var(--nd-text,#0f172a);border:1px solid rgba(148,163,184,.45);border-radius:12px;box-shadow:0 10px 30px rgba(15,23,42,.18);padding:8px;direction:rtl;display:flex;flex-direction:column;gap:5px;font-family:inherit}' +
        'body.dark-mode .apx-mb-pop{background:#1e293b;color:#e2e8f0;border-color:#334155}';
    function css() {
        B.injectCss();
        if (document.getElementById('apx-pp-css')) return;
        var s = document.createElement('style'); s.id = 'apx-pp-css'; s.textContent = CSS; document.head.appendChild(s);
    }
    function modById(id) { for (var i = 0; i < B.modules.length; i++) if (B.modules[i].id === id) return B.modules[i]; return null; }
    function email() { var S = B.session(); return (S && S.email) || ''; }

    // ─────────── رمزِ مدیر ───────────
    function askAdmin(title, then) {
        if (!B.hasAdminPass()) {
            var d0 = B.dialog('<h3>' + esc(title) + '</h3><p>اول باید «رمزِ مدیر» ساخته شود. رمزِ مدیر همان رمزی است که برنامه را باز می‌کند ' +
                '(تنظیمات › امنیت). پس از ساختن، همین رمز برای تغییرِ نقش هم لازم است.</p>' +
                '<div class="apx-row">' + (B.can('roles.manage') ? '<button class="apx-btn pri" data-k="sec">ساختنِ رمزِ مدیر</button>' : '') +
                '<button class="apx-btn" data-k="x">بستن</button></div>');
            d0.el.addEventListener('click', function (ev) {
                var k = ev.target.getAttribute && ev.target.getAttribute('data-k'); if (!k) return;
                d0.close();
                if (k === 'sec') { try { window.openSidebar && window.openSidebar(); window.ssbOpenSub && window.ssbOpenSub('security'); } catch (e) {} }
            });
            return;
        }
        var d = B.dialog('<h3>' + esc(title) + '</h3><p>رمزِ مدیر (همان رمزی که برنامه را باز می‌کند) را وارد کنید.</p>' +
            '<input class="apx-in" type="password" autocomplete="off" id="apx-pw"><div class="apx-err" id="apx-pw-err"></div>' +
            '<div class="apx-row"><button class="apx-btn pri" id="apx-pw-ok">تأیید</button><button class="apx-btn" id="apx-pw-x">انصراف</button></div>');
        var inp = d.$('#apx-pw'), fails = 0;
        setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
        var ok = function () {
            if (B.verifyAdmin(inp.value)) { d.close(); then(); return; }
            fails++; inp.value = ''; d.$('#apx-pw-err').textContent = 'رمز نادرست است' + (fails >= 3 ? ' (' + fails + ' بار)' : '');
        };
        d.$('#apx-pw-ok').onclick = ok;
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); });
        d.$('#apx-pw-x').onclick = d.close;
    }

    // ─────────── تغییرِ نقش ───────────
    function openRoles() {
        var dr = B.deviceRole(), er = B.role(), cr = B.cloudRole();
        var d = B.dialog('<h3>تغییرِ نقش</h3>' +
            '<p>نقشِ فعلیِ این دستگاه: <b>' + esc(B.roleFa(er)) + '</b>' + (cr !== 'owner' ? ' <span class="apx-muted">(نقشِ شما در این کسب‌وکار: ' + esc(B.roleFa(cr)) + ')</span>' : '') + '</p>' +
            '<div class="apx-roles">' + B.ROLES.map(function (r) {
                return '<label class="' + (r.id === dr ? 'cur' : '') + '"><input type="radio" name="apx-role" value="' + r.id + '"' + (r.id === dr ? ' checked' : '') + '>' +
                    '<span><b>' + esc(r.fa) + '</b><small>' + esc(r.d) + '</small></span></label>';
            }).join('') + '</div>' +
            '<div class="apx-row"><button class="apx-btn pri" id="apx-role-save">ذخیره (با رمزِ مدیر)</button><button class="apx-btn" id="apx-role-x">بستن</button></div>' +
            '<p class="apx-muted">رمزِ مدیر همان رمزی است که برنامه را باز می‌کند و از «تنظیمات › امنیت» عوض می‌شود (فقط مالک).</p>');
        d.$('#apx-role-x').onclick = d.close;
        d.$('#apx-role-save').onclick = function () {
            var sel = d.el.querySelector('input[name="apx-role"]:checked'); if (!sel) return;
            var to = sel.value, from = B.deviceRole();
            if (to === from) { d.close(); return; }
            askAdmin('تغییرِ نقش به «' + B.roleFa(to) + '»', function () {
                B.setDeviceRole(to);
                B.audit(B.wsId(), 'client.role_changed', { from: from, to: to, module: MOD });
                d.close();
                B.toast('نقشِ این دستگاه: ' + esc(B.roleFa(B.role())));
                try { if (window.showSection && window.showSection.__apexOrig) window.showSection('dashboard'); } catch (e) {}
            });
        };
    }

    // ─────────── اعضا و دسترسی‌ها (مالک) ───────────
    function memberErr(code) {
        return ({ user_not_found: 'کاربری با این ایمیل در APEX ثبت‌نام نکرده است', forbidden: 'اجازه ندارید', bad_role: 'نقش نامعتبر است',
            owner_fixed: 'نقشِ مالکِ کسب‌وکار قابلِ تغییر یا حذف نیست', already_member: 'این کاربر از قبل عضو است',
            not_member: 'این کاربر عضو نیست' })[code] || (code || 'ناموفق');
    }
    function openMembers() {
        var ws = B.wsId();
        if (!B.onUnified || !B.session() || !ws) { B.toast('برای مدیریتِ اعضا اول وارد حسابِ ابری شوید.'); return; }
        var opts = B.ROLES.filter(function (r) { return r.id !== 'owner'; });
        var d = B.dialog('<h3>اعضا و دسترسی‌ها — ' + esc(B.me.title) + '</h3>' +
            '<p class="apx-muted">هر کارمند با ایمیلِ خودش در APEX حساب بسازد؛ سپس این‌جا اضافه شود. پس از ورود، فقط اطلاعاتِ همین کسب‌وکار را با نقشِ تعیین‌شده می‌بیند.</p>' +
            '<div id="apx-mem-list" class="apx-muted">در حال بارگذاری…</div>' +
            '<input class="apx-in" id="apx-mem-email" type="email" placeholder="ایمیلِ کارمند">' +
            '<select class="apx-in" id="apx-mem-role">' + opts.map(function (r) { return '<option value="' + r.id + '">' + esc(r.fa) + '</option>'; }).join('') + '</select>' +
            '<div class="apx-err" id="apx-mem-err"></div><div class="apx-row"><button class="apx-btn pri" id="apx-mem-add">افزودنِ عضو</button><button class="apx-btn" id="apx-mem-x">بستن</button></div>');
        var list = d.$('#apx-mem-list'), err = d.$('#apx-mem-err');
        d.$('#apx-mem-x').onclick = d.close;
        var load = function () {
            B.rpc('apex_list_members', { p_ws: ws }).then(function (rows) {
                if (rows && rows.ok === false) { list.textContent = memberErr(rows.error); return; }
                rows = Array.isArray(rows) ? rows : (rows && rows.members) || [];
                if (!rows.length) { list.textContent = 'عضوی نیست.'; return; }
                list.innerHTML = rows.map(function (m) {
                    var uid = m.user_id;
                    return '<div class="apx-mem"><span>' + esc(m.email || uid) + ' — <b>' + esc(B.roleFa(m.role)) + '</b></span>' + (m.is_owner ? '' :
                        '<span><select data-u="' + esc(uid) + '" class="apx-mem-sel">' + opts.map(function (r) {
                            return '<option value="' + r.id + '"' + (r.id === m.role ? ' selected' : '') + '>' + esc(r.fa) + '</option>'; }).join('') + '</select> ' +
                        '<button class="apx-btn dan" data-rm="' + esc(uid) + '">حذف</button></span>') + '</div>';
                }).join('');
            }).catch(function (e) { list.textContent = 'بارگذاری نشد: ' + e.message; });
        };
        load();
        d.$('#apx-mem-add').onclick = function () {
            var em = d.$('#apx-mem-email').value.trim(), role = d.$('#apx-mem-role').value;
            if (!em) { err.textContent = 'ایمیل را بنویسید'; return; }
            askAdmin('افزودنِ ' + em + ' به‌عنوانِ «' + B.roleFa(role) + '»', function () {
                B.rpc('apex_add_member', { p_ws: ws, p_email: em, p_role: role }).then(function (j) {
                    if (j && j.ok === false) { err.textContent = memberErr(j.error); return; }
                    err.textContent = ''; d.$('#apx-mem-email').value = ''; load(); B.toast('عضو اضافه شد');
                }).catch(function (e) { err.textContent = e.message; });
            });
        };
        list.addEventListener('change', function (ev) {
            var s = ev.target; if (!s.classList || !s.classList.contains('apx-mem-sel')) return;
            askAdmin('تغییرِ نقشِ عضو', function () {
                B.rpc('apex_set_member_role', { p_ws: ws, p_user: s.getAttribute('data-u'), p_role: s.value })
                    .then(function (j) { if (j && j.ok === false) err.textContent = memberErr(j.error); load(); })
                    .catch(function (e) { err.textContent = e.message; load(); });
            });
        });
        list.addEventListener('click', function (ev) {
            var u = ev.target.getAttribute && ev.target.getAttribute('data-rm'); if (!u) return;
            askAdmin('حذفِ عضو از این کسب‌وکار', function () {
                B.rpc('apex_remove_member', { p_ws: ws, p_user: u })
                    .then(function (j) { if (j && j.ok === false) err.textContent = memberErr(j.error); load(); })
                    .catch(function (e) { err.textContent = e.message; });
            });
        });
    }

    // ─────────── کسب‌وکارهای من ───────────
    function cachedBiz() {
        var c = B.rjson(P + 'acct_ws', null), out = {}, list = (c && c.list) || [];
        if (c && c.email && email() && String(c.email).toLowerCase() !== String(email()).toLowerCase()) list = [];   // (2.1.24) فهرستِ حسابِ دیگری روی همین دستگاه
        list.forEach(function (w) { if (w && w.business_type && !out[w.business_type]) out[w.business_type] = { type: w.business_type, name: w.name || '', role: w.role || '' }; });
        if (!out[MOD]) out[MOD] = { type: MOD, name: '', role: B.cloudRole() };
        return Object.keys(out).map(function (k) { return out[k]; }).filter(function (x) { return modById(x.type); });
    }
    function refreshBiz(cb) {
        if (!B.onUnified || !B.session()) return;
        B.rpc('apex_my_workspaces', {}).then(function (list) {
            if (Array.isArray(list)) { B.rset(P + 'acct_ws', JSON.stringify({ at: Date.now(), list: list, email: email() })); cb && cb(); }
        }).catch(function () {});
    }
    // رفتن به کسب‌وکارِ دیگر. اگر آن کسب‌وکار روی این دستگاه نشستِ فعال دارد → فوری؛
    // وگرنه یک بار رمزِ همین حساب پرسیده و ورود در همان ماژول انجام می‌شود.
    function switchTo(type) {
        if (type === MOD) return;
        var go = function (h) {
            try { if (window.JouyaSync && window.JouyaSync.pushNow) window.JouyaSync.pushNow(); } catch (e) {}
            B.rset(P + 'want_module', type);
            var LA = window.APEX_LAUNCH_ANY, known = !!(A.moduleById && A.moduleById(type)), extra = type === 'education' || type === 'hospital';
            // (2.1.31) برنامه‌ای که لانچرِ نصب‌شده آن را نمی‌شناسد از یک صفحهٔ تمیز باز می‌شود (نه نوشتن روی همین برنامه)؛
            //  وگرنه لایه‌های برنامهٔ فعلی (حافظه، پل، فهرستِ برنامه‌ها) در برنامهٔ تازه می‌ماند و برگشت ممکن نبود.
            if (LA && (!known || (extra && A.isNative && A.isNative()))) {
                setTimeout(function () {
                    try { if (A.rawSet) A.rawSet(P + 'auth', JSON.stringify({ launch: type })); else B.rset(P + 'auth', JSON.stringify({ launch: type })); } catch (e) {}
                    if (h && A.handoffReload) A.handoffReload(h, type); else location.reload();
                }, 500);
                return;
            }   // (2.1.23) برنامهٔ تازه روی نسخهٔ نصب‌شدهٔ قبلی
            setTimeout(function () { if (h) A.handoffReload(h, type); else { B.rset(P + 'active_module', type); location.reload(); } }, 500);
        };
        // (2.1.29) نشستِ آن برنامه روی این دستگاه از حسابِ دیگری است → همان مسیرِ ورود با همین حساب (نه بازکردنِ حسابِ دیگر)
        if (hasLocalSession(type) && !otherAcctThere(type)) { go(null); return; }
        // (2.1.24) مهمان → همان برنامه هم به‌صورتِ مهمان (اطلاعاتِ هر برنامه جدا)
        if (!B.session()) {
            if (isGuestHere() || B.rget(P + 'guest:' + type) === '1') { B.rset(P + 'guest_go:' + type, String(Date.now())); go({ mode: 'guest' }); return; }
            if (A.openAuth) { A.openAuth({ tab: 'login', module: type }); return; }
        }
        if (B.rget(P + 'guest:' + type) === '1' && !cachedBiz().some(function (x) { return x.type === type; })) { B.rset(P + 'guest_go:' + type, String(Date.now())); go({ mode: 'guest' }); return; }   // آن برنامه در این حساب نیست ولی روی دستگاه مهمان است
        // (2.1.25) برنامه‌ای که هنوز در این حساب نیست → افزودن با کدِ فعال‌سازی (اطلاعاتِ فعلی دست نمی‌خورد)
        if (!cachedBiz().some(function (x) { return x.type === type; })) {
            if (!B.rjson(P + 'acct_ws', null) && !switchTo._r) { switchTo._r = 1; refreshBiz(function () { switchTo(type); }); setTimeout(function () { switchTo._r = 0; }, 4000); return; }
            addApp(type);   // (2.1.26) در خودِ برنامه
            return;
        }
        if (navigator.onLine === false) { B.toast('برای بارِ اول باز کردنِ این برنامه روی این دستگاه اینترنت لازم است.'); return; }
        // (2.1.24) حسابِ واردشده → نشستِ جدا برای برنامهٔ مقصد، بی‌پرسیدنِ دوبارهٔ رمز (اگر آن برنامه پشتیبانی کند)
        if (SESSION_APPS[type]) {
            B.toast('در حالِ باز کردنِ «' + esc(B.modTitle(type)) + '»…');
            forkSession(type).then(function (sess) { go({ mode: 'session', session: sess, email: email() }); }, function () { askPw(); });
            return;
        }
        askPw();
        function askPw() {
        var em = email();
        var d = B.dialog('<h3>رفتن به «' + esc(B.modTitle(type)) + '»</h3>' +
            '<p>برای بارِ اول روی این دستگاه، رمزِ حسابِ <b dir="ltr">' + esc(em || '—') + '</b> را وارد کنید.</p>' +
            (em ? '' : '<input class="apx-in" id="apx-sw-em" type="email" placeholder="ایمیل" dir="ltr">') +
            '<input class="apx-in" id="apx-sw-pw" type="password" placeholder="رمزِ حساب" autocomplete="current-password">' +
            '<div class="apx-err" id="apx-sw-err"></div>' +
            '<div class="apx-row"><button class="apx-btn pri" id="apx-sw-ok">ورود و رفتن</button><button class="apx-btn" id="apx-sw-x">انصراف</button></div>');
        d.$('#apx-sw-x').onclick = d.close;
        var ok = function () {
            var e2 = em || (d.$('#apx-sw-em') && d.$('#apx-sw-em').value.trim().toLowerCase()), pw = d.$('#apx-sw-pw').value;
            if (!e2 || !pw) { d.$('#apx-sw-err').textContent = 'ایمیل و رمز را بنویسید'; return; }
            d.$('#apx-sw-ok').disabled = true; d.$('#apx-sw-err').textContent = 'در حال بررسی…';
            // بررسیِ رمز با سرورِ مشترک (اگر اینترنت نیست، ورود به خودِ ماژول سپرده می‌شود)
            fetch(CFG.supabaseUrl + '/auth/v1/token?grant_type=password', { method: 'POST',
                headers: { apikey: CFG.supabaseAnonKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e2, password: pw }) })
                .then(function (r) {
                    if (r.ok) { d.close(); go({ mode: 'login', email: e2, password: pw }); return; }
                    d.$('#apx-sw-ok').disabled = false; d.$('#apx-sw-err').textContent = 'ایمیل یا رمز نادرست است';
                }, function () { d.close(); go({ mode: 'login', email: e2, password: pw }); });
        };
        d.$('#apx-sw-ok').onclick = ok;
        d.$('#apx-sw-pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); });
        setTimeout(function () { try { d.$('#apx-sw-pw').focus(); } catch (e) {} }, 50);
        }
    }
    // ═════════ (2.1.26) «افزودنِ اپلیکیشن»: انتخابِ برنامه + کدِ فعال‌سازی + اطلاعاتِ کسب‌وکار، در خودِ برنامه ═════════
    //  برنامهٔ تازه با همین حساب ساخته و فعال می‌شود؛ اطلاعات، کارمندان و نقش‌های هر برنامه جداست و به برنامهٔ فعلی دست نمی‌خورد.
    function canAddApp() {
        if (!B.session() || !B.onUnified) return false;
        var role = B.cloudRole ? B.cloudRole() : 'owner';
        return !role || role === 'owner';
    }
    var AA_ERR = { not_found: 'این کدِ فعال‌سازی درست نیست.', already_used: 'این کدِ فعال‌سازی قبلاً استفاده شده است.',
        expired: 'مدتِ این کدِ فعال‌سازی تمام شده است.', inactive: 'این کدِ فعال‌سازی فعال نیست.' };
    var AA_ICON = { store: 'fa-store', pump: 'fa-gas-pump', education: 'fa-graduation-cap', hospital: 'fa-hospital' };
    // (2.1.27) مهمان هم دکمهٔ «افزودنِ اپلیکیشن» را می‌بیند؛ افزودن به «حساب» نیاز دارد، پس اول ساختِ حساب
    //  با کدِ فعال‌سازی (اطلاعاتِ همین دستگاه می‌ماند) یا ورود به حسابِ موجود.
    function guestAdd() { try { return !B.session() && isGuestHere() && !!(window.APEX_GUEST && window.APEX_GUEST.activate); } catch (e) { return false; } }
    // (2.1.28) گزارشِ تشخیصی برای پشتیبانی: فقط رویدادهای فنی (بدونِ هیچ اطلاعاتِ کسب‌وکار)
    function sendDiag() {
        var D = window.APEX_DIAG; if (!D) return;
        var d = B.dialog('<h3>گزارشِ تشخیصی</h3><p class="apx-muted">در حالِ فرستادن…</p>');
        D.upload(true).then(function (j) {
            d.close();
            var code = (j && j.code) || D.device();
            var ok = !!(j && j.ok);
            var d2 = B.dialog('<h3>گزارشِ تشخیصی</h3><p>' + (ok ? 'گزارش فرستاده شد.' : 'اتصال برقرار نشد؛ گزارش روی همین دستگاه نگه داشته شد و با اتصال دوباره فرستاده می‌شود.') + '</p>' +
                '<p>کدِ گزارش: <b dir="ltr" style="font-size:18px;letter-spacing:1px">' + esc(code) + '</b></p><p class="apx-muted">همین کد را برای پشتیبانی بفرستید.</p>' +
                '<div class="apx-row"><button class="apx-btn" id="dg-copy">کپیِ متنِ گزارش</button><button class="apx-btn pri" id="dg-ok">بستن</button></div>');
            d2.$('#dg-ok').onclick = d2.close;
            // اگر فرستادن ممکن نبود: متنِ گزارش کپی شود تا در واتساپ/تلگرام فرستاده شود
            d2.$('#dg-copy').onclick = function () {
                var txt = 'APEX-DIAG ' + code + '\n' + JSON.stringify({ v: D.versions(), ua: navigator.userAgent, ev: D.all().slice(-120) });
                var done = function () { B.toast('متنِ گزارش کپی شد؛ آن را برای پشتیبانی بفرستید.'); };
                try { navigator.clipboard.writeText(txt).then(done, function () { fallback(); }); } catch (e) { fallback(); }
                function fallback() { try { var t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); done(); } catch (e) {} }
            };
        });
    }
    function guestAddApp() {
        var d = B.dialog('<h3>افزودنِ اپلیکیشن</h3><p>برای افزودنِ اپلیکیشن به حساب، اول با کدِ فعال‌سازی حساب بسازید یا وارد حسابِ خود شوید. ' +
            'اطلاعاتی که در حالتِ مهمان ثبت کرده‌اید روی همین دستگاه می‌ماند.</p>' +
            '<div class="apx-row"><button class="apx-btn pri" id="ga-reg">ساختِ حساب با کدِ فعال‌سازی</button><button class="apx-btn" id="ga-login">ورود به حساب</button></div>' +
            '<div class="apx-row"><button class="apx-btn" id="ga-x">انصراف</button></div>');
        d.$('#ga-x').onclick = d.close;
        d.$('#ga-reg').onclick = function () { d.close(); window.APEX_GUEST.activate(MOD, 'register'); };
        d.$('#ga-login').onclick = function () { d.close(); window.APEX_GUEST.activate(MOD, 'login'); };
    }
    function addApp(pre) {
        if (guestAdd()) return guestAddApp();
        if (!canAddApp()) { B.toast(B.session() ? 'دسترسی محدود است.' : 'برای افزودنِ اپلیکیشن، اول وارد حسابِ خود شوید.'); return; }
        var have = {}; cachedBiz().forEach(function (x) { have[x.type] = 1; }); have[MOD] = 1;
        var list = B.modules.filter(function (m) { return !have[m.id]; });
        if (!list.length) { B.toast('همهٔ اپلیکیشن‌ها در حسابِ شما فعال است.'); return; }
        var sel = (pre && !have[pre] && modById(pre)) ? pre : list[0].id;
        var d = B.dialog('<h3>افزودنِ اپلیکیشن</h3><p class="apx-muted" style="margin-top:0">اپلیکیشنِ تازه کنارِ برنامه‌های فعلیِ شما با همین حساب فعال می‌شود و اطلاعاتِ هر کدام جدا می‌ماند.</p>' +
            '<div class="apx-roles" id="aa-apps">' + list.map(function (m) {
                return '<label' + (m.id === sel ? ' class="cur"' : '') + '><input type="radio" name="aa-t" value="' + esc(m.id) + '"' + (m.id === sel ? ' checked' : '') + '>' +
                    '<span><b><i class="fas ' + (AA_ICON[m.id] || 'fa-cube') + '"></i> ' + esc(m.title) + '</b><small>' + esc(m.subtitle || '') + '</small></span></label>';
            }).join('') + '</div>' +
            '<label class="apx-muted" for="aa-code" style="display:block;margin-top:10px">کدِ فعال‌سازی</label><input class="apx-in" id="aa-code" dir="ltr" autocomplete="off" placeholder="APEX-XXXX-XXXX-XXXX" style="text-transform:uppercase;letter-spacing:1px;font-family:monospace">' +
            '<label class="apx-muted" for="aa-name" id="aa-bl" style="display:block;margin-top:8px"></label><input class="apx-in" id="aa-name" autocomplete="organization">' +
            '<label class="apx-muted" for="aa-phone" style="display:block;margin-top:8px">شماره تماس (اختیاری)</label><input class="apx-in" id="aa-phone" dir="ltr" inputmode="tel" placeholder="07xxxxxxxx">' +
            '<label class="apx-muted" for="aa-addr" style="display:block;margin-top:8px">آدرس (اختیاری)</label><input class="apx-in" id="aa-addr" placeholder="شهر، ولایت">' +
            '<div class="apx-err" id="aa-err"></div>' +
            '<div class="apx-row"><button class="apx-btn pri" id="aa-ok">افزودن</button><button class="apx-btn" id="aa-x">انصراف</button></div>');
        var cur = function () { var r = d.el.querySelector('input[name=aa-t]:checked'); return r ? r.value : sel; };
        var paint = function () {
            var t = cur(), m = modById(t);
            [].forEach.call(d.el.querySelectorAll('#aa-apps label'), function (l) { l.classList.toggle('cur', l.querySelector('input').value === t); });
            d.$('#aa-bl').textContent = (m && m.bizLabel) || 'نامِ کسب‌وکار';
        };
        [].forEach.call(d.el.querySelectorAll('input[name=aa-t]'), function (r) { r.onchange = function () { paint(); d.$('#aa-err').textContent = ''; }; });
        paint();
        d.$('#aa-x').onclick = d.close;
        var errEl = d.$('#aa-err'), btn = d.$('#aa-ok');
        var fail = function (msg) { errEl.textContent = msg; btn.disabled = false; btn.textContent = 'افزودن'; };
        btn.onclick = function () {
            var t = cur(), code = String(d.$('#aa-code').value || '').trim().toUpperCase(), name = String(d.$('#aa-name').value || '').trim();
            if (!code) { errEl.textContent = 'کدِ فعال‌سازی را بنویسید.'; d.$('#aa-code').focus(); return; }
            if (!name) { errEl.textContent = (((modById(t) || {}).bizLabel) || 'نامِ کسب‌وکار') + ' را بنویسید.'; d.$('#aa-name').focus(); return; }
            if (navigator.onLine === false) { errEl.textContent = 'برای افزودنِ اپلیکیشن به اینترنت وصل شوید.'; return; }
            btn.disabled = true; btn.textContent = 'در حالِ بررسی…'; errEl.textContent = '';
            var info = { name: name, phone: String(d.$('#aa-phone').value || '').trim(), address: String(d.$('#aa-addr').value || '').trim(), at: Date.now() };
            var ws = null;
            B.rpc('apex_check_license', { p_code: code, p_type: t }).then(function (j) {
                if (!j || j.valid !== true) {
                    var e = j && j.error;
                    throw new Error(e === 'wrong_type' ? ('این کد مخصوصِ «' + B.modTitle(j.business_type) + '» است.') : (AA_ERR[e] || 'این کدِ فعال‌سازی درست نیست.'));
                }
                btn.textContent = 'در حالِ افزودن…';
                return B.rpc('apex_bootstrap_workspace', { p_type: t, p_name: name });
            }).then(function (j) {
                if (!j || !j.ok || !j.workspace_id) throw new Error('افزودن ممکن نشد؛ لطفاً دوباره تلاش کنید.');
                ws = j.workspace_id;
                return B.rpc('apex_claim_license', { p_code: code, p_workspace: ws });
            }).then(function (j) {
                if (!j || !j.ok) throw new Error(AA_ERR[j && j.error] || 'فعال‌سازی ممکن نشد؛ لطفاً دوباره تلاش کنید.');
                B.rset(P + 'newbiz:' + t, JSON.stringify(info));
                // فهرستِ برنامه‌های حساب تازه شود
                var c = B.rjson(P + 'acct_ws', null) || { list: [] }, lst = (c.list || []).filter(function (w) { return w.workspace_id !== ws; });
                lst.push({ workspace_id: ws, business_type: t, name: name, role: 'owner' });
                B.rset(P + 'acct_ws', JSON.stringify({ at: Date.now(), list: lst, email: email() }));
                refreshBiz(function () { var el = document.getElementById('apx-pp-biz'); if (el) el.innerHTML = bizHtml(); paintSuite(); mbPaint(); });
                d.close();
                var dd = B.dialog('<h3><i class="fas fa-circle-check" style="color:#16a34a"></i> «' + esc(B.modTitle(t)) + '» اضافه شد</h3><p>اپلیکیشنِ تازه با همین حساب فعال است و اطلاعاتِ آن جدا از برنامه‌های دیگر نگه‌داری می‌شود.</p>' +
                    '<div class="apx-row"><button class="apx-btn pri" id="aa-open">باز کردنِ «' + esc(B.modTitle(t)) + '»</button><button class="apx-btn" id="aa-later">بعداً</button></div>');
                dd.$('#aa-later').onclick = dd.close;
                dd.$('#aa-open').onclick = function () { dd.close(); switchTo(t); };
            }).catch(function (e) {
                var m = e && e.message;
                if (e && (e.status === 401 || m === 'no_session')) m = 'برای ادامه یک بار دوباره وارد حسابِ خود شوید.';
                else if (!m || /^HTTP|fetch|network|Failed/i.test(m)) m = 'اتصال برقرار نشد؛ لطفاً اینترنت را بررسی و دوباره تلاش کنید.';
                fail(m);
            });
        };
        d.$('#aa-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') d.$('#aa-name').focus(); });
        setTimeout(function () { try { d.$('#aa-code').focus(); } catch (e) {} }, 60);
    }
    // برنامه‌هایی که «ورود با نشستِ جدا» را می‌پذیرند (بی‌رمز)
    var SESSION_APPS = { education: 1, hospital: 1 };
    function forkSession(type) {
        var S = B.session(); if (!S || !S.access_token) return Promise.reject(new Error('no_session'));
        return fetch(CFG.supabaseUrl + '/functions/v1/apex-session', { method: 'POST',
            headers: { apikey: CFG.supabaseAnonKey, Authorization: 'Bearer ' + S.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ module: type }) })
            .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j || !j.session) throw new Error((j && j.error) || 'fork'); return j.session; }); });
    }
    function hasLocalSession(t) { return !!((A.hasSession && A.hasSession(t)) || (window.APEX_HAS_SESSION && window.APEX_HAS_SESSION(t))); }
    function sessEmailOf(t) {
        try { var m = A.moduleById && A.moduleById(t); var o = JSON.parse(B.rget(((m && m.storagePrefix) || '') + 'jouya_sync_session') || 'null'); return o && o.email ? String(o.email).trim().toLowerCase() : ''; } catch (e) { return ''; }
    }
    function otherAcctThere(t) { var me = String(email() || '').trim().toLowerCase(), e = sessEmailOf(t); return !!(B.session() && me && e && e !== me); }
    function hasRealSession(t) { try { return !!(A.hasSession && A.hasSession(t)); } catch (e) { return false; } }   // (2.1.25) برچسبِ «مهمان» درست
    function isGuestHere() {
        try { if (window.JouyaDemo && window.JouyaDemo.isActive && window.JouyaDemo.isActive()) return true; } catch (e) {}
        try { if (window.EDU && window.EDU.Auth && window.EDU.Auth.isGuest()) return true; } catch (e) {}
        try { if (window.HOS && window.HOS.Auth && window.HOS.Auth.isGuest()) return true; } catch (e) {}
        return false;
    }
    // «برنامه‌های من»: برنامه‌های همین حساب + برنامه‌هایی که روی همین دستگاه باز است؛ در حالتِ مهمان همهٔ برنامه‌ها
    function appsList() {
        var guest = !B.session() && isGuestHere(), out = [], seen = {};
        var add = function (type, x) { if (seen[type] || !modById(type)) return; seen[type] = 1; x = x || {}; x.type = type; out.push(x); };
        add(MOD, { cur: true, guest: guest, role: guest ? '' : B.cloudRole() });
        if (guest) B.modules.forEach(function (m) { add(m.id, { guest: !hasRealSession(m.id) }); });
        else {
            cachedBiz().forEach(function (x) { add(x.type, { name: x.name, role: x.role }); });
            B.modules.forEach(function (m) { if (hasLocalSession(m.id) || B.rget(P + 'guest:' + m.id) === '1') add(m.id, { guest: !hasRealSession(m.id) }); });
            // (2.1.25) برنامه‌های دیگرِ APEX همیشه دیده شوند؛ برای مالک: «افزودن» با کدِ فعال‌سازی
            var role = B.cloudRole ? B.cloudRole() : 'owner';
            if (B.session() && (!role || role === 'owner')) B.modules.forEach(function (m) { add(m.id, { add: true }); });
        }
        return out;
    }
    function addBusiness() {
        var have = cachedBiz().map(function (x) { return x.type; });
        var free = B.modules.filter(function (m) { return have.indexOf(m.id) === -1; });
        if (!free.length) { B.toast('همهٔ نوع‌های کسب‌وکار برای این حساب ساخته شده است.'); return; }
        var d = B.dialog('<h3>افزودنِ کسب‌وکارِ دیگر</h3><p>با همین ایمیل و رمز، یک کسب‌وکارِ جدا (با اطلاعاتِ کاملاً جدا) بسازید. ' +
            'برای آن یک کدِ فعال‌سازی لازم است.</p><div class="apx-row">' +
            free.map(function (m) { return '<button class="apx-btn pri" data-t="' + esc(m.id) + '">' + esc(m.title) + '</button>'; }).join('') +
            '<button class="apx-btn" data-t="">انصراف</button></div>');
        d.el.addEventListener('click', function (ev) {
            var b = ev.target.closest && ev.target.closest('[data-t]'); if (!b) return;
            d.close();
            var t = b.getAttribute('data-t');
            if (t) A.openAuth({ tab: 'register', module: t, email: email(), add: true });
        });
    }

    // ─────────── ورودِ کاربر (مالک یا کارمند) ───────────
    function openUserLogin() {
        var cur = B.user ? B.user() : { role: B.role() };
        var d = B.dialog('<h3>ورودِ کاربر</h3>' +
            '<p class="apx-muted">هر کاربر با نام کاربری و رمزِ خودش و با صلاحیت‌هایی که مالک تعیین کرده وارد می‌شود. ' +
            'داده‌های این دستگاه پاک نمی‌شود؛ برای ورود اینترنت لازم است.</p>' +
            '<div id="apx-ul-list" class="apx-pp-biz" style="margin:6px 0 10px"><span class="apx-muted">در حال بارگذاری…</span></div>' +
            '<input class="apx-in" id="apx-ul-login" type="text" dir="ltr" autocomplete="username" placeholder="نام کاربری (یا ایمیلِ مالک)">' +
            '<input class="apx-in" id="apx-ul-pw" type="password" autocomplete="current-password" placeholder="رمز عبور">' +
            '<div class="apx-err" id="apx-ul-err"></div>' +
            '<div class="apx-row"><button class="apx-btn pri" id="apx-ul-ok">ورود</button><button class="apx-btn" id="apx-ul-x">انصراف</button></div>');
        var inp = d.$('#apx-ul-login'), pw = d.$('#apx-ul-pw'), err = d.$('#apx-ul-err');
        d.$('#apx-ul-x').onclick = d.close;
        B.staffList().then(function (users) {
            var el = d.$('#apx-ul-list'); if (!el) return;
            users = (users || []).filter(function (u) { return u && u.active !== false; });
            if (!users.length) { el.innerHTML = '<span class="apx-muted">هنوز کاربری ساخته نشده است. مالک در فورمِ کارمند (کتگوریِ کارمند) نام کاربری و رمز تعیین می‌کند.</span>'; return; }
            el.innerHTML = users.map(function (u) {
                var lg = u.is_owner ? (u.login || '') : (u.login || '');
                var on = cur && cur.userId && u.user_id === cur.userId;
                return '<button type="button" class="apx-pp-b' + (on ? ' cur' : '') + '" data-login="' + esc(lg) + '">' +
                    '<i class="fas ' + (u.is_owner ? 'fa-crown' : 'fa-user') + '"></i><span>' + esc(u.name || lg) +
                    ' <span style="opacity:.65" dir="ltr">' + esc(lg) + '</span></span><small>' + esc(B.roleFa(u.role)) + (on ? ' · فعلی' : '') + '</small></button>';
            }).join('');
        });
        d.el.addEventListener('click', function (ev) {
            var b = ev.target.closest && ev.target.closest('[data-login]'); if (!b) return;
            inp.value = b.getAttribute('data-login') || ''; pw.value = ''; try { pw.focus(); } catch (e) {}
        });
        var ok = function () {
            err.textContent = 'در حال بررسی…'; d.$('#apx-ul-ok').disabled = true;
            B.userLogin(inp.value, pw.value).then(function (w) {
                err.textContent = '';
                B.toast('واردشده: ' + esc(w.display_name || inp.value) + ' — ' + esc(B.roleFa(w.role)));
                setTimeout(function () { location.reload(); }, 400);
            }).catch(function (e) { d.$('#apx-ul-ok').disabled = false; err.textContent = (e && e.message) || 'ناموفق'; });
        };
        d.$('#apx-ul-ok').onclick = ok;
        pw.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); });
        setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
    }

    // ─────────── بخشِ اپیکس در پنجرهٔ پروفایل ───────────
    // (2.1.32) حسابِ واردشده: پروفایل فقط برنامهٔ فعلی را نشان می‌دهد؛ رفتن به برنامه‌های دیگرِ همین حساب
    //  از «کسب‌وکارهای بیشتر من» زیرِ نامِ کسب‌وکار در صفحهٔ اصلی است. مهمان مثلِ قبل.
    function signedIn() { try { return !!B.session(); } catch (e) { return false; } }
    function iconOf(t) { return AA_ICON[t] || 'fa-store'; }
    function suiteList() {
        if (!signedIn() || !canAddApp()) return [];
        var have = {}; cachedBiz().forEach(function (x) { have[x.type] = 1; }); have[MOD] = 1;
        return B.modules.filter(function (m) { return !have[m.id]; });
    }
    function suiteHtml() {
        return suiteList().map(function (m) {
            return '<button type="button" class="apx-pp-b" data-aa="' + esc(m.id) + '"><i class="fas ' + iconOf(m.id) + '"></i><span>' + esc(m.title) + '</span>' +
                '<small><i class="fas fa-key"></i> فعال‌سازی</small></button>';
        }).join('');
    }
    function paintSuite() {
        var w = document.getElementById('apx-pp-suitewrap'), el = document.getElementById('apx-pp-suite'); if (!w || !el) return;
        var h = suiteHtml(); el.innerHTML = h; w.hidden = !h;
        var aa = document.getElementById('apx-pp-addapp'); if (aa && aa.parentNode && signedIn()) aa.parentNode.style.display = h ? 'none' : '';
    }
    function bizHtml() {
        return appsList().filter(function (x) { return !signedIn() || x.type === MOD; }).map(function (x) {
            var m = modById(x.type), cur = x.type === MOD;
            return '<button type="button" class="apx-pp-b' + (cur ? ' cur' : '') + '" data-biz="' + esc(x.type) + '">' +
                '<i class="fas ' + (m.icon === 'pump' ? 'fa-gas-pump' : m.icon === 'education' ? 'fa-graduation-cap' : m.icon === 'hospital' ? 'fa-hospital' : 'fa-store') + '"></i><span>' + esc(m.title) +
                (x.name ? ' <span style="opacity:.7">· ' + esc(x.name) + '</span>' : '') + '</span>' +
                '<small>' + (cur ? 'فعال' : x.add ? '<i class="fas fa-plus"></i> افزودن' : x.guest ? 'مهمان' : (x.role ? esc(B.roleFa(x.role)) : '')) + '</small></button>';
        }).join('');
    }
    function section() {
        var u = B.user ? B.user() : { role: B.role(), name: '', login: '' };
        var who = u.name || (u.role === 'owner' ? '' : u.login) || '';
        var staffUI = MOD !== 'education' && MOD !== 'hospital';   // ورودِ کاربرِ کارمند فعلاً در استور و پمپ
        return '<div class="apx-pp" id="apx-pp">' +
            (staffUI ? '<div class="apx-pp-row"><span>' + (who ? esc(who) + ' — ' : '') + 'نقش: <b>' + esc(B.roleFa(u.role)) + '</b></span>' +
            '<button type="button" class="apx-pp-l pri" data-a="login"><i class="fas fa-right-to-bracket"></i> ورودِ کاربر</button></div>' : '') +
            (staffUI && (u.login || email()) ? '<div class="apx-pp-row" style="opacity:.8"><span dir="ltr" style="font-size:12px">' + esc(B.loginLabel ? B.loginLabel(email()) : email()) + '</span></div>' : '') +
            // (2.1.24) «برنامه‌های من» — برای حسابِ واردشده و مهمان؛ رفتن بینِ برنامه‌ها بی‌صفحهٔ ورود
            '<div id="apx-pp-bizwrap"' + (signedIn() || appsList().length > 1 ? '' : ' hidden') + '><div class="apx-pp-cap">' + (signedIn() ? 'اپلیکیشنِ فعلی' : 'برنامه‌های من') + '</div><div class="apx-pp-biz" id="apx-pp-biz">' + bizHtml() + '</div></div>' +
            // (2.1.32) «مجموعهٔ اپیکس»: اپلیکیشن‌هایی که هنوز برای این حساب فعال نشده‌اند → فعال‌سازی با کد
            '<div id="apx-pp-suitewrap"' + (suiteHtml() ? '' : ' hidden') + '><div class="apx-pp-cap">مجموعهٔ اپیکس</div><div class="apx-pp-biz" id="apx-pp-suite">' + suiteHtml() + '</div></div>' +
            // (2.1.33) دکمهٔ «ارسالِ گزارشِ تشخیصی» به خواستِ کاربر برداشته شد (ارسالِ خودکارِ رویدادهای مهم مثلِ قبل)
            (canAddApp() || guestAdd() ? '<div class="apx-pp-act"' + (signedIn() && suiteHtml() ? ' style="display:none"' : '') + '><button type="button" class="apx-pp-l pri" data-a="addapp" id="apx-pp-addapp"><i class="fas fa-plus"></i> افزودنِ اپلیکیشن</button></div>' : '') +
            '</div>';
    }
    function decorate() {
        var pop = document.getElementById('nd-profile-pop');
        if (!pop || document.getElementById('apx-pp')) return;
        css();
        pop.insertAdjacentHTML('beforeend', section());
        var box = document.getElementById('apx-pp');
        box.addEventListener('click', function (ev) {
            var b = ev.target.closest && ev.target.closest('[data-a],[data-biz],[data-aa]'); if (!b) return;
            var a = b.getAttribute('data-a'), biz = b.getAttribute('data-biz'), aa = b.getAttribute('data-aa');
            if (biz && signedIn() && biz === MOD) return;   // برنامهٔ فعلی
            try { window.ndCloseProfile && window.ndCloseProfile(); } catch (e) {}
            if (aa) return addApp(aa);
            if (biz) return switchTo(biz);
            if (a === 'login') openUserLogin();
            else if (a === 'role') openRoles();
            else if (a === 'members') openMembers();
            else if (a === 'add') addBusiness();
            else if (a === 'addapp') addApp();
            else if (a === 'diag') sendDiag();
            else if (a === 'account') { try { window.AuthUI && window.AuthUI.handleLogout ? window.AuthUI.handleLogout() : B.backToApex('login'); } catch (e) {} }
        });
        refreshBiz(function () {
            var el = document.getElementById('apx-pp-biz'); if (el) el.innerHTML = bizHtml();
            var w = document.getElementById('apx-pp-bizwrap'); if (w) w.hidden = !(signedIn() || appsList().length > 1);
            paintSuite(); mbPaint();
        });
    }

    // ─────────── (2.1.32) «کسب‌وکارهای بیشتر من» زیرِ نامِ کسب‌وکار در صفحهٔ اصلی ───────────
    //  فقط برنامه‌های فعال‌شدهٔ همین حساب (فهرستِ ذخیره‌شده؛ بی‌اینترنت هم کار می‌کند). با انتخاب، همان
    //  مسیرِ موجودِ switchTo (مثلِ تعویضِ حساب، هر برنامه با اطلاعات و همگام‌سازیِ خودش) اجرا می‌شود.
    function moreList() { if (!signedIn()) return []; return cachedBiz().filter(function (x) { return x.type !== MOD; }); }
    function mbHost() {
        var t = document.querySelector('#dashboard-store-info-panel .nd-brand-text');
        if (t) return { el: t, after: false };
        var r = document.querySelector('.e-body .biz-row');
        if (r) return { el: r, after: true };
        return null;
    }
    function mbClose() {
        var p = document.getElementById('apx-mb-pop'); if (p) p.remove();
        var b = document.querySelector('#apx-mb .apx-mb-btn'); if (b) b.setAttribute('aria-expanded', 'false');
        document.removeEventListener('click', mbOut, true);
        if (_mbScroll) { window.removeEventListener('scroll', _mbScroll, true); window.removeEventListener('resize', _mbScroll); _mbScroll = null; }
    }
    // (2.1.35) فهرستِ «کسب‌وکارهای بیشتر من» همراهِ صفحه حرکت کند (نه اینکه ثابت بماند و داشبورد زیرش برود)
    var _mbScroll = null;
    function mbPlace(btn, p) {
        var r = btn.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, pw = p.offsetWidth, ph = p.offsetHeight;
        var right = Math.max(8, Math.min(W - r.right, W - pw - 8));
        var top = r.bottom + 6; if (top + ph > H - 8 && r.top - ph - 6 > 8) top = r.top - ph - 6;
        p.style.right = right + 'px'; p.style.top = top + 'px';
        return r;
    }
    function mbOut(e) { if (e.target && e.target.closest && (e.target.closest('#apx-mb-pop') || e.target.closest('#apx-mb'))) return; mbClose(); }
    function mbOpen(btn) {
        if (document.getElementById('apx-mb-pop')) { mbClose(); return; }
        var list = moreList(), suite = list.length ? [] : suiteList(); if (!list.length && !suite.length) return;
        css();
        var p = document.createElement('div'); p.id = 'apx-mb-pop'; p.className = 'apx-mb-pop'; p.setAttribute('role', 'menu');
        p.innerHTML = (suite.length ? '<div class="apx-pp-cap">مجموعهٔ اپیکس</div>' + suiteHtml() : '') + list.map(function (x) {
            var m = modById(x.type);
            return '<button type="button" class="apx-pp-b" role="menuitem" data-mb="' + esc(x.type) + '"><i class="fas ' + iconOf(x.type) + '"></i><span>' + esc(m.title) +
                (x.name ? ' <span style="opacity:.7">· ' + esc(x.name) + '</span>' : '') + '</span><small>' + (x.role ? esc(B.roleFa(x.role)) : '') + '</small></button>';
        }).join('');
        document.body.appendChild(p);
        try {
            var r0 = mbPlace(btn, p); if (parseFloat(p.style.top) < 8 && r0.top >= 0) p.style.top = '8px';
            _mbScroll = function () {
                try {
                    if (!document.getElementById('apx-mb-pop')) return;
                    var r = mbPlace(btn, p);
                    if (r.bottom < 0 || r.top > window.innerHeight || !btn.isConnected) mbClose();
                } catch (e) {}
            };
            window.addEventListener('scroll', _mbScroll, true); window.addEventListener('resize', _mbScroll);
        } catch (e) {}
        p.addEventListener('click', function (e) {
            var a = e.target.closest && e.target.closest('[data-aa]'); if (a) { mbClose(); addApp(a.getAttribute('data-aa')); return; }
            var b = e.target.closest && e.target.closest('[data-mb]'); if (!b) return;
            mbClose(); switchTo(b.getAttribute('data-mb'));
        });
        btn.setAttribute('aria-expanded', 'true');
        setTimeout(function () { document.addEventListener('click', mbOut, true); }, 0);
    }
    function mbPaint() {
        try { var mp0 = document.getElementById('apx-modpick'); if (mp0) mp0.remove(); } catch (e) {}   // انتخاب‌گرِ قدیمی (نسخه‌های پیشینِ ماژول)
        // (2.1.33) برای حسابِ واردشده همیشه دیده می‌شود؛ اگر هنوز اپِ دیگری فعال نشده، «مجموعهٔ اپیکس» را نشان می‌دهد
        var cur = document.getElementById('apx-mb'), list = moreList(), h = (list.length || suiteList().length) ? mbHost() : null;
        if (!h) { if (cur) cur.remove(); mbClose(); return; }
        if (cur && (h.after ? cur.previousElementSibling === h.el : cur.parentNode === h.el)) return;
        if (cur) cur.remove();
        css();
        var w = document.createElement('div'); w.id = 'apx-mb'; w.className = 'apx-mb' + (h.after ? ' apx-mb-after' : '');
        w.innerHTML = '<button type="button" class="apx-mb-btn" aria-haspopup="menu" aria-expanded="false">کسب‌وکارهای بیشتر من <i class="fas fa-chevron-down"></i></button>';
        w.firstChild.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); mbOpen(this); });
        if (h.after) h.el.parentNode.insertBefore(w, h.el.nextSibling); else h.el.appendChild(w);
        try { var mp = document.getElementById('apx-modpick'); if (mp) mp.remove(); } catch (e) {}
    }
    setInterval(function () { try { mbPaint(); } catch (e) {} }, 1000);

    // ─────────── (2.1.33) انتخابِ ماه/سالِ تقویم روی گوشی: فهرستِ فشرده در وسطِ صفحه ───────────
    //  فهرستِ پیش‌فرضِ اندروید برای <select> تمامِ صفحه را می‌گیرد؛ برای ماه و سالِ تقویم‌ها یک جدولِ
    //  کوچک در مرکزِ صفحه باز می‌شود. مقدار با همان select و رویدادِ change تنظیم می‌شود (منطقِ تقویم دست نمی‌خورد).
    var SP_RE = /^_d(?:o)?cal_(?:sh|mi)_(?:year|month)$/;
    function spCoarse() { try { return window.matchMedia('(pointer:coarse)').matches || window.innerWidth < 760; } catch (e) { return window.innerWidth < 760; } }
    function spClose() { var o = document.getElementById('apx-selpop'); if (o) o.remove(); }
    function spOpen(sel) {
        spClose();
        var opts = Array.prototype.slice.call(sel.options || []); if (!opts.length) return;
        var isYear = /year/.test(sel.id), cols = isYear ? 4 : 3;
        var ov = document.createElement('div'); ov.id = 'apx-selpop';
        ov.style.cssText = 'position:fixed;inset:0;z-index:100070;background:rgba(15,23,42,.28);display:flex;align-items:center;justify-content:center;padding:16px;';
        var dark = document.body.classList.contains('dark-mode');
        var bx = document.createElement('div');
        bx.style.cssText = 'width:min(320px,92vw);max-height:60vh;overflow:auto;border-radius:14px;padding:10px;direction:rtl;box-shadow:0 12px 32px rgba(0,0,0,.28);' +
            'display:grid;grid-template-columns:repeat(' + cols + ',1fr);gap:6px;background:' + (dark ? '#1F201D' : '#fff') + ';color:' + (dark ? '#F2F1EC' : '#0f172a') + ';';
        opts.forEach(function (o) {
            var b = document.createElement('button'); b.type = 'button'; b.textContent = o.textContent; b.setAttribute('data-v', o.value);
            var on = o.value === sel.value;
            b.style.cssText = 'border:1px solid ' + (on ? '#f97316' : (dark ? '#34352F' : '#e2e8f0')) + ';border-radius:10px;padding:9px 4px;font:inherit;font-size:14px;font-weight:' + (on ? '800' : '600') + ';' +
                'background:' + (on ? '#f97316' : 'transparent') + ';color:' + (on ? '#fff' : 'inherit') + ';cursor:pointer;min-height:40px;';
            bx.appendChild(b);
        });
        ov.appendChild(bx);
        ov.addEventListener('click', function (e) {
            var b = e.target.closest && e.target.closest('[data-v]');
            if (b) { sel.value = b.getAttribute('data-v'); try { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (x) {} }
            if (b || e.target === ov) { e.stopPropagation(); spClose(); }
        });
        document.body.appendChild(ov);
        try { var cur = bx.querySelector('[data-v="' + String(sel.value).replace(/"/g, '') + '"]'); if (cur) cur.scrollIntoView({ block: 'center' }); } catch (e) {}
    }
    function spHit(e) {
        var t = e.target; if (!t || t.tagName !== 'SELECT' || !SP_RE.test(t.id || '') || !spCoarse()) return;
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'mousedown' && t.__apxSpT && Date.now() - t.__apxSpT < 700) return;
        if (e.type === 'touchstart') t.__apxSpT = Date.now();
        spOpen(t);
    }
    document.addEventListener('touchstart', spHit, { capture: true, passive: false });
    document.addEventListener('mousedown', spHit, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') spClose(); }, true);
    window.addEventListener('resize', mbClose);
    // (APEX 2.1.16) کدِ چندماژوله: ماژول‌های دیگری که کاربر هنگامِ ساختِ حساب تیک زده بود، پس از ورود
    //  (با اینترنت) برای همین حساب ساخته و با همان کد فعال می‌شوند. هر ماژول فضای کاریِ جدای خودش را دارد.
    var _pendBusy = false;
    function processPending() {
        if (_pendBusy || !B.onUnified || !B.session()) return;
        var pend = null; try { pend = JSON.parse(B.rget(P + 'pending_mods') || 'null'); } catch (e) { pend = null; }
        if (!pend || !Array.isArray(pend.list) || !pend.list.length || !pend.code) return;
        if (pend.at && Date.now() - pend.at > 30 * 86400000) { B.rdel(P + 'pending_mods'); return; }
        var em = email();
        if (pend.email && em && String(pend.email).toLowerCase() !== String(em).toLowerCase()) return;   // حسابِ دیگری وارد شده
        _pendBusy = true;
        var left = [], done = [], failed = [];
        var step = function (i) {
            if (i >= pend.list.length) {
                _pendBusy = false;
                if (left.length) { pend.list = left; B.rset(P + 'pending_mods', JSON.stringify(pend)); } else B.rdel(P + 'pending_mods');
                if (done.length) {
                    refreshBiz(function () { var w = document.getElementById('apx-pp-bizwrap'); if (w) w.hidden = !(signedIn() || appsList().length > 1); paintSuite(); mbPaint(); try { if (window.__apxDash) window.__apxDash.modPick(); } catch (e) {} });
                    B.toast('فعال شد: ' + done.map(function (t) { return esc(B.modTitle(t)); }).join('، ') + ' — از «کسب‌وکارهای بیشتر من» زیرِ نامِ کسب‌وکار در صفحهٔ اصلی بروید.');
                }
                if (failed.length) B.toast('فعال‌سازیِ ' + failed.map(function (f) { return esc(B.modTitle(f.type)) + ' (' + esc(f.why) + ')'; }).join('، ') + ' انجام نشد. با تیم APEX تماس بگیرید.', null, 15000);
                return;
            }
            var it = pend.list[i];
            if (!it || !modById(it.type)) { step(i + 1); return; }
            B.rpc('apex_bootstrap_workspace', { p_type: it.type, p_name: it.name || null }).then(function (j) {
                if (!j || !j.ok || !j.workspace_id) throw Object.assign(new Error((j && j.error) || 'bootstrap'), { hard: !!(j && j.error) });
                return B.rpc('claim_license', { p_code: it.code || pend.code, p_workspace: j.workspace_id })   /* (2.1.18) هر ماژول می‌تواند کدِ جدای خودش را داشته باشد */.then(function (c) {
                    if (c && c.ok) done.push(it.type);
                    else failed.push({ type: it.type, why: (c && c.error) || 'error' });
                });
            }).catch(function (e) {
                if (e && (e.hard || (e.status >= 400 && e.status < 500))) failed.push({ type: it.type, why: e.message }); else left.push(it);   // بی‌اینترنت → بعداً
            }).then(function () { step(i + 1); });
        };
        step(0);
    }
    setTimeout(processPending, 4000);
    setInterval(processPending, 60000);

    // (APEX 2.1.23) برنامه‌ای که تیمِ APEX بعداً برای همین حساب فعال کرده (با تأییدِ سرور) → پیشنهادِ افزودن
    var _avBusy = false;
    function addAvailable(it, done) {
        B.rpc('apex_bootstrap_workspace', { p_type: it.business_type, p_name: null }).then(function (j) {
            if (!j || !j.ok || !j.workspace_id) throw new Error((j && j.error) || 'bootstrap');
            return B.rpc('claim_license', { p_code: it.code, p_workspace: j.workspace_id });
        }).then(function (c) {
            if (!c || !c.ok) throw new Error((c && c.error) || 'claim');
            refreshBiz(function () { var w = document.getElementById('apx-pp-bizwrap'); if (w) w.hidden = !(signedIn() || appsList().length > 1); paintSuite(); mbPaint(); try { if (window.__apxDash) window.__apxDash.modPick(); } catch (e) {} });
            done && done(true);
        }).catch(function (e) { done && done(false, (e && e.message) || ''); });
    }
    function checkAvailable(force) {
        if (_avBusy || !B.onUnified || !B.session()) return;
        try { var u = B.user ? B.user() : null; if (u && u.role && u.role !== 'owner') return; } catch (e) {}
        var key = P + 'avail_later', snooze = +(B.rget(key) || 0);
        if (!force && snooze && Date.now() < snooze) return;
        _avBusy = true;
        B.rpc('apex_available_modules', {}).then(function (list) {
            _avBusy = false;
            if (!Array.isArray(list) || !list.length) return;
            var it = list[0], name = esc(it.name || B.modTitle(it.business_type));
            var d = B.dialog('<h3>برنامهٔ تازه برای حسابِ شما</h3><p>«<b>' + name + '</b>» برای همین حساب فعال شده است. با افزودن، این برنامه کنارِ برنامه‌های فعلیِ شما قرار می‌گیرد؛ ' +
                'اطلاعاتِ هر برنامه جدا می‌ماند و در کارِ فعلی‌تان هیچ تغییری نمی‌آید.</p><div class="apx-err" id="apx-av-err"></div>' +
                '<div class="apx-row"><button class="apx-btn pri" id="apx-av-ok">افزودن</button><button class="apx-btn" id="apx-av-x">بعداً</button></div>');
            d.$('#apx-av-x').onclick = function () { B.rset(key, String(Date.now() + 12 * 3600000)); d.close(); };
            d.$('#apx-av-ok').onclick = function () {
                d.$('#apx-av-ok').disabled = true; d.$('#apx-av-err').textContent = 'در حالِ افزودن…';
                addAvailable(it, function (ok, why) {
                    if (!ok) { d.$('#apx-av-ok').disabled = false; d.$('#apx-av-err').textContent = 'افزودن انجام نشد (' + esc(why) + '). دوباره امتحان کنید.'; return; }
                    d.close();
                    var d2 = B.dialog('<h3>«' + name + '» افزوده شد</h3><p>از «کسب‌وکارهای بیشتر من» زیرِ نامِ کسب‌وکار در صفحهٔ اصلی هر وقت خواستید به آن بروید.</p>' +
                        '<div class="apx-row"><button class="apx-btn pri" id="apx-av-go">رفتن به ' + name + '</button><button class="apx-btn" id="apx-av-stay">ماندن</button></div>');
                    d2.$('#apx-av-stay').onclick = d2.close;
                    d2.$('#apx-av-go').onclick = function () { d2.close(); switchTo(it.business_type); };
                });
            };
        }, function () { _avBusy = false; });
    }
    setTimeout(checkAvailable, 6500);
    // (2.1.24) نشانِ «این برنامه روی این دستگاه در حالتِ مهمان است» برای «برنامه‌های من»ِ برنامه‌های دیگر
    function markGuest() { try { if (B.session()) B.rdel(P + 'guest:' + MOD); else if (isGuestHere()) B.rset(P + 'guest:' + MOD, '1'); } catch (e) {} }
    setTimeout(markGuest, 1500); setTimeout(markGuest, 6000); setInterval(markGuest, 30000);
    setInterval(checkAvailable, 30 * 60000);

    // (APEX 2.1.15) برای انتخابِ ماژول در سرِ داشبورد (فقط حساب‌های چندماژوله)
    window.APEX_PROFILE = {
        businesses: function () {
            return cachedBiz().map(function (x) { var m = modById(x.type); return { type: x.type, title: m ? m.title : x.type, name: x.name, role: x.role }; });
        },
        switchTo: function (type) { return switchTo(type); },
        addApp: function (type) { return addApp(type); },
        refresh: function (cb) { refreshBiz(cb); },
        moreBiz: true, more: function () { return moreList(); }, paintMore: function () { mbPaint(); },
        processPending: processPending
    };
    function hook() {
        var f = window.ndToggleProfile;
        if (typeof f !== 'function') return false;
        if (f.__apexProfile) return true;
        var g = function () { var r = f.apply(this, arguments); try { decorate(); } catch (e) {} return r; };
        g.__apexProfile = true;
        try { window.ndToggleProfile = g; } catch (e) { return false; }
        return window.ndToggleProfile === g;
    }
    var n = 0, t = setInterval(function () { if (hook() || ++n > 80) clearInterval(t); }, 400);

    // (APEX 2.1.16) یک شیء: توابعِ داشبورد (businesses/refresh/processPending) هم بمانند
    window.APEX_PROFILE = Object.assign(window.APEX_PROFILE || {}, { checkAvailable: checkAvailable, addAvailable: addAvailable, openRoles: openRoles, openMembers: openMembers, switchTo: switchTo, addBusiness: addBusiness, openUserLogin: openUserLogin });
})();
