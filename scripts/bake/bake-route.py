# TRIAL (src/bake.js): bakes the street chunks along the benchmark's route into public/bake/<key>.bin.
# Dev server on :5173 (URL). The car is stood every STEP metres along src/bench-route.json; once everything round it is built, every chunk whose
# eight neighbours are built too is built once more (so it sees all its neighbours, as scripts/perf/builder-bench.py does) and what the middle of
# Roads.buildSteps left is written out.   python3 scripts/bake/bake-route.py
import asyncio, os, json, base64
from playwright.async_api import async_playwright
URL = os.environ.get('URL', 'http://127.0.0.1:5173/'); STEP = float(os.environ.get('STEP', 180)); RAD = int(os.environ.get('RAD', 3))
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'public', 'bake'); os.makedirs(OUT, exist_ok=True)
R = json.load(open(os.path.join(HERE, '..', '..', 'src', 'bench-route.json'))); P = [(R[i], R[i + 1]) for i in range(0, len(R), 2)]
JS = """async ([x, z, rad, done]) => { const g = window.__game, Rd = g.roads, W = g.world, sleep = ms => new Promise(r => setTimeout(r, ms));
 g.loadBudget = 400; if (!window.__q) { window.__q = 1; g.renderer.render = () => {}; } Rd.radius = rad; g.vehicle.place(x, z, 0);
 let ok = 0; for (let k = 0; k < 400 && ok < 4; k++) { await sleep(500); ok = !W.jobs.length && !W.making.size && !(Rd.queue && Rd.queue.length) && !Rd.job && [...Rd.chunks.values()].every(c => c.group || !c.data) ? ok + 1 : 0; }
 const seen = new Set(done), out = [], errs = [];
 const whole = c => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = Rd.chunks.get((c.kx + dx) + '_' + (c.ky + dy)); if (!n || !n.group) return false; } return true; };
 for (const c of [...Rd.chunks.values()]) { if (!c.group || seen.has(c.key) || !whole(c)) { c.bakeOut = null; continue; }
  const old = c.group; Rd.deadline = Infinity; c.bakeOut = null;
  try { const it = Rd.buildSteps(c, c.data); let r = it.next(); while (!r.done) r = it.next(); } catch (e) { errs.push(c.key + ' ' + e.message); }
  if (old && old !== c.group) old.removeFromParent();
  if (c.bakeOut) { await window.__save(c.key, c.bakeOut); out.push(c.key); c.bakeOut = null; } await sleep(0); }
 return { out, errs, n: Rd.chunks.size }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=6000'])
        pg = await b.new_page(viewport={'width': 320, 'height': 200}); pg.on('pageerror', lambda e: print('PAGEERROR', str(e)[:300]))
        async def save(key, data):
            open(os.path.join(OUT, key + '.bin'), 'wb').write(base64.b64decode(data))
        await pg.expose_function('__saveB64', save)
        await pg.add_init_script("window.__save = async (k, u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); await window.__saveB64(k, btoa(s)); }")
        await pg.goto(URL + '?notrack&bakerec')
        for i in range(600):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(60):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        done = []; last = None; d = STEP
        for i, (x, z) in enumerate(P):
            if last: d += ((x - last[0]) ** 2 + (z - last[1]) ** 2) ** 0.5
            last = (x, z)
            if d < STEP and i != len(P) - 1: continue
            d = 0
            r = await pg.evaluate(JS, [x, z, RAD, done]); done += r['out']
            print('%6.0f %6.0f  +%d (%d), chunks alive %d %s' % (x, z, len(r['out']), len(done), r['n'], ' '.join(r['errs'])[:300]), flush=True)
        await b.close()
asyncio.run(main())
