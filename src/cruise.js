import * as THREE from 'three';
import { DROP_PIERS } from './roads.js';
import { deckAt, onStair, SLOPE } from './cruise-rules.js';

DROP_PIERS.push( ( x, z ) => deckAt( x, z ) !== null ); // the posts of the map's footbridge went on standing, unseen, up through the promenade

// Kruiisiterminal: the roof promenade (9.3 m) and its great stair as ground for a car. The picture is the landmark `kruiis` (scripts/landmarks/terminals.py).
export function hookCruise( W ) {

	const ground = W.ground.bind( W ), normal = W.groundNormal.bind( W );
	const on = ( x, z, y ) => { const d = deckAt( x, z ); return d !== null && ! ( y < d - 1.2 ) ? d : null; }; // under it one drives on the quay
	W.ground = ( x, z, y ) => on( x, z, y ) ?? ground( x, z, y );
	W.groundNormal = ( x, z, y, out = new THREE.Vector3() ) => on( x, z, y ) === null ? normal( x, z, y, out ) : onStair( x, z ) ? out.set( - SLOPE[ 0 ], 1, - SLOPE[ 1 ] ).normalize() : out.set( 0, 1, 0 );

}
