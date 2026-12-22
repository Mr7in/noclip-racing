# cache-check.py [x,z ...] : the device's cache of built street chunks (src/bake.js) gives back what was built. Dev server on :5173 (URL).
# Stands the car at each place, hashes every mesh and field of the chunks round it, loads the page again in the same browser (the cache is kept) and
# hashes again: the chunks must have come from the cache and every hash must be the same. Prints ms a chunk both times. Exit 1 on a difference.
import asyncio, os, sys, json
from playwright.async_api import async_playwright
URL = os.environ.get('URL', 'http://127.0.0.1:5173/'); PL = sys.argv[1:] or ['-1591,2058', '135,1772', '3317,137']
JS = """async ([x, z]) => { const g = window.__game, Rd = g.roads, W = g.world, sleep = ms => new Promise(r => setTimeout(r, ms));
 g.loadBudget = 400; if (!window.__q) { window.__q = 1; g.renderer.render = () => {}; } const t0 = performance.now(); g.vehicle.place(x, z, 0);
 let ok = 0, tb = 0; for (let k = 0; k < 600 && ok < 4; k++) { await sleep(250); const idle = !W.jobs.length && !W.making.size && !(Rd.queue && Rd.queue.length) && !Rd.job && [...Rd.chunks.values()].every(c => c.group || !c.data); if (idle && !ok) tb = performance.now() - t0; ok = idle ? ok + 1 : 0; }
 await sleep(1500);
 const h = a => { let s = 0; const q = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < q.length; i++) s = (Math.imul(s, 31) + q[i]) | 0; return s; };
 const F = ['mask','rwb','adj','walls','wallRwb','vadj','upY','up','tw','tunH','tun','surf','shaped','roadY','rails','railGrid','ownFloor','gaps','fork','footDeck','deckGaps','deck','corrW','corrS','corr','capped','piers'];
 const fv = v => v == null ? String(v) : ArrayBuffer.isView(v) ? v.constructor.name + v.length + ':' + h(v) : v.isDataTexture ? 'tex' + h(v.image.data) : v instanceof Map ? 'map' + v.size : Array.isArray(v) ? 'arr' + v.length + ':' + h(new Float64Array(v.flat(3).filter(x => typeof x === 'number'))) : typeof v === 'object' ? 'obj' + Object.keys(v).length : String(v);
 const H = {}; let from = 0; for (const c of Rd.chunks.values()) { if (!c.group) continue; const o = {}, n = {};
  c.group.traverse(m => { const G = m.geometry; if (!G || !G.attributes || !G.attributes.position) return; const mat = Object.keys(Rd.mats).find(q => Rd.mats[q] === m.material) || (m.material === c.wallMat ? 'wall' : m.material.name || m.material.type); const k = mat + (m.isInstancedMesh ? ' inst' : ''); n[k] = (n[k] || 0) + 1;
   o[k + '#' + n[k]] = m.isInstancedMesh ? m.count + ':' + h(m.instanceMatrix.array.subarray(0, m.count * 16)) : Object.keys(G.attributes).sort().map(a => a + h(G.attributes[a].array)).join(' ') + ' ix' + (G.index ? h(G.index.array) : 0) + ' ro' + m.renderOrder + ' cs' + m.castShadow + m.receiveShadow + ' v' + m.visible; });
  for (const f of F) o['f.' + f] = fv(c[f]); if (c.fromBake) from++; H[c.key] = o; }
 const S = Rd.bakeStore; return { H, from, ms: tb, st: S && { hit: S.hit, miss: S.miss, put: S.puts, err: S.err, skip: S.skip, last: S.last, mb: +(S.bytes / 1e6).toFixed(1), on: S.on } }; }"""
async def load(pg):
    await pg.goto(URL + '?notrack' + ('&nobake' if os.environ.get('NOBAKE') else '')) # NOBAKE=1: the control, what differs between two loads without the cache
    for i in range(600):
        await pg.wait_for_timeout(1000)
        if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
    for i in range(60):
        await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
        if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
async def main():
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 320, 'height': 200}); pg = await ctx.new_page(); pg.on('pageerror', lambda e: print('PAGEERROR', str(e)[:300]))
        R = []
        for rnd in range(2):
            await load(pg); r = []
            for pl in PL: x, z = map(float, pl.split(',')); r.append(await pg.evaluate(JS, [x, z])); print('round', rnd + 1, pl, 'chunks', len(r[-1]['H']), 'from cache', r[-1]['from'], 'ready after %.1f s' % (r[-1]['ms'] / 1000), r[-1]['st'], flush=True)
            R.append(r)
        for i, pl in enumerate(PL):
            a, c = R[0][i]['H'], R[1][i]['H']; D = {}; n = 0
            for k in a:
                if k not in c: continue
                d = [x for x in set(a[k]) | set(c[k]) if a[k].get(x) != c[k].get(x)]
                if d: n += 1
                for x in d: D[x.split('#')[0]] = D.get(x.split('#')[0], 0) + 1
                if d and os.environ.get('SHOW'): [print('   ', k, x, '\n      first ', a[k].get(x), '\n      second', c[k].get(x)) for x in d[:int(os.environ['SHOW'])]]
            print(pl, 'chunks compared', len([k for k in a if k in c]), 'different', n, D); bad += n
            if R[1][i]['from'] == 0 and not os.environ.get('NOBAKE'): print(pl, 'NOTHING CAME FROM THE CACHE'); bad += 1
        await b.close()
    sys.exit(1 if bad else 0)
asyncio.run(main())
