/* ابزارهای مشترکِ بیلدِ اپیکس */
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');

var ROOT = path.resolve(__dirname, '..');
function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function versions() { return readJson(path.join(ROOT, 'ota-versions.json')); }
// 2.0.0 → 20000 ؛ 2.13.4 → 21304  (هر بخش حداکثر ۹۹)
function code(v) {
    var p = String(v || '0.0.0').replace(/^v/i, '').split('.').map(function (x) { return parseInt(x, 10) || 0; });
    if (p[1] > 99 || p[2] > 99) throw new Error('نسخهٔ نامعتبر (هر بخش حداکثر ۹۹): ' + v);
    return p[0] * 10000 + (p[1] || 0) * 100 + (p[2] || 0);
}
function walk(dir, base) {
    base = base || dir; var out = [];
    fs.readdirSync(dir, { withFileTypes: true }).forEach(function (d) {
        var full = path.join(dir, d.name);
        if (d.isDirectory()) out = out.concat(walk(full, base));
        else if (d.isFile()) out.push(path.relative(base, full).split(path.sep).join('/'));
    });
    return out.sort();
}
function copyFile(src, dst) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); }
function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
// اثرِ انگشتِ محتوای یک پوشه (برای تشخیصِ «تغییر بدونِ بالا بردنِ نسخه»)
function treeHash(dir, files) {
    var h = crypto.createHash('sha256');
    files.forEach(function (f) { h.update(f + '\0'); h.update(fs.readFileSync(path.join(dir, f))); h.update('\0'); });
    return h.digest('hex');
}
// فایل‌هایی که نسخهٔ نصبی ندارد (SW فقط برای وب است)
var NATIVE_EXCLUDE = { 'service-worker.js': 1, 'pwa-register.js': 1 };
// پرونده‌های هسته که با «بروزرسانیِ مستقیم» عوض می‌شوند (launcher.js و index.html فقط با نسخهٔ نصبی)
var CORE_FILES = ['apex/config.js', 'apex/bridge.js', 'apex/guest.js', 'apex/profile.js', 'apex/shell.js', 'apex/shell.css'];
function moduleIds() {
    return fs.readdirSync(path.join(ROOT, 'modules'), { withFileTypes: true })
        .filter(function (d) { return d.isDirectory(); }).map(function (d) { return d.name; }).sort();
}
function args(argv) {
    var o = {}; for (var i = 2; i < argv.length; i++) { var a = argv[i]; if (a.indexOf('--') === 0) { var n = argv[i + 1]; if (n && n.indexOf('--') !== 0) { o[a.slice(2)] = n; i++; } else o[a.slice(2)] = true; } }
    return o;
}
module.exports = { ROOT: ROOT, readJson: readJson, versions: versions, code: code, walk: walk, copyFile: copyFile,
    sha256: sha256, treeHash: treeHash, NATIVE_EXCLUDE: NATIVE_EXCLUDE, CORE_FILES: CORE_FILES, moduleIds: moduleIds, args: args };
