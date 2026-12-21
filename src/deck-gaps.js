// A bridge's deck raster is filled to the slab's measured edge, the surfaces on it (carriageway, tram bed, footway) are drawn to their own widths. Where those
// widths do not meet, the car drove on and the eye looked a metre down on the slab: pale squares along the tram bed of the Pärnu mnt viaduct (135,1772; 63,2098),
// a slit across its south end where the deck stops short of the street (57,2141; map health detector 2, 20 Dec 2026). Such cells get asphalt at the deck's level.
// deck( i, j ): the deck's level on a metre cell, NaN for none; drawn( u, v ): something is drawn at that level on the half metre cell (also the street going on
// past the deck's end). Only an opening between two drawn sides up to REACH apart: the strip outside the last surface is the parapet's.
const REACH = 10, DIRS = [ [ 1, 0, 1 ], [ 0, 1, 1 ], [ 1, 1, 1.414 ], [ 1, - 1, 1.414 ] ]; // half metre cells
// returns runs [ u0, v, u1 ] of half metre cells, up to 4 long
export function deckGaps( N, deck, drawn ) { const it = deckGapsSteps( N, deck, drawn, null ); let r = it.next(); while ( ! r.done ) r = it.next(); return r.value; }
// the same in steps for the chunk builder: hands the frame back between rows when tick() says so (a chunk under a long viaduct took 25 ms in one go)
export function* deckGapsSteps( N, deck, drawn, tick = null ) {

	const W = N * 2, R = [], open = new Uint8Array( W * W );
	for ( let v = 0; v < W; v ++ ) for ( let u = 0; u < W; u ++ ) {

		if ( tick && u === 0 && ( v & 3 ) === 0 && tick() ) yield;
		const y = deck( u >> 1, v >> 1 );
		if ( y !== y || drawn( u, v, y ) ) continue;
		for ( const [ a, b, l ] of DIRS ) {

			const n = Math.floor( REACH / l ), look = s => { for ( let k = 1; k <= n; k ++ ) if ( drawn( u + a * k * s, v + b * k * s, y ) ) return k; return 99; };
			const p = look( 1 );
			if ( p <= n && p + look( - 1 ) - 1 <= n ) { open[ v * W + u ] = 1; break; }

		}

	}
	// (one cell on under what is drawn beside it: that ends on a slanting line; the sheet lies lower than any surface)
	for ( let v = 0; v < W; v ++ ) for ( let u = 0; u < W; u ++ ) if ( open[ v * W + u ] === 1 ) for ( let b = - 1; b <= 1; b ++ ) for ( let a = - 1; a <= 1; a ++ ) { const p = u + a, q = v + b; if ( p >= 0 && q >= 0 && p < W && q < W && ! open[ q * W + p ] ) { const y = deck( p >> 1, q >> 1 ); if ( y === y ) open[ q * W + p ] = 2; } }
	for ( let v = 0; v < W; v ++ ) for ( let u = 0; u < W; u ++ ) { if ( ! open[ v * W + u ] ) continue; let e = u + 1; while ( e < W && e < u + 4 && open[ v * W + e ] ) e ++; R.push( [ u, v, e ] ); u = e - 1; }
	return R;

}
// The deck's level at a point ( u, v in metres east / north ) off the metre cells round it, so a sheet on a sloping deck slopes with it: laid level cell by cell
// the fillers' uphill edges came through the tram bed as a row of dark teeth. y: the level of the cell the point belongs to
export function deckLevel( V, N, u, v, y ) {

	const fu = u - 0.5, fv = v - 0.5, i = Math.floor( fu ), j = Math.floor( fv ), s = fu - i, t = fv - j;
	let h = 0, w = 0;
	for ( const [ a, b, q ] of [ [ 0, 0, ( 1 - s ) * ( 1 - t ) ], [ 1, 0, s * ( 1 - t ) ], [ 0, 1, ( 1 - s ) * t ], [ 1, 1, s * t ] ] ) { const p = i + a, r = j + b; if ( p < 0 || r < 0 || p >= N || r >= N ) continue; const z = V[ r * N + p ]; if ( Math.abs( z - y ) < 0.4 ) { h += z * q; w += q; } }
	return w > 0.2 ? h / w : y;

}
