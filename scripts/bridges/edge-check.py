# edge-check.py "x,z[,radius]" ... : is every carriageway whole across its own width? Along every car road of the place (kinds 1..3), every metre,
# at the outer wheel track of both sides (half width - 0.9 m) the driven ground is compared with the way's own height. A run of 4 m+ where it is
# 0.5 m+ off (a cliff down to the street beside it, a bank or wall standing in the lane) is a find: [ way, side, x, z, metres, typical difference ].
# Also `teeth`: runs where the track's surface jumps up and down by 8 cm+ at least 4 times in 6 m.
import asyncio, os, sys, json
from playwright.async_api import async_playwright
JS = r"""async ([x, z, R]) => {
 const g = window.__game, W = g.world, RD = g.roads;
 g.loadBudget = 400; g.freeze = false; g.teleport(x + 542000, 6589000 - z);
 const E = x + 542000, N = 6589000 - z;
 const need = () => [...RD.chunks.values()].filter(c => Math.abs(c.e0 + 125 - E) < R + 250 && Math.abs(c.n0 + 125 - N) < R + 250);
 for (let k = 0; k < 1500; k++) { const c = need(); if (c.length && c.every(c => c.group)) break; await new Promise(r => setTimeout(r, 200)); }
 await new Promise(r => setTimeout(r, 3000)); g.freeze = true;
 const widthFn = w => { const X = w[11]; if (!X || !(X[3] || X[7])) return null; const W0 = w[1], L = X[2], T0 = X[3], d0 = X[4] - W0, T1 = X[7], d1 = X[8] - W0; const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); return s => W0 + (T0 ? d0 * (1 - ease(s / T0)) : 0) + (T1 ? d1 * (1 - ease((L - s) / T1)) : 0); };
 const out = { off: [], teeth: [], km: 0 }, seen = new Set();
 for (const c of need()) for (const w of c.data.w || []) {
  if (w[0] > 3 || w[10] || w[4] === 2) continue;
  const f = w[7], ys = w[9], key = w[12] + ':' + f[0] + ',' + f[1] + ',' + f.length; if (seen.has(key)) continue; seen.add(key);
  if (Math.abs(f[0] - x) > R || Math.abs(f[1] - z) > R) continue;
  const wf = widthFn(w), st0 = (w[11] && w[11][1]) || 0;
  for (const side of [-1, 1]) { let run = null, hist = [], prev = null, s = 0, along = st0;
   const end = () => { if (run && run.m >= 4) out.off.push([w[12], side, Math.round(run.x), Math.round(run.z), run.m, +(run.d / run.m).toFixed(1), w[4]]); run = null; };
   for (let k = 0; k + 3 < f.length; k += 2) { const dx = f[k + 2] - f[k], dz = f[k + 3] - f[k + 1], L = Math.hypot(dx, dz) || 1, n = Math.max(1, Math.round(L));
    for (let j = 0; j < n; j++) { const t = j / n, o = Math.max(0.6, (wf ? wf(along + L * t) : w[1]) / 2 - 0.9), px = f[k] + dx * t - dz / L * o * side, pz = f[k + 1] + dz * t + dx / L * o * side, yr = ys[k / 2] * (1 - t) + ys[k / 2 + 1] * t;
     const h = W.ground(px, pz, yr + 1.5), d = h - yr; s += L / n; if (side > 0) out.km += L / n / 1000;
     if (Math.abs(d) > 0.5) { if (!run) run = { x: px, z: pz, m: 0, d: 0 }; run.m++; run.d += d; } else end();
     // teeth: on a half metre step
     const qx = px + dx / L * 0.5, qz = pz + dz / L * 0.5, h2 = W.ground(qx, qz, yr + 1.5), st = h2 - h - (ys[k / 2 + 1] - ys[k / 2]) * 0.5 / L;
     if (Math.abs(st) > 0.08 && Math.abs(st) < 0.5) hist.push([s, px, pz, st]); while (hist.length && s - hist[0][0] > 6) hist.shift();
     if (j === n - 1) along += L;
     if (hist.length >= 4 && (!prev || s - prev > 6)) { out.teeth.push([w[12], side, Math.round(px), Math.round(pz), +Math.max(...hist.map(q => Math.abs(q[3]))).toFixed(2), w[4]]); prev = s; }
    } }
   end(); }
 }
 out.km = +out.km.toFixed(2);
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
        out = os.environ.get('OUT', '.cache/edge-check.json'); res = json.load(open(out)) if os.path.exists(out) and os.environ.get('KEEP') else {}
        for s in sys.argv[1:]:
            a = [float(v) for v in s.split(',')]
            try: r = await pg.evaluate(JS, [a[0], a[1], a[2] if len(a) > 2 else 200])
            except Exception as e: print(s, 'FAILED', str(e)[:200], flush=True); continue
            res[s] = r
            print(s, 'km', r['km'], '| off', len(r['off']), 'runs', sum(q[4] for q in r['off']), 'm | teeth', len(r['teeth']), flush=True)
            if not os.environ.get('QUIET'):
                for q in sorted(r['off'], key=lambda q: -q[4])[:25]: print('   off  ', q)
                for q in r['teeth'][:12]: print('   teeth', q)
            json.dump(res, open(out, 'w'))
        await b.close()
asyncio.run(main())
