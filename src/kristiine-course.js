// Kristiine vigursõit: the course's geometry, no three.js in here (scripts/kristiine/course-check.mjs drives it in node).
// The car park itself is src/kristiine.js on scripts/kristiine/build.py's data.
// Frame: f( u, v ), the building's own (u along its long walls, east-south-east; v across, south-south-west), as build.py.
// The whole run is on one level, 18.6 m: the wing's covered parking floor, the bridge to the old house's roof deck, that deck.
import KR from './kristiine-data.json';
import { kicker } from './vigur.js';

const PARK = KR.sites[ 0 ].park, U = PARK.u, V = PARK.v;
export const LEVEL = PARK.floor + 0.06; // what the car stands on (malls.js Flat)
export const f = ( u, v ) => [ u * U[ 0 ] + v * V[ 0 ], u * U[ 1 ] + v * V[ 1 ] ];
export const toUV = ( x, z ) => [ x * U[ 0 ] + z * U[ 1 ], x * V[ 0 ] + z * V[ 1 ] ];

// a circle round ( cu, cv ) in the frame: the point at t degrees is ( cu + r cos t, cv + r sin t ); t falling runs anticlockwise
// on the map (north up), i.e. a left-hand circle for the driver
function ring( out, cu, cv, r, t0, t1, step = 3 ) {

	const n = Math.max( 2, Math.ceil( Math.abs( t1 - t0 ) * Math.PI / 180 * r / step ) );
	for ( let i = 0; i <= n; i ++ ) { const t = ( t0 + ( t1 - t0 ) * i / n ) * Math.PI / 180; out.push( f( cu + Math.cos( t ) * r, cv + Math.sin( t ) * r ) ); }

}

const P360 = [ - 1196, 798 ], R360 = 7, P180 = [ - 1237, 761.25 ], R180 = 4.25, PD = [ - 1188, 676 ], RD = 8;
const SL_V = 765.5, SL_U = [ - 1200, - 1213, - 1226 ], SL_OFF = 3.2;
const BRIDGE_U = ( PARK.link[ 0 ] + PARK.link[ 1 ] ) / 2;
// the kicker on the old roof deck, driven north off the bridge
const K1 = kicker( ...f( BRIDGE_U, 698 ), - V[ 0 ], - V[ 1 ], { len: 5, h: 0.55, w: 5.5, name: 'K1' } );
export const COURSE = {
	id: 'vigur-kristiine', name: 'Kristiine vigursõit', label: 'KRISTIINE VIGURSÕIT', gw: 8,
	intro: 'Järgi türkiissiniseid nooli Kristiine keskuse parklas\nKaetud korrus: täisring ümber posti, slaalom, tagasipööre\nÜle silla katuseparklasse: hüpe ja sõõrik ümber posti\nFiniš on teises kohas kui start: peatu kollases STOP-kastis, kell käib, kuni auto seisab\nIga maha sõidetud koonus: +1 sekund',
	slalom: SL_U.map( u => f( u, SL_V ) ),
	kickers: [ K1 ],
	// [ x, z, radius, height ]: under the roof slab (2.7 m clear) the pillars are low
	pillars: [ [ ...f( ...P360 ), 1.1, 2.45 ], [ ...f( ...P180 ), 1.0, 2.45 ], [ ...f( ...PD ), 1.2, 3.4 ] ],
	posts: { p360: f( ...P360 ), p180: f( ...P180 ), donut: f( ...PD ), bridge: f( BRIDGE_U, 724 ) },
	// a gate on the far side of each circle and one on the bridge
	must: [ f( P360[ 0 ], P360[ 1 ] - R360 ), f( P180[ 0 ] - R180, P180[ 1 ] ), f( BRIDGE_U, 723 ), f( PD[ 0 ] - RD, PD[ 1 ] ) ],
	// Not a loop. South down the west lane from the ramp's mouth, east past the atrium, a full circle, north up the east lane,
	// the slalom west across the plaza, a turn back round a post, east along the plaza's north side, over the bridge, the
	// jump, a turn and a quarter round the last post and into the stop box
	points() {

		const Q = [ f( - 1250, 771 ), f( - 1250, 782 ), f( - 1249.5, 790 ), f( - 1247, 797 ), f( - 1241, 801.5 ), f( - 1232, 801.5 ), f( - 1215, 801.5 ), f( - 1205, 803 ) ];
		ring( Q, ...P360, R360, 90, - 360 ); // in at the south point, a turn and a quarter, out north at the east point
		Q.push( f( - 1187.5, 789 ), f( - 1185, 781 ), f( - 1184.5, 774 ), f( - 1186.5, 768.5 ), f( - 1192, SL_V ) );
		SL_U.forEach( ( u, i ) => Q.push( f( u, SL_V + ( i % 2 ? SL_OFF : - SL_OFF ) ) ) ); // north of the first cone, south of the second, north of the third
		Q.push( f( - 1233, SL_V ) );
		ring( Q, ...P180, R180, 90, 270 ); // round the post, back east
		Q.push( f( - 1228, 757 ), f( - 1212, 757 ), f( - 1196, 757 ), f( - 1190, 755.5 ), f( - 1184, 750 ), f( - 1179, 743 ), f( - 1176, 736 ), f( BRIDGE_U, 729.5 ), f( BRIDGE_U, 717 ), f( BRIDGE_U, 705 ), f( BRIDGE_U, 692 ), f( - 1177, 685 ) );
		ring( Q, ...PD, RD, 0, - 450 ); // in at the east point, out west at the north point
		Q.push( f( - 1192, 668 ), f( - 1196, 668 ) );
		return Q;

	},
};

let pathCache = null;
// the run smoothed (corner cutting, twice, the ends kept) and laid out again at 3 m; the last point is the finish line
export function coursePath() {

	if ( pathCache ) return pathCache;
	let Q = COURSE.points();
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
	return ( pathCache = out );

}

// the course for the game's circuit machinery (gates, ghost, leaderboards), as bussipark-course.js: one gate per slalom cone
// standing off the line on the side the line passes it, gates on straights only, one on the far side of every circle
const SL_OUT = 6;
export function kristiineTracks() {

	const C = coursePath(), D = COURSE, n = C.length, pts = [];
	for ( const [ x, z ] of C ) pts.push( + x.toFixed( 2 ), + z.toFixed( 2 ), + LEVEL.toFixed( 2 ) );
	let len = 0;
	for ( let i = 0; i + 1 < n; i ++ ) len += Math.hypot( C[ i + 1 ][ 0 ] - C[ i ][ 0 ], C[ i + 1 ][ 1 ] - C[ i ][ 1 ] );
	const near = ( x, z ) => { let k = 0, bd = Infinity; for ( let i = 0; i < n; i ++ ) { const d = ( C[ i ][ 0 ] - x ) ** 2 + ( C[ i ][ 1 ] - z ) ** 2; if ( d < bd ) { bd = d; k = i; } } return k; };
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
	for ( const [ x, z ] of D.must ) gates.push( { k: near( x, z ), w: 0, xz: null } );
	gates.push( { k: n - 1, w: 0, xz: null } ); // the finish line
	for ( let k = 10; k < n - 8; k += 10 ) {

		let best = - 1;
		for ( let j = 0; j <= 3 && best < 0; j ++ ) for ( const q of [ k + j, k - j ] ) if ( q > 4 && q < n - 6 && turn( q ) < 0.06 && far( q, 7 ) && ! D.kickers.some( K => { const u = ( C[ q ][ 0 ] - K.x ) * K.dx + ( C[ q ][ 1 ] - K.z ) * K.dz; return u > - K.len - 3 && u < 14; } ) ) { best = q; break; }
		if ( best >= 0 ) gates.push( { k: best, w: 0, xz: null } );

	}

	gates.sort( ( a, b ) => a.k - b.k );
	const gws = gates.map( g => g.w ), gxz = gates.map( g => g.xz );
	// `deck`: the run is on a deck above the ground: the car is put on the gate's own height (modes.js)
	return [ { id: D.id, name: D.name, intro: D.intro, len: Math.round( len ), pts, gates: gates.map( g => g.k ), gws, gxz, gw: D.gw, noArrows: true, gym: true, open: true, deck: true } ];

}
