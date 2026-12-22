// Kristiine vigursõit: the course's geometry, no three.js in here (scripts/kristiine/course-check.mjs drives it in node).
// The car park itself is src/kristiine.js on scripts/kristiine/build.py's data.
// Frame: f( u, v ), the building's own (u along its long walls, east-south-east; v across, south-south-west), as build.py.
// Second layout (Martin, 22 Dec 2026, late: "make it simpler: start on the top floor, go on one floor down, finish over the
// bridge on the terrace"; "I cannot tell where to drive"). One thing to do on each level: the wing's roof (21.8 m) has the
// slalom, the roof ramp leads down, the covered floor (18.6 m) has one circle round a post, the bridge, and the old roof deck
// (18.6 m) has only the stop box. Every point of the line carries its height: the same x, z is on two levels.
import KR from './kristiine-data.json';

const PARK = KR.sites[ 0 ].park, U = PARK.u, V = PARK.v, RR = PARK.roofRamp;
export const LEVEL = PARK.floor + 0.06, ROOF = PARK.roof + 0.06; // what the car stands on (malls.js Flat)
export const f = ( u, v ) => [ u * U[ 0 ] + v * V[ 0 ], u * U[ 1 ] + v * V[ 1 ] ];
export const toUV = ( x, z ) => [ x * U[ 0 ] + z * U[ 1 ], x * V[ 0 ] + z * V[ 1 ] ];
// the surface at a point, on the level nearest to `ref`; between the roof ramp's ends the ramp itself (nothing drives over or under it)
export function surf( x, z, ref ) {

	const [ u, v ] = toUV( x, z );
	if ( Math.abs( u - RR.u ) <= RR.w / 2 + 0.3 && v >= RR.v1 && v <= RR.v0 ) return ROOF + ( LEVEL - ROOF ) * ( v - RR.v1 ) / ( RR.v0 - RR.v1 );
	return ref > ( LEVEL + ROOF ) / 2 ? ROOF : LEVEL;

}

const at = ( u, v, y ) => [ ...f( u, v ), y ];
// a circle round ( cu, cv ) in the frame: the point at t degrees is ( cu + r cos t, cv + r sin t ); t rising is a right-hand
// circle for the driver
function ring( out, cu, cv, r, t0, t1, y, step = 3 ) {

	const n = Math.max( 2, Math.ceil( Math.abs( t1 - t0 ) * Math.PI / 180 * r / step ) );
	for ( let i = 0; i <= n; i ++ ) { const t = ( t0 + ( t1 - t0 ) * i / n ) * Math.PI / 180; out.push( at( cu + Math.cos( t ) * r, cv + Math.sin( t ) * r, y ) ); }

}

const PD = [ - 1186, 800 ], RD = 8; // the post of the circle, on the covered floor south of the ramp's foot
const SL_V = 750, SL_U = [ - 1223, - 1208.5, - 1194 ], SL_OFF = 4;
const BRIDGE_U = ( PARK.link[ 0 ] + PARK.link[ 1 ] ) / 2, START_U = - 1236, FINISH_V = 705;
export const COURSE = {
	id: 'vigur-kristiine2', name: 'Kristiine vigursõit', label: 'KRISTIINE VIGURSÕIT', gw: 8, // (the first layout's board `vigur-kristiine` stays, unlisted)
	intro: 'Start on katusel: slaalom kolme koonuse vahel\nRambist alla: üks sõõrik ümber posti\nÜle silla rõdule: peatu kollases STOP-kastis\nIga maha sõidetud koonus: +1 sekund',
	slalom: SL_U.map( u => at( u, SL_V, ROOF ) ),
	// [ x, z, radius, height, y ]: under the roof slab (2.7 m clear) the pillar is low
	pillars: [ [ ...f( ...PD ), 1.1, 2.45, LEVEL ] ],
	// the painted words: [ text, u, v, y, du, dv, height ]
	words: [ [ 'START', START_U - 6.5, SL_V, ROOF, 1, 0, 4.5 ], [ 'SLAALOM', START_U + 6.5, SL_V, ROOF, 1, 0, 4.5 ], [ 'ALLA', RR.u, 766, ROOF, 0, 1, 4.5 ], [ 'SÕÕRIK', - 1175.6, 790, LEVEL, 0, 1, 4 ], [ 'SILD', - 1176.4, 739, LEVEL, 0.3, - 1, 4.5 ] ],
	// gates that must be: [ x, z, width, after ]: `after` = look only past the gate before it (the circle passes its south side twice).
	// Down the ramp; the circle's north side, then its south side again, so the whole circle is driven; the bridge
	must: [ [ ...f( RR.u, 773 ), 5, 0 ], [ ...f( PD[ 0 ], PD[ 1 ] - RD ), 0, 1 ], [ ...f( PD[ 0 ], PD[ 1 ] + RD ), 0, 1 ], [ ...f( BRIDGE_U, 723 ), 4.6, 1 ] ],
	// Not a loop: east along the roof through the cones, right into the ramp, down, a turn and a half and a bit round the post,
	// north up the east lane, over the bridge, the stop box
	points() {

		const Q = [ at( START_U, SL_V, ROOF ), at( START_U + 7, SL_V, ROOF ) ];
		SL_U.forEach( ( u, i ) => Q.push( at( u, SL_V + ( i % 2 ? SL_OFF : - SL_OFF ), ROOF ) ) ); // north of the first cone, south of the second, north of the third
		ring( Q, - 1186, 758.4, 11, - 90, 0, ROOF );
		Q.push( at( RR.u, 768, 20.8 ), at( RR.u, 777, 19.7 ), at( RR.u, 786.5, LEVEL ), at( - 1176.2, 793, LEVEL ) );
		ring( Q, ...PD, RD, 0, 585, LEVEL ); // in at the east point, out north-east from the north-west
		Q.push( at( - 1187, 789.5, LEVEL ), at( - 1185, 784, LEVEL ), at( - 1184.5, 776, LEVEL ), at( - 1184, 766, LEVEL ), at( - 1182, 757, LEVEL ), at( - 1178.5, 746, LEVEL ), at( - 1176, 738, LEVEL ), at( BRIDGE_U, 731, LEVEL ), at( BRIDGE_U, 723, LEVEL ), at( BRIDGE_U, 714, LEVEL ), at( BRIDGE_U, FINISH_V, LEVEL ) );
		return Q;

	},
};

let pathCache = null;
// the run smoothed (corner cutting, twice, the ends kept) and laid out again at 3 m; the last point is the finish line. [ x, z, y ]
export function coursePath() {

	if ( pathCache ) return pathCache;
	let Q = COURSE.points();
	for ( let it = 0; it < 2; it ++ ) {

		const R = [ Q[ 0 ] ];
		for ( let i = 0; i + 1 < Q.length; i ++ ) { const a = Q[ i ], b = Q[ i + 1 ]; R.push( a.map( ( q, j ) => q * 0.75 + b[ j ] * 0.25 ), a.map( ( q, j ) => q * 0.25 + b[ j ] * 0.75 ) ); }
		R.push( Q[ Q.length - 1 ] );
		Q = R;

	}

	const out = []; let carry = 0;
	for ( let i = 0; i + 1 < Q.length; i ++ ) {

		const a = Q[ i ], b = Q[ i + 1 ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
		let s = carry;
		while ( s < L ) { out.push( a.map( ( q, j ) => q + ( b[ j ] - q ) * s / L ) ); s += 3; }
		carry = s - L;

	}

	const e = Q[ Q.length - 1 ], l = out[ out.length - 1 ];
	if ( Math.hypot( e[ 0 ] - l[ 0 ], e[ 1 ] - l[ 1 ] ) > 1 ) out.push( e ); else out[ out.length - 1 ] = e;
	for ( const p of out ) p[ 2 ] = surf( ...p );
	return ( pathCache = out );

}

// the course for the game's circuit machinery (gates, ghost, leaderboards), as bussipark-course.js: one gate per slalom cone
// standing off the line on the side the line passes it, gates on straights only, one on the far side of every circle
const SL_OUT = 6;
export function kristiineTracks() {

	const C = coursePath(), D = COURSE, n = C.length, pts = [];
	for ( const [ x, z, y ] of C ) pts.push( + x.toFixed( 2 ), + z.toFixed( 2 ), + y.toFixed( 2 ) );
	let len = 0;
	for ( let i = 0; i + 1 < n; i ++ ) len += Math.hypot( C[ i + 1 ][ 0 ] - C[ i ][ 0 ], C[ i + 1 ][ 1 ] - C[ i ][ 1 ] );
	const near = ( x, z, from = 0 ) => { let k = 0, bd = Infinity; for ( let i = from; i < n; i ++ ) { const d = ( C[ i ][ 0 ] - x ) ** 2 + ( C[ i ][ 1 ] - z ) ** 2; if ( d < bd ) { bd = d; k = i; } } return k; };
	const sg = D.slalom.map( ( [ cx, cz ] ) => {

		const k = near( cx, cz );
		const a = C[ Math.max( 0, k - 1 ) ], b = C[ Math.min( n - 1, k + 1 ) ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1;
		let nx = - ( b[ 1 ] - a[ 1 ] ) / L, nz = ( b[ 0 ] - a[ 0 ] ) / L;
		if ( ( C[ k ][ 0 ] - cx ) * nx + ( C[ k ][ 1 ] - cz ) * nz < 0 ) { nx = - nx; nz = - nz; }
		return { k, x: cx + nx * SL_OUT, z: cz + nz * SL_OUT, w: 2 * ( SL_OUT - 2 ) };

	} );
	const turn = k => { const a = C[ Math.max( 0, k - 3 ) ], b = C[ k ], c = C[ Math.min( n - 1, k + 3 ) ]; let d = Math.atan2( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ) - Math.atan2( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); while ( d > Math.PI ) d -= 2 * Math.PI; while ( d < - Math.PI ) d += 2 * Math.PI; return Math.abs( d ); };
	const gates = [ { k: 0, w: 0, xz: null } ];
	const far = ( k, d ) => gates.every( g => Math.abs( g.k - k ) >= d ) && sg.every( g => Math.abs( g.k - k ) >= 5 );
	for ( const g of sg ) gates.push( { k: g.k, w: g.w, xz: [ + g.x.toFixed( 2 ), + g.z.toFixed( 2 ) ] } );
	let kp = 0;
	for ( const [ x, z, w, after ] of D.must ) { kp = near( x, z, after ? kp + 4 : 0 ); gates.push( { k: kp, w, xz: null } ); }
	gates.push( { k: n - 1, w: 0, xz: null } ); // the finish line
	for ( let k = 10; k < n - 8; k += 10 ) {

		let best = - 1;
		for ( let j = 0; j <= 3 && best < 0; j ++ ) for ( const q of [ k + j, k - j ] ) if ( q > 4 && q < n - 6 && turn( q ) < 0.06 && far( q, 7 ) ) { best = q; break; }
		if ( best >= 0 ) gates.push( { k: best, w: 0, xz: null } );

	}

	gates.sort( ( a, b ) => a.k - b.k );
	const gws = gates.map( g => g.w ), gxz = gates.map( g => g.xz );
	// a gate's height: under the slab a full arch (6 m) stood through the roof and its beam was never seen from below
	const under = k => { const [ , v ] = toUV( C[ k ][ 0 ], C[ k ][ 1 ] ); return C[ k ][ 2 ] < LEVEL + 0.1 && v > 729.5; };
	const ghs = gates.map( g => under( g.k ) ? 2.5 : C[ g.k ][ 2 ] < ROOF - 0.1 && C[ g.k ][ 2 ] > LEVEL + 0.1 ? 3.6 : 6 );
	// `deck`: the run is on a deck above the ground: the car is put on the gate's own height (modes.js)
	return [ { id: D.id, name: D.name, intro: D.intro, len: Math.round( len ), pts, gates: gates.map( g => g.k ), gws, gxz, ghs, gw: D.gw, noArrows: true, gym: true, open: true, deck: true } ];

}
