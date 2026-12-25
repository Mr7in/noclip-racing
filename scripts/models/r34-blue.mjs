// The Skyline GT-R R34 in Nissan's own Bayside Blue (TV2): the film car's livery (silver, blue stripes, sponsor decals) is one
// texture on one paint material, so the texture goes and the paint gets a plain colour. Shape, wheels and cabin stay as they were
// (Martin, 25 Dec 2026). Runs on the published model, after build-cars.mjs:  node scripts/models/r34-blue.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } );
const FILE = 'public/models/r34.glb', BLUE = [ 0x12, 0x48, 0xa6 ];
const lin = v => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4; };
const doc = await io.read( FILE ), root = doc.getRoot();
for ( const [ re, col ] of [ [ /1999Paint_Material1$/, [ ...BLUE.map( lin ), 1 ] ], [ /ManufacturerPlateA_Material1$/, null ] ] ) {

	const m = root.listMaterials().find( m => re.test( m.getName() ) );
	if ( ! m ) throw new Error( 'no material ' + re );
	const t = m.getBaseColorTexture();
	m.setBaseColorTexture( null ); // the plate's (the film's name, multiplied by black: never seen) goes too
	if ( col ) m.setBaseColorFactor( col ).setName( 'paint' ); // the name the game repaints (car.js)
	if ( t && t.listParents().every( p => p.propertyType === 'Root' ) ) t.dispose();

}
// The stripes and decals were cut into the panels as pieces of their own with crooked normals at the cuts: hidden by the print, but in
// one colour every cut read as a dent. The paint's normals are therefore read off the surface again: per vertex the mean direction
// of the paint within a few cm of it, leaving out what turns away by more than EDGE (a panel's real edge stays sharp). The pieces
// ARE the panel (nothing lies under them), so they must not be taken out.
const EDGE = Math.cos( 32 * Math.PI / 180 ), STEP = 0.012, SIG = + process.env.SIG || 0.03, R = SIG * 2.2, LENGTH = 4.64;
for ( const mesh of root.listMeshes() ) for ( const p of mesh.listPrimitives() ) {

	if ( p.getMaterial().getName() !== 'paint' ) continue;
	const P = p.getAttribute( 'POSITION' ), N = p.getAttribute( 'NORMAL' ), I = p.getIndices().getArray(), n = P.getCount();
	const lo = P.getMinNormalized( [] ), k0 = LENGTH / Math.max( ...P.getMaxNormalized( [] ).map( ( m, k ) => m - lo[ k ] ) ); // metres
	const V = Array.from( { length: n }, ( _, i ) => P.getElement( i, [] ).map( ( x, k ) => ( x - lo[ k ] ) * k0 ) ), own = V.map( () => [ 0, 0, 0 ] );
	const grid = new Map(), cell = q => q.map( x => Math.floor( x / R ) );
	for ( let t = 0; t < I.length; t += 3 ) {

		const [ a, b, c ] = [ V[ I[ t ] ], V[ I[ t + 1 ] ], V[ I[ t + 2 ] ] ], e = b.map( ( x, k ) => x - a[ k ] ), f = c.map( ( x, k ) => x - a[ k ] );
		const x = [ e[ 1 ] * f[ 2 ] - e[ 2 ] * f[ 1 ], e[ 2 ] * f[ 0 ] - e[ 0 ] * f[ 2 ], e[ 0 ] * f[ 1 ] - e[ 1 ] * f[ 0 ] ], A = Math.hypot( ...x );
		if ( A < 1e-9 ) continue;
		for ( let k = 0; k < 3; k ++ ) for ( let j = 0; j < 3; j ++ ) own[ I[ t + k ] ][ j ] += x[ j ];
		const m = Math.min( 90, Math.max( 1, Math.ceil( Math.max( Math.hypot( ...e ), Math.hypot( ...f ), Math.hypot( ...e.map( ( q, k ) => q - f[ k ] ) ) ) / STEP ) ) ), w = A / ( m * m );
		for ( let i = 0; i < m; i ++ ) for ( let j = 0; j < m - i; j ++ ) for ( const o of j < m - i - 1 ? [ 1 / 3, 2 / 3 ] : [ 1 / 3 ] ) {

			const u = ( i + o ) / m, v = ( j + o ) / m, q = a.map( ( y, k ) => y + e[ k ] * u + f[ k ] * v ), key = cell( q ).join();
			if ( ! grid.has( key ) ) grid.set( key, [] );
			grid.get( key ).push( [ ...q, x[ 0 ] / A, x[ 1 ] / A, x[ 2 ] / A, w ] );

		}

	}
	for ( let i = 0; i < n; i ++ ) {

		const l = Math.hypot( ...own[ i ] ); if ( ! l ) continue;
		const o = own[ i ].map( x => x / l ), s = [ 0, 0, 0 ], c = cell( V[ i ] );
		for ( let a = - 1; a < 2; a ++ ) for ( let b = - 1; b < 2; b ++ ) for ( let d = - 1; d < 2; d ++ ) for ( const q of grid.get( [ c[ 0 ] + a, c[ 1 ] + b, c[ 2 ] + d ].join() ) || [] ) {

			if ( q[ 3 ] * o[ 0 ] + q[ 4 ] * o[ 1 ] + q[ 5 ] * o[ 2 ] < EDGE ) continue;
			const r2 = ( q[ 0 ] - V[ i ][ 0 ] ) ** 2 + ( q[ 1 ] - V[ i ][ 1 ] ) ** 2 + ( q[ 2 ] - V[ i ][ 2 ] ) ** 2, w = q[ 6 ] * Math.exp( - r2 / ( 2 * SIG * SIG ) );
			if ( r2 < R * R ) for ( let k = 0; k < 3; k ++ ) s[ k ] += q[ 3 + k ] * w;

		}
		const h = Math.hypot( ...s ); N.setElement( i, h > 0 ? s.map( x => x / h ) : o );

	}
	console.log( 'normals of', n, 'paint vertices' );

}
await io.write( FILE, doc );
