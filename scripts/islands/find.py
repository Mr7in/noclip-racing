# Raised islands of the base map that are only paint in reality (road-classes.md, "Islands the map raised", 24 Dec 2026).
# The base map's traffic islands come into the game as raised paving on a kerb (`sw`). Out of town, between a highway's
# carriageways, many of them are a hatched patch of the same asphalt. The photo decides: an island whose surface (its white
# paint apart) looks like the lanes beside it is paint. Those are listed in src/islands-off.json; roads.js drops them, the
# ground under them is asphalt, plan-paint.py hatches the gap.
#   python3 scripts/islands/find.py            -> src/islands-off.json, .cache/islands/sheet-*.jpg (every candidate, to look at)
import sys, os, json, math, collections
import numpy as np, cv2
sys.path.insert( 0, os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', 'paint' ) )
import citydata as C, strip as ST
from shapely.geometry import MultiPoint, Point
OF = os.environ.get( 'OF', '.cache/of' ); 
S = json.load( open( 'src/signs-data.json' ) ); town = MultiPoint( [ ( s[ 'x' ], s[ 'z' ] ) for s in S if s[ 't' ] in ( 0, 1 ) ] ).convex_hull.buffer( 120 )
MEM = collections.OrderedDict()
def sheet( ek, nk ):
	k = ( ek, nk )
	if k in MEM: MEM.move_to_end( k ); return MEM[ k ]
	f = f'{OF}/{nk - 6000}{ek}.tif'; im = cv2.imread( f ) if os.path.exists( f ) else None
	MEM[ k ] = im if im is not None and im.shape[ 0 ] == 10000 else None
	while len( MEM ) > 4: MEM.popitem( last = False )
	return MEM[ k ]
def read( e0, n0, e1, n1 ):
	"""the photo's colours over a box (L-EST), row 0 = north, 10 cm; None where a sheet is missing"""
	W = int( round( ( e1 - e0 ) / 0.1 ) ); H = int( round( ( n1 - n0 ) / 0.1 ) ); g = np.zeros( ( H, W, 3 ), np.uint8 )
	for ek in range( int( e0 // 1000 ), int( ( e1 - 1e-6 ) // 1000 ) + 1 ):
		for nk in range( int( n0 // 1000 ), int( ( n1 - 1e-6 ) // 1000 ) + 1 ):
			sh = sheet( ek, nk )
			if sh is None: return None
			c0 = int( round( ( e0 - ek * 1000 ) / 0.1 ) ); r0 = int( round( ( nk * 1000 + 1000 - n1 ) / 0.1 ) )
			a0, a1 = max( 0, c0 ), min( 10000, c0 + W ); b0, b1 = max( 0, r0 ), min( 10000, r0 + H )
			if a0 < a1 and b0 < b1: g[ b0 - r0:b1 - r0, a0 - c0:a1 - c0 ] = sh[ b0:b1, a0:a1 ]
	return g
# ---- 1. candidates: pieces of raised pavement between a highway's carriageways, out of town ----
CAND = []
for cx, cy, d in C.chunks():
	sw = d.get( 'sw' )
	if not isinstance( sw, dict ) or not sw.get( 'v' ): continue
	H = []
	for w in d.get( 'w', [] ):
		if w[ 0 ] > 2 or not ( len( w ) > 11 and w[ 11 ] and w[ 11 ][ 0 ] > 0 ) or w[ 6 ]: continue
		f = np.array( w[ 7 ], float ).reshape( -1, 2 ); m = f[ len( f ) // 2 ]
		if town.contains( Point( m[ 0 ], m[ 1 ] ) ): continue
		H.append( ( f, w[ 1 ] / 2 ) )
	if not H: continue
	V = np.array( sw[ 'v' ], float ).reshape( -1, 2 ); I = np.array( sw[ 'i' ], int ).reshape( -1, 3 )
	def uf( n ):
		up = list( range( n ) )
		def find( k ):
			while up[ k ] != k: up[ k ] = up[ up[ k ] ]; k = up[ k ]
			return k
		return up, find
	# the game's pieces: triangles joined by their corners' indices (roads.js). A piece gets its own point in the list
	up, find = uf( len( V ) )
	for t in I: a = find( t[ 0 ] ); up[ find( t[ 1 ] ) ] = a; up[ find( t[ 2 ] ) ] = a
	piece = np.array( [ find( t[ 0 ] ) for t in I ] )
	# an island: pieces whose corners share a place
	up2, find2 = uf( len( V ) ); key = {}
	for k, v in enumerate( V ): up2[ k ] = key.setdefault( ( round( v[ 0 ], 1 ), round( v[ 1 ], 1 ) ), k )
	for t in I: a = find2( t[ 0 ] ); up2[ find2( t[ 1 ] ) ] = a; up2[ find2( t[ 2 ] ) ] = a
	comp = collections.defaultdict( list )
	for k, t in enumerate( I ): comp[ find2( t[ 0 ] ) ].append( k )
	segs = np.vstack( [ np.c_[ f[ :-1 ], f[ 1: ], np.full( len( f ) - 1, hw ) ] for f, hw in H ] )
	for r, ks in comp.items():
		T = I[ ks ]; P = V[ T ]; e1 = P[ :, 1 ] - P[ :, 0 ]; e2 = P[ :, 2 ] - P[ :, 0 ]; ar = 0.5 * np.abs( e1[ :, 0 ] * e2[ :, 1 ] - e1[ :, 1 ] * e2[ :, 0 ] ); A = ar.sum()
		if not 4 <= A <= 900: continue
		cen = ( P.mean( 1 ) * ar[ :, None ] ).sum( 0 ) / A
		a = segs[ :, :2 ]; b = segs[ :, 2:4 ]; ab = b - a; t = np.clip( ( ( cen - a ) * ab ).sum( 1 ) / ( ( ab * ab ).sum( 1 ) + 1e-9 ), 0, 1 ); dirs = a + ab * t[ :, None ] - cen; dn = np.linalg.norm( dirs, axis = 1 ); near = dn < segs[ :, 4 ] + 9
		if not near.any(): continue
		inside = bool( ( dn[ near ] < segs[ near, 4 ] - 0.3 ).any() ) # in a carriageway's own width (a two-way road's middle)
		u = dirs[ near ] / ( dn[ near, None ] + 1e-9 ); two = bool( ( ( u @ u.T ) < -0.5 ).any() ) # carriageways pass it on two sides
		if not ( inside or two ): continue
		# one point inside each of the game's pieces: the middle of its largest triangle
		pts = []
		for pc in set( piece[ ks ].tolist() ):
			kk = [ i for i, k in enumerate( ks ) if piece[ k ] == pc ]; j = kk[ int( np.argmax( ar[ kk ] ) ) ]; pts.append( P[ j ].mean( 0 ).round( 2 ).tolist() )
		CAND.append( dict( cen = cen, A = float( A ), P = P, H = H, pts = pts ) )
print( len( CAND ), 'candidates', flush = True )
# ---- 2. the photo under each, sheet by sheet ----
CAND.sort( key = lambda c: ( int( ( c[ 'cen' ][ 0 ] + C.OE ) // 1000 ), int( ( C.ON - c[ 'cen' ][ 1 ] ) // 1000 ) ) )
rows = []; t0 = __import__( 'time' ).time()
for n_, c in enumerate( CAND ):
	if n_ % 50 == 0: print( n_, '/', len( CAND ), round( __import__( 'time' ).time() - t0 ), 's', flush = True )
	P = c[ 'P' ]; H = c[ 'H' ]; cen = c[ 'cen' ]; A = c[ 'A' ]
	if True:
		x0, z0 = P.reshape( -1, 2 ).min( 0 ) - 6; x1, z1 = P.reshape( -1, 2 ).max( 0 ) + 6
		im = read( x0 + C.OE, C.ON - z1, x1 + C.OE, C.ON - z0 )
		if im is None or im.size == 0 or im.max() == 0: rows.append( ( c, None, None ) ); continue
		h, w_ = im.shape[ :2 ]; px = lambda p: np.round( np.stack( [ ( p[ ..., 0 ] - x0 ) / ( x1 - x0 ) * w_, ( p[ ..., 1 ] - z0 ) / ( z1 - z0 ) * h ], -1 ) ).astype( np.int32 )
		m = np.zeros( ( h, w_ ), np.uint8 ); cv2.fillPoly( m, list( px( P ) ), 1 )
		k = 4; inner = cv2.erode( m, np.ones( ( 2 * k + 1, 2 * k + 1 ), np.uint8 ) )
		if inner.sum() < 30: inner = m
		ring = cv2.dilate( m, np.ones( ( 8 * k + 1, 8 * k + 1 ), np.uint8 ) ) - cv2.dilate( m, np.ones( ( 3 * k + 1, 3 * k + 1 ), np.uint8 ) )
		lane = np.zeros( ( h, w_ ), np.uint8 )
		for f, hw in H: cv2.polylines( lane, [ px( f ) ], False, 1, max( 1, int( 2 * ( hw - 0.6 ) / 0.1 ) ) )
		ring &= lane
		if ring.sum() < 40: rows.append( ( c, None, None ) ); continue
		lab = cv2.cvtColor( im, cv2.COLOR_BGR2LAB ).astype( float )
		Lr = lab[ ring > 0 ]; Li = lab[ inner > 0 ]
		base = np.median( Lr, 0 ); white = Li[ :, 0 ] > base[ 0 ] + 28
		body = Li[ ~white ] if ( ~white ).sum() > 20 else Li
		dL = float( np.median( body[ :, 0 ] ) - base[ 0 ] ); dC = float( np.hypot( *( np.median( body[ :, 1: ], 0 ) - base[ 1: ] ) ) )
		t = im.copy(); cs, _ = cv2.findContours( m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE ); cv2.drawContours( t, cs, -1, ( 0, 140, 255 ), 1 )
		s_ = 220 / max( t.shape[ :2 ] ); t = cv2.resize( t, ( max( 1, int( t.shape[ 1 ] * s_ ) ), max( 1, int( t.shape[ 0 ] * s_ ) ) ) )
		rows.append( ( c, ( dL, dC, float( white.mean() ), float( body[ :, 0 ].std() ), float( Lr[ :, 0 ].std() ) ), t ) )
print( len( rows ), 'read,', sum( 1 for r in rows if r[ 1 ] is None ), 'without a photo or lanes beside them' )
os.makedirs( '.cache/islands', exist_ok = True )
import pickle; pickle.dump( [ dict( cen = r[ 0 ][ 'cen' ].tolist(), A = r[ 0 ][ 'A' ], pts = r[ 0 ][ 'pts' ], ft = r[ 1 ] ) for r in rows ], open( '.cache/islands/rows.pkl', 'wb' ) )
tiles = []
for c, ft, t in rows:
	if ft is None: continue
	cen = c[ 'cen' ]; A = c[ 'A' ]; cc = np.zeros( ( 250, 220, 3 ), np.uint8 ); cc[ :t.shape[ 0 ], :t.shape[ 1 ] ] = t
	cv2.putText( cc, f'dL{ft[0]:.0f} dC{ft[1]:.0f} w{ft[2]:.2f} s{ft[3]:.0f}', ( 2, 235 ), cv2.FONT_HERSHEY_SIMPLEX, 0.4, ( 255, 255, 255 ), 1 ); cv2.putText( cc, f'{cen[0]+C.OE:.0f} {C.ON-cen[1]:.0f} {A:.0f}m2', ( 2, 248 ), cv2.FONT_HERSHEY_SIMPLEX, 0.35, ( 180, 180, 180 ), 1 )
	tiles.append( ( ft[ 0 ], cc ) )
tiles.sort( key = lambda t: t[ 0 ] )
for k in range( 0, len( tiles ), 30 ):
	g = [ t[ 1 ] for t in tiles[ k:k + 30 ] ]; g += [ np.zeros_like( g[ 0 ] ) ] * ( 30 - len( g ) )
	cv2.imwrite( f'.cache/islands/sheet-{k // 30:02d}.jpg', np.vstack( [ np.hstack( g[ r:r + 6 ] ) for r in range( 0, 30, 6 ) ] ) )
print( len( tiles ), 'pictured' )
# ---- 3. the list: an island whose surface, its white paint apart, is the lanes' own asphalt (as light, as grey, even) ----
OK = [ r for r in rows if r[ 1 ] and abs( r[ 1 ][ 0 ] ) <= 6 and r[ 1 ][ 1 ] <= 5 and r[ 1 ][ 3 ] <= 10 and r[ 0 ][ 'A' ] <= 400 ]
p = [ v for r in OK for q in r[ 0 ][ 'pts' ] for v in q ]
json.dump( { 'about': 'scripts/islands/find.py: raised islands of the base map that the photo shows as the lanes\' own asphalt; one point (x, z) inside each piece', 'p': p }, open( 'src/islands-off.json', 'w' ), separators = ( ',', ':' ) )
print( len( OK ), 'islands off,', len( p ) // 2, 'pieces,', round( sum( r[ 0 ][ 'A' ] for r in OK ) ), 'm2' )
