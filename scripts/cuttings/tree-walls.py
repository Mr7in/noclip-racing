# Cutting walls laagna.py read off tree crowns (map health scan finds 2900,196 and 2963,160, 17 Dec 2026).
# laagna.py takes the rock top off the 1 m lidar surface model (DSM), which carries the trees: at Laagna tee's west end the road
# runs on a bank 5..7 m over a wooded park, and the crowns along the bank's edge (30..37 m) read as a rock face over a floor at
# 19..31 m. roads.js then laid a limestone wall there and shaped the ground behind it up to the "rock top": an 11 m plateau over
# the park, the kindergarten half buried.
# The test: the map's own 5 m terrain (public/city/h_*.bin, bare ground) 8..12 m out from the wall on either side. A segment whose
# rock top stands more than 4 m over that ground is clamped to the ground + 0.5 m (both ends and the ground value); a segment
# left under 1 m over its floor is dropped, so a run ends where the real rock does and tapers into it.
# BANK: boxes where the photo and the bare ground show a wooded bank and no rock at all: every segment with its middle inside goes,
# and the ends left standing beside it come down to TAPER m over the floor (6400,-441, 18 Dec 2026: a 4 m "cliff" of birches under slip road 11073).
# (6715..6845: power lines over a level verge at Laagna tee's east end, read as a 3 m face on both sides; map health steps 6785,-634, 18 Dec 2026)
# Usage: python3 scripts/cuttings/tree-walls.py x0 z0 x1 z1 [WRITE=1]   (a box: only segments with their middle inside are judged)
import json, math, os, sys, functools, numpy as np
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
OUT = os.path.join( ROOT, 'src', 'cuttings-data.json' )
x0, z0, x1, z1 = map( float, sys.argv[ 1:5 ] )
sys.path.insert( 0, os.path.join( ROOT, 'scripts', 'terrain' ) ); from model import tile as _tile
@functools.lru_cache( None )
def tile( tx, tz ): return _tile( 'h', tx, tz )
def ground( x, z ):
	E, N = x + 542000, 6589000 - z
	tx, tz = int( ( E - 526000 ) // 2000 ), int( ( N - 6570000 ) // 2000 )
	c, r = ( E - 526000 - tx * 2000 ) / 5, ( N - 6570000 - tz * 2000 ) / 5
	return float( tile( tx, tz )[ min( 400, int( round( r ) ) ), min( 400, int( round( c ) ) ) ] )
def beside( x, z, nx, nz ): return max( max( ground( x + nx * o, z + nz * o ), ground( x - nx * o, z - nz * o ) ) for o in ( 8, 10, 12 ) )
OVER = float( os.environ.get( 'OVER', 4 ) ) # m over the ground; the slope's own crowns on a low bank need less (1.2 at 6440,-463)
D = json.load( open( OUT ) )
BANK = [ ( 6325, -480, 6510, -455 ), ( 6715, -630, 6845, -525 ) ]; TAPER = 1.2
def bank( x, z ): return any( a <= x <= c and b <= z <= d for a, b, c, d in BANK )
done = {}; cut = set()
for key, arr in D.items():
	out = []
	for i in range( 0, len( arr ), 12 ):
		s = arr[ i: i + 12 ]
		ax, az, ay, bx, bz, by = s[ :6 ]
		mx, mz = ( ax + bx ) / 2, ( az + bz ) / 2
		if not ( x0 <= mx <= x1 and z0 <= mz <= z1 ): out += s; continue
		if bank( mx, mz ): cut |= { ( ax, az ), ( bx, bz ) }; done[ tuple( round( v, 1 ) for v in s[ :6 ] ) ] = ( round( s[ 6 ], 1 ), 0, True ); continue
		L = math.hypot( bx - ax, bz - az ) or 1; nx, nz = - ( bz - az ) / L, ( bx - ax ) / L
		ga, gb, gm = beside( ax, az, nx, nz ), beside( bx, bz, nx, nz ), beside( mx, mz, nx, nz )
		if s[ 6 ] - gm <= OVER: out += s; continue
		t = s[ :]
		t[ 10 ], t[ 11 ], t[ 6 ] = min( t[ 10 ], ga + 0.5 ), min( t[ 11 ], gb + 0.5 ), min( t[ 6 ], gm + 0.5 )
		drop = t[ 6 ] < ( ay + by ) / 2 + 1
		done[ tuple( round( v, 1 ) for v in s[ :6 ] ) ] = ( round( s[ 6 ], 1 ), round( t[ 6 ], 1 ), drop )
		if not drop: out += [ round( v, 2 ) if isinstance( v, float ) else v for v in t ]
	D[ key ] = out
for arr in D.values():
	for i in range( 0, len( arr ), 12 ):
		for c, y, q in ( ( 0, 2, 10 ), ( 3, 5, 11 ) ):
			if ( arr[ i + c ], arr[ i + c + 1 ] ) in cut: arr[ i + q ] = min( arr[ i + q ], round( arr[ i + y ] + TAPER, 2 ) ); arr[ i + 6 ] = round( ( arr[ i + 10 ] + arr[ i + 11 ] ) / 2, 2 )
for k, v in sorted( done.items() ): print( k[ :2 ], 'top', v[ 0 ], '->', v[ 1 ], 'dropped' if v[ 2 ] else 'clamped' )
print( len( done ), 'segments,', sum( 1 for v in done.values() if v[ 2 ] ), 'dropped' )
if os.environ.get( 'WRITE' ): json.dump( D, open( OUT, 'w' ), separators = ( ',', ':' ) )
