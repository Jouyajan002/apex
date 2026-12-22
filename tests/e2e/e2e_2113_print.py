# (APEX 2.1.13) چاپ در نسخهٔ نصبیِ ویندوز: پنجرهٔ چاپ باید print-window.htmlِ پوشهٔ ماژول را باز کند
#  (Tauri نشانیِ نسبی را از ریشهٔ برنامه می‌خواند). شبیه‌سازِ Tauri: پنجرهٔ تازه = iframe با نشانیِ «/<url>».
import os, asyncio, sys
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_213.py')).read().replace("asyncio.run(main())", "")
exec(src)
INIT = """(() => { try { if (window !== window.top && /print-window\\.html/.test(location.pathname)) window.__TAURI__ = window.top.__TAURI_MOCK__; } catch (e) {} })();"""
MOCK = """() => {
  window.__PW = {urls: [], invoked: [], fb: 0, closed: 0};
  var bus = {};
  var mkWin = function () { return { setIgnoreCursorEvents: function(){ return Promise.resolve(); }, close: function(){ window.__PW.closed++; var f = document.getElementById('__pwmock'); if (f) f.remove(); return Promise.resolve(); }, destroy: function(){ return this.close(); } }; };
  var T = {
    event: { listen: function (n, cb) { (bus[n] = bus[n] || []).push(cb); return Promise.resolve(function () { bus[n] = (bus[n] || []).filter(function (x) { return x !== cb; }); }); },
             emit: function (n, p) { setTimeout(function () { (bus[n] || []).slice().forEach(function (cb) { try { cb({payload: p}); } catch (e) {} }); }, 5); return Promise.resolve(); } },
    core: { invoke: function (cmd) { window.__PW.invoked.push(cmd); return Promise.resolve(true); } },
    window: { getCurrentWindow: mkWin, getAllWindows: function () { return Promise.resolve([{label: 'main'}]); } },
    webviewWindow: { WebviewWindow: function (label, o) { window.__PW.urls.push(o.url); var old = document.getElementById('__pwmock'); if (old) old.remove();
        var f = document.createElement('iframe'); f.id = '__pwmock'; f.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:700px;z-index:2147483647;background:#fff;border:0';
        f.src = '/' + (window.__PW.badUrl ? 'no-such-print-window.html?x=1' : o.url); document.body.appendChild(f); this.once = function () {}; } }
  };
  T.webviewWindow.WebviewWindow.getByLabel = function () { var f = document.getElementById('__pwmock'); return Promise.resolve(f ? mkWin() : null); };
  window.__TAURI_MOCK__ = T; window.__TAURI__ = T;
}"""
DOC = "<!DOCTYPE html><html><head><title>گزارش آزمایشی</title></head><body><h1 id='mk'>PRINT-OK</h1><p>متن چاپ</p></body></html>"
async def run(b, mod):
    T = mod[0].upper() + '-PRINT '
    ctx = await b.new_context(viewport={'width': 1366, 'height': 900})
    await ctx.add_init_script(INIT)
    await ctx.add_init_script(ACC_SEED)   # (2.1.26) کاربرِ واردشده (بدونِ حساب، صفحهٔ ورودِ اپیکس می‌آید)
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto('http://127.0.0.1:8765/apex/index.html?apex_module=' + mod); await page.wait_for_timeout(3500)
    await page.evaluate("() => { var o=document.getElementById('auth-screen-overlay'); if (o) o.remove(); }")
    await page.evaluate(MOCK)
    p = await page.evaluate("() => __hbPrintWinPath()")
    check(T + 'print window path inside module folder', p.endswith('modules/' + mod + '/print-window.html'), p)
    # ۱) از پیش‌نمایشِ داخلِ برنامه: دکمهٔ «چاپ»
    await page.evaluate("(d) => __openPrintPreview(d, {title: 'گزارش آزمایشی', assets: true})", DOC); await page.wait_for_timeout(900)
    clicked = await page.evaluate("() => { var bt = document.querySelector('.jouya-pp-print'); if (!bt) return false; bt.click(); return true; }")
    check(T + 'preview print button found', clicked, clicked)
    await page.wait_for_timeout(3500)
    st = await page.evaluate("""() => { var f = document.getElementById('__pwmock'); var d = null; try { d = f && f.contentDocument; } catch (e) {}
        var txt = d ? d.documentElement.outerHTML : ''; var inner = ''; try { var fr = d && d.getElementById('hb-frame'); inner = fr ? fr.contentDocument.body.innerHTML : ''; } catch (e) {}
        return {url: window.__PW.urls[0] || '', invoked: window.__PW.invoked.slice(), fb: window.__PW.fb, hasDoc: (txt + inner).indexOf('PRINT-OK') >= 0,
                app: /jouya-boot-loader|APEX Store Manager|APEX Pump/.test(txt), path: f ? new URL(f.src).pathname : ''}; }""")
    check(T + 'opens module print-window (not app root)', st['path'].endswith('/apex/modules/' + mod + '/print-window.html') and not st['app'], st)
    check(T + 'document reaches print window', st['hasDoc'], st)
    check(T + 'windows print dialog requested', 'hb_print_system' in st['invoked'], st['invoked'])
    # ۲) نگهبان: اگر صفحهٔ چاپ باز نشد، چاپ از همان پیش‌نمایش (گیر نمی‌کند)
    if mod == 'store':
        await page.evaluate("() => { window.__PW.badUrl = true; window.__PW.urls = []; __hbOpenTauriPrintWindow('<html><body>x</body></html>', 'x', {system: true, onFallback: function () { window.__PW.fb++; }}); }")
        await page.wait_for_timeout(9500)
        fb = await page.evaluate("() => [window.__PW.fb, !!document.getElementById('__pwmock')]")
        check(T + 'watchdog falls back to in-app print', fb[0] == 1 and not fb[1], fb)
    check(T + 'no page errors', not [e for e in errs if 'print' in e.lower() or 'hb' in e.lower()], errs[:3])
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mod in ['store', 'pump']:
            await run(b, mod)
        await b.close()
    print('PASS', len(OK) if isinstance(OK, list) else OK, 'FAIL', len(BAD) if isinstance(BAD, list) else BAD, BAD)
asyncio.run(main())
