# The photos that see a junction's lights, through the lights themselves (Mapillary's features name their photos): quick where photos are very many.
#   python3 scripts/signals/light-fetch.py     (junctions without -images.json)
import json, math, os, sys, time, random
from concurrent.futures import ThreadPoolExecutor
sys.path.insert( 0, 'scripts/signals' ); import fetch as F, solve as S, pose as P
from pyproj import Transformer
T = Transformer.from_crs( 3301, 4326, always_xy = True ); J = { 'id': P.KEY }; D = '.cache/sig/c'; POOL = ThreadPoolExecutor( 24 )
def ask( x, z, m, depth = 0 ):
	a = T.transform( 542000 + x - m, 6589000 - z - m ); c = T.transform( 542000 + x + m, 6589000 - z + m )
	try: return F.get( J, tries = 1, k = 'features', sub = '%.7f,%.7f,%.7f,%.7f' % ( a[ 0 ], a[ 1 ], c[ 0 ], c[ 1 ] ), v = 'object--traffic-light--general-upright-front' )
	except Exception:
		if depth > 2: return []
		o = []
		for u in ( -m / 2, m / 2 ):
			for v in ( -m / 2, m / 2 ): o += ask( x + u, z + v, m / 2, depth + 1 )
		return o
def one( j ):
	p = '%s/%s-images.json' % ( D, j[ 'name' ] )
	if os.path.exists( p ): return
	x, z = j[ 'c' ]; m = j[ 'r' ] + 8; n = max( 1, math.ceil( m / 25 ) ); h = m / n; I = {}
	for a in range( n ):
		for b in range( n ):
			for f in ask( x - m + h * ( 2 * a + 1 ), z - m + h * ( 2 * b + 1 ), h ):
				if f[ 'last_seen_at' ] < '2023-06': continue
				for i in f[ 'images' ][ 'data' ]: I[ i[ 'id' ] ] = P.game( *i[ 'geometry' ][ 'coordinates' ] )
	want = set()
	for a in S.approaches( j ):
		r = math.radians( a[ 'h' ] ); B = {}
		for i, ( u, v ) in I.items():
			dx, dz = a[ 'x' ] - u, a[ 'z' ] - v; al = dx * math.sin( r ) - dz * math.cos( r ); ac = dx * math.cos( r ) + dz * math.sin( r )
			if 5 <= al <= 45 and abs( ac ) < 14: B.setdefault( int( al // 8 ), [] ).append( i )
		for k in B: random.Random( 1 ).shuffle( B[ k ] ); want |= set( B[ k ][ :14 ] )
	out = []
	for i, d in zip( want, POOL.map( P.det, want ) ):
		q = d and d.get( 'pose' )
		if q and q.get( 'computed_geometry' ): out.append( dict( id = i, captured_at = q.get( 'captured_at' ) or 0, computed_geometry = q[ 'computed_geometry' ], computed_compass_angle = q.get( 'computed_compass_angle' ), is_pano = q.get( 'is_pano' ), sequence = q.get( 'sequence' ) or i ) )
	json.dump( out, open( p, 'w' ) ); print( j[ 'name' ], len( I ), len( out ), flush = True )
t = time.time()
with ThreadPoolExecutor( 8 ) as ex: list( ex.map( one, json.load( open( '.cache/sig/junctions.json' ) ) ) )
print( 'done', round( time.time() - t ) )
