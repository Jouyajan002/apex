#!/usr/bin/env node
/*
 * mirror-bundles.js — آینهٔ «بروزرسانیِ مستقیم» روی Supabase Storage
 * ---------------------------------------------------------------------------
 * بسته‌های امضاشده (dist/bundles) علاوه بر GitHub Pages در سطلِ عمومیِ «apex-ota» هم گذاشته
 * می‌شوند تا دستگاهی که به github.io نمی‌رسد (قطعی/کندیِ شبکه) بروزرسانی را از آینه بگیرد.
 * • فقط با کلیدِ خصوصیِ امضا (APEX_OTA_PRIVATE_JWK) اجازهٔ آپلود داده می‌شود (تابعِ apex-ota-mirror).
 * • برنامه‌ها هر بسته را باز هم با sha256 و امضای خودش می‌سنجند؛ آینه هیچ اعتمادِ تازه‌ای نمی‌خواهد.
 * • بسته‌هایی که در آینه همان‌اند دوباره فرستاده نمی‌شوند؛ manifest همیشه در آخر.
 * • خطا هرگز انتشارِ اصلی را متوقف نمی‌کند (در گردشِ کار continue-on-error).
 *
 * استفاده: APEX_OTA_PRIVATE_JWK=… node tools/mirror-bundles.js --dir dist/bundles
 */
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');

var SUPA = 'https://osddigmzfrxiryzerlro.supabase.co';
var FN = SUPA + '/functions/v1/apex-ota-mirror';
var PUB = SUPA + '/storage/v1/object/public/apex-ota/';

function arg(n, d) { var i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; }
var DIR = arg('dir', 'dist/bundles');
var jwk = process.env.APEX_OTA_PRIVATE_JWK;
if (!jwk) { console.log('کلیدِ امضا نیست — آینه رد شد.'); process.exit(0); }
var key = crypto.createPrivateKey({ key: JSON.parse(jwk), format: 'jwk' });
function sha(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function sign(s) { return crypto.sign('sha256', Buffer.from(s, 'utf8'), { key: key, dsaEncoding: 'ieee-p1363' }).toString('base64'); }

async function put(rel, buf, cache) {
    var h = sha(buf), ts = Date.now();
    var r = await fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ path: rel, sha256: h, ts: ts, sig: sign('apex-ota-mirror|' + rel + '|' + h + '|' + ts) }) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || !j.ok || !j.signedUrl) throw new Error('مجوز: ' + r.status + ' ' + JSON.stringify(j).slice(0, 200));
    var u = await fetch(j.signedUrl, { method: 'PUT', body: buf,
        headers: { 'content-type': 'application/json', 'x-upsert': 'true', 'cache-control': 'max-age=' + cache } });
    if (!u.ok) throw new Error('آپلود: ' + u.status + ' ' + (await u.text()).slice(0, 200));
    // راستی‌آزمایی: همان فایل از نشانیِ عمومی
    var g = await fetch(PUB + rel + '?t=' + ts, { cache: 'no-store' });
    var gb = Buffer.from(await g.arrayBuffer());
    if (!g.ok || sha(gb) !== h) throw new Error('راستی‌آزمایی: ' + g.status + ' ' + sha(gb).slice(0, 12) + ' ≠ ' + h.slice(0, 12));
    return h;
}

(async function () {
    var manPath = path.join(DIR, 'manifest.json');
    if (!fs.existsSync(manPath)) { console.log('manifest نیست — آینه رد شد.'); return; }
    var manBuf = fs.readFileSync(manPath), man = JSON.parse(manBuf.toString('utf8'));
    var old = {};
    try {
        var r = await fetch(PUB + 'bundles/manifest.json?t=' + Date.now(), { cache: 'no-store' });
        if (r.ok) ((await r.json()).bundles || []).forEach(function (b) { old[b.url] = b.sha256; });
    } catch (e) {}
    var fails = 0;
    for (var i = 0; i < (man.bundles || []).length; i++) {
        var b = man.bundles[i], f = path.join(DIR, path.basename(b.url));
        if (!fs.existsSync(f)) { console.log('✗ فایل نیست: ' + b.url); fails++; continue; }
        if (old[b.url] && old[b.url] === b.sha256) { console.log('= آینه همان است: ' + b.url); continue; }
        var buf = fs.readFileSync(f);
        if (sha(buf) !== b.sha256) { console.log('✗ sha نمی‌خواند: ' + b.url); fails++; continue; }
        for (var t = 1; t <= 3; t++) {
            try { await put(b.url, buf, 3600); console.log('✓ آینه: ' + b.url + ' (' + Math.round(buf.length / 1024) + ' KB)'); break; }
            catch (e) { console.log('… تلاش ' + t + ' ' + b.url + ': ' + e.message); if (t === 3) fails++; }
        }
    }
    if (fails) { console.log('✗ manifestِ آینه تازه نشد (' + fails + ' خطا) — نسخهٔ قبلیِ آینه سالم می‌ماند.'); process.exitCode = 1; return; }
    for (var k = 1; k <= 3; k++) {
        try { await put('bundles/manifest.json', manBuf, 60); console.log('✓ آینه: bundles/manifest.json'); return; }
        catch (e) { console.log('… تلاش ' + k + ' manifest: ' + e.message); }
    }
    process.exitCode = 1;
})();
