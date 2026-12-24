import * as THREE from 'three';
import { buildCloth } from './flags.js';

// The facade kit of the shopping centres (Martin, 22 Dec 2026: "Kristiine must look like the real one; make a rule for all of
// Tallinn's centres"). A centre's masses, decks and ramps are blocks of malls.js; what makes it that centre (fins, canopies,
// billboard walls, screens, shop names) is a list `facade` in its site data, written by a script from photos and measurements
// (Kristiine: scripts/kristiine/facade.py). The law is .claude/rules/mall-law.md.
//
// Everything is in the building's own frame `d.frame` = { u: [ x, z ], v: [ x, z ] }: a point is [ u, v ], heights are absolute.
// `n` = [ du, dv ] is the side a thing is seen from. "Left to right" is always as somebody standing outside reads it.
// All of a centre's kit is three draws: `body` (lit, vertex colours), `glow` (unlit, vertex colours) and `text` (one atlas).
// Names are plain type in the chain's colour, never a drawn logo.

// letters' colour on a dark wall or panel
export const NAMES = {
	'H&M': '#d81e2c', 'APOLLO': '#f0642a', 'NEW YORKER': '#e5202e', 'APOTHEKA': '#e5202e', 'OLYMPIC CASINO': '#e5202e', 'HESBURGER': '#e5202e', 'CROPP': '#35d08a',
	'EURONICS': '#ffd83a', 'SPORTS DIRECT': '#5b8fe6', 'Q STORE': '#43c7c9', 'PETCITY': '#ffb930', 'MYFITNESS': '#ff4a4a', 'POKE BOWL': '#ff8fa0', 'GOLDTIME': '#e8c987',
};
const nameColour = t => NAMES[ t.toUpperCase() ] || '#f3f4f5';

// punched holes: strings of dots along a few waves that join and part (it closes on itself at the cell's ends)
// White houses stay white in the shade: a share `k` of the wall's own colour as light of its own (the north side of Ülemiste read slate blue)
export const lift = ( m, k ) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace( '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ' + k.toFixed( 3 ) + ';' ); }; m.customProgramCacheKey = () => 'mall-lift' + k; return m; };

function punch( g, y0, w, h ) {

	let r = 7; const rnd = () => ( r = ( r * 16807 ) % 2147483647 ) / 2147483647;
	g.fillStyle = 'rgba( 48, 52, 58, 0.7 )';
	for ( let k = 0; k < 26; k ++ ) {

		const b = 0.12 + 0.76 * rnd(), a1 = 0.05 + 0.13 * rnd(), a2 = 0.03 + 0.06 * rnd(), f1 = 1 + Math.floor( rnd() * 2 ), f2 = 2 + Math.floor( rnd() * 3 ), p1 = rnd() * 6.28, p2 = rnd() * 6.28, x0 = rnd() * w, len = w * ( 0.3 + 0.6 * rnd() );
		for ( let s = 0; s < len; s += 5.5 + 2.5 * rnd() ) {

			if ( rnd() < 0.16 ) continue;
			const x = ( x0 + s ) % w, q = x / w * 6.2832, y = b + a1 * Math.sin( f1 * q + p1 ) + a2 * Math.sin( f2 * q + p2 );
			if ( y < 0.03 || y > 0.97 ) continue;
			g.beginPath(); g.arc( x, y0 + y * h, rnd() < 0.12 ? 2.4 : 1.35, 0, 6.2832 ); g.fill();

		}

	}

}

export function mallFacade( malls, B, d, gy ) {

	const U = d.frame.u, V = d.frame.v, F = ( u, v ) => [ u * U[ 0 ] + v * V[ 0 ], u * U[ 1 ] + v * V[ 1 ] ];
	const body = { p: [], c: [] }, glow = { p: [], c: [] }, text = [], dots = [], flags = [], col = new THREE.Color();
	// four corners counter-clockwise from the front, each [ u, v, y ]
	const quad = ( L, q, c, hard, both ) => {

		const w = q.map( ( [ u, v, y ] ) => { const [ x, z ] = F( u, v ); return [ x, y, z ]; } );
		const cs = ( Array.isArray( c ) ? c : [ c, c, c, c ] ).map( s => { col.set( s ); return [ col.r, col.g, col.b ]; } );
		for ( const o of both ? [ [ 0, 1, 2, 0, 2, 3 ], [ 2, 1, 0, 3, 2, 0 ] ] : [ [ 0, 1, 2, 0, 2, 3 ] ] ) for ( const k of o ) { L.p.push( ...w[ k ] ); L.c.push( ...cs[ k ] ); }
		if ( hard ) for ( const k of [ 0, 1, 2, 0, 2, 3 ] ) B.solid.push( ...w[ k ] );

	};
	const shade = ( c, f ) => { col.set( c ); col.multiplyScalar( f ); return '#' + col.getHexString(); };
	// the ends of a run a, b in reading order for somebody on the side n; r: along it
	const run = ( a, b, n ) => {

		const r = [ n[ 1 ], - n[ 0 ] ];
		if ( ( b[ 0 ] - a[ 0 ] ) * r[ 0 ] + ( b[ 1 ] - a[ 1 ] ) * r[ 1 ] < 0 ) [ a, b ] = [ b, a ];
		const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
		const e = [ ( b[ 0 ] - a[ 0 ] ) / l, ( b[ 1 ] - a[ 1 ] ) / l ];
		return { l, e, at: ( t, o = 0 ) => [ a[ 0 ] + e[ 0 ] * t - e[ 1 ] * o, a[ 1 ] + e[ 1 ] * t + e[ 0 ] * o ] }; // o: metres out of the wall

	};
	const face = ( L, R, t0, t1, y0, y1, o, c, hard ) => { const p = R.at( t0, o ), q = R.at( t1, o ); quad( L, [ [ ...p, y0 ], [ ...q, y0 ], [ ...q, y1 ], [ ...p, y1 ] ], c, hard ); };
	// a slab standing off a wall: front, two ends, top and bottom
	const slab = ( L, R, t0, t1, y0, y1, o0, o1, c, hard ) => {

		const a = R.at( t0, o0 ), b = R.at( t1, o0 ), p = R.at( t0, o1 ), q = R.at( t1, o1 ), dk = shade( c, 0.72 );
		quad( L, [ [ ...p, y0 ], [ ...q, y0 ], [ ...q, y1 ], [ ...p, y1 ] ], c, hard );
		quad( L, [ [ ...a, y0 ], [ ...p, y0 ], [ ...p, y1 ], [ ...a, y1 ] ], dk, hard );
		quad( L, [ [ ...q, y0 ], [ ...b, y0 ], [ ...b, y1 ], [ ...q, y1 ] ], dk, hard );
		quad( L, [ [ ...p, y1 ], [ ...q, y1 ], [ ...b, y1 ], [ ...a, y1 ] ], c );
		quad( L, [ [ ...a, y0 ], [ ...b, y0 ], [ ...q, y0 ], [ ...p, y0 ] ], dk );

	};
	const fin = ( R, t0, t1, y0, y1, o0, o1, c, L = body, hard = false ) => { // a slab without its ends

		const a = R.at( t0, o0 ), b = R.at( t1, o0 ), p = R.at( t0, o1 ), q = R.at( t1, o1 ), dk = shade( c, 0.72 );
		quad( L, [ [ ...p, y0 ], [ ...q, y0 ], [ ...q, y1 ], [ ...p, y1 ] ], c, hard );
		quad( L, [ [ ...a, y0 ], [ ...p, y0 ], [ ...p, y1 ], [ ...a, y1 ] ], dk, hard );
		quad( L, [ [ ...q, y0 ], [ ...b, y0 ], [ ...b, y1 ], [ ...q, y1 ] ], dk, hard );

	};
	// big: letters 2 or 3 times as fine in the atlas (a name some metres high); rot: the name stands upright, read from the bottom up
	const put = ( t, R, tc, y, w, h, o, fg, weight, big = 1, rot = 0 ) => text.push( { t, R, tc, y, w, h, o, fg: fg || nameColour( t ), weight: weight || 700, big, rot } );
	// a square bar from p to q ([ u, v, y ])
	const bar = ( L, p, q, s, c, hard ) => {

		const D = [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ], l = Math.hypot( ...D ), k = D.map( v => v / l );
		const flat = Math.hypot( k[ 0 ], k[ 1 ] ), a = flat > 0.05 ? [ - k[ 1 ] / flat, k[ 0 ] / flat, 0 ] : [ 1, 0, 0 ];
		const b = [ k[ 1 ] * a[ 2 ] - k[ 2 ] * a[ 1 ], k[ 2 ] * a[ 0 ] - k[ 0 ] * a[ 2 ], k[ 0 ] * a[ 1 ] - k[ 1 ] * a[ 0 ] ], h = s / 2;
		const C = ( e, i, j ) => [ 0, 1, 2 ].map( m => e[ m ] + a[ m ] * h * i + b[ m ] * h * j );
		for ( const [ i0, j0, i1, j1 ] of [ [ - 1, - 1, 1, - 1 ], [ 1, - 1, 1, 1 ], [ 1, 1, - 1, 1 ], [ - 1, 1, - 1, - 1 ] ] ) quad( L, [ C( p, i0, j0 ), C( q, i0, j0 ), C( q, i1, j1 ), C( p, i1, j1 ) ], c, hard );

	};

	for ( const e of d.facade ) {

		const L = e.glow ? glow : body;
		if ( e.t === 'panels' ) { // sheet cladding: sheets w x h with dark joints, no two quite alike

			const R = run( e.a, e.b, e.n ), o = e.o ?? 0.1, nu = Math.max( 1, Math.round( R.l / e.w ) ), nv = Math.max( 1, Math.round( ( e.y1 - e.y0 ) / e.h ) );
			fin( R, 0, R.l, e.y0, e.y1, 0, o, shade( e.c, 0.45 ), L, e.hard );
			for ( let i = 0; i < nu; i ++ ) for ( let j = 0; j < nv; j ++ ) { const w = R.l / nu, h = ( e.y1 - e.y0 ) / nv; face( L, R, i * w + 0.025, ( i + 1 ) * w - 0.025, e.y0 + j * h + 0.025, e.y0 + ( j + 1 ) * h - 0.025, o + 0.02, shade( e.c, 0.9 + ( ( i * 7 + j * 13 + i * j * 3 ) % 9 ) * 0.025 ) ); }

		} else if ( e.t === 'fins' ) { // upright fins in front of a dark wall, a bent line of light across them

			const R = run( e.a, e.b, e.n ), n = Math.round( R.l / e.step );
			// (a blade is one piece, front and two sides: its ends are never seen from the street)
			for ( let i = 0; i <= n; i ++ ) { const t = Math.min( R.l - 0.07, Math.max( 0.07, i * R.l / n ) ); fin( R, t - 0.06, t + 0.06, e.y0, e.y1, 0.35, 0.7, e.c[ ( i * 5 + ( i * i ) % 7 ) % e.c.length ] ); }
			for ( let i = 0; i + 1 < e.line.length; i ++ ) { const [ s, ya ] = e.line[ i ], [ q, yb ] = e.line[ i + 1 ]; bar( glow, [ ...R.at( s * R.l, 0.7 ), ya ], [ ...R.at( q * R.l, 0.7 ), yb ], 0.16, e.light ); }

		} else if ( e.t === 'grid' ) { // a wall of name boards: rows from the top, each left to right; '' = an empty board

			const R = run( e.a, e.b, e.n ), o = e.o ?? 0.5, nr = e.rows.length, g = e.gap ?? 0.3, h = ( e.y1 - e.y0 - g * ( nr - 1 ) ) / nr;
			e.rows.forEach( ( row, r ) => row.forEach( ( s, k ) => { const w = R.l / row.length, t0 = k * w + g / 2, y0 = e.y1 - r * ( h + g ) - h; fin( R, t0, t0 + w - g, y0, y0 + h, o - 0.15, o, e.c ); face( body, { at: ( t, q ) => R.at( 2 * t0 + w - g - t, q ) }, t0, t0 + w - g, y0, y0 + h, o - 0.16, shade( e.c, 0.8 ) ); if ( s ) put( s, R, t0 + ( w - g ) / 2, y0 + h / 2, ( w - g ) * 0.88, h * 0.5, o + 0.06 ); } ) );
			if ( e.rail ) { // the frame the boards hang on, up over the roof edge

				const [ yb, yt ] = e.rail, m = Math.round( R.l / 4 );
				for ( let i = 0; i <= m; i ++ ) bar( body, [ ...R.at( R.l * i / m, o - 0.3 ), yb ], [ ...R.at( R.l * i / m, o - 0.3 ), yt ], 0.14, '#b9bdc1' );
				for ( const y of [ yb + 0.1, yt - 0.45, yt - 0.05 ] ) bar( body, [ ...R.at( 0, o - 0.3 ), y ], [ ...R.at( R.l, o - 0.3 ), y ], 0.1, '#b9bdc1' );

			}

		} else if ( e.t === 'sign' ) { // one name: middle `at` on the wall, room w x h; bg: a board behind it

			const w = e.bw || e.w, R = run( [ e.at[ 0 ] - e.n[ 1 ] * w / 2, e.at[ 1 ] + e.n[ 0 ] * w / 2 ], [ e.at[ 0 ] + e.n[ 1 ] * w / 2, e.at[ 1 ] - e.n[ 0 ] * w / 2 ], e.n ), o = e.o ?? 0.2;
			if ( e.bg ) fin( R, 0, w, e.y - ( e.bh || e.h * 1.5 ) / 2, e.y + ( e.bh || e.h * 1.5 ) / 2, Math.max( 0, o - 0.2 ), o, e.bg, L );
			put( e.s, R, w / 2, e.y, e.w, e.h, o + 0.06, e.fg, e.weight, e.big, e.rot );

		} else if ( e.t === 'glass' ) { // a glazed bay; `front`: a lit shop behind it

			const R = run( e.a, e.b, e.n ), o = e.o ?? 0.12, p = F( ...R.at( 0, o ) ), q = F( ...R.at( R.l, o ) );
			B.wall( e.front ? 'front' : 'curt', ...p, ...q, e.y0, e.y0, e.y1, e.y1, e.front ? 12 : 6, 0, null, !! e.hard );
			for ( const t of [ 0, ...( e.posts || [] ), R.l ] ) fin( R, Math.max( 0, t - 0.08 ), Math.min( R.l, t + 0.08 ), e.y0, e.y1, 0, o + 0.08, e.c || '#2a2d31' );
			slab( body, R, 0, R.l, e.y1, e.y1 + 0.18, 0, o + 0.08, e.c || '#2a2d31' );

		} else if ( e.t === 'dots' ) dots.push( { R: run( e.a, e.b, e.n ), y0: e.y0, y1: e.y1, s0: e.s0 || 0, o: e.o ?? 0.06 } ); // sheets with punched holes: a swarm drawn in the names' atlas; s0: metres into the pattern
		else if ( e.t === 'tri' ) { for ( const [ u, v, y ] of e.p ) { const [ x, z ] = F( u, v ); L.p.push( x, y, z ); col.set( e.c ); L.c.push( col.r, col.g, col.b ); } }
		else if ( e.t === 'flag' ) { const [ x, z ] = F( ...e.at ); flags.push( { x, z, top: e.top, w: e.w, code: e.c } ); } // a cloth on a pole of the facade's own ('bar'): src/flags.js
		else if ( e.t === 'quad' ) quad( L, e.p, e.c, e.hard, e.both );
		else if ( e.t === 'slab' ) slab( L, run( e.a, e.b, e.n ), 0, Math.hypot( e.b[ 0 ] - e.a[ 0 ], e.b[ 1 ] - e.a[ 1 ] ), e.y0, e.y1, e.o0 ?? 0, e.o ?? 0.12, e.c, e.hard );
		else if ( e.t === 'bar' ) for ( let i = 0; i + 1 < e.p.length; i ++ ) bar( L, e.p[ i ], e.p[ i + 1 ], e.s, e.c, e.hard );
		else if ( e.t === 'slats' ) { // a curved screen of level slats, the colour running along it

			const P = e.p, m = e.count, h = ( e.y1 - e.y0 ) / m, a = new THREE.Color( e.c[ 0 ] ), z = new THREE.Color( e.c[ 1 ] );
			const cc = k => '#' + a.clone().lerp( z, k / ( P.length - 1 ) ).getHexString();
			for ( let j = 0; j < m; j ++ ) for ( let i = 0; i + 1 < P.length; i ++ ) quad( body, [ [ ...P[ i ], e.y0 + j * h + 0.05 ], [ ...P[ i + 1 ], e.y0 + j * h + 0.05 ], [ ...P[ i + 1 ], e.y0 + ( j + 1 ) * h - 0.05 ], [ ...P[ i ], e.y0 + ( j + 1 ) * h - 0.05 ] ], [ cc( i ), cc( i + 1 ), cc( i + 1 ), cc( i ) ], false, e.both );

		} else if ( e.t === 'floor' ) { // paving where a block's outline steps back from the street

			const y = Math.max( ...e.p.map( q => gy( ...F( ...q ) ) ) ) + 0.05;
			for ( let i = 1; i + 1 < e.p.length; i ++ ) quad( body, [ [ ...e.p[ 0 ], y ], [ ...e.p[ i ], y ], [ ...e.p[ i + 1 ], y ], [ ...e.p[ i + 1 ], y ] ], e.c, false, true );

		} else console.warn( 'mall-kit: no element', e.t );

	}

	// ---- the names: one atlas for the whole centre ----
	// The site's own one-colour parts (bands, plinths, paint, posts; lamps) go into the same two meshes: a draw less for each of them.
	// Called by malls.js when every ramp and deck of the site is in the builder.
	B.finish = M => {


	for ( const [ k, P ] of [ ...B.parts ] ) {

		const m = M[ k ], L = m.isMeshBasicMaterial ? glow : body;
		if ( d.store ? k === 'front' || k === 'clad' : m.map || m.transparent || m.side !== THREE.FrontSide || k === 'ufloor' ) continue;
		if ( m.map ) m.color.set( k === 'roof' ? '#a4a6a8' : '#b9b8b2' ); // a store: its roof and copings plain, two draws less
		for ( let i = 0; i < P.p.length; i += 3 ) { L.p.push( P.p[ i ], P.p[ i + 1 ], P.p[ i + 2 ] ); L.c.push( m.color.r, m.color.g, m.color.b ); }
		B.parts.delete( k );

	}

	const out = [], mesh = ( g, mat, shadow ) => { const m = new THREE.Mesh( g, mat ); m.castShadow = m.receiveShadow = shadow; out.push( m ); return m; };
	const geo = L => { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( L.p, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( L.c, 3 ) ); g.computeVertexNormals(); return g; };
	if ( body.p.length ) mesh( geo( body ), lift( new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.62, metalness: 0.05 } ), d.style.lift || 0 ), true );
	if ( glow.p.length ) mesh( geo( glow ), new THREE.MeshBasicMaterial( { vertexColors: true } ), false );
	if ( flags.length ) out.push( buildCloth( flags ) );
	if ( text.length || dots.length ) {

		const W = 1024, RH = 64, c = document.createElement( 'canvas' ), cells = new Map(), g = c.getContext( '2d' );
		let x = 0, y = 0, row = RH;
		const font = ( w, b ) => `${w} ${44 * b}px "Helvetica Neue", Arial, Helvetica, sans-serif`, key = s => s.t + s.fg + s.weight + s.big;
		for ( const s of [ ...text ].sort( ( a, b ) => b.big - a.big ) ) { // the tall rows first

			const k = key( s ), rh = RH * s.big;
			if ( cells.has( k ) ) continue;
			g.font = font( s.weight, s.big );
			const w = Math.min( W, Math.ceil( ( g.measureText( s.t ).width || s.t.length * 26 * s.big ) + 14 ) );
			if ( x + w > W || rh !== row ) { if ( x ) y += row; x = 0; row = rh; }
			cells.set( k, { x, y, w, h: rh, s } ); x += w;

		}

		const DH = 256, DW = 40, dy = text.length ? y + row : 0; // the holes' cell: 40 m of wall, 256 px high
		c.width = W; c.height = Math.max( 256, 2 ** Math.ceil( Math.log2( dots.length ? dy + DH : y + row ) ) ); // (sizing the canvas clears it: measured first, drawn now)
		g.textBaseline = 'middle'; g.textAlign = 'center';
		for ( const q of cells.values() ) { g.font = font( q.s.weight, q.s.big ); g.fillStyle = q.s.fg; g.fillText( q.s.t, q.x + q.w / 2, q.y + q.h / 2 + 2 * q.s.big, q.w - 8 ); }
		if ( dots.length ) punch( g, dy, W, DH );
		const tex = new THREE.CanvasTexture( c ); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
		const p = [], t = [];
		for ( const s of text ) {

			const q = cells.get( key( s ) ), cap = 32 / RH; // the capitals fill half a cell
			let h = s.h / cap, w = h * q.w / q.h; if ( w > s.w ) { h *= s.w / w; w = s.w; }
			const a = F( ...s.R.at( s.tc - w / 2, s.o ) ), b = F( ...s.R.at( s.tc + w / 2, s.o ) ), y0 = s.y - h / 2, y1 = s.y + h / 2;
			const u0 = q.x / W, u1 = ( q.x + q.w ) / W, v1 = 1 - q.y / c.height, v0 = 1 - ( q.y + q.h ) / c.height;
			if ( s.rot ) { // turned a quarter to the left: its foot on the right, its first letter at the bottom

				const a = F( ...s.R.at( s.tc - h / 2, s.o ) ), b = F( ...s.R.at( s.tc + h / 2, s.o ) ), y0 = s.y - w / 2, y1 = s.y + w / 2;
				p.push( a[ 0 ], y0, a[ 1 ], b[ 0 ], y0, b[ 1 ], b[ 0 ], y1, b[ 1 ], a[ 0 ], y0, a[ 1 ], b[ 0 ], y1, b[ 1 ], a[ 0 ], y1, a[ 1 ] );
				t.push( u0, v1, u0, v0, u1, v0, u0, v1, u1, v0, u1, v1 );
				continue;

			}
			p.push( a[ 0 ], y0, a[ 1 ], b[ 0 ], y0, b[ 1 ], b[ 0 ], y1, b[ 1 ], a[ 0 ], y0, a[ 1 ], b[ 0 ], y1, b[ 1 ], a[ 0 ], y1, a[ 1 ] );
			t.push( u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1 );

		}

		for ( const q of dots ) for ( let s = 0; s < q.R.l - 0.01; ) { // cut where the pattern starts again

			const m = ( q.s0 + s ) % DW, e = Math.min( q.R.l, s + DW - m ), a = F( ...q.R.at( s, q.o ) ), b = F( ...q.R.at( e, q.o ) );
			const u0 = m / DW, u1 = ( m + e - s ) / DW, v1 = 1 - ( dy + 2 ) / c.height, v0 = 1 - ( dy + DH - 2 ) / c.height;
			p.push( a[ 0 ], q.y0, a[ 1 ], b[ 0 ], q.y0, b[ 1 ], b[ 0 ], q.y1, b[ 1 ], a[ 0 ], q.y0, a[ 1 ], b[ 0 ], q.y1, b[ 1 ], a[ 0 ], q.y1, a[ 1 ] );
			t.push( u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1 );
			s = e;

		}

		const G = new THREE.BufferGeometry(); G.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); G.setAttribute( 'uv', new THREE.Float32BufferAttribute( t, 2 ) );
		mesh( G, new THREE.MeshBasicMaterial( { map: tex, transparent: true, alphaTest: 0.08, depthWrite: false } ), false );

	}

	( malls.boards || ( malls.boards = [] ) ).push( ...out );

	};

}
