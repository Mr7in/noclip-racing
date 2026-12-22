# builder-bench.py [PROFILE.json] : what one street chunk costs to build. Rebuilds the chunks round the car at the start and at three more places, one at a
# time without yielding, three rounds; prints ms a chunk (the last two rounds), with a file also a CPU profile of them. Dev server on :5173 (URL).
# HASH=out.json: every mesh and raster of those chunks as hashes, to prove a rewrite changes nothing (compare two files; the last rebuild of each chunk).
import asyncio, os, sys, json
from playwright.async_api import async_playwright
URL = os.environ.get('URL', 'http://127.0.0.1:5173/'); PL = os.environ.get('PLACES', 'start -2300,3650 3750,1250').split()
JS = """async ([x, z, prof]) => { const g = window.__game, Rd = g.roads, W = g.world, sleep = ms => new Promise(r => setTimeout(r, ms));
 g.loadBudget = 400; if (!window.__q) { window.__q = 1; g.renderer.render = () => {}; } if (x !== null) g.vehicle.place(x, z, 0);
 let ok = 0; for (let k = 0; k < 200 && ok < 4; k++) { await sleep(500); ok = !W.jobs.length && !W.making.size && !(Rd.queue && Rd.queue.length) && !Rd.job && [...Rd.chunks.values()].every(c => c.group) ? ok + 1 : 0; }
 const R = Rd.radius; const L = [...Rd.chunks.values()].filter(c => c.group).sort((a, b) => Math.hypot(a.kx - Rd.cx, a.ky - Rd.cy) - Math.hypot(b.kx - Rd.cx, b.ky - Rd.cy)).slice(0, 5);
 const out = [];
 for (let round = 0; round < 3; round++) for (const c of L) { const old = c.group; Rd.deadline = Infinity; const t = performance.now(); const it = Rd.buildSteps(c, c.data); let r = it.next(); while (!r.done) r = it.next(); const d = performance.now() - t; if (round) out.push(d); if (old && old !== c.group) { old.removeFromParent(); } await sleep(0); }
 const H = window.__H || (window.__H = {}); const h = a => { let s = 0; const q = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < q.length; i++) s = (Math.imul(s, 31) + q[i]) | 0; return s; };
 for (const c of L) { const o = []; c.group.traverse(m => { const G = m.geometry; if (G && G.attributes && G.attributes.position && !m.isInstancedMesh) o.push(Object.keys(G.attributes).sort().map(k => G.attributes[k].array ? h(G.attributes[k].array) : 0).join(':') + ':' + (G.index ? h(G.index.array) : 0)); }); for (const k of ['adj', 'vadj', 'upY', 'mask', 'deck', 'roadY', 'surf']) if (c[k] && c[k].buffer) o.push(k + h(c[k])); H[c.key] = o; }
 return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 320, 'height': 200}); pg.on('pageerror', lambda e: print('PAGEERROR', str(e)[:200]))
        await pg.goto(URL + '?notrack')
        for i in range(600):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(60):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        c = await pg.context.new_cdp_session(pg)
        if len(sys.argv) > 1: await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', {'interval': 250}); await c.send('Profiler.start')
        A = []
        for pl in PL:
            x, z = (None, None) if pl == 'start' else map(float, pl.split(','))
            r = await pg.evaluate(JS, [x, z, 0]); A += r; print('%-14s %4.0f ms a chunk (%d..%d)' % (pl, sum(r) / len(r), min(r), max(r)), flush=True)
        print('ALL            %4.0f ms a chunk' % (sum(A) / len(A)))
        if len(sys.argv) > 1: json.dump((await c.send('Profiler.stop'))['profile'], open(sys.argv[1], 'w'))
        if os.environ.get('HASH'): json.dump(await pg.evaluate('() => window.__H'), open(os.environ['HASH'], 'w'))
        await b.close()
asyncio.run(main())
