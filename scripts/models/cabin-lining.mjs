// Toyota Supra (published model): its cabin from the inside (Martin, 20 Dec 2026: "fix it inside, you can see through").
// The export has no headliner, pillar trims or front seats: the painted shell itself was the ceiling, sky showed between
// the roof's edge and the thinned, ragged window frames, and white and bare grey parts stood in the cabin. Adds to the body:
//   lining   the painted shell as the cabin sees it, once more, 7 mm further in: headliner, pillars, doors, rear quarters
//   trim     a smooth band round every window opening, from behind the lining's edge in over the old frame
// and darkens the white and grey cabin parts.
// Needs: npm i --no-save @gltf-transform/core @gltf-transform/extensions meshoptimizer
//   node scripts/models/cabin-lining.mjs supra|porsche [in.glb] [out.glb]   (default: the published model in place; once only)
// porsche: the 930's ceiling and pillars were the red shell as well; it has no holes, so it gets the lining alone.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder } );
const id = process.argv[ 2 ], file = process.argv[ 3 ] || `public/models/${id}.glb`, out = process.argv[ 4 ] || file;
if ( ! /^(supra|porsche)$/.test( id ) ) { console.log( 'which car? supra | porsche' ); process.exit( 1 ); }
const doc = await io.read( file ), root = doc.getRoot();
if ( root.listMaterials().some( m => m.getName() === 'cabin_lining' ) ) { console.log( 'already done' ); process.exit( 0 ); }
const body = root.listNodes().find( n => n.getName() === 'body' ), mesh = body.getMesh(), buffer = root.listBuffers()[ 0 ];
const M = new THREE.Matrix4().fromArray( body.getWorldMatrix() ), INV = M.clone().invert(), NM = new THREE.Matrix3().getNormalMatrix( M );
const V = ( x, y, z ) => new THREE.Vector3( x, y, z );

// ---- every triangle of the body in the body frame ----
const prims = mesh.listPrimitives().map( p => {

	const a = p.getAttribute( 'POSITION' ), n = p.getAttribute( 'NORMAL' ), e = [], v = [], nn = [];
	for ( let i = 0; i < a.getCount(); i ++ ) {

		a.getElement( i, e ); v.push( V( ...e ).applyMatrix4( M ) );
		n.getElement( i, e ); nn.push( V( ...e ).applyMatrix3( NM ).normalize() );

	}
	return { p, name: p.getMaterial().getName(), blend: p.getMaterial().getAlphaMode() === 'BLEND', v, n: nn, idx: Array.from( p.getIndices().getArray() ) };

} );
function tree( list ) {

	const pos = [], own = [];
	for ( const P of list ) for ( let t = 0; t < P.idx.length; t += 3 ) { for ( let k = 0; k < 3; k ++ ) pos.push( ...P.v[ P.idx[ t + k ] ].toArray() ); own.push( [ P, t ] ); }
	const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	const bvh = new MeshBVH( g, { indirect: true } ), ray = new THREE.Ray();
	return ( o, d, far = 5 ) => { ray.origin.copy( o ); ray.direction.copy( d ); const h = bvh.raycastFirst( ray, THREE.DoubleSide ); return h && h.distance < far ? { p: h.point.clone(), d: h.distance, own: own[ h.faceIndex ] } : null; };

}
const painted = prims.filter( P => P.name === 'paint' || P.name === 'paint_inner' );
const castPaint = tree( painted ), castGlass = tree( prims.filter( P => P.name === 'Glass' ) );

// the shell's side at height y: further out are the door mirrors
const side = y => 0.80 - Math.max( 0, y - 0.84 ) * 0.62;
// ---- lining: what of the painted shell the cabin sees ----
const inCabin = id === 'porsche' ? p => p.y > 0.55 && p.z < 0.62 && p.z > - 1.05 && ! ( p.z > 0.2 && p.y < 0.98 && Math.abs( p.x ) < 0.6 ) && Math.abs( p.x ) < 0.8 - Math.max( 0, p.y - 0.9 ) * 0.55 : p => p.z < 0.66 && p.z > - 1.75 && p.y > 0.2 && ! ( p.z > 0.3 && p.y < 0.5 && Math.abs( p.x ) < 0.6 ) && ! ( p.y > 0.8 && Math.abs( p.x ) > side( p.y ) + ( p.z < - 0.1 ? 0.04 : 0 ) ) && ! ( p.z > 0.45 && Math.abs( p.x ) < 0.62 ) && ! ( p.z < - 1.2 && p.y < 0.55 );
const seen = new Map( painted.map( P => [ P, new Set() ] ) ), dir = V(), N = 60000;
for ( const x of [ - 0.4, 0, 0.4 ] ) for ( const y of [ 0.6, 0.98 ] ) for ( const z of [ 0.15, - 0.3, - 0.75, - 1.15 ] ) for ( let i = 0; i < N; i ++ ) {

	const u = 1 - 2 * ( i + 0.5 ) / N, r = Math.sqrt( 1 - u * u ), f = i * 2.399963; dir.set( r * Math.cos( f ), u, r * Math.sin( f ) );
	const h = castPaint( V( x, y, z ), dir, 2 );
	if ( h && inCabin( h.p ) ) seen.get( h.own[ 0 ] ).add( h.own[ 1 ] );

}
const key = p => p.toArray().map( c => Math.round( c * 2000 ) ).join();
const MID = V( 0, 0.85, - 0.45 ), verts = new Map(), tris = [];
for ( const [ P, set ] of seen ) for ( const t of set ) {

	const ids = [ 0, 1, 2 ].map( k => P.idx[ t + k ] ), c = ids.map( i => P.v[ i ] );
	const fn = c[ 1 ].clone().sub( c[ 0 ] ).cross( c[ 2 ].clone().sub( c[ 0 ] ) ); if ( fn.lengthSq() < 1e-14 ) continue;
	fn.normalize(); const inward = fn.dot( V( 0, 0.85, THREE.MathUtils.clamp( c[ 0 ].z, - 1.2, 0.1 ) ).sub( c[ 0 ] ) ) > 0;
	const w = inward ? 1 : - 1, ks = ids.map( ( i, k ) => {

		const q = key( c[ k ] ); let o = verts.get( q ); if ( ! o ) verts.set( q, o = { p: c[ k ].clone(), n: V() } );
		o.n.addScaledVector( fn, w ); return q;

	} );
	if ( new Set( ks ).size === 3 ) tris.push( inward ? ks : [ ks[ 0 ], ks[ 2 ], ks[ 1 ] ] );

}
const L = { pos: [], nor: [], idx: [] }, at = new Map();
for ( const [ q, o ] of verts ) {

	o.n.normalize(); at.set( q, L.pos.length / 3 );
	// at the folded lips the averaged normal points along the shell: there the point goes towards the cabin's middle instead
	const p = o.p.clone().addScaledVector( o.n, 0.007 ), C = V( 0, 0.85, THREE.MathUtils.clamp( p.z, - 1.2, 0.1 ) ), r = p.clone().sub( C ), l = r.length(); r.normalize();
	const h = castPaint( C, r, l + 0.02 ); if ( h && h.d - 0.006 < l && h.d > l - 0.04 ) p.copy( C ).addScaledVector( r, h.d - 0.006 );
	L.pos.push( ...p.toArray() ); L.nor.push( ...o.n.toArray() );

}
for ( const t of tris ) L.idx.push( ...t.map( q => at.get( q ) ) );

// ---- trim: a band round each window opening. From inside the cabin a ray sweeps outwards from the middle of the opening
// until it meets paint: that is the opening's edge, whatever the frame pieces look like ----
const T = { pos: [], nor: [], idx: [] };
const WIN = id === 'porsche' ? [] : [
	{ name: 'windscreen', o: [ 0, 0.8, - 0.25 ], c: [ 0, 1.0, 0.3 ], w: p => 0.055 + 0.02 * THREE.MathUtils.smoothstep( Math.abs( p.x ), 0.4, 0.55 ) },
	{ name: 'left', o: [ 0.1, 0.9, - 0.45 ], c: [ 0.68, 1.0, - 0.45 ], w: () => 0.04 },
	{ name: 'right', o: [ - 0.1, 0.9, - 0.45 ], c: [ - 0.68, 1.0, - 0.45 ], w: () => 0.04 },
	{ name: 'rear', o: [ 0, 0.85, - 0.9 ], c: [ 0, 1.03, - 1.6 ], w: () => 0.05 },
];
for ( const W of WIN ) {

	const O = V( ...W.o ), C = V( ...W.c ).sub( O ).normalize(), U = V( 0, 1, 0 ).cross( C ).normalize(), Y = C.clone().cross( U ), K = 120;
	const D = ( f, a ) => C.clone().multiplyScalar( Math.cos( a ) ).addScaledVector( U, Math.sin( a ) * Math.cos( f ) ).addScaledVector( Y, Math.sin( a ) * Math.sin( f ) );
	const edge = [];
	for ( let k = 0; k < K; k ++ ) {

		const f = k / K * Math.PI * 2; let hit = null, a = 0.02;
		for ( ; a < 1.5; a += 0.004 ) { const h = castPaint( O, D( f, a ), 1.6 ); if ( h && h.p.z < 0.75 && Math.abs( h.p.x ) < side( h.p.y ) ) { hit = h; break; } }
		edge.push( hit ? { p: hit.p, own: hit.own } : null );

	}
	console.log( W.name, edge.filter( e => ! e ).length, 'open;', edge.filter( ( e, k ) => k % 10 === 0 ).map( e => e ? e.p.toArray().map( c => c.toFixed( 2 ) ).join() : '-' ).join( ' | ' ) );
	W.edge = edge; W.O = O;

}

// the band's section, in metres: [ towards the opening, into the cabin ]
const SECT = w => [ [ - 0.032, 0.011 ], [ - 0.012, 0.02 ], [ w * 0.6, 0.026 ], [ w, 0.02 ], [ w + 0.003, 0.007 ] ];
for ( const W of WIN ) {

	const K = W.edge.length, O = W.O, ok = W.edge.map( e => !! e && ! ( W.name === 'windscreen' && ( e.p.y < 0.85 ) ) );
	let P = W.edge.map( e => e && e.p.clone() );
	const smooth = ( A, n ) => { for ( let q = 0; q < n; q ++ ) A = A.map( ( p, k ) => { const a = ( k + K - 1 ) % K, b = ( k + 1 ) % K; return ok[ k ] && ok[ a ] && ok[ b ] ? p.clone().multiplyScalar( 2 ).add( A[ a ] ).add( A[ b ] ).multiplyScalar( 0.25 ) : p; } ); return A; };
	P = smooth( P, 3 );
	const mid = P.filter( ( p, k ) => ok[ k ] ).reduce( ( a, p ) => a.add( p ), V() ).multiplyScalar( 1 / ok.filter( Boolean ).length );
	// the shell's inner normal 2 cm behind the edge
	let n = W.edge.map( ( e, k ) => {

		if ( ! e ) return null;
		const [ S, t ] = e.own, c = [ 0, 1, 2 ].map( q => S.v[ S.idx[ t + q ] ] ), f = c[ 1 ].clone().sub( c[ 0 ] ).cross( c[ 2 ].clone().sub( c[ 0 ] ) ).normalize();
		return f.dot( O.clone().sub( e.p ) ) < 0 ? f.negate() : f;

	} );
	n = smooth( n, 8 ).map( x => x && x.normalize() );
	const rows = P.map( ( p, k ) => {

		if ( ! ok[ k ] ) return null;
		const a = ok[ ( k + K - 1 ) % K ] ? P[ ( k + K - 1 ) % K ] : p, b = ok[ ( k + 1 ) % K ] ? P[ ( k + 1 ) % K ] : p, tan = b.clone().sub( a ).normalize();
		let to = tan.clone().cross( n[ k ] ).normalize(); if ( to.dot( mid.clone().sub( p ) ) < 0 ) to.negate();
		// along the chord to the glass 8 cm in: the panes bulge, straight on from the shell the band came out over them
		for ( let q = 0.08; q < 0.2; q += 0.02 ) { const g = castGlass( O, p.clone().addScaledVector( to, q ).sub( O ).normalize(), 2 ); if ( g && g.p.distanceTo( p ) < 0.3 && g.p.distanceTo( p ) > 0.05 ) { to = g.p.clone().sub( p ).normalize(); break; } }
		return SECT( W.w( p ) ).map( ( [ u, d ] ) => {

			// never out through the curving shell: at least 9 mm this side of the paint
			const q = p.clone().addScaledVector( to, u ).addScaledVector( n[ k ], d ), r = q.clone().sub( O ), l = r.length(); r.normalize();
			const h = u < 0 && castPaint( O, r, l + 0.1 );
			return h && h.d - 0.009 < l ? O.clone().addScaledVector( r, h.d - 0.009 ) : q;

		} );

	} );
	const m = SECT( 0 ).length, base = T.pos.length / 3, slot = rows.map( r => { if ( ! r ) return - 1; const s = T.pos.length / 3; for ( const q of r ) T.pos.push( ...q.toArray() ); return s; } );
	for ( let k = 0; k < K; k ++ ) { const a = slot[ k ], b = slot[ ( k + 1 ) % K ]; if ( a < 0 || b < 0 ) continue; for ( let q = 0; q < m - 1; q ++ ) T.idx.push( a + q, b + q, b + q + 1, a + q, b + q + 1, a + q + 1 ); }

}

// the pillar between the door glass and the rear side window: two loose strips with sky between them
if ( id === 'supra' ) for ( const sx of [ 1, - 1 ] ) {

	const line = [ [ 0.755, 0.84 ], [ 0.692, 0.96 ], [ 0.6, 1.1 ], [ 0.587, 1.12 ] ], sec = [ [ - 0.682, 0.006 ], [ - 0.69, 0.024 ], [ - 0.805, 0.024 ], [ - 0.813, 0.006 ] ], s = T.pos.length / 3;
	for ( const [ x, y ] of line ) for ( const [ z, d ] of sec ) T.pos.push( sx * ( x - d ), y - d * 0.5, z );
	for ( let r = 0; r < line.length - 1; r ++ ) for ( let q = 0; q < 3; q ++ ) { const a = s + r * 4 + q; T.idx.push( a, a + 1, a + 5, a, a + 5, a + 4 ); }

}

// the corner between the dash's end, the door and the foot of the windscreen pillar: shards with the street between them
if ( id === 'supra' ) for ( const sx of [ 1, - 1 ] ) {

	const rows = [ [ [ 0.665, 0.8, 0.285 ], [ 0.7, 0.79, 0.262 ], [ 0.742, 0.79, 0.243 ] ], [ [ 0.65, 0.83, 0.29 ], [ 0.7, 0.84, 0.25 ], [ 0.742, 0.845, 0.235 ] ], [ [ 0.62, 0.846, 0.4 ], [ 0.68, 0.849, 0.4 ], [ 0.742, 0.845, 0.38 ] ], [ [ 0.58, 0.85, 0.57 ], [ 0.64, 0.845, 0.57 ], [ 0.695, 0.825, 0.55 ] ] ], s = T.pos.length / 3;
	for ( const r of rows ) for ( const [ x, y, z ] of r ) T.pos.push( sx * x, y, z );
	for ( let r = 0; r < 3; r ++ ) for ( let q = 0; q < 2; q ++ ) { const a = s + r * 3 + q; T.idx.push( a, a + 1, a + 4, a, a + 4, a + 3 ); }

}

// what is left of the painted inside in the cabin (door shuts, sills): the lining's dark, not the body colour
for ( const P of painted ) {

	if ( P.name !== 'paint_inner' ) continue;
	const keep = [];
	for ( let t = 0; t < P.idx.length; t += 3 ) {

		const ids = [ 0, 1, 2 ].map( k => P.idx[ t + k ] ), c = ids.map( i => P.v[ i ] ), m = c[ 0 ].clone().add( c[ 1 ] ).add( c[ 2 ] ).multiplyScalar( 1 / 3 );
		if ( ! inCabin( m ) || Math.abs( m.x ) > 0.845 ) { keep.push( ...ids ); continue; }
		const b = L.pos.length / 3; ids.forEach( i => { L.pos.push( ...P.v[ i ].toArray() ); L.nor.push( ...P.n[ i ].toArray() ); } ); L.idx.push( b, b + 1, b + 2 );

	}
	console.log( 'painted inside left', keep.length / 3, 'of', P.idx.length / 3 );
	P.p.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint16Array( keep ) ).setBuffer( buffer ) );

}

// ---- the cabin's own parts ----
// white door shuts, hatch surround and floor mats; the bare chassis metal; the hatch frame's brown; beige door cards next to
// a black dash: one dark cabin. Only on the body: the wheels share some of these materials (brake discs).
const DARK = { 'null': [ 0.03, 0.03, 0.032 ], Paint: [ 0.03, 0.03, 0.032 ], 'Material.009': [ 0.02, 0.02, 0.021 ], Skirt_Chassis: [ 0.03, 0.03, 0.032 ], material_0: [ 0.05, 0.05, 0.052 ], Trunk: [ 0.03, 0.03, 0.032 ], 'Material.007': [ 0.02, 0.02, 0.021 ], Interior: [ 0.03, 0.03, 0.032 ], 'Dar_2.1': [ 0.14, 0.15, 0.17 ] };
if ( id === 'supra' ) for ( const p of mesh.listPrimitives() ) {

	const m = p.getMaterial(), c = DARK[ m.getName() ]; if ( ! c ) continue;
	p.setMaterial( m.clone().setBaseColorFactor( [ ...c, 1 ] ).setMetallicFactor( 0 ).setRoughnessFactor( 0.85 ) );

}

// ---- write ----
function add( G, name, color, rough ) {

	if ( ! G.nor.length ) {

		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( G.pos, 3 ) ); g.setIndex( G.idx ); g.computeVertexNormals(); G.nor = Array.from( g.attributes.normal.array );

	}
	// wound and lit for someone in the cabin
	const I = G.idx, p = i => V( ...G.pos.slice( i * 3, i * 3 + 3 ) ), flip = new Set();
	for ( let t = 0; t < I.length; t += 3 ) { const a = p( I[ t ] ), f = p( I[ t + 1 ] ).sub( a ).cross( p( I[ t + 2 ] ).sub( a ) ); if ( f.dot( MID.clone().sub( a ) ) < 0 ) { const x = I[ t + 1 ]; I[ t + 1 ] = I[ t + 2 ]; I[ t + 2 ] = x; } }
	for ( let i = 0; i < G.pos.length / 3; i ++ ) { const n = V( ...G.nor.slice( i * 3, i * 3 + 3 ) ); if ( G === T && n.dot( MID.clone().sub( p( i ) ) ) < 0 ) for ( let q = 0; q < 3; q ++ ) G.nor[ i * 3 + q ] *= - 1; }
	const pos = new Float32Array( G.pos.length ), nor = new Float32Array( G.pos.length ), N2 = new THREE.Matrix3().getNormalMatrix( INV );
	for ( let i = 0; i < pos.length; i += 3 ) { V( ...G.pos.slice( i, i + 3 ) ).applyMatrix4( INV ).toArray( pos, i ); V( ...G.nor.slice( i, i + 3 ) ).applyMatrix3( N2 ).normalize().toArray( nor, i ); }
	const mat = doc.createMaterial( name ).setBaseColorFactor( [ ...color, 1 ] ).setRoughnessFactor( rough ).setMetallicFactor( 0 ).setDoubleSided( true );
	mesh.addPrimitive( doc.createPrimitive().setMaterial( mat )
		.setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( pos ).setBuffer( buffer ) )
		.setAttribute( 'NORMAL', doc.createAccessor().setType( 'VEC3' ).setArray( nor ).setBuffer( buffer ) )
		.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint16Array( I ) ).setBuffer( buffer ) ) );
	console.log( name, I.length / 3, 'triangles' );

}
add( L, 'cabin_lining', [ 0.05, 0.05, 0.053 ], 0.95 );
if ( T.idx.length ) add( T, 'cabin_trim', [ 0.016, 0.016, 0.018 ], 0.8 );
await io.write( out, doc );
console.log( 'ok', out );
