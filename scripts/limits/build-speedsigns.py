# Where the speed limit signs stand (Martin, 26 Dec 2026: "as they really are"): rows of type 6..24 in public/roadsigns.json (types: src/raceway.js, above `speedPlates`).
#   python3 scripts/limits/build-limits.py; python3 scripts/limits/fetch-signs.py; python3 scripts/limits/build-speedsigns.py     (after build-roadsigns.py and build-bans.py, which keep only their own types)
# 1 Mapillary: seen since 2021 in three photos or more, beside a street of the game that runs its way, and its number is the street's number there (build-limits.py) - else it is somebody else's sign or out of date.
# 2 OSM's traffic_sign=maxspeed points with a direction. 3 by the rule, where a driver comes from one limit into another and no sign was found: a guess of the place, not of the number.
import json, math, os, sys, collections, pickle
sys.path[ :0 ] = [ 'scripts/paint', 'scripts/limits' ]; import citydata as C
from pyproj import Transformer
T = Transformer.from_crs( 4326, 3301, always_xy = True ); RAD = math.pi / 180
grid = lambda: collections.defaultdict( list ); diff = lambda a, b: abs( ( a - b + 180 ) % 360 - 180 )
def near( G, x, z, r = 1 ): return [ v for i in range( -r, r + 1 ) for k in range( -r, r + 1 ) for v in G.get( ( int( x // 40 ) + i, int( z // 40 ) + k ), () ) ]
def put( G, a, b, v ):
	n = int( math.dist( a, b ) // 20 ) + 1
	for k in { ( int( ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t / n ) // 40 ), int( ( a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t / n ) // 40 ) ) for t in range( n + 1 ) }: G[ k ].append( v )
def seg( p, a, b ):
	dx, dz = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]; l = math.hypot( dx, dz ) or 1e-6; t = max( 0, min( l, ( ( p[ 0 ] - a[ 0 ] ) * dx + ( p[ 1 ] - a[ 1 ] ) * dz ) / l ) ); q = ( a[ 0 ] + dx / l * t, a[ 1 ] + dz / l * t ); return math.dist( p, q ), q, dx / l, dz / l
G = grid() # the game's own carriageways
for _, _, ch in C.chunks():
	for w in ch.get( 'w', [] ):
		if w[ 0 ] > 3 or w[ 10 ] or w[ 4 ] == 2: continue # (not trams, tunnels)
		f = w[ 7 ]
		for i in range( 0, len( f ) - 3, 2 ):
			if math.dist( f[ i:i + 2 ], f[ i + 2:i + 4 ] ) > .05: put( G, f[ i:i + 2 ], f[ i + 2:i + 4 ], ( f[ i:i + 2 ], f[ i + 2:i + 4 ], w[ 1 ], w[ 3 ], w[ 4 ] ) )
def lane( p, h, reach ): # the carriageway beside p that goes the way h: ( middle, half width, exact heading, one-way, on a bridge )
	best = None; dx, dz = math.sin( h * RAD ), -math.cos( h * RAD )
	for a, b, wd, ow, br in near( G, *p ):
		d, q, ux, uz = seg( p, a, b ); c = ux * dx + uz * dz
		if abs( c ) < .8 or ow and c < 0: continue
		d -= wd / 2
		if d < reach and ( best is None or d < best[ 0 ] ): s = 1 if c > 0 else -1; best = ( d, q, wd / 2, math.degrees( math.atan2( ux * s, -uz * s ) ) % 360, ow, br )
	return best and best[ 1: ]
P = pickle.load( open( '.cache/osm/pieces.pkl', 'rb' ) ); K = grid()
for q in P: put( K, q[ 'p' ], q[ 'q' ], q )
def ty( q ): return q[ 'w' ][ 'tags' ].get( 'maxspeed:type', '' ) + q[ 'w' ][ 'tags' ].get( 'source:maxspeed', '' ) + q[ 'w' ][ 'tags' ].get( 'zone:maxspeed', '' )
def sort( q, v ): # what kind of a limit: 'yard', 'zone' or '' a plain disc
	return 'yard' if v == 20 and q[ 'h' ] in ( 'living_street', 'service', 'residential' ) and 'zone' not in ty( q ) or q[ 'h' ] == 'living_street' and v and v <= 20 else 'zone' if v in ( 20, 30 ) and ( 'zone' in ty( q ) or q[ 'h' ] in ( 'residential', 'unclassified' ) ) else ''
def street( p, h, reach = 9 ): # OSM's piece there that goes the way h: ( piece, limit )
	best = None; dx, dz = math.sin( h * RAD ), -math.cos( h * RAD )
	for q in near( K, *p ):
		d, _, ux, uz = seg( p, q[ 'p' ], q[ 'q' ] ); c = ux * dx + uz * dz; v = q[ 'v' ][ 0 if c > 0 else 1 ]
		if abs( c ) < .8 or not v: continue
		d -= q[ 'hw' ]
		if d < reach and ( best is None or d < best[ 0 ] ): best = ( d, q, v )
	return best and best[ 1: ]
out = []; why = collections.Counter(); wrong = []
S = grid()
def stand( L, t, src, side = 1 ):
	m, hw, h, ow, br = L; d = ( math.sin( h * RAD ), -math.cos( h * RAD ) ); e = ( -d[ 1 ], d[ 0 ] ); p = ( m[ 0 ] + e[ 0 ] * ( hw + .9 ) * side, m[ 1 ] + e[ 1 ] * ( hw + .9 ) * side )
	if any( o[ 3 ] == t and math.dist( o[ :2 ], p ) < 30 and diff( o[ 4 ], h ) < 40 for o in near( S, *p ) ): why[ src, 'one stands there' ] += 1; return
	o = [ round( p[ 0 ], 2 ), round( p[ 1 ], 2 ), round( math.atan2( -d[ 0 ], -d[ 1 ] ), 3 ), t, h, src ]; out.append( o ); S[ int( p[ 0 ] // 40 ), int( p[ 1 ] // 40 ) ].append( o ); why[ src, 'stands' ] += 1
ZONE = { 20: 17, 30: 18, 40: 19 }
def kind( name ): # Mapillary's name -> ( type or None, number, 'disc' | 'zone' | 'endzone' | 'yard' | 'endyard' )
	if name.startswith( 'regulatory--maximum-speed-limit-' ): v = int( name.split( '-' )[ 5 ] ); return v, 'disc'
	return { 'regulatory--speed-limit-zone--g1': ( 0, 'zone' ), 'regulatory--end-of-speed-limit-zone--g2': ( 0, 'endzone' ), 'information--living-street--g1': ( 20, 'yard' ), 'information--end-of-living-street--g1': ( 20, 'endyard' ) }.get( name, ( 0, None ) )
D = {}
for l in open( '.cache/sig/limits.jsonl' ):
	if l.endswith( '\n' ):
		for o in json.loads( l )[ 1 ]:
			if o[ 6 ] >= '2021' and o[ 4 ] >= 3 and o[ 3 ] is not None: D[ o[ 7 ] ] = o
def ahead( L, m ): h = L[ 2 ] * RAD; return ( L[ 0 ][ 0 ] + math.sin( h ) * m, L[ 0 ][ 1 ] - math.cos( h ) * m )
def judge( p, h, v, k, src, n, last ):
	L = lane( p, h, 9 )
	if not L: why[ src, 'no street of ours beside it' ] += 1; return
	h = L[ 2 ]; A = [ s for s in ( street( ahead( L, m ), h ) for m in ( 4, 18, 32 ) ) if s ]; Z = [ s for s in ( street( ahead( L, -m ), h ) for m in ( 4, 18, 32 ) ) if s ]
	e = ( math.cos( h * RAD ), math.sin( h * RAD ) ); right = ( p[ 0 ] - L[ 0 ][ 0 ] ) * e[ 0 ] + ( p[ 1 ] - L[ 0 ][ 1 ] ) * e[ 1 ]
	if right < 0 and not L[ 3 ]: why[ src, 'on the left of a two-way street' ] += 1; return
	side = 1 if right > 0 else -1; t = None
	if k == 'disc':
		if not any( s[ 1 ] == v for s in A ):
			why[ src, 'another number than the street has' ] += 1
			if A: wrong.append( ( v, A[ 0 ][ 1 ], A[ 0 ][ 0 ][ 'w' ][ 'tags' ].get( 'name' ), A[ 0 ][ 0 ][ 'src' ], round( p[ 0 ] ), round( p[ 1 ] ), n, last ) )
			return
		t = 5 + v // 10 if v % 10 == 0 and 10 <= v <= 110 else None
		if v in ZONE and any( s[ 1 ] == v and 'zone' in ty( s[ 0 ] ) for s in A ): t = ZONE[ v ] # (a zone's plate holds the same disc)
	elif k == 'zone': t = next( ( ZONE[ s[ 1 ] ] for s in A if s[ 1 ] in ZONE ), None )
	elif k == 'endzone': t = next( ( ZONE[ s[ 1 ] ] + 3 for s in Z if s[ 1 ] in ZONE ), None )
	elif k == 'yard': t = 23 if any( s[ 1 ] <= 20 for s in A ) else None
	elif k == 'endyard': t = 24 if any( s[ 1 ] <= 20 for s in Z ) else None
	if t is None: why[ src, 'does not fit the street', k ] += 1; return
	stand( L, t, src, side )
for o in sorted( D.values(), key = lambda o: ( -o[ 4 ], o[ 7 ] ) ):
	v, k = kind( o[ 2 ] )
	if k: judge( o[ :2 ], ( o[ 3 ] + 180 ) % 360, v, k, 'photo', o[ 4 ], o[ 6 ] )
E = json.load( open( '.cache/osm/roads.json' ) )[ 'elements' ]; way = {}
for e in E:
	if e[ 'type' ] == 'way':
		for i, n in enumerate( e[ 'nodes' ] ): way.setdefault( n, ( e, i ) )
N = {}
for e in E:
	if e[ 'type' ] == 'node': x, n = T.transform( e[ 'lon' ], e[ 'lat' ] ); N[ e[ 'id' ] ] = ( x - 542000, 6589000 - n )
for e in E:
	t = e.get( 'tags', {} )
	if e[ 'type' ] != 'node' or t.get( 'traffic_sign' ) != 'maxspeed' or not t.get( 'maxspeed', '' ).isdigit(): continue
	d = t.get( 'direction', t.get( 'traffic_sign:direction' ) ); h = None
	if d in ( 'forward', 'backward' ) and e[ 'id' ] in way:
		w, i = way[ e[ 'id' ] ]; a, b = N[ w[ 'nodes' ][ max( 0, i - 1 ) ] ], N[ w[ 'nodes' ][ min( len( w[ 'nodes' ] ) - 1, i + 1 ) ] ]; h = math.degrees( math.atan2( b[ 0 ] - a[ 0 ], -( b[ 1 ] - a[ 1 ] ) ) ) % 360 + ( 180 if d == 'backward' else 0 )
	elif d and d.lstrip( '-' ).isdigit(): h = float( d ) + 180 # (the way its face looks)
	if h is None: why[ 'osm', 'no direction' ] += 1; continue
	p = N[ e[ 'id' ] ]
	if e[ 'id' ] in way: # a point on the street itself: to its right
		L = lane( p, h % 360, 9 )
		if L: c = L[ 2 ] * RAD; p = ( L[ 0 ][ 0 ] + math.cos( c ) * ( L[ 1 ] + 1 ), L[ 0 ][ 1 ] + math.sin( c ) * ( L[ 1 ] + 1 ) )
	judge( p, h % 360, int( t[ 'maxspeed' ] ), 'disc', 'osm', 0, '' )
# by the rule. The directed pieces that leave and reach a node
IN, OUT = collections.defaultdict( list ), collections.defaultdict( list )
for q in P:
	for d in ( 0, 1 ):
		if d and q[ 'ow' ] == 1 or not d and q[ 'ow' ] == -1: continue
		a, b = ( q[ 'a' ], q[ 'b' ] ) if not d else ( q[ 'b' ], q[ 'a' ] ); s = -1 if d else 1; h = math.degrees( math.atan2( ( q[ 'q' ][ 0 ] - q[ 'p' ][ 0 ] ) * s, -( q[ 'q' ][ 1 ] - q[ 'p' ][ 1 ] ) * s ) ) % 360
		if a: OUT[ a ].append( ( q, q[ 'v' ][ d ], h, q[ 'p' ] if not d else q[ 'q' ] ) )
		if b: IN[ b ].append( ( q, q[ 'v' ][ d ], h ) )
PS = [ ( s[ 'x' ], s[ 'z' ] ) for s in json.load( open( 'src/place-signs-data.json' ) ) + ( lambda d: d if isinstance( d, list ) else d.get( 'signs', [] ) )( json.load( open( 'src/signs-data.json' ) ) ) if isinstance( s, dict ) and s.get( 't' ) != 5 ]
def seen( p, h, types, r = 55 ): return any( o[ 3 ] in types and math.dist( o[ :2 ], p ) < r and diff( o[ 4 ], h ) < 50 for o in near( S, *p, 2 ) )
for n, O in OUT.items():
	I = [ i for i in IN.get( n, () ) if i[ 1 ] ]
	if not I: continue
	for q, v, h, at in O:
		if not v: continue
		known = q[ 'src' ][ 0 if q[ 'v' ][ 0 ] == v else 1 ] in ( 1, 2 ) # (a number that is only the law's has no sign)
		k = sort( q, v ); F = [ i for i in I if i[ 0 ] is not q and diff( i[ 2 ], h ) < 150 ]
		if not F: continue
		C1 = [ i for i in F if i[ 1 ] != v or ( k == 'yard' ) != ( sort( i[ 0 ], i[ 1 ] ) == 'yard' ) ]
		if not C1: continue
		on = [ i for i in F if diff( i[ 2 ], h ) < 35 ]; base = 50 if q[ 'place' ] else 90; types = []
		if v % 10: continue
		if k == 'yard': types = [ 23 ] if any( sort( i[ 0 ], i[ 1 ] ) != 'yard' for i in C1 ) else []
		elif k == 'zone': types = [ ZONE[ v ] ] if known and any( i[ 1 ] != v for i in C1 ) else []
		elif q[ 'h' ] == 'service': continue
		elif v != base and known and any( i[ 1 ] != v for i in C1 ): types = [ 5 + v // 10 ]
		elif on and all( i[ 1 ] != v for i in on ) and not ( on[ 0 ][ 0 ][ 'place' ] != q[ 'place' ] or any( math.dist( s, at ) < 150 for s in PS ) ):
			b = sort( on[ 0 ][ 0 ], on[ 0 ][ 1 ] ); types = [ 24 ] if b == 'yard' else [ ZONE[ on[ 0 ][ 1 ] ] + 3 ] if b == 'zone' else [ 5 + v // 10 ] # back to the usual number on the same street
		# out of a yard round the corner: its end stands before the corner (a zone's hardly ever does: Mapillary has one for every twenty ways in)
		for i in F:
			b = sort( i[ 0 ], i[ 1 ] )
			if b == 'yard' and i[ 1 ] != v and not ( k == 'zone' and v < i[ 1 ] ) and max( i[ 0 ][ 'src' ] ) and min( x for x in i[ 0 ][ 'src' ] if x ) < 3 and diff( i[ 2 ], h ) >= 35:
				e = 24; r = i[ 2 ] * RAD; p = ( at[ 0 ] - math.sin( r ) * 12, at[ 1 ] + math.cos( r ) * 12 ); L = lane( p, i[ 2 ], 3 )
				if L and not seen( L[ 0 ], i[ 2 ], ( e, ) ): stand( L, e, 'rule' )
		for t in types:
			wide = max( [ i[ 0 ][ 'hw' ] for i in F if diff( i[ 2 ], h ) > 35 ] or [ 0 ] ); m = min( wide + 7, max( 6, q[ 'len' ] * .9 ) ); p = ( at[ 0 ] + math.sin( h * RAD ) * m, at[ 1 ] - math.cos( h * RAD ) * m ); L = lane( p, h, 3 )
			if not L: why[ 'rule', 'no street of ours' ] += 1; continue
			if seen( L[ 0 ], h, ( t, 5 + v // 10 ) if t < 20 else ( t, ) ): why[ 'rule', 'a photo or OSM has it' ] += 1; continue
			stand( L, t, 'rule' )
# nothing on top of another sign
R = json.load( open( 'public/roadsigns.json' ) ); Z = R[ 'liiklusmargid' ]; keep = [ s for s in Z[ 'tsign' ] if s[ 3 ] < 6 ]; O2 = grid()
for s in keep: O2[ int( s[ 0 ] // 40 ), int( s[ 1 ] // 40 ) ].append( s )
for o in out:
	for _ in range( 4 ): # two plates in one place: the later one stands 1.5 m further back
		if not any( math.dist( s[ :2 ], o[ :2 ] ) < 1.2 for s in near( O2, *o[ :2 ] ) ): break
		o[ 0 ] = round( o[ 0 ] + math.sin( o[ 4 ] * RAD ) * 1.6, 2 ); o[ 1 ] = round( o[ 1 ] - math.cos( o[ 4 ] * RAD ) * 1.6, 2 )
	O2[ int( o[ 0 ] // 40 ), int( o[ 1 ] // 40 ) ].append( o )
Z[ 'tsign' ] = keep + [ o[ :4 ] for o in out ]; json.dump( R, open( 'public/roadsigns.json', 'w' ), ensure_ascii = False, separators = ( ',', ':' ) )
for k, n in sorted( why.items(), key = str ): print( k, n )
print( len( out ), 'signs', collections.Counter( o[ 5 ] for o in out ), sorted( collections.Counter( o[ 3 ] for o in out ).items() ), os.path.getsize( 'public/roadsigns.json' ), 'bytes' )
json.dump( wrong, open( '.cache/sig/limits-wrong.json', 'w' ) ); W = collections.Counter( ( w[ 2 ], w[ 0 ], w[ 1 ] ) for w in wrong ); print( 'photos against the street ( street, sign, ours ):', W.most_common( 40 ) )
