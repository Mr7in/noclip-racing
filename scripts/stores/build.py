# The food and builders' stores as houses of their own -> src/stores-data.json (read by src/malls.js; the look of each chain is src/chain-kit.js).
#   python3 scripts/stores/build.py plan.json <folder of 1 m DSM sheets>        needs public/city (node scripts/fetch-city.mjs)
# Masses: the outline cut into a few level roofs by the lidar (scripts/malls/massing.py); a house built after the 2023 flight gets NEW_H and `guess`.
import sys, os, json, math, re
import numpy as np
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.join( HERE, '..', '..' )
sys.path[ :0 ] = [ HERE, os.path.join( HERE, '..', 'malls' ) ]
import massing
from massing import terraces
from shapely.geometry import Polygon, Point, LineString
from shapely import constrained_delaunay_triangles
from shapely.ops import unary_union
from hand import NEW, LABEL, MAST, SHOP, LOW
PLAN, DSM = json.load( open( sys.argv[ 1 ] ) ), sys.argv[ 2 ]
NEW_H = 7.2
def gh( x, z ):
	E, N = x + 542000, 6589000 - z; span = 2000
	tx, ty = int( ( E - 526000 ) // span ), int( ( N - 6570000 ) // span ); k = f'{tx}_{ty}'
	if k not in gh.T: gh.T[ k ] = np.fromfile( f'{ROOT}/public/city/s_{k}.bin', np.int16 ).reshape( 401, 401 ) / 20
	d = gh.T[ k ]; gx = ( E - 526000 - tx * span ) / 5; gy = ( N - 6570000 - ty * span ) / 5; x0, y0 = int( gx ), int( gy ); ax, ay = gx - x0, gy - y0
	return float( ( d[ y0, x0 ] * ( 1 - ax ) + d[ y0, x0 + 1 ] * ax ) * ( 1 - ay ) + ( d[ y0 + 1, x0 ] * ( 1 - ax ) + d[ y0 + 1, x0 + 1 ] * ax ) * ay )
gh.T = {}
def rings( P ):
	out = []
	for g in ( P.geoms if hasattr( P, 'geoms' ) else [ P ] ):
		if g.geom_type != 'Polygon' or g.area < 12: continue
		g = g.simplify( 0.45 ); ex = list( g.exterior.coords )[ : - 1 ]
		if Polygon( ex ).exterior.is_ccw: ex = ex[ : : - 1 ]
		hs = []
		for r in g.interiors:
			c = list( r.coords )[ : - 1 ]
			if Polygon( c ).area < 30: continue
			hs.append( [ [ round( a, 2 ), round( b, 2 ) ] for a, b in ( c if Polygon( c ).exterior.is_ccw else c[ : : - 1 ] ) ] )
		out.append( ( [ [ round( a, 2 ), round( b, 2 ) ] for a, b in ex ], hs ) )
	return out
def convex_pieces( P ):
	parts = list( constrained_delaunay_triangles( P ).geoms ); merged = True
	while merged:
		merged = False
		for i in range( len( parts ) ):
			for j in range( i + 1, len( parts ) ):
				if parts[ i ].intersection( parts[ j ] ).length < 0.5: continue
				u = parts[ i ].union( parts[ j ] )
				if u.geom_type == 'Polygon' and abs( u.convex_hull.area - u.area ) < 0.8: parts[ i ] = u.convex_hull; parts.pop( j ); merged = True; break
			if merged: break
	return parts
def label( s, c ):
	# the word under the chain's name, as the shop calls itself
	if s[ 'id' ] in LABEL: return LABEL[ s[ 'id' ] ]
	n = ( s[ 'chains' ][ c ][ 2 ] or '' ) if c in s[ 'chains' ] else ''
	if c == 'coop': m = re.search( r'maksimarket|konsum|peremarket|minimarket', n, re.I ); return m.group( 0 ).upper() if m else ''
	if c == 'maxima': m = re.search( r'\bX+\b', n ); return m.group( 0 ) if m else 'X'
	if c == 'rimi': m = re.search( r'hyper|super|mini', n, re.I ); return m.group( 0 ).upper() if m else ''
	if c == 'selver': return 'ABC' if re.search( r'\bABC\b', n ) else ''
	return ''
PC = json.load( open( HERE + '/photocut.json' ) ) if os.path.exists( HERE + '/photocut.json' ) else {}
SC = json.load( open( HERE + '/shellcut.json' ) ) if os.path.exists( HERE + '/shellcut.json' ) else {} # porches of the map's own block (shell-check.mjs)
BAYS = {}
for b in json.load( open( HERE + '/shelters.json' ) ): BAYS.setdefault( b[ 's' ], [] ).append( [ v for p in b[ 'p' ] for v in p ] )
out = []
for s in PLAN:
	F = Polygon( s[ 'p' ], s[ 'holes' ] ).buffer( 0 )
	if F.geom_type != 'Polygon': F = max( F.geoms, key = lambda g: g.area )
	rim = [ gh( *p ) for p in F.exterior.coords ]; g0 = min( rim ); guess = s[ 'id' ] in NEW
	T = []
	if not guess:
		T, _ = terraces( F, DSM, min_area = max( 90, 0.07 * F.area ) )
		T = [ ( y, P ) for y, P in T if y > g0 + 2.4 ]
		if sum( P.area for _, P in T ) < 0.75 * F.area: guess = True
	if guess: T = [ ( float( np.median( rim ) ) + NEW_H, F ) ]
	cutF = Polygon( s[ 'cut' ] ).buffer( 0 )
	if s[ 'id' ] in LOW:
		T = [ t for t in T if t[ 0 ] < g0 + LOW[ s[ 'id' ] ] ]; F = max( getattr( unary_union( [ t[ 1 ] for t in T ] ).buffer( 0 ), 'geoms', [ unary_union( [ t[ 1 ] for t in T ] ) ] ), key = lambda g: g.area ); rest = Polygon( s[ 'p' ] ).buffer( 0 ).difference( F.buffer( 0.2 ) ); cutF = max( getattr( cutF.difference( rest.buffer( 2.4, join_style = 2 ).difference( F ) ), 'geoms', [ cutF.difference( rest.buffer( 2.4, join_style = 2 ).difference( F ) ) ] ), key = lambda g: g.area )
	merged = True
	while merged: # roofs within 1.1 m are one
		merged = False
		for i in range( len( T ) ):
			for j in range( i + 1, len( T ) ):
				if abs( T[ i ][ 0 ] - T[ j ][ 0 ] ) < 1.1 and T[ i ][ 1 ].buffer( 0.3 ).intersects( T[ j ][ 1 ] ):
					a, b = T[ i ], T[ j ]; T[ i ] = ( ( a[ 0 ] * a[ 1 ].area + b[ 0 ] * b[ 1 ].area ) / ( a[ 1 ].area + b[ 1 ].area ), a[ 1 ].union( b[ 1 ] ).buffer( 0.05, join_style = 2 ).buffer( - 0.05, join_style = 2 ) ); T.pop( j ); merged = True; break
			if merged: break
	blocks = []
	for y, P in T:
		for ex, hs in rings( P.buffer( - 0.3, join_style = 2 ).buffer( 0.6, join_style = 2 ).buffer( - 0.3, join_style = 2 ).intersection( F ) ): blocks.append( dict( y = round( y, 2 ), p = ex, h = hs, deck = 0, f = [ 0 ] * len( ex ) ) )
	def lvl( w, t ):
		# the roof over a point of a wall, and the ground before it
		a, b, n = np.array( w[ 'a' ] ), np.array( w[ 'b' ] ), np.array( w[ 'n' ] ); q = a + ( b - a ) / np.linalg.norm( b - a ) * t
		return min( T, key = lambda r: r[ 1 ].distance( Point( *( q - n * 1.5 ) ) ) )[ 0 ], gh( *( q + n * 1.5 ) )
	ch = sorted( s[ 'chains' ] )
	order = [ 'depo', 'bauhaus', 'krauta', 'bauhof', 'espak', 'decora', 'eabc', 'lidl', 'selver', 'coop', 'maxima', 'rimi', 'magaziin', 'grossi' ]
	ch.sort( key = order.index )
	mall = s[ 'id' ] not in SHOP and ( s[ 'shop' ] == 'mall' or bool( re.search( r'kesku|mool|central|centrum|park', s[ 'name' ] or '', re.I ) ) or len( ch ) == 0 )
	f = s[ 'front' ]; L = math.dist( f[ 'a' ], f[ 'b' ] )
	ty, tg = lvl( f, f[ 'door' ] )
	d = dict( id = s[ 'id' ], name = s[ 'name' ] or ch[ 0 ], chain = 'mall' if mall else ch[ 0 ], blocks = blocks, front = dict( a = f[ 'a' ], b = f[ 'b' ], n = f[ 'n' ], door = f[ 'door' ], y = round( ty, 2 ) ) )
	if mall: d[ 'title' ] = LABEL.get( s[ 'id' ] ) or ( s[ 'name' ] or '' ).upper(); d[ 'shops' ] = [ [ c, label( s, c ) ] for c in ch ]
	else:
		w = label( s, ch[ 0 ] )
		if w: d[ 'word' ] = w
	if guess: d[ 'guess' ] = 1
	if s[ 'side' ]: w = s[ 'side' ]; Ls = math.dist( w[ 'a' ], w[ 'b' ] ); d[ 'side' ] = dict( a = w[ 'a' ], b = w[ 'b' ], n = w[ 'n' ], y = round( lvl( w, Ls / 2 )[ 0 ], 2 ) )
	if s[ 'id' ] in BAYS: d[ 'bays' ] = BAYS[ s[ 'id' ] ]
	if s[ 'id' ] in PC: d[ 'photoCut' ] = PC[ s[ 'id' ] ]
	if s[ 'id' ] in MAST: d[ 'mast' ] = MAST[ s[ 'id' ] ]
	d[ 'cut' ] = [ [ round( v, 2 ) for p in list( q.exterior.coords )[ : - 1 ] for v in p ] for q in convex_pieces( Polygon( cutF.exterior ) ) ]
	d[ 'cut' ] += [ [ round( v, 2 ) for p in q for v in p ] for q in s[ 'roofs' ] ]
	if s[ 'id' ] in SC: d[ 'cut' ].append( SC[ s[ 'id' ] ] )
	xs = [ p[ 0 ] for p in F.exterior.coords ]; zs = [ p[ 1 ] for p in F.exterior.coords ]
	d[ 'c' ] = [ round( ( min( xs ) + max( xs ) ) / 2, 1 ), round( ( min( zs ) + max( zs ) ) / 2, 1 ) ]; d[ 'r' ] = round( math.hypot( max( xs ) - min( xs ), max( zs ) - min( zs ) ) / 2 + 5, 1 )
	print( d[ 'id' ], d[ 'chain' ], d.get( 'title' ) or d.get( 'word', '' ), len( blocks ), 'roofs', [ round( b[ 'y' ] - tg, 1 ) for b in blocks ], 'cut', len( d[ 'cut' ] ), 'NEW' if guess else '' )
	out.append( d )
LOTS = json.load( open( f'{ROOT}/src/stores-data.json' ) ).get( 'lots', [] ) # written by hand: the shelters before a house that is a landmark
json.dump( dict( sites = out, lots = LOTS ), open( f'{ROOT}/src/stores-data.json', 'w' ), separators = ( ',', ':' ), ensure_ascii = False )
print( len( out ), 'stores', os.path.getsize( f'{ROOT}/src/stores-data.json' ), 'bytes' )
