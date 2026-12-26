# The first off-road trail: up Vanaka, the old sand slope of the Mustamäe scarp in Nõmme (Martin, 26 Dec 2026: "one car, one trail, we test it":
# water at the bottom, then pines, stumps and roots, then the sand).
#   python3 scripts/vanaka/build.py <dtm sheet 63832, dem_1m_geotiff (scripts/walls/fetch-dtm.py)> [debug.png]
# -> src/vanaka-data.json. The ground is the 1 m lidar terrain (real); Vanaka's place is read off the 2023 orthophoto (the bare sand on the scarp at E 538960
# N 583860 and the bowl beside it). GUESSES, all ours: the trail itself, the ford, the mud, the humps, every rock, log and root. trees.json: the map's own trees
# (lidar) round it, dumped from the running game; those standing on the trail are taken out and leave a stump at its edge.
import sys, json, base64, random
import numpy as np, rasterio
random.seed( 26 ); rnd = random.random
R = rasterio.open( sys.argv[ 1 ] ); H = R.read( 1 )
def lidar( x, z ):
	e = x + 542000 - R.bounds.left - 0.5; n = R.bounds.top - ( 6589000 - z ) - 0.5; i, j = int( e ), int( n ); a, b = e - i, n - j
	return ( H[ j, i ] * ( 1 - a ) + H[ j, i + 1 ] * a ) * ( 1 - b ) + ( H[ j + 1, i ] * ( 1 - a ) + H[ j + 1, i + 1 ] * a ) * b
WAY = [ ( -3174, 5036 ), ( -3152, 5020 ), ( -3124, 5018 ), ( -3101, 5033 ), ( -3086, 5052 ), ( -3077, 5072 ), ( -3069, 5093 ), ( -3058, 5117 ), ( -3040, 5135 ), ( -3015, 5147 ), ( -2992, 5146 ), ( -2974, 5137 ), ( -2954, 5132 ), ( -2936, 5143 ), ( -2925, 5165 ), ( -2912, 5186 ) ]
# a smooth line through them, a point every metre
def cr( p0, p1, p2, p3, t ): return tuple( 0.5 * ( 2 * b + ( c - a ) * t + ( 2 * a - 5 * b + 4 * c - d ) * t * t + ( - a + 3 * b - 3 * c + d ) * t ** 3 ) for a, b, c, d in zip( p0, p1, p2, p3 ) )
W = [ WAY[ 0 ] ] + WAY + [ WAY[ - 1 ] ]; raw = [ cr( *W[ k:k + 4 ], q / 40 ) for k in range( len( W ) - 3 ) for q in range( 40 ) ] + [ WAY[ - 1 ] ]
L = [ raw[ 0 ] ]; acc = 0
for a, b in zip( raw, raw[ 1: ] ):
	d = np.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] )
	while acc + d >= 1:
		t = ( 1 - acc ) / d; a = ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ); L.append( a ); d = np.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); acc = 0
	acc += d
L = np.array( L ); n = len( L ); T = np.gradient( L, axis = 0 ); T /= np.hypot( T[ :, 0 ], T[ :, 1 ] )[ :, None ]; N = np.stack( [ T[ :, 1 ], - T[ :, 0 ] ], 1 )   # N: to the left of the way (x left of z forward)
def at( s, o ): k = int( np.clip( s, 0, n - 1 ) ); return L[ k ] + N[ k ] * o
sOf = lambda p: int( np.argmin( np.hypot( L[ :, 0 ] - p[ 0 ], L[ :, 1 ] - p[ 1 ] ) ) )
OWN, BLEND = 12, 5
X0, Z0 = int( L[ :, 0 ].min() ) - OWN - 2, int( L[ :, 1 ].min() ) - OWN - 2; NX, NZ = int( L[ :, 0 ].max() ) + OWN + 3 - X0, int( L[ :, 1 ].max() ) + OWN + 3 - Z0
gx, gz = np.meshgrid( X0 + np.arange( NX ), Z0 + np.arange( NZ ) )   # nodes at whole metres
D = np.full( ( NZ, NX ), 1e9 ); S = np.zeros( ( NZ, NX ), int ); O = np.zeros( ( NZ, NX ) )
for k in range( n ):
	d = np.hypot( gx - L[ k, 0 ], gz - L[ k, 1 ] ); m = d < D; D[ m ] = d[ m ]; S[ m ] = k; O[ m ] = ( ( gx - L[ k, 0 ] ) * N[ k, 0 ] + ( gz - L[ k, 1 ] ) * N[ k, 1 ] )[ m ]
Y = np.array( [ [ lidar( x, z ) for x, z in zip( a, b ) ] for a, b in zip( gx, gz ) ] )
from scipy.ndimage import gaussian_filter
Y = gaussian_filter( Y, 0.7 )
sm = lambda a: np.clip( a, 0, 1 ) ** 2 * ( 3 - 2 * np.clip( a, 0, 1 ) )
sFord, sMud, sHump, sRock, sSand, sTop, sBowl = sOf( ( -3124, 5018 ) ), sOf( ( -3101, 5033 ) ), sOf( ( -3091, 5045 ) ), sOf( ( -3075, 5077 ) ), sOf( ( -3069, 5093 ) ), sOf( ( -2992, 5146 ) ), sOf( ( -2936, 5143 ) )
# the ford: 18 m long, 0.85 m at its deepest; its banks stand 0.2 m over the water
F0, F1 = sFord - 9, sFord + 9; lv = float( min( lidar( *L[ k ] ) for k in range( F0 - 2, F1 + 3 ) ) ) - 0.05
al = np.clip( np.minimum( S - F0, F1 - S ) / 5.0, 0, 1 ); ac = np.clip( ( 6.2 - np.abs( O ) ) / 2.2, 0, 1 ); inn = sm( al ) * sm( ac )
near = sm( ( np.minimum( S - F0 + 7, F1 + 7 - S ) ) / 5.0 ) * sm( ( 10 - np.abs( O ) ) / 3 )
bank = np.maximum( np.minimum( Y, lv + 0.6 ), lv + 0.2 ); Y = Y + ( bank - Y ) * near; Y = Y + ( lv - 0.85 - Y ) * inn
# crossed axles after the mud: humps left and right in turn, 0.3 m; ruts in the mud; soft humps on the sand
for q in range( 7 ):
	c = at( sHump + 2.4 * q, 0.75 if q % 2 else - 0.75 ); r = np.hypot( gx - c[ 0 ], gz - c[ 1 ] ); Y += 0.34 * np.exp( - ( r / 1.0 ) ** 2 )
rut = np.exp( - ( ( np.abs( O ) - 0.75 ) / 0.45 ) ** 2 ); Y -= 0.12 * rut * sm( ( S - F1 ) / 3 ) * sm( ( sHump - S ) / 3 )
sand = sm( ( S - sSand ) / 4 ); Y += sand * 0.07 * np.sin( S * 1.7 + O * 1.3 ) * np.exp( - ( O / 3.5 ) ** 2 )
C = np.where( S >= sSand - 1, 8, 13 ); C[ ( S > F1 - 3 ) & ( S < sHump ) & ( np.abs( O ) < 2.6 ) ] = 9; C[ ( S > F0 - 6 ) & ( S < F0 + 1 ) & ( np.abs( O ) < 2.6 ) ] = 9; C[ inn > 0.2 ] = 3   # (the ford's bed is gravel)
pine = ( S > sTop + 4 ) & ( S < sBowl - 14 ); C[ pine ] = 13; C[ ( S > n - 14 ) ] = 13
own = D <= OWN; B = np.clip( ( OWN - D ) / BLEND, 0, 1 )
# ---- the things that stand in the way: all of them solid for every car ----
trees = json.load( open( __file__.replace( 'build.py', 'trees.json' ) ) ); rocks, stumps, logs, roots, gone = [], [], [], [], []
def place( p ): d = np.hypot( L[ :, 0 ] - p[ 0 ], L[ :, 1 ] - p[ 1 ] ); k = int( np.argmin( d ) ); return k, float( d[ k ] ), float( ( p[ 0 ] - L[ k, 0 ] ) * N[ k, 0 ] + ( p[ 1 ] - L[ k, 1 ] ) * N[ k, 1 ] )
for t in trees:
	k, d, o = place( t )
	if d < 2.9:
		gone.append( [ round( t[ 0 ], 1 ), round( t[ 1 ], 1 ) ] )
		if d > 1.45 and not F0 < k < F1: stumps.append( [ t[ 0 ], t[ 1 ], 0.17 + 0.1 * rnd(), 0.25 + 0.3 * rnd() ] )
	# a pine's roots run out over the path
	if 1.6 < d < 6.5 and ( k < sRock - 2 and not F0 - 2 < k < F1 + 3 or sTop + 4 < k < sBowl - 14 ):
		for q in range( 2 ):
			sg = - 1 if o > 0 else 1; e = at( np.clip( k + ( rnd() - 0.5 ) * 6, 0, n - 1 ), sg * ( 0.8 + 1.4 * rnd() ) ); m = ( np.array( t[ :2 ] ) + e ) / 2 + np.array( [ rnd() - 0.5, rnd() - 0.5 ] ) * 1.2; r = 0.05 + 0.05 * rnd()
			roots.append( [ t[ 0 ], t[ 1 ], m[ 0 ], m[ 1 ], r ] ); roots.append( [ m[ 0 ], m[ 1 ], e[ 0 ], e[ 1 ], r * 0.75 ] )
for s, o, r, h in [ ( 12, 1.5, 0.24, 0.45 ), ( 17, - 1.6, 0.2, 0.4 ), ( sHump + 19, 0.05, 0.22, 0.14 ), ( sTop + 12, 0.0, 0.24, 0.15 ), ( sTop + 20, - 1.55, 0.26, 0.5 ), ( sTop + 27, 1.6, 0.2, 0.4 ) ]:
	p = at( s, o ); stumps.append( [ p[ 0 ], p[ 1 ], r, h ] )
for s, a, r in [ ( 23, 0.25, 0.12 ), ( sHump + 23, - 0.2, 0.16 ), ( sTop + 33, 0.15, 0.13 ) ]:
	p, q = at( s, - 2.6 ), at( s, 2.6 ); u = T[ s ] * a * 2; logs.append( [ p[ 0 ] - u[ 0 ], p[ 1 ] - u[ 1 ], q[ 0 ] + u[ 0 ], q[ 1 ] + u[ 1 ], r ] )
for q in range( 30 ):   # the rock garden: the higher ones at its sides, 0.12 .. 0.3 m in the wheels' way
	s = sRock - 6 + 13 * ( q + rnd() * 0.6 ) / 30; o = ( rnd() * 2 - 1 ) * 2.4; side = abs( o ) > 1.5; h = ( 0.3 + 0.25 * rnd() ) if side else ( 0.12 + 0.18 * rnd() ); p = at( s, o ); w = 0.26 + 0.28 * rnd()
	rocks.append( [ p[ 0 ], p[ 1 ], w * ( 0.9 + 0.5 * rnd() ), w, h, rnd() * 3.14 ] )
for s, o in [ ( F0 - 4, 2.8 ), ( F1 + 3, - 2.9 ), ( F0 - 3, - 3.0 ), ( F1 + 2, 3.1 ), ( sSand + 6, 3.2 ), ( n - 6, 2.9 ), ( n - 6, - 2.9 ) ]: p = at( s, o ); rocks.append( [ p[ 0 ], p[ 1 ], 0.6, 0.45, 0.5 + 0.2 * rnd(), rnd() * 3 ] )
gates = [ 4, F0 - 5, F1 + 4, sHump + 17, sSand, ( sSand + sTop ) // 2, sTop + 2, sTop + 30, sBowl, n - 6 ]
G = [ [ round( float( v ), 2 ) for v in ( *L[ s ], *T[ s ] ) ] for s in gates ]
f2 = lambda A: [ [ round( float( v ), 2 ) for v in a ] for a in A ]
h16 = np.where( own, np.round( Y * 100 ), - 32768 ).astype( '<i2' )
json.dump( { 'x0': X0, 'z0': Z0, 'nx': NX, 'nz': NZ, 'h': base64.b64encode( h16.tobytes() ).decode(), 'b': base64.b64encode( np.round( B * 250 ).astype( np.uint8 ).tobytes() ).decode(), 'c': base64.b64encode( ( C * own ).astype( np.uint8 ).tobytes() ).decode(),
	'line': f2( L ), 'gates': G, 'pool': { 'lv': round( lv, 2 ), 's': [ F0 - 1, F1 + 1 ], 'w': 6.6 }, 'rocks': f2( rocks ), 'stumps': f2( stumps ), 'logs': f2( logs ), 'roots': f2( roots ), 'gone': gone }, open( 'src/vanaka-data.json', 'w' ), separators = ( ',', ':' ) )
yy = [ Y[ int( z ) - Z0, int( x ) - X0 ] for x, z in L ]; gr = np.degrees( np.arctan( np.convolve( np.diff( yy ), np.ones( 4 ) / 4, 'same' ) ) )
print( f'{n} m, {yy[ 0 ]:.1f} -> {max( yy ):.1f} -> {yy[ - 1 ]:.1f} m, steepest up {gr.max():.0f} down {gr.min():.0f} deg; cells {own.sum()}, rocks {len( rocks )} stumps {len( stumps )} logs {len( logs )} roots {len( roots )} trees gone {len( gone )}' )
print( 'ford', F0, F1, 'level', round( lv, 2 ), 'hump', sHump, 'rock', sRock, 'sand', sSand, 'top', sTop, 'bowl', sBowl ); print( 'profile', [ round( float( v ), 1 ) for v in yy[ ::10 ] ] )
