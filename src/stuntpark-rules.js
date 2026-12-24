// stuntpark.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import DATA from './stuntpark-data.json';


// ---------- the floor: a raster of 2 m cells over the park's box, filled from the polygon by scanlines ----------
export const RING = DATA.ring;
export let BX0 = Infinity, BZ0 = Infinity, BX1 = - Infinity, BZ1 = - Infinity;
for ( let i = 0; i < RING.length; i += 2 ) { BX0 = Math.min( BX0, RING[ i ] ); BX1 = Math.max( BX1, RING[ i ] ); BZ0 = Math.min( BZ0, RING[ i + 1 ] ); BZ1 = Math.max( BZ1, RING[ i + 1 ] ); }
// the box also takes the way in on the rim (the gate is west of the floor)
BX0 = Math.min( BX0, DATA.gate[ 0 ] - 20, DATA.road[ 0 ] - 10 ) - 30; 
BX1 += 30; 
BZ0 -= 30; 
BZ1 += 30;
export const CS = 2, FW = Math.ceil( ( BX1 - BX0 ) / CS ), FH = Math.ceil( ( BZ1 - BZ0 ) / CS ), FLOOR = new Uint8Array( FW * FH );
for ( let j = 0; j < FH; j ++ ) {

	const z = BZ0 + ( j + 0.5 ) * CS, xs = [];
	for ( let i = 0, n = RING.length, k = n - 2; i < n; k = i, i += 2 ) { const zi = RING[ i + 1 ], zk = RING[ k + 1 ]; if ( ( zi > z ) !== ( zk > z ) ) xs.push( RING[ i ] + ( z - zi ) * ( RING[ k ] - RING[ i ] ) / ( zk - zi ) ); }
	xs.sort( ( a, b ) => a - b );
	for ( let q = 0; q + 1 < xs.length; q += 2 ) for ( let i = Math.max( 0, Math.ceil( ( xs[ q ] - BX0 ) / CS - 0.5 ) ); i < FW && BX0 + ( i + 0.5 ) * CS < xs[ q + 1 ]; i ++ ) FLOOR[ j * FW + i ] = 1;

}

export const inBox = ( x, z ) => x > BX0 && x < BX1 && z > BZ0 && z < BZ1;
export function onFloor( x, z ) { if ( ! inBox( x, z ) ) return false; const i = Math.floor( ( x - BX0 ) / CS ), j = Math.floor( ( z - BZ0 ) / CS ); return FLOOR[ j * FW + i ] === 1; }
// the way in: a polyline from Harku tee over the rim to the quarry floor
export const WP = DATA.path.p;
export function wayDist( x, z ) {

	let best = Infinity;
	for ( let i = 0; i + 3 < WP.length; i += 2 ) {

		const ax = WP[ i ], az = WP[ i + 1 ], dx = WP[ i + 2 ] - ax, dz = WP[ i + 3 ] - az, L2 = dx * dx + dz * dz;
		const t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / L2 ) );
		best = Math.min( best, Math.hypot( x - ax - dx * t, z - az - dz * t ) );

	}

	return best;

}
// (not on Harku tee itself: the way starts 6 m off the road's middle)
export const onWayIn = ( x, z, pad = 0 ) => wayDist( x, z ) < DATA.path.w / 2 + 2 + pad && Math.hypot( x - WP[ 0 ], z - WP[ 1 ] ) > 6;

// no trees or street furniture on the floor, on the way in and round the gate
export function clearAt( x, z ) { return inBox( x, z ) && ( onFloor( x, z ) || onWayIn( x, z, 3 ) || Math.hypot( x - DATA.gate[ 0 ], z - DATA.gate[ 1 ] ) < 20 ); }
