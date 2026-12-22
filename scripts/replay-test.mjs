// Replay (src/replay.js): the film keeps the last 25 s whatever the frame rate, starts again after a trip, gives the car back
// between samples, and a clip's link code goes to the place and back.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ReplayBuffer, replayState, replayRig, replayCamera, clipCode, clipPlace, frameSize, wheelRate, clipCut, REPLAY_SECS } from '../src/replay.js';

const car = ( x ) => ( { vpos: new THREE.Vector3( x, 1, 0 ), quat: new THREE.Quaternion(), steer: 0.1, rpm: 3000 + x, speed: 20, slide: 0, wheels: [ 0, 1, 2, 3 ].map( () => ( { len: 0.2, omega: 60 } ) ) } );
for ( const fps of [ 240, 60, 12 ] ) {

	const b = new ReplayBuffer(); let x = 0;
	for ( let i = 0; i < 45 * fps; i ++ ) { x += 20 / fps; b.record( 1 / fps, car( x ), 'rally', 1, i % 7 ? 0 : 0.5 ); }
	assert.ok( b.secs > REPLAY_SECS - 1.2 && b.secs <= REPLAY_SECS + 0.2, `${ fps } fps: ${ b.secs } s kept` );
	const st = b.at( b.t1 - 5, replayState() );
	assert.ok( Math.abs( st.pos.x - ( x - 100 ) ) < 1.5, `${ fps } fps: 5 s back is 100 m back (${ ( x - st.pos.x ).toFixed( 1 ) })` );
	assert.ok( Math.abs( st.vel.x - 20 ) < 0.5, 'speed from the samples' );
	assert.ok( Math.abs( st.omF - 60 ) < 0.5 && Math.abs( st.omR - 60 ) < 0.5, 'wheel speed kept (' + st.omF + ')' );
	assert.equal( b.at( b.t0 - 3, replayState() ).pos.x, b.at( b.t0, replayState() ).pos.x, 'before the film: its first frame' );
	// a trip: the car is somewhere else, the film starts again
	b.record( 1 / 10, car( x + 500 ), 'rally', 0, 0 ); b.record( 1 / 10, car( x + 501 ), 'rally', 0, 0 );
	assert.ok( b.secs < 1, 'a new film after a trip' );
	b.record( 1 / 10, car( x + 502 ), 'golf2', 0, 0 );
	assert.ok( b.n === 1, 'a new film in another car' );

}
for ( const [ x, z, yaw, c ] of [ [ 0, 0, 0, 0 ], [ - 5300, 1600, 1.2, 17 ], [ 13115, - 5424, - 2.9, 40 ], [ 2283, 12329, 3.1, 63 ] ] ) {

	const code = clipCode( x, z, yaw, c ), p = clipPlace( code );
	assert.ok( /^[0-9a-z]{1,8}$/.test( code ), code );
	assert.ok( Math.abs( p.x - x ) <= 2 && Math.abs( p.z - z ) <= 2 && p.car === c, `${ code }: ${ p.x }, ${ p.z }` );
	const d = Math.atan2( Math.sin( p.yaw - yaw ), Math.cos( p.yaw - yaw ) ); assert.ok( Math.abs( d ) <= Math.PI / 16 + 1e-6, 'heading' );

}
assert.equal( clipPlace( 'not a code!' ), null ); assert.equal( clipPlace( '' ), null ); assert.equal( clipPlace( 'zzzzzzzzz' ), null );
assert.deepEqual( frameSize( 'tall', 1920, 1080 ), [ 608, 1080 ] ); assert.deepEqual( frameSize( 'wide', 390, 844 ), [ 390, 219 ] ); assert.deepEqual( frameSize( 'full', 390, 844 ), [ 390, 844 ] );
// slow motion: the rim goes round slowly, never faster on screen than 30 rad/s
assert.equal( wheelRate( 150, 1 ), 150 ); assert.equal( wheelRate( 80, 0.25 ), 20 ); assert.equal( wheelRate( 200, 0.5 ), 30 ); assert.equal( wheelRate( - 200, 0.25 ), - 30 );
// the cut: an end stays in the film and half a second from the other; a key past the other end pushes that one out
const cut = ( e, t, p ) => { const c = clipCut( { a: 105, b: 112 }, e, t, 100, 120, p ); return [ c.a, c.b ]; };
assert.deepEqual( cut( 'a', 108 ), [ 108, 112 ] ); assert.deepEqual( cut( 'a', 90 ), [ 100, 112 ] ); assert.deepEqual( cut( 'a', 115 ), [ 111.5, 112 ] );
assert.deepEqual( cut( 'b', 130 ), [ 105, 120 ] ); assert.deepEqual( cut( 'b', 101 ), [ 105, 105.5 ] );
assert.deepEqual( cut( 'a', 115, true ), [ 115, 120 ] ); assert.deepEqual( cut( 'b', 102, true ), [ 100, 102 ] );
assert.deepEqual( cut( 'b', 105.2, true ), [ 105, 105.5 ] ); assert.deepEqual( cut( 'a', 120, true ), [ 119.5, 120 ] );
// the cameras: the spectator camera keeps its place at any speed and height (at 180 km/h it changed sides every frame), and
// every camera has the car in the picture
for ( const hz of [ 60, 240 ] ) for ( const kmh of [ 0, 80, 180, 300 ] ) for ( const air of [ 0, 14 ] ) for ( const blocked of [ false, true ] ) for ( const mode of [ 'tv', 'track', 'phone', 'side', 'chase', 'low' ] ) {

	const cam = new THREE.PerspectiveCamera( 46, 16 / 9, 0.3, 4000 ), R = replayRig(), v = kmh / 3.6, name = `${ mode } ${ hz } Hz ${ kmh } km/h ${ air } m up${ blocked ? ' blocked' : '' }`;
	const at = t => { const s = replayState(); s.pos.set( 500, 0.5 + air, 500 + v * t ); s.vel.set( 0, 0, v ); return s; }, ray = blocked ? () => ( { distance: 3 } ) : null;
	const step = ( t, dt ) => { const s = at( t ); replayCamera( cam, mode, s, () => 0, R, dt, false, ray, f => at( Math.min( 8, t + f ) ) ); return s; };
	let moves = 0; const was = new THREE.Vector3();
	for ( let i = 0; i < 8 * hz; i ++ ) {

		const s = step( i / hz, 1 / hz ); if ( i && was.distanceTo( cam.position ) > 0.01 ) moves ++; was.copy( cam.position );
		cam.updateMatrixWorld(); const c = s.pos.clone().project( cam ); assert.ok( Math.abs( c.x ) < 1 && Math.abs( c.y ) < 1 && c.z < 1, name + ': the car is in the picture' );

	}
	if ( ! [ 'tv', 'track', 'phone' ].includes( mode ) ) continue;
	assert.ok( moves <= 7, `${ name }: ${ moves } new places in 8 s` );
	// a film that stands: the camera stands
	step( 7.9, 1 ); was.copy( cam.position ); for ( let i = 0; i < 20; i ++ ) step( 7.9, 1 );
	assert.ok( was.distanceTo( cam.position ) < 0.01, name + ': stands with the film' );

}
// "Rajal": a long lens on a far car, wide as it goes by, long again behind it; "Telefon": the phone turns onto its side and films the car
for ( const wide of [ false, true ] ) {

	const cam = new THREE.PerspectiveCamera( 46, 16 / 9, 0.3, 4000 ), R = replayRig(), P = replayRig(), eye = cam.clone(), f = new THREE.Vector3(), fovs = []; P.hand.wide = wide;
	const at = t => { const s = replayState(); s.pos.set( 500, 0.5, 500 + 40 * t ); s.vel.set( 0, 0, 40 ); return s; };
	for ( let i = 0; i < 6 * 60; i ++ ) {

		const s = at( i / 60 ), film = q => at( i / 60 + q );
		replayCamera( cam, 'track', s, () => 0, R, 1 / 60, false, null, film ); if ( R.track.pos.z < 640 ) fovs.push( [ s.pos.z - R.track.pos.z, cam.fov ] );
		replayCamera( eye, 'phone', s, () => 0, P, 1 / 60, false, null, film );
		f.set( 0, 0, - 1 ).applyQuaternion( P.hand.quat ); const to = s.pos.clone().sub( P.hand.pos ).normalize(); assert.ok( f.dot( to ) > 0.9, 'the phone films the car' );
		const up = new THREE.Vector3( 0, 1, 0 ).applyQuaternion( P.hand.quat ).y; if ( i > 40 ) assert.ok( wide ? Math.abs( up ) < 0.25 : up > 0.9, 'held ' + ( wide ? 'on its side' : 'upright' ) );

	}
	const fov = z => fovs.reduce( ( a, b ) => Math.abs( b[ 0 ] - z ) < Math.abs( a[ 0 ] - z ) ? b : a )[ 1 ];
	assert.ok( fov( - 110 ) < 6 && fov( - 40 ) > fov( - 110 ) && fov( 0 ) > 25 && fov( 90 ) < 9, 'zoom: ' + [ - 110, - 40, 0, 90 ].map( z => fov( z ).toFixed( 1 ) ) );

}
console.log( 'replay: ok' );
