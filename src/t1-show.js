import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { staggerAdds } from './reveal.js';
import { idleStep } from './idle.js';
import { placeTex, bakeCheck } from './place-tex.js';
import { f, U, V, FRONT, FRONT_S, WHEEL } from './t1-plan.js';

// T1 keskus, what the mall kit cannot draw (Martin, 25 Dec 2026: "ehitada välja T1 katusel olev vaateratas ja terve T1 keskus tee ilusaks ja pane seda vaateratast ka
// ringi käima"): the Skywheel that turns, its cabins hanging upright, and the metal skin of slanted panels round the west and north fronts. The wheel's stand, the
// windows, the doors and the names: src/t1.js. Three meshes. The wheel turns by the clock, so every player sees it in the same place. .claude/rules/places/t1.md.

const BUILD = 1100, SEE = 3200;
export const BAKE = import.meta.env.DEV ? () => ( { 't1/skin': paintSkin } ) : null;
// one tile, 12 x 8 panels of 1.9 x 1.35 m: each cut by its diagonal, every half in one of three greys, some with punched holes
function paintSkin() {

	const c = document.createElement( 'canvas' ); c.width = 512; c.height = 256; const g = c.getContext( '2d' ), nx = 12, ny = 8, w = 512 / nx, h = 256 / ny; let s = 11; const r = () => ( s = s * 16807 % 2147483647 ) / 2147483647, C = [ '#262b2d', '#2d3335', '#6f7974', '#7f8983', '#8b958e' ];
	for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const x = i * w, y = j * h, dark = ( i + j ) % 2, a = C[ dark ? 0 + ( r() < 0.5 ) : 2 + Math.floor( r() * 3 ) ], b = C[ r() < 0.68 ? ( dark ? 2 + Math.floor( r() * 3 ) : 0 ) : dark ? 1 : 3 ];
		for ( const [ col, P ] of [ [ a, [ [ x, y ], [ x + w, y ], [ x, y + h ] ] ], [ b, [ [ x + w, y ], [ x + w, y + h ], [ x, y + h ] ] ] ] ) { g.fillStyle = col; g.beginPath(); P.forEach( ( p, k ) => k ? g.lineTo( ...p ) : g.moveTo( ...p ) ); g.fill(); }
		if ( r() < 0.45 ) { g.fillStyle = 'rgba(0,0,0,.22)'; for ( let u = 5; u < w - 3; u += 6 ) for ( let v = 4; v < h - 3; v += 6 ) g.fillRect( x + u, y + v, 2, 2 ); }
		g.strokeStyle = 'rgba(10,12,13,.55)'; g.lineWidth = 1; g.strokeRect( x + 0.5, y + 0.5, w - 1, h - 1 );

	}
	return c;

}

export class T1Show {

	constructor( world, scene ) {

		this.world = world; this.state = 0; this.t = 0; this.wheel = null; this.group = staggerAdds( new THREE.Group() ); scene.add( this.group );
		this.c = f( ...WHEEL.hub ); this.m = new THREE.Matrix4(); if ( import.meta.env.DEV ) bakeCheck( 't1/skin', paintSkin );

	}

	update( x, z ) {

		const d = Math.hypot( x - this.c[ 0 ], z - this.c[ 1 ] );
		if ( -- this.t <= 0 ) { this.t = 15; this.group.visible = d < SEE; if ( this.state === 0 && d < BUILD ) { this.state = 1; this.build().catch( e => { console.warn( 't1 show', e ); this.state = 0; } ); } }
		if ( ! this.wheel || ! this.group.visible || d > 1500 && this.t % 4 ) return; // (far away a step every fourth frame is not seen)
		const a = ( Date.now() / 1000 % WHEEL.T ) / WHEEL.T * Math.PI * 2; this.wheel.rotation.z = a; this.wheel.updateMatrix();
		for ( let i = 0; i < WHEEL.n; i ++ ) { const b = a + i / WHEEL.n * Math.PI * 2; this.m.makeTranslation( Math.cos( b ) * WHEEL.R, Math.sin( b ) * WHEEL.R, 0 ); this.cabins.setMatrixAt( i, this.m ); }
		this.cabins.instanceMatrix.needsUpdate = true;

	}

	async build() {

		const step = q => idleStep( 't1show', q );
		const skin = await placeTex( 't1/skin', { tile: true, repeat: true } );
		await step( () => {

			// the skin 0.4 m before the map's wall; up to each part's own roof edge
			const p = [], u = [], TOP = [ [ 0, 27.5, 75 ], [ 27.5, 131, 70.3 ], [ 131, 219, 63 ] ];
			for ( const [ a, b, y1 ] of TOP ) { const S = [ a, ...FRONT_S.filter( s => s > a && s < b ), b ]; for ( let i = 0; i + 1 < S.length; i ++ ) { let k = 0; while ( FRONT_S[ k + 1 ] < ( S[ i ] + S[ i + 1 ] ) / 2 ) k ++; const A = FRONT[ k ], B = FRONT[ k + 1 ], l = FRONT_S[ k + 1 ] - FRONT_S[ k ], n = [ ( B[ 1 ] - A[ 1 ] ) / l, - ( B[ 0 ] - A[ 0 ] ) / l ], q = s => { const t = ( s - FRONT_S[ k ] ) / l; return f( A[ 0 ] + ( B[ 0 ] - A[ 0 ] ) * t + n[ 0 ] * 0.4, A[ 1 ] + ( B[ 1 ] - A[ 1 ] ) * t + n[ 1 ] * 0.4 ); }, P = q( S[ i ] ), Q = q( S[ i + 1 ] ), y0 = 43.8; for ( const [ e, y, s ] of [ [ Q, y0, S[ i + 1 ] ], [ P, y0, S[ i ] ], [ P, y1, S[ i ] ], [ Q, y0, S[ i + 1 ] ], [ P, y1, S[ i ] ], [ Q, y1, S[ i + 1 ] ] ] ) { p.push( e[ 0 ], y, e[ 1 ] ); u.push( - s / 22.8, ( y - 43.8 ) / 10.8 ); } } }
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( u, 2 ) ); g.computeVertexNormals();
			const m = new THREE.Mesh( g, new THREE.MeshLambertMaterial( { map: skin, color: skin ? 0xffffff : 0x565d5b, emissive: skin ? 0xffffff : 0x000000, emissiveMap: skin, emissiveIntensity: 0.3, side: THREE.DoubleSide } ) ); m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add( m );

		} );
		let parts = null; // (the wheel in three steps: rim and spokes, hub and lamps, the cabins)
		await step( () => {

			const M = new THREE.MeshLambertMaterial( { vertexColors: true } ), paint = ( g, c ) => { const k = new THREE.Color( c ), n = g.attributes.position.count, a = new Float32Array( n * 3 ); for ( let i = 0; i < n; i ++ ) a.set( [ k.r, k.g, k.b ], i * 3 ); g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); g.deleteAttribute( 'uv' ); return g; };
			const A = new THREE.Vector3(), B = new THREE.Vector3(), Z = new THREE.Vector3( 0, 1, 0 ), q = new THREE.Quaternion(), rod = ( a, b, w, c ) => { A.set( ...a ); B.set( ...b ); const l = A.distanceTo( B ); q.setFromUnitVectors( Z, B.clone().sub( A ).normalize() ); return paint( new THREE.CylinderGeometry( w, w, l, 5, 1, true ).applyQuaternion( q ).translate( ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ), c ); };
			const R = WHEEL.R, n = WHEEL.n, W = '#eef0f1', G = [], P = ( a, r, z ) => [ Math.cos( a ) * r, Math.sin( a ) * r, z ], turn = i => i / n * Math.PI * 2;
			for ( const z of [ - 1.1, 1.1 ] ) for ( const [ r, w ] of [ [ R, 0.19 ], [ R - 2, 0.1 ] ] ) G.push( paint( new THREE.TorusGeometry( r, w, 5, 81 ).translate( 0, 0, z ), W ) );
			for ( let i = 0; i < n; i ++ ) { const a = turn( i ), b = turn( i + 1 ); G.push( rod( P( a, R, - 1.1 ), P( a, R, 1.1 ), 0.1, W ) ); for ( const z of [ - 1.1, 1.1 ] ) { G.push( rod( P( a, R - 2, z ), P( ( a + b ) / 2, R, z ), 0.06, W ), rod( P( ( a + b ) / 2, R, z ), P( b, R - 2, z ), 0.06, W ) ); G.push( rod( P( a + ( i % 2 ? 0.5 : - 0.5 ), 0.9, z * 1.7 ), P( a, R - 2, z ), 0.035, '#c9ced1' ) ); } }
			for ( let i = 0; i < 9; i ++ ) { const a = i / 9 * Math.PI * 2; for ( const z of [ - 1.1, 1.1 ] ) for ( const s of [ - 1, 1 ] ) G.push( rod( P( a + s * 0.7, 0.8, z * 1.6 ), P( a + s * 0.055, R - 2, z ), 0.11, W ) ); for ( let k = 1; k < 5; k ++ ) { const r = R * k / 5.3; G.push( rod( P( a - 0.7 * 0.8 / r - 0.03, r, - 1.3 ), P( a + 0.7 * 0.8 / r + 0.03, r, 1.3 ), 0.05, W ) ); } }
			parts = [ G, M, paint, rod ];

		} );
		await step( () => {

			const [ G, M, paint, rod ] = parts, W = '#eef0f1', R = WHEEL.R, n = WHEEL.n, P = ( a, r, z ) => [ Math.cos( a ) * r, Math.sin( a ) * r, z ];
			G.push( paint( new THREE.CylinderGeometry( 1.5, 1.5, 4, 18 ).rotateX( Math.PI / 2 ), W ) ); for ( const z of [ - 2.05, 2.05 ] ) G.push( paint( new THREE.CircleGeometry( 1.45, 18 ).rotateY( z < 0 ? Math.PI : 0 ).translate( 0, 0, z ), '#d3245f' ) );
			for ( let i = 0; i < 81; i ++ ) { const a = i / 81 * Math.PI * 2; for ( const z of [ - 1.31, 1.31 ] ) G.push( paint( new THREE.PlaneGeometry( 0.42, 0.13 ).rotateZ( a + Math.PI / 2 ).rotateY( z < 0 ? Math.PI : 0 ).translate( ...P( z < 0 ? Math.PI - a : a, R, z ) ), '#ff9fc4' ) ); } // the lamps on the rim
			parts.push( mergeGeometries( G.map( g => g.index ? g.toNonIndexed() : g ) ) );

		} );
		await step( () => {

			const [ , M, , rod, geo ] = parts, R = WHEEL.R, n = WHEEL.n;
			const wheel = this.wheel = new THREE.Mesh( geo, M ); wheel.matrixAutoUpdate = false;
			// a cabin hangs under its pivot: rounded shell, dark glass all round, a roof
			const H = [ [ 0.35, - 2.62 ], [ 0.82, - 2.5 ], [ 0.98, - 2.05 ], [ 1.02, - 1.45 ], [ 0.95, - 0.75 ], [ 0.72, - 0.36 ], [ 0.12, - 0.28 ] ].map( p => new THREE.Vector2( ...p ) ), c = new THREE.LatheGeometry( H, 10 ).toNonIndexed(), pc = c.attributes.position, col = new Float32Array( pc.count * 3 );
			for ( let i = 0; i < pc.count; i += 3 ) { const y = ( pc.getY( i ) + pc.getY( i + 1 ) + pc.getY( i + 2 ) ) / 3, k = y > - 1.95 && y < - 0.62 ? [ 0.16, 0.2, 0.23 ] : [ 1, 1, 1 ]; for ( let j = 0; j < 3; j ++ ) col.set( k, ( i + j ) * 3 ); } c.setAttribute( 'color', new THREE.BufferAttribute( col, 3 ) ); c.deleteAttribute( 'uv' );
			const cab = mergeGeometries( [ c, rod( [ 0, 0, - 1.1 ], [ 0, 0, 1.1 ], 0.09, '#ffffff' ).toNonIndexed(), rod( [ 0, 0, 0 ], [ 0, - 0.4, 0 ], 0.12, '#ffffff' ).toNonIndexed() ] ), I = this.cabins = new THREE.InstancedMesh( cab, M, n );
			for ( let i = 0; i < n; i ++ ) I.setColorAt( i, new THREE.Color( i % 9 === 4 ? '#c4161c' : '#3b4247' ) ); I.boundingSphere = new THREE.Sphere( new THREE.Vector3(), R + 4 ); I.instanceMatrix.setUsage( THREE.DynamicDrawUsage ); I.matrixAutoUpdate = false;
			const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.makeBasis( new THREE.Vector3( U[ 0 ], 0, U[ 1 ] ), new THREE.Vector3( 0, 1, 0 ), new THREE.Vector3( V[ 0 ], 0, V[ 1 ] ) ).setPosition( this.c[ 0 ], WHEEL.y, this.c[ 1 ] ); g.add( wheel, I ); g.updateMatrixWorld( true ); wheel.castShadow = I.castShadow = false; this.group.add( g );

		} );
		this.state = 2;

	}

}
