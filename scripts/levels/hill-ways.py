# Streets whose map profile was smoothed off the hill they run on (map health finds 6871,-7932 and 6414,-2692, 18 Dec 2026): the map
# build eased steep grades to ~8 %, so on a short steep hill the street ran 1..4 m over or under its own road. Finds every run of
# car ways (ground, not a deck or tunnel) whose map heights lie 0.7 m+ off BOTH the 5 m terrain model and the 1 m lidar for 30 m+
# (the two agreeing within 0.7 m at most of its points), and gives the points of the run and what joins it their real height.
#   python3 scripts/levels/hill-ways.py OUT.json [x,z,R ...]      (list of runs on stdout; places given: only runs near them)
# Left alone (change eased to 0 over 30 m of road before them): decks, tunnels, railway viaducts (40 m), rock cuttings and map
# walls (25 m), ports' flat quays, ways already in way-levels.py, places where the terrain and the lidar disagree (a new road).
import sys, os, json, glob, math, zlib, base64, heapq, numpy as np
from collections import defaultdict
SRC = open( 'scripts/health/scan.py' ).read().split( 'def boxes()' )[ 0 ].replace( 'os.path.abspath( __file__ )', repr( os.path.abspath( 'scripts/health/scan.py' ) ) ); exec( SRC )
OUT = sys.argv[ 1 ]; PL = [ tuple( map( float, a.split( ',' ) ) ) for a in sys.argv[ 2: ] ]
TT = {}
def dtm( x, z ):
	E, N = x + 16000, 19000 - z; k = ( int( E // 2000 ), int( N // 2000 ) )
	if k not in TT: f = 'public/city/h_%d_%d.bin' % k; TT[ k ] = np.fromfile( f, np.int16 ).reshape( 401, 401 ) / 10 if os.path.exists( f ) else None
	a = TT[ k ]
	if a is None: return None
	u, v = ( E - k[ 0 ] * 2000 ) / 5, ( N - k[ 1 ] * 2000 ) / 5; i, j = int( u ), int( v ); u -= i; v -= j
	return float( a[ j, i ] * ( 1 - u ) * ( 1 - v ) + a[ j, i + 1 ] * u * ( 1 - v ) + a[ j + 1, i ] * ( 1 - u ) * v + a[ j + 1, i + 1 ] * u * v )
def lid( x, z, h = 3 ):
	E, N = x + 542000, 6589000 - z; a = sheet( int( N // 1000 ), int( E // 1000 ) )
	if a is None: return None
	i, j = int( E % 1000 ), int( 999 - N % 1000 ); return float( np.percentile( a[ max( 0, j - h ):j + h + 1, max( 0, i - h ):i + h + 1 ], 20 ) )
DONE = set( json.load( open( 'src/way-levels.json' ) )[ 'ways' ] ) if os.environ.get( 'ALL' ) is None else set()
Y = {}; WAY = defaultdict( dict ); ADJ = defaultdict( dict ); stop = []; own = defaultdict( set )
K = lambda x, z: ( round( x, 1 ), round( z, 1 ) )
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f ):
		d = json.loads( line.split( '\t', 1 )[ 1 ] )
		for r in range( 0, len( d.get( 'rw' ) or [] ), 8 ): R = d[ 'rw' ]; stop.append( ( R[ r ], R[ r + 1 ], 25 ) ); stop.append( ( R[ r + 3 ], R[ r + 4 ], 25 ) )
		for p in d.get( 'd' ) or []: F = p[ 4 ]; stop += [ ( F[ k ], F[ k + 1 ], 25 ) for k in range( 0, len( F ) - 2, 3 ) ]
		for w in d.get( 'w', [] ):
			F = w[ 7 ]
			if w[ 0 ] > 3 or len( w ) < 13: continue
			if w[ 4 ]: stop += [ ( F[ k ], F[ k + 1 ], 15 ) for k in range( 0, len( F ), 2 ) ]; continue
			if not isinstance( w[ 9 ], list ): continue
			P = [ K( F[ 2 * k ], F[ 2 * k + 1 ] ) for k in range( len( w[ 9 ] ) ) ]
			for k, p in enumerate( P ):
				Y[ p ] = w[ 9 ][ k ]; own[ p ].add( w[ 12 ] ); WAY[ w[ 12 ] ][ p ] = ( F[ 2 * k ], F[ 2 * k + 1 ] )
				if k: q = P[ k - 1 ]; l = math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ); ADJ[ p ][ q ] = l; ADJ[ q ][ p ] = l
for b in json.load( open( 'src/structures-data.json' ) )[ 'b' ]: stop += [ ( x, z, 40 ) for x, z in b[ 'o' ] ]
for X in json.load( open( 'src/cuttings-data.json' ) ).values(): stop += [ ( X[ k ], X[ k + 1 ], 40 ) for k in range( 0, len( X ), 12 ) ]
G = defaultdict( list )
for s in stop: G[ ( int( s[ 0 ] // 50 ), int( s[ 1 ] // 50 ) ) ].append( s )
H = json.load( open( 'public/harbour.json' ) )[ 'chunks' ]; HB = {}
def flat( x, z ):
	e, n = x + 501500, 596000 - z; k = '%d_%d' % ( ( x + 542000 - 40500 ) // 250, ( 6589000 - z - 5993000 ) // 250 )
	if k not in H: return False
	if k not in HB: HB[ k ] = np.unpackbits( np.frombuffer( zlib.decompress( base64.b64decode( H[ k ] ) ), np.uint8 )[ 2 * 7813: ] )
	return bool( HB[ k ][ int( ( 6589000 - z - 5993000 ) % 250 ) * 250 + int( ( x + 501500 ) % 250 ) ] )
def blocked( p ):
	a, b = int( p[ 0 ] // 50 ), int( p[ 1 ] // 50 )
	if any( str( w ) in DONE or w in SKIP or w in HOLD for w in own[ p ] ) or flat( *p ): return True
	return any( math.hypot( s[ 0 ] - p[ 0 ], s[ 1 ] - p[ 1 ] ) < s[ 2 ] for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) for s in G.get( ( a + i, b + j ), () ) )
T = {}
for p in Y: T[ p ] = dtm( *p )
D0 = { p: Y[ p ] - T[ p ] for p in Y if T[ p ] is not None }
# seeds: joined points 0.7 m+ off the terrain, 30 m+ of road
seen = set(); comps = []
for p in D0:
	if p in seen or abs( D0[ p ] ) < 0.7: continue
	st = [ p ]; seen.add( p ); C = []
	while st:
		a = st.pop(); C.append( a )
		for q in ADJ[ a ]:
			if q not in seen and q in D0 and D0[ q ] * D0[ p ] > 0 and abs( D0[ q ] ) >= 0.7: seen.add( q ); st.append( q )
	L = sum( l for a in C for q, l in ADJ[ a ].items() if q in set( C ) ) / 2
	if L >= 30: comps.append( ( C, L ) )
print( 'points', len( Y ), 'runs off the terrain', len( comps ) )
# (under trees the lidar lies over the terrain: a street drawn UNDER the terrain there is still wrong, one over it may be a bank)
# left out by hand: the interchange south of Järveküla built after the lidar flight (verdict 1725_8826)
# the service road on the quarry's edge 8473,-144 (walls.js shapes it again), Narva mnt's lane 3422 and 4254 (health score did not gain)
SKIP = { 21164, 22142, 28513, 29472, 3422, 4254, 33487, 33504, 37182, 38840, 33498, 33501, 37425, 38839 }
HOLD = { 25692, 25564, 35457 } # keep the map's heights (under trees, the terrain model has the bank: 1 : 4), what joins them eases to them
NEW = {}; rep = []
for C, L in sorted( comps, key = lambda c: - max( abs( D0[ p ] ) for p in c[ 0 ] ) * c[ 1 ] ):
	cx, cz = C[ len( C ) // 2 ]
	if PL and not any( any( math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < r for p in C ) for x, z, r in PL ): continue
	bl = sum( blocked( p ) for p in C ) / len( C ); li = [ ( lid( *p ), T[ p ] ) for p in C ]; li = [ ( a, b ) for a, b in li if a is not None ]
	ok = sum( abs( a - b ) < 0.7 for a, b in li ); low = sum( a < b - 0.7 for a, b in li )
	m = max( D0[ p ] for p in C ) if D0[ C[ 0 ] ] > 0 else min( D0[ p ] for p in C )
	why = 'blocked' if bl > 0.3 else 'no lidar' if len( li ) < len( C ) * 0.6 else 'left out' if any( w in SKIP for p in C for w in own[ p ] ) else 'lidar differs' if low > 0.15 * len( li ) or ( ok < 0.45 * len( li ) and not ( m < 0 and low < 0.05 * len( li ) ) ) else 'ok'
	rep.append( why ); print( '%-13s %8.1f %8.1f  %4.0f m  max %+.2f  agree %.2f low %.2f blocked %.2f ways %s' % ( why, cx, cz, L, m, ok / max( 1, len( li ) ), low / max( 1, len( li ) ), bl, sorted( { w for p in C for w in own[ p ] } )[ :8 ] ) )
	if why != 'ok': continue
	# the run and all that joins it while 0.12 m+ off
	st = list( C ); S = set( C )
	while st:
		a = st.pop()
		for q in ADJ[ a ]:
			if q not in S and q in D0 and abs( D0[ q ] ) > 0.12 and math.hypot( q[ 0 ] - cx, q[ 1 ] - cz ) < L + 200: S.add( q ); st.append( q )
	tgt = {}
	for p in S:
		a = lid( *p ); tgt[ p ] = a if a is not None and abs( a - T[ p ] ) < 0.5 else T[ p ]
	def near( p ): n = [ tgt[ q ] for q in ADJ[ p ] if q in tgt ]; return sum( n ) / len( n ) if n else tgt[ p ]
	for _ in range( 2 ): tgt = { p: ( 2 * tgt[ p ] + near( p ) ) / 3 for p in tgt }
	# distance along the road to what keeps its height
	dist = {}; hq = []; EASE = 60 if abs( m ) > 2 else 30
	for p in S:
		if blocked( p ): hq.append( ( 0.0, p ) )
		for q in ADJ[ p ]:
			if q not in S and ( q not in D0 or abs( D0[ q ] ) > 0.12 ): hq.append( ( 0.0, p ) )
	heapq.heapify( hq )
	while hq:
		a, p = heapq.heappop( hq )
		if a >= dist.get( p, 1e9 ): continue
		dist[ p ] = a
		if a < EASE:
			for q, l in ADJ[ p ].items():
				if q in S: heapq.heappush( hq, ( a + l, q ) )
	N1 = { p: Y[ p ] + ( tgt[ p ] - Y[ p ] ) * min( 1, dist.get( p, 1e9 ) / EASE ) for p in S }
	# a street steeper than 1 : 5 afterwards (and steeper than the map had it) is the bank beside the road, not the road: left out
	g = max( ( abs( N1[ p ] - N1.get( q, Y[ q ] ) ) / l for p in S for q, l in ADJ[ p ].items() if l > 2 and abs( N1[ p ] - N1.get( q, Y[ q ] ) ) > abs( Y[ p ] - Y[ q ] ) + 0.1 ), default = 0 )
	if g > 0.2: print( '   left out, grade %.2f' % g ); continue
	NEW.update( N1 )
print( { r: rep.count( r ) for r in set( rep ) } )
rows = {}
for w, P in WAY.items():
	if not any( p in NEW and abs( NEW[ p ] - Y[ p ] ) > 0.03 for p in P ): continue
	ks = list( P ); far = max( ks, key = lambda p: sum( ( p[ i ] - sum( q[ i ] for q in ks ) / len( ks ) ) ** 2 for i in ( 0, 1 ) ) ); ch = [ far ]; left = set( ks ) - { far }
	while left:
		c = ch[ -1 ]; cand = [ q for q in ADJ[ c ] if q in left ]; q = min( cand or left, key = lambda q: math.hypot( q[ 0 ] - c[ 0 ], q[ 1 ] - c[ 1 ] ) ); left.remove( q ); ch.append( q )
	ix = [ i for i, p in enumerate( ch ) if p in NEW and abs( NEW[ p ] - Y[ p ] ) > 0.03 ]
	rows[ str( w ) ] = [ [ round( P[ p ][ 0 ], 2 ), round( P[ p ][ 1 ], 2 ), round( NEW.get( p, Y[ p ] ), 2 ), round( Y[ p ] - NEW.get( p, Y[ p ] ), 2 ) ] for p in ch[ max( 0, ix[ 0 ] - 1 ):ix[ -1 ] + 2 ] ]
json.dump( rows, open( OUT, 'w' ), separators = ( ',', ':' ) ); print( 'ways', len( rows ), 'points', sum( map( len, rows.values() ) ) )
