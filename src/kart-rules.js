// What a purpose-built track (src/kart-track.js) answers about a place from its data alone: which metre of the lap it belongs to and how far beyond the
// asphalt's edge it lies. No scene, no mesh and no world: the street builder's questions (covers, over, site, level, clear) need nothing else, so they can be
// asked off the main thread too (src/place-rules.js, src/track-rules.js). `level`: the map's own streets must not move the ground under the track (Laitse).
export function kartRules( D, level ) {

const n = D.P.length, STEP = D.len / n;
const KW = 1.0;    // kerb width, all of it outside the asphalt's edge
// heading ( sin, cos ) and left normal ( cos, - sin ) per point
const HD = D.P.map( ( _, i ) => { const a = D.P[ ( i + n - 1 ) % n ], b = D.P[ ( i + 1 ) % n ]; return Math.atan2( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); } );
const NX = HD.map( h => Math.cos( h ) ), NZ = HD.map( h => - Math.sin( h ) );
const W1 = i => ( ( i % n ) + n ) % n;
const half = ( i, side ) => ( side > 0 ? D.hl : D.hr )[ W1( i ) ];
const pt = ( i, o ) => { const k = W1( i ); return [ D.P[ k ][ 0 ] + NX[ k ] * o, D.P[ k ][ 1 ] + NZ[ k ] * o ]; };
const UP = new Uint8Array( n ); if ( D.up ) for ( let k = 0; k < D.up[ 1 ]; k ++ ) UP[ W1( D.up[ 0 ] + k ) ] = 1; // the leg on the viaduct and its ramps

// ---- which metre of the lap a place belongs to: a half metre raster over the site, made once ----
const CELL = 0.5, PAD = 17;
const X0 = Math.min( ...D.P.map( p => p[ 0 ] ) ) - PAD, Z0 = Math.min( ...D.P.map( p => p[ 1 ] ) ) - PAD;
const X1 = Math.max( ...D.P.map( p => p[ 0 ] ) ) + PAD, Z1 = Math.max( ...D.P.map( p => p[ 1 ] ) ) + PAD;
const RW = Math.ceil( ( X1 - X0 ) / CELL ), RH = Math.ceil( ( Z1 - Z0 ) / CELL );
let RAS = null, RASU = null;
function raster() { RAS = fill( i => ! UP[ i ] ); if ( D.up ) RASU = fill( i => UP[ i ] ); }
function fill( pick ) {

	const RAS = new Int16Array( RW * RH ).fill( - 1 );
	const best = new Float32Array( RW * RH ).fill( 1e9 ), R = 16;
	for ( let i = 0; i < n; i ++ ) {

		if ( ! pick( i ) ) continue;
		const [ x, z ] = D.P[ i ], sx = - NZ[ i ], sz = NX[ i ]; // along: ( sin h, cos h )
		const a0 = Math.max( 0, Math.floor( ( x - R - X0 ) / CELL ) ), a1 = Math.min( RW - 1, Math.ceil( ( x + R - X0 ) / CELL ) );
		const b0 = Math.max( 0, Math.floor( ( z - R - Z0 ) / CELL ) ), b1 = Math.min( RH - 1, Math.ceil( ( z + R - Z0 ) / CELL ) );
		for ( let b = b0; b <= b1; b ++ ) for ( let a = a0; a <= a1; a ++ ) {

			const dx = X0 + ( a + 0.5 ) * CELL - x, dz = Z0 + ( b + 0.5 ) * CELL - z, al = Math.abs( dx * sx + dz * sz );
			if ( al > 1.6 ) continue;
			const o = dx * NX[ i ] + dz * NZ[ i ], e = Math.abs( o ) - half( i, o > 0 ? 1 : - 1 );
			const d = Math.max( e, - 1 ) * 4 + al + Math.abs( o ) * 0.01; // the leg whose asphalt is nearest, then the metre right beside it
			if ( e < 9 && d < best[ b * RW + a ] ) { best[ b * RW + a ] = d; RAS[ b * RW + a ] = i; }

		}

	}

	return RAS;

}

// { i, side, e }: the metre of the lap, the side, metres beyond the asphalt's edge (negative: on it); null: nowhere near
const HIT = { i: 0, side: 1, e: 0 }, HITU = { i: 0, side: 1, e: 0 };
function look( R, H, x, z ) {

	const i = R[ Math.min( RH - 1, Math.floor( ( z - Z0 ) / CELL ) ) * RW + Math.min( RW - 1, Math.floor( ( x - X0 ) / CELL ) ) ];
	if ( i < 0 ) return null;
	const dx = x - D.P[ i ][ 0 ], dz = z - D.P[ i ][ 1 ], o = dx * NX[ i ] + dz * NZ[ i ], al = - dx * NZ[ i ] + dz * NX[ i ];
	const side = o > 0 ? 1 : - 1, j = W1( i + ( al > 0 ? 1 : - 1 ) ), f = Math.min( 1, Math.abs( al ) / STEP );
	H.i = i; H.side = side; H.e = Math.abs( o ) - ( half( i, side ) * ( 1 - f ) + half( j, side ) * f );
	return H;

}
// yRef: the height the asker stands at. Where the lap crosses itself the deck is the answer unless yRef lies clearly under it.
function lane( x, z, yRef, yOf ) {

	if ( x <= X0 || x >= X1 || z <= Z0 || z >= Z1 ) return null;
	if ( ! RAS ) raster();
	const a = look( RAS, HIT, x, z );
	if ( ! RASU ) return a;
	const b = look( RASU, HITU, x, z );
	if ( ! b || b.e > KW + 0.4 ) return a;
	if ( ! a || a.e > 1.5 ) return b;
	return yRef !== undefined && yRef < yOf( b.i, x, z ) - 1.6 ? a : b;

}

const near = flat => { let a = Infinity, b = - Infinity, c = Infinity, d = - Infinity; for ( let k = 0; k < flat.length; k += 2 ) { a = Math.min( a, flat[ k ] ); b = Math.max( b, flat[ k ] ); c = Math.min( c, flat[ k + 1 ] ); d = Math.max( d, flat[ k + 1 ] ); } return b > X0 && a < X1 && d > Z0 && c < Z1; };
return { n, STEP, KW, HD, NX, NZ, W1, half, pt, UP, X0, Z0, X1, Z1, lane,
	covers: ( x, z ) => { const h = lane( x, z ); return !! h && h.e < 1.5; }, // the map's own raceway road under it is not drawn
	// the map's paved areas (a car park under Õismäe's track) are left out under the track's asphalt (roads.js `over`)
	over: { near, at: ( x, z ) => { const h = lane( x, z ); return !! h && h.e < 0.25; } },
	site: ( x, z ) => { const h = lane( x, z ); return !! h && h.e < 1.5; },
	// where the map's own streets must not raise or cut the ground: 1 on the track, 0 from 12 m off its edge
	level: ( x, z ) => { if ( ! level ) return 0; const h = lane( x, z ); if ( ! h ) return 0; const t = Math.min( 1, Math.max( 0, ( 12 - h.e ) / 8 ) ); return t * t * ( 3 - 2 * t ); },
	clear: ( x, z, m = 3 ) => { const h = lane( x, z ); return !! h && h.e < m; } };

}
