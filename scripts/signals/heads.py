# Where a light's pole really stands: its shadow is a thin line with a dark block near the end (the lamps' box, 2.3..3.3 m up). place.py's `poles` keeps to the kerbs of
# the base map; this one looks only at the photo, wider, for the poles that found no place there.    python3 scripts/signals/heads.py   -> .cache/sig/heads.json
#   { approach key: [ { at, score, road, free } ] }   road: how far inside the base map's carriageway (m); free: the best place if islands the map lacks are allowed
import json, math, sys, collections, multiprocessing as mp, numpy as np, cv2
sys.path.insert( 0, 'scripts/signals' ); import place as P
SUN = None; R = 80; N2 = 2 * R + 1; yy, xx = np.mgrid[ -R:R + 1, -R:R + 1 ] / 10
def maps( pic, az ): # a map of the photo: how much like a pole's foot each pixel is, from the shadow it would throw
	s = P.sun( az ); g = pic.g; r = pic.ridge( ( s[ 0 ], s[ 1 ] ) ); l = math.hypot( *s ); n = ( -s[ 1 ] / l, s[ 0 ] / l ); h, w = g.shape
	sh = lambda im, dx, dy: cv2.warpAffine( im, np.float32( [ [ 1, 0, dx * 10 ], [ 0, 1, dy * 10 ] ] ), ( w, h ), flags = cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode = cv2.BORDER_REPLICATE )
	thin = sum( np.clip( sh( r, s[ 0 ] * q, s[ 1 ] * q ), -3, 10 ) for q in np.arange( .3, 2.1, .22 ) ) / 9
	dark = lambda q: np.maximum.reduce( [ sh( g, s[ 0 ] * q + n[ 0 ] * k, s[ 1 ] * q + n[ 1 ] * k ) for k in ( -.1, .05, .2 ) ] ) # the block is dark over its whole width
	side = lambda q: np.minimum( sh( g, s[ 0 ] * q + n[ 0 ] * .65, s[ 1 ] * q + n[ 1 ] * .65 ), sh( g, s[ 0 ] * q - n[ 0 ] * .65, s[ 1 ] * q - n[ 1 ] * .65 ) )
	box = sum( np.clip( side( q ) - dark( q ), -10, 28 ) for q in ( 2.45, 2.65, 2.85, 3.05, 3.2 ) ) / 5
	return .8 * thin + box * .8
def one( q ): # all poles of an approach move together (one drive's error), each may be a little off that by itself
	global SUN; SUN = SUN or P.local(); k, a, G, sh = q; W = [ P.world( a, g[ 'a' ], g[ 'posts' ][ 0 ] ) for g in G ]; t = math.radians( a[ 'h' ] ); m = int( P.HALF * 10 ); cut = lambda im: im[ m - R:m + R + 1, m - R:m + R + 1 ]; L = []
	for w in W:
		x, z = w[ 0 ] + 3 * math.sin( t ), w[ 1 ] - 3 * math.cos( t ); pic = P.Pic( x, z ); M = P.asphalt( x, z ); L.append( ( x, z, pic, cut( cv2.distanceTransform( M, cv2.DIST_L2, 3 ) / 10 ), cut( cv2.distanceTransform( 1 - M, cv2.DIST_L2, 3 ) / 10 if M.any() else M * 0. ) ) )
	if any( l[ 2 ].empty for l in L ): return k, None
	u = xx * math.sin( t ) - yy * math.cos( t ); v = xx * math.cos( t ) + yy * math.sin( t ); pr = 1.5 * ( ( u / 3.4 ) ** 2 / 2 + ( v / 2.2 ) ** 2 / 2 ); near = cv2.getStructuringElement( cv2.MORPH_ELLIPSE, ( 19, 19 ) ); best = None; free = [ None ] * len( W )
	for az in SUN( L[ 0 ][ 0 ], L[ 0 ][ 1 ] ):
		for e in ( -4, 0, 4 ):
			raw = [ np.clip( cut( maps( l[ 2 ], az + e ) ), -9, 24 ).astype( np.float32 ) for l in L ]; S = [ ( r - 5 * np.clip( l[ 3 ] - .15, 0, 3 ) - 1.5 * np.clip( l[ 4 ] - 1.6, 0, 6 ) ).astype( np.float32 ) for r, l in zip( raw, L ) ]; T = sum( cv2.dilate( s, near ) for s in S ) / len( S ) - pr; i = int( T.argmax() )
			if best is None or T.flat[ i ] > best[ 0 ]: best = ( float( T.flat[ i ] ), i, S, az + e )
			for n, r in enumerate( raw ): f = r - pr - 1.5 * np.clip( L[ n ][ 4 ] - 2, 0, 6 ); j = int( f.argmax() ); free[ n ] = max( free[ n ] or ( -99, ), ( float( f.flat[ j ] ), float( xx.flat[ j ] ), float( yy.flat[ j ] ), float( L[ n ][ 3 ].flat[ j ] ) ) )
	i = best[ 1 ]; ci, cj = divmod( i, N2 ); o = []
	for n, s in enumerate( best[ 2 ] ):
		w = np.hypot( xx - xx.flat[ i ], yy - yy.flat[ i ] ); f = np.where( w < .95, s - 1.5 * w, -99 ); j = int( f.argmax() ); x, z = L[ n ][ :2 ]; q = free[ n ]
		o.append( dict( at = [ round( x + float( xx.flat[ j ] ), 2 ), round( z + float( yy.flat[ j ] ), 2 ) ], score = round( float( s.flat[ j ] ), 1 ), road = round( float( L[ n ][ 3 ].flat[ j ] ), 1 ), free = [ round( x + q[ 1 ], 2 ), round( z + q[ 2 ], 2 ), round( q[ 0 ], 1 ), round( q[ 3 ], 1 ) ], az = best[ 3 ] ) )
	return k, o
if __name__ == '__main__':
	Q = {}
	for k, a, g in P.structures():
		if not P.beamy( g ): Q.setdefault( k.rstrip( 'bc' ), ( a, [] ) )[ 1 ].append( g )
	L = [ ( k, a, G, None ) for k, ( a, G ) in Q.items() if len( sys.argv ) < 2 or k in sys.argv[ 1: ] ]
	L.sort( key = lambda q: ( q[ 1 ][ 'z' ] // 1000, q[ 1 ][ 'x' ] ) ); o = {}
	with mp.Pool( 2, maxtasksperchild = 8 ) as p:
		for n, ( k, r ) in enumerate( p.imap_unordered( one, L, 8 ) ):
			o[ k ] = r
			if n % 50 == 49: print( n + 1, flush = True )
	if len( sys.argv ) > 1: A = json.load( open( '.cache/sig/heads.json' ) ); A.update( o ); json.dump( A, open( '.cache/sig/heads.json', 'w' ) ); print( { k: [ ( v[ 'score' ], v[ 'road' ] ) for v in r or [] ] for k, r in o.items() } )
	else: json.dump( o, open( '.cache/sig/heads.json', 'w' ) ); V = [ v for r in o.values() if r for v in r if v ]; print( len( V ), np.percentile( [ v[ 'score' ] for v in V ], [ 10, 25, 50, 75, 90 ] ), sum( v[ 'road' ] > .5 for v in V ) )
