// The performance index of every car, from the physics: node scripts/pi/build.mjs [--check] -> src/pi-data.js
// A car's measured figures (measure.mjs) drive a reference lap of town driving: eight straights, each ending in a corner.
// PI = 500 + K x (T0 - lap time). T0 and K are FIXED (Golf GTI 500, Tesla Roadster 2000 on 20 Dec 2026), so a new car never
// moves the others. --check: exits 1 when a car has no index or the physics has moved it by more than 12 points.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CAR_SPECS } from '../../src/vehicle.js';
import { measure } from './measure.mjs';
export const LAP = [ [ 120, 15 ], [ 250, 25 ], [ 400, 40 ], [ 200, 20 ], [ 700, 60 ], [ 150, 12 ], [ 1000, 90 ], [ 300, 30 ] ]; // [ straight m, the corner after it: radius m, a right angle ]
const T0 = 112.29, K = 51.64, TOL = 12;

export function lapTime( m ) {

	const side = v => { const a = m.lat; if ( v <= a[ 0 ][ 0 ] ) return a[ 0 ][ 1 ]; for ( let i = 1; i < a.length; i ++ ) if ( v <= a[ i ][ 0 ] ) return a[ i - 1 ][ 1 ] + ( a[ i ][ 1 ] - a[ i - 1 ][ 1 ] ) * ( v - a[ i - 1 ][ 0 ] ) / ( a[ i ][ 0 ] - a[ i - 1 ][ 0 ] ); return a.at( - 1 )[ 1 ]; };
	const corner = r => { let v = 15; for ( let i = 0; i < 30; i ++ ) v = ( v + Math.sqrt( side( v ) * r ) ) / 2; return v; };
	const pull = v => { let i = 0; while ( i < m.acc.length - 2 && m.acc[ i + 1 ] <= v ) i ++; return Math.max( 0, ( m.acc[ i + 1 ] ** 2 - m.acc[ i ] ** 2 ) / 20 ); };
	let lap = 0;
	LAP.forEach( ( [ D, r ], i ) => {

		const out = corner( r ), f = [ corner( LAP[ ( i + LAP.length - 1 ) % LAP.length ][ 1 ] ) ];
		for ( let k = 0; k < D; k ++ ) f.push( Math.sqrt( f[ k ] ** 2 + 2 * pull( f[ k ] ) ) );
		for ( let k = D, b = out; k >= 0; k -- ) { f[ k ] = Math.min( f[ k ], b ); b = Math.sqrt( b * b + 2 * m.brk ); }
		for ( let k = 0; k < D; k ++ ) lap += 2 / ( f[ k ] + f[ k + 1 ] );
		lap += r * Math.PI / 2 / out;

	} );
	return lap;

}
// never under 100: the 1983 Vandura (165 hp, a van's frontal area) laps 17 s slower than the next slowest car and came out at -407
export const piRaw = m => Math.round( 500 + K * ( T0 - lapTime( m ) ) );
export const piFrom = m => Math.max( 100, piRaw( m ) );

// run as a script only: scripts/pi/parts.mjs imports lapTime and piFrom
if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ).href ) {

	const now = {};
	for ( const s of CAR_SPECS ) now[ s.id ] = piFrom( measure( s ) );
	if ( process.argv.includes( '--check' ) ) {
	
		const { STOCK_PI } = await import( '../../src/pi-data.js' );
		let bad = 0;
		for ( const id in now ) {
	
			const was = STOCK_PI[ id ];
			if ( ! was || Math.abs( was - now[ id ] ) > TOL ) { bad ++; console.log( `  FAIL ${id}: index ${was ?? 'missing'}, the physics says ${now[ id ]}` ); }
	
		}
	
		console.log( bad ? 'The cars have changed: run node scripts/pi/build.mjs' : `pi: ${Object.keys( now ).length} cars match the physics` );
		process.exit( bad ? 1 : 0 );
	
	}
	
	fs.writeFileSync( new URL( '../../src/pi-data.js', import.meta.url ), `// Made by scripts/pi/build.mjs from the game's physics; do not edit by hand. Used by the game and the worker.\nexport const STOCK_PI = {\n${Object.entries( now ).sort( ( a, b ) => a[ 1 ] - b[ 1 ] ).map( ( [ id, n ] ) => `\t${id}: ${n},` ).join( '\n' )}\n};\n` );
	console.log( fs.readFileSync( new URL( '../../src/pi-data.js', import.meta.url ), 'utf8' ) );
	process.exit( 0 );

}
