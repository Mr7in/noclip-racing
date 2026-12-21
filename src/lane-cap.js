// No laid surface stands over a lane (map health, 19 Dec 2026, night). Whatever layer it comes from (the base map's carriageway beside a wall, a yard, a raised
// pavement, a path's strip, a street's own ribbon whose corner took the bank's height), a triangle that runs from higher ground over a car street's drawn asphalt was
// a lip of 0.15..0.35 m across the lane. area-grid.js and relay.js lay some of them again, but not by a wall. Here, with everything laid, a ceiling is put over
// the lanes round such places: the street's own level inside its asphalt, rising 1 : 2.5 outside it. Triangles that bend there are cut at their edges' middles (every edge judged by itself, so
// the two triangles on it agree) and the corners over the ceiling come down to it.
export const STEP = 0.06; // metres over what a surface may stand on a lane that count as a place
const NEAR = 7, OUT = 4, RISE = 0.2, SHORT = 0.7, BEND = 0.02, LEDGE = 0.3; // half metre cells round a place; cells the ceiling goes on past the asphalt; its rise a cell; the shortest edge cut; metres; metres

// The ceiling round the places `bad` ( [ u, v, ... ] half metre cells, u east, v north ) of a chunk of S x S of them with its south west corner at ( ox, oz ).
// lane( u, v ): the street's level on a cell of its asphalt, else NaN; shut( u, v ): nothing is done there (a deck).
// Returns { near: Uint8Array of how much counts there (0..3), lower( x, y, z, over ): metres a point comes down }
export function ceiling( bad, S, ox, oz, lane, shut = null ) {

	const near = new Uint8Array( S * S ), C = new Float32Array( S * S ).fill( NaN ), cells = [];
	for ( let k = 0; k < bad.length; k += 2 ) for ( let v = Math.max( 0, bad[ k + 1 ] - NEAR ); v <= Math.min( S - 1, bad[ k + 1 ] + NEAR ); v ++ ) for ( let u = Math.max( 0, bad[ k ] - NEAR ); u <= Math.min( S - 1, bad[ k ] + NEAR ); u ++ ) {

		const w = Math.min( 3, NEAR + 1 - Math.max( Math.abs( u - bad[ k ] ), Math.abs( v - bad[ k + 1 ] ) ) ), q = v * S + u;
		if ( ! near[ q ] ) cells.push( q );
		if ( w > near[ q ] ) near[ q ] = w;

	}
	for ( const q of cells ) { const u = q % S, v = ( q - u ) / S; if ( shut && shut( u, v ) ) { near[ q ] = 0; continue; } C[ q ] = lane( u, v ); }
	// where the street's level itself falls off a ledge (a ramp beside a street, a wall between two of them) the low side's cells are no ceiling: the high side's surface bent down to them in the lane (-950,72)
	const off = cells.filter( q => { const u = q % S; for ( let b = - 1; b <= 1; b ++ ) for ( let a = - 1; a <= 1; a ++ ) if ( u + a >= 0 && u + a < S && C[ q + b * S + a ] > C[ q ] + LEDGE ) return true; return false; } );
	for ( const q of off ) { C[ q ] = NaN; near[ q ] = 0; }
	for ( let n = 0; n < OUT; n ++ ) {

		const add = [];
		for ( const q of cells ) {

			if ( C[ q ] === C[ q ] || ! near[ q ] ) continue;
			const u = q % S; let m = Infinity;
			for ( let b = - 1; b <= 1; b ++ ) for ( let a = - 1; a <= 1; a ++ ) { const p = q + b * S + a; if ( u + a < 0 || u + a >= S || ! ( C[ p ] === C[ p ] ) ) continue; m = Math.min( m, C[ p ] + RISE * Math.hypot( a, b ) ); }
			if ( m < Infinity ) add.push( q, m );

		}
		for ( let k = 0; k < add.length; k += 2 ) C[ add[ k ] ] = add[ k + 1 ];

	}
	const lower = ( x, y, z, over ) => {

		const a = ( x - ox ) * 2 - 0.5, b = ( oz - z ) * 2 - 0.5, i = Math.floor( a ), j = Math.floor( b ), p = a - i, q = b - j;
		let s = 0, w = 0, g = 0;
		for ( let dj = 0; dj < 2; dj ++ ) for ( let di = 0; di < 2; di ++ ) {

			const u = i + di, v = j + dj, t = ( di ? p : 1 - p ) * ( dj ? q : 1 - q );
			if ( t <= 0 || u < 0 || v < 0 || u >= S || v >= S ) continue;
			const c = C[ v * S + u ];
			g += t * near[ v * S + u ];
			if ( ! ( Math.abs( y - c ) < 1.2 ) ) continue; // (off the ceiling, or another level)
			s += t * c; w += t;

		}
		if ( w < 1e-6 || ! g ) return 0;
		const e = y - s / w - over;
		return e <= 0 ? 0 : e * Math.min( 1, g / 3 ) * Math.min( 1, Math.max( 0, ( 0.95 - e ) / 0.35 ) ); // (a surface that stands a metre up there is the wall's top or another street)

	};
	return { near, lower };

}

// Brings the triangles of a builder ( p positions, uv, i indices; v( x, z, lift, y ) makes a vertex ) under the ceiling. Returns how many corners came down.
// split: false = the corners only (a kerb's face)
export function* capUnder( B, over, { near, lower }, S, ox, oz, split = true, tick = null ) {

	const P = () => B.p.a, I = () => B.i.a, at = new Set();
	let list = [];
	for ( let t = 0, p = P(), n = I(), L = B.i.length; t + 2 < L; t += 3 ) {

		if ( tick && t % 768 === 0 && tick() ) { yield; p = P(); n = I(); } // (t steps by 3: `( t & 8191 ) === 0` looked at the clock every 8192 triangles, up to 17 ms)
		const a = n[ t ] * 3, b = n[ t + 1 ] * 3, c = n[ t + 2 ] * 3;
		const u0 = Math.max( 0, Math.floor( ( Math.min( p[ a ], p[ b ], p[ c ] ) - ox ) * 2 - 0.5 ) ), u1 = Math.min( S - 1, Math.ceil( ( Math.max( p[ a ], p[ b ], p[ c ] ) - ox ) * 2 ) ), v0 = Math.max( 0, Math.floor( ( oz - Math.max( p[ a + 2 ], p[ b + 2 ], p[ c + 2 ] ) ) * 2 - 0.5 ) ), v1 = Math.min( S - 1, Math.ceil( ( oz - Math.min( p[ a + 2 ], p[ b + 2 ], p[ c + 2 ] ) ) * 2 ) );
		let hit = false;
		for ( let v = v0; v <= v1 && ! hit; v ++ ) for ( let u = u0; u <= u1; u ++ ) if ( near[ v * S + u ] ) { hit = true; break; }
		if ( hit ) list.push( t );

	}
	const all = list.slice();
	const bends = new Map(), key = ( i, j ) => i < j ? i * 4194304 + j : j * 4194304 + i;
	// an edge to cut: the index of its middle, else - 1
	const cut = ( i, j ) => {

		const k = key( i, j ), had = bends.get( k );
		if ( had !== undefined ) return had;
		const p = P(), a = Math.min( i, j ) * 3, b = Math.max( i, j ) * 3, x = p[ a ], y = p[ a + 1 ], z = p[ a + 2 ], dx = p[ b ] - x, dy = p[ b + 1 ] - y, dz = p[ b + 2 ] - z, l = Math.hypot( dx, dz );
		let r = - 1;
		if ( l > SHORT ) {

			const m = Math.max( 4, Math.ceil( l / 0.4 ) ), e0 = lower( x, y, z, over ), e1 = lower( x + dx, y + dy, z + dz, over );
			for ( let q = 1; q < m; q ++ ) { const t = q / m; if ( Math.abs( lower( x + dx * t, y + dy * t, z + dz * t, over ) - e0 - ( e1 - e0 ) * t ) > BEND ) { r = B.v( x + dx / 2, z + dz / 2, 0, y + dy / 2 ); break; } }

		}
		bends.set( k, r );
		return r;

	};
	for ( let round = 0; split && round < 7 && list.length; round ++ ) {

		const next = [];
		for ( const t of list ) {

			if ( tick && ( next.length & 255 ) === 0 && tick() ) yield;
			const a = I()[ t ], b = I()[ t + 1 ], c = I()[ t + 2 ], ab = cut( a, b ), bc = cut( b, c ), ca = cut( c, a ), n = ( ab >= 0 ) + ( bc >= 0 ) + ( ca >= 0 );
			if ( ! n ) continue;
			let T;
			if ( n === 3 ) T = [ a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca ];
			else {

				// turned so that the edge that is not cut (or the only one that is) comes last
				const [ q, r, s, m1, m2 ] = n === 1 ? ( ab >= 0 ? [ a, b, c, ab ] : bc >= 0 ? [ b, c, a, bc ] : [ c, a, b, ca ] ) : ca < 0 ? [ a, b, c, ab, bc ] : ab < 0 ? [ b, c, a, bc, ca ] : [ c, a, b, ca, ab ];
				if ( n === 1 ) T = [ q, m1, s, m1, r, s ];
				else { // the corner between the two, and the rest cut along its shorter diagonal

					const p = P(), d = ( i, j ) => ( p[ i * 3 ] - p[ j * 3 ] ) ** 2 + ( p[ i * 3 + 2 ] - p[ j * 3 + 2 ] ) ** 2;
					T = d( q, m2 ) < d( m1, s ) ? [ m1, r, m2, q, m1, m2, q, m2, s ] : [ m1, r, m2, q, m1, s, m1, m2, s ];

				}

			}
			const A = I(); A[ t ] = T[ 0 ]; A[ t + 1 ] = T[ 1 ]; A[ t + 2 ] = T[ 2 ]; next.push( t );
			for ( let k = 3; k < T.length; k += 3 ) { next.push( B.i.length ); all.push( B.i.length ); B.i.push( T[ k ], T[ k + 1 ], T[ k + 2 ] ); }

		}
		list = next;

	}
	let down = 0;
	for ( const t of all ) for ( let k = 0; k < 3; k ++ ) {

		const i = I()[ t + k ];
		if ( at.has( i ) ) continue;
		at.add( i );
		const p = P(), e = lower( p[ i * 3 ], p[ i * 3 + 1 ], p[ i * 3 + 2 ], over );
		if ( e > 0.003 ) { p[ i * 3 + 1 ] -= e; down ++; }

	}
	// (their normals: flat-normals.js upright)
	if ( down && split ) B.up = at;
	return down;

}
