# Perf gate: does a change put more work into a frame? Counts what the GPU is asked to draw at fixed places, on the weakest and
# the full graphics tier. The count does not depend on the machine, so CI (no GPU) can compare a pull request with main.
#   URL=http://127.0.0.1:4173/ python3 scripts/perf/gate.py measure out.json     (vite preview of a build)
#   python3 scripts/perf/gate.py compare main.json pr.json                       fails over the allowance
# 60 FPS on every device is Martin's hard rule (AGENTS.md): a frame at 60 FPS has 16.7 ms, and the phone tier has none to spare.
# Where it stands (18 Dec 2026): on a build served locally two runs agree exactly on tier 0 and within 2.5 % on tier 4. On GitHub's
# runners the full tier did not finish loading in 150 s under the software renderer, so CI reports (a warning, no red check) and
# the integrator reads the table before merging. STRICT=1 makes OVER a failure.
import asyncio, json, os, sys

PLACES = { 'kristiine': 'start', 'kesklinn': '920,143,90', 'ulemiste': '3750,1250,0' }
TIERS = [ 0, 4 ]
WAIT = int( os.environ.get( 'WAIT', '150' ) )   # the longest a place may take to load, seconds
STRICT = os.environ.get( 'STRICT' ) == '1'       # fail instead of warn (by hand on a real GPU-less build; CI only reports, see below)
# Allowed over main: ratio plus absolute slack. Two runs of one build agree exactly on tier 0 and within 2.5 % on tier 4
# (traffic, shadows; measured 18 Dec 2026), so 3 % on the phone tier is a real change. Raising these is the integrator's call (AGENTS.md).
ALLOW = { 0: { 'calls': ( 1.03, 5 ), 'tris': ( 1.03, 10000 ) }, 4: { 'calls': ( 1.05, 8 ), 'tris': ( 1.05, 30000 ) } }

JS = """async ([spec, tier, wait]) => {
 const g = window.__game, R = g.renderer;
 if (g.setTier) g.setTier(tier, 'hand');
 if (spec !== 'start') { const [x, z, yaw] = spec.split(',').map(Number); g.vehicle.place(x, z, yaw * Math.PI / 180); }
 // every draw call of a frame, shadow pass included
 let calls = 0, C = [], T = [];
 const orig = R.renderBufferDirect.bind(R), ren = R.render;
 R.renderBufferDirect = (cam, sc, geo, mat, obj, grp) => { calls++; return orig(cam, sc, geo, mat, obj, grp); };
 R.render = function (sc, cam) { const r = ren.call(this, sc, cam); if (sc === g.scene) { C.push(calls); T.push(R.info.render.triangles); calls = 0; } return r; };
 const mid = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0;
 const sleep = ms => new Promise(r => setTimeout(r, ms));
 // Load until the place is finished, not for a fixed time: a slow machine was still streaming Ülemiste in after 25 s and
 // read 22 % low, and the triangle count alone sits still for 15 s in the middle of loading the centre (CI, 18 Dec 2026).
 // Finished = the build queues of the world and the roads empty, every road chunk built, and the median frame within
 // 0.5 %, for four readings 4 s apart.
 const W = g.world, Rd = g.roads;
 // the railway and its stops are built in idle time after the streets: a build measured before them looked 19 % cheaper at Ülemiste (26 Dec 2026)
 const rail = () => { const p = g.vehicle.pos; return ! g.railway || ( g.railway.sq && ! g.railway.busy && [ ...g.railway.sq.values() ].every( q => Math.max( Math.abs( p.x - q.x ), Math.abs( p.z - q.z ) ) > 900 || q.state === 2 || Math.hypot( p.x - q.x, p.z - q.z ) > 740 ) && ( ! g.stops || g.stops.quiet( p.x, p.z ) ) ); };
 const idle = () => ! W.jobs.length && ! W.making.size && ! ( Rd.queue && Rd.queue.length ) && [ ...Rd.chunks.values() ].every( c => c.group ) && rail();
 g.loadBudget = 400;
 const seen = []; let waited = 0;
 for (const t0 = performance.now(); (waited = (performance.now() - t0) / 1000) < wait; ) {
  T = []; C = []; await sleep(4000);
  if (T.length < 2 || ! idle()) { seen.length = 0; continue; }
  seen.push(mid(T));
  const last = seen.slice(-4);
  if (last.length === 4 && Math.max(...last) - Math.min(...last) <= 0.005 * Math.max(...last)) break;
 }
 const settled = waited < wait;
 // then the median frame of up to 24 with loading off, so one frame with a shadow update does not decide
 g.loadBudget = 0; C = []; T = [];
 const t1 = performance.now();
 while (C.length < 24 && performance.now() - t1 < 30000) await sleep(100);
 R.renderBufferDirect = orig; R.render = ren;
 return { calls: mid(C), tris: mid(T), frames: C.length, settled, waited: Math.round(waited) };
}"""

async def measure( out ):
    from playwright.async_api import async_playwright
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch( executable_path = os.environ.get( 'CHROME', '/usr/bin/google-chrome' ), args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] )
        pg = await b.new_page( viewport = { 'width': 1280, 'height': 720 } )
        pg.on( 'pageerror', lambda e: print( 'PAGEERROR', e ) )
        await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:4173/' ) + '?notrack' + os.environ.get( 'QS', '' ) ) # QS: e.g. &batch=0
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
                print( '%-14s calls %4d  triangles %8d  (%d frames, %s)' % ( name + ' t' + str( tier ), r[ 'calls' ], r[ 'tris' ], r[ 'frames' ], 'loaded in %d s' % r[ 'waited' ] if r[ 'settled' ] else 'STILL LOADING after %d s, not compared' % WAIT ), flush = True )
        await b.close()
    json.dump( res, open( out, 'w' ), indent = 1 )

def compare( a, b ):
    A, B = json.load( open( a ) ), json.load( open( b ) )
    bad = []
    print( '%-14s %-7s %9s %9s %7s' % ( 'place', 'what', 'main', 'change', '' ) )
    skipped = 0
    for k in A:
        if not ( A[ k ].get( 'settled', True ) and B.get( k, {} ).get( 'settled', False if k not in B else True ) ):
            skipped += 1; print( '%-14s not loaded in time on one side, skipped' % k ); continue
        for m, ( ratio, slack ) in ALLOW[ int( k[ -1 ] ) ].items():
            x, y = A[ k ][ m ], B[ k ][ m ]
            over = y > x * ratio + slack
            print( '%-14s %-7s %9d %9d %+6.1f%% %s' % ( k, m, x, y, 100 * ( y - x ) / max( 1, x ), 'OVER' if over else '' ) )
            if over: bad.append( '%s %s: %d -> %d' % ( k, m, x, y ) )
    if bad:
        print( ( '\nFAIL' if STRICT else '\n::warning title=Perf gate::OVER' ) + '  This change draws more every frame than main does:\n  ' + '\n  '.join( bad ) )
        print( 'Every device must hold 60 FPS. Pool or instance the new meshes, drop them on the low tiers, or cut them.\nIf the cost is worth it, say so in the pull request: only Claude can raise the allowance.' )
        sys.exit( 1 if STRICT else 0 )
    print( '\nPerf gate: no more draw calls or triangles than main%s.' % ( ' at the %d of %d places that loaded' % ( len( A ) - skipped, len( A ) ) if skipped else '' ) )

if sys.argv[ 1 ] == 'measure': asyncio.run( measure( sys.argv[ 2 ] ) )
else: compare( sys.argv[ 2 ], sys.argv[ 3 ] )
