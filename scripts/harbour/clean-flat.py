# Takes the flat quay zone of the published public/harbour.json back to the real port, without the photos (map health finds
# 13115,-5424 and 12950,-5559, 18 Dec 2026). build-harbour.py measured "within 300 m of the water" while a 1 m line of false
# water still ran round every zone's box (clean-water.py took the line away later, the flat zone it had made stayed): a 300 m
# band along Muuga's box, up to 3 km from the quays, was levelled and drawn as asphalt (villages, woods, fields), and the ramps
# to the two railway viaducts (ways 4371, 4811) were pressed flat, so both decks ended in a 4..7 m cliff.
#   python3 scripts/harbour/clean-flat.py [public/harbour.json]        needs public/city (node scripts/fetch-city.mjs)
# Muuga only (Vanasadam's flat zone has a hand polygon). New flat zone: the old one, within 300 m of the cleaned water, and on
# port land: the ground class map's paved / concrete areas at least 24 m across, with 30 m round them (the quays' edges); dunes and the
# beach east of the port stay sand and meadow. Nodes off it go back to the terrain model, blended over 25 m inside its edge.
import sys, json, zlib, base64, glob, io, numpy as np
from PIL import Image
from scipy import ndimage as nd
P = sys.argv[ 1 ] if len( sys.argv ) > 1 else 'public/harbour.json'
h = json.load( open( P ) ); GE, GN, CH = 40500, 5993000, 250; E0, N0, E1, N1 = 552750, 6594250, 557000, 6597500
off = ( CH * CH + 7 ) // 8; W, H = E1 - E0, N1 - N0  # arrays: row 0 = south
Wt, Zn, Fl = ( np.zeros( ( H, W ), bool ) for _ in range( 3 ) ); C = np.full( ( H, W ), 255, np.uint8 ); keys = []
def at( k ): a, b = map( int, k.split( '_' ) ); e, n = GE + a * CH, GN + b * CH; return ( slice( n - N0, n - N0 + CH ), slice( e - E0, e - E0 + CH ) ) if E0 <= e < E1 and N0 <= n < N1 else None
for k, v in h[ 'chunks' ].items():
	s = at( k )
	if not s: continue
	b = np.frombuffer( zlib.decompress( base64.b64decode( v ) ), np.uint8 ); keys.append( k )
	for i, T in enumerate( ( Wt, Zn, Fl ) ): T[ s ] = np.unpackbits( b[ i * off:( i + 1 ) * off ] )[ :CH * CH ].reshape( CH, CH )
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for l in open( f ):
		k, j = l.split( '\t', 1 ); s = at( k )
		if s:
			g = json.loads( j ).get( 'gc' )
			if g: C[ s ] = np.array( Image.open( io.BytesIO( base64.b64decode( g ) ) ) )[ ::2, ::2, 0 ][ ::-1 ]
Wt &= Zn
disk = lambda r: np.hypot( *np.mgrid[ -r:r + 1, -r:r + 1 ] ) <= r
Ev = E0 + np.arange( W )[ None, : ]
port = np.isin( C, ( 6, 7, 12 ) ) | ( C == 255 ) & ( ( Ev < 555500 ) | ( Ev >= 556750 ) )  # (255: a square with no street chunk; those on the beach are beach)
core = nd.distance_transform_edt( np.pad( port, 1, mode = 'edge' ) )[ 1:-1, 1:-1 ] > 12
dw = nd.distance_transform_edt( ~ Wt )
port = ( nd.distance_transform_edt( ~ core ) < 12 + 30 ) | ( dw < 60 ) & ( Ev < 555400 )  # the narrow piers too
new = Fl & ~ Wt & ( dw < 300 ) & port
lab, n = nd.label( new ); sz = nd.sum( new, lab, range( 1, n + 1 ) ); new = np.isin( lab, np.where( sz > 2000 )[ 0 ] + 1 )
print( 'flat zone m2', int( Fl.sum() ), '->', int( new.sum() ) )
for k in keys:
	s = at( k )
	h[ 'chunks' ][ k ] = base64.b64encode( zlib.compress( b''.join( np.packbits( T[ s ].astype( np.uint8 ).ravel() ).tobytes() for T in ( Wt | 0, Zn, new ) ), 9 ) ).decode()
Image.fromarray( ( np.dstack( [ new * 255, Fl * 160, Wt * 255 ] ) ).astype( np.uint8 )[ ::-2, ::2 ] ).save( '/tmp/flat.png' )
# the terrain nodes: ( index, height dm or -9999, smoothed dm ); 2 km tiles from E 526000, N 6570000
ind = nd.distance_transform_edt( new | Wt ); w = np.clip( ind / 25, 0, 1 ); near = nd.distance_transform_edt( ~ ( new | Wt ) ) < 12
S = 401; gone = kept = 0
for t, L in list( h[ 'nodes' ].items() ):
	tx, ty = map( int, t.split( '_' ) )
	if tx < 13: continue
	raw = np.fromfile( f'public/city/h_{t}.bin', np.int16 ); sm = np.fromfile( f'public/city/s_{t}.bin', np.int16 ) / 2; out = []
	for i in range( 0, len( L ), 3 ):
		q, hv, sv = L[ i:i + 3 ]; x = 526000 + tx * 2000 + q % S * 5 - E0; y = 6570000 + ty * 2000 + q // S * 5 - N0
		x = min( max( x, 0 ), W - 1 ); y = min( max( y, 0 ), H - 1 )
		old = int( raw[ q ] ); sea = hv == - 6 or ( hv != - 9999 and old <= - 2 ) or sv <= - 2
		if sea: out += [ q, hv, sv ]; kept += 1; continue
		if not near[ y, x ]: gone += 1; continue
		f = float( w[ y, x ] ); kept += 1
		if f < 1: sv = round( sv * f + float( sm[ q ] ) * ( 1 - f ), 1 ); hv = hv if hv == - 9999 else int( round( hv * f + old * ( 1 - f ) ) )
		out += [ q, hv, sv ]
	if out: h[ 'nodes' ][ t ] = out
	else: del h[ 'nodes' ][ t ]
print( 'nodes back to the terrain model', gone, 'kept', kept )
json.dump( h, open( P, 'w' ), separators = ( ',', ':' ) )
