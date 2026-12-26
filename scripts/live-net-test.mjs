// The live city's netcode without a browser: node scripts/live-net-test.mjs   (in `npm test`)
// A car is driven hard (slalom, full braking, a spin) on one made-up machine, its states cross a network with delay and
// jitter through the real room (worker/live.js), and another machine with a clock of its own draws it with src/live-net.js.
// Measured: how far the drawn car is from where it really is at that moment, and whether the drawn motion is smooth.
import { register } from 'node:module';
register( 'data:text/javascript,' + encodeURIComponent( `export async function resolve( s, c, n ) { if ( s === 'cloudflare:workers' ) return { url: 'data:text/javascript,export class DurableObject { constructor( ctx, env ) { this.ctx = ctx; this.env = env; } }', shortCircuit: true }; return n( s, c ); }` ) );
const { LiveRoom, lobbyOf, roomOf } = await import( '../worker/live.js' );
import { Quaternion, Vector3 } from 'three';
import { RoomClock, Remote, unwrap, sendHz } from '../src/live-net.js';

let bad = 0;
const ok = ( c, m ) => { if ( ! c ) { bad ++; console.error( 'FAIL', m ); } };
const UP = new Vector3( 0, 1, 0 );

// the true drive, 1 ms steps: 40 s at up to 33 m/s (120 km/h)
export function drive() {

	const D = []; let x = 0, z = 0, h = 0, v = 0, yaw = 0;
	for ( let i = 0; i < 40000; i ++ ) {

		const t = i / 1000, dt = 0.001;
		const a = t < 8 ? 5 : t < 20 ? 0 : t < 23 ? - 9 : t < 26 ? 0 : t < 32 ? 5 : 0; // off, cruise, full braking, wait, off again
		v = Math.max( 0, Math.min( 33, v + a * dt ) );
		const w = v < 1 ? 0 : t > 8 && t < 20 ? Math.min( 0.9, 9 / v ) * Math.sin( ( t - 8 ) * 1.6 ) : t > 32 ? 8 / v : 0; // slalom, then a steady bend
		const spin = t > 36 && t < 37 ? 3 : 0; // the nose comes round faster than the car's path
		h += w * dt; yaw += ( w + spin ) * dt;
		x += Math.sin( h ) * v * dt; z += Math.cos( h ) * v * dt;
		D.push( { x, z, yaw, w: w + spin, vx: Math.sin( h ) * v, vz: Math.cos( h ) * v, v } );

	}

	return D;

}

let seed = 7; const rnd = () => ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647;
const D = drive();

// one way of the wire: delay + jitter in ms, in order like TCP; every 60th packet is lost once and comes 80 ms late with all behind it
function wire( lat, jit ) { let last = 0, n = 0; return t => { let a = t + lat + rnd() * jit; if ( ++ n % 60 === 0 ) a += 80; last = Math.max( last, a ); return last; }; }

function run( { up, down, jit, hz, fps = 60 } ) {

	const off = { a: 123456.5, b: - 98765.25 }; // the two machines' own clocks against the room's
	const ca = new RoomClock(), cb = new RoomClock(), R = new Remote();
	const Q = []; const at = ( t, f ) => Q.push( { t, f } );
	const upW = wire( up, jit ), dnW = wire( down, jit ), pa = wire( up, jit ), pb = wire( down, jit );
	for ( let t = 0; t < 40000; t += t < 1000 ? 250 : 2000 ) for ( const [ c, o, w ] of [ [ ca, off.a, pa ], [ cb, off.b, pb ] ] ) { const s = t + o, r = w( t ), g = w( r ); at( g, () => c.pong( s, g + o, r ) ); }
	for ( let t = 1200; t < 39990; t += 1000 / hz ) at( t, () => {

		const d = D[ Math.floor( t ) ], raw = Math.round( ca.now( t + off.a ) ) % 65536, g = dnW( upW( t ) );
		at( g, () => { const T = cb.now( g + off.b ); R.push( { t: Math.min( T, unwrap( raw, T ) ), p: new Vector3( d.x, 0, d.z ), v: new Vector3( d.vx, 0, d.vz ), q: new Quaternion().setFromAxisAngle( UP, d.yaw ), w: d.w }, T, false ); } );

	} );
	const E = []; let prev = null, pv = null, jerk = 0;
	for ( let t = 2000; t < 39900; t += 1000 / fps ) at( t, () => {

		if ( ! R.pose( cb.now( t + off.b ), 1 / fps ) ) return;
		const d = D[ Math.floor( t ) ];
		E.push( { t, e: Math.hypot( R.p.x - d.x, R.p.z - d.z ), yaw: R.q.angleTo( new Quaternion().setFromAxisAngle( UP, d.yaw ) ) } );
		if ( prev ) { const v = [ ( R.p.x - prev[ 0 ] ) * fps, ( R.p.z - prev[ 1 ] ) * fps ]; if ( pv && t > 3000 ) jerk = Math.max( jerk, Math.hypot( v[ 0 ] - pv[ 0 ], v[ 1 ] - pv[ 1 ] ) / fps ); pv = v; }
		prev = [ R.p.x, R.p.z ];

	} );
	while ( Q.length ) { let m = 0; for ( let i = 1; i < Q.length; i ++ ) if ( Q[ i ].t < Q[ m ].t ) m = i; const q = Q[ m ]; Q[ m ] = Q[ Q.length - 1 ]; Q.pop(); q.f(); }
	const S = E.map( q => q.e ).sort( ( a, b ) => a - b );
	return { med: S[ S.length >> 1 ], p95: S[ Math.floor( S.length * 0.95 ) ], max: S.at( - 1 ), yaw: Math.max( ...E.map( q => q.yaw ) ), jump: jerk };

}

const show = ( n, r ) => console.log( `  ${ n.padEnd( 34 ) } off by ${ r.med.toFixed( 2 ) } m (half the time), ${ r.p95.toFixed( 2 ) } m (95 %), ${ r.max.toFixed( 2 ) } m (worst); biggest hop in a frame ${ ( r.jump * 100 ).toFixed( 1 ) } cm` );
const home = run( { up: 18, down: 18, jit: 8, hz: 20 } ); show( 'cable, room in Europe', home );
const phone = run( { up: 40, down: 40, jit: 30, hz: 20 } ); show( 'phone on 4G', phone );
const far = run( { up: 18, down: 18, jit: 8, hz: 5 } ); show( '300 m away, 5 a second', far );
ok( home.med < 0.1 && home.p95 < 0.3 && home.max < 1.5, 'at home the drawn car is where the car is' );
ok( phone.med < 0.35 && phone.p95 < 1 && phone.max < 3, 'on a phone within a metre' );
ok( home.jump < 0.1 && phone.jump < 0.2, 'no hops: ' + home.jump + ' ' + phone.jump );
ok( home.yaw < 0.4, 'the nose follows a spin: ' + home.yaw );

// a car that stops stays stopped; a lost connection does not send it off for good
{

	const R = new Remote(), s = ( t, v, z ) => ( { t, p: new Vector3( 0, 0, z ), v: new Vector3( 0, 0, v ), q: new Quaternion(), w: 0 } );
	R.push( s( 0, 20, 0 ), 50 ); R.pose( 50, 0.016 );
	R.push( s( 50, 19.4, 1 ), 100 );
	for ( let t = 100; t < 5000; t += 16 ) R.pose( t, 0.016 );
	ok( R.p.z > 5 && R.p.z < 12, 'silence: runs on half a second and stands: ' + R.p.z );
	const B = new Remote(); B.push( s( 0, 1.5, 0 ), 0 ); B.pose( 0, 0.016 ); B.push( s( 50, 1, 0.06 ), 50 ); B.pose( 50, 0.016 );
	const p = new Vector3(); B.run( 350, p ); ok( p.z > 0.06 && p.z < 0.3, 'braking never goes backwards: ' + p.z );
	const J = new Remote(); J.push( s( 0, 0, 0 ), 50 ); J.pose( 50, 0.016 ); J.push( s( 60, 0, 500 ), 100, true ); J.pose( 100, 0.016 ); ok( J.p.z === 500, 'a teleport does not glide' );

}

ok( unwrap( 5, 65530 ) === 65541 && unwrap( 65530, 65541 ) === 65530 && unwrap( 1000, 1798290914000 ) % 65536 === 1000, 'the stamp unwraps' );
ok( sendHz( 50, 1, 0 ) === 20 && sendHz( 50, 63, 0 ) === 6 && sendHz( 600, 0, 0 ) === 5 && sendHz( Infinity, 0, 0 ) === 0.2 && sendHz( 50, 1, 1 ) === 8 && sendHz( 50, 1, 0, true ) === 2, 'send rates' );

// ---------- the room: new states, old tabs, thinning, the clock, where it lives ----------
{

	const R = new LiveRoom( { getWebSockets: () => [], storage: {} }, { DB: { prepare: () => ( { bind: () => ( { first: async () => ( { id: ++ uid, username: 'u' + uid } ) } ) } ) }, LOBBY: { idFromName: () => 1, get: () => ( { report: async () => ( { level: 0 } ) } ) } } );
	R.name = 'r1'; let uid = 0;
	const state = ( x, f = 0 ) => { const v = new DataView( new ArrayBuffer( 34 ) ); v.setUint8( 0, 8 ); v.setUint8( 1, f ); v.setUint16( 2, 4242, true ); v.setFloat32( 4, x, true ); v.setInt16( 16, 15708, true ); v.setInt16( 18, 1000, true ); v.setInt16( 22, 2500, true ); v.setInt16( 30, 2500, true ); return v.buffer; };
	const join = async ( x, v ) => { const ws = { bin: [], shut: 0, send( m ) { if ( typeof m !== 'string' ) this.bin.push( m.buffer || m ); }, close() { this.shut = 1; }, serializeAttachment( a ) { this.at = a; } }; R.P.set( ws, { id: 0, x: NaN, z: NaN, t: 0, win: 0, winT: 0, dotsT: 0 } ); await R.webSocketMessage( ws, JSON.stringify( { t: 'hi', v, tok: 'x'.repeat( 30 ), car: 'rally', paint: 0 } ) ); await R.webSocketMessage( ws, state( x, 32 ) ); return ws; };
	const a = await join( 0, 2 ), b = await join( 10, 2 ), old = await join( 20 ), far = await join( 600, 2 ), away = await join( 5000, 2 );
	for ( const w of [ a, b, old, far, away ] ) w.bin.length = 0;
	const pl = R.P.get( a ); pl.gap = 50;
	for ( let i = 0; i < 40; i ++ ) { pl.gap = 50; await R.webSocketMessage( a, state( i * 0.1 ) ); }
	const of = ( w, t ) => w.bin.filter( m => new DataView( m ).getUint8( 0 ) === t );
	ok( of( b, 9 ).length === 40 && of( b, 9 )[ 0 ].byteLength === 36, 'close: every state' );
	ok( of( far, 9 ).length === 10, 'far: every fourth, ' + of( far, 9 ).length );
	ok( of( away, 9 ).length === 0, 'past 800 m: none' );
	const v = new DataView( of( b, 9 )[ 5 ] ), o = new DataView( of( old, 2 )[ 5 ] );
	ok( v.getUint16( 4, true ) === 4242 && v.getInt16( 18, true ) === 15708 && v.getInt16( 24, true ) === 2500 && Math.abs( v.getFloat32( 6, true ) - 0.5 ) < 1e-5, 'the layout is shifted by two' );
	ok( of( old, 2 ).length === 40 && o.byteLength === 26 && o.getInt16( 18, true ) === 15708 && o.getInt8( 20 ) === 10 && o.getInt16( 22, true ) === 2500, 'an old tab gets the old packet' );
	const p = new DataView( new ArrayBuffer( 9 ) ); p.setUint8( 0, 6 ); p.setFloat64( 1, 777.25, true ); await R.webSocketMessage( a, p.buffer );
	const q = new DataView( of( a, 7 )[ 0 ] ); ok( q.getFloat64( 1, true ) === 777.25 && Math.abs( q.getFloat64( 9, true ) - Date.now() ) < 1000, 'the clock answers' );
	ok( a.at.v2 && ! old.at.v2, 'the version outlives a sleep' );
	for ( let i = 0; i < 160; i ++ ) await R.webSocketMessage( a, state( i * 0.1 ) ); ok( ! a.shut, '20 a second is no flood' );
	for ( let i = 0; i < 200; i ++ ) await R.webSocketMessage( a, state( 0 ) ); ok( a.shut, 'a flood is' );
	const seen = []; const ns = { idFromName: n => n, get: ( n, h ) => seen.push( [ n, h && h.locationHint ] ) };
	lobbyOf( { LOBBY: ns } ); roomOf( { ROOM: ns }, 'r1' );
	ok( JSON.stringify( seen ) === '[["eu-lobby","eeur"],["eu-r1","eeur"]]', 'the objects live in Europe' );

	// 64 in one heap at the crowd's rate: what a second costs the room's one thread (the sockets themselves not counted)
	const C = new LiveRoom( { getWebSockets: () => [], storage: {} }, { LOBBY: ns } ); C.name = 'r2'; C.report = () => {};
	const W = []; for ( let i = 0; i < 64; i ++ ) { const ws = { send() {}, close() {} }; W.push( ws ); C.P.set( ws, { id: i + 1, vis: true, v2: true, x: i, y: 0, z: 0, t: Date.now(), win: - 1e6, winT: Date.now(), dotsT: Date.now() } ); }
	const t0 = performance.now(); for ( let k = 0; k < 6; k ++ ) for ( const w of W ) await C.webSocketMessage( w, state( 1 ) );
	console.log( `  64 cars in one heap: ${ ( performance.now() - t0 ).toFixed( 1 ) } ms of the room's thread a second, sockets not counted` );

}

console.log( bad ? `live-net: ${ bad } failed` : 'live-net: ok' );
process.exit( bad ? 1 : 0 );
