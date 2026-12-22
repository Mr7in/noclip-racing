# Pictures of the replay's cameras from a made-up film in the real game (vite dev server on :5173):
#   python3 scripts/replay-shots.py OUT_PREFIX [tier] [WxH] [cam,cam] [speed km/h] [frame]
# The film: the car goes straight on from where the game starts, 10 s. A picture at a few times of it, the camera run up to it by hand at 60 steps a second (only the picture itself is drawn).
import asyncio, sys
from playwright.async_api import async_playwright
A = sys.argv + [None] * 7
P, TIER, (VW, VH), CAMS, KMH, FRAME = A[1], int(A[2] or 3), map(int, (A[3] or '960x540').split('x')), (A[4] or 'track,phone').split(','), float(A[5] or 90), A[6] or 'full'
FILM = """([kmh]) => { const g = window.__game, T = window.__tr, v = g.vehicle, r = T.rbuf, V = v.vpos.constructor, sp = kmh / 3.6; r.clear();
 const f = new V(Math.sin(v.yaw), 0, Math.cos(v.yaw)), o = v.vpos.clone(), y0 = v.vpos.y - g.world.ground(o.x, o.z, o.y);
 let y = o.y; for (let i = 0; i < 300; i++) { const s = (i / 30 - 5) * sp, p = o.clone().addScaledVector(f, s); p.y = y = g.world.ground(p.x, p.z, i ? y + 1 : o.y + 3) + y0;
  r.record(1 / 30 + 1e-6, { vpos: p, quat: v.quat, steer: 0, rpm: 4500, speed: sp, slide: 0, wheels: v.wheels.map(w => ({ omega: sp / 0.32, len: w.len })) }, 'shots', 0.6, 0); }
 // opened in the same breath: the next driven frame would start the film again
 dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK', key: 'k' })); if (T.replay) { T.replay.a = r.t0; T.replay.b = r.t1; } return [r.n, r.secs]; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': VW, 'height': VH}); pg.on('pageerror', lambda e: print('PAGEERROR', e)); pg.on('console', lambda m: print('CONSOLE', m.text[:300]) if m.type in ('error', 'warning') and 'GL Driver' not in m.text else None)
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.evaluate("([t]) => { window.__game.setTier(t, 'hand'); }", [TIER]); await pg.wait_for_timeout(25000)
        print('film', await pg.evaluate(FILM, [KMH]))
        await pg.wait_for_timeout(500)
        print('open', await pg.evaluate("([f]) => { const R = window.__tr.replay; if (!R) return null; R.play = false; return [R.a, R.b, R.cam]; }", [FRAME]))
        for _ in range({'full': 0, 'tall': 1, 'wide': 2}[FRAME]): await pg.keyboard.press('f')
        for cam in CAMS:
            for wide in ((False, True) if cam == 'phone' else (False,)):
                for at in (2.6, 4.2, 5.2, 7.5):
                    # the camera has its place from the start of the film; run it on by hand to the time wanted
                    r = await pg.evaluate("""async ([cam, wide, at, tall]) => { const T = window.__tr, R = T.replay, b = T.rbuf, g = window.__game, m = await import('/src/replay.js'), st = m.replayState(), ah = m.replayState(); key = c => dispatchEvent(new KeyboardEvent('keydown', { code: c })); if (R.play) key('Space'); while (R.cam !== cam) key('KeyC'); if (cam === 'phone' && R.R.hand.wide !== wide) key('KeyV'); R.R.hand.k = wide ? 1 : 0;
                      if (R.R[cam]) { R.R[cam].set = false; R.R[cam].side = 1; } R.R.cut = true; const N = Math.round(at * 60);
                      for (let k = 0; k <= N; k++) { const t = b.t0 + k / 60; m.replayCamera(g.camera, cam, b.at(t, st), (x, z, y) => g.world.ground(x, z, y), R.R, 1 / 60, tall, (o, d, f) => g.world.raycast(o, d, f), s => b.at(Math.min(b.t1, t + s), ah)); }
                      R.t = b.t0 + at; R.idle = 9; for (let k = 0; k < 3; k++) await new Promise(requestAnimationFrame);
                      const c = g.camera.position, p = st.pos; return ['fov', +g.camera.fov.toFixed(1), 'phone', +R.R.hand.fov.toFixed(1), 'car', Math.round(c.distanceTo(p)) + ' m']; }""", [cam, wide, at, FRAME == 'tall'])
                    n = f"{P}-{cam}{'-side' if wide else ''}-{at}.jpg"; await pg.screenshot(path=n, type='jpeg', quality=85); print(n, r, flush=True)
        await b.close()
asyncio.run(main())
