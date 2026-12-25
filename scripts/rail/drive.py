# The railway with the game's own physics, without drawing: every level crossing a street has with a running line (both ways, 50 km/h), Suur-Sõjamäe under the
# terminal, a slow drive over the bank, and a car left on the rails before a train.   URL=http://127.0.0.1:5173/ python3 scripts/rail/drive.py
import asyncio, json, os
from playwright.async_api import async_playwright
JS = """async () => {
 const G = window.__game, v = G.vehicle, W = G.world, R = G.railway.R, wait = ms => new Promise(r => setTimeout(r, ms)), DT = 1 / 60, out = { x: [], bad: [] };
 const at = async (x, z) => { G.freeze = false; G.teleport(x + 542000, 6589000 - z); G.loadBudget = 400; const E = x + 542000, N = 6589000 - z; const ok = () => { const c = [...G.roads.chunks.values()].filter(c => Math.abs(c.e0 + 125 - E) < 260 && Math.abs(c.n0 + 125 - N) < 260); return c.length && c.every(c => c.group); }; for (let k = 0; k < 400 && !ok(); k++) await wait(150); await wait(600); G.freeze = true; };
 const go = (x0, z0, x1, z1, kmh, y) => { const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, V = kmh / 3.6, yaw = Math.atan2(ux, uz); v.place(x0, z0, yaw, y); v.vel.set(ux * V, 0, uz * V); v.impact = 0; const c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true }; let t = 0, imp = 0, dy = 0, py = null, vy = 0; for (; t < l / V * 1.8; t += DT) { const s = (v.pos.x - x0) * ux + (v.pos.z - z0) * uz; if (s > l) break; const o = (v.pos.x - x0) * uz - (v.pos.z - z0) * ux, e = yaw - Math.atan2(o, 12) ; const d = Math.atan2(Math.sin(e - v.yaw), Math.cos(e - v.yaw)); c.steer = Math.max(-1, Math.min(1, d * 2)); c.throttle = Math.hypot(v.vel.x, v.vel.z) < V ? 0.6 : 0; v.update(DT, c); imp = Math.max(imp, v.impact || 0); v.impact = 0; if (t > 0.6) { vy = Math.max(vy, v.vel.y); } }
  return { done: (v.pos.x - x0) * ux + (v.pos.z - z0) * uz > l - 1, imp: +imp.toFixed(2), up: +vy.toFixed(1), y: +v.pos.y.toFixed(1), t: +t.toFixed(1) }; };
 // the street's own direction at a crossing: the nearest carriageway piece
 const seen = [];
 for (const [x, z] of R.CROSSINGS) { if (seen.some(q => Math.hypot(q[0] - x, q[1] - z) < 30)) continue; seen.push([x, z]); await at(x, z);
  let L = null, best = 9; for (const c of G.roads.chunks.values()) for (const w of (c.d && c.d.w) || (c.data && c.data.w) || []) { if (w[0] > 3) continue; const g = w[7]; for (let k = 0; k + 3 < g.length; k += 2) { const dx = g[k + 2] - g[k], dz = g[k + 3] - g[k + 1], l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - g[k]) * dx + (z - g[k + 1]) * dz) / l2)), d = Math.hypot(x - g[k] - dx * t, z - g[k + 1] - dz * t); if (d < best) { best = d; L = [dx / Math.sqrt(l2), dz / Math.sqrt(l2)]; } } }
  if (!L) { const near = []; R.LINES[0]; let a = null; for (const l of R.LINES) for (let i = 0; i + 1 < l.n; i++) { const d = Math.hypot(l.P[i * 2] - x, l.P[i * 2 + 1] - z); if (!a || d < a[0]) a = [d, l.P[i * 2 + 2] - l.P[i * 2], l.P[i * 2 + 3] - l.P[i * 2 + 1]]; } const q = Math.hypot(a[1], a[2]); L = [-a[2] / q, a[1] / q]; }
  for (const s of [1, -1]) { const r = go(x - L[0] * 22 * s, z - L[1] * 22 * s, x + L[0] * 22 * s, z + L[1] * 22 * s, 50); out.x.push([Math.round(x), Math.round(z), r]); if (!r.done || r.imp > 0.3 || r.up > 2.5) out.bad.push([Math.round(x), Math.round(z), s, r]); } }
 await at(3290, 1481); await wait(6000); out.linda = G.linda.state; G.freeze = false; for (let k = 0; k < 300 && G.linda.state !== 2; k++) await wait(200); G.freeze = true; out.lindaState = G.linda.state;
 out.street = [go(3180, 1480, 3400, 1480, 60), go(3400, 1486, 3180, 1486, 60)]; out.platform = go(3340, 1432.5, 3420, 1432.0, 25, 45.5);
 await at(2250, 1500); { const L = R.LINES.find(l => l.id === 'ei'); let i = 0; while (i < L.n && Math.hypot(L.P[i * 2] - 2250, L.P[i * 2 + 1] - 1478) > 14) i++; const x = L.P[i * 2], z = L.P[i * 2 + 1], h = Math.hypot(L.P[i * 2 + 2] - x, L.P[i * 2 + 3] - z), nx = -(L.P[i * 2 + 3] - z) / h, nz = (L.P[i * 2 + 2] - x) / h; out.bank = go(x + nx * 16, z + nz * 16, x - nx * 16, z - nz * 16, 20);
  // a train: the car stands on its rails, the clock is set so that it comes
  let T = 1e6 * R.PERIOD, hit = null; for (let t = 0; t < R.PERIOD && !hit; t++) R.trainsAt(T + t, (id, l, s, vv) => { const p = R.pointAt(l, s, []); if (!hit && l.id === 'ei' && Math.hypot(p[0] - x, p[2] - z) < 14) hit = T + t - 4; });
  G.railway.clock = () => hit; v.place(x, z, 0); v.vel.set(0, 0, 0); const p0 = [v.pos.x, v.pos.z]; let top = 0, imp = 0, ymax = -99; const c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true }; for (let t = 0; t < 7; t += DT) { const now = hit + t; G.railway.run(DT, v.pos.x, v.pos.z, now, v); v.update(DT, c); top = Math.max(top, Math.hypot(v.vel.x, v.vel.z)); imp = Math.max(imp, v.impact); ymax = Math.max(ymax, v.pos.y); }
  out.train = { found: !!hit, moved: +Math.hypot(v.pos.x - p0[0], v.pos.z - p0[1]).toFixed(1), top: +(top * 3.6).toFixed(0), imp: +imp.toFixed(2), y: +v.pos.y.toFixed(1), ymax: +ymax.toFixed(1), offTrack: +R.railDist(v.pos.x, v.pos.z, 17).toFixed(1) }; }
 G.freeze = false; return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 320, 'height': 180}); pg.set_default_timeout(0); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:5173/') + '?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        r = await pg.evaluate(JS); print('crossings driven', len(r['x']), 'bad', len(r['bad'])); [print('  ', x) for x in r['bad']]
        for k in ('lindaState', 'street', 'platform', 'bank', 'train'): print(k, json.dumps(r.get(k)))
        await b.close()
asyncio.run(main())
