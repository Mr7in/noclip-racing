# Map health: what makes a step. For every open place of steps.json / lanes.json (verdicts out) the game is asked which drawn surface lies on top on
# each side of the step, so places with one cause can be fixed together (framework 2, project doc claude/kaardiagent-skoop.md).
#   python3 scripts/health/why.py OUT.json [x,z ...]      (vite on :5173; no points = every open place, MINUTES= stops earlier, resumable)
# (the drawn surfaces are in lo / hi `T`; `on` is what the car can stand on there: a step that is only in `on` is not in the picture)
# OUT: { "x_z": { d: jump, way, kind, lo: {mat: y}, hi: {mat: y}, aLo / aHi: base map area types there, rLo / rHi: street raster, wLo / wHi: [way ids] } }
# and a table by "top material low side > top material high side" at the end.
import asyncio, json, math, os, sys, time, collections
from playwright.async_api import async_playwright
sys.argv, ARGS = sys.argv[ :1 ], sys.argv[ 1: ]
HERE = os.path.dirname( os.path.abspath( __file__ ) ); T0 = time.time(); MINUTES = float( os.environ.get( 'MINUTES', 1e9 ) )
load = lambda f: json.load( open( f ) ) if os.path.exists( f ) else {}
OUT = ARGS[ 0 ]; DB = load( OUT ); S = load( HERE + '/latest/steps.json' ); S.update( load( HERE + '/latest/lanes.json' ) ); V = load( HERE + '/latest/verdicts.json' )
PTS = [ tuple( map( float, a.split( ',' ) ) ) for a in ARGS[ 1: ] if ',' in a ]
A = [ s for v in S.values() for s in v[ 'steps' ] if V.get( '%d_%d' % ( round( s[ 0 ] ), round( s[ 1 ] ) ), {} ).get( 'verdict' ) not in ( 'not_a_fault', 'stale' ) ]
if PTS: A = [ s for s in A if any( math.hypot( s[ 0 ] - p[ 0 ], s[ 1 ] - p[ 1 ] ) < 20 for p in PTS ) ]
A = [ s for s in A if PTS or '%d_%d' % ( round( s[ 0 ] ), round( s[ 1 ] ) ) not in DB ]
JS = """async ( [ x, z, id, off ] ) => {
 const g = window.__game, R = g.roads, W = g.world; g.freeze = false; g.teleport( x + 542000, 6589000 - z ); g.loadBudget = 400;
 const near = () => [ ...R.chunks.values() ].filter( c => Math.abs( c.e0 + 125 - x - 542000 ) < 165 && Math.abs( c.n0 + 125 - 6589000 + z ) < 165 );
 for ( let k = 0; k < 300; k ++ ) { const c = near(); if ( c.length && c.every( c => c.group ) && c.some( c => Math.abs( c.e0 + 125 - x - 542000 ) <= 125 && Math.abs( c.n0 + 125 - 6589000 + z ) <= 125 ) ) break; await new Promise( r => setTimeout( r, 200 ) ); }
 await new Promise( r => setTimeout( r, 2500 ) );
 const name = new Map( Object.entries( R.mats ).map( ( [ k, m ] ) => [ m, k ] ) );
 let best = null;
 for ( const c of near() ) for ( const w of ( c.data && c.data.w ) || [] ) {
  if ( w[ 0 ] > 3 || w[ 10 ] || w[ 12 ] !== id ) continue; const f = w[ 7 ], hw = w[ 1 ] / 2;
  for ( const e of [ off, 0, Math.min( 0.9, hw - 0.6 ), - Math.min( 0.9, hw - 0.6 ) ] ) { let p = null;
   for ( let k = 0; k + 3 < f.length; k += 2 ) { const dx = f[ k + 2 ] - f[ k ], dz = f[ k + 3 ] - f[ k + 1 ], L = Math.hypot( dx, dz ) || 1, m = Math.max( 1, Math.ceil( L / 0.5 ) ); if ( e ) p = null;
    for ( let s = 0; s <= m; s ++ ) { const px = f[ k ] + dx * s / m + dz / L * e, pz = f[ k + 1 ] + dz * s / m - dx / L * e; if ( Math.hypot( px - x, pz - z ) > 8 ) { p = null; continue; }
     const y = W.ground( px, pz, ( p ? p[ 2 ] : w[ 9 ] ? w[ 9 ][ k / 2 ] : W.height( px, pz ) ) + 0.4 );
     if ( p && Math.abs( y - p[ 2 ] ) > 0.1 && ( ! best || Math.abs( y - p[ 2 ] ) > Math.abs( best.d ) ) ) best = { d: y - p[ 2 ], a: p, b: [ px, pz, y ], e, w: w.slice( 0, 7 ), wy: w[ 9 ] ? w[ 9 ][ k / 2 ] : null }; p = [ px, pz, y ]; } } } }
 if ( ! best ) return null;
 const inP = ( f, x, z ) => { let r = false; for ( let i = 0, j = f.length - 2; i < f.length; j = i, i += 2 ) if ( ( f[ i + 1 ] > z ) !== ( f[ j + 1 ] > z ) && x < ( f[ j ] - f[ i ] ) * ( z - f[ i + 1 ] ) / ( f[ j + 1 ] - f[ i + 1 ] ) + f[ i ] ) r = ! r; return r; };
 // what driveY had to choose from there: the deck's raster, the street's, the drawn top, the tunnel's
 const layers = ( x, z, y ) => { const c = R.at( x, z ), fx = R._fx, fy = R._fy, v = q => q === null || q !== q ? null : + q.toFixed( 2 ); return c ? { deck: c.deck ? v( R.sample( c.deck, fx, fy ) ) : null, road: c.roadY ? v( R.sample( c.roadY, fx, fy ) ) : null, up: v( R.paveIn( c, fx, fy, y + 0.4 ) ), tun: c.tun ? v( R.sample( c.tun, fx, fy ) ) : null, src: c.upS ? c.upS[ Math.floor( fy * 2 + 24 ) * 548 + Math.floor( fx * 2 + 24 ) ] : null } : null; };
 const look = ( [ x, z, y ] ) => { const T = {}, AR = [], WY = [];
  for ( const c of near() ) { if ( ! c.group ) continue;
   c.group.traverse( o => { if ( ! o.isMesh || o.isInstancedMesh || ! name.has( o.material ) || ! o.geometry.index ) return; const P = o.geometry.attributes.position, I = o.geometry.index.array, n = name.get( o.material ), a = P.array, is = P.isInterleavedBufferAttribute, st = is ? P.data.stride : 3, of = is ? P.offset : 0, ar = is ? P.data.array : a, ox = o.position.x, oy = o.position.y, oz = o.position.z, sx = o.scale.x;
     const N = P.normalized ? 1 : 1; const gx = i => P.getX( i ) * sx + ox, gy = i => P.getY( i ) * o.scale.y + oy, gz = i => P.getZ( i ) * o.scale.z + oz;
     for ( let t = 0; t + 2 < I.length; t += 3 ) { const A = I[ t ], B = I[ t + 1 ], C = I[ t + 2 ], ax = gx( A ), bx = gx( B ), cx = gx( C ); if ( Math.min( ax, bx, cx ) > x || Math.max( ax, bx, cx ) < x ) continue; const az = gz( A ), bz = gz( B ), cz = gz( C ); if ( Math.min( az, bz, cz ) > z || Math.max( az, bz, cz ) < z ) continue;
      const det = ( bz - cz ) * ( ax - cx ) + ( cx - bx ) * ( az - cz ); if ( Math.abs( det ) < 1e-6 ) continue; const l1 = ( ( bz - cz ) * ( x - cx ) + ( cx - bx ) * ( z - cz ) ) / det, l2 = ( ( cz - az ) * ( x - cx ) + ( ax - cx ) * ( z - cz ) ) / det, l3 = 1 - l1 - l2; if ( l1 < 0 || l2 < 0 || l3 < 0 ) continue;
      const yy = l1 * gy( A ) + l2 * gy( B ) + l3 * gy( C ); if ( yy < y + 1 && ! ( T[ n ] >= yy ) ) T[ n ] = + yy.toFixed( 2 ); } } );
   for ( const [ t, f ] of ( c.data.a || [] ) ) if ( inP( f, x, z ) ) AR.push( t );
   for ( const w of c.data.w || [] ) { const f = w[ 7 ]; for ( let k = 0; k + 3 < f.length; k += 2 ) { const dx = f[ k + 2 ] - f[ k ], dz = f[ k + 3 ] - f[ k + 1 ], l = dx * dx + dz * dz || 1, t = Math.max( 0, Math.min( 1, ( ( x - f[ k ] ) * dx + ( z - f[ k + 1 ] ) * dz ) / l ) ), q = Math.hypot( f[ k ] + dx * t - x, f[ k + 1 ] + dz * t - z ); if ( q < w[ 1 ] / 2 + 0.3 ) { WY.push( [ w[ 12 ], w[ 0 ], w[ 4 ], w[ 1 ], + q.toFixed( 1 ), w[ 9 ] ? + ( w[ 9 ][ k / 2 ] * ( 1 - t ) + w[ 9 ][ k / 2 + 1 ] * t ).toFixed( 2 ) : null ] ); break; } } } }
  const c = R.at( x, z ), i = Math.floor( R._fx ), j = Math.floor( R._fy ), r = c && c.roadY ? c.roadY[ j * 250 + i ] : NaN;
  return { p: [ + x.toFixed( 1 ), + z.toFixed( 1 ), + y.toFixed( 2 ) ], T, area: AR, ways: WY, ras: r === r ? + r.toFixed( 2 ) : null, on: layers( x, z, y ), h: + W.height( x, z ).toFixed( 2 ), wall: !! ( c && c.walls ) }; };
 const up = best.d > 0, lo = look( up ? best.a : best.b ), hi = look( up ? best.b : best.a );
 return { d: + Math.abs( best.d ).toFixed( 2 ), e: best.e, way: id, w: best.w, lo, hi };
}"""
top = lambda q: max( ( ( y, k ) for k, y in q[ 'T' ].items() if k not in ( 'mark', 'iron', 'wear', 'rail', 'kerb' ) ), default = ( 0, '-' ) )[ 1 ]
async def main():
	from importlib.machinery import SourceFileLoader
	sys.argv = [ 'steps.py', '0,0' ]; src = open( HERE + '/steps.py' ).read().split( 'async def main' )[ 0 ].replace( 'await pg.goto(', 'await pg.add_init_script( "window.__dbg = 1" ); await pg.goto(' ); ns = { '__file__': HERE + '/steps.py' }; exec( src, ns )
	async with async_playwright() as p:
		b = None
		for i, s in enumerate( sorted( A, key = lambda s: ( s[ 0 ] // 750, s[ 1 ] ) ) ):
			if ( time.time() - T0 ) / 60 > MINUTES: break
			if b is None or i % 60 == 0:
				if b: await b.close()
				b, pg = await ns[ 'page' ]( p )
			k = '%d_%d' % ( round( s[ 0 ] ), round( s[ 1 ] ) )
			try: r = await pg.evaluate( JS, [ s[ 0 ], s[ 1 ], s[ 3 ], s[ 4 ] ] )
			except Exception as e: print( k, 'failed', str( e )[ :100 ], flush = True ); await b.close(); b = None; continue
			DB[ k ] = r; json.dump( DB, open( OUT, 'w' ) )
			print( i, k, r and ( r[ 'd' ], top( r[ 'lo' ] ), top( r[ 'hi' ] ), r[ 'lo' ][ 'area' ], r[ 'hi' ][ 'area' ] ), flush = True )
		if b: await b.close()
	T = collections.defaultdict( list )
	for k, r in DB.items(): T[ r and '%s > %s  areas %s > %s' % ( top( r[ 'lo' ] ), top( r[ 'hi' ] ), sorted( set( r[ 'lo' ][ 'area' ] ) ), sorted( set( r[ 'hi' ][ 'area' ] ) ) ) ].append( k )
	for c, K in sorted( T.items(), key = lambda kv: - len( kv[ 1 ] ) ): print( len( K ), c, *K[ :12 ] )
asyncio.run( main() )
