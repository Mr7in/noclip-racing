// bussipark.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import { corridor } from './vigur-rules.js';
import { coursePath } from './bussipark-course.js';


// the course's lane (9 m) and a metre either side: no street furniture of the map stands in it (main.js placeClear)
export let clearFn = null;
export function bussiparkClear( x, z ) { return ( clearFn || ( clearFn = corridor( [ coursePath() ], 5.5 ) ) )( x, z ); }
