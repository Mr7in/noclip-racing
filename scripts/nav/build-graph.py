# The navigation graph (Martin, 19 Dec 2026; project doc claude/navigatsioon-skoop.md): the car network of the game area with
# real traffic rules, for routes worked out while the game runs (Polt, the big map, the next goal).
#
#   python3 scripts/nav/build-graph.py <roads.osm> public/nav/graph.bin
#
# roads.osm: car highways + type=restriction relations of the frame from overpass.openstreetmap.fr (query in .claude/rules/nav.md).
# Kept: motorway .. living_street, named service roads without a service=* kind; access=no/private and motor_vehicle=no
# out; access=destination/delivery/customers stay with a heavy penalty (allowed at the start or the end of a route, as a
# courier really drives); oneway (yes/-1/roundabouts/motorways); turn restrictions with a via node (only_*, no_*).
# Ways are split at junctions into edges; an edge's line is thinned to 0.7 m. Coordinates are the game's (x = E - 542000,
# z = 6589000 - N). Edges whose middle is outside scripts/area.json are dropped (the game has no street there).
#
# File: 'NAV1', uint32 header length, header JSON { names, nodes, edges, pts, rest, restTo }, then little-endian arrays
#   nodeXZ   float32 [ nodes * 2 ]
#   edge     int32   [ edges * 4 ]  a, b (node ids), first point, point count
#   edgeLen  float32 [ edges ]      metres
#   edgeAttr uint32  [ edges ]      bits 0..3 class, 4..5 oneway (0 both, 1 a->b, 2 b->a), 6 roundabout, 7 destination only,
#                                   8..15 speed km/h, 16..31 name id (0 = none)
#   pts      int32   [ pts * 2 ]    decimetres
#   rest     int32   [ rest * 4 ]   from edge, via node, kind (0 no, 1 only), first index into restTo
#   restN    uint8   [ rest ]       how many to-edges
#   restTo   int32   [ restTo ]
import sys, json, math, struct, re, xml.etree.ElementTree as ET
sys.path.insert( 0, __file__.rsplit( '/', 1 )[ 0 ] )
from lest import to_lest

OE, ON = 542000, 6589000
CLASS = [ 'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service',
	'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'road' ]
SPEED = { 'motorway': 90, 'trunk': 80, 'primary': 50, 'secondary': 50, 'tertiary': 40, 'unclassified': 40, 'residential': 30,
	'living_street': 15, 'service': 15, 'motorway_link': 60, 'trunk_link': 50, 'primary_link': 40, 'secondary_link': 35,
	'tertiary_link': 30, 'road': 30 }
NOACC = { 'no', 'private', 'agricultural', 'forestry', 'emergency' }
DEST = { 'destination', 'delivery', 'customers' }

def area():
	A = json.load( open( __file__.rsplit( '/', 2 )[ 0 ] + '/area.json' ) )
	return [ ( E - OE, - ( N - ON ) ) for E, N in A ]
AREA = area()
def inside( x, z ):
	c = False; j = len( AREA ) - 1
	for i in range( len( AREA ) ):
		xi, zi = AREA[ i ]; xj, zj = AREA[ j ]
		if ( zi > z ) != ( zj > z ) and x < ( xj - xi ) * ( z - zi ) / ( zj - zi ) + xi: c = not c
		j = i
	return c

def speed_of( tags, hw ):
	m = re.match( r'^\s*(\d+)', tags.get( 'maxspeed', '' ) )
	s = SPEED[ hw ]
	if m: s = min( int( m.group( 1 ) ), 130 )
	return max( 5, min( 130, s ) )

def access( tags, hw ):
	# 0 open, 1 destination only, 2 closed to cars
	if tags.get( 'area' ) == 'yes': return 2
	if hw == 'service' and ( not tags.get( 'name' ) or tags.get( 'service' ) ): return 2
	a = None
	for k in ( 'motorcar', 'motor_vehicle', 'vehicle', 'access' ): # most specific first
		if k in tags: a = tags[ k ]; break
	if a in NOACC: return 2
	if a in DEST: return 1
	if hw == 'living_street': return 0
	return 0

def main( src, out ):
	nodes, ways, rels = {}, {}, []
	for ev, el in ET.iterparse( src, events = ( 'end', ) ):
		t = el.tag
		if t == 'node':
			nodes[ int( el.get( 'id' ) ) ] = ( float( el.get( 'lat' ) ), float( el.get( 'lon' ) ) ); el.clear()
		elif t == 'way':
			tags = { c.get( 'k' ): c.get( 'v' ) for c in el if c.tag == 'tag' }
			hw = tags.get( 'highway' )
			if hw in SPEED:
				acc = access( tags, hw )
				if acc < 2:
					ow = tags.get( 'oneway' )
					rb = tags.get( 'junction' ) in ( 'roundabout', 'circular' )
					one = 1 if ow in ( 'yes', '1', 'true' ) or rb or hw in ( 'motorway', ) else ( - 1 if ow in ( '-1', 'reverse' ) else 0 )
					if ow == 'no': one = 0
					ways[ int( el.get( 'id' ) ) ] = { 'nd': [ int( c.get( 'ref' ) ) for c in el if c.tag == 'nd' ], 'hw': hw, 'one': one,
						'rb': rb, 'dest': acc == 1, 'v': speed_of( tags, hw ), 'name': tags.get( 'name', '' ) }
			el.clear()
		elif t == 'relation':
			tags = { c.get( 'k' ): c.get( 'v' ) for c in el if c.tag == 'tag' }
			kind = tags.get( 'restriction' ) or tags.get( 'restriction:motorcar' ) or tags.get( 'restriction:motor_vehicle' )
			exc = tags.get( 'except', '' )
			if tags.get( 'type' ) == 'restriction' and kind and 'motorcar' not in exc:
				m = { 'from': [], 'via': [], 'to': [] }
				for c in el:
					if c.tag == 'member' and c.get( 'role' ) in m: m[ c.get( 'role' ) ].append( ( c.get( 'type' ), int( c.get( 'ref' ) ) ) )
				rels.append( ( kind, m ) )
			el.clear()

	xz = {}
	def P( n ):
		if n not in xz:
			la, lo = nodes[ n ]; E, N = to_lest( la, lo ); xz[ n ] = ( E - OE, ON - N )
		return xz[ n ]
	# junctions: used by 2+ ways, way ends, restriction via nodes
	use = {}
	for w in ways.values():
		w[ 'nd' ] = [ n for n in w[ 'nd' ] if n in nodes ]
		for i, n in enumerate( w[ 'nd' ] ): use[ n ] = use.get( n, 0 ) + ( 2 if i in ( 0, len( w[ 'nd' ] ) - 1 ) else 1 )
	via = { m[ 'via' ][ 0 ][ 1 ] for k, m in rels if len( m[ 'via' ] ) == 1 and m[ 'via' ][ 0 ][ 0 ] == 'node' }
	junc = { n for n, c in use.items() if c >= 2 } | ( via & set( use ) )

	nid = {}; NX = []
	def node( n ):
		if n not in nid: nid[ n ] = len( NX ); NX.append( P( n ) )
		return nid[ n ]
	names = [ '' ]; nameid = { '': 0 }
	E = []; PTS = []; wayEdges = {}; dropped = 0
	def thin( pl, tol = 0.7 ):
		if len( pl ) < 3: return pl
		keep = [ False ] * len( pl ); keep[ 0 ] = keep[ -1 ] = True; st = [ ( 0, len( pl ) - 1 ) ]
		while st:
			a, b = st.pop(); ax, az = pl[ a ]; bx, bz = pl[ b ]; L = math.hypot( bx - ax, bz - az ) or 1e-9; best, bi = 0, -1
			for i in range( a + 1, b ):
				d = abs( ( bx - ax ) * ( az - pl[ i ][ 1 ] ) - ( ax - pl[ i ][ 0 ] ) * ( bz - az ) ) / L
				if d > best: best, bi = d, i
			if best > tol: keep[ bi ] = True; st += [ ( a, bi ), ( bi, b ) ]
		return [ p for p, k in zip( pl, keep ) if k ]
	for wid, w in ways.items():
		nd = w[ 'nd' ]
		if len( nd ) < 2: continue
		s = 0
		for i in range( 1, len( nd ) ):
			if nd[ i ] in junc or i == len( nd ) - 1:
				seg = nd[ s:i + 1 ]; s = i
				pl = [ P( n ) for n in seg ]
				L = sum( math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) for a, b in zip( pl, pl[ 1: ] ) )
				if L < 0.05: continue
				mid = pl[ len( pl ) // 2 ]
				if not inside( *mid ) and not inside( *pl[ 0 ] ) and not inside( *pl[ -1 ] ): dropped += 1; continue
				if seg[ 0 ] == seg[ -1 ]: # a closed loop with no junction on it: split in the middle
					pass
				nm = w[ 'name' ]
				if nm not in nameid: nameid[ nm ] = len( names ); names.append( nm )
				pl = thin( pl )
				e = { 'a': node( seg[ 0 ] ), 'b': node( seg[ -1 ] ), 'p0': len( PTS ), 'pn': len( pl ), 'L': L, 'cls': CLASS.index( w[ 'hw' ] ),
					'one': 1 if w[ 'one' ] == 1 else ( 2 if w[ 'one' ] == - 1 else 0 ), 'rb': w[ 'rb' ], 'dest': w[ 'dest' ], 'v': w[ 'v' ],
					'name': nameid[ nm ], 'wid': wid, 'oa': seg[ 0 ], 'ob': seg[ -1 ] }
				PTS += pl
				wayEdges.setdefault( wid, [] ).append( len( E ) ); E.append( e )

	# restrictions with a via node: the from / to edge is the edge of that way touching the via node
	R = []; RT = []; skipped = { 'via way': 0, 'missing': 0 }
	def at( wid, v ):
		for ei in wayEdges.get( wid, [] ):
			if E[ ei ][ 'oa' ] == v or E[ ei ][ 'ob' ] == v: return ei
		return None
	for kind, m in rels:
		if len( m[ 'via' ] ) != 1 or m[ 'via' ][ 0 ][ 0 ] != 'node': skipped[ 'via way' ] += 1; continue
		if kind not in ( 'no_left_turn', 'no_right_turn', 'no_straight_on', 'no_u_turn', 'no_entry', 'no_exit',
			'only_left_turn', 'only_right_turn', 'only_straight_on', 'only_u_turn' ): continue
		v = m[ 'via' ][ 0 ][ 1 ]
		if v not in nid: skipped[ 'missing' ] += 1; continue
		tos = [ at( t[ 1 ], v ) for t in m[ 'to' ] if t[ 0 ] == 'way' ]; tos = [ t for t in tos if t is not None ]
		for f in m[ 'from' ]:
			if f[ 0 ] != 'way': continue
			fe = at( f[ 1 ], v )
			if fe is None or not tos: skipped[ 'missing' ] += 1; continue
			R.append( ( fe, nid[ v ], 1 if kind.startswith( 'only_' ) else 0, len( RT ), len( tos ) ) ); RT += tos

	hdr = json.dumps( { 'names': names, 'nodes': len( NX ), 'edges': len( E ), 'pts': len( PTS ), 'rest': len( R ), 'restTo': len( RT ),
		'classes': CLASS, 'built': __import__( 'datetime' ).date.today().isoformat() }, ensure_ascii = False ).encode()
	pad = ( - ( 8 + len( hdr ) ) ) % 4; hdr += b' ' * pad
	with open( out, 'wb' ) as f:
		f.write( b'NAV1' + struct.pack( '<I', len( hdr ) ) + hdr )
		f.write( struct.pack( '<%df' % ( 2 * len( NX ) ), *[ c for p in NX for c in p ] ) )
		f.write( struct.pack( '<%di' % ( 4 * len( E ) ), *[ c for e in E for c in ( e[ 'a' ], e[ 'b' ], e[ 'p0' ], e[ 'pn' ] ) ] ) )
		f.write( struct.pack( '<%df' % len( E ), *[ e[ 'L' ] for e in E ] ) )
		f.write( struct.pack( '<%dI' % len( E ), *[ e[ 'cls' ] | e[ 'one' ] << 4 | int( e[ 'rb' ] ) << 6 | int( e[ 'dest' ] ) << 7 | e[ 'v' ] << 8 | e[ 'name' ] << 16 for e in E ] ) )
		f.write( struct.pack( '<%di' % ( 2 * len( PTS ) ), *[ round( c * 10 ) for p in PTS for c in p ] ) )
		f.write( struct.pack( '<%di' % ( 4 * len( R ) ), *[ c for r in R for c in r[ :4 ] ] ) )
		f.write( bytes( r[ 4 ] for r in R ) )
		f.write( b'\0' * ( ( - len( R ) ) % 4 ) )
		f.write( struct.pack( '<%di' % len( RT ), *RT ) )
	print( len( NX ), 'nodes', len( E ), 'edges', len( PTS ), 'points', len( R ), 'restrictions', len( names ), 'names; outside the area',
		dropped, '; restrictions skipped', skipped )

main( sys.argv[ 1 ], sys.argv[ 2 ] )
