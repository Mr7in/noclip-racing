// The cockpit view (Martin, 11 Dec 2026): the camera at the driver's eyes, the car's own steering wheel turning with the
// front wheels (as many turns lock to lock as the real car), the driver's arms on the wheel and on the gear lever, his
// feet on the pedals, live needles in the dash. Scope: project doc claude/salongivaade-skoop.md.
//
// Data: src/cockpit-data.json (scripts/cockpit/build-data.py): per car the steering wheel's centre c, its axis n (towards
// the driver), rim radius R, the slab along the axis its parts lie in, lock-to-lock turns, and whether the model has a
// wheel of its own (own) or ours is drawn. Body frame: +x the car's left, +y up from the ground, +z forward.
//
// The model's wheel is cut out of the shell once per model (splitWheel, when the model loads, before anything builds a
// bounds tree on it): every triangle wholly inside the wheel's cylinder moves to its own geometry (same attributes, own
// index), so buildCar can hang it on a pivot that turns about the axis.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import DATA from './cockpit-data.json';
import DASH from './cockpit-dash.json';
import { makeCluster } from './clusters.js';
import { buildWheel, wheelR, hasWheel, wheelOff } from './steering.js';

export const COCKPIT = DATA;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();

// eye point of a car (body frame): behind and above the wheel; hand corrections in EYE (dx, dy, dz)
const EYE = {
	f40: [ 0, - 0.02, 0.02 ],
	gryaris: [ 0, - 0.04, 0 ],
	gt40: [ 0, - 0.09, 0 ], // 102 cm high: the driver sits with the helmet against the roof
	f108: [ 0, - 0.17, - 0.04 ], // an F1 driver lies low in the tub: only the helmet and the tops of the shoulders stand over its rim
};

// ---------- the steering wheel ----------

// cars whose model keeps hub, spokes or column end behind the cut slab, where they came through the built wheel's hub: any
// triangle with a corner this near the axis (m), in front of 8 cm behind the rim, goes too
const CUT = { celica: 0.1, quattro: 0.1, pikes: 0.1, cuda: 0.13, fiesta: 0.13, fabia: 0.13, i20: 0.1, gryaris: 0.1, delta: 0.1, m3e36: 0.15 };

// scene: the loaded model (gltf.scene, matrices updated). Takes the wheel's triangles out of the shell's geometry.
export function splitWheel( scene, id ) {

	const d = DATA[ id ];
	const body = scene.children.find( c => c.name === 'body' );
	// a car with a built wheel (steering.js) has whatever its model kept in the wheel's place cut out too
	if ( ! d || ! ( d.own || hasWheel( id ) ) || ! body ) return;
	const C = new THREE.Vector3( ...d.c ), N = new THREE.Vector3( ...d.n ).normalize();
	const R2 = ( d.R + 0.012 ) ** 2, [ s0, s1 ] = d.slab;
	const inside = p => { _u.copy( p ).sub( C ); const a = _u.dot( N ); if ( a < s0 || a > s1 ) return false; _u.addScaledVector( N, - a ); return _u.lengthSq() <= R2; };
	const cut2 = ( CUT[ id ] || 0 ) ** 2, core = p => { _u.copy( p ).sub( C ); const a = _u.dot( N ); if ( a < - 0.08 || a > 0.07 ) return false; _u.addScaledVector( N, - a ); return _u.lengthSq() <= cut2; };
	const parts = [];
	let k = - 1;
	body.traverse( o => {

		if ( ! o.isMesh ) return;
		k ++;
		const g = o.geometry, pos = g.attributes.position, M = o.matrixWorld;
		const n = pos.count, In = new Uint8Array( n );
		// quick reject: the mesh's bounds must reach the wheel
		if ( ! g.boundingBox ) g.computeBoundingBox();
		const bb = g.boundingBox.clone().applyMatrix4( M );
		if ( bb.distanceToPoint( C ) > d.R + 0.1 ) return;
		for ( let i = 0; i < n; i ++ ) In[ i ] = inside( _v.fromBufferAttribute( pos, i ).applyMatrix4( M ) ) ? 1 : 0, cut2 && core( _v ) && ( In[ i ] |= 2 );
		const idx = g.index ? g.index.array : Array.from( { length: n }, ( _, i ) => i );
		const keep = [], take = [];
		for ( let t = 0; t < idx.length; t += 3 ) {

			const a = idx[ t ], b = idx[ t + 1 ], c = idx[ t + 2 ];
			( In[ a ] & In[ b ] & In[ c ] & 1 || ( In[ a ] | In[ b ] | In[ c ] ) & 2 ? take : keep ).push( a, b, c );

		}

		if ( ! take.length ) return;
		const Arr = n > 65535 ? Uint32Array : Uint16Array;
		g.setIndex( new THREE.BufferAttribute( new Arr( keep ), 1 ) );
		g.boundingSphere = null; g.boundingBox = null;
		const w = new THREE.BufferGeometry();
		for ( const name in g.attributes ) w.setAttribute( name, g.attributes[ name ] );
		w.setIndex( new THREE.BufferAttribute( new Arr( take ), 1 ) );
		w.computeBoundingSphere();
		parts.push( { k, geo: w, matrix: M.clone() } );

	} );
	scene.userData.steer = parts;

}

// our own wheel for the models that came without one: a leather rim, three spokes and a boss (in the wheel's frame:
// axis +z towards the driver)
function ownWheel( R ) {

	const g = new THREE.Group();
	const leather = new THREE.MeshStandardMaterial( { color: 0x141416, roughness: 0.7 } );
	const metal = new THREE.MeshStandardMaterial( { color: 0x6b6e73, roughness: 0.35, metalness: 0.8 } );
	g.add( new THREE.Mesh( new THREE.TorusGeometry( R - 0.014, 0.014, 8, 40 ), leather ) );
	for ( const a of [ 0, Math.PI, - Math.PI / 2 ] ) {

		const s = new THREE.Mesh( new THREE.BoxGeometry( R - 0.04, 0.032, 0.008 ), metal );
		s.position.set( Math.cos( a ) * ( R / 2 ), Math.sin( a ) * ( R / 2 ), - 0.012 ); s.rotation.z = a; g.add( s );

	}

	const boss = new THREE.Mesh( new THREE.CylinderGeometry( 0.05, 0.055, 0.05, 20 ).rotateX( Math.PI / 2 ), leather );
	boss.position.z = - 0.01; g.add( boss );
	const cap = new THREE.Mesh( new THREE.CircleGeometry( 0.036, 20 ), new THREE.MeshStandardMaterial( { color: 0x2a2c30, roughness: 0.45, metalness: 0.3 } ) );
	cap.position.z = 0.016; g.add( cap );
	g.traverse( o => { if ( o.isMesh ) o.userData.sh = 1; } );
	return g;

}

// body: the car's body group; meshes: the shell's meshes in traverse order (their per-car materials); shift: the shell's
// offset in the body frame. Returns { pivot, set( angle ) } or null.
export function makeSteer( id, model, body, meshes, shift ) {

	const d = DATA[ id ];
	if ( ! d ) return null;
	const N = new THREE.Vector3( ...d.n ).normalize(), C0 = new THREE.Vector3( ...d.c ).add( shift );
	// a built wheel bigger than the model's may need to sit lower or nearer the driver to clear the dash (wheelOff: body
	// frame metres [ up, forward ])
	const o = wheelOff( id ), C = C0.clone().add( new THREE.Vector3( 0, o[ 0 ], o[ 1 ] ) );
	const pivot = new THREE.Group();
	pivot.position.copy( C );
	const base = new THREE.Quaternion().setFromUnitVectors( new THREE.Vector3( 0, 0, 1 ), N ); // the wheel's frame: +z = N
	const inner = new THREE.Group(); pivot.add( inner );
	// the real car's wheel, built high-detail (steering.js); the model's own wheel stays cut out of the shell and unused
	const real = buildWheel( id );
	if ( real ) {

		// the wheel's frame: +z = N towards the driver, +y up (as near the car's up as the column allows), +x his right
		const Y = new THREE.Vector3( 0, 1, 0 ).addScaledVector( N, - N.y ).normalize(), X = new THREE.Vector3().crossVectors( Y, N );
		real.quaternion.setFromRotationMatrix( new THREE.Matrix4().makeBasis( X, Y, N ) );
		inner.add( real );

	} else if ( d.own ) {

		const parts = model && model.userData.steer;
		if ( ! parts || ! parts.length ) return null;
		const toPivot = new THREE.Matrix4().makeTranslation( - d.c[ 0 ], - d.c[ 1 ], - d.c[ 2 ] );
		for ( const p of parts ) {

			const src = meshes[ p.k ];
			if ( ! src ) continue;
			const m = new THREE.Mesh( p.geo, src.material );
			m.matrixAutoUpdate = false; m.matrix.multiplyMatrices( toPivot, p.matrix );
			m.castShadow = false; m.receiveShadow = true; m.userData.sh = 1;
			inner.add( m );

		}

	} else {

		const w = ownWheel( d.R );
		w.quaternion.copy( base );
		inner.add( w );

	}

	body.add( pivot );
	const turnMax = d.turns * Math.PI; // either way from the middle
	const e = EYE[ id ] || [ 0, 0, 0 ];
	const eye = C0.clone().add( new THREE.Vector3( e[ 0 ], 0.31 + e[ 1 ], - 0.56 + e[ 2 ] ) );
	return {
		pivot, inner, C, N, R: real ? wheelR( id ) : d.R, turnMax, eye, side: Math.sign( C.x ), digi: d.digi || null, paddle: !! d.paddle, shift: shift.clone(),
		angle: 0,
		// k: the front wheels' angle over the lock (-1..1, + = to the left)
		set( k ) { this.angle = k * turnMax; inner.quaternion.setFromAxisAngle( N, this.angle ); },
	};

}

// how the driver sits: the back's lean and the head's (radians from upright), the heels from the hips (up, forward).
// An F1 driver lies in the tub: back about 50 degrees from upright, heels above his hips, knees up under the scuttle,
// head upright; only the helmet stands over the cockpit's rim.
const SEAT0 = { recline: 0.3, head: 0.3, heel: - 0.13, reach: 0.7 };
const SEAT = { f108: { recline: 0.9, head: 0.12, heel: 0.1, reach: 0.78 } };

// ---------- the driver ----------
// Sketchfab "Race Car Driver - Low Poly" (tomkart), built by scripts/cockpit/build-driver.mjs into public/models/driver.glb:
// pieces in metres grouped by segment, joints in the extras. Here it is skinned onto a small skeleton (one bone per
// segment; the sleeve, one piece from shoulder to cuff, bends at the elbow) and posed every frame by aiming the bones.

let driverAsset = null, driverLoading = null;
export function loadDriver() {

	if ( driverAsset ) return Promise.resolve( driverAsset );
	return driverLoading = driverLoading || new GLTFLoader().loadAsync( './models/driver.glb' ).then( g => {

		const root = g.scene.getObjectByName( 'driver' ) || g.scene;
		const J = {}; for ( const k in root.userData.joints ) J[ k ] = new THREE.Vector3( ...root.userData.joints[ k ] );
		driverAsset = { scene: g.scene, J };
		return driverAsset;

	} ).catch( e => { console.warn( 'driver', e ); return null; } );

}

export const driverNow = () => driverAsset; // the figure if it is in already (moto-look.js)
const BONES = [ 'root', 'spine', 'head', 'uarm_l', 'farm_l', 'hand_l', 'uarm_r', 'farm_r', 'hand_r', 'thigh_l', 'shin_l', 'foot_l', 'thigh_r', 'shin_r', 'foot_r' ];
const BI = Object.fromEntries( BONES.map( ( b, i ) => [ b, i ] ) );

// basis quaternion: x' = d (the bone's direction), y' = side ⟂ d
const _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
function basis( d, side, q ) {

	_a.copy( d ).normalize();
	_b.copy( side ).addScaledVector( _a, - side.dot( _a ) ); if ( _b.lengthSq() < 1e-8 ) _b.set( 0, 0, 1 ).addScaledVector( _a, - _a.z ); _b.normalize();
	_c.crossVectors( _a, _b );
	_m.makeBasis( _a, _b, _c );
	return q.setFromRotationMatrix( _m );

}

// The helmet's paint as a map over a sphere (u round from the car's right through the front, v from the top), by car:
// f108 = Marko Asmer's 2008 BMW Sauber helmet after the photographs Martin sent. Used by the drawn stand-in helmet
// (car.js) and laid on the driver figure's own helmet by direction from its middle (Driver, below).
const helmetMaps = {};
export function helmetMap( id ) {

	if ( helmetMaps[ id ] ) return helmetMaps[ id ];
	const c = document.createElement( 'canvas' ); c.width = 1024; c.height = 512; const x = c.getContext( '2d' );

	// the sphere's map: a = degrees round from the front (+ = the car's left), t = 0 at the top .. 1 at the bottom
	const W = 1024, H = 512, X = a => W * ( 0.25 + a / 360 ), Y = t => H * t;
	const ORANGE = '#f2611a', BLACK = '#0c0c0e';
	const poly = ( pts, fill, stroke, lw ) => { for ( const o of [ - W, 0, W ] ) { x.beginPath(); pts.forEach( ( [ a, t ], k ) => k ? x.lineTo( X( a ) + o, Y( t ) ) : x.moveTo( X( a ) + o, Y( t ) ) ); x.closePath(); if ( fill ) { x.fillStyle = fill; x.fill(); } if ( stroke ) { x.lineJoin = 'round'; x.lineWidth = lw; x.strokeStyle = stroke; x.stroke(); } } };
	x.fillStyle = '#f3f3f1'; x.fillRect( 0, 0, W, H ); // white shell: chin and lower sides
	const sil = x.createLinearGradient( 0, 0, 0, Y( 0.5 ) ); sil.addColorStop( 0, '#e6e8eb' ); sil.addColorStop( 0.6, '#b4b8bd' ); sil.addColorStop( 1, '#d5d8dc' );
	x.fillStyle = sil; x.fillRect( 0, 0, W, Y( 0.47 ) ); // the silver crown
	for ( const sg of [ 1, - 1 ] ) {

		// black chevrons in the silver over the forehead
		for ( let k = 0; k < 3; k ++ ) poly( [ [ sg * 4, 0.3 - k * 0.07 ], [ sg * ( 34 + k * 8 ), 0.2 - k * 0.05 ], [ sg * ( 30 + k * 8 ), 0.235 - k * 0.05 ], [ sg * 4, 0.325 - k * 0.07 ] ], '#3a3d42' );
		// the orange back of the crown and the band down behind the ear
		poly( [ [ sg * 118, 0 ], [ sg * 181, 0 ], [ sg * 181, 0.5 ], [ sg * 140, 0.48 ], [ sg * 122, 0.3 ] ], ORANGE );
		poly( [ [ sg * 112, 0.3 ], [ sg * 146, 0.36 ], [ sg * 132, 1 ], [ sg * 100, 1 ], [ sg * 104, 0.62 ] ], ORANGE, BLACK, 4 );
		// five blades sweeping forward over the crown, black-edged, each lower one reaching further round
		for ( let k = 0; k < 5; k ++ ) {

			const t0 = 0.07 + k * 0.075, tip = 18 + k * 17;
			poly( [ [ sg * 150, t0 - 0.02 ], [ sg * ( tip + 50 ), t0 - 0.012 ], [ sg * tip, t0 + 0.05 ], [ sg * ( tip + 46 ), t0 + 0.034 ], [ sg * 150, t0 + 0.058 ] ], ORANGE, BLACK, 5 );

		}
		// the blue panel behind the visor, light towards the front, a silver edge
		for ( const o of [ - W, 0, W ] ) {

			const bl = x.createLinearGradient( X( sg * 105 ) + o, 0, X( sg * 30 ) + o, 0 ); bl.addColorStop( 0, '#1a37a8' ); bl.addColorStop( 1, '#3f9be6' );
			x.beginPath(); [ [ 104, 0.5 ], [ 62, 0.53 ], [ 30, 0.69 ], [ 44, 0.8 ], [ 98, 0.75 ] ].forEach( ( [ a, t ], k ) => k ? x.lineTo( X( sg * a ) + o, Y( t ) ) : x.moveTo( X( sg * a ) + o, Y( t ) ) ); x.closePath();
			x.fillStyle = bl; x.fill(); x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = '#dfe3e8'; x.stroke(); x.lineWidth = 1.5; x.strokeStyle = BLACK; x.stroke();

		}
		// the dark blue band low on the side
		poly( [ [ sg * 38, 0.85 ], [ sg * 98, 0.83 ], [ sg * 96, 0.94 ], [ sg * 42, 0.95 ] ], '#0c1c4a' );

	}
	// the roundel on the forehead (wider on the map than it is tall: the map is stretched there)
	const cx = X( 0 ), cy = Y( 0.275 ), ry = 21, rx = ry / Math.sin( 0.275 * Math.PI ) * 1.0;
	x.save(); x.translate( cx, cy ); x.scale( rx / ry, 1 );
	x.beginPath(); x.arc( 0, 0, ry, 0, Math.PI * 2 ); x.fillStyle = BLACK; x.fill();
	for ( let q = 0; q < 4; q ++ ) { x.beginPath(); x.moveTo( 0, 0 ); x.arc( 0, 0, ry * 0.66, q * Math.PI / 2, ( q + 1 ) * Math.PI / 2 ); x.closePath(); x.fillStyle = q % 2 ? '#f4f4f4' : '#1c69d4'; x.fill(); }
	x.restore();
	// the neck opening
	x.fillStyle = BLACK; x.fillRect( 0, Y( 0.965 ), W, H );

	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping;
	return helmetMaps[ id ] = t;

}

// the overalls' chest: the team's dark blue band edged in red across it (v runs from the hips to the neck)
let bandTex = null;
function suitBand( col ) {

	if ( bandTex ) return bandTex;
	const c = document.createElement( 'canvas' ); c.width = 4; c.height = 128; const x = c.getContext( '2d' );
	x.fillStyle = '#' + col.toString( 16 ).padStart( 6, '0' ); x.fillRect( 0, 0, 4, 128 );
	x.fillStyle = '#c8102e'; x.fillRect( 0, 30, 4, 30 ); x.fillStyle = '#0c1c4a'; x.fillRect( 0, 33, 4, 24 ); // v 0.53 .. 0.77: the chest
	bandTex = new THREE.CanvasTexture( c ); bandTex.colorSpace = THREE.SRGBColorSpace;
	return bandTex;

}
// `seen`: the figure also sits in the car in the outside views (an open cockpit), head and helmet on
// plain: no team's band on the chest; leg: trousers of another colour (the motorcycle's rider)
const SUITS = { ktm300: { suit: 0xd8480c, leg: 0x1b1c20, glove: 0x16161a, boot: 0x1a1a1e, plain: true, helmet: 0xe9e9e6 }, f108: { suit: 0xf1f1ee, glove: 0xe6e6e2, boot: 0x16161a, helmet: true, seen: true } };
export const driverSeen = id => !! ( SUITS[ id ] && SUITS[ id ].seen );
export class Driver {

	constructor( asset ) {

		const J = this.J = {};
		for ( const k in asset.J ) J[ k ] = asset.J[ k ].clone();
		// the elbow: 53 % of the way from shoulder to wrist (the model's sleeve is one piece)
		for ( const s of [ 'l', 'r' ] ) J[ 'elbow_' + s ] = J[ 'shoulder_' + s ].clone().lerp( J[ 'wrist_' + s ], 0.53 );
		this.group = new THREE.Group();
		// bones in the rest pose (world = model frame), all unrotated
		const jp = { root: J.pelvis, spine: J.pelvis, head: J.neck, uarm_l: J.shoulder_l, farm_l: J.elbow_l, hand_l: J.wrist_l, uarm_r: J.shoulder_r, farm_r: J.elbow_r, hand_r: J.wrist_r,
			thigh_l: J.hip_l, shin_l: J.knee_l, foot_l: J.ankle_l, thigh_r: J.hip_r, shin_r: J.knee_r, foot_r: J.ankle_r };
		const parent = { spine: 'root', head: 'spine', uarm_l: 'spine', farm_l: 'uarm_l', hand_l: 'farm_l', uarm_r: 'spine', farm_r: 'uarm_r', hand_r: 'farm_r',
			thigh_l: 'root', shin_l: 'thigh_l', foot_l: 'shin_l', thigh_r: 'root', shin_r: 'thigh_r', foot_r: 'shin_r' };
		this.bones = BONES.map( b => { const o = new THREE.Bone(); o.name = b; return o; } );
		for ( const b of BONES ) {

			const o = this.bones[ BI[ b ] ];
			if ( parent[ b ] ) { this.bones[ BI[ parent[ b ] ] ].add( o ); o.position.copy( jp[ b ] ).sub( jp[ parent[ b ] ] ); } else o.position.copy( jp[ b ] );

		}

		this.rest = jp;
		this.group.add( this.bones[ 0 ] );
		this.group.updateMatrixWorld( true );
		this.skeleton = new THREE.Skeleton( this.bones );
		this.head = [];
		asset.scene.updateMatrixWorld( true );
		asset.scene.traverse( o => {

			if ( ! o.isMesh ) return;
			const seg = o.parent.name;
			let g = o.geometry.clone(); g.applyMatrix4( o.matrixWorld );
			// The helmet's shell gets a map laid on by direction from its middle, as a sphere's (helmetMap; a triangle across
			// the seam at the back takes u past 1, the map repeats); the overalls one by height (the band across the chest).
			const shellMesh = seg === 'head' && /trasparent/i.test( o.material.name ) && o.geometry.attributes.position.count > 100;
			if ( shellMesh || /^(torso|uarm)/.test( seg ) ) {

				g = g.toNonIndexed(); g.computeBoundingBox();
				const Q = g.attributes.position, uv = new Float32Array( Q.count * 2 ), bb = g.boundingBox, cx = ( bb.min.x + bb.max.x ) / 2, cy = ( bb.min.y + bb.max.y ) / 2, cz = ( bb.min.z + bb.max.z ) / 2;
				for ( let i = 0; i < Q.count; i ++ ) {

					if ( shellMesh ) { _v.fromBufferAttribute( Q, i ); _v.x -= cx; _v.y -= cy; _v.z = ( _v.z - cz ) / 1.1; _v.normalize(); let ph = Math.atan2( _v.z, - _v.x ); if ( ph < 0 ) ph += Math.PI * 2; uv[ i * 2 ] = ph / ( Math.PI * 2 ); uv[ i * 2 + 1 ] = 1 - Math.acos( Math.max( - 1, Math.min( 1, _v.y ) ) ) / Math.PI; }
					else { uv[ i * 2 ] = 0.5; uv[ i * 2 + 1 ] = ( Q.getY( i ) - J.pelvis.y ) / ( J.neck.y - J.pelvis.y ); }

				}
				if ( shellMesh ) for ( let t = 0; t < Q.count; t += 3 ) { const us = [ uv[ t * 2 ], uv[ t * 2 + 2 ], uv[ t * 2 + 4 ] ]; if ( Math.max( ...us ) - Math.min( ...us ) > 0.5 ) for ( let k = 0; k < 3; k ++ ) if ( us[ k ] < 0.5 ) uv[ ( t + k ) * 2 ] += 1; }
				g.setAttribute( 'uv', new THREE.BufferAttribute( uv, 2 ) ); g.computeVertexNormals();

			}
			const P = g.attributes.position, n = P.count;
			const si = new Uint16Array( n * 4 ), sw = new Float32Array( n * 4 );
			for ( let i = 0; i < n; i ++ ) {

				let b0 = seg, b1 = seg, t = 0;
				if ( seg === 'torso' ) b0 = b1 = 'spine';
				_v.fromBufferAttribute( P, i );
				const sd = seg.slice( - 1 );
				if ( seg.startsWith( 'uarm' ) ) {

					// the sleeve bends at the elbow: blended over 6 cm round it
					const S = J[ 'shoulder_' + sd ], E = J[ 'elbow_' + sd ];
					_w.copy( J[ 'wrist_' + sd ] ).sub( S ); const L = _w.length(); _w.divideScalar( L );
					const e = E.clone().sub( S ).dot( _w ), x = _v.clone().sub( S ).dot( _w );
					t = THREE.MathUtils.smoothstep( x, e - 0.03, e + 0.03 ); b1 = 'farm_' + sd;

				}

				if ( seg.startsWith( 'thigh' ) ) {

					const K = J[ 'knee_' + sd ]; t = THREE.MathUtils.smoothstep( K.y + 0.06 - _v.y, 0, 0.06 ) * 0.5; b1 = 'shin_' + sd;

				}

				si[ i * 4 ] = BI[ b0 ]; si[ i * 4 + 1 ] = BI[ b1 ]; sw[ i * 4 ] = 1 - t; sw[ i * 4 + 1 ] = t;

			}

			g.setAttribute( 'skinIndex', new THREE.Uint16BufferAttribute( si, 4 ) );
			g.setAttribute( 'skinWeight', new THREE.Float32BufferAttribute( sw, 4 ) );
			const mat = o.material.clone(); mat.side = THREE.FrontSide;
			if ( /trasparent|glass/i.test( mat.name ) ) { mat.transparent = true; mat.opacity = 0.55; }
			const m = new THREE.SkinnedMesh( g, mat );
			m.bind( this.skeleton, new THREE.Matrix4() );
			m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.userData.sh = 1; m.userData.seg = seg; m.userData.mat0 = mat; m.userData.part = shellMesh ? 'shell' : /glass/i.test( mat.name ) ? 'visor' : /HANS/i.test( mat.name ) ? 'hans' : seg === 'head' && /trasparent/i.test( mat.name ) ? 'peak' : seg === 'head' ? 'face' : '';
			this.group.add( m );
			if ( seg === 'head' || /HANS/i.test( mat.name ) ) this.head.push( m );

		} );
		this.shift = { t: 1, from: 0, to: 0, side: 'r' };
		this.pedal = { thr: 0, brk: 0, clu: 0 };

	}

	showHead( on ) { for ( const m of this.head ) m.visible = on; }

	// The overalls by car (SUITS): the figure came in red overalls and blue gloves; in the F1 car it wears BMW Sauber's white
	// overalls, white gloves and dark boots (Martin, 13 Dec 2026, after the photographs of Marko Asmer). null = as it came.
	setSuit( id ) {

		this.seat = SEAT[ id ] || SEAT0;

		const S = SUITS[ id ] || null;
		if ( this.suitId === ( S ? id : null ) ) return;
		this.suitId = S ? id : null;
		for ( const m of this.group.children ) {

			if ( ! m.isSkinnedMesh ) continue;
			if ( m.material !== m.userData.mat0 ) { m.material.dispose(); m.material = m.userData.mat0; }
			if ( ! S ) continue;
			const seg = m.userData.seg || '', part = m.userData.part, mt = m.userData.mat0.clone(); mt.map = null; mt.metalness = 0; mt.roughness = 0.85; mt.transparent = false; mt.opacity = 1;
			if ( part === 'shell' ) { if ( ! S.helmet ) { mt.dispose(); continue; } mt.color.set( S.helmet === true ? 0xffffff : S.helmet ); if ( S.helmet === true ) mt.map = helmetMap( id ); mt.roughness = 0.22; mt.metalness = 0.12; }
			else if ( part === 'visor' ) { if ( ! S.helmet ) { mt.dispose(); continue; } mt.color.set( S.helmet === true ? 0xc3cad2 : 0x22262c ); mt.roughness = 0.2; mt.metalness = 0.8; }
			else if ( part === 'peak' ) { if ( ! S.helmet ) { mt.dispose(); continue; } mt.color.set( 0xf4f4f2 ); mt.roughness = 0.4; }
			else if ( part === 'hans' ) mt.color.set( 0x17171a );
			else if ( part === 'face' ) { mt.dispose(); continue; }
			else if ( S.plain && seg !== 'torso' && ! /^(uarm|farm|hand|foot)/.test( seg ) ) mt.color.set( S.leg );
			else if ( seg === 'torso' && ! S.plain ) { mt.color.set( 0xffffff ); mt.map = suitBand( S.suit ); }
			else mt.color.set( seg.startsWith( 'hand' ) ? S.glove : seg.startsWith( 'foot' ) ? S.boot : S.suit );
			m.material = mt;

		}

	}

	// aim bone b (world rotation wanted: rest direction dRest -> d, rest side sRest -> side)
	aim( b, dRest, d, sRest, side, parentQ ) {

		const q0 = basis( dRest, sRest, new THREE.Quaternion() ), q1 = basis( d, side, new THREE.Quaternion() );
		const qw = q1.multiply( q0.invert() );
		const bone = this.bones[ BI[ b ] ];
		bone.quaternion.copy( parentQ ).invert().multiply( qw );
		return qw;

	}

	// Where each hand is on the rim (14 Dec 2026, Martin: "the wheel turns far more than the hands; the hands must turn with it,
	// no slipping. The rim may only slide through the hands in a power slide on opposite lock, or when the wheel is let go and
	// winds back by itself, as in real life"). Before, the hands followed the wheel 1 rad either way and the rim slid through
	// them beyond that; a road car turns its wheel 1.2..1.9 turns each way.
	// Now a hand holds its place on the rim (`rel`, the angle in the wheel's own frame) and turns with it. When a hand has
	// gone `REACH` round from its home (a quarter to three), it lets go and moves over (shuffle steering): lifted a few
	// centimetres towards the driver, to its home plus a lead in the way the wheel is turning, in `MOVE` s, and grips there.
	// One hand at a time; the other holds. Back near the middle the hands walk back home the same way. The rim slides through
	// the hands only when p.slide says so (main.js: the steering let go and the wheel winding back, or a fast flick in a
	// drift), or when the wheel turns faster than two hands can keep up with (`HARD`: a hand never goes further than that).
	handsOn( p ) {

		const REACH = 1.1, HARD = 2.4, MOVE = 0.12, LEAD = 0.55, dt = Math.min( 0.1, p.dt || 1 / 60 );
		const A = p.angle, H = this.hands || ( this.hands = { l: { home: 0.17, rel: 0.17 - A, mode: 0, t: 0 }, r: { home: Math.PI - 0.17, rel: Math.PI - 0.17 - A, mode: 0, t: 0 }, A } );
		const dA = A - H.A; H.A = A;
		const lev = ( p.side > 0 ? 'r' : 'l' );
		for ( const s of [ 'l', 'r' ] ) {

			const h = H[ s ], o = H[ s === 'l' ? 'r' : 'l' ];
			if ( s === lev && p.shift > 0.01 ) { h.mode = 2; h.phi = h.home; h.lift = 0; continue; } // at the lever
			if ( h.mode === 2 ) { h.mode = 0; h.rel = h.home - A; } // back from the lever: it takes the rim at home
			if ( h.mode === 1 ) {

				// moving over: from where it let go to its new grip, which turns on with the rim meanwhile
				h.t += dt;
				const k = Math.min( 1, h.t / MOVE ), e = k * k * ( 3 - 2 * k );
				h.to += dA;
				h.phi = h.from + ( h.to - h.from ) * e;
				h.lift = Math.sin( Math.PI * k ) * 0.05;
				if ( k >= 1 ) { h.mode = 0; h.rel = h.to - A; h.lift = 0; }
				continue;

			}

			h.lift = 0;
			let phi = h.rel + A;
			if ( p.slide ) {

				// the rim slides through a loose hand, which drifts back home
				phi = ( h.phi ?? phi ) + ( h.home - ( h.phi ?? phi ) ) * Math.min( 1, dt * 6 );
				h.rel = phi - A;

			}

			const off = phi - h.home;
			// too far round: let go and move over, if the other hand is holding
			const free = o.mode === 0 || o.mode === 2;
			if ( free && Math.abs( off ) > REACH ) { h.mode = 1; h.t = 0; h.from = phi; h.to = h.home + Math.sign( dA || - off ) * LEAD; h.phi = phi; continue; }
			// back near the middle with the wheel still: walk home
			if ( free && ! p.slide && Math.abs( A ) < 0.35 && Math.abs( dA ) < 0.004 && Math.abs( off ) > 0.45 ) { h.mode = 1; h.t = 0; h.from = phi; h.to = h.home; h.phi = phi; continue; }
			// the hard limit: the rim slides rather than the arm twisting off
			if ( Math.abs( off ) > HARD ) { phi = h.home + Math.sign( off ) * HARD; h.rel = phi - A; }
			h.phi = phi;

		}

		return H;

	}

	// one arm: the hand's grip at G, its fingers along dh, its palm towards `palm`; S the shoulder, qSpine the torso's turn
	reach( s, S, G, dh, palm, qSpine, bend ) { // bend: which way the elbow points (else down and out)

		const J = this.J, sg = s === 'l' ? 1 : - 1;
		const Lg = J[ 'grip_' + s ].distanceTo( J[ 'wrist_' + s ] ), L1 = J[ 'elbow_' + s ].distanceTo( J[ 'shoulder_' + s ] ), L2 = J[ 'wrist_' + s ].distanceTo( J[ 'elbow_' + s ] );
		const Wr = G.clone().addScaledVector( dh, - Lg );
		// two-bone reach: the elbow drops down and out
		const toW = Wr.clone().sub( S ); let dist = toW.length();
		dist = Math.min( dist, ( L1 + L2 ) * 0.999 ); toW.setLength( dist );
		const a = ( L1 * L1 - L2 * L2 + dist * dist ) / ( 2 * dist ), h = Math.sqrt( Math.max( 0, L1 * L1 - a * a ) );
		const dir = toW.clone().normalize();
		const pl = bend || new THREE.Vector3( sg * 0.8, - 1, - 0.2 ), pole = pl.clone().addScaledVector( dir, - pl.dot( dir ) ).normalize();
		const E = S.clone().addScaledVector( dir, a ).addScaledVector( pole, h );
		const Wp = S.clone().add( toW );
		// bone aims; rest directions from the rest joints, the side reference is the bend (pole) for the arm
		const restUp = J[ 'elbow_' + s ].clone().sub( J[ 'shoulder_' + s ] ), restFo = J[ 'wrist_' + s ].clone().sub( J[ 'elbow_' + s ] ), restH = J[ 'grip_' + s ].clone().sub( J[ 'wrist_' + s ] );
		const fwd = new THREE.Vector3( 0, 0, 1 );
		const qU = this.aim( 'uarm_' + s, restUp, E.clone().sub( S ), fwd, pole.clone().negate(), qSpine );
		const qF = this.aim( 'farm_' + s, restFo, Wp.clone().sub( E ), fwd, pole.clone().negate(), qU );
		this.aim( 'hand_' + s, restH, dh, new THREE.Vector3( - sg, 0, 0 ), palm, qF );

	}

	// Standing (the model's own pose), the eye at the group's origin, the hands where they are told: the bystander of the
	// replay's phone camera (filmer.js). hands: { l: { G, d, palm }, r: { ... } } in the group's frame, +z the way he faces.
	stand( hands ) {

		const J = this.J, q = new THREE.Quaternion(), at = J.pelvis.clone().sub( J.eye );
		for ( const o of this.bones ) o.quaternion.identity();
		this.bones[ 0 ].position.copy( at );
		for ( const s of [ 'l', 'r' ] ) this.reach( s, J[ 'shoulder_' + s ].clone().sub( J.eye ), hands[ s ].G, hands[ s ].d, hands[ s ].palm, q );

	}

	// one leg: the ankle at P, the knee bent towards `bend`, the foot along fd; H the hip, qR the pelvis' turn (the motorcycle's rider)
	leg( s, H, P, bend, fd, qR ) {

		const J = this.J, restT = J[ 'knee_' + s ].clone().sub( J[ 'hip_' + s ] ), restS = J[ 'ankle_' + s ].clone().sub( J[ 'knee_' + s ] ), restF = J[ 'toe_' + s ].clone().sub( J[ 'ankle_' + s ] ), L1 = restT.length(), L2 = restS.length();
		const to = P.clone().sub( H ), dist = Math.min( to.length(), ( L1 + L2 ) * 0.995 ); to.setLength( dist );
		const a = ( L1 * L1 - L2 * L2 + dist * dist ) / ( 2 * dist ), h = Math.sqrt( Math.max( 0, L1 * L1 - a * a ) ), dir = to.clone().normalize(), pole = bend.clone().addScaledVector( dir, - bend.dot( dir ) ).normalize();
		const K = H.clone().addScaledVector( dir, a ).addScaledVector( pole, h ), fwd = new THREE.Vector3( 0, 0, 1 );
		const qT = this.aim( 'thigh_' + s, restT, K.clone().sub( H ), fwd, pole, qR ), qS = this.aim( 'shin_' + s, restS, H.clone().add( to ).sub( K ), fwd, pole, qT );
		this.aim( 'foot_' + s, restF, fd, new THREE.Vector3( 0, 1, 0 ), new THREE.Vector3( 0, 1, 0 ), qS );

	}
	get at() { return BI; }

	// lay the driver into a car. p: { eye, C, N, R, side (+1 = he sits on the left), angle (the wheel's turn), shift (0..1 hand
	// at the lever), thr, brk, clu (0..1) }
	pose( p ) {

		const J = this.J, R = this.rest, b = this.bones;
		// a road car's back leans 17 degrees; a single-seater's driver lies in the tub (SEAT), his head held upright
		const seat = this.seat || SEAT0, recline = seat.recline;
		const qSpine = new THREE.Quaternion().setFromAxisAngle( _u.set( 1, 0, 0 ), - recline );
		const qHead = new THREE.Quaternion().setFromAxisAngle( _u.set( 1, 0, 0 ), - seat.head ); // world lean of the head
		// the pelvis where the eye comes to the car's eye point
		const pel = p.eye.clone().sub( J.eye.clone().sub( J.neck ).applyQuaternion( qHead ) ).sub( J.neck.clone().sub( J.pelvis ).applyQuaternion( qSpine ) );
		b[ 0 ].position.copy( pel ); b[ 0 ].quaternion.identity();
		b[ BI.spine ].quaternion.copy( qSpine );
		b[ BI.head ].quaternion.copy( qSpine ).invert().multiply( qHead );
		const W = J0 => J0.clone().sub( J.pelvis ).applyQuaternion( qSpine ).add( pel ); // a point fixed to the torso -> body frame

		// ---- arms: the hands on the rim at a quarter to three, turning with the wheel up to 110 degrees ----
		const N = p.N, C = p.C;
		const U = _u.set( 1, 0, 0 ).addScaledVector( N, - N.x ).normalize().clone(); // the wheel's "left" in its plane
		const V = new THREE.Vector3().crossVectors( U, N ).negate(); // its "up": U x N points down
		const hands = this.handsOn( p );
		for ( const s of [ 'l', 'r' ] ) {

			const sg = s === 'l' ? 1 : - 1; // the driver's left hand is on the wheel's +x side
			const phi = hands[ s ].phi;
			let G = C.clone().addScaledVector( U, Math.cos( phi ) * p.R ).addScaledVector( V, Math.sin( phi ) * p.R );
			if ( hands[ s ].lift > 0 ) G.addScaledVector( N, hands[ s ].lift ); // off the rim while it moves to grip again
			const lever = ( p.side > 0 ? 'r' : 'l' ) === s ? p.shift : 0; // the hand nearer the middle works the lever
			if ( lever > 0 ) G.lerp( p.knob, lever );
			const S = W( J[ 'shoulder_' + s ] );
			// the hand comes from the driver's side, fingers round the rim forward
			const dh = G.clone().sub( S ).normalize().addScaledVector( N, - 0.6 ).normalize();
			if ( lever > 0 ) dh.lerp( new THREE.Vector3( 0, - 1, 0.25 ).normalize(), lever ).normalize();
			// the palm faces the middle of the wheel (rest: the palm faces his thigh, -x for the left hand)
			const palm = C.clone().sub( G ); if ( lever > 0 ) palm.lerp( new THREE.Vector3( - sg, 0, 0 ), lever );
			this.reach( s, S, G, dh, palm, qSpine );

		}

		// ---- legs: heels on the floor, feet on the pedals ----
		const qR = new THREE.Quaternion();
		for ( const s of [ 'l', 'r' ] ) {

			const sg = s === 'l' ? 1 : - 1;
			const H = W( J[ 'hip_' + s ] );
			// the right foot covers throttle and brake, the left one the clutch (driver on the left; mirrored on the right)
			const right = ( s === 'r' ) === ( p.side > 0 );
			const press = right ? Math.max( p.thr, p.brk ) : p.clu;
			const across = right ? ( p.brk > p.thr ? - 0.02 : - 0.12 ) * p.side : 0.1 * p.side;
			const A = new THREE.Vector3( C.x + across - ( right ? 0 : 0 ), H.y + seat.heel + press * 0.02, H.z + seat.reach + press * 0.05 );
			const restT = J[ 'knee_' + s ].clone().sub( J[ 'hip_' + s ] ), restS = J[ 'ankle_' + s ].clone().sub( J[ 'knee_' + s ] ), restF = J[ 'toe_' + s ].clone().sub( J[ 'ankle_' + s ] );
			const L1 = restT.length(), L2 = restS.length();
			const toA = A.clone().sub( H ); let dist = Math.min( toA.length(), ( L1 + L2 ) * 0.995 ); toA.setLength( dist );
			const a = ( L1 * L1 - L2 * L2 + dist * dist ) / ( 2 * dist ), h = Math.sqrt( Math.max( 0, L1 * L1 - a * a ) );
			const dir = toA.clone().normalize();
			const up = new THREE.Vector3( sg * 0.15, 1, 0 ); const pole = up.addScaledVector( dir, - up.dot( dir ) ).normalize();
			const K = H.clone().addScaledVector( dir, a ).addScaledVector( pole, h );
			const Ap = H.clone().add( toA );
			const fwd = new THREE.Vector3( 0, 0, 1 );
			const qT = this.aim( 'thigh_' + s, restT, K.clone().sub( H ), fwd, pole, qR );
			const qS = this.aim( 'shin_' + s, restS, Ap.clone().sub( K ), fwd, pole, qT );
			// the foot leans up on the pedal, flatter when pressed
			const fd = new THREE.Vector3( 0, 0.75 - press * 0.35, 1 );
			this.aim( 'foot_' + s, restF, fd, new THREE.Vector3( 0, 1, 0 ), new THREE.Vector3( 0, 1, - 0.3 ), qS );

		}

	}

}

// ---------- the dials ----------
// Every car has its own instrument cluster (src/clusters.js, drawn after the real car's) on a panel laid on the model's own
// binnacle: cockpit-dash.json { c centre, x to the right, u up (body frame, as the driver sees it), w width in
// metres } (scripts/cockpit/probe.py finds it). The F1 car's display is on its steering wheel (`digi`). A car with neither
// gets the old pair of plain dials where a ray from the eye past the top of the wheel meets the dash.
export class Gauges {

	constructor() {

		const c = this.canvas = document.createElement( 'canvas' ); c.width = 512; c.height = 224;
		this.ctx = c.getContext( '2d' );
		this.tex = new THREE.CanvasTexture( c ); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
		const mat = new THREE.MeshBasicMaterial( { map: this.tex, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 } );
		this.mesh = new THREE.Mesh( new THREE.PlaneGeometry( 0.25, 0.25 * 224 / 512 ), mat );
		this.mesh.renderOrder = 3; this.mesh.userData.sh = 1;
		this.t = 1; this.last = '';
		this.analog = this.mesh; this.digital = null; this.digi = false; this.panel = null; this.cluster = null;

	}

	// The F1 car (Martin, 13 Dec 2026: no analogue speedometer and rev counter in its cockpit, the digital bar on the wheel):
	// cockpit-data.json `digi` { c: [ x, y, z ] body frame, w, h } is the display on the steering wheel. A small panel lies
	// on it and turns with the wheel: the row of shift lights, the gear in the middle, km/h left, revs right.
	makeDigital( g ) {

		const c = this.dcanvas = document.createElement( 'canvas' ); c.width = 512; c.height = Math.round( 512 * g.h / g.w );
		this.dctx = c.getContext( '2d' );
		this.dtex = new THREE.CanvasTexture( c ); this.dtex.colorSpace = THREE.SRGBColorSpace; this.dtex.anisotropy = 8;
		const m = new THREE.Mesh( new THREE.PlaneGeometry( g.w, g.h ), new THREE.MeshBasicMaterial( { map: this.dtex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 } ) );
		m.renderOrder = 3; m.userData.sh = 1;
		return m;

	}

	// lay it on the dash behind the wheel, facing the eye. body: the car's body group (meshes to aim at)
	place( id, body, steer, eye, skip ) {

		if ( this.panel ) { this.panel.removeFromParent(); this.panel.traverse( o => { if ( o.isMesh ) { o.geometry.dispose(); if ( o.material.map ) o.material.map.dispose(); o.material.dispose(); } } ); this.panel = null; this.cluster = null; }
		this.analog.removeFromParent(); if ( this.digital ) { this.digital.removeFromParent(); this.digital.geometry.dispose(); this.digital.material.dispose(); this.dtex.dispose(); this.digital = null; }
		this.digi = !! steer.digi; this.last = '';
		if ( this.digi ) {

			const g = steer.digi, m = this.digital = this.mesh = this.makeDigital( g );
			// in the wheel's own group (its origin is the wheel's centre, axes as the body's): it turns with the wheel
			m.position.set( g.c[ 0 ] - steer.C.x, g.c[ 1 ] - steer.C.y, g.c[ 2 ] - steer.C.z ).addScaledVector( steer.N, 0.003 );
			m.quaternion.setFromRotationMatrix( new THREE.Matrix4().lookAt( steer.N, new THREE.Vector3(), new THREE.Vector3( 0, 1, 0 ) ) );
			steer.inner.add( m );
			return;

		}

		const dd = this.dashOf ? this.dashOf( id ) : DASH[ id ], cl = dd && makeCluster( id, dd.h ? dd.w / dd.h : 0 );
		if ( cl ) {

			this.cluster = cl;
			const tex = new THREE.CanvasTexture( cl.canvas ); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
			const m = this.panel = this.mesh = new THREE.Mesh( new THREE.PlaneGeometry( dd.w, dd.w * cl.H / cl.W ),
				new THREE.MeshBasicMaterial( { map: tex, color: 0xc8c8c8, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 } ) );
			const X = new THREE.Vector3( ...dd.x ).normalize(), U = new THREE.Vector3( ...dd.u ); U.addScaledVector( X, - U.dot( X ) ).normalize();
			m.quaternion.setFromRotationMatrix( new THREE.Matrix4().makeBasis( X, U, new THREE.Vector3().crossVectors( X, U ) ) );
			m.position.set( ...dd.c ).add( steer.shift );
			m.renderOrder = 3; m.userData.sh = 1;
			if ( dd.pod ) {

				// a car whose model has no binnacle (Sierra, 930): a plain dark housing behind the panel with a hood over it
				const ph = dd.w * cl.H / cl.W, mat = new THREE.MeshStandardMaterial( { color: 0x0e0e10, roughness: 0.85 } );
				const box = new THREE.Mesh( new THREE.BoxGeometry( dd.w + 0.03, ph + 0.024, 0.11 ), mat ); box.position.z = - 0.058;
				const hood = new THREE.Mesh( new THREE.BoxGeometry( dd.w + 0.05, 0.014, 0.17 ), mat ); hood.position.set( 0, ph / 2 + 0.018, - 0.02 );
				for ( const o of [ box, hood ] ) { o.userData.sh = 1; o.receiveShadow = true; m.add( o ); }

			}

			body.add( m );
			return;

		}

		this.mesh = this.analog;
		const target = steer.C.clone().addScaledVector( steer.N, - 0.12 ).add( new THREE.Vector3( 0, 0.075, 0 ) );
		const dir = target.clone().sub( eye ).normalize();
		const rc = new THREE.Raycaster( eye.clone(), dir.clone(), 0.2, 1.4 ); // (the ray keeps the vectors it is given)
		body.updateMatrixWorld( true );
		const inv = body.matrixWorld.clone().invert();
		rc.ray.applyMatrix4( body.matrixWorld );
		const hits = rc.intersectObject( body, true ).filter( h => h.object.isMesh && ! skip( h.object ) && ! h.object.material.transparent );
		let at = target;
		if ( hits.length ) at = hits[ 0 ].point.applyMatrix4( inv ).addScaledVector( dir, - 0.012 );
		const d = at.distanceTo( eye );
		this.mesh.position.copy( at );
		this.mesh.quaternion.setFromRotationMatrix( new THREE.Matrix4().lookAt( eye, at, new THREE.Vector3( 0, 1, 0 ) ) );
		this.mesh.scale.setScalar( THREE.MathUtils.clamp( d / 0.72, 0.6, 1.2 ) );
		body.add( this.mesh );

	}

	// s: { rpm, redline, kmh, gear, thr, boost, fuel }
	update( dt, s ) {

		this.t += dt;
		if ( this.t < 1 / 30 ) return;
		this.t = 0;
		const { rpm, redline, kmh, gear } = s;
		const now = new Date();
		const key = Math.round( rpm / 20 ) + ',' + Math.round( kmh * 2 ) + ',' + gear + ( this.cluster ? ',' + Math.round( ( s.boost || 0 ) * 40 ) + ',' + Math.round( ( s.fuel || 0 ) * 100 ) + ',' + Math.round( ( s.thr || 0 ) * 20 ) + ',' + now.getMinutes() : '' );
		if ( key === this.last ) return;
		this.last = key;
		if ( this.cluster ) {

			this.cluster.draw( { rpm, redline, kmh, gear, thr: s.thr || 0, boost: s.boost || 0, fuel: s.fuel ?? 0.7, now } );
			this.panel.material.map.needsUpdate = true;
			return;

		}

		if ( this.digi ) {

			const x = this.dctx, W = 512, H = this.dcanvas.height, r = Math.max( 0, Math.min( 1, ( rpm / redline - 0.62 ) / 0.36 ) );
			x.fillStyle = '#07080a'; x.fillRect( 0, 0, W, H );
			// fifteen shift lights: green, red, blue, filling from the left; all of them flash blue at the limit
			const n = 15, lit = Math.round( r * n ), top = rpm >= redline, lh = H * 0.24, lw = W / n;
			for ( let i = 0; i < n; i ++ ) {

				const col = top ? '#3b7bff' : i < 5 ? '#34e04a' : i < 10 ? '#ff2a22' : '#3b7bff';
				x.fillStyle = i < lit || top ? col : '#1a1c20';
				x.beginPath(); x.arc( ( i + 0.5 ) * lw, lh * 0.6, lh * 0.36, 0, Math.PI * 2 ); x.fill();

			}
			// the display: km/h, gear, revs
			x.fillStyle = '#10161a'; x.fillRect( W * 0.04, lh * 1.25, W * 0.92, H - lh * 1.45 );
			const cy = lh * 1.25 + ( H - lh * 1.45 ) / 2 + 2, fh = Math.round( ( H - lh * 1.45 ) * 0.86 );
			x.textBaseline = 'middle'; x.fillStyle = '#d8f3ff';
			x.font = `700 ${ fh }px "Barlow Condensed", "Arial Narrow", sans-serif`;
			x.textAlign = 'left'; x.fillText( String( Math.round( kmh ) ), W * 0.07, cy );
			x.textAlign = 'right'; x.fillText( ( rpm / 1000 ).toFixed( 1 ), W * 0.93, cy ); // thousands of revs
			x.fillStyle = '#ffd23c'; x.textAlign = 'center'; x.font = `800 ${ Math.round( fh * 1.12 ) }px "Barlow Condensed", "Arial Narrow", sans-serif`;
			x.fillText( gear, W * 0.5, cy );
			this.dtex.needsUpdate = true;
			return;

		}

		const x = this.ctx, H = 224;
		x.clearRect( 0, 0, 512, H );
		const dial = ( cx, max, val, step, red, label, fmt ) => {

			const r = 100;
			x.save(); x.translate( cx, 112 );
			x.beginPath(); x.arc( 0, 0, r + 6, 0, Math.PI * 2 ); x.fillStyle = 'rgba(8,9,11,0.92)'; x.fill();
			x.lineWidth = 3; x.strokeStyle = '#3a3d44'; x.stroke();
			const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, ang = v => a0 + ( a1 - a0 ) * Math.min( 1, Math.max( 0, v / max ) );
			if ( red ) { x.beginPath(); x.arc( 0, 0, r - 8, ang( red ), a1 ); x.lineWidth = 10; x.strokeStyle = '#d0302a'; x.stroke(); }
			x.fillStyle = '#e9ecef'; x.strokeStyle = '#e9ecef'; x.font = '600 22px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
			for ( let v = 0; v <= max + 1e-6; v += step ) {

				const a = ang( v ); x.lineWidth = 3; x.beginPath(); x.moveTo( Math.cos( a ) * ( r - 2 ), Math.sin( a ) * ( r - 2 ) ); x.lineTo( Math.cos( a ) * ( r - 16 ), Math.sin( a ) * ( r - 16 ) ); x.stroke();
				x.fillText( fmt( v ), Math.cos( a ) * ( r - 32 ), Math.sin( a ) * ( r - 32 ) );
				const hv = v + step / 2; if ( hv < max ) { const b = ang( hv ); x.lineWidth = 1.5; x.beginPath(); x.moveTo( Math.cos( b ) * ( r - 2 ), Math.sin( b ) * ( r - 2 ) ); x.lineTo( Math.cos( b ) * ( r - 10 ), Math.sin( b ) * ( r - 10 ) ); x.stroke(); }

			}

			x.font = '500 15px "Barlow Condensed", sans-serif'; x.fillStyle = '#9aa1ab'; x.fillText( label, 0, 40 );
			const a = ang( val ); x.lineWidth = 5; x.strokeStyle = '#ff6a1a'; x.lineCap = 'round';
			x.beginPath(); x.moveTo( - Math.cos( a ) * 14, - Math.sin( a ) * 14 ); x.lineTo( Math.cos( a ) * ( r - 12 ), Math.sin( a ) * ( r - 12 ) ); x.stroke();
			x.beginPath(); x.arc( 0, 0, 9, 0, Math.PI * 2 ); x.fillStyle = '#1b1d21'; x.fill();
			x.restore();

		};
		const rmax = Math.ceil( ( redline + 1000 ) / 1000 ) * 1000;
		dial( 128, rmax, rpm, 1000, redline, 'RPM x1000', v => String( v / 1000 ) );
		const smax = kmh > 260 ? 340 : 280;
		dial( 384, smax, kmh, 20, 0, 'km/h', v => v % 40 === 0 ? String( v ) : '' );
		x.font = '700 30px "Barlow Condensed", sans-serif'; x.fillStyle = '#ffb02e'; x.textAlign = 'center';
		x.fillText( gear, 128, 170 ); x.fillText( String( Math.round( kmh ) ), 384, 170 );
		this.tex.needsUpdate = true;

	}

}
