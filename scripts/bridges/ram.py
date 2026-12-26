# Decks and walled ramps driven INTO their railings with the game's own car (Martin, 26 Dec 2026: "the car hits the edge and goes on its side; on every viaduct").
# From the middle of every car way with a wall or a railing within 9 m of its line, 14 m apart: 10 / 25 / 45 / 80 degrees to either side at 8, 16, 26 m/s, throttle held
# 2.5 s. Counts the runs that lean over 35 degrees or end 2.5 m under the way. Every place twice in one page: with the slope as the mean of both sides (as it was) and as it is.
#   URL=http://127.0.0.1:4191/ python3 scripts/bridges/ram.py "x,z,r" ...      MAX=40 places on the ways at most, CAR=id, V=1 lists the bad runs
import asyncio, os, sys
from playwright.async_api import async_playwright
JS = r"""async ([x, z, R, MAX, CAR]) => {
 const g = window.__game, W = g.world, RD = g.roads, v = g.vehicle, V3 = v.pos.constructor;
 if (v.spec.id !== CAR) await g.selectCar(CAR);
 g.S.muted = true; if (g.audio) g.audio.muted = true;
 g.loadBudget = 400; g.freeze = false; g.teleport(x + 542000, 6589000 - z);
 const E = x + 542000, N = 6589000 - z, M = R + 60;
 const need = () => [...RD.chunks.values()].filter(c => Math.abs(c.e0 + 125 - E) < M + 125 && Math.abs(c.n0 + 125 - N) < M + 125);
 for (let k = 0; k < 1500; k++) { const c = need(); if (c.length && c.every(c => c.group)) break; await new Promise(r => setTimeout(r, 200)); }
 await new Promise(r => setTimeout(r, 3000)); g.freeze = true;
 const n = new V3(), p = new V3(), S = [], seen = new Set();
 const wall = (a, y, b) => { p.set(a, y + 0.45, b); return RD.barrier(p, n) > 0 || !!W.closest(p, 0.4); };
 for (const c of need()) for (const w of c.data.w || []) {
  if (w[0] > 3 || w[10] || w[1] < 3) continue; const f = w[7]; let s = 0;
  for (let k = 0; k + 3 < f.length; k += 2) { const l = Math.hypot(f[k + 2] - f[k], f[k + 3] - f[k + 1]); if (l < 0.5) continue; const ux = (f[k + 2] - f[k]) / l, uz = (f[k + 3] - f[k + 1]) / l;
   for (let q = 14 - s; q < l; q += 14) { const a = f[k] + ux * q, b = f[k + 1] + uz * q, y0 = w[9][k / 2] + (w[9][k / 2 + 1] - w[9][k / 2]) * q / l; if (Math.abs(a - x) > R || Math.abs(b - z) > R) continue;
    const key = Math.round(a / 8) + ',' + Math.round(b / 8) + ',' + Math.round(y0 / 3); if (seen.has(key)) continue; const y = W.ground(a, b, y0 + 0.6); if (Math.abs(y - y0) > 0.8) continue;
    let hit = 0; for (const sd of [1, -1]) for (let d = 1; d < 9; d += 0.5) { const xx = a - uz * sd * d, zz = b + ux * sd * d; if (wall(xx, y, zz) && W.ground(a - uz * sd * (d + 1.5), b + ux * sd * (d + 1.5), y + 0.4) < y - 1) { hit = 1; break; } }
    if (hit) { seen.add(key); S.push([a, b, y, Math.atan2(ux, uz), w[12]]); } }
   s = (s + l) % 14; } }
 const pick = S.length > MAX ? Array.from({ length: MAX }, (_, i) => S[Math.floor(i * S.length / MAX)]) : S;
 const now = W.groundNormal, was = function (a, b, y, o = new V3()) { return o.set(W.ground(a - 1, b, y) - W.ground(a + 1, b, y), 2, W.ground(a, b - 1, y) - W.ground(a, b + 1, y)).normalize(); };
 const run = async () => { const T = { runs: 0, over: 0, side: 0, fell: 0, worst: 0, bad: [] }, up = new V3(), DT = 1 / 60;
  for (const [a, b, y, yaw0, id] of pick) { for (const turn of [-80, -45, -25, -10, 10, 25, 45, 80]) for (const sp of [8, 16, 26]) {
    const yaw = yaw0 + turn * Math.PI / 180; v.place(a, b, yaw, y + 0.6); for (let i = 0; i < 20; i++) v.update(DT, { throttle: 0, brake: 1, steer: 0, handbrake: true });
    v.vel.set(Math.sin(yaw) * sp, 0, Math.cos(yaw) * sp); let tilt = 0, side = 0;
    for (let i = 0; i < 150; i++) { v.update(DT, { throttle: 0.7, brake: 0, steer: 0, handbrake: false }); up.set(0, 1, 0).applyQuaternion(v.quat); const t = Math.acos(Math.min(1, up.y)) * 57.3; tilt = Math.max(tilt, t); if (t > 60) side = 1; }
    T.runs++; T.over += tilt > 35; T.side += side; const gy = W.ground(v.pos.x, v.pos.z, v.pos.y), fell = v.pos.y < y - 6 && Math.hypot(v.pos.x - a, v.pos.z - b) < 45 ? 1 : 0; T.fell += fell; T.worst = Math.max(T.worst, Math.round(tilt));
    if (tilt > 35 || fell) T.bad.push([id, a.toFixed(1), b.toFixed(1), y.toFixed(1), 'yaw', yaw0.toFixed(2), turn, sp, Math.round(tilt), fell ? 'FELL' : ''].join(' ')); }
   await new Promise(r => setTimeout(r, 0)); }
  return T; };
 W.groundNormal = was; const before = await run(); W.groundNormal = now; const after = await run();
 return { spots: S.length, before, after }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 320, 'height': 200})
        pg.on('pageerror', lambda e: print('PAGEERROR', str(e)[:300]))
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:4191/') + '?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        bad = 0
        for s in sys.argv[1:]:
            a = [float(q) for q in s.split(',')]
            try: r = await pg.evaluate(JS, [a[0], a[1], a[2] if len(a) > 2 else 200, int(os.environ.get('MAX', 40)), os.environ.get('CAR', 'coupe')])
            except Exception as e: print(s, 'FAILED', str(e)[:300], flush=True); bad += 1; continue
            show = lambda T: f"{T['over']} over 35 deg, {T['side']} on the side, {T['fell']} fell, worst {T['worst']}"
            print(f"{s}: {r['spots']} places with a railing, {r['after']['runs']} runs | was: {show(r['before'])} | is: {show(r['after'])}", flush=True)
            if os.environ.get('V'):
                for q in r['after']['bad'][:40]: print('     ', q, flush=True)
        await b.close(); sys.exit(bad > 0)
asyncio.run(main())
