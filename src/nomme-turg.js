import * as THREE from 'three';
import { stagger, staggerAdds } from './reveal.js';
import { geometry, material } from './landmarks.js';
import { throwBits, dropLoose, initLoose, showLoose } from './trolley-scatter.js';
import { idleStep } from './idle.js';
import { SiteGround } from './site-ground.js';
import { P, ab, G, STALLS, FOUNT, deckAt, deckSlope, onBridge, DIR } from './nomme-turg-rules.js';

// Nõmme turg (Martin, 26 Dec 2026): what moves and breaks on the market. The hall, the kiosks, the roofs, the trough and the red bridge are landmarks
// (scripts/landmarks/nomme.py). Here: the block paving, the stalls under the four roofs (any car that moves sends one flying; `mend` puts them back once
// the car is far away), the thujas by the café, the fountain's five jets, and the bridge's deck as ground for the wheels. Notes: .claude/rules/places/nomme.md
const MAKE = 420, SHOW = 260, STALLS_AT = 170, NEAR = 130, FAR = 300, YAW = Math.atan2( 0.916, - 0.401 );
const col = new THREE.Color();
const bag = () => ( { pos: [], nrm: [], col: [], lk: [], index: [] } );
function face( M, q, n, c, k = 7 ) { const i = M.pos.length / 3; col.set( c ); for ( const p of q ) { M.pos.push( ...p ); M.nrm.push( ...n ); M.col.push( col.r, col.g, col.b ); M.lk.push( k ); } for ( let j = 2; j < q.length; j ++ ) M.index.push( i, i + j - 1, i + j ); }
// a box in the market's axes: middle a, b, its foot y, sizes along a, b and up
const UA = [ 0.401, 0, 0.916 ], VB = [ 0.916, 0, - 0.401 ], neg = v => v.map( q => - q );
function box( M, a, b, y, wa, wb, h, c ) {

	const q = ( i, j, k ) => { const [ x, z ] = P( a + i * wa / 2, b + j * wb / 2 ); return [ x, y + k * h, z ]; };
	face( M, [ q( - 1, - 1, 1 ), q( 1, - 1, 1 ), q( 1, 1, 1 ), q( - 1, 1, 1 ) ], [ 0, 1, 0 ], c );
	face( M, [ q( - 1, - 1, 0 ), q( 1, - 1, 0 ), q( 1, - 1, 1 ), q( - 1, - 1, 1 ) ], neg( VB ), c ); face( M, [ q( - 1, 1, 0 ), q( 1, 1, 0 ), q( 1, 1, 1 ), q( - 1, 1, 1 ) ], VB, c );
	face( M, [ q( - 1, - 1, 0 ), q( - 1, 1, 0 ), q( - 1, 1, 1 ), q( - 1, - 1, 1 ) ], neg( UA ), c ); face( M, [ q( 1, - 1, 0 ), q( 1, 1, 0 ), q( 1, 1, 1 ), q( 1, - 1, 1 ) ], UA, c );

}
// what is sold, by turns: colours of what lies in the crates
const GOODS = [ [ '#b98a52', '#c9a063', '#8f6a3c' ], [ '#c8372f', '#d9532f', '#4c8a34' ], [ '#e8862b', '#6da33a', '#e9c23a' ], [ '#d64c7a', '#f0d14a', '#ffffff' ], [ '#b0222e', '#3a2f63', '#c8372f' ], [ '#d99a1e', '#e8b93a', '#a8691a' ], [ '#4f86a8', '#c65a4a', '#e6dfcd' ] ];

export class NommeTurg {

	constructor( world, scene ) { this.world = world; this.scene = scene; this.state = 0; this.items = []; this.posts = []; this.broken = []; this.t = 0; this.hook(); }

	pending( x, z ) { return this.state !== 2 && Math.hypot( x - FOUNT[ 0 ], z - FOUNT[ 1 ] ) < 320; }

	hook() {

		const W = this.world, ground = W.ground.bind( W ), trees = W.treesNear.bind( W );
		W.ground = ( x, z, yRef ) => { const d = deckAt( x, z ); return d !== null && ! ( yRef < d - 1.2 ) ? d : ground( x, z, yRef ); };
		// the deck's own slope: world.groundNormal takes heights 1 m either side, past the edge of a 3 m deck (teletorn.js does the same)
		const normal = W.groundNormal.bind( W );
		W.groundNormal = ( x, z, yRef, out = new THREE.Vector3() ) => { const d = deckAt( x, z ); if ( d === null || yRef < d - 1.2 ) return normal( x, z, yRef, out ); const s = deckSlope( onBridge( x, z )[ 0 ] ); return out.set( - DIR[ 0 ] * s, 1, - DIR[ 1 ] * s ).normalize(); };
		W.treesNear = ( x, z, r, out = [] ) => { trees( x, z, r, out ); if ( this.posts.length && Math.abs( x - FOUNT[ 0 ] ) < 90 + r && Math.abs( z - FOUNT[ 1 ] ) < 90 + r ) for ( const p of this.posts ) if ( Math.abs( p.x - x ) < r && Math.abs( p.z - z ) < r ) out.push( p ); return out; };

	}

	update( dt, x, z ) {

		const d = Math.hypot( x - FOUNT[ 0 ], z - FOUNT[ 1 ] );
		if ( this.state === 0 ) { if ( d < MAKE ) { this.state = 1; this.build(); } }
		if ( this.state !== 2 ) return;
		this.group.visible = d < SHOW; this.stallMesh.visible = this.water.visible = d < STALLS_AT;
		const near = d < NEAR; if ( near !== this.near ) { this.near = near; showLoose( near, 'turg' ); }
		if ( d > FAR ) this.mend();
		if ( d < SHOW ) { this.t += dt; this.water.scale.y = 1 + 0.05 * Math.sin( this.t * 5.3 ) + 0.03 * Math.sin( this.t * 11.7 ); this.water.updateMatrix(); }

	}

	async build() {

		const W = this.world, R = W.roads, need = [ P( - 16, 1 ), P( - 16, 77 ), P( 44, 77 ), P( 44, 1 ), FOUNT ];
		while ( ! need.every( f => R.rasterAt( f[ 0 ], f[ 1 ] ) && W.gclass.has( SiteGround.key( W, f[ 0 ], f[ 1 ] ) ) ) ) await new Promise( r => setTimeout( r, 250 ) );
		initLoose( this.scene );
		const g = this.group = staggerAdds( new THREE.Group() ), m = material(); g.visible = false; this.scene.add( g );
		const add = ( M, shade ) => { M.pos = Float32Array.from( M.pos ); M.index = Uint16Array.from( M.index ); // (under 65 536 corners)
			 const o = new THREE.Mesh( geometry( M ), m ); o.castShadow = shade; o.receiveShadow = true; o.userData.sh = 1; stagger( o ); g.add( o ); return o; };
		await idleStep( 'nomme-turg', () => add( this.paving(), false ) ); await idleStep( 'nomme-turg', () => { this.stallMesh = add( this.stalls(), false ); } ); await idleStep( 'nomme-turg', () => this.jets() );
		this.state = 2;

	}

	// grey and red concrete blocks, laid over the map's asphalt on its own ground
	paving() {

		const M = bag(), W = this.world, S = 2, h = new Map(), y = ( a, b ) => { const k = a + ',' + b; let v = h.get( k ); if ( v === undefined ) { const [ x, z ] = P( a, b ); v = 0; for ( const [ i, j ] of [ [ 0, 0 ], [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ] ) v = Math.max( v, W.ground( x + i * 0.9, z + j * 0.9, 56 ) ); h.set( k, v += 0.04 ); } return v; };
		const p = ( a, b ) => { const [ x, z ] = P( a, b ); return [ x, y( a, b ), z ]; };
		for ( let a = - 17; a < 45; a += S ) for ( let b = - 0; b < 78; b += S ) {

			if ( a >= 1 && a < 37 && b < 10 ) continue; // under the hall
			const red = ( ( a + 17 ) / S ) % 5 === 4 || ( b / S ) % 6 === 5;
			face( M, [ p( a, b ), p( a + S, b ), p( a + S, b + S ), p( a, b + S ) ], [ 0, 1, 0 ], red ? '#a5847a' : '#a3a29e', 6 );

		}
		return M;

	}

	stalls() {

		const M = bag(), owner = this.owner = {}, me = this; let n = 0;
		const item = ( what, i0, B, posts, crash, loss ) => { // corners i0.. of the mesh; B its pieces; posts [ a, b, r, h ]

			const i1 = M.pos.length / 3, it = { fallen: false, posts: [] }; me.items.push( it );
			for ( const [ a, b, r, h ] of posts ) { const [ x, z ] = P( a, b ); const p = { type: - 1, solid: true, crash, loss, snd: 'wood', kind: 'wood', what, n: 1, item: it, x, z, y: G, h, r, fallen: false, fell( dx, dz, sp = 8 ) {

				if ( it.fallen ) return; it.fallen = true; for ( const q of it.posts ) q.fallen = true;
				const l = Math.hypot( dx, dz ) || 1; me.cut( i0, i1 ); throwBits( B, dx / l, dz / l, sp, owner );

			} }; it.posts.push( p ); me.posts.push( p ); }

		};
		for ( const [ a0, a1, b0, b1 ] of STALLS ) for ( const s of [ - 1, 1 ] ) for ( let k = 0; k < 8; k ++ ) {

			const a = ( a0 + a1 ) / 2 + s * ( ( a1 - a0 ) / 2 - 0.75 ), b = b0 + 1.85 + k * ( b1 - b0 - 3.7 ) / 7, i0 = M.pos.length / 3, K = GOODS[ n ++ % GOODS.length ], B = [], y = G;
			const put = ( da, db, h, wa, wb, t, c, fly = true ) => { box( M, a + da, b + db, y + h, wa, wb, t, c ); if ( fly ) { const [ x, z ] = P( a + da, b + db ); B.push( [ x, y + h + t / 2, z, YAW, [ wa / 2, t / 2, wb / 2 ], c ] ); } };
			put( 0, 0, 0.78, 1, 2.3, 0.06, '#c9a87a' ); put( s * 0.46, 0, 0.12, 0.04, 2.24, 0.66, n % 3 ? '#6f7d5a' : '#e6dcc2' ); // the top, the front board
			for ( const q of [ - 1.05, 1.05 ] ) put( - s * 0.4, q, 0, 0.07, 0.07, 0.78, '#a88457', false );
			for ( let c = 0; c < 4; c ++ ) { const q = - 0.84 + c * 0.56; put( s * 0.18, q, 0.84, 0.5, 0.5, 0.14, '#b7935f' ); box( M, a + s * 0.18, b + q, y + 0.98, 0.42, 0.42, 0.07 + 0.03 * ( ( c + n ) % 3 ), K[ ( c + n ) % 3 ] ); }
			put( - s * 0.25, - 0.6, 0.84, 0.3, 0.34, 0.24, '#d9dcdc' ); put( s * 0.62, 0.55 - 0.3 * ( n % 4 ), 0, 0.4, 0.6, 0.3, '#a9814c' ); box( M, a + s * 0.62, b + 0.55 - 0.3 * ( n % 4 ), y + 0.3, 0.34, 0.52, 0.12, K[ n % 3 ] ); // scales; a crate on the ground
			{ const [ x, z ] = P( a, b ); for ( let c = 0; c < 3; c ++ ) B.push( [ x, y + 1.1, z, YAW, [ 0.09, 0.08, 0.09 ], K[ c ] ] ); }
			item( 'stall', i0, B, [ [ a, b - 0.75, 0.42, 1.1 ], [ a, b, 0.42, 1.1 ], [ a, b + 0.75, 0.42, 1.1 ] ], 0.4, 0.05 );

		}
		for ( let k = 0; k < 6; k ++ ) { // thujas against the café

			const a = 18.35, b = 37.4 + k * 1.75, i0 = M.pos.length / 3, [ x, z ] = P( a, b ), B = [];
			for ( const [ h, w, t ] of [ [ 0, 0.5, 0.35 ], [ 0.35, 0.8, 1.1 ], [ 1.45, 0.58, 0.7 ], [ 2.15, 0.3, 0.5 ] ] ) { box( M, a, b, G + h, w, w, t, h ? '#466335' : '#7a6a58' ); B.push( [ x, G + h + t / 2, z, YAW, [ w / 2, t / 2, w / 2 ], h ? '#466335' : '#7a6a58' ] ); }
			item( 'thuja', i0, B, [ [ a, b, 0.4, 2.4 ] ], 0.4, 0.03 );

		}
		return M;

	}

	cut( a, b ) { const p = this.stallMesh.geometry.attributes.position; this.broken.push( [ a, p.array.slice( a * 3, b * 3 ) ] ); p.array.fill( 0, a * 3, b * 3 ); p.addUpdateRange( a * 3, ( b - a ) * 3 ); p.needsUpdate = true; }

	mend() {

		if ( ! this.broken.length ) return;
		const p = this.stallMesh.geometry.attributes.position;
		for ( const [ a, old ] of this.broken ) { p.array.set( old, a * 3 ); p.addUpdateRange( a * 3, old.length ); } p.needsUpdate = true;
		this.broken.length = 0; for ( const it of this.items ) { it.fallen = false; for ( const q of it.posts ) q.fallen = false; }
		dropLoose( this.owner );

	}

	// the water in the trough and five jets in a row: one draw
	jets() {

		const p = [], c = [], put = ( x, y, z, w ) => { p.push( x, y, z ); c.push( w, w, w ); }, y0 = 0;
		for ( let k = 0; k < 5; k ++ ) {

			const [ x, z ] = P( 14.55, 38 + k * 1.8 ), ring = [ [ 0, 0.05 ], [ 1.25, 0.06 ], [ 1.45, 0.16 ], [ 1.3, 0.3 ], [ 0.7, 0.46 ], [ 0, 0.55 ] ];
			for ( let j = 0; j + 1 < ring.length; j ++ ) for ( let i = 0; i < 7; i ++ ) { const a = i / 7 * 6.283, b = ( i + 1 ) / 7 * 6.283, [ h0, r0 ] = ring[ j ], [ h1, r1 ] = ring[ j + 1 ], q = [ [ a, h0, r0 ], [ b, h0, r0 ], [ b, h1, r1 ], [ a, h1, r1 ] ]; for ( const i2 of [ 0, 1, 2, 0, 2, 3 ] ) { const [ t, h, r ] = q[ i2 ]; put( x - FOUNT[ 0 ] + Math.sin( t ) * r, y0 + h, z - FOUNT[ 1 ] + Math.cos( t ) * r, i % 2 ? 1 : 0.82 ); } }

		}
		for ( const [ a, b ] of [ [ 13.62, 37.02 ], [ 15.48, 37.02 ], [ 15.48, 46.18 ], [ 13.62, 37.02 ], [ 15.48, 46.18 ], [ 13.62, 46.18 ] ] ) { const [ x, z ] = P( a, b ); put( x - FOUNT[ 0 ], y0, z - FOUNT[ 1 ], 0.62 ); }
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( c, 3 ) );
		const o = this.water = new THREE.Mesh( g, new THREE.MeshBasicMaterial( { color: 0xdcebf0, vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide } ) );
		o.position.set( FOUNT[ 0 ], G + 0.34, FOUNT[ 1 ] ); o.renderOrder = 5; o.userData.sh = 1; stagger( o ); this.group.add( o );

	}

}
export { ab };
