// The game's own 2D map (Martin, 19 Dec 2026: "variant 1", the Asfalt style, dark and light): tiles drawn from the built city's
// own data (public/map2d, scripts/map2d/build.py) instead of the Maa- ja Ruumiamet photo tiles. The tile grid, the zoom levels
// and the cache in map.js are the old ones; only where a tile's picture comes from changed. This file reads the data and draws
// one 256 px tile; it runs in a worker (map2d-worker.js) so a tile never costs the game a frame, and on the main thread only
// where there is no OffscreenCanvas.

export const GRID_E = 40500, GRID_N = 5993000, RES0 = 4000, OE = 542000, ON = 6589000;
export const TILE = 256;

// Asfalt: a calm navigation map, the street hierarchy by lightness, main roads in the game's yellow
export const THEMES = {
	dark: { bg: '#14171c', water: '#0f1d2c', island: '#1d2128', walk: '#1f242b', park: '#191d23', plaza: '#22272e', bld: [ [ 42, 47, 55 ], [ 58, 65, 76 ] ], bldLine: '#454d59',
		svc: '#343a43', st: '#59616d', main: '#f0a928', casing: '#0c0e12', path: '#3d444e', tree: 'rgba(46,92,62,.55)', canopy: 'rgba(40,80,54,.5)', rail: '#7c8592', txt: '#dfe4ea', halo: '#14171c', num: '#8a93a0' },
	light: { bg: '#eceef1', water: '#bcd3e6', island: '#e2e5e9', walk: '#f6f7f8', park: '#e3e6ea', plaza: '#f1f2f4', bld: [ [ 214, 218, 224 ], [ 185, 192, 202 ] ], bldLine: '#aab2bd',
		svc: '#ffffff', st: '#ffffff', main: '#ffc247', casing: '#b4bbc5', path: '#c3c9d1', tree: 'rgba(110,170,120,.45)', canopy: 'rgba(120,175,128,.4)', rail: '#6b7480', txt: '#1e2329', halo: '#eceef1', num: '#6c7581' },
};

let base = './map2d/';
export const setBase = b => { base = b; };

// ---- data ----
// A file is an Int16 stream: 0x324d, version, then buckets ( 9, bx, by ) of records (scripts/map2d/build.py has the list).
// Every bucket becomes a few Path2D in metres from the file's north-west corner.
function parse( buf, unit, size, rows ) {

	const a = new Int16Array( buf );
	if ( a[ 0 ] !== 0x324d ) throw new Error( 'map2d: not a map file' );
	const out = [];
	let b = null, i = 2;
	const ring = ( p, n, close ) => { p.moveTo( a[ i ] * unit, a[ i + 1 ] * unit ); for ( let k = 1; k < n; k ++ ) p.lineTo( a[ i + k * 2 ] * unit, a[ i + k * 2 + 1 ] * unit ); if ( close ) p.closePath(); i += n * 2; };
	const rings = p => { const nr = a[ i ++ ]; for ( let r = 0; r < nr; r ++ ) { const n = a[ i ++ ]; ring( p, n, true ); } };
	while ( i < a.length ) {

		const t = a[ i ++ ];
		if ( t === 9 ) {

			const bx = a[ i ++ ], by = a[ i ++ ];
			// the bucket's box in metres from the file's corner: x east, z south; by counts north
			b = { x: bx * size, z: ( rows - 1 - by ) * size, s: size, ways: new Map(), areas: {}, bld: [], trees: null, canopy: null, rails: null, water: null, nums: [] };
			out.push( b );
			continue;

		}

		if ( t === 1 ) { const cls = a[ i ++ ], w = a[ i ++ ] / 4, n = a[ i ++ ], key = cls * 1000 + Math.round( w * 2 ); let g = b.ways.get( key ); if ( ! g ) b.ways.set( key, g = { cls, w, p: new Path2D() } ); ring( g.p, n, false ); }
		else if ( t === 2 ) { const ty = a[ i ++ ], n = a[ i ++ ]; ring( b.areas[ ty ] || ( b.areas[ ty ] = new Path2D() ), n, true ); }
		else if ( t === 3 ) { const hb = a[ i ++ ]; rings( b.bld[ hb ] || ( b.bld[ hb ] = new Path2D() ) ); }
		else if ( t === 4 ) {

			const n = a[ i ++ ], p = b.trees || ( b.trees = new Path2D() );
			for ( let k = 0; k < n; k ++ ) { const v = a[ i ++ ] | ( a[ i ++ ] << 15 ), x = b.x + ( v & 511 ) / 2, z = b.z + ( ( v >> 9 ) & 511 ) / 2, r = 1 + ( ( v >> 18 ) & 15 ) / 2; p.moveTo( x + r, z ); p.arc( x, z, r, 0, 6.3 ); }

		}
		else if ( t === 5 ) { const n = a[ i ++ ]; ring( b.rails || ( b.rails = new Path2D() ), n, false ); }
		else if ( t === 6 ) rings( b.water || ( b.water = new Path2D() ) );
		else if ( t === 7 ) { const x = a[ i ++ ] * unit, z = a[ i ++ ] * unit, L = a[ i ++ ]; let s = ''; for ( let k = 0; k < L; k ++ ) s += String.fromCharCode( a[ i ++ ] ); b.nums.push( [ x, z, s ] ); }
		else if ( t === 8 ) rings( b.canopy || ( b.canopy = new Path2D() ) );
		else throw new Error( 'map2d: record ' + t );

	}

	for ( const q of out ) q.ways = [ ...q.ways.values() ].sort( ( m, n ) => m.cls - n.cls || m.w - n.w );
	return out;

}

const files = new Map(); // url -> Promise< { x0, z0, buckets } | null >, most recently used last
function file( name, x0, z0, unit, size, rows, keep ) {

	let f = files.get( name );
	if ( f ) { files.delete( name ); files.set( name, f ); return f; }
	f = fetch( base + name ).then( r => r.ok ? r.arrayBuffer() : null ).then( buf => buf ? { x0, z0, buckets: parse( buf, unit, size, rows ) } : null ).catch( () => { files.delete( name ); return null; } );
	files.set( name, f );
	// (the overview and the index are never dropped: they are small and every far zoom needs them)
	if ( keep ) { let n = 0; for ( const k of files.keys() ) if ( k[ 0 ] === name[ 0 ] ) n ++; if ( n > keep ) for ( const k of files.keys() ) if ( k[ 0 ] === name[ 0 ] ) { files.delete( k ); break; } }
	return f;

}

let index = null;
const overview = () => ( index || ( index = fetch( base + 'index.json' ).then( r => r.json() ) ) ).then( I => {

	const [ x0, z0, , Y0 ] = I.o, rows = Math.round( ( ON - z0 - GRID_N ) / 4000 ) - Y0;
	return file( 'o.bin', x0, z0, 2, 4000, rows, 0 );

} ).catch( () => null );

// the files under a box of world metres, for a level: 'd' 1 km files, 'm' 4 km files, 'o' the one overview
function filesFor( level, x0, z0, x1, z1 ) {

	if ( level === 'o' ) return [ overview() ];
	const S = level === 'd' ? 1000 : 4000, out = [];
	const i0 = Math.floor( ( x0 + OE - GRID_E ) / S ), i1 = Math.floor( ( x1 + OE - GRID_E ) / S ), j0 = Math.floor( ( ON - z1 - GRID_N ) / S ), j1 = Math.floor( ( ON - z0 - GRID_N ) / S );
	for ( let i = i0; i <= i1; i ++ ) for ( let j = j0; j <= j1; j ++ ) out.push( level === 'd'
		? file( `d_${i}_${j}.bin`, GRID_E + i * S - OE, ON - ( GRID_N + j * S + S ), 0.25, 250, 4, 48 )
		: file( `m_${i}_${j}.bin`, GRID_E + i * S - OE, ON - ( GRID_N + j * S + S ), 1, 1000, 4, 16 ) );
	return out;

}

// ---- one tile ----
const levelOf = z => z >= 11 ? 'd' : z >= 9 ? 'm' : 'o';
const mix = ( A, B, t ) => `rgb(${ [ 0, 1, 2 ].map( k => Math.round( A[ k ] + ( B[ k ] - A[ k ] ) * t ) ).join( ',' ) })`;

// Draws tile ( z, x, y ) of the L-EST tile grid into a canvas made by `make( w, h )`.
// Resolves to { canvas, nums } or null when there is nothing under the tile (the map's background shows).
export async function renderTile( theme, z, tx, ty, make ) {

	const C = THEMES[ theme ] || THEMES.dark, level = levelOf( z );
	const tileM = RES0 / 2 ** z * TILE, s = TILE / tileM; // px per metre
	const X0 = GRID_E + tx * tileM - OE, Z0 = ON - ( GRID_N + ( ty + 1 ) * tileM ), X1 = X0 + tileM, Z1 = Z0 + tileM;
	const pad = level === 'd' ? 10 : level === 'm' ? 14 : 30;
	const F = ( await Promise.all( filesFor( level, X0 - pad, Z0 - pad, X1 + pad, Z1 + pad ) ) ).filter( Boolean );
	const B = []; // [ bucket, file ]
	for ( const f of F ) for ( const b of f.buckets ) { const bx = f.x0 + b.x, bz = f.z0 + b.z; if ( bx < X1 + pad && bx + b.s > X0 - pad && bz < Z1 + pad && bz + b.s > Z0 - pad ) B.push( [ b, f ] ); }
	if ( ! B.length ) return null;
	const canvas = make( TILE, TILE ), g = canvas.getContext( '2d' );
	g.fillStyle = C.bg; g.fillRect( 0, 0, TILE, TILE );
	g.lineJoin = g.lineCap = 'round';
	const px = n => n / s; // n pixels in metres
	const each = fn => { for ( const [ b, f ] of B ) { g.setTransform( s, 0, 0, s, ( f.x0 - X0 ) * s, ( f.z0 - Z0 ) * s ); fn( b ); } };
	const fill = ( col, get, rule ) => { g.fillStyle = col; each( b => { const p = get( b ); if ( p ) g.fill( p, rule || 'nonzero' ); } ); };

	fill( C.water, b => b.water, 'evenodd' );
	if ( level === 'd' ) {

		for ( const [ t, col ] of [ [ 0, C.park ], [ 3, C.park ], [ 1, C.plaza ], [ 5, C.walk ], [ 6, C.walk ], [ 2, C.island ] ] ) fill( col, b => b.areas[ t ] );
		fill( C.canopy, b => b.canopy, 'evenodd' );
		fill( C.tree, b => b.trees );

	}

	// streets: every casing first, then the fills class by class, so a main road lies over a side street
	const colOf = [ C.path, C.svc, C.st, C.main ];
	const minW = level === 'd' ? [ 0.8, 1.2, 2, 3.2 ] : level === 'm' ? [ 0, 0.7, 1.4, 2.6 ] : z >= 7 ? [ 0, 0, 0.9, 2.2 ] : [ 0, 0, 0.5, 1.6 ];
	const wOf = q => Math.max( q.w, px( minW[ q.cls ] ) );
	if ( z >= 7 ) { g.strokeStyle = C.casing; each( b => { for ( const q of b.ways ) if ( q.cls > 0 && ! ( level === 'o' && q.cls < 3 ) ) { g.lineWidth = wOf( q ) + px( level === 'd' ? 2.4 : 1.6 ); g.stroke( q.p ); } } ); }
	if ( level === 'd' ) fill( C.st, b => b.areas[ 4 ] );
	for ( let cls = 0; cls <= 3; cls ++ ) each( b => {

		for ( const q of b.ways ) {

			if ( q.cls !== cls ) continue;
			if ( cls === 0 ) { if ( s < 0.5 ) continue; g.strokeStyle = C.path; g.lineWidth = px( 1.1 ); g.setLineDash( [ px( 3 ), px( 3 ) ] ); g.stroke( q.p ); g.setLineDash( [] ); continue; }
			g.strokeStyle = colOf[ cls ]; g.lineWidth = wOf( q ); g.stroke( q.p );

		}

	} );
	g.strokeStyle = C.rail; g.lineWidth = px( level === 'o' ? 1 : 1.4 ); g.setLineDash( [ px( 6 ), px( 4 ) ] ); each( b => { if ( b.rails ) g.stroke( b.rails ); } ); g.setLineDash( [] );
	// buildings: lighter the taller, a thin outline once it can be seen
	if ( level !== 'o' ) for ( let h = 0; h < 6; h ++ ) {

		g.fillStyle = mix( C.bld[ 0 ], C.bld[ 1 ], h / 5 ); g.strokeStyle = C.bldLine; g.lineWidth = px( 0.7 );
		each( b => { const p = b.bld[ h ]; if ( ! p ) return; g.fill( p, 'evenodd' ); if ( s > 0.45 ) g.stroke( p ); } );

	}

	// house numbers go back as text for the map to draw over the tiles (text in a tile would be cut at its edge)
	const nums = [];
	if ( z >= 14 ) for ( const [ b, f ] of B ) for ( const n of b.nums ) { const x = f.x0 + n[ 0 ], zz = f.z0 + n[ 1 ]; if ( x >= X0 && x < X1 && zz >= Z0 && zz < Z1 ) nums.push( [ x + OE, ON - zz, n[ 2 ] ] ); }
	return { canvas, nums };

}
