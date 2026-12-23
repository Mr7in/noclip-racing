import D from './platforms-data.json';

// Balti jaam's platforms (Martin, 23 Dec 2026: "ehita korralikult välja rongide perroonid"): the slabs stand 0.55 m over the rails. Drawn by the landmark 'perroonid'
// (scripts/landmarks/town3.py, which writes src/platforms-data.json: [ s0, s1, t0, t1, height at s0, at s1 ] along the tracks), driven on here: the ground is the slab's
// top, and within half a metre of its edge a ramp a wheel can climb. The map's own lamps on them go (clearAt).
const [ UX, UZ ] = ( l => D.u.map( v => v / l ) )( Math.hypot( ...D.u ) ), EDGE = 0.5;
const near = ( x, z ) => x > - 640 && x < - 100 && z > - 520 && z < - 80;
function top( x, z ) {

	const s = x * UX + z * UZ, t = z * UX - x * UZ; let y = null;
	for ( const [ s0, s1, t0, t1, h0, h1 ] of D.P ) {

		const d = Math.max( s0 - s, s - s1, t0 - t, t - t1 ); if ( d > EDGE ) continue;
		const h = h0 + ( h1 - h0 ) * Math.max( 0, Math.min( 1, ( s - s0 ) / ( s1 - s0 ) ) ) - ( d > 0 ? d / EDGE * 0.6 : 0 ); if ( y === null || h > y ) y = h;

	}
	return y;

}
export const clearAt = ( x, z, m = 3 ) => { if ( ! near( x, z ) ) return false; const s = x * UX + z * UZ, t = z * UX - x * UZ; return D.P.some( p => s > p[ 0 ] - m * 3 && s < p[ 1 ] + m && t > p[ 2 ] - m && t < p[ 3 ] + m ); };
export function hookPlatforms( W ) {

	const ground = W.ground.bind( W ), surface = W.surface.bind( W );
	W.ground = ( x, z, yRef ) => { const y = ground( x, z, yRef ); if ( ! near( x, z ) ) return y; const a = top( x, z ); return a !== null && ! ( yRef < a - 1.5 ) && y < a ? a : y; };
	W.surface = ( x, z ) => near( x, z ) && clearAt( x, z, 0.1 ) ? 2 : surface( x, z );

}
