# Close looks at the orthophoto to read a post's foot (the foot is where its shadow starts): up to 6 places in one sheet with the
# game's carriageway edges (yellow).   python3 scripts/signals/zoom.py out.jpg half x,z x,z ...
import sys, cv2, numpy as np
sys.path.insert( 0, 'scripts/paint' ); sys.path.insert( 0, 'scripts/signals' )
import plan, citydata as C
out = sys.argv[ 1 ]; h = float( sys.argv[ 2 ] ); T = []
for a in sys.argv[ 3: ]:
	x, z = map( float, a.split( ',' ) ); im = cv2.resize( plan.ortho( x, z, h ), ( 900, 900 ), interpolation = cv2.INTER_CUBIC ); k = 900 / ( 2 * h )
	P = lambda a, b: ( int( ( a - x + h ) * k ), int( ( b - z + h ) * k ) )
	for w in C.ways( box = ( 542000 + x - h, 6589000 - z - h, 542000 + x + h, 6589000 - z + h ) ).values():
		if w[ 'kind' ] > 3 or len( w[ 'pts' ] ) < 2: continue
		p = np.array( [ q[ :2 ] for q in w[ 'pts' ] ] ); d = np.gradient( p, axis = 0 ); d /= np.linalg.norm( d, axis = 1 )[ :, None ] + 1e-9; m = np.c_[ - d[ :, 1 ], d[ :, 0 ] ] * w[ 'width' ] / 2
		for s in ( -1, 1 ): cv2.polylines( im, [ np.array( [ P( *q ) for q in p + s * m ] ) ], False, ( 0, 220, 255 ), 1, cv2.LINE_AA )
	for v in range( int( x - h ) + 1, int( x + h ) + 1 ):
		p = P( v, z ); cv2.line( im, ( p[ 0 ], 0 ), ( p[ 0 ], 14 if v % 5 == 0 else 6 ), ( 255, 255, 255 ), 1 )
		if v % 5 == 0: cv2.line( im, ( p[ 0 ], 0 ), ( p[ 0 ], 900 ), ( 255, 255, 255 ), 1 ); cv2.putText( im, str( v ), ( p[ 0 ] + 3, 14 ), 0, .5, ( 0, 255, 255 ), 1, cv2.LINE_AA )
	for v in range( int( z - h ) + 1, int( z + h ) + 1 ):
		p = P( x, v ); cv2.line( im, ( 0, p[ 1 ] ), ( 14 if v % 5 == 0 else 6, p[ 1 ] ), ( 255, 255, 255 ), 1 )
		if v % 5 == 0: cv2.line( im, ( 0, p[ 1 ] ), ( 900, p[ 1 ] ), ( 255, 255, 255 ), 1 ); cv2.putText( im, str( v ), ( 3, p[ 1 ] - 3 ), 0, .5, ( 0, 255, 255 ), 1, cv2.LINE_AA )
	T.append( im )
while len( T ) % 2: T.append( np.zeros_like( T[ 0 ] ) )
cv2.imwrite( out, np.vstack( [ np.hstack( T[ i:i + 2 ] ) for i in range( 0, len( T ), 2 ) ] ), [ 1, 88 ] )
