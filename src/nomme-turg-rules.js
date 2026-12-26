// nomme-turg.js's rules for the street builder and the world: Nõmme turg's own axes, what is cleared there, the footbridge's deck; no scene, no mesh (src/place-rules.js)
const O = [ - 3165.1, 5369.8 ], U = [ 0.401, 0.916 ], V = [ 0.916, - 0.401 ];
export const P = ( a, b ) => [ O[ 0 ] + U[ 0 ] * a + V[ 0 ] * b, O[ 1 ] + U[ 1 ] * a + V[ 1 ] * b ]; // a along the hall from its north corner, b into the market
export const ab = ( x, z ) => { const dx = x - O[ 0 ], dz = z - O[ 1 ]; return [ dx * U[ 0 ] + dz * U[ 1 ], dx * V[ 0 ] + dz * V[ 1 ] ]; };
export const FOUNT = P( 14.55, 41.6 ), GATE = P( - 6, 9 ), GLEHN = [ - 3174.5, 5318 ], G = 53.5;
export const STALLS = [ [ - 14.6, - 8, 16.6, 44.6 ], [ - 6, 0.9, 17, 45 ], [ - 16.6, - 10, 47, 75.4 ], [ - 8.2, - 1.9, 48, 76 ] ]; // the four roofs (scripts/landmarks/nomme.py)
export const inMarket = ( x, z, m = 0 ) => { if ( x < - 3195 || x > - 3060 || z < 5325 || z > 5425 ) return false; const [ a, b ] = ab( x, z ); return a > - 17 - m && a < 45.5 + m && b > - 1 - m && b < 78 + m; };
// the footbridge: t metres from its north-east end, s across
const A = [ - 3158.1, 5271.7 ], B = [ - 3223.8, 5301.2 ], L = Math.hypot( B[ 0 ] - A[ 0 ], B[ 1 ] - A[ 1 ] ), D = [ ( B[ 0 ] - A[ 0 ] ) / L, ( B[ 1 ] - A[ 1 ] ) / L ];
export const onBridge = ( x, z ) => { const dx = x - A[ 0 ], dz = z - A[ 1 ]; return [ dx * D[ 0 ] + dz * D[ 1 ], - dx * D[ 1 ] + dz * D[ 0 ] ]; };
export const deckY = t => 58.36 + 0.04 * t / L + 0.86 * Math.sin( Math.PI * Math.min( 1, Math.max( 0, t / L ) ) );
export const deckSlope = t => t > 0 && t < L ? 0.86 * Math.PI / L * Math.cos( Math.PI * t / L ) : 0, DIR = D;
export const deckAt = ( x, z ) => { if ( x < - 3228 || x > - 3154 || z < 5267 || z > 5306 ) return null; const [ t, s ] = onBridge( x, z ); return t > - 3.7 && t < L + 3.4 && Math.abs( s ) < 1.5 ? deckY( t ) : null; };
export const deckGone = Q => { for ( let i = 0; i + 1 < Q.length; i += 3 ) { const [ t, s ] = onBridge( Q[ i ], Q[ i + 1 ] ); if ( t < - 12 || t > L + 12 || Math.abs( s ) > 6 ) return false; } return true; }; // the map's grey deck
export const clearAt = ( x, z ) => inMarket( x, z ) || ( x - GLEHN[ 0 ] ) ** 2 + ( z - GLEHN[ 1 ] ) ** 2 < 9 || deckAt( x, z ) !== null;
