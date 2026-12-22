# What the Kopli build-out costs a frame: draw calls and triangles with the car on the ship quay (looking along the bulk carrier) and at the
# oil terminal, with the yard's own things and the ships drawn and hidden, on the phone tier and the full one.
#   python3 scripts/kopli/perf.py      (vite on :5173)
import asyncio, json
from playwright.async_api import async_playwright
JS = """async ([x, z, yaw, tier]) => {
 const g = window.__game, T = window.__tr, R = g.renderer; if (g.setTier) g.setTier(tier, 'hand');
 g.freeze = false; g.vehicle.place(x, z, yaw * Math.PI / 180); g.loadBudget = 400;
 const sleep = ms => new Promise(r => setTimeout(r, ms));
 const W = g.world, Rd = g.roads, idle = () => !W.jobs.length && !W.making.size && !(Rd.queue && Rd.queue.length) && [...Rd.chunks.values()].every(c => c.group);
 for (let k = 0; k < 60 && !(idle() && T.kopli.yard === 2); k++) await sleep(2000);
 await sleep(20000);
 let calls = 0, C = [], Tr = [];
 const orig = R.renderBufferDirect.bind(R), ren = R.render;
 R.renderBufferDirect = (cam, sc, geo, mat, obj, grp) => { calls++; return orig(cam, sc, geo, mat, obj, grp); };
 R.render = function (sc, cam) { const r = ren.call(this, sc, cam); if (sc === g.scene) { C.push(calls); Tr.push(R.info.render.triangles); calls = 0; } return r; };
 const mid = a => a.slice().sort((p, q) => p - q)[a.length >> 1] || 0, out = {};
 const groups = [T.kopli.group, ...g.scene.children.filter(o => o.isGroup && o.children.some(c => c.isInstancedMesh && c.material === T.cargoShips.mat))];
 for (const on of [true, false, true, false]) { groups.forEach(o => { o.userData.keep = o.visible; }); if (!on) groups.forEach(o => { o.visible = false; });
  // the sites set their own visibility every frame: hold it through the measurement
  const upK = T.kopli.update.bind(T.kopli), upS = T.cargoShips.update.bind(T.cargoShips); if (!on) { T.kopli.update = () => {}; T.cargoShips.update = () => {}; }
  C = []; Tr = []; calls = 0; await sleep(3000); (out[on ? 'with' : 'without'] = out[on ? 'with' : 'without'] || []).push([mid(C), mid(Tr)]); T.kopli.update = upK; T.cargoShips.update = upS; groups.forEach(o => { o.visible = true; }); }
 R.renderBufferDirect = orig; R.render = ren; return out;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 960, 'height': 540}); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        for name, x, z, yaw in (('yard, towards the hall', -4935, -2852, 239), ('ship quay, along the ship', -4945, -2702, 57), ('oil terminal', -5150, -3330, 300)):
            for tier in (0, 4):
                r = await pg.evaluate(JS, [x, z, yaw, tier]); w, o = r['with'][-1], r['without'][-1]; print('   ', r)
                print(f'{name:24s} tier {tier}: calls {o[0]} -> {w[0]} (+{w[0] - o[0]}), triangles {o[1]} -> {w[1]} (+{w[1] - o[1]})', flush=True)
        await b.close()
asyncio.run(main())
