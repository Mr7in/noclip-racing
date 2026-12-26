import * as THREE from 'three';
import D from './jarve-data.json';

// Järve keskus, the car park on floor 0 (Martin, 26 Dec 2026): under the middle of the house and the upper car park, in by the ramp from the big car park (src/garage-ramps.json
// `jarve-keskus`) and by the inner yard's way down in the west, so one drives through. Its picture is the landmark `jarvepark` (scripts/landmarks/jarve.py), here is its floor for
// the car, the holes in the world's ground where the house stands, and the cars parked in it. Frame: s along the front's normal, t along the front (heading 27).
const C = Math.cos( 27 * Math.PI / 180 ), S = Math.sin( 27 * Math.PI / 180 ), P = D.gar;
const st = ( x, z ) => [ x * C - z * S, x * S + z * C ], xz = ( s, t ) => [ s * C + t * S, - s * S + t * C ];
export const FLOOR = D.fl, CEIL = D.ce;
export function inGarage( x, z ) {

	const [ s, t ] = st( x, z ); if ( s < - 3220 || s > - 3075 || t < 3789.6 || t > 3852 ) return false;
	if ( t > 3844.4 && s > - 3114.2 ) return s < - 3112.4; // the foot of the ramp: its end line is slanted, no gap between the two floors
	let c = false; for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) { const a = P[ i ], b = P[ j ]; if ( ( a[ 1 ] > t ) !== ( b[ 1 ] > t ) && s < ( b[ 0 ] - a[ 0 ] ) * ( t - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) c = ! c; }
	return c;

}
export function hookJarve( W ) {

	const ground = W.ground.bind( W ), normal = W.groundNormal.bind( W ), on = ( x, z, y ) => y < CEIL + 0.1 && inGarage( x, z );
	W.ground = ( x, z, y ) => on( x, z, y ) ? FLOOR + 0.02 : ground( x, z, y );
	W.groundNormal = ( x, z, y, out = new THREE.Vector3() ) => on( x, z, y ) ? out.set( 0, 1, 0 ) : normal( x, z, y, out );

}
// the 1 m cells of the world's ground inside the house, over the floor (before the house's front the upper car park's own ground is the roof)
export function maskCells() {

	const out = [];
	for ( let x = - 1160; x < - 1040; x ++ ) for ( let z = 4760; z < 4900; z ++ ) if ( [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ].every( ( [ a, b ] ) => inGarage( x + a, z + b ) && st( x + a, z + b )[ 0 ] < D.house ) ) out.push( [ x + 0.5, z + 0.5 ] );
	return out;

}
// [ x, z, yaw, design ( its place in the list ), paint, height ] for src/parked.js `extra`
export const PARKED = D.cars.map( ( [ s, t, back ], i ) => { const [ x, z ] = xz( s, t ); return [ x, z, Math.atan2( S, C ) + ( back ? Math.PI : 0 ), ( i * 7 + 3 ) % 50, i * 3 + 1, FLOOR ]; } );
