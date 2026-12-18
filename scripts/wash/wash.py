#!/usr/bin/env python3
# Car washes for the game: python3 scripts/wash/wash.py wash-osm.json   (the json from scripts/wash/osm.py)
# Writes src/wash-data.json: one item a wash,
#   { k, n (name), ch (chain), t (0 drive-through, 1 self-service, 2 hand wash), c, u, l, w, bays, thru, cut, osm }
#   c, u: middle and unit vector ALONG THE WAY THE CAR DRIVES; l: length along it; w: width across it (all bays together)
#   t 0: a lane through a hall (cut 1: the map's building is replaced by the game's own hall; cut 2: a passage through a bigger
#        building); thru 0: the far end is shut, the car backs out
#   t 1: `bays` bays side by side under a roof, the car stands in one
#   t 2: a marked place in front of the building's wall (u points at the wall)
# Hand corrections live in scripts/wash/wash_fix.py (DROP, SET, ADD); check sheets: SHEETS=dir python3 scripts/wash/wash.py ...
import sys, os, json, math, re, subprocess
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import nearest_points
import wash_fix
HERE = os.path.dirname( os.path.abspath( __file__ ) )
D = json.load( open( sys.argv[ 1 ] ) )
AREA = Polygon( [ ( e - 542000, 6589000 - n ) for e, n in json.load( open( os.path.join( HERE, '..', 'area.json' ) ) ) ] )
B = [ ( Polygon( b[ 'o' ] ).buffer( 0 ), b ) for b in D[ 'build' ] if len( b[ 'o' ] ) > 3 ]
ROADS = [ LineString( w[ 'o' ] ) for w in D[ 'ways' ] if w[ 'h' ] != 'service' or w[ 's' ] not in ( 'parking_aisle', 'driveway', 'drive-through' ) ]
FUEL = [ ( Point( e[ 'p' ] ) if 'p' in e else Polygon( e[ 'o' ] ).centroid, e[ 'tags' ].get( 'brand' ) or e[ 'tags' ].get( 'name' ) or '' ) for e in D[ 'fuel' ] ]

CHAINS = [ ( r'jazz', 'Jazz Pesulad' ), ( r'circle\s*k', 'Circle K' ), ( r'olerex', 'Olerex' ), ( r'neste', 'Neste' ), ( r'smartwash', 'Smartwash' ), ( r'aqua', 'Aqua Pesulad' ), ( r'linnapesula', 'Linnapesulad' ),
	( r'nutipesu', 'Nutipesu' ), ( r'\bnb\b', 'NB Autopesula' ), ( r'pese ise|tamway', 'Pese Ise' ), ( r'värvilised', 'Värvilised Autopesulad' ), ( r'diamond', 'Diamond' ), ( r'in pesu', 'In Pesulad' ),
	( r'mündipesula', 'Mündipesula' ), ( r'alexela', 'Alexela' ) ]
def chain( s ):
	for i, ( r, n ) in enumerate( CHAINS ):
		if re.search( r, s, re.I ): return i, n
	return 15, ''

def minrect( g ):
	r = g.minimum_rotated_rectangle; P = list( r.exterior.coords )[ : 4 ]
	e = [ ( P[ ( i + 1 ) % 4 ][ 0 ] - P[ i ][ 0 ], P[ ( i + 1 ) % 4 ][ 1 ] - P[ i ][ 1 ] ) for i in range( 2 ) ]
	L = [ math.hypot( *v ) for v in e ]; i = 0 if L[ 0 ] >= L[ 1 ] else 1
	return ( r.centroid.x, r.centroid.y ), ( e[ i ][ 0 ] / L[ i ], e[ i ][ 1 ] / L[ i ] ), L[ i ], L[ 1 - i ]
def blocked( x, z, skip = None ): return any( g.contains( Point( x, z ) ) for g, b in B if b[ 'id' ] != skip )
def openEnd( c, u, half, skip ): return not any( blocked( c[ 0 ] + u[ 0 ] * ( half + d ), c[ 1 ] + u[ 1 ] * ( half + d ), skip ) for d in ( 2.5, 5, 8 ) )

# is the ground there paved? read off the 10 cm orthophoto (grey, not green, not a roof's shadow line): a hand wash's place must be a yard
PH = {}
def paved( x, z ):
	from PIL import Image
	S = os.environ.get( 'SHEETS' ) or '/tmp/wash-photo'; os.makedirs( S, exist_ok = True )
	kx, kz = int( x // 60 ), int( z // 60 ); f = os.path.join( S, 'p_%d_%d.jpg' % ( kx, kz ) )
	if ( kx, kz ) not in PH:
		E, N = kx * 60 + 542000, 6589000 - kz * 60 - 60
		if not os.path.exists( f ) or os.path.getsize( f ) < 3000: subprocess.run( [ 'curl', '-s', '-m', '60', '-o', f, 'https://kaart.maaamet.ee/wms/fotokaart?service=WMS&version=1.1.1&request=GetMap&layers=EESTIFOTO&styles=&srs=EPSG:3301&bbox=%s,%s,%s,%s&width=300&height=300&format=image/jpeg' % ( E, N, E + 60, N + 60 ) ] )
		try: PH[ ( kx, kz ) ] = Image.open( f ).convert( 'RGB' )
		except Exception: PH[ ( kx, kz ) ] = None
	im = PH[ ( kx, kz ) ]
	if im is None: return False
	px, pz = int( ( x - kx * 60 ) * 5 ), int( ( z - kz * 60 ) * 5 ); n = ok = 0
	for dx in range( - 8, 9, 4 ):
		for dz in range( - 8, 9, 4 ):
			if 0 <= px + dx < 300 and 0 <= pz + dz < 300:
				r, g, b = im.getpixel( ( px + dx, pz + dz ) ); n += 1
				ok += ( max( r, g, b ) - min( r, g, b ) < 40 and 30 < ( r + g + b ) / 3 < 225 and g < max( r, b ) * 1.05 )
	return n > 0 and ok / n > 0.6

out = []
for e in D[ 'wash' ]:
	if e[ 'osm' ] in wash_fix.DROP: continue
	t = e[ 'tags' ]; own = Polygon( e[ 'o' ] ).buffer( 0 ) if 'o' in e and len( e[ 'o' ] ) > 3 else None
	p = own.centroid if own else Point( e[ 'p' ] if 'p' in e else e[ 'o' ][ 0 ] )
	if not AREA.contains( p ): continue
	name = t.get( 'name', '' ); label = ' '.join( [ name, t.get( 'brand', '' ), t.get( 'operator', '' ) ] )
	if re.search( r'scania', label, re.I ): continue # truck washes
	ci, ch = chain( label )
	if ci == 15:
		f = min( FUEL, key = lambda f: f[ 0 ].distance( p ) )
		if f[ 0 ].distance( p ) < 60: ci, ch = chain( f[ 1 ] ); name = name or ch
	if ch == 'Neste' : pass
	ss, au = t.get( 'self_service' ), t.get( 'automated' )
	if re.search( r'selve|isepesu|pese ise|mündi|nutipesu|wash24|smartwash|ehrle|kiirpesu', label, re.I ) or ( ss in ( 'yes', 'only' ) and au != 'yes' ): kind = 1
	elif au == 'yes' or re.search( r'tänav|automaat', label, re.I ) or ci in ( 1, 2, 3 ): kind = 0
	elif ss == 'only': kind = 0
	else: kind = 2
	it = { 'n': name or ch or [ 'Autopesula', 'Iseteeninduspesula', 'Käsipesula' ][ kind ], 'ch': ch, 't': kind, 'osm': e[ 'osm' ] }
	inb = next( ( ( g, b ) for g, b in B if g.contains( p ) ), None )
	if not own and inb and inb[ 0 ].area < 180 and kind != 2: own = inb[ 0 ] # a mark inside a building no bigger than a wash: that building is the wash
	if own and kind == 1:
		c, u, l, w = minrect( own ); v = ( - u[ 1 ], u[ 0 ] )
		# the bays stand side by side along the roof's long side; a roof much deeper than a car is two rows back to back (still one bay deep in the game)
		it.update( c = c, u = v, l = w, w = l, bays = max( 1, round( l / 5.4 ) ), cut = 1 )
		a, b_ = openEnd( c, v, w / 2, inb and inb[ 1 ][ 'id' ] ), openEnd( c, ( - v[ 0 ], - v[ 1 ] ), w / 2, inb and inb[ 1 ][ 'id' ] )
		it[ 'thru' ] = int( a and b_ )
		if not a and b_: it[ 'u' ] = ( - v[ 0 ], - v[ 1 ] ) # u points into the bay from its open side
	elif own and kind == 0:
		c, u, l, w = minrect( own ); sk = inb and inb[ 1 ][ 'id' ]
		a, b_ = openEnd( c, u, l / 2, sk ), openEnd( c, ( - u[ 0 ], - u[ 1 ] ), l / 2, sk )
		if not b_ and a: u = ( - u[ 0 ], - u[ 1 ] ) # drive in from the open end
		it.update( c = c, u = u, l = l, w = w, bays = 2 if w >= 11.5 else 1, cut = 1, thru = int( a and b_ ) )
	elif inb and kind == 1 and inb[ 0 ].area < 520 and not own:
		g, b = inb; c, u, l, w = minrect( g ); v = ( - u[ 1 ], u[ 0 ] )
		a, b_ = openEnd( c, v, w / 2, b[ 'id' ] ), openEnd( c, ( - v[ 0 ], - v[ 1 ] ), w / 2, b[ 'id' ] )
		if not a and b_: v = ( - v[ 0 ], - v[ 1 ] )
		it.update( c = c, u = v, l = w, w = l, bays = max( 1, round( l / 5.4 ) ), cut = 1, thru = int( a and b_ ) )
	elif inb and kind == 0 and inb[ 0 ].area < 700:
		g, b = inb; c, u, l, w = minrect( g ); v = ( - u[ 1 ], u[ 0 ] )
		s = ( p.x - c[ 0 ] ) * u[ 0 ] + ( p.y - c[ 1 ] ) * u[ 1 ]; s = max( - l / 2 + 2.6, min( l / 2 - 2.6, s ) )
		# the lane lies at an end of the building far more often than in its middle: snap to the nearer end
		s = math.copysign( l / 2 - 2.6, s ) if abs( s ) > l / 2 - 6 else s
		m = ( c[ 0 ] + u[ 0 ] * s, c[ 1 ] + u[ 1 ] * s )
		a, b_ = openEnd( m, v, w / 2, b[ 'id' ] ), openEnd( m, ( - v[ 0 ], - v[ 1 ] ), w / 2, b[ 'id' ] )
		if not b_ and a: v = ( - v[ 0 ], - v[ 1 ] )
		it.update( c = m, u = v, l = w, w = 5.2, bays = 1, cut = 2, thru = int( a and b_ ) )
	else:
		# a marked place in front of the nearest wall
		if not t.get( 'name' ) or ( inb and inb[ 0 ].area > 6000 ): print( 'left out', e[ 'osm' ], name, int( inb[ 0 ].area ) if inb else 0 ); continue # no name, or somewhere inside a shopping centre
		if inb or own:
			g = ( inb[ 0 ] if inb else own ); q = nearest_points( g.exterior, p )[ 0 ]
			best = None
			for ang in range( 0, 360, 10 ):
				dx, dz = math.cos( math.radians( ang ) ), math.sin( math.radians( ang ) ); m = ( q.x + dx * 4.2, q.y + dz * 4.2 )
				if g.buffer( 1.5 ).contains( Point( m ) ) or blocked( *m ) or any( r.distance( Point( m ) ) < 3 for r in ROADS ) or not paved( *m ): continue
				d = Point( m ).distance( g )
				if not best or d > best[ 0 ]: best = ( d, m, ( - dx, - dz ) )
			if not best: print( 'no place', e[ 'osm' ], name ); continue
			it.update( c = best[ 1 ], u = best[ 2 ], l = 6, w = 3.4, bays = 1, cut = 0, thru = 0, t = 2 )
			it[ 'wall' ] = round( Point( best[ 1 ] ).distance( g ), 2 )
		else:
			print( 'in the open', e[ 'osm' ], name ); continue
	if e[ 'osm' ] in wash_fix.SET: it.update( wash_fix.SET[ e[ 'osm' ] ] )
	out.append( it )
for a in wash_fix.ADD: out.append( dict( a ) )
# two marks of one wash (a node beside its own outline)
keep = []
for it in sorted( out, key = lambda i: ( i[ 't' ] == 2, i[ 'osm' ][ 0 ] != 'w' ) ):
	if any( k[ 't' ] == it[ 't' ] and math.hypot( k[ 'c' ][ 0 ] - it[ 'c' ][ 0 ], k[ 'c' ][ 1 ] - it[ 'c' ][ 1 ] ) < 30 for k in keep ) and it[ 'osm' ] not in wash_fix.SET: print( 'double', it[ 'osm' ], it[ 'n' ] ); continue
	keep.append( it )
seen = set()
for it in sorted( keep, key = lambda i: i[ 'osm' ] ):
	ci = chain( it[ 'ch' ] or it[ 'n' ] )[ 0 ]
	k = ( ( int( ( it[ 'c' ][ 0 ] + 20000 ) // 64 ) * 1024 + int( ( it[ 'c' ][ 1 ] + 20000 ) // 64 ) ) * 4 + it[ 't' ] ) * 4
	while k in seen: k += 1
	seen.add( k ); it[ 'k' ] = k
	it[ 'c' ] = [ round( it[ 'c' ][ 0 ], 2 ), round( it[ 'c' ][ 1 ], 2 ) ]; it[ 'u' ] = [ round( it[ 'u' ][ 0 ], 4 ), round( it[ 'u' ][ 1 ], 4 ) ]; it[ 'l' ] = round( it[ 'l' ], 2 ); it[ 'w' ] = round( it[ 'w' ], 2 )
keep.sort( key = lambda i: i[ 'k' ] )
json.dump( keep, open( os.path.join( HERE, '..', '..', 'src', 'wash-data.json' ), 'w' ), ensure_ascii = False, separators = ( ',', ':' ) )
from collections import Counter
print( len( keep ), 'washes', Counter( i[ 't' ] for i in keep ), Counter( i[ 'ch' ] for i in keep ).most_common() )

S = os.environ.get( 'SHEETS' )
if S:
	from PIL import Image, ImageDraw
	os.makedirs( S, exist_ok = True ); R = 45; PX = 450; tiles = []
	for it in sorted( keep, key = lambda i: ( i[ 't' ], i[ 'k' ] ) ):
		cx, cz = it[ 'c' ]; E, N = cx + 542000, 6589000 - cz; f = os.path.join( S, 'o_%d.jpg' % it[ 'k' ] )
		if not os.path.exists( f ) or os.path.getsize( f ) < 3000: subprocess.run( [ 'curl', '-s', '-m', '60', '-o', f, 'https://kaart.maaamet.ee/wms/fotokaart?service=WMS&version=1.1.1&request=GetMap&layers=EESTIFOTO&styles=&srs=EPSG:3301&bbox=%s,%s,%s,%s&width=%d&height=%d&format=image/jpeg' % ( E - R, N - R, E + R, N + R, PX, PX ) ] )
		try: im = Image.open( f ).convert( 'RGB' )
		except Exception: im = Image.new( 'RGB', ( PX, PX ), 'gray' )
		d = ImageDraw.Draw( im ); P = lambda x, z: ( ( x - cx + R ) / ( 2 * R ) * PX, ( z - cz + R ) / ( 2 * R ) * PX )
		u = it[ 'u' ]; v = ( - u[ 1 ], u[ 0 ] ); hl, hw = it[ 'l' ] / 2, it[ 'w' ] / 2
		q = [ P( cx + u[ 0 ] * a * hl + v[ 0 ] * b * hw, cz + u[ 1 ] * a * hl + v[ 1 ] * b * hw ) for a, b in ( ( - 1, - 1 ), ( 1, - 1 ), ( 1, 1 ), ( - 1, 1 ) ) ]
		col = [ '#ff3030', '#30c0ff', '#ffe000' ][ it[ 't' ] ]
		d.polygon( q, outline = col ); d.line( [ q[ 0 ], q[ 1 ] ], fill = col, width = 1 )
		for i in range( 1, it[ 'bays' ] ):
			b = - 1 + 2 * i / it[ 'bays' ]; d.line( [ P( cx - u[ 0 ] * hl + v[ 0 ] * b * hw, cz - u[ 1 ] * hl + v[ 1 ] * b * hw ), P( cx + u[ 0 ] * hl + v[ 0 ] * b * hw, cz + u[ 1 ] * hl + v[ 1 ] * b * hw ) ], fill = col )
		# the arrow: the way in
		a0, a1 = P( cx - u[ 0 ] * ( hl + 9 ), cz - u[ 1 ] * ( hl + 9 ) ), P( cx - u[ 0 ] * ( hl - 2 ), cz - u[ 1 ] * ( hl - 2 ) )
		d.line( [ a0, a1 ], fill = '#ffffff', width = 3 ); d.ellipse( [ a1[ 0 ] - 5, a1[ 1 ] - 5, a1[ 0 ] + 5, a1[ 1 ] + 5 ], fill = '#ffffff' )
		if it[ 'thru' ]: e1 = P( cx + u[ 0 ] * ( hl + 8 ), cz + u[ 1 ] * ( hl + 8 ) ); d.line( [ P( cx + u[ 0 ] * hl, cz + u[ 1 ] * hl ), e1 ], fill = '#40ff40', width = 3 )
		d.rectangle( [ 0, 0, PX, 30 ], fill = '#000000' ); d.text( ( 4, 2 ), '%d %s %s' % ( len( tiles ), it[ 'osm' ], it[ 'n' ][ : 30 ].encode( 'ascii', 'replace' ).decode() ), fill = '#ffffff' ); d.text( ( 4, 15 ), 't%d bays%d thru%d cut%d  %d,%d' % ( it[ 't' ], it[ 'bays' ], it[ 'thru' ], it[ 'cut' ], cx, cz ), fill = col )
		tiles.append( im )
	T = 340
	for i in range( 0, len( tiles ), 16 ):
		sh = Image.new( 'RGB', ( T * 4, T * 4 ) )
		for j, im in enumerate( tiles[ i : i + 16 ] ): sh.paste( im.resize( ( T, T ) ), ( j % 4 * T, j // 4 * T ) )
		sh.save( os.path.join( S, 'sheet_%02d.jpg' % ( i // 16 ) ), quality = 82 )
