import * as THREE from 'three';
import { Screen } from './windscreen.js';

// Dirt on the player's car (Martin, 18 Dec 2026: "the car gets dirty as you drive and you go and wash it", a cosmetic
// mechanic like the fuel tank; see .claude/rules/carwash.md). Handling never reads it.
//
//   - How dirty: three layers a car (0..1 each, together never over 1), by the surface under the wheels (25 Dec 2026, Martin:
//     "different surfaces should bring different dirt"): `film` the grey road film of asphalt, low on the flanks and the
//     tail and never more than FILM_CAP; `dust` of gravel and sand, pale, all over; `mud` of grass and earth, brown splashes
//     that start round the wheel arches and at the tail and climb. `lvl` is their sum (achievements, washes, the menu).
//     Kept per car id in the browser (store `dirt1`), like the tank.
//   - The wheels have layers of their own (`wh`): dirty within a few hundred metres off the road, and they throw it off
//     again on asphalt. Their dirt is drawn in the wheel's own frame, so it goes round with the wheel; at speed it blurs to rings.
//   - Fresh mud is wet (dark, shiny) and dries in about a minute (`wet`).
//   - The windscreen: src/windscreen.js.
//   - How it looks: no textures. Every opaque material of the driven car gets a few lines in its shader. Dirt takes the
//     paint's shine away (roughness up, clearcoat and metal down).
//   - The wash mask: a 64 x 32 texture over the car (along it, and unrolled across it from the left sill over the roof to the
//     right sill) that multiplies the dirt. The pressure gun of a self-service wash rubs it out where it points (spray()),
//     the brushes of a drive-through wipe it from nose to tail (wipe()).
//   - The cabin stays clean, always (Martin, 20 Dec 2026). Many models share one material between the body and the cabin, so
//     names cannot tell them apart: attach() measures the car's outer skin, glass included, from the sides, from above and
//     from behind (hullOf), and the shader leaves out what lies under that skin or is the skin seen from inside.
// Only the car the player drives has it: parked cars, other players' cars and the garage's car are never dirty.

export const GLOSS_M = 3000, GLOSS_FADE = 800; // a waxed car (the coin wash's Läige) shines for three kilometres, fading over the last 800 m
export const FILM_CAP = 0.4; // asphalt alone never makes a car dirtier than this: grey sills and tail (Martin, 25 Dec 2026: "on asphalt maybe only the sides")
export const DIRT_M = 160000; // metres of asphalt to a full film at the first metre's rate; it slows towards FILM_CAP (70 km at first, then 25, 50, 83: "still too fast" each time, also on 25 Dec)
// world.surface: 0 grass, 1 asphalt, 2 paving, 3 gravel road, 4 setts, 5 sand or earth road, 6 grass track, 7 hard ground.
// SOFT: metres to full, how that splits into dust and mud, how yellow the dust is (0 gravel .. 1 sand)
export const SOFT = { 0: [ 14000, 0, 1, 0 ], 3: [ 17000, 1, 0, 0 ], 5: [ 10000, 0.7, 0.3, 1 ], 6: [ 14000, 0, 1, 0 ], 7: [ 40000, 1, 0, 0.3 ] };
// what a hit leaves, by vehicle.hitKind: how much at a middling hit, in which layer. A tree is bark, leaves and earth; wood is
// fences and benches; a wall is plaster dust; the rest (posts, rails, shelters, boards, parked cars) a little grey.
const HIT = { tree: [ 0.024, 'mud' ], wood: [ 0.018, 'mud' ], wall: [ 0.015, 'dust' ], rail: [ 0.0075, 'film' ], metal: [ 0.006, 'film' ], glass: [ 0.006, 'film' ], plastic: [ 0.006, 'film' ], car: [ 0.009, 'film' ], robot: [ 0.009, 'film' ], ground: [ 0.015, 'mud' ] };
const LAYERS = [ 'film', 'dust', 'mud' ], c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
// an open cockpit has no skin over it: its materials by name
const OPEN = { f108: /^(cockpit|steeringwheel|backsteer)$/ };
export const MW = 64, MH = 32;

// the outer skin: one 8 bit texture of three views in the body's frame. Side (z, y): how far out |x| the car reaches;
// above (z, |x|): how high; behind (|x|, y): how far back.
const HZ = 96, HY = 40, HX = 24, HW = HZ + HX, HH = HY + HX, TOPY = 1.8, TOPX = 1.2, LEN = 6;

const GLSL_V = `
uniform mat4 uDirtInv; uniform mat4 uDirtBody; varying vec3 vDirtP; varying vec3 vDirtB;`;
// a wheel: the point in the frame that turns with it. Which of the four, by where it is in the body (front / rear, left / right)
const GLSL_VW = `
uniform mat4 uDirtWh[ 4 ]; uniform vec4 uDirtOm; uniform vec4 uDirtCab; varying vec3 vDirtW; varying float vDirtBlur;`;
const GLSL_VW2 = `
int dwi = ( abs( vDirtB.z - uDirtCab.z ) < abs( vDirtB.z - uDirtCab.w ) ? 0 : 2 ) + ( vDirtB.x > 0.0 ? 0 : 1 );
vDirtW = ( uDirtWh[ dwi ] * vec4( vDirtB, 1.0 ) ).xyz; vDirtBlur = smoothstep( 14.0, 55.0, abs( uDirtOm[ dwi ] ) );`;
const GLSL_F = `
uniform vec4 uDirt; uniform vec4 uDirtLay; uniform vec4 uDirtWheel; uniform vec4 uDirtFx; uniform vec4 uDirtGlow; uniform vec4 uDirtBox; uniform sampler2D uDirtMask; varying vec3 vDirtP; varying vec3 vDirtB; float gDirt = 0.0; float gFoam = 0.0; float gWax = 0.0; float gWet = 0.0;
uniform float uDirtHull; uniform float uDirtSeat; uniform vec4 uDirtCab; uniform sampler2D uDirtSkin;
float dirtHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float dirtNoise( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( mix( dirtHash( i ), dirtHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( dirtHash( i + vec3( 0, 1, 0 ) ), dirtHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
		mix( mix( dirtHash( i + vec3( 0, 0, 1 ) ), dirtHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( dirtHash( i + vec3( 0, 1, 1 ) ), dirtHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
vec2 dirtUV( vec3 p ) { float s = clamp( 0.5 * abs( p.x ) * uDirtBox.z + 0.5 * ( 1.0 - p.y * uDirtBox.w ), 0.0, 1.0 );
	return vec2( clamp( ( p.z - uDirtBox.x ) * uDirtBox.y, 0.0, 1.0 ), 0.5 + 0.5 * sign( p.x ) * s ); }
// 1 in the cabin, 0 on the outside. uDirtSeat 1: seen from the driver's seat, where all but the skin itself is the cabin. uDirtCab: the tail's z, how far forward the cabin goes, the axles' z (front, rear)
float dirtCabin( vec3 p, vec3 n ) {
	bool seat = uDirtSeat > 0.5;
	if ( ! seat && ( p.y < 0.22 || p.z > uDirtCab.y ) ) return 0.0;
	float ax = abs( p.x ), arch = min( length( vec2( p.z - uDirtCab.z, p.y - 0.32 ) ), length( vec2( p.z - uDirtCab.w, p.y - 0.32 ) ) );
	if ( ! seat && ax > 0.5 && arch < 0.45 ) return 0.0; // the wheel arches
	float gz = clamp( ( p.z - uDirtCab.x ) / ${ LEN.toFixed( 1 ) } * ${ HZ }.0, 0.5, ${ HZ }.0 - 0.5 ), gy = clamp( p.y / ${ TOPY } * ${ HY }.0, 0.5, ${ HY }.0 - 0.5 ), gx = clamp( ax / ${ TOPX } * ${ HX }.0, 0.5, ${ HX }.0 - 0.5 );
	const vec2 S = vec2( 1.0 / ${ HW }.0, 1.0 / ${ HH }.0 );
	float side = texture2D( uDirtSkin, vec2( gz, gy ) * S ).r * ${ TOPX } - ax;
	float top = texture2D( uDirtSkin, vec2( gz, ${ HY }.0 + gx ) * S ).r * ${ TOPY } - p.y;
	float back = p.z - uDirtCab.x - texture2D( uDirtSkin, vec2( ${ HZ }.0 + gx, gy ) * S ).r * ${ LEN.toFixed( 1 ) };
	float d = min( min( side, top ), back );
	// the skin itself, seen from inside (headliner, door cards, a shell of one layer)
	float in3 = back < min( side, top ) ? n.z : top < side ? - n.y : - n.x * sign( p.x );
	if ( seat ) {
		if ( p.y < 0.45 && top > 0.3 ) return 1.0; // the floor
		float any = max( top < 0.1 ? - n.y : - 1.0, max( side < 0.1 ? - n.x * sign( p.x ) : - 1.0, back < 0.1 ? n.z : - 1.0 ) ); // where two sides meet either one tells
		if ( side < - 0.06 && ( top > 0.15 || ( p.z < uDirtCab.y && p.z > uDirtCab.y - 0.8 && ax > 0.7 ) ) ) return 0.0; // the door mirrors
		return max( max( d > - 0.06 ? smoothstep( - 0.35, - 0.1, in3 ) : 0.0, smoothstep( 0.15, 0.4, any ) ), smoothstep( 0.01, 0.025, d ) );
	}
	float inner = d > - 0.06 && back > 0.25 && p.y > 0.35 ? smoothstep( 0.2, 0.45, in3 ) : 0.0;
	return max( inner, smoothstep( 0.08, 0.13, d ) ); }`;
// linear colours
const FILM = 'vec3( 0.105, 0.098, 0.088 )', MUD = 'mix( vec3( 0.29, 0.205, 0.12 ), vec3( 0.14, 0.092, 0.05 ), uDirtLay.w )';
// uDirt: rgb the dust's colour, a the sum of the layers; uDirtLay, uDirtWheel: film, dust, mud, and the mud's wetness (body), nothing (wheels)
const GLSL_COL = `
if ( uDirt.a + uDirtWheel.x + uDirtWheel.y + uDirtWheel.z > 0.004 || uDirtFx.x > 0.0 ) {
	vec4 dm = texture2D( uDirtMask, dirtUV( vDirtP ) );
	float dout = 1.0, kf, kd, km, dn;
#ifdef DIRT_WHEEL
	// spokes, rim and tyre: patches that go round with the wheel, rings once it turns too fast to see them
	float wr = length( vDirtW.yz ), wt = smoothstep( 0.17, 0.29, wr );
	float ds = dirtNoise( vec3( wr * 26.0, vDirtW.x * 9.0, 3.0 ) );
	dn = mix( dirtNoise( vDirtW * 13.0 ) * 0.6 + dirtNoise( vDirtW * 41.0 ) * 0.4, 0.3 + 0.4 * ds, vDirtBlur );
	kf = uDirtWheel.x * ( 0.45 + 0.5 * dn );
	kd = uDirtWheel.y * clamp( 0.45 + 0.3 * wt + 0.6 * ( dn - 0.4 ), 0.0, 0.9 );
	km = smoothstep( - 0.08, mix( 0.1, 0.35, vDirtBlur ), uDirtWheel.z * ( 0.62 + 0.4 * wt ) - dn ) * 0.95;
#else
	vec3 dn3 = normalize( cross( dFdx( vDirtB ), dFdy( vDirtB ) ) + vec3( 0.0, 1e-9, 0.0 ) ); // the face's normal towards the eye, whichever way it is wound
	dout = uDirtHull > 0.5 ? 1.0 - dirtCabin( vDirtB, dn3 ) : 1.0;
	float dh = clamp( vDirtP.y * uDirtBox.w, 0.0, 1.0 ), dz = ( vDirtP.z - uDirtBox.x ) * uDirtBox.y, da = dirtNoise( vDirtP * 19.0 );
	dn = dirtNoise( vDirtP * 5.0 ) * 0.65 + da * 0.35;
	// what the wheels throw: round each arch, reaching further back and up than forward
	vec2 af = vec2( vDirtB.z - uDirtCab.z, vDirtB.y - 0.32 ), ar = vec2( vDirtB.z - uDirtCab.w, vDirtB.y - 0.32 );
	af.x *= af.x > 0.0 ? 1.5 : 0.62; ar.x *= ar.x > 0.0 ? 1.5 : 0.62;
	float arch = ( 1.0 - smoothstep( 0.3, 0.95, min( length( af ), length( ar ) ) ) ) * smoothstep( 0.35, 0.65, abs( vDirtB.x ) );
	float sill = smoothstep( 0.5, 0.1, dh ), tail = smoothstep( 0.2, 0.0, dz ) * ( 1.0 - 0.55 * dh ), up = clamp( abs( dn3.y ), 0.0, 1.0 ) * smoothstep( 0.3, 0.6, dh );
	// road film: sills, behind the wheels, the tail. Nothing on the bonnet and the roof
	float fv = uDirtLay.x / ${ FILM_CAP.toFixed( 2 ) };
	kf = clamp( fv * ( 0.55 * sill + 0.4 * arch + 0.55 * tail ), 0.0, 0.72 ) * ( 0.5 + 0.9 * dn );
	// dust: a pale veil over everything, thickest at the tail and on what lies flat
	kd = ( 1.0 - pow( 1.0 - min( uDirtLay.y, 1.0 ), 3.0 ) ) * clamp( 0.5 + 0.2 * up + 0.3 * tail + 0.2 * sill, 0.0, 0.92 ) * ( 0.72 + 0.5 * dn );
	// mud: splashes with an edge, at the arches from the first few hundred metres, the roof last
	float mv = sqrt( uDirtLay.z ), field = max( arch * 1.5, max( sill * 0.75, tail * 0.95 ) );
	// a thin veil that fades out, and over it fine splatter that thickens to a crust
	float mt = mv * ( 0.22 + field ) + 0.05 * field * step( 0.001, mv ), ms = ( dirtNoise( vDirtP * vec3( 13.0, 12.0, 8.0 ) ) * 0.3 + da * 0.25 + dirtNoise( vDirtP * vec3( 47.0, 47.0, 36.0 ) ) * 0.45 - 0.5 ) * 1.5 + 0.56;
	km = max( clamp( mt * 0.95 - 0.16, 0.0, 0.8 ) * ( 0.55 + 0.8 * dn ), smoothstep( - 0.06, 0.12, mt - ms ) * 0.93 );
#endif
	float dk0 = dm.r * dout; kf *= dk0; kd = min( kd, 0.9 ) * dk0; km *= dk0;
	diffuseColor.rgb = mix( diffuseColor.rgb, ${ FILM } * ( 0.8 + 0.4 * dn ), kf );
	diffuseColor.rgb = mix( diffuseColor.rgb, uDirt.rgb * ( 0.85 + 0.3 * dn ), kd );
	diffuseColor.rgb = mix( diffuseColor.rgb, ${ MUD } * ( 0.7 + 0.6 * dn ), km );
	gDirt = 1.0 - ( 1.0 - kf ) * ( 1.0 - kd ) * ( 1.0 - km ); gWet = km * uDirtLay.w;
	// the coin wash (src/coinwash.js): foam lies on the car in lumps and runs thin as it is rinsed off; a waxed panel is wet and dark
	if ( uDirtFx.x > 0.0 ) {
		float fn = dirtNoise( vDirtP * 11.0 + vec3( 0.0, uDirtFx.z, 0.0 ) ) * 0.6 + dirtNoise( vDirtP * 31.0 ) * 0.4;
		gFoam = smoothstep( 0.62 - 0.6 * dm.g, 0.78 - 0.6 * dm.g, fn + 0.25 * dm.g ) * step( 0.02, dm.g ) * dout;
		vec3 fc = vec3( 0.93, 0.96, 0.98 );
		diffuseColor.rgb = mix( diffuseColor.rgb, fc * ( 0.9 + 0.1 * fn ), gFoam * 0.94 );
		gWax = max( dm.b, uDirtFx.y ) * dout * ( 1.0 - gFoam );
		diffuseColor.rgb *= 1.0 - 0.1 * gWax;
	}
}`;

// The car's outer skin out of its meshes (body frame), glass and all. `skip`: subtrees that are not skin (wheels, the
// steering wheel, a driver). What sticks out only a little way (mirrors, wings) is taken off again, or the door behind a
// mirror and the boot lid under a wing would count as inside.
function hullOf( body, skip, out ) {

	const inv = new THREE.Matrix4().copy( body.matrixWorld ).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(), sets = [];
	let z0 = Infinity;
	body.traverseVisible( o => {

		if ( ! o.isMesh || ! o.geometry || ! o.geometry.attributes.position || ! [].concat( o.material ).some( m => m && m.isMeshStandardMaterial ) ) return;
		for ( let q = o; q && q !== body; q = q.parent ) if ( skip.has( q ) ) return;
		const P = o.geometry.attributes.position, A = new Float32Array( P.count * 3 );
		M.multiplyMatrices( inv, o.matrixWorld );
		for ( let i = 0; i < P.count; i ++ ) { v.fromBufferAttribute( P, i ).applyMatrix4( M ); A[ i * 3 ] = v.x; A[ i * 3 + 1 ] = v.y; A[ i * 3 + 2 ] = v.z; if ( v.z < z0 ) z0 = v.z; }
		sets.push( { A, ix: o.geometry.index, n: P.count } );

	} );
	if ( ! sets.length ) return null;
	const side = new Float32Array( HZ * HY ), top2 = new Float32Array( HZ * HX * 2 ), back2 = new Float32Array( HX * 2 * HY ).fill( LEN ); // (across from -x to +x first: a triangle over the middle line may not fold)
	// a triangle on a grid (cells U x V): keeps the greatest (sg 1) or the least (sg -1) W
	const tri = ( G, nu, nv, sg, ua, va, wa, ub, vb, wb, uc, vc, wc ) => {

		const put = ( u, v, w ) => { u = Math.floor( u ); v = Math.floor( v ); if ( u < 0 || v < 0 || u >= nu || v >= nv ) return; const i = v * nu + u; if ( ( w - G[ i ] ) * sg > 0 ) G[ i ] = w; };
		put( ua, va, wa ); put( ub, vb, wb ); put( uc, vc, wc );
		const D = ( ub - ua ) * ( vc - va ) - ( uc - ua ) * ( vb - va );
		if ( Math.abs( D ) < 1e-6 ) return;
		const u0 = Math.max( 0, Math.ceil( Math.min( ua, ub, uc ) - 0.5 ) ), u1 = Math.min( nu - 1, Math.floor( Math.max( ua, ub, uc ) - 0.5 ) ), v0 = Math.max( 0, Math.ceil( Math.min( va, vb, vc ) - 0.5 ) ), v1 = Math.min( nv - 1, Math.floor( Math.max( va, vb, vc ) - 0.5 ) );
		for ( let y = v0; y <= v1; y ++ ) for ( let x = u0; x <= u1; x ++ ) {

			const pu = x + 0.5 - ua, pv = y + 0.5 - va, b = ( pu * ( vc - va ) - ( uc - ua ) * pv ) / D, c = ( ( ub - ua ) * pv - pu * ( vb - va ) ) / D;
			if ( b < - 1e-4 || c < - 1e-4 || b + c > 1.0001 ) continue;
			const w = wa + b * ( wb - wa ) + c * ( wc - wa ), i = y * nu + x;
			if ( ( w - G[ i ] ) * sg > 0 ) G[ i ] = w;

		}

	};
	const kz = HZ / LEN, ky = HY / TOPY, kx = HX / TOPX;
	for ( const { A, ix, n } of sets ) for ( let i = 0, N = ix ? ix.count : n; i + 2 < N; i += 3 ) {

		const a = ( ix ? ix.getX( i ) : i ) * 3, b = ( ix ? ix.getX( i + 1 ) : i + 1 ) * 3, c = ( ix ? ix.getX( i + 2 ) : i + 2 ) * 3;
		const xa = A[ a ], ya = A[ a + 1 ], za = A[ a + 2 ] - z0, xb = A[ b ], yb = A[ b + 1 ], zb = A[ b + 2 ] - z0, xc = A[ c ], yc = A[ c + 1 ], zc = A[ c + 2 ] - z0;
		for ( const q of [ 1, - 1 ] ) tri( side, HZ, HY, 1, za * kz, ya * ky, xa * q, zb * kz, yb * ky, xb * q, zc * kz, yc * ky, xc * q );
		tri( top2, HZ, HX * 2, 1, za * kz, xa * kx + HX, ya, zb * kz, xb * kx + HX, yb, zc * kz, xc * kx + HX, yc );
		tri( back2, HX * 2, HY, - 1, xa * kx + HX, ya * ky, za, xb * kx + HX, yb * ky, zb, xc * kx + HX, yc * ky, zc );

	}

	const top = new Float32Array( HZ * HX ), back = new Float32Array( HX * HY );
	for ( let x = 0; x < HX; x ++ ) {

		for ( let z = 0; z < HZ; z ++ ) top[ x * HZ + z ] = Math.max( top2[ ( HX + x ) * HZ + z ], top2[ ( HX - 1 - x ) * HZ + z ] );
		for ( let y = 0; y < HY; y ++ ) back[ y * HX + x ] = Math.min( back2[ y * HX * 2 + HX + x ], back2[ y * HX * 2 + HX - 1 - x ] );

	}

	// narrower than 2 r + 1 cells along one axis: off (least, then greatest of the neighbours)
	const open = ( G, nu, nv, along, r ) => { for ( const f of [ Math.min, Math.max ] ) { const S = G.slice(); for ( let y = 0; y < nv; y ++ ) for ( let x = 0; x < nu; x ++ ) { let m = S[ y * nu + x ]; for ( let k = - r; k <= r; k ++ ) { const X = along ? x : x + k, Y = along ? y + k : y; if ( X >= 0 && Y >= 0 && X < nu && Y < nv ) m = f( m, S[ Y * nu + X ] ); } G[ y * nu + x ] = m; } } };
	open( side, HZ, HY, 1, 3 ); open( top, HZ, HX, 0, 4 );
	const b8 = x => Math.max( 0, Math.min( 255, Math.round( x * 255 ) ) );
	for ( let z = 0; z < HZ; z ++ ) { for ( let y = 0; y < HY; y ++ ) out[ y * HW + z ] = b8( side[ y * HZ + z ] / TOPX ); for ( let x = 0; x < HX; x ++ ) out[ ( HY + x ) * HW + z ] = b8( top[ x * HZ + z ] / TOPY ); }
	for ( let y = 0; y < HY; y ++ ) for ( let x = 0; x < HX; x ++ ) out[ y * HW + HZ + x ] = b8( back[ y * HX + x ] / LEN );
	return z0;

}

export class Dirt {

	constructor( store ) {

		this.store = store;
		this.all = store.get( 'dirt1', {} ) || {};
		this.id = null; this.film = this.dust = this.mud = 0; this.sand = 0; this.wet = 0; this.wh = { film: 0, dust: 0, mud: 0 }; this.om = [ 0, 0, 0, 0 ];
		this.screen = new Screen( this );
		this.saved = 0; this.shown = true; this.warned = false;
		this.mask = new Uint8Array( MW * MH ).fill( 255 );
		// the coin wash's layers (src/coinwash.js): how well a cell is soaked in foam, how well it is waxed. One texture: r the
		// mask, g the foam still to be seen (soaked x what is left of the dirt), b the wax
		this.foam = new Uint8Array( MW * MH ); this.wax = new Uint8Array( MW * MH ); this.pix = new Uint8Array( MW * MH * 4 ); this.fx = false;
		this.foamFree = false; // foam is seen where the dirt is gone too (the hand wash's sponges: src/wash-hand.js)
		this.gloss = 0; // metres the shine of a waxed car still lasts
		this.tex = new THREE.DataTexture( this.pix, MW, MH, THREE.RGBAFormat ); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.up();
		this.U = { uDirt: { value: new THREE.Vector4( 0.3, 0.29, 0.27, 0 ) }, uDirtLay: { value: new THREE.Vector4() }, uDirtWheel: { value: new THREE.Vector4() }, uDirtWh: { value: [ 0, 1, 2, 3 ].map( () => new THREE.Matrix4() ) }, uDirtOm: { value: new THREE.Vector4() }, uDirtFx: { value: new THREE.Vector4( 0, 0, 0, 0 ) }, uDirtGlow: { value: new THREE.Vector4( 0, 0, 0, 0 ) }, uDirtBox: { value: new THREE.Vector4( - 2.2, 1 / 4.4, 1 / 0.9, 1 / 1.4 ) }, uDirtInv: { value: new THREE.Matrix4() }, uDirtMask: { value: this.tex },
			uDirtBody: { value: new THREE.Matrix4() }, uDirtCab: { value: new THREE.Vector4( - 2.2, 0.9, 1.2, - 1.3 ) }, uDirtSkin: { value: null }, uDirtSeat: { value: 0 } };
		this.skin = new Uint8Array( HW * HH );
		const sk = this.U.uDirtSkin.value = new THREE.DataTexture( this.skin, HW, HH, THREE.RedFormat ); sk.magFilter = sk.minFilter = THREE.LinearFilter; sk.needsUpdate = true;
		this.box = new THREE.Box3( new THREE.Vector3( - 0.9, 0, - 2.2 ), new THREE.Vector3( 0.9, 1.4, 2.2 ) ); // the car in its own frame (attach measures it)
		this.car = null;

	}

	// how dirty in one number. Setting it scales what is on the car (a clean one takes it as the old one-number dirt: half dust, half mud)
	get lvl() { return Math.min( 1, this.film + this.dust + this.mud ); }
	set lvl( v ) {

		const s = this.film + this.dust + this.mud;
		if ( s > 0 ) { for ( const k of LAYERS ) { this[ k ] *= v / s; this.wh[ k ] *= Math.min( 1, v / s ); } } else { this.dust = this.mud = v / 2; }

	}

	// more of one layer; over 1 in all the others give way (a muddy car on a gravel road turns dusty)
	lay( k, d ) {

		this[ k ] = Math.min( 1, this[ k ] + d );
		const o = this.film + this.dust + this.mud - this[ k ], over = o + this[ k ] - 1;
		if ( over > 0 && o > 0 ) for ( const q of LAYERS ) if ( q !== k ) this[ q ] *= Math.max( 0, 1 - over / o );

	}

	// the car the player drives now: its saved dirt
	setCar( id ) {

		this.save( true );
		this.id = id;
		const s = this.all[ id ];
		this.film = this.dust = this.mud = this.sand = this.wet = 0; this.wh = { film: 0, dust: 0, mud: 0 };
		if ( Array.isArray( s ) && Number.isFinite( s[ 0 ] ) ) {

			const n = i => Number.isFinite( s[ i ] ) ? c01( s[ i ] ) : 0;
			// saved before 25 Dec 2026: [ level, r, g, b ]. Brown was mud, pale dust, grey the road
			if ( s.length < 8 ) { const v = n( 0 ); if ( n( 1 ) < 0.27 ) this.mud = v; else if ( n( 1 ) > 0.36 ) this.dust = v; else { this.film = Math.min( FILM_CAP, v ); } this.wh = { film: this.film, dust: this.dust, mud: this.mud }; }
			else { [ this.film, this.dust, this.mud, this.sand ] = [ n( 1 ), n( 2 ), n( 3 ), n( 4 ) ]; this.wh = { film: n( 5 ), dust: n( 6 ), mud: n( 7 ) }; }

		}
		this.saved = this.lvl; this.warned = this.lvl > 0.85;
		this.mask.fill( 255 ); this.foam.fill( 0 ); this.wax.fill( 0 ); this.fx = false; this.gloss = 0; this.up(); this.screen.reset( this.lvl );

	}

	// the mask and the coin wash's layers into the texture
	up() {

		const P = this.pix, M = this.mask, F = this.foam, W = this.wax;
		for ( let i = 0, j = 0; i < M.length; i ++, j += 4 ) { P[ j ] = M[ i ]; P[ j + 1 ] = this.foamFree ? F[ i ] : F[ i ] * M[ i ] / 255; P[ j + 2 ] = W[ i ]; P[ j + 3 ] = 255; }
		this.tex.needsUpdate = true;

	}

	// a freshly built car (main.js makeCar): the dirt goes into the shaders of its opaque materials
	attach( car ) {

		this.car = car;
		const U = this.U, seen = new Set();
		car.root.updateMatrixWorld( true );
		const inv = new THREE.Matrix4().copy( car.root.matrixWorld ).invert(), b = new THREE.Box3(), bb = new THREE.Box3(), m = new THREE.Matrix4();
		// the cabin: never dirty. The steering wheel and a driver take no dirt at all; the wheels take it everywhere
		const W = ( car.wheels || [] ).map( w => w.pivot ), wheels = new Set( W ), never = new Set( [ car.steer && car.steer.pivot, car.body.userData.helmet ].filter( Boolean ) );
		const under = ( o, S ) => { for ( let q = o; q && q !== car.root; q = q.parent ) if ( S.has( q ) ) return true; return false; };
		const z0 = hullOf( car.body, new Set( [ ...wheels, ...never ] ), this.skin ), az = W.map( p => p.position.z );
		if ( z0 !== null ) {

			const f = az.length ? Math.max( ...az ) : 1.2, r = az.length ? Math.min( ...az ) : - 1.3;
			U.uDirtCab.value.set( z0, car.steer ? Math.max( car.steer.C.z + 0.55, f - 0.3 ) : f - 0.3, f, r );
			U.uDirtSkin.value.needsUpdate = true;

		}
		const shell = { value: z0 === null ? 0 : 1 }, wheel = { value: 0 }, spins = new Set( ( car.wheels || [] ).map( w => w.spin ).filter( Boolean ) );
		car.root.traverse( o => {

			if ( ! o.isMesh || o === car.shadow || under( o, never ) ) return;
			const hull = under( o, wheels ) ? wheel : shell, turns = under( o, spins );
			for ( const mat of Array.isArray( o.material ) ? o.material : [ o.material ] ) {

				if ( ! mat || seen.has( mat ) || ( OPEN[ car.id ] && OPEN[ car.id ].test( mat.name ) ) || ! mat.isMeshStandardMaterial || mat.transparent || mat.opacity < 1 || /glass|window|klaas|lens|light|lamp/i.test( mat.name || '' ) || ( ! /paint/i.test( mat.name ) && mat.roughness <= 0.12 && mat.color.r + mat.color.g + mat.color.b < 0.25 ) ) continue; // (dark and mirror smooth: glazing painted as a solid, but not dark paint: the M5 never got dirty)
				seen.add( mat );
				const before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
				mat.onBeforeCompile = ( sh, r ) => {

					if ( before ) before.call( mat, sh, r );
					Object.assign( sh.uniforms, U, { uDirtHull: hull } );
					if ( turns ) sh.fragmentShader = '#define DIRT_WHEEL\n' + sh.fragmentShader;
					sh.vertexShader = sh.vertexShader.replace( '#include <common>', '#include <common>' + GLSL_V + ( turns ? GLSL_VW : '' ) ).replace( '#include <project_vertex>', 'vDirtP = ( uDirtInv * modelMatrix * vec4( transformed, 1.0 ) ).xyz; vDirtB = ( uDirtBody * modelMatrix * vec4( transformed, 1.0 ) ).xyz;' + ( turns ? GLSL_VW2 : '' ) + '\n#include <project_vertex>' );
					sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>' + GLSL_F + ( turns ? 'varying vec3 vDirtW; varying float vDirtBlur;' : '' ) ).replace( '#include <alphamap_fragment>', GLSL_COL + '\n#include <alphamap_fragment>' ) // (after color_fragment and what a livery adds to it: the Fiesta's drawn livery lay over the dirt)
						
						.replace( '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.96 - 0.55 * gWet, max( gDirt, gFoam ) ); roughnessFactor *= 1.0 - 0.7 * gWax * ( 1.0 - gDirt );' )
						.replace( '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - gDirt;' )
						.replace( '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - 0.7 * gDirt;\ntotalEmissiveRadiance += uDirtGlow.rgb * uDirtGlow.a * ( 0.1 + 0.9 * pow( 1.0 - abs( normal.z ), 2.0 ) ) * ( 1.0 - 0.6 * gDirt ) * ( 1.0 - gFoam );' ) // (the hall's coloured lamps do not tint the foam: it is white, Martin, 25 Dec)
						.replace( '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - gDirt;\n#endif' );

				};
				mat.customProgramCacheKey = () => key + ( turns ? '|dirtw' : '|dirt' );
				mat.needsUpdate = true;

			}

			// the car's box in its own frame (the body only: wheels in their arches do not widen it by much)
			if ( o.geometry ) { if ( ! o.geometry.boundingBox ) o.geometry.computeBoundingBox(); bb.copy( o.geometry.boundingBox ).applyMatrix4( m.multiplyMatrices( inv, o.matrixWorld ) ); if ( bb.max.y - bb.min.y < 4 && bb.max.z - bb.min.z < 9 ) b.union( bb ); }

		} );
		if ( ! b.isEmpty() ) { this.box.copy( b ); this.box.min.y = Math.max( 0, b.min.y ); U.uDirtBox.value.set( b.min.z, 1 / Math.max( 1, b.max.z - b.min.z ), 1 / Math.max( 0.4, Math.max( b.max.x, - b.min.x ) ), 1 / Math.max( 0.6, b.max.y ) ); }
		this.screen.attach( car, new Set( [ ...wheels, ...never ] ), z0 === null ? undefined : ( x, y, z ) => this.outer( x, y, z ) );
		this.push();

	}

	push() {

		const on = this.shown ? 1 : 0, u = this.U, y = this.sand, w = this.wh;
		u.uDirt.value.set( 0.36 + 0.07 * y, 0.31 + 0.015 * y, 0.235 - 0.05 * y, this.lvl * on );
		u.uDirtLay.value.set( this.film * on, this.dust * on, this.mud * on, this.wet );
		u.uDirtWheel.value.set( w.film * on, w.dust * on, w.mud * on, 0 );
		const g = on * Math.min( 1, this.gloss / GLOSS_FADE ), f = u.uDirtFx.value; f.y = g; f.x = this.fx || g > 0 ? 1 : 0;

	}

	// every frame, once the car stands where it is drawn (before that the dirt lagged a frame behind a fast car): the car's
	// frames for the shader. seat: the camera is in the cabin
	frame( seat = false ) { if ( this.car ) { this.car.root.updateMatrixWorld(); this.U.uDirtSeat.value = seat ? 1 : 0; this.U.uDirtBody.value.copy( this.car.body.matrixWorld ).invert(); this.stick();  this.wheelFrames(); this.screen.frame(); } }

	// is a point (body frame) on the outside of the car, by the skin hullOf measured? Within a cell each way, for a steep pane
	outer( x, y, z ) {

		const K = this.skin, cl = ( v, n ) => Math.max( 0, Math.min( n - 1, v ) ), z0 = this.U.uDirtCab.value.x, gz = Math.floor( ( z - z0 ) / LEN * HZ ), gy = cl( Math.floor( y / TOPY * HY ), HY ), gx = cl( Math.floor( Math.abs( x ) / TOPX * HX ), HX );
		let top = 9, side = 9, back = 0;
		for ( let k = - 1; k <= 1; k ++ ) { const c = cl( gz + k, HZ ); top = Math.min( top, K[ ( HY + gx ) * HW + c ] / 255 * TOPY ); side = Math.min( side, K[ cl( gy + k, HY ) * HW + c ] / 255 * TOPX ); back = Math.max( back, K[ cl( gy + k, HY ) * HW + HZ + gx ] / 255 * LEN ); }
		return top - y < 0.07 || side - Math.abs( x ) < 0.07 || z - z0 - back < 0.07;

	}

	// where the pattern, the heights and the wash mask are read: the car's frame as the body sits at rest, carried by the body. It leans,
	// dives and squats with the shell; taken off the root the paint moved and the dirt stayed where it was (Martin, 26 Dec 2026)
	stick() {

		const b = this.car.body, p = b.userData.p0 || b.position, m = this.U.uDirtInv.value.copy( this.U.uDirtBody.value ).elements;
		m[ 12 ] += p.x; m[ 13 ] += p.y; m[ 14 ] += p.z;

	}

	// body frame -> each wheel's own turning frame (the shader's dirt on it goes round with it)
	wheelFrames() {

		const C = this.U.uDirtCab.value;
		( this.car.wheels || [] ).forEach( ( w, k ) => {

			if ( ! w.spin ) return;
			const z = w.pivot.position.z, i = ( Math.abs( z - C.z ) < Math.abs( z - C.w ) ? 0 : 2 ) + ( w.pivot.position.x > 0 ? 0 : 1 );
			this.U.uDirtWh.value[ i ].copy( w.spin.matrixWorld ).invert().multiply( this.car.body.matrixWorld );
			this.U.uDirtOm.value.setComponent( i, this.om[ k ] || 0 );

		} );

	}

	// every frame of driving: how fast the wheels turn, the mud dries, the wipers. Returns what the wipers did (windscreen.js)
	tick( dt, wheels ) {

		if ( wheels ) for ( let i = 0; i < 4; i ++ ) this.om[ i ] = wheels[ i ] ? wheels[ i ].omega : 0;
		if ( this.wet > 0 ) { this.wet = Math.max( 0, this.wet - dt / 70 ); this.U.uDirtLay.value.w = this.wet; }
		return this.screen.tick( dt );

	}

	// metres driven with the wheels on surface `surf`; returns true the first time the car is as good as fully dirty
	add( metres, surf ) {

		if ( ! ( metres > 0 ) ) return false;
		const S = SOFT[ surf ], W = this.wh, to = ( k, v, m ) => { W[ k ] += ( v - W[ k ] ) * ( 1 - Math.exp( - metres / m ) ); };
		if ( this.gloss > 0 ) { this.gloss = Math.max( 0, this.gloss - metres * ( S ? DIRT_M / 2 / S[ 0 ] : 1 ) ); }
		if ( S ) {

			const d = metres / S[ 0 ];
			if ( S[ 1 ] ) { this.sand += ( S[ 3 ] - this.sand ) * Math.min( 1, d * S[ 1 ] / ( this.dust + d ) ); this.lay( 'dust', d * S[ 1 ] ); to( 'dust', 0.95 * S[ 1 ], 350 ); } else to( 'dust', 0.1, 600 );
			if ( S[ 2 ] ) { this.lay( 'mud', d * S[ 2 ] ); to( 'mud', Math.min( 1, S[ 2 ] * 1.6 ), 220 ); this.wet = Math.min( 1, this.wet + metres / 60 * S[ 2 ] ); } else to( 'mud', 0.25, 900 );

		} else {

			// asphalt: the film slows towards its cap; the tyres throw the mud and dust off
			if ( this.film < FILM_CAP ) this.lay( 'film', Math.min( FILM_CAP - this.film, metres / DIRT_M * ( 1 - this.film / FILM_CAP ) ) );
			to( 'mud', Math.min( 0.22, this.mud ), 700 ); to( 'dust', Math.min( 0.3, this.dust ), 1500 ); to( 'film', Math.min( 0.55, 0.05 + this.film * 1.6 ), 9000 );

		}
		this.screen.add( metres, surf );
		this.push(); this.save();
		if ( this.lvl > 0.85 && ! this.warned ) { this.warned = true; return true; }
		return false;

	}

	// a hit (main.js, the rising edge of vehicle.impact): driving through trees, fences, benches, posts and into walls leaves its
	// own dirt at once, more for a harder hit. Returns like add().
	bump( kind, impact ) {

		const H = HIT[ kind ] || HIT.metal, d = H[ 0 ] * ( 0.5 + Math.min( 1, impact ) );
		this.lay( H[ 1 ], d ); this.screen.hit( kind, impact );
		this.push(); this.save( true );
		if ( this.lvl > 0.85 && ! this.warned ) { this.warned = true; return true; }
		return false;

	}

	save( now ) {

		if ( ! this.id || ( ! now && Math.abs( this.lvl - this.saved ) < 0.01 ) || this.lvl === this.saved ) return;
		this.saved = this.lvl;
		if ( this.lvl <= 0 ) delete this.all[ this.id ]; else this.all[ this.id ] = [ this.lvl, this.film, this.dust, this.mud, this.sand, this.wh.film, this.wh.dust, this.wh.mud ].map( v => + v.toFixed( 3 ) );
		this.store.set( 'dirt1', this.all );

	}

	// how much of the dirt the mask still lets through (1: nothing washed yet)
	left() { let s = 0; for ( let i = 0; i < this.mask.length; i ++ ) s += this.mask[ i ]; return s / ( this.mask.length * 255 ); }

	// clean, all of it
	clean() { this.film = this.dust = this.mud = this.wet = 0; this.wh = { film: 0, dust: 0, mud: 0 }; this.screen.reset( 0 ); this.warned = false; this.mask.fill( 255 ); this.foam.fill( 0 ); this.wax.fill( 0 ); this.fx = false; this.up(); this.push(); this.save( true ); }

	// a wash left half done: what the mask still holds stays on the car, spread evenly again
	settle() { const k = this.left(); this.screen.scale( k ); if ( this.lvl > 0 ) this.lvl *= k; if ( this.lvl < 0.03 ) { this.film = this.dust = this.mud = 0; this.wh = { film: 0, dust: 0, mud: 0 }; } this.warned = this.lvl > 0.85; this.mask.fill( 255 ); this.foam.fill( 0 ); this.wax.fill( 0 ); this.fx = false; this.up(); this.push(); this.save( true ); }

	// the cells of the mask within `radius` metres of a point in the car's frame: fn( cell, 1 at the middle .. 0 at the rim )
	cells( p, radius, fn ) {

		const B = this.U.uDirtBox.value, uv = ( x, y, z ) => { const s = Math.max( 0, Math.min( 1, 0.5 * Math.abs( x ) * B.z + 0.5 * ( 1 - y * B.w ) ) ); return [ Math.max( 0, Math.min( 1, ( z - B.x ) * B.y ) ) * MW, ( 0.5 + 0.5 * Math.sign( x || 1 ) * s ) * MH ]; };
		const [ cu, cv ] = uv( p.x, p.y, p.z ), ru = radius * B.y * MW, rv = radius * 0.5 * ( B.z + B.w ) * 0.5 * MH + 0.8;
		for ( let v = Math.max( 0, Math.floor( cv - rv ) ); v <= Math.min( MH - 1, Math.ceil( cv + rv ) ); v ++ ) for ( let u = Math.max( 0, Math.floor( cu - ru ) ); u <= Math.min( MW - 1, Math.ceil( cu + ru ) ); u ++ ) {

			const d = Math.hypot( ( u + 0.5 - cu ) / ru, ( v + 0.5 - cv ) / rv );
			if ( d < 1 ) fn( v * MW + u, 1 - d * d );

		}

	}

	// the gun: a point in the car's frame, a radius in metres, how hard (0..1 of the dirt gone this call)
	spray( p, radius, k ) {

		let any = false;
		this.cells( p, radius, ( i, w ) => { const n = Math.max( 0, this.mask[ i ] - 255 * k * w ); if ( n !== this.mask[ i ] ) { this.mask[ i ] = n; any = true; } } );
		if ( any ) this.up();

	}

	// the brushes: everything ahead of `f` (0 nose .. 1 tail, along the car) is clean
	wipe( f ) {

		const u1 = Math.round( ( 1 - Math.max( 0, Math.min( 1, f ) ) ) * MW );
		for ( let v = 0; v < MH; v ++ ) for ( let u = u1; u < MW; u ++ ) this.mask[ v * MW + u ] = 0;
		this.up();

	}

	// a drive-through's show (src/wash-show.js): one of 'mask', 'foam', 'wax' set to `val` (0..255) over the stretch of the car
	// from f0 to f1 (0 nose .. 1 tail); foam and wax need the shader's wash branch on (`fx`)
	band( what, f0, f1, val ) {

		const A = this[ what ], u0 = Math.round( ( 1 - Math.max( 0, Math.min( 1, Math.max( f0, f1 ) ) ) ) * MW ), u1 = Math.round( ( 1 - Math.max( 0, Math.min( 1, Math.min( f0, f1 ) ) ) ) * MW );
		if ( u1 <= u0 ) return;
		for ( let v = 0; v < MH; v ++ ) A.fill( val, v * MW + u0, v * MW + u1 );
		if ( what !== 'mask' && ! this.fx ) { this.fx = true; this.push(); }
		this.dirtyTex = true;

	}

	// the car's own outline at a place along it (its frame, metres): how high the roof is, how far out the flank (the skin `attach`
	// measured; the box where there is none). The brushes of a drive-through follow them.
	roofAt( z ) { const zi = Math.max( 0, Math.min( HZ - 1, Math.floor( ( z - this.U.uDirtCab.value.x ) / LEN * HZ ) ) ); let m = 0; for ( let x = 0; x < 8; x ++ ) m = Math.max( m, this.skin[ ( HY + x ) * HW + zi ] ); return m > 20 ? m / 255 * TOPY : this.box.max.y * 0.8; }
	sideAt( z ) { const zi = Math.max( 0, Math.min( HZ - 1, Math.floor( ( z - this.U.uDirtCab.value.x ) / LEN * HZ ) ) ); let m = 0; for ( let y = 6; y < HY; y ++ ) m = Math.max( m, this.skin[ y * HW + zi ] ); return m > 20 ? m / 255 * TOPX : this.box.max.x; }

	// the same at one point, blended between the skin's cells (a sponge slides over them): how high the car is at ( z, x ), how far
	// out its flank at ( z, y ); a wheel arch is no skin, there the flank goes on
	skinAt( row, z ) { const f = Math.max( 0, Math.min( HZ - 1.001, ( z - this.U.uDirtCab.value.x ) / LEN * HZ - 0.5 ) ), i = Math.floor( f ), a = this.skin[ row * HW + i ], b = this.skin[ row * HW + i + 1 ]; return ( a > 20 && b > 20 ? a + ( b - a ) * ( f - i ) : Math.max( a, b ) ) / 255; }
	topAt( z, x ) { const v = this.skinAt( HY + Math.min( HX - 1, Math.floor( Math.abs( x ) / TOPX * HX ) ), z ) * TOPY; return v > 0.25 ? v : this.roofAt( z ); }
	flankAt( z, y ) { const v = this.skinAt( Math.max( 0, Math.min( HY - 1, Math.floor( y / TOPY * HY ) ) ), z ) * TOPX, s = this.sideAt( z ); return v > s * 0.6 ? v : s; }

	// a sponge at a point of the car's frame: the dirt goes and foam (0..255) lies there; flush() shows it
	scrub( p, radius, foam ) { this.cells( p, radius, ( i, w ) => { const k = Math.min( 1, w * 1.8 ); this.mask[ i ] = Math.min( this.mask[ i ], 255 * ( 1 - k ) ); this.foam[ i ] = Math.max( this.foam[ i ], foam * k ); } ); if ( ! this.fx ) { this.fx = true; this.push(); } this.dirtyTex = true; }

	// once a frame after the bands: one upload however many bands were set
	flush() { if ( this.dirtyTex ) { this.dirtyTex = false; this.up(); } }

	// the hall's lamps on the paint: a colour (0..1) and how strong
	glow( r, g, b, k ) { this.U.uDirtGlow.value.set( r, g, b, k ); }

	// the garage and the menus show the car clean
	show( on ) { if ( this.shown !== on ) { this.shown = on; this.push(); } }

}
