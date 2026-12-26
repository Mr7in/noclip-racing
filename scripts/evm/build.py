# The Open Air Museum's paths and farms -> src/evm-data.json (Martin, 26 Dec 2026). python3 scripts/evm/build.py
#   P: the museum's ground (OSM, from the cadastre).  W: [ width, surface, x, z, x, z ... ] of every path in it.  S: [ name, x, z, r ] of the farms and houses one can visit
# Widths: read off the 10 cm orthophoto of 2023 (scripts/evm/width.py), the median of where the gravel shows between the crowns; paths it cannot see are 2.2 m.
# Surfaces are roads.js's: 2 gravel, 3 earth, 4 grass. The map had every path 2.4 m wide and the untagged ones in paving slabs.
import json, os, subprocess, xml.etree.ElementTree as ET
from pyproj import Transformer
from shapely.geometry import Polygon, LineString
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = HERE + '/../../'; C = ROOT + '.cache/evm/'; os.makedirs( C, exist_ok = True )
if not os.path.exists( C + 'osm.xml' ): subprocess.run( [ 'curl', '-s', '-f', '-m', '120', '-o', C + 'osm.xml', 'https://api.openstreetmap.org/api/0.6/map?bbox=24.626,59.4265,24.650,59.4375' ], check = True )
T = Transformer.from_crs( 4326, 3301, always_xy = True ); R = ET.parse( C + 'osm.xml' ).getroot(); N = {}
for n in R.iter( 'node' ): e, q = T.transform( float( n.get( 'lon' ) ), float( n.get( 'lat' ) ) ); N[ n.get( 'id' ) ] = ( e - 542000, 6589000 - q )
W = { w.get( 'id' ): ( [ N[ q.get( 'ref' ) ] for q in w.iter( 'nd' ) ], { k.get( 'k' ): k.get( 'v' ) for k in w.iter( 'tag' ) } ) for w in R.iter( 'way' ) }
M = Polygon( W[ '101983996' ][ 0 ] )
WIDE = { 78218272: 4.6, 78215143: 4.0, 1056415030: 3.8, 78215175: 3.4, 78215150: 3.2, 222525297: 3.2, 1056420061: 3.8, 222525296: 3.6, 78218265: 3.4, 78218284: 3.2, 1202318754: 4.2, 78215164: 4.8, 78215154: 3.4, 78218254: 4.0,
	78218268: 3.4, 1202320331: 2.6, 78218278: 2.8, 78218262: 4.0, 417172280: 2.8, 417169860: 3.4, 767893499: 3.4, 78218259: 3.6, 1056415475: 2.8, 1549471680: 2.8, 128961825: 2.4 } # (222525296 and 78218265 run along open gravel: their neighbours' width)
out = []
for i, ( p, g ) in W.items():
	h = g.get( 'highway' )
	if h not in ( 'footway', 'path', 'track' ) or len( p ) < 2: continue
	L = LineString( p )
	if L.intersection( M.buffer( 3 ) ).length < L.length * .6: continue
	s = g.get( 'surface' ); sf = 4 if s == 'grass' else 3 if s in ( 'dirt', 'ground' ) or ( h == 'path' and not s ) else 2
	out.append( [ WIDE.get( int( i ), 2.2 ), sf ] + [ round( v, 1 ) for q in L.simplify( .25 ).coords for v in q ] )
SITES = [ ( 'Sassi-Jaani', '26855066', 48 ), ( 'Köstriaseme', '26855037', 40 ), ( 'Nuki', '26855328', 32 ), ( 'Kolu kõrts', '26855182', 42 ), ( 'Sepa', '26855253', 38 ), ( 'Kuie koolimaja', '26855485', 36 ), ( 'Pritsikuur', '26855508', 30 ), ( 'Sutlepa kabel', '26855512', 36 ),
	( 'Kutsari-Härjapea', '222525295', 44 ), ( 'Pulga', '26855175', 40 ), ( 'Nätsi tuulik', '228768987', 40 ), ( 'Kahala vesiveski', '26855477', 32 ), ( 'Roosta', '26855394', 32 ), ( 'Kolga', '26855428', 36 ), ( 'Jaagu', '26855473', 32 ), ( 'Aarte', '26855446', 36 ), ( 'Võrgukuurid', '26919881', 30 ),
	( 'Kalma tuulik', '921824767', 36 ), ( 'Rusi', '26855392', 40 ), ( 'Ritsu', '26855414', 36 ), ( 'Jüri-Jaagu', '26889187', 34 ), ( 'Šveitsi villa', '26855441', 32 ), ( 'Kolhoosi kortermaja', '1133061462', 36 ), ( 'Kerase', '26855469', 36 ) ]
S = []
for n, i, r in SITES: c = Polygon( W[ i ][ 0 ] ).centroid; d = min( LineString( list( zip( w[ 2::2 ], w[ 3::2 ] ) ) ).distance( c ) for w in out if w[ 0 ] > 2.3 ); S.append( [ n, round( c.x ), round( c.y ), r ] ); print( n, 'nearest wide path %.0f m' % d, '' if d < r - 6 else '  <-- too far' )
for n, x, z, r in ( ( 'Saaremaa tuulikud', -6054, 48, 38 ), ( 'Kiigeplats', -5740, 18, 34 ) ): S.append( [ n, x, z, r ] ) # (evm2.py)
json.dump( { 'P': [ round( v ) for q in M.simplify( 2 ).exterior.coords[ :-1 ] for v in q ], 'W': out, 'S': S }, open( ROOT + 'src/evm-data.json', 'w' ), separators = ( ',', ':' ), ensure_ascii = False )
print( len( out ), 'paths', round( sum( LineString( list( zip( w[ 2::2 ], w[ 3::2 ] ) ) ).length for w in out ) ), 'm', os.path.getsize( ROOT + 'src/evm-data.json' ), 'bytes' )
