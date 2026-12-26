# Drives the Vanaka trail in the real game and takes pictures on the way: python3 scripts/vanaka/shots.py OUT_PREFIX [tier] [bar] [station,station ...]     (vite on :5173)
# Between the pictures the car is driven without drawing by the robot's own rule (scripts/vanaka/robot.mjs); a picture is the player's own view.
# Then, from a free camera with FREE="name:x,y,z,tx,ty,tz ..." in the environment. SIZE=1280x720.
import asyncio, base64, json, os, sys
from playwright.async_api import async_playwright
P, TIER, BAR = sys.argv[1], int((sys.argv + [3] * 3)[2]), float((sys.argv + [3, 1.2, 1.2])[3]) if len(sys.argv) > 3 else 1.2
ST = [int(q) for q in (sys.argv[4] if len(sys.argv) > 4 else '5,44,56,75,99,134,170,215,255,300,350').split(',') if q]
W, H = map(int, os.environ.get('SIZE', '1280x720').split('x'))
GO = """async ([to, bar]) => { const G = window.__game, v = G.vehicle, V = await import('/src/vanaka-core.js'), L = V.LINE; G.freeze = true; v.bar = v.barT = bar; let still = 0, best = 0, back = 0, off = 0, n = 0, hard = 0; const w0 = performance.now(); let steps = 0;
 for (let t = 0; t < 240; t += 1 / 60) { const [s] = V.along(v.pos.x, v.pos.z); if (s >= to) break; if (v.flooded) return { flooded: s };
  if (s > best + .5) { best = s; still = 0; } else still += 1 / 60; if (still > 5 && back <= 0) { back = 2.2; still = 0; n++; off = [0, .7, -.7, 1.1, -1.1][n % 5]; if (n > 6) return { stuck: s }; } back -= 1 / 60;
  const p = L[Math.min(L.length - 1, s + 5)], q = L[Math.min(L.length - 1, s + 6)], tx = q[0] - p[0], tz = q[1] - p[1], l = Math.hypot(tx, tz) || 1, ax = p[0] + tz / l * off, az = p[1] - tx / l * off;
  let e = Math.atan2(ax - v.pos.x, az - v.pos.z) - v.yaw; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI; const w = 1.6 * (s > 150 && s < 262 ? 2.2 : 1);
  v.update(1 / 60, back > 0 ? { throttle: 0, brake: .8, steer: 0, handbrake: false, analog: true } : { throttle: v.speed < w ? 1 : .2, brake: v.speed > w * 1.6 ? .4 : 0, steer: Math.max(-1, Math.min(1, e * 2.2)), handbrake: false, analog: true }); if (window.__game.offroad) window.__game.offroad.tick(1 / 60, true); steps++;
  if (steps % 200 === 0) await new Promise(r => setTimeout(r, 0)); }
 return { at: Math.round(V.along(v.pos.x, v.pos.z)[0]), tries: n, low: v.low, locks: v.locks, bar: v.bar, y: +v.pos.y.toFixed(2), over: +(v.pos.y - G.world.ground(v.pos.x, v.pos.z, v.pos.y)).toFixed(2), ms: +((performance.now() - w0) / Math.max(1, steps)).toFixed(2) }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': W, 'height': H}); pg.set_default_timeout(0); pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True)); pg.on('console', lambda m: print('CONSOLE', m.text[:300], flush=True) if 'vanaka' in m.text or 'offroad' in m.text else None)
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(400):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(160):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.evaluate("""async () => { const g = window.__game, V = await import('/src/vanaka-core.js'), a = V.GATES[0], b = V.LINE[4], c = V.LINE[7]; g.selectCar('defender'); for (let i = 0; i < 100 && (g.vehicle.spec.id !== 'defender' || !g.vanaka || g.vanaka.state !== 2); i++) { if (i === 0 || i === 30) g.vehicle.place(b[0], b[1], Math.atan2(c[0] - b[0], c[1] - b[1])); await new Promise(r => setTimeout(r, 1000)); } g.vehicle.place(b[0], b[1], Math.atan2(c[0] - b[0], c[1] - b[1])); }""")
        if os.environ.get('CLEAN'): await pg.add_style_tag(content='body > *:not(canvas):not(#app){visibility:hidden!important} canvas:not(:first-of-type){visibility:hidden!important}')
        await pg.evaluate("t => window.__game.setTier(t, 'hand')", TIER); await pg.wait_for_timeout(20000)
        print('start', await pg.evaluate("() => { const g = window.__game, v = g.vehicle; return { car: v.spec.id, x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), y: +v.pos.y.toFixed(2), yaw: +v.yaw.toFixed(2), state: g.vanaka && g.vanaka.state, masked: g.vanaka && !!g.vanaka.masked } }"), flush=True)
        for s in ST:
            r = await pg.evaluate(GO, [s, BAR]); await pg.evaluate("() => { window.__game.freeze = false; }"); await pg.wait_for_timeout(7000)
            await pg.screenshot(path=f'{P}{s:03d}.jpg', type='jpeg', quality=88); print(s, json.dumps(r), await pg.evaluate("() => { const i = window.__game.renderer.info.render; return [i.calls, i.triangles]; }"), flush=True)
        for a in os.environ.get('FREE', '').split():
            name, v = a.split(':'); v = [float(q) for q in v.split(',')]
            r = await pg.evaluate("""([x, y, z, a, b, c, W, H]) => { const g = window.__game, C = g.camera; g.freeze = true; C.fov = 55; C.aspect = W / H; C.near = .2; C.far = 4000; C.up.set(0, 1, 0); C.position.set(x, y, z); C.lookAt(a, b, c); C.updateProjectionMatrix(); g.renderer.setSize(W, H, false); g.renderer.render(g.scene, C); return g.renderer.domElement.toDataURL('image/jpeg', .9); }""", v[:6] + [W, H])
            open(f'{P}{name}.jpg', 'wb').write(base64.b64decode(r.split(',')[1]))
        await b.close()
asyncio.run(main())
