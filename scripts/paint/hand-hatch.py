# Hatched medians by hand (Kaardipatrull mxlvsvkc, 16 Dec 2026).
#
# The packs have no hatched area: plan-paint.py reads the band's two edges (and sometimes its stripes) off the photo as lane
# lines, mostly dashed, so a 1.4 m hatched median between two carriageways came out as one more lane (Mustamäe, Sõpruse pst
# north of the Tammsaare tee junction: "the lanes do not match the real road"). A list checked on the photo:
#   scripts/paint/hand-hatch.json: [ { "a": [ x, z ], "b": [ x, z ], "w": m, "per": m, "skew": m, "mark": id, "why": text }, ... ]
#   python3 scripts/paint/hand-hatch.py            (DRY=1 only prints)
# a -> b is the band's centre line (game x, z), w its width between the edge lines. Every pack line piece lying in the band
# (within w / 2 + 0.45 m of the centre line, between its ends) is cut out (a remainder of 6 m+ stays and keeps its dash phase), and
# the band is drawn: two solid edge lines (12 cm, flag 64 = drawn by this script) and a stripe quad every `per` m, 0.5 m
# thick, its left end (left of a -> b) `skew` m further along than its right end. New paint goes into the 250 m chunk it lies
# in (edge lines cut at chunk borders). A second run gives the same packs. A rebuilt sheet needs the list run again.
import json, math, os

DRY = os.environ.get( 'DRY' )
LIST = json.load( open( 'scripts/paint/hand-hatch.json' ) )
HAND = 64

def key_of( x, z ):
	E, N = x + 542000, 6589000 - z
	return f'public/paint/q_{math.floor( E / 1000 )}_{math.floor( N / 1000 )}.json', f'{math.floor( E / 250 ) * 250}_{math.floor( N / 250 ) * 250}'

def chunk_box( key ):
	e, n = map( int, key.split( '_' ) )
	return e - 542000, 6589000 - n - 250, e + 250 - 542000, 6589000 - n # x0, z0, x1, z1

packs = {}
def chunk( x, z ):
	f, key = key_of( x, z )
	if f not in packs:
		packs[ f ] = json.load( open( f ) ) if os.path.exists( f ) else {}
	return packs[ f ].setdefault( key, { 'l': [], 'q': [] } )

def resample( P, step = 0.25 ):
	out = [ ( P[ 0 ][ 0 ], P[ 0 ][ 1 ], 0.0 ) ]; s = 0.0
	for k in range( len( P ) - 1 ):
		a, b = P[ k ], P[ k + 1 ]; L = math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] )
		n = max( 1, math.ceil( L / step ) )
		for i in range( 1, n + 1 ): out.append( ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * i / n, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * i / n, s + L * i / n ) )
		s += L
	return out

for e in LIST:
	ax, az = e[ 'a' ]; bx, bz = e[ 'b' ]; L = math.hypot( bx - ax, bz - az )
	ux, uz = ( bx - ax ) / L, ( bz - az ) / L
	lx, lz = uz, - ux # left of a -> b (x east, z south)
	hw = e[ 'w' ] / 2
	st = lambda x, z: ( ( x - ax ) * ux + ( z - az ) * uz, ( x - ax ) * lx + ( z - az ) * lz )
	pt = lambda s, t: ( ax + ux * s + lx * t, az + uz * s + lz * t )
	inside = lambda x, z, m: ( lambda s, t: - m <= s <= L + m and abs( t ) <= hw + 0.45 )( *st( x, z ) )
	# every chunk the band touches (with 5 m margin)
	keys = set()
	for i in range( 0, int( L ) + 2 ):
		for t in ( - hw - 5, 0, hw + 5 ):
			keys.add( key_of( *pt( min( i, L ), t ) ) )
	cut = kept = 0
	for f, key in sorted( keys ):
		if f not in packs: packs[ f ] = json.load( open( f ) ) if os.path.exists( f ) else {}
		ch = packs[ f ].get( key )
		if not ch: continue
		x0, z0, x1, z1 = chunk_box( key )
		mid = ( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2 )
		# take out this script's own paint first (a second run redraws it)
		ch[ 'l' ] = [ l for l in ch.get( 'l', [] ) if not ( l[ 4 ] & HAND and inside( l[ 5 ] / 100, l[ 6 ] / 100, 0.5 ) ) ]
		ch[ 'q' ] = [ q for q in ch.get( 'q', [] ) if not inside( sum( q[ 0:8:2 ] ) / 400, sum( q[ 1:8:2 ] ) / 400, 0.5 ) or len( q ) > 8 ]
		out = []
		for l in ch[ 'l' ]:
			P = [ ( l[ k ] / 100, l[ k + 1 ] / 100 ) for k in range( 5, len( l ) - 1, 2 ) ]
			R = resample( P )
			ins = [ inside( x, z, 0.5 ) for x, z, _ in R ]
			if not any( ins ): out.append( l ); continue
			cut += 1
			run = []
			def flush():
				if len( run ) >= 2 and run[ -1 ][ 2 ] - run[ 0 ][ 2 ] >= 6.0: # shorter stubs beside the band are the cut line's ends
					per = l[ 2 ]; ph = ( l[ 3 ] + round( run[ 0 ][ 2 ] * 100 ) ) % per if per else 0
					pts = [ run[ 0 ] ] + [ p for p in run[ 4:-1:4 ] ] + [ run[ -1 ] ]
					out.append( l[ :3 ] + [ ph, l[ 4 ] ] + [ v for p in pts for v in ( round( p[ 0 ] * 100 ), round( p[ 1 ] * 100 ) ) ] )
			for p, i in zip( R, ins ):
				if i: flush(); run = []
				else: run.append( p )
			flush(); kept += 1
		ch[ 'l' ] = out
	# the band: edge lines cut at chunk borders, stripes in the chunk of their centre
	add_q = 0
	def put_line( a, b ):
		nonlocal_add[ 0 ] += 1
		chunk( ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2 )[ 'l' ].append( [ 12, 0, 0, 0, HAND ] + [ round( v * 100 ) for q in ( a, b ) for v in q ] )
	nonlocal_add = [ 0 ]
	for side in ( - 1, 1 ):
		t = side * ( hw - 0.06 ); s0 = 0.0; n = max( 1, math.ceil( L / 0.5 ) )
		for i in range( 1, n + 1 ):
			s1 = L * i / n
			if key_of( *pt( s1, t ) ) != key_of( *pt( s0, t ) ): # a chunk border between: find it
				lo, hi = L * ( i - 1 ) / n, s1
				for _ in range( 30 ):
					m = ( lo + hi ) / 2
					( lo, hi ) = ( m, hi ) if key_of( *pt( m, t ) ) == key_of( *pt( s0, t ) ) else ( lo, m )
				if lo - 0.01 - s0 > 0.3: put_line( pt( s0, t ), pt( lo - 0.01, t ) )
				s0 = hi + 0.01
		if L - s0 > 0.3: put_line( pt( s0, t ), pt( L, t ) )
	add_l = nonlocal_add[ 0 ]
	per, sk, th = e.get( 'per', 3.0 ), e.get( 'skew', 0.0 ), 0.5
	along = th * math.hypot( sk, 2 * hw ) / ( 2 * hw ) # a 0.5 m thick stripe measured along the band
	s = per / 2
	while s < L - per / 2 + 1e-6:
		# right end at s - skew / 2, left end at s + skew / 2 (clipped to the band's ends)
		r0, l0 = s - sk / 2, s + sk / 2
		if min( r0, l0 ) - along / 2 < 0.2 or max( r0, l0 ) + along / 2 > L - 0.2: s += per; continue
		ti = hw - 0.12
		c = [ pt( r0 - along / 2, - ti ), pt( r0 + along / 2, - ti ), pt( l0 + along / 2, ti ), pt( l0 - along / 2, ti ) ]
		cx, cz = sum( p[ 0 ] for p in c ) / 4, sum( p[ 1 ] for p in c ) / 4
		chunk( cx, cz )[ 'q' ].append( [ round( v * 100 ) for p in c for v in p ] ); add_q += 1
		s += per
	print( f"{e.get( 'mark', '' )} band {L:.1f} m x {e[ 'w' ]} m: {cut} lines cut ({kept} kept in part), {add_l} edge lines, {add_q} stripes" )

if not DRY:
	for f, d in packs.items():
		open( f, 'w' ).write( json.dumps( d, separators = ( ',', ':' ) ) )
