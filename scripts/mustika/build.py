# Mustika keskus after its photos (Martin, 22 Dec 2026; the law: .claude/rules/mall-law.md) -> src/mustika-data.json, one site of
# src/malls.js in place of the lidar-cut one of malls-data.json. The look is facade.py.
#   python3 scripts/mustika/build.py            (needs: numpy)
# Measured on the 10 cm photo of April 2023 (sheets 585538 / 586538) and the 1 m lidar (`ndsm_abs_1m_geotiff`, same sheets). The house is
# square to the map within a degree: frame = x, z, the long front runs along FRONT(). Outlines by hand, heights the lidar's.
import json, os, sys
HERE = os.path.dirname( os.path.abspath( __file__ ) ); sys.path.insert( 0, HERE )
from facade import facade, FRONT
OLD = [ s for s in json.load( open( HERE + '/../../src/malls-data.json' ) )[ 'sites' ] if s[ 'id' ] == 'mustika' ][ 0 ]
blocks = []
def add( y, *p, **k ): blocks.append( dict( y = y, p = [ [ round( a, 2 ), round( b, 2 ) ] for a, b in p ], h = [], deck = 0, f = [ 0 ] * len( p ), **k ) )
fz = lambda x, d = 0: ( x, FRONT( x ) - d )
# Bauhof's half: the hall along the north side, the high part, the plant house on it, the low part to Tammsaare tee
add( 18.1, ( -3380, 2893.2 ), ( -3272.5, 2891.7 ), ( -3272.5, 2886.3 ), ( -3259.8, 2886.1 ), ( -3259.6, 2931.4 ), ( -3380, 2932.6 ) )
add( 21.9, ( -3380, 2932.6 ), ( -3376, 2932.6 ), ( -3376, 3003 ), ( -3379.5, 3003 ) ) # (its west wall in the house's grey, what rises over the roofs is black)
add( 21.9, ( -3376, 2932.6 ), ( -3253.3, 2931.3 ), ( -3253.3, 2942.6 ), ( -3290, 2943 ), ( -3290, 2944.8 ), ( -3325, 2945.2 ), ( -3325, 2964.3 ), ( -3313.2, 2964.1 ), ( -3313.2, 2985.9 ), ( -3336, 2987 ), ( -3336, 2991 ), ( -3347, 2991 ),
	( -3347, 2995 ), ( -3360, 2995 ), ( -3360, 2999 ), ( -3372, 2999 ), ( -3372, 3003 ), ( -3376, 3003 ), mat = 'dark' )
add( 26.6, ( -3341, 2943.2 ), ( -3325, 2943.2 ), ( -3325, 2965 ), ( -3341, 2965 ), mat = 'dark' )
add( 19.3, ( -3379.5, 3003 ), ( -3372, 3003 ), ( -3372, 2999 ), ( -3360, 2999 ), ( -3360, 2995 ), ( -3347, 2995 ), ( -3347, 2991 ), ( -3336, 2991 ), ( -3336, 2987 ), ( -3313.2, 2985.9 ), ( -3313.2, 2996.5 ), ( -3320.6, 2996.5 ), ( -3320.3, 3035 ), ( -3378.6, 3021.8 ) )
# the middle: the shops behind the grey front, the black hall behind the display
add( 18.4, ( -3325, 2945.2 ), ( -3290, 2944.8 ), ( -3290, 2943 ), ( -3272, 2942.8 ), ( -3272, 2980.4 ), ( -3296, 2980.7 ), ( -3309.6, 2984.6 ), ( -3313.2, 2985.9 ), ( -3313.2, 2964.1 ), ( -3325, 2964.3 ), mat = 'dark' )
add( 21.5, ( -3272, 2955 ), ( -3253.2, 2954.8 ), ( -3253.2, 2979.9 ), ( -3272, 2980.4 ), mat = 'dark' )
add( 17.3, ( -3272, 2942.8 ), ( -3253.3, 2942.6 ), ( -3253.2, 2954.8 ), ( -3272, 2955 ) )
# Coop's half
add( 20.35, ( -3254, 2893.4 ), ( -3123.8, 2890.9 ), ( -3123.2, 2937.9 ), ( -3135.3, 2937.8 ), ( -3151.2, 2970.6 ), ( -3253.2, 2972.2 ) )
add( 22.7, ( -3238, 2893.4 ), ( -3175.5, 2892.2 ), ( -3175.5, 2903 ), ( -3188, 2903.2 ), ( -3188, 2907 ), ( -3238, 2907.8 ) )
add( 21.4, ( -3237, 2972 ), ( -3171.2, 2970.9 ), fz( -3171.2, 0.5 ), fz( -3237, 0.5 ), mat = 'dark' )
add( 16.25, ( -3253.2, 2972.2 ), ( -3237, 2972 ), fz( -3237, 0.1 ), fz( -3253.2, 0.1 ), mat = 'dark' )
add( 16.25, ( -3171.2, 2970.9 ), ( -3151.2, 2970.6 ), fz( -3151.2, 0.1 ), fz( -3171.2, 0.1 ), mat = 'dark' )
# The way down (10 cm photo, lidar): open to the sky along the slanting east wall (src/garage-ramps.json `mustika`), in under the hall
# through its north end, on down inside. On 5 Dec it was guessed through the slanting wall itself. The floor and the Batmobile's place are the
# old ones (src/secret.js): the first long edge runs east -> west so that the columns stand in the same rows either side of the car.
FLOOR, CEIL = OLD[ 'under' ][ 0 ][ 'y' ], OLD[ 'under' ][ 0 ][ 'ceil' ]
X0, X1, FOOT, TOP = -3135.1, -3126.5, 2913.5, 11.0
ramp = dict( kind = 'down', w = round( X1 - X0, 2 ), top = TOP, pts = [ [ ( X0 + X1 ) / 2, 2938.1, 8.8 ], [ ( X0 + X1 ) / 2, FOOT, FLOOR + 0.06 ] ] )
under = dict( y = FLOOR, ceil = CEIL, p = [ [ -3258, 2895 ], [ -3258, 2975 ], [ -3154, 2975 ], [ -3154, 2969 ], [ -3140, 2940 ], [ -3140, FOOT ], [ X0, FOOT ], [ X1, FOOT ], [ -3125, FOOT ], [ -3125, 2895 ] ] )
# the map's own walls stood out under the canopies, a metre or eight in front of ours: six more prisms (convex).
# The last two: the map's photo wall lay a hand's breadth in front of Gym!'s and Coop's shops and came up over them once its photo had loaded; the same on Bauhof's wall to Tammsaare tee
cut = OLD[ 'cut' ] + [ [ -3298, 2979, -3252, 2979, -3252, 2984.5, -3298, 2984.5 ], [ -3313, 2979, -3295, 2979, -3295, 2984.5, -3308, 2988, -3313, 2988 ],
	[ -3325, 2984, -3307.8, 2984, -3307.8, 2988, -3315.6, 3022, -3325, 3022 ], [ -3325, 3021, -3315.5, 3021, -3315.5, 3036, -3325, 3036 ],
	[ -3262, 2978, -3149.5, 2976.5, -3149.5, 2983, -3262, 2984.5 ], [ -3380.4, 3022.9, -3319.1, 3036.8, -3318.1, 3032.4, -3379.4, 3018.6 ] ]
site = dict( id = 'mustika', name = OLD[ 'name' ], style = dict( wall = '#9ea2ab', band = '#8f939c', accent = '#b0186a', glass = '#566f88', dark = '#2a2c30', plinth = '#6d7074', lift = 0.1 ), frame = dict( u = [ 1, 0 ], v = [ 0, 1 ] ),
	photoCut = [ [ -3285, 2972.5, -3261, 2972.5, -3261, 2979.8, -3285, 2979.8 ] ], # photo walls left inside the house (scripts/malls/photo-check.mjs)
	facade = facade( ( X0, X1, FOOT, CEIL, TOP ) ), blocks = blocks, ramps = [ ramp ], garages = [], under = [ under ], signs = [], portals = [ dict( a = [ X0, 2937.8 ], b = [ X1, 2937.87 ], y0 = 8.8, y1 = TOP ) ], cut = cut, near = 9, c = OLD[ 'c' ], r = OLD[ 'r' ] )
out = HERE + '/../../src/mustika-data.json'
json.dump( dict( sites = [ site ] ), open( out, 'w' ), separators = ( ',', ':' ), ensure_ascii = False )
print( 'blocks', len( blocks ), 'corners', sum( len( b[ 'p' ] ) for b in blocks ), 'elements', len( site[ 'facade' ] ), 'bytes', os.path.getsize( out ) )
