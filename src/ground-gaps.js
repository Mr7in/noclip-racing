// Where a street runs on an embankment between walls, or in a cutting, the 5 m ground mesh is laid at the foot of the walls or cut away (roads.js corr),
// and only the base map's surfaces close the street's level between and beside the carriageways. Where the base map has no polygon there (its pieces end
// at a bridge's end, or a triangle by a wall was left out or hangs down it) one looked 2..8 m down through the road: a black hole in the median of
// Peterburi tee (2515,1415), a slit 30 m long between two streets at 4778,-266 (map health detector 2, 19 Dec 2026). Such cells get asphalt at the
// level of what is drawn on both sides of them.
// corr: 0 / 1 embankment / 2+ cutting (no ground is drawn), by metre cells ( j north ); G5( a, b ): the ground mesh at its node (5 m apart); top( u, v ): the drawn
// surface on the half metre cell, NaN for none, also up to 12 m past the chunk (deck: a bridge's deck counts too; not between two bridges); out( i, j ): metre cells left alone (decks, tunnels, another place's
// floor, water, the fine ground by a wall; also told the level the cell would get: a street over a tunnel is no tunnel). bare( i, j ): no ground is drawn there (over a tunnel). A generator (yields when tick() says so); returns runs [ x0, z0 (north), x1, z1 (south), y at nw, ne, sw, se ], .f 3 = under a drawn surface.
const LOW = 0.3, NARROW = 6, REACH = 24, SLIT = 9, LEVEL = 0.6, GROW = 6; // metres; half metre cells looked each way; the widest gap closed off a walled street (between two embankments lies real low ground); metres between the two sides; cells a low one reaches (beside it the mesh comes up as a saw)
const DIRS = [ [ 1, 0, 1 ], [ 0, 1, 1 ], [ 1, 1, 1.414 ], [ 1, - 1, 1.414 ] ];
export function* groundGaps( { N, ox, oz, corr, G5, top, out, bare = null, hard = null, tick = null } ) {

	const M = N / 5, W = N * 2, R = [], Y = new Float32Array( W * W ).fill( NaN ), st = new Uint8Array( W * W ), low = []; // st: 1 may be filled, 2 filled; Y: its level
	// the 5 m squares with a walled street in them or beside them
	const on = new Uint8Array( M * M );
	for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) if ( corr[ j * N + i ] ) { const a = Math.floor( i / 5 ), b = Math.floor( j / 5 ); for ( let q = Math.max( 0, b - 1 ); q <= Math.min( M - 1, b + 1 ); q ++ ) for ( let p = Math.max( 0, a - 1 ); p <= Math.min( M - 1, a + 1 ); p ++ ) on[ q * M + p ] = 1; i = a * 5 + 4; } else if ( bare && bare( i, j ) ) on[ Math.floor( j / 5 ) * M + Math.floor( i / 5 ) ] = 1;
	// the squares up to 15 m from those: only the narrow strips of hard ground are closed there (NARROW)
	const on2 = new Uint8Array( M * M );
	if ( hard !== null ) for ( let b = 0; b < M; b ++ ) for ( let a = 0; a < M; a ++ ) if ( on[ b * M + a ] ) for ( let q = Math.max( 0, b - 3 ); q <= Math.min( M - 1, b + 3 ); q ++ ) for ( let p = Math.max( 0, a - 3 ); p <= Math.min( M - 1, a + 3 ); p ++ ) on2[ q * M + p ] = 1;
	// the first surface in a direction: [ steps, height ] or null
	const look = ( u, v, du, dv, n, deck ) => { for ( let k = 1; k <= n; k ++ ) { const p = u + du * k, q = v + dv * k, y = p >= 0 && q >= 0 && p < W && q < W && st[ q * W + p ] === 2 ? Y[ q * W + p ] : top( p, q, deck ); if ( y === y ) return [ k, y ]; } return null; };
	// twice: what the first pass closed is a side for the second one (a corner outside the walled strip between such a sheet and the street: 52,2157; 5471,-357)
	let F = low;
	for ( let pass = 0; pass < 2; pass ++ ) {

		const first = low.length;
		for ( let b = 0; b < M; b ++ ) for ( let a = 0; a < M; a ++ ) {

			const wide = on[ b * M + a ];
			if ( ! wide && ! on2[ b * M + a ] ) continue;
			if ( tick && tick() ) yield;
			let g = null;
			for ( let v = b * 10; v < b * 10 + 10; v ++ ) for ( let u = a * 10; u < a * 10 + 10; u ++ ) {

				const own = top( u, v );
				if ( own === own || st[ v * W + u ] === 2 ) continue;
				const ov = bare !== null && bare( u >> 1, v >> 1 ), co = ! ov && corr[ ( v >> 1 ) * N + ( u >> 1 ) ] > 0, slit = ov ? 5 : SLIT; // over a tunnel only a strip between two lanes: past the road's edge the roof stays open
				let best = 1e9, y = NaN;
				for ( const [ du, dv, l ] of DIRS ) {

					const n = Math.floor( ( co ? REACH : slit ) / l ), p = look( u, v, du, dv, n, co ), q = p && look( u, v, - du, - dv, n, co );
					if ( ! q || Math.abs( p[ 1 ] - q[ 1 ] ) > LEVEL || ( p[ 0 ] + q[ 0 ] ) * l >= best ) continue;
					best = ( p[ 0 ] + q[ 0 ] ) * l; y = ( p[ 1 ] * q[ 0 ] + q[ 1 ] * p[ 0 ] ) / ( p[ 0 ] + q[ 0 ] );

				}
				if ( y !== y || best > slit && ! co || out( u >> 1, v >> 1, y ) ) continue;
				const k = v * W + u;
				st[ k ] = 1; Y[ k ] = y;
				if ( ! wide && ! ( best <= NARROW && hard( u, v ) ) ) { st[ k ] = 0; continue; }
				if ( corr[ ( v >> 1 ) * N + ( u >> 1 ) ] >= 2 || ov ) { low.push( k ); continue; }
				if ( ! g ) g = [ G5( a, b ), G5( a + 1, b ), G5( a, b + 1 ), G5( a + 1, b + 1 ) ];
				// the mesh's two triangles over the square, whichever way they are split: the higher one
				const s = ( u + 0.5 - a * 10 ) / 10, t = ( v + 0.5 - b * 10 ) / 10;
				const p = s + t < 1 ? g[ 0 ] + ( g[ 1 ] - g[ 0 ] ) * s + ( g[ 2 ] - g[ 0 ] ) * t : g[ 3 ] + ( g[ 2 ] - g[ 3 ] ) * ( 1 - s ) + ( g[ 1 ] - g[ 3 ] ) * ( 1 - t );
				const q = s > t ? g[ 0 ] + ( g[ 1 ] - g[ 0 ] ) * s + ( g[ 3 ] - g[ 1 ] ) * t : g[ 0 ] + ( g[ 3 ] - g[ 2 ] ) * s + ( g[ 2 ] - g[ 0 ] ) * t;
				if ( wide && Math.max( p, q ) < y - LOW ) low.push( k );
				// (24 Dec 2026, Haabersti's ramp nose) a strip of bare hard ground under 3 m wide between two drawn surfaces at one level is road, however little
				// it lies under them: the ramp is 6 m wide between its rails and the map's lane 3.4 m, and pale teeth of ground stood beside it before its walls begin
				else if ( best <= NARROW && hard !== null && hard( u, v ) ) low.push( k );

			}

		}
		F = low.slice( first );
		for ( const k of F ) st[ k ] = 2;
		for ( let n = 0; n < GROW && F.length; n ++ ) { const next = []; for ( const k of F ) { const u = k % W; for ( const q of [ u ? k - 1 : - 1, u < W - 1 ? k + 1 : - 1, k - W, k + W ] ) if ( st[ q ] === 1 ) { st[ q ] = 2; next.push( q ); } } F = next; }
		if ( low.length === first ) break;

	}
	if ( ! low.length ) return R;
	// one cell on under the surfaces beside them, 2 cm lower: those end on slanting lines, and between such a line and whole cells stood a row of pale teeth
	const full = []; for ( let k = 0; k < W * W; k ++ ) if ( st[ k ] === 2 ) full.push( k );
	// two cells side by side may have looked at different pairs of sides: run them into each other and into what is drawn (0.8 m between two of them at 57,2161)
	for ( let n = 0; n < 12; n ++ ) for ( const k of full ) { const u = k % W, v = ( k - u ) / W; let s = 0, m = 0; for ( const [ a, b ] of [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ] ) { const p = u + a, q = v + b, y = p >= 0 && q >= 0 && p < W && q < W && st[ q * W + p ] === 2 ? Y[ q * W + p ] : top( p, q ); if ( Math.abs( y - Y[ k ] ) < 1 ) { s += y; m ++; } } if ( m > 1 ) Y[ k ] = s / m; }
	for ( const k of full ) { const u = k % W, v = ( k - u ) / W; for ( let b = - 1; b <= 1; b ++ ) for ( let a = - 1; a <= 1; a ++ ) { const p = u + a, q = v + b, n = q * W + p; if ( p < 0 || q < 0 || p >= W || q >= W || st[ n ] > 1 ) continue; const y = st[ n ] ? Y[ n ] : top( p, q ); if ( Math.abs( y - Y[ k ] ) < 0.25 ) { st[ n ] = 3; Y[ n ] = y - 0.02; } } }
	// a corner lies at the mean of the cells round it, filled or drawn, within 0.3 m of this one
	const at = ( u, v ) => u >= 0 && v >= 0 && u < W && v < W && st[ v * W + u ] > 1 ? Y[ v * W + u ] : top( u, v );
	const corner = ( u, v, y ) => { let s = 0, n = 0; for ( const [ a, b ] of [ [ 0, 0 ], [ - 1, 0 ], [ 0, - 1 ], [ - 1, - 1 ] ] ) { const q = at( u + a, v + b ); if ( Math.abs( q - y ) < 0.3 ) { s += q; n ++; } } return n ? s / n : y; };
	for ( let v = 0; v < W; v ++ ) {

		let run = null;
		for ( let u = 0; u < W; u ++ ) {

			const f = st[ v * W + u ];
			if ( f < 2 ) { run = null; continue; }
			const c = Y[ v * W + u ], y = [ corner( u, v + 1, c ), corner( u + 1, v + 1, c ), corner( u, v, c ), corner( u + 1, v, c ) ];
			if ( run && run.n < 4 && run.f === f ) { run[ 2 ] = ox + ( u + 1 ) / 2; run[ 5 ] = y[ 1 ]; run[ 7 ] = y[ 3 ]; run.n ++; }
			else { run = [ ox + u / 2, oz - ( v + 1 ) / 2, ox + ( u + 1 ) / 2, oz - v / 2, ...y ]; run.n = 1; run.f = f; R.push( run ); }

		}

	}
	return R;

}
