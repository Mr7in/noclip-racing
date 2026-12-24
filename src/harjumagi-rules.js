// harjumagi.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import D from './harjumagi-data.json';


// Harjumägi, the Ingeri bastion beside Vabaduse väljak (Martin, 23 Dec 2026). The 5 m terrain had it as a round grass hill; here its
// ground and the bastion's faces are laid from the 1 m lidar terrain model (src/harjumagi-data.json, scripts/harjumagi/build.py), the way
// Maarjamäe's stands are (src/maarjamae.js, the code this file started from): a 1 m grid of our own ground hooked into world.ground,
// the world's ground masked under it, a limestone face wherever two cells part by 0.45 m+, solid from 0.7 m. Class 2 cells are the
// hill's paths are ribbons along OSM's footways. Over 3 m in from our edge the heights blend into the world's ground.
export const X0 = D.x0, Z0 = D.z0, NX = D.nx, NZ = D.nz, R = D.r || 1, CX = 85, CZ = 315, NEAR = 600, SHOW = 1000;
export const LH = new Float32Array( NX * NZ ), CL = new Uint8Array( NX * NZ ), BL = new Float32Array( NX * NZ );
for ( let k = 0; k < NX * NZ; k ++ ) { LH[ k ] = D.h[ k ] / 10; CL[ k ] = + D.c[ k ]; }
export const KO = D.k;
// blend: 1 from 3 m in from the edge, less on the cells next to it (chessboard distance to a cell that is not ours)
{

	const RB = Math.round( 3 / R );
	for ( let j = 0; j < NZ; j ++ ) for ( let i = 0; i < NX; i ++ ) {

		if ( ! CL[ j * NX + i ] ) continue;
		let m = RB + 1;
		for ( let b = - RB; b <= RB; b ++ ) for ( let a = - RB; a <= RB; a ++ ) {

			const ii = i + a, jj = j + b;
			if ( ii < 0 || jj < 0 || ii >= NX || jj >= NZ || ! CL[ jj * NX + ii ] ) m = Math.min( m, Math.max( Math.abs( a ), Math.abs( b ) ) );

		}
		BL[ j * NX + i ] = m > RB ? 1 : m / ( RB + 1 );

	}

}

// the lidar is noisy (+-0.2 m): a mean over 1 m round each cell (2 m on the stands, whose slope is a plane), our cells on its level
export const SM = new Float32Array( NX * NZ );
for ( let j = 0; j < NZ; j ++ ) for ( let i = 0; i < NX; i ++ ) {

	const k = j * NX + i; if ( ! CL[ k ] ) continue;
	let s = 0, n = 0;
	const RR = 1, T = 0.8;
	for ( let b = - RR; b <= RR; b ++ ) for ( let a = - RR; a <= RR; a ++ ) {

		const ii = i + a, jj = j + b; if ( ii < 0 || jj < 0 || ii >= NX || jj >= NZ ) continue;
		const q = jj * NX + ii; if ( CL[ q ] && Math.abs( LH[ q ] - LH[ k ] ) < T ) { s += LH[ q ]; n ++; }

	}
	SM[ k ] = s / n;

}

export const cellOf = ( x, z ) => { const i = Math.floor( ( x - X0 ) / R ), j = Math.floor( ( z - Z0 ) / R ); return i < 0 || j < 0 || i >= NX || j >= NZ ? - 1 : j * NX + i; };
export function ownAt( x, z ) { const k = cellOf( x, z ); return k >= 0 && CL[ k ] > 0; }
// no tree or prop of the map where the ground moved 1.5 m or more (the faces and their feet); the hill's other trees stay
export function clearAt( x, z ) { const k = cellOf( x, z ); return k >= 0 && KO[ k ] === '1'; }
// the base map's paved areas go where the ground moved (roads.over, as Vabaduse väljak's cover asks): the car park's paving, whose outline reaches over the
// wall's line, climbed the face as a saw-toothed sheet
export const over = { near: flat => { let a = Infinity, b = - Infinity, c = Infinity, d = - Infinity; for ( let k = 0; k < flat.length; k += 2 ) { a = Math.min( a, flat[ k ] ); b = Math.max( b, flat[ k ] ); c = Math.min( c, flat[ k + 1 ] ); d = Math.max( d, flat[ k + 1 ] ); } return b > X0 && a < X0 + NX * R && d > Z0 && c < Z0 + NZ * R; }, at: ( x, z ) => clearAt( x, z ) };
// the map's lidar walls on the bastion's faces go: the grid draws them
export function wallGone( x, z ) { for ( const [ a, b ] of [ [ 0, 0 ], [ 2, 0 ], [ - 2, 0 ], [ 0, 2 ], [ 0, - 2 ] ] ) if ( ownAt( x + a, z + b ) ) return true; return false; }
