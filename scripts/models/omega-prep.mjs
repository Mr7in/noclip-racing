// "Opel Omega A 1986-1998" by szymonpasterczyk734 (Sketchfab, CC BY 4.0) is a kit: the plain car, the Lotus Omega's bumpers, arches
// and skirts, a rally car's cage and a taxi's roof lights lie over each other in one file, with a single front wheel.
// This puts the Omega 3000 together (Martin, 20 Dec 2026: the car that Keila's ten tokens open):
//   - out: every Lotus part, the rally parts, roof lights and roof rack, the engines, needles and steering wheels (cockpit.js has its own)
//   - the one wheel (front right) is put on all four hubs, the left ones turned round; tyre material 'tire'
//   - every material came plain white: named colours here, the paint is 'carpaint'
// Usage: node omega-prep.mjs raw/tr-omega.glb raw/tr-omega-prep.glb
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS );
const [ , , src, out ] = process.argv;
const doc = await io.read( src ), root = doc.getRoot(), scene = root.listScenes()[ 0 ];
// parts told by material and triangle count (the node names repeat)
const DROP = new Set( [ 'Omegamaincolor:911', 'Suspension.001:330', 'Omegamaincolor:1011', 'Suspension.001:325', 'Omegagrillemat:72', 'Omegamaincolor:201', 'Omegagrillemat:20',
	'Suspension.001:82', 'Suspension.001:71', 'Suspension.001:72', 'Omegamaincolor:44', 'Suspension.001:54', 'Omegamaincolor:152', 'Suspension.001:59', 'Omegamaincolor:127',
	'Suspension.001:66', 'Omegamaincolor:176', 'Omegadash:318', 'Suspension.001:28b', 'Omegamaincolor:880', 'Omegamaincolor:860', 'Omegamaincolor:192', 'Omegamaincolor:308',
	'Omegadash:236', 'Suspension.001:210b', 'Suspension.001:448', 'Opel_chrome:26b', 'Omegaplastic:3636', 'Omegaplastic:3980', 'Opellogo:22', 'Suspension.001:7997', 'Suspension.001:1512', 'Suspension.001:3326', 'Suspension.001:294', 'Omegadash:344', 'Opel_chrome:1019', 'Opelomega_lettering:2' ] );
const DROPMAT = /^(rallyparts|rollcage_|oilcooler|Omegaeng|Omegamigalka|Omegared|material_0|glass_invisible|Opelomega_engine|chassis\.0)/;
const COL = { // base colour, metal, rough
	Omegamaincolor: [ 'carpaint', [ 0.02, 0.022, 0.028, 1 ], 0.3, 0.28 ], 'Suspension.001': [ 'black', [ 0.02, 0.02, 0.022, 1 ], 0, 0.62 ], Opel_chrome: [ 'chrome', [ 0.78, 0.79, 0.8, 1 ], 1, 0.14 ],
	Omegadash: [ 'interior', [ 0.05, 0.05, 0.055, 1 ], 0, 0.85 ], Omegadash2: [ 'interior2', [ 0.03, 0.03, 0.033, 1 ], 0, 0.8 ], Opelomega_interior: [ 'interior', [ 0.05, 0.05, 0.055, 1 ], 0, 0.85 ], Omegaplastic: [ 'black', [ 0.02, 0.02, 0.022, 1 ], 0, 0.62 ],
	Omegawood: [ 'wood', [ 0.09, 0.035, 0.014, 1 ], 0, 0.4 ], Opelomega: [ 'under', [ 0.05, 0.05, 0.055, 1 ], 0, 0.8 ], Opelomega_glass: [ 'glass', [ 0.04, 0.05, 0.05, 0.42 ], 0, 0.1 ], Opelomegalightglass: [ 'lampglass', [ 0.75, 0.77, 0.8, 0.16 ], 0, 0.06 ],
	Opelomegaheadlight: [ 'headlight', [ 0.86, 0.88, 0.9, 1 ], 0.4, 0.2 ], Opelomegareverslight: [ 'reverse', [ 0.85, 0.85, 0.86, 1 ], 0.1, 0.25 ], Opelomegataillight: [ 'redlamp', [ 0.42, 0.012, 0.015, 1 ], 0, 0.2 ], Opelomegataillight2: [ 'redlamp', [ 0.42, 0.012, 0.015, 1 ], 0, 0.2 ],
	Opelomegasignallightl: [ 'amber', [ 0.8, 0.26, 0.015, 1 ], 0, 0.2 ], Opelomegasignallightr: [ 'amber', [ 0.8, 0.26, 0.015, 1 ], 0, 0.2 ], Opellogo: [ 'badge', [ 0.6, 0.61, 0.63, 1 ], 1, 0.25 ], Opelomega_lettering: [ 'badge', [ 0.6, 0.61, 0.63, 1 ], 1, 0.25 ], Omegapainel: [ 'interior2', [ 0.03, 0.03, 0.033, 1 ], 0, 0.8 ],
	Omegagrillemat: [ 'black', [ 0.02, 0.02, 0.022, 1 ], 0, 0.62 ],
	'wheel.0': [ 'rim', [ 0.6, 0.61, 0.63, 1 ], 0.9, 0.32 ], 'wheel.1': [ 'rim', [ 0.6, 0.61, 0.63, 1 ], 0.9, 0.32 ], 'wheel.2': [ 'tire', [ 0.022, 0.022, 0.024, 1 ], 0, 0.9 ] };
function cut( n, f ) { // drops the triangles whose middle (world) f() takes

	const W = n.getWorldMatrix(), p = n.getMesh().listPrimitives()[ 0 ], P = p.getAttribute( 'POSITION' ), I = p.getIndices(), a = I.getArray(), keep = [], e = [];
	for ( let t = 0; t + 2 < a.length; t += 3 ) { const c = [ 0, 0, 0 ]; for ( let j = 0; j < 3; j ++ ) { P.getElement( a[ t + j ], e ); for ( let r = 0; r < 3; r ++ ) c[ r ] += ( W[ r ] * e[ 0 ] + W[ 4 + r ] * e[ 1 ] + W[ 8 + r ] * e[ 2 ] + W[ 12 + r ] ) / 3; } if ( ! f( c ) ) keep.push( a[ t ], a[ t + 1 ], a[ t + 2 ] ); }
	p.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( keep ) ).setBuffer( root.listBuffers()[ 0 ] ) );
	console.log( 'cut', n.getName(), a.length / 3, '->', keep.length / 3 );

}
const mats = new Map(), wheel = [], seen = [];
for ( const n of root.listNodes() ) {

	const m = n.getMesh(); if ( ! m ) continue;
	const p = m.listPrimitives()[ 0 ], mn = p.getMaterial()?.getName() || '', tr = Math.floor( ( p.getIndices()?.getCount() || 0 ) / 3 ), b = getBounds( n ), key = mn + ':' + tr;
	const roof = b.min[ 1 ] > 1.25, low = b.max[ 2 ] < - 2; // the same counts occur twice: roof things, the tailpipe
	if ( DROPMAT.test( mn ) || ( process.env.NODROP ? false : DROP.has( key ) ) || DROP.has( key + 'b' ) && ( roof || low ) ) { n.dispose(); continue; }
	const c = COL[ mn ];
	if ( ! c ) { seen.push( mn ); continue; }
	if ( ! mats.has( c[ 0 ] ) ) { const q = doc.createMaterial( c[ 0 ] ).setBaseColorFactor( c[ 1 ] ).setMetallicFactor( c[ 2 ] ).setRoughnessFactor( c[ 3 ] ); if ( c[ 1 ][ 3 ] < 1 ) q.setAlphaMode( 'BLEND' ); mats.set( c[ 0 ], q ); }
	for ( const q of m.listPrimitives() ) q.setMaterial( mats.get( c[ 0 ] ) );
	// badges of another trim: the boot's "2.0i" beside OMEGA, the front wings' CD above the side strip
	if ( key === 'Opel_chrome:2112' ) cut( n, v => v[ 0 ] > 0.322 && v[ 0 ] < 0.405 );
	if ( key === 'Opel_chrome:81' || key === 'Suspension.001:212' || key === 'Suspension.001:210' ) cut( n, v => v[ 1 ] > 0.605 );
	if ( /^wheel\./.test( mn ) ) wheel.push( n );

}
if ( seen.length ) console.log( 'no colour for', [ ...new Set( seen ) ] );
// the wheel as it lies: hub at ( -0.735, 0.325, 1.29 ), its face to -x (the car's right)
const HUB = [ - 0.735, 0.325, 1.29 ], ZR = + ( process.env.ZR ?? - 1.425 );
const holder = ( x, z, left ) => { const h = doc.createNode( 'hub' ).setTranslation( [ x, HUB[ 1 ], z ] ); if ( left ) h.setRotation( [ 0, 1, 0, 0 ] ); scene.addChild( h ); return h; };
for ( const [ x, z ] of [ [ 0.735, HUB[ 2 ] ], [ 0.742, ZR ], [ - 0.742, ZR ] ] ) for ( const w of wheel ) {

	const W = w.getWorldMatrix().slice(); W[ 12 ] -= HUB[ 0 ]; W[ 13 ] -= HUB[ 1 ]; W[ 14 ] -= HUB[ 2 ];
	holder( x, z, x > 0 ).addChild( doc.createNode( 'wheelcopy' ).setMatrix( W ).setMesh( w.getMesh() ) );

}
await doc.transform( prune() );
await io.write( out, doc );
console.log( 'written', out );
