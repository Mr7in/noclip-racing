// The level under a wheel read off the raster of what is drawn (roads.js `c.upY`: one height per 0.5 m sub-cell). Map health, 20 Dec 2026.
// Kept free of Three.js for scripts/health/invariants.mjs.
const OFF4 = [ [ 0.5, 0 ], [ - 0.5, 0 ], [ 0, 0.5 ], [ 0, - 0.5 ] ];
const STEEP = 0.1; // metres a sub-cell (1 : 5): more than that is an edge, not a street's slope
export const LAG = 0.12; // metres the drawn surface may lie under the street's own raster and still carry the car by itself

// the gentler of the rises on a sub-cell's two sides; 0 where they disagree or both are edges. One side not drawn (NaN): the other one's
export function gentle( l, r ) {

	if ( l !== l ) return Math.abs( r ) <= STEEP ? r : 0;
	if ( r !== r ) return Math.abs( l ) <= STEEP ? l : 0;
	if ( l * r <= 0 ) return 0;
	const m = Math.abs( l ) < Math.abs( r ) ? l : r;
	return Math.abs( m ) <= STEEP ? m : 0;

}

// The raster T ( G x G, gx east and gy north in sub-cells ) at a point: the sub-cell's height at its middle and from there along the slope its neighbours agree on.
// It was the middle's height, blended only with neighbours within 3 cm: every street steeper than 6 % was a staircase of half metre treads under the wheels.
// A step between two sub-cells (a kerb) stays a step. NaN: nothing drawn there.
export function treadAt( T, G, gx, gy ) {

	let u = Math.floor( gx ), v = Math.floor( gy ), y = T[ v * G + u ];
	// a surface's edge cuts its edge sub-cells at their centres: within 0.25 m of a drawn one counts too (the highest of those)
	if ( y !== y ) for ( const [ ex, ey ] of OFF4 ) { const a = Math.floor( gx + ex ), b = Math.floor( gy + ey ); if ( a >= 0 && b >= 0 && a < G && b < G ) { const w = T[ b * G + a ]; if ( w === w && ! ( y >= w ) ) { y = w; u = a; v = b; } } }
	if ( y !== y ) return NaN;
	const q = v * G + u, e = gentle( u > 0 ? y - T[ q - 1 ] : NaN, u < G - 1 ? T[ q + 1 ] - y : NaN ), n = gentle( v > 0 ? y - T[ q - G ] : NaN, v < G - 1 ? T[ q + G ] - y : NaN );
	return y + e * ( gx - u - 0.5 ) + n * ( gy - v - 0.5 );

}

// The street's own raster ( 1 m cells, its drawn level `street` ) only holds the car up where the drawn surface lies more than LAG under it (a sliver left out of the raster).
// It was the higher of the two: at a street's edge its 1 m cells are not blended, a tread of 0.15 m on a hill, 5..10 cm over the asphalt in the picture.
export const carried = ( drawn, street ) => Math.max( drawn, street - LAG );
