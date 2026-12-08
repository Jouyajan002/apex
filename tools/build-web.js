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
fs.writeFileSync(cfgPath, cfg);
try { new Function(cfg); } catch (e) { console.error('::error::apex/config.js پس از تزریق نامعتبر شد: ' + e.message); process.exit(1); }

console.log('[apex] ساخته شد → ' + out);
console.log('       هدف: ' + target + ' | هویتِ نصب: ' + flavor + ' | نسخه: ' + shell + ' (BUILD_CODE ' + (target === 'web' ? 0 : buildCode) + ')');
console.log('       ماژول‌ها: ' + Object.keys(counts).map(function (k) { return k + '=' + counts[k] + ' فایل'; }).join('، '));
console.log('       کلیدِ عمومیِ بروزرسانیِ مستقیم: ' + (jwk ? 'دارد' : '— ندارد (بروزرسانیِ مستقیم غیرفعال)'));
