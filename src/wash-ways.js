// The way into and out of every drive-through car wash (src/wash-data.json, t 0): each lane's middle line from 14 m before
// the door to 14 m past the far one (to the far wall where that end is shut), 2.3 m to either side. Nothing the game sets
// down by rule may stand there: scripts/wash/doors.py found a fuel roof's column in the door of Olerex Keila's wash and
// Circle K Petrooleumi's price pylon in front of its wash (23 Dec 2026). Pure (the list is handed in, as in nopark.js, so a
// node test can read it): `washWays( DATA )` gives the test ( x, z, margin ) => true in a way. fuel-kit.js asks it.
export function washWays( DATA ) {

const WAYS = [];
for ( const d of DATA ) {

	if ( d.t !== 0 ) continue;
	const n = d.bays || 1;
	for ( let i = 0; i < n; i ++ ) WAYS.push( [ d.c[ 0 ], d.c[ 1 ], d.u[ 0 ], d.u[ 1 ], - d.l / 2 - 14, d.l / 2 + ( d.thru ? 14 : 0 ), - d.w / 2 + ( i + 0.5 ) * d.w / n ] );

}

return function washWay( x, z, m = 2.3 ) {

	for ( const w of WAYS ) {

		const dx = x - w[ 0 ], dz = z - w[ 1 ];
		if ( Math.abs( dx ) > 60 || Math.abs( dz ) > 60 ) continue;
		const a = dx * w[ 2 ] + dz * w[ 3 ], c = - dx * w[ 3 ] + dz * w[ 2 ];
		if ( a > w[ 4 ] && a < w[ 5 ] && Math.abs( c - w[ 6 ] ) < m ) return true;

	}

	return false;

}

}
