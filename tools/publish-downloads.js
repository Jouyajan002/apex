#!/usr/bin/env node
// APEX — همگام‌سازیِ دانلودهای سایت (سمتِ سرور).
// ۱) فهرستِ اپلیکیشن‌ها (site/apps-catalog.json) به سرور فرستاده می‌شود؛ اپلیکیشنِ تازه خودکار روی سایت می‌آید.
// ۲) تازه‌ترین فایل‌های نصبی (APK / exe) از انتشارهای همین مخزن در فضای دانلودِ سرور کپی و ثبت می‌شوند؛
//    سایت همیشه تازه‌ترین نسخه را مستقیم از سرور دانلود می‌کند.
// اجرا فقط در GitHub Actions (احراز هویت با OIDC؛ هیچ رمزی ذخیره نمی‌شود).
'use strict';
const fs = require('fs');
const FN = 'https://osddigmzfrxiryzerlro.supabase.co/functions/v1/apex-publish';
const REPO = process.env.GITHUB_REPOSITORY;
const GH = process.env.GITHUB_TOKEN;

async function oidc() {
  const u = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, t = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!u || !t) throw new Error('OIDC در دسترس نیست (permissions: id-token: write)');
  const r = await fetch(u + '&audience=apex-publish', { headers: { Authorization: 'Bearer ' + t } });
  const j = await r.json(); if (!j.value) throw new Error('OIDC token نگرفت');
  return j.value;
}
let TOKEN = null;
async function call(body) {
  const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-gh-oidc': TOKEN }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('apex-publish ' + body.action + ': ' + r.status + ' ' + JSON.stringify(j));
  return j;
}
// نام فایل → اپلیکیشن / دستگاه / نسخه
function mapAsset(name) {
  let m;
  const V = '(\\d+\\.\\d+\\.\\d+(?:[.\\-][0-9A-Za-z]+)*)';
  if ((m = name.match(new RegExp('^APEX-' + V + '\\.apk$')))) return { app: 'store', platform: 'android', version: m[1] };
  if ((m = name.match(new RegExp('^APEX-([a-z][a-z0-9]+)-' + V + '\\.apk$')))) return { app: m[1] === 'test' ? null : m[1], platform: 'android', version: m[2] };
  if ((m = name.match(new RegExp('^APEX_' + V + '_x64-setup\\.exe$')))) return { app: 'store', platform: 'windows', version: m[1] };
  if ((m = name.match(new RegExp('^APEX-([a-z][a-z0-9]+)_' + V + '_x64-setup\\.exe$')))) return { app: m[1], platform: 'windows', version: m[2] };
  if ((m = name.match(new RegExp('^APEX(?:-([a-z][a-z0-9]+))?[-_]win7[-_]' + V + '.*\\.exe$', 'i')))) return { app: m[1] || 'store', platform: 'windows7', version: m[2] };
  return null;
}
const CT = { apk: 'application/vnd.android.package-archive', exe: 'application/vnd.microsoft.portable-executable', msi: 'application/x-msi' };

async function main() {
  TOKEN = await oidc();
  // ۱) فهرستِ اپلیکیشن‌ها
  if (fs.existsSync('site/apps-catalog.json')) {
    const apps = JSON.parse(fs.readFileSync('site/apps-catalog.json', 'utf8')).apps || [];
    const r = await call({ action: 'catalog', apps });
    console.log('catalog:', r.n, 'apps');
  }
  // ۲) تازه‌ترین فایل‌ها
  const rr = await fetch('https://api.github.com/repos/' + REPO + '/releases?per_page=30', { headers: { Authorization: 'Bearer ' + GH, Accept: 'application/vnd.github+json' } });
  const rels = (await rr.json()).filter((x) => !x.draft && !x.prerelease);
  const seen = {};
  for (const rel of rels) {           // تازه‌ترین انتشار اول
    for (const a of rel.assets || []) {
      const m = mapAsset(a.name); if (!m || !m.app) continue;
      const k = m.app + '/' + m.platform; if (seen[k]) continue; seen[k] = 1;
      const has = await call({ action: 'has', app: m.app, platform: m.platform, version: m.version });
      if (has.has) { console.log('✓', k, m.version, '(قبلاً)'); continue; }
      console.log('↓', k, m.version, a.name, Math.round(a.size / 1048576) + 'MB');
      const dl = await fetch(a.browser_download_url, { redirect: 'follow' });
      if (!dl.ok) throw new Error('دانلود نشد: ' + a.name + ' ' + dl.status);
      const buf = Buffer.from(await dl.arrayBuffer());
      const path = m.app + '/' + m.platform + '/' + m.version + '/' + a.name;
      const s = await call({ action: 'sign', path });
      const ext = a.name.split('.').pop().toLowerCase();
      const up = await fetch(s.signedUrl, { method: 'PUT', headers: { 'Content-Type': CT[ext] || 'application/octet-stream', 'x-upsert': 'true' }, body: buf });
      if (!up.ok) throw new Error('بارگذاری نشد: ' + a.name + ' ' + up.status + ' ' + (await up.text()).slice(0, 200));
      await call({ action: 'release', app: m.app, platform: m.platform, version: m.version, path, file_name: a.name, size: a.size });
      console.log('↑', k, m.version, 'ثبت شد');
    }
  }
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
