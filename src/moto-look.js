import * as THREE from 'three';
import { Driver, loadDriver, driverNow } from './cockpit.js';

// How a motorcycle is drawn (src/moto.js is how it rides): the fork turns about its own leaning axis and slides, the swingarm swings, and a rider sits,
// stands, leans, hangs a foot out and falls off. car.js buildCar hangs this on the car as `car.moto`; whoever draws the car (main.js, the replay, the other
// players' cars) has already set the wheels' heights, and calls `pose` after it. Everything is worked out from those and the body's own attitude, so a
// ghost or another player's bike needs no more data than a car.
// Models: scripts/models/build-moto.mjs. Body frame: +x left, +y up from the ground, +z ahead.
export const MOTO = {
	ktm300: { head: [ 0, 0.794, 0.49 ], axis: [ 0, 0.871, - 0.491 ], hubF: [ 0, 0.35, 0.79 ], hubR: [ 0, 0.35, - 0.69 ], swing: [ 0, 0.475, - 0.2 ],
		grip: [ 0.42, 1.235, 0.285 ], peg: [ 0.21, 0.5, - 0.16 ], sit: [ 0, 0.965, - 0.14 ], stand: [ 0, 1.2, - 0.24 ] },
};
const V = ( x, y, z ) => new THREE.Vector3( x, y, z ), A = a => new THREE.Vector3( ...a ), clamp = ( v, a, b ) => Math.max( a, Math.min( b, v ) );
const X = V( 1, 0, 0 ), Y = V( 0, 1, 0 ), Z = V( 0, 0, 1 );
export const loadRider = loadDriver;

export class MotoLook {

	// parts: the model's own groups { fork, slide, swing } already in the body; wheels: car.wheels; rider: false for a parked one
	constructor( id, body, parts, wheels, rider ) {

		const D = this.D = MOTO[ id ]; this.body = body; this.wheels = wheels;
		this.axis = A( D.axis ).normalize(); this.head = A( D.head ); this.hubF = A( D.hubF ); this.hubR = A( D.hubR ); this.sw = A( D.swing );
		const at = ( p, o ) => { const g = new THREE.Group(); g.position.copy( p ); o.position.sub( p ); g.add( o ); body.add( g ); return g; };
		this.fork = at( this.head, parts.fork ); this.slide = new THREE.Group(); this.slide.add( parts.slide ); parts.slide.position.sub( this.head ); this.fork.add( this.slide );
		this.swing = at( this.sw, parts.swing );
		const r = this.hubR.clone().sub( this.sw ); this.rl = r.length(); this.ra = Math.atan2( r.y, - r.z );
		this.s = { sit: 1, lean: 0, thr: 0, foot: 0, steer: 0, up: 0, wt: 0, walk: 0 }; this.off = null;
		const a = rider && driverNow(); if ( a ) this.mount( id, a );
		this.pose( 0, {} );
		if ( this.rider ) this.shade();

	}

	mount( id, asset ) { const R = this.rider = new Driver( asset ); R.setSuit( id ); R.showHead( true ); for ( const m of R.head ) if ( m.userData.part === 'hans' ) m.visible = false; R.group.traverse( o => { if ( o.isMesh ) { o.userData.noCast = true; o.userData.rider = true; } } ); this.body.add( R.group ); }

	// the player's shadow is one still mesh (carshadow.js): the rider as he sits now, seen by that alone
	shade() {

		this.body.updateMatrixWorld( true ); const inv = this.body.matrixWorld.clone().invert(), out = [], v = V( 0, 0, 0 );
		for ( const m of this.rider.group.children ) { if ( ! m.isSkinnedMesh || ! m.visible ) continue; const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count; for ( let i = 0; i < n; i ++ ) { const k = ix ? ix.getX( i ) : i; v.fromBufferAttribute( p, k ); m.applyBoneTransform( k, v ); v.applyMatrix4( m.matrixWorld ).applyMatrix4( inv ); out.push( v.x, v.y, v.z ); } }
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( out, 3 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( new Float32Array( out.length ), 3 ) );
		const s = this.proxy = new THREE.Mesh( g, new THREE.MeshBasicMaterial() ); s.visible = false; s.userData.sh = 1; this.body.add( s );

	}

	// q: { steer, thr, brk, soft (loose ground: he stands), air, wl (the wheelie held), wt (his weight, -1 ahead .. 1 back), walk (0..1 pushing it back with both feet), step (the shove, 0..1), fall, t, vel, ground( x, z, y ) }; all optional
	pose( dt, q ) {

		const D = this.D, W = this.wheels, S = this.s, st = q.steer || 0, k = r => dt > 0 ? 1 - Math.exp( - dt * r ) : 1;
		// ---- fork and front wheel: up the fork's own line, then round with the bars ----
		const qs = new THREE.Quaternion().setFromAxisAngle( this.axis, st ), hF = W[ 0 ].pivot.position.y - this.hubF.y, d = clamp( hF / this.axis.y, - 0.14, 0.27 );
		this.fork.quaternion.copy( qs ); this.slide.position.copy( this.axis ).multiplyScalar( d );
		const hub = this.hubF.clone().addScaledVector( this.axis, d ).sub( this.head ).applyQuaternion( qs ).add( this.head );
		for ( const i of [ 0, 1 ] ) { W[ i ].pivot.position.copy( hub ); W[ i ].pivot.quaternion.copy( qs ); }
		// ---- swingarm and rear wheel ----
		const dy = clamp( W[ 2 ].pivot.position.y - this.sw.y, - this.rl * 0.8, this.rl * 0.8 ), an = Math.asin( dy / this.rl );
		this.swing.quaternion.setFromAxisAngle( X, an - this.ra );
		for ( const i of [ 2, 3 ] ) { W[ i ].pivot.position.set( 0, this.sw.y + dy, this.sw.z - Math.cos( an ) * this.rl ); W[ i ].pivot.quaternion.identity(); }
		const R = this.rider; if ( ! R ) return;
		if ( this.fly( dt, q ) ) return;

		// ---- the rider ----
		const e = this.body.matrixWorld.elements, lean = - Math.asin( clamp( e[ 1 ] / ( Math.hypot( e[ 0 ], e[ 1 ], e[ 2 ] ) || 1 ), - 1, 1 ) ); // + = to the left
		const up = clamp( Math.max( q.air > 0.12 ? 1 : 0, ( q.wl || 0 ) * 0.35, q.soft || 0 ) * ( 1 - clamp( ( Math.abs( lean ) - 0.3 ) / 0.25, 0, 1 ) * ( q.air > 0.12 ? 0 : 1 ) ), 0, 1 );
		S.up += ( up - S.up ) * k( 5 ); S.lean += ( lean - S.lean ) * k( 14 ); S.thr += ( ( q.thr || 0 ) - ( q.brk || 0 ) - S.thr ) * k( 7 );
		S.wt += ( ( ( q.wl || 0 ) > 0.05 ? Math.max( q.wl, q.wt || 0 ) : q.wt || 0 ) - S.wt ) * k( 12 );
		const wk = S.walk = q.walk || 0, sp = q.step || 0, sh = sp < 0.55 ? sp / 0.55 : 1 - ( sp - 0.55 ) / 0.45; // sh: the feet from beside him to ahead of him as the bike goes back under them, then back again off the ground
		const foot = q.air > 0.12 ? 0 : clamp( ( Math.abs( S.lean ) - 0.42 ) / 0.2, 0, 1 ) * ( 1 - S.up ); S.foot += ( foot - S.foot ) * k( 8 );
		const bk = Math.max( 0, S.wt ), ah = Math.max( 0, - S.wt ), u = S.up, pel = A( D.sit ).lerp( A( D.stand ), u ).add( V( - S.lean * 0.1, 0.02 * Math.abs( S.lean ) - 0.03 * wk, S.foot * 0.12 - wk * 0.02 * Math.sin( sh * Math.PI ) - S.thr * 0.03 - bk * ( 0.07 + 0.05 * u ) + ah * 0.13 ) );
		const fwd = 0.3 + 0.42 * u + 0.1 * S.thr - 0.12 * bk + 0.22 * ah, roll = S.lean * 0.42; // (on dirt he pushes the bike down under him and stays more upright)
		const J = R.J, b = R.bones, B = R.at;
		const qSp = new THREE.Quaternion().setFromAxisAngle( Z, roll ).multiply( new THREE.Quaternion().setFromAxisAngle( Y, st * 0.25 ) ).multiply( new THREE.Quaternion().setFromAxisAngle( X, fwd ) );
		const qHd = new THREE.Quaternion().setFromAxisAngle( Z, S.lean * 0.75 ).multiply( new THREE.Quaternion().setFromAxisAngle( Y, st * 0.5 + clamp( S.lean * 0.35, - 0.3, 0.3 ) ) ).multiply( new THREE.Quaternion().setFromAxisAngle( X, 0.08 + 0.1 * u ) );
		R.group.position.set( 0, 0, 0 ); R.group.quaternion.identity();
		b[ 0 ].position.copy( pel ); b[ 0 ].quaternion.identity(); b[ B.spine ].quaternion.copy( qSp ); b[ B.head ].quaternion.copy( qSp ).invert().multiply( qHd );
		const T = p => p.clone().sub( J.pelvis ).applyQuaternion( qSp ).add( pel );
		for ( const s of [ 'l', 'r' ] ) {

			const sg = s === 'l' ? 1 : - 1, G = V( sg * D.grip[ 0 ], D.grip[ 1 ], D.grip[ 2 ] ).sub( this.head ).applyQuaternion( qs ).add( this.head );
			R.reach( s, T( J[ 'shoulder_' + s ] ), G, V( - sg * 0.12, - 0.28, 1 ).normalize().applyQuaternion( qs ), V( 0, - 1, - 0.25 ), qSp, V( sg * 1, 0.25, - 0.5 ) );
			// the feet: on the pegs, the inside one out ahead in a bend
			const out = sg * S.lean > 0 ? S.foot : 0, H = J[ 'hip_' + s ].clone().sub( J.pelvis ).add( pel ), P = V( sg * D.peg[ 0 ], D.peg[ 1 ] + 0.085, D.peg[ 2 ] - 0.05 ).lerp( V( sg * 0.42, 0.5, 0.42 ), out ).lerp( V( sg * 0.33, 0.1 + ( sp > 0.55 ? 0.09 * Math.sin( ( sp - 0.55 ) / 0.45 * Math.PI ) : 0 ), - 0.16 + 0.42 * sh ), wk );
			R.leg( s, H, P, V( sg * ( 0.5 + 0.25 * out ), 0.35, 1 ), V( sg * 0.12, - 0.12 - 0.2 * ( 1 - out ) * 0, 1 ), new THREE.Quaternion() );

		}

	}

	// thrown off: he flies on by himself, slides to a stop and is back in the saddle as the bike comes up. Only where the driving model says so (q.fall)
	fly( dt, q ) {

		const g = this.rider.group, o = this.off;
		if ( ! q.fall ) { if ( o ) { this.body.add( g ); this.off = null; } return false; }
		if ( ! o && q.fall === 1 && this.body.parent && this.body.parent.parent ) {

			const w = this.body.parent.parent; g.updateMatrixWorld( true ); w.attach( g ); g.scale.set( 1, 1, 1 );
			const v = q.vel ? q.vel.clone() : V( 0, 0, 0 ), l = q.vel0 || v; this.off = { v: V( l.x * 0.75, 2.2 + Math.min( 2.5, l.length() * 0.12 ), l.z * 0.75 ), q0: g.quaternion.clone(), a: 0, ax: V( l.z, 0, - l.x ).normalize(), c: this.rider.bones[ 0 ].position.clone(), down: 0 };
			if ( this.off.ax.lengthSq() < 0.5 ) this.off.ax.set( 1, 0, 0 );
			this.off.p = g.localToWorld( this.off.c.clone() ); return true;

		}
		if ( ! o ) return false;
		if ( q.fall === 2 ) { this.body.add( g ); this.off = null; return false; }
		o.v.y -= 9.81 * dt; o.p.addScaledVector( o.v, dt );
		const y = ( q.ground ? q.ground( o.p.x, o.p.z, o.p.y + 1 ) : 0 ) + 0.2;
		if ( o.p.y < y ) { o.p.y = y; o.v.y = Math.max( 0, - o.v.y * 0.15 ); const f = Math.max( 0, 1 - dt * 3.2 ); o.v.x *= f; o.v.z *= f; o.down += dt; }
		// over once and down on his back or front: the turn runs out as he lies
		const end = Math.PI * 1.5; o.a += ( o.down ? ( end - o.a ) * Math.min( 1, dt * 7 ) : Math.min( 5.5 * dt, end - o.a ) );
		g.quaternion.copy( new THREE.Quaternion().setFromAxisAngle( o.ax, o.a ) ).multiply( o.q0 );
		g.position.copy( o.p ).sub( o.c.clone().applyQuaternion( g.quaternion ) );
		return true;

	}

	// the car is thrown away while he flies: he goes with it
	dispose() { if ( this.rider ) this.rider.group.removeFromParent(); }

}
