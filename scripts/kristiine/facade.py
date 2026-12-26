# Kristiine keskus: its facades as elements of src/mall-kit.js, in the building's frame (build.py's u, v; heights absolute, street 8.3).
# build.py imports this. Read off photos (22 Dec 2026), placed on the 2023 photo and lidar (fins blocks, box, canopy corner, tower, screens):
#   Endla front, 2019 rebuild, name without the former owner's mark: megameediagrupp.ee (Kristiine keskus, sissepääsud; also the plan with
#     the entrances: Endla door at the box's west end, car park door in the middle of the south front); etsnord.ee aerial; oma.ee
#   north side by the Circle K, the east fins: err.ee and tv3.ee, Feb 2024
#   car park side, the 24 boards, Lido, the red screens and the white tower: visitestonia.com (Kristiine keskus)
#   shops open now: kristiinekeskus.ee/kauplused, 22 Dec 2026. On a photo but gone from the list: SEB, iDeal, Hemtex kept / checked below
# Names are plain type in the chain's colour (mall-law.md), not logos.
import math
G = 8.3
N, S, E = [ 0, - 1 ], [ 0, 1 ], [ 1, 0 ]
DARK, BOARD, SILVER, GOLD = '#4b4e55', '#1d222b', '#dfe3e6', '#e0a81f'
BX0, BX1, BXV = - 1331.5, - 1295.5, 597.5 # the dark box: west, east, front
NOTCH = [ ( - 1311.5, BXV ), ( - 1320.0, 603.6 ), ( BX0, 603.6 ) ] # the entrance steps back under the canopy

def facade( ramp, uv_of, west, doors, levels ):
	A = []
	add = lambda t, **k: A.append( dict( t = t, **k ) )
	name = lambda s, at, n, y, w, h, **k: add( 'sign', s = s, at = list( at ), n = n, y = y, w = w, h = h, **k )
	# ---- Endla: the dark box ----
	add( 'panels', a = [ NOTCH[ 0 ][ 0 ], BXV ], b = [ BX1, BXV ], n = N, y0 = G - 0.4, y1 = 22.9, w = 1.9, h = 4.8, c = DARK, hard = 1 )
	# over the entrance the front hangs from the canopy's line up
	L, D, AP = ( NOTCH[ 0 ][ 0 ], BXV, 13.6 ), ( BX0, BXV, 18.0 ), ( BX0 - 0.2, 593.4, 18.9 )
	add( 'quad', p = [ [ *L ], [ *D ], [ BX0, BXV, 22.9 ], [ NOTCH[ 0 ][ 0 ], BXV, 22.9 ] ], c = DARK )
	for k in range( 1, 11 ): # its sheet joints
		u = L[ 0 ] - k * 1.9; y = L[ 2 ] + ( D[ 2 ] - L[ 2 ] ) * k * 1.9 / ( L[ 0 ] - BX0 )
		if u > BX0: add( 'bar', p = [ [ u, BXV - 0.02, y ], [ u, BXV - 0.02, 22.9 ] ], s = 0.05, c = '#1a1b1e' )
	# the canopy: a gold underside folding out to a corner over the pavement, a white edge with a line of light, one white post
	BR, BL = ( BX0, 603.6, 15.4 ), ( NOTCH[ 1 ][ 0 ], 603.6, 13.0 )
	add( 'quad', p = [ [ *L ], [ *AP ], [ *BR ], [ *BL ] ], c = [ '#c08a22', '#d59d30', '#9c6c18', '#9c6c18' ], both = 1, glow = 1 )
	add( 'quad', p = [ [ L[ 0 ], L[ 1 ], L[ 2 ] + 0.35 ], [ AP[ 0 ], AP[ 1 ], AP[ 2 ] + 0.35 ], [ D[ 0 ], D[ 1 ], D[ 2 ] + 0.9 ], [ L[ 0 ], L[ 1 ], L[ 2 ] + 0.4 ] ], c = '#d8dadb', both = 1 )
	add( 'bar', p = [ [ L[ 0 ], L[ 1 ] - 0.1, L[ 2 ] + 0.15 ], [ AP[ 0 ], AP[ 1 ], AP[ 2 ] + 0.15 ], [ BX0 - 0.2, 603.6, 16.0 ] ], s = 0.42, c = '#eceeef' )
	add( 'bar', p = [ [ L[ 0 ], L[ 1 ] - 0.05, L[ 2 ] - 0.1 ], [ AP[ 0 ] + 0.2, AP[ 1 ] + 0.15, AP[ 2 ] - 0.1 ] ], s = 0.1, c = '#fff6e0', glow = 1 )
	add( 'bar', p = [ [ BX0 + 0.3, 594.2, G - 0.3 ], [ BX0 + 0.3, 594.2, 18.6 ] ], s = 0.32, c = '#eceeef', hard = 1 )
	# the gold wall of the step back (perforated sheets), the doors at its end, the pavement in it
	gn = [ - ( NOTCH[ 1 ][ 1 ] - NOTCH[ 0 ][ 1 ] ), NOTCH[ 1 ][ 0 ] - NOTCH[ 0 ][ 0 ] ]; gl = math.hypot( *gn ); gn = [ round( gn[ 0 ] / gl, 4 ), round( gn[ 1 ] / gl, 4 ) ]
	add( 'panels', a = list( NOTCH[ 0 ] ), b = list( NOTCH[ 1 ] ), n = gn, y0 = G - 0.4, y1 = 14.2, w = 1.3, h = 3.2, c = '#bd8a24', hard = 1, glow = 1 )
	add( 'glass', a = [ NOTCH[ 1 ][ 0 ], 603.6 ], b = [ BX0, 603.6 ], n = N, y0 = G, y1 = 12.2, posts = [ 2.3, 4.6, 6.9, 9.2 ], hard = 1 )
	add( 'panels', a = [ NOTCH[ 1 ][ 0 ], 603.6 ], b = [ BX0, 603.6 ], n = N, y0 = 12.4, y1 = 15.6, w = 2.3, h = 3.2, c = '#6f8494' )
	name( 'KRISTIINE', ( - 1325.7, 603.6 ), N, 12.95, 4.2, 0.6, weight = 400 )
	add( 'floor', p = [ list( NOTCH[ 0 ] ), list( NOTCH[ 1 ] ), list( NOTCH[ 2 ] ), [ BX0, BXV - 0.2 ] ], c = '#8d8b86' )
	name( 'KRISTIINE', ( - 1303.6, BXV ), N, 19.9, 11.0, 1.75, weight = 400, o = 0.35 )
	# the places to eat, three columns: MySushi, Pelm, Poke Bowl, O'Learys, Hesburger, Gustav, Lido (on the photo; all open on 22 Dec 2026)
	for s, u, y in ( ( 'PELM', - 1304.4, 14.2 ), ( 'POKE BOWL', - 1308.8, 14.2 ), ( 'MYSUSHI', - 1300.0, 12.8 ), ( "O'LEARYS", - 1304.4, 12.8 ), ( 'HESBURGER', - 1300.0, 11.4 ), ( 'GUSTAV CAFE', - 1304.4, 11.4 ) ): name( s, ( u, BXV ), N, y, 3.5, 0.62 )
	name( 'LIDO', ( - 1308.8, BXV ), N, 11.4, 1.8, 0.55, bg = '#1c3fae', bw = 2.6, bh = 1.0 )
	# ---- the fins either side and round the east corner ----
	FC = [ SILVER, SILVER, SILVER, SILVER, GOLD, SILVER, SILVER, SILVER, '#4f86c6', SILVER, SILVER, GOLD, SILVER ]
	for a, b, n, line in ( ( [ - 1352.8, 599.5 ], [ BX0 - 0.4, 599.5 ], N, [ [ 0, 17.2 ], [ 0.45, 15.9 ], [ 1, 17.4 ] ] ), ( [ BX1 + 0.3, 599.5 ], [ - 1272.2, 599.5 ], N, [ [ 0, 17.4 ], [ 0.55, 16.0 ], [ 1, 16.6 ] ] ), ( [ - 1272.2, 599.5 ], [ - 1272.2, 611.0 ], E, [ [ 0, 15.6 ], [ 1, 16.6 ] ] ) ):
		add( 'panels', a = a, b = b, n = n, y0 = 12.9, y1 = 19.9, w = 3.0, h = 3.5, c = DARK )
		add( 'fins', a = a, b = b, n = n, y0 = 12.7, y1 = 21.6, step = 0.62, c = FC, line = line, light = '#f3f0ff' )
	# ---- the north side by the Circle K ----
	for v in ( 613.5, 616.0, 618.5, 621.0, 623.5 ): add( 'slab', a = [ - 1272.0, v ], b = [ - 1272.0, v + 1.6 ], n = E, y0 = 14.6, y1 = 15.9, c = '#26303a', o = 0.06 )
	name( 'MYFITNESS', ( - 1268.2, 625.1 ), N, 15.2, 6.0, 0.95 )
	name( 'H&M', ( - 1259.0, 635.4 ), N, 14.8, 7.5, 2.2 )
	ca, cb = [ - 1253.3, 635.6 ], [ - 1247.3, 642.2 ]
	add( 'grid', a = ca, b = cb, n = [ 0.74, - 0.6727 ], y0 = 13.2, y1 = 20.9, c = BOARD, rows = [ [ 'SINSAY' ], [ 'DEICHMANN' ], [ 'MOHITO' ] ], gap = 0.12, o = 0.6 )
	add( 'grid', a = [ - 1244.5, 646.4 ], b = [ - 1186.0, 646.4 ], n = N, y0 = 14.9, y1 = 20.1, c = BOARD, rail = [ 14.2, 20.6 ],
		rows = [ [ 'EURONICS', 'JYSK', 'APOLLO', 'NEW YORKER', 'RESERVED' ], [ 'ECCO', 'SPORTLAND', 'SPORTS DIRECT', 'GOLDTIME', 'HOUSE' ] ] )
	# ---- the car park side: 3 rows of 8 boards on a frame, Lido's band and windows under it ----
	( u0, v0 ), ( u1, v1 ) = west; wl = math.hypot( u1 - u0, v1 - v0 ); d = [ ( u1 - u0 ) / wl, ( v1 - v0 ) / wl ]; wn = [ round( - d[ 1 ], 5 ), round( d[ 0 ], 5 ) ]
	W = lambda t: [ round( u0 + d[ 0 ] * t, 3 ), round( v0 + d[ 1 ] * t, 3 ) ]
	# (photo: SEB and iDeal have no shop in today's list: an empty board, C&C the Apple dealer; the third of row two hung empty)
	add( 'grid', a = W( 14.3 ), b = W( 78.6 ), n = wn, y0 = 13.9, y1 = 22.4, c = BOARD, rail = [ 12.7, 23.7 ], rows = [
		[ 'RESERVED', 'HOUSE', 'I.L.U.', '', 'EURONICS', 'PEPCO', 'ELISA', 'MACTA BEAUTY' ],
		[ 'CROPP', 'DEICHMANN', '', 'TELE2', 'C&C', 'RADEMAR', 'APOLLO', 'GOLDTIME' ],
		[ 'SINSAY', 'HEMTEX', 'OLYMPIC CASINO', 'APOTHEKA', 'Q STORE', 'TELIA', 'SPORTS DIRECT', 'MYFITNESS' ] ] )
	add( 'slab', a = W( 47.5 ), b = W( 79.0 ), n = wn, y0 = 12.5, y1 = 13.5, o = 0.45, c = '#1c3fae' )
	for t in ( 52.5, 63.2, 73.5 ): name( 'LIDO', W( t ), wn, 13.0, 3, 0.5, o = 0.47 )
	for a, b in ( ( 38.5, 45.5 ), ( 49.0, 58.5 ), ( 61.0, 74.5 ) ): add( 'glass', a = W( a ), b = W( b ), n = wn, y0 = G + 0.3, y1 = 11.6, posts = [ 2.4, 4.8 ] if b - a < 10 else [ 2.4, 4.8, 7.4, 10.2 ], c = '#c9ccce' )
	name( 'CHI', W( 42 ), wn, 10.4, 1.6, 0.6, bg = '#c8202c', bw = 1.7, bh = 1.7, o = 0.3 )
	# ---- the ramp from Tulika ----
	# Seen on the 10 cm photo of April 2023: white parapets on both sides from the foot to the house, 7.6 m between them; at the foot a dark portal with a
	# red and white height bar; along the car park side of the upper half eleven tall fins on white masts, 3.6 m apart. The lift gate is OSM's (barrier=lift_gate,
	# open 07:40..23:00): the arm stands up at noon (public/streetkit.json). Not seen from the side: the fins' height (off their shadows, about 5 m) and the portal's.
	E1 = []
	for x, z, y in ramp[ 1 : ]:
		u, v = uv_of( x, z ); E1.append( ( u, v, y ) )
		if y >= levels[ 'floor' ] and len( E1 ) > 2 and E1[ - 2 ][ 2 ] >= levels[ 'floor' ]: break # the point inside the wall
	dr = ( E1[ - 1 ][ 0 ] - E1[ 0 ][ 0 ], E1[ - 1 ][ 1 ] - E1[ 0 ][ 1 ] ); rl = math.hypot( *dr ); rd = ( dr[ 0 ] / rl, dr[ 1 ] / rl ); rs = ( - rd[ 1 ], rd[ 0 ] ) # its south side
	off = lambda p, o: ( round( p[ 0 ] + rs[ 0 ] * o, 2 ), round( p[ 1 ] + rs[ 1 ] * o, 2 ) )
	def on( s ): # the point s metres up from the foot
		u, v = E1[ 0 ][ 0 ] + rd[ 0 ] * s, E1[ 0 ][ 1 ] + rd[ 1 ] * s
		for p, q in zip( E1, E1[ 1 : ] ):
			a, b = ( ( e[ 0 ] - E1[ 0 ][ 0 ] ) * rd[ 0 ] + ( e[ 1 ] - E1[ 0 ][ 1 ] ) * rd[ 1 ] for e in ( p, q ) )
			if s <= b or q is E1[ - 1 ]: return ( u, v, p[ 2 ] + ( q[ 2 ] - p[ 2 ] ) * min( 1, max( 0, ( s - a ) / ( b - a ) ) ) )
	WH, WI, PT = '#dcdedd', '#c9cccb', 1.05
	for sd in ( - 1, 1 ):
		for p, q in zip( E1, E1[ 1 : ] ):
			i0, i1, o0, o1 = off( p, 4.0 * sd ), off( q, 4.0 * sd ), off( p, 4.32 * sd ), off( q, 4.32 * sd ); Y = lambda e, h: round( e[ 2 ] + h, 2 )
			F4 = [ [ [ *i0, Y( p, - 0.1 ) ], [ *i1, Y( q, - 0.1 ) ], [ *i1, Y( q, PT ) ], [ *i0, Y( p, PT ) ] ], [ [ *o1, Y( q, - 0.8 ) ], [ *o0, Y( p, - 0.8 ) ], [ *o0, Y( p, PT ) ], [ *o1, Y( q, PT ) ] ], [ [ *i0, Y( p, PT ) ], [ *i1, Y( q, PT ) ], [ *o1, Y( q, PT ) ], [ *o0, Y( p, PT ) ] ] ]
			for k, f in enumerate( F4 ): add( 'quad', p = f if sd < 0 else f[ : : - 1 ], c = ( WI if sd < 0 else '#8e9499', WH, WH )[ k ], hard = 1, **( { 'glow': 1 } if sd > 0 and k == 0 else {} ) ) # (the south one's inner face is in full shade all day: near black without a light of its own)
		p = E1[ 0 ]; f = [ [ *off( p, 4.32 * sd ), p[ 2 ] - 0.8 ], [ *off( p, 4.0 * sd ), p[ 2 ] - 0.8 ], [ *off( p, 4.0 * sd ), p[ 2 ] + PT ], [ *off( p, 4.32 * sd ), p[ 2 ] + PT ] ]
		add( 'quad', p = f if sd < 0 else f[ : : - 1 ], c = WH, hard = 1 )
	# the portal over the foot: two dark posts on the parapets' outside, a beam, the height bar in red and white hanging under it
	p = on( 0.5 ); py = p[ 2 ]
	for sd in ( - 1, 1 ): add( 'bar', p = [ [ *off( p, 4.5 * sd ), py - 0.6 ], [ *off( p, 4.5 * sd ), py + 3.5 ] ], s = 0.2, c = '#33363b' )
	add( 'bar', p = [ [ *off( p, - 4.6 ), py + 3.45 ], [ *off( p, 4.6 ), py + 3.45 ] ], s = 0.22, c = '#33363b' )
	for k in range( 8 ): add( 'bar', p = [ [ *off( p, - 3.6 + 0.9 * k ), py + 3.05 ], [ *off( p, - 2.7 + 0.9 * k ), py + 3.05 ] ], s = 0.12, c = '#c9201c' if k % 2 == 0 else '#f1f1ec' )
	# the low wall under it on the car park side
	for p, q in zip( E1, E1[ 1 : ] ):
		if min( p[ 0 ], q[ 0 ] ) < - 1318: continue
		a, b = off( p, 4.36 ), off( q, 4.36 )
		add( 'quad', p = [ [ *a, 12.7 ], [ *b, 12.7 ], [ *b, round( max( 13.4, q[ 2 ] - 0.5 ), 2 ) ], [ *a, round( max( 13.4, p[ 2 ] - 0.5 ), 2 ) ] ], c = '#8b8f93', both = 1 )
	# the fins: a white mast from the ground, a pale sheet standing on the parapet, wide at its foot
	for k in range( 11 ):
		s = rl - 5.2 - 3.63 * k; p = on( s ); b, t, m = p[ 2 ] + PT, p[ 2 ] + PT + 4.2, off( p, 5.0 )
		add( 'bar', p = [ [ *m, G - 0.3 ], [ *off( p, 4.6 ), round( t, 2 ) ] ], s = 0.24, c = '#e6e8e9' )
		T3 = [ [ *off( p, 4.16 ), round( b, 2 ) ], [ *off( p, 4.95 ), round( b, 2 ) ], [ *off( p, 4.55 ), round( t, 2 ) ] ]
		for f in ( T3, T3[ : : - 1 ] ): add( 'tri', p = f, c = '#b9c9d2' )
	at = lambda u: min( ( on( i ) for i in range( int( rl ) ) ), key = lambda p: abs( p[ 0 ] - u ) )
	name( 'MYFITNESS', off( at( - 1271 ), 4.35 ), [ round( rs[ 0 ], 4 ), round( rs[ 1 ], 4 ) ], 15.0, 6.6, 0.95 )
	mv = 751.0; mu = u0 + ( mv - v0 ) * ( u1 - u0 ) / ( v1 - v0 )
	name( 'COOP PEREMARKET', ( mu, mv ), wn, 22.45, 7.0, 0.75, bg = '#0a4ea2', bw = 8.4, bh = 1.5, o = 0.45, fg = '#ffffff' ) # Prisma's board on the photo; Coop since 6 Oct 2026
	name( 'P', ( mu, mv + 5.6 ), wn, 21.9, 1.2, 0.9, bg = '#1b5fae', bw = 1.6, bh = 1.6, o = 0.45, fg = '#ffffff' )
	# ---- the south front ----
	SV = 822.0
	add( 'panels', a = [ - 1249.6, SV ], b = [ - 1233.0, SV ], n = S, y0 = 12.4, y1 = 18.7, w = 1.6, h = 6.3, c = '#56606d', o = 0.35 )
	for s, u, y, w, h in ( ( 'H&M', - 1246.4, 17.1, 3.6, 1.25 ), ( 'APOLLO', - 1246.2, 14.9, 4.4, 0.95 ), ( 'MYFITNESS', - 1239.0, 16.7, 5.6, 0.85 ), ( 'PETCITY', - 1239.0, 14.9, 4.6, 0.95 ) ): name( s, ( u, SV ), S, y, w, h, o = 0.5 )
	add( 'slab', a = [ - 1249.6, SV ], b = [ - 1233.0, SV ], n = S, y0 = 12.5, y1 = 13.5, o = 0.6, c = '#1c3fae' )
	for u in ( - 1246.3, - 1237.0 ): name( 'LIDO', ( u, SV ), S, 13.0, 3, 0.5, o = 0.62 )
	add( 'glass', a = [ - 1243.5, SV ], b = [ - 1234.5, SV ], n = S, y0 = G + 0.1, y1 = 11.8, posts = [ 1.8, 3.6, 5.4, 7.2 ], c = '#c9ccce' )
	name( "O'LEARYS", ( - 1242.0, SV ), S, 22.0, 6.5, 0.9, bg = '#17595a', bw = 14.5, bh = 1.6, o = 0.5 )
	add( 'panels', a = [ - 1233.0, SV ], b = [ - 1210.8, SV ], n = S, y0 = G - 0.3, y1 = 22.6, w = 1.7, h = 7.2, c = '#5d2422' )
	# the red house beside the tower
	R = '#d23a22'
	for a, b, n in ( ( [ - 1217.0, 826.0 ], [ - 1210.8, 826.0 ], S ), ( [ - 1217.0, SV ], [ - 1217.0, 826.0 ], [ - 1, 0 ] ), ( [ - 1210.8, SV ], [ - 1210.8, 826.0 ], E ) ): add( 'slab', a = a, b = b, n = n, y0 = G - 0.4, y1 = 25.5, c = R, o = 0.02, hard = 1 )
	add( 'quad', p = [ [ - 1217, SV - 0.3, 25.5 ], [ - 1217, 826, 25.5 ], [ - 1210.8, 826, 25.5 ], [ - 1210.8, SV - 0.3, 25.5 ] ], c = R, both = 1 )
	add( 'quad', p = [ [ - 1217, SV - 0.3, 22.4 ], [ - 1210.8, SV - 0.3, 22.4 ], [ - 1210.8, SV - 0.3, 25.5 ], [ - 1217, SV - 0.3, 25.5 ] ], c = R, both = 1 )
	# two curved screens of slats on white posts
	add( 'slats', p = [ [ - 1232.0, 823.1 ], [ - 1228.0, 823.6 ], [ - 1224.5, 824.7 ], [ - 1221.0, 826.6 ], [ - 1217.6, 829.2 ] ], y0 = 12.7, y1 = 24.7, count = 10, c = [ '#6e2c33', '#cf4a1c' ] )
	add( 'slats', p = [ [ - 1194.5, 829.2 ], [ - 1191.0, 826.9 ], [ - 1187.0, 825.3 ], [ - 1182.5, 824.4 ], [ - 1178.5, 824.0 ] ], y0 = 12.7, y1 = 23.2, count = 9, c = [ '#c8431b', '#a8381d' ] )
	WH = '#eef0f1'
	for u, v, y in ( ( - 1231.6, 823.5, 24.9 ), ( - 1224.3, 825.0, 24.5 ), ( - 1217.8, 829.0, 26.0 ), ( - 1212.0, 830.7, 26.0 ), ( - 1206.0, 831.3, 26.0 ), ( - 1200.0, 830.7, 26.0 ), ( - 1194.4, 829.0, 26.0 ), ( - 1187.0, 825.6, 23.4 ), ( - 1178.8, 824.3, 23.4 ) ): add( 'bar', p = [ [ u, v, G - 0.4 ], [ u, v, y ] ], s = 0.45, c = WH, hard = 1 )
	# the ring and the lattice of the tower
	ring = lambda y, k = 0: [ [ u, v - k, y ] for u, v in ( ( - 1219.6, 827.6 ), ( - 1216.0, 829.8 ), ( - 1211.0, 831.0 ), ( - 1206.0, 831.4 ), ( - 1201.0, 831.0 ), ( - 1196.0, 829.8 ), ( - 1192.4, 827.6 ) ) ]
	for y, k, s in ( ( 26.0, 0, 0.3 ), ( 26.0, 1.8, 0.2 ), ( 17.5, 0.2, 0.18 ), ( 13.4, 0.2, 0.22 ) ): add( 'bar', p = ring( y, k ), s = s, c = WH )
	for a, b in zip( ring( 26.0 ), ring( 26.0, 1.8 ) ): add( 'bar', p = [ a, b ], s = 0.16, c = WH )
	for u in ( - 1209.5, - 1202.5, - 1196.5 ): add( 'bar', p = [ [ u, SV, 23.4 ], [ u, 830.2, 23.4 ] ], s = 0.25, c = WH )
	for y0, y1 in ( ( 13.4, 17.5 ), ( 17.5, 21.6 ) ): add( 'bar', p = [ [ - 1199.6, 830.5, y0 ], [ - 1195, 829.2, y1 ], [ - 1199.6, 830.5, y1 ], [ - 1195, 829.2, y0 ] ], s = 0.12, c = WH )
	# the screen over the door and the car park entrance: a black portal, the name, sliding doors
	add( 'slab', a = [ - 1208.4, 831.5 ], b = [ - 1203.6, 831.5 ], n = S, y0 = 14.6, y1 = 23.6, o = 0.45, c = '#15171a' )
	add( 'slab', a = [ - 1208.1, 831.5 ], b = [ - 1203.9, 831.5 ], n = S, y0 = 14.9, y1 = 23.3, o = 0.5, c = '#c2185b', glow = 1 )
	name( 'KRISTIINE', ( - 1206.0, 831.5 ), S, 20.6, 3.6, 0.6, o = 0.52, weight = 400 )
	add( 'panels', a = [ - 1211.0, SV ], b = [ - 1201.0, SV ], n = S, y0 = 11.5, y1 = 14.2, w = 2.5, h = 2.7, c = '#23262b', o = 0.5 )
	for a, b in ( ( - 1210.8, - 1209.0 ), ( - 1203.0, - 1201.0 ) ): add( 'panels', a = [ a, SV ], b = [ b, SV ], n = S, y0 = G - 0.3, y1 = 11.5, w = 1.8, h = 3.2, c = '#23262b', o = 0.5 )
	add( 'glass', a = [ - 1209.0, SV ], b = [ - 1203.0, SV ], n = S, y0 = G, y1 = 11.3, posts = [ 1.5, 3.0, 4.5 ] )
	name( 'KRISTIINE', ( - 1206.0, SV ), S, 12.9, 6.2, 0.95, o = 0.55, weight = 400 )
	# ---- the doors on the parking levels (build.py doors) ----
	for lv, u, v, du, dv, w, text in doors:
		low = lv == 'floor'; y0 = levels[ lv ]; h = 2.35 if low else 2.7; o = 1.04 if low else 0.22; coop = text == 'COOP'
		add( 'sign', s = 'COOP PEREMARKET' if coop else 'KRISTIINE', at = [ u, v ], n = [ du, dv ], y = y0 + h - 0.18 if low else y0 + h + 0.75, w = 2.9 if low else 4.2, h = 0.26 if low else 0.5,
			bg = '#0a4ea2' if coop else '#23262b', bw = 3.2 if low else 4.8, bh = 0.5 if low else 0.95, o = o, fg = '#ffffff', glow = 1 )
	return A
