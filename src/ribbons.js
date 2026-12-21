// Where the base map's carriageway polygon (area type 4) lies under a street's own ribbon it is left out, and round that it is laid in metre pieces.
// Its triangles, up to 6 m long, ran straight from higher ground beside a street over the street's outer lane, 0.15..0.3 m over the ribbon: a lip
// across the lane (2747,1359; -4339,5368; 1927,1926; map health, 19 Dec 2026).
import { widthFn } from './road-profile.js';
export const INSET = 0.3; // metres inside the ribbon's edge where the mask starts (a crack between two ribbons stays 0.6 m wide in it, so no cell misses it)
const R = 2; // sub-cells a metre
// the half metre cells of a chunk ( side N metres, cell( x, z ) -> [ i, j ] ) that lie inside the drawn asphalt of a car street on the ground; null: none.
// inset: metres inside the drawn edge; round: whole joints and half a metre past a way's ends (a wheel on the outside of a bend, lane-cap.js); skip( way ): true for a way that is not drawn;
// surfaced: only the streets of setts, gravel, sand or grass (OSM `surface`) instead of the asphalt ones
export function ribbonMask( ways, cell, N, skip = null, inset = INSET, round = false, surfaced = false ) {

	const M = N * R;
	let out = null;
	for ( const w of ways || [] ) {

		if ( w[ 0 ] > 3 || w[ 4 ] || ! w[ 6 ] !== ! surfaced || w[ 10 ] || ! w[ 9 ] || w[ 7 ].length < 4 || skip && skip( w ) ) continue;
		const f = w[ 7 ], wAt = widthFn( w ), n = f.length;
		let s = w[ 11 ] ? w[ 11 ][ 1 ] : 0;
		for ( let k = 0; k + 3 < n; k += 2 ) {

			const [ a0, b0 ] = cell( f[ k ], f[ k + 1 ] ), [ a1, b1 ] = cell( f[ k + 2 ], f[ k + 3 ] ), dx = a1 - a0, dy = b1 - b0, l = Math.hypot( dx, dy ), s0 = s;
			s += l;
			if ( l < 0.01 ) continue;
			const hA = ( wAt ? wAt( s0 ) : w[ 1 ] ) / 2 - inset, hB = ( wAt ? wAt( s ) : w[ 1 ] ) / 2 - inset, h = Math.max( hA, hB );
			if ( h <= 0 ) continue;
			const i0 = Math.max( 0, Math.floor( ( Math.min( a0, a1 ) - h ) * R ) ), i1 = Math.min( M - 1, Math.ceil( ( Math.max( a0, a1 ) + h ) * R ) );
			const j0 = Math.max( 0, Math.floor( ( Math.min( b0, b1 ) - h ) * R ) ), j1 = Math.min( M - 1, Math.ceil( ( Math.max( b0, b1 ) + h ) * R ) );
			for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

				const px = ( i + 0.5 ) / R - a0, py = ( j + 0.5 ) / R - b0, t0 = ( px * dx + py * dy ) / ( l * l );
				if ( Math.max( - t0, t0 - 1 ) * l > ( ( t0 < 0 ? k === 0 : k + 5 >= n ) ? ( round ? 0.5 : 0 ) : round ? Infinity : 0.3 ) ) continue; // (a ribbon ends square; a round joint reached past the end of a way whose last piece is short: a hole at 2982,1436)
				const t = t0 < 0 ? 0 : t0 > 1 ? 1 : t0, q = hA + ( hB - hA ) * t;
				if ( q > 0 && ( px - dx * t ) ** 2 + ( py - dy * t ) ** 2 <= q * q ) ( out || ( out = new Uint8Array( M * M ) ) )[ j * M + i ] = 1;

			}

		}

	}
	return out;

}
// the same as a test of a point ( cell coordinates )
export const inMask = ( mask, N ) => ( a, b ) => { const i = Math.floor( a * R ), j = Math.floor( b * R ), M = N * R; return i >= 0 && j >= 0 && i < M && j < M && mask[ j * M + i ] === 1; };
// every cell of the mask the square ( a..a+s, b..b+s ) touches
export const fullMask = ( mask, N ) => ( a, b, s ) => {

	const M = N * R, i0 = Math.floor( a * R + 1e-3 ), i1 = Math.ceil( ( a + s ) * R - 1e-3 ) - 1, j0 = Math.floor( b * R + 1e-3 ), j1 = Math.ceil( ( b + s ) * R - 1e-3 ) - 1;
	if ( i0 < 0 || j0 < 0 || i1 >= M || j1 >= M ) return false;
	for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) if ( ! mask[ j * M + i ] ) return false;
	return true;

};
