// vabaduse-park.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)

export const inPoly = ( Q, x, z ) => { let c = false; for ( let i = 0, j = Q.length - 1; i < Q.length; j = i ++ ) if ( ( Q[ i ][ 1 ] > z ) !== ( Q[ j ][ 1 ] > z ) && x < ( Q[ j ][ 0 ] - Q[ i ][ 0 ] ) * ( z - Q[ i ][ 1 ] ) / ( Q[ j ][ 1 ] - Q[ i ][ 1 ] ) + Q[ i ][ 0 ] ) c = ! c; return c; };

// the open trench: north wall (the glass triangle's rim), south wall, the mouth between their west ends, the portal between their east ends
export const RAMP = [ [ 209.5, 419.4 ], [ 252.5, 411.6 ], [ 252.5, 419.6 ], [ 214.5, 425.8 ] ];
export const RA = [ 212.0, 422.6 ], RB = [ 252.5, 415.6 ], RL = Math.hypot( RB[ 0 ] - RA[ 0 ], RB[ 1 ] - RA[ 1 ] ), RU = [ ( RB[ 0 ] - RA[ 0 ] ) / RL, ( RB[ 1 ] - RA[ 1 ] ) / RL ];
export const MOUTH_Y = 18.93, PORTAL_Y = 14.5;
export const ease = t => { const a = 0.14; t = Math.max( 0, Math.min( 1, t ) ); return t < a ? t * t / ( a * ( 2 - a ) ) : ( 2 * t - a ) / ( 2 - a ); }; // (level with the street at the mouth, then one slope)
export function rampY( x, z ) {

	if ( x < 208 || x > 252.5 || z < 411 || z > 427 || ! inPoly( RAMP, x, z ) ) return null;
	return MOUTH_Y - ( MOUTH_Y - PORTAL_Y ) * ease( ( ( x - RA[ 0 ] ) * RU[ 0 ] + ( z - RA[ 1 ] ) * RU[ 1 ] ) / RL );

}

// trees, lamps and benches of the map stand on the roof: none over the trench, none where a post would stand in a lane below
// the map's own way down the trench (a service way drawn level at the street's height, 4.5 m wide: the car drove through it into the ramp under it)
export const rampWay = ( f, kind ) => { if ( kind < 2 ) return false; let n = 0, m = 0; for ( let k = 0; k < f.length; k += 2 ) { n ++; if ( f[ k ] > 199 && f[ k ] < 254 && f[ k + 1 ] > 410 && f[ k + 1 ] < 428 ) m ++; } return m === n && f[ f.length - 2 ] > 240; };
// the base map's paved pieces and raised pavements over the trench (roads.over / overSW)
export const rampOver = ( x, z ) => x > 207 && x < 254 && z > 410 && z < 428 && [ [ 0, 0 ], [ 0.8, 0 ], [ - 0.8, 0 ], [ 0, 0.8 ], [ 0, - 0.8 ] ].some( ( [ a, b ] ) => rampY( x + a, z + b ) !== null );
export const parkWallGone = ( x, z ) => x > 205 && x < 270 && z > 408 && z < 430;
export const parkClear = ( x, z ) => rampY( x, z ) !== null || ( x > 205 && x < 270 && z > 409 && z < 428 );
