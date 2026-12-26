# Every railway bridge and level crossing from above and from below, as height maps (26 Dec 2026, after Martin found the straight bank over the curved track at Tondi).
#   python3 scripts/rail/scan.py OUT.json [decks|crossings ...]     ONLY='[[x,z]]' some places only; PICS=dir writes a picture of each fault map
# The scene is drawn straight down into heights (ground, streets, bridges, the railway, platforms; no trees, wires, trains) and compared with the rails and with what a car stands on:
#   covered   something lies over the bed between the shoulders          sunk   the bed is missing there: a hole
#   void      nothing is drawn at all                                    phys   a car would stand higher or lower than what is seen
#   under.*   the same from under the deck's slab: over the streets there
import asyncio, json, os, sys
from playwright.async_api import async_playwright
JS = r"""async ([X, Z, R, deck, res]) => {
 const g = window.__game, W = g.world, RR = g.railway.R, T3 = window.__T3, wait = ms => new Promise(r => setTimeout(r, ms));
 g.freeze = false; g.loadBudget = 400; g.railway.clock = () => 1; if (!window.__at || Math.hypot(window.__at[0] - X, window.__at[1] - Z) > 60) { window.__at = [X, Z]; g.teleport(X + 542000, 6589000 - Z);
  const E = X + 542000, N = 6589000 - Z, ready = () => { const c = [...g.roads.chunks.values()].filter(c => Math.abs(c.e0 + 125 - E) < R + 125 && Math.abs(c.n0 + 125 - N) < R + 125); return c.length && c.every(c => c.group) && !W.jobs.length; };
  await wait(1500); for (let k = 0; k < 400 && !ready(); k++) await wait(150);
  const rq = () => g.railway.sq && [...g.railway.sq.values()].every(q => Math.max(Math.abs(X - q.x), Math.abs(Z - q.z)) - 250 > R + 20 || q.state === 2) && g.stops.quiet(X, Z);
  for (let k = 0; k < 300 && !rq(); k++) await wait(150);
  for (let k = 0; k < 100; k++) { g.structures.update(X, Z); if (g.structures.items.every(i => i.state !== 1)) break; await wait(150); } await wait(1200); }
 g.freeze = true;
 // ---- draw heights
 const r = g.renderer, n = Math.round(2 * R / res), V = window.__hm || (window.__hm = { mat: new T3.ShaderMaterial({ side: T3.DoubleSide, vertexShader: 'varying float h; void main(){ vec4 p = vec4(position,1.); \n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n p = modelMatrix * p; h = p.y; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(h,1.,0.,1.); }' }) });
 const keep = new Set(); const add = o => o && o.traverse(q => { if (q.isMesh && !q.isInstancedMesh && !q.isBatchedMesh) keep.add(q); });
 add(g.structures.group); add(g.railway.group); add(g.stops.group); add(g.crossings.G); for (const c of g.roads.chunks.values()) add(c.group); for (const c of W.chunks.values()) add(c.ground); for (const p of W.patches.values()) add(p.mesh);
 const shot = (yc) => { const rt = new T3.WebGLRenderTarget(n, n, { type: T3.FloatType, minFilter: T3.NearestFilter, magFilter: T3.NearestFilter }), cam = new T3.OrthographicCamera(-R, R, R, -R, 0, 900); cam.up.set(0, 0, -1); cam.position.set(X, yc, Z); cam.lookAt(X, yc - 1, Z); cam.updateMatrixWorld();
  const sc = new T3.Scene(); sc.overrideMaterial = V.mat; sc.matrixWorldAutoUpdate = false; const put = [];
  for (const m of keep) { let v = true; for (let q = m; q; q = q.parent) if (!q.visible) { v = false; break; } if (!v || m.material && (m.material.transparent && m.material.opacity < .5)) continue; const k = new T3.Mesh(m.geometry, V.mat); k.matrixAutoUpdate = false; k.matrixWorldAutoUpdate = false; m.updateWorldMatrix(true, false); k.matrixWorld.copy(m.matrixWorld); k.frustumCulled = false; sc.children.push(k); k.parent = sc; }
  const old = r.getRenderTarget(), ac = r.autoClear, cc = new T3.Color(); r.getClearColor(cc); const ca = r.getClearAlpha(); r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.autoClear = false; r.render(sc, cam); const b = new Float32Array(n * n * 4); r.readRenderTargetPixels(rt, 0, 0, n, n, b); r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = ac; r.shadowMap.autoUpdate = true; rt.dispose();
  return (x, z) => { const i = Math.floor((x - X + R) / res), j = Math.floor((Z + R - z) / res); if (i < 0 || j < 0 || i >= n || j >= n) return undefined; const k = (j * n + i) * 4; return b[k + 1] > .5 ? b[k] : null; }; };
 const H = shot(400), out = { covered: [], sunk: [], void: [], phys: [], lines: 0 }, P = [], Q = [], at = {};
 const put = (k, x, z, d) => (at[k] || (at[k] = [])).push([+x.toFixed(1), +z.toFixed(1), +d.toFixed(2)]);
 for (const L of RR.LINES) for (let i = 0; i + 1 < L.n; i++) { if (L.f[i] & 1 && L.f[i + 1] & 1) continue; const ax = L.P[i * 2], az = L.P[i * 2 + 1]; if (Math.max(Math.abs(ax - X), Math.abs(az - Z)) > R + 12) continue; const dx = L.P[i * 2 + 2] - ax, dz = L.P[i * 2 + 3] - az, l = Math.hypot(dx, dz), on = L.f[i] & 4 && L.f[i + 1] & 4;
  for (let s = 0; s < l; s += .5) { const x0 = ax + dx * s / l, z0 = az + dz * s / l, y = L.y[i] + (L.y[i + 1] - L.y[i]) * s / l; if (Math.max(Math.abs(x0 - X), Math.abs(z0 - Z)) > R - 3) continue; out.lines++;
   for (let o = -1.6; o <= 1.61; o += .4) { const x = x0 - dz / l * o, z = z0 + dx / l * o, h = H(x, z); if (h === undefined) continue; if (h === null) { put('void', x, z, 0); continue; } const d = h - (y - RR.HEAD); if (d > 5 && d < 8) continue; if (d > (on ? .55 : .32)) put('covered', x, z, d); else if (d < (on ? -.4 : -.15)) put('sunk', x, z, d);
    const p = W.ground(x, z, y + .8); if (Math.abs(p - h) > .22) put('phys', x, z, p - h); } } }
 for (let x = X - R + 1; x < X + R - 1; x += .5) for (let z = Z - R + 1; z < Z + R - 1; z += .5) if (H(x, z) === null) put('void', x, z, 0);
 // a lip in a street where it crosses the rails: what is drawn, and what a car's wheel meets
 if (deck < 0) for (let x = X - 14; x < X + 14; x += .4) for (let z = Z - 14; z < Z + 14; z += .4) { if (!g.roads.surface(x, z) || RR.railDist(x, z, 9) > 7) continue; const h = H(x, z), y0 = W.ground(x, z, (h ?? 0) + 1); for (const [a, b] of [[.4, 0], [0, .4]]) { if (!g.roads.surface(x + a, z + b)) continue; const h1 = H(x + a, z + b); if (h !== null && h1 !== null && Math.abs(h1 - h) > .13) put('lip', x, z, h1 - h); const y1 = W.ground(x + a, z + b, (h ?? 0) + 1); if (Math.abs(y1 - y0) > .13) put('bump', x, z, y1 - y0); } if (Math.abs(y0 - h) > .15) put('street', x, z, y0 - h); }
 if (deck >= 0) { const it = g.structures.items[deck], b = it.b, D = it.dbg, yT = Math.min(D.yA, D.yB) - 1.35, U = shot(yT), O = b.o, inO = (x, z) => { let c = false; for (let i = 0, j = O.length - 1; i < O.length; j = i++) if ((O[i][1] > z) !== (O[j][1] > z) && x < (O[j][0] - O[i][0]) * (z - O[i][1]) / (O[j][1] - O[i][1]) + O[i][0]) c = !c; return c; };
  let m = 0; for (let x = X - R + 1; x < X + R - 1; x += .4) for (let z = Z - R + 1; z < Z + R - 1; z += .4) { if (!inO(x, z)) continue; const h = U(x, z), p = W.ground(x, z, D.low + 1.2); m++; if (h === null || h === undefined) { put('under.void', x, z, 0); continue; } if (g.roads.surface(x, z)) { const d = h - p; if (d > .2) put('under.clip', x, z, d); else if (d < -.2) put('under.float', x, z, d); } } out.under = m; }
 for (const k in at) { const a = at[k]; a.sort((p, q) => Math.abs(q[2]) - Math.abs(p[2])); out[k] = [a.length, ...a.slice(0, 3), window.__all ? a : 0]; }
 g.freeze = false; return out; }"""
SITES = r"""(want) => { const g = window.__game, RR = g.railway.R, S = []; if (want.includes('decks')) g.structures.items.forEach((it, i) => { const b = it.b; if (!b.r.length) return; const xs = b.o.map(p => p[0]), zs = b.o.map(p => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2, R = Math.max(...xs.map(e => Math.abs(e - x)), ...zs.map(e => Math.abs(e - z))) + 60; const mine = b.r.filter(r => { const a = r[0], c = r[r.length - 1]; return RR.railDist((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 2.4) < 2.4; }).length; S.push(['deck ' + i + ' tracks ' + mine + '/' + b.r.length, x, z, Math.min(R, 170), i]); });
 if (want.includes('crossings')) RR.SITES.forEach((q, i) => S.push(['crossing ' + i, q[0], q[1], 34, -1])); return S; }"""
async def main():
    want = sys.argv[2:] or ['decks', 'crossings']; only = json.loads(os.environ.get('ONLY', 'null'))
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
        await pg.evaluate("async () => { const u = performance.getEntriesByType('resource').map(e => e.name).find(n => /deps\\/three\\.js/.test(n)); window.__T3 = await import(u); }")
        if os.environ.get('ALL'): await pg.evaluate('() => { window.__all = 1 }')
        S = await pg.evaluate(SITES, want); res = {}
        for q in S:
            if only and not any(abs(q[1] - o[0]) < 90 and abs(q[2] - o[1]) < 90 for o in only): continue
            r = await pg.evaluate(JS, [*q[1:], 0.2]); res[q[0]] = [q, r]
            print(q[0], round(q[1]), round(q[2]), {k: (v[0], v[1]) for k, v in r.items() if isinstance(v, list) and v}, flush=True)
        json.dump(res, open(sys.argv[1], 'w')); await b.close()
asyncio.run(main())
