# Places where the game's smoothed terrain washes a step out (map health, 18 Dec 2026). Everything in the game lies on the 5 m terrain
# model smoothed over ~15 m (public/city/s_*.bin): a retaining wall, a sunk walk or the toe of a bank became a 30 m slope, and the
# yard, walk or car park beside it stood 1..2 m off its real height. Where the 5 m model itself (h_*.bin) agrees with the 1 m lidar,
# the smoothed nodes round such a find go back to the model. One cause for a third of all map health finds.
#   python3 scripts/terrain/crisp.py find [N]        finds of scripts/health/latest/boxes.json with this cause, worst first
#   python3 scripts/terrain/crisp.py add N           the N worst of them not in a zone yet -> zones.json
#   python3 scripts/terrain/crisp.py build           scripts/terrain/zones.json -> public/terrain-crisp.json
# zones.json: [ x, z, radius, mode, cap, why ]; mode "model" = the 5 m model (the lidar where that is lower: a heap gone since; "raw" = without that), "lidar" = the 1 m lidar (a paved yard where the model
# keeps stockpiles or a pit of an older survey: flat open ground only, at most `cap` m over the model, so not a roof; heaps, cars and houses take the nearest such ground).
# Mode "low" = the lowest open lidar ground within 4 m, never over the model: the foot of a wall or a sunk walk narrower than two
# nodes, so the step stands behind the paving's edge and not on it (the later zone wins where two overlap).
# Mode "fill" = "lidar" also under the sea level: a building pit of the old survey (-1..-4 m) that the game filled with water.
# Mode "set" = level ground at `cap` metres (round a sunk ramp, src/garage-ramps.json: the cut lays its own floor, the model has only a blurred hollow).
# Mode "dtm" = the 1 m bare ground itself (scripts/walls/fetch-dtm.py, folder DTM or .cache/dtm): a steep wooded slope, where the 5 m model rounds the banks and the
# surface model is all crowns (Nõmme mägi, 26 Dec 2026). ONLY=<word in why> lays just those zones over the published file (the other zones' sheets are not needed).
# Near walls.js walls the game adds a correction made for the smoothed terrain: it is taken off the node first, and nodes within
# 8 m of a wall (where the correction jumps), rock cuttings, ports and the sea stay as they are.
# world.js `loadCrisp` reads the result: per terrain tile [ node, height dm or -9999, smoothed dm ] as public/harbour.json's nodes.
import sys, os, json, glob, math, functools, numpy as np
from scipy import ndimage as nd
SRC = open( 'scripts/health/scan.py' ).read().split( 'def boxes()' )[ 0 ].replace( 'os.path.abspath( __file__ )', repr( os.path.abspath( 'scripts/health/scan.py' ) ) ); exec( SRC )
S = 401; FEATHER = 20.0
sys.path.insert( 0, 'scripts/terrain' ); from model import tile # the 5 m terrain at its true place, as world.js has it
def node( p, gx, gy ): # nodes by their place on the whole map, 5 m apart from x -16000, z 19000 (gy grows north)
	a = tile( p, gx // 400, gy // 400 ); return float( a[ gy % 400, gx % 400 ] ) if a is not None else None
def at( p, x, z ):
	u, v = ( x + 16000 ) / 5, ( 19000 - z ) / 5; i, j = int( u ), int( v ); u -= i; v -= j; q = [ node( p, i + a, j + b ) for b in ( 0, 1 ) for a in ( 0, 1 ) ]
	return None if None in q else ( q[ 0 ] * ( 1 - u ) + q[ 1 ] * u ) * ( 1 - v ) + ( q[ 2 ] * ( 1 - u ) + q[ 3 ] * u ) * v
def lid( x, z, h = 1, pc = 50 ):
	E, N = x + 542000, 6589000 - z; a = sheet( int( N // 1000 ), int( E // 1000 ) )
	if a is None: return None
	i, j = int( E % 1000 ), int( 999 - N % 1000 ); return float( np.percentile( a[ max( 0, j - h ):j + h + 1, max( 0, i - h ):i + h + 1 ], pc ) )
def finds():
	o = []
	for k, b in json.load( open( 'scripts/health/latest/boxes.json' ) ).items():
		for f in b[ 'finds' ]:
			if f[ 0 ] == 'roof': continue
			x, z = f[ 2 ], f[ 3 ]; r, s, l = at( 'h', x, z ), at( 's', x, z ), lid( x, z )
			if None in ( r, s, l ): continue
			if ( s - l ) * f[ 4 ] > 0 and abs( s - l ) > 0.6 and abs( r - l ) < 0.6 * abs( s - l ): o.append( ( f[ 1 ] * abs( f[ 4 ] ), k, f, round( r - l, 1 ), round( s - l, 1 ) ) )
	return sorted( o, key = lambda a: - a[ 0 ] )
if sys.argv[ 1 ] == 'find':
	F = finds(); print( len( F ), 'finds,', sum( f[ 2 ][ 1 ] for f in F ), 'm2' )
	for f in F[ :int( sys.argv[ 2 ] ) if len( sys.argv ) > 2 else 40 ]: print( '%-8s %-5s %4d m2 %9.1f %9.1f  %+.1f %-8s model %+.1f smoothed %+.1f' % ( f[ 1 ], *f[ 2 ], f[ 3 ], f[ 4 ] ) )
	sys.exit()
Z = json.load( open( 'scripts/terrain/zones.json' ) )
def put(): open( 'scripts/terrain/zones.json', 'w' ).write( '[\n' + ',\n'.join( json.dumps( z, ensure_ascii = False ) for z in Z ) + '\n]\n' )
if sys.argv[ 1 ] == 'add':
	n = int( sys.argv[ 2 ] )
	for _, k, f, *_ in finds():
		if n <= 0: break
		if any( math.hypot( z[ 0 ] - f[ 2 ], z[ 1 ] - f[ 3 ] ) < z[ 2 ] - 25 for z in Z ): continue
		Z.append( [ f[ 2 ], f[ 3 ], round( math.sqrt( f[ 1 ] ) + 30 ), 'model', 0, 'find in box ' + k ] ); n -= 1
	put(); sys.exit()
# what must keep the smoothed terrain
KEEP = {}; BUCK = 50
def keep( x, z, r ): KEEP.setdefault( ( int( x // BUCK ), int( z // BUCK ) ), [] ).append( ( x, z, r ) )
for X in json.load( open( 'src/cuttings-data.json' ) ).values():
	for k in range( 0, len( X ), 12 ): keep( X[ k ], X[ k + 1 ], 45 )
def held( x, z ): # distance to the nearest such place less its radius
	a, b = int( x // BUCK ), int( z // BUCK ); return min( ( math.hypot( p[ 0 ] - x, p[ 1 ] - z ) - p[ 2 ] for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) for p in KEEP.get( ( a + i, b + j ), () ) ), default = 99 )
HN = { k: set( l[ ::3 ] ) for k, l in json.load( open( 'public/harbour.json' ) )[ 'nodes' ].items() }
@functools.lru_cache( 400 )
def wallC( e, n ): # a 250 m chunk's wall correction (m, added to the smoothed terrain in the game) and its wall segments
	f = 'public/walls/w_%d_%d.json' % ( e // 1000, n // 1000 ); M = np.zeros( ( 252, 252 ) ); G = []
	if os.path.exists( f ):
		d = json.load( open( f ) ).get( '%d_%d' % ( e, n ), {} ); s = d.get( 's' ) or []; G = [ s[ k:k + 4 ] for k in range( 0, len( s ), 5 ) ]
		for r in d.get( 'c' ) or []: v = np.cumsum( r[ 2: ] ); M[ r[ 0 ] + 1, r[ 1 ] + 1:r[ 1 ] + 1 + len( v ) ] = v / 100
	return M, G
def walled( x, z ): # the correction at a point, and the distance to the nearest wall
	E, N = x + 542000, 6589000 - z; e, n = int( E // 250 ) * 250, int( N // 250 ) * 250; i, j = int( E - e ) + 1, int( N - n ) + 1; d = 99
	for a in ( -1, 0, 1 ):
		for b in ( -1, 0, 1 ):
			for ax, az, bx, bz in wallC( e + a * 250, n + b * 250 )[ 1 ]:
				l = ( bx - ax ) ** 2 + ( bz - az ) ** 2 or 1; t = min( 1, max( 0, ( ( x - ax ) * ( bx - ax ) + ( z - az ) * ( bz - az ) ) / l ) ); d = min( d, math.hypot( ax + t * ( bx - ax ) - x, az + t * ( bz - az ) - z ) )
	return float( wallC( e, n )[ 0 ][ max( 0, j - 1 ):j + 1, max( 0, i - 1 ):i + 1 ].mean() ), d
OUT = {}; W = {}
ONLY = os.environ.get( 'ONLY' ); BARE = {}
def bare( x, z ): # the median of 3 x 3 m of the bare ground
	import rasterio
	E, N = x + 542000, 6589000 - z; e, n = int( E // 5000 ) * 5, int( N // 5000 ) * 5; f = '%s/%d%d%d%d%d.tif' % ( os.environ.get( 'DTM', '.cache/dtm' ), ( n - 5900 ) // 100, ( e - 200 ) // 100, ( n - 5900 ) % 100 // 10, ( e - 200 ) % 100 // 10, 1 + ( e % 10 >= 5 ) + 2 * ( n % 10 >= 5 ) )
	if f not in BARE: BARE[ f ] = rasterio.open( f )
	r, c = BARE[ f ].index( E, N ); q = BARE[ f ].read( 1, window = ( ( r - 1, r + 2 ), ( c - 1, c + 2 ) ) ); return float( np.median( q ) )
for x, z, R, mode, cap, *why in Z:
	if ONLY and ONLY not in ' '.join( why ): continue
	if mode == 'off': continue # tried, did not help: kept so `add` does not take it again
	g0x, g0y, n = round( ( x + 16000 ) / 5 ), round( ( 19000 - z ) / 5 ), int( R // 5 ) + 1; K = 2 * n + 1
	A = np.full( ( K, K ), np.nan ); B = A.copy(); T = A.copy(); H = np.zeros( ( K, K ), bool )
	for j in range( K ):
		for i in range( K ):
			gx, gy = g0x - n + i, g0y - n + j; px, pz = gx * 5 - 16000, 19000 - gy * 5; r, s = node( 'h', gx, gy ), node( 's', gx, gy )
			if r is None: H[ j, i ] = True; continue
			A[ j, i ], B[ j, i ], T[ j, i ] = r, s, r
			if mode in ( 'lidar', 'fill' ):
				lo, hi = lid( px, pz, 2, 10 ), lid( px, pz, 2, 90 )
				if lo is not None and hi - lo < 0.5 and lo - r < cap: T[ j, i ] = lid( px, pz, 2, 40 )
				else: T[ j, i ] = np.nan
			if mode == 'model' and ( l := lid( px, pz, 2, 90 ) ) is not None and r - l > 0.6: T[ j, i ] = l # the surface model is never under the ground: an old heap
			if mode == 'set': T[ j, i ] = cap
			if mode == 'dtm': T[ j, i ] = bare( px, pz )
			if mode == 'low': T[ j, i ] = min( r, min( ( l for a in ( -4, 0, 4 ) for b in ( -4, 0, 4 ) if ( l := lid( px + a, pz + b, 1, 90 ) ) is not None ), default = r ) )
			key = '%d_%d' % ( gx // 400, gy // 400 ); C, dw = walled( px, pz ); T[ j, i ] -= C; H[ j, i ] = ( r < 0.4 and mode != 'fill' ) or dw < 8 or ( gy % 400 * S + gx % 400 ) in HN.get( key, () ) or held( px, pz ) < 0
	if mode in ( 'lidar', 'fill' ): # a car, a tree or a house on the yard: from the open ground round it
		bad = np.isnan( T ); idx = nd.distance_transform_edt( bad, return_distances = False, return_indices = True ); d = nd.distance_transform_edt( bad ); T = np.where( bad, np.where( d < 8, T[ tuple( idx ) ], A ), T )
	dh = nd.distance_transform_edt( ~ np.pad( H, 1, constant_values = False ) )[ 1:-1, 1:-1 ] * 5 if H.any() else np.full( ( K, K ), 99.0 )
	for j in range( K ):
		for i in range( K ):
			if H[ j, i ]: continue
			w = min( 1, max( 0, ( R - math.hypot( i - n, j - n ) * 5 ) / min( FEATHER, R / 2 ) ), dh[ j, i ] / 10 )
			k = ( g0x - n + i, g0y - n + j )
			if w > 0 and w >= W.get( k, 0 ): W[ k ] = w; OUT[ k ] = ( T[ j, i ] * w + A[ j, i ] * ( 1 - w ) if mode in ( 'lidar', 'fill', 'dtm' ) else None, T[ j, i ] * w + B[ j, i ] * ( 1 - w ), B[ j, i ] )
D = {}; c = 0
if ONLY: # everything of the published file but the nodes laid now
	D = json.load( open( 'public/terrain-crisp.json' ) ); new = { ( '%d_%d' % ( tx, ty ), j * S + i ) for gx, gy in OUT for tx, i in [ ( gx // 400, gx % 400 ) ] + ( [ ( gx // 400 - 1, 400 ) ] if gx % 400 == 0 else [] ) for ty, j in [ ( gy // 400, gy % 400 ) ] + ( [ ( gy // 400 - 1, 400 ) ] if gy % 400 == 0 else [] ) }
	for t, l in D.items(): D[ t ] = [ v for k in range( 0, len( l ), 3 ) if ( t, l[ k ] ) not in new for v in l[ k:k + 3 ] ]
for ( gx, gy ), ( h, s, b ) in sorted( OUT.items() ):
	if abs( s - b ) < 0.08 and h is None: continue
	c += 1
	for tx, i in [ ( gx // 400, gx % 400 ) ] + ( [ ( gx // 400 - 1, 400 ) ] if gx % 400 == 0 else [] ): # a tile's edge node is in both tiles
		for ty, j in [ ( gy // 400, gy % 400 ) ] + ( [ ( gy // 400 - 1, 400 ) ] if gy % 400 == 0 else [] ): D.setdefault( '%d_%d' % ( tx, ty ), [] ).extend( [ j * S + i, - 9999 if h is None else round( h * 10 ), round( s * 10, 1 ) ] )
json.dump( D, open( 'public/terrain-crisp.json', 'w' ), separators = ( ',', ':' ) ); print( len( Z ), 'zones,', c, 'nodes,', os.path.getsize( 'public/terrain-crisp.json' ), 'bytes' )
