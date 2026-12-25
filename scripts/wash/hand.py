# The hand wash's invisible crew (src/wash-hand.js), frame by frame: the show's clock is stopped and stepped to each time, so the
# slow software renderer shows what a real one draws (URL: a dev server or a build behind scripts/perf/serve.mjs dev page):
#   python3 scripts/wash/hand.py OUT_PREFIX [key] [car]        (SIZE=844x390, TIMES=0.3,1.1,...; key 0: the one by Diamond)
import asyncio, os, sys
from playwright.async_api import async_playwright
P = sys.argv[1]; KEY = int(sys.argv[2]) if len(sys.argv) > 2 else 0; CAR = sys.argv[3] if len(sys.argv) > 3 else ''
W, H = [int(x) for x in os.environ.get('SIZE', '1100x620').split('x')]
TIMES = [float(x) for x in os.environ.get('TIMES', '0.28,1.05,1.75,2.6,3.6,4.4,5.2,6.0,6.75,7.3,8.0').split(',')]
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
        await pg.evaluate("(t) => window.__game.setTier(t, 'hand')", int(os.environ.get('TIER', '1')))
        go = """([k, hold]) => { const g = window.__game, W = g.wash.items.map(i => i.w).filter(w => w.t === 2), w = k ? W.find(w => w.k === k) : W.sort((a, b) => Math.hypot(a.x + 3408, a.z - 3057) - Math.hypot(b.x + 3408, b.z - 3057))[0], v = g.vehicle, d = g.dirt;
            d.lvl = 0.9; d.col = [0.2, 0.15, 0.09]; d.push(); g.wash.done = hold ? w : null; v.place(w.x, w.z, Math.atan2(w.ux, w.uz)); return [w.k, w.n, d.id, W.map(q => q.k)] }"""
        print(await pg.evaluate(go, [KEY, True])); await pg.wait_for_timeout(int(os.environ.get('SETTLE', '15000')))
        # hold the show's clock: step() runs only by __adv
        print(await pg.evaluate(go, [KEY, False]))
        await pg.wait_for_function("() => window.__game.wash.seq && window.__game.wash.seq.show", timeout=90000)
        await pg.evaluate("""() => { const S = window.__game.wash.seq, c = S.show, step = c.step.bind(c); S.dur = 1e9; let st = 0; c.step = () => { c.place(); return st }; window.__adv = to => { while (c.t < to) st = step(1 / 60, 1); }; window.__fin = () => { S.dur = 0 } }""")
        print(await pg.evaluate("() => { const c = window.__game.wash.seq.show; const g = window.__game, d = g.dirt, r = d.car.root, b = d.car.body; r.updateMatrixWorld(true); const e = r.matrixWorld.elements, f = b.matrixWorld.elements; return { far: c.far, sx: c.sx, sz: c.sz, root: e[13], body: f[13], scale: Math.hypot(e[4], e[5], e[6]), ground: g.world.ground(g.vehicle.pos.x, g.vehicle.pos.z, g.vehicle.pos.y + 1), box: [d.box.min.y, d.box.max.y], roof: d.roofAt(0) } }"))
        for t in TIMES:
            await pg.evaluate("t => window.__adv(t)", t); await pg.wait_for_timeout(int(os.environ.get('FRAME', '1500')))
            await pg.screenshot(path=f'{P}-{t:.2f}.jpg', type='jpeg', quality=85)
        await pg.evaluate("() => window.__fin()"); await pg.wait_for_function("() => !window.__game.wash.seq", timeout=30000); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f'{P}-end.jpg', type='jpeg', quality=85)
        print(await pg.evaluate("() => ({ lvl: window.__game.dirt.lvl, foamFree: window.__game.dirt.foamFree, crew: window.__game.wash.lastRig.group.visible, hud: document.body.className })"))
        await b.close()
asyncio.run(main())
