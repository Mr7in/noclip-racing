# Ground street heights re-read off the 1 m lidar where the map's are wrong (Kaardipatrull mxnlg9fx, 16 Dec 2026).
# The map build gave Laagna tee's south carriageway (way 3972) heights up to 1.4 m over the road for 150 m (x 2810..2950);
# the north one beside it is right. src/roads.js `wayLevels` puts these heights on every piece of the way, in every chunk
# (so no seams), and moves the junction discs, caps and rock cutting floors beside them by the same amount.
# Usage: python3 scripts/levels/way-levels.py DSM_DIR      (DSM_DIR: <sheet>_dsm_1m.tif, sheet as fetch-ortho.sh; fetched if missing)
# FIX: [ id, ax, az, bx, bz ] a run of the way whose heights are off (game x, z of its two ends, e.g. from a scan of way heights
# against the terrain), taken 30 m further at both ends (more while the map and the lidar still differ by 0.3 m+), whose end
# points keep the map's height. Run it, check the printed table against the photo / lidar.
import json, glob, os, sys, subprocess, math, numpy as np
from PIL import Image
FIX = [ [ 3972, 2822, 337, 2946, 249 ],
	# 16 Dec 2026: the scan's runs where the map's street floats 0.65 m+ over the ground for 50 m+ and the 1 m lidar agrees with
	# the terrain (so no deck there), no junction inside the run, not by a deck, viaduct or cutting
	[ 1634, -10894, 416, -10709, 564 ],
	[ 15438, 9505, -4428, 9476, -4407 ],
	# Rohu tn under the railway (Kaardipatrull mxjji28q, 16 Dec 2026): the street (ways 3013, 3014, 278 end to end) goes under
	# the tracks in a cutting at 8.4..9.1 m, the map ran it up over them at 12.9 m. One profile for the three ways; under the
	# deck (src/structures-hand.json) the lidar has the tracks, so the street is drawn straight between the two portals.
	# The service road 18093 comes down the cutting's side to it (its end at the street was 1.3 m high).
	[ [ 3013, 3014, 278 ], -855, 32, -781, 104, { 'deck': [ [ -833.0, 53.5, -809.3, 76.8 ] ], 'median': 1 } ],
	# (by hand: trees over the path along the cutting's top read 0.5..0.9 m high; 1 m lidar 3 x 3 m p20 on the slope, the end
	# at the street's new height)
	[ 18093, -839.2, 32.0, -847.4, 39.8, { 'rows': [ [ -839.2, 32.0, 8.94, 0 ], [ -842.5, 35.3, 8.77, 0.37 ], [ -847.4, 39.8, 8.5, 1.16 ] ] } ],
	# Tabasalu, Klooga mnt (Kaardipatrull mxmd1h4i): the southbound carriageway 39908, widened to meet the northbound one (roads.js
	# WAY_WIDTHS), lay up to 0.23 m under it; the 1 m lidar has both at one height across the flush median. Its heights take the
	# northbound way's beside it (nearest two points), eased in over 12 m from its two ends (by hand, no lidar read)
	# Komandandi tee down Harjumägi to Vabaduse väljak (Kaardipatrull mxmdzir1, 16 Dec 2026): the map ran it 0.4..1.8 m over the road
	# (1 m lidar 5 x 5 m p10 / min under the trees, linear where trees cover it); its dead end at the top of the stairs down to the
	# square (src/vabaduse.js STAIRS2) stood 1.8 m high. By hand from x 47 (map height kept there) to the end.
	[ 884, 47.43, 239.08, 160.26, 291.07, { 'rows': [ [ 47.43, 239.08, 34.66, 0.0 ], [ 54.07, 242.08, 34.1, 0.19 ], [ 60.7, 245.07, 33.5, 0.45 ], [ 67.33, 248.05, 33.08, 0.53 ], [ 73.96, 251.03, 32.55, 0.65 ], [ 80.59, 254.02, 32.02, 0.75 ], [ 87.22, 257.01, 31.48, 0.86 ], [ 93.8, 259.96, 30.95, 0.96 ], [ 100.37, 262.94, 30.35, 1.01 ], [ 106.95, 265.92, 29.8, 0.98 ], [ 113.52, 268.9, 29.03, 1.17 ], [ 120.07, 271.92, 28.42, 1.2 ], [ 126.6, 275.03, 27.95, 1.09 ], [ 132.14, 277.99, 27.5, 1.03 ], [ 137.63, 281.01, 27.05, 0.98 ], [ 143.18, 283.89, 26.35, 1.18 ], [ 148.65, 286.63, 25.45, 1.58 ], [ 150.95, 287.77, 25.15, 1.67 ], [ 155.59, 289.42, 24.65, 1.77 ], [ 160.26, 291.07, 24.25, 1.77 ] ] } ],
	[ 39908, -10208.36, 787.02, -10157.97, 709.96, { 'rows': [ [ -10208.36, 787.02, 7.77, 0.0], [ -10204.13, 780.9, 7.57, -0.01], [ -10199.91, 774.78, 7.32, -0.03], [ -10195.68, 768.66, 7.04, -0.06], [ -10191.46, 762.54, 6.78, -0.13], [ -10187.23, 756.42, 6.41, -0.07], [ -10183.01, 750.31, 6.29, -0.22], [ -10178.78, 744.19, 5.94, -0.11], [ -10174.56, 738.07, 5.9, -0.27], [ -10171.24, 732.45, 5.73, -0.23], [ -10167.92, 726.82, 5.58, -0.17], [ -10164.61, 721.2, 5.45, -0.11], [ -10161.29, 715.58, 5.3, -0.03], [ -10157.97, 709.96, 5.2, 0.0] ] } ] ]
# Viking Motors car park, Tammsaare tee (map health scan find -1549,3987, 17 Dec 2026): the service way into the spiral ramp of the
# roof car park (21068's end, 31953, 23326, then the deck 23327) climbed on the ground from its turn at 4005 (27.1 .. 30.5 m), and the
# street shaping heaped a 3..4 m asphalt mound into the open lot. The 1 m lidar: the lot is flat at 26.2..26.6 up to the spiral's
# mouth at z ~3975. By hand: on the lot's level to 3997, then up to the deck's start at 12..19 % (walls/check.py: no new step over 12 cm).
V_RAMP = { 'rows': [ [ -1563.99, 4006.2, 26.73, 0.0 ], [ -1557.37, 4005.52, 26.6, 0.54 ], [ -1550.75, 4004.84, 26.5, 0.68 ], [ -1550.07, 3996.87, 26.4, 1.42 ], [ -1549.4, 3988.9, 26.5, 1.96 ], [ -1548.72, 3980.93, 27.5, 1.61 ], [ -1548.04, 3974.45, 28.7, 0.93 ], [ -1548.66, 3968.94, 29.7, 0.38 ], [ -1549.27, 3963.43, 30.53, 0.0 ] ] }
FIX += [ [ 21068, -1563.99, 4006.2, -1549.27, 3963.43, V_RAMP ], [ 31953, 0, 0, 0, 0, V_RAMP ], [ 23326, 0, 0, 0, 0, V_RAMP ] ]
# Nõmme crest crossroads (Kaardipatrull mxn0bvhe, 17 Dec 2026, the street jump src/street-jumps.json starts here): the map laid the
# junction of 3282 with 17788 / 17856 at 59.4 m, 1.2 m under the crest (5 m terrain and the open 1 m lidar both 60.6 m), and ran the
# north and south arms straight from it, so the crossing sat in a pit with kinks on all four arms. By hand: every point within 62 m of
# the junction on the 5 m terrain model (smoothed 1-2-1 but for the junction itself) (the 1 m lidar is under pines on most of it; where open it agrees within 0.3..0.6 m), the next
# point out keeps the map's height.
FIX += [ [ 3282, -4497.98, 5638.99, -4393.04, 5606.2, { 'rows': [ [-4497.98, 5638.99, 60.97, -0.39], [-4491.02, 5636.8, 60.89, -0.39], [-4483.89, 5634.56, 60.77, -0.36], [-4476.75, 5632.31, 60.67, -0.35], [-4469.62, 5630.07, 60.63, -0.36], [-4462.48, 5627.84, 60.63, -0.65], [-4455.42, 5625.63, 60.58, -1.2], [-4448.76, 5622.89, 60.59, -0.64], [-4442.23, 5620.2, 60.55, -0.49], [-4436.14, 5618.46, 60.45, -0.45], [-4430.02, 5616.72, 60.29, -0.4], [-4422.48, 5614.58, 60.03, -0.37], [-4414.95, 5612.43, 59.69, -0.34], [-4407.41, 5610.29, 59.32, -0.28], [-4399.87, 5608.15, 58.92, -0.12], [-4393.04, 5606.2, 58.44, 0.0] ] } ] ]
FIX += [ [ 17788, -4455.42, 5625.63, -4472.7, 5565.81, { 'rows': [ [-4455.42, 5625.63, 60.58, -1.2], [-4456.98, 5617.43, 59.65, -0.88], [-4459.18, 5610.04, 58.35, -0.2], [-4461.44, 5602.67, 57.1, 0.43], [-4463.65, 5595.29, 56.2, 0.71], [-4465.91, 5587.92, 55.56, 0.73], [-4468.18, 5580.55, 55.12, 0.55], [-4470.44, 5573.18, 54.89, 0.16], [-4472.7, 5565.81, 54.75, 0.0] ] } ] ]
FIX += [ [ 17856, -4455.42, 5625.63, -4448.59, 5652.5, { 'rows': [ [-4455.42, 5625.63, 60.58, -1.2], [-4454.77, 5629.63, 60.35, -1.33], [-4453.94, 5634, 59.89, -1.23], [-4452.16, 5640.17, 59.1, -0.96], [-4450.36, 5646.33, 58.12, -0.49], [-4448.59, 5652.5, 57.13, -0.02] ] } ] ]
FIX += [ [ 981, -4431.69, 5711.21, -4448.59, 5652.5, { 'rows': [ [-4431.69, 5711.21, 52.74, 0.0], [-4433.71, 5704.19, 52.79, 0.09], [-4435.74, 5697.16, 52.99, 0.38], [-4437.77, 5690.13, 53.32, 0.64], [-4439.93, 5682.61, 53.71, 0.88], [-4442.1, 5675.08, 54.23, 0.99], [-4444.26, 5667.55, 55.01, 0.84], [-4446.43, 5660.02, 56.02, 0.46], [-4448.59, 5652.5, 57.13, -0.02] ] } ] ]
# (the service way 24992 off 3282 at its east end: from the new junction height down to its own map height over 29 m)
FIX += [ [ 24992, -4430.02, 5616.72, -4435.91, 5588.59, { 'rows': [ [ -4430.02, 5616.72, 60.33, -0.44 ], [ -4431.89, 5609.68, 60.0, -0.21 ], [ -4433.66, 5602.99, 59.5, -0.27 ], [ -4434.79, 5595.79, 58.8, -0.16 ], [ -4435.91, 5588.59, 58.05, 0.0 ] ] } ] ]
# The level crossing at Kitseküla (map health scan find -317,2783, 17 Dec 2026): the map built a railway viaduct here and dug the street
# and the small roundabout west of it 1.5..5.9 m under the 1 m lidar; the photo has a level crossing. Every point of these ways (and the ways touching them)
# takes the lidar (5 x 5 m p10, 1-2-1 between nodes, nodes raw so shared ones agree; the mini roundabout's nodes lie on its
# treed island, so within 6 m of it one level, 21.65 (the open ring reads 21.3 north .. 22.0 south; a sloped ring under the flat junction
# discs gave more steps, walls/check.py); nodes shared with ways left alone keep the map's height.
LC_ROWS = {"19980":[[-355.6,2797.8,21.65,-1.37],[-356.7,2802.7,22.06,-1.58],[-357.4,2808.5,22.33,-1.68],[-358.1,2811.1,22.44,-1.67]],"23448":[[-353.4,2771.3,20.85,0.0],[-353.6,2775.4,21.04,-0.3],[-354.1,2778.8,21.09,-0.53]],"34116":[[-358.1,2811.1,22.44,-1.67],[-359.9,2817.6,22.31,-1.26],[-362.7,2825.0,22.02,-0.66],[-365.3,2830.6,21.77,-0.24]],"35429":[[-284.1,2752.8,21.61,-0.11],[-289.0,2758.6,21.84,-0.48],[-293.8,2764.3,22.26,-1.15],[-298.3,2769.3,22.76,-1.98],[-302.7,2774.4,23.29,-2.89],[-308.1,2780.1,23.88,-3.89],[-312.4,2783.6,24.34,-4.71],[-317.5,2786.8,24.6,-5.31],[-321.8,2789.2,24.75,-5.73],[-327.5,2791.3,24.72,-5.88],[-331.6,2792.7,24.51,-5.69],[-335.6,2794,23.98,-5.05],[-340.2,2795.5,23.18,-4.03],[-344.5,2796.8,22.52,-3.1],[-349.8,2798.8,22.07,-2.34]],"35430":[[-302.3,2765.4,22.82,-2.38],[-307.5,2771.3,23.6,-3.53],[-312.0,2775.4,24.12,-4.4],[-313.9,2777.0,24.29,-4.77],[-317.0,2779.4,24.44,-5.18],[-321.4,2782.0,24.58,-5.52],[-326.9,2784.7,24.51,-5.52],[-332.7,2786.9,24.26,-5.18],[-336.2,2787.7,23.56,-4.26],[-342.0,2788.4,22.12,-2.47]],"39966":[[-342.0,2788.4,22.12,-2.47],[-349.1,2789.4,21.7,-1.8],[-351.8,2789.8,21.58,-1.5],[-354.8,2790.7,21.62,-1.36],[-356.0,2791.2,21.65,-1.26]],"39967":[[-362.9,2789.6,21.29,-0.56],[-360.9,2792.8,21.56,-0.98],[-359.3,2794.8,21.65,-1.19]],"39974":[[-342.0,2788.4,22.12,-2.47],[-347.8,2786.6,21.64,-1.74],[-350.5,2785.4,21.41,-1.31],[-351.8,2782.9,21.26,-0.93],[-354.1,2778.8,21.09,-0.53]],"39975":[[-358.1,2811.1,22.44,-1.67],[-356.8,2808.5,22.43,-1.97],[-354.1,2803.0,22.27,-2.12],[-352.1,2799.6,22.07,-2.15],[-349.8,2798.8,22.07,-2.34]],"39976":[[-288.8,2748.8,21.69,-0.07],[-291.5,2752.0,21.84,-0.33],[-294.3,2755.1,22.0,-0.65],[-296.8,2757.4,22.22,-1.13],[-299.7,2761.5,22.53,-1.78],[-302.3,2765.4,22.82,-2.38]],"40084":[[-362.9,2789.6,21.29,-0.56],[-362.8,2795.9,21.53,-0.76],[-363.3,2799.1,21.53,-0.73]],"40086":[[-354.1,2778.8,21.09,-0.53],[-355.9,2786.3,21.28,-0.77],[-356.0,2791.2,21.65,-1.26]],"40087":[[-359.3,2794.8,21.65,-1.19],[-356.0,2791.2,21.65,-1.26]],"40088":[[-349.8,2798.8,22.07,-2.34],[-351.5,2798.6,21.91,-2.04],[-354.5,2798.0,21.73,-1.66],[-355.6,2797.8,21.65,-1.37]],"40089":[[-356.0,2791.2,21.65,-1.26],[-356.4,2795.6,21.65,-1.32],[-355.6,2797.8,21.65,-1.37]],"40090":[[-355.6,2797.8,21.65,-1.37],[-358.7,2795.4,21.65,-1.28],[-359.3,2794.8,21.65,-1.19]],"40091":[[-363.3,2799.1,21.53,-0.73],[-361.5,2796.7,21.62,-1.0],[-359.3,2794.8,21.65,-1.19]],"40092":[[-368.9,2823.2,21.87,-0.07],[-367.4,2818.7,22.13,-0.34],[-366.4,2814.1,22.1,-0.47],[-365.4,2809.8,21.86,-0.48],[-364.4,2805.5,21.69,-0.58],[-363.3,2799.1,21.53,-0.73]],"40093":[[-362.9,2789.6,21.29,-0.56],[-363.5,2787.7,21.27,-0.41],[-363.2,2784.3,21.22,-0.26]],"40094":[[-299.0,2750.9,21.94,-0.28],[-297.3,2752.4,22.0,-0.48],[-294.3,2755.1,22.0,-0.65]]}
FIX += [ [ int( k ), 0, 0, 0, 0, { 'rows': v } ] for k, v in LC_ROWS.items() ]
# (left out: 35273 (0.13 m step at its junction with 1634: the end eased over one point), 967, 1218, 37035, 27748: the way ends at a junction while still 0.5 m+ off, a step would come there)
DSM = sys.argv[ 1 ]; os.makedirs( DSM, exist_ok = True )
C = 'public/city/'
def sheet( x, z ):
	E, N = x + 542000, 6589000 - z
	return int( N // 1000 ) - 6000, int( E // 1000 )
cache = {}
def dsm( n, e ):
	s = f'{n}{e}'
	if s not in cache:
		p = f'{DSM}/{s}_dsm_1m.tif'
		if not os.path.exists( p ):
			subprocess.run( [ 'curl', '-s', '-m', '120', '-A', 'Mozilla/5.0', '-o', p, f'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut={s}&andmetyyp=ndsm_abs_1m_geotiff&dl=1&f={s}_dsm_1m.tif&page_id=614' ], check = True )
		cache[ s ] = np.array( Image.open( p ) ).astype( float )
	return cache[ s ]
def road( x, z ):
	# the road surface: 20th percentile of the 1 m lidar 7 x 7 m round the point (cars and kerbs above it)
	n, e = sheet( x, z ); a = dsm( n, e )
	E, N = x + 542000, 6589000 - z
	i, j = int( E - e * 1000 ), int( ( n + 6000 ) * 1000 + 1000 - N )
	w = a[ max( 0, j - 3 ): j + 4, max( 0, i - 3 ): i + 4 ]
	return float( np.percentile( w, 20 ) )
pts = {}
ids = set()
for f in FIX: ids |= set( f[ 0 ] if isinstance( f[ 0 ], list ) else [ f[ 0 ] ] )
for f in glob.glob( C + 'pk_o_*.txt' ):
	for line in open( f ):
		d = json.loads( line.split( '\t', 1 )[ 1 ] )
		for w in d.get( 'w', [] ):
			if len( w ) < 13 or w[ 12 ] not in ids or not isinstance( w[ 9 ], list ): continue
			F = w[ 7 ]
			for k in range( len( w[ 9 ] ) ): pts.setdefault( w[ 12 ], {} )[ ( round( F[ 2 * k ], 2 ), round( F[ 2 * k + 1 ], 2 ) ) ] = w[ 9 ][ k ]
def chain( P ):
	# the way's points in order, from one end (the point farthest from the middle)
	P = [ ( x, z, y ) for ( x, z ), y in P.items() ]
	cx, cz = sum( p[ 0 ] for p in P ) / len( P ), sum( p[ 1 ] for p in P ) / len( P )
	cur = max( P, key = lambda p: ( p[ 0 ] - cx ) ** 2 + ( p[ 1 ] - cz ) ** 2 ); P.remove( cur ); ch = [ cur ]
	while P:
		q = min( P, key = lambda p: ( p[ 0 ] - ch[ -1 ][ 0 ] ) ** 2 + ( p[ 1 ] - ch[ -1 ][ 1 ] ) ** 2 ); P.remove( q ); ch.append( q )
	return ch
out = json.load( open( 'src/way-levels.json' ) )[ 'ways' ] if os.path.exists( 'src/way-levels.json' ) and os.environ.get( 'KEEP' ) else {}
for f in FIX:
	wid, ax, az, bx, bz = f[ :5 ]; opt = f[ 5 ] if len( f ) > 5 else {}
	if 'rows' in opt: out[ str( wid ) ] = opt[ 'rows' ]; continue
	# (several ways end to end: one chain, the profile stored under each)
	W = wid if isinstance( wid, list ) else [ wid ]
	P = {}
	for w in W: P.update( pts[ w ] )
	ch = chain( P )
	near = lambda x, z: min( range( len( ch ) ), key = lambda k: ( ch[ k ][ 0 ] - x ) ** 2 + ( ch[ k ][ 1 ] - z ) ** 2 )
	i0, i1 = sorted( [ near( ax, az ), near( bx, bz ) ] )
	L = [ road( x, z ) for x, z, y in ch ]
	if opt.get( 'median' ): L = [ sorted( L[ max( 0, k - 2 ): k + 3 ] )[ len( L[ max( 0, k - 2 ): k + 3 ] ) // 2 ] for k in range( len( L ) ) ] # parked cars, trees
	for dax, daz, dbx, dbz in opt.get( 'deck', [] ):
		# under a deck the lidar has the tracks: straight between the street's heights at the portals
		d0, d1 = sorted( [ near( dax, daz ), near( dbx, dbz ) ] )
		for k in range( d0 + 1, d1 ): L[ k ] = L[ d0 ] + ( L[ d1 ] - L[ d0 ] ) * ( k - d0 ) / ( d1 - d0 )
	off = lambda k: abs( ch[ k ][ 2 ] - L[ k ] ) >= 0.3
	s0 = i0
	while s0 > 0 and ( math.hypot( ch[ s0 ][ 0 ] - ch[ i0 ][ 0 ], ch[ s0 ][ 1 ] - ch[ i0 ][ 1 ] ) < 30 or off( s0 ) ) and math.hypot( ch[ s0 ][ 0 ] - ch[ i0 ][ 0 ], ch[ s0 ][ 1 ] - ch[ i0 ][ 1 ] ) < 80: s0 -= 1
	s1 = i1
	while s1 < len( ch ) - 1 and ( math.hypot( ch[ s1 ][ 0 ] - ch[ i1 ][ 0 ], ch[ s1 ][ 1 ] - ch[ i1 ][ 1 ] ) < 30 or off( s1 ) ) and math.hypot( ch[ s1 ][ 0 ] - ch[ i1 ][ 0 ], ch[ s1 ][ 1 ] - ch[ i1 ][ 1 ] ) < 80: s1 += 1
	seg, Ls = ch[ s0: s1 + 1 ], L[ s0: s1 + 1 ]
	S = [ ( Ls[ max( 0, k - 1 ) ] + 2 * Ls[ k ] + Ls[ min( len( Ls ) - 1, k + 1 ) ] ) / 4 for k in range( len( Ls ) ) ]
	if opt.get( 'deck' ):
		for dax, daz, dbx, dbz in opt[ 'deck' ]:
			d0, d1 = sorted( [ near( dax, daz ), near( dbx, dbz ) ] )
			for k in range( max( 0, d0 - s0 ), min( len( S ), d1 - s0 + 1 ) ): S[ k ] = Ls[ k ]
	S[ 0 ], S[ -1 ] = seg[ 0 ][ 2 ], seg[ -1 ][ 2 ]
	rows = []
	for ( x, z, y ), s in zip( seg, S ):
		print( f'{wid} {x:8.1f} {z:8.1f}  map {y:6.2f}  lidar {s:6.2f}  {y - s:+.2f}' )
		rows.append( [ round( x, 2 ), round( z, 2 ), round( s, 2 ), round( y - s, 2 ) ] )
	ends = [ abs( Ls[ 1 ] - seg[ 1 ][ 2 ] ), abs( Ls[ -2 ] - seg[ -2 ][ 2 ] ) ] if len( seg ) > 2 else [ 9, 9 ]
	print( wid, 'points', len( seg ), 'max', max( abs( r[ 3 ] ) for r in rows ), 'next to the ends', [ round( e, 2 ) for e in ends ] )
	for w in W: out[ str( w ) ] = rows
json.dump( { 'ways': out }, open( 'src/way-levels.json', 'w' ), separators = ( ',', ':' ) )
