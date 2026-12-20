# Map health. Check lane centres, both wheel tracks, all three levels and seams.
#   python3 scripts/health/lanes.py [N=60]      the next N squares of 750 m not rolled yet, most car road first (MINUTES=20 stops earlier)
#   python3 scripts/health/lanes.py "x,z" ...   the squares holding these points again (after a fix)
#   python3 scripts/health/lanes.py list        what stands open, worst first, 15 m clusters
# Writes scripts/health/latest/lanes.json: steps [x, z, jump m, way id, offset, count, kind, level] (a cluster's biggest only).
import subprocess, asyncio, glob, json, math, os, sys, time
from playwright.async_api import async_playwright
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.normpath( os.path.join( HERE, '..', '..' ) )
OUT = os.environ.get( 'STEPS_OUT', os.path.join( HERE, 'latest', 'lanes.json' ) ); S = 750; T0 = time.time(); MINUTES = float( os.environ.get( 'MINUTES', 1e9 ) )
DB = json.load( open( OUT ) ) if os.path.exists( OUT ) else {}
def squares():
	B = {}
	for f in glob.glob( os.path.join( ROOT, 'public', 'city', 'pk_o_*.txt' ) ):
		for line in open( f, encoding = 'utf8' ):
			for w in json.loads( line.partition( '\t' )[ 2 ] or '{}' ).get( 'w', [] ):
				if w[ 0 ] > 3 or (len(w)>10 and w[10]): continue
				P = w[ 7 ]
				for k in range( 0, len( P ) - 3, 2 ): key = ( int( P[ k ] // S ), int( P[ k + 1 ] // S ) ); B[ key ] = B.get( key, 0 ) + math.hypot( P[ k + 2 ] - P[ k ], P[ k + 3 ] - P[ k + 1 ] )
	return [ k for k, _ in sorted( B.items(), key = lambda kv: - kv[ 1 ] ) ]
def listing():
	A = [ s for v in DB.values() for s in v[ 'steps' ] ]
	for s in sorted( A, key = lambda s: - abs( s[ 2 ] ) ): print( '%9.1f %9.1f  %+.2f  way %s  side %s' % tuple( s[ :5 ] ) )
	print( len( A ), 'places in', len( DB ), 'squares' )
REV = subprocess.check_output(['git', 'rev-parse', '--short', 'HEAD'], cwd=ROOT, text=True).strip()
CITY = json.load(open(os.path.join(ROOT,'scripts','city.json')))['sha256']
PROFILE = open(os.path.join(ROOT,'src','road-profile.js')).read().replace('export function ', 'function ')
LANES = open(os.path.join(HERE,'roll-lanes.js')).read().replace('export function ', 'function ')
JS = """async ( [ x, z, radius ] ) => {
 const g = window.__game, R = g.roads, W = g.world; g.freeze = false; g.teleport( x + 542000, 6589000 - z ); g.loadBudget = 400;
 const ready = () => { const c = [ ...R.chunks.values() ].filter( c => Math.abs( c.e0 + 125 - x - 542000 ) < radius + 100 && Math.abs( c.n0 + 125 - 6589000 + z ) < radius + 100 ); return c.length && c.every( c => c.group ); };
 const near = () => [ ...R.chunks.values() ].some( c => Math.abs( c.e0 + 125 - x - 542000 ) < 300 && Math.abs( c.n0 + 125 - 6589000 + z ) < 300 );
 for ( let k = 0; k < 1000 && ! ready(); k ++ ) { await new Promise( r => setTimeout( r, 200 ) ); if ( k > 60 && ! near() ) return { ways: 0, steps: [], missing: 1 }; } // (the square's middle lies outside the game: no teleport there)
 await new Promise( r => setTimeout( r, 3000 ) );
 // (the first square after the page opens sometimes came back without finds, seen at 1875,-1125 in the port: 0 places, then 4 on the next roll. Waiting for late chunks did not cure it there: roll a port square twice)
 const count = () => [ ...R.chunks.values() ].filter( c => c.group && c.data ).length; for ( let k = 0, n = count(); k < 30; k ++ ) { await new Promise( r => setTimeout( r, 1500 ) ); const m = count(); if ( m === n && ready() ) break; n = m; }
 if (!ready()) throw Error('road tiles not ready');
 """ + PROFILE + LANES + """
 return rollLanes(R,W,x,z,widthFn,radius);
}"""
def cluster( A ):
	out = []
	for s in sorted( A, key = lambda s: - abs( s[ 2 ] ) ):
		for q in out:
			if q[7] == s[7] and q[3] == s[3] and math.hypot( q[ 0 ] - s[ 0 ], q[ 1 ] - s[ 1 ] ) < 15: q[ 5 ] += 1; break
		else: out.append( s )
	return out
async def page( p ):
	b = await p.chromium.launch( executable_path = os.environ.get( 'CHROME', '/usr/bin/google-chrome' ), args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] )
	pg = await b.new_page( viewport = { 'width': 320, 'height': 180 } ); await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:5173/' ) + '?notrack' )
	for i in range( 240 ):
		await pg.wait_for_timeout( 1000 )
		if await pg.evaluate( "() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }" ): break
	for i in range( 120 ):
		await pg.evaluate( "() => window.__game.startGame()" ); await pg.wait_for_timeout( 1000 )
		if not await pg.evaluate( "() => window.__game.inMenu || !!window.__game.spawning" ): break
	return b, pg
async def measure(pg,x,z):
	# A 750 m square straddles the streaming radius on smaller machines.
	# Retest its four overlapping quarters, including both sides of the seams.
	# (a corner chunk past the streaming radius never loads: the whole square said "not ready" and was never measured, 1875,-1125; its quarters load)
	try: r = await pg.evaluate(JS,[x,z,375])
	except Exception as e:
		if 'not ready' not in str( e ): raise
		r = dict(ways=0,missing=1)
	if r['ways'] and not r['missing']: return r
	print('retry in quarters',x,z,r['ways'],r['missing'],flush=True)
	out = dict(ways=0,steps=[],levels=[0,0,0],missing=0,samples=0,seams=0)
	for dx in (-187.5,187.5):
		for dz in (-187.5,187.5):
			q = await pg.evaluate(JS,[x+dx,z+dz,188])
			for name in ('ways','samples','seams','missing'): out[name] += q.get(name,0)
			for i,count in enumerate(q.get('levels',[])): out['levels'][i] += count
			out['steps'].extend(q['steps'])
	return out

async def main():
	pts = [ a for a in sys.argv[ 1: ] if ',' in a ]
	if '--nightly' in sys.argv:
		# Interleave dense and quiet areas, one of 21 partitions per UTC day.
		day = int(time.time() // 86400)
		todo = squares()[day % 21::21]
		# Rotate the start as well so a time limit does not always exclude the tail.
		offset = (day // 21 * 17) % max(1,len(todo))
		todo = todo[offset:] + todo[:offset]
	elif pts: todo = list( dict.fromkeys( ( int( float( a.split( ',' )[ 0 ] ) // S ), int( float( a.split( ',' )[ 1 ] ) // S ) ) for a in pts ) )
	else: todo = [ k for k in squares() if DB.get('%d_%d' % k, {}).get('city') != CITY ]; print( len( todo ), 'squares left', flush = True ); todo = todo[ :int( sys.argv[ 1 ] ) if len( sys.argv ) > 1 else 60 ]
	async with async_playwright() as p:
		b = None; n = 0
		for i, k in enumerate( todo ):
			if ( time.time() - T0 ) / 60 > MINUTES: break
			if b is None or n and n % 15 == 0:
				if b: await b.close()
				b, pg = await page( p )
			x, z = k[ 0 ] * S + S // 2, k[ 1 ] * S + S // 2
			try: r = await measure(pg,x,z)
			except Exception as e: print( 'square', k, 'failed', str( e )[ :100 ], flush = True ); await b.close(); b = None; continue
			if not r['ways'] or r.get('missing',0):
				print('incomplete square', k, r['ways'], r.get('missing'), flush=True)
				continue
			n += 1; C = cluster( r['steps'] )
			DB['%d_%d' % k] = dict(r, x=x, z=z, at=time.strftime( '%Y-%m-%dT%H:%M', time.gmtime() ), rev=REV, city=CITY, steps=C)
			json.dump( DB, open( OUT, 'w' ), separators = ( ',', ':' ), sort_keys = True )
			print( '%d / %d  %d,%d  ways %d  places %d' % ( i + 1, len( todo ), x, z, r[ 'ways' ], len( C ) ), C[ :3 ], flush = True )
		if b: await b.close()
		if todo and (not n or (pts and n < len(todo))):
			raise RuntimeError('Incomplete map sweep, see missing squares above')
if sys.argv[ 1: ] == [ 'list' ]: listing()
else: asyncio.run( main() )
