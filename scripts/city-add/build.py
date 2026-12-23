# Makes a small addition to the live map: the files of public/city that differ from the map city.json names, as one archive in git that
# scripts/fetch-city.mjs lays over the downloaded map. No upload to R2 is needed for it.
#   python3 scripts/city-add/build.py <folder of the map without the addition> <name>
# (several additions: the folder is the map WITH the earlier ones, so every archive holds only its own; they are laid on in city.json's order)
# Vasalemma (20 Dec 2026): the quarry lakes round the rallycross track stand at 21.7 m, as in the dry summers the track was raced in (the
# 2016 lidar: 21.9; the map's model has 22.9, which puts the causeway under water).
import sys, os, json, filecmp, subprocess, hashlib
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.join( HERE, '..', '..' ); CITY = ROOT + '/public/city'; OLD, NAME = sys.argv[ 1 : 3 ]
# The map's own raceway ways there lie under the track src/vasalemma.js draws: they are cut back to its edge (their forest half, south of the track, stays a road)
import numpy as np
from scipy.spatial import cKDTree
T = json.load( open( ROOT + '/src/vasalemma-data.json' ) ); TP = np.array( T[ 'P' ] ); TH = np.maximum( T[ 'hl' ], T[ 'hr' ] ); TT = cKDTree( TP ); TJ = np.array( T[ 'ex' ][ 'joker' ] )
WAYS = { 51868, 51866, 54487, 7099, 15607 }; GONE = { 54488 } # (54488: the joker)
def on( x, z, m = 1.0 ): d, i = TT.query( [ x, z ] ); return d < TH[ i ] + m
def trim( w ):
	if len( w ) < 13: return [ w ]
	if w[ 12 ] in GONE: return []
	if w[ 12 ] not in WAYS: return [ w ]
	xz = np.array( w[ 7 ] ).reshape( -1, 2 ); y = w[ 9 ]; out = []; run = []
	# a point every metre, so a cut falls at the track's edge
	s = np.r_[ 0, np.cumsum( np.hypot( *np.diff( xz, axis = 0 ).T ) ) ]; t = np.unique( np.r_[ s, np.arange( 0, s[ -1 ], 1.0 ) ] ); x_, z_ = np.interp( t, s, xz[ :, 0 ] ), np.interp( t, s, xz[ :, 1 ] ); y_ = np.interp( t, s, y ) if y else None; node = np.isin( t, s )
	dry = np.array( [ not on( a, b ) for a, b in zip( x_, z_ ) ] )
	if dry.all(): return [ w ]
	def put():
		keep = [ q for k, q in enumerate( run ) if node[ q ] or k in ( 0, len( run ) - 1 ) ]
		if len( keep ) < 2 or t[ keep[ -1 ] ] - t[ keep[ 0 ] ] < 6: return
		v = json.loads( json.dumps( w ) ); v[ 7 ] = [ round( float( c ), 2 ) for q in keep for c in ( x_[ q ], z_[ q ] ) ]
		if y: v[ 9 ] = [ round( float( y_[ q ] ), 2 ) for q in keep ]
		if v[ 11 ]: v[ 11 ][ 1 ] = round( v[ 11 ][ 1 ] + float( t[ keep[ 0 ] ] ), 2 )
		out.append( v )
	for q in range( len( t ) ):
		if dry[ q ]: run.append( q )
		else: put(); run = []
	put(); return out
n = 0
for px in ( 474, 475 ) if NAME.startswith( 'vasalemma' ) else ():
	for py in ( 572, 573 ):
		f = '%s/pk_o_%d_%d.txt' % ( CITY, px, py ); out = []
		for line in open( f, encoding = 'utf8' ):
			k, _, v = line.rstrip( '\n' ).partition( '\t' )
			if k in ( '1901_2290', '1900_2291', '1901_2291', '1902_2291', '1901_2292', '1902_2292' ):
				d = json.loads( v )
				for w in d.get( 'wt', [] ):
					if w[ 0 ] == 22.9: w[ 0 ] = 21.7; n += 1
				d[ 'w' ] = [ v for w in d[ 'w' ] for v in trim( w ) ]
				if d.get( 'j' ): d[ 'j' ] = [ c for q in range( 0, len( d[ 'j' ] ), 5 ) if not on( *d[ 'j' ][ q : q + 2 ], 0 ) for c in d[ 'j' ][ q : q + 5 ] ]
				if d.get( 'jp' ): # junction hulls, and their list beside them
					k_ = [ not any( on( h[ q ], h[ q + 1 ], 0 ) for q in range( 1, len( h ) - 1, 2 ) ) for h in d[ 'jp' ] ]
					if len( d.get( 'jb' ) or [] ) == len( k_ ): d[ 'jb' ] = [ b for b, o in zip( d[ 'jb' ], k_ ) if o ]
					d[ 'jp' ] = [ h for h, o in zip( d[ 'jp' ], k_ ) if o ]
				v = json.dumps( d, separators = ( ',', ':' ), ensure_ascii = False )
			out.append( k + '\t' + v + '\n' )
		open( f, 'w', encoding = 'utf8' ).write( ''.join( out ) )
if n: print( 'lake pieces at 21.7 m:', n )
A, B = set( os.listdir( OLD ) ), set( os.listdir( CITY ) ); L = sorted( f for f in B if f not in A or not filecmp.cmp( OLD + '/' + f, CITY + '/' + f, False ) )
open( '/tmp/city-add.txt', 'w' ).write( '\n'.join( L ) ); f = HERE + '/' + NAME + '.tgz'
subprocess.run( 'tar --sort=name --mtime=2026-12-23 --owner=0 --group=0 -C "%s" -cf - -T /tmp/city-add.txt | gzip -9n > "%s"' % ( CITY, f ), shell = True, check = True )
C = json.load( open( ROOT + '/scripts/city.json' ) ); C[ 'add' ] = [ a for a in C.get( 'add', [] ) if a[ 'file' ] != NAME + '.tgz' ] + [ { 'file': NAME + '.tgz', 'sha256': hashlib.sha256( open( f, 'rb' ).read() ).hexdigest() } ]
json.dump( C, open( ROOT + '/scripts/city.json', 'w' ) ); print( len( L ), 'files,', os.path.getsize( f ), 'bytes' )
