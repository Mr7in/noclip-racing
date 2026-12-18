# Football pitches measured off the orthophoto (19 Dec 2026). For every OSM pitch (leisure=pitch, sport soccer / five-a-side / futsal)
# the painted rectangle is looked for on the 12.5 cm photo (Maa- ja Ruumiamet WMS): white paint = brighter than its 1.5 m surroundings
# and nearly grey; the pitch's axis is turned +-4 deg until the paint piles up into the sharpest lines, the outermost long lines
# across are the touchlines, along the goal lines. Where no rectangle is found the OSM outline's own rectangle is used, 5 % in.
#   python3 scripts/football/osm.py Tallinn.osm.gz pitches.json         (the outlines)
#   python3 scripts/football/measure.py pitches.json CACHE_DIR [sheet folder]   -> src/football-data.json
import sys, os, json, math, subprocess
import numpy as np
from PIL import Image
import cv2
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
PX = 0.125

def photo( cache, pid, x0, z0, x1, z1 ):
	f = f'{cache}/p{pid}.jpg'
	E0, E1, N0, N1 = x0 + 542000, x1 + 542000, 6589000 - z1, 6589000 - z0
	w, h = int( round( ( E1 - E0 ) / PX ) ), int( round( ( N1 - N0 ) / PX ) )
	for a in range( 3 ):
		if os.path.exists( f ) and os.path.getsize( f ) > 3000: break
		subprocess.run( [ 'curl', '-s', '-m', '90', '-o', f, 'https://kaart.maaamet.ee/wms/fotokaart?service=WMS&version=1.1.1&request=GetMap&layers=EESTIFOTO&styles=&srs=EPSG:3301&bbox=%f,%f,%f,%f&width=%d&height=%d&format=image/jpeg' % ( E0, N0, E1, N1, w, h ) ] )
	try: return np.array( Image.open( f ).convert( 'RGB' ) )
	except Exception: return None

def paint( im ):
	# white on green: brighter than the 1.6 m round it by 10 %+ (so a line in a stand's shadow still counts), nearly grey, and the
	# surroundings green (a white roof, a kerb or a car park line beside the pitch is not pitch paint)
	f = im.astype( np.float32 ); v = f.max( 2 ); sat = v - f.min( 2 )
	bg = cv2.blur( f, ( 13, 13 ) ); bv = bg.max( 2 )
	green = ( bg[ ..., 1 ] > bg[ ..., 0 ] + 3 ) & ( bg[ ..., 1 ] > bg[ ..., 2 ] + 6 )
	return ( v - bv > np.maximum( 7, 0.1 * bv ) ) & ( sat < 0.45 * v + 12 ) & green

def peaks( h, need ):
	out = []
	for i in range( 1, len( h ) - 1 ):
		s = h[ i - 1 ] + h[ i ] + h[ i + 1 ]
		if s >= need and h[ i ] >= h[ i - 1 ] and h[ i ] >= h[ i + 1 ]: out.append( ( i, s ) )
	return out

def measure( P, im, x0, z0 ):
	m = paint( im )
	ys, xs = np.nonzero( m )
	if len( xs ) < 200: return None
	X = x0 + ( xs + 0.5 ) * PX - P[ 'x' ]; Z = z0 + ( ys + 0.5 ) * PX - P[ 'z' ]
	L0, W0 = P[ 'l' ], P[ 'w' ]
	B = 0.15
	best = None
	for da in np.arange( - 4, 4.01, 0.2 ):
		a = P[ 'a' ] + math.radians( da ); ux, uz = math.cos( a ), math.sin( a )
		s = X * ux + Z * uz; v = - X * uz + Z * ux
		k = ( np.abs( s ) < L0 / 2 + 3 ) & ( np.abs( v ) < W0 / 2 + 3 )
		hv = np.bincount( ( ( v[ k ] + W0 / 2 + 3 ) / B ).astype( int ), minlength = int( ( W0 + 6 ) / B ) + 2 )
		hs = np.bincount( ( ( s[ k ] + L0 / 2 + 3 ) / B ).astype( int ), minlength = int( ( L0 + 6 ) / B ) + 2 )
		sc = float( np.sort( hv )[ - 4 : ].sum() ) + float( np.sort( hs )[ - 6 : ].sum() )
		if best is None or sc > best[ 0 ]: best = ( sc, a, hv, hs )
	_, a, hv, hs = best
	# touchlines: the two strongest lines across, at least half the outline's width apart
	pv = sorted( peaks( hv, 0.3 * L0 / PX ), key = lambda p: - p[ 1 ] )
	if len( pv ) < 2: return None
	t0 = pv[ 0 ]; t1 = next( ( p for p in pv[ 1: ] if abs( p[ 0 ] - t0[ 0 ] ) * B > 0.5 * W0 ), None )
	if not t1 or t1[ 1 ] < 0.35 * t0[ 1 ]: return None
	v0, v1 = sorted( ( t0[ 0 ] * B - W0 / 2 - 3 + B / 2, t1[ 0 ] * B - W0 / 2 - 3 + B / 2 ) )
	W = v1 - v0
	# lines along: only the ones that run the full width (a penalty area's line is 60 % of it): the paint a metre of touchline
	# holds, times 85 % of the width. Three of them = goal line, halfway, goal line; two = the goal lines, or a goal line and the
	# halfway line when they are under 1.2 widths apart (the other goal line in a stand's shadow): mirrored then
	dens = min( t0[ 1 ], t1[ 1 ] ) / L0
	ps = [ p[ 0 ] * B - L0 / 2 - 3 + B / 2 for p in peaks( hs, 0.85 * dens * W ) ]
	ps = [ p for i, p in enumerate( ps ) if i == 0 or p - ps[ i - 1 ] > 1.5 ]
	if len( ps ) < 2: return None
	s0, s1 = ps[ 0 ], ps[ - 1 ]
	if len( ps ) == 2 and s1 - s0 < 1.2 * W:
		if abs( s0 ) > abs( s1 ): s1 = s1 + ( s1 - s0 )
		else: s0 = s0 - ( s1 - s0 )
	L = s1 - s0
	if W < 0.5 * W0 or L < 0.55 * L0 or L > L0 + 4 or L < W * 1.15 or L > W * 2.6: return None
	ux, uz = math.cos( a ), math.sin( a ); cs, cv = ( s0 + s1 ) / 2, ( v0 + v1 ) / 2
	return dict( x = P[ 'x' ] + cs * ux - cv * uz, z = P[ 'z' ] + cs * uz + cv * ux, a = a, l = L, w = W )

if __name__ == '__main__':
	src = json.load( open( sys.argv[ 1 ] ) ); cache = sys.argv[ 2 ]; os.makedirs( cache, exist_ok = True )
	sheet = sys.argv[ 3 ] if len( sys.argv ) > 3 else None
	if sheet: os.makedirs( sheet, exist_ok = True )
	out = []; nm = 0
	for P in src:
		R = math.hypot( P[ 'l' ], P[ 'w' ] ) / 2 + 6
		x0, z0 = math.floor( P[ 'x' ] - R ), math.floor( P[ 'z' ] - R ); x1, z1 = x0 + 2 * math.ceil( R ), z0 + 2 * math.ceil( R )
		im = photo( cache, P[ 'id' ], x0, z0, x1, z1 )
		M = measure( P, im, x0, z0 ) if im is not None else None
		if M: nm += 1
		Q = M or dict( x = P[ 'x' ], z = P[ 'z' ], a = P[ 'a' ], l = P[ 'l' ] * 0.95, w = P[ 'w' ] * 0.95 )
		# the pitch's surface off the photo: mean colour inside the rectangle (the middle 60 %)
		turf = None
		if im is not None:
			ux, uz = math.cos( Q[ 'a' ] ), math.sin( Q[ 'a' ] ); c = []
			for s in np.linspace( - 0.3, 0.3, 9 ):
				for v in np.linspace( - 0.3, 0.3, 7 ):
					px = int( ( Q[ 'x' ] + s * Q[ 'l' ] * ux - v * Q[ 'w' ] * uz - x0 ) / PX ); pz = int( ( Q[ 'z' ] + s * Q[ 'l' ] * uz + v * Q[ 'w' ] * ux - z0 ) / PX )
					if 0 <= px < im.shape[ 1 ] and 0 <= pz < im.shape[ 0 ]: c.append( im[ pz, px ] )
			if c: turf = [ int( t ) for t in np.median( np.array( c ), 0 ) ]
		row = dict( id = P[ 'id' ], x = round( Q[ 'x' ], 2 ), z = round( Q[ 'z' ], 2 ), a = round( Q[ 'a' ], 4 ), l = round( Q[ 'l' ], 2 ), w = round( Q[ 'w' ], 2 ), m = 1 if M else 0, s = P.get( 's', '' ), n = P.get( 'n', '' ), c = turf, o = [ round( P[ 'l' ], 1 ), round( P[ 'w' ], 1 ) ] )
		out.append( row )
		if sheet and im is not None:
			d = im.copy(); ux, uz = math.cos( Q[ 'a' ] ), math.sin( Q[ 'a' ] )
			cor = [ ( Q[ 'x' ] + a * Q[ 'l' ] / 2 * ux - b * Q[ 'w' ] / 2 * uz, Q[ 'z' ] + a * Q[ 'l' ] / 2 * uz + b * Q[ 'w' ] / 2 * ux ) for a, b in ( ( - 1, - 1 ), ( 1, - 1 ), ( 1, 1 ), ( - 1, 1 ) ) ]
			pts = np.array( [ [ ( x - x0 ) / PX, ( z - z0 ) / PX ] for x, z in cor ], np.int32 )
			cv2.polylines( d, [ pts ], True, ( 255, 40, 220 ) if M else ( 255, 200, 0 ), 2 )
			k = 420 / max( d.shape[ :2 ] ); d = cv2.resize( d, None, fx = k, fy = k, interpolation = cv2.INTER_AREA )
			Image.fromarray( d ).save( f'{sheet}/{P["id"]}.jpg', quality = 80 )
	json.dump( out, open( sys.argv[ 4 ] if len( sys.argv ) > 4 else f'{ROOT}/src/football-data.json', 'w' ), separators = ( ',', ':' ), ensure_ascii = False )
	print( len( out ), 'pitches', nm, 'measured off the photo' )
