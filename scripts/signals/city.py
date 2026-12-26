# The whole city's junctions from the photos: labels -> layout -> place -> here.
#   python3 scripts/signals/city.py     -> public/signals/city.json (cells of junctions, one mesh each; the faces' places in each atlas), public/signals/city-<n>.webp,
#                                          src/signals-own.json (where the map's guessed poles are left out: circles, less the poles that stay)
import json, math, sys, os, collections, glob, datetime, numpy as np, cv2
sys.path.insert( 0, 'scripts/signals' ); import place as P, layout as L, plates, boards as Bo
from plates import S
D = json.load( open( '.cache/sig/placed.json' ) ); LN = json.load( open( '.cache/sig/lone.json' ) ); HD = json.load( open( '.cache/sig/heads.json' ) ); SD = json.load( open( '.cache/sig/sides.json' ) ); J = { j[ 'name' ]: j for j in json.load( open( '.cache/sig/junctions.json' ) ) }; lab = L.read()
turn = lambda a, b: abs( ( a - b + 180 ) % 360 - 180 ); ax = lambda a, b: min( turn( a, b ), 180 - turn( a, b ) )
PIL = [ ( j[ 'c' ], j[ 'r' ] ) for j in json.load( open( 'src/signals-data.json' ) ).values() ]
I = []; seen = collections.defaultdict( list ); idx = collections.Counter()
AP = {}; lost = []
for k, a, g in P.structures():
	AP[ k ] = a; b = k.rstrip( 'bc' ); e = dict( n = k.split( '/' )[ 0 ], k = k, h = a[ 'h' ], g = g, src = str( a[ 'shot' ] ), at = str( a.get( 'at' ) ), truss = 'truss' in lab.get( k, {} ).get( 'flags', () ) )
	if P.beamy( g ):
		r = D.get( '%s@%s' % ( k, g[ 'a' ] ) )
		if not r: continue
		C = g[ 'posts' ]; e.update( beam = 1, posts = r[ 'posts' ], line = r[ 'line' ], score = r[ 'score' ], road = r[ 'road' ] )
	else:
		r = LN.get( b ); i = idx[ b ]; idx[ b ] += 1
		hd = ( HD.get( b ) or [] )[ i:i + 1 ]
		if hd and hd[ 0 ][ 'score' ] > 8 and hd[ 0 ][ 'road' ] < .3: e.update( beam = 0, posts = [ hd[ 0 ][ 'at' ] ], score = 9 if hd[ 0 ][ 'score' ] > 16 else 3, road = 0 ) # (heads.py: the shadow of the lamps themselves)
		elif not r or not r[ 'at' ][ i ]: lost.append( k ); continue
		else: e.update( beam = 0, posts = [ r[ 'at' ][ i ] ], score = min( r[ 'score' ], 3 ), road = 0 )
	q = e[ 'posts' ]; e[ 'm' ] = [ sum( v[ i ] for v in q ) / len( q ) for i in ( 0, 1 ) ]
	if e[ 'beam' ] and math.dist( *e[ 'line' ] ) > 33: print( 'too wide, left out', k ); continue
	if any( math.dist( e[ 'm' ], c ) < r - 2 for c, r in PIL ): continue
	I.append( e )
print( len( I ), 'portals and poles;', len( lost ), 'poles without a place', lost )
# seen from two clusters or two drives: one stays
keep = []; I.sort( key = lambda e: ( - e[ 'beam' ], - len( e[ 'posts' ] ), - e[ 'score' ] ) ); dup = 0
for e in I:
	bad = False
	for f in keep:
		if turn( e[ 'h' ], f[ 'h' ] ) > 40 or math.dist( e[ 'm' ], f[ 'm' ] ) > 30: continue
		if e[ 'beam' ] and f[ 'beam' ]:
			r = math.radians( f[ 'h' ] ); dx, dz = e[ 'm' ][ 0 ] - f[ 'm' ][ 0 ], e[ 'm' ][ 1 ] - f[ 'm' ][ 1 ]; al = abs( dx * math.sin( r ) - dz * math.cos( r ) ); ln = lambda q: [ q[ 'line' ][ i ][ 0 ] * math.cos( r ) + q[ 'line' ][ i ][ 1 ] * math.sin( r ) for i in ( 0, 1 ) ]; A, B = sorted( ln( e ) ), sorted( ln( f ) ); ov = min( A[ 1 ], B[ 1 ] ) - max( A[ 0 ], B[ 0 ] )
			w = ov / max( .1, min( A[ 1 ] - A[ 0 ], B[ 1 ] - B[ 0 ] ) ); own = e[ 'k' ].rstrip( 'bc' ) == f[ 'k' ].rstrip( 'bc' )
			if ( al < 1.5 or abs( e[ 'g' ][ 'a' ] - f[ 'g' ][ 'a' ] ) < 2.5 and al < 12 ) and w > .35 if own else al < 7 and w > .35 or al < 12.5 and w > .7: bad = True
		elif min( math.dist( p, q ) for p in e[ 'posts' ] for q in f[ 'posts' ] ) < ( 2.0 if e[ 'k' ].rstrip( 'bc' ) == f[ 'k' ].rstrip( 'bc' ) else 2.4 ): bad = True
	if bad: dup += 1
	else: keep.append( e )
# two directions on one shadow: only one of them stands there; the other goes where its photos put it (and they put a portal 3 m short)
moved = 0; BM = [ e for e in keep if e[ 'beam' ] ]
for i, e in enumerate( BM ):
	for f in BM[ :i ]:
		if turn( e[ 'h' ], f[ 'h' ] ) < 140 or math.dist( e[ 'm' ], f[ 'm' ] ) > 12: continue
		r = math.radians( f[ 'h' ] ); al = abs( ( e[ 'm' ][ 0 ] - f[ 'm' ][ 0 ] ) * math.sin( r ) - ( e[ 'm' ][ 1 ] - f[ 'm' ][ 1 ] ) * math.cos( r ) )
		if al > 1.6: continue
		w = min( ( e, f ), key = lambda v: v[ 'score' ] ); a = AP[ w[ 'k' ] ]; g = w[ 'g' ]; C, e0, e1 = P.ends( g ); w.update( posts = [ list( P.world( a, g[ 'a' ] + 3, c ) ) for c in C ], line = [ list( P.world( a, g[ 'a' ] + 3, c ) ) for c in ( e0, e1 ) ], score = 0 ); w[ 'm' ] = [ sum( v[ i2 ] for v in w[ 'posts' ] ) / len( C ) for i2 in ( 0, 1 ) ]; moved += 1
print( moved, 'portals taken off another one\'s shadow' )
# a beam's post in the middle of a carriageway would stop every car: move it to the kerb, at most 4.4 m, or leave the portal out
out = 0; gone = collections.Counter()
for e in list( keep ):
	if not e[ 'beam' ]: continue
	x, z = e[ 'm' ]; M = P.asphalt( x, z ); 
	if not M.any(): continue
	d = cv2.distanceTransform( 1 - M, cv2.DIST_L2, 3 ) / 10; yy, xx = np.mgrid[ -44:45, -44:45 ] / 10
	for i, p in enumerate( e[ 'posts' ] ):
		a, b = int( round( ( p[ 0 ] - x + P.HALF ) * 10 ) ), int( round( ( p[ 1 ] - z + P.HALF ) * 10 ) )
		if not ( 46 < a < M.shape[ 1 ] - 46 and 46 < b < M.shape[ 0 ] - 46 ): continue
		c = np.hypot( xx, yy ) + 9 * ( d[ b - 44:b + 45, a - 44:a + 45 ] < .25 ); q = int( c.argmin() )
		if c.flat[ q ] > 6.5: e[ 'posts' ][ i ] = None; continue
		n = [ p[ 0 ] + float( xx.flat[ q ] ), p[ 1 ] + float( yy.flat[ q ] ) ]
		for t in e[ 'line' ]:
			if math.dist( t, p ) < .3: t[ 0 ], t[ 1 ] = n
		e[ 'posts' ][ i ] = n
	if None in e[ 'posts' ]:
		s = [ i for i, p in enumerate( e[ 'posts' ] ) if p is None ]
		if len( e[ 'posts' ] ) - len( s ) < 1: keep.remove( e ); out += 1
		else: e[ 'float' ] = s; e[ 'posts' ] = [ p or [ *w, 0 ] for p, w in zip( e[ 'posts' ], [ e[ 'line' ][ 0 if i == 0 else 1 ] for i in range( len( e[ 'posts' ] ) ) ] ) ]; gone[ 'one foot' ] += 1
print( dup, 'seen twice;', out, 'portals without a place off the asphalt;', dict( gone ) )
# ---- faces
plates.common(); Bo.small()
for e in keep:
	for b in e[ 'g' ][ 'beam' ]: seen[ b[ 1 ] ].append( ( b[ 3 ], b[ 4 ] ) )
	for i, n in e[ 'g' ][ 'on' ]:
		for f in n[ 'above' ] + n[ 'low' ] + [ s[ 1 ] for s in n[ 'side' ] ] : seen[ f ]
for f in seen: Bo.board( f, seen[ f ] )
base = [ 'pR', 'pG', 'o', 'oL', 'oS', 'oR', 'oSR', 'oSL', 'white' ]
# ---- junctions, their lights' groups and stages
JN = collections.defaultdict( list )
for e in keep: JN[ e[ 'n' ] ].append( e )
R2 = lambda p: [ round( p[ 0 ], 2 ), round( p[ 1 ], 2 ), *p[ 2: ] ]
def month( t ):
	try: return datetime.datetime.fromtimestamp( int( float( t ) ), datetime.UTC ).strftime( '%Y-%m' )
	except ValueError: return t[ :7 ]
def gantry( e, grp ):
	g = e[ 'g' ]; C = g[ 'posts' ]; o = dict( h = round( e[ 'h' ], 1 ), posts = [ R2( p ) for p in e[ 'posts' ] ], src = e[ 'src' ], at = month( e[ 'at' ] ) ); sig = lambda f: 'sig:%s:%s' % ( f, grp( f ) ) if f[ 0 ] == 'o' and f in base else f
	if e[ 'score' ] < 4: o[ 'guess' ] = 1
	if e[ 'truss' ]: o[ 'truss' ] = 1
	sh = 0
	if e[ 'beam' ]:
		X = list( C ); a, b = e[ 'line' ]
		if g[ 'arm' ] is not None: o[ 'arm' ] = R2( min( ( a, b ), key = lambda q: - math.dist( q, e[ 'posts' ][ 0 ][ :2 ] ) ) ); X.append( g[ 'arm' ] )
		ov = g.get( 'over' ) or ()
		if ov and ov[ 0 ] is not None: o[ 'posts' ].insert( 0, [ *R2( a ), 0 ] ); X.insert( 0, ov[ 0 ] ); sh = 1
		if len( ov ) > 1 and ov[ 1 ] is not None: o[ 'posts' ].append( [ *R2( b ), 0 ] ); X.append( ov[ 1 ] )
		B = [ [ c, f, up, S[ f ].w if f not in base else .34, S[ f ].h if f not in base else 1 ] for c, f, up, *_ in g[ 'beam' ] ]; B.sort( key = lambda b: b[ 0 ] )
		for _ in range( 40 ): # nothing hangs over its neighbour
			for p, q in zip( B, B[ 1: ] ):
				if abs( p[ 2 ] - q[ 2 ] ) > ( p[ 4 ] + q[ 4 ] ) / 2: continue
				v = ( p[ 3 ] + q[ 3 ] ) / 2 + .05 - ( q[ 0 ] - p[ 0 ] )
				if v > 0: p[ 0 ] -= v / 2; q[ 0 ] += v / 2
		o[ 'beam' ] = []
		for c, f, up, *_ in B:
			i = 0
			if len( X ) > 2:
				while i + 2 < len( X ) and c > X[ i + 1 ]: i += 1
			t = i + min( .985, max( .012, ( c - X[ i ] ) / ( X[ i + 1 ] - X[ i ] ) ) ); q = [ round( t, 3 ), sig( f ) ]
			if up: q.append( round( float( np.clip( up, -.6, 1.4 ) ), 2 ) )
			o[ 'beam' ].append( q )
	o[ 'on' ] = []
	for i, n in g[ 'on' ]:
		for q, ( aside, l ) in enumerate( n[ 'H' ] ):
			lo = [ '@%.2f' % max( .5, 2.2 - .74 * min( 2, len( n[ 'low' ] ) ) ) ] + n[ 'low' ][ :2 ] + [ '@2.3' ] if q == 0 and n[ 'low' ] else []; o[ 'on' ].append( [ i + sh, aside, lo + [ sig( l[ 0 ][ 1 ] ) ] + ( n[ 'above' ][ :3 ] if q == 0 else [] ) ] )
		for d, f, up in n[ 'side' ]: o[ 'on' ].append( [ i + sh, round( float( np.clip( d, -.8, .8 ) ), 2 ), [ '@%.2f' % ( 2.6 + max( 0, up ) ), f ] ] )
	if not o[ 'on' ]: del o[ 'on' ]
	if e.get( 'sides' ): o[ 'side' ] = [ [ i + sh, turn_, it, y, d ] for i, turn_, it, y, d in e[ 'sides' ] ]
	return o
# what looks another way on the same posts (sides.py): the pedestrians' lights, the crossing drivers' lights
WALK = []; HEADS = [ ( e[ 'h' ], p ) for e in keep for i, n in e[ 'g' ][ 'on' ] for p in [ e[ 'posts' ][ i ] ] if p and len( p ) < 3 ]; cnt = collections.Counter()
def sides( e, axis ):
	out = []; g = e[ 'g' ]; b = e[ 'k' ].rstrip( 'bc' )
	for i, n in g[ 'on' ]:
		p = e[ 'posts' ][ i ]; F = []
		if not p or len( p ) > 2: continue
		for t, dc in n.get( 'ids', [] ):
			for s in SD.get( '%s#%d' % ( b, t ), [] ):
				k, look = s[ 'k' ][ 0 ][ 0 ]; d = s[ 'dx' ] + dc
				if s[ 'n' ] < 2 and s[ 'of' ] > 1 or s[ 'n' ] < .2 * s[ 'of' ] or abs( d ) > .66 or abs( s[ 'dy' ] ) > .45: continue
				kind = 'ped' if k == 'ped' or k == 'car' and look == 'side' and s[ 'h' ] < .79 else 'car' if k == 'car' else None
				if kind: F.append( ( kind, look, d, s[ 'dy' ], s[ 'n' ] ) )
		for kind, look, d, dy, m in sorted( F, key = lambda q: - q[ 4 ] ):
			side = 1 if d > .1 else -1 if d < -.1 else ( 1 if g[ 'posts' ][ i ] < 0 else -1 ); turn_ = 2 if look == 'back' else 0 if look == 'front' else side; face = ( e[ 'h' ] + { 0: 180, 1: 90, -1: -90, 2: 0 }[ turn_ ] ) % 360 # the way it looks
			if any( q[ 0 ] == kind and math.dist( q[ 2 ], p ) < 2.2 and turn( q[ 1 ], face ) < 50 for q in WALK ): cnt[ 'twice' ] += 1; continue
			if kind == 'car' and any( math.dist( q, p ) < 2.6 and turn( ( h + 180 ) % 360, face ) < 50 for h, q in HEADS ): cnt[ 'has its own post' ] += 1; continue
			grp = axis( e, kind, turn_, face )
			if not grp: cnt[ 'no road for it' ] += 1; continue
			WALK.append( ( kind, face, p ) ); cnt[ kind ] += 1; y = round( 2.77 + float( np.clip( dy, -.35, .35 ) ), 2 ); out.append( [ i, turn_, 'ped:' + grp if kind == 'ped' else 'sig:o:' + grp, y, round( d, 2 ) if turn_ in ( 0, 2 ) else 0 ] )
	return out
out = {}
for n, E in JN.items():
	A = [] # axes: roads that go through together
	for e in sorted( E, key = lambda e: - e[ 'beam' ] ):
		i = min( range( len( A ) ), key = lambda i: ax( A[ i ][ 0 ], e[ 'h' ] ), default = None )
		if i is None or ax( A[ i ][ 0 ], e[ 'h' ] ) > 38: A.append( [ e[ 'h' ], [] ] ); i = len( A ) - 1
		A[ i ][ 1 ].append( e ); e[ 'ax' ] = 'ABCDEF'[ i ]
	def axis( e, kind, turn_, face ):
		me = 'ABCDEF'.index( e[ 'ax' ] )
		if kind == 'ped' and turn_ in ( 1, -1 ): return e[ 'ax' ] + 'p' # they cross the road this light stands at
		if kind == 'car' and turn_ == 2: return e[ 'ax' ]
		o = [ i for i in range( len( A ) ) if i != me and ax( A[ i ][ 0 ], e[ 'h' ] + 90 ) < 50 ]
		if not o: return None
		i = min( o, key = lambda i: ax( A[ i ][ 0 ], e[ 'h' ] + 90 ) ); return 'ABCDEF'[ i ] + ( 'p' if kind == 'ped' else '' )
	for e in E: e[ 'sides' ] = sides( e, axis )
	G = [ gantry( e, lambda f, e = e: e[ 'ax' ] + ( 'L' if f == 'oL' else '' ) ) for e in E ]; used = { it.split( ':' )[ 2 ] for g in G for it in [ b[ 1 ] for b in g.get( 'beam', [] ) ] + [ v for o in g.get( 'on', [] ) for v in o[ 2 ] ] if it.startswith( 'sig:' ) } | { s[ 2 ].split( ':' )[ -1 ] for g in G for s in g.get( 'side', [] ) }; st = []
	for i in range( len( A ) ):
		q = 'ABCDEF'[ i ]
		if q in used: st.append( [ [ q ], 36 if i == 0 else 26 ] )
		if q + 'L' in used: st.append( [ [ q + 'L' ], 14 ] )
	if len( st ) == 1: st.append( [ [], 24 ] ) # (a crossing on foot: the street waits)
	beside = { q: { b[ 'ax' ] for a in E if a[ 'ax' ] == q for b in E if ax( a[ 'h' ], b[ 'h' ] ) < 30 } for q in 'ABCDEF' }
	for q in sorted( used ): # people cross a road while another one drives (the turning cars give way), or while all wait
		if q[ -1 ] == 'p': max( [ s for s in st if not any( v[ 0 ] in beside[ q[ 0 ] ] and v[ -1 ] != 'p' for v in s[ 0 ] ) and not any( v[ -1 ] == 'L' for v in s[ 0 ] ) ] or [ st.append( [ [], 24 ] ) or st[ -1 ] ], key = lambda s: s[ 1 ] )[ 0 ].append( q )
	out[ n ] = dict( name = n, stages = st, gantries = G, c = J[ n ][ 'c' ] )
# ---- the five junctions built by hand (src/signals-data.json): their posts get the same other heads
TR = __import__( 'pyproj' ).Transformer.from_crs( 4326, 3301, always_xy = True ); PD = json.load( open( 'src/signals-data.json' ) )
for j in PD.values():
	mine = lambda g: { it.split( ':' )[ 2 ] for it in [ b[ 1 ] for b in g.get( 'beam', [] ) ] + [ v for o in g.get( 'on', [] ) for v in o[ 2 ] ] if it.startswith( 'sig:' ) }; road = lambda h, d = 30: { q for g in j[ 'gantries' ] if ax( g[ 'h' ], h ) < d for q in mine( g ) }
	for g in j[ 'gantries' ]: g.pop( 'side', None )
	st = j[ 'stages' ] = [ [ [ q for q in s[ 0 ] if q[ -1 ] != 'p' ], s[ 1 ] ] for s in j[ 'stages' ] if any( q[ -1 ] != 'p' for q in s[ 0 ] ) ]
	def walkers( h ): # the group that crosses the road of heading h: in the longest stage without that road's cars
		R = road( h ); q = [ s for s in st if not R & set( s[ 0 ] ) ] or [ st.append( [ [], 20 ] ) or st[ -1 ] ]; s = max( q, key = lambda s: s[ 1 ] ); n = next( ( v for v in s[ 0 ] if v[ -1 ] == 'p' ), 'w%dp' % st.index( s ) )
		if n not in s[ 0 ]: s[ 0 ].append( n )
		return n
	n = next( n for n, v in PD.items() if v is j ); F = [ ( lambda e, n: ( e - 542000, 6589000 - n ) )( *TR.transform( *f[ 'geometry' ][ 'coordinates' ] ) ) for f in json.load( open( '.cache/sig/%s-features.json' % n ) ) if 'traffic-light--pedestrians' in f[ 'object_value' ] ] # (read by hand before sides.py was: Mapillary's own points of pedestrians' lights)
	for g in j[ 'gantries' ]:
		P_ = [ ( k, q ) for k, q in enumerate( g[ 'posts' ] ) if len( q ) < 3 ]; r = math.radians( g[ 'h' ] ); right = lambda q: ( q[ 0 ] - j[ 'c' ][ 0 ] ) * math.cos( r ) + ( q[ 1 ] - j[ 'c' ][ 1 ] ) * math.sin( r )
		for k, q in P_:
			if sum( math.dist( f, q ) < 3.2 for f in F ) < 2 or any( m[ 0 ] == 'ped' and math.dist( m[ 2 ], q ) < 2.2 for m in WALK ): continue
			mid = [ sum( p[ i ] for _, p in P_ ) / len( P_ ) for i in ( 0, 1 ) ]; t_ = -1 if ( right( q ) > right( mid ) if len( P_ ) > 1 else right( q ) > 0 ) else 1; WALK.append( ( 'ped', 0, q ) ); cnt[ 'pilots' ] += 1
			g.setdefault( 'side', [] ).append( [ k, t_, 'ped:' + walkers( g[ 'h' ] ), 2.7, 0 ] )
	U = { v[ 2 ].split( ':' )[ -1 ] for g in j[ 'gantries' ] for v in g.get( 'side', [] ) } # (groups nobody shows go again)
	for s in st: s[ 0 ] = [ q for q in s[ 0 ] if q[ -1 ] != 'p' or q in U ]
	while st and not st[ -1 ][ 0 ]: st.pop()
json.dump( PD, open( 'src/signals-data.json', 'w' ), separators = ( ',', ':' ), ensure_ascii = False )
# ---- cells: junctions within 170 m make one mesh
todo = sorted( out, key = lambda n: ( out[ n ][ 'c' ][ 0 ] // 400, out[ n ][ 'c' ][ 1 ] ) ); cells = []
while todo:
	n = todo[ 0 ]; q = [ m for m in todo if math.dist( out[ m ][ 'c' ], out[ n ][ 'c' ] ) < 170 ]; todo = [ m for m in todo if m not in q ]; c = [ round( sum( out[ m ][ 'c' ][ i ] for m in q ) / len( q ) ) for i in ( 0, 1 ) ]
	cells.append( dict( name = n, c = c, r = round( max( math.dist( p[ :2 ], c ) for m in q for g in out[ m ][ 'gantries' ] for p in g[ 'posts' ] ) ) + 5, j = [ out[ m ] for m in q ] ) )
print( 'other heads', dict( cnt ) )
def faces( cs ): return set( base ) | { it for c in cs for j in c[ 'j' ] for g in j[ 'gantries' ] for it in [ b[ 1 ] for b in g.get( 'beam', [] ) ] + [ v for o in g.get( 'on', [] ) for v in o[ 2 ] ] if not it.startswith( 'sig:' ) and not ( it[ 0 ] == '@' and it[ 1 ].isdigit() ) }
ALL = dict( S ); atl = []; [ os.remove( f ) for f in glob.glob( 'public/signals/city-*.webp' ) ]
def split( cs ):
	F = faces( cs ); S.clear(); S.update( { f: ALL[ f ] for f in F } ); Q, H = plates.pack( 1024 )
	if H > 1024 and len( cs ) > 1:
		s = [ max( c[ 'c' ][ i ] for c in cs ) - min( c[ 'c' ][ i ] for c in cs ) for i in ( 0, 1 ) ]; i = int( s[ 1 ] > s[ 0 ] ); cs = sorted( cs, key = lambda c: c[ 'c' ][ i ] ); m = len( cs ) // 2; split( cs[ :m ] ); split( cs[ m: ] ); return
	assert H <= 2048; H2 = 256
	while H2 < H: H2 *= 2
	im = np.zeros( ( H2, 1024, 3 ), np.uint8 )
	for n, ( x, y ) in Q.items(): t = S[ n ]; a = np.frombuffer( t.im.get_data(), np.uint8 ).reshape( t.H, t.im.get_stride() // 4, 4 )[ :, :t.W, :3 ]; b = cv2.copyMakeBorder( a, 4, 4, 4, 4, cv2.BORDER_REPLICATE ); im[ y - 4:y + t.H + 4, x - 4:x + t.W + 4 ] = b
	k = len( atl ); cv2.imwrite( 'public/signals/city-%d.webp' % k, im, [ cv2.IMWRITE_WEBP_QUALITY, 86 ] ); atl.append( dict( w = 1024, h = H2, t = { n: [ *Q[ n ], S[ n ].W, S[ n ].H, round( S[ n ].w, 3 ), round( S[ n ].h, 3 ) ] for n in S } ) ); print( 'atlas', k, len( cs ), 'cells', len( F ), 'faces', H )
	for c in cs: c[ 'a' ] = k
split( cells )
json.dump( dict( atlas = atl, cells = cells ), open( 'public/signals/city.json', 'w' ), separators = ( ',', ':' ), ensure_ascii = False )
# ---- the map's own poles: gone where a real one of that direction stands near, else they stay
own = []; stay = 0; tot = 0; circ = []
for n, j in out.items():
	q = J[ n ]; Hs = [ ( g[ 'h' ], g[ 'posts' ] ) for g in j[ 'gantries' ] ]; r = q[ 'r' ] + 8; circ.append( [ round( q[ 'c' ][ 0 ] ), round( q[ 'c' ][ 1 ] ), round( r ) ] )
near = [ ( g[ 'h' ], p ) for j in out.values() for g in j[ 'gantries' ] for p in g[ 'posts' ] ]; NX = np.array( [ [ h, p[ 0 ], p[ 1 ] ] for h, p in near ] )
for x, z, yaw in json.load( open( '.cache/sig/poles.json' ) ):
	if not any( math.dist( c[ :2 ], ( x, z ) ) < c[ 2 ] for c in circ ): continue
	tot += 1; h = - math.degrees( yaw ); d = np.hypot( NX[ :, 1 ] - x, NX[ :, 2 ] - z ); t = np.abs( ( NX[ :, 0 ] - h + 180 ) % 360 - 180 )
	if not ( ( ( d < 34 ) & ( t < 45 ) ) | ( d < 1.2 ) ).any(): own.append( [ round( x ), round( z ) ] ); stay += 1
json.dump( dict( v = __import__( 'hashlib' ).md5( open( 'public/signals/city.json', 'rb' ).read() ).hexdigest()[ :8 ], c = circ, stay = own ), open( 'src/signals-own.json', 'w' ), separators = ( ',', ':' ) )
g = [ g for j in out.values() for g in j[ 'gantries' ] ]; print( len( out ), 'junctions', len( cells ), 'cells', len( g ), 'gantries', sum( 'beam' in v for v in g ), 'with a beam', sum( 'guess' in v for v in g ), 'a guess; map poles in reach', tot, 'stay', stay, '; city.json', os.path.getsize( 'public/signals/city.json' ), 'own', os.path.getsize( 'src/signals-own.json' ), 'atlases', sum( os.path.getsize( f ) for f in glob.glob( 'public/signals/city-*.webp' ) ) )
