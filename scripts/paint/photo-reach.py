# How far the asphalt really runs beside a highway, read off the 10 cm photo (road-classes.md, "The photo's asphalt", 25 Dec 2026).
# Martin at the Hüüru bridge and the Kiia junction: "narrow places like this; find and mend them on the whole map. The turn pocket is
# missing altogether". Both were the map: a way's width is OSM lanes x 3.4 m (the bridge has three lanes, the map two), and a turn
# pocket the base map did not draw as asphalt is not in the game at all.
# Along every marked road out of town (kind 1, 2) a section a metre: outward from the lanes while the photo looks like the lanes'
# own asphalt (lightness, colour), white paint counted in. Out of that:
#   src/hwy-widths.json    a piece whose asphalt is wider than the game draws it on BOTH sides: its new map width (roads.js wayWidths,
#                          plan-paint.py). Key: the piece's ends in decimetres.
#   src/hwy-pockets.json   asphalt past the drawn road on one side for 25 .. 250 m (a turn pocket, a bay): polygons the game lays as
#                          asphalt (roads.js); plan-paint.py's pockets() paints them.
#   .cache/reach/reach.npz every section: axis point, left normal, reach left and right (m from the axis; nan = not read, 14 = open:
#                          a side road's mouth, a yard), for plan-paint.py.
#   python3 scripts/paint/photo-reach.py [E0 N0 E1 N1]        (about 25 min for the whole map; needs the photo sheets in .cache/of)
import sys, os, json, math, collections, time
import numpy as np, cv2
sys.path.insert( 0, os.path.dirname( os.path.abspath( __file__ ) ) )
import citydata as C, axes as A, strip as ST
from scipy.spatial import cKDTree
from scipy.ndimage import median_filter
from shapely.geometry import MultiPoint, Point, Polygon
OF = os.environ.get( 'OF', '.cache/of' ); OUT = os.environ.get( 'OUT', 'src' )
box = tuple( float( v ) for v in sys.argv[ 1:5 ] ) if len( sys.argv ) >= 5 else None
SHOULDER = { 1: 2.0, 2: 1.0 }; DECK = 1.0 # roads.js HWY_SHOULDER, HWY_DECK
CAP = 14.0; VV = np.arange( 0.0, CAP + 1e-6, 0.2 )
key = lambda p: ','.join( str( math.floor( v * 10 + 0.5 ) ) for v in ( p[ 0 ][ 0 ], p[ 0 ][ 1 ], p[ -1 ][ 0 ], p[ -1 ][ 1 ] ) )
MEM = collections.OrderedDict()
def sheet( ek, nk ):
	k = ( ek, nk )
	if k in MEM: MEM.move_to_end( k ); return MEM[ k ]
	f = f'{OF}/{nk - 6000}{ek}.tif'; im = cv2.imread( f ) if os.path.exists( f ) else None
	MEM[ k ] = cv2.cvtColor( im, cv2.COLOR_BGR2LAB ) if im is not None and im.shape[ 0 ] == 10000 else None
	while len( MEM ) > 5: MEM.popitem( last = False )
	return MEM[ k ]
def lab_at( e, n ):
	"""Lab of the photo at L-EST points (any shape); nan where there is no sheet"""
	out = np.full( e.shape + ( 3, ), np.nan ); ek = np.floor( e / 1000 ).astype( int ); nk = np.floor( n / 1000 ).astype( int )
	for a, b in set( zip( ek.ravel().tolist(), nk.ravel().tolist() ) ):
		sh = sheet( a, b )
		if sh is None: continue
		m = ( ek == a ) & ( nk == b ); c = np.clip( ( ( e[ m ] - a * 1000 ) / 0.1 ).astype( int ), 0, 9999 ); r = np.clip( ( ( b * 1000 + 1000 - n[ m ] ) / 0.1 ).astype( int ), 0, 9999 )
		out[ m ] = sh[ r, c ]
	return out
P = A.pieces( box = ( box[ 0 ] - 300, box[ 1 ] - 300, box[ 2 ] + 300, box[ 3 ] + 300 ) if box else None )
S = json.load( open( 'src/signs-data.json' ) ); town = MultiPoint( [ ( s[ 'x' ], s[ 'z' ] ) for s in S if s[ 't' ] in ( 0, 1 ) ] ).convex_hull.buffer( 120 )
for p in P:
	m = p[ 'pts' ][ len( p[ 'pts' ] ) // 2 ]
	p[ 'hwy' ] = bool( p[ 'mark' ] and p[ 'kind' ] <= 2 and not p[ 'surf' ] and not p[ 'tram' ] and p[ 'type' ] in ( 0, 1 ) and not town.contains( Point( m[ 0 ], m[ 1 ] ) ) )
CH = A.chains( P, lambda p: p[ 'hwy' ] )
print( len( CH ), 'chains,', round( sum( np.linalg.norm( np.diff( P[ i ][ 'pts' ], axis = 0 ), axis = 1 ).sum() for ch in CH for i, _ in ch ) / 1000 ), 'km', flush = True )
AX = []
for ch in CH:
	ax = A.axis( P, ch ); q = ax[ 'q' ]
	if len( q ) < 12: continue
	t, n = ST.frame( q ); pc = [ ch[ k ][ 0 ] for k in ax[ 'piece' ] ]
	AX.append( dict( q = q, n = n, pc = np.array( pc ), hw = np.array( [ P[ i ][ 'width' ] / 2 for i in pc ] ), sh = np.array( [ ( DECK if P[ i ][ 'type' ] == 1 else SHOULDER[ P[ i ][ 'kind' ] ] ) / 2 for i in pc ] ) ) )
AX.sort( key = lambda a: ( int( ( a[ 'q' ][ len( a[ 'q' ] ) // 2, 0 ] + C.OE ) // 2000 ), int( ( C.ON - a[ 'q' ][ len( a[ 'q' ] ) // 2, 1 ] ) // 1000 ) ) )
t0 = time.time(); done = 0
for ai, ax in enumerate( AX ):
	q = ax[ 'q' ]; n = ax[ 'n' ]; N = len( q ); R = np.full( ( 2, N ), np.nan )
	for a in range( 0, N, 150 ):
		b = min( N, a + 150 ); hw = ax[ 'hw' ][ a:b ]
		L = [ lab_at( q[ a:b, None, 0 ] + sg * n[ a:b, None, 0 ] * VV + C.OE, C.ON - ( q[ a:b, None, 1 ] + sg * n[ a:b, None, 1 ] * VV ) ) for sg in ( 1, -1 ) ] # 2 x ( sections x offsets x 3 )
		if np.isnan( L[ 0 ][ ..., 0 ] ).mean() > 0.3: continue
		# the lanes' own asphalt: the middle of each lane side, paint apart
		inl = ( VV[ None, : ] > 0.5 ) & ( VV[ None, : ] < np.maximum( hw - 0.7, 1.2 )[ :, None ] )
		core = np.concatenate( [ l[ inl ] for l in L ] ); core = core[ ~np.isnan( core[ :, 0 ] ) ]
		if len( core ) < 200: continue
		ref = np.median( core, 0 ); body = core[ core[ :, 0 ] < ref[ 0 ] + 18 ]; ref = np.median( body, 0 ); sd = max( 5.0, float( body[ :, 0 ].std() ) )
		for si, l in enumerate( L ):
			dL = l[ ..., 0 ] - ref[ 0 ]; dC = np.hypot( l[ ..., 1 ] - ref[ 1 ], l[ ..., 2 ] - ref[ 2 ] )
			road = ( ( np.abs( dL ) <= min( 18.0, 2.5 * sd ) ) & ( dC <= 6 ) ) | ( ( dL > 18 ) & ( dC <= 9 ) & ( l[ ..., 0 ] > 150 ) ) # asphalt, or white paint
			road[ :, :6 ] = True
			# out to where a metre holds one road-like sample at most
			win = np.lib.stride_tricks.sliding_window_view( np.pad( road, ( ( 0, 0 ), ( 0, 5 ) ), constant_values = False ), 5, axis = 1 ).sum( 2 )[ :, :len( VV ) ]
			bad = win <= 1; first = np.where( bad.any( 1 ), bad.argmax( 1 ), len( VV ) - 1 )
			R[ si, a:b ] = VV[ first ]
	ok = ~np.isnan( R )
	for si in range( 2 ):
		if ok[ si ].sum() > 9: v = R[ si ].copy(); v[ ~ok[ si ] ] = CAP; R[ si ] = np.where( ok[ si ], median_filter( v, 9, mode = 'nearest' ), np.nan )
	ax[ 'R' ] = R; done += N
	if ai % 40 == 0: print( ai, '/', len( AX ), round( done / 1000 ), 'km', round( time.time() - t0 ), 's', flush = True )
# ---- 1. pieces drawn narrower than their asphalt on both sides ----
per = collections.defaultdict( lambda: [ [], [] ] )
for ax in AX:
	if 'R' not in ax: continue
	for si in range( 2 ):
		for i, v in zip( ax[ 'pc' ], ax[ 'R' ][ si ] ): per[ int( i ) ][ si ].append( v )
WID = {}; NEWW = {}
ext = lambda p: DECK if p[ 'type' ] == 1 else SHOULDER[ p[ 'kind' ] ]
for i, ( l, r ) in per.items():
	p = P[ i ]; l = np.array( l ); r = np.array( r )
	if p[ 'oneway' ] and p[ 'width' ] < 4.6: continue # a one-lane arm: its neighbour carriageway's asphalt reads as its own
	g = ~np.isnan( l ) & ~np.isnan( r ) & ( l < CAP - 1 ) & ( r < CAP - 1 )
	if g.sum() < max( 8, 0.6 * len( l ) ): continue
	half = min( np.percentile( l[ g ], 25 ), np.percentile( r[ g ], 25 ) )
	w = round( float( min( 2 * half - ext( p ), p[ 'width' ] + 7.0 ) ), 1 )
	if w >= p[ 'width' ] + ( 0.4 if p[ 'type' ] == 1 else 1.0 ): NEWW[ i ] = w
# a bridge is drawn as wide as the narrower of its approaches (a railing's shadow hides its own edge in the photo)
for ch in CH:
	for k, ( i, _ ) in enumerate( ch ):
		p = P[ i ]
		if p[ 'type' ] != 1 or k == 0 or k == len( ch ) - 1: continue
		nb = [ P[ ch[ k + d ][ 0 ] ] for d in ( -1, 1 ) ]
		if any( n_[ 'type' ] == 1 or ( n_[ 'oneway' ] and n_[ 'width' ] < 4.6 ) for n_ in nb ): continue
		drawn = min( NEWW.get( ch[ k + d ][ 0 ], P[ ch[ k + d ][ 0 ] ][ 'width' ] ) + ext( P[ ch[ k + d ][ 0 ] ] ) for d in ( -1, 1 ) )
		w = round( drawn - DECK, 1 )
		if w > NEWW.get( i, p[ 'width' ] ) + 0.3: NEWW[ i ] = w
WID = { key( P[ i ][ 'pts' ] ): w for i, w in NEWW.items() }
# ---- 2. asphalt past the drawn road on one side: an axis off the road's middle, a third lane, a turn pocket, a bay ----
allq = np.vstack( [ ax[ 'q' ] for ax in AX ] ); own = np.concatenate( [ np.full( len( ax[ 'q' ] ), k ) for k, ax in enumerate( AX ) ] ); tree = cKDTree( allq )
POCK = []
for k, ax in enumerate( AX ):
	if 'R' not in ax: continue
	q = ax[ 'q' ]; n = ax[ 'n' ]; hw = np.array( [ ( NEWW.get( int( i ), P[ int( i ) ][ 'width' ] ) + ext( P[ int( i ) ] ) ) / 2 for i in ax[ 'pc' ] ] )
	ax[ 'drawn' ] = hw
	deck = np.array( [ P[ int( i ) ][ 'type' ] == 1 for i in ax[ 'pc' ] ] )
	for si, sg in enumerate( ( 1, -1 ) ):
		r = ax[ 'R' ][ si ]; ex = r - hw; wide = ( ex >= 0.8 ) & ( r < CAP - 1 ) & ~deck & ~np.isnan( r )
		i = 0
		while i < len( r ):
			if not wide[ i ]: i += 1; continue
			j = i
			while j < len( r ) and wide[ j ]: j += 1
			if j - i >= 20 and np.percentile( ex[ i:j ], 80 ) >= 1.5:
				a = max( 0, i - 4 ); b = min( len( r ), j + 4 ); inner = hw[ a:b ] - 0.5; outer = np.maximum( inner + 0.1, np.where( wide[ a:b ], r[ a:b ], hw[ a:b ] ) )
				o = q[ a:b ] + sg * n[ a:b ] * outer[ :, None ]
				poly = np.vstack( [ q[ a:b ] + sg * n[ a:b ] * inner[ :, None ], o[ ::-1 ] ] )
				g_ = Polygon( poly ).buffer( 0 )
				if g_.is_empty: i = j; continue
				if g_.geom_type != 'Polygon': g_ = max( g_.geoms, key = lambda x: x.area )
				POCK.append( np.array( g_.simplify( 0.2 ).exterior.coords )[ :-1 ].round( 1 ).ravel().tolist() ) # (the file goes into the game's bundle)
			i = j
os.makedirs( '.cache/reach', exist_ok = True )
g = [ ax for ax in AX if 'R' in ax ]
if not box:
	np.savez_compressed( '.cache/reach/reach.npz', q = np.vstack( [ ax[ 'q' ] for ax in g ] ).astype( np.float32 ), n = np.vstack( [ ax[ 'n' ] for ax in g ] ).astype( np.float32 ), r = np.hstack( [ ax[ 'R' ] for ax in g ] ).astype( np.float32 ), d = np.concatenate( [ ax[ 'drawn' ] for ax in g ] ).astype( np.float32 ) )
	json.dump( { 'about': 'scripts/paint/photo-reach.py: map widths of highway pieces whose asphalt the photo shows wider on both sides; key = the ends in dm', 'w': WID }, open( OUT + '/hwy-widths.json', 'w' ), separators = ( ',', ':' ) )
	json.dump( { 'about': 'scripts/paint/photo-reach.py: asphalt beside a highway that the game did not draw (an axis off the middle, a third lane, turn pockets, bays): polygons x, z', 'p': POCK }, open( OUT + '/hwy-pockets.json', 'w' ), separators = ( ',', ':' ) )
print( len( WID ), 'pieces wider,', len( POCK ), 'pockets,', round( sum( len( ax[ 'q' ] ) for ax in g ) / 1000 ), 'km read of', round( sum( len( ax[ 'q' ] ) for ax in AX ) / 1000 ) )
if box:
	for i, w in NEWW.items(): print( 'wider', P[ i ][ 'width' ], '->', w, ( P[ i ][ 'pts' ][ 0 ] + [ C.OE, 0 ] ).round(), P[ i ][ 'type' ] )
	for p_ in POCK: a = np.array( p_ ).reshape( -1, 2 ); print( 'pocket', round( a[ 0, 0 ] + C.OE ), round( C.ON - a[ 0, 1 ] ), len( a ) // 2, 'm' )
	json.dump( dict( w = WID, p = POCK ), open( '/tmp/reach-box.json', 'w' ) )
	np.savez( '/tmp/reach-dbg.npz', q = np.vstack( [ ax[ 'q' ] for ax in g ] ), n = np.vstack( [ ax[ 'n' ] for ax in g ] ), r = np.hstack( [ ax[ 'R' ] for ax in g ] ) )
