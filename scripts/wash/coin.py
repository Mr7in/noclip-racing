# Plays Mündipesu (the coin wash, src/coinwash.js) in a real browser against the dev server
# (npx vite --config vite.proxy.config.mjs --port 5173):
#   python3 scripts/wash/coin.py OUT_PREFIX [WIDTH HEIGHT]
# Pictures: the coin in, foam going on, the rinse half done, wax, the result. Prints the game's own numbers at each step.
# The software renderer is slow, so the clock is given more seconds than a coin buys (the rules are tested in scripts/wash-test.mjs).
import asyncio, os, sys
from playwright.async_api import async_playwright
P = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 1100; H = int(sys.argv[3]) if len(sys.argv) > 3 else 620
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': W, 'height': H}, has_touch=W < 700)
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
        await pg.evaluate("() => window.__game.setTier(1, 'hand')")
        st = "() => { const g = window.__game, G = g.wash.gun, K = G && G.game, d = g.dirt; return K ? { t: +K.time.toFixed(1), prog: K.prog, score: Math.round(K.score), mult: K.mult, clean: +K.clean.toFixed(2), soak: +K.soak.toFixed(2), wax: +K.waxed.toFixed(2), ok: K.ok.map(Number).join(''), next: K.next } : { gun: false, lvl: +d.lvl.toFixed(2), gloss: Math.round(d.gloss), coin: g.game.coin, shine: Math.round(g.xp.shineLeft()), k: g.xp.shineK, pop: document.querySelector('#pop') ? document.querySelector('#pop').textContent : '' } }"
        shot = lambda n: pg.screenshot(path=f'{P}-{n}.jpg', type='jpeg', quality=85)
        k = await pg.evaluate("() => { const W = window.__game.wash.items.map(i => i.w); return W.filter(w => w.t === 1).sort((a, b) => Math.hypot(a.x + 2542, a.z - 1748) - Math.hypot(b.x + 2542, b.z - 1748))[0].k }")
        await pg.evaluate("() => { const d = window.__game.dirt; d.lvl = 0.9; d.col = [0.2, 0.15, 0.09]; d.push(); }")
        print('bay', await pg.evaluate("([k]) => { const g = window.__game, w = g.wash.items.map(i => i.w).find(w => w.k === k), v = g.vehicle; g.wash.done = null; const c = -w.w / 2 + 0.5 * w.w / w.bays; v.place(w.x - w.uz * c, w.z + w.ux * c, Math.atan2(w.ux, w.uz)); return w.n }", [k]))
        await pg.wait_for_function("() => window.__game.wash.gun", timeout=40000); await pg.wait_for_timeout(500); await shot('0coin')
        await pg.wait_for_function("() => window.__game.wash.gun.intro <= 0", timeout=20000)
        await pg.evaluate("() => { window.__game.wash.gun.game.time = 600 }")
        async def sweep(n, turn):
            # the jet in rows over the car as it stands in the picture; then the view is turned with the steering
            for side in range(3):
                for row in range(3):
                    y = H * (0.42 + 0.11 * row)
                    xs = [W * (0.22 + 0.56 * i / 11) for i in range(12)]
                    for x in (xs if row % 2 == 0 else xs[::-1]):
                        await pg.mouse.move(x, y, steps=3); await pg.wait_for_timeout(n)
                await pg.keyboard.down('ArrowLeft'); await pg.wait_for_timeout(turn); await pg.keyboard.up('ArrowLeft')
        await sweep(160, 1250); print('foam', await pg.evaluate(st)); await pg.mouse.move(W * 0.5, H * 0.5); await pg.wait_for_timeout(300); await shot('1foam')
        if os.environ.get('QUICK'): await b.close(); return
        await pg.keyboard.press('Digit2'); await pg.mouse.move(W * 0.4, H * 0.5, steps=4); await pg.wait_for_timeout(1500); await pg.mouse.move(W * 0.55, H * 0.5, steps=8); await pg.wait_for_timeout(900); await shot('2rinse'); print('rinse', await pg.evaluate(st))
        for i in range(4):
            await sweep(260, 1250); s = await pg.evaluate(st); print(' rinse pass', i, s)
            if s['ok'] == '1111111': break
        await shot('3clean')
        await pg.click('#coinhud .prog button:nth-child(3)'); await pg.wait_for_timeout(200)
        await pg.mouse.move(W * 0.3, H * 0.45, steps=3); await pg.wait_for_timeout(700); await pg.mouse.move(W * 0.6, H * 0.5, steps=6); await pg.wait_for_timeout(700); print('wax', await pg.evaluate(st)); await shot('4wax')
        await pg.wait_for_timeout(1500)
        if await pg.evaluate("() => !!window.__game.wash.gun"):
            await pg.keyboard.down('ArrowUp'); await pg.wait_for_timeout(1500); await pg.keyboard.up('ArrowUp')
        await pg.wait_for_function("() => !window.__game.wash.gun", timeout=30000); await pg.wait_for_timeout(900); await shot('5result')
        await pg.evaluate("() => { window.__game.vehicle.place(window.__game.vehicle.pos.x + 30, window.__game.vehicle.pos.z + 30, 0.6); window.__game.orbit.yaw = 2.2 }"); await pg.wait_for_timeout(2500); await shot('6gloss'); print('result', await pg.evaluate(st))
        await b.close()
asyncio.run(main())
