# Plays the washes in a real browser against the dev server (npx vite --config vite.proxy.config.mjs --port 5173):
#   python3 scripts/wash/play.py OUT_PREFIX            pictures of a dirty car, a drive-through, a self-service and a hand wash
# and prints what the game says happened (dirt before and after, the washes found, XP).
import asyncio, os, sys
from playwright.async_api import async_playwright
P = sys.argv[1]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1100, 'height': 620})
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
        st = "() => { const g = window.__game, d = g.dirt; return { lvl: +d.lvl.toFixed(3), left: +d.left().toFixed(2), seq: !!g.wash.seq, gun: !!g.wash.gun, found: g.game.found.wash.size, xp: g.xp.total, shine: Math.round(g.xp.shineLeft()), pos: [Math.round(g.vehicle.pos.x), Math.round(g.vehicle.pos.z)], kmh: Math.round(g.vehicle.speed * 3.6) } }"
        shot = lambda n: pg.screenshot(path=f'{P}-{n}.jpg', type='jpeg', quality=85)
        wait = lambda cond, n=60: (pg.wait_for_function(cond, timeout=n * 1000))
        # 1. dirt: three levels and tones on the car where it stands
        for n, (lvl, col) in enumerate([(0.35, [0.3, 0.29, 0.27]), (0.75, [0.2, 0.15, 0.09]), (1.0, [0.5, 0.42, 0.29])]):
            await pg.evaluate("([l, c]) => { const d = window.__game.dirt; d.lvl = l; d.col = c; d.push(); window.__game.orbit.yaw = 2.3; }", [lvl, col])
            await pg.wait_for_timeout(1500); await shot('dirt%d' % n)
        # 2. the drive-through at Kristiine: put the car in front of the door, roll in
        go = """([k, back, sp]) => { const g = window.__game, w = g.wash.items.map(i => i.w).find(w => w.k === k), v = g.vehicle; g.wash.done = null;
            const yaw = Math.atan2(w.ux, w.uz); v.place(w.x - w.ux * (w.l / 2 + back), w.z - w.uz * (w.l / 2 + back), yaw); v.vel.set(Math.sin(yaw) * sp, 0, Math.cos(yaw) * sp); window.__game.orbit.yaw = 0; return w.n + ' t' + w.t + ' thru' + w.thru }"""
        ks = await pg.evaluate("() => { const W = window.__game.wash.items.map(i => i.w); const near = (x, z, t) => W.filter(w => w.t === t).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0].k; return [near(-882, 1042, 0), near(-2542, 1748, 1), near(-3408, 3057, 2), W.filter(w => w.t === 0 && !w.thru)[0].k] }")
        print('before', await pg.evaluate(st))
        print('drive-through', await pg.evaluate(go, [ks[0], 5, 3]))
        await wait("() => window.__game.wash.seq", 30); await pg.wait_for_timeout(2500); await shot('thru0'); print(' in', await pg.evaluate(st))
        await pg.wait_for_timeout(2500); await shot('thru1')
        await wait("() => !window.__game.wash.seq", 60); await pg.wait_for_timeout(1200); await shot('thru2'); print(' out', await pg.evaluate(st))
        # 3. self-service: stop in a bay, aim the gun over the car
        await pg.evaluate("() => { const d = window.__game.dirt; d.lvl = 0.9; d.col = [0.2, 0.15, 0.09]; d.push(); }")
        print('self-service', await pg.evaluate("([k]) => { const g = window.__game, w = g.wash.items.map(i => i.w).find(w => w.k === k), v = g.vehicle; g.wash.done = null; const c = -w.w / 2 + 0.5 * w.w / w.bays; v.place(w.x - w.uz * c, w.z + w.ux * c, Math.atan2(w.ux, w.uz)); return w.n }", [ks[1]]))
        await wait("() => window.__game.wash.gun", 40); await pg.wait_for_timeout(800); await shot('gun0'); print(' gun', await pg.evaluate(st))
        for k in range(40):
            x = 250 + (k % 8) * 85; y = 250 + (k // 8) * 45
            await pg.mouse.move(x, y, steps=6); await pg.wait_for_timeout(260)
            if k == 20: await shot('gun1')
        print(' mid', await pg.evaluate(st)); await shot('gun2')
        await pg.keyboard.down('ArrowUp'); await pg.wait_for_timeout(1500); await pg.keyboard.up('ArrowUp'); await pg.wait_for_timeout(800)
        print(' left', await pg.evaluate(st))
        # 4. a hand wash
        await pg.evaluate("() => { const d = window.__game.dirt; d.lvl = 0.6; d.push(); }")
        print('hand', await pg.evaluate("([k]) => { const g = window.__game, w = g.wash.items.map(i => i.w).find(w => w.k === k), v = g.vehicle; g.wash.done = null; v.place(w.x, w.z, Math.atan2(w.ux, w.uz)); return w.n }", [ks[2]]))
        await wait("() => window.__game.wash.seq", 40); await pg.wait_for_timeout(900); await shot('hand0')
        await wait("() => !window.__game.wash.seq", 30); await pg.wait_for_timeout(600); print(' done', await pg.evaluate(st)); await shot('hand1')
        # 5. a wash with the far end shut: in, washed, backed out
        await pg.evaluate("() => { const d = window.__game.dirt; d.lvl = 0.5; d.push(); }")
        print('back-out', await pg.evaluate(go, [ks[3], 5, 3]))
        await wait("() => window.__game.wash.seq", 40); await wait("() => window.__game.wash.seq && window.__game.wash.seq.phase === 1", 40); await shot('back0')
        await wait("() => !window.__game.wash.seq", 60); await pg.wait_for_timeout(1000); await shot('back1'); print(' out', await pg.evaluate(st))
        await b.close()
asyncio.run(main())
