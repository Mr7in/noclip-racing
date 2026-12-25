# Mapillary's features and photos round every lit junction of .cache/sig/junctions.json (one job row for the whole city: .cache/sig/city.key).
#   python3 scripts/signals/city-fetch.py [features | images]     -> .cache/sig/c/<name>-features.json, -images.json
import json, os, sys, time, functools
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
sys.path.insert( 0, 'scripts/signals' ); import fetch as F
T = Transformer.from_crs( 3301, 4326, always_xy = True ); J = { 'id': open( '.cache/sig/city.key' ).read().strip() }; D = '.cache/sig/c'; os.makedirs( D, exist_ok = True )
LOST = []
def box( k, b, q, depth = 0 ):
	x0, z0, x1, z1 = b; a = T.transform( 542000 + x0, 6589000 - z1 ); c = T.transform( 542000 + x1, 6589000 - z0 )
	try: r = F.get( J, tries = 2, k = k, sub = '%.7f,%.7f,%.7f,%.7f' % ( a[ 0 ], a[ 1 ], c[ 0 ], c[ 1 ] ), **q )
	except Exception as e: r = None
	if r is not None and ( k == 'images' or len( r ) < 2000 or depth >= 3 ): return r # (photos: any 2000 of a full cell are enough)
	if depth >= 3: LOST.append( ( k, b ) ); return []
	mx, mz = ( x0 + x1 ) / 2, ( z0 + z1 ) / 2; o = []
	for s in ( ( x0, z0, mx, mz ), ( mx, z0, x1, mz ), ( x0, mz, mx, z1 ), ( mx, mz, x1, z1 ) ): o += box( k, s, q, depth + 1 )
	return o
def one( a ):
	j, k = a; p = '%s/%s-%s.json' % ( D, j[ 'name' ], k )
	if os.path.exists( p ): return
	x, z = j[ 'c' ]; m = j[ 'r' ] + ( 14 if k == 'features' else 36 ); n = max( 1, round( 2 * m / ( 60 if k == 'features' else 45 ) ) ); s = 2 * m / n; O = {}
	for fr in ( '', ) if k == 'features' else ( '2025-04-01', '2023-06-01' ):
		if len( O ) > 60 * n * n: break
		for a in range( n ):
			for b in range( n ):
				for f in box( k, ( x - m + a * s, z - m + b * s, x - m + a * s + s, z - m + b * s + s ), { 'from': fr } if fr else {} ): O[ f[ 'id' ] ] = f
	json.dump( list( O.values() ), open( p, 'w' ) ); print( j[ 'name' ], k, len( O ), flush = True )
if __name__ == '__main__':
	L = json.load( open( '.cache/sig/junctions.json' ) ); t = time.time()
	with ThreadPoolExecutor( 12 ) as ex: list( ex.map( one, [ ( j, k ) for k in sys.argv[ 1: ] or ( 'features', 'images' ) for j in L ] ) )
	json.dump( LOST, open( D + '/lost-%d.json' % t, 'w' ) ); print( 'lost', len( LOST ), round( time.time() - t ), 's' )
