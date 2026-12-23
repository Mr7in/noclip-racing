// The navigator in the game (.claude/rules/nav.md; Martin, 19 Dec 2026). It follows one target at a time: the mission
// (Polt's food place or customer, an onboarding step, a street record's far end) or a place the player picked (the big map,
// "the nearest fuel station"). It asks src/nav-worker.js for a route by the real traffic rules, keeps track of where along it
// the car is, routes again when the car leaves it, and gives the maps the part of the line still to drive and the HUD the
// next turn. Nothing is drawn on the streets and nothing is said aloud (Martin's decisions).
import { t, getLang } from './i18n.js';

const OFF_D = 28, OFF_T = 1.6, BACK_T = 2.5, MIN_GAP = 1.2; // off the line by 28 m for 1.6 s (or driving against it 2.5 s): route again
const ARRIVE = 22;

export class Nav {

	constructor() {

		this.worker = null; this.ok = false; this.failed = false;
		this.wait = new Map(); this.nextId = 1;
		this.target = null; // { x, z, key, label, src }
		this.dest = null;   // the player's own pick
		this.R = null;      // { pts (x, z), cum, len, marks }
		this.i = 0; this.s = 0; // segment and metres along the route where the car is
		this.off = 0; this.back = 0; this.busy = false; this.last = - 9; this.ver = 0; this.now = 0;
		this.street = null; // a street record's own line instead of a route

	}

	start() {

		if ( this.worker || this.failed ) return;
		try {

			this.worker = new Worker( new URL( './nav-worker.js', import.meta.url ), { type: 'module' } );
			this.worker.onmessage = e => { const w = this.wait.get( e.data.id ); if ( w ) { this.wait.delete( e.data.id ); w( e.data ); } };
			this.worker.onerror = () => { this.failed = true; this.worker = null; for ( const w of this.wait.values() ) w( { err: 'worker' } ); this.wait.clear(); };
			this.ask( { op: 'init', url: new URL( './nav/graph.bin', location.href ).href } ).then( m => { this.ok = ! m.err; if ( m.err ) this.failed = true; } );

		} catch { this.failed = true; }

	}

	ask( msg ) {

		if ( ! this.worker ) return Promise.resolve( { err: 'no worker' } );
		return new Promise( res => { const id = this.nextId ++; this.wait.set( id, res ); this.worker.postMessage( { ...msg, id } ); } );

	}

	// a route's length in metres from the car to a point (null when there is none): Polt's time limit and pay
	async distance( from, to, ms = 2500 ) {

		this.start();
		const r = await Promise.race( [ this.ask( { op: 'route', from, to } ), new Promise( res => setTimeout( () => res( { err: 'slow' } ), ms ) ) ] );
		return r && r.r ? r.r.len : null;

	}

	// of these places ( [ { x, z } ] ), the one the car reaches soonest by road: { i, len } or null
	async nearest( from, list ) {

		this.start();
		const r = await this.ask( { op: 'nearest', from, to: list.map( ( q, i ) => ( { x: q.x, z: q.z, i } ) ) } );
		return r && r.r ? { i: r.r.i, len: r.r.r.len } : null;

	}

	// the nearest street to a point: { x, z, yaw } or null (the map's trips always land on a street, main.js teleport)
	async nearestStreet( x, z, ms = 4000 ) {

		this.start();
		const r = await Promise.race( [ this.ask( { op: 'street', x, z } ), new Promise( res => setTimeout( () => res( null ), ms ) ) ] );
		return r && r.r || null;

	}

	setDest( d ) { this.dest = d ? { ...d, key: 'd' + Math.round( d.x ) + ',' + Math.round( d.z ) } : null; }

	// every frame: the car ( pos, yaw, speed ), what the game wants to reach (the mission or null), the street record's line
	update( dt, car, mission, street ) {

		this.now += dt;
		let T = mission ? { ...mission, key: 'm' + Math.round( mission.x / 4 ) + ',' + Math.round( mission.z / 4 ), src: 'mission' } : this.dest ? { ...this.dest, src: 'dest' } : null;
		this.street = street || null;
		if ( street ) T = null; // a street record shows its own street
		if ( ! T ) { if ( this.target ) { this.target = null; this.R = null; this.ver ++; } return; }
		this.start();
		const hx = Math.sin( car.yaw ), hz = Math.cos( car.yaw );
		if ( ! this.target || this.target.key !== T.key ) { this.target = T; this.R = null; this.ver ++; this.plan( car, hx, hz ); return; }
		this.target = T;
		if ( ! this.R ) { if ( ! this.busy && this.now - this.last > 3 ) this.plan( car, hx, hz ); return; }
		this.follow( car, hx, hz, dt );
		if ( T.src === 'dest' && Math.hypot( T.x - car.x, T.z - car.z ) < ARRIVE && Math.abs( car.speed ) < 4 ) { this.arrived = T; this.dest = null; this.target = null; this.R = null; this.ver ++; }

	}

	plan( car, hx, hz ) {

		if ( this.busy || ! this.ok && this.failed ) return;
		this.busy = true; this.last = this.now;
		const T = this.target, from = { x: car.x, z: car.z, hx, hz };
		this.ask( { op: 'route', from, to: { x: T.x, z: T.z } } ).then( m => {

			this.busy = false;
			if ( this.target !== T && ( ! this.target || this.target.key !== T.key ) ) return;
			if ( ! m.r ) { this.R = null; return; }
			const P = m.r.pts, cum = new Float32Array( P.length / 2 );
			for ( let k = 1; k < cum.length; k ++ ) cum[ k ] = cum[ k - 1 ] + Math.hypot( P[ k * 2 ] - P[ k * 2 - 2 ], P[ k * 2 + 1 ] - P[ k * 2 - 1 ] );
			this.R = { pts: P, cum, len: m.r.len, marks: m.r.marks };
			this.i = 0; this.s = 0; this.off = 0; this.back = 0; this.ver ++;

		} );

	}

	// where along the route the car is; off it too long: route again from here
	follow( car, hx, hz, dt ) {

		const P = this.R.pts, n = P.length / 2;
		let best = Infinity, bi = this.i, bt = 0;
		for ( let k = Math.max( 0, this.i - 3 ); k < Math.min( n - 1, this.i + 60 ); k ++ ) {

			const ax = P[ k * 2 ], az = P[ k * 2 + 1 ], dx = P[ k * 2 + 2 ] - ax, dz = P[ k * 2 + 3 ] - az, L2 = dx * dx + dz * dz || 1e-9;
			const tt = Math.max( 0, Math.min( 1, ( ( car.x - ax ) * dx + ( car.z - az ) * dz ) / L2 ) );
			const d = Math.hypot( car.x - ax - dx * tt, car.z - az - dz * tt );
			if ( d < best - 0.01 ) { best = d; bi = k; bt = tt; }

		}

		if ( n < 2 ) return;
		const s = this.R.cum[ bi ] + ( this.R.cum[ bi + 1 ] - this.R.cum[ bi ] ) * bt;
		if ( s >= this.s - 30 ) { this.i = bi; this.s = Math.max( this.s, s ); }
		const dx = P[ bi * 2 + 2 ] - P[ bi * 2 ], dz = P[ bi * 2 + 3 ] - P[ bi * 2 + 1 ], L = Math.hypot( dx, dz ) || 1;
		const against = Math.abs( car.speed ) > 3 && ( dx * hx + dz * hz ) / L < - 0.5 && car.speed > 0;
		this.off = best > OFF_D ? this.off + dt : 0;
		this.back = against && best < OFF_D ? this.back + dt : 0;
		if ( ( this.off > OFF_T || this.back > BACK_T ) && ! this.busy && this.now - this.last > MIN_GAP ) { this.off = 0; this.back = 0; this.rerouted = ( this.rerouted || 0 ) + 1; this.plan( car, hx, hz ); }

	}

	// the line still to drive, in game metres [ x, z, ... ] (for the maps), from the car on
	ahead( car ) {

		if ( this.street ) return this.street;
		if ( ! this.R ) return null;
		const P = this.R.pts, out = [ car.x, car.z ];
		for ( let k = ( this.i + 1 ) * 2; k < P.length; k ++ ) out.push( P[ k ] );
		return out.length >= 4 ? out : null;

	}

	// the next thing to do: { type, name, d (metres to it), left (metres to the goal), exit }
	next() {

		if ( ! this.R ) return null;
		const left = Math.max( 0, this.R.len - this.s );
		for ( const m of this.R.marks ) if ( m.at > this.s + 2 || m.type === 'arrive' ) return { ...m, d: Math.max( 0, m.at - this.s ), left };
		return null;

	}

}

// what the turn card says
export function navText( m ) {

	const en = getLang() === 'en';
	switch ( m.type ) {

		case 'left': return t( 'Pööra vasakule' );
		case 'right': return t( 'Pööra paremale' );
		case 'slight_left': return t( 'Hoia vasakule' );
		case 'slight_right': return t( 'Hoia paremale' );
		case 'sharp_left': return t( 'Järsult vasakule' );
		case 'sharp_right': return t( 'Järsult paremale' );
		case 'straight': return t( 'Otse edasi' );
		case 'uturn': return t( 'Keera ümber' );
		case 'roundabout': return en ? `Roundabout, exit ${m.exit}` : `Ringristmikult ${m.exit}. väljasõit`;
		case 'arrive': return t( 'Sihtkoht' );

	}

	return '';

}

// an arrow for the turn card (24 x 24 SVG path)
export function navIcon( type ) {

	const P = {
		left: 'M15 21v-7a4 4 0 0 0-4-4H5M9 6 5 10l4 4',
		right: 'M9 21v-7a4 4 0 0 1 4-4h6M15 6l4 4-4 4',
		slight_left: 'M15 21v-6L8 8M8 13V8h5',
		slight_right: 'M9 21v-6l7-7M16 13V8h-5',
		sharp_left: 'M16 21V8L7 17M7 12v5h5',
		sharp_right: 'M8 21V8l9 9M17 12v5h-5',
		straight: 'M12 21V4M7 9l5-5 5 5',
		uturn: 'M8 21V9a4 4 0 0 1 8 0v4M12 10l4 4 4-4',
		roundabout: 'M12 21v-5M12 10a3 3 0 1 0 0 .01M14.5 8.5 18 5M14 5h4v4',
		arrive: 'M6 21V4M6 4h11l-2.5 3.5L17 11H6',
	};
	return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${P[ type ] || P.straight}"/></svg>`;

}

export const fmtNavD = d => d < 1000 ? ( d < 100 ? Math.round( d / 5 ) * 5 : Math.round( d / 10 ) * 10 ) + ' m' : ( d / 1000 ).toFixed( 1 ).replace( '.', getLang() === 'en' ? '.' : ',' ) + ' km';
