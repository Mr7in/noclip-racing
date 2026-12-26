// The main railway lines for the street builder, the world and the trains: where the rails lie and how high, what their bank covers, when each
// train is where. No scene and no mesh (src/place-rules.js); src/railway.js draws it. .claude/rules/places/railway.md.
// Data: public/rail.bin and src/rail-lines.json (scripts/rail/build.py). A line is a point every ~12.5 m: x, z, the rail head's height, how the
// bank ends on each side, flags (1 another line has the same rails here, 2 on a bridge structures.js draws, 4 at a level crossing).
import META from './rail-lines.json';

export const HEAD = 0.2;                 // the rail head over the ballast's top
export const HALF = 1.8, SLOPE = 1 / 1.6; // the ballast's flat top, half; what the bank falls a metre
export const LINES = [];
const CELL = 25, GRID = new Map(), key = ( a, b ) => a * 65536 + b;
let ready = null;

export function decodeRail( buf ) {

	const dv = new DataView( buf ); let o = 8;
	for ( const m of META.lines ) {

		const n = dv.getUint32( o, true ); o += 4;
		const P = new Float64Array( n * 2 ), y = new Float32Array( n ), side = new Float32Array( n * 2 ), f = new Uint8Array( n ), S = new Float64Array( n );
		for ( let i = 0; i < n * 2; i ++, o += 4 ) P[ i ] = dv.getInt32( o, true ) / 100;
		for ( let i = 0; i < n; i ++, o += 2 ) y[ i ] = dv.getInt16( o, true ) / 100;
		for ( let i = 0; i < n * 2; i ++, o ++ ) side[ i ] = dv.getInt8( o ) / 8;
		for ( let i = 0; i < n; i ++, o ++ ) f[ i ] = dv.getUint8( o );
		o = o + 3 & ~ 3;
		for ( let i = 1; i < n; i ++ ) S[ i ] = S[ i - 1 ] + Math.hypot( P[ i * 2 ] - P[ i * 2 - 2 ], P[ i * 2 + 1 ] - P[ i * 2 - 1 ] );
		const L = { ...m, li: LINES.length, n, P, y, side, f, S, L: S[ n - 1 ], rb: m.id.startsWith( 'rb' ), run: ! /^[br]/.test( m.id ) }; // (run: Elron's trains use it)
		 LINES.push( L );
		for ( let i = 0; i + 1 < n; i ++ ) { const k = key( Math.floor( ( P[ i * 2 ] + P[ i * 2 + 2 ] ) / 2 / CELL ) + 4096, Math.floor( ( P[ i * 2 + 1 ] + P[ i * 2 + 3 ] ) / 2 / CELL ) + 4096 ); let g = GRID.get( k ); if ( ! g ) GRID.set( k, g = [] ); g.push( L.li, i ); }

	}

}
export const loadRail = () => ready || ( ready = fetch( './rail.bin' ).then( r => r.ok ? r.arrayBuffer() : Promise.reject( r.status ) ).then( decodeRail ).catch( e => console.warn( 'rail', e ) ) );

// every line's stretch within r (at most 18 m) of a point: f( line, i, t along it, metres to its right, the rail head's height )
function each( x, z, r, f ) {

	const a = Math.floor( x / CELL ) + 4096, b = Math.floor( z / CELL ) + 4096;
	for ( let u = a - 1; u <= a + 1; u ++ ) for ( let v = b - 1; v <= b + 1; v ++ ) {

		const g = GRID.get( key( u, v ) ); if ( ! g ) continue;
		for ( let q = 0; q < g.length; q += 2 ) {

			const L = LINES[ g[ q ] ], i = g[ q + 1 ], P = L.P, ax = P[ i * 2 ], az = P[ i * 2 + 1 ], dx = P[ i * 2 + 2 ] - ax, dz = P[ i * 2 + 3 ] - az, l2 = dx * dx + dz * dz;
			const t = ( ( x - ax ) * dx + ( z - az ) * dz ) / l2; if ( t < - 0.02 || t > 1.02 ) continue;
			const o = ( ( z - az ) * dx - ( x - ax ) * dz ) / Math.sqrt( l2 ); if ( Math.abs( o ) > r ) continue;
			f( L, i, t, o, L.y[ i ] + ( L.y[ i + 1 ] - L.y[ i ] ) * t );

		}

	}

}
export { each as onLines };
// how far the nearest main track is (Infinity past r)
export function railDist( x, z, r = 12 ) { let d = Infinity; if ( LINES.length ) each( x, z, r, ( L, i, t, o ) => { d = Math.min( d, Math.abs( o ) ); } ); return d; }

// what a car stands on: the ballast's top, the rails' heads on it, the slope beside it, a bridge's deck from parapet to parapet (only for who is up there: yRef);
// null off it. At a level crossing too: the bed is drawn there up to the street's edge, and the street, level with the rails' heads, lies 0.2 m over it (without it a car stood half a metre
// inside the ballast beside every crossing, 26 Dec 2026)
export function railTop( x, z, yRef ) {

	if ( ! LINES.length ) return null;
	let top = null;
	each( x, z, 17, ( L, i, t, o, y ) => {

		const deck = L.f[ i ] & 2 || L.f[ i + 1 ] & 2; if ( deck && ! ( yRef > y - 1.5 ) ) return;
		const a = Math.abs( o ), e = o < 0 ? 0 : 1, s0 = L.side[ i * 2 + e ], s1 = L.side[ i * 2 + 2 + e ];
		// the bank's edge runs from one point's to the next one's; between the bank's end and the deck it is the deck's
		const s = deck ? L.f[ i ] & 2 ? s0 : s1 : s0 > 0 === s1 > 0 ? s0 + ( s1 - s0 ) * t : t < 0.5 ? s0 : s1;
		if ( s < 0 ? a > - s + 0.3 : a > s ) return;
		let h = y - HEAD + ( deck ? 0.03 : 0 ) - ( a > HALF && ! deck ? Math.min( ( a - HALF ) * SLOPE, s < 0 ? 0.4 : 99 ) : 0 );
		const d = Math.abs( a - L.g / 2 - 0.036 ); if ( d < 0.14 ) h += 0.05 * 0.5 * ( 1 + Math.cos( Math.PI * d / 0.14 ) );
		if ( top === null || h > top ) top = h;

	} );
	return top;

}

// how high the open ground beside and under a line may stand: a hand below the ballast to 4.4 m from the track's middle, then up a cutting's slope of 1 : 1.2. The map build's terrain is only
// brought down between crossings and bridges (eachBed: the streets there take their height from its nodes), so beside every crossing and behind some bridges the meadow lay over the rails
// (26 Dec 2026). railway.js asks this for the ground that is seen and for the one a car stands on, never for a street.
export function railCut( x, z ) {

	if ( ! LINES.length ) return null; let c = null;
	each( x, z, 15, ( L, i, t, o, y ) => { const h = y - HEAD - 0.07 + Math.max( 0, Math.abs( o ) - 4.4 ) / 1.2; if ( c === null || h < c ) c = h; } );
	return c;

}

// no tree, lamp or fence on the bed (3.6 m each side)
export const railClear = ( x, z, m = 3.6 ) => LINES.length > 0 && railDist( x, z, m ) <= m;

// the map's own rails where a main line lies are not drawn twice. At Ülemiste the map has the tracks of the building time: there all of them go
const YARD = [ 2700, 1395, 3700, 1482 ];
export function trimRails( d ) {

	if ( ! LINES.length || ! d || ! d.r || ! d.r.length || d.railsTrim ) return;
	d.railsTrim = true;
	const out = [];
	for ( const p of d.r ) {

		if ( p[ 1 ] ) { out.push( p ); continue; }
		let cur = null, cut = false; const keep = [];
		const end = () => { if ( cur && cur.length >= 4 ) keep.push( [ p[ 0 ], p[ 1 ], ...cur ] ); cur = null; };
		for ( let k = 2; k + 3 < p.length; k += 2 ) {

			const ax = p[ k ], az = p[ k + 1 ], bx = p[ k + 2 ], bz = p[ k + 3 ], n = Math.max( 1, Math.ceil( Math.hypot( bx - ax, bz - az ) / 8 ) );
			for ( let j = 0; j < n; j ++ ) {

				const x0 = ax + ( bx - ax ) * j / n, z0 = az + ( bz - az ) * j / n, x1 = ax + ( bx - ax ) * ( j + 1 ) / n, z1 = az + ( bz - az ) * ( j + 1 ) / n, x = ( x0 + x1 ) / 2, z = ( z0 + z1 ) / 2;
				if ( x > YARD[ 0 ] && x < YARD[ 2 ] && z > YARD[ 1 ] && z < YARD[ 3 ] || railDist( x, z, 1.5 ) < 1.5 ) { end(); cut = true; continue; }
				if ( ! cur ) cur = [ x0, z0 ]; if ( j + 1 === n || cut ) cur.push( x1, z1 );

			}

		}
		end();
		if ( cut ) out.push( ...keep ); else out.push( p );

	}
	d.r = out;

}

// The terrain under the bed: heaps of the building time and banks of roads the line passes through come down under the ballast. `at( x, z )` -> node ids are world.js's
// business: this walks the lines through a tile and calls f( x, z, height ) for the points of a 2.5 m grid it owns.
export function eachBed( x0, z0, x1, z1, f ) {

	for ( const L of LINES ) for ( let i = 0; i < L.n; i ++ ) {

		const x = L.P[ i * 2 ], z = L.P[ i * 2 + 1 ];
		if ( x < x0 - 20 || x > x1 + 20 || z < z0 - 20 || z > z1 + 20 || L.f[ i ] & 7 || i + 1 >= L.n || L.f[ i + 1 ] & 6 || i && L.f[ i - 1 ] & 6 ) continue;
		f( x, z, L.P[ i * 2 + 2 ], L.P[ i * 2 + 3 ], L.y[ i ], L.y[ i + 1 ] );

	}

}

// ---------- the trains ----------
// Every client works out the same trains from the clock: a plan that repeats every PERIOD seconds, so what one player meets at a crossing the others see too.
// A run: along a line from one end to the other with a halt at every stop: pulls away and brakes at ACC, never over VMAX.
const VMAX = 25, ACC = 0.7;
export const TRAIN = 61, PERIOD = 2880, HALT = 24, TURN = 210; // a train's length; the plan's length (48 min); a halt at a stop; at the ends
const line = id => LINES.find( L => L.id === id );
function run( id, from = null ) { // [ line, legs [ t0, t1, s0, s1, v ], the time it takes ]

	const L = line( id ), m = TRAIN / 2 + 3;
	const stops = META.stops[ id ].map( q => Math.max( m, Math.min( L.L - m, q[ 0 ] ) ) ).filter( ( s, i, A ) => ! i || s - A[ i - 1 ] > 150 );
	const off = id === 'ei' ? [ - 80, ...stops ] : id === 'eo' ? [ ...stops, L.L + 80 ] : stops, G = []; let t = 0; // (the east end is the map's edge: in from beyond it and out again)
	if ( from !== null ) { while ( off.length && off[ 0 ] < from + 150 ) off.shift(); off.unshift( from ); }
	if ( off[ off.length - 1 ] < L.L - m - 100 ) off.push( L.L - m );
	for ( let i = 0; i + 1 < off.length; i ++ ) { const D = off[ i + 1 ] - off[ i ], v = Math.min( VMAX, Math.sqrt( ACC * D ) ), T = D / v + v / ACC; G.push( [ t, t + T, off[ i ], off[ i + 1 ], v ] ); t += T + ( i + 2 < off.length ? HALT : 0 ); }
	return { L, G, T: t, s0: off[ 0 ], s1: off[ off.length - 1 ] };

}
export const along = ( R, t ) => { // place and speed on a run

	for ( const [ a, b, s0, s1, v ] of R.G ) { if ( t < a ) return [ s0, 0 ]; if ( t > b ) continue; const u = t - a, w = b - t, r = v / ACC; return u < r ? [ s0 + ACC * u * u / 2, ACC * u ] : w < r ? [ s1 - ACC * w * w / 2, ACC * w ] : [ s0 + v * ( u - r / 2 ), v ]; }
	return [ R.s1, 0 ];

};
// a run between two named stops of a line with the halts between them (src/railrace.js)
export function tripOf( id, from, to ) {

	const S = META.stops[ id ], a = S.findIndex( q => q[ 1 ] === from ), b = S.findIndex( q => q[ 1 ] === to ), off = S.slice( a, b + 1 ).map( q => q[ 0 ] ), G = []; let t = 3; // (three seconds for the doors)
	for ( let i = 0; i + 1 < off.length; i ++ ) { const D = off[ i + 1 ] - off[ i ], v = Math.min( VMAX, Math.sqrt( ACC * D ) ), T = D / v + v / ACC; G.push( [ t, t + T, off[ i ], off[ i + 1 ], v ] ); t += T + ( i + 2 < off.length ? HALT : 0 ); }
	return { L: line( id ), G, T: t, s0: off[ 0 ], s1: off[ off.length - 1 ] };

}
let PLAN = null;
// [ seconds into the period a train enters in the east, through to Paldiski ]: found by scripts/rail/test.mjs --search, no two trains meet on one track
export const STARTS = [ [ 0, true ], [ 480, false ], [ 945, false ], [ 1440, false ], [ 1920, false ] ];
export function plan() {

	if ( PLAN || ! LINES.length ) return PLAN;
	const ei = run( 'ei' ), wo = run( 'wo' ), wi = run( 'wi' ), wk = run( 'wk' ), eo = run( 'eo' );
	// back from Keila: the inbound run from its halt there
	const p = pointAt( wk.L, wk.s1, [] ), W = wi.L; let s0 = 0, best = 1e9; for ( let i = 0; i + 1 < W.n; i ++ ) for ( let t = 0; t < 1; t += 0.05 ) { const d = Math.hypot( W.P[ i * 2 ] + ( W.P[ i * 2 + 2 ] - W.P[ i * 2 ] ) * t - p[ 0 ], W.P[ i * 2 + 1 ] + ( W.P[ i * 2 + 3 ] - W.P[ i * 2 + 1 ] ) * t - p[ 2 ] ); if ( d < best ) { best = d; s0 = W.S[ i ] + ( W.S[ i + 1 ] - W.S[ i ] ) * t; } }
	const wb = run( 'wi', s0 );
	const trip = Q => { let t = 0; const O = Q.map( R => { const o = [ t, R ]; t += R.T + TURN; return o; } ); return { O, T: t - TURN }; };
	return PLAN = { far: trip( [ ei, wo, wi, eo ] ), near: trip( [ ei, wk, wb, eo ] ) };

}
// f( id, line, s of the train's middle, v, direction along the line ) for every train that is somewhere at `now` (seconds)
export function trainsAt( now, f, starts = STARTS ) {

	const Q = plan(); if ( ! Q ) return;
	starts.forEach( ( [ off, far ], n ) => {

		const J = far ? Q.far : Q.near; let k = Math.floor( ( now - off ) / PERIOD );
		for ( let t = now - off - k * PERIOD; t < J.T; t += PERIOD, k -- ) {

			let o = J.O[ 0 ]; for ( const q of J.O ) if ( q[ 0 ] <= t ) o = q;
			const [ s, v ] = along( o[ 1 ], t - o[ 0 ] ); f( n + ( k % 64 ) * 16, o[ 1 ].L, s, v );

		}

	} );

}
// a point of a line: into `out` [ x, y, z ]; past its ends straight on
export function pointAt( L, s, out ) {

	let i = Math.max( 0, Math.min( L.n - 2, Math.floor( s / L.L * ( L.n - 1 ) ) ) );
	while ( i > 0 && L.S[ i ] > s ) i --; while ( i < L.n - 2 && L.S[ i + 1 ] < s ) i ++;
	const t = ( s - L.S[ i ] ) / ( L.S[ i + 1 ] - L.S[ i ] ), P = L.P, h = Math.max( 0, Math.min( 1, t ) );
	out[ 0 ] = P[ i * 2 ] + ( P[ i * 2 + 2 ] - P[ i * 2 ] ) * t; out[ 1 ] = L.y[ i ] + ( L.y[ i + 1 ] - L.y[ i ] ) * h; out[ 2 ] = P[ i * 2 + 1 ] + ( P[ i * 2 + 3 ] - P[ i * 2 + 1 ] ) * t; return out;

}
// level crossings with a street a car drives: [ x, z, half width ]
export const CROSSINGS = META.x;
// the same as places, one a street: [ x, z, the street's direction, half its width, the outer tracks along it, height, barriers, lines ] (src/crossings.js)
export const SITES = META.sites;
