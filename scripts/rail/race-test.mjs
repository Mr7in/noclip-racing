// The races against the train and the stops (npm test): each race's train has a run between its two stops and takes a time a car can beat, but not by crawling; every platform lies on a
// line, beside the rails and not on them; nobody halts away from a platform.
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
register( 'data:text/javascript,' + encodeURIComponent( `export async function load( url, ctx, next ) { if ( url.endsWith( '.json' ) ) { const { readFileSync } = await import( 'node:fs' ); return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync( new URL( url ), 'utf8' ) }; } return next( url, ctx ); }` ) );
const R = await import( '../../src/railway-rules.js' ), X = await import( '../../src/railrace.js' ), S = await import( '../../src/stops-rules.js' );
const b = readFileSync( 'public/rail.bin' ); R.decodeRail( b.buffer.slice( b.byteOffset, b.byteOffset + b.length ) );
let bad = 0; const fail = s => { bad ++; console.log( 'FAIL', s ); };
for ( const r of X.RACES ) { const T = X.trainTime( r ), need = r.air * 1.3 / T * 3.6; console.log( r.name, ( r.air / 1000 ).toFixed( 1 ), 'km, the train', Math.floor( T / 60 ) + ':' + String( Math.round( T % 60 ) ).padStart( 2, '0' ), 'a car needs about', need.toFixed( 0 ), 'km/h' ); if ( ! ( need > 35 && need < 105 ) ) fail( r.name + ' is no race' ); if ( X.trainLeft( r, T + 1 ) > 0.5 || X.trainAt( r, 0 )[ 1 ] ) fail( r.name + ': the train does not arrive' ); }
const p = [];
for ( const q of S.STOPS ) for ( const k of q.p ) { const L = R.LINES.find( l => l.id === k.line ); if ( ! L ) { fail( q.n + ' on no line' ); continue; } R.pointAt( L, ( k.a + k.b ) / 2, p ); if ( S.top( p[ 0 ], p[ 2 ] ) !== null && Math.abs( S.top( p[ 0 ], p[ 2 ] ) - p[ 1 ] ) > 0.6 ) fail( q.n + ': the platform lies over its own rails' ); if ( ! S.near( p[ 0 ], p[ 2 ] ) ) fail( q.n + ' is not found' ); const v = [], u = []; R.pointAt( L, ( k.a + k.b ) / 2 + 1, v ); const nx = - ( v[ 2 ] - p[ 2 ] ), nz = v[ 0 ] - p[ 0 ], m = ( k.i + k.o ) / 2 * k.side; if ( Math.abs( ( S.top( p[ 0 ] + nx * m, p[ 2 ] + nz * m ) ?? 1e9 ) - p[ 1 ] - S.TOP ) > 0.12 ) fail( q.n + ': no floor on its platform' ); void u; for ( const l of R.LINES ) { let d = 99; R.onLines( p[ 0 ] + nx * m, p[ 2 ] + nz * m, 12, ( Q, i, t, o ) => { if ( Q === l ) d = Math.min( d, Math.abs( o ) ); } ); if ( d < 1.7 ) fail( `${ q.n }: ${ l.id }'s rails run through its platform` ); } }
// no barrier's post nearer than 2.8 m to a rail's middle
const { Crossings } = await import( '../../src/crossings.js' ), Cr = new Crossings( { closest() { return null; }, ground() { return 0; } }, null, null ); Cr.index();
for ( const q of Cr.items ) for ( const o of q.posts ) if ( R.railDist( o.x, o.z, 8 ) < 2.8 ) fail( 'a crossing post by the rails at ' + Math.round( o.x ) + ' ' + Math.round( o.z ) + ': ' + R.railDist( o.x, o.z, 8 ).toFixed( 1 ) );
console.log( S.STOPS.length, 'stops,', S.STOPS.reduce( ( s, q ) => s + q.p.length, 0 ), 'platforms;', R.SITES.length, 'level crossings,', R.SITES.filter( q => q[ 8 ] ).length, 'with barriers' );
process.exit( bad ? 1 : 0 );
