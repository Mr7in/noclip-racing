# placed.json beside the ground: the aerial photo with each portal's feet (red), beam (yellow) and where its shadow should lie (cyan).   look-placed.py out.jpg [ keys ... | lo hi seed ]
import json, sys, random, cv2, numpy as np
sys.path.insert( 0, 'scripts/signals' ); import place as P, shadow as Sh
D = { k: r for k, r in json.load( open( '.cache/sig/placed.json' ) ).items() if r }
if len( sys.argv ) == 5 and '/' not in sys.argv[ 2 ]: lo, hi, sd = map( float, sys.argv[ 2: ] ); K = [ k for k in sorted( D ) if lo <= D[ k ][ 'score' ] < hi ]; random.Random( sd ).shuffle( K ); K = K[ :15 ]
else: K = [ k for k in D if k.split( '@' )[ 0 ] in sys.argv[ 2: ] ]
T = []
for k in K:
	r = D[ k ]; ( a, b ) = r[ 'line' ]; x, z = ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2; h = 17; im = cv2.resize( Sh.ortho( x, z, h ), ( 510, 510 ) ); s = P.sun( r[ 'fit' ][ 0 ] ); H = r[ 'fit' ][ 1 ]; f = lambda p, q = 0: ( int( ( p[ 0 ] + s[ 0 ] * q - x + h ) * 15 ), int( ( p[ 1 ] + s[ 1 ] * q - z + h ) * 15 ) ); c = im.copy()
	cv2.line( c, f( a ), f( b ), ( 0, 255, 255 ), 1 ); cv2.line( c, f( a, H ), f( b, H ), ( 255, 255, 0 ), 1 )
	for p in r[ 'posts' ]: cv2.circle( c, f( p ), 5, ( 0, 0, 255 ), 2 ); cv2.line( c, f( p ), f( p, H ), ( 255, 255, 0 ), 1 )
	cv2.putText( c, '%s s%.1f al%.1f ac%.1f' % ( k.split( '@' )[ 0 ], r[ 'score' ], r[ 'along' ], r[ 'across' ] ), ( 4, 18 ), 0, .55, ( 255, 255, 255 ), 2 ); T.append( np.hstack( [ im[ 60:450, 60:450 ], c[ 60:450, 60:450 ] ] ) )
while len( T ) % 3: T.append( np.zeros_like( T[ 0 ] ) )
cv2.imwrite( sys.argv[ 1 ], np.vstack( [ np.hstack( T[ i:i + 3 ] ) for i in range( 0, len( T ), 3 ) ] ), [ 1, 80 ] )
