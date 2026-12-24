// vigur.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)


// a kicker: ( x, z ) is the lip, ( dx, dz ) the way it is driven. Height above the ground under it at a point, or null off it
export function kicker( x, z, dx, dz, o = {} ) { const l = Math.hypot( dx, dz ) || 1; return { x, z, dx: dx / l, dz: dz / l, len: 5, h: 0.55, w: 7, back: 1.4, ...o }; }

// ( x, z ) => true within r of a course's driving line (closed path of [ x, z ] points): the map's lamps, signs and benches
// that stand on the line are left out (roads.js buildProps asks main.js placeClear). Kaardipatrull mxna6mbt, 14 Dec 2026: a
// street lamp of the Vanasadam yard stood in the middle of the Sadama vigursõit lane
export function corridor( paths, r ) {

	const G = new Map(), C = 16, r2 = r * r, key = ( i, j ) => i * 100003 + j;
	for ( const P of paths ) for ( let i = 0; i < P.length; i ++ ) {

		const a = P[ i ], b = P[ ( i + 1 ) % P.length ];
		if ( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) > 30 ) continue; // a jump back to the start of another piece
		const seg = [ a[ 0 ], a[ 1 ], b[ 0 ], b[ 1 ] ];
		for ( let ci = Math.floor( ( Math.min( a[ 0 ], b[ 0 ] ) - r ) / C ); ci <= Math.floor( ( Math.max( a[ 0 ], b[ 0 ] ) + r ) / C ); ci ++ )
			for ( let cj = Math.floor( ( Math.min( a[ 1 ], b[ 1 ] ) - r ) / C ); cj <= Math.floor( ( Math.max( a[ 1 ], b[ 1 ] ) + r ) / C ); cj ++ ) {

				const k = key( ci, cj ); let c = G.get( k ); if ( ! c ) G.set( k, c = [] ); c.push( seg );

			}

	}

	return ( x, z ) => {

		for ( const s of G.get( key( Math.floor( x / C ), Math.floor( z / C ) ) ) || [] ) {

			const dx = s[ 2 ] - s[ 0 ], dz = s[ 3 ] - s[ 1 ], l2 = dx * dx + dz * dz || 1;
			const t = Math.max( 0, Math.min( 1, ( ( x - s[ 0 ] ) * dx + ( z - s[ 1 ] ) * dz ) / l2 ) );
			if ( ( x - s[ 0 ] - dx * t ) ** 2 + ( z - s[ 1 ] - dz * t ) ** 2 < r2 ) return true;

		}

		return false;

	};

}
