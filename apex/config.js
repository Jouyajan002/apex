/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX — تنظیماتِ مشترکِ پلتفرم (هسته)
 * ---------------------------------------------------------------------------
 *  فقط کلیدهای «عمومی» اینجاست (anon). کلیدِ service_role هرگز در برنامه نیست.
 *  FLAVOR، BUILD_CODE، SHELL_VERSION و OTA_PUBLIC_KEY_JWK را ابزارِ بیلد
 *  (tools/build-web.js) هنگامِ ساخت پر می‌کند؛ این‌جا مقدارِ پیش‌فرضِ «وب» است.
 * ═══════════════════════════════════════════════════════════════════════════ */
window.APEX_CONFIG = {
    // ── نقطهٔ مشترکِ همهٔ کاربرانِ تازه: یک پروژهٔ Supabase ──
    supabaseUrl: 'https://osddigmzfrxiryzerlro.supabase.co',
    supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9zZGRpZ216ZnJ4aXJ5emVybHJvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc2NTcwNjcsImV4cCI6MjEwMzIzMzA2N30.d0UoGUufC1lWWNyIKX8NTLLJCrjiEKohq2semlfbRog',

    // ── گذارِ پمپ استیشن به پروژهٔ مشترک ──
    //  false: ماژولِ پمپ مثلِ قبل به پروژهٔ قدیمیِ خودش وصل می‌ماند (هیچ تغییری برای کاربر).
    //  true : پس از اجرای 02a/02b (انتقالِ حساب‌ها و داده‌ها) روشن کنید؛ از آن لحظه پمپ هم
    //         به پروژهٔ مشترک وصل می‌شود. با بروزرسانیِ مستقیمِ «هسته» به همه می‌رسد.
    pumpOnUnified: false,
    legacyProjects: { pump: 'https://nixdzurhksbpxyqagemg.supabase.co' },

    // ── ماژول‌ها (هر نوعِ کسب‌وکار یک ماژول) ──
    modules: [
        { id: 'store', title: 'اپیکس استور منیجر', subtitle: 'فروشگاه و تجارت: فروش، خرید، گدام، صندوق و گزارش',
          icon: 'store', storagePrefix: '', idbName: 'apex_store', legacyRepo: 'Jouyajan002/Hesabdar_Web_Version' },
        { id: 'pump', title: 'اپیکس پمپ استیشن', subtitle: 'پمپ تیل: ذخایر، میتر، قرائت میتر، فروش و صندوق',
          icon: 'pump', storagePrefix: 'apexps:', idbName: 'apexps_store', legacyRepo: 'Jouyajan002/apex-pump-station-manager' }
    ],

    // ── ساخت/بروزرسانی (ابزارِ بیلد پر می‌کند) ──
    FLAVOR: 'web',            // web | store | pump   (store/pump = هویتِ نصبِ قبلیِ همان برنامه)
    SHELL_VERSION: '2.0.0',
    BUILD_CODE: 0,            // شمارهٔ بیلدِ نصبی؛ بسته‌های OTA فقط اگر بزرگ‌تر باشند اجرا می‌شوند
    WEB_BASE: 'https://jouyajan002.github.io/apex/',
    OTA_PUBLIC_KEY_JWK: null, // کلیدِ عمومیِ امضای بسته‌ها (ECDSA P-256)
    RELEASES_REPO: 'Jouyajan002/apex',
    USE_RELEASES_REPO: true   // بروزرسانیِ نصبیِ داخلِ برنامه از مخزنِ اپیکس (فایل‌های همین نسخه)
};
