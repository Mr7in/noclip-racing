# Ülemiste keskus after its photos (Martin, 22 Dec 2026: "do Ülemiste", by the law of shopping centres, .claude/rules/mall-law.md)
# -> src/ulemiste-data.json, one site of src/malls.js in place of the lidar-cut one of malls-data.json.
#   python3 scripts/ulemiste/build.py            (needs: pip install shapely)
# The outline is OSM's (it agrees with the photo within half a metre); heights off the 1 m lidar (`ndsm_abs_1m_geotiff`, 587544 / 587545).
# The masses are clean boxes here: 29 lidar terraces with 360 corners -> 20 boxes.
# 26 Dec 2026 (Martin: "the car park house is built all wrong, one drives through the walls, the house stands on the road"): the car park house, both ways into
# the underground floor and the house's east and north-east side measured again. Doors, lanes and ramps: OSM's indoor ways (712524996 .. 712526570, 1028778852);
# the ramp's roof, the stair tower, the outdoor ramp's floor: 1 m lidar (surface and bare ground); walls: elevations of the photo model (scripts/landmarks/elev.py).
import json, math, os, sys
from shapely.geometry import Polygon, Point
sys.path.insert( 0, os.path.dirname( os.path.abspath( __file__ ) ) )
from facade import facade, W, N, S
HERE = os.path.dirname( os.path.abspath( __file__ ) )
OLD = [ s for s in json.load( open( HERE + '/../../src/malls-data.json' ) )[ 'sites' ] if s[ 'id' ] == 'ulemiste' ][ 0 ]
R = lambda x0, z0, x1, z1: [ [ x0, z0 ], [ x1, z0 ], [ x1, z1 ], [ x0, z1 ] ]

NW = [ [ 3032.6, 1525.7 ], [ 2993.5, 1525.8 ], [ 2993.7, 1534.1 ], [ 2986.9, 1536.7 ], [ 2982.6, 1540.3 ], [ 2979.4, 1545.7 ], [ 2978.4, 1553.1 ], [ 2974.0, 1553.2 ], [ 2974.0, 1564.1 ], [ 2969.8, 1564.4 ], [ 2965.8, 1566.5 ], [ 2963.1, 1570.0 ], [ 2962.2, 1574.2 ], [ 2962.2, 1601.0 ] ]
SW = [ [ 2962.4, 1681.8 ], [ 2965.5, 1681.8 ], [ 2965.7, 1707.2 ], [ 2967.8, 1710.3 ], [ 2972.5, 1711.6 ], [ 2972.2, 1749.6 ], [ 2975.0, 1749.8 ], [ 2975.9, 1755.8 ], [ 2979.4, 1761.4 ], [ 2983.6, 1765.4 ], [ 2988.2, 1767.0 ], [ 3008.7, 1766.7 ] ]
BUMP = [ [ 3064.5, 1513.6 ], [ 3064.5, 1511.1 ], [ 3046.3, 1511.3 ], [ 3044.2, 1513.7 ], [ 3032.6, 1513.7 ] ]
MAIN = [ *BUMP, *NW, *SW, [ 3008.7, 1757.4 ], [ 3033.0, 1757.4 ], [ 3033.0, 1785.0 ], [ 3079.0, 1785.0 ], [ 3079.0, 1709.4 ], [ 3093.7, 1709.4 ], [ 3093.7, 1707.9 ], [ 3108.2, 1707.9 ], [ 3108.2, 1513.6 ] ]

blocks = []
def block( y, p, **k ): blocks.append( dict( y = y, p = p, h = [], deck = 0, f = [ 0 ] * len( p ), **k ) )
block( 50.46, MAIN )
# west: the hall behind the canopy, dark grey over the white (June 2026 photo), the box that carries APOLLO
block( 56.32, [ [ 2962.4, 1616.0 ], [ 2987.0, 1616.0 ], [ 2987.0, 1604.5 ], [ 3003.0, 1604.5 ], [ 3003.0, 1693.0 ], [ 2987.0, 1693.0 ], [ 2987.0, 1677.3 ], [ 2962.4, 1680.9 ] ], mat = 'dark' )
block( 56.0, R( 2962.9, 1607.6, 2967.5, 1616.0 ) )
block( 56.3, R( 3002.5, 1554.5, 3018.0, 1569.0 ), mat = 'dark' ); block( 56.3, R( 3002.5, 1734.0, 3018.0, 1748.5 ), mat = 'dark' )
# the middle
block( 51.65, [ [ 3013.5, 1634.0 ], [ 3048.0, 1634.0 ], [ 3048.0, 1664.5 ], [ 3013.5, 1664.5 ] ] )
block( 55.7, R( 3048.0, 1634.0, 3086.5, 1664.5 ) ); block( 55.75, R( 3055.0, 1562.0, 3071.0, 1581.0 ) )
block( 51.75, R( 3063.0, 1586.0, 3079.0, 1634.0 ) ); block( 51.75, R( 3063.0, 1664.5, 3079.0, 1785.0 ) )
block( 54.19, R( 3033.0, 1760.0, 3063.0, 1788.5 ) ); block( 45.17, R( 3069.3, 1785.0, 3076.0, 1797.0 ) )
# north: the tower by the car park house, the glass hall beside it, the offices behind
block( 58.19, R( 3095.4, 1511.4, 3110.0, 1526.0 ) ); block( 51.2, R( 3074.0, 1513.0, 3095.4, 1518.0 ) ); block( 54.6, R( 3080.0, 1518.0, 3095.4, 1526.0 ) )
# east
block( 52.89, R( 3108.2, 1599.5, 3139.0, 1708.0 ) )
block( 56.67, [ [ 3139.0, 1599.5 ], [ 3198.9, 1599.5 ], [ 3198.9, 1594.4 ], [ 3208.0, 1594.4 ], [ 3208.0, 1675.5 ], [ 3139.0, 1675.5 ] ] )
block( 58.17, R( 3156.0, 1627.0, 3182.0, 1659.0 ), mat = 'dark' )
block( 54.8, [ [ 3146.5, 1675.5 ], [ 3208.0, 1675.5 ], [ 3208.0, 1692.4 ], [ 3195.0, 1692.4 ], [ 3195.0, 1708.0 ], [ 3146.5, 1708.0 ] ] )
block( 52.89, R( 3139.0, 1675.5, 3146.5, 1708.0 ) )
# the restaurants' end stands on posts over the loading street (underside 44.9); only its stair comes down to the ground
block( 51.75, R( 3208.0, 1657.6, 3229.2, 1692.2 ), base = 44.9 ); block( 44.6, R( 3223.6, 1660.8, 3229.0, 1667.3 ) )
# between the car park house and the shops: offices over the loading bays (underside 44.0, open to the yard), the wall 5 m behind
block( 49.73, [ [ 3108.2, 1582.9 ], [ 3171.6, 1582.9 ], [ 3171.6, 1590.5 ], [ 3190.4, 1590.5 ], [ 3190.4, 1585.2 ], [ 3195.4, 1585.2 ], [ 3195.4, 1599.5 ], [ 3108.2, 1599.5 ] ] )
block( 49.73, R( 3171.6, 1585.2, 3190.4, 1590.5 ), base = 44.0 )
# the plant house south of the way down (a roof over the way itself was a mistake of 22 Dec: that way is open to the sky)
block( 48.5, R( 3208.0, 1608.4, 3221.2, 1619.6 ) )

# the runs of white perforated sheet, each edge with its outward side
P = Polygon( MAIN )
def runs( L ):
	out = []
	for a, b in zip( L, L[ 1: ] ):
		l = math.dist( a, b ); n = [ ( b[ 1 ] - a[ 1 ] ) / l, - ( b[ 0 ] - a[ 0 ] ) / l ]
		if P.contains( Point( ( a[ 0 ] + b[ 0 ] ) / 2 + n[ 0 ] * 0.2, ( a[ 1 ] + b[ 1 ] ) / 2 + n[ 1 ] * 0.2 ) ): n = [ - n[ 0 ], - n[ 1 ] ]
		out.append( [ a, b, [ round( n[ 0 ], 4 ), round( n[ 1 ], 4 ) ] ] )
	return out
walls = [ runs( BUMP + NW ), runs( SW ) ]

# A wall is drawn down to what stands beside the MIDDLE of its edge: an edge along two neighbours of different heights left a hole (the tower's
# west side). So every edge is broken where a neighbour's corner touches it.
for b in blocks:
	q = []
	for i, a in enumerate( b[ 'p' ] ):
		e = b[ 'p' ][ ( i + 1 ) % len( b[ 'p' ] ) ]; l = math.dist( a, e ); q.append( a ); T = set()
		for o in blocks:
			if o is b: continue
			for c in o[ 'p' ]:
				t = ( ( c[ 0 ] - a[ 0 ] ) * ( e[ 0 ] - a[ 0 ] ) + ( c[ 1 ] - a[ 1 ] ) * ( e[ 1 ] - a[ 1 ] ) ) / l
				d = abs( ( c[ 0 ] - a[ 0 ] ) * ( e[ 1 ] - a[ 1 ] ) - ( c[ 1 ] - a[ 1 ] ) * ( e[ 0 ] - a[ 0 ] ) ) / l
				if 0.8 < t < l - 0.8 and d < 0.7: T.add( round( t, 1 ) )
			# and where a neighbour's outline crosses it
			for c, g in zip( o[ 'p' ], o[ 'p' ][ 1: ] + o[ 'p' ][ :1 ] ):
				D = ( e[ 0 ] - a[ 0 ] ) * ( g[ 1 ] - c[ 1 ] ) - ( e[ 1 ] - a[ 1 ] ) * ( g[ 0 ] - c[ 0 ] )
				if abs( D ) < 1e-6: continue
				t = ( ( c[ 0 ] - a[ 0 ] ) * ( g[ 1 ] - c[ 1 ] ) - ( c[ 1 ] - a[ 1 ] ) * ( g[ 0 ] - c[ 0 ] ) ) / D; w = ( ( c[ 0 ] - a[ 0 ] ) * ( e[ 1 ] - a[ 1 ] ) - ( c[ 1 ] - a[ 1 ] ) * ( e[ 0 ] - a[ 0 ] ) ) / D
				if - 0.01 <= w <= 1.01 and 0.8 < t * l < l - 0.8: T.add( round( t * l, 1 ) )
		last = 0
		for t in sorted( T ):
			if t - last > 0.8: q.append( [ round( a[ k ] + ( e[ k ] - a[ k ] ) * t / l, 2 ) for k in ( 0, 1 ) ] ); last = t
	b[ 'p' ] = q; b[ 'f' ] = [ 0 ] * len( q )

# ---- the car park house ----
X0, Z0, X1, Z1 = 3109.0, 1513.3, 3171.6, 1582.9
RF, RT, R0, R1 = 3157.6, 3121.3, 1547.3, 1555.3   # the ramp: foot, top, its two sides
EAST = 3166.2                                      # the stair tower's west wall, the bays along the street
house = dict( box = [ X0, Z0, X1, Z1 ], levels = [ 40.3, 43.8, 47.34, 50.87, 54.4 ], ramp = [ RF, RT, R0, R1 ], roof = [ 57.25, 56.1 ], tower = [ EAST, 1556.0, X1 + 0.2, 1563.3, 58.2 ],
	doors = [ [ 1547.4, 1555.6, 43.3 ], [ 1566.9, 1571.3, 43.0 ] ], out = [ 3164.0, X1, 1566.9, 1571.3, 39.98 ], mask = [ [ 3109, 1513, 3172, 1535 ], [ 3109, 1535, 3171, 1583 ] ],
	# painted rows (April 2023 photo, moved 5 m south for its lean): along Suur-Soejamae, two back to back, beside the ramp, one, along the shops; along both ends
	rows = [ [ X0, Z0, X1, 1518.6, 1, 'x' ], [ 3121.3, 1526.0, 3157.6, 1537.0, 2, 'x' ], [ 3121.3, 1555.6, 3157.6, 1560.6, 1, 'x' ], [ 3121.3, 1567.2, 3157.6, 1572.4, 1, 'x' ], [ X0, 1577.6, X1, Z1, 1, 'x' ],
		[ X0, 1521.0, 3114.3, 1576.0, 1, 'z' ], [ EAST, 1521.0, X1, 1545.0, 1, 'z' ] ],
	cols = [ [ x, z ] for z in ( 1518.8, 1531.5 ) for x in ( 3109.5, 3121.6, 3130.6, 3139.5, 3148.5, 3157.3, 3171.1 ) if not ( z > 1530 and x in ( 3109.5, 3171.1 ) ) ] + [ [ x, z ] for z in ( 1546.6, 1556.0 ) for x in ( 3114.6, 3130.6, 3139.5, 3148.5, 3165.7 ) ]
		+ [ [ x, z ] for z in ( 1567.0, 1577.4 ) for x in ( 3121.6, 3130.6, 3139.5, 3148.5, 3157.3 ) ] + [ [ 3114.6, 1531.5 ], [ 3165.9, 1531.5 ], [ 3114.6, 1567.0 ], [ 3114.6, 1577.4 ], [ 3165.9, 1577.4 ] ],
	lamps = [ [ x, z ] for z in ( 1522.3, 1542.3, 1563.9, 1575.0 ) for x in ( 3127, 3139, 3151 ) ] + [ [ 3118, 1532 ], [ 3118, 1551 ], [ 3162, 1532 ], [ 3162, 1551 ] ],
	posts = [ [ x, z ] for z in ( 1514.2, 1582.0 ) for x in ( 3118, 3132, 3146, 3160 ) ] + [ [ x, 1546.8 ] for x in ( 3126, 3140, 3154 ) ] )
# ---- the underground floor: down beside each other from the roundabout, open to the sky (src/garage-ramps.json `ulemiste`), under the house at x 3208 and on down to 3187
FLOOR = OLD[ 'under' ][ 0 ][ 'y' ]
down = dict( kind = 'down', w = 7.2, top = 40.75, pts = [ [ 3208.6, 1604.6, 38.25 ], [ 3187.0, 1604.6, FLOOR + 0.06 ] ] )
under = dict( y = FLOOR, ceil = OLD[ 'under' ][ 0 ][ 'ceil' ], mid = [ 3162.2, 1650 ], plain = [ [ 3117.2, 1601.0, 3186.9, 1608.6 ] ],
	p = [ [ 3117, 1707 ], [ 3117, 1600.8 ], [ 3187, 1600.8 ], [ 3187, 1608.4 ], [ 3207.4, 1608.4 ], [ 3207.4, 1690.9 ], [ 3193.9, 1690.9 ], [ 3193.9, 1707 ] ] )
cut = OLD[ 'cut' ] + [ [ 2959.0, 1680.0, 2974.0, 1680.0, 2974.0, 1713.5, 2959.0, 1713.5 ] ] # (the map's own wall stood out here: a beige house beside the entrance)
site = dict( id = 'ulemiste', name = OLD[ 'name' ], style = dict( wall = '#eceeed', band = '#e3e5e4', accent = '#b9bec2', glass = '#4f6b83', dark = '#7b8187', plinth = '#a9adad', lift = 0.24 ),
	frame = dict( u = [ 1, 0 ], v = [ 0, 1 ] ), facade = facade( walls ), blocks = blocks, ramps = [ down ], garages = [ house ], under = [ under ], signs = [],
	portals = [ dict( a = [ 3208.0, 1608.2 ], b = [ 3208.0, 1601.0 ], y0 = 38.0, y1 = 40.75, quiet = 1 ) ], cut = cut, photoCut = [ [ 2956.5, 1612.0, 2966.0, 1612.0, 2990.0, 1674.0, 2990.0, 1681.0, 2946.0, 1688.0, 2943.5, 1684.0 ],
		[ 3009.0, 1756.5, 3034.0, 1756.5, 3034.0, 1764.0, 3009.0, 1764.0 ], [ 3172.5, 1584.5, 3191.0, 1584.5, 3191.0, 1592.5, 3172.5, 1592.5 ] ], c = OLD[ 'c' ], r = OLD[ 'r' ] )
f = HERE + '/../../src/ulemiste-data.json'
json.dump( dict( sites = [ site ] ), open( f, 'w' ), ensure_ascii = False, separators = ( ',', ':' ) )
print( 'blocks', len( blocks ), 'corners', sum( len( b[ 'p' ] ) for b in OLD[ 'blocks' ] ), '->', sum( len( b[ 'p' ] ) for b in blocks ), 'facade', len( site[ 'facade' ] ), 'bytes', os.path.getsize( f ) )
