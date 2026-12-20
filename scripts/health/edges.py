# Map health: the edges of the big roads out of town (what is measured: roll-edges.js; Martin, 20 Dec 2026: the new map's roads must be one smooth surface to their edges).
#   python3 scripts/health/edges.py [N=60]      the next N squares of 750 m with a kind-1 road out of town not rolled yet, most of it first (MINUTES=20 stops earlier)
#   python3 scripts/health/edges.py "x,z" ...   the squares holding these points again
#   python3 scripts/health/edges.py list        what stands open (verdicts not_a_fault / stale out), worst first
#   RECALL=1 ...                                rolls the ground without the verge of 20 Dec 2026 (must find Paldiski mnt, "-28125,11625"); writes nothing
# Writes scripts/health/latest/edges.json: edges [x, z, step | lip, metres, way id, metres past the asphalt's edge, side, count], a 15 m cluster's worst only.
import asyncio, glob, json, math, os, sys, time
from playwright.async_api import async_playwright
HERE = os.path.dirname( os.path.abspath( __file__ ) ); T0 = time.time(); MINUTES = float( os.environ.get( 'MINUTES', 1e9 ) ); S = 750
OUT = os.environ.get( 'EDGES_OUT', os.path.join( HERE, 'latest', 'edges.json' ) ); ARGS = sys.argv[ 1: ]; RECALL = bool( os.environ.get( 'RECALL' ) )
load = lambda f: json.load( open( f ) ) if os.path.exists( f ) else {}
DB = load( OUT )
SRC = open( HERE + '/lanes.py' ).read(); sys.argv = [ 'lanes.py' ]; NS = { '__file__': HERE + '/lanes.py' }; exec( SRC.split( 'async def measure' )[ 0 ], NS ) # (the page and the wait for the streets are lanes.py's)
JS = SRC.split( 'JS = """' )[ 1 ].split( '""" + PROFILE' )[ 0 ] + NS[ 'PROFILE' ] + open( HERE + '/roll-edges.js' ).read().replace( 'export function ', 'function ' ) + '\n return rollEdges( R, W, x, z, widthFn, radius, %s );\n}' % ( 'true' if RECALL else 'false' )
def townhull(): # roads.js TOWN: the hull of the town signs; inside it and 120 m round it an edge is a kerb and nothing is rolled
	P = sorted( ( s[ 'x' ], s[ 'z' ] ) for s in json.load( open( os.path.join( NS[ 'ROOT' ], 'src', 'signs-data.json' ) ) ) if s[ 't' ] in ( 0, 1 ) )
	def half( Q ):
		o = []
		for p in Q:
			while len( o ) > 1 and ( o[ -1 ][ 0 ] - o[ -2 ][ 0 ] ) * ( p[ 1 ] - o[ -2 ][ 1 ] ) - ( o[ -1 ][ 1 ] - o[ -2 ][ 1 ] ) * ( p[ 0 ] - o[ -2 ][ 0 ] ) <= 0: o.pop()
			o.append( p )
		return o[ :-1 ]
	return half( P ) + half( P[ ::-1 ] )
def squares(): # kind-1 road out of town per square, km
	B = {}; H = townhull(); TOWN = lambda x, z: all( ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( x - a[ 0 ] ) >= -120 * math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) for a, b in zip( H, H[ 1: ] + H[ :1 ] ) )
	for f in glob.glob( os.path.join( NS[ 'ROOT' ], 'public', 'city', 'pk_o_*.txt' ) ):
		for line in open( f, encoding = 'utf8' ):
			for w in json.loads( line.partition( '\t' )[ 2 ] or '{}' ).get( 'w', [] ):
				if w[ 0 ] != 1 or w[ 4 ] or len( w ) > 10 and w[ 10 ]: continue
				P = w[ 7 ]
				for k in range( 0, len( P ) - 3, 2 ):
					if TOWN( P[ k ], P[ k + 1 ] ): continue
					key = ( int( P[ k ] // S ), int( P[ k + 1 ] // S ) ); B[ key ] = B.get( key, 0 ) + math.hypot( P[ k + 2 ] - P[ k ], P[ k + 3 ] - P[ k + 1 ] )
	return [ k for k, l in sorted( B.items(), key = lambda kv: - kv[ 1 ] ) if l > 200 ]
def listing():
	V = load( HERE + '/latest/verdicts.json' ); A = [ h for v in DB.values() for h in v[ 'edges' ] if V.get( '%d_%d' % ( round( h[ 0 ] ), round( h[ 1 ] ) ), {} ).get( 'verdict' ) not in ( 'not_a_fault', 'stale' ) ]
	for h in sorted( A, key = lambda h: - abs( h[ 3 ] ) ): print( '%9.1f %9.1f  %-4s %+.2f m  way %s  %+.2f m past the edge  side %+d  x%d' % tuple( h ) )
	print( len( A ), 'places in', len( DB ), 'squares,', round( sum( v[ 'metres' ] for v in DB.values() ) / 1000 ), 'km of edge' )
def cluster( A ):
	out = []
	for s in sorted( A, key = lambda s: - abs( s[ 3 ] ) ):
		for q in out:
			if q[ 4 ] == s[ 4 ] and q[ 6 ] == s[ 6 ] and math.hypot( q[ 0 ] - s[ 0 ], q[ 1 ] - s[ 1 ] ) < 15: q[ 7 ] += 1; break
		else: out.append( s + [ 1 ] )
	return out
async def measure( pg, x, z ):
	try:
		r = await pg.evaluate( JS, [ x, z, 375 ] )
		if r[ 'metres' ] and not r[ 'missing' ]: return r
	except Exception as e:
		if 'not ready' not in str( e ): raise
	out = dict( ways = 0, metres = 0, missing = 0, edges = [] )
	for dx in ( -187.5, 187.5 ):
		for dz in ( -187.5, 187.5 ):
			q = await pg.evaluate( JS, [ x + dx, z + dz, 187.5 ] )
			for k in out: out[ k ] += q.get( k, 0 if k != 'edges' else [] )
	return out
async def main():
	if any( ',' in a for a in ARGS ): todo = list( dict.fromkeys( tuple( int( float( v ) // S ) for v in a.split( ',' ) ) for a in ARGS ) )
	else: todo = [ k for k in squares() if DB.get( '%d_%d' % k, {} ).get( 'city' ) != NS[ 'CITY' ] ]; print( len( todo ), 'squares left', flush = True ); todo = todo[ : int( ARGS[ 0 ] ) if ARGS else 60 ]
	async with async_playwright() as p:
		b = None; n = 0
		for i, k in enumerate( todo ):
			if ( time.time() - T0 ) / 60 > MINUTES: break
			if b is None or n and n % 15 == 0:
				if b: await b.close()
				b, pg = await NS[ 'page' ]( p )
			x, z = k[ 0 ] * S + S // 2, k[ 1 ] * S + S // 2
			try: r = await measure( pg, x, z )
			except Exception as e: print( 'square', k, 'failed', str( e )[ :100 ], flush = True ); await b.close(); b = None; continue
			if r[ 'missing' ]: print( 'incomplete square', k, r[ 'missing' ], flush = True ); continue
			n += 1; r[ 'metres' ] = round( r[ 'metres' ] ); r[ 'edges' ] = cluster( r[ 'edges' ] )
			if not RECALL:
				DB[ '%d_%d' % k ] = dict( r, x = x, z = z, at = time.strftime( '%Y-%m-%dT%H:%M', time.gmtime() ), rev = NS[ 'REV' ], city = NS[ 'CITY' ] )
				json.dump( DB, open( OUT, 'w' ), separators = ( ',', ':' ), sort_keys = True )
			print( '%d / %d  %d,%d  %d m of edge  places %d' % ( i + 1, len( todo ), x, z, r[ 'metres' ], len( r[ 'edges' ] ) ), r[ 'edges' ][ :3 ], flush = True )
		if b: await b.close()
if ARGS == [ 'list' ]: listing()
else: asyncio.run( main() )
