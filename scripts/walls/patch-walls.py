# Rebuild some 1 km tiles of public/walls without find-walls' walls.json: the walls already in the packs (their segments,
# after build-walls' road pass) plus the hand list scripts/walls/hand-walls.json (walls find-walls misses, e.g. dropped at a
# bridge; each { id, h, p: [ [ x, z ], ... ] } with the high ground on the left as in find-walls, `wild` for a natural face).
# The road pass runs on the hand walls alone (road points moved off them are added to the chunks' `m`).
#   python3 scripts/walls/patch-walls.py <dtm folder> Ekm,Nkm [Ekm,Nkm ...]     (CHECK=1: hand walls left out, report the
#   difference to the packs as they are; it must be none)
# build-walls.py reads the hand list too, so a full rebuild keeps them.
import sys, os, json, glob, importlib.util
HERE = os.path.dirname( os.path.abspath( __file__ ) )
DTM = sys.argv[ 1 ]; TILES = [ tuple( map( int, a.split( ',' ) ) ) for a in sys.argv[ 2: ] ]
tmp = os.path.join( os.environ.get( 'TMPDIR', '/tmp' ), 'walls-empty.json' ); json.dump( [], open( tmp, 'w' ) )
# (the road pass looks at the ways round the tiles only: the whole map's took over 10 minutes, 20 Dec 2026)
sys.argv = [ 'build-walls.py', DTM, tmp, '-', *map( str, ( min( t[ 0 ] for t in TILES ), min( t[ 1 ] for t in TILES ), max( t[ 0 ] for t in TILES ) + 1, max( t[ 1 ] for t in TILES ) + 1 ) ) ]
spec = importlib.util.spec_from_file_location( 'bw', os.path.join( HERE, 'build-walls.py' ) ); bw = importlib.util.module_from_spec( spec ); spec.loader.exec_module( bw )
OUT = bw.OUT; CHECK = bool( os.environ.get( 'CHECK' ) )

S = set(); OLD = {}
for f in glob.glob( OUT + '/w_*.json' ):
	P = json.load( open( f ) ); OLD[ os.path.basename( f )[ : - 5 ] ] = P
	for v in P.values():
		s = v[ 's' ]
		for i in range( 0, len( s ), 5 ): S.add( tuple( s[ i: i + 5 ] ) )
HAND = [] if CHECK else bw.hand_walls()
moves = {}
if HAND:
	bw.join( HAND ); HAND, moves = bw.roads( HAND )
	for s in bw.segs( HAND ): S.add( tuple( s ) )
S = sorted( S )
print( len( S ), 'segments,', len( HAND ), 'hand walls,', len( moves ), 'road points moved' )
for ek, nk in TILES:
	x0, x1, z0, z1 = ek * 1000 - bw.OE - bw.MG, ek * 1000 + 1000 - bw.OE + bw.MG, bw.ON - nk * 1000 - 1000 - bw.MG, bw.ON - nk * 1000 + bw.MG
	r = bw.tile( ( ek, nk, [ s for s in S if max( s[ 0 ], s[ 2 ] ) > x0 and min( s[ 0 ], s[ 2 ] ) < x1 and max( s[ 1 ], s[ 3 ] ) > z0 and min( s[ 1 ], s[ 3 ] ) < z1 ] ) )
	name = 'w_%d_%d' % ( ek, nk ); old = OLD.get( name, {} )
	for key, v in old.items(): # road points moved by the full build stay
		if 'm' in v: r.setdefault( key, { 's': [], 'c': [] } )[ 'm' ] = list( v[ 'm' ] )
	for ( x, z ), ( mx, mz ) in moves.items():
		for cx in range( int( ( x - 30 + bw.OE - bw.gE ) // bw.CH ), int( ( x + 30 + bw.OE - bw.gE ) // bw.CH ) + 1 ):
			for cy in range( int( ( bw.ON - z - 30 - bw.gN ) // bw.CH ), int( ( bw.ON - z + 30 - bw.gN ) // bw.CH ) + 1 ):
				e, n = bw.gE + cx * bw.CH, bw.gN + cy * bw.CH
				if e // 1000 == ek and n // 1000 == nk: r.setdefault( '%d_%d' % ( e, n ), { 's': [], 'c': [] } ).setdefault( 'm', [] ).extend( [ x, z, mx, mz ] )
	if CHECK:
		norm = lambda v: v and dict( v, s = sorted( map( tuple, zip( *[ iter( v.get( 's', [] ) ) ] * 5 ) ) ) )
		diff = sorted( k for k in set( r ) | set( old ) if json.dumps( norm( r.get( k ) ), sort_keys = True ) != json.dumps( norm( old.get( k ) ), sort_keys = True ) )
		print( name, 'chunks', len( r ), 'differ:', diff )
		for k in diff[ :3 ]:
			a, b = r.get( k, {} ), old.get( k, {} )
			print( ' ', k, { f: ( len( a.get( f, [] ) ), len( b.get( f, [] ) ) ) for f in 'scm' }, 'c same:', a.get( 'c' ) == b.get( 'c' ), 's same set:', sorted( map( tuple, zip( *[ iter( a.get( 's', [] ) ) ] * 5 ) ) ) == sorted( map( tuple, zip( *[ iter( b.get( 's', [] ) ) ] * 5 ) ) ) )
		continue
	if r:
		json.dump( r, open( '%s/%s.json' % ( OUT, name ), 'w' ), separators = ( ',', ':' ) ); print( name, len( r ), 'chunks' )
		I = json.load( open( OUT + '/index.json' ) )
		if name not in I[ 'packs' ]: I[ 'packs' ] = sorted( I[ 'packs' ] + [ name ] ); I[ 'bare' ] = bw.bare( I[ 'packs' ] ); json.dump( I, open( OUT + '/index.json', 'w' ), separators = ( ',', ':' ) )
