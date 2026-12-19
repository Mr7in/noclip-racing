// Normals of the laid surfaces (map health, 19 Dec 2026). Where a street runs on an embankment or beside a wall, a triangle of the base map's carriageway
// hangs over the edge down to the ground 8 m below, and computeVertexNormals shared its normal with the flat triangles at the same corners: dark wedges
// across the lanes though the asphalt is level there (2525,1415 Peterburi tee). A corner that any flat triangle has takes its normal from the flat ones
// alone; the steep ones count only where all are steep.
import { BufferAttribute } from 'three';
export const LAID = new Set( [ 'asphalt', 'paving', 'parking', 'walk', 'cobble', 'gravel', 'sand', 'turf' ] );
const FLAT = 0.94; // the cosine of 20 degrees: 1 : 2.75, steeper than any street

// N from positions P (x, y, z) and indices I: area weighted like three.js's own
export function normalsOf( P, I, N = new Float32Array( P.length ) ) {

	const n = P.length / 3, flat = new Uint8Array( n );
	for ( let t = 0; t + 2 < I.length; t += 3 ) {

		const a = I[ t ] * 3, b = I[ t + 1 ] * 3, c = I[ t + 2 ] * 3;
		const ux = P[ c ] - P[ b ], uy = P[ c + 1 ] - P[ b + 1 ], uz = P[ c + 2 ] - P[ b + 2 ], vx = P[ a ] - P[ b ], vy = P[ a + 1 ] - P[ b + 1 ], vz = P[ a + 2 ] - P[ b + 2 ];
		const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, f = y * y > FLAT * FLAT * ( x * x + y * y + z * z ) ? 1 : 0;
		for ( const q of [ a, b, c ] ) {

			const i = q / 3;
			if ( f < flat[ i ] ) continue;
			if ( f > flat[ i ] ) { flat[ i ] = 1; N[ q ] = N[ q + 1 ] = N[ q + 2 ] = 0; }
			N[ q ] += x; N[ q + 1 ] += y; N[ q + 2 ] += z;

		}

	}
	for ( let q = 0; q < N.length; q += 3 ) { const l = Math.hypot( N[ q ], N[ q + 1 ], N[ q + 2 ] ) || 1; N[ q ] /= l; N[ q + 1 ] /= l; N[ q + 2 ] /= l; }
	return N;

}
// up: corners that came down to a lane (lane-cap.js): small pieces that bend by a wall's foot read as smudges, so those stand nearly upright (either way round: some layers are wound to look down)
export const upright = ( N, up ) => { for ( const i of up ) { const q = i * 3, x = N[ q ], y = N[ q + 1 ] + ( N[ q + 1 ] < 0 ? - 4 : 4 ), z = N[ q + 2 ], l = Math.hypot( x, y, z ); N[ q ] = x / l; N[ q + 1 ] = y / l; N[ q + 2 ] = z / l; } return N; };
export const flatNormals = ( g, up = null ) => { const N = normalsOf( g.attributes.position.array, g.index.array ); g.setAttribute( 'normal', new BufferAttribute( up ? upright( N, up ) : N, 3 ) ); };
