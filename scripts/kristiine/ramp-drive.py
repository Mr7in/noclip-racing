# Drives Kristiine's ramps the way a player does, with the game's own physics: along both edges against the parapet, up and down, and slantwise into the
# parapets (Martin, 26 Dec 2026: "the edges throw the car on its side, on the way down there are gaps and the car falls through").
#   python3 scripts/kristiine/ramp-drive.py [car id ...]     needs vite on :5173 (URL=) and public/city
# FAIL: the car leans over 25 degrees, falls 1.2 m under the surface it was on, or gets stuck on the middle line ('stopped' at an edge: held by the parapet).
# ONLY=text: the runs with that in their name; TRACE=1: every tenth of a second (place, lean, speed, ground - line ~ spring for each wheel, body spheres to a wall).
import asyncio, json, os, sys
from playwright.async_api import async_playwright
CARS = sys.argv[1:] or ['golf', 'rally']
JS = r"""async ([car, ONLY, TRACE]) => {
 const { CAR_SPECS } = await import('/src/vehicle.js'); const { f, ROOF, LEVEL } = await import('/src/kristiine-course.js'); const KR = (await import('/src/kristiine-data.json')).default;
 const T = window.__tr, v = T.vehicle, G = window.__game, D = KR.sites[0], P = D.ramps[0].pts, R = D.park.roofRamp; const spec = CAR_SPECS.find(c => c.id === car); if (!spec) return CAR_SPECS.map(c => c.id); v.setSpec(spec);
 G.freeze = true; const up = P.filter(p => p[2] < 18.65).map(p => [p[0], p[1], p[2]]); { const a = up[0], b = up[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); up.unshift([a[0] - (b[0] - a[0]) / l * 5, a[1] - (b[1] - a[1]) / l * 5, a[2] - 0.1]); }
 { const e = up[up.length - 1], q = up[up.length - 2], l = Math.hypot(e[0] - q[0], e[1] - q[1]); for (const s of [4, 8]) up.push([e[0] + (e[0] - q[0]) / l * s, e[1] + (e[1] - q[1]) / l * s, 18.66]); }
 const roof = [[...f(R.u, R.v1 - 5), ROOF], [...f(R.u, R.v1), ROOF], [...f(R.u, R.v0), LEVEL], [...f(R.u, R.v0 + 6), LEVEL]];
 const shift = (L, o) => L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - (b[1] - a[1]) / l * o, p[1] + (b[0] - a[0]) / l * o, p[2]]; });
 const runs = []; const rev = L => L.slice().reverse();
 // on to the ramp in the middle, over to the edge once the parapets stand on both sides, back to the middle before they end
 const edgeRun = (Q, o, i0, i1) => { const M = []; for (let i = 0; i + 1 < Q.length; i++) { const a = Q[i], b = Q[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 3)); for (let k = 0; k < n; k++) M.push([0, 1, 2].map(q => a[q] + (b[q] - a[q]) * k / n)); } M.push(Q[Q.length - 1]); let s = 0; const S = M.map((p, i) => i ? s += Math.hypot(p[0] - M[i - 1][0], p[1] - M[i - 1][1]) : 0), E = shift(M, o), T = S[S.length - 1]; return M.map((p, i) => { const t = Math.max(0, Math.min(1, (S[i] - i0) / 4, (T - S[i] - i1) / 4)); return [p[0] + (E[i][0] - p[0]) * t, p[1] + (E[i][1] - p[1]) * t, p[2]]; }); };
 for (const [nm, L, hw] of [['ramp', up, 4], ['roof ramp', roof, 3]]) for (const d of ['up', 'down']) { const Q = (d === 'up') === (nm === 'ramp') ? L : rev(L), big = nm === 'ramp';
  for (const o of [0, hw - 1.35, 1.35 - hw, hw - 0.6, 0.6 - hw]) for (const sp of big ? [8, 15] : [6, 9]) runs.push([`${nm} ${d} off ${o.toFixed(2)} at ${sp}`, edgeRun(Q, o, big ? 12 : 8, big ? 12 : 8), sp]); }
 // beside the roof ramp's parapet on the roof, both ways
 for (const o of [-5.2, -4.6]) runs.push(['roof along the parapet ' + o, [[...f(R.u + o, 757), ROOF], [...f(R.u + o, 772), ROOF], [...f(R.u + o, 785), ROOF]], 6]);
 runs.push(['roof round the low end', [[...f(R.u - 7, 788.6), ROOF], [...f(R.u + 1, 788.6), ROOF]], 5]);
 // out of the parking floor beside the ramp's mouth, at the west wall; the old deck's south edge
 for (const w of [[-1258.6, 746], [-1257.9, 751.5], [-1256.8, 760.5], [-1256.2, 765]]) runs.push([`floor into the west wall at v ${w[1]}`, [[...f(w[0] + 14, w[1]), LEVEL], [...f(w[0] + 5, w[1]), LEVEL], [...f(w[0] - 4, w[1]), LEVEL]], 7, 1]);
 for (const u of [-1193, -1188, -1183, -1170]) runs.push([`old deck into its south edge at u ${u}`, [[...f(u, 703), LEVEL], [...f(u, 711), LEVEL], [...f(u, 721), LEVEL]], 7, 1]);
 for (const u of [-1176.7, -1173.8]) runs.push([`bridge edge u ${u}`, [[...f(u, 736), LEVEL], [...f(u, 724), LEVEL], [...f(u, 708), LEVEL]], 7]);
 const DT = 1 / 60, out = [], V3 = v.pos.constructor;
 for (const [name, L, SP, wall] of runs) { if (ONLY && !name.includes(ONLY)) continue; const tr = [];
  const h = Math.atan2(L[1][0] - L[0][0], L[1][1] - L[0][1]); v.place(L[0][0], L[0][1], h, L[0][2] + 0.4); v.pos.y += 0.05;
  const c = { throttle: 0, brake: 0, steer: 0, handbrake: true, analog: true }; for (let k = 0; k < 40; k++) v.update(DT, c); c.handbrake = false;
  let at = 0, lean = 0, fell = 0, slow = 0, where = null, done = false, air = 0, t = 0;
  for (; t < 40; t += DT) {
   let b = at, bd = 1e9; for (let j = at; j < Math.min(L.length - 1, at + 3); j++) { const A = L[j], B = L[j + 1], dx = B[0] - A[0], dz = B[1] - A[1], l2 = dx * dx + dz * dz, q = Math.max(0, Math.min(1, ((v.pos.x - A[0]) * dx + (v.pos.z - A[1]) * dz) / l2)), e = (A[0] + dx * q - v.pos.x) ** 2 + (A[1] + dz * q - v.pos.z) ** 2; if (e < bd) { bd = e; b = j + q; } }
   at = Math.floor(b); const q = b - at, A = L[at], B = L[Math.min(L.length - 1, at + 1)], y = A[2] + (B[2] - A[2]) * q;
   const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l, sp = Math.hypot(v.vel.x, v.vel.z);
   const px = A[0] + (B[0] - A[0]) * q + ux * 6, pz = A[1] + (B[1] - A[1]) * q + uz * 6, e0 = Math.atan2(px - v.pos.x, pz - v.pos.z) - v.yaw, e = Math.atan2(Math.sin(e0), Math.cos(e0));
   c.steer = Math.max(-1, Math.min(1, e * 2)); c.throttle = sp < SP ? 0.6 : 0; c.brake = sp > SP + 1 ? 0.6 : 0; v.update(DT, c);
   const n = new V3(0, 1, 0).applyQuaternion(v.quat), a = Math.acos(Math.max(-1, Math.min(1, n.y))) * 57.3; if (a > lean) { lean = a; if (a > 25 && !where) where = [v.pos.x, v.pos.z, v.pos.y].map(k => +k.toFixed(1)); }
   if (TRACE && Math.round(t / DT) % 6 === 0) { const w = v.wheels.map(q => { const m = q.local.clone().applyQuaternion(v.quat).add(v.pos); return +(T.world.ground(m.x, m.z, m.y) - y).toFixed(2) + '~' + q.comp.toFixed(2); }); const h = T.world.closest(v.pos.clone(), 2.5); tr.push([+t.toFixed(1), +v.pos.x.toFixed(2), +v.pos.z.toFixed(2), +v.pos.y.toFixed(2), +a.toFixed(0), +sp.toFixed(1), w.join('/'), v.spheres.map(q => { const m = q.clone().applyQuaternion(v.quat).add(v.pos), h = T.world.closest(m, 0.7); return h ? h.distance.toFixed(2) : '-'; }).join(' ')]); } const f1 = y - v.pos.y; if (f1 > fell) fell = f1; if (fell > 1.2) { where = where || [v.pos.x, v.pos.z, v.pos.y].map(k => +k.toFixed(1)); break; }
   if (at >= L.length - 2 && q > 0.5) { done = true; break; }
   if (sp < 0.4 && t > 1.5) slow += DT; else slow = 0; if (slow > 1.5) break;
  }
  const bad = lean > 25 || fell > 1.2 || (!done && !wall && / off 0.00 /.test(name)); if (bad && !where) where = [v.pos.x, v.pos.z, v.pos.y].map(k => +k.toFixed(1));
  out.push([!bad, name, 'lean ' + lean.toFixed(0), 'fell ' + Math.max(0, fell).toFixed(2), done ? 'done' : 'stopped', t.toFixed(1) + ' s', where, tr]); await new Promise(r => setTimeout(r, 0));
 }
 return out; }"""
async def main():
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 480, 'height': 270}); pg.on('pageerror', lambda e: print('PAGEERROR', e)); pg.set_default_timeout(400000)
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:5173') + '/?notrack')
        for i in range(300):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.evaluate("() => { const g = window.__game; g.S.muted = true; g.teleport(-935 + 542000, 6589000 - 1206); }")
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { const g = window.__game, S = (window.__tr.malls || g.malls).sites.find(s => s.d.id === 'kristiine'); return !!S.bvh && !g.spawning && !!g.vehicle.sim }"): break
        else: print('the centre was never built')
        await pg.wait_for_timeout(15000)
        for car in CARS:
            for r in await pg.evaluate(JS, [car, os.environ.get('ONLY', ''), bool(os.environ.get('TRACE'))]):
                if isinstance(r, str): print(r, end=' '); continue
                bad += not r[0]; print('ok  ' if r[0] else 'FAIL', car, *r[1:6], r[6] or '', flush=True)
                for q in r[7]: print('     ', *q)
        await b.close()
    print('faults', bad); sys.exit(bad > 0)
asyncio.run(main())
