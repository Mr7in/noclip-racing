# Lays every portal of the photos (layout.py) on its shadow in the 10 cm orthophoto.
#   python3 scripts/signals/place.py sun      -> .cache/sig/sun.json     the sun over each photo sheet, from all its portals together
#   python3 scripts/signals/place.py place    -> .cache/sig/placed.json  { approach key: [ { posts: [ x, z ], ..., score, off } ] }
#   python3 scripts/signals/place.py truth    the same method on the pilot's five junctions against what was measured there by hand
import json, math, sys, os, glob, collections, multiprocessing as mp, numpy as np, cv2
sys.path.insert( 0, 'scripts/signals' ); import shadow as Sh, layout as L
def solar( az, decl ): # shadow length of 1 m when the sun stands at az (from north), Tallinn
	ph = math.radians( 59.43 ); d = math.radians( decl ); best = None
	for H in np.arange( -80, 80.1, .5 ):
		h = math.radians( H ); se = math.sin( ph ) * math.sin( d ) + math.cos( ph ) * math.cos( d ) * math.cos( h ); el = math.asin( se ); A = math.degrees( math.atan2( math.sin( h ), math.cos( h ) * math.sin( ph ) - math.tan( d ) * math.cos( ph ) ) ) + 180
		if best is None or abs( A - az ) < best[ 0 ]: best = ( abs( A - az ), el )
	return 1 / math.tan( best[ 1 ] )
AZ = list( range( 108, 253, 6 ) ); LEN = { a: solar( a, 8.6 ) for a in range( 100, 261 ) }
def sun( az ): r = math.radians( az + 180 ); return math.sin( r ) * LEN[ int( round( az ) ) ], - math.cos( r ) * LEN[ int( round( az ) ) ]
def world( a, A, c ): r = math.radians( a[ 'h' ] ); return a[ 'x' ] + A * math.sin( r ) + c * math.cos( r ), a[ 'z' ] - A * math.cos( r ) + c * math.sin( r )
R = 7.0; HALF = 42; N = int( R * 10 )
class Pic:
	def __init__( s, x, z ): s.x, s.z = x, z; s.g = cv2.GaussianBlur( cv2.cvtColor( Sh.ortho( x, z, HALF ), cv2.COLOR_BGR2GRAY ).astype( np.float32 ), ( 0, 0 ), 1.0 ); s.R = {}; s.empty = s.g.mean() < 3
	def ridge( s, a ):
		k = round( math.degrees( math.atan2( a[ 1 ], a[ 0 ] ) ) / 3 ) * 3 % 180
		if k not in s.R: q = math.radians( k ); s.R[ k ] = Sh.ridge( s.g, ( math.cos( q ), math.sin( q ) ) )
		return s.R[ k ]
	def line( s, p, q, n ): # mean ridge along p -> q for all shifts to n px
		d = ( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ); l = math.hypot( *d ); S = np.zeros( ( 2 * n + 1, 2 * n + 1 ), np.float32 )
		if l < .8: return S
		r = s.ridge( ( d[ 0 ] / l, d[ 1 ] / l ) ); k = max( 4, int( l / .3 ) ); m = 0
		for i in range( k + 1 ):
			a = int( round( ( p[ 0 ] + d[ 0 ] * i / k - s.x + HALF ) * 10 ) ); b = int( round( ( p[ 1 ] + d[ 1 ] * i / k - s.z + HALF ) * 10 ) )
			if a - n < 0 or b - n < 0 or a + n + 1 > r.shape[ 1 ] or b + n + 1 > r.shape[ 0 ]: continue
			S += np.clip( r[ b - n:b + n + 1, a - n:a + n + 1 ], -4, 16 ); m += 1
		return S / max( m, 1 )
yy, xx = np.mgrid[ - N:N + 1, - N:N + 1 ] / 10
def prior( h, al = 3.6, s1 = 2.4, s2 = 1.7 ): # the photos put a portal 3 m short of its place in the middle; along the road they are looser than across
	r = math.radians( h ); u = xx * math.sin( r ) - yy * math.cos( r ) - al; v = xx * math.cos( r ) + yy * math.sin( r ); return ( u / s1 ) ** 2 / 2 + ( v / s2 ) ** 2 / 2
def ends( g ): # the feet and the two ends of the beam, as c
	o = [ v for v in g.get( 'over', () ) or () if v is not None ]; e = list( g[ 'posts' ] ) + ( [ g[ 'arm' ] ] if g[ 'arm' ] is not None else [] ) + o; return list( g[ 'posts' ] ), min( e ), max( e )
def fit( P, a, g, az, H = 6.3, k = 1.0, rot = 0.0, off = 0 ):
	C, e0, e1 = ends( g ); mid = ( e0 + e1 ) / 2; r = math.radians( rot ); f = lambda c: world( a, g[ 'a' ] + off + math.sin( r ) * ( c - mid ) * k, mid + math.cos( r ) * ( c - mid ) * k ); s = sun( az ); s = ( s[ 0 ] * H, s[ 1 ] * H ); T = []; F = [ f( c ) for c in C ]
	p, q = f( e0 ), f( e1 ); b = P.line( ( p[ 0 ] + s[ 0 ], p[ 1 ] + s[ 1 ] ), ( q[ 0 ] + s[ 0 ], q[ 1 ] + s[ 1 ] ), N ); po = [ P.line( w, ( w[ 0 ] + s[ 0 ], w[ 1 ] + s[ 1 ] ), N ) for w in F ]
	return ( 1.5 * b + sum( po ) / len( po ) ) / 2.5 - .9 * prior( a[ 'h' ], 3.6 - off ) - .5 * abs( k - 1 ) * 20 - .02 * abs( rot ) ** 1.5, F, ( p, q ), b
def whole( G ): # one portal whose things assemble.py put at two distances: the smaller part goes onto the larger (a real second portal has its own line in labels.txt)
	B = sorted( [ g for g in G if beamy( g ) ], key = lambda g: ( - len( g[ 'posts' ] ), - len( g[ 'beam' ] ) ) ); out = []
	for g in B:
		_, a0, a1 = ends( g ); m = next( ( f for f in out if abs( f[ 'a' ] - g[ 'a' ] ) < 10.5 and min( a1, ends( f )[ 2 ] ) - max( a0, ends( f )[ 1 ] ) > min( .5, .3 * ( a1 - a0 ) ) ), None )
		if not m: out.append( g ); continue
		for b in g[ 'beam' ]:
			if not any( abs( b[ 0 ] - q[ 0 ] ) < ( .9 if b[ 1 ][ :1 ] == 'o' else 1.0 ) and b[ 1 ][ :1 ] == q[ 1 ][ :1 ] for q in m[ 'beam' ] ): m[ 'beam' ].append( b )
		m[ 'beam' ].sort( key = lambda b: b[ 0 ] )
		for i, n in g[ 'on' ]: # what hung on its post goes to the nearest one, if that has nothing yet
			j = min( range( len( m[ 'posts' ] ) ), key = lambda j: abs( m[ 'posts' ][ j ] - g[ 'posts' ][ i ] ) )
			if abs( m[ 'posts' ][ j ] - g[ 'posts' ][ i ] ) < 2.5 and not any( q == j for q, _ in m[ 'on' ] ): m[ 'on' ].append( ( j, n ) )
	return [ g for g in G if not beamy( g ) or any( g is q for q in out ) ]
def structures(): # [ ( key, approach, portal ) ]
	lab = L.read(); o = []
	for n, a in L.everything( 'gantry' ) + L.everything( 'poles' ):
		k = '%s/%d' % ( n, a[ 'i' ] )
		for kk in [ k ] + [ k + s for s in 'bc' if k + s in lab ]:
			for g in whole( L.layout( a, lab.get( kk, {} ) if kk != k or k in lab else ( { 'flags': { 'pole' } } if n >= 'j217' and not [ 1 for q in a[ 'planes' ] for t in q[ 'items' ] if t[ 'y' ] > 3.7 and t[ 'k' ] in ( 'light', ) ] else {} ) ) ): g[ 'key' ] = kk; o.append( ( kk, a, g ) )
	return o
def beamy( g ): return g[ 'arm' ] is not None or len( g[ 'posts' ] ) > 1 or bool( g.get( 'over' ) )
def one( q ):
	k, a, g = q; C, e0, e1 = ends( g ); x, z = world( a, g[ 'a' ], ( e0 + e1 ) / 2 ); P = Pic( x, z )
	if P.empty: return k, None
	return k, ( x, z, [ ( float( ( S := fit( P, a, g, az )[ 0 ] ).max() ) ) for az in AZ ] )
def suns():
	S = [ s for s in structures() if beamy( s[ 2 ] ) ]; print( len( S ), 'portals' ); V = []
	with mp.Pool( 2 ) as p:
		for k, r in p.imap_unordered( one, S, 4 ):
			if r: V.append( r )
	json.dump( V, open( '.cache/sig/sunvotes.json', 'w' ) ); M = np.array( [ v[ 2 ] for v in V ] ); X = np.array( [ v[ :2 ] for v in V ] ); print( 'all', [ ( a, round( float( m ), 1 ) ) for a, m in zip( AZ, np.maximum( M - np.median( M, 1 )[ :, None ], 0 ).mean( 0 ) ) ] )
# ---- the asphalt: a foot does not stand on it
sys.path.insert( 0, 'scripts/paint' ); import functools
def rings( a ):
	f = a[ 1 ] if isinstance( a[ 1 ], list ) else a[ 2 ]; f = f if f and isinstance( f[ 0 ], list ) else [ f ]; return [ np.array( q ).reshape( -1, 2 ) for q in f if len( q ) >= 6 ]
HI = [ np.array( h[ 'p' ] ).reshape( -1, 2 ) for h in json.load( open( 'src/hand-islands.json' ) ) ]
def asphalt( x, z, half = HALF ): # 10 px a metre: 1 = carriageway
	import citydata as C; n = int( 20 * half ); o = np.zeros( ( n, n ), np.uint8 ); A = []
	for _, _, d in C.chunks( box = ( 542000 + x - half, 6589000 - z - half, 542000 + x + half, 6589000 - z + half ) ): A += [ ( a[ 0 ], rings( a ) ) for a in d.get( 'a', [] ) ]
	px = lambda q: np.round( ( q - [ x - half, z - half ] ) * 10 ).astype( np.int32 )
	for four in ( True, False ):
		for t, R in A:
			if ( t == 4 ) == four and R: q = [ px( r ) for r in R ]; m = np.zeros_like( o ); cv2.fillPoly( m, q, 1 ); o[ m > 0 ] = 1 if four else 0
	for r in HI:
		if abs( r[ :, 0 ].mean() - x ) < half and abs( r[ :, 1 ].mean() - z ) < half: cv2.fillPoly( o, [ px( r ) ], 0 )
	return o
def onroad( K, x, z, w, n ): # share of the asphalt round a foot for all shifts
	a, b = int( round( ( w[ 0 ] - x + HALF ) * 10 ) ), int( round( ( w[ 1 ] - z + HALF ) * 10 ) ); return K[ b - n:b + n + 1, a - n:a + n + 1 ] if a - n >= 0 and b - n >= 0 and a + n + 1 <= K.shape[ 1 ] and b + n + 1 <= K.shape[ 0 ] else np.zeros( ( 2 * n + 1, 2 * n + 1 ), np.float32 )
def local(): # the sun at a place: its own strip of photos (they run east - west)
	V = json.load( open( '.cache/sig/sunvotes.json' ) ); X = np.array( [ v[ :2 ] for v in V ] ); M = np.array( [ v[ 2 ] for v in V ] ); M = np.clip( M - np.median( M, 1 )[ :, None ], 0, 7 )
	def f( x, z ):
		w = np.exp( - ( ( X[ :, 1 ] - z ) / 350 ) ** 2 / 2 - ( ( X[ :, 0 ] - x ) / 2500 ) ** 2 / 2 ); s = ( w[ :, None ] * M ).sum( 0 ) / ( w.sum() + .5 ); s = np.convolve( np.pad( s, 1 ), [ .5, 1, .5 ], 'valid' ); i = int( s.argmax() ); t = s.copy(); t[ max( 0, i - 2 ):i + 3 ] = 0; k = int( t.argmax() ); return [ AZ[ i ] ] + ( [ AZ[ k ] ] if t[ k ] > .55 * s[ i ] else [] )
	return f
SUN = None
def portal( q ):
	k, A, r = shifted( q, 0 )
	if r and r[ 'score' ] < 6: # its shadow is not where the photos say: look further along the road
		for off in ( 6, -5 ):
			v = shifted( q, off )[ 2 ]
			if v and v[ 'score' ] > r[ 'score' ] + .7: v[ 'along' ] = round( v[ 'along' ] + off, 2 ); r = v
	return k, A, r
def shifted( q, off ):
	global SUN; SUN = SUN or local(); k, a, g = q; C, e0, e1 = ends( g ); x, z = world( a, g[ 'a' ] + off, ( e0 + e1 ) / 2 ); P = Pic( x, z )
	if P.empty: return k, g[ 'a' ], None
	M = asphalt( x, z ); K = cv2.GaussianBlur( M.astype( np.float32 ), ( 0, 0 ), 3 ); far = np.clip( cv2.distanceTransform( 1 - M, cv2.DIST_L2, 3 ) / 10 - 1.4, 0, 5 ) if M.any() else M * 0.; c = {}; IT = [ b[ 0 ] for b in g[ 'beam' ] if abs( b[ 0 ] - C[ 0 ] ) > 1.2 ] or [ ( e0 + e1 ) / 2 ]
	def f( az, H, kk, rot ):
		t = ( az, H, kk, rot )
		if t not in c:
			S, F, B, _ = fit( P, a, g, az, H, kk, rot, off ); R = sum( onroad( K, x, z, w, N ) for w in F ) / len( F ); S = S - 6 * R - 1.6 * sum( onroad( far, x, z, w, N ) for w in F ) / len( F ) + 6 * sum( onroad( K, x, z, ( B[ 0 ][ 0 ] + ( B[ 1 ][ 0 ] - B[ 0 ][ 0 ] ) * ( v - e0 ) / ( e1 - e0 + 1e-6 ), B[ 0 ][ 1 ] + ( B[ 1 ][ 1 ] - B[ 0 ][ 1 ] ) * ( v - e0 ) / ( e1 - e0 + 1e-6 ) ), N ) for v in IT ) / len( IT ) - 6; i = int( S.argmax() ); m = np.median( S ); c[ t ] = ( float( S.flat[ i ] ), F, B, ( float( xx.flat[ i ] ), float( yy.flat[ i ] ) ), float( S.flat[ i ] - m ), float( R.flat[ i ] ) )
		return c[ t ][ 0 ]
	best = max( [ ( az + d, 6.3, 1.0, 0.0 ) for az in SUN( x, z ) for d in ( -3, 0, 3 ) ], key = lambda t: f( *t ) )
	for _ in range( 2 ):
		for i, D in ( ( 3, ( -6, -3, -1.5, 1.5, 3, 6 ) ), ( 2, ( -.14, -.08, -.04, .04, .08, .14 ) ), ( 1, ( -.5, -.25, .25, .5 ) ), ( 0, ( -2, 2 ) ) ): best = max( [ best ] + [ tuple( v + ( d if j == i else 0 ) for j, v in enumerate( best ) ) for d in D ], key = lambda t: f( *t ) )
	S, F, B, sh, pk, r = c[ best ]; rd = math.radians( a[ 'h' ] ); return k, g[ 'a' ], dict( posts = [ [ round( v[ 0 ] + sh[ 0 ], 2 ), round( v[ 1 ] + sh[ 1 ], 2 ) ] for v in F ], line = [ [ round( v[ 0 ] + sh[ 0 ], 2 ), round( v[ 1 ] + sh[ 1 ], 2 ) ] for v in B ], score = round( S, 2 ), peak = round( pk, 2 ), road = round( r, 2 ), fit = best, along = round( sh[ 0 ] * math.sin( rd ) - sh[ 1 ] * math.cos( rd ), 2 ), across = round( sh[ 0 ] * math.cos( rd ) + sh[ 1 ] * math.sin( rd ), 2 ) )
def place():
	S = [ s for s in structures() if beamy( s[ 2 ] ) ]; o = {}
	if sys.argv[ 2: ] and '/' in sys.argv[ 2 ]: o = json.load( open( '.cache/sig/placed.json' ) ); S = [ s for s in S if s[ 0 ] in sys.argv[ 2: ] ] # (only these)
	elif sys.argv[ 2: ]: o = json.load( open( '.cache/sig/placed.json' ) ); S = [ s for s in S if o.get( '%s@%s' % ( s[ 0 ], s[ 2 ][ 'a' ] ), { 'score': 0 } )[ 'score' ] < 6 ] # (only the weak ones again)
	with mp.Pool( 2 ) as p:
		for i, ( k, A, r ) in enumerate( p.imap_unordered( portal, S, 4 ) ):
			o[ '%s@%s' % ( k, A ) ] = r
			if i % 100 == 99: print( i + 1, flush = True ); json.dump( o, open( '.cache/sig/placed.json', 'w' ) )
	json.dump( o, open( '.cache/sig/placed.json', 'w' ) ); V = [ r for r in o.values() if r ]; print( len( o ), len( V ), 'score', np.percentile( [ r[ 'score' ] for r in V ], [ 10, 25, 50, 75, 90 ] ), 'along', np.percentile( [ r[ 'along' ] for r in V if r[ 'score' ] > 4 ], [ 5, 25, 50, 75, 95 ] ), 'across', np.percentile( [ r[ 'across' ] for r in V if r[ 'score' ] > 4 ], [ 5, 25, 50, 75, 95 ] ), 'on asphalt', sum( r[ 'road' ] > .5 for r in V ) )
# lone poles: all of one approach move together (one drive's error), the shadow of a 3.6 m pole is faint, so the kerb says the rest
def poles( q ):
	global SUN; SUN = SUN or local(); k, a, G, near = q; W0 = [ world( a, g[ 'a' ], g[ 'posts' ][ 0 ] ) for g in G ]; x = sum( w[ 0 ] for w in W0 ) / len( W0 ); z = sum( w[ 1 ] for w in W0 ) / len( W0 ); W0 = [ w if math.dist( w, ( x, z ) ) < 24 else None for w in W0 ]; P = Pic( x, z )
	if P.empty: return k, None
	M = asphalt( x, z ); K = cv2.GaussianBlur( M.astype( np.float32 ), ( 0, 0 ), 3 ); d = cv2.distanceTransform( 1 - M, cv2.DIST_L2, 3 ) / 10 if M.any() else M * 0.; far = np.clip( d - 1.2, 0, 5 ); best = None; V = [ w for w in W0 if w ]
	pr = prior( a[ 'h' ], near[ 0 ], .9, .7 ) if near else prior( a[ 'h' ], 3.2, 2.2, 1.4 )
	if near: r = math.radians( a[ 'h' ] ); pr = ( ( xx * math.sin( r ) - yy * math.cos( r ) - near[ 0 ] ) / 1.0 ) ** 2 / 2 + ( ( xx * math.cos( r ) + yy * math.sin( r ) - near[ 1 ] ) / .8 ) ** 2 / 2
	B = - 1.2 * pr - ( 6 * sum( onroad( K, x, z, w, N ) for w in V ) + 1.6 * sum( onroad( far, x, z, w, N ) for w in V ) ) / len( V )
	for az in SUN( x, z ):
		for e in ( -3, 0, 3 ):
			s = sun( az + e ); S = B + sum( P.line( w, ( w[ 0 ] + s[ 0 ] * 3.5, w[ 1 ] + s[ 1 ] * 3.5 ), N ) for w in V ) / len( V ); i = int( S.argmax() )
			if best is None or S.flat[ i ] > best[ 0 ]: best = ( float( S.flat[ i ] ), float( xx.flat[ i ] ), float( yy.flat[ i ] ), az + e )
	o = []; yy2, xx2 = np.mgrid[ -45:46, -45:46 ] / 10
	for w in W0:
		if not w: o.append( None ); continue
		p = ( w[ 0 ] + best[ 1 ], w[ 1 ] + best[ 2 ] ); a0 = int( round( ( p[ 0 ] - x + HALF ) * 10 ) ); b0 = int( round( ( p[ 1 ] - z + HALF ) * 10 ) )
		c = np.hypot( xx2, yy2 ) + 9 * ( d[ b0 - 45:b0 + 46, a0 - 45:a0 + 46 ] < .3 ) + .8 * np.clip( d[ b0 - 45:b0 + 46, a0 - 45:a0 + 46 ] - 1.5, 0, 9 ) if M.any() else np.hypot( xx2, yy2 ); i = int( c.argmin() ); o.append( [ round( p[ 0 ] + float( xx2.flat[ i ] ), 2 ), round( p[ 1 ] + float( yy2.flat[ i ] ), 2 ) ] if c.flat[ i ] < 6.5 else None )
	return k, dict( at = o, score = round( best[ 0 ], 2 ), shift = best[ 1:3 ], az = best[ 3 ] )
def lone():
	D = json.load( open( '.cache/sig/placed.json' ) ); Q = {}
	for k, a, g in structures():
		if not beamy( g ): Q.setdefault( k.rstrip( 'bc' ), ( a, [] ) )[ 1 ].append( g )
	near = {}
	for k, r in D.items():
		if r and r[ 'score' ] > 7 and len( r[ 'posts' ] ) > 1: near[ k.split( '@' )[ 0 ].rstrip( 'bc' ) ] = ( r[ 'along' ], r[ 'across' ] )
	with mp.Pool( 2 ) as p: o = dict( p.map( poles, [ ( k, a, G, near.get( k ) ) for k, ( a, G ) in Q.items() ], 4 ) )
	json.dump( o, open( '.cache/sig/lone.json', 'w' ) ); V = [ r for r in o.values() if r ]; print( len( o ), 'approaches', sum( len( r[ 'at' ] ) for r in V ), 'poles', sum( p is None for r in V for p in r[ 'at' ] ), 'without a place; score', np.percentile( [ r[ 'score' ] for r in V ], [ 10, 50, 90 ] ) )
if __name__ == '__main__':
	if sys.argv[ 1 ] == 'lone': lone()
	if sys.argv[ 1 ] == 'sun': suns()
	if sys.argv[ 1 ] == 'place': place()
	if sys.argv[ 1 ] == 'one': [ print( portal( s ) ) for s in structures() if beamy( s[ 2 ] ) and s[ 0 ] in sys.argv[ 2: ] ]
	if sys.argv[ 1 ] == 'gaps': # does the beam's shadow go on past the last thing on it, to the post? { key: [ left, middle, right ] } (a mast with one arm and a pole beside it look like a portal in a photo)
		D = json.load( open( '.cache/sig/placed.json' ) ); o = {}
		for k, a, g in structures():
			r = D.get( '%s@%s' % ( k, g[ 'a' ] ) ) if beamy( g ) else None
			if not r or len( g[ 'posts' ] ) != 2 or not g[ 'beam' ] or r[ 'score' ] < 3 or len( r[ 'posts' ] ) != 2: continue
			C, e0, e1 = ends( g ); p, q = r[ 'line' ]; P = Pic( ( p[ 0 ] + q[ 0 ] ) / 2, ( p[ 1 ] + q[ 1 ] ) / 2 ); s = sun( r[ 'fit' ][ 0 ] ); H = r[ 'fit' ][ 1 ]; at = lambda c: ( p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * ( c - e0 ) / ( e1 - e0 ) + s[ 0 ] * H, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * ( c - e0 ) / ( e1 - e0 ) + s[ 1 ] * H )
			l = min( b[ 0 ] - b[ 3 ] / 2 for b in g[ 'beam' ] ) - .5; h = max( b[ 0 ] + b[ 3 ] / 2 for b in g[ 'beam' ] ) + .5; f = lambda u, v: round( float( P.line( at( u ), at( v ), 3 ).max() ), 1 ) if v - u > 1.3 else None
			o[ '%s@%s' % ( k, g[ 'a' ] ) ] = [ f( C[ 0 ] + .4, l ), f( l + .5, h - .5 ), f( h, C[ 1 ] - .4 ) ]
		json.dump( o, open( '.cache/sig/gaps.json', 'w' ) ); print( len( o ) )
