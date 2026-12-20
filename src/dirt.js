import * as THREE from 'three';

// Dirt on the player's car (Martin, 18 Dec 2026: "the car gets dirty as you drive and you go and wash it", a cosmetic
// mechanic like the fuel tank; see .claude/rules/carwash.md). Handling never reads it.
//
//   - How dirty: one number a car (0 clean .. 1 as dirty as it gets) and the colour of what is on it, kept per car id in the
//     browser (store `dirt1`), like the tank. Asphalt and paving dirty it slowly (DIRT_M metres to full), gravel, grass,
//     sand and earth several times faster (RATE, by the surface code of world.surface under the wheels).
//   - How it looks: no textures. Every opaque material of the driven car gets a few lines in its shader: the dirt sits low
//     first (sills, behind the wheels, the tail), climbs with the level and never quite reaches the roof; value noise breaks
//     it up. It takes the paint's shine away (roughness up, clearcoat and metal down). Transparent parts (the glazing of
//     the models, lamp glows) are left alone.
//   - The wash mask: a 64 x 32 texture over the car (along it, and unrolled across it from the left sill over the roof to the
//     right sill) that multiplies the dirt. The pressure gun of a self-service wash rubs it out where it points (spray()),
//     the brushes of a drive-through wipe it from nose to tail (wipe()).
// Only the car the player drives has it: parked cars, other players' cars and the garage's car are never dirty.

export const DIRT_M = 50000; // metres of asphalt from clean to as dirty as it gets (Martin: 70 km was too slow, 25 km too fast; 20 Dec: half as fast, 50 km)
// world.surface: 0 grass, 1 asphalt, 2 paving, 3 gravel road, 4 setts, 5 sand or earth road, 6 grass track, 7 hard ground
const RATE = [ 6, 1, 1, 5, 1, 8, 6, 1.5 ];
// what each surface leaves on the car: grey road film, light gravel dust, brown mud, pale sand (linear-ish sRGB)
const TONE = [ [ 0.2, 0.15, 0.09 ], [ 0.3, 0.29, 0.27 ], [ 0.3, 0.29, 0.27 ], [ 0.46, 0.42, 0.35 ], [ 0.3, 0.29, 0.27 ], [ 0.5, 0.42, 0.29 ], [ 0.2, 0.15, 0.09 ], [ 0.36, 0.34, 0.3 ] ];
// what a hit leaves, by vehicle.hitKind: [ how much at a middling hit, its colour ]. A tree is bark, leaves and earth; wood is
// fences and benches (all halved 20 Dec with DIRT_M); a wall is plaster dust; the rest (posts, rails, shelters, boards, parked cars) a little grey.
const HIT = { tree: [ 0.04, [ 0.19, 0.16, 0.08 ] ], wood: [ 0.03, [ 0.24, 0.18, 0.11 ] ], wall: [ 0.025, [ 0.44, 0.42, 0.39 ] ], rail: [ 0.0125, [ 0.3, 0.29, 0.27 ] ], metal: [ 0.01, [ 0.3, 0.29, 0.27 ] ],
	glass: [ 0.01, [ 0.3, 0.29, 0.27 ] ], plastic: [ 0.01, [ 0.3, 0.29, 0.27 ] ], car: [ 0.015, [ 0.3, 0.29, 0.27 ] ], robot: [ 0.015, [ 0.3, 0.29, 0.27 ] ], ground: [ 0.025, [ 0.2, 0.15, 0.09 ] ] };
const MW = 64, MH = 32;

const GLSL_V = `
uniform mat4 uDirtInv; varying vec3 vDirtP;`;
const GLSL_F = `
uniform vec4 uDirt; uniform vec4 uDirtBox; uniform sampler2D uDirtMask; varying vec3 vDirtP; float gDirt = 0.0;
float dirtHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float dirtNoise( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( mix( dirtHash( i ), dirtHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( dirtHash( i + vec3( 0, 1, 0 ) ), dirtHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
		mix( mix( dirtHash( i + vec3( 0, 0, 1 ) ), dirtHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( dirtHash( i + vec3( 0, 1, 1 ) ), dirtHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
vec2 dirtUV( vec3 p ) { float s = clamp( 0.5 * abs( p.x ) * uDirtBox.z + 0.5 * ( 1.0 - p.y * uDirtBox.w ), 0.0, 1.0 );
	return vec2( clamp( ( p.z - uDirtBox.x ) * uDirtBox.y, 0.0, 1.0 ), 0.5 + 0.5 * sign( p.x ) * s ); }`;
const GLSL_COL = `
if ( uDirt.a > 0.004 ) {
	float dh = clamp( vDirtP.y * uDirtBox.w, 0.0, 1.0 ), dz = ( vDirtP.z - uDirtBox.x ) * uDirtBox.y;
	float dn = dirtNoise( vDirtP * 5.0 ) * 0.65 + dirtNoise( vDirtP * 19.0 ) * 0.35;
	// low first; the tail and the flanks behind the wheels take more than the nose and the roof
	float dk = uDirt.a * ( 1.5 - 1.75 * dh ) + uDirt.a * uDirt.a * 0.3 + uDirt.a * 0.3 * smoothstep( 0.45, 0.0, dz ) * ( 1.0 - dh * 0.6 );
	dk = clamp( dk * ( 0.5 + 0.95 * dn ), 0.0, 0.88 ) * texture2D( uDirtMask, dirtUV( vDirtP ) ).r;
	gDirt = dk;
	diffuseColor.rgb = mix( diffuseColor.rgb, uDirt.rgb * ( 0.82 + 0.36 * dn ), dk );
}`;

export class Dirt {

	constructor( store ) {

		this.store = store;
		this.all = store.get( 'dirt1', {} ) || {};
		this.id = null; this.lvl = 0; this.col = [ 0.3, 0.29, 0.27 ];
		this.saved = 0; this.shown = true; this.warned = false;
		this.mask = new Uint8Array( MW * MH ).fill( 255 );
		this.tex = new THREE.DataTexture( this.mask, MW, MH, THREE.RedFormat ); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
		this.U = { uDirt: { value: new THREE.Vector4( 0.3, 0.29, 0.27, 0 ) }, uDirtBox: { value: new THREE.Vector4( - 2.2, 1 / 4.4, 1 / 0.9, 1 / 1.4 ) }, uDirtInv: { value: new THREE.Matrix4() }, uDirtMask: { value: this.tex } };
		this.box = new THREE.Box3( new THREE.Vector3( - 0.9, 0, - 2.2 ), new THREE.Vector3( 0.9, 1.4, 2.2 ) ); // the car in its own frame (attach measures it)
		this.car = null;

	}

	// the car the player drives now: its saved dirt
	setCar( id ) {

		this.save( true );
		this.id = id;
		const s = this.all[ id ];
		if ( Array.isArray( s ) && Number.isFinite( s[ 0 ] ) ) { this.lvl = Math.max( 0, Math.min( 1, s[ 0 ] ) ); this.col = [ s[ 1 ], s[ 2 ], s[ 3 ] ].map( v => Number.isFinite( v ) ? v : 0.3 ); } else { this.lvl = 0; this.col = [ 0.3, 0.29, 0.27 ]; }
		this.saved = this.lvl; this.warned = this.lvl > 0.85;
		this.mask.fill( 255 ); this.tex.needsUpdate = true;

	}

	// a freshly built car (main.js makeCar): the dirt goes into the shaders of its opaque materials
	attach( car ) {

		this.car = car;
		const U = this.U, seen = new Set();
		car.root.updateMatrixWorld( true );
		const inv = new THREE.Matrix4().copy( car.root.matrixWorld ).invert(), b = new THREE.Box3(), bb = new THREE.Box3(), m = new THREE.Matrix4();
		car.root.traverse( o => {

			if ( ! o.isMesh || o === car.shadow ) return;
			for ( const mat of Array.isArray( o.material ) ? o.material : [ o.material ] ) {

				if ( ! mat || seen.has( mat ) || ! mat.isMeshStandardMaterial || mat.transparent || mat.opacity < 1 || /glass|window|klaas|lens|light|lamp/i.test( mat.name || '' ) || ( mat.roughness <= 0.12 && mat.color.r + mat.color.g + mat.color.b < 0.25 ) ) continue; // (dark and mirror smooth: glazing painted as a solid)
				seen.add( mat );
				const before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
				mat.onBeforeCompile = ( sh, r ) => {

					if ( before ) before.call( mat, sh, r );
					Object.assign( sh.uniforms, U );
					sh.vertexShader = sh.vertexShader.replace( '#include <common>', '#include <common>' + GLSL_V ).replace( '#include <project_vertex>', 'vDirtP = ( uDirtInv * modelMatrix * vec4( transformed, 1.0 ) ).xyz;\n#include <project_vertex>' );
					sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>' + GLSL_F ).replace( '#include <color_fragment>', '#include <color_fragment>' + GLSL_COL )
						.replace( '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.96, gDirt );' )
						.replace( '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - gDirt;' )
						.replace( '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - 0.7 * gDirt;' )
						.replace( '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - gDirt;\n#endif' );

				};
				mat.customProgramCacheKey = () => key + '|dirt';
				mat.needsUpdate = true;

			}

			// the car's box in its own frame (the body only: wheels in their arches do not widen it by much)
			if ( o.geometry ) { if ( ! o.geometry.boundingBox ) o.geometry.computeBoundingBox(); bb.copy( o.geometry.boundingBox ).applyMatrix4( m.multiplyMatrices( inv, o.matrixWorld ) ); if ( bb.max.y - bb.min.y < 4 && bb.max.z - bb.min.z < 9 ) b.union( bb ); }

		} );
		if ( ! b.isEmpty() ) { this.box.copy( b ); this.box.min.y = Math.max( 0, b.min.y ); U.uDirtBox.value.set( b.min.z, 1 / Math.max( 1, b.max.z - b.min.z ), 1 / Math.max( 0.4, Math.max( b.max.x, - b.min.x ) ), 1 / Math.max( 0.6, b.max.y ) ); }
		this.push();

	}

	push() { const u = this.U.uDirt.value; u.set( this.col[ 0 ], this.col[ 1 ], this.col[ 2 ], this.shown ? this.lvl : 0 ); }

	// every frame: the car's frame for the shader
	frame() { if ( this.car ) this.U.uDirtInv.value.copy( this.car.root.matrixWorld ).invert(); }

	// metres driven with the wheels on surface `surf`; returns true the first time the car is as good as fully dirty
	add( metres, surf ) {

		const r = RATE[ surf ] ?? 1, d = metres * r / DIRT_M;
		if ( d <= 0 || this.lvl >= 1 ) return false;
		// what is new mixes into what is on the car; a little dirt on a clean car takes the new colour at once
		const T = TONE[ surf ] || TONE[ 1 ], k = d / ( this.lvl + d ) * ( r > 1 ? 1 : 0.6 );
		for ( let i = 0; i < 3; i ++ ) this.col[ i ] += ( T[ i ] - this.col[ i ] ) * Math.min( 1, k );
		this.lvl = Math.min( 1, this.lvl + d );
		this.push(); this.save();
		if ( this.lvl > 0.85 && ! this.warned ) { this.warned = true; return true; }
		return false;

	}

	// a hit (main.js, the rising edge of vehicle.impact): driving through trees, fences, benches, posts and into walls leaves its
	// own dirt at once, more for a harder hit. Returns like add().
	bump( kind, impact ) {

		const H = HIT[ kind ] || HIT.metal, d = H[ 0 ] * ( 0.5 + Math.min( 1, impact ) );
		if ( this.lvl >= 1 ) return false;
		const k = Math.min( 1, d / ( this.lvl + d ) );
		for ( let i = 0; i < 3; i ++ ) this.col[ i ] += ( H[ 1 ][ i ] - this.col[ i ] ) * k;
		this.lvl = Math.min( 1, this.lvl + d );
		this.push(); this.save( true );
		if ( this.lvl > 0.85 && ! this.warned ) { this.warned = true; return true; }
		return false;

	}

	save( now ) {

		if ( ! this.id || ( ! now && Math.abs( this.lvl - this.saved ) < 0.01 ) || this.lvl === this.saved ) return;
		this.saved = this.lvl;
		if ( this.lvl <= 0 ) delete this.all[ this.id ]; else this.all[ this.id ] = [ + this.lvl.toFixed( 3 ), ...this.col.map( v => + v.toFixed( 3 ) ) ];
		this.store.set( 'dirt1', this.all );

	}

	// how much of the dirt the mask still lets through (1: nothing washed yet)
	left() { let s = 0; for ( let i = 0; i < this.mask.length; i ++ ) s += this.mask[ i ]; return s / ( this.mask.length * 255 ); }

	// clean, all of it
	clean() { this.lvl = 0; this.warned = false; this.mask.fill( 255 ); this.tex.needsUpdate = true; this.push(); this.save( true ); }

	// a wash left half done: what the mask still holds stays on the car, spread evenly again
	settle() { this.lvl *= this.left(); if ( this.lvl < 0.03 ) this.lvl = 0; this.warned = this.lvl > 0.85; this.mask.fill( 255 ); this.tex.needsUpdate = true; this.push(); this.save( true ); }

	// the gun: a point in the car's frame, a radius in metres, how hard (0..1 of the dirt gone this call)
	spray( p, radius, k ) {

		const B = this.U.uDirtBox.value, uv = ( x, y, z ) => { const s = Math.max( 0, Math.min( 1, 0.5 * Math.abs( x ) * B.z + 0.5 * ( 1 - y * B.w ) ) ); return [ Math.max( 0, Math.min( 1, ( z - B.x ) * B.y ) ) * MW, ( 0.5 + 0.5 * Math.sign( x || 1 ) * s ) * MH ]; };
		const [ cu, cv ] = uv( p.x, p.y, p.z ), ru = radius * B.y * MW, rv = radius * 0.5 * ( B.z + B.w ) * 0.5 * MH + 0.8;
		let any = false;
		for ( let v = Math.max( 0, Math.floor( cv - rv ) ); v <= Math.min( MH - 1, Math.ceil( cv + rv ) ); v ++ ) for ( let u = Math.max( 0, Math.floor( cu - ru ) ); u <= Math.min( MW - 1, Math.ceil( cu + ru ) ); u ++ ) {

			const d = Math.hypot( ( u + 0.5 - cu ) / ru, ( v + 0.5 - cv ) / rv );
			if ( d >= 1 ) continue;
			const i = v * MW + u, n = Math.max( 0, this.mask[ i ] - 255 * k * ( 1 - d * d ) );
			if ( n !== this.mask[ i ] ) { this.mask[ i ] = n; any = true; }

		}

		if ( any ) this.tex.needsUpdate = true;

	}

	// the brushes: everything ahead of `f` (0 nose .. 1 tail, along the car) is clean
	wipe( f ) {

		const u1 = Math.round( ( 1 - Math.max( 0, Math.min( 1, f ) ) ) * MW );
		for ( let v = 0; v < MH; v ++ ) for ( let u = u1; u < MW; u ++ ) this.mask[ v * MW + u ] = 0;
		this.tex.needsUpdate = true;

	}

	// the garage and the menus show the car clean
	show( on ) { if ( this.shown !== on ) { this.shown = on; this.push(); } }

}
