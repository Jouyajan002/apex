# دو دستگاه: «اطلاعات فروشگاه» در دستگاهِ اول ثبت؛ در دستگاهِ دوم پس از ورود باید همان باشد و از بین نرود
import asyncio, json, sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mockpg import Mock, U
from playwright.async_api import async_playwright
from seed import SEED
MOD = sys.argv[1] if len(sys.argv) > 1 else 'store'
BASE = sys.argv[2] if len(sys.argv) > 2 else '/apex/'
OK = []; BAD = []
def check(n, c, x=''):
    (OK if c else BAD).append(n); print(('PASS ' if c else 'FAIL ') + n, str(x)[:500])
PFX = 'apexps:' if MOD == 'pump' else ''
SESS = ("['','" + PFX + "'].forEach(function(P){ localStorage.setItem(P+'jouya_sync_session', JSON.stringify({access_token:'tok', refresh_token:'r', expires_at: Date.now()+99999999, workspaceId:'ws-1', email:'ahmad@x.com'}));"
        " localStorage.setItem(P+'jouya_sync_workspace','ws-1'); localStorage.setItem(P+'jouya_sync_migrated','true');"
        " localStorage.setItem(P+'jouya_cloud_link', JSON.stringify({email:'ahmad@x.com', workspaceId:'ws-1'})); });")
INFO = {'storeName': 'دکان احمد', 'storeOwner': 'احمد کریمی', 'storePhone': '0700111222', 'storeEmail': 'shop@x.com', 'storeAddress': 'کابل، کارته ۳', 'storeSlogan': 'کیفیت اول'}
async def main():
    M = Mock(mod=MOD)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # ── دستگاهِ اول: مالک وارد است؛ اطلاعات فروشگاه را از تنظیمات ذخیره می‌کند
        A = await b.new_context(service_workers='block', viewport={'width': 1300, 'height': 900})
        await A.add_init_script(SEED + ';' + SESS)
        await A.route(U + '/**', M.handle)
        pa = await A.new_page()
        await pa.goto('http://127.0.0.1:8765' + BASE + 'index.html?apex_module=' + MOD)
        await pa.wait_for_function('typeof db !== "undefined" && !!window.JouyaSync && !!window.JouyaSync.pullNow', timeout=40000)
        await pa.wait_for_timeout(3000)
        await pa.evaluate("(i) => { ssbSaveSettings(i); }", INFO)
        await pa.evaluate("() => { var c=document.createElement('canvas'); c.width=c.height=64; var x=c.getContext('2d'); x.fillStyle='#c00'; x.fillRect(0,0,64,64);" + ("" if len(sys.argv) < 4 else "c.width=c.height=900; x=c.getContext('2d'); var d=x.createImageData(900,900); for (var k=0;k<d.data.length;k++) d.data[k]=(k%4===3)?255:Math.floor(Math.random()*256); x.putImageData(d,0,0);") + " ssbSaveSettings({storeLogo: c.toDataURL('image/png')}); }")
        await pa.wait_for_timeout(500)
        big = await pa.evaluate("() => (JSON.parse(localStorage.getItem('settings')).storeLogo||'').length")
        await pa.evaluate("() => window.JouyaSync.pushNow()"); await pa.wait_for_timeout(2500)
        await pa.evaluate("() => window.JouyaSync.pushNow()"); await pa.wait_for_timeout(2500)
        lg = [v for k, v in M.rows('store_settings').items() if (v.get('data') or {}).get('key') == 'apex-store-logo']
        print('LOGO original', big, '→ synced', lg and len(lg[0]['data']['value'].get('v') or ''))
        srv = {k: v for k, v in M.rows('store_settings').items()}
        sset = [v for k, v in srv.items() if (v.get('data') or {}).get('key') == 'settings']
        check(MOD + ' device A pushed store info to server', sset and all(sset[0]['data']['value'].get(k) == v for k, v in INFO.items()), sset and {k: sset[0]['data']['value'].get(k) for k in INFO})
        # ── دستگاهِ دوم: تازه؛ از صفحهٔ APEX وارد می‌شود
        await A.close()
        B = await b.new_context(service_workers='block', viewport={'width': 1300, 'height': 900})
        await B.route(U + '/**', M.handle)
        pb = await B.new_page(); errs = []
        pb.on('pageerror', lambda e: None if "reading 'addEventListener'" in str(e) else errs.append(str(e)[:200]))
        pb.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pb.goto('http://127.0.0.1:8765' + BASE + 'index.html')
        await pb.wait_for_selector('.apex-tabs', timeout=30000)
        await pb.click('.apex-tabs button[data-tab="login"]'); await pb.wait_for_timeout(300)
        await pb.fill('#l-email', 'ahmad@x.com'); await pb.fill('#l-pw', 'abc123')
        await pb.click('#apex-submit')
        for i in range(60):
            await pb.wait_for_timeout(500)
            try:
                ok = await pb.evaluate("() => { var o=document.getElementById('auth-screen-overlay'); return typeof db !== 'undefined' && !!localStorage.getItem('jouya_user_account') && (!o || getComputedStyle(o).display==='none'); }")
            except Exception: ok = False
            if ok: break
        await pb.wait_for_timeout(6000)
        try:
            await pb.evaluate("() => window.JouyaSync && window.JouyaSync.pushNow && window.JouyaSync.pushNow()"); await pb.wait_for_timeout(2500)
        except Exception: pass
        loc = await pb.evaluate("() => { var s = JSON.parse(localStorage.getItem('settings')||'{}'); return s; }")
        sb = await pb.evaluate("() => { var e=document.getElementById('store-name'); return e ? e.textContent : null; }")
        check(MOD + ' device B: store info restored locally', all(loc.get(k) == v for k, v in INFO.items()), {k: loc.get(k) for k in INFO})
        check(MOD + ' device B: logo restored', str(loc.get('storeLogo') or '').startswith('data:image'), str(loc.get('storeLogo'))[:40])
        check(MOD + ' device B: sidebar shows store name', sb and 'دکان احمد' in sb, sb)
        sset = [v for k, v in M.rows('store_settings').items() if (v.get('data') or {}).get('key') == 'settings']
        check(MOD + ' server store info NOT overwritten by device B', sset and all(sset[0]['data']['value'].get(k) == v for k, v in INFO.items()), sset and {k: sset[0]['data']['value'].get(k) for k in INFO})
        print('B pushes of settings:', [x for x in M.posts if x[0] == 'store_settings'][-4:])
        if errs: print('errs', errs)
        await B.close(); await b.close()
    print('PASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
