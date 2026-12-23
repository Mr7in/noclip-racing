// "GMC Vandura 1983 A-team van" (3ddd / 3dsky model 2893044, free; Martin's file, 23 Dec 2026). An archviz model: one mesh of
// 550 000 triangles in 30 V-Ray materials called "Material #n", the texture links lost on the way through FBX.
// FBX2glTF --binary --input Vandura.FBX --output raw/tr-vandura.glb, then
//   node vandura-prep.mjs raw/tr-vandura.glb raw/tr-vandura-prep.glb <folder with the model's textures>
// What it does:
//   - names and colours every material by its place in the file's material list (the names are numbers)
//   - the body's livery (grey over black, the red stripe) is the model's own "Unwrap_korpus 2.jpg" on the body's texture coordinates
//   - the tyre material also holds the steering wheel and dash parts: cut apart by place ('tire' only at the four wheels)
//   - marker lamps: amber in front, red at the back (one material in the source)
// Local frame of the mesh: x along the van with the nose at -x, y across, z up, decimetres (the node carries the rest).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, normals, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS );
const [ , , src, out, texDir ] = process.argv;
const doc = await io.read( src ), root = doc.getRoot();
const mesh = root.listMeshes()[ 0 ], prims = mesh.listPrimitives(), mats = root.listMaterials();

const made = {};
function mat( name, col, metal, rough, blend ) {
	if ( made[ name ] ) return made[ name ];
	const m = doc.createMaterial( name ).setBaseColorFactor( col ).setMetallicFactor( metal ).setRoughnessFactor( rough ).setDoubleSided( false );
	if ( blend ) m.setAlphaMode( 'BLEND' );
	return made[ name ] = m;
}
const M = {
	paint: () => mat( 'carpaint', [ 1, 1, 1, 1 ], 0.3, 0.3 ),
	black: () => mat( 'black', [ 0.018, 0.018, 0.02, 1 ], 0.2, 0.35 ),
	trim: () => mat( 'trim', [ 0.02, 0.02, 0.022, 1 ], 0, 0.6 ),
	red: () => mat( 'red', [ 0.5, 0.012, 0.012, 1 ], 0.3, 0.3 ),
	rim: () => mat( 'rim', [ 0.5, 0.012, 0.012, 1 ], 0.4, 0.3 ),
	chassis: () => mat( 'chassis', [ 0.03, 0.03, 0.033, 1 ], 0.3, 0.6 ),
	under: () => mat( 'under', [ 0.03, 0.03, 0.033, 1 ], 0, 0.85 ),
	interior: () => mat( 'interior', [ 0.035, 0.035, 0.04, 1 ], 0, 0.8 ),
	seat: () => mat( 'seat', [ 0.09, 0.09, 0.1, 1 ], 0, 0.75 ),
	tire: () => mat( 'tire', [ 0.022, 0.022, 0.024, 1 ], 0, 0.9 ),
	chrome: () => mat( 'chrome', [ 0.78, 0.79, 0.8, 1 ], 1, 0.14 ),
	steel: () => mat( 'steel', [ 0.3, 0.3, 0.31, 1 ], 1, 0.4 ),
	glass: () => mat( 'glass', [ 0.04, 0.05, 0.05, 0.42 ], 0, 0.1, true ),
	headlight: () => mat( 'headlight', [ 0.86, 0.88, 0.9, 1 ], 0.4, 0.2 ),
	lamp: () => mat( 'lampglass', [ 0.8, 0.82, 0.85, 1 ], 0.2, 0.2 ),
	amber: () => mat( 'amber', [ 0.8, 0.26, 0.015, 1 ], 0, 0.2 ),
	redlamp: () => mat( 'redlamp', [ 0.42, 0.012, 0.015, 1 ], 0, 0.2 ),
};
const FRONT = c => c[ 0 ] < 0, WHEEL = c => Math.abs( c[ 1 ] + 0.45 ) > 6.5 && Math.min( Math.hypot( c[ 0 ] + 18.06, c[ 2 ] + 9.55 ), Math.hypot( c[ 0 ] - 11.99, c[ 2 ] + 9.55 ) ) < 3.25;
// material index in the source -> name, or [ test on a triangle's middle, name if true, name if false ]
const MAP = JSON.parse( process.env.MAP || 'null' ) || {
	0: 'paint', 4: 'paint', 5: 'paint', 6: [ WHEEL, 'rim', 'red' ], 1: 'black', 2: 'chassis', 3: 'black', 7: 'chassis', 8: 'interior', 9: 'interior',
	10: [ FRONT, 'amber', 'redlamp' ], 11: 'redlamp', 12: 'trim', 13: 'lamp', 14: [ FRONT, 'headlight', 'lamp' ], 15: 'chrome', 16: 'trim', 17: 'paint', 18: 'glass',
	19: 'lamp', 20: 'chrome', 21: 'trim', 22: 'trim', 23: 'seat', 24: [ WHEEL, 'tire', 'interior' ], 25: 'trim', 26: 'steel',
	27: 'tire', 28: 'tire', 29: 'under',
};

for ( const p of prims ) {
	const k = mats.indexOf( p.getMaterial() ), to = MAP[ k ];
	if ( process.env.UV ) { const uv = p.getAttribute( 'TEXCOORD_0' ), lo = [ 9, 9 ], hi = [ - 9, - 9 ], e = [];
		for ( let i = 0; i < uv.getCount(); i ++ ) { uv.getElement( i, e ); for ( let a = 0; a < 2; a ++ ) { lo[ a ] = Math.min( lo[ a ], e[ a ] ); hi[ a ] = Math.max( hi[ a ], e[ a ] ); } }
		console.log( k, p.listSemantics().join( ' ' ), lo.map( v => v.toFixed( 2 ) ), hi.map( v => v.toFixed( 2 ) ) ); }
	if ( typeof to === 'string' ) { p.setMaterial( M[ to ]() ); continue; }
	const [ test, a, b ] = to, pos = p.getAttribute( 'POSITION' ), idx = p.getIndices().getArray(), A = [], B = [], v = [], c = [ 0, 0, 0 ];
	for ( let t = 0; t < idx.length; t += 3 ) {
		c[ 0 ] = c[ 1 ] = c[ 2 ] = 0;
		for ( let j = 0; j < 3; j ++ ) { pos.getElement( idx[ t + j ], v ); c[ 0 ] += v[ 0 ] / 3; c[ 1 ] += v[ 1 ] / 3; c[ 2 ] += v[ 2 ] / 3; }
		( test( c ) ? A : B ).push( idx[ t ], idx[ t + 1 ], idx[ t + 2 ] );
	}
	const q = p.clone(); mesh.addPrimitive( q );
	p.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( A ) ).setBuffer( root.listBuffers()[ 0 ] ) ).setMaterial( M[ a ]() );
	q.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( B ) ).setBuffer( root.listBuffers()[ 0 ] ) ).setMaterial( M[ b ]() );
	console.log( k, a, A.length / 3, b, B.length / 3 );
}
for ( const p of mesh.listPrimitives() ) if ( ! p.getIndices().getCount() ) { mesh.removePrimitive( p ); }

// The tyres: 106 000 triangles of tread blocks that no thinning gets through. Each is made again as a turned section: the
// outline is the old tyre's own (largest radius in 22 slices across its width, down to the bead on both sides), 56 steps round.
{
	const tp = mesh.listPrimitives().filter( p => p.getMaterial().getName() === 'tire' ), pts = [ [], [], [], [] ], v = [];
	for ( const p of tp ) { const pos = p.getAttribute( 'POSITION' ); for ( const i of new Set( p.getIndices().getArray() ) ) { pos.getElement( i, v ); pts[ ( v[ 0 ] < - 3 ? 0 : 2 ) + ( v[ 1 ] < - 0.45 ? 0 : 1 ) ].push( v[ 0 ], v[ 1 ], v[ 2 ] ); } mesh.removePrimitive( p ); }
	const P = [], N = [], I = [], RP = [], RN = [], RI = [];
	for ( const q of pts ) {
		let x0 = 1e9, x1 = - 1e9, y0 = 1e9, y1 = - 1e9, z0 = 1e9, z1 = - 1e9;
		for ( let i = 0; i < q.length; i += 3 ) { x0 = Math.min( x0, q[ i ] ); x1 = Math.max( x1, q[ i ] ); y0 = Math.min( y0, q[ i + 1 ] ); y1 = Math.max( y1, q[ i + 1 ] ); z0 = Math.min( z0, q[ i + 2 ] ); z1 = Math.max( z1, q[ i + 2 ] ); }
		const cx = ( x0 + x1 ) / 2, cz = ( z0 + z1 ) / 2, S = 22, top = new Float32Array( S ); let rin = 1e9;
		for ( let i = 0; i < q.length; i += 3 ) { const r = Math.hypot( q[ i ] - cx, q[ i + 2 ] - cz ), k = Math.min( S - 1, Math.floor( ( q[ i + 1 ] - y0 ) / ( y1 - y0 ) * S ) ); top[ k ] = Math.max( top[ k ], r ); rin = Math.min( rin, r ); }
		// the source drew the rim's outer half as a picture on the side wall: the bead stands at a 15 in rim instead (1.9 dm at the model's scale)
		const hub = rin; rin = 1.9;
		const prof = [ [ y0 + ( y1 - y0 ) * 0.12, rin ], [ y0, rin + ( top[ 0 ] - rin ) * 0.45 ] ];
		for ( let k = 0; k < S; k ++ ) prof.push( [ y0 + ( y1 - y0 ) * ( k + 0.5 ) / S, top[ k ] ] );
		prof.push( [ y1, rin + ( top[ S - 1 ] - rin ) * 0.45 ], [ y1 - ( y1 - y0 ) * 0.12, rin ] );
		console.log( 'tyre', cx.toFixed( 2 ), cz.toFixed( 2 ), 'r', Math.max( ...top ).toFixed( 2 ), 'bead', rin.toFixed( 2 ), 'width', ( y1 - y0 ).toFixed( 2 ) );
		const T = 56, base = P.length / 3, M = prof.length;
		for ( let t = 0; t <= T; t ++ ) { const a = t / T * Math.PI * 2, c = Math.cos( a ), sn = Math.sin( a );
			for ( let m = 0; m < M; m ++ ) { const [ y, r ] = prof[ m ], pa = prof[ Math.max( 0, m - 1 ) ], pb = prof[ Math.min( M - 1, m + 1 ) ];
				let ny = - ( pb[ 1 ] - pa[ 1 ] ), nr = pb[ 0 ] - pa[ 0 ]; const l = Math.hypot( ny, nr ) || 1; ny /= l; nr /= l;
				P.push( cx + c * r, y, cz + sn * r ); N.push( c * nr, ny, sn * nr ); } }
		for ( let t = 0; t < T; t ++ ) for ( let m = 0; m < M - 1; m ++ ) { const a = base + t * M + m, b = a + M; I.push( a, a + 1, b, a + 1, b + 1, b ); }
		// the rim between the turbine centre and the bead: a dished red ring with a lip, on the outer side
		const out = ( y0 + y1 ) / 2 < - 0.45 ? - 1 : 1, ye = out < 0 ? y0 : y1, ring = [ [ ye - out * 0.55, hub * 0.9 ], [ ye - out * 0.5, 1.55 ], [ ye - out * 0.12, 1.78 ], [ ye - out * 0.02, 1.84 ], [ ye - out * 0.1, 1.92 ] ], rb = RP.length / 3;
		for ( let t = 0; t <= T; t ++ ) { const a = t / T * Math.PI * 2, c = Math.cos( a ), sn = Math.sin( a );
			for ( let m = 0; m < ring.length; m ++ ) { const [ y, r ] = ring[ m ], pa = ring[ Math.max( 0, m - 1 ) ], pb = ring[ Math.min( ring.length - 1, m + 1 ) ];
				let ny = ( pb[ 1 ] - pa[ 1 ] ) * out, nr = - ( pb[ 0 ] - pa[ 0 ] ) * out; const l = Math.hypot( ny, nr ) || 1; ny /= l; nr /= l; if ( ny * out < 0 ) { ny = - ny; nr = - nr; }
				RP.push( cx + c * r, y, cz + sn * r ); RN.push( c * nr, ny, sn * nr ); } }
		for ( let t = 0; t < T; t ++ ) for ( let m = 0; m < ring.length - 1; m ++ ) { const a = rb + t * ring.length + m, b = a + ring.length; if ( out > 0 ) RI.push( a, a + 1, b, a + 1, b + 1, b ); else RI.push( a, b, a + 1, a + 1, b, b + 1 ); }
	}
	const buf = root.listBuffers()[ 0 ];
	mesh.addPrimitive( doc.createPrimitive().setMaterial( M.tire() )
		.setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( P ) ).setBuffer( buf ) )
		.setAttribute( 'NORMAL', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( N ) ).setBuffer( buf ) )
		.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( I ) ).setBuffer( buf ) ) );	mesh.addPrimitive( doc.createPrimitive().setMaterial( M.rim().setDoubleSided( true ) )
		.setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( RP ) ).setBuffer( buf ) )
		.setAttribute( 'NORMAL', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( RN ) ).setBuffer( buf ) )
		.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( RI ) ).setBuffer( buf ) ) );
}

// thinned here, part by part, to about 105 000 triangles (build-cars' own budget is for game models: on this file it left
// 99 000 triangles in the tyres and 4 800 in the body, or took the mirrors off). Flat panels give way first; a part that will
// not thin with its normals (tread blocks, springs: a normal per corner) is thinned by position alone.
const BUDGET = { carpaint: 34000, black: 12000, chassis: 5000, rim: 14000, red: 3000, interior: 11000, seat: 4000, tire: 10000, trim: 6000, steel: 1600, under: 1500, headlight: 2500 };
await MeshoptSimplifier.ready;
const total = {}; for ( const p of mesh.listPrimitives() ) { const n = p.getMaterial().getName(); total[ n ] = ( total[ n ] || 0 ) + p.getIndices().getCount() / 3; }
for ( const p of mesh.listPrimitives() ) {
	const name = p.getMaterial().getName(); if ( ! BUDGET[ name ] || total[ name ] <= BUDGET[ name ] ) continue;
	const idx = new Uint32Array( p.getIndices().getArray() ), pos = p.getAttribute( 'POSITION' ), nor = p.getAttribute( 'NORMAL' ), uv = p.getAttribute( 'TEXCOORD_0' ), n = pos.getCount();
	const P = new Float32Array( pos.getArray() ), st = 3 + ( name === 'carpaint' ? 2 : 0 ), A = new Float32Array( n * st ), v = [];
	for ( let i = 0; i < n; i ++ ) { nor.getElement( i, v ); A.set( v, i * st ); if ( st === 5 ) { uv.getElement( i, v ); A[ i * st + 3 ] = v[ 0 ]; A[ i * st + 4 ] = v[ 1 ]; } }
	const target = Math.max( 3, Math.floor( idx.length / 3 * BUDGET[ name ] / total[ name ] ) * 3 );
	let out = MeshoptSimplifier.simplifyWithAttributes( idx, P, 3, A, st, st === 5 ? [ 0.5, 0.5, 0.5, 4, 4 ] : [ 0.3, 0.3, 0.3 ], null, target, 0.02 )[ 0 ];
	if ( out.length > target * 1.5 && name !== 'carpaint' ) {
		// weld by place, thin, keep each corner's first vertex
		const key = new Map(), re = new Uint32Array( n );
		for ( let i = 0; i < n; i ++ ) { const k = Math.round( P[ i * 3 ] * 200 ) + ',' + Math.round( P[ i * 3 + 1 ] * 200 ) + ',' + Math.round( P[ i * 3 + 2 ] * 200 ); if ( ! key.has( k ) ) key.set( k, i ); re[ i ] = key.get( k ); }
		const w = idx.map( i => re[ i ] );
		out = MeshoptSimplifier.simplify( w, P, 3, target, 0.03 )[ 0 ];
		// springs, shafts and hub nuts are hundreds of small closed shells: only the sloppy thinning gets through them (never seen close)
		if ( out.length > target * 1.5 && /chassis|steel|under/.test( name ) ) out = MeshoptSimplifier.simplifySloppy( w, P, 3, null, target, 0.05 )[ 0 ];
		p.setAttribute( 'NORMAL', null );
	}
	console.log( name, idx.length / 3, '->', out.length / 3, '(aim', target / 3 + ')' );
	p.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( out ) ).setBuffer( root.listBuffers()[ 0 ] ) );
}

// The shell from the inside (Martin, 24 Dec 2026: "seestpoolt välja vaadates seinad paistavad läbi", from the cockpit and through
// the windows from behind). The body's panels are single sheets and the game draws front faces only, so the walls, roof and floor
// were not there from the cabin. 'cabin_lining': the paint's and the floor's own triangles again, turned round (never seen from
// outside, so no offset and no z-fight) and thinned to a third with the window openings' edges locked.
{
	const lin = mat( 'cabin_lining', [ 0.045, 0.045, 0.05, 1 ], 0, 0.92 ), buf = root.listBuffers()[ 0 ]; let n = 0;
	for ( const p of mesh.listPrimitives() ) {
		// (the lamps, the fuel flap and the door trims close holes in the sheet: without them a bright square stood in the wall at each)
		if ( ! /^(carpaint|under|redlamp|amber|lampglass|headlight|trim|chrome|black|red)$/.test( p.getMaterial().getName() ) ) continue;
		const pos = p.getAttribute( 'POSITION' ), idx = new Uint32Array( p.getIndices().getArray() );
		const out = idx.length < 900 ? idx : MeshoptSimplifier.simplify( idx, new Float32Array( pos.getArray() ), 3, Math.floor( idx.length / 9 ) * 3, 0.004, [ 'LockBorder' ] )[ 0 ];
		const rev = new Uint32Array( out.length ); for ( let t = 0; t < out.length; t += 3 ) { rev[ t ] = out[ t ]; rev[ t + 1 ] = out[ t + 2 ]; rev[ t + 2 ] = out[ t + 1 ]; }
		// its own positions and normals (the shared ones point outwards)
		const map = new Map(), P = [], N = [], I = [], v = [], nor = p.getAttribute( 'NORMAL' );
		for ( const i of rev ) { if ( ! map.has( i ) ) { map.set( i, P.length / 3 ); pos.getElement( i, v ); P.push( v[ 0 ], v[ 1 ], v[ 2 ] ); if ( nor ) { nor.getElement( i, v ); N.push( - v[ 0 ], - v[ 1 ], - v[ 2 ] ); } else N.push( 0, 0, 1 ); } I.push( map.get( i ) ); }
		mesh.addPrimitive( doc.createPrimitive().setMaterial( lin )
			.setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( P ) ).setBuffer( buf ) )
			.setAttribute( 'NORMAL', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( N ) ).setBuffer( buf ) )
			.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( I ) ).setBuffer( buf ) ) );
		n += I.length / 3;
	}
	// a bulkhead ahead of the pedals: the file has none, so under the dash one looked out through the grille (both faces)
	{
		const x = - 20.4, y0 = - 8.6, y1 = 7.7, z0 = - 10.6, z1 = - 3.9, P = [ x, y0, z0, x, y1, z0, x, y1, z1, x, y0, z1 ];
		mesh.addPrimitive( doc.createPrimitive().setMaterial( lin )
			.setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( [ ...P, ...P ] ) ).setBuffer( buf ) )
			.setAttribute( 'NORMAL', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( [ 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, - 1, 0, 0, - 1, 0, 0, - 1, 0, 0, - 1, 0, 0 ] ) ).setBuffer( buf ) )
			.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( [ 0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6 ] ) ).setBuffer( buf ) ) );
	}
	console.log( 'cabin_lining', n );
}

// the livery: the top strip of the 4096 px sheet holds the whole van (the rest is black); kept as it is so the coordinates stay
if ( texDir ) {
	const img = await sharp( readFileSync( texDir + '/Unwrap_korpus 2.jpg' ) ).resize( 2048, 2048 ).png().toBuffer();
	made.carpaint.setBaseColorTexture( doc.createTexture( 'livery' ).setImage( img ).setMimeType( 'image/png' ) );
}
await doc.transform( prune(), normals( { overwrite: false } ) );
await io.write( out, doc );
console.log( 'materials', root.listMaterials().map( m => m.getName() ).join( ' ' ) );
