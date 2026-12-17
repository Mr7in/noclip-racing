# Cutting walls laagna.py put in front of a lower floor (map health scan find 5851,-488, 17 Dec 2026).
# laagna.py looks for the rock at most ~11 m beyond the carriageway's edge, and anything standing 1.5 m+ on the floor there (a bus
# shelter, a hedge, the stairs down) reads as the foot. At the bus stop pocket on Laagna tee's north side (x 5810..5880) the real
# wall stands 14..25 m beyond the edge, so the line ran through the pocket and the footway, the shelter and the grass behind it lay
# on the "cliff top", 5.7 m over the lidar.
# The test, on the 1 m lidar (DSM): 1..3 m behind a wall endpoint (on the rock side, 4 m either way along) a third of the surface is within 1.2 m of the floor, so
# there is no rock there; the real foot is the first point within 30 m further out where 3 m in a row stand over the floor by
# 60 % of the rock's height. An endpoint 2 m+ in front of it moves back there (the shoulder grows by as much); the ends of
# neighbouring segments move together. Run after laagna.py, facades.py and tree-walls.py.
# Usage: python3 scripts/cuttings/recessed.py <lidar sheet folder> x0 z0 x1 z1 [WRITE=1]   (segments with an end inside the box)
import json, math, os, sys, functools, numpy as np
from PIL import Image
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
OUT = os.path.join( ROOT, 'src', 'cuttings-data.json' )
sys.path.insert( 0, os.path.join( ROOT, 'scripts', 'paint' ) )
import citydata
DSM = sys.argv[ 1 ]; x0, z0, x1, z1 = map( float, sys.argv[ 2:6 ] )
OE, ON = 542000, 6589000
@functools.lru_cache( None )
def sheet( nk, ek ):
	p = os.path.join( DSM, '%d%d.tif' % ( nk - 6000, ek ) )
	return np.array( Image.open( p ), np.float32 ) if os.path.exists( p ) else None
def H( x, z ):
	E, N = x + OE, ON - z; ek, nk = int( E // 1000 ), int( N // 1000 ); S = sheet( nk, ek )
	if S is None: return float( 'nan' )
	r, c = int( ( nk + 1 ) * 1000 - N ), int( E - ek * 1000 )
	return float( np.median( S[ max( 0, r - 1 ): r + 2, max( 0, c - 1 ): c + 2 ] ) )
def recess( x, z, lx, lz, floor, top ):
	# the rock is there (the lower third of the samples 1..3 m behind, 4 m either way along: a shelter or a bush on the floor is local)
	if np.nanpercentile( [ H( x + lx * o + lz * a, z + lz * o - lx * a ) for o in ( 1, 2, 3 ) for a in range( - 4, 5 ) ], 33 ) > floor + 1.2: return 0.0
	need = floor + 0.6 * ( top - floor )
	h = [ H( x + lx * o, z + lz * o ) for o in np.arange( 0, 31, 0.5 ) ]
	for k in range( len( h ) - 6 ):
		if all( v > need for v in h[ k: k + 7 ] ): return k * 0.5
	return None # no rock within 30 m: leave it
D = json.load( open( OUT ) )
segs = {}
for key, arr in D.items():
	for i in range( 0, len( arr ), 12 ): segs.setdefault( tuple( arr[ i: i + 6 ] ), arr[ i: i + 12 ] )
moves = {} # endpoint -> list of ( dx, dz, shift )
for s in segs.values():
	ax, az, ay, bx, bz, by = s[ :6 ]
	if not any( x0 <= x <= x1 and z0 <= z <= z1 for x, z in ( ( ax, az ), ( bx, bz ) ) ): continue
	L = math.hypot( bx - ax, bz - az ) or 1; lx, lz = ( bz - az ) / L, - ( bx - ax ) / L # rock side (a -> b, rock to the left)
	for x, z, y, tp in ( ( ax, az, ay, s[ 10 ] ), ( bx, bz, by, s[ 11 ] ) ):
		r = recess( x, z, lx, lz, y, max( tp, y + 2.5 ) )
		if r is not None: moves.setdefault( ( x, z ), [] ).append( ( lx * r, lz * r, r ) )
shift = { p: ( float( np.mean( [ m[ 0 ] for m in v ] ) ), float( np.mean( [ m[ 1 ] for m in v ] ) ), float( np.mean( [ m[ 2 ] for m in v ] ) ) ) for p, v in moves.items() }
shift = { p: v for p, v in shift.items() if v[ 2 ] >= 2 }
# an end left standing between two that move back (stairs or a shelter right behind it) moves with them: no zigzag
nb = {}
for s in segs.values(): a, b = ( s[ 0 ], s[ 1 ] ), ( s[ 3 ], s[ 4 ] ); nb.setdefault( a, [] ).append( b ); nb.setdefault( b, [] ).append( a )
for p, q in list( nb.items() ):
	if p in shift or len( q ) != 2 or not all( r in shift for r in q ) or not ( x0 <= p[ 0 ] <= x1 and z0 <= p[ 1 ] <= z1 ): continue
	shift[ p ] = tuple( ( shift[ q[ 0 ] ][ i ] + shift[ q[ 1 ] ][ i ] ) / 2 for i in range( 3 ) )
for p, v in sorted( shift.items() ): print( 'end %8.1f %8.1f  back %.1f m' % ( p[ 0 ], p[ 1 ], v[ 2 ] ) )
print( len( shift ), 'ends move' )
if os.environ.get( 'WRITE' ) and shift:
	man = citydata.manifest( os.path.join( ROOT, 'public', 'city' ) ); gE, gN, ch = man[ 'gridE' ], man[ 'gridN' ], man[ 'chunk' ]
	rows = []
	for s in segs.values():
		t = list( s ); sa, sb = shift.get( ( s[ 0 ], s[ 1 ] ) ), shift.get( ( s[ 3 ], s[ 4 ] ) )
		if sa: t[ 0 ] = round( t[ 0 ] + sa[ 0 ], 2 ); t[ 1 ] = round( t[ 1 ] + sa[ 1 ], 2 ); t[ 8 ] = round( t[ 8 ] + sa[ 2 ], 2 )
		if sb: t[ 3 ] = round( t[ 3 ] + sb[ 0 ], 2 ); t[ 4 ] = round( t[ 4 ] + sb[ 1 ], 2 ); t[ 9 ] = round( t[ 9 ] + sb[ 2 ], 2 )
		rows.append( ( s, t ) )
	new = { tuple( s[ :6 ] ): t for s, t in rows if t != list( s ) }
	for key, arr in D.items(): # moved segments change in place, in every chunk's own order
		for i in range( 0, len( arr ), 12 ):
			t = new.get( tuple( arr[ i: i + 6 ] ) )
			if t: arr[ i: i + 12 ] = t
	for t in new.values(): # and go to every chunk they now reach (pad 24 m, as laagna.py)
		pad = 24
		for cx in range( int( ( min( t[ 0 ], t[ 3 ] ) - pad + OE - gE ) // ch ), int( ( max( t[ 0 ], t[ 3 ] ) + pad + OE - gE ) // ch ) + 1 ):
			for cy in range( int( ( ON - max( t[ 1 ], t[ 4 ] ) - pad - gN ) // ch ), int( ( ON - min( t[ 1 ], t[ 4 ] ) + pad - gN ) // ch ) + 1 ):
				arr = D.setdefault( '%d_%d' % ( cx, cy ), [] )
				if not any( arr[ i: i + 12 ] == t for i in range( 0, len( arr ), 12 ) ): arr.extend( t )
	json.dump( D, open( OUT, 'w' ), separators = ( ',', ':' ) )
	print( 'wrote', OUT, len( new ), 'segments' )
