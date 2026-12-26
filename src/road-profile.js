// Kept free of Three.js for use by the map health sweep and its tests.
export function widthFn( w ) {

	const X = w[ 11 ];
	if ( ! X || ! ( X[ 3 ] || X[ 7 ] ) ) return null;
	const W = w[ 1 ], L = X[ 2 ], T0 = X[ 3 ], d0 = X[ 4 ] - W, T1 = X[ 7 ], d1 = X[ 8 ] - W;
	const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );
	return s => W + ( T0 ? d0 * ( 1 - ease( s / T0 ) ) : 0 ) + ( T1 ? d1 * ( 1 - ease( ( L - s ) / T1 ) ) : 0 );

}

// A footbridge above a street must not catch the car below. Its own ramp
// and vehicles already on the path remain supported. Other decks keep the
// usual landing tolerance. yRef is the body or wheel height, in metres.
export function reachesDeck( y, yRef, foot ) {

	return Number.isFinite( y ) && ( yRef === undefined || yRef > y - ( foot ? 0.35 : 1.5 ) );

}

// On a deck: the height that carries the car, the deck's or that of a street drawn up to 1.5 m over it (a deck's round end dips under
// the street it runs into). `street` NaN: none there.
export function overDeck( deck, street, yRef ) {

	return street > deck && street < deck + 1.5 && ( yRef === undefined || yRef > street - 1.5 ) ? street : deck;

}

// The rim of a car deck (Martin, 25 Dec 2026: "the car falls through"). The deck's raster is whole metre cells and ends in teeth up to a metre inside the
// parapet, which stops the car's body and not its outer wheels: a wheel past the last cell stood on the street 6..9 m below, the car rolled 60 degrees
// against the parapet and stuck (edge drives of 134 places). A cell's width round a car deck carries a wheel that is at the deck's level.
// V: the deck's cells (N x N), foot: cells of footbridges (no rim there: they are not driven), ( fx, fy ) in cells. NaN: no rim here.
export function deckRim( V, foot, N, fx, fy, yRef ) {

	if ( yRef === undefined ) return NaN; // only for something that stands there, never for what is laid out along a road
	const i = Math.floor( fx ), j = Math.floor( fy );
	let best = 2.5, y = NaN;
	for ( let b = Math.max( 0, j - 1 ); b <= Math.min( N - 1, j + 1 ); b ++ ) for ( let a = Math.max( 0, i - 1 ); a <= Math.min( N - 1, i + 1 ); a ++ ) {

		const k = b * N + a, v = V[ k ], d = ( a + 0.5 - fx ) ** 2 + ( b + 0.5 - fy ) ** 2;
		if ( v !== v || d >= best || yRef < v - 0.3 || ( foot && foot[ k ] ) ) continue;
		best = d; y = v;

	}
	return y;

}

// The way up of the ground at ( x, z ), read a metre to either side (world.js groundNormal; the plate under each wheel is laid on it, drive.js).
// Where one side lies behind a wall or a railing it is another level, not a slope: that side does not count. The mean of the two leant the plate 60 degrees
// and more a metre before the edge of a deck or a ramp, and it threw the car on its side (Martin, 26 Dec 2026: T1's spirals and every viaduct). With no
// wall there (a kicker's lip, a loading dock) the mean stays: the jumps are driven and ranked with it.
// ground( x, z ) -> height; walled( x, y, z ) -> is there a wall within a body ball's reach of that point. Fills out = [ nx, ny, nz ], not normalised.
export const CLIFF = 0.6;
export function groundUp( ground, walled, x, z, out ) {

	const w = ground( x - 1, z ), e = ground( x + 1, z ), n = ground( x, z - 1 ), s = ground( x, z + 1 );
	let dx = ( e - w ) / 2, dz = ( s - n ) / 2;
	if ( Math.abs( e - w ) > CLIFF || Math.abs( s - n ) > CLIFF ) {

		const y = ground( x, z );
		const side = ( below, above, ax, az, mean ) => {

			const a = y - below, b = above - y;
			if ( Math.abs( a - b ) <= CLIFF ) return mean;
			const up = Math.abs( b ) > Math.abs( a ) ? 0.5 : - 0.5; // which side is the odd one: half way to the point read there, and just past it
			const own = up > 0 ? a : b; // (both sides steep, a strip between two edges: level)
			return walled( x + ax * up, y + 0.4, z + az * up ) || walled( x + ax * up * 2.4, y + 0.4, z + az * up * 2.4 ) ? Math.abs( own ) > CLIFF ? 0 : own : mean;

		};
		dx = side( w, e, 1, 0, dx ); dz = side( n, s, 0, 1, dz );

	}
	out[ 0 ] = - dx; out[ 1 ] = 1; out[ 2 ] = - dz;
	return out;

}

// A footway that OSM maps as a bridge of its own beside a road's (25 Dec 2026): its cells took the car deck's outer lane (the nearer axis wins), and it is eased
// down to the bank at its ends, so the lane's edge dropped 0.6..2.1 m at the deck's end and threw the car on five bridges of the west and the ring road.
// Where there is a car deck it carries the car, whatever height the footway has there (it hangs up to 6.5 m under Pärnu mnt's viaduct; one cell holds one
// height, and a floor under the car comes before one on a footbridge crossing over it). A street on the ground up to 3 m over the footway's cells keeps them too.
// V deck cells after the footbridges, car the same before them (null: no car deck here), road the ground streets' cells
export function footBeside( V, foot, car, road ) {

	let n = 0;
	for ( let k = 0; k < V.length; k ++ ) {

		if ( ! foot[ k ] ) continue;
		const c = car ? car[ k ] : NaN, r = road ? road[ k ] : NaN;
		if ( c === c ) { V[ k ] = c; foot[ k ] = 0; n ++; }
		else if ( r - V[ k ] > 0.1 && r - V[ k ] < 3 ) { V[ k ] = NaN; foot[ k ] = 0; n ++; }

	}
	return n;

}

// Pirita, north bank. Along and across the path between the two surveyed
// points. The smoothed hillside contains the high road even before spreading.
// Cap the off-road surface at the path and taper back into the existing bank.
// Never raise the shoreline or change cells occupied by a road.
export function bankHeight( x, z, y ) {

	const dx = x - 5199, dz = z + 3334, len = Math.hypot( 32, 30 );
	const along = Math.abs( ( dx * 32 + dz * 30 ) / len );
	const across = ( dx * 30 - dz * 32 ) / len;
	// at the north east end the lidar's bank stays low further from the path (2.4 m at 5218,-3325, the game's 4.7: the paving down
	// from the bridge lay 2 m over it, 21 Dec 2026): the taper there is 11 m wide. Nearer the bridge the abutment stands close by it.
	const e = Math.min( 1, Math.max( 0, ( ( dx * 32 + dz * 30 ) / len - 15 ) / 4 ) );
	const t = Math.max( 0, ( along - 24 ) / 10, ( across - 1.8 ) / ( 5 + 6 * e ), ( -across - 2 ) / 5 );
	// The raised pavement and its drape add 12 to 26 cm to the supporting bed.
	const bed = 1.36;
	if ( t >= 1 || y <= bed ) return y;
	return bed + ( y - bed ) * t * t * ( 3 - 2 * t );

}

// The ground's level at a cell ( u east, v north, metres in the chunk ) outside a map wall whose foot level is `foot`: that of the street
// (raster V, N x N, NaN: none) next to it across the wall ( du, dv: the unit step away from it ), full to 2.5 m from the street, the foot's from 5 m on.
// A street more than 0.7 m off the foot is another level.
export function footLevel( V, N, u, v, du, dv, foot ) {

	for ( let e = 0.5; e < 5; e += 0.5 ) for ( const s of [ 1, - 1 ] ) {

		const i = Math.floor( u + du * e * s ), j = Math.floor( v + dv * e * s );
		if ( i < 0 || j < 0 || i >= N || j >= N ) continue;
		const y = V[ j * N + i ];
		if ( y === y && Math.abs( y - foot ) < 0.7 ) return foot + ( y - foot ) * Math.min( 1, ( 5 - e ) / 2.5 );

	}
	return foot;

}

// Both survey profiles run west to east. Interpolate by distance along x
// first, then between the service roads. Tracks, sleepers and their collision
// surface all use this same adjustment through the terrain grid.
function section( rows, x ) {

	let i = 0, j = rows.length - 1;
	if ( x < rows[ i ][ 0 ] || x > rows[ j ][ 0 ] ) return null;
	while ( j - i > 1 ) {

		const k = ( i + j ) >> 1;
		if ( rows[ k ][ 0 ] <= x ) i = k; else j = k;

	}
	const a = rows[ i ], b = rows[ j ], t = ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] );
	return [ a[ 1 ] + t * ( b[ 1 ] - a[ 1 ] ), a[ 2 ] + t * ( b[ 2 ] - a[ 2 ] ) ];

}

export function yardHeight( rows, x, z, y ) {

	const a = section( rows[ 38718 ], x ), b = section( rows[ 38717 ], x );
	if ( ! a || ! b || z <= a[ 0 ] || z >= b[ 0 ] ) return y;
	const f = ( z - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] );
	const t = Math.min( 1, ( z - a[ 0 ] ) / 6, ( b[ 0 ] - z ) / 6, ( x - 3790 ) / 90, ( 4500 - x ) / 24 );
	if ( t <= 0 ) return y;
	return y + ( a[ 1 ] + f * ( b[ 1 ] - a[ 1 ] ) - y ) * t * t * ( 3 - 2 * t );

}
// Junction records are [x,z,radius,height,level]. A bridge or tunnel above
// a surface road must not cut its kerb or fallback markings.
export function nearJunction( junctions, x, z, pad, level ) {
  for (let k=0;k+4<junctions.length;k+=5) {
    if (junctions[k+4] !== level) continue;
    const r=junctions[k+2]+pad;
    if (Math.hypot(junctions[k]-x,junctions[k+1]-z)<r) return true;
  }
  return false;
}
