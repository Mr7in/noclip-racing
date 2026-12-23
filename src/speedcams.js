import CAMS from './speedcams.json' with { type: 'json' };

// The real speed cameras (Martin, 23 Dec 2026): the Transport Administration's register, scripts/speedcams/build.py.
// A row: [ name, x, z (the cabin), yaw (the lens looks at the traffic it measures), axis x, axis z, limit km/h ].
// Before, the cabins of the west stood by the road as plain furniture: the game's own list ( game.json ) was made for the first map and knew twelve,
// so those flashed nobody and stood on no map.
export { CAMS };

// The game's list, d.cams: a car within 16 m of [ x, z ] is caught. A player's best speeds are kept by index, so the old twelve stay where they are
// and the new ones only follow. Names and limits are for the big map.
// 7..11 are places the first build made up (no cabin there, none in the register): they still count, the map does not show them.
const GUESSED = new Set( [ 7, 8, 9, 10, 11 ] ), OLD = 12;
export function applyCams( d ) {

	d.cams = d.cams.slice( 0, OLD ).map( c => c.slice( 0, 2 ) );
	const taken = new Set();
	for ( const [ name, x, z, , ax, az, lim ] of CAMS ) {

		let i = - 1, best = 40;
		for ( let k = 0; k < OLD && k < d.cams.length; k ++ ) { const c = d.cams[ k ], q = Math.hypot( c[ 0 ] - x, c[ 1 ] - z ); if ( q < best && ! GUESSED.has( k ) && ! taken.has( k ) ) { best = q; i = k; } }
		if ( i < 0 ) i = d.cams.push( [ ax, az ] ) - 1;
		taken.add( i ); d.cams[ i ][ 2 ] = name; d.cams[ i ][ 3 ] = lim;

	}

	d.cams.forEach( ( c, i ) => { if ( GUESSED.has( i ) ) c[ 4 ] = true; } );
	return d;

}

// The cabins themselves, prop 4 of a chunk's furniture ( d.p: type, x, z, yaw, ... ): the map's own copies near a real camera go (some stood twice, some
// looked away from the traffic), the real one stands in its place. (e0, n0): the chunk's south-west corner.
export function camProps( d, e0, n0 ) {

	if ( d.camsSet ) return;
	d.camsSet = true;
	const x0 = e0 - 542000, z1 = 6589000 - n0, near = CAMS.filter( c => c[ 1 ] > x0 - 60 && c[ 1 ] < x0 + 310 && c[ 2 ] < z1 + 60 && c[ 2 ] > z1 - 310 );
	if ( ! near.length ) return;
	const P = d.p || [], out = [];
	for ( let k = 0; k < P.length; k += 4 ) if ( P[ k ] !== 4 || ! near.some( c => Math.hypot( c[ 1 ] - P[ k + 1 ], c[ 2 ] - P[ k + 2 ] ) < 40 ) ) out.push( P[ k ], P[ k + 1 ], P[ k + 2 ], P[ k + 3 ] );
	for ( const c of near ) if ( c[ 1 ] >= x0 && c[ 1 ] < x0 + 250 && c[ 2 ] <= z1 && c[ 2 ] > z1 - 250 ) out.push( 4, c[ 1 ], c[ 2 ], c[ 3 ] );
	d.p = out;

}
