# Small harbours: floating pontoons, moored boats and flag poles (Martin, 24 Dec 2026). Writes src/marinas-data.json for src/marinas.js.
#   python3 scripts/marinas/build.py <folder of 10 cm orthophoto sheets> [debug folder]
# Sheets: bash scripts/paint/fetch-ortho.sh <folder> E0 N0 E1 N1 (one 1 km sheet a call is enough: 534 6590, 546 6592, 541 6590, 543 6589, 549 6601, 511 6584, 546 6596).
# A marina's walkways are read off the photo (pontoons.py) inside `box`, or given by hand (`walk`); a boat or a walkway only stands where the GAME has water
# (scripts/marinas/water/<id>.png, which probe.py reads off the running game), so nothing lies on a bank the terrain model draws wider than the photo.
# `quay`: lines along a quay wall, boats lie alongside. `flags`: [ x, z, code ] poles on land; the game puts their foot on its ground.
import sys, os, json, math, zlib, base64, random
import numpy as np
from shapely.geometry import Polygon, LineString
from shapely.strtree import STRtree
sys.path.insert( 0, os.path.dirname( os.path.abspath( __file__ ) ) )
import pontoons

ROOT = os.path.dirname( os.path.dirname( os.path.dirname( os.path.abspath( __file__ ) ) ) )
CITY = ROOT + '/public/city/'
SHEETS = sys.argv[ 1 ]; DBG = sys.argv[ 2 ] if len( sys.argv ) > 2 else None

from defs import TYPES, TI, MARINAS
from PIL import Image

# ---- the game's water: scripts/marinas/water/<id>.png, 1 m cells of the marina's box grown by PAD, white = water (probe.py asks the running game)
PAD = 30
WAT = {}
def water_of( M ):
	x0, z0, x1, z1 = M[ 'box' ]
	a = np.asarray( Image.open( f"{ROOT}/scripts/marinas/water/{M[ 'id' ]}.png" ).convert( 'L' ) ) > 127
	def water( x, z ):
		i, j = int( math.floor( x - ( x0 - PAD ) ) ), int( math.floor( z - ( z0 - PAD ) ) )
		return bool( a[ j, i ] ) if 0 <= j < a.shape[ 0 ] and 0 <= i < a.shape[ 1 ] else False
	return water

def rect( x, z, ux, uz, L, B ):
	nx, nz = - uz, ux
	return Polygon( [ ( x + ux * a + nx * b, z + uz * a + nz * b ) for a, b in ( ( - L / 2, - B / 2 ), ( L / 2, - B / 2 ), ( L / 2, B / 2 ), ( - L / 2, B / 2 ) ) ] )

out = []
for M in MARINAS:
	M.setdefault( 'mix', {} ); M.setdefault( 'occ', 0 )
	rnd = random.Random( M[ 'id' ] ); water = water_of( M ) if 'box' in M else ( lambda x, z: False )
	walks = [ list( w ) for w in M.get( 'walk', [] ) ]
	if 'box' in M and M.get( 'find', True ): walks += pontoons.find( SHEETS, *M[ 'box' ], dbg = f"{DBG}/{M[ 'id' ]}-find.jpg" if DBG else None )
	# each walkway cut to the game's water (runs of 10 m or more), its root run 2.5 m into the bank
	pont = []
	for x0, z0, x1, z1, w in walks:
		L = math.hypot( x1 - x0, z1 - z0 ); ux, uz = ( x1 - x0 ) / L, ( z1 - z0 ) / L; nx, nz = - uz, ux
		wet = [ all( water( x0 + ux * t + nx * s, z0 + uz * t + nz * s ) for s in ( - w / 2 - 1, 0, w / 2 + 1 ) ) for t in np.arange( 0, L + 0.01, 1.0 ) ]
		a = None
		for t, wv in enumerate( wet + [ False ] ):
			if wv and a is None: a = t
			if not wv and a is not None:
				if t - a >= 10:
					t0, t1 = a - ( 2.5 if a > 0 else 0 ), ( t - 1 ) + ( 2.5 if t <= len( wet ) - 1 else 0 )
					pont.append( [ x0 + ux * t0, z0 + uz * t0, x0 + ux * t1, z0 + uz * t1, w, a, t - 1, x0, z0, ux, uz ] )
				a = None
	solids = [ LineString( [ ( p[ 0 ], p[ 1 ] ), ( p[ 2 ], p[ 3 ] ) ] ).buffer( p[ 4 ] / 2 + 0.1, cap_style = 2 ) for p in pont ]
	boats, fingers, placed = [], [], []
	def clear( poly ):
		if any( poly.intersects( s ) for s in solids ): return False
		return not any( poly.intersects( q ) for q in placed )
	def pick( mix ):
		r = rnd.random() * sum( mix.values() )
		for k, v in mix.items():
			r -= v
			if r <= 0: return k
		return k
	PITCH = 4.1
	for p in sorted( pont, key = lambda p: - ( p[ 6 ] - p[ 5 ] ) ):
		w, a, b, x0, z0, ux, uz = p[ 4: ]; nx, nz = - uz, ux
		k = 0; t = a + 2.5
		while t < b - 1.5:
			for s in ( - 1, 1 ):
				# a finger between every second pair of berths
				if k % 2 == 0:
					fl = 6.0; fx, fz = x0 + ux * ( t - PITCH / 2 ) + nx * s * ( w / 2 + fl / 2 ), z0 + uz * ( t - PITCH / 2 ) + nz * s * ( w / 2 + fl / 2 )
					fp = rect( fx, fz, nx * s, nz * s, fl, 0.8 )
					if t - PITCH / 2 > a and water( fx + nx * s * fl / 2, fz + nz * s * fl / 2 ) and not any( fp.intersects( q ) for q in placed ) and not any( fp.intersects( so ) for so in solids if so.distance( fp ) < 0.01 and not so.intersects( rect( x0 + ux * ( t - PITCH / 2 ), z0 + uz * ( t - PITCH / 2 ), ux, uz, 1, 1 ) ) ):
						fingers.append( [ round( fx, 2 ), round( fz, 2 ), round( math.degrees( math.atan2( - nz * s, nx * s ) ) ), fl ] )
				if rnd.random() > M[ 'occ' ]: continue
				ty = pick( M[ 'mix' ] ); _, L0, B0, nc = TYPES[ TI[ ty ] ]
				L = round( L0 * rnd.uniform( 0.82, 1.18 ), 1 ); B = B0 * L / L0
				d = w / 2 + 0.7 + L / 2; cx, cz = x0 + ux * t + nx * s * d, z0 + uz * t + nz * s * d
				hx, hz = ( - nx * s, - nz * s ) if rnd.random() < 0.72 else ( nx * s, nz * s )  # bow to the walkway, or stern to
				poly = rect( cx, cz, hx, hz, L + 0.6, B + 0.5 )
				if not all( water( cx + nx * s * q, cz + nz * s * q ) for q in ( - L / 2, 0, L / 2 + 1.5 ) ): continue
				if not clear( poly ): continue
				placed.append( poly )
				boats.append( [ round( cx, 2 ), round( cz, 2 ), round( math.degrees( math.atan2( - hz, hx ) ) + rnd.uniform( - 2, 2 ), 1 ), TI[ ty ], L, rnd.randrange( nc ) ] )
			t += PITCH; k += 1
	# boats alongside a quay
	for q in M.get( 'quay', [] ):
		pts, mix = q[ 'line' ], q.get( 'mix', M[ 'mix' ] )
		for ( ax, az ), ( bx, bz ) in zip( pts, pts[ 1: ] ):
			L = math.hypot( bx - ax, bz - az ); ux, uz = ( bx - ax ) / L, ( bz - az ) / L; nx, nz = - uz, ux; t = 1.0
			while t < L:
				ty = pick( mix ); _, L0, B0, nc = TYPES[ TI[ ty ] ]; bl = round( L0 * rnd.uniform( 0.85, 1.15 ), 1 ); B = B0 * bl / L0
				if t + bl > L + 2: break
				if rnd.random() < q.get( 'occ', 0.8 ):
					# pushed off the land until her whole hull floats
					for off in np.arange( 0, 8.01, 0.5 ):
						cx, cz = ax + ux * ( t + bl / 2 ) + nx * off, az + uz * ( t + bl / 2 ) + nz * off
						if all( water( cx + ux * e + nx * f, cz + uz * e + nz * f ) for e in ( - bl / 2, 0, bl / 2 ) for f in ( - B / 2 - 0.4, B / 2 + 0.4 ) ): break
					else: cx = None
					if cx is not None:
						sgn = 1 if rnd.random() < 0.5 else - 1; poly = rect( cx, cz, ux, uz, bl + 0.6, B + 0.4 )
						if clear( poly ): placed.append( poly ); boats.append( [ round( cx, 2 ), round( cz, 2 ), round( math.degrees( math.atan2( - uz * sgn, ux * sgn ) ), 1 ), TI[ ty ], bl, rnd.randrange( nc ) ] )
				t += bl + rnd.uniform( 1.5, 4 )
	# boats scattered in a basin without pontoons: each lies along the game's own shore, 1..3 m off it, her whole hull afloat
	for mx, mz, mr, cnt in M.get( 'moor', [] ):
		mix = M.get( 'moor_mix', M[ 'mix' ] ); got = 0
		for _ in range( 4000 ):
			if got >= cnt: break
			a, rr = rnd.uniform( 0, 2 * math.pi ), mr * math.sqrt( rnd.random() ); cx, cz = mx + math.cos( a ) * rr, mz + math.sin( a ) * rr
			if not water( cx, cz ): continue
			# the nearest land within 9 m: by rays
			best = None
			for k in range( 24 ):
				b = k / 24 * 2 * math.pi
				for d in np.arange( 0.5, 9.01, 0.5 ):
					if not water( cx + math.cos( b ) * d, cz + math.sin( b ) * d ):
						if best is None or d < best[ 0 ]: best = ( d, b )
						break
			if best is None: continue
			ty = pick( mix ); _, L0, B0, nc = TYPES[ TI[ ty ] ]; bl = round( L0 * rnd.uniform( 0.85, 1.1 ), 1 ); B = B0 * bl / L0
			if not ( B / 2 + 0.8 <= best[ 0 ] <= B / 2 + 3 ): continue
			ux, uz = - math.sin( best[ 1 ] ), math.cos( best[ 1 ] )  # along the shore
			if rnd.random() < 0.5: ux, uz = - ux, - uz
			nx, nz = - uz, ux
			if not all( water( cx + ux * e + nx * f, cz + uz * e + nz * f ) for e in ( - bl / 2 - 0.5, - bl / 4, 0, bl / 4, bl / 2 + 0.5 ) for f in ( - B / 2 - 0.5, 0, B / 2 + 0.5 ) ): continue
			poly = rect( cx, cz, ux, uz, bl + 1.5, B + 0.8 )
			if not clear( poly ): continue
			placed.append( poly ); boats.append( [ round( cx, 2 ), round( cz, 2 ), round( math.degrees( math.atan2( - uz, ux ) ), 1 ), TI[ ty ], bl, rnd.randrange( nc ) ] ); got += 1
	flags = [ [ x, z, c ] for x, z, c in M.get( 'flags', [] ) ]
	if 'flag_at' in M:
		# poles on the quay's edge: the land cell nearest to the anchor that lies 3..5 m from the game's water, the row along the shore, 3 m apart
		from scipy import ndimage as nd
		x0, z0, x1, z1 = M[ 'box' ]; W_ = np.array( [ [ water( x + 0.5, z + 0.5 ) for x in range( int( x0 - PAD ), int( x1 + PAD ) ) ] for z in range( int( z0 - PAD ), int( z1 + PAD ) ) ] )
		d = nd.distance_transform_edt( ~ W_ ); ok = ( d >= 3 ) & ( d <= 5 ); jj, ii = np.nonzero( ok )
		ax, az = M[ 'flag_at' ]; k = np.argmin( ( ii + x0 - PAD + 0.5 - ax ) ** 2 + ( jj + z0 - PAD + 0.5 - az ) ** 2 ); j, i = jj[ k ], ii[ k ]
		gy, gx = np.gradient( nd.gaussian_filter( d, 2 ) ); g = math.hypot( gx[ j, i ], gy[ j, i ] ) or 1; tx, tz = - gy[ j, i ] / g, gx[ j, i ] / g
		fx, fz = i + x0 - PAD + 0.5, j + z0 - PAD + 0.5
		for n, c in enumerate( M[ 'codes' ] ):
			o = ( n - ( len( M[ 'codes' ] ) - 1 ) / 2 ) * 3
			flags.append( [ round( fx + tx * o, 1 ), round( fz + tz * o, 1 ), c ] )
	xs = [ b[ 0 ] for b in boats ] + [ p[ 0 ] for p in pont ] + [ p[ 2 ] for p in pont ] + [ f[ 0 ] for f in flags ]; zs = [ b[ 1 ] for b in boats ] + [ p[ 1 ] for p in pont ] + [ p[ 3 ] for p in pont ] + [ f[ 1 ] for f in flags ]
	if not xs: print( M[ 'id' ], 'nothing stands in the water: left out' ); continue
	cx, cz = ( min( xs ) + max( xs ) ) / 2, ( min( zs ) + max( zs ) ) / 2
	rnd.shuffle( boats )  # the light tiers draw every second one: the gaps are spread
	out.append( dict( id = M[ 'id' ], name = M[ 'name' ], x = round( cx, 1 ), z = round( cz, 1 ), r = round( max( math.hypot( x - cx, z - cz ) for x, z in zip( xs, zs ) ) + 8, 1 ),
		pont = [ [ round( v, 2 ) for v in p[ :5 ] ] for p in pont ], fingers = fingers, boats = boats, flags = flags ) )
	print( M[ 'id' ], 'walkways', len( pont ), 'fingers', len( fingers ), 'boats', len( boats ), 'flags', len( flags ), flush = True )
	if DBG and 'box' in M:
		import cv2
		x0, z0, x1, z1 = M[ 'box' ]
		img = cv2.cvtColor( pontoons.crop( SHEETS, x0, z0, x1, z1 ), cv2.COLOR_RGB2BGR ); k = 4; img = cv2.resize( img, ( img.shape[ 1 ] * k // 10, img.shape[ 0 ] * k // 10 ), interpolation = cv2.INTER_AREA )
		P = lambda x, z: ( int( ( x - x0 ) * k ), int( ( z - z0 ) * k ) )
		# the game's shore in red
		for zz in np.arange( z0, z1, 2.0 ):
			for xx in np.arange( x0, x1, 2.0 ):
				if water( xx, zz ) != water( xx + 2, zz ) or water( xx, zz ) != water( xx, zz + 2 ): cv2.circle( img, P( xx + 1, zz + 1 ), 1, ( 0, 0, 255 ), - 1 )
		for p in pont: cv2.line( img, P( p[ 0 ], p[ 1 ] ), P( p[ 2 ], p[ 3 ] ), ( 0, 255, 255 ), max( 1, int( p[ 4 ] * k ) ) )
		for f in fingers:
			a = math.radians( f[ 2 ] ); ux, uz = math.cos( a ), - math.sin( a ); cv2.line( img, P( f[ 0 ] - ux * f[ 3 ] / 2, f[ 1 ] - uz * f[ 3 ] / 2 ), P( f[ 0 ] + ux * f[ 3 ] / 2, f[ 1 ] + uz * f[ 3 ] / 2 ), ( 0, 200, 255 ), 2 )
		for b in boats:
			a = math.radians( b[ 2 ] ); ux, uz = math.cos( a ), - math.sin( a ); c = [ ( 255, 255, 255 ), ( 255, 180, 80 ), ( 80, 255, 80 ), ( 200, 200, 200 ), ( 255, 80, 255 ) ][ b[ 3 ] ]
			cv2.line( img, P( b[ 0 ] - ux * b[ 4 ] / 2, b[ 1 ] - uz * b[ 4 ] / 2 ), P( b[ 0 ] + ux * b[ 4 ] / 2, b[ 1 ] + uz * b[ 4 ] / 2 ), c, max( 2, int( 2.4 * k ) ) ); cv2.circle( img, P( b[ 0 ] + ux * b[ 4 ] / 2, b[ 1 ] + uz * b[ 4 ] / 2 ), 3, ( 0, 0, 0 ), - 1 )
		for f in flags: cv2.circle( img, P( f[ 0 ], f[ 1 ] ), 6, ( 0, 0, 255 ), 2 )
		if img.shape[ 1 ] > 1500: img = cv2.resize( img, ( 1500, int( img.shape[ 0 ] * 1500 / img.shape[ 1 ] ) ), interpolation = cv2.INTER_AREA )
		cv2.imwrite( f"{DBG}/{M[ 'id' ]}.jpg", img, [ cv2.IMWRITE_JPEG_QUALITY, 82 ] )

json.dump( dict( types = [ [ t[ 0 ], t[ 1 ], t[ 2 ] ] for t in TYPES ], marinas = out ), open( ROOT + '/src/marinas-data.json', 'w' ), separators = ( ',', ':' ) )
print( 'boats', sum( len( m[ 'boats' ] ) for m in out ), 'size', os.path.getsize( ROOT + '/src/marinas-data.json' ) )
