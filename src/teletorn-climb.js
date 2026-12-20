// Teletorni trepijooks (Martin, 20 Dec 2026: "tee 1 mäng", the first of the three proposals in the project doc claude/teletorn.md): a timed climb
// up a spiral ramp round the TV tower, from the podium's roof to the open terrace 175 m up. The real tower's stair run has 916 steps, so does this
// one: every stripe across the ramp is a step. The ramp stands only while the run is on. No three.js here: scripts/teletorn-climb-test.mjs reads it.
//
// The line winds seven and a half times round the shaft. Its radius waves, so it is not one long left-hander: ovals with two straights a turn, then triangles,
// then pentagons, then a fast round turn under the bowl, and over the terrace's railing at the end.
const X = 8307, Z = - 3940, Y = 24, PI = Math.PI;
export const STEPS = 916, ROOF = 34.55, DECK_Y = Y + 175, FALLS = 5, PENALTY = 5;
const START = 0.55, OVER = 7.45, TURNS = 7.66, GRADE_IN = 26, FLAT_OUT = 53, DOWN = 16, END_H = DECK_Y + 1.45; // START: the angle (from south, towards east) where the line begins
const mix = ( a, b, t ) => a + ( b - a ) * t, ease = t => { t = Math.max( 0, Math.min( 1, t ) ); return t * t * ( 3 - 2 * t ); };
const win = ( u, a, b, e = 0.35 ) => ease( ( u - a ) / e ) * ease( ( b - u ) / e ); // 1 between a and b, eased over e turns at both ends
function radius( u ) {

	const q = u * PI * 2;
	let r = mix( 20.5, 27, ease( ( u - 0.12 ) / 0.5 ) );
	r += 5 * win( u, 0.45, 2.5 ) * Math.cos( 2 * q ) + 2.9 * win( u, 2.4, 4.5 ) * Math.cos( 3 * q ) + 1.5 * win( u, 4.4, 6.2 ) * Math.cos( 5 * q );
	r = mix( r, 23.5, ease( ( u - 6.1 ) / 0.7 ) );
	return mix( r, 14.3, ease( ( u - ( OVER - 0.3 ) ) / 0.3 ) );

}

// points 1 m apart: x, y, z, nx, nz (to the outside), w (width), s; C[ 0 ] on the roof, the last one over the terrace
let cache = null;
export function climb() {

	if ( cache ) return cache;
	const raw = []; let s = 0, px, pz;
	for ( let k = 0, n = 24000; k <= n; k ++ ) { const u = k / n * TURNS, a = START + u * PI * 2, r = radius( u ), x = X + Math.sin( a ) * r, z = Z + Math.cos( a ) * r; if ( k ) s += Math.hypot( x - px, z - pz ); raw.push( [ x, z, s, u ] ); px = x; pz = z; }
	const L = s, n = Math.floor( L ), C = [];
	for ( let i = 0, j = 0; i <= n; i ++ ) { while ( j + 1 < raw.length - 1 && raw[ j + 1 ][ 2 ] < i ) j ++; const a = raw[ j ], b = raw[ j + 1 ], t = Math.max( 0, Math.min( 1, ( i - a[ 2 ] ) / ( b[ 2 ] - a[ 2 ] || 1 ) ) ); C.push( { x: mix( a[ 0 ], b[ 0 ], t ), z: mix( a[ 1 ], b[ 1 ], t ), u: mix( a[ 3 ], b[ 3 ], t ), s: i } ); }
	// the climb: level on the roof, an eased grade, level over the railing, then down
	const g = i => ease( ( i - GRADE_IN ) / 24 ) * ease( ( n - FLAT_OUT - i ) / 24 ); let sum = 0; const h = C.map( c => ( sum += g( c.s ) ) );
	const N = C.length, grade = ( END_H - ROOF - 0.05 ) / sum;
	for ( let i = 0; i < N; i ++ ) {

		const a = C[ Math.max( 0, i - 1 ) ], b = C[ Math.min( N - 1, i + 1 ) ], l = Math.hypot( b.x - a.x, b.z - a.z ), c = C[ i ];
		c.tx = ( b.x - a.x ) / l; c.tz = ( b.z - a.z ) / l; c.nx = - c.tz; c.nz = c.tx;
		if ( c.nx * ( c.x - X ) + c.nz * ( c.z - Z ) < 0 ) { c.nx = - c.nx; c.nz = - c.nz; }
		c.y = ROOF + 0.05 + h[ i ] * grade - ( END_H - DECK_Y - 0.06 ) * ease( ( c.s - ( N - 2 - DOWN ) ) / DOWN ); // past the railing down on to the terrace
		c.w = mix( mix( 8, 7, ease( ( c.u - 2 ) / 1 ) ), 4.8, ease( ( c.u - ( OVER - 0.35 ) ) / 0.3 ) );

	}
	// 2 m cells -> the points near them, for the ground
	const grid = new Map();
	C.forEach( ( c, i ) => { const r = c.w / 2 + 1.6; for ( let a = Math.floor( ( c.x - r ) / 2 ); a <= ( c.x + r ) / 2; a ++ ) for ( let b = Math.floor( ( c.z - r ) / 2 ); b <= ( c.z + r ) / 2; b ++ ) { const k = a * 65536 + b; let L = grid.get( k ); if ( ! L ) grid.set( k, L = [] ); L.push( i ); } } );
	return cache = { C, N, L, grid, grade };

}

// the arc [ from, length ] in which the ramp passes over the terrace's railing (angle from south towards east, as three's cylinders count)
export const RAIL_LOW = ( () => { const { C } = climb(), I = C.filter( c => { const r = Math.hypot( c.x - X, c.z - Z ); return c.y > DECK_Y + 0.5 && r - c.w / 2 < 17.6 && r + c.w / 2 > 16.75; } ), a = START + I[ 0 ].u * PI * 2, b = START + I[ I.length - 1 ].u * PI * 2; return [ a % ( PI * 2 ), b - a ]; } )();

export const BANK = 0.05; // the outer edge lies higher, 5 cm a metre
// the floor reaches this far past the painted kerb's outer face: a tyre half over the edge still stands on it
export const LIP = 0.2;
// the slope of the ramp where rampY last found it (the normal, up): read it straight after rampY
export const slope = { x: 0, y: 1, z: 0 };
// the ramp under yRef at x, z: its height, or null (the highest turn that is not over the wheel)
export function rampY( x, z, yRef ) {

	const { C, N, grid } = climb(), L = grid.get( Math.floor( x / 2 ) * 65536 + Math.floor( z / 2 ) );
	if ( ! L ) return null;
	let best = null;
	for ( let q = 0; q < L.length; ) {

		// one turn of the spiral at a time: the list runs up it, a break in the numbers is the next turn
		let e = q, bi = - 1, bd = 1e9;
		do { const c = C[ L[ e ] ], d = ( c.x - x ) ** 2 + ( c.z - z ) ** 2; if ( d < bd ) { bd = d; bi = L[ e ]; } e ++; } while ( e < L.length && L[ e ] - L[ e - 1 ] < 20 );
		q = e;
		const c = C[ bi ], dx = x - c.x, dz = z - c.z, al = dx * c.tx + dz * c.tz, la = dx * c.nx + dz * c.nz;
		if ( Math.abs( la ) > c.w / 2 + LIP || ( bi === 0 || bi === N - 1 ) && Math.abs( al ) > 0.6 ) continue;
		const o = C[ Math.max( 0, Math.min( N - 1, bi + ( al > 0 ? 1 : - 1 ) ) ) ], f = Math.min( 1, Math.abs( al ) ), bank = BANK * ease( ( c.s - 20 ) / 30 ) * ease( ( N - 26 - c.s ) / 25 );
		const y = c.y + ( o.y - c.y ) * f + la * bank;
		if ( y < yRef + 0.75 && ( best === null || y > best ) ) {

			best = y;
			// up the line and across it (the bank); from the ramp itself, never from points beside it
			const g = ( o.y - c.y ) * ( al > 0 ? 1 : - 1 ), gx = c.tx * g + c.nx * bank, gz = c.tz * g + c.nz * bank, l = Math.hypot( gx, 1, gz );
			slope.x = - gx / l; slope.y = 1 / l; slope.z = - gz / l;

		}

	}
	return best;

}

// where along the ramp a car is, searched round the last place
export function along( x, y, z, last = 0 ) {

	const { C, N } = climb(); let b = last, bd = 1e9;
	for ( let i = Math.max( 0, last - 40 ); i < Math.min( N, last + 60 ); i ++ ) { const c = C[ i ], d = ( c.x - x ) ** 2 + ( c.z - z ) ** 2 + 0.3 * ( c.y - y ) ** 2; if ( d < bd ) { bd = d; b = i; } }
	return b;

}

export const PILLAR = [ 8279.3, - 3970.7 ]; // the round plaza at the tower's foot: the event's light pillar
export const onTerrace = p => p.y > DECK_Y - 1 && Math.hypot( p.x - X, p.z - Z ) < 17.1;

// the course for the game's timed mode (modes.js circuit: one open run, the clock stops when the car stands still on the terrace)
export function towerTracks() {

	const { C, N, L } = climb(), pts = []; for ( const c of C ) if ( c.s % 3 === 0 || c.s === N - 1 ) pts.push( c.x, c.z, c.y );
	const n = pts.length / 3, gates = [ 6 ]; for ( let k = 24; k < n - 22; k += 20 ) gates.push( k ); gates.push( n - 5 );
	return [ { id: 'vigur-trepijooks', name: 'Teletorni trepijooks', len: Math.round( L ), pts, gates, gw: 7, gh: 4, noArrows: true, gym: true, open: true, tower: true, pillar: PILLAR,
		intro: 'Sõida mööda spiraalrampi 175 m kõrgusele terrassile: 916 astet, iga triip on üks aste\nVõid üle ääre kukkuda: kukkumine viib viimasesse väravasse ja maksab 5 sekundit\nViies kukkumine: uuesti algusest\nÜleval pidurda: kell seisab, kui auto terrassil seisab' } ];

}
