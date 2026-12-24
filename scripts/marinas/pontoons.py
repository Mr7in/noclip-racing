# Floating pontoons of a marina read off the 10 cm orthophoto (scripts/paint/fetch-ortho.sh): what is bright, thinner than 7 m and stands in the water.
# The terrain model has none of them (a 3 m walkway is nothing in 5 m nodes), so src/marinas.js draws them itself.
#   python3 scripts/marinas/pontoons.py <sheets> <name> x0 z0 x1 z1 [debug.jpg]   (game coordinates, z0 the north edge) -> prints the walkways [ x0, z0, x1, z1, width ]
# Read the debug picture before a marina's list goes into build.py: breakwater crests and gangways come out as walkways too.
import sys, math, json
import numpy as np, tifffile, cv2
from scipy import ndimage as nd
from skimage.morphology import skeletonize
from skimage.transform import probabilistic_hough_line

def crop( sheets, x0, z0, x1, z1 ):
	E0, E1, N1, N0 = x0 + 542000, x1 + 542000, 6589000 - z0, 6589000 - z1
	out = np.zeros( ( int( round( ( N1 - N0 ) * 10 ) ), int( round( ( E1 - E0 ) * 10 ) ), 3 ), np.uint8 )
	for n in range( int( N0 // 1000 ), int( ( N1 - 0.01 ) // 1000 ) + 1 ):
		for e in range( int( E0 // 1000 ), int( ( E1 - 0.01 ) // 1000 ) + 1 ):
			try: a = tifffile.imread( f'{sheets}/{n - 6000}{e}.tif' )[ :10000, :10000, :3 ]
			except FileNotFoundError: continue
			e0, e1, n0, n1 = max( E0, e * 1000 ), min( E1, e * 1000 + 1000 ), max( N0, n * 1000 ), min( N1, n * 1000 + 1000 )
			out[ int( round( ( N1 - n1 ) * 10 ) ):int( round( ( N1 - n0 ) * 10 ) ), int( round( ( e0 - E0 ) * 10 ) ):int( round( ( e1 - E0 ) * 10 ) ) ] = a[ int( round( ( n * 1000 + 1000 - n1 ) * 10 ) ):int( round( ( n * 1000 + 1000 - n0 ) * 10 ) ), int( round( ( e0 - e * 1000 ) * 10 ) ):int( round( ( e1 - e * 1000 ) * 10 ) ) ]
	return out

def find( sheets, x0, z0, x1, z1, dbg = None, minlen = 18 ):
	img = crop( sheets, x0, z0, x1, z1 )
	S = 4  # 0.4 m cells
	sm = cv2.resize( img, ( img.shape[ 1 ] // S, img.shape[ 0 ] // S ), interpolation = cv2.INTER_AREA ).astype( np.float32 )
	px = 0.1 * S
	g = sm.mean( 2 )
	# the water: the darkest big smooth thing of the picture. Its tone differs from photo to photo (Pirita near black, Kakumäe green): Otsu between water and the rest
	t, _ = cv2.threshold( cv2.GaussianBlur( g, ( 0, 0 ), 2 ).astype( np.uint8 ), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU )
	t = min( t, 105 )
	dark = cv2.GaussianBlur( g, ( 0, 0 ), 1 ) < t
	lab, n = nd.label( dark ); sz = nd.sum( dark, lab, range( 1, n + 1 ) )
	water = np.isin( lab, np.where( sz > 4000 / px / px )[ 0 ] + 1 )
	solid = ~ water
	r = int( round( 3.5 / px ) ); k = cv2.getStructuringElement( cv2.MORPH_ELLIPSE, ( 2 * r + 1, 2 * r + 1 ) )
	big = cv2.morphologyEx( solid.astype( np.uint8 ), cv2.MORPH_OPEN, k ) > 0
	thin = solid & ~ cv2.dilate( big.astype( np.uint8 ), cv2.getStructuringElement( cv2.MORPH_ELLIPSE, ( 5, 5 ) ) ).astype( bool )
	thin &= g > t + 25  # a pontoon's deck is light: shadows and weed are not
	# wide enough to be a walkway (a finger is 0.6..1 m): opened by 1.2 m
	r2 = max( 1, int( round( 0.7 / px ) ) ); walk = cv2.morphologyEx( thin.astype( np.uint8 ), cv2.MORPH_OPEN, cv2.getStructuringElement( cv2.MORPH_ELLIPSE, ( 2 * r2 + 1, 2 * r2 + 1 ) ) ) > 0
	sk = skeletonize( walk )
	lines = probabilistic_hough_line( sk, threshold = 10, line_length = int( minlen / px ), line_gap = int( 3 / px ), rng = 1 )
	# to game metres, collinear doubles merged
	segs = []
	for ( ax, ay ), ( bx, by ) in lines:
		segs.append( [ x0 + ax * px, z0 + ay * px, x0 + bx * px, z0 + by * px ] )
	segs.sort( key = lambda s: - math.hypot( s[ 2 ] - s[ 0 ], s[ 3 ] - s[ 1 ] ) )
	out = []
	for s in segs:
		L = math.hypot( s[ 2 ] - s[ 0 ], s[ 3 ] - s[ 1 ] ); ux, uz = ( s[ 2 ] - s[ 0 ] ) / L, ( s[ 3 ] - s[ 1 ] ) / L
		dup = False
		for o in out:
			Lo = math.hypot( o[ 2 ] - o[ 0 ], o[ 3 ] - o[ 1 ] ); vx, vz = ( o[ 2 ] - o[ 0 ] ) / Lo, ( o[ 3 ] - o[ 1 ] ) / Lo
			if abs( ux * vx + uz * vz ) < 0.985: continue
			# both ends of s within 2 m of o's line and inside its span (+3 m): the same walkway, o is stretched to cover s
			ok = True; ts = []
			for px_, pz_ in ( ( s[ 0 ], s[ 1 ] ), ( s[ 2 ], s[ 3 ] ) ):
				a = ( px_ - o[ 0 ] ) * vx + ( pz_ - o[ 1 ] ) * vz; d = abs( - ( px_ - o[ 0 ] ) * vz + ( pz_ - o[ 1 ] ) * vx )
				if d > 2: ok = False
				ts.append( a )
			if ok and max( ts ) > - 4 and min( ts ) < Lo + 4:
				t0, t1 = min( 0, *ts ), max( Lo, *ts )
				o[ 2 ], o[ 3 ] = o[ 0 ] + vx * t1, o[ 1 ] + vz * t1; o[ 0 ], o[ 1 ] = o[ 0 ] + vx * t0, o[ 1 ] + vz * t0
				dup = True; break
		if not dup: out.append( s )
	# the width of each: the thin mask across its middle third
	dist = nd.distance_transform_edt( thin ) * px
	res = []
	for s in out:
		L = math.hypot( s[ 2 ] - s[ 0 ], s[ 3 ] - s[ 1 ] ); w = []
		for f in np.linspace( 0.2, 0.8, 9 ):
			i, j = int( ( s[ 0 ] + ( s[ 2 ] - s[ 0 ] ) * f - x0 ) / px ), int( ( s[ 1 ] + ( s[ 3 ] - s[ 1 ] ) * f - z0 ) / px )
			if 0 <= j < dist.shape[ 0 ] and 0 <= i < dist.shape[ 1 ]: w.append( dist[ max( 0, j - 2 ):j + 3, max( 0, i - 2 ):i + 3 ].max() * 2 )
		wd = float( np.median( w ) ) if w else 2.4
		res.append( [ round( v, 1 ) for v in s ] + [ round( min( 3.0, max( 1.8, wd ) ), 1 ) ] )  # (boats' bows and gangways widen the reading: a marina's walkway is 2.4..3 m)
	if dbg:
		vis = cv2.cvtColor( sm.astype( np.uint8 ), cv2.COLOR_RGB2BGR ); vis[ water ] = vis[ water ] * 0.6 + np.array( [ 120, 40, 0 ] ) * 0.4; vis[ thin ] = [ 0, 255, 255 ]
		k2 = 2; vis = cv2.resize( vis, None, fx = k2, fy = k2, interpolation = cv2.INTER_NEAREST )
		for i, s in enumerate( res ):
			a = ( int( ( s[ 0 ] - x0 ) / px * k2 ), int( ( s[ 1 ] - z0 ) / px * k2 ) ); b = ( int( ( s[ 2 ] - x0 ) / px * k2 ), int( ( s[ 3 ] - z0 ) / px * k2 ) )
			cv2.line( vis, a, b, ( 0, 0, 255 ), 2 ); cv2.putText( vis, str( i ), a, cv2.FONT_HERSHEY_SIMPLEX, 0.7, ( 255, 255, 255 ), 2 )
		h = vis.shape[ 0 ]
		if vis.shape[ 1 ] > 1400: vis = cv2.resize( vis, ( 1400, int( h * 1400 / vis.shape[ 1 ] ) ), interpolation = cv2.INTER_AREA )
		cv2.imwrite( dbg, vis, [ cv2.IMWRITE_JPEG_QUALITY, 85 ] )
	return res

if __name__ == '__main__':
	sheets, name = sys.argv[ 1 ], sys.argv[ 2 ]; x0, z0, x1, z1 = map( float, sys.argv[ 3:7 ] )
	r = find( sheets, x0, z0, x1, z1, sys.argv[ 7 ] if len( sys.argv ) > 7 else None )
	print( name, len( r ) )
	for i, s in enumerate( r ): print( i, s, round( math.hypot( s[ 2 ] - s[ 0 ], s[ 3 ] - s[ 1 ] ) ) )
