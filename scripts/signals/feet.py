# Is every post's foot on an island, a pavement or grass, not on the asphalt? The base map's areas (type 4 = carriageway, 2 = island ...) and
# src/hand-islands.json.   python3 scripts/signals/feet.py      exits 1 when a foot stands on bare carriageway
import sys, json
from shapely.geometry import Polygon, Point
sys.path.insert( 0, 'scripts/paint' ); import citydata as C
D = json.load( open( 'src/signals-data.json' ) ); HI = [ ( h[ 'id' ], Polygon( list( zip( h[ 'p' ][ ::2 ], h[ 'p' ][ 1::2 ] ) ) ) ) for h in json.load( open( 'src/hand-islands.json' ) ) ]
bad = 0
for n, j in D.items():
	x, z = j[ 'c' ]; A = []
	for cx, cy, d in C.chunks( box = ( 542000 + x - 90, 6589000 - z - 90, 542000 + x + 90, 6589000 - z + 90 ) ):
		for a in d.get( 'a', [] ):
			t = a[ 0 ]; f = a[ 1 ] if isinstance( a[ 1 ], list ) else a[ 2 ]; f = f[ 0 ] if f and isinstance( f[ 0 ], list ) else f; holes = []
			if len( f ) >= 6: A.append( ( t, Polygon( list( zip( f[ ::2 ], f[ 1::2 ] ) ) ).buffer( 0 ), a ) )
	for i, G in enumerate( j[ 'gantries' ] ):
		if G.get( 'bare' ): continue
		for q in G[ 'posts' ]:
			if len( q ) > 2: continue
			p = Point( *q[ :2 ] ); T = sorted( { t for t, g, _ in A if g.contains( p ) } ); H = [ k for k, g in HI if g.buffer( .05 ).contains( p ) ]
			on = bool( H ) or any( t != 4 for t in T ) or not T; bad += not on
			print( n, i, q, T, H, '' if on else 'ON THE ASPHALT' )
print( bad, 'on the asphalt' ); sys.exit( bad > 0 )
