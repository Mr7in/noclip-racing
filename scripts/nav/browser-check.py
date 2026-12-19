# The navigator in the running game (dev server on 5173, public/city there): routes from places in Tallinn, pictures of the
# turn card and the maps, and a robot drive along every route on the game's own streets.
#   python3 scripts/nav/browser-check.py [out folder]       (SHOTS=0: no pictures; ROUTES=n: how many robot routes)
# The robot puts the car every 8 m along the route (the chunks load as it goes) and asks the game: is the point on a drawn
# carriageway (roads.surface), and is the route's right-hand side the right way (roads.laneAt, the Boonusklass lane test)?
import asyncio, os, sys, json
from playwright.async_api import async_playwright
OUT = sys.argv[ 1 ] if len( sys.argv ) > 1 else '/tmp/navshots'
os.makedirs( OUT, exist_ok = True )
N = int( os.environ.get( 'ROUTES', '8' ) )
# start, goal (game metres): courier-length trips across the inner city, a one-way old town, Lasnamäe, Mustamäe
TRIPS = [ ( -1300, 1200, 700, 500 ), ( 300, 300, -900, 1700 ), ( 2000, 300, 3600, -300 ), ( -2400, 2200, -1000, 3300 ),
	( 600, 900, 2400, 1500 ), ( -600, 200, 800, 600 ), ( 4200, -800, 2600, 200 ), ( -3000, 1500, -1600, 600 ),
	( 1000, 2600, -300, 1200 ), ( 3000, 1500, 4800, 300 ) ]
ROBOT = r"""async ( pts ) => {
 const g = window.__game, RD = g.roads; g.loadBudget = 400;
 const res = { n: 0, off: 0, wrong: 0, bad: [] };
 const wait = ms => new Promise( r => setTimeout( r, ms ) );
 let lastT = null;
 for ( let k = 0; k + 3 < pts.length; k += 2 ) {
  const ax = pts[ k ], az = pts[ k + 1 ], bx = pts[ k + 2 ], bz = pts[ k + 3 ], L = Math.hypot( bx - ax, bz - az ); if ( L < 0.5 ) continue;
  const hx = ( bx - ax ) / L, hz = ( bz - az ) / L;
  for ( let s = 0; s < L; s += 8 ) {
   const x = ax + hx * s, z = az + hz * s;
   if ( ! lastT || Math.hypot( x - lastT[ 0 ], z - lastT[ 1 ] ) > 180 ) {
    g.teleport( x + 542000, 6589000 - z ); lastT = [ x, z ];
    for ( let w = 0; w < 80; w ++ ) { await wait( 150 ); if ( ! g.spawning && [ ...RD.chunks.values() ].some( c => c.data && c.surf && Math.abs( c.e0 + 125 - ( x + 542000 ) ) < 130 && Math.abs( c.n0 + 125 - ( 6589000 - z ) ) < 130 ) ) break; }
    await wait( 300 );
   }
   // the route's line is OSM's centre line: the test point is 1.5 m right of it (the right-hand half of a two-way street)
   // wrong way = every point across the carriageway reads wrong (a one-way piece driven against). A two-way street whose
   // drawn centre lies beside OSM's line reads right somewhere across it, so the line's own offset does not count.
   let on = false, okSome = false, n = 0;
   for ( let off = - 4; off <= 7; off += 1 ) {
    const px = x - hz * off, pz = z + hx * off;
    if ( RD.surface( px, pz ) % 7 === 0 ) continue;
    on = true;
    const a = RD.laneAt( px, pz, undefined, hx, hz );
    if ( ! a ) continue;
    n ++; if ( ! a.wrong ) okSome = true;
   }
   const wrong = on && n > 0 && ! okSome;
   res.n ++;
   if ( ! on ) { res.off ++; if ( res.bad.length < 20 ) res.bad.push( [ 'off', Math.round( x ), Math.round( z ) ] ); }
   if ( wrong ) { res.wrong ++; if ( res.bad.length < 20 ) res.bad.push( [ 'wrong way', Math.round( x ), Math.round( z ) ] ); }
  }
 }
 return res;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch( executable_path = '/usr/bin/google-chrome', args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] )
        shots = os.environ.get( 'SHOTS', '1' ) != '0'
        for vw, vh, touch, tag in ( [ ( 1280, 720, False, 'desk' ), ( 390, 844, True, 'phone' ) ] if shots else [ ( 640, 400, False, 'desk' ) ] ):
            ctx = await b.new_context( viewport = { 'width': vw, 'height': vh }, has_touch = touch, is_mobile = touch, device_scale_factor = 1 )
            pg = await ctx.new_page()
            pg.on( 'pageerror', lambda e: print( 'PAGEERROR', str( e )[ :300 ] ) )
            await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:5173/' ) + '?notrack' )
            for i in range( 300 ):
                await pg.wait_for_timeout( 1000 )
                if await pg.evaluate( "() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }" ): break
            for i in range( 120 ):
                await pg.evaluate( "() => window.__game.startGame()" )
                await pg.wait_for_timeout( 1000 )
                if not await pg.evaluate( "() => window.__game.inMenu || !!window.__game.spawning" ): break
            # a trip: the car at the first start, the destination at its goal
            x0, z0, x1, z1 = TRIPS[ 0 ]
            await pg.evaluate( f"() => window.__game.teleport( {x0} + 542000, 6589000 - ({z0}) )" )
            for i in range( 60 ):
                await pg.wait_for_timeout( 500 )
                if not await pg.evaluate( "() => !!window.__game.spawning" ): break
            await pg.wait_for_timeout( 2500 )
            await pg.evaluate( f"() => window.__game.nav.setDest( {{ x: {x1}, z: {z1}, label: 'Test' }} )" )
            for i in range( 40 ):
                await pg.wait_for_timeout( 500 )
                st = await pg.evaluate( "() => { const n = window.__game.nav; return { ok: n.ok, failed: n.failed, R: !!n.R, next: n.next() } }" )
                if st[ 'R' ]: break
            print( tag, 'route state', json.dumps( st ) )
            if shots:
                await pg.wait_for_timeout( 1500 )
                await pg.screenshot( path = f'{OUT}/{tag}-drive.png' )
                await pg.evaluate( "() => window.__game.openMap()" )
                await pg.wait_for_timeout( 3500 )
                await pg.screenshot( path = f'{OUT}/{tag}-bigmap.png' )
                await pg.evaluate( "() => window.__game.navNearest( 'fuel' )" )
                await pg.wait_for_timeout( 3500 )
                await pg.screenshot( path = f'{OUT}/{tag}-nearest.png' )
                await pg.evaluate( "() => window.__game.closeMap()" )
            if tag == 'desk' and N:
                tot = { 'n': 0, 'off': 0, 'wrong': 0 }
                for k, ( ax, az, bx, bz ) in enumerate( TRIPS[ :N ] ):
                    await pg.evaluate( "() => window.__game.nav.setDest( null )" )
                    R = await pg.evaluate( f"""async () => {{ const n = window.__game.nav; const r = await n.ask( {{ op: 'route', from: {{ x: {ax}, z: {az}, hx: 0, hz: 0 }}, to: {{ x: {bx}, z: {bz} }} }} ); return r.r ? {{ pts: r.r.pts, len: r.r.len, marks: r.r.marks.length }} : null }}""" )
                    if not R: print( 'trip', k, 'no route' ); continue
                    r = await pg.evaluate( ROBOT, R[ 'pts' ] )
                    for q in ( 'n', 'off', 'wrong' ): tot[ q ] += r[ q ]
                    print( f"trip {k}: {R['len']:.0f} m, {R['marks']} marks, points {r['n']}, off the carriageway {r['off']}, against the way (every point across reads wrong) {r['wrong']}", r[ 'bad' ][ :8 ], flush = True )
                print( 'robot total', tot )
            await ctx.close()
        await b.close()
asyncio.run( main() )
