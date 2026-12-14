# Laagna tee's rock cutting where a building stands in the wall (Kaardipatrull mxnitgnv, mxnitrn5, 14 Dec 2026).
# laagna.py drops a run of rock shorter than 60 m and cuts the wall where another road meets the carriageway at the floor.
# Where a building's facade stands in the line of the rock with a driveway at each end (x 5919..5973, south side: the
# floor runs up to the facade, the roof at 47.8 m) that left a 54 m gap: no wall, and the ground there was the 5 m terrain
# and the base map's surfaces climbing from the floor to the top as green and grey wedges at both ends of the rock.
# This bridges such gaps: two run ends on one line, 5..90 m apart, where the 1 m lidar rises 3 m+ within a few metres
# behind the line along most of it (rock or a facade; 60 %: the driveways at the ends are open), and no road leaves
# the floor through the gap. The rock is laid 4 m behind the measured foot (median over 15 m; the facade steps), so where a
# building stands it is hidden in the building and the facade meets the floor; where the rise is rock it shows as rock.
#
#   python3 scripts/cuttings/facades.py <folder with the lidar sheets laagna.py downloads>
#
# Rewrites src/cuttings-data.json in place (adds segments; run it after laagna.py). Prints each gap and the verdict.
import sys, os, math, json, numpy as np
from PIL import Image
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
sys.path.insert( 0, os.path.join( ROOT, 'scripts', 'paint' ) )
import citydata
CITY = os.path.join( ROOT, 'public', 'city' ); OUT = os.path.join( ROOT, 'src', 'cuttings-data.json' )
D = sys.argv[ 1 ]
OE, ON = 542000, 6589000
E0, N0, E1, N1 = 544000, 6588000, 550000, 6590000
M = np.full( ( N1 - N0, E1 - E0 ), np.nan, np.float32 ) # row 0 in the south
for nk in range( N0 // 1000, N1 // 1000 ):
	for ek in range( E0 // 1000, E1 // 1000 ):
		a = np.array( Image.open( '%s/%d%d.tif' % ( D, nk - 6000, ek ) ) ).astype( np.float32 ); a[ a < - 100 ] = np.nan
		M[ nk * 1000 - N0: nk * 1000 - N0 + 1000, ek * 1000 - E0: ek * 1000 - E0 + 1000 ] = a[ ::- 1 ]
def H( x, z ):
	i = int( math.floor( x + OE - E0 ) ); j = int( math.floor( ON - z - N0 ) )
	if i < 0 or j < 0 or i >= M.shape[ 1 ] or j >= M.shape[ 0 ]: return float( 'nan' )
	return float( M[ j, i ] )

WAYS = citydata.ways( CITY, box = ( E0, N0, E1, N1 ) )
def cross( a, b, c, d ):
	den = ( b[ 0 ] - a[ 0 ] ) * ( d[ 1 ] - c[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( d[ 0 ] - c[ 0 ] )
	if abs( den ) < 1e-9: return False
	t = ( ( c[ 0 ] - a[ 0 ] ) * ( d[ 1 ] - c[ 1 ] ) - ( c[ 1 ] - a[ 1 ] ) * ( d[ 0 ] - c[ 0 ] ) ) / den
	u = ( ( c[ 0 ] - a[ 0 ] ) * ( b[ 1 ] - a[ 1 ] ) - ( c[ 1 ] - a[ 1 ] ) * ( b[ 0 ] - a[ 0 ] ) ) / den
	return 0 <= t <= 1 and 0 <= u <= 1
C = json.load( open( OUT ) )
segs = {}
for v in C.values():
	for i in range( 0, len( v ), 12 ): segs[ tuple( round( a, 2 ) for a in v[ i: i + 8 ] ) ] = v[ i: i + 12 ]
S = list( segs.values() )
P = lambda x, z: ( round( x, 1 ), round( z, 1 ) )
cnt = {}
for s in S:
	for p in ( P( s[ 0 ], s[ 1 ] ), P( s[ 3 ], s[ 4 ] ) ): cnt[ p ] = cnt.get( p, 0 ) + 1
ends = [ s for s in S if cnt[ P( s[ 3 ], s[ 4 ] ) ] == 1 ] # the last segment of a run (a -> b, rock to the left)
starts = [ s for s in S if cnt[ P( s[ 0 ], s[ 1 ] ) ] == 1 ]
new = []
for e in ends:
	bx, bz = e[ 3 ], e[ 4 ]; l = math.hypot( bx - e[ 0 ], bz - e[ 1 ] ) or 1; ux, uz = ( bx - e[ 0 ] ) / l, ( bz - e[ 1 ] ) / l
	for s in starts:
		dx, dz = s[ 0 ] - bx, s[ 1 ] - bz; along = dx * ux + dz * uz; side = dx * uz - dz * ux
		l2 = math.hypot( s[ 3 ] - s[ 0 ], s[ 4 ] - s[ 1 ] ) or 1
		if not ( 5 < along < 90 and abs( side ) < 8 ) or ( ( s[ 3 ] - s[ 0 ] ) * ux + ( s[ 4 ] - s[ 1 ] ) * uz ) / l2 < 0.94: continue
		# the rock is to the left of travel: left normal in game x, z (z grows south) is ( uz, - ux )
		gl = math.hypot( dx, dz ); gx, gz = dx / gl, dz / gl; nx, nz = gz, - gx
		y0, y1 = e[ 5 ], s[ 2 ]; t0, t1 = e[ 11 ], s[ 10 ]; h0, h1 = e[ 9 ], s[ 8 ]
		feet = []
		for k in range( 0, int( gl ) + 1 ):
			t = k / gl; x, z = bx + dx * t, bz + dz * t; fl = y0 + ( y1 - y0 ) * t
			front = [ H( x - nx * o, z - nz * o ) for o in ( 2, 3, 4 ) ]
			if not all( f == f and f < fl + 1.2 for f in front ): feet.append( None ); continue # the floor in front of it
			foot = next( ( o for o in np.arange( - 2, 8.01, 0.5 ) if H( x + nx * o, z + nz * o ) > fl + 3 and H( x + nx * ( o + 1 ), z + nz * ( o + 1 ) ) > fl + 3 ), None )
			feet.append( foot )
		ok = sum( f is not None for f in feet ) / len( feet )
		print( 'gap %.0f m from (%.1f, %.1f) to (%.1f, %.1f): %d %% risen' % ( gl, bx, bz, s[ 0 ], s[ 1 ], ok * 100 ) )
		if ok < 0.6: continue
		# a road that leaves the floor through the gap (a slip road, a street climbing out) keeps it open; a driveway that
		# stays at the floor and ends in the building (x 5920 and 5971 here) does not
		out = [ k for k, w in WAYS.items() if any( cross( ( bx, bz ), ( s[ 0 ], s[ 1 ] ), p, q ) for p, q in zip( w[ 'pts' ], w[ 'pts' ][ 1: ] ) ) and ( w[ 'kind' ] <= 2 or max( abs( p[ 3 ] - ( y0 + y1 ) / 2 ) for p in w[ 'pts' ] ) > 1.5 ) ]
		if out: print( '  open: road', out, 'goes out here' ); continue
		f = np.array( [ np.nan if v is None else v for v in feet ] )
		idx = np.where( np.isfinite( f ) )[ 0 ]; f = np.interp( np.arange( len( f ) ), idx, f[ idx ] )
		f = np.array( [ np.median( f[ max( 0, k - 7 ): k + 8 ] ) for k in range( len( f ) ) ] ) + 4.0
		f[ 0 ] = f[ - 1 ] = 0 # meet the rock's ends
		for k in ( 1, len( f ) - 2 ): f[ k ] = min( f[ k ], 2.5 )
		pts = []
		for k in list( range( 0, len( f ) - 1, 6 ) ) + [ len( f ) - 1 ]:
			t = k / ( len( f ) - 1 ); x, z = bx + dx * t + nx * f[ k ], bz + dz * t + nz * f[ k ]
			pts.append( ( x, z, y0 + ( y1 - y0 ) * t, t0 + ( t1 - t0 ) * t, h0 + ( h1 - h0 ) * t + f[ k ] ) )
		pts[ - 1 ] = ( s[ 0 ], s[ 1 ], s[ 2 ], s[ 10 ], s[ 8 ] )
		for A, B in zip( pts, pts[ 1: ] ):
			new.append( [ round( A[ 0 ], 2 ), round( A[ 1 ], 2 ), round( A[ 2 ], 2 ), round( B[ 0 ], 2 ), round( B[ 1 ], 2 ), round( B[ 2 ], 2 ), round( ( A[ 3 ] + B[ 3 ] ) / 2, 2 ), 20, round( A[ 4 ], 2 ), round( B[ 4 ], 2 ), round( A[ 3 ], 2 ), round( B[ 3 ], 2 ) ] )
		print( '  bridged: %d segments, foot %.1f..%.1f m behind the line' % ( len( pts ) - 1, f.min(), f.max() ) )

man = citydata.manifest( CITY ); gE, gN, ch = man[ 'gridE' ], man[ 'gridN' ], man[ 'chunk' ]
for row in new:
	pad = 24
	for cx in range( int( ( min( row[ 0 ], row[ 3 ] ) - pad + OE - gE ) // ch ), int( ( max( row[ 0 ], row[ 3 ] ) + pad + OE - gE ) // ch ) + 1 ):
		for cy in range( int( ( ON - max( row[ 1 ], row[ 4 ] ) - pad - gN ) // ch ), int( ( ON - min( row[ 1 ], row[ 4 ] ) + pad - gN ) // ch ) + 1 ):
			C.setdefault( '%d_%d' % ( cx, cy ), [] ).extend( row )
json.dump( C, open( OUT, 'w' ), separators = ( ',', ':' ) )
print( 'added', len( new ), 'segments' )
