// A carriageway that leans into its bend (Nõmme mägi, Martin, 26 Dec 2026: "täpselt nii, nagu ta on päriselus, väga lahedad kiired kurvid").
// The map's streets are level across. Here the lean the 1 m lidar measures (src/road-bank.json, scripts/nomme/hill.py: axis points with height and lean, left of
// the way up is +) is added to everything the street builder lays (once its surfaces are laid: roads.js `LEAN`), to the drawn ground beside it (world.visGround) and to what the car stands on
// (world.ground), by one rule, so the picture and the wheels agree. Past the kerb the edge's lift eases out over the footway (the lidar has the shoulder lower there).
// Costs nothing elsewhere: one box test a point. A new banked street = one more entry in the data.
import DATA from './road-bank.json';
const FLAT = 0.3, OUT = 3.6, CELL = 16, UP = 3, DOWN = 2.2; // metres level past the edge, metres to nothing; the search grid; how far over / under the road still belongs to it (a footbridge, an underpass do not)
const ROADS = DATA.map( D => {

	const P = D.pts, R = D.hw + FLAT + OUT, G = new Map(); let x0 = 1e9, x1 = - 1e9, z0 = 1e9, z1 = - 1e9;
	for ( let k = 0; k + 1 < P.length; k ++ ) {

		const a = P[ k ], b = P[ k + 1 ], xa = Math.min( a[ 0 ], b[ 0 ] ) - R, xb = Math.max( a[ 0 ], b[ 0 ] ) + R, za = Math.min( a[ 1 ], b[ 1 ] ) - R, zb = Math.max( a[ 1 ], b[ 1 ] ) + R;
		x0 = Math.min( x0, xa ); x1 = Math.max( x1, xb ); z0 = Math.min( z0, za ); z1 = Math.max( z1, zb );
		for ( let i = Math.floor( xa / CELL ); i <= Math.floor( xb / CELL ); i ++ ) for ( let j = Math.floor( za / CELL ); j <= Math.floor( zb / CELL ); j ++ ) { const q = i * 65536 + j; let L = G.get( q ); if ( ! L ) G.set( q, L = [] ); L.push( k ); }

	}
	return { P, R, G, hw: D.hw, x0, x1, z0, z1 };

} );
// does a leaning street reach into this box
export const bankNear = ( a, c, b, d ) => ROADS.some( Q => a < Q.x1 && b > Q.x0 && c < Q.z1 && d > Q.z0 );
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );

// metres the point ( x, z ) at height y stands higher by the lean (y undefined: the road's own level is taken)
export function bankAt( x, z, y ) {

	for ( const Q of ROADS ) {

		if ( x < Q.x0 || x > Q.x1 || z < Q.z0 || z > Q.z1 ) continue;
		const L = Q.G.get( Math.floor( x / CELL ) * 65536 + Math.floor( z / CELL ) ); if ( ! L ) continue;
		let best = Q.R * Q.R, off = 0, h = 0, s = 0, hit = false;
		for ( const k of L ) {

			const a = Q.P[ k ], b = Q.P[ k + 1 ], dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], l2 = dx * dx + dz * dz, t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / l2 ) );
			const ex = x - a[ 0 ] - dx * t, ez = z - a[ 1 ] - dz * t, e = ex * ex + ez * ez; if ( e >= best ) continue;
			best = e; hit = true; off = Math.sign( ex * dz - ez * dx ) * Math.sqrt( e ); h = a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t; s = a[ 3 ] + ( b[ 3 ] - a[ 3 ] ) * t;

		}
		if ( ! hit || ! s || y !== undefined && ( y > h + UP || y < h - DOWN ) ) continue;
		const o = Math.abs( off );
		return s * Math.max( - Q.hw, Math.min( Q.hw, off ) ) * ( 1 - ease( ( o - Q.hw - FLAT ) / OUT ) );

	}
	return 0;

}
