// citygates.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)


// The city gates (Martin, 23 Dec 2026): the pairs of black upside-down L's with LED text where the main roads come into Tallinn. The one on the right of the
// traffic coming in says "Tallinn" and the time of day (the real one, in Tallinn), the one on the right of the traffic going out says "HEAD TEED!". Their
// backs are blank. Where they stand and how big they are: .claude/rules/street-furniture.md.
// [ x, z of the post's middle, yaw = the way the traffic that reads it drives, 1 = coming in ]; one row a pair
export const PAIRS = [
	[ [ 4098.96, 3596.13, - 2.549, 1 ], [ 4072.85, 3618.2, 0.582, 0 ] ], // Tartu mnt, at the Circle K before Raudkivi tee
	[ [ - 6217.2, 9484.75, 2.809, 1 ], [ - 6246.78, 9481.45, - 0.337, 0 ] ], // Pärnu mnt, Pääsküla
	[ [ - 7634.22, 745.26, 1.323, 1 ], [ - 7622.21, 717.32, - 1.817, 0 ] ], // Rannamõisa tee, Tiskre
];

// trees and lamps of the map keep off the post
export const gateClear = ( x, z ) => { for ( const p of PAIRS ) for ( const g of p ) if ( ( x - g[ 0 ] ) ** 2 + ( z - g[ 1 ] ) ** 2 < 9 ) return true; return false; };

// no trees before a screen: the 70 m from which it is read, from the kerb to 5 m past the post (as in Street View)
export const gateView = ( x, z ) => { for ( const p of PAIRS ) for ( const [ gx, gz, yaw ] of p ) { const dx = x - gx, dz = z - gz; if ( dx * dx + dz * dz > 5100 ) continue; const sx = Math.sin( yaw ), cz = Math.cos( yaw ), u = dx * sx + dz * cz, v = dz * sx - dx * cz; if ( u > - 70 && u < 3 && v > - 7 && v < 5 ) return true; } return false; };
