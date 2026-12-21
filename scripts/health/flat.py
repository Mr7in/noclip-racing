# Map health detector 4: near-coplanar surfaces, two drawn surfaces fighting in the depth buffer (what is counted and how: roll-flat.js;
# framework 2 in the project doc claude/kaardiagent-skoop.md).
#   python3 scripts/health/flat.py [N=60]      the next N squares of 750 m not looked at yet, most car road first (MINUTES=20 stops earlier)
#   python3 scripts/health/flat.py "x,z" ...   the squares holding these points again (after a fix)
#   python3 scripts/health/flat.py list        what stands open (verdicts not_a_fault / stale out), biggest first
# Writes scripts/health/latest/flat.json: flat [x, z, m2, material A, material B, largest gap in cm].
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright
HERE = os.path.dirname( os.path.abspath( __file__ ) ); T0 = time.time(); MINUTES = float( os.environ.get( 'MINUTES', 1e9 ) ); S = 750
OUT = os.environ.get( 'FLAT_OUT', os.path.join( HERE, 'latest', 'flat.json' ) ); ARGS = sys.argv[ 1: ]
load = lambda f: json.load( open( f ) ) if os.path.exists( f ) else {}
DB = load( OUT )
# the page, the list of squares and the wait for the streets are lanes.py's
SRC = open( HERE + '/lanes.py' ).read(); sys.argv = [ 'lanes.py' ]; NS = { '__file__': HERE + '/lanes.py' }; exec( SRC.split( 'async def measure' )[ 0 ], NS )
WAIT = SRC.split( 'JS = """' )[ 1 ].split( '""" + PROFILE' )[ 0 ]
JS = WAIT + NS[ 'PROFILE' ] + open( HERE + '/roll-flat.js' ).read().replace( 'export async function ', 'async function ' ) + "\n return rollFlat( g, await import( '/node_modules/three/build/three.module.js' ), x, z, radius );\n}"
def listing():
	V = load( HERE + '/latest/verdicts.json' ); A = [ h for v in DB.values() for h in v[ 'flat' ] if V.get( '%d_%d' % ( round( h[ 0 ] ), round( h[ 1 ] ) ), {} ).get( 'verdict' ) not in ( 'not_a_fault', 'stale' ) ]
	for h in sorted( A, key = lambda h: - h[ 2 ] ): print( '%9.1f %9.1f %7.1f m2  %s / %s  %.1f cm  level %.1f m2' % tuple( h[ :7 ] ) )
	print( len( A ), 'places in', len( DB ), 'squares' )
async def measure( pg, x, z ):
	try:
		r = await pg.evaluate( JS, [ x, z, 375 ] )
		if r[ 'meshes' ] and not r[ 'missing' ]: return r
	except Exception as e:
		if 'not ready' not in str( e ): raise
	out = dict( meshes = 0, tris = 0, area = 0, flat = [], missing = 0, samples = 0 ) # (a quarter at a time, as lanes.py: the streaming radius is smaller than the square)
	for dx in ( -187.5, 187.5 ):
		for dz in ( -187.5, 187.5 ):
			q = await pg.evaluate( JS, [ x + dx, z + dz, 187.5 ] )
			for k in out: out[ k ] += q.get( k, 0 if k != 'flat' else [] )
	return out
async def main():
	if any( ',' in a for a in ARGS ): todo = list( dict.fromkeys( tuple( int( float( v ) // S ) for v in a.split( ',' ) ) for a in ARGS ) )
	else: todo = [ k for k in NS[ 'squares' ]() if DB.get( '%d_%d' % k, {} ).get( 'city' ) != NS[ 'CITY' ] ]; print( len( todo ), 'squares left', flush = True ); todo = todo[ : int( ARGS[ 0 ] ) if ARGS else 60 ]
	async with async_playwright() as p:
		b = None; n = 0
		for i, k in enumerate( todo ):
			if ( time.time() - T0 ) / 60 > MINUTES: break
			if b is None or n and n % 25 == 0:
				if b: await b.close()
				b, pg = await NS[ 'page' ]( p )
			x, z = k[ 0 ] * S + S // 2, k[ 1 ] * S + S // 2
			try: r = await measure( pg, x, z )
			except Exception as e: print( 'square', k, 'failed', str( e )[ :100 ], flush = True ); await b.close(); b = None; continue
			if not r[ 'meshes' ] or r[ 'missing' ]: print( 'incomplete square', k, r[ 'meshes' ], r[ 'missing' ], flush = True ); continue
			n += 1
			DB[ '%d_%d' % k ] = dict( r, x = x, z = z, at = time.strftime( '%Y-%m-%dT%H:%M', time.gmtime() ), rev = NS[ 'REV' ], city = NS[ 'CITY' ] )
			json.dump( DB, open( OUT, 'w' ), separators = ( ',', ':' ), sort_keys = True )
			print( '%d / %d  %d,%d  meshes %d  places %d' % ( i + 1, len( todo ), x, z, r[ 'meshes' ], len( r[ 'flat' ] ) ), r[ 'flat' ][ :3 ], flush = True )
		if b: await b.close()
if ARGS == [ 'list' ]: listing()
elif __name__ == '__main__': asyncio.run( main() )
