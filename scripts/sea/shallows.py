# shallows.py: terrain nodes in the open sea that the terrain model has above water (Kaardipatrull, 14 Dec 2026).
# The lidar terrain marks the sea as -0.6 m, but in shallows and along flight lines it kept the water surface or the
# sea bed at 0.0..0.3 m: the sea sheet (-0.14 m) showed green land there (islands off Maarjamäe, speckles all over the bay).
# A node counts when it is at most 0.3 m and joined to the marked sea through nodes of at most 0.3 m (a
# 4-connected flood fill): low land behind a dune or a road stays land.
# Usage (after a map build, needs public/city/h_*.bin): python3 scripts/sea/shallows.py  -> public/sea-shallows.json
# { "tx_ty": [ first node, run length, ... ] } in the tile's own node order (row * 401 + column, as world.js reads h_*.bin).
import numpy as np, json, os
from scipy import ndimage
man = json.load( open( 'public/city/manifest.json' ) )[ 'terrain' ]
T, N = man[ 'tile' ], man[ 'tiles' ]; W = T * N + 1
H = np.full( ( W, W ), - 9999, np.int16 )
for tx in range( N ):
	for ty in range( N ):
		f = f'public/city/h_{tx}_{ty}.bin'
		if os.path.exists( f ): H[ ty * T : ty * T + T + 1, tx * T : tx * T + T + 1 ] = np.fromfile( f, np.int16 ).reshape( T + 1, T + 1 )
sea = ( H <= - 2 ) & ( H > - 9999 )
low = ( H <= 3 ) & ( H > - 9999 )
lab, _ = ndimage.label( low )
ids = np.unique( lab[ sea ] ); ids = ids[ ids > 0 ]
C = np.isin( lab, ids ) & ~ sea
out = {}
for tx in range( N ):
	for ty in range( N ):
		idx = np.flatnonzero( C[ ty * T : ty * T + T + 1, tx * T : tx * T + T + 1 ].ravel() )
		if not len( idx ): continue
		br = np.flatnonzero( np.diff( idx ) != 1 )
		st = np.concatenate( [ [ idx[ 0 ] ], idx[ br + 1 ] ] ); en = np.concatenate( [ idx[ br ], [ idx[ - 1 ] ] ] )
		out[ f'{tx}_{ty}' ] = [ int( v ) for p in zip( st, en - st + 1 ) for v in p ]
json.dump( out, open( 'public/sea-shallows.json', 'w' ), separators = ( ',', ':' ) )
print( 'shallow sea nodes', int( C.sum() ), 'tiles', len( out ) )
