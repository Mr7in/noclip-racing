# The ground, the surface and what stands in front of the song stage, in the stage's own axes ( s along the arch's chord, m to the field ).
#   python3 scripts/concert/probe.py   (vite on :5173)
import asyncio, json
from playwright.async_api import async_playwright
JS = """async () => {
 const g = window.__game, W = g.world, sleep = ms => new Promise(r => setTimeout(r, ms));
 g.freeze = false; g.vehicle.place(3800, -905, 0); g.loadBudget = 400; await sleep(45000);
 const O = [3755.5, -924], D = [-.383, .924], N = [.924, .383];
 const out = { rows: [] };
 for (let m = 14; m <= 200; m += (m < 60 ? 4 : 10)) { const r = []; for (let s = -80; s <= 80; s += 10) { const x = O[0] + D[0]*s + N[0]*m, z = O[1] + D[1]*s + N[1]*m; r.push([+W.ground(x, z, 60).toFixed(1), W.surface(x, z)]); } out.rows.push([m, r]); }
 return out;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 640, 'height': 360}); pg.on('pageerror', lambda e: print('PAGEERROR', e))
        await pg.goto('http://127.0.0.1:5173/?notrack')
        for i in range(300):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        for i in range(120):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        r = await pg.evaluate(JS)
        print('s:   ' + ' '.join(f'{s:7d}' for s in range(-80, 81, 10)))
        for m, row in r['rows']: print(f'm{m:4d} ' + ' '.join(f'{y:5.1f}/{k:<1d}' for y, k in row))
        await pg.screenshot(path='/tmp/probe.png'); await b.close()
asyncio.run(main())
