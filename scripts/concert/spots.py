# Where the audience's cars stand on the lawn in front of the song stage: src/concert-data.json.   python3 scripts/concert/spots.py   (vite on :5173)
# A fan of rows round the stage's middle, every car facing it. A place is taken only on lawn in the running game: no path or square within 3 m, no tree,
# nothing solid, 7 m clear of the Lauluväljaku ring, the middle aisle left open for driving up. Also prints what of the map stands where the stage goes.
import asyncio, json, os
from playwright.async_api import async_playwright
JS = """async () => {
 const g = window.__game, W = g.world, sleep = ms => new Promise(r => setTimeout(r, ms));
 g.freeze = false; g.vehicle.place(3830, -880, 0); g.loadBudget = 400; await sleep(50000);
 const O = [3755.5, -924], D = [-.383, .924], N = [.924, .383], P = (s, m) => [O[0] + D[0]*s + N[0]*m, O[1] + D[1]*s + N[1]*m];
 const LAP = (await import('/src/lauluvaljak-data.json')).default.lap.p, V = g.camera.position.constructor, v = new V();
 const h = (a, b, c) => { const q = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return q - Math.floor(q); };
 const cars = [], why = { path: 0, tree: 0, solid: 0, lap: 0 };
 let row = 0;
 for (let r = 38; r <= 158; r += 8.6, row++) {
  const step = 3.5 / r; let run = 0;
  for (let a = -1.25; a <= 1.25; a += step) {
   const s = Math.sin(a) * r, m = 30 + Math.cos(a) * r;
   if (Math.abs(s) > 54 || m < 62 || Math.abs(s) < 4.5) continue;
   // people come in groups: runs of cars with gaps between
   if (run <= 0) { run = h(row, Math.round(a * 50), 1) < 0.2 ? 1 + Math.floor(h(row, Math.round(a * 50), 2) * 4) : -1 - Math.floor(h(row, Math.round(a * 50), 3) * 3); }
   if (run < 0) { run++; continue; } run--;
   const [x, z] = P(s, m); let ok = true;
   for (const [ds, dm] of [[0,0],[3,0],[-3,0],[0,3],[0,-3],[2,2],[-2,2],[2,-2],[-2,-2]]) { const [qx, qz] = P(s + ds, m + dm); if (W.surface(qx, qz) % 7 !== 0) ok = false; }
   if (!ok) { why.path++; continue; }
   if (W.treesNear(x, z, 3).length) { why.tree++; continue; }
   const y = W.ground(x, z, 60); if (W.closest(v.set(x, y + 1, z), 2.6)) { why.solid++; continue; }
   if (LAP.some(p => Math.hypot(p[0] - x, p[1] - z) < 7)) { why.lap++; continue; }
   cars.push([+s.toFixed(1), +m.toFixed(1), +(a + (h(s, m, 4) - .5) * .12).toFixed(3), Math.floor(h(s, m, 5) * 1000), Math.floor(h(s, m, 6) * 1000)]);
  }
 }
 // what of the map stands on the square where the stage, the screens and the barrier go
 const there = [];
 for (let s = -26; s <= 26; s += 2) for (let m = 19; m <= 43; m += 2) { const [x, z] = P(s, m), y = W.ground(x, z, 60); const c = W.closest(v.set(x, y + 1.2, z), 1.2), t = W.treesNear(x, z, 1.5); if (c || t.length) there.push([s, m, c ? +c.distance.toFixed(1) : null, t.length]); }
 return { cars, why, there };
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
        r = await pg.evaluate(JS); await b.close()
        print(len(r['cars']), 'cars; left out:', r['why']); print('on the square:', r['there'])
        out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'concert-data.json')
        json.dump({'cars': r['cars']}, open(out, 'w'), separators=(',', ':'))
asyncio.run(main())
