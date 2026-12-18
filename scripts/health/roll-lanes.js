// Sample all mapped lanes. Run in the same game page as steps.py.
export function rollLanes( R, W, x, z, widthFn, radius = 375 ) {

	const result = { ways: 0, samples: 0, seams: 0, levels: [ 0, 0, 0 ], steps: [], missing: 0 };
	const inside = ( a, b ) => Math.abs( a - x ) < radius && Math.abs( b - z ) < radius;
	const tile = t => Math.floor( t / 250 );
	const check = ( a, b, w, offset ) => {

		if ( ! a || ! b || Math.abs( b.h - a.h ) <= 0.15 ) return;
		result.steps.push( [ +b.x.toFixed( 1 ), +b.z.toFixed( 1 ), +( b.h - a.h ).toFixed( 2 ), w[ 12 ], +offset.toFixed( 2 ), 1, w[ 0 ], w[ 4 ] ] );

	};
	const sample = ( px, pz, ref ) => {

		if ( ! R.at( px, pz )?.group ) { result.missing ++; return null; }
		const h = W.ground( px, pz, ref );
		if ( ! Number.isFinite( h ) ) { result.missing ++; return null; }
		result.samples ++;
		return { x: px, z: pz, h };

	};
	for ( const c of R.chunks.values() ) for ( const w of ( c.group && c.data?.w ) || [] ) {

		if ( w[ 0 ] > 3 || w[ 10 ] ) continue;
		const f = w[ 7 ], ys = w[ 9 ], width = widthFn( w ), lanes = Math.max( 1, w[ 2 ] || 1, Math.round( w[ 1 ] / 3.6 ) );
		let counted = false, station = w[ 11 ]?.[ 1 ] || 0;
		for ( let k = 0; k + 3 < f.length; k += 2 ) {

			const dx = f[ k + 2 ] - f[ k ], dz = f[ k + 3 ] - f[ k + 1 ], L = Math.hypot( dx, dz );
			if ( ! L ) continue;
			const m = Math.ceil( L / 0.5 ), ux = dx / L, uz = dz / L;
			const previous = new Map(), checked = new Set();
			for ( let j = 0; j <= m; j ++ ) {

				const t = j / m, cx = f[ k ] + dx * t, cz = f[ k + 1 ] + dz * t;
				const span = width ? width( station + L * t ) : w[ 1 ];
				const pitch = span / lanes, track = Math.max( 0, Math.min( 0.9, pitch / 2 - 0.25 ) );
				const y = Array.isArray( ys ) ? ys[ k / 2 ] * ( 1 - t ) + ys[ k / 2 + 1 ] * t : W.height( cx, cz );
				for ( let lane = 0; lane < lanes; lane ++ ) for ( const side of [ -1, 0, 1 ] ) {

					if ( ! track && side ) continue;
					const id = lane * 3 + side, offset = ( lane + 0.5 - lanes / 2 ) * pitch + side * track;
					const px = cx + uz * offset, pz = cz - ux * offset;
					if ( ! inside( px, pz ) ) { previous.delete( id ); continue; }
					if ( ! counted ) { counted = true; result.ways ++; result.levels[ w[ 4 ] ] ++; }
					const a = previous.get( id ), b = sample( px, pz, ( a?.h ?? y ) + 0.65 );
					check( a, b, w, offset );
					previous.set( id, b );
					// Packed ways stop at the seam. Probe both sides even when the next
					// point belongs to a different piece. Never bridge a missing tile.
					const rx = px - Math.round( px / 250 ) * 250, rz = pz - Math.round( pz / 250 ) * 250;
					for ( const [ delta, dir, axis ] of [ [ rx, ux, 0 ], [ rz, uz, 1 ] ] ) {

						if ( Math.abs( dir ) < 0.01 || Math.abs( delta / dir ) > 0.26 || checked.has( id + ':' + axis ) ) continue;
						checked.add( id + ':' + axis );
						const sx = px - delta / dir * ux, sz = pz - delta / dir * uz;
						const lo = sample( sx - ux * 0.24, sz - uz * 0.24, y + 0.65 );
						const hi = sample( sx + ux * 0.24, sz + uz * 0.24, ( lo?.h ?? y ) + 0.65 );
						if ( lo && hi && ( tile( lo.x ) !== tile( hi.x ) || tile( lo.z ) !== tile( hi.z ) ) ) {

							result.seams ++;
							check( lo, hi, w, offset );

						}

					}

				}

			}
			station += L;

		}

	}
	return result;

}
