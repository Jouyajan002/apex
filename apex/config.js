/* ═══════════════════════════════════════════════════════════════════════════
 *  APEX — تنظیماتِ پلتفرم
 * ---------------------------------------------------------------------------
 *  ساختارِ اپیکس دو لایه دارد:
 *
 *  ۱) هستهٔ مشترک (core) — یک بار، برای همهٔ کسب‌وکارها:
 *       حساب و ورود/ثبت‌نام · نوعیتِ کسب‌وکار · کدِ فعال‌سازیِ مشترک · نقش‌ها و اعضا ·
 *       سرور و همگام‌سازی (یک پروژهٔ Supabase) · مهمان (آزمایشی) · بروزرسانی · برند (APEX)
 *     پرونده‌ها: apex/launcher.js، bridge.js، profile.js، guest.js، shell.js
 *
 *  ۲) ماژول‌ها (modules) — هر نوعِ کسب‌وکار یک ماژول با دادهٔ کاملاً جدا:
 *       فضای کاریِ جدا در سرور (workspaces.business_type) و پیشوندِ جدا روی دستگاه.
 *
 *  فقط کلیدهای «عمومی» اینجاست (anon). کلیدِ service_role هرگز در برنامه نیست.
 *  FLAVOR، BUILD_CODE، SHELL_VERSION و OTA_PUBLIC_KEY_JWK را tools/build-web.js پر می‌کند.
 * ═══════════════════════════════════════════════════════════════════════════ */
window.APEX_CONFIG = {
    APP_NAME: 'APEX',

    // ══════════ هستهٔ مشترک ══════════
    // یک منبعِ واحد برای حساب‌ها، کدهای فعال‌سازی، نقش‌ها و همگام‌سازیِ همهٔ ماژول‌ها
    supabaseUrl: 'https://osddigmzfrxiryzerlro.supabase.co',
    supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9zZGRpZ216ZnJ4aXJ5emVybHJvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc2NTcwNjcsImV4cCI6MjEwMzIzMzA2N30.d0UoGUufC1lWWNyIKX8NTLLJCrjiEKohq2semlfbRog',

    // پمپ استیشن هم روی همین منبعِ واحد است (پس از اجرای انتقالِ 02a/02b).
    // فقط اگر انتقال را عقب انداختید false کنید: پمپ موقتاً به پروژهٔ قدیمیِ خودش وصل می‌ماند.
    pumpOnUnified: true,
    legacyProjects: {
        pump: { url: 'https://nixdzurhksbpxyqagemg.supabase.co',
                anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5peGR6dXJoa3NicHh5cWFnZW1nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMwNTg4NTAsImV4cCI6MjEwODYzNDg1MH0.PVO77D1n3xAsxE9PW1SBnrvk2nuqP4FKyObJuEMubJ8' }
    },

    // پرونده‌های هسته که پیش از کدِ هر ماژول اجرا می‌شوند (به همین ترتیب)
    coreScripts: ['bridge.js', 'guest.js', 'profile.js'],

    // ══════════ ماژول‌ها (هر نوعِ کسب‌وکار) ══════════
    //  id            شناسه (همان apex_modules.id و workspaces.business_type در سرور)
    //  storagePrefix پیشوندِ دادهٔ این ماژول روی دستگاه ('' = بی‌پیشوند، فقط ماژولِ اول)
    //  bizLabel      برچسبِ «نامِ کسب‌وکار» در فرمِ ساختِ حساب
    modules: [
        { id: 'store', title: 'اپیکس استور منیجر', short: 'فروشگاه',
          subtitle: 'فروشگاه و تجارت: فروش، خرید، گدام، صندوق و گزارش',
          bizLabel: 'نامِ فروشگاه', icon: 'store', storagePrefix: '', idbName: 'apex_store',
          legacyRepo: 'Jouyajan002/Hesabdar_Web_Version' },
        { id: 'pump', title: 'اپیکس پمپ استیشن', short: 'پمپ استیشن',
          subtitle: 'پمپ تیل: ذخایر، میتر، قرائتِ میتر، فروش و صندوق',
          bizLabel: 'نامِ پمپ استیشن', icon: 'pump', storagePrefix: 'apexps:', idbName: 'apexps_store',
          legacyRepo: 'Jouyajan002/apex-pump-station-manager' },
        { id: 'education', title: 'اپیکس ایجوکیشن', short: 'مکتب و آموزشگاه',
          subtitle: 'مکتب و مرکزِ آموزشی: متعلمین، حاضری، فیس، امتحانات و واتساپِ والدین',
          bizLabel: 'نامِ مکتب یا مرکزِ آموزشی', icon: 'education', storagePrefix: 'apexedu:', idbName: 'apexedu_store' },
        { id: 'hospital', title: 'اپیکس هاسپیتل', short: 'شفاخانه و کلینیک',
          subtitle: 'شفاخانه و کلینیک: مریضان، نوبت و معاینه، لابراتوار، دواخانه، بستر و بل',
          bizLabel: 'نامِ شفاخانه یا کلینیک', icon: 'hospital', storagePrefix: 'apexhos:', idbName: 'apexhos_store' }
    ],

    // ══════════ ساخت و بروزرسانی (ابزارِ بیلد پر می‌کند) ══════════
    FLAVOR: 'web',            // web | store | pump   (store/pump = هویتِ نصبِ قبلیِ همان برنامه روی دستگاه)
    ENV: 'prod',              // prod | test  (محیطِ تست: نشانی و اپِ جدا؛ tools/build-web.js --env test)
    STORAGE_NS: '',           // فقط در محیطِ تست: پیشوندِ همهٔ داده‌های دستگاه تا هرگز با نسخهٔ اصلی قاطی نشود
    SHELL_VERSION: '2.1.0',
    BUILD_CODE: 0,            // شمارهٔ بیلدِ نصبی؛ بسته‌های OTA فقط اگر بزرگ‌تر باشند اجرا می‌شوند
    WEB_BASE: 'https://jouyajan002.github.io/apex/',
    OTA_PUBLIC_KEY_JWK: null, // کلیدِ عمومیِ امضای بسته‌ها (ECDSA P-256)
    RELEASES_REPO: 'Jouyajan002/apex',
    USE_RELEASES_REPO: true,  // بروزرسانیِ نصبیِ داخلِ برنامه از مخزنِ اپیکس
    // نامِ فایل‌های نصبیِ هر هویت در انتشارها (بروزرسانیِ داخلِ برنامه فقط همین‌ها را می‌بیند)
    RELEASE_ASSETS: { store: '^apex[_-][0-9]', pump: '^apex-pump[_-]' }
};
