// Kruiisiterminal's roof promenade as something to drive on (scripts/landmarks/terminals.py `kruiis` draws it from the same numbers: src/cruise.json, read off the 1 m lidar and the 2023 orthophoto).
// The map had it as footbridge decks 4.8 m wide; those inside the outline go (deckGone), the ones on both sides lead onto it.
import C from './cruise.json';
const inside = ( P, x, z ) => { let c = false; for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) { const a = P[ i ], b = P[ j ]; if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) c = ! c; } return c; };
const near = ( x, z ) => x > 1285 && x < 1503 && z > - 1383 && z < - 1215;
export const stairY = ( x, z ) => Math.min( C.y, Math.max( 2.45, C.y + C.k[ 0 ] * ( x - C.stair[ 1 ][ 0 ] ) + C.k[ 1 ] * ( z - C.stair[ 1 ][ 1 ] ) ) );
// height of the promenade or of its great stair at a point, null off it; and which of the two
export const deckAt = ( x, z ) => ! near( x, z ) ? null : inside( C.deck, x, z ) ? inside( C.hole, x, z ) ? null : C.y : inside( C.stair, x, z ) ? stairY( x, z ) : null;
export const onStair = ( x, z ) => near( x, z ) && ! inside( C.deck, x, z ) && inside( C.stair, x, z ) && stairY( x, z ) < C.y - 0.01;
export const SLOPE = C.k;
export const clearAt = ( x, z ) => deckAt( x, z ) !== null;
export const deckGone = P => { for ( let i = 0; i + 1 < P.length; i += 3 ) { const x = P[ i ], z = P[ i + 1 ]; if ( ! ( x > 1311 && x < 1501 && z < - 1220 && z > - 1383 ) ) return false; } return true; };
