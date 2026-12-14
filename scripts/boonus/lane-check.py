# lane-check.py "x,z" ... : Boonusklass lane test (roads.js laneAt) on the real map. For every two-way car way of 6 m or more
# near each place: a point a quarter width right of the centre driven along the way must be the right side, the mirror point
# the wrong side; on one-way ways driving against the way is wrong. Prints the share that came out right.
import asyncio, os, sys
from playwright.async_api import async_playwright
JS = r"""async ([x, z]) => {
 const g = window.__game, RD = g.roads, W = g.world;
 g.loadBudget = 400; g.teleport(x + 542000, 6589000 - z);
 for (let k = 0; k < 600; k++) { const c = RD.chunks.get([...RD.chunks.keys()].find(() => true)); if ([...RD.chunks.values()].some(c => c.data && c.surf && Math.abs(c.e0 + 125 - (x + 542000)) < 250 && Math.abs(c.n0 + 125 - (6589000 - z)) < 250)) break; await new Promise(r => setTimeout(r, 200)); }
 await new Promise(r => setTimeout(r, 2000));
 const o = { two: 0, twoOk: 0, one: 0, oneOk: 0, on: 0, bad: [] };
 for (const c of RD.chunks.values()) {
  if (!c.data || !c.surf || Math.abs(c.e0 + 125 - (x + 542000)) > 400 || Math.abs(c.n0 + 125 - (6589000 - z)) > 400) continue;
  for (const w of c.data.w || []) {
   if (w[0] > 3 || w[10] || w[4]) continue;
   const f = w[7], ys = w[9];
   for (let k = 0; k + 3 < f.length; k += 2) {
    const ax = f[k], az = f[k + 1], dx = f[k + 2] - ax, dz = f[k + 3] - az, l = Math.hypot(dx, dz);
    if (l < 8) continue;
    const ux = dx / l, uz = dz / l, mx = ax + dx / 2, mz = az + dz / 2, y = ys ? (ys[k >> 1] + ys[(k >> 1) + 1]) / 2 : undefined;
    if (RD.surface(mx, mz) % 7 === 0) continue; // a point not on the drawn carriageway (junctions moved etc.)
    if (w[3]) {
     const a = RD.laneAt(mx, mz, y, ux, uz), b = RD.laneAt(mx, mz, y, -ux, -uz);
     o.one++; if (a && b && !a.wrong && b.wrong) o.oneOk++; else if (o.bad.length < 12) o.bad.push(['one', Math.round(mx), Math.round(mz), a, b]);
     if (a && a.on) o.on++;
    } else if (w[1] >= 6 && w[2] !== 1) {
     const q = w[1] / 4, rx = mx + uz * -1 * -q, rz = mz + -ux * -1 * -q; // right of the direction: minus the left normal (dz, -dx)
     const Rx = mx - uz * q, Rz = mz + ux * q, Lx = mx + uz * q, Lz = mz - ux * q;
     const a = RD.laneAt(Rx, Rz, y, ux, uz), b = RD.laneAt(Lx, Lz, y, ux, uz);
     o.two++; if (a && b && !a.wrong && b.wrong) o.twoOk++; else if (o.bad.length < 12) o.bad.push(['two', Math.round(mx), Math.round(mz), w[1], a, b]);
     if (a && a.on) o.on++;
    }
   }
  }
 }
 return o;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 320, 'height': 200})
        pg.on('pageerror', lambda e: print('PAGEERROR', str(e)[:300]))
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:5173/') + '?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()")
            await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        for s in sys.argv[1:]:
            x, z = [float(v) for v in s.split(',')]
            r = await pg.evaluate(JS, [x, z])
            print(s, f"two-way {r['twoOk']}/{r['two']}  one-way {r['oneOk']}/{r['one']}  on-road {r['on']}", r['bad'][:6], flush=True)
        st = await pg.evaluate("() => { const B = window.__game.boonus; return { cls: B.cls, km: B.km(), streak: B.streak } }")
        print('boonus state', st)
        await b.close()
asyncio.run(main())
