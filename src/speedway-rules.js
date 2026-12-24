// speedway.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import * as THREE from 'three';


// The way in from the street, past the grandstand's south end (Martin, 23 Dec 2026): 9 m of asphalt on the game's own ground, from Hipodroomi's street to the gap in the wall (town2.py GAP).
export const WAY = new THREE.CatmullRomCurve3( [ [ - 2033, 663 ], [ - 2022, 660.5 ], [ - 2008, 659.4 ], [ - 1995, 658.8 ], [ - 1980.5, 655 ] ].map( p => new THREE.Vector3( p[ 0 ], 0, p[ 1 ] ) ) ).getSpacedPoints( 60 );
export function wayAt( x, z, m = 0 ) { if ( x < - 2100 || x > - 1970 || z < 645 || z > 695 ) return false; for ( const p of WAY ) if ( ( x - p.x ) ** 2 + ( z - p.z ) ** 2 < ( 4.6 + m ) ** 2 ) return true; return false; }
