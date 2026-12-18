# Football pitches of the OSM extract as rectangles in game metres (x = E - 542000, z = 6589000 - N):
#   python3 scripts/drift/osm-all.py Tallinn.osm.gz all.pkl ; python3 scripts/football/osm.py all.pkl pitches.json
# leisure=pitch with sport soccer / five-a-side / futsal (or multi with a football name), a closed outline that fills its own
# smallest rectangle (85 %+), 22..125 m long. { id, x, z, a (the long axis, rad from +x towards +z), l, w, s (surface), n (name) }
import sys, json, math, pickle
from shapely.geometry import Polygon
D = pickle.load( open( sys.argv[ 1 ], 'rb' ) )
out = []
for wid, ( pts, t ) in D[ 'ways' ].items():
	if t.get( 'leisure' ) != 'pitch': continue
	sp = t.get( 'sport', '' )
	if not any( k in sp for k in ( 'soccer', 'five-a-side', 'futsal' ) ): continue
	if len( pts ) < 4 or pts[ 0 ] != pts[ - 1 ]: continue
	P = Polygon( pts )
	if not P.is_valid or P.area < 300: continue
	R = P.minimum_rotated_rectangle; c = list( R.exterior.coords )
	e = [ ( math.hypot( c[ i + 1 ][ 0 ] - c[ i ][ 0 ], c[ i + 1 ][ 1 ] - c[ i ][ 1 ] ), i ) for i in range( 4 ) ]
	l, i = max( e ); w = min( e )[ 0 ]
	if P.area / R.area < 0.85 or not 22 <= l <= 125 or w < 12: continue
	if not ( - 16000 < R.centroid.x < 20000 and - 17000 < R.centroid.y < 19000 ): continue
	a = math.atan2( c[ i + 1 ][ 1 ] - c[ i ][ 1 ], c[ i + 1 ][ 0 ] - c[ i ][ 0 ] )
	out.append( dict( id = wid, x = R.centroid.x, z = R.centroid.y, a = a, l = l, w = w, s = t.get( 'surface', '' ), n = t.get( 'name', '' ) ) )
json.dump( out, open( sys.argv[ 2 ], 'w' ) )
print( len( out ), 'pitches' )
