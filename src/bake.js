// TRIAL (22 Dec 2026, branch claude/proov-webgpu-kupsetus): a street chunk's computed geometry kept in a file, so the player's device
// does not compute it. Roads.buildSteps has three parts: a short opening, the long middle that computes every surface (88 % of a
// chunk's time, scripts/perf/bake-split.py) and the end that makes the meshes, the street furniture, the parked cars and fits the
// ground. A bake is what the middle leaves behind: the builders' buffers, the meshes it put into the group, the fields on the chunk.
// With `?baked` a chunk that has a file skips the middle. Not on main: the map constitution and the file limits come first.
import * as THREE from 'three';

const TYPES = { Float32Array, Float64Array, Uint32Array, Uint16Array, Uint8Array, Uint8ClampedArray, Int32Array, Int16Array, Int8Array };
// the fields the middle of buildSteps sets on a chunk (the debug ones, upS and capDbg, are left out)
export const FIELDS = [ 'mask', 'rwb', 'adj', 'walls', 'wallRwb', 'vadj', 'upY', 'up', 'tw', 'tunH', 'tun', 'surf', 'shaped', 'roadY', 'rails', 'railGrid',
	'ownFloor', 'gaps', 'fork', 'footDeck', 'deckGaps', 'deck', 'corrW', 'corrS', 'corr', 'capped' ];

function encoder( matName ) {

	const bufs = []; let off = 0;
	const typed = a => { const n = a.constructor.name; if ( ! TYPES[ n ] ) throw new Error( 'bake: array ' + n ); const o = off; bufs.push( a ); off += Math.ceil( a.byteLength / 8 ) * 8; return { $t: n, o, n: a.length }; };
	const enc = v => {

		if ( v === undefined ) return { $u: 1 };
		if ( v === null || typeof v === 'string' || typeof v === 'boolean' ) return v;
		if ( typeof v === 'number' ) return Number.isFinite( v ) ? v : { $n: String( v ) };
		if ( ArrayBuffer.isView( v ) ) return typed( v );
		if ( Array.isArray( v ) ) {

			const a = new Array( v.length ); for ( let k = 0; k < v.length; k ++ ) a[ k ] = k in v ? enc( v[ k ] ) : { $u: 1 };
			const extra = Object.keys( v ).filter( k => ! /^\d+$/.test( k ) );
			if ( ! extra.length ) return a;
			const p = {}; for ( const k of extra ) p[ k ] = enc( v[ k ] ); return { $a: a, p };

		}
		if ( v instanceof Map ) return { $m: [ ...v ].map( ( [ a, b ] ) => [ enc( a ), enc( b ) ] ) };
		if ( v instanceof Set ) return { $s: [ ...v ].map( enc ) };
		if ( v.isDataTexture ) return { $tex: typed( v.image.data ), w: v.image.width, h: v.image.height };
		if ( v.isMesh && ! v.isInstancedMesh ) {

			const G = v.geometry, at = {}; for ( const k in G.attributes ) at[ k ] = { a: typed( G.attributes[ k ].array ), s: G.attributes[ k ].itemSize };
			const mat = matName( v.material ); if ( ! mat ) throw new Error( 'bake: a mesh with a material of its own' );
			return { $mesh: { at, ix: G.index ? typed( G.index.array ) : null, mat, order: v.renderOrder, ud: enc( v.userData ), cs: v.castShadow, rs: v.receiveShadow, name: v.name,
				bs: G.boundingSphere ? [ G.boundingSphere.center.x, G.boundingSphere.center.y, G.boundingSphere.center.z, G.boundingSphere.radius ] : null, vis: v.visible, fc: v.frustumCulled,
				pos: v.position.toArray(), mau: v.matrixAutoUpdate } };

		}
		if ( typeof v === 'object' && Object.getPrototypeOf( v ) === Object.prototype ) { const o = {}; for ( const k in v ) o[ k ] = enc( v[ k ] ); return { $o: o }; }
		throw new Error( 'bake: cannot keep a ' + ( typeof v === 'function' ? 'function' : v.constructor && v.constructor.name ) );

	};
	const done = head => {

		const j = new TextEncoder().encode( JSON.stringify( head ) ), h = 8 + Math.ceil( j.length / 8 ) * 8, out = new Uint8Array( h + off );
		new DataView( out.buffer ).setUint32( 0, 0x314b4142, true ); new DataView( out.buffer ).setUint32( 4, j.length, true ); out.set( j, 8 );
		let o = h; for ( const b of bufs ) { out.set( new Uint8Array( b.buffer, b.byteOffset, b.byteLength ), o ); o += Math.ceil( b.byteLength / 8 ) * 8; }
		return out;

	};
	return { enc, done };

}

// what the middle of buildSteps left: called at its end while a bake is being recorded (roads.bakeRec)
export function record( roads, c, B, g ) {

	const names = new Map(); for ( const k in roads.mats ) if ( roads.mats[ k ] ) names.set( roads.mats[ k ], 'm:' + k ); if ( c.wallMat ) names.set( c.wallMat, 'wall' );
	const E = encoder( m => names.get( m ) ), head = { v: 1, key: c.key, B: {}, f: {}, g: [], wall: !! c.wallMat };
	for ( const k in B ) { const b = B[ k ]; if ( ! b.i.length ) continue; let dk = null; if ( b.dk ) { dk = new Float32Array( b.p.length / 3 ); for ( const q in b.dk ) dk[ q ] = b.dk[ q ]; }
		head.B[ k ] = { p: E.enc( b.p.done() ), uv: E.enc( b.uv.done() ), i: E.enc( b.i.done() ), dk: dk ? E.enc( dk ) : null }; }
	for ( const k of FIELDS ) if ( k in c ) head.f[ k ] = E.enc( c[ k ] );
	for ( const o of g.children ) head.g.push( E.enc( o ) );
	return E.done( head );

}

// a bake file read into arrays that lie in the file's own memory (nothing is copied)
export function decode( buf ) {

	const dv = new DataView( buf ); if ( dv.getUint32( 0, true ) !== 0x314b4142 ) return null;
	const n = dv.getUint32( 4, true ), head = JSON.parse( new TextDecoder().decode( new Uint8Array( buf, 8, n ) ) ), base = 8 + Math.ceil( n / 8 ) * 8;
	const typed = t => new TYPES[ t.$t ]( buf, base + t.o, t.n );
	const dec = v => {

		if ( v === null || typeof v !== 'object' ) return v;
		if ( Array.isArray( v ) ) { const a = new Array( v.length ); for ( let k = 0; k < v.length; k ++ ) { const e = v[ k ]; if ( e && e.$u ) continue; a[ k ] = dec( e ); } return a; }
		if ( v.$u ) return undefined;
		if ( v.$n ) return Number( v.$n );
		if ( v.$t ) return typed( v );
		if ( v.$a ) { const a = dec( v.$a ); for ( const k in v.p ) a[ k ] = dec( v.p[ k ] ); return a; }
		if ( v.$m ) return new Map( v.$m.map( ( [ a, b ] ) => [ dec( a ), dec( b ) ] ) );
		if ( v.$s ) return new Set( v.$s.map( dec ) );
		if ( v.$tex ) return { $tex: typed( v.$tex ), w: v.w, h: v.h };
		if ( v.$mesh ) return { $mesh: v.$mesh };
		if ( v.$o ) { const o = {}; for ( const k in v.$o ) o[ k ] = dec( v.$o[ k ] ); return o; }
		return v;

	};
	return { head, dec, typed };

}

// puts a bake where the middle of buildSteps would have left its work
export function apply( roads, c, bk, B, g, ras, LV ) {

	const { head, dec, typed } = bk, W = roads.world;
	for ( const k in head.B ) {

		const s = head.B[ k ], b = B[ k ];
		for ( const q of [ 'p', 'uv', 'i' ] ) { const a = typed( s[ q ] ); b[ q ] = { a, length: a.length, done: () => a }; }
		b.dk = s.dk ? typed( s.dk ) : null;

	}
	for ( const k in head.f ) { const v = dec( head.f[ k ] ); if ( v && v.$tex ) { c[ k ] = new THREE.DataTexture( v.$tex, v.w, v.h ); c[ k ].needsUpdate = true; } else c[ k ] = v; }
	if ( c.mask ) W.setMask( c.key, c.mask );
	if ( head.wall ) c.wallMat = W.groundMat( c.key, c.gcTex || null );
	for ( const e of head.g ) {

		const m = e.$mesh, G = new THREE.BufferGeometry();
		for ( const k in m.at ) G.setAttribute( k, new THREE.BufferAttribute( typed( m.at[ k ].a ), m.at[ k ].s ) );
		if ( m.ix ) G.setIndex( new THREE.BufferAttribute( typed( m.ix ), 1 ) );
		if ( m.bs ) G.boundingSphere = new THREE.Sphere( new THREE.Vector3( m.bs[ 0 ], m.bs[ 1 ], m.bs[ 2 ] ), m.bs[ 3 ] );
		const o = new THREE.Mesh( G, m.mat === 'wall' ? c.wallMat : roads.mats[ m.mat.slice( 2 ) ] );
		o.renderOrder = m.order; o.userData = dec( m.ud ) || {}; o.castShadow = m.cs; o.receiveShadow = m.rs; o.name = m.name; o.visible = m.vis; o.frustumCulled = m.fc;
		o.position.fromArray( m.pos ); o.matrixAutoUpdate = m.mau; o.updateMatrix();
		g.add( o );

	}
	if ( c.surf ) { ras.set( c.surf ); c.surf = ras; }
	LV[ 0 ] = c.roadY || null; LV[ 1 ] = c.deck || null; LV[ 2 ] = c.tun || null;

}
