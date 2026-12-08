SEED = """(function(){ try {
  if (localStorage.getItem('__t_seeded')) return;
  var acc = JSON.stringify({ email: 't@x.com', fullName: 'Test', storeName: 'T' });
  var lic = JSON.stringify({ code: 'TEST-CODE', source: 'test' });
  ['', 'apexps:'].forEach(function (p) { localStorage.setItem(p + 'jouya_user_account', acc); localStorage.setItem(p + 'jouya_license_info', lic); });
  localStorage.setItem('__t_seeded', '1');
} catch (e) {} })();"""
