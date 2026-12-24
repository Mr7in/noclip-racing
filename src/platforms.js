import D from './platforms-data.json';
import { UX, UZ, EDGE, near, clearAt } from './platforms-rules.js';
export { clearAt } from './platforms-rules.js';
function top( x, z ) {

	const s = x * UX + z * UZ, t = z * UX - x * UZ; let y = null;
	for ( const [ s0, s1, t0, t1, h0, h1 ] of D.P ) {

		const d = Math.max( s0 - s, s - s1, t0 - t, t - t1 ); if ( d > EDGE ) continue;
		const h = h0 + ( h1 - h0 ) * Math.max( 0, Math.min( 1, ( s - s0 ) / ( s1 - s0 ) ) ) - ( d > 0 ? d / EDGE * 0.6 : 0 ); if ( y === null || h > y ) y = h;

	}
	return y;

}
export function hookPlatforms( W ) {

	const ground = W.ground.bind( W ), surface = W.surface.bind( W );
	W.ground = ( x, z, yRef ) => { const y = ground( x, z, yRef ); if ( ! near( x, z ) ) return y; const a = top( x, z ); return a !== null && ! ( yRef < a - 1.5 ) && y < a ? a : y; };
	W.surface = ( x, z ) => near( x, z ) && clearAt( x, z, 0.1 ) ? 2 : surface( x, z );

}
