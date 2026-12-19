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

export function noPark( washes, x, z ) {

	for ( const h of HAND ) if ( Math.hypot( h[ 0 ] - x, h[ 1 ] - z ) < h[ 2 ] ) return true;
	for ( const w of washes ) if ( beforeWash( w, x, z ) ) return true;
	return false;

}
