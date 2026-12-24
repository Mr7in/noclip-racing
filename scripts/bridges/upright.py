# upright.py "x,z[,radius]" ... : drawn road surfaces that stand up. Every triangle of the street meshes of the place whose material is a surface to drive or
# walk on (asphalt, paving, walk, parking, paint ...) and that is steeper than 31 degrees (a 60 % slope) is counted: m2 by material and build step
# (the page runs with __dbg, so roads.js tags its steps). A road, a pavement or a painted line never stands like that: it is asphalt up a wall's face.
import asyncio, os, sys, json
from playwright.async_api import async_playwright
FLAT = os.environ.get('FLAT', 'asphalt,asphalt2,paving,walk,parking,mark,markY,verge,gravel,setts,concrete,tram,patch,cycle,red').split(',')
JS = r"""async ([x, z, R, FLAT, ALL]) => {
 const g = window.__game, RD = g.roads;
 g.loadBudget = 400; g.freeze = false; g.teleport(x + 542000, 6589000 - z);
 const E = x + 542000, N = 6589000 - z;
 const need = () => [...RD.chunks.values()].filter(c => Math.abs(c.e0 + 125 - E) < R + 125 && Math.abs(c.n0 + 125 - N) < R + 125);
 for (let k = 0; k < 1500; k++) { const c = need(); if (c.length && c.every(c => c.group)) break; await new Promise(r => setTimeout(r, 200)); }
 await new Promise(r => setTimeout(r, 4000)); g.freeze = true;
 const name = new Map(Object.entries(RD.mats).map(([k, m]) => [m, k]));
 const out = {}, at = {}; let total = 0;
 for (const c of need()) c.group.traverse(o => {
  if (!o.isMesh || !o.geometry || !o.geometry.index || Array.isArray(o.material)) return; const nm = name.get(o.material); if (!nm || (!ALL && !FLAT.includes(nm))) return;
  o.updateMatrixWorld(true); const e = o.matrixWorld.elements, P = o.geometry.attributes.position.array, I = o.geometry.index.array, tg = o.userData.tg || [];
  const ox = e[12], oy = e[13], oz = e[14]; let ti = 0, tag = '?';
  for (let k = 0; k + 2 < I.length; k += 3) { while (ti < tg.length && tg[ti][0] <= k) tag = tg[ti++][1];
   const a = I[k] * 3, b = I[k + 1] * 3, d = I[k + 2] * 3;
   const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2];
   const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l2 = nx * nx + ny * ny + nz * nz;
   if (l2 < 1e-10 || ny * ny >= 0.735 * l2) continue;
   const cx = (P[a] + P[b] + P[d]) / 3 + ox, cz = (P[a + 2] + P[b + 2] + P[d + 2]) / 3 + oz; if (Math.abs(cx - x) > R || Math.abs(cz - z) > R) continue;
   if (Math.max(P[a + 1], P[b + 1], P[d + 1]) - Math.min(P[a + 1], P[b + 1], P[d + 1]) < 0.3) continue;
   const A = Math.sqrt(l2) / 2, key = nm + ' ' + String(tag).replace(/\d+$/, m => m.length > 2 ? '#' : m); out[key] = (out[key] || 0) + A; total += A;
   if (!at[key] || A > at[key][3]) at[key] = [Math.round(cx), +(P[a + 1] + oy).toFixed(1), Math.round(cz), +A.toFixed(2)];
  } });
 return { total: +total.toFixed(1), by: Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => [k, +v.toFixed(1), at[k].slice(0, 3)]) };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 320, 'height': 200})
        pg.on('pageerror', lambda e: print('PAGEERROR', str(e)[:300]))
        await pg.add_init_script("window.__dbg = 1")
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:5173/') + '?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()")
            await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        out = os.environ.get('OUT', '.cache/upright.json'); res = json.load(open(out)) if os.path.exists(out) and os.environ.get('KEEP') else {}
        for s in sys.argv[1:]:
            a = [float(v) for v in s.split(',')]
            try: r = await pg.evaluate(JS, [a[0], a[1], a[2] if len(a) > 2 else 200, FLAT, 1 if os.environ.get('ALL') else 0])
            except Exception as e: print(s, 'FAILED', str(e)[:200], flush=True); continue
            res[s] = r; print(s, 'upright m2', r['total'], flush=True)
            if not os.environ.get('QUIET'):
                for q in r['by']: print('   ', q)
            json.dump(res, open(out, 'w'))
        await b.close()
asyncio.run(main())
