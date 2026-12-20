# Streets and lanes whose height is off the bare ground they run on (map health, 18 Dec 2026, night): the map build read way heights off the surface model
# (cars, hedges, crowns) and a smoothed terrain, and hill-ways.py only took runs the 5 m model AND the surface agree on. Here the 1 m bare ground (DTM,
# scripts/walls/fetch-dtm.py) is the truth and the surface model only tells open road (surface = ground) or trees over it from a ramp or bank the ground
# model has cut away (surface 0.3..2 m over it, or at the way's own level).
#   DTM=<folder> python3 scripts/levels/bare-ways.py OUT.json [x,z,R ...]     lists the runs (LIM metres off, MINL metres long) and writes the rows
#   WRITE=1 ...    also adds the rows to scripts/levels/bare-rows.json and src/way-levels.json
# 'sunk' = a lane that ends 0.9 m+ down: a garage ramp, which needs walls (src/garage-ramps.json), not a lower lane. KIND=2 streets only, AREA=9000 the city (x +-9 km, z +-6.4 km).
# Left alone (change eased to 0 over 20 m before them): decks, tunnels, railway viaducts, rock cuttings, map walls (`rw`), flat quays, sunk ramps and the
# other places with a floor of their own, ways whose profile was set by hand. SKIP = "x,z ..." and bare-off.json leave places out.
import sys, os, json, glob, math, zlib, base64, heapq, subprocess, numpy as np, rasterio
from collections import defaultdict
DTM = os.environ.get( 'DTM', '.cache/dtm' ); LIM = float( os.environ.get( 'LIM', 0.45 ) ); MINL = float( os.environ.get( 'MINL', 12 ) ); EASE = 20; KIND = int( os.environ.get( 'KIND', 3 ) ); AREA = float( os.environ.get( 'AREA', 1e9 ) ); DSM = '.cache/dsm'
OUT = sys.argv[ 1 ]; PL = [ tuple( map( float, a.split( ',' ) ) ) for a in sys.argv[ 2: ] ]
SKIP = [ tuple( map( float, s.split( ',' ) ) ) for s in os.environ.get( 'SKIP', '' ).split() ] + ( [ tuple( a ) for a in json.load( open( 'scripts/levels/bare-off.json' ) ) ] if os.path.exists( 'scripts/levels/bare-off.json' ) else [] )
SH = {}
def win( f, E, N, h ): # ( a window at a time: a 5 km sheet is 100 MB )
	if f not in SH:
		try: SH[ f ] = rasterio.open( f )
		except Exception: SH[ f ] = None
	d = SH[ f ]
	if d is None: return None
	t = d.transform; c, r = int( ( E - t.c ) / t.a ), int( ( N - t.f ) / t.e ); k = ( f, c // 250, r // 250 )
	if k not in SH: SH[ k ] = d.read( 1, window = ( ( r // 250 * 250, min( d.height, r // 250 * 250 + 250 ) ), ( c // 250 * 250, min( d.width, c // 250 * 250 + 250 ) ) ) )
	c, r = c % 250, r % 250; q = SH[ k ][ max( 0, r - h ):r + h + 1, max( 0, c - h ):c + h + 1 ]; q = q[ np.abs( q ) < 400 ]
	return q if q.size else None
def ground( x, z ):
	E, N = x + 542000, 6589000 - z; e, n = int( E // 5000 ) * 5, int( N // 5000 ) * 5
	q = win( '%s/%d%d%d%d%d.tif' % ( DTM, ( n - 5900 ) // 100, ( e - 200 ) // 100, ( n - 5900 ) % 100 // 10, ( e - 200 ) % 100 // 10, 1 + ( e % 10 >= 5 ) + 2 * ( n % 10 >= 5 ) ), E, N, 1 )
	return None if q is None else float( np.median( q ) )
def surface( x, z ): # the lowest quarter of 3 x 3 m
	E, N = x + 542000, 6589000 - z; s = '%d%d' % ( int( N // 1000 ) - 6000, int( E // 1000 ) ); f = '%s/%s.tif' % ( DSM, s )
	if not os.path.exists( f ):
		os.makedirs( DSM, exist_ok = True ); subprocess.run( [ 'curl', '-s', '-m', '120', '-A', 'Mozilla/5.0', '-o', f + '.part', f'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut={s}&andmetyyp=ndsm_abs_1m_geotiff&dl=1&f={s}_dsm_1m.tif&page_id=614' ] )
		if os.path.exists( f + '.part' ): os.rename( f + '.part', f )
	q = win( f, E, N, 1 ); return None if q is None else float( np.percentile( q, 25 ) )
L0 = json.load( open( 'src/way-levels.json' ) ); WL = L0[ 'ways' ]; J = lambda f: json.load( open( f ) )
WEST = J( 'scripts/levels/west-rows.json' ) if os.path.exists( 'scripts/levels/west-rows.json' ) else {}; WL.update( WEST ) # the west's ways: ids of this map version only, in src/ they go without (way-levels.json `west`, found by place)
NEAR = float( os.environ.get( 'NEAR', 0 ) ) # with x,z,R places: only the points within R of one move, not the whole run they lie on (a kink in a street that is 0.4 m off all along)
if NEAR: EASE = 40; SKIP += [ tuple( a ) for a in json.load( open( 'scripts/levels/kink-off.json' ) ) ] if os.path.exists( 'scripts/levels/kink-off.json' ) else []
NOWALL = J( 'src/no-walls.json' ); NOWALL = { ( round( NOWALL[ k ] ), round( NOWALL[ k + 1 ] ) ) for k in range( 0, len( NOWALL ), 2 ) }
AUTO = set().union( *( J( 'scripts/levels/%s-rows.json' % k ) for k in ( 'hill', 'hump', 'lane', 'overlap' ) ) ); HAND = set( WL ) - AUTO - set( WEST )
if os.path.exists( 'scripts/levels/bare-rows.json' ): HAND -= set( J( 'scripts/levels/bare-rows.json' ) )
HAND |= { str( m[ 'id' ] ) for m in J( 'src/way-moves.json' ) } | { str( i ) for m in J( 'src/way-tunnels.json' ) if 'id' in m for i in [ m[ 'id' ], *m.get( 'hold', [] ) ] }
HAND |= { '24511', '14688', '14691', '3303', '3305', '14687', '27741' } # keep their level: lanes beside a wall (Kaubamaja) and a garage ramp, new steps when they followed the street
def level( wid, x, z, y ):
	P = WL.get( str( wid ) )
	if not P: return y
	best = None
	for a, b in zip( P, P[ 1: ] ):
		dx, dz = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]; l = dx * dx + dz * dz or 1; t = min( 1, max( 0, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / l ) ); e = math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z )
		if best is None or e < best[ 1 ]: best = ( a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, e )
	return best[ 0 ] if best[ 1 ] < 1 else y
A0 = J( 'scripts/area-2026-12-05.json' )
def west( k ): # is the chunk from the west's build? (as src/way-ids.js: its ways are numbered from 0 again, here too they get + 1e6)
	a, b = map( int, k.split( '_' ) ); e, n = a * 250 + 40500, b * 250 + 5993000; c = False
	if e > 534750: return False
	e += 125; n += 125
	for i in range( len( A0 ) ):
		p, q = A0[ i ], A0[ i - 1 ]
		if ( p[ 1 ] > n ) != ( q[ 1 ] > n ) and e < ( q[ 0 ] - p[ 0 ] ) * ( n - p[ 1 ] ) / ( q[ 1 ] - p[ 1 ] ) + p[ 0 ]: c = not c
	return not c
K = lambda x, z: ( round( x, 1 ), round( z, 1 ) )
Y = {}; RAW = defaultdict( dict ); CUR = defaultdict( dict ); ADJ = defaultdict( dict ); own = defaultdict( set ); kind = {}; stop = []; SEQ = defaultdict( list )
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f, encoding = 'utf8' ):
		key, _, txt = line.partition( '\t' ); d = json.loads( txt or '{}' ); R = d.get( 'rw' ) or []
		if west( key ):
			for w in d.get( 'w', [] ):
				if len( w ) > 12 and w[ 12 ] is not None: w[ 12 ] += 10 ** 6
		for r in range( 0, len( R ), 8 ):
			if any( ( round( ( R[ r ] + R[ r + 3 ] ) / 2 + a ), round( ( R[ r + 1 ] + R[ r + 4 ] ) / 2 + b ) ) in NOWALL for a in ( -0.5, 0, 0.5 ) for b in ( -0.5, 0, 0.5 ) ): continue
			stop += [ ( R[ r ], R[ r + 1 ], 18 ), ( R[ r + 3 ], R[ r + 4 ], 18 ) ]
		for p in d.get( 'd' ) or []: F = p[ 4 ]; stop += [ ( F[ k ], F[ k + 1 ], 30 ) for k in range( 0, len( F ) - 2, 3 ) ]
		for w in d.get( 'w', [] ):
			F = w[ 7 ]
			if w[ 0 ] > 3 or len( w ) < 13: continue
			if w[ 4 ]: stop += [ ( F[ k ], F[ k + 1 ], 25 ) for k in range( 0, len( F ), 2 ) ]; continue
			if not isinstance( w[ 9 ], list ): continue
			P = [ K( F[ 2 * k ], F[ 2 * k + 1 ] ) for k in range( len( w[ 9 ] ) ) ]; kind[ w[ 12 ] ] = w[ 0 ]; SEQ[ w[ 12 ] ].append( ( w[ 11 ][ 1 ] if w[ 11 ] else 0, P ) )
			for k, p in enumerate( P ):
				RAW[ w[ 12 ] ][ p ] = ( F[ 2 * k ], F[ 2 * k + 1 ], w[ 9 ][ k ] ); CUR[ w[ 12 ] ][ p ] = level( w[ 12 ], *RAW[ w[ 12 ] ][ p ] ); own[ p ].add( w[ 12 ] )
				if k: q = P[ k - 1 ]; l = math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ); ADJ[ p ][ q ] = l; ADJ[ q ][ p ] = l
for p, ws in own.items(): Y[ p ] = CUR[ min( ws, key = lambda w: ( kind[ w ], w ) ) ][ p ] # (the biggest street's level where ways meet)
for b in J( 'src/structures-data.json' )[ 'b' ]: stop += [ ( x, z, 40 ) for x, z in b[ 'o' ] ]
for b in J( 'src/structures-hand.json' ).get( 'b', [] ): stop += [ ( x, z, 40 ) for x, z in b[ 'o' ] ]
for X in J( 'src/cuttings-data.json' ).values(): stop += [ ( X[ k ], X[ k + 1 ], 40 ) for k in range( 0, len( X ), 12 ) ]
for r in J( 'src/garage-ramps.json' ):
	for o in ( r.get( 'p' ), r.get( 'l' ), r.get( 'r' ) ): stop += [ ( o[ k ], o[ k + 1 ], 25 ) for k in range( 0, len( o ) - 1, 2 ) ] if o else []
def pts( o ): # every x, z pair in a data file's nested lists that can be one (places with a floor of their own)
	it = o.values() if isinstance( o, dict ) else o if isinstance( o, list ) else ()
	if isinstance( o, list ) and len( o ) >= 2 and all( isinstance( v, ( int, float ) ) for v in o ):
		for s in ( 2, 3 ):
			for k in range( 0, len( o ) - 1, s ): yield o[ k ], o[ k + 1 ]
		return
	for v in it: yield from pts( v )
for f in ( 'hand-tunnels', 'airport-deck', 'foot-levels' ): stop += [ ( x, z, 30 ) for x, z in pts( J( 'src/%s.json' % f ) ) if abs( x ) > 60 or abs( z ) > 60 ]
G = defaultdict( list )
for s in set( stop ): G[ ( int( s[ 0 ] // 50 ), int( s[ 1 ] // 50 ) ) ].append( s )
H = J( 'public/harbour.json' )[ 'chunks' ]; HB = {}
def flat( x, z ):
	k = '%d_%d' % ( ( x + 501500 ) // 250, ( 6589000 - z - 5993000 ) // 250 )
	if k not in H: return False
	if k not in HB: HB[ k ] = np.unpackbits( np.frombuffer( zlib.decompress( base64.b64decode( H[ k ] ) ), np.uint8 )[ 2 * 7813: ] )
	return bool( HB[ k ][ int( ( 6589000 - z - 5993000 ) % 250 ) * 250 + int( ( x + 501500 ) % 250 ) ] )
NEWER = [ ( -12420, 13580, 420 ), ( -39130, 9878, 45 ), ( -11400, 13860, 300 ) ] # the ground model is younger than the surface model there (x, z, R): the ring road at Harku, its embankments half built in the one, finished in the other (and the stretch east of it, -11400,13860); Paldiski's quay, where a row of parked tractors (photo 2023) had been read as the lane
BL = {}
def blocked( p ):
	if p not in BL:
		a, b = int( p[ 0 ] // 50 ), int( p[ 1 ] // 50 ); new = any( math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < r for x, z, r in NEWER ) # (and its decks' ends stand on it)
		BL[ p ] = any( str( w ) in HAND for w in own[ p ] ) or flat( *p ) or any( math.hypot( s[ 0 ] - p[ 0 ], s[ 1 ] - p[ 1 ] ) < ( 6 if new else s[ 2 ] ) for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) for s in G.get( ( a + i, b + j ), () ) )
	return BL[ p ]
T = { p: ground( *p ) for p in Y }; D = { p: Y[ p ] - T[ p ] for p in Y if T[ p ] is not None }
CELL = defaultdict( list )
for p in D: CELL[ ( int( p[ 0 ] // 10 ), int( p[ 1 ] // 10 ) ) ].append( p )
if NEAR:
	PC = defaultdict( list )
	for q in PL:
		n = int( q[ 2 ] // 50 ) + 1
		for i in range( -n, n + 1 ):
			for j in range( -n, n + 1 ): PC[ ( int( q[ 0 ] // 50 ) + i, int( q[ 1 ] // 50 ) + j ) ].append( q )
	INN = { p for p in D if any( math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < r for x, z, r in PC.get( ( int( p[ 0 ] // 50 ), int( p[ 1 ] // 50 ) ), () ) ) }
else: INN = D
seen = set(); comps = []
for p in D:
	if p in seen or p not in INN or abs( D[ p ] ) < LIM: continue
	st = [ p ]; seen.add( p ); C = []
	while st:
		a = st.pop(); C.append( a )
		for q in ADJ[ a ]:
			if q not in seen and q in INN and D[ q ] * D[ p ] > 0 and abs( D[ q ] ) >= LIM: seen.add( q ); st.append( q )
	S = set( C ); L = sum( l if q in S else l / 2 for a in C for q, l in ADJ[ a ].items() ) / 2
	if L >= MINL: comps.append( ( C, L ) )
STREET = [ ( 44.8, 62.2 ) ] # ends at a footway, no ramp (photo)
NEW = {}; rep = []; LIST = []
WILD = { 37791, 23688, 14791, 25564, 1006623, 33491, 33498, 33503 } if NEAR else set() # lanes over dunes and quarry banks, a roundabout built between the two surveys, a new highway both show as forest (1836,9884): their ground is as rough as the map's heights
for C, L in sorted( comps, key = lambda c: - max( abs( D[ p ] ) for p in c[ 0 ] ) * c[ 1 ] ):
	if PL and not any( math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < r for p in C for x, z, r in PL ): continue
	if min( kind[ w ] for p in C for w in own[ p ] ) > KIND: continue # (1, 2: streets only)
	if any( w in WILD for p in C for w in own[ p ] ): continue
	c = max( C, key = lambda p: abs( D[ p ] ) ); m = D[ c ]; open_, tree, n, hold = 0, 0, 0, 0
	if max( abs( c[ 0 ] ), abs( c[ 1 ] ) * 1.4 ) > AREA: continue
	bl = sum( blocked( p ) for p in C ) / len( C )
	if bl <= 0.3:
		for p in C:
			s = surface( *p )
			if any( math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < r for x, z, r in NEWER ): s = T[ p ]
			if s is None: continue
			n += 1; e = s - T[ p ]; open_ += abs( e ) < 0.3; tree += e > 2 and abs( s - Y[ p ] ) > 1; hold += abs( s - Y[ p ] ) < 0.25 and abs( e ) > 0.4
	why = 'blocked' if bl > 0.3 else 'left out' if any( math.hypot( p[ 0 ] - s[ 0 ], p[ 1 ] - s[ 1 ] ) < 12 for p in C for s in SKIP ) else 'no lidar' if not n else 'sunk' if m > 0.9 and not any( math.hypot( c[ 0 ] - x, c[ 1 ] - z ) < 5 for x, z in STREET ) and any( len( ADJ[ p ] ) < 2 and D[ p ] > 0.6 * m for p in C ) else 'ok' if open_ + tree >= 0.7 * n and open_ >= 0.3 * n or NEAR and hold < 0.15 * n else 'ramp?' # (at a kink the crowns over the street ARE the fault: there only a surface that stands at the way's own level off the ground counts as a ramp)
	if why == 'ok':
		S = set( C ); st = list( C )
		while st:
			a = st.pop()
			for q in list( ADJ[ a ] ) + [ q for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) for q in CELL.get( ( int( a[ 0 ] // 10 ) + i, int( a[ 1 ] // 10 ) + j ), () ) if math.hypot( q[ 0 ] - a[ 0 ], q[ 1 ] - a[ 1 ] ) < 7 ]:
				if q not in S and q in INN and abs( D[ q ] ) > 0.12 and D[ q ] * m > 0 and math.hypot( q[ 0 ] - c[ 0 ], q[ 1 ] - c[ 1 ] ) < L + 40: S.add( q ); st.append( q )
		tgt = { p: T[ p ] + 0.03 for p in S }
		def near( p ): k = [ ( tgt[ q ], 1 / max( 2, l ) ) for q, l in ADJ[ p ].items() if q in tgt ]; return sum( a * b for a, b in k ) / sum( b for _, b in k ) if len( k ) > 1 else tgt[ p ]
		tgt = { p: ( 3 * tgt[ p ] + near( p ) ) / 4 for p in tgt }
		dist = {}; hq = []
		for p in S:
			if blocked( p ) or any( q not in S and q in D and abs( D[ q ] ) > ( 0.25 if NEAR else 0.12 ) for q in ADJ[ p ] ): hq.append( ( 0.0, p ) )
		heapq.heapify( hq )
		while hq:
			a, p = heapq.heappop( hq )
			if a >= dist.get( p, 1e9 ): continue
			dist[ p ] = a
			if a < EASE:
				for q, l in ADJ[ p ].items():
					if q in S: heapq.heappush( hq, ( a + l, q ) )
		N1 = { p: Y[ p ] + ( tgt[ p ] - Y[ p ] ) * ( lambda t: t * t * ( 3 - 2 * t ) if NEAR else t )( min( 1, dist.get( p, 1e9 ) / EASE ) ) for p in S }
		g = max( ( abs( N1[ p ] - N1.get( q, Y[ q ] ) ) / l for p in S for q, l in ADJ[ p ].items() if l > 2 and abs( N1[ p ] - N1.get( q, Y[ q ] ) ) > abs( Y[ p ] - Y[ q ] ) + 0.1 ), default = 0 )
		if g > 0.17: why = 'steep'
		else:
			for p, y in N1.items(): # two runs that meet: the one that goes further counts (the second one's eased rim undid the first in a single point: 0.5 m dips, 20 Dec 2026)
				if p not in NEW or abs( y - Y[ p ] ) > abs( NEW[ p ] - Y[ p ] ): NEW[ p ] = y
	rep.append( why ); ks = sorted( { w for p in C for w in own[ p ] } ); LIST.append( [ why, *c, round( m, 2 ), round( L ), min( kind[ w ] for w in ks ), ks[ :6 ] ] )
	print( '%-9s %9.1f %9.1f  %+.2f  %4.0f m  kind %d  open %.2f tree %.2f  %s' % ( why, *c, m, L, min( kind[ w ] for w in ks ), open_ / max( 1, n ), tree / max( 1, n ), ks[ :6 ] ) )
print( len( Y ), 'points,', { r: rep.count( r ) for r in set( rep ) } )
def thin( R ): # points a straight piece between its neighbours stands for (2 cm in height, 0.3 m in plan) are left out: the file goes to every player
	keep = { 0, len( R ) - 1 }; st = [ ( 0, len( R ) - 1 ) ]
	while st:
		i, j = st.pop(); a, b = R[ i ], R[ j ]; dx, dz = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]; l = dx * dx + dz * dz or 1; w, m = 1, None
		for k in range( i + 1, j ):
			c = R[ k ]; t = min( 1, max( 0, ( ( c[ 0 ] - a[ 0 ] ) * dx + ( c[ 1 ] - a[ 1 ] ) * dz ) / l ) )
			e = max( math.hypot( a[ 0 ] + dx * t - c[ 0 ], a[ 1 ] + dz * t - c[ 1 ] ) / 0.3, abs( a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t - c[ 2 ] ) / 0.02, abs( a[ 3 ] + ( b[ 3 ] - a[ 3 ] ) * t - c[ 3 ] ) / 0.06 )
			if e > w: w, m = e, k
		if m is not None: keep.add( m ); st += [ ( i, m ), ( m, j ) ]
	return [ R[ k ] for k in sorted( keep ) ]
rows = {}
for w, P in RAW.items():
	if str( w ) in HAND or not any( p in NEW and abs( NEW[ p ] - CUR[ w ][ p ] ) > 0.03 for p in P ): continue
	ch = []; got = set()
	for _, s in sorted( SEQ[ w ], key = lambda s: s[ 0 ] ):
		for p in s:
			if p not in got: got.add( p ); ch.append( p )
	ix = [ i for i, p in enumerate( ch ) if p in NEW ]
	if str( w ) not in WL: ch = ch[ max( 0, ix[ 0 ] - 1 ):ix[ -1 ] + 2 ]
	if len( ch ) < 2: continue
	if max( math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ) for a, b in zip( ch, ch[ 1: ] ) ) > 130: print( 'way', w, 'comes in pieces, left out' ); continue
	rows[ str( w ) ] = thin( [ [ round( P[ p ][ 0 ], 2 ), round( P[ p ][ 1 ], 2 ), round( y, 2 ), round( P[ p ][ 2 ] - y, 2 ) + 0.0 ] for p in ch for y in [ NEW.get( p, CUR[ w ][ p ] ) ] ] )
print( len( rows ), 'ways' ); json.dump( { 'list': LIST, 'rows': rows }, open( OUT, 'w' ), separators = ( ',', ':' ) )
if os.environ.get( 'WRITE' ):
	B = J( 'scripts/levels/bare-rows.json' ) if os.path.exists( 'scripts/levels/bare-rows.json' ) else {}; B.update( { w: P for w, P in rows.items() if int( w ) < 10 ** 6 } ); json.dump( B, open( 'scripts/levels/bare-rows.json', 'w' ), separators = ( ',', ':' ) )
	WEST.update( { w: P for w, P in rows.items() if int( w ) >= 10 ** 6 } ); json.dump( WEST, open( 'scripts/levels/west-rows.json', 'w' ), separators = ( ',', ':' ) )
	WL.update( rows ); L0[ 'ways' ] = { w: P for w, P in WL.items() if int( w ) < 10 ** 6 }; L0[ 'west' ] = list( WEST.values() ); json.dump( L0, open( 'src/way-levels.json', 'w' ), separators = ( ',', ':' ) )
