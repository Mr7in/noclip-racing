// The drag race's numbers, without three.js, so node can test them (scripts/drag-test.mjs). The mode itself: src/drag.js.
// Rules: .claude/rules/drag.md.

// ---------- the strip: Rocca al Mare keskus, the through lane of the car park along the front ----------
// Dead straight on the 10 cm photo for 330 m, 7.5 m clear between its kerbed islands. s = metres along it from the west end
// (heading east-north-east), c = metres to the right of its line.
const A = - 24.84 * Math.PI / 180;
export const UX = Math.cos( A ), UZ = Math.sin( A ), OX = - 5160, OZ = 1375;
export const LANES = [ 6.9, 3.2 ]; // the player's (right) and the rival's (left), the middle of each
export const MID = 5.05, START = 56, DIST = 201.168, END = 376; // START: the front bumper's line; END: where the lane bends out to the street
export const YAW = Math.atan2( UX, UZ );
export const at = ( s, c ) => [ OX + UX * s - UZ * c, OZ + UZ * s + UX * c ];
export const sc = ( x, z ) => { const dx = x - OX, dz = z - OZ; return [ dx * UX + dz * UZ, - dx * UZ + dz * UX ]; };
// no parked car on the strip (parked.js keepOut)
export function dragKeepOut( x, z ) { if ( Math.abs( x - OX ) > 420 || Math.abs( z - OZ ) > 260 ) return false; const [ s, c ] = sc( x, z ); return s > 28 && s < END + 6 && c > 1.4 && c < 11.2; }

export const BOARD = 'drag.rocca2'; // (drag.rocca: a few hours of 22 Dec 2026, when the clock started with the car and not with the green light)
export const SPLITS = [ [ '18 m', 18.288 ], [ '100 m', 100.584 ] ]; // 60 and 330 feet, the time slip's usual marks
export const canDrag = spec => ! spec.tall && ! spec.ev && spec.gears.length > 1; // one gear: nothing to shift

// ---------- the start lights: three ambers half a second apart, green half a second after the last ----------
export const AMBER_GAP = 0.5;
export function lights( t ) { return { amber: t < 0 ? 0 : Math.min( 3, Math.floor( t / AMBER_GAP ) + 1 ), green: t >= AMBER_GAP * 3 }; } // t: seconds from the first amber

// ---------- the gear change ----------
// Measured (22 Dec 2026): in the game's physics an automatic was only 0.02..0.15 s behind perfect hand shifts over 402 m, and sitting
// on the limiter cost nothing. So the change itself is graded: in the green zone it takes half the time, too early it is slow and
// the engine sags, too late the limiter eats torque until the change comes.
const LO = [ 0.9, 0.93, 0.95 ]; // where the zone starts, a share of the redline: first, second, higher gears (first runs through its revs fastest)
export function zone( spec, gear ) { const r = spec.redline; return [ r * LO[ Math.min( LO.length, Math.max( 1, gear ) ) - 1 ], r + ( spec.limit - r ) * 0.35 ]; }
export function grade( spec, gear, rpm ) {

	const [ a, b ] = zone( spec, gear );
	return rpm > b ? 'late' : rpm >= a ? 'perfect' : rpm >= a - spec.redline * 0.08 ? 'good' : 'early';

}
// seconds the change takes; a car with a quicker box of its own (the F1 car) keeps it when the change is a good one
export function shiftTime( spec, g ) { const own = spec.shiftT || 0.12; return g === 'perfect' ? Math.min( own, 0.06 ) : g === 'good' ? own : 0.2; }
export const SAG = { early: [ 0.5, 0.45 ], late: [ 0.35, 0.3 ] }; // [ share of the torque gone at first, seconds until it is back ] after the change
export const LIMIT_CUT = 0.55; // share of the torque gone while the needle stands past the zone
