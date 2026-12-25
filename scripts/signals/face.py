# The newest photos that look at one gantry the way its drivers do.   python3 scripts/signals/face.py out.jpg name x,z,heading[,near,far] ...
import sys, json, math, time, cv2, numpy as np
sys.path.insert( 0, 'scripts/signals' ); import look as L
out, n = sys.argv[ 1:3 ]; J = json.load( open( '.cache/sig/jobs.json' ) )[ n ]; I = L.images( n ); T = []; W = 940; H = 560
for a in sys.argv[ 3: ]:
	v = [ float( q ) for q in a.split( ',' ) ]; x, z, h = v[ :3 ]; near, far = v[ 3:5 ] if len( v ) > 4 else ( 12, 34 ); r = math.radians( h ); C = []
	for f in I:
		dx = x - f[ 'x' ]; dz = z - f[ 'z' ]; al = dx * math.sin( r ) - dz * math.cos( r ); ac = dx * math.cos( r ) + dz * math.sin( r )
		if f[ 'pano' ] or not near <= al <= far or abs( ac ) > 8 or abs( ( f[ 'h' ] - h + 180 ) % 360 - 180 ) > 25: continue
		C.append( ( f[ 't' ], al, ac, f ) )
	C.sort( key = lambda c: - c[ 0 ] ); seen = set(); k = 0
	for t, al, ac, f in C:
		if f[ 'seq' ] in seen: continue
		seen.add( f[ 'seq' ] ); im = L.photo( J, f[ 'id' ] )
		if im is None or im.mean() < 75: continue
		q = W / im.shape[ 1 ]; im = cv2.resize( im, ( W, int( im.shape[ 0 ] * q ) ), interpolation = cv2.INTER_AREA )[ :H ]; im = cv2.copyMakeBorder( im, 0, H - im.shape[ 0 ], 0, 0, cv2.BORDER_CONSTANT )
		s = '%s [%s] %s  %.0f m, %+.0f' % ( a, f[ 'id' ], time.strftime( '%Y-%m', time.gmtime( t ) ), al, ac ); cv2.rectangle( im, ( 0, H - 22 ), ( W, H ), ( 0, 0, 0 ), -1 ); cv2.putText( im, s, ( 5, H - 6 ), 0, .5, ( 255, 255, 255 ), 1, cv2.LINE_AA )
		T.append( im ); k += 1
		if k == 2: break
	print( a, len( C ), 'photos,', k, 'shown' )
	while len( T ) % 2: T.append( np.zeros( ( H, W, 3 ), np.uint8 ) )
cv2.imwrite( out, np.vstack( [ np.hstack( T[ i:i + 2 ] ) for i in range( 0, len( T ), 2 ) ] ), [ 1, 88 ] )
