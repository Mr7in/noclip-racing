// Streets on a port's flat quays lie on the quay, whatever height the map read for them off the lidar (roads.js, "on a port's flat quays"). The neighbours' pieces that reach into a chunk (its ghosts, d.g) kept
// the map's height: they shape the ground past the seam (rim-seeds.js) and the surfaces over the lanes (lane-cap.js), so the quay stood 0.35..0.6 m higher or lower on one side of every chunk seam a street
// crosses (Vanasadam 1250,-1147; 1500,-1199; map health lanes, 20 Dec 2026).
// A street that climbs to a linkspan's hinge over its last 15 m (the one exception) takes the quay up with it: the real ramps are paved fans as wide as the linkspan (1251,-967; 1265,-912).
//   ghosts: 10 numbers ( ax, az, ay, bx, bz, by, half width, level, kind, ... ), ids in d.gi; d.climb gets the climbing segments [ ax, az, ay, bx, bz, by, half width ]
export const CLIMB = 15;
export function quayLevel( d, flat, base ) {

	const G = d.g || [], gi = d.gi || [], H = [];
	const hinge = ( x, z, y ) => { const dy = y - base( x, z ); if ( dy >= 0.15 && dy <= 1.5 && ! H.some( h => Math.hypot( h.x - x, h.z - z ) < 0.3 ) ) H.push( { x, z, y, dy, ids: new Set() } ); };
	const ends = ( f, n ) => [ [ f[ 0 ], f[ 1 ] ], [ f[ n - 2 ], f[ n - 1 ] ] ];
	for ( const w of d.w || [] ) if ( w[ 4 ] === 1 && w[ 0 ] <= 3 && Array.isArray( w[ 9 ] ) ) { const f = w[ 7 ], m = w[ 9 ].length; hinge( f[ 0 ], f[ 1 ], w[ 9 ][ 0 ] ); hinge( f[ f.length - 2 ], f[ f.length - 1 ], w[ 9 ][ m - 1 ] ); }
	for ( let k = 0; k < G.length; k += 10 ) if ( G[ k + 7 ] === 1 && G[ k + 8 ] <= 3 ) for ( const e of [ 0, 3 ] ) hinge( G[ k + e ], G[ k + e + 1 ], G[ k + e + 2 ] );
	for ( const h of H ) {

		const at = ( x, z ) => Math.hypot( x - h.x, z - h.z ) < 0.3;
		for ( const w of d.w || [] ) if ( ! w[ 4 ] && w[ 0 ] <= 3 && ends( w[ 7 ], w[ 7 ].length ).some( p => at( ...p ) ) ) h.ids.add( w[ 12 ] );
		gi.forEach( ( id, q ) => { const k = q * 10; if ( ! G[ k + 7 ] && G[ k + 8 ] <= 3 && ( at( G[ k ], G[ k + 1 ] ) || at( G[ k + 3 ], G[ k + 4 ] ) ) ) h.ids.add( id ); } );

	}
	const up = ( id, x, z ) => { let y = base( x, z ); for ( const h of H ) { const r = Math.hypot( x - h.x, z - h.z ); if ( h.ids.has( id ) && r < CLIMB ) y = Math.max( y, base( x, z ) + h.dy * ( 1 - r / CLIMB ) ); } return y; };
	const seg = []; let n = 0;
	const climbs = ( id, ax, az, ay, bx, bz, by, hw ) => { if ( H.some( h => h.ids.has( id ) && Math.min( Math.hypot( ax - h.x, az - h.z ), Math.hypot( bx - h.x, bz - h.z ) ) < CLIMB ) ) seg.push( [ ax, az, ay, bx, bz, by, hw ] ); };
	for ( let k = 0, q = 0; k < G.length; k += 10, q ++ ) {

		if ( G[ k + 7 ] ) continue;
		for ( const e of [ 0, 3 ] ) if ( flat( G[ k + e ], G[ k + e + 1 ] ) ) { const y = up( gi[ q ], G[ k + e ], G[ k + e + 1 ] ); if ( Math.abs( y - G[ k + e + 2 ] ) > 0.01 ) n ++; G[ k + e + 2 ] = y; }
		climbs( gi[ q ], G[ k ], G[ k + 1 ], G[ k + 2 ], G[ k + 3 ], G[ k + 4 ], G[ k + 5 ], G[ k + 6 ] );

	}
	for ( const w of d.w || [] ) if ( ! w[ 4 ] && Array.isArray( w[ 9 ] ) ) for ( let q = 0, f = w[ 7 ]; q * 2 + 3 < f.length; q ++ ) climbs( w[ 12 ], f[ q * 2 ], f[ q * 2 + 1 ], w[ 9 ][ q ], f[ q * 2 + 2 ], f[ q * 2 + 3 ], w[ 9 ][ q + 1 ], w[ 1 ] / 2 );
	if ( seg.length ) d.climb = seg;
	// the discs and caps at the hinge itself
	for ( const h of H ) { for ( const K of [ 'j', 'jc' ] ) for ( let k = 0, A = d[ K ] || []; k < A.length; k += 5 ) if ( Math.hypot( A[ k ] - h.x, A[ k + 1 ] - h.z ) < 0.3 && ! A[ k + 4 ] ) A[ k + 3 ] = h.y; for ( const p of d.jp || [] ) if ( Math.hypot( p[ 1 ] - h.x, p[ 2 ] - h.z ) < 0.3 && Math.abs( p[ 0 ] - h.y ) < 1.5 ) p[ 0 ] = h.y; }
	return n;

}

// the height of a climbing street at a point of its width, else the quay's
export function onClimb( seg, x, z, y ) {

	let best = 1e9, out = y;
	for ( const [ ax, az, ay, bx, bz, by, hw ] of seg ) {

		const dx = bx - ax, dz = bz - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ), r = Math.hypot( ax + dx * t - x, az + dz * t - z );
		if ( r > hw + 0.25 || r >= best ) continue;
		best = r; out = Math.max( y, ay + ( by - ay ) * t );

	}
	return out;

}
