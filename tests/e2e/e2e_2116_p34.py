# (APEX 2.1.16) فاز ۳ و ۴: کدِ چندماژوله در ساختِ حساب، فعال‌سازیِ ماژول‌های دیگر پس از ورود،
#  بازیابیِ رمزِ قفل با ایمیل، اجازهٔ بازکردن از تیم APEX، اثرِ انگشت (WebAuthn + افزونهٔ اندروید)
import os, asyncio, sys, json
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)

async def shell_bundle(b):
    T = 'SHELL-BUNDLE '
    ctx = await b.new_context(service_workers='block', viewport={'width': 390, 'height': 820}, is_mobile=True, has_touch=True)
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)[:160]))
    calls = []
    async def h(route):
        url = route.request.url; body = route.request.post_data or ''
        calls.append((url.split('/rpc/')[-1] if '/rpc/' in url else url, body))
        if url.endswith('/rpc/apex_check_bundle'):
            code = json.loads(body).get('p_code')
            if code == 'APEX-MULT-I000-CODE':
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'valid': True, 'modules': [
                    {'business_type': 'pump', 'usable': True, 'error': None}, {'business_type': 'store', 'usable': True, 'error': None}]}))
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'valid': True, 'modules': [{'business_type': 'store', 'usable': True}]}))
        if url.endswith('/rpc/apex_check_license'):
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'valid': True, 'business_type': json.loads(body).get('p_type')}))
        return await route.fulfill(status=200, content_type='application/json', body='[]')
    await ctx.route('**/rest/v1/**', h)
    await page.goto('http://127.0.0.1:8765/apex/index.html'); await page.wait_for_timeout(2500)
    await page.evaluate("() => { window.__launched = []; window.__APEX.launch = function (t) { window.__launched.push([t, window.__APEX.handoff && window.__APEX.handoff.f && window.__APEX.handoff.f.code]); }; var t = document.querySelector('.apex-tabs [data-tab=register]'); if (t) t.click(); }")
    await page.wait_for_timeout(300)
    for k, v in [('r-name', 'احمد'), ('r-biz', 'فروشگاه نمونه'), ('r-email', 'a@b.co'), ('r-pw', '123456'), ('r-pw2', '123456'), ('r-code', 'apex-mult-i000-code')]:
        await page.fill('#' + k, v)
    await page.click('#apex-submit'); await page.wait_for_timeout(700)
    st = await page.evaluate("() => [!document.getElementById('apex-bundle').hidden, [].map.call(document.querySelectorAll('#apex-bundle input:checked'), x => x.value), window.__launched.length]")
    check(T + 'code with 2 modules shows checklist (none selected type needed)', st[0] and sorted(st[1]) == ['pump', 'store'] and st[2] == 0, st)
    await page.click('#apex-submit'); await page.wait_for_timeout(700)
    r = await page.evaluate("() => [window.__launched, JSON.parse(window.__APEX.rawGet('__apex:pending_mods') || 'null')]")
    check(T + 'first module launched with the same code, the other is pending', r[0] and r[0][0][1] == 'APEX-MULT-I000-CODE' and r[1] and len(r[1]['list']) == 1 and r[1]['list'][0]['type'] != r[0][0][0] and r[1]['email'] == 'a@b.co', r)
    # یک‌ماژوله: بی‌فهرست، مثلِ قبل
    await page.evaluate("() => { window.__launched = []; window.__APEX.rawDel('__apex:pending_mods'); document.getElementById('apex-submit').disabled = false; /* launch() بدلی است و صفحه عوض نمی‌شود */ var t = document.querySelector('.apex-type[data-type=store]'); if (t) t.click(); }")
    await page.fill('#r-code', 'APEX-ONE1-ONE1-ONE1'); await page.click('#apex-submit'); await page.wait_for_timeout(800)
    r = await page.evaluate("() => [window.__launched, document.getElementById('apex-bundle').hidden, window.__APEX.rawGet('__apex:pending_mods')]")
    check(T + 'single-module code: no checklist, launches as before', r[0] and r[0][0][0] == 'store' and r[1] and r[2] is None, r)
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def module_side(b, mod, W, dark):
    T = mod[0].upper() + str(W) + ('d' if dark else '') + '-P34 '
    ctx, page, errs = await boot(b, W, path='http://localhost:8765/apex/index.html?apex_module=' + mod)  # WebAuthn روی IP کار نمی‌کند؛ localhost مثلِ دامنهٔ واقعی است
    await page.evaluate("(d) => { var o=document.getElementById('auth-screen-overlay'); if (o) o.remove(); if (d) document.body.classList.add('dark-mode'); }", dark)
    # ── ماژول‌های در انتظار پس از ورود ──
    await page.evaluate("""(m) => { var B = window.APEX_BRIDGE; window.__rpc = [];
        B.session = function () { return {access_token:'x', workspaceId:'ws-1', email:'a@b.co'}; };
        B.rpc = function (fn, body) { window.__rpc.push([fn, body]);
            if (fn === 'apex_bootstrap_workspace') return Promise.resolve({ok:true, workspace_id:'ws-' + body.p_type, created:true});
            if (fn === 'claim_license') return Promise.resolve({ok:true});
            if (fn === 'apex_my_workspaces') return Promise.resolve([]);
            return Promise.resolve({ok:true}); };
        var other = m === 'store' ? 'pump' : 'store';
        B.rset(B.P + 'pending_mods', JSON.stringify({at: Date.now(), email:'a@b.co', code:'APEX-MULT-I000-CODE', list:[{type: other, name:'نمونه'}]}));
        window.APEX_PROFILE.processPending(); }""", mod)
    await page.wait_for_timeout(600)
    r = await page.evaluate("() => [window.__rpc.map(x => x[0] + ':' + JSON.stringify(x[1])), window.APEX_BRIDGE.rget(window.APEX_BRIDGE.P + 'pending_mods')]")
    other = 'pump' if mod == 'store' else 'store'
    check(T + 'pending module: workspace created + same code claimed, then cleared',
          any(x.startswith('apex_bootstrap_workspace') and other in x for x in r[0]) and any(x.startswith('claim_license') and 'APEX-MULT-I000-CODE' in x and 'ws-' + other in x for x in r[0]) and r[1] is None, r)
    # حسابِ دیگری وارد شده → دست نمی‌زند
    await page.evaluate("() => { var B = window.APEX_BRIDGE; window.__rpc = []; B.rset(B.P + 'pending_mods', JSON.stringify({at: Date.now(), email:'other@x.co', code:'C', list:[{type:'pump'}]})); window.APEX_PROFILE.processPending(); }")
    await page.wait_for_timeout(300)
    r = await page.evaluate("() => [window.__rpc.length, !!window.APEX_BRIDGE.rget(window.APEX_BRIDGE.P + 'pending_mods')]")
    check(T + 'pending of another account is left alone', r == [0, True], r)
    await page.evaluate("() => window.APEX_BRIDGE.rdel(window.APEX_BRIDGE.P + 'pending_mods')")
    # ── صفحهٔ قفل: دکمه‌ها ──
    await page.evaluate("() => { localStorage.setItem('dbLockHash', _hashLockPass('old-pass')); localStorage.setItem('dbLockEnabled', '1'); localStorage.setItem('jouya_user_account', JSON.stringify({email:'a@b.co'})); document.getElementById('app-lock-overlay').style.display = 'flex'; }")
    await page.wait_for_timeout(500)
    st = await page.evaluate("() => [!!document.getElementById('apx-lk-forgot'), !!document.getElementById('apx-lk-bio'), document.getElementById('apx-lk-bio').hidden]")
    check(T + 'lock screen: email recovery link + fingerprint button always (2.1.18)', st == [True, True, False], st)
    # ── بازیابی با ایمیل ──
    sent = []
    async def otp(route):
        sent.append(route.request.url.split('/auth/v1/')[-1] + ' ' + (route.request.post_data or ''))
        if '/auth/v1/otp' in route.request.url: return await route.fulfill(status=200, content_type='application/json', body='{}')
        body = json.loads(route.request.post_data or '{}')
        if body.get('token') == '123456': return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'access_token': 'tok', 'user': {'email': 'a@b.co'}}))
        return await route.fulfill(status=403, content_type='application/json', body=json.dumps({'error_code': 'otp_expired'}))
    await page.route('**/auth/v1/otp', otp); await page.route('**/auth/v1/verify', otp)
    await page.click('#apx-lk-forgot'); await page.wait_for_timeout(300)
    await page.click('#apx-lk-send'); await page.wait_for_timeout(500)
    await page.fill('#apx-lk-code', '999999'); await page.click('#apx-lk-verify'); await page.wait_for_timeout(600)
    bad = await page.evaluate("() => [document.querySelector('#apx-lk-dlg .apx-lk-msg').textContent, !!document.getElementById('apx-lk-n1')]")
    check(T + 'wrong email code refused', 'نادرست' in bad[0] and not bad[1], bad)
    await page.fill('#apx-lk-code', '123456'); await page.click('#apx-lk-verify'); await page.wait_for_timeout(600)
    await page.fill('#apx-lk-n1', 'new-pass'); await page.fill('#apx-lk-n2', 'new-pass'); await page.click('#apx-lk-save'); await page.wait_for_timeout(700)
    r = await page.evaluate("() => [localStorage.getItem('dbLockHash') === _hashLockPass('new-pass'), document.getElementById('app-lock-overlay').style.display, window.__appUnlocked === true]")
    check(T + 'email code → new lock password set and app unlocked', r[0] and r[1] == 'none' and r[2], r)
    check(T + 'otp sent to account email without creating users', any('otp' in x and '"create_user": false' in x.replace('":false', '": false') and 'a@b.co' in x for x in sent), sent[:2])
    # ── اجازهٔ تیم APEX ──
    await page.evaluate("""() => { var B = window.APEX_BRIDGE; B.wsId = function () { return 'ws-1'; };
        B.rpc = function (fn, body) { window.__rpc.push([fn, body]); return Promise.resolve(fn === 'apex_lock_reset_take' ? {ok:true, reset:true} : {ok:true}); };
        window.__rpc = []; window.__appUnlocked = false; document.getElementById('app-lock-overlay').style.display = 'flex'; window.__apxLock.checkTeamReset(); }""")
    await page.wait_for_timeout(500)
    r = await page.evaluate("() => [window.__rpc.map(x => x[0]), !!document.getElementById('apx-lk-n1')]")
    check(T + 'team reset → one-time take + new password form', 'apex_lock_reset_take' in r[0] and r[1], r)
    await page.fill('#apx-lk-n1', 'team-pass'); await page.fill('#apx-lk-n2', 'team-pass'); await page.click('#apx-lk-save'); await page.wait_for_timeout(500)
    r = await page.evaluate("() => [localStorage.getItem('dbLockHash') === _hashLockPass('team-pass'), document.getElementById('app-lock-overlay').style.display]")
    check(T + 'team reset → new password works', r == [True, 'none'], r)
    # ── اثرِ انگشت: WebAuthn با احرازگرِ مجازی (Windows Hello / وب) ──
    cdp = await ctx.new_cdp_session(page)
    await cdp.send('WebAuthn.enable')
    auth = await cdp.send('WebAuthn.addVirtualAuthenticator', {'options': {'protocol': 'ctap2', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'isUserVerified': True, 'automaticPresenceSimulation': True}})
    await page.evaluate("() => { var c = document.createElement('div'); c.className = 'ssb-card'; c.id = 'ssb-lock-controls-card'; document.body.appendChild(c); window.ssbShowMsg = function (m, bad) { window.__msg = [m, !!bad]; }; }")
    await page.wait_for_timeout(600)
    await page.evaluate("() => document.getElementById('apx-bio-on').click()"); await page.wait_for_timeout(1500)
    r = await page.evaluate("() => [JSON.parse(localStorage.getItem('apx_bio_v1') || 'null'), window.__msg]")
    check(T + 'fingerprint enrolment (WebAuthn platform)', r[0] and r[0]['kind'] == 'webauthn' and r[0]['id'] and not r[1][1], r)
    await page.evaluate("() => { window.__appUnlocked = false; document.getElementById('app-lock-overlay').style.display = 'flex'; }"); await page.wait_for_timeout(800)
    vis = await page.evaluate("() => !document.getElementById('apx-lk-bio').hidden")
    check(T + 'lock screen shows fingerprint button', vis, vis)
    await page.click('#apx-lk-bio'); await page.wait_for_timeout(1500)
    r = await page.evaluate("() => [document.getElementById('app-lock-overlay').style.display, window.__appUnlocked]")
    check(T + 'fingerprint unlocks', r == ['none', True], r)
    await cdp.send('WebAuthn.setUserVerified', {'authenticatorId': auth['authenticatorId'], 'isUserVerified': False})
    await page.evaluate("() => { window.__appUnlocked = false; document.getElementById('app-lock-overlay').style.display = 'flex'; }"); await page.wait_for_timeout(500)
    await page.click('#apx-lk-bio'); await page.wait_for_timeout(1500)
    r = await page.evaluate("() => [document.getElementById('app-lock-overlay').style.display, window.__appUnlocked, document.getElementById('app-lock-error').textContent]")
    check(T + 'failed fingerprint keeps the lock', r[0] == 'flex' and not r[1] and r[2], r)
    await page.evaluate("() => { document.getElementById('apx-bio-off').click(); }")
    r = await page.evaluate("() => localStorage.getItem('apx_bio_v1')")
    check(T + 'fingerprint can be turned off', r is None, r)
    # ── اثرِ انگشت: افزونهٔ اندروید (BiometricAuthNative) ──
    await page.evaluate("() => { document.getElementById('app-lock-overlay').style.display = 'none'; }"); await page.wait_for_timeout(400)  # تنظیمات فقط پس از بازشدنِ قفل در دسترس است
    await page.evaluate("""() => { window.__nat = []; window.Capacitor = { isNativePlatform: function () { return true; }, isPluginAvailable: function (n) { return n === 'BiometricAuthNative'; },
        Plugins: { BiometricAuthNative: { checkBiometry: function () { return Promise.resolve({isAvailable: true}); },
            internalAuthenticate: function (o) { window.__nat.push(o.androidTitle); return window.__natFail ? Promise.reject(new Error('x')) : Promise.resolve(); } } } };
        document.getElementById('apx-bio-on').click(); }""")
    await page.wait_for_timeout(600)
    r = await page.evaluate("() => [JSON.parse(localStorage.getItem('apx_bio_v1') || 'null'), window.__nat.length]")
    check(T + 'android: enrolment through native biometric plugin', r[0] and r[0]['kind'] == 'native' and r[1] == 1, r)
    await page.evaluate("() => { window.__appUnlocked = false; document.getElementById('app-lock-overlay').style.display = 'flex'; }"); await page.wait_for_timeout(1200)
    r = await page.evaluate("() => [document.getElementById('app-lock-overlay').style.display, window.__nat.length]")
    check(T + 'android: lock screen asks fingerprint automatically and unlocks', r == ['none', 2], r)
    await page.evaluate("() => { delete window.Capacitor; localStorage.removeItem('apx_bio_v1'); localStorage.removeItem('dbLockEnabled'); }")
    check(T + 'no page errors', not errs, errs[:3])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # (2.1.26) ساختِ اکانت فقط یک برنامه می‌گیرد؛ برنامه‌های دیگر از پروفایل اضافه می‌شوند → e2e_2126_addapp.py
        # await shell_bundle(b)
        for mod, W, dark in [('store', 1366, False), ('pump', 390, True), ('store', 390, True), ('pump', 1366, False)]:
            await module_side(b, mod, W, dark)
        await b.close()
    print('PASS', len(OK) if isinstance(OK, list) else OK, 'FAIL', len(BAD) if isinstance(BAD, list) else BAD, BAD)
asyncio.run(main())
