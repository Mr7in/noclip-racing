import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import DATA from './concert-data.json';

// Lil Pilla Palla presents the album "Pillerkaar" at Lauluväljak (Martin, 23 Dec 2026: "a low-poly concert under the song arch, on a
// stage built for it, the way concerts are put up there; the audience is on the lawn's slope"). The standing version: it plays every day.
//   - the stage stands on the square in front of the choir stand, the arch behind and over it, as touring shows are built there: a deck
//     under a trussed roof, a black back wall with the album's covers and light strips, line arrays, eight upright screens (two on that wall) with the album's
//     own clips, a barrier, the mixing tower on the lawn and two delay towers up the slope. Everything in the stage's own axes
//     ( s along the arch's chord, m towards the field: scripts/landmarks/song.py ).
//   - the city has no people, so the audience is cars: parked on the lawn in a fan round the stage (src/concert-data.json,
//     scripts/concert/spots.py), their lamps blink with the beat. The player drives up and parks among them; the horn is the applause.
//   - the songs run on the wall clock, in the album's order, the same second for every player (a live night needs nothing new). The sound
//     comes from the stage: quiet and dull from Narva mnt, full at the barrier; the car's own music steps back for it.
//   - what moves follows public/concert/show.json (scripts/concert/build.py): each song's tempo, first beat and its bass 20 times a second.
//   - the map's detail is frozen until the weak devices hold 60 FPS (map constitution, 22 Dec 2026), so everything drawn or solid is a
//     layer of its own that tiers under `MIN_TIER` never load. The sound, the songs for the player's own list and the achievement work
//     on every tier.
// The stage is a plausible touring rig (a guess, L1), not a survey of any one show.

const MIN_TIER = 3;
const O = [ 3755.5, - 924 ], D = [ - 0.383, 0.924 ], N = [ 0.924, 0.383 ]; // the song stage's axes
const CS = 0, CM = 31; // the middle of the deck
export const GIG = { x: O[ 0 ] + D[ 0 ] * CS + N[ 0 ] * 46, z: O[ 1 ] + D[ 1 ] * CS + N[ 1 ] * 46 }; // in front of the barrier: where the maps point
const HEAR = 760, FULL = 95, THERE = 170, NEAR = 950, CARS_R = 520, LIVE_R = 420;
const CLIPS = 5, CLIP_AT = [ 2, 3, 0, 4, 1, 2, 3, 0 ]; // clips on the film; what each screen starts with (the back wall two; per side: beside the stage, out on the square; the delay towers)
const BACKWARDS = new Set( [ 'car_corolla_e11_lo', 'car_bmw_e39_lo' ] ); // parked.glb has these two with the nose at -z (scripts/concert/faces.py)
const GAP = 5; // seconds of quiet between two songs
const YAW = Math.atan2( - D[ 1 ], D[ 0 ] ); // a box's own x along s (its z then runs against m)
const UP = new THREE.Vector3( 0, 1, 0 ), XA = new THREE.Vector3( 1, 0, 0 );
const INK = [ 0xff2d95, 0x8a2be2, 0x19d3da ]; // the cover's ink in water: pink, purple, teal
const PAPER = [ 0xff4fa3, 0xffd23f, 0x35c9ff, 0x7bd66a, 0xff6b3d, 0xffffff, 0xb06bff ]; // confetti
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );
const hash = ( a, b ) => { const h = Math.sin( a * 12.9898 + b * 78.233 ) * 43758.5453; return h - Math.floor( h ); };
const col = h => { const c = new THREE.Color( h ); return [ c.r, c.g, c.b ]; };
function tint( g, hex ) {

	const n = ( g.index ? g.toNonIndexed() : g ), k = n.attributes.position.count, c = col( hex ), a = new Float32Array( k * 3 );
	for ( let i = 0; i < k; i ++ ) a.set( c, i * 3 );
	n.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) );
	n.deleteAttribute( 'uv' ); n.deleteAttribute( 'normal' );
	return n;

}

// the album's paint colours for the audience (linear, as src/parked.js PAINTS)
const PAINTS = [ [ 0.30, 0.31, 0.33 ], [ 0.012, 0.012, 0.014 ], [ 0.13, 0.135, 0.14 ], [ 0.015, 0.03, 0.10 ], [ 0.62, 0.62, 0.61 ], [ 0.38, 0.02, 0.02 ], [ 0.01, 0.06, 0.03 ], [ 0.35, 0.29, 0.20 ], [ 0.10, 0.20, 0.36 ], [ 0.13, 0.01, 0.025 ] ];

export class Concert {

	// opt: tier(), sound() -> { ctx, out } once the game's audio runs, level() 0..1 (the music setting), on.song( song, near ),
	// on.arrive(), on.heard( song ), on.cheer()
	constructor( world, scene, opt = {} ) {

		this.world = world; this.scene = scene; this.opt = opt; this.tier = opt.tier || ( () => 4 ); this.on = opt.on || {};
		this.state = 0; this.live = false; this.show = null; this.asked = false; this.t = 0;
		this.group = new THREE.Group(); this.group.name = 'concert'; this.group.visible = false; scene.add( this.group );
		this.d = Infinity; this.k = 0; // the car's distance from the stage; how much of the concert it hears, 0..1 (the car's own music steps back by it)
		this.now = { i: - 1, t: 0, song: null, pulse: 0, bass: 0, lift: 0, beat: 0, b: 0 };
		this.been = false; this.stay = 0; this.heardFor = - 1; this.burstT = - 99; this.cheerT = - 99;
		this.hook();

	}

	P( s, m, y = 0 ) { return new THREE.Vector3( O[ 0 ] + D[ 0 ] * s + N[ 0 ] * m, y, O[ 1 ] + D[ 1 ] * s + N[ 1 ] * m ); }
	gy( s, m ) { return this.world.ground( O[ 0 ] + D[ 0 ] * s + N[ 0 ] * m, O[ 1 ] + D[ 1 ] * s + N[ 1 ] * m, 60 ); }

	// ---------- the show's clock ----------
	load() {

		if ( this.asked ) return; this.asked = true;
		fetch( './concert/show.json' ).then( r => r.ok ? r.json() : Promise.reject( r.status ) ).then( S => {

			let at = 0;
			for ( const s of S.songs ) {

				const b = atob( s.env ), e = new Uint8Array( b.length ); for ( let i = 0; i < b.length; i ++ ) e[ i ] = b.charCodeAt( i );
				// how full the song is around each moment (two seconds either way): the lights and the paper follow it
				const f = new Float32Array( e.length ); let sum = 0; const w = 40;
				for ( let i = 0; i < e.length + w; i ++ ) { if ( i < e.length ) sum += e[ i ]; if ( i >= 2 * w ) sum -= e[ i - 2 * w ]; const c = i - w; if ( c >= 0 && c < e.length ) f[ c ] = sum / ( 255 * Math.min( 2 * w, i + 1, e.length ) ); }
				s.e = e; s.full = f; s.at = at; at += s.dur + GAP; delete s.env;

			}

			S.total = at; this.show = S;

		} ).catch( () => { this.asked = false; } );

	}

	// which song plays this second, everywhere
	clock() {

		const S = this.show, n = this.now; if ( ! S ) return n;
		const T = ( Date.now() / 1000 ) % S.total; let i = S.songs.length - 1;
		while ( i > 0 && S.songs[ i ].at > T ) i --;
		const s = S.songs[ i ], t = T - s.at;
		n.i = i; n.t = t; n.song = s; n.on = t < s.dur;
		if ( n.on ) {

			const b = ( t - s.off ) * s.bpm / 60; n.beat = Math.floor( b ); n.b = b; n.pulse = b < 0 ? 0 : Math.exp( - 4.2 * ( b - Math.floor( b ) ) );
			const k = Math.min( s.e.length - 1, Math.floor( t * 20 ) ); n.bass = s.e[ k ] / 255; n.lift = smooth( ( s.full[ k ] - 0.3 ) / 0.3 );

		} else { n.pulse = 0; n.bass = 0; n.lift = 0; }

		return n;

	}

	// ---------- sound ----------
	sound( quiet ) {

		const A = this.opt.sound && this.opt.sound(), n = this.now, lvl = this.opt.level ? this.opt.level() : 1;
		const far = this.d > HEAR || ! this.show || lvl <= 0 || ! A;
		if ( far ) { this.k = 0; if ( this.el && ! this.el.paused ) this.el.pause(); if ( this.gain && A ) this.gain.gain.setTargetAtTime( 0, A.ctx.currentTime, 0.2 ); return; }
		if ( ! this.el ) {

			const el = this.el = new Audio(); el.preload = 'auto';
			this.lp = A.ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 400;
			this.gain = A.ctx.createGain(); this.gain.gain.value = 0;
			A.ctx.createMediaElementSource( el ).connect( this.lp ).connect( this.gain ).connect( A.out );
			this.blobs = new Map(); this.playing = null;

		}

		// near: 1 at the barrier, falling away with the distance; from afar only the bass comes through
		const u = Math.max( 0, 1 - Math.max( 0, this.d - FULL ) / ( HEAR - FULL ) ), near = u * u * u * 0.9 + 0.1 * u;
		this.k = smooth( ( 330 - this.d ) / 200 );
		const ct = A.ctx.currentTime;
		this.gain.gain.setTargetAtTime( lvl * 0.9 * near * ( quiet ? 0.45 : 1 ), ct, 0.25 );
		this.lp.frequency.setTargetAtTime( quiet ? 600 : 260 * Math.pow( 80, smooth( ( 520 - this.d ) / 400 ) ), ct, 0.3 );
		if ( ! n.song ) return;
		// the songs are served without byte ranges, so a stream cannot start in its middle: the whole file goes into memory first
		const f = n.song.f, want = n.on, S = this.show;
		this.fetchSong( f );
		if ( n.t > n.song.dur - 25 ) this.fetchSong( S.songs[ ( n.i + 1 ) % S.songs.length ].f ); // the next one is there when its turn comes

		const url = this.blobs.get( f ), el = this.el;
		if ( ! want || ! url ) { if ( ! el.paused ) el.pause(); return; }
		if ( this.playing !== f ) { this.playing = f; el.src = url; el.currentTime = 0; this.seeked = false; }
		if ( el.readyState >= 1 && ( ! this.seeked || Math.abs( el.currentTime - n.t ) > 0.4 ) ) { try { el.currentTime = n.t; this.seeked = true; } catch { /* not yet */ } }
		if ( el.paused && this.seeked ) el.play().catch( () => {} );

	}

	// the songs are served without byte ranges, so a stream cannot start in its middle: the whole file goes into memory first
	fetchSong( f ) {

		if ( this.blobs.has( f ) ) return;
		this.blobs.set( f, null );
		fetch( './music/' + f ).then( r => r.ok ? r.blob() : Promise.reject( r.status ) ).then( b => {

			this.blobs.set( f, URL.createObjectURL( b ) );
			const keep = this.now.song ? this.now.song.f : f;
			for ( const [ k, v ] of this.blobs ) if ( k !== f && k !== keep && k !== this.playing && v ) { URL.revokeObjectURL( v ); this.blobs.delete( k ); }

		} ).catch( () => this.blobs.delete( f ) );

	}

	// ---------- every frame ----------
	update( dt, x, z, o = {} ) {

		this.t += dt;
		const dx = x - ( O[ 0 ] + D[ 0 ] * CS + N[ 0 ] * CM ), dz = z - ( O[ 1 ] + D[ 1 ] * CS + N[ 1 ] * CM ); this.d = Math.hypot( dx, dz );
		if ( this.d < NEAR + 400 ) this.load();
		const was = this.now.i, n = this.clock();
		this.sound( !! o.quiet );
		if ( this.show && n.song ) {

			const playing = ! o.away;
			if ( n.i !== was ) {

				// a song the car stood by for most of its length counts as heard
				if ( was >= 0 && this.heardFor === was && this.stay > this.show.songs[ was ].dur * 0.6 && this.on.heard ) this.on.heard( this.show.songs[ was ] );
				this.stay = 0; this.heardFor = n.i;
				if ( this.on.song ) this.on.song( n.song, this.d < 330 && playing );
				if ( this.d < LIVE_R ) this.burstT = this.t + 0.4;

			}

			if ( this.d < 230 && n.on && playing ) this.stay += dt;
			if ( this.d < THERE && playing ) { if ( ! this.been ) { this.been = true; if ( this.on.arrive ) this.on.arrive( n.song ); } } else if ( this.d > 420 ) this.been = false;

		}

		// what is drawn and solid: tier 3 and up only
		const draw = this.tier() >= MIN_TIER;
		if ( ! draw ) { this.live = false; this.group.visible = false; return; }
		if ( this.state === 0 && this.d < NEAR ) { this.state = 1; try { this.build(); this.state = 2; } catch ( e ) { console.warn( 'concert', e ); this.state = 3; } }
		if ( this.state !== 2 ) return;
		this.live = true; this.group.visible = this.d < 2300;
		if ( ! this.group.visible ) return;
		if ( ! this.carsAsked && this.d < CARS_R ) this.loadCars();
		this.animate( dt );

	}

	// the horn: the lawn answers, paper flies
	cheer() {

		if ( this.d > 260 || this.t - this.cheerT < 4 ) return false;
		this.cheerT = this.t; this.burstT = this.t;
		if ( this.on.cheer ) this.on.cheer();
		return true;

	}

	// ---------- solids ----------
	hook() {

		const W = this.world, me = this, closest = W.closest.bind( W ), raycast = W.raycast.bind( W ), ray = new THREE.Raycaster();
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			if ( ! me.live || ! me.blocks || me.box.distanceToPoint( p ) > maxD ) return best;
			// solid blocks, not shells: a point that got inside (a fast car) is answered from the nearest side, so it is always pushed out, never through
			for ( const b of me.blocks ) {

				const r = best ? best.distance : maxD, x = p.x - b.x, z = p.z - b.z; if ( x * x + z * z > ( b.r + r ) * ( b.r + r ) || p.y > b.y1 + r || p.y < b.y0 - r ) continue;
				const a = x * b.ax + z * b.az, c = x * b.fx + z * b.fz, ea = Math.abs( a ) - b.ha, ec = Math.abs( c ) - b.hc;
				let na = a, nc = c, ny = p.y, d;
				if ( ea < 0 && ec < 0 && p.y < b.y1 && p.y > b.y0 ) { d = 1e-3; if ( ea > ec ) na = a - Math.sign( a || 1 ) * d; else nc = c - Math.sign( c || 1 ) * d; }
				else { na = Math.max( - b.ha, Math.min( b.ha, a ) ); nc = Math.max( - b.hc, Math.min( b.hc, c ) ); ny = Math.max( b.y0, Math.min( b.y1, p.y ) ); d = Math.hypot( a - na, c - nc, p.y - ny ); }
				if ( d >= r ) continue;
				const point = new THREE.Vector3( b.x + b.ax * na + b.fx * nc, ny, b.z + b.az * na + b.fz * nc );
				best = { point, distance: d }; if ( target ) target.copy( point );

			}

			return best;

		};
		W.raycast = ( origin, dir, far ) => {

			let best = raycast( origin, dir, far );
			if ( me.live && me.solidMesh && me.box.distanceToPoint( origin ) <= far ) {

				ray.set( origin, dir ); ray.far = best ? best.distance : far; ray.firstHitOnly = true;
				const h = ray.intersectObject( me.solidMesh, false );
				if ( h.length && ( ! best || h[ 0 ].distance < best.distance ) ) best = h[ 0 ];

			}

			return best;

		};

	}

	setSolids() {

		const all = [ ...this.S0, ...( this.S1 || [] ) ]; if ( ! all.length ) return;
		const solid = mergeGeometries( all.map( g => { const n = g.index ? g.toNonIndexed() : g.clone(); for ( const k of Object.keys( n.attributes ) ) if ( k !== 'position' ) n.deleteAttribute( k ); return n; } ), false );
		solid.boundsTree = new MeshBVH( solid ); solid.computeBoundingBox(); this.box = solid.boundingBox; // (the rays' shapes: cameras, the drone)
		this.blocks = [ ...this.B0, ...( this.B1 || [] ) ]; for ( const b of this.blocks ) this.box.expandByPoint( new THREE.Vector3( b.x, b.y1, b.z ) );
		this.solidMesh = new THREE.Mesh( solid, new THREE.MeshBasicMaterial() );

	}

	// ---------- building ----------
	build() {

		const G = [], S = this.S0 = [], B = this.B0 = [];
		const y0 = Math.min( this.gy( - 13, 24 ), this.gy( 13, 24 ), this.gy( 0, 38 ), this.gy( - 13, 38 ), this.gy( 13, 38 ) ) - 0.05; // the square is level to about 0.2 m
		this.y0 = y0;
		const mat = this.mat = new THREE.MeshLambertMaterial( { vertexColors: true, flatShading: true, side: THREE.DoubleSide } );
		// a box: ls along s, lm along m, its foot at y above the square
		const box = ( list, s, m, y, ls, h, lm, hex, o = {} ) => {

			const g = new THREE.BoxGeometry( ls, h, lm );
			if ( o.pitch ) g.rotateX( o.pitch ); if ( o.roll ) g.rotateZ( o.roll );
			g.rotateY( YAW + ( o.yaw || 0 ) ); const p = this.P( s, m, ( o.abs ?? y0 ) + y + h / 2 ); g.translate( p.x, p.y, p.z );
			list.push( tint( g, hex ) );

		};
		const bar = ( a, b, t, hex ) => {

			const d = b.clone().sub( a ), L = d.length(); if ( L < 0.01 ) return;
			const g = new THREE.BoxGeometry( L, t, t ); g.applyQuaternion( new THREE.Quaternion().setFromUnitVectors( XA, d.normalize() ) ); g.translate( ( a.x + b.x ) / 2, ( a.y + b.y ) / 2, ( a.z + b.z ) / 2 );
			G.push( tint( g, hex ) );

		};
		const at = ( s, m, y ) => this.P( s, m, y0 + y );
		// what a car cannot enter: a block as wide as the thing and as high as it goes
		const block = ( s, m, y, ls, h, lm, o = {} ) => { const p = this.P( s, m ), c = Math.cos( o.yaw || 0 ), k = Math.sin( o.yaw || 0 ), y1 = ( o.abs ?? y0 ) + y; B.push( { x: p.x, z: p.z, y0: y1 - 1, y1: y1 + h, ha: ls / 2, hc: lm / 2, r: Math.hypot( ls, lm ) / 2, ax: D[ 0 ] * c + N[ 0 ] * k, az: D[ 1 ] * c + N[ 1 ] * k, fx: N[ 0 ] * c - D[ 0 ] * k, fz: N[ 1 ] * c - D[ 1 ] * k } ); };
		// a truss between two points: four chords, a zigzag on its sides
		const truss = ( a, b, w = 0.5, hex = 0xb4b9bd, step = 1.4 ) => {

			const d = b.clone().sub( a ), L = d.length(), n = Math.max( 1, Math.round( L / step ) ); d.normalize();
			const u = Math.abs( d.y ) > 0.9 ? new THREE.Vector3( D[ 0 ], 0, D[ 1 ] ) : new THREE.Vector3().crossVectors( d, UP ).normalize(), v = new THREE.Vector3().crossVectors( d, u ).normalize();
			const c = ( i, k ) => a.clone().addScaledVector( d, L * i / n ).addScaledVector( u, ( k & 1 ? 1 : - 1 ) * w / 2 ).addScaledVector( v, ( k & 2 ? 1 : - 1 ) * w / 2 );
			for ( let k = 0; k < 4; k ++ ) bar( c( 0, k ), c( n, k ), 0.07, hex );
			for ( let i = 0; i < n; i ++ ) { const f = i & 1; bar( c( i, f ? 1 : 0 ), c( i + 1, f ? 0 : 1 ), 0.045, hex ); bar( c( i, f ? 3 : 1 ), c( i + 1, f ? 1 : 3 ), 0.045, hex ); bar( c( i, f ? 2 : 3 ), c( i + 1, f ? 3 : 2 ), 0.045, hex ); bar( c( i, f ? 0 : 2 ), c( i + 1, f ? 2 : 0 ), 0.045, hex ); }

		};
		const BLK = 0x16181b, DK = 0x24272b, STEEL = 0xb4b9bd, CAB = 0x101113;
		const M0 = 23.5, M1 = 38.5, SW = 14, DECK = 1.9, RF = 14.2; // the deck from M0 to M1 along m, SW either way along s; the roof's underside

		// ---- the deck: a black skirt, a dark floor, a pale edge to the audience ----
		box( G, 0, ( M0 + M1 ) / 2, 0, SW * 2, DECK - 0.08, M1 - M0, BLK ); box( G, 0, ( M0 + M1 ) / 2, DECK - 0.08, SW * 2 + 0.1, 0.08, M1 - M0 + 0.1, 0x2a2d31 );
		box( G, 0, M1 + 0.06, DECK - 0.2, SW * 2 + 0.1, 0.2, 0.06, 0xd9dcdf );
		box( S, 0, ( M0 + M1 ) / 2, 0, SW * 2, DECK, M1 - M0, 0xffffff );
		// (the whole stage up to its roof is one block for cars: with the first one, 4 m high, a car that came down the slope or off the stand higher than that drove through the wall)
		block( 0, ( M0 + M1 ) / 2, 0, SW * 2, RF + 2.2, M1 - M0 );
		for ( const g of [ - 1, 1 ] ) { box( G, g * ( SW + 2.6 ), M1 - 3.2, 0, 5.2, DECK - 0.08, 6.4, BLK ); box( G, g * ( SW + 2.6 ), M1 - 3.2, DECK - 0.08, 5.3, 0.08, 6.5, 0x2a2d31 ); box( S, g * ( SW + 2.6 ), M1 - 3.2, 0, 5.2, DECK, 6.4, 0xffffff ); block( g * ( SW + 2.6 ), M1 - 3.2, 0, 5.4, RF + 1.6, 6.4 ); } // the wings the arrays hang over
		// stairs at the back corners
		for ( const g of [ - 1, 1 ] ) for ( let k = 0; k < 8; k ++ ) box( G, g * ( SW - 1.2 ), M0 - 0.3 - k * 0.3, 0, 1.6, DECK - ( k + 1 ) * 0.22, 0.3, 0x3a3d41 );

		// ---- the roof: four towers, a frame of trusses, a black skin that rises to the front ----
		const TW = [ [ - SW + 0.5, M0 + 0.5 ], [ SW - 0.5, M0 + 0.5 ], [ - SW + 0.5, M1 - 0.5 ], [ SW - 0.5, M1 - 0.5 ] ];
		for ( const [ s, m ] of TW ) { truss( at( s, m, DECK ), at( s, m, RF + 1.9 ), 0.62, STEEL, 1.5 ); box( G, s, m, DECK, 1.3, 0.12, 1.3, DK ); }
		const rise = m => RF + ( m - M0 ) / ( M1 - M0 ) * 1.3; // the roof's underside
		for ( const m of [ M0 + 0.5, ( M0 + M1 ) / 2, M1 - 0.5 ] ) truss( at( - SW + 0.5, m, rise( m ) ), at( SW - 0.5, m, rise( m ) ), 0.7, STEEL, 1.75 );
		for ( const s of [ - SW + 0.5, - SW / 2, 0, SW / 2, SW - 0.5 ] ) truss( at( s, M0 + 0.5, rise( M0 + 0.5 ) ), at( s, M1 - 0.5, rise( M1 - 0.5 ) ), 0.55, STEEL, 1.9 );
		box( G, 0, ( M0 + M1 ) / 2 + 0.6, RF + 1.25, SW * 2 + 2.4, 0.14, M1 - M0 + 3.4, 0x0d0e10, { pitch: Math.atan2( 1.3, M1 - M0 ) } ); // the skin
		// the back wall and the sides' black gauze
		box( G, 0, M0 + 0.15, DECK, SW * 2 - 1.3, RF - DECK + 0.4, 0.08, 0x0b0c0d );
		box( S, 0, M0 + 0.15, DECK, SW * 2 - 1.3, RF - DECK + 0.4, 0.1, 0xffffff );
		for ( const g of [ - 1, 1 ] ) { box( G, g * ( SW - 0.5 ), M0 + 4.2, DECK, 0.06, RF - DECK + 0.2, 7.4, 0x0d0e10 ); box( S, g * ( SW - 0.5 ), M0 + 4.2, DECK, 0.1, RF - DECK + 0.2, 7.4, 0xffffff ); }
		box( S, 0, ( M0 + M1 ) / 2 + 0.6, RF + 1.25, SW * 2 + 2.4, 0.14, M1 - M0 + 3.4, 0xffffff, { pitch: Math.atan2( 1.3, M1 - M0 ) } );

		// ---- an upright screen, 5 x 8.75 m, on its scaffold: foot of the picture `sb` over the square, turned by `yaw` ----
		const screens = [ [ - 7.9, M0 + 0.31, y0 + DECK + 0.75, 5.94, 10.4, 0, 0 ], [ 7.9, M0 + 0.31, y0 + DECK + 0.75, 5.94, 10.4, 0, 0 ] ]; // s, m, the picture's foot, w, h, yaw (the first two hang on the back wall)
		const screen = ( ss, sm, sb, yaw ) => {

			const W = 5.0, H = 8.75, c = Math.cos( yaw ), k = Math.sin( yaw ), g0 = Math.min( this.gy( ss - 3, sm ), this.gy( ss + 3, sm ), this.gy( ss, sm - 2 ) ) - 0.05, o = { abs: g0, yaw };
			const L = ( a, b ) => [ ss + a * c - b * k, sm + a * k + b * c ], q = ( a, b, y ) => { const [ u, v ] = L( a, b ); return this.P( u, v, g0 + y ); }, bx = ( list, a, b, y, ls, h, lm, hex ) => { const [ u, v ] = L( a, b ); box( list, u, v, y, ls, h, lm, hex, o ); };
			for ( const a of [ - 1, 1 ] ) for ( const b of [ - 0.5, - 2.1 ] ) truss( q( a * ( W / 2 - 0.15 ), b, 0 ), q( a * ( W / 2 - 0.15 ), b, sb + H + 0.3 ), 0.4, STEEL, 1.6 );
			for ( const y of [ sb - 0.3, sb + H / 2, sb + H + 0.2 ] ) for ( const b of [ - 0.5, - 2.1 ] ) truss( q( - W / 2, b, y ), q( W / 2, b, y ), 0.35, STEEL, 1.25 );
			bx( G, 0, - 0.25, sb - 0.12, W + 0.24, H + 0.24, 0.2, 0x0b0c0d );
			for ( const a of [ - 1, 1 ] ) bx( G, a * 1.9, - 1.3, 0, 1.1, 0.9, 2.6, 0x8d9296 ); // ballast
			bx( S, 0, - 1.3, 0, W + 0.4, sb + H, 2.8, 0xffffff ); { const [ u, v ] = L( 0, - 1.3 ); block( u, v, 0, W + 0.4, sb + H + 0.3, 2.8, o ); }
			{ const [ u, v ] = L( 0, - 0.13 ); screens.push( [ u, v, g0 + sb, W, H, yaw, 0 ] ); }

		};

		// ---- sound: a line array each side, flown from its own tower on the wing; subs in a row before the deck ----
		for ( const g of [ - 1, 1 ] ) {

			const s = g * ( SW + 2.6 ), m = M1 - 1.2;
			truss( at( s, m - 2.2, DECK ), at( s, m - 2.2, RF + 1.6 ), 0.62, STEEL, 1.5 ); truss( at( s, m - 2.6, RF + 1.3 ), at( s, m + 1.3, RF + 1.3 ), 0.5, STEEL, 1.3 );
			for ( let k = 0; k < 9; k ++ ) { const a = k * 0.052; box( G, s, m + 0.7 - k * k * 0.014, RF + 0.55 - k * 0.47, 1.25, 0.42, 0.75, k & 1 ? 0x15161a : CAB, { pitch: - a } ); }
			bar( at( s, m + 0.7, RF + 1.05 ), at( s, m + 0.7, RF + 0.95 ), 0.5, DK );
			// the upright screen beside the stage, and one more out on the square, turned to the lawn's middle
			screen( g * 21.6, M1 - 2.4, 3.0, 0 ); screen( g * 39, 49, 1.6, g * 0.42 );

		}

		for ( let k = - 5; k <= 5; k ++ ) { box( G, k * 1.42, M1 + 1.0, 0, 1.3, 0.62, 0.95, CAB ); box( G, k * 1.42, M1 + 1.49, 0.08, 1.14, 0.46, 0.02, 0x2b2d31 ); if ( Math.abs( k ) > 2 ) box( G, k * 1.42, M1 + 1.0, 0.62, 1.3, 0.62, 0.95, 0x15161a ); }
		box( S, 0, M1 + 1.0, 0, 16, 1.3, 1.1, 0xffffff );

		// ---- on the deck: the riser with the desk (a laptop, two decks, the cake), cabinets, wedges, balloons ----
		box( G, 0, M0 + 3.6, DECK, 6, 0.5, 3, 0x1b1d20 ); box( G, 0, M0 + 3.6, DECK + 0.5, 6.05, 0.05, 3.05, 0x34373b );
		box( G, 0, M0 + 3.9, DECK + 0.55, 3.2, 0.95, 0.95, 0xb83a42 ); box( G, 0, M0 + 4.385, DECK + 1.05, 3.22, 0.3, 0.02, 0xf1efe9 ); box( G, 0, M0 + 4.39, DECK + 1.13, 3.22, 0.13, 0.02, 0xb0202b ); // the cloth wears the headband: white, a red band
		for ( let k = - 7; k <= 7; k ++ ) box( G, k * 0.21, M0 + 4.395, DECK + 1.155, 0.1, 0.08, 0.02, k & 1 ? 0xf2c230 : 0x2f8a4a, { roll: Math.PI / 4 } );
		box( G, - 0.9, M0 + 3.9, DECK + 1.5, 0.6, 0.06, 0.5, 0x24272b ); box( G, 0.9, M0 + 3.9, DECK + 1.5, 0.6, 0.06, 0.5, 0x24272b ); box( G, 0, M0 + 3.9, DECK + 1.5, 0.5, 0.09, 0.55, 0x3a3d41 );
		box( G, 0, M0 + 3.6, DECK + 1.56, 0.5, 0.32, 0.03, 0x9aa0a6, { pitch: 0.25 } );
		{ // the cake: two layers of sponge, cream, a red line of jam
			const c = at( - 1.35, M0 + 3.95, DECK + 1.5 ); const cyl = ( r, h, y, hex ) => { const g = new THREE.CylinderGeometry( r, r, h, 12 ); g.translate( c.x, c.y + y + h / 2, c.z ); G.push( tint( g, hex ) ); };
			cyl( 0.2, 0.02, 0, 0xf4f4f0 ); cyl( 0.15, 0.08, 0.02, 0xe9cf8e ); cyl( 0.152, 0.02, 0.1, 0xb0202b ); cyl( 0.15, 0.08, 0.12, 0xe9cf8e ); cyl( 0.158, 0.04, 0.2, 0xfbf7ee );
		}
		for ( const g of [ - 1, 1 ] ) for ( let k = 0; k < 2; k ++ ) { box( G, g * ( 9.6 + k * 1.5 ), M0 + 2.2, DECK, 1.3, 2.3, 1.0, CAB ); box( G, g * ( 9.6 + k * 1.5 ), M0 + 2.71, DECK + 0.25, 1.05, 1.05, 0.02, 0x2c2e33 ); box( G, g * ( 9.6 + k * 1.5 ), M0 + 2.71, DECK + 1.45, 0.7, 0.7, 0.02, 0x2c2e33 ); }
		for ( const s of [ - 6, - 2, 2, 6 ] ) box( G, s, M1 - 0.9, DECK, 0.75, 0.38, 0.6, CAB, { pitch: - 0.5 } );
		const ball = ( p, r, hex ) => { const g = new THREE.IcosahedronGeometry( r, 1 ); g.scale( 1, 1.15, 1 ); g.translate( p.x, p.y, p.z ); G.push( tint( g, hex ) ); };
		const BAL = [ 0xe0b23a, 0x2f6fd6, 0xff7fb0, 0xf2f2ee, 0x7b3fd1, 0x19b8c4 ];
		for ( const [ s, m ] of [ [ - 12.3, M1 - 1.6 ], [ 12.3, M1 - 1.6 ], [ - 3.6, M0 + 3 ], [ 3.6, M0 + 3 ], [ - 12.6, M0 + 5 ], [ 12.6, M0 + 5 ] ] ) for ( let k = 0; k < 5; k ++ ) { const a = k * 2.4 + s, h = 0.9 + ( k % 3 ) * 0.55 + hash( s, k ) * 0.3; const p = at( s + Math.cos( a ) * 0.35, m + Math.sin( a ) * 0.35, DECK + ( m < M0 + 4 ? 0.5 : 0 ) + h ); ball( p, 0.19, BAL[ ( k + Math.round( Math.abs( s ) ) ) % BAL.length ] ); bar( p.clone().setY( p.y - 0.2 ), at( s, m, DECK + ( m < M0 + 4 ? 0.5 : 0 ) ), 0.012, 0xd9dcdf ); }
		// paper garlands under the roof's front edge, as in the party's cellar
		for ( let k = 0; k < 7; k ++ ) { const a = at( - SW + 1 + k * 0.4, M1 - 0.6, rise( M1 ) - 0.3 ), b = at( SW - 1 - ( 6 - k ) * 0.4, M0 + 2 + k * 1.6, rise( M0 + 2 ) - 0.4 ), sag = 1.6 + ( k % 3 ) * 0.7; let p = a.clone(); for ( let i = 1; i <= 9; i ++ ) { const t = i / 9, q = a.clone().lerp( b, t ); q.y -= sag * 4 * t * ( 1 - t ); bar( p, q, 0.09, PAPER[ k % PAPER.length ] ); p = q; } }

		// ---- the barrier before the stage: aluminium, a step on the audience's side ----
		const BM = 43.5, BS = 25;
		for ( let s = - BS; s < BS; s += 2.5 ) { box( G, s + 1.25, BM, 0, 2.44, 1.15, 0.08, 0xc9cdd0 ); box( G, s + 1.25, BM + 0.5, 0, 2.44, 0.06, 1.0, 0xaeb3b7 ); box( G, s + 1.25, BM - 0.45, 0, 2.44, 0.05, 0.9, 0xaeb3b7 ); }
		for ( const g of [ - 1, 1 ] ) for ( let m = M1 - 4; m < BM; m += 2.5 ) box( G, g * BS, Math.min( m + 1.25, BM - 1.2 ), 0, 0.08, 1.15, 2.44, 0xc9cdd0 );
		block( 0, ( M1 - 4 + BM + 0.25 ) / 2, 0, BS * 2 + 0.5, 1.4, BM + 0.25 - M1 + 4 ); /* the pit behind the barrier too */ box( S, 0, BM, 0, BS * 2, 1.4, 0.5, 0xffffff ); for ( const g of [ - 1, 1 ] ) box( S, g * BS, ( M1 - 4 + BM ) / 2, 0, 0.5, 1.4, BM - M1 + 4, 0xffffff );

		// ---- the mixing tower on the lawn, two delay towers up the slope ----
		{

			const m = 78, yb = this.gy( 0, m ) - 0.05, o = { abs: yb };
			for ( const [ a, b ] of [ [ - 3, - 2.3 ], [ 3, - 2.3 ], [ - 3, 2.3 ], [ 3, 2.3 ] ] ) truss( this.P( a, m + b, yb ), this.P( a, m + b, yb + 6.3 ), 0.45, STEEL, 1.6 );
			box( G, 0, m, 0, 6.6, 1.3, 5.2, BLK, o ); box( G, 0, m, 1.3, 6.7, 0.1, 5.3, 0x2a2d31, o ); box( G, 0, m, 4.0, 6.7, 0.1, 5.3, 0x2a2d31, o ); box( G, 0, m, 6.3, 7.2, 0.12, 5.9, 0x0d0e10, { abs: yb, pitch: - 0.06 } );
			box( G, 0, m - 2.2, 1.4, 5.2, 0.95, 0.9, 0x1b1d20, o ); box( G, - 1.2, m - 2.2, 2.35, 1.5, 0.3, 0.7, 0x3a3d41, { abs: yb, pitch: 0.35 } ); box( G, 1.2, m - 2.2, 2.35, 1.5, 0.3, 0.7, 0x3a3d41, { abs: yb, pitch: 0.35 } );
			box( G, 0, m + 2.55, 1.4, 6.6, 2.6, 0.06, 0x0d0e10, o ); for ( const a of [ - 2, 0, 2 ] ) box( G, a, m - 1.6, 4.1, 0.5, 0.6, 0.7, DK, o ); // the follow spots' floor
			box( S, 0, m, 0, 6.8, 6.4, 5.4, 0xffffff, o ); block( 0, m, 0, 6.8, 6.4, 5.4, o );
			for ( const g of [ - 1, 1 ] ) {

				const s = g * 33, dm = 121, yd = this.gy( s, dm ) - 0.05, od = { abs: yd };
				truss( this.P( s, dm, yd ), this.P( s, dm, yd + 10.5 ), 0.62, STEEL, 1.5 ); truss( this.P( s, dm, yd + 10.2 ), this.P( s, dm + 1.8, yd + 10.2 ), 0.4, STEEL, 0.9 );
				for ( let k = 0; k < 5; k ++ ) box( G, s, dm + 1.4 - k * k * 0.02, 9.2 - k * 0.47, 1.25, 0.42, 0.75, k & 1 ? 0x15161a : CAB, { abs: yd, pitch: - k * 0.06 } );
				box( G, s, dm, 0, 2.4, 0.5, 2.4, 0x8d9296, od ); for ( const a of [ - 1, 1 ] ) box( G, s + a * 0.75, dm, 0.5, 0.8, 0.5, 2.2, 0x8d9296, od );
				box( S, s, dm, 0, 2.5, 10.4, 2.5, 0xffffff, od ); block( s, dm, 0, 2.5, 10.4, 2.5, od );
				screens.push( [ s, dm + 1.36, yd + 1.7, 3.0, 5.25, 0, 0 ] ); box( G, s, dm + 1.24, 1.58, 3.24, 5.49, 0.2, 0x0b0c0d, od ); for ( const y of [ 2.6, 5.9 ] ) box( G, s, dm + 0.7, y, 0.9, 0.12, 1.1, DK, od ); // a screen on the tower, to the upper lawn

			}

		}

		const still = new THREE.Mesh( mergeGeometries( G, false ), mat ); still.castShadow = true; still.receiveShadow = true; this.group.add( still );
		this.tris = still.geometry.attributes.position.count / 3;
		G.length = 0; // (what follows gathers the lamps' housings and the mirror balls' wires)

		// ---- what glows: the covers on the back wall, the light strips, the upright screens, the name over the stage ----
		const lit = ( tex, k = 1 ) => new THREE.MeshLambertMaterial( { map: tex, color: 0x4a4a4a, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: k } );
		const face = ( w, h, s, m, y, material ) => { const g = new THREE.PlaneGeometry( w, h ); g.rotateY( YAW + Math.PI ); const p = at( s, m, y ); g.translate( p.x, p.y, p.z ); const q = new THREE.Mesh( g, material ); this.group.add( q ); return q; };
		const L = new THREE.TextureLoader();
		const cov = this.cover = L.load( './concert/covers.webp' ); cov.colorSpace = THREE.SRGBColorSpace; cov.repeat.set( 0.5, 0.5 ); cov.anisotropy = 4;
		this.coverMat = lit( cov, 0.85 ); face( 9.4, 9.4, 0, M0 + 0.32, DECK + 1.4 + 4.7, this.coverMat ); this.setCover( 0 );
		{

			// the strips: one mesh, every strip its own phase; cells of colour run up them with the song
			const geo = []; const ph = [];
			for ( const [ s, w, k ] of [ [ - 12.15, 1.9, 0 ], [ 12.15, 1.9, 1 ] ] ) { const g = new THREE.PlaneGeometry( w, 10.6 ); g.rotateY( YAW + Math.PI ); const p = at( s, M0 + 0.3, DECK + 0.8 + 5.3 ); g.translate( p.x, p.y, p.z ); geo.push( g ); for ( let i = 0; i < 4; i ++ ) ph.push( k ); }
			const g = mergeGeometries( geo, false ); g.setAttribute( 'ph', new THREE.Float32BufferAttribute( ph, 1 ) );
			this.strips = new THREE.ShaderMaterial( { uniforms: { uT: { value: 0 }, uP: { value: 0 }, uL: { value: 0 }, uA: { value: INK.map( h => new THREE.Color( h ) ) } }, fog: false,
				vertexShader: 'attribute float ph; varying vec2 vU; varying float vP; void main() { vU = uv; vP = ph; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
				fragmentShader: `uniform float uT, uP, uL; uniform vec3 uA[ 3 ]; varying vec2 vU; varying float vP;
					void main() { float rows = 22.0, y = vU.y * rows - uT * ( 2.0 + 5.0 * uL ) * ( mod( vP, 2.0 ) < 0.5 ? 1.0 : - 1.0 ) + vP * 3.7, r = floor( y );
						float h = fract( sin( r * 12.9898 + vP * 78.233 ) * 43758.5453 ); vec3 c = h < 0.34 ? uA[ 0 ] : h < 0.67 ? uA[ 1 ] : uA[ 2 ];
						float on = step( 0.45 - 0.35 * uL, fract( h * 7.0 + floor( uT * 1.5 ) * 0.37 ) ), cell = smoothstep( 0.0, 0.12, fract( y ) ) * smoothstep( 1.0, 0.88, fract( y ) ) * smoothstep( 0.0, 0.04, vU.x ) * smoothstep( 1.0, 0.96, vU.x );
						vec3 col = c * cell * ( 0.12 + on * ( 0.5 + 0.9 * uP ) ); gl_FragColor = vec4( col, 1.0 );
						#include <tonemapping_fragment>
						#include <colorspace_fragment>
					}` } );
			this.group.add( new THREE.Mesh( g, this.strips ) );

		}

		// ---- the screens: the album's five clips on one film (public/concert/screens.mp4, side by side), every screen a window on it, all of them one mesh ----
		{

			const geo = screens.map( ( [ s, m, y, w, h, yaw ] ) => { const g = new THREE.PlaneGeometry( w, h ); g.rotateY( YAW + Math.PI + yaw ); const p = this.P( s, m, y + h / 2 ); g.translate( p.x, p.y, p.z ); return g; } );
			const still = L.load( './concert/screens.webp' ); still.colorSpace = THREE.SRGBColorSpace;
			this.film = { mesh: new THREE.Mesh( mergeGeometries( geo, false ), lit( still, 0.85 ) ), n: screens.length, video: null, tex: null }; this.group.add( this.film.mesh ); this.setClips( 0 );

		}

		{

			// the name over the stage, in the cover's own lettering: heavy black letters with a pink and a teal ghost
			const c = document.createElement( 'canvas' ); c.width = 2048; c.height = 192; const x = c.getContext( '2d' );
			const draw = () => { x.fillStyle = '#0b0c0d'; x.fillRect( 0, 0, 2048, 192 ); x.textBaseline = 'middle'; x.textAlign = 'center';
				// (each name in its own half, as large as fits it)
				const put = ( txt, cx, room ) => { let px = 156; do { x.font = `700 ${px}px "Barlow Condensed", Impact, sans-serif`; px -= 6; } while ( x.measureText( txt ).width > room && px > 60 ); for ( const [ dx, f ] of [ [ - 7, '#ff2d95' ], [ 7, '#19d3da' ], [ 0, '#f4f4f0' ] ] ) { x.fillStyle = f; x.fillText( txt, cx + dx, 102 ); } };
				put( 'LIL PILLA PALLA', 540, 900 ); put( 'PILLERKAAR', 1540, 820 ); x.fillStyle = '#ff2d95'; x.fillRect( 1050, 40, 8, 112 ); this.nameTex.needsUpdate = true; };
			this.nameTex = new THREE.CanvasTexture( c ); this.nameTex.colorSpace = THREE.SRGBColorSpace; this.nameTex.anisotropy = 8; draw();
			if ( document.fonts && document.fonts.load ) document.fonts.load( '700 150px "Barlow Condensed"' ).then( draw ).catch( () => {} );
			const nm = lit( this.nameTex, 0.75 ); face( 26, 2.44, 0, M1 + 2.5, rise( M1 ) + 1.3, nm ); // (before the roof skin's front edge, which cut it in half at first)
			{ const g = new THREE.PlaneGeometry( 6.6, 0.62 ); g.rotateY( YAW ); const p = this.P( 0, 78 + 2.6, this.gy( 0, 78 ) + 3.6 ); g.translate( p.x, p.y, p.z ); this.group.add( new THREE.Mesh( g, nm ) ); } // and on the mixing tower's back, to the lawn

		}

		// ---- the lamps' beams: one mesh, every head swings by its own phase in the vertex shader ----
		{

			const geo = [], piv = [], ph = [], cl = [], heads = [];
			for ( let k = 0; k < 10; k ++ ) heads.push( [ - SW + 1.6 + k * ( SW * 2 - 3.2 ) / 9, M1 - 0.6, rise( M1 ) - 0.5, k ] );
			for ( let k = 0; k < 6; k ++ ) heads.push( [ - SW + 3 + k * ( SW * 2 - 6 ) / 5, ( M0 + M1 ) / 2, rise( ( M0 + M1 ) / 2 ) - 0.5, 10 + k ] );
			for ( const [ s, m, y, k ] of heads ) {

				const g = new THREE.CylinderGeometry( 0.12, 1.9, 30, 10, 1, true ); g.translate( 0, - 15, 0 ); const n = g.attributes.position.count, p = at( s, m, y ), c = new THREE.Color( INK[ k % 3 ] ).lerp( new THREE.Color( 0xffffff ), 0.35 );
				for ( let i = 0; i < n; i ++ ) { piv.push( p.x, p.y, p.z ); ph.push( k ); cl.push( c.r, c.g, c.b ); }
				geo.push( g );
				// the lamp itself hangs on the truss
				const h = new THREE.BoxGeometry( 0.42, 0.5, 0.42 ); h.translate( p.x, p.y + 0.1, p.z ); G.push( tint( h, 0x17181b ) );

			}

			const g = mergeGeometries( geo, false ); g.setAttribute( 'piv', new THREE.Float32BufferAttribute( piv, 3 ) ); g.setAttribute( 'ph', new THREE.Float32BufferAttribute( ph, 1 ) ); g.setAttribute( 'cl', new THREE.Float32BufferAttribute( cl, 3 ) );
			this.beams = new THREE.ShaderMaterial( { uniforms: { uT: { value: 0 }, uP: { value: 0 }, uL: { value: 0 }, uD: { value: new THREE.Vector3( D[ 0 ], 0, D[ 1 ] ) }, uN: { value: new THREE.Vector3( N[ 0 ], 0, N[ 1 ] ) } },
				transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
				vertexShader: `attribute vec3 piv, cl; attribute float ph; uniform float uT, uL; uniform vec3 uD, uN; varying float vY; varying vec3 vC;
					void main() { vY = uv.y; vC = cl; float sp = 0.35 + 0.9 * uL, tilt = 0.95 + 0.42 * sin( uT * sp * 0.9 + ph * 1.7 ), pan = 0.75 * sin( uT * sp * 0.6 + ph * 2.3 );
						float y1 = position.y * cos( tilt ) + position.z * sin( tilt ), z1 = - position.y * sin( tilt ) + position.z * cos( tilt );
						float x2 = position.x * cos( pan ) + z1 * sin( pan ), z2 = - position.x * sin( pan ) + z1 * cos( pan );
						gl_Position = projectionMatrix * viewMatrix * vec4( piv + uD * x2 + vec3( 0.0, y1, 0.0 ) + uN * z2, 1.0 ); }`,
				fragmentShader: `uniform float uP, uL; varying float vY; varying vec3 vC; void main() { float a = vY * ( 0.3 + 0.7 * vY ) * ( 0.12 + 0.2 * uL + 0.22 * uP ); gl_FragColor = vec4( vC * a, a );
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
				}` } );
			const mesh = new THREE.Mesh( g, this.beams ); mesh.frustumCulled = false; mesh.renderOrder = 7; this.group.add( mesh ); this.beamMesh = mesh;

		}

		// ---- the cover's ink as smoke: three plumes behind the roof, all of it in the shader ----
		{

			const n = 96, pos = new Float32Array( n * 3 ), seed = new Float32Array( n * 2 ), cl = new Float32Array( n * 3 );
			for ( let i = 0; i < n; i ++ ) { const k = i % 3, p = at( ( k - 1 ) * 11.5, M1 - 0.4, rise( M1 ) + 1.7 ); pos.set( [ p.x, p.y, p.z ], i * 3 ); seed.set( [ hash( i, 1 ), hash( i, 2 ) ], i * 2 ); cl.set( col( INK[ k ] ), i * 3 ); }
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) ); g.setAttribute( 'seed', new THREE.BufferAttribute( seed, 2 ) ); g.setAttribute( 'cl', new THREE.BufferAttribute( cl, 3 ) );
			this.ink = new THREE.ShaderMaterial( { uniforms: { uT: { value: 0 }, uL: { value: 0 }, uS: { value: 600 } }, transparent: true, depthWrite: false, fog: false,
				vertexShader: `attribute vec2 seed; attribute vec3 cl; uniform float uT, uL, uS; varying float vA; varying vec3 vC;
					void main() { float life = fract( uT * ( 0.07 + 0.05 * seed.y ) + seed.x ), h = life * ( 14.0 + 10.0 * seed.y );
						vec3 p = position + vec3( sin( seed.x * 40.0 + life * 5.0 ) * ( 0.6 + 3.0 * life ) + 2.5 * life, h, cos( seed.y * 31.0 + life * 4.0 ) * ( 0.6 + 2.6 * life ) );
						vec4 mv = viewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * mv; gl_PointSize = uS * ( 1.6 + 5.0 * life ) / max( 1.0, - mv.z );
						vA = smoothstep( 0.0, 0.08, life ) * ( 1.0 - life ) * ( 0.34 + 0.5 * uL ); vC = mix( cl, vec3( 1.0 ), 0.25 * life ); }`,
				fragmentShader: `varying float vA; varying vec3 vC; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; float a = ( 1.0 - smoothstep( 0.2, 1.0, d ) ) * vA; if ( a < 0.004 ) discard; gl_FragColor = vec4( vC, a );
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
				}` } );
			const pts = new THREE.Points( g, this.ink ); pts.frustumCulled = false; pts.renderOrder = 6; this.group.add( pts );

		}

		// ---- paper: two cannons at the deck's front corners and a drop from the roof ----
		{

			const n = this.paperN = 240, m = this.paper = new THREE.InstancedMesh( new THREE.PlaneGeometry( 0.16, 0.1 ), new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ), n );
			const c = new THREE.Color(); for ( let i = 0; i < n; i ++ ) m.setColorAt( i, c.set( PAPER[ i % PAPER.length ] ) );
			m.frustumCulled = false; m.count = 0; this.group.add( m );
			this.paperFrom = [ at( - SW + 1, M1 - 0.5, DECK + 0.3 ), at( SW - 1, M1 - 0.5, DECK + 0.3 ), at( 0, M1 - 2, rise( M1 ) - 0.6 ) ];

		}

		// ---- two mirror balls under the roof ----
		{

			const g = new THREE.IcosahedronGeometry( 0.55, 2 ), m = this.balls = new THREE.InstancedMesh( g, new THREE.MeshStandardMaterial( { color: 0xdfe6ee, metalness: 0.9, roughness: 0.25, flatShading: true, emissive: 0x30343a } ), 2 );
			this.ballAt = [ at( - 5.2, M0 + 8, rise( M0 + 8 ) - 2.2 ), at( 5.2, M0 + 8, rise( M0 + 8 ) - 2.2 ) ]; m.frustumCulled = false; this.group.add( m );
			for ( const p of this.ballAt ) bar( p.clone().setY( p.y + 0.5 ), p.clone().setY( p.y + 2.0 ), 0.03, 0x8d9296 );
			const wires = new THREE.Mesh( mergeGeometries( G, false ), mat ); this.group.add( wires );

		}

		this.buildArtist( at( 0, M1 - 3.2, DECK ) );
		this.setSolids();
		this.animate( 0 );

	}

	// which of the four covers the back wall shows
	setCover( k ) { const c = this.cover; if ( ! c ) return; k = ( ( k % 4 ) + 4 ) % 4; c.offset.set( ( k % 2 ) * 0.5, k < 2 ? 0.5 : 0 ); }

	// which clip each screen shows: they move on by one with every song (a still of the same film until it plays)
	setClips( k ) {

		const F = this.film; if ( ! F ) return;
		const uv = F.mesh.geometry.getAttribute( 'uv' ), e = 0.0008;
		for ( let i = 0; i < F.n; i ++ ) { const c = ( ( CLIP_AT[ i % CLIP_AT.length ] + k ) % CLIPS + CLIPS ) % CLIPS, a = c / CLIPS + e, b = ( c + 1 ) / CLIPS - e; uv.setXY( i * 4, a, 1 ); uv.setXY( i * 4 + 1, b, 1 ); uv.setXY( i * 4 + 2, a, 0 ); uv.setXY( i * 4 + 3, b, 0 ); }
		uv.needsUpdate = true;

	}

	// Lil Pilla Palla after Martin's pictures: white-blond tousled hair with paper in it, a white headband with a red woven band, a small
	// moustache, a red hoodie with a round silver brooch on the chest, wide light blue jeans, black shoes with white stitching; a slice of
	// cake on a plate in one hand (as in the album's clip), the microphone in the other. Half as big again as life, so the lawn sees him.
	buildArtist( p ) {

		const g = this.artist = new THREE.Group(), M = this.mat, parts = {};
		const mk = ( list ) => { const m = new THREE.Mesh( mergeGeometries( list, false ), M ); m.castShadow = true; return m; };
		const b = ( w, h, d, x, y, z, hex ) => { const q = new THREE.BoxGeometry( w, h, d ); q.translate( x, y, z ); return tint( q, hex ); };
		const cy = ( r0, r1, h, x, y, z, hex, n = 8 ) => { const q = new THREE.CylinderGeometry( r0, r1, h, n ); q.translate( x, y, z ); return tint( q, hex ); };
		const RED = 0xc4444b, JEAN = 0xa9c3dc, SKIN = 0xe9c6b0, HAIR = 0xece7d8, SILVER = 0xd8dde2;
		// legs and shoes
		const legs = []; for ( const s of [ - 1, 1 ] ) { legs.push( cy( 0.13, 0.2, 0.86, s * 0.21, 0.5, 0, JEAN, 7 ), b( 0.2, 0.12, 0.36, s * 0.21, 0.06, 0.06, 0x121316 ), b( 0.2, 0.03, 0.3, s * 0.21, 0.125, 0.07, 0xf1efe9 ) ); }
		g.add( mk( legs ) );
		// the body: hoodie, its pocket, the hood on the back, the brooch
		const body = parts.body = new THREE.Group(); body.position.y = 0.9; g.add( body );
		// (a cylinder lying along z: the brooch on the chest, the plate and the microphone in arms held forward)
		const cz = ( r0, r1, h, x, y, z, hex, n = 8 ) => { const q = new THREE.CylinderGeometry( r0, r1, h, n ); q.rotateX( Math.PI / 2 ); q.translate( x, y, z ); return tint( q, hex ); };
		const tor = [ cy( 0.27, 0.36, 0.74, 0, 0.36, 0, RED, 8 ), b( 0.42, 0.2, 0.05, 0, 0.14, 0.31, 0xb23c43 ), b( 0.38, 0.22, 0.2, 0, 0.72, - 0.2, 0xb23c43 ), cz( 0.085, 0.085, 0.03, 0.13, 0.5, 0.315, SILVER, 10 ) ];
		tor.push( cy( 0.012, 0.012, 0.24, - 0.06, 0.55, 0.3, 0xa7353c, 4 ), cy( 0.012, 0.012, 0.24, 0.02, 0.55, 0.31, 0xa7353c, 4 ) ); // the hood's cords
		body.add( mk( tor ) );
		// the head: face, moustache, eyes, the headband, the hair in tufts with paper in it
		const head = parts.head = new THREE.Group(); head.position.y = 0.96; head.scale.setScalar( 1.4 ); body.add( head ); // (a big head reads from the lawn)
		const hd = [ b( 0.22, 0.26, 0.23, 0, 0.02, 0, SKIN ), b( 0.1, 0.018, 0.02, 0, - 0.055, 0.118, 0xc7a47a ), b( 0.03, 0.02, 0.02, - 0.05, 0.03, 0.118, 0x5a6f86 ), b( 0.03, 0.02, 0.02, 0.05, 0.03, 0.118, 0x5a6f86 ), b( 0.03, 0.06, 0.03, 0, 0.0, 0.125, 0xddb9a2 ),
			cy( 0.155, 0.155, 0.1, 0, 0.11, 0, 0xf4f2ec, 10 ), cy( 0.16, 0.16, 0.045, 0, 0.11, 0, 0xb0202b, 10 ) ];
		for ( let k = 0; k < 9; k ++ ) { const a = k / 9 * Math.PI * 2, q = new THREE.ConeGeometry( 0.075, 0.2, 5 ); q.rotateZ( - Math.cos( a ) * 0.7 ); q.rotateX( Math.sin( a ) * 0.7 ); q.translate( Math.cos( a ) * 0.09, 0.24, Math.sin( a ) * 0.09 ); hd.push( tint( q, HAIR ) ); }
		{ const q = new THREE.ConeGeometry( 0.1, 0.2, 6 ); q.translate( 0, 0.27, 0 ); hd.push( tint( q, HAIR ) ); }
		for ( let k = 0; k < 6; k ++ ) hd.push( b( 0.035, 0.008, 0.025, Math.cos( k * 2.1 ) * 0.1, 0.27 + ( k % 2 ) * 0.04, Math.sin( k * 2.1 ) * 0.1, PAPER[ k ] ) );
		for ( const s of [ - 1, 1 ] ) hd.push( b( 0.03, 0.12, 0.12, s * 0.12, 0.0, - 0.02, HAIR ) );
		head.add( mk( hd ) );
		// arms from the shoulders: the left carries the plate with the cake, the right the microphone
		const arm = ( side, extra ) => { const a = new THREE.Group(); a.position.set( side * 0.33, 0.64, 0 ); const l = [ cy( 0.1, 0.085, 0.62, 0, - 0.3, 0, RED, 6 ), b( 0.1, 0.1, 0.1, 0, - 0.66, 0, SKIN ), ...extra ]; a.add( mk( l ) ); body.add( a ); return a; };
		// (an arm held forward has its own z upwards: the plate lies on the hand and the cake stands on it, the microphone points up at the mouth)
		parts.cake = arm( - 1, [ cz( 0.17, 0.17, 0.015, 0, - 0.68, 0.06, 0xf4f4f0, 10 ), b( 0.13, 0.15, 0.05, 0, - 0.68, 0.095, 0xe9cf8e ), b( 0.132, 0.152, 0.014, 0, - 0.68, 0.127, 0xb0202b ), b( 0.13, 0.15, 0.05, 0, - 0.68, 0.159, 0xe9cf8e ), b( 0.14, 0.16, 0.03, 0, - 0.68, 0.199, 0xfbf7ee ) ] );
		parts.mic = arm( 1, [ cz( 0.022, 0.022, 0.2, 0, - 0.66, 0.1, 0x1b1d20, 6 ), cz( 0.042, 0.042, 0.07, 0, - 0.66, 0.22, 0x8d9296, 6 ) ] );
		g.scale.setScalar( 1.5 ); g.position.copy( p ); this.artistAt = p.clone(); this.parts = parts; this.group.add( g );

	}

	// the audience: the everyday parked cars' far models (public/models/parked.glb), one batch, their lamps one mesh
	loadCars() {

		this.carsAsked = true;
		const L = new GLTFLoader(); L.setMeshoptDecoder( MeshoptDecoder );
		L.load( './models/parked.glb', gltf => { try { this.buildCars( gltf ); } catch ( e ) { console.warn( 'concert cars', e ); } }, undefined, e => { console.warn( 'concert cars', e ); this.carsAsked = false; } );

	}

	buildCars( gltf ) {

		gltf.scene.updateMatrixWorld( true );
		const models = [], v = new THREE.Vector3(); let nv = 0, ni = 0;
		gltf.scene.traverse( o => {

			if ( ! o.isMesh ) return; const node = o.parent && o.parent.name.startsWith( 'car_' ) ? o.parent : o; if ( ! node.name.endsWith( '_lo' ) ) return;
			// (the file is quantised and interleaved: read the plain numbers out, in metres, on the wheels)
			const P = o.geometry.getAttribute( 'position' ), C = o.geometry.getAttribute( 'color' ), n = P.count, pos = new Float32Array( n * 3 ), cl = new Float32Array( n * 4 );
			const turn = BACKWARDS.has( node.name );
			for ( let i = 0; i < n; i ++ ) { v.fromBufferAttribute( P, i ).applyMatrix4( o.matrixWorld ); if ( turn ) { v.x = - v.x; v.z = - v.z; } pos.set( [ v.x, v.y, v.z ], i * 3 ); cl.set( [ C.getX( i ), C.getY( i ), C.getZ( i ), C.getW( i ) ], i * 4 ); }
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) ); g.setAttribute( 'color', new THREE.BufferAttribute( cl, 4 ) ); g.setIndex( new THREE.BufferAttribute( new Uint32Array( o.geometry.index.array ), 1 ) ); g.computeVertexNormals(); g.computeBoundingBox();
			models.push( { g, box: g.boundingBox.clone() } ); nv += n; ni += g.index.count;

		} );
		if ( ! models.length ) return;
		const CARS = DATA.cars, W = this.world;
		// paint over the vertex colours where alpha marks the body, as the parked cars' own material does
		const pm = new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.45, metalness: 0.25 } );
		pm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace( '#include <color_vertex>', `vColor = vec4( color.rgb, 1.0 );
			#ifdef USE_BATCHING_COLOR
				vColor.rgb = mix( color.rgb, getBatchingColor( getIndirectIndex( gl_DrawID ) ).rgb, color.a );
			#endif` ); };
		pm.customProgramCacheKey = () => 'concert-cars1';
		const mesh = this.cars = new THREE.BatchedMesh( CARS.length, nv, ni, pm ); mesh.perObjectFrustumCulled = true; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
		for ( const m of models ) m.id = mesh.addGeometry( m.g );
		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), qp = new THREE.Quaternion(), one = new THREE.Vector3( 1, 1, 1 ), c = new THREE.Color(), S1 = this.S1 = [], B1 = this.B1 = [];
		const lamps = [], own = [];
		CARS.forEach( ( [ s, m, a, km, kp ], i ) => {

			const p = this.P( s, m ), y = W.ground( p.x, p.z, 60 ); p.y = y + 0.02;
			// the nose to the stage: from the place towards the deck's middle, turned by its own little error
			const hs = - Math.sin( a ), hm = - Math.cos( a ), hx = D[ 0 ] * hs + N[ 0 ] * hm, hz = D[ 1 ] * hs + N[ 1 ] * hm, yaw = Math.atan2( hx, hz );
			const yf = W.ground( p.x + hx * 1.6, p.z + hz * 1.6, 60 ), yb = W.ground( p.x - hx * 1.6, p.z - hz * 1.6, 60 );
			qy.setFromAxisAngle( UP, yaw ); qp.setFromAxisAngle( XA, - Math.atan2( yf - yb, 3.2 ) ); q.copy( qy ).multiply( qp );
			const M = models[ km % models.length ], id = mesh.addInstance( M.id );
			mesh.setMatrixAt( id, m4.compose( p, q, one ) ); mesh.setColorAt( id, c.setRGB( ...PAINTS[ kp % PAINTS.length ] ) );
			const B = M.box, len = B.max.z - B.min.z, wid = ( B.max.x - B.min.x ) * 0.84, sb = new THREE.BoxGeometry( wid, 1.5, len ); sb.applyQuaternion( q ); sb.translate( p.x, p.y + 0.75, p.z ); S1.push( sb );
			B1.push( { x: p.x, z: p.z, y0: p.y - 0.8, y1: p.y + 1.5, ha: wid / 2, hc: len / 2, r: Math.hypot( wid, len ) / 2, ax: hz, az: - hx, fx: hx, fz: hz } );
			// four lamps a car: white at the nose, red at the tail (own: the car's two seeds, which end, which side)
			for ( const e of [ 1, - 1 ] ) for ( const sd of [ - 1, 1 ] ) { lamps.push( new THREE.Vector3( sd * wid * 0.36, 0.68, e > 0 ? B.max.z + 0.02 : B.min.z - 0.02 ).applyQuaternion( q ).add( p ), yaw ); own.push( hash( i, 11 ), hash( i, 12 ), e, sd ); }

		} );
		this.group.add( mesh ); this.carTris = ni / 3 / models.length * CARS.length;
		// Every car blinks to the song in a pattern of its own (Martin, 23 Dec 2026: "not in sync, each car differently, but to the music's
		// rhythm"): its rate (half notes, beats, eighths), its place in the bar and a 16-step pattern come from its seeds; one kind swaps
		// left and right. Every flash still falls on the song's own grid (`uB`, the beat count). All of it in the shader: nothing is uploaded a frame.
		const n = lamps.length / 2, g = new THREE.PlaneGeometry( 0.95, 0.6 ); g.setAttribute( 'own', new THREE.InstancedBufferAttribute( new Float32Array( own ), 4 ) );
		this.lampMat = new THREE.ShaderMaterial( { uniforms: { uB: { value: 0 }, uE: { value: 0 }, uF: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
			vertexShader: `attribute vec4 own; uniform float uB, uE, uF; varying vec2 vU; varying vec3 vC;
				void main() { vU = uv * 2.0 - 1.0; float kind = floor( own.x * 6.0 ), rate = kind < 1.0 ? 0.5 : kind < 4.0 ? 1.0 : 2.0;
					float x = uB * rate + floor( own.y * 4.0 ) * ( rate > 1.5 ? 0.5 : 0.25 ) * step( 0.35, fract( own.y * 7.0 ) ), k = floor( x );
					float on = step( fract( sin( ( mod( k, 16.0 ) + 1.0 ) * 12.9898 + own.x * 78.233 ) * 43758.5453 ), 0.6 );
					if ( kind == 3.0 ) on = step( 0.0, own.w * ( mod( k, 2.0 ) - 0.5 ) );
					float v = max( uE * on * exp( - 3.6 * fract( x ) ), uF );
					vC = mix( own.z > 0.0 ? vec3( 1.0, 0.97, 0.85 ) : vec3( 1.0, 0.05, 0.03 ), vec3( 1.0, 0.5, 0.04 ), step( 0.02, uF ) ) * v;
					gl_Position = v < 0.01 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }`,
			fragmentShader: `varying vec2 vU; varying vec3 vC; void main() { float d = length( vU ), a = ( 1.0 - smoothstep( 0.22, 0.42, d ) ) * 1.3 + pow( max( 0.0, 1.0 - d ), 2.0 ) * 0.7; gl_FragColor = vec4( vC * a, a );
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
			}` } );
		const lm = this.lamps = new THREE.InstancedMesh( g, this.lampMat, n );
		for ( let i = 0; i < n; i ++ ) { qy.setFromAxisAngle( UP, lamps[ i * 2 + 1 ] ); lm.setMatrixAt( i, m4.compose( lamps[ i * 2 ], qy, one ) ); }
		lm.frustumCulled = false; lm.renderOrder = 7; this.group.add( lm );
		this.setSolids();

	}

	startVideo() {

		const F = this.film; if ( ! F ) return;
		if ( F.video ) { F.video.play().catch( () => {} ); return; }
		const v = F.video = document.createElement( 'video' ); v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute( 'playsinline', '' ); v.preload = 'auto'; v.src = './concert/screens.mp4';
		v.addEventListener( 'playing', () => { const t = F.tex = new THREE.VideoTexture( v ), m = F.mesh.material; t.colorSpace = THREE.SRGBColorSpace; m.map = t; m.emissiveMap = t; m.needsUpdate = true; }, { once: true } );
		v.play().catch( () => { F.video = null; } );

	}

	stopVideo() { const v = this.film && this.film.video; if ( v && ! v.paused ) v.pause(); }

	// ---------- what moves ----------
	animate( dt ) {

		const n = this.now, t = this.t, near = this.d < LIVE_R;
		// beyond the lawn nothing moves and the clips rest
		if ( this.beamMesh ) this.beamMesh.visible = this.d < 900;
		if ( ! near ) { if ( this.vidOn ) { this.stopVideo(); this.vidOn = false; } if ( this.paper ) this.paper.count = 0; if ( this.cars ) this.cars.visible = this.d < CARS_R + 80; if ( this.lamps ) this.lamps.visible = false; if ( this.d > 900 ) return; }
		else { if ( ! this.vidOn ) { this.startVideo(); this.vidOn = true; } if ( this.cars ) this.cars.visible = true; if ( this.lamps ) this.lamps.visible = true; }
		const P = n.pulse, Lf = n.lift;
		this.strips.uniforms.uT.value = t; this.strips.uniforms.uP.value = P; this.strips.uniforms.uL.value = n.on ? 0.25 + 0.75 * Lf : 0;
		this.beams.uniforms.uT.value = t; this.beams.uniforms.uP.value = P * ( 0.4 + 0.6 * n.bass ); this.beams.uniforms.uL.value = n.on ? Lf : 0;
		this.ink.uniforms.uT.value = t; this.ink.uniforms.uL.value = n.on ? Lf : 0; this.ink.uniforms.uS.value = ( this.opt.height ? this.opt.height() : 720 ) * 1.1;
		if ( n.i !== this.coverFor && n.i >= 0 ) { this.coverFor = n.i; this.setCover( n.i ); this.setClips( n.i ); }
		this.coverMat.emissiveIntensity = 0.7 + 0.25 * P;
		if ( ! near ) return;
		// the mirror balls turn
		{ const m4 = this._m || ( this._m = new THREE.Matrix4() ), q = this._q || ( this._q = new THREE.Quaternion() ), one = this._one || ( this._one = new THREE.Vector3( 1, 1, 1 ) ); this.ballAt.forEach( ( p, i ) => this.balls.setMatrixAt( i, m4.compose( p, q.setFromAxisAngle( UP, t * ( i ? - 0.5 : 0.6 ) ), one ) ) ); this.balls.instanceMatrix.needsUpdate = true; }
		// Lil Pilla Palla: walks the deck's front from side to side, bounces on the beat, the cake goes up when the song lifts
		{

			const a = this.artist, p = this.parts, walk = Math.sin( t * 0.27 ) * 6.5, dir = Math.cos( t * 0.27 ), on = n.on ? 1 : 0;
			a.position.set( this.artistAt.x + D[ 0 ] * walk, this.artistAt.y + 0.07 * P * on, this.artistAt.z + D[ 1 ] * walk );
			a.rotation.y = YAW + Math.PI + 0.55 * dir * ( 0.4 + 0.6 * on ) + 0.12 * Math.sin( t * 1.9 );
			p.body.rotation.x = 0.06 + 0.07 * P * on; p.body.rotation.z = 0.05 * Math.sin( t * 2.4 ) * on; p.head.rotation.x = - 0.05 + 0.12 * P * on; p.head.rotation.y = 0.25 * Math.sin( t * 0.8 );
			p.mic.rotation.x = - 1.85 + 0.1 * P * on; p.mic.rotation.z = - 0.42;
			p.cake.rotation.x = - 1.0 - 0.75 * Lf * on - 0.1 * P * on; p.cake.rotation.z = 0.3;

		}

		// the cars' lamps: each its own pattern on the song's beat (the shader); after the horn the whole lawn flashes amber together
		if ( this.lampMat ) {

			const u = this.lampMat.uniforms, age = t - this.cheerT;
			u.uB.value = n.b; u.uE.value = n.on ? 0.45 + 0.75 * Math.max( n.bass, Lf ) : 0; u.uF.value = age < 2.2 ? ( 1 - age / 2.2 ) * ( 0.5 + 0.5 * Math.sin( t * 22 ) ) : 0;

		}

		// paper: at a song's start, when it lifts (at most every 24 s), and after the horn
		if ( n.on && Lf > 0.85 && t - this.burstT > 24 ) this.burstT = t;
		const age = t - this.burstT, M = this.paper;
		if ( age < 0 || age > 7 ) { M.count = 0; return; }
		const m4 = this._m, q = this._q, one = this._one, v = this._v || ( this._v = new THREE.Vector3() ), e = this._e || ( this._e = new THREE.Euler() );
		for ( let i = 0; i < this.paperN; i ++ ) {

			const src = this.paperFrom[ i % 3 ], top = i % 3 === 2, r1 = hash( i, 3 ), r2 = hash( i, 4 ), r3 = hash( i, 5 ), a = age - r3 * 0.5; if ( a < 0 ) { m4.makeScale( 0, 0, 0 ); M.setMatrixAt( i, m4 ); continue; }
			// shot up and out over the barrier (or let go from the roof), slowed by the air, then drifting down
			const vs = top ? ( r1 - 0.5 ) * 9 : ( i % 3 ? - 1 : 1 ) * ( 1 + r1 * 4 ), vm = top ? 1 + r2 * 4 : 5 + r2 * 9, vy = top ? 0 : 11 + r3 * 7, k = 1 - Math.exp( - a * 1.3 );
			const s = vs * k / 1.3, m = vm * k / 1.3, y = vy * k / 1.3 - 1.9 * Math.max( 0, a - 0.2 ) - 0.35 * a * a * 0.5;
			v.set( src.x + D[ 0 ] * s + N[ 0 ] * m + Math.sin( a * 3 + i ) * 0.25, Math.max( this.y0 + 0.03, src.y + y ), src.z + D[ 1 ] * s + N[ 1 ] * m + Math.cos( a * 2.6 + i ) * 0.25 );
			const down = v.y <= this.y0 + 0.04; q.setFromEuler( e.set( down ? Math.PI / 2 : a * ( 3 + r1 * 5 ), i + ( down ? 0 : a * ( 2 + r2 * 4 ) ), down ? 0 : a * 2 ) );
			M.setMatrixAt( i, m4.compose( v, q, one ) );

		}

		M.count = this.paperN; M.instanceMatrix.needsUpdate = true;

	}

}
