import * as THREE from 'three';
import KR from './kristiine-data.json';
import { buildVigur, kickAt } from './vigur.js';
import { coneGeometry } from './airport.js';
import { COURSE, LEVEL, coursePath, kristiineTracks, f as F, toUV } from './kristiine-course.js';

// Kristiine keskus, a model of its own (Martin, 22 Dec 2026: "the car park lies diagonally to the centre and the streets",
// "build the centre as a separate model, properly"). The masses, decks and ramps are one site of src/malls.js on the data of
// scripts/kristiine/build.py (read its head for what is measured). This file adds what only this car park has, all in the
// building's own frame (u along its long walls, v across):
//   - the bays as painted lines where the rows stand (malls.js tiled one texture along the map's axes: the "diagonal"),
//   - the covered floor's columns and lamp rows, the glass walls of the atrium that comes up through it,
//   - the roof ramp's surround and the walls under it, the doors into the centre and to Coop,
//   - Kristiine vigursõit (class Kristiine): the gymkhana on the covered floor, over the bridge onto the old roof deck.
export { kristiineTracks };
const SITE = KR.sites[ 0 ], PARK = SITE.park;
const SLAB = 0.45; // as malls.js
const CENTRE = F( - 1210, 745 );

const yawU = Math.atan2( - PARK.u[ 1 ], PARK.u[ 0 ] ); // turns a box's local x onto u

export function kristiineExtras( malls, B, d, gy ) {

	const P = d.park, yF = P.floor, yR = P.roof, yN = P.ne, top = yR - SLAB;
	const LV = { floor: yF, roof: yR, ne: yN };
	// a flat quad facing up from four frame points
	const up = ( mat, q, y ) => {

		const p = q.map( ( [ u, v ] ) => F( u, v ) );
		const cr = ( p[ 1 ][ 0 ] - p[ 0 ][ 0 ] ) * ( p[ 2 ][ 1 ] - p[ 0 ][ 1 ] ) - ( p[ 1 ][ 1 ] - p[ 0 ][ 1 ] ) * ( p[ 2 ][ 0 ] - p[ 0 ][ 0 ] );
		const o = cr < 0 ? p : [ p[ 3 ], p[ 2 ], p[ 1 ], p[ 0 ] ];
		B.quad( mat, ...o.map( a => [ a[ 0 ], y, a[ 1 ] ] ), [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ], false );

	};
	// a vertical wall between two frame points, seen from the side `out` points to ( du, dv ); both: the back too
	const wall = ( mat, a, b, y0a, y0b, y1a, y1b, out, hard = true, both = false, s = 3 ) => {

		let [ ax, az ] = F( ...a ), [ bx, bz ] = F( ...b ), ya0 = y0a, yb0 = y0b, ya1 = y1a, yb1 = y1b;
		const L = Math.hypot( bx - ax, bz - az ), o = F( ...out );
		// malls.js Builder.wall faces the right of a -> b: nx = ( az - bz ) / L, nz = ( bx - ax ) / L
		if ( ( az - bz ) / L * o[ 0 ] + ( bx - ax ) / L * o[ 1 ] < 0 ) { [ ax, az, bx, bz ] = [ bx, bz, ax, az ]; [ ya0, yb0, ya1, yb1 ] = [ yb0, ya0, yb1, ya1 ]; }
		B.wall( mat, ax, az, bx, bz, ya0, yb0, ya1, yb1, s, 0, null, hard );
		if ( both ) B.wall( mat, bx, bz, ax, az, yb0, ya0, yb1, ya1, s, 0, null, false );

	};
	// ---- the bays: a line between every two, a back line where two rows stand back to back ----
	const LW = 0.12;
	for ( const [ lv, u0, u1, vb, mode ] of P.rows ) {

		const y = LV[ lv ] + ( lv === 'floor' ? 0.035 : 0.03 ), mat = lv === 'floor' ? 'upaint' : 'paint';
		const v0 = mode === 2 ? vb : vb - 5, v1 = mode === 1 ? vb : vb + 5;
		for ( let u = u0; u <= u1 + 0.01; u += 2.5 ) up( mat, [ [ u - LW / 2, v0 ], [ u + LW / 2, v0 ], [ u + LW / 2, v1 ], [ u - LW / 2, v1 ] ], y );
		if ( mode === 3 ) up( mat, [ [ u0, vb - LW / 2 ], [ u1, vb - LW / 2 ], [ u1, vb + LW / 2 ], [ u0, vb + LW / 2 ] ], y );

	}

	// ---- the covered floor: columns on the rows' back lines, a yellow band at bumper height, lamp strips over the aisles ----
	for ( const [ u, v ] of P.cols ) {

		const [ x, z ] = F( u, v );
		B.box( 'concIn', x, ( yF + top ) / 2, z, 0.55, top - yF, 0.55, yawU, true );
		B.box( 'stripe', x, yF + 0.45, z, 0.57, 0.3, 0.57, yawU, false );

	}

	const wing = d.blocks.find( b => b.id === 'wing' ), A = P.atrium;
	const inWing = ( u, v ) => { const [ x, z ] = F( u, v ); let c = false; const Q = wing.p; for ( let i = 0, j = Q.length - 1; i < Q.length; j = i ++ ) { const a = Q[ i ], b = Q[ j ]; if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) c = ! c; } return c; };
	for ( const v of [ 739.5, 758, 767, 776, 792.5, 801.5, 819.5 ] ) for ( let u = - 1252; u < - 1172; u += 9 ) {

		if ( ! inWing( u - 1, v ) || ! inWing( u + 1, v ) || ( u > A[ 0 ] - 1.5 && u < A[ 2 ] + 1.5 && v > A[ 1 ] - 0.5 && v < A[ 3 ] + 0.5 ) ) continue;
		const [ x, z ] = F( u, v );
		B.box( 'lamp', x, top - 0.05, z, 1.6, 0.06, 0.22, yawU, false );

	}

	// ---- the atrium comes up through the floor: glass on a low plinth, a frame at every corner ----
	{

		const [ u0, v0, u1, v1 ] = A, c = [ ( u0 + u1 ) / 2, ( v0 + v1 ) / 2 ];
		const E = [ [ [ u0, v0 ], [ u1, v0 ], [ 0, - 1 ] ], [ [ u1, v0 ], [ u1, v1 ], [ 1, 0 ] ], [ [ u1, v1 ], [ u0, v1 ], [ 0, 1 ] ], [ [ u0, v1 ], [ u0, v0 ], [ - 1, 0 ] ] ];
		for ( const [ a, b, o ] of E ) { wall( 'band', a, b, yF, yF, yF + 0.45, yF + 0.45, o, true, false, 1 ); wall( 'curt', a, b, yF + 0.45, yF + 0.45, top, top, o, true, false, 6 ); }
		for ( const [ u, v ] of [ [ u0, v0 ], [ u1, v0 ], [ u1, v1 ], [ u0, v1 ] ] ) { const [ x, z ] = F( u + Math.sign( c[ 0 ] - u ) * 0.05, v + Math.sign( c[ 1 ] - v ) * 0.05 ); B.box( 'concIn', x, ( yF + top ) / 2, z, 0.6, top - yF, 0.6, yawU, true ); }

	}

	// ---- the roof ramp: a parapet round its opening in the roof, walls under it on the floor ----
	{

		const R = P.roofRamp, hw = R.w / 2, e = hw + 0.32, uw = R.u - e, ue = R.u + e, vs = R.v0 + 0.32, vn = R.v1;
		// on the roof: the west side and the low (south) end; the east side is the deck's own parapet
		for ( const [ a, b, o ] of [ [ [ uw, vn + 1.2 ], [ uw, vs ], [ - 1, 0 ] ], [ [ uw, vs ], [ ue, vs ], [ 0, 1 ] ] ] ) { wall( 'conc', a, b, yR - 0.2, yR - 0.2, yR + 1.05, yR + 1.05, o, true, true, 2 ); }
		up( 'conc', [ [ uw - 0.12, vn + 1.2 ], [ uw + 0.12, vn + 1.2 ], [ uw + 0.12, vs ], [ uw - 0.12, vs ] ], yR + 1.05 );
		// under the ramp: closed down to the floor on both sides and under its upper end (a car fitted under the high half)
		const ua = R.u - hw, ub = R.u + hw;
		wall( 'concIn', [ ua, R.v0 ], [ ua, R.v1 ], yF, yF, yF, yR - 0.5, [ - 1, 0 ], true, false );
		wall( 'concIn', [ ub, R.v0 ], [ ub, R.v1 ], yF, yF, yF, yR - 0.5, [ 1, 0 ], true, false );
		wall( 'concIn', [ ua, R.v1 ], [ ub, R.v1 ], yF, yF, top, top, [ 0, - 1 ], true, false );
		// a yellow band along the ramp's foot walls
		wall( 'stripe', [ ua - 0.03, R.v0 ], [ ua - 0.03, R.v1 ], yF + 0.3, yF + 0.3, yF + 0.55, yF + 0.55, [ - 1, 0 ], false, false, 1 );

	}

	// ---- doors: a glazed bay, a canopy in the centre's colour, the name over it ----
	for ( const [ lv, u, v, du, dv, w, text ] of P.doors ) {

		const y0 = LV[ lv ], low = lv === 'floor', h = low ? 2.35 : 2.7;
		const tu = - dv, tv = du; // along the wall
		const a = [ u - tu * w / 2 + du * 0.07, v - tv * w / 2 + dv * 0.07 ], b = [ u + tu * w / 2 + du * 0.07, v + tv * w / 2 + dv * 0.07 ];
		wall( 'curt', a, b, y0, y0, y0 + h, y0 + h, [ du, dv ], false, false, 6 );
		for ( const t of [ - w / 2, - 1.1, 0, 1.1, w / 2 ] ) { const [ px, pz ] = F( u + tu * t + du * 0.1, v + tv * t + dv * 0.1 ); B.box( 'band', px, y0 + h / 2, pz, 0.1, h, 0.1, yawU, false ); } // frames: the bay's ends, a sliding door in the middle
		const [ cx, cz ] = F( u + du * ( low ? 0.5 : 0.9 ), v + dv * ( low ? 0.5 : 0.9 ) ), yawT = Math.atan2( - ( tu * PARK.u[ 1 ] + tv * PARK.v[ 1 ] ), tu * PARK.u[ 0 ] + tv * PARK.v[ 0 ] );
		B.box( 'accent', cx, y0 + h + 0.1, cz, w + 0.8, 0.2, low ? 1.0 : 1.8, yawT, false );
		const coop = text === 'COOP', [ bx, bz ] = F( u + du * ( low ? 1.02 : 0.2 ), v + dv * ( low ? 1.02 : 0.2 ) );
		const o = [ du * PARK.u[ 0 ] + dv * PARK.v[ 0 ], du * PARK.u[ 1 ] + dv * PARK.v[ 1 ] ], dir = [ o[ 1 ], - o[ 0 ] ]; // malls.js board(): its front faces ( - dir z, dir x )
		malls.board( B, coop ? 'Coop' : text, coop ? '#0a4ea2' : d.style.accent, '#ffffff', bx, low ? y0 + h - 0.18 : y0 + h + 0.75, bz, dir, low ? 3.2 : 4.6, low ? 0.5 : 0.9 );

	}

	// a blue P where the ramp from Tulika comes in under the roof
	{

		const r = d.ramps[ 0 ], e = r.pts.find( p => p[ 2 ] === yF ), [ , ev ] = toUV( e[ 0 ], e[ 1 ] );
		const [ w0, w1 ] = P.west, edge = w0[ 0 ] + ( ev - w0[ 1 ] ) * ( w1[ 0 ] - w0[ 0 ] ) / ( w1[ 1 ] - w0[ 1 ] ); // the wing's west wall at the ramp
		const [ x, z ] = F( edge - 0.45, ev + r.w / 2 + 1.6 ), dir = [ - PARK.u[ 1 ], PARK.u[ 0 ] ]; // facing west, down the ramp
		malls.board( B, 'P', '#1b5fae', '#ffffff', x, yR + 0.1, z, dir, 1.7, 1.7 );

	}

}

// ---------- Kristiine vigursõit ----------
const ONE = new THREE.Vector3( 1, 1, 1 );
let clearFn = null;
// (the map has no lamps or signs up here; the corridor keeps parked cars and props off if it ever does)
export function kristiineClear( x, z ) {

	if ( Math.abs( x - CENTRE[ 0 ] ) > 160 || Math.abs( z - CENTRE[ 1 ] ) > 160 ) return false;
	if ( ! clearFn ) { const C = coursePath(); clearFn = ( px, pz ) => { for ( const p of C ) if ( ( p[ 0 ] - px ) ** 2 + ( p[ 1 ] - pz ) ** 2 < 30 ) return true; return false; }; }
	return clearFn( x, z );

}

function canvasTex( wd, h, draw ) { const c = document.createElement( 'canvas' ); c.width = wd; c.height = h; draw( c.getContext( '2d' ) ); const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class Kristiine {

	constructor( world, scene ) {

		this.world = world;
		this.group = new THREE.Group();
		this.group.visible = false;
		scene.add( this.group );
		this.state = 0;
		this.cones = []; this.flying = []; this.posts = [];
		this.vehicle = null; this.onCone = null;
		this.hook();

	}

	hook() {

		const W = this.world, me = this, K = COURSE.kickers;
		const ground = W.ground.bind( W ), treesNear = W.treesNear.bind( W );
		const near = ( x, z ) => Math.abs( x - CENTRE[ 0 ] ) < 160 && Math.abs( z - CENTRE[ 1 ] ) < 160;
		W.ground = ( x, z, yRef ) => {

			const g = ground( x, z, yRef );
			if ( ! near( x, z ) || Math.abs( g - LEVEL ) > 0.05 ) return g; // the kicker stands on the roof deck, not under it
			const k = kickAt( K, x, z );
			return k === null ? g : g + k;

		};

		W.treesNear = ( x, z, r, out = [] ) => {

			treesNear( x, z, r, out );
			if ( me.state === 2 && near( x, z ) ) {

				for ( const c of me.cones ) if ( ! c.down && Math.abs( c.x - x ) < r && Math.abs( c.z - z ) < r ) out.push( c );
				for ( const c of me.posts ) if ( Math.abs( c.x - x ) < r + c.r && Math.abs( c.z - z ) < r + c.r ) out.push( c );

			}

			return out;

		};

	}

	update( dt, x, z ) {

		const d = Math.hypot( x - CENTRE[ 0 ], z - CENTRE[ 1 ] );
		if ( this.state === 0 && d < 700 ) { this.state = 1; this.buildCourse(); this.state = 2; }
		this.group.visible = this.state === 2 && d < 900;
		if ( this.state === 2 && dt ) this.animateCones( dt, x, z );

	}

	buildCourse() {

		const C = coursePath(), n = C.length, D = COURSE, K = D.kickers;
		const y0 = () => LEVEL, yAt = ( x, z ) => LEVEL + ( kickAt( K, x, z ) || 0 );
		const idx = ( x, z ) => { let k = 0, bd = Infinity; C.forEach( ( p, i ) => { const q = ( p[ 0 ] - x ) ** 2 + ( p[ 1 ] - z ) ** 2; if ( q < bd ) { bd = q; k = i; } } ); return k; };
		// a word on the line `back` metres before the path point nearest ( x, z ), read in the driving direction
		const word = ( text, x, z, back, h ) => { const k = Math.max( 0, idx( x, z ) - Math.round( back / 3 ) ), p = C[ k ], q = C[ Math.min( n - 1, k + 1 ) ]; return { text, x: p[ 0 ], z: p[ 1 ], dx: q[ 0 ] - p[ 0 ], dz: q[ 1 ] - p[ 1 ], h }; };
		const toe = k => [ k.x - k.dx * k.len, k.z - k.dz * k.len ];
		const V = buildVigur( { path: C, y0, yAt, open: true, paintLift: 0.045,
			stop: { x: C[ n - 1 ][ 0 ], z: C[ n - 1 ][ 1 ], yaw: Math.atan2( C[ n - 1 ][ 0 ] - C[ n - 2 ][ 0 ], C[ n - 1 ][ 1 ] - C[ n - 2 ][ 1 ] ) },
			kickers: K, pillars: D.pillars,
			labels: [ { text: 'START', x: C[ 2 ][ 0 ], z: C[ 2 ][ 1 ], dx: C[ 3 ][ 0 ] - C[ 2 ][ 0 ], dz: C[ 3 ][ 1 ] - C[ 2 ][ 1 ] }, word( '360°', ...F( - 1222, 801.5 ), 0 ), word( 'SLAALOM', ...F( - 1186, 772 ), 0, 5 ),
				word( '180°', ...F( - 1230, 765.5 ), 0, 4.5 ), word( 'SILD', ...F( - 1181, 746 ), 0, 4.5 ), word( 'HÜPE', ...toe( K[ 0 ] ), 8, 4.5 ), word( 'SÕÕRIK', ...F( - 1176.5, 688 ), 0, 4.5 ) ] } );
		this.group.add( V.group );
		this.posts.push( ...V.posts );
		// the start line (chequered) across the lane
		const a = C[ 0 ], b = C[ 1 ], yaw = Math.atan2( - ( b[ 1 ] - a[ 1 ] ), b[ 0 ] - a[ 0 ] );
		const chk = canvasTex( 256, 32, x => { for ( let i = 0; i < 16; i ++ ) for ( let j = 0; j < 2; j ++ ) { x.fillStyle = ( i + j ) % 2 ? '#111' : '#f4f4f0'; x.fillRect( i * 16, j * 16, 16, 16 ); } } );
		chk.rotation = Math.PI / 2; chk.center.set( 0.5, 0.5 );
		const line = new THREE.Mesh( new THREE.PlaneGeometry( 1.5, D.gw + 1.4 ).rotateX( - Math.PI / 2 ).rotateY( yaw ), new THREE.MeshBasicMaterial( { map: chk, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 12 } ) );
		line.position.set( a[ 0 ], LEVEL + 0.04, a[ 1 ] );
		this.group.add( line );
		// cones: the slalom's, a pair at the kicker's foot, a pair at each mouth of the bridge
		const spots = D.slalom.map( p => p.slice() );
		for ( const k of K ) for ( const sd of [ - 1, 1 ] ) spots.push( [ k.x - k.dx * ( k.len + 3 ) - k.dz * sd * ( k.w / 2 + 0.2 ), k.z - k.dz * ( k.len + 3 ) + k.dx * sd * ( k.w / 2 + 0.2 ) ] );
		const L = PARK.link;
		for ( const v of [ 733.5, 713.5 ] ) for ( const u of [ L[ 0 ] - 0.9, L[ 1 ] + 0.9 ] ) spots.push( F( u, v ) );
		const mesh = new THREE.InstancedMesh( coneGeometry(), new THREE.MeshLambertMaterial( { vertexColors: true, emissive: 0x402010 } ), spots.length );
		mesh.frustumCulled = false;
		this.coneMesh = mesh;
		this.cones = spots.map( ( [ x, z ], i ) => {

			const c = { x, z, y: LEVEL, h: 0.75, r: 0.22, i, x0: x, z0: z, down: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), t: 0 };
			c.what = 'cones'; c.fell = ( dx, dz ) => this.knock( c, dx, dz ); // what: the achievements' counter
			this.placeCone( c );
			return c;

		} );
		this.group.add( mesh );

	}

	placeCone( c ) {

		c.pos.set( c.x0, c.y, c.z0 ); c.q.identity(); c.x = c.x0; c.z = c.z0; c.down = false;
		this.coneMesh.setMatrixAt( c.i, new THREE.Matrix4().compose( c.pos, c.q, ONE ) );
		this.coneMesh.instanceMatrix.needsUpdate = true;

	}

	knock( c, dx, dz ) {

		if ( c.down ) return;
		c.down = true; c.t = 0;
		const v = this.vehicle, sp = v ? Math.hypot( v.vel.x, v.vel.z ) : 8;
		c.vel.set( dx * sp * 0.9 + ( Math.random() - 0.5 ) * 2, 1.5 + sp * 0.08, dz * sp * 0.9 + ( Math.random() - 0.5 ) * 2 );
		c.w.set( Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5 ).normalize().multiplyScalar( 6 + sp * 0.4 );
		this.flying.push( c );
		if ( this.onCone ) this.onCone( c );

	}

	animateCones( dt, px, pz ) {

		if ( ! this.coneMesh || ! this.flying.length ) return;
		const m = new THREE.Matrix4(), dq = new THREE.Quaternion();
		for ( let k = this.flying.length - 1; k >= 0; k -- ) {

			const c = this.flying[ k ];
			c.t += dt; c.vel.y -= 9.81 * dt; c.pos.addScaledVector( c.vel, dt );
			const g = this.world.ground( c.pos.x, c.pos.z, Math.max( c.pos.y, LEVEL ) + 0.3 ) + 0.12;
			if ( c.pos.y < g && c.pos.y > g - 1.5 ) { c.pos.y = g; c.vel.y = Math.abs( c.vel.y ) * 0.3; c.vel.x *= 0.7; c.vel.z *= 0.7; c.w.multiplyScalar( 0.6 ); }
			const wl = c.w.length();
			if ( wl > 1e-3 ) { dq.setFromAxisAngle( c.w.clone().divideScalar( wl ), wl * dt ); c.q.premultiply( dq ); }
			this.coneMesh.setMatrixAt( c.i, m.compose( c.pos, c.q, ONE ) );
			if ( c.t > 10 && Math.hypot( px - c.x0, pz - c.z0 ) > 30 ) { this.flying.splice( k, 1 ); this.placeCone( c ); }

		}

		this.coneMesh.instanceMatrix.needsUpdate = true;

	}

	resetCones() {

		for ( const c of this.flying ) this.placeCone( c );
		this.flying.length = 0;

	}

}
