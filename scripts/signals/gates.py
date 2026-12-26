# Where a car passes a red light (26 Dec 2026): one gate before every approach of the photo-built junctions, on its stop line. Run after city.py and after new road paint.
#   python3 scripts/signals/gates.py [-v]      -> public/signals/gates.json, read by src/rules-road.js; checked by scripts/road-rules-test.mjs
# An approach = the heads for cars that look one way (within 20 deg) over one carriageway. Its gate lies on the painted stop line nearest before or at its first post
# (public/paint `q`), else a metre before that post if the post stands on this side of the junction; an approach with neither is left out and counted.
# Across the road the gate runs over the lanes of that direction (the game's own ways): a whole one-way carriageway, the right half of a two-way street.
# [ x0, z0, x1, z1, heading deg, [ green start, end ] of the round light, of the left arrow or 0, of the right arrow or 0 ]   (parts of CYCLE, signals-rules.js phases)
import json, math, glob, sys, collections
sys.path.insert( 0, 'scripts/paint' ); import citydata as C
V = '-v' in sys.argv
city = json.load( open( 'public/signals/city.json' ) ); hand = json.load( open( 'src/signals-data.json' ) )
J = [ dict( v, name = k ) for k, v in hand.items() ] + [ j for c in city[ 'cells' ] for j in c[ 'j' ] ]
def phases( j ):
	tot = sum( s[ 1 ] for s in j[ 'stages' ] ); P = {}; t = 0
	for gs, sec in j[ 'stages' ]:
		for g in gs: P[ g ] = [ P[ g ][ 0 ] if g in P else t / tot, ( t + sec ) / tot ]
		t += sec
	return P
# the painted stop lines: quads 0.25..0.65 m wide and 2 m or longer: middle, half length, unit along
BARS = collections.defaultdict( list )
for f in glob.glob( 'public/paint/q_*.json' ):
	for ch in json.load( open( f ) ).values():
		for q in ch.get( 'q', [] ):
			p = [ ( q[ i ] / 100, q[ i + 1 ] / 100 ) for i in range( 0, 8, 2 ) ]; a = math.dist( p[ 0 ], p[ 1 ] ); b = math.dist( p[ 1 ], p[ 2 ] )
			if a < b: p = p[ 1: ] + p[ :1 ]; a, b = b, a
			if not ( 2 <= a and .22 <= b <= .7 ): continue
			m = ( sum( v[ 0 ] for v in p ) / 4, sum( v[ 1 ] for v in p ) / 4 ); BARS[ int( m[ 0 ] // 50 ), int( m[ 1 ] // 50 ) ].append( ( m, a / 2, ( ( p[ 1 ][ 0 ] - p[ 0 ][ 0 ] ) / a, ( p[ 1 ][ 1 ] - p[ 0 ][ 1 ] ) / a ) ) )
WAYS = collections.defaultdict( list ) # (the chunks' own pieces: two map builds share way numbers, C.ways() would join strangers)
for _, _, ch in C.chunks():
	for w in ch.get( 'w', [] ):
		if w[ 0 ] > 3 or w[ 10 ]: continue
		f = w[ 7 ]
		for i in range( 0, len( f ) - 3, 2 ):
			a, b = f[ i:i + 2 ], f[ i + 2:i + 4 ]; l = math.dist( a, b )
			if l < .05: continue
			s = ( *a, *b, w[ 1 ], w[ 3 ], ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 1 ] - a[ 1 ] ) / l, w[ 0 ] )
			for k in { ( int( ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t / 8 ) // 50 ), int( ( a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t / 8 ) // 50 ) ) for t in range( 9 ) }: WAYS[ k ].append( s )
def near( D, x, z, n = 1 ): return [ v for i in range( -n, n + 1 ) for k in range( -n, n + 1 ) for v in D.get( ( int( x // 50 ) + i, int( z // 50 ) + k ), () ) ]
diff = lambda a, b: abs( ( a - b + 180 ) % 360 - 180 )
out = []; why = collections.Counter(); left = []
for j in J:
	P = phases( j ); H = []; free = []
	for g in j[ 'gantries' ]:
		L = [ b[ 1 ] for b in g.get( 'beam', [] ) ] + [ i for o in g.get( 'on', [] ) for i in o[ 2 ] ]; L = { i.split( ':' )[ 1 ]: i.split( ':' )[ 2 ] for i in L if i.startswith( 'sig:' ) }
		q = [ p[ :2 ] for p in g[ 'posts' ] ] + ( [ g[ 'arm' ] ] if g.get( 'arm' ) else [] )
		if L: H.append( dict( h = g[ 'h' ], q = q, L = L ) )
		elif len( q ) > 1 or g.get( 'on' ): free.append( ( g[ 'h' ], q ) ) # (boards without a light: a slip lane that only gives way)
	while H:
		s = H.pop( 0 ); mine = [ s ]; r = math.radians( s[ 'h' ] ); d = ( math.sin( r ), - math.cos( r ) ); e = ( math.cos( r ), math.sin( r ) )
		al = lambda p: p[ 0 ] * d[ 0 ] + p[ 1 ] * d[ 1 ]; ac = lambda p: p[ 0 ] * e[ 0 ] + p[ 1 ] * e[ 1 ]
		for g in list( H ):
			if diff( g[ 'h' ], s[ 'h' ] ) < 20: mine.append( g ); H.remove( g )
		A = [ al( p ) for g in mine for p in g[ 'q' ] ]; first = min( A ); near_ = [ g for g in mine if min( al( p ) for p in g[ 'q' ] ) < first + 9 ]
		K = [ ac( p ) for g in near_ for p in g[ 'q' ] ]; lo, hi = min( K ), max( K ); mid = ( lo + hi ) / 2; at = lambda a, c: ( d[ 0 ] * a + e[ 0 ] * c, d[ 1 ] * a + e[ 1 ] * c )
		# the lanes of this direction across the gate at `a`: a post stands beside its carriageway (right, sometimes left, or in between)
		def lanes( a ):
			R = []
			for x0, z0, x1, z1, wd, ow, ux, uz, kind in near( WAYS, *at( a, mid ) ):
				c = ux * d[ 0 ] + uz * d[ 1 ]
				if abs( c ) < .82 or ow and c < 0: continue
				a0, a1 = al( ( x0, z0 ) ), al( ( x1, z1 ) )
				if not min( a0, a1 ) - .3 <= a <= max( a0, a1 ) + .3: continue
				t = ( a - a0 ) / ( a1 - a0 ); m = ac( ( x0 + ( x1 - x0 ) * t, z0 + ( z1 - z0 ) * t ) )
				u, v = ( m - wd / 2, m + wd / 2 ) if ow else ( m + .3, m + wd / 2 )
				if v < lo - 6.5 or u > hi + 6.5: continue
				if len( K ) == 1 and not ( u - 6.5 < lo < v + 6.5 ): continue
				f = [ [ ac( p ) for p in q ] for h, q in free if diff( h, s[ 'h' ] ) < 45 and min( abs( al( p ) - a ) for p in q ) < 25 ]; w = ( u + v ) / 2
				if any( min( q ) - 2 < w < max( q ) + 2 for q in f ) and not lo - 1 < w < hi + 1: continue
				R.append( ( u, v, kind ) )
			return R
		best = None
		for m, hl, u in near( BARS, *at( first, mid ) ):
			if abs( u[ 0 ] * d[ 0 ] + u[ 1 ] * d[ 1 ] ) > .42: continue
			a, c = al( m ), ac( m )
			if not first - 42 < a < first + 8 or c + hl < lo - 6 or c - hl > hi + 6: continue
			if not any( v[ 0 ] - 1.5 < c < v[ 1 ] + 1.5 for v in lanes( a ) ): continue
			if best is None or a > best: best = a # (the last one before the lights)
		c0 = al( j.get( 'c', [ sum( p[ k ] for g in mine for p in g[ 'q' ] ) / len( A ) for k in ( 0, 1 ) ] ) )
		if best is not None: a = best - .1; src = 'line'
		elif first < c0 + 3: a = first - 1; src = 'post'
		else: # only the heads behind the junction were read: back over the streets it crosses, to where they end
			def crossed( a ):
				for x0, z0, x1, z1, wd, ow, ux, uz, kind in near( WAYS, *at( a, mid ) ):
					if kind > 2 or abs( ux * d[ 0 ] + uz * d[ 1 ] ) > .7: continue
					x, z = at( a, mid ); t = max( 0, min( 1, ( ( x - x0 ) * ( x1 - x0 ) + ( z - z0 ) * ( z1 - z0 ) ) / ( ( x1 - x0 ) ** 2 + ( z1 - z0 ) ** 2 ) ) )
					if math.dist( ( x, z ), ( x0 + ( x1 - x0 ) * t, z0 + ( z1 - z0 ) * t ) ) < wd / 2 + 1: return True
			X = [ crossed( first - .5 * i ) for i in range( 110 ) ]; i = next( ( i for i in range( 100 ) if any( X[ :i ] ) and not any( X[ i:i + 10 ] ) ), None )
			a = first - .5 * i - 2 if i else first - 1; src = 'behind' if i else 'post'
		R = lanes( a )
		if not R: why[ 'no lanes' ] += 1; left.append( ( j[ 'name' ], s[ 'h' ], [ round( v ) for v in s[ 'q' ][ 0 ] ] ) ); continue
		L = {}
		for g in mine: # the nearest heads say it, those behind the junction only what the near ones do not
			for k, v in g[ 'L' ].items():
				if g in near_ or k not in L: L[ k ] = v
		if 'o' not in L and 'oL' not in L: why[ 'arrow only' ] += 1; continue
		if any( q[ 2 ] < 3 for q in R ): R = [ q for q in R if q[ 2 ] < 3 ] # (a yard lane beside the street has no light of its own)
		gr = lambda k: [ round( w, 4 ) for w in P[ L[ k ] ] ] if k in L else 0
		I = []
		for u, v, _ in sorted( R ): # carriageways side by side are one, apart they are two gates
			if I and u < I[ -1 ][ 1 ] + 1: I[ -1 ][ 1 ] = max( v, I[ -1 ][ 1 ] )
			else: I.append( [ u, v ] )
		for p, q in [ ( at( a, u ), at( a, v ) ) for u, v in I ]: out.append( [ round( p[ 0 ], 1 ), round( p[ 1 ], 1 ), round( q[ 0 ], 1 ), round( q[ 1 ], 1 ), round( s[ 'h' ] % 360, 1 ), gr( 'o' ) or gr( 'oL' ), gr( 'oL' ), gr( 'oR' ) ] )
		why[ src ] += 1
W = [ math.dist( g[ :2 ], g[ 2:4 ] ) for g in out ]
json.dump( dict( gates = out ), open( 'public/signals/gates.json', 'w' ), separators = ( ',', ':' ) )
print( len( J ), 'junctions', len( out ), 'gates', dict( why ), 'width', [ round( sorted( W )[ int( k * ( len( W ) - 1 ) ) ], 1 ) for k in ( 0, .1, .5, .9, 1 ) ] )
if V: print( *left, sep = '\n' )
