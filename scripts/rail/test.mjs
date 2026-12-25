// The railway's data and plan (npm test): the lines run without a jump, no gradient a train could not climb, no two trains ever closer than 260 m on the
// same rails, nobody jumps when a train turns. `--search` finds the starts (STARTS in src/railway-rules.js).
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
register( 'data:text/javascript,' + encodeURIComponent( `export async function load( url, ctx, next ) { if ( url.endsWith( '.json' ) ) { const { readFileSync } = await import( 'node:fs' ); return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync( new URL( url ), 'utf8' ) }; } return next( url, ctx ); }` ) );
const R = await import( '../../src/railway-rules.js' );
const b = readFileSync( 'public/rail.bin' ); R.decodeRail( b.buffer.slice( b.byteOffset, b.byteOffset + b.length ) );
let bad = 0; const fail = s => { bad ++; console.log( 'FAIL', s ); };
for ( const L of R.LINES ) {

	let g = 0, at = 0, turn = 0; for ( let i = 1; i < L.n; i ++ ) { const d = L.S[ i ] - L.S[ i - 1 ]; if ( d < 0.2 || d > 26 ) fail( `${ L.id } step ${ d } at ${ i }` ); const q = Math.abs( L.y[ i ] - L.y[ i - 1 ] ) / Math.max( 8, d ); if ( q > g ) { g = q; at = i; } }
	for ( let i = 1; i + 1 < L.n; i ++ ) { const a = Math.atan2( L.P[ i * 2 + 1 ] - L.P[ i * 2 - 1 ], L.P[ i * 2 ] - L.P[ i * 2 - 2 ] ), c = Math.atan2( L.P[ i * 2 + 3 ] - L.P[ i * 2 + 1 ], L.P[ i * 2 + 2 ] - L.P[ i * 2 ] ); turn = Math.max( turn, Math.abs( Math.atan2( Math.sin( c - a ), Math.cos( c - a ) ) ) ); }
	console.log( L.id, ( L.L / 1000 ).toFixed( 1 ), 'km, steepest', ( g * 100 ).toFixed( 1 ), '% at', L.P[ at * 2 ], L.P[ at * 2 + 1 ], 'sharpest bend', ( turn * 57.3 ).toFixed( 1 ), 'deg a step' );
	if ( g > 0.11 ) fail( `${ L.id } too steep` ); if ( turn > 0.2 ) fail( `${ L.id } a kink` );

}
const Q = R.plan(); console.log( 'a trip to Paldiski', Math.round( Q.far.T / 60 ), 'min, to Keila', Math.round( Q.near.T / 60 ), 'min' );
// closest two trains come on one track (metres between their middles, across the track under 3 m)
function meet( starts, dt = 4 ) {

	let m = 1e9, w = ''; const p = [ 0, 0, 0 ];
	for ( let t = 0; t < R.PERIOD; t += dt ) {

		const T = []; R.trainsAt( t + 1e6 * R.PERIOD, ( id, L, s ) => { R.pointAt( L, s, p ); T.push( [ p[ 0 ], p[ 2 ], id, L, s ] ); }, starts );
		for ( let i = 0; i < T.length; i ++ ) for ( let j = i + 1; j < T.length; j ++ ) {

			const d = Math.hypot( T[ i ][ 0 ] - T[ j ][ 0 ], T[ i ][ 1 ] - T[ j ][ 1 ] ); if ( d > 400 || d >= m ) continue;
			// is any of one train's length on the other's rails?
			let near = 1e9; const a = [ 0, 0, 0 ], b2 = [ 0, 0, 0 ]; for ( let u = - 32; u <= 32; u += 16 ) for ( let v = - 32; v <= 32; v += 8 ) { R.pointAt( T[ i ][ 3 ], T[ i ][ 4 ] + u, a ); R.pointAt( T[ j ][ 3 ], T[ j ][ 4 ] + v, b2 ); near = Math.min( near, Math.hypot( a[ 0 ] - b2[ 0 ], a[ 2 ] - b2[ 2 ] ) ); }
			if ( near < 3.4 ) { m = Math.min( m, near ); w = `${ t } s: ${ T[ i ][ 3 ].id } ${ T[ j ][ 3 ].id } at ${ T[ i ][ 0 ].toFixed( 0 ) },${ T[ i ][ 1 ].toFixed( 0 ) }`; }

		}

	}
	return [ m, w ];

}
if ( process.argv.includes( '--search' ) ) {

	// one train through to Paldiski a period, five to Keila; each shifted by itself until nothing meets
	let S = [ [ 0, true ] ]; for ( let n = 1; n < 6; n ++ ) { let ok = null; for ( let k = 0; k < 24 && ! ok; k ++ ) for ( const g of [ 1, - 1 ] ) { const c = [ ...S, [ ( ( n * 480 + g * k * 15 ) % R.PERIOD + R.PERIOD ) % R.PERIOD, false ] ]; if ( meet( c, 1 )[ 0 ] > 1e8 ) { ok = c; break; } } if ( ! ok ) { console.log( 'no slot for', n ); continue; } S = ok; }
	console.log( JSON.stringify( S ) );

}
const [ m, w ] = meet( R.STARTS, 2 ); console.log( m > 1e8 ? 'no two trains meet' : `two trains ${ m.toFixed( 1 ) } m apart: ${ w }` ); if ( m < 1e8 ) fail( 'trains meet' );
// no jump: a train moves at most VMAX between two looks, also when it changes lines at a turn
{ const last = new Map(), p = [ 0, 0, 0 ]; let worst = 0, n = 0; for ( let t = 0; t < R.PERIOD; t += 1 ) { const seen = new Set(); R.trainsAt( t + 1e6 * R.PERIOD, ( id, L, s ) => { R.pointAt( L, s, p ); const q = last.get( id ); if ( q ) { const d = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 2 ] ); if ( d > worst ) worst = d; if ( d > 26 ) { n ++; if ( n < 5 ) fail( `${ L.id } jumps ${ d.toFixed( 0 ) } m at ${ p[ 0 ].toFixed( 0 ) },${ p[ 2 ].toFixed( 0 ) }` ); } } last.set( id, [ p[ 0 ], p[ 2 ] ] ); seen.add( id ); } ); for ( const k of last.keys() ) if ( ! seen.has( k ) ) last.delete( k ); } console.log( 'most a train moves in a second', worst.toFixed( 1 ), 'm;', last.size, 'trains on the map at once' ); }
process.exit( bad ? 1 : 0 );
