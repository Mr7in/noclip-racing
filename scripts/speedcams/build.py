# The real speed cameras (Martin, 23 Dec 2026: every one that is missing, along the highways too) -> src/speedcams.json
#   python3 scripts/speedcams/build.py        (needs public/city)
# Which ones exist, on what road and which way they measure: the Transport Administration's own layer
#   https://tarktee.ee/tarktee/rest/services/tram/speed_cameras/MapServer/0/query?f=json&where=1%3D1&outFields=*&outSR=3301   (register-<date>.json;
#   direction 1 = measures traffic towards growing kilometres, 2 = the other way, 3 = both). Its points are whole metres; where OpenStreetMap has the cabin
#   within 8 m (osm-<date>.json, postpass.geofabrik.de) its place is taken. Further apart the register is right: at Hingu (85 m) and Tutermaa (15 m) the
# orthophoto shows the cabin's pad on the register's point and nothing on OSM's.
# Out: [ name, x, z (the cabin), yaw (the lens, prop 4's +z, looks at the traffic it measures), axis x, axis z (where a passing car is caught), limit ].
import json, os, glob, math
from pyproj import Transformer
from shapely.geometry import Polygon, Point
R = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ); H = R + '/scripts/speedcams/'
REG = json.load( open( sorted( glob.glob( H + 'register-*.json' ) )[ -1 ] ) ); T = Transformer.from_crs( 4326, 3301, always_xy = True )
OSM = [ ( e - 542000, 6589000 - n, m ) for e, n, m in ( ( *T.transform( q[ 1 ], q[ 2 ] ), q[ 3 ] ) for q in json.load( open( sorted( glob.glob( H + 'osm-*.json' ) )[ -1 ] ) ) ) ]
AREA = Polygon( [ ( e - 542000, 6589000 - n ) for e, n in json.load( open( R + '/scripts/area.json' ) ) ] )
# The register does not say how the line runs: a point of each road's start, kilometres grow away from it. (Tallinn's five have no direction: both ways.)
START = { 8: ( 0, 0 ), 11390: ( -9000, 0 ), 15: ( 0, 6000 ), 11420: ( 0, 15500 ), 9: ( -13000, 22000 ), 17: ( -17500, 14500 ) }
packs = {}
def chunk( cx, cy ):
	p = ( cx // 4, cy // 4 )
	if p not in packs:
		f = R + '/public/city/pk_o_%d_%d.txt' % p; packs[ p ] = dict( l.rstrip( '\n' ).split( '\t', 1 ) for l in open( f, encoding = 'utf8' ) if '\t' in l ) if os.path.exists( f ) else {}
	v = packs[ p ].get( '%d_%d' % ( cx, cy ) ); return json.loads( v ) if v else {}
out = []
for name, nr, road, km, lim, dr, e, n in sorted( REG, key = lambda q: ( q[ 1 ], q[ 3 ] ) ):
	x, z = e - 542000, 6589000 - n
	if not AREA.contains( Point( x, z ) ):
		if AREA.distance( Point( x, z ) ) < 5000: print( 'outside by %.0f m: %s' % ( AREA.distance( Point( x, z ) ), name ) )
		continue
	near = min( OSM, key = lambda o: math.hypot( o[ 0 ] - x, o[ 1 ] - z ) ); d = math.hypot( near[ 0 ] - x, near[ 1 ] - z )
	if any( math.hypot( near[ 0 ] - b[ 6 ] + 542000, near[ 1 ] - 6589000 + b[ 7 ] ) < d - 1 for b in REG ): d = 999 # that cabin is another one of the register's
	if d < 100: lim = lim or ( near[ 2 ] and int( near[ 2 ] ) )
	if d < 8: x, z = near[ : 2 ]
	cx, cy = int( ( x + 542000 - 40500 ) // 250 ), int( ( 6589000 - z - 5993000 ) // 250 ); best = None
	for i in ( -1, 0, 1 ):
		for j in ( -1, 0, 1 ):
			for w in chunk( cx + i, cy + j ).get( 'w', [] ):
				if w[ 0 ] not in ( 1, 2 ): continue
				f = w[ 7 ]
				for k in range( 0, len( f ) - 3, 2 ):
					ax, az, dx, dz = f[ k ], f[ k + 1 ], f[ k + 2 ] - f[ k ], f[ k + 3 ] - f[ k + 1 ]; l2 = dx * dx + dz * dz
					if l2 < 0.01: continue
					t = max( 0, min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ); q = math.hypot( ax + dx * t - x, az + dz * t - z ) + ( 0 if w[ 0 ] == 1 else 3 )
					if best is None or q < best[ 0 ]: best = ( q, ax + dx * t, az + dz * t, dx / l2 ** 0.5, dz / l2 ** 0.5, w[ 1 ] / 2, w[ 0 ] )
	if best is None: print( 'NO ROAD', name, x, z ); continue
	q, ax, az, ux, uz, hw, kind = best; sd = 1 if ( x - ax ) * - uz + ( z - az ) * ux >= 0 else -1; nx, nz = - uz * sd, ux * sd # from the axis to the cabin
	off = math.hypot( x - ax, z - az ); need = hw + 1.6
	if off < need: x, z = ax + nx * need, az + nz * need
	if dr in ( '1', '2' ) and nr in START:
		s = START[ nr ]; g = 1 if ux * ( ax - s[ 0 ] ) + uz * ( az - s[ 1 ] ) >= 0 else -1; g *= 1 if dr == '1' else -1 # the measured traffic runs along g * u
	else: g = 1 if sd > 0 else -1 # unknown: the traffic on the cabin's own side
	gx, gz = ux * g, uz * g; right = ( - gz ) * nx + gx * nz > 0 # driving on the right: right of (gx, gz) is (-gz, gx) with z to the south
	yaw = math.atan2( - gx, - gz ); out.append( [ name, round( x, 2 ), round( z, 2 ), round( yaw, 2 ), round( ax, 2 ), round( az, 2 ), lim or 50, nr ] )
	print( '%-16s km %5.1f dir %s  osm %5.1f m  axis %5.1f m kind %d half %.1f  side %s  yaw %.2f' % ( name, km, dr, d, off, kind, hw, 'right' if right else 'LEFT', yaw ) )
for q in out: q[ 0 ] = { 7840227: 'Kristiine 1', 7840229: 'Kristiine 2' }.get( q[ -1 ], q[ 0 ] ); q.pop()
n = {}
for q in out: n.setdefault( q[ 0 ], [] ).append( q )
for k, L in n.items():
	if len( L ) > 1:
		for i, q in enumerate( L ): q[ 0 ] = k + ' ' + str( i + 1 )
json.dump( out, open( R + '/src/speedcams.json', 'w' ), ensure_ascii = False, separators = ( ',', ':' ) ); print( len( out ), 'cameras' )
