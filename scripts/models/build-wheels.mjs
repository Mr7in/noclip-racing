// Turns the Sketchfab wheels of the tuning shop into one game file, public/models/wheels.glb, and src/wheels-data.json.
//   - one node "w_<id>" per wheel, all transforms baked, the axle along X, the outer face towards +X, centred on the axle
//   - a rim (most of them) is scaled so its lip has radius 1: the game makes the tyre round it (car.js `tunedWheel`)
//   - a whole wheel (`whole`: the tyre is the point, or rim and tyre share one picture) is scaled so the tread has radius 1
//   - simplified to a few thousand triangles, 512 px webp pictures, meshopt compression
// Raw files: Martin's Downloads\tallinn-racing-cars\wheel-*.glb (Sketchfab MCP) -> scripts/models/raw/wheels/.
// Usage: node build-wheels.mjs [raw dir]   (WHEELS=id,id builds only those into out/wheels-<id>.glb for a look)
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, join, textureCompress, meshopt, transformMesh, copyToDocument } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } );
const RAW = process.argv[ 2 ] || 'raw/wheels';

// name: what the game calls it (Martin, 19 Dec 2026: own racing names in English, close to the originals, no brand names).
// by / model: the Sketchfab author and model for CREDITS.md (all CC BY 4.0). keep( node name, material name ): the parts
// that are the wheel (stands, logos, brakes and the tyre of a rim go). paint: the materials that take the garage's rim colour. axis: the axle in the file. flip: the face looks the
// other way than the guess (see `face`). mat: material fixes by name.
export const WHEELS = [
	{ id: 'apex', paint: ['Spoon'], name: 'Apex SW8', src: 'wheel-spoon-sw388.glb', by: 'TinoD2', model: 'Spoon SW388 (Low&High Poly)', axis: 'z', keep: n => /LowPolySpoon/.test( n ), tex: { Spoon: { flat: [ 0.012, 0.012, 0.014 ] } } },
	{ id: 'infinity', paint: ['Mugen'], name: 'Infinity M7', src: 'wheel-mugen-m7.glb', by: 'TinoD2', model: 'Mugen M7 Tuner Car Wheel', axis: 'z', keep: ( n, m ) => /Mugen|Nuts/.test( m ), tex: { Mugen: { flat: [ 0.48, 0.49, 0.5 ], nonormal: true } } },
	{ id: 'werk', paint: ['Material.001'], name: 'Werk Master L1', src: 'wheel-meister-l1.glb', by: 'mirz1911', model: 'Meister L1 3P', axis: 'x', tris: 11000, keep: ( n, m ) => m !== 'tampo', tex: { material: { flat: [ 0.55, 0.56, 0.57 ] } } },
	{ id: 'comet', paint: ['Material.001'], name: 'Comet FF', src: 'wheel-kyusha-meteor.glb', by: 'jonver87', model: 'Kyusha Shoes Meteor FF', axis: 'z', keep: ( n, m ) => m !== 'Material.006' },
	{ id: 'rotary', name: 'Rotary Seven', src: 'wheel-rx7.glb', by: 'namandeep444', model: 'MAZDA_RX7_ Wheel', axis: 'x', keep: n => /TIRE_RIM/.test( n ) },
	{ id: 'mesh', paint: ['SeconadryColor'], name: 'Mesh RS', src: 'wheel-bbs-rs16.glb', by: 'TinoD2', model: 'BBS RS16 Tuner Car Wheel', axis: 'x', keep: ( n, m ) => /^(Textures|SeconadryColor|MainColor)$/.test( m ), tex: { Textures: { flat: [ 0.015, 0.015, 0.017 ] } } },
	{ id: 'basket', paint: ['Wheel'], name: 'Basket Sport', src: 'wheel-bbs-basket.glb', by: 'Serjogasan', model: 'BBS Wheel', axis: 'x', keep: ( n, m ) => m !== 'Black.Tire' },
	{ id: 'rotor', paint: ['Material.004'], name: 'Rotor USF', src: 'wheel-rotiform-usf.glb', by: 'jonver87', model: 'Rotiform USF', axis: 'z', tris: 11000, keep: () => true, tex: { 'Material.001': { flat: [ 0.012, 0.012, 0.014 ] } } },
	{ id: 'tourer', paint: ['Material'], name: 'Grand Tourer V', src: 'wheel-aston.glb', by: 'kryoxshade', model: 'Aston Martin Tyre', axis: 'z', keep: ( n, m ) => m !== 'material_0' },
	{ id: 'dish', name: 'Deep Dish 13', src: 'wheel-stance-r13.glb', by: 'terllok', model: 'Stance Wheel R13x10"', axis: 'z', whole: true, keep: () => true },
	{ id: 'tuner', name: 'Street Tuner', src: 'wheel-tuner.glb', by: 'TinoD2', model: 'Tuner Wheel', axis: 'x', keep: ( n, m ) => m === 'WheelBase1' },
	// (the "Yokohama Drifted Tire" Martin's list had here is a tyre alone, no rim, with the maker's name round it; a drift
	// classic from the same search took its place)
	{ id: 'sideways', paint: ['Main_color'], name: 'Sideways D1', src: 'wheel-emotion-kai.glb', by: 'gordeykomark', model: 'Racing Wheel - Work Emotion CR-KAI', axis: 'x', keep: ( n, m ) => ! /Tire/.test( m ) },
	{ id: 'pony', name: 'Pony 64', src: 'wheel-mustang64.glb', by: 'KrStolorz', model: '1964 Ford Mustang Wheel', axis: 'x', whole: true, keep: () => true },
	{ id: 'oval', name: 'Oval Aero', src: 'wheel-hoosier-aero.glb', by: 'grantdyer30', model: 'Hoosier Tire on Aero Wheel', axis: 'z', whole: true, tris: 10000, keep: ( n, m ) => /Barrel|Tire/.test( m ),
		// the tyre maker's name twice on the sidewall: painted over from the rubber round it
		tex: { Tire: { plain: true, ops: [ { box: [ 0.53, 0.14, 0.64, 0.39 ], light: 88 }, { box: [ 0.72, 0.3, 0.84, 0.55 ], light: 88 } ] } } },
	{ id: 'stud', name: 'Ice Stud', src: 'wheel-studded.glb', by: 'romullus', model: 'Studded Tyre [derivative]', axis: 'z', whole: true, keep: () => true },
	{ id: 'trail', paint: ['Material_236591'], name: 'Trail Six', src: 'wheel-hilux.glb', by: 'Asadawut.Kaewma', model: 'Wheel For Toyota Hilux Revo 2015 (SR5)', axis: 'x', keep: ( n, m ) => /chrome|Material_236591/.test( m ) && ! /rim_027/.test( n ),
		// the car maker's emblem on the centre cap (its chrome badge, rim_027, is dropped above)
		tex: { Material_236591: { nonormal: true, ops: [ { box: [ 0.722, 0.212, 0.796, 0.29 ], all: 1 } ] } } },
];
// The daily streak's wheels (26 Dec 2026, Martin: new ones off Sketchfab, not parts the game already gives): a file of their own,
// public/models/wheels2.glb, so the first one does not grow and need not be built again. SET=2 node build-wheels.mjs, then
// out/wheels2.glb to public/models and out/wheels2-data.json's entries (`f: 2`) to the end of src/wheels-data.json.
// studs: [ radius, how many, how far out ] in lip radii: the split rim's bolt ring as plain hexagons (the files' own are 24..40 000 triangles)
const DARK = [ 0.012, 0.012, 0.014 ];
export const STREAK_WHEELS = [
	{ id: 'vault', paint: [ 'wheel.002' ], name: 'Vault Disc', src: 'wheel-vce.glb', by: 'jonver87', model: 'Rotiform VCE', axis: 'z', keep: () => true, tex: { material: { flat: DARK } } },
	{ id: 'tenner', paint: [ 'Material.001' ], name: 'Split Ten', src: 'wheel-zmo.glb', by: 'jonver87', model: 'Rotiform ZMO', axis: 'z', studs: [ 0.733, 20, 0.0 ], keep: ( n, m ) => ! /^(Material\.002|bolts)$/.test( m ), tex: { 'Material.005': { flat: DARK } } },
	{ id: 'bronze', paint: [ 'Material.002' ], name: 'Rally Bronze', src: 'wheel-rpt1.glb', by: 'jonver87', model: 'Enkei RPT1', axis: 'z', tris: 11000, keep: n => ! /Object_4/.test( n ) },
	{ id: 'cyclone', paint: [ 'Material.003' ], name: 'Cyclone', src: 'wheel-sea.glb', by: 'jonver87', model: 'Rotiform SEA', axis: 'z', studs: [ 0.72, 30, 0 ], keep: ( n, m ) => m !== 'Material.002', tex: { 'Material.008': { flat: DARK } } },
	{ id: 'sixer', paint: [ 'Material' ], name: 'Six Shooter', src: 'wheel-six.glb', by: 'jonver87', model: 'Rotiform SIX', axis: 'z', studs: [ 0.735, 30, 0 ], keep: ( n, m ) => m !== 'bolts', tex: { 'Material.001': { flat: DARK } } },
	{ id: 'retrofan', paint: [ 'Material.001' ], name: 'Retro Fan', src: 'wheel-bm1.glb', by: 'jonver87', model: 'Rotiform BM1', axis: 'z', studs: [ 0.755, 30, 0 ], keep: ( n, m ) => m !== 'Material.006', tex: { 'Material.002': { flat: DARK } } },
	{ id: 'monolith', paint: [ 'wheel' ], name: 'Monolith', src: 'wheel-ema.glb', by: 'jonver87', model: 'Rotiform EMA', axis: 'z', keep: ( n, m ) => m !== 'Material_001', tex: { Material: { flat: DARK } } },
	{ id: 'goldlace', paint: [ 'Material.003' ], name: 'Gold Lace', src: 'wheel-lhr.glb', by: 'jonver87', model: 'Rotiform LHR', axis: 'z', flip: 1, push: [ /^(Material\.003|Material\.005|cap_logo)$/, 0.36 ], tris: 14000, studs: [ 0.735, 30, 0 ], keep: ( n, m ) => m !== 'Material.004', tex: { cap_logo: { flat: DARK } } },
	{ id: 'goldstar', paint: [ 'Material' ], name: 'Gold Star', src: 'wheel-w5s.glb', by: 'st.angelo', model: 'Work Zistance W5S', axis: 'z', tris: 12000, studs: [ 0.84, 40, 0 ], keep: n => ! /^Circle\.0(0[4-9]|[123]\d|4[0-3])_/.test( n ), tex: { 'Material.002': { flat: DARK }, Material: { flat: [ 0.62, 0.41, 0.09 ], nonormal: true, plainmr: 0.26 } } },
	{ id: 'blade', name: 'Red Blade', src: 'wheel-turbine.glb', by: 'Smokahontas', model: 'Smokehaus Racing - Turbine M2 Alloy Wheel', axis: 'z', tris: 14000, keep: ( n, m ) => m === 'Rim_M' },
];
const SET2 = process.env.SET === '2', NAME = SET2 ? 'wheels2' : 'wheels';
// per wheel overrides to try something on the check sheet (scripts/icons/wheels.py), e.g. FIX='{"apex":{"flip":1}}'
const FIX = JSON.parse( process.env.FIX || '{}' );

const only = process.env.WHEELS ? process.env.WHEELS.split( ',' ) : null;
const out = new Document(); out.createBuffer();
const scene = out.createScene( 'wheels' );
const data = {};
mkdirSync( 'out', { recursive: true } );

for ( const W of SET2 ? STREAK_WHEELS : WHEELS ) {

	if ( only && ! only.includes( W.id ) ) continue;
	Object.assign( W, FIX[ W.id ] || {} );
	const doc = await io.read( `${RAW}/${W.src}` ), root = doc.getRoot(), sc = root.listScenes()[ 0 ];

	// ---- the parts that are the wheel, baked into the file's world frame ----
	const parts = [];
	for ( const n of root.listNodes() ) {

		const mesh = n.getMesh(); if ( ! mesh ) continue;
		const world = n.getWorldMatrix();
		const m = mesh.clone();
		for ( const p of m.listPrimitives() ) { const mt = p.getMaterial(); if ( p.getMode() !== 4 || ! W.keep( n.getName(), mt ? mt.getName() : '' ) ) m.removePrimitive( p ); }
		if ( ! m.listPrimitives().length ) continue;
		for ( const p of m.listPrimitives() ) { for ( const s of p.listSemantics() ) p.setAttribute( s, p.getAttribute( s ).clone() ); if ( p.getIndices() ) p.setIndices( p.getIndices().clone() ); }
		transformMesh( m, world );
		if ( det( world ) < 0 ) turn( m ); // a mirrored node: its triangles face inwards after the bake
		parts.push( m );

	}

	for ( const n of root.listNodes() ) n.dispose();
	if ( ! parts.length ) throw new Error( W.id + ': nothing kept' );

	// ---- the axle: centre, radius, which way the face looks ----
	const ai = 'xyz'.indexOf( W.axis ), ui = ( ai + 1 ) % 3, vi = ( ai + 2 ) % 3;
	const lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
	const each = f => { for ( const m of parts ) for ( const p of m.listPrimitives() ) { const P = p.getAttribute( 'POSITION' ), v = [ 0, 0, 0 ]; for ( let i = 0; i < P.getCount(); i ++ ) f( P.getElement( i, v ) ); } };
	each( v => { for ( let k = 0; k < 3; k ++ ) { lo[ k ] = Math.min( lo[ k ], v[ k ] ); hi[ k ] = Math.max( hi[ k ], v[ k ] ); } } );
	const c = lo.map( ( v, k ) => ( v + hi[ k ] ) / 2 );
	let R = 0; each( v => { R = Math.max( R, Math.hypot( v[ ui ] - c[ ui ], v[ vi ] - c[ vi ] ) ); } );
	// the face: spokes and hub (everything inside 55 % of the radius) sit towards the outside of the wheel
	let sa = 0, sn = 0; each( v => { if ( Math.hypot( v[ ui ] - c[ ui ], v[ vi ] - c[ vi ] ) < R * 0.55 ) { sa += v[ ai ] - c[ ai ]; sn ++; } } );
	let face = sa / Math.max( 1, sn ) >= 0 ? 1 : - 1;
	if ( W.flip ) face = - face;
	// along the axle the wheel is its barrel: a knock-off spinner or a long hub must not shift it or widen it
	let a0 = Infinity, a1 = - Infinity; each( v => { if ( Math.hypot( v[ ui ] - c[ ui ], v[ vi ] - c[ vi ] ) > R * 0.8 ) { a0 = Math.min( a0, v[ ai ] ); a1 = Math.max( a1, v[ ai ] ); } } );
	c[ ai ] = ( a0 + a1 ) / 2;
	const wid = ( a1 - a0 ) / R;

	// ---- into the game's frame: axle along X, face to +X, radius 1 ----
	const s = 1 / R, e = [ 0, 0, 0 ]; e[ ai ] = face;
	// rows of the rotation: new x = face * axis; new y, new z = the other two axes, kept right-handed
	const ey = [ 0, 0, 0 ], ez = [ 0, 0, 0 ]; ey[ ui ] = 1; ez[ vi ] = face;
	const rows = [ e, ey, ez ];
	const M = new Array( 16 ).fill( 0 ); // column-major
	for ( let r = 0; r < 3; r ++ ) { for ( let k = 0; k < 3; k ++ ) M[ k * 4 + r ] = rows[ r ][ k ] * s; M[ 12 + r ] = - s * ( rows[ r ][ 0 ] * c[ 0 ] + rows[ r ][ 1 ] * c[ 1 ] + rows[ r ][ 2 ] * c[ 2 ] ); }
	M[ 15 ] = 1;
	if ( det( M ) < 0 ) throw new Error( 'left-handed frame' );
	for ( const m of parts ) { transformMesh( m, M ); sc.addChild( doc.createNode( m.getName() || 'part' ).setMesh( m ) ); }

	// push: [ materials, how far ] in lip radii: a face that lies so deep that the game's brake disc would stand in front of it comes out
	if ( W.push ) for ( const m of parts ) for ( const p of m.listPrimitives() ) if ( W.push[ 0 ].test( p.getMaterial().getName() ) ) { const P = p.getAttribute( 'POSITION' ), v = [ 0, 0, 0 ]; for ( let i = 0; i < P.getCount(); i ++ ) { P.getElement( i, v ); v[ 0 ] += W.push[ 1 ]; P.setElement( i, v ); } }
	if ( W.studs ) {

		// where the bolts of the file sit is read off the face: the farthest point outwards near that radius
		const [ sr, sn2, off ] = W.studs, pos = [], idx = []; let fx = - 9;
		for ( const m of parts ) for ( const p of m.listPrimitives() ) { const P = p.getAttribute( 'POSITION' ), v = [ 0, 0, 0 ]; for ( let i = 0; i < P.getCount(); i ++ ) { P.getElement( i, v ); if ( Math.abs( Math.hypot( v[ 1 ], v[ 2 ] ) - sr ) < 0.02 ) fx = Math.max( fx, v[ 0 ] ); } }
		for ( let k = 0; k < sn2; k ++ ) { const a = k / sn2 * 2 * Math.PI, cy = Math.cos( a ) * sr, cz = Math.sin( a ) * sr, b = pos.length / 3; for ( const x of [ fx - 0.01, fx + 0.022 + off ] ) for ( let j = 0; j < 6; j ++ ) pos.push( x, cy + 0.014 * Math.cos( j * Math.PI / 3 ), cz + 0.014 * Math.sin( j * Math.PI / 3 ) ); for ( let j = 0; j < 6; j ++ ) { const q = ( j + 1 ) % 6; idx.push( b + j, b + q, b + 6 + q, b + j, b + 6 + q, b + 6 + j ); } for ( let j = 1; j < 5; j ++ ) idx.push( b + 6, b + 6 + j, b + 7 + j ); }
		const flat = new Float32Array( idx.length * 3 ), nor = new Float32Array( idx.length * 3 );
		for ( let t = 0; t < idx.length; t += 3 ) { const q = [ 0, 1, 2 ].map( i => pos.slice( idx[ t + i ] * 3, idx[ t + i ] * 3 + 3 ) ), u = q[ 1 ].map( ( v, i ) => v - q[ 0 ][ i ] ), w = q[ 2 ].map( ( v, i ) => v - q[ 0 ][ i ] ), n = [ u[ 1 ] * w[ 2 ] - u[ 2 ] * w[ 1 ], u[ 2 ] * w[ 0 ] - u[ 0 ] * w[ 2 ], u[ 0 ] * w[ 1 ] - u[ 1 ] * w[ 0 ] ], l = Math.hypot( ...n ) || 1; q.forEach( ( v, i ) => { flat.set( v, ( t + i ) * 3 ); nor.set( n.map( x => x / l ), ( t + i ) * 3 ); } ); }
		const bf = root.listBuffers()[ 0 ], ac = A => doc.createAccessor().setType( 'VEC3' ).setArray( A ).setBuffer( bf );
		sc.addChild( doc.createNode( 'studs' ).setMesh( doc.createMesh( 'studs' ).addPrimitive( doc.createPrimitive().setAttribute( 'POSITION', ac( flat ) ).setAttribute( 'NORMAL', ac( nor ) ).setMaterial( doc.createMaterial( 'studs' ).setMetallicFactor( 1 ).setRoughnessFactor( 0.25 ).setBaseColorFactor( [ 0.8, 0.8, 0.82, 1 ] ) ) ) ) );

	}

	// ---- materials ----
	for ( const m of root.listMaterials() ) {

		// a mirror-smooth metal (roughness 0) is black wherever it reflects the dark arch: real alloys are satin
		if ( m.getMetallicFactor() > 0.5 && ! m.getMetallicRoughnessTexture() ) m.setRoughnessFactor( Math.max( 0.24, m.getRoughnessFactor() ) );
		if ( W.mat && W.mat[ m.getName() ] ) W.mat[ m.getName() ]( m );

	}

	// ---- pictures: brand names go (Martin's rule since 7 Dec: no maker's marks), see `tex` ----
	for ( const m of root.listMaterials() ) {

		const T = W.tex && W.tex[ m.getName() ]; if ( ! T ) continue;
		if ( T.flat ) { m.setBaseColorTexture( null ); m.setBaseColorFactor( [ ...T.flat, 1 ] ); }
		if ( T.plainmr ) { m.setMetallicRoughnessTexture( null ); m.setOcclusionTexture( null ); m.setMetallicFactor( 1 ); m.setRoughnessFactor( T.plainmr ); }
		if ( T.nonormal ) m.setNormalTexture( null );
		if ( T.plain ) { m.setNormalTexture( null ); m.setMetallicRoughnessTexture( null ); m.setOcclusionTexture( null ); m.setMetallicFactor( 0 ); m.setRoughnessFactor( 0.86 ); }
		if ( T.ops ) { const t = m.getBaseColorTexture(); t.setImage( await retouch( Buffer.from( t.getImage() ), T.ops ) ).setMimeType( 'image/png' ); }

	}

	// ---- thin it ----
	const count = () => root.listMeshes().reduce( ( a, m ) => a + m.listPrimitives().reduce( ( b, p ) => b + ( p.getIndices() ? p.getIndices().getCount() : p.getAttribute( 'POSITION' ).getCount() ) / 3, 0 ), 0 );
	// one mesh per material: a wheel is drawn four times on a car, every part of it is a draw call
	await doc.transform( prune(), dedup(), join( { keepNamed: false } ), weld() );
	const t0 = count(), want = W.tris || 9000;
	if ( t0 > want ) await doc.transform( simplify( { simplifier: MeshoptSimplifier, ratio: want / t0, error: 0.02, lockBorder: true } ) );
	await doc.transform( prune(), textureCompress( { encoder: sharp, targetFormat: 'webp', resize: [ 512, 512 ], quality: 76 } ) );
	const t1 = count();

	// ---- into the one file ----
	const map = copyToDocument( out, doc, [ ...root.listMeshes() ] );
	const g = out.createNode( 'w_' + W.id );
	for ( const m of root.listMeshes() ) g.addChild( out.createNode( 'p' ).setMesh( map.get( m ) ) );
	// one name space: two wheels' "Material.001" must not be taken for one
	for ( const m of root.listMaterials() ) { const o = map.get( m ); if ( o ) o.setName( W.id + ':' + m.getName() ); }
	scene.addChild( g );
	data[ W.id ] = { name: W.name, w: + wid.toFixed( 3 ), ...( W.whole ? { whole: 1 } : {} ), ...( W.paint ? { paint: W.paint } : {} ), ...( SET2 ? { f: 2 } : {} ) };
	console.log( W.id.padEnd( 9 ), W.axis, 'face', face > 0 ? '+' : '-', 'R', R.toPrecision( 4 ), 'w/R', wid.toFixed( 2 ), 'tris', t0, '->', t1, 'mats', root.listMaterials().map( m => m.getName() ).join( ', ' ) );
	if ( only ) { const one = new Document(); one.createBuffer(); const m2 = copyToDocument( one, out, [ g ] ); one.createScene().addChild( m2.get( g ) ); await io.write( `out/wheels-${W.id}.glb`, one ); }

}

if ( ! only ) {

	// every buffer view into the one buffer copyToDocument made beside ours
	const buf = out.getRoot().listBuffers()[ 0 ];
	for ( const a of out.getRoot().listAccessors() ) a.setBuffer( buf );
	for ( const b of out.getRoot().listBuffers().slice( 1 ) ) b.dispose();
	await out.transform( prune(), meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
	await io.write( `out/${NAME}.glb`, out );
	writeFileSync( `out/${NAME}-data.json`, JSON.stringify( data, null, '\t' ) + '\n' );
	console.log( `out/${NAME}.glb, out/${NAME}-data.json` );

}

// paints brand marks out of a picture. ops: { fill: box, rgb } a flat colour; { box, light: n } every pixel brighter than n
// in the box (and 3 px round it), { box, all } the ellipse in the box: filled in from the pixels round them, ring by ring
async function retouch( buf, ops ) {

	const { data, info } = await sharp( buf ).ensureAlpha().raw().toBuffer( { resolveWithObject: true } ), w = info.width, h = info.height;
	for ( const op of ops ) {

		const b = op.fill || op.box, x0 = Math.floor( b[ 0 ] * w ), y0 = Math.floor( b[ 1 ] * h ), x1 = Math.min( w, Math.ceil( b[ 2 ] * w ) ), y1 = Math.min( h, Math.ceil( b[ 3 ] * h ) );
		if ( op.fill ) { for ( let y = y0; y < y1; y ++ ) for ( let x = x0; x < x1; x ++ ) { const i = ( y * w + x ) * 4; data[ i ] = op.rgb[ 0 ]; data[ i + 1 ] = op.rgb[ 1 ]; data[ i + 2 ] = op.rgb[ 2 ]; } continue; }
		let mask = new Uint8Array( w * h );
		const cx = ( x0 + x1 ) / 2, cy = ( y0 + y1 ) / 2, rx = ( x1 - x0 ) / 2, ry = ( y1 - y0 ) / 2;
		for ( let y = y0; y < y1; y ++ ) for ( let x = x0; x < x1; x ++ ) {

			const i = ( y * w + x ) * 4, lum = data[ i ] * 0.3 + data[ i + 1 ] * 0.5 + data[ i + 2 ] * 0.2;
			if ( op.all ? ( ( x - cx ) / rx ) ** 2 + ( ( y - cy ) / ry ) ** 2 <= 1 : lum > op.light ) mask[ y * w + x ] = 1;

		}
		if ( ! op.all ) for ( let k = 0; k < 3; k ++ ) { const m2 = mask.slice(); for ( let y = 1; y < h - 1; y ++ ) for ( let x = 1; x < w - 1; x ++ ) if ( mask[ y * w + x - 1 ] || mask[ y * w + x + 1 ] || mask[ y * w + x - w ] || mask[ y * w + x + w ] ) m2[ y * w + x ] = 1; mask = m2; }
		for ( let left = 1, pass = 0; left && pass < 400; pass ++ ) {

			left = 0; const done = [];
			for ( let y = 1; y < h - 1; y ++ ) for ( let x = 1; x < w - 1; x ++ ) {

				const p = y * w + x; if ( ! mask[ p ] ) continue;
				let n = 0, r = 0, g = 0, bl = 0;
				for ( const q of [ p - 1, p + 1, p - w, p + w, p - w - 1, p - w + 1, p + w - 1, p + w + 1 ] ) if ( ! mask[ q ] ) { n ++; r += data[ q * 4 ]; g += data[ q * 4 + 1 ]; bl += data[ q * 4 + 2 ]; }
				if ( n ) { done.push( p, r / n, g / n, bl / n ); } else left ++;

			}
			for ( let i = 0; i < done.length; i += 4 ) { const p = done[ i ]; data[ p * 4 ] = done[ i + 1 ]; data[ p * 4 + 1 ] = done[ i + 2 ]; data[ p * 4 + 2 ] = done[ i + 3 ]; mask[ p ] = 0; }
			if ( ! done.length ) break;

		}

	}
	return sharp( data, { raw: { width: w, height: h, channels: 4 } } ).png().toBuffer();

}
function det( m ) { return m[ 0 ] * ( m[ 5 ] * m[ 10 ] - m[ 6 ] * m[ 9 ] ) - m[ 4 ] * ( m[ 1 ] * m[ 10 ] - m[ 2 ] * m[ 9 ] ) + m[ 8 ] * ( m[ 1 ] * m[ 6 ] - m[ 2 ] * m[ 5 ] ); }
function turn( mesh ) {

	for ( const p of mesh.listPrimitives() ) {

		let I = p.getIndices();
		if ( ! I ) { const n = p.getAttribute( 'POSITION' ).getCount(), a = new Uint32Array( n ); for ( let i = 0; i < n; i ++ ) a[ i ] = i; I = p.getAttribute( 'POSITION' ).clone().setType( 'SCALAR' ).setArray( a ); p.setIndices( I ); }
		const a = I.getArray().slice();
		for ( let i = 0; i < a.length; i += 3 ) { const t = a[ i + 1 ]; a[ i + 1 ] = a[ i + 2 ]; a[ i + 2 ] = t; }
		I.setArray( a );

	}

}
