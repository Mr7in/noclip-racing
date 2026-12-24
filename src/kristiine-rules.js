// kristiine.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import { coursePath, f as F } from './kristiine-course.js';

export const CENTRE = F( - 1210, 745 );
export let clearFn = null;
// (the map has no lamps or signs up here; the corridor keeps parked cars and props off if it ever does)
export function kristiineClear( x, z ) {

	if ( Math.abs( x - CENTRE[ 0 ] ) > 160 || Math.abs( z - CENTRE[ 1 ] ) > 160 ) return false;
	if ( ! clearFn ) { const C = coursePath(); clearFn = ( px, pz ) => { for ( const p of C ) if ( ( p[ 0 ] - px ) ** 2 + ( p[ 1 ] - pz ) ** 2 < 30 ) return true; return false; }; }
	return clearFn( x, z );

}
