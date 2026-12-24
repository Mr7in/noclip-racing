// Tabasalu kardirada's rules for the street builder: where the track's band lies, from its layout alone (no scene, no mesh; src/place-rules.js)
import { layout, HALF } from './tabasalu-layout.js';

// the centre line's points by 8 m cell, for "is ( x, z ) within r of the line"
export function band( T ) {

	const grid = new Map();
	for ( let i = 0; i < T.n; i ++ ) { const p = T.P[ i ], k = Math.floor( p[ 0 ] / 8 ) + ',' + Math.floor( p[ 1 ] / 8 ); let c = grid.get( k ); if ( ! c ) grid.set( k, c = [] ); c.push( p ); }
	const cx = T.P.reduce( ( a, p ) => a + p[ 0 ], 0 ) / T.n, cz = T.P.reduce( ( a, p ) => a + p[ 1 ], 0 ) / T.n;
	const on = ( x, z, r = HALF - 0.05 ) => {

		const a = Math.floor( x / 8 ), b = Math.floor( z / 8 ), R2 = r ** 2;
		for ( let i = a - 1; i <= a + 1; i ++ ) for ( let j = b - 1; j <= b + 1; j ++ ) { const c = grid.get( i + ',' + j ); if ( c ) for ( const p of c ) if ( ( p[ 0 ] - x ) ** 2 + ( p[ 1 ] - z ) ** 2 < R2 ) return true; }
		return false;

	};
	return { grid, cx, cz, on,
		covers: ( x, z ) => on( x, z, HALF + 1.5 ), // the map's own raceway road lies inside this band: roads.js leaves it out (the hidden predicate)
		site: ( x, z ) => Math.abs( x - cx ) < 300 && Math.abs( z - cz ) < 300 && on( x, z, HALF + 16 ) }; // the whole site: the map's guessed pavements along the raceway road are not drawn

}
export const TABASALU = band( layout().T );
