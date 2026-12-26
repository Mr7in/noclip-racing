// The lights and the signs mean something (Martin, 26 Dec 2026): a red light or a no entry sign driven past puts the insurance up, and the lights have achievements of their own.
// No scene, no page in here. Data: public/signals/gates.json (scripts/signals/gates.py, a gate on the stop line of every approach of the photo-built junctions) and the
// `ban` rows of public/roadbans.json (scripts/street/build-bans.py). A gate is a line over the lanes; the middle of the car crossing it in the gate's direction counts.
// main.js hands in the car (`update`) and hears `on.light( 'red' | 'amber' | 'green', waited )` and `on.ban( kind )`. Test: scripts/road-rules-test.mjs.
import { CYCLE } from './signals-rules.js';

export const RED = 0, AMBER = 1, GREEN = 2;
const CELL = 100, RAD = Math.PI / 180;
const WAIT = 1.5; // stood this long before the red (s): "waited nicely"
const AHEAD = 45; // and not further than this from the line
const PLAIN = 26; // the map's own poles have a clock of their own (roads.js colorSignals)

// a light at `ms`, as the shader of signals.js draws it: g = [ start, end ] of its green in parts of the cycle. Its blinking last green is still green, red with amber still red
export function lightAt( g, ms ) {

	const c = ms / 1000 / CYCLE % 1, s = ( ( c - g[ 0 ] ) % 1 + 1 ) % 1 * CYCLE, len = ( g[ 1 ] - g[ 0 ] ) * CYCLE;
	return s < len - 3 ? GREEN : s < len ? AMBER : RED;

}
// the same for a plain pole of the map: t = roads.t, yaw = the pole's
export function plainAt( yaw, t ) { const a = ( yaw % Math.PI + Math.PI ) % Math.PI, s = ( t + ( a < Math.PI / 4 || a > Math.PI * 0.75 ? 0 : 13 ) ) % PLAIN; return s < 10 ? GREEN : s < 13 ? AMBER : RED; }

const cross = ( q, x0, z0, x1, z1 ) => { // does the way (x0, z0) -> (x1, z1) cross the gate's line

	const ux = q[ 2 ] - q[ 0 ], uz = q[ 3 ] - q[ 1 ], a = ( x0 - q[ 0 ] ) * uz - ( z0 - q[ 1 ] ) * ux, b = ( x1 - q[ 0 ] ) * uz - ( z1 - q[ 1 ] ) * ux;
	if ( a === b || a < 0 === b < 0 ) return false;
	const t = a / ( a - b ), k = ( ( x0 + ( x1 - x0 ) * t - q[ 0 ] ) * ux + ( z0 + ( z1 - z0 ) * t - q[ 1 ] ) * uz ) / ( ux * ux + uz * uz );
	return k >= 0 && k <= 1;

};

export class RoadRules {

	constructor( on = {} ) { this.on = on; this.lights = new Map(); this.bans = new Map(); this.p = null; this.wait = 0; this.waitAt = - 99; this.t = 0; this.open = null; this.quiet = - 99; this.last = new Map(); }

	grid( rows ) { const G = new Map(); for ( const q of rows ) { const k = Math.floor( ( q[ 0 ] + q[ 2 ] ) / 2 / CELL ) + '_' + Math.floor( ( q[ 1 ] + q[ 3 ] ) / 2 / CELL ), h = q[ 4 ] * RAD; const o = { q, dx: Math.sin( h ), dz: - Math.cos( h ) }; G.has( k ) ? G.get( k ).push( o ) : G.set( k, [ o ] ); } return G; }
	setLights( rows ) { this.lights = this.grid( rows ); }
	setBans( rows ) { this.bans = this.grid( rows ); }
	near( G, x, z ) { const I = Math.floor( x / CELL ), J = Math.floor( z / CELL ), out = []; for ( let i = I - 1; i <= I + 1; i ++ ) for ( let j = J - 1; j <= J + 1; j ++ ) { const c = G.get( i + '_' + j ); if ( c ) out.push( ...c ); } return out; }
	reset() { this.p = null; this.open = null; this.wait = 0; this.waitAt = - 99; }

	// s: { dt, x, z, vx, vz, now (ms, Date.now()), off (a race, a menu: nothing counts), poles: [ { x, z, yaw } ] the map's plain lights near the car, clock: their roads.t, pass( kind ): may this car pass such a sign }
	update( s ) {

		this.t += s.dt;
		const p = this.p, sp = Math.hypot( s.vx, s.vz ); this.p = { x: s.x, z: s.z };
		if ( s.off || ! p || Math.hypot( s.x - p.x, s.z - p.z ) > 12 ) { this.open = null; this.wait = 0; return; } // (put somewhere else)
		if ( ! this.L || this.t > this.lt ) { this.lt = this.t + 0.5; this.L = this.near( this.lights, s.x, s.z ); this.B = this.near( this.bans, s.x, s.z ); }
		if ( sp < 0.6 ) this.stand( s );
		else { if ( this.wait >= WAIT ) this.waitAt = this.t; this.wait = 0; }
		if ( sp > 0.3 ) {

			for ( const g of this.L ) if ( g.dx * s.vx + g.dz * s.vz > 0.5 * sp && cross( g.q, p.x, p.z, s.x, s.z ) ) this.pass( s, { o: lightAt( g.q[ 5 ], s.now ), l: g.q[ 6 ] ? lightAt( g.q[ 6 ], s.now ) : - 1, r: g.q[ 7 ] ? lightAt( g.q[ 7 ], s.now ) : - 1 } );
			for ( const q of s.poles || [] ) { // a plain pole stands on the right of its lanes: the line runs from it to the left

				const fx = - Math.sin( q.yaw ), fz = - Math.cos( q.yaw ); // the way its drivers go
				if ( ! ( fx * s.vx + fz * s.vz > 0.8 * sp ) ) continue;
				if ( cross( [ q.x, q.z, q.x + fz * 9, q.z - fx * 9 ], p.x, p.z, s.x, s.z ) ) this.pass( s, { o: plainAt( q.yaw, s.clock ), l: - 1, r: - 1 } );

			}
			for ( const g of this.B ) if ( g.dx * s.vx + g.dz * s.vz > 0.5 * sp && cross( g.q, p.x, p.z, s.x, s.z ) ) {

				if ( this.t - ( this.last.get( g ) ?? - 99 ) < 20 ) continue;
				this.last.set( g, this.t );
				if ( ! s.pass || ! s.pass( g.q[ 5 ] ) ) this.on.ban && this.on.ban( g.q[ 5 ] );

			}

		}
		if ( this.open ) this.judge( s, sp );

	}

	// standing before a red
	stand( s ) {

		const red = this.L.some( g => { const mx = ( g.q[ 0 ] + g.q[ 2 ] ) / 2 - s.x, mz = ( g.q[ 1 ] + g.q[ 3 ] ) / 2 - s.z, a = mx * g.dx + mz * g.dz, w = Math.hypot( g.q[ 2 ] - g.q[ 0 ], g.q[ 3 ] - g.q[ 1 ] ) / 2; return a > - 1 && a < AHEAD && Math.abs( mx * - g.dz + mz * g.dx ) < w + 1 && lightAt( g.q[ 5 ], s.now ) === RED; } )
			|| ( s.poles || [] ).some( q => { const fx = - Math.sin( q.yaw ), fz = - Math.cos( q.yaw ), a = ( q.x - s.x ) * fx + ( q.z - s.z ) * fz, r = ( q.x - s.x ) * - fz + ( q.z - s.z ) * fx; return a > - 1 && a < 25 && r > 0 && r < 9 && plainAt( q.yaw, s.clock ) === RED; } );
		if ( red ) this.wait += s.dt;

	}

	// over the line: what the lights showed is kept until it is clear which one was the car's
	pass( s, c ) {

		if ( this.t < this.quiet ) return; // (a second pole of the same junction)
		if ( this.open ) { for ( const k of [ 'o', 'l', 'r' ] ) this.open[ k ] = Math.max( this.open[ k ], c[ k ] ); return; } // two lines of one approach: the kinder light
		this.open = { ...c, x: s.x, z: s.z, a: Math.atan2( s.vx, s.vz ), t: this.t, waited: this.t - this.waitAt < 25 };

	}

	judge( s, sp ) {

		const o = this.open, far = Math.hypot( s.x - o.x, s.z - o.z ), same = ( o.l < 0 || o.l === o.o ) && ( o.r < 0 || o.r === o.o );
		if ( this.t - o.t > 40 ) { this.open = null; return; } // (stopped just over the line and stayed)
		let turn = sp > 1 ? Math.atan2( s.vx, s.vz ) - o.a : 0; turn = Math.atan2( Math.sin( turn ), Math.cos( turn ) ); // left is positive
		if ( ! ( same ? far > 6 : far > 38 || far > 8 && Math.abs( turn ) > 0.9 ) ) return;
		const c = same ? o.o : turn > 0.9 && o.l >= 0 ? o.l : turn < - 0.9 && o.r >= 0 ? Math.max( o.o, o.r ) : o.o;
		this.open = null; this.quiet = this.t + 3; this.wait = 0; const waited = o.waited; if ( waited ) this.waitAt = - 99;
		this.on.light && this.on.light( [ 'red', 'amber', 'green' ][ c ], waited );

	}

}
