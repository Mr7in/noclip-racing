// The game opens where the player left off (Martin, 26 Dec 2026): the last good place of the car, store `spot` = [ x, y, z, yaw ]
// (y: the car's own height, so a car park underground or a deck is found again). No scene, no page: scripts/last-spot-test.mjs.
const r2 = v => Math.round( v * 100 ) / 100;

// a stored value as { x, y, z, yaw }, or null: nothing kept, broken, or outside the play area
export function readSpot( v, inside = () => true ) {

	if ( ! Array.isArray( v ) || v.length !== 4 || ! v.every( Number.isFinite ) || ! inside( v[ 0 ], v[ 2 ] ) ) return null;
	return { x: v[ 0 ], y: v[ 1 ], z: v[ 2 ], yaw: v[ 3 ] };

}

// what to store for the car as it stands, or null when this is no place to come back to: in the air, on its roof or side, in the
// water, or (during a race) on something that stands only for that race. `street` = the height of the city's own asphalt there, or null.
export function takeSpot( c ) {

	if ( c.sinking || c.contacts < 3 || c.up < 0.7 || ! [ c.x, c.y, c.z, c.yaw ].every( Number.isFinite ) ) return null;
	if ( c.race && ( c.street === null || Math.abs( c.y - c.street ) > 2 ) ) return null;
	return [ r2( c.x ), r2( c.y ), r2( c.z ), r2( c.yaw ) ];

}

export const spotMoved = ( a, b ) => ! a || Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ) > 0.5 || Math.abs( a[ 3 ] - b[ 3 ] ) > 0.05;
