import * as THREE from 'three';
import { t } from './i18n.js';
import SJ from './street-jumps.json';
import { KINDS, kindCol, kindIcon } from './kinds.js';

// Light pillars and their labels (Martin, 9 Dec 2026: "every pillar was yellow or blue and empty, you could not tell what it
// was; give each kind its own colour and write on it what it is and what to do, the way games do it").
//
// How racing / open-world games do it (Forza Horizon's event markers, GTA's blips, beacon waypoints in most open worlds):
//  - one colour per kind of activity, used the same on the pillar, the map, the menu and the boards, plus an icon per kind
//    so colour is never the only cue;
//  - the pillar is seen from far away; the words come only when they are useful: far = icon + name, near = the kind, the
//    distance, the name and the one thing to do there;
//  - a handful of labels at a time, nearest first, the current goal always; they fade out close up (you are there) and
//    far away, never stack on top of each other, and step aside in a race.
//
// Three levels (Martin, 22 Dec 2026: "the food places' and fuel stations' pillars litter the map; keep pillars for what is special,
// a clean look"; he picked the thin beam, "Niit", of three drawings):
//  - `beam`: where the player is being sent (Polt's order, an onboarding step), every viewpoint within VIEW_SHOW (one already found
//    is paler) and every event start within EVENT_SHOW. (The first version, some hours old, had beams only at viewpoints not found
//    yet: Martin has found 32 of 35 and saw no pillar anywhere, 23 Dec 2026.)
//  - `ring` only: the car football start under the arena's roof;
//  - nothing: fuel stations, food places (their marks on the maps do it), also when they are the "next" suggestion.
// Colours by kind: src/kinds.js. Labels are HTML projected from the mark (crisp text, the menu's font, no texture per name).

const BEAM_H = 85, HEAD = 4; // the beam's height; the diamond over its top
const VIEW_SHOW = 800, EVENT_SHOW = 500, SENT_SHOW = 4000, RING_SHOW = 150;
const FADE = 0.5; // seconds a mark takes to come and go: it used to stand there from one frame to the next
// Martin, 9 Dec 2026 (after the first try): labels from far away and many at once got in the way of driving. Now a label
// appears only when the car is about 100 m from its pillar, at most two at a time; far away the coloured pillar says enough.
const LABEL = { view: 110, event: 110, goal: 110 }; // labels beyond these distances are not drawn
const NEAR_FULL = 110; // closer than this: the full label (kind, distance, name, what to do)
const MAX_LABELS = 2;

// One material, one program and one draw call for a mark (it was three: beam, disc, ring). `part`: 0 the beam (a quad turned to
// the camera, never thinner than about two pixels), 1 the diamond on it, 2 the curtain, 3 the ring, 4 the disc inside it.
// Colour and fade are set per mark in onBeforeRender.
function markMat() {

	return new THREE.ShaderMaterial( {
		uniforms: { uColor: { value: new THREE.Color() }, uA: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 2,
		vertexShader: `attribute float part; attribute vec2 q; varying float vP; varying vec2 vQ;
			void main() { vP = part; vQ = q; vec4 w = modelMatrix * vec4( position, 1.0 );
				if ( part < 1.5 ) { vec2 d = cameraPosition.xz - w.xz; float l = max( length( d ), 0.01 ); vec2 r = vec2( d.y, - d.x ) / l;
					float k = part < 0.5 ? max( 1.1, l * 0.0085 ) : max( 1.5, l * 0.014 );
					w.xz += r * q.x * k; if ( part > 0.5 ) w.y += q.y * k * 1.25; }
				gl_Position = projectionMatrix * viewMatrix * w; }`,
		fragmentShader: `uniform vec3 uColor; uniform float uA; varying float vP; varying vec2 vQ;
			void main() { vec3 c = uColor; float a;
				if ( vP < 0.5 ) { float x = abs( vQ.x ), core = 1.0 - smoothstep( 0.1, 0.24, x ), halo = 1.0 - smoothstep( 0.3, 1.0, x ); c = mix( uColor, vec3( 1.0 ), core * 0.65 ); a = max( core * 0.95, halo * 0.75 ) * ( 1.0 - 0.3 * vQ.y ); }
				else if ( vP < 1.5 ) { float m = abs( vQ.x ) + abs( vQ.y ); if ( m > 1.0 ) discard; c = mix( uColor, vec3( 1.0 ), smoothstep( 0.62, 0.74, m ) ); a = 0.95; }
				else if ( vP < 2.5 ) a = 0.6 * ( 1.0 - vQ.y ) * ( 1.0 - vQ.y );
				else if ( vP < 3.5 ) { c = mix( uColor, vec3( 1.0 ), 0.6 ); a = 0.95; }
				else a = 0.16;
				gl_FragColor = vec4( c, a * uA );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
	} );

}

const markCol = ( kind, done ) => { const c = new THREE.Color( kindCol( kind ) ); return done ? c.lerp( new THREE.Color( kindCol( kind, true ) ), 0.3 ) : c; }; // found: paler, still its own colour
const RING_R = 6.6, CURTAIN = 1.5, SEG = 48;
function markGeo( beam ) {

	const P = [], Q = [], T = [], I = [];
	const quad = ( v, part ) => { const n = T.length; for ( const [ x, y, z, u, w ] of v ) { P.push( x, y, z ); Q.push( u, w ); T.push( part ); } I.push( n, n + 1, n + 2, n, n + 2, n + 3 ); };
	for ( let i = 0; i < SEG; i ++ ) {

		const a = i / SEG * Math.PI * 2, b = ( i + 1 ) / SEG * Math.PI * 2, c0 = Math.cos( a ), s0 = Math.sin( a ), c1 = Math.cos( b ), s1 = Math.sin( b ), r = RING_R, o = 0.3;
		quad( [ [ 0, 0.2, 0, 0, 0 ], [ c0 * r, 0.2, s0 * r, 0, 0 ], [ c1 * r, 0.2, s1 * r, 0, 0 ], [ 0, 0.2, 0, 0, 0 ] ], 4 );
		quad( [ [ c0 * ( r - o ), 0.22, s0 * ( r - o ), 0, 0 ], [ c0 * ( r + o ), 0.22, s0 * ( r + o ), 0, 0 ], [ c1 * ( r + o ), 0.22, s1 * ( r + o ), 0, 0 ], [ c1 * ( r - o ), 0.22, s1 * ( r - o ), 0, 0 ] ], 3 );
		quad( [ [ c0 * r, 0.2, s0 * r, 0, 0 ], [ c1 * r, 0.2, s1 * r, 0, 0 ], [ c1 * r, 0.2 + CURTAIN, s1 * r, 0, 1 ], [ c0 * r, 0.2 + CURTAIN, s0 * r, 0, 1 ] ], 2 );

	}

	if ( beam ) {

		quad( [ [ 0, 0, 0, - 1, 0 ], [ 0, 0, 0, 1, 0 ], [ 0, BEAM_H, 0, 1, 1 ], [ 0, BEAM_H, 0, - 1, 1 ] ], 0 );
		quad( [ [ 0, BEAM_H + HEAD, 0, - 1, - 1 ], [ 0, BEAM_H + HEAD, 0, 1, - 1 ], [ 0, BEAM_H + HEAD, 0, 1, 1 ], [ 0, BEAM_H + HEAD, 0, - 1, 1 ] ], 1 );

	}

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setAttribute( 'q', new THREE.Float32BufferAttribute( Q, 2 ) ); g.setAttribute( 'part', new THREE.Float32BufferAttribute( T, 1 ) ); g.setIndex( I );
	// by hand: the shader widens the beam and the diamond (up to 56 m at SENT_SHOW), which the points do not show
	g.boundingSphere = beam ? new THREE.Sphere( new THREE.Vector3( 0, BEAM_H / 2, 0 ), BEAM_H / 2 + 75 ) : new THREE.Sphere( new THREE.Vector3( 0, 1, 0 ), RING_R + 2 );
	return g;

}

export const EVENT_KINDS = [ 'circuit', 'gym', 'sprint', 'drift', 'jump', 'fb' ];

export class Beacons {

	constructor( game ) {

		this.g = game;
		this.mat = markMat();
		this.geo = { beam: markGeo( true ), ring: markGeo( false ) };
		this.views = []; this.events = [];
		this.goal = null; this.goalG = null; this.hot = null;

	}

	// a mark on the ground: { g (the mesh), kind, done, a (its fade, 0..1) }; update() shows it
	pillar( kind, done, x, y, z, s = 1 ) {

		const g = new THREE.Mesh( this.geo.ring, this.mat ), p = { g, kind, done, a: 0, col: markCol( kind, done ) };
		g.userData.sh = 1; g.renderOrder = 9; g.visible = false;
		g.position.set( x, y, z ); g.scale.set( s, 1, s );
		g.onBeforeRender = () => { const u = this.mat.uniforms; u.uColor.value.copy( p.col ); u.uA.value = p.a * ( p.done ? 0.85 : 1 ); this.mat.uniformsNeedUpdate = true; };
		this.g.group.add( g );
		return p;

	}

	paint( p, kind, done ) {

		if ( p.kind === kind && p.done === done ) return;
		p.col.copy( markCol( kind, done ) ); p.kind = kind; p.done = done;

	}

	// a mark comes and goes over FADE seconds; its shape changes only while it is out of sight or on the spot it already stands on
	show( p, on, beam, dt ) {

		p.a = Math.max( 0, Math.min( 1, p.a + ( on ? dt : - dt ) / FADE ) );
		p.g.visible = p.a > 0;
		if ( p.g.visible ) { const geo = beam ? this.geo.beam : this.geo.ring; if ( p.g.geometry !== geo ) p.g.geometry = geo; }

	}

	// once the game data is in (after applyPoi), and again when it changes
	build() {

		const G = this.g, d = G.data || { views: [], tracks: [], sprints: [], zones: [] };
		for ( const v of [ ...this.views, ...this.events ] ) G.group.remove( v.g );
		this.views = d.views.map( ( w, i ) => Object.assign( this.pillar( 'view', G.found.views.has( i ), w[ 1 ], w[ 3 ], w[ 2 ] ), { i, name: w[ 0 ], x: w[ 1 ], z: w[ 2 ] } ) );
		const ev = [];
		d.tracks.forEach( ( T, i ) => {

			if ( ! T.pts || ! T.pts.length ) return;
			const k = ( T.gates && T.gates[ 0 ] ) || 0, P = T.pts;
			ev.push( { kind: T.gym ? 'gym' : 'circuit', i, id: T.id, name: T.name, x: T.pillar ? T.pillar[ 0 ] : P[ k * 3 ], z: T.pillar ? T.pillar[ 1 ] : P[ k * 3 + 1 ], y: T.pillar ? null : P[ k * 3 + 2 ], ids: [ T.id, T.id + '.r' ] } );

		} );
		d.sprints.forEach( ( S, i ) => { const id = S.id || 'sprint.' + i; ev.push( { kind: 'sprint', i, id, name: S.name, x: S.a[ 0 ], z: S.a[ 1 ], y: S.a[ 2 ], ids: [ id ] } ); } );
		( d.zones || [] ).forEach( ( Z, i ) => { if ( Z.start ) ev.push( { kind: 'drift', i, id: Z.id, name: Z.name, x: Z.start[ 0 ], z: Z.start[ 1 ], y: null, ids: [], act: Z.stunt ? 'Peatu ringis: freestyle, 4 minutit' : null } ); } );
		// the ski jump (src/skijump.js): its pillar at the outrun; stopping in it puts the car on the start deck (modes.js)
		if ( G.skijump ) { const P = G.skijump.pillar; ev.push( { kind: 'jump', i: 0, id: 'jump.nomme', name: t( 'Nõmme suusahüppemägi' ), x: P.x, z: P.z, y: null, ids: [] } ); }
		// car football (src/football.js): a small ring inside A. Le Coq Arena, behind the south goal line
		if ( G.football ) { const P = G.football.pillar; ev.push( { kind: 'fb', i: 0, id: 'fb.alecoq', name: 'A. Le Coq Arena', x: P.x, z: P.z, y: P.y, ids: [], small: true, act: KINDS.fb.act } ); }
		// the street jumps (src/street-jumps.json): a ring at the foot of the run-up; the jump counts whenever the crest is driven over
		SJ.jumps.forEach( ( S, i ) => ev.push( { kind: 'jump', i: i + 1, id: 'jump.street.' + S.id, name: t( S.name ), x: S.start[ 0 ], z: S.start[ 1 ], y: null, ids: [], act: t( 'Kiirenda mäest üles: hüpe harjalt' ) } ) );
		this.events = ev.map( e => Object.assign( this.pillar( e.kind, false, e.x, e.y ?? 0, e.z, e.small ? 0.42 : 0.78 ), e, { yOk: e.y !== null && e.y !== undefined } ) );

	}

	// out of the picture while a replay is filmed (a long lens looked straight through one); update() brings the rest back
	hide( on ) {

		const g = this.goalG;
		if ( on ) { this.goalWas = !! g && g.g.visible; for ( const P of [ ...this.views, ...this.events, ...( g ? [ g ] : [] ) ] ) P.g.visible = false; }
		else if ( g && this.goalWas ) g.g.visible = true;

	}

	paintViews() { const f = this.g.found.views; for ( const v of this.views ) this.paint( v, 'view', f.has( v.i ) ); }

	// the career's goal (career.js). A beam of its own only where the player is being sent (Polt, an onboarding step); a plain
	// suggestion ("next") stands on the maps and the goal card, not in the city. An event start or a viewpoint has its mark already:
	// that one is `hot` (and gets the beam while it is an onboarding step). null hides it.
	setGoal( G ) {

		this.goal = G || null;
		this.hot = G && ( EVENT_KINDS.includes( G.kind ) || G.kind === 'view' ) ? G : null;
		this.own = !! G && ! this.hot && G.kind !== 'token' && ( !! G.step || G.kind === 'courier' );
		if ( ! this.own ) return;
		const kind = KINDS[ G.kind ] ? G.kind : 'food';
		if ( ! this.goalG ) this.goalG = this.pillar( kind, false, 0, - 999, 0, 0.85 );
		const P = this.goalG;
		this.paint( P, kind, false );
		const moved = Math.abs( P.g.position.x - G.x ) > 0.5 || Math.abs( P.g.position.z - G.z ) > 0.5;
		if ( moved ) P.a = 0; // a new place: it fades in there
		if ( moved || ( this.g.t - ( P.t || 0 ) ) > 2 ) {

			P.t = this.g.t;
			P.g.position.set( G.x, this.g.world.ground( G.x, G.z, this.g.world.height( G.x, G.z ) + 30 ), G.z );

		}

	}

	isHot( e ) { const H = this.hot; return !! H && H.kind === e.kind && ( H.id !== undefined ? H.id === e.id : H.i === e.i ); }

	update() {

		const G = this.g, p = G.vehicle.pos, t = G.t, run = !! G.run, shot = !! ( G.cine && G.cine.shot );
		const dt = Math.max( 0, Math.min( 0.1, t - ( this.t0 ?? t ) ) ); this.t0 = t;
		const step = !! ( this.hot && this.hot.step );
		for ( const v of this.views ) {

			const d = Math.hypot( v.x - p.x, v.z - p.z ), sent = step && ! v.done && this.isHot( { kind: 'view', i: v.i } );
			if ( shot ) { v.g.visible = false; continue; }
			this.show( v, d < ( sent ? SENT_SHOW : VIEW_SHOW ), true, dt );

		}

		for ( const e of this.events ) {

			const d = Math.hypot( e.x - p.x, e.z - p.z ), hot = this.isHot( e ), sent = step && hot;
			if ( run ) { e.a = 0; e.g.visible = false; continue; }
			this.show( e, d < ( e.small ? RING_SHOW : sent ? SENT_SHOW : EVENT_SHOW ), ! e.small, dt );
			if ( ! e.g.visible ) continue;
			// a start with no height in the data sits on the ground once the streets there are in
			if ( ! e.yOk && ( t - ( e.yt || - 9 ) ) > 2 ) { e.yt = t; e.g.position.y = G.world.ground( e.x, e.z, G.world.height( e.x, e.z ) + 30 ); }
			const s = e.small ? 0.42 : hot ? 1 : 0.78;
			if ( e.g.scale.x !== s ) e.g.scale.set( s, 1, s );

		}

		if ( this.goalG ) { if ( run ) { this.goalG.a = 0; this.goalG.g.visible = false; } else this.show( this.goalG, this.own, true, dt ); }

	}

	// what the labels show this frame: { x, y, z, kind, done, title, best, act, d, hot, max }
	labelItems() {

		const G = this.g, p = G.vehicle.pos, out = [];
		if ( G.cine ) return out;
		const run = !! G.run;
		if ( ! run ) {

			for ( const v of this.views ) {

				if ( ! v.g.visible ) continue;
				const d = Math.hypot( v.x - p.x, v.z - p.z );
				if ( d < LABEL.view ) out.push( { x: v.x, y: v.g.position.y, z: v.z, kind: 'view', done: v.done, title: v.name, act: KINDS.view.act, d, hot: this.isHot( { kind: 'view', i: v.i } ), max: LABEL.view } );

			}

			for ( const e of this.events ) {

				if ( ! e.g.visible ) continue;
				const d = Math.hypot( e.x - p.x, e.z - p.z ), hot = this.isHot( e );
				if ( d > ( hot ? LABEL.goal : LABEL.event ) ) continue;
				let best = null;
				for ( const id of e.ids ) { const b = G.best( id ); if ( b && ( ! best || b.t < best.t ) ) best = b; }
				out.push( { x: e.x, y: e.g.position.y, z: e.z, kind: e.kind, done: false, title: e.name, best: best ? best.t : null, act: e.act ? e.act : e.kind === 'drift' ? KINDS.drift.act : e.kind === 'jump' ? KINDS.jump.act : null, d, hot, max: hot ? LABEL.goal : LABEL.event } );

			}

		}

		const Q = this.goal;
		if ( Q && this.own && this.goalG && this.goalG.g.visible ) {

			const d = Math.hypot( Q.x - p.x, Q.z - p.z );
			if ( d < LABEL.goal ) out.push( { x: Q.x, y: this.goalG.g.position.y, z: Q.z, kind: this.goalG.kind, done: false, title: Q.name || Q.label, sub: Q.step ? Q.label : null, act: Q.sub && Q.step ? Q.sub : ( KINDS[ Q.kind ] || {} ).act, d, hot: true, max: LABEL.goal } );

		}

		return out;

	}

}

// ---------- labels ----------
const fmtD = d => d < 1000 ? Math.round( d / 10 ) * 10 + ' m' : ( d / 1000 ).toFixed( 1 ).replace( '.', ',' ) + ' km';
const fmtT = s => { const m = Math.floor( s / 60 ), r = s - m * 60; return m + ':' + ( r < 10 ? '0' : '' ) + r.toFixed( 2 ); };

export class BeaconLabels {

	constructor( parent = document.body ) {

		this.root = document.createElement( 'div' );
		this.root.id = 'beacons';
		parent.prepend( this.root );
		this.pool = [];
		this.v = new THREE.Vector3();
		this.T = 0;

	}

	el( i ) {

		if ( ! this.pool[ i ] ) {

			const e = document.createElement( 'div' );
			e.className = 'bk';
			e.innerHTML = '<span class="ic"></span><span class="tx"><small></small><b></b><em></em></span>';
			this.root.append( e );
			this.pool[ i ] = { e, ic: e.children[ 0 ], sm: e.querySelector( 'small' ), b: e.querySelector( 'b' ), em: e.querySelector( 'em' ), key: '', w: 0, h: 0, on: false };

		}

		return this.pool[ i ];

	}

	hide() { if ( this.root.style.display !== 'none' ) this.root.style.display = 'none'; }

	// items from Beacons.labelItems(); keyName: what starts an event ('Enter', the pad's D-pad, a tap)
	frame( camera, items, keyName, dt ) {

		this.root.style.display = '';
		this.T -= dt;
		const text = this.T <= 0; // words (distance) change at most 5 x a second
		if ( text ) this.T = 0.2;
		const W = innerWidth, H = innerHeight;
		items.sort( ( a, b ) => ( b.hot - a.hot ) || a.d - b.d );
		const placed = [];
		let n = 0;
		for ( const q of items ) {

			if ( n >= MAX_LABELS ) break;
			// fade: out close up (you are there and the start prompt speaks) and towards the far limit
			const a = Math.min( 1, ( q.d - 14 ) / 16, ( q.max - q.d ) / 25 );
			if ( a <= 0.02 ) continue;
			const full = q.d < NEAR_FULL;
			this.v.set( q.x, q.y + 4.5, q.z ).project( camera ); // low on the pillar, near the ground: not in the middle of the view
			if ( this.v.z > 1 || this.v.z < - 1 || Math.abs( this.v.x ) > 1.15 || Math.abs( this.v.y ) > 1.15 ) continue;
			const L = this.el( n ++ );
			const key = q.kind + ( q.done ? 'd' : '' ) + ( full ? 'f' : 'c' ) + ( q.hot ? 'h' : '' ) + q.title;
			if ( key !== L.key ) {

				L.key = key;
				L.e.dataset.k = q.done ? 'done' : q.kind;
				L.e.classList.toggle( 'full', full ); L.e.classList.toggle( 'hot', !! q.hot );
				L.ic.innerHTML = kindIcon( q.kind );
				L.b.textContent = q.title || t( KINDS[ q.kind ].name );
				L.w = 0;

			}

			if ( text || ! L.w ) {

				const kn = t( ( KINDS[ q.kind ] || KINDS.circuit ).name ).toUpperCase();
				L.sm.textContent = kn + ' | ' + fmtD( q.d ) + ( q.done ? ' | ✓' : '' );
				let act = '';
				if ( full ) {

					if ( q.sub ) act = q.sub + ( q.act ? ' | ' + q.act : '' );
					else if ( q.act ) act = t( q.act );
					else act = t( 'Sõida ringi, alusta: %k' ).replace( '%k', keyName ) + ( q.best ? ' | ' + t( 'Sinu parim' ) + ' ' + fmtT( q.best ) : '' );

				}

				if ( L.em.textContent !== act ) { L.em.textContent = act; L.w = 0; }
				if ( ! L.w ) { L.w = L.e.offsetWidth; L.h = L.e.offsetHeight; }

			}

			// screen position: bottom middle of the label on the pillar, moved up while it overlaps one placed before
			let x = ( this.v.x * 0.5 + 0.5 ) * W - L.w / 2, y = ( - this.v.y * 0.5 + 0.5 ) * H - L.h;
			x = Math.max( 6, Math.min( W - L.w - 6, x ) );
			for ( let k = 0; k < 4; k ++ ) {

				const o = placed.find( r => x < r.x + r.w && x + L.w > r.x && y < r.y + r.h && y + L.h > r.y );
				if ( ! o ) break;
				y = o.y - L.h - 4;

			}

			placed.push( { x, y, w: L.w, h: L.h } );
			L.e.style.transform = `translate(${x.toFixed( 0 )}px,${y.toFixed( 0 )}px)`;
			L.e.style.opacity = a.toFixed( 2 );
			if ( ! L.on ) { L.on = true; L.e.style.display = ''; }

		}

		for ( let i = n; i < this.pool.length; i ++ ) { const L = this.pool[ i ]; if ( L.on ) { L.on = false; L.e.style.display = 'none'; } }

	}

}
