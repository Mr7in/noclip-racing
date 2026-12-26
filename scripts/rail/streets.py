# How high the game's own street lies where a line crosses it -> scripts/rail/streets.json: [ x, z, line, street over the rail's head, street's height ]   (26 Dec 2026)
# build.py takes the heights that are more than 0.2 m off and brings the line to them. Run after a change of the streets at a crossing, then build.py, stops.py, and this again: all within 0.2.
import asyncio, json, os
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/../..'
JS = """async (i) => { const g = window.__game, W = g.world, RR = g.railway.R, q = RR.SITES[i], [X, Z, ux, uz, hw, a, b] = q, wait = ms => new Promise(r => setTimeout(r, ms)), out = [];
 g.freeze = false; g.loadBudget = 400; g.teleport(X + 542000, 6589000 - Z); const E = X + 542000, N = 6589000 - Z, ready = () => { const c = [...g.roads.chunks.values()].filter(c => Math.abs(c.e0 + 125 - E) < 160 && Math.abs(c.n0 + 125 - N) < 160); return c.length && c.every(c => c.group) && !W.jobs.length; }; await wait(1200); for (let k = 0; k < 400 && !ready(); k++) await wait(150); g.freeze = true;
 for (const id of q[9]) { const L = RR.LINES.find(l => l.id === id); let D = []; let m = 0, Y = 0; for (let s = a - 14; s < b + 14; s += .5) for (let o = -hw; o <= hw; o += .7) { const x = X + ux * s - uz * o, z = Z + uz * s + ux * o; if (!g.roads.surface(x, z)) continue; let y = null; RR.onLines ? 0 : 0; for (let k = 0; k + 1 < L.n; k++) { const ax = L.P[k * 2], az = L.P[k * 2 + 1]; if (Math.abs(ax - x) > 14 || Math.abs(az - z) > 14) continue; const dx = L.P[k * 2 + 2] - ax, dz = L.P[k * 2 + 3] - az, l = Math.hypot(dx, dz), t = ((x - ax) * dx + (z - az) * dz) / l / l; if (t < 0 || t > 1 || Math.abs((x - ax) * dz - (z - az) * dx) / l > .9) continue; y = L.y[k] + (L.y[k + 1] - L.y[k]) * t; } if (y === null) continue; const h = W.height(x, z) + .065, v = W.roads.driveY(x, z, y + 1.2) ?? h; D.push([v - y, v]); } if (D.length) { D.sort((p, q) => p[0] - q[0]); const M = D[D.length >> 1]; out.push([X + ux * (a + b) / 2 * 0, Z * 0, id, +M[0].toFixed(2), +M[1].toFixed(2), +(D[D.length - 1][0] - D[0][0]).toFixed(2)]); } }
 g.freeze = false; return out.map(o => [X, Z, ...o.slice(2)]); }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 320, 'height': 180}); pg.set_default_timeout(0); await pg.goto(os.environ.get('URL', 'http://127.0.0.1:5173/') + '?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        old = {(r[0], r[1], r[2]) for r in (json.load(open(ROOT + '/scripts/rail/streets.json')) if os.path.exists(ROOT + '/scripts/rail/streets.json') else []) if r[-1] == 'keep'}
        n = await pg.evaluate('() => window.__game.railway.R.SITES.length'); R = []
        for i in range(n): R += await pg.evaluate(JS, i)
        for r in R:
            if abs(r[3]) > .2 or (r[0], r[1], r[2]) in old: r.append('keep')   # (once off, always set by hand: else the next build would forget it)
        json.dump(R, open(ROOT + '/scripts/rail/streets.json', 'w'), separators=(',', ':')); print(len(R), 'off by more than 0.2:', [r for r in R if abs(r[3]) > .2]); await b.close()
asyncio.run(main())
