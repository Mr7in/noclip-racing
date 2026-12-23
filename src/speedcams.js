import CAMS from './speedcams.json' with { type: 'json' };

// The real speed cameras (Martin, 23 Dec 2026): the Transport Administration's register, scripts/speedcams/build.py.
// A row: [ name, x, z (the cabin), yaw (the lens looks at the traffic it measures), axis x, axis z, limit km/h ].
// Before, the cabins of the west stood by the road as plain furniture: the game's own list ( game.json ) was made for the first map and knew twelve,
// so those flashed nobody and stood on no map.
export { CAMS };

// The game's list, d.cams: a car within 16 m of [ x, z ] is caught. A player's best speeds are kept by index, so an index never changes its camera: the
// first build's twelve keep theirs and the new ones follow. Seven of the twelve are no real camera (Martin, 23 Dec 2026: only where they stand in real
// life): 7..11 were made up, 1 and 6 are OSM's alone, the register has five in Tallinn and those are not among them. Their slots stay, switched off ( c[ 4 ] ).
const OFF = new Set( [ 1, 6, 7, 8, 9, 10, 11 ] ), OLD = 12;
export function applyCams( d ) {

	d.cams = d.cams.slice( 0, OLD ).map( ( c, i ) => OFF.has( i ) ? [ c[ 0 ], c[ 1 ], '', 0, true ] : c.slice( 0, 2 ) );
	const taken = new Set();
	for ( const [ name, x, z, , ax, az, lim ] of CAMS ) {

		let i = - 1, best = 40;
		for ( let k = 0; k < OLD && k < d.cams.length; k ++ ) { const c = d.cams[ k ], q = Math.hypot( c[ 0 ] - x, c[ 1 ] - z ); if ( q < best && ! OFF.has( k ) && ! taken.has( k ) ) { best = q; i = k; } }
		if ( i < 0 ) i = d.cams.push( [ ax, az ] ) - 1;
		taken.add( i ); d.cams[ i ][ 2 ] = name; d.cams[ i ][ 3 ] = lim;

	}

	return d;

}

// how many cameras there are and how many have caught the player ( best: speeds by index ): [ caught, all ]
export const camCount = ( cams, best ) => cams.reduce( ( n, c, i ) => c[ 4 ] ? n : [ n[ 0 ] + ( best[ i ] ? 1 : 0 ), n[ 1 ] + 1 ], [ 0, 0 ] );

// cabins of the map that the register does not know (OSM: speed displays and the like): not built
const NOT_CAMS = [ [ 1505.8, 1999.7 ], [ 175, 1531.1 ], [ 4646.7, 12519.5 ], [ 12689.6, - 1597 ], [ - 13737.3, 24527 ] ];

// The cabins themselves, prop 4 of a chunk's furniture ( d.p: type, x, z, yaw, ... ): the map's own copies near a real camera go (some stood twice, some
// looked away from the traffic), the real one stands in its place. (e0, n0): the chunk's south-west corner.
export function camProps( d, e0, n0 ) {

	if ( d.camsSet ) return;
	d.camsSet = true;
	const x0 = e0 - 542000, z1 = 6589000 - n0, by = ( x, z ) => x > x0 - 110 && x < x0 + 360 && z < z1 + 110 && z > z1 - 360;
	const near = CAMS.filter( c => by( c[ 1 ], c[ 2 ] ) ), none = NOT_CAMS.filter( c => by( c[ 0 ], c[ 1 ] ) );
	if ( ! near.length && ! none.length ) return;
	const P = d.p || [], out = [];
	for ( let k = 0; k < P.length; k += 4 ) if ( P[ k ] !== 4 || ! near.some( c => Math.hypot( c[ 1 ] - P[ k + 1 ], c[ 2 ] - P[ k + 2 ] ) < 95 ) && ! none.some( c => Math.hypot( c[ 0 ] - P[ k + 1 ], c[ 1 ] - P[ k + 2 ] ) < 10 ) ) out.push( P[ k ], P[ k + 1 ], P[ k + 2 ], P[ k + 3 ] );
	for ( const c of near ) if ( c[ 1 ] >= x0 && c[ 1 ] < x0 + 250 && c[ 2 ] <= z1 && c[ 2 ] > z1 - 250 ) out.push( 4, c[ 1 ], c[ 2 ], c[ 3 ] );
	d.p = out;

}
