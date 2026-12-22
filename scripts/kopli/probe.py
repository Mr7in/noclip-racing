# What the game has in BLRT's yard, as a raster: python3 scripts/kopli/probe.py OUT.json [x0 z0 x1 z1 step]   (vite on :5173, public/city)
# For every cell: the ground's height (world.ground), 1 where something solid stands within 1 m of a point 1 m over it (world.closest),
# 1 where the harbour raster has water. A course is planned against this, not against the photo (places/bussipark.md).
import asyncio, json, sys
from playwright.async_api import async_playwright
OUT = sys.argv[1]; X0, Z0, X1, Z1, ST = [float(v) for v in sys.argv[2:7]] if len(sys.argv) > 6 else (-5220, -3260, -4500, -2440, 2)
JS = """async ([X0, Z0, X1, Z1, ST]) => {
 const g = window.__game, W = g.world, R = g.roads, out = { x0: X0, z0: Z0, st: ST, nx: 0, nz: 0, h: [], s: [], w: [] };
 const p = g.camera.position.clone();
 for (let cz = Z0 + 250; cz < Z1 + 250; cz += 500) for (let cx = X0 + 250; cx < X1 + 250; cx += 500) {
  const mx = Math.min(cx, X1), mz = Math.min(cz, Z1);
  g.freeze = false; g.teleport(mx + 542000, 6589000 - mz); g.loadBudget = 400;
  const ready = () => { const c = [...R.chunks.values()].filter(c => Math.abs(c.e0 + 125 - mx - 542000) < 500 && Math.abs(c.n0 + 125 - 6589000 + mz) < 500); return c.length && c.every(c => c.group); };
  for (let k = 0; k < 900 && !ready(); k++) await new Promise(r => setTimeout(r, 200));
  await new Promise(r => setTimeout(r, 6000));
 }
 out.nx = Math.round((X1 - X0) / ST) + 1; out.nz = Math.round((Z1 - Z0) / ST) + 1;
 // the chunks unload as the car moves: probe in blocks, the car in each block's middle
 const H = new Float32Array(out.nx * out.nz), S = new Uint8Array(out.nx * out.nz), Wt = new Uint8Array(out.nx * out.nz), B = 300;
 for (let bz = Z0; bz <= Z1; bz += B) for (let bx = X0; bx <= X1; bx += B) {
  const mx = Math.min(bx + B / 2, X1), mz = Math.min(bz + B / 2, Z1);
  g.freeze = false; g.teleport(mx + 542000, 6589000 - mz); g.loadBudget = 400;
  const ready = () => { const c = [...R.chunks.values()].filter(c => Math.abs(c.e0 + 125 - mx - 542000) < 400 && Math.abs(c.n0 + 125 - 6589000 + mz) < 400); return c.length && c.every(c => c.group); };
  for (let k = 0; k < 900 && !ready(); k++) await new Promise(r => setTimeout(r, 200));
  await new Promise(r => setTimeout(r, 4000));
  for (let z = bz; z < bz + B && z <= Z1; z += ST) for (let x = bx; x < bx + B && x <= X1; x += ST) {
   const i = Math.round((z - Z0) / ST) * out.nx + Math.round((x - X0) / ST), y = W.ground(x, z, 1e4);
   H[i] = y; p.set(x, y + 1.0, z); const hit = W.closest(p, 1.0); S[i] = hit ? 1 : 0; Wt[i] = W.harbourWater(x, z) ? 1 : 0;
  }
 }
 out.h = Array.from(H, v => +v.toFixed(2)); out.s = Array.from(S); out.w = Array.from(Wt);
 return out;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 480, 'height': 270}); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        r = await pg.evaluate(JS, [X0, Z0, X1, Z1, ST])
        json.dump(r, open(OUT, 'w')); print('saved', OUT, r['nx'], r['nz'])
        await b.close()
asyncio.run(main())
