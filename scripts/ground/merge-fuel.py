# An added area's fuel stations into src/fuel-data.json (19 Dec 2026, the west): fuel.py with OSM_FILE=<extract> FUEL_OUT=<file>, then
#   python3 scripts/ground/merge-fuel.py <file>
# Roofs whose middle lies outside the old area (scripts/area-2026-12-05.json) and inside the play area are added; the old ones stay
# as they are, so their stations keep their keys (fuel-stations.js: a 64 m grid and the chain).
import json, sys, os
from shapely.geometry import Polygon, Point
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
old = Polygon( [ ( e - 542000, 6589000 - n ) for e, n in json.load( open( ROOT + '/scripts/area-2026-12-05.json' ) ) ] )
new = Polygon( [ ( e - 542000, 6589000 - n ) for e, n in json.load( open( ROOT + '/scripts/area.json' ) ) ] )
F = ROOT + '/src/fuel-data.json'; D = json.load( open( F ) ); W = json.load( open( sys.argv[ 1 ] ) )
add = [ r for r in W if new.contains( Point( *r[ 'c' ] ) ) and not old.contains( Point( *r[ 'c' ] ) ) and not any( Point( *r[ 'c' ] ).distance( Point( *q[ 'c' ] ) ) < 3 for q in D ) ]
json.dump( D + add, open( F, 'w' ), separators = ( ',', ':' ) )
print( 'roofs added', len( add ), sorted( set( r[ 'n' ] for r in add ) ), '| now', len( D ) + len( add ) )
for r in add: print( '  ', r[ 'n' ], [ round( v ) for v in r[ 'c' ] ], 'auto' if r.get( 'auto' ) else '' )
