# Drives over every surface, along a wall, through a bush and into a wall and a tree in a real browser, and measures what is heard
# (the game's output, the slots' levels, the one-shots). Dev server first: npx vite --port 5199. python3 scripts/audio/play-world.py OUT_DIR
import asyncio, os, sys, base64, json
import numpy as np
from playwright.async_api import async_playwright
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
READY = "() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"
SETUP = """() => { const g = window.__game, a = g.audio, c = a.ctx; window.__log = {}; window.__rec = null;
  const v0 = a.vary.bind(a); a.vary = (k, ...r) => { __log[k] = (__log[k] || 0) + 1; return v0(k, ...r); };
  const sp = c.createScriptProcessor(4096, 1, 1); a.comp.connect(sp); sp.connect(c.destination); sp.onaudioprocess = e => { if (window.__rec) window.__rec.push(e.inputBuffer.getChannelData(0).slice()); };
  window.__sp = sp; return [c.state, c.sampleRate, a.ws && a.ws.ready, Object.keys(a.bufs).length]; }"""
# the nearest place where the car can run 30 m on one kind of ground; or a wall / a bush / a tree ahead
FIND = """want => { const g = window.__game, W = g.world, p = g.vehicle.pos;
  if (want.bush) { let best = null, bd = 1e9; for (const c of W.chunks.values()) { const T = c.treeData; if (!T) continue; for (let i = 0; i < T.n; i++) { if (T.gone[i]) continue; const d = Math.hypot(T.x[i] - p.x, T.z[i] - p.z); if (d < bd && W.bushAt(T.x[i], T.z[i], T.y[i]) >= 0 && !W.treesNear(T.x[i] + 1.5, T.z[i] - 6, 3.5, []).length) { bd = d; best = [T.x[i] + 1.5, T.z[i] - 9, 0]; } } } return best; }
  for (let r = 6; r < 420; r += 4) for (let k = 0; k < 40; k++) { const a = k / 40 * 6.2832, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    if (want.s !== undefined) { if (W.surface(x, z) !== want.s) continue; for (let q = 0; q < 16; q++) { const y = q / 16 * 6.2832; let ok = true; for (let d = 0; d <= 26 && ok; d += 2) { ok = W.surface(x + Math.sin(y) * d, z + Math.cos(y) * d) === want.s && !W.treesNear(x + Math.sin(y) * d, z + Math.cos(y) * d, 1.6, []).length; } if (ok) return [x, z, y]; } }
    else if (want.tree) { const T = W.treesNear(x, z, 3, []).filter(t => t.c !== undefined)[0]; if (T) return [T.x, T.z - 10, 0]; }
    else if (want.wall) { const o = p.clone(); o.set(x, W.ground(x, z, p.y) + 1, z); const s = W.surface(x, z); if (s !== 1 && s !== 2 && s !== 7) continue; for (let q = 0; q < 8; q++) { const y = q / 8 * 6.2832, d = p.clone().set(Math.sin(y), 0, Math.cos(y)), h = W.raycast(o, d, 16); if (h && h.distance > 8) return [x, z, y]; } } }
  return null; }"""
RUN = """async ([x, z, y, sp, secs]) => { const g = window.__game, v = g.vehicle, w = g.audio.ws; for (const k in __log) delete __log[k]; v.place(x, z, y); await new Promise(r => setTimeout(r, 300));
  v.vel.set(Math.sin(y) * sp, 0, Math.cos(y) * sp); window.__rec = []; const top = {}, t0 = performance.now(); let n = 0; const kicks = [], kn = w.wheels.bind(w); w.wheels = (dt, v, s) => { for (const q of v.wheels) if (q.kick > 0.3) kicks.push(+q.kick.toFixed(2)); kn(dt, v, s); };
  while (performance.now() - t0 < secs * 1000) { await new Promise(r => requestAnimationFrame(r)); n++; for (const k in w.roll) top[k] = Math.max(top[k] || 0, w.roll[k].lv); top.metal = Math.max(top.metal || 0, w.metal.lv); top.stone = Math.max(top.stone || 0, w.stone.lv); top.leaves = Math.max(top.leaves || 0, w.leaves.lv); top.meadow = w.meadow ? +w.meadow.g.gain.value.toFixed(3) : -1; }
  const L = window.__rec; window.__rec = null; const f = new Float32Array(L.reduce((a, b) => a + b.length, 0)); let o = 0; for (const b of L) { f.set(b, o); o += b.length; }
  let e = 0, pk = 0; for (const s of f) { e += s * s; pk = Math.max(pk, Math.abs(s)); } const b = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  for (const k in top) top[k] = +top[k].toFixed(3); delete w.wheels; kicks.sort((a, b) => b - a); return { kicks: kicks.length, k: kicks.slice(0, 12), frames: n, end: +v.speed.toFixed(1), surf: v.wheels.map(w => w.surf), hit: v.hitKind, rms: +(20 * Math.log10(Math.sqrt(e / f.length) + 1e-9)).toFixed(1), peak: +pk.toFixed(2), top, takes: { ...__log }, pcm: btoa(s) }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or '/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 480, 'height': 270})
        seen = set(); pg.on('pageerror', lambda e: (str(e) in seen) or (seen.add(str(e)), print('PAGEERROR', e)))
        await pg.goto(os.environ.get('URL', 'http://localhost:5199/') + '?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate(READY): break
        for i in range(120):
            await pg.evaluate("() => { window.__game.audio.unlock(); window.__game.startGame() }"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.evaluate("() => { const g = window.__game; g.S.music = 0; g.audio.musicLevel(); g.setTier(0, 'hand') }")
        for i in range(60):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game.audio.ws && window.__game.audio.ws.ready)"): break
        print('setup', await pg.evaluate(SETUP)); await pg.wait_for_timeout(20000)
        SEL = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
        for name, want, sp, secs in [q for q in [('asphalt', {'s': 1}, 22, 2), ('cruise', {'s': 1}, 12, 6), ('paving', {'s': 2}, 12, 2), ('setts', {'s': 4}, 12, 2), ('gravel', {'s': 3}, 14, 2), ('grass', {'s': 0}, 12, 2), ('earth', {'s': 5}, 12, 2), ('hard', {'s': 7}, 12, 2), ('bush', {'bush': 1}, 11, 2.5), ('tree', {'tree': 1}, 14, 3), ('wall', {'wall': 1}, 13, 3), ('still', {'s': 1}, 0, 2)] if not SEL or q[0] in SEL]:
            at = await pg.evaluate(FIND, want)
            if not at: print(name, 'not found near'); continue
            r = await pg.evaluate(RUN, [*at, sp, secs]); pcm = np.frombuffer(base64.b64decode(r.pop('pcm')), np.float32); np.save(f'{OUT}/{name}.npy', pcm); print(name, json.dumps(r))
        await b.close()
asyncio.run(main())
