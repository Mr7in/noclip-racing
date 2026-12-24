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

def chevrons( e ):
	# a gore's chevrons (mxm0l4lu): tip -> the nose's two corners (l, r) are the area's edges (the game's own edge lines or kerbs
	# stand there, so no edge line is drawn); a chevron's apex lies on the centre line at each `apex` (m from the tip), its two
	# arms run at 45 degrees away from the tip to `inset` m inside the edges, `th` m thick
	T, Lp, Rp = e[ 'tip' ], e[ 'l' ], e[ 'r' ]
	M = ( ( Lp[ 0 ] + Rp[ 0 ] ) / 2, ( Lp[ 1 ] + Rp[ 1 ] ) / 2 ); Lc = math.hypot( M[ 0 ] - T[ 0 ], M[ 1 ] - T[ 1 ] )
	ux, uz = ( M[ 0 ] - T[ 0 ] ) / Lc, ( M[ 1 ] - T[ 1 ] ) / Lc
	th, ins = e.get( 'th', 0.5 ), e.get( 'inset', 0.25 )
	along = th * math.sqrt( 2 )
	# take out this script's own quads in the area first (a second run redraws them)
	xs = [ T[ 0 ], Lp[ 0 ], Rp[ 0 ] ]; zs = [ T[ 1 ], Lp[ 1 ], Rp[ 1 ] ]
	def inbox( x, z ): return min( xs ) - 0.5 <= x <= max( xs ) + 0.5 and min( zs ) - 0.5 <= z <= max( zs ) + 0.5
	for x in ( min( xs ), max( xs ) ):
		for z in ( min( zs ), max( zs ) ):
			ch = chunk( x, z )
			ch[ 'q' ] = [ q for q in ch[ 'q' ] if not ( len( q ) == 9 and q[ 8 ] == HAND and inbox( sum( q[ 0:8:2 ] ) / 400, sum( q[ 1:8:2 ] ) / 400 ) ) ]
	n = 0
	for s in e[ 'apex' ]:
		A = ( T[ 0 ] + ux * s, T[ 1 ] + uz * s )
		for P in ( Lp, Rp ):
			# the edge T -> P moved `ins` towards the centre line
			ex, ez = P[ 0 ] - T[ 0 ], P[ 1 ] - T[ 1 ]; el = math.hypot( ex, ez ); ex, ez = ex / el, ez / el
			nx, nz = - ez, ex
			if ( M[ 0 ] - T[ 0 ] ) * nx + ( M[ 1 ] - T[ 1 ] ) * nz < 0: nx, nz = - nx, - nz
			Q0 = ( T[ 0 ] + nx * ins, T[ 1 ] + nz * ins )
			sx, sz = P[ 0 ] - M[ 0 ], P[ 1 ] - M[ 1 ]; sl = math.hypot( sx, sz ); sx, sz = sx / sl, sz / sl
			bk = - 1 if e.get( 'back' ) else 1 # `back`: the arms run back towards the tip (a merge's gore: the chevrons point downstream, mxm0j6o4)
			dx, dz = ( bk * ux + sx ) / math.sqrt( 2 ), ( bk * uz + sz ) / math.sqrt( 2 ) # 45 degrees out and on
			# A + t d = Q0 + k e
			det = dx * ( - ez ) - dz * ( - ex )
			t = ( ( Q0[ 0 ] - A[ 0 ] ) * ( - ez ) - ( Q0[ 1 ] - A[ 1 ] ) * ( - ex ) ) / det
			if t <= 0.2: continue
			E = ( A[ 0 ] + dx * t, A[ 1 ] + dz * t )
			c = [ ( A[ 0 ] - ux * along / 2, A[ 1 ] - uz * along / 2 ), ( A[ 0 ] + ux * along / 2, A[ 1 ] + uz * along / 2 ),
				( E[ 0 ] + ux * along / 2, E[ 1 ] + uz * along / 2 ), ( E[ 0 ] - ux * along / 2, E[ 1 ] - uz * along / 2 ) ]
			cx, cz = sum( p[ 0 ] for p in c ) / 4, sum( p[ 1 ] for p in c ) / 4
			chunk( cx, cz )[ 'q' ].append( [ round( v * 100 ) for p in c for v in p ] + [ HAND ] ); n += 1
	print( f"{e.get( 'mark', '' )} chevrons: {n} arms" )

def edge_lines( e ):
	# solid lines along a carriageway the packs have none for (a ramp or a deck moved or widened by hand: .claude/rules/viaducts.md rule 7, 24 Dec 2026):
	# `edge` = the way's line, `off` = where the lines run (m left of it), `deck`: 1 on a bridge deck, `clear`: pack lines lying wholly within that many
	# metres of the line go first (strays of the old, narrower road). Its lines carry flag 64 + 128, so a second run finds them.
	P = e[ 'edge' ]; MINE = HAND | 128
	def lat( x, z ):
		best = ( 1e9, 0 )
		for k in range( len( P ) - 1 ):
			a, b = P[ k ], P[ k + 1 ]; dx, dz = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]; l2 = dx * dx + dz * dz or 1
			t = max( 0, min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / l2 ) ); d = math.hypot( x - a[ 0 ] - dx * t, z - a[ 1 ] - dz * t )
			if d < best[ 0 ]: best = ( d, t if k in ( 0, len( P ) - 2 ) else 0.5 )
		return best[ 0 ]
	reach = max( [ abs( o ) for o in e[ 'off' ] ] + [ e.get( 'clear', 0 ) ] ) + 0.3
	keys = set()
	for x, z in P:
		for dx in ( - reach, 0, reach ):
			for dz in ( - reach, 0, reach ): keys.add( key_of( x + dx, z + dz ) )
	gone = 0
	for f, key in sorted( keys ):
		if f not in packs: packs[ f ] = json.load( open( f ) ) if os.path.exists( f ) else {}
		ch = packs[ f ].get( key )
		if not ch: continue
		keep = []
		for l in ch.get( 'l', [] ):
			pts = [ ( l[ k ] / 100, l[ k + 1 ] / 100 ) for k in range( 5, len( l ) - 1, 2 ) ]
			if l[ 4 ] & 128 and l[ 4 ] & HAND and all( lat( x, z ) < reach for x, z in pts ): continue
			if not l[ 4 ] & HAND and e.get( 'clear' ) and all( lat( x, z ) < e[ 'clear' ] for x, z in pts ): gone += 1; continue
			keep.append( l )
		ch[ 'l' ] = keep
	n = 0
	N = []
	for k in range( len( P ) ):
		a, b = P[ max( 0, k - 1 ) ], P[ min( len( P ) - 1, k + 1 ) ]; l = math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) or 1
		N.append( ( ( b[ 1 ] - a[ 1 ] ) / l, - ( b[ 0 ] - a[ 0 ] ) / l ) ) # left of the line (x east, z south)
	for o in e[ 'off' ]:
		for k in range( len( P ) - 1 ):
			a = ( P[ k ][ 0 ] + N[ k ][ 0 ] * o, P[ k ][ 1 ] + N[ k ][ 1 ] * o ); b = ( P[ k + 1 ][ 0 ] + N[ k + 1 ][ 0 ] * o, P[ k + 1 ][ 1 ] + N[ k + 1 ][ 1 ] * o )
			chunk( ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2 )[ 'l' ].append( [ 12, 0, 0, 0, MINE | ( 16 if e.get( 'deck' ) else 0 ) ] + [ round( v * 100 ) for q in ( a, b ) for v in q ] ); n += 1
	print( f"{e.get( 'id', '' )} edge lines: {n} pieces, {gone} pack lines out" )

def side_band( e ):
	# a hatched band between a lane line and the carriageway's edge (mxm0l4lu): `left` is the lane line (pack dashes there are
	# taken out and the line is drawn solid, as on the photo), `right` the band's outer edge (the game's kerb less 0.3 m, so no
	# stripe lies on the verge); stripes every `per` m along `left`, `th` m thick, at `ang` degrees to the road, leaning back
	# (their outer end `per`-wards behind their inner end, as read off the photo)
	Lp, Rp = e[ 'left' ], e[ 'right' ]
	per, th, ang = e.get( 'per', 2.7 ), e.get( 'th', 0.35 ), math.radians( e.get( 'ang', 30 ) )
	def near_left( x, z, m ):
		for k in range( len( Lp ) - 1 ):
			a, b = Lp[ k ], Lp[ k + 1 ]; vx, vz = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]; L2 = vx * vx + vz * vz
			t = max( 0, min( 1, ( ( x - a[ 0 ] ) * vx + ( z - a[ 1 ] ) * vz ) / L2 ) )
			if math.hypot( a[ 0 ] + vx * t - x, a[ 1 ] + vz * t - z ) < m: return True
		return False
	xs = [ p[ 0 ] for p in Lp + Rp ]; zs = [ p[ 1 ] for p in Lp + Rp ]
	keys = { key_of( x, z ) for x in range( int( min( xs ) ) - 2, int( max( xs ) ) + 3, 5 ) for z in range( int( min( zs ) ) - 2, int( max( zs ) ) + 3, 5 ) }
	dropped = 0
	for f, key in keys:
		if f not in packs: packs[ f ] = json.load( open( f ) ) if os.path.exists( f ) else {}
		ch = packs[ f ].get( key )
		if not ch: continue
		# this script's own paint first, then pack lines lying wholly on the lane line (the dashes)
		inband = lambda x, z: min( xs ) - 0.5 <= x <= max( xs ) + 0.5 and min( zs ) - 0.5 <= z <= max( zs ) + 0.5
		ch[ 'q' ] = [ q for q in ch.get( 'q', [] ) if not ( len( q ) == 9 and q[ 8 ] == HAND + 1 and inband( sum( q[ 0:8:2 ] ) / 400, sum( q[ 1:8:2 ] ) / 400 ) ) ]
		keep = []
		for l in ch.get( 'l', [] ):
			P = [ ( l[ k ] / 100, l[ k + 1 ] / 100 ) for k in range( 5, len( l ) - 1, 2 ) ]
			if l[ 4 ] & HAND and near_left( *P[ 0 ], 0.05 ): continue
			if not l[ 4 ] & HAND and l[ 2 ] and all( near_left( x, z, 0.8 ) for x, z in P ): dropped += 1; continue
			keep.append( l )
		ch[ 'l' ] = keep
	# the lane line, solid, cut at chunk borders (one piece per segment is enough: segments are a few metres)
	for k in range( e.get( 'line_n', len( Lp ) ) - 1 ): # (`line_n`: only the first points; the rest of the line is in the pack already)
		a, b = Lp[ k ], Lp[ k + 1 ]
		chunk( ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2 )[ 'l' ].append( [ 12, 0, 0, 0, HAND ] + [ round( v * 100 ) for q in ( a, b ) for v in q ] )
	# stripes
	R = resample( Lp, 0.05 ); total = R[ -1 ][ 2 ]; n = 0
	s = per / 2; i = 0
	while s < total - 0.5:
		while R[ i + 1 ][ 2 ] < s: i += 1
		P0 = R[ i ]; P1 = R[ min( i + 20, len( R ) - 1 ) ]; P_ = R[ max( i - 20, 0 ) ]
		dx, dz = P1[ 0 ] - P_[ 0 ], P1[ 1 ] - P_[ 1 ]; dl = math.hypot( dx, dz ); dx, dz = dx / dl, dz / dl
		nx, nz = dz, - dx
		# which side the outer edge is
		bx, bz = min( Rp, key = lambda q: math.hypot( q[ 0 ] - P0[ 0 ], q[ 1 ] - P0[ 1 ] ) )
		if ( bx - P0[ 0 ] ) * nx + ( bz - P0[ 1 ] ) * nz < 0: nx, nz = - nx, - nz
		sx, sz = - math.cos( ang ) * dx + math.sin( ang ) * nx, - math.cos( ang ) * dz + math.sin( ang ) * nz
		best = None
		for k in range( len( Rp ) - 1 ):
			a, b = Rp[ k ], Rp[ k + 1 ]; ex, ez = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]
			det = sx * ( - ez ) - sz * ( - ex )
			if abs( det ) < 1e-9: continue
			t = ( ( a[ 0 ] - P0[ 0 ] ) * ( - ez ) - ( a[ 1 ] - P0[ 1 ] ) * ( - ex ) ) / det
			u = ( sx * ( a[ 1 ] - P0[ 1 ] ) - sz * ( a[ 0 ] - P0[ 0 ] ) ) / det
			if 0 <= u <= 1 and t > 0.3 and ( best is None or t < best ): best = t
		if best is not None and best < 10:
			# start 0.1 m off the line, end at the edge; thickness square to the stripe
			ox, oz = sz * th / 2, - sx * th / 2
			A = ( P0[ 0 ] + sx * 0.1, P0[ 1 ] + sz * 0.1 ); B = ( P0[ 0 ] + sx * best, P0[ 1 ] + sz * best )
			c = [ ( A[ 0 ] - ox, A[ 1 ] - oz ), ( A[ 0 ] + ox, A[ 1 ] + oz ), ( B[ 0 ] + ox, B[ 1 ] + oz ), ( B[ 0 ] - ox, B[ 1 ] - oz ) ]
			cx, cz = sum( p[ 0 ] for p in c ) / 4, sum( p[ 1 ] for p in c ) / 4
			chunk( cx, cz )[ 'q' ].append( [ round( v * 100 ) for p in c for v in p ] + [ HAND + 1 ] ); n += 1
		s += per
	print( f"{e.get( 'mark', '' )} side band {total:.1f} m: {dropped} dashed lines replaced, {n} stripes" )

for e in LIST:
	if 'left' in e: side_band( e ); continue
	if 'edge' in e: edge_lines( e ); continue
	if 'tip' in e: chevrons( e ); continue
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
