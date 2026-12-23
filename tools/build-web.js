#!/usr/bin/env node
/**
 * tools/build-web.js — ساختِ پوشهٔ خروجیِ اپیکس (وب یا نصبی)
 *
 *   node tools/build-web.js --target web    --out dist/web
 *   node tools/build-web.js --target native --flavor store --out src-tauri/dist-web
 *   node tools/build-web.js --target native --flavor pump  --out www
 *
 *  ‑ ریشه: index.html (لانچر)، manifest.webmanifest، apex/* ؛ برای وب service-worker.js هم.
 *  ‑ modules/<ماژول>/** کامل کپی می‌شود (نسخهٔ نصبی بدونِ service-worker.js و pwa-register.js،
 *    دقیقاً مثلِ بیلدهای قبلی).
 *  ‑ در apex/config.js فقط این مقدارها پر می‌شوند: FLAVOR، SHELL_VERSION، BUILD_CODE،
 *    OTA_PUBLIC_KEY_JWK (از متغیرِ APEX_OTA_PUBLIC_JWK یا فایلِ apex/ota-public.jwk.json).
 *  ‑ نسخهٔ نصبی: version.jsonِ هر ماژول = نسخهٔ برنامهٔ نصبی (مثلِ بیلدهای قبلی).
 *  محافظت (obfuscate + رمزنگاری) جداگانه روی هر modules/<ماژول> اجرا می‌شود (ورک‌فلوها).
 */
'use strict';
var fs = require('fs'), path = require('path');
var C = require('./apex-common.js');
var a = C.args(process.argv);
var target = a.target === 'native' ? 'native' : 'web';
var flavor = target === 'web' ? 'web' : String(a.flavor || '');
var out = path.resolve(a.out || 'dist/web');
if (target === 'native' && C.moduleIds().indexOf(flavor) === -1) { console.error('::error::--flavor باید یکی از ' + C.moduleIds().join('/') + ' باشد'); process.exit(1); }

var V = C.versions();
var shell = String(a['shell-version'] || V.shell).replace(/^v/i, '');
var buildCode = C.code(shell);
var BUILD_STAMP = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

// ── ریشه ──
var rootFiles = ['index.html', 'manifest.webmanifest'].concat(target === 'web' ? ['service-worker.js'] : []);
rootFiles.forEach(function (f) { C.copyFile(path.join(C.ROOT, f), path.join(out, f)); });
// هسته: همهٔ پرونده‌های apex/ (اسکریپت‌ها، شِل، آیکن‌های APEX) — به‌جز کلیدِ عمومیِ OTA که در config تزریق می‌شود
C.walk(path.join(C.ROOT, 'apex')).forEach(function (f) {
    if (f === 'ota-public.jwk.json') return;
    C.copyFile(path.join(C.ROOT, 'apex', f), path.join(out, 'apex', f));
});

// ── ماژول‌ها ──
var counts = {};
C.moduleIds().forEach(function (m) {
    var src = path.join(C.ROOT, 'modules', m), n = 0;
    C.walk(src).forEach(function (rel) {
        if (target === 'native' && rel.indexOf('/') === -1 && C.NATIVE_EXCLUDE[rel]) return;
        C.copyFile(path.join(src, rel), path.join(out, 'modules', m, rel)); n++;
    });
    if (target === 'native') {
        fs.writeFileSync(path.join(out, 'modules', m, 'version.json'), JSON.stringify({ version: shell, repo: '' }) + '\n');
    } else {
        // (2.1.27) نشانِ هر ساخت: لانچرِ وب فایل‌های ماژول را با همین نشان می‌خواهد تا پس از هر انتشار، مرورگر
        // فایلِ کهنه (رمزشده با کلیدِ ساختِ قبلی) را از حافظهٔ خودش با فایلِ تازه قاطی نکند.
        var ixm = path.join(out, 'modules', m, 'index.html');
        if (fs.existsSync(ixm)) {
            var hm = fs.readFileSync(ixm, 'utf8');
            if (!/name="apex-build"/.test(hm)) hm = hm.replace(/<head[^>]*>/i, function (h) { return h + '\n<meta name="apex-build" content="' + BUILD_STAMP + '">'; });
            fs.writeFileSync(ixm, hm);
        }
    }
    counts[m] = n;
});

// ── پیکربندی ──
var jwk = null;
if (process.env.APEX_OTA_PUBLIC_JWK) jwk = JSON.parse(process.env.APEX_OTA_PUBLIC_JWK);
else if (fs.existsSync(path.join(C.ROOT, 'apex/ota-public.jwk.json'))) jwk = C.readJson(path.join(C.ROOT, 'apex/ota-public.jwk.json'));
if (jwk) jwk = { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y };   // فقط بخشِ عمومی
var cfgPath = path.join(out, 'apex/config.js'), cfg = fs.readFileSync(cfgPath, 'utf8');
function setVal(name, val) {
    var re = new RegExp('(\\n\\s*' + name + ':\\s*)([^,\\n]+)(,?)');
    if (!re.test(cfg)) { console.error('::error::' + name + ' در apex/config.js پیدا نشد'); process.exit(1); }
    cfg = cfg.replace(re, function (_, p, __, c) { return p + val + c; });
}
setVal('FLAVOR', JSON.stringify(flavor).replace(/"/g, "'"));
setVal('SHELL_VERSION', JSON.stringify(shell).replace(/"/g, "'"));
setVal('BUILD_CODE', String(target === 'web' ? 0 : buildCode));
setVal('OTA_PUBLIC_KEY_JWK', jwk ? JSON.stringify(jwk) : 'null');
// ── محیطِ تست (--env test): نشانی، نام و دادهٔ جدا؛ نسخهٔ اصلی هیچ‌وقت از این مسیر ساخته نمی‌شود ──
var envName = String(a.env || 'prod');
if (envName === 'test') {
    var testBase = String(a['test-base'] || 'https://jouyajan002.github.io/apex/test/');
    setVal('ENV', "'test'");
    setVal('STORAGE_NS', "'apxtest~'");
    setVal('WEB_BASE', JSON.stringify(testBase).replace(/"/g, "'"));
    setVal('APP_NAME', "'APEX Test'");
    cfg = cfg.replace(/\n(\s*)RELEASE_ASSETS:[^\n]*/, "\n$1RELEASE_ASSETS: { store: '^apex-test[_-][0-9]', pump: '^apex-test[_-][0-9]' }");
    // نشانهٔ دیداری روی همهٔ صفحه‌ها تا هیچ‌وقت با نسخهٔ اصلی اشتباه گرفته نشود
    var ix = path.join(out, 'index.html'), ih = fs.readFileSync(ix, 'utf8');
    ih = ih.replace('<title>APEX</title>', '<title>APEX Test</title>')
           .replace('<body>', '<body>\n    <div id="apex-test-badge" style="position:fixed;z-index:2147483647;top:0;left:50%;transform:translateX(-50%);background:#dc2626;color:#fff;font:bold 11px/1.6 Tahoma,sans-serif;padding:1px 12px;border-radius:0 0 8px 8px;pointer-events:none;">نسخهٔ تست</div>');
    fs.writeFileSync(ix, ih);
}
fs.writeFileSync(cfgPath, cfg);
try { new Function(cfg); } catch (e) { console.error('::error::apex/config.js پس از تزریق نامعتبر شد: ' + e.message); process.exit(1); }

console.log('[apex] ساخته شد → ' + out);
console.log('       محیط: ' + envName);
console.log('       هدف: ' + target + ' | هویتِ نصب: ' + flavor + ' | نسخه: ' + shell + ' (BUILD_CODE ' + (target === 'web' ? 0 : buildCode) + ')');
console.log('       ماژول‌ها: ' + Object.keys(counts).map(function (k) { return k + '=' + counts[k] + ' فایل'; }).join('، '));
console.log('       کلیدِ عمومیِ بروزرسانیِ مستقیم: ' + (jwk ? 'دارد' : '— ندارد (بروزرسانیِ مستقیم غیرفعال)'));
