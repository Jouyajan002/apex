# APEX 2.1.26 — صفحهٔ اصلیِ APEX HOSPITAL روی کمپیوتر مثلِ استور منیجر در یک صفحه جا می‌شود (بدونِ اسکرولِ صفحه)
import asyncio, sys, os, json
_HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(_HERE, 'e2e_2125_hos.py')).read().split('async def run(')[0]
__file__ = os.path.join(_HERE, 'e2e_2125_hos.py')
exec(src)
SIZES = [(1366, 768), (1280, 720), (1920, 1080), (1440, 900), (1536, 864), (1600, 900), (1280, 800)]
MEAS = """() => { var se = document.scrollingElement, vh = innerHeight;
  var cols = [...document.querySelectorAll('.e-dash .dash-col')].map(c => c.getBoundingClientRect());
  var nav = document.querySelector('.e-bnav').getBoundingClientRect().top;
  var cards = [...document.querySelectorAll('.e-dash .dash-col > .card')].map(c => [c.className, Math.round(c.getBoundingClientRect().height)]);
  var clipped = [...document.querySelectorAll('.e-dash .dash-col > .card')].filter(c => c.scrollHeight > c.clientHeight + 2).map(c => c.className);
  var tiny = cards.filter(c => c[1] < 60).map(c => c[0]);
  var qa = document.querySelector('.e-dash .qa'); var qaOk = qa && qa.scrollHeight <= qa.clientHeight + 2 && qa.getBoundingClientRect().bottom <= qa.closest('.card').getBoundingClientRect().bottom + 1;
  var kv = [...document.querySelectorAll('.e-dash .kv')].every(k => k.scrollHeight <= k.clientHeight + 2);
  return [se.scrollHeight <= vh + 1, cols.length === 3 && cols.every(r => r.bottom <= nav + 1), clipped, tiny, !!qaOk, kv, se.scrollHeight, vh]; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for W, Hh in SIZES:
            for guest in (True, False):
                srv = Srv()
                ctx, page, errs = await newctx(b, srv, W, HGUEST)
                await page.set_viewport_size({'width': W, 'height': Hh})
                await page.goto(BASE + '?apex_module=hospital')
                try: await hready(page)
                except Exception: pass
                if not await page.evaluate("() => !!document.querySelector('.e-dash')"):
                    check(f'[{W}x{Hh}] dashboard shown', False); await ctx.close(); continue
                if not guest: await page.evaluate("() => { var b = document.getElementById('e-banner'); if (b) b.innerHTML = ''; }")
                m = await page.evaluate(MEAS)
                T = f'[{W}x{Hh}{" guest banner" if guest else " no banner"}] '
                check(T + 'whole dashboard fits the screen: no page scroll, all three columns above the bottom bar', m[0] and m[1], m)
                check(T + 'no card cut off; quick actions and today/finance figures fully visible', not m[2] and not m[3] and m[4] and m[5], m[2:6])
                if W == 1366 and guest: await page.screenshot(path='/tmp/t2126_hosfit_1366.png')
                await ctx.close()
        # موبایل/تبلت: همان چیدمانِ قبلی (صفحه اسکرول می‌شود، چیزی بریده نمی‌شود)
        for W, Hh in [(390, 844), (1024, 768)]:
            srv = Srv(); ctx, page, errs = await newctx(b, srv, W, HGUEST)
            await page.set_viewport_size({'width': W, 'height': Hh})
            await page.goto(BASE + '?apex_module=hospital'); await hready(page)
            m = await page.evaluate("() => [getComputedStyle(document.querySelector('.e-dash')).overflow, document.scrollingElement.scrollHeight > innerHeight]")
            check(f'[{W}x{Hh}] phones/tablets keep the normal scrolling layout', m == ['visible', True], m)
            await ctx.close()
        await b.close()
    print('\nPASS', len(OK), 'FAIL', len(BAD), BAD)
asyncio.run(main())
