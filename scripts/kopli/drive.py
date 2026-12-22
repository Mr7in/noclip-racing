# Drives Kopli vigursõit with the game's own physics, course and world, without drawing: an autopilot on the painted line.
#   python3 scripts/kopli/drive.py [car id ...]      needs vite on :5173 and public/city.   MU=..., TOP=... (m/s) tune the driver
# For every car: every gate in order, both flights landed (on the deck, back on the quay), the car at rest in the stop box.
# Printed: the speed at each lip, where each flight came down (ship frame X / W, quay frame s / d), cones, the worst knock.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
CARS = sys.argv[1:] or ['rally']
JS = """async ([id, MU, TOP]) => {
 const T = window.__tr, g = T.game, v = T.vehicle, G = window.__game;
 const i = g.data.tracks.findIndex(t => t.id === 'vigur-kopli'), Tk = g.data.tracks[i];
 if (v.spec.id !== id && G.selectCar) G.selectCar(id);
 G.freeze = false; g.startCircuit(i, false);
 for (let k = 0; k < 900 && (G.spawning || !g.run || g.run.state !== 'count'); k++) await new Promise(r => setTimeout(r, 100));
 const K = await import('/src/kopli-course.js');
 const res = { car: v.spec.id, gates: 0, of: g.run.gates.length, lips: [], lands: [], cones: 0, hit: 0, t: 0, done: false, pops: [], sunk: 0 };
 G.freeze = true; await new Promise(r => setTimeout(r, 500));
 const pop = g.pop.bind(g); g.pop = (a, b, c, d) => { res.pops.push(a + (d ? ' / ' + d : '')); pop(a, b, c, d); };
 const P = Tk.pts, n = P.length / 3, L = []; for (let k = 0; k < n; k++) L.push([P[k * 3], P[k * 3 + 1]]);
 const curv = L.map((p, k) => { const a = L[Math.max(0, k - 2)], b = L[Math.min(n - 1, k + 2)]; const h1 = Math.atan2(p[0] - a[0], p[1] - a[1]), h2 = Math.atan2(b[0] - p[0], b[1] - p[1]); return Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))) / 6; });
 const V = curv.map(k => Math.min(TOP, Math.sqrt(MU / Math.max(k, 1e-3))));
 for (let q = n - 1; q > 0; q--) V[q - 1] = Math.min(V[q - 1], Math.sqrt(V[q] ** 2 + 2 * 5.5 * 3));
 // the stop box: come to rest 10 m past the line
 let at = 0; const near = () => { let b = at, d = 1e9; for (let j = -6; j < 40; j++) { const k = Math.max(0, Math.min(n - 1, at + j)), e = (L[k][0] - v.pos.x) ** 2 + (L[k][1] - v.pos.z) ** 2; if (e < d) { d = e; b = k; } } at = b; return [b, Math.sqrt(d)]; };
 const c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true }, DT = 1 / 60; let grip = 1, air = false, lipDone = [false, false], vy = 0, sink = 0;
 const KK = [K.K_ON, K.K_OFF];
 for (let t = 0; t < 240; t += DT) {
  const r = g.run; if (!r) break;
  const [k, d] = near(), sp = Math.hypot(v.vel.x, v.vel.z);
  let tx, tz, want = V[Math.min(n - 1, k + 2)];
  const look = Math.max(2, Math.round((4.5 + sp * 0.28) / 3)); [tx, tz] = L[Math.min(n - 1, k + look)];
  if (r.box || k >= n - 2) { const e = L[n - 1], f = L[n - 2], ux = e[0] - f[0], uz = e[1] - f[1], l = Math.hypot(ux, uz); tx = e[0] + ux / l * 14; tz = e[1] + uz / l * 14; const along = (v.pos.x - e[0]) * ux / l + (v.pos.z - e[1]) * uz / l; want = along > 7 ? 0 : 6; }
  const yaw = Math.atan2(tx - v.pos.x, tz - v.pos.z), e = Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw));
  // as a driver does: wheels straight in the air, and the lock fed back in over a second and a half after the wheels touch (the flight's own line carries the car past the pillar's far side; steering for the painted line at once spun it) (the first pilot held
  // full lock through the flight, because the line was off to one side, and landed at 86 km/h with the wheels turned)
  if (!v.wheels.some(w => w.contact)) grip = 0; else grip = Math.min(1, grip + DT * 0.7);
  c.steer = Math.max(-1, Math.min(1, e * 2.4)) * (lipDone[0] ? grip : 1); c.throttle = g.hold ? 0 : sp < want ? 0.85 : 0; c.brake = sp > want + 1 ? 0.8 : 0; if (want === 0) { c.throttle = 0; c.brake = 1; }
  v.update(DT, c); g.update(DT, false); if (T.kopli) T.kopli.update(DT, v.pos.x, v.pos.z);
  res.t = t;
  const onG = v.wheels.some(w => w.contact);
  KK.forEach((kk, j) => { const u = (v.pos.x - kk.x) * kk.dx + (v.pos.z - kk.z) * kk.dz, w = Math.abs(-(v.pos.x - kk.x) * kk.dz + (v.pos.z - kk.z) * kk.dx); if (!lipDone[j] && u > 0 && u < 6 && w < 5) { lipDone[j] = true; res.lips.push(+(sp * 3.6).toFixed(0)); air = true; } });
  if (air && onG && !KK.some(kk => { const u = (v.pos.x - kk.x) * kk.dx + (v.pos.z - kk.z) * kk.dz; return u > -kk.len && u < 3 && Math.abs(-(v.pos.x - kk.x) * kk.dz + (v.pos.z - kk.z) * kk.dx) < 5; })) { air = false; const [X, W] = K.toShip(v.pos.x, v.pos.z), [s, dd] = K.toQ(v.pos.x, v.pos.z); res.lands.push({ X: +X.toFixed(1), W: +W.toFixed(1), s: +s.toFixed(1), d: +dd.toFixed(1), y: +v.pos.y.toFixed(2), g: +(Math.abs(v.vel.y - vy) / DT / 9.81).toFixed(1) }); }
  if (window.__trace && lipDone[0] && Math.round(t / DT) % 12 === 0) { const [X, W] = K.toShip(v.pos.x, v.pos.z); (res.trace = res.trace || []).push([+X.toFixed(1), +W.toFixed(1), +v.pos.y.toFixed(1), +(sp * 3.6).toFixed(0), onG ? 1 : 0, +(v.yaw * 57.3).toFixed(0)]); }
  vy = v.vel.y; res.hit = Math.max(res.hit, v.impact || 0);
  if (g.run) { res.gates = Math.max(res.gates, g.run.next || 0); res.cones = g.run.cones || 0; if (g.run.state === 'done') { res.done = true; res.time = +(g.run.total || g.run.t || 0).toFixed(2); break; } }
  if (v.pos.y < 0.3) { sink++; if (sink > 30) { res.sunk = [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1), k]; break; } }
  if (sp < 0.3 && !g.hold && !(r.box)) { res.slow = (res.slow || 0) + DT; if (res.slow > 6) { res.stuck = [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1), k, K.toQ(v.pos.x, v.pos.z).map(q => +q.toFixed(1))]; break; } } else res.slow = 0;
  if (Math.round(t / DT) % 300 === 0) await new Promise(r => setTimeout(r, 0));
 }
 g.pop = pop; res.pops = res.pops.filter(p => !/^[+−]/.test(p)).slice(0, 6); res.t = +res.t.toFixed(1); if (g.run) g.stop(); G.freeze = false; return res;
}"""
async def main():
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 480, 'height': 270}); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        for car in CARS:
            await pg.evaluate('t => { window.__trace = t }', bool(os.environ.get('TRACE'))); r = await pg.evaluate(JS, [car, float(os.environ.get('MU', 6.5)), float(os.environ.get('TOP', 33))])
            ok = r['done'] and len(r['lands']) >= 2; bad += not ok
            print('ok  ' if ok else 'FAIL', json.dumps(r, ensure_ascii=False), flush=True)
        await b.close()
    sys.exit(bad > 0)
asyncio.run(main())
