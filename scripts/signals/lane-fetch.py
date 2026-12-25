# The same photos as city-fetch.py images, but asked only where an approach's drivers are (8..42 m before its lights): for places with very many photos.
#   python3 scripts/signals/lane-fetch.py     (junctions without -images.json)
import json, math, os, sys, time
from concurrent.futures import ThreadPoolExecutor
sys.path.insert( 0, 'scripts/signals' ); import fetch as F, solve as S
from pyproj import Transformer
T = Transformer.from_crs( 3301, 4326, always_xy = True ); J = { 'id': open( '.cache/sig/city.key' ).read().strip() }; D = '.cache/sig/c'
def ask( x, z, m, fr, n = 300, depth = 0 ):
	a = T.transform( 542000 + x - m, 6589000 - z - m ); c = T.transform( 542000 + x + m, 6589000 - z + m )
	try: return F.get( J, tries = 1, k = 'images', sub = '%.7f,%.7f,%.7f,%.7f' % ( a[ 0 ], a[ 1 ], c[ 0 ], c[ 1 ] ), n = n, **{ 'from': fr } )
	except Exception:
		if depth > 1: return []
		o = []
		for u in ( -m / 2, m / 2 ):
			for v in ( -m / 2, m / 2 ): o += ask( x + u, z + v, m / 2, fr, 150, depth + 1 )
		return o
def one( j ):
	p = '%s/%s-images.json' % ( D, j[ 'name' ] )
	if os.path.exists( p ): return
	O = {}
	for a in S.approaches( j ):
		r = math.radians( a[ 'h' ] ); Q = []
		for d in ( 15, 32 ): Q += ask( a[ 'x' ] - math.sin( r ) * d, a[ 'z' ] + math.cos( r ) * d, 9, '2025-06-01' )
		if len( Q ) < 40:
			for d in ( 15, 32 ): Q += ask( a[ 'x' ] - math.sin( r ) * d, a[ 'z' ] + math.cos( r ) * d, 11, '2023-06-01' )
		for f in Q: O[ f[ 'id' ] ] = f
	json.dump( list( O.values() ), open( p, 'w' ) ); print( j[ 'name' ], len( O ), flush = True )
t = time.time()
with ThreadPoolExecutor( 10 ) as ex: list( ex.map( one, json.load( open( '.cache/sig/junctions.json' ) ) ) )
print( 'done', round( time.time() - t ) )
