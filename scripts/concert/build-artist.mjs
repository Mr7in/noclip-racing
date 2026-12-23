// Lil Pilla Palla, the singer on the Lauluväljak stage (src/concert.js) -> public/concert/artist.glb
// Martin, 23 Dec 2026: the first one, built of boxes, was "Minecraft"; he wants a person of a person's proportions, from Sketchfab.
// Raw files (both CC BY 4.0, fetched with the Sketchfab MCP to Martin's Downloads\tallinn-racing-cars, copied to scripts/models/raw):
//   person-male-dancing.glb     OverseerThuror, "Male Dancing Animation", ec899d0b6254487fb0fb6f8b111dc642: the clothes (hoodie, jeans,
//                               shoes), the hands and the dance. A scan of a real man: HIS HEAD IS NOT USED, nor any mark on his clothes.
//   person-brandon-singing.glb  decentralized13, "Brandon Singing", 9ed6cfabab7d4a9fbf36599c8d5bdb95: a made-up avatar's head, and the
//                               singing clip for the arms (the right hand holds a microphone at the mouth).
// Made here: the tousled white-blond hair, the woven headband, the moustache, the brooch, the microphone (after the album's covers).
// Out: one skinned mesh, one picture, about 1.80 m tall to the crown, feet at y = 0, facing +z, the rest pose is the T-pose. Two clips that share no
// bone: `dance` (hips, legs, spine; loops) and `sing` (neck, head, arms, fingers; as turns against the chest), so the game can run the dance on the beat
// and the singing on its own time.
//   node scripts/concert/build-artist.mjs      (needs npm i --no-save @gltf-transform/core @gltf-transform/extensions
//                                               @gltf-transform/functions meshoptimizer sharp; python3 with opencv)
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt, resample } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';

await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } );
const RAW = 'scripts/models/raw/', OUT = 'public/concert/artist.glb', TRIS = 9000, TALL = 1.90;
const work = fs.mkdtempSync( path.join( os.tmpdir(), 'artist-' ) );
const V = ( ...a ) => new THREE.Vector3( ...a ), Q = ( ...a ) => new THREE.Quaternion( ...a ), M = () => new THREE.Matrix4();
const short = n => n.replace( /^mixamorig:/, '' ).replace( /_\d+(_\d+)?$/, '' );

// a source: its joints by short name ( bind: world matrix in the mesh's space ), and a clip sampler
function source( doc ) {

	const root = doc.getRoot(), skin = root.listSkins()[ 0 ], J = skin.listJoints(), ibm = skin.getInverseBindMatrices(), bind = new Map(), index = [];
	J.forEach( ( j, i ) => { const m = M().fromArray( ibm.getElement( i, [] ) ).invert(), p = V(), q = Q(), s = V(); m.decompose( p, q, s ); bind.set( short( j.getName() ), { p, q } ); index.push( short( j.getName() ) ); } );
	const chan = new Map();
	for ( const c of root.listAnimations()[ 0 ].listChannels() ) { const n = c.getTargetNode(); if ( ! chan.has( n ) ) chan.set( n, {} ); chan.get( n )[ c.getTargetPath() ] = c.getSampler(); }
	let len = 0; for ( const s of root.listAnimations()[ 0 ].listSamplers() ) len = Math.max( len, s.getInput().getMax( [] )[ 0 ] );
	const val = ( s, t, size ) => {

		const I = s.getInput().getArray(), n = I.length; let k = 0; while ( k < n - 1 && I[ k + 1 ] <= t ) k ++;
		const a = s.getOutput().getElement( k, [] ), b = s.getOutput().getElement( Math.min( n - 1, k + 1 ), [] ), f = k < n - 1 ? Math.min( 1, Math.max( 0, ( t - I[ k ] ) / ( I[ k + 1 ] - I[ k ] ) ) ) : 0;
		return size === 4 ? Q( ...a ).normalize().slerp( Q( ...b ).normalize(), f ) : V( ...a ).lerp( V( ...b ), f );

	};
	// every joint's place and turn in the scene at time t
	const pose = t => {

		const out = new Map(), walk = ( n, m ) => {

			const c = chan.get( n ) || {}, p = c.translation ? val( c.translation, t, 3 ) : V( ...n.getTranslation() ), q = c.rotation ? val( c.rotation, t, 4 ) : Q( ...n.getRotation() ), s = V( ...n.getScale() );
			const w = m.clone().multiply( M().compose( p, q, s ) ), wp = V(), wq = Q(), ws = V(); w.decompose( wp, wq, ws );
			if ( J.includes( n ) ) out.set( short( n.getName() ), { p: wp, q: wq } );
			for ( const k of n.listChildren() ) walk( k, w );

		};
		for ( const n of root.getDefaultScene().listChildren() ) walk( n, M() );
		return out;

	};
	return { doc, root, skin, J, index, bind, len, pose };

}

const body = source( await io.read( RAW + 'person-male-dancing.glb' ) ), face = source( await io.read( RAW + 'person-brandon-singing.glb' ) );
const matPic = ( S, name ) => { const m = S.root.listMaterials().find( m => ! name || m.getName() === name ); return Buffer.from( m.getBaseColorTexture().getImage() ); };
await sharp( matPic( body ) ).resize( 1024, 1024 ).png().toFile( work + '/body.png' );
await sharp( matPic( face, 'Wolf3D_Skin' ) ).png().toFile( work + '/skin.png' );
await sharp( matPic( face, 'Wolf3D_Eye' ) ).png().toFile( work + '/eye.png' );
execFileSync( 'python3', [ 'scripts/concert/artist-atlas.py', work ], { stdio: 'inherit' } );
const AW = 2048, AH = 1024;
const rect = ( x, y, w, h ) => ( u, v ) => [ ( x + u * w ) / AW, ( y + v * h ) / AH ];
const A = { body: rect( 0, 0, 1024, 1024 ), skin: rect( 1024, 0, 768, 768 ), eye: rect( 1800, 0, 128, 128 ), band: rect( 1024, 784, 1024, 96 ), brooch: rect( 1024, 896, 128, 128 ), hair: rect( 1164, 900, 504, 120 ), black: rect( 1690, 910, 100, 100 ), steel: rect( 1826, 910, 100, 100 ) };

// ---------- the skeleton: the scan's own (its short names), in metres ----------
const JN = [ ...body.bind.keys() ].filter( n => n !== 'GLTF_created_0_rootJoint' && n !== 'GLTF_created' && ! /rootJoint/.test( n ) );
const parentOf = new Map(); { const walk = ( n, p ) => { const s = body.J.includes( n ) && JN.includes( short( n.getName() ) ) ? short( n.getName() ) : null; if ( s ) parentOf.set( s, p ); for ( const k of n.listChildren() ) walk( k, s || p ); }; for ( const n of body.root.getDefaultScene().listChildren() ) walk( n, null ); }
JN.sort( ( a, b ) => { const d = n => { let k = 0; while ( ( n = parentOf.get( n ) ) ) k ++; return k; }; return d( a ) - d( b ); } );

// ---------- the clothes ----------
const prim = body.root.listMeshes()[ 0 ].listPrimitives()[ 0 ], bp = prim.getAttribute( 'POSITION' ), bn = prim.getAttribute( 'NORMAL' ), bu = prim.getAttribute( 'TEXCOORD_0' ), bj = prim.getAttribute( 'JOINTS_0' ), bw = prim.getAttribute( 'WEIGHTS_0' ), bi = prim.getIndices().getArray();
const uvAt = i => { const e = bu.getElement( i, [] ); return [ e[ 0 ] * 1024, e[ 1 ] * 1024 ]; };
const isHead = ( x, y ) => ( x > 643 && y > 452 && y < 722 ) || ( x > 575 && x < 682 && y > 694 && y < 750 ) || ( x > 672 && y > 716 ); // the cap, the eyes, the face and neck in the scan's picture
let idx = []; for ( let i = 0; i < bi.length; i += 3 ) { const a = uvAt( bi[ i ] ), b = uvAt( bi[ i + 1 ] ), c = uvAt( bi[ i + 2 ] ); const high = ( bp.getElement( bi[ i ], [] )[ 1 ] + bp.getElement( bi[ i + 1 ], [] )[ 1 ] + bp.getElement( bi[ i + 2 ], [] )[ 1 ] ) / 3 > body.bind.get( 'Spine2' ).p.y; if ( ! high || ! isHead( ( a[ 0 ] + b[ 0 ] + c[ 0 ] ) / 3, ( a[ 1 ] + b[ 1 ] + c[ 1 ] ) / 3 ) ) idx.push( bi[ i ], bi[ i + 1 ], bi[ i + 2 ] ); }
const n0 = bp.getCount(), P0 = new Float32Array( n0 * 3 ), AT = new Float32Array( n0 * 5 );
for ( let i = 0; i < n0; i ++ ) { P0.set( bp.getElement( i, [] ), i * 3 ); AT.set( [ ...bn.getElement( i, [] ), ...bu.getElement( i, [] ) ], i * 5 ); }
const [ slim ] = MeshoptSimplifier.simplifyWithAttributes( new Uint32Array( idx ), P0, 3, AT, 5, [ 0.4, 0.4, 0.4, 1.2, 1.2 ], null, TRIS * 3, 0.02, [] );
let floor = Infinity; for ( const i of slim ) floor = Math.min( floor, P0[ i * 3 + 1 ] );

// ---------- one list of vertices for everything ----------
const out = { p: [], n: [], u: [], j: [], w: [], i: [] };
const bone = n => { const k = JN.indexOf( n ); if ( k < 0 ) throw new Error( 'no bone ' + n ); return k; };
const add = ( p, n, u, js, ws ) => { out.p.push( p.x, p.y, p.z ); out.n.push( n.x, n.y, n.z ); out.u.push( ...u ); out.j.push( ...js ); out.w.push( ...ws ); return out.p.length / 3 - 1; };

// scale: the head's joint of the avatar (a man of 1.83 m) sits at the scan's head joint; the whole is then brought to TALL
const rh = face.bind.get( 'Head' ).p, bh = body.bind.get( 'Head' ).p, hips0 = body.bind.get( 'Hips' ).p;
const toM = ( ( TALL - 0.10 ) - 0.205 ) / ( bh.y - floor ); // the head joint's height over the floor: the crown is about 0.205 m over it, the hair 0.05..0.1 more
const place = v => V( v.x * toM, ( v.y - floor ) * toM, v.z * toM );
const bindT = new Map( JN.map( n => [ n, { p: place( body.bind.get( n ).p ), q: body.bind.get( n ).q.clone() } ] ) );
{

	const map = new Map();
	for ( const i of slim ) {

		if ( ! map.has( i ) ) {

			const js = bj.getElement( i, [] ).map( k => Math.max( 0, JN.indexOf( body.index[ k ] ) ) ), ws = bw.getElement( i, [] );
			map.set( i, add( place( V( ...bp.getElement( i, [] ) ) ), V( ...bn.getElement( i, [] ) ).normalize(), A.body( ...bu.getElement( i, [] ) ), js, ws ) );

		}
		out.i.push( map.get( i ) );

	}

}
console.log( 'clothes', out.i.length / 3, 'triangles; head joint', bindT.get( 'Head' ).p.toArray().map( v => v.toFixed( 3 ) ).join(), 'hips', bindT.get( 'Hips' ).p.y.toFixed( 3 ) );

// ---------- the head ----------
const HK = 0.93, H = bindT.get( 'Head' ).p.clone().add( V( 0, - 0.012, - 0.004 ) ), toH = v => V( ( v.x - rh.x ) * HK, ( v.y - rh.y ) * HK, ( v.z - rh.z ) * HK ).add( H );
const HEAD = bone( 'Head' ), NECK = bone( 'Neck' ), one = k => [ [ k, 0, 0, 0 ], [ 1, 0, 0, 0 ] ];
const headTris = []; // for the band and the hair to lie on
for ( const mesh of face.root.listMeshes() ) for ( const pr of mesh.listPrimitives() ) {

	const m = pr.getMaterial().getName(); if ( ! /_(Skin|Eye|Teeth)$/.test( m ) || /Teeth/.test( m ) ) continue;
	const P = pr.getAttribute( 'POSITION' ), N = pr.getAttribute( 'NORMAL' ), U = pr.getAttribute( 'TEXCOORD_0' ), I = pr.getIndices().getArray(), base = [], skin = /Skin/.test( m );
	for ( let i = 0; i < P.getCount(); i ++ ) {

		const p = toH( V( ...P.getElement( i, [] ) ) ), u = U.getElement( i, [] ), up = ( p.y - H.y ) / 0.05 + 1, k = Math.min( 1, Math.max( 0, up ) );
		base.push( add( p, V( ...N.getElement( i, [] ) ), ( skin ? A.skin : A.eye )( Math.min( 1, Math.max( 0, u[ 0 ] ) ), Math.min( 1, Math.max( 0, u[ 1 ] ) ) ), [ HEAD, NECK, 0, 0 ], [ k, 1 - k, 0, 0 ] ) );

	}
	for ( let i = 0; i < I.length; i += 3 ) { const t = [ base[ I[ i ] ], base[ I[ i + 1 ] ], base[ I[ i + 2 ] ] ]; out.i.push( ...t ); if ( skin ) headTris.push( t.map( k => V( ...out.p.slice( k * 3, k * 3 + 3 ) ) ) ); }

}
// how far out the head's surface is from a point inside it, in direction d
const ray = new THREE.Ray(), hitv = V();
const reach = ( o, d ) => { ray.origin.copy( o ); ray.direction.copy( d ); let best = 0; for ( const t of headTris ) { if ( ray.intersectTriangle( t[ 0 ], t[ 1 ], t[ 2 ], false, hitv ) ) best = Math.max( best, hitv.distanceTo( o ) ); } return best; };
const eyeY = toH( V( 0, 1.726, 0 ) ).y, mid = V( 0, eyeY + 0.045, H.z + 0.024 );
const tube = ( ring, rows, uv, k ) => { // a strip round the head: rows of ring points
	const n = ring, at = []; rows.forEach( ( f, r ) => { at.push( [] ); for ( let i = 0; i <= n; i ++ ) { const a = i / n * Math.PI * 2, q = f( a ); at[ r ].push( add( q.p, q.n, uv( i / n, r / ( rows.length - 1 ) ), ...one( k ) ) ); } } );
	for ( let r = 0; r + 1 < rows.length; r ++ ) for ( let i = 0; i < n; i ++ ) out.i.push( at[ r ][ i ], at[ r + 1 ][ i ], at[ r ][ i + 1 ], at[ r ][ i + 1 ], at[ r + 1 ][ i ], at[ r + 1 ][ i + 1 ] );
};
// the headband: 4 cm of weave, a little lower at the nape than on the forehead
const dirA = a => V( Math.sin( a ), 0, Math.cos( a ) ), bandMid = a => eyeY + 0.052 - 0.016 * ( 0.5 - 0.5 * Math.cos( a ) );
{

	const row = ( dy, out0, ny ) => a => { const d = dirA( a ), o = V( mid.x, bandMid( a ) + dy, mid.z ), r = Math.max( reach( o, d ), reach( V( o.x, bandMid( a ), o.z ), d ) - 0.004 ) + out0; return { p: o.clone().addScaledVector( d, r ), n: d.clone().setY( ny ).normalize() }; };
	tube( 40, [ row( 0.0215, 0.0, 0.9 ), row( 0.019, 0.0065, 0.2 ), row( - 0.019, 0.0065, - 0.2 ), row( - 0.0215, 0.0, - 0.9 ) ], ( u, v ) => A.band( u, [ 0.02, 0.06, 0.94, 0.98 ][ Math.round( v * 3 ) ] ), HEAD );

}
// the hair: a cap over the scalp and tufts, each a bent three-sided blade; they stand up over the band and lie down under it
{

	let seed = 11; const rnd = () => { seed = ( seed * 16807 ) % 2147483647; return seed / 2147483647; };
	const top = V( mid.x, bandMid( 0 ), mid.z ), up = V( 0, 1, 0 );
	const cap = [], RINGS = 6, SEG = 20;
	for ( let r = 0; r <= RINGS; r ++ ) { const el = r / RINGS * Math.PI / 2, row = []; for ( let i = 0; i <= SEG; i ++ ) { const a = i / SEG * Math.PI * 2, d = dirA( a ).multiplyScalar( Math.cos( el ) ).addScaledVector( up, Math.sin( el ) ), o = V( top.x, bandMid( a ), top.z ), q = o.clone().addScaledVector( d, reach( o, d ) + ( r ? 0.012 : 0.002 ) ); row.push( add( q, d, A.hair( 0.05 + 0.3 * r / RINGS, ( i * 3 % SEG ) / SEG ), ...one( HEAD ) ) ); } cap.push( row ); }
	for ( let r = 0; r < RINGS; r ++ ) for ( let i = 0; i < SEG; i ++ ) out.i.push( cap[ r ][ i ], cap[ r ][ i + 1 ], cap[ r + 1 ][ i ], cap[ r ][ i + 1 ], cap[ r + 1 ][ i + 1 ], cap[ r + 1 ][ i ] );
	const blade = ( root, d, lean, len, wide, uv0 ) => {

		const side = V().crossVectors( d, lean ); if ( side.lengthSq() < 1e-5 ) side.set( 1, 0, 0 ); side.normalize(); const rows = [], S = 3;
		for ( let s = 0; s <= S; s ++ ) {

			const f = s / S, c = root.clone().addScaledVector( d, len * ( f - 0.35 * f * f ) ).addScaledVector( lean, len * 0.75 * f * f ), w = wide * ( 1 - 0.55 * f ) * ( s === S ? 0.1 : 1 ), row = [];
			const t = d.clone().addScaledVector( lean, 1.5 * f ).normalize(), nn = V().crossVectors( side, t ).normalize(); if ( nn.dot( d ) + nn.dot( lean ) * 0.2 < 0 ) nn.negate();
			for ( const [ x, z ] of [ [ - 1, 0 ], [ 0, 0.42 ], [ 1, 0 ] ] ) row.push( add( c.clone().addScaledVector( side, x * w ).addScaledVector( nn, z * w ), V().addScaledVector( side, x * 0.6 ).addScaledVector( nn, 0.8 ).addScaledVector( d, 0.3 ).normalize(), A.hair( 0.12 + 0.86 * f, uv0 + ( x + 1 ) * 0.08 ), ...one( HEAD ) ) );
			rows.push( row );

		}
		for ( let s = 0; s < S; s ++ ) for ( const [ a, b ] of [ [ 0, 1 ], [ 1, 2 ], [ 2, 0 ] ] ) out.i.push( rows[ s ][ a ], rows[ s ][ b ], rows[ s + 1 ][ a ], rows[ s ][ b ], rows[ s + 1 ][ b ], rows[ s + 1 ][ a ] );

	};
	for ( let k = 0; k < 230; k ++ ) { // over the band: a golden-angle spread over the crown

		const f = ( k + 0.5 ) / 230, el = Math.asin( 0.16 + 0.84 * f ), a = k * 2.39996, d = dirA( a ).multiplyScalar( Math.cos( el ) ).addScaledVector( up, Math.sin( el ) ), o = V( top.x, bandMid( a ), top.z );
		// combed by hand: a sweep to one side and forward, gravity at the sides, a little disorder
		const lean = V( 0.35 + ( rnd() - 0.5 ) * 1.1, - 0.25 - 0.9 * ( 1 - f ) + ( rnd() - 0.5 ) * 0.5, ( Math.cos( a ) > - 0.35 || f > 0.75 ? 0.45 : - 0.7 ) + ( rnd() - 0.5 ) * 1.1 ).normalize().multiplyScalar( 1.05 );
		blade( o.addScaledVector( d, reach( o, d ) + 0.004 ), d.clone().multiplyScalar( 0.45 + 0.4 * f ), lean, 0.042 + 0.024 * rnd(), 0.0065 + 0.004 * rnd(), rnd() * 0.8 );

	}
	for ( let k = 0; k < 90; k ++ ) { // under it: the sides behind the temples and the nape

		const a = ( 0.36 + 1.28 * ( k * 37 % 90 ) / 89 ) * Math.PI, d = dirA( a ), y = bandMid( a ) - 0.02 - 0.04 * rnd() * ( Math.abs( a - Math.PI ) < 1.1 ? 1 : 0.35 ), o = V( top.x, y, top.z ), r = reach( o, d ); if ( ! r ) continue;
		blade( o.addScaledVector( d, Math.min( r, 0.105 ) + 0.002 ), V( d.x * 0.25, - 1, d.z * 0.25 ).normalize(), d.clone().multiplyScalar( 0.12 + 0.2 * rnd() ), 0.03 + 0.022 * rnd(), 0.0075, rnd() * 0.8 );

	}

}
// ---------- the brooch on the chest: over the nearest cloth, moving with it ----------
{

	const want = V( 0.112, bindT.get( 'Spine2' ).p.y + 0.10, 0 ); let best = - 1, bd = 1e9;
	for ( let i = 0; i < out.p.length / 3; i ++ ) { if ( out.n[ i * 3 + 2 ] < 0.5 || out.u[ i * 2 ] > 0.5 ) continue; const d = Math.hypot( out.p[ i * 3 ] - want.x, out.p[ i * 3 + 1 ] - want.y ); if ( d < bd ) { bd = d; best = i; } }
	const p = V( ...out.p.slice( best * 3, best * 3 + 3 ) ), n = V( ...out.n.slice( best * 3, best * 3 + 3 ) ).normalize(), sk = [ out.j.slice( best * 4, best * 4 + 4 ), out.w.slice( best * 4, best * 4 + 4 ) ], x = V( 0, 1, 0 ).cross( n ).normalize(), y = n.clone().cross( x ), R = 0.037;
	p.addScaledVector( n, 0.012 ); const c = add( p.clone().addScaledVector( n, 0.008 ), n, A.brooch( 0.5, 0.5 ), ...sk ), ring = []; for ( let i = 0; i <= 18; i ++ ) { const a = i / 18 * Math.PI * 2, d = x.clone().multiplyScalar( Math.cos( a ) ).addScaledVector( y, Math.sin( a ) ); ring.push( [ add( p.clone().addScaledVector( d, R ), n.clone().addScaledVector( d, 0.6 ).normalize(), A.brooch( 0.5 + 0.47 * Math.cos( a ), 0.5 + 0.47 * Math.sin( a ) ), ...sk ), add( p.clone().addScaledVector( d, R ).addScaledVector( n, - 0.03 ), d, A.brooch( 0.5 + 0.47 * Math.cos( a ), 0.5 + 0.47 * Math.sin( a ) ), ...sk ) ] ); }
	for ( let i = 0; i < 18; i ++ ) out.i.push( c, ring[ i ][ 0 ], ring[ i + 1 ][ 0 ], ring[ i ][ 0 ], ring[ i ][ 1 ], ring[ i + 1 ][ 0 ], ring[ i ][ 1 ], ring[ i + 1 ][ 1 ], ring[ i + 1 ][ 0 ] );

}

// ---------- the clips ----------
// a source bone's frame brought to the scan's rest pose: the avatar's arms hang lower at rest, so each bone is first swung to the
// direction the scan's same bone has, then the turn from rest is the same turn for both
const kid = { LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', LeftHand: 'LeftHandMiddle1' }; for ( const k of Object.keys( kid ) ) kid[ k.replace( 'Left', 'Right' ) ] = kid[ k ].replace( 'Left', 'Right' );
for ( const s of [ 'Left', 'Right' ] ) for ( const f of [ 'Thumb', 'Index', 'Middle', 'Ring', 'Pinky' ] ) { kid[ s + 'Hand' + f + '1' ] = s + 'Hand' + f + '2'; kid[ s + 'Hand' + f + '2' ] = s + 'Hand' + f + '3'; kid[ s + 'Hand' + f + '3' ] = null; }
const swing = new Map();
for ( const n of JN ) {

	let q = Q(); const c = kid[ n ];
	if ( c ) { const ds = face.bind.get( c ).p.clone().sub( face.bind.get( n ).p ).normalize(), dt = bindT.get( c ).p.clone().sub( bindT.get( n ).p ).normalize(); q.setFromUnitVectors( ds, dt ); }
	else if ( c === null ) q = swing.get( parentOf.get( n ) ).clone();
	swing.set( n, q );

}
const SING = /^(Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand.*))$/, tracks = { dance: { len: body.len, t: [], q: new Map(), hips: [] }, sing: { len: face.len, t: [], q: new Map() } };
const local = ( n, W ) => { const p = parentOf.get( n ); return p ? W.get( p ).clone().invert().multiply( W.get( n ) ) : W.get( n ).clone(); };
const put = ( T, n, q ) => { if ( ! T.q.has( n ) ) T.q.set( n, [] ); const a = T.q.get( n ), last = a[ a.length - 1 ]; if ( last && last.dot( q ) < 0 ) q.set( - q.x, - q.y, - q.z, - q.w ); a.push( q ); };
{

	const T = tracks.dance, fps = 30, N = Math.round( T.len * fps ), b0 = body.bind.get( 'Hips' ).p, ref = body.pose( 0 );
	const srcLeg = ref.get( 'LeftUpLeg' ).p.distanceTo( ref.get( 'LeftLeg' ).p ), k = bindT.get( 'LeftUpLeg' ).p.distanceTo( bindT.get( 'LeftLeg' ).p ) / srcLeg; let low = Infinity; const hp = [];
	for ( let f = 0; f <= N; f ++ ) {

		const t = f / N * T.len, w = body.pose( t ), W = new Map( JN.map( n => [ n, w.get( n ).q ] ) ); T.t.push( t );
		for ( const n of JN ) if ( ! SING.test( n ) ) put( T, n, local( n, W ) );
		hp.push( w.get( 'Hips' ).p.clone().multiplyScalar( k ) ); for ( const s of [ 'Left', 'Right' ] ) low = Math.min( low, w.get( s + 'ToeBase' ).p.y * k );

	}
	const toe = bindT.get( 'LeftToeBase' ).p.y, cx = hp.reduce( ( a, p ) => a + p.x, 0 ) / hp.length, cz = hp.reduce( ( a, p ) => a + p.z, 0 ) / hp.length;
	T.hips = hp.map( p => V( p.x - cx, p.y - low + toe, p.z - cz ) );
	for ( const [ , a ] of T.q ) a[ a.length - 1 ].copy( a[ 0 ] ); T.hips[ T.hips.length - 1 ].copy( T.hips[ 0 ] );
	console.log( 'dance', T.len, 's, hips', Math.min( ...T.hips.map( p => p.y ) ).toFixed( 3 ), '..', Math.max( ...T.hips.map( p => p.y ) ).toFixed( 3 ), 'rest', bindT.get( 'Hips' ).p.y.toFixed( 3 ), 'sway', Math.max( ...T.hips.map( p => Math.hypot( p.x, p.z ) ) ).toFixed( 2 ) );

}
{

	const T = tracks.sing, fps = 15, N = Math.round( T.len * fps );
	for ( let f = 0; f <= N; f ++ ) {

		const t = f / N * T.len, w = face.pose( t ), turn = n => w.get( n ).q.clone().multiply( swing.get( n ).clone().multiply( face.bind.get( n ).q ).invert() ), chest = turn( 'Spine2' ).invert(), W = new Map( [ [ 'Spine2', bindT.get( 'Spine2' ).q ] ] ); T.t.push( t );
		for ( const n of JN ) if ( SING.test( n ) ) { W.set( n, chest.clone().multiply( turn( n ) ).multiply( bindT.get( n ).q ) ); put( T, n, local( n, W ) ); }

	}
	// the last half second eases back into the first frame, so the loop shows no jump
	for ( const [ , a ] of T.q ) for ( let i = 0; i < 9; i ++ ) a[ a.length - 9 + i ].slerp( a[ 0 ], ( i + 1 ) / 9 );

}

// ---------- the microphone in the right hand: across the closed palm, its head towards the mouth where the clip holds it ----------
{

	const T = tracks.sing, D = tracks.dance, at = f => { // the hand's and the head's world matrices at frame f of the song, on a resting body
		const W = new Map(); for ( const n of JN ) { const p = parentOf.get( n ), b = bindT.get( n ), q = T.q.has( n ) ? T.q.get( n )[ f ] : p ? bindT.get( p ).q.clone().invert().multiply( b.q ) : b.q, lp = p ? b.p.clone().sub( bindT.get( p ).p ).applyQuaternion( bindT.get( p ).q.clone().invert() ) : b.p; const m = M().compose( lp, q, V( 1, 1, 1 ) ); W.set( n, p ? W.get( p ).clone().multiply( m ) : m ); } return W; };
	const hb = bindT.get( 'RightHand' ), palm = bindT.get( 'RightHandMiddle1' ).p.clone().lerp( hb.p, 0.25 ), hand = v => v.clone().sub( hb.p ).applyQuaternion( hb.q.clone().invert() );
	const mouthB = toH( V( 0, 1.662, 0.15 ) ), hd = bindT.get( 'Head' ), mouth = mouthB.clone().sub( hd.p ).applyQuaternion( hd.q.clone().invert() );
	// where the mouth is seen from the hand, averaged over the song's frames in which the hand is near it
	const sum = V(); let cnt = 0, near = Infinity; const grip = hand( palm );
	for ( let f = 0; f < T.t.length; f ++ ) { const W = at( f ), m = mouth.clone().applyMatrix4( W.get( 'Head' ) ).applyMatrix4( W.get( 'RightHand' ).clone().invert() ), d = m.distanceTo( grip ); near = Math.min( near, d ); if ( d < 0.3 ) { sum.add( m ); cnt ++; } }
	console.log( 'mouth from the right hand: nearest', near.toFixed( 3 ), 'm,', cnt, 'of', T.t.length, 'frames within 0.3 m' );
	const palmN = hand( bindT.get( 'RightHandIndex1' ).p ).sub( hand( bindT.get( 'RightHandPinky1' ).p ) ).normalize(); // across the palm, out at the thumb's side
	const inward = V().crossVectors( hand( bindT.get( 'RightHandMiddle1' ).p ).normalize(), palmN ).normalize(), down = V( 0, - 1, 0 ).applyQuaternion( hb.q.clone().invert() ); if ( inward.dot( down ) < 0 ) inward.negate();
	const axis = palmN.clone(); if ( cnt ) { const to = sum.divideScalar( cnt ).sub( grip ).normalize(); axis.lerp( to, 0.45 ).normalize(); }
	const o = grip.clone().addScaledVector( inward, 0.03 ), x = V( 1, 0, 0 ); if ( Math.abs( axis.dot( x ) ) > 0.9 ) x.set( 0, 0, 1 ); const e1 = V().crossVectors( axis, x ).normalize(), e2 = V().crossVectors( axis, e1 ), K = bone( 'RightHand' ), back = v => v.applyQuaternion( hb.q ).add( hb.p );
	const prof = [ [ - 0.085, 0.004, 'black' ], [ - 0.085, 0.012, 'black' ], [ 0.075, 0.015, 'black' ], [ 0.08, 0.024, 'steel' ], [ 0.105, 0.028, 'steel' ], [ 0.13, 0.02, 'steel' ], [ 0.138, 0.002, 'steel' ] ], rows = prof.map( ( [ h, r, c ] ) => { const row = []; for ( let i = 0; i <= 10; i ++ ) { const a = i / 10 * Math.PI * 2, d = e1.clone().multiplyScalar( Math.cos( a ) ).addScaledVector( e2, Math.sin( a ) ); row.push( add( back( o.clone().addScaledVector( axis, h ).addScaledVector( d, r ) ), d.clone().applyQuaternion( hb.q ), A[ c ]( i / 10, 0.5 ), ...one( K ) ) ); } return row; } );
	for ( let r = 0; r + 1 < rows.length; r ++ ) for ( let i = 0; i < 10; i ++ ) out.i.push( rows[ r ][ i ], rows[ r + 1 ][ i ], rows[ r ][ i + 1 ], rows[ r ][ i + 1 ], rows[ r + 1 ][ i ], rows[ r + 1 ][ i + 1 ] );

}

// ---------- the file ----------
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(), acc = ( type, arr ) => doc.createAccessor().setType( type ).setArray( arr ).setBuffer( buf );
const nodes = new Map(), skin = doc.createSkin( 'artist' ), inv = [];
for ( const n of JN ) {

	const p = parentOf.get( n ), b = bindT.get( n ), nd = doc.createNode( n ); nodes.set( n, nd );
	if ( p ) { const pb = bindT.get( p ), iq = pb.q.clone().invert(); nd.setTranslation( b.p.clone().sub( pb.p ).applyQuaternion( iq ).toArray() ).setRotation( iq.multiply( b.q ).normalize().toArray() ); nodes.get( p ).addChild( nd ); } else { nd.setTranslation( b.p.toArray() ).setRotation( b.q.toArray() ); scene.addChild( nd ); }
	skin.addJoint( nd ); inv.push( ...M().compose( b.p, b.q, V( 1, 1, 1 ) ).invert().toArray() );

}
skin.setInverseBindMatrices( acc( 'MAT4', new Float32Array( inv ) ) );
for ( let i = 0; i < out.w.length; i += 4 ) { const s = out.w[ i ] + out.w[ i + 1 ] + out.w[ i + 2 ] + out.w[ i + 3 ] || 1; for ( let k = 0; k < 4; k ++ ) out.w[ i + k ] /= s; }
doc.createExtension( EXTTextureWebP ).setRequired( true );
const pic = doc.createTexture( 'artist' ).setMimeType( 'image/webp' ).setImage( await sharp( work + '/atlas.png' ).webp( { quality: 82 } ).toBuffer() );
const mat = doc.createMaterial( 'artist' ).setBaseColorTexture( pic ).setRoughnessFactor( 0.85 ).setMetallicFactor( 0 );
const pr = doc.createPrimitive().setMaterial( mat ).setIndices( acc( 'SCALAR', new Uint32Array( out.i ) ) ).setAttribute( 'POSITION', acc( 'VEC3', new Float32Array( out.p ) ) ).setAttribute( 'NORMAL', acc( 'VEC3', new Float32Array( out.n ) ) ).setAttribute( 'TEXCOORD_0', acc( 'VEC2', new Float32Array( out.u ) ) ).setAttribute( 'JOINTS_0', acc( 'VEC4', new Uint8Array( out.j ) ) ).setAttribute( 'WEIGHTS_0', acc( 'VEC4', new Float32Array( out.w ) ) );
scene.addChild( doc.createNode( 'artist' ).setMesh( doc.createMesh( 'artist' ).addPrimitive( pr ) ).setSkin( skin ) );
for ( const [ name, T ] of Object.entries( tracks ) ) {

	const an = doc.createAnimation( name ), t = acc( 'SCALAR', new Float32Array( T.t ) ), ch = ( node, path, type, arr ) => { const s = doc.createAnimationSampler().setInput( t ).setOutput( acc( type, arr ) ); an.addSampler( s ).addChannel( doc.createAnimationChannel().setTargetNode( node ).setTargetPath( path ).setSampler( s ) ); };
	for ( const [ n, a ] of T.q ) ch( nodes.get( n ), 'rotation', 'VEC4', new Float32Array( a.flatMap( q => q.normalize().toArray() ) ) );
	if ( T.hips ) ch( nodes.get( 'Hips' ), 'translation', 'VEC3', new Float32Array( T.hips.flatMap( p => p.toArray() ) ) );

}
await doc.transform( resample( { tolerance: 2e-3 } ), meshopt( { encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 } ) );
await io.write( OUT, doc );
let top = 0; for ( let i = 1; i < out.p.length; i += 3 ) top = Math.max( top, out.p[ i ] );
console.log( OUT, ( fs.statSync( OUT ).size / 1024 ).toFixed( 0 ) + ' KB,', out.i.length / 3, 'triangles,', out.p.length / 3, 'vertices, picture', ( pic.getImage().length / 1024 ).toFixed( 0 ), 'KB, tall', top.toFixed( 2 ), 'm' );
fs.copyFileSync( work + '/atlas.png', path.join( os.tmpdir(), 'artist-atlas.png' ) ); fs.rmSync( work, { recursive: true } );
