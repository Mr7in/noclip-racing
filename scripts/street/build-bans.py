# The signs that forbid the way, and those of one-way streets (Martin, 26 Dec 2026): no entry, no vehicles, "Ühesuunaline tee".
#   python3 scripts/street/fetch-bans.py  (needs .cache/osm/roads.json, the overpass query in .claude/rules/street-furniture.md)  then  python3 scripts/street/build-bans.py [-v]
#   -> rows of type 3, 4, 5 in public/roadsigns.json (drawn by src/raceway.js with the other signs; build-roadsigns.py drops them: run this after it)
#   -> public/roadbans.json { bans: [ [ x0, z0, x1, z1, forbidden heading, 0 no entry | 1 no vehicles ] ] }: the line over the lanes behind such a sign (src/road-rules.js)
# Where a sign stands comes from Mapillary (seen since 2021, in three photos or more); which way it forbids from the way it faces, checked against the street: OSM's one-way.
# A one-way street whose end no photo shows gets its signs by the rule (every one-way street in Estonia has them), counted as a guess.
import json, math, os, sys, collections
sys.path.insert( 0, 'scripts/paint' ); import citydata as C
from pyproj import Transformer
T = Transformer.from_crs( 4326, 3301, always_xy = True ); V = '-v' in sys.argv; RAD = math.pi / 180
grid = lambda: collections.defaultdict( list )
def near( G, x, z, r = 1 ): return [ v for i in range( -r, r + 1 ) for k in range( -r, r + 1 ) for v in G.get( ( int( x // 40 ) + i, int( z // 40 ) + k ), () ) ]
def put( G, a, b, v ):
	n = int( math.dist( a, b ) // 20 ) + 1
	for k in { ( int( ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t / n ) // 40 ), int( ( a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t / n ) // 40 ) ) for t in range( n + 1 ) }: G[ k ].append( v )
diff = lambda a, b: abs( ( a - b + 180 ) % 360 - 180 )
# the game's own carriageways
G = grid()
for _, _, ch in C.chunks():
	for w in ch.get( 'w', [] ):
		if w[ 0 ] > 3 or w[ 10 ] or w[ 4 ]: continue # (not trams, bridges)
		f = w[ 7 ]
		for i in range( 0, len( f ) - 3, 2 ):
			a, b = f[ i:i + 2 ], f[ i + 2:i + 4 ]
			if math.dist( a, b ) > .05: put( G, a, b, ( a, b, w[ 1 ], w[ 3 ], w[ 0 ] ) )
def lane( x, z, h, reach = 9, want = None, turn = .8 ):
	"""the game's carriageway beside (x, z) that runs along the heading h: ( px, pz, half width, one-way: 1 along h, -1 against, 0 two-way, exact heading, distance past its edge, kind )"""
	best = None; dx, dz = math.sin( h * RAD ), - math.cos( h * RAD )
	for a, b, wd, ow, kind in near( G, x, z ):
		l = math.dist( a, b ); ux, uz = ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 1 ] - a[ 1 ] ) / l; c = ux * dx + uz * dz
		if abs( c ) < turn or want is not None and ( ( 1 if c > 0 else -1 ) if ow else 0 ) != want: continue
		t = max( 0, min( l, ( x - a[ 0 ] ) * ux + ( z - a[ 1 ] ) * uz ) ); px, pz = a[ 0 ] + ux * t, a[ 1 ] + uz * t; d = math.dist( ( x, z ), ( px, pz ) ) - wd / 2
		if d < reach and ( best is None or d + kind * .7 < best[ 0 ] ): s = 1 if c > 0 else -1; best = ( d + kind * .7, px, pz, wd / 2, s if ow else 0, math.degrees( math.atan2( ux * s, - uz * s ) ) % 360, d, kind )
	return best and best[ 1: ]
# OSM: one-way streets end to end
E = json.load( open( '.cache/osm/roads.json' ) )[ 'elements' ]; N = {}
for e in E:
	if e[ 'type' ] == 'node': p = T.transform( e[ 'lon' ], e[ 'lat' ] ); N[ e[ 'id' ] ] = ( p[ 0 ] - 542000, 6589000 - p[ 1 ] )
W = [ e for e in E if e[ 'type' ] == 'way' ]; at = collections.defaultdict( list )
for w in W:
	t = w[ 'tags' ]; nd = w[ 'nodes' ] if t.get( 'oneway' ) != '-1' else w[ 'nodes' ][ ::-1 ]; w[ 'nd' ] = nd; w[ 'ow' ] = t.get( 'oneway' ) in ( 'yes', '-1' ) or t.get( 'junction' ) in ( 'roundabout', 'circular' )
	for i in nd: at[ i ].append( w )
X = grid() # where streets meet: such a sign stands at a corner, one read 40 m away from every corner is misplaced
for i, L in at.items():
	if len( L ) > 2 or len( L ) == 2 and any( w[ 'nd' ][ 0 ] != i and w[ 'nd' ][ -1 ] != i for w in L ): X[ int( N[ i ][ 0 ] // 40 ), int( N[ i ][ 1 ] // 40 ) ].append( N[ i ] )
KIND = { 'no-entry--g1': 3, 'road-closed-to-vehicles--g1': 4, 'road-closed-to-vehicles--g3': 4, 'one-way-straight--g1': 5 }
D = {}
for l in open( '.cache/sig/bans.jsonl' ):
	if not l.endswith( '\n' ): continue
	for o in json.loads( l )[ 1 ]:
		if o[ 2 ] in KIND and o[ 6 ] >= '2021' and o[ 4 ] >= 3 and o[ 3 ] is not None: D[ o[ 7 ] ] = o
F = sorted( D.values(), key = lambda o: ( - o[ 4 ], o[ 7 ] ) ); why = collections.Counter(); S = []
for o in F: # one sign seen in several drives is several features: the one with the most photos stays
	k = KIND[ o[ 2 ] ]
	if any( s[ 'k' ] == k and math.dist( s[ 'p' ], o[ :2 ] ) < 7 and diff( s[ 'f' ], o[ 3 ] ) < 60 for s in S ): why[ 'the same again' ] += 1; continue
	S.append( dict( k = k, p = o[ :2 ], f = o[ 3 ], n = o[ 4 ], last = o[ 6 ] ) )
print( len( F ), 'features,', len( S ), 'signs', collections.Counter( s[ 'k' ] for s in S ) )
signs, bans, done = [], [], []
def ban( L, h, kind, a = 0 ):
	px, pz, hw, ow, ex = L[ :5 ]; d = ( math.sin( ex * RAD ), - math.cos( ex * RAD ) ); e = ( - d[ 1 ], d[ 0 ] ); u, v = ( - hw, hw ) if ow else ( .2, hw ) # (a two-way street: only the lanes that go in)
	x, z = px + d[ 0 ] * ( 2 + a ), pz + d[ 1 ] * ( 2 + a ); g = [ round( x + e[ 0 ] * u, 1 ), round( z + e[ 1 ] * u, 1 ), round( x + e[ 0 ] * v, 1 ), round( z + e[ 1 ] * v, 1 ), round( ex, 1 ), kind ]
	if not any( b[ 5 ] == kind and math.dist( b[ :2 ], g[ :2 ] ) < 8 and diff( b[ 4 ], g[ 4 ] ) < 40 for b in bans ): bans.append( g )
def stand( L, k, side = 1 ): # on the verge of the lane that goes along L's heading
	px, pz, hw, ow, ex = L[ :5 ]; d = ( math.sin( ex * RAD ), - math.cos( ex * RAD ) ); e = ( - d[ 1 ], d[ 0 ] ); x, z = px + e[ 0 ] * ( hw + .9 ) * side, pz + e[ 1 ] * ( hw + .9 ) * side
	yaw = math.atan2( - d[ 0 ], - d[ 1 ] )
	if any( s[ 3 ] == k and abs( math.sin( ( s[ 2 ] - yaw ) / 2 ) ) < .35 and math.dist( s[ :2 ], ( x, z ) ) < 18 and abs( ( s[ 0 ] - x ) * e[ 0 ] + ( s[ 1 ] - z ) * e[ 1 ] ) < 3.5 for s in signs ): return # (one after the other on the same verge)
	signs.append( [ round( x, 2 ), round( z, 2 ), round( math.atan2( - d[ 0 ], - d[ 1 ] ), 3 ), k ] )
for s in S:
	h = ( s[ 'f' ] + 180 ) % 360; k = s[ 'k' ] # (the face looks at its drivers: they go the other way)
	# a no entry sign belongs to the street that comes out there (it may stand up to 55 deg askew); on a two-way way only a yard's or a car park's: on a street it is somebody else's sign
	L = lane( *s[ 'p' ], h, 9, -1, .57 ) if k != 5 else lane( *s[ 'p' ], h, 9, 1 )
	if not L and k != 5:
		L = lane( *s[ 'p' ], h, 5, 0 )
		if L and L[ 6 ] < 3: why[ 'on a two-way street' ] += 1; continue
	if not L: why[ 'no street of ours it can belong to', k ] += 1; continue
	if not any( math.dist( v, s[ 'p' ] ) < 38 for v in near( X, *s[ 'p' ] ) ): why[ 'far from every corner', k ] += 1; continue
	e = ( - ( - math.cos( L[ 4 ] * RAD ) ), math.sin( L[ 4 ] * RAD ) ); right = ( s[ 'p' ][ 0 ] - L[ 0 ] ) * e[ 0 ] + ( s[ 'p' ][ 1 ] - L[ 1 ] ) * e[ 1 ]
	stand( L, k, 1 if right > 0 or not L[ 3 ] else -1 ); s[ 'on' ] = L[ :2 ]; why[ 'stands' ] += 1; done.append( ( k, *L[ :2 ], L[ 4 ] ) )
	if k != 5: ban( L, h, k - 3 )
# by the rule: ordinary one-way streets, at every end where one could drive in
STREET = ( 'residential', 'unclassified', 'tertiary', 'living_street', 'secondary' )
rule = collections.Counter()
def twin( w ): # half of a street with a divider: another one-way of the same name runs back beside it
	n = w[ 'tags' ].get( 'name' ); m = N[ w[ 'nd' ][ len( w[ 'nd' ] ) // 2 ] ]; a, b = N[ w[ 'nd' ][ 0 ] ], N[ w[ 'nd' ][ -1 ] ]
	for v in W2.get( n, () ):
		if v is w: continue
		for p, q in zip( v[ 'nd' ], v[ 'nd' ][ 1: ] ):
			P, Q = N[ p ], N[ q ]; c = ( Q[ 0 ] - P[ 0 ] ) * ( b[ 0 ] - a[ 0 ] ) + ( Q[ 1 ] - P[ 1 ] ) * ( b[ 1 ] - a[ 1 ] )
			if c < 0 and min( math.dist( m, P ), math.dist( m, Q ), math.dist( m, ( ( P[ 0 ] + Q[ 0 ] ) / 2, ( P[ 1 ] + Q[ 1 ] ) / 2 ) ) ) < 45: return True
	return False
W2 = collections.defaultdict( list )
for w in W:
	if w[ 'ow' ]: W2[ w[ 'tags' ].get( 'name' ) ].append( w )
for w in W:
	t = w[ 'tags' ]
	if not w[ 'ow' ] or t[ 'highway' ] not in STREET or not t.get( 'name' ) or t.get( 'junction' ) or len( w[ 'nd' ] ) < 2 or w[ 'nd' ][ 0 ] == w[ 'nd' ][ -1 ] or twin( w ): continue
	nd = w[ 'nd' ]
	for end in ( 1, 0 ): # 1: where it comes out, nobody goes in; 0: where it begins
		n = nd[ -1 ] if end else nd[ 0 ]; m = nd[ -2 ] if end else nd[ 1 ]
		others = [ v for v in at[ n ] if v is not w and v[ 'tags' ][ 'highway' ] != 'pedestrian' ]
		if not any( v[ 'tags' ][ 'highway' ] != 'service' for v in others ): continue
		if any( v[ 'ow' ] and v[ 'tags' ].get( 'name' ) == t[ 'name' ] and ( v[ 'nd' ][ 0 ] == n if end else v[ 'nd' ][ -1 ] == n ) for v in others ): continue # (the same one-way goes on over the crossing: a sign at the crossing too in truth, but not ours to guess)
		A, B = N[ n ], N[ m ]; l = math.dist( A, B )
		if l < 1: continue
		ux, uz = ( B[ 0 ] - A[ 0 ] ) / l, ( B[ 1 ] - A[ 1 ] ) / l; h = math.degrees( math.atan2( ux, - uz ) ) % 360 # into the street
		k = 3 if end else 5
		if any( q[ 0 ] == k and math.dist( q[ 1:3 ], A ) < 45 and diff( q[ 3 ], h ) < 50 for q in done ): rule[ 'seen', k ] += 1; continue
		wide = max( [ v[ 2 ] for v in near( G, *A ) if v[ 4 ] < 3 and min( math.dist( A, v[ 0 ] ), math.dist( A, v[ 1 ] ) ) < 25 ] or [ 6 ] ); a = min( wide / 2 + 4, l * .8 + 2 ) # past the crossing street's edge
		L = lane( A[ 0 ] + ux * a, A[ 1 ] + uz * a, h, 3 )
		if not L or L[ 3 ] != ( -1 if end else 1 ): rule[ 'our street is not one-way there', k ] += 1; continue
		stand( L, k ); done.append( ( k, *L[ :2 ], h ) ); rule[ 'by the rule', k ] += 1
		if end: ban( L, h, 0 ); 
# Ülemiste's car park house: OSM's indoor lanes; the sign and the line stand at the lower door in the wall instead (26 Dec 2026)
HOUSE = lambda s: 3109 < s[ 0 ] < 3171.6 and 1513 < s[ 1 ] < 1583
signs = [ s for s in signs if not HOUSE( s ) ] + [ [ 3172.6, 1566.1, -1.571, 3 ] ]; bans = [ b for b in bans if not HOUSE( b ) ] + [ [ 3170.6, 1566.9, 3170.6, 1571.3, 90, 0 ] ]
R = json.load( open( 'public/roadsigns.json' ) ); Z = R[ 'liiklusmargid' ]; Z[ 'tsign' ] = [ s for s in Z[ 'tsign' ] if s[ 3 ] < 3 ] + signs
json.dump( R, open( 'public/roadsigns.json', 'w' ), ensure_ascii = False, separators = ( ',', ':' ) ); json.dump( dict( bans = bans ), open( 'public/roadbans.json', 'w' ), separators = ( ',', ':' ) )
print( dict( why ) ); print( dict( rule ) ); print( len( signs ), 'signs', collections.Counter( s[ 3 ] for s in signs ), len( bans ), 'forbidden ways', os.path.getsize( 'public/roadsigns.json' ), 'bytes' )
