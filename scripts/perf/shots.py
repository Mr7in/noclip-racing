# shots.py OUT_DIR [spot ...]   (URL = the game, default vite preview on :4173; TIER=0..4; VW / VH; WAIT ms)
# The reference shots of the visual upgrade: the game's own frame (chase camera, the player's car, the post pass on the
# look tiers) at fixed places, with the draw calls and triangles of that frame. Run it before and after a change and put
# the pictures side by side. A spot is "name" from SPOTS below or "name:x,z,yawDeg" (game metres, yaw as vehicle.place).
# Software WebGL: about a minute a spot. Editing a source file reloads a dev page and kills the run: use a preview build.
import asyncio, os, sys, json, base64
from playwright.async_api import async_playwright
SPOTS = {  # game x, z (x = E - 542000, z = 6589000 - N), yaw in degrees
    'sopruse': (-3000, 4205, 104), 'reidi': (2743, -705, 110), 'laagna': (8550, -1040, 112),
    'kristiine': (-936, 1039, None), 'pirita': (3507, -1216, None), 'ylemiste': (3331, 1572, None),
    'mustamae': (-2894, 3590, None), 'kadriorg': (2763, -180, None), 'vabaduse': (240, 356, None),
    'telliskivi': (-640, -362, None), 'lennusadam': (-140, -1653, None),
    'oismae': (-5403, 2535, None), 'nomme': (-2252, 5177, None), 'piritasild': (4706, -3403, None), 'toompea': (-50, 274, None),
    'vanasadam': (1457, -902, None),
}
OUT = sys.argv[1]; ASK = sys.argv[2:] or list(SPOTS)
W, H = int(os.environ.get('VW', 1280)), int(os.environ.get('VH', 720))
JS = """async ([x, z, yaw, WAITMS]) => {
 const g = window.__game, R = g.renderer, sleep = ms => new Promise(r => setTimeout(r, ms));
 g.freeze = false; g.loadBudget = 400;
 g.teleport(x + 542000, 6589000 - z);
 for (let k = 0; k < 600 && g.spawning; k++) await sleep(250);
 if (yaw !== null) g.vehicle.place(g.vehicle.pos.x, g.vehicle.pos.z, yaw * Math.PI / 180);
 await sleep(WAITMS);
 // one frame: count the scene pass, grab the canvas right after the game's own loop drew it
 const ren = R.render; let calls = 0, tris = 0;
 R.render = function (sc, cam) { const r = ren.call(this, sc, cam); if (sc === g.scene) { calls = R.info.render.calls; tris = R.info.render.triangles; } return r; };
 let url = null;
 for (let k = 0; k < 40 && !url; k++) { calls = 0; await new Promise(r => requestAnimationFrame(() => { if (calls) url = R.domElement.toDataURL('image/jpeg', 0.92); r(); })); }
 R.render = ren;
 const v = g.vehicle, q = v.quat;
 return { url, calls, tris, x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), yaw: +(2 * Math.atan2(q.y, q.w) * 180 / Math.PI).toFixed(1), tier: g.S.detail, env: g.carEnv ? [g.carEnv.mode, +g.carEnv.cost.toFixed(2), +g.carEnv.peak.toFixed(2), +(1 / g.carEnv.step).toFixed(0), g.carEnv.off, Math.round(g.carEnv.calls)] : null, geo: R.info.memory.geometries, tex: R.info.memory.textures, prog: R.info.programs.length };
}"""
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': W, 'height': H})
        pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        pg.on('console', lambda m: print('CONSOLE', m.text[:300], flush=True) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:4173/') + '?notrack' + os.environ.get('QS', '')) # QS: e.g. &batch=0
        for i in range(400):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()")
            await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.add_style_tag(content='body > *:not(canvas) { visibility: hidden !important }')
        # the tier by hand (the governor leaves a hand-picked tier alone) and the reflections' scene mode whatever it costs here
        if os.environ.get('TIER'): await pg.evaluate(f"() => {{ const g = window.__game; g.S.gfx = {os.environ['TIER']}; g.setTier({os.environ['TIER']}, 'hand'); if (g.carEnv) g.carEnv.force = true; }}")
        if os.environ.get('PRE'): await pg.evaluate(os.environ['PRE'])
        stats = {}
        for s in ASK:
            name, _, rest = s.partition(':')
            x, z, yaw = (float(v) for v in rest.split(',')) if rest else SPOTS[name]
            r = await pg.evaluate(JS, [x, z, yaw, int(os.environ.get('WAIT', '30000'))])
            url = r.pop('url')
            if url: open(f'{OUT}/{name}.jpg', 'wb').write(base64.b64decode(url.split(',')[1]))
            stats[name] = r; print(name, json.dumps(r), flush=True)
        json.dump(stats, open(f'{OUT}/stats.json', 'w'), indent=1)
        await b.close()
asyncio.run(main())
