# Car ways that run through a house the map builds solid: the passages (21 Dec 2026, rules/map-build.md "Map health").
# scripts/health/houses.py finds ground car ways (kind 0..3) that go 2 m+ under a roof and come out on its other side; the map
# drew a solid house over them, the car drove into its wall. Of the finds looked at, most are real passages: arches into yards,
# service roads under a wing, a drive-through car wash, a shed or canopy over a yard road. A cut of 6 m and more becomes a passage
# box (the format of src/passages.js, as extra.json's): world.js cuts it out of the building and its photo walls and closes the
# hole with a ceiling and side walls (passageCaps). Shorter cuts (2..5 m) are mostly a way grazing a house's corner or running
# along its wall, where a hole would be wrong: they are left.
#   python3 scripts/health/houses.py && python3 scripts/passages/house-cuts.py      writes src/house-passages.json
# houses.py leaves out what this file cuts, so a second houses.py run lists only what is still solid.
import json, math, os
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.join( HERE, '..', '..' )
R = json.load( open( os.path.join( ROOT, 'scripts', 'health', 'latest', 'houses.json' ) ) )
OUT = os.path.join( ROOT, 'src', 'house-passages.json' )
MIN, CLEAR = 6, 3.8 # metres of way under the roof; headroom over the street (an arch into a yard is 3.5..4 m)
old = json.load( open( OUT ) ) if os.path.exists( OUT ) else []
boxes = []
for o in R:
	if o[ 'len' ] < MIN: continue
	P = [ p for p in o[ 'run' ] if p[ 2 ] is not None ]
	if len( P ) < 2: continue
	( ax, az, _ ), ( bx, bz, _ ) = P[ 0 ], P[ -1 ]
	L = math.hypot( bx - ax, bz - az )
	if L < 1: continue
	ux, uz = ( bx - ax ) / L, ( bz - az ) / L
	cs = [ - ( x - ax ) * uz + ( z - az ) * ux for x, z, _ in P ] # how far a curved run strays from its chord
	hw = o[ 'width' ] / 2 + 0.3
	r = lambda v: round( v, 2 )
	boxes.append( [ r( ax ), r( az ), round( ux, 5 ), round( uz, 5 ), -1, r( L + 1 ), r( min( cs ) - hw ), r( max( cs ) + hw ), r( max( p[ 2 ] for p in P ) + CLEAR ) ] )
# keep what an earlier run cut (houses.py no longer lists it), add what is new
key = lambda b: ( round( b[ 0 ] ), round( b[ 1 ] ) )
have = { key( b ) for b in old }
out = old + [ b for b in boxes if key( b ) not in have ]
json.dump( out, open( OUT, 'w' ), separators = ( ',', ':' ) )
print( len( boxes ), 'new cuts of', MIN, 'm+;', len( out ), 'passages in', os.path.relpath( OUT, ROOT ) )
