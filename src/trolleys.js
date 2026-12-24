import * as THREE from 'three';

// Trolley shelters in the stores' car parks (Martin, 24 Dec 2026: "the places where one takes the trolleys back"): a pipe frame over one stall or
// two, clear walls on three sides, a low vault, open to the aisle, a blue KÄRUD board on the side, rows of nested trolleys. Shape after the
// photograph of Sikupilli's "kärumaja" (ERR, 29 Sep 2026). Where they stand: scripts/stores/shelters.py. All of a store's shelters are two draws
// (frame and trolleys, clear walls), shown near the car only; solid by posts like Ülemiste's (src/ulemiste-lot.js).

const LIFT = 0.075, H = 2.05, RISE = 0.35; // the car park's asphalt is drawn 7.5 cm over the wheels' ground (roads.js)
let MAT = null;
function mats() {

	if ( MAT ) return MAT;
	const c = document.createElement( 'canvas' ); c.width = 128; c.height = 64; const g = c.getContext( '2d' );
	g.fillStyle = '#fff'; g.fillRect( 0, 0, 128, 64 ); g.fillStyle = '#1767b1'; g.fillRect( 0, 8, 128, 56 );
	g.fillStyle = '#fff'; g.font = '800 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText( 'KÄRUD', 64, 38, 116 );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	return MAT = { body: new THREE.MeshStandardMaterial( { vertexColors: true, map: t, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide } ),
		clear: new THREE.MeshStandardMaterial( { color: 0xd3e4e6, roughness: 0.15, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide } ) };

}

// b: [ back left, back right, open right, open left ] as x, z pairs; colour of the frame and of the trolleys' handles by chain
const HANDLE = { selver: '#d2202a', coop: '#0a8fcb', maxima: '#22399c', lidl: '#0a50a8', rimi: '#d5211e', bauhof: '#e4551d', krauta: '#f39200', bauhaus: '#d3141d', depo: '#d3222a', espak: '#01285f', decora: '#ffe800', grossi: '#cd1f2b' };
export function buildTrolleys( bays, chain, ground ) {

	const P = [], C = [], T = [], G = [], posts = [], col = new THREE.Color(), W = 4 / 128, w0 = 2 / 64; // the plain white strip at the top of the board's picture
	const quad = ( a, b, c, d, s, uv ) => { col.set( s ); for ( const k of [ a, b, c, a, c, d ] ) { P.push( ...k ); C.push( col.r, col.g, col.b ); } if ( uv ) T.push( 0, 0, 1, 0, 1, 0.87, 0, 0, 1, 0.87, 0, 0.87 ); else for ( let i = 0; i < 6; i ++ ) T.push( W, 1 - w0 ); };
	for ( const b of bays ) {

		const wd = Math.hypot( b[ 2 ] - b[ 0 ], b[ 3 ] - b[ 1 ] ), dp = Math.hypot( b[ 6 ] - b[ 0 ], b[ 7 ] - b[ 1 ] ), L = Math.min( dp - 0.3, 4.8 );
		const u = [ ( b[ 2 ] - b[ 0 ] ) / wd, ( b[ 3 ] - b[ 1 ] ) / wd ], v = [ ( b[ 6 ] - b[ 0 ] ) / dp, ( b[ 7 ] - b[ 1 ] ) / dp ], mx = ( b[ 0 ] + b[ 4 ] ) / 2, mz = ( b[ 1 ] + b[ 5 ] ) / 2, y = ground( mx, mz ) + LIFT, hw = wd / 2 - 0.12;
		const ox = ( b[ 0 ] + b[ 2 ] ) / 2, oz = ( b[ 1 ] + b[ 3 ] ) / 2, at = ( a, q, h ) => [ ox + u[ 0 ] * a + v[ 0 ] * q, y + h, oz + u[ 1 ] * a + v[ 1 ] * q ];
		const bar = ( a0, q0, h0, a1, q1, h1, s, c ) => { // a square pipe between two points: four sides

			const d = [ a1 - a0, q1 - q0, h1 - h0 ], l = Math.hypot( ...d ), k = Math.abs( d[ 2 ] ) / l > 0.9 ? [ [ s, 0, 0 ], [ 0, s, 0 ] ] : Math.abs( d[ 0 ] ) > Math.abs( d[ 1 ] ) ? [ [ 0, s, 0 ], [ 0, 0, s ] ] : [ [ s, 0, 0 ], [ 0, 0, s ] ];
			const E = ( e, i, j ) => at( e[ 0 ] + ( k[ 0 ][ 0 ] * i + k[ 1 ][ 0 ] * j ) / 2, e[ 1 ] + ( k[ 0 ][ 1 ] * i + k[ 1 ][ 1 ] * j ) / 2, e[ 2 ] + ( k[ 0 ][ 2 ] * i + k[ 1 ][ 2 ] * j ) / 2 );
			const A = [ a0, q0, h0 ], B = [ a1, q1, h1 ], R = [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ];
			for ( let i = 0; i < 4; i ++ ) { const p = R[ i ], q = R[ ( i + 1 ) % 4 ]; quad( E( A, ...p ), E( A, ...q ), E( B, ...q ), E( B, ...p ), c ); }

		};
		const pipe = '#8fa39a', arch = [ - 1, - 0.5, 0, 0.5, 1 ].map( s => [ s * hw, H + RISE * ( 1 - s * s ) ] ), n = 3;
		for ( let k = 0; k <= n; k ++ ) {

			const q = 0.15 + ( L - 0.15 ) * k / n;
			for ( const s of [ - 1, 1 ] ) bar( s * hw, q, 0, s * hw, q, H, 0.06, pipe );
			for ( let i = 0; i < 4; i ++ ) bar( arch[ i ][ 0 ], q, arch[ i ][ 1 ], arch[ i + 1 ][ 0 ], q, arch[ i + 1 ][ 1 ], 0.05, pipe );

		}

		for ( const s of [ - 1, 1 ] ) for ( const h of [ 0.35, 1.05, H ] ) bar( s * hw, 0.15, h, s * hw, L, h, 0.05, pipe );
		for ( const h of [ 0.35, 1.05, H ] ) bar( - hw, 0.15, h, hw, 0.15, h, 0.05, pipe );
		// clear sheets: two sides, the back, the vault
		const sheet = ( a, b2, c, d ) => { for ( const k of [ a, b2, c, a, c, d ] ) G.push( ...k ); };
		for ( const s of [ - 1, 1 ] ) sheet( at( s * hw, 0.15, 0.2 ), at( s * hw, L, 0.2 ), at( s * hw, L, H ), at( s * hw, 0.15, H ) );
		sheet( at( - hw, 0.15, 0.2 ), at( hw, 0.15, 0.2 ), at( hw, 0.15, H ), at( - hw, 0.15, H ) );
		for ( let i = 0; i < 4; i ++ ) sheet( at( arch[ i ][ 0 ], 0.1, arch[ i ][ 1 ] + 0.03 ), at( arch[ i ][ 0 ], L + 0.1, arch[ i ][ 1 ] + 0.03 ), at( arch[ i + 1 ][ 0 ], L + 0.1, arch[ i + 1 ][ 1 ] + 0.03 ), at( arch[ i + 1 ][ 0 ], 0.1, arch[ i + 1 ][ 1 ] + 0.03 ) );
		// the board, on both long sides near the open end, read from outside
		for ( const s of [ - 1, 1 ] ) { const x = s * ( hw + 0.05 ), q0 = L - 1.5, q1 = L - 0.3, [ l, r ] = s > 0 ? [ q1, q0 ] : [ q0, q1 ], [ e, f ] = ( u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) > 0 ? [ l, r ] : [ r, l ]; quad( at( x, e, 1.15 ), at( x, f, 1.15 ), at( x, f, 1.75 ), at( x, e, 1.75 ), '#ffffff', true ); quad( at( x - s * 0.03, e, 1.15 ), at( x - s * 0.03, f, 1.15 ), at( x - s * 0.03, f, 1.75 ), at( x - s * 0.03, e, 1.75 ), '#1767b1' ); }
		// trolleys nested in rows: a basket tapering to the front, its rim, the handles in the chain's colour
		const rows = Math.max( 2, Math.round( ( wd - 0.3 ) / 1.05 ) ), rw = ( wd - 0.3 ) / rows, hc = HANDLE[ chain ] || '#d2202a';
		for ( let r = 0; r < rows; r ++ ) {

			const a = - ( wd - 0.3 ) / 2 + rw * ( r + 0.5 ), m = 3 + Math.abs( Math.round( ( b[ 0 ] * 7 + b[ 1 ] * 13 + r * 5 ) ) ) % 6, q1 = 0.4 + 0.75 + m * 0.3, w = 0.26;
			for ( const s of [ - 1, 1 ] ) quad( at( a + s * w, 0.4, 0.55 ), at( a + s * w, q1, 0.45 ), at( a + s * w, q1, 0.98 ), at( a + s * w, 0.4, 0.85 ), '#a9afb4' );
			quad( at( a - w, 0.4, 0.5 ), at( a + w, 0.4, 0.5 ), at( a + w, q1, 0.45 ), at( a - w, q1, 0.45 ), '#7f858a' );
			quad( at( a - w, q1, 0.45 ), at( a + w, q1, 0.45 ), at( a + w, q1, 0.98 ), at( a - w, q1, 0.98 ), '#b9bec2' );
			for ( let k = 0; k <= m; k ++ ) { const q = q1 - k * 0.3; bar( a - w - 0.03, q + 0.04, 1.0, a + w + 0.03, q + 0.04, 1.0, 0.05, hc ); }
			for ( const s of [ - 1, 1 ] ) { bar( a + s * w, 0.5, 0.12, a + s * w, q1 - 0.05, 0.12, 0.05, '#4b4f53' ); bar( a + s * w, q1 - 0.1, 0.06, a + s * w, q1 - 0.1, 0.5, 0.04, '#8d9398' ); }

		}

		// solid: posts round three sides
		const put = ( a, q ) => { const [ x, , z ] = at( a, q, 0 ); posts.push( { type: - 1, solid: true, x, z, y, h: H, r: 0.3, fallen: false, fell() {} } ); };
		for ( let q = 0.3; q <= L - 0.2; q += 0.65 ) for ( const s of [ - 1, 1 ] ) put( s * hw, q );
		for ( let a = - hw + 0.5; a < hw - 0.3; a += 0.65 ) put( a, 0.3 );

	}

	const grp = new THREE.Group(), M = mats(), geo = ( p, more ) => { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); if ( more ) { g.setAttribute( 'color', new THREE.Float32BufferAttribute( C, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( T, 2 ) ); } g.computeVertexNormals(); return g; };
	const body = new THREE.Mesh( geo( P, true ), M.body ), clear = new THREE.Mesh( geo( G ), M.clear );
	body.receiveShadow = true; clear.renderOrder = 6;
	grp.add( body, clear );
	return { grp, posts };

}
