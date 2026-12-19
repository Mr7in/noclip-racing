#!/usr/bin/env python3
"""The game's own 2D map (minimap, big map, intro maps): vector data cut from the built city, drawn by src/map2d.js.

  python3 scripts/map2d/build.py            # whole map -> public/map2d/  (about 25 min on two cores)
  BOX=-1750,450,250,1950 python3 scripts/map2d/build.py   # only the packs touching this x0,z0,x1,z1 (a test)

Needs public/city (node scripts/fetch-city.mjs), numpy and shapely. Run it again after every new map version.

Three levels, each an Int16 stream (little endian), see src/map2d.js `parse`:
  d_<px>_<py>.bin  one per square kilometre, buckets of 250 m, 0.25 m units: streets, base map surfaces, building roofs in six
                   height steps, trees (or a canopy outline where there are too many), rails, water, house numbers
  m_<X>_<Y>.bin    one per 4 km, buckets of 1 km, 1 m units: streets without paths, buildings from 60 m2, rails, water
  o.bin            the whole map, buckets of 4 km, 2 m units: main streets and streets, rails, water
A feature is written into every bucket its box touches, so a tile is drawn from the buckets under it alone.
"""
import json, struct, os, sys, glob, math, collections
from multiprocessing import Pool
import numpy as np
import shapely
from shapely.geometry import Polygon, LineString, box as sbox
from shapely.ops import unary_union

CITY = 'public/city/'; OUT = 'public/map2d/'
OE, ON, GE, GN = 542000, 6589000, 40500, 5993000
BOX = [ float( v ) for v in os.environ[ 'BOX' ].split( ',' ) ] if os.environ.get( 'BOX' ) else None
TREE_MAX = 500  # trees in one 250 m bucket above which the bucket gets a canopy outline instead of single trees

def pack_xz( px, py ): return GE + px * 1000 - OE, ON - ( GN + py * 1000 + 1000 )  # west edge, north edge (smallest z)

def read_txt( path ):
	out = {}
	try: raw = open( path, 'rb' ).read().decode()
	except FileNotFoundError: return out
	for line in raw.split( '\n' ):
		k, _, j = line.partition( '\t' )
		if j: out[ tuple( map( int, k.split( '_' ) ) ) ] = json.loads( j )
	return out

def read_bin( path ):
	out = {}
	try: raw = open( path, 'rb' ).read()
	except FileNotFoundError: return out
	n = struct.unpack_from( '<ii', raw, 0 )[ 1 ]; idx = np.frombuffer( raw, '<i4', n * 4, 8 ).reshape( n, 4 )
	for kx, ky, o, l in idx: out[ ( int( kx ), int( ky ) ) ] = raw[ o:o + l ]
	return out

def arr( flat ): return np.asarray( flat, dtype = np.float64 ).reshape( - 1, 2 )

def rings_of( g, min_hole = 4 ):
	out = []
	for p in ( g.geoms if hasattr( g, 'geoms' ) else [ g ] ):
		if p.geom_type != 'Polygon' or p.is_empty: continue
		r = [ np.asarray( p.exterior.coords )[ : - 1 ] ]
		r += [ np.asarray( i.coords )[ : - 1 ] for i in p.interiors if Polygon( i ).area > min_hole ]
		out.append( r )
	return out

class Sink:
	"""records by ( level, bucket key ); a record is ( type, header ints, [ rings as N x 2 world metres ] )"""
	def __init__( self ): self.b = collections.defaultdict( list )
	def put( self, level, rec, pad = 0 ):
		pts = np.concatenate( rec[ 2 ] ); x0, z0 = pts.min( 0 ) - pad; x1, z1 = pts.max( 0 ) + pad
		size = { 'd': 250, 'm': 1000, 'o': 4000 }[ level ]
		# bucket indices: east as the chunk grid, north as the chunk grid (N = ON - z)
		i0 = math.floor( ( x0 + OE - GE ) / size ); i1 = math.floor( ( x1 + OE - GE ) / size )
		j0 = math.floor( ( ON - z1 - GN ) / size ); j1 = math.floor( ( ON - z0 - GN ) / size )
		for i in range( i0, i1 + 1 ):
			for j in range( j0, j1 + 1 ): self.b[ ( level, i, j ) ].append( rec )

def simp_line( p, tol ):
	if len( p ) < 3: return p
	return np.asarray( LineString( p ).simplify( tol ).coords )

def do_pack( key ):
	px, py = key
	S = Sink(); trees = {}
	O = read_txt( f'{CITY}pk_o_{px}_{py}.txt' )
	for ( kx, ky ), d in O.items():
		for w in d.get( 'w', [] ):
			if len( w ) > 10 and w[ 10 ]: continue  # a deck piece without cars (tram bed on a bridge)
			p = arr( w[ 7 ] )
			if len( p ) < 2: continue
			cls = 3 if w[ 0 ] == 1 else 2 if w[ 0 ] == 2 else 1 if w[ 0 ] == 3 else 0
			wq = max( 4, min( 200, round( w[ 1 ] * 4 ) ) )
			S.put( 'd', ( 1, ( cls, wq ), [ p ] ), w[ 1 ] / 2 + 2 )
			if cls >= 1: S.put( 'm', ( 1, ( cls, wq ), [ simp_line( p, 0.8 ) ] ), w[ 1 ] / 2 + 2 )
			if cls >= 2: S.put( 'o', ( 1, ( cls, wq ), [ simp_line( p, 3 ) ] ), 12 )
		for a in d.get( 'a', [] ):
			p = arr( a[ 1 ] )
			if len( p ) >= 3: S.put( 'd', ( 2, ( int( a[ 0 ] ), ), [ p ] ) )
		for r in d.get( 'r', [] ):
			p = arr( r[ 2: ] )
			if len( p ) < 2: continue
			S.put( 'd', ( 5, (), [ p ] ), 2 ); S.put( 'm', ( 5, (), [ simp_line( p, 0.8 ) ] ), 2 ); S.put( 'o', ( 5, (), [ simp_line( p, 3 ) ] ), 8 )
		for wt in d.get( 'wt', [] ):
			p = arr( wt[ 1 ] )
			if len( p ) < 3: continue
			S.put( 'd', ( 6, (), [ p ] ) )
			g = Polygon( p ).buffer( 0 )
			for tol, lv in ( ( 1.5, 'm' ), ( 5, 'o' ) ):
				for rr in rings_of( g.simplify( tol ), 100 ): S.put( lv, ( 6, (), rr ) )
	# building roofs: the triangles that face up, run into one outline per building
	for ( kx, ky ), buf in read_bin( f'{CITY}pk_c_{px}_{py}.bin' ).items():
		hdr = np.frombuffer( buf, '<u4', 4, 0 ); nv, ni, wide = int( hdr[ 1 ] ), int( hdr[ 2 ] ), int( hdr[ 3 ] )
		if not nv or not ni: continue
		q = np.frombuffer( buf, '<i2', nv * 3, 16 ).reshape( nv, 3 ) / 10
		ioff = 16 + ( nv * 3 + ( nv * 3 ) % 2 ) * 2 + nv * 4
		I = np.frombuffer( buf, '<u4' if wide else '<u2', ni, ioff ).reshape( - 1, 3 )
		ox = GE + kx * 250 - OE; oz = - ( GN + ky * 250 - ON )
		P = np.stack( [ ox + q[ :, 0 ], q[ :, 1 ], oz - q[ :, 2 ] ], 1 )
		A, B, C = P[ I[ :, 0 ] ], P[ I[ :, 1 ] ], P[ I[ :, 2 ] ]
		n = np.cross( B - A, C - A )
		keep = ( np.abs( n[ :, 1 ] ) > 0.1 ) & ( np.abs( n[ :, 1 ] ) > 0.3 * np.linalg.norm( n, axis = 1 ) )
		if not keep.any(): continue
		T = np.stack( [ A[ keep ][ :, [ 0, 2 ] ], B[ keep ][ :, [ 0, 2 ] ], C[ keep ][ :, [ 0, 2 ] ], A[ keep ][ :, [ 0, 2 ] ] ], 1 )
		u = shapely.union_all( shapely.buffer( shapely.polygons( T ), 0.03, quad_segs = 1 ) )
		u = u.buffer( 0.25, join_style = 'mitre' ).buffer( - 0.28, join_style = 'mitre' ).simplify( 0.3 )
		for g in ( u.geoms if hasattr( u, 'geoms' ) else [ u ] ):
			if g.geom_type != 'Polygon' or g.area < 12: continue
			bx0, bz0, bx1, bz1 = g.bounds
			m = ( P[ :, 0 ] >= bx0 ) & ( P[ :, 0 ] <= bx1 ) & ( P[ :, 2 ] >= bz0 ) & ( P[ :, 2 ] <= bz1 )
			h = float( P[ m, 1 ].max() - P[ m, 1 ].min() ) if m.any() else 6
			hb = min( 5, int( h // 5 ) )
			for rr in rings_of( g ): S.put( 'd', ( 3, ( hb, ), rr ) )
			if g.area >= 60:
				for rr in rings_of( g.simplify( 1.5 ), 30 ): S.put( 'm', ( 3, ( hb, ), rr ) )
	# trees: single ones, or a canopy outline where a bucket is forest
	for ( kx, ky ), buf in read_bin( f'{CITY}pk_t_{px}_{py}.bin' ).items():
		n = struct.unpack_from( '<I', buf, 0 )[ 0 ]
		if not n: continue
		t = np.frombuffer( buf, np.dtype( [ ( 'x', '<u2' ), ( 'z', '<u2' ), ( 'h', 'u1' ), ( 'cr', 'u1' ), ( 'c', 'u1' ), ( 'p', 'u1' ) ] ), n, 4 )
		lx = t[ 'x' ] / 100; ln = t[ 'z' ] / 100; r = np.clip( t[ 'cr' ] / 8 * 0.5, 1, 8.5 )  # crown radius on the map: half the model's
		ok = ( lx >= 0 ) & ( lx < 250 ) & ( ln > 0 ) & ( ln <= 250 )
		lx, ln, r = lx[ ok ], ln[ ok ], r[ ok ]
		if len( lx ) > TREE_MAX:
			ox = GE + kx * 250 - OE; oz = - ( GN + ky * 250 - ON )
			g = shapely.union_all( shapely.buffer( shapely.points( ox + lx, oz - ln ), r + 2.5, quad_segs = 2 ) ).buffer( - 1.5 ).simplify( 1.5 )
			g = g.intersection( sbox( ox, oz - 250, ox + 250, oz ) )
			for rr in rings_of( g, 60 ): S.b[ ( 'd', kx, ky ) ].append( ( 8, (), rr ) )
		else:
			xq = np.clip( np.round( lx * 2 ), 0, 499 ).astype( np.int64 ); zq = np.clip( np.round( ( 250 - ln ) * 2 ), 0, 499 ).astype( np.int64 )
			rq = np.clip( np.round( ( r - 1 ) * 2 ), 0, 15 ).astype( np.int64 )
			trees[ ( kx, ky ) ] = ( xq | ( zq << 9 ) | ( rq << 18 ) ).astype( np.int64 )
	nums = {}
	seen = set()
	for ( kx, ky ), lst in read_txt( f'{CITY}pk_n_{px}_{py}.txt' ).items():
		for p in lst:
			k = ( p[ 4 ], p[ 5 ] )
			if k in seen or not p[ 5 ] or len( str( p[ 5 ] ) ) > 6: continue
			seen.add( k ); nums.setdefault( ( kx, ky ), [] ).append( ( p[ 0 ], p[ 1 ], str( p[ 5 ] ) ) )
	return dict( S.b ), trees, nums

def sea():
	"""the sea from the terrain model (nodes under -0.2 m, plus public/sea-shallows.json), per 2 km terrain tile"""
	S = Sink()
	man = json.load( open( CITY + 'manifest.json' ) )[ 'terrain' ]; shallow = json.load( open( 'public/sea-shallows.json' ) )
	# (the frame is a rectangle since the west expansion: tiles from ( tx0, ty0 ), nx x ny of them)
	for tx in range( man.get( 'tx0', 0 ), man.get( 'tx0', 0 ) + man.get( 'nx', man[ 'tiles' ] ) ):
		for ty in range( man.get( 'ty0', 0 ), man.get( 'ty0', 0 ) + man.get( 'ny', man[ 'tiles' ] ) ):
			x0 = man[ 'e0' ] + tx * 2000 - OE; zs = ON - ( man[ 'n0' ] + ty * 2000 )  # the tile's south edge in z
			if BOX and ( x0 + 2000 < BOX[ 0 ] or x0 > BOX[ 2 ] or zs < BOX[ 1 ] or zs - 2000 > BOX[ 3 ] ): continue
			h = np.fromfile( f'{CITY}h_{tx}_{ty}.bin', '<i2' ).reshape( 401, 401 ).copy()
			L = shallow.get( f'{tx}_{ty}' ) or []
			flat = h.reshape( - 1 )
			for k in range( 0, len( L ), 2 ): flat[ L[ k ]:L[ k ] + L[ k + 1 ] ] = - 6
			w = h < - 2
			if not w.any(): continue
			if w.all(): g = sbox( x0, zs - 2000, x0 + 2000, zs )
			else:
				boxes = []
				for j in range( 401 ):  # row j lies j * 5 m north of the south edge; a node stands for the 5 m cell round it
					row = np.concatenate( [ [ 0 ], w[ j ].astype( np.int8 ), [ 0 ] ] ); dd = np.diff( row )
					for a, b in zip( np.where( dd == 1 )[ 0 ], np.where( dd == - 1 )[ 0 ] ):
						boxes.append( sbox( x0 + a * 5 - 2.5, zs - j * 5 - 2.5, x0 + b * 5 - 2.5, zs - j * 5 + 2.5 ) )
				g = unary_union( boxes ).intersection( sbox( x0, zs - 2000, x0 + 2000, zs ) )
				g = g.buffer( 6 ).buffer( - 6 ).simplify( 3 )
			for rr in rings_of( g, 150 ): S.put( 'd', ( 6, (), rr ) )
			for rr in rings_of( g.simplify( 6 ), 600 ): S.put( 'm', ( 6, (), rr ) )
			for rr in rings_of( g.simplify( 14 ), 4000 ): S.put( 'o', ( 6, (), rr ) )
	return dict( S.b )

def encode( recs, x0, z0, unit ):
	out = []
	q = lambda p: np.clip( np.round( ( p - ( x0, z0 ) ) / unit ), - 32767, 32767 ).astype( np.int64 ).reshape( - 1 ).tolist()
	for t, hdr, rings in recs:
		if t in ( 1, 2, 5 ): out += [ t, *hdr, len( rings[ 0 ] ) ] + q( rings[ 0 ] )
		else:
			out += [ t, *hdr, len( rings ) ]
			for r in rings: out += [ len( r ) ] + q( r )
	return out

def write( name, buckets ):
	"""buckets: [ ( bx, by, int list ) ]"""
	data = [ 0x324d, 1 ]
	for bx, by, ints in buckets:
		if ints: data += [ 9, bx, by ] + ints
	if len( data ) == 2: return 0
	a = np.asarray( data, dtype = np.int64 )
	assert a.min() >= - 32768 and a.max() <= 32767, name
	a.astype( '<i2' ).tofile( OUT + name )
	return a.size * 2

def main():
	os.makedirs( OUT, exist_ok = True )
	for f in glob.glob( OUT + '*.bin' ): os.remove( f )
	keys = sorted( { tuple( map( int, os.path.basename( f )[ 5: - 4 ].split( '_' ) ) ) for f in glob.glob( CITY + 'pk_[cton]_*' ) } )
	if BOX: keys = [ k for k in keys if not ( pack_xz( *k )[ 0 ] + 1000 < BOX[ 0 ] or pack_xz( *k )[ 0 ] > BOX[ 2 ] or pack_xz( *k )[ 1 ] + 1000 < BOX[ 1 ] or pack_xz( *k )[ 1 ] > BOX[ 3 ] ) ]
	print( len( keys ), 'packs', flush = True )
	B = collections.defaultdict( list ); TR = {}; NU = {}
	for k, v in sea().items(): B[ k ] += v
	print( 'sea done', flush = True )
	with Pool( int( os.environ.get( 'JOBS', os.cpu_count() or 2 ) ) ) as pool:
		for n, ( b, trees, nums ) in enumerate( pool.imap_unordered( do_pack, keys, chunksize = 2 ) ):
			for k, v in b.items(): B[ k ] += v
			TR.update( trees ); NU.update( nums )
			if n % 40 == 0: print( n, '/', len( keys ), flush = True )
	# ---- write: detail files per pack ----
	total = collections.Counter(); files = collections.Counter()
	dk = { ( i, j ) for ( lv, i, j ) in B if lv == 'd' } | set( TR ) | set( NU )
	for px, py in sorted( { ( i // 4, j // 4 ) for i, j in dk } ):
		x0, z0 = pack_xz( px, py ); bl = []
		for bx in range( 4 ):
			for by in range( 4 ):
				kx, ky = px * 4 + bx, py * 4 + by
				ints = encode( B.get( ( 'd', kx, ky ), [] ), x0, z0, 0.25 )
				t = TR.get( ( kx, ky ) )
				if t is not None and len( t ): ints += [ 4, len( t ) ] + np.stack( [ ( t & 0x7fff ), ( t >> 15 ) ], 1 ).reshape( - 1 ).tolist()
				bxw = GE + kx * 250 - OE; bzn = ON - ( GN + ky * 250 + 250 )
				for x, z, s in NU.get( ( kx, ky ), [] ): ints += [ 7, round( ( x - x0 ) * 4 ), round( ( z - z0 ) * 4 ), len( s ) ] + [ ord( c ) for c in s ]
				bl.append( ( bx, by, ints ) )
		n = write( f'd_{px}_{py}.bin', bl ); total[ 'd' ] += n; files[ 'd' ] += 1 if n else 0
	for X, Y in sorted( { ( i // 4, j // 4 ) for ( lv, i, j ) in B if lv == 'm' } ):
		x0, z0 = GE + X * 4000 - OE, ON - ( GN + Y * 4000 + 4000 )
		n = write( f'm_{X}_{Y}.bin', [ ( bx, by, encode( B.get( ( 'm', X * 4 + bx, Y * 4 + by ), [] ), x0, z0, 1 ) ) for bx in range( 4 ) for by in range( 4 ) ] )
		total[ 'm' ] += n; files[ 'm' ] += 1 if n else 0
	ok = sorted( ( i, j ) for ( lv, i, j ) in B if lv == 'o' )
	if ok:
		X0 = min( i for i, j in ok ); Y0 = min( j for i, j in ok ); Y1 = max( j for i, j in ok )
		x0, z0 = GE + X0 * 4000 - OE, ON - ( GN + Y1 * 4000 + 4000 )
		total[ 'o' ] = write( 'o.bin', [ ( i - X0, j - Y0, encode( B[ ( 'o', i, j ) ], x0, z0, 2 ) ) for i, j in ok ] ); files[ 'o' ] = 1
		json.dump( { 'v': 1, 'o': [ x0, z0, X0, Y0 ], 'ge': GE - OE, 'gn': GN, 'on': ON }, open( OUT + 'index.json', 'w' ) )
	print( 'files', dict( files ), 'MB', { k: round( v / 1e6, 1 ) for k, v in total.items() } )

if __name__ == '__main__': main()
