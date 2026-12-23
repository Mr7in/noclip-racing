import { MW, MH } from './dirt.js';

// Mündipesu, the coin wash (Martin, 23 Dec 2026: "the self-service wash is a good mechanic, but going there is unpleasant, not a
// cool minigame"; .claude/rules/carwash.md). The self-service wash as a game with a score, as a real coin wash runs:
//   - a coin buys TIME seconds; the clock is the pressure, not the hunt for the last speck;
//   - three programs on the lance. Vaht (foam) soaks the dirt, Survepesu (the pressure wash) takes it off: fast where the foam
//     has been, slowly where it has not; Läige (wax) is the last pass over what is clean;
//   - the car is seven panels. A panel 94 % clean is done at once (a chime), nobody chases pixels. The wheels come off slowly;
//   - a streak: while the jet does useful work the multiplier climbs (x3 at most), half a second of spraying nothing drops it;
//   - a medal at the end (bronze, silver, gold, as the achievements have them).
// This file is the rules only (no three.js, no DOM: scripts/wash-test.mjs plays it); wash.js aims, draws and sounds it.

export const TIME = 60; // seconds a coin buys
export const PROGS = [ 'Vaht', 'Survepesu', 'Läige' ];
export const PANELS = [ 'Kapott', 'Katus', 'Tagaosa', 'Vasak külg', 'Parem külg', 'Esirattad', 'Tagarattad' ];
export const MEDAL = [ 700, 1100, 1450 ]; // points for bronze, silver, gold (scripts/wash-test.mjs: a rinse alone stays under silver, gold needs all three programs in time)
export const MEDAL_NAME = [ '', 'PRONKS', 'HÕBE', 'KULD' ];
export const BOARD = 'wash.mynt';
const PTS = [ 150, 600, 200 ]; // what a whole car's foam, rinse and wax are worth before the multiplier
const RATE = [ 4.2, 2.5, 3.4 ]; // how fast each program works at the middle of the jet, 1 / s
const DRYPTS = 0.35; // ... and this much of its points
const DRY = 0.28; // the pressure wash on dirt that was never foamed: this much of its speed
const WHEEL = 0.5; // wheels and arches: this much of any program's speed
const DONE = 0.06; // a panel with less than this left is clean
const STEP = 1.2, TOP = 8; // the multiplier: + 0.25 every STEP seconds of unbroken work, TOP steps (x3)
const PANEL = 25; // points for a panel come clean, times the multiplier
const MISS = 0.5; // seconds of spraying nothing that end a streak
const SEC = 10; // points a second left on the clock, once the car is clean
export const RADIUS = 0.62; // the jet's footprint on the car, metres

export class CoinWash {

	// dirt: the Dirt of the driven car (its mask, foam and wax layers, its box)
	constructor( dirt ) {

		this.d = dirt;
		const B = dirt.U.uDirtBox.value, C = dirt.U.uDirtCab.value, ax = [ C.z, C.w ].map( z => Math.max( 0.12, Math.min( 0.88, ( z - B.x ) * B.y ) ) ); // the axles along the mask
		this.pan = new Uint8Array( MW * MH ); this.n = PANELS.map( () => 0 );
		for ( let v = 0; v < MH; v ++ ) for ( let u = 0; u < MW; u ++ ) {

			const a = ( u + 0.5 ) / MW, c = ( v + 0.5 ) / MH, s = Math.abs( c - 0.5 ) * 2; // s: 0 the roof's middle .. 1 the sill
			const p = s > 0.72 && Math.abs( a - ax[ 0 ] ) < 0.11 ? 5 : s > 0.72 && Math.abs( a - ax[ 1 ] ) < 0.11 ? 6 : s >= 0.5 ? ( c > 0.5 ? 3 : 4 ) : a > 0.66 ? 0 : a < 0.33 ? 2 : 1; // (+x is the car's left)
			this.pan[ v * MW + u ] = p; this.n[ p ] ++;

		}

		dirt.mask.fill( 255 ); dirt.foam.fill( 0 ); dirt.wax.fill( 0 ); dirt.fx = true; dirt.up(); dirt.push();
		this.time = TIME; this.prog = 0; this.score = 0; this.streak = 0; this.miss = 0; this.mult = 1; this.top = 1;
		this.ok = PANELS.map( () => false ); this.left = PANELS.map( () => 1 ); this.clean = 0; this.waxed = 0; this.soak = 0;
		this.working = false; this.over = false; this.bonus = 0;

	}

	setProg( i ) { if ( i !== this.prog && i >= 0 && i < 3 ) { this.prog = i; return true; } return false; }

	// one frame: `hit` where the jet lands on the car (its own frame) or null. Returns the panels that came clean just now
	step( dt, hit ) {

		if ( this.over ) return [];
		const D = this.d, M = D.mask, F = D.foam, W = D.wax, P = this.prog, N = M.length * 255, out = [];
		this.time = Math.max( 0, this.time - dt );
		let work = 0, did = false;
		if ( hit ) D.cells( hit, RADIUS, ( i, w ) => {

			const k = 255 * dt * RATE[ P ] * w * ( this.pan[ i ] > 4 ? WHEEL : 1 );
			if ( P === 0 ) { if ( M[ i ] > 12 && F[ i ] < 255 ) { const n = Math.min( 255, F[ i ] + k ); work += n - F[ i ]; F[ i ] = n; } }
			else if ( P === 1 ) { if ( M[ i ] > 0 ) { const f = F[ i ] / 255, n = Math.max( 0, M[ i ] - k * ( DRY + ( 1 - DRY ) * f ) ); work += ( M[ i ] - n ) * ( DRYPTS + ( 1 - DRYPTS ) * f ); did = true; M[ i ] = n; } }
			else if ( M[ i ] <= 12 && W[ i ] < 255 ) { const n = Math.min( 255, W[ i ] + k ); work += n - W[ i ]; W[ i ] = n; }

		} );
		// the streak: work keeps it, a little while of nothing ends it
		this.working = work > 0;
		if ( work > 0 ) { this.streak += dt; this.miss = 0; } else if ( ( this.miss += dt ) > MISS ) this.streak = 0;
		this.mult = 1 + 0.25 * Math.min( TOP, Math.floor( this.streak / STEP ) ); if ( this.mult > this.top ) this.top = this.mult;
		this.score += work / N * PTS[ P ] * this.mult;
		// the panels: what is left of each; one nearly clean is clean
		const sum = PANELS.map( () => 0 ); let cl = 0, wx = 0, sk = 0;
		for ( let i = 0; i < M.length; i ++ ) { sum[ this.pan[ i ] ] += M[ i ]; wx += W[ i ]; sk += F[ i ]; }
		for ( let p = 0; p < PANELS.length; p ++ ) {

			this.left[ p ] = sum[ p ] / ( this.n[ p ] * 255 );
			if ( ! this.ok[ p ] && this.left[ p ] <= DONE ) { this.ok[ p ] = true; this.left[ p ] = 0; for ( let i = 0; i < M.length; i ++ ) if ( this.pan[ i ] === p ) M[ i ] = 0; out.push( p ); sum[ p ] = 0; this.score += PANEL * this.mult; }
			cl += sum[ p ];

		}

		this.clean = 1 - cl / N; this.waxed = wx / N; this.soak = sk / N;
		if ( work > 0 || did || out.length ) D.up();
		if ( this.time <= 0 || ( this.allClean && this.waxed >= 0.97 ) ) this.end();
		return out;

	}

	get allClean() { return this.ok.every( Boolean ); }
	// what the lance should do next (the HUD's nudge): 0 foam, 1 rinse, 2 wax
	get next() { return this.allClean ? 2 : this.soak < 0.55 * ( 1 - this.clean ) + 0.02 && this.clean < 0.5 ? 0 : 1; }

	// the wash is over (the clock, everything done, or the player leaves): the seconds left count once the car is clean
	end() {

		if ( this.over ) return this.result();
		this.over = true;
		this.bonus = this.allClean ? Math.round( this.time * SEC ) : 0;
		return this.result();

	}

	result() {

		const score = Math.round( this.score + this.bonus );
		return { score, medal: MEDAL.filter( m => score >= m ).length, clean: this.clean, waxed: this.waxed, bonus: this.bonus, top: this.top, time: this.time, full: this.clean >= 0.9 };

	}

}
