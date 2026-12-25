// vabaduse.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import { rampY, parkClear, rampOver } from './vabaduse-park-rules.js';

export const OUTLINE = [ 331.8, 344.4, 333.1, 338.5, 329.7, 334.9, 327.4, 334.4, 328.8, 327.9, 330.4, 328.2, 330.8, 326.4, 329.2, 326.1, 329.5, 324.6, 327.7, 324.2, 327.4, 325.7, 320.6, 324.2, 320.9, 322.5, 319.0, 322.1, 318.7, 323.7, 312.4, 322.4, 314.1, 314.4, 303.9, 312.2, 302.1, 320.1, 294.5, 318.4, 294.9, 316.8, 293.0, 316.4, 292.6, 317.9, 285.7, 316.4, 286.1, 314.9, 284.3, 314.5, 284.0, 316.0, 282.8, 315.8, 282.4, 317.6, 283.6, 317.9, 282.0, 324.9, 276.0, 323.6, 274.9, 328.5, 273.6, 334.0, 279.7, 335.4, 278.6, 340.5, 277.2, 340.2, 276.7, 342.3, 278.1, 342.6, 277.8, 344.0, 279.6, 344.3, 279.9, 342.9, 287.2, 344.5, 286.8, 346.0, 288.7, 346.5, 289.1, 344.9, 296.2, 346.5, 294.5, 354.1, 305.0, 356.5, 306.7, 348.8, 313.1, 350.3, 312.8, 351.7, 314.7, 352.1, 315.0, 350.7, 321.7, 352.1, 321.4, 353.6, 323.2, 354.0, 323.5, 352.6, 325.0, 352.9, 325.4, 351.1, 323.9, 350.8, 325.0, 345.8, 327.9, 346.4 ];
// the square (way 8075399, pedestrian area, setts and granite)
export const SQUARE = [ 194.4, 285.3, 194.4, 283.0, 194.0, 280.4, 199.6, 280.3, 201.8, 280.3, 209.8, 279.1, 252.5, 276.9, 264.4, 276.0, 264.9, 279.7, 264.9, 281.5, 264.8, 299.9, 264.8, 301.5, 265.5, 321.9, 265.3, 333.1, 265.2, 341.4, 265.2, 347.4, 265.4, 352.0, 265.6, 381.3, 265.7, 391.9, 259.3, 391.7, 252.5, 391.6, 206.1, 385.9, 201.6, 382.9, 195.5, 382.6, 195.4, 374.2, 195.4, 372.9, 195.4, 371.7, 195.3, 369.7, 195.3, 368.3, 183.8, 374.1, 178.1, 362.7, 177.3, 361.1, 168.0, 342.2, 193.7, 327.8, 193.7, 319.3, 193.7, 317.0, 189.4, 315.6, 191.7, 307.8, 194.2, 299.8, 194.2, 289.6, 194.2, 288.9, 194.3, 286.9 ];
// Harju tänav from the square into the Old Town (way 60100466) and the ruin garden's walls (516115270, 516115272)
// (23 Dec 2026: all of it to Raekoja plats: Harju 60100466 + 830713101, then Kullassepa 8075184, OSM `pedestrian`, setts)
export const HARJU = [ 201.8, 280.3, 202.9, 228.6, 203.6, 222.9, 204.7, 214.3, 206.0, 203.6, 206.9, 190.7, 208.7, 175.2, 210.8, 161.4, 214.6, 146.7, 218.0, 135.1, 232.8, 100.5, 242.3, 80.1, 259.3, 38.7, 259.2, 22.7, 261.8, - 3.4, 266.4, - 29.6 ];
export const HARJU_W = z => z < 36 ? 2.5 : 3.6; // half width of the setts: Kullassepa is a lane between houses
// the Ingeri bastion's face west of the court, along the car park at its foot (OSM city_wall 48719924; top off the 1 m lidar: 22.3 to x 145, the hill's trees hide it further on: guess)
export const BASTION = [ [ 168.0, 342.2, 22.3 ], [ 165.4, 337.4, 22.3 ], [ 145.2, 350.5, 22.6 ] ]; // (west of x 147 the face is 8..10 m high and src/harjumagi.js lays it from the lidar)
export const bastionWallGone = ( x, z ) => { for ( let k = 1; k + 1 < BASTION.length; k ++ ) { const a = BASTION[ k ], c = BASTION[ k + 1 ], dx = c[ 0 ] - a[ 0 ], dz = c[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz ) ) ); if ( Math.hypot( x - a[ 0 ] - dx * t, z - a[ 1 ] - dz * t ) < 5 ) return true; } return false; };
export const TER_Y = 21.35, SQ_Y = 18.4, WELL_Y = 14.5, P2_Y = 21.9;
export const TERRACE = [ [ 161.4, 310.3 ], [ 167.4, 289.2 ], [ 189.6, 288.9 ], [ 189.6, 298.4 ], [ 187.5, 297.8 ], [ 182.8, 313.6 ], [ 178.9, 312.4 ], [ 178.2, 315.0 ], [ 173.0, 313.6 ], [ 171.3, 313.1 ] ];
export const STAIRS = [ [ 194.2, 299.8 ], [ 191.7, 307.8 ], [ 189.4, 315.6 ], [ 182.8, 313.6 ], [ 185.1, 305.7 ], [ 187.5, 297.8 ] ];
// the stairs from Komandandi tee's end on Harjumägi down to the square, north of the terrace (OSM footway along z 283..285; the
// 2023 orthophoto: 26.8 x 4.8 m, three flights with landings at the lamp posts; 1 m lidar under the trees, Kaardipatrull mxmdzir1).
// The map had a 2.4 m path on the sloping ground there. ST2_P: the profile along x (the bottom joins the square's cover, set in hook())
export const STAIRS2 = [ [ 166.0, 280.8 ], [ 194.4, 280.6 ], [ 194.4, 285.4 ], [ 166.0, 285.6 ] ];
// the sliver between the stairs' south side and the court's north wall: at the stairs' level (nothing laid it: the sea showed through; Martin, 25 Dec 2026)
export const WEDGE = [ [ 182.8, 313.6 ], [ 189.4, 315.6 ], [ 181.8, 315.2 ] ];
export const ST2_P = [ [ 166.0, 24.3 ], [ 167.6, 24.3 ], [ 175.6, 22.1 ], [ 179.6, 22.05 ], [ 181.8, 21.05 ], [ 185.6, 20.95 ], [ 187.2, 20.25 ], [ 189.2, 20.2 ], [ 194.4, 18.1 ] ];
export const st2Y = x => { const P = ST2_P; if ( x <= P[ 0 ][ 0 ] ) return P[ 0 ][ 1 ]; for ( let k = 0; k + 1 < P.length; k ++ ) if ( x <= P[ k + 1 ][ 0 ] ) return P[ k ][ 1 ] + ( P[ k + 1 ][ 1 ] - P[ k ][ 1 ] ) * ( x - P[ k ][ 0 ] ) / ( P[ k + 1 ][ 0 ] - P[ k ][ 0 ] ); return P[ P.length - 1 ][ 1 ]; };
export const WELL = [ [ 189.6, 288.9 ], [ 194.2, 288.9 ], [ 194.2, 299.8 ], [ 189.6, 298.4 ] ];
export const TRENCH = [ [ 181.8, 315.2 ], [ 189.4, 315.6 ], [ 193.7, 317.0 ], [ 193.7, 327.8 ], [ 168.0, 342.2 ], [ 165.6, 339.6 ], [ 179.6, 328.8 ], [ 180.6, 321.0 ] ];
export const LAWN = [ [ 171.3, 313.1 ], [ 173.0, 313.6 ], [ 178.2, 315.0 ], [ 178.9, 312.4 ], [ 182.8, 313.6 ], [ 181.8, 315.2 ], [ 180.6, 321.0 ], [ 179.6, 328.8 ], [ 165.6, 339.6 ], [ 159.0, 332.0 ], [ 158.0, 318.0 ] ];
// stairs: bottom edge on the square, top edge on the terrace; 21 steps (OSM)
export const ST_B = [ 194.2, 299.8 ], ST_N = [ - 0.9568, - 0.2907 ], ST_RUN = 6.99, ST_D = [ - 0.2907, 0.9568 ];
// the open court in front of the Ingeri bastion's face (lidar: gravel at 14.8 under the terrace, the slot along the wall falls to 13.2 at its south-west end).
// It was built as the car park's ramp until 23 Dec 2026; the car park's way in is in Kaarli pst (src/vabaduse-park.js)
export const RA = [ 167.4, 340.4 ], RB = [ 183.6, 322.6 ], RA_Y = 13.3, RB_Y = 14.8;
// the sunken south end of the square, open to the sky (Martin, 23 Dec 2026: "katki ja valesti tehtud"; it used to be one big glass hall). Read off the 1 m
// lidar (median of 5 m, 588542 dsm) and the 2023 orthophoto: broad steps fan down from the square to 13.6 m, 4.7 m under the street; walls on three
// sides; the bus stop is a 46 m glass canopy along the pavement (OSM shelter 1091322874) with a glass wall towards the drop.
export const PIT_X = [ 206.4, 252.8 ], PIT_Z0 = 346, PIT_S = x => 385.9 + ( x - 206.1 ) * 0.1229;
export const PIT_H = [ // x 208, 212 .. 252; z 344, 348 .. 380 (metres; NaN-free, the masts' cells filled by hand)
	[ 18.1, 17.9, 17.8, 17.8, 17.7, 17.7, 17.6, 17.5, 17.4, 17.4, 17.4, 17.3 ], [ 18.1, 17.9, 17.8, 17.8, 17.7, 17.6, 17.6, 17.5, 17.4, 17.3, 17.3, 17.2 ],
	[ 18.0, 17.9, 17.8, 17.7, 17.7, 17.6, 17.5, 17.2, 16.9, 16.9, 16.9, 16.9 ], [ 17.9, 17.9, 17.8, 17.7, 17.6, 17.2, 16.9, 16.5, 16.4, 16.4, 16.4, 16.4 ],
	[ 18.0, 17.9, 17.7, 17.3, 16.9, 16.5, 16.2, 16.0, 16.0, 15.9, 15.9, 15.8 ], [ 17.8, 17.3, 16.9, 16.5, 16.1, 15.8, 15.7, 15.6, 15.5, 15.4, 15.3, 15.2 ],
	[ 17.2, 16.5, 16.1, 15.8, 15.4, 15.2, 15.1, 15.1, 15.0, 14.9, 14.7, 14.6 ], [ 16.2, 15.8, 15.4, 15.0, 14.8, 14.7, 14.5, 14.5, 14.3, 14.3, 14.2, 14.1 ],
	[ 15.4, 15.0, 14.6, 14.3, 14.2, 14.2, 14.1, 14.0, 13.8, 13.8, 13.8, 13.7 ], [ 14.6, 14.2, 13.9, 13.8, 13.7, 13.7, 13.7, 13.6, 13.6, 13.6, 13.6, 13.6 ], [ 14.0, 13.8, 13.7, 13.6, 13.6, 13.6, 13.6, 13.6, 13.6, 13.6, 13.6, 13.6 ],
];
export function pitY( x, z ) {

	if ( x < PIT_X[ 0 ] || x > PIT_X[ 1 ] || z < PIT_Z0 || z > PIT_S( x ) + 0.3 ) return null;
	const u = Math.max( 0, Math.min( 10.999, ( x - 208 ) / 4 ) ), v = Math.max( 0, Math.min( 9.999, ( z - 344 ) / 4 ) ), i = Math.floor( u ), j = Math.floor( v ), a = u - i, b = v - j;
	return ( PIT_H[ j ][ i ] * ( 1 - a ) + PIT_H[ j ][ i + 1 ] * a ) * ( 1 - b ) + ( PIT_H[ j + 1 ][ i ] * ( 1 - a ) + PIT_H[ j + 1 ][ i + 1 ] * a ) * b;

}
// the pavement of the stop: the map's terrain drops to the floor 2 to 3 m south of the real edge (it was read under the old hall), so the strip between is laid here
export const STOP_EDGE = x => 390.1 + ( x - 212 ) * 0.1435;
export function stopY( x, z ) { return x < PIT_X[ 0 ] || x > PIT_X[ 1 ] || z < PIT_S( x ) + 0.1 || z > STOP_EDGE( x ) ? null : 18.52 - ( x - 212 ) * 0.0172; }
// light masts (OSM street_lamp, height 18, lamp_type led, direction 270: the arm over the square)
export const MASTS = [ [ 253.9, 294.2 ], [ 254.0, 306.6 ], [ 254.2, 318.3 ], [ 254.5, 330.4 ], [ 254.8, 342.3 ], [ 254.8, 354.4 ], [ 255.4, 366.2 ], [ 254.8, 379.7 ], [ 255.5, 390.5 ] ];

// ---------- small helpers ----------
export const inPoly = ( Q, x, z ) => { let c = false; for ( let i = 0, j = Q.length - 1; i < Q.length; j = i ++ ) if ( ( Q[ i ][ 1 ] > z ) !== ( Q[ j ][ 1 ] > z ) && x < ( Q[ j ][ 0 ] - Q[ i ][ 0 ] ) * ( z - Q[ i ][ 1 ] ) / ( Q[ j ][ 1 ] - Q[ i ][ 1 ] ) + Q[ i ][ 0 ] ) c = ! c; return c; };
export const pairs = A => { const o = []; for ( let i = 0; i < A.length; i += 2 ) o.push( [ A[ i ], A[ i + 1 ] ] ); return o; };
export const SQ = pairs( SQUARE ), OUT = pairs( OUTLINE ), HJ = pairs( HARJU );
export const hull = pts => {

	const P = pts.slice().sort( ( a, b ) => a[ 0 ] - b[ 0 ] || a[ 1 ] - b[ 1 ] );
	const cr = ( o, a, b ) => ( a[ 0 ] - o[ 0 ] ) * ( b[ 1 ] - o[ 1 ] ) - ( a[ 1 ] - o[ 1 ] ) * ( b[ 0 ] - o[ 0 ] );
	const lo = [], up = [];
	for ( const p of P ) { while ( lo.length >= 2 && cr( lo[ lo.length - 2 ], lo[ lo.length - 1 ], p ) <= 0 ) lo.pop(); lo.push( p ); }
	for ( let i = P.length - 1; i >= 0; i -- ) { const p = P[ i ]; while ( up.length >= 2 && cr( up[ up.length - 2 ], up[ up.length - 1 ], p ) <= 0 ) up.pop(); up.push( p ); }
	return lo.slice( 0, - 1 ).concat( up.slice( 0, - 1 ) );

};
export const grow = ( poly, d ) => { const cx = poly.reduce( ( a, p ) => a + p[ 0 ], 0 ) / poly.length, cz = poly.reduce( ( a, p ) => a + p[ 1 ], 0 ) / poly.length; return poly.map( p => { const L = Math.hypot( p[ 0 ] - cx, p[ 1 ] - cz ) || 1; return [ p[ 0 ] + ( p[ 0 ] - cx ) / L * d, p[ 1 ] + ( p[ 1 ] - cz ) / L * d ]; } ); };
export const CHURCH_HULL = grow( hull( OUT ), 1.0 );

// the places that lay their own ground
// the court's floor (a plane sloping along the wall; its corners too, which lie on the outline, not in it)
export function trenchY( x, z ) { const dx = RB[ 0 ] - RA[ 0 ], dz = RB[ 1 ] - RA[ 1 ], t = ( ( x - RA[ 0 ] ) * dx + ( z - RA[ 1 ] ) * dz ) / ( dx * dx + dz * dz ); return RA_Y + ( RB_Y - RA_Y ) * Math.max( 0, Math.min( 1, t * 1.6 ) ); }
export function ownY( x, z ) {

	if ( x < 155 || x > 196 || z < 280 || z > 345 ) return null;
	if ( z < 286 && x > 165 && inPoly( STAIRS2, x, z ) ) return st2Y( x );
	if ( inPoly( STAIRS, x, z ) || inPoly( WEDGE, x, z ) ) { const t = ( ( x - ST_B[ 0 ] ) * ST_N[ 0 ] + ( z - ST_B[ 1 ] ) * ST_N[ 1 ] ) / ST_RUN; return SQ_Y + ( TER_Y - SQ_Y ) * Math.max( 0, Math.min( 1, t ) ); }
	if ( inPoly( TERRACE, x, z ) ) return TER_Y;
	if ( inPoly( WELL, x, z ) ) return WELL_Y;
	if ( inPoly( TRENCH, x, z ) ) return trenchY( x, z );
	return null;

}
// whose ground a point is: 0 the square's (or the hill's), 1 the terrace's or the wedge's (the cover lies on them), 2 a floor of its own (stairs), 3 a pit's
export const rimKind = ( x, z ) => x < 154 || x > 198 || z < 278 || z > 347 ? 0 : inPoly( WELL, x, z ) || inPoly( TRENCH, x, z ) ? 3 : inPoly( STAIRS, x, z ) || inPoly( STAIRS2, x, z ) ? 2 : inPoly( TERRACE, x, z ) || inPoly( WEDGE, x, z ) ? 1 : 0;
// the square's cover: the 1 m cells of SQ_BB it is laid on (the square, the lawn, the cells the terrace and stairs touch; not the well, the trench, the
// stairs or under the glass hall, they have their own floors). Kept once, for buildSquare, the car's ground and roads.js (`over`)
export let COVER = null;
export function coverCell( x, z ) {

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
export function onHarju( x, z ) {

	if ( x < 194 || x > 272 || z < - 34 || z > 284 ) return false;
	const hw = HARJU_W( z ) + 0.2;
	for ( let k = 0; k < HJ.length - 1; k ++ ) {

		const a = HJ[ k ], c = HJ[ k + 1 ], dx = c[ 0 ] - a[ 0 ], dz = c[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz ) ) );
		if ( Math.hypot( x - a[ 0 ] - dx * t, z - a[ 1 ] - dz * t ) < hw ) return true;

	}
	return false;

}
export const inLawn = ( x, z ) => x > 155 && x < 185 && z > 310 && z < 342 && inPoly( LAWN, x, z );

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

// the square's own picture: one texture over the whole place, 16 px a metre (joints, the band, the setts, the steps)
export const SQ_BB = [ 156, 274, 268, 398 ], SQ_PX = 16;

// for roads.js (`roads.over`, `roads.overSW`): the square's cover is the square's own paving, so the base map's paved areas under it are left out. Laid on
// another grid 3.5 cm over them, the two crossed and the paving showed through the cover in patches (flat.py: 285..565 m2 at 219,330, 22 Dec 2026)
export const over = {
	near: flat => { let a = Infinity, b = - Infinity, c = Infinity, d = - Infinity; for ( let k = 0; k < flat.length; k += 2 ) { a = Math.min( a, flat[ k ] ); b = Math.max( b, flat[ k ] ); c = Math.min( c, flat[ k + 1 ] ); d = Math.max( d, flat[ k + 1 ] ); } return b > SQ_BB[ 0 ] && a < SQ_BB[ 2 ] && d > SQ_BB[ 1 ] && c < 430; },
	at: ( x, z ) => coverCell( x, z ) || rampOver( x, z ) // (and nothing of the map's paving over the car park's trench)
};
