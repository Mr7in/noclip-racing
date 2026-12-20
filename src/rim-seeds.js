// The ground of a chunk is brought to its streets over 12 m (roads.js `spread`), and it only knew the streets on its own 250 m: a street that runs along the seam, or ends short of it, had its bank on one
// side and the bare terrain on the other, with an upright face of up to 1.4 m right at the asphalt's edge (Pärnu mnt, 75 m long at -13750,21445; map health edges.py, 20 Dec 2026).
// Every street piece past the seam (the neighbours' ghosts and the own pieces that run on) gives the cells of the chunk's outermost ring what it would give them without a seam: the distance to the
// street's edge and the edge's height over the terrain there. The distance transform carries them in from there.
//   N cells of 1 m, ox / oz the south west corner; pieces: [ ax, az, ay, bx, bz, by, half width ]; base( x, z ) the terrain
//   -> [ cell, metres from the street's edge, offset, ... ]
export const REACH = 12;
export function rimSeeds( { N, ox, oz, pieces, base } ) {

	const D = new Map();
	for ( const [ ax, az, ay, bx, bz, by, hw ] of pieces ) {

		const R = hw + REACH, x0 = Math.min( ax, bx ), x1 = Math.max( ax, bx ), z0 = Math.min( az, bz ), z1 = Math.max( az, bz );
		if ( x0 >= ox && x1 <= ox + N && z0 >= oz - N && z1 <= oz || x1 < ox - R || x0 > ox + N + R || z1 < oz - N - R || z0 > oz + R || ! ( ay === ay && by === by ) ) continue;
		const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
		const i0 = Math.max( 0, Math.floor( x0 - R - ox ) ), i1 = Math.min( N - 1, Math.ceil( x1 + R - ox ) ), j0 = Math.max( 0, Math.floor( oz - z1 - R ) ), j1 = Math.min( N - 1, Math.ceil( oz - z0 + R ) );
		const cell = ( i, j ) => {

			if ( i < i0 || i > i1 || j < j0 || j > j1 ) return;
			const x = ox + i + 0.5, z = oz - j - 0.5, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ), px = ax + dx * t, pz = az + dz * t, q = Math.hypot( x - px, z - pz ), d = q - hw;
			if ( d <= 0 || d > REACH ) return;
			const ex = px + ( x - px ) * hw / q, ez = pz + ( z - pz ) * hw / q;
			if ( ex > ox && ex < ox + N && ez < oz && ez > oz - N ) return; // its edge lies in the chunk: that street is on the raster
			const k = j * N + i, had = D.get( k ); if ( had && had[ 0 ] <= d ) return;
			const b = base( ex, ez ), o = ay + ( by - ay ) * t - b; if ( o === o ) D.set( k, [ d, o ] );

		};
		for ( let q = 0; q < N; q ++ ) { cell( q, 0 ); cell( q, N - 1 ); cell( 0, q ); cell( N - 1, q ); }

	}
	const out = []; for ( const [ k, [ d, o ] ] of D ) out.push( k, d, o );
	return out;

}

// seeds that stand clear of the chunk's walls ( walls: 8 numbers a segment, ax, az, ay, bx, bz, by, ... ) and of the cells held( k ) by a wall's own correction: beside those a level ends at the wall
export const CLEAR = 14;
export function clearOf( S, { N, ox, oz, walls, held } ) {

	const out = [];
	for ( let q = 0; q < S.length; q += 3 ) {

		const k = S[ q ], i = k % N, j = ( k - i ) / N, x = ox + i + 0.5, z = oz - j - 0.5; let no = false;
		for ( let w = 0; w < walls.length && ! no; w += 8 ) {

			const ax = walls[ w ], az = walls[ w + 1 ], dx = walls[ w + 3 ] - ax, dz = walls[ w + 4 ] - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz || 1 ) ) );
			no = Math.hypot( ax + dx * t - x, az + dz * t - z ) < CLEAR;

		}
		// (the held cells reach in from the rim: looked for along it and straight in)
		for ( let a = - 6; a <= 6 && ! no; a += 2 ) for ( let b = - 6; b <= 6 && ! no; b += 2 ) { const p = i + a, r = j + b; no = p >= 0 && r >= 0 && p < N && r < N && !! held( r * N + p ); }
		if ( ! no ) out.push( k, S[ q + 1 ], S[ q + 2 ] );

	}
	return out;

}
