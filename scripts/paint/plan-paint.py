# The road paint of the whole map, planned once and drawn by the game as it is (src/paint.js, roads.js).
#
# Why: paint traced from the aerial photo pixel by pixel came out squiggly, and paint computed way by way from OSM tags
# jumped sideways where one way met the next. Here every painted carriageway run (a chain of ways, axes.py) gets one
# smooth axis, the 10 cm orthophoto is unrolled along it (strip.py) and read row by row (detect.py): a line is "this far
# left of the axis, from here to there, solid or dashed like so". The line is then drawn again from those few numbers
# along the smooth axis. So the photo decides WHERE the paint is and the axis decides its SHAPE: straight where the
# street is straight, one clean curve where it bends, parallel lanes, nothing hand drawn.
# Where there is no photo (outside the urban sheets) or the photo shows too little (trees, worn paint), the lines are
# computed from the lanes of the ways, on the same axis. Lines never lie on top of each other (one grid for the whole
# map), and computed lines stop where another painted carriageway crosses.
#
#   OF=<folder of NNNEEE.tif sheets> python3 scripts/paint/plan-paint.py [E0 N0 E1 N1]     -> public/paint/q_<Ekm>_<Nkm>.json
#   DEBUG=out.jpg python3 scripts/paint/plan-paint.py E N SIZE                              -> the plan drawn over the photo
import json, os, sys, math, collections, multiprocessing as mp, time
import numpy as np, cv2
from scipy.spatial import cKDTree
sys.path.insert( 0, os.path.dirname( os.path.abspath( __file__ ) ) )
import citydata as C, axes as A, strip as ST, detect as D

OF = os.environ.get( 'OF', '.cache/of' )
CH = 250; GE, GN = 40500, 5993000
args = [ float( a ) for a in sys.argv[ 1: ] ]
DEBUG = os.environ.get( 'DEBUG' ); PROBE = os.environ.get( 'PROBE' ); FAINT = float( os.environ.get( 'FAINT', 3.3 ) )
if DEBUG: E_, N_, S_ = args; BOX = ( E_ - S_ / 2 - 150, N_ - S_ / 2 - 150, E_ + S_ / 2 + 150, N_ + S_ / 2 + 150 ); LOAD = ( BOX[ 0 ] - 1200, BOX[ 1 ] - 1200, BOX[ 2 ] + 1200, BOX[ 3 ] + 1200 )
elif len( args ) == 4: BOX = tuple( args ); LOAD = ( BOX[ 0 ] - 1500, BOX[ 1 ] - 1500, BOX[ 2 ] + 1500, BOX[ 3 ] + 1500 )
else: BOX = None; LOAD = None

# ---------------- the map ----------------
t0 = time.time()
# only what the plan reads of a chunk is kept (the whole map's chunks are several GB as Python objects)
RAW = [ ( cx, cy, dict( { k: d[ k ] for k in ( 'w', 'jb', 'ar', 'x', 'sl', 'gc', 'sw' ) if k in d }, a = [ a for a in d.get( 'a', [] ) if a[ 0 ] == 4 ] ) ) for cx, cy, d in C.chunks( box = LOAD ) ]
P = A.pieces( box = LOAD ) if False else None
def _pieces():
	out = []; seen = set()
	for cx, cy, d in RAW:
		for w in d.get( 'w', [] ):
			X = w[ 11 ] if len( w ) > 11 and w[ 11 ] else None; f = w[ 7 ]
			if len( f ) < 4: continue
			key = ( f[ 0 ], f[ 1 ], f[ -2 ], f[ -1 ], len( f ) )
			if key in seen: continue
			seen.add( key )
			out.append( dict( kind = w[ 0 ], width = w[ 1 ], lanes = w[ 2 ] or 1, oneway = w[ 3 ], type = w[ 4 ], surf = w[ 6 ], lanesF = ( w[ 8 ] or 0 ) if len( w ) > 8 else 0,
				tram = w[ 10 ] if len( w ) > 10 else 0, mark = X[ 0 ] if X else 0, pts = np.array( f, float ).reshape( -1, 2 ), ys = np.array( w[ 9 ], float ) if len( w ) > 9 and w[ 9 ] else None ) )
	return out
P = _pieces()
# the photo's own widths and reach of the asphalt (scripts/paint/photo-reach.py, road-classes.md "The photo's asphalt"): a piece the photo shows
# wider on both sides has its new map width here as in roads.js wayWidths; PREACH: every metre of every highway, how far the asphalt runs
_src = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..', 'src' ); _hw = json.load( open( _src + '/hwy-widths.json' ) )[ 'w' ] if os.path.exists( _src + '/hwy-widths.json' ) else {}
_dm = lambda v: str( math.floor( v * 10 + 0.5 ) ); _nw = 0
for p in P:
	o = _hw.get( ','.join( _dm( v ) for v in ( p[ 'pts' ][ 0, 0 ], p[ 'pts' ][ 0, 1 ], p[ 'pts' ][ -1, 0 ], p[ 'pts' ][ -1, 1 ] ) ) )
	if o and o > p[ 'width' ] and p[ 'kind' ] <= 2: p[ 'width' ] = o; _nw += 1
PREACH = None
if os.path.exists( '.cache/reach/reach.npz' ):
	_r = np.load( '.cache/reach/reach.npz' ); PREACH = dict( q = _r[ 'q' ].astype( float ), n = _r[ 'n' ].astype( float ), r = _r[ 'r' ].astype( float ) ); PREACH[ 't' ] = cKDTree( PREACH[ 'q' ] )
print( _nw, 'pieces at the photo\'s width,', 0 if PREACH is None else len( PREACH[ 'q' ] ) // 1000, 'km of photo reach', flush = True )
def photo_reach( pts, nrm ):
	"""the photo's asphalt edge left and right of axis points (2 x N, metres; nan where not read or open: a mouth, a yard)"""
	out = np.full( ( 2, len( pts ) ), np.nan )
	if PREACH is None: return out
	d, i = PREACH[ 't' ].query( pts, distance_upper_bound = 3.0 ); ok = np.isfinite( d ); i = np.where( ok, i, 0 )
	Q = PREACH[ 'q' ][ i ]; N = PREACH[ 'n' ][ i ]; ok &= np.abs( ( N * nrm ).sum( 1 ) ) > 0.9
	for si, sg in enumerate( ( 1, -1 ) ):
		r = PREACH[ 'r' ][ si ][ i ]; e = Q + sg * N * np.nan_to_num( r )[ :, None ]; v = ( ( e - pts ) * nrm ).sum( 1 ); g = ok & np.isfinite( r ) & ( r < 13 )
		for so, sgo in enumerate( ( 1, -1 ) ):
			m = g & ( sgo * v > 0 ); out[ so, m ] = np.abs( v[ m ] )
	return out
# Out of town (the Tallinn signs' hull + 120 m, as build-rails.py and roads.js `inTown`) a main road (kind 1: primary, secondary) is painted as a
# highway: edge lines and the long dashes. Out there it has no kerb any more (roads.js, 19 Dec 2026), and where there is no photo the computed
# lanes had no edge line: the pale kerb had stood in for it (Martin: Haapsalu mnt, the roads to Keila)
HWY_RULE = not os.environ.get( 'NO_HWY' )
TOWN = bool( os.environ.get( 'TOWN' ) ) # the streets in town by the rule (town.py), and only those: laid into the packs by merge-town.py
def _out_of_town():
	from shapely.geometry import MultiPoint, Point
	S = json.load( open( os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..', 'src', 'signs-data.json' ) ) )
	town = MultiPoint( [ ( s[ 'x' ], s[ 'z' ] ) for s in S if s[ 't' ] in ( 0, 1 ) ] ).convex_hull.buffer( 120 )
	n = 0; h = 0
	for p in P:
		if p[ 'mark' ] and p[ 'kind' ] <= 2 and not p[ 'surf' ]:
			m = p[ 'pts' ][ len( p[ 'pts' ] ) // 2 ]
			if town.contains( Point( m[ 0 ], m[ 1 ] ) ): p[ 'town' ] = 1; continue
			if p[ 'kind' ] == 1:
				if p[ 'mark' ] == 1: p[ 'mark' ] = 2; n += 1
				p[ 'hwy' ] = 1
			else: p[ 'hwy' ] = 2 # a smaller marked road out of town: by the rule only where the photo shows it painted (or there is no photo)
			h += 1
	if TOWN: # a street OSM calls unmarked may be painted all the same: the photo decides (town.py)
		for p in P:
			if not p[ 'mark' ] and p[ 'kind' ] <= 2 and not p[ 'surf' ] and p[ 'width' ] >= 5.8:
				m = p[ 'pts' ][ len( p[ 'pts' ] ) // 2 ]
				if town.contains( Point( m[ 0 ], m[ 1 ] ) ): p[ 'town' ] = 2
			elif p[ 'kind' ] <= 2 and not p[ 'surf' ] and p[ 'oneway' ] and 3.0 <= p[ 'width' ] < 4.6: # slip roads and turning lanes of their own: edge lines, where the photo shows them
				m = p[ 'pts' ][ len( p[ 'pts' ] ) // 2 ]
				if town.contains( Point( m[ 0 ], m[ 1 ] ) ): p[ 'town' ] = 3
	print( 'main roads out of town painted as highways:', n, '| pieces under the highway rule:', h, flush = True )
_out_of_town()
# carriageway polygons of the base map, by chunk
AREAS = collections.defaultdict( list )
for cx, cy, d in RAW:
	for a in d.get( 'a', [] ):
		if a[ 0 ] == 4: AREAS[ ( cx, cy ) ].append( np.array( a[ 1 ], float ).reshape( -1, 2 ) )
def areas_near( q, pad = 40 ):
	out = []; x0, z0 = q.min( 0 ) - pad; x1, z1 = q.max( 0 ) + pad
	for cx in range( int( ( x0 + C.OE - GE ) // CH ), int( ( x1 + C.OE - GE ) // CH ) + 1 ):
		for cy in range( int( ( C.ON - z1 - GN ) // CH ), int( ( C.ON - z0 - GN ) // CH ) + 1 ): out += AREAS.get( ( cx, cy ), [] )
	return out
# One-way carriageways that OSM gives no width or lanes (Paldiski mnt at Haabersti: two 3-lane carriageways mapped as one-lane
# ways, 3.3 .. 3.5 m) were left out of the plan as too narrow for paint (under 4.6 m): about 70 km of marked road had no lines
# at all (Kaardipatrull mxnawsov, 15 Dec 2026). Such a piece takes the base map's carriageway around its axis as its width
# (median over the piece of the farther edge, 4.6 .. 13 m), when the carriageway there is clearly wider than the way; only
# main roads (kind 1), runs of 60 m+ that are nearly straight.
def _measured_hw( p ):
	q = p[ 'pts' ]; ar = areas_near( q, 20 )
	if not ar: return None
	R = 4.0; x0, z0 = q.min( 0 ) - 12; x1, z1 = q.max( 0 ) + 12
	w, h = int( ( x1 - x0 ) * R ) + 1, int( ( z1 - z0 ) * R ) + 1
	if w * h > 4e7: return None
	m = np.zeros( ( h, w ), np.uint8 )
	for a in ar:
		if a[ :, 0 ].max() < x0 or a[ :, 0 ].min() > x1 or a[ :, 1 ].max() < z0 or a[ :, 1 ].min() > z1: continue
		cv2.fillPoly( m, [ np.round( ( a - [ x0, z0 ] ) * R ).astype( np.int32 ) ], 1 )
	d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( q, axis = 0 ), axis = 1 ) ) ]
	if d[ -1 ] < 60 or np.linalg.norm( q[ -1 ] - q[ 0 ] ) < 0.98 * d[ -1 ]: return None # long, nearly straight runs only: on slip roads and loops the photo strip read kerbs and islands as lines
	s_ = np.arange( 2, d[ -1 ] - 2 + 1e-6, 3.0 ); c = np.stack( [ np.interp( s_, d, q[ :, 0 ] ), np.interp( s_, d, q[ :, 1 ] ) ], 1 )
	t = np.stack( [ np.interp( s_ + 1, d, q[ :, 0 ] ) - np.interp( s_ - 1, d, q[ :, 0 ] ), np.interp( s_ + 1, d, q[ :, 1 ] ) - np.interp( s_ - 1, d, q[ :, 1 ] ) ], 1 )
	t /= np.linalg.norm( t, axis = 1 )[ :, None ] + 1e-9; nr = np.stack( [ t[ :, 1 ], -t[ :, 0 ] ], 1 )
	vv = np.arange( 0, 10.01, 0.25 ); ext = []
	for ci_, ni in zip( c, nr ):
		e2 = []
		for sg in ( 1, -1 ):
			P_ = ci_ + sg * ni * vv[ :, None ]; ix = ( ( P_[ :, 0 ] - x0 ) * R ).astype( int ); iz = ( ( P_[ :, 1 ] - z0 ) * R ).astype( int )
			ok = ( ix >= 0 ) & ( iz >= 0 ) & ( ix < w ) & ( iz < h ); inn = np.zeros( len( vv ), bool ); inn[ ok ] = m[ iz[ ok ], ix[ ok ] ] > 0
			if not inn[ 0 ]: e2 = None; break
			k = np.flatnonzero( ~inn ); e2.append( vv[ k[ 0 ] ] if len( k ) else vv[ -1 ] )
		if e2: ext.append( e2 )
	if len( ext ) < max( 3, len( s_ ) // 2 ): return None
	ext = np.array( ext ); full = float( np.median( ext.sum( 1 ) ) )
	if full < 5.5: return None
	return float( np.clip( np.median( ext.max( 1 ) ), 2.3, 6.5 ) )
NW = 0; WIDE = []
for p in P:
	if p[ 'mark' ] and not p[ 'surf' ] and p[ 'oneway' ] and p[ 'width' ] < 4.6 and p[ 'type' ] == 0 and p[ 'kind' ] == 1:
		hw = _measured_hw( p )
		if hw:
			p[ 'width' ] = 2 * hw; p[ 'wide' ] = 1; NW += 1
			WIDE.append( dict( hw = hw, pts = p[ 'pts' ].round( 2 ).tolist() ) )
# a highway's one-lane carriageways (the arms round a junction's islands, 3.4 m in the map) are painted too: highway() lays their edge lines
CHAINS = A.chains( P, lambda p: TOWN and p.get( 'town', 0 ) >= 2 or p[ 'mark' ] and not p[ 'surf' ] and ( p[ 'width' ] >= 4.6 or ( HWY_RULE and p.get( 'hwy' ) == 1 and p[ 'oneway' ] and p[ 'width' ] >= 3.0 ) ) )
# HWY_ONLY=1: only the chains with a highway piece are planned (the rest of the packs stays as it is: scripts/paint/merge-highways.py
# lays the result into public/paint). LISTS=<file>: the photo sheets those chains need, one NNNEEE a line, and stop.
if os.environ.get( 'HWY_ONLY' ): CHAINS = [ ch for ch in CHAINS if any( P[ i ].get( 'hwy' ) for i, r in ch ) ]
if TOWN: CHAINS = [ ch for ch in CHAINS if any( P[ i ].get( 'town' ) for i, r in ch ) ]
if os.environ.get( 'LISTS' ):
	need = set()
	for ch in CHAINS:
		for i, r in ch:
			for x, z in P[ i ][ 'pts' ]:
				for dx in ( -20, 20 ):
					for dz in ( -20, 20 ): need.add( f'{int( ( C.ON - z - dz ) // 1000 ) - 6000}{int( ( x + dx + C.OE ) // 1000 )}' )
	open( os.environ[ 'LISTS' ], 'w' ).write( '\n'.join( sorted( need ) ) + '\n' ); print( len( need ), 'sheets' ); sys.exit()
if os.environ.get( 'LISTW' ): json.dump( WIDE, open( os.environ[ 'LISTW' ], 'w' ) ); print( NW, 'widened' ); sys.exit()
# Bridge decks: the photo shows the deck, not the street under it. Samples of every deck piece (2 m apart) with its half width
# and height; a chain point that lies under a deck (2.5 m or more below it) is not read from the photo. Tunnels neither.
def _decks():
	X, H, Y, I = [], [], [], []
	for i, p in enumerate( P ):
		if p[ 'type' ] != 1 or p[ 'ys' ] is None or len( p[ 'ys' ] ) != len( p[ 'pts' ] ): continue
		q = p[ 'pts' ]; d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( q, axis = 0 ), axis = 1 ) ) ]
		s_ = np.arange( 0, d[ -1 ] + 1e-6, 2.0 )
		X.append( np.stack( [ np.interp( s_, d, q[ :, 0 ] ), np.interp( s_, d, q[ :, 1 ] ) ], 1 ) ); Y.append( np.interp( s_, d, p[ 'ys' ] ) ); H.append( np.full( len( s_ ), p[ 'width' ] / 2 ) ); I.append( np.full( len( s_ ), i ) )
	if not X: return None
	X = np.vstack( X ); return X, np.concatenate( H ), np.concatenate( Y ), np.concatenate( I ), cKDTree( X )
DECKS = _decks()
def hidden( ax, ch ):
	"""per axis point: True where the photo cannot show this carriageway (a tunnel, or a deck above it)"""
	q = ax[ 'q' ]; n = len( q ); out = np.zeros( n, bool ); own = set( i for i, r in ch ); y = np.full( n, np.nan )
	for k, ( pi, rev ) in enumerate( ch ):
		m = np.flatnonzero( ax[ 'piece' ] == k ); p = P[ pi ]
		if not len( m ): continue
		# a tunnel, and a bridge deck itself: the orthophoto is not a true orthophoto, a deck 8 .. 12 m up is drawn leaning
		# 1 .. 3 m off its place with its parapets' shadows on it, and lines read off it came out skewed and broken
		# (Ülemiste, 7 Dec 2026). On a deck the lanes are computed, straight and parallel to the deck's own axis
		if p[ 'type' ] in ( 1, 2 ): out[ m ] = True
		if p[ 'ys' ] is not None and len( p[ 'ys' ] ) == len( p[ 'pts' ] ):
			j = cKDTree( p[ 'pts' ] ).query( q[ m ] )[ 1 ]; y[ m ] = p[ 'ys' ][ j ]
	if DECKS is not None:
		X, H, Y, I, T = DECKS
		for i, nb in enumerate( T.query_ball_point( q, 16.0 ) ):
			if not nb or out[ i ] or y[ i ] != y[ i ]: continue
			nb = np.array( nb ); d = np.linalg.norm( X[ nb ] - q[ i ], axis = 1 )
			out[ i ] = bool( ( ( d < H[ nb ] + 0.5 ) & ( Y[ nb ] > y[ i ] + 2.5 ) & ~np.isin( I[ nb ], list( own ) ) ).any() )
	return out

print( len( P ), 'pieces,', NW, 'narrow one-ways widened,', len( CHAINS ), 'painted chains', round( time.time() - t0 ), 's', flush = True )

AX = [ None ] * len( CHAINS )
def chain_axis( ci ):
	ch = CHAINS[ ci ]; ax = A.axis( P, ch ); q = ax[ 'q' ]; n = len( q )
	pc = [ P[ ch[ k ][ 0 ] ] for k in ax[ 'piece' ] ]
	ax[ 'hw' ] = np.array( [ p[ 'width' ] / 2 for p in pc ] ); ax[ 'pk' ] = ax[ 'piece' ]
	ax[ 't' ], ax[ 'n' ] = ST.frame( q )
	return ax

def at( ax, u, v ):
	"""world points of strip positions (u metres along the 1 m axis points, v left of it)"""
	q = ax[ 'q' ]; n = len( q ); u = np.clip( np.asarray( u, float ), 0, n - 1 ); i = np.minimum( u.astype( int ), n - 2 ); f = u - i
	c = q[ i ] * ( 1 - f )[ :, None ] + q[ i + 1 ] * f[ :, None ]; nn = ax[ 'n' ][ i ] * ( 1 - f )[ :, None ] + ax[ 'n' ][ i + 1 ] * f[ :, None ]
	nn /= np.linalg.norm( nn, axis = 1 )[ :, None ] + 1e-12
	return c + nn * np.asarray( v, float )[ :, None ]

# ---------------- computed lanes (no photo) ----------------
def laneW( W, n ): l = W / max( 1, n ); return 3.6 if l > 3.9 else l
def lanes_by_width( W, n, f, oneway ):
	if oneway or W < 9 or n < 2: return n, f
	m = max( 2, round( W / 3.5 ) ); fw = f if f > 0 else n // 2; bw = n - fw
	g = ( ( m + 1 ) // 2 if fw >= bw else ( m - 1 ) // 2 ) if m % 2 else m // 2
	return m, g
def lane_lines( p ):
	"""[ ( offset, type ) ]: 0 lane line, 1 dashed centre, 2 solid centre, 3 double solid, 4 edge line"""
	if p.get( 'wide' ): return [] # a widened one-way (above) has only what the photo shows: its width is the carriageway's, not its lanes'
	W = p[ 'width' ]; n, f = lanes_by_width( W, max( 1, p[ 'lanes' ] ), p[ 'lanesF' ], p[ 'oneway' ] ); hw = W / 2; out = []
	lw = laneW( W, n )
	if p[ 'oneway' ]: out += [ ( hw - lw * k, 0 ) for k in range( 1, n ) ]
	elif n >= 2:
		mid = 0.0
		if 0 < f < n:
			mid = -hw + W / n * f
			out += [ ( mid - lw * k, 0 ) for k in range( 1, f ) ] + [ ( mid + lw * k, 0 ) for k in range( 1, n - f ) ]
		else:
			per = max( 1, n // 2 ); lh = laneW( hw, per )
			for k in range( 1, per ): out += [ ( -lh * k, 0 ), ( lh * k, 0 ) ]
		out.append( ( mid, 3 if n >= 4 else 2 if n == 3 else 1 ) )
	if p[ 'mark' ] == 2: out += [ ( hw - 0.3, 4 ), ( -hw + 0.3, 4 ) ]
	return out

# ---------------- one chain ----------------
ORTHO = None
def have_photo( q ):
	for p in q[ ::60 ]:
		if os.path.exists( f'{OF}/{int( ( C.ON - p[ 1 ] ) // 1000 ) - 6000}{int( ( p[ 0 ] + C.OE ) // 1000 )}.tif' ): return True
	return False

def smooth_v( u, kn ):
	"""v at the positions u from the knots, the corners rounded over about 12 m"""
	ku = [ k[ 0 ] for k in kn ]; kv = [ k[ 1 ] for k in kn ]
	if len( kn ) <= 2 and kv[ 0 ] == kv[ -1 ]: return np.full( len( u ), kv[ 0 ] )
	uu = np.arange( math.floor( u[ 0 ] ) - 8, math.ceil( u[ -1 ] ) + 9, 0.5 ); vv = np.interp( uu, ku, kv )
	if len( kn ) > 2: vv = np.convolve( np.pad( vv, 12, 'edge' ), np.ones( 25 ) / 25, 'valid' )
	return np.interp( u, uu, vv )

# ---------------- highways: the rule first, the photo checks it (Martin, 23 Dec 2026) ----------------
# Out of town a marked main road is painted over its WHOLE length: a line along each edge and a centre line (two-way). The plan
# above trusted the photo alone and computed lanes only where the photo could not tell, so a pale, sun-bleached road whose
# paint the detector lost had bare stretches, lines that began anywhere and a deck painted off its approaches (Paldiski mnt at
# Harku). Here the photo's lines of a highway run are joined into tracks (one painted line each, however often the photo lost
# it), every track runs through its gaps, the edge lines and the centre are carried to both ends of the run, and where the
# photo shows no such line at all the class's own line is laid (.claude/rules/road-classes.md) and flagged a guess (256).
# A smaller marked road (hwy 2) is treated so only when the photo shows paint on a tenth of it, or there is no photo.
# What the game draws as asphalt out of town: the way's own ribbon and, beside it, the ground classes asphalt (6) and paving (7:
# ETAK's traffic area, the paved shoulder; roads.js `useClass` draws it as asphalt within the half width + 4 m). An edge line is
# never laid past it: the photo's edge line can lie 0.5 m off the map's asphalt (ETAK's edge, the way's axis), and a white line
# on the grass is worse than a lane 0.3 m too narrow.
GCS = { ( cx, cy ): d[ 'gc' ] for cx, cy, d in RAW if d.get( 'gc' ) }; GCA = {}
def paved( pts ):
	import base64, io
	from PIL import Image
	out = np.zeros( len( pts ), bool )
	e = pts[ :, 0 ] + C.OE; nn = C.ON - pts[ :, 1 ]; cx = ( ( e - GE ) // CH ).astype( int ); cy = ( ( nn - GN ) // CH ).astype( int )
	for key in set( zip( cx.tolist(), cy.tolist() ) ):
		if key not in GCA:
			g = GCS.get( key ); GCA[ key ] = np.array( Image.open( io.BytesIO( base64.b64decode( g ) ) ) )[ ..., 0 ] if g else None
			if len( GCA ) > 400: GCA.pop( next( iter( GCA ) ) )
		a = GCA[ key ]
		if a is None: continue
		m = ( cx == key[ 0 ] ) & ( cy == key[ 1 ] ); S = a.shape[ 0 ]; f = CH / S
		i = np.clip( ( ( e[ m ] - GE - key[ 0 ] * CH ) / f ).astype( int ), 0, S - 1 ); j = np.clip( ( ( GN + ( key[ 1 ] + 1 ) * CH - nn[ m ] ) / f ).astype( int ), 0, S - 1 )
		out[ m ] = ( a[ j, i ] == 6 ) | ( a[ j, i ] == 7 )
	return out | dropped( pts ) if IOFF else out
# the raised pavements and islands the game draws (`sw`: triangles), as a 0.5 m mask per chunk: no painted island where a raised one stands
SWS = { ( cx, cy ): d[ 'sw' ] for cx, cy, d in RAW if d.get( 'sw' ) }; SWA = {}; SWO = {}
# ... less the islands the photo shows as paint (scripts/islands/find.py -> src/islands-off.json): the game drops those, their place is asphalt
_io = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..', 'src', 'islands-off.json' ); IOFF = collections.defaultdict( list )
if os.path.exists( _io ):
	_p = json.load( open( _io ) )[ 'p' ]
	for k in range( 0, len( _p ), 2 ): IOFF[ ( int( ( _p[ k ] + C.OE - GE ) // CH ), int( ( C.ON - _p[ k + 1 ] - GN ) // CH ) ) ].append( ( _p[ k ], _p[ k + 1 ] ) )
def swmask( key ):
	if key not in SWA:
		m = None; S_ = SWS.get( key ); off = None
		for sw in ( S_ if isinstance( S_, list ) else [ S_ ] if S_ else [] ):
			if not isinstance( sw, dict ) or not sw.get( 'v' ) or not sw.get( 'i' ): continue
			if m is None: m = np.zeros( ( 500, 500 ), np.uint8 )
			v = np.array( sw[ 'v' ], float ).reshape( -1, 2 ); px = np.stack( [ ( v[ :, 0 ] + C.OE - GE - key[ 0 ] * CH ) / 0.5, ( GN + ( key[ 1 ] + 1 ) * CH - ( C.ON - v[ :, 1 ] ) ) / 0.5 ], 1 )
			tri = np.array( sw[ 'i' ], int ).reshape( -1, 3 ); cv2.fillPoly( m, [ np.round( px[ t ] ).astype( np.int32 ) for t in tri ], 1 )
		# an island runs over the chunk's seam: its point may lie in the neighbour, so the neighbours' points are tried too
		pts_ = [ p for dx in ( -1, 0, 1 ) for dy in ( -1, 0, 1 ) for p in IOFF.get( ( key[ 0 ] + dx, key[ 1 ] + dy ), [] ) ]
		if m is not None and pts_:
			_, lab = cv2.connectedComponents( m ); off = np.zeros_like( m )
			for x, z in pts_:
				i = int( ( x + C.OE - GE - key[ 0 ] * CH ) / 0.5 ); j = int( ( GN + ( key[ 1 ] + 1 ) * CH - ( C.ON - z ) ) / 0.5 )
				for di, dj in ( ( 0, 0 ), ( 1, 0 ), ( -1, 0 ), ( 0, 1 ), ( 0, -1 ) ):
					if 0 <= i + di < 500 and 0 <= j + dj < 500 and lab[ j + dj, i + di ]: off[ lab == lab[ j + dj, i + di ] ] = 1; break
			m[ off > 0 ] = 0
		SWA[ key ] = m; SWO[ key ] = off
		if len( SWA ) > 400: k_ = next( iter( SWA ) ); SWA.pop( k_ ); SWO.pop( k_, None )
	return SWA[ key ], SWO.get( key )
def dropped( pts ):
	"""in an island the game no longer raises"""
	out = np.zeros( len( pts ), bool )
	if not IOFF: return out
	e = pts[ :, 0 ] + C.OE; nn = C.ON - pts[ :, 1 ]; cx = ( ( e - GE ) // CH ).astype( int ); cy = ( ( nn - GN ) // CH ).astype( int )
	for key in set( zip( cx.tolist(), cy.tolist() ) ):
		o = swmask( key )[ 1 ]
		if o is None: continue
		m = ( cx == key[ 0 ] ) & ( cy == key[ 1 ] ); i = np.clip( ( ( e[ m ] - GE - key[ 0 ] * CH ) / 0.5 ).astype( int ), 0, 499 ); j = np.clip( ( ( GN + ( key[ 1 ] + 1 ) * CH - nn[ m ] ) / 0.5 ).astype( int ), 0, 499 )
		out[ m ] = o[ j, i ] > 0
	return out
def raised( pts ):
	out = np.zeros( len( pts ), bool )
	e = pts[ :, 0 ] + C.OE; nn = C.ON - pts[ :, 1 ]; cx = ( ( e - GE ) // CH ).astype( int ); cy = ( ( nn - GN ) // CH ).astype( int )
	for key in set( zip( cx.tolist(), cy.tolist() ) ):
		a = swmask( key )[ 0 ]
		if a is None: continue
		m_ = ( cx == key[ 0 ] ) & ( cy == key[ 1 ] )
		i = np.clip( ( ( e[ m_ ] - GE - key[ 0 ] * CH ) / 0.5 ).astype( int ), 0, 499 ); j = np.clip( ( ( GN + ( key[ 1 ] + 1 ) * CH - nn[ m_ ] ) / 0.5 ).astype( int ), 0, 499 )
		out[ m_ ] = a[ j, i ] > 0
	return out
def asphalt_reach( full, a, b, hwa, lv = None, one = None ):
	"""per metre of the run: how far the drawn asphalt reaches left and right of the axis (never less than the way's half width)"""
	uu = np.arange( a, b, 2 ); vs = np.arange( 0.25, 5.01, 0.25 ); R = np.zeros( ( 2, len( uu ) ) )
	for si, sgn in enumerate( ( 1.0, -1.0 ) ):
		U = np.repeat( uu, len( vs ) ).astype( float ); V = np.tile( vs, len( uu ) ); H_ = np.repeat( hwa[ uu ], len( vs ) )
		ok = ( paved( at( full, U, sgn * ( H_ + V - 0.25 ) ) ) ).reshape( len( uu ), len( vs ) )
		first_off = np.where( ( ~ok ).any( 1 ), ( ~ok ).argmax( 1 ), len( vs ) ); R[ si ] = hwa[ uu ] + first_off * 0.25
	out = np.zeros( ( 2, b - a ) ); raw = np.zeros( ( 2, b - a ) )
	for si in range( 2 ):
		r = R[ si ]; r = np.minimum.reduce( [ np.roll( r, k ) for k in ( -2, -1, 0, 1, 2 ) ] ) if len( r ) > 5 else r # the least over 10 m: a side road's mouth is not shoulder
		o = np.interp( np.arange( a, b ), uu, r ); raw[ si ] = o
		# a deck has no ground class under it: the reach of its approaches is carried across (Martin, 24 Dec 2026: past the Hüüru
		# bridge the lines drew together). The line keeps its distance over the least reach of 80 m and tapers over 60 m: the drawn
		# asphalt's ragged edge used to pull it in and out every few metres
		if lv is not None and ( lv[ a:b ] > 0 ).any() and ( lv[ a:b ] == 0 ).any(): g = lv[ a:b ] == 0; o = np.interp( np.arange( b - a ), np.flatnonzero( g ), o[ g ] )
		if one is not None: o = np.maximum( o, np.where( one[ a:b ], 2.1 + 0.35, 0 ) )
		if b - a > 20:
			k = min( 40, ( b - a ) // 2 ); p = np.pad( o, k, 'edge' ); o = np.min( np.lib.stride_tricks.sliding_window_view( p, 2 * k + 1 ), axis = 1 )
			k2 = min( 30, ( b - a ) // 3 ); o = np.convolve( np.pad( o, k2, 'edge' ), np.ones( 2 * k2 + 1 ) / ( 2 * k2 + 1 ), 'valid' )
		out[ si ] = o
	return out, raw

# the middles of the map's junction boxes: a turn pocket is beside a junction (a bus bay or a lay-by keeps its solid edge line)
def _jbc():
	out = {}
	for cx, cy, d in RAW:
		for bx in d.get( 'jb', [] ):
			na = int( bx[ 0 ] ); fl = np.array( bx[ 1 + na * 3: ], float ).reshape( -1, 2 )
			if len( fl ) >= 3: out[ ( round( fl[ 0, 0 ], 1 ), round( fl[ 0, 1 ], 1 ) ) ] = fl.mean( 0 )
	return cKDTree( np.array( list( out.values() ) ) ) if out else None
JBC = _jbc()
SHOULDER = { 1: 2.0, 2: 1.0 } # what roads.js `wayWidths` adds to a highway's width (HWY_SHOULDER, half of it on a smaller marked road)
def highway( res, full, ch, ci, hid, kind, clr ):
	n = len( full[ 'q' ] ); pk = full[ 'pk' ]; pcs = [ P[ pi ] for pi, rev in ch ]
	cls = np.array( [ pcs[ k ].get( 'hwy', 0 ) for k in pk ] ); hwy = cls > 0
	if not hwy.any(): return hwy
	hwa = np.convolve( np.pad( full[ 'hw' ], 30, 'edge' ), np.ones( 61 ) / 61, 'valid' ) if n > 61 else full[ 'hw' ].astype( float )
	two = np.array( [ not pcs[ k ][ 'oneway' ] for k in pk ] ); lv = np.array( [ pcs[ k ][ 'type' ] if pcs[ k ][ 'type' ] in ( 1, 2 ) else 0 for k in pk ] )
	nl = np.array( [ max( 1, pcs[ k ][ 'lanes' ] ) for k in pk ] ); revp = np.array( [ bool( ch[ k ][ 1 ] ) for k in pk ] )
	PL = [ l for l in res[ 'lines' ] if l.get( 'src' ) == 0 and 'kn' in l ]
	vof = lambda l, u: smooth_v( np.asarray( u, float ) - l[ 'a0' ], l[ 'kn' ] )
	out = []; done = np.zeros( n, bool ); photo = have_photo( full[ 'q' ] )
	for a, b in D.runs( hwy ):
		a = int( a ); b = int( b ); Lr = b - a
		if Lr < 12: continue
		segs = []
		for l in PL:
			u0 = max( l[ 'gu' ][ 0 ], a ); u1 = min( l[ 'gu' ][ 1 ], b - 1 )
			if u1 - u0 < 4: continue
			uu = np.arange( u0, u1 + 1e-6, 1.0 ); vv = vof( l, uu )
			if abs( float( np.median( vv ) ) ) > float( hwa[ int( u0 ):int( u1 ) + 1 ].mean() ) + 1.8: continue
			segs.append( dict( u0 = float( u0 ), u1 = float( uu[ -1 ] ), uu = uu, vv = vv, l = l, ref = l[ 'gu' ][ 0 ] - l[ 'ph' ] if l[ 'on' ] else 0.0 ) )
		cov_ph = sum( s_[ 'u1' ] - s_[ 'u0' ] for s_ in segs )
		if cls[ a:b ].min() == 2 and photo and cov_ph < 0.1 * Lr: continue # a small road the photo shows bare: left as it was
		# tracks: one painted line each. A piece joins the track that ended last before it at its own offset (0.6 m, a little more over a long gap)
		segs.sort( key = lambda s_: s_[ 'u0' ] ); tracks = []
		for s_ in segs:
			best = None
			for t in tracks:
				ue = t[ -1 ][ 'u1' ]; ve = float( t[ -1 ][ 'vv' ][ -1 ] )
				if s_[ 'u1' ] <= ue + 3:
					if abs( float( np.interp( s_[ 'u0' ], t[ -1 ][ 'uu' ], t[ -1 ][ 'vv' ] ) ) - float( s_[ 'vv' ][ 0 ] ) ) < 0.5: best = ( -1, None ); break # the same line read twice (sections overlap)
					continue
				us = max( s_[ 'u0' ], ue ); vs = float( np.interp( us, s_[ 'uu' ], s_[ 'vv' ] ) ); gap = max( 0.0, s_[ 'u0' ] - ue )
				if gap > 600 or abs( vs - ve ) > 0.6 + min( 0.5, gap / 400 ): continue
				if best is None or gap < best[ 0 ]: best = ( gap, t )
			if best is None: tracks.append( [ s_ ] ); continue
			if best[ 1 ] is None: continue
			t = best[ 1 ]; ue = t[ -1 ][ 'u1' ]
			if s_[ 'u0' ] < ue: m = s_[ 'uu' ] >= ue; s_ = dict( s_, uu = s_[ 'uu' ][ m ], vv = s_[ 'vv' ][ m ], u0 = float( s_[ 'uu' ][ m ][ 0 ] ) )
			t.append( s_ )
		T = []
		for t in tracks:
			cv = sum( s_[ 'u1' ] - s_[ 'u0' ] for s_ in t )
			u = np.concatenate( [ s_[ 'uu' ] for s_ in t ] ); v = np.concatenate( [ s_[ 'vv' ] for s_ in t ] )
			T.append( dict( t = t, cov = cv, u0 = float( u[ 0 ] ), u1 = float( u[ -1 ] ), u = u, v = v, vm = float( np.median( v ) ), rel = float( np.median( np.abs( v ) - hwa[ np.clip( u.astype( int ), 0, n - 1 ) ] ) ),
				structural = cv >= ( max( 50.0, 0.06 * Lr ) if Lr >= 150 else 0.3 * Lr ) ) )
		S = [ t for t in T if t[ 'structural' ] ]
		if PROBE: print( 'HWY', ci, 'run', a, b, 'photo m', round( cov_ph ), 'tracks', [ ( round( t[ 'vm' ], 1 ), round( t[ 'cov' ] ), round( t[ 'u0' ] ), round( t[ 'u1' ] ), int( t[ 'structural' ] ) ) for t in T ], flush = True )
		for t in S: t[ 'role' ] = ( 'L' if t[ 'vm' ] > 0 else 'R' ) if t[ 'rel' ] > -1.3 else 'M'
		# of two edge tracks on one side that run beside each other one is the edge line: the one nearer the lanes' edge, the better seen
		# (the other is the asphalt's rim on the gravel, a kerb's shadow, the old line under the new)
		for side in 'LR':
			E = sorted( [ t for t in S if t[ 'role' ] == side ], key = lambda t: -t[ 'cov' ] * math.exp( -t[ 'rel' ] ** 2 / 1.3 ) ); keep = []
			for t in E:
				if any( min( t[ 'u1' ], k[ 'u1' ] ) - max( t[ 'u0' ], k[ 'u0' ] ) > 0.3 * ( t[ 'u1' ] - t[ 'u0' ] ) for k in keep ): t[ 'role' ] = 'x'
				else: keep.append( t )
		S = [ t for t in S if t[ 'role' ] != 'x' ]
		ug = np.arange( a, b, dtype = float ); reach, rawr = asphalt_reach( full, a, b, hwa, lv, ~two & ( nl <= 1 ) ); reach = reach - 0.35
		# ... and as far as the photo's asphalt runs (the game lays that asphalt: hwy-pockets.json), 6 m past the lanes at most
		_p0 = at( full, ug, np.zeros( len( ug ) ) ); _n0 = at( full, ug, np.ones( len( ug ) ) ) - _p0; prch = np.minimum( photo_reach( _p0, _n0 ), hwa[ a:b ][ None, : ] + 6.0 )
		prch[ :, lv[ a:b ] > 0 ] = np.nan
		reach = np.where( np.isnan( prch ), reach, np.maximum( reach, prch - 0.35 ) ); rawr = np.fmax( rawr, prch )
		# the game draws the way itself half a shoulder wider on each side (roads.js wayWidths): that asphalt is always there, smooth and
		# as wide all along, so the edge lines keep to the photo and are pulled in only past it
		shw = np.convolve( np.pad( np.array( [ SHOULDER.get( c_, 0 ) / 2 for c_ in cls[ a:b ] ] ) * ( lv[ a:b ] == 0 ), 20, 'edge' ), np.ones( 41 ) / 41, 'valid' ) if Lr > 41 else np.array( [ SHOULDER.get( c_, 0 ) / 2 for c_ in cls[ a:b ] ] )
		if ( lv[ a:b ] > 0 ).any() and ( lv[ a:b ] == 0 ).any(): g_ = lv[ a:b ] == 0; shw = np.interp( np.arange( Lr ), np.flatnonzero( g_ ), shw[ g_ ] ) # a deck keeps its approaches' lines
		reach = np.maximum( reach, ( hwa[ a:b ] + shw - 0.3 )[ None, : ] )
		SOLID = ( 0, 0, 0.0, False ); DASH = ( 3.0, 12.0, 0.0, False ); WARN = ( 9.0, 12.0, 0.0, False )
		def lay( uu, vv, pat, isphoto, guess, role ):
			"""one line over uu (1 m steps) with its offsets; pat per point: ( on, per, ref, dbl ); cut where the pattern or the level changes"""
			if len( uu ) < 4: return
			if len( uu ) > 12:
				k = min( 20, len( uu ) // 3 ); vv = np.convolve( np.pad( np.asarray( vv, float ), k, 'edge' ), np.ones( 2 * k + 1 ) / ( 2 * k + 1 ), 'valid' ) # 40 m: a step of 0.6 m becomes a taper nobody sees
			key = [ ( pat[ i ][ 0 ], pat[ i ][ 1 ], round( pat[ i ][ 2 ] % pat[ i ][ 1 ], 2 ) if pat[ i ][ 1 ] else 0, pat[ i ][ 3 ], int( lv[ int( uu[ i ] ) ] ) ) for i in range( len( uu ) ) ]
			i0 = 0
			for i in range( 1, len( uu ) + 1 ):
				if i < len( uu ) and key[ i ] == key[ i0 ] and uu[ i ] - uu[ i - 1 ] < 1.5: continue
				if i - i0 >= 4:
					on, per, ref, dbl, lvl = key[ i0 ]; i2 = min( len( uu ), i + 1 ) if i < len( uu ) and uu[ i ] - uu[ i - 1 ] < 1.5 else i; u_ = uu[ i0:i2 ]; v_ = vv[ i0:i2 ] # to the next piece's first point: no metre missing between them
					out.append( dict( pts = at( full, u_, v_ ), w = 0.1 if dbl and not on else 0.15 if not on else 0.12, on = on, per = per, ph = float( u_[ 0 ] - pat[ i0 ][ 2 ] ) if on else 0, dbl = bool( dbl ),
						src = 0 if isphoto[ i0:i ].mean() >= 0.5 else 1, kind = kind, len = float( u_[ -1 ] - u_[ 0 ] ), ci = ci, str = 1.0, lvl = lvl, hwr = 1, guess = int( guess ), t = 4 if role in 'LR' else 1 if on else 2, sd = 1 if role == 'L' else -1 if role == 'R' else 0 ) )
				i0 = i
		def track_line( t ):
			"""an inner track from its first to its last point, straight across its gaps. Its pattern is the photo's, made regular: per
			metre solid, dashed or the long warning dashes, the majority over 60 m, no stretch under 36 m; a gap takes its ends' pattern
			when they agree and dashes otherwise. Dashes are the track's own most common ones, the highway's 3 / 12 m when it has none"""
			uu = np.arange( math.ceil( t[ 'u0' ] ), math.floor( t[ 'u1' ] ) + 1e-6, 1.0 )
			if len( uu ) < 4: return None
			vv = np.interp( uu, t[ 'u' ], t[ 'v' ] ); isph = np.zeros( len( uu ), bool ); kd = np.full( len( uu ), -1 ); cnt = collections.Counter(); dbl = 0.0
			for s_ in t[ 't' ]:
				m = ( uu >= s_[ 'u0' ] ) & ( uu <= s_[ 'u1' ] ); isph |= m; l = s_[ 'l' ]
				kd[ m ] = 0 if not l[ 'on' ] else 2 if l[ 'on' ] / l[ 'per' ] >= 0.6 else 1
				if l[ 'on' ] and l[ 'on' ] / l[ 'per' ] < 0.6: cnt[ ( float( l[ 'on' ] ), float( l[ 'per' ] ) ) ] += int( m.sum() )
				if l[ 'dbl' ]: dbl += int( m.sum() )
			for i0, i1 in D.runs( kd < 0 ):
				ka = kd[ i0 - 1 ] if i0 > 0 else -1; kb = kd[ i1 ] if i1 < len( uu ) else -1
				kd[ i0:i1 ] = ka if ka == kb and ka >= 0 else 1
			K3 = np.stack( [ np.convolve( np.pad( ( kd == k ).astype( float ), 30, 'edge' ), np.ones( 61 ), 'valid' ) for k in range( 3 ) ] ); kd = K3.argmax( 0 )
			for _ in range( 4 ):
				ch_ = np.flatnonzero( np.diff( kd ) ) + 1; bd = np.r_[ 0, ch_, len( kd ) ]; fixed = False
				for j in range( len( bd ) - 1 ):
					if bd[ j + 1 ] - bd[ j ] < 36 and len( bd ) > 2: kd[ bd[ j ]:bd[ j + 1 ] ] = kd[ bd[ j ] - 1 ] if j > 0 else kd[ bd[ j + 1 ] ]; fixed = True; break
				if not fixed: break
			dash = DASH
			if cnt:
				( on_, per_ ), c_ = cnt.most_common( 1 )[ 0 ]
				if c_ >= 0.6 * sum( cnt.values() ) and per_ < 9: dash = ( on_, per_, 0.0, False ) # a town's short dashes; anything longer is the highway's own
			D2 = dbl >= 0.5 * isph.sum() and isph.sum() > 0
			pat = [ ( 0, 0, 0.0, bool( D2 ) ) if k == 0 else dash if k == 1 else WARN for k in kd ]
			return uu, vv, pat, isph
		def pockets( side, sgn, vv ):
			"""Turn pockets and bays (Martin, 24 Dec 2026: "the wide asphalt in the junctions' corners are lanes too, for turning off the main road and
			onto it"): where the drawn asphalt runs 2.8 m+ past the edge line for 25 .. 250 m, the edge line is dashed 1 / 1 m along it and a solid
			line runs along the pocket's outer edge, tapered in to the edge line over 15 m at both ends. Returns the edge line's pattern."""
			pat = [ SOLID ] * Lr
			if cls[ a:b ].min() != 1: return pat
			wide = ( rawr[ 0 if sgn > 0 else 1 ] - np.abs( vv ) >= 3.0 ) & ( lv[ a:b ] == 0 )
			for p0, p1 in D.runs( wide ):
				p0 = int( p0 ); p1 = int( p1 )
				if not 25 <= p1 - p0 <= 180: continue
				if JBC is None or not any( JBC.query_ball_point( at( full, ug[ p0:p1:8 ], sgn * np.abs( vv[ p0:p1:8 ] ) ), 45.0 ) ): continue
				outer = float( np.percentile( rawr[ 0 if sgn > 0 else 1 ][ p0:p1 ], 20 ) ) - 0.45; uu = ug[ p0:p1 ]; k = min( 15, ( p1 - p0 ) // 3 )
				ov = np.full( p1 - p0, outer ); ev = np.abs( vv[ p0:p1 ] ); ramp = np.linspace( 0, 1, k )
				ov[ :k ] = ev[ :k ] + ( outer - ev[ :k ] ) * ramp; ov[ -k: ] = ev[ -k: ] + ( outer - ev[ -k: ] ) * ramp[ ::-1 ]
				lay( uu, sgn * ov, [ SOLID ] * ( p1 - p0 ), np.zeros( p1 - p0, bool ), 1, side )
				for i in range( p0, p1 ): pat[ i ] = ( 1.0, 2.0, 0.0, False )
				# its arrows (road-classes.md, "Arrows in a turn pocket"): only in a pocket that leads to its junction, as traffic runs
				mid = a + ( p0 + p1 ) // 2; dirn = ( -1 if revp[ mid ] else 1 ) if not two[ mid ] else ( -1 if sgn > 0 else 1 )
				pp = at( full, uu, sgn * ev ); dj, _ = JBC.query( pp ); j = int( np.argmin( dj ) ); fr = j / max( 1, p1 - p0 - 1 ); fr = fr if dirn > 0 else 1 - fr
				if fr >= 0.6 and outer - float( np.median( ev ) ) >= 2.6:
					m_ = 4 if ( sgn > 0 ) == ( dirn < 0 ) else 1
					if m_ == 1: continue # on the left of its traffic it is the gap to the other carriageway, no lane
					for back in ( 22, 47 ):
						i = j - dirn * back
						if not ( k <= i < p1 - p0 - k ) or ov[ i ] - ev[ i ] < 2.6: continue
						q_ = at( full, uu[ i:i + 1 ], [ sgn * ( ev[ i ] + ov[ i ] ) / 2 ] )[ 0 ]; i2 = min( i + 1, p1 - p0 - 1 ); t_ = ( at( full, uu[ i2:i2 + 1 ], [ 0.0 ] )[ 0 ] - at( full, uu[ i2 - 1:i2 ], [ 0.0 ] )[ 0 ] ) * dirn
						res.setdefault( 'parr', [] ).append( ( q_.round( 2 ).tolist(), round( math.atan2( t_[ 0 ], t_[ 1 ] ), 3 ), m_ ) )
			return pat
		# edges: one solid line a side over the whole run, where the photo's edge tracks lie (between and past them at their distance
		# from the lanes' edge); with no edge line in the photo at all, the class's own
		edge_v = {}
		for side, sgn in ( ( 'L', 1.0 ), ( 'R', -1.0 ) ):
			E = sorted( [ t for t in S if t[ 'role' ] == side ], key = lambda t: t[ 'u0' ] )
			if not E:
				if cls[ a:b ].min() == 2 and float( hwa[ a:b ].mean() ) < 3.0: continue # a narrow side road has no edge lines
				edge_v[ side ] = sgn * np.minimum( np.maximum( hwa[ a:b ] + np.minimum( shw, 0.5 ) - 0.3, np.where( two[ a:b ] | ( nl[ a:b ] > 1 ), 0.0, 1.75 ) ), reach[ 0 if sgn > 0 else 1 ] ) # with no photo: lanes of 3.6 m
				lay( ug, edge_v[ side ], pockets( side, sgn, edge_v[ side ] ), np.zeros( Lr, bool ), 1, side ); continue
			U = np.concatenate( [ t[ 'u' ] for t in E ] ); R_ = np.concatenate( [ t[ 'v' ] - sgn * hwa[ np.clip( t[ 'u' ].astype( int ), 0, n - 1 ) ] for t in E ] ); o = np.argsort( U, kind = 'stable' ); U, R_ = U[ o ], R_[ o ]
			vv = sgn * np.minimum( sgn * ( sgn * hwa[ a:b ] + np.interp( ug, U, R_ ) ), reach[ 0 if sgn > 0 else 1 ] ); isph = np.zeros( Lr, bool )
			for t in E:
				for s_ in t[ 't' ]: isph[ max( 0, int( s_[ 'u0' ] ) - a ):int( s_[ 'u1' ] ) - a + 1 ] = True
			edge_v[ side ] = vv
			lay( ug, vv, pockets( side, sgn, vv ), isph, 0, side )
		# the middle: every track through its own gaps; then the centre (two-way) carried over what is still bare
		Mt = sorted( [ t for t in S if t[ 'role' ] == 'M' ], key = lambda t: t[ 'u0' ] ); cen = np.zeros( Lr, bool ); ML = []
		for t in Mt:
			r = track_line( t )
			if r is None: continue
			ML.append( dict( t = t, r = r ) )
			if abs( t[ 'vm' ] ) < 2.2: cen[ r[ 0 ].astype( int ) - a ] = True
		need = two[ a:b ] & ~cen
		C_ = [ m_ for m_ in ML if abs( m_[ 't' ][ 'vm' ] ) < 2.2 ]
		for g0, g1 in D.runs( need ):
			g0 = int( g0 ); g1 = int( g1 )
			if g1 - g0 < 6: continue
			Lf = [ m_ for m_ in C_ if abs( m_[ 't' ][ 'u1' ] - ( a + g0 ) ) < 8 ]; Rt = [ m_ for m_ in C_ if abs( m_[ 't' ][ 'u0' ] - ( a + g1 ) ) < 8 ]
			uu = ug[ max( 0, g0 - 1 ):g1 + 1 ]; nu = len( uu ); no = np.zeros( nu, bool )
			if Lf and Rt and len( Lf ) == len( Rt ):
				Lf.sort( key = lambda m_: m_[ 't' ][ 'v' ][ -1 ] ); Rt.sort( key = lambda m_: m_[ 't' ][ 'v' ][ 0 ] )
				for x_, y_ in zip( Lf, Rt ):
					pa = x_[ 'r' ][ 2 ][ -1 ]; pb = y_[ 'r' ][ 2 ][ 0 ]; g = pa if pa == pb else DASH
					lay( uu, np.interp( uu, [ uu[ 0 ], uu[ -1 ] ], [ x_[ 't' ][ 'v' ][ -1 ], y_[ 't' ][ 'v' ][ 0 ] ] ), [ g ] * nu, no, 0, 'M' )
			elif Lf or Rt:
				src_ = Lf if ( Lf and ( not Rt or sum( m_[ 't' ][ 'cov' ] for m_ in Lf ) >= sum( m_[ 't' ][ 'cov' ] for m_ in Rt ) ) ) else Rt; left = src_ is Lf
				for m_ in src_:
					g = m_[ 'r' ][ 2 ][ -1 if left else 0 ]; v0 = float( m_[ 't' ][ 'v' ][ -1 if left else 0 ] )
					lay( uu, np.full( nu, v0 ), [ g if g[ 0 ] else DASH ] * nu, no, 0, 'M' )
			else:
				# no centre line of the photo ends here: the nearest one's offset when the run has one, else the class's own (the axis)
				if C_: k = min( C_, key = lambda m_: min( abs( m_[ 't' ][ 'u0' ] - ( a + g1 ) ), abs( m_[ 't' ][ 'u1' ] - ( a + g0 ) ) ) ); v0 = k[ 't' ][ 'vm' ]; gs = 0
				else:
					v0 = 0.0; gs = 1
					if 'L' in edge_v and 'R' in edge_v: v0 = None
				vv = ( edge_v[ 'L' ][ max( 0, g0 - 1 ):g1 + 1 ] + edge_v[ 'R' ][ max( 0, g0 - 1 ):g1 + 1 ] ) / 2 if v0 is None else np.full( nu, v0 ) # half way between the edge lines
				lay( uu, vv, [ DASH ] * nu, no, gs, 'M' )
		for m_ in ML: uu, vv, pat, isph = m_[ 'r' ]; lay( uu, vv, pat, isph, 0, 'M' )
		# a one-way carriageway with no lane line of the photo anywhere: the class's own lanes
		if not Mt and not two[ a:b ].any():
			p = pcs[ pk[ ( a + b ) // 2 ] ]; rev = ch[ pk[ ( a + b ) // 2 ] ][ 1 ]
			for off, tp in lane_lines( p ):
				if tp == 4: continue
				lay( ug, np.full( Lr, -off if rev else off ), [ DASH ] * Lr, np.zeros( Lr, bool ), 1, 'M' )
		# the photo's own pieces of this run are replaced by the tracks. What was no track stays as read when it lies between the
		# edge lines (a turn pocket's line); past them it goes (the asphalt's rim, the verge)
		used = set( id( s_[ 'l' ] ) for t in S for s_ in t[ 't' ] ); gone = set()
		inS = set( id( t ) for t in S )
		for t in T:
			if id( t ) in inS: continue
			for s_ in t[ 't' ]:
				i_ = int( np.clip( ( s_[ 'u0' ] + s_[ 'u1' ] ) / 2 - a, 0, Lr - 1 ) ); vm_ = float( np.median( s_[ 'vv' ] ) )
				if t.get( 'role' ) == 'x' or ( 'L' in edge_v and vm_ > edge_v[ 'L' ][ i_ ] - 1.2 ) or ( 'R' in edge_v and vm_ < edge_v[ 'R' ][ i_ ] + 1.2 ) or s_[ 'u1' ] - s_[ 'u0' ] < 12: gone.add( id( s_[ 'l' ] ) )
		res[ 'lines' ] = [ l for l in res[ 'lines' ] if id( l ) not in gone and ( id( l ) not in used or l[ 'gu' ][ 0 ] < a - 4 or l[ 'gu' ][ 1 ] > b + 3 ) ]
		done[ a:b ] = True
	if PROBE: print( 'HWYOUT', ci, [ ( l[ 't' ], l[ 'src' ], l[ 'on' ], round( l[ 'len' ] ), l[ 'guess' ] ) for l in out ], flush = True )
	res[ 'lines' ] += out
	res[ 'runs' ] = [ ( full[ 'q' ][ int( a ):int( b ):2 ].round( 2 ).tolist(), round( float( hwa[ int( a ):int( b ) ].max() ) + 2.0, 2 ) ) for a, b in D.runs( done ) ]
	return done

def do_chain( ci ):
	global ORTHO
	ax = chain_axis( ci ); q = ax[ 'q' ]; n = len( q ); L = n - 1; ch = CHAINS[ ci ]
	res = dict( ci = ci, lines = [], quads = [], seen = 0.0 )
	if L < 6: return res
	if BOX is not None:
		e = q[ :, 0 ] + C.OE; nn = C.ON - q[ :, 1 ]
		if e.max() < BOX[ 0 ] - 60 or e.min() > BOX[ 2 ] + 60 or nn.max() < BOX[ 1 ] - 60 or nn.min() > BOX[ 3 ] + 60: return res
	kind = min( P[ i ][ 'kind' ] for i, r in ch ); hwm = float( ax[ 'hw' ].max() )
	# long chains (a motorway runs for 30 km) are read in sections of 1.2 km that overlap by 40 m: the strips stay small, and
	# what both sections find in the overlap is one line after the tidying
	full = ax; cov = np.zeros( n ); clr = np.zeros( n ); seen_n = 0; hid = hidden( full, ch )
	if TOWN: import town; town.street( globals(), res, full, ch, ci, hid ); return res
	# a highway's map width is its lanes; its edge lines stand at the lanes' edge or on the paved shoulder past it. Out of town
	# (no base map) the photo is read EDGE metres past the map's half width, or the edge lines are never seen (highway() below)
	EDGE = 2.0; hwx = np.array( [ EDGE if HWY_RULE and P[ ch[ k ][ 0 ] ].get( 'hwy' ) else 0.0 for k in full[ 'piece' ] ] )
	for a0 in ( range( 0, max( 1, L - 80 ), 1200 ) if have_photo( q ) else [] ):
		b0 = min( n, a0 + 1241 )
		if n - b0 < 120: b0 = n
		ax = dict( q = full[ 'q' ][ a0:b0 ], n = full[ 'n' ][ a0:b0 ], t = full[ 't' ][ a0:b0 ], hw = full[ 'hw' ][ a0:b0 ] + hwx[ a0:b0 ] ); q = ax[ 'q' ]; ns = len( q )
		if ORTHO is None: ORTHO = ST.Ortho( OF )
		half = min( 16.0, float( ax[ 'hw' ].max() ) + 2.0 )
		ar = areas_near( q )
		G, S, K, M = ST.unroll( ORTHO, q, half, ar if ar else None )
		if K.any():
			hwc = np.interp( np.arange( G.shape[ 1 ] ) * ST.PX, np.arange( ns ), ax[ 'hw' ] )
			thin, broad, cross, valid, v, edge, car = D.response( G, K, M, hwc )
			# where the photo shows the carriageway clearly (grey asphalt, not tree crowns, deep shadow or cars), what it shows
			# is the truth: no lines seen there means none are painted, and none are computed (Martin, 7 Dec 2026)
			nv = valid.sum( 0 ).astype( np.float32 )
			grey = valid & ( S < 60 ) & ( G > 45 ) & ~car
			cl = np.where( nv >= 20, grey.sum( 0 ) / np.maximum( nv, 1 ), 0 )
			kw = max( 1, min( 100, len( cl ) ) ); cl = np.convolve( cl, np.ones( kw ) / kw, 'same' ) >= 0.75
			# ... and only where the photo shows no faint paint either: worn lines too weak for the detector still make a row
			# that stands out of the asphalt over 20 m (a light, sun-bleached carriageway kept its lanes that way)
			rr = np.where( edge, np.minimum( thin, 0.6 ), 0 ).astype( np.float32 ); okm = edge.astype( np.float32 )
			cs_ = np.cumsum( np.pad( rr, ( ( 0, 0 ), ( 1, 0 ) ) ), 1, dtype = np.float64 ); cn_ = np.cumsum( np.pad( okm, ( ( 0, 0 ), ( 1, 0 ) ) ), 1 )
			Wc = rr.shape[ 1 ]; faint = np.zeros( Wc, bool )
			for a1 in range( 0, max( 1, Wc - 100 ), 100 ):
				b1 = min( Wc, a1 + 200 ); nn_ = cn_[ :, b1 ] - cn_[ :, a1 ]
				Pr = np.where( nn_ > 0.3 * ( b1 - a1 ), ( cs_[ :, b1 ] - cs_[ :, a1 ] ) / np.maximum( nn_, 1 ), np.nan )
				if np.isfinite( Pr ).sum() < 20: continue
				Ps_ = np.convolve( np.nan_to_num( Pr ), [ 0.25, 0.5, 0.25 ], 'same' ); base_ = np.nanmedian( Pr ) + 0.004
				m_ = np.isfinite( Pr ); sc = float( ( Ps_[ m_ ] / base_ ).max() )
				if PROBE: qq = q[ min( len( q ) - 1, ( a1 + 100 ) // 10 ) ]; print( 'PROBE', ci, round( float( qq[ 0 ] ) ), round( float( qq[ 1 ] ) ), round( sc, 2 ), round( float( np.nanmax( Ps_ ) ), 4 ), round( float( base_ ), 4 ), flush = True )
				if sc >= FAINT and float( np.nanmax( Ps_ ) ) >= 0.02: faint[ a1:b1 ] = True
				# the rows that stand out over these 20 m, for highway(): where the lines of a pale road lie although the detector lost them
				if hwx[ a0:b0 ].any():
					pk_ = [ i for i in range( 1, len( Ps_ ) - 1 ) if m_[ i ] and Ps_[ i ] >= 3.0 * base_ and Ps_[ i ] >= 0.015 and Ps_[ i ] >= Ps_[ i - 1 ] and Ps_[ i ] > Ps_[ i + 1 ] ]
					res.setdefault( 'prof', [] ).append( ( a0 + ( a1 + b1 ) / 2 * ST.PX, [ ( float( v[ i ] ), float( Ps_[ i ] / base_ ) ) for i in pk_ ] ) )
					if PROBE: print( 'PROF', ci, round( a0 + ( a1 + b1 ) / 2 * ST.PX ), [ ( round( float( v[ i ] ), 1 ), round( float( Ps_[ i ] / base_ ) ) ) for i in pk_ ], 'hw', round( float( full[ 'hw' ][ min( n - 1, int( a0 + a1 * ST.PX ) ) ] ), 1 ), flush = True )
			cl &= ~faint
			for uu in range( ns ):
				c0, c1 = int( uu / ST.PX ), min( G.shape[ 1 ], int( ( uu + 1 ) / ST.PX ) )
				if c1 > c0 and cl[ c0:c1 ].all() and not hid[ a0 + uu ]: clr[ a0 + uu ] = 1
			zb = D.zebras( broad, thin, valid, v ); sl = D.stoplines( cross, valid, v, zb )
			unseen = lambda u: bool( hid[ a0 + min( ns - 1, max( 0, int( round( u ) ) ) ) ] )
			zb = [ z for z in zb if not unseen( ( z[ 0 ] + z[ 1 ] ) / 2 ) ]; sl = [ z for z in sl if not unseen( z[ 0 ] ) ]
			det = D.lines( thin, edge, v, zb )
			# zebra crossings: even stripes over the span the photo shows, as long as the photo shows them
			for u0, u1, cs, sw in zb:
				cs = sorted( cs ); pitch = float( np.median( np.diff( cs ) ) ); m = int( round( ( cs[ -1 ] - cs[ 0 ] ) / pitch ) ) + 1
				pitch = ( cs[ -1 ] - cs[ 0 ] ) / max( 1, m - 1 ); swd = min( 0.55, max( 0.4, sw ) )
				ua, ub = u0 + 0.1, u1 - 0.1
				if ub - ua < 2.5: mid = ( ua + ub ) / 2; ua, ub = mid - 1.25, mid + 1.25
				for k in range( m ):
					c = cs[ 0 ] + k * pitch
					res[ 'quads' ].append( at( ax, [ ua, ub, ub, ua ], [ c - swd / 2, c - swd / 2, c + swd / 2, c + swd / 2 ] ) )
			for u, v0, v1 in sl: res[ 'quads' ].append( at( ax, [ u - 0.2, u + 0.2, u + 0.2, u - 0.2 ], [ v0, v0, v1, v1 ] ) )
			# a queue of cars hides the paint and their roofs fake it: where cars fill more than a fifth of the carriageway over
			# 20 m the photo is not trusted and the lanes are computed
			cf = ( car & valid ).sum( 0 ) / np.maximum( valid.sum( 0 ), 1 ); cf = np.convolve( cf, np.ones( 200 ) / 200, 'same' )
			blocked = [ ( a * ST.PX - 2, b * ST.PX + 2 ) for a, b in D.runs( cf > 0.2 ) ] + [ ( a - 3.0, b + 3.0 ) for a, b in D.runs( hid[ a0:b0 ] ) ]
			for l in det:
				parts = []
				for a, b, on, per, ph in l[ 'parts' ]:
					segs = [ ( a, b ) ]
					for z0, z1 in blocked:
						nx = []
						for s0, s1 in segs:
							if z1 <= s0 or z0 >= s1: nx.append( ( s0, s1 ) ); continue
							if z0 - s0 > 8: nx.append( ( s0, z0 ) )
							if s1 - z1 > 8: nx.append( ( z1, s1 ) )
						segs = nx
					parts += [ ( s0, s1, on, per, ph ) for s0, s1 in segs ]
				l[ 'parts' ] = parts
			# where along the chain the photo gave lines: there the computed ones are not needed
			for l in det:
				for p in l[ 'parts' ]: cov[ a0 + int( p[ 0 ] ):a0 + int( p[ 1 ] ) + 1 ] = 1
			for z0, z1 in blocked: cov[ a0 + max( 0, int( z0 ) ):a0 + int( z1 ) + 1 ] = 0
			zcut = [ ( z[ 0 ] - 0.4, z[ 1 ] + 0.4, min( z[ 2 ] ) - 1.2, max( z[ 2 ] ) + 1.2 ) for z in zb ]
			for l in det:
				kn = D.fitline( l[ 'ku' ], l[ 'kv' ] ); dbl = l[ 'wide' ] >= 0.34
				for a, b, on, per, ph in l[ 'parts' ]:
					# cut out the zebra crossings the line runs through
					segs = [ ( a, b ) ]
					vm = float( np.interp( ( a + b ) / 2, [ k[ 0 ] for k in kn ], [ k[ 1 ] for k in kn ] ) )
					for z0, z1, w0, w1 in zcut:
						if not w0 <= vm <= w1: continue
						nx = []
						for s0, s1 in segs:
							if z1 <= s0 or z0 >= s1: nx.append( ( s0, s1 ) ); continue
							if z0 - s0 > 1: nx.append( ( s0, z0 ) )
							if s1 - z1 > 1: nx.append( ( z1, s1 ) )
						segs = nx
					for s0, s1 in segs:
						u = np.unique( np.r_[ np.arange( s0, s1, 0.5 ), s1 ] ); pts = at( ax, u, smooth_v( u, kn ) )
						vv = smooth_v( np.array( [ s0, s1 ], float ), kn )
						res[ 'lines' ].append( dict( pts = pts, w = 0.1 if dbl and not on else 0.15 if kind == 1 and not on else 0.12, on = on, per = per, ph = s0 - ph if on else 0, dbl = bool( dbl and not on ), src = 0, kind = kind, len = s1 - s0, ci = ci, str = min( 1.0, l[ 's' ] / 0.35 ), gu = ( a0 + s0, a0 + s1 ), gv = ( float( vv[ 0 ] ), float( vv[ 1 ] ) ), kn = kn, a0 = a0 ) )
		if b0 >= n: break
	ax = full; q = ax[ 'q' ]
	use_photo = np.convolve( np.pad( cov, 30, 'edge' ), np.ones( 61 ) / 61, 'valid' ) >= 0.3
	hwy = highway( res, full, ch, ci, hid, kind, clr ) if HWY_RULE else np.zeros( n, bool )
	use_photo &= ~hid # under a deck and on it the photo's lines stop 3 m short: the lanes are computed across (7 Dec 2026)
	# A street under a viaduct: the photo's lines on both sides are carried straight across the deck's shadow, so the lanes
	# under the bridge are the same lines as before and after it. Computed lanes there met the photo's with a side step and
	# bent the edge and median lines under the bridge (Pärnu mnt over Järvevana tee, 7 Dec 2026). Only spans under 90 m
	# that are not the chain's own deck; computed lanes fill such a span only when nothing could be carried across.
	own_deck = np.zeros( n, bool )
	for k, ( pi, rev ) in enumerate( ch ):
		if P[ pi ][ 'type' ] in ( 1, 2 ): own_deck[ full[ 'piece' ] == k ] = True
	PL = [ l for l in res[ 'lines' ] if l.get( 'ci' ) == ci and l.get( 'src' ) == 0 and 'gu' in l ]
	PL.sort( key = lambda l: l[ 'gu' ][ 0 ] )
	for l1 in PL:
		u0 = l1[ 'gu' ][ 1 ]; best = None
		for l2 in PL:
			u1 = l2[ 'gu' ][ 0 ]
			if not 1 < u1 - u0 < 90 or l2[ 'on' ] != l1[ 'on' ] or l2[ 'dbl' ] != l1[ 'dbl' ]: continue
			dv = abs( l2[ 'gv' ][ 0 ] - l1[ 'gv' ][ 1 ] )
			if dv > 0.7: continue
			a_, b_ = int( u0 ), min( n, int( u1 ) + 1 )
			if own_deck[ a_:b_ ].any(): continue
			# the gap must be one the photo could not see (deck above, its shadow, trees, cars), not a clear bare stretch
			if not hid[ a_:b_ ].any() and clr[ a_:b_ ].mean() > 0.3: continue
			# another photo line of the same chain inside the gap at that offset: the lines are not one line
			if any( l3 is not l1 and l3 is not l2 and l3[ 'gu' ][ 0 ] < u1 and l3[ 'gu' ][ 1 ] > u0 and abs( l3[ 'gv' ][ 0 ] - l1[ 'gv' ][ 1 ] ) < 1.2 for l3 in PL ): continue
			# and in the world the two must lie on one straight line (a chain can change carriageway under a bridge)
			p1 = np.asarray( l1[ 'pts' ][ -1 ] ); p2 = np.asarray( l2[ 'pts' ][ 0 ] )
			d1 = p1 - np.asarray( l1[ 'pts' ][ max( 0, len( l1[ 'pts' ] ) - 9 ) ] ); d2 = np.asarray( l2[ 'pts' ][ min( len( l2[ 'pts' ] ) - 1, 8 ) ] ) - p2
			if np.linalg.norm( d1 ) < 1 or np.linalg.norm( d2 ) < 1: continue
			d1 = d1 / np.linalg.norm( d1 ); d2 = d2 / np.linalg.norm( d2 ); g_ = p2 - p1
			uu = np.unique( np.r_[ np.arange( u0, u1, 0.5 ), u1 ] ); vv = np.interp( uu, [ u0, u1 ], [ l1[ 'gv' ][ 1 ], l2[ 'gv' ][ 0 ] ] ); bp = at( full, uu, vv )
			if len( bp ) < 3: continue
			b0 = bp[ min( 6, len( bp ) - 1 ) ] - bp[ 0 ]; b1 = bp[ -1 ] - bp[ max( 0, len( bp ) - 7 ) ]
			b0 = b0 / ( np.linalg.norm( b0 ) + 1e-9 ); b1 = b1 / ( np.linalg.norm( b1 ) + 1e-9 )
			# it leaves the first line and meets the second one in their own directions (within 4 deg), 0.6 m off at most
			if float( b0 @ d1 ) < 0.9975 or float( b1 @ d2 ) < 0.9975 or np.linalg.norm( bp[ 0 ] - p1 ) > 0.6 or np.linalg.norm( bp[ -1 ] - p2 ) > 0.6: continue
			key = ( u1 - u0 ) + 20 * dv
			if best is None or key < best[ 0 ]: best = ( key, l2 )
		if best is None: continue
		l2 = best[ 1 ]; u1 = l2[ 'gu' ][ 0 ]
		u = np.unique( np.r_[ np.arange( u0, u1, 0.5 ), u1 ] ); v = np.interp( u, [ u0, u1 ], [ l1[ 'gv' ][ 1 ], l2[ 'gv' ][ 0 ] ] )
		res[ 'lines' ].append( dict( l1, pts = at( full, u, v ), ph = ( l1[ 'ph' ] + ( u0 - l1[ 'gu' ][ 0 ] ) ) if l1[ 'on' ] else 0, len = u1 - u0, gu = ( u0, u1 ), gv = ( l1[ 'gv' ][ 1 ], l2[ 'gv' ][ 0 ] ), bridged = 1 ) )
		use_photo[ int( u0 ):min( n, int( u1 ) + 1 ) ] = True
	# computed lines only where the photo cannot tell: trees, cars, a deck or tunnel above, no sheet. A clear, bare road stays bare.
	if not os.environ.get( 'COMPUTE_ALL' ):
		clear = np.convolve( np.pad( clr, 10, 'edge' ), np.ones( 21 ) / 21, 'valid' ) >= 0.6
		use_photo = use_photo | clear
		# a car or two on a bare road: a short gap in the clear photo is not a reason to paint 10 m of lanes round them.
		# Short computed stretches only where the photo has lines next to them (or a deck / tunnel needs them)
		lined = np.convolve( np.pad( cov, 12, 'edge' ), np.ones( 25 ), 'valid' ) > 0
		for a_, b_ in D.runs( ~use_photo ):
			if b_ - a_ >= 40 or hid[ a_:b_ ].any(): continue
			if not ( ( a_ > 0 and lined[ a_ - 1 ] ) or ( b_ < n and lined[ b_ ] ) ): use_photo[ a_:b_ ] = True
	res[ 'clear' ] = float( clr.sum() )
	use_photo = use_photo | hwy # a highway's lines are all laid by highway()
	# ---- computed lines where the photo gave none ----
	if not use_photo.all():
		u = np.arange( n, dtype = float )
		for k, ( pi, rev ) in enumerate( ch ):
			idx = np.flatnonzero( ( ax[ 'pk' ] == k ) & ~use_photo )
			if len( idx ) < 4: continue
			p = P[ pi ]
			for a, b in D.runs( np.r_[ np.diff( idx ) == 1, False ] | np.r_[ False, np.diff( idx ) == 1 ] ):
				ii = idx[ a:b ]
				for off, t in lane_lines( p ):
					o = -off if rev else off
					res[ 'lines' ].append( dict( pts = at( ax, ii.astype( float ), np.full( len( ii ), o ) ), w = 0.15 if p[ 'mark' ] == 2 else 0.12, on = 0 if t >= 2 else ( 3.0 if p[ 'mark' ] == 2 else 1.0 ), per = 12.0 if p[ 'mark' ] == 2 else 4.0, ph = float( ii[ 0 ] ), dbl = t == 3, src = 1, kind = kind, len = float( len( ii ) ), t = t, ci = ci, lvl = p[ 'type' ] if p[ 'type' ] in ( 1, 2 ) else 0 ) )
	return res

# ---------------- everything, then tidy ----------------
def main():
	todo = list( range( len( CHAINS ) ) )
	J = int( os.environ.get( 'J', 2 ) ); out = []; t1 = time.time()
	# PART=k/n PARTS=<dir>: this process reads only every n-th chain and leaves its results in <dir> (a pool of workers hung on the
	# whole map, 23 Dec 2026); PARTS=<dir> alone takes the results from there and goes on
	import pickle, glob as _g
	PART = os.environ.get( 'PART' ); PARTS = os.environ.get( 'PARTS' )
	if PART:
		k_, n_ = map( int, PART.split( '/' ) ); out = []
		for i_, ci in enumerate( todo[ k_::n_ ] ):
			out.append( do_chain( ci ) )
			if i_ % 50 == 0: print( PART, i_, '/', len( todo[ k_::n_ ] ), round( time.time() - t1 ), 's', flush = True )
		pickle.dump( out, open( f'{PARTS}/part-{k_}.pkl', 'wb' ) ); print( 'part', PART, 'done', flush = True ); sys.exit()
	if PARTS: out = [ r for f_ in sorted( _g.glob( PARTS + '/part-*.pkl' ) ) for r in pickle.load( open( f_, 'rb' ) ) ]
	elif J > 1 and not DEBUG:
		with mp.Pool( J ) as pool:
			for k, r in enumerate( pool.imap_unordered( do_chain, todo, chunksize = 4 ) ):
				out.append( r )
				if k % 200 == 0: print( k, '/', len( todo ), round( time.time() - t1 ), 's', flush = True )
	else: out = [ do_chain( ci ) for ci in todo ]
	out.sort( key = lambda r: r[ 'ci' ] )
	lines = [ l for r in out for l in r[ 'lines' ] ]; quads = [ qd for r in out for qd in r[ 'quads' ] ]
	global RUNS
	RUNS = [ x for r in out for x in r.get( 'runs', [] ) ]
	global PARR
	PARR = [ x for r in out for x in r.get( 'parr', [] ) ]
	if TOWN:
		cnt_ = collections.defaultdict( lambda: [ 0.0, 0.0 ] )
		for r in out:
			for k_, L_, c_ in r.get( 'stat', [] ): cnt_[ k_ ][ 0 ] += L_ / 1000; cnt_[ k_ ][ 1 ] += c_ / 1000
		print( 'town km, seen on the photo:', { k_: [ round( x, 1 ) for x in v_ ] for k_, v_ in cnt_.items() }, flush = True )
	print( len( lines ), 'lines', len( quads ), 'quads', round( time.time() - t1 ), 's', flush = True )
	# ---- computed lines stop where another painted carriageway crosses; the 20 m before that are solid ----
	comp = [ l for l in lines if l[ 'src' ] or l.get( 'hwr' ) ]
	global AXT
	sx, st, sh, sc = [], [], [], []
	for ci in range( len( CHAINS ) ):
		ax = chain_axis( ci ); sx.append( ax[ 'q' ] ); st.append( ax[ 't' ] ); sc.append( np.full( len( ax[ 'q' ] ), ci ) )
		sh.append( ax[ 'hw' ] + np.array( [ 1.2 if P[ CHAINS[ ci ][ k ][ 0 ] ].get( 'hwy' ) else 0.0 for k in ax[ 'piece' ] ] ) ) # a highway's edge line and shoulder lie past its map width: a side road's lines stop before them
	SX = np.vstack( sx ); STT = np.vstack( st ); SH = np.concatenate( sh ); SC = np.concatenate( sc ); tree = cKDTree( SX )
	AXT = ( SX, STT, SH, SC, tree )
	# ---- T junctions of the plan (road-classes.md, junctions): a painted chain that ENDS on another chain's axis, away from that chain's
	# own ends and across it. The through road keeps its centre line and its far edge line through the junction, its near edge line
	# is dashed across the mouth, the ending road gives way (a row of triangles before the through road's edge). Two chains ending
	# within 14 m of each other from opposite sides make a crossroads: there the through road's lines stop as before ----
	global TEES, GQ
	TEES = []; GQ = []
	SI = np.concatenate( [ np.arange( len( q ) ) for q in sx ] ); SL = np.concatenate( [ np.full( len( q ), len( q ) ) for q in sx ] )
	for cj in range( len( CHAINS ) ):
		q = sx[ cj ]
		if len( q ) < 25: continue
		for end in ( 0, 1 ):
			e = q[ -1 if end else 0 ]; inw = q[ -16 if end else 15 ] - e; inw = inw / ( np.linalg.norm( inw ) + 1e-9 )
			nb = [ k for k in tree.query_ball_point( e, 4.0 ) if SC[ k ] != cj and 12 <= SI[ k ] < SL[ k ] - 12 and abs( float( STT[ k ] @ inw ) ) < 0.6 ] # across it: where a divided road's carriageways part or join is no T
			if not nb: continue
			k = min( nb, key = lambda k: np.linalg.norm( SX[ k ] - e ) )
			pi, rev = CHAINS[ cj ][ -1 if end else 0 ]; p = P[ pi ]
			TEES.append( dict( e = e, inw = inw, cj = cj, ci = int( SC[ k ] ), hwj = float( sh[ cj ][ -1 if end else 0 ] ), hwi = float( SH[ k ] ), end = end, hwy = bool( P[ CHAINS[ int( SC[ k ] ) ][ 0 ][ 0 ] ].get( 'hwy' ) or p.get( 'hwy' ) ),
				axi = SX[ [ k2 for k2 in tree.query_ball_point( e, 60.0 ) if SC[ k2 ] == SC[ k ] ] ],
				x = 0, one = bool( p[ 'oneway' ] ), to_end = ( not rev ) if end else bool( rev ), kj = p[ 'kind' ], w = p[ 'width' ] ) )
	# where the ending road stops: walking back from its end, the first metre that lies on no other chain's carriageway (its end
	# node can lie on the far carriageway of a divided road, across the near one: Hüüru)
	for t_ in TEES:
		q = sx[ t_[ 'cj' ] ]; n_ = len( q ); stop = None
		for d_ in range( 1, min( 45, n_ - 2 ) ):
			p_ = q[ n_ - 1 - d_ if t_[ 'end' ] else d_ ]; nb = [ k for k in tree.query_ball_point( p_, 9.0 ) if SC[ k ] != t_[ 'cj' ] ]
			if not nb or not ( np.linalg.norm( SX[ nb ] - p_, axis = 1 ) <= SH[ nb ] + 0.5 ).any(): stop = d_; break
		t_[ 'stop' ] = stop if stop is not None else int( round( t_[ 'hwi' ] + 1.0 ) )
		t_[ 'rad' ] = float( np.linalg.norm( q[ n_ - 1 - t_[ 'stop' ] if t_[ 'end' ] else t_[ 'stop' ] ] - t_[ 'e' ] ) )
	for a_ in TEES:
		for b_ in TEES:
			if a_ is not b_ and a_[ 'ci' ] == b_[ 'ci' ] and np.linalg.norm( a_[ 'e' ] - b_[ 'e' ] ) < 14 and float( a_[ 'inw' ] @ b_[ 'inw' ] ) < -0.3: a_[ 'x' ] = 1
	TT = cKDTree( np.array( [ t_[ 'e' ] for t_ in TEES ] ) ) if TEES else None
	def tee_adjust( l, sp, tg, cut ):
		"""( thru, mouth ): cut samples of a highway line that run on through a T, and those of its near edge line, dashed across the mouth"""
		thru = np.zeros( len( sp ), bool ); mouth = np.zeros( len( sp ), bool )
		if TT is None or not l.get( 'hwr' ) or not cut.any(): return thru, mouth
		for k in set( k for nb in TT.query_ball_point( sp[ cut ], 30.0 ) for k in nb ):
			t_ = TEES[ k ]
			if t_[ 'ci' ] != l[ 'ci' ] or t_[ 'x' ]: continue
			d = sp - t_[ 'e' ]; zone = cut & ( np.abs( ( d * tg ).sum( 1 ) ) <= t_[ 'hwj' ] + 9 ) & ( np.linalg.norm( d, axis = 1 ) < 40 )
			if not zone.any(): continue
			i = int( np.argmin( np.linalg.norm( d, axis = 1 ) ) ); side = 1 if float( t_[ 'inw' ] @ np.array( [ tg[ i ][ 1 ], -tg[ i ][ 0 ] ] ) ) > 0 else -1
			if l.get( 't' ) == 4 and l.get( 'sd' ) == side: mouth |= zone
			else: thru |= zone
		return thru & ~mouth, mouth
	def mouth_lines( l, pts_of, mouth ):
		return [ dict( l, pts = pts_of( a, b ), on = 1.0, per = 2.0, ph = 0.0, len = float( b - a ), t = 5 ) for a, b in D.runs( mouth ) if b - a >= 3 ]
	# give way: a row of triangles across the ending road's approach lane, before the through road's edge line
	for t_ in TEES:
		if not t_[ 'hwy' ] or ( t_[ 'one' ] and not t_[ 'to_end' ] ): continue
		q = sx[ t_[ 'cj' ] ]; d0 = t_[ 'stop' ] + 1; i = len( q ) - 1 - d0 if t_[ 'end' ] else d0
		if not 2 <= i < len( q ) - 2: continue
		c = q[ i ]; a_ = -t_[ 'inw' ]; r_ = np.array( [ -a_[ 1 ], a_[ 0 ] ] ); hw = t_[ 'w' ] / 2 # a_: the way the yielding driver goes; r_: his right
		lo, hi = ( -hw + 0.5, hw - 0.5 ) if t_[ 'one' ] else ( 0.35, hw - 0.5 )
		if hi - lo < 1.6: continue
		nT = max( 2, int( ( hi - lo ) / 0.7 ) ); st = ( hi - lo ) / nT
		for k in range( nT ):
			m = c + r_ * ( lo + ( k + 0.5 ) * st )
			GQ.append( np.array( [ m + r_ * 0.25, m - r_ * 0.25, m - r_ * 0.02 - a_ * 0.7, m + r_ * 0.02 - a_ * 0.7 ] ) )
	if comp:
		keep_lines = []
		for l in comp:
			if l.get( 't' ) == 5: keep_lines.append( l ); continue
			pts = l[ 'pts' ]; tg = np.gradient( pts, axis = 0 ); tg /= np.linalg.norm( tg, axis = 1 )[ :, None ] + 1e-12
			cut = np.zeros( len( pts ), bool )
			for i, nb in enumerate( tree.query_ball_point( pts, 14.0 ) ):
				if not nb: continue
				nb = np.array( nb ); m = SC[ nb ] != l[ 'ci' ]
				if not m.any(): continue
				nb = nb[ m ]; d = np.linalg.norm( SX[ nb ] - pts[ i ], axis = 1 )
				cut[ i ] = bool( ( ( d <= SH[ nb ] + 0.2 ) & ( np.abs( STT[ nb ] @ tg[ i ] ) < 0.9 ) ).any() )
			# a road that ends on a through road stops at that road's edge however it bends in to meet it (its last metres ran on along the through road's lanes)
			for t_ in TEES:
				if t_[ 'cj' ] != l[ 'ci' ] or not len( t_[ 'axi' ] ): continue
				cut |= np.linalg.norm( pts - t_[ 'e' ], axis = 1 ) < t_[ 'rad' ] + 0.3
			if not cut.any(): keep_lines.append( l ); continue
			thru, mouth = tee_adjust( l, pts, tg, cut ); cut &= ~thru
			keep_lines += mouth_lines( l, lambda a, b: pts[ a:b ], mouth )
			if not cut.any(): keep_lines.append( l ); continue
			for a, b in D.runs( ~cut ):
				if b - a < 4: continue
				part = dict( l, pts = pts[ a:b ], ph = l[ 'ph' ] + a, len = float( b - a ) )
				if l[ 'on' ] and ( a > 0 or b < len( pts ) ) and l.get( 't', 0 ) in ( 0, 1 ):
					# solid for the last 20 m before the junction, dashed in between
					s0 = a + ( 20 if a > 0 else 0 ); s1 = b - ( 20 if b < len( pts ) else 0 )
					if s1 - s0 < 8: keep_lines.append( dict( part, on = 0 ) ); continue
					if a > 0: keep_lines.append( dict( part, pts = pts[ a:s0 + 1 ], on = 0, len = float( s0 - a ) ) )
					keep_lines.append( dict( part, pts = pts[ s0:s1 + 1 ], ph = l[ 'ph' ] + s0, len = float( s1 - s0 ) ) )
					if b < len( pts ): keep_lines.append( dict( part, pts = pts[ s1:b ], on = 0, len = float( b - s1 ) ) )
				else: keep_lines.append( part )
		lines = [ l for l in lines if not ( l[ 'src' ] or l.get( 'hwr' ) ) ] + keep_lines
	# ---- every line belongs to one carriageway: where a line lies on another chain's carriageway that runs the same way and
	# is nearer to it (in half widths), that chain reads the line itself. Two carriageways side by side used to paint each
	# other's lines a second time, a little off ----
	# junction boxes of the map (`jb`: where the carriageways of the arms overlap): lines stop at the box, as on the street.
	# A box with one axis (a T or Y on a through road) lets the lines along that axis run on.
	JB = {}
	for cx, cy, d_ in RAW:
		for bx in d_.get( 'jb', [] ):
			na = int( bx[ 0 ] ); fl = np.array( bx[ 1 + na * 3: ], float ).reshape( -1, 2 )
			if len( fl ) >= 3: JB[ ( round( fl[ 0, 0 ], 1 ), round( fl[ 0, 1 ], 1 ), len( fl ) ) ] = ( [ bx[ 1 + k * 3 ] for k in range( na ) ], fl )
	JB = list( JB.values() ); jc = np.array( [ f.mean( 0 ) for a, f in JB ] ) if JB else np.zeros( ( 0, 2 ) ); jr = np.array( [ np.linalg.norm( f - f.mean( 0 ), axis = 1 ).max() for a, f in JB ] ) if JB else np.zeros( 0 )
	jt = cKDTree( jc ) if len( jc ) else None; JR = float( jr.max() ) if len( jr ) else 0
	def in_poly( pt, F ):
		x, z = pt[ :, 0 ][ :, None ], pt[ :, 1 ][ :, None ]; ax_, az = F[ :, 0 ][ None ], F[ :, 1 ][ None ]; bx_, bz = np.roll( F[ :, 0 ], 1 )[ None ], np.roll( F[ :, 1 ], 1 )[ None ]
		with np.errstate( divide = 'ignore', invalid = 'ignore' ): c = ( ( az > z ) != ( bz > z ) ) & ( x < ( bx_ - ax_ ) * ( z - az ) / ( bz - az ) + ax_ )
		return c.sum( 1 ) % 2 == 1
	def in_junction( sp, tg ):
		out = np.zeros( len( sp ), bool )
		if jt is None: return out
		for k in set( k for nb in jt.query_ball_point( sp[ ::4 ], JR + 3.0 ) for k in nb ):
			axs, F = JB[ k ]; c = F.mean( 0 ); G = c + ( F - c ) * ( 1 + 1.0 / max( 1.0, jr[ k ] ) ) # a metre of room around the box
			m = np.linalg.norm( sp - c, axis = 1 ) < jr[ k ] + 2
			if not m.any(): continue
			ins = np.zeros( len( sp ), bool ); ins[ m ] = in_poly( sp[ m ], G )
			if len( axs ) == 1: ins &= np.abs( tg @ np.array( [ math.sin( axs[ 0 ] ), math.cos( axs[ 0 ] ) ] ) ) <= 0.9
			out |= ins
		return out
	owned = []
	for l in lines:
		if l.get( 't' ) == 5: owned.append( l ); continue
		pts = l[ 'pts' ]; d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( pts, axis = 0 ), axis = 1 ) ) ]
		if d[ -1 ] < 1.5: continue
		s = np.arange( 0, d[ -1 ] + 1e-9, 1.0 ); sp = np.stack( [ np.interp( s, d, pts[ :, 0 ] ), np.interp( s, d, pts[ :, 1 ] ) ], 1 )
		tg = np.gradient( sp, axis = 0 ); tg /= np.linalg.norm( tg, axis = 1 )[ :, None ] + 1e-12; cut = np.zeros( len( s ), bool )
		for i, nb in enumerate( tree.query_ball_point( sp, 17.0 ) ):
			if not nb: continue
			nb = np.array( nb ); dd = np.linalg.norm( SX[ nb ] - sp[ i ], axis = 1 ); own = SC[ nb ] == l[ 'ci' ]
			oth = ~own & ( np.abs( STT[ nb ] @ tg[ i ] ) > 0.9 ) & ( dd <= SH[ nb ] - 0.2 )
			if not oth.any(): continue
			ro = float( ( dd[ own ] / SH[ nb ][ own ] ).min() ) if own.any() else 9.0
			cut[ i ] = float( ( dd[ oth ] / SH[ nb ][ oth ] ).min() ) < ro - 0.05
		if l.get( 'lvl' ) != 1: cut |= in_junction( sp, tg ) # the junction boxes are on the ground: a deck over one keeps its lanes
		if cut.any():
			thru, mouth = tee_adjust( l, sp, tg, cut ); cut &= ~thru
			owned += mouth_lines( l, lambda a, b: sp[ a:b ], mouth )
		if not cut.any(): owned.append( l ); continue
		for a, b in D.runs( ~cut ):
			if s[ b - 1 ] - s[ a ] < 3: continue
			m = ( d > s[ a ] ) & ( d < s[ b - 1 ] )
			owned.append( dict( l, pts = np.vstack( [ sp[ a ], pts[ m ], sp[ b - 1 ] ] ), ph = l[ 'ph' ] + s[ a ], len = float( s[ b - 1 ] - s[ a ] ) ) )
	print( len( owned ), 'lines on their own carriageway', round( time.time() - t1 ), 's', flush = True )
	# ---- no two lines closer than a narrow lane: of two lines that run the same way within MINLAT of each other across the
	# road, the better one stays (photo before computed, then length x how clearly the photo shows it). Old paint ghosts,
	# rails, kerb shadows and the same line read twice all sat 0.5 .. 1.7 m beside a real line (198 of 1 340 km in v2) ----
	MINLAT = 2.5
	lines = owned; lines.sort( key = lambda l: ( 0 if l.get( 'hwr' ) else 1, l[ 'src' ], - l[ 'len' ] * l.get( 'str', 1.0 ) ) )
	PS, TS, LI, off = [], [], [], [ 0 ]
	for k, l in enumerate( lines ):
		pts = l[ 'pts' ]; d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( pts, axis = 0 ), axis = 1 ) ) ]
		s = np.arange( 0, d[ -1 ] + 1e-9, 0.5 ); sp = np.stack( [ np.interp( s, d, pts[ :, 0 ] ), np.interp( s, d, pts[ :, 1 ] ) ], 1 )
		tg = np.gradient( sp, axis = 0 ) if len( sp ) > 1 else np.zeros_like( sp ); tg /= np.linalg.norm( tg, axis = 1 )[ :, None ] + 1e-12
		l[ '_d' ] = d; l[ '_s' ] = s; PS.append( sp ); TS.append( tg ); LI.append( np.full( len( s ), k ) ); off.append( off[ -1 ] + len( s ) )
	final = []
	if lines:
		PS = np.vstack( PS ); TS = np.vstack( TS ); LI = np.concatenate( LI )
		pr = cKDTree( PS ).query_pairs( MINLAT + 0.8, output_type = 'ndarray' ); i, j = pr[ :, 0 ], pr[ :, 1 ]
		m = LI[ i ] != LI[ j ]; i, j = i[ m ], j[ m ]
		rel = PS[ j ] - PS[ i ]; lon = np.abs( ( rel * TS[ i ] ).sum( 1 ) ); lat = np.abs( rel[ :, 0 ] * TS[ i ][ :, 1 ] - rel[ :, 1 ] * TS[ i ][ :, 0 ] )
		SRC = np.array( [ l[ 'src' ] for l in lines ] ); HWR = np.array( [ l[ 'ci' ] + 1 if l.get( 'hwr' ) else 0 for l in lines ] )
		m = ( np.abs( ( TS[ i ] * TS[ j ] ).sum( 1 ) ) > 0.93 ) & ( lon < 0.8 ) & ( lat < MINLAT + 0.6 ); i, j = i[ m ], j[ m ]; lat = lat[ m ]
		lo = np.where( LI[ i ] > LI[ j ], i, j ); hi = np.where( LI[ i ] > LI[ j ], j, i ) # lo: the sample of the lesser line
		# the lines highway() laid on one chain were chosen together (a painted median is two lines a metre apart): they stay
		m = ~( ( HWR[ LI[ lo ] ] > 0 ) & ( HWR[ LI[ lo ] ] == HWR[ LI[ hi ] ] ) )
		if TOWN: ED = np.array( [ l.get( 't' ) == 4 for l in lines ] ); m &= ~( ED[ LI[ lo ] ] & ED[ LI[ hi ] ] & ( lat > 0.8 ) ) # the two sides of a painted median
		lo, hi, lat = lo[ m ], hi[ m ], lat[ m ]
		# a computed line needs a whole lane's room beside a line the photo shows (its lanes are a guess, the photo's are not)
		m = lat < np.where( ( SRC[ LI[ lo ] ] == 1 ) & ( SRC[ LI[ hi ] ] == 0 ), MINLAT + 0.6, MINLAT ); lo, hi = lo[ m ], hi[ m ]
		o = np.argsort( LI[ lo ], kind = 'stable' ); lo, hi = lo[ o ], hi[ o ]; bnd = np.searchsorted( LI[ lo ], np.arange( len( lines ) + 1 ) )
		alive = np.ones( len( PS ), bool )
		for k, l in enumerate( lines ):
			n = off[ k + 1 ] - off[ k ]; dup = np.zeros( n, bool ); a, b = bnd[ k ], bnd[ k + 1 ]
			if b > a: np.logical_or.at( dup, lo[ a:b ] - off[ k ], alive[ hi[ a:b ] ] )
			s = l[ '_s' ]; d = l[ '_d' ]; pts = l[ 'pts' ]
			for a, b in D.runs( dup ):
				if ( b - a ) * 0.5 < 2.0 and a > 0 and b < n: dup[ a:b ] = False # the ends of two lines passing each other
			need = max( 6.0, 1.5 * l[ 'per' ] ) if l[ 'on' ] else 4.0
			for a, b in D.runs( ~dup ):
				if ( b - a ) * 0.5 < need: dup[ a:b ] = True
			alive[ off[ k ]:off[ k + 1 ] ] = ~dup
			for a, b in D.runs( ~dup ):
				mm = ( d > s[ a ] ) & ( d < s[ b - 1 ] ); sp = PS[ off[ k ]:off[ k + 1 ] ]
				final.append( dict( l, pts = np.vstack( [ sp[ a ], pts[ mm ], sp[ b - 1 ] ] ), ph = l[ 'ph' ] + s[ a ] ) )
	for l in final: l.pop( '_d', None ); l.pop( '_s', None )
	print( len( final ), 'lines after tidying', round( time.time() - t1 ), 's', flush = True )
	join_edges( final )
	islands( final )
	edges( final )
	arrows = place_arrows( final, quads )
	return final, quads, arrows

def join_edges( final ):
	"""Where one chain's edge line ends and another's begins on the same road (a road of two chains, a carriageway that becomes two),
	the two were read apart and can stand up to 2 m beside each other: a jog, or lines that draw together (Martin, 24 Dec 2026, Hüüru).
	Each such pair of ends is brought to its middle, the shift tapering to nothing over 40 m of both lines."""
	E = [ l for l in final if l.get( 'hwr' ) and l.get( 't' ) == 4 and len( l[ 'pts' ] ) > 2 ]
	ends = []
	for l in E:
		p = np.asarray( l[ 'pts' ], float ); d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( p, axis = 0 ), axis = 1 ) ) ]
		if d[ -1 ] < 12: continue
		s = np.arange( 0, d[ -1 ] + 1e-9, 1.0 ); sp = np.stack( [ np.interp( s, d, p[ :, 0 ] ), np.interp( s, d, p[ :, 1 ] ) ], 1 ); l[ 'pts' ] = sp
		for e in ( 0, 1 ):
			t = sp[ -1 ] - sp[ -7 ] if e else sp[ 6 ] - sp[ 0 ]; t = t / ( np.linalg.norm( t ) + 1e-9 )
			ends.append( ( sp[ -1 ] if e else sp[ 0 ], t, l, e ) )
	if not ends: return
	T = cKDTree( np.array( [ e[ 0 ] for e in ends ] ) ); done = set(); n = 0
	for i, ( p, t, l, e ) in enumerate( ends ):
		if i in done: continue
		best = None
		for j in T.query_ball_point( p, 14.0 ):
			q, t2, l2, e2 = ends[ j ]
			if j == i or j in done or l2 is l or l2[ 'ci' ] == l[ 'ci' ] or abs( float( t @ t2 ) ) < 0.96: continue
			g = q - p; lat = abs( float( g[ 0 ] * t[ 1 ] - g[ 1 ] * t[ 0 ] ) ); lon = float( g @ t ) * ( 1 if e else -1 ) # lon > 0: the other end lies on past this one
			if not 0.12 <= lat <= 2.2 or lon < -3: continue
			if best is None or lat < best[ 0 ]: best = ( lat, j )
		if best is None: continue
		j = best[ 1 ]; q, t2, l2, e2 = ends[ j ]; nrm = np.array( [ t[ 1 ], -t[ 0 ] ] ); off = float( ( q - p ) @ nrm ) / 2
		for ln, en, sh in ( ( l, e, off ), ( l2, e2, -off ) ):
			sp = ln[ 'pts' ]; k = min( 40, len( sp ) - 1 ); w = np.linspace( 0, 1, k + 1 ) ** 2 * ( 3 - 2 * np.linspace( 0, 1, k + 1 ) ) # smooth 0 -> 1
			if en: sp[ -k - 1: ] += nrm * ( sh * w )[ :, None ]
			else: sp[ : k + 1 ] += nrm * ( sh * w[ ::-1 ] )[ :, None ]
		done.add( i ); done.add( j ); n += 1
	print( n, 'edge line ends joined', flush = True )

def islands( final ):
	"""Painted islands (road-classes.md): where the inner edge lines of two carriageways of a highway run 1 .. 9 m apart with nothing between
	them but the gap (the arms round a junction's island, the nose where a divided road begins), the gap is hatched: a stripe every 3 m
	from one line to the other, skewed. The real island there is often raised; a hatched one is the guess (quads carry 66 as a ninth number)."""
	E = [ l for l in final if l.get( 'hwr' ) and l.get( 't' ) == 4 and l.get( 'sd' ) and len( l[ 'pts' ] ) > 1 ]
	if not E: return
	PS, TS, OS, CI = [], [], [], []
	for l in E:
		pts = l[ 'pts' ]; d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( pts, axis = 0 ), axis = 1 ) ) ]; s = np.arange( 0, d[ -1 ] + 1e-9, 1.0 )
		sp = np.stack( [ np.interp( s, d, pts[ :, 0 ] ), np.interp( s, d, pts[ :, 1 ] ) ], 1 ); tg = np.gradient( sp, axis = 0 ) if len( sp ) > 1 else np.zeros_like( sp ); tg /= np.linalg.norm( tg, axis = 1 )[ :, None ] + 1e-12
		l[ '_isp' ] = ( len( PS ) and sum( len( p ) for p in PS ), sp )
		PS.append( sp ); TS.append( tg ); OS.append( np.stack( [ tg[ :, 1 ], -tg[ :, 0 ] ], 1 ) * l[ 'sd' ] ); CI.append( np.full( len( sp ), l[ 'ci' ] ) )
	PS = np.vstack( PS ); TS = np.vstack( TS ); OS = np.vstack( OS ); CI = np.concatenate( CI ); T = cKDTree( PS ); SXa, STa, SHa, SCa, tr = AXT
	# only round junctions: one of the two chains is an arm (600 m at most), or the place is within 120 m of an end of either chain (the
	# nose where a divided road begins). The median between two long carriageways is grass and a barrier, whatever the ground class says
	cnt = np.bincount( SCa ); first = np.r_[ 0, np.cumsum( cnt )[ :-1 ] ]; ENDS = { ci: ( SXa[ first[ ci ] ], SXa[ first[ ci ] + cnt[ ci ] - 1 ] ) for ci in range( len( cnt ) ) if cnt[ ci ] }
	n = 0; oo = None
	if TOWN: # in town the photo decides whether the gap is hatched, junction or not: white bars on a part of it, not all of it
		oo = ST.Ortho( OF, keep = 6 ); E.sort( key = lambda l: ( ( l[ 'pts' ][ 0 ][ 1 ] ) // 1000, ( l[ 'pts' ][ 0 ][ 0 ] ) // 1000 ) )
	def hatched( p, q, t ):
		a = np.arange( -4.5, 4.51, 0.15 ); w = np.linspace( 0.3, 0.7, 4 ); pt = ( p + ( q - p ) * w[ :, None ] )[ :, None ] + t * a[ None, :, None ]; e = pt[ ..., 0 ] + C.OE; nn_ = C.ON - pt[ ..., 1 ]
		e0, n0 = math.floor( e.min() ) - 1, math.floor( nn_.min() ) - 1; e1, n1 = math.ceil( e.max() ) + 1, math.ceil( nn_.max() ) + 1; g, s_, ok = oo.crop( e0, n0, e1, n1 )
		g = cv2.blur( g, ( 2, 2 ) ); v = g[ ( ( n1 - nn_ ) / 0.1 ).astype( int ), ( ( e - e0 ) / 0.1 ).astype( int ) ].astype( float ); md = np.percentile( v, 35 )
		b = v > md + max( 16, 0.14 * md ); fr = b.mean( 1 ); flips = ( np.diff( b.astype( int ), axis = 1 ) == 1 ).sum( 1 )
		return bool( ( ( fr > 0.1 ) & ( fr < 0.6 ) & ( flips >= 2 ) & ( flips <= 6 ) ).sum() >= 3 )
	# ... and where two carriageways touch, the line between them is often no line but a row of bars 1.4 m wide (Pärnu mnt, Viljandi mnt)
	if TOWN:
		nbar = 0
		for l in list( E ):
			o0, sp = l[ '_isp' ]; o0 = int( o0 ); N_ = len( sp ) // 3
			if N_ < 5: continue
			dd, ii = tr.query( sp[ ::3 ][ :N_ ], k = 24, distance_upper_bound = 9.0 ); two_ = np.array( [ any( np.isfinite( d_ ) and SCa[ j ] != l[ 'ci' ] and d_ < SHa[ j ] + 1.6 and abs( float( STa[ j ] @ TS[ o0 + 3 * k ] ) ) > 0.94 and float( ( SXa[ j ] - sp[ 3 * k ] ) @ OS[ o0 + 3 * k ] ) > 0.8 * d_ for j, d_ in zip( a_, b_ ) ) for k, ( a_, b_ ) in enumerate( zip( ii, dd ) ) ] ) # another carriageway begins right past the line
			if not two_.any(): continue
			fl = np.array( [ two_[ k ] and hatched( sp[ 3 * k ] - OS[ o0 + 3 * k ] * 1.0, sp[ 3 * k ] + OS[ o0 + 3 * k ] * 1.0, TS[ o0 + 3 * k ] ) for k in range( N_ ) ] ).astype( int )
			fl = np.median( np.lib.stride_tricks.sliding_window_view( np.pad( fl, 3, 'edge' ), 7 ), 1 ) > 0.5
			rn = [ ( a, b ) for a, b in D.runs( fl ) if b - a >= 6 ]
			if not rn or any( raised( sp[ 3 * a:3 * b:3 ] ).mean() > 0.2 for a, b in rn ): continue
			cutm = np.zeros( len( sp ), bool )
			for a, b in rn:
				cutm[ 3 * a:3 * b ] = True
				for k in range( a, b ):
					p = sp[ 3 * k ]; u = OS[ o0 + 3 * k ]; t = TS[ o0 + 3 * k ]; a_ = p - u * 0.65 - t * 0.4; b_ = p + u * 0.65 + t * 0.4
					GQ.append( np.array( [ a_ - t * 0.25, a_ + t * 0.25, b_ + t * 0.25, b_ - t * 0.25 ] ) ); nbar += 1
			final[ : ] = [ x for x in final if x is not l ]; E[ : ] = [ x for x in E if x is not l ]
			for a, b in D.runs( ~cutm ):
				if b - a >= 6: final.append( dict( { k_: v_ for k_, v_ in l.items() if k_ != '_isp' }, pts = sp[ a:b ] ) )
		print( nbar, 'bars between carriageways that touch', flush = True )
	for l in E:
		o0, sp = l.pop( '_isp' ); o0 = int( o0 ); last = -9.0
		for i in range( 0, len( sp ) ):
			if i - last < 3.0: continue
			p = sp[ i ]; out = OS[ o0 + i ]
			nb = [ k for k in T.query_ball_point( p, 9.0 ) if CI[ k ] > l[ 'ci' ] ]
			if not nb: continue
			nb = np.array( nb ); g = PS[ nb ] - p; dist = np.linalg.norm( g, axis = 1 )
			ok = ( dist >= 1.0 ) & ( ( g @ out ) > 0.9 * dist ) & ( ( -g * OS[ nb ] ).sum( 1 ) > 0.75 * dist ) & ( np.abs( TS[ nb ] @ TS[ o0 + i ] ) > 0.85 )
			if not ok.any(): continue
			k = nb[ ok ][ np.argmin( dist[ ok ] ) ]; q = PS[ k ]; gap = float( np.linalg.norm( q - p ) )
			ca, cb = l[ 'ci' ], int( CI[ k ] )
			if not TOWN and min( cnt[ ca ], cnt[ cb ] ) > 600 and min( np.linalg.norm( e_ - p ) for c_ in ( ca, cb ) for e_ in ENDS[ c_ ] ) > 120: continue
			# nothing but the gap between them: no chain's axis lies on the way across
			mids = p + ( q - p ) * np.linspace( 0.15, 0.85, 5 )[ :, None ]; dd, ii = tr.query( mids )
			if ( dd < SHa[ ii ] - 1.4 ).any(): continue
			# and the gap is asphalt in the game (a divided highway's grass median is no painted island: 12 000 stripes lay on the grass at first)
			if not paved( p + ( q - p ) * np.linspace( 0.3, 0.7, 4 )[ :, None ] ).all(): continue
			if raised( p + ( q - p ) * np.linspace( 0.0, 1.0, 9 )[ :, None ] ).any(): continue # a raised island is drawn there (or right beside the lane): no hatching over or along it
			if TOWN and not hatched( p, q, TS[ o0 + i ] ): continue
			u = ( q - p ) / gap; t = TS[ o0 + i ]; sk = t * min( gap, 3.0 ) * 0.5
			a_ = p + u * 0.25; b_ = q - u * 0.25 + sk
			GQ.append( np.array( [ a_ - t * 0.2, a_ + t * 0.2, b_ + t * 0.2, b_ - t * 0.2 ] ) ); last = i; n += 1
	print( n, 'island stripes', len( TEES ), 'T junctions', sum( t_[ 'x' ] for t_ in TEES ), 'of them crossroads', flush = True )

def edges( final ):
	"""a line along the carriageway edge gets wheel-track wear only on its inner side: flag 2 = none on the left, 4 = none on the right"""
	SX, STT, SH, SC, tree = AXT
	for l in final:
		l[ 'side' ] = 0; pts = l[ 'pts' ]
		if len( pts ) < 2: continue
		k = len( pts ) // 2; p = ( pts[ k - 1 ] + pts[ k ] ) / 2 if k else pts[ 0 ]; tg = pts[ min( k, len( pts ) - 1 ) ] - pts[ max( 0, k - 1 ) ]
		tg = tg / ( np.linalg.norm( tg ) + 1e-12 ); left = np.array( [ tg[ 1 ], - tg[ 0 ] ] )
		d, i = tree.query( p, k = 6 ); i = [ j for j, dd in zip( np.atleast_1d( i ), np.atleast_1d( d ) ) if dd < 20 and ( 'ci' not in l or SC[ j ] == l[ 'ci' ] ) ]
		if not i: continue
		j = i[ 0 ]; nrm = np.array( [ STT[ j ][ 1 ], - STT[ j ][ 0 ] ] ); v = float( ( p - SX[ j ] ) @ nrm ); hw = float( SH[ j ] )
		if abs( v ) < hw - 1.3: continue
		outward = nrm * np.sign( v ) # towards the kerb
		l[ 'side' ] = 2 if outward @ left > 0 else 4

def place_arrows( final, quads ):
	"""the map's lane arrows (OSM turn:lanes, `ar`), each moved to the middle of the lane it stands in, between the planned lines
	(or a line and the kerb), and turned along the road. An arrow with no lane, on a line, on a zebra or on another arrow goes."""
	SX, STT, SH, SC, tree = AXT
	LP, LT = [], []
	for l in final:
		pts = l[ 'pts' ]; d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( pts, axis = 0 ), axis = 1 ) ) ]
		if d[ -1 ] < 0.5: continue
		ss = np.arange( 0, d[ -1 ] + 1e-9, 0.5 ); sp = np.stack( [ np.interp( ss, d, pts[ :, 0 ] ), np.interp( ss, d, pts[ :, 1 ] ) ], 1 )
		tg = np.gradient( sp, axis = 0 ) if len( sp ) > 1 else np.array( [ pts[ -1 ] - pts[ 0 ] ] ); tg /= np.linalg.norm( tg, axis = 1 )[ :, None ] + 1e-12
		LP.append( sp ); LT.append( tg )
	LP = np.vstack( LP ); LT = np.vstack( LT ); lt = cKDTree( LP )
	qt = cKDTree( np.array( [ q.mean( 0 ) for q in quads ] ) ) if quads else None
	out = []; placed = []; drop = collections.Counter()
	for cx, cy, d in RAW:
		AR = d.get( 'ar', [] )
		for k in range( 0, len( AR ), 6 ):
			x, z, y, yaw, m = AR[ k:k + 5 ]; p = np.array( [ x, z ] )
			dd, i = tree.query( p )
			if dd > 14: drop[ 'no road' ] += 1; continue
			t = STT[ i ].copy(); f = np.array( [ math.sin( yaw ), math.cos( yaw ) ] )
			if f @ t < 0: t = -t
			nrm = np.array( [ t[ 1 ], - t[ 0 ] ] ); vp = float( ( p - SX[ i ] ) @ nrm ); hw = float( SH[ i ] )
			V = [ - hw - vp, hw - vp ]
			for j in lt.query_ball_point( p, 9.0 ):
				dq = LP[ j ] - p
				if abs( dq @ t ) > 3 or abs( LT[ j ] @ t ) < 0.95: continue
				V.append( float( dq @ nrm ) )
			V = sorted( V ); W = [ V[ 0 ] ]
			for v in V[ 1: ]:
				if v - W[ -1 ] > 0.35: W.append( v )
			cs = [ ( a + b ) / 2 for a, b in zip( W, W[ 1: ] ) if 2.4 <= b - a <= 5.2 ]
			if not cs: drop[ 'no lane' ] += 1; continue
			c = min( cs, key = abs )
			if abs( c ) > 2.4: drop[ 'far' ] += 1; continue
			q = p + nrm * c
			body = q[ None, : ] + np.outer( np.arange( -2.2, 2.5, 0.4 ), t )
			if any( lt.query_ball_point( b, 0.75 ) for b in body ): drop[ 'on a line' ] += 1; continue
			if qt is not None and any( qt.query_ball_point( b, 2.2 ) for b in body[ ::3 ] ): drop[ 'on a zebra' ] += 1; continue
			if any( np.linalg.norm( q - r ) < 4.0 for r in placed[ -60: ] ): drop[ 'twice' ] += 1; continue
			placed.append( q )
			key = ( int( ( q[ 0 ] + C.OE - GE ) // CH ), int( ( C.ON - q[ 1 ] - GN ) // CH ) )
			out.append( ( key, q, math.atan2( t[ 0 ], t[ 1 ] ), int( m ) ) )
	# the rule's arrows in the turn pockets (m + 64: merge-highways.py swaps exactly these); none where the map's own arrow stands
	npk = 0
	for q, yaw, m in PARR:
		q = np.array( q )
		if any( np.linalg.norm( q - r ) < 9.0 for r in placed ): continue
		placed.append( q ); npk += 1
		out.append( ( ( int( ( q[ 0 ] + C.OE - GE ) // CH ), int( ( C.ON - q[ 1 ] - GN ) // CH ) ), q, yaw, int( m ) | 64 ) )
	print( len( out ), 'arrows placed,', npk, 'of them in turn pockets, dropped', dict( drop ) )
	return out

def simplify( pts, tol = 0.02 ):
	if len( pts ) < 3: return pts
	return cv2.approxPolyDP( pts.astype( np.float32 ).reshape( -1, 1, 2 ), tol, False ).reshape( -1, 2 ).astype( float )

def clip_chunks( pts ):
	"""the polyline cut at the 250 m chunk borders: [ ( cx, cy, pts, distance of its first point along the line ) ]"""
	out = []; d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( pts, axis = 0 ), axis = 1 ) ) ]
	# cut every segment at the grid lines it crosses
	P2 = [ pts[ 0 ] ]; D2 = [ 0.0 ]
	for i in range( len( pts ) - 1 ):
		a, b = pts[ i ], pts[ i + 1 ]; ts = []
		for ax_, org, sgn in ( ( 0, GE - C.OE, 1 ), ( 1, C.ON - GN, -1 ) ):
			lo, hi = sorted( ( a[ ax_ ], b[ ax_ ] ) )
			if hi - lo < 1e-9: continue
			k0 = math.ceil( ( sgn * ( lo if sgn > 0 else hi ) - sgn * org ) / CH - 1e-9 ) if False else None
			g0 = math.floor( ( lo - org ) / CH ) * CH + org
			g = g0
			while g <= hi:
				if lo < g < hi: ts.append( ( g - a[ ax_ ] ) / ( b[ ax_ ] - a[ ax_ ] ) )
				g += CH
		for t in sorted( ts ): P2.append( a + ( b - a ) * t ); D2.append( d[ i ] + ( d[ i + 1 ] - d[ i ] ) * t )
		P2.append( b ); D2.append( d[ i + 1 ] )
	P2 = np.array( P2 ); cur = None; run = []
	for i in range( len( P2 ) - 1 ):
		m = ( P2[ i ] + P2[ i + 1 ] ) / 2
		key = ( int( ( m[ 0 ] + C.OE - GE ) // CH ), int( ( C.ON - m[ 1 ] - GN ) // CH ) )
		if key != cur:
			if cur is not None and len( run ) > 1: out.append( ( cur, np.array( run ), s0 ) )
			cur = key; run = [ P2[ i ] ]; s0 = D2[ i ]
		run.append( P2[ i + 1 ] )
	if cur is not None and len( run ) > 1: out.append( ( cur, np.array( run ), s0 ) )
	return out

def write( final, quads, arrows ):
	cm = lambda a: [ int( round( float( x ) * 100 ) ) for x in np.asarray( a ).ravel() ]
	packs = collections.defaultdict( lambda: collections.defaultdict( lambda: { 'l': [], 'q': [] } ) )
	def chunk( key ):
		e0 = GE + key[ 0 ] * CH; n0 = GN + key[ 1 ] * CH
		return packs[ f'q_{e0 // 1000}_{n0 // 1000}' ][ f'{e0}_{n0}' ]
	inbox = lambda key: BOX is None or ( BOX[ 0 ] <= GE + key[ 0 ] * CH + 125 <= BOX[ 2 ] and BOX[ 1 ] <= GN + key[ 1 ] * CH + 125 <= BOX[ 3 ] )
	nl = 0
	for l in final:
		for key, pts, s0 in clip_chunks( simplify( l[ 'pts' ] ) ):
			if not inbox( key ) or len( pts ) < 2: continue
			per = l[ 'per' ] if l[ 'on' ] else 0
			ph = ( ( l[ 'ph' ] + s0 ) % per ) if per else 0
			chunk( key )[ 'l' ].append( [ int( round( l[ 'w' ] * 100 ) ), int( round( l[ 'on' ] * 100 ) ), int( round( per * 100 ) ), int( round( ph * 100 ) ), ( 1 if l[ 'dbl' ] else 0 ) | l.get( 'side', 0 ) | ( 16 if l.get( 'lvl' ) == 1 else 32 if l.get( 'lvl' ) == 2 else 0 ) | ( 512 if l.get( 'hwr' ) == 2 else 128 if l.get( 'hwr' ) else 0 ) | ( 256 if l.get( 'guess' ) else 0 ) ] + cm( pts ) ); nl += 1
	for qd in quads:
		m = qd.mean( 0 ); key = ( int( ( m[ 0 ] + C.OE - GE ) // CH ), int( ( C.ON - m[ 1 ] - GN ) // CH ) )
		if inbox( key ): chunk( key )[ 'q' ].append( cm( qd ) )
	gt = cKDTree( np.array( [ qd.mean( 0 ) for qd in GQ ] ) ) if GQ else None
	for key, q, yaw, m in arrows:
		if m & 64 and gt is not None and gt.query_ball_point( q, 6.0 ): continue # a pocket's arrow in a hatched island: the "pocket" was the gap between two carriageways
		if inbox( key ): chunk( key ).setdefault( 'a', [] ).extend( cm( q ) + [ int( round( yaw * 1000 ) ), m ] )
	for qd in GQ: # give-way triangles and island stripes laid by the rule: a ninth number 66 (merge-highways.py swaps exactly these)
		m = qd.mean( 0 ); key = ( int( ( m[ 0 ] + C.OE - GE ) // CH ), int( ( C.ON - m[ 1 ] - GN ) // CH ) )
		if inbox( key ): chunk( key )[ 'q' ].append( cm( qd ) + [ 67 if TOWN else 66 ] )
	# zebra crossings and stop lines of the map (OSM) where the photo gave none: a crossing with no photo crossing within 9 m,
	# stop lines only where there is no photo at all
	qc = np.array( [ qd.mean( 0 ) for qd in quads ] ) if quads else np.zeros( ( 0, 2 ) ); qt = cKDTree( qc ) if len( qc ) else None
	zs = []; nz = 0
	for cx, cy, d in RAW:
		if not inbox( ( cx, cy ) ): continue
		X = d.get( 'x', [] )
		for k in range( 0, len( X ), 4 ):
			x, z, yaw, w = X[ k:k + 4 ]
			if any( math.hypot( x - a, z - b ) < 6 for a, b in zs[ -40: ] ): continue
			if qt is not None and qt.query_ball_point( [ x, z ], 9.0 ): continue
			zs.append( ( x, z ) ); ax_, az = math.sin( yaw ), math.cos( yaw ); n = max( 2, int( ( w - 0.6 ) // 1.0 ) ); nz += 1
			for s_ in range( n ):
				o = ( s_ - ( n - 1 ) / 2 ) * 1.0; mx, mz = x + az * o, z - ax_ * o
				chunk( ( cx, cy ) )[ 'q' ].append( cm( [ [ mx + ax_ * 2 + az * 0.25, mz + az * 2 - ax_ * 0.25 ], [ mx + ax_ * 2 - az * 0.25, mz + az * 2 + ax_ * 0.25 ], [ mx - ax_ * 2 - az * 0.25, mz - az * 2 + ax_ * 0.25 ], [ mx - ax_ * 2 + az * 0.25, mz - az * 2 - ax_ * 0.25 ] ] ) )
		SL = d.get( 'sl', [] )
		for k in range( 0, len( SL ), 5 ):
			x, z, y, yaw, hl = SL[ k:k + 5 ]
			if os.path.exists( f'{OF}/{int( ( C.ON - z ) // 1000 ) - 6000}{int( ( x + C.OE ) // 1000 )}.tif' ): continue
			ax_, az = math.sin( yaw ), math.cos( yaw ); qv = lambda u, v: [ x + ax_ * u + az * v, z + az * u - ax_ * v ]
			chunk( ( cx, cy ) )[ 'q' ].append( cm( [ qv( -0.2, -hl ), qv( 0.2, -hl ), qv( 0.2, hl ), qv( -0.2, hl ) ] ) )
	print( nz, 'map crossings added' )
	# the parked cars traced earlier (pilot packs p_*.json) stay with their chunks
	import glob
	for f in glob.glob( 'scripts/paint/cars/p_*.json' ):
		for key, c in json.load( open( f ) ).items():
			e0, n0 = map( int, key.split( '_' ) )
			if c.get( 'c' ) and inbox( ( ( e0 - GE ) // CH, ( n0 - GN ) // CH ) ): packs[ f'q_{e0 // 1000}_{n0 // 1000}' ][ key ][ 'c' ] = c[ 'c' ]
	OUT = os.environ.get( 'OUT', 'public/paint' ); os.makedirs( OUT, exist_ok = True ); tot = 0
	for pk, Pk in packs.items():
		s = json.dumps( Pk, separators = ( ',', ':' ) ); open( f'{OUT}/{pk}.json', 'w' ).write( s ); tot += len( s )
	if BOX is None and OUT == 'public/paint': json.dump( { 'v': 2, 'packs': sorted( packs ) }, open( 'public/paint/index.json', 'w' ), separators = ( ',', ':' ) )
	if HWY_RULE: json.dump( RUNS, open( f'{OUT}/hwy-runs.json', 'w' ), separators = ( ',', ':' ) )
	print( nl, 'line pieces,', len( packs ), 'packs,', round( tot / 1e6, 1 ), 'MB' )

def debug( final, quads, arrows = () ):
	PXN = 2000; S = S_; x0, y1 = E_ - S / 2, N_ + S / 2; m = S / PXN
	im = np.zeros( ( PXN, PXN, 3 ), np.uint8 )
	for ek in range( int( x0 // 1000 ), int( ( x0 + S ) // 1000 ) + 1 ):
		for nk in range( int( ( y1 - S ) // 1000 ), int( y1 // 1000 ) + 1 ):
			f = f'{OF}/{nk - 6000}{ek}.tif'
			if not os.path.exists( f ): continue
			src = cv2.imread( f ); mx = np.float32( [ [ m / 0.1, 0, ( x0 - ek * 1000 ) / 0.1 ], [ 0, m / 0.1, ( nk * 1000 + 1000 - y1 ) / 0.1 ] ] )
			w = cv2.warpAffine( src, mx, ( PXN, PXN ), flags = cv2.WARP_INVERSE_MAP | cv2.INTER_AREA ); mk = w.sum( 2 ) > 0; im[ mk ] = w[ mk ]
	plain = im.copy()
	toP = lambda q: np.round( np.stack( [ ( q[ :, 0 ] + C.OE - x0 ) / m, ( y1 - ( C.ON - q[ :, 1 ] ) ) / m ], 1 ) * 8 ).astype( np.int32 )
	game = np.full( ( PXN, PXN, 3 ), ( 62, 60, 58 ), np.uint8 )
	for l in final:
		pts = l[ 'pts' ]; d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( pts, axis = 0 ), axis = 1 ) ) ]
		segs = [ ( 0, d[ -1 ] ) ]
		if l[ 'on' ]:
			segs = []; s = -( l[ 'ph' ] % l[ 'per' ] )
			while s < d[ -1 ]:
				if s + l[ 'on' ] > 0: segs.append( ( max( 0, s ), min( d[ -1 ], s + l[ 'on' ] ) ) )
				s += l[ 'per' ]
		col = ( 0, 0, 255 ) if not l[ 'src' ] else ( 255, 160, 0 )
		for a, b in segs:
			ss = np.unique( np.r_[ a, d[ ( d > a ) & ( d < b ) ], b ] ); sp = np.stack( [ np.interp( ss, d, pts[ :, 0 ] ), np.interp( ss, d, pts[ :, 1 ] ) ], 1 )
			for off in ( ( -0.11, 0.11 ) if l[ 'dbl' ] else ( 0, ) ):
				tg = np.gradient( sp, axis = 0 ) if len( sp ) > 1 else np.zeros_like( sp ); tg /= np.linalg.norm( tg, axis = 1 )[ :, None ] + 1e-12
				pp = sp + np.stack( [ tg[ :, 1 ], -tg[ :, 0 ] ], 1 ) * off
				cv2.polylines( im, [ toP( pp ) ], False, col, 2, cv2.LINE_AA, 3 )
				cv2.polylines( game, [ toP( pp ) ], False, ( 240, 240, 240 ), max( 1, int( round( l[ 'w' ] / m ) ) ), cv2.LINE_AA, 3 )
	for qd in quads:
		cv2.polylines( im, [ toP( qd ) ], True, ( 0, 255, 0 ), 1, cv2.LINE_AA, 3 ); cv2.fillPoly( game, [ toP( qd ) ], ( 240, 240, 240 ), cv2.LINE_AA, 3 )
	for key, q, yaw, mm in arrows:
		f = np.array( [ math.sin( yaw ), math.cos( yaw ) ] ); a = q - f * 2.2; b = q + f * 2.4
		cv2.arrowedLine( im, tuple( toP( a[ None ] )[ 0 ] ), tuple( toP( b[ None ] )[ 0 ] ), ( 255, 0, 255 ), 2, cv2.LINE_AA, 3, 0.3 )
		cv2.arrowedLine( game, tuple( toP( a[ None ] )[ 0 ] ), tuple( toP( b[ None ] )[ 0 ] ), ( 240, 240, 240 ), 2, cv2.LINE_AA, 3, 0.3 )
	cv2.imwrite( DEBUG, np.hstack( [ im, plain ] ), [ cv2.IMWRITE_JPEG_QUALITY, 88 ] )
	cv2.imwrite( DEBUG.replace( '.jpg', '-g.jpg' ), np.hstack( [ game, plain ] ), [ cv2.IMWRITE_JPEG_QUALITY, 88 ] )

if __name__ == '__main__':
	final, quads, arrows = main()
	if DEBUG: debug( final, quads, arrows )
	else: write( final, quads, arrows )
