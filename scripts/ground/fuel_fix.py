# Hand corrections to the fuel station roofs, from the review of all stations over the orthophoto (5 Dec 2026; each roof's
# outline and planned islands drawn over the 10 cm photo). fuel.py runs apply() on its list before writing it;
# `python3 scripts/ground/fuel_fix.py` applies them to the published src/fuel-data.json without the OSM download.
#   OPEN: [ x, z, radius ] of roofs that are not there: the map draws the fuel area, the photo shows pumps under the sky.
#   OUTLINE: [ x, z, radius, [ [ x, z ], ... ], lane ]: the roof where the map's outline takes in the shop as well, and which
#   way it is driven (the planner judged the wrong outline).
import json, math, os
from shapely.geometry import Polygon, Point

OPEN = [ [ 1101.8, -342.1, 20 ] ] # Olerex by the tram loop: two pump islands in the open
OUTLINE = [
	# Circle K (5538, 758): the map's roof ran on over the shop (the dark roof with the air units); the roof is the pale L
	[ 5538.75, 758.51, 20, [ [ 5525.91, 774.69 ], [ 5535.28, 771.24 ], [ 5534.28, 768.54 ], [ 5540.68, 766.19 ], [ 5537.6, 757.71 ], [ 5531.39, 760.01 ], [ 5528.07, 751.0 ], [ 5518.47, 754.54 ] ], 0 ], # driven along the roof, past the shop on its east side
]

# ROOFS: stations the map draws without a roof of their own: the whole station (shop and roof) as one building, a bare fuel
# area, or a point. The game then had no station there at all (Martin, 5 Dec: "the Circle K at Mustamäe tee and Tammsaare is
# missing"). Each roof here was read off the 10 cm orthophoto with the map's outline drawn over it: [ chain, [ [ x, z ], ... ] ].
# fuel.py takes them in as roofs before it plans anything, and marks them `cut`: the game cuts the map's building (which may
# take in the roof) away under them.
ROOFS = [
	[ 'Circle K', [ [ -17072, 14133.1 ], [ -17045, 14140.6 ], [ -17047, 14148.5 ], [ -17072.5, 14140.1 ] ] ], # Keila, Tallinna mnt (19 Dec 2026, the west)
	[ 'Olerex', [ [ -17622.5, 13992.8 ], [ -17600.6, 13999.6 ], [ -17608.1, 14015.2 ], [ -17630, 14008.4 ] ] ], # Keila, Olerex (19 Dec 2026, the west)
	[ 'Neste', [ [ -19262.9, 13134.2 ], [ -19253.5, 13136.8 ], [ -19254.1, 13140.2 ], [ -19263.5, 13138 ] ] ], # Keila, Neste truck island (19 Dec 2026, the west)
	[ 'Alexela', [ [ -36023.1, 11066.6 ], [ -36018.5, 11063.5 ], [ -36005.1, 11078.5 ], [ -36010, 11082.2 ] ] ], # Paldiski (25 cm TMS photo, no 10 cm sheet) (19 Dec 2026, the west)
	[ 'Circle K', [ [ -3035.1, 3177.6 ], [ -3031.9, 3167.6 ], [ -3008.3, 3174.7 ], [ -3011.6, 3184.9 ] ] ], # Tammsaare tee / Mustamäe tee
	[ 'Circle K', [ [ 3989.0, 49.4 ], [ 4003.4, 41.8 ], [ 4012.2, 58.3 ], [ 3997.6, 65.6 ] ] ], # Laagna tee
	[ 'Circle K', [ [ 7666.7, -739.1 ], [ 7651.6, -732.7 ], [ 7659.2, -714.9 ], [ 7674.3, -721.3 ] ] ],
	[ 'Circle K', [ [ -990.2, 4993.2 ], [ -976.5, 4999.8 ], [ -985.0, 5017.5 ], [ -999.2, 5010.0 ] ] ], # Nõmme
	[ 'Circle K', [ [ -603.3, 3808.3 ], [ -591.1, 3826.2 ], [ -599.1, 3831.7 ], [ -611.5, 3813.9 ] ] ],
	[ 'Circle K', [ [ 2485.0, 1350.8 ], [ 2501.1, 1338.6 ], [ 2507.5, 1333.8 ], [ 2513.0, 1341.1 ], [ 2510.1, 1343.3 ], [ 2501.4, 1349.8 ], [ 2490.6, 1358.0 ] ] ],
	[ 'Circle K', [ [ 2649.8, 1517.2 ], [ 2667.6, 1523.6 ], [ 2662.1, 1538.9 ], [ 2644.3, 1532.6 ] ] ],
	[ 'Circle K', [ [ 694.6, -841.3 ], [ 695.3, -831.9 ], [ 695.9, -822.2 ], [ 679.5, -821.6 ], [ 678.4, -831.1 ], [ 676.0, -840.3 ] ] ],
	[ 'Circle K', [ [ 3991.7, 3606.5 ], [ 4011.0, 3594.5 ], [ 4020.2, 3608.0 ], [ 4000.1, 3619.6 ] ] ], # Peetri
	[ 'Alexela', [ [ 6221.0, 430.7 ], [ 6235.1, 425.8 ], [ 6244.8, 453.8 ], [ 6230.7, 458.7 ] ] ], # Peterburi tee
	[ 'Alexela', [ [ 2497.0, 1245.5 ], [ 2511.0, 1235.5 ], [ 2516.5, 1242.0 ], [ 2502.0, 1252.2 ] ] ], # Sikupilli
	[ 'Alexela', [ [ 4844.4, -7744.2 ], [ 4839.9, -7737.7 ], [ 4847.0, -7732.8 ], [ 4851.5, -7739.2 ] ] ], # Viimsi
	[ 'Krooning', [ [ -9994.9, 13842.0 ], [ -9987.0, 13846.5 ], [ -9995.5, 13861.1 ], [ -10003.3, 13856.7 ] ] ], # Saue
	[ 'Olerex', [ [ 4323.5, 3909.1 ], [ 4312.4, 3916.1 ], [ 4321.3, 3931.0 ], [ 4335.8, 3921.5 ] ] ], # Mõigu
	[ 'Olerex', [ [ -3549.5, 4360.7 ], [ -3539.9, 4358.3 ], [ -3537.2, 4369.0 ], [ -3533.7, 4382.9 ], [ -3543.7, 4383.5 ], [ -3546.7, 4371.5 ] ] ], # Sõpruse pst
	[ 'Olerex', [ [ 3914.5, 13.2 ], [ 3918.3, 19.8 ], [ 3928.8, 13.8 ], [ 3924.9, 7.2 ] ] ], # Laagna
	[ 'Olerex', [ [ -1757.9, 2675.5 ], [ -1760.8, 2683.7 ], [ -1742.3, 2690.4 ], [ -1739.4, 2682.2 ] ] ],
	[ 'Olerex', [ [ -3636.7, 3017.1 ], [ -3628.8, 3018.4 ], [ -3631.1, 3030.5 ], [ -3632.1, 3035.4 ], [ -3639.9, 3033.9 ], [ -3639.0, 3029.2 ] ] ],
	[ 'Olerex', [ [ -57.5, 2437.8 ], [ -48.7, 2445.7 ], [ -68.5, 2469.0 ], [ -77.5, 2460.8 ] ] ], # Tondi, Pärnu mnt (map draws shop and roof as one building; yellow-rimmed roof on the 2023 photo; mark mxn6hj82)
	[ 'Terminal Oil', [ [ 7457.1, 8404.5 ], [ 7463.0, 8407.7 ], [ 7467.2, 8409.9 ], [ 7473.4, 8413.2 ], [ 7476.2, 8407.9 ], [ 7470.1, 8404.7 ], [ 7465.9, 8402.4 ], [ 7461.4, 8400.0 ] ] ], # Jüri
]

# POINTS: stations with no roof and no fuel area at all, only a pump unit in a yard (the map has them as a point). Read off the
# 25 cm photo (foto@LEST level 14) on 20 Dec 2026 at Martin's ask: [ chain, the forecourt's outline ]. apply() adds each as an
# open, unmanned station (islands under the sky, a pay terminal, no shop) unless a roof already lies there.
POINTS = [
	[ 'Krooning', [ [ -14999.54, 12112.54 ], [ -14991.43, 12118.4 ], [ -14994.94, 12123.26 ], [ -15003.05, 12117.41 ] ] ], # Harku, the yard by the tank container (OSM node 1638082794)
	[ 'Jetoil', [ [ -17666.86, 13950.86 ], [ -17662.25, 13940.87 ], [ -17656.8, 13943.39 ], [ -17661.41, 13953.37 ] ] ], # Keila diislipunkt, the white pump unit at the car park's east edge (node 8049704450)
	[ 'Alexela', [ [ -11431.58, 1757.13 ], [ -11423.59, 1745.64 ], [ -11418.66, 1749.06 ], [ -11426.65, 1760.56 ] ] ], # by the caravan dealer: a pump unit on a forecourt beside the road (OSM node 6178499227)
]

def rect( o ):
	mr = list( Polygon( o ).minimum_rotated_rectangle.exterior.coords )[ :4 ]
	e1 = ( mr[ 1 ][ 0 ] - mr[ 0 ][ 0 ], mr[ 1 ][ 1 ] - mr[ 0 ][ 1 ] ); e2 = ( mr[ 2 ][ 0 ] - mr[ 1 ][ 0 ], mr[ 2 ][ 1 ] - mr[ 1 ][ 1 ] )
	if math.hypot( *e1 ) < math.hypot( *e2 ): e1, e2 = e2, e1
	L, W = math.hypot( *e1 ), math.hypot( *e2 )
	return [ round( sum( p[ 0 ] for p in mr ) / 4, 2 ), round( sum( p[ 1 ] for p in mr ) / 4, 2 ) ], [ round( e1[ 0 ] / L, 4 ), round( e1[ 1 ] / L, 4 ) ], round( L, 2 ), round( W, 2 )

def apply( items ):
	for n, o in POINTS:
		c, u, l, w = rect( o )
		if not any( math.hypot( it[ 'c' ][ 0 ] - c[ 0 ], it[ 'c' ][ 1 ] - c[ 1 ] ) < 20 for it in items ):
			items.append( { 'o': o, 'n': n, 'c': c, 'u': u, 'l': l, 'w': w, 'lane': 0, 'auto': 1, 'open': 1 } )
	for it in items:
		if any( Polygon( o ).buffer( 1.5 ).contains( Point( it[ 'c' ] ) ) for _, o in ROOFS ): it[ 'cut' ] = 1
		for x, z, r in OPEN:
			if math.hypot( it[ 'c' ][ 0 ] - x, it[ 'c' ][ 1 ] - z ) < r: it[ 'open' ] = 1
		for x, z, r, o, lane in OUTLINE:
			if math.hypot( ( it.get( 'kc' ) or it[ 'c' ] )[ 0 ] - x, ( it.get( 'kc' ) or it[ 'c' ] )[ 1 ] - z ) < r:
				it[ 'o' ] = o; it[ 'c' ], it[ 'u' ], it[ 'l' ], it[ 'w' ] = rect( o )
				it[ 'lane' ] = lane
				it[ 'kc' ] = [ x, z ] # the station's key (src/fuel-stations.js) stays where the old middle was: players have collected it
	return items

if __name__ == '__main__':
	f = os.path.join( os.path.dirname( __file__ ), '..', '..', 'src', 'fuel-data.json' )
	d = apply( json.load( open( f ) ) ); json.dump( d, open( f, 'w' ), separators = ( ',', ':' ) )
	print( 'open', sum( 1 for i in d if i.get( 'open' ) ), 'roofs', len( d ) )
