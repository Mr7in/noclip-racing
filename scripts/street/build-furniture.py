# What every fence, bench, bin and parking barrier of the map looks like, and the street furniture the map build left out (Martin, 26 Dec 2026:
# "more kinds of fences: plank, wire, metal and green; the furniture as it is in Tallinn; the barriers where they really stand").
# Needs public/city, .cache/osm/furn.json + ctx.json (the two queries in .claude/rules/street-furniture.md) and .cache/osm/kat (the cadastre's shapefile).
#   python3 scripts/street/build-furniture.py       (after build-streetkit.py and rannamae.py: it replaces their `lgate` and adds `mob`)
# Writes
#   public/furniture.json  { n: chunks, c: { "<cx>_<cy>": [ fences, props, added ] } }
#       fences  the look of every fence panel (types 9 and 12) of the chunk in the map's own order, run lengths: "c12a3" = 12 of c, 3 of a (STYLES in src/fences.js)
#       props   [ index, look, ... ] of the props that are not look 0 (index counts the chunk's props); look 15 = not there (inside a house, gone from OSM)
#       added   [ type, x, z, look, ... ] benches (5) and bins (6) mapped since
#   public/streetkit.json  lgate [ x, z, yaw, length, kind ] (kind 0 one arm, 1 one arm resting on a fork post, 2 open: the arm stands up), mob [ x, z, yaw, kind, arg ] (raceway.js `mobiles`)
import sys, os, json, math, collections, zlib
import numpy as np, shapefile
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, Point, LineString
from shapely.strtree import STRtree
from shapely.prepared import prep
from pyproj import Transformer
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ); os.chdir( ROOT )
sys.path.insert( 0, 'scripts/paint' ); import citydata as C
T = Transformer.from_crs( 4326, 3301, always_xy = True )
play = prep( Polygon( [ ( e - 542000, 6589000 - n ) for e, n in json.load( open( 'scripts/area.json' ) ) ] ) )
inside = lambda x, z: play.contains( Point( x, z ) )
h32 = lambda *a: zlib.crc32( repr( a ).encode() ) & 0xffffffff
def pick( seed, table ): # [ ( look, weight ), ... ] by a hash: the same fence gets the same look in every build
	s = sum( w for _, w in table ); r = ( h32( seed ) % 100000 ) / 100000 * s
	for k, w in table:
		r -= w
		if r < 0: return k
	return table[ -1 ][ 0 ]
def load( f ):
	d = json.load( open( f ) )[ 'elements' ]; N = {}; TG = {}; W = {}
	ids = [ e[ 'id' ] for e in d if e[ 'type' ] == 'node' ]; E, NN = T.transform( [ e[ 'lon' ] for e in d if e[ 'type' ] == 'node' ], [ e[ 'lat' ] for e in d if e[ 'type' ] == 'node' ] )
	for i, e, n in zip( ids, E, NN ): N[ i ] = ( e - 542000, 6589000 - n )
	for e in d:
		if e[ 'type' ] == 'node' and e.get( 'tags' ): TG[ e[ 'id' ] ] = e[ 'tags' ]
		elif e[ 'type' ] == 'way': W[ e[ 'id' ] ] = ( e[ 'nodes' ], e.get( 'tags', {} ) )
	del d; return N, TG, W
N, TG, W = load( '.cache/osm/furn.json' ); CN, _, CW = load( '.cache/osm/ctx.json' ); print( 'osm', len( TG ), len( W ), len( CW ), flush = True )

# ---- houses and land uses ----
B = []; ctx = { 'school': [], 'work': [], 'pitch': [], 'green': [], 'plots': [], 'grave': [] }; rail = []
for i, ( nd, t ) in CW.items():
	if t.get( 'railway' ) in ( 'rail', 'light_rail', 'narrow_gauge' ) and len( nd ) > 1: rail.append( LineString( [ CN[ n ] for n in nd ] ) ); continue
	if len( nd ) < 4 or nd[ 0 ] != nd[ -1 ]: continue
	try: p = Polygon( [ CN[ n ] for n in nd ] ).buffer( 0 )
	except Exception: continue
	if p.is_empty: continue
	if t.get( 'building' ) and t[ 'building' ] not in ( 'roof', 'carport', 'no', 'ruins', 'construction', 'proposed' ) and not str( t.get( 'layer', '0' ) ).startswith( '-' ) and t.get( 'location' ) != 'underground': B.append( p ); continue
	a, l, le = t.get( 'amenity' ), t.get( 'landuse' ), t.get( 'leisure' )
	if a in ( 'school', 'kindergarten', 'university', 'college', 'hospital' ) or le == 'playground': ctx[ 'school' ].append( p )
	elif le in ( 'pitch', 'stadium', 'sports_centre' ): ctx[ 'pitch' ].append( p )
	elif l in ( 'industrial', 'port', 'railway', 'depot', 'garages', 'construction', 'quarry', 'military' ) or t.get( 'power' ) or a == 'prison' or t.get( 'aeroway' ) or t.get( 'man_made' ) in ( 'wastewater_plant', 'water_works', 'works', 'storage_tank' ): ctx[ 'work' ].append( p )
	elif a == 'grave_yard' or l == 'cemetery': ctx[ 'grave' ].append( p )
	elif le == 'park' or l in ( 'religious', 'churchyard' ): ctx[ 'green' ].append( p )
	elif l in ( 'allotments', 'farmyard', 'farmland', 'orchard', 'plant_nursery' ): ctx[ 'plots' ].append( p )
del CN, CW, _; BT = STRtree( B ); XT = { k: STRtree( v ) for k, v in ctx.items() }; RT = STRtree( rail ); print( 'houses', len( B ), { k: len( v ) for k, v in ctx.items() }, flush = True )
def housed( x, z, m = 0.3 ): # inside a house by more than m
	q = Point( x, z )
	return any( B[ j ].contains( q ) and B[ j ].exterior.distance( q ) > m for j in BT.query( q ) )
def within( k, x, z, r = 3 ):
	q = Point( x, z ); return any( ctx[ k ][ j ].distance( q ) <= r for j in XT[ k ].query( q.buffer( r ) ) )
indoors = lambda t: t.get( 'indoor' ) == 'yes' or str( t.get( 'level', '0' ) ).split( ';' )[ 0 ] not in ( '0', '' ) or str( t.get( 'layer', '0' ) ).startswith( '-' )

# ---- the game's own streets: true axis and width ----
SG = {}; FW = {}; raw = []; seg = []; gc_ = __import__( 'gc' )
for cx, cy, d in C.chunks(): # one pass, only what is needed of it: the whole map does not fit in 8 GB
	raw.append( ( cx, cy, np.array( d.get( 'b', [] ), 'f4' ), np.array( d.get( 'p', [] ), 'f4' ) ) )
	for w in d.get( 'w', [] ):
		if w[ 4 ]: continue
		f = w[ 7 ]
		for k in range( 0, len( f ) - 3, 2 ): seg.append( ( f[ k ], f[ k + 1 ], f[ k + 2 ], f[ k + 3 ], w[ 1 ], w[ 0 ] ) )
	if len( seg ) > 200000: SG.setdefault( 'np', [] ).append( np.array( seg, 'f4' ) ); seg = []
SEG = np.concatenate( SG.pop( 'np' ) + [ np.array( seg, 'f4' ).reshape( -1, 6 ) ] ); del seg; print( 'way pieces', len( SEG ), 'chunks', len( raw ), flush = True )
class Near: # way pieces by the middle, asked round a point
	def __init__( me, A ): me.A = A.astype( 'f8' ); me.t = cKDTree( ( A[ :, 0:2 ] + A[ :, 2:4 ] ) / 2 ); me.h = np.hypot( A[ :, 2 ] - A[ :, 0 ], A[ :, 3 ] - A[ :, 1 ] ) / 2; me.long = np.nonzero( me.h > 25 )[ 0 ]
	def get( me, x, z, r ): return me.A[ np.concatenate( [ np.array( me.t.query_ball_point( ( x, z ), r + 25 ), int ), me.long ] ) ]
SG = Near( SEG[ SEG[ :, 5 ] <= 3 ] ); FW = Near( SEG[ SEG[ :, 5 ] > 3 ] ); del SEG
def near( S, x, z, r = 12, dirn = None ): # nearest axis: ( distance, foot x, z, unit dx, dz, width, kind )
	Q = S.get( x, z, r ); d = Q[ :, 2:4 ] - Q[ :, 0:2 ]; l = np.hypot( d[ :, 0 ], d[ :, 1 ] ); ok = l > 0.05
	if dirn: ok &= np.abs( d[ :, 0 ] * dirn[ 0 ] + d[ :, 1 ] * dirn[ 1 ] ) > 0.86 * l
	Q = Q[ ok ]; l = l[ ok ]; d = d[ ok ] / l[ :, None ]
	if not len( Q ): return None
	t = np.clip( ( x - Q[ :, 0 ] ) * d[ :, 0 ] + ( z - Q[ :, 1 ] ) * d[ :, 1 ], 0, l ); px, pz = Q[ :, 0 ] + d[ :, 0 ] * t, Q[ :, 1 ] + d[ :, 1 ] * t; e = np.hypot( x - px, z - pz ); j = int( np.argmin( e ) )
	return ( float( e[ j ] ), float( px[ j ] ), float( pz[ j ] ), float( d[ j, 0 ] ), float( d[ j, 1 ] ), float( Q[ j, 4 ] ), int( Q[ j, 5 ] ) ) if e[ j ] < r else None

# ================= fences =================
A, G, D2, K, L4, W5, M6, S7, Z8, Z9, I10, P11, N12, R13, Q14, Q15 = 'abcdefghijklmnop' # the letters of STYLES (src/fences.js), in this order:
# a brown planks, b weathered planks, c dark lying slats, d green planks, e brown pickets, f white pickets, g green welded panels, h grey welded panels, i galvanised chain link,
# j green chain link, k black iron bars, l the 2.2 m security mesh, m the 3 m ball court mesh, n brown profiled sheet, o low tube rail, p grey concrete panels
HOME = [ ( A, 20 ), ( G, 15 ), ( D2, 11 ), ( K, 5 ), ( L4, 13 ), ( W5, 4 ), ( S7, 10 ), ( M6, 9 ), ( Z8, 5 ), ( Z9, 5 ), ( R13, 3 ) ] # weights are a guess from 40 Mapillary photos
def osmLook( i, t, x, z ):
	f, m, col = t.get( 'fence_type', '' ), t.get( 'material', '' ), t.get( 'colour', '' ); green = 'green' in col
	try: ht = float( str( t.get( 'height', '0' ) ).split( ' ' )[ 0 ].replace( ',', '.' ) )
	except ValueError: ht = 0
	if ht >= 2.8: return N12
	if f in ( 'chain_link', 'wire', 'net', 'barbed_wire', 'electric' ) or m == 'wire': return Z9 if green else pick( i, [ ( Z8, 2 ), ( Z9, 1 ) ] )
	if f in ( 'wire_mesh', 'panel', 'metal' ): return P11 if ht >= 2 else S7 if not green and col else pick( i, [ ( M6, 1 ), ( S7, 1 ) ] )
	if f in ( 'railing', 'handrail', 'knee_rail', 'pole', 'chain' ): return Q14
	if f in ( 'bars', 'metal_bars', 'wrought_iron' ): return I10
	if f == 'slatted': return pick( i, [ ( D2, 1 ), ( L4, 1 ) ] )
	if f in ( 'concrete', 'stone', 'brick' ) or m in ( 'concrete', 'brick', 'stone' ): return Q15
	if f in ( 'wood', 'split_rail' ) or m == 'wood': return pick( i, [ ( A, 3 ), ( G, 3 ), ( D2, 1 ), ( K, 1 ), ( L4, 2 ) ] )
	if within( 'pitch', x, z ): return pick( i, [ ( N12, 2 ), ( M6, 1 ) ] )
	if within( 'work', x, z ): return pick( i, [ ( P11, 4 ), ( Z8, 4 ), ( S7, 2 ), ( Q15, 1 ), ( R13, 1 ) ] )
	if within( 'school', x, z ): return pick( i, [ ( M6, 5 ), ( S7, 3 ), ( Z9, 1 ), ( I10, 1 ) ] )
	if within( 'grave', x, z ) or within( 'green', x, z ): return pick( i, [ ( I10, 4 ), ( Z9, 1 ), ( M6, 1 ) ] )
	if within( 'plots', x, z ): return pick( i, [ ( Z8, 3 ), ( Z9, 2 ), ( G, 1 ), ( L4, 1 ) ] )
	if m in ( 'metal', 'steel' ): return pick( i, [ ( I10, 1 ), ( S7, 2 ), ( M6, 2 ) ] )
	return pick( i, HOME )
segF = []; look = []; wild = 0
for i, ( nd, t ) in W.items():
	if t.get( 'barrier' ) != 'fence': continue
	P = [ N[ n ] for n in nd if n in N ]
	if len( P ) < 2: continue
	mx, mz = P[ len( P ) // 2 ]; k = osmLook( i, t, mx, mz )
	for a, b in zip( P, P[ 1: ] ): segF.append( LineString( [ a, b ] ) ); look.append( k )
FT = STRtree( segF )
R = shapefile.Reader( [ os.path.join( '.cache/osm/kat', f ) for f in os.listdir( '.cache/osm/kat' ) if f.lower().endswith( '.shp' ) ][ 0 ], encoding = 'cp1257', encodingErrors = 'replace' )
fn = [ f[ 0 ].lower() for f in R.fields[ 1: ] ]; iu, ia, i1, i2 = fn.index( 'tunnus' ), fn.index( 'pindala' ), fn.index( 'siht1' ), fn.index( 'siht2' ); PL = []; PK = []
for sr in R.iterShapeRecords( bbox = ( 512000, 6560000, 566000, 6610000 ) ):
	r = sr.record
	if r[ i1 ] != 'ELAMUMAA' and r[ i1 ].lower() != 'elamumaa' or not 200 < float( r[ ia ] or 0 ) < 3200: continue
	PL.append( Polygon( [ ( e - 542000, 6589000 - n ) for e, n in sr.shape.points[ : ( sr.shape.parts[ 1 ] if len( sr.shape.parts ) > 1 else None ) ] ] ) ); PK.append( r[ iu ] )
PT = STRtree( PL ); print( 'fence pieces', len( segF ), 'plots', len( PL ), flush = True )
def yard( x, z ): # the plot whose edge the panel lies on; two neighbours share one fence: the smaller number has it
	q = Point( x, z ); o = [ PK[ j ] for j in PT.query( q.buffer( 0.6 ) ) if PL[ j ].exterior.distance( q ) < 0.6 ]
	return min( o ) if o else None

# ================= benches, bins =================
OLD = Polygon( [ ( 30, -520 ), ( 560, -560 ), ( 720, 20 ), ( 420, 330 ), ( 60, 330 ), ( -120, 60 ) ] ) # the old town and Toompea
def benchLook( i, t, x, z ):
	if t.get( 'material' ) in ( 'concrete', 'stone' ): return 3
	if t.get( 'colour' ) == 'white' or OLD.contains( Point( x, z ) ): return 2 if t.get( 'backrest' ) != 'no' else 1
	return 1 if t.get( 'backrest' ) == 'no' else 0
def binLook( i, t, x, z ):
	m = t.get( 'material' )
	if m in ( 'concrete', 'stone' ): return 1
	if m == 'wood': return 2
	return 3 if h32( 'bin', i ) % 4 == 0 else 0
item = { 5: {}, 6: {} }
for i, t in TG.items():
	a = t.get( 'amenity' )
	if a in ( 'bench', 'waste_basket' ) and i in N and inside( *N[ i ] ) and not indoors( t ): item[ 5 if a == 'bench' else 6 ][ i ] = t
IT = { k: ( list( v ), cKDTree( [ N[ i ] for i in v ] ) ) for k, v in item.items() }

M = C.manifest(); gE, gN, ch = M[ 'gridE' ], M[ 'gridN' ], M[ 'chunk' ]; out = {}; cnt = collections.Counter(); usedI = { 5: set(), 6: set() }
key = lambda x, z: '%d_%d' % ( ( x + 542000 - gE ) // ch, ( 6589000 - z - gN ) // ch )
for n, ( cx, cy, b, p ) in enumerate( raw ):
	b = b.tolist(); p = p.tolist(); s = []; last = None; run = ''
	for k in range( 0, len( b ), 5 ):
		ty, x, z = b[ k ], b[ k + 1 ], b[ k + 2 ]
		if ty not in ( 9, 12 ): continue
		if ty == 9:
			j = FT.nearest( Point( x, z ) ); c = look[ j ] if segF[ j ].distance( Point( x, z ) ) < 1.5 else last or S7
		else:
			y = yard( x, z ); c = pick( y, HOME ) if y else last or pick( ( round( x / 40 ), round( z / 40 ) ), HOME )
			if not y: cnt[ 'no plot' ] += 1
		last = c; cnt[ c ] += 1
		if s and s[ -1 ][ 0 ] == c: s[ -1 ][ 1 ] += 1
		else: s.append( [ c, 1 ] )
	v = []
	for k in range( 0, len( p ), 4 ):
		ty, x, z = p[ k ], p[ k + 1 ], p[ k + 2 ]; q = 0
		if ty in ( 5, 6 ):
			ids, tr = IT[ ty ]; e, j = tr.query( ( x, z ) )
			if e > 4: q = 15; cnt[ 'gone', ty ] += 1
			else: i = ids[ j ]; usedI[ ty ].add( i ); q = ( benchLook if ty == 5 else binLook )( i, item[ ty ][ i ], x, z )
		if q != 15 and ty in ( 1, 4, 5, 6, 13, 30, 31 ) and housed( x, z, 0.6 ): q = 15; cnt[ 'in a house', ty ] += 1
		if q: v += [ k // 4, q ]; cnt[ 'look', ty, q ] += 1
	if s or v: out[ '%d_%d' % ( cx, cy ) ] = [ ''.join( c + ( str( m ) if m > 1 else '' ) for c, m in s ), v ]
	if n % 3000 == 0: print( n, len( raw ), flush = True )
for ty in ( 5, 6 ):
	for i, t in item[ ty ].items():
		x, z = N[ i ]
		if i in usedI[ ty ] or IT[ ty ][ 1 ].query( ( x, z ) )[ 0 ] > 4 or housed( x, z ): continue
		o = out.setdefault( key( x, z ), [ '', [] ] )
		if len( o ) < 3: o.append( [] )
		o[ 2 ] += [ ty, round( x, 2 ), round( z, 2 ), ( benchLook if ty == 5 else binLook )( i, t, x, z ) ]; cnt[ 'added', ty ] += 1
json.dump( dict( n = len( raw ), c = out ), open( 'public/furniture.json', 'w' ), separators = ( ',', ':' ) )
print( 'public/furniture.json', os.path.getsize( 'public/furniture.json' ) // 1024, 'kB' )
for k, v in sorted( cnt.items(), key = str ): print( '  ', k, v )

# ================= barriers across ways =================
r2 = lambda v: round( float( v ), 2 ); kit = json.load( open( 'public/streetkit.json' ) ); S = kit[ 'tanavad' ]
at = collections.defaultdict( list ); CAR = { 'service', 'residential', 'unclassified', 'living_street', 'track', 'tertiary', 'secondary', 'primary', 'road', 'pedestrian', 'busway' }
for i, ( nd, t ) in W.items():
	if t.get( 'highway' ):
		for k, n in enumerate( nd ): at[ n ].append( ( i, k ) )
HAND = { 1559790393: [ -978.72, 1235.63, -2.63, 5.3, 2 ] } # the ramp of Kristiine keskus: 8 m wide, the post outside its parapet, open 07:40..23:00
gates = []; gc = collections.Counter()
for i, t in TG.items():
	if t.get( 'barrier' ) not in ( 'lift_gate', 'swing_gate' ) or i not in N: continue
	x, z = N[ i ]
	if not inside( x, z ): gc[ 'outside' ] += 1; continue
	ws = [ ( W[ w ], k ) for w, k in at.get( i, [] ) ]
	if not ws: gc[ 'on no way' ] += 1; continue
	if indoors( t ) or any( indoors( w[ 1 ] ) or w[ 1 ].get( 'tunnel', 'no' ) not in ( 'no', ) or w[ 1 ].get( 'covered' ) == 'yes' for w, _ in ws ) or housed( x, z ): gc[ 'in a house or under ground' ] += 1; continue
	if any( rail[ j ].distance( Point( x, z ) ) < 9 for j in RT.query( Point( x, z ).buffer( 9 ) ) ): gc[ 'at a railway (crossings.js has those)' ] += 1; continue
	# every branch that leaves the node; the barrier stands across the two that run straightest through it, car ways first
	br = []
	for ( nd, tg ), k in ws:
		for s in ( -1, 1 ):
			if 0 <= k + s < len( nd ) and nd[ k + s ] in N:
				dx, dz = N[ nd[ k + s ] ][ 0 ] - x, N[ nd[ k + s ] ][ 1 ] - z; l = math.hypot( dx, dz )
				if l > 0.05: br.append( ( dx / l, dz / l, tg[ 'highway' ] in CAR ) )
	best = None
	for a in range( len( br ) ):
		for b in range( a + 1, len( br ) ):
			q = br[ a ][ 0 ] * br[ b ][ 0 ] + br[ a ][ 1 ] * br[ b ][ 1 ] - ( br[ a ][ 2 ] and br[ b ][ 2 ] )
			if best is None or q < best[ 0 ]: best = ( q, br[ a ], br[ b ] )
	if best: dx, dz = best[ 2 ][ 0 ] - best[ 1 ][ 0 ], best[ 2 ][ 1 ] - best[ 1 ][ 1 ]; car = best[ 1 ][ 2 ] or best[ 2 ][ 2 ]
	elif br: dx, dz, car = br[ 0 ]
	else: continue
	l = math.hypot( dx, dz )
	if l < 0.1: dx, dz = best[ 1 ][ :2 ]; l = 1
	dx /= l; dz /= l
	g = near( SG if car else FW, x, z, 3.5, ( dx, dz ) ) or near( FW if car else SG, x, z, 3.5, ( dx, dz ) )
	if not g: gc[ 'no way of the game there' ] += 1; continue
	e, px, pz, ux, uz, w, kind = g
	if ux * dx + uz * dz < 0: ux, uz = - ux, - uz
	gates.append( [ px, pz, ux, uz, max( 2.2, min( w, 12 ) ), 'double' in t.get( 'lift_gate:type', '' ) or w > 7.6, i ] ); gc[ 'ok' ] += 1
GT = cKDTree( [ g[ :2 ] for g in gates ] ); lg = []; dead = set()
for a, b in sorted( GT.query_pairs( 1.2 ) ): dead.add( b )
for k, ( px, pz, ux, uz, w, dbl, i ) in enumerate( gates ):
	if k in dead: gc[ 'twice' ] += 1; continue
	if i in HAND: lg.append( HAND[ i ] ); continue
	rx, rz = - uz, ux; lo = hi = w / 2 + 0.15 # right of the way, left of it
	for j in GT.query_ball_point( ( px, pz ), 9 ): # the entry's and the exit's arms side by side do not run into each other
		if j == k or j in dead: continue
		ox, oz = gates[ j ][ 0 ] - px, gates[ j ][ 1 ] - pz; s = ox * rx + oz * rz; f = abs( ox * ux + oz * uz )
		if f < 2.5 and abs( s ) > 1:
			if s > 0: hi = min( hi, s / 2 - 0.2 )
			else: lo = min( lo, - s / 2 - 0.2 )
	arm = math.atan2( - rx, - rz )
	if dbl and hi + lo > 5:
		half = ( hi + lo ) / 2 - 0.15
		lg.append( [ r2( px + rx * ( hi + 0.25 ) ), r2( pz + rz * ( hi + 0.25 ) ), round( arm, 3 ), r2( half + 0.25 ), 0 ] )
		lg.append( [ r2( px - rx * ( lo + 0.25 ) ), r2( pz - rz * ( lo + 0.25 ) ), round( math.atan2( rx, rz ), 3 ), r2( half + 0.25 ), 0 ] )
	else: lg.append( [ r2( px + rx * ( hi + 0.25 ) ), r2( pz + rz * ( hi + 0.25 ) ), round( arm, 3 ), r2( hi + lo + 0.35 ), 1 if hi + lo > 3.6 and h32( 'fork', i ) % 2 else 0 ] )
old = S.get( 'lgate', [] ); S[ 'lgate' ] = lg; print( 'barriers', len( old ), '->', len( lg ), dict( gc ) )

# ================= the rest: kinds of raceway.js `mobiles` =================
mob = []; mc = collections.Counter(); BR = { 'omniva': 0, 'dpd': 1, 'smartpost': 2, 'smartposti': 2, 'itella': 2, 'venipak': 3, 'unisend': 4, 'dhl': 5 }
def wall( x, z, r ): # the nearest house wall: ( distance, foot, the way out of the house )
	q = Point( x, z ); best = None
	for j in BT.query( q.buffer( r ) ):
		e = B[ j ].exterior; s = e.project( q ); f = e.interpolate( s ); dd = f.distance( q )
		if dd < r and ( best is None or dd < best[ 0 ] ):
			a, b = e.interpolate( max( 0, s - 0.3 ) ), e.interpolate( s + 0.3 ); tx, tz = b.x - a.x, b.y - a.y; l = math.hypot( tx, tz ) or 1; nx, nz = - tz / l, tx / l
			if B[ j ].contains( Point( f.x + nx * 0.4, f.y + nz * 0.4 ) ): nx, nz = - nx, - nz
			best = ( dd, f.x, f.y, nx, nz )
	return best
def face( x, z, r = 2.5 ): # where a thing with a back looks: away from the wall behind it, else onto the nearest way
	w = wall( x, z, r )
	if w: return math.atan2( w[ 3 ], w[ 4 ] ), w
	g = [ q for q in ( near( SG, x, z ), near( FW, x, z ) ) if q ]
	if not g: return 0.0, None
	e, px, pz, ux, uz, _, _ = min( g ); s = 1 if ( px - x ) * - uz + ( pz - z ) * ux >= 0 else -1
	return math.atan2( - uz * s, ux * s ), None
def put( x, z, kind, arg = 0, yaw = None, depth = 0 ):
	if not inside( x, z ): return
	if yaw is None:
		yaw, w = face( x, z )
		if w and w[ 0 ] < depth / 2 + 0.1 : x, z = w[ 1 ] + w[ 3 ] * ( depth / 2 + 0.1 ), w[ 2 ] + w[ 4 ] * ( depth / 2 + 0.1 ) # its back to the wall, not in it
	if housed( x, z, 0.1 ): mc[ 'in a house', kind ] += 1; return
	mob.append( [ r2( x ), r2( z ), round( yaw, 2 ), kind, arg ] ); mc[ kind ] += 1
num = lambda s, d: int( s ) if str( s ).isdigit() else d
def racks( x, z, t, yaw = None ):
	if t.get( 'bicycle_parking' ) in ( None, 'stands', 'wide_stands', 'bollard', 'wall_loops', 'rack' ) and t.get( 'covered' ) != 'yes': put( x, z, 3, max( 2, min( 8, round( num( t.get( 'capacity' ), 6 ) / 2 ) ) ), yaw, 1.8 )
for i, t in TG.items():
	if i not in N or indoors( t ): continue
	x, z = N[ i ]; a = t.get( 'amenity' ); b = t.get( 'barrier' )
	if t.get( 'emergency' ) == 'fire_hydrant' and ( t.get( 'fire_hydrant:type' ) == 'pillar' or t.get( 'colour' ) ): put( x, z, 0 )
	elif a == 'parcel_locker': n = ( t.get( 'brand' ) or t.get( 'operator' ) or '' ).lower().split( ' ' )[ 0 ]; put( x, z, 1, BR.get( n, 6 ), None, 0.7 )
	elif a == 'recycling' and t.get( 'recycling_type', 'container' ) == 'container': put( x, z, 2, 4 if t.get( 'recycling:clothes' ) == 'yes' else 0 if t.get( 'recycling:paper' ) == 'yes' else 2 if t.get( 'recycling:glass_bottles' ) == 'yes' or t.get( 'recycling:glass' ) == 'yes' else 1, None, 1.3 )
	elif a == 'bicycle_parking': racks( x, z, t )
	elif a == 'post_box': put( x, z, 4, 0, None, 0.4 )
	# (kind 5 is free: the poster columns are src/ads.js)
	elif t.get( 'man_made' ) == 'street_cabinet' or t.get( 'street_cabinet' ): put( x, z, 6, 1 if t.get( 'colour' ) in ( 'grey', 'gray' ) else 2 if t.get( 'colour' ) == 'green' else 0, None, 0.4 )
	elif t.get( 'man_made' ) == 'planter': put( x, z, 7 )
	elif t.get( 'leisure' ) == 'picnic_table': put( x, z, 8, 1 if t.get( 'material' ) in ( 'concrete', 'stone' ) else 0 )
	elif b == 'cycle_barrier':
		g = near( FW, x, z, 4 )
		if g: put( x, z, 9, 0, math.atan2( g[ 3 ], g[ 4 ] ) )
for i, ( nd, t ) in W.items():
	if t.get( 'amenity' ) == 'bicycle_parking' and all( n in N for n in nd ):
		P = np.array( [ N[ n ] for n in nd ] ); c = P.mean( 0 ); u = np.linalg.svd( P - c )[ 2 ][ 0 ]; racks( *c, t, math.atan2( - u[ 1 ], u[ 0 ] ) )
S[ 'mob' ] = mob; print( 'mob', len( mob ), dict( mc ) )
json.dump( kit, open( 'public/streetkit.json', 'w' ), separators = ( ',', ':' ) ); print( 'public/streetkit.json', os.path.getsize( 'public/streetkit.json' ) // 1024, 'kB' )
