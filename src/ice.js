import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bussipark } from './bussipark.js';
import { ICE } from './vehicle.js';
import { idleStep } from './idle.js';
import { ICE_SITES, inPoly, bankAt, iceClear, iceSiteAt, BANK_W } from './ice-rules.js';
export { ICE_SITES, iceClear, iceSiteAt };

// The slippery tracks at Männiku and in LaitseRallyPark (Martin, 26 Dec 2026: find the libedarajad, build them, a gymkhana on each, ice
// that cannot be driven on ordinary tyres and holds on studs). Shapes, sources and courses: src/ice-rules.js. Built on the bus
// depot's class (cones, paint, posts, the start line). One mesh of ice with its snow bank, the yard's asphalt where the map has
// none, one sign: no textures of its own but the sign's.
const ICE_UP = 0.035, LOT_UP = 0.05; // over the ground under them
const mix = ( a, b, t ) => a.map( ( v, i ) => v + ( b[ i ] - v ) * t );
const col = h => { const c = new THREE.Color( h ); return [ c.r, c.g, c.b ]; };
const FROST = col( 0xe4eaed ), CLEAR = col( 0xb3c3cb ), REAL = col( 0x93adba ), SNOW = col( 0xf7f9fa );
const hash = ( i, j ) => { const s = Math.sin( i * 127.1 + j * 311.7 ) * 43758.5453; return s - Math.floor( s ); };
const noise = ( x, z ) => { const i = Math.floor( x ), j = Math.floor( z ), f = x - i, g = z - j, u = f * f * ( 3 - 2 * f ), v = g * g * ( 3 - 2 * g ); return ( hash( i, j ) * ( 1 - u ) + hash( i + 1, j ) * u ) * ( 1 - v ) + ( hash( i, j + 1 ) * ( 1 - u ) + hash( i + 1, j + 1 ) * u ) * v; };

// ice as cars leave it: fine scratches of studs in wide arcs, a few cracks, powder. 256 px over 7 m, drawn once for both tracks
let iceTexture = null;
function iceTex() {

	if ( iceTexture ) return iceTexture;
	const N = 256, cv = document.createElement( 'canvas' ); cv.width = cv.height = N;
	const c = cv.getContext( '2d' ); let s = 7; const r = () => ( s = s * 16807 % 2147483647 ) / 2147483647;
	c.fillStyle = '#e6eaec'; c.fillRect( 0, 0, N, N );
	const arc = ( x, y, R, a, l ) => { for ( const ox of [ - N, 0, N ] ) for ( const oy of [ - N, 0, N ] ) { c.beginPath(); c.arc( x + ox, y + oy, R, a, a + l / R ); c.stroke(); } }; // (wrapped: the tile repeats)
	for ( let i = 0; i < 150; i ++ ) { c.strokeStyle = r() < 0.6 ? `rgba(255,255,255,${ 0.25 + 0.5 * r() })` : `rgba(128,150,162,${ 0.12 + 0.2 * r() })`; c.lineWidth = 0.5 + r() * 0.9; arc( r() * N, r() * N, 60 + r() * 220, r() * 6.3, 30 + r() * 110 ); }
	for ( let i = 0; i < 260; i ++ ) { c.fillStyle = `rgba(255,255,255,${ 0.2 + 0.4 * r() })`; c.fillRect( r() * N, r() * N, 1 + r() * 2, 1 + r() * 2 ); }
	iceTexture = new THREE.CanvasTexture( cv ); iceTexture.colorSpace = THREE.SRGBColorSpace; iceTexture.wrapS = iceTexture.wrapT = THREE.RepeatWrapping; iceTexture.anisotropy = 8;
	return iceTexture;

}

// a polygon as triangles with no side over L metres; every side is cut by its own length alone, so neighbours meet
function fill( P, L ) {

	const T = THREE.ShapeUtils.triangulateShape( P.map( p => new THREE.Vector2( p[ 0 ], p[ 1 ] ) ), [] ).map( t => t.map( i => P[ i ] ) ), out = [];
	const len = ( a, b ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] );
	while ( T.length ) {

		const t = T.pop(), d = [ len( t[ 0 ], t[ 1 ] ), len( t[ 1 ], t[ 2 ] ), len( t[ 2 ], t[ 0 ] ) ], m = Math.max( ...d ), k = d.indexOf( m );
		if ( m <= L ) { out.push( t ); continue; }
		const a = t[ k ], b = t[ ( k + 1 ) % 3 ], c = t[ ( k + 2 ) % 3 ], q = [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2 ];
		T.push( [ a, q, c ], [ q, b, c ] );

	}

	return out;

}

export class IceTrack extends Bussipark {

	constructor( world, scene, S ) { IceTrack.next = S; super( world, scene ); IceTrack.first = IceTrack.first || this; }
	get S() { return this._s || ( this._s = IceTrack.next ); } // (the depot's constructor asks for the course before a field of ours can be set)
	get D() { return this.S.D; }
	get C() { return this._c || ( this._c = new THREE.Vector2( ...this.S.C ) ); }
	path() { return this.S.path(); }
	busList() { return []; }
	corners() { const P = this.S.path(); return [ P[ 0 ], P[ Math.floor( P.length / 3 ) ], P[ Math.floor( P.length * 2 / 3 ) ], ...this.S.keep.filter( ( p, i ) => i % 3 === 0 ) ]; }
	inWash() { return false; }
	// built in the shared idle time, in parts (place-constitution.md, article 2)
	update( dt, x, z ) {

		const d = Math.hypot( x - this.C.x, z - this.C.y ), R = this.world.roads;
		if ( d < 650 && this.state === 0 && R && this.corners().every( ( [ px, pz ] ) => { const r = R.rasterAt( px, pz ); return r && r[ 0 ].shaped; } ) ) { this.state = 1; this.build(); }
		this.group.visible = d < 1300;
		this.animateCones( dt, x, z );

	}
	async build() {

		const tag = this === IceTrack.first ? 'ice' : 'ice2', run = async g => { let r; do await idleStep( tag, () => { r = g.next(); } ); while ( ! r.done ); };
		try {

			await run( this.buildIce() ); await run( this.buildBank() );
			await idleStep( tag, () => this.buildCourse() ); await idleStep( tag, () => this.buildBoard() );

		} catch ( e ) { console.warn( 'ice', e ); }
		this.courseDone = true; this.state = 2;

	}
	words( D, K, word ) { return this.S.words.map( ( [ w, x, z ] ) => word( w, x, z, 0, 5 ) ); }

	hook() {

		super.hook();
		const W = this.world, S = this.S, ground = W.ground.bind( W ), surface = W.surface.bind( W );
		W.ground = ( x, z, yRef ) => {

			const g = ground( x, z, yRef );
			if ( ! S.near( x, z ) ) return g;
			const ice = S.onIce( x, z );
			return g + ( S.onLot( x, z ) ? LOT_UP : 0 ) + ( ice ? ICE_UP + bankAt( S, x, z ) : 0 );

		};
		W.surface = ( x, z ) => S.near( x, z ) ? S.onIce( x, z ) ? ICE : S.onLot( x, z ) ? 1 : surface( x, z ) : surface( x, z );

	}

	* buildIce() {

		const me = this, S = this.S, geo = function * ( T, paint, uv, tile = 8 ) {

			const P = [], K = [], U = []; let i = 0;
			for ( const t of T ) { if ( ! ( ++ i % 150 ) ) yield; for ( const [ x, z ] of ( ( t[ 1 ][ 0 ] - t[ 0 ][ 0 ] ) * ( t[ 2 ][ 1 ] - t[ 0 ][ 1 ] ) - ( t[ 1 ][ 1 ] - t[ 0 ][ 1 ] ) * ( t[ 2 ][ 0 ] - t[ 0 ][ 0 ] ) > 0 ? [ t[ 0 ], t[ 2 ], t[ 1 ] ] : t ) ) { P.push( x, me.top( x, z, ! uv ), z ); if ( paint ) K.push( ...paint( x, z ) ); U.push( x / tile, z / tile ); } }
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) );
			if ( paint ) g.setAttribute( 'color', new THREE.Float32BufferAttribute( K, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) );
			g.computeVertexNormals(); return g;

		};
		if ( S.lot ) { const m = new THREE.Mesh( yield * geo( fill( S.lot, 6 ), null, true ), this.world.roads.mats.asphalt ); m.receiveShadow = true; m.renderOrder = 3; this.group.add( m ); }
		// the ice inside the bank, then the bank as rings across its own width (0, 1/4, 1/2, 3/4, 1), so its round top is drawn as it is driven
		iceTex(); yield;
		const g = yield * geo( fill( S.ice, 3 ), ( x, z ) => {

			const n = 0.62 * noise( x / 9, z / 9 ) + 0.38 * noise( x / 2.6 + 40, z / 2.6 );
			const c = mix( S.patch && inPoly( S.patch, x, z ) ? REAL : CLEAR, FROST, Math.max( 0, Math.min( 1, ( n - 0.3 ) * 2.1 ) ) );
			return mix( c, SNOW, Math.max( 0, noise( x / 5 + 9, z / 14 ) - 0.72 ) * 2.2 ); // blown snow

		}, false, 7 );
		const m = new THREE.Mesh( g, new THREE.MeshPhongMaterial( { map: iceTex(), vertexColors: true, specular: 0x7c8c96, shininess: 260, polygonOffset: true, polygonOffsetFactor: - 1.2, polygonOffsetUnits: - 7 } ) );
		m.receiveShadow = true; m.renderOrder = 4; this.group.add( m );

	}

	// the picture's height: the yard and the ice as they are driven, the bank apart
	top( x, z, ice ) { return this.world.ground( x, z, 1e4 ) - ( ice ? bankAt( this.S, x, z ) * ( this.S.onIce( x, z ) ? 1 : 0 ) : this.S.onIce( x, z ) ? ICE_UP + bankAt( this.S, x, z ) + 0.03 : 0 ); }

	* buildBank() {

		const S = this.S, P = S.ice, n = P.length, pos = [], K = [];
		// each point of the rim moved inwards along the bisector of its corner
		const area = P.reduce( ( a, p, i ) => { const q = P[ ( i + 1 ) % n ]; return a + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 ), sg = Math.sign( area );
		const nor = i => { const a = P[ ( i + n ) % n ], b = P[ ( i + 1 ) % n ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); return [ - ( b[ 1 ] - a[ 1 ] ) / l * sg, ( b[ 0 ] - a[ 0 ] ) / l * sg ]; };
		const inn = ( i, d ) => { const p = nor( i - 1 + n ), q = nor( i ), k = 1 + p[ 0 ] * q[ 0 ] + p[ 1 ] * q[ 1 ]; return [ P[ i ][ 0 ] + ( p[ 0 ] + q[ 0 ] ) / k * d, P[ i ][ 1 ] + ( p[ 1 ] + q[ 1 ] ) / k * d ]; };
		const y = ( x, z ) => this.world.ground( x, z, 1e4 );
		for ( let i = 0; i < n; i ++ ) {

			if ( S.open.includes( i ) ) continue;
			yield;
			const L = Math.hypot( P[ ( i + 1 ) % n ][ 0 ] - P[ i ][ 0 ], P[ ( i + 1 ) % n ][ 1 ] - P[ i ][ 1 ] ), st = Math.max( 1, Math.round( L / 2.5 ) );
			for ( let r = 0; r < 6; r ++ ) for ( let k = 0; k < st; k ++ ) {

				const at = ( q, t ) => { const d = BANK_W * q / 6, a = inn( i, d ), b = inn( ( i + 1 ) % n, d ), x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, z = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t; return [ x, y( x, z ) + ( q && q < 6 ? 0.02 + 0.05 * noise( x * 1.3, z * 1.3 ) : q ? 0.004 : 0.02 ), z ]; };
				const a = at( r, k / st ), b = at( r, ( k + 1 ) / st ), c = at( r + 1, ( k + 1 ) / st ), d = at( r + 1, k / st );
				for ( const p of sg > 0 ? [ a, c, b, a, d, c ] : [ a, b, c, a, c, d ] ) { pos.push( ...p ); K.push( ...mix( SNOW, FROST, 0.35 * noise( p[ 0 ], p[ 2 ] ) ) ); }

			}

		}

		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( K, 3 ) ); g.computeVertexNormals();
		const m = new THREE.Mesh( g, new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 1.4, polygonOffsetUnits: - 8 } ) );
		m.receiveShadow = true; m.renderOrder = 4; this.group.add( m );

	}

	// the sign by the way onto the ice: the name, the slippery road sign's triangle, "studs"
	buildBoard() {

		const [ x, z, nx, nz ] = this.S.board, y = this.world.ground( x, z, 1e4 ), yaw = Math.atan2( nx, nz ), cv = document.createElement( 'canvas' ); cv.width = 512; cv.height = 256;
		const c = cv.getContext( '2d' ); c.fillStyle = '#12202e'; c.fillRect( 0, 0, 512, 256 ); c.strokeStyle = '#2fd6d0'; c.lineWidth = 8; c.strokeRect( 10, 10, 492, 236 );
		c.fillStyle = '#d3211c'; c.beginPath(); c.moveTo( 92, 62 ); c.lineTo( 156, 176 ); c.lineTo( 28, 176 ); c.fill(); c.fillStyle = '#f2c014'; c.beginPath(); c.moveTo( 92, 90 ); c.lineTo( 134, 164 ); c.lineTo( 50, 164 ); c.fill();
		c.fillStyle = '#111'; c.font = '900 58px Arial, sans-serif'; c.textAlign = 'center'; c.fillText( '!', 92, 160 );
		c.textAlign = 'left'; c.fillStyle = '#f4f6f5'; c.font = '900 50px Arial, sans-serif'; c.fillText( 'LIBEDARADA', 172, 104, 318 ); c.fillStyle = '#2fd6d0'; c.font = '700 36px Arial, sans-serif'; c.fillText( 'NAELREHVID ALLA', 172, 160, 318 );
		const tex = new THREE.CanvasTexture( cv ); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
		const s = new THREE.Mesh( new THREE.PlaneGeometry( 3.6, 1.8 ).translate( 0, 2.1, 0.06 ).rotateY( yaw ), new THREE.MeshLambertMaterial( { map: tex, emissive: 0x222222 } ) );
		const p = new THREE.Mesh( mergeGeometries( [ new THREE.BoxGeometry( 3.7, 1.9, 0.08 ).translate( 0, 2.1, 0 ), ...[ - 1.5, 1.5 ].map( v => new THREE.BoxGeometry( 0.1, 2.2, 0.1 ).translate( v, 1.05, - 0.06 ) ) ] ).rotateY( yaw ), new THREE.MeshLambertMaterial( { color: 0x8c9196 } ) );
		p.castShadow = true; p.userData.sh = 1;
		for ( const m of [ s, p ] ) { m.position.set( x, y, z ); this.group.add( m ); }
		for ( const v of [ - 1.5, 1.5 ] ) this.posts.push( { x: x + Math.cos( yaw ) * v, z: z - Math.sin( yaw ) * v, y, r: 0.08, h: 2.6, solid: true, kind: 'metal' } );

	}

}
export const iceTracks = hY => ICE_SITES.flatMap( S => S.tracks( hY ) );
