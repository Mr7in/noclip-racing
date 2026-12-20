# Retaining walls of the map (`rw` in the chunk files) that stand on level ground or on a grass bank: the map build put a wall wherever its street and
# the 5 m terrain beside it disagreed. Reads the 1 m lidar terrain across every segment (DTM = the folder of scripts/walls/fetch-dtm.py).
#   DTM=<folder> python3 scripts/walls/false-walls.py          lists the groups whose wall the lidar does not have, worst first
#   DTM=<folder> python3 scripts/walls/false-walls.py write    writes src/no-walls.json: the middles of the segments in PLACES that go
# The listing is no verdict: the terrain model has no bridges and leaves out many ramps between walls (Haabersti, Ülemiste, 62,2125 are real walls).
# Look at the 2023 photo and the surface model before adding a place.
import glob, json, math, os, sys
import numpy as np, rasterio
DTM = os.environ.get( 'DTM', '.cache/dtm' ); SHEETS = {}
# x0, z0, x1, z1, 'flat' = only the segments without a step on the lidar, 'up' = all but the ones that hold the street up (over 1 m), 'all' = every one in the box
PLACES = [
	[ 2880, 270, 2960, 335, 'up' ],      # the street and the car park road over Laagna tee's west end (2906,322): 1 m walls across level asphalt; the cliff's own wall stays
	[ 5460, -455, 5505, -444, 'all' ],   # the car parks on both sides of Laagna tee (5491,-451; 5554,-391): the cliff's wall once more, 8 m inside the car park
	[ 5538, -396, 5579, -387, 'all' ],
	[ 7335, 155, 7416, 187, 'all' ],     # Väo quarry road (7377,169): one level road on a bank, walls along and between its two lanes
	[ 4233.5, -57, 4259, -33, 'all' ],   # the street past the garage ramp at 4233,-53: grass verges
	[ -5485, 5575, -5455, 5590, 'all' ], # Nõmme, the street through the wood (-5470,5583)
	[ 4360, 1436, 4556, 1475, 'all' ],   # the service road through the Ülemiste rail yard (4451,1455): the 1 m lidar is level across it
	[ 2945, 1247, 3005, 1279, 'all' ],   # Peterburi tee's north edge by T1 (2986,1269): a low grass bank
	[ -12345, 13545, -12085, 13660, 'all' ], # ring road at Harku (-12197,13607): carriageways mapped 2 m apart in height, walls between and beside them; one level road on a grass bank (photo 2023)
	[ -9400, 13785, -9285, 13850, 'all' ],   # ring road by Saku, both ends of its bridge (-9345,13822; -9110,13888): the loop ramps leave it level (photo 2023), the map had them sinking from the fork
	[ -9160, 13865, -9065, 13915, 'all' ],
	[ 17540, -1842, 17635, -1820, 'all' ],   # Narva mnt's bus stop lane (17584,-1831), level with the carriageway beside it
	[ -39142, 9864, -39112, 9894, 'all' ],   # Paldiski, the level quay behind a hall (-39127,9879)
	[ -18252, -2714, -18233, -2686, 'all' ], # Vääna, a road and a lane on one bank (-18240,-2695): posts and a hedge, no wall
]
def height( x, z ):
	E, N = x + 542000, 6589000 - z; e, n = int( E // 5000 ) * 5, int( N // 5000 ) * 5
	s = '%d%d%d%d%d' % ( ( n - 5900 ) // 100, ( e - 200 ) // 100, ( n - 5900 ) % 100 // 10, ( e - 200 ) % 100 // 10, 1 + ( e % 10 >= 5 ) + 2 * ( n % 10 >= 5 ) )
	if s not in SHEETS:
		try: d = rasterio.open( '%s/%s.tif' % ( DTM, s ) ); SHEETS[ s ] = ( d.read( 1 ), d.transform )
		except Exception: SHEETS[ s ] = None
	if SHEETS[ s ] is None: return math.nan
	a, t = SHEETS[ s ]; c, r = int( ( E - t.c ) / t.a ), int( ( N - t.f ) / t.e )
	return float( a[ r, c ] ) if 0 <= r < a.shape[ 0 ] and 0 <= c < a.shape[ 1 ] else math.nan
A = {}
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f, encoding = 'utf8' ):
		r = json.loads( line.partition( '\t' )[ 2 ] or '{}' ).get( 'rw', [] )
		for k in range( 0, len( r ), 8 ):
			ax, az, ay, bx, bz, by, g = r[ k:k + 7 ]; L = math.hypot( bx - ax, bz - az ); H = ( ay + by ) / 2 - g
			if L < 0.5: continue
			nx, nz = ( bz - az ) / L, ( ax - bx ) / L; m = []; n = max( 2, int( L ) )
			for i in range( n ):
				x, z = ax + ( bx - ax ) * ( i + 0.5 ) / n, az + ( bz - az ) * ( i + 0.5 ) / n; p = np.array( [ height( x + nx * o, z + nz * o ) for o in np.arange( -4.5, 4.6, 1 ) ] )
				if not np.isnan( p ).any(): m.append( np.abs( p[ 3: ] - p[ :-3 ] ).max() ) # the lidar's biggest change over 3 m within 4.5 m of the wall
			step = float( np.median( m ) ) if m else 99
			A[ ( round( ( ax + bx ) / 2, 1 ), round( ( az + bz ) / 2, 1 ) ) ] = dict( a = ( ax, az ), b = ( bx, bz ), H = H, L = L, flat = step < 0.5 and step < 0.35 * abs( H ) )
if sys.argv[ 1: ] == [ 'write' ]:
	out = []
	for ( x, z ), w in sorted( A.items() ):
		if any( all( p[ 0 ] <= q[ 0 ] <= p[ 2 ] and p[ 1 ] <= q[ 1 ] <= p[ 3 ] for q in ( w[ 'a' ], w[ 'b' ] ) ) and ( p[ 4 ] == 'all' or p[ 4 ] == 'up' and w[ 'H' ] < 1 or w[ 'flat' ] or abs( w[ 'H' ] ) < 0.3 ) for p in PLACES ): out += [ x, z ]
	json.dump( out, open( 'src/no-walls.json', 'w' ), separators = ( ',', ':' ) ); print( len( out ) // 2, 'segments' ); sys.exit()
W = [ w for w in A.values() if abs( w[ 'H' ] ) >= 0.3 ]; G = []
for w in W:
	near = [ g for g in G if any( min( math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) for p in ( w[ 'a' ], w[ 'b' ] ) for q in ( v[ 'a' ], v[ 'b' ] ) ) < 14 for v in g ) ]
	G = [ g for g in G if g not in near ] + [ sum( near, [] ) + [ w ] ]
R = []
for g in G:
	b = [ w for w in g if w[ 'flat' ] ]
	if b: R.append( ( sum( w[ 'L' ] * abs( w[ 'H' ] ) for w in b ), len( b ), len( g ), np.mean( [ w[ 'a' ][ 0 ] for w in b ] ), np.mean( [ w[ 'a' ][ 1 ] for w in b ] ) ) )
for r in sorted( R, reverse = True ): print( '%6.0f m2 of wall the lidar does not have, %d of %d segments, %.0f,%.0f' % r )
