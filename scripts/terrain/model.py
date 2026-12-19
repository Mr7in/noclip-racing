# The map's 5 m terrain (public/city/h_*.bin measured, s_*.bin smoothed) at its true place (18 Dec 2026). prepare-city.mjs rounds a
# pixel's centre, which lies half a cell off every node, up to the next node: the whole terrain stands 2.5 m too far east and 2.5 m too
# far north (measured against the 1 m lidar on slopes: median error 0.7 m as it is, 0.17 m moved back). world.js `centre` moves it back as
# a tile loads: node ( i, j ) = the mean of the four pixels round it, [ i, i + 1 ] x [ j, j + 1 ]. A script that wants the game's terrain reads it
# through `tile` here, never the .bin files themselves. The pixels past a tile's east and north edge come from the neighbours:
#   python3 scripts/terrain/model.py        -> public/terrain-edges.bin (after a map build, if manifest.terrain has no `centred`)
import os, zlib, json, functools, numpy as np
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ); CITY = ROOT + '/public/city'; S = 401; SEA = - 6
_M = json.load( open( CITY + '/manifest.json' ) )[ 'terrain' ]; CENTRED = _M.get( 'centred' ); NT = _M[ 'tiles' ]
TX0, TY0, NX, NY = _M.get( 'tx0', 0 ), _M.get( 'ty0', 0 ), _M.get( 'nx', NT ), _M.get( 'ny', NT ) # the frame since the west expansion: tiles from ( tx0, ty0 ), nx x ny of them
_SH = json.load( open( ROOT + '/public/sea-shallows.json' ) )
@functools.lru_cache( 60 )
def _raw( p, tx, ty ): # h in dm, s in half dm, as world.js has them before anything else is laid on (the shallow sea is sea)
	f = '%s/%s_%d_%d.bin' % ( CITY, p, tx, ty )
	if not os.path.exists( f ): return None
	a = np.fromfile( f, np.int16 ).astype( np.float32 ); l = _SH.get( '%d_%d' % ( tx, ty ), [] )
	if p == 's': a /= 2
	for i in range( 0, len( l ), 2 ): q = slice( l[ i ], l[ i ] + l[ i + 1 ] ); a[ q ] = SEA if p == 'h' else np.minimum( a[ q ], SEA )
	return a.reshape( S, S )
def _wide( p, tx, ty ):
	a = _raw( p, tx, ty )
	if a is None: return None
	w = np.pad( a, ( ( 0, 1 ), ( 0, 1 ) ), mode = 'edge' ); e, n, c = _raw( p, tx + 1, ty ), _raw( p, tx, ty + 1 ), _raw( p, tx + 1, ty + 1 )
	if e is not None: w[ :S, S ] = e[ :, 1 ]
	if n is not None: w[ S, :S ] = n[ 1 ]
	if c is not None: w[ S, S ] = c[ 1, 1 ]
	return w
@functools.lru_cache( 60 )
def tile( p, tx, ty ):
	"""metres, 401 x 401, row 0 south; None outside the map"""
	if CENTRED: a = _raw( p, tx, ty ); return None if a is None else a / 10
	w = _wide( p, tx, ty )
	if w is None: return None
	q = np.stack( [ w[ :-1, :-1 ], w[ :-1, 1: ], w[ 1:, :-1 ], w[ 1:, 1: ] ] )
	if p == 's': return q.mean( 0 ) / 10
	sea = q == SEA; n = sea.sum( 0 ) # the sea keeps its mark: two pixels of four; a single one does not pull the shore down
	return np.where( n >= 2, SEA, np.where( sea, 0, q ).sum( 0 ) / np.maximum( 1, 4 - n ) ) / 10
if __name__ == '__main__':
	out = []
	for ty in range( TY0, TY0 + NY ):
		for tx in range( TX0, TX0 + NX ):
			for p, k in ( ( 'h', 1 ), ( 's', 2 ) ):
				w = _wide( p, tx, ty ); v = np.round( np.concatenate( [ w[ :S, S ], w[ S, ::-1 ] ] ) * k ).astype( np.int32 ) # up the east edge, then west along the north one
				out.append( np.diff( v, prepend = 0 ).astype( np.int16 ) )
	b = np.concatenate( out ); b = np.concatenate( [ b.view( np.uint8 )[ ::2 ], b.view( np.uint8 )[ 1::2 ] ] ).tobytes(); z = zlib.compress( b, 9 ) # low bytes, then high bytes
	open( ROOT + '/public/terrain-edges.bin', 'wb' ).write( z ); print( NX * NY, 'tiles', len( b ), '->', len( z ), 'bytes' )
