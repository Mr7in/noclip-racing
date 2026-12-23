# Drives at the concert's solids at full speed from every side and says how far in the car's middle gets (src/concert.js).
#   npx vite --port 5173      python3 scripts/concert/drive.py
import asyncio, json, sys, math
from playwright.async_api import async_playwright
JS = """async ([s0, m0, s1, m1, v, lift]) => {
 const g = window.__game, T = window.__tr, C = T.concert, W = T.world, sleep = ms => new Promise(r => setTimeout(r, ms));
 const O = [3755.5, -924], D = [-.383, .924], N = [.924, .383], P = (s, m) => [O[0] + D[0]*s + N[0]*m, O[1] + D[1]*s + N[1]*m];
 const [x0, z0] = P(s0, m0), [x1, z1] = P(s1, m1), L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, yaw = Math.atan2(ux, uz);
 g.freeze = true; await sleep(400); const c = g.vehicle; c.place(x0, z0, yaw); if (lift) c.pos.y += lift; c.vel.set(ux * v / 3.6, 0, uz * v / 3.6);
 const path = [], zero = { throttle: 1, brake: 0, steer: 0, handbrake: 0, nitro: 0, clutch: 0 }; let far = 0, inside = 0;
 for (let k = 0; k < 240; k++) { c.update(1 / 60, zero); const dx = c.pos.x - O[0], dz = c.pos.z - O[1], s = dx * D[0] + dz * D[1], m = dx * N[0] + dz * N[1], f = (c.pos.x - x0) * ux + (c.pos.z - z0) * uz; far = Math.max(far, f); if (Math.abs(s) < 13.9 && m > 23.6 && m < 38.4) inside++; if (k % 24 === 0) path.push([+s.toFixed(1), +m.toFixed(1), +(c.pos.y - C.y0).toFixed(1)]); }
 g.freeze = false; return { inside, went: +far.toFixed(1), of: +L.toFixed(1), path }; }"""
RUNS = [('front 60', 0, 56, 0, 20, 60, 0), ('front 200', 8, 70, 8, 20, 200, 0), ('flat 400', 6, 72, 6, 10, 400, 0), ('left side 100', -48, 30, 0, 30, 100, 0), ('right side 200', 58, 31, 0, 31, 200, 0), ('behind, into its back', 0, 21.6, 0, 40, 40, 0), ('down the slope 300', 8, 185, 8, 15, 300, 0),
  ('beside screen 100', 21.6, 58, 21.6, 25, 100, 0), ('square screen 120', 39, 66, 39, 30, 120, 0), ('square screen, its side', 58, 47, 20, 47, 100, 0), ('mixer 120', 0, 62, 0, 95, 120, 0), ('delay tower 100', 33, 140, 33, 100, 100, 0)] + [(f'flying in at {h} m, {v}', 5, 60, 5, 5, v, h) for h in (5, 7, 10) for v in (100, 160, 250)] + [(f'off the stand, {h} m up', 3, 14, 3, 60, v, h) for h in (4, 7, 11) for v in (70, 160)]
# what must hold: the car's middle never inside the stage ( |s| < 14, m 23.5 .. 38.5 )
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 640, 'height': 360}); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(300):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.evaluate("async () => { const g = window.__game, C = window.__tr.concert; g.setTier(4, 'hand'); g.vehicle.place(3801.7, -904.8, -1.96); g.loadBudget = 400; for (let k = 0; k < 60 && !(C.state >= 2 && C.cars && g.vehicle.sim); k++) await new Promise(r => setTimeout(r, 2000)); await new Promise(r => setTimeout(r, 8000)); }")
        for n, *a in RUNS: r = await pg.evaluate(JS, a); print(f"{n:24s} {'INSIDE ' + str(r['inside']) if r['inside'] else 'ok':10s} went {r['went']:5.1f} of {r['of']:5.1f}  ", ' '.join(f'{s:.0f},{m:.0f},{y:.1f}' for s, m, y in r['path']), flush=True)
        await b.close()
asyncio.run(main())
