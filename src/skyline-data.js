// Tallinn's marks as they are seen from kilometres away (Martin, 26 Dec 2026: "peab ... paistma välja kaugele", "väga kaugelt"): plain bodies with the
// real outline and the real colours, for src/skyline.js. No three.js in here (scripts/skyline-test.mjs). x, z, y as in the game, y over the sea.
// lathe: [ sides, turn, dx, dz, [ [ radius, y ], ... ], colour of each part or one ]; box: [ dx, dz, half width, half depth, heading, y0, y1, colour ]
const G = 0x84c2a6, B = 0x7f6853, D = 0x5f7068, P8 = Math.PI / 8, P4 = Math.PI / 4;
export const MARKS = [
	{ id: 'oleviste', foot: 40, x: 434, z: - 511, r: 38,
		box: [ [ - 26.1, - 4.8, 7.8, 7.8, 0, 8, 72.8, 0xe4decf ], [ 6, - 5, 26, 14, 0, 8, 41, 0xe2dccd ], [ 2, - 4.4, 18, 5, 0, 41, 53, 0x74737a ] ],
		lathe: [ [ 8, P8, - 26.15, - 4.8, [ [ 8.6, 72.8 ], [ 8.4, 73.6 ], [ 6.6, 74 ], [ 5.3, 82.9 ], [ 3.2, 101.5 ], [ 2.55, 108.4 ], [ 1.62, 118 ], [ 0, 137 ] ], [ 0x3d4442, D, G, B, G, B, G ] ],
			...[ [ - 1, - 1 ], [ 1, - 1 ], [ - 1, 1 ], [ 1, 1 ] ].map( ( [ a, b ] ) => [ 4, 0, - 26.15 + a * 7, - 4.8 + b * 7, [ [ 1.2, 73.4 ], [ 0.7, 76 ], [ 0, 83.6 ] ], G ] ) ] },
	{ id: 'niguliste', foot: 40, x: 151, z: 93, r: 41, box: [ [ - 26, - 1.5, 8, 8, - 7, 20, 75.4, 0xddd6c6 ], [ 6, 2, 26, 12, - 7, 20, 44, 0xb06a48 ] ],
		lathe: [ [ 8, P8, - 26, - 1.6, [ [ 8.4, 75.4 ], [ 5.8, 80.4 ], [ 4.1, 83.2 ], [ 4, 94.5 ], [ 2.7, 97.5 ], [ 2.7, 104 ], [ 1.9, 105.2 ], [ 1.4, 109.4 ], [ 0, 123 ] ], [ 0x434946, 0x434946, 0x434946, 0x434946, 0x434946, 0x434946, 0x434946, 0x76836c ] ] ] },
	{ id: 'raekoda', foot: 30, x: 294, z: - 31, r: 22, lathe: [ [ 8, 0, 15, 5, [ [ 2.5, 26 ], [ 2.4, 55 ], [ 1.7, 57 ], [ 1.4, 64 ], [ 0.85, 70 ], [ 0, 77 ] ], [ 0xc3beb3, 0x4c4c42, 0x4c4c42, 0x4c4c42, 0x4c4c42 ] ] ] },
	{ id: 'toomkirik', foot: 46, x: - 56, z: - 33, r: 38, box: [ [ - 22.9, - 1.8, 7, 7, 0, 46, 79, 0xecebe5 ] ],
		lathe: [ [ 8, P8, - 22.9, - 1.8, [ [ 7.1, 79 ], [ 5.4, 81 ], [ 5.7, 83.4 ], [ 3.5, 86.4 ], [ 3.4, 94.8 ], [ 2.8, 97 ], [ 1.5, 100.4 ], [ 0, 113 ] ], 0x474441 ] ] },
	{ id: 'kaarli', foot: 24, x: - 52, z: 533, r: 34, box: [ [ - 20, 18.1, 4.1, 4.1, 22, 24, 66, 0xb9ad9c ], [ - 26.4, 2.3, 4.1, 4.1, 22, 24, 66, 0xb9ad9c ] ],
		lathe: [ [ - 20, 18.1 ], [ - 26.4, 2.3 ] ].map( ( [ a, b ] ) => [ 8, P8, a, b, [ [ 4.4, 66 ], [ 2.5, 69 ], [ 1.9, 73.6 ], [ 0, 89.5 ] ], 0x5b4a44 ] ) },
	{ id: 'nevski', foot: 43, x: - 46, z: 113, r: 29, lathe: [ [ 12, 0, 1.8, - 0.1, [ [ 6, 46 ], [ 6, 72 ], [ 6.6, 75 ], [ 5, 80 ], [ 1.5, 85 ], [ 0, 91 ] ], [ 0xc89a78, 0x3b3a3c, 0x3b3a3c, 0x3b3a3c, 0x3b3a3c ] ] ] },
	{ id: 'pyhavaimu', foot: 12, x: 325, z: - 157, r: 28, lathe: [ [ 8, 0, - 20, 10.6, [ [ 2.5, 26 ], [ 2.5, 46 ], [ 1.5, 50 ], [ 1.2, 58 ], [ 0, 65 ] ], [ 0xecebe6, 0x5f5049, 0x5f5049, 0x7fa89c ] ] ] },
	// the power station's chimney by the harbour (Energia avastuskeskus)
	{ id: 'korsten', foot: 5, x: 601, z: - 891, r: 7, lathe: [ [ 12, 0, - 0.9, 0, [ [ 5.3, 3 ], [ 5.1, 11.6 ], [ 4.4, 12.4 ], [ 3.7, 52 ], [ 3.3, 76 ], [ 4.1, 76.7 ], [ 3.3, 77.2 ], [ 3.05, 88.2 ], [ 3.9, 88.7 ], [ 3.05, 89.2 ], [ 3.1, 93 ], [ 0, 93 ] ],
		[ 0x9a7665, 0x8a6858, 0xb68471, 0xc89078, 0x4a3f39, 0x4a3f39, 0xca8d74, 0x4a3f39, 0x4a3f39, 0x9c6450, 0x2a2320 ] ] ] },
	// the TV tower: src/teletorn-tower.js, heights + 24
	{ id: 'teletorn', foot: 29, x: 8307, z: - 3940, r: 0, lathe: [ [ 16, 0, 0, 0, [ [ 7.7, 30 ], [ 5.9, 80 ], [ 4.7, 130 ], [ 4.2, 174 ], [ 4.8, 175 ], [ 4.8, 182 ], [ 11.2, 190.4 ], [ 16.8, 192.3 ], [ 17, 194.2 ], [ 16.3, 194.3 ], [ 16.2, 197.4 ], [ 17, 197.7 ], [ 17, 199 ], [ 12, 199.3 ], [ 12.1, 202.6 ],
		[ 6.6, 203 ], [ 6, 207 ], [ 3.1, 216 ], [ 2.1, 217.6 ], [ 2.1, 233 ], [ 2, 245 ], [ 1.9, 259 ], [ 1.5, 272 ], [ 1.45, 286 ], [ 1.4, 296 ], [ 0.85, 314 ], [ 0.5, 324 ], [ 0.12, 338 ] ],
		[ 0xa39e92, 0xa39e92, 0xa39e92, 0x7d7b73, 0x7d7b73, 0x4a4f50, 0xb9b5a8, 0xd9d6cc, 0xb9b5a8, 0x33434a, 0x97948a, 0xc9c5b9, 0xc4b998, 0x6a7f88, 0xaeb5b8, 0xa84a32, 0xa84a32, 0xa84a32, 0xa84a32, 0xe8e6e0, 0xa84a32, 0xe8e6e0, 0xa84a32, 0xe8e6e0, 0xa84a32, 0xc46a55, 0xe8e6e0 ] ] ] },
	{ id: 'lasnamae', foot: 43, x: 5647, z: - 1664, r: 24, lathe: [ [ 12, 0, 3.6, 0.4, [ [ 5.4, 46 ], [ 5.4, 70 ], [ 5.8, 73 ], [ 3.4, 78 ], [ 0, 84 ] ], [ 0xe9e4d8, 0x5d7f86, 0x5d7f86, 0x5d7f86 ] ] ] },
	{ id: 'jyri', foot: 43, x: 10477, z: 8441, r: 21, lathe: [ [ 8, 0, - 15.2, 4.6, [ [ 3, 43 ], [ 3, 62 ], [ 0, 78 ] ], [ 0xe9e6de, 0x5c5650 ] ] ] },
	{ id: 'maardu', foot: 40, x: 15861, z: - 5593, r: 16, lathe: [ [ 8, 0, - 8.3, 3.7, [ [ 3, 40 ], [ 3, 60 ], [ 0, 75 ] ], [ 0xe9e6de, 0x5c5650 ] ] ] },
];
export const FAR_AT = 2800, LITE_AT = 700; // where the place's own model hands over: from Kõrge up, on the light tiers
export const IDS = new Set( MARKS.map( m => m.id ) );

// The far blocks (25 m cells, src/farcity.js) and the horizon's table (50 m cells) have the towers in them as boxes tens of metres wide: a pale tower block stood
// where the chimney is. A cell that a mark's spire stands in is no higher than the roofs round it. x, z: the cell's middle, w its width; null: leave it
const AXES = MARKS.filter( m => m.id !== 'teletorn' ).flatMap( m => m.lathe.map( l => [ m.x + l[ 2 ], m.z + l[ 3 ], m.foot + 16 ] ) );
export const cap = ( x, z, w ) => { for ( const a of AXES ) if ( Math.abs( x - a[ 0 ] ) < w * 0.5 + 7 && Math.abs( z - a[ 1 ] ) < w * 0.5 + 7 ) return a[ 2 ]; return null; };

// what stands highest on the line between the eye and a mark, so a hill or a wood hides the foot: [ its top, how far ] a mark. Not an angle: a camera that
// climbs sees over it at once, without a new table (H: horizon-core.js decode)
export function blocks( H, E, N, eye, o, R2 ) {

	const { nx, ny, cell, e0, n0, what, top } = H;
	const out = new Float32Array( ( o.marks || [] ).length * 2 );
	( o.marks || [] ).forEach( ( [ me, mn ], k ) => {

		const x = me - E, y = mn - N, d = Math.hypot( x, y ), ux = x / d, uy = y / d; let best = - 9; out[ k * 2 ] = - 9; out[ k * 2 + 1 ] = 1;
		for ( let s = o.near; s < d - 120; s += Math.max( cell * 0.7, s * 0.006 ) ) {

			const i = Math.floor( ( E + ux * s - e0 ) / cell ), j = Math.floor( ( N + uy * s - n0 ) / cell );
			if ( i < 0 || j < 0 || i >= nx || j >= ny ) continue;
			const c = j * nx + i, w = what[ c ];
			if ( w >= 254 || ( w & 64 && s < o.houses ) ) continue;
			const t = ( top[ c ] - 2 - s * s / R2 - eye ) / s; if ( t > best ) { best = t; out[ k * 2 ] = top[ c ] - 2 - s * s / R2; out[ k * 2 + 1 ] = s; }

		}
	} );
	return out;

}

// one mesh of all: p = [ radius, y ], d = the part's axis and the corner's way out from it, n, c (sRGB hex), at = [ x, z, mark ]
export function build() {

	const p = [], d = [], n = [], c = [], at = [], idx = [];
	MARKS.forEach( ( m, k ) => {

		const quad = ( Q, N, col ) => { const b = p.length / 2; for ( const q of Q ) { p.push( q[ 0 ], q[ 1 ] ); d.push( q[ 2 ], q[ 3 ], q[ 4 ], q[ 5 ] ); n.push( ...N ); c.push( col ); at.push( m.x, m.z, k ); } for ( let i = 1; i + 1 < Q.length; i ++ ) idx.push( b, b + i, b + i + 1 ); };
		for ( const [ s, t, dx, dz, P, col ] of m.lathe || [] ) for ( let j = 0; j + 1 < P.length; j ++ ) for ( let i = 0; i < s; i ++ ) {

			const a = t + i / s * Math.PI * 2, b = t + ( i + 1 ) / s * Math.PI * 2, h = ( a + b ) / 2, [ r0, y0 ] = P[ j ], [ r1, y1 ] = P[ j + 1 ], l = Math.hypot( y1 - y0, r0 - r1 ) || 1;
			const v = ( r, y, g ) => [ r, y, dx, dz, Math.sin( g ), Math.cos( g ) ];
			quad( [ v( r0, y0, a ), v( r0, y0, b ), v( r1, y1, b ), v( r1, y1, a ) ], [ Math.sin( h ) * ( y1 - y0 ) / l, ( r0 - r1 ) / l, Math.cos( h ) * ( y1 - y0 ) / l ], Array.isArray( col ) ? col[ j ] : col );

		}
		for ( const [ dx, dz, w, q, deg, y0, y1, col ] of m.box || [] ) {

			const g = deg * Math.PI / 180, C = [ [ - w, - q ], [ w, - q ], [ w, q ], [ - w, q ] ].map( ( [ a, b ] ) => { const x = a * Math.cos( g ) + b * Math.sin( g ), z = - a * Math.sin( g ) + b * Math.cos( g ), l = Math.hypot( x, z ); return [ l, x / l, z / l ]; } );
			const v = ( i, y ) => [ C[ i & 3 ][ 0 ], y, dx, dz, C[ i & 3 ][ 1 ], C[ i & 3 ][ 2 ] ];
			for ( let i = 0; i < 4; i ++ ) { const f = [ [ 0, - 1 ], [ 1, 0 ], [ 0, 1 ], [ - 1, 0 ] ][ i ], N = [ f[ 0 ] * Math.cos( g ) + f[ 1 ] * Math.sin( g ), 0, - f[ 0 ] * Math.sin( g ) + f[ 1 ] * Math.cos( g ) ]; quad( [ v( i + 1, y0 ), v( i, y0 ), v( i, y1 ), v( i + 1, y1 ) ], N, col ); }
			quad( [ v( 3, y1 ), v( 2, y1 ), v( 1, y1 ), v( 0, y1 ) ], [ 0, 1, 0 ], col );

		}

	} );
	return { p, d, n, c, at, idx };

}
