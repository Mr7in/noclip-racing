# Plays the battery and the chargers in a real browser against the dev server (npx vite --config vite.proxy.config.mjs --port 5173):
#   python3 scripts/charge/play.py OUT_PREFIX [station keys ..]
# drains the battery, charges at three stations, tries a combustion car in a stall, and takes a picture of every key given.
import asyncio, os, sys
from playwright.async_api import async_playwright
P, KEYS = sys.argv[1], [int(k) for k in sys.argv[2:]]
EXE = os.environ.get('CHROME') or '/usr/bin/google-chrome'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=EXE, args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-certificate-errors'])
        pg = await b.new_page(viewport={'width': 1100, 'height': 620})
        pg.on('pageerror', lambda e: print('PAGEERROR', e))
        pg.on('console', lambda m: print('CONSOLE', m.text[:200]) if m.type in ('error', 'warning') and 'charge' in m.text else None)
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:5173/') + '?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        await pg.evaluate("() => window.__game.selectCar('roadster')")
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()")
            await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.evaluate("() => window.__game.setTier(1, 'hand')")
        await pg.wait_for_timeout(3000)
        st = "() => { const g = window.__game, G = g.game; return { car: g.vehicle.spec.id, ev: G.ev, batt: +G.cells[1].lvl.toFixed(3), fuel: +G.cells[0].lvl.toFixed(3), charging: G.charging && G.charging.brand, found: G.found.charge.size, xp: g.xp.total, boost: Math.round(g.xp.boostLeft()), chip: document.getElementById('fuelchip').innerText.replace(/\\n/g, ' '), cls: document.getElementById('fuelchip').className, pop: document.getElementById('pop').innerText } }"
        shot = lambda n: pg.screenshot(path=f'{P}-{n}.jpg', type='jpeg', quality=85)
        put = """([k, i]) => { const g = window.__game, c = g.charge.items.map(q => q.c).find(c => c.k === k), v = g.vehicle, s = c.s[i % c.s.length]; v.place(s[0] - c.ux * 0.4, s[1] - c.uz * 0.4, Math.atan2(c.ux, c.uz)); return c.brand + ' ' + c.kw + ' kW ' + c.s.length + ' stalls' }"""
        print('start', await pg.evaluate(st)); await shot('start')
        ks = await pg.evaluate("() => { const g = window.__game, C = g.charge.items.map(q => q.c), v = g.vehicle.pos, f = t => C.filter(t).sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))[0].k; return [f(c => c.kw >= 150), f(c => c.kw === 22)] }")
        await pg.evaluate("() => { window.__game.game.cells[1].lvl = 0.1 }"); await pg.wait_for_timeout(900)
        print('low', await pg.evaluate(st)); await shot('low')
        for n, k in enumerate(ks + KEYS):
            await pg.evaluate("() => { const G = window.__game.game; G.cells[1].lvl = 0.3; G.plugDone = null }")
            # wait off the stall until the ground and the station are there, then drive in
            await pg.evaluate("k => { const g = window.__game, c = g.charge.items.map(q => q.c).find(c => c.k === k); g.vehicle.place(c.x - c.ux * 12, c.z - c.uz * 12, Math.atan2(c.ux, c.uz)) }", k)
            for i in range(60):
                await pg.wait_for_timeout(1000)
                if await pg.evaluate("k => { const g = window.__game, W = g.world; return g.charge.items.find(q => q.c.k === k).state === 2 && !W.jobs.length && !W.making.size }", k) and i > 5: break
            print(await pg.evaluate(put, [k, 0])); await pg.evaluate("() => { window.__game.orbit.yaw = 2.5 }")
            await pg.wait_for_timeout(2500); print('  in', await pg.evaluate(st)); await shot('s%d' % n)
            if n < 2:
                await pg.wait_for_function("() => window.__game.game.cells[1].lvl >= 1", timeout=90000); await pg.wait_for_timeout(500); print('  full', await pg.evaluate(st)); await shot('full%d' % n)
        # a combustion car keeps its own tank and finds nothing to do here
        await pg.evaluate("() => window.__game.selectCar('rally')"); await pg.wait_for_timeout(2500)
        await pg.evaluate("() => { window.__game.game.cells[0].lvl = 0.5 }"); await pg.wait_for_timeout(2500)
        print('combustion car', await pg.evaluate(st)); await shot('fuelcar')
        await b.close()
asyncio.run(main())
