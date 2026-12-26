# The sources of the speed limits (build-limits.py), as they are today.  python3 scripts/limits/fetch.py
#  .cache/osm/roads.json          OSM's ways and signs (ODbL), overpass.openstreetmap.fr
#  .cache/osm/tallinn-restr.json  the city's register of traffic restrictions, gis.tallinn.ee OPINFO/Liikluspiirangud
#  .cache/asu/                    settlements and their kind, Maa- ja Ruumiamet
import json, os, io, zipfile, urllib.request as U, urllib.parse as Q
os.makedirs( '.cache/osm', exist_ok = True ); os.makedirs( '.cache/asu', exist_ok = True )
get = lambda u, d = None: U.urlopen( U.Request( u, d, headers = { 'User-Agent': 'Mozilla/5.0 tallinn-racing' } ), timeout = 600 ).read()
q = '[out:json][timeout:600][maxsize:1000000000];(way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|service|road|track|pedestrian)$"](59.12,23.95,59.60,25.12);)->.w;(.w;.w>;);out body;node["traffic_sign"](59.12,23.95,59.60,25.12);out body;'
open( '.cache/osm/roads.json', 'wb' ).write( get( 'https://overpass.openstreetmap.fr/api/interpreter', Q.urlencode( { 'data': q } ).encode() ) )
F = []; B = 'https://gis.tallinn.ee/arcgis/rest/services/OPINFO/Liikluspiirangud/MapServer/0/query?where=1%3D1&outFields=*&outSR=3301&orderByFields=objectid&f=json&resultRecordCount=1000&resultOffset='
while True:
	r = json.loads( get( B + str( len( F ) ) ) ); F += r[ 'features' ]
	if not r[ 'features' ] or not r.get( 'exceededTransferLimit' ): break
json.dump( F, open( '.cache/osm/tallinn-restr.json', 'w' ) )
zipfile.ZipFile( io.BytesIO( get( 'https://geoportaal.maaamet.ee/docs/haldus_asustus/asustusyksus_shp.zip' ) ) ).extractall( '.cache/asu' ); print( len( F ), 'restrictions of the city' )
