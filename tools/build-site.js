#!/usr/bin/env node
// سایتِ اپیکس + اپیکس خون‌یار (نسخهٔ وب) را در یک پوشهٔ آمادهٔ میزبانی می‌سازد.
//   node tools/build-site.js [--out site-dist]
// میزبان (مثلاً Cloudflare Pages) با هر push همین فرمان را اجرا می‌کند و پوشهٔ خروجی را منتشر می‌کند.
// فهرستِ اپلیکیشن‌ها، دانلودها و قیمت‌ها زنده از سرور خوانده می‌شود؛ این ساخت فقط فایل‌ها را کنار هم می‌گذارد.
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ai = process.argv.indexOf('--out');
const OUT = path.resolve(ROOT, ai > 0 ? process.argv[ai + 1] : 'site-dist');

function rm(p) { fs.rmSync(p, { recursive: true, force: true }); }
function copyDir(src, dst, skip) {
  fs.mkdirSync(dst, { recursive: true });
  for (const n of fs.readdirSync(src)) {
    if (skip && skip(n)) continue;
    const s = path.join(src, n), d = path.join(dst, n);
    if (fs.statSync(s).isDirectory()) copyDir(s, d, skip); else fs.copyFileSync(s, d);
  }
}
let ver = String(Date.now());
try { ver = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || ver; } catch (e) {}

rm(OUT);
copyDir(path.join(ROOT, 'site'), OUT, (n) => n.startsWith('.'));
copyDir(path.join(ROOT, 'bloodbank', 'fonts'), path.join(OUT, 'fonts'));
copyDir(path.join(ROOT, 'bloodbank'), path.join(OUT, 'khunyar'), (n) => n.startsWith('.'));

for (const f of ['index.html']) {
  const p = path.join(OUT, f);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/__V__/g, ver));
}

// کش: فایل‌های صفحه همیشه تازه؛ فونت و تصویر طولانی
fs.writeFileSync(path.join(OUT, '_headers'), [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  Permissions-Policy: geolocation=(self), camera=(), microphone=()',
  '/',
  '  Cache-Control: no-cache',
  '/index.html',
  '  Cache-Control: no-cache',
  '/apps-catalog.json',
  '  Cache-Control: no-cache',
  '/fonts/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '/assets/*',
  '  Cache-Control: public, max-age=604800',
  '/khunyar/*',
  '  Cache-Control: no-cache',
  '/khunyar/sw.js',
  '  Cache-Control: no-cache',
  '  Service-Worker-Allowed: /khunyar/',
  ''
].join('\n'));
fs.writeFileSync(path.join(OUT, '404.html'), '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/"><title>APEX</title><a href="/">APEX</a>');

let n = 0, bytes = 0;
(function walk(d) { for (const x of fs.readdirSync(d)) { const p = path.join(d, x); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else { n++; bytes += st.size; } } })(OUT);
console.log('سایت ساخته شد: ' + OUT + ' — ' + n + ' فایل، ' + (bytes / 1048576).toFixed(2) + ' MB (نسخه ' + ver + ')');
