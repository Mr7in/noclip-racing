# Drives the Õismäe kart track with the game's own physics, race mode and world, without drawing: an autopilot on the racing line.
#   python3 scripts/tracks/kart-drive.py [car id ...]      needs vite on :5173 and public/city
#   TRACK=laitse-ring | laitse-rx: the same for another track of src/kart-track.js (its data is src/<id>-data.json; no cut lap there)
# For every car: two clean laps forward and one in reverse must count, a lap that cuts across the infield must not.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
CARS = sys.argv[1:] or ['rally', 'touring']; TRACK = os.environ.get('TRACK', 'oismae-kart')
JS = """async ([id, rev, cut, laps, data, MU, TRACK]) => {
 const T = window.__tr, g = T.game, v = T.vehicle, G = window.__game, THREE = null;
 const i = g.data.tracks.findIndex(t => t.id === TRACK);
 if (v.spec.id !== id) { G.selectCar ? G.selectCar(id) : 0; }
 G.freeze = false; g.startCircuit(i, rev);
 for (let k = 0; k < 600 && (window.__game.spawning || !g.run || g.run.state !== 'count'); k++) await new Promise(r => setTimeout(r, 100));
 const res = { car: v.spec.id, start: [v.pos.x, v.pos.z], laps: [], pops: [], maxOff: 0, jump: 0, air: 0, hit: 0, top: 0 };
 G.freeze = true; await new Promise(r => setTimeout(r, 500));
 const pop = g.pop.bind(g); g.pop = (a, b, c, d) => { res.pops.push(a + (d ? ' / ' + d : '') + ' @' + near()[0] + ' ' + Math.round(v.speed * 3.6) + ' km/h'); pop(a, b, c, d); };
 let L = data.line.map(p => [p[0], p[1]]); if (rev) L = L.slice().reverse();
 const n = L.length, K = L.map((p, k) => { const a = L[(k + n - 4) % n], b = L[(k + 4) % n]; const h1 = Math.atan2(p[0] - a[0], p[1] - a[1]), h2 = Math.atan2(b[0] - p[0], b[1] - p[1]); return Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))) / 4; });
 const V = K.map(k => Math.min(30, Math.sqrt(MU / Math.max(k, 1e-3))));
 for (let q = 2 * n; q > 0; q--) { const a = (q - 1) % n, b = q % n; V[a] = Math.min(V[a], Math.sqrt(V[b] ** 2 + 2 * 5)); }
 let at = 0; // a lap that crosses itself (Laitse's twin track): look only round the metre the car was at
 const near = () => { let b = 0, d = 1e9; for (let j = -30; j < 90; j++) { const k = ( at + j + n ) % n, e = (L[k][0] - v.pos.x) ** 2 + (L[k][1] - v.pos.z) ** 2; if (e < d) { d = e; b = k; } } at = b; return [b, Math.sqrt(d)]; };
 const c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true }, DT = 1 / 60; let vy = 0, cutOn = false;
 for (let t = 0; t < 420 && res.laps.length < laps; t += DT) {
  const [k, d] = near(), sp = Math.hypot(v.vel.x, v.vel.z); let tx, tz, want = V[(k + 3) % n];
  const look = Math.round(4 + sp * 0.32); [tx, tz] = L[(k + look) % n];
  if (cut && k > 25 && k < 45) { [tx, tz] = L[60]; want = 9; } // straight over the infield at T1
  const yaw = Math.atan2(tx - v.pos.x, tz - v.pos.z), e = Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw));
  c.steer = Math.max(-1, Math.min(1, e * 2.2)); c.throttle = g.hold ? 0 : sp < want ? 0.75 : 0; c.brake = sp > want + 1 ? 0.7 : 0;
  v.update(DT, c); const lap0 = g.run.t, nl = g.run.laps.length, bad = g.run.bad; g.update(DT, false);
  if (g.run.laps.length > nl) res.laps.push(+g.run.laps[g.run.laps.length - 1].toFixed(2)); else if (bad && !g.run.bad) res.laps.push('ei loe ' + lap0.toFixed(2));
  if (g.run.state === 'run' && Math.abs(v.vel.y - vy) / DT / 9.81 > 2 && (res.where = res.where || []).length < 6 && !res.where.some(q => Math.abs(q[0] - k) < 15)) res.where.push([k, +v.pos.y.toFixed(2), +(Math.abs(v.vel.y - vy) / DT / 9.81).toFixed(1)]);
  if (g.run.state === 'run') { res.maxOff = Math.max(res.maxOff, d); res.jump = Math.max(res.jump, Math.abs(v.vel.y - vy) / DT / 9.81); res.top = Math.max(res.top, sp * 3.6); if (!v.wheels.some(w => w.contact)) res.air += DT; res.hit = Math.max(res.hit, v.impact || 0); }
  vy = v.vel.y;
  if (g.run.state === 'run' && sp < 0.5) { res.slow = (res.slow || 0) + DT; if (res.slow > 8 && !res.stuck) { const near2 = []; for (const p of g.world.treesNear(v.pos.x, v.pos.z, 4)) near2.push([+(p.x - v.pos.x).toFixed(1), +(p.z - v.pos.z).toFixed(1), +(p.y - v.pos.y).toFixed(1), p.h, p.r, !!p.solid]); res.stuck = { m: k, off: +d.toFixed(1), at: [v.pos.x, v.pos.y, v.pos.z].map(q => +q.toFixed(1)), near: near2.slice(0, 8) }; break; } } else res.slow = 0; // stuck: where, and on what
  if (Math.round(t / DT) % 600 === 0) await new Promise(r => setTimeout(r, 0));
 }
 g.pop = pop; g.stop(); G.freeze = false; res.pops = res.pops.filter(p => !/^[+−]/.test(p)).slice(0, 8); return res;
}"""
async def main():
    data = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', TRACK + '-data.json'))); bad = 0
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
            for rev, cut, laps in ((False, False, 2), (True, False, 1), (False, True, 1)) if TRACK == 'oismae-kart' else ((False, False, 2), (True, False, 1)):
                r = await pg.evaluate(JS, [car, rev, cut, laps, data, float(os.environ.get('MU', 5.2)), TRACK]); counted = [x for x in r['laps'] if not isinstance(x, str)]
                ok = len(r['laps']) == laps and (not counted if cut else len(counted) == laps); bad += not ok
                print('ok  ' if ok else 'FAIL', 'tagurpidi' if rev else 'lõikab' if cut else 'edasi', json.dumps(r, ensure_ascii=False), flush=True)
        await b.close()
    sys.exit(bad > 0)
asyncio.run(main())
