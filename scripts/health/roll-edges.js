// The edges of the big roads out of town (map health, 20 Dec 2026). Run in the game's page by edges.py. lanes.py rolls the wheel tracks; a car that cuts a bend or overtakes puts two wheels on the
// asphalt's edge and the gravel beside it. For every kind-1 and 2 ground way outside the town signs (there a kerb is right) and both its sides, every half metre: the last drawn asphalt is looked for
// as world.ground does it, then
//   step  the surface jumps 0.15 m+ from one half metre to the next along a line 0.4 m inside the edge, 0.6 m or 1.5 m outside it
//         (1.2 m and more from one half metre to the next is an abutment or the end of an upper road, a solid thing: left out, and so is a lip that high going up)
//   lip   it drops or rises 0.15 m+ within a quarter of a metre across, from the asphalt out to 0.65 m (a bank that falls evenly is none)
// A line that lies on another street is left out, and what lies behind a crash barrier, a parapet or a wall. Returns { ways, metres, missing, edges: [ x, z, step | lip, metres, way id, metres past the edge, side ] }.
export function rollEdges( R, W, x, z, widthFn, radius = 375, recall = false ) {

	const verge = R.constructor.prototype.verge, out = { ways: 0, metres: 0, missing: 0, edges: [] }, near = ( a, b ) => Math.abs( a - x ) < radius && Math.abs( b - z ) < radius;
	if ( recall ) R.verge = () => null; // the recall test: the ground as it was before the verge (world.ground asks this)
	const top = ( a, b, y ) => R.driveY( a, b, y ) ?? ( R.surface( a, b ) ? W.height( a, b ) + 0.065 : null );
	const V = window.__game.vehicle.pos.clone(), n3 = V.clone(), still = V.clone().set( 0, 0, 0 );
	const blocked = ( a, y, b ) => { V.set( a, y, b ); return W.barrier && W.barrier( V, n3 ) > 0 || W.railHit && W.railHit( V, n3, still ) > 0; };
	try {

		for ( const c of R.chunks.values() ) for ( const w of ( c.group && c.data?.w ) || [] ) {

			if ( w[ 0 ] > 2 || w[ 4 ] || w[ 10 ] ) continue;
			const f = w[ 7 ], ys = w[ 9 ], width = widthFn( w ); let station = w[ 11 ]?.[ 1 ] || 0, counted = false;
			const prev = new Map();
			for ( let k = 0; k + 3 < f.length; k += 2 ) {

				const dx = f[ k + 2 ] - f[ k ], dz = f[ k + 3 ] - f[ k + 1 ], L = Math.hypot( dx, dz ); if ( ! L ) continue;
				const m = Math.ceil( L / 0.5 ), ux = dx / L, uz = dz / L;
				for ( let j = k ? 1 : 0; j <= m; j ++ ) {

					const t = j / m, cx = f[ k ] + dx * t, cz = f[ k + 1 ] + dz * t, hw = ( width ? width( station + L * t ) : w[ 1 ] ) / 2;
					if ( ! near( cx, cz ) ) { prev.clear(); continue; }
					const y = ( Array.isArray( ys ) ? ys[ k / 2 ] * ( 1 - t ) + ys[ k / 2 + 1 ] * t : W.height( cx, cz ) ) + 0.4;
					for ( const side of [ - 1, 1 ] ) {

						const at = o => [ cx + uz * side * o, cz - ux * side * o ], drop = () => { for ( const q of [ 0, 1, 2 ] ) prev.delete( side * 4 + q ); };
						const [ px, pz ] = at( hw + 0.3 );
						if ( ! R.at( px, pz )?.group ) { out.missing ++; drop(); continue; }
						const v = verge.call( R, px, pz );
						if ( ! v || v[ 0 ] < v[ 5 ] + 0.1 ) { drop(); continue; } // in town, or the edge lies on another road
						let o = hw - 0.3; while ( o > 0.4 && o > hw - 3.3 && top( ...at( o ), y ) === null ) o -= 0.5;
						if ( o <= 0.4 || o <= hw - 3.3 ) { drop(); continue; }
						const e = o + 0.3, h = q => { const p = at( q ); return W.ground( p[ 0 ], p[ 1 ], y ); }, put = ( q, type, d ) => { const p = at( q ); out.edges.push( [ + p[ 0 ].toFixed( 1 ), + p[ 1 ].toFixed( 1 ), type, + d.toFixed( 2 ), w[ 12 ], + ( q - e ).toFixed( 2 ), side ] ); };
						// a crash barrier, a parapet or a wall on the way out: no wheel gets past it (half of the first run's largest finds were drops behind one, 13663,-1709; -7172,11025; 7633,8514)
						let stop = Infinity; for ( let q = e - 0.4; q <= e + 1.6 && stop === Infinity; q += 0.25 ) { const p = at( q ); if ( blocked( p[ 0 ], y + 0.15, p[ 1 ] ) ) stop = q - 0.05; }
						if ( ! counted ) { counted = true; out.ways ++; }
						out.metres += L / m;
						[ - 0.4, 0.6, 1.5 ].forEach( ( q, i ) => {

							const key = side * 4 + i, p = at( e + q ), b = e + q > stop || q > 0 && R.laneDepth( p[ 0 ], p[ 1 ] ) > - 0.3 ? null : { e, h: h( e + q ) }, a = prev.get( key );
							if ( a && b && Math.abs( a.e - e ) < 0.3 && Math.abs( b.h - a.h ) > 0.15 && Math.abs( b.h - a.h ) < 1.2 ) put( e + q, 'step', b.h - a.h );
							if ( b ) prev.set( key, b ); else prev.delete( key );

						} );
						if ( stop <= e + 0.65 || R.laneDepth( ...at( e + 0.65 ) ) > - 0.3 ) continue;
						let worst = 0, wq = 0; for ( let q = - 0.1; q < 0.6; q += 0.125 ) { const d = h( e + q + 0.25 ) - h( e + q ); if ( Math.abs( d ) > Math.abs( worst ) ) { worst = d; wq = q; } }
						if ( Math.abs( worst ) > 0.15 && worst < 1.2 ) put( e + wq, 'lip', worst );

					}

				}
				station += L;

			}

		}

	} finally { if ( recall ) delete R.verge; }
	return out;

}
