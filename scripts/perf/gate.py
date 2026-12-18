# Perf gate: does a change put more work into a frame? Counts what the GPU is asked to draw at fixed places, on the weakest and
# the full graphics tier. The count does not depend on the machine, so CI (no GPU) can compare a pull request with main.
#   URL=http://127.0.0.1:4173/ python3 scripts/perf/gate.py measure out.json     (vite preview of a build)
#   python3 scripts/perf/gate.py compare main.json pr.json                       fails over the allowance
# 60 FPS on every device is Martin's hard rule (AGENTS.md): a frame at 60 FPS has 16.7 ms, and the phone tier has none to spare.
import asyncio, json, os, sys

PLACES = { 'kristiine': 'start', 'kesklinn': '920,143,90', 'ulemiste': '3750,1250,0' }
TIERS = [ 0, 4 ]
WAIT = int( os.environ.get( 'WAIT', '25' ) )
# Allowed over main: ratio plus absolute slack. Two runs of one build agree within 1 % (median frame, measured 18 Dec 2026),
# so 3 % on the phone tier is a real change. Raising these is the integrator's call (AGENTS.md).
ALLOW = { 0: { 'calls': ( 1.03, 5 ), 'tris': ( 1.03, 10000 ) }, 4: { 'calls': ( 1.05, 8 ), 'tris': ( 1.05, 30000 ) } }

JS = """async ([spec, tier, wait]) => {
 const g = window.__game, R = g.renderer;
 if (g.setTier) g.setTier(tier, 'hand');
 if (spec !== 'start') { const [x, z, yaw] = spec.split(',').map(Number); g.vehicle.place(x, z, yaw * Math.PI / 180); }
 g.loadBudget = 400;
 await new Promise(r => setTimeout(r, wait * 1000));
 g.loadBudget = 0;
 // every draw call of a frame, shadow pass included; the median frame of up to 24, so one frame with a shadow update or a chunk landing does not decide
 let calls = 0; const C = [], T = [];
 const orig = R.renderBufferDirect.bind(R), ren = R.render;
 R.renderBufferDirect = (cam, sc, geo, mat, obj, grp) => { calls++; return orig(cam, sc, geo, mat, obj, grp); };
 R.render = function (sc, cam) { const r = ren.call(this, sc, cam); if (sc === g.scene) { C.push(calls); T.push(R.info.render.triangles); calls = 0; } return r; };
 const t0 = performance.now();
 while (C.length < 24 && performance.now() - t0 < 30000) await new Promise(r => setTimeout(r, 100));
 R.renderBufferDirect = orig; R.render = ren;
 const mid = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0;
 return { calls: mid(C), tris: mid(T), frames: C.length };
}"""

async def measure( out ):
    from playwright.async_api import async_playwright
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch( executable_path = os.environ.get( 'CHROME', '/usr/bin/google-chrome' ), args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] )
        pg = await b.new_page( viewport = { 'width': 1280, 'height': 720 } )
        pg.on( 'pageerror', lambda e: print( 'PAGEERROR', e ) )
        await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:4173/' ) + '?notrack' )
        for i in range( 300 ):
            await pg.wait_for_timeout( 1000 )
            if await pg.evaluate( "() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }" ): break
        else: sys.exit( 'the game did not load' )
        for i in range( 120 ):
            await pg.evaluate( "() => window.__game.startGame()" )
            await pg.wait_for_timeout( 1000 )
            if not await pg.evaluate( "() => window.__game.inMenu || !!window.__game.spawning" ): break
        else: sys.exit( 'the game did not start' )
        for name, spec in PLACES.items():
            for tier in TIERS:
                r = await pg.evaluate( JS, [ spec, tier, WAIT ] )
                if not r[ 'frames' ]: sys.exit( 'no frame drawn at ' + name )
                res[ '%s t%d' % ( name, tier ) ] = r
                print( '%-14s calls %4d  triangles %8d  (%d frames)' % ( name + ' t' + str( tier ), r[ 'calls' ], r[ 'tris' ], r[ 'frames' ] ), flush = True )
        await b.close()
    json.dump( res, open( out, 'w' ), indent = 1 )

def compare( a, b ):
    A, B = json.load( open( a ) ), json.load( open( b ) )
    bad = []
    print( '%-14s %-7s %9s %9s %7s' % ( 'place', 'what', 'main', 'change', '' ) )
    for k in A:
        for m, ( ratio, slack ) in ALLOW[ int( k[ -1 ] ) ].items():
            x, y = A[ k ][ m ], B[ k ][ m ]
            over = y > x * ratio + slack
            print( '%-14s %-7s %9d %9d %+6.1f%% %s' % ( k, m, x, y, 100 * ( y - x ) / max( 1, x ), 'OVER' if over else '' ) )
            if over: bad.append( '%s %s: %d -> %d' % ( k, m, x, y ) )
    if bad:
        print( '\nFAIL  This change draws more every frame than main does:\n  ' + '\n  '.join( bad ) )
        print( 'Every device must hold 60 FPS. Pool or instance the new meshes, drop them on the low tiers, or cut them.\nIf the cost is worth it, say so in the pull request: only Claude can raise the allowance.' )
        sys.exit( 1 )
    print( '\nPerf gate passed: no more draw calls or triangles than main.' )

if sys.argv[ 1 ] == 'measure': asyncio.run( measure( sys.argv[ 2 ] ) )
else: compare( sys.argv[ 2 ], sys.argv[ 3 ] )
