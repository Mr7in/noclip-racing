// The horizon's data work, without three and without the page (24 Dec 2026): used by src/horizon-worker.js and scripts/horizon-test.mjs.
// public/far/horizon.bin (scripts/far/build-horizon.py) says what stands on every 50 m cell; from it come
//   - mapPixels: a picture of the land seen from above (colour, and the ground's height in alpha) for what lies below the horizon
//   - profile: for every direction round a point, in three rings of distance, the thing that stands highest in the view: the height
//     of its top over the sea and how far it is (not an angle: so a camera that climbs sees it move at once, without a new table)
export const R2 = 2 * 6371000 * 1.15; // d^2 / R2 = how far the round earth has dropped at d metres (with the air's usual refraction)
export const RINGS = [ 2500, 8000, 60000 ]; // where each ring ends, metres
export const SEA = 255, LAKE = 254, HOUSE = 64;
const EDGE_H = 6; // land outside the terrain model's frame (the ends of the islands), metres over the sea

// raw: horizon.bin inflated; coarse: Int16 decimetres, its frame fe0, fn0, cw x ch nodes, `step` metres apart
export function decode( raw, coarse, F ) {

	const dv = new DataView( raw.buffer, raw.byteOffset, raw.byteLength );
	if ( dv.getUint32( 0, true ) !== 0x315a5248 ) throw new Error( 'horizon.bin' );
	const [ nx, ny, cell, e0, n0 ] = [ 0, 1, 2, 3, 4 ].map( k => dv.getInt32( 4 + k * 4, true ) );
	const what = raw.subarray( 24, 24 + nx * ny ), gnd = new Uint8Array( nx * ny ), top = new Uint8Array( nx * ny ); // metres over the sea
	for ( let j = 0, k = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++, k ++ ) {

		const w = what[ k ];
		if ( w === SEA ) continue;
		const x = Math.round( ( e0 + ( i + 0.5 ) * cell - F.fe0 ) / F.step - 0.5 ), y = Math.round( ( n0 + ( j + 0.5 ) * cell - F.fn0 ) / F.step - 0.5 );
		const o = y * F.cw + x;
		const g = x < 0 || y < 0 || x + 1 >= F.cw || y + 1 >= F.ch ? EDGE_H : ( coarse[ o ] + coarse[ o + 1 ] + coarse[ o + F.cw ] + coarse[ o + F.cw + 1 ] ) / 40;
		gnd[ k ] = Math.max( 1, Math.min( 120, g ) ); // 0 = the sea only
		top[ k ] = w === LAKE ? gnd[ k ] : Math.min( 255, gnd[ k ] + ( w & 63 ) * 2 );

	}

	return { nx, ny, cell, e0, n0, what, gnd, top };

}

// sRGB colours: open land, wood, houses, lake, sea (water far off mirrors the sky over the horizon: the sheet the game draws near is as pale)
export const COL = [ [ 128, 134, 88 ], [ 62, 82, 52 ], [ 158, 154, 146 ], [ 150, 174, 200 ], [ 150, 178, 206 ] ];
export const kindOf = w => w === SEA ? 4 : w === LAKE ? 3 : w & HOUSE ? 2 : w > 2 ? 1 : 0;

export function mapPixels( H ) {

	const out = new Uint8Array( H.nx * H.ny * 4 );
	for ( let k = 0, o = 0; k < H.what.length; k ++, o += 4 ) {

		const t = kindOf( H.what[ k ] ), c = COL[ t ];
		let v = 1;
		if ( t < 2 ) { const i = k % H.nx, j = ( k / H.nx ) | 0; v = 0.92 + 0.16 * ( ( ( ( i >> 3 ) * 73 + ( j >> 3 ) * 151 ) * 37 % 101 ) / 100 ); } // fields and stands of wood differ a little
		out[ o ] = c[ 0 ] * v; out[ o + 1 ] = c[ 1 ] * v; out[ o + 2 ] = c[ 2 ] * v; out[ o + 3 ] = H.gnd[ k ] * 2;

	}

	return out;

}

// E, N, eye: the point and its height over the sea. o: { az: directions, near: nothing nearer than this, houses: houses only from here on (the
// far city draws the nearer ones), towers: [ E, N, top over the sea, half width, from ] }.
// Float32 az x 3 rings x 4: [ top, distance, kind, tone ]; distance 0 = nothing stands there. Direction k: angle ( k + 0.5 ) / az * 2 PI - PI of
// atan2( south, east ), as the shader's atan( dir.z, dir.x ).
export function profile( H, E, N, eye, o ) {

	const az = o.az, out = new Float32Array( az * RINGS.length * 4 ), grow = o.grow || 0.006, { nx, ny, cell, e0, n0, what, top } = H;
	const px = ( E - e0 ) / cell, py = ( N - n0 ) / cell;
	// the distances once for all directions
	const D = []; for ( let d = o.near; d < RINGS[ RINGS.length - 1 ]; d += Math.max( cell * 0.7, d * grow ) ) D.push( d );
	const drop = D.map( d => d * d / R2 + eye ), dc = D.map( d => d / cell ), ring = D.map( d => RINGS.findIndex( r => d < r ) );
	for ( let k = 0; k < az; k ++ ) {

		const a = ( k + 0.5 ) / az * Math.PI * 2 - Math.PI, ux = Math.cos( a ), uy = - Math.sin( a );
		let r = 0, best = - 1e9, at = - 1, ac = 0;
		const put = () => {

			if ( at < 0 ) return;
			const q = ( r * az + k ) * 4, w = what[ ac ];
			// treetops are not a ruler's edge: a few metres up and down, by the place (7 m), so they stay where they are from table to table
			const e = Math.floor( ( E + ux * D[ at ] ) / 7 ), v = Math.floor( ( N + uy * D[ at ] ) / 7 );
			out[ q ] = top[ ac ] - ( kindOf( w ) === 1 ? ( ( Math.imul( e, 73856093 ) ^ Math.imul( v, 19349663 ) ) >>> 7 & 255 ) / 255 * 4.5 : 0 );
			out[ q + 1 ] = D[ at ]; out[ q + 2 ] = kindOf( w ); out[ q + 3 ] = ( ac * 7349 % 256 ) / 255;

		};

		for ( let s = 0; s < D.length; s ++ ) {

			if ( ring[ s ] !== r ) { put(); r = ring[ s ]; best = - 1e9; at = - 1; }
			const i = Math.floor( px + ux * dc[ s ] ), j = Math.floor( py + uy * dc[ s ] );
			if ( i < 0 || j < 0 || i >= nx || j >= ny ) continue;
			const c = j * nx + i, w = what[ c ];
			if ( w >= LAKE || ( w & HOUSE && D[ s ] < o.houses ) ) continue;
			const t = ( top[ c ] - drop[ s ] ) / D[ s ];
			if ( t > best ) { best = t; at = s; ac = c; }

		}

		put();

	}

	// spires and masts, narrower than a cell
	for ( const [ te, tn, h, w, from ] of o.towers || [] ) {

		const x = te - E, y = tn - N, d = Math.hypot( x, y );
		if ( d < Math.max( from || 0, o.near ) || d >= RINGS[ RINGS.length - 1 ] ) continue;
		const r = RINGS.findIndex( v => d < v ), mid = ( Math.atan2( - y, x ) + Math.PI ) / ( Math.PI * 2 ) * az, half = w / d / ( Math.PI * 2 ) * az, t = ( h - d * d / R2 - eye ) / d;
		const k0 = half < 0.5 ? Math.floor( mid ) : Math.round( mid - half ), k1 = half < 0.5 ? k0 : Math.round( mid + half ) - 1;
		for ( let k = k0; k <= k1; k ++ ) {

			const q = ( r * az + ( ( k % az ) + az ) % az ) * 4;
			if ( out[ q + 1 ] && ( out[ q ] - out[ q + 1 ] ** 2 / R2 - eye ) / out[ q + 1 ] > t ) continue;
			out[ q ] = h; out[ q + 1 ] = d; out[ q + 2 ] = 2; out[ q + 3 ] = 0.5;

		}

	}

	return out;

}
