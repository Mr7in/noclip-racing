# An added area's railway viaducts into src/structures-data.json (19 Dec 2026, Keila): the file holds the whole map's viaducts; an
# added area's own are built by themselves and appended, those whose outline's middle lies outside the old area (the old ones stay).
#   node scripts/prepare-structures.mjs <cache>/west.osm out/structs.json
#   STRUCTS=out/structs.json CITY_OUT=... node scripts/prepare-extra.mjs     (heights, piers and streets round each, see map-build.md)
#   python3 scripts/bridges/merge-structures.py out/structs.json
import json, sys, os
import numpy as np
from shapely.geometry import Polygon, Point
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
old = Polygon( [ ( e - 542000, 6589000 - n ) for e, n in json.load( open( ROOT + '/scripts/area-2026-12-05.json' ) ) ] )
new = Polygon( [ ( e - 542000, 6589000 - n ) for e, n in json.load( open( ROOT + '/scripts/area.json' ) ) ] )
F = ROOT + '/src/structures-data.json'; D = json.load( open( F ) ); W = json.load( open( sys.argv[ 1 ] ) )[ 'b' ]
mid = lambda b: Point( *np.mean( b.get( 'o0' ) or b[ 'o' ], 0 ) )
have = [ mid( b ) for b in D[ 'b' ] ]
add = [ b for b in W if new.contains( mid( b ) ) and not old.contains( mid( b ) ) and not any( mid( b ).distance( h ) < 5 for h in have ) ]
D[ 'b' ] += add
json.dump( D, open( F, 'w' ), separators = ( ',', ':' ) )
print( 'viaducts added', len( add ), [ ( [ round( v ) for v in np.mean( b[ 'o' ], 0 ) ], 'y' in b, len( b.get( 'p', [] ) ) ) for b in add ], '| now', len( D[ 'b' ] ) )
