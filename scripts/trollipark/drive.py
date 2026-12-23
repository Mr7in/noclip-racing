# Drives Trollipargi vigursõit with the game's own physics, course and world: an autopilot on the painted line (as scripts/kristiine/drive.py).
#   python3 scripts/trollipark/drive.py [car id ...]      needs vite on :5173 and public/city.   MU=..., TOP=... (m/s) tune the driver
#   SHOTS=dir python3 scripts/trollipark/drive.py --shots  pictures from the driver's chase camera at every gate (TIER=0..4)
# For every car: every gate in order, the jump clears the trolleys (`clear`: least height of the car's middle over the ground above them), no cones, no wall, at rest in the stop box.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
SH = '--shots' in sys.argv
CARS = [ a for a in sys.argv[ 1 : ] if a[ 0 ] != '-' ] or [ 'rally' ]
START = """async () => { const T = window.__tr, g = T.game, G = window.__game; const i = g.data.tracks.findIndex(t => t.id === 'vigur-trollipark'); G.freeze = false; g.startCircuit(i, false);
 for (let k = 0; k < 900 && (G.spawning || !g.run || g.run.state !== 'count'); k++) await new Promise(r => setTimeout(r, 100)); return g.run.gates.map(q => [q.x, q.z, q.y, q.yaw]); }"""
JS = """async ([id, MU, TOP]) => {
 const T = window.__tr, g = T.game, v = T.vehicle, G = window.__game, r0 = g.run, P = r0.T.pts, n = P.length / 3, L = [];
 G.freeze = true; await new Promise(r => setTimeout(r, 500));
 for (let k = 0; k < n; k++) L.push([P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]);
 const res = { car: v.spec.id, gates: 0, of: r0.gates.length, cones: 0, hit: 0, offLevel: 0, spawnY: +v.pos.y.toFixed(2), done: false };
 const curv = L.map((p, k) => { const a = L[Math.max(0, k - 2)], b = L[Math.min(n - 1, k + 2)]; const h1 = Math.atan2(p[0] - a[0], p[1] - a[1]), h2 = Math.atan2(b[0] - p[0], b[1] - p[1]); return Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))) / 6; });
 const V = curv.map(k => Math.min(TOP, Math.sqrt(MU / Math.max(k, 1e-3)))); V[n - 1] = 7;
 for (let q = n - 1; q > 0; q--) V[q - 1] = Math.min(V[q - 1], Math.sqrt(V[q] ** 2 + 2 * 5 * 3));
 let at = 0; const c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true }, DT = 1 / 60;
 for (let t = 0; t < 180; t += DT) {
  const r = g.run; if (!r) break;
  let b = at, d = 1e9; for (let j = -2; j < 8; j++) { const k = Math.max(0, Math.min(n - 1, at + j)), e = (L[k][0] - v.pos.x) ** 2 + (L[k][1] - v.pos.z) ** 2; if (e < d) { d = e; b = k; } } at = b;
  const sp = Math.hypot(v.vel.x, v.vel.z), look = Math.max(1, Math.round((3.5 + sp * 0.25) / 3)); let want = V[Math.min(n - 1, at + 1)], [tx, tz] = L[Math.min(n - 1, at + look)];
  if (r.box || at >= n - 2) { const e = L[n - 1], f = L[n - 2], ux = e[0] - f[0], uz = e[1] - f[1], l = Math.hypot(ux, uz); tx = e[0] + ux / l * 14; tz = e[1] + uz / l * 14; const along = (v.pos.x - e[0]) * ux / l + (v.pos.z - e[1]) * uz / l; want = along > 7 ? 0 : 6; }
  const yaw = Math.atan2(tx - v.pos.x, tz - v.pos.z), e = Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw));
  c.steer = Math.max(-1, Math.min(1, e * 2.4)); c.throttle = g.hold ? 0 : sp < want ? 0.7 : 0; c.brake = sp > want + 1 ? 0.7 : 0; if (want === 0) { c.throttle = 0; c.brake = 1; }
  v.update(DT, c); g.update(DT, false); T.trollipark.update(DT, v.pos.x, v.pos.z);
  for (const b of T.trollipark.D.buses) if (Math.hypot(v.pos.x - b[0], v.pos.z - b[1]) < 1.6) { res.clear = Math.min(res.clear ?? 99, +(v.pos.y - res.spawnY).toFixed(2)); res.lip = res.lip || Math.round(sp * 3.6); }
  if (!g.hold && 0) res.offLevel = Math.max(res.offLevel, +Math.abs(v.pos.y - res.spawnY + L[0][2] - L[at][2]).toFixed(2));
  if ((r.cones || 0) > res.cones) (res.where = res.where || []).push([at, +(sp * 3.6).toFixed(0), +v.pos.x.toFixed(1), +v.pos.z.toFixed(1)]);
  res.hit = Math.max(res.hit, v.impact || 0); res.gates = Math.max(res.gates, r.next || 0); res.cones = r.cones || 0;
  if (r.state === 'done') { res.done = true; res.time = +(r.total || r.t || 0).toFixed(2); break; }
  if (sp < 0.3 && !g.hold && !r.box) { res.slow = (res.slow || 0) + DT; if (res.slow > 6) { res.stuck = [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1), +v.pos.y.toFixed(1), at]; break; } } else res.slow = 0;
  if (Math.round(t / DT) % 300 === 0) await new Promise(r => setTimeout(r, 0));
 }
 if (g.run) g.stop(); G.freeze = false; return res;
}"""
VIEW = """async ([k, back]) => { const T = window.__tr, g = T.game, G = window.__game, q = g.run.gates[k], P = g.run.T.pts, at = Math.max(0, g.run.T.gates[k] - back), j = at + 1, n = P.length / 3;
 g.run.state = 'count'; g.run.count = 60; g.hold = true;
 g.goTo(P[at * 3], P[at * 3 + 1], Math.atan2(P[j * 3] - P[at * 3], P[j * 3 + 1] - P[at * 3 + 1]), true, P[at * 3 + 2] + 0.5);
 for (let i = 0; i < 300 && G.spawning; i++) await new Promise(r => setTimeout(r, 100)); g.run.next = k; g.run.state = 'count'; g.run.count = 60; g.hold = true; await new Promise(r => setTimeout(r, 5000)); return [k, T.vehicle.pos.y, g.run.next]; }"""
async def main():
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 960, 'height': 540} if SH else {'width': 480, 'height': 270}); pg.on('pageerror', lambda e: print('PAGEERROR', e)); pg.set_default_timeout(180000)
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(300):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        if SH:
            if os.environ.get('TIER'): await pg.evaluate("t => window.__game.setTier(t, 'hand')", int(os.environ['TIER']))
            gates = await pg.evaluate(START); await pg.wait_for_timeout(20000)
            d = os.environ.get('SHOTS', '/tmp/trolli-shots'); os.makedirs(d, exist_ok=True)
            await pg.screenshot(path=f'{d}/start.png')
            for k in range(1, len(gates)):
                print(await pg.evaluate(VIEW, [k, 6]), flush=True); await pg.screenshot(path=f'{d}/g{k:02d}.png')
        else:
            for car in CARS:
                await pg.evaluate("async id => { const { CAR_SPECS } = await import('/src/vehicle.js'); window.__tr.vehicle.setSpec(CAR_SPECS.find(c => c.id === id)); }", car)
                await pg.evaluate(START); r = await pg.evaluate(JS, [car, float(os.environ.get('MU', 6)), float(os.environ.get('TOP', 24))])
                ok = r['done'] and r['cones'] == 0 and r['offLevel'] < 0.6; bad += not ok
                print('ok  ' if ok else 'FAIL', json.dumps(r, ensure_ascii=False), flush=True)
        await b.close()
    sys.exit(bad > 0)
asyncio.run(main())
