# Place signs out of Tallinn: where the game's car roads cross the line between two settlements (Maa- ja Ruumiamet's
# asustusüksused: linn, alev, alevik, küla). Writes src/place-signs-data.json, drawn by src/signs.js beside the Tallinn signs:
#   [ { t, x, z, yaw (the way the traffic that reads it drives), n: name } ]
#   t 3: the white "Asula" sign (571) for traffic coming into a town or alevik, black name on white
#   t 4: the same struck through in red (572) for traffic leaving it
#   t 5: a blue name board for traffic coming into a village (küla), only on roads with a painted centre line
# Tallinn's own limit keeps its signs (scripts/street/build-signs.py, t 0..2: their hull is the "town" of roads.js and
# build-rails.py, so these types stay out of it). The real 571 often stands at the first houses, not on the settlement's
# line: here it is on the line.
#   python3 scripts/street/build-place-signs.py <folder with asustusyksus.shp>     (needs the map in public/city)
#   The shapefile: https://geoportaal.maaamet.ee/docs/haldus_asustus/asustusyksus_shp.zip (cp1257)
import sys, os, json, math, collections
import numpy as np, shapefile
from shapely.geometry import Polygon, Point, shape
from shapely.strtree import STRtree
from shapely.prepared import prep
from scipy.spatial import cKDTree
sys.path.insert( 0, os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', 'paint' ) )
import citydata as C
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
AREA = json.load( open( os.path.join( ROOT, 'scripts', 'area.json' ) ) )
play = Polygon( [ ( e - 542000, - ( n - 6589000 ) ) for e, n in AREA ] ).buffer( - 30 )
ASULA = { '4', '5', '7' } # linn, vallasisene linn, alevik (6 is a district of Tallinn, 8 a village)

# settlements in game coordinates (x = E - 542000, z = 6589000 - N)
R = shapefile.Reader( os.path.join( sys.argv[ 1 ], 'asustusyksus' ), encoding = 'cp1257' )
S = []
for sr in R.iterShapeRecords():
	g = shape( sr.shape.__geo_interface__ )
	from shapely.affinity import affine_transform
	g = affine_transform( g, [ 1, 0, 0, -1, -542000, 6589000 ] )
	if not g.intersects( play ): continue
	rec = sr.record; name = rec[ 'ANIMI' ].split( ' / ' )[ 0 ].strip()
	for suf in ( ' küla', ' alevik', ' alev', ' linn', ' linnaosa' ): name = name[ : -len( suf ) ] if name.endswith( suf ) else name
	S.append( dict( g = g, p = prep( g ), name = name, t = rec[ 'TYYP' ], tallinn = rec[ 'ONIMI' ] == 'Tallinn' ) )
tree = STRtree( [ s[ 'g' ] for s in S ] )
def where( x, z ):
	P = Point( x, z )
	for i in tree.query( P ):
		if S[ i ][ 'p' ].contains( P ): return i
	return None
print( 'settlements', len( S ), collections.Counter( s[ 't' ] for s in S ) )

# the game's car roads: kind 1 main roads, kind 2 streets 4.5 m and wider, paved, not in tunnels
segs = []; gp = []
for cx, cy, d in C.chunks( os.path.join( ROOT, 'public', 'city' ) ):
	for w in d.get( 'w', [] ):
		f = w[ 7 ]
		if w[ 0 ] > 2 or w[ 4 ] == 2 or w[ 6 ] or len( f ) < 4: continue
		for k in range( 0, len( f ), 2 ): gp.append( ( f[ k ], f[ k + 1 ], w[ 1 ] ) )
		if w[ 0 ] == 2 and w[ 1 ] < 4.5: continue
		for k in range( 0, len( f ) - 2, 2 ): segs.append( ( f[ k ], f[ k + 1 ], f[ k + 2 ], f[ k + 3 ], w[ 1 ] / 2, w[ 3 ], w[ 0 ] == 1 or ( len( w ) > 11 and w[ 11 ] and w[ 11 ][ 0 ] ) ) )
gp = np.array( gp ); gt = cKDTree( gp[ :, :2 ] )
print( 'road segments', len( segs ) )

out = []; seen = collections.defaultdict( list )
OLD = json.load( open( os.path.join( ROOT, 'src', 'signs-data.json' ) ) )
def clear( x, z ):
	"""not on another carriageway, not on another sign"""
	for i in gt.query_ball_point( [ x, z ], 12 ):
		if math.hypot( gp[ i, 0 ] - x, gp[ i, 1 ] - z ) < gp[ i, 2 ] / 2 + 0.9: return False
	return not any( math.hypot( o[ 'x' ] - x, o[ 'z' ] - z ) < 3 for o in out + OLD )
def put( t, name, x, z, ux, uz, hw, ahead = 0 ):
	x += ux * ahead; z += uz * ahead
	sx, sz = x - uz * ( hw + 2.2 ), z + ux * ( hw + 2.2 ) # right of travel (x east, z south)
	if not play.contains( Point( sx, sz ) ) or not clear( sx, sz ): return
	key = ( t, name )
	# one sign per settlement and direction in 250 m (a road along the line crosses it many times; a split carriageway twice)
	if any( math.hypot( sx - a, sz - b ) < 250 and ( ux * dx + uz * dz ) > 0.3 for a, b, dx, dz in seen[ key ] ): return
	seen[ key ].append( ( sx, sz, ux, uz ) )
	out.append( { 't': t, 'x': round( sx, 2 ), 'z': round( sz, 2 ), 'yaw': round( math.atan2( ux, uz ), 3 ), 'n': name } )

n = 0
for ax, az, bx, bz, hw, oneway, main in segs:
	ia = where( ax, az ); ib = where( bx, bz )
	if ia == ib or ia is None or ib is None: continue
	if S[ ia ][ 'tallinn' ] or S[ ib ][ 'tallinn' ]: continue # Tallinn's own limit and its districts: build-signs.py
	# the crossing: halve the segment until it is under a metre
	lo, hi = 0.0, 1.0
	for _ in range( 12 ):
		m = ( lo + hi ) / 2
		if where( ax + ( bx - ax ) * m, az + ( bz - az ) * m ) == ia: lo = m
		else: hi = m
	x, z = ax + ( bx - ax ) * lo, az + ( bz - az ) * lo; l = math.hypot( bx - ax, bz - az )
	if l < 0.5: continue
	ux, uz = ( bx - ax ) / l, ( bz - az ) / l; n += 1
	for frm, to, sg in ( ( ia, ib, 1 ), ) + ( () if oneway else ( ( ib, ia, -1 ), ) ):
		dx, dz = ux * sg, uz * sg
		if S[ frm ][ 't' ] in ASULA: put( 4, S[ frm ][ 'name' ], x, z, dx, dz, hw )
		# a village's name board only on the roads with a painted centre line (main roads, the county roads): a street from one
		# suburb village into the next has none (the asula sign is on every road into a town or alevik)
		if S[ to ][ 't' ] in ASULA or main: put( 3 if S[ to ][ 't' ] in ASULA else 5, S[ to ][ 'name' ], x, z, dx, dz, hw, 6 if S[ frm ][ 't' ] in ASULA else 0 )
json.dump( out, open( os.path.join( ROOT, 'src', 'place-signs-data.json' ), 'w' ), separators = ( ',', ':' ), ensure_ascii = False )
print( n, 'crossings,', len( out ), 'signs', collections.Counter( o[ 't' ] for o in out ), len( set( o[ 'n' ] for o in out ) ), 'places' )
