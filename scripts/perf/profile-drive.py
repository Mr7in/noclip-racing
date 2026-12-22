# profile-drive.py OUT.json : the benchmark drive (90 s) under the CPU profiler. URL = a dev server or a build served locally (default :5173),
# TIER (1), SKIP = the scene is drawn one frame in SKIP (10) so a software renderer leaves the loop its idle time. Read with profile-read.py.
import asyncio, os, sys, json
from playwright.async_api import async_playwright
ALLOC = os.environ.get('ALLOC') # a path: sample every allocation (garbage included) instead of the CPU
URL = os.environ.get('URL', 'http://127.0.0.1:5173/'); TIER = int(os.environ.get('TIER', '1')); SKIP = int(os.environ.get('SKIP', '10'))
async def main():
    async with async_playwright() as p:
        A = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        # USERDIR: a browser profile that is kept, so a second run finds the device's cache of built street chunks (src/bake.js) filled by the first
        if os.environ.get('USERDIR'): b = await p.chromium.launch_persistent_context(os.environ['USERDIR'], executable_path='/usr/bin/google-chrome', args=A, viewport={'width': 640, 'height': 360}); pg = b.pages[0] if b.pages else await b.new_page()
        else: b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=A); pg = await b.new_page(viewport={'width': 640, 'height': 360})
        pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        await pg.goto(URL + '?notrack' + os.environ.get('QS', '')) # QS: e.g. &nobake (src/bake.js)
        for i in range(600):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        print('loaded', i, flush=True)
        await pg.evaluate("""(SKIP) => { const g = window.__game; g.loadBudget = 0; const R = g.renderer, ren = R.render; let n = 0;
          R.render = function (sc, cam) { if (sc === g.scene && (n++ % SKIP)) return; return ren.call(this, sc, cam); }; }""", SKIP)
        await pg.evaluate(f"() => window.__game.benchStart({TIER})")
        for i in range(300):
            await pg.wait_for_timeout(1000)
            st = await pg.evaluate("() => window.__game.bench.state")
            if st == 'run': break
        print('run after', i, st, flush=True)
        c = await pg.context.new_cdp_session(pg)
        if ALLOC: await c.send('HeapProfiler.enable'); await c.send('HeapProfiler.startSampling', {'samplingInterval': 16384, 'includeObjectsCollectedByMajorGC': True, 'includeObjectsCollectedByMinorGC': True})
        else: await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', {'interval': 500}); await c.send('Profiler.start')
        t0 = await pg.evaluate("() => ({ t: performance.now(), idle: window.__game && 0 })")
        for i in range(400):
            await pg.wait_for_timeout(1000)
            st = await pg.evaluate("() => window.__game.bench.state")
            if st != 'run': break
        print('ended', i, st, flush=True)
        prof = (await c.send('HeapProfiler.stopSampling' if ALLOC else 'Profiler.stop'))['profile']
        json.dump(prof, open(sys.argv[1], 'w'))
        r = await pg.evaluate("() => { const b = window.__game.bench, S = window.__game.roads.bakeStore; return String(b.state) + (S ? ' | street chunks: from the cache ' + S.hit + ', built ' + S.miss + ', kept ' + S.puts + ', not kept ' + S.skip + ', errors ' + S.err + (S.last ? ' (' + S.last + ')' : '') : ' | no cache') }")
        print(r)
        await b.close()
asyncio.run(main())
