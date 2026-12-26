import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import DATA from './landmarks-data.json';
import { HAZE, lift } from './pakri.js';
import { cutMesh, passageCaps, boxBounds } from './passages.js';
import { stagger } from './reveal.js';
import { buildCloth } from './flags.js';
import { IDS, FAR_AT, LITE_AT } from './skyline-data.js'; // from there on src/skyline.js draws Tallinn's marks
export { onPiritaSild, clearAt, deckGone } from './landmarks-rules.js';

// Tallinn's landmarks (Martin's list, 22 Dec 2026): the measured shape of the photo model with clean materials (limestone, plaster, tiles, sheet
// metal, glass) and windows, doors and ornaments drawn where the photographs have them, instead of a grey block with a blurred photo on it.
// scripts/landmarks/build.py bakes them (public/landmarks/<id>.bin); here they are loaded, drawn and made solid. One draw for the body, one for the
// details near the car. Notes: .claude/rules/places/landmarks.md
const MAKE = 1500, NEAR = 330, DET = [ 330, 700 ], SHOW = 1500, FAR = 4300;
// the map's own blocks and photo walls there go (src/world.js); marked, so a landmark is not cut by its own outline
export const CUTS = DATA.flatMap( d => d.cut.map( c => Object.assign( [ 'P', 1000, ...c ], { lm: 1 } ) ) );

// the gap between Pirita sild's deck and its north-east bank (Martin, 23 Dec 2026: holes on the approaches): the slab's level, drawn by the landmark
export const abutment = ( x, z ) => { const u = ( x - 5163 ) * 0.711 - ( z + 3297 ) * 0.703, v = ( x - 5163 ) * 0.703 + ( z + 3297 ) * 0.711; return u > 53.5 && u < 64 && v > - 15.3 && v < 15.4 ? 5.585 - ( u - 53.5 ) * 0.009 : null; };

// lk = the material's kind (scripts/landmarks/build.py KIND)
const GLSL = `
float lmH( vec2 p ) { return fract( sin( dot( mod( p, 289.0 ), vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float lmN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( lmH( i ), lmH( i + vec2( 1, 0 ) ), f.x ), mix( lmH( i + vec2( 0, 1 ) ), lmH( i + vec2( 1, 1 ) ), f.x ), f.y ); }
varying vec3 vLmP; varying vec3 vLmN; varying float vLmK;`;
const LOOK = `
{
	vec3 n = normalize( vLmN ), t = abs( n.y ) > 0.995 ? vec3( 1, 0, 0 ) : normalize( vec3( n.z, 0.0, - n.x ) ), b = cross( n, t );
	vec2 q = vec2( dot( vLmP, t ), dot( vLmP, b ) );
	float k = floor( vLmK + 0.5 ), px = max( fwidth( q.x ), fwidth( q.y ) ), nearby = 1.0 - smoothstep( 0.06, 0.22, px );
	float big = lmN( q * vec2( 0.16, 0.11 ) ), mid = lmN( q * vec2( 0.9, 0.35 ) + 17.0 );
	if ( k == 0.0 ) diffuseColor.rgb *= 0.93 + 0.09 * big + 0.05 * mid; // plaster
	else if ( k == 1.0 ) { // limestone in courses
		float row = floor( q.y / 0.27 ), w = 0.45 + 0.35 * lmH( vec2( row, 3.0 ) ), c = q.x / w + lmH( vec2( row, 7.0 ) ) * 5.0; vec2 f = vec2( fract( c ) * w, fract( q.y / 0.27 ) * 0.27 );
		float joint = smoothstep( 0.0, 0.03, min( f.x, f.y ) ); diffuseColor.rgb *= mix( 1.0, ( 0.88 + 0.2 * lmH( vec2( floor( c ), row ) ) ) * ( 0.86 + 0.14 * joint ), nearby ) * ( 0.9 + 0.2 * big + 0.1 * mid );
	} else if ( k == 2.0 ) { // clay tiles
		float row = floor( q.y / 0.34 ), c = q.x / 0.24; float tone = 0.84 + 0.3 * lmH( vec2( floor( c ), row ) ), rib = 0.86 + 0.2 * sin( fract( c ) * 3.1416 ), lap = 0.72 + 0.28 * smoothstep( 0.0, 0.07, fract( q.y / 0.34 ) * 0.34 );
		diffuseColor.rgb *= mix( 1.0, tone * rib * lap * 1.05, nearby ) * ( 0.84 + 0.2 * big + 0.08 * mid );
	} else if ( k == 3.0 ) diffuseColor.rgb *= mix( 1.0, 0.82 + 0.2 * smoothstep( 0.0, 0.05, abs( fract( q.x / 0.6 ) - 0.5 ) * 0.6 ), nearby ) * ( 0.88 + 0.12 * big + 0.08 * mid ); // sheet metal, standing seams
	else if ( k == 4.0 ) { // glass: the sky and the street in it
		vec3 v = normalize( vLmP - cameraPosition + vLmO ), r = reflect( v, n ); float up = smoothstep( - 0.25, 0.5, r.y + 0.08 * ( lmN( q * 0.35 ) - 0.5 ) ), fr = 0.16 + 0.5 * pow( 1.0 - abs( dot( v, n ) ), 3.0 );
		diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.12, 0.13, 0.13 ), vec3( 0.42, 0.58, 0.74 ), up ), fr );
	} else if ( k == 9.0 ) { // a curtain wall: storeys of 3.4 m, panes of 1.35 m
		vec3 v = normalize( vLmP - cameraPosition + vLmO ), r = reflect( v, n ); vec2 f = vec2( fract( q.x / 1.35 ) * 1.35, fract( q.y / 3.4 ) * 3.4 ); float far1 = 1.0 - smoothstep( 0.25, 0.9, px );
		float fr = 0.2 + 0.45 * pow( 1.0 - abs( dot( v, n ) ), 2.5 ), up = smoothstep( - 0.3, 0.6, r.y + 0.25 * ( lmH( floor( vec2( q.x / 1.35, q.y / 3.4 ) ) ) - 0.5 ) );
		diffuseColor.rgb = mix( diffuseColor.rgb * mix( 1.0, 0.75 + 0.5 * lmH( floor( vec2( q.x / 1.35, q.y / 3.4 ) ) + 3.0 ), far1 ), mix( vec3( 0.10, 0.12, 0.13 ), vec3( 0.42, 0.58, 0.74 ), up ), fr );
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.20, 0.23, 0.25 ), far1 * max( 1.0 - smoothstep( 0.0, 0.05, f.x - 0.04 ), 0.75 * ( 1.0 - smoothstep( 0.55, 0.62, f.y ) ) ) );
	} else if ( k == 5.0 ) { // concrete in boards, weathered
		diffuseColor.rgb *= mix( 1.0, 0.9 + 0.1 * smoothstep( 0.0, 0.04, abs( fract( q.y / 1.2 ) - 0.5 ) * 1.2 ), nearby ) * ( 0.76 + 0.24 * big + 0.16 * lmN( q * vec2( 1.3, 0.12 ) ) );
	} else if ( k == 6.0 ) { // cut stone slabs
		float row = floor( q.y / 0.6 ), c = q.x / 1.2 + 0.5 * mod( row, 2.0 ); vec2 f = vec2( fract( c ) * 1.2, fract( q.y / 0.6 ) * 0.6 );
		diffuseColor.rgb *= mix( 1.0, ( 0.92 + 0.12 * lmH( vec2( floor( c ), row ) ) ) * ( 0.86 + 0.14 * smoothstep( 0.0, 0.03, min( f.x, f.y ) ) ), nearby ) * ( 0.92 + 0.1 * big );
	} else if ( k == 10.0 ) { // round logs, notched one over the other, grey with age (the Open Air Museum's farms, 26 Dec 2026)
		float row = floor( q.y / 0.26 ), f = fract( q.y / 0.26 ), g = lmH( vec2( row, 5.0 ) );
		diffuseColor.rgb *= mix( 1.0, ( 0.42 + 0.68 * sin( f * 3.1416 ) ) * ( 0.88 + 0.24 * g ), nearby ) * ( 0.84 + 0.22 * lmN( vec2( q.x * 0.5, row * 3.7 ) ) + 0.1 * mid );
	} else if ( k == 11.0 ) { // thatch: reed in courses, streaked down the slope, moss low down
		float fall = lmN( vec2( q.x * 9.0, q.y * 0.7 ) ), lay = fract( q.y / 0.55 + 0.25 * lmN( q * vec2( 0.8, 0.3 ) ) );
		diffuseColor.rgb *= ( 0.74 + 0.3 * big + 0.16 * mid ) * mix( 1.0, 0.8 + 0.3 * fall, nearby ) * mix( 1.0, 0.84 + 0.16 * smoothstep( 0.0, 0.3, lay ), nearby );
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.13, 0.17, 0.06 ), 0.4 * smoothstep( 0.52, 0.8, big ) );
	} else if ( k == 12.0 ) { // split shingles, laid over each other
		float row = floor( q.y / 0.3 ), c = q.x / 0.13 + lmH( vec2( row, 2.0 ) ) * 9.0;
		diffuseColor.rgb *= mix( 1.0, ( 0.8 + 0.34 * lmH( vec2( floor( c ), row ) ) ) * ( 0.66 + 0.34 * smoothstep( 0.0, 0.12, fract( q.y / 0.3 ) ) ), nearby ) * ( 0.84 + 0.2 * big + 0.1 * mid );
	} else if ( k == 13.0 ) { // weatherboards lying
		diffuseColor.rgb *= mix( 1.0, 0.72 + 0.28 * smoothstep( 0.0, 0.14, fract( q.y / 0.17 ) ), nearby ) * ( 0.92 + 0.1 * big );
	} else if ( k == 14.0 ) { // brick: courses near by, burnt darker here and there (the power station's chimney)
		float row = floor( q.y / 0.085 ), c = q.x / 0.27 + 0.5 * mod( row, 2.0 ); vec2 f = vec2( fract( c ) * 0.27, fract( q.y / 0.085 ) * 0.085 );
		diffuseColor.rgb *= mix( 1.0, ( 0.74 + 0.46 * lmH( vec2( floor( c ), row ) ) ) * ( 0.8 + 0.2 * smoothstep( 0.0, 0.012, min( f.x, f.y ) ) ), nearby ) * ( 0.84 + 0.18 * big + 0.12 * lmN( q * vec2( 0.7, 2.2 ) ) );
	} else if ( k == 15.0 ) diffuseColor.rgb *= 0.93 + 0.1 * mid + 0.04 * nearby * lmN( q * 7.0 ); // a room under a roof: see material()
	else if ( k == 8.0 ) diffuseColor.rgb *= 0.7 + 0.35 * lmN( q * vec2( 1.1, 0.9 ) ) + 0.25 * nearby * ( lmN( q * 9.0 ) - 0.5 ); // grass and earth on a roof
}`;
// One material, one program for every landmark (24 Dec 2026). It was a material a landmark and a program for every height of foot (6, 12, 30, 60 m ...):
// driving into the centre compiled five nearly equal long shaders one after another, and Martin's card stood still for 1.8 and 6.5 s at Viru. The
// landmark's own place comes from its matrix, its foot (metres over the sea where the haze starts, 0 = the city's own haze) with every corner (lk.y).
let MAT = null;
export function material() {

	if ( MAT ) return MAT;
	const m = MAT = new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide } );
	m.onBeforeCompile = s => {

		lift( s, 0.2 );
		s.vertexShader = s.vertexShader.replace( '#include <common>', '#include <common>\nattribute vec2 lk; varying vec3 vLmP; varying vec3 vLmN; varying float vLmK; varying vec3 vLmO; varying float vLmF;' ).replace( '#include <begin_vertex>', '#include <begin_vertex>\nvLmP = position; vLmN = normal; vLmK = lk.x; vLmF = lk.y; vLmO = modelMatrix[ 3 ].xyz;' );
		s.fragmentShader = s.fragmentShader.replace( '#include <common>', '#include <common>\nvarying vec3 vLmO; varying float vLmF;' + GLSL ).replace( '#include <color_fragment>', '#include <color_fragment>' + LOOK ).replace( '#include <opaque_fragment>', 'if ( vLmK > 14.5 ) outgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>' ); // (kind 15: lamps, not the sun)
		if ( THREE.ShaderChunk.fog_fragment.includes( 'aerTint' ) ) s.fragmentShader = s.fragmentShader.replace( '#include <fog_fragment>', 'if ( vLmF < 0.5 ) {\n#include <fog_fragment>\n} else {' + HAZE( 'vLmF' ) + '}' );

	};
	m.customProgramCacheKey = () => 'landmark';
	return m;

}

// a baked landmark -> [ body, details ]: { pos, nrm, col, lk, index }; positions round the landmark's own origin
export function parse( buf ) {

	const H = new Uint32Array( buf, 0, 6 ), out = []; let o = 24;
	for ( const [ nv, ni ] of [ [ H[ 1 ], H[ 2 ] ], [ H[ 3 ], H[ 4 ] ] ] ) {

		const p = new Int16Array( buf, o, nv * 4 ); o += nv * 8;
		const n = new Int8Array( buf, o, nv * 4 ); o += nv * 4;
		const c = new Uint8Array( buf, o, nv * 4 ); o += nv * 4;
		const wide = nv > 65535, index = wide ? new Uint32Array( buf, o, ni ) : new Uint16Array( buf, o, ni ); o += ni * ( wide ? 4 : 2 ); o = ( o + 3 ) & ~ 3;
		const pos = new Float32Array( nv * 3 ), nrm = new Float32Array( nv * 3 ), col = new Float32Array( nv * 3 ), lk = new Float32Array( nv ), k = new THREE.Color();
		for ( let i = 0; i < nv; i ++ ) { for ( let j = 0; j < 3; j ++ ) { pos[ i * 3 + j ] = p[ i * 4 + j ] / 100; nrm[ i * 3 + j ] = n[ i * 4 + j ] / 127; } k.setRGB( c[ i * 4 ] / 255, c[ i * 4 + 1 ] / 255, c[ i * 4 + 2 ] / 255, THREE.SRGBColorSpace ); col.set( [ k.r, k.g, k.b ], i * 3 ); lk[ i ] = c[ i * 4 + 3 ]; }
		out.push( { pos, nrm, col, lk, index } );

	}
	return out;

}
export function geometry( m, foot = 0 ) {

	const g = new THREE.BufferGeometry(), N = Int8Array.from( m.nrm, v => Math.round( v * 127 ) ), C = Uint16Array.from( m.col, v => Math.round( v * 65535 ) );
	g.setAttribute( 'position', new THREE.BufferAttribute( m.pos, 3 ) ); g.setAttribute( 'normal', new THREE.BufferAttribute( N, 3, true ) ); g.setAttribute( 'color', new THREE.BufferAttribute( C, 3, true ) );
	g.setAttribute( 'lk', new THREE.BufferAttribute( Uint8Array.from( { length: m.lk.length * 2 }, ( _, i ) => i & 1 ? foot : m.lk[ i >> 1 ] ), 2 ) ); g.setIndex( new THREE.BufferAttribute( m.index, 1 ) ); g.computeBoundingSphere();
	return g;

}

// a sign that turns on its mast (Kaubamaja's on Gonsiori): p = the outline ( right, up ), t thick, one round in `turn` seconds. One draw, white and lit
function turningSign( s, d ) {

	const sh = new THREE.Shape(); for ( let i = 0; i < s.p.length; i += 2 ) i ? sh.lineTo( s.p[ i ], s.p[ i + 1 ] ) : sh.moveTo( s.p[ 0 ], s.p[ 1 ] );
	const g = new THREE.ExtrudeGeometry( sh, { depth: s.t, bevelEnabled: false, curveSegments: 1 } ); g.translate( 0, 0, - s.t / 2 );
	const o = new THREE.Mesh( g, new THREE.MeshLambertMaterial( { color: 0xffffff, emissive: 0x6a6a6a } ) );
	o.position.set( s.x - d.x, s.y, s.z - d.z ); o.userData.sh = 1; return o;

}

export class Landmarks {

	constructor( world, scene ) {

		this.world = world; this.scene = scene; this.lite = false;
		this.items = DATA.map( d => ( { ...d, state: 0, tries: 0 } ) );
		// a mesh of nothing, so the shader is compiled with the rest behind the loading screen (main.js warmUp( scene )), wherever the drive starts
		const seed = new THREE.Mesh( geometry( { pos: new Float32Array( 9 ), nrm: new Float32Array( 9 ), col: new Float32Array( 9 ), lk: [ 0, 0, 0 ], index: new Uint16Array( [ 0, 1, 2 ] ) } ), material() ); seed.visible = false; seed.receiveShadow = true; seed.userData.sh = 1; scene.add( seed );
		this.hook();

	}

	shows( id ) { const d = this.by || ( this.by = new Map( this.items.map( q => [ q.id, q ] ) ) ), q = d.get( id ); return !! q && q.state === 2 && q.group.visible; }
	pending( x, z ) { return this.items.some( d => d.state < 2 && Math.hypot( x - d.x, z - d.z ) < NEAR + d.r ); }

	update( dt, x, z ) {

		for ( const d of this.items ) {

			const l = Math.hypot( x - d.x, z - d.z ) - d.r;
			if ( d.state === 0 && l < MAKE && this.world.manifest && this.world.manifest.passages ) { d.state = 1; this.build( d ).catch( e => { console.warn( 'landmark', d.id, e ); d.tries ++; setTimeout( () => { d.state = 0; }, 4000 * d.tries ); } ); }
			if ( d.state !== 2 ) continue;
			d.group.visible = l < ( IDS.has( d.id ) ? this.lite ? LITE_AT : FAR_AT : d.foot && ! this.lite ? FAR : this.lite ? 700 : SHOW );
			if ( d.det ) d.det.visible = l < DET[ this.lite ? 0 : 1 ];
			if ( d.turn && d.group.visible ) { d.turn.visible = l < DET[ 1 ]; d.turn.rotation.y += dt * 2 * Math.PI / d.spin.turn; }

		}

	}

	async build( d ) {

		const r = await fetch( './landmarks/' + d.id + '.bin?v=' + d.v );
		if ( ! r.ok ) throw new Error( d.id + ' ' + r.status );
		const [ body, det ] = parse( await r.arrayBuffer() );
		// the streets that run through a landmark (a gate, an arcade) stay open
		const bx = this.world.manifest.passages.filter( b => { if ( b.lm ) return false; const q = boxBounds( b ); return q[ 1 ] > d.x - d.r && q[ 0 ] < d.x + d.r && q[ 3 ] > d.z - d.r && q[ 2 ] < d.z + d.r; } )
			.map( b => b.length === 9 && typeof b[ 0 ] === 'number' ? Object.assign( b.slice(), { 4: b[ 4 ] - 1.2, 5: b[ 5 ] + 1.2 } ) : b ); // 1.2 m longer both ways: the photo model's wall stands a little in front of the map's block (Suur Rannavärav stayed shut)
		const g = body.index.length ? geometry( this.open( body, bx, d, true ), d.foot ) : null, at = new THREE.Vector3( d.x, 0, d.z ), m = material();
		const group = d.group = new THREE.Group(); group.position.copy( at );
		const add = ( geo, shade ) => { const o = new THREE.Mesh( geo, m ); o.castShadow = shade; o.receiveShadow = true; if ( ! shade ) o.userData.sh = 1; group.add( o ); return o; };
		if ( g ) add( g, true ); if ( det.index.length ) d.det = add( geometry( this.open( det, bx, d, false ), d.foot ), false );
		if ( d.flags ) { const c = buildCloth( d.flags.map( f => ( { ...f, x: f.x - d.x, z: f.z - d.z } ) ) ); group.add( c ); } // the flags on its poles
		if ( d.spin ) { d.turn = turningSign( d.spin, d ); group.add( d.turn ); }
		group.updateMatrixWorld( true );
		if ( ! g ) { group.visible = false; this.scene.add( group ); stagger( group ); d.state = 2; return; } // water only: nothing solid
		const sg = new THREE.BufferGeometry(); sg.setAttribute( 'position', new THREE.BufferAttribute( d.floor ? g.attributes.position.array.map( ( v, i ) => i % 3 === 1 && Math.abs( v - d.floor + 0.1 ) < 0.02 ? v - 0.7 : v ) : g.attributes.position.array, 3 ) ); sg.setIndex( new THREE.BufferAttribute( d.floor ? this.walls( g, d.floor ) : g.index.array.slice(), 1 ) );
		d.bvh = new MeshBVH( sg ); sg.boundsTree = d.bvh; sg.computeBoundingBox(); d.box = sg.boundingBox;
		d.solid = new THREE.Mesh( sg, new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ) ); d.solid.position.copy( at ); d.solid.updateMatrixWorld();
		group.visible = false; this.scene.add( group ); stagger( group ); d.state = 2;

	}

	// a landmark with a floor to drive on (`floor`: 0.1 m over it): what faces up there is the ground's business, a car's spheres would stick to it; and the walls that end at
	// the floor end 0.7 m lower for a car, or it would be thrown up where it crosses an edge to the next bridge
	walls( g, top ) {

		const I = g.index.array, P = g.attributes.position.array, N = g.attributes.normal, K = [];
		for ( let i = 0; i < I.length; i += 3 ) if ( ! ( N.getY( I[ i ] ) > 0.9 && Math.max( P[ I[ i ] * 3 + 1 ], P[ I[ i + 1 ] * 3 + 1 ], P[ I[ i + 2 ] * 3 + 1 ] ) < top ) ) K.push( I[ i ], I[ i + 1 ], I[ i + 2 ] );
		return I.constructor.from( K );

	}

	open( m, boxes, d, caps ) {

		if ( ! boxes.length || d.whole ) return m; // `whole`: it draws its own way through (Järve keskus' car park), the map's passage is not cut
		const pos = m.pos.slice(); for ( let i = 0; i < pos.length; i += 3 ) { pos[ i ] += d.x; pos[ i + 2 ] += d.z; }
		const c = cutMesh( { pos, attrs: [ m.nrm, m.col, m.lk ], index: m.index }, boxes );
		if ( ! c ) return m;
		const P = Array.from( c.pos ), N = Array.from( c.attrs[ 0 ] ), K = Array.from( c.attrs[ 1 ] ), L = Array.from( c.attrs[ 2 ] ), I = Array.from( c.index );
		if ( caps ) for ( const q of passageCaps( c.cut, () => 'a' ) ) { const b = P.length / 3, [ a, e, f ] = q.pts, n = new THREE.Vector3( e[ 0 ] - a[ 0 ], e[ 1 ] - a[ 1 ], e[ 2 ] - a[ 2 ] ).cross( new THREE.Vector3( f[ 0 ] - a[ 0 ], f[ 1 ] - a[ 1 ], f[ 2 ] - a[ 2 ] ) ).normalize(); for ( const p of q.pts ) { P.push( ...p ); N.push( n.x, n.y, n.z ); K.push( 0.42, 0.4, 0.36 ); L.push( 0 ); } I.push( b, b + 1, b + 2, b, b + 2, b + 3 ); }
		for ( let i = 0; i < P.length; i += 3 ) { P[ i ] -= d.x; P[ i + 2 ] -= d.z; }
		return { pos: Float32Array.from( P ), nrm: N, col: K, lk: L, index: Uint32Array.from( I ) };

	}

	hook() {

		{

			const W = this.world, ground = W.ground.bind( W );
			W.ground = ( x, z, yRef ) => { const y = ground( x, z, yRef ); if ( y > 5.2 || x < 5190 || x > 5225 || z < - 3355 || z > - 3322 ) return y; const a = abutment( x, z ); return a !== null && ! ( yRef < a - 1.5 ) && y < a - 0.12 ? a : y; };

		}
		const W = this.world, closest = W.closest.bind( W ), raycast = W.raycast.bind( W ), tmp = {}, q = new THREE.Vector3(), ray = new THREE.Raycaster();
		const near = ( d, p, r ) => d.state === 2 && d.box && Math.abs( p.x - d.x ) < d.r + r && Math.abs( p.z - d.z ) < d.r + r && d.box.distanceToPoint( q.set( p.x - d.x, p.y, p.z - d.z ) ) <= r;
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			for ( const d of this.items ) {

				const r = best ? best.distance : maxD; if ( ! near( d, p, r ) ) continue;
				const h = d.bvh.closestPointToPoint( q, tmp, 0, r );
				if ( h && h.distance < r ) { const point = h.point.clone(); point.x += d.x; point.z += d.z; best = { point, distance: h.distance }; if ( target ) target.copy( point ); }

			}
			return best;

		};
		W.raycast = ( origin, dir, far ) => {

			let best = raycast( origin, dir, far );
			for ( const d of this.items ) {

				if ( ! near( d, origin, far ) ) continue;
				ray.set( origin, dir ); ray.far = best ? best.distance : far; ray.firstHitOnly = true;
				const h = ray.intersectObject( d.solid, false ); if ( h.length && ( ! best || h[ 0 ].distance < best.distance ) ) best = h[ 0 ];

			}
			return best;

		};

	}

}
