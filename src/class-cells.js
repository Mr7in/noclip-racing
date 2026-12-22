// The ground class map's cells (world.js GROUND_GLSL): R main class, G the other class in the cell, B the main one's share.
// The shader draws the edge between two classes where their shares meet, so it runs straight through the cells. Code that
// changes a class in the client has to move the shares with it: a cell whose OTHER class was the one to change, left as it
// was, or a cell switched whole, gives an edge of half metre teeth (Martin's mark mxvkiz0t, 20 Dec 2026: the asphalt edge of
// every big road out of town).

// how much of a cell of side f lies inside an edge, from the distance of its middle beyond that edge
export const cellCover = ( beyond, f ) => Math.max( 0, Math.min( 1, 0.5 - beyond / f ) );

// give `cover` (0..1) of what class `from` holds in cell q to class `to`; arr: main class per cell, arr.rgba: the shader's pixels
export function moveShare( arr, q, from, to, cover = 1 ) {

	const P = arr.rgba, o = q * 4, A = P[ o ], B = P[ o + 1 ], s = A === B ? 1 : P[ o + 2 ] / 255;
	if ( cover <= 0 || ( A !== from && B !== from ) ) return false;
	const had = ( A === from ? s : 0 ) + ( B === from && B !== A ? 1 - s : 0 ), gone = had * Math.min( 1, cover );
	if ( gone <= 0 ) return false;
	const C = [ [ A, A === from ? s - gone : s ] ];
	if ( B !== A ) C.push( [ B, B === from ? 1 - s - gone : 1 - s ] );
	const t = C.find( c => c[ 0 ] === to );
	if ( t ) t[ 1 ] += gone; else C.push( [ to, gone ] );
	C.sort( ( a, b ) => b[ 1 ] - a[ 1 ] );
	const m = C[ 0 ], n = C[ 1 ] && C[ 1 ][ 1 ] > 1e-6 ? C[ 1 ] : m; // two classes a cell: a third one, the least, is left out
	arr[ q ] = P[ o ] = m[ 0 ]; P[ o + 1 ] = n[ 0 ];
	P[ o + 2 ] = n === m ? 255 : Math.round( 255 * m[ 1 ] / ( m[ 1 ] + n[ 1 ] ) );
	return true;

}

// `cover` of the cell becomes class `to`, whatever it was
export function coverCell( arr, q, to, cover = 1 ) {

	const P = arr.rgba, o = q * 4;
	if ( cover <= 0 ) return;
	if ( cover >= 1 ) { arr[ q ] = P[ o ] = P[ o + 1 ] = to; P[ o + 2 ] = 255; return; }
	const A = P[ o ], B = P[ o + 1 ], s = A === B ? 1 : P[ o + 2 ] / 255, rest = 1 - cover;
	const C = [ [ to, cover + ( A === to ? s * rest : 0 ) + ( B === to && B !== A ? ( 1 - s ) * rest : 0 ) ] ];
	if ( A !== to ) C.push( [ A, s * rest ] );
	if ( B !== to && B !== A ) C.push( [ B, ( 1 - s ) * rest ] );
	C.sort( ( a, b ) => b[ 1 ] - a[ 1 ] );
	const m = C[ 0 ], n = C[ 1 ] && C[ 1 ][ 1 ] > 1e-6 ? C[ 1 ] : m;
	arr[ q ] = P[ o ] = m[ 0 ]; P[ o + 1 ] = n[ 0 ]; P[ o + 2 ] = n === m ? 255 : Math.round( 255 * m[ 1 ] / ( m[ 1 ] + n[ 1 ] ) );

}

// how much of the cell with its middle at x, z lies in an area; inside( x, z ) -> boolean
export function areaCover( inside, x, z, f ) {

	const h = f / 2, c = inside( x, z );
	if ( inside( x - h, z - h ) === c && inside( x + h, z - h ) === c && inside( x - h, z + h ) === c && inside( x + h, z + h ) === c ) return c ? 1 : 0;
	let n = 0;
	for ( let i = 0; i < 4; i ++ ) for ( let j = 0; j < 4; j ++ ) if ( inside( x + ( i - 1.5 ) * f / 4, z + ( j - 1.5 ) * f / 4 ) ) n ++;
	return n / 16;

}

// The share of a half metre cell stops at 0 and 1 half a cell off the edge, so between two cells the shader's edge bowed by up to 10 cm: a wave along
// every edge askew to the grid. Averaged over 3 x 3 cells the share falls evenly over a whole cell on both sides and the edge comes out straight to
// a centimetre or so. Only round the edges; arr, the class the tyres feel, stays. Returns the cells changed.
export function straighten( arr ) { const g = straightenSteps( arr ); let r; do r = g.next(); while ( ! r.done ); return r.value; }
// the same in slices of a millisecond or so ( the game runs them in frames of their own: the whole costs 7 ms on a slow machine )
const POOL = [];
export function* straightenSteps( arr ) {

	const S = arr.size, P = arr.rgba, n = S * S, F = new Uint8Array( n ), D = new Uint8Array( n ); // F: the class of a whole cell, 255 for a shared one; D: not the same as the cell west or south of it
	for ( let q = 0, o = 0; q < n; q ++, o += 4 ) { if ( q === n >> 1 ) yield; F[ q ] = P[ o ] === P[ o + 1 ] ? P[ o ] : 255; if ( F[ q ] === 255 || q % S && F[ q ] !== F[ q - 1 ] || q >= S && F[ q ] !== F[ q - S ] ) D[ q ] = 1; }
	let out = POOL.pop() || new Int32Array( 1 << 16 ), on = 0; // (a plain array grew to a megabyte and was thrown away for every chunk)
	const sum = new Float32Array( 256 ), seen = [];
	for ( let b = 1; b < S - 1; b ++ ) for ( let a = 1, q = b * S + 1; a < S - 1; a ++, q ++ ) {

		if ( a === 1 && b % 60 === 1 ) yield;
		if ( ! ( D[ q ] | D[ q - 1 ] | D[ q + 1 ] | D[ q + S ] | D[ q + S - 1 ] | D[ q + S + 1 ] | D[ q - S ] | D[ q - S + 1 ] | D[ q - S - 1 ] ) ) continue;
		for ( let j = - S; j <= S; j += S ) for ( let i = - 1; i <= 1; i ++ ) {

			const o = ( q + j + i ) * 4, A = P[ o ], B = P[ o + 1 ], s = A === B ? 1 : P[ o + 2 ] / 255;
			if ( ! sum[ A ] ) seen.push( A ); sum[ A ] += s + 1e-6;
			if ( s < 1 ) { if ( ! sum[ B ] ) seen.push( B ); sum[ B ] += 1 - s; }

		}
		let m = - 1, k = - 1;
		for ( const c of seen ) if ( m < 0 || sum[ c ] > sum[ m ] ) { k = m; m = c; } else if ( k < 0 || sum[ c ] > sum[ k ] ) k = c;
		if ( on + 4 > out.length ) { const b = new Int32Array( out.length * 2 ); b.set( out ); out = b; }
		out[ on ++ ] = q * 4; out[ on ++ ] = m; out[ on ++ ] = k < 0 ? m : k; out[ on ++ ] = k < 0 ? 255 : Math.round( 255 * sum[ m ] / ( sum[ m ] + sum[ k ] ) );
		for ( const c of seen ) sum[ c ] = 0;
		seen.length = 0;

	}
	for ( let i = 0; i < on; i += 4 ) { const o = out[ i ]; P[ o ] = out[ i + 1 ]; P[ o + 1 ] = out[ i + 2 ]; P[ o + 2 ] = out[ i + 3 ]; }
	POOL.push( out );
	return on / 4;

}
