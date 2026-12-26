# Kristiine keskus as a model of its own (Martin, 22 Dec 2026) -> src/kristiine-data.json, one site of src/malls.js (as the
# airport's deck is), drawn with the extras of src/kristiine.js.
#   python3 scripts/kristiine/build.py            (needs: pip install shapely)
# What is measured and what is not:
#   - The building stands at -22.4 degrees to the map's east (its long walls; read off the 10 cm photo of April 2023, sheets
#     587540 / 587541, and the 1 m lidar). Everything of the car park is laid out in that frame: u along the long walls
#     (east-south-east), v across (south-south-west). uv() below turns it into game x, z.
#   - Three car park surfaces, all from the lidar: the old house's roof deck in the north-east (18.6 m), the 2010 wing's
#     covered parking floor (18.6 m, the third storey) under its roof deck (21.8 m). The ramp from Tulika tn arrives on the
#     covered floor at the wing's north-west corner (lidar: 18.0..18.4 m under the deck's edge). A bridge 5.5 m wide joins the
#     covered floor and the old roof deck at the north-east corner (18.5..18.6 m). The roof deck's ramp runs along the east
#     edge: 21.8 m at v 759 down to 18.6 m at v 786.5 (11.6 %), where the roof closes over it again.
#   - Roof houses (lift and stair cores, plant) and the glass roof over the wing's atrium: outlines from the lidar.
#   - Not measured (no photo from inside): where the bays, the columns and the doors stand on the covered floor. The rows
#     follow the roof's own (along u, 2.5 m bays), with a wide plaza north of the atrium.
#   - The masses of the old house are the lidar terraces of 5 Dec 2026 (scripts/kristiine/masses.json, cut by
#     scripts/malls/build-malls.py then), less the car park's parts, which are clean polygons here.
import json, math, os
from shapely.geometry import Polygon, Point, box
from shapely.ops import unary_union
import sys; sys.path.insert( 0, os.path.dirname( os.path.abspath( __file__ ) ) )
from facade import facade, NOTCH, BX0, BX1, BXV
HERE = os.path.dirname( os.path.abspath( __file__ ) )
TH = math.radians( - 22.4 ); U = ( math.cos( TH ), math.sin( TH ) ); V = ( - math.sin( TH ), math.cos( TH ) )
def uv( u, v ): return [ round( u * U[ 0 ] + v * V[ 0 ], 2 ), round( u * U[ 1 ] + v * V[ 1 ], 2 ) ]
def rect( u0, v0, u1, v1 ): return [ ( u0, v0 ), ( u1, v0 ), ( u1, v1 ), ( u0, v1 ) ]
def xz( P ): return [ uv( *p ) for p in P ]

FLOOR, ROOF, OLD = 18.6, 21.79, 18.6
# the 2010 wing (its west wall is square to the ramp, 7 degrees off the rest)
WEST = ( ( - 1259.3, 743.5 ), ( - 1249.8, 822.0 ) )
LINK = ( - 1178.0, - 1172.5 ) # the bridge to the old roof deck, u
WING = [ ( - 1259.3, 743.5 ), ( - 1227.5, 743.5 ), ( - 1227.5, 729.5 ), ( - 1195.0, 729.5 ), ( LINK[ 0 ], 729.5 ), ( LINK[ 1 ], 729.5 ), ( - 1171.0, 729.5 ), ( - 1171.0, 822.0 ), ( - 1249.8, 822.0 ) ]
# (a vertex at -1195, where the north house begins: malls.js judges an edge by its middle, and the 17 m between the house and the bridge had no parapet)
NE = [ ( - 1222.0, 650.0 ), ( - 1161.0, 650.0 ), ( - 1161.0, 717.0 ), ( LINK[ 1 ], 717.0 ), ( LINK[ 1 ], 729.5 ), ( LINK[ 0 ], 729.5 ), ( LINK[ 0 ], 717.0 ), ( - 1195.0, 717.0 ), ( - 1222.0, 717.0 ) ]
ATRIUM = ( - 1227.0, 772.0, - 1209.8, 796.0 ) # (22 Dec, evening: stood 5 m too far west)
HOUSES = [ # on the wing's roof: u0, v0, u1, v1, top
	( - 1194.0, 730.2, - 1178.6, 735.5, 26.4 ), ( - 1244.0, 807.0, - 1221.0, 821.3, 26.5 ), ( - 1190.0, 801.0, - 1174.0, 821.3, 26.0 ) ]
NORTH_HOUSE = ( - 1227.5, 717.0, - 1195.0, 729.5, 26.0 ) # between the old house and the wing
NE_CORE = ( - 1227.0, 688.0, - 1222.0, 700.0, 21.6 ) # the stair core beside the old roof deck (photo: a small house on the deck's west edge)
ROOF_RAMP = dict( u = - 1175.0, v0 = 786.5, v1 = 759.0, w = 6.0 ) # low end, high end

S = json.load( open( HERE + '/masses.json' ) )
wingP, neP = Polygon( xz( WING ) ), Polygon( xz( NE ) )
nh = Polygon( xz( rect( *NORTH_HOUSE[ : 4 ] ) ) )
# the front on Endla (2019): the dark box between two lower blocks with fins (lidar: 22.4 and 19.0), the box stepped back at the door
FRONT = [ ( [ ( - 1353.0, 599.5 ), ( BX0, 599.5 ), ( BX0, 605.4 ), ( - 1353.0, 605.4 ) ], 19.0, [ 1, 0, 0, 0 ] ),
	( [ ( BX1, BXV ), *NOTCH, ( BX0, 605.4 ), ( BX1, 605.4 ) ], 22.4, [ 0 ] * 6 ),
	( [ ( BX1, 599.5 ), ( - 1272.2, 599.5 ), ( - 1272.2, 605.4 ), ( BX1, 605.4 ) ], 19.0, [ 1, 0, 0, 0 ] ) ]
take = unary_union( [ wingP, neP, nh, Polygon( xz( rect( - 1356, 588, - 1270, 605.4 ) ) ) ] ).buffer( 0.05 )
blocks = []
# the old house's terraces, less the car park
for i, b in enumerate( S[ 'blocks' ] ):
	if i == 1: continue # the wing as the lidar cut it
	P = Polygon( b[ 'p' ], b[ 'h' ] ).buffer( 0 ).difference( take )
	for g in ( P.geoms if hasattr( P, 'geoms' ) else [ P ] ):
		if g.geom_type != 'Polygon' or g.area < 6: continue
		g = g.simplify( 0.25 )
		ex = [ [ round( x, 2 ), round( z, 2 ) ] for x, z in list( g.exterior.coords )[ : - 1 ] ]
		hs = [ [ [ round( x, 2 ), round( z, 2 ) ] for x, z in list( r.coords )[ : - 1 ] ] for r in g.interiors if Polygon( r ).area > 4 ]
		# (no shop fronts: the old house's outer walls are plain, photos of 2024)
		blocks.append( dict( y = b[ 'y' ], p = ex, h = hs, deck = 0, f = [ 0 ] * len( ex ) ) )
print( 'old terraces', len( blocks ), 'roof deck inside the old outline: %.0f of %.0f m2' % ( unary_union( [ Polygon( b[ 'p' ], b[ 'h' ] ).buffer( 0 ) for b in S[ 'blocks' ] ] ).intersection( neP ).area, neP.area ) )
# The lidar's outline has a corner every metre or two and every edge costs up to 14 triangles (clad, band, coping, inside face): straightened to
# 0.8 m. A lower roof reaches 0.8 m in under its higher neighbours, so no slit opens where the two were straightened apart (malls.js
# takes the higher block where two lie over each other and draws no wall inside it).
# Roofs whose heights differ by less than 0.4 m are one roof: each had its own rim and coping round a step nobody sees.
TOL, n0 = 0.8, sum( len( b[ 'p' ] ) for b in blocks )
lev = []
for y in sorted( { b[ 'y' ] for b in blocks } ):
	if lev and y - lev[ -1 ][ 0 ] < 0.42: lev[ -1 ].append( y )
	else: lev.append( [ y ] )
one = []
for ys in lev:
	Q = [ Polygon( b[ 'p' ], b[ 'h' ] ).buffer( 0 ) for b in blocks if b[ 'y' ] in ys ]
	y = sum( q.area * b[ 'y' ] for q, b in zip( Q, [ b for b in blocks if b[ 'y' ] in ys ] ) ) / sum( q.area for q in Q )
	g = unary_union( Q ).buffer( 0.6, join_style = 2 ).buffer( - 0.6, join_style = 2 )
	for g in ( g.geoms if hasattr( g, 'geoms' ) else [ g ] ):
		if g.area > 6: one.append( dict( y = round( y, 2 ), p = list( g.exterior.coords )[ : -1 ], h = [ list( r.coords )[ : -1 ] for r in g.interiors ], deck = 0 ) )
print( 'terraces', len( blocks ), '->', len( one ), [ ( min( l ), max( l ) ) for l in lev ] )
blocks = one
pol = [ Polygon( b[ 'p' ], b[ 'h' ] ).buffer( 0 ) for b in blocks ]
for b, q in zip( blocks, pol ):
	hi = unary_union( [ r for c, r in zip( blocks, pol ) if c[ 'y' ] > b[ 'y' ] + 0.3 ] )
	g = q.union( q.buffer( 0.8, join_style = 2 ).intersection( hi ) ).buffer( 0.02, join_style = 2 ).simplify( TOL )
	if g.geom_type != 'Polygon': g = max( g.geoms, key = lambda x: x.area )
	b[ 'p' ] = [ [ round( x, 2 ), round( z, 2 ) ] for x, z in list( g.exterior.coords )[ : -1 ] ]
	b[ 'h' ] = [ [ [ round( x, 2 ), round( z, 2 ) ] for x, z in list( r.coords )[ : -1 ] ] for r in g.interiors if Polygon( r ).area > 2 ]
	b[ 'f' ] = [ 0 ] * len( b[ 'p' ] )
print( 'terrace corners', n0, '->', sum( len( b[ 'p' ] ) for b in blocks ) )
# the car park's own blocks. `u`: the frame bays and columns follow; `rows`: src/kristiine.js paints the bays
wing = dict( y = ROOF, cover = FLOOR, p = xz( WING ), h = [], deck = 1, u = [ round( U[ 0 ], 5 ), round( U[ 1 ], 5 ) ], rows = 1, id = 'wing',
	f = [ 0 ] * 9 ) # (its glass is in facade.py)
ne = dict( y = OLD, p = xz( NE ), h = [], deck = 1, u = wing[ 'u' ], rows = 1, id = 'ne', f = [ 0 ] * len( NE ) )
blocks += [ wing, ne ]
for p, y, f in FRONT: blocks.append( dict( y = y, p = xz( p ), h = [], deck = 0, f = f, mat = 'dark' ) )
blocks.append( dict( y = NORTH_HOUSE[ 4 ], p = xz( rect( *NORTH_HOUSE[ : 4 ] ) ), h = [], deck = 0, f = [ 0 ] * 4 ) )
blocks.append( dict( y = NE_CORE[ 4 ], p = xz( rect( *NE_CORE[ : 4 ] ) ), h = [], deck = 0, f = [ 0 ] * 4, house = 1 ) )
for u0, v0, u1, v1, y in HOUSES: blocks.append( dict( y = y, p = xz( rect( u0, v0, u1, v1 ) ), h = [], deck = 0, f = [ 0 ] * 4, house = 1 ) )
blocks.append( dict( y = 25.3, p = xz( rect( *ATRIUM ) ), h = [], deck = 0, f = [ 0 ] * 4, glass = 1, house = 1 ) )

# ramps: the bridge from Tulika as the lidar measured it along the mapped ramp (5 Dec 2026), 8 m wide on the photo;
# the roof deck's ramp
bridge = dict( S[ 'ramps' ][ 0 ] ); bridge[ 'w' ] = 8.0
# (26 Dec 2026) The parapets begin where the real ones do, 4.65 m up the line (10 cm photo; OSM's lift gate stands there too): before that it is the yard.
# The last sloped point stood 1.8 m short of the wing's west wall and the level piece from there on was taken for the floor inside: no deck drawn and
# no parapet, a car went down through it. A point just inside the wall now. Points on a straight grade (4 cm) go: the triangles pay for the real parapets.
FOOT = 4.65
def ramp_line( Q ):
	a, b = Q[ 0 ], Q[ 1 ]; t = FOOT / math.dist( a[ : 2 ], b[ : 2 ] )
	foot = [ round( a[ k ] + ( b[ k ] - a[ k ] ) * t, 2 ) for k in range( 3 ) ]
	k = next( i for i, q in enumerate( Q ) if q[ 2 ] >= FLOOR ); a, b = Q[ k ], Q[ k + 1 ]; L = math.dist( a[ : 2 ], b[ : 2 ] )
	s = next( i / 100 for i in range( int( L * 100 ) ) if all( wingP.contains( Point( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * i / 100 / L - ( b[ 1 ] - a[ 1 ] ) / L * o, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * i / 100 / L + ( b[ 0 ] - a[ 0 ] ) / L * o ) ) for o in ( - 4.0, 4.0 ) ) )
	wall = [ round( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( s + 0.05 ) / L, 2 ), round( a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( s + 0.05 ) / L, 2 ), FLOOR ]
	P = [ foot ] + Q[ 1 : k + 1 ]; run = [ 0 ]
	for p, q in zip( P, P[ 1 : ] ): run.append( run[ -1 ] + math.dist( p[ : 2 ], q[ : 2 ] ) )
	keep = { 0, len( P ) - 1 }
	def split( i, j ):
		d, m = max( ( abs( P[ n ][ 2 ] - P[ i ][ 2 ] - ( P[ j ][ 2 ] - P[ i ][ 2 ] ) * ( run[ n ] - run[ i ] ) / ( run[ j ] - run[ i ] ) ), n ) for n in range( i + 1, j ) ) if j > i + 1 else ( 0, 0 )
		if d > 0.04: keep.add( m ); split( i, m ); split( m, j )
	split( 0, len( P ) - 1 )
	return [ Q[ 0 ] ] + [ P[ i ] for i in sorted( keep ) ] + [ wall ] + Q[ k + 1 : ]
bridge[ 'pts' ] = ramp_line( bridge[ 'pts' ] ); bridge[ 'own' ] = 1 # own: its parapets are elements of the facade (facade.py), not malls.js's
print( 'ramp points', len( bridge[ 'pts' ] ) )
R = ROOF_RAMP
roof = dict( pts = [ uv( R[ 'u' ], R[ 'v0' ] ) + [ FLOOR ], uv( R[ 'u' ], R[ 'v1' ] ) + [ ROOF ] ], w = R[ 'w' ], kind = 'inner' )

# ---- the car park's own things, in the frame (src/kristiine.js) ----
# rows of bays: [ surface, u0, u1, v of the back line, 1 single towards -v / 2 single towards +v / 3 both ]
rows = [
	# the covered floor
	[ 'floor', - 1225, - 1182.5, 729.5, 2 ], [ 'floor', - 1229, - 1194, 750, 3 ], [ 'floor', - 1207, - 1192, 784, 3 ], [ 'floor', - 1241, - 1188.5, 812, 3 ],
	# the wing's roof (off the photo: a row under the north houses, a double row, bays west of the glass roof and along the south)
	[ 'roof', - 1247.5, - 1235, 743.5, 2 ], [ 'roof', - 1222.5, - 1195, 729.5, 2 ], [ 'roof', - 1225, - 1190, 762, 3 ], [ 'roof', - 1207, - 1184.5, 786, 3 ], [ 'roof', - 1217.5, - 1192.5, 822, 1 ], [ 'roof', - 1247.5, - 1237.5, 786, 3 ],
	# the old roof deck (photo: a row along the north parapet, two double rows, a row along the south)
	[ 'ne', - 1220, - 1165, 650, 2 ], [ 'ne', - 1217.5, - 1167.5, 670, 3 ], [ 'ne', - 1217.5, - 1167.5, 695, 3 ], [ 'ne', - 1220, - 1185, 717, 1 ] ]
# columns of the covered floor: on the back lines of the double rows, every third bay
# (none in the way of a car coming in off the ramp: its line runs on east-north-east from the wing's north-west corner)
cols = [ [ u, 750 ] for u in ( - 1219, - 1211.5, - 1204, - 1196.5 ) ] + [ [ u, 784 ] for u in ( - 1204, - 1196.5 ) ] + [ [ u, 812 ] for u in ( - 1238.5, - 1231, - 1223.5, - 1216, - 1208.5, - 1201, - 1193.5 ) ]
# doors (my placing, not measured): [ level, u, v, facing ( du, dv ), width, text ]
doors = [ [ 'floor', - 1218.4, 796.0, 0, 1, 8, 'COOP' ], [ 'floor', - 1218.4, 772.0, 0, - 1, 8, 'KESKUS' ], [ 'floor', - 1210, 729.5, 0, 1, 8, 'KESKUS' ],
	[ 'roof', - 1211, 729.5, 0, 1, 8, 'KESKUS' ], [ 'roof', - 1232.5, 807.0, 0, - 1, 7, 'COOP' ], [ 'ne', - 1222.0, 694.0, 1, 0, 6, 'KESKUS' ] ]
# the way a car drives from the ramp's mouth to the foot of the roof ramp (scripts/malls/drive-check.mjs walks it): east across
# the plaza, south down the east lane
way = [ uv( - 1240, 758 ), uv( - 1192, 761 ), uv( - 1184, 770 ), uv( - 1182, 788 ), uv( - 1178.5, 795 ) ]
park = dict( way = way, u = list( U ), v = list( V ), floor = FLOOR, roof = ROOF, ne = OLD, atrium = list( ATRIUM ), rows = rows, cols = cols, doors = doors,
	roofRamp = ROOF_RAMP, link = list( LINK ), west = [ list( WEST[ 0 ] ), list( WEST[ 1 ] ) ] )

site = dict( id = 'kristiine', name = S[ 'name' ], style = dict( wall = '#aeb1b4', band = '#8f9397', accent = '#2b2d31', glass = '#5d7a92' ),
	frame = dict( u = list( U ), v = list( V ) ), facade = facade( bridge[ 'pts' ], lambda x, z: ( x * U[ 0 ] + z * U[ 1 ], x * V[ 0 ] + z * V[ 1 ] ), WEST, doors, dict( floor = FLOOR, roof = ROOF, ne = OLD ) ), blocks = blocks, ramps = [ bridge, roof ], garages = [], under = [], signs = [],
	photoCut = [ [ -812.5, 1221.0, -803.0, 1221.0, -803.0, 1228.5, -812.5, 1228.5 ] ], # a photo wall 17 m high in the tower ring (scripts/malls/photo-check.mjs)
	photoKeep = [ [ -951, 1166, -930, 1194 ], [ -1031, 1068, -1020, 1082 ] ], # the loading yard's low house and the neighbour: the map's own, with their photos
	portals = [], cut = S[ 'cut' ], c = S[ 'c' ], r = S[ 'r' ], park = park )
json.dump( dict( sites = [ site ] ), open( HERE + '/../../src/kristiine-data.json', 'w' ), separators = ( ',', ':' ) )
print( 'blocks', len( blocks ), 'bytes', os.path.getsize( HERE + '/../../src/kristiine-data.json' ) )
