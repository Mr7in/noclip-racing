// Smooth normals with hard creases for the parked cars (src/parked.js), off the game's thread: 24 models were one block of
// 0.6 .. 0.9 s 2.5 s after the start, while the player was in the menu (20 Dec 2026). Same functions as before, same result.
// In: { name, pos, col, index, m }  pos / col: { a (typed array), s (stride), o (offset), n (normalized), c (count), k (items) }
import { BufferGeometry, BufferAttribute, Matrix4, MathUtils } from 'three';
import { toCreasedNormals, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function crease( d ) {

	const f = new BufferGeometry();
	for ( const [ key, q ] of [ [ 'position', d.pos ], [ 'color', d.col ] ] ) {

		const out = new Float32Array( q.c * q.k );
		for ( let i = 0; i < q.c; i ++ ) for ( let j = 0; j < q.k; j ++ ) { const v = q.a[ i * q.s + q.o + j ]; out[ i * q.k + j ] = q.n ? MathUtils.denormalize( v, q.a ) : v; }
		f.setAttribute( key, new BufferAttribute( out, q.k ) );

	}

	f.setIndex( new BufferAttribute( d.index, 1 ) );
	f.applyMatrix4( new Matrix4().fromArray( d.m ) );
	const g = mergeVertices( toCreasedNormals( f, Math.PI / 5 ) ), attrs = {};
	for ( const k in g.attributes ) attrs[ k ] = { a: g.attributes[ k ].array, k: g.attributes[ k ].itemSize };
	return { name: d.name, attrs, index: g.index.array };

}

if ( typeof document === 'undefined' && typeof self !== 'undefined' ) self.onmessage = e => {

	try { const r = crease( e.data ); self.postMessage( r, [ r.index.buffer, ...Object.values( r.attrs ).map( a => a.a.buffer ) ] ); } catch ( x ) { self.postMessage( { name: e.data.name, err: String( x ) } ); }

};
