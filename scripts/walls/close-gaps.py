# Gaps in walls find-walls found in pieces (Kaardipatrull mxoqqo19, 15 Dec 2026: the Depo car park at Ülemiste stands on a
# continuous 4..5 m retaining wall over Peterburi tee's ramp; find-walls kept two pieces of it with 9 m and 20 m gaps, because
# the 1 m lidar smears the face over 2..3 cells there and the slope test fails. Between the pieces the ground was the game's
# smooth bank, so the 18 m piece in the middle stood on its own as a grey rounded slab beside the road).
# Where one wall of the packs ends and another begins within 25 m, along the same line (both directions and the gap within
# 25 degrees, same high side), nowhere on a carriageway, water or a place find-walls leaves to the map, and the lidar shows the step all along the gap (every metre: 1.5 m or more between 2 and 6 m
# out on both sides, the steepest 3 m holding 60 % of it, the face within 3 m of the straight line; one metre in eight may
# miss, never two in a row), the gap becomes a hand
# wall in scripts/walls/hand-walls.json (id "gap-..."), its points on the face as the lidar has it. Then patch-walls.py
# rebuilds the tiles it prints. The face is limestone only where both pieces are (`stone`).
#   python3 scripts/walls/close-gaps.py <dtm folder> [WRITE=1]
import sys, os, json, glob, math
import numpy as np
HERE = os.path.dirname( os.path.abspath( __file__ ) ); sys.path.insert( 0, HERE )
import terr
D = sys.argv[ 1 ]; OUT = os.path.join( HERE, '..', '..', 'public', 'walls' ); HF = os.path.join( HERE, 'hand-walls.json' )
OE, ON = terr.OE, terr.ON
GAP, COS = 25.0, math.cos( 25 * math.pi / 180 )

S = set()
for f in glob.glob( OUT + '/w_*.json' ):
	for v in json.load( open( f ) ).values():
		s = v[ 's' ]
		for i in range( 0, len( s ), 5 ): S.add( tuple( s[ i: i + 5 ] ) )
S = sorted( S )
key = lambda x, z: ( round( x * 10 ), round( z * 10 ) )
starts, ends = {}, {}
for i, s in enumerate( S ): starts.setdefault( key( s[ 0 ], s[ 1 ] ), [] ).append( i ); ends.setdefault( key( s[ 2 ], s[ 3 ] ), [] ).append( i )
# segments near a point: also every segment's own line, so a gap that another wall already bridges is not closed twice
G = {}
for i, s in enumerate( S ):
	for gx in range( int( min( s[ 0 ], s[ 2 ] ) // 10 ) - 1, int( max( s[ 0 ], s[ 2 ] ) // 10 ) + 2 ):
		for gz in range( int( min( s[ 1 ], s[ 3 ] ) // 10 ) - 1, int( max( s[ 1 ], s[ 3 ] ) // 10 ) + 2 ): G.setdefault( ( gx, gz ), [] ).append( i )
def near( x, z, r ):
	out = set()
	for gx in range( int( ( x - r ) // 10 ), int( ( x + r ) // 10 ) + 1 ):
		for gz in range( int( ( z - r ) // 10 ), int( ( z + r ) // 10 ) + 1 ): out.update( G.get( ( gx, gz ), [] ) )
	return out
def dseg( x, z, s ):
	dx, dz = s[ 2 ] - s[ 0 ], s[ 3 ] - s[ 1 ]; t = max( 0, min( 1, ( ( x - s[ 0 ] ) * dx + ( z - s[ 1 ] ) * dz ) / ( dx * dx + dz * dz or 1 ) ) )
	return math.hypot( s[ 0 ] + dx * t - x, s[ 1 ] + dz * t - z )

cache = {}
def lid( x, z ):
	E, N = x + OE, ON - z; tk = ( int( E // 1000 ), int( N // 1000 ) )
	if tk not in cache: cache[ tk ] = terr.dtm( D, tk[ 0 ] * 1000, tk[ 1 ] * 1000, tk[ 0 ] * 1000 + 1000, tk[ 1 ] * 1000 + 1000 )
	M = cache[ tk ]; r, c = int( tk[ 1 ] * 1000 + 1000 - N ), int( E - tk[ 0 ] * 1000 )
	return M[ min( r, 999 ), min( c, 999 ) ]

def face( x, z, nx, nz ):
	"""the step across ( x, z ), high side towards ( nx, nz ): offset of the face, or None"""
	pr = np.array( [ lid( x + nx * t, z + nz * t ) for t in range( - 12, 13 ) ] ) # t = -12..12, index t + 12
	if not np.isfinite( pr ).all(): return None
	best = None
	for o in range( - 3, 4 ):
		hi = np.median( pr[ 12 + o + 2: 12 + o + 7 ] ); lo = np.median( pr[ 12 + o - 6: 12 + o - 1 ] ) # 2..6 m out on each side
		rise = hi - lo
		if rise < 1.5: continue
		st = max( pr[ 12 + o + k + 2 ] - pr[ 12 + o + k - 1 ] for k in range( - 1, 2 ) )
		if st < 0.6 * rise: continue
		if best is None or rise > best[ 1 ] + 0.2: best = ( o, rise, hi, lo )
	if best is None: return None
	o, rise, hi, lo = best; mid = ( hi + lo ) / 2
	for k in range( 12 + o - 3, 12 + o + 3 ): # the face: where the profile crosses half way
		if pr[ k ] <= mid < pr[ k + 1 ]: return ( k - 12 + ( mid - pr[ k ] ) / ( pr[ k + 1 ] - pr[ k ] ), rise )
	return ( o, rise )

mcache = {}
def blocked( x, z ):
	"""a carriageway, water or a place find-walls leaves to the map (bridges, tunnels, the map's own walls, quays, malls)"""
	E, N = x + OE, ON - z; tk = ( int( E // 1000 ), int( N // 1000 ) )
	if tk not in mcache: mcache[ tk ] = terr.masks( tk[ 0 ] * 1000, tk[ 1 ] * 1000, tk[ 0 ] * 1000 + 1000, tk[ 1 ] * 1000 + 1000 )
	road, built, wet = mcache[ tk ]; r, c = min( 999, int( tk[ 1 ] * 1000 + 1000 - N ) ), min( 999, int( E - tk[ 0 ] * 1000 ) )
	return bool( road[ r, c ] or built[ r, c ] or wet[ r, c ] )

found = []
for i, s in enumerate( S ):
	bx, bz = s[ 2 ], s[ 3 ]
	if key( bx, bz ) in starts: continue
	l = math.hypot( bx - s[ 0 ], bz - s[ 1 ] ) or 1; ux, uz = ( bx - s[ 0 ] ) / l, ( bz - s[ 1 ] ) / l
	best = None
	for j in near( bx, bz, GAP ):
		t = S[ j ]
		if j == i or key( t[ 0 ], t[ 1 ] ) in ends: continue # t must begin a wall (its start is no one's end)
		g = math.hypot( t[ 0 ] - bx, t[ 1 ] - bz )
		if g <= 1.0 or g > GAP: continue
		vl = math.hypot( t[ 2 ] - t[ 0 ], t[ 3 ] - t[ 1 ] ) or 1
		if ( ux * ( t[ 2 ] - t[ 0 ] ) + uz * ( t[ 3 ] - t[ 1 ] ) ) / vl < COS or ( ux * ( t[ 0 ] - bx ) + uz * ( t[ 1 ] - bz ) ) / g < COS: continue
		if best is None or g < best[ 0 ]: best = ( g, j )
	if best is None: continue
	g, j = best; t = S[ j ]; tx, tz = t[ 0 ], t[ 1 ]
	gx, gz = ( tx - bx ) / g, ( tz - bz ) / g; nx, nz = gz, - gx # high side: ( px - ax ) * dz - ( pz - az ) * dx > 0
	# no other wall lies along the gap already
	if any( k not in ( i, j ) and dseg( bx + gx * g / 2, bz + gz * g / 2, S[ k ] ) < 2.5 for k in near( bx + gx * g / 2, bz + gz * g / 2, 5 ) ): continue
	P, ok, rises, miss, last = [ ( bx, bz ) ], True, [], 0, False
	n = max( 1, int( math.ceil( g ) ) )
	for k in range( 1, n ):
		x, z = bx + gx * g * k / n, bz + gz * g * k / n
		f = face( x, z, nx, nz )
		if f is None or abs( f[ 0 ] ) > 3: # (one metre in eight may miss, never two in a row: a planter or the smeared lidar)
			miss += 1
			if last or miss > ( n - 1 ) / 8: ok = False; break
			last = True; continue
		last = False; rises.append( f[ 1 ] ); P.append( ( x + nx * f[ 0 ], z + nz * f[ 0 ] ) )
	if not ok or not rises: continue
	if any( blocked( x, z ) for x, z in P[ 1: ] ): continue
	P.append( ( tx, tz ) )
	# thin to every ~3 m, smoothed by a running mean of three
	Q = [ P[ 0 ] ] + [ ( sum( p[ 0 ] for p in P[ k - 1: k + 2 ] ) / 3, sum( p[ 1 ] for p in P[ k - 1: k + 2 ] ) / 3 ) for k in range( 3, len( P ) - 2, 3 ) ] + [ P[ - 1 ] ]
	found.append( { 'id': 'gap-%d-%d' % ( round( bx ), round( bz ) ), 'h': round( float( np.median( rises ) ), 1 ), 'why': 'close-gaps.py (Kaardipatrull mxoqqo19, 15 Dec 2026): a %.0f m gap between two find-walls pieces of one wall, lidar step %.1f..%.1f m all along it' % ( g, min( rises ), max( rises ) ), 'p': [ [ round( float( x ), 2 ), round( float( z ), 2 ) ] for x, z in Q ], 'stone': int( bool( s[ 4 ] & 1 and t[ 4 ] & 1 ) ), **( { 'wild': True } if s[ 4 ] & 2 and t[ 4 ] & 2 else {} ) } )
print( len( S ), 'segments,', len( found ), 'gaps closed' )
H = json.load( open( HF ) ) if os.path.exists( HF ) else []
have = { w[ 'id' ] for w in H }
tiles = set()
for w in found:
	print( ' ', w[ 'id' ], w[ 'h' ], len( w[ 'p' ] ), 'points', w[ 'why' ].split( ': ' )[ 1 ] )
	for x, z in w[ 'p' ]: tiles.add( ( int( ( x + OE ) // 1000 ), int( ( ON - z ) // 1000 ) ) )
print( 'tiles:', ' '.join( '%d,%d' % t for t in sorted( tiles ) ) )
if os.environ.get( 'WRITE' ):
	H = [ w for w in H if not w[ 'id' ].startswith( 'gap-' ) ] + found
	open( HF, 'w' ).write( '[\n' + ',\n'.join( '\t' + json.dumps( w, ensure_ascii = False ) for w in H ) + '\n]\n' )
	print( 'wrote', HF )
