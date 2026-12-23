# Pictures and the frame's cost of the working quarry (src/quarry-works.js) in the real game, headless.
#   NODE_USE_ENV_PROXY=1 npx vite --config <a config that serves /city> --port 5173
#   python3 scripts/stuntpark/works-shots.py out_prefix [tier]
import asyncio, json, sys
from playwright.async_api import async_playwright
TIER = int(sys.argv[2]) if len(sys.argv) > 2 else 4
VIEWS = json.loads(sys.argv[3]) if len(sys.argv) > 3 else [('plant', -10536, 4188, 180), ('dig', -10513, 4021, -68), ('crusher', -10530, 4142, 135), ('belts', -10503, 4140, 180), ('cabins', -10604, 4216, -135), ('zoneB', -10052, 4222, -72), ('zoneC', -9296, 4290, -160)]
GO = """async ([x, z, yaw, tier]) => {
 const g = window.__game, T = window.__tr; if (g.setTier) g.setTier(tier, 'hand');
 g.freeze = false; g.vehicle.place(x, z, yaw * Math.PI / 180); g.loadBudget = 400;
 const sleep = ms => new Promise(r => setTimeout(r, ms));
 for (let k = 0; k < 90 && !(T.stuntpark.state === 2 && T.quarryWorks.state === 2); k++) await sleep(2000);
 await sleep(6000);
 const Q = T.quarryWorks; return { park: T.stuntpark.state, works: Q.state, live: Q.live, y: g.vehicle.pos ? g.vehicle.pos.y : null, near: Q.zones.map(z => z.near), lb: Q.lb };
}"""
COST = """async () => {
 const g = window.__game, T = window.__tr, R = g.renderer, Q = T.quarryWorks, sleep = ms => new Promise(r => setTimeout(r, ms));
 let calls = 0, C = [], Tr = [];
 const orig = R.renderBufferDirect.bind(R), ren = R.render;
 R.renderBufferDirect = (cam, sc, geo, mat, obj, grp) => { calls++; return orig(cam, sc, geo, mat, obj, grp); };
 R.render = function (sc, cam) { const r = ren.call(this, sc, cam); if (sc === g.scene) { C.push(calls); Tr.push(R.info.render.triangles); calls = 0; } return r; };
 const mid = a => a.slice().sort((p, q) => p - q)[a.length >> 1] || 0, out = {};
 const up = Q.update.bind(Q);
 for (const on of [true, false]) { if (!on) { Q.update = () => {}; Q.group.visible = false; } C = []; Tr = []; calls = 0; await sleep(4000); out[on ? 'with' : 'without'] = [mid(C), mid(Tr)]; Q.update = up; }
 R.renderBufferDirect = orig; R.render = ren; return out;
}"""
CHECK = """() => { const T = window.__tr, W = T.world, Q = T.quarryWorks, THREE_V = T.camera.position.constructor, D = Q.zones, c = { x: -9312, z: 4250 };
 const p = new THREE_V(-10624, 21, 4201.6); const h = W.closest(p, 5);
 return { coneTop: W.ground(c.x, c.z, 99) - T.stuntpark.base(c.x, c.z), coneSide: W.ground(c.x + 5, c.z, 99) - T.stuntpark.base(c.x + 5, c.z), surface: W.surface(c.x + 3, c.z), plane: W.plane(c.x + 5, c.z), cabin: h && h.distance }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 640}); pg.on('pageerror', lambda e: print('PAGEERROR', e)); pg.on('console', lambda m: print('CONSOLE', m.text[:300]) if m.type in ('error', 'warning') and 'quarry' in m.text else None)
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(300):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        for name, x, z, yaw in VIEWS:
            r = await pg.evaluate(GO, [x, z, yaw, TIER]); print(name, json.dumps(r), flush=True)
            await pg.screenshot(path=f'{sys.argv[1]}{name}.png')
            if name in ('plant', 'zoneB'): print('   cost', await pg.evaluate(COST), flush=True)
        print('checks', await pg.evaluate(CHECK))
        await b.close()
asyncio.run(main())
