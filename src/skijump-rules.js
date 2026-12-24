// skijump.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import { PROFILE } from './skijump-profile.js';


// Nõmme (Mustamäe) ski jump, the K50 / HS60 hill on Vana-Mustamäe tänav 16 (Martin, 9 Dec 2026: "build the Nõmme ski jump in full
// detail and a jump challenge on it"). Everything where it really is: the inrun, its tower and the take-off are read off the 1 m
// lidar surface model (Maa- ja Ruumiamet sheet 583538: the start 94.6 m above sea level, 31 degrees, the edge at 62.3 m), the
// landing hill is the real Mustamäe slope from the 1 m lidar terrain (src/skijump-profile.js), the axis and the green landing
// matting from the 10 cm orthophoto of 2023. Game x = E - 542000, z = 6589000 - N.
//   - the start deck under the white roof of the start hut, the inrun with its parapets and the stair beside it, the steel tower
//     and the trestle under the inrun, the take-off table and its edge
//   - the landing hill in green matting with a white line every 5 m, the K-point (50 m) red and HS (60 m) blue, distance boards
//     on both sides, the side nets, the judges' tower, light masts, the scoreboard and flags at the outrun
//   - an orange pillar of light at the outrun: stop in it and the car is put on the start deck (modes.js startSkiJump)
// The car drives on our ground (hooks on world.ground / surface; world.plane lets the wheels take their ground points against the
// 31 degree inrun, world.airUp eases a car in the air parallel to the hill under it, as a jumper lands). The world's ground is
// masked over the hill and the hill drawn with the ground's own material, so its edges run on into the forest floor.

// the axis: s along it from the back of the tower (E 538045, N 6583536), towards N 37.6 E; v to the right of it
export const OX = - 3955, OZ = 5464, UX = 0.60971, UZ = - 0.79262, LX = 0.79262, LZ = 0.60971;
export const { EDGE, GATE, BACK } = { EDGE: PROFILE.edge, GATE: PROFILE.gate, BACK: PROFILE.back };
export const DW = 2.4, DECK = 2.7; // the lane's half width between the parapets, the deck's half width
export const HW = 12, BL = 22, S_END = 250, MAT_END = 182; // the matting's half width, where the hill blends into the forest floor
export const PIL_S = 196, PIL_V = 17; // the pillar: at the outrun, right of the axis

export const sv = ( x, z ) => { const dx = x - OX, dz = z - OZ; return [ dx * UX + dz * UZ, dx * LX + dz * LZ ]; };
export const at = ( s, v ) => [ OX + UX * s + LX * v, OZ + UZ * s + LZ * v ];
export const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );

// the box everything lives in (a quick test before any maths)
export const BB = ( () => { let x0 = 1e9, x1 = - 1e9, z0 = 1e9, z1 = - 1e9; for ( const [ s, v ] of [ [ BACK - 6, - 40 ], [ BACK - 6, 40 ], [ S_END + 4, - 40 ], [ S_END + 4, 40 ] ] ) { const [ x, z ] = at( s, v ); x0 = Math.min( x0, x ); x1 = Math.max( x1, x ); z0 = Math.min( z0, z ); z1 = Math.max( z1, z ); } return [ x0, z0, x1, z1 ]; } )();
export const inBB = ( x, z ) => x > BB[ 0 ] && x < BB[ 2 ] && z > BB[ 1 ] && z < BB[ 3 ];
export const onHill = ( s, v ) => s > EDGE && s <= S_END && Math.abs( v ) <= BL;
// how far the hill gives way to the world's ground: 0 on the matting, 1 at its outer edge, at the far end and beside the table
export function blendOf( s, v ) {

	const a = Math.abs( v );
	let k = a <= HW ? 0 : smooth( ( a - HW ) / ( BL - HW ) );
	if ( a > DECK ) k = Math.max( k, 1 - smooth( ( s - EDGE ) / 8 ) );
	if ( s > S_END - 15 ) k = Math.max( k, smooth( ( s - S_END + 15 ) / 15 ) );
	return k;

}

// trees and street furniture: none on the hill, the outrun and in the tower
export function clearAt( x, z ) {

	if ( ! inBB( x, z ) ) return false;
	const [ s, v ] = sv( x, z );
	if ( s >= EDGE - 10 && s <= S_END && Math.abs( v ) <= BL + 3 ) return true;
	if ( s >= BACK - 5 && s <= EDGE && Math.abs( v ) <= 7 ) return true;
	if ( Math.hypot( s - PIL_S, v - PIL_V ) < 9 ) return true;
	return false;

}

// the map's own surfaces (base map paths) are not drawn on the hill: it lays its own
export function ownAt( x, z ) { if ( ! inBB( x, z ) ) return false; const [ s, v ] = sv( x, z ); return onHill( s, v ) && blendOf( s, v ) < 0.98; }
