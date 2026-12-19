# Place signs out of Tallinn: where the game's car roads cross the line between two settlements (Maa- ja Ruumiamet's
# asustusüksused: linn, alev, alevik, küla). Writes src/place-signs-data.json, drawn by src/signs.js beside the Tallinn signs:
#   [ { t, x, z, yaw (the way the traffic that reads it drives), n: name } ]
#   t 3: the white "Asula" sign (571) for traffic coming into a town or alevik, black name on white
#   t 4: the same struck through in red (572) for traffic leaving it
#   t 5: a blue name board for traffic coming into a village (küla), only on roads with a painted centre line
# Tallinn's own limit keeps its signs (scripts/street/build-signs.py, t 0..2: their hull is the "town" of roads.js and
# build-rails.py, so these types stay out of it).
# Where the 571 / 572 pair stands (Martin, 19 Dec 2026: "put them in the right place"): the real sign is at the first houses,
# not on the settlement's line. From the line the road is followed into the town (the game's road pieces chained end to
# end) until the LOD2 buildings come within 40 m of it (10 roof / wall points); the pair stands 25 m before that. An OSM traffic_sign=city_limit /
# EE:571 node on the way there wins. No building data near (the old area's alevikud: only Tallinn's LOD2 is cached) or no
# houses within 1.5 km: on the line, as before.
#   python3 scripts/street/build-place-signs.py <folder with asustusyksus.shp> [<lod2 folder> <west.osm>]   (needs public/city)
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

# ---- the road pieces end to end, to follow a road into a town ----
import glob, zipfile, io, xml.etree.ElementTree as ET
PIECES = []; ENDS = collections.defaultdict( list )
for cx, cy, d in C.chunks( os.path.join( ROOT, 'public', 'city' ) ):
	for w in d.get( 'w', [] ):
		f = w[ 7 ]
		if w[ 0 ] > 2 or w[ 4 ] == 2 or w[ 6 ] or len( f ) < 4: continue
		P = np.array( f, float ).reshape( -1, 2 ); i = len( PIECES ); PIECES.append( P )
		for e, q in ( ( 0, P[ 0 ] ), ( 1, P[ -1 ] ) ): ENDS[ ( round( q[ 0 ] * 2 ), round( q[ 1 ] * 2 ) ) ].append( ( i, e ) )
PT = cKDTree( np.vstack( [ P.mean( 0 ) for P in PIECES ] ) )
EK = list( ENDS ); ET_ = cKDTree( np.array( EK ) / 2 ) # (ends a little apart still join: pieces are cut at the chunk edges and junctions)
def walk( x, z, ux, uz, far = 1500, step = 5 ):
	"""points every `step` m along the road from ( x, z ) heading ( ux, uz ), following the pieces end to end"""
	best = None
	for i in PT.query_ball_point( [ x, z ], 200 ):
		P = PIECES[ i ]
		for k in range( len( P ) - 1 ):
			a, b = P[ k ], P[ k + 1 ]; d = b - a; L = math.hypot( *d )
			if L < 0.01: continue
			t = max( 0, min( 1, ( ( x - a[ 0 ] ) * d[ 0 ] + ( z - a[ 1 ] ) * d[ 1 ] ) / L / L ) ); e = math.hypot( a[ 0 ] + d[ 0 ] * t - x, a[ 1 ] + d[ 1 ] * t - z )
			al = ( d[ 0 ] * ux + d[ 1 ] * uz ) / L
			if e < 1.5 and abs( al ) > 0.7 and ( best is None or e < best[ 0 ] ): best = ( e, i, k, t, 1 if al > 0 else -1 )
	if not best: return []
	_, i, k, t, sg = best; P = PIECES[ i ] if sg > 0 else PIECES[ i ][ ::-1 ]; k = k if sg > 0 else len( P ) - 2 - k; t = t if sg > 0 else 1 - t
	pos = P[ k ] + ( P[ k + 1 ] - P[ k ] ) * t; out = [ pos.copy() ]; gone = 0.0; seen = { i }; nxt = k + 1
	while gone < far:
		while nxt < len( P ) and gone < far:
			v = P[ nxt ] - pos; L = math.hypot( *v )
			if L <= step - ( gone % step ) + 1e-9 and L > 0: gone += L; pos = P[ nxt ].copy(); nxt += 1
			elif L > 0: m = step - ( gone % step ); pos = pos + v / L * m; gone += m; out.append( pos.copy() )
			else: nxt += 1
		if gone >= far: break
		h = P[ -1 ] - P[ -2 ]; h = h / ( math.hypot( *h ) or 1 ); go = None
		for j, e in [ c for q in ET_.query_ball_point( P[ -1 ], 2.0 ) for c in ENDS[ EK[ q ] ] ]:
			if j in seen: continue
			Q = PIECES[ j ] if e == 0 else PIECES[ j ][ ::-1 ]; g = Q[ 1 ] - Q[ 0 ]; g = g / ( math.hypot( *g ) or 1 )
			c = h @ g
			if c > 0.8 and ( go is None or c > go[ 0 ] ): go = ( c, j, Q )
		if not go: break
		seen.add( go[ 1 ] ); P = go[ 2 ]; nxt = 1
	return out

# building points (LOD2 vertices, every 2nd) in game coordinates, and the OSM city limit nodes
BP = np.zeros( ( 0, 2 ) )
if len( sys.argv ) > 2:
	pts = []
	for z_ in glob.glob( os.path.join( sys.argv[ 2 ], '*.zip' ) ):
		Z = zipfile.ZipFile( z_ ); names = Z.namelist()
		fw = [ float( v ) for v in Z.read( [ n for n in names if n.endswith( '.fwt' ) ][ 0 ] ).split() ]; oE, oN = fw[ 3 ], fw[ 7 ]
		k = 0
		for line in io.TextIOWrapper( Z.open( [ n for n in names if n.endswith( '.obj' ) ][ 0 ] ), encoding = 'latin-1' ):
			if line.startswith( 'v ' ):
				k += 1
				if k % 2: continue
				a = line.split(); pts.append( ( float( a[ 1 ] ) + oE - 542000, 6589000 - ( float( a[ 2 ] ) + oN ) ) )
	BP = np.array( pts ); print( 'building points', len( BP ) )
BT = cKDTree( BP ) if len( BP ) else None
LIM = []
if len( sys.argv ) > 3:
	from pyproj import Transformer
	tr = Transformer.from_crs( 4326, 3301, always_xy = True )
	for ev, el in ET.iterparse( sys.argv[ 3 ], events = ( 'end', ) ):
		if el.tag == 'node':
			ts = ' '.join( x.get( 'v' ) for x in el.findall( 'tag' ) if x.get( 'k' ).startswith( 'traffic_sign' ) )
			if 'city_limit' in ts or 'EE:571' in ts or 'EE:572' in ts:
				E, N = tr.transform( float( el.get( 'lon' ) ), float( el.get( 'lat' ) ) )
				if play.contains( Point( E - 542000, 6589000 - N ) ): LIM.append( ( E - 542000, 6589000 - N ) )
			el.clear()
		elif el.tag in ( 'way', 'relation' ): el.clear()
	print( 'OSM city limit signs in the area', len( LIM ) )
LT = cKDTree( np.array( LIM ) ) if LIM else None
def townEdge( x, z, ux, uz, town ):
	"""where the 571 / 572 pair stands on the road from the line ( x, z ) into `town` ( ux, uz into it )"""
	if BT is None or not BT.query_ball_point( [ x, z ], 3000 ): return x, z, ux, uz, 'line, no building data'
	W = walk( x, z, ux, uz )
	if len( W ) < 3: return x, z, ux, uz, 'line, road not followed'
	for k, q in enumerate( W ):
		if k > 4 and where( q[ 0 ], q[ 1 ] ) != town: break # (the line itself lies a step behind: the crossing is on the far side of it)
		if LT is not None and LT.query_ball_point( q, 12 ):
			return ( *q, *dirAt( W, k ), 'osm' )
		if len( BT.query_ball_point( q, 40 ) ) >= 10:
			k2 = max( 0, k - 5 ); return ( *W[ k2 ], *dirAt( W, k2 ), 'houses' if k2 else 'houses at the line' )
	NOH.append( ( len( W ), round( x ), round( z ), S[ town ][ 'name' ] ) ); return x, z, ux, uz, 'line, no houses'
def dirAt( W, k ):
	a, b = W[ max( 0, k - 1 ) ], W[ min( len( W ) - 1, k + 1 ) ]; d = b - a; L = math.hypot( *d ) or 1
	return d[ 0 ] / L, d[ 1 ] / L
HOW = collections.Counter(); NOH = []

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
		if S[ frm ][ 't' ] in ASULA: # leaving a town: the struck sign at the town's edge, on the way out
			ex, ez, vx, vz, how = townEdge( x, z, -dx, -dz, frm ); HOW[ how ] += 1
			put( 4, S[ frm ][ 'name' ], ex, ez, -vx, -vz, hw )
		# a village's name board only on the roads with a painted centre line (main roads, the county roads): a street from one
		# suburb village into the next has none (the asula sign is on every road into a town or alevik)
		if S[ to ][ 't' ] in ASULA:
			ex, ez, vx, vz, how = townEdge( x, z, dx, dz, to ); HOW[ how ] += 1
			put( 3, S[ to ][ 'name' ], ex, ez, vx, vz, hw )
		elif main: put( 5, S[ to ][ 'name' ], x, z, dx, dz, hw, 6 if S[ frm ][ 't' ] in ASULA else 0 )
json.dump( out, open( os.path.join( ROOT, 'src', 'place-signs-data.json' ), 'w' ), separators = ( ',', ':' ), ensure_ascii = False )
print( 'town signs placed by', dict( HOW ) ); print( sorted( NOH )[ :: max( 1, len( NOH ) // 15 ) ] )
print( n, 'crossings,', len( out ), 'signs', collections.Counter( o[ 't' ] for o in out ), len( set( o[ 'n' ] for o in out ) ), 'places' )
