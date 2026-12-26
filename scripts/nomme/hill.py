# Nõmme mägi: Ehitajate tee from the slope's foot to the market (Martin, 26 Dec 2026). The road's own height and its bank off the 1 m bare ground.
#   python3 scripts/nomme/hill.py [DTM folder, scripts/walls/fetch-dtm.py]
# Writes the rows of way 12907 (scripts/levels/hand-rows.json + src/way-levels.json: the axis) and src/road-bank.json (how the carriageway leans, src/road-bank.js).
# A cross line of nine points, 4.6 m to each side, gives the axis' height and the lean by a straight fit; both are smoothed along the road (the lidar is +-5 cm).
import sys, json, glob, math, numpy as np, rasterio
D = rasterio.open( ( sys.argv[ 1 ] if len( sys.argv ) > 1 else '.cache/dtm' ) + '/63832.tif' ); WAY = 12907; HW = 5.6
def dtm( x, z ):
	r, c = D.index( x + 542000, 6589000 - z ); q = D.read( 1, window = ( ( r - 1, r + 2 ), ( c - 1, c + 2 ) ) ); return float( np.median( q ) )
P = {}
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f, encoding = 'utf8' ):
		for w in json.loads( line.partition( '\t' )[ 2 ] or '{}' ).get( 'w', [] ):
			if len( w ) > 12 and w[ 12 ] == WAY:
				F = w[ 7 ]; s = w[ 11 ][ 1 ]
				for k in range( len( w[ 9 ] ) ):
					if k: s += math.hypot( F[ 2 * k ] - F[ 2 * k - 2 ], F[ 2 * k + 1 ] - F[ 2 * k - 1 ] )
					P[ round( s, 1 ) ] = ( F[ 2 * k ], F[ 2 * k + 1 ], w[ 9 ][ k ] )
S = sorted( P ); A = [ P[ s ] for s in S ]
keep = [ 0 ] # a point two pieces share comes twice
for k in range( 1, len( S ) ):
	if S[ k ] - S[ keep[ -1 ] ] > 1: keep.append( k )
S = np.array( [ S[ k ] for k in keep ] ); A = np.array( [ A[ k ] for k in keep ] )
# a fine line, 2 m apart
L = np.arange( 0, S[ -1 ], 2.0 ); X = np.interp( L, S, A[ :, 0 ] ); Z = np.interp( L, S, A[ :, 1 ] )
ker = np.array( [ 1, 2, 3, 2, 1 ] ) / 9; sm = lambda v, k: np.convolve( np.pad( v, len( k ) // 2, mode = 'edge' ), k, 'valid' )
TX, TZ = np.gradient( sm( X, ker ) ), np.gradient( sm( Z, ker ) ); l = np.hypot( TX, TZ ); TX /= l; TZ /= l # left of the way: ( tz, -tx )
Y, B = [], []; O = np.linspace( - 4.6, 4.6, 9 )
for x, z, tx, tz in zip( X, Z, TX, TZ ):
	h = np.array( [ dtm( x + tz * o, z - tx * o ) for o in O ] ); b, a = np.polyfit( O, h, 1 ); Y.append( a ); B.append( b )
g = lambda r: ( lambda q: q / q.sum() )( np.exp( - ( np.arange( - 3 * r, 3 * r + 1 ) / r ) ** 2 / 2 ) )
Y = sm( np.array( Y ), g( 3 ) ); B = sm( np.array( B ), g( 6 ) )
# level across at both ends: below the bends (another street joins there) and from the car park's way in
ease = lambda d, a, b: np.clip( ( d - a ) / ( b - a ), 0, 1 ) ** 2 * ( 3 - 2 * np.clip( ( d - a ) / ( b - a ), 0, 1 ) )
B *= ease( L, 226, 262 ) * ease( S[ -1 ] - L, 32, 60 )
ends = 1 - ease( L, 0, 25 ), 1 - ease( S[ -1 ] - L, 0, 25 )
y0 = np.interp( L, S, A[ :, 2 ] ); Y = Y + ( y0 - Y ) * np.maximum( *ends )
rows = [ [ round( float( x ), 2 ), round( float( z ), 2 ), round( float( y ), 2 ), round( float( o - y ), 2 ) ] for ( x, z, o ), y in zip( A, np.interp( S, L, Y ) ) ]
print( 'height moved %.2f..%.2f m; lean %.3f..%.3f; steepest %.3f' % ( min( - r[ 3 ] for r in rows ), max( - r[ 3 ] for r in rows ), B.min(), B.max(), np.abs( np.gradient( Y, 2 ) ).max() ) )
for f, key in ( ( 'scripts/levels/hand-rows.json', None ), ( 'src/way-levels.json', 'ways' ) ):
	d = json.load( open( f ) ); ( d[ key ] if key else d )[ str( WAY ) ] = rows; json.dump( d, open( f, 'w' ), separators = ( ',', ':' ) )
json.dump( [ dict( id = 'nomme-magi', hw = HW, pts = [ [ round( float( v ), n ) for v, n in zip( q, ( 2, 2, 2, 4 ) ) ] for q in list( zip( X, Z, Y, B ) )[ ::2 ] ] ) ], open( 'src/road-bank.json', 'w' ), separators = ( ',', ':' ) )
# ---- what lies beside the road, from its edge outwards (src/nomme-hill.js): the footways on both sides and the slope, on the 1 m bare ground, in the road's own frame
# ( s along the way up, o across, left + ), so the shoulder follows the lean and no map surface has to. A fine piece round the pedestrian tunnel at s 333.
S0, S1 = 246, 560; TUN = ( 306, 362 ); TT = json.load( open( 'src/hand-tunnels.json' ) ); TP = next( t for t in TT if t[ 'id' ] == 'tunnel-3374-5216' )[ 'p' ]
def frame( s ): # the smoothed line at s
	f = lambda v: float( np.interp( s, L, v ) ); tx, tz = f( TX ), f( TZ ); l = math.hypot( tx, tz ); return f( XS ), f( ZS ), tx / l, tz / l, f( Y ), f( B )
XS, ZS = sm( X, ker ), sm( Z, ker ); XS[ :3 ], ZS[ :3 ], XS[ -3: ], ZS[ -3: ] = X[ :3 ], Z[ :3 ], X[ -3: ], Z[ -3: ]
def sheet( s0, s1, ds, O, side ):
	n = round( ( s1 - s0 ) / ds ); F = [ frame( s0 + ( s1 - s0 ) * k / n ) for k in range( n + 1 ) ]; H = np.zeros( ( n + 1, len( O ) ) )
	for i, ( x, z, tx, tz, y, b ) in enumerate( F ):
		for j, o in enumerate( O ):
			e = side * o; edge = y + b * side * HW + 0.19 # (the drawn asphalt lies 7 cm over the way's height, the kerb 12 cm over that)
			H[ i, j ] = edge if o <= 5.95 else dtm( x + tz * e, z - tx * e )
	W0 = 9.2 if side < 0 else 7.9 # the footway is one plane from the kerb to its outer edge
	jw = min( range( len( O ) ), key = lambda j: abs( O[ j ] - W0 ) ); c = sm( np.clip( H[ :, jw ] + 0.03, H[ :, 0 ] - 0.35, H[ :, 0 ] + 0.25 ), g( max( 1, round( 4 / ds ) ) ) )
	for j, o in enumerate( O ):
		if o <= O[ jw ]: H[ :, j ] = H[ :, 0 ] + ( c - H[ :, 0 ] ) * max( 0, ( o - 5.95 ) / ( O[ jw ] - 5.95 ) )
	return dict( side = side, s0 = s0, s1 = s1, o = O, walk = jw, f = [ [ round( v, 3 ) for v in q[ :4 ] ] for q in F ], h = [ [ round( float( v ), 2 ) for v in r ] for r in H ] )
OC = { -1: [ 5.6, 5.95, 9.2, 10.2, 12, 15, 18.5, 22 ], 1: [ 5.6, 5.95, 7.9, 9, 11, 14.5, 18, 22 ] }
OF = { -1: [ 5.6, 5.95, 9.2 ] + [ 10.2 + 0.98 * k for k in range( 17 ) ], 1: [ 5.6, 5.95, 7.9 ] + [ 9 + k for k in range( 18 ) ] }
SH = []
for side in ( -1, 1 ): SH += [ sheet( S0, TUN[ 0 ], 3, OC[ side ], side ), sheet( *TUN, 1, [ round( o, 2 ) for o in OF[ side ] ], side ), sheet( TUN[ 1 ], S1, 3, OC[ side ], side ) ]
json.dump( dict( tunnel = TP, sheets = SH ), open( 'src/nomme-hill-data.json', 'w' ), separators = ( ',', ':' ) )
import os; print( 'sheets', [ ( len( q[ 'f' ] ), len( q[ 'o' ] ) ) for q in SH ], os.path.getsize( 'src/nomme-hill-data.json' ), 'bytes' )
