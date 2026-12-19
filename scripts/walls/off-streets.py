# Street points beside a wall whose own height is off the bare ground (0.4 m+, DTM = folder of fetch-dtm.py): only these take walls.js' ground
# correction (liftData); every other street keeps the height it has. Writes src/wall-streets.json. Run it again after way-levels.json changes near walls.
#   DTM=.cache/dtm python3 scripts/walls/off-streets.py
import json, os, subprocess, sys, tempfile, rasterio
DTM = os.environ.get( 'DTM', '.cache/dtm' ); S = {}
def ground( x, z ):
	E, N = x + 542000, 6589000 - z; e, n = int( E // 5000 ) * 5, int( N // 5000 ) * 5
	s = '%d%d%d%d%d' % ( ( n - 5900 ) // 100, ( e - 200 ) // 100, ( n - 5900 ) % 100 // 10, ( e - 200 ) % 100 // 10, 1 + ( e % 10 >= 5 ) + 2 * ( n % 10 >= 5 ) )
	if s not in S:
		try: d = rasterio.open( '%s/%s.tif' % ( DTM, s ) ); S[ s ] = ( d.read( 1 ), ~ d.transform )
		except Exception: S[ s ] = None
	if S[ s ] is None: return None
	a, t = S[ s ]; c, r = ( int( v ) for v in t * ( E, N ) ); q = sorted( a[ max( 0, r - 1 ):r + 2, max( 0, c - 1 ):c + 2 ].ravel() )
	return float( q[ len( q ) // 2 ] ) if q and abs( q[ len( q ) // 2 ] ) < 400 else None
f = tempfile.mktemp(); subprocess.check_call( [ 'node', 'scripts/walls/off-streets.mjs', f ] ); A = json.load( open( f ) ); out = set(); right = 0
for w, kind, x, z, y, cv, moved, x0, z0 in A:
	g = ground( x, z )
	if g is None or abs( y - g ) >= 0.4: out.add( ( round( x, 1 ), round( z, 1 ) ) )
	elif abs( cv ) > 0.3: right += 1
json.dump( [ v for p in sorted( out ) for v in p ], open( 'src/wall-streets.json', 'w' ), separators = ( ',', ':' ) )
print( len( A ), 'points beside walls,', len( out ), 'off the bare ground,', right, 'right ones the correction would have moved' )
