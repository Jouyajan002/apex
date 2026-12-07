#!/usr/bin/env node
/**
 * tools/make-bundles.js — ساختِ بسته‌های امضاشدهٔ «بروزرسانیِ مستقیم» (OTA)
 *
 *   node tools/make-bundles.js --built dist/web --out dist/web/bundles [--prev prev-manifest.json]
 *
 *  ورودی: خروجیِ ساخته‌شده و محافظت‌شدهٔ وب (همان فایل‌هایی که برنامهٔ نصبی هم دارد).
 *  برای هر بخش (core، store، pump، …) که نسخه‌اش در ota-versions.json از نسخهٔ برنامهٔ نصبی
 *  (shell) بالاتر است، یک بسته ساخته می‌شود — پس تغییرِ یک ماژول فقط به کاربرانِ همان ماژول
 *  می‌رسد. هر بسته با کلیدِ خصوصیِ APEX_OTA_PRIVATE_JWK امضا می‌شود.
 *
 *  ایمنی: اگر --prev (manifest.jsonِ منتشرشدهٔ قبلی) داده شود و محتوای منبعِ یک بخش تغییر کرده
 *  ولی نسخه‌اش بالا نرفته باشد، ساخت متوقف می‌شود (تا تغییر بی‌صدا جا نماند یا اشتباه نرسد).
 *  فقط فایل‌های متنیِ سطحِ اولِ ماژول (index.html و ‎.js/.css/.json) در بسته‌اند؛ تصویر، فونت و
 *  کتابخانه‌های assets/ از خودِ برنامهٔ نصبی خوانده می‌شوند (تغییرِ آن‌ها = نسخهٔ نصبیِ تازه).
 */
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var C = require('./apex-common.js');
var a = C.args(process.argv);
var built = path.resolve(a.built || 'dist/web'), out = path.resolve(a.out || path.join(built, 'bundles'));
var V = C.versions(), base = C.code(V.shell);
var privRaw = process.env.APEX_OTA_PRIVATE_JWK || '';

function sourceFiles(part) {
    if (part === 'core') return { dir: C.ROOT, files: C.CORE_FILES.slice() };
    var dir = path.join(C.ROOT, 'modules', part);
    return { dir: dir, files: C.walk(dir).filter(function (f) { return !(f.indexOf('/') === -1 && C.NATIVE_EXCLUDE[f]); }) };
}
function bundleFiles(part) {
    if (part === 'core') return { dir: built, files: C.CORE_FILES.slice() };
    var dir = path.join(built, 'modules', part);
    if (!fs.existsSync(path.join(dir, 'index.html'))) throw new Error('index.html در ' + dir + ' نیست');
    // فقط فایل‌هایی که index.html واقعاً بار می‌کند (+ رمزگشا) — فایلِ بی‌استفاده حجمِ بسته را بالا نبرد
    var html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), refs = { 'index.html': 1 }, m;
    var re = /\s(?:src|href)\s*=\s*["']([^"'#?]+)/g;
    while ((m = re.exec(html))) refs[m[1].replace(/^\.\//, '')] = 1;
    var files = fs.readdirSync(dir).filter(function (f) {
        if (!fs.statSync(path.join(dir, f)).isFile() || C.NATIVE_EXCLUDE[f] || !refs[f]) return false;
        return f === 'index.html' || /\.(js|css)$/i.test(f);
    }).sort();
    return { dir: dir, files: files };
}

var parts = ['core'].concat(C.moduleIds());
var prev = null;
if (a.prev && fs.existsSync(a.prev)) { try { prev = C.readJson(a.prev); } catch (e) { prev = null; } }

var sources = {}, errors = [];
parts.forEach(function (p) {
    if (!V[p]) { errors.push('نسخهٔ «' + p + '» در ota-versions.json نیست'); return; }
    var s = sourceFiles(p);
    sources[p] = { version: V[p], version_code: C.code(V[p]), hash: C.treeHash(s.dir, s.files) };
    var old = prev && prev.sources && prev.sources[p];
    if (old) {
        if (old.hash !== sources[p].hash && old.version_code >= sources[p].version_code)
            errors.push('«' + p + '» تغییر کرده ولی نسخه‌اش بالا نرفته (' + old.version + '). نسخه را در ota-versions.json بالا ببرید.');
        if (old.hash === sources[p].hash && old.version_code < sources[p].version_code)
            console.log('::warning::نسخهٔ «' + p + '» بالا رفته ولی محتوای آن تغییری نکرده است.');
    }
});
if (errors.length) { errors.forEach(function (e) { console.error('::error::' + e); }); process.exit(1); }

fs.mkdirSync(out, { recursive: true });
var manifest = { format: 'apex-ota-v1', generated_at: new Date().toISOString(), shell: V.shell, shell_code: base,
                 bundles: [], revoked: [], sources: sources };
// پس‌گرفتنِ یک بسته (بازگشت به نسخهٔ قبلی روی همهٔ دستگاه‌ها): در ota-versions.json
//   "revoked": [ { "module": "store", "version": "2.0.1" } ]
var rv = ((prev && prev.revoked) || []).concat((V.revoked || []).map(function (r) {
    return { module: r.module, version: r.version, version_code: C.code(r.version) };
}));
var seenRv = {};
rv.forEach(function (r) { var k = r.module + '@' + r.version_code; if (!seenRv[k]) { seenRv[k] = 1; manifest.revoked.push(r); } });
var wanted = parts.filter(function (p) {
    if (sources[p].version_code <= base) return false;
    if (seenRv[p + '@' + sources[p].version_code]) { console.log('::warning::«' + p + '@' + V[p] + '» پس‌گرفته شده؛ بسته‌اش ساخته نمی‌شود.'); return false; }
    return true;
});
if (wanted.length && !privRaw) {
    console.log('::warning::APEX_OTA_PRIVATE_JWK تعریف نشده؛ بسته‌ای ساخته نشد (' + wanted.join('، ') + '). بروزرسانیِ مستقیم تا تعریفِ آن غیرفعال است.');
    wanted = [];
}
var key = privRaw ? crypto.createPrivateKey({ key: JSON.parse(privRaw), format: 'jwk' }) : null;
wanted.forEach(function (p) {
    var b = bundleFiles(p), files = {};
    b.files.forEach(function (f) { files[f] = fs.readFileSync(path.join(b.dir, f), 'utf8'); });
    var body = Buffer.from(JSON.stringify({ format: 'apex-bundle-v2', module: p, version: V[p], version_code: sources[p].version_code, files: files }), 'utf8');
    var hex = C.sha256(body);
    var sig = crypto.sign('sha256', Buffer.from(hex, 'utf8'), { key: key, dsaEncoding: 'ieee-p1363' }).toString('base64');
    var name = p + '-' + V[p] + '.json';
    fs.writeFileSync(path.join(out, name), body);
    manifest.bundles.push({ module: p, version: V[p], version_code: sources[p].version_code, min_build: base,
        platform: 'all', url: 'bundles/' + name, sha256: hex, signature: sig, size: body.length,
        rollout_pct: V.rollout && V.rollout[p] != null ? V.rollout[p] : 100 });
    console.log('✓ بسته: ' + name + ' (' + b.files.length + ' فایل، ' + Math.round(body.length / 1024) + ' KB)');
});
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('[ota] manifest.json — بسته‌ها: ' + (manifest.bundles.length ? manifest.bundles.map(function (x) { return x.module + '@' + x.version; }).join('، ') : 'هیچ (همه هم‌نسخهٔ برنامهٔ نصبی‌اند)'));
