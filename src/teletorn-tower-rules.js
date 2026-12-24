// teletorn-tower.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)


// The TV tower itself and what stands round its foot (Martin, 20 Dec 2026: "Tallinna teletorni ehitab välja 3D mudeliks, see ümbrus ja torn ise").
// The map had a brown prism 75 m wide. Built by hand after:
//   - teletorn.ee: 314 m, concrete to 190 m, 15.2 m across at the foot, 8.2 m at 140 m, view floor 170 m, open terrace 175 m
//   - photographs on Commons (15 June 2010, the 2000s from the air, from below): the pairs of round windows, the ringed neck, the white ribs, the mast's bands
//   - the 10 cm orthophoto of 14 April 2023: the terrace, the red steel on top, the dishes and coolers on the podium, the outbuildings
//   - Maa-amet's 1 m surface model: the podium (25.4 m radius round 8307,-3940, roof 35 m), the outbuildings' heights
// The bowl's radius, 17 m, is measured (its shadow 16.2, from the air 17.3); the tower's site says 38 m across, which no photograph bears out.
// Notes: .claude/rules/places/teletorn.md
export const T = { x: 8307, z: - 3940, y: 24, r: 25.2, roof: 35 };
export const { x: X, z: Z, y: Y } = T, PI = Math.PI;

// ---------- the outbuildings: centre, the long side's direction, length, width, height, colours ----------
export const B = [
	// the technical house south of the tower: red trim, grey felt, red steel frame with dishes over it (two blocks set off from each other)
	{ c: [ 8318.6, - 3901.5 ], u: [ 0.23, 0.973 ], L: 11.5, W: 5.4, h: 3.2, trim: 0xb23a2c, wall: 0xb9b4a8, roof: 0x51565a, win: 3 },
	{ c: [ 8322, - 3891.6 ], u: [ 0.23, 0.973 ], L: 13, W: 9.6, h: 4, trim: 0xb23a2c, wall: 0xb9b4a8, roof: 0x51565a, win: 4 },
	// the garage row by the wood
	{ c: [ 8388, - 3871.6 ], u: [ 1, 0.005 ], L: 25, W: 6.6, h: 3.9, trim: 0xb23a2c, wall: 0xc2bdb0, roof: 0x4b5055, doors: 5 },
	// the stores south of it
	{ c: [ 8367.6, - 3845.6 ], u: [ 0.1, 0.995 ], L: 11.5, W: 4.6, h: 2.7, trim: 0x9a5a3c, wall: 0x9aa0a0, roof: 0xb7aa9c, win: 0 },
	{ c: [ 8376, - 3846.8 ], u: [ 0.06, 0.998 ], L: 13, W: 5, h: 2.8, trim: 0x8d4a34, wall: 0xa35e45, roof: 0xb0664a, win: 0 },
];
export const CAGE = { c: [ 8345.4, - 3939.4 ], u: [ 0.09, 0.996 ], L: 13, W: 6.4 };
export const clearAt = ( x, z ) => {

	if ( x < 8230 || x > 8405 || z < - 4025 || z > - 3830 ) return false;
	if ( Math.hypot( x - X, z - Z ) < T.r + 1.5 ) return true;
	for ( const b of [ ...B, CAGE ] ) { const dx = x - b.c[ 0 ], dz = z - b.c[ 1 ]; if ( Math.abs( dx * b.u[ 0 ] + dz * b.u[ 1 ] ) < b.L / 2 + 1 && Math.abs( dz * b.u[ 0 ] - dx * b.u[ 1 ] ) < b.W / 2 + 1 ) return true; }
	if ( Math.abs( x - 8307.5 ) < 3 && z > - 3910 && z < - 3836 ) return true;
	return PADS.some( p => Math.hypot( x - p[ 0 ], z - p[ 1 ] ) < p[ 2 ] + 0.5 );

};
// the playground's rubber pads west of the ramp: x, z, radius, colours of the rings from the outside in
export const PADS = [ [ 8272.9, - 3983.3, 4.7, 0x4a5a86, 0x3a3f4a, 0x56699a ], [ 8252.1, - 3997.2, 4.6, 0x4a5a94, 0x4a5a94, 0x7c86a0 ], [ 8239.2, - 3992.7, 4.2, 0x3c3d40, 0x3c3d40, 0x6b6a66 ], [ 8276.6, - 3999.4, 3.4, 0x4a5a94, 0x35383f, 0x35383f ], [ 8278.2, - 3992.2, 2.3, 0x4a5a94, 0x35383f, 0x4a5a94 ], [ 8257, - 4016.2, 3, 0x3f7f7c, 0x3f7f7c, 0x9fb5a8 ] ];
