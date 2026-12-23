// The drone's flight without a browser (src/drone-core.js): range, ceiling, walls, battery, follow, the way home, the photo test.
//   node scripts/drone-test.mjs        (in npm test)
import * as C from '../src/drone-core.js';

let bad = 0;
const ok = ( c, what ) => { if ( ! c ) { bad ++; console.log( 'FAIL', what ); } };
const car0 = () => ( { x: 0, y: 10, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0 } );
const flat = car => ( { car, ground: () => 9.4, ray: null } );
const IN = o => Object.assign( { fwd: 0, right: 0, up: 0, yaw: 0, pitch: 0, boost: false, zoom: 0 }, o );
const run = ( s, env, inp, secs, each ) => { for ( let t = 0; t < secs; t += 1 / 60 ) { C.step( s, 1 / 60, inp, env ); if ( each && each( t ) === false ) break; } };

// up from the roof, forward: yaw 0 flies along +z, a right stick goes to -x
{ const car = car0(), env = flat( car ), s = C.makeState();
	ok( C.launch( s, car, false ) && s.mode === 'pilot', 'launch by hand' );
	run( s, env, IN( { fwd: 1 } ), 3 );
	ok( s.z > 30 && Math.abs( s.x ) < 0.5, 'forward is +z at yaw 0: ' + s.z.toFixed( 1 ) );
	ok( Math.abs( s.speed - C.V_MAX ) < 0.6, 'top speed by hand ' + s.speed.toFixed( 1 ) );
	run( s, env, IN( { right: 1 } ), 3 );
	ok( s.x < - 20, 'right is -x at yaw 0: ' + s.x.toFixed( 1 ) ); }

// the range holds it, the ceiling holds it
{ const car = car0(), env = flat( car ), s = C.makeState(); C.launch( s, car, false );
	let weak = false;
	let past = 0, full = 0, home = - 1;
	run( s, env, IN( { fwd: 1, boost: true } ), 30, t => { if ( s.ev.includes( 'weak' ) ) weak = true; if ( s.mode === 'pilot' ) { past = Math.max( past, s.dist ); full = Math.max( full, C.noise( s ) ); } if ( s.ev.includes( 'home:sig' ) ) { home = t; return false; } s.ev.length = 0; } );
	ok( past > C.RANGE && past <= C.RANGE * C.PAST + 0.01, 'a little past the range and no further: ' + past.toFixed( 1 ) );
	ok( weak && full === 1, 'weak signal told, nothing but static at the range: ' + full );
	ok( home > 0, 'left out there it turns home by itself' );
	const sb = C.makeState(); C.launch( sb, car, false ); let backAt = - 1;
	run( sb, env, IN( { fwd: 1, boost: true } ), 30, () => sb.dist < C.RANGE + 5 ); run( sb, env, IN( { fwd: - 1, boost: true } ), 6, () => { if ( sb.mode !== 'pilot' ) backAt = 1; } );
	ok( backAt < 0 && C.noise( sb ) < 0.3, 'turned back in time the picture returns: ' + C.noise( sb ).toFixed( 2 ) );
	const s2 = C.makeState(); C.launch( s2, car, false );
	run( s2, env, IN( { up: 1 } ), 30 );
	ok( Math.abs( s2.alt - C.CEIL ) < 0.01, 'ceiling ' + s2.alt.toFixed( 1 ) );
	run( s2, env, IN( { up: - 1 } ), 30 );
	ok( Math.abs( s2.alt - C.FLOOR ) < 0.01, 'floor ' + s2.alt.toFixed( 2 ) ); }

// a wall 20 m ahead: it stops short of it
{ const car = car0(), env = flat( car ), s = C.makeState(); C.launch( s, car, false );
	env.ray = ( ox, oy, oz, dx, dy, dz, far ) => { if ( dz <= 0 ) return null; const d = ( 20 - oz ) / dz; return d >= 0 && d <= far ? d : null; };
	let bump = false;
	run( s, env, IN( { fwd: 1, boost: true } ), 6, () => { if ( s.ev.includes( 'bump' ) ) bump = true; s.ev.length = 0; } );
	ok( s.z < 20 && s.z > 18.5, 'stops at the wall: ' + s.z.toFixed( 2 ) );
	ok( bump, 'the knock is told' ); }

// the battery: a hover lasts BATT_SECS, the warning comes at a fifth, empty calls it home and it lands and charges
{ const car = car0(), env = flat( car ), s = C.makeState(); C.launch( s, car, false );
	let low = - 1, home = - 1, dock = - 1;
	run( s, env, IN( { up: 0.2 } ), 2 ); // clear of the roof
	run( s, env, IN(), C.BATT_SECS + 30, t => { if ( low < 0 && s.ev.includes( 'low' ) ) low = t; if ( home < 0 && s.ev.includes( 'home:batt' ) ) home = t; if ( s.ev.includes( 'dock' ) ) { dock = t; return false; } s.ev.length = 0; } );
	ok( low > C.BATT_SECS * 0.7 && low < C.BATT_SECS * 0.82, 'low battery at ' + low.toFixed( 0 ) + ' s' );
	ok( home > C.BATT_SECS * 0.9 && home < C.BATT_SECS * 1.02, 'empty at ' + home.toFixed( 0 ) + ' s' );
	ok( dock > home && dock < home + 14 && s.mode === 'dock', 'home and down' );
	ok( ! C.canLaunch( s ), 'no take-off on an empty battery' );
	run( s, env, IN(), C.CHARGE_SECS * C.BATT_START + 1 );
	ok( C.canLaunch( s ), 'charged enough after ' + ( C.CHARGE_SECS * C.BATT_START ).toFixed( 0 ) + ' s' );
	run( s, env, IN(), C.CHARGE_SECS );
	ok( s.batt === 1, 'full again' ); }

// flat out the battery goes faster
{ const car = car0(), env = flat( car ), s = C.makeState(); C.launch( s, car, false );
	let n = 0; for ( ; s.mode === 'pilot' && n < 60 * 400; n ++ ) { C.step( s, 1 / 60, IN( { fwd: 1, yaw: 0.02 } ), env ); } // in circles, inside the range
	ok( n / 60 < C.BATT_SECS * 0.75 && n / 60 > C.BATT_SECS * 0.5, 'flown flat out it lasts ' + ( n / 60 ).toFixed( 0 ) + ' s' ); }

// follow: launched from a moving car it stays with it round a bend at 110 km/h; it is behind the car
{ const car = car0(), env = flat( car ), s = C.makeState();
	car.vz = 30;
	ok( C.launch( s, car, true ) && s.mode === 'follow', 'launch from a moving car follows' );
	let worst = 0, a = 0;
	for ( let t = 0; t < 25; t += 1 / 60 ) { a += t > 5 ? 0.15 / 60 : 0; car.vx = Math.sin( a ) * 30; car.vz = Math.cos( a ) * 30; car.yaw = a; car.x += car.vx / 60; car.z += car.vz / 60; C.step( s, 1 / 60, IN(), env ); if ( t > 3 ) worst = Math.max( worst, Math.abs( s.dist - s.fd ) ); }
	ok( worst < 6 && s.mode === 'follow', 'keeps its distance at 108 km/h, off by at most ' + worst.toFixed( 1 ) + ' m' );
	const back = ( s.x - car.x ) * Math.sin( a ) + ( s.z - car.z ) * Math.cos( a );
	ok( back < - 5, 'it flies behind the car: ' + back.toFixed( 1 ) );
	const d = C.aim( s ); ok( d[ 0 ] * ( car.x - s.x ) + d[ 2 ] * ( car.z - s.z ) > 0 && d[ 1 ] < 0, 'it looks down at the car' );
	// orbit to the car's left side and higher
	C.orbit( s, Math.PI / 2, 0.3, 1.5 );
	for ( let t = 0; t < 6; t += 1 / 60 ) { car.x += car.vx / 60; car.z += car.vz / 60; C.step( s, 1 / 60, IN(), env ); }
	ok( Math.abs( s.dist - s.fd ) < 3, 'orbit keeps the new distance ' + s.fd.toFixed( 1 ) );
	// the car stops: the drone can be taken in hand and given back
	car.vx = car.vz = 0;
	for ( let t = 0; t < 4; t += 1 / 60 ) C.step( s, 1 / 60, IN(), env );
	ok( C.pilot( s ) && s.mode === 'pilot', 'into the hand' );
	const d2 = C.aim( s ); ok( d2[ 0 ] * ( car.x - s.x ) + d2[ 2 ] * ( car.z - s.z ) > 0, 'still looking at the car' );
	ok( C.follow( s, car ) && Math.abs( s.fd - s.dist ) < 1.5, 'back to follow where it was' ); }

// a car too fast for it (290 km/h): the signal goes and it comes home, which it reaches
{ const car = car0(), env = flat( car ), s = C.makeState();
	car.vz = 80; C.launch( s, car, true );
	let lost = - 1, dock = - 1;
	for ( let t = 0; t < 60; t += 1 / 60 ) { car.z += car.vz / 60; C.step( s, 1 / 60, IN(), env ); if ( lost < 0 && s.ev.includes( 'home:sig' ) ) lost = t; if ( s.ev.includes( 'dock' ) ) { dock = t; break; } s.ev.length = 0; }
	ok( lost > 3 && lost < 20, 'signal lost behind a 290 km/h car after ' + lost.toFixed( 1 ) + ' s' );
	ok( dock > lost && dock < lost + 32, 'and it is back on the roof ' + ( dock - lost ).toFixed( 1 ) + ' s later' ); }

// recall by hand, and the instant dock
{ const car = car0(), env = flat( car ), s = C.makeState(); C.launch( s, car, false );
	run( s, env, IN( { fwd: 1, up: 0.5 } ), 5 );
	ok( C.recall( s ) && s.mode === 'home', 'recall' ); let v = 0;
	// it comes home like a real one: it does not touch the roof faster than half a metre a second, straight from above, and rests before it goes
	let touch = null, down = 0, side = 0;
	run( s, env, IN(), 40, () => { if ( s.land === 'down' ) { down += 1 / 60; side = Math.max( side, Math.hypot( s.x, s.z ) ); } if ( ! touch && s.land === 'rest' ) touch = { v, y: s.y }; else if ( s.land === 'down' ) v = s.vy; return s.mode !== 'dock'; } );
	ok( s.mode === 'dock', 'home after a recall' );
	ok( touch && touch.v < 0 && touch.v > - 0.6, 'a soft touch: ' + ( touch && touch.v.toFixed( 2 ) ) + ' m/s' );
	ok( down > 2 && down < 6 && side < 0.6, 'straight down for ' + down.toFixed( 1 ) + ' s, ' + side.toFixed( 2 ) + ' m off the middle' );
	// and on to a car that drives off meanwhile
	{ const c2 = car0(), e2 = flat( c2 ), q = C.makeState(); c2.vz = 14; C.launch( q, c2, true ); for ( let t = 0; t < 5; t += 1 / 60 ) { c2.z += 14 / 60; C.step( q, 1 / 60, IN(), e2 ); } C.recall( q ); let secs = 0, off = 0; for ( ; q.mode !== 'dock' && secs < 60; secs += 1 / 60 ) { c2.z += 14 / 60; C.step( q, 1 / 60, IN(), e2 ); if ( q.land === 'down' ) off = Math.max( off, Math.hypot( q.x - c2.x, q.z - c2.z ) ); }
		ok( secs < 14 && off < 0.6, 'on a car at 50 km/h: ' + secs.toFixed( 1 ) + ' s, ' + off.toFixed( 2 ) + ' m off' ); }
	// the motors: up, down and forward all work them harder than a hover
	{ const rpm = i => { const q = C.makeState(); C.launch( q, car, false ); q.y += 30; run( q, env, IN( i ), 1 ); return q.rpm; }, h = rpm( {} ); ok( rpm( { up: 1 } ) > h + 0.4 && rpm( { up: - 1 } ) > h + 0.2 && rpm( { fwd: 1 } ) > h + 0.15 && rpm( { fwd: 1, boost: true } ) > h + 0.35, 'motors: ' + [ h, rpm( { up: 1 } ), rpm( { up: - 1 } ), rpm( { fwd: 1 } ) ].map( v => v.toFixed( 2 ) ).join() ); }
	C.launch( s, car, false ); ok( C.dock( s ) && ! C.flying( s ), 'dock at once' ); }

// the photo test: Raekoda from 150 m straight ahead is the subject; off to the side, behind, far away or filling the frame it is not
{ const T = C.TARGET_BY.get( 'raekoda' ), ty = 30;
	const cam = ( x, y, z, yaw, pitch, fov = 60 ) => { const c = Math.cos( pitch ); return { x, y, z, dir: [ Math.sin( yaw ) * c, Math.sin( pitch ), Math.cos( yaw ) * c ], fov, aspect: 16 / 9 }; };
	ok( C.inFrame( cam( T.x, 40, T.z - 150, 0, - 0.06 ), T, ty ), 'in the middle of the frame' );
	ok( ! C.inFrame( cam( T.x, 40, T.z - 150, 0.75, - 0.06 ), T, ty ), 'out at the side' );
	ok( ! C.inFrame( cam( T.x, 40, T.z - 150, Math.PI, 0 ), T, ty ), 'behind the camera' );
	ok( ! C.inFrame( cam( T.x, 40, T.z - 470, 0, 0 ), T, ty ), 'too small from 470 m' );
	ok( C.inFrame( cam( T.x, 40, T.z - 470, 0, 0, 24 ), T, ty ), 'zoomed in from 470 m' );
	ok( ! C.inFrame( cam( T.x, 40, T.z - 600, 0, 0, 24 ), T, ty ), 'too far' );
	ok( ! C.inFrame( cam( T.x, 30, T.z - 10, 0, 0 ), T, ty ), 'standing in it' );
	ok( C.inFrame( cam( T.x, 150, T.z - 60, 0, - 1.1 ), T, ty ), 'from above' );
	ok( new Set( C.TARGETS.map( q => q.id ) ).size === C.TARGETS.length && C.TARGETS.every( q => q.name && q.r > 0 && q.h > 0 ), 'targets are whole' ); }

if ( bad ) { console.log( bad + ' drone checks failed' ); process.exit( 1 ); }
console.log( 'drone: flight, battery, range, follow and the photo test hold' );
