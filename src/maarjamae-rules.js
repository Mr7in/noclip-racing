// maarjamae.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import D from './maarjamae-data.json';

export const X0 = D.x0, Z0 = D.z0, NX = D.nx, NZ = D.nz, R = D.r || 1, CX = 4028, CZ = - 2156, NEAR = 650, SHOW = 1100;
export const LH = new Float32Array( NX * NZ ), CL = new Uint8Array( NX * NZ ), BL = new Float32Array( NX * NZ );
for ( let k = 0; k < NX * NZ; k ++ ) { LH[ k ] = D.h[ k ] / 10; CL[ k ] = + D.c[ k ]; }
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
	const RR = Math.round( ( CL[ k ] === 2 ? 2 : 1 ) / R ), T = CL[ k ] === 2 ? 1.4 : 0.8;
	for ( let b = - RR; b <= RR; b ++ ) for ( let a = - RR; a <= RR; a ++ ) {

		const ii = i + a, jj = j + b; if ( ii < 0 || jj < 0 || ii >= NX || jj >= NZ ) continue;
		const q = jj * NX + ii; if ( CL[ q ] && Math.abs( LH[ q ] - LH[ k ] ) < T ) { s += LH[ q ]; n ++; }

	}
	SM[ k ] = s / n;

}

export const cellOf = ( x, z ) => { const i = Math.floor( ( x - X0 ) / R ), j = Math.floor( ( z - Z0 ) / R ); return i < 0 || j < 0 || i >= NX || j >= NZ ? - 1 : j * NX + i; };
export function ownAt( x, z ) { const k = cellOf( x, z ); return k >= 0 && CL[ k ] > 0; }
export const clearAt = ownAt; // no trees or street furniture on the stands and the walls
