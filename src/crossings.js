import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { staggerAdds } from './reveal.js';
import { idleStep } from './idle.js';
import { LINES, SITES, pointAt, onLines } from './railway-rules.js';

// The level crossings (Martin, 26 Dec 2026: the railway "korda"): a St Andrew's cross on both sides of every street over a line, and at the fourteen that have them (OpenStreetMap)
// half barriers that come down with two red lights and a bell when one of Elron's trains is under twenty seconds away. The barrier does not stop a car: it breaks, and hangs whole again
// after the train. Every player sees the same, the trains run by the clock. Three instanced draws for all of them. .claude/rules/places/railway.md, "Level crossings".

const SEE = 480, UP = 1.48, AHEAD = 480, BEHIND = 42; // metres; the arm's angle when open; how far before the street a train closes it, and after
const box = ( w, h, d, x, y, z, c, rz = 0 ) => { const g = new THREE.BoxGeometry( w, h, d ); if ( rz ) g.rotateZ( rz ); g.translate( x, y, z ); g.deleteAttribute( 'uv' ); const n = g.attributes.position.count, a = new Float32Array( n * 3 ); for ( let i = 0; i < n; i ++ ) a.set( c, i * 3 ); g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); return g; };
const RED = [ 0.55, 0.02, 0.025 ], WHITE = [ 0.86, 0.86, 0.84 ], GREY = [ 0.36, 0.38, 0.4 ], BLACK = [ 0.03, 0.03, 0.033 ];

export class Crossings {

	constructor( world, scene, railway ) {

		this.world = world; this.scene = scene; this.rail = railway; this.t = 0; this.on = null; this.audio = null; this.bell = 0; this.G = null;
		this.items = []; const W = world, closest = W.closest.bind( W ), tmp = new THREE.Vector3(), me = this;
		const ground = W.ground.bind( W ); // the panels where no street is under them
		W.ground = ( x, z, yRef ) => {

			let y = ground( x, z, yRef ); if ( ! me.near ) return y;
			for ( const S of me.near ) if ( S.fill.length && Math.abs( x - S.x ) < 60 && Math.abs( z - S.z ) < 60 ) onLines( x, z, 1.52, ( L, i, t, o, h ) => { const s = L.S[ i ] + ( L.S[ i + 1 ] - L.S[ i ] ) * t; if ( ! ( yRef < h - 1.5 ) && ( y === null || y < h ) && S.fill.some( f => f[ 0 ] === L && s > f[ 1 ] && s < f[ 2 ] ) ) y = h; } );
			return y;

		};
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target ); if ( ! me.near ) return best;
			for ( const S of me.near ) for ( const q of S.posts ) { const dx = p.x - q.x, dz = p.z - q.z, l = Math.hypot( dx, dz ), d = l - 0.17; if ( d < 0 || d >= ( best ? best.distance : maxD ) || p.y > q.y + 3 || p.y < q.y - 1 ) continue; tmp.set( p.x - dx / l * d, p.y, p.z - dz / l * d ); best = { point: tmp.clone(), distance: d }; if ( target ) target.copy( tmp ); }
			return best;

		};

	}

	index() {

		this.items = SITES.map( ( [ x, z, ux, uz, hw, a, b, y, bar, lines ] ) => {

			const mx = x + ux * ( a + b ) / 2, mz = z + uz * ( a + b ) / 2, off = hw + 0.95;
			// on a street that runs aslant over the rails the post beside it would stand by the track, or on it: it goes back until it is 3.6 m from the rail's middle, square to it
			let rx = - uz, rz = ux, near = 1e9; for ( const id of lines ) { const L = LINES.find( l => l.id === id ); if ( L ) for ( let i = 0; i + 1 < L.n; i ++ ) { const d = Math.hypot( L.P[ i * 2 ] - x, L.P[ i * 2 + 1 ] - z ); if ( d < near ) { near = d; rx = L.P[ i * 2 + 2 ] - L.P[ i * 2 ]; rz = L.P[ i * 2 + 3 ] - L.P[ i * 2 + 1 ]; } } }
			const rl = Math.hypot( rx, rz ), sn = Math.max( 0.35, Math.abs( ux * rz - uz * rx ) / rl ), cs = ( ux * rx + uz * rz ) / rl * Math.sign( ux * rz - uz * rx ), back = k => Math.max( 4.8, ( 3.6 - off * cs ) / sn ); // (both posts stand to the driver's right: the same on either side)
			const posts = [ [ a - back( 1 ), 1 ], [ b + back( - 1 ), - 1 ] ].map( ( [ s, k ] ) => ( { x: x + ux * s - uz * off * k, z: z + uz * s + ux * off * k, y, k, yaw: Math.atan2( - ux * k, - uz * k ), len: hw + 0.6, broken: false, fly: null } ) );
			// where on each line the street is: the trains are asked by it
			const at = []; if ( bar ) for ( const id of lines ) { const L = LINES.find( l => l.id === id ); if ( ! L || ! L.run ) continue; let s = null, d = 9; for ( let i = 0; i < L.n; i ++ ) if ( Math.abs( L.P[ i * 2 ] - mx ) < 30 && Math.abs( L.P[ i * 2 + 1 ] - mz ) < 30 ) { const v = ( L.P[ i * 2 ] - x ) * uz - ( L.P[ i * 2 + 1 ] - z ) * ux; if ( Math.abs( v ) < d ) { d = Math.abs( v ); s = L.S[ i ]; } } if ( s !== null ) at.push( [ L, s ] ); }
			return { x: mx, z: mz, y, ux, uz, hw, bar, posts, at, lines, plate: null, fill: [], p: 0, closed: false, ready: false };

		} );

	}

	models() {

		const G = this.G = staggerAdds( new THREE.Group() ), M = new THREE.MeshLambertMaterial( { vertexColors: true } ), N = this.items.length * 2;
		// the post faces the driver (+z): the cross on top, the lights' plate, the barrier's drive at its foot
		const post = [ box( 0.09, 3.1, 0.09, 0, 1.45, 0, GREY ) ]; for ( const s of [ - 1, 1 ] ) { const r = s * 0.5; post.push( box( 1.2, 0.17, 0.02, 0, 2.75, 0.06 + s * 0.012, WHITE, r ) ); for ( const e of [ - 1, 1 ] ) post.push( box( 0.3, 0.172, 0.026, e * 0.45 * Math.cos( r ), 2.75 + e * 0.45 * Math.sin( r ), 0.06 + s * 0.012, RED, r ) ); }
		const drive = [ box( 0.72, 0.3, 0.05, 0, 2.05, 0.07, BLACK ), box( 0.42, 1.15, 0.36, 0, 0.5, - 0.3, WHITE ), box( 0.1, 0.22, 0.42, 0, 1.0, - 0.3, GREY ) ];
		const arm = []; for ( let i = 0; i < 6; i ++ ) arm.push( box( 1 / 6, 0.11, 0.045, ( i + 0.5 ) / 6, 0, 0, i % 2 ? RED : WHITE ) ); arm.push( box( 0.16, 0.24, 0.1, - 0.1, 0, 0, BLACK ) );
		const lamp = new THREE.CircleGeometry( 0.1, 14 );
		const im = ( g, m, n ) => { const o = new THREE.InstancedMesh( g, m, n ); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.userData.sh = 1; o.instanceMatrix.setUsage( THREE.DynamicDrawUsage ); G.add( o ); return o; };
		this.M = { post: im( mergeGeometries( post ), M, N ), drive: im( mergeGeometries( drive ), M, N ), arm: im( mergeGeometries( arm ), M, N ), lamp: im( lamp, new THREE.MeshBasicMaterial( { color: 0xff2a1a } ), N * 2 ) };
		G.matrixAutoUpdate = false; this.scene.add( G );

	}

	// the crossing's own surface: concrete panels between and beside the rails with the rails' heads let into them, laid on the street as the game has it, from one of its edges to the other
	// (the asphalt lay over the rails, or the rails stood out of it; 26 Dec 2026). One mesh a place, built when its streets are there, thrown away with the distance.
	panel( S ) {

		const W = this.world, p = [], n = [], c = [], ix = [], a = [], b = []; S.fill = [];
		for ( const id of S.lines ) {

			const L = LINES.find( l => l.id === id ); if ( ! L ) continue; let s0 = null, d0 = 30;
			for ( let i = 0; i < L.n; i ++ ) { const d = Math.hypot( L.P[ i * 2 ] - S.x, L.P[ i * 2 + 1 ] - S.z ); if ( d < d0 && ! ( L.f[ i ] & 1 && L.id === 'wk' ) ) { d0 = d; s0 = L.S[ i ]; } } if ( s0 === null ) continue;
			const at = ( s, o ) => { pointAt( L, s, a ); pointAt( L, s + 0.5, b ); const dx = b[ 0 ] - a[ 0 ], dz = b[ 2 ] - a[ 2 ], l = Math.hypot( dx, dz ) || 1; return [ a[ 0 ] - dz / l * o, a[ 1 ], a[ 2 ] + dx / l * o ]; };
			const on = s => [ - 1.2, 0, 1.2 ].some( o => { const q = at( s, o ); return W.roads.surface( q[ 0 ], q[ 2 ] ) > 0; } ), r = L.g / 2 + 0.036, O = [ - r - 0.72, - r - 0.036, - r + 0.036, - r + 0.1, r - 0.1, r - 0.036, r + 0.036, r + 0.72 ];
			const K = [ 0, 1, 2, 0, 2, 1, 0 ], C = [ [ 0.2, 0.2, 0.205 ], [ 0.36, 0.35, 0.34 ], [ 0.035, 0.035, 0.035 ] ];
			let run = []; const end = () => {

				if ( run.length > 3 ) { const R = run.map( s => O.map( o => { const q = at( s, o ), g = W.ground( q[ 0 ], q[ 2 ], q[ 1 ] + 0.9 ); return [ q[ 0 ], Math.abs( g - q[ 1 ] ) < 0.6 ? g : q[ 1 ], q[ 2 ] ]; } ) );
					const flat = R.map( q => q.map( v => v[ 1 ] ).sort( ( u, v ) => u - v )[ 4 ] ); for ( let i = 0; i < R.length; i ++ ) for ( const v of R[ i ] ) v[ 1 ] = Math.max( v[ 1 ], flat[ i ] - 0.03 ) + 0.03; // (a plate is stiff: it does not follow a dip beside it)
					for ( let i = 0; i + 1 < R.length; i ++ ) for ( let k = 0; k < 7; k ++ ) { const m = p.length / 3, sh = K[ k ] === 0 ? 1 + ( ( i >> 1 ) % 2 ? 0.07 : - 0.05 ) : 1; for ( const v of [ R[ i ][ k ], R[ i ][ k + 1 ], R[ i + 1 ][ k + 1 ], R[ i + 1 ][ k ] ] ) { p.push( ...v ); n.push( 0, 1, 0 ); c.push( ...C[ K[ k ] ].map( e => e * sh ) ); } ix.push( m, m + 1, m + 2, m, m + 2, m + 3 ); }
					// its edges, down to the ballast
					const skirt = ( u, v ) => { const m = p.length / 3; for ( const [ q, d ] of [ [ u, 0 ], [ v, 0 ], [ v, 0.34 ], [ u, 0.34 ] ] ) { p.push( q[ 0 ], q[ 1 ] - d, q[ 2 ] ); n.push( 0, 1, 0 ); c.push( 0.16, 0.16, 0.165 ); } ix.push( m, m + 1, m + 2, m, m + 2, m + 3 ); };
					for ( let k = 0; k < 7; k ++ ) { skirt( R[ 0 ][ k ], R[ 0 ][ k + 1 ] ); skirt( R[ R.length - 1 ][ k ], R[ R.length - 1 ][ k + 1 ] ); } for ( let i = 0; i + 1 < R.length; i ++ ) { skirt( R[ i ][ 0 ], R[ i + 1 ][ 0 ] ); skirt( R[ i ][ 7 ], R[ i + 1 ][ 7 ] ); } }
				run = [];

			};
			const A = []; for ( let s = Math.max( 1, s0 - 42 ); s < Math.min( L.L - 1, s0 + 42 ); s += 0.75 ) A.push( [ s, on( s ) ] );
			// between the carriageway and the footway beside it the panels run through
			for ( let i = 1, k; i < A.length; i ++ ) if ( ! A[ i ][ 1 ] && A[ i - 1 ][ 1 ] ) { for ( k = i; k < A.length && k < i + 8 && ! A[ k ][ 1 ]; k ++ ); if ( k < A.length && A[ k ][ 1 ] ) { S.fill.push( [ L, A[ i - 1 ][ 0 ], A[ k ][ 0 ] ] ); for ( let m = i; m < k; m ++ ) A[ m ][ 1 ] = true; } }
			for ( const [ s, v ] of A ) if ( v ) run.push( s ); else end(); end();

		}
		if ( ! p.length ) return null;
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( n, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( c, 3 ) ); g.setIndex( ix );
		const o = new THREE.Mesh( g, this.plate || ( this.plate = new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 2 } ) ) );
		o.receiveShadow = true; o.castShadow = false; o.userData.sh = 1; o.matrixAutoUpdate = false; return o;

	}

	// one place at a time, in idle time, when every street chunk round it stands
	panels( x, z ) {

		for ( const S of this.items ) { const d = Math.hypot( x - S.x, z - S.z ); if ( S.plate && d > 700 ) { this.G.remove( S.plate ); S.plate.geometry.dispose(); S.plate = null; } if ( S.plate ) S.plate.visible = d < SEE; }
		if ( this.laying || ! this.near || ! this.world.roads ) return; const E = 542000, N = 6589000;
		const S = this.near.find( S => ! S.plate && Math.hypot( x - S.x, z - S.z ) < 330 && ! ( S.none > performance.now() ) && [ - 45, 45 ].every( dx => [ - 45, 45 ].every( dz => { let ok = false; for ( const c of this.world.roads.chunks.values() ) if ( c.group && S.x + dx + E >= c.e0 && S.x + dx + E < c.e0 + 250 && N - S.z - dz >= c.n0 && N - S.z - dz < c.n0 + 250 ) { ok = true; break; } return ok; } ) ) );
		if ( ! S ) return; this.laying = true;
		idleStep( 'crossings', () => { const m = this.panel( S ); if ( m ) { S.plate = m; this.G.add( m ); } else S.none = performance.now() + 20000; } ).finally( () => { this.laying = false; } );

	}

	update( dt, x, z, vehicle, quiet ) {

		if ( ! LINES.length ) return; if ( ! this.items.length ) this.index();
		if ( -- this.t <= 0 ) { this.t = 20; const N = this.items.filter( S => Math.hypot( x - S.x, z - S.z ) < SEE ); this.near = N.length ? N : null; this.dirty = true; if ( this.near && ! this.G ) this.models(); for ( const S of N ) if ( ! S.ready ) for ( const q of S.posts ) { const y = this.world.ground( q.x, q.z, S.y + 1.2 ); if ( y !== null && Math.abs( y - S.y ) < 2.5 ) q.y = y; S.ready = true; } }
		if ( ! this.G ) return; if ( this.t === 20 || this.t === 10 ) this.panels( x, z );
		if ( ! this.near ) { for ( const k in this.M ) this.M[ k ].visible = false; return; }
		const now = ( this.rail.clock ? this.rail.clock() : Date.now() / 1000 ), blink = Math.floor( now * 1.8 ) & 1; let move = this.dirty || blink !== this.blink, ring = 0; this.blink = blink; this.dirty = false;
		for ( const S of this.near ) {

			if ( ! S.bar ) continue;
			let c = false; for ( const T of this.rail.list ) for ( const [ L, s ] of S.at ) if ( T.L === L ) { const d = s - T.s; if ( d > - BEHIND && d < AHEAD && ( T.v > 1 || d < 60 ) ) c = true; }
			S.closed = c; const p = Math.max( 0, Math.min( 1, S.p + ( c ? dt / 4.5 : - dt / 4 ) ) ); if ( p !== S.p ) { S.p = p; move = true; if ( p === 0 ) for ( const q of S.posts ) { q.broken = false; q.fly = null; } }
			if ( c ) ring = Math.max( ring, 1 - Math.hypot( x - S.x, z - S.z ) / 140 );
			for ( const q of S.posts ) {

				if ( q.fly ) { const f = q.fly; f.t += dt; f.v[ 1 ] -= 9.8 * dt; for ( let k = 0; k < 3; k ++ ) f.p[ k ] += f.v[ k ] * dt; if ( f.p[ 1 ] < q.y + 0.08 ) { f.p[ 1 ] = q.y + 0.08; f.v[ 1 ] *= - 0.3; f.v[ 0 ] *= 0.7; f.v[ 2 ] *= 0.7; f.w *= 0.6; } f.a += f.w * dt; if ( f.t > 6 ) q.fly = null; move = true; }
				if ( ! vehicle || quiet || q.broken || S.p < 0.55 ) continue;
				// the arm: from the post in towards the street's middle, a metre up
				const ax = - Math.cos( q.yaw ), az = Math.sin( q.yaw ), dx = vehicle.pos.x - q.x, dz = vehicle.pos.z - q.z, u = dx * ax + dz * az, w = Math.abs( dx * az - dz * ax ), v = Math.hypot( vehicle.vel.x, vehicle.vel.z );
				if ( u < 0.3 || u > q.len + 0.7 || w > 1.9 || v < 2 || vehicle.pos.y > q.y + 1.6 || vehicle.pos.y < q.y - 1 ) continue;
				q.broken = true; q.fly = { t: 0, p: [ q.x + ax * 0.4, q.y + 1.1, q.z + az * 0.4 ], v: [ vehicle.vel.x * 0.8, 3 + v * 0.08, vehicle.vel.z * 0.8 ], a: 0, w: 5 + v * 0.2 };
				vehicle.vel.x *= 0.96; vehicle.vel.z *= 0.96; vehicle.impact = Math.max( vehicle.impact || 0, 0.22 ); this.snap(); if ( this.on ) this.on( 'gate', { v } ); move = true;

			}

		}
		if ( move ) this.lay();
		this.bell -= dt; if ( ring > 0 && this.bell <= 0 ) { this.bell = 0.62; this.ding( ring ); }

	}

	lay() {

		const { post, drive, arm, lamp } = this.M, m = new THREE.Matrix4(), r = new THREE.Matrix4(), s = new THREE.Matrix4(); let a = 0, b = 0, c = 0, d = 0;
		for ( const S of this.near ) for ( const q of S.posts ) {

			m.makeRotationY( q.yaw ).setPosition( q.x, q.y, q.z ); post.setMatrixAt( a ++, m ); if ( ! S.bar ) continue; drive.setMatrixAt( b ++, m );
			if ( q.fly ) { const f = q.fly; r.makeRotationY( q.yaw + Math.PI + f.a * 0.4 ).multiply( s.makeRotationX( f.a ) ).multiply( s.makeScale( q.len, 1, 1 ) ).setPosition( ...f.p ); arm.setMatrixAt( c ++, r ); }
			else if ( ! q.broken ) { const e = UP * ( 1 - S.p * S.p * ( 3 - 2 * S.p ) ); r.makeTranslation( 0, 1.05, - 0.52 ).premultiply( m ).multiply( s.makeRotationY( Math.PI ) ).multiply( s.makeRotationZ( e ) ).multiply( s.makeScale( q.len, 1, 1 ) ); arm.setMatrixAt( c ++, r ); }
			if ( S.closed || S.p > 0.05 ) { r.makeTranslation( this.blink ? 0.2 : - 0.2, 2.05, 0.1 ).premultiply( m ); lamp.setMatrixAt( d ++, r ); }

		}
		for ( const [ o, n ] of [ [ post, a ], [ drive, b ], [ arm, c ], [ lamp, d ] ] ) { o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = true; }

	}

	ding( k ) { const A = this.audio, c = A && A.ctx; if ( ! c || c.state !== 'running' ) return; const t = c.currentTime, g = c.createGain(); g.gain.setValueAtTime( 0.07 * k * k, t ); g.gain.exponentialRampToValueAtTime( 0.0004, t + 0.5 ); for ( const f of [ 1180, 1770 ] ) { const o = c.createOscillator(); o.frequency.value = f; o.connect( g ); o.start( t ); o.stop( t + 0.55 ); } g.connect( A.master ); }
	snap() { const A = this.audio, c = A && A.ctx; if ( ! c || c.state !== 'running' ) return; const n = c.sampleRate * 0.25 | 0, b = c.createBuffer( 1, n, c.sampleRate ), q = b.getChannelData( 0 ); for ( let i = 0; i < n; i ++ ) q[ i ] = ( Math.random() * 2 - 1 ) * Math.pow( 1 - i / n, 5 ); const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7; g.gain.value = 0.7; s.connect( f ).connect( g ).connect( A.master ); s.start(); }

}

