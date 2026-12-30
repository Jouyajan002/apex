// اپیکس خون‌یار — بررسیِ دوره‌ایِ درخواست‌های تازه در پس‌زمینه (Capacitor Background Runner)
// حتی وقتی اپلیکیشن بسته است، هر چند دقیقه یک بار درخواست‌های بازِ تازه را می‌خواند و خبر می‌دهد.
function kvGet(k) {
  try { var v = CapacitorKV.get(k); if (v && typeof v === 'object') v = v.value; return v == null ? '' : String(v); } catch (e) { return ''; }
}
function kvSet(k, v) { try { CapacitorKV.set(k, String(v)); } catch (e) {} }

addEventListener('config', function (resolve, reject, args) {
  try {
    var d = args || {};
    if (d.url) kvSet('url', d.url);
    if (d.key) kvSet('key', d.key);
    if (d.uid !== undefined) kvSet('uid', d.uid || '');
    var s = parseInt(d.seen, 10) || 0, old = parseInt(kvGet('seen'), 10) || 0;
    if (s > old) kvSet('seen', s);
    resolve();
  } catch (e) { reject(e); }
});

var URG = { urgent: 'فوری', today: 'امروز', normal: 'عادی' };

addEventListener('check', function (resolve, reject) {
  var url = kvGet('url'), key = kvGet('key'), uid = kvGet('uid');
  if (!url || !key) { resolve(); return; }
  var seen = parseInt(kvGet('seen'), 10) || Date.now();
  var since = new Date(seen).toISOString();
  var q = url + '/rest/v1/bb_requests?select=id,user_id,blood_type,units,urgency,hospital,province,created_at' +
    '&status=eq.open&created_at=gt.' + encodeURIComponent(since) + '&order=created_at.desc&limit=5';
  fetch(q, { headers: { apikey: key, Authorization: 'Bearer ' + key } })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (list) {
      list = Array.isArray(list) ? list : [];
      var max = seen, notes = [];
      list.forEach(function (r) {
        var t = Date.parse(r.created_at) || 0;
        if (t > max) max = t;
        if (uid && r.user_id === uid) return;
        notes.push({
          id: (Math.floor(t / 1000) % 2000000000) || Math.floor(Math.random() * 1e9),
          title: 'درخواستِ خون ' + (r.blood_type || '') + ' — ' + (URG[r.urgency] || ''),
          body: (r.units || 1) + ' واحد' + (r.hospital ? ' · ' + r.hospital : '') + (r.province ? ' · ' + r.province : ''),
          scheduleAt: new Date(Date.now() + 1000),
          channelId: 'requests',
          extra: { id: r.id }
        });
      });
      if (max > seen) kvSet('seen', max);
      if (notes.length) { try { CapacitorNotifications.schedule(notes); } catch (e) {} }
      resolve();
    })
    .catch(function () { resolve(); });
});
