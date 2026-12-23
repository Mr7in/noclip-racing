// The working quarry at Harku (src/quarry-works.js) -> public/models/quarry.glb
// Raw files (Sketchfab, all CC BY, fetched with the Sketchfab MCP to Martin's Downloads\karjaar on 23 Dec 2026, copied to
// scripts/models/raw):
//   tr-excavator-tori.glb    tori1243, "Excavator Animation", 940258497f9f4eba9710bb359a9e777e (its own dig and swing clip)
//   tr-loader-jcb.glb        yusufes, "JCB 435B Loader", 8438e782f8fd4b2db7a75963914d7984 (rigged: lift arms, bucket, pistons)
//   tr-dumper-komatsu.glb    drcrazzie, "KOMATSU HD-465-7EO", 2bf4dcd62e484f01bcb446af263bd65c
//   tr-bulldozer.glb         RobbyHollister, "Bulldozer" (it is a wheel loader), 2137d93b5a804161bc65b44d583aa68e
//   tr-conveyor-kit.glb      dumokanart, "Quarry Conveyor system Kit", badf50e9d6ea47ac814e1cae037799ed (the assembled one, no legs)
// Martin, 23 Dec 2026: quarry machines and site cabins on the Harku quarry's empty floor, a machine or two that moves.
// As the cargo ships (build-ships.mjs): no textures, the colours in the vertices (a triangle's colour is its texture at the
// triangle's middle), flat-shaded in the game. Two kinds of model in the file, each under a node of its own name with the nose
// at +x, the ground at y = 0, centred, in metres:
//   static (dumper, loader2, conveyor): one mesh.
//   moving (excavator, loader): the file's own node tree with one mesh on every node that moves, and the author's clip
//     (rotations only) under the machine's name. A rigged model's skin is cut into rigid parts, one a bone (every triangle
//     goes to its first corner's heaviest bone), so the game needs no skinning.
//   node scripts/models/build-quarry.mjs   (needs @gltf-transform/core extensions functions, meshoptimizer, sharp: npm i --no-save ...)
import fs from 'fs';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } );
const RAW = 'scripts/models/raw/', OUT = 'public/models/quarry.glb';

// nose: the file's axis the machine's front points along; len: metres along it; tris: the thinning target;
// under: only this node's subtree; drop: node names left out; parts: nodes that get a mesh of their own though the clip
// does not move them (the game turns them); clip: which of the clip's targets are kept; gain: the dirt-painted models read
// nearly black at the game's noon, their colours are multiplied by this
const MODELS = [
	{ name: 'excavator', src: 'tr-excavator-tori.glb', nose: '-z', len: 9.8, tris: 9000, gain: 1.7, moving: true, clip: /^(Body_GEO|arm_01_GEO1|Arm_2_GEO|claw_GEO)$/ },
	{ name: 'loader', src: 'tr-loader-jcb.glb', nose: '+z', len: 8.2, tris: 9000, moving: true, parts: /^(Tire_(RR|FL|FR)|Steering|Body)$/, clip: /^(Main_lift|Bucket|Bone|[LR][TB]_piston_block)/, drop: /spotlight|^Siren_0|^under_hood$/ },
	{ name: 'dumper', src: 'tr-dumper-komatsu.glb', nose: '+z', len: 9.4, tris: 6000, gain: 1.8 },
	{ name: 'loader2', src: 'tr-bulldozer.glb', nose: '+z', len: 8.0, tris: 5000, gain: 1.6 },
	{ name: 'conveyor', src: 'tr-conveyor-kit.glb', nose: '-x', len: 20.7, tris: 3200, under: 'MadeUp', drop: /^Conveyor_Leg/ },
];
const lin = c => c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4;
const mul = ( a, b ) => { const o = new Array( 16 ); for ( let c = 0; c < 4; c ++ ) for ( let r = 0; r < 4; r ++ ) o[ c * 4 + r ] = a[ r ] * b[ c * 4 ] + a[ 4 + r ] * b[ c * 4 + 1 ] + a[ 8 + r ] * b[ c * 4 + 2 ] + a[ 12 + r ] * b[ c * 4 + 3 ]; return o; };
const xf = ( m, v ) => [ m[ 0 ] * v[ 0 ] + m[ 4 ] * v[ 1 ] + m[ 8 ] * v[ 2 ] + m[ 12 ], m[ 1 ] * v[ 0 ] + m[ 5 ] * v[ 1 ] + m[ 9 ] * v[ 2 ] + m[ 13 ], m[ 2 ] * v[ 0 ] + m[ 6 ] * v[ 1 ] + m[ 10 ] * v[ 2 ] + m[ 14 ] ];
function inv( m ) {

	// affine inverse
	const a = m[ 0 ], b = m[ 1 ], c = m[ 2 ], d = m[ 4 ], e = m[ 5 ], f = m[ 6 ], g = m[ 8 ], h = m[ 9 ], i = m[ 10 ];
	const A = e * i - f * h, B = - ( d * i - f * g ), C = d * h - e * g, det = a * A + b * B + c * C;
	const r = [ A / det, - ( b * i - c * h ) / det, ( b * f - c * e ) / det, 0, B / det, ( a * i - c * g ) / det, - ( a * f - c * d ) / det, 0, C / det, - ( a * h - b * g ) / det, ( a * e - b * d ) / det, 0, 0, 0, 0, 1 ];
	const t = [ m[ 12 ], m[ 13 ], m[ 14 ] ];
	r[ 12 ] = - ( r[ 0 ] * t[ 0 ] + r[ 4 ] * t[ 1 ] + r[ 8 ] * t[ 2 ] ); r[ 13 ] = - ( r[ 1 ] * t[ 0 ] + r[ 5 ] * t[ 1 ] + r[ 9 ] * t[ 2 ] ); r[ 14 ] = - ( r[ 2 ] * t[ 0 ] + r[ 6 ] * t[ 1 ] + r[ 10 ] * t[ 2 ] );
	return r;

}
const det3 = w => w[ 0 ] * ( w[ 5 ] * w[ 10 ] - w[ 6 ] * w[ 9 ] ) - w[ 4 ] * ( w[ 1 ] * w[ 10 ] - w[ 2 ] * w[ 9 ] ) + w[ 8 ] * ( w[ 1 ] * w[ 6 ] - w[ 2 ] * w[ 5 ] );

async function textures( root ) {

	const tex = new Map();
	for ( const m of root.listMaterials() ) {

		const t = m.getBaseColorTexture();
		if ( t && t.getImage() ) { const { data, info } = await sharp( Buffer.from( t.getImage() ) ).removeAlpha().toColourspace( 'srgb' ).raw().toBuffer( { resolveWithObject: true } ); if ( info.channels !== 3 ) throw new Error( 'texture channels ' + info.channels ); tex.set( m, { data, w: info.width, h: info.height } ); }

	}

	return tex;

}
// a triangle's colour: the material's factor times the mean of a 5 x 5 patch of its texture round the triangle's middle
function colourOf( m, tx, c, tint, gain = 1 ) {

	if ( tint && m ) for ( const [ re, col ] of tint ) if ( re.test( m.getName() ) ) return col;
	const f = m ? m.getBaseColorFactor() : [ 0.6, 0.6, 0.6, 1 ];
	let col = [ f[ 0 ], f[ 1 ], f[ 2 ] ];
	if ( tx && c ) {

		const px = ( ( c[ 0 ] % 1 ) + 1 ) % 1 * tx.w, py = ( ( c[ 1 ] % 1 ) + 1 ) % 1 * tx.h, s = [ 0, 0, 0 ]; let k = 0;
		for ( let dy = - 2; dy <= 2; dy ++ ) for ( let dx = - 2; dx <= 2; dx ++ ) { const X = Math.min( tx.w - 1, Math.max( 0, Math.round( px + dx ) ) ), Y = Math.min( tx.h - 1, Math.max( 0, Math.round( py + dy ) ) ), o = ( Y * tx.w + X ) * 3; s[ 0 ] += tx.data[ o ]; s[ 1 ] += tx.data[ o + 1 ]; s[ 2 ] += tx.data[ o + 2 ]; k ++; }
		col = s.map( ( q, a ) => lin( q / k / 255 ) * f[ a ] );

	}

	// (steps even to the eye: even linear steps turned the dark tyres and tracks maroon and green)
	return col.map( q => + ( ( Math.round( Math.sqrt( Math.max( 0, Math.min( 1, q * gain ) ) ) * 40 ) / 40 ) ** 2 ).toFixed( 4 ) );

}

// triangles ( corners in some frame, one colour ) -> a thinned, indexed primitive with the colours in the vertices
function primOf( doc, buf, mat, T, tris, unit ) {

	const key = new Map(), V = [], C = [], I = [];
	for ( const t of T ) for ( const p of t.p ) {

		const k = p.map( x => ( x / unit ).toFixed( 4 ) ).join() + '|' + t.c.join();
		let j = key.get( k );
		if ( j === undefined ) { j = V.length / 3; key.set( k, j ); V.push( ...p ); C.push( ...t.c ); }
		I.push( j );

	}

	let ind = new Uint32Array( I );
	if ( ind.length / 3 > tris && tris > 0 ) {

		// vertices are split where the colour changes, so the colour fields' edges are borders: they stay in the first pass, and
		// what is left over the target goes without the lock, then with the sloppy pass
		const Vf = new Float32Array( V ), want = Math.max( 3, Math.floor( tris ) * 3 );
		[ ind ] = MeshoptSimplifier.simplify( ind, Vf, 3, want, 0.01, [ 'LockBorder' ] );
		if ( ind.length > want * 1.2 ) [ ind ] = MeshoptSimplifier.simplify( ind, Vf, 3, want, 0.04 );
		if ( ind.length > want * 1.5 ) [ ind ] = MeshoptSimplifier.simplifySloppy( ind, Vf, 3, null, Math.floor( want * 1.25 / 3 ) * 3, 0.06 );

	}

	if ( ! ind.length ) return null;
	const map = new Map(), V2 = [], C2 = [], I2 = new Uint32Array( ind.length );
	for ( let i = 0; i < ind.length; i ++ ) { let j = map.get( ind[ i ] ); if ( j === undefined ) { j = V2.length / 3; map.set( ind[ i ], j ); V2.push( V[ ind[ i ] * 3 ], V[ ind[ i ] * 3 + 1 ], V[ ind[ i ] * 3 + 2 ] ); C2.push( C[ ind[ i ] * 3 ], C[ ind[ i ] * 3 + 1 ], C[ ind[ i ] * 3 + 2 ] ); } I2[ i ] = j; }
	return doc.createPrimitive()
		.setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( V2 ) ).setBuffer( buf ) )
		.setAttribute( 'COLOR_0', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( C2 ) ).setBuffer( buf ) )
		.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( I2 ).setBuffer( buf ) ).setMaterial( mat );

}

const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene();
const mat = doc.createMaterial( 'quarry' ).setBaseColorFactor( [ 1, 1, 1, 1 ] ).setRoughnessFactor( 0.8 ).setMetallicFactor( 0 ).setDoubleSided( true );
const info = {};

for ( const P of MODELS ) {

	const src = await io.read( RAW + P.src ), root = src.getRoot(), tex = await textures( root );
	const top = P.under ? root.listNodes().find( n => n.getName() === P.under ) : null;
	const inTop = n => { if ( ! top ) return true; for ( let q = n; q; q = q.getParentNode() ) if ( q === top ) return true; return false; };
	// the nodes that keep a mesh of their own: what the kept clip turns, the skin's bones, P.parts
	const moved = new Set(), chans = [];
	if ( P.moving ) for ( const a of root.listAnimations() ) for ( const c of a.listChannels() ) { const n = c.getTargetNode(); if ( n && c.getTargetPath() === 'rotation' && P.clip.test( n.getName() ) ) { moved.add( n ); chans.push( c ); } }
	const joints = new Set(); if ( P.moving ) for ( const s of root.listSkins() ) for ( const j of s.listJoints() ) joints.add( j );
	const isPart = n => moved.has( n ) || joints.has( n ) || ( P.moving && P.parts && P.parts.test( n.getName() ) );
	const owner = n => { for ( let q = n; q; q = q.getParentNode() ) if ( isPart( q ) ) return q; return null; };
	// every triangle: its corners in the world's rest pose, its colour, the node it belongs to
	const stats = {};
	const T = [], lo = [ 1e9, 1e9, 1e9 ], hi = [ - 1e9, - 1e9, - 1e9 ], v = [ 0, 0, 0 ], uv = [ 0, 0 ], jn = [ 0, 0, 0, 0 ], wt = [ 0, 0, 0, 0 ];
	for ( const node of root.listNodes() ) {

		const mesh = node.getMesh();
		if ( ! mesh || ! inTop( node ) ) continue;
		let skip = false; for ( let q = node; q; q = q.getParentNode() ) if ( P.drop && P.drop.test( q.getName() ) ) skip = true;
		if ( skip ) continue;
		const w = node.getWorldMatrix(), skin = P.moving ? node.getSkin() : null, J = skin ? skin.listJoints() : null, ibm = skin ? skin.getInverseBindMatrices() : null;
		for ( const prim of mesh.listPrimitives() ) {

			if ( prim.getMode() !== 4 ) continue;
			const pos = prim.getAttribute( 'POSITION' ), tc = prim.getAttribute( 'TEXCOORD_0' ), idx = prim.getIndices(), m = prim.getMaterial(), tx = tex.get( m ), n = idx ? idx.getCount() : pos.getCount();
			const ja = skin ? prim.getAttribute( 'JOINTS_0' ) : null, wa = skin ? prim.getAttribute( 'WEIGHTS_0' ) : null;
			if ( m && m.getAlphaMode() === 'BLEND' && m.getBaseColorFactor()[ 3 ] < 0.3 ) continue; // light cones and the like
			for ( let i = 0; i + 2 < n; i += 3 ) {

				const tri = [], c = [ 0, 0 ]; let own = owner( node ), M = w;
				if ( ja ) {

					// rigid on the first corner's heaviest bone: world = the bone's world x its inverse bind matrix x the vertex
					const j0 = idx ? idx.getScalar( i ) : i; ja.getElement( j0, jn ); wa.getElement( j0, wt );
					let b = 0; for ( let k = 1; k < 4; k ++ ) if ( wt[ k ] > wt[ b ] ) b = k;
					const bone = J[ jn[ b ] ], e = []; ibm.getElement( jn[ b ], e );
					own = bone; M = mul( bone.getWorldMatrix(), e );

				}

				for ( let k = 0; k < 3; k ++ ) {

					const j = idx ? idx.getScalar( i + k ) : i + k;
					pos.getElement( j, v ); const q = xf( M, v );
					for ( let a = 0; a < 3; a ++ ) { lo[ a ] = Math.min( lo[ a ], q[ a ] ); hi[ a ] = Math.max( hi[ a ], q[ a ] ); }
					tri.push( q );
					if ( tc ) { tc.getElement( j, uv ); c[ 0 ] += uv[ 0 ] / 3; c[ 1 ] += uv[ 1 ] / 3; }

				}

				if ( det3( M ) < 0 ) tri.reverse();
				const cc = colourOf( m, tx, tc ? c : null, P.tint, P.gain ); if ( process.env.MATS ) { const k = m ? m.getName() : '-', e = ( stats[ k ] = stats[ k ] || [ 0, 0, 0, 0 ] ); e[ 0 ] ++; e[ 1 ] += cc[ 0 ]; e[ 2 ] += cc[ 1 ]; e[ 3 ] += cc[ 2 ]; }
				T.push( { p: tri, c: cc, own } );

			}

		}

	}

	if ( process.env.MATS ) console.log( P.name, Object.entries( stats ).map( ( [ k, e ] ) => `${k}:${e[ 0 ]}:${( e[ 1 ] / e[ 0 ] ).toFixed( 2 )},${( e[ 2 ] / e[ 0 ] ).toFixed( 2 )},${( e[ 3 ] / e[ 0 ] ).toFixed( 2 )}` ).join( '  ' ) );
	// the frame: nose to +x, y up, the box centred, its foot on y = 0, scaled to its length
	const ax = P.nose.endsWith( 'x' ) ? 0 : 2, sg = P.nose[ 0 ] === '+' ? 1 : - 1, s = P.len / ( hi[ ax ] - lo[ ax ] ), o = ax === 0 ? 2 : 0;
	const mid = [ 0, 1, 2 ].map( a => ( lo[ a ] + hi[ a ] ) / 2 ), sb = sg * ( ax === 0 ? 1 : - 1 );
	// x' = ( q[ax] - mid ) sg s,  y' = ( q.y - lo.y ) s,  z' = ( q[o] - mid ) sb s
	const F = new Array( 16 ).fill( 0 ); F[ 15 ] = 1;
	F[ ax * 4 + 0 ] = sg * s; F[ 12 ] = - mid[ ax ] * sg * s;
	F[ 1 * 4 + 1 ] = s; F[ 13 ] = - lo[ 1 ] * s;
	F[ o * 4 + 2 ] = sb * s; F[ 14 ] = - mid[ o ] * sb * s;
	const size = [ ( hi[ ax ] - lo[ ax ] ) * s, ( hi[ 1 ] - lo[ 1 ] ) * s, ( hi[ o ] - lo[ o ] ) * s ];
	const outer = doc.createNode( P.name ); scene.addChild( outer );
	if ( ! P.moving ) {

		const prim = primOf( doc, buf, mat, T.map( t => ( { p: t.p.map( q => xf( F, q ) ), c: t.c } ) ), P.tris, 1 );
		outer.setMesh( doc.createMesh( P.name ).addPrimitive( prim ) );
		console.log( P.name.padEnd( 10 ), T.length, '->', prim.getIndices().getCount() / 3, 'triangles, size', size.map( x => x.toFixed( 2 ) ).join( ' x ' ) );
		info[ P.name ] = { size: size.map( x => + x.toFixed( 2 ) ) };
		continue;

	}

	// moving: the frame node holds F (a matrix with a mirror in it when the axes swap hands: fine for a node), under it the file's own tree
	outer.setMatrix( F );
	const copy = new Map(), byOwn = new Map();
	for ( const t of T ) { const k = t.own; if ( ! byOwn.has( k ) ) byOwn.set( k, [] ); byOwn.get( k ).push( t ); }
	const need = new Set(); for ( const k of byOwn.keys() ) for ( let q = k; q; q = q.getParentNode() ) need.add( q );
	const walk = ( n, parent ) => {

		if ( ! need.has( n ) ) return;
		const c = doc.createNode( n.getName() ).setTranslation( n.getTranslation() ).setRotation( n.getRotation() ).setScale( n.getScale() );
		parent.addChild( c ); copy.set( n, c );
		for ( const ch of n.listChildren() ) walk( ch, c );

	};
	for ( const sc of root.listScenes() ) for ( const n of sc.listChildren() ) walk( n, outer );
	let total = 0;
	for ( const [ own, tr ] of byOwn ) {

		const share = Math.max( 60, P.tris * tr.length / T.length );
		let prim;
		if ( own ) { const iw = inv( own.getWorldMatrix() ), unit = Math.cbrt( Math.abs( det3( iw ) ) ) / s; prim = primOf( doc, buf, mat, tr.map( t => ( { p: t.p.map( q => xf( iw, q ) ), c: t.c } ) ), share, unit ); if ( prim ) { copy.get( own ).setMesh( doc.createMesh( own.getName() ).addPrimitive( prim ) ); } }
		else { prim = primOf( doc, buf, mat, tr.map( t => ( { p: t.p.map( q => xf( F, q ) ), c: t.c } ) ), share, 1 ); if ( prim ) scene.addChild( doc.createNode( P.name + '_still' ).setMesh( doc.createMesh( P.name + '_still' ).addPrimitive( prim ) ) ); }
		if ( prim ) total += prim.getIndices().getCount() / 3;

	}

	// the clip: the kept rotation channels as they are
	const anim = doc.createAnimation( P.name ); let dur = 0;
	for ( const c of chans ) {

		const sm = c.getSampler(), inp = sm.getInput(), out = sm.getOutput();
		const ns = doc.createAnimationSampler().setInterpolation( sm.getInterpolation() )
			.setInput( doc.createAccessor().setType( 'SCALAR' ).setArray( new Float32Array( inp.getArray() ) ).setBuffer( buf ) )
			.setOutput( doc.createAccessor().setType( 'VEC4' ).setArray( new Float32Array( out.getArray() ) ).setBuffer( buf ) );
		anim.addSampler( ns ).addChannel( doc.createAnimationChannel().setTargetNode( copy.get( c.getTargetNode() ) ).setTargetPath( 'rotation' ).setSampler( ns ) );
		dur = Math.max( dur, inp.getMax( [] )[ 0 ] );

	}

	console.log( P.name.padEnd( 10 ), T.length, '->', total, 'triangles in', byOwn.size, 'parts, size', size.map( x => x.toFixed( 2 ) ).join( ' x ' ), 'clip', chans.length, 'channels', dur.toFixed( 2 ), 's; parts:', [ ...byOwn.keys() ].map( k => k ? k.getName() : '(still)' ).join( ' ' ) );
	info[ P.name ] = { size: size.map( x => + x.toFixed( 2 ) ), clip: + dur.toFixed( 2 ) };

}

await doc.transform( meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
await io.write( OUT, doc );
console.log( OUT, ( fs.statSync( OUT ).size / 1e3 ).toFixed( 0 ), 'kB', JSON.stringify( info ) );
