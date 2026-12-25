# APEX 2.1.28 — «ثبت» هرگز صفحه را دوباره بار نمی‌کند + گزارشِ تشخیصی
#  A) یک مرحلهٔ راه‌اندازی روی دستگاه خطا می‌دهد (مثلاً تقویم) → دکمه‌های ثبت باز هم وصل‌اند، ذخیره بدونِ بارگذاریِ دوباره
#  B) دکمهٔ ثبت به برنامه وصل نیست → ارسالِ فورم گرفته می‌شود، دوباره وصل و همان ثبت انجام می‌شود
#  C) گزارشِ تشخیصی: init_fail / native_submit / healed / ready ثبت و با دکمهٔ پروفایل فرستاده می‌شود (کد نشان داده می‌شود)
# اجرا: python3 e2e_2128_saveguard.py <BASE> <W> <login|guest> [native]
import asyncio, sys, os, json
_H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, _H)
src = open(os.path.join(_H, 'e2e_2127_pumpflow.py')).read().replace("asyncio.run(main())", "")
FAILDP = """(function(){ var q = Document.prototype.querySelectorAll; Document.prototype.querySelectorAll = function (s) { if (s === 'input[type="date"], .jalali-date' && !window.__thrownDP) { window.__thrownDP = 1; throw new Error('simulated date-picker failure'); } return q.apply(this, arguments); }; })();"""
src = src.replace("        if MODE == 'login': await ctx.add_init_script(INIT)", "        if MODE == 'login': await ctx.add_init_script(INIT)\n        await ctx.add_init_script(FAILDP)")
i = src.index("        # ── ۲) ذخایر"); j = src.index("        check(T + 'no page errors'")
body = '''        navs = []
        pg.on('framenavigated', lambda f: navs.append(f.url) if f == pg.main_frame else None)
        th = await pg.evaluate("() => !!window.__thrownDP")
        await pg.evaluate("() => showPersonForm()"); await pg.wait_for_timeout(600)
        await pg.fill('#person-name', 'شخص الف'); await pg.click('#person-submit-btn'); await pg.wait_for_timeout(2500)
        r = await pg.evaluate("() => [typeof db !== 'undefined' && (db.getPersons()||[]).some(p => p.name === 'شخص الف')]")
        check(T + 'A) a start-up step failed on the device, saving a person still works without reloading', th and r[0] and not navs, [th, r, navs])
        await pg.evaluate("() => showProductForm()"); await pg.wait_for_timeout(600)
        await pg.fill('#product-name', 'پطرول ب')
        await pg.evaluate("() => { var f = document.getElementById('product-category-main'); if (f && f.tagName === 'SELECT') { var o = [...f.options].find(o => o.value); if (o) { f.value = o.value; f.dispatchEvent(new Event('change', {bubbles: true})); } } }")
        await pg.click('#product-submit-btn'); await pg.wait_for_timeout(2000)
        r = await pg.evaluate("() => (db.getProducts()||[]).some(p => p.name === 'پطرول ب')")
        check(T + 'A) saving a tank works without reloading', r and not navs, [r, navs])
        # B) دکمهٔ ثبت وصل نیست
        await pg.evaluate("() => { document.getElementById('personForm').onsubmit = null; showPersonForm(); }"); await pg.wait_for_timeout(600)
        await pg.fill('#person-name', 'شخص ج'); await pg.click('#person-submit-btn'); await pg.wait_for_timeout(2500)
        r = await pg.evaluate("() => [(db.getPersons()||[]).some(p => p.name === 'شخص ج'), typeof document.getElementById('personForm').onsubmit]")
        check(T + 'B) save button not connected → no reload, reconnected and the person is saved', r[0] and r[1] == 'function' and not navs, [r, navs])
        # C) گزارش
        ev = await pg.evaluate("() => (window.APEX_DIAG ? APEX_DIAG.all() : []).map(x => x.ev + (x.d && x.d.step ? ':' + x.d.step : ''))")
        check(T + 'C) diagnostics recorded start-up failure, caught submit and repair', 'init_fail:datepickers' in ev and 'native_submit' in ev and 'healed' in ev and 'ready' in ev and 'boot' in ev, ev[-12:])
        await pg.evaluate("() => { try { ndToggleProfile({stopPropagation(){}}); } catch (e) {} }"); await pg.wait_for_timeout(800)
        # (2.1.33) دکمهٔ «ارسالِ گزارشِ تشخیصی» از پروفایل برداشته شد؛ ارسالِ خودکار می‌ماند
        nod = await pg.evaluate("() => !document.getElementById('apx-pp-diag') && !/گزارشِ تشخیصی/.test((document.getElementById('nd-profile-pop')||{}).innerText||'')")
        check(T + 'C) profile has no «ارسالِ گزارشِ تشخیصی» option', nod)
        await pg.evaluate("() => APEX_DIAG.upload()"); await pg.wait_for_timeout(1500)
        DIAG = getattr(srv, 'diag', [])
        sent = max(DIAG, key=lambda x: len(x.get('p_events') or [])) if DIAG else {}
        txt = json.dumps(DIAG, ensure_ascii=False)
        check(T + 'C) automatic diagnostics upload still sends the log', bool(sent.get('p_device')) and len(sent.get('p_events') or []) >= 4, str(sent)[:120])
        check(T + 'C) the log holds no business data (names typed by the user)', 'شخص الف' not in txt and 'پطرول ب' not in txt and 'شخص ج' not in txt)
'''
src = src[:i] + body + src[j:]
exec(src)
asyncio.run(main())
