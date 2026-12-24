// trollipark.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import { corridor } from './vigur-rules.js';
import { coursePath } from './trollipark-course.js';

export let lane = null, wide = null;
export const trolliClear = ( x, z ) => ( lane || ( lane = corridor( [ coursePath() ], 5.5 ) ) )( x, z );
