// vanasadam.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import { kicker, corridor } from './vigur-rules.js';
import { shipW, STERN } from './silja-rules.js';


// ---------- the cone course: a frame along the yard's lanes ----------
export const YC = [ 1965, - 890 ], YU = [ 0.658, - 0.752 ], YV = [ 0.752, 0.658 ];
export const yard = ( u, v ) => [ YC[ 0 ] + u * YU[ 0 ] + v * YV[ 0 ], YC[ 1 ] + u * YU[ 1 ] + v * YV[ 1 ] ];
export function arc( out, cu, cv, r, a0, a1, step = 3 ) {

	const n = Math.max( 2, Math.ceil( Math.abs( a1 - a0 ) * Math.PI / 180 * r / step ) );
	for ( let i = 1; i <= n; i ++ ) { const a = ( a0 + ( a1 - a0 ) * i / n ) * Math.PI / 180; out.push( [ cu + Math.cos( a ) * r, cv + Math.sin( a ) * r ] ); }

}

// Martin, 6 Dec 2026: the course goes on board. From the yard it runs west to Silja Europa's linkspan, up the ramp through the
// stern door, a slalom down the car deck, a U-turn at its forward end, back out and over the yard to the start. Lanes on board at
// ship frame z +6 (in, the east side) and -6 (out), through the door at +2.5 / -2.5 (the door is 9.2 m wide).
export const SHIP_SL = [ 30, 45, 60, 75 ]; // slalom pylons on the car deck, metres forward of the transom, on the in-lane
export const SADAM_COURSE = {
	id: 'vigur-sadam', name: 'Sadama vigursõit', label: 'SADAMA VIGURSÕIT', gw: 11, // (ids before 13 Dec 2026: sadam, sadam-laev; their boards stay)
	intro: 'Järgi türkiissiniseid nooli maas, ka laevas\nSlaalom ja täisring kail, siis Silja Europa autotekile ja tagasi\nFinišis peatu kollases STOP-kastis: kell käib, kuni auto seisab\nIga maha sõidetud koonus: +1 sekund',
	slalom: [ - 6, 6, 18 ].map( u => [ u, 26 ] ), // (the pylon at -18 stood in what is now the stop box)
	kickers: [ kicker( 1830, - 754.3, 1, - 0.033 ) ], // on the quay, on the way back from the ship
	donuts: [ [ - 8, - 8, 10 ] ],
	ship: SHIP_SL.map( ( x, i ) => shipW( STERN + x, 6 - ( i % 2 ? 1.6 : - 1.6 ) ) ),
	// world points of the lap
	points() {

		const Y = [ [ - 30, 26 ], [ - 26, 26 ] ];
		this.slalom.forEach( ( [ u ], i ) => Y.push( [ u, i % 2 ? 20 : 32 ] ) );
		Y.push( [ 28, 26 ] );
		arc( Y, 30, 4, 22, 90, - 90 );                 // hairpin round the north-east end
		Y.push( [ 15, - 18 ], [ 2, - 18 ] );
		arc( Y, - 8, - 8, 10, - 90, - 450 );           // a full circle round the pylon
		Y.push( [ - 20, - 18 ], [ - 35, - 18 ] );
		const P = Y.map( ( [ u, v ] ) => yard( u, v ) );
		// round the south tip of the berths' basin (it reaches to z -785) to the linkspan, in through the door on the east lane,
		// down the deck past the slalom pylons
		const S = ( x, z ) => P.push( shipW( STERN + x, z ) );
		P.push( [ 1885, - 808 ], [ 1810, - 774 ], [ 1730, - 768 ], [ 1700, - 768 ] );
		S( - 66, 2.5 ); S( - 52, 2.5 ); S( - 40, 2.5 ); S( - 26, 2.5 ); S( - 12, 2.5 ); S( 2, 2.5 ); S( 8, 2.5 ); S( 20, 6 );
		SHIP_SL.forEach( ( x, i ) => S( x, 6 + ( i % 2 ? 1.6 : - 1.6 ) ) ); // passing on the other side of each pylon
		S( 90, 6 ); S( 104, 6 );
		// the U-turn at the forward end (radius 6 round frame x STERN + 110)
		const T = [];
		arc( T, 110, 0, 6, 90, - 90, 2 );
		T.forEach( ( [ x, z ] ) => S( x, z ) );
		S( 100, - 6 ); S( 60, - 6 ); S( 20, - 6 ); S( 8, - 2.5 ); S( 2, - 2.5 ); S( - 12, - 2.5 ); S( - 26, - 2.5 ); S( - 40, - 2.5 ); S( - 56, - 2.5 ); S( - 72, - 2.5 );
		// out on the west lane, round south of the way in and back up the yard to the start
		P.push( [ 1690, - 750 ], [ 1760, - 752 ], [ 1880, - 756 ], [ 1950, - 780 ], [ 1960, - 820 ] );
		P.push( yard( - 45, 26 ) );
		return P;

	},
};

export let pathCache = null;
export function coursePath() {

	if ( pathCache ) return pathCache;
	let Q = SADAM_COURSE.points();
	const st = yard( - 30, 26 );
	for ( let it = 0; it < 2; it ++ ) {

		const R = [];
		for ( let i = 0; i < Q.length; i ++ ) {

			const a = Q[ i ], b = Q[ ( i + 1 ) % Q.length ];
			R.push( [ a[ 0 ] * 0.75 + b[ 0 ] * 0.25, a[ 1 ] * 0.75 + b[ 1 ] * 0.25 ], [ a[ 0 ] * 0.25 + b[ 0 ] * 0.75, a[ 1 ] * 0.25 + b[ 1 ] * 0.75 ] );

		}

		Q = R;

	}

	// start at the first point, world coordinates, resampled at 3 m
	let k0 = 0, bd = Infinity;
	Q.forEach( ( q, i ) => { const d = ( q[ 0 ] - st[ 0 ] ) ** 2 + ( q[ 1 ] - st[ 1 ] ) ** 2; if ( d < bd ) { bd = d; k0 = i; } } );
	Q = Q.slice( k0 ).concat( Q.slice( 0, k0 ) );
	const out = [];
	let carry = 0;
	for ( let i = 0; i < Q.length; i ++ ) {

		const a = Q[ i ], b = Q[ ( i + 1 ) % Q.length ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
		let s = carry;
		while ( s < L ) { out.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * s / L, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * s / L ] ); s += 3; }
		carry = s - L;

	}

	return ( pathCache = out );

}

// the course's lane (gw 11 m) and a metre either side: no street furniture of the map stands in it (main.js placeClear)
export let clearFn = null;
export function sadamClear( x, z ) { return ( clearFn || ( clearFn = corridor( [ coursePath() ], 6.5 ) ) )( x, z ); }
