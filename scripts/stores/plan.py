# The plan of every store: outline, the wall with the entrance, the wall that also carries the name, trolley shelters OSM knows.
#   python3 scripts/stores/plan.py N.pkl P.pkl sites.json plan.json
# Front = the long straight wall that a car park lies before, with OSM's main entrance or the shop's own point on it. FRONT holds what the
# 10 cm photo corrected by hand: id -> ( x, z of a point on the front wall ).
import sys, json, pickle, math, os
import numpy as np
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import unary_union, polygonize
from shapely.strtree import STRtree
sys.path.insert( 0, os.path.dirname( __file__ ) )
from hand import SKIP, KEEP, FRONT, DOOR
CENTRE = box( - 600, - 900, 1700, 750 )
def runs( F ):
	# straight walls of an outline: neighbours within 8 degrees joined
	P = list( F.simplify( 0.9 ).exterior.coords )[ : - 1 ]
	if not Polygon( P ).exterior.is_ccw: P = P[ : : - 1 ]
	n = len( P ); E = [ ( np.array( P[ i ] ), np.array( P[ ( i + 1 ) % n ] ) ) for i in range( n ) ]
	out = []
	for a, b in E:
		u = ( b - a ) / max( 1e-6, np.linalg.norm( b - a ) )
		if out:
			c, d = out[ - 1 ]; v = ( d - c ) / np.linalg.norm( d - c )
			if abs( u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) < 0.14 and u @ v > 0: out[ - 1 ] = ( c, b ); continue
		out.append( ( a, b ) )
	return [ ( a, b ) for a, b in out if np.linalg.norm( b - a ) > 6 ]
if __name__ == '__main__':
	N = pickle.load( open( sys.argv[ 1 ], 'rb' ) ); P = pickle.load( open( sys.argv[ 2 ], 'rb' ) ); S = json.load( open( sys.argv[ 3 ] ) )
	xy = N[ 'xy' ]
	park = [ Polygon( p ).buffer( 0 ) for p, t, r in P[ 'ways' ].values() if t.get( 'amenity' ) == 'parking' and len( p ) > 3 and t.get( 'parking' ) in ( None, 'surface', 'yes' ) ]
	PT = STRtree( park )
	road = [ LineString( p ) for p, t, r in P[ 'ways' ].values() if t.get( 'highway' ) in ( 'service', 'tertiary', 'secondary', 'primary', 'trunk', 'residential', 'unclassified' ) and len( p ) > 1 and t.get( 'layer', '0' )[ 0 ] != '-' ]
	RT = STRtree( road )
	ent = [ ( Point( xy[ i ] ), t ) for i, t in N[ 'ntags' ].items() if t.get( 'entrance' ) in ( 'main', 'yes', 'shop' ) ]
	ET = STRtree( [ e[ 0 ] for e in ent ] )
	bays = [ [ xy[ r ] for r in refs ] for w, refs, t in N[ 'ways' ] if t.get( 'amenity' ) == 'trolley_bay' and all( r in xy for r in refs ) ]
	house = [ Polygon( p ).buffer( 0 ) for p, t, r in P[ 'ways' ].values() if t.get( 'building' ) and len( p ) > 3 ]; HT = STRtree( house )
	# a porch OSM maps as building=roof is a solid block on the map: it goes with the house (the chain's own canopy takes its place)
	porch = [ Polygon( p ).buffer( 0 ) for p, t, r in P[ 'ways' ].values() if t.get( 'building' ) in ( 'roof', 'canopy' ) and t.get( 'amenity' ) != 'fuel' and len( p ) > 3 ]
	out = []
	for s in S:
		i = s[ 'id' ]; pc = Point( s[ 'c' ] ); lv = int( float( s[ 'lv' ] or 1 ) )
		if i in SKIP: continue
		if i not in KEEP and ( CENTRE.contains( pc ) or s[ 'b' ] in ( 'apartments', 'office', 'hotel', 'train_station' ) or lv > 4 ): continue
		if i[ 0 ] == 'w': F = Polygon( P[ 'ways' ][ int( i[ 1: ] ) ][ 0 ] ).buffer( 0 )
		else:
			mem = next( m for r, m, t in P[ 'rels' ] if r == int( i[ 1: ] ) )
			F = unary_union( list( polygonize( unary_union( [ LineString( P[ 'ways' ][ w ][ 0 ] ) for w, role in mem if role != 'inner' and w in P[ 'ways' ] ] ) ) ) )
		if F.geom_type != 'Polygon': F = max( F.geoms, key = lambda g: g.area )
		holes = [ [ [ round( a, 2 ), round( b, 2 ) ] for a, b in h.coords[ : - 1 ] ] for h in F.interiors if Polygon( h ).area > 60 ]
		F = Polygon( F.exterior ); R = []
		pts = [ ( v[ 0 ], v[ 1 ], c ) for c, v in s[ 'chains' ].items() ]
		for a, b in runs( F ):
			L = np.linalg.norm( b - a ); u = ( b - a ) / L; n = np.array( ( u[ 1 ], - u[ 0 ] ) )
			if F.contains( Point( *( ( a + b ) / 2 + n * 0.5 ) ) ): n = - n
			hit = st = 0; T = np.arange( 2, L - 1, 3 )
			for t in T:
				q = LineString( [ a + u * t + n * 1, a + u * t + n * 26 ] )
				if any( park[ k ].intersects( q ) for k in PT.query( q ) ): hit += 1
				if any( road[ k ].intersects( q ) for k in RT.query( q ) ): st += 1
			hit /= max( 1, len( T ) ); st /= max( 1, len( T ) ); line = LineString( [ a, b ] )
			E = [ ( line.project( ent[ k ][ 0 ] ), ent[ k ][ 1 ][ 'entrance' ] ) for k in ET.query( line.buffer( 2.5 ) ) if ent[ k ][ 0 ].distance( line ) < 2.5 ]
			mains = [ t for t, k in E if k == 'main' ] or [ t for t, k in E if k == 'shop' ]
			score = L * ( hit + 0.25 * st ) + 45 * min( 2, len( mains ) ) + 6 * min( 2, len( E ) )
			if i in FRONT: score = 1e4 - line.distance( Point( FRONT[ i ] ) )
			R.append( dict( a = a, b = b, n = n, L = L, u = u, hit = hit, st = st, score = score, E = [ t for t, k in E ], mains = mains ) )
		R.sort( key = lambda r: - r[ 'score' ] )
		f = R[ 0 ]
		if i in DOOR: door = float( ( np.array( DOOR[ i ] ) - f[ 'a' ] ) @ f[ 'u' ] )
		elif f[ 'mains' ]: door = f[ 'mains' ][ 0 ]
		elif f[ 'E' ]: door = sorted( f[ 'E' ] )[ len( f[ 'E' ] ) // 2 ]
		else: door = f[ 'L' ] / 2
		guess = i not in DOOR and not f[ 'E' ]
		door = float( np.clip( door, min( 6, f[ 'L' ] / 2 ), max( f[ 'L' ] - 6, f[ 'L' ] / 2 ) ) )
		two = [ r for r in R[ 1: ] if abs( r[ 'n' ] @ f[ 'n' ] ) < 0.8 and r[ 'L' ] > 12 and r[ 'hit' ] + r[ 'st' ] > 0.35 ]
		wall = lambda r: dict( a = [ round( v, 2 ) for v in r[ 'a' ] ], b = [ round( v, 2 ) for v in r[ 'b' ] ], n = [ round( v, 4 ) for v in r[ 'n' ] ] )
		near = F.buffer( 130 )
		# what of the map's own block goes: it stands up to 2 m off OSM's outline; not into the houses next door
		cut = F.buffer( 2.4, join_style = 2 ).difference( unary_union( [ house[ k ].buffer( 0.2 ) for k in HT.query( F.buffer( 3 ), 'intersects' ) if house[ k ].intersection( F ).area < 0.5 * house[ k ].area and house[ k ].area > 30 ] ).difference( F.buffer( 0.7, join_style = 2 ) ) ).buffer( - 0.2, join_style = 2 ).buffer( 0.2, join_style = 2 )
		if cut.geom_type != 'Polygon': cut = max( cut.geoms, key = lambda g: g.area )
		roofs = [ [ [ round( a, 2 ), round( b, 2 ) ] for a, b in q.convex_hull.buffer( 0.8, join_style = 2 ).simplify( 0.3 ).exterior.coords[ : - 1 ] ] for q in porch if 20 < q.area < 900 and q.distance( F ) < 1 and q.intersection( F ).area < 0.4 * q.area ]
		out.append( dict( roofs = roofs, id = i, name = s[ 'name' ], shop = s[ 'shop' ], area = s[ 'area' ], c = s[ 'c' ], chains = s[ 'chains' ], p = [ [ round( a, 2 ), round( b, 2 ) ] for a, b in F.exterior.coords[ : - 1 ] ], holes = holes, cut = [ [ round( a, 2 ), round( b, 2 ) ] for a, b in Polygon( cut.exterior ).simplify( 0.4 ).exterior.coords[ : - 1 ] ], front = dict( wall( f ), door = round( door, 1 ), guess = guess, hit = round( f[ 'hit' ], 2 ) ),
			side = wall( two[ 0 ] ) if two else None, bays = [ [ [ round( a, 2 ), round( b, 2 ) ] for a, b in B ] for B in bays if near.contains( Point( B[ 0 ] ) ) ] ) )
	json.dump( out, open( sys.argv[ 4 ], 'w' ), ensure_ascii = False )
	print( len( out ), 'stores', sum( 1 for o in out if o[ 'front' ][ 'guess' ] ), 'without a mapped door', sum( len( o[ 'bays' ] ) for o in out ), 'bays; no lot before the front:', [ o[ 'id' ] for o in out if o[ 'front' ][ 'hit' ] < 0.2 ] )
