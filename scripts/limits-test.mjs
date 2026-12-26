// The speed limits (public/limits.bin, src/speed-limits.js), what speeding costs (src/boonus.js) and the signs (public/roadsigns.json).
import { readFileSync } from 'node:fs';
import { SpeedLimits, TOL } from '../src/speed-limits.js';
import { Boonus, speedCost, premiumAt } from '../src/boonus.js';
import { parseGraph, arcOpen, arcPoints, edgeName } from '../src/nav-route.js';
const bad = [], ok = ( v, m ) => { if ( ! v ) bad.push( m ); }, bin = f => { const b = readFileSync( f ); return b.buffer.slice( b.byteOffset, b.byteOffset + b.byteLength ); };
const L = new SpeedLimits(), t0 = performance.now(); L.load( bin( 'public/limits.bin' ) ); const tLoad = performance.now() - t0, D = L.D;
for ( let c = 0; c < D.n; c ++ ) for ( const v of [ D.vf[ c ], D.vb[ c ] ] ) if ( v > 120 ) bad.push( `chain ${ c }: ${ v } km/h` );
// the navigator's streets: nearly every metre of them has a limit, and along a named street it is the one people know
const G = parseGraph( bin( 'public/nav/graph.bin' ) ), by = new Map(); let n = 0, none = 0, tf = 0;
for ( let a = 0; a < G.nE * 2; a ++ ) {

	if ( ! arcOpen( G, a ) || ( G.attr[ a >> 1 ] & 15 ) === 8 ) continue; // (yard and service lanes may have none)
	const P = arcPoints( G, a ), k = P.length >> 2 << 1, x = ( P[ k - 2 ] + P[ k ] ) / 2, z = ( P[ k - 1 ] + P[ k + 1 ] ) / 2, l = Math.hypot( P[ k ] - P[ k - 2 ], P[ k + 1 ] - P[ k - 1 ] ); if ( ! ( l > 1 ) ) continue;
	const hx = ( P[ k ] - P[ k - 2 ] ) / l, hz = ( P[ k + 1 ] - P[ k - 1 ] ) / l, t = performance.now(), f = L.find( x - hz * 1.7, z + hx * 1.7, hx, hz ); tf += performance.now() - t; n ++; // on the right half of the street
	if ( ! f || ! f[ 0 ] ) { none ++; continue; }
	const nm = edgeName( G, a >> 1 ); if ( nm ) { const m = by.get( nm ) || new Map(); m.set( f[ 0 ], ( m.get( f[ 0 ] ) || 0 ) + G.len[ a >> 1 ] ); by.set( nm, m ); }

}
ok( none / n < 0.01, `${ none } of ${ n } streets have no limit` );
const most = nm => [ ...( by.get( nm ) || [] ) ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] )[ 0 ]?.[ 0 ];
for ( const [ nm, v ] of [ [ 'Laagna tee', 70 ], [ 'Narva mnt', 50 ], [ 'Õismäe tee', 40 ], [ 'Gonsiori', 40 ], [ 'Liivalaia', 40 ], [ 'Telliskivi', 40 ], [ 'Sõpruse pst', 50 ] ] ) ok( most( nm ) === v, `${ nm }: ${ most( nm ) }, not ${ v }` );
// driving: the number holds over a crossing, changes after a few metres, leaves time to brake, and has a margin
const buf = rows => { // [ [ vf, vb, half width dm, [ x, z ]... ] ] -> a file

	const N = rows.length, pts = rows.reduce( ( s, r ) => s + r.length - 3, 0 ), h = 12 + N * 2 + N * 4, o = Math.ceil( h / 4 ) * 4, b = new ArrayBuffer( o + N * 8 + ( pts - N ) * 4 ), d = new DataView( b );
	d.setUint32( 0, 0x4c494d31 ); d.setUint32( 4, N, true ); d.setUint32( 8, pts, true ); let s = o + N * 8;
	rows.forEach( ( r, i ) => { const P = r.slice( 3 ); d.setUint16( 12 + i * 2, P.length, true ); [ r[ 0 ], r[ 1 ], r[ 2 ], 0 ].forEach( ( v, k ) => d.setUint8( 12 + N * 2 + N * k + i, v ) ); d.setInt32( o + i * 8, P[ 0 ][ 0 ] * 10, true ); d.setInt32( o + i * 8 + 4, P[ 0 ][ 1 ] * 10, true ); for ( let k = 1; k < P.length; k ++, s += 4 ) { d.setInt16( s, ( P[ k ][ 0 ] - P[ k - 1 ][ 0 ] ) * 10, true ); d.setInt16( s + 2, ( P[ k ][ 1 ] - P[ k - 1 ][ 1 ] ) * 10, true ); } } );
	return b;

};
const T = new SpeedLimits(); T.load( buf( [ [ 50, 40, 35, [ 0, 0 ], [ 0, - 500 ] ], [ 30, 30, 35, [ 0, - 500 ], [ 0, - 1000 ] ], [ 70, 70, 60, [ - 300, - 200 ], [ 300, - 200 ] ] ] ) );
const seen = [], costs = []; for ( let z = 0; z > - 990; z -= 0.25 ) { T.update( { dt: 0.25 / ( 60 / 3.6 ), x: 1.7, z, vx: 0, vz: - 60 / 3.6 } ); if ( seen.at( - 1 )?.[ 0 ] !== T.limit ) seen.push( [ T.limit, z ] ); if ( T.over && ! costs.length ) costs.push( z ); if ( z > - 480 && z < - 5 ) ok( Math.abs( T.over - 10 ) < 1e-6, `60 on a 50 street is ${ T.over } over at ${ z }` ); }
ok( seen.filter( q => q[ 0 ] ).map( q => q[ 0 ] ).join() === '50,30', `the numbers on the way: ${ seen }` ); ok( seen.at( - 1 )[ 1 ] < - 505 && seen.at( - 1 )[ 1 ] > - 520, `30 shows at ${ seen.at( - 1 )[ 1 ] }` );
T.reset(); for ( let z = - 900; z < - 700; z += 0.5 ) T.update( { dt: 0.5 / 9.5, x: - 1.7, z, vx: 0, vz: 9.5 } ); ok( T.limit === 30 && T.over === 0, `34 km/h in a 30 zone: ${ T.over } (the margin is ${ TOL })` );
T.reset(); let slack = 0; for ( let z = - 490; z > - 700; z -= 0.25 ) { T.update( { dt: 0.25 / 15, x: 1.7, z, vx: 0, vz: - 15 } ); if ( T.limit === 30 && ! T.over ) slack += 0.25 / 15; } ok( slack > 3.5 && slack < 4.6, `time to brake: ${ slack.toFixed( 1 ) } s` );
T.reset(); for ( let z = - 400; z < - 100; z += 0.5 ) T.update( { dt: 0.05, x: - 1.7, z, vx: 0, vz: 10 } ); ok( T.limit === 40, `the other way: ${ T.limit }` );
T.update( { dt: 0.02, x: 0, z: - 100, vx: 0, vz: 10, off: true } ); ok( T.limit === 0 && T.over === 0, 'nothing in a race' );
// the insurance: obeying is worth more than driving where no limit is known, speeding costs and more the faster, a short push does not ruin anyone
const lane = { on: true, wrong: false, off: false }, run = ( q, km, x ) => { const got = [], b = new Boonus( { get: ( k, d ) => k === 'bk' ? { q, km: 9 } : d, set() {} }, { hit: l => got.push( l ) } ), sp = ( ( x.limit || 50 ) + ( x.over || 0 ) ) / 3.6; for ( let m = 0; m < km * 1000; m += sp * 0.02 ) b.update( { dt: 0.02, speed: sp, ground: true, lane, district: 0, ...x } ); for ( let i = 0; i < 100; i ++ ) b.update( { dt: 0.02, speed: 13, ground: true, lane, district: 0, limit: 50 } ); return [ b.level, got.join() ]; };
const o0 = run( 25, 5, {} )[ 0 ], o1 = run( 25, 5, { limit: 50 } )[ 0 ]; ok( o1 > o0 + 1, `obeying: ${ o1 }, no limit known: ${ o0 }` );
let was = 101; for ( const over of [ 10, 30, 50, 90 ] ) { const [ v, g ] = run( 60, 2, { limit: 50, over } ); ok( v < was && v < 60, `${ over } over for 2 km: ${ v }` ); ok( g === 'Kiiruse ületamine', `${ over } over: the line "${ g }"` ); was = v; }
ok( run( 25, 5, { limit: 50, over: 80 } )[ 0 ] > 4, 'five km flat out must not be the worst class yet' ); ok( run( 25, 40, { limit: 50, over: 80 } )[ 0 ] < 4, 'forty are' ); ok( speedCost( 0 ) === 0 && premiumAt( 20 ) > premiumAt( 25 ), 'costs' );
// the signs: known types, and a sign says what the street after it says (a guess of the place may be wrong, the number may not)
const Z = JSON.parse( readFileSync( 'public/roadsigns.json', 'utf8' ) ).liiklusmargid.tsign.filter( s => s[ 3 ] > 5 ); let off = 0;
for ( const [ x, z, yaw, k ] of Z ) { ok( k <= 24 && Number.isInteger( k ), `sign type ${ k }` ); if ( k > 19 ) continue; const v = k < 17 ? ( k - 5 ) * 10 : ( k - 15 ) * 10, hx = - Math.sin( yaw ), hz = - Math.cos( yaw ); let hit = false; for ( const m of [ 4, 14, 25, 38 ] ) for ( const w of [ 2.5, 5, - 3 ] ) { L.at = - 1; const f = L.find( x + hx * m + hz * w, z + hz * m - hx * w, hx, hz ); if ( f && f[ 0 ] === v ) hit = true; } if ( ! hit ) off ++; }
ok( Z.length > 2000 && off / Z.length < 0.03, `${ off } of ${ Z.length } signs say another number than their street` );
if ( bad.length ) { console.error( 'limits-test:\n  ' + bad.slice( 0, 30 ).join( '\n  ' ) ); process.exit( 1 ); }
console.log( `limits ok: ${ D.n } stretches, ${ n } streets of the navigator, ${ none } without a limit, ${ Z.length } signs (${ off } off), read in ${ tLoad.toFixed( 0 ) } ms, a look-up ${ ( tf / n * 1000 ).toFixed( 0 ) } us` );
