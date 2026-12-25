# shaders.py : which shader programs are linked ON A DRAWN FRAME (not warmed ahead), and whose materials they are.
#
# A program linked inside renderer.render() stops the picture: 50..80 ms each on Windows as a rule, 0.4..1.1 s for the big ones (Martin's desktop,
# 24 Dec 2026: 1.14 s and 0.97 s on Pirita tee, 8 s with a cold shader cache). Everything about to appear should come through warmUp() / stagger()
# (main.js, reveal.js), which compile off the frame. This drives the first SECS seconds of a benchmark drive and lists every program that did not.
#
#   python3 scripts/perf/shaders.py [out.json]      (dev server on :5173)   TIER=4 ROUTE=city SECS=40
#   REAL=1   the level is saved before the page loads and nothing is warmed by hand: a player's own order of things (start, drive, benchmark)
#   TOUR=places.json python3 scripts/perf/shaders.py   instead of a drive, the car is put at each [name, x, z] of the list (places off the routes)
#
# Each row: the second of the drive, 'render' or 'warm', the material's type and name, the scene and target it was drawn into, and the mesh that
# first used it with its ancestors' names. What the list means is not timing: swiftshader's milliseconds say nothing, the count and the names do.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
TIER = int(os.environ.get('TIER', '4')); ROUTE = os.environ.get('ROUTE', 'city'); SECS = int(os.environ.get('SECS', '40')); TOUR = os.environ.get('TOUR', ''); REAL = os.environ.get('REAL', '')
HOOK = """() => { const R = window.__tr.renderer, S = window.__tr.scene, M = window.__SH = { tried: new Set(), had: R.info.programs.map(p => p.cacheKey), rows: [], mode: '', scene: null, last: null, t0: performance.now() };
 // the material a program is being made for: every material's onBeforeCompile is called just before (three.js initMaterial)
 let m = null; S.traverse(o => { if (!m && o.isMesh) m = [].concat(o.material)[0]; }); let P = m; while (P && !Object.prototype.hasOwnProperty.call(P, 'onBeforeCompile')) P = Object.getPrototypeOf(P);
 const base = P.onBeforeCompile, own = new WeakMap();
 Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { const f = own.get(this) || base, self = this; const w = function (prm) { M.last = self; M.prm = prm; return f.apply(self, arguments); }; w.toString = () => f.toString(); return w; /* (its text is part of the program's key) */ }, set(f) { own.set(this, f); } });
 const who = mat => { let hit = null; const seek = sc => sc && sc.traverse(o => { if (!hit && (o.isMesh || o.isPoints || o.isLine || o.isSprite) && [].concat(o.material).includes(mat)) hit = o; }); seek(M.scene); if (!hit) seek(S);
  if (!hit) return ''; const names = []; let o = hit; const owners = new Map(); for (const src of [window.__tr, window.__game]) for (const k in src) { try { const v = src[k]; if (v && v.group && v.group.isObject3D) owners.set(v.group, k); if (v && v.isObject3D) owners.set(v, k); } catch {} }
  while (o) { if (owners.has(o)) names.push('[' + owners.get(o) + ']'); else if (o.name) names.push(o.name); o = o.parent; } return (hit.isInstancedMesh ? 'instanced ' : '') + names.slice(0, 5).join(' < '); };
 const meshOf = mat => { let hit = null; S.traverse(o => { if (!hit && o.material && [].concat(o.material).includes(mat)) hit = o; }); if (!hit) return 'no mesh in the scene'; const g = hit.geometry; return hit.type + ' ' + (hit.name || '') + ' v' + (g && g.attributes.position ? g.attributes.position.count : 0) + ' rw' + hit.userData.rw + ' rv' + hit.userData.rv + ' sh' + hit.userData.sh + ' cast' + hit.castShadow + ' recv' + hit.receiveShadow + ' matver' + mat.version + ' ' + (mat.name || '') + ' at ' + [hit.matrixWorld.elements[12], hit.matrixWorld.elements[14]].map(Math.round); };
 const arr = R.info.programs, push = arr.push;
 arr.push = function (p) { const mat = M.last, q = M.prm || {}; M.last = null; M.prm = null; const tg = R.getRenderTarget();
  const fl = ['instancing', 'instancingColor', 'map', 'alphaMap', 'alphaTest', 'skinning', 'morphTargets', 'vertexColors', 'fog', 'envMap', 'shadowMapEnabled', 'flatShading', 'doubleSided', 'transmission', 'clearcoat', 'normalMap', 'emissiveMap', 'aoMap', 'lightMap', 'useDepthPacking', 'premultipliedAlpha'].filter(k => q[k]).join(' ') + (q.numDirLights !== undefined ? ' dir' + q.numDirLights + ' pt' + q.numPointLights + ' sh' + q.numDirLightShadows + ' clip' + q.numClippingPlanes + ' tone' + q.toneMapping + ' out:' + q.outputColorSpace : '');
  M.rows.push({ t: Math.round((performance.now() - M.t0) / 100) / 10, mode: M.mode || 'other', type: mat ? mat.type : p.name, name: mat ? (mat.name || '') : '', key: (p.cacheKey || '').length,
   scene: M.scene ? (M.scene === S ? 'city' : (M.scene.name || 'other scene')) : '', target: tg ? (tg.isWebGLCubeRenderTarget ? 'cube ' : '') + tg.width + 'x' + tg.height : 'screen', who: mat ? who(mat) : '', fl, ld: window.__tr.loading, tried: mat ? (M.tried.has(mat.uuid) ? 1 : 0) : -1, mesh: mat ? meshOf(mat) : '', id: mat ? mat.uuid : '', ck: p.cacheKey, uni: mat && mat.uniforms ? Object.keys(mat.uniforms).slice(0, 8).join(',') : '', frag: mat && mat.fragmentShader ? mat.fragmentShader.replace(/\s+/g, ' ').slice(0, 160) : '' });
  return push.apply(this, arguments); };
 const render = R.render.bind(R), compile = R.compile.bind(R);
 R.render = function (sc, cam) { const was = M.mode, ws = M.scene; if (!was) M.mode = 'render'; M.scene = sc; try { return render(sc, cam); } finally { M.mode = was; M.scene = ws; } };
 R.compile = function (sc, cam, target) { const was = M.mode, ws = M.scene; M.mode = 'warm'; M.scene = target || sc; sc.traverse(o => { for (const m of [].concat(o.material || [])) if (m) M.tried.add(m.uuid); }); try { return compile(sc, cam, target); } finally { M.mode = was; M.scene = ws; } }; }"""
async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shaders.json'
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 960, 'height': 400}); pg.set_default_timeout(60000); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        if REAL: await pg.add_init_script("try { localStorage.setItem('tsoit2.gfx', '%d'); } catch (e) {}" % TIER) # the level is the saved one from the page's start, as on a player's device
        await pg.goto('http://127.0.0.1:5173/?notrack&nobake', wait_until='commit')
        for i in range(120):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning && window.__tr)"): break
        for i in range(60):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        if REAL: await pg.wait_for_timeout(15000)
        else:
            await pg.evaluate('t => window.__tr.pinTier(t)', TIER); await pg.wait_for_timeout(25000); await pg.evaluate('() => { window.__tr.warmScene(); }') # (what a device that starts at this level has from its first drive: everything loaded compiled behind the loading screen)
            await pg.wait_for_timeout(15000)
        await pg.evaluate(HOOK) # (at the level first, as the device is: a level change links everything anew)
        if TOUR:
            # a tour: the car is put at each place of the list in turn (a place's meshes arrive at once that way; what counts is whether a program is linked on the frame)
            QUIET = "() => { const g = window.__game, W = g.world, R = g.roads; return !W.jobs.length && !W.making.size && !(R.queue && R.queue.length) && !R.job && [...R.chunks.values()].every(c => c.group); }"
            for name, x, z in json.load(open(TOUR)):
                await pg.evaluate("s => { window.__SH.rows.push({ mark: s, t: Math.round((performance.now() - window.__SH.t0) / 100) / 10 }); }", name)
                await pg.evaluate("([x, z]) => window.__game.vehicle.place(x, z, 0)", [x, z]); ok = 0
                for k in range(24):
                    await pg.wait_for_timeout(1000); ok = ok + 1 if await pg.evaluate(QUIET) else 0
                    if ok >= 4 and k > 10: break
                print(name, k, 'on a frame so far', await pg.evaluate("() => window.__SH.rows.filter(r => r.mode === 'render').length"), 'level', await pg.evaluate('() => window.__game.S ? window.__game.S.detail : -1'), flush=True)
        else:
            await pg.evaluate("([t, r]) => window.__tr.benchStart(t, r)", [TIER, ROUTE])
            state = ''
            for i in range(900):
                await pg.wait_for_timeout(1000)
                st = await pg.evaluate("() => { const b = window.__tr.bench; return b ? [b.state, Math.round(b.s || 0)] : ['?', 0]; }")
                if st[0] != state: state = st[0]; print('bench', st, 'programs so far', await pg.evaluate("() => window.__SH.rows.length"), flush=True); await pg.evaluate("s => { window.__SH.rows.push({ mark: s, t: Math.round((performance.now() - window.__SH.t0) / 100) / 10 }); }", state)
                if st[0] == 'run' and st[1] > SECS * 36: break
                if st[0] == '': break
        rows = await pg.evaluate("() => window.__SH.rows")
        json.dump({'rows': rows, 'depthBefore': await pg.evaluate('() => window.__SH.had')}, open(out, 'w'), indent=1)
        on = [r for r in rows if r.get('mode') == 'render']
        print(len(rows), 'rows;', len(on), 'programs linked on a drawn frame;', len([r for r in rows if r.get('mode') == 'warm']), 'warmed;', len([r for r in rows if r.get('mode') == 'other']), 'elsewhere')
        for r in rows:
            if 'mark' in r: print('  ----', r['mark'], 'at', r['t'], 's'); continue
            if r['mode'] != 'warm': print('  %6.1f %-6s %-22s %-24s %-11s %-14s %s' % (r['t'], r['mode'], r['type'][:22], r['name'][:24], r['scene'][:11], r['target'], r['who'][:60]), '|', r.get('fl', '')[:150])
        if errs: print('errors', errs[:3])
        await b.close()
asyncio.run(main())
