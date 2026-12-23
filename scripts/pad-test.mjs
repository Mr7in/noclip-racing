// The pad's steering feel, a wheel's pedals and the H-pattern lever (23 Dec 2026). node scripts/pad-test.mjs (exits 1 on a miss)
import { readFileSync } from 'node:fs';
let pads = [];
Object.defineProperty( globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true } );
globalThis.document = { cookie: '' }; globalThis.location = { protocol: 'https:' };
const db = {}, store = { get: ( k, d ) => k in db ? db[ k ] : d, set: ( k, v ) => { db[ k ] = v; } };
const C = await import( '../src/controls.js' );
C.initControls( { store } );
let fail = 0;
const check = ( ok, msg ) => { console.log( ( ok ? '  ok   ' : '  FAIL ' ) + msg ); if ( ! ok ) fail ++; };
const near = ( a, b, e = 0.01 ) => Math.abs( a - b ) < e;
const DT = 1 / 60;
const hold = ( ax, s, kmh = 0, free = 0 ) => { let v = 0; for ( let t = 0; t < s; t += DT ) v = C.padSteerStep( ax, DT, kmh, free ); return v; };
// what the stick gave before this change (dead zone 0.12, cubic share 0.45)
const old = ax => { const x = ( Math.abs( ax ) - 0.12 ) / 0.88; return - Math.sign( ax ) * ( 0.55 * x + 0.45 * x ** 3 ); };

for ( const p of [ 'sharp', 'mid', 'dull' ] ) {

	C.setTunes( C.STEER_PRESETS[ p ] ); C.padSteerReset();
	check( near( hold( 1, 2 ), - 1 ), `${p}: a full stick gives full lock at low speed` );
	C.padSteerReset(); check( near( hold( - 1, 2, 160, 1 ), 1 ), `${p}: full lock in a slide at 160 km/h` );
	let was = 0, mono = true; for ( let a = 0; a <= 1; a += 0.01 ) { const v = - C.padSteer( a ); if ( v < was - 1e-9 ) mono = false; was = v; } check( mono, `${p}: more stick is never less steering` );

}
C.setTunes( C.STEER_PRESETS.sharp ); C.padSteerReset();
check( near( C.padSteerStep( 0.5, DT, 160, 0 ), old( 0.5 ), 1e-6 ), 'sharp = the feel before 23 Dec 2026, at once and at any speed' );
C.setTunes( C.STEER_PRESETS.mid ); C.padSteerReset();
const flick = C.padSteerStep( 1, DT, 0, 0 ), half = hold( 0.5, 2, 0 ), fast = hold( 0.5, 2, 140 );
check( Math.abs( flick ) < 0.3, `default: a full flick gives ${( - flick * 100 ).toFixed( 0 )} % lock in the first frame (was 100 %)` );
check( Math.abs( half ) < 0.75 * Math.abs( old( 0.5 ) ), `default: half stick ${( - half * 100 ).toFixed( 0 )} % (was ${( - old( 0.5 ) * 100 ).toFixed( 0 )} %), at 140 km/h ${( - fast * 100 ).toFixed( 0 )} %` );
hold( 1, 2 ); check( hold( 0, 0.4 ) === 0, 'let go: exactly straight within 0.4 s' );
C.setTune( 'sSen', 0.5 ); C.apply( C.diff() ); check( C.tuneOf( 'sSen' ) === 0.5, 'the sensitivity is kept in the saved diff' );

// a wheel given as an Xbox controller: the pedals are its triggers
const B = Array.from( { length: 17 }, () => ( { value: 0, pressed: false } ) );
const g = { id: 'G920 (XInput STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: [ 0, 0, 0, 0 ], buttons: B };
pads = [ g ];
check( C.axesOf( g ).some( ( [ a ] ) => a === 107 ), 'the calibration sees the triggers of a standard-mapped wheel' );
const d = C.devKey( g );
C.setWheelAxes( { steer: { d, a: 0, c: 0, lo: - 1, hi: 1 }, gas: { d, a: 107, r: 0, f: 1 }, brake: { d, a: 106, r: 0, f: 1 }, clutch: null, hand: null } );
B[ 7 ] = { value: 1, pressed: true }; g.axes[ 0 ] = 0.3;
let r = C.wheelRead();
check( near( r.gas, 1 ) && r.brake === 0 && near( r.steer, - 0.5 ), `wheel 135 deg right of 270: steer ${r.steer.toFixed( 2 )}, gas ${r.gas.toFixed( 2 )}` );
check( r.lever === null, 'no lever bound: the gearbox is left alone' );
C.setWheel( 'wCv', 1 ); check( near( C.wheelRead().steer, - 0.125 ), 'centre softness works on the wheel' ); C.setWheel( 'wCv', 0 );
B[ 6 ] = { value: 0.6, pressed: true }; C.setWheel( 'bMax', 0.6 ); check( near( C.wheelRead().brake, 1 ), 'full brake at 60 % of the pedal' );
C.bindWheel( 'g2', { d, i: 12 } ); C.bindWheel( 'gR', { d, i: 13 } );
check( C.wheelRead().lever === 0, 'lever between the gates: neutral' );
B[ 12 ] = { value: 1, pressed: true }; check( C.wheelRead().lever === 2, 'lever in second' );
B[ 12 ] = { value: 0, pressed: false }; B[ 13 ] = { value: 1, pressed: true }; check( C.wheelRead().lever === - 1, 'lever in reverse' );

// every string of the page has its English
const en = readFileSync( new URL( '../src/i18n.js', import.meta.url ), 'utf8' ), ui = readFileSync( new URL( '../src/ctlui.js', import.meta.url ), 'utf8' );
const miss = [ ...ui.matchAll( /t\( '([^']+)' \)/g ), ...ui.matchAll( /\[ '[a-zA-Z]+', '([^']+)', /g ) ].map( m => m[ 1 ] ).filter( s => /^[A-ZÕÄÖÜ]/.test( s ) && ! en.includes( `'${s}':` ) );
check( ! miss.length, 'English for the controller page' + ( miss.length ? ': missing ' + miss.join( ' | ' ) : '' ) );
process.exit( fail ? 1 : 0 );
