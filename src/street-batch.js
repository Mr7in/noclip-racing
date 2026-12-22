// The street surfaces of all built chunks drawn in one call a material (22 Dec 2026, night; project doc claude/proov-webgpu-ja-kupsetus-2026-12-22.md).
// A chunk's surfaces are a mesh a material (asphalt, kerb, paving ...): 34..56 draw calls of a frame's 220..373 on Mini, 99..133 of 277..485 on Täis.
// Here every material has one three.js BatchedMesh (WEBGL_multi_draw: one call, each chunk's part culled to the view by itself) and a chunk's mesh is copied
// into it; the chunk's own mesh stays in its group, hidden (`visible` false, `userData.bt`), so everything that reads a chunk's meshes finds them as before.
// - The batch draws with a twin of the material (the same shader hooks and uniforms): a material shared by batched and plain meshes would change its program
//   back and forth within a frame.
// - Space: BatchedMesh only ever appends, and its `optimize` moves and uploads the whole buffer (a hitch). So the room is given out here (`Room`: free
//   ranges of vertices and of indices, the smallest that fits, split and joined again) and BatchedMesh is told where to write (`_nextVertexStart` /
//   `_nextIndexStart` set by hand: three r187's private fields, see `put`). A mesh that finds no room is simply shown as before: no repack, never a stall.
// - A new chunk's meshes are copied a few a frame (`tick`), as reveal.js lets meshes in.
import * as THREE from 'three';

// the materials batched and what a chunk has of each on average (vertices, indices; ten places, 206 chunks, 22 Dec 2026): the room is 1.3 times this a chunk
const KEYS = { asphalt: [ 8000, 30000 ], kerb: [ 5500, 11000 ], paving: [ 3200, 11000 ], walk: [ 3200, 11000 ], parking: [ 5000, 14000 ], mark: [ 1500, 3000 ], gravel: [ 500, 1500 ], cobble: [ 300, 1000 ], sand: [ 200, 600 ], turf: [ 200, 600 ] };
const ROOM = 1.3, up = n => Math.ceil( n / 64 ) * 64;

// free ranges of a buffer: [ start, length ] in order
class Room {

	constructor( n ) { this.f = [ [ 0, n ] ]; }
	take( n ) { let at = - 1; for ( let k = 0; k < this.f.length; k ++ ) if ( this.f[ k ][ 1 ] >= n && ( at < 0 || this.f[ k ][ 1 ] < this.f[ at ][ 1 ] ) ) at = k; if ( at < 0 ) return - 1; const r = this.f[ at ], s = r[ 0 ]; if ( r[ 1 ] === n ) this.f.splice( at, 1 ); else { r[ 0 ] += n; r[ 1 ] -= n; } return s; }
	give( s, n ) { let k = 0; while ( k < this.f.length && this.f[ k ][ 0 ] < s ) k ++; this.f.splice( k, 0, [ s, n ] ); if ( k + 1 < this.f.length && s + n === this.f[ k + 1 ][ 0 ] ) { this.f[ k ][ 1 ] += this.f[ k + 1 ][ 1 ]; this.f.splice( k + 1, 1 ); } if ( k > 0 && this.f[ k - 1 ][ 0 ] + this.f[ k - 1 ][ 1 ] === s ) { this.f[ k - 1 ][ 1 ] += this.f[ k ][ 1 ]; this.f.splice( k, 1 ); } }
	free() { let n = 0; for ( const r of this.f ) n += r[ 1 ]; return n; }

}

export class StreetBatch {

	constructor( roads, slots ) {

		this.roads = roads; this.slots = slots; this.b = {}; this.queue = [];
		this.n = { in: 0, plain: 0, live: 0 };

	}

	has( k ) { return !! KEYS[ k ]; }

	// a chunk's new mesh of material k: hidden and queued; false = not a batched material
	take( c, k, m ) {

		if ( ! KEYS[ k ] ) return false;
		m.visible = false; m.userData.bt = 1;
		c.bq = ( c.bq || 0 ) + 1;
		this.queue.push( { c, k, m } );
		return true;

	}

	batch( k, G ) {

		let b = this.b[ k ];
		if ( b ) return b;
		const src = this.roads.mats[ k ], mat = src.clone();
		mat.onBeforeCompile = src.onBeforeCompile; mat.customProgramCacheKey = src.customProgramCacheKey; mat.userData = src.userData; // the same hooks and the same uniform objects
		const V = Math.ceil( this.slots * KEYS[ k ][ 0 ] * ROOM ), I = Math.ceil( this.slots * KEYS[ k ][ 1 ] * ROOM );
		const bm = new THREE.BatchedMesh( this.slots * 2 + 8, Math.max( V, 65536 ), I, mat ); // (over 65535 vertices: 32 bit indices, whatever a chunk's own mesh has)
		bm.sortObjects = false; bm.perObjectFrustumCulled = true; bm.frustumCulled = false; // each chunk's part is culled by itself; the whole has no fixed bounds
		bm.receiveShadow = true; bm.castShadow = false; bm.userData.sh = 1; bm.userData.batch = k; bm.name = 'streets:' + k;
		bm.raycast = () => {}; // rays meet the chunks' own meshes, as before
		this.roads.group.add( bm );
		return this.b[ k ] = { bm, used: 0, V: Math.max( V, 65536 ), I, rv: new Room( Math.max( V, 65536 ) ), ri: new Room( I ) };

	}

	// copies up to `most` meshes or `bytes` into their batches
	tick( most = 3, bytes = 600000 ) {

		let n = 0, spent = 0;
		while ( this.queue.length && n < most && spent < bytes ) {

			const q = this.queue.shift(), c = q.c;
			c.bq --;
			if ( ! c.alive || ! q.m.parent ) continue;
			const G = q.m.geometry;
			spent += G.attributes.position.count * 32 + G.index.count * 4; n ++;
			if ( ! this.put( c, q.k, q.m ) ) { q.m.visible = true; q.m.userData.bt = 0; this.n.plain ++; }

		}
		return n;

	}

	put( c, k, m ) {

		const G = m.geometry, v = G.attributes.position.count, i = G.index.count;
		if ( k === 'kerb' && ! G.attributes.aDk ) G.setAttribute( 'aDk', new THREE.BufferAttribute( new Float32Array( v ), 1 ) ); // (kerbMat reads it; a chunk without dark kerbs has none)
		let b; try { b = this.batch( k, G ); } catch ( e ) { this.err = String( e.message ); return false; }
		const bm = b.bm;
		const vr = up( v ), ir = up( i ), vs = b.rv.take( vr ); if ( vs < 0 ) return false;
		const is = b.ri.take( ir ); if ( is < 0 ) { b.rv.give( vs, vr ); return false; }
		const blk = { vs, vr, is, ir };
		try {

			bm._nextVertexStart = vs; bm._nextIndexStart = is;
			blk.id = bm.addGeometry( G, vr, ir );
			blk.inst = bm.addInstance( blk.id );

		} catch ( e ) {

			this.err = String( e.message );
			if ( blk.id !== undefined ) { try { bm.deleteGeometry( blk.id ); } catch ( x ) { /* */ } }
			b.rv.give( vs, vr ); b.ri.give( is, ir );
			return false;

		}
		blk.k = k; blk.m = m;
		( c.bt || ( c.bt = [] ) ).push( blk );
		b.used ++; this.n.in ++; this.n.live ++;
		return true;

	}

	// a chunk leaves: its parts are taken out of the batches and their room is kept for the next
	drop( c ) {

		for ( const blk of c.bt || [] ) {

			const b = this.b[ blk.k ]; if ( ! b ) continue;
			try { b.bm.deleteGeometry( blk.id ); } catch ( e ) { this.err = String( e.message ); }
			b.rv.give( blk.vs, blk.vr ); b.ri.give( blk.is, blk.ir ); b.used --; this.n.live --;

		}
		c.bt = null;

	}

	// everything back to plain meshes (a change of level with another count of chunks; `?batch=0` while testing)
	dispose() {

		for ( const c of this.roads.chunks.values() ) { for ( const blk of c.bt || [] ) { blk.m.visible = true; blk.m.userData.bt = 0; } c.bt = null; }
		for ( const q of this.queue ) { q.m.visible = true; q.m.userData.bt = 0; q.c.bq = 0; }
		this.queue.length = 0;
		for ( const k in this.b ) { const bm = this.b[ k ].bm; bm.removeFromParent(); bm.material.dispose(); bm.dispose(); }
		this.b = {}; this.n.live = 0;

	}

}
