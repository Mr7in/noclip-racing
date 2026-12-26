// The motorcycles (src/moto.js): node scripts/moto-test.mjs [-v] [id]
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
await loadJolt(); Math.random = () => 0.5;
const VERB = process.argv.includes( '-v' ), only = process.argv.slice( 2 ).find( a => a[ 0 ] !== '-' ), sim = new JoltSim( null ), DT = 1 / 60, bad = [], deg = a => a * 180 / Math.PI;
const mkW = ( ground, surf = () => 1, trees = [] ) => ( { ground, height: ground, surface: surf, treesNear: ( x, z, r, o ) => { o.length = 0; for ( const t of trees ) if ( Math.hypot( t.x - x, t.z - z ) < r ) o.push( t ); return o; }, inBush: () => 0, closest: () => null,
	groundNormal: ( x, z, y, o ) => o.set( ground( x - 0.5, z ) - ground( x + 0.5, z ), 1, ground( x, z - 0.5 ) - ground( x, z + 0.5 ) ).normalize() } );
const flat = () => 0;
let id;
const mk = ( w, z = 0 ) => { const v = new Vehicle( w ); sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( DEFAULT_AID ); v.place( 0, z, 0 ); return v; };
const run = ( v, t, f ) => { for ( let s = 0; s < t; s += DT ) { const c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true }; if ( f && f( c, s ) === false ) return s; v.update( DT, c ); v.impact *= Math.exp( - DT * 6 ); v.events.length = 0; } return t; };
const ok = ( name, good, text ) => { if ( VERB || ! good ) console.log( `${good ? '  ok ' : 'FAIL '} ${id} ${name}: ${text}` ); if ( ! good ) bad.push( name ); };
for ( const s of CAR_SPECS ) {

	if ( ! s.moto || only && only !== s.id ) continue;
	id = s.id; let v, t;
	v = mk( mkW( flat ) ); run( v, 3 ); const y = v.pos.y; run( v, 2 );
	ok( 'stands', Math.abs( v.pos.y - y ) < 0.003 && v.vel.length() < 0.02 && Math.abs( v.moto.lean ) < 0.01, `y ${v.pos.y.toFixed( 3 )} lean ${deg( v.moto.lean ).toFixed( 1 )} v ${v.vel.length().toFixed( 3 )} h ${v.sim.fine.wh.map( w => w.h.toFixed( 3 ) )}` );
	v = mk( mkW( flat ) ); let up = 0; t = run( v, 20, c => { c.throttle = 1; up = Math.max( up, v.moto.lift ); return v.speed * 3.6 < 100; } ); run( v, 30, c => { c.throttle = 1; } ); const top = v.speed * 3.6, z0 = v.pos.z; let nose = 0; run( v, 15, c => { c.brake = 1; nose = Math.min( nose, v.moto.lift, Math.asin( 2 * ( v.quat.w * - v.quat.x + v.quat.y * v.quat.z ) ) ); return v.speed > 0.5; } );
	ok( 'straight', t < 6.5 && top > 120 && top < 165 && up < 0.6 && ! v.moto.fall, `0-100 ${t.toFixed( 1 )} s, top ${top.toFixed( 0 )} km/h, front up ${deg( up ).toFixed( 0 )} deg, stop ${( v.pos.z - z0 ).toFixed( 0 )} m, x ${v.pos.x.toFixed( 2 )}, nose ${deg( nose ).toFixed( 0 )} deg${v.moto.fall ? ' FELL ' + v.sim.wk.mt.why : ''}` );
	for ( const [ kmh, st, analog, surf ] of [ [ 12, 1, true, 1 ], [ 40, 0.5, true, 1 ], [ 40, 1, true, 1 ], [ 80, 1, true, 1 ], [ 120, 1, true, 1 ], [ 60, 1, false, 1 ], [ 40, 1, true, 3 ], [ 60, 1, true, 13 ], [ 50, 1, false, 8 ] ] ) {

		v = mk( mkW( flat, () => surf ) ); run( v, 25, c => { c.throttle = 1; return v.speed * 3.6 < kmh; } ); let g = 0, ln = 0, sl = 0, n = 0, fell = 0;
		run( v, 5, ( c, q ) => { c.throttle = v.speed * 3.6 < kmh ? 0.6 : 0; c.steer = st; c.analog = analog; fell = fell || v.moto.fall && v.sim.wk.mt.why; sl = Math.max( sl, Math.abs( v.slide ) ); if ( q > 2 ) { g += Math.abs( v.angVel.y * v.vel.length() ) / 9.81; ln += v.moto.lean; n ++; } } );
		g /= n; ln /= n;
		const back = run( v, 3, c => { c.throttle = 0.3; return Math.abs( v.moto.lean ) > 0.05; } );
		ok( `bend at ${kmh}, stick ${st}${analog ? '' : ' (keys)'}, ground ${surf}`, ! fell && ln > 0.03 && Math.abs( ln - Math.atan( g ) ) < ( sl > 0.3 ? 0.22 : 0.12 ) && back < 2, `${g.toFixed( 2 )} g, leans ${deg( ln ).toFixed( 0 )} deg (balance ${deg( Math.atan( g ) ).toFixed( 0 )}), ${( v.speed * 3.6 ).toFixed( 0 )} km/h, slide ${deg( sl ).toFixed( 0 )} deg, upright again after ${back.toFixed( 1 )} s${fell ? ', FELL ' + fell : ''}` );

	}
	v = mk( mkW( flat ) ); run( v, 9, c => { c.throttle = 1; return v.speed * 3.6 < 35; } ); let hi = 0, held = 0, fe = 0; run( v, 3, c => { c.throttle = 0.7; c.wheelie = true; hi = Math.max( hi, v.moto.lift ); if ( v.moto.lift > 0.3 ) held += DT; fe = fe || v.moto.fall; } ); run( v, 1.5, c => { c.throttle = 0.3; } );
	ok( 'wheelie', hi > 0.45 && hi < 1 && held > 1.5 && ! fe && ! v.moto.fall && v.moto.lift < 0.1, `up to ${deg( hi ).toFixed( 0 )} deg, over 17 deg for ${held.toFixed( 1 )} s, down again ${v.moto.lift.toFixed( 2 )}` );
	// full lock and full throttle on uneven ground, after a flick or the rear brake: the tail may hang out, it never throws him off (Martin, 26 Dec 2026)
	{ const bump = A => ( x, z ) => A * ( Math.sin( x * 1.7 ) + Math.sin( z * 2.3 + x * 0.6 ) + Math.sin( x * 0.31 - z * 0.43 ) * 3 ) / 3; let fell = 0, n = 0, most = 0; for ( const A of [ 0, 0.04, 0.1 ] ) for ( const surf of [ 1, 3, 8 ] ) for ( const kmh of [ 0, 25, 45, 70 ] ) for ( const how of [ 0, 1, 2 ] ) {
		v = mk( mkW( bump( A ), () => surf ) ); run( v, 12, c => { c.throttle = 1; return v.speed * 3.6 < kmh; } ); let last = 0, turns = 0, f = 0;
		run( v, 6, ( c, q ) => { c.throttle = 1; c.steer = how === 1 && q < 0.6 ? - 1 : 1; c.handbrake = how === 2 && q < 0.4; f = f || v.moto.fall; if ( Math.abs( v.slide ) > 0.35 && Math.sign( v.slide ) !== last ) { if ( last ) turns ++; last = Math.sign( v.slide ); } } ); n ++; if ( f ) fell ++; most = Math.max( most, turns ); }
	ok( 'full lock, full throttle', ! fell && most <= 2, `${n} runs, fell ${fell}, the tail swung over at most ${most} times` ); }
	// the brake is the front one, the handbrake the rear one; no reverse gear: he pushes it back with his feet
	{ const B = o => { v = mk( mkW( flat ) ); run( v, 12, c => { c.throttle = 1; return v.speed * 3.6 < 60; } ); const z = v.pos.z; let r = 0, f = 0; run( v, 15, c => { Object.assign( c, o ); r = Math.max( r, Math.abs( v.sim.wk.om[ 2 ] ) < 1 && v.speed > 4 ? 1 : 0 ); f = f || v.moto.fall; return v.speed > 0.4; } ); return [ v.pos.z - z, r, f ]; }, F = B( { brake: 1 } ), R = B( { handbrake: true } ), D = B( { brake: 1, handbrake: true } );
	ok( 'brakes from 60', F[ 0 ] < 28 && ! F[ 1 ] && R[ 0 ] > F[ 0 ] * 1.3 && R[ 0 ] < 75 && D[ 0 ] < F[ 0 ] + 1 && ! F[ 2 ] && ! R[ 2 ] && ! D[ 2 ], `front ${F[ 0 ].toFixed( 0 )} m, rear ${R[ 0 ].toFixed( 0 )} m (locks: ${R[ 1 ]}), both ${D[ 0 ].toFixed( 0 )} m` ); }
	v = mk( mkW( flat ) ); run( v, 1 ); { let rpm = 0, sp = 0; run( v, 5, c => { c.brake = 1; rpm = Math.max( rpm, v.rpm ); sp = Math.min( sp, v.speed ); } ); const z = v.pos.z, w = v.moto.walk; run( v, 2, c => { c.throttle = 0.6; } ); ok( 'pushed back with the feet', z < - 3 && z > - 8 && rpm < 2000 && sp > - 2 && w > 0.9 && v.gear >= 1 && v.speed > 2 && ! v.moto.fall, `${z.toFixed( 1 )} m in 5 s, at most ${( - sp * 3.6 ).toFixed( 1 )} km/h, ${rpm.toFixed( 0 )} rpm, then off at ${( v.speed * 3.6 ).toFixed( 0 )} km/h` ); }
	// the rider's weight (the left stick up and down): back = the front comes up as far as he pulls, ahead = it stays down; in the air it turns the bike
	{ const W = ( lean, steer = 0, thr = 0.7 ) => { v = mk( mkW( flat ) ); run( v, 9, c => { c.throttle = 1; c.lean = - 0.3; return v.speed * 3.6 < 35; } ); let a = 0, n = 0, f = 0; run( v, 2.5, ( c, q ) => { c.throttle = thr; c.lean = lean; c.steer = steer; f = f || v.moto.fall; if ( q > 1 ) { a += Math.max( 0, v.moto.lift ); n ++; } } ); run( v, 1.5, c => { c.throttle = 0.2; } ); return [ a / n, f || v.moto.fall, v.moto.lift ]; };
	const h = W( 0.6 ), b = W( 1 ), n = W( 0 ), fw = W( - 1, 0, 1 ), r = W( 1, 1 ), off = W( 1, 0, 0 );
	ok( 'weight back and ahead', h[ 0 ] > 0.15 && b[ 0 ] > h[ 0 ] + 0.12 && b[ 0 ] < 0.95 && n[ 0 ] < 0.1 && fw[ 0 ] < 0.03 && r[ 0 ] < 0.1 && off[ 0 ] < 0.1 && ! [ h, b, n, fw, r, off ].some( x => x[ 1 ] || x[ 2 ] > 0.1 ), `front up: stick 0 ${deg( n[ 0 ] ).toFixed( 0 )}, 0.6 ${deg( h[ 0 ] ).toFixed( 0 )}, 1 ${deg( b[ 0 ] ).toFixed( 0 )} deg; ahead at full throttle ${deg( fw[ 0 ] ).toFixed( 0 )}; back in a full bend ${deg( r[ 0 ] ).toFixed( 0 )}, with no throttle ${deg( off[ 0 ] ).toFixed( 0 )}` );
	const A = lean => { v = mk( mkW( ( x, z ) => z > 60 && z < 67 ? 1.6 * ( ( z - 60 ) / 7 ) ** 1.4 : z >= 67 && z < 67.5 ? 1.6 : 0, () => 3 ), 10 ); let p = 0, f = 0; run( v, 9, c => { c.throttle = v.speed * 3.6 < 60 ? 1 : 0.1; if ( v.moto.air > 0.05 ) c.lean = lean; if ( v.moto.air > 0.6 && ! p ) p = Math.asin( 2 * ( v.quat.w * - v.quat.x + v.quat.y * v.quat.z ) ); f = f || v.moto.fall; return v.pos.z < 110; } ); return [ p, f ]; }, u = A( 1 ), m = A( 0 ), d = A( - 1 );
	ok( 'weight in the air', u[ 0 ] > m[ 0 ] + 0.15 && d[ 0 ] < m[ 0 ] - 0.15 && ! m[ 1 ], `nose after 0.6 s: back ${deg( u[ 0 ] ).toFixed( 0 )}, middle ${deg( m[ 0 ] ).toFixed( 0 )}, ahead ${deg( d[ 0 ] ).toFixed( 0 )} deg; fell ${[ u, m, d ].map( x => x[ 1 ] || 0 )}` ); }
	v = mk( mkW( flat, () => 3 ) ); run( v, 9, c => { c.throttle = 1; return v.speed * 3.6 < 45; } ); let sd = 0, f2 = 0; run( v, 2.5, ( c, q ) => { c.steer = 1; c.handbrake = q < 0.5; c.throttle = q < 0.5 ? 0 : 0.8; sd = Math.max( sd, Math.abs( v.slide ) ); f2 = f2 || v.moto.fall; } );
	ok( 'rear brake slide on gravel', sd > 0.2 && sd < 0.95 && ! f2, `${deg( sd ).toFixed( 0 )} deg` );
	// a jump: a 1.2 m ramp, down on the level again
	{ const J = ( x, z ) => z > 60 && z < 67 ? 1.6 * ( ( z - 60 ) / 7 ) ** 1.4 : z >= 67 && z < 67.5 ? 1.6 : z >= 67.5 && z < 90 ? 0 : 0; for ( const kmh of [ 40, 60, 80 ] ) { v = mk( mkW( J, () => 3 ), kmh > 60 ? 10 : 25 ); let air = 0, top2 = 0, f = 0; run( v, 9, c => { c.throttle = v.speed * 3.6 < kmh ? 1 : 0.1; air = Math.max( air, v.moto.air ); top2 = Math.max( top2, v.pos.y ); f = f || v.moto.fall && v.sim.wk.mt.why; } ); ok( `jump at ${kmh}`, air > 0.4 && ! f, `${air.toFixed( 2 )} s in the air, ${top2.toFixed( 1 )} m up${f ? ', FELL ' + f : ''}` ); } }
	{ const log = H => ( x, z ) => z > 12 && z < 12.5 ? H * Math.sqrt( Math.max( 0, 1 - ( ( z - 12.25 ) / 0.25 ) ** 2 ) ) : 0; for ( const H of [ 0.15, 0.25 ] ) { v = mk( mkW( log( H ), () => 13 ) ); let f = 0; run( v, 10, c => { c.throttle = v.speed * 3.6 < 14 ? 0.7 : 0; f = f || v.moto.fall; return v.pos.z < 20; } ); ok( `log ${H} m`, v.pos.z >= 20 && ! f, `at ${v.pos.z.toFixed( 1 )} m${f ? ', FELL' : ''}` ); } }
	{ const hill = ( x, z ) => z > 15 ? ( z - 15 ) * Math.tan( 25 * Math.PI / 180 ) : 0; v = mk( mkW( hill, () => 8 ) ); let f = 0; run( v, 14, c => { c.throttle = 1; f = f || v.moto.fall; return v.pos.z < 50; } ); ok( 'sand hill 25 deg', v.pos.z >= 50 && ! f, `at ${v.pos.z.toFixed( 0 )} m` ); }
	// a big mistake: a tree at 45 km/h. Down, then up again by himself, and rides on
	v = mk( mkW( flat, () => 1, [ { x: 0, z: 40, y: 0, h: 12, r: 0.3, solid: true } ] ) ); let fell = 0; run( v, 9, c => { c.throttle = v.speed * 3.6 < 45 ? 1 : 0; if ( v.moto.fall ) fell = 1; return ! fell; } ); let low = 9; t = run( v, 6, () => { low = Math.min( low, v.pos.y ); return !! v.moto.fall; } ); run( v, 1 ); const y2 = v.pos.y; v.quat.setFromAxisAngle( v.vel.clone().set( 0, 1, 0 ), Math.PI ); run( v, 3, c => { c.throttle = 0.6; } );
	ok( 'fall and up again', fell && t < 5 && Math.abs( y2 - 0.72 ) < 0.1 && v.speed > 5, `up after ${t.toFixed( 1 )} s, lay at ${low.toFixed( 2 )} m, stands at ${y2.toFixed( 2 )}, rides on at ${( v.speed * 3.6 ).toFixed( 0 )} km/h` );
	{ v = mk( mkW( flat ) ); run( v, 5, c => { c.throttle = 0.5; } ); const a = performance.now(); run( v, 20, c => { c.throttle = 0.5; } ); console.log( `  ${id}: ${( ( performance.now() - a ) / 2400 * 1000 ).toFixed( 0 )} us a step` ); }

}
console.log( bad.length ? `MOTO: ${bad.length} failed` : 'moto: all good' );
process.exit( bad.length ? 1 : 0 );
