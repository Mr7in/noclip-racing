// kopli.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import { corridor } from './vigur-rules.js';
import { coursePath, HALL, toH } from './kopli-course.js';
import * as THREE from 'three';

export const YARD = new THREE.Vector2( - 4930, - 2790 ), TIP = new THREE.Vector2( - 5200, - 3400 ), BUILD_R = 750, SHOW_R = 1700;

// the course's lane and a metre either side: no street furniture or tree of the map stands in it (main.js placeClear)
export let clearFn = null;
export function kopliClear( x, z ) { if ( Math.abs( x - YARD.x ) > 400 || Math.abs( z - YARD.y ) > 330 ) return false; return ( clearFn || ( clearFn = corridor( [ coursePath() ], 5.5 ) ) )( x, z ) || inHall( x, z, 2 ); }
export function inHall( x, z, m = 0 ) { const [ a, c ] = toH( x, z ); return Math.abs( a ) < HALL.half + m && Math.abs( c ) < HALL.hw + m; }
