# Map health, check 2: real jumps on the lanes. Rolls every car way of the map (on the ground, kinds 1..3) at 0.5 m over the drawn
# driving surface, on the centre line and 0.9 m to both sides, and keeps every place where it jumps by more than 15 cm
# in half a metre (walls/check.py's test, over the whole map; the lidar comparison cannot see these: a kerb-high edge is far under its 0.7 m).
#   python3 scripts/health/steps.py [N=60]      the next N squares of 750 m not rolled yet, most car road first (MINUTES=20 stops earlier)
#   python3 scripts/health/steps.py "x,z" ...   the squares holding these points again (after a fix)
#   python3 scripts/health/steps.py list        what stands open, worst first, 15 m clusters
# Writes scripts/health/latest/steps.json: per square { x, z, ways, at, steps: [ x, z, jump m, way id, offset ] } (a cluster's biggest only).
import asyncio, glob, json, math, os, sys, time
from playwright.async_api import async_playwright
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.normpath( os.path.join( HERE, '..', '..' ) )
OUT = os.environ.get( 'STEPS_OUT', os.path.join( HERE, 'latest', 'steps.json' ) ); S = 750; T0 = time.time(); MINUTES = float( os.environ.get( 'MINUTES', 1e9 ) )
DB = json.load( open( OUT ) ) if os.path.exists( OUT ) else {}
def squares():
	B = {}
	for f in glob.glob( os.path.join( ROOT, 'public', 'city', 'pk_o_*.txt' ) ):
		for line in open( f, encoding = 'utf8' ):
			for w in json.loads( line.partition( '\t' )[ 2 ] or '{}' ).get( 'w', [] ):
				if w[ 0 ] > 3 or w[ 4 ]: continue
				P = w[ 7 ]
				for k in range( 0, len( P ) - 3, 2 ): key = ( int( P[ k ] // S ), int( P[ k + 1 ] // S ) ); B[ key ] = B.get( key, 0 ) + math.hypot( P[ k + 2 ] - P[ k ], P[ k + 3 ] - P[ k + 1 ] )
	return [ k for k, _ in sorted( B.items(), key = lambda kv: - kv[ 1 ] ) ]
def listing():
	A = [ s for v in DB.values() for s in v[ 'steps' ] ]
	for s in sorted( A, key = lambda s: - abs( s[ 2 ] ) ): print( '%9.1f %9.1f  %+.2f  way %s  side %s' % tuple( s[ :5 ] ) )
	print( len( A ), 'places in', len( DB ), 'squares' )
JS = """async ( [ x, z ] ) => {
 const g = window.__game, R = g.roads, W = g.world; g.freeze = false; g.teleport( x + 542000, 6589000 - z ); g.loadBudget = 400;
 const ready = () => { const c = [ ...R.chunks.values() ].filter( c => Math.abs( c.e0 + 125 - x - 542000 ) < 450 && Math.abs( c.n0 + 125 - 6589000 + z ) < 450 ); return c.length && c.every( c => c.group ); };
 const near = () => [ ...R.chunks.values() ].some( c => Math.abs( c.e0 + 125 - x - 542000 ) < 300 && Math.abs( c.n0 + 125 - 6589000 + z ) < 300 );
 for ( let k = 0; k < 1000 && ! ready(); k ++ ) { await new Promise( r => setTimeout( r, 200 ) ); if ( k > 60 && ! near() ) return { ways: 0, steps: [] }; } // (the square's middle lies outside the game: no teleport there)
 await new Promise( r => setTimeout( r, 3000 ) );
 // (the first square after the page opens sometimes came back without finds, seen at 1875,-1125 in the port: 0 places, then 4 on the next roll. Waiting for late chunks did not cure it there: roll a port square twice)
 const count = () => [ ...R.chunks.values() ].filter( c => c.group && c.data ).length; for ( let k = 0, n = count(); k < 30; k ++ ) { await new Promise( r => setTimeout( r, 1500 ) ); const m = count(); if ( m === n && ready() ) break; n = m; }
 const inside = ( px, pz ) => Math.abs( px - x ) < 375 && Math.abs( pz - z ) < 375, seam = v => Math.abs( v / 250 - Math.round( v / 250 ) ) < 0.004, o = { ways: 0, steps: [] };
 for ( const c of R.chunks.values() ) for ( const w of ( c.group && c.data && c.data.w ) || [] ) {
  if ( w[ 0 ] > 3 || w[ 4 ] ) continue; const f = w[ 7 ], hw = w[ 1 ] / 2; o.ways ++;
  for ( const e of [ 0, Math.min( 0.9, hw - 0.6 ), - Math.min( 0.9, hw - 0.6 ) ] ) { let py = null;
   for ( let k = 0; k + 3 < f.length; k += 2 ) {
    const L = Math.hypot( f[ k + 2 ] - f[ k ], f[ k + 3 ] - f[ k + 1 ] ), m = Math.max( 1, Math.ceil( L / 0.5 ) ), ux = ( f[ k + 2 ] - f[ k ] ) / ( L || 1 ), uz = ( f[ k + 3 ] - f[ k + 1 ] ) / ( L || 1 ); if ( e ) py = null;
    for ( let s = 0; s <= m; s ++ ) {
     const px = f[ k ] + ( f[ k + 2 ] - f[ k ] ) * s / m + uz * e, pz = f[ k + 1 ] + ( f[ k + 3 ] - f[ k + 1 ] ) * s / m - ux * e;
     if ( ! inside( px, pz ) ) { py = null; continue; }
     const y = W.ground( px, pz, ( py !== null ? py : w[ 9 ] ? w[ 9 ][ k / 2 ] : W.height( px, pz ) ) + 0.4 ); // (from the car's own level: from 3 m up a low ramp's deck beside the way was taken for its road)
     if ( py !== null && Math.abs( y - py ) > 0.15 && ! seam( px ) && ! seam( pz ) ) o.steps.push( [ + px.toFixed( 1 ), + pz.toFixed( 1 ), + ( y - py ).toFixed( 2 ), w[ 12 ], + e.toFixed( 1 ) ] );
     py = y;
    } } } }
 return o;
}"""
def cluster( A ):
	out = []
	for s in sorted( A, key = lambda s: - abs( s[ 2 ] ) ):
		for q in out:
			if math.hypot( q[ 0 ] - s[ 0 ], q[ 1 ] - s[ 1 ] ) < 15: q[ 5 ] += 1; break
		else: out.append( s + [ 1 ] )
	return out
async def page( p ):
	b = await p.chromium.launch( executable_path = os.environ.get( 'CHROME', '/usr/bin/google-chrome' ), args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] )
	pg = await b.new_page( viewport = { 'width': 320, 'height': 180 } ); await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:5173/' ) + '?notrack' )
	for i in range( 240 ):
		await pg.wait_for_timeout( 1000 )
		if await pg.evaluate( "() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }" ): break
	for i in range( 120 ):
		await pg.evaluate( "() => window.__game.startGame()" ); await pg.wait_for_timeout( 1000 )
		if not await pg.evaluate( "() => window.__game.inMenu || !!window.__game.spawning" ): break
	return b, pg
async def main():
	pts = [ a for a in sys.argv[ 1: ] if ',' in a ]
	if pts: todo = list( dict.fromkeys( ( int( float( a.split( ',' )[ 0 ] ) // S ), int( float( a.split( ',' )[ 1 ] ) // S ) ) for a in pts ) )
	else: todo = [ k for k in squares() if '%d_%d' % k not in DB ]; print( len( todo ), 'squares left', flush = True ); todo = todo[ :int( sys.argv[ 1 ] ) if len( sys.argv ) > 1 else 60 ]
	async with async_playwright() as p:
		b = None; n = 0
		for i, k in enumerate( todo ):
			if ( time.time() - T0 ) / 60 > MINUTES: break
			if b is None or n and n % 15 == 0:
				if b: await b.close()
				b, pg = await page( p )
			x, z = k[ 0 ] * S + S // 2, k[ 1 ] * S + S // 2
			try: r = await pg.evaluate( JS, [ x, z ] )
			except Exception as e: print( 'square', k, 'failed', str( e )[ :100 ], flush = True ); await b.close(); b = None; continue
			n += 1; C = cluster( r[ 'steps' ] ); DB[ '%d_%d' % k ] = { 'x': x, 'z': z, 'ways': r[ 'ways' ], 'at': time.strftime( '%Y-%m-%dT%H:%M', time.gmtime() ), 'steps': C }; json.dump( DB, open( OUT, 'w' ), separators = ( ',', ':' ), sort_keys = True )
			print( '%d / %d  %d,%d  ways %d  places %d' % ( i + 1, len( todo ), x, z, r[ 'ways' ], len( C ) ), C[ :3 ], flush = True )
		if b: await b.close()
if sys.argv[ 1: ] == [ 'list' ]: listing()
else: asyncio.run( main() )
