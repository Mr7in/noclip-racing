# Every drive-through's doors, looked at and probed (dev server: npx vite --config vite.proxy.config.mjs --port 5173):
#   python3 scripts/wash/doors.py OUT_DIR [key ...]
# For each hall and each open end: the car is put 9 m outside the door, nose to it, a picture is taken (OUT_DIR/<n>-<key>-in.jpg,
# -out.jpg) and the way to the door is probed: the nearest solid thing to the lane's middle line over the last 12 m (`gap`,
# metres; under 1.2 a car does not pass), the greatest step in the ground (`step`) and how far the ground at the door is from
# the hall's floor (`sill`). Prints one line an end; the worst are the ones to look at. doors.json holds the numbers.
import asyncio, os, sys, json
from playwright.async_api import async_playwright
OUT = sys.argv[1]; KEYS = [int(k) for k in sys.argv[2:]]; os.makedirs(OUT, exist_ok=True)
PROBE = """([k, e]) => { const g = window.__game, W = g.world, it = g.wash.items.find(i => i.w.k === k), w = it.w, HL = w.l / 2, T = window.__T || (window.__T = new g.vehicle.pos.constructor());
  const lanes = []; for (let i = 0; i < w.bays; i++) lanes.push(-w.w / 2 + (i + 0.5) * w.w / w.bays);
  let gap = 9, at = null, step = 0, prev = null, sill = 0;
  for (const c of lanes) { prev = null; for (let d = 12; d >= -1; d -= 0.5) { const a = e * (HL + d), x = w.x + w.ux * a - w.uz * c, z = w.z + w.uz * a + w.ux * c, y = W.ground(x, z, (it.y0 || W.height(x, z)) + 1.5);
      if (prev !== null) step = Math.max(step, Math.abs(y - prev)); prev = y; if (d === 0.5) sill = Math.max(sill, Math.abs(y - (it.y0 - 0.07)));
      for (const h of [0.45, 1.1]) { T.set(x, y + h, z); const r = W.closest(T, 2.2); if (r && r.distance < gap) { gap = r.distance; at = [d, +(r.point.y - y).toFixed(2)]; } } } }
  return { gap: +gap.toFixed(2), at, step: +step.toFixed(2), sill: +sill.toFixed(2), built: it.state } }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 900, 'height': 506})
        pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:5173/') + '?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()")
            await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.evaluate("() => { window.__game.setTier(3, 'hand'); const s = document.createElement('style'); s.textContent = '#hud{display:none !important}'; document.head.appendChild(s); }")
        W = await pg.evaluate("() => window.__game.wash.items.map(i => i.w).filter(w => w.t === 0).map(w => ({ k: w.k, n: w.n, ch: w.ch, thru: w.thru, l: w.l, x: w.x, z: w.z }))")
        if KEYS: W = [w for w in W if w['k'] in KEYS]
        res = []
        go = """([k, e]) => { const g = window.__game, w = g.wash.items.map(i => i.w).find(w => w.k === k), v = g.vehicle, d = w.l / 2 + 9; g.wash.done = w;
            const yaw = Math.atan2(-e * w.ux, -e * w.uz); const c = -w.w / 2 + 0.5 * w.w / w.bays; v.place(w.x + e * w.ux * d - w.uz * c, w.z + e * w.uz * d + w.ux * c, yaw); v.vel.set(0, 0, 0); g.orbit.yaw = 0; g.orbit.pitch = 0; }"""
        for n, w in enumerate(W):
            for e, tag in ([(-1, 'in'), (1, 'out')] if w['thru'] else [(-1, 'in')]):
                await pg.evaluate(go, [w['k'], e])
                for i in range(40):
                    await pg.wait_for_timeout(1000)
                    if i > 6 and await pg.evaluate("([k]) => { const g = window.__game, it = g.wash.items.find(i => i.w.k === k); return it.state === 2 && !g.spawning }", [w['k']]): break
                await pg.evaluate(go, [w['k'], e]); await pg.wait_for_timeout(2500)
                await pg.screenshot(path=f"{OUT}/{n:02d}-{w['k']}-{tag}.jpg", type='jpeg', quality=80)
                r = await pg.evaluate(PROBE, [w['k'], e]); r.update(k=w['k'], n=w['n'], end=tag, x=round(w['x']), z=round(w['z']), idx=n); res.append(r)
                print(n, w['k'], w['n'][:24], tag, r, flush=True)
        json.dump(res, open(OUT + '/doors.json', 'w'), indent=0)
        await b.close()
asyncio.run(main())
