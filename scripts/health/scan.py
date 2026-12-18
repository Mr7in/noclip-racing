# Map health scan: lidar-diff over many 500 m boxes in one browser, junctions first. Resumable; results are kept in the repo.
#   npx vite --port 5173 --host 127.0.0.1 &          (needs public/city: node scripts/fetch-city.mjs)
#   python3 scripts/health/scan.py [N=60]             the next N boxes not scanned on this map + code state, worst candidates first
#   python3 scripts/health/scan.py "x,z" ...          the boxes holding these game points, again (after a fix)
# Order: boxes with the most bridge / tunnel road first (grade separated junctions), then boxes by car road length.
# Writes scripts/health/latest/boxes.json (one entry per box) and summary.json; lidar sheets are cached in .cache/dsm.
#   python3 scripts/health/scan.py roofs              mark stored 'below' finds that lie on a roof (kind 'roof', not counted in bad)
# 'roof' finds: paved ground drawn where the lidar has a roof (a hall the game lacks or that was pulled down after the flight, a roof
# car park, a ship at a quay). They are not street faults, so `bad` and `clean` leave them out; `roof` m2 is kept per box.
# HEALTH_OUT=<folder> writes the results there instead (two scans side by side, a trial; copy the boxes over when it ships).
# MINUTES=50 stops starting new boxes after that long. A box is 45 s on 2 cores without a GPU.
import asyncio, glob, json, os, sys, time, urllib.request
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from playwright.async_api import async_playwright
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.normpath( os.path.join( HERE, '..', '..' ) )
CACHE = os.path.join( ROOT, '.cache', 'dsm' ); LATEST = os.environ.get( 'HEALTH_OUT', os.path.join( HERE, 'latest' ) ); os.makedirs( CACHE, exist_ok = True ); os.makedirs( LATEST, exist_ok = True )
BOX = 500; HALF = BOX // 2; T0 = time.time(); MINUTES = float( os.environ.get( 'MINUTES', 1e9 ) )
TOPO = 'const HALF=%d; ' % HALF + open( os.path.join( HERE, 'topo.js' ) ).read()
_S = {}
def sheet( nk, ek ):
	s = '%d%d' % ( nk - 6000, ek )
	if s in _S: return _S[ s ]
	p = os.path.join( CACHE, s + '.tif' )
	if not os.path.exists( p ):
		u = f'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut={s}&andmetyyp=ndsm_abs_1m_geotiff&dl=1&f={s}_dsm_1m.tif&page_id=614'
		try: b = urllib.request.urlopen( urllib.request.Request( u, headers = { 'User-Agent': 'tallinna-soit-build/1.0' } ), timeout = 300 ).read()
		except Exception: b = b''
		if b[ :2 ] not in ( b'II', b'MM' ): _S[ s ] = None; return None
		open( p, 'wb' ).write( b )
	if len( _S ) > 12: _S.clear()
	_S[ s ] = np.array( Image.open( p ), np.float32 ); return _S[ s ]
def boxes(): # every box with a car road, scored by bridge + tunnel metres, then road metres (from the packed road chunks)
	B = {}
	for f in glob.glob( os.path.join( ROOT, 'public', 'city', 'pk_o_*.txt' ) ):
		for line in open( f, encoding = 'utf8' ):
			j = line.partition( '\t' )[ 2 ]
			if not j: continue
			for w in json.loads( j ).get( 'w', [] ):
				if w[ 0 ] > 3: continue
				P = w[ 7 ]
				for k in range( 0, len( P ) - 3, 2 ):
					L = ( ( P[ k + 2 ] - P[ k ] ) ** 2 + ( P[ k + 3 ] - P[ k + 1 ] ) ** 2 ) ** 0.5
					key = ( int( P[ k ] // BOX ), int( P[ k + 1 ] // BOX ) ); b = B.setdefault( key, [ 0, 0 ] )
					b[ 0 ] += L if w[ 4 ] else 0; b[ 1 ] += L
	return sorted( B.items(), key = lambda kv: ( - round( kv[ 1 ][ 0 ] / 20 ), - kv[ 1 ][ 1 ] ) )
def lidar( X0, Z0, N ): # the 1 m DSM over the box, row = z, NaN where there is no sheet
	L = np.full( ( N, N ), np.nan, np.float32 ); E0 = X0 + 542000; Nn = 6589000 - Z0
	for ek in range( int( E0 // 1000 ), int( ( E0 + N - 1 ) // 1000 ) + 1 ):
		for nk in range( int( ( Nn - N ) // 1000 ), int( ( Nn - 1 ) // 1000 ) + 1 ):
			S = sheet( nk, ek )
			if S is None: continue
			c0 = max( 0, int( ek * 1000 - E0 ) ); c1 = min( N, int( ( ek + 1 ) * 1000 - E0 ) )
			for zi in range( N ):
				row = int( ( nk + 1 ) * 1000 - ( Nn - zi ) )
				if 0 <= row <= 999: L[ zi, c0 : c1 ] = S[ row, int( E0 + c0 - ek * 1000 ) : int( E0 + c1 - ek * 1000 ) ]
	return L
def roof( x, z ): # True when game point x, z lies on a roof: a stepless patch of the DSM, closed by walls (drops of 2 m+, or a taller house)
	# (a building the game does not draw, a hall pulled down after the flight, a roof car park, a ship). A missing deck or a sunk
	# street is joined to the streets round it by ramps without steps, so its patch runs on and is not a roof.
	N = 300; xi = zi = N // 2; L = lidar( int( x ) - xi, int( z ) - zi, N ) # its own 300 m window, so a box edge does not cut a roof
	if not np.isfinite( L[ zi, xi ] ): return False
	Lf = np.where( np.isfinite( L ), L, -99 )
	st = np.zeros( ( N, N ), bool ) # a step of 0.6 m+ to any 4-neighbour
	for dz, dx in ( ( 0, 1 ), ( 1, 0 ) ):
		a = Lf[ : N - dz, : N - dx ]; b = Lf[ dz:, dx: ]; m = np.abs( a - b ) > 0.6
		st[ : N - dz, : N - dx ] |= m; st[ dz:, dx: ] |= m
	lab, n = nd.label( ~st ); k = lab[ zi, xi ]
	if k == 0: return False
	c = lab == k; area = int( c.sum() )
	if area > 40000 or area < 30 or c[ 0 ].any() or c[ -1 ].any() or c[ :, 0 ].any() or c[ :, -1 ].any(): return False
	ring = nd.binary_dilation( c, np.ones( ( 5, 5 ) ) ) & ~nd.binary_dilation( c, np.ones( ( 3, 3 ) ) )
	h = float( np.median( Lf[ c ] ) ); r = Lf[ ring ] # walls round it: mostly drops, a taller house beside it is fine, little ground at roof level
	dr = ( r < h - 2.0 ).mean(); lv = ( np.abs( r - h ) < 1.0 ).mean()
	# a small closed patch (a hall, a row of parked trailers, a canopy): its ring is mixed (parapets, gaps between trailers read 1..2 m
	# down), so allow more of it at roof level. Every 'real' below find judged so far lay on a patch over 2 500 m2 or open to the window
	# edge (a sunk street runs on); 17 Dec 2026
	return ( dr >= 0.4 and lv < 0.15 ) or ( area <= 2500 and dr >= 0.3 and lv < 0.4 )
def compare( d ):
	N, X0, Z0, names = d[ 'N' ], d[ 'X0' ], d[ 'Z0' ], d[ 'names' ]
	top = np.array( d[ 'top' ], np.float32 ).reshape( N, N ); cls = np.array( d[ 'cls' ] ).reshape( N, N ); L = lidar( X0, Z0, N )
	paved = np.isin( cls, [ names.index( k ) for k in ( 'asphalt', 'parking', 'paving', 'cobble', 'walk', 'kerb', 'wear', 'mark' ) ] ) & np.isfinite( L )
	if paved.sum() < 50: return { 'paved': int( paved.sum() ), 'finds': [], 'bad': 0 }
	Lf = np.where( np.isfinite( L ), L, 0 ); mn = nd.minimum_filter( Lf, 3 ); mx = nd.maximum_filter( Lf, 3 )
	dd = np.abs( top - L )[ paved ]; F = []
	for kind, m in ( ( 'above', paved & ( top - mx > 0.7 ) ), ( 'below', paved & ( mx - mn < 0.25 ) & ( mn - top > 1.0 ) ) ):
		lab, n = nd.label( nd.binary_opening( m, np.ones( ( 2, 2 ) ) ), np.ones( ( 3, 3 ) ) )
		for i in range( 1, n + 1 ):
			zz, xx = np.where( lab == i )
			if len( zz ) < 12: continue
			dm = float( np.median( ( top - L )[ zz, xx ] ) ); j = int( np.argmin( ( zz - zz.mean() ) ** 2 + ( xx - xx.mean() ) ** 2 ) )
			k2 = 'roof' if kind == 'below' and dm < -2.5 and roof( X0 + int( xx[ j ] ), Z0 + int( zz[ j ] ) ) else kind
			F.append( [ k2, int( len( zz ) ), round( float( X0 + xx.mean() ), 1 ), round( float( Z0 + zz.mean() ), 1 ), round( dm, 1 ), names[ int( np.bincount( cls[ zz, xx ] ).argmax() ) ] ] )
	F.sort( key = lambda f: - f[ 1 ] * abs( f[ 4 ] ) )
	return { 'paved': int( paved.sum() ), 's03': round( float( ( dd < 0.3 ).mean() ), 3 ), 's05': round( float( ( dd < 0.5 ).mean() ), 3 ), 'bad': sum( f[ 1 ] for f in F if f[ 0 ] != 'roof' ), 'roof': sum( f[ 1 ] for f in F if f[ 0 ] == 'roof' ), 'finds': F[ :40 ] }
JS = """async ( [ x, z, body ] ) => {
 const g = window.__game, R = g.roads; g.freeze = false; g.teleport( x + 542000, 6589000 - z ); g.loadBudget = 400;
 const ready = () => { const c = [ ...R.chunks.values() ].filter( c => Math.abs( c.e0 + 125 - x - 542000 ) < 275 && Math.abs( c.n0 + 125 - 6589000 + z ) < 275 ); return c.length && c.every( c => c.group ); };
 for ( let k = 0; k < 900 && ! ready(); k ++ ) await new Promise( r => setTimeout( r, 200 ) );
 await new Promise( r => setTimeout( r, %d ) );
 return await ( new ( Object.getPrototypeOf( async function () {} ).constructor )( 'g', 'x', 'z', body ) )( g, x, z );
}""" % int( os.environ.get( 'WAIT', 12000 ) )
async def page( p ):
	b = await p.chromium.launch( executable_path = os.environ.get( 'CHROME', '/usr/bin/google-chrome' ), args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] )
	pg = await b.new_page( viewport = { 'width': 640, 'height': 360 } )
	await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:5173/' ) + '?notrack' )
	for i in range( 240 ):
		await pg.wait_for_timeout( 1000 )
		if await pg.evaluate( "() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }" ): break
	for i in range( 120 ):
		await pg.evaluate( "() => window.__game.startGame()" ); await pg.wait_for_timeout( 1000 )
		if not await pg.evaluate( "() => window.__game.inMenu || !!window.__game.spawning" ): break
	return b, pg
def save( DB ):
	json.dump( DB, open( os.path.join( LATEST, 'boxes.json' ), 'w' ), separators = ( ',', ':' ), sort_keys = True )
	V = [ v for v in DB.values() if v.get( 'paved', 0 ) >= 50 ]; P = sum( v[ 'paved' ] for v in V ) or 1
	worst = sorted( ( ( v[ 'bad' ], k ) for k, v in DB.items() ), reverse = True )[ :40 ]
	json.dump( { 'at': time.strftime( '%Y-%m-%dT%H:%M:%SZ', time.gmtime() ), 'boxes': len( DB ), 'paved_m2': P, 'bad_m2': sum( v[ 'bad' ] for v in V ), 'finds': sum( len( v[ 'finds' ] ) for v in V ),
		'within_0_3m': round( sum( v[ 's03' ] * v[ 'paved' ] for v in V ) / P, 4 ), 'clean': round( 1 - sum( v[ 'bad' ] for v in V ) / P, 5 ),
		'worst': [ { 'box': k, 'x': DB[ k ][ 'x' ], 'z': DB[ k ][ 'z' ], 'bad_m2': b, 'finds': len( DB[ k ][ 'finds' ] ) } for b, k in worst if b ] }, open( os.path.join( LATEST, 'summary.json' ), 'w' ), indent = 1 )
def reroof( DB ): # `scan.py roofs`: mark the stored 'below' finds that lie on a roof (no browser), so older boxes count the same way
	for k, v in DB.items():
		if not any( f[ 0 ] == 'below' and f[ 4 ] < -2.5 for f in v[ 'finds' ] ): continue
		for f in v[ 'finds' ]:
			if f[ 0 ] == 'below' and f[ 4 ] < -2.5 and roof( round( f[ 2 ] ), round( f[ 3 ] ) ): f[ 0 ] = 'roof'
		v[ 'bad' ] = sum( f[ 1 ] for f in v[ 'finds' ] if f[ 0 ] != 'roof' ); v[ 'roof' ] = sum( f[ 1 ] for f in v[ 'finds' ] if f[ 0 ] == 'roof' )
	save( DB )
async def main():
	pf = os.path.join( LATEST, 'boxes.json' ); DB = json.load( open( pf ) ) if os.path.exists( pf ) else {}
	if sys.argv[ 1: ] == [ 'roofs' ]: return reroof( DB )
	rev = os.popen( 'git -C "%s" rev-parse --short HEAD' % ROOT ).read().strip()
	pts = [ a for a in sys.argv[ 1: ] if ',' in a ]
	if pts: todo = [ ( int( float( a.split( ',' )[ 0 ] ) // BOX ), int( float( a.split( ',' )[ 1 ] ) // BOX ) ) for a in pts ]
	else:
		n = int( sys.argv[ 1 ] ) if len( sys.argv ) > 1 else 60; todo = [ k for k, _ in boxes() if '%d_%d' % k not in DB ]
		if not todo: todo = [ tuple( map( int, k.split( '_' ) ) ) for k, _ in sorted( DB.items(), key = lambda kv: kv[ 1 ].get( 'at', '' ) ) ] # all done: the oldest again
		todo = todo[ :n ]
	async with async_playwright() as p:
		b = pg = None; done = 0
		for i, ( bx, bz ) in enumerate( todo ):
			if ( time.time() - T0 ) / 60 > MINUTES: break
			if b is None or done % 15 == 0 and done:
				if b: await b.close()
				b, pg = await page( p )
			x, z = bx * BOX + HALF, bz * BOX + HALF
			try: r = compare( await pg.evaluate( JS, [ x, z, TOPO ] ) )
			except Exception as e:
				print( 'box', bx, bz, 'failed', str( e )[ :120 ], flush = True ); await b.close(); b = None; continue
			done += 1; r.update( x = x, z = z, at = time.strftime( '%Y-%m-%d', time.gmtime() ), rev = rev ); DB[ '%d_%d' % ( bx, bz ) ] = r; save( DB )
			print( '%3d / %d  box %d,%d  paved %d  finds %d (%d m2)' % ( i + 1, len( todo ), x, z, r[ 'paved' ], len( r[ 'finds' ] ), r[ 'bad' ] ), flush = True )
		if b: await b.close()
if __name__ == '__main__': asyncio.run( main() )
