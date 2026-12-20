# Lays an area built by itself over the map that is live (west expansion, Dec 2026; .claude/rules/map-build.md).
#   python3 scripts/merge-city.py <old packed map> <new loose build> <out folder>
# The old map's chunks stay byte for byte: a 250 m chunk whose centre lies inside the old play area (scripts/area-2026-12-05.json)
# is the old one, any other comes from the new build when it has it. Terrain tiles and coarse.bin are the new build's (built with
# CENTRED=0 they equal the old ones, but for the old frame's outermost node line, which held no data). game.json and streets.json
# (the tracks, the street search) stay the old map's. A later, smaller addition (Vasalemma, 20 Dec 2026): OLD_AREA=<the live map's area file>,
# KEEP_TERRAIN=1 (the frame's terrain is already there, the old tiles stay) and IDS=<n> (added to the new build's way numbers, so they meet none of the
# live map's: every build counts from 0). Writes loose chunk files: run scripts/pack-city.mjs on the out folder after.
import sys, os, json, glob, shutil, struct
import numpy as np
OLD, NEW, OUT = sys.argv[ 1 : 4 ]
HERE = os.path.dirname( os.path.abspath( __file__ ) )
AREA0 = json.load( open( HERE + '/' + os.environ.get( 'OLD_AREA', 'area-2026-12-05.json' ) ) ) # the old map's play area
AREA1 = json.load( open( HERE + '/' + os.environ.get( 'AREA_FILE', 'area-west.json' ) ) )
GE, GN, CH, OE, ON = 40500, 5993000, 250, 542000, 6589000
def inside( P, e, n ):
	c = False
	for i in range( len( P ) ):
		a = P[ i ]; b = P[ i - 1 ]
		if ( a[ 1 ] > n ) != ( b[ 1 ] > n ) and e < ( b[ 0 ] - a[ 0 ] ) * ( n - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ]: c = not c
	return c
def near( P, e, n, keep ):
	if inside( P, e, n ): return True
	for i in range( len( P ) ):
		ax, ay = P[ i ]; bx, by = P[ i - 1 ]; dx, dy = bx - ax, by - ay
		t = max( 0, min( 1, ( ( e - ax ) * dx + ( n - ay ) * dy ) / ( dx * dx + dy * dy ) ) )
		if ( e - ax - dx * t ) ** 2 + ( n - ay - dy * t ) ** 2 < keep * keep: return True
	return False
old_chunk = lambda cx, cy: inside( AREA0, GE + ( cx + 0.5 ) * CH, GN + ( cy + 0.5 ) * CH )
os.makedirs( OUT, exist_ok = True )
for f in glob.glob( OUT + '/*' ): os.remove( f )
# ---- the old packs, opened
count = { 'old': 0, 'new': 0, 'old kept (no new one)': 0 }
have = { t: set() for t in 'cton' }
for f in glob.glob( OLD + '/pk_*' ):
	t = os.path.basename( f )[ 3 ]
	if f.endswith( '.txt' ):
		for line in open( f, encoding = 'utf8' ):
			k, _, v = line.rstrip( '\n' ).partition( '\t' )
			if k: have[ t ].add( k ); open( '%s/%s_%s.json' % ( OUT, t, k ), 'w', encoding = 'utf8' ).write( v )
	else:
		b = open( f, 'rb' ).read(); n = struct.unpack_from( '<i', b, 4 )[ 0 ]
		for i in range( n ):
			cx, cy, off, ln = struct.unpack_from( '<4i', b, 8 + i * 16 )
			have[ t ].add( '%d_%d' % ( cx, cy ) ); open( '%s/%s_%d_%d.bin' % ( OUT, t, cx, cy ), 'wb' ).write( b[ off : off + ln ] )
count[ 'old' ] = sum( len( v ) for v in have.values() )
# ---- the new chunks over them, outside the old area
taken = { t: 0 for t in 'cton' }; IDS = int( os.environ.get( 'IDS', 0 ) ); TER = OLD if os.environ.get( 'KEEP_TERRAIN' ) else NEW
def renumber( f ):
	d = json.load( open( NEW + '/' + f, encoding = 'utf8' ) )
	for w in d.get( 'w', [] ):
		if len( w ) > 12 and w[ 12 ] is not None: w[ 12 ] += IDS
	if 'gi' in d: d[ 'gi' ] = [ g + IDS if g >= 0 else g for g in d[ 'gi' ] ]
	json.dump( d, open( OUT + '/' + f, 'w', encoding = 'utf8' ), separators = ( ',', ':' ), ensure_ascii = False )
for f in os.listdir( NEW ):
	p = f.split( '.' )[ 0 ].split( '_' )
	if len( p ) != 3 or p[ 0 ] not in 'cton' or len( p[ 0 ] ) != 1: continue
	cx, cy = int( p[ 1 ] ), int( p[ 2 ] )
	if old_chunk( cx, cy ): continue
	if p[ 0 ] == 'o' and IDS: renumber( f )
	else: shutil.copyfile( NEW + '/' + f, OUT + '/' + f )
	have[ p[ 0 ] ].add( '%d_%d' % ( cx, cy ) ); taken[ p[ 0 ] ] += 1
# ---- terrain
for f in glob.glob( TER + '/[hs]_*.bin' ) + [ TER + '/coarse.bin' ]: shutil.copyfile( f, OUT + '/' + os.path.basename( f ) )
# ---- bridges: the old ones, and the new ones the old map did not have (it kept them up to 600 m outside its area)
b0 = np.fromfile( OLD + '/bridges.bin', np.float32 ).reshape( -1, 9 ); b1 = np.fromfile( NEW + '/bridges.bin', np.float32 ).reshape( -1, 9 )
keep = [ not near( AREA0, OE + ( t[ 0 ] + t[ 3 ] + t[ 6 ] ) / 3, ON - ( t[ 2 ] + t[ 5 ] + t[ 8 ] ) / 3, 600 ) for t in b1 ]
np.concatenate( [ b0, b1[ np.array( keep, bool ) ] ] ).astype( np.float32 ).tofile( OUT + '/bridges.bin' )
# ---- the lists
key2 = lambda s: [ int( v ) for v in s.split( '_' ) ]
m0 = json.load( open( OLD + '/manifest.json' ) ); m1 = json.load( open( NEW + '/manifest.json' ) )
m = dict( m0 ); m[ 'terrain' ] = ( m0 if TER == OLD else m1 )[ 'terrain' ]; m[ 'area' ] = AREA1
m[ 'chunks' ] = sorted( key2( k ) for k in have[ 'c' ] ); m[ 'treeChunks' ] = sorted( key2( k ) for k in have[ 't' ] )
json.dump( m, open( OUT + '/manifest.json', 'w' ), separators = ( ',', ':' ) )
x0 = json.load( open( OLD + '/extra.json' ) ); x1 = json.load( open( NEW + '/extra.json' ) )
x = dict( x0 ); x[ 'osmChunks' ] = sorted( key2( k ) for k in have[ 'o' ] )
x[ 'passages' ] = x0[ 'passages' ] + [ p for p in x1.get( 'passages', [] ) if not near( AREA0, OE + p[ 0 ], ON - p[ 1 ], 600 ) ]
json.dump( x, open( OUT + '/extra.json', 'w' ), separators = ( ',', ':' ) )
json.dump( sorted( have[ 'n' ] ), open( OUT + '/names.json', 'w' ), separators = ( ',', ':' ) )
for f in ( 'game.json', 'streets.json' ): shutil.copyfile( OLD + '/' + f, OUT + '/' + f )
print( 'old chunks', count[ 'old' ], '| new chunks taken', taken, '| bridges', len( b0 ) // 1, '+', int( sum( keep ) ), 'triangles | passages', len( x0[ 'passages' ] ), '->', len( x[ 'passages' ] ) )
print( 'chunks now: buildings', len( have[ 'c' ] ), 'trees', len( have[ 't' ] ), 'streets', len( have[ 'o' ] ), 'name plates', len( have[ 'n' ] ) )
