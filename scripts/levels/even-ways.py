# False humps and dips along a street (map health, 18 Dec 2026, night): its height over the bare ground bulges or sags within 10..60 m, though the ground under
# it runs on evenly: the map build read a bus, a row of cars, a crown or a smoothed bank into the way. Like humps.py, but on the 1 m bare ground (DTM,
# scripts/walls/fetch-dtm.py) and over the whole road network at once, so junctions come down with all their arms.
#   DTM=<folder> python3 scripts/levels/even-ways.py OUT.json [x,z,R ...]     lists the places (LIM metres off) and makes the rows
#   WRITE=1 ...    also adds the rows to scripts/levels/even-rows.json and src/way-levels.json
# A place's offset from the ground is replaced by the one at its edges, carried evenly across (Laplace on the road graph): the street keeps a level the map gave it as
# a whole. Kept only where the street comes out smoother than it was (sum of grade changes) and the surface model shows open road at the ground there.
# Left alone: decks, tunnels, railway viaducts, rock cuttings, map walls (`rw`), flat quays, sunk ramps and other places with a floor of their own, ways whose profile was set by hand.
# SKIP = "x,z ..." and even-off.json leave places out.
import sys, os, json, glob, math, zlib, base64, heapq, subprocess, numpy as np, rasterio
from collections import defaultdict
DTM = os.environ.get( 'DTM', '.cache/dtm' ); LIM = float( os.environ.get( 'LIM', 0.25 ) ); AREA = float( os.environ.get( 'AREA', 1e9 ) ); DSM = '.cache/dsm'
OUT = sys.argv[ 1 ]; PL = [ tuple( map( float, a.split( ',' ) ) ) for a in sys.argv[ 2: ] ]
SKIP = [ tuple( map( float, s.split( ',' ) ) ) for s in os.environ.get( 'SKIP', '' ).split() ] + ( [ tuple( a ) for a in json.load( open( 'scripts/levels/even-off.json' ) ) ] if os.path.exists( 'scripts/levels/even-off.json' ) else [] )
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
AUTO = set().union( *( J( 'scripts/levels/%s-rows.json' % k ) for k in ( 'hill', 'hump', 'lane', 'overlap' ) ) ); HAND = set( WL ) - AUTO
if os.path.exists( 'scripts/levels/even-rows.json' ): HAND -= set( J( 'scripts/levels/even-rows.json' ) )
HAND |= { str( m[ 'id' ] ) for m in J( 'src/way-moves.json' ) } | { str( i ) for m in J( 'src/way-tunnels.json' ) if 'id' in m for i in [ m[ 'id' ], *m.get( 'hold', [] ) ] }
def level( wid, x, z, y ):
	P = WL.get( str( wid ) )
	if not P: return y
	best = None
	for a, b in zip( P, P[ 1: ] ):
		dx, dz = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]; l = dx * dx + dz * dz or 1; t = min( 1, max( 0, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / l ) ); e = math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z )
		if best is None or e < best[ 1 ]: best = ( a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, e )
	return best[ 0 ] if best[ 1 ] < 1 else y
K = lambda x, z: ( round( x, 1 ), round( z, 1 ) )
Y = {}; RAW = defaultdict( dict ); CUR = defaultdict( dict ); ADJ = defaultdict( dict ); own = defaultdict( set ); kind = {}; stop = []; SEQ = defaultdict( list )
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f, encoding = 'utf8' ):
		d = json.loads( line.partition( '\t' )[ 2 ] or '{}' ); R = d.get( 'rw' ) or []
		for r in range( 0, len( R ), 8 ): stop += [ ( R[ r ], R[ r + 1 ], 18 ), ( R[ r + 3 ], R[ r + 4 ], 18 ) ]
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
BL = {}
def blocked( p ):
	if p not in BL:
		a, b = int( p[ 0 ] // 50 ), int( p[ 1 ] // 50 )
		BL[ p ] = any( str( w ) in HAND for w in own[ p ] ) or flat( *p ) or any( math.hypot( s[ 0 ] - p[ 0 ], s[ 1 ] - p[ 1 ] ) < s[ 2 ] for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) for s in G.get( ( a + i, b + j ), () ) )
	return BL[ p ]
T = { p: ground( *p ) for p in Y }; D = { p: Y[ p ] - T[ p ] for p in Y if T[ p ] is not None }
NEAR, FAR = 13, 32
def around( p, R ):
	dist = { p: 0 }; hq = [ ( 0, p ) ]
	while hq:
		a, q = heapq.heappop( hq )
		if a > dist[ q ]: continue
		for r, l in ADJ[ q ].items():
			if a + l <= R and a + l < dist.get( r, 1e9 ): dist[ r ] = a + l; heapq.heappush( hq, ( a + l, r ) )
	return dist
E = {} # how far a street point's offset lies from the offsets 13..32 m up and down the road
for p in D:
	if min( kind[ w ] for w in own[ p ] ) > 2 or len( ADJ[ p ] ) < 2: continue
	f = [ q for q, a in around( p, FAR ).items() if a >= NEAR and q in D ]; v = [ ( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) for q in f ]
	if any( a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] < - 0.5 * math.hypot( *a ) * math.hypot( *b ) for a in v[ :12 ] for b in v[ :12 ] ): E[ p ] = D[ p ] - float( np.median( [ D[ q ] for q in f ] ) )
seen = set(); comps = []
for p in sorted( E, key = lambda p: - abs( E[ p ] ) ):
	if abs( E[ p ] ) < LIM: break
	if p in seen: continue
	C = [ p ]; S = { p }; st = [ p ]; s0 = E[ p ] > 0; ref = D[ p ] - E[ p ]
	while st: # the whole bulge: on until the offset is back at what it is round it
		a = st.pop()
		for q in ADJ[ a ]:
			if q not in S and q in D and ( ( D[ q ] - ref > 0.07 ) if s0 else ( D[ q ] - ref < - 0.07 ) ) and math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) < 45: S.add( q ); st.append( q )
	seen |= S; comps.append( ( p, S ) )
def rough( S, H ): # sum of grade changes along the ways through S
	t = 0
	for a in S:
		n = [ ( ( H.get( q, Y[ q ] ) - H.get( a, Y[ a ] ) ) / max( l, 1 ), q ) for q, l in ADJ[ a ].items() ]
		for i in range( len( n ) ):
			for j in range( i ):
				u, v = n[ i ][ 1 ], n[ j ][ 1 ]; c = ( ( u[ 0 ] - a[ 0 ] ) * ( v[ 0 ] - a[ 0 ] ) + ( u[ 1 ] - a[ 1 ] ) * ( v[ 1 ] - a[ 1 ] ) ) / ( ADJ[ a ][ u ] * ADJ[ a ][ v ] + 1e-6 )
				if c < - 0.7: t += abs( n[ i ][ 0 ] + n[ j ][ 0 ] )
	return t
NEW = {}; LIST = []; rep = []
for p, S in comps:
	if PL and not any( math.hypot( q[ 0 ] - x, q[ 1 ] - z ) < r for q in S for x, z, r in PL ): continue
	if max( abs( p[ 0 ] ), abs( p[ 1 ] ) * 1.4 ) > AREA: continue
	if any( blocked( q ) for q in S ): why = 'blocked'
	elif any( math.hypot( q[ 0 ] - s[ 0 ], q[ 1 ] - s[ 1 ] ) < 15 for q in S for s in SKIP ): why = 'left out'
	else:
		edge = { q for a in S for q in ADJ[ a ] if q not in S and q in D }; DN = { q: D[ q ] for q in edge }; m = float( np.mean( list( DN.values() ) ) ) if edge else 0; DN.update( { q: m for q in S } )
		for _ in range( 300 ):
			for a in S: k = [ ( DN[ q ], 1 / max( 1, l ) ) for q, l in ADJ[ a ].items() if q in DN ]; DN[ a ] = sum( u * v for u, v in k ) / sum( v for _, v in k )
		N1 = { q: T[ q ] + DN[ q ] for q in S }; r0, r1 = rough( S, {} ), rough( S, N1 ); sf = [ ( surface( *q ), q ) for q in S ]; sf = [ abs( s - T[ q ] ) < 0.3 for s, q in sf if s is not None ]
		why = 'no edge' if len( edge ) < 2 else 'no lidar' if not sf else 'rougher' if r1 > 0.6 * r0 else 'covered' if sum( sf ) < 0.4 * len( sf ) else 'ok'
		if why == 'ok': NEW.update( N1 )
	rep.append( why ); ks = sorted( { w for q in S for w in own[ q ] } ); LIST.append( [ why, *p, round( E[ p ], 2 ), len( S ), ks[ :6 ] ] )
	print( '%-9s %9.1f %9.1f  %+.2f  %3d points  %s' % ( why, *p, E[ p ], len( S ), ks[ :6 ] ) )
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
	if len( ch ) < 2 or max( math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ) for a, b in zip( ch, ch[ 1: ] ) ) > 130: print( 'way', w, 'comes in pieces, left out' ); continue
	rows[ str( w ) ] = thin( [ [ round( P[ p ][ 0 ], 2 ), round( P[ p ][ 1 ], 2 ), round( y, 2 ), round( P[ p ][ 2 ] - y, 2 ) + 0.0 ] for p in ch for y in [ NEW.get( p, CUR[ w ][ p ] ) ] ] )
print( len( rows ), 'ways', sum( map( len, rows.values() ) ), 'points' ); json.dump( { 'list': LIST, 'rows': rows }, open( OUT, 'w' ), separators = ( ',', ':' ) )
if os.environ.get( 'WRITE' ):
	B = J( 'scripts/levels/even-rows.json' ) if os.path.exists( 'scripts/levels/even-rows.json' ) else {}; B.update( rows ); json.dump( B, open( 'scripts/levels/even-rows.json', 'w' ), separators = ( ',', ':' ) )
	WL.update( rows ); json.dump( L0, open( 'src/way-levels.json', 'w' ), separators = ( ',', ':' ) )
