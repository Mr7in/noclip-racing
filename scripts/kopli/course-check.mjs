// Kopli vigursõit without a browser: the run's length, its gates, where the ramps and posts stand. With an argument it writes
// the line, the gates, the posts, the ramps and the ship's deck as JSON for scripts/kopli/plan.py (the drawing over the probe).
//   node scripts/kopli/course-check.mjs [out.json]      (npm test runs it without the file)
import { readFileSync, writeFileSync } from 'fs';
const kicker = ( x, z, dx, dz, o = {} ) => { const l = Math.hypot( dx, dz ) || 1; return { x, z, dx: dx / l, dz: dz / l, len: 5, h: 0.55, w: 7, back: 1.4, ...o }; };
const src = readFileSync( new URL( '../../src/kopli-course.js', import.meta.url ), 'utf8' ).replace( /^import .*$/mg, '' ).replace( /^export /mg, '' );
const M = new Function( 'kicker', src + '\nreturn { COURSE, coursePath, kopliTracks, q, h, sh, toQ, toH, toShip, deckY, inAir, SHIP, HALL, K_ON, K_OFF, ap };' )( kicker );
const { COURSE, coursePath, kopliTracks, toQ, toH, toShip, deckY, inAir, SHIP, HALL, K_ON, K_OFF, sh, h, q, ap } = M;
const C = coursePath(), T = kopliTracks()[ 0 ], n = C.length;
let fails = 0; const bad = m => { fails ++; console.log( 'FAIL', m ); };
// the line: through both hall doors within the door's width, on the deck between the flights, never in the water outside a flight
let hallIn = 0, hallOff = 0, deckPts = 0, air = 0, wet = 0;
for ( const [ x, z ] of C ) {

	const [ a, c ] = toH( x, z ), [ s, d ] = toQ( x, z ), dk = deckY( x, z );
	if ( Math.abs( a ) < HALL.half + 1 && Math.abs( c ) < HALL.hw ) { hallIn ++; if ( Math.abs( c ) > HALL.door / 2 - 2.2 ) hallOff ++; }
	if ( inAir( x, z ) ) air ++; else if ( dk !== null ) deckPts ++; else if ( s > - 190 && s < 520 && d < 2.5 ) wet ++;

}
if ( hallIn < 35 ) bad( 'the line is not in the hall: ' + hallIn + ' points' );
if ( hallOff ) bad( hallOff + ' points of the line in the hall off the doors\' lane' );
if ( wet ) bad( wet + ' points of the line within 2.5 m of the quay\'s edge or over the water, outside a flight' );
if ( deckPts < 14 ) bad( 'the line on the deck: ' + deckPts + ' points' );
// the ramps: the first aims at the deck (its line 30 m past the lip lies over it), the second at the quay
{ const p = [ K_ON.x + K_ON.dx * 32, K_ON.z + K_ON.dz * 32 ]; if ( deckY( ...p ) === null ) bad( 'the ramp onto the ship does not aim at her deck' ); const [ X, W ] = toShip( ...p ); if ( X < SHIP.aft + 8 || Math.abs( W ) > SHIP.hw - 2 ) bad( 'the landing on the deck at X ' + X.toFixed( 1 ) + ' W ' + W.toFixed( 1 ) ); }
{ const p = [ K_OFF.x + K_OFF.dx * 14, K_OFF.z + K_OFF.dz * 14 ]; const [ , d ] = toQ( ...p ); if ( d < 1.5 ) bad( 'the ramp off the ship lands ' + d.toFixed( 1 ) + ' m from the quay\'s edge at 14 m' ); }
// the run-up: the last 40 m before the ramp's foot are one straight line (a bend there and the car leaves the lip sideways: the first layout's
// S-bend 20 m before the foot sent it 13 degrees off the ramp's own heading)
{ const k1 = C.findIndex( p => Math.hypot( p[ 0 ] - ap( 60 )[ 0 ], p[ 1 ] - ap( 60 )[ 1 ] ) < 2.5 ), k2 = C.findIndex( p => Math.hypot( p[ 0 ] - K_ON.x, p[ 1 ] - K_ON.z ) < 2 ); let worst = 0;
	if ( k1 < 0 || k2 < 0 ) bad( 'the run-up is not on the line' ); else for ( let k = k1; k <= k2; k ++ ) worst = Math.max( worst, Math.abs( - ( C[ k ][ 0 ] - K_ON.x ) * K_ON.dz + ( C[ k ][ 1 ] - K_ON.z ) * K_ON.dx ) );
	if ( worst > 0.6 ) bad( 'the run-up strays ' + worst.toFixed( 2 ) + ' m off the ramp\'s line' ); }
// posts: the line passes each between its radius + 1.5 m and 14 m; slalom cones 1.4..4.5 m
for ( const [ px, pz, r ] of COURSE.pillars ) { const d = Math.min( ...C.map( p => Math.hypot( p[ 0 ] - px, p[ 1 ] - pz ) ) ); if ( d < r + 1.5 || d > 14.5 ) bad( 'a post ' + d.toFixed( 2 ) + ' m from the line' ); }
for ( const [ cx, cz ] of COURSE.slalom ) { const d = Math.min( ...C.map( p => Math.hypot( p[ 0 ] - cx, p[ 1 ] - cz ) ) ); if ( d < 1.4 || d > 4.5 ) bad( 'a slalom cone ' + d.toFixed( 2 ) + ' m from the line' ); }
if ( T.gates.length < 12 || T.gates[ 0 ] !== 0 || T.gates[ T.gates.length - 1 ] !== n - 1 ) bad( 'gates ' + T.gates.join() );
for ( const k of T.gates ) if ( inAir( ...C[ k ] ) ) bad( 'a gate in the air at point ' + k );
console.log( `${fails ? 'FAIL' : 'ok  '} Kopli vigursõit: ${T.len} m, ${T.gates.length} gates, ${hallIn} points in the hall, ${deckPts} on the deck, ${air} in the air` );
if ( process.argv[ 2 ] ) writeFileSync( process.argv[ 2 ], JSON.stringify( { path: C, gates: T.gates, gxz: T.gxz, pillars: COURSE.pillars, slalom: COURSE.slalom, kickers: COURSE.kickers,
	hall: [ h( - HALL.half, - HALL.hw ), h( HALL.half, - HALL.hw ), h( HALL.half, HALL.hw ), h( - HALL.half, HALL.hw ) ],
	deck: [ sh( SHIP.aft, - SHIP.hw ), sh( SHIP.fore, - SHIP.hw ), sh( SHIP.bow, 0 ), sh( SHIP.fore, SHIP.hw ), sh( SHIP.aft, SHIP.hw ) ],
	hull: [ sh( - 85, - 15 ), sh( 60, - 15 ), sh( 85, 0 ), sh( 60, 15 ), sh( - 85, 15 ) ] } ) );
process.exit( fails ? 1 : 0 );
