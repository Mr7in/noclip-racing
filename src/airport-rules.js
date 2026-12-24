// airport.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import { kicker, corridor } from './vigur-rules.js';
import MASK from './airport-mask.json';


// ---------- the cone course (world x east, z south) ----------
export function arc( out, cx, cz, r, a0, a1, step = 3 ) {

	const n = Math.max( 2, Math.ceil( Math.abs( a1 - a0 ) * r / step ) );
	for ( let i = 1; i <= n; i ++ ) { const a = ( a0 + ( a1 - a0 ) * i / n ) * Math.PI / 180; out.push( [ cx + Math.cos( a ) * r, cz + Math.sin( a ) * r ] ); }

}

// ---------- the cone courses ----------
// The old one on the empty concrete of the south apron (K), and a longer one in front of the terminal (apron M)
// that runs behind the tails of the three Baltic planes, under the west wing of the Estonian one and then under
// the noses of all three, between their nose gear and engines.
export const COURSES = {
	kymkaana: {
		tid: 'vigur-tll2', name: 'Lennujaama vigursõit', start: [ 6765, 2799 ], label: [ 'TLL VIGURSÕIT', 6880, 2812 ], gw: 12,
		intro: 'Järgi türkiissiniseid nooli maas\nSlaalom, tagasipööre, kaheksa ümber kahe posti, väike trampliin\nFinišis peatu kollases STOP-kastis: kell käib, kuni auto seisab\nIga maha sõidetud koonus: +1 sekund',
		slalom: [ 6790, 6815, 6840, 6865, 6890 ].map( x => [ x, 2790 ] ),
		donuts: [ [ 6960, 2818, 10 ], [ 6925, 2841, 11 ] ], // the figure eight: round the north pillar one way, the south one the other
		kickers: [ kicker( 6862, 2829, - 1, 0 ) ],
		labels: [ { text: '180°', x: 6992, z: 2783, dx: 1, dz: 0 }, { text: 'KAHEKSA', x: 6992, z: 2829, dx: - 1, dz: 0 }, { text: 'HÜPE', x: 6884, z: 2829, dx: - 1, dz: 0 } ],
		skip: ( x, z ) => x > 6772 && x < 6908 && z < 2806,
		points() {

			const P = [ [ 6765, 2799 ], [ 6778, 2799 ] ];
			this.slalom.forEach( ( [ x ], i ) => P.push( [ x, i % 2 ? 2783 : 2797 ] ) );
			P.push( [ 6915, 2789 ], [ 6950, 2783 ], [ 7012, 2783 ] );
			arc( P, 7012, 2806, 23, - 90, 90 );
			P.push( [ 6990, 2829 ], [ 6960, 2829 ] );
			arc( P, 6960, 2818, 11, 90, 450 ); // the figure eight: a full circle round the north pillar,
			P.push( [ 6943, 2829 ], [ 6925, 2829 ] );
			arc( P, 6925, 2841, 12, - 90, - 450 ); // then one the other way round the south pillar
			P.push( [ 6890, 2829 ], [ 6845, 2829 ], [ 6820, 2838 ], [ 6795, 2829 ], [ 6745, 2829 ] );
			arc( P, 6745, 2814, 15, 90, 270 );
			return P;

		},
	},
	terminal: {
		tid: 'vigur-terminal2', name: 'Terminali vigursõit', start: [ 3685, 2320 ], label: [ 'TERMINALI VIGURSÕIT', 3860, 2291 ], gw: 11, gh: 1.6,
		intro: 'Järgi türkiissiniseid nooli maas\nSlaalom, lennukite tiibade ja ninade alt läbi, täisring ümber posti, trampliin\nFinišis peatu kollases STOP-kastis: kell käib, kuni auto seisab\nIga maha sõidetud koonus: +1 sekund',
		kickers: [ kicker( 3765, 2120, - 1, 0 ) ],
		labels: [ { text: '180°', x: 3945, z: 2320, dx: 1, dz: 0 }, { text: '360°', x: 3900, z: 2120, dx: - 1, dz: 0 }, { text: 'HÜPE', x: 3788, z: 2120, dx: - 1, dz: 0 }, { text: 'SLAALOM', x: 3660, z: 2150, dx: 0, dz: 1 } ],
		slalom: [ ...[ 3715, 3740, 3765, 3790, 3815, 3840 ].map( x => [ x, 2320 ] ), ...[ 3660, 3660, 3660, 3660, 3660 ].map( ( x, i ) => [ x, 2265 - i * 25 ] ) ],
		donuts: [ [ 3850, 2131, 11 ] ],
		skip: ( x, z ) => ( x > 3700 && x < 3855 && z > 2305 ) || ( x < 3675 && z > 2150 && z < 2280 ),
		points() {

			const P = [ [ 3685, 2320 ], [ 3697, 2320 ] ];
			// slalom east along the south side
			this.slalom.slice( 0, 6 ).forEach( ( [ x ], i ) => P.push( [ x, i % 2 ? 2314 : 2326 ] ) );
			P.push( [ 3870, 2320 ], [ 3920, 2320 ], [ 3965, 2320 ] );
			arc( P, 3990, 2290, 30, 90, - 90 ); // hairpin at the east end
			// back west right behind the tails, then north under the west wing of the first plane
			P.push( [ 3950, 2262 ], [ 3900, 2262 ], [ 3850, 2262 ], [ 3800, 2262 ], [ 3780, 2262 ], [ 3770, 2257 ], [ 3767, 2248 ], [ 3767, 2238 ], [ 3768, 2229 ], [ 3774, 2223 ] );
			// east under the noses of all three
			P.push( [ 3790, 2223 ], [ 3820, 2223 ], [ 3850, 2223 ], [ 3880, 2223 ], [ 3920, 2223 ], [ 3950, 2223 ], [ 3972, 2215 ], [ 3985, 2195 ], [ 3985, 2150 ] );
			arc( P, 3955, 2150, 30, 0, - 90 );
			// west along the north side with a full circle round the pylon
			P.push( [ 3920, 2120 ], [ 3885, 2120 ], [ 3850, 2120 ] );
			arc( P, 3850, 2131, 11, - 90, - 450 );
			P.push( [ 3810, 2120 ], [ 3760, 2120 ], [ 3700, 2120 ] );
			arc( P, 3680, 2140, 20, - 90, - 180 );
			// slalom south along the west side, back round to the start
			this.slalom.slice( 6 ).reverse().forEach( ( [ , z ], i ) => P.push( [ i % 2 ? 3654 : 3666, z ] ) );
			P.push( [ 3660, 2285 ], [ 3660, 2300 ] );
			arc( P, 3680, 2300, 20, 180, 90 );
			return P;

		},
	},
};
// smooth (Chaikin) and resample at 3 m, starting at the start line
export const pathCache = {};
export function coursePath( id ) {

	if ( pathCache[ id ] ) return pathCache[ id ];
	const D = COURSES[ id ];
	let Q = D.points();
	for ( let it = 0; it < 2; it ++ ) {

		const R = [];
		for ( let i = 0; i < Q.length; i ++ ) {

			const a = Q[ i ], b = Q[ ( i + 1 ) % Q.length ];
			R.push( [ a[ 0 ] * 0.75 + b[ 0 ] * 0.25, a[ 1 ] * 0.75 + b[ 1 ] * 0.25 ], [ a[ 0 ] * 0.25 + b[ 0 ] * 0.75, a[ 1 ] * 0.25 + b[ 1 ] * 0.75 ] );

		}

		Q = R;

	}

	let k0 = 0, bd = Infinity;
	Q.forEach( ( q, i ) => { const d = ( q[ 0 ] - D.start[ 0 ] ) ** 2 + ( q[ 1 ] - D.start[ 1 ] ) ** 2; if ( d < bd ) { bd = d; k0 = i; } } );
	Q = Q.slice( k0 ).concat( Q.slice( 0, k0 ) );
	const out = [];
	let carry = 0;
	for ( let i = 0; i < Q.length; i ++ ) {

		const a = Q[ i ], b = Q[ ( i + 1 ) % Q.length ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
		let s = carry;
		while ( s < L ) { out.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * s / L, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * s / L ] ); s += 3; }
		carry = s - L;

	}

	return ( pathCache[ id ] = out );

}

// the courses' lanes: no street furniture of the map stands in them (main.js placeClear, as vanasadam.js sadamClear)
export let clearFn = null;
export function gymClear( x, z ) { return ( clearFn || ( clearFn = corridor( Object.keys( COURSES ).map( coursePath ), 6.5 ) ) )( x, z ); }

// ---- the airport's own paving (runway, taxiways, aprons): a mask of 1 m cells. It is a file (src/airport-mask.json, run lengths), not drawn here: the class used to
// stroke it on a canvas, which the street builder cannot do off the main thread, and which no two browsers fill quite alike. scripts/airport/mask.py makes the file.
export const X0 = 3300, Z0 = 1900, MW = 4300, MH = 1100; // paving mask: 1 m cells
let PAVING = null;
export const maskNow = () => PAVING;
export function buildPaving() { if ( PAVING ) return PAVING; const M = new Uint8Array( MW * MH ); let i = 0, v = 0; for ( const n of MASK.runs ) { if ( v ) M.fill( 1, i, i + n ); i += n; v ^= 1; } return PAVING = M; }
// for roads.js (`roads.over`): where the airport lays its own paving, so the map's paved areas under it are left out. The mask is made on the first question;
// a piece whose box misses the airport's box is not asked at all.
export const over = {
	near: flat => { let a = Infinity, b = - Infinity, c = Infinity, d = - Infinity; for ( let k = 0; k < flat.length; k += 2 ) { a = Math.min( a, flat[ k ] ); b = Math.max( b, flat[ k ] ); c = Math.min( c, flat[ k + 1 ] ); d = Math.max( d, flat[ k + 1 ] ); } return b > X0 && a < X0 + MW && d > Z0 && c < Z0 + MH; },
	at: ( x, z ) => { if ( ! ( x > X0 && x < X0 + MW && z > Z0 && z < Z0 + MH ) ) return false; const M = PAVING || buildPaving(), i = Math.floor( x - X0 ), j = Math.floor( z - Z0 ); return i >= 0 && j >= 0 && i < MW && j < MH && M[ j * MW + i ] > 0; }
};
