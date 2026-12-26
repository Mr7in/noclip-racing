# What the speed limit is on every street (Martin, 26 Dec 2026): the pieces of OSM's car ways (.cache/osm/roads.json, the overpass query of street-furniture.md "No entry") with a limit each way.
# Order of trust: 1 the city's own register (gis.tallinn.ee OPINFO/Liikluspiirangud: everything in Tallinn that is not 50), 2 OSM's maxspeed, 3 the law (yard 20, settlement 50, else 90).
# Used by build-limits.py (the file the game reads) and build-speedsigns.py (where the signs stand).
import json, math, collections, re, os
import shapefile
from pyproj import Transformer
from shapely.geometry import shape, Point
from shapely.affinity import affine_transform
from shapely.strtree import STRtree
from shapely.prepared import prep
T = Transformer.from_crs( 4326, 3301, always_xy = True )
HW = ( 'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'road' )
BIG = { 'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link' }
WIDE = dict( motorway = 3.75, trunk = 3.6, primary = 3.4, secondary = 3.4, tertiary = 3.3, unclassified = 3, residential = 2.9, living_street = 2.5, service = 2.4, road = 3 )
CELL = 40
grid = lambda: collections.defaultdict( list )
def cells( a, b ): n = int( math.dist( a, b ) // 15 ) + 1; return { ( int( ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t / n ) // CELL ), int( ( a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t / n ) // CELL ) ) for t in range( n + 1 ) }
def put( G, a, b, v ):
	for k in cells( a, b ): G[ k ].append( v )
def near( G, x, z, r = 1 ): return [ v for i in range( -r, r + 1 ) for k in range( -r, r + 1 ) for v in G.get( ( int( x // CELL ) + i, int( z // CELL ) + k ), () ) ]
def dist( p, a, b ):
	dx, dz = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]; l = dx * dx + dz * dz or 1e-9; t = max( 0, min( 1, ( ( p[ 0 ] - a[ 0 ] ) * dx + ( p[ 1 ] - a[ 1 ] ) * dz ) / l ) ); return math.hypot( p[ 0 ] - a[ 0 ] - dx * t, p[ 1 ] - a[ 1 ] - dz * t )
norm = lambda s: re.sub( r'\W', '', ( s or '' ).lower().replace( 'puiestee', 'pst' ).replace( 'maantee', 'mnt' ).replace( 'tänav', '' ) )

# settlements: 4, 5, 7 town, borough, small town (6 a district of Tallinn), 8 a village
_R = shapefile.Reader( '.cache/asu/asustusyksus', encoding = 'cp1257' ); _S = []
for sr in _R.iterShapeRecords( bbox = ( 495000, 6550000, 567000, 6612000 ) ):
	r = sr.record; g = affine_transform( shape( sr.shape.__geo_interface__ ), [ 1, 0, 0, -1, -542000, 6589000 ] ); _S.append( ( g, prep( g ), str( r[ 'TYYP' ] ), r[ 'ONIMI' ] == 'Tallinn' ) )
_TREE = STRtree( [ s[ 0 ] for s in _S ] )
def place( x, z ): # 2 Tallinn, 1 another town, 0 country
	P = Point( x, z )
	for i in _TREE.query( P ):
		if _S[ i ][ 1 ].contains( P ): return 2 if _S[ i ][ 3 ] else 1 if _S[ i ][ 2 ] in ( '4', '5', '7' ) else 0
	return 0

# the city's register
REG = grid(); _n = 0
for f in json.load( open( '.cache/osm/tallinn-restr.json' ) ):
	a = f[ 'attributes' ]
	if a[ 'restrictiontype' ] != 'speed' or not a[ 'value' ] or 'geometry' not in f: continue
	_n += 1
	for P in f[ 'geometry' ][ 'paths' ]:
		P = [ ( p[ 0 ] - 542000, 6589000 - p[ 1 ] ) for p in P ]
		for p, q in zip( P, P[ 1: ] ):
			if math.dist( p, q ) > .05: put( REG, p, q, ( p, q, int( a[ 'value' ] ), a[ 'direction' ], norm( a[ 'streetname' ] ) ) )
def register( p, ux, uz, name ): # what the city says for the way ( ux, uz ) at p: km/h or 0
	best = None
	for a, b, v, d, n in near( REG, *p ):
		l = math.dist( a, b ); c = ( ( b[ 0 ] - a[ 0 ] ) * ux + ( b[ 1 ] - a[ 1 ] ) * uz ) / l
		if abs( c ) < .85 or d == 'forward' and c < 0 or d == 'reverse' and c > 0: continue
		same = n and n == name; q = dist( p, a, b )
		if q > ( 14 if same else 5 if n and name else 7 ): continue
		s = q - ( 6 if same else 0 )
		if best is None or s < best[ 0 ]: best = ( s, v )
	return best[ 1 ] if best else 0

def num( v ):
	if not v: return 0
	if v in ( 'EE:urban', 'EE:Urban' ): return 50
	if v == 'EE:rural': return 90
	if v == 'EE:living_street': return 20
	m = re.match( r'\s*(\d+)', v ); return int( m.group( 1 ) ) if m else 0
def osm( t, fwd ): # OSM's number for a direction, the summer's where it changes with the season (the game is always summer)
	v = num( t.get( 'maxspeed:forward' if fwd else 'maxspeed:backward' ) ) or num( t.get( 'maxspeed' ) )
	for c in ( t.get( 'maxspeed:conditional', '' ) + ';' + t.get( 'maxspeed:%s:conditional' % ( 'forward' if fwd else 'backward' ), '' ) ).split( ';' ):
		m = re.match( r'\s*(\d+)\s*@\s*\(?(.*)', c )
		if m and re.match( r'(Apr|week 17)', m.group( 2 ) ): v = int( m.group( 1 ) )
		elif m and re.match( r'(07:00-19:00|Mo-Fr 07)', m.group( 2 ) ): pass # (hours of the day: the number without them)
	return v

E = json.load( open( '.cache/osm/roads.json' ) )[ 'elements' ]; N = {}
for e in E:
	if e[ 'type' ] == 'node': p = T.transform( e[ 'lon' ], e[ 'lat' ] ); N[ e[ 'id' ] ] = ( p[ 0 ] - 542000, 6589000 - p[ 1 ] )
AREA = [ ( e - 542000, 6589000 - n ) for e, n in json.load( open( 'scripts/area.json' ) ) ]
from shapely.geometry import Polygon
_A = prep( Polygon( AREA ).buffer( 60 ) )

# pieces: dict( w way, a, b node or point, p, q, vf, vb limits along p -> q and back (0 = not that way), src 1 register, 2 osm, 3 law, zone )
def pieces():
	out = []
	for w in E:
		if w[ 'type' ] != 'way': continue
		t = w[ 'tags' ]; h = t[ 'highway' ]
		if h not in HW or t.get( 'area' ) == 'yes': continue
		if t.get( 'motor_vehicle', t.get( 'access' ) ) == 'no' and t.get( 'motorcar' ) not in ( 'yes', 'designated' ): continue
		ow = 1 if t.get( 'oneway' ) == 'yes' or t.get( 'junction' ) in ( 'roundabout', 'circular' ) or h == 'motorway' else -1 if t.get( 'oneway' ) == '-1' else 0
		name = norm( t.get( 'name' ) ); L = int( t[ 'lanes' ] ) if t.get( 'lanes', '' ).isdigit() else 1 if ow else 2
		if h in ( 'motorway', 'trunk' ) and not t.get( 'lanes' ): L = 2
		hw = L * WIDE[ h.replace( '_link', '' ) ] / 2
		for a, b in zip( w[ 'nodes' ], w[ 'nodes' ][ 1: ] ):
			P, Q = N[ a ], N[ b ]; l = math.dist( P, Q )
			if l < .05 or not _A.contains( Point( ( P[ 0 ] + Q[ 0 ] ) / 2, ( P[ 1 ] + Q[ 1 ] ) / 2 ) ): continue
			k = max( 1, round( l / 30 ) ); ux, uz = ( Q[ 0 ] - P[ 0 ] ) / l, ( Q[ 1 ] - P[ 1 ] ) / l
			for i in range( k ):
				p = ( P[ 0 ] + ( Q[ 0 ] - P[ 0 ] ) * i / k, P[ 1 ] + ( Q[ 1 ] - P[ 1 ] ) * i / k ); q = ( P[ 0 ] + ( Q[ 0 ] - P[ 0 ] ) * ( i + 1 ) / k, P[ 1 ] + ( Q[ 1 ] - P[ 1 ] ) * ( i + 1 ) / k ); m = ( ( p[ 0 ] + q[ 0 ] ) / 2, ( p[ 1 ] + q[ 1 ] ) / 2 )
				pl = place( *m ) ; r = [ 0, 0 ]; s = [ 0, 0 ]; o = [ osm( t, True ), osm( t, False ) ]
				for d in ( 0, 1 ):
					if d and ow == 1 or not d and ow == -1: continue
					g = register( m, ux * ( 1 - 2 * d ), uz * ( 1 - 2 * d ), name ) if pl == 2 else 0
					if g: r[ d ], s[ d ] = g, 1
					elif o[ d ]: r[ d ], s[ d ] = o[ d ], 2
					elif h == 'living_street': r[ d ], s[ d ] = 20, 3
					elif h == 'service': r[ d ], s[ d ] = 0, 0 # a yard or a car park with no sign we know: nothing is claimed
					elif pl or h == 'residential': r[ d ], s[ d ] = 50, 3
					else: r[ d ], s[ d ] = 90, 3
				out.append( dict( w = w, a = a if i == 0 else None, b = b if i == k - 1 else None, p = p, q = q, len = l / k, v = r, src = s, osm = o, place = pl, ow = ow, h = h, hw = hw, name = name ) )
	return out
