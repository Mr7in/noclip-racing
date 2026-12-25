// Boonusklass (src/boonus.js): clean driving climbs, crashes and the wrong side fall, neutral areas only end the streak
import { Boonus, CLASSES, PREMIUM, classOf, classAt, boardV, rateOfV, weekId } from '../src/boonus.js';
globalThis.performance ??= { now: () => Date.now() };
let now = 0; performance.now = () => now;
const mem = {}, store = { get: ( k, d ) => k in mem ? mem[ k ] : d, set: ( k, v ) => { mem[ k ] = JSON.parse( JSON.stringify( v ) ); } };
const fail = m => { console.error( 'boonus-test: ' + m ); process.exit( 1 ); };
const drive = ( B, km, lane, extra = {} ) => { const dt = 0.05, sp = 20; for ( let m = 0; m < km * 1000; m += sp * dt ) { now += dt * 1000; B.update( { dt, speed: sp, ground: true, lane, neutral: false, race: false, district: 3, ...extra } ); } };
const ok = { on: true, wrong: false, off: false };
const B = new Boonus( store );
if ( B.cls !== 3 ) fail( 'a new driver starts at B0' );
drive( B, 60, ok );
if ( B.cls !== CLASSES.length - 1 ) fail( '60 clean km should reach B10, got ' + CLASSES[ B.cls ] + ' level ' + B.level.toFixed( 1 ) );
if ( B.mult() !== 3 ) fail( 'a 60 km streak is the 3x multiplier' );
// a crash every 300 m for 20 km
const C = new Boonus( { get: () => null, set() {} } );
for ( let i = 0; i < 70; i ++ ) { drive( C, 0.3, ok ); C.hit( 'metal', 0.8, false, 3 ); }
if ( C.cls > 3 ) fail( 'a post every 300 m must not be above B0, got ' + CLASSES[ C.cls ] );
// M3 must be earned (Martin, 25 Dec 2026): three hard crashes in the first 5 km, or a post every km for good, are not it
const H = new Boonus( { get: () => null, set() {} } );
for ( let i = 0; i < 3; i ++ ) { drive( H, 1.5, ok ); H.hit( 'metal', 1, false, 3 ); }
if ( H.cls < 1 ) fail( 'three posts in the first km give M3' );
const T = new Boonus( { get: () => null, set() {} } );
for ( let i = 0; i < 60; i ++ ) { drive( T, 1, ok ); T.hit( 'metal', 0.8, false, 3 ); }
if ( T.cls < 2 || T.cls > 4 ) fail( 'a post every km should settle round M1..B1, got ' + CLASSES[ T.cls ] );
const X = new Boonus( { get: () => null, set() {} } );
for ( let i = 0; i < 12; i ++ ) { drive( X, 0.1, ok ); X.hit( 'wall', 1, false, 3 ); }
if ( X.cls !== 0 ) fail( 'a dozen buildings in a row is M3, got ' + CLASSES[ X.cls ] );
{ const l0 = X.level; drive( X, 20, ok ); if ( X.level <= l0 || X.cls < 3 ) fail( '20 clean km lead out of M3, got ' + CLASSES[ X.cls ] ); }
if ( classAt( 17.6, 3 ) !== 3 || classAt( 17, 3 ) !== 2 ) fail( 'a class border must not flicker' );
// a save from before the scale keeps its class
{ const O = new Boonus( { get: () => ( { win: Array( 50 ).fill( 9.5 ), cm: 0, cv: 0 } ), set() {} } ); if ( CLASSES[ O.cls ] !== 'B6' && CLASSES[ O.cls ] !== CLASSES[ classOf( 9.5 ) ] ) fail( 'old save became ' + CLASSES[ O.cls ] ); }
// the wrong side all the way
const W = new Boonus( { get: () => null, set() {} } );
drive( W, 20, { on: true, wrong: true, off: false } );
if ( W.cls !== 0 ) fail( 'the wrong side for 20 km is M3, got ' + CLASSES[ W.cls ] );
// in a race the wrong side does not count (no lanes on a circuit)
const R = new Boonus( { get: () => null, set() {} } );
drive( R, 10, { on: true, wrong: true, off: false }, { race: true } );
if ( R.cls < 4 ) fail( 'a race ignores the lane side, got ' + CLASSES[ R.cls ] );
// neutral: no points, but a hit ends the streak
const N = new Boonus( { get: () => null, set() {} } );
drive( N, 3, ok ); const s0 = N.streak; now += 1000; N.hit( 'wall', 1, true, 3 );
if ( ! ( s0 > 2900 ) || N.streak !== 0 || N.level < 25 ) fail( 'a neutral hit ends the streak and costs nothing' );
// board value round trip and premiums
for ( const r of [ - 20, 0, 7.3, 14 ] ) if ( Math.abs( rateOfV( boardV( r ) ) - r ) > 0.051 ) fail( 'board value ' + r );
if ( PREMIUM[ CLASSES.indexOf( 'B7' ) ] !== 13 || PREMIUM.length !== CLASSES.length ) fail( 'premium table' );
if ( ! /^20\d{4}$/.test( weekId() ) ) fail( 'week id ' + weekId() );
// saved and read back
B.save(); const B2 = new Boonus( store );
if ( B2.cls !== B.cls || Math.abs( B2.level - B.level ) > 0.01 || Math.round( B2.best ) !== Math.round( B.best ) ) fail( 'state is not kept' );
console.log( `boonus-test ok: clean ${CLASSES[ B.cls ]} (${B.level.toFixed( 0 )}), post every 300 m ${CLASSES[ C.cls ]} (${C.level.toFixed( 1 )}), every km ${CLASSES[ T.cls ]} (${T.level.toFixed( 1 )}), three crashes ${CLASSES[ H.cls ]} (${H.level.toFixed( 1 )}), wrong side ${CLASSES[ W.cls ]}` );
