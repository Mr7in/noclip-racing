// pakri.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import DATA from './pakri-data.json';


// Pakri cape (Martin, 20 Dec 2026: "ehita välja Paldiski tuletorni koht ... tuletorn näeks enam-vähem õige välja ... majad ... vana
// bunker panga peal", "lisa ka elektrituulikud"). The map had no lighthouse, no turbines, grey boxes for houses and patches of wall for the
// klint. Built by hand here:
//   - the klint: 2 km of cliff from the 1 m lidar (scripts/pakri/build-pakri.py -> public/pakri/klint.bin), the rock drawn by height
//     (limestone, the green glauconite band, the dark shale, rubble at the foot), fallen slabs; the ground follows it
//   - the lighthouse of 1889 (52 m: shape and weathered paint off photographs of 2011..2025), the stump of the old lighthouse of 1760 on the
//     cliff's edge (the "bunker"), the Soviet fire control tower in the woods, the radar mast, the houses, the ruin, the white fences
//   - all 26 wind turbines at their real places (OSM): 8 Nordex N90 (hub 80 m, rotor 90 m), 18 GE 2.5-100 (rotor 100 m, hub 85 m assumed)
// Places: OSM outlines and the 2023 orthophoto; heights: Maa-amet's 1 m surface model. Notes: .claude/rules/places/pakri.md
export const TOWER = [ - 39856.7, 5726.3, 25.1 ], OLD = [ - 39952.6, 5742, 24.9 ], BUNKER = [ - 39632, 6215.6, 29.7 ], MAST = [ - 39738.7, 5553.8, 23.3 ];

// ---------- the cells that are ours ----------
export const ROWS = new Map(), ZMIN = DATA.own[ 0 ][ 0 ], ZMAX = DATA.own[ DATA.own.length - 1 ][ 0 ] + 1;
{ let at = 0; for ( const r of DATA.own ) { const L = []; for ( let k = 1; k < r.length; k += 2 ) { L.push( r[ k ], r[ k ] + r[ k + 1 ], at ); at += r[ k + 1 ]; } ROWS.set( r[ 0 ], L ); } }
export const cellAt = ( i, j ) => { const L = ROWS.get( j ); if ( L ) for ( let k = 0; k < L.length; k += 3 ) if ( i >= L[ k ] && i < L[ k + 1 ] ) return L[ k + 2 ] + i - L[ k ]; return - 1; };
export const inBox = ( x, z ) => x < - 39170 && x > - 40100 && z >= ZMIN && z < ZMAX;
export const ownAt = ( x, z ) => inBox( x, z ) && cellAt( Math.floor( x ), Math.floor( z ) ) >= 0;
// a wall the lidar search put on the klint here: the cliff's own mesh stands instead (src/walls.js)
export const wallGone = ( x, z ) => { if ( ! inBox( x, z ) ) return false; for ( const [ a, b ] of [ [ 0, 0 ], [ 3, 0 ], [ - 3, 0 ], [ 0, 3 ], [ 0, - 3 ] ] ) if ( ownAt( x + a, z + b ) ) return true; return false; };

// ---------- the houses ----------
// c: centre, u: the ridge's direction, L along it, W across, e: eaves, r: ridge (a flat roof without it), wall / roof colours,
// win: [ side, along, sill, width, height ] (side 0 / 1: the long walls, v + / -; 2 / 3: the ends, u + / -), sky: roof windows
export const HOUSES = [
	// Majaka tee 43: grey-blue boards, dark standing seam roof, white gables to the sea
	{ c: [ - 39910.6, 5774.8 ], u: [ 0.907, 0.421 ], L: 11.1, W: 10.3, e: 3.2, r: 7.2, wall: 0x6d8492, roof: 0x2d3238, trim: 1, sky: 4, win: [ [ 0, - 3.4, 0.3, 2.4, 2 ], [ 0, 0.4, 0.9, 1.2, 1.2 ], [ 0, 3.2, 0.9, 1.2, 1.2 ], [ 1, - 3, 0.9, 1.4, 1.3 ], [ 1, 2.6, 0.2, 1.1, 2.1 ], [ 3, - 2.2, 0.6, 1.6, 1.8 ], [ 3, 2.2, 0.6, 1.6, 1.8 ], [ 3, 0, 3.6, 2, 1.7 ], [ 2, 0, 3.6, 1.6, 1.5 ], [ 2, - 2.4, 0.9, 1.4, 1.3 ] ] },
	// 43/1, the cafe by the road: brown boards, blue-black roof, white frames
	{ c: [ - 39928.2, 5755.4 ], u: [ 0.365, - 0.931 ], L: 12, W: 5.6, e: 2.5, r: 4.9, wall: 0x85705f, roof: 0x1f2c3a, trim: 1, win: [ [ 0, - 3.6, 0.9, 1.7, 1.2 ], [ 0, - 0.9, 0.2, 1.1, 2 ], [ 0, 1.1, 0.8, 2.1, 1.3 ], [ 0, 4, 0.9, 1.2, 1.2 ], [ 1, - 3, 0.9, 1.4, 1.2 ], [ 1, 0.5, 0.9, 1.4, 1.2 ], [ 1, 3.8, 0.9, 1.4, 1.2 ], [ 2, 0, 0.9, 1.2, 1.2 ], [ 2, 0.2, 2.8, 1, 1.1 ], [ 3, 0, 2.8, 1, 1.1 ] ] },
	// 43a, the black cube at the gate, a lattice on its roof
	{ c: [ - 39923.8, 5742.7 ], u: [ 0.939, - 0.342 ], L: 4.8, W: 4.8, e: 3.5, wall: 0x35393d, roof: 0x4a4d4f, lattice: 1, win: [ [ 0, 0.6, 0.1, 1, 2.1, 1 ], [ 2, 0.4, 1.1, 1.2, 0.9 ] ] },
	{ c: [ - 39894.8, 5802 ], u: [ 0.916, 0.401 ], L: 6.5, W: 4.4, e: 1.9, r: 2.8, wall: 0x4c5154, roof: 0x3d4347, win: [ [ 0, 0, 0.1, 1, 1.7, 1 ] ] },
	// the black box with the glass front and the long lean-to behind it, by the lawn
	{ c: [ - 39863.4, 5779.6 ], u: [ 0.804, - 0.594 ], L: 6.2, W: 6.6, e: 2.8, wall: 0x2c2e30, roof: 0x26282a, win: [ [ 1, 0, 0.3, 4.6, 2 ], [ 3, 0, 0.3, 4, 2 ] ] },
	{ c: [ - 39858.2, 5783.8 ], u: [ 0.804, - 0.594 ], L: 13, W: 2.6, e: 2.6, wall: 0x45494c, roof: 0x5c6164, win: [] },
	// 45, the technical building of 1950: faded plaster, the two-level hipped roof of green sheet metal
	{ c: [ - 39822.7, 5676.2 ], u: [ 0.517, - 0.856 ], L: 17.5, W: 17.5, e: 4, hip: 1, wall: 0xd0b3a1, roof: 0x9db3a4, trim: 1, win: [ [ 0, - 5.6, 1.2, 1.2, 1.9 ], [ 0, 5.6, 1.2, 1.2, 1.9 ], [ 0, 0, 0.2, 1.6, 2.6, 1 ], [ 1, - 5.6, 1.2, 1.2, 1.9 ], [ 1, 0, 1.2, 1.2, 1.9 ], [ 1, 5.6, 1.2, 1.2, 1.9 ], [ 2, - 5, 1.2, 1.2, 1.9 ], [ 2, 5, 1.2, 1.2, 1.9 ], [ 3, - 5, 1.2, 1.2, 1.9 ], [ 3, 5, 1.2, 1.2, 1.9 ] ] },
	{ c: [ - 39826.5, 5785.3 ], u: [ - 0.467, 0.884 ], L: 10.6, W: 6.6, e: 2.5, r: 5, wall: 0x726859, roof: 0x8b8e8b, win: [ [ 2, 0, 0.1, 1.2, 1.9, 1 ] ] },
	// 51, the border guard station (Paldiski kordon) at the tip
	{ c: [ - 39719.6, 5528.8 ], u: [ 0.749, 0.663 ], L: 37.8, W: 10.2, e: 3.9, r: 6.3, wall: 0xdad6ca, roof: 0xc3c9cc, trim: 1, win: [ - 15, - 11, - 7, - 3, 3, 7, 11, 15 ].flatMap( a => [ [ 0, a, 1, 1.6, 1.5 ], [ 1, a, 1, 1.6, 1.5 ] ] ) },
	{ c: [ - 39698.4, 5507.5 ], u: [ 0.724, 0.69 ], L: 25.9, W: 9.6, e: 3.6, r: 5.6, wall: 0xc9c6bb, roof: 0x929a9f, win: [ - 9, - 4, 1, 6 ].map( a => [ 0, a, 0.1, 3, 2.8, 1 ] ) },
	{ c: [ - 39721.2, 5572.6 ], u: [ 0.67, - 0.742 ], L: 34.5, W: 8.3, e: 3.1, r: 4.3, wall: 0xcbc6b8, roof: 0x3b3e40, win: [ - 12, - 7, - 2, 3, 8, 13 ].flatMap( a => [ [ 0, a, 1, 1.5, 1.3 ], [ 1, a, 1, 1.5, 1.3 ] ] ) },
	{ c: [ - 39738.2, 5596.3 ], u: [ 0.722, 0.692 ], L: 16, W: 5.7, e: 2.6, wall: 0x9a978e, roof: 0xc6c6c0, win: [ - 5.8, - 1.9, 1.9, 5.8 ].map( a => [ 1, a, 0.1, 2.7, 2.1, 1 ] ) },
	{ c: [ - 39709, 5640.5 ], u: [ 0.577, - 0.817 ], L: 12.4, W: 4.8, e: 2.8, wall: 0xb3aea2, roof: 0xd9dad6, win: [ [ 0, 0, 0.1, 2.6, 2.2, 1 ] ] },
	{ c: [ - 39712.4, 5492.2 ], u: [ 0.72, - 0.694 ], L: 10.6, W: 6, e: 2.4, wall: 0x8f8b80, roof: 0x9aa0a3, win: [] },
	{ c: [ - 39669.4, 5490.4 ], u: [ 0.635, - 0.772 ], L: 5.6, W: 3.7, e: 2.6, wall: 0xa39e92, roof: 0x8e9396, win: [] },
];
export const RUIN = { c: [ - 39900.2, 5852.8 ], u: [ 0.933, 0.36 ], L: 13.9, W: 14.9 };
export const YARD = [ [ - 39950, 5712 ], [ - 39862, 5702 ], [ - 39838, 5718 ], [ - 39846, 5745 ], [ - 39838, 5757 ], [ - 39862, 5815 ], [ - 39905, 5825 ], [ - 39917, 5850 ], [ - 39925, 5850 ], [ - 39916, 5800 ], [ - 39936, 5766 ], [ - 39955, 5762 ] ];
export const inPoly = ( P, x, z ) => { let c = false; for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) if ( ( P[ i ][ 1 ] > z ) !== ( P[ j ][ 1 ] > z ) && x < ( P[ j ][ 0 ] - P[ i ][ 0 ] ) * ( z - P[ i ][ 1 ] ) / ( P[ j ][ 1 ] - P[ i ][ 1 ] ) + P[ i ][ 0 ] ) c = ! c; return c; };
export const onHouse = ( h, x, z, d ) => { const dx = x - h.c[ 0 ], dz = z - h.c[ 1 ]; return Math.abs( dx * h.u[ 0 ] + dz * h.u[ 1 ] ) < h.L / 2 + d && Math.abs( - dx * h.u[ 1 ] + dz * h.u[ 0 ] ) < h.W / 2 + d; };
export const clearAt = ( x, z ) => {

	if ( x > - 36000 || z < 5300 || z > 9000 || x < - 40200 ) return false;
	for ( const t of DATA.turb ) if ( Math.abs( t[ 0 ] - x ) < 11 && Math.abs( t[ 1 ] - z ) < 11 ) return true;
	if ( x > - 39600 || z > 6300 ) return false;
	return inPoly( YARD, x, z ) || Math.hypot( x - BUNKER[ 0 ], z - BUNKER[ 1 ] ) < 4 || Math.hypot( x - MAST[ 0 ], z - MAST[ 1 ] ) < 4 || onHouse( RUIN, x, z, 1 ) || HOUSES.some( h => onHouse( h, x, z, 1 ) );

};
