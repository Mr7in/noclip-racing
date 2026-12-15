// "Volkswagen Golf MK4 1.6/1.9TDI/GTI/R32" by szymonpasterczyk734 (Sketchfab, CC BY 4.0) is a kit: every trim's parts lie in one
// file, the spare ones parked above and below the car, and there is one wheel of each kind at the origin without a tyre.
// This puts the R32 together (Martin, 14 Dec 2026: the Polt courier's reward car):
//   - R32 bumpers, side skirts, exhaust and badge; the plain bumpers, the GTI badge, the 1.6 exhaust and wheel are dropped
//   - the R32 front bumper (parked under the car) and the bonnet and door strips (parked above it) are moved into place
//   - the three engines and the radiator are dropped (140 000 triangles nobody sees), tinted glass only
//   - four 18 in wheels at the hubs, each with a 225/40 R18 tyre made here (material 'tire', which build-cars.mjs wheelVol finds)
// Usage: node golf4-prep.mjs raw/tr-golf4.glb raw/tr-golf4-prep.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';

const io = new NodeIO().registerExtensions( ALL_EXTENSIONS );
const [ , , src, out ] = process.argv;
const doc = await io.read( src ), root = doc.getRoot(), scene = root.getDefaultScene();
const env = k => process.env[ k ] !== undefined ? + process.env[ k ] : undefined;

const DROP = /^Golf4_(bumper_F|bumper_R|wheel|exhaust|engine|engine_16|engine_R32|radiator|logo_gti|logo|trim_F|trim_R|trim_\w+_plast|body_trim_plast|windshield|doorglass_[LR]|sideglass_[LR]|tailgateglass|headlightglass_[LR]_ton|needle_\w+|fso)$/;
// parked parts and how far they are from their place (y): the bonnet's edge against the wings' inner edge (ten slices agree
// within 1 cm), the R32 bumper's top edge at the wing against the plain bumper's, the door strips against the rear quarter's
const MOVE = { Golf4_bumper_F_R32: env( 'BUMPER' ) ?? 0.675, Golf4_hood: env( 'HOOD' ) ?? - 1.552, Golf4_trim_Left: env( 'TRIM' ) ?? - 1.93, Golf4_trim_Right: env( 'TRIM' ) ?? - 1.93 };
// the hubs: track 1.513 / 1.494 m (R32), wheelbase 2.517 m; z read off the struts and the arches
const TR = 0.318, HUBS = [ [ 'FL', 0.735, env( 'ZF' ) ?? 1.245 ], [ 'FR', - 0.735, env( 'ZF' ) ?? 1.245 ], [ 'RL', 0.728, env( 'ZR' ) ?? - 1.272 ], [ 'RR', - 0.728, env( 'ZR' ) ?? - 1.272 ] ];

let wheel = null;
for ( const n of root.listNodes() ) {

	const name = n.getName();
	if ( name === 'Golf4_wheel_R32' ) { wheel = n; continue; }
	if ( DROP.test( name ) || name === 'Light' || name === 'Camera' ) { n.dispose(); continue; }
	if ( MOVE[ name ] !== undefined ) { const t = n.getTranslation(); n.setTranslation( [ t[ 0 ], t[ 1 ], t[ 2 ] + MOVE[ name ] ] ); } // the parts' parent is the Collada frame: z up, y towards the tail }

}

if ( ! wheel ) throw new Error( 'no R32 wheel in the file' );

// the exhaust shares the rims' material: its own steel ('chrome...' counts as skin in build-cars.mjs, or the two tailpipes
// were thinned into lumps)
{
	const steel = doc.createMaterial( 'chrome_exhaust' ).setBaseColorFactor( [ 0.3, 0.3, 0.31, 1 ] ).setMetallicFactor( 1 ).setRoughnessFactor( 0.35 );
	for ( const n of root.listNodes() ) if ( /^Golf4_exhaust_(R32|exit)$/.test( n.getName() ) ) n.traverse( q => { const m = q.getMesh(); if ( m ) for ( const p of m.listPrimitives() ) p.setMaterial( steel ); } );
}

// a tyre: the section turned round the axle (x), as wide as the rim in the file (its lip stood proud of a 225 section), shoulders rounded, bead at the rim
const tyreMat = doc.createMaterial( 'tire' ).setBaseColorFactor( [ 0.022, 0.022, 0.024, 1 ] ).setMetallicFactor( 0 ).setRoughnessFactor( 0.9 );
function tyreMesh() {

	const W = 0.124, R = TR, r = 0.232, sec = [];
	// half the section from the inner bead over the tread to the outer bead: [ x, radius ]
	const pts = [ [ - W * 0.86, r ], [ - W * 0.98, r + 0.018 ], [ - W, r + 0.045 ], [ - W * 0.97, R - 0.028 ], [ - W * 0.88, R - 0.01 ], [ - W * 0.7, R ], [ W * 0.7, R ], [ W * 0.88, R - 0.01 ], [ W * 0.97, R - 0.028 ], [ W, r + 0.045 ], [ W * 0.98, r + 0.018 ], [ W * 0.86, r ] ];
	const N = 64, pos = [], nor = [], idx = [];
	for ( let i = 0; i <= N; i ++ ) {

		const a = i / N * Math.PI * 2, c = Math.cos( a ), s = Math.sin( a );
		for ( let k = 0; k < pts.length; k ++ ) {

			const [ x, rr ] = pts[ k ], p0 = pts[ Math.max( 0, k - 1 ) ], p1 = pts[ Math.min( pts.length - 1, k + 1 ) ];
			// the section's normal: the tangent turned a quarter (outwards)
			let tx = p1[ 0 ] - p0[ 0 ], tr = p1[ 1 ] - p0[ 1 ]; const l = Math.hypot( tx, tr ) || 1; tx /= l; tr /= l;
			pos.push( x, rr * c, rr * s ); nor.push( - tr, tx * c, tx * s );

		}

	}

	const M = pts.length;
	for ( let i = 0; i < N; i ++ ) for ( let k = 0; k < M - 1; k ++ ) { const a = i * M + k, b = a + M; idx.push( a, b, a + 1, a + 1, b, b + 1 ); } // outward-facing winding (15 Dec 2026: it was inside out, the tyres drew as grey barrels)
	const buf = root.listBuffers()[ 0 ];
	const prim = doc.createPrimitive().setMaterial( tyreMat )
		.setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( pos ) ).setBuffer( buf ) )
		.setAttribute( 'NORMAL', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( nor ) ).setBuffer( buf ) )
		.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( idx ) ).setBuffer( buf ) );
	return doc.createMesh( 'tyre' ).addPrimitive( prim );

}

// the rim's children as they are, under a node per corner. The rim in the file is a left-hand wheel (its spokes and hub face
// +x, the car's left; the barrel runs to -x): right-hand wheels are turned half round the upright axis.
const tm = tyreMesh(), parent = wheel.getParentNode();
const copy = ( n, to ) => { const c = doc.createNode( n.getName() ).setTranslation( n.getTranslation() ).setRotation( n.getRotation() ).setScale( n.getScale() ).setMesh( n.getMesh() ); to.addChild( c ); for ( const k of n.listChildren() ) copy( k, c ); };
for ( const [ id, x, z ] of HUBS ) {

	const g = doc.createNode( 'golfwheel_' + id ).setTranslation( [ x, - z, TR ] ); // Collada frame
	if ( x < 0 ) g.setRotation( [ 0, 0, 1, 0 ] );
	const rim = doc.createNode( 'rim' ); g.addChild( rim ); copy( wheel, rim );
	g.addChild( doc.createNode( 'tyre_' + id ).setMesh( tm ) );
	parent.addChild( g );

}

wheel.dispose();

// with the radiator gone the sky showed through the bumper's honeycomb grilles: a black sheet behind them (Collada frame)
{
	const m = doc.createMaterial( 'grilleback' ).setBaseColorFactor( [ 0.012, 0.012, 0.014, 1 ] ).setMetallicFactor( 0 ).setRoughnessFactor( 1 ).setDoubleSided( true );
	const x = 0.74, y = - 1.7, z0 = 0.1, z1 = 0.7, buf = root.listBuffers()[ 0 ];
	const prim = doc.createPrimitive().setMaterial( m )
		.setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( [ - x, y, z0, x, y, z0, x, y, z1, - x, y, z1 ] ) ).setBuffer( buf ) )
		.setAttribute( 'NORMAL', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( [ 0, - 1, 0, 0, - 1, 0, 0, - 1, 0, 0, - 1, 0 ] ) ).setBuffer( buf ) )
		.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( [ 0, 1, 2, 0, 2, 3 ] ) ).setBuffer( buf ) );
	parent.addChild( doc.createNode( 'grilleback' ).setMesh( doc.createMesh( 'grilleback' ).addPrimitive( prim ) ) );
}
await doc.transform( prune() );
let tris = 0; for ( const m of root.listMeshes() ) for ( const p of m.listPrimitives() ) tris += ( p.getIndices() || p.getAttribute( 'POSITION' ) ).getCount() / 3;
await io.write( out, doc );
console.log( 'wrote', out, 'nodes', root.listNodes().length, 'triangles (meshes, before instancing)', Math.round( tris ) );
