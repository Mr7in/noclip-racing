import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { buildFlags, rippling } from './flags.js';
import { rampY, parkY, inPark, ceilY, CEIL, parkClear, rampCells, rampOver, buildPark } from './vabaduse-park.js';

// Vabaduse väljak (Freedom Square), built by hand (Martin, 7 Dec 2026: "tee Vabaduse väljak täiesti ilusti korda").
// Everything is measured, nothing guessed: OpenStreetMap outlines and parts (ways below), the 1 m lidar surface model
// (Maa- ja Ruumiamet, sheet 588542: terrace 21.3 m, square 17.7..18.3, stair well 14.5, ramp floor 13..19, church roofs) and the
// 10 cm orthophoto of 2023 (paving joints, the dark band, the masts, the glass hall). Game x = E - 542000, z = 6589000 - N.
//   - the War of Independence Victory Column (2009): a 23.5 m shaft of frosted glass plates with the Cross of Liberty on top,
//     on its granite terrace on the slope of Harjumägi, five Estonian flags, the stair down to the square, the retaining walls
//   - the square: pale granite slabs, the dark band that marks the outline of the old bastion, the strip of setts, the steps down
//     into the sunken south end, nine 18 m light masts along the east edge
//   - the bus stop "Vabaduse väljak": a glass canopy along the street over the sunken end (OSM shelter 1091322874)
//   - Jaani kirik (St John's, 1867): every part OSM maps (heights, roofs), yellow plaster, white trim, the tower and its spire
//   - the Estonian and Ukrainian flag on the front of Vabaduse väljak 10 (a banner since 2022, ERR 11 Jun 2026)
//   - the mouth of Harju tänav: setts, the low walls of the ruin garden
//   - the underground car park's ramp in its trench, the stair well of the passage under the terrace
// The terrace, the stairs, the stair well and the ramp lay their own ground (hook on world.ground, the world's ground is masked
// there: Malls.addMask); the map's block of the church is cut away (CUTS, world.js passages).

const CX = 232, CZ = 322, NEAR = 650, SHOW = 1300;

// ---------- data ----------
// Jaani kirik, OSM building:parts: [ height, min height, roof height, roof shape, outline ]
const CHURCH = [
	[ 19.5, 0, 7.5, 'hall', [ 285.7, 316.4, 292.6, 317.9, 294.5, 318.4, 302.1, 320.1, 312.4, 322.4, 318.7, 323.7, 320.6, 324.2, 327.4, 325.7, 329.2, 326.1, 328.8, 327.9, 327.4, 334.4, 327.3, 335.0, 326.7, 334.9, 324.2, 345.6, 325.0, 345.8, 323.9, 350.8, 323.5, 352.6, 321.7, 352.1, 315.0, 350.7, 313.1, 350.3, 306.7, 348.8, 296.2, 346.5, 289.1, 344.9, 287.2, 344.5, 279.9, 342.9, 278.1, 342.6, 278.6, 340.5, 279.7, 335.4, 282.0, 324.9, 283.6, 317.9, 284.0, 316.0 ] ], // way 762461295
	[ 24, 0, 4, 'nave', [ 282.0, 324.9, 326.7, 334.9, 327.3, 335.0, 325.0, 345.8, 279.7, 335.4, 273.6, 334.0, 274.9, 328.5, 276.0, 323.6 ] ], // way 762472781
	[ 12, 0, 3, 'transept', [ 303.9, 312.2, 302.1, 320.1, 296.2, 346.5, 294.5, 354.1, 305.0, 356.5, 306.7, 348.8, 312.4, 322.4, 314.1, 314.4 ] ], // way 762461308
	[ 15, 0, 3, 'apse', [ 325.0, 345.8, 327.9, 346.4, 331.8, 344.4, 333.1, 338.5, 329.7, 334.9, 327.4, 334.4, 325.8, 334.0, 321.1, 335.8, 319.8, 341.7, 322.4, 345.1, 324.2, 345.6 ] ], // way 762461294
	[ 48, 0, 18, 'tower', [ 276.4, 325.8, 281.4, 327.0, 279.8, 333.6, 274.9, 332.5 ] ], // way 762461293
];
// the buttresses (ways 762461296..307, 12 m) and the tower's corner pinnacles (762472782..785, 28..33 m)
const BUTTRESS = [ [ 282.8, 315.8, 284.0, 316.0, 283.6, 317.9, 282.4, 317.6 ], [ 278.1, 342.6, 278.6, 340.5, 277.2, 340.2, 276.7, 342.3 ], [ 278.1, 342.6, 279.9, 342.9, 279.6, 344.3, 277.8, 344.0 ], [ 287.2, 344.5, 289.1, 344.9, 288.7, 346.5, 286.8, 346.0 ], [ 313.1, 350.3, 315.0, 350.7, 314.7, 352.1, 312.8, 351.7 ], [ 321.4, 353.6, 321.7, 352.1, 323.5, 352.6, 323.2, 354.0 ], [ 323.9, 350.8, 325.4, 351.1, 325.0, 352.9, 323.5, 352.6 ], [ 327.4, 325.7, 329.2, 326.1, 329.5, 324.6, 327.7, 324.2 ], [ 329.2, 326.1, 328.8, 327.9, 330.4, 328.2, 330.8, 326.4 ], [ 319.0, 322.1, 320.9, 322.5, 320.6, 324.2, 318.7, 323.7 ], [ 292.6, 317.9, 293.0, 316.4, 294.9, 316.8, 294.5, 318.4 ], [ 284.0, 316.0, 285.7, 316.4, 286.1, 314.9, 284.3, 314.5 ] ];
const PINNACLE = [ [ 276.4, 325.8, 277.8, 326.2, 277.5, 327.7, 276.1, 327.4 ], [ 280.0, 326.7, 281.4, 327.0, 281.0, 328.5, 279.6, 328.2 ], [ 275.2, 331.0, 276.6, 331.3, 276.3, 332.8, 274.9, 332.5 ], [ 278.8, 331.8, 280.2, 332.1, 279.8, 333.6, 278.4, 333.3 ] ];
// the church's axis (west to east, the nave's long walls) and its outline (way 26889455)
const CU = [ 0.9763, 0.2165 ], CV = [ - 0.2165, 0.9763 ];
const OUTLINE = [ 331.8, 344.4, 333.1, 338.5, 329.7, 334.9, 327.4, 334.4, 328.8, 327.9, 330.4, 328.2, 330.8, 326.4, 329.2, 326.1, 329.5, 324.6, 327.7, 324.2, 327.4, 325.7, 320.6, 324.2, 320.9, 322.5, 319.0, 322.1, 318.7, 323.7, 312.4, 322.4, 314.1, 314.4, 303.9, 312.2, 302.1, 320.1, 294.5, 318.4, 294.9, 316.8, 293.0, 316.4, 292.6, 317.9, 285.7, 316.4, 286.1, 314.9, 284.3, 314.5, 284.0, 316.0, 282.8, 315.8, 282.4, 317.6, 283.6, 317.9, 282.0, 324.9, 276.0, 323.6, 274.9, 328.5, 273.6, 334.0, 279.7, 335.4, 278.6, 340.5, 277.2, 340.2, 276.7, 342.3, 278.1, 342.6, 277.8, 344.0, 279.6, 344.3, 279.9, 342.9, 287.2, 344.5, 286.8, 346.0, 288.7, 346.5, 289.1, 344.9, 296.2, 346.5, 294.5, 354.1, 305.0, 356.5, 306.7, 348.8, 313.1, 350.3, 312.8, 351.7, 314.7, 352.1, 315.0, 350.7, 321.7, 352.1, 321.4, 353.6, 323.2, 354.0, 323.5, 352.6, 325.0, 352.9, 325.4, 351.1, 323.9, 350.8, 325.0, 345.8, 327.9, 346.4 ];
// the square (way 8075399, pedestrian area, setts and granite)
const SQUARE = [ 194.4, 285.3, 194.4, 283.0, 194.0, 280.4, 199.6, 280.3, 201.8, 280.3, 209.8, 279.1, 252.5, 276.9, 264.4, 276.0, 264.9, 279.7, 264.9, 281.5, 264.8, 299.9, 264.8, 301.5, 265.5, 321.9, 265.3, 333.1, 265.2, 341.4, 265.2, 347.4, 265.4, 352.0, 265.6, 381.3, 265.7, 391.9, 259.3, 391.7, 252.5, 391.6, 206.1, 385.9, 201.6, 382.9, 195.5, 382.6, 195.4, 374.2, 195.4, 372.9, 195.4, 371.7, 195.3, 369.7, 195.3, 368.3, 183.8, 374.1, 178.1, 362.7, 177.3, 361.1, 168.0, 342.2, 193.7, 327.8, 193.7, 319.3, 193.7, 317.0, 189.4, 315.6, 191.7, 307.8, 194.2, 299.8, 194.2, 289.6, 194.2, 288.9, 194.3, 286.9 ];
// Harju tänav from the square into the Old Town (way 60100466) and the ruin garden's walls (516115270, 516115272)
// (23 Dec 2026: all of it to Raekoja plats: Harju 60100466 + 830713101, then Kullassepa 8075184, OSM `pedestrian`, setts)
const HARJU = [ 201.8, 280.3, 202.9, 228.6, 203.6, 222.9, 204.7, 214.3, 206.0, 203.6, 206.9, 190.7, 208.7, 175.2, 210.8, 161.4, 214.6, 146.7, 218.0, 135.1, 232.8, 100.5, 242.3, 80.1, 259.3, 38.7, 259.2, 22.7, 261.8, - 3.4, 266.4, - 29.6 ];
const HARJU_W = z => z < 36 ? 2.5 : 3.6; // half width of the setts: Kullassepa is a lane between houses
const RUINS = [ [ 172.3, 217.1, 185.1, 217.7, 185.6, 210.6, 182.6, 210.4, 182.8, 202.4, 185.8, 202.6, 186.3, 198.1, 177.9, 196.0 ], [ 197.6, 191.2, 200.3, 191.6, 197.3, 212.8, 195.0, 212.7, 194.7, 218.4 ],
	// the rest of the ruin garden and the park's terraces up to Niguliste (OSM retaining walls 516115278, 516115280, 516404135..7, 849473756..60, 849473772..6)
	[ 180.6, 179.6, 181.4, 176.0, 179.2, 175.5, 180.4, 171.6, 183.9, 159.5 ], [ 200.8, 175.7, 202.1, 175.9, 200.7, 188.3, 190.9, 186.0, 192.0, 178.5, 191.2, 178.3, 191.8, 173.9 ], [ 184.6, 157.6, 185.3, 155.2, 176.8, 152.5 ],
	[ 200.8, 171.8, 202.6, 172.2, 204.0, 161.5, 194.5, 158.4, 189.2, 156.6 ], [ 192.2, 171.4, 194.5, 158.4 ], [ 190.2, 153.2, 194.1, 154.3, 204.9, 157.9, 206.4, 150.7, 208.5, 144.1, 210.0, 139.6, 206.5, 138.5 ], [ 208.5, 144.1, 205.4, 143.1 ], [ 198.8, 141.0, 195.4, 139.8 ],
	[ 207.7, 135.1, 211.2, 136.2, 226.5, 99.7, 214.7, 94.4 ], [ 187.6, 80.5, 191.1, 82.8, 192.6, 80.2, 195.5, 81.6, 205.0, 87.0, 211.4, 89.6 ], [ 213.5, 90.0, 227.8, 96.6, 233.6, 83.6, 225.2, 79.6, 222.6, 78.4 ], [ 226.1, 77.1, 199.4, 65.2, 196.0, 63.7 ],
	[ 224.3, 57.3, 204.0, 56.9 ], [ 224.5, 50.5, 204.2, 50.1, 202.9, 50.1 ], [ 199.4, 50.0, 180.7, 49.4 ] ];
// the Ingeri bastion's face west of the court, along the car park at its foot (OSM city_wall 48719924; top off the 1 m lidar: 22.3 to x 145, the hill's trees hide it further on: guess)
const BASTION = [ [ 168.0, 342.2, 22.3 ], [ 165.4, 337.4, 22.3 ], [ 147.5, 349.0, 22.4 ] ]; // (west of x 147 the face is 8..10 m high and src/harjumagi.js lays it from the lidar)
export const bastionWallGone = ( x, z ) => { for ( let k = 1; k + 1 < BASTION.length; k ++ ) { const a = BASTION[ k ], c = BASTION[ k + 1 ], dx = c[ 0 ] - a[ 0 ], dz = c[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz ) ) ); if ( Math.hypot( x - a[ 0 ] - dx * t, z - a[ 1 ] - dz * t ) < 5 ) return true; } return false; };
// trees in square boxes on the strip along the east edge and beside it (2023 orthophoto), benches by them (the architects' movable furniture)
const PLANTERS = [ [ 255.0, 351.6 ], [ 255.2, 361.8 ], [ 255.0, 372.2 ], [ 254.8, 383.6 ], [ 264.2, 372.4 ], [ 264.2, 384.2 ] ];
const BENCHES = [ [ 247.0, 300.0, 0 ], [ 247.0, 314.0, 0 ], [ 247.0, 328.0, 0 ], [ 208.5, 296.0, 0 ], [ 208.5, 318.0, 0 ], [ 208.5, 340.0, 0 ] ];
// the column (OSM node 618451610 and the lidar's peak), its terrace and stairs (ways 96205329, 96205326), the stair well of the
// passage (601136875, lidar 14.5 m) and the car park ramp's trench (lidar 13.0 .. 19.0 m), traced on the orthophoto
const COLUMN = [ 168.2, 299.3 ];
const TER_Y = 21.35, SQ_Y = 18.4, WELL_Y = 14.5, P2_Y = 21.9;
const TERRACE = [ [ 161.4, 310.3 ], [ 167.4, 289.2 ], [ 189.6, 288.9 ], [ 189.6, 298.4 ], [ 187.5, 297.8 ], [ 182.8, 313.6 ], [ 178.9, 312.4 ], [ 178.2, 315.0 ], [ 173.0, 313.6 ], [ 171.3, 313.1 ] ];
const STAIRS = [ [ 194.2, 299.8 ], [ 191.7, 307.8 ], [ 189.4, 315.6 ], [ 182.8, 313.6 ], [ 185.1, 305.7 ], [ 187.5, 297.8 ] ];
// the stairs from Komandandi tee's end on Harjumägi down to the square, north of the terrace (OSM footway along z 283..285; the
// 2023 orthophoto: 26.8 x 4.8 m, three flights with landings at the lamp posts; 1 m lidar under the trees, Kaardipatrull mxmdzir1).
// The map had a 2.4 m path on the sloping ground there. ST2_P: the profile along x (the bottom joins the square's cover, set in hook())
const STAIRS2 = [ [ 166.0, 280.8 ], [ 194.4, 280.6 ], [ 194.4, 285.4 ], [ 166.0, 285.6 ] ];
const ST2_P = [ [ 166.0, 24.3 ], [ 167.6, 24.3 ], [ 175.6, 22.1 ], [ 179.6, 22.05 ], [ 181.8, 21.05 ], [ 185.6, 20.95 ], [ 187.2, 20.25 ], [ 189.2, 20.2 ], [ 194.4, 18.1 ] ];
const st2Y = x => { const P = ST2_P; if ( x <= P[ 0 ][ 0 ] ) return P[ 0 ][ 1 ]; for ( let k = 0; k + 1 < P.length; k ++ ) if ( x <= P[ k + 1 ][ 0 ] ) return P[ k ][ 1 ] + ( P[ k + 1 ][ 1 ] - P[ k ][ 1 ] ) * ( x - P[ k ][ 0 ] ) / ( P[ k + 1 ][ 0 ] - P[ k ][ 0 ] ); return P[ P.length - 1 ][ 1 ]; };
const st2Z = x => { const t = ( x - 167.6 ) / 26.8; return [ 280.8 - 0.2 * t, 285.6 - 0.2 * t ]; }; // its north and south edges
const WELL = [ [ 189.6, 288.9 ], [ 194.2, 288.9 ], [ 194.2, 299.8 ], [ 189.6, 298.4 ] ];
const TRENCH = [ [ 181.8, 315.2 ], [ 189.4, 315.6 ], [ 193.7, 317.0 ], [ 193.7, 327.8 ], [ 168.0, 342.2 ], [ 165.6, 339.6 ], [ 179.6, 328.8 ], [ 180.6, 321.0 ] ];
const LAWN = [ [ 171.3, 313.1 ], [ 173.0, 313.6 ], [ 178.2, 315.0 ], [ 178.9, 312.4 ], [ 182.8, 313.6 ], [ 181.8, 315.2 ], [ 180.6, 321.0 ], [ 179.6, 328.8 ], [ 165.6, 339.6 ], [ 159.0, 332.0 ], [ 158.0, 318.0 ] ];
// stairs: bottom edge on the square, top edge on the terrace; 21 steps (OSM)
const ST_B = [ 194.2, 299.8 ], ST_N = [ - 0.9568, - 0.2907 ], ST_RUN = 6.99, ST_D = [ - 0.2907, 0.9568 ];
// the open court in front of the Ingeri bastion's face (lidar: gravel at 14.8 under the terrace, the slot along the wall falls to 13.2 at its south-west end).
// It was built as the car park's ramp until 23 Dec 2026; the car park's way in is in Kaarli pst (src/vabaduse-park.js)
const RA = [ 167.4, 340.4 ], RB = [ 183.6, 322.6 ], RA_Y = 13.3, RB_Y = 14.8;
// the sunken south end of the square, open to the sky (Martin, 23 Dec 2026: "katki ja valesti tehtud"; it used to be one big glass hall). Read off the 1 m
// lidar (median of 5 m, 588542 dsm) and the 2023 orthophoto: broad steps fan down from the square to 13.6 m, 4.7 m under the street; walls on three
// sides; the bus stop is a 46 m glass canopy along the pavement (OSM shelter 1091322874) with a glass wall towards the drop.
const PIT_X = [ 206.4, 252.8 ], PIT_Z0 = 346, PIT_S = x => 385.9 + ( x - 206.1 ) * 0.1229;
const PIT_H = [ // x 208, 212 .. 252; z 344, 348 .. 380 (metres; NaN-free, the masts' cells filled by hand)
	[ 18.1, 17.9, 17.8, 17.8, 17.7, 17.7, 17.6, 17.5, 17.4, 17.4, 17.4, 17.3 ], [ 18.1, 17.9, 17.8, 17.8, 17.7, 17.6, 17.6, 17.5, 17.4, 17.3, 17.3, 17.2 ],
	[ 18.0, 17.9, 17.8, 17.7, 17.7, 17.6, 17.5, 17.2, 16.9, 16.9, 16.9, 16.9 ], [ 17.9, 17.9, 17.8, 17.7, 17.6, 17.2, 16.9, 16.5, 16.4, 16.4, 16.4, 16.4 ],
	[ 18.0, 17.9, 17.7, 17.3, 16.9, 16.5, 16.2, 16.0, 16.0, 15.9, 15.9, 15.8 ], [ 17.8, 17.3, 16.9, 16.5, 16.1, 15.8, 15.7, 15.6, 15.5, 15.4, 15.3, 15.2 ],
	[ 17.2, 16.5, 16.1, 15.8, 15.4, 15.2, 15.1, 15.1, 15.0, 14.9, 14.7, 14.6 ], [ 16.2, 15.8, 15.4, 15.0, 14.8, 14.7, 14.5, 14.5, 14.3, 14.3, 14.2, 14.1 ],
	[ 15.4, 15.0, 14.6, 14.3, 14.2, 14.2, 14.1, 14.0, 13.8, 13.8, 13.8, 13.7 ], [ 14.6, 14.2, 13.9, 13.8, 13.7, 13.7, 13.7, 13.6, 13.6, 13.6, 13.6, 13.6 ], [ 14.0, 13.8, 13.7, 13.6, 13.6, 13.6, 13.6, 13.6, 13.6, 13.6, 13.6, 13.6 ],
];
function pitY( x, z ) {

	if ( x < PIT_X[ 0 ] || x > PIT_X[ 1 ] || z < PIT_Z0 || z > PIT_S( x ) + 0.3 ) return null;
	const u = Math.max( 0, Math.min( 10.999, ( x - 208 ) / 4 ) ), v = Math.max( 0, Math.min( 9.999, ( z - 344 ) / 4 ) ), i = Math.floor( u ), j = Math.floor( v ), a = u - i, b = v - j;
	return ( PIT_H[ j ][ i ] * ( 1 - a ) + PIT_H[ j ][ i + 1 ] * a ) * ( 1 - b ) + ( PIT_H[ j + 1 ][ i ] * ( 1 - a ) + PIT_H[ j + 1 ][ i + 1 ] * a ) * b;

}
// the pavement of the stop: the map's terrain drops to the floor 2 to 3 m south of the real edge (it was read under the old hall), so the strip between is laid here
const STOP_EDGE = x => 390.1 + ( x - 212 ) * 0.1435;
function stopY( x, z ) { return x < PIT_X[ 0 ] || x > PIT_X[ 1 ] || z < PIT_S( x ) + 0.1 || z > STOP_EDGE( x ) ? null : 18.52 - ( x - 212 ) * 0.0172; }
const HALL_S = [ [ 206.1, 385.9 ], [ 252.5, 391.6 ] ], STOP_S = [ [ 206.4, 389.0 ], [ 251.4, 395.3 ] ];
// light masts (OSM street_lamp, height 18, lamp_type led, direction 270: the arm over the square)
const MASTS = [ [ 253.9, 294.2 ], [ 254.0, 306.6 ], [ 254.2, 318.3 ], [ 254.5, 330.4 ], [ 254.8, 342.3 ], [ 254.8, 354.4 ], [ 255.4, 366.2 ], [ 254.8, 379.7 ], [ 255.5, 390.5 ] ];
// the flagpoles on the terrace (OSM man_made=flagpole, country EE, lit)
const FLAGPOLES = [ [ 172.9, 291.9 ], [ 175.1, 292.5 ], [ 177.4, 293.2 ], [ 179.4, 293.9 ], [ 181.7, 294.5 ] ];
// Vabaduse väljak 10: its front to the square (way 200852799), the banner on it (photo ERR 11 Jun 2026: one floor clear under it
// and one over it, Ukraine's flag at the left, Estonia's at the right)
const VV10 = [ [ 209.8, 279.1 ], [ 252.5, 276.9 ] ];
const BANNER = { from: 7.0, w: 25.5, y0: 9.6, h: 12.6, ua: 10.2 }; // (its right edge read off the facade photo, 32.5 m from the west corner)
// the dark band across the square: the outline of the bastion that stood here (orthophoto)
const BAND = [ [ 194.2, 320.4 ], [ 218.5, 303.2 ], [ 247.0, 331.5 ], [ 252.6, 321.8 ] ];
const SETTS = [ 198.5, 205.0 ]; // the strip of setts down the square (x)
const EAST = [ 250.6, 258.2 ]; // the dark strip along the east edge, where the masts and the tree boxes stand
const STAIR_X = z => 251.5 - ( z - 348 ) * 0.843; // in the sunken end: west of this line a plain concrete slope, east of it the broad steps (orthophoto)

// ---------- small helpers ----------
const inPoly = ( Q, x, z ) => { let c = false; for ( let i = 0, j = Q.length - 1; i < Q.length; j = i ++ ) if ( ( Q[ i ][ 1 ] > z ) !== ( Q[ j ][ 1 ] > z ) && x < ( Q[ j ][ 0 ] - Q[ i ][ 0 ] ) * ( z - Q[ i ][ 1 ] ) / ( Q[ j ][ 1 ] - Q[ i ][ 1 ] ) + Q[ i ][ 0 ] ) c = ! c; return c; };
const pairs = A => { const o = []; for ( let i = 0; i < A.length; i += 2 ) o.push( [ A[ i ], A[ i + 1 ] ] ); return o; };
const SQ = pairs( SQUARE ), OUT = pairs( OUTLINE ), HJ = pairs( HARJU );
const hull = pts => {

	const P = pts.slice().sort( ( a, b ) => a[ 0 ] - b[ 0 ] || a[ 1 ] - b[ 1 ] );
	const cr = ( o, a, b ) => ( a[ 0 ] - o[ 0 ] ) * ( b[ 1 ] - o[ 1 ] ) - ( a[ 1 ] - o[ 1 ] ) * ( b[ 0 ] - o[ 0 ] );
	const lo = [], up = [];
	for ( const p of P ) { while ( lo.length >= 2 && cr( lo[ lo.length - 2 ], lo[ lo.length - 1 ], p ) <= 0 ) lo.pop(); lo.push( p ); }
	for ( let i = P.length - 1; i >= 0; i -- ) { const p = P[ i ]; while ( up.length >= 2 && cr( up[ up.length - 2 ], up[ up.length - 1 ], p ) <= 0 ) up.pop(); up.push( p ); }
	return lo.slice( 0, - 1 ).concat( up.slice( 0, - 1 ) );

};
const grow = ( poly, d ) => { const cx = poly.reduce( ( a, p ) => a + p[ 0 ], 0 ) / poly.length, cz = poly.reduce( ( a, p ) => a + p[ 1 ], 0 ) / poly.length; return poly.map( p => { const L = Math.hypot( p[ 0 ] - cx, p[ 1 ] - cz ) || 1; return [ p[ 0 ] + ( p[ 0 ] - cx ) / L * d, p[ 1 ] + ( p[ 1 ] - cz ) / L * d ]; } ); };
const CHURCH_HULL = grow( hull( OUT ), 1.0 );
// a polygon as small triangles (edges under maxE), each [ [ x, z ] x 3 ], counter-clockwise in x / z
function tessellate( Q, maxE ) {

	const out = [], split = ( p, q, r ) => {

		const e = [ [ p, q ], [ q, r ], [ r, p ] ].map( ( [ u, v ] ) => Math.hypot( u[ 0 ] - v[ 0 ], u[ 1 ] - v[ 1 ] ) ), m = Math.max( ...e );
		if ( m < maxE ) { out.push( [ p, q, r ] ); return; }
		const k = e.indexOf( m ), [ A, B, Cc ] = k === 0 ? [ p, q, r ] : k === 1 ? [ q, r, p ] : [ r, p, q ], mid = [ ( A[ 0 ] + B[ 0 ] ) / 2, ( A[ 1 ] + B[ 1 ] ) / 2 ];
		split( A, mid, Cc ); split( mid, B, Cc );

	};
	for ( const [ i, j, k ] of THREE.ShapeUtils.triangulateShape( Q.map( p => new THREE.Vector2( p[ 0 ], p[ 1 ] ) ), [] ) ) {

		const a = Q[ i ], b = Q[ j ], c = Q[ k ], cr = ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( c[ 0 ] - a[ 0 ] );
		if ( cr > 0 ) split( a, b, c ); else split( a, c, b );

	}
	return out;

}
// the map's block of the church goes: ours stands there (a convex prism in the passage format, src/passages.js)
export const CUTS = [ CHURCH_HULL, [ [ 184.4, 288.4 ], [ 194.8, 288.4 ], [ 194.8, 300.4 ], [ 184.4, 297.4 ] ] ].map( h => [ 'P', 1000, ...h.flat().map( v => + v.toFixed( 2 ) ) ] ); // (and the map's block over the stair well)

// the places that lay their own ground
function ownY( x, z ) {

	if ( x < 155 || x > 196 || z < 280 || z > 345 ) return null;
	if ( z < 286 && x > 165 && inPoly( STAIRS2, x, z ) ) return st2Y( x );
	if ( inPoly( STAIRS, x, z ) ) { const t = ( ( x - ST_B[ 0 ] ) * ST_N[ 0 ] + ( z - ST_B[ 1 ] ) * ST_N[ 1 ] ) / ST_RUN; return SQ_Y + ( TER_Y - SQ_Y ) * Math.max( 0, Math.min( 1, t ) ); }
	if ( inPoly( TERRACE, x, z ) ) return TER_Y;
	if ( inPoly( WELL, x, z ) ) return WELL_Y;
	if ( inPoly( TRENCH, x, z ) ) { const dx = RB[ 0 ] - RA[ 0 ], dz = RB[ 1 ] - RA[ 1 ], t = ( ( x - RA[ 0 ] ) * dx + ( z - RA[ 1 ] ) * dz ) / ( dx * dx + dz * dz ); return RA_Y + ( RB_Y - RA_Y ) * Math.max( 0, Math.min( 1, t * 1.6 ) ); }
	return null;

}
// the square's cover: the 1 m cells of SQ_BB it is laid on (the square, the lawn, the cells the terrace and stairs touch; not the well, the trench, the
// stairs or under the glass hall, they have their own floors). Kept once, for buildSquare, the car's ground and roads.js (`over`)
let COVER = null;
function coverCell( x, z ) {

	const [ x0, z0, x1, z1 ] = SQ_BB, i = Math.floor( x ) - x0, j = Math.floor( z ) - z0;
	if ( i < 0 || j < 0 || i >= x1 - x0 || j >= z1 - z0 ) return false;
	if ( ! COVER ) {

		COVER = new Uint8Array( ( x1 - x0 ) * ( z1 - z0 ) );
		const touch = ( x, z ) => x >= 155 && x < 197 && z >= 279 && z < 346 && [ [ 0.5, 0.5 ], [ 0.05, 0.05 ], [ 0.95, 0.05 ], [ 0.05, 0.95 ], [ 0.95, 0.95 ] ].some( ( [ a, b ] ) => ownY( x + a, z + b ) !== null );
		for ( let b = 0; b < z1 - z0; b ++ ) for ( let a = 0; a < x1 - x0; a ++ ) {

			const cx = x0 + a + 0.5, cz = z0 + b + 0.5;
			if ( ! inPoly( SQ, cx, cz ) && ! touch( x0 + a, z0 + b ) && ! inLawn( cx, cz ) && pitY( cx, Math.min( cz, PIT_S( cx ) ) ) === null ) continue; // (the sunken floor to its very wall: past the square's outline the sea showed through)
			if ( inPoly( WELL, cx, cz ) || inPoly( TRENCH, cx, cz ) || inPoly( STAIRS, cx, cz ) || inPoly( STAIRS2, cx, cz ) ) continue;
			if ( cz > PIT_S( cx ) + 0.6 && cx > PIT_X[ 0 ] && cx < PIT_X[ 1 ] ) continue; // (the pavement of the bus stop is the map's)
			COVER[ b * ( x1 - x0 ) + a ] = 1;

		}

	}
	return COVER[ j * ( x1 - x0 ) + i ] === 1;

}
// Harju tänav's carriageway (3.8 m either side of its axis): no benches, trees or posts on it (Kaardipatrull mxme0xkb)
function onHarju( x, z ) {

	if ( x < 194 || x > 272 || z < - 34 || z > 284 ) return false;
	const hw = HARJU_W( z ) + 0.2;
	for ( let k = 0; k < HJ.length - 1; k ++ ) {

		const a = HJ[ k ], c = HJ[ k + 1 ], dx = c[ 0 ] - a[ 0 ], dz = c[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz ) ) );
		if ( Math.hypot( x - a[ 0 ] - dx * t, z - a[ 1 ] - dz * t ) < hw ) return true;

	}
	return false;

}
const inLawn = ( x, z ) => x > 155 && x < 185 && z > 310 && z < 342 && inPoly( LAWN, x, z );

// trees and street furniture: none on the terrace, in the trench, inside the church, under the masts and in the glass hall
export function clearAt( x, z ) {

	if ( onHarju( x, z ) ) return true;
	if ( x < 150 || x > 340 || z < 270 || z > 430 ) return false;
	if ( ownY( x, z ) !== null || parkClear( x, z ) ) return true;
	if ( x > 270 && inPoly( CHURCH_HULL, x, z ) ) return true;
	for ( const m of MASTS ) if ( Math.abs( x - m[ 0 ] ) < 2.5 && Math.abs( z - m[ 1 ] ) < 2.5 ) return true;
	if ( z > PIT_Z0 && x > 204 && x < 254 && z < 397 ) return true;
	return false;

}

// the map's own surfaces (base map squares, footways) are not drawn where we lay our own ground
export function ownAt( x, z ) { return ownY( x, z ) !== null || rampY( x, z ) !== null || inLawn( x, z ) || pitY( x, z ) !== null || stopY( x, z ) !== null; }

// ---------- textures ----------
function canvasTex( w, h, draw, repeat = true ) {

	const c = document.createElement( 'canvas' ); c.width = w; c.height = h;
	draw( c.getContext( '2d' ), w, h );
	const t = new THREE.CanvasTexture( c );
	if ( repeat ) t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	return t;

}
let seed = 7;
const rnd = () => ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647;
const noise = ( x, w, h, n, a ) => { for ( let i = 0; i < n; i ++ ) { const v = ( rnd() - 0.5 ) * a; x.fillStyle = v > 0 ? `rgba(255,255,255,${ v / 255 })` : `rgba(0,0,0,${ - v / 255 })`; x.fillRect( rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5 ); } };

// the square's own picture: one texture over the whole place, 16 px a metre (joints, the band, the setts, the steps)
const SQ_BB = [ 156, 274, 268, 398 ], SQ_PX = 16;
function squareTex() {

	const [ x0, z0, x1, z1 ] = SQ_BB, P = SQ_PX, W = ( x1 - x0 ) * P, H = ( z1 - z0 ) * P;
	return canvasTex( W, H, ( c ) => {

		const X = x => ( x - x0 ) * P, Z = z => ( z - z0 ) * P;
		c.fillStyle = '#c4c3bd'; c.fillRect( 0, 0, W, H );
		// granite slabs 1.2 x 3 m (the architects' own figure), long side along x, every row shifted, each a touch different
		for ( let z = 276; z < z1; z += 1.2 ) {

			const off = ( Math.round( ( z - 276 ) / 1.2 ) % 2 ) * 1.5;
			for ( let x = 189 - off; x < x1; x += 3 ) { const l = 0.94 + rnd() * 0.09, g = 198 * l | 0; c.fillStyle = `rgb(${ g },${ g - 1 },${ g - 6 })`; c.fillRect( X( x ), Z( z ), 3 * P - 1, 1.2 * P - 1 ); }

		}
		// the strip along the east edge: small dark stones
		{ const ex0 = X( EAST[ 0 ] ), ex1 = X( EAST[ 1 ] ); c.fillStyle = '#6b6c6b'; c.fillRect( ex0, Z( 284 ), ex1 - ex0, Z( 392.5 ) - Z( 284 ) );
			for ( let y = Z( 284 ); y < Z( 392.5 ); y += 3.2 ) for ( let x = ex0 + ( ( y / 3.2 | 0 ) % 2 ) * 1.6; x < ex1 - 2; x += 3.2 ) { const l = 0.8 + rnd() * 0.4; c.fillStyle = `rgb(${ 112 * l | 0 },${ 113 * l | 0 },${ 112 * l | 0 })`; c.fillRect( x, y, 2.7, 2.7 ); } }
		noise( c, W, H, 90000, 26 );
		// the dark band (grey granite, 2.2 m)
		c.strokeStyle = '#7d7f7c'; c.lineWidth = 2.2 * P; c.lineJoin = 'miter'; c.beginPath();
		BAND.forEach( ( p, i ) => i ? c.lineTo( X( p[ 0 ] ), Z( p[ 1 ] ) ) : c.moveTo( X( p[ 0 ] ), Z( p[ 1 ] ) ) ); c.stroke();
		c.strokeStyle = 'rgba(40,40,40,0.35)'; c.lineWidth = 1; c.stroke();
		// the strip of setts: small square stones in rows
		const sx0 = X( SETTS[ 0 ] ), sx1 = X( SETTS[ 1 ] );
		c.fillStyle = '#8f8b84'; c.fillRect( sx0, 0, sx1 - sx0, H );
		for ( let y = 0; y < H; y += 2.4 ) for ( let x = sx0 + ( ( y / 2.4 ) % 2 ) * 1.2; x < sx1; x += 2.4 ) { const l = 0.75 + rnd() * 0.45; c.fillStyle = `rgb(${ 150 * l | 0 },${ 145 * l | 0 },${ 138 * l | 0 })`; c.fillRect( x, y, 2, 2 ); }
		// the sunken end: a plain concrete slope in its west half, broad pale steps in the east half (one half to walk, one to sit: the architects)
		c.fillStyle = '#b9b8b2'; c.beginPath(); c.moveTo( X( 206.4 ), Z( 372.6 ) ); c.lineTo( X( 252.6 ), Z( 347.2 ) ); c.lineTo( X( 252.9 ), Z( 392 ) ); c.lineTo( X( 206.4 ), Z( 386.4 ) ); c.closePath(); c.fill();
		c.fillStyle = '#d6c9ab'; c.beginPath(); c.moveTo( X( 252.6 ), Z( 347.2 ) ); c.lineTo( X( 252.9 ), Z( 392 ) ); c.lineTo( X( STAIR_X( 384 ) ), Z( 389 ) ); c.closePath(); c.fill();
		c.strokeStyle = 'rgba(60,60,58,0.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo( X( 206.4 ), Z( 372.6 ) ); c.lineTo( X( 252.6 ), Z( 347.2 ) ); c.stroke();
		// the steps: a riser every 0.16 m of height, so they fan out as the real ones do
		for ( let y = 17.2; y > 13.7; y -= 0.16 ) {

			const Q = []; for ( let x = 206.4; x <= 252.9; x += 0.5 ) { let z = PIT_Z0; while ( z < 385 && pitY( x, z ) > y ) z += 0.1; if ( z > PIT_Z0 + 0.2 && z < 384.9 && x > STAIR_X( z ) ) Q.push( [ X( x ), Z( z ) ] ); }
			for ( const [ col, w, o ] of [ [ 'rgba(72,66,54,0.75)', 3.2, 0 ], [ 'rgba(255,255,255,0.4)', 1.6, - 2.6 ] ] ) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); Q.forEach( ( p, i ) => i ? c.lineTo( p[ 0 ], p[ 1 ] + o ) : c.moveTo( p[ 0 ], p[ 1 ] + o ) ); c.stroke(); }

		}
		// the terrace and the stair: dark grey granite
		c.fillStyle = '#717376';
		for ( const Q of [ TERRACE ] ) { c.beginPath(); Q.forEach( ( p, i ) => i ? c.lineTo( X( p[ 0 ] ), Z( p[ 1 ] ) ) : c.moveTo( X( p[ 0 ] ), Z( p[ 1 ] ) ) ); c.fill(); }
		for ( let k = 0; k < 900; k ++ ) { const x = 160 + rnd() * 35, z = 287 + rnd() * 30; if ( inPoly( TERRACE, x, z ) ) { c.fillStyle = `rgba(${ rnd() > 0.5 ? '255,255,255' : '0,0,0' },0.05)`; c.fillRect( X( x ), Z( z ), 1.2 * P, 0.6 * P ); } }
		c.strokeStyle = 'rgba(20,20,22,0.45)'; c.lineWidth = 1;
		for ( let x = 160; x < 196; x += 1.2 ) { c.beginPath(); c.moveTo( X( x ), Z( 286 ) ); c.lineTo( X( x ), Z( 316 ) ); c.stroke(); }
		for ( let z = 286; z < 316; z += 0.6 ) { c.beginPath(); c.moveTo( X( 160 ), Z( z ) ); c.lineTo( X( 196 ), Z( z ) ); c.stroke(); }
		// the lawn south of the terrace and its granite path along the trench
		c.save(); c.beginPath(); LAWN.forEach( ( p, i ) => i ? c.lineTo( X( p[ 0 ] ), Z( p[ 1 ] ) ) : c.moveTo( X( p[ 0 ] ), Z( p[ 1 ] ) ) ); c.closePath(); c.clip();
		c.fillStyle = '#55803a'; c.fillRect( 0, 0, W, H );
		for ( let k = 0; k < 30000; k ++ ) { c.fillStyle = rnd() > 0.5 ? 'rgba(120,170,70,0.35)' : 'rgba(30,60,20,0.3)'; c.fillRect( X( 156 + rnd() * 30 ), Z( 310 + rnd() * 33 ), 1.5, 2.5 ); }
		c.strokeStyle = '#717376'; c.lineWidth = 2.6 * P; c.beginPath(); c.moveTo( X( 181.0 ), Z( 316 ) ); c.lineTo( X( 179.6 ), Z( 328.8 ) ); c.lineTo( X( 165.6 ), Z( 339.6 ) ); c.stroke();
		c.restore();

	}, false );

}

// frosted glass plates of the column: pale, faintly green, a fine dark joint round every plate (2 x 18 plates a face)
const glassTex = () => canvasTex( 128, 512, ( x, w, h ) => {

	x.fillStyle = '#d7dfdb'; x.fillRect( 0, 0, w, h );
	for ( let i = 0; i < 2; i ++ ) for ( let j = 0; j < 8; j ++ ) { const l = 0.94 + rnd() * 0.09; x.fillStyle = `rgb(${ 212 * l | 0 },${ 222 * l | 0 },${ 216 * l | 0 })`; x.fillRect( i * 64 + 2, j * 64 + 2, 60, 60 ); }
	noise( x, w, h, 3000, 14 );
	x.fillStyle = 'rgba(70,84,80,0.7)'; for ( let i = 0; i <= 2; i ++ ) x.fillRect( i * 64 - 1, 0, 2, h ); for ( let j = 0; j <= 8; j ++ ) x.fillRect( 0, j * 64 - 1, w, 2 );

} );

// dark polished granite (walls, the column's plinth)
const graniteTex = () => canvasTex( 256, 256, ( x, w, h ) => {

	x.fillStyle = '#9fa1a4'; x.fillRect( 0, 0, w, h );
	noise( x, w, h, 9000, 40 );
	x.fillStyle = 'rgba(15,15,16,0.7)'; for ( let r = 0; r < 4; r ++ ) x.fillRect( 0, r * 64, w, 1.5 ); for ( let r = 0; r < 4; r ++ ) for ( let k = 0; k < 2; k ++ ) x.fillRect( ( k * 128 + ( r % 2 ) * 64 ) % w, r * 64, 1.5, 64 );

} );

// limestone: the ruin walls, the passage's walls
const limeTex = () => canvasTex( 256, 256, ( x, w, h ) => {

	x.fillStyle = '#bdb6a4'; x.fillRect( 0, 0, w, h );
	for ( let r = 0; r < 10; r ++ ) for ( let c = 0; c < 6; c ++ ) { const l = 0.85 + rnd() * 0.2, o = r % 2 ? 22 : 0; x.fillStyle = `rgb(${ 196 * l | 0 },${ 188 * l | 0 },${ 168 * l | 0 })`; x.fillRect( c * 44 + o - 22, r * 26, 42 + rnd() * 6, 24 ); }
	noise( x, w, h, 7000, 30 );

} );

// setts for Harju tänav: rows of small grey granite stones
const settTex = () => canvasTex( 256, 256, ( x, w, h ) => {

	x.fillStyle = '#5e5b56'; x.fillRect( 0, 0, w, h );
	for ( let r = 0; r < 16; r ++ ) for ( let c = 0; c < 17; c ++ ) { const l = 0.75 + rnd() * 0.45; x.fillStyle = `rgb(${ 150 * l | 0 },${ 146 * l | 0 },${ 140 * l | 0 })`; x.beginPath(); x.roundRect( c * 16 + ( r % 2 ) * 8 - 8 + 1, r * 16 + 1, 14, 14, 3 ); x.fill(); }
	noise( x, w, h, 5000, 30 );

} );

// the church's walls: yellow plaster, a grey plinth, tall round-arched windows with white frames, a white cornice (one bay, 4.6 x 12 m)
const hallTex = () => canvasTex( 256, 668, ( x, w, h ) => {

	const M = 256 / 4.6, Y = m => h - m * M;
	x.fillStyle = '#e9b949'; x.fillRect( 0, 0, w, h );
	noise( x, w, h, 7000, 16 );
	x.fillStyle = '#9b958b'; x.fillRect( 0, Y( 0.9 ), w, 0.9 * M );
	x.fillStyle = '#f3efe4'; x.fillRect( 0, Y( 12 ), w, 0.55 * M ); x.fillRect( 0, Y( 0.95 ), w, 0.12 * M );
	// window: 1.6 m wide, from 3.2 to 9.6 m, half-round head, white frame
	const cx = w / 2, ww = 1.6 * M, top = Y( 9.6 ), bot = Y( 3.2 ), r = ww / 2;
	const arch = ( g, k ) => { x.beginPath(); x.moveTo( cx - r - g, bot + k ); x.lineTo( cx - r - g, top + r ); x.arc( cx, top + r, r + g, Math.PI, 0 ); x.lineTo( cx + r + g, bot + k ); x.closePath(); };
	x.fillStyle = '#f5f1e6'; arch( 0.28 * M, 0.3 * M ); x.fill();
	x.fillStyle = '#2d3a46'; arch( 0, 0 ); x.fill();
	x.fillStyle = 'rgba(140,170,190,0.35)'; for ( let k = 0; k < 7; k ++ ) x.fillRect( cx - r, top + r + k * ( bot - top - r ) / 7, ww, 1.5 );
	x.fillStyle = '#e8e4da'; x.fillRect( cx - 1.5, top, 3, bot - top ); x.fillRect( cx - r, top + r + ( bot - top - r ) * 0.45, ww, 3 );

} );

// the clerestory over the aisle roofs: plaster with small round windows (one bay)
const clereTex = () => canvasTex( 256, 445, ( x, w, h ) => {

	const M = 256 / 4.6;
	x.fillStyle = '#e9b949'; x.fillRect( 0, 0, w, h ); noise( x, w, h, 4000, 16 );
	x.fillStyle = '#f3efe4'; x.fillRect( 0, 0, w, 0.5 * M );
	x.fillStyle = '#f5f1e6'; x.beginPath(); x.arc( w / 2, h * 0.55, 0.75 * M, 0, 7 ); x.fill();
	x.fillStyle = '#2d3a46'; x.beginPath(); x.arc( w / 2, h * 0.55, 0.55 * M, 0, 7 ); x.fill();

} );

// the tower (one face, 30 m): plinth, the west door's level, a window, a round clock window, the belfry's three arched louvres,
// white corner quoins and the cornice
const towerTex = () => canvasTex( 256, 1280, ( x, w, h ) => {

	const M = h / 30, Y = m => h - m * M;
	x.fillStyle = '#e9b949'; x.fillRect( 0, 0, w, h ); noise( x, w, h, 12000, 16 );
	x.fillStyle = '#9b958b'; x.fillRect( 0, Y( 0.9 ), w, 0.9 * M );
	x.fillStyle = '#f3efe4';
	for ( let m = 1; m < 29; m += 1.1 ) { x.fillRect( 0, Y( m + 0.55 ), m % 2.2 < 1.1 ? 0.7 * M : 0.45 * M, 0.5 * M ); x.fillRect( w - ( m % 2.2 < 1.1 ? 0.7 * M : 0.45 * M ), Y( m + 0.55 ), w, 0.5 * M ); }
	x.fillRect( 0, Y( 12.4 ), w, 0.35 * M ); x.fillRect( 0, Y( 19.4 ), w, 0.4 * M ); x.fillRect( 0, Y( 29.2 ), w, 1.2 * M );
	const arch = ( cx, b, t, r, col ) => { x.fillStyle = col; x.beginPath(); x.moveTo( cx - r, Y( b ) ); x.lineTo( cx - r, Y( t ) + r ); x.arc( cx, Y( t ) + r, r, Math.PI, 0 ); x.lineTo( cx + r, Y( b ) ); x.closePath(); x.fill(); };
	// a tall window over the door, the round clock window, the belfry louvres (dark red-brown as on the photos)
	arch( w / 2, 7.6, 11.6, 0.55 * M, '#f5f1e6' ); arch( w / 2, 7.8, 11.4, 0.4 * M, '#2d3a46' );
	x.fillStyle = '#f5f1e6'; x.beginPath(); x.arc( w / 2, Y( 15.6 ), 1.05 * M, 0, 7 ); x.fill();
	x.fillStyle = '#2b2f33'; x.beginPath(); x.arc( w / 2, Y( 15.6 ), 0.8 * M, 0, 7 ); x.fill();
	x.strokeStyle = '#d8b25a'; x.lineWidth = 3; x.beginPath(); x.moveTo( w / 2, Y( 15.6 ) ); x.lineTo( w / 2, Y( 16.2 ) ); x.moveTo( w / 2, Y( 15.6 ) ); x.lineTo( w / 2 + 0.4 * M, Y( 15.5 ) ); x.stroke();
	for ( const k of [ - 1, 0, 1 ] ) { arch( w / 2 + k * 1.45 * M, 21.0, 27.2, 0.6 * M, '#f5f1e6' ); arch( w / 2 + k * 1.45 * M, 21.2, 27.0, 0.45 * M, '#6b2b22' ); x.fillStyle = 'rgba(30,10,8,0.55)'; for ( let s = 21.4; s < 26.6; s += 0.45 ) x.fillRect( w / 2 + k * 1.45 * M - 0.45 * M, Y( s ), 0.9 * M, 2 ); }

} );

// metal roofs: grey-green standing seams
const roofTex = () => canvasTex( 128, 128, ( x, w, h ) => {

	x.fillStyle = '#7f908b'; x.fillRect( 0, 0, w, h ); noise( x, w, h, 2500, 18 );
	x.fillStyle = 'rgba(40,50,48,0.35)'; for ( let i = 0; i < 4; i ++ ) x.fillRect( i * 32, 0, 2, h );

} );

// the banner: Ukraine's flag and Estonia's side by side, one cloth (fabric seams, grommets at the edge)
const bannerTex = () => canvasTex( 2048, 1160, ( x, w, h ) => {

	const ua = Math.round( w * BANNER.ua / BANNER.w );
	x.fillStyle = '#0057b7'; x.fillRect( 0, 0, ua, h / 2 );
	x.fillStyle = '#ffd500'; x.fillRect( 0, h / 2, ua, h / 2 );
	x.fillStyle = '#1f6fd0'; x.fillRect( ua, 0, w - ua, h / 3 );
	x.fillStyle = '#121212'; x.fillRect( ua, h / 3, w - ua, h / 3 );
	x.fillStyle = '#f4f4f2'; x.fillRect( ua, 2 * h / 3, w - ua, h / 3 + 1 );
	// cloth: soft vertical folds, the welded seams every 1.6 m, grommets
	for ( let i = 0; i < w; i += 2 ) { const a = Math.sin( i / w * 61 ) * 0.035 + Math.sin( i / w * 23 + 1 ) * 0.03; x.fillStyle = a > 0 ? `rgba(255,255,255,${ a })` : `rgba(0,0,0,${ - a })`; x.fillRect( i, 0, 2, h ); }
	x.fillStyle = 'rgba(0,0,0,0.12)'; for ( let i = 1; i < 15; i ++ ) x.fillRect( Math.round( i * w / 15 ), 0, 2, h );
	x.fillStyle = 'rgba(60,60,60,0.8)'; for ( let i = 12; i < w; i += 64 ) { x.fillRect( i, 6, 8, 8 ); x.fillRect( i, h - 14, 8, 8 ); }
	noise( x, w, h, 20000, 10 );

}, false );

// "EESTI VABADUSSÕDA 1918–1920" along the top of the trench's far wall (bronze letters on black granite)
const inscriptionTex = () => canvasTex( 2048, 128, ( x, w, h ) => {

	x.fillStyle = '#1d1f22'; x.fillRect( 0, 0, w, h ); noise( x, w, h, 6000, 22 );
	x.fillStyle = '#c9a25b'; x.font = '600 74px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
	x.fillText( 'EESTI VABADUSSÕDA 1918 – 1920', w / 2, h / 2 + 4 );

}, false );

// the bus stop's fascia
const stopTex = () => canvasTex( 1024, 64, ( x, w, h ) => {

	x.fillStyle = '#e9ecee'; x.fillRect( 0, 0, w, h );
	x.fillStyle = '#1f2a33'; x.font = '600 40px Arial, sans-serif'; x.textBaseline = 'middle';
	for ( const k of [ 0.08, 0.58 ] ) x.fillText( 'VABADUSE VÄLJAK', w * k, h / 2 + 2 );

}, false );

// ---------- geometry ----------
class Geo {

	constructor() { this.p = []; this.c = []; this.u = []; }
	tri( a, b, c, col, uv ) { this.p.push( ...a, ...b, ...c ); for ( let k = 0; k < 3; k ++ ) this.c.push( col.r, col.g, col.b ); this.u.push( ...( uv || [ 0, 0, 0, 0, 0, 0 ] ) ); }
	quad( a, b, c, d, col, uv ) { this.tri( a, b, c, col, uv && [ ...uv[ 0 ], ...uv[ 1 ], ...uv[ 2 ] ] ); this.tri( a, c, d, col, uv && [ ...uv[ 0 ], ...uv[ 2 ], ...uv[ 3 ] ] ); }
	// an upright box: centre ( cx, cz ), u = along (unit), l x w x h, bottom at y0
	box( cx, cz, y0, ux, uz, l, w, h, col ) {

		const vx = - uz, vz = ux, P = ( a, b, y ) => [ cx + ux * a + vx * b, y, cz + uz * a + vz * b ];
		const A = l / 2, B = w / 2, y1 = y0 + h;
		const c = [ P( - A, - B, y0 ), P( A, - B, y0 ), P( A, B, y0 ), P( - A, B, y0 ), P( - A, - B, y1 ), P( A, - B, y1 ), P( A, B, y1 ), P( - A, B, y1 ) ];
		const f = ( a, b, cc, d ) => this.quad( c[ a ], c[ b ], c[ cc ], c[ d ], col, [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ] );
		f( 4, 7, 6, 5 ); f( 0, 1, 2, 3 ); f( 0, 4, 5, 1 ); f( 1, 5, 6, 2 ); f( 2, 6, 7, 3 ); f( 3, 7, 4, 0 );

	}
	// a wall strip along a line, bottom and top per end
	strip( a, b, y0a, y1a, y0b, y1b, th, col, uvScale ) {

		const L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1, nx = ( b[ 1 ] - a[ 1 ] ) / L * th / 2, nz = - ( b[ 0 ] - a[ 0 ] ) / L * th / 2;
		const s = uvScale || 0;
		for ( const sg of [ 1, - 1 ] ) {

			const A0 = [ a[ 0 ] + nx * sg, y0a, a[ 1 ] + nz * sg ], A1 = [ a[ 0 ] + nx * sg, y1a, a[ 1 ] + nz * sg ], B0 = [ b[ 0 ] + nx * sg, y0b, b[ 1 ] + nz * sg ], B1 = [ b[ 0 ] + nx * sg, y1b, b[ 1 ] + nz * sg ];
			const uv = s ? [ [ 0, y0a / s ], [ L / s, y0b / s ], [ L / s, y1b / s ], [ 0, y1a / s ] ] : null;
			if ( sg > 0 ) this.quad( A0, B0, B1, A1, col, uv ); else this.quad( B0, A0, A1, B1, col, uv && [ uv[ 1 ], uv[ 0 ], uv[ 3 ], uv[ 2 ] ] );

		}
		this.quad( [ a[ 0 ] + nx, y1a, a[ 1 ] + nz ], [ b[ 0 ] + nx, y1b, b[ 1 ] + nz ], [ b[ 0 ] - nx, y1b, b[ 1 ] - nz ], [ a[ 0 ] - nx, y1a, a[ 1 ] - nz ], col );

	}
	cyl( cx, cz, y0, h, r0, r1, n, col ) {

		for ( let i = 0; i < n; i ++ ) {

			const a = i / n * Math.PI * 2, b = ( i + 1 ) / n * Math.PI * 2;
			this.quad( [ cx + Math.cos( a ) * r0, y0, cz + Math.sin( a ) * r0 ], [ cx + Math.cos( a ) * r1, y0 + h, cz + Math.sin( a ) * r1 ], [ cx + Math.cos( b ) * r1, y0 + h, cz + Math.sin( b ) * r1 ], [ cx + Math.cos( b ) * r0, y0, cz + Math.sin( b ) * r0 ], col );
			if ( r1 > 0.001 ) this.tri( [ cx, y0 + h, cz ], [ cx + Math.cos( b ) * r1, y0 + h, cz + Math.sin( b ) * r1 ], [ cx + Math.cos( a ) * r1, y0 + h, cz + Math.sin( a ) * r1 ], col );

		}

	}
	build( normals = true ) {

		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( this.p, 3 ) );
		g.setAttribute( 'color', new THREE.Float32BufferAttribute( this.c, 3 ) );
		g.setAttribute( 'uv', new THREE.Float32BufferAttribute( this.u, 2 ) );
		if ( normals ) g.computeVertexNormals();
		return g;

	}

}

const C = hex => new THREE.Color( hex );
const WHITE = C( 0xffffff ), TRIM = C( 0xefe7d2 ), STEEL = C( 0x8f979d ), DARK = C( 0x2a2d31 ), SPIRE = C( 0x3a3f44 ), GOLD = C( 0xd6a93e ), PALE = C( 0xe6e6e1 ), LAWN_C = C( 0x5b8a3e );
const idle = () => new Promise( r => setTimeout( r, 0 ) );

export class Vabaduse {

	constructor( world, scene ) {

		this.world = world;
		this.group = new THREE.Group(); this.group.visible = false;
		scene.add( this.group );
		this.state = 0;
		this.hook();
		if ( world.roads ) this.hookRoads( world.roads );

	}

	// near the place but not built yet: a spawn there waits for it
	pending( x, z ) { return this.state !== 2 && Math.hypot( x - CX, z - CZ ) < 300; }

	update( dt, x, z, y, camY ) {

		const d = Math.hypot( x - CX, z - CZ );
		// the car park is drawn for a car in it or near its trench, not for one on the square over it
		if ( this.parkGroup ) this.parkGroup.visible = x > 190 && x < 285 && z > 395 && z < 445 || ( y !== undefined && y < CEIL + 0.4 || camY !== undefined && camY < CEIL + 0.4 ) && x > 160 && x < 275 && z > 280 && z < 430;
		if ( this.state === 0 && d < NEAR ) { this.state = 1; this.build().catch( e => { console.warn( 'vabaduse', e ); this.state = 0; } ); }
		this.group.visible = this.state === 2 && d < SHOW;

	}

	// the cover's height at a point, on its own triangles (each 1 m cell cut from its south west to its north east corner, as buildSquare lays it)
	coverAt( x, z ) {

		const [ x0, z0, x1 ] = SQ_BB, n = x1 - x0 + 1, i = Math.floor( x ) - x0, j = Math.floor( z ) - z0, u = x - Math.floor( x ), v = z - Math.floor( z ), H = this.coverH;
		const a = H[ j * n + i ], b = H[ j * n + i + 1 ], c = H[ ( j + 1 ) * n + i + 1 ], d = H[ ( j + 1 ) * n + i ];
		return v > u ? a + v * ( d - a ) + u * ( c - d ) : a + u * ( b - a ) + v * ( c - b );

	}

	// for roads.js (`roads.over`): the square's cover is the square's own paving, so the base map's paved areas under it are left out. Laid on
	// another grid 3.5 cm over them, the two crossed and the paving showed through the cover in patches (flat.py: 285..565 m2 at 219,330, 22 Dec 2026)
	get over() {

		return this._over || ( this._over = {
			near: flat => { let a = Infinity, b = - Infinity, c = Infinity, d = - Infinity; for ( let k = 0; k < flat.length; k += 2 ) { a = Math.min( a, flat[ k ] ); b = Math.max( b, flat[ k ] ); c = Math.min( c, flat[ k + 1 ] ); d = Math.max( d, flat[ k + 1 ] ); } return b > SQ_BB[ 0 ] && a < SQ_BB[ 2 ] && d > SQ_BB[ 1 ] && c < 430; },
			at: ( x, z ) => coverCell( x, z ) || rampOver( x, z ) // (and nothing of the map's paving over the car park's trench)
		} );

	}

	// the ground of the terrace, the stairs, the stair well and the ramp; the solids (walls, column, church, the hall)
	hook() {

		const W = this.world, me = this;
		const ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), raycast = W.raycast.bind( W );
		this.base = ( x, z ) => stopY( x, z ) ?? ground( x, z, W.height( x, z ) + 3 );
		W.ground = ( x, z, yRef ) => { const r = rampY( x, z ); if ( r !== null ) return r; if ( yRef !== undefined && yRef < CEIL + 0.5 ) { const p = parkY( x, z ); if ( p !== null && yRef < ceilY( x, z ) + 0.25 ) return p; } const y = ownY( x, z ) ?? stopY( x, z ); if ( y !== null ) return y; if ( me.coverH && coverCell( x, z ) ) { const c = me.coverAt( x, z ); if ( c === c ) return c; } if ( inLawn( x, z ) ) return Math.max( ground( x, z, yRef ), P2_Y ); return ground( x, z, yRef ); };
		W.surface = ( x, z ) => { if ( rampY( x, z ) !== null ) return 1; if ( ownY( x, z ) !== null || stopY( x, z ) !== null ) return 2; if ( inLawn( x, z ) ) return 0; return surface( x, z ); };
		const tmp = {}, tp = new THREE.Vector3();
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			if ( me.bvh && me.box.distanceToPoint( p ) <= ( best ? best.distance : maxD ) ) {

				const h = me.bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: tp.copy( h.point ).clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}

			return best;

		};
		const ray = new THREE.Raycaster();
		W.raycast = ( origin, dir, far ) => {

			let best = raycast( origin, dir, far );
			if ( me.solidMesh && me.box.distanceToPoint( origin ) <= far ) {

				ray.set( origin, dir ); ray.far = best ? best.distance : far; ray.firstHitOnly = true;
				const h = ray.intersectObject( me.solidMesh, false );
				if ( h.length && ( ! best || h[ 0 ].distance < best.distance ) ) best = h[ 0 ];
				// the car park's slab, for a ray that starts under it (the camera behind a car down there)
				if ( me.roofMesh && origin.y < CEIL + 0.6 ) { ray.far = best ? best.distance : far; const r = ray.intersectObject( me.roofMesh, false ); if ( r.length ) best = r[ 0 ]; }

			}

			return best;

		};

	}

	// the camera stays under the car park's slab while the car is under it (roads.ceiling, as the shopping centres' decks do: malls.js)
	hookRoads( roads ) {

		const ceiling = roads.ceiling.bind( roads );
		roads.ceiling = ( x, z, y ) => { const top = ceiling( x, z, y ); return y < CEIL + 0.3 && inPark( x, z ) ? Math.min( top, ceilY( x, z ) ) : top; };

	}

	// the world's ground is not drawn where we lay our own (1 m cells; Malls keeps the masks of the ground). A cell that touches
	// the terrace, the stairs, the well or the trench goes (the square's cover or our floors are there); on the lawn only where the
	// terrain is under the lawn's level
	maskCells( lawn = true, own = true ) {

		const out = [], touch = ( x, z ) => [ [ 0.5, 0.5 ], [ 0.05, 0.05 ], [ 0.95, 0.05 ], [ 0.05, 0.95 ], [ 0.95, 0.95 ] ].some( ( [ a, b ] ) => ownY( x + a, z + b ) !== null );
		for ( let x = 155; x < 197; x ++ ) for ( let z = 279; z < 346; z ++ ) {

			if ( touch( x, z ) ) { if ( own ) out.push( [ x + 0.5, z + 0.5 ] ); continue; }
			if ( lawn && inLawn( x + 0.5, z + 0.5 ) && this.world.height( x + 0.5, z + 0.5 ) < P2_Y + 0.2 ) out.push( [ x + 0.5, z + 0.5 ] );

		}

		if ( own ) for ( let x = 206; x < 253; x ++ ) for ( let z = PIT_Z0; z < 393; z ++ ) if ( pitY( x + 0.5, z + 0.5 ) !== null ) out.push( [ x + 0.5, z + 0.5 ] );
		if ( own ) out.push( ...rampCells() );
		return out;

	}

	// the height of the square's cover: on the square the street surface, the terrace and the stairs their own, the lawn its level;
	// a corner inside the well or the trench takes the rim's height (the cover ends as a ledge under the wall's coping)
	coverY( x, z ) {

		if ( inPoly( WELL, x, z ) || inPoly( TRENCH, x, z ) ) {

			let y = - Infinity;
			for ( const [ dx, dz ] of [ [ 1.3, 0 ], [ - 1.3, 0 ], [ 0, 1.3 ], [ 0, - 1.3 ] ] ) if ( ! inPoly( WELL, x + dx, z + dz ) && ! inPoly( TRENCH, x + dx, z + dz ) ) y = Math.max( y, this.coverY( x + dx, z + dz ) );
			return y > - Infinity ? y : this.base( x, z );

		}
		const o = ownY( x, z ) ?? pitY( x, x > PIT_X[ 0 ] && x < PIT_X[ 1 ] && z < PIT_S( x ) + 1.6 ? Math.min( z, PIT_S( x ) ) : z ); // (the floor's last cells reach under the wall)
		if ( o !== null ) return o;
		const b = Math.max( this.base( x, z ), this.world.height( x, z ) + 0.03 );
		return inLawn( x, z ) ? Math.max( b, P2_Y ) : b;

	}

	add( geo, mat, cast = true ) {

		const m = new THREE.Mesh( geo, mat );
		m.receiveShadow = true; m.castShadow = cast;
		this.group.add( m );
		return m;

	}

	async build() {

		const W = this.world;
		const keys = new Set();
		for ( let x = CX - 150; x <= CX + 150; x += 75 ) for ( let z = CZ - 150; z <= CZ + 150; z += 75 ) keys.add( W.tileKey( x + 542000, - z + 6589000 ).join( ',' ) );
		await Promise.all( [ ...keys ].map( k => { const [ a, b ] = k.split( ',' ).map( Number ); return W.loadTerrain( a, b ); } ) ); // (the promise itself: `.promise` of it was undefined, so nothing was waited for and the build used the coarse heights)
		// the street chunks round the square first: the square's cover is laid on their surface
		const need = [ [ 200, 300 ], [ 250, 300 ], [ 200, 380 ], [ 250, 380 ], [ 300, 330 ], [ 170, 320 ] ];
		for ( let t = 0; t < 240 && ! ( W.roads && need.every( ( [ x, z ] ) => W.roads.rasterAt( x, z ) ) ); t ++ ) await new Promise( r => setTimeout( r, 250 ) );
		const tex = ( t, rx, ry ) => { t.repeat.set( rx, ry ); return t; };
		this.mats = {
			vc: new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide } ),
			metal: new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.35, metalness: 0.75, side: THREE.DoubleSide } ),
			square: new THREE.MeshStandardMaterial( { map: squareTex(), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 3 } ),
			granite: new THREE.MeshStandardMaterial( { map: graniteTex(), vertexColors: true, roughness: 0.6, metalness: 0.0, emissive: 0x2a2b2d, side: THREE.DoubleSide } ),
			lime: new THREE.MeshStandardMaterial( { map: limeTex(), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide } ),
			sett: new THREE.MeshStandardMaterial( { map: settTex(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 3 } ),
			glassCol: new THREE.MeshStandardMaterial( { map: glassTex(), vertexColors: true, roughness: 0.3, metalness: 0.0, emissive: 0x4a524f, side: THREE.DoubleSide } ),
			hall: new THREE.MeshStandardMaterial( { map: hallTex(), vertexColors: true, roughness: 0.85, emissive: 0x1c1608, side: THREE.DoubleSide } ),
			clere: new THREE.MeshStandardMaterial( { map: clereTex(), vertexColors: true, roughness: 0.85, emissive: 0x1c1608, side: THREE.DoubleSide } ),
			tower: new THREE.MeshStandardMaterial( { map: towerTex(), vertexColors: true, roughness: 0.85, emissive: 0x1c1608, side: THREE.DoubleSide } ),
			roof: new THREE.MeshStandardMaterial( { map: roofTex(), vertexColors: true, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide } ),
			pane: new THREE.MeshStandardMaterial( { color: 0xa9c4b8, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false } ), // clear glass, a touch green
			glass: new THREE.MeshStandardMaterial( { color: 0x6a9cc4, roughness: 0.08, metalness: 0.45, emissive: 0x16324a, transparent: true, opacity: 0.8 } ),
			banner: rippling( new THREE.MeshStandardMaterial( { map: bannerTex(), roughness: 0.92, side: THREE.DoubleSide } ), BANNER.w, BANNER.h, 0.11 ),
			inscr: new THREE.MeshStandardMaterial( { map: inscriptionTex(), roughness: 0.4, metalness: 0.1 } ),
			stop: new THREE.MeshBasicMaterial( { map: stopTex() } ),
			dark: new THREE.MeshLambertMaterial( { color: 0x15171a } ),
		};
		this.solid = new Geo();
		if ( this.onMask ) this.onMask( this.maskCells( true, false ) ); // the lawn's cells, now that the terrain is known
		// the Harjumägi stairs end on the square's cover as the game lays it there (the lidar's 18.1 is a little under it)
		{ const P = ST2_P[ ST2_P.length - 1 ], [ zn, zs ] = st2Z( P[ 0 ] ); let y = - Infinity; for ( let z = zn; z <= zs; z += 1.2 ) y = Math.max( y, this.base( P[ 0 ] + 0.8, z ), this.world.height( P[ 0 ] + 0.8, z ) + 0.03 ); if ( y > 15 && y < 21 ) P[ 1 ] = y + 0.035; }
		this.buildSquare(); await idle();
		this.buildTerrace(); await idle();
		this.buildColumn(); await idle();
		this.buildChurch(); await idle();
		this.buildHall(); this.buildMasts(); await idle();
		this.buildBanner(); this.buildHarju(); await idle();
		this.buildFurniture(); this.buildBastion(); await idle();
		this.Geo = Geo; this.tessellate = tessellate; this.parkGroup = new THREE.Group(); this.group.add( this.parkGroup ); buildPark( this ); await idle();
		if ( this.roofGeo ) { this.roofGeo.boundsTree = new MeshBVH( this.roofGeo ); this.roofMesh = new THREE.Mesh( this.roofGeo, new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ) ); }
		const g = this.solid.build( false );
		this.bvh = new MeshBVH( g ); g.boundsTree = this.bvh;
		g.computeBoundingBox(); this.box = g.boundingBox;
		this.solidMesh = new THREE.Mesh( g, new THREE.MeshBasicMaterial() );
		this.state = 2;

	}

	// ---------- the square's cover: a 1 m grid laid on the street surface, one texture over it all ----------
	buildSquare() {

		const [ x0, z0, x1, z1 ] = SQ_BB, P = [], I = [], U = [];
		const nx = x1 - x0, nz = z1 - z0, idx = new Int32Array( ( nx + 1 ) * ( nz + 1 ) ).fill( - 1 );
		const vert = ( i, j ) => {

			const k = j * ( nx + 1 ) + i;
			if ( idx[ k ] < 0 ) { const x = x0 + i, z = z0 + j; idx[ k ] = P.length / 3; P.push( x, this.coverY( x, z ) + 0.035, z ); U.push( i / nx, 1 - j / nz ); }
			return idx[ k ];

		};
		for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

			if ( ! coverCell( x0 + i + 0.5, z0 + j + 0.5 ) ) continue;
			const a = vert( i, j ), b = vert( i + 1, j ), c = vert( i + 1, j + 1 ), d = vert( i, j + 1 );
			I.push( a, d, c, a, c, b );

		}
		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) );
		g.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) );
		g.setIndex( I ); g.computeVertexNormals();
		this.add( g, this.mats.square, false );
		// the car stands on the cover (the base map's paving under it is left out: `over`)
		const H = new Float32Array( idx.length ).fill( NaN ); for ( let k = 0; k < idx.length; k ++ ) if ( idx[ k ] >= 0 ) H[ k ] = P[ idx[ k ] * 3 + 1 ];
		this.coverH = H;

	}

	// ---------- the terrace: walls, the stairs, the stair well, the trench and its ramp, railings ----------
	level( x, z ) { const o = ownY( x, z ); if ( o !== null ) return o; if ( inLawn( x, z ) ) return Math.max( this.base( x, z ), P2_Y ); return this.base( x, z ); }

	buildTerrace() {

		const G = new Geo(), R = new Geo(), Lw = new Geo(), S = this.solid, gr = C( 0xffffff ), D = C( 0x666666 );
		// a wall along a -> b: from below the lower side to the higher side (+ a railing where the drop is over a metre)
		const Lm = new Geo();
		const wall = ( a, b, th = 0.5, opts = {} ) => {

			const L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), n = Math.max( 1, Math.ceil( L / 1.0 ) ), nx = ( b[ 1 ] - a[ 1 ] ) / L, nz = - ( b[ 0 ] - a[ 0 ] ) / L;
			const pt = t => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ];
			const side = ( p, s ) => this.level( p[ 0 ] + nx * s * 0.8, p[ 1 ] + nz * s * 0.8 );
			for ( let k = 0; k < n; k ++ ) {

				const p = pt( k / n ), q = pt( ( k + 1 ) / n );
				const hp = Math.max( side( p, 1 ), side( p, - 1 ) ), hq = Math.max( side( q, 1 ), side( q, - 1 ) );
				const lp = Math.min( side( p, 1 ), side( p, - 1 ) ), lq = Math.min( side( q, 1 ), side( q, - 1 ) );
				const tp = hp + ( opts.cap ?? 0.15 ), tq = hq + ( opts.cap ?? 0.15 );
				( opts.lime ? Lm : G ).strip( p, q, lp - 0.6, tp, lq - 0.6, tq, th, gr, opts.lime ? 2.5 : 2.0 );
				S.strip( p, q, lp - 0.6, tp, lq - 0.6, tq, th, gr );
				if ( ( hp - lp > 1.0 || hq - lq > 1.0 ) && opts.rail !== false ) {

					// glass balustrade with a steel handrail: solid for the car
					R.strip( p, q, tp, tp + 1.0, tq, tq + 1.0, 0.04, C( 0xb9c6cc ) );
					S.strip( p, q, tp, tp + 1.05, tq, tq + 1.05, 0.2, gr );
					R.strip( p, q, tp + 1.0, tp + 1.08, tq + 1.0, tq + 1.08, 0.08, STEEL );

				}

			}

		};
		const ring = ( Q, skip = [], lime = [] ) => { for ( let i = 0; i < Q.length; i ++ ) if ( ! skip.includes( i ) ) wall( Q[ i ], Q[ ( i + 1 ) % Q.length ], lime.includes( i ) ? 0.9 : 0.5, { lime: lime.includes( i ) } ); };
		// the terrace's edges (the stair's top edge is open)
		ring( TERRACE, [ 4 ] );
		// the stair well of the passage under the terrace, and the stair's sides
		wall( WELL[ 1 ], WELL[ 2 ] ); wall( WELL[ 0 ], WELL[ 1 ] );
		wall( STAIRS[ 0 ], STAIRS[ 5 ] ); wall( STAIRS[ 2 ], STAIRS[ 3 ] );
		wall( STAIRS2[ 0 ], STAIRS2[ 1 ], 0.4 ); wall( STAIRS2[ 3 ], STAIRS2[ 2 ], 0.4 ); // the Harjumägi stairs' sides
		// the trench: its far wall (with the inscription along its top), the square's side, the north end
		ring( TRENCH, [ 0 ], [ 4, 5, 6, 7 ] ); // (its north edge is the stair's side; the hill's side is the bastion's limestone face)
		this.add( G.build(), this.mats.granite ); this.add( Lm.build(), this.mats.lime );
		const rm = this.add( R.build(), new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.15, metalness: 0.2, emissive: 0x303a40, transparent: true, opacity: 0.35, depthWrite: false } ), false );
		rm.renderOrder = 2;

		// the stairs: 21 granite steps from the square up to the terrace
		const st = new Geo();
		for ( let k = 0; k < 21; k ++ ) {

			const t0 = k ? k / 21 : - 0.06, t1 = ( k + 1 ) / 21, y = SQ_Y + ( TER_Y - SQ_Y ) * ( k + 1 ) / 21;
			const A = ( t, s ) => [ ST_B[ 0 ] + ST_N[ 0 ] * ST_RUN * t + ST_D[ 0 ] * s, ST_B[ 1 ] + ST_N[ 1 ] * ST_RUN * t + ST_D[ 1 ] * s ];
			const s0 = - 0.4, s1 = 16.6;
			const a = A( t0, s0 ), b = A( t0, s1 ), c = A( t1, s1 ), d = A( t1, s0 ), yb = y - ( TER_Y - SQ_Y ) / 21;
			st.quad( [ a[ 0 ], y, a[ 1 ] ], [ d[ 0 ], y, d[ 1 ] ], [ c[ 0 ], y, c[ 1 ] ], [ b[ 0 ], y, b[ 1 ] ], C( 0xa4a6a8 ), [ [ 0, 0 ], [ 0, 0.5 ], [ 4, 0.5 ], [ 4, 0 ] ] );
			st.quad( [ a[ 0 ], yb - 0.02, a[ 1 ] ], [ a[ 0 ], y, a[ 1 ] ], [ b[ 0 ], y, b[ 1 ] ], [ b[ 0 ], yb - 0.02, b[ 1 ] ], C( 0x86888b ), [ [ 0, 0 ], [ 0, 0.1 ], [ 4, 0.1 ], [ 4, 0 ] ] );

		}
		// the Harjumägi stairs north of the terrace: a riser every ~15 cm on the flights, flat landings (ST2_P), the sides walled
		for ( let i = 0; i + 1 < ST2_P.length; i ++ ) {

			const [ xa, ya ] = ST2_P[ i ], [ xb, yb ] = ST2_P[ i + 1 ], d = ya - yb, n = d > 0.2 ? Math.max( 1, Math.round( d / 0.15 ) ) : 1, run = ( xb - xa ) / n;
			for ( let k = 0; k < n; k ++ ) {

				const x0 = xa + run * k, x1 = xa + run * ( k + 1 ), y = d > 0.2 ? ya - d * k / n : ya, y1 = d > 0.2 ? ya - d * ( k + 1 ) / n : yb;
				const [ n0, s0 ] = st2Z( x0 ), [ n1, s1 ] = st2Z( x1 );
				const xe = d > 0.2 ? x1 - 0.07 : x1, [ ne, se ] = st2Z( xe );
				st.quad( [ x0, y, s0 ], [ xe, d > 0.2 ? y : y1, se ], [ xe, d > 0.2 ? y : y1, ne ], [ x0, y, n0 ], C( 0xa4a6a8 ), [ [ 0, 0 ], [ 0, 0.5 ], [ 4, 0.5 ], [ 4, 0 ] ] );
				if ( d > 0.2 ) {

					// the step's nosing, a darker band so the flight reads from the top too
					st.quad( [ xe, y, se ], [ x1, y, s1 ], [ x1, y, n1 ], [ xe, y, ne ], C( 0x6a6c70 ), [ [ 0, 0 ], [ 0, 0.1 ], [ 4, 0.1 ], [ 4, 0 ] ] );

					// the riser on the tread's down side (both faces: it is seen from the square)
					const A = [ x1, y1 - 0.02, s1 ], B = [ x1, y, s1 ], Cq = [ x1, y, n1 ], D = [ x1, y1 - 0.02, n1 ];
					st.quad( A, B, Cq, D, C( 0x86888b ), [ [ 0, 0 ], [ 0, 0.1 ], [ 4, 0.1 ], [ 4, 0 ] ] );
					st.quad( D, Cq, B, A, C( 0x86888b ), [ [ 0, 0 ], [ 0, 0.1 ], [ 4, 0.1 ], [ 4, 0 ] ] );

				}

			}

		}
		this.add( st.build(), this.mats.vc, false );

		// floors: the stair well and the trench's ramp (dark asphalt following its slope, a yellow centre line)
		const fl = new Geo();
		for ( const Q of [ WELL, TRENCH ] ) for ( const [ A, B, Cc ] of tessellate( Q, 1.2 ) ) {

			const v = p => [ p[ 0 ], ownY( p[ 0 ], p[ 1 ] ) + 0.03, p[ 1 ] ];
			fl.tri( v( A ), v( Cc ), v( B ), Q === TRENCH ? C( 0xa39b86 ) : C( 0x34363a ) ); // (the court's floor is pale gravel)

		}
		this.add( fl.build(), this.mats.vc, false );

		// the passage's door in the stair well (Raidkivimuuseum, the bastion passages)
		const dw = new Geo();
		dw.box( 189.75, 293.6, WELL_Y, 0, 1, 2.4, 0.3, 2.6, C( 0x15171a ) );
		this.add( dw.build(), this.mats.vc, false );
		// steps down the stair well from the square (way 601136875)
		const ws = new Geo();
		for ( let k = 0; k < 20; k ++ ) { const x = 193.9 - k * 0.2, y = SQ_Y - ( k + 1 ) * ( SQ_Y - WELL_Y ) / 20; ws.box( x, 296.6, WELL_Y - 0.1, 1, 0, 0.2, 2.6, y - WELL_Y + 0.1, C( 0x55585b ) ); }
		this.add( ws.build(), this.mats.granite, false );

		// the inscription along the top of the trench's far wall, facing the square
		const ia = TRENCH[ 7 ], ib = TRENCH[ 6 ], yT = this.level( ia[ 0 ] - 1.5, ia[ 1 ] + 3 ) + 0.15;
		const L = Math.hypot( ib[ 0 ] - ia[ 0 ], ib[ 1 ] - ia[ 1 ] ), nx = ( ib[ 1 ] - ia[ 1 ] ) / L, nz = - ( ib[ 0 ] - ia[ 0 ] ) / L; // towards the trench (east)
		const ins = new THREE.Mesh( new THREE.PlaneGeometry( L - 0.6, ( L - 0.6 ) / 16 ), this.mats.inscr );
		ins.position.set( ( ia[ 0 ] + ib[ 0 ] ) / 2 + nx * 0.27, yT - 0.5, ( ia[ 1 ] + ib[ 1 ] ) / 2 + nz * 0.27 ); ins.rotation.y = Math.atan2( nx, nz );
		this.group.add( ins );

		// the low walls of the lawn and a few benches on the terrace
		const bn = new Geo();
		for ( const [ x, z ] of [ [ 166, 303 ], [ 166.8, 307.5 ] ] ) { bn.box( x, z, TER_Y, 0.2907, - 0.9568, 2.0, 0.55, 0.45, C( 0x6b4a2e ) ); S.box( x, z, TER_Y, 0.2907, - 0.9568, 2.0, 0.55, 0.45, D ); }
		this.add( bn.build(), this.mats.vc );

		// the five flags (OSM: Estonia's flag, lit)
		const f = buildFlags( FLAGPOLES.map( ( [ x, z ] ) => ( { x, z, y: TER_Y, code: 'ee', h: 11 } ) ) );
		if ( f ) this.group.add( f.group );
		for ( const [ x, z ] of FLAGPOLES ) S.box( x, z, TER_Y, 1, 0, 0.14, 0.14, 11, D );

	}

	// ---------- the Victory Column: glass shaft, the Cross of Liberty, the plinth ----------
	buildColumn() {

		const [ cx, cz ] = COLUMN, y0 = TER_Y, g = new Geo(), pl = new Geo(), md = new Geo(), S = this.solid;
		// the cross faces the square: its arms run along the terrace's edge (a, north - south), its faces look east and west (n)
		const ax = ST_D[ 0 ], az = ST_D[ 1 ], nx = - az, nz = ax;
		pl.box( cx, cz, y0 - 0.2, ax, az, 3.6, 3.6, 0.5, C( 0x9a9ca0 ) );
		this.add( pl.build(), this.mats.granite );
		const SH = 17.6, SW = 2.4, h0 = y0 + 0.3, h1 = h0 + SH, cy = h1 + 2.6, A = SW / 2;
		// the shaft: four faces of plates (texture coordinates in plates: 2 across, 18 up)
		const Pt = ( a, b, y ) => [ cx + ax * a + nx * b, y, cz + az * a + nz * b ];
		for ( const [ p, q ] of [ [ [ - A, - A ], [ A, - A ] ], [ [ A, - A ], [ A, A ] ], [ [ A, A ], [ - A, A ] ], [ [ - A, A ], [ - A, - A ] ] ] ) g.quad( Pt( p[ 0 ], p[ 1 ], h0 ), Pt( q[ 0 ], q[ 1 ], h0 ), Pt( q[ 0 ], q[ 1 ], h1 ), Pt( p[ 0 ], p[ 1 ], h1 ), WHITE, [ [ 0, 0 ], [ 1, 0 ], [ 1, 18 / 8 ], [ 0, 18 / 8 ] ] );
		// the cross: the upright from the shaft's top, the arms, square ends a little wider, the round medallion in the middle
		const T = 1.2, E = 1.55, span = 4.7, topY = y0 + 23.5;
		g.box( cx, cz, h1, ax, az, T, T, topY - h1 - 0.5, WHITE ); // the upright
		g.box( cx, cz, cy - T / 2, ax, az, span - 1.0, T, T, WHITE ); // the arms
		g.box( cx, cz, topY - 0.55, ax, az, E, E, 0.55, WHITE ); // the top end
		for ( const s of [ - 1, 1 ] ) g.box( cx + ax * s * ( span / 2 - 0.27 ), cz + az * s * ( span / 2 - 0.27 ), cy - E / 2, ax, az, 0.55, E, E, WHITE );
		g.box( cx, cz, h1 - 0.02, ax, az, SW + 0.25, SW + 0.25, 0.3, WHITE ); // the shaft's top band
		this.add( g.build(), this.mats.glassCol );
		// the medallion: a disc proud of both faces, a darker relief in it (the hand with the sword)
		const disc = ( r, d, col ) => {

			for ( const s of [ - 1, 1 ] ) for ( let i = 0; i < 24; i ++ ) {

				const a = i / 24 * Math.PI * 2, b = ( i + 1 ) / 24 * Math.PI * 2;
				const P = ( ang, rr, o ) => [ cx + nx * o + ax * Math.cos( ang ) * rr, cy + Math.sin( ang ) * rr, cz + nz * o + az * Math.cos( ang ) * rr ];
				if ( s > 0 ) md.tri( P( 0, 0, d ), P( b, r, d ), P( a, r, d ), col ); else md.tri( P( 0, 0, - d ), P( a, r, - d ), P( b, r, - d ), col );
				md.quad( P( a, r, s * d ), P( a, r, 0 ), P( b, r, 0 ), P( b, r, s * d ), col );

			}

		};
		disc( 1.05, 0.78, WHITE ); disc( 0.62, 0.81, C( 0xb7c2bf ) );
		this.add( md.build(), this.mats.glassCol );
		S.box( cx, cz, y0 - 0.2, ax, az, 3.6, 3.6, 24, C( 0 ) );

	}

	// ---------- Jaani kirik ----------
	buildChurch() {

		const W = this.world;
		let y0 = Infinity; for ( const [ x, z ] of OUT ) y0 = Math.min( y0, this.base( x, z ) ); y0 -= 0.15;
		const S = this.solid, hall = new Geo(), clere = new Geo(), tower = new Geo(), roof = new Geo(), trim = new Geo();
		const loc = ( x, z ) => [ ( x - 278.2 ) * CU[ 0 ] + ( z - 329.7 ) * CU[ 1 ], ( x - 278.2 ) * CV[ 0 ] + ( z - 329.7 ) * CV[ 1 ] ];
		const wld = ( u, v ) => [ 278.2 + CU[ 0 ] * u + CV[ 0 ] * v, 329.7 + CU[ 1 ] * u + CV[ 1 ] * v ];
		const ccw = Q => { let a = 0; for ( let i = 0; i < Q.length; i ++ ) { const p = Q[ i ], q = Q[ ( i + 1 ) % Q.length ]; a += p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; } return a; };
		// walls of an outline from ya to yb; texture: s along the wall / period, t from the bottom / height
		const walls = ( flat, ya, yb, geo, per, ht, solid = true, col = WHITE ) => {

			let Q = pairs( flat ); if ( ccw( Q ) > 0 ) Q = Q.slice().reverse();
			let s = 0;
			for ( let i = 0; i < Q.length; i ++ ) {

				const a = Q[ i ], b = Q[ ( i + 1 ) % Q.length ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
				geo.quad( [ a[ 0 ], ya, a[ 1 ] ], [ b[ 0 ], ya, b[ 1 ] ], [ b[ 0 ], yb, b[ 1 ] ], [ a[ 0 ], yb, a[ 1 ] ], col, [ [ s / per, ( ya - y0 ) / ht ], [ ( s + L ) / per, ( ya - y0 ) / ht ], [ ( s + L ) / per, ( yb - y0 ) / ht ], [ s / per, ( yb - y0 ) / ht ] ] );
				if ( solid ) S.quad( [ a[ 0 ], ya, a[ 1 ] ], [ b[ 0 ], ya, b[ 1 ] ], [ b[ 0 ], yb, b[ 1 ] ], [ a[ 0 ], yb, a[ 1 ] ], WHITE );
				s += L;

			}

		};
		const bbox = flat => { let u0 = 1e9, u1 = - 1e9, v0 = 1e9, v1 = - 1e9; for ( const [ x, z ] of pairs( flat ) ) { const [ u, v ] = loc( x, z ); u0 = Math.min( u0, u ); u1 = Math.max( u1, u ); v0 = Math.min( v0, v ); v1 = Math.max( v1, v ); } return { u0, u1, v0, v1 }; };
		// a gable roof over a rectangle in church coordinates, ridge along u (or v), eaves at ye, ridge at yr, overhang o
		const gable = ( b, ye, yr, alongV, o = 0.45, col = WHITE, gableCol = null ) => {

			const P = ( u, v, y ) => { const w = wld( u, v ); return [ w[ 0 ], y, w[ 1 ] ]; };
			if ( ! alongV ) {

				const vm = ( b.v0 + b.v1 ) / 2, u0 = b.u0 - o, u1 = b.u1 + o, v0 = b.v0 - o, v1 = b.v1 + o, dy = ( yr - ye ) * o / ( vm - b.v0 );
				roof.quad( P( u0, v0, ye - dy ), P( u1, v0, ye - dy ), P( u1, vm, yr ), P( u0, vm, yr ), col, [ [ 0, 0 ], [ ( u1 - u0 ) / 3, 0 ], [ ( u1 - u0 ) / 3, ( vm - v0 ) / 3 ], [ 0, ( vm - v0 ) / 3 ] ] );
				roof.quad( P( u1, v1, ye - dy ), P( u0, v1, ye - dy ), P( u0, vm, yr ), P( u1, vm, yr ), col, [ [ 0, 0 ], [ ( u1 - u0 ) / 3, 0 ], [ ( u1 - u0 ) / 3, ( v1 - vm ) / 3 ], [ 0, ( v1 - vm ) / 3 ] ] );
				if ( gableCol ) for ( const u of [ b.u0, b.u1 ] ) gableCol.tri( P( u, b.v0, ye ), P( u, vm, yr ), P( u, b.v1, ye ), WHITE, [ 0.02, 0.85, 0.1, 0.88, 0.2, 0.85 ] );
				S.quad( P( b.u0, b.v0, ye ), P( b.u1, b.v0, ye ), P( b.u1, vm, yr ), P( b.u0, vm, yr ), WHITE ); S.quad( P( b.u1, b.v1, ye ), P( b.u0, b.v1, ye ), P( b.u0, vm, yr ), P( b.u1, vm, yr ), WHITE );

			} else {

				const um = ( b.u0 + b.u1 ) / 2, u0 = b.u0 - o, u1 = b.u1 + o, v0 = b.v0 - o, v1 = b.v1 + o, dy = ( yr - ye ) * o / ( um - b.u0 );
				roof.quad( P( u0, v1, ye - dy ), P( u0, v0, ye - dy ), P( um, v0, yr ), P( um, v1, yr ), col, [ [ 0, 0 ], [ ( v1 - v0 ) / 3, 0 ], [ ( v1 - v0 ) / 3, ( um - u0 ) / 3 ], [ 0, ( um - u0 ) / 3 ] ] );
				roof.quad( P( u1, v0, ye - dy ), P( u1, v1, ye - dy ), P( um, v1, yr ), P( um, v0, yr ), col, [ [ 0, 0 ], [ ( v1 - v0 ) / 3, 0 ], [ ( v1 - v0 ) / 3, ( u1 - um ) / 3 ], [ 0, ( u1 - um ) / 3 ] ] );
				if ( gableCol ) for ( const v of [ b.v0, b.v1 ] ) gableCol.tri( P( b.u0, v, ye ), P( b.u1, v, ye ), P( um, v, yr ), WHITE, [ 0.02, 0.85, 0.2, 0.85, 0.1, 0.88 ] );

			}

		};
		const [ H, N, TR, AP, TW ] = CHURCH;
		// the hall: 12 m walls, a low roof with its ridge at 19.5
		walls( H[ 4 ], y0, y0 + 12, hall, 4.6, 12 );
		const bh = bbox( H[ 4 ] );
		gable( bh, y0 + 12, y0 + 19.5, false, 0.5, WHITE, hall );
		// the nave's clerestory over the aisle roofs: walls from under the hall's roof to 20 m, its own roof to 24 m
		const bn = bbox( N[ 4 ] ); bn.u0 = 2.6;
		const P = ( u, v, y ) => { const w = wld( u, v ); return [ w[ 0 ], y, w[ 1 ] ]; };
		for ( const v of [ bn.v0, bn.v1 ] ) {

			const yb = y0 + 12 + 7.5 * ( 1 - Math.abs( v - ( bh.v0 + bh.v1 ) / 2 ) / ( ( bh.v1 - bh.v0 ) / 2 ) ) - 0.3;
			const a = P( bn.u0, v, yb ), b = P( bn.u1, v, yb ), c = P( bn.u1, v, y0 + 20 ), d = P( bn.u0, v, y0 + 20 ), L = bn.u1 - bn.u0;
			clere.quad( a, b, c, d, WHITE, [ [ 0, 0 ], [ L / 4.6, 0 ], [ L / 4.6, 1 ], [ 0, 1 ] ] );

		}
		// its east end over the hall's roof
		{ const vm = ( bh.v0 + bh.v1 ) / 2, yb = v => y0 + 12 + 7.5 * ( 1 - Math.abs( v - vm ) / ( ( bh.v1 - bh.v0 ) / 2 ) ), u = bn.u1, pu = [ 0.02, 0.85 ];
			hall.tri( P( u, bn.v0, yb( bn.v0 ) ), P( u, vm, y0 + 19.5 ), P( u, bn.v0, y0 + 20 ), WHITE, [ ...pu, 0.1, 0.88, 0.2, 0.85 ] );
			hall.tri( P( u, vm, y0 + 19.5 ), P( u, bn.v1, y0 + 20 ), P( u, bn.v0, y0 + 20 ), WHITE, [ ...pu, 0.1, 0.88, 0.2, 0.85 ] );
			hall.tri( P( u, vm, y0 + 19.5 ), P( u, bn.v1, yb( bn.v1 ) ), P( u, bn.v1, y0 + 20 ), WHITE, [ ...pu, 0.1, 0.88, 0.2, 0.85 ] ); }
		gable( bn, y0 + 20, y0 + 24, false, 0.45, WHITE, hall );
		// the transept: walls to 9 m, its ridge across the church at 12 m
		walls( TR[ 4 ], y0, y0 + 9, hall, 4.6, 12 );
		gable( bbox( TR[ 4 ] ), y0 + 9, y0 + 12, true, 0.4, WHITE, hall );
		// the apse: walls to 12 m, a low pyramid
		walls( AP[ 4 ], y0, y0 + 12, hall, 4.6, 12 );
		{ const Q = pairs( AP[ 4 ] ), cx = Q.reduce( ( a, p ) => a + p[ 0 ], 0 ) / Q.length, cz = Q.reduce( ( a, p ) => a + p[ 1 ], 0 ) / Q.length; for ( let i = 0; i < Q.length; i ++ ) { const a = Q[ i ], b = Q[ ( i + 1 ) % Q.length ]; roof.tri( [ a[ 0 ], y0 + 12, a[ 1 ] ], [ b[ 0 ], y0 + 12, b[ 1 ] ], [ cx, y0 + 15, cz ], WHITE, [ 0, 0, 1, 0, 0.5, 1 ] ); } }
		// the tower: walls to 29.2 m (texture: one face 30 m), the spire, the corner pinnacles
		const tq = pairs( TW[ 4 ] );
		{ let Q = tq; if ( ccw( Q ) > 0 ) Q = Q.slice().reverse(); for ( let i = 0; i < Q.length; i ++ ) { const a = Q[ i ], b = Q[ ( i + 1 ) % Q.length ]; tower.quad( [ a[ 0 ], y0, a[ 1 ] ], [ b[ 0 ], y0, b[ 1 ] ], [ b[ 0 ], y0 + 29.2, b[ 1 ] ], [ a[ 0 ], y0 + 29.2, a[ 1 ] ], WHITE, [ [ 0, 0 ], [ 1, 0 ], [ 1, 29.2 / 30 ], [ 0, 29.2 / 30 ] ] ); S.quad( [ a[ 0 ], y0, a[ 1 ] ], [ b[ 0 ], y0, b[ 1 ] ], [ b[ 0 ], y0 + 29, b[ 1 ] ], [ a[ 0 ], y0 + 29, a[ 1 ] ], WHITE ); } }
		const tc = [ tq.reduce( ( a, p ) => a + p[ 0 ], 0 ) / 4, tq.reduce( ( a, p ) => a + p[ 1 ], 0 ) / 4 ];
		const sp = new Geo();
		// a white cornice slab, an octagonal drum, the tall dark spire with a small open lantern, the golden ball and cross
		trim.box( tc[ 0 ], tc[ 1 ], y0 + 29.2, CU[ 0 ], CU[ 1 ], 6.3, 7.4, 0.35, TRIM );
		const oct = ( y, h, r0, r1 ) => { for ( let i = 0; i < 8; i ++ ) { const a = ( i + 0.5 ) / 8 * Math.PI * 2 + Math.atan2( CU[ 1 ], CU[ 0 ] ), b = ( i + 1.5 ) / 8 * Math.PI * 2 + Math.atan2( CU[ 1 ], CU[ 0 ] ); sp.quad( [ tc[ 0 ] + Math.cos( a ) * r0, y, tc[ 1 ] + Math.sin( a ) * r0 ], [ tc[ 0 ] + Math.cos( a ) * r1, y + h, tc[ 1 ] + Math.sin( a ) * r1 ], [ tc[ 0 ] + Math.cos( b ) * r1, y + h, tc[ 1 ] + Math.sin( b ) * r1 ], [ tc[ 0 ] + Math.cos( b ) * r0, y, tc[ 1 ] + Math.sin( b ) * r0 ], SPIRE ); } };
		const yb = y0 + 29.55;
		oct( yb, 1.6, 2.6, 2.4 ); oct( yb + 1.6, 6.2, 2.4, 1.05 ); oct( yb + 7.8, 0.25, 1.25, 1.25 );
		for ( let i = 0; i < 8; i ++ ) { const a = i / 8 * Math.PI * 2; sp.box( tc[ 0 ] + Math.cos( a ) * 0.95, tc[ 1 ] + Math.sin( a ) * 0.95, yb + 8.05, 1, 0, 0.14, 0.14, 2.0, SPIRE ); }
		trim.cyl( tc[ 0 ], tc[ 1 ], yb + 8.05, 2.0, 0.55, 0.55, 8, C( 0x23262a ) );
		oct( yb + 10.05, 0.25, 1.25, 1.1 ); oct( yb + 10.3, 7.6, 1.1, 0.04 );
		trim.cyl( tc[ 0 ], tc[ 1 ], yb + 17.85, 0.35, 0.18, 0.18, 8, GOLD );
		trim.box( tc[ 0 ], tc[ 1 ], yb + 18.2, CU[ 0 ], CU[ 1 ], 0.08, 0.08, 1.4, GOLD ); trim.box( tc[ 0 ], tc[ 1 ], yb + 18.95, CU[ 0 ], CU[ 1 ], 0.08, 0.7, 0.08, GOLD );
		for ( const pq of PINNACLE ) { const Q = pairs( pq ), px = Q.reduce( ( a, p ) => a + p[ 0 ], 0 ) / 4, pz = Q.reduce( ( a, p ) => a + p[ 1 ], 0 ) / 4; trim.box( px, pz, y0 + 28.6, CU[ 0 ], CU[ 1 ], 1.0, 1.0, 1.3, TRIM ); sp.cyl( px, pz, y0 + 29.9, 3.4, 0.5, 0.02, 4, SPIRE ); }
		// the buttresses: white pilasters with a little cap
		for ( const bq of BUTTRESS ) { walls( bq, y0, y0 + 11.3, trim, 1, 12, false, TRIM ); const Q = pairs( bq ), px = Q.reduce( ( a, p ) => a + p[ 0 ], 0 ) / 4, pz = Q.reduce( ( a, p ) => a + p[ 1 ], 0 ) / 4; trim.cyl( px, pz, y0 + 11.3, 0.7, 1.15, 0.05, 4, TRIM ); }
		// the west door: a white portal with a pointed gable, the dark double door
		{ const w = wld( - 2.75, 0 ), d = new Geo(); trim.box( w[ 0 ], w[ 1 ], y0, CV[ 0 ], CV[ 1 ], 3.4, 0.35, 4.6, TRIM ); d.box( w[ 0 ] - CU[ 0 ] * 0.06, w[ 1 ] - CU[ 1 ] * 0.06, y0, CV[ 0 ], CV[ 1 ], 1.9, 0.3, 3.4, C( 0x5a3a26 ) );
			const g0 = wld( - 2.8, - 1.9 ), g1 = wld( - 2.8, 1.9 ); trim.tri( [ g0[ 0 ], y0 + 4.6, g0[ 1 ] ], [ g1[ 0 ], y0 + 4.6, g1[ 1 ] ], [ w[ 0 ] - CU[ 0 ] * 0.1, y0 + 6.0, w[ 1 ] - CU[ 1 ] * 0.1 ], TRIM ); this.add( d.build(), this.mats.vc ); }
		this.add( hall.build(), this.mats.hall ); this.add( clere.build(), this.mats.clere ); this.add( tower.build(), this.mats.tower );
		this.add( roof.build(), this.mats.roof ); this.add( trim.build(), this.mats.vc ); this.add( sp.build(), this.mats.metal );

	}

	// ---------- the sunken end's walls, the bus stop's glass canopy along the street, the glass roof over the car park across it ----------
	buildHall() {

		const G = new Geo(), g = new Geo(), f = new Geo(), S = this.solid, STONE = C( 0xb9b6ad ), COPE = C( 0xd3c6ab );
		const [ s0, s1 ] = HALL_S, [ t0, t1 ] = STOP_S, L = Math.hypot( s1[ 0 ] - s0[ 0 ], s1[ 1 ] - s0[ 1 ] ), ux = ( s1[ 0 ] - s0[ 0 ] ) / L, uz = ( s1[ 1 ] - s0[ 1 ] ) / L;
		const mix = ( a, b, t ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ];
		// a wall from the floor to the level beside it; a glass railing on top where the drop is over 0.8 m
		const wall = ( a, b, ox, oz, rail ) => {

			const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), n = Math.ceil( l / 2 );
			for ( let k = 0; k < n; k ++ ) {

				const p = mix( a, b, k / n ), q = mix( a, b, ( k + 1 ) / n ), top = v => this.base( v[ 0 ] + ox, v[ 1 ] + oz ) + 0.12, low = v => ( pitY( v[ 0 ] - ox * 0.6, Math.min( v[ 1 ] - oz * 0.6, PIT_S( v[ 0 ] ) ) ) ?? 17 );
				const tp = top( p ), tq = top( q ), lp = low( p ), lq = low( q );
				if ( Math.max( tp - lp, tq - lq ) < 0.3 ) continue;
				G.strip( p, q, lp - 0.6, tp, lq - 0.6, tq, 0.4, STONE, 2 ); S.strip( p, q, lp - 0.6, tp + ( rail ? 1 : 0 ), lq - 0.6, tq + ( rail ? 1 : 0 ), 0.4, WHITE );
				if ( ! rail || Math.max( tp - lp, tq - lq ) < 0.8 ) continue;
				g.quad( [ p[ 0 ], tp, p[ 1 ] ], [ q[ 0 ], tq, q[ 1 ] ], [ q[ 0 ], tq + 1, q[ 1 ] ], [ p[ 0 ], tp + 1, p[ 1 ] ], WHITE ); f.strip( p, q, tp + 1, tp + 1.05, tq + 1, tq + 1.05, 0.06, STEEL );

			}

		};
		for ( let x = PIT_X[ 0 ]; x < PIT_X[ 1 ] - 0.1; x += 1.16 ) { // the stop's paving

			const e = Math.min( PIT_X[ 1 ], x + 1.16 ), v = ( a, z ) => [ a, stopY( a, z - 0.01 ) + 0.01, z ], c = C( 0xa7a39a ).multiplyScalar( 0.94 + 0.12 * ( ( Math.round( x / 1.16 ) * 7 ) % 5 ) / 4 );
			G.quad( v( x, PIT_S( x ) + 0.12 ), v( x, STOP_EDGE( x ) ), v( e, STOP_EDGE( e ) ), v( e, PIT_S( e ) + 0.12 ), c );

		}
		wall( [ PIT_X[ 0 ], PIT_Z0 ], [ PIT_X[ 0 ], s0[ 1 ] ], - 1.2, 0, true ); wall( [ PIT_X[ 1 ], s1[ 1 ] ], [ PIT_X[ 1 ], PIT_Z0 ], 1.2, 0, true ); wall( s1, s0, 0, 1.2, false );
		// the canopy: glass on a light steel frame, 2.6 m over the pavement, from the drop's edge to the kerb side; a glass wall along the drop
		const cy = p => this.base( p[ 0 ], p[ 1 ] + 1.2 ) + 2.62, a0 = [ s0[ 0 ], cy( s0 ), s0[ 1 ] ], a1 = [ s1[ 0 ], cy( s1 ), s1[ 1 ] ], b0 = [ t0[ 0 ], cy( s0 ) + 0.28, t0[ 1 ] ], b1 = [ t1[ 0 ], cy( s1 ) + 0.28, t1[ 1 ] ];
		g.quad( a0, b0, b1, a1, WHITE );
		g.quad( [ s0[ 0 ], a0[ 1 ] - 2.5, s0[ 1 ] ], [ s1[ 0 ], a1[ 1 ] - 2.5, s1[ 1 ] ], a1, a0, WHITE );
		const n = Math.round( L / 1.5 );
		for ( let k = 0; k <= n; k ++ ) {

			const t = k / n, p = mix( s0, s1, t ), q = mix( t0, t1, t ), y = a0[ 1 ] + ( a1[ 1 ] - a0[ 1 ] ) * t;
			f.strip( p, q, y - 0.02, y + ( k % 3 ? 0.05 : - 0.16 ) + 0.02, y + 0.26, y + ( k % 3 ? 0.33 : 0.12 ) + 0.02, k % 3 ? 0.05 : 0.09, STEEL );
			if ( k % 3 === 0 ) { f.box( p[ 0 ], p[ 1 ], y - 2.72, ux, uz, 0.12, 0.12, 2.72, STEEL ); S.box( p[ 0 ], p[ 1 ], y - 2.72, ux, uz, 0.2, 0.2, 2.72, WHITE ); }

		}
		for ( const [ p, q, y0, y1 ] of [ [ s0, s1, a0[ 1 ], a1[ 1 ] ], [ t0, t1, b0[ 1 ], b1[ 1 ] ] ] ) f.strip( p, q, y0 - 0.06, y0 + 0.06, y1 - 0.06, y1 + 0.06, 0.1, STEEL );
		f.strip( s0, s1, a0[ 1 ] - 1.62, a0[ 1 ] - 1.56, a1[ 1 ] - 1.62, a1[ 1 ] - 1.56, 0.07, STEEL );
		S.strip( s0, s1, a0[ 1 ] - 3, a0[ 1 ], a1[ 1 ] - 3, a1[ 1 ], 0.15, WHITE );
		// benches along the glass, the stop's name on the kerb side of the roof
		for ( const t of [ 0.1, 0.26, 0.42, 0.58, 0.74, 0.9 ] ) { const p = mix( s0, s1, t ), x = p[ 0 ] - uz * 0.75, z = p[ 1 ] + ux * 0.75, yb = this.base( x, z ); f.box( x, z, yb + 0.42, ux, uz, 3.0, 0.45, 0.06, C( 0x7b5a3a ) ); for ( const e of [ - 1.2, 1.2 ] ) f.box( x + ux * e, z + uz * e, yb, ux, uz, 0.08, 0.4, 0.42, STEEL ); }
		const fa = new THREE.Mesh( new THREE.PlaneGeometry( 16, 0.25 ), this.mats.stop ), mid = mix( t0, t1, 0.5 );
		fa.position.set( mid[ 0 ] - uz * 0.07, ( b0[ 1 ] + b1[ 1 ] ) / 2 - 0.02, mid[ 1 ] + ux * 0.07 ); fa.rotation.y = - Math.atan2( uz, ux ); this.group.add( fa );
		// across the street: the car park's glass roof, a long triangle with a limestone rim 1 m over the pavement (orthophoto, lidar 19.4 .. 19.8)
		const T = [ [ 206, 403.6 ], [ 252.8, 409.7 ], [ 252.8, 411.4 ], [ 206, 419.9 ] ], y = p => 19.75 - ( p[ 0 ] - 206 ) * 0.0095, I = [ [ 207.2, 405 ], [ 249.4, 410.5 ], [ 249.4, 410.7 ], [ 207.2, 418.4 ] ];
		for ( let k = 0; k < 4; k ++ ) {

			const p = T[ k ], q = T[ ( k + 1 ) % 4 ], i = I[ k ], j = I[ ( k + 1 ) % 4 ];
			G.quad( [ p[ 0 ], 17, p[ 1 ] ], [ q[ 0 ], 17, q[ 1 ] ], [ q[ 0 ], y( q ), q[ 1 ] ], [ p[ 0 ], y( p ), p[ 1 ] ], STONE ); G.quad( [ p[ 0 ], y( p ), p[ 1 ] ], [ i[ 0 ], y( i ), i[ 1 ] ], [ j[ 0 ], y( j ), j[ 1 ] ], [ q[ 0 ], y( q ), q[ 1 ] ], COPE );
			S.strip( p, q, 17, y( p ) + 0.3, 17, y( q ) + 0.3, 0.3, WHITE );

		}
		const yg = p => y( p ) - 0.06, at = p => [ p[ 0 ], yg( p ), p[ 1 ] ]; G.quad( ...I.map( p => [ p[ 0 ], y( p ) - 0.5, p[ 1 ] ] ), C( 0x2b3337 ) ); g.quad( at( I[ 0 ] ), at( I[ 3 ] ), at( I[ 2 ] ), at( I[ 1 ] ), WHITE );
		S.quad( at( T[ 0 ] ), at( T[ 3 ] ), at( T[ 2 ] ), at( T[ 1 ] ), WHITE );
		const zn = x => 405 + ( x - 207.2 ) * 0.1303, zs = x => 418.4 - ( x - 207.2 ) * 0.1825;
		for ( let x = 209; x < 248; x += 3.3 ) f.strip( [ x, zn( x ) ], [ x, zs( x ) ], yg( [ x ] ) - 0.02, yg( [ x ] ) + 0.06, yg( [ x ] ) - 0.02, yg( [ x ] ) + 0.06, 0.14, PALE );
		for ( let z = 406.5; z < 418; z += 1.7 ) { const xb = Math.min( 249.2, z < 410.6 ? 207.2 + ( z - 405 ) / 0.1303 : 207.2 + ( 418.4 - z ) / 0.1825 ); if ( xb > 209 ) f.strip( [ 207.2, z ], [ xb, z ], yg( [ 207.2 ] ) - 0.02, yg( [ 207.2 ] ) + 0.06, yg( [ xb ] ) - 0.02, yg( [ xb ] ) + 0.06, 0.1, PALE ); }
		this.add( G.build(), this.mats.vc ); this.add( f.build(), this.mats.metal );
		this.add( g.build(), this.mats.pane, false ).renderOrder = 1;

	}

	// ---------- the light masts along the east edge: 18 m, an arm out over the square ----------
	buildMasts() {

		const g = new Geo(), S = this.solid, col = C( 0xdfe1e0 );
		for ( const [ x, z ] of MASTS ) {

			const y = this.base( x, z );
			g.box( x, z, y, 1, 0, 0.42, 0.42, 18, col ); S.box( x, z, y, 1, 0, 0.5, 0.5, 18, col );
			g.box( x - 4.4, z, y + 17.6, 1, 0, 9.2, 0.26, 0.32, col ); // the arm, west over the square
			g.box( x - 8.8, z, y + 16.6, 1, 0, 0.26, 0.26, 1.0, col );
			g.box( x - 8.8, z, y + 16.35, 1, 0, 0.9, 0.5, 0.25, C( 0x4b5056 ) ); // the luminaire
			g.box( x, z, y, 1, 0, 0.7, 0.7, 0.6, C( 0x8e9093 ) ); // its foot

		}
		this.add( g.build(), this.mats.vc );

	}

	// ---------- trees in boxes, benches ----------
	buildFurniture() {

		const g = new Geo(), S = this.solid, BOX = C( 0x5a4634 ), EARTH = C( 0x3a2f26 ), TRUNK = C( 0x4f3f30 ), WOOD = C( 0x8a6642 ), LEG = C( 0x3a3d40 );
		for ( const [ x, z ] of PLANTERS ) {

			const y = this.level( x, z );
			g.box( x, z, y, 1, 0, 1.7, 1.7, 1.0, BOX ); g.box( x, z, y + 0.94, 1, 0, 1.5, 1.5, 0.08, EARTH ); S.box( x, z, y, 1, 0, 1.7, 1.7, 1.0, BOX );
			g.cyl( x, z, y + 1.0, 2.2, 0.09, 0.06, 6, TRUNK );
			// a young lime: three lumps of leaves, lighter on top
			for ( const [ dy, r0, r1, h, col ] of [ [ 2.6, 0.7, 1.35, 0.9, 0x3f6e2c ], [ 3.5, 1.35, 1.15, 0.9, 0x4c8134 ], [ 4.4, 1.15, 0.25, 0.9, 0x5c943c ] ] ) g.cyl( x, z, y + dy, h, r0, r1, 9, C( col ) );

		}
		for ( const [ x, z, a ] of BENCHES ) {

			const y = this.level( x, z ), ux = Math.sin( a ), uz = Math.cos( a );
			g.box( x, z, y + 0.4, ux, uz, 2.4, 0.5, 0.07, WOOD ); for ( const e of [ - 0.95, 0.95 ] ) g.box( x + ux * e, z + uz * e, y, ux, uz, 0.07, 0.44, 0.4, LEG );
			S.box( x, z, y, ux, uz, 2.4, 0.5, 0.47, WOOD );

		}
		this.add( g.build(), this.mats.vc );

	}

	// ---------- the Ingeri bastion's face along the car park at the foot of Harjumägi ----------
	buildBastion() {

		const g = new Geo(), S = this.solid, W = C( 0xffffff );
		for ( let k = 0; k + 1 < BASTION.length; k ++ ) {

			const a = BASTION[ k ], b = BASTION[ k + 1 ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), n = Math.max( 1, Math.round( L / 2 ) ), ux = ( b[ 0 ] - a[ 0 ] ) / L, uz = ( b[ 1 ] - a[ 1 ] ) / L;
			const at = t => { const x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, z = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, lo = Math.min( this.level( x - uz * 1.5, z + ux * 1.5 ), this.level( x + uz * 1.5, z - ux * 1.5 ) ), hi = Math.max( this.level( x - uz * 2.5, z + ux * 2.5 ), this.level( x + uz * 2.5, z - ux * 2.5 ) ); return [ [ x, z ], lo - 0.5, Math.min( lo + 8, Math.max( a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, hi + 0.4 ) ) ]; };
			for ( let q = 0; q < n; q ++ ) { const [ p0, l0, t0 ] = at( q / n ), [ p1, l1, t1 ] = at( ( q + 1 ) / n ); g.strip( p0, p1, l0, t0, l1, t1, 1.1, W, 2.5 ); S.strip( p0, p1, l0, t0, l1, t1, 1.1, W ); }

		}
		this.add( g.build(), this.mats.lime );

	}

	// ---------- the flags on the front of Vabaduse väljak 10 ----------
	buildBanner() {

		const [ a, b ] = VV10, L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), ux = ( b[ 0 ] - a[ 0 ] ) / L, uz = ( b[ 1 ] - a[ 1 ] ) / L;
		const nx = - uz, nz = ux; // out of the building (towards the square, +z)
		const off = 0.7, s = BANNER.from + BANNER.w / 2, y = this.base( a[ 0 ] + ux * s + nx * 3, a[ 1 ] + uz * s + nz * 3 ) + BANNER.y0 + BANNER.h / 2;
		const geo = new THREE.PlaneGeometry( BANNER.w, BANNER.h, 40, 8 ), p = geo.attributes.position;
		for ( let k = 0; k < p.count; k ++ ) p.setZ( k, Math.sin( p.getX( k ) * 0.9 ) * 0.06 + Math.sin( p.getX( k ) * 2.3 + 1 ) * 0.03 ); // the cloth is not quite flat
		geo.computeVertexNormals();
		const m = new THREE.Mesh( geo, this.mats.banner );
		m.position.set( a[ 0 ] + ux * s + nx * off, y, a[ 1 ] + uz * s + nz * off );
		m.rotation.y = Math.atan2( nx, nz );
		m.castShadow = true; m.receiveShadow = true;
		this.group.add( m );
		// the cables it hangs from: a steel tube along the top
		const t = new Geo();
		t.box( m.position.x, m.position.z, y + BANNER.h / 2, ux, uz, BANNER.w + 0.6, 0.08, 0.08, STEEL );
		this.add( t.build(), this.mats.metal, false );

	}

	// ---------- Harju tänav from the square: setts, granite bollards, the ruin garden's low walls ----------
	buildHarju() {

		const g = new Geo(), S = this.solid;
		const P = [], U = [], I = [];
		// the axis a metre at a time, the strip's edges square to it (mitred at the bends), on what the map draws there
		const A = []; for ( let k = 0; k < HJ.length - 1; k ++ ) { const a = HJ[ k ], c = HJ[ k + 1 ], L = Math.hypot( c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ] ), n = Math.ceil( L ); for ( let q = k ? 1 : 0; q <= n; q ++ ) A.push( [ a[ 0 ] + ( c[ 0 ] - a[ 0 ] ) * q / n, a[ 1 ] + ( c[ 1 ] - a[ 1 ] ) * q / n ] ); }
		for ( let i = 0; i < A.length; i ++ ) {

			const p = A[ Math.max( 0, i - 2 ) ], q = A[ Math.min( A.length - 1, i + 2 ) ], L = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), ux = ( q[ 0 ] - p[ 0 ] ) / L, uz = ( q[ 1 ] - p[ 1 ] ) / L, hw = HARJU_W( A[ i ][ 1 ] );
			for ( const w of [ - hw, hw ] ) { const x = A[ i ][ 0 ] - uz * w, z = A[ i ][ 1 ] + ux * w; P.push( x, Math.max( this.base( x, z ), this.world.height( x, z ) + 0.03 ) + 0.04, z ); U.push( x / 2.5, z / 2.5 ); }
			if ( i ) { const b = ( i - 1 ) * 2; I.push( b, b + 2, b + 3, b, b + 3, b + 1 ); }

		}
		const sg = new THREE.BufferGeometry(); sg.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); sg.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) ); sg.setIndex( I ); sg.computeVertexNormals();
		this.add( sg, this.mats.sett, false );
		// no bollards across the mouth: Harju is driven in the game (Kaardipatrull mxme0xkb)
		// the ruin garden's walls (the houses bombed in March 1944): limestone, knee to waist high
		for ( const R of RUINS ) { const Q = pairs( R ); for ( let i = 0; i < Q.length - 1; i ++ ) {

			// (a retaining wall: from under the lower side to knee height over the higher one)
			const a = Q[ i ], c = Q[ i + 1 ], L = Math.hypot( c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ] ) || 1, nx = ( c[ 1 ] - a[ 1 ] ) / L, nz = - ( c[ 0 ] - a[ 0 ] ) / L;
			if ( onHarju( ( a[ 0 ] + c[ 0 ] ) / 2, ( a[ 1 ] + c[ 1 ] ) / 2 ) ) continue;
			const lv = p => { const u = this.base( p[ 0 ] + nx, p[ 1 ] + nz ), d = this.base( p[ 0 ] - nx, p[ 1 ] - nz ); return [ Math.min( u, d ) - 0.3, Math.max( u, d ) + 0.75 ]; }, [ la, ta ] = lv( a ), [ lc, tc ] = lv( c );
			g.strip( a, c, la, ta, lc, tc, 0.55, WHITE, 2.5 ); S.strip( a, c, la, ta, lc, tc, 0.55, WHITE );

		} }
		// lanterns along the park's side of Harju tänav (guess: a post every 24 m; the Old Town's black lantern on a 4 m post)
		const lp = new Geo(), BLK = C( 0x1c1e20 ), GLS = C( 0xf3e7c0 );
		for ( let i = 8; i < A.length; i += 24 ) {

			if ( A[ i ][ 1 ] < 40 ) break; // (Kullassepa's lanterns hang on the houses)
			const p = A[ Math.max( 0, i - 2 ) ], q = A[ Math.min( A.length - 1, i + 2 ) ], L = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), x = A[ i ][ 0 ] + ( q[ 1 ] - p[ 1 ] ) / L * 4.4, z = A[ i ][ 1 ] - ( q[ 0 ] - p[ 0 ] ) / L * 4.4, y = this.base( x, z );
			lp.cyl( x, z, y, 0.5, 0.11, 0.07, 8, BLK ); lp.cyl( x, z, y + 0.5, 3.3, 0.055, 0.045, 8, BLK ); lp.cyl( x, z, y + 3.8, 0.12, 0.05, 0.2, 6, BLK ); lp.cyl( x, z, y + 3.92, 0.5, 0.2, 0.26, 6, GLS ); lp.cyl( x, z, y + 4.42, 0.22, 0.3, 0.03, 6, BLK );
			S.box( x, z, y, 1, 0, 0.2, 0.2, 4.4, WHITE );

		}
		this.add( lp.build(), this.mats.vc );
		this.add( g.build(), this.mats.lime );

	}

}
