// laane.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)


// Landmarks of the west built by hand (Martin, 20 Dec 2026): Keila church, whose tower is seen from far along the highway; the An-12 that
// stands in the clearing by Keila, its ramp down and a part crate in its hold (src/crates.js); the wooden footbridge over the Vääna river at
// Vääna-Jõesuu beach (a car gets to it, not over it). Notes: .claude/rules/places/laane.md
export const DIR = v => { const l = Math.hypot( ...v ); return [ v[ 0 ] / l, v[ 1 ] / l ]; };

// ---------- Keila church: origin the middle of the tower's west face, a along the church eastwards, v to the south ----------
export const CH = { o: [ - 17551, 14519.1 ], u: DIR( [ 1, 0.03 ] ), y: 35.9 };
// ---------- the An-12: middle of the aircraft, its nose's direction, the ground ----------
export const AN = { x: - 18874.6, z: 12977.4, n: DIR( [ - 0.855, - 0.52 ] ), y: 26.03 };
export const anAt = ( x, z ) => { const dx = x - AN.x, dz = z - AN.z; return [ dx * AN.n[ 1 ] - dz * AN.n[ 0 ], dx * AN.n[ 0 ] + dz * AN.n[ 1 ] ]; }; // -> [ lx, lz ]
// ---------- the footbridge: from the pine wood's side to the beach ----------
export const BR = { a: [ - 22489.4, 1397.6 ], b: [ - 22508.4, 1360.6 ], ya: 2.2, yb: 1.75, top: 2.55 };

export const deckGone = P => P.every( ( v, i ) => i % 3 === 2 || ( i % 3 ? Math.abs( v - 1379 ) < 24 : Math.abs( v + 22499 ) < 16 ) ); // the map's concrete deck there (main.js: roads.js DROP_DECKS)
// no trees, lamps or map fences in the church, round the aircraft (and on the way in from the yard), on the bridge and the way to it
export const seg = ( x, z, ax, az, bx, bz ) => { const dx = bx - ax, dz = bz - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz ) ) ); return Math.hypot( ax + dx * t - x, az + dz * t - z ); };
export const clearAt = ( x, z ) => {

	if ( x > - 17000 || x < - 22560 ) return false;
	if ( x > - 17600 ) { const dx = x - CH.o[ 0 ], dz = z - CH.o[ 1 ], a = dx * CH.u[ 0 ] + dz * CH.u[ 1 ], v = - dx * CH.u[ 1 ] + dz * CH.u[ 0 ]; return a > - 3 && a < 55 && Math.abs( v ) < 13; }
	if ( x > - 18950 && x < - 18830 && z > 12940 && z < 13020 ) { const [ lx, lz ] = anAt( x, z ); return Math.abs( lz ) < 23 && Math.abs( lx ) < 22 || seg( x, z, - 18893, 13012, - 18862, 12997 ) < 5; }
	if ( x < - 22420 && z > 1340 && z < 1445 ) return seg( x, z, ...BR.a, ...BR.b ) < 4 || seg( x, z, - 22435, 1432, - 22474, 1414 ) < 4.5 || seg( x, z, - 22474, 1414, ...BR.a ) < 4.5;
	return false;

};
