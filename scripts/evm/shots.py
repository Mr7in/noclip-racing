# Pictures of the Open Air Museum from a free camera: python3 scripts/evm/shots.py out_prefix tier name:x,y,z,tx,ty,tz ...   (vite on :5173; the car stands at the target)
import asyncio, base64, json, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 720}); pg.set_default_timeout(0); pg.on('pageerror', lambda e: print('PAGEERROR', e)); pg.on('console', lambda m: print('CONSOLE', m.text[:300]) if 'concert' in m.text or 'landmark' in m.text else None)
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(400):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        last = None
        for a in sys.argv[3:]:
            name, v = a.split(':'); v = [float(q) for q in v.split(',')]; car = v[6:8] if len(v) > 6 else [v[3], v[5]]
            await pg.evaluate("([x, z, t]) => { const g = window.__game; g.freeze = false; g.setTier(t, 'hand'); g.vehicle.place(x, z, window.__yaw || 0); g.loadBudget = 400; }", [*car, int(sys.argv[2])])
            await pg.wait_for_timeout(28000 if car != last else 3000); last = car
            if name[0] == '_': await pg.screenshot(path=f'{sys.argv[1]}{name}.png'); continue  # as the player sees it: the car's own camera
            r = await pg.evaluate("""([x, y, z, a, b, c]) => { const g = window.__game, K = window.__tr.kiik, C = g.camera; g.freeze = true; C.fov = 60; C.aspect = 16 / 9; C.near = .2; C.far = 4000; C.up.set(0, 1, 0); C.position.set(x, y, z); C.lookAt(a, b, c); C.updateProjectionMatrix();
              g.renderer.setSize(1280, 720, false); g.renderer.render(g.scene, C); return [ { d: Math.round(K.d), k: +K.k.toFixed(2), on: K.now.on, t: Math.round(K.now.t), amp: +K.amp.toFixed(2), artist: !!K.artist, cars: g.roads.parked.mesh?g.roads.parked.mesh.instanceCount:0, tier: K.tier(), calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }, g.renderer.domElement.toDataURL('image/jpeg', .9) ]; }""", v[:6])
            print(name, json.dumps(r[0])); open(f'{sys.argv[1]}{name}.jpg', 'wb').write(base64.b64decode(r[1].split(',')[1]))
        await b.close()
asyncio.run(main())
