// landmarks.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)


// Pirita sild: between its ends the deck's edge is a kerb and the lamps of the map go; the railings, the paved median with its planters and
// the Y masts are the landmark 'piritasild'
export const onPiritaSild = ( x, z ) => { const u = ( x - 5163 ) * 0.711 - ( z + 3297 ) * 0.703, v = ( x - 5163 ) * 0.703 + ( z + 3297 ) * 0.711; return Math.abs( u ) < 75 && Math.abs( v ) < 24; };
// Tallinna bussijaam's yard: the platforms have two long roofs (landmark 'bussijaam2'), not the map's six small street shelters standing askew
export const BUS = [ 1862, 1058, 1927, 1019, 1968, 1045, 1934, 1101, 1890, 1093 ];
export const inBus = ( x, z ) => { if ( x < 1860 || x > 1970 || z < 1018 || z > 1102 ) return false; let c = false; for ( let i = 0, j = BUS.length - 2; i < BUS.length; j = i, i += 2 ) if ( ( BUS[ i + 1 ] > z ) !== ( BUS[ j + 1 ] > z ) && x < ( BUS[ j ] - BUS[ i ] ) * ( z - BUS[ i + 1 ] ) / ( BUS[ j + 1 ] - BUS[ i + 1 ] ) + BUS[ i ] ) c = ! c; return c; };
export const clearAt = ( x, z ) => { if ( inBus( x, z ) ) return true; const u = ( x - 5163 ) * 0.711 - ( z + 3297 ) * 0.703, v = ( x - 5163 ) * 0.703 + ( z + 3297 ) * 0.711; return Math.abs( u ) < 62 && Math.abs( v ) < 3.4; };

// the map's concrete decks where the two hanging footbridges of Keila-Joa's park are (roads.js DROP_DECKS; [ x, z, y, ... ])
export const RIPP = [ [ -25468, 4571, -25460, 4602 ], [ -25199, 4874, -25205.5, 4897.5 ] ];
export const deckGone = P => RIPP.some( ( [ ax, az, bx, bz ] ) => { for ( let i = 0; i + 1 < P.length; i += 3 ) { const dx = bx - ax, dz = bz - az, t = Math.max( 0, Math.min( 1, ( ( P[ i ] - ax ) * dx + ( P[ i + 1 ] - az ) * dz ) / ( dx * dx + dz * dz ) ) ); if ( Math.hypot( P[ i ] - ax - dx * t, P[ i + 1 ] - az - dz * t ) > 9 ) return false; } return true; } );
