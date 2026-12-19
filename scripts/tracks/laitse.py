# LaitseRallyPark (Hingu küla, Saue vald; Ääsmäe - Haapsalu mnt): its two tracks as they lie -> src/laitse-ring-data.json, src/laitse-rx-data.json
#   python3 scripts/tracks/laitse.py [overlay.jpg]        needs numpy, scipy, opencv, rasterio, pyproj; fetches OSM, the photo and the 1 m surface model
# - `laitse-ring`: the competition kart track south of the pits (OSM way 330183887, the loop OSM draws: 1 058 m; the park gives 1 364 m for
#   the longest of its layouts, which OSM does not have as one way).
# - `laitse-rx`: the twin track north of the pits (way 236513270 + the viaduct 236513269): 2.3 km, both lanes once, under the viaduct and
#   over it. Half asphalt, half gravel and milled asphalt (the park: 1 170 m / 1 130 m): read off the photo's colour.
# The middle lines are OpenStreetMap's (checked on the orthophoto). There is no base map polygon out here and no 10 cm photo on this sheet,
# so the edges are read off the 25 cm orthophoto tiles: out along the normal from the middle until the grass begins.
# Everything after that is Õismäe's recipe (scripts/tracks/oismae-kart.py): the least-curvature racing line, kerbs where that line touches
# an edge (asphalt only), tyres outside the corners, a gate on the straightest place every 60..110 m.
import json, os, subprocess, sys, io, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
import numpy as np, cv2, rasterio
from scipy.ndimage import gaussian_filter1d, median_filter, minimum_filter1d
from scipy.optimize import lsq_linear
import scipy.sparse as sp
from pyproj import Transformer
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
CACHE = os.path.join( ROOT, '.cache', 'laitse' ); os.makedirs( CACHE, exist_ok = True )
OE, ON = 542000, 6589000
T3301 = Transformer.from_crs( 4326, 3301, always_xy = True )

# ---- OpenStreetMap: the ways by id ----
def ways( ids ):
	f = CACHE + '/osm.json'
	if not os.path.exists( f ):
		q = '[out:json];way(id:%s);out geom;' % ','.join( map( str, ids ) )
		subprocess.run( [ 'curl', '-s', '-m', '120', '-o', f, '--data-urlencode', 'data=' + q, 'https://overpass.openstreetmap.fr/api/interpreter' ], check = True )
	return { e[ 'id' ]: np.array( [ T3301.transform( p[ 'lon' ], p[ 'lat' ] ) for p in e[ 'geometry' ] ] ) for e in json.load( open( f ) )[ 'elements' ] }
W = ways( [ 330183887, 236513270, 236513269 ] )

# ---- the photo: Maa- ja Ruumiamet's orthophoto tiles, level 14 (62.5 m a tile, 0.244 m a pixel) ----
BE0, BN0, BE1, BN1 = 520150, 6558990, 521250, 6560050; TM = 62.5; S = 256 / TM
def photo():
	f = CACHE + '/photo.png'
	if os.path.exists( f ): return cv2.imread( f )
	x0, x1, y0, y1 = int( ( BE0 - 40500 ) // TM ), int( ( BE1 - 40500 ) // TM ), int( ( BN0 - 5993000 ) // TM ), int( ( BN1 - 5993000 ) // TM )
	mo = np.zeros( ( ( y1 - y0 + 1 ) * 256, ( x1 - x0 + 1 ) * 256, 3 ), np.uint8 )
	def put( a ):
		x, y = a
		for k in range( 3 ):
			try:
				b = urllib.request.urlopen( urllib.request.Request( 'https://tiles.maaamet.ee/tm/tms/1.0.0/foto@LEST/14/%d/%d.jpg' % ( x, y ), headers = { 'User-Agent': 'tallinn-racing-build/1.0' } ), timeout = 40 ).read()
				mo[ ( y1 - y ) * 256 : ( y1 - y + 1 ) * 256, ( x - x0 ) * 256 : ( x - x0 + 1 ) * 256 ] = cv2.imdecode( np.frombuffer( b, np.uint8 ), 1 ); return
			except Exception: pass
		raise SystemExit( 'photo tile %d %d did not come' % ( x, y ) )
	with ThreadPoolExecutor( 8 ) as ex: list( ex.map( put, [ ( x, y ) for x in range( x0, x1 + 1 ) for y in range( y0, y1 + 1 ) ] ) )
	json.dump( [ 40500 + x0 * TM, 5993000 + ( y1 + 1 ) * TM ], open( CACHE + '/photo.json', 'w' ) ); cv2.imwrite( f, mo ); return mo
IMG = photo(); PE0, PN1 = json.load( open( CACHE + '/photo.json' ) )
HSV = cv2.cvtColor( cv2.GaussianBlur( IMG, ( 0, 0 ), 1.2 ), cv2.COLOR_BGR2HSV ).astype( np.float32 )
def px( Q ): Q = np.atleast_2d( Q ); return np.c_[ ( Q[ :, 0 ] - PE0 ) * S, ( PN1 - Q[ :, 1 ] ) * S ]
def at( Q ): p = np.round( px( Q ) ).astype( int ); return HSV[ np.clip( p[ :, 1 ], 0, HSV.shape[ 0 ] - 1 ), np.clip( p[ :, 0 ], 0, HSV.shape[ 1 ] - 1 ) ]
KU = 75 # metres of the deck leg either side of the crossing that take their height off the surface model
def green( c ): return c[ :, 1 ] > 88 # grass, bushes, trees: clearly coloured (in this July photo the grass is yellow-green, saturation 100..150; asphalt and gravel stay under 85)

# ---- the 1 m surface model (the viaduct's deck is on it; the 5 m terrain of the game smears the embankment into the cutting) ----
SHEETS = {}
def dsm( Q ):
	out = []
	for e, n in np.atleast_2d( Q ):
		s = '%d%d' % ( int( n // 1000 ) - 6000, int( e // 1000 ) ); f = '%s/%s_dsm.tif' % ( CACHE, s )
		if not os.path.exists( f ): subprocess.run( [ 'curl', '-s', '-m', '300', '-A', 'Mozilla/5.0', '-o', f, 'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut=%s&andmetyyp=ndsm_abs_1m_geotiff&dl=1&f=%s_dsm_1m.tif&page_id=614' % ( s, s ) ], check = True )
		if f not in SHEETS: SHEETS[ f ] = rasterio.open( f ).read( 1 )
		out.append( float( SHEETS[ f ][ min( 999, int( ( int( n // 1000 ) + 1 ) * 1000 - n ) ), min( 999, int( e - int( e // 1000 ) * 1000 ) ) ] ) )
	return np.array( out )

def resample( P, step ):
	Q = np.vstack( [ P, P[ :1 ] ] ); s = np.r_[ 0, np.cumsum( np.hypot( *np.diff( Q, axis = 0 ).T ) ) ]; n = int( round( s[ -1 ] / step ) ); t = np.arange( n ) * s[ -1 ] / n
	return np.c_[ np.interp( t, s, Q[ :, 0 ] ), np.interp( t, s, Q[ :, 1 ] ) ], s[ -1 ]
def curv( Q, k = 3 ): a, b_, c_ = np.roll( Q, k, 0 ), Q, np.roll( Q, -k, 0 ); u, v = b_ - a, c_ - b_; return np.arctan2( u[ :, 0 ] * v[ :, 1 ] - u[ :, 1 ] * v[ :, 0 ], ( u * v ).sum( 1 ) ) / ( ( np.hypot( *u.T ) + np.hypot( *v.T ) ) / 2 )

def build( name, ring, hmin, hmax, start = None, viaduct = None, mixed = False, reverse = False ):
	P, _ = resample( ring[ ::-1 ] if reverse else ring, 0.5 ); P = gaussian_filter1d( P, 5, axis = 0, mode = 'wrap' ); P, L = resample( P, 1 ); n = len( P ); step = L / n
	kc = curv( P )
	if start is None: # the middle of the straightest 90 m
		t = np.array( [ np.abs( np.take( kc, range( i - 45, i + 46 ), mode = 'wrap' ) ).max() for i in range( n ) ] ); s0 = int( np.argmin( t ) )
	else: s0 = int( np.argmin( np.hypot( *( P - start ).T ) ) )
	P = np.roll( P, -s0, axis = 0 ); kc = np.roll( kc, -s0 )
	T = np.roll( P, -2, axis = 0 ) - np.roll( P, 2, axis = 0 ); T /= np.hypot( *T.T )[ :, None ]; Nl = np.c_[ -T[ :, 1 ], T[ :, 0 ] ]
	# the viaduct: the points on its deck and its ramps (`up`), and where the lap passes under it
	up = np.zeros( n, bool ); under = np.zeros( n, bool ); bi = None
	if viaduct is not None:
		c = viaduct.mean( 0 ); d = np.hypot( *( P - c ).T ); near = np.where( d < 9 )[ 0 ]
		# two legs meet here: the one that runs along the viaduct's own direction is the deck
		bd = viaduct[ -1 ] - viaduct[ 0 ]; bd /= np.hypot( *bd ); al = np.abs( T[ near ] @ bd ); deck = near[ al > 0.8 ]; low = near[ al <= 0.8 ]
		bi = int( deck[ np.argmin( d[ deck ] ) ] ); li = int( low[ np.argmin( d[ low ] ) ] )
		for k in range( -40, 41 ): under[ ( li + k ) % n ] = True
		for k in range( -KU, KU + 1 ): up[ ( bi + k ) % n ] = True # (the deck leg: all of both ramps, they stand on an embankment the 5 m terrain smears)
	# ---- edges off the photo: the first 1.5 m of grass along the normal ends the track ----
	def reach( side ):
		o = np.zeros( n ); R = np.arange( 0.5, hmax + 2.01, 0.25 )
		for i in range( n ):
			g = green( at( P[ i ] + side * Nl[ i ] * R[ :, None ] ) ).astype( np.float32 ); run = np.convolve( g, np.ones( 6 ), 'valid' ) >= 5
			o[ i ] = R[ np.argmax( run ) ] if run.any() else hmax
		return o
	H = {}
	for side in ( 1, -1 ):
		h = reach( side ); h[ up | under ] = np.median( h[ ~( up | under ) ] ) if ( up | under ).any() else h[ up | under ] # (the deck's shadow and the embankment's grass tell nothing)
		# the deck and its ramps: as wide as the embankment's top in the 1 m surface model (out to where it has dropped 0.35 m under the middle).
		# With the lap's median width (13 m) the ribbon hung over the embankment's sides: 4 m off the middle the blend from terrain to deck
		# was a 10 % ramp with a crest, a car left the ground at 64 km/h (kart-drive.py, 19 Dec 2026)
		R = np.arange( 1.0, 8.01, 0.25 )
		for i in np.where( up )[ 0 ]:
			zc = dsm( P[ i ] )[ 0 ]; zs = dsm( P[ i ] + side * Nl[ i ] * R[ :, None ] ); low = zs < zc - 0.35
			h[ i ] = float( np.clip( ( R[ np.argmax( low ) ] if low.any() else 8 ) - 0.6, 2.5, 6 ) )
		h = gaussian_filter1d( median_filter( h, 9, mode = 'wrap' ), 3, mode = 'wrap' ); h = np.clip( h, hmin, hmax )
		k = gaussian_filter1d( kc, 1.5, mode = 'wrap' ) * side; H[ side ] = np.minimum( h, 0.93 / np.maximum( k, 1e-3 ) ) # no fold inside a bend
	HL, HR = H[ 1 ], H[ -1 ]
	# ---- surface: asphalt is grey and dark, gravel and milled asphalt pale and a little yellow ----
	sf = np.ones( n, int )
	if mixed:
		c = np.array( [ np.median( at( P[ i ] + Nl[ i ] * np.linspace( -HR[ i ] * 0.6, HL[ i ] * 0.6, 9 )[ :, None ] ), axis = 0 ) for i in range( n ) ] )
		pale = gaussian_filter1d( ( c[ :, 1 ] > 40 ).astype( float ), 6, mode = 'wrap' ) > 0.5 # grey and white (saturation 15..35) is asphalt, yellowish and brown gravel
		sf[ pale ] = 3; sf[ up | under ] = 1 # (the viaduct and the road under it: asphalt)
	# ---- the racing line ----
	off = np.zeros( n ); I = np.arange( n )
	for it in range( 12 ):
		R = P + Nl * off[ :, None ]; u = np.roll( R, -1, 0 ) - np.roll( R, 1, 0 ); ds = np.hypot( *u.T ) / 2; t = u / ( 2 * ds )[ :, None ]; m = np.c_[ -t[ :, 1 ], t[ :, 0 ] ]
		J = sp.lil_matrix( ( n, n ) )
		for k, c_ in ( ( -1, 1 ), ( 0, -2 ), ( 1, 1 ) ): j = ( I + k ) % n; J[ I, j ] = c_ * ( Nl[ j ] * m ).sum( 1 ) / ds ** 1.5
		r0 = ( ( np.roll( P, 1, 0 ) - 2 * P + np.roll( P, -1, 0 ) ) * m ).sum( 1 ) / ds ** 1.5
		MG = np.where( up, 2.4, 0.95 ) # the line keeps 2.4 m off the edge on the viaduct and its ramps: beside them is the embankment's side, not a run-off
		sol = lsq_linear( sp.vstack( [ J.tocsr(), 0.004 * sp.eye( n ) ] ).tocsr(), np.r_[ -r0, 0.004 * off ], lsq_solver = 'lsmr', bounds = ( -np.maximum( HR - MG, 0.05 ), np.maximum( HL - MG, 0.05 ) ) ).x
		off += ( sol - off ) * 0.6
	off = gaussian_filter1d( off, 1, mode = 'wrap' ); R = P + Nl * off[ :, None ]; kr = curv( R )
	# ---- corners ----
	hot = np.abs( gaussian_filter1d( kc, 2, mode = 'wrap' ) ) > 1 / 60; sg = np.sign( kc ); runs = []; z = int( np.argmin( hot ) )
	for q in range( n ):
		i = ( z + q ) % n
		if not hot[ i ]: continue
		if runs and ( i - runs[ -1 ][ 1 ] ) % n <= 4 and sg[ i ] == sg[ runs[ -1 ][ 0 ] ]: runs[ -1 ][ 1 ] = i
		else: runs.append( [ i, i ] )
	C = []
	for a, e in runs:
		ii = [ ( a + k ) % n for k in range( ( e - a ) % n + 1 ) ]; turn = np.degrees( kc[ ii ].sum() * step )
		if abs( turn ) >= 25: C.append( dict( a = a, m = len( ii ), dir = int( np.sign( turn ) ), turn = round( abs( turn ) ), r = round( 1 / np.abs( kc[ ii ] ).max(), 1 ) ) )
	C.sort( key = lambda c: c[ 'a' ] )
	# ---- kerbs: where the racing line runs along an edge, on asphalt, never on the viaduct ----
	K = []; near = np.array( [ np.abs( np.take( kr, range( i - 12, i + 13 ), mode = 'wrap' ) ).max() for i in range( n ) ] ) > 1 / 60
	for side in ( 1, -1 ):
		t = ( H[ side ] - side * off < 1.3 ) & near; t = np.array( [ t[ np.arange( i - 2, i + 3 ) % n ].any() for i in range( n ) ] ) & ( sf == 1 ) & ~up & ~under
		if t.all() or not t.any(): continue
		z = int( np.argmin( t ) ); cur = None
		for q in range( n + 1 ):
			i = ( z + q ) % n
			if q < n and t[ i ]: cur = cur or [ i, 0 ]; cur[ 1 ] += 1
			elif cur:
				if cur[ 1 ] >= 7: mid = np.arange( cur[ 0 ], cur[ 0 ] + cur[ 1 ] ) % n; K.append( dict( a = cur[ 0 ], m = cur[ 1 ], side = side, apex = int( np.sign( kr[ mid ].sum() ) == side ) ) )
				cur = None
	# ---- tyres outside the corners: 2.4 m off the edge, never on asphalt of any kind (the photo), never near the viaduct ----
	TY = []
	for c in C:
		row = []
		for q in np.arange( c[ 'm' ] * 0.2, c[ 'm' ] + 4, 0.1 ):
			i = ( c[ 'a' ] + q ) % n; j = int( i ); f = i - j; k = ( j + 1 ) % n
			if up[ j ] or under[ j ]: continue
			p = P[ j ] * ( 1 - f ) + P[ k ] * f; nn = Nl[ j ] * ( 1 - f ) + Nl[ k ] * f; h_ = H[ -c[ 'dir' ] ]; w = h_[ j ] * ( 1 - f ) + h_[ k ] * f
			e = p - c[ 'dir' ] * nn * ( w + 2.4 )
			if not green( at( np.array( [ e, e + [ 0.7, 0 ], e - [ 0.7, 0 ], e + [ 0, 0.7 ], e - [ 0, 0.7 ] ] ) ) ).all(): continue
			dd = np.hypot( *( P - e ).T ); far = np.abs( ( np.arange( n ) - j + n // 2 ) % n - n // 2 ) > 25
			if ( dd[ far ] < np.maximum( HL, HR )[ far ] + 2.0 ).any(): continue # another leg
			if row and np.hypot( *( e - row[ -1 ] ) ) < 0.72: continue
			row.append( e )
		if len( row ) >= 6: TY.append( row )
	# ---- gates ----
	turn = np.array( [ np.abs( np.take( kc, range( i - 8, i + 9 ), mode = 'wrap' ) ).max() for i in range( n ) ] ); G = [ 0 ]
	while n - G[ -1 ] > 105:
		w = np.arange( G[ -1 ] + 45, min( G[ -1 ] + 105, n - 40 ) ); w = w[ ~up[ w ] & ~under[ w ] ] if ( ~up[ w ] & ~under[ w ] ).any() else w
		G.append( int( w[ np.argmin( turn[ w ] + 0.0002 * np.abs( w - G[ -1 ] - 75 ) ) ] ) )
	wv = lambda e: [ round( float( e[ 0 ] ) - OE, 2 ), round( ON - float( e[ 1 ] ), 2 ) ]
	v = np.clip( gaussian_filter1d( np.abs( kr ), 4, mode = 'wrap' ) * 14, 0.25, 0.95 )
	D = dict( len = round( L, 1 ), P = [ wv( p ) for p in P ], hl = [ round( float( x ), 2 ) for x in HL ], hr = [ round( float( x ), 2 ) for x in HR ], line = [ wv( r ) + [ round( float( a ), 2 ) ] for r, a in zip( R, v ) ],
		corners = C, kerbs = K, tyres = [ [ wv( e ) for e in r ] for r in TY ], gates = G )
	if mixed: D[ 'sf' ] = [ int( x ) for x in sf ]
	if viaduct is not None:
		# heights of the two legs at the crossing, off the surface model: the deck as it is; the road below with the deck taken out of it
		z = dsm( P ); zu = gaussian_filter1d( z, 2, mode = 'wrap' )
		zl = z.copy(); ii = np.where( under )[ 0 ]; lo = minimum_filter1d( z[ ii ], 25 ); bad = z[ ii ] > lo + 1.2; zl[ ii[ bad ] ] = np.interp( np.where( bad )[ 0 ], np.where( ~bad )[ 0 ], z[ ii ][ ~bad ] ); zl = gaussian_filter1d( zl, 2, mode = 'wrap' )
		yo = []
		for k in range( -40, 41 ):
			w = round( float( np.clip( ( 40 - abs( k ) ) / 14, 0, 1 ) ), 2 ) # the map's own terrain takes over again 26..40 m out
			yo.append( [ ( li + k ) % n, round( float( zl[ ( li + k ) % n ] ), 2 ), w ] )
		for k in range( -KU, KU + 1 ):
			w = round( float( np.clip( ( KU - abs( k ) ) / 20, 0, 1 ) ), 2 )
			yo.append( [ ( bi + k ) % n, round( float( zu[ ( bi + k ) % n ] ), 2 ), w ] )
		span = [ k for k in range( -14, 15 ) if zu[ ( bi + k ) % n ] - np.interp( 0, [ 0 ], [ zl[ li ] ] ) > 3.5 and np.hypot( *( P[ ( bi + k ) % n ] - P[ li ] ) ) < HL[ li ] + HR[ li ] + 2 ]
		D[ 'yo' ] = yo; D[ 'up' ] = [ ( bi - KU ) % n, 2 * KU + 1 ]; D[ 'bridge' ] = dict( a = ( bi + min( span ) ) % n, m = len( span ), under = li, clear = round( float( zu[ bi ] - zl[ li ] ), 2 ) )
		# the terrain's nodes (5 m) in the road under the deck: down to the road, so the cutting is open (public/terrain-crisp.json, world.js `loadCrisp`)
		cut = {}
		for k in range( -40, 41 ): # (as far and as much as the road's own height is the data's: with less, the 5 m terrain stood as wedges of grass on the asphalt at the window's ends)
			i = ( li + k ) % n; w = float( np.clip( ( 40 - abs( k ) ) / 14, 0, 1 ) )
			for o in np.arange( -HR[ i ] - 5.0, HL[ i ] + 5.1, 1.0 ):
				e, nn = P[ i ] + Nl[ i ] * o; gx, gy = round( ( e - 526000 ) / 5 ), round( ( nn - 6570000 ) / 5 ); cut.setdefault( ( int( gx ), int( gy ) ), [] ).append( ( zl[ i ] - 0.12, w ) )
		D[ '_cut' ] = [ [ gx, gy, round( float( min( h for h, _ in v ) ), 2 ), round( float( max( w for _, w in v ) ), 2 ) ] for ( gx, gy ), v in cut.items() ]
	json.dump( { k: v for k, v in D.items() if k[ 0 ] != '_' }, open( os.path.join( ROOT, 'src', name + '-data.json' ), 'w' ), separators = ( ',', ':' ), default = int )
	print( '%s: %.1f m, width %.1f..%.1f (mean %.1f), corners %d, kerbs %d, tyre rows %d (%d tyres), gates %d%s' % ( name, L, ( HL + HR ).min(), ( HL + HR ).max(), ( HL + HR ).mean(), len( C ), len( K ), len( TY ), sum( len( r ) for r in TY ), len( G ),
		', gravel %d m of %d' % ( ( sf == 3 ).sum(), n ) if mixed else '' ), D.get( 'bridge', '' ) )
	return dict( P = P, Nl = Nl, H = H, R = R, K = K, TY = TY, G = G, C = C, sf = sf, D = D )

ring = build( 'laitse-ring', W[ 330183887 ][ : -1 ], 3.5, 5.0 ) # (the park: 8 m wide, 10 m on the start straight)
tw = W[ 236513270 ]; via = W[ 236513269 ]
rx = build( 'laitse-rx', np.vstack( [ tw, via[ 1 : -1 ] ] ) if len( via ) > 2 else tw, 3.2, 7.0, viaduct = via, mixed = True, start = np.array( [ 520856, 6559583 ] ) ) # the line: on the straight along the pit building and the stand # (the park: 8..18 m wide)

# ---- the cutting under the viaduct into public/terrain-crisp.json: [ node, height dm, smooth height dm ] per tile, eased in at its ends ----
def game_h( gx, gy ): # the terrain the game has there (dm), from the live tiles when they are here
	tx, ty = gx // 400, gy // 400; f = os.path.join( ROOT, 'public', 'city', 'h_%d_%d.bin' % ( tx, ty ) )
	return None if not os.path.exists( f ) else float( np.fromfile( f, np.int16 ).reshape( 401, 401 )[ gy - ty * 400, gx - tx * 400 ] )
cf = os.path.join( ROOT, 'public', 'terrain-crisp.json' ); CR = json.load( open( cf ) ); MARK = 'laitse'
add = {}
for gx, gy, h, w in rx[ 'D' ][ '_cut' ]:
	g = game_h( gx, gy )
	if g is None: raise SystemExit( 'public/city is not here: node scripts/fetch-city.mjs' )
	t = h * 10 * w + g * ( 1 - w )
	if t > g - 1: continue # only down
	for tx, ty, ix, iy in { ( gx // 400, gy // 400, gx % 400, gy % 400 ) } | ( { ( gx // 400 - 1, gy // 400, 400, gy % 400 ) } if gx % 400 == 0 else set() ) | ( { ( gx // 400, gy // 400 - 1, gx % 400, 400 ) } if gy % 400 == 0 else set() ):
		add.setdefault( '%d_%d' % ( tx, ty ), [] ).extend( [ iy * 401 + ix, int( round( t ) ), round( t, 1 ) ] )
side = json.load( open( CACHE + '/crisp-own.json' ) ) if os.path.exists( CACHE + '/crisp-own.json' ) else {}
for k, old in side.items(): # take out what an earlier run of this script put in
	have = CR.get( k, [] ); drop = set( old[ ::3 ] ); CR[ k ] = [ v for i in range( 0, len( have ), 3 ) if have[ i ] not in drop for v in have[ i : i + 3 ] ]
	if not CR[ k ]: del CR[ k ]
for k, v in add.items(): CR[ k ] = CR.get( k, [] ) + v
json.dump( CR, open( cf, 'w' ), separators = ( ',', ':' ) ); json.dump( add, open( CACHE + '/crisp-own.json', 'w' ) )
print( 'terrain nodes lowered under the viaduct:', sum( len( v ) // 3 for v in add.values() ), 'in tiles', list( add ) )

if len( sys.argv ) > 1:
	im = IMG.copy(); x = lambda Q: np.round( px( np.array( Q ) ) ).astype( np.int32 )
	for t in ( ring, rx ):
		P, Nl, H = t[ 'P' ], t[ 'Nl' ], t[ 'H' ]; n = len( P )
		for sd in ( 1, -1 ): cv2.polylines( im, [ x( P + sd * Nl * H[ sd ][ :, None ] ) ], True, ( 0, 255, 255 ), 1, cv2.LINE_AA )
		for i in range( n - 1 ):
			if t[ 'sf' ][ i ] == 3: cv2.line( im, tuple( map( int, x( P[ i ] )[ 0 ] ) ), tuple( map( int, x( P[ i + 1 ] )[ 0 ] ) ), ( 0, 140, 255 ), 2 )
		cv2.polylines( im, [ x( t[ 'R' ] ) ], True, ( 255, 160, 0 ), 1, cv2.LINE_AA )
		for k in t[ 'K' ]: ii = np.arange( k[ 'a' ], k[ 'a' ] + k[ 'm' ] ) % n; cv2.polylines( im, [ x( P[ ii ] + k[ 'side' ] * Nl[ ii ] * ( H[ k[ 'side' ] ][ ii ] + 0.5 )[ :, None ] ) ], False, ( 0, 0, 255 ) if k[ 'apex' ] else ( 255, 0, 255 ), 4 )
		for r in t[ 'TY' ]:
			for e in r: cv2.circle( im, tuple( map( int, x( e )[ 0 ] ) ), 2, ( 255, 255, 255 ), -1 )
		for j, g in enumerate( t[ 'G' ] ): cv2.polylines( im, [ x( [ P[ g ] - Nl[ g ] * 6, P[ g ] + Nl[ g ] * 6 ] ) ], False, ( 0, 255, 0 ) if j else ( 255, 255, 255 ), 3 )
		for i, c in enumerate( t[ 'C' ] ): cv2.putText( im, 'T%d' % ( i + 1 ), tuple( map( int, x( P[ ( c[ 'a' ] + c[ 'm' ] // 2 ) % n ] + Nl[ ( c[ 'a' ] + c[ 'm' ] // 2 ) % n ] * 9 * c[ 'dir' ] )[ 0 ] ) ), 0, 0.6, ( 255, 255, 255 ), 2 )
	a, b = x( [ [ 520270, 6559920 ] ] )[ 0 ], x( [ [ 521100, 6559110 ] ] )[ 0 ]; cv2.imwrite( sys.argv[ 1 ], im[ a[ 1 ] : b[ 1 ], a[ 0 ] : b[ 0 ] ], [ cv2.IMWRITE_JPEG_QUALITY, 88 ] )
