# The departures deck of Tallinn Airport (map health scan find 3353,2100, 18 Dec 2026) -> src/airport-deck.json, one site in the form
# src/malls.js reads. Outline, slots and levels by hand off the 2023 orthophoto (10 cm) and the 1 m lidar (sheet 586545): the deck lies
# flat at 44.8 over the streets the map already has at 39; the ramps are the lidar's own profile. Columns: an 8.2 m grid and one every
# 8 m along the edges, clear of every street under the deck (public/city, fetched by scripts/fetch-city.mjs).
#   python3 scripts/airport/deck.py        (from the repo root)
import glob, json, math
Y = 44.76
# the outline clockwise from the top of the north ramp; the third number on the edge that starts here: 1 = no parapet,
# 2 = the terminal's front (its roof edge HOUSE)
P = [ ( 3360.3, 2117.0, 0 ), ( 3359.0, 2121.2, 2 ), ( 3359.0, 2326.7, 1 ), ( 3345.6, 2326.7, 0 ), ( 3321.0, 2326.7, 0 ), ( 3318.6, 2325.0, 0 ), ( 3305.8, 2305.0, 0 ), ( 3304.0, 2301.0, 0 ),
	( 3304.5, 2297.5, 0 ), ( 3309.0, 2293.0, 0 ), ( 3319.0, 2286.5, 0 ), ( 3317.0, 2279.0, 0 ), # the way into the lower level at z 2284
	( 3302.5, 2289.2, 0 ), ( 3299.0, 2290.0, 0 ), ( 3296.0, 2288.2, 0 ), ( 3285.0, 2271.0, 0 ), ( 3284.2, 2266.5, 0 ), ( 3287.0, 2262.6, 0 ),
	( 3311.0, 2246.0, 0 ), ( 3307.2, 2240.5, 0 ), ( 3280.2, 2257.4, 0 ), ( 3276.5, 2257.2, 0 ), ( 3263.6, 2238.5, 0 ), ( 3263.2, 2234.2, 0 ), ( 3266.5, 2231.0, 0 ),
	( 3308.0, 2204.0, 0 ), ( 3302.5, 2198.4, 0 ), ( 3261.5, 2225.0, 0 ), ( 3257.5, 2225.8, 0 ), ( 3243.6, 2206.0, 0 ), ( 3243.6, 2200.6, 0 ), ( 3249.0, 2196.8, 0 ),
	( 3280.4, 2177.2, 0 ), ( 3274.6, 2170.6, 0 ), ( 3243.0, 2191.8, 0 ), ( 3238.6, 2193.8, 0 ), ( 3234.6, 2191.8, 0 ), ( 3223.0, 2175.0, 0 ), ( 3222.4, 2169.4, 0 ), ( 3227.0, 2164.8, 0 ),
	( 3303.0, 2117.2, 0 ), ( 3310.0, 2114.6, 0 ), ( 3317.0, 2114.2, 0 ), ( 3346.8, 2114.2, 0 ), ( 3346.8, 2117.0, 1 ) ]
HOLES = [ [ ( 3284.6, 2165.2 ), ( 3306.5, 2151.3 ), ( 3311.0, 2157.3 ), ( 3289.0, 2171.8 ) ] ]
# (the south one starts at 2360, above the slip road to the lower level that leaves it at 2366, so it is a bit steeper than the real one)
# the ramps: centre line and level from the foot up (lidar), both stand on solid ground between walls; across: asphalt and the walk beside it
RAMPS = [
	{ 'w': 13.5, 'pts': [ ( 3353.55, 2069.0, 42.42 ), ( 3353.55, 2076.0, 42.75 ), ( 3353.55, 2084.0, 43.25 ), ( 3353.55, 2092.0, 43.72 ), ( 3353.55, 2100.0, 44.08 ), ( 3353.55, 2108.0, 44.45 ), ( 3353.55, 2117.0, 44.82 ) ], 'strips': [ [ 6.75, 0.95, 'asph' ], [ 0.95, -6.75, 'pink' ] ] },
	{ 'w': 11.0, 'pts': [ ( 3356.6, 2360.0, 41.5 ), ( 3354.8, 2352.0, 42.65 ), ( 3353.0, 2344.0, 43.6 ), ( 3351.9, 2336.0, 44.2 ), ( 3351.3, 2326.7, 44.82 ) ], 'strips': [ [ 5.5, 2.5, 'lconc' ], [ 2.5, -5.5, 'asph' ] ] } ]
# the map drew deck and terminal as one solid house (photo roof, parked cars as lumps on it): cut away over the deck, one convex prism
CUT = [ 3359.0, 2110.0, 3359.0, 2328.5, 3318.0, 2328.5, 3300.0, 2309.0, 3219.0, 2180.0, 3219.0, 2164.0, 3302.0, 2113.0, 3310.0, 2110.0 ]
HOUSE = 49.7
CANOPY = { 'p': [ ( 3333.5, 2148.0 ), ( 3342.2, 2139.5 ), ( 3342.2, 2306.5 ), ( 3333.5, 2295.0 ) ], 'y': 49.4 }
U = ( 0.848, -0.53 ) # the fingers' direction (bay rows run along it)
BAYS = [ # outline, its north edge point (the first row starts there), metres to the south edge
	[ [ ( 3303, 2118.2 ), ( 3228, 2165.6 ), ( 3225, 2172 ), ( 3238.5, 2191.6 ), ( 3243, 2190.4 ), ( 3273.5, 2170 ), ( 3284.2, 2164 ), ( 3306.5, 2150 ), ( 3320, 2141.6 ), ( 3320, 2118.2 ) ], ( 3303, 2117 ), 30.5 ],
	[ [ ( 3289.4, 2173 ), ( 3281, 2178.4 ), ( 3249.4, 2198 ), ( 3245.2, 2201.6 ), ( 3245.2, 2206 ), ( 3257.8, 2224 ), ( 3302, 2197.2 ), ( 3320, 2185.6 ), ( 3320, 2153 ), ( 3311, 2158.8 ) ], ( 3289, 2171.8 ), 28.5 ],
	[ [ ( 3308.6, 2205.4 ), ( 3267, 2232.4 ), ( 3265, 2238 ), ( 3277, 2255.6 ), ( 3307, 2239 ), ( 3320, 2231 ), ( 3320, 2198 ) ], ( 3308, 2204 ), 30.2 ],
	[ [ ( 3311.6, 2247.4 ), ( 3287.6, 2264 ), ( 3286, 2270.4 ), ( 3297, 2287 ), ( 3301.6, 2288 ), ( 3316, 2278 ), ( 3320, 2275 ), ( 3320, 2242 ) ], ( 3311, 2246 ), 31.5 ],
	[ [ ( 3310, 2294 ), ( 3305.8, 2299 ), ( 3319.6, 2322 ), ( 3331, 2322 ), ( 3331, 2300 ), ( 3321, 2288 ) ], ( 3309, 2293 ), 33.0 ] ]
LINES = [ [ 3346.2, 2310, 3346.2, 2150, 0.12, 3 ], [ 3349.8, 2310, 3349.8, 2128, 0.12, 0 ], [ 3353.2, 2310, 3353.2, 2128, 0.12, 3 ], [ 3322.2, 2122, 3322.2, 2310, 0.12, 1 ], [ 3327.6, 2150, 3327.6, 2300, 0.12, 3 ] ] # x0, z0, x1, z1, width, dash

def inside( Q, x, z ):
	c = False
	for i in range( len( Q ) ):
		a, b = Q[ i ], Q[ i - 1 ]
		if ( a[ 1 ] > z ) != ( b[ 1 ] > z ) and x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ]: c = not c
	return c
def seg( x, z, a, b ):
	dx, dz = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]; t = max( 0, min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz or 1 ) ) )
	return math.hypot( x - a[ 0 ] - dx * t, z - a[ 1 ] - dz * t )
def edge( x, z ): return min( seg( x, z, Q[ i ], Q[ i - 1 ] ) for Q in [ P ] + HOLES for i in range( len( Q ) ) )
WAYS = []
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f, encoding = 'utf8' ):
		for w in json.loads( line.partition( '\t' )[ 2 ] or '{}' ).get( 'w', [] ):
			F = w[ 7 ]
			if w[ 0 ] > 3 or not any( 3200 < F[ k ] < 3380 and 2060 < F[ k + 1 ] < 2400 for k in range( 0, len( F ), 2 ) ): continue
			WAYS += [ ( ( F[ k ], F[ k + 1 ] ), ( F[ k + 2 ], F[ k + 3 ] ), w[ 1 ] / 2 ) for k in range( 0, len( F ) - 3, 2 ) ]
free = lambda x, z: all( seg( x, z, a, b ) > hw + 0.9 for a, b, hw in WAYS )
C = []
for i in range( len( P ) ): # along the edges, 0.5 m in
	a, b = P[ i ], P[ ( i + 1 ) % len( P ) ]; L = math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); n = max( 1, round( L / 8 ) )
	if a[ 2 ] or L < 5: continue
	for k in range( n ):
		t = ( k + 0.5 ) / n; x, z = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t; nx, nz = - ( b[ 1 ] - a[ 1 ] ) / L, ( b[ 0 ] - a[ 0 ] ) / L
		s = 1 if inside( P, x + nx * 0.5, z + nz * 0.5 ) else -1; x += nx * s * 0.5; z += nz * s * 0.5
		if free( x, z ): C.append( ( round( x, 1 ), round( z, 1 ) ) )
for i in range( 18 ):
	for j in range( 27 ):
		x, z = 3226 + i * 8.2, 2119 + j * 8.2
		if inside( P, x, z ) and not any( inside( h, x, z ) for h in HOLES ) and edge( x, z ) > 3 and free( x, z ): C.append( ( round( x, 1 ), round( z, 1 ) ) )
site = { 'id': 'lennujaam', 'name': 'Lennujaama tekk', 'style': { 'wall': '#d8d7d2', 'band': '#b9b8b2', 'accent': '#1b5fae', 'glass': '#5d7a92' },
	'blocks': [ { 'y': Y, 'p': [ p[ :2 ] for p in P ], 'n': [ p[ 2 ] for p in P ], 'h': HOLES, 'deck': True, 'open': True, 'cols': C, 'canopy': CANOPY, 'house': HOUSE, 'lines': LINES, 'u': U, 'bays': [ { 'p': p, 'v': round( - n[ 0 ] * U[ 1 ] + n[ 1 ] * U[ 0 ], 2 ), 'w': w } for p, n, w in BAYS ] } ],
	'ramps': [ dict( r, kind = 'bank' ) for r in RAMPS ], 'garages': [], 'under': [], 'signs': [], 'portals': [], 'cut': [ CUT ], 'c': [ 3293, 2223 ], 'r': 175 }
json.dump( { 'sites': [ site ] }, open( 'src/airport-deck.json', 'w' ), separators = ( ',', ':' ) )
print( len( C ), 'columns', len( WAYS ), 'street pieces' )
