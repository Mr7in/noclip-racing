# places.py [OUT.json] : what each hand-built place costs when the car arrives (the place constitution, .claude/rules/place-constitution.md, article 7).
# The car is set down at the place; until the builders are quiet it counts what the card is sent (textures and their pixels, buffers and their bytes,
# programs linked), the most of each in ONE frame, the longest script tasks, and the longest timed build step of the place's own (src/idle.js
# idleSteps). A place over the budget below fails (exit 1). Megapixels, megabytes and counts are real on any machine; milliseconds are this
# machine's (a cloud session is about a phone's CPU). Dev server on :5173 (URL).
#   python3 scripts/perf/places.py                       every place below
#   ONLY="Vabaduse väljak,T1 keskus" python3 scripts/perf/places.py out.json
# Budget in one frame: 2.5 MP of textures, 4 MB of buffers, 2 programs; the place's own longest build step 16 ms.
# The two plain streets at the top are the yardstick: what the ordinary, staggered city sends (about 1 MP, 1 MB, 1 program a frame).
import asyncio, json, sys, os
from playwright.async_api import async_playwright
URL = os.environ.get('URL', 'http://127.0.0.1:5173/')
BUDGET = {'texMP': 2.5, 'bufMB': 4.0, 'prog': 2, 'step': 16}
PLACES = [('tavaline tänav, Mustamäe', -2400, 3600), ('tavaline tänav, kesklinn', 600, 600), ('Vabaduse väljak', 219, 330, 'vabaduse'), ('Lauluväljak', 3731, -923), ('Maarjamäe', 3974, -2204), ('A. Le Coq Arena', -438, 1724),
  ('Kristiine keskus', -1138, 1067), ('Viru värav ja Kaubamaja', 800, 60), ('Vanasadam', 900, -700), ('Lennujaam', 4500, 2400), ('Teletorn', 8300, -2600), ('T1 keskus', 2984, 1415, 't1show'), ('Linda terminal', 3300, 1482, 'linda'), ('Ülemiste seinamaal', 3875, 1610, 'mural'), ('Raudtee Tondi', -560, 3150, 'railway'), ('Peatus Saue', -10819, 12560, 'stops'), ('Peatus Hiiu', -3905, 6050, 'stops'),
  ('Vabaõhumuuseum', -5792, 652), ('Kiigeplats', -5742, 13, 'kiik'), ('Saaremaa tuulikud', -6050, 60), ('Vanaka rada', -3171, 5034, 'vanaka'), ('Nõmme mägi', -3300, 5236, 'nommeHill'), ('Nõmme turg', -3160, 5352, 'nommeTurg'), ('Lilleküla komando', -1405, 500), ('Kiirabi Retke tee', -1768, 3872), ('Bussipark', -4700, 3020), ('Harku stuntpark', -10680, 4260), ('Õismäe kardirada', -6493, 3381), ('Tabasalu kardirada', -10928, 2861), ('Tankla, Sõpruse', -3543, 4371), ('Pirita sild ja TOP', 6200, -3900), ('Männiku libedarada', -1860, 10870, 'ice'), ('Laitse libedarada', -21310, 29560, 'ice2')]
HOOK = """() => { const g = window.__game, gl = g.renderer.getContext(); const M = window.__M = { frame: 0, tex: 0, texPx: 0, texBig: 0, buf: 0, bufB: 0, prog: 0, perFrame: {}, loaf: [] };
 const F = () => M.perFrame[M.frame] || (M.perFrame[M.frame] = [0, 0, 0, 0, 0]);
 const wrap = (n, fn) => { const o = gl[n]; if (!o) return; gl[n] = function (...a) { try { fn(a); } catch {} return o.apply(this, a); }; };
 const px = a => { let w = 0, h = 0; if (typeof a[3] === 'number' && typeof a[4] === 'number' && a.length >= 9) { w = a[3]; h = a[4]; } else { const s = a[a.length - 1]; if (s && (s.width || s.videoWidth)) { w = s.width || s.videoWidth; h = s.height || s.videoHeight; } } return w * h; };
 wrap('texImage2D', a => { if ((a[1] | 0) !== 0) return; const p = px(a); M.tex++; M.texPx += p; M.texBig = Math.max(M.texBig, p); const f = F(); f[0]++; f[1] += p; });
 wrap('texSubImage2D', a => { if ((a[1] | 0) !== 0) return; const s = a[a.length - 1]; let p = 0; if (typeof a[4] === 'number' && typeof a[5] === 'number' && a.length >= 9) p = a[4] * a[5]; else if (s && s.width) p = s.width * s.height; M.tex++; M.texPx += p; M.texBig = Math.max(M.texBig, p); const f = F(); f[0]++; f[1] += p; });
 wrap('texStorage2D', a => {});
 wrap('texImage3D', a => { const p = a[3] * a[4] * a[5]; M.tex++; M.texPx += p; const f = F(); f[0]++; f[1] += p; });
 wrap('bufferData', a => { const d = a[1], b = typeof d === 'number' ? d : d && d.byteLength || 0; M.buf++; M.bufB += b; const f = F(); f[2]++; f[3] += b; });
 wrap('linkProgram', a => { M.prog++; F()[4]++; });
 const tick = () => { M.frame++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
 // who: the first time a mesh is drawn (that is when three.js sends its buffers and textures up), by the module that owns its group
 const owners = new Map(); for (const src of [window.__tr, g]) for (const k in src) { try { const v = src[k]; if (v && v.group && v.group.isObject3D && !owners.has(v.group)) owners.set(v.group, k); } catch {} }
 const first = new WeakSet(), seen = new WeakSet(); M.who = {}; let P = g.roads.group; while (Object.getPrototypeOf(P) && !Object.prototype.hasOwnProperty.call(P, 'onBeforeRender')) P = Object.getPrototypeOf(P);
 P.onBeforeRender = function () { if (first.has(this)) return; first.add(this); let b = 0, px = 0; const G = this.geometry; if (G && !seen.has(G)) { seen.add(G); for (const k in G.attributes) { const a = G.attributes[k], arr = a.array || (a.data && a.data.array); if (arr) b += arr.byteLength; } if (G.index) b += G.index.array.byteLength; }
  for (const m of [].concat(this.material || [])) { const t = m && m.map; if (t && !seen.has(t) && t.image && t.image.width) { seen.add(t); px += t.image.width * t.image.height; } }
  let o = this, n = '', top = this; while (o) { if (owners.has(o)) { n = owners.get(o); break; } if (o.parent && !o.parent.parent) top = o; o = o.parent; } if (!n) n = '?' + (top.name || top.type) + (top.parent ? top.parent.children.indexOf(top) : '');
  const W = M.who[M.frame] || (M.who[M.frame] = {}), q = W[n] || (W[n] = [0, 0, 0]); q[0]++; q[1] += b; q[2] += px; };
 try { new PerformanceObserver(L => { for (const e of L.getEntries()) { const sc = (e.scripts || []).map(x => [Math.round(x.duration), (x.invokerType || '') + ' ' + String(x.sourceURL || '').replace(/^.*\\/src\\//, '').replace(/\\?.*$/, '') + ':' + (x.sourceFunctionName || '')]).sort((a, b) => b[0] - a[0]).slice(0, 3); M.loaf.push([Math.round(e.duration), Math.round(sc.reduce((s, x) => s + x[0], 0)), sc]); } }).observe({ type: 'long-animation-frame', buffered: false }); } catch {}
 return true; }"""
STEPS = "() => { window.__M.steps = window.__tr.idleSteps; }"
RESET = "() => { const M = window.__M; M.tex = M.texPx = M.texBig = M.buf = M.bufB = M.prog = 0; M.perFrame = {}; M.loaf = []; M.f0 = M.frame; const i = window.__game.renderer.info; M.g0 = i.memory.geometries; M.t0 = i.memory.textures; M.p0 = i.programs.length; M.at = performance.now(); }"
READ = """(tag) => { const M = window.__M, i = window.__game.renderer.info, pf = Object.values(M.perFrame); const mx = k => pf.reduce((m, f) => Math.max(m, f[k]), 0);
 let wf = null, wb = 0; for (const f in M.who) if (+f > M.f0) { const t = Object.values(M.who[f]).reduce((s, q) => s + q[1] + q[2] * 4, 0); if (t > wb) { wb = t; wf = f; } }
 const who = wf ? Object.entries(M.who[wf]).sort((a, b) => (b[1][1] + b[1][2] * 4) - (a[1][1] + a[1][2] * 4)).slice(0, 6).map(([k, q]) => k + ' ' + q[0] + ' meshes ' + (Math.round(q[1] / 1e5) / 10) + ' MB ' + (Math.round(q[2] / 1e5) / 10) + ' MP') : [];
 const own = [0, 0, 0]; if (tag) for (const f in M.who) if (+f > M.f0 && M.who[f][tag]) { const q = M.who[f][tag]; own[0] = Math.max(own[0], q[0]); own[1] = Math.max(own[1], Math.round(q[1] / 1e5) / 10); own[2] = Math.max(own[2], Math.round(q[2] / 1e5) / 10); }
 let tris = 0, meshes = 0, mats = new Set(); const v = window.__game.vehicle.pos; let root = window.__game.roads.group; while (root.parent) root = root.parent;
 M.loaf.sort((a, b) => b[1] - a[1]);
 return { secs: Math.round((performance.now() - M.at) / 100) / 10, frames: M.frame - M.f0, tex: M.tex, texMP: Math.round(M.texPx / 1e5) / 10, texBigMP: Math.round(M.texBig / 1e5) / 10, buf: M.buf, bufMB: Math.round(M.bufB / 1e5) / 10, prog: M.prog, geo: i.memory.geometries - M.g0, texLive: i.memory.textures - M.t0, progLive: i.programs.length - M.p0,
  who, own, frameMax: { tex: mx(0), texMP: Math.round(mx(1) / 1e5) / 10, buf: mx(2), bufMB: Math.round(mx(3) / 1e5) / 10, prog: mx(4) }, calls: i.render.calls, tris: i.render.triangles, longest: M.loaf.slice(0, 4), scriptOver50: M.loaf.filter(l => l[1] > 50).length, scriptSum: M.loaf.reduce((s, l) => s + (l[1] > 50 ? l[1] : 0), 0), steps: M.steps ? Object.fromEntries(Object.entries(M.steps).map(([k, v]) => [k, [v[0], Math.round(v[1] * 10) / 10, v[2], v[3] || []]])) : {} }; }"""
QUIET = "() => { const g = window.__game, W = g.world, R = g.roads; return !W.jobs.length && !W.making.size && !(R.queue && R.queue.length) && !R.job && [...R.chunks.values()].every(c => c.group); }"
async def main():
    out, tier = (sys.argv[1] if len(sys.argv) > 1 else None), os.environ.get('TIER')
    only = [x.strip() for x in os.environ.get('ONLY', '').split(',') if x.strip()]; bad = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 640, 'height': 360}); pg.set_default_timeout(0)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(URL + '?notrack&nobake')
        for i in range(600):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(60):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        if tier is not None: await pg.evaluate("t => { const g = window.__game; if (g.setTier) g.setTier(+t, 'hand'); }", tier)
        await pg.wait_for_timeout(8000); await pg.evaluate(HOOK); await pg.evaluate(STEPS); await pg.wait_for_timeout(6000) # (what is in view now is 'first drawn' in these frames, not at the first place)
        R = {}
        for name, x, z, *tag in PLACES:
            if only and name not in only: continue
            await pg.evaluate(RESET); await pg.evaluate("([x, z]) => window.__game.vehicle.place(x, z, 0)", [x, z])
            ok = 0
            for k in range(75):
                await pg.wait_for_timeout(1000)
                ok = ok + 1 if await pg.evaluate(QUIET) and (not tag or await pg.evaluate("t => { const p = window.__tr[t]; return !p || p.state === undefined || p.state === 2; }", tag[0])) else 0 # (and the place itself built)
                if ok >= 5 and k > 12: break
            r = await pg.evaluate(READ, tag[0] if tag else None); R[name] = r; f = r['frameMax']; st = r['steps'].get(tag[0]) if tag else None; own = r['own']
            # a place with a tag (its name in the game's DEV handle) is judged by its own meshes' first frame and its own build steps: the frame's
            # total also holds whatever else came into view there (a parked car's model, shop boards, the street's own chunks) and is only printed
            if tag: over = (['bufMB'] if own[1] > BUDGET['bufMB'] else []) + (['texMP'] if own[2] > BUDGET['texMP'] else []) + (['step'] if st and st[1] > BUDGET['step'] else [])
            else: over = [k for k in ('texMP', 'bufMB', 'prog') if f[k] > BUDGET[k]]
            if over: bad.append(name + ': ' + ', '.join(over))
            print(name.ljust(26), 's', r['secs'], '| script>50ms', r['scriptOver50'], 'sum', r['scriptSum'], 'longest', [(l[1], l[2][0][1] if l[2] else '') for l in r['longest'][:2]], '| tex', r['tex'], r['texMP'], 'MP big', r['texBigMP'], '| buf', r['buf'], r['bufMB'], 'MB | prog', r['prog'], '| geo +', r['geo'], '| frameMax', r['frameMax'], '| own in one frame [meshes, MB, MP]', own, '| own steps', st, '| heaviest frame:', r['who'], '| OVER ' + ', '.join(over) if over else '', flush=True)
        if out: json.dump({'R': R, 'errs': errs}, open(out, 'w'))
        print('errors', errs[:5]); print('over the budget:', bad if bad else 'none')
        await b.close()
        if bad: sys.exit(1)
asyncio.run(main())
