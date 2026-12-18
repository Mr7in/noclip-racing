// Bussipargi vigursõit: the course's geometry, no three.js in here (scripts/bussipark/course-check.mjs draws it over a
// raster of what the game has in the yard). The depot itself is src/bussipark.js.
// Frames: the yard's bays are square to its canopies: f( a, b ) is a metres along the canopies (north-north-east) and b metres
// across them (east-south-east) from the middle of the second canopy. The wash hall has its own: w( a, c ), a along the hall
// from its south-west wall, c across from its north-west wall (the two drive-through lanes are at c 5.5 and 14.5).
import { kicker } from './vigur.js';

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
const X1 = [ 64, - 60 ], XA = [ - 4458, 2874 ], XB = [ - 4420, 2873 ];
const row = ( a0, b, n, da ) => Array.from( { length: n }, ( _, i ) => [ ...f( a0 + i * da, b ), P[ 0 ], P[ 1 ] ] ); // side by side across a lane that runs along the canopies
export const COURSE = {
	id: 'vigur-bussipark', name: 'Bussipargi vigursõit', label: 'BUSSIPARGI VIGURSÕIT', gw: 9,
	intro: 'Järgi türkiissiniseid nooli TLT bussipargis\nSlaalom, hüpe üle kolme bussi, täisring ümber bussi, läbi pesula\nHüpe üle ühe bussi, kaheksa ümber kahe bussi, finaalhüpe üle nelja bussi\nFinišis peatu kollases STOP-kastis: kell käib, kuni auto seisab\nIga maha sõidetud koonus: +1 sekund',
	slalom: [ f( 24, 142 ), f( 8, 142 ), f( - 8, 142 ), f( - 24, 142 ), w( 62, L2 ), w( 78, L2 ) ], // the last two on the wash's far apron: they take the speed off before the ramp
	// trailers tipped up as ramps: over three buses in the aisle (driven north), over one bus north of the gate house (driven
	// east), over four beside the hall (driven south)
	kickers: [
		kicker( ...f( - 16, - 34 ), U[ 0 ], U[ 1 ], { len: 20, h: 3.3, w: 7.5, back: 1.2, arch: false, own: true, name: 'K3' } ),
		kicker( - 4509, 2839, 1, 0, { len: 18, h: 2.9, w: 7, back: 1.2, arch: false, own: true, name: 'K1' } ),
		kicker( ...f( 160, 16 ), - U[ 0 ], - U[ 1 ], { len: 22, h: 3.3, w: 8, back: 1.2, arch: false, own: true, name: 'K4' } ) ],
	buses: [ ...row( - 11.7, - 34, 3, 3.15 ), [ - 4503.6, 2839, 0, 1 ], ...row( 155.6, 16, 4, - 3.15 ),
		[ ...f( ...X1 ), U[ 0 ], U[ 1 ] ], [ ...XA, 0, 1 ], [ ...XB, 0, 1 ] ],
	posts: { x1: f( ...X1 ), a: XA, b: XB },
	// world points of the lap, in driving order: off the stop box beside the hall, east along the hall to the south-east yard,
	// down its aisle (slalom), back west along the fence, up the aisle between the first two canopies (three buses), round the
	// bus in the plaza, through the wash, east past the gate house (one bus), the eight, and south beside the hall (four buses)
	points() {

		const Q = [ f( 82, 14 ), f( 70, 14 ), f( 62, 16 ), f( 57, 23 ), f( 54.5, 34 ), f( 54.5, 60 ), f( 54.5, 90 ), f( 56.5, 108 ), f( 57, 120 ), f( 54, 131 ), f( 46, 139 ), f( 36, 142 ),
			f( 24, 145.2 ), f( 8, 138.8 ), f( - 8, 145.2 ), f( - 24, 138.8 ),
			f( - 40, 142 ), f( - 51, 137 ), f( - 57, 126 ), f( - 56.5, 105 ), f( - 55, 60 ), f( - 54, 20 ), f( - 54.5, - 8 ), f( - 54, - 22 ), f( - 49, - 31 ), f( - 40, - 34 ),
			f( - 16, - 34 ), f( 10, - 34 ), f( 30, - 34.5 ), f( 40, - 36 ), f( 49, - 41 ), f( 52.5, - 50 ) ];
		ringF( Q, X1[ 0 ], X1[ 1 ], 11.5, 270, - 196.7 ); // round the bus in the plaza, clockwise, a turn and a third
		Q.push( w( - 40, L2 ), w( - 20, L2 ), w( 0, L2 ), w( 27, L2 ), w( 50, L2 ), w( 62, L2 + 3 ), w( 78, L2 - 3 ), w( 90, L2 + 1 ) );
		Q.push( [ - 4556, 2860 ], [ - 4545, 2851 ], [ - 4536, 2844 ], [ - 4527, 2839.5 ], [ - 4509, 2839 ], [ - 4490, 2839 ], [ - 4470, 2840 ], [ - 4455, 2848 ], [ - 4447, 2860 ], [ - 4438, 2873 ] );
		ring( Q, XB[ 0 ], XB[ 1 ], 12.5, 225, 495 ); // the eight: counter-clockwise round the east bus ...
		ring( Q, XA[ 0 ], XA[ 1 ], 12.5, - 45, - 450 ); // ... clockwise round the west one, a turn and a quarter
		Q.push( [ - 4472, 2888 ], [ - 4488, 2888.5 ], [ - 4505, 2888 ], [ - 4517, 2890.5 ], f( 195, 15.5 ), f( 182, 16 ), f( 160, 16 ), f( 130, 15 ), f( 105, 14 ), f( 92, 14 ) );
		return Q;

	},
};

let pathCache = null;
// the lap smoothed (corner cutting, twice) and laid out again at 3 m, starting at its first point
export function coursePath() {

	if ( pathCache ) return pathCache;
	let Q = COURSE.points();
	const st = Q[ 0 ];
	for ( let it = 0; it < 2; it ++ ) {

		const R = [];
		for ( let i = 0; i < Q.length; i ++ ) { const a = Q[ i ], b = Q[ ( i + 1 ) % Q.length ]; R.push( [ a[ 0 ] * 0.75 + b[ 0 ] * 0.25, a[ 1 ] * 0.75 + b[ 1 ] * 0.25 ], [ a[ 0 ] * 0.25 + b[ 0 ] * 0.75, a[ 1 ] * 0.25 + b[ 1 ] * 0.75 ] ); }
		Q = R;

	}

	let k0 = 0, bd = Infinity;
	Q.forEach( ( q, i ) => { const d = ( q[ 0 ] - st[ 0 ] ) ** 2 + ( q[ 1 ] - st[ 1 ] ) ** 2; if ( d < bd ) { bd = d; k0 = i; } } );
	Q = Q.slice( k0 ).concat( Q.slice( 0, k0 ) );
	const out = []; let carry = 0;
	for ( let i = 0; i < Q.length; i ++ ) {

		const a = Q[ i ], b = Q[ ( i + 1 ) % Q.length ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
		let s = carry;
		while ( s < L ) { out.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * s / L, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * s / L ] ); s += 3; }
		carry = s - L;

	}

	return ( pathCache = out );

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
export function bussiparkTracks( hY ) {

	const C = coursePath(), D = COURSE, pts = [];
	for ( const [ x, z ] of C ) pts.push( + x.toFixed( 2 ), + z.toFixed( 2 ), + ( hY ? hY( x, z ) : 11.5 ).toFixed( 2 ) );
	let len = 0;
	for ( let i = 0; i < C.length; i ++ ) { const a = C[ i ], b = C[ ( i + 1 ) % C.length ]; len += Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); }
	const sg = D.slalom.map( ( [ cx, cz ] ) => {

		let k = 0, bd = Infinity;
		C.forEach( ( [ x, z ], i ) => { const d = ( x - cx ) ** 2 + ( z - cz ) ** 2; if ( d < bd ) { bd = d; k = i; } } );
		const a = C[ Math.max( 0, k - 1 ) ], b = C[ Math.min( C.length - 1, k + 1 ) ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1;
		let nx = - ( b[ 1 ] - a[ 1 ] ) / L, nz = ( b[ 0 ] - a[ 0 ] ) / L;
		if ( ( C[ k ][ 0 ] - cx ) * nx + ( C[ k ][ 1 ] - cz ) * nz < 0 ) { nx = - nx; nz = - nz; }
		return { k, x: cx + nx * SL_OUT, z: cz + nz * SL_OUT, w: 2 * ( SL_OUT - 2 ) };

	} );
	const gates = [], gws = [], gxz = [];
	for ( let k = 0; k < C.length; k += 12 ) if ( C.length - k > 6 && ( k === 0 || ! sg.some( g => Math.abs( g.k - k ) < 6 ) ) ) gates.push( { k, w: 0, xz: null } );
	for ( const g of sg ) gates.push( { k: g.k, w: g.w, xz: [ + g.x.toFixed( 2 ), + g.z.toFixed( 2 ) ] } );
	gates.sort( ( a, b ) => a.k - b.k );
	for ( const g of gates ) { gws.push( g.w ); gxz.push( g.xz ); }
	return [ { id: D.id, name: D.name, intro: D.intro, len: Math.round( len ), pts, gates: gates.map( g => g.k ), gws, gxz, gw: D.gw, noArrows: true, gym: true } ];

}
