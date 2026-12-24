# phys-drive.py "x,z[,radius]" ... : the real car (the game's own physics) is driven over every deck of a place, in every lane and in both
# directions where the way is two-way, from 140 m before the deck to 140 m past it. What a player feels is what counts:
#   stuck  the car stopped making way (a wall, a pit, a kerb it cannot climb)
#   fell   the car is 1.5 m+ under the road's own height
#   off    the car left the lane by 5 m+ (thrown off, slid down a bank)
#   bump   a step of 10 cm+ in what a wheel stands on from one frame to the next (in metres), or a vertical hit over 120 m/s2
#   air    wheels off the ground for 0.35 s+ at 50 km/h (a crest that throws the car)
# Vite on :5173 (URL= for another address). OUT= json. SPEED= m/s (default 14). EDGE= m: also a line that far in from each edge of the carriageway (negative: the left edge of a two-way road too).
import asyncio, os, sys, json
from playwright.async_api import async_playwright
JS = r"""async ([x, z, R, SPEED, UNDER, EDGE, WAYS, WHY]) => {
 const g = window.__game, W = g.world, RD = g.roads, v = g.vehicle;
 g.S.muted = true; if (g.audio) g.audio.muted = true;
 g.loadBudget = 400; g.freeze = false; g.teleport(x + 542000, 6589000 - z);
 const E = x + 542000, N = 6589000 - z, M = R + 250;
 const need = () => [...RD.chunks.values()].filter(c => Math.abs(c.e0 + 125 - E) < M + 125 && Math.abs(c.n0 + 125 - N) < M + 125);
 for (let k = 0; k < 1500; k++) { const c = need(); if (c.length && c.every(c => c.group)) break; await new Promise(r => setTimeout(r, 200)); }
 await new Promise(r => setTimeout(r, 3000));
 for (let k = 0; k < 150; k++) { g.structures.update(x, z); if (g.structures.items.every(it => it.state !== 1)) break; await new Promise(r => setTimeout(r, 200)); }
 g.freeze = true;
 // pieces of the place (a piece's width at a station follows its tapers, as roads.js draws it: src/road-profile.js widthFn)
 const widthFn = w => { const X = w[11]; if (!X || !(X[3] || X[7])) return null; const W0 = w[1], L = X[2], T0 = X[3], d0 = X[4] - W0, T1 = X[7], d1 = X[8] - W0; const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); return s => W0 + (T0 ? d0 * (1 - ease(s / T0)) : 0) + (T1 ? d1 * (1 - ease((L - s) / T1)) : 0); };
 const P = [], seen = new Set();
 for (const c of need()) for (const w of c.data.w || []) {
  if (w[0] > 3 || w[10]) continue;
  const f = w[7], key = w[12] + ':' + f[0] + ',' + f[1] + ',' + f.length; if (seen.has(key)) continue; seen.add(key);
  const ln = Math.max(1, w[2] || Math.round(w[1] / 3.5)); const pts = [], wf = widthFn(w); let st = (w[11] && w[11][1]) || 0; for (let k = 0; k < f.length; k += 2) { if (k) st += Math.hypot(f[k] - f[k - 2], f[k + 1] - f[k - 1]); pts.push([f[k], f[k + 1], w[9][k / 2], wf ? wf(st) : w[1], w[3] ? ln : Math.max(1, Math.floor(ln / 2)), w[3]]); }
  P.push({ w, pts, a: pts[0], b: pts[pts.length - 1] });
 }
 const len = q => { let s = 0; for (let k = 0; k + 1 < q.length; k++) s += Math.hypot(q[k + 1][0] - q[k][0], q[k + 1][1] - q[k][1]); return s; };
 const sdir = (q, end) => { const n = q.length; const a = end ? q[n - 2] : q[0], b = end ? q[n - 1] : q[1]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
 // the way on past the line's end (fwd) or before its start: same way first, else the straightest car road; never against a one-way
 const ext = (line, fwd, id, used) => { const e = fwd ? line[line.length - 1] : line[0], d = sdir(line, fwd); let best = null, bs = -2;
  for (const q of P) { if (used.has(q)) continue;
   for (const rev of [0, 1]) { if (rev && q.w[3]) continue;
    const seg = rev ? q.pts.slice().reverse() : q.pts, s = fwd ? seg[0] : seg[seg.length - 1];
    if (Math.hypot(s[0] - e[0], s[1] - e[1]) > 0.6 || Math.abs(s[2] - e[2]) > 1.5) continue;
    const dq = sdir(seg, !fwd), dot = dq[0] * d[0] + dq[1] * d[1], sc = dot + (q.w[12] === id ? 0.5 : 0);
    if (dot > 0.5 && sc > bs) { bs = sc; best = [q, seg]; } } }
  return best; };
 const routes = [], done = new Set();
 for (const p of P) { if (p.w[4] !== 1 || p.w[1] < 4 || done.has(p)) continue;
  if (Math.abs(p.pts[0][0] - x) > R || Math.abs(p.pts[0][1] - z) > R) continue;
  let line = p.pts.slice(), used = new Set([p]); done.add(p); const width = p.w[1], lanes = Math.max(1, p.w[2] || Math.round(p.w[1] / 3.5)), one = p.w[3];
  for (const fwd of [1, 0]) { let far = 0;
   for (let k = 0; k < 60 && far < 140; k++) { const nx = ext(line, fwd, p.w[12], used); if (!nx) break; const [q, seg] = nx; used.add(q);
    if (q.w[4] === 1) done.add(q); else far += len(seg);
    line = fwd ? line.concat(seg.slice(1)) : seg.slice(0, -1).concat(line); } }
  routes.push({ line, width, lanes, one, id: p.w[12] });
 }
 // the streets under the decks and under the railway viaducts: the same drive, 80 m each way
 const dk = []; const dens = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 4)); for (let j = 0; j <= n; j++) dk.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); };
 for (const p of P) if (p.w[4] === 1) for (let k = 0; k + 1 < p.pts.length; k++) dens(p.pts[k], p.pts[k + 1]);
 for (const it of g.structures.items) if (Math.hypot(it.cx - x, it.cz - z) < R + 100) { const o = it.b.o; for (let k = 0; k < o.length; k++) dens(o[k], o[(k + 1) % o.length]); dens([it.cx, it.cz], [it.cx, it.cz]); }
 const under = q => { for (let k = 0; k + 1 < q.length; k++) { const mx = (q[k][0] + q[k + 1][0]) / 2, mz = (q[k][1] + q[k + 1][1]) / 2; if (Math.abs(mx - x) > R || Math.abs(mz - z) > R) continue; for (const d of dk) if (Math.abs(d[0] - mx) < 7 && Math.abs(d[1] - mz) < 7) return true; } return false; };
 if (UNDER) for (const p of P) { if (p.w[4] !== 0 || p.w[0] > 2 || done.has(p) || !under(p.pts)) continue;
  let line = p.pts.slice(), used = new Set([p]); done.add(p); const width = p.w[1], lanes = Math.max(1, p.w[2] || Math.round(p.w[1] / 3.5)), one = p.w[3];
  for (const fwd of [1, 0]) { let far = 0;
   for (let k = 0; k < 40 && far < 80; k++) { const nx = ext(line, fwd, p.w[12], used); if (!nx) break; const [q, seg] = nx; used.add(q); if (q.w[4] === 0 && q.w[12] === p.w[12]) done.add(q); far += len(seg);
    line = fwd ? line.concat(seg.slice(1)) : seg.slice(0, -1).concat(line); } }
  routes.push({ line, width, lanes, one, id: p.w[12], under: 1 });
 }
 const DT = 1 / 60, out = [];
 const tick = () => new Promise(r => setTimeout(r, 0));
 for (const rt of routes) {
  if (WAYS.length && !WAYS.includes(rt.id)) continue; // WAYS=ids: only the routes seeded by these ways
  const runs = [];
  const perDir = rt.one ? rt.lanes : Math.max(1, Math.floor(rt.lanes / 2));
  // EDGE (m): besides the lanes, a line that far in from the carriageway's own edge, right of the direction and (one-way) left: a player does not keep to the middle
  for (const back of rt.one ? [0] : [0, 1]) for (const side of EDGE ? (rt.one || EDGE < 0 ? [0, 1, -1] : [0, 1]) : [0]) for (let ln = 0; ln < (side ? 1 : perDir); ln++) {
   const L = back ? rt.line.slice().reverse() : rt.line;
   // the lane's line, to the right of the direction of travel; every point by its own piece's width and lanes (a slip lane beside a ramp is 3.4 m wide)
   const Q = []; for (let k = 0; k < L.length; k++) { const a = L[Math.max(0, k - 1)], b = L[Math.min(L.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const wd = L[k][3], n = L[k][4], one = L[k][5], i = Math.min(ln, n - 1), pitch = one ? wd / n : wd / 2 / n, off = side ? side * (wd / 2 - Math.abs(EDGE)) : one ? (i + 0.5) * pitch - wd / 2 : (i + 0.5) * pitch;
    Q.push([L[k][0] - (b[1] - a[1]) / l * off, L[k][1] + (b[0] - a[0]) / l * off, L[k][2]]); }
   // resample every 2 m
   const S = []; for (let k = 0; k + 1 < Q.length; k++) { const a = Q[k], b = Q[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 2)); for (let j = 0; j < n; j++) S.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n, a[2] + (b[2] - a[2]) * j / n]); }
   S.push(Q[Q.length - 1]);
   if (S.length < 8) continue;
   const res = { under: rt.under || 0, way: rt.id, lane: side ? (side > 0 ? 'R' : 'L') : ln, back, from: [Math.round(S[0][0]), Math.round(S[0][1])], to: [Math.round(S[S.length - 1][0]), Math.round(S[S.length - 1][1])], m: S.length * 2, stuck: [], fell: [], off: [], bump: [], air: [], ok: 0 };
   v.place(S[2][0], S[2][1], Math.atan2(S[4][0] - S[2][0], S[4][1] - S[2][1]), S[2][2] + 1);
   const why = { pen: 0, kind: null, lat: 0, at: null };
   let k = 2, prevVy = 0, airT = 0, noProg = 0, lastK = 2, settle = 30, cool = 0; const WH = [[0.76, 1.28], [-0.76, 1.28], [0.77, -1.27], [-0.77, -1.27]], hist = [[], [], [], []];
   for (let step = 0; step < 60 * 240; step++) {
    const p = v.pos; let best = k, bd = 1e9;
    for (let q = k; q < Math.min(S.length, k + 25); q++) { const d = (S[q][0] - p.x) ** 2 + (S[q][1] - p.z) ** 2; if (d < bd) { bd = d; best = q; } } k = best;
    if (k >= S.length - 3) { res.ok = 1; break; }
    const sp = Math.abs(v.speed), la = Math.min(S.length - 1, k + Math.round((6 + 0.5 * sp) / 2) + 1);
    const want = Math.atan2(S[la][0] - p.x, S[la][1] - p.z); let err = want - v.yaw; err = Math.atan2(Math.sin(err), Math.cos(err));
    const vt = Math.max(6, SPEED - 9 * Math.min(1, Math.abs(err) / 0.45));
    v.update(DT, { throttle: sp < vt ? 1 : 0, brake: sp > vt + 3 ? 0.7 : 0, steer: Math.max(-1, Math.min(1, err * 2.2)), handbrake: false });
    if (settle > 0) { settle--; prevVy = v.vel.y; hist.forEach(q => q.length = 0); continue; }
    const at = [Math.round(p.x), Math.round(p.z)], lat = Math.sqrt(bd), down = S[k][2] - (p.y - 0.62);
    const contact = v.wheels.some(w => w.contact);
    // WHY=1: what touched the car before a flight: the deepest barrier reach into a body sphere since the wheels last stood, and what kind of hit the car itself noted
    if (WHY) { let pen = 0; const n = new p.constructor(); for (const s of v.spheres || []) { const c = s.clone().applyQuaternion(v.quat).add(p); pen = Math.max(pen, RD.barrier(c, n) || 0, W.railHit ? 0 : 0); } if (pen > why.pen) { why.pen = pen; why.at = at; } if (v._kind) why.kind = v._kind; why.lat = Math.max(why.lat, lat); }
    if (!contact) airT += DT; else { if (airT > 0.35) res.air.push(WHY ? [...at, +airT.toFixed(2), 'pen', +why.pen.toFixed(2), why.kind || '-', 'lat', +why.lat.toFixed(2), 'roll', +(Math.asin(2 * (v.quat.w * v.quat.z - v.quat.x * v.quat.y)) || 0).toFixed(2)] : [...at, +airT.toFixed(2)]); airT = 0; if (WHY) { why.pen = 0; why.kind = null; why.lat = 0; v._kind = null; } }
    const ay = (v.vel.y - prevVy) / DT; prevVy = v.vel.y;
    // a bump is a step in what the wheels stand on: the ground under a wheel 10 cm+ off the line through where it stood the two frames before
    // (the body's own bouncing is no fault of the road), or a vertical hit over 120 m/s2
    { const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw); let worst = 0;
     for (let i = 0; i < 4; i++) { const a = WH[i][0], b = WH[i][1], wx = p.x + fz * a + fx * b, wz = p.z - fx * a + fz * b, h = W.ground(wx, wz, p.y + 0.4), q = hist[i];
      if (q.length === 2) { const e = h - (2 * q[1] - q[0]); if (Math.abs(e) > Math.abs(worst)) worst = e; } q.push(h); if (q.length > 2) q.shift(); }
     if (cool > 0) cool--; else if ((Math.abs(worst) > 0.1 && Math.abs(worst) < 1.2 && contact) || (Math.abs(ay) > 120 && contact)) { res.bump.push([...at, Math.abs(worst) > 0.1 ? +worst.toFixed(2) : Math.round(ay)]); cool = 12; } }
    let bad = null;
    if (down > 1.5) bad = 'fell'; else if (lat > 5) bad = 'off';
    if (k > lastK) { lastK = k; noProg = 0; } else if (++noProg > 60 * 5) bad = 'stuck';
    if (bad) { res[bad].push([...at, +down.toFixed(1), +lat.toFixed(1)]); const q = Math.min(S.length - 6, k + 10); if (q <= k || res.stuck.length + res.fell.length + res.off.length > 12) break; k = lastK = q; noProg = 0; settle = 30; airT = 0; hist.forEach(q => q.length = 0); v.place(S[q][0], S[q][1], Math.atan2(S[q + 2][0] - S[q][0], S[q + 2][1] - S[q][1]), S[q][2] + 1); }
    if (step % 4 === 0) RD.animate(0);
    if (step % 30 === 0) { W.update(p.x, p.z); RD.update(p.x, p.z); await tick(); }
   }
   runs.push(res);
  }
  out.push(...runs);
 }
 return out;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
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
        out = os.environ.get('OUT', '.cache/phys-drive.json'); res = json.load(open(out)) if os.path.exists(out) and os.environ.get('KEEP') else {}
        for s in sys.argv[1:]:
            a = [float(v) for v in s.split(',')]
            try: r = await pg.evaluate(JS, [a[0], a[1], a[2] if len(a) > 2 else 200, float(os.environ.get('SPEED', 14)), 0 if os.environ.get('DECKS') else 1, float(os.environ.get('EDGE', 0)), [int(v) for v in os.environ.get('WAYS', '').split(',') if v], 1 if os.environ.get('WHY') else 0])
            except Exception as e: print(s, 'FAILED', str(e)[:200], flush=True); continue
            res[s] = r
            T = { k: sum(len(q[k]) for q in r) for k in ('stuck', 'fell', 'off', 'bump', 'air') }
            print(s, 'runs', len(r), 'through', sum(q['ok'] for q in r), T, flush=True)
            for q in r:
                if q['stuck'] or q['fell'] or q['off'] or len(q['bump']) > 0 or q['air']:
                    print('   ', 'under' if q.get('under') else 'deck ', 'way', q['way'], 'lane', q['lane'], 'back' if q['back'] else 'fwd', q['from'], '->', q['to'], *[ k + ' ' + str(q[k][:4]) for k in ('stuck', 'fell', 'off', 'bump', 'air') if q[k] ], flush=True)
            if os.environ.get('TRACE'):
                for q in r:
                    for t in q.get('trace', []): print('      trace', q['way'], q['lane'], t, flush=True)
            json.dump(res, open(out, 'w'))
        await b.close()
asyncio.run(main())
