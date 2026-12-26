// Street-side parking bays the map draws (base map areas of type 3) but the parking plan has no stalls in: stalls with lines, as rows of the
// plan ( [ x, z, px, pz, dx, dz, n, flags ] in cm, see src/paint.js parkFor ). Until 26 Dec 2026 cars stood in them without a line.
// d: the chunk's data ( a: areas, w: ways ), plan: the chunk's planned rows, clear( x, z ): nothing drives there. Pure: scripts/bay-rows-test.mjs.
const inPoly = ( P, x, z ) => {

	let inside = false;
	for ( let i = 0, j = P.length - 2; i < P.length; j = i, i += 2 ) { const xi = P[ i ], zi = P[ i + 1 ], xj = P[ j ], zj = P[ j + 1 ]; if ( ( zi > z ) !== ( zj > z ) && x < ( xj - xi ) * ( z - zi ) / ( zj - zi ) + xi ) inside = ! inside; }
	return inside;

};

// metres from a point to the nearest street of the chunk
function toStreet( d, x, z ) {

	let best = 1e9;
	for ( const w of d.w || [] ) {

		if ( w[ 0 ] > 3 || w[ 4 ] || w[ 6 ] || ! w[ 7 ] ) continue;
		const f = w[ 7 ];
		for ( let k = 0; k + 3 < f.length; k += 2 ) { const dx = f[ k + 2 ] - f[ k ], dz = f[ k + 3 ] - f[ k + 1 ], l2 = dx * dx + dz * dz, t = l2 ? Math.max( 0, Math.min( 1, ( ( x - f[ k ] ) * dx + ( z - f[ k + 1 ] ) * dz ) / l2 ) ) : 0; best = Math.min( best, Math.hypot( x - f[ k ] - dx * t, z - f[ k + 1 ] - dz * t ) ); }

	}
	return best;

}

export function bayRows( d, plan, clear ) {

	const out = [], mids = [];
	for ( const R of plan || [] ) for ( let k = 0; k < R[ 6 ]; k ++ ) mids.push( ( R[ 0 ] + R[ 2 ] * ( k + 0.5 ) + R[ 4 ] / 2 ) / 100, ( R[ 1 ] + R[ 3 ] * ( k + 0.5 ) + R[ 5 ] / 2 ) / 100 );
	for ( const [ type, P ] of d.a || [] ) {

		if ( type !== 3 || P.length < 6 ) continue;
		let best = 0, ux = 1, uz = 0, cx = 0, cz = 0, area = 0, taken = false;
		const n = P.length / 2;
		for ( let i = 0, j = P.length - 2; i < P.length; j = i, i += 2 ) {

			area += P[ j ] * P[ i + 1 ] - P[ i ] * P[ j + 1 ];
			const dx = P[ i ] - P[ j ], dz = P[ i + 1 ] - P[ j + 1 ], L = Math.hypot( dx, dz );
			if ( L > best ) { best = L; ux = dx / L; uz = dz / L; }
			cx += P[ i ] / n; cz += P[ i + 1 ] / n;

		}
		if ( ! best || Math.abs( area ) / 2 < 10 ) continue;
		for ( let i = 0; i < mids.length && ! taken; i += 2 ) taken = inPoly( P, mids[ i ], mids[ i + 1 ] );
		if ( taken ) continue; // the plan has this one
		let vx = - uz, vz = ux, u0 = 1e9, u1 = - 1e9, v0 = 1e9, v1 = - 1e9;
		for ( let i = 0; i < P.length; i += 2 ) { const x = P[ i ] - cx, z = P[ i + 1 ] - cz, u = x * ux + z * uz, v = x * vx + z * vz; u0 = Math.min( u0, u ); u1 = Math.max( u1, u ); v0 = Math.min( v0, v ); v1 = Math.max( v1, v ); }
		const deep = v1 - v0, len = u1 - u0;
		if ( deep < 1.9 || deep > 7 || len < 5 ) continue;
		// v runs from the kerb to the lane
		const um = ( u0 + u1 ) / 2, side = v => toStreet( d, cx + ux * um + vx * v, cz + uz * um + vz * v );
		if ( side( v0 ) < side( v1 ) ) { vx = - vx; vz = - vz; [ v0, v1 ] = [ - v1, - v0 ]; }
		// a shallow bay: along the kerb; a deep one: nose to the kerb
		const along = deep < 4.2, step = along ? 5.8 : 2.5, count = Math.floor( ( len + 0.05 ) / step );
		if ( count < 1 ) continue;
		const dep = along ? Math.min( deep, 2.5 ) : Math.min( deep, 5.2 ), s0 = um - count * step / 2;
		const from = along ? v0 : v1, dir = along ? dep : - dep; // along: kerb to lane; else from the aisle in
		let a = - 1;
		for ( let k = 0; k <= count; k ++ ) {

			let ok = k < count;
			if ( ok ) for ( const [ e, g ] of [ [ 0.5, 0.5 ], [ 0.12, 0.15 ], [ 0.88, 0.15 ], [ 0.12, 0.85 ], [ 0.88, 0.85 ] ] ) {

				const u = s0 + ( k + e ) * step, v = from + dir * g;
				if ( ! inPoly( P, cx + ux * u + vx * v, cz + uz * u + vz * v ) ) { ok = false; break; }

			}
			if ( ok && clear && ! clear( cx + ux * ( s0 + ( k + 0.5 ) * step ) + vx * ( from + dir / 2 ), cz + uz * ( s0 + ( k + 0.5 ) * step ) + vz * ( from + dir / 2 ) ) ) ok = false;
			if ( ok ) { if ( a < 0 ) a = k; continue; }
			if ( a >= 0 ) {

				const u = s0 + a * step;
				out.push( [ cx + ux * u + vx * from, cz + uz * u + vz * from, ux * step, uz * step, vx * dir, vz * dir ].map( m => Math.round( m * 100 ) ).concat( k - a, 1 | ( along ? 2 : 0 ) | 10 << 4 ) );
				a = - 1;

			}

		}

	}
	return out;

}
