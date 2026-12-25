# Where a portal really stands: its posts' and beam's shadows are thin dark lines in the 10 cm orthophoto. The shape is known from the street photos, the shadow says where.
import sys, json, math, glob, functools, numpy as np, cv2, tifffile
sys.path.insert( 0, 'scripts/signals' )
@functools.lru_cache( 6 )
def sheet( s ):
	import os; p = '.cache/ortho/%s.tif' % s
	if not os.path.exists( p ): return None
	try: return tifffile.memmap( p )
	except Exception: return tifffile.imread( p )
def ortho( x, z, h ): # grey, 10 px a metre, centre in the middle
	E0 = 542000 + x - h; N1 = 6589000 - z + h; n = int( round( 20 * h ) ); out = np.zeros( ( n, n, 3 ), np.uint8 )
	for kn in range( int( ( N1 - 2 * h ) // 1000 ), int( N1 // 1000 ) + 1 ):
		for ke in range( int( E0 // 1000 ), int( ( E0 + 2 * h ) // 1000 ) + 1 ):
			im = sheet( '%d%d' % ( kn - 6000, ke ) )
			if im is None: continue
			c0 = int( round( ( E0 - ke * 1000 ) * 10 ) ); r0 = int( round( ( ( kn + 1 ) * 1000 - N1 ) * 10 ) ); a0, a1, b0, b1 = max( r0, 0 ), min( r0 + n, 10000 ), max( c0, 0 ), min( c0 + n, 10000 )
			if a0 < a1 and b0 < b1: out[ a0 - r0:a1 - r0, b0 - c0:b1 - c0 ] = im[ a0:a1, b0:b1, ::-1 ]
	return out
# how much darker than both its sides a pixel is, for a line that runs along `a` (unit, x, z)
def ridge( g, a, off = 6 ):
	n = ( - a[ 1 ], a[ 0 ] ); h, w = g.shape; L = cv2.warpAffine( g, np.float32( [ [ 1, 0, n[ 0 ] * off ], [ 0, 1, n[ 1 ] * off ] ] ), ( w, h ), borderMode = 1 ); R = cv2.warpAffine( g, np.float32( [ [ 1, 0, - n[ 0 ] * off ], [ 0, 1, - n[ 1 ] * off ] ] ), ( w, h ), borderMode = 1 )
	return np.clip( np.minimum( L, R ) - g, -8, 30 )
def lines( posts, sun, H, beam = True ): # [ ( from, to, weight ) ] in metres
	s = ( sun[ 0 ] * H, sun[ 1 ] * H ); o = [ ( p, ( p[ 0 ] + s[ 0 ], p[ 1 ] + s[ 1 ] ), 1.0 ) for p in posts if len( p ) < 3 ]
	if beam: o += [ ( ( p[ 0 ] + s[ 0 ], p[ 1 ] + s[ 1 ] ), ( q[ 0 ] + s[ 0 ], q[ 1 ] + s[ 1 ] ), 1.6 ) for p, q in zip( posts, posts[ 1: ] ) ]
	return o
def match( x, z, L, reach = 6, half = 34, prior = None, soft = 4.0 ): # -> score map over shifts ( dz rows, dx columns ), 10 cm steps
	g = cv2.GaussianBlur( cv2.cvtColor( ortho( x, z, half ), cv2.COLOR_BGR2GRAY ).astype( np.float32 ), ( 0, 0 ), 1.0 ); n = int( reach * 10 ); S = np.zeros( ( 2 * n + 1, 2 * n + 1 ), np.float32 ); W = 0
	for p, q, w in L:
		d = ( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ); l = math.hypot( *d )
		if l < 1: continue
		r = ridge( g, ( d[ 0 ] / l, d[ 1 ] / l ) ); k = max( 4, int( l / .25 ) )
		for i in range( k + 1 ):
			a = ( p[ 0 ] + d[ 0 ] * i / k - x + half ) * 10; b = ( p[ 1 ] + d[ 1 ] * i / k - z + half ) * 10; a, b = int( round( a ) ), int( round( b ) )
			if a - n < 0 or b - n < 0 or a + n + 1 > r.shape[ 1 ] or b + n + 1 > r.shape[ 0 ]: continue
			S += r[ b - n:b + n + 1, a - n:a + n + 1 ] * ( w * l / k )
		W += w * l
	S /= W or 1
	if prior is not None: # ( dx, dz, sigma )
		yy, xx = np.mgrid[ - n:n + 1, - n:n + 1 ] / 10; S = S - soft * ( ( xx - prior[ 0 ] ) ** 2 + ( yy - prior[ 1 ] ) ** 2 ) / ( 2 * prior[ 2 ] ** 2 )
	return S, n
if __name__ == '__main__': # the sun of the pilot's sheets, from its portals
	D = json.load( open( 'src/signals-data.json' ) )
	for name, j in D.items():
		G = [ g for g in j[ 'gantries' ] if g.get( 'beam' ) and not g.get( 'arm' ) and not g.get( 'bare' ) and not g.get( 'truss' ) ]; best = []
		for az in range( 130, 231, 4 ):
			for ln in np.arange( .9, 1.9, .06 ):
				a = math.radians( az + 180 ); sun = ( math.sin( a ) * ln, - math.cos( a ) * ln ); t = 0
				for g in G: c = g[ 'posts' ][ 0 ]; S, n = match( c[ 0 ], c[ 1 ], lines( g[ 'posts' ], sun, 6.1 ), reach = .5, half = 34 ); t += S.max()
				best.append( ( t / len( G ), az, round( float( ln ), 2 ) ) )
		best.sort( reverse = True ); print( name, len( G ), [ ( round( float( b[ 0 ] ), 1 ), b[ 1 ], b[ 2 ] ) for b in best[ :4 ] ], 'median', round( float( np.median( [ b[ 0 ] for b in best ] ) ), 1 ), flush = True )
