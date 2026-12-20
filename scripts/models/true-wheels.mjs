// Straightens a model's wheels: some sources (the CSR2 exports) have the suspension's camber modelled INTO the wheel mesh,
// about 2 degrees. The game turns a wheel round a level axle through its hub, so a leaning wheel wobbles as it rolls, like a
// buckled one (Martin, 20 Dec 2026, on the two Hyundais). Camber belongs on the pivot (wheels.js CAMBERS), never in the mesh.
//   trueMesh( mesh )  takes the lean out of a wheel mesh (axle along X, any origin) and centres it on its hub; used by
//                     build-cars.mjs (`trueWheels: true`)
//   node true-wheels.mjs [--write] public/models/a.glb ...   measures built models; with --write straightens them in place
// Needs @gltf-transform/core, /extensions and meshoptimizer.
import { pathToFileURL } from 'node:url';

const DEG = Math.PI / 180;
const rotator = ( yaw, lean ) => { // about Y, then about Z (the car's long axis is Z: lean = camber)

	const cy = Math.cos( yaw ), sy = Math.sin( yaw ), cz = Math.cos( lean ), sz = Math.sin( lean );
	return ( [ x, y, z ] ) => { const a = cy * x + sy * z, c = - sy * x + cy * z; return [ cz * a - sz * y, sz * a + cz * y, c ]; };

};
const bounds = P => [ 0, 1, 2 ].map( k => { let a = Infinity, b = - Infinity; for ( const p of P ) { if ( p[ k ] < a ) a = p[ k ]; if ( p[ k ] > b ) b = p[ k ]; } return [ a, b ]; } );
const attrs = ( mesh, sem ) => new Set( mesh.listPrimitives().map( p => p.getAttribute( sem ) ).filter( Boolean ) );
const points = mesh => [ ...attrs( mesh, 'POSITION' ) ].flatMap( a => Array.from( { length: a.getCount() }, ( _, i ) => a.getElement( i, [ 0, 0, 0 ] ) ) );

// The lean [ yaw, lean ] (radians) that makes the wheel a body of revolution about X: turned half way round the axle, a true
// wheel's tyre has its side walls where they were. Cost: the side walls' first harmonic round the wheel, both sides.
export function wheelLean( mesh ) {

	const P = points( mesh ), N = 36;
	let yaw = 0, lean = 0;
	for ( let it = 0; it < 8; it ++ ) {

		const f = rotator( yaw, lean ), Q = P.map( f ), B = bounds( Q ), c = B.map( b => ( b[ 0 ] + b[ 1 ] ) / 2 ), O = ( B[ 1 ][ 1 ] - B[ 1 ][ 0 ] ) / 2;
		const lo = Array( N ).fill( Infinity ), hi = Array( N ).fill( - Infinity );
		for ( const q of Q ) {

			const y = q[ 1 ] - c[ 1 ], z = q[ 2 ] - c[ 2 ], r = Math.hypot( y, z );
			if ( r < O * 0.8 ) continue;
			const a = Math.floor( ( Math.atan2( z, y ) / 2 / Math.PI + 1 ) % 1 * N );
			lo[ a ] = Math.min( lo[ a ], q[ 0 ] ); hi[ a ] = Math.max( hi[ a ], q[ 0 ] );

		}
		if ( lo.some( x => x === Infinity ) ) return null; // tyre too coarse to measure this way
		let hy = 0, hz = 0;
		for ( let a = 0; a < N; a ++ ) { const t = ( a + 0.5 ) / N * 2 * Math.PI, m = ( lo[ a ] + hi[ a ] ) / 2; hy += m * Math.cos( t ) * 2 / N; hz += m * Math.sin( t ) * 2 / N; }
		lean += Math.atan( hy / ( O * 0.92 ) ); yaw -= Math.atan( hz / ( O * 0.92 ) );

	}
	return [ yaw, lean ];

}

export function trueMesh( mesh ) {

	const l = wheelLean( mesh );
	if ( ! l ) throw new Error( 'true-wheels: the tyre is too coarse to measure' );
	// a leaning tyre stood on its edge, a few millimetres taller than a true one: grown by that much (under 1 %) the wheel
	// keeps the rolling radius the car was built and tuned for, and still touches the road
	const f = rotator( ...l ), P = points( mesh ), B0 = bounds( P )[ 1 ], B = bounds( P.map( f ) ), c = B.map( b => ( b[ 0 ] + b[ 1 ] ) / 2 );
	const g = ( B0[ 1 ] - B0[ 0 ] ) / ( B[ 1 ][ 1 ] - B[ 1 ][ 0 ] );
	// quantized positions live in -1..1 under the node's scale: k keeps them there, the caller multiplies the node's scale by it
	const pos = [ ...attrs( mesh, 'POSITION' ) ], k = pos.some( a => a.getNormalized() ) ? g * Math.max( ...B.map( b => ( b[ 1 ] - b[ 0 ] ) / 2 ) ) : 1;
	const v = [], each = ( A, g ) => { for ( const a of A ) for ( let i = 0; i < a.getCount(); i ++ ) { a.getElement( i, v ); const q = g( v ); a.setElement( i, v.length > 3 ? [ ...q, v[ 3 ] ] : q ); } };
	each( pos, p => f( p ).map( ( x, j ) => ( x - c[ j ] ) * g / k ) );
	v.length = 0; each( attrs( mesh, 'NORMAL' ), f );
	v.length = 0; each( attrs( mesh, 'TANGENT' ), f );
	return { lean: l, centre: c, scale: k };

}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] || '' ).href ) {

	const { NodeIO } = await import( '@gltf-transform/core' ), { ALL_EXTENSIONS } = await import( '@gltf-transform/extensions' ), { MeshoptDecoder, MeshoptEncoder } = await import( 'meshoptimizer' );
	await MeshoptDecoder.ready; await MeshoptEncoder.ready;
	const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder } );
	const write = process.argv.includes( '--write' ), say = l => l ? l.map( x => ( x / DEG ).toFixed( 2 ) ).join( ' / ' ) : 'too coarse';
	for ( const file of process.argv.slice( 2 ).filter( a => ! a.startsWith( '--' ) ) ) {

		const doc = await io.read( file );
		for ( const n of doc.getRoot().listNodes().filter( n => /^wheel_\d$/.test( n.getName() ) && n.getMesh() ) ) {

			const m = n.getMesh(), s = n.getScale(), was = wheelLean( m );
			if ( write ) {

				if ( doc.getRoot().listNodes().filter( o => o.getMesh() === m ).length > 1 ) throw new Error( file + ': wheels share a mesh' );
				// the hub stays where it was (the centre of the wheel's bounds, which is what car.js turns it round)
				const b0 = bounds( points( m ) ).map( b => ( b[ 0 ] + b[ 1 ] ) / 2 ), r = trueMesh( m ), t = n.getTranslation();
				n.setTranslation( t.map( ( x, j ) => x + b0[ j ] * s[ j ] ) ).setScale( s.map( x => x * r.scale ) );

			}
			console.log( file.split( '/' ).pop(), n.getName(), 'yaw / lean deg', say( was ), write ? '-> ' + say( wheelLean( m ) ) : '' );

		}
		if ( write ) await io.write( file, doc );

	}

}
