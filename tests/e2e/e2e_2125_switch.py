# آزمونِ «ماندن در همان برنامه و رفتن بینِ برنامه‌ها» (2.1.25)
#  مهمان: ایجوکیشن ← استور ← بستن و بازکردن ← پمپ ← بستنِ زود ← بازکردن ...
#  همیشه: بعد از بازکردن همان برنامه و همان حالت (بی صفحهٔ ورود)؛ «برنامه‌های من» همهٔ برنامه‌ها را نشان می‌دهد
#  پارامتر: نامِ برنامه‌های اضافی (مثلاً hospital) به‌طورِ خودکار از APEX_CONFIG خوانده می‌شود.
import asyncio, json, sys
from playwright.async_api import async_playwright
U = 'https://osddigmzfrxiryzerlro.supabase.co'
BASE = 'http://127.0.0.1:8765/apex/index.html'
OK, BAD = [], []
def check(n, c, info=''):
    (OK if c else BAD).append(n); print(('PASS ' if c else 'FAIL ') + n, json.dumps(info, ensure_ascii=False)[:500] if info != '' else '')

async def h(r):
    if 'device' in r.request.url: return await r.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'status': 'approved'}))
    await r.fulfill(status=200, content_type='application/json', body='[]')

STATE = """() => ({mod: (window.APEX_BRIDGE||{}).module || (window.EDU ? 'education' : null) || (window.HOS ? 'hospital' : null),
  shell: !!document.querySelector('.apex-type'), authOv: (function(){var o=document.getElementById('auth-screen-overlay');return !!(o && o.offsetParent && getComputedStyle(o).opacity !== '0');})(),
  login: !!document.querySelector('.e-auth, .h-auth') && !!(document.querySelector('.e-auth, .h-auth').offsetParent),
  pp: (function(){ try { if (window.ndToggleProfile) { ndToggleProfile({stopPropagation(){}}); var w=document.getElementById('apx-pp-bizwrap'); var r = w && !w.hidden ? [...w.querySelectorAll('[data-biz]')].map(b=>b.innerText.replace(/\\n/g,' ').trim()).filter(Boolean) : null; ndToggleProfile({stopPropagation(){}}); if (window.ndCloseProfile) ndCloseProfile(); return r; } } catch(e){ return 'err '+e } return null; })() })"""

async def st(pg, wait=5000):
    await pg.wait_for_timeout(wait)
    return await pg.evaluate(STATE)

def name_of(mods, t): return [m['title'] for m in mods if m['id'] == t][0]

async def reopen(ctx, pg):
    pg2 = await ctx.new_page(); await pg.close()
    await pg2.goto(BASE); return pg2

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for W in [1280, 390]:
            T = 'W%d ' % W
            ctx = await b.new_context(viewport={'width': W, 'height': 850}, service_workers='block'); await ctx.route(U + '/**', h)
            pg = await ctx.new_page(); errs = []
            await pg.goto(BASE); await pg.wait_for_timeout(2500)
            mods = await pg.evaluate("() => (window.APEX_CONFIG && APEX_CONFIG.modules || []).map(m => ({id: m.id, title: m.title}))")
            ids = [m['id'] for m in mods]
            check(T + 'shell lists all apps', len(ids) >= 3 and 'education' in ids, ids)
            # مهمان در ایجوکیشن
            await pg.evaluate("() => { var t=[...document.querySelectorAll('.apex-type')].find(x=>x.getAttribute('data-type')==='education'); if(t) t.click(); }")
            await pg.evaluate("() => { var b=[...document.querySelectorAll('button')].find(x=>/مهمان/.test(x.textContent)); if(b) b.click(); }")
            await pg.wait_for_timeout(1500)
            await pg.evaluate("() => { var b=[...document.querySelectorAll('button')].find(x=>/مهمان|شروع/.test(x.textContent) && x.offsetParent); if(b) b.click(); }")
            s = await st(pg)
            check(T + 'guest education started', s['mod'] == 'education' and not s['login'] and s['pp'] and len(s['pp']) == len(ids), s)
            order = [x for x in ids if x != 'education'] + ['education'] + [x for x in ids if x != 'education']
            cur = 'education'
            for i, t in enumerate(order):
                await pg.evaluate("(t) => window.APEX_PROFILE.switchTo(t)", t)
                early = (i % 2 == 1)
                if early:
                    await pg.wait_for_timeout(900)   # بستنِ زود (پیش از کاملاً باز شدن)
                    pg = await reopen(ctx, pg); s = await st(pg)
                    check(T + f'#{i} early close while opening {t} → reopen continues in {t}, no login', s['mod'] == t and not s['authOv'] and not s['login'] and not s['shell'], s)
                else:
                    s = await st(pg)
                    check(T + f'#{i} switch {cur} → {t} (guest, no login)', s['mod'] == t and not s['authOv'] and not s['login'] and not s['shell'], s)
                    pg = await reopen(ctx, pg); s = await st(pg)
                    check(T + f'#{i} reopen stays in {t}', s['mod'] == t and not s['authOv'] and not s['login'] and not s['shell'], s)
                check(T + f'#{i} «برنامه‌های من» shows all {len(ids)} apps in {t}', isinstance(s['pp'], list) and len(s['pp']) == len(ids) and all(any(name_of(mods, x) in y for y in s['pp']) for x in ids), s['pp'])
                cur = t
            pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
            await pg.reload(); s = await st(pg)
            check(T + 'reload keeps app', s['mod'] == cur, s)
            await ctx.close()
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
