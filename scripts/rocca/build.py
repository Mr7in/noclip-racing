# Rocca al Mare keskus as a model of its own (Martin, 22 Dec 2026: "build Rocca al Mare keskus") -> src/rocca-data.json, one site of
# src/malls.js; it takes the place of the `rocca` site of malls-data.json. The look is facade.py (law: .claude/rules/mall-law.md).
#   python3 scripts/rocca/build.py            (needs: numpy)
# Measured on the 10 cm photo of April 2023 (sheets 587536 / 587537, scripts/paint/fetch-ortho.sh <dir> 536 6587 538 6589) and the 1 m lidar
# (`ndsm_abs_1m_geotiff`, same sheets). The house stands in two directions: the shops along the car park at -24.84 degrees
# (frame u along the front, east-north-east; v out of it), the 2008 part with the roof car park square to the map (x, z).
# Every outline is drawn by hand off the photo, every height is the lidar's; no lidar terrace is left.
import json, math, os, sys
HERE = os.path.dirname( os.path.abspath( __file__ ) ); sys.path.insert( 0, HERE )
from facade import facade
TH = math.radians( - 24.84 ); U = ( math.cos( TH ), math.sin( TH ) ); V = ( - math.sin( TH ), math.cos( TH ) )
def xz( u, v ): return [ round( u * U[ 0 ] + v * V[ 0 ], 2 ), round( u * U[ 1 ] + v * V[ 1 ], 2 ) ]
def uv( x, z ): return ( x * U[ 0 ] + z * U[ 1 ], x * V[ 0 ] + z * V[ 1 ] )
F = lambda *p: [ xz( *q ) for q in p ]
R = lambda u0, v0, u1, v1: F( ( u0, v0 ), ( u1, v0 ), ( u1, v1 ), ( u0, v1 ) )
B = lambda x0, z0, x1, z1: [ [ x0, z0 ], [ x1, z0 ], [ x1, z1 ], [ x0, z1 ] ]
OLD = [ s for s in json.load( open( HERE + '/../../src/malls-data.json' ) )[ 'sites' ] if s[ 'id' ] == 'rocca' ][ 0 ]
DECK = 18.8
blocks = []
def add( y, p, **k ): blocks.append( dict( y = y, p = [ [ round( a, 2 ), round( b, 2 ) ] for a, b in p ], h = [], deck = 0, f = [ 0 ] * len( p ), **k ) )
# the shops along the front: three roofs from west to east
W0 = - 973.4
add( 15.75, F( ( - 5232, - 983 ), ( - 5211, - 976 ), ( - 5192.5, W0 ), ( - 5087, W0 ), ( - 5087, - 1034 ), ( - 5087, - 1046 ), ( - 5123, - 1046 ), ( - 5141, - 1046 ), ( - 5141, - 1057.3 ), ( - 5200, - 1057.3 ), ( - 5218, - 1057.8 ) ), mat = None )
add( 14.8, F( ( - 5087, W0 ), ( - 5042, W0 ), ( - 4979, W0 ), ( - 4979, - 987 ), ( - 5041, - 987 ), ( - 5041, - 1034 ), ( - 5087, - 1034 ) ) )
# the east part with the lower roof of the 2008 part, all on one level
add( 16.9, F( ( - 4979, W0 ), ( - 4935, W0 ), ( - 4916.5, - 974.6 ), ( - 4905, - 976.4 ), ( - 4896, - 977.9 ), ( - 4896, - 1000 ), ( - 4893, - 1010 ) ) + [ [ - 4863, 1138.6 ], [ - 4849.9, 1138.6 ], [ - 4850.5, 1081 ], [ - 4881, 1081 ], [ - 4881.2, 1119.8 ], [ - 4916, 1120.2 ], [ - 4915.6, 1147.7 ], [ - 4946.8, 1162.8 ], [ - 4993, 1184.5 ] ] + F( ( - 5033, - 1031.5 ), ( - 5041, - 1034 ), ( - 5041, - 987 ), ( - 4979, - 987 ) ) )
add( 21.1, R( - 4923.5, - 1000, - 4896, - 978.3 ), mat = 'grey' )
add( 19.1, F( ( - 4974.5, - 1009 ), ( - 4893.2, - 1010 ), ( - 4895.8, - 1000 ), ( - 4923.5, - 1000 ), ( - 4923.5, - 1001.5 ), ( - 4974.5, - 1001.5 ) ), glass = 1 )
add( 19.1, F( *[ ( - 4893.2 + 2.95 * math.cos( 2 * math.pi * k / 14 ), - 995.2 + 2.95 * math.sin( 2 * math.pi * k / 14 ) ) for k in range( 14 ) ] ), mat = 'clad' ) # the drum at the corner
# the roof car park; the ramp from the north lands between ( -5009.3, 1069.4 ) and ( -5000, 1069.2 )
add( DECK, [ [ - 5057.5, 1085.5 ], [ - 5044, 1085.5 ], [ - 5033, 1085.5 ], [ - 5033, 1070.4 ], [ - 5009.4, 1069.4 ], [ - 5000.2, 1069.2 ], [ - 4991, 1068.8 ], [ - 4991, 1056.9 ], [ - 4945, 1051.4 ], [ - 4922, 1048.8 ], [ - 4901.6, 1048.4 ], [ - 4885.6, 1048.4 ], [ - 4885.2, 1072.8 ], [ - 4882, 1072.8 ], [ - 4882, 1081 ], [ - 4881.2, 1119.8 ], [ - 4916, 1120.2 ], [ - 4915.8, 1135.4 ],
	[ - 4915.6, 1147.7 ], [ - 4946.8, 1162.8 ], [ - 4951.8, 1151.8 ], [ - 4957, 1140.4 ], [ - 5002.5, 1162.6 ], [ - 5000.4, 1177.9 ], [ - 5050, 1199.6 ], [ - 5055.4, 1188 ], [ - 5055.6, 1178.4 ], [ - 5056.5, 1131.5 ] ] )
blocks[ - 1 ].update( deck = 1, id = 'deck', bayw = [ 18.2, - 5014.5 ], # rows run north to south, 18.2 m apart; the aisles across and the crossings stay plain
	bays = [ dict( p = p, h = [] ) for p in ( B( - 5055.5, 1087.5, - 5036.5, 1115 ), B( - 5031.5, 1072.5, - 5011, 1116 ), B( - 4989, 1058.5, - 4903.5, 1073 ), B( - 5011, 1081, - 4903.5, 1109 ), B( - 5055, 1120, - 5036, 1163 ), B( - 5036, 1120, - 5003, 1155 ), B( - 5003, 1120, - 4966, 1141 ) ) ] )
# houses on and beside the deck (plant and stairs; dark roofs on the photo)
add( 26.1, [ [ - 5055.6, 1178.4 ], [ - 5039, 1170.8 ], [ - 5036.5, 1176 ], [ - 5015.3, 1166.3 ], [ - 5005.8, 1164.6 ], [ - 5000.4, 1177.9 ], [ - 5050, 1199.6 ], [ - 5055.4, 1188 ] ], mat = 'grey', house = 1 )
add( 25.4, [ [ - 4915.8, 1135.4 ], [ - 4915.6, 1147.7 ], [ - 4946.8, 1162.8 ], [ - 4951.8, 1151.8 ] ], mat = 'grey', house = 1 )
add( 19.15, [ [ - 4957, 1140.4 ], [ - 4951.8, 1151.8 ], [ - 4946.8, 1162.8 ], [ - 4993, 1184.5 ], [ - 5000.4, 1177.9 ], [ - 5002.5, 1162.6 ] ] )
add( 22.6, B( - 4962.5, 1122.3, - 4921.5, 1131.3 ), glass = 1, house = 1 )
add( 22.2, B( - 4899.5, 1109.3, - 4886.5, 1119.3 ), mat = 'grey', house = 1 )
add( 25.3, [ [ - 4901.6, 1046.8 ], [ - 4886, 1046.8 ], [ - 4885, 1087.5 ], [ - 4900.5, 1087.5 ] ], mat = 'grey', house = 1 )
add( 25.4, [ [ - 4882.6, 1058.7 ], [ - 4851.3, 1057.8 ], [ - 4850.8, 1072.8 ], [ - 4882.4, 1072.8 ] ], mat = 'grey', house = 1 )
add( 19.1, [ [ - 4882, 1072.8 ], [ - 4850.8, 1072.8 ], [ - 4850.5, 1081 ], [ - 4882, 1081 ] ] )
add( 22.0, [ [ - 5044, 1073.7 ], [ - 5033, 1073.7 ], [ - 5033, 1091 ], [ - 5036, 1091 ], [ - 5036, 1085.5 ], [ - 5044, 1085.5 ] ], mat = 'grey', house = 1 )
add( 18.8, R( - 5141, - 1046, - 5123, - 1034 ), mat = 'grey' )
# sheds over the goods yards behind
add( 11.6, [ [ - 5058, 1085.5 ], [ - 5057.8, 1072.5 ], [ - 5044, 1064.8 ], [ - 5030, 1062.4 ], [ - 5010.6, 1061 ], [ - 5009.6, 1069.4 ], [ - 5033, 1070.4 ], [ - 5033, 1073.7 ], [ - 5044, 1073.7 ], [ - 5044, 1085.5 ] ], mat = 'grey' )
add( 12.0, [ [ - 5066.4, 1131.5 ], [ - 5056.6, 1131.5 ], [ - 5055.5, 1188 ], [ - 5058, 1194.5 ], [ - 5072.8, 1195.2 ], [ - 5075.6, 1188.6 ], [ - 5067.3, 1184.8 ], [ - 5066.4, 1166 ] ], mat = 'grey' )
add( 12.6, R( - 5200, - 1064.3, - 5176, - 1057.3 ), mat = 'grey' ); add( 12.6, R( - 5176, - 1069.6, - 5135, - 1057.3 ), mat = 'grey' )
add( 8.6, [ [ - 4885.7, 1047.2 ], [ - 4876.8, 1047.6 ], [ - 4876.8, 1058.7 ], [ - 4885.4, 1058.7 ] ], mat = 'grey' )
for b in blocks:
	if b.get( 'mat', 1 ) is None: del b[ 'mat' ]
# the ramp is the lidar's of 5 Dec 2026; its top on the deck's own level (it lay 5 cm lower and a car brushed the edge of the outer wall)
RAMPS = [ dict( r, pts = [ [ x, z, DECK + 0.06 if y > DECK - 0.05 else y ] for x, z, y in r[ 'pts' ] ] ) for r in OLD[ 'ramps' ] ]
site = dict( id = 'rocca', name = OLD[ 'name' ], style = dict( wall = '#f2e2d0', band = '#666b73', accent = '#c8102e', glass = '#56748c', lift = 0.12 ), frame = dict( u = [ round( v, 6 ) for v in U ], v = [ round( v, 6 ) for v in V ] ),
	facade = facade( uv ), blocks = blocks, ramps = RAMPS, garages = [], under = [], signs = [], portals = [], cut = OLD[ 'cut' ], c = OLD[ 'c' ], r = OLD[ 'r' ] )
out = HERE + '/../../src/rocca-data.json'
json.dump( dict( sites = [ site ] ), open( out, 'w' ), separators = ( ',', ':' ), ensure_ascii = False )
print( 'blocks', len( blocks ), 'corners', sum( len( b[ 'p' ] ) for b in blocks ), '(was', sum( len( b[ 'p' ] ) for b in OLD[ 'blocks' ] ), ') elements', len( site[ 'facade' ] ), 'bytes', os.path.getsize( out ) )
