// malls.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import DECK from './airport-deck.json';


// no lamps, signs or trees of the map under an open deck (they would stick up through it) or on its ramps
export function deckClear( x, z ) {

	for ( const s of DECK.sites ) {

		if ( Math.hypot( x - s.c[ 0 ], z - s.c[ 1 ] ) > s.r ) continue;
		for ( const b of s.blocks ) if ( inPoly( b.p, x, z ) ) return true;
		for ( const r of s.ramps ) if ( new Ramp( r.pts, r.w + 1, r.kind ).at( x, z ) !== null ) return true;

	}

	return false;

}

export function inPoly( P, x, z ) {

	let c = false;
	for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) {

		const a = P[ i ], b = P[ j ];
		if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) c = ! c;

	}

	return c;

}

// a ramp: a polyline with heights and a width
export class Ramp {

	constructor( pts, w, kind ) {

		this.pts = pts; this.w = w; this.kind = kind;
		const xs = pts.map( p => p[ 0 ] ), zs = pts.map( p => p[ 1 ] );
		this.bb = [ Math.min( ...xs ) - w, Math.max( ...xs ) + w, Math.min( ...zs ) - w, Math.max( ...zs ) + w ];

	}

	// every height of the ramp at (x, z): where it bends, two pieces can lie over the same spot
	at( x, z, out ) {

		const b = this.bb;
		if ( x < b[ 0 ] || x > b[ 1 ] || z < b[ 2 ] || z > b[ 3 ] ) return null;
		const P = this.pts, n = P.length;
		let first = null;
		for ( let i = 0; i + 1 < n; i ++ ) {

			const a = P[ i ], c = P[ i + 1 ], dx = c[ 0 ] - a[ 0 ], dz = c[ 1 ] - a[ 1 ], L2 = dx * dx + dz * dz;
			let t = ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / L2;
			// the ends reach 0.3 m past the first and last point, so a ramp meets the street and the deck without a gap
			const L = Math.sqrt( L2 ), lo = i === 0 ? - 0.3 / L : 0, hi = i + 2 === n ? 1 + 0.3 / L : 1;
			if ( t < lo || t > hi ) {

				// a wide ramp on solid ground bends: the wedge outside a bend belongs to no piece, it lies at the bend's own level
				const o = t > hi && i + 2 < n ? c : null;
				if ( this.kind === 'bank' && o && ( x - o[ 0 ] ) ** 2 + ( z - o[ 1 ] ) ** 2 <= this.w * this.w / 4 && L * ( t - 1 ) < 1 ) { if ( ! out ) return o[ 2 ]; out.push( o[ 2 ] ); if ( first === null ) first = o[ 2 ]; }
				continue;

			}

			const ex = x - a[ 0 ] - dx * t, ez = z - a[ 1 ] - dz * t;
			if ( ex * ex + ez * ez > this.w * this.w / 4 ) continue;
			t = Math.max( 0, Math.min( 1, t ) );
			const y = a[ 2 ] + ( c[ 2 ] - a[ 2 ] ) * t;
			if ( ! out ) return y;
			out.push( y ); if ( first === null ) first = y;

		}

		return first;

	}

}
