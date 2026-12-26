# The museum's old houses the map has a block for -> scripts/evm/houses.json: [ OSM id, name, outline, the ground at its walls ]  (after build.py; needs .cache/evm/osm.xml)
# Heights: the map's own terrain, read by scripts/evm/ground.json (made in the running game: W.heightRaw at every outline's corners). New and private houses stay the map's.
import json, os, sys, numpy as np
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = HERE + '/../../'
import xml.etree.ElementTree as ET
from pyproj import Transformer
from shapely.geometry import Polygon
NOT = { '26854894', '26854955', '26854980', '26855350', '26855424', '26855441', '26855449', '26855475', '26855480', '26855482', '1133061460', '1133061461', '26920100', '26854928', '26854946', '26855512', '226603173', '228907575' } # the last three are built elsewhere: Sutlepa chapel (scripts/landmarks/churches.py), the swing ground's shelter and Ülendi mill (evm2.py)'s
T = Transformer.from_crs( 4326, 3301, always_xy = True ); R = ET.parse( ROOT + '.cache/evm/osm.xml' ).getroot(); N = {}
for n in R.iter( 'node' ): e, q = T.transform( float( n.get( 'lon' ) ), float( n.get( 'lat' ) ) ); N[ n.get( 'id' ) ] = ( e - 542000, 6589000 - q )
P = json.load( open( ROOT + 'src/evm-data.json' ) )[ 'P' ]; M = Polygon( list( zip( P[ ::2 ], P[ 1::2 ] ) ) ); out = []
Y = json.load( open( ROOT + '.cache/evm/ground.json' ) ) if len( sys.argv ) < 2 else {}
for w in R.iter( 'way' ):
	g = { k.get( 'k' ): k.get( 'v' ) for k in w.iter( 'tag' ) }; p = [ N[ q.get( 'ref' ) ] for q in w.iter( 'nd' ) ]; i = w.get( 'id' )
	if 'building' not in g or g[ 'building' ] in ( 'tent', 'roof' ) or i in NOT or len( p ) < 4 or not M.contains( Polygon( p ).centroid ): continue
	out.append( [ i, g.get( 'name', '' ), [ round( v, 2 ) for q in p[ :-1 ] for v in q ], Y.get( i, 0 ) ] )
json.dump( out, open( HERE + '/houses.json', 'w' ), separators = ( ',', ':' ), ensure_ascii = False ); print( len( out ), 'houses' )
