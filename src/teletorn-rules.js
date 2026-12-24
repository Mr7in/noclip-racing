// teletorn.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import { clearAt as placeClear } from './teletorn-tower-rules.js';


// The TV tower's entrance (map health find 8293,-3992, 18 Dec 2026): from the square a concrete ramp climbs 24.6 -> 29 m between parapets
// to the tower's foot; beside it runs a gallery at ground level under concrete beams, and east of that the building under a grass roof,
// 29.6 m at the gallery and down to the lawn on the east side. The map had flat paving and lawn there. Lines off the 2023 photo, heights off the
// 1 m lidar. The ramp and the roof can be driven on.
export const C = [ 8309, - 3939 ], RT = 26.4, RR = 29.4; // the tower's round foot; the paved ring round it, where the grass roof ends in a wall
export const MID = [ 8302, - 4008 ], NEAR = 700, SHOW = 1600, ZN = - 4048, ZS = - 3960, SEE = 4300;
export const line = ( P, z ) => { let k = 0; while ( k + 4 < P.length && z > P[ k + 2 ] ) k += 2; return P[ k + 1 ] + ( P[ k + 3 ] - P[ k + 1 ] ) * ( z - P[ k ] ) / ( P[ k + 2 ] - P[ k ] ); };
export const W0 = z => line( [ - 4041.9, 8270.5, - 4000, 8286.1, - 3968, 8298 ], z ); // the ramp's west edge, its east edge, the roof's west and east edge
export const W1 = z => line( [ - 4047.4, 8292.4, - 4000, 8298.6, - 3968, 8302.6 ], z );
export const G0 = z => line( [ - 4048, 8297.2, - 4000, 8301.4, - 3964, 8305 ], z );
export const G1 = z => line( [ - 4048, 8330.5, - 4010, 8334.5, - 3960, 8334.5 ], z );
export const front = x => - 4041.9 - ( x - 8270.5 ) * 0.2466; // the ramp's foot on the square
export const tower = ( x, z, r = RT ) => Math.hypot( x - C[ 0 ], z - C[ 1 ] ) < r;
export const onRamp = ( x, z ) => z < ZS && z > front( x ) && x > W0( z ) && x < W1( z ) && ! tower( x, z );
export const onRoof = ( x, z ) => z < ZS && z > ZN && x > G0( z ) && x < G1( z ) && ! tower( x, z, RR );

export const ownAt = ( x, z ) => onRamp( x, z ) || onRoof( x, z );
export const clearAt = ( x, z ) => placeClear( x, z ) || z > ZN - 1 && z < ZS && x > 8265 && x < 8337 && ! tower( x, z ) && x > W0( z ) - 1 && x < G1( z ) + 0.5; // no lamps, benches or trees
