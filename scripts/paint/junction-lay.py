# Lays what junction-zebras.py read (.cache/sig/paint.json) into public/paint: a crossing read again takes the place of the old one there, stop lines and dashed crossings likewise;
# where the photo could not tell (shade, a bus) the old paint stays. What an eye struck out: scripts/paint/junction-paint-no.json { junction: "z0 s1 o2 ..." } (o: an old crossing).
#   python3 scripts/paint/junction-lay.py            (BASE=<git ref> starts from that commit's packs: a second run does not build on the first)
#   python3 scripts/paint/junction-lay.py sheet out.jpg names     the photo with what would be laid and what stays, numbered
import json, math, os, re, subprocess, sys, collections, numpy as np, cv2
sys.path[ :0 ] = [ 'scripts/signals', 'scripts/paint' ]
import importlib; JZ = importlib.import_module( 'junction-zebras' ); H = JZ.H
R = json.load( open( '.cache/sig/paint.json' ) ); J = JZ.junctions(); NO = json.load( open( 'scripts/paint/junction-paint-no.json' ) ) if os.path.exists( 'scripts/paint/junction-paint-no.json' ) else {}
BASE = os.environ.get( 'BASE' ); packs = {}
def pack( E, N ):
	f = 'public/paint/q_%d_%d.json' % ( E // 1000, N // 1000 )
	if f not in packs:
		if BASE: q = subprocess.run( [ 'git', 'show', BASE + ':' + f ], capture_output = True ); t = q.stdout.decode() if q.returncode == 0 else '{}'
		else: t = open( f ).read() if os.path.exists( f ) else '{}'
		packs[ f ] = json.loads( t )
	return packs[ f ]
def chunk( x, z, make = False ):
	E, N = x + 542000, 6589000 - z; d = pack( int( E ), int( N ) ); k = '%d_%d' % ( E // 250 * 250, N // 250 * 250 )
	return d.setdefault( k, dict( l = [], q = [], a = [] ) ) if make else d.get( k )
def around( x, z, r ): # every chunk whose paint can lie within r
	o = {}
	for dx in ( -r - 20, 0, r + 20 ):
		for dz in ( -r - 20, 0, r + 20 ): c = chunk( x + dx, z + dz ); o[ id( c ) ] = c
	return [ c for c in o.values() if c ]
class Quad:
	def __init__( s, c, q ):
		s.c, s.q = c, q; p = [ v / 100 for v in q[ :8 ] ]; s.m = ( sum( p[ ::2 ] ) / 4, sum( p[ 1::2 ] ) / 4 ); a, b = ( p[ 2 ] - p[ 0 ], p[ 3 ] - p[ 1 ] ), ( p[ 4 ] - p[ 2 ], p[ 5 ] - p[ 3 ] ); la, lb = math.hypot( *a ), math.hypot( *b ); l = a if la > lb else b; s.L, s.W = max( la, lb ), min( la, lb ); s.u = ( l[ 0 ] / s.L, l[ 1 ] / s.L ) if s.L else ( 1, 0 )
MINE = {} # quads laid in this run: a neighbour's box must not take them for old ones
def old( x, z, r ): # -> crossings [ [ Quad ] ], single bars across a lane [ Quad ]
	Q = [ q for c in around( x, z, r ) for q in ( Quad( c, v ) for v in c.get( 'q', [] ) if id( v ) not in MINE ) if abs( q.m[ 0 ] - x ) < r and abs( q.m[ 1 ] - z ) < r ]; S = [ q for q in Q if .28 <= q.W <= .75 and 1.1 <= q.L <= 7 ]; G = []
	for q in S:
		hit = [ g for g in G if any( abs( q.u[ 0 ] * o.u[ 0 ] + q.u[ 1 ] * o.u[ 1 ] ) > .97 and abs( ( q.m[ 0 ] - o.m[ 0 ] ) * o.u[ 0 ] + ( q.m[ 1 ] - o.m[ 1 ] ) * o.u[ 1 ] ) < 1.2 and .5 < abs( - ( q.m[ 0 ] - o.m[ 0 ] ) * o.u[ 1 ] + ( q.m[ 1 ] - o.m[ 1 ] ) * o.u[ 0 ] ) < 2.3 for o in g ) ]
		for g in hit[ 1: ]: hit[ 0 ].extend( g ); G.remove( g )
		( hit[ 0 ] if hit else ( G.append( [] ) or G[ -1 ] ) ).append( q )
	Z = [ g for g in G if len( g ) >= 3 ]; inz = { id( q ) for g in Z for q in g }
	return Z, [ q for q in Q if id( q ) not in inz and .25 <= q.W <= .75 and 2.2 <= q.L <= 24 ]
def box( o ): # a crossing read: centre, along the walk, along the stripes, half sizes
	u, v = JZ.frame( o ); return o[ 'm' ], u, v, o[ 'n' ] * o[ 'P' ] / 2, o[ 'L' ] / 2
def gbox( g ): u = g[ 0 ].u; w = ( u[ 1 ], - u[ 0 ] ); c = [ sum( q.m[ i ] for q in g ) / len( g ) for i in ( 0, 1 ) ]; T = [ ( q.m[ 0 ] - c[ 0 ] ) * w[ 0 ] + ( q.m[ 1 ] - c[ 1 ] ) * w[ 1 ] for q in g ]; return c, w, ( - w[ 1 ], w[ 0 ] ), ( max( T ) - min( T ) ) / 2 + .5, g[ 0 ].L / 2
def edgebox( t ): r = math.radians( t[ 0 ][ 'h' ] ); a, b = t; m = [ ( a[ 'm' ][ i ] + b[ 'm' ][ i ] ) / 2 for i in ( 0, 1 ) ]; return m, ( math.cos( r ), math.sin( r ) ), ( - math.sin( r ), math.cos( r ) ), a[ 'len' ] / 2, math.dist( a[ 'm' ], b[ 'm' ] ) / 2
def inside( B, p, da = 0, db = 0 ): m, u, v, a, b = B; dx, dz = p[ 0 ] - m[ 0 ], p[ 1 ] - m[ 1 ]; return abs( dx * u[ 0 ] + dz * u[ 1 ] ) < a + da and abs( dx * v[ 0 ] + dz * v[ 1 ] ) < b + db
def cut( l, B ): # a lane line without the piece that lies in a crossing: [ line, ... ]
	p = [ ( l[ i ] / 100, l[ i + 1 ] / 100 ) for i in range( 5, len( l ) - 1, 2 ) ]; m, u, v, a, b = B
	if not any( inside( B, q, 30, 30 ) for q in p ) and len( p ) < 3 and math.dist( p[ 0 ], p[ -1 ] ) < 25: return [ l ]
	loc = lambda q: ( ( q[ 0 ] - m[ 0 ] ) * u[ 0 ] + ( q[ 1 ] - m[ 1 ] ) * u[ 1 ], ( q[ 0 ] - m[ 0 ] ) * v[ 0 ] + ( q[ 1 ] - m[ 1 ] ) * v[ 1 ] ); out = []; cur = [ p[ 0 ] ]; at = 0.; start = 0.; hit = False
	def end():
		if len( cur ) > 1 and sum( math.dist( cur[ i ], cur[ i + 1 ] ) for i in range( len( cur ) - 1 ) ) > .6: out.append( [ l[ 0 ], l[ 1 ], l[ 2 ], round( ( l[ 3 ] + start * 100 ) % l[ 2 ] ) if l[ 2 ] else l[ 3 ], l[ 4 ] ] + [ round( t * 100 ) for q in cur for t in q ] )
	for q, w in zip( p, p[ 1: ] ):
		d = math.dist( q, w ); A, C = loc( q ), loc( w ); t0, t1 = 0., 1.
		for i, h in ( ( 0, a ), ( 1, b ) ):
			D = C[ i ] - A[ i ]
			if abs( D ) < 1e-9: t0, t1 = ( t0, t1 ) if abs( A[ i ] ) < h else ( 1., 0. ); continue
			r0, r1 = sorted( ( ( - h - A[ i ] ) / D, ( h - A[ i ] ) / D ) ); t0, t1 = max( t0, r0 ), min( t1, r1 )
		if t1 > t0 and ( t1 - t0 ) * d > .05:
			hit = True; f = lambda t: ( q[ 0 ] + ( w[ 0 ] - q[ 0 ] ) * t, q[ 1 ] + ( w[ 1 ] - q[ 1 ] ) * t )
			if t0 > 1e-6: cur.append( f( t0 ) )
			end(); cur = [ f( t1 ) ]; start = at + t1 * d
			if t1 < 1 - 1e-6: cur.append( w )
		else: cur.append( w )
		at += d
	end(); return out if hit else [ l ]
PM = {}
def photo( x, z ):
	k = ( x, z )
	if k not in PM: PM.clear(); p, im = JZ.paintmap( x, z ); PM[ k ] = p, im.astype( np.float32 ).mean( 2 )
	return PM[ k ]
def bareroad( x, z, g ): # an old crossing where the photo shows clean asphalt: no stripes, no car, no deep shade
	p, g_ = photo( x, z ); q0 = g[ 0 ]; u = q0.u; h = math.degrees( math.atan2( - u[ 0 ], u[ 1 ] ) ); c = [ sum( q.m[ i ] for q in g ) / len( g ) for i in ( 0, 1 ) ]; r = math.radians( h ); T = sorted( ( q.m[ 0 ] - c[ 0 ] ) * math.cos( r ) + ( q.m[ 1 ] - c[ 1 ] ) * math.sin( r ) for q in g ); lx, ly = int( ( T[ -1 ] - T[ 0 ] ) * 5 + 8 ), 40; U, V = ( c[ 0 ] - x + H ) * 10, ( c[ 1 ] - z + H ) * 10
	if not ( 50 < U < JZ.S - 50 and 50 < V < JZ.S - 50 ): return False
	A = JZ.patch( p, U, V, h, lx, ly ); G = JZ.patch( g_, U, V, h, lx, ly ); xs = np.arange( 2 * lx + 1 ); best = 0
	for y in range( 0, 2 * ly - 13, 5 ):
		col = A[ y:y + 14 ].mean( 0 ); best = max( [ best ] + [ abs( ( ( col - col.mean() ) * np.exp( -2j * np.pi * xs / P ) ).mean() ) * 2 for P in ( 8.8, 9.4, 10, 10.6, 11.3, 12 ) ] )
	return best < .027 and np.percentile( G, 50 ) > 85 and np.mean( np.abs( A ) > .1 ) < .12 # (worn paint still gives .03)
def along( x, z ): # the ways here: [ x, z, heading mod 180 ] every 3 m
	import citydata as C; o = []
	for _, _, d in C.chunks( box = ( 542000 + x - H - 30, 6589000 - z - H - 30, 542000 + x + H + 30, 6589000 - z + H + 30 ) ):
		for w in d.get( 'w', [] ):
			if w[ 1 ] < 4: continue
			q = w[ 7 ]
			for i in range( 0, len( q ) - 3, 2 ):
				a, b = q[ i:i + 2 ], q[ i + 2:i + 4 ]; L = math.dist( a, b ); h = math.degrees( math.atan2( b[ 1 ] - a[ 1 ], b[ 0 ] - a[ 0 ] ) ) % 180; o += [ ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, h ) for t in np.arange( 0, 1, 3 / max( L, 3 ) ) ]
	return np.array( o or [ ( 1e9, 1e9, 0 ) ] )
def across( W, q ): # a line across the road it lies on (the nearest way's), not along it
	d = np.hypot( W[ :, 0 ] - q[ 'm' ][ 0 ], W[ :, 1 ] - q[ 'm' ][ 1 ] ); i = int( d.argmin() ); return d[ i ] > 14 or abs( ( W[ i, 2 ] - q[ 'h' ] + 90 ) % 180 - 90 ) > 48
def squares( x, z, q ): # is this bar of the old plan a row of short dashes in the photo (the edge of a crossing for bicycles)? -> its period in cm, or 0
	U, V = ( q.m[ 0 ] - x + H ) * 10, ( q.m[ 1 ] - z + H ) * 10; lx = int( q.L * 5 ) - 2
	if not ( 30 < U < JZ.S - 30 and 30 < V < JZ.S - 30 ) or lx < 12: return 0
	xs = np.arange( 2 * lx + 1 ); best = ( 0, 0 ); h = math.degrees( math.atan2( q.u[ 1 ], q.u[ 0 ] ) )
	for e in ( -3, -1.5, 0, 1.5, 3 ):
		A = cv2.blur( np.clip( JZ.patch( photo( x, z )[ 0 ], U, V, h + e, lx, 9 ), -.1, .3 ), ( 1, 4 ) )[ 2:-2 ]; hi = np.percentile( A, 88, axis = 1 ) + .02
		for P in np.arange( 6.4, 13.6, .3 ): a = abs( ( ( A - A.mean( 1, keepdims = True ) ) * np.exp( -2j * np.pi * xs / P ) ).mean( 1 ) ) * 2; k = int( ( a / hi * ( hi > .07 ) ).argmax() ); best = max( best, ( float( a[ k ] / hi[ k ] * ( hi[ k ] > .07 ) ), P ) )
	return round( best[ 1 ] * 10 ) if best[ 0 ] > .4 else 0
def plan( n ): # -> what goes down, which old goes
	r = R[ n ]; no = set( NO.get( n, '' ).split() ); no |= { k[ 0 ] + str( i ) for k in no if k[ -1 ] == '*' for i in range( 20 ) }; x, z = J[ n ][ 'c' ]; Zo, So = old( x, z, H ); new = [ ( 'z%d' % i, o ) for i, o in enumerate( r[ 'z' ] ) ]; st = [ ( 's%d' % i, q ) for i, q in enumerate( r[ 's' ] ) ]; ed = [ ( 'd%d' % i, t ) for i, t in enumerate( r[ 'd' ] ) ]; keep = lambda L: [ t for t in L if t[ 0 ] not in no ]
	W = along( x, z ); st = [ t for t in st if across( W, t[ 1 ] ) ]; ed = [ t for t in ed if across( W, t[ 1 ][ 0 ] ) ]
	new, st, ed = keep( new ), keep( st ), keep( ed ); B = [ box( o ) for _, o in new ] + [ edgebox( t ) for _, t in ed ]; gone, left = [], []
	for i, g in enumerate( Zo ): # an old crossing goes when a new one lies on it or beside it, the same way across
		c = [ sum( q.m[ k ] for q in g ) / len( g ) for k in ( 0, 1 ) ]; hit = False
		for b in B:
			if abs( b[ 2 ][ 0 ] * g[ 0 ].u[ 0 ] + b[ 2 ][ 1 ] * g[ 0 ].u[ 1 ] ) < .8: hit |= sum( inside( b, q.m, .3, 1 ) for q in g ) > .3 * len( g ); continue
			hit |= sum( inside( b, q.m, 1.2, 4.2 ) for q in g ) >= .4 * len( g )
		if not hit and 'o%d' % i not in no:
			q0 = g[ 0 ]; k = [ ( q.m[ 0 ] - c[ 0 ] ) * q0.u[ 1 ] - ( q.m[ 1 ] - c[ 1 ] ) * q0.u[ 0 ] for q in g ]; hh = math.degrees( math.atan2( - q0.u[ 0 ], q0.u[ 1 ] ) ); t = JZ.dashed( photo( x, z )[ 0 ], x, z, c, hh, max( k ) - min( k ) + 1 )
			if t and 'e%d' % i not in no: ed.append( ( 'e%d' % i, t ) ); B.append( edgebox( t ) ); hit = True
		hit = hit or bareroad( x, z, g )
		( gone if hit or 'o%d' % i in no else left ).append( ( 'o%d' % i, g ) )
	# two that lie over each other: the longer one stays
	new.sort( key = lambda t: - t[ 1 ][ 'n' ] * t[ 1 ][ 'L' ] ); ok = []
	for t in new:
		c = [ q[ k ] for q in [ [ sum( p[ i ] for p in Q ) / 4 for i in ( 0, 1 ) ] for Q in JZ.stripes( t[ 1 ] ) ] for k in ( 0, 1 ) ]; c = list( zip( c[ ::2 ], c[ 1::2 ] ) )
		if any( sum( inside( box( o ), q, -.2, -.3 ) for q in c ) > 1 for _, o in ok ): continue
		over = [ g for g in left if sum( inside( box( t[ 1 ] ), q.m, .2, -.2 ) for q in g[ 1 ] ) > 0 ]
		if any( len( g[ 1 ] ) > 1.6 * t[ 1 ][ 'n' ] for g in over ): continue
		for g in over: left.remove( g ); gone.append( g )
		ok.append( t )
	new = ok; B = [ box( o ) for _, o in new ] + [ edgebox( t ) for _, t in ed ]
	M = JZ.bare( x, z ); k = 0
	for b in B + [ gbox( g ) for _, g in left ]: # the stop lines before every crossing that no light of ours named
		for q in JZ.before( photo( x, z )[ 0 ], x, z, b, M ):
			k += 1; t = math.radians( q[ 'h' ] ); u = ( math.cos( t ), math.sin( t ) )
			if 't%d' % k in no or not across( W, q ) or any( math.dist( q[ 'm' ], o[ 'm' ] ) < 2 + min( q[ 'len' ], o[ 'len' ] ) / 2 and abs( - ( q[ 'm' ][ 0 ] - o[ 'm' ][ 0 ] ) * u[ 1 ] + ( q[ 'm' ][ 1 ] - o[ 'm' ][ 1 ] ) * u[ 0 ] ) < 4 for _, o in st ) or any( inside( c, q[ 'm' ], .5, .8 ) for c in B ): continue
			if math.dist( b[ 0 ], ( x, z ) ) > 10 and math.dist( q[ 'm' ], ( x, z ) ) < math.dist( b[ 0 ], ( x, z ) ) + .5: continue # (inside the junction nobody stops)
			g_ = JZ.patch( photo( x, z )[ 1 ], ( q[ 'm' ][ 0 ] - x + H ) * 10, ( q[ 'm' ][ 1 ] - z + H ) * 10, q[ 'h' ], int( q[ 'len' ] * 5 ) - 3, 12 ); bar, side = g_[ 11:14 ], np.concatenate( [ g_[ :5 ], g_[ -5: ] ] ); lo = np.median( side )
			if np.median( bar ) - lo < ( 20 if lo > 80 else 10 ) or side.std() > .45 * ( np.median( bar ) - lo ) + 4: continue # (lighter than the asphalt on both sides, and that is even: no branches, no car)
			st.append( ( 't%d' % k, q ) )
	bars = []
	for q in So:
		for _, s in st:
			t = math.radians( s[ 'h' ] ); u = ( math.cos( t ), math.sin( t ) )
			if abs( u[ 0 ] * q.u[ 0 ] + u[ 1 ] * q.u[ 1 ] ) > .9 and inside( ( s[ 'm' ], u, ( - u[ 1 ], u[ 0 ] ), s[ 'len' ] / 2, .2 ), q.m, .8, 6 ): bars.append( q ); break
		else:
			if any( inside( b, q.m, -.3, 0 ) for b in B ) or any( inside( edgebox( t ), q.m, .5, .9 ) for _, t in ed ): bars.append( q ) # (a bar in a crossing, or the old plan's bar under a row of dashes)
	gone_ = { id( q ) for q in bars }; sq = [ ( q, P ) for q in So if id( q ) not in gone_ for P in [ squares( x, z, q ) ] if P ]; bars += [ q for q, _ in sq ]
	return new, st, ed, gone, left, bars, B, sq
def arrows( N ): # an arrow in the lane says what the board over that lane says (boards were read off street photos, most arrows off the map's turn:lanes)
	val = lambda t: sum( { 'L': 1, 'S': 2, 'R': 4, 'U': 1 }[ c ] for c in set( t ) )
	for j in J.values():
		for g in j[ 'gantries' ]:
			if not g.get( 'beam' ) or g.get( 'guess' ): continue
			q = [ p[ :2 ] for p in g[ 'posts' ] ] + ( [ g[ 'arm' ] ] if g.get( 'arm' ) else [] ); h = math.radians( g[ 'h' ] ); d, r = ( math.sin( h ), - math.cos( h ) ), ( math.cos( h ), math.sin( h ) )
			for b in g[ 'beam' ]:
				T = b[ 1 ].rstrip( 'cj' )
				if not re.fullmatch( r'[LSRU|]+', T ): continue
				T = T.split( '|' ); i = min( int( b[ 0 ] ), len( q ) - 2 ); p = [ q[ i ][ k ] + ( q[ i + 1 ][ k ] - q[ i ][ k ] ) * ( b[ 0 ] - i ) for k in ( 0, 1 ) ]
				for n, t in enumerate( T ):
					o = ( n - ( len( T ) - 1 ) / 2 ) * 3.4; m = ( p[ 0 ] + r[ 0 ] * o, p[ 1 ] + r[ 1 ] * o )
					for c in around( *m, 60 ):
						a = c.get( 'a', [] )
						for k in range( 0, len( a ), 4 ):
							dx, dz, y = a[ k ] / 100 - m[ 0 ], a[ k + 1 ] / 100 - m[ 1 ], a[ k + 2 ] / 1000; al = - dx * d[ 0 ] - dz * d[ 1 ]; ac = dx * r[ 0 ] + dz * r[ 1 ]
							if 1 < al < 60 and abs( ac ) < 1.2 and math.sin( y ) * d[ 0 ] + math.cos( y ) * d[ 1 ] > .9: N[ 'arrows as the board' ] += a[ k + 3 ] == val( t ); N[ 'arrows put right' ] += a[ k + 3 ] != val( t ); a[ k + 3 ] = val( t )
def stuck( L ): # the game walked a dashed line by `t += what is left of the period`: 1e-17 left and it stood still for ever. roads.js is mended; an open tab with the old script is not
	on, per, ph = L[ 1 ] / 100, L[ 2 ] / 100, L[ 3 ] / 100; p = [ ( L[ i ] / 100, L[ i + 1 ] / 100 ) for i in range( 5, len( L ) - 1, 2 ) ]; s = 0.
	for a, b in zip( p, p[ 1: ] ):
		n = math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); t = 0.
		while n >= 1e-4 and t < n - 1e-6:
			m = ( ( s + t + ph ) % per + per ) % per; u = min( n, t + ( on - m if m < on - 1e-6 else per - m ) )
			if u <= t: return True
			t = u
		s += n
	return False
def free( l ): # changes l until the old walk gets through; a long row of short dashes never does whole, so it is cut in two at the end of a period -> the pieces that came off
	on, per = l[ 1 ], l[ 2 ]
	for e in ( 0, 1, -1, 2, -2, 3, -3 ):
		for h in ( 0, 1, -1, 2, -2 ):
			for f in range( 12 ):
				l[ 1:4 ] = [ on + h, per + e, f ]
				if not stuck( l ): return []
	l[ 1:4 ] = [ on, per, 0 ]; assert len( l ) == 9, l; ax, az, bx, bz = l[ 5: ]; n = math.hypot( bx - ax, bz - az ); k = max( 1, round( n / per / 2 ) ) * per / n; assert k < 1, l
	b = l[ :5 ] + [ round( ax + ( bx - ax ) * k ), round( az + ( bz - az ) * k ), bx, bz ]; l[ 7: ] = b[ 5:7 ]
	return [ b ] + ( free( l ) if stuck( l ) else [] ) + ( free( b ) if stuck( b ) else [] )
def put( c, q ): c[ 'q' ].append( q ); MINE[ id( q ) ] = q
def lay():
	N = collections.Counter(); done = []; every = []
	for n in sorted( R ):
		if n not in J: continue
		x, z = J[ n ][ 'c' ]; new, st, ed, gone, left, bars, B, sq = plan( n ); drop = { id( q.q ) for _, g in gone for q in g } | { id( q.q ) for q in bars }; M = JZ.bare( x, z ); on = lambda p: M[ int( np.clip( ( p[ 1 ] - z + H ) * 10, 0, JZ.S - 1 ) ), int( np.clip( ( p[ 0 ] - x + H ) * 10, 0, JZ.S - 1 ) ) ] > 0
		for c in around( x, z, H ): N[ 'old quads gone' ] += sum( id( q ) in drop for q in c.get( 'q', [] ) ); c[ 'q' ] = [ q for q in c.get( 'q', [] ) if id( q ) not in drop ]
		twice = lambda k, m, d: any( a == k and math.dist( m, b ) < d for a, b in done ) # (two junctions' boxes overlap)
		for _, o in new:
			if twice( 'z', o[ 'm' ], 1.6 if o[ 'L' ] < 1.9 else 3 ): continue
			done.append( ( 'z', o[ 'm' ] ) ); N[ 'zebras' ] += 1; every.append( box( o ) )
			for q in JZ.stripes( dict( o, off = () ) ):
				if on( [ sum( p[ i ] for p in q ) / 4 for i in ( 0, 1 ) ] ): put( chunk( *q[ 0 ], True ), [ round( v * 100 ) for p in q for v in p ] ); N[ 'stripes' ] += 1
		for _, s in st:
			if twice( 's', s[ 'm' ], 2 ): continue
			done.append( ( 's', s[ 'm' ] ) ); t = math.radians( s[ 'h' ] ); u = ( math.cos( t ), math.sin( t ) ); a, w = s[ 'len' ] / 2, min( .5, max( .3, s[ 'w' ] ) ) / 2; put( chunk( *s[ 'm' ], True ), [ round( v * 100 ) for i, k in ( ( a, w ), ( a, - w ), ( - a, - w ), ( - a, w ) ) for v in ( s[ 'm' ][ 0 ] + u[ 0 ] * i - u[ 1 ] * k, s[ 'm' ][ 1 ] + u[ 1 ] * i + u[ 0 ] * k ) ] ); N[ 'stop lines' ] += 1
		for q, P in sq:
			P = round( P / 5 ) * 5; a = q.L / 2 - .1; chunk( *q.m, True ).setdefault( 'e_', [] ).append( [ 40, round( P * .5 ), P, 0, 0 ] + [ round( ( q.m[ k ] + s * a * q.u[ k ] ) * 100 ) for s in ( -1, 1 ) for k in ( 0, 1 ) ] ); N[ 'bars that are rows of dashes' ] += 1
		for _, t in ed:
			if twice( 'd', t[ 0 ][ 'm' ], 2 ): continue
			N[ 'dashed crossings' ] += 1; every.append( edgebox( t ) )
			for q in t:
				done.append( ( 'd', q[ 'm' ] ) ); r = math.radians( q[ 'h' ] ); u = ( math.cos( r ), math.sin( r ) ); P = round( q[ 'dash' ] * 20 ) * 5; a = round( q[ 'len' ] / 2 * 100 / P ) * P / 100 - .1; chunk( *q[ 'm' ], True ).setdefault( 'e_', [] ).append( [ 40, round( P * .62 ), P, 0, 0 ] + [ round( ( q[ 'm' ][ k ] + s * a * u[ k ] ) * 100 ) for s in ( -1, 1 ) for k in ( 0, 1 ) ] )
	for B in every: # lane lines and arrows leave a crossing free
		for c in around( *B[ 0 ], max( B[ 3 ], B[ 4 ] ) + 5 ):
			out = []
			for l in c.get( 'l', [] ): k = cut( l, B ); N[ 'lines cut' ] += k != [ l ]; out += k
			c[ 'l' ] = out; a = c.get( 'a', [] ); keep = [ i for i in range( 0, len( a ), 4 ) if not inside( B, ( a[ i ] / 100, a[ i + 1 ] / 100 ), .3, 1.8 ) ]; N[ 'arrows gone' ] += len( a ) // 4 - len( keep )
			if len( keep ) * 4 < len( a ): c[ 'a' ] = [ v for i in keep for v in a[ i:i + 4 ] ]
	for d in packs.values():
		for c in d.values():
			if 'e_' in c: c[ 'l' ] = c.get( 'l', [] ) + c.pop( 'e_' )
	for d in packs.values():
		for c in d.values():
			more = []
			for l in c.get( 'l', [] ):
				if l[ 2 ]:
					if stuck( l ): N[ 'dashes moved by a centimetre' ] += 1; more += free( l )
			if more: c[ 'l' ] += more
	arrows( N ); print( dict( N ) )
	if not os.environ.get( 'DRY' ):
		for f, d in packs.items():
			if d: open( f, 'w' ).write( json.dumps( d, separators = ( ',', ':' ) ) )
def sheet( out, names ):
	T = []; K = 37
	for n in names:
		x, z = J[ n ][ 'c' ]; im = JZ.Sh.ortho( x, z, H ); new, st, ed, gone, left, bars, B, sq = plan( n ); f = lambda p: ( int( ( p[ 0 ] - x + H ) * 10 ), int( ( p[ 1 ] - z + H ) * 10 ) ); lab = lambda t, p, c: ( cv2.putText( im, t, ( f( p )[ 0 ] + 6, f( p )[ 1 ] + 6 ), 0, .8, ( 0, 0, 0 ), 5 ), cv2.putText( im, t, ( f( p )[ 0 ] + 6, f( p )[ 1 ] + 6 ), 0, .8, c, 2 ) ); T_ = []
		for t, o in new: [ cv2.fillPoly( im, [ np.int32( [ f( p ) for p in q ] ) ], ( 255, 0, 255 ) ) for q in JZ.stripes( o ) ]; T_.append( ( t, o[ 'm' ], ( 255, 170, 255 ) ) )
		for t, g in left: [ cv2.fillPoly( im, [ np.int32( [ f( ( q.q[ i ] / 100, q.q[ i + 1 ] / 100 ) ) for i in ( 0, 2, 4, 6 ) ] ) ], ( 255, 255, 0 ) ) for q in g ]; T_.append( ( t, g[ 0 ].m, ( 255, 255, 0 ) ) )
		for q, c, w in [ ( dict( m = q.m, h = math.degrees( math.atan2( q.u[ 1 ], q.u[ 0 ] ) ), len = q.L ), ( 0, 200, 255 ), 3 ) for q, _ in sq ] + [ ( s, ( 0, 230, 0 ), 5 ) for _, s in st ] + [ ( e, ( 0, 160, 255 ), 4 ) for _, t in ed for e in t ]: r = math.radians( q[ 'h' ] ); k = q[ 'len' ] / 2; cv2.line( im, f( ( q[ 'm' ][ 0 ] - k * math.cos( r ), q[ 'm' ][ 1 ] - k * math.sin( r ) ) ), f( ( q[ 'm' ][ 0 ] + k * math.cos( r ), q[ 'm' ][ 1 ] + k * math.sin( r ) ) ), c, w )
		T_ += [ ( t, s[ 'm' ], ( 120, 255, 120 ) ) for t, s in st ] + [ ( t, e[ 0 ][ 'm' ], ( 90, 200, 255 ) ) for t, e in ed ]
		for t in T_: lab( *t )
		a = ( H - K ) * 10; im = cv2.resize( im[ a:-a, a:-a ], ( 520, 520 ), interpolation = cv2.INTER_AREA ); cv2.rectangle( im, ( 0, 0 ), ( 62, 24 ), ( 0, 0, 0 ), -1 ); cv2.putText( im, n, ( 4, 18 ), 0, .65, ( 255, 255, 255 ), 2 ); cv2.rectangle( im, ( 0, 0 ), ( 519, 519 ), ( 0, 0, 0 ), 1 ); T.append( im )
	while len( T ) % 4: T.append( T[ 0 ] * 0 )
	cv2.imwrite( out, np.vstack( [ np.hstack( T[ i:i + 4 ] ) for i in range( 0, len( T ), 4 ) ] ), [ 1, 82 ] )
if __name__ == '__main__':
	if sys.argv[ 1: ] and sys.argv[ 1 ] == 'sheet': sheet( sys.argv[ 2 ], sys.argv[ 3: ] )
	else: lay()
