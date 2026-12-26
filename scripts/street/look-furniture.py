# look-furniture.py OUT name:x,z,az,dist,height[,ty] ...   a free camera on places of the game (az: from which side, degrees, 0 = from +z), after the streets and the street things are built
# URL = a preview build (default :4173), TIER = 0..5. Software WebGL: about half a minute a place.
import asyncio, os, sys, json, base64
from playwright.async_api import async_playwright
JS = """async ([x, z, az, d, h, ty]) => {
 const g = window.__game, R = g.renderer, sleep = ms => new Promise(r => setTimeout(r, ms)), a = az * Math.PI / 180;
 g.freeze = false; g.loadBudget = 400; g.teleport(x + Math.sin(a) * (d + 9) + 542000, 6589000 - z - Math.cos(a) * (d + 9)); // the car stands behind the camera, not on the thing looked at
 for (let k = 0; k < 400 && g.spawning; k++) await sleep(250);
 const rw = g.raceway, rd = g.roads;
 const ready = () => [...rd.chunks.values()].filter(c => Math.abs(c.e0 + 125 - x - 542000) < 300 && Math.abs(c.n0 + 125 - 6589000 + z) < 300).every(c => c.group) && (!rw || rw.clusters.filter(c => Math.hypot(c.x - x, c.z - z) < 260).every(c => c.group || c.state > 1));
 for (let k = 0; k < 240 && !ready(); k++) await sleep(250);
 await sleep(+(%s));
 const cam = g.camera, ren = R.render, y = g.world.ground(x, z, 1e3 > 0 ? g.world.height(x, z) + 1 : 0); let url = null;
 R.render = function (sc, c) { if (sc === g.scene && c === cam) { cam.position.set(x + Math.sin(a) * d, y + h, z + Math.cos(a) * d); cam.lookAt(x, y + (ty ?? 0.7), z); cam.updateMatrixWorld(true); } return ren.call(this, sc, c); };
 for (let k = 0; k < 6; k++) await new Promise(r => requestAnimationFrame(() => { url = R.domElement.toDataURL('image/jpeg', 0.9); r(); }));
 R.render = ren;
 const near = []; for (const c of rw ? rw.cells.values() : []) for (const p of c) if (p.what && Math.hypot(p.x - x, p.z - z) < 25) near.push(p.what + (p.item.fallen ? '!' : '')); const n = {}; for (const w of near) n[w] = (n[w] || 0) + 1; return { url, ready: ready(), tier: g.S.detail, near: n };
}""" % os.environ.get('WAIT', '3000')
async def main():
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 960, 'height': 540})
        pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        pg.on('console', lambda m: print('CONSOLE', m.text[:int(os.environ.get('LOG', '400'))], flush=True) if m.type in ('error', 'warning') and not any(w in m.text for w in ('Failed to load', 'GPU stall', 'CORS', 'preload', 'stall ', 'AudioContext', 'cloneUniforms', 'non-indexed', 'KHR_', 'WebSocket', 'useProgram')) else None)
        await pg.goto(os.environ.get('URL', 'http://127.0.0.1:4173/') + '?notrack')
        for i in range(400):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.add_style_tag(content='body > *:not(canvas) { visibility: hidden !important }')
        t = os.environ.get('TIER', '4'); await pg.evaluate(f"() => {{ const g = window.__game; g.renderer.debug.checkShaderErrors = true; g.S.gfx = {t}; g.setTier({t}, 'hand'); }}")
        for s in sys.argv[2:]:
            n, r = s.split(':'); v = [float(q) for q in r.split(',')] + [0.7]
            o = await pg.evaluate(JS, v[:6]); url = o.pop('url'); print(n, o, flush=True)
            if url: open(f'{out}/{n}.jpg', 'wb').write(base64.b64decode(url.split(',')[1]))
        await b.close()
asyncio.run(main())
