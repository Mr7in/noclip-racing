# What else hangs on the posts that carry a light: heads seen from the side or the back and the pedestrians' small lights, read off every photo that shows the post's own light
# (its box is the ruler: 0.98 m high).   python3 scripts/signals/sides.py   -> .cache/sig/sides.json  { "approach#item": [ { k, dx, dy, n, of, w, h, img } ] }
import json, glob, os, sys, collections, numpy as np
sys.path.insert( 0, 'scripts/signals' ); import pose as Po
KIND = lambda v: None if not v.startswith( 'object--traffic-light' ) else ( 'ped' if 'pedestrians' in v else 'cyc' if 'cyclists' in v else 'car' if 'general' in v else None, v.rsplit( '-', 1 )[ 1 ] )
def boxes( i ):
	d = Po.det( i ); return [ ( KIND( q[ 'v' ] ), q[ 'b' ] ) for q in ( d or {} ).get( 'data', [] ) if KIND( q[ 'v' ] ) and KIND( q[ 'v' ] )[ 0 ] ], ( d or {} ).get( 'pose' ) or {}
if __name__ == '__main__':
	out = {}; n = 0
	for f in sorted( glob.glob( '.cache/sig/a/j*.json' ) ):
		for a in json.load( open( f ) ):
			if not a[ 'shot' ]: continue
			for p in a[ 'planes' ]:
				for t in p[ 'items' ]:
					if t[ 'k' ] != 'light' or t[ 'y' ] > 3.7: continue
					S = []; seen = 0
					for i, b in t[ 'det' ].items():
						try: B, ps = boxes( i )
						except Exception: continue
						ar = ( ps.get( 'width' ) or 4 ) / ( ps.get( 'height' ) or 3 ); hh = b[ 3 ] - b[ 1 ]
						if hh < .012: continue
						seen += 1; m = .98 / hh
						for ( k, w ), q in B:
							dx = ( ( q[ 0 ] + q[ 2 ] ) - ( b[ 0 ] + b[ 2 ] ) ) / 2 * ar * m; dy = - ( ( q[ 1 ] + q[ 3 ] ) - ( b[ 1 ] + b[ 3 ] ) ) / 2 * m; h = ( q[ 3 ] - q[ 1 ] ) * m
							if abs( dx ) < .9 and abs( dy ) < 1.7 and .4 < h < 1.45 and not ( w == 'front' and k == 'car' ) and abs( dx ) + abs( dy ) > .12: S.append( ( k, w, dx, dy, ( q[ 2 ] - q[ 0 ] ) * ar * m, h, i, hh ) )
					G = [] # the same thing over the photos
					for s in sorted( S, key = lambda s: - s[ 7 ] ):
						g = next( ( g for g in G if abs( np.mean( [ q[ 2 ] for q in g ] ) - s[ 2 ] ) < .35 and abs( np.mean( [ q[ 3 ] for q in g ] ) - s[ 3 ] ) < .4 and s[ 6 ] not in [ q[ 6 ] for q in g ] ), None )
						if g: g.append( s )
						else: G.append( [ s ] )
					G = [ g for g in G if len( g ) >= 2 or seen == 1 ]
					if G: out[ '%s/%d#%d' % ( os.path.basename( f )[ :-5 ], a[ 'i' ], t[ 'id' ] ) ] = [ dict( k = collections.Counter( ( q[ 0 ], q[ 1 ] ) for q in g ).most_common( 2 ), dx = round( float( np.median( [ q[ 2 ] for q in g ] ) ), 2 ), dy = round( float( np.median( [ q[ 3 ] for q in g ] ) ), 2 ), w = round( float( np.median( [ q[ 4 ] for q in g ] ) ), 2 ), h = round( float( np.median( [ q[ 5 ] for q in g ] ) ), 2 ), n = len( g ), of = seen, img = g[ 0 ][ 6 ] ) for g in G ]
					n += 1
	json.dump( out, open( '.cache/sig/sides.json', 'w' ) ); print( n, 'posts,', len( out ), 'with more;', collections.Counter( tuple( g[ 'k' ][ 0 ][ 0 ] ) for v in out.values() for g in v ) )
	V = [ g for v in out.values() for g in v ]
	for k in ( [ 'ped', 'side' ], [ 'ped', 'front' ], [ 'car', 'side' ], [ 'car', 'back' ] ): q = [ g for g in V if list( g[ 'k' ][ 0 ][ 0 ] ) == k ]; print( k, len( q ), { m: [ round( float( v ), 2 ) for v in np.percentile( [ g[ m ] for g in q ], [ 10, 50, 90 ] ) ] for m in ( 'dx', 'dy', 'w', 'h' ) } if q else '' )
