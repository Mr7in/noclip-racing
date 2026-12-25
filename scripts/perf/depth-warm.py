# depth-warm.py : are the shadow pass's programs made AHEAD (src/depth-warm.js), or on a drawn frame?
#
# A start as a player's: the level saved before the page loads, the menu, Sõida, 40 s of the long drive. Every program made is written down from
# the page's first moment: its name, whether it was made inside renderer.render() ('render': the picture waits for it) or by a compile ('warm').
# Passes when no depth program (MeshDepthMaterial, or a custom depth material named *-depth) was made on a drawn frame.
#
#   python3 scripts/perf/depth-warm.py      (dev server on :5173)   TIER=4 SECS=40
import asyncio, json, os, sys
from playwright.async_api import async_playwright
TIER = int(os.environ.get('TIER', '4')); SECS = int(os.environ.get('SECS', '40'))
HOOK = """() => { Error.stackTraceLimit = 60; const R = window.__tr.renderer, M = window.__DW = { rows: [], mode: '' };
 const arr = R.info.programs, push = arr.push;
 arr.push = function (p) { const k = String(p.cacheKey || '').split(','); M.rows.push({ t: Math.round(performance.now() / 100) / 10, mode: M.mode || 'other', name: p.name, id: k[0].slice(0, 24) + ' ' + (R.getRenderTarget() ? 'target' : 'screen') + ' ' + new Error().stack.split('\\n').filter(l => l.includes('main.js')).slice(0, 3).map(l => l.trim().split(' ')[1] + ':' + l.split(':').slice(-2, -1)[0]).join(' < '), depth: k[0] === 'depth' || /depth/i.test(p.name || ''), a: k[54], b: k[55], map: k[7], key: (k[0] === 'depth' || /depth/i.test(p.name || '')) ? String(p.cacheKey) : '' }); return push.apply(this, arguments); };
 const render = R.render.bind(R), compile = R.compile.bind(R);
 R.render = function (sc, cam) { const was = M.mode; if (!was) M.mode = 'render'; try { return render(sc, cam); } finally { M.mode = was; } };
 R.compile = function (sc, cam, target) { const was = M.mode; M.mode = 'warm'; try { return compile(sc, cam, target); } finally { M.mode = was; } }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 960, 'height': 400}); pg.set_default_timeout(60000); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        await pg.add_init_script("try { localStorage.setItem('tsoit2.gfx', '%d'); } catch (e) {}" % TIER)
        await pg.goto('http://127.0.0.1:5173/?notrack&nobake&carwarm=60000&texbytes', wait_until='commit')
        for i in range(600):
            await pg.wait_for_timeout(100)
            try:
                if await pg.evaluate("() => !!(window.__tr && window.__tr.renderer)"): break
            except Exception: pass # (the dev server reloads the page once after a change)
        await pg.evaluate(HOOK)
        for i in range(120):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)"): break
        t_menu = await pg.evaluate("() => performance.now() / 1000")
        await pg.evaluate("() => { const M = window.__DW; M.cw = []; const iv = setInterval(() => { const w = window.__tr.carWarm; M.cw.push([Math.round(performance.now() / 100) / 10, w ? (w.dead ? 'gone' : w.g && w.g.parent ? 'in' : 'wait') : '-', w ? w.cars.length : 0, window.__tr.loading]); if (M.cw.length > 400) clearInterval(iv); }, 250); }")
        for i in range(60):
            await pg.evaluate("() => window.__game.startGame()"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("() => window.__game.inMenu || !!window.__game.spawning"): break
        await pg.wait_for_timeout(15000)
        await pg.evaluate("() => { window.__tr.openBench && window.__tr.openBench(); window.__tr.benchStart(%d, 'city'); }" % TIER)
        await pg.wait_for_timeout(SECS * 1000)
        cw = await pg.evaluate("() => window.__DW.cw"); rows = await pg.evaluate("() => window.__DW.rows"); dw = await pg.evaluate("() => { const d = window.__tr.depthWarmObj; return { canvasAsBytes: JSON.stringify(window.__tr.texBytes), kinds: d.kinds.size, left: d.left, standing: !!(d.group && d.group.parent), shadows: window.__tr.sun.castShadow }; }")
        await b.close()
    json.dump(rows, open('/tmp/rules/dw-rows.json', 'w'))
    d = [r for r in rows if r['depth']]; bad = [r for r in d if r['mode'] == 'render']
    print('programs made: %d, of them depth: %d (warm %d, on a drawn frame %d); menu ready at %.0f s' % (len(rows), len(d), len(d) - len(bad), len(bad), t_menu)); print('depth-warm:', dw)
    for r in bad: print('  ON A FRAME  %6.1f s  %-22s bits %s %s map %s' % (r['t'], r['name'], r['a'], r['b'], r['map']))
    other = [r for r in rows if not r['depth'] and r['mode'] == 'render']
    print('other programs on a drawn frame: %d' % len(other))
    for r in other[:30]: print('  %6.1f s  %s %s  bits %s %s map %s' % (r['t'], r['name'], r.get('id'), r['a'], r['b'], r['map']))
    seq = []
    for r in cw:
        if not seq or seq[-1][1:] != r[1:]: seq.append(r)
    print('car warm-up:', ' > '.join('%s s %s %d cars [%s]' % tuple(r) for r in seq[:12]))
    for e in errs[:5]: print('page error:', e)
    sys.exit(1 if bad else 0)
asyncio.run(main())
