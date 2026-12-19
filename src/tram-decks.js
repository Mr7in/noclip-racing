// A tram bed on a bridge lies level with the carriageways beside it: the lidar reads its ballast and rails 0.2..0.4 m higher, the slabs met in an
// unseen step that threw the car (Pärnu mnt viaduct; Martin, 13 Dec 2026). The neighbours' pieces that reach into the chunk (`g`, 10 numbers: ax, az,
// ay, bx, bz, by, half width, level, kind, ...; `gi` their way ids) go with them and count as carriageways too: left at the old height they stood as a
// 0.31 m step across the lanes at every chunk seam on the viaduct (95,2000, map health 19 Dec 2026).
export function levelTram( d ) {

	if ( ! d || ! d.w || d.tramLevel ) return;
	d.tramLevel = true;
	const beds = d.w.filter( w => w[ 4 ] === 1 && w[ 10 ] && Array.isArray( w[ 9 ] ) );
	if ( ! beds.length ) return;
	const ids = new Set( beds.map( w => w[ 12 ] ) ), road = []; // [ ax, az, ay, bx, bz, by, way ]
	d.w.forEach( ( w, n ) => { if ( w[ 4 ] === 1 && w[ 0 ] <= 3 && ! w[ 10 ] && w[ 9 ] ) for ( let k = 0, g = w[ 7 ], y = w[ 9 ]; k + 3 < g.length; k += 2 ) road.push( [ g[ k ], g[ k + 1 ], y[ k / 2 ], g[ k + 2 ], g[ k + 3 ], y[ k / 2 + 1 ], w[ 12 ] ?? - 1 - n ] ); } );
	const G = d.g || [], gi = d.gi || [], tram = [];
	for ( let k = 0, q = 0; k < G.length; k += 10, q ++ ) if ( G[ k + 7 ] === 1 && gi.length ) { if ( ids.has( gi[ q ] ) ) tram.push( k ); else if ( G[ k + 8 ] <= 3 ) road.push( [ G[ k ], G[ k + 1 ], G[ k + 2 ], G[ k + 3 ], G[ k + 4 ], G[ k + 5 ], gi[ q ] ] ); }
	if ( ! road.length ) return;
	// between the two nearest carriageways, the nearer one counting for more
	const at = ( x, z, y0 ) => {

		const near = new Map();
		for ( const [ ax, az, ay, bx, bz, by, id ] of road ) {

			const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez, t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * ex + ( z - az ) * ez ) / l2 ) ) : 0, e = Math.hypot( x - ax - ex * t, z - az - ez * t );
			if ( e < 14 && ( ! near.has( id ) || e < near.get( id )[ 0 ] ) ) near.set( id, [ e, ay + ( by - ay ) * t ] );

		}
		const N = [ ...near.values() ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		if ( ! N.length ) return y0;
		const a = 1 / ( N[ 0 ][ 0 ] + 0.1 ), b = N[ 1 ] ? 1 / ( N[ 1 ][ 0 ] + 0.1 ) : 0, y = ( N[ 0 ][ 1 ] * a + ( b && N[ 1 ][ 1 ] * b ) ) / ( a + b );
		return Math.abs( y - y0 ) < 0.8 ? y : y0;

	};
	for ( const w of beds ) for ( let i = 0, f = w[ 7 ]; i * 2 + 1 < f.length; i ++ ) w[ 9 ][ i ] = at( f[ i * 2 ], f[ i * 2 + 1 ], w[ 9 ][ i ] );
	for ( const k of tram ) for ( const e of [ 0, 3 ] ) G[ k + e + 2 ] = at( G[ k + e ], G[ k + e + 1 ], G[ k + e + 2 ] );

}
