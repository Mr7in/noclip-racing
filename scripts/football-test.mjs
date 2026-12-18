// The ball's physics (src/ball.js) without the game: node scripts/football-test.mjs   (in `npm test`)
import * as THREE from 'three';
import { Ball, BALL_R, carBox } from '../src/ball.js';

let bad = 0;
const ok = ( c, m ) => { if ( ! c ) { bad ++; console.error( 'FAIL', m ); } };
const flat = { ground: () => 0 };
const run = ( b, env, cars, secs, each ) => { for ( let i = 0; i < secs * 60; i ++ ) { if ( each ) each( i / 60 ); b.step( 1 / 60, env, cars ); } };
const car = ( x, z, vx, vz ) => ( { id: 'c' + x, pos: new THREE.Vector3( x, 0.45, z ), quat: new THREE.Quaternion().setFromAxisAngle( new THREE.Vector3( 0, 1, 0 ), Math.atan2( vx, vz || 1e-9 ) ), vel: new THREE.Vector3( vx, 0, vz ), angVel: new THREE.Vector3(), box: carBox( { axle: [ 1.06, - 1.46 ], track: 0.753 } ) } );

// 1. dropped from 5 m it bounces lower each time and comes to rest on the ground
{ const b = new Ball(); b.reset( 0, 5 + BALL_R, 0 ); let top = 0, tops = []; let up = false;
	run( b, flat, null, 12, () => { if ( b.v.y > 0 ) { up = true; top = Math.max( top, b.p.y ); } else if ( up ) { tops.push( top ); top = 0; up = false; } } );
	ok( tops.length >= 3 && tops[ 0 ] < 5 + BALL_R && tops[ 1 ] < tops[ 0 ] && tops[ 2 ] < tops[ 1 ], 'bounces die down ' + tops.map( v => v.toFixed( 2 ) ) );
	ok( Math.abs( b.p.y - BALL_R ) < 0.03 && b.v.length() < 0.01, 'rests on the ground ' + b.p.y.toFixed( 3 ) ); }

// 2. a rolling ball stops, and does not sink or climb
{ const b = new Ball(); b.reset( 0, BALL_R, 0 ); b.v.set( 12, 0, 0 ); run( b, flat, null, 40 );
	ok( b.v.length() < 0.01 && b.p.x > 60 && b.p.x < 200, 'rolls ' + b.p.x.toFixed( 1 ) + ' m and stops' ); ok( Math.abs( b.p.y - BALL_R ) < 0.03, 'stays on the ground' ); }

// 3. a car at 20 m/s drives into a ball at rest: the ball leaves faster than the car and ahead of it, never inside it
{ const b = new Ball(); b.reset( 0, BALL_R, 6 ); const c = car( 0, 0, 0, 20 ); let inside = 0;
	run( b, flat, [ c ], 1.5, () => { c.pos.z += 20 / 60; const l = b.p.clone().sub( c.pos ); if ( Math.abs( l.x ) < c.box.hw - 0.05 && l.z > c.box.z0 && l.z < c.box.z1 && l.y < c.box.y1 ) inside ++; } );
	ok( b.touch === c.id, 'the car touched it' ); ok( inside === 0, 'never inside the car (' + inside + ')' ); ok( b.p.z > c.pos.z + 2, 'ahead of the car ' + ( b.p.z - c.pos.z ).toFixed( 1 ) ); }

// 4. a wall (the place's own shape) sends it back; a goal post too
{ const b = new Ball(); b.reset( 0, BALL_R, 0 ); b.v.set( 15, 0, 0 ); const n = new THREE.Vector3( - 1, 0, 0 );
	run( b, { ground: () => 0, shape: q => { if ( q.p.x > 10 - q.r ) q.bounce( n, 0.7, q.p.x - ( 10 - q.r ) ); } }, null, 2 );
	ok( b.v.x < 0 && b.p.x < 10 - BALL_R + 0.01, 'bounced off the wall' ); }
{ const b = new Ball(); b.reset( 0, BALL_R, 0 ); b.v.set( 10, 0, 0.3 ); run( b, { ground: () => 0, goals: [ { x: 5, z: 0, posts: [ [ 5, 0, 0, 5, 2.44, 0, 0.06 ] ] } ] }, null, 1.2 );
	ok( b.v.x < 0, 'bounced off the post' ); }

// 5. the state goes over the wire and back
{ const a = new Ball(), b = new Ball(); a.reset( 3, 4, 5 ); a.v.set( 1, 2, 3 ); run( a, flat, null, 0.5 ); b.apply( a.state() ); run( a, flat, null, 1 ); run( b, flat, null, 1 );
	ok( a.p.distanceTo( b.p ) < 1e-6, 'same state, same flight' ); ok( a.state().length === 13, 'state is 13 numbers' ); }

// 6. the live city's room: 64 cars round one ball. What a frame of it costs (Martin: the engine must take 64 players)
{ const b = new Ball(); b.reset( 0, BALL_R, 0 ); const cars = [];
	for ( let i = 0; i < 64; i ++ ) { const a = i / 64 * Math.PI * 2, r = 6 + ( i % 8 ) * 5; cars.push( car( Math.cos( a ) * r, Math.sin( a ) * r, - Math.cos( a ) * 14, - Math.sin( a ) * 14 ) ); }
	const t0 = performance.now(); let frames = 0;
	for ( let k = 0; k < 20; k ++ ) { for ( const c of cars ) { c.pos.x = ( Math.random() - 0.5 ) * 60; c.pos.z = ( Math.random() - 0.5 ) * 60; } run( b, flat, cars, 2 ); frames += 120; }
	const ms = ( performance.now() - t0 ) / frames;
	ok( isFinite( b.p.x + b.p.y + b.p.z ) && b.p.y > - 0.5, 'still a ball after 40 s among 64 cars' ); ok( ms < 0.5, '64 cars cost ' + ms.toFixed( 3 ) + ' ms a frame' );
	console.log( 'football: 64 cars round the ball', ms.toFixed( 4 ), 'ms a frame' ); }

if ( bad ) { console.error( bad + ' football test(s) failed' ); process.exit( 1 ); }
console.log( 'football ok' );
