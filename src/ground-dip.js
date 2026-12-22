// How far the nodes of a chunk's 5 m ground mesh go down so that the ground does not stand over its streets (map health holes.py, 19 and 20 Dec 2026).
// The mesh runs straight from node to node: over a blended fork, in a hollow narrower than its squares, and above all along the uphill edge of every street on a
// slope it came through the asphalt, as green patches or as a lawn that ate the kerb in waves (4096,-1503; -4421,5371; 6131,-498).
// Only nodes that stand over the street go down, by no more than it takes (and never under the street): the bank beside the street stays a bank.
//   N       cells of a side (1 m), V the street's level per cell (row 0 south), NaN off the streets
//   fork    cells of a blended fork or null; shut( k ): the mesh is cut away there (a wall's fine ground, a cutting, another module's floor)
//   G5      ( a, b ) the node's height without any dip, a east, b north, 0 .. 50
//   A       (or null) per cell off the streets, the lowest drawn top of a laid surface there (yard, car park, footway, island: c.upY); the mesh goes 3 cm under it too
//           (map health flat, 22 Dec 2026: the ground crossed the paving, a cm over and a cm under, on every hollow and bank: 1 600 m2 in the city)
//   dip     what an earlier run found; part = [ i0, j0, i1, j1 ]: only these cells (a neighbour came in: its ground decides the height of the nodes on the seam)
// EDGE: metres past an edge cell's middle that count too. MOST: standing higher than that over the street the mesh is something else (a wall's top, a tunnel's
// roof). A node WALL metres up is one square away from the street at more than 1 : 1, so it is the ground behind a wall's top, not a bank: it goes down
// DEEP at most, or that ground opens as a pit behind the wall (5975,-437).
export const EDGE = 0.4, MOST = 1.6, WALL = 5, DEEP = 0.8;
export function* groundDip( { N, V, A = null, fork = null, shut = () => false, G5, tick = () => false, dip = null, part = null } ) {

	const M = N / 5 + 1, H = new Float32Array( M * M ).fill( NaN ), [ i0, j0, i1, j1 ] = part || [ 0, 0, N, N ];
	const had = dip; dip = dip ? dip.slice() : new Float32Array( M * M );
	const h = q => H[ q ] === H[ q ] ? H[ q ] : ( H[ q ] = G5( q % M, Math.floor( q / M ) ) );
	const Q = [ 0, 0, 0 ], W = [ 0, 0, 0 ]; let any = false;
	const most = ( k, top ) => h( Q[ k ] ) - top > WALL ? DEEP : WALL;
	// world.js lays the mesh on a PlaneGeometry: every square is cut from its south west to its north east corner
	const under = ( x, y, top, least ) => {

		const a = Math.min( M - 2, Math.max( 0, Math.floor( x / 5 ) ) ), b = Math.min( M - 2, Math.max( 0, Math.floor( y / 5 ) ) ), u = x / 5 - a, v = y / 5 - b, q = b * M + a;
		Q[ 0 ] = q; W[ 0 ] = 1 - Math.max( u, v ); Q[ 1 ] = u > v ? q + 1 : q + M; W[ 1 ] = Math.abs( u - v ); Q[ 2 ] = q + M + 1; W[ 2 ] = Math.min( u, v );
		for ( let n = 0; n < 4; n ++ ) {

			let over = - top, s = 0;
			for ( let k = 0; k < 3; k ++ ) { const y = h( Q[ k ] ) - dip[ Q[ k ] ]; over += W[ k ] * y; if ( y > top && W[ k ] > 1e-3 && dip[ Q[ k ] ] < most( k, top ) ) s += W[ k ] * W[ k ]; }
			if ( ! ( over > ( n ? 1e-3 : least ) ) || ! s || ! n && over > MOST ) return;
			for ( let k = 0; k < 3; k ++ ) { const y = h( Q[ k ] ) - dip[ Q[ k ] ]; if ( y > top && W[ k ] > 1e-3 ) dip[ Q[ k ] ] = Math.min( Math.max( dip[ Q[ k ] ], most( k, top ) ), dip[ Q[ k ] ] + Math.min( y - top, over * W[ k ] / s ) ); }
			any = true;

		}
		// what a wall's top keeps up, the nodes under the street itself let go down (nobody sees those)
		let over = - top, s = 0;
		for ( let k = 0; k < 3; k ++ ) { over += W[ k ] * ( h( Q[ k ] ) - dip[ Q[ k ] ] ); if ( h( Q[ k ] ) <= top ) s += W[ k ]; }
		if ( over > 1e-3 && s > 0.2 ) for ( let k = 0; k < 3; k ++ ) if ( h( Q[ k ] ) <= top ) dip[ Q[ k ] ] = Math.min( DEEP, dip[ Q[ k ] ] + over / s );

	};
	for ( let j = j0; j < j1; j ++ ) for ( let i = i0; i < i1; i ++ ) {

		const k = j * N + i, x = i + 0.5, y = j + 0.5;
		if ( ( i & 127 ) === 0 && tick() ) yield;
		if ( shut( k ) ) continue;
		if ( V[ k ] !== V[ k ] ) { if ( A && A[ k ] === A[ k ] ) under( x, y, A[ k ] - 0.03, 0.005 ); continue; }
		if ( fork && fork[ k ] ) { under( x, y, V[ k ] - 0.03, 0 ); continue; }
		under( x, y, V[ k ] - 0.03, 0.07 );
		// the street's edge: the asphalt runs on up to half a metre past the cell's middle, and the kerb after it
		if ( i && V[ k - 1 ] !== V[ k - 1 ] ) under( x - EDGE, y, V[ k ] + 0.03, 0.01 );
		if ( i < N - 1 && V[ k + 1 ] !== V[ k + 1 ] ) under( x + EDGE, y, V[ k ] + 0.03, 0.01 );
		if ( j && V[ k - N ] !== V[ k - N ] ) under( x, y - EDGE, V[ k ] + 0.03, 0.01 );
		if ( j < N - 1 && V[ k + N ] !== V[ k + N ] ) under( x, y + EDGE, V[ k ] + 0.03, 0.01 );

	}
	return any ? dip : had;

}
