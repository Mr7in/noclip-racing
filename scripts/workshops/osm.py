#!/usr/bin/env python3
# Car repair workshops out of the OSM extract: python3 scripts/workshops/osm.py Tallinn.osm.gz shops-osm.json
# (or an Overpass XML answer for the west, gzipped: west-repair.osm.gz; the query is in .claude/rules/tuning.md, stage 3b)
# (the bbbike extract, as scripts/wash/osm.py). Writes every shop=car_repair with a name (node or way) and the buildings and
# drivable ways within 90 m of any of them, in game coordinates (x = E - 542000, z = 6589000 - N, L-EST97).
import sys, gzip, re, json
import numpy as np
from pyproj import Transformer
tr = Transformer.from_crs( 4326, 3301, always_xy = True )
F, OUT = sys.argv[ 1 ], sys.argv[ 2 ]
ids, lat, lon = [], [], []
ntag, ways = [], []
cur = None
NODE = re.compile( r'id="(\d+)".*? lat="([-\d.]+)" lon="([-\d.]+)"' ); TAG = re.compile( r'<tag k="([^"]*)" v="([^"]*)"' ); REF = re.compile( r'ref="(\d+)"' ); ID = re.compile( r'id="(\d+)"' )
NOWAY = ( 'footway', 'cycleway', 'path', 'steps', 'pedestrian', 'platform', 'proposed', 'construction', 'bridleway', 'corridor', 'elevator' )
def shop( t ): return t.get( 'shop' ) == 'car_repair' # with or without a name: the door says AUTOREMONT (20 Dec 2026)
with gzip.open( F, 'rt', encoding = 'utf8' ) as f:
	for line in f:
		s = line.lstrip()
		if s.startswith( '<node' ):
			m = NODE.search( s ); ids.append( int( m.group( 1 ) ) ); lat.append( float( m.group( 2 ) ) ); lon.append( float( m.group( 3 ) ) )
			cur = None if s.rstrip().endswith( '/>' ) else { 'id': ids[ - 1 ], 'tags': {} }
		elif s.startswith( '<way' ): cur = { 'id': int( ID.search( s ).group( 1 ) ), 'tags': {}, 'nd': [] }
		elif s.startswith( '<nd' ) and cur is not None and 'nd' in cur: cur[ 'nd' ].append( int( REF.search( s ).group( 1 ) ) )
		elif s.startswith( '<tag' ) and cur is not None: m = TAG.search( s ); cur[ 'tags' ][ m.group( 1 ) ] = m.group( 2 ).replace( '&amp;', '&' ).replace( '&quot;', '"' )
		elif s.startswith( '</node' ):
			if shop( cur[ 'tags' ] ): ntag.append( cur )
			cur = None
		elif s.startswith( '</way' ):
			t = cur[ 'tags' ]
			if shop( t ) or t.get( 'building' ) or ( t.get( 'highway' ) and t.get( 'highway' ) not in NOWAY and t.get( 'access' ) not in ( 'private', 'no' ) ): ways.append( cur )
			cur = None
		elif s.startswith( '<relation' ): cur = None
ids = np.array( ids ); o = np.argsort( ids ); ids = ids[ o ]
E, N = tr.transform( np.array( lon )[ o ], np.array( lat )[ o ] ); X = E - 542000; Z = 6589000 - N
def at( i ): k = np.searchsorted( ids, i ); return ( round( float( X[ k ] ), 2 ), round( float( Z[ k ] ), 2 ) ) if k < len( ids ) and ids[ k ] == i else None
def geom( w ): return [ p for p in ( at( i ) for i in w[ 'nd' ] ) if p ]
S, B, H = [], [], []
for n in ntag: S.append( { 'osm': 'n%d' % n[ 'id' ], 'p': at( n[ 'id' ] ), 'tags': n[ 'tags' ] } )
for w in ways:
	g = geom( w ); t = w[ 'tags' ]
	if len( g ) < 2: continue
	if shop( t ): S.append( { 'osm': 'w%d' % w[ 'id' ], 'p': ( round( sum( p[ 0 ] for p in g ) / len( g ), 2 ), round( sum( p[ 1 ] for p in g ) / len( g ), 2 ) ), 'tags': t } )
	if t.get( 'building' ) and len( g ) > 3: B.append( ( w[ 'id' ], g ) )
	elif t.get( 'highway' ): H.append( ( g, t.get( 'highway' ), t.get( 'service' ) or '', t.get( 'name' ) or '' ) )
C = np.array( [ e[ 'p' ] for e in S ] )
def near( g, r = 90 ):
	a = np.array( g ); m = a.mean( 0 ); R = np.abs( a - m ).max() + r
	return bool( ( ( np.abs( C[ :, 0 ] - m[ 0 ] ) < R ) & ( np.abs( C[ :, 1 ] - m[ 1 ] ) < R ) ).any() )
json.dump( { 'shops': S, 'build': [ { 'id': i, 'o': g } for i, g in B if near( g ) ], 'ways': [ { 'o': g, 'h': h, 's': s, 'n': n } for g, h, s, n in H if near( g ) ] }, open( OUT, 'w' ) )
print( len( S ), 'workshops' )
