# Lays the paint plan of an added area (plan-paint.py with a box and OUT=<folder>) over public/paint, the way scripts/merge-city.py does
# the map: a chunk whose centre is inside the old play area (scripts/area-2026-12-05.json) keeps its old paint, any other takes the new.
#   python3 scripts/paint/merge-paint.py <folder of new q_*.json>
import json, os, sys, glob
HERE = os.path.dirname( os.path.abspath( __file__ ) ); OUT = os.path.join( HERE, '..', '..', 'public', 'paint' )
A0 = json.load( open( os.path.join( HERE, '..', os.environ.get( 'OLD_AREA', 'area-2026-12-05.json' ) ) ) ) # OLD_AREA: the area whose paint stays (a later, smaller addition)
def inside( e, n ):
	c = False
	for i in range( len( A0 ) ):
		a = A0[ i ]; b = A0[ i - 1 ]
		if ( a[ 1 ] > n ) != ( b[ 1 ] > n ) and e < ( b[ 0 ] - a[ 0 ] ) * ( n - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ]: c = not c
	return c
idx = json.load( open( OUT + '/index.json' ) ); packs = set( idx[ 'packs' ] ); took = kept = 0
for f in sorted( glob.glob( sys.argv[ 1 ] + '/q_*.json' ) ):
	name = os.path.basename( f )[ : -5 ]; new = json.load( open( f ) ); o = OUT + '/' + name + '.json'; old = json.load( open( o ) ) if os.path.exists( o ) else {}
	out = { k: v for k, v in old.items() if inside( *[ int( x ) + 125 for x in k.split( '_' ) ] ) }; kept += len( out )
	for k, v in new.items():
		if not inside( *[ int( x ) + 125 for x in k.split( '_' ) ] ): out[ k ] = v; took += 1
	if out: json.dump( out, open( o, 'w' ), separators = ( ',', ':' ) ); packs.add( name )
idx[ 'packs' ] = sorted( packs ); json.dump( idx, open( OUT + '/index.json', 'w' ), separators = ( ',', ':' ) )
print( 'chunks taken from the new plan', took, '| old chunks kept in those packs', kept, '| packs now', len( packs ) )
