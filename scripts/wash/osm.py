#!/usr/bin/env python3
# Car washes out of the OSM extract: python3 scripts/wash/osm.py Tallinn.osm.gz wash-osm.json
# Writes every amenity=car_wash (node or way), every fuel station that says it has a wash, and the buildings and drivable ways
# within 90 m of any of them, in game coordinates (x = E - 542000, z = 6589000 - N, L-EST97).
import sys, gzip, re, json
import numpy as np
from pyproj import Transformer
tr = Transformer.from_crs( 4326, 3301, always_xy = True )
F, OUT = sys.argv[ 1 ], sys.argv[ 2 ]
ids, lat, lon = [], [], []
ntag, ways = [], []
cur = None
NODE = re.compile( r'id="(\d+)".*? lat="([-\d.]+)" lon="([-\d.]+)"' ); TAG = re.compile( r'<tag k="([^"]*)" v="([^"]*)"' ); REF = re.compile( r'ref="(\d+)"' ); ID = re.compile( r'id="(\d+)"' )
def wash( t ): return t.get( 'amenity' ) == 'car_wash' or t.get( 'shop' ) == 'car_wash'
with gzip.open( F, 'rt', encoding = 'utf8' ) as f:
	for line in f:
		s = line.lstrip()
		if s.startswith( '<node' ):
			m = NODE.search( s ); ids.append( int( m.group( 1 ) ) ); lat.append( float( m.group( 2 ) ) ); lon.append( float( m.group( 3 ) ) )
			cur = None if s.rstrip().endswith( '/>' ) else { 'id': ids[ - 1 ], 'tags': {}, 'n': 1 }
		elif s.startswith( '<way' ): cur = { 'id': int( ID.search( s ).group( 1 ) ), 'tags': {}, 'nd': [] }
		elif s.startswith( '<nd' ) and cur is not None and 'nd' in cur: cur[ 'nd' ].append( int( REF.search( s ).group( 1 ) ) )
		elif s.startswith( '<tag' ) and cur is not None: m = TAG.search( s ); cur[ 'tags' ][ m.group( 1 ) ] = m.group( 2 ).replace( '&amp;', '&' )
		elif s.startswith( '</node' ):
			t = cur[ 'tags' ]
			if wash( t ) or t.get( 'amenity' ) == 'fuel': ntag.append( cur )
			cur = None
		elif s.startswith( '</way' ):
			t = cur[ 'tags' ]
			if wash( t ) or t.get( 'amenity' ) == 'fuel' or t.get( 'building' ) or ( t.get( 'highway' ) and t.get( 'highway' ) not in ( 'footway', 'cycleway', 'path', 'steps', 'pedestrian', 'platform', 'proposed', 'construction' ) and t.get( 'area' ) != 'yes' ): ways.append( cur )
			cur = None
		elif s.startswith( '<relation' ): cur = None
ids = np.array( ids ); o = np.argsort( ids ); ids = ids[ o ]
E, N = tr.transform( np.array( lon )[ o ], np.array( lat )[ o ] ); X = E - 542000; Z = 6589000 - N
def at( i ): k = np.searchsorted( ids, i ); return ( round( float( X[ k ] ), 2 ), round( float( Z[ k ] ), 2 ) ) if k < len( ids ) and ids[ k ] == i else None
def geom( w ): return [ p for p in ( at( i ) for i in w[ 'nd' ] ) if p ]
W, FU, B, H = [], [], [], []
for n in ntag:
	p = at( n[ 'id' ] ); e = { 'osm': 'n%d' % n[ 'id' ], 'p': p, 'tags': n[ 'tags' ] }
	( W if wash( n[ 'tags' ] ) else FU ).append( e )
for w in ways:
	g = geom( w ); t = w[ 'tags' ]
	if len( g ) < 2: continue
	if wash( t ): W.append( { 'osm': 'w%d' % w[ 'id' ], 'o': g, 'tags': t } )
	elif t.get( 'amenity' ) == 'fuel': FU.append( { 'osm': 'w%d' % w[ 'id' ], 'o': g, 'tags': t } )
	if t.get( 'building' ) and len( g ) > 3: B.append( ( w[ 'id' ], g, t.get( 'building' ) ) )
	elif t.get( 'highway' ): H.append( ( g, t.get( 'highway' ), t.get( 'service' ) or '' ) )
def mid( e ): return e[ 'p' ] if 'p' in e else ( sum( p[ 0 ] for p in e[ 'o' ] ) / len( e[ 'o' ] ), sum( p[ 1 ] for p in e[ 'o' ] ) / len( e[ 'o' ] ) )
C = np.array( [ mid( e ) for e in W + FU ] )
def near( g, r = 90 ):
	a = np.array( g ); m = a.mean( 0 ); R = np.abs( a - m ).max() + r
	return bool( ( ( np.abs( C[ :, 0 ] - m[ 0 ] ) < R ) & ( np.abs( C[ :, 1 ] - m[ 1 ] ) < R ) ).any() )
json.dump( { 'wash': W, 'fuel': FU, 'build': [ { 'id': i, 'o': g, 'b': b } for i, g, b in B if near( g ) ], 'ways': [ { 'o': g, 'h': h, 's': s } for g, h, s in H if near( g ) ] }, open( OUT, 'w' ) )
print( len( W ), 'washes', len( FU ), 'fuel', )
