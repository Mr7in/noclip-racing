# The drive-through washes in a real browser (dev server: npx vite --config vite.proxy.config.mjs --port 5173):
#   python3 scripts/wash/thru.py OUT_PREFIX [key ...]      rolls the car into each hall (default: Kristiine and the nearest plain hall)
# and takes a picture every 1.5 s of the wash, so the whole show can be looked at. Prints page errors.
import asyncio, os, sys
from playwright.async_api import async_playwright
P = sys.argv[1]; KEYS = [int(k) for k in sys.argv[2:]]
W, H = [int(x) for x in os.environ.get('SIZE', '1100x620').split('x')]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': W, 'height': H})
        pg.on('pageerror', lambda e: print('PAGEERROR', e))
        pg.on('console', lambda m: print('CONSOLE', m.text[:300]) if m.type == 'error' else None)
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:5173/') + '?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()")
            await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.evaluate("(t) => window.__game.setTier(t, 'hand')", int(os.environ.get('TIER', '3')))
        keys = KEYS or await pg.evaluate("() => { const W = window.__game.wash.items.map(i => i.w).filter(w => w.t === 0); const near = (x, z) => W.slice().sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); return [near(-882, 1042)[0].k, near(-882, 1042).filter(w => w.cut && w.thru)[0].k] }")
        go = """([k, back, sp]) => { const g = window.__game, w = g.wash.items.map(i => i.w).find(w => w.k === k), v = g.vehicle; g.wash.done = null; const d = g.dirt; d.lvl = 0.85; d.col = [0.2, 0.15, 0.09]; d.push();
            const yaw = Math.atan2(w.ux, w.uz); g.goTo ? 0 : 0; v.place(w.x - w.ux * (w.l / 2 + back), w.z - w.uz * (w.l / 2 + back), yaw); v.vel.set(Math.sin(yaw) * sp, 0, Math.cos(yaw) * sp); return w.n + ' t' + w.t + ' thru' + w.thru + ' l' + w.l + ' bays' + w.bays }"""
        for k in keys:
            # stand off first so the hall and the street get built, then roll in
            print(k, await pg.evaluate(go, [k, 14, 0]))
            await pg.wait_for_timeout(int(os.environ.get('SETTLE', '12000')))
            await pg.screenshot(path=f'{P}-{k}-a.jpg', type='jpeg', quality=82)
            await pg.evaluate(go, [k, 5, 3])
            try: await pg.wait_for_function("() => window.__game.wash.seq", timeout=40000)
            except Exception as e: print('  did not start'); continue
            for n in range(40):
                await pg.wait_for_timeout(1500)
                await pg.screenshot(path=f'{P}-{k}-{n:02d}.jpg', type='jpeg', quality=82)
                if not await pg.evaluate("() => !!window.__game.wash.seq"): break
            await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{P}-{k}-z.jpg', type='jpeg', quality=82)
            print('  shots', n + 1, await pg.evaluate("() => +window.__game.dirt.lvl.toFixed(3)"))
        await b.close()
asyncio.run(main())
