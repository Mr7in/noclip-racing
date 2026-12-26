// Where no parked car may stand, besides the bus depot (main.js: roads.parked.keepOut). Pure, so node tests can read it
// (scripts/nopark-test.mjs).
//   - in front of every car wash: the traced cars (public/paint, `c`) are whatever stood there on the photo's day, so one stood
//     across the way out of the Circle K at Tammsaare / Sõpruse (Martin, 19 Dec 2026);
//   - HAND: cars the photo caught driving through a way in, taken out one by one: [ x, z, radius ].
export const HAND = [
	[ - 2181.97, 3493.63, 4 ], // Circle K Tammsaare / Sõpruse: the way in from Sõpruse pst
];

const FRONT = [ 10, 6, 1 ]; // metres kept free before an open end, by kind: drive-through, self-service, hand wash

// w: an entry of src/wash-data.json; ( x, z ) the middle of a parked car
export function beforeWash( w, x, z ) {

	const dx = x - w.c[ 0 ], dz = z - w.c[ 1 ];
	if ( Math.abs( dx ) > 45 || Math.abs( dz ) > 45 ) return false;
	const a = dx * w.u[ 0 ] + dz * w.u[ 1 ], c = - dx * w.u[ 1 ] + dz * w.u[ 0 ], f = FRONT[ w.t ];
	return Math.abs( c ) < w.w / 2 + 1 && a > - w.l / 2 - f && a < w.l / 2 + ( w.thru || w.t === 2 ? f : 0 );

}

// in front of the fire station's and the ambulance garage's doors, and in the bays (src/rescue-core.js, 26 Dec 2026): [ x, z of the site's corner, its axis, s0, s1, t0, t1 ]
const DOORS = [ [ - 1448.23, 554.57, 0.841, - 0.541, 1, 49, - 7, 14 ], [ - 1828, 3838, 0.816, 0.579, 36, 55, - 2, 24 ] ];
export const beforeDoors = ( x, z ) => DOORS.some( ( [ ox, oz, ux, uz, s0, s1, t0, t1 ] ) => { const dx = x - ox, dz = z - oz, s = dx * ux + dz * uz, t = - dx * uz + dz * ux; return s > s0 && s < s1 && t > t0 && t < t1; } );

export function noPark( washes, x, z ) {

	if ( beforeDoors( x, z ) ) return true;

	for ( const h of HAND ) if ( Math.hypot( h[ 0 ] - x, h[ 1 ] - z ) < h[ 2 ] ) return true;
	for ( const w of washes ) if ( beforeWash( w, x, z ) ) return true;
	return false;

}
