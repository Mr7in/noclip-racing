// Tallink's three ferries at the D-terminal, drawn from nothing: Megastar, MyStar, Baltic Queen -> public/models/ship_<id>.glb
// There is no model of them on Sketchfab (26 Dec 2026). Measured off side-on photographs on Wikimedia Commons (looked at only, nothing of them is
// in the files): Megastar 2 July 2022 (AleWi), MyStar 6 Aug 2024 (VynedJ), Baltic Queen off Tallinn and at her quay (15 Sep 2022, AleWi).
// Frame: bow +x, y = 0 the waterline, metres. One mesh, one 2048 x 512 picture (the side seen square on, laid on by x and y; below it the stern,
// the names and plain colours). Names are plain type, the company's emblem and script lettering are not drawn.
//   node scripts/models/build-ferries.mjs [id ...]   (npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp)
import fs from 'fs';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder } );

const TW = 2048, TH = 512, K = TW / 214, TOP = 40, lerp = ( a, b, t ) => a + ( b - a ) * t;
const X = x => ( x + 107 ) * K, Y = y => ( TOP - y ) * K;
// piecewise linear through [ in, out ] pairs
const pw = ( ...T ) => v => { if ( v <= T[ 0 ][ 0 ] ) return T[ 0 ][ 1 ]; for ( let i = 1; i < T.length; i ++ ) if ( v <= T[ i ][ 0 ] ) return lerp( T[ i - 1 ][ 1 ], T[ i ][ 1 ], ( v - T[ i - 1 ][ 0 ] ) / ( T[ i ][ 0 ] - T[ i - 1 ][ 0 ] ) ); return T[ T.length - 1 ][ 1 ]; };

// ---------- the picture ----------
const SW = [ 'white', 'deck', 'glass', 'black', 'a', 'b', 'boat', 'grey', 'navy', 'boot' ]; // plain colours, 34 px squares
const swUV = n => [ ( 624 + SW.indexOf( n ) * 36 + 17 ) / TW, ( 412 + 17 ) / TH ];
const STERN = [ 474, 410, 144, 100 ], NAME = [ 2, 412, 466, 58 ], SMALL = [ 2, 474, 200, 34 ];
const smooth = P => { // Catmull-Rom through the points, as many as needed
	const o = []; for ( let i = 0; i < P.length - 1; i ++ ) { const p = [ P[ Math.max( 0, i - 1 ) ], P[ i ], P[ i + 1 ], P[ Math.min( P.length - 1, i + 2 ) ] ]; for ( let k = 0; k < 10; k ++ ) { const t = k / 10; o.push( p[ 0 ].map( ( _, d ) => 0.5 * ( 2 * p[ 1 ][ d ] + ( p[ 2 ][ d ] - p[ 0 ][ d ] ) * t + ( 2 * p[ 0 ][ d ] - 5 * p[ 1 ][ d ] + 4 * p[ 2 ][ d ] - p[ 3 ][ d ] ) * t * t + ( 3 * p[ 1 ][ d ] - p[ 0 ][ d ] - 3 * p[ 2 ][ d ] + p[ 3 ][ d ] ) * t ** 3 ) ) ); } } o.push( P[ P.length - 1 ] ); return o; };
const poly = ( P, c ) => `<polygon points="${P.map( p => X( p[ 0 ] ).toFixed( 1 ) + ',' + Y( p[ 1 ] ).toFixed( 1 ) ).join( ' ' )}" fill="${c}"/>`;
// a band along a curve: [ x, y, width ]
const band = ( P, c ) => { const S = smooth( P ), l = [], r = []; S.forEach( ( p, i ) => { const a = S[ Math.max( 0, i - 1 ) ], b = S[ Math.min( S.length - 1, i + 1 ) ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1, nx = - ( b[ 1 ] - a[ 1 ] ) / L, ny = ( b[ 0 ] - a[ 0 ] ) / L, w = Math.max( 0, p[ 2 ] ) / 2; l.push( [ p[ 0 ] + nx * w, p[ 1 ] + ny * w ] ); r.push( [ p[ 0 ] - nx * w, p[ 1 ] - ny * w ] ); } ); return poly( l.concat( r.reverse() ), c ); };
const rect = ( x0, x1, y0, y1, c, r = 0 ) => `<rect x="${X( Math.min( x0, x1 ) ).toFixed( 1 )}" y="${Y( Math.max( y0, y1 ) ).toFixed( 1 )}" width="${( Math.abs( x1 - x0 ) * K ).toFixed( 1 )}" height="${( Math.abs( y1 - y0 ) * K ).toFixed( 1 )}" rx="${( r * K ).toFixed( 1 )}" fill="${c}"/>`;
const row = ( x0, x1, step, y, w, h, c = '#26313c', r = 0.15 ) => { let s = ''; for ( let x = Math.min( x0, x1 ); x <= Math.max( x0, x1 ); x += step ) s += rect( x, x + w, y - h / 2, y + h / 2, c, r ); return s; };
const text = ( t, x, y, h, c, extra = '' ) => `<text x="${x}" y="${y}" font-family="Open Sans, DejaVu Sans" font-weight="700" font-size="${h}" fill="${c}" ${extra}>${t}</text>`;
function picture( S ) {

	const [ sx, sy, sw, sh ] = STERN, C = S.colours;
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${TW}" height="${TH}"><rect width="${TW}" height="${TH}" fill="${C.white}"/>${S.side()}<rect y="408" width="${TW}" height="104" fill="${C.white}"/>` +
		`<svg x="${sx}" y="${sy}" width="${sw}" height="${sh}" viewBox="0 0 144 100">${S.stern()}</svg>` +
		`<svg x="${NAME[ 0 ]}" y="${NAME[ 1 ]}" width="${NAME[ 2 ]}" height="${NAME[ 3 ]}">${S.name()}</svg><svg x="${SMALL[ 0 ]}" y="${SMALL[ 1 ]}" width="${SMALL[ 2 ]}" height="${SMALL[ 3 ]}">${S.small()}</svg>` +
		SW.map( ( n, i ) => `<rect x="${624 + i * 36}" y="412" width="36" height="36" fill="${C[ n ]}"/>` ).join( '' ) + '</svg>';

}

// ---------- the shape ----------
class Mesh {

	constructor() { this.P = []; this.N = []; this.U = []; this.I = []; }
	v( p, n, u ) { this.P.push( ...p ); this.N.push( ...n ); this.U.push( ...u ); return this.P.length / 3 - 1; }
	// a flat face through its corners, wound to look along `out`
	face( Q, out, uv ) {

		const a = Q[ 0 ], n = [ 0, 0, 0 ];
		for ( let i = 1; i < Q.length - 1; i ++ ) { const b = Q[ i ].map( ( v, k ) => v - a[ k ] ), c = Q[ i + 1 ].map( ( v, k ) => v - a[ k ] ); n[ 0 ] += b[ 1 ] * c[ 2 ] - b[ 2 ] * c[ 1 ]; n[ 1 ] += b[ 2 ] * c[ 0 ] - b[ 0 ] * c[ 2 ]; n[ 2 ] += b[ 0 ] * c[ 1 ] - b[ 1 ] * c[ 0 ]; }
		const L = Math.hypot( ...n ); if ( L < 1e-6 ) return;
		const f = n[ 0 ] * out[ 0 ] + n[ 1 ] * out[ 1 ] + n[ 2 ] * out[ 2 ] < 0 ? - 1 : 1, nn = n.map( v => v / L * f ), ids = Q.map( ( p, i ) => this.v( p, nn, typeof uv === 'string' ? swUV( uv ) : uv( p, i ) ) );
		for ( let i = 1; i < Q.length - 1; i ++ ) this.I.push( ids[ 0 ], ...( f > 0 ? [ ids[ i ], ids[ i + 1 ] ] : [ ids[ i + 1 ], ids[ i ] ] ) );

	}
	// a grid of points with shared, smoothed normals; out( p ) says which way is outside
	grid( G, out, uv ) {

		const R = G.length, C = G[ 0 ].length, n = G.map( r => r.map( () => [ 0, 0, 0 ] ) ), T = [];
		for ( let i = 0; i < R - 1; i ++ ) for ( let j = 0; j < C - 1; j ++ ) for ( let q of [ [ [ i, j ], [ i, j + 1 ], [ i + 1, j + 1 ] ], [ [ i, j ], [ i + 1, j + 1 ], [ i + 1, j ] ] ] ) {

			const [ a, b, c ] = q.map( ( [ r, k ] ) => G[ r ][ k ] ), u = b.map( ( v, k ) => v - a[ k ] ), w = c.map( ( v, k ) => v - a[ k ] ), m = [ u[ 1 ] * w[ 2 ] - u[ 2 ] * w[ 1 ], u[ 2 ] * w[ 0 ] - u[ 0 ] * w[ 2 ], u[ 0 ] * w[ 1 ] - u[ 1 ] * w[ 0 ] ];
			if ( Math.hypot( ...m ) < 1e-4 ) continue;
			const o = out( a ); if ( m[ 0 ] * o[ 0 ] + m[ 1 ] * o[ 1 ] + m[ 2 ] * o[ 2 ] < 0 ) { q = [ q[ 0 ], q[ 2 ], q[ 1 ] ]; for ( let k = 0; k < 3; k ++ ) m[ k ] *= - 1; }
			for ( const [ r, k ] of q ) for ( let d = 0; d < 3; d ++ ) n[ r ][ k ][ d ] += m[ d ];
			T.push( q );

		}
		const id = G.map( ( r, i ) => r.map( ( p, j ) => { const L = Math.hypot( ...n[ i ][ j ] ) || 1; return this.v( p, n[ i ][ j ].map( v => v / L ), uv( p ) ); } ) );
		for ( const q of T ) this.I.push( ...q.map( ( [ r, k ] ) => id[ r ][ k ] ) );

	}
	box( x0, x1, y0, y1, z0, z1, uv, top = uv ) { this.frus( [ x0, x1, z0, z1 ], y0, [ x0, x1, z0, z1 ], y1, uv, top ); }
	// a block with its foot rectangle at y0 and its head rectangle at y1
	frus( A, y0, B, y1, uv, top = uv, ends = uv ) {

		const c = ( [ a, b, e, f ], y ) => [ [ a, y, e ], [ b, y, e ], [ b, y, f ], [ a, y, f ] ], a = c( A, y0 ), b = c( B, y1 ), O = [ [ 0, 0, - 1 ], [ 1, 0, 0 ], [ 0, 0, 1 ], [ - 1, 0, 0 ] ];
		for ( let i = 0; i < 4; i ++ ) this.face( [ a[ i ], a[ ( i + 1 ) % 4 ], b[ ( i + 1 ) % 4 ], b[ i ] ], O[ i ], i % 2 ? ends : uv );
		this.face( b, [ 0, 1, 0 ], top );

	}
	tube( a, b, ra, rb, uv, n = 8 ) { const R = ( c, r ) => Array.from( { length: n + 1 }, ( _, i ) => [ c[ 0 ] + Math.cos( i / n * 2 * Math.PI ) * r, c[ 1 ], c[ 2 ] + Math.sin( i / n * 2 * Math.PI ) * r ] ); const A = R( a, ra ), B = R( b, rb ); this.grid( [ A, B ], p => [ p[ 0 ] - a[ 0 ], 0, p[ 2 ] - a[ 2 ] ], () => swUV( uv ) ); this.face( B.slice( 0, n ), [ 0, 1, 0 ], uv ); }
	dome( x, y, z, r, uv ) { const G = []; for ( let i = 0; i <= 4; i ++ ) { const e = - 0.6 + i / 4 * ( Math.PI / 2 + 0.6 ); G.push( Array.from( { length: 9 }, ( _, k ) => [ x + Math.cos( k / 4 * Math.PI ) * Math.cos( e ) * r, y + Math.sin( e ) * r, z + Math.sin( k / 4 * Math.PI ) * Math.cos( e ) * r ] ) ); } this.grid( G, p => [ p[ 0 ] - x, p[ 1 ] - y + 0.01, p[ 2 ] - z ], () => swUV( uv ) ); }
	// a flat strip bent along [ x, y ] points, from z0 to z1, t thick
	arc( P, t, z0, z1, uv ) { const S = smooth( P ).filter( ( _, i ) => i % 3 === 0 ); for ( let i = 0; i < S.length - 1; i ++ ) { const [ a, b ] = [ S[ i ], S[ i + 1 ] ], q = [ [ a[ 0 ], a[ 1 ] ], [ b[ 0 ], b[ 1 ] ], [ b[ 0 ], b[ 1 ] - t ], [ a[ 0 ], a[ 1 ] - t ] ]; for ( const [ z, o ] of [ [ z0, - 1 ], [ z1, 1 ] ] ) this.face( q.map( p => [ ...p, z ] ), [ 0, 0, o ], uv ); this.face( [ [ ...q[ 0 ], z0 ], [ ...q[ 1 ], z0 ], [ ...q[ 1 ], z1 ], [ ...q[ 0 ], z1 ] ], [ 0, 1, 0 ], uv ); this.face( [ [ ...q[ 3 ], z0 ], [ ...q[ 2 ], z0 ], [ ...q[ 2 ], z1 ], [ ...q[ 3 ], z1 ] ], [ 0, - 1, 0 ], uv ); } }
	// a part of the picture as a plate on both sides, readable from either: x0 < x1, z the half beam there
	plate( x0, x1, y0, y1, z, R ) { for ( const s of [ - 1, 1 ] ) this.face( [ [ x0, y0, s * z ], [ x1, y0, s * z ], [ x1, y1, s * z ], [ x0, y1, s * z ] ], [ 0, 0, s ], ( p, i ) => { const u = i === 1 || i === 2 ? 1 : 0, v = i > 1 ? 0 : 1, uu = s > 0 ? u : 1 - u; return [ ( R[ 0 ] + 1 + uu * ( R[ 2 ] - 2 ) ) / TW, ( R[ 1 ] + 1 + v * ( R[ 3 ] - 2 ) ) / TH ]; } ); }

	// a body between two ends that slope with the height: ends xr( y ) .. xf( y ), half beam half( x, y ), an upper edge top( x )
	body( { ys, xr, xf, half, top = () => 1e9, cap = 'deck', n = 22, stern, capAt = 0 } ) {

		const side = p => [ X( p[ 0 ] ) / TW, Math.min( 406, Math.max( 1, Y( p[ 1 ] ) ) ) / TH ];
		const T = Array.from( { length: n + 1 }, ( _, i ) => { const t = i / n; return t < 0.4 ? t / 0.4 * 0.6 : 0.6 + ( 1 - ( 1 - ( t - 0.4 ) / 0.6 ) ** 1.5 ) * 0.4; } );
		const at = ( t, y ) => { let x = lerp( xr( y ), xf( y ), t ); const yy = Math.min( y, top( x ) ); if ( yy < y ) x = lerp( xr( yy ), xf( yy ), t ); return [ x, yy, half( x, yy ) ]; };
		for ( const s of [ - 1, 1 ] ) this.grid( ys.map( y => T.map( t => { const [ x, yy, h ] = at( t, y ); return [ x, yy, s * h ]; } ) ), () => [ 0, 0, s ], side );
		const y1 = ys[ ys.length - 1 ], E = T.map( t => at( t, y1 ) );
		for ( let i = 0; i < n; i ++ ) this.face( [ [ E[ i ][ 0 ], E[ i ][ 1 ] - capAt, - E[ i ][ 2 ] ], [ E[ i + 1 ][ 0 ], E[ i + 1 ][ 1 ] - capAt, - E[ i + 1 ][ 2 ] ], [ E[ i + 1 ][ 0 ], E[ i + 1 ][ 1 ] - capAt, E[ i + 1 ][ 2 ] ], [ E[ i ][ 0 ], E[ i ][ 1 ] - capAt, E[ i ][ 2 ] ] ], [ 0, 1, 0 ], cap );
		for ( let j = 0; j < ys.length - 1; j ++ ) for ( const [ t, o ] of [ [ 0, - 1 ], [ 1, 1 ] ] ) { const a = at( t, ys[ j ] ), b = at( t, ys[ j + 1 ] ); if ( a[ 2 ] + b[ 2 ] < 0.02 ) continue; this.face( [ [ a[ 0 ], a[ 1 ], - a[ 2 ] ], [ a[ 0 ], a[ 1 ], a[ 2 ] ], [ b[ 0 ], b[ 1 ], b[ 2 ] ], [ b[ 0 ], b[ 1 ], - b[ 2 ] ] ], [ o, 0, 0 ], t === 0 && stern ? p => [ ( STERN[ 0 ] + 72 + p[ 2 ] / 15.3 * 71 ) / TW, ( STERN[ 1 ] + 99 - Math.min( 98, Math.max( 0, p[ 1 ] - stern[ 0 ] ) / ( stern[ 1 ] - stern[ 0 ] ) * 98 ) ) / TH ] : side ); }

	}

}
const taper = ( B, xs, xe, p, e = 0 ) => x => x <= xs ? B : e + ( B - e ) * ( 1 - Math.min( 1, ( x - xs ) / ( xe - xs ) ) ** p );
const sideUV = p => [ X( p[ 0 ] ) / TW, Math.min( 406, Math.max( 1, Y( p[ 1 ] ) ) ) / TH ];

// ---------- Megastar (Meyer Turku 2017) and MyStar (Rauma 2022): 212 x 30.6 m, the same plan ----------
// metres from Megastar's photograph (1396 px wide; she sails left, her waterline runs from 563 at the bow to 552 at the stern)
const M = ( ix, iy, w ) => { const f = ( ix - 300 ) / 850, y = ( 563 - 11 * f - iy ) / ( 4.36 - 0.34 * f ); return w === undefined ? [ 106 - ( ix - 262 ) / 4.19, y ] : [ 106 - ( ix - 262 ) / 4.19, y, w ]; };
function shuttle( my ) {

	const C = my ? { white: '#eef1f2', deck: '#3c8a66', glass: '#2a333c', black: '#20242a', a: '#b8944a', b: '#2f9a45', boat: '#e2502a', grey: '#a9b0b5', navy: '#1f2b45', boot: '#1c2536' } : { white: '#f3f5f6', deck: '#3c8a66', glass: '#2b3641', black: '#23272d', a: '#c4262e', b: '#22a04a', boat: '#e2502a', grey: '#a9b0b5', navy: '#1d3f86', boot: '#1f4a94' };
	const R1 = my ? C.navy : C.a; // the two long lines
	return { colours: C,
		side() {

			let s = '';
			// the livery's long lines and leaves
			s += poly( [ M( 262, 518 ), M( 300, 506 ), M( 404, 496 ), M( 372, 515 ), M( 345, 527 ), M( 296, 548 ) ], my ? '#203a35' : '#1d6b3c' ) + poly( [ M( 296, 512 ), M( 404, 496 ), M( 372, 512 ), M( 330, 530 ), M( 296, 546 ), M( 280, 535 ) ], C.b );
			s += band( [ M( 400, 517, 0 ), M( 440, 516, 3.2 ), M( 500, 516, 5.4 ), M( 560, 518, 3.6 ), M( 626, 519, 0 ) ], C.b );
			if ( my ) s += band( [ M( 440, 527, 0 ), M( 490, 528, 1.6 ), M( 545, 525, 0 ) ], C.a ) + band( [ M( 520, 508, 0 ), M( 580, 512, 1.8 ), M( 640, 518, 0 ) ], C.a );
			s += poly( smooth( [ M( 656, 480 ), M( 658, 492 ), M( 676, 505 ), M( 700, 511 ), M( 724, 504 ), M( 742, 491 ), M( 746, 480 ), M( 722, 471 ), M( 680, 471 ), M( 656, 480 ) ] ), C.b );
			if ( my ) s += poly( smooth( [ M( 656, 480 ), M( 658, 492 ), M( 676, 505 ), M( 690, 509 ), M( 686, 490 ), M( 694, 472 ), M( 680, 471 ), M( 656, 480 ) ] ), C.a );
			s += band( [ M( 643, 538, 0 ), M( 660, 537, 3 ), M( 680, 536, 3.4 ), M( 701, 535, 0 ) ], C.b );
			s += band( [ M( 745, 522, 0 ), M( 800, 519, 2.8 ), M( 880, 509, 2.4 ), M( 960, 502, 2.6 ), M( 1010, 497, 3.2 ), M( 1040, 496, 0 ) ], C.b ) + band( [ M( 790, 517, 0 ), M( 820, 524, 1.8 ), M( 850, 528, 0 ) ], my ? C.a : C.b );
			s += band( [ M( 405, 530, 0.3 ), M( 380, 522, 0.7 ), M( 382, 510, 0.9 ), M( 430, 500, 1.1 ), M( 520, 498, 1.3 ), M( 620, 508, 1.3 ), M( 700, 521, 1.3 ), M( 780, 534, 1.1 ), M( 860, 541, 0.8 ), M( 925, 538, 0 ) ], R1 );
			s += band( [ M( 440, 535, 0 ), M( 540, 534, 0.7 ), M( 640, 525, 0.8 ), M( 760, 511, 0.9 ), M( 900, 494, 1 ), M( 1010, 485, 1.2 ), M( 1056, 486, 1.4 ), M( 1066, 495, 1.2 ), M( 1036, 508, 0 ) ], R1 );
			s += poly( [ [ - 104.8, 5.8 ], [ - 107, 2 ], [ - 94, 1.8 ] ], C.b );
			// two dark window bands, wider than the ship so the raked front carries them too
			s += rect( - 92, 107, 18.2, 20.4, C.glass ) + rect( - 92, 107, 21.7, 23.6, C.glass );
			for ( const y of [ 19.3, 22.65 ] ) for ( let x = - 86; x < 78; x += 2.15 ) if ( ( x * 7.3 + y * 11 ) % 9 > - 6 && ( x * 3.1 + y ) % 13 < 9 ) s += rect( x, x + 1.35, y - 0.75, y + 0.75, my ? '#4a5762' : '#51606c' );
			s += rect( - 92, 107, 20.4, 20.55, '#c8ced2' ) + rect( - 92, 107, 24.0, 24.3, '#d2d8dc' );
			// cabin windows of the two upper decks, the bridge
			s += row( - 54, 62, 2.6, 26.1, 0.75, 0.9 ) + row( - 42, 72, 2.6, 29.2, 0.75, 0.9 ) + rect( - 56, 75, 27.2, 27.35, '#c5ccd1' ) + rect( - 56, 75, 24.3, 24.9, '#dfe4e7' );
			if ( my ) s += rect( - 45, 76, 30.4, 31, C.black ) + rect( - 45, 76, 27.5, 27.75, C.a );
			s += rect( 64, 107, 24.9, 27.0, '#161b20' ) + rect( 64, 107, 27.0, 28.1, C.white ) + rect( 64, 107, 24.3, 24.9, C.white );
			// mooring deck and pilot openings, vents, the recesses of the rafts and rescue boats
			s += row( 62, 74, 3.3, 14.6, 2.2, 1.6, '#8f8f89', 0.3 ) + row( 40, 58, 3.4, 12.6, 2.4, 1.5, '#a3a39c', 0.3 ) + row( 70, 80, 3.6, 8.1, 1.7, 1.1 ) + rect( 78, 81.6, 2.6, 4.4, C.black, 0.3 ) + row( - 100, - 86, 3.4, 12.0, 1.8, 1.2, '#2b3138', 0.2 ) + row( - 88, - 83, 3, 14.6, 2.6, 2.2, '#9aa0a2', 0.2 );
			s += rect( - 14, - 26, 13.9, 16.2, '#59626a', 0.8 ) + row( - 25, - 16, 2.7, 14.9, 2.1, 1.0, '#eef0f0', 0.4 ) + rect( - 27.2, - 43, 14.0, 20.0, '#6d757c', 0.4 ) + rect( - 27.2, - 43, 14.0, 15.4, '#4b545b', 0.3 ) + rect( - 34.8, - 35.3, 14, 20, C.white );
			for ( const x of [ - 50, - 28, 20, 36 ] ) s += rect( x, x + 0.12, 1.8, 18, '#cfd5d9' );
			// deck house windows, aft glass wind screen
			s += rect( 47, 60, 32.6, 33.6, C.glass ) + rect( - 90, - 55, 24.6, 27.0, '#39444d' ); for ( let x = - 90; x < - 55; x += 2 ) s += rect( x, x + 0.15, 24.6, 27, '#aab2b6' );
			// the funnel: louvres under a coloured edge
			s += rect( - 43, - 4, 31, 40, my ? '#4a5157' : C.b ); { const L = []; for ( let y = 31.2; y < 35.2; y += 0.62 ) L.push( rect( lerp( - 16, - 24, ( y - 31 ) / 4.4 ), - 43, y, y + 0.36, my ? '#2d3238' : '#eef1f1' ), my ? '' : rect( lerp( - 16, - 24, ( y - 31 ) / 4.4 ), - 43, y + 0.36, y + 0.62, '#22282c' ) ); s += L.join( '' ); }
			return s + rect( - 107, 107, - 3, 1.7, C.boot );

		},
		stern: () => `<rect width="144" height="100" fill="${C.white}"/><rect y="88" width="144" height="12" fill="${C.boot}"/>` + [ 22, 77 ].map( x => `<rect x="${x}" y="42" width="45" height="45" fill="#c3c9cc"/><rect x="${x + 2}" y="44" width="41" height="41" fill="#dde1e2"/>` + [ 54, 64, 74 ].map( y => `<rect x="${x + 2}" y="${y}" width="41" height="1.4" fill="#aab1b5"/>` ).join( '' ) + [ 12, 23, 33 ].map( k => `<rect x="${x + k}" y="44" width="1.3" height="41" fill="#b4babd"/>` ).join( '' ) ).join( '' ) + text( my ? 'MYSTAR' : 'MEGASTAR', 72, 39, 9, C.navy, 'text-anchor="middle"' ) + `<polygon points="0,88 0,66 14,88" fill="${C.b}"/><polygon points="144,88 144,66 130,88" fill="${C.b}"/>`,
		name: () => text( 'TALLINK', 2, 46, 48, my ? '#22315f' : '#1b2f73', 'textLength="222" lengthAdjust="spacingAndGlyphs"' ) + text( 'Shuttle', 246, 46, 48, my ? '#a13038' : '#c4262e', 'font-style="italic" textLength="206" lengthAdjust="spacingAndGlyphs"' ),
		small: () => text( my ? 'MYSTAR' : 'MEGASTAR', 100, 28, 31, C.b, 'font-style="italic" text-anchor="middle"' ),
		build( m ) {

			const xf = pw( [ - 3, 94 ], [ 0, 97 ], [ 10.7, 106 ], [ 14.7, 106 ] ), xr = pw( [ - 3, - 103 ], [ 0, - 105.6 ], [ 2.9, - 106.2 ], [ 12.3, - 101.4 ], [ 14.6, - 93.5 ] );
			// the hull to the car decks' top; the bow flares: fine at the water, full at the deck
			m.body( { ys: [ - 3, 0, 3, 7, 10.7, 12.6, 14.6 ], xr, xf, top: pw( [ 85, 14.6 ], [ 106, 10.7 ] ), stern: [ 0, 17 ], n: 26, half: ( x, y ) => { const f = Math.min( 1, Math.max( 0, y / 13 ) ); const h = taper( 15.3, lerp( 28, 56, f ), xf( y ), lerp( 1.5, 2.3, f ) )( x ); return Math.min( h, x < - 97 ? 15.3 - ( - 97 - x ) * 0.12 : 15.3 ); } } );
			m.body( { ys: [ 14.55, 18, 21, 24.3 ], xr: pw( [ 14.3, - 93.5 ], [ 24.3, - 90.4 ] ), xf: pw( [ 14.5, 90.5 ], [ 24.3, 84.8 ] ), n: 24, half: ( x, y ) => taper( 15.28, 60, pw( [ 14.5, 90.5 ], [ 24.3, 84.8 ] )( y ), 2.8, 3.2 )( x ) } );
			m.body( { ys: [ 24.3, 27.2, 31 ], xr: pw( [ 27.1, - 55.8 ], [ 27.2, - 43.6 ] ), xf: () => 75, n: 12, half: x => taper( 12.8, 62, 75, 2.4, 5 )( x ) } );
			m.box( - 55.8, - 43.6, 24.3, 27.2, - 12.8, 12.8, sideUV, 'deck' );
			// the bridge with its wings
			{ const P = [ [ 66.5, 15 ], [ 69, 18 ], [ 76, 18 ], [ 84.5, 9 ], [ 86.3, 3 ] ], A = P.concat( P.map( p => [ p[ 0 ], - p[ 1 ] ] ).reverse() ); for ( let i = 0; i < A.length; i ++ ) { const a = A[ i ], b = A[ ( i + 1 ) % A.length ], o = [ a[ 0 ] + b[ 0 ] - 150, 0, a[ 1 ] + b[ 1 ] ]; m.face( [ [ a[ 0 ], 24.4, a[ 1 ] ], [ b[ 0 ], 24.4, b[ 1 ] ], [ b[ 0 ], 28.1, b[ 1 ] ], [ a[ 0 ], 28.1, a[ 1 ] ] ], o, sideUV ); } m.face( A.map( p => [ p[ 0 ], 28.1, p[ 1 ] ] ), [ 0, 1, 0 ], 'white' ); m.face( A.map( p => [ p[ 0 ], 24.4, p[ 1 ] ] ), [ 0, - 1, 0 ], 'white' ); }
			// the house on top forward under its red (gold) arc, the mast, the radomes
			m.frus( [ 43, 66, - 6, 6 ], 31, [ 45, 58, - 5, 5 ], 35, sideUV, 'white' ); m.box( 45, 50, 35, 36.4, - 3, 3, 'white' );
			for ( const z of [ - 5.6, 4.6 ] ) m.arc( [ [ 68, 31.2 ], [ 62, 34 ], [ 55, 36.4 ], [ 44, 37 ] ], 0.8, z, z + 1, 'a' );
			m.tube( [ 47, 36.4, 0 ], [ 47, 43, 0 ], 0.35, 0.15, 'grey', 6 ); m.box( 49, 50.5, 38, 38.4, - 1.8, 1.8, 'grey' ); for ( const [ x, z ] of [ [ 71, 7 ], [ 68, - 7 ], [ - 2, 6 ] ] ) { m.tube( [ x, 31, z ], [ x, 32.4, z ], 0.3, 0.3, 'white', 6 ); m.dome( x, 33.2, z, 1.1, 'white' ); }
			m.plate( 35, 47, 31.05, 33.1, 12.86, SMALL );
			for ( const s of [ - 1, 1 ] ) m.face( [ [ 35, 31.05, s * 12.7 ], [ 47, 31.05, s * 12.7 ], [ 47, 33.1, s * 12.7 ], [ 35, 33.1, s * 12.7 ] ], [ 0, 0, - s ], 'white' );
			// the raked fin amidships
			m.frus( [ - 7.6, - 4.4, - 0.8, 0.8 ], 31, [ - 10.2, - 8.4, - 0.6, 0.6 ], 45, 'white' ); m.box( - 14, 8, 31, 32.6, - 7, 7, 'white' );
			// the funnel, its arcs and six raked pipes
			{ const O = [ [ - 5, 31 ], [ - 10, 33.4 ], [ - 16, 35.2 ], [ - 25, 36.4 ], [ - 40.8, 36.4 ], [ - 42.6, 31 ] ]; for ( const s of [ - 1, 1 ] ) m.face( O.map( p => [ ...p, s * 5 ] ), [ 0, 0, s ], sideUV ); for ( let i = 0; i < O.length - 1; i ++ ) { const [ a, b ] = [ O[ i ], O[ i + 1 ] ]; m.face( [ [ ...a, - 5 ], [ ...b, - 5 ], [ ...b, 5 ], [ ...a, 5 ] ], i === 4 ? [ - 1, 0, 0 ] : [ 0.3, 1, 0 ], i === 4 ? 'black' : my ? 'grey' : 'b' ); } }
			for ( const z of [ - 6.2, 4.8 ] ) m.arc( [ [ - 3.5, 31.1 ], [ - 10, 35 ], [ - 18, 37.9 ], [ - 27, 38.9 ], [ - 40.5, 38.7 ] ], 1, z, z + 1.4, 'a' );
			for ( const x of [ - 27, - 34 ] ) for ( const z of [ - 2.4, 0, 2.4 ] ) m.tube( [ x, 36.3, z ], [ x - 2.2, 41.6, z ], 0.95, 0.95, 'black', 7 );
			// aft: the sun deck's glass, the lounge
			m.box( - 88, - 56, 24.3, 27, - 13.6, - 13.4, sideUV ); m.box( - 88, - 56, 24.3, 27, 13.4, 13.6, sideUV ); m.box( - 88.2, - 88, 24.3, 27, - 13.6, 13.6, 'glass' ); m.frus( [ - 72, - 52, - 9, 9 ], 24.3, [ - 69, - 53, - 8, 8 ], 29, 'white' ); m.frus( [ - 62, - 57, - 3, 3 ], 29, [ - 61, - 58, - 2.6, 2.6 ], 31, 'white' );
			// rescue boats in their recess, life rafts on deck
			for ( const s of [ - 1, 1 ] ) for ( const x of [ - 34, - 42.4 ] ) { const z = s * 15.4; m.frus( [ x + 0.8, x + 5.6, z - 0.9, z + 0.9 ], 15, [ x, x + 6.4, z - 1.1, z + 1.1 ], 16.4, 'boat' ); m.box( x + 1.2, x + 3.2, 16.4, 17.6, z - 0.7, z + 0.7, 'boat' ); }
			for ( const s of [ - 1, 1 ] ) for ( const x of [ 0, 3 ] ) m.box( x, x + 1.8, 24.4, 26.6, s * 14 - 0.8, s * 14 + 0.8, 'white' );
			m.plate( - 85.5, - 38, 3.9, 9.8, 15.42, NAME );

		} };

}

// ---------- Baltic Queen (Aker Rauma 2009): 212.1 x 29 m ----------
// metres from her photograph (1396 px wide, she sails right, the camera a little aft of square: 4.69 px a metre along, 5.8 up)
const Q = ( ix, iy, w ) => { const x = - 106 + ( ix - 195 ) / 4.69, y = ( 678 - 13 * ( ix - 195 ) / 995 - iy ) / 5.8; return w === undefined ? [ x, y ] : [ x, y, w ]; };
function balticQueen() {

	const C = { white: '#f2f4f5', deck: '#3c8a66', glass: '#33404b', black: '#1c2029', a: '#f0792a', b: '#b01f5c', boat: '#ee5a24', grey: '#a9b0b5', navy: '#28387c', boot: '#1f5c9e' };
	return { colours: C,
		side() {

			let s = '';
			// the ribbons
			s += band( [ Q( 60, 556, 5 ), Q( 235, 558, 5 ), Q( 275, 570, 3.4 ), Q( 300, 577, 1.8 ), Q( 322, 571, 0 ) ], C.a );
			s += band( [ Q( 262, 538, 3 ), Q( 300, 545, 3 ), Q( 345, 561, 2.2 ), Q( 390, 569, 1.4 ), Q( 432, 562, 0 ) ], C.b ) + band( [ Q( 348, 556, 0 ), Q( 380, 549, 1.4 ), Q( 408, 557, 1.6 ), Q( 440, 560, 0 ) ], C.navy );
			s += band( [ Q( 546, 546, 0 ), Q( 580, 534, 1.6 ), Q( 620, 548, 1.8 ), Q( 660, 554, 1.8 ), Q( 695, 534, 1.4 ), Q( 730, 531, 0 ) ], C.a );
			s += band( [ Q( 655, 508, 4 ), Q( 720, 534, 3.2 ), Q( 800, 552, 2.4 ), Q( 900, 553, 2.4 ), Q( 990, 552, 3 ), Q( 1060, 578, 5 ), Q( 1105, 615, 8 ), Q( 1125, 668, 10 ) ], C.b );
			s += band( [ Q( 765, 508, 2.2 ), Q( 800, 532, 1.8 ), Q( 850, 542, 1.5 ), Q( 910, 533, 1.8 ), Q( 950, 552, 1.8 ), Q( 975, 582, 0 ) ], C.navy ) + band( [ Q( 985, 596, 0 ), Q( 1010, 620, 1.4 ), Q( 1050, 631, 1.8 ), Q( 1092, 614, 0 ) ], C.navy ) + band( [ Q( 1020, 566, 0 ), Q( 1060, 572, 1.6 ), Q( 1130, 566, 2 ) ], C.navy );
			// rows of cabin windows
			s += row( - 88, 88, 2.55, 25.9, 0.8, 0.95 ) + row( - 88, 88, 2.55, 23.2, 0.8, 0.95 ) + row( - 88, 86, 2.55, 20.6, 0.8, 0.95 ) + row( - 60, 76, 2.6, 10.6, 0.75, 0.95 ) + row( - 100, - 72, 2.5, 17.1, 1.5, 1.05, '#26313c', 0.5 ) + row( - 100, - 80, 2.5, 13.7, 1.5, 1.05, '#26313c', 0.5 ) + row( - 104, - 92, 2.4, 10.6, 1.6, 1.1, '#23282e', 0.2 ) + row( - 78, - 72, 3, 11, 2.3, 1.5, '#a5aaab', 0.2 );
			s += rect( 60, 84, 16.6, 17.8, '#39454f' ) + row( 60, 84, 2.2, 14.2, 1.6, 1.2, '#26313c', 0.4 ) + rect( 7, 46, 15.9, 17.7, '#5b6c78' ); for ( let x = 7; x < 46; x += 1.3 ) s += rect( x, x + 0.2, 15.9, 17.7, '#d5dbde' );
			// the promenade: boats amidships, rafts forward, a short one aft
			s += rect( - 63, 2.2, 12.1, 18.2, '#5a646c', 2.6 ) + rect( - 63, 2.2, 12.1, 13.3, '#c9cfd3', 0.6 ) + rect( 4, 76, 12.2, 15.2, '#5a646c', 1.3 ) + rect( 4, 76, 12.2, 13.1, '#c9cfd3', 0.4 ) + row( 8, 50, 4.6, 14, 2.8, 1.2, '#eef0ef', 0.5 ) + rect( - 77, - 67.5, 12.4, 15, '#5a646c', 1.2 );
			for ( const x of [ - 50, - 37, - 24, - 11 ] ) s += rect( x, x + 0.5, 12.1, 18.2, '#e6eaec' );
			// the glass aft on top, the upper deck, the bridge
			s += rect( - 92, - 36, 24.75, 27.1, '#5f747f' ); for ( let x = - 92; x < - 36; x += 1.6 ) s += rect( x, x + 0.22, 24.75, 27.1, '#dfe5e8' );
			s += rect( - 92, 107, 24.4, 24.7, '#d3d9dc' ) + row( 20, 72, 3.6, 28.9, 1, 0.9 ) + rect( 74, 107, 26.2, 28.4, '#1b2228' ) + rect( 74, 107, 28.4, 29.4, C.white ) + rect( 74, 107, 24.4, 26.2, C.white );
			// the funnel's side: an orange louvred triangle on white
			s += rect( - 74, - 34, 30.4, 40, C.white ) + poly( [ [ - 63, 31.6 ], [ - 41, 31.6 ], [ - 53, 39.6 ], [ - 59.4, 39.9 ] ], C.a ); for ( let y = 32.3; y < 39.5; y += 0.75 ) s += rect( - 63, lerp( - 41, - 53, ( y - 31.6 ) / 8 ), y, y + 0.16, '#b9551c' );
			return s + rect( - 107, 107, - 3, 1.1, C.boot ) + rect( - 95, 88, 3.4, 3.7, '#dde2e5' );

		},
		stern: () => `<rect width="144" height="100" fill="${C.white}"/><rect y="94" width="144" height="6" fill="${C.boot}"/><rect width="144" height="16" fill="${C.a}"/>` + [ 28, 48, 68, 88, 108 ].map( x => `<rect x="${x}" y="5" width="7" height="6" rx="2" fill="#dfe6ea"/>` ).join( '' ) + [ 19, 76 ].map( x => `<path d="M${x + 4} 36h41l4 54h-49z" fill="#bfc5c8"/><path d="M${x + 6} 38h37l4 50h-45z" fill="#dadedf"/>` + [ 48, 60, 72, 82 ].map( y => `<rect x="${x + 4}" y="${y}" width="42" height="1.4" fill="#a6adb1"/>` ).join( '' ) + [ 14, 24, 34 ].map( k => `<rect x="${x + k}" y="38" width="1.3" height="50" fill="#b1b7ba"/>` ).join( '' ) ).join( '' ) + text( 'BALTIC QUEEN', 72, 26, 9, C.b, 'text-anchor="middle"' ) + text( 'TALLINN', 72, 33, 6, C.b, 'text-anchor="middle"' ),
		name: () => text( 'TALLINK', 2, 46, 48, '#28387c', 'textLength="236" lengthAdjust="spacingAndGlyphs"' ) + text( 'Cruise', 262, 46, 48, '#b01f5c', 'font-style="italic" textLength="180" lengthAdjust="spacingAndGlyphs"' ),
		small: () => text( 'Baltic Queen', 100, 25, 30, C.b, 'font-style="italic" text-anchor="middle"' ),
		build( m ) {

			const xf = pw( [ - 3, 93.5 ], [ 0, 95.6 ], [ 13, 106 ] ), xr = pw( [ - 3, - 105 ], [ 1, - 106 ], [ 12.2, - 103 ] );
			m.body( { ys: [ - 3, 0, 3, 6.5, 10, 12.2 ], xr, xf, stern: [ 0, 21.4 ], n: 26, half: ( x, y ) => { const f = Math.min( 1, Math.max( 0, y / 12 ) ); return taper( 14.5, lerp( 30, 58, f ), xf( y ), lerp( 1.5, 2.3, f ) )( x ); } } );
			// cabins: one body to the orange cap, one above it set back at the stern
			const f1 = pw( [ 12.2, 95.8 ], [ 21.4, 90 ] ), f2 = pw( [ 21.4, 90 ], [ 27.2, 86.5 ] );
			m.body( { ys: [ 12.15, 16, 19, 21.4 ], xr: pw( [ 12.2, - 103 ], [ 18, - 100.4 ], [ 21.4, - 95.5 ] ), xf: f1, stern: [ 0, 21.4 ], n: 24, half: ( x, y ) => taper( 14.48, 62, f1( y ), 2.6, 2.6 )( x ) } );
			m.body( { ys: [ 21.4, 24.5, 27.2 ], xr: pw( [ 21.4, - 92 ], [ 27.2, - 86 ] ), xf: f2, n: 22, half: ( x, y ) => Math.min( taper( 14.46, 60, f2( y ), 2.5, 2.8 )( x ), x < - 80 ? 14.46 - ( ( - 80 - x ) / 12 ) ** 2 * 3 : 99 ) } );
			// the terraces' half round screens over the stern
			for ( let z = - 11; z <= 11.1; z += 4.4 ) m.box( - 95, - 91.4, 21.4, 23.6, z - 0.15, z + 0.15, 'white' ); m.frus( [ - 84, - 74, - 11, 11 ], 27.2, [ - 82, - 74, - 10, 10 ], 29.6, 'glass', 'white' );
			// upper deck forward, the bridge
			m.body( { ys: [ 27.2, 30.6 ], xr: pw( [ 27.2, 14 ], [ 30.6, 22 ] ), xf: pw( [ 27.2, 80 ], [ 30.6, 74 ] ), n: 8, half: x => taper( 11, 60, 81, 2.2, 5 )( x ), cap: 'white' } );
			{ const P = [ [ 75, 13 ], [ 77, 17.2 ], [ 82, 17.2 ], [ 88.5, 8 ], [ 89.6, 3 ] ], A = P.concat( P.map( p => [ p[ 0 ], - p[ 1 ] ] ).reverse() ); for ( let i = 0; i < A.length; i ++ ) { const a = A[ i ], b = A[ ( i + 1 ) % A.length ]; m.face( [ [ a[ 0 ], 24.8, a[ 1 ] ], [ b[ 0 ], 24.8, b[ 1 ] ], [ b[ 0 ], 29.4, b[ 1 ] ], [ a[ 0 ], 29.4, a[ 1 ] ] ], [ a[ 0 ] + b[ 0 ] - 162, 0, a[ 1 ] + b[ 1 ] ], sideUV ); } m.face( A.map( p => [ p[ 0 ], 29.4, p[ 1 ] ] ), [ 0, 1, 0 ], 'white' ); m.face( A.map( p => [ p[ 0 ], 24.8, p[ 1 ] ] ), [ 0, - 1, 0 ], 'white' ); }
			m.plate( 53, 69, 27.7, 30.4, 11.12, SMALL );
			m.frus( [ 53, 60, - 3, 3 ], 30.6, [ 54, 57, - 1.6, 1.6 ], 35, 'white' ); m.tube( [ 55.4, 35, 0 ], [ 55.4, 40.5, 0 ], 0.4, 0.15, 'grey', 6 ); m.box( 55, 58, 36.4, 36.8, - 2.4, 2.4, 'grey' ); for ( const [ x, z ] of [ [ 28, 5 ], [ 40, - 6 ] ] ) { m.tube( [ x, 30.6, z ], [ x, 32.6, z ], 0.3, 0.3, 'white', 6 ); m.dome( x, 33.5, z, 1.2, 'white' ); }
			for ( const x of [ - 28, - 14, 0, 10 ] ) for ( const z of [ - 9, 9 ] ) m.box( x, x + 5, 27.2, 28.5, z - 1.2, z + 1.2, 'white' );
			// the tall funnel: black grille aft, orange louvres on the sides, a white cap with five pipes
			m.box( - 74, - 34, 27.2, 30.4, - 8, 8, 'white', 'white' ); m.frus( [ - 73, - 37, - 6.4, 6.4 ], 30.4, [ - 66.4, - 53, - 4, 4 ], 42.6, sideUV, 'white', 'white' );
			m.face( [ [ - 72.6, 31.2, - 4.6 ], [ - 72.6, 31.2, 4.6 ], [ - 67.2, 41.4, 3 ], [ - 67.2, 41.4, - 3 ] ], [ - 1, 0.4, 0 ], 'black' );
			m.frus( [ - 67.5, - 52, - 5, 5 ], 42.6, [ - 69.5, - 51, - 6.4, 6.4 ], 43.6, 'white' ); for ( const x of [ - 66, - 63, - 60, - 57, - 54.4 ] ) m.tube( [ x, 43.6, 0 ], [ x - 0.8, 46.8, 0 ], 1, 1, 'black', 7 );
			// lifeboats: white hulls under orange covers, three and a small one on either side
			for ( const s of [ - 1, 1 ] ) { for ( const x of [ - 49, - 36.2, - 23.2 ] ) { const z = s * 14.6; m.frus( [ x + 1.4, x + 9.8, z - 1, z + 1 ], 14.6, [ x, x + 11.4, z - 1.8, z + 1.8 ], 16, 'white' ); m.frus( [ x, x + 11.4, z - 1.8, z + 1.8 ], 16, [ x + 1.2, x + 10, z - 1, z + 1 ], 17.8, 'boat' ); } m.box( - 9.4, - 4.4, 13.9, 15.3, s * 14.6 - 0.9, s * 14.6 + 0.9, 'boat' ); }
			m.plate( - 37, 16.5, 4.2, 10, 14.62, NAME );

		} };

}

const SHIPS = { megastar: () => shuttle( false ), mystar: () => shuttle( true ), balticqueen: balticQueen };
for ( const id of process.argv.length > 2 ? process.argv.slice( 2 ) : Object.keys( SHIPS ) ) {

	const S = SHIPS[ id ](), m = new Mesh(); S.build( m );
	const png = await sharp( Buffer.from( picture( S ) ) ).png().toBuffer(), webp = await sharp( png ).webp( { quality: 86 } ).toBuffer();
	if ( process.env.PIC ) fs.writeFileSync( `${process.env.PIC}/${id}.png`, png );
	const doc = new Document(), buf = doc.createBuffer(), acc = ( a, t ) => doc.createAccessor().setType( t ).setArray( a ).setBuffer( buf );
	const tex = doc.createTexture( id ).setImage( webp ).setMimeType( 'image/webp' );
	const mat = doc.createMaterial( id ).setBaseColorTexture( tex ).setRoughnessFactor( 0.6 ).setMetallicFactor( 0 ); mat.getBaseColorTextureInfo().setWrapS( 33071 ).setWrapT( 33071 );
	const prim = doc.createPrimitive().setAttribute( 'POSITION', acc( new Float32Array( m.P ), 'VEC3' ) ).setAttribute( 'NORMAL', acc( new Float32Array( m.N ), 'VEC3' ) ).setAttribute( 'TEXCOORD_0', acc( new Float32Array( m.U ), 'VEC2' ) ).setIndices( acc( new Uint32Array( m.I ), 'SCALAR' ) ).setMaterial( mat );
	doc.createScene().addChild( doc.createNode( id ).setMesh( doc.createMesh( id ).addPrimitive( prim ) ) );
	doc.createExtension( EXTTextureWebP ).setRequired( true );
	await doc.transform( weld(), meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
	await io.write( `public/models/ship_${id}.glb`, doc );
	console.log( id, m.I.length / 3, 'triangles', ( fs.statSync( `public/models/ship_${id}.glb` ).size / 1000 ).toFixed( 0 ), 'kB' );

}
