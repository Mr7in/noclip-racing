// The street builder's cell loops as functions of their own (22 Dec 2026). Written inside buildSteps, a generator of 2 750 lines V8 never optimises, they ran many
// times slower than they can: a chunk took 3.7 times as long as on 16 Dec and a phone at speed drove on ground whose street was not built yet.
// Each gives exactly what the loop it replaces gave (HASH= of scripts/perf/builder-bench.py). Put a new loop over a chunk's cells here, not into buildSteps.

// cells of row j between two decks up to 6 m apart ( V the deck raster, G0 the ground streets' or null, seen: measured slab edges or null ): k, level pushed to add
export function gapRow( V, seen, G0, N, j, add ) {

	for ( let i = 3; i < N - 3; i ++ ) {

		const k = j * N + i;
		if ( V[ k ] === V[ k ] ) continue;
		let best = NaN;
		for ( let d = 0; d < 4; d ++ ) {

			const o = d === 0 ? 1 : d === 1 ? N : d === 2 ? N + 1 : 1 - N;
			let a = NaN, b = NaN, sa = 0, sb = 0;
			for ( let s = 1; s <= 3 && a !== a; s ++ ) { a = V[ k + o * s ]; sa = s; }
			if ( a !== a ) continue;
			for ( let s = 1; s <= 3 && b !== b; s ++ ) { b = V[ k - o * s ]; sb = s; }
			if ( b === b && Math.abs( a - b ) < 1.2 && ( ! ( seen && seen[ k ] ) || sa + sb <= 3 ) ) { best = ( a + b ) / 2; break; }

		}
		if ( best === best && ! ( G0 && Math.abs( G0[ k ] - best ) < 0.6 ) ) add.push( k, best );

	}

}

// the cells whose middle lies in polygon flat ( x, z, ... world metres; the chunk's corner ox, oz ): out |= bits, or out = value when set; also marks T
export function scanFill( flat, ox, oz, N, out, value, or, T = null, tv = 1 ) { // T: also marks tv there (a 1 stays 1)

	const n = flat.length >> 1, A = new Float64Array( n ), B = new Float64Array( n ), xs = [];
	let j0 = N, j1 = 0;
	for ( let k = 0; k < n; k ++ ) { A[ k ] = flat[ 2 * k ] - ox; const b = B[ k ] = oz - flat[ 2 * k + 1 ]; j0 = Math.min( j0, b ); j1 = Math.max( j1, b ); }
	const je = Math.min( N - 1, Math.ceil( j1 ) );
	for ( let j = Math.max( 0, Math.floor( j0 ) ); j <= je; j ++ ) {

		const py = j + 0.5;
		xs.length = 0;
		for ( let a = 0, b = n - 1; a < n; b = a ++ ) if ( ( B[ a ] > py ) !== ( B[ b ] > py ) ) xs.push( ( A[ b ] - A[ a ] ) * ( py - B[ a ] ) / ( B[ b ] - B[ a ] ) + A[ a ] );
		if ( xs.length === 2 ) { if ( xs[ 0 ] > xs[ 1 ] ) { const t = xs[ 0 ]; xs[ 0 ] = xs[ 1 ]; xs[ 1 ] = t; } } else xs.sort( ( p, q ) => p - q );
		for ( let m = 0; m + 1 < xs.length; m += 2 ) {

			const e = Math.min( N - 1, Math.ceil( xs[ m + 1 ] - 0.5 ) - 1 );
			for ( let i = Math.max( 0, Math.ceil( xs[ m ] - 0.5 ) ); i <= e; i ++ ) { const q = j * N + i; if ( or ) out[ q ] |= value; else out[ q ] = value; if ( T && T[ q ] !== 1 ) T[ q ] = tv; }

		}

	}

}

// one row of the two-pass distance transform (spread): dist, del and src from the neighbours already done
const relax = ( dist, del, src, k, k2, w ) => { const dd = dist[ k2 ] + w; if ( dd < dist[ k ] ) { dist[ k ] = dd; del[ k ] = del[ k2 ]; src[ k ] = src[ k2 ]; } };
export function relaxUp( dist, del, src, N, j ) {

	for ( let i = 0; i < N; i ++ ) {

		const k = j * N + i;
		if ( i > 0 ) relax( dist, del, src, k, k - 1, 1 );
		if ( j > 0 ) { relax( dist, del, src, k, k - N, 1 ); if ( i > 0 ) relax( dist, del, src, k, k - N - 1, 1.414 ); if ( i < N - 1 ) relax( dist, del, src, k, k - N + 1, 1.414 ); }

	}

}
export function relaxDown( dist, del, src, N, j ) {

	for ( let i = N - 1; i >= 0; i -- ) {

		const k = j * N + i;
		if ( i < N - 1 ) relax( dist, del, src, k, k + 1, 1 );
		if ( j < N - 1 ) { relax( dist, del, src, k, k + N, 1 ); if ( i < N - 1 ) relax( dist, del, src, k, k + N + 1, 1.414 ); if ( i > 0 ) relax( dist, del, src, k, k + N - 1, 1.414 ); }

	}

}

export function markKind( K, m, kind ) { for ( let q = 0; q < m.length; q ++ ) if ( m[ q ] ) K[ q ] = kind; }

// a deck's round cap ( bit lv ) over a ground street at about its height goes
export function dropCaps( V, G0, CAP, foot, lv ) {

	for ( let k = 0; k < V.length; k ++ ) if ( CAP[ k ] & lv && G0[ k ] === G0[ k ] && Math.abs( G0[ k ] - V[ k ] ) < ( foot && foot[ k ] && lv === 1 ? 1.5 : 0.6 ) ) V[ k ] = NaN;

}

// a street sunk under a module's paving still carries the car at its own level
export function carryRow( R0, TOP, N, G, PM, j, ox, oz, over ) {

	for ( let i = 0; i < N; i ++ ) {

		const r = R0[ j * N + i ]; if ( r !== r ) continue;
		for ( let b = 0; b < 2; b ++ ) for ( let a = 0; a < 2; a ++ ) { const e = ( 2 * j + b + PM ) * G + 2 * i + a + PM, y = TOP[ e ]; if ( y === y && y < r + 0.07 && over( ox + i + a / 2 + 0.25, oz - j - b / 2 - 0.25 ) ) TOP[ e ] = r + 0.07; }

	}

}

// the mask ( half metre cells, M a side ) grown by two cells: a point outside it has no masked cell within 0.9 m
export function growMask( mask, M ) {

	const a = new Uint8Array( M * M ), out = new Uint8Array( M * M );
	for ( let j = 0; j < M; j ++ ) for ( let i = 0; i < M; i ++ ) if ( mask[ j * M + i ] ) { const e = Math.min( M - 1, i + 2 ); for ( let q = Math.max( 0, i - 2 ); q <= e; q ++ ) a[ j * M + q ] = 1; }
	for ( let j = 0; j < M; j ++ ) { const e = Math.min( M - 1, j + 2 ); for ( let q = Math.max( 0, j - 2 ); q <= e; q ++ ) { const s = q * M, t = j * M; for ( let i = 0; i < M; i ++ ) if ( a[ t + i ] ) out[ s + i ] = 1; } }
	return out;

}

// the heights of one triangle ( corners ua, va, ya ... in half metre cells ) into TOP where it is the highest; lid: only noted in DCOV; over( u, v, y ) or null is told
// of every cell. Returns true when a cell was written
export function topCells( ua, va, ub, vb, uc, vc, ya, yb, yc, det, u0, u1, v0, v1, G, TOP, lid, over ) {

	let any = false;
	for ( let v = v0; v <= v1; v ++ ) for ( let u = u0; u <= u1; u ++ ) {

		const px = u + 0.5, py = v + 0.5;
		const l1 = ( ( vb - vc ) * ( px - uc ) + ( uc - ub ) * ( py - vc ) ) / det, l2 = ( ( vc - va ) * ( px - uc ) + ( ua - uc ) * ( py - vc ) ) / det, l3 = 1 - l1 - l2;
		if ( l1 < - 1e-6 || l2 < - 1e-6 || l3 < - 1e-6 ) continue;
		const y = l1 * ya + l2 * yb + l3 * yc, q = v * G + u;
		if ( lid ) { lid[ q ] = 1; continue; }
		if ( over ) over( u, v, y );
		if ( ! ( TOP[ q ] >= y ) ) { TOP[ q ] = y; any = true; }

	}
	return any;

}
