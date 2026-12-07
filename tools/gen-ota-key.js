#!/usr/bin/env node
/**
 * tools/gen-ota-key.js — ساختِ جفت‌کلیدِ امضای «بروزرسانیِ مستقیم» (ECDSA P-256)، فقط یک بار.
 *
 *   node tools/gen-ota-key.js
 *
 *  ‑ کلیدِ عمومی در apex/ota-public.jwk.json نوشته می‌شود (در مخزن بماند؛ داخلِ برنامه می‌رود).
 *  ‑ کلیدِ خصوصی فقط روی صفحه چاپ می‌شود: آن را در GitHub › Settings › Secrets › Actions
 *    با نامِ APEX_OTA_PRIVATE_JWK ذخیره کنید و هیچ‌جای دیگر (چت، مخزن، ایمیل) نگذارید.
 *  ‑ اگر apex/ota-public.jwk.json از قبل باشد، کاری نمی‌کند (کلیدِ تازه = برنامه‌های نصب‌شده
 *    دیگر بسته‌های تازه را نمی‌پذیرند تا نسخهٔ نصبیِ تازه بگیرند).
 */
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var pub = path.join(__dirname, '..', 'apex', 'ota-public.jwk.json');
if (fs.existsSync(pub) && process.argv.indexOf('--force') === -1) {
    console.log('کلیدِ عمومی از قبل هست: ' + pub + '\n(برای ساختِ کلیدِ تازه --force بدهید؛ پیامدش را در توضیحِ بالای فایل بخوانید.)');
    process.exit(0);
}
var kp = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
var pubJwk = kp.publicKey.export({ format: 'jwk' }), privJwk = kp.privateKey.export({ format: 'jwk' });
fs.writeFileSync(pub, JSON.stringify(pubJwk, null, 2) + '\n');
console.log('✓ کلیدِ عمومی نوشته شد: apex/ota-public.jwk.json\n');
console.log('کلیدِ خصوصی (فقط در GitHub Secret با نامِ APEX_OTA_PRIVATE_JWK بگذارید):\n');
console.log(JSON.stringify(privJwk));
