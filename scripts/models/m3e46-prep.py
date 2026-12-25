# The E46 M3 came parked with its front wheels turned 20 degrees: both front hubs' nodes set straight ahead.
#   python3 -I m3e46-prep.py raw/tr-m3e46.glb raw/tr-m3e46-prep.glb
import sys, json, struct
d = open( sys.argv[ 1 ], 'rb' ).read(); n = struct.unpack( '<I', d[ 12:16 ] )[ 0 ]; j = json.loads( d[ 20:20 + n ] ); k = 0
for x in j[ 'nodes' ]:
	if ( x.get( 'name' ) or '' ).startswith( 'Empty' ) and abs( x.get( 'matrix', [ 0 ] * 16 )[ 2 ] ) > 0.3: x[ 'matrix' ] = [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0 ] + x[ 'matrix' ][ 12: ]; k += 1
assert k == 2, k
s = json.dumps( j, separators = ( ',', ':' ) ).encode(); s += b' ' * ( - len( s ) % 4 ); r = d[ 20 + n: ]
open( sys.argv[ 2 ], 'wb' ).write( struct.pack( '<III', 0x46546C67, 2, 20 + len( s ) + len( r ) ) + struct.pack( '<II', len( s ), 0x4E4F534A ) + s + r )
