# The boards the labels mark with '?', cut large out of the nearest sharp photo that shows them.   python3 scripts/signals/closeup.py out.jpg from count [ky]
import sys, json, cv2, numpy as np
sys.path.insert( 0, 'scripts/signals' ); import layout as L, pose as P
def todo():
	o = []
	for k, d in L.read().items():
		if 'skip' in d[ 'flags' ]: continue
		o += [ ( k, i ) for i, f in sorted( d[ 'set' ].items() ) if f == '?' ]
	return o
def cut( k, i, W = 250, H = 120 ):
	n, a = k.split( '/' ); a = int( a.rstrip( 'abc' ) ); A = next( q for q in json.load( open( '.cache/sig/a/%s.json' % n ) ) if q[ 'i' ] == a ); t = next( ( t for p in A[ 'planes' ] for t in p[ 'items' ] if t[ 'id' ] == i ), None )
	if not t: return None
	D = sorted( t[ 'det' ].items(), key = lambda q: - ( q[ 1 ][ 2 ] - q[ 1 ][ 0 ] ) ); best = None
	for f, b in D[ :3 ]:
		im = P.pic( f )
		if im is None: continue
		h, w = im.shape[ :2 ]; x0, y0, x1, y1 = b[ 0 ] * w, b[ 1 ] * h, b[ 2 ] * w, b[ 3 ] * h; m = .12 * ( x1 - x0 ) + 3; c = im[ max( 0, int( y0 - m ) ):int( y1 + m ), max( 0, int( x0 - m ) ):int( x1 + m ) ]
		if c.size == 0: continue
		s = cv2.Laplacian( cv2.resize( cv2.cvtColor( c, 6 ), ( 128, 64 ) ), cv2.CV_64F ).var() ** .5 * ( x1 - x0 ) ** .7
		if best is None or s > best[ 0 ]: best = ( s, c )
	if not best: return None
	c = best[ 1 ]; q = min( W / c.shape[ 1 ], ( H - 14 ) / c.shape[ 0 ] ); c = cv2.resize( c, ( max( 1, int( c.shape[ 1 ] * q ) ), max( 1, int( c.shape[ 0 ] * q ) ) ), interpolation = cv2.INTER_CUBIC if q > 1 else cv2.INTER_AREA ); o = np.zeros( ( H, W, 3 ), np.uint8 ); o[ 14:14 + c.shape[ 0 ], :c.shape[ 1 ] ] = c
	cv2.putText( o, '%s %d' % ( k, i ), ( 2, 11 ), 0, .42, ( 0, 255, 255 ), 1, cv2.LINE_AA ); return o
if __name__ == '__main__':
	T = todo(); print( len( T ) ); from concurrent.futures import ThreadPoolExecutor as TP; I = set()
	for k, i in T:
		n, a = k.split( '/' ); A = next( q for q in json.load( open( '.cache/sig/a/%s.json' % n ) ) if q[ 'i' ] == int( a.rstrip( 'abc' ) ) ); t = next( ( t for p in A[ 'planes' ] for t in p[ 'items' ] if t[ 'id' ] == i ), None )
		if t: I |= set( f for f, b in sorted( t[ 'det' ].items(), key = lambda q: - ( q[ 1 ][ 2 ] - q[ 1 ][ 0 ] ) )[ :3 ] )
	with TP( 16 ) as ex: list( ex.map( lambda f: P.pic( f ) is None, I ) )
	V = [ cut( *t ) for t in T[ int( sys.argv[ 2 ] ):int( sys.argv[ 2 ] ) + int( sys.argv[ 3 ] ) ] ]; V = [ v for v in V if v is not None ]
	while len( V ) % 6: V.append( np.zeros_like( V[ 0 ] ) )
	cv2.imwrite( sys.argv[ 1 ], np.vstack( [ np.hstack( V[ i:i + 6 ] ) for i in range( 0, len( V ), 6 ) ] ), [ 1, 88 ] )
