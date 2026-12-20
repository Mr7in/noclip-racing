import * as THREE from 'three';
import { Mass, lit, canvas } from './pakri.js';
import { climb, STEPS, BANK, DECK_Y, LIP } from './teletorn-climb.js';
import { T, rAt } from './teletorn-tower.js';

// the spiral ramp of Teletorni trepijooks, drawn only while the run is on (teletorn.js): the deck with a stripe for every one of the 916 steps,
// red and white edges, steel arms to the shaft, the step numbers, the stop line on the terrace. Three draws.
const ease = t => { t = Math.max( 0, Math.min( 1, t ) ); return t * t * ( 3 - 2 * t ); };
export function buildRamp( group ) {

	const { C, N, L } = climb(), M = new Mass(), per = STEPS / ( L - 8 );
	const bank = c => BANK * ease( ( c.s - 20 ) / 30 ) * ease( ( N - 26 - c.s ) / 25 );
	const P = ( i, v, d = 0 ) => { const c = C[ i ]; return [ c.x + c.nx * v, c.y + v * bank( c ) + d, c.z + c.nz * v ]; };
	const pos = [], uv = [], idx = [];
	for ( let i = 0; i < N; i ++ ) { const w = C[ i ].w / 2; for ( const [ v, a ] of [ [ - w, 0 ], [ 0, 0.5 ], [ w, 1 ] ] ) { pos.push( ...P( i, v ) ); uv.push( a, C[ i ].s * per / 4 ); } }
	const up = ( a, b, c ) => { const q = k => pos.slice( k * 3, k * 3 + 3 ), [ p, r, s ] = [ q( a ), q( b ), q( c ) ]; return ( r[ 2 ] - p[ 2 ] ) * ( s[ 0 ] - p[ 0 ] ) - ( r[ 0 ] - p[ 0 ] ) * ( s[ 2 ] - p[ 2 ] ) > 0; }, flip = ! up( 0, 1, 3 );
	for ( let i = 0; i + 1 < N; i ++ ) for ( const k of [ 0, 1 ] ) { const a = i * 3 + k, b = a + 1, c = a + 3, d = a + 4; if ( flip ) idx.push( a, c, b, b, c, d ); else idx.push( a, b, c, b, d, c ); }
	// four steps a picture: pale planks, a dark nosing at each step's edge
	const tex = canvas( 256, 256, ( g, W, H ) => {

		for ( let k = 0; k < 4; k ++ ) { const y = k * 64; g.fillStyle = k % 2 ? '#a7a9a6' : '#b7b8b3'; g.fillRect( 0, y, W, 64 ); g.fillStyle = 'rgba(60,62,62,0.16)'; for ( let j = 8; j < 64; j += 9 ) g.fillRect( 0, y + j, W, 1.5 ); g.fillStyle = '#3c4143'; g.fillRect( 0, y, W, 9 ); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect( 0, y + 9, W, 2 ); }

	} );
	const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) ); g.setIndex( idx ); g.computeVertexNormals();
	const deck = new THREE.Mesh( g, lit( new THREE.MeshStandardMaterial( { map: tex, roughness: 0.9, metalness: 0 } ), 0.1 ) );

	// the edges (a flat painted kerb to drive on: one can fall), the underside, a girder down the middle
	for ( let i = 0; i + 2 < N; i += 2 ) {

		const a = C[ i ].w / 2, b = C[ i + 2 ].w / 2, col = ( i >> 2 ) & 1 ? 0xe9e6de : 0xc0392b;
		for ( const s of [ - 1, 1 ] ) { const q = ( k, w, o, d ) => P( k, s * ( w + o ), d ); M.quad( q( i, a, - 0.45, 0.012 ), q( i, a, LIP, 0.03 ), q( i + 2, b, LIP, 0.03 ), q( i + 2, b, - 0.45, 0.012 ), col ); M.quad( q( i, a, LIP, 0.03 ), q( i, a, LIP, - 0.55 ), q( i + 2, b, LIP, - 0.55 ), q( i + 2, b, LIP, 0.03 ), col ); }
		M.quad( P( i, - a, - 0.5 ), P( i, a, - 0.5 ), P( i + 2, b, - 0.5 ), P( i + 2, - b, - 0.5 ), 0x7b8083 );

	}
	// an arm to the shaft every 16 m, a stay under it
	const X = T.x, Z = T.z, Y = T.y;
	const inner = h => h < 150 ? rAt( h ) : h < 158 ? 4.3 : h < 167 ? 4.9 + ( h - 158 ) * 0.75 : 16.6;
	for ( let i = 30; i < N - 60; i += 16 ) {

		const c = C[ i ], h = c.y - Y, e = Math.hypot( c.x - X, c.z - Z ), ux = ( c.x - X ) / e, uz = ( c.z - Z ) / e, at = ( r, y ) => [ X + ux * r, y, Z + uz * r ];
		M.bar( at( inner( h - 0.8 ), c.y - 0.9 ), at( e + c.w * 0.35, c.y - 0.75 ), 0.34, 0x8d9396 );
		if ( h > 22 && h < 165 ) M.bar( at( inner( h - 8 ), c.y - 8.5 ), at( e, c.y - 0.9 ), 0.24, 0x8d9396 );

	}
	const body = new THREE.Mesh( M.geo(), lit( new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide } ), 0.22 ) );

	// the numbers: every hundredth step, and what to do at the top
	const W = [ 100, 200, 300, 400, 500, 600, 700, 800, 900, 'STOP' ], atlas = canvas( 1024, 1024, ( q, w, h ) => { q.clearRect( 0, 0, w, h ); q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '700 150px Barlow, Arial, sans-serif'; W.forEach( ( t, k ) => { q.fillStyle = k === 9 ? '#ffc21a' : '#ffffff'; q.fillText( String( t ), ( k % 2 ) * 512 + 256, Math.floor( k / 2 ) * 200 + 100 ); } ); } );
	const lp = [], lu = [];
	const label = ( k, put ) => { const u0 = ( k % 2 ) / 2, v1 = 1 - Math.floor( k / 2 ) * 200 / 1024, v0 = v1 - 200 / 1024; for ( const [ a, b ] of [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 0 ], [ 1, 1 ], [ 0, 1 ] ] ) { lp.push( ...put( a - 0.5, b - 0.5 ) ); lu.push( u0 + a / 2, v0 + b * ( v1 - v0 ) ); } };
	// ( the reader drives up the ramp: the letters' right is the driver's right )
	for ( let k = 0; k < 9; k ++ ) { const i = Math.round( W[ k ] / per ); label( k, ( a, b ) => { const j = Math.max( 0, Math.min( N - 1, i + Math.round( b * 5 ) ) ), c = C[ j ], rs = - c.tz * c.nx + c.tx * c.nz; return P( j, a * 5.4 * ( rs > 0 ? 1 : - 1 ), 0.05 ); } ); }
	{ const c = C[ N - 1 ], a0 = Math.atan2( c.x - X, c.z - Z ) + 0.55; label( 9, ( a, b ) => { const q = a0 + b * 0.36, r = 14.2 + a * 4.2; return [ X + Math.sin( q ) * r, DECK_Y + 0.09, Z + Math.cos( q ) * r ]; } ); }
	const lg = new THREE.BufferGeometry(); lg.setAttribute( 'position', new THREE.Float32BufferAttribute( lp, 3 ) ); lg.setAttribute( 'uv', new THREE.Float32BufferAttribute( lu, 2 ) ); lg.setAttribute( 'normal', new THREE.Float32BufferAttribute( lp.map( ( _, k ) => k % 3 === 1 ? 1 : 0 ), 3 ) );
	const text = new THREE.Mesh( lg, new THREE.MeshStandardMaterial( { map: atlas, transparent: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 4 } ) );
	for ( const m of [ deck, body ] ) m.castShadow = true;
	for ( const m of [ deck, body, text ] ) { m.receiveShadow = true; group.add( m ); }

}
