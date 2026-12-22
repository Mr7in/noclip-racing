# TRIAL (src/bake.js): python3 scripts/bake/compare.py baked X Z out : loads a place from the bakes, then builds every chunk live in the same session and prints the
# largest difference in metres per surface (bake>live), and once more live against live. Dev server on :5173.
import asyncio, os, sys, json
from playwright.async_api import async_playwright
URL='http://127.0.0.1:5173/'; MODE=sys.argv[1]; X,Z=float(sys.argv[2]),float(sys.argv[3]); OUT=sys.argv[4]
JS = """async ([x, z, rebuild]) => { const g = window.__game, Rd = g.roads, W = g.world, sleep = ms => new Promise(r => setTimeout(r, ms));
 g.loadBudget = 400; if (!window.__q) { window.__q = 1; g.renderer.render = () => {}; } Rd.radius = 2; g.vehicle.place(x, z, 0);
 let ok = 0; for (let k = 0; k < 400 && ok < 4; k++) { await sleep(500); ok = !W.jobs.length && !W.making.size && !(Rd.queue && Rd.queue.length) && !Rd.job && [...Rd.chunks.values()].every(c => c.group || !c.data) ? ok + 1 : 0; }
 if (rebuild) for (const c of [...Rd.chunks.values()]) { if (!c.group) continue; const old = c.group; Rd.deadline = Infinity; const it = Rd.buildSteps(c, c.data); let r = it.next(); while (!r.done) r = it.next(); if (old && old !== c.group) old.removeFromParent(); await sleep(0); }
 const h = a => { let s = 0; const q = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < q.length; i++) s = (Math.imul(s, 31) + q[i]) | 0; return s; };
 const F = ['mask','rwb','adj','walls','wallRwb','vadj','upY','up','tw','tunH','tun','surf','shaped','roadY','rails','railGrid','ownFloor','gaps','fork','footDeck','deckGaps','deck','corrW','corrS','corr','capped','piers'];
 const fv = v => v == null ? String(v) : ArrayBuffer.isView(v) ? v.constructor.name + v.length + ':' + h(v) : v.isDataTexture ? 'tex' + h(v.image.data) : v instanceof Map ? 'map' + v.size : Array.isArray(v) ? 'arr' + v.length + ':' + h(new Float64Array(v.flat(3).filter(x => typeof x === 'number'))) : typeof v === 'object' ? 'obj' + Object.keys(v).length : String(v);
 const H = {}; for (const c of Rd.chunks.values()) { if (!c.group) continue; const o = {};
  let k = 0; c.group.traverse(m => { const G = m.geometry; if (!G || !G.attributes || !G.attributes.position) return; const mat = Object.keys(Rd.mats).find(q => Rd.mats[q] === m.material) || (m.material === c.wallMat ? 'wall' : m.material.name || m.material.type);
   o['mesh' + (k++) + ' ' + mat + (m.isInstancedMesh ? ' inst' + m.count + ':' + h(m.instanceMatrix.array.subarray(0, m.count * 16)) : '')] = m.isInstancedMesh ? 1 : Object.keys(G.attributes).sort().map(a => a + h(G.attributes[a].array)).join(' ') + ' ix' + (G.index ? h(G.index.array) : 0) + ' ro' + m.renderOrder; });
  for (const f of F) o['f.' + f] = fv(c[f]); o.fromBake = !!c.fromBake; H[c.key] = o; }
 return { H, hit: Rd.bakeHit || 0, miss: Rd.bakeMiss || 0 }; }"""
JS2 = """async ([x, z]) => { const g = window.__game, Rd = g.roads, W = g.world, sleep = ms => new Promise(r => setTimeout(r, ms));
 g.loadBudget = 400; if (!window.__q) { window.__q = 1; g.renderer.render = () => {}; } Rd.radius = 2; g.vehicle.place(x, z, 0);
 let ok = 0; for (let k = 0; k < 400 && ok < 4; k++) { await sleep(500); ok = !W.jobs.length && !W.making.size && !(Rd.queue && Rd.queue.length) && !Rd.job && [...Rd.chunks.values()].every(c => c.group || !c.data) ? ok + 1 : 0; }
 const snap = c => { const o = {}; c.group.traverse(m => { const G = m.geometry; if (!G || m.isInstancedMesh || !G.attributes.position) return; const k = Object.keys(Rd.mats).find(q => Rd.mats[q] === m.material); if (k) o[k] = G.attributes.position.array; }); o.upY = c.upY; o.roadY = c.roadY; return o; };
 const out = { n: 0, same: 0, worst: {}, counts: {}, big: [] }; Rd.bakeDir = null;
 const pass = async (label) => { for (const c of [...Rd.chunks.values()]) { if (!c.group) continue; const A = snap(c); const old = c.group; Rd.deadline = Infinity; c.baked = null; const it = Rd.buildSteps(c, c.data); let r = it.next(); while (!r.done) r = it.next(); if (old && old !== c.group) old.removeFromParent(); const B = snap(c); let any = false;
   for (const k in A) { const a = A[k], b = B[k]; if (!a || !b) { if (a !== b && (a || b)) { any = true; out.counts[label + k + ':missing'] = (out.counts[label + k + ':missing'] || 0) + 1; } continue; } if (a.length !== b.length) { any = true; out.counts[label + k + ':len'] = (out.counts[label + k + ':len'] || 0) + 1; continue; } let w = 0, nd = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > 0) { nd++; if (d > w) w = d; } } if (nd) { any = true; out.worst[label + k] = Math.max(out.worst[label + k] || 0, w); out.counts[label + k] = (out.counts[label + k] || 0) + 1; if (w > 0.02) out.big.push(label + c.key + ' ' + k + ' ' + w.toFixed(3) + ' n' + nd + '/' + a.length); } }
   if (label === 'bake>live ') { out.n++; if (!any) out.same++; } await sleep(0); } };
 await pass('bake>live '); await pass('live>live '); out.big = out.big.slice(0, 25); return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 320, 'height': 200}); pg.on('pageerror', lambda e: print('PAGEERROR', str(e)[:300]))
        await pg.goto(URL + '?notrack' + ('&baked' if MODE == 'baked' else ''))
        for i in range(600):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }"): break
        for i in range(60):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        r = await pg.evaluate(JS2, [X, Z]); print(json.dumps(r)[:3000]); await b.close(); return
        json.dump(r['H'], open(OUT, 'w')); await b.close()
asyncio.run(main())
