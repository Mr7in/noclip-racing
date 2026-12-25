# A junction from above: the 2023 orthophoto (10 cm) with the game's carriageway edges, Mapillary's lights and signs, the game's
# present signal poles, and what src/signals-data.json puts there.   python3 scripts/signals/plan.py name x z half [clean]
import sys, json, math, glob, cv2, numpy as np, tifffile
sys.path.insert( 0, 'scripts/paint' ); sys.path.insert( 0, 'scripts/signals' )
import citydata as C, look as L
def ortho( x, z, h ):
	E0 = 542000 + x - h; N1 = 6589000 - z + h; n = int( round( 20 * h ) ); out = np.zeros( ( n, n, 3 ), np.uint8 )
	for f in glob.glob( '.cache/ortho/*.tif' ):
		s = f.split( '/' )[ -1 ][ :6 ]; sN = ( int( s[ :3 ] ) + 6001 ) * 1000; sE = int( s[ 3: ] ) * 1000
		c0 = int( round( ( E0 - sE ) * 10 ) ); r0 = int( round( ( sN - N1 ) * 10 ) )
		a0, a1, b0, b1 = max( r0, 0 ), min( r0 + n, 10000 ), max( c0, 0 ), min( c0 + n, 10000 )
		if a0 >= a1 or b0 >= b1: continue
		try: im = tifffile.memmap( f )
		except Exception: im = tifffile.imread( f )
		out[ a0 - r0:a1 - r0, b0 - c0:b1 - c0 ] = im[ a0:a1, b0:b1, ::-1 ]
	return out
if __name__ == '__main__':
	n = sys.argv[ 1 ]; x, z, h = map( float, sys.argv[ 2:5 ] ); clean = len( sys.argv ) > 5
	im = ortho( x, z, h ); S = 1600 / im.shape[ 0 ]; im = cv2.resize( im, ( 1600, 1600 ), interpolation = cv2.INTER_CUBIC ); k = 1600 / ( 2 * h )
	P = lambda a, b: ( int( ( a - x + h ) * k ), int( ( b - z + h ) * k ) )
	step = 10 if h > 25 else 5
	for v in range( int( ( x - h ) // step ) * step, int( x + h ) + 1, step ):
		p = P( v, z - h ); cv2.line( im, ( p[ 0 ], 0 ), ( p[ 0 ], 12 ), ( 255, 255, 255 ), 1 ); cv2.putText( im, str( v ), ( p[ 0 ] + 2, 24 ), 0, .45, ( 255, 255, 255 ), 1, cv2.LINE_AA )
	for v in range( int( ( z - h ) // step ) * step, int( z + h ) + 1, step ):
		p = P( x - h, v ); cv2.line( im, ( 0, p[ 1 ] ), ( 12, p[ 1 ] ), ( 255, 255, 255 ), 1 ); cv2.putText( im, str( v ), ( 14, p[ 1 ] + 5 ), 0, .45, ( 255, 255, 255 ), 1, cv2.LINE_AA )
	if not clean:
		for w in C.ways( box = ( 542000 + x - h, 6589000 - z - h, 542000 + x + h, 6589000 - z + h ) ).values():
			if w[ 'kind' ] > 3: continue
			p = np.array( [ q[ :2 ] for q in w[ 'pts' ] ] )
			if len( p ) < 2: continue
			d = np.gradient( p, axis = 0 ); d /= np.linalg.norm( d, axis = 1 )[ :, None ] + 1e-9; m = np.c_[ - d[ :, 1 ], d[ :, 0 ] ] * w[ 'width' ] / 2
			for s in ( -1, 1 ): cv2.polylines( im, [ np.array( [ P( *q ) for q in p + s * m ] ) ], False, ( 0, 220, 255 ), 1, cv2.LINE_AA )
		for a, b, _ in json.load( open( '.cache/sig/poles.json' ) ): cv2.circle( im, P( a, b ), 5, ( 255, 0, 255 ), 1 )
	for f in json.load( open( '.cache/sig/%s-features.json' % n ) ):
		v = f[ 'object_value' ]
		if f[ 'last_seen_at' ] < '2021': continue
		c = ( 0, 0, 255 ) if 'traffic-light--general' in v else ( 255, 160, 0 ) if 'traffic-sign--direction' in v or v.startswith( 'regulatory--go-' ) or v.startswith( 'regulatory--turn' ) or 'general-directions' in v else None
		if c is None or clean: continue
		p = P( *L.game( *f[ 'geometry' ][ 'coordinates' ] ) ); a = math.radians( f.get( 'aligned_direction' ) or 0 )
		cv2.circle( im, p, 3, c, -1 ); cv2.line( im, p, ( int( p[ 0 ] + 12 * math.sin( a ) ), int( p[ 1 ] - 12 * math.cos( a ) ) ), c, 1, cv2.LINE_AA )
	try: D = json.load( open( 'src/signals-data.json' ) )
	except Exception: D = {}
	for G in D.get( n, {} ).get( 'gantries', [] ) if isinstance( D.get( n ), dict ) else []:
		for q in G[ 'posts' ]: cv2.circle( im, P( *q[ :2 ] ), 7, ( 0, 255, 0 ), 2 )
		if len( G[ 'posts' ] ) > 1: cv2.polylines( im, [ np.array( [ P( *q[ :2 ] ) for q in G[ 'posts' ] ] ) ], False, ( 0, 255, 0 ), 2, cv2.LINE_AA )
	cv2.imwrite( '.cache/sig/%s-plan.jpg' % n, im, [ 1, 88 ] )
