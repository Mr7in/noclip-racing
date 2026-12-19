#!/usr/bin/env python3
# EV charging stations for the game: python3 scripts/charge/charge.py charge-osm.json   (the json from scripts/charge/osm.py)
# Writes src/charge-data.json, one item a station:
#   { k, b (brand no., BRANDS), kw (the strongest plug), s: [ [ x, z ] .. ] middles of the stalls, u: [ ux, uz ] the way a parked
#     car's nose points (the chargers stand at that end), w: stall pitch, d: stall depth, r: 1 the stalls are the parking plan's
#     own (public/park), 0 laid by this script (lines drawn by the game), osm }
# SHEETS=dir also draws each station over the 10 cm orthophoto (16 a sheet).
import sys, os, json, math, re, glob, subprocess
from collections import Counter, defaultdict
from shapely.geometry import Polygon, Point, LineString
from shapely.strtree import STRtree
import charge_fix as FIX
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.join( HERE, '..', '..' )
D = json.load( open( sys.argv[ 1 ] ) )
AREA = Polygon( [ ( e - 542000, 6589000 - n ) for e, n in json.load( open( os.path.join( HERE, '..', 'area.json' ) ) ) ] )
# the order is part of the stations' keys: add at the end, never reorder
BRANDS = [ 'Enefit', 'Alexela', 'eTerminal', 'Eleport', 'Elektrum Drive', 'Ignitis ON', 'LIFF', 'VOOL', 'Lidl', 'Circle K', 'Neste', 'EuroPark', 'Allego', 'Elinta Charge', 'Cloudics' ]
RE = [ r'enefit|^volt|eesti energia', r'alexela', r'terminal|vonk', r'eleport', r'elektrum', r'ignitis', r'liff', r'vool', r'lidl', r'circle', r'neste', r'europark', r'allego', r'elinta', r'cloudics' ]
def brand( e ):
	if e[ 'osm' ] in FIX.BRAND: return BRANDS.index( FIX.BRAND[ e[ 'osm' ] ] )
	for f in ( 'brand', 'operator', 'network', 'name' ): # the brand on the charger first (Cloudics runs Vool hardware, Eleport once ran others' chargers)
		v = e[ 'tags' ].get( f, '' ).strip()
		for i, r in enumerate( RE ):
			if v and re.search( r, v, re.I ): return i
	return - 1
def power( t ):
	v = [ float( x.replace( ',', '.' ) ) for k, s in t.items() if 'output' in k for x in re.findall( r'\d+(?:[.,]\d+)?', s ) ]
	return int( max( [ x for x in v if x <= 500 ] or [ 22 ] ) )

BU = [ ( Polygon( b[ 'o' ] ).buffer( 0 ), b[ 'b' ] ) for b in D[ 'build' ] if len( b[ 'o' ] ) > 3 ]
SOLID = [ g for g, t in BU if t not in ( 'roof', 'carport' ) ]; BT = STRtree( SOLID )
ROADS = [ ( LineString( w[ 'o' ] ), w[ 'h' ], w[ 's' ] ) for w in D[ 'ways' ] ]; RT = STRtree( [ r[ 0 ] for r in ROADS ] )
blocked = lambda g: any( SOLID[ i ].intersects( g ) for i in BT.query( g ) )
# the parking plan's rows: [ x0, z0, px, pz, dx, dz, n, flags ] in cm
ROWS = []; seenR = set()
for f in glob.glob( os.path.join( ROOT, 'public', 'park', 'k_*.json' ) ):
	for rs in json.load( open( f ) ).values():
		for r in rs:
			if tuple( r ) in seenR: continue
			seenR.add( tuple( r ) ); ROWS.append( r )
GR = defaultdict( list )
for R in ROWS:
	x0, z0, px, pz, dx, dz = [ v / 100 for v in R[ : 6 ] ]
	for k in range( R[ 6 ] ):
		c = ( x0 + px * ( k + 0.5 ) + dx / 2, z0 + pz * ( k + 0.5 ) + dz / 2 ); GR[ ( int( c[ 0 ] // 20 ), int( c[ 1 ] // 20 ) ) ].append( ( c, k, R ) )
def stalls( x, z ): return [ s for i in ( - 1, 0, 1 ) for j in ( - 1, 0, 1 ) for s in GR.get( ( int( x // 20 ) + i, int( z // 20 ) + j ), () ) ]

drop = Counter(); E = []
for e in D[ 'charge' ]:
	t = e[ 'tags' ]
	p = Point( e[ 'p' ] ) if 'p' in e else Polygon( e[ 'o' ] ).centroid if len( e[ 'o' ] ) > 3 else Point( e[ 'o' ][ 0 ] )
	if not AREA.contains( p ): drop[ 'outside' ] += 1; continue
	if e[ 'osm' ] in FIX.DROP: drop[ 'by hand' ] += 1; continue
	if t.get( 'bicycle' ) in ( 'yes', 'designated', 'only' ) or t.get( 'motorcar' ) == 'no': drop[ 'bicycles' ] += 1; continue
	if t.get( 'access' ) in ( 'private', 'permit', 'no' ): drop[ 'private' ] += 1; continue
	b = brand( e )
	if b < 0: drop[ 'no brand' ] += 1; print( 'no brand', e[ 'osm' ], round( p.x ), round( p.y ), t.get( 'operator', '' ) ); continue
	lv = t.get( 'level', '0' )
	inside = any( SOLID[ i ].buffer( - 1 ).contains( p ) for i in BT.query( p ) )
	if lv not in ( '0', '' ) or t.get( 'location' ) == 'underground' or inside: drop[ 'in a building' ] += 1; print( 'in a building', e[ 'osm' ], BRANDS[ b ], round( p.x ), round( p.y ), 'level', lv ); continue
	E.append( dict( osm = e[ 'osm' ], b = b, x = p.x, z = p.y, n = int( re.sub( r'\D.*', '', t.get( 'capacity', '' ) ) or 2 ), kw = power( t ), o = e.get( 'o' ) ) )
print( 'left out', dict( drop ) )
# one brand within 45 m is one station
G = []
for e in sorted( E, key = lambda e: ( e[ 'osm' ][ 0 ] != 'w', e[ 'osm' ] ) ):
	g = next( ( g for g in G if g[ 0 ][ 'b' ] == e[ 'b' ] and math.hypot( g[ 0 ][ 'x' ] - e[ 'x' ], g[ 0 ][ 'z' ] - e[ 'z' ] ) < 45 ), None )
	if g: g.append( e )
	else: G.append( [ e ] )

# the 10 cm orthophoto round a mark (52 m square): is the ground there paved (grey, not green)?
PHO = os.environ.get( 'SHEETS' ) or '/tmp/charge-photo'; os.makedirs( PHO, exist_ok = True ); PR, PX = 26, 400; PH = {}
def photo( osm, x, z ):
	from PIL import Image
	if osm in PH: return PH[ osm ]
	EE, N = x + 542000, 6589000 - z; f = os.path.join( PHO, 'o_%s.jpg' % osm )
	if not os.path.exists( f ) or os.path.getsize( f ) < 3000: subprocess.run( [ 'curl', '-s', '-m', '60', '-o', f, 'https://kaart.maaamet.ee/wms/fotokaart?service=WMS&version=1.1.1&request=GetMap&layers=EESTIFOTO&styles=&srs=EPSG:3301&bbox=%s,%s,%s,%s&width=%d&height=%d&format=image/jpeg' % ( EE - PR, N - PR, EE + PR, N + PR, PX, PX ) ] )
	try: PH[ osm ] = Image.open( f ).convert( 'RGB' )
	except Exception: PH[ osm ] = None
	return PH[ osm ]
def green( e, g ): # the share of a bay that is lawn
	im = photo( e[ 'osm' ], e[ 'x' ], e[ 'z' ] )
	if im is None: return 0
	x0, z0, x1, z1 = g.bounds; n = k = 0
	for i in range( 8 ):
		for j in range( 8 ):
			q = ( x0 + ( x1 - x0 ) * ( i + .5 ) / 8, z0 + ( z1 - z0 ) * ( j + .5 ) / 8 )
			if not g.contains( Point( q ) ): continue
			a, b = int( ( q[ 0 ] - e[ 'x' ] + PR ) / ( 2 * PR ) * PX ), int( ( q[ 1 ] - e[ 'z' ] + PR ) / ( 2 * PR ) * PX )
			if 0 <= a < PX and 0 <= b < PX: r, gg, bb = im.getpixel( ( a, b ) ); n += 1; k += gg > bb * 1.22 and gg >= r * 0.98
	return k / n if n else 0

taken = []
def rect( c, u, w, d ):
	v = ( - u[ 1 ], u[ 0 ] ); return Polygon( [ ( c[ 0 ] + u[ 0 ] * a * d / 2 + v[ 0 ] * s * w / 2, c[ 1 ] + u[ 1 ] * a * d / 2 + v[ 1 ] * s * w / 2 ) for a, s in ( ( - 1, - 1 ), ( 1, - 1 ), ( 1, 1 ), ( - 1, 1 ) ) ] )
def free( g ): return not any( g.buffer( - 0.3 ).intersects( q ) for q in taken )
def roadOk( g ):
	for i in RT.query( g.buffer( 8 ) ):
		L, h, s = ROADS[ i ]; half = 1.6 if h == 'service' and s in ( 'parking_aisle', 'driveway', 'drive-through' ) else 2.2 if h == 'service' else 3.4 if h in ( 'residential', 'living_street', 'unclassified', 'track' ) else 5
		if L.distance( g ) < half: return False
	return True
out = []
for g in G:
	e = g[ 0 ]; n = max( 1, min( 8, sum( q[ 'n' ] for q in g ) ) ); kw = max( q[ 'kw' ] for q in g ); it = None
	if e[ 'osm' ] in FIX.SET:
		f = FIX.SET[ e[ 'osm' ] ]; u = f[ 'u' ]; h = math.hypot( *u ); u = ( u[ 0 ] / h, u[ 1 ] / h ); v = ( - u[ 1 ], u[ 0 ] ); n = f.get( 'n', n )
		it = dict( s = [ ( f[ 'c' ][ 0 ] + v[ 0 ] * 2.7 * i, f[ 'c' ][ 1 ] + v[ 1 ] * 2.7 * i ) for i in range( n ) ], u = u, w = 2.7, d = 5, r = 0 )
	if not it:
		# the parking plan's stalls where the charger stands: the run of them in one row whose middle lies nearest
		C = [ s for s in stalls( e[ 'x' ], e[ 'z' ] ) if math.hypot( s[ 0 ][ 0 ] - e[ 'x' ], s[ 0 ][ 1 ] - e[ 'z' ] ) < 7.5 and not ( s[ 2 ][ 7 ] & 2 ) ]
		for c, k, R in sorted( C, key = lambda s: math.hypot( s[ 0 ][ 0 ] - e[ 'x' ], s[ 0 ][ 1 ] - e[ 'z' ] ) ):
			m = min( n, R[ 6 ] ); x0, z0, px, pz, dx, dz = [ a / 100 for a in R[ : 6 ] ]; dl, pl = math.hypot( dx, dz ), math.hypot( px, pz ); u = ( dx / dl, dz / dl )
			w = abs( px * u[ 1 ] - pz * u[ 0 ] ) # the pitch across the car (slanted rows)
			if w < 2.1: continue # a row slanted too far for a car and its doors
			best = None
			for a in range( max( 0, k - m + 1 ), min( k, R[ 6 ] - m ) + 1 ):
				S = [ ( x0 + px * ( a + i + 0.5 ) + dx / 2, z0 + pz * ( a + i + 0.5 ) + dz / 2 ) for i in range( m ) ]
				if not all( free( rect( q, u, w, dl ) ) for q in S ): continue
				mx, mz = sum( q[ 0 ] for q in S ) / m, sum( q[ 1 ] for q in S ) / m; q = math.hypot( mx - e[ 'x' ], mz - e[ 'z' ] )
				if not best or q < best[ 0 ]: best = ( q, S )
			if best:
				# the nose end is the one away from the aisle: a drivable way nearer to the head than to the foot turns the row round
				hd = Point( best[ 1 ][ 0 ][ 0 ] + u[ 0 ] * dl / 2, best[ 1 ][ 0 ][ 1 ] + u[ 1 ] * dl / 2 ); ft = Point( best[ 1 ][ 0 ][ 0 ] - u[ 0 ] * dl / 2, best[ 1 ][ 0 ][ 1 ] - u[ 1 ] * dl / 2 )
				ais = [ ROADS[ i ][ 0 ] for i in RT.query( ft.buffer( 14 ) ) if ROADS[ i ][ 1 ] == 'service' ]
				if ais and min( a.distance( hd ) for a in ais ) + 1.5 < min( a.distance( ft ) for a in ais ): u = ( - u[ 0 ], - u[ 1 ] )
				it = dict( s = best[ 1 ], u = u, w = round( w, 2 ), d = round( dl, 2 ), r = 1 ); break
	if not it:
		# no planned stall: lay bays beside the mark, the open end towards the nearest drivable way
		best = None; m = min( n, 4 ); P0 = Point( e[ 'x' ], e[ 'z' ] )
		near = [ ROADS[ i ][ 0 ] for i in RT.query( P0.buffer( 40 ) ) ]
		# OSM draws some stations as the bays themselves: then the bays lie square to that outline, on it
		own = Polygon( e[ 'o' ] ).minimum_rotated_rectangle if e[ 'o' ] and len( e[ 'o' ] ) > 4 else None; own = own if own and own.area > 18 else None
		a0 = 0
		if own: c0 = list( own.exterior.coords ); a0 = math.degrees( math.atan2( c0[ 1 ][ 1 ] - c0[ 0 ][ 1 ], c0[ 1 ][ 0 ] - c0[ 0 ][ 0 ] ) )
		for mm in ( m, min( m, 2 ), 1 ):
			for ang in ( [ a0 + 90 * i for i in range( 4 ) ] if own else range( 0, 360, 10 ) ):
				u = ( math.cos( math.radians( ang ) ), math.sin( math.radians( ang ) ) ); v = ( - u[ 1 ], u[ 0 ] )
				for off in ( ( 0, ) if own else ( 2.9, 0, 5 ) ):
					S = [ ( e[ 'x' ] - u[ 0 ] * off + v[ 0 ] * 2.7 * ( i - ( mm - 1 ) / 2 ), e[ 'z' ] - u[ 1 ] * off + v[ 1 ] * 2.7 * ( i - ( mm - 1 ) / 2 ) ) for i in range( mm ) ]
					R = [ rect( q, u, 2.7, 6.6 ) for q in S ]
					if any( blocked( q ) or not free( q ) or not roadOk( q ) for q in R ): continue
					ft = Point( S[ 0 ][ 0 ] - u[ 0 ] * 3, S[ 0 ][ 1 ] - u[ 1 ] * 3 ); hd = Point( S[ 0 ][ 0 ] + u[ 0 ] * 3, S[ 0 ][ 1 ] + u[ 1 ] * 3 )
					if not near: continue
					j = min( near, key = lambda a: a.distance( ft ) ); dd = j.distance( ft ); q = dd + off * 0.4 + ( 6 if j.distance( hd ) < dd + 3 else 0 )
					# square to the way
					a0 = j.project( ft ); A, B = j.interpolate( max( 0, a0 - 1 ) ), j.interpolate( a0 + 1 ); tl = math.hypot( B.x - A.x, B.y - A.y ) or 1
					q += 6 * abs( ( ( B.x - A.x ) * u[ 0 ] + ( B.y - A.y ) * u[ 1 ] ) / tl )
					if dd > 14: q += 20
					q += 30 * sum( green( e, rect( a, u, 2.5, 4.8 ) ) for a in S ) / mm
					if own: q += 12 * ( 1 - sum( own.buffer( 0.5 ).intersection( a ).area for a in R ) / sum( a.area for a in R ) )
					if not best or q < best[ 0 ]: best = ( q, S, u )
			if best: break
		if not best: print( 'no room', e[ 'osm' ], BRANDS[ e[ 'b' ] ], round( e[ 'x' ] ), round( e[ 'z' ] ) ); continue
		it = dict( s = best[ 1 ], u = best[ 2 ], w = 2.7, d = 5, r = 0, q = round( best[ 0 ], 1 ) )
	for q in it[ 's' ]: taken.append( rect( q, it[ 'u' ], it[ 'w' ], it[ 'd' ] ) )
	it.update( b = e[ 'b' ], kw = kw, osm = e[ 'osm' ], at = ( e[ 'x' ], e[ 'z' ] ) ); out.append( it )
seen = set()
for it in sorted( out, key = lambda i: i[ 'osm' ] ):
	k = ( int( ( it[ 'at' ][ 0 ] + 20000 ) // 64 ) * 1024 + int( ( it[ 'at' ][ 1 ] + 20000 ) // 64 ) ) * 16 + it[ 'b' ]
	if k in seen: print( 'same key', it[ 'osm' ] ); it[ 'k' ] = None; continue
	seen.add( k ); it[ 'k' ] = k
out = sorted( [ i for i in out if i[ 'k' ] is not None ], key = lambda i: i[ 'k' ] )
R2 = lambda v, n = 2: [ round( a, n ) for a in v ]
json.dump( [ dict( k = i[ 'k' ], b = i[ 'b' ], kw = i[ 'kw' ], s = [ R2( q ) for q in i[ 's' ] ], u = R2( i[ 'u' ], 4 ), w = i[ 'w' ], d = i[ 'd' ], r = i[ 'r' ], osm = i[ 'osm' ] ) for i in out ], open( os.path.join( ROOT, 'src', 'charge-data.json' ), 'w' ), separators = ( ',', ':' ) )
print( len( out ), 'stations', sum( len( i[ 's' ] ) for i in out ), 'stalls; in planned rows', sum( i[ 'r' ] for i in out ), Counter( BRANDS[ i[ 'b' ] ] for i in out ).most_common() )

S = os.environ.get( 'SHEETS' )
if S:
	from PIL import Image, ImageDraw
	os.makedirs( S, exist_ok = True ); R = PR
	tiles = []
	for it in sorted( out, key = lambda i: ( i[ 'r' ], - i.get( 'q', 0 ) ) ):
		cx, cz = it[ 'at' ]
		im = photo( it[ 'osm' ], cx, cz ); im = im.copy() if im else Image.new( 'RGB', ( PX, PX ), 'gray' )
		d = ImageDraw.Draw( im ); P = lambda x, z: ( ( x - cx + R ) / ( 2 * R ) * PX, ( z - cz + R ) / ( 2 * R ) * PX ); u = it[ 'u' ]
		for q in it[ 's' ]: d.polygon( [ P( *a ) for a in list( rect( q, u, it[ 'w' ], it[ 'd' ] ).exterior.coords )[ : 4 ] ], outline = '#30ff60' if it[ 'r' ] else '#ffd000' ); h = P( q[ 0 ] + u[ 0 ] * it[ 'd' ] / 2, q[ 1 ] + u[ 1 ] * it[ 'd' ] / 2 ); d.ellipse( [ h[ 0 ] - 4, h[ 1 ] - 4, h[ 0 ] + 4, h[ 1 ] + 4 ], fill = '#ff3030' )
		a = P( cx, cz ); d.line( [ a[ 0 ] - 6, a[ 1 ], a[ 0 ] + 6, a[ 1 ] ], fill = '#ffffff', width = 2 ); d.line( [ a[ 0 ], a[ 1 ] - 6, a[ 0 ], a[ 1 ] + 6 ], fill = '#ffffff', width = 2 )
		d.rectangle( [ 0, 0, PX, 26 ], fill = '#000' ); d.text( ( 3, 1 ), '%d %s %s %dkW n%d q%s' % ( len( tiles ), it[ 'osm' ], BRANDS[ it[ 'b' ] ], it[ 'kw' ], len( it[ 's' ] ), it.get( 'q', '-' ) ), fill = '#fff' ); d.text( ( 3, 13 ), '%d,%d' % ( cx, cz ), fill = '#fff' )
		tiles.append( im )
	T = 300
	for i in range( 0, len( tiles ), 20 ):
		sh = Image.new( 'RGB', ( T * 5, T * 4 ) )
		for j, im in enumerate( tiles[ i : i + 20 ] ): sh.paste( im.resize( ( T, T ) ), ( j % 5 * T, j // 5 * T ) )
		sh.save( os.path.join( S, 'sheet_%02d.jpg' % ( i // 20 ) ), quality = 85 )
	print( 'sheets', ( len( tiles ) + 19 ) // 20 )
