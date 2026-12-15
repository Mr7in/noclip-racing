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

# ---- a run of rock that stops short of a wall of public/walls (walls.js) on the same line (Kaardipatrull mxmeudja, 15 Dec 2026)
# At Smuuli tee (north side, x 5011..5027) the cutting's run began 16 m after the walls.js limestone face ended: laagna.py
# cut it where the deceleration lane (way 333) leaves the carriageway, and find-walls drops what lies in the Laagna cutting.
# Between them the 5 m terrain and the base map's surfaces climbed from the floor to the top as grey wedges. A run end
# 3..30 m from a free end of a walls.js wall along the run's own line (3 m sideways at most, the wall running the same way,
# the high side the same), with the lidar risen along the gap and no road leaving the floor through it, gets a straight
# piece of rock from that wall end to the run (the shoulder and top carried over). roads.js puts no buttress on a cutting
# end that meets a walls.js end (`cutEnds`), so the two faces join.
import glob
WS = {}
for f in glob.glob( os.path.join( ROOT, 'public', 'walls', 'w_*.json' ) ):
	e, n = map( int, os.path.basename( f )[ 2: - 5 ].split( '_' ) )
	if not ( E0 // 1000 <= e < E1 // 1000 and N0 // 1000 <= n < N1 // 1000 ): continue
	for v in json.load( open( f ) ).values():
		s = v.get( 's', [] )
		for i in range( 0, len( s ), 5 ): WS[ tuple( round( a, 2 ) for a in s[ i: i + 4 ] ) ] = s[ i: i + 5 ]
wcnt = {}
for s in WS.values():
	for p in ( P( s[ 0 ], s[ 1 ] ), P( s[ 2 ], s[ 3 ] ) ): wcnt[ p ] = wcnt.get( p, 0 ) + 1
big = [ w for w in WAYS.values() if w[ 'kind' ] <= 1 and w[ 'type' ] == 0 and w[ 'width' ] > 9 ]
def edge( x, z ): # metres from ( x, z ) to the nearest carriageway's edge
	best = 1e9
	for w in big:
		for a, b in zip( w[ 'pts' ], w[ 'pts' ][ 1: ] ):
			dx = b[ 0 ] - a[ 0 ]; dz = b[ 1 ] - a[ 1 ]; t = max( 0, min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz or 1 ) ) )
			best = min( best, math.hypot( x - a[ 0 ] - dx * t, z - a[ 1 ] - dz * t ) - w[ 'width' ] / 2 )
	return best
S2 = S + new; cnt2 = {}
for s in S2:
	for p in ( P( s[ 0 ], s[ 1 ] ), P( s[ 3 ], s[ 4 ] ) ): cnt2[ p ] = cnt2.get( p, 0 ) + 1
for s in S2:
	l = math.hypot( s[ 3 ] - s[ 0 ], s[ 4 ] - s[ 1 ] ) or 1; ux, uz = ( s[ 3 ] - s[ 0 ] ) / l, ( s[ 4 ] - s[ 1 ] ) / l
	for first in ( True, False ):
		ax, az = ( s[ 0 ], s[ 1 ] ) if first else ( s[ 3 ], s[ 4 ] )
		if cnt2[ P( ax, az ) ] != 1: continue
		best = None
		for w in WS.values():
			wl = math.hypot( w[ 2 ] - w[ 0 ], w[ 3 ] - w[ 1 ] ) or 1
			if ( ( w[ 2 ] - w[ 0 ] ) * ux + ( w[ 3 ] - w[ 1 ] ) * uz ) / wl < 0.9: continue # same way round: the same high side
			wx, wz = ( w[ 2 ], w[ 3 ] ) if first else ( w[ 0 ], w[ 1 ] ) # its end that faces the run
			if wcnt[ P( wx, wz ) ] != 1: continue
			dx, dz = ( ax - wx, az - wz ) if first else ( wx - ax, wz - az )
			along = dx * ux + dz * uz; side = abs( dx * uz - dz * ux )
			if 3 < along < 30 and side < 3 and ( best is None or along < best[ 0 ] ): best = ( along, wx, wz )
		if not best: continue
		_, wx, wz = best
		y = s[ 2 ] if first else s[ 5 ]; tp = s[ 10 ] if first else s[ 11 ]; sh = s[ 8 ] if first else s[ 9 ]
		gl = math.hypot( ax - wx, az - wz ); ok = 0; nx, nz = uz, - ux # the rock's side
		for k in range( int( gl ) + 1 ):
			t = k / gl; x, z = wx + ( ax - wx ) * t, wz + ( az - wz ) * t
			if any( H( x + nx * o, z + nz * o ) > y + 3 for o in ( 1, 2, 3, 4 ) ): ok += 1
		ok /= int( gl ) + 1
		print( 'walls.js end (%.1f, %.1f) to the run at (%.1f, %.1f): %.0f m, %d %% risen' % ( wx, wz, ax, az, gl, ok * 100 ) )
		if ok < 0.6: continue
		out = [ k for k, w in WAYS.items() if any( cross( ( wx, wz ), ( ax, az ), p, q ) for p, q in zip( w[ 'pts' ], w[ 'pts' ][ 1: ] ) ) ]
		if out: print( '  open: road', out, 'crosses' ); continue
		shw = max( 0.6, edge( wx, wz ) )
		A = ( wx, wz, y, tp, shw ); B = ( ax, az, y, tp, sh )
		if not first: A, B = B, A
		new.append( [ round( A[ 0 ], 2 ), round( A[ 1 ], 2 ), round( A[ 2 ], 2 ), round( B[ 0 ], 2 ), round( B[ 1 ], 2 ), round( B[ 2 ], 2 ), round( tp, 2 ), 20, round( A[ 4 ], 2 ), round( B[ 4 ], 2 ), round( tp, 2 ), round( tp, 2 ) ] )
		print( '  joined: shoulder %.1f m at the wall end' % shw )

man = citydata.manifest( CITY ); gE, gN, ch = man[ 'gridE' ], man[ 'gridN' ], man[ 'chunk' ]
for row in new:
	pad = 24
	for cx in range( int( ( min( row[ 0 ], row[ 3 ] ) - pad + OE - gE ) // ch ), int( ( max( row[ 0 ], row[ 3 ] ) + pad + OE - gE ) // ch ) + 1 ):
		for cy in range( int( ( ON - max( row[ 1 ], row[ 4 ] ) - pad - gN ) // ch ), int( ( ON - min( row[ 1 ], row[ 4 ] ) + pad - gN ) // ch ) + 1 ):
			C.setdefault( '%d_%d' % ( cx, cy ), [] ).extend( row )
json.dump( C, open( OUT, 'w' ), separators = ( ',', ':' ) )
print( 'added', len( new ), 'segments' )
