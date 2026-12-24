// The fuel stations' rules for the street builder: where a forecourt's slab lies, from the stations' data alone (no scene, no mesh; src/place-rules.js)
import DATA from './fuel-data.json';
import { KRISTIINE } from './fuel-kristiine-rules.js';

// the forecourt slabs (fuel-kit.js: the roof's frame, 1.6 m past it), for roads.js (`over`) and the ground hook; Kristiine's own build is left as it was
export const COURTS = DATA.filter( d => d.c && Math.hypot( d.c[ 0 ] - KRISTIINE[ 0 ], d.c[ 1 ] - KRISTIINE[ 1 ] ) >= 30 ).map( d => { const hl = d.l / 2 + 1.6, hw = d.w / 2 + 1.6, r = Math.hypot( hl, hw ); return { d, mx: d.c[ 0 ], mz: d.c[ 1 ], ax: d.u[ 0 ], az: d.u[ 1 ], hl, hw, x0: d.c[ 0 ] - r, x1: d.c[ 0 ] + r, z0: d.c[ 1 ] - r, z1: d.c[ 1 ] + r }; } );
export const CG = new Map(); // 100 m cells -> the forecourts touching them
for ( const f of COURTS ) for ( let i = Math.floor( f.x0 / 100 ); i <= Math.floor( f.x1 / 100 ); i ++ ) for ( let j = Math.floor( f.z0 / 100 ); j <= Math.floor( f.z1 / 100 ); j ++ ) { const k = i * 100000 + j; if ( ! CG.has( k ) ) CG.set( k, [] ); CG.get( k ).push( f ); }
// the forecourt whose slab covers ( x, z ), or null
export function courtAt( x, z ) {

	const L = CG.get( Math.floor( x / 100 ) * 100000 + Math.floor( z / 100 ) );
	if ( ! L ) return null;
	for ( const f of L ) {

		if ( x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1 ) continue;
		const dx = x - f.mx, dz = z - f.mz;
		if ( Math.abs( dx * f.ax + dz * f.az ) < f.hl && Math.abs( - dx * f.az + dz * f.ax ) < f.hw ) return f;

	}
	return null;

}
// for roads.js (`roads.over`): the map's paved areas under a forecourt slab are left out. Draped on other grids, the two crossed a cm over, a cm under
// and the concrete showed through the car park in patches (flat.py, 21 Dec 2026: 1 065 m2 at 264 places, -3543,4371; -2473,4024; -5328,1931)
export const over = {
	near: flat => { let a = Infinity, b = - Infinity, c = Infinity, d = - Infinity; for ( let k = 0; k < flat.length; k += 2 ) { a = Math.min( a, flat[ k ] ); b = Math.max( b, flat[ k ] ); c = Math.min( c, flat[ k + 1 ] ); d = Math.max( d, flat[ k + 1 ] ); } return COURTS.some( f => f.x1 > a && f.x0 < b && f.z1 > c && f.z0 < d ); },
	at: ( x, z ) => courtAt( x, z ) !== null
};
