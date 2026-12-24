// football.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import DATA from './football-data.json';


// Football (Martin, 19 Dec 2026): every football pitch of the city gets its lines and goals and a ball to knock about, and
// A. Le Coq Arena is built out as a place: the pitch, the stands as walls, a way in through a corner, and a car football game
// on it (modes.js `startFootball`). Scope and Martin's decisions: project doc `claude/jalgpall-a-le-coq-skoop.md`.
//
// Pitches: src/football-data.json (scripts/football/osm.py + measure.py): the OSM outlines, and where the 12.5 cm orthophoto
// shows a painted rectangle the measured one (`m` 1). A measured pitch gets its markings where the photo has them (the outer
// lines measured, the inner ones laid by the rules of the game scaled to the pitch); a pitch with no paint on the photo gets
// goals and a ball only, since the real field has no lines either; a pitch that is not green on the photo (asphalt, sand, a
// building site, a blurred sheet) is left alone.
//
// The ball (src/ball.js): one per pitch, alive while the car is within 260 m. Out of the pitch's radius, or off the arena's
// roof, it comes back to the centre spot (Martin: "pane raadius väljaku ümber, kust ta spoonib keskele tagasi").

// ---------- A. Le Coq Arena ----------
// The pitch's centre and axis off the photo (measure.py: touchlines 67.95 m apart, the north goal line and the halfway line
// 52.95 m apart; the south goal line lies in the stand's shadow), drawn as the 105 x 68 m it is. Frame: s along the pitch
// (+ = south), v across (+ = west). The stands from the 1 m lidar surface (sheet 587541): the pitch at 11.7 m, the roof's inner
// edge 38.5 m (sides) and 59 m (ends) from the centre at 21.4..22.3 m over the pitch, its outer edge at 63 m and 82 m, about
// 20 m up; the corners closed. The stands' front is taken at the roof's inner edge.
export const ARENA = { x: - 438.89, z: 1724.86, a: 1.3066, l: 105, w: 68, y: 11.7 };
export const UX = Math.cos( ARENA.a ), UZ = Math.sin( ARENA.a ), CX = ARENA.x, CZ = ARENA.z, PY = ARENA.y;
export const sv = ( x, z ) => { const dx = x - CX, dz = z - CZ; return [ dx * UX + dz * UZ, - dx * UZ + dz * UX ]; };
export const IA = 58.5, IB = 38, IK = 90.7, OA = 82, OB = 63, OK = 128.5; // inner (stand fronts) and outer (facade) octagons: |s| <= A, |v| <= B, |s| + |v| <= K
export const oct = ( A, B, K ) => [ [ - A, - ( K - A ) ], [ - ( K - B ), - B ], [ K - B, - B ], [ A, - ( K - A ) ], [ A, K - A ], [ K - B, B ], [ - ( K - B ), B ], [ - A, K - A ] ];
export const INNER = oct( IA, IB, IK ), OUTER = oct( OA, OB, OK );
export const inOct = ( s, v, A, B, K ) => Math.abs( s ) <= A && Math.abs( v ) <= B && Math.abs( s ) + Math.abs( v ) <= K;
export const inArena = ( x, z ) => { if ( Math.abs( x - CX ) > 110 || Math.abs( z - CZ ) > 110 ) return false; const [ s, v ] = sv( x, z ); return inOct( s, v, OA, OB, OK ); };
export const mid = ( P, i ) => [ ( P[ i ][ 0 ] + P[ i + 1 ][ 0 ] ) / 2, ( P[ i ][ 1 ] + P[ i + 1 ][ 1 ] ) / 2 ];
export const T0 = mid( INNER, 0 ), T1 = mid( OUTER, 0 ), T_LEN = Math.hypot( T1[ 0 ] - T0[ 0 ], T1[ 1 ] - T0[ 1 ] ), TD = [ ( T1[ 0 ] - T0[ 0 ] ) / T_LEN, ( T1[ 1 ] - T0[ 1 ] ) / T_LEN ];
export const tun = ( s, v ) => { const a = s - T0[ 0 ], b = v - T0[ 1 ]; return [ a * TD[ 0 ] + b * TD[ 1 ], - a * TD[ 1 ] + b * TD[ 0 ] ]; }; // [ along from the pitch side, across ]
// no trees, lamps or signs in the stadium, and nothing of the map's (the ground's fence, a lamp) across the 30 m in front of the way in
export function clearAt( x, z ) {

	if ( Math.abs( x - CX ) > 150 || Math.abs( z - CZ ) > 150 ) return false;
	const [ s, v ] = sv( x, z );
	if ( inOct( s, v, OA + 2, OB + 2, OK + 3 ) ) return true;
	const [ t, c ] = tun( s, v );
	return t > 0 && t < T_LEN + 32 && Math.abs( c ) < 5.5;

}
export const ownAt = inArena; // nor the base map's own surfaces

// ---------- pitches of the city ----------
export const green = c => !! c && c[ 1 ] > c[ 0 ] + 2 && c[ 1 ] > c[ 2 ] + 8;
export const PITCHES = DATA.filter( P => P.id !== 49512764 && green( P.c ) ).map( ( P, i ) => ( { ...P, i, ux: Math.cos( P.a ), uz: Math.sin( P.a ), turf: green( P.c ) } ) );
PITCHES.push( { id: 49512764, i: PITCHES.length, x: CX, z: CZ, a: ARENA.a, l: 105, w: 68, m: 1, ux: UX, uz: UZ, arena: true, n: 'A. Le Coq Arena' } );
export const GRID = new Map();
for ( const P of PITCHES ) { const k = Math.floor( P.x / 512 ) + ',' + Math.floor( P.z / 512 ); if ( ! GRID.has( k ) ) GRID.set( k, [] ); GRID.get( k ).push( P ); }
