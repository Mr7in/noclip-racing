# Pictures and the frame's cost of the concert at Lauluväljak (src/concert.js) in the real game, headless.
#   npx vite --port 5173      python3 scripts/concert/shots.py out_prefix [tier] [views json]
import asyncio, json, sys, math
from playwright.async_api import async_playwright
TIER = int(sys.argv[2]) if len(sys.argv) > 2 else 4
O, D, N = (3755.5, -924), (-.383, .924), (.924, .383)
def view(name, s, m, ts=0, tm=31):   # the car at ( s, m ), its nose to ( ts, tm )
    x, z = O[0] + D[0] * s + N[0] * m, O[1] + D[1] * s + N[1] * m; ds, dm = ts - s, tm - m; hx, hz = D[0] * ds + N[0] * dm, D[1] * ds + N[1] * dm
    return (name, round(x, 1), round(z, 1), round(math.degrees(math.atan2(hx, hz)), 1))
VIEWS = [view(*v) for v in (json.loads(sys.argv[3]) if len(sys.argv) > 3 else [('lawn', 0, 104), ('barrier', 3, 52), ('side', 44, 58), ('top', -8, 172), ('among', 22, 88), ('behind', -30, 60, 0, 120)])]
GO = """async ([x, z, yaw, tier]) => {
 const g = window.__game, T = window.__tr, C = T.concert; if (g.setTier) g.setTier(tier, 'hand');
 g.freeze = false; g.vehicle.place(x, z, yaw * Math.PI / 180); g.loadBudget = 400;
 const sleep = ms => new Promise(r => setTimeout(r, ms));
 for (let k = 0; k < 60 && !(C.state >= 2 && (tier < 3 || C.cars)); k++) await sleep(2000);
 await sleep(9000);
 return { state: C.state, live: C.live, d: Math.round(C.d), k: +C.k.toFixed(2), song: C.now.song && C.now.song.name, t: Math.round(C.now.t), on: C.now.on, tris: C.tris, cars: !!C.cars, video: C.screens ? C.screens.map(s => !!s.tex) : null, y: +g.vehicle.pos.y.toFixed(2) };
}"""
COST = """async () => {
 const g = window.__game, T = window.__tr, R = g.renderer, Q = T.concert, sleep = ms => new Promise(r => setTimeout(r, ms));
 let calls = 0, C = [], Tr = [];
 const orig = R.renderBufferDirect.bind(R), ren = R.render;
 R.renderBufferDirect = (cam, sc, geo, mat, obj, grp) => { calls++; return orig(cam, sc, geo, mat, obj, grp); };
 R.render = function (sc, cam) { const r = ren.call(this, sc, cam); if (sc === g.scene) { C.push(calls); Tr.push(R.info.render.triangles); calls = 0; } return r; };
 const mid = a => a.slice().sort((p, q) => p - q)[a.length >> 1] || 0, out = {};
 const up = Q.update.bind(Q);
 for (const on of [true, false]) { if (!on) { Q.update = () => {}; Q.group.visible = false; } C = []; Tr = []; calls = 0; await sleep(5000); out[on ? 'with' : 'without'] = [mid(C), mid(Tr)]; Q.update = up; }
 R.renderBufferDirect = orig; R.render = ren; return out;
}"""
CHECK = """() => { const T = window.__tr, W = T.world, V = T.camera.position.constructor, O = [3755.5, -924], D = [-.383, .924], N = [.924, .383];
 const P = (s, m, y) => new V(O[0] + D[0]*s + N[0]*m, y, O[1] + D[1]*s + N[1]*m), y0 = T.concert.y0 || 12, hit = (s, m, h, r) => { const c = W.closest(P(s, m, y0 + h), r); return c ? +c.distance.toFixed(2) : null; };
 return { deck: hit(0, 31, 1, 3), barrier: hit(0, 44.6, 0.6, 3), mixer: hit(0, 73, 1, 3), screen: hit(21.6, 37.5, 1, 3), openSquare: hit(0, 50, 0.6, 3), aisle: hit(0, 100, 0.6, 2) }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 640}); pg.on('pageerror', lambda e: print('PAGEERROR', e)); pg.on('console', lambda m: print('CONSOLE', m.text[:400]) if m.type in ('error', 'warning') and ('concert' in m.text or 'THREE' in m.text or 'shader' in m.text.lower()) else None)
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(300):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        for name, x, z, yaw in VIEWS:
            r = await pg.evaluate(GO, [x, z, yaw, TIER]); print(name, json.dumps(r, ensure_ascii=False), flush=True)
            await pg.screenshot(path=f'{sys.argv[1]}{name}.png')
            if name in ('lawn', 'barrier'): print('   cost', await pg.evaluate(COST), flush=True)
        print('checks', await pg.evaluate(CHECK))
        await b.close()
asyncio.run(main())
