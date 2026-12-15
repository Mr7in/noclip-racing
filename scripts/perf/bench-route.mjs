// The benchmark's route (src/bench.js): scripts/jolt-route/sopruse.json (Kristiine, Sõpruse pst to Mustamäe, a routed
// carriageway line) with its corners rounded (a quadratic curve, at most 18 m of each leg) and resampled every 4 m.
// Writes src/bench-route.json: [ x, z, x, z, ... ] in game metres.   node scripts/perf/bench-route.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const P = JSON.parse( readFileSync( new URL( '../jolt-route/sopruse.json', import.meta.url ), 'utf8' ) );
const R = [ P[ 0 ] ];
let sharp = 0;
for ( let i = 1; i < P.length - 1; i ++ ) {

	const a = P[ i - 1 ], b = P[ i ], c = P[ i + 1 ];
	const la = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), lc = Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] );
	const ang = Math.abs( ( ( Math.atan2( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ) - Math.atan2( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) ) * 180 / Math.PI + 540 ) % 360 - 180 );
	if ( ang > 12 ) console.log( 'bend', i, b, ang.toFixed( 1 ) + ' deg' ), sharp ++;
	const d = Math.min( 18, la / 2.2, lc / 2.2 );
	const p0 = [ b[ 0 ] + ( a[ 0 ] - b[ 0 ] ) / la * d, b[ 1 ] + ( a[ 1 ] - b[ 1 ] ) / la * d ], p1 = [ b[ 0 ] + ( c[ 0 ] - b[ 0 ] ) / lc * d, b[ 1 ] + ( c[ 1 ] - b[ 1 ] ) / lc * d ];
	for ( let k = 0; k <= 6; k ++ ) { const u = k / 6, w = 1 - u; R.push( [ w * w * p0[ 0 ] + 2 * w * u * b[ 0 ] + u * u * p1[ 0 ], w * w * p0[ 1 ] + 2 * w * u * b[ 1 ] + u * u * p1[ 1 ] ] ); }

}
R.push( P[ P.length - 1 ] );
// every 4 m
const out = [ R[ 0 ] ]; let carry = 0;
for ( let i = 1; i < R.length; i ++ ) {

	const a = R[ i - 1 ], b = R[ i ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
	let s = 4 - carry;
	for ( ; s <= l; s += 4 ) out.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * s / l, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * s / l ] );
	carry = l - ( s - 4 );

}
writeFileSync( new URL( '../../src/bench-route.json', import.meta.url ), JSON.stringify( out.flat().map( v => Math.round( v * 10 ) / 10 ) ) );
console.log( out.length, 'points,', ( out.length * 4 ), 'm,', sharp, 'bends over 12 deg' );
