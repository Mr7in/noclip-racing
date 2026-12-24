// Bussipargi vigursõit: the course's geometry, no three.js in here (scripts/bussipark/course-check.mjs draws it over a
// raster of what the game has in the yard). The depot itself is src/bussipark.js.
// Frames: the yard's bays are square to its canopies: f( a, b ) is a metres along the canopies (north-north-east) and b metres
// across them (east-south-east) from the middle of the second canopy. The wash hall has its own: w( a, c ), a along the hall
// from its south-west wall, c across from its north-west wall (the two drive-through lanes are at c 5.5 and 14.5).
import { kicker } from './vigur-rules.js';

const O = [ - 4642.7, 3054.3 ], U = [ 0.5205, - 0.854 ], P = [ 0.854, 0.5205 ];
export const f = ( a, b ) => [ O[ 0 ] + a * U[ 0 ] + b * P[ 0 ], O[ 1 ] + a * U[ 1 ] + b * P[ 1 ] ];
export const WASH = { o: [ - 4643.75, 2914.4 ], u: [ 0.745, - 0.668 ], n: [ 0.668, 0.745 ], len: 53.7, w: 27.6, lanes: [ 5.5, 14.5 ], lw: 8, ap0: - 40, ap1: 95,
	annex: [ 14, 54, 27.6, 45 ] }; // a0, a1, c0, c1 of the low wing on the yard side
export const w = ( a, c ) => [ WASH.o[ 0 ] + a * WASH.u[ 0 ] + c * WASH.n[ 0 ], WASH.o[ 1 ] + a * WASH.u[ 1 ] + c * WASH.n[ 1 ] ];
const L2 = WASH.lanes[ 1 ]; // the course takes the yard-side lane (the one OpenStreetMap has too)

// a circle round ( cx, cz ): t in degrees, 0 = east, 90 = north (the map's way up, -z); t1 < t0 runs clockwise
function ring( out, cx, cz, r, t0, t1, step = 3 ) {

	const n = Math.max( 2, Math.ceil( Math.abs( t1 - t0 ) * Math.PI / 180 * r / step ) );
	for ( let i = 0; i <= n; i ++ ) { const t = ( t0 + ( t1 - t0 ) * i / n ) * Math.PI / 180; out.push( [ cx + Math.cos( t ) * r, cz - Math.sin( t ) * r ] ); }

}

// the same in the yard's frame: t 0 = +b, 90 = +a
function ringF( out, a, b, r, t0, t1, step = 3 ) {

	const n = Math.max( 2, Math.ceil( Math.abs( t1 - t0 ) * Math.PI / 180 * r / step ) );
	for ( let i = 0; i <= n; i ++ ) { const t = ( t0 + ( t1 - t0 ) * i / n ) * Math.PI / 180; out.push( f( a + Math.sin( t ) * r, b + Math.cos( t ) * r ) ); }

}

// the buses the course puts in the yard itself: [ x, z, heading x, heading z ] (the nose's way)
const X1 = [ 64, - 60 ], XD = [ - 4425, 2878 ];
// n buses side by side across the way a ramp is driven, the first 4.3 m past its lip
const over = ( k, n ) => Array.from( { length: n }, ( _, i ) => [ k.x + k.dx * ( 4.3 + i * 3.15 ), k.z + k.dz * ( 4.3 + i * 3.15 ), - k.dz, k.dx ] );
// trailers tipped up as ramps: over five buses in the aisle (driven north), over three north of the gate house (driven
// east), over six beside the hall (driven south). Martin, 18 Dec 2026 (late): three, one and four were too easy.
const K5 = kicker( ...f( - 14, - 34 ), U[ 0 ], U[ 1 ], { len: 20, h: 3.3, w: 7.5, back: 1.2, arch: false, own: true, name: 'K5' } );
const K3 = kicker( - 4509, 2839.5, 0.993, 0.12, { len: 18, h: 2.9, w: 7, back: 1.2, arch: false, own: true, name: 'K3' } );
const K6 = kicker( ...f( 158, 16 ), - U[ 0 ], - U[ 1 ], { len: 22, h: 3.3, w: 8, back: 1.2, arch: false, own: true, name: 'K6' } );
export const COURSE = {
	id: 'vigur-bussipark2', name: 'Bussipargi vigursõit', label: 'BUSSIPARGI VIGURSÕIT', gw: 9, // (the first evening's `vigur-bussipark` was a loop with other jumps: its board stays, unlisted)
	intro: 'Järgi türkiissiniseid nooli TLT bussipargis\nSlaalom, hüpe üle viie bussi, täisring ümber bussi, läbi pesula\nHüpe üle kolme bussi, sõõrik ümber bussi, finaalhüpe üle kuue bussi\nFiniš on teises kohas kui start: peatu kollases STOP-kastis, kell käib, kuni auto seisab\nIga maha sõidetud koonus: +1 sekund',
	slalom: [ f( 24, 142 ), f( 8, 142 ), f( - 8, 142 ), f( - 24, 142 ) ],
	kickers: [ K5, K3, K6 ],
	buses: [ ...over( K5, 5 ), ...over( K3, 3 ), ...over( K6, 6 ), [ ...f( ...X1 ), U[ 0 ], U[ 1 ] ], [ ...XD, 0, 1 ] ],
	posts: { x1: f( ...X1 ), d: XD },
	// a gate on the far side of each circle (a circle without one could be left out), [ x, z ]
	must: [ f( X1[ 0 ] + 11.5, X1[ 1 ] ), [ XD[ 0 ], XD[ 1 ] + 12.5 ] ],
	// world points of the run, in driving order. Not a loop (Martin: the start ran through the finish's stop box, "very
	// confusing"): it starts on the lane south of the hall and ends in the stop box beside the hall's north-west wall.
	// East along the hall to the south-east yard, down its aisle (slalom), back west along the fence, up the aisle between the
	// first two canopies (five buses), round the bus in the plaza, through the wash, east past the gate house (three buses),
	// a donut round one bus, and south beside the hall (six buses)
	points() {

		const Q = [ f( 54.5, 64 ), f( 54.5, 82 ), f( 55.5, 100 ), f( 57, 116 ), f( 55, 128 ), f( 48, 138 ), f( 38, 142 ),
			f( 24, 145.2 ), f( 8, 138.8 ), f( - 8, 145.2 ), f( - 24, 138.8 ),
			f( - 40, 142 ), f( - 51, 137 ), f( - 56.5, 126 ), f( - 56.5, 105 ), f( - 55, 60 ), f( - 54, 20 ), f( - 54.5, - 8 ), f( - 53.5, - 22 ), f( - 49, - 31 ), f( - 40, - 34 ),
			f( - 14, - 34 ), f( 14, - 34 ), f( 34, - 34.5 ), f( 42, - 37 ), f( 48.5, - 43 ), f( 52.5, - 52 ) ];
		ringF( Q, X1[ 0 ], X1[ 1 ], 11.5, 270, - 196.7 ); // round the bus in the plaza, clockwise, a turn and a third
		Q.push( w( - 40, L2 ), w( - 20, L2 ), w( 0, L2 ), w( 27, L2 ), w( 54, L2 ), w( 72, L2 ), w( 86, L2 ) );
		Q.push( [ - 4556, 2857.5 ], [ - 4543, 2846 ], [ - 4534, 2839.5 ], [ - 4528.9, 2837.1 ], [ - 4509, 2839.5 ], [ - 4485, 2842.4 ], [ - 4462, 2845.5 ], [ - 4445, 2852 ], [ - 4434, 2861.5 ] );
		ring( Q, XD[ 0 ], XD[ 1 ], 12.5, 90, - 432.5 ); // the donut: clockwise round the bus, a turn and a half
		Q.push( [ - 4440, 2892.5 ], [ - 4462, 2890 ], [ - 4488, 2888.5 ], [ - 4505, 2888 ], [ - 4517, 2890.5 ], f( 195, 15.5 ), f( 182, 16 ), f( 158, 16 ), f( 130, 15 ), f( 105, 14 ), f( 84, 14 ) );
		return Q;

	},
};

let pathCache = null;
// the run smoothed (corner cutting, twice, the ends kept) and laid out again at 3 m; the last point is the finish line
export function coursePath() { return pathCache || ( pathCache = smoothPath( COURSE.points() ) ); }
export function smoothPath( Q ) {

	for ( let it = 0; it < 2; it ++ ) {

		const R = [ Q[ 0 ] ];
		for ( let i = 0; i + 1 < Q.length; i ++ ) { const a = Q[ i ], b = Q[ i + 1 ]; R.push( [ a[ 0 ] * 0.75 + b[ 0 ] * 0.25, a[ 1 ] * 0.75 + b[ 1 ] * 0.25 ], [ a[ 0 ] * 0.25 + b[ 0 ] * 0.75, a[ 1 ] * 0.25 + b[ 1 ] * 0.75 ] ); }
		R.push( Q[ Q.length - 1 ] );
		Q = R;

	}

	const out = []; let carry = 0;
	for ( let i = 0; i + 1 < Q.length; i ++ ) {

		const a = Q[ i ], b = Q[ i + 1 ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
		let s = carry;
		while ( s < L ) { out.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * s / L, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * s / L ] ); s += 3; }
		carry = s - L;

	}

	const e = Q[ Q.length - 1 ], l = out[ out.length - 1 ];
	if ( Math.hypot( e[ 0 ] - l[ 0 ], e[ 1 ] - l[ 1 ] ) > 1 ) out.push( e ); else out[ out.length - 1 ] = e;
	return out;

}

// the parked buses of the photo that may stay: no part of one within `r` of the driving line (the yard was photographed
// full, the course needs its lanes). Tested along the bus' length, its ends reach 6 m from its middle.
export function keepBus( x, z, hx = 0, hz = 0, r = 6 ) {

	const C = coursePath();
	for ( const t of [ - 5.5, - 2.75, 0, 2.75, 5.5 ] ) { const px = x + hx * t, pz = z + hz * t; for ( const p of C ) if ( ( p[ 0 ] - px ) ** 2 + ( p[ 1 ] - pz ) ** 2 < r * r ) return false; }
	return true;

}

// the course for the game's circuit machinery (gates, ghost, leaderboards), as airport.js gymkhanaTracks: one gate per slalom
// cone, standing off the line on the side the line passes it
const SL_OUT = 6;
// ( C0, D0: another yard's line and course, src/trollipark-course.js )
export function bussiparkTracks( hY, C0, D0 ) {

	const C = C0 || coursePath(), D = D0 || COURSE, n = C.length, pts = [];
	for ( const [ x, z ] of C ) pts.push( + x.toFixed( 2 ), + z.toFixed( 2 ), + ( hY ? hY( x, z ) : 11.5 ).toFixed( 2 ) );
	let len = 0;
	for ( let i = 0; i + 1 < n; i ++ ) len += Math.hypot( C[ i + 1 ][ 0 ] - C[ i ][ 0 ], C[ i + 1 ][ 1 ] - C[ i ][ 1 ] );
	const near = ( x, z, from = 0 ) => { let k = from, bd = Infinity; for ( let i = from; i < n; i ++ ) { const d = ( C[ i ][ 0 ] - x ) ** 2 + ( C[ i ][ 1 ] - z ) ** 2; if ( d < bd ) { bd = d; k = i; } } return k; };
	const sg = D.slalom.map( ( [ cx, cz ] ) => {

		const k = near( cx, cz );
		const a = C[ Math.max( 0, k - 1 ) ], b = C[ Math.min( n - 1, k + 1 ) ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1;
		let nx = - ( b[ 1 ] - a[ 1 ] ) / L, nz = ( b[ 0 ] - a[ 0 ] ) / L;
		if ( ( C[ k ][ 0 ] - cx ) * nx + ( C[ k ][ 1 ] - cz ) * nz < 0 ) { nx = - nx; nz = - nz; }
		return { k, x: cx + nx * SL_OUT, z: cz + nz * SL_OUT, w: 2 * ( SL_OUT - 2 ) };

	} );
	// Gates stand on straights only, never in a bend (Martin's rule for every course; here the first evening's gates every
	// 36 m fell into corners and circles and read as "illogical places"). How much the line turns over 18 m at a point:
	const turn = k => { const a = C[ Math.max( 0, k - 3 ) ], b = C[ k ], c = C[ Math.min( n - 1, k + 3 ) ]; let d = Math.atan2( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ) - Math.atan2( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); while ( d > Math.PI ) d -= 2 * Math.PI; while ( d < - Math.PI ) d += 2 * Math.PI; return Math.abs( d ); };
	const gates = [ { k: 0, w: 0, xz: null } ];
	const far = ( k, d ) => gates.every( g => Math.abs( g.k - k ) >= d ) && sg.every( g => Math.abs( g.k - k ) >= 6 );
	for ( const g of sg ) gates.push( { k: g.k, w: g.w, xz: [ + g.x.toFixed( 2 ), + g.z.toFixed( 2 ) ] } );
	for ( const [ x, z ] of D.must ) gates.push( { k: near( x, z ), w: 0, xz: null } ); // one in each circle
	gates.push( { k: n - 1, w: 0, xz: null } ); // the finish line
	for ( let k = 14; k < n - 10; k += 14 ) {

		let best = - 1;
		for ( let j = 0; j <= 5 && best < 0; j ++ ) for ( const q of [ k + j, k - j ] ) if ( q > 6 && q < n - 8 && turn( q ) < 0.06 && far( q, 9 ) && ! D.kickers.some( K => { const u = ( C[ q ][ 0 ] - K.x ) * K.dx + ( C[ q ][ 1 ] - K.z ) * K.dz; return u > - K.len - 4 && u < 45 && Math.abs( - ( C[ q ][ 0 ] - K.x ) * K.dz + ( C[ q ][ 1 ] - K.z ) * K.dx ) < 8; } ) ) { best = q; break; }
		if ( best >= 0 ) gates.push( { k: best, w: 0, xz: null } );

	}

	// a gate at each ramp's foot (the ramp has to be taken) and none in the air or on the landing
	for ( const K of D.kickers ) { const k = near( K.x - K.dx * ( K.len + 2 ), K.z - K.dz * ( K.len + 2 ) ); for ( let i = gates.length - 1; i > 0; i -- ) if ( ! gates[ i ].xz && gates[ i ].k < n - 1 && Math.abs( gates[ i ].k - k ) < 8 ) gates.splice( i, 1 ); gates.push( { k, w: 0, xz: null } ); }
	gates.sort( ( a, b ) => a.k - b.k );
	const gws = gates.map( g => g.w ), gxz = gates.map( g => g.xz );
	return [ { id: D.id, name: D.name, intro: D.intro, len: Math.round( len ), pts, gates: gates.map( g => g.k ), gws, gxz, gw: D.gw, noArrows: true, gym: true, open: true } ];

}
