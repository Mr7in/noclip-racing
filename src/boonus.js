// Boonusklass (Martin, 14 Dec 2026): how cleanly the player drives, in free roam and on Polt courier jobs (every timed run is
// neutral, main.js bkNeutral). Named after the bonus-malus class of
// Estonian car insurance: M3 (worst) .. B0 (start) .. B10 (best), and every class has a monthly insurance premium, so the
// number means something to a player who does not know the term. Doc: claude/boonusklass-skoop.md in the Project.
//
// Points: driving on the carriageway on the right side earns, a hit or the wrong side costs.
//   + PER_100 x streak multiplier for every 100 m on the road (over 20 km/h, not in a neutral area)
//   - a hit: base by what was hit x (dv / 10 m/s)^1.5, between 0.3 and 3 (dv from vehicle.impact = dv / 15)
//   - the wrong side or the pavement / lawn: a steady drain per metre (after a short grace)
// The class comes from the points per km over the last WINDOW km, so one evening does not make or break it. The clean
// streak (km without an incident) grows the multiplier and is its own leaderboard. Any incident ends the streak, also in a
// neutral area (drift, gymkhana, ski jump, the Harku stunt park), where no points move.

export const CLASSES = [ 'M3', 'M2', 'M1', 'B0', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10' ];
// monthly insurance premium per class, euros
export const PREMIUM = [ 95, 72, 54, 40, 34, 29, 25, 22, 19, 16, 13, 11, 9, 7 ];
// points per km at which each class starts (index 1.. of CLASSES; M3 is anything below the first)
const AT = [ - 15, - 8, - 2, 2, 3.5, 5, 6.5, 8, 9, 10, 11.5, 13, 14 ];
export const START = 3; // B0
const WINDOW = 50; // km in the rolling class
const MIN_KM = 5; // below this the class stays B0
export const WEEK_MIN_KM = 25; // the weekly board needs this much driving in the week
export const DIST_MIN_KM = 5; // a district's board needs this much in the district
const PER_100 = 0.5;
const MULT = [ [ 10000, 3 ], [ 5000, 2 ], [ 2000, 1.5 ], [ 0, 1 ] ]; // streak metres -> multiplier
const GRACE = 1.0; // seconds on the wrong side / off the road before it counts
const WRONG_PER_M = 0.05, OFF_PER_M = 0.025; // 100 m wrong = -5, 100 m on the pavement = -2.5

// what was hit (vehicle.hitKind) -> [ base, label ]
const HITS = {
	wall: [ 40, 'Maja' ], rail: [ 5, 'Piire' ], metal: [ 15, 'Post' ], glass: [ 15, 'Ootekoda' ], wood: [ 15, 'Pink' ], plastic: [ 15, 'Tahvel' ],
	tree: [ 25, 'Puu' ], car: [ 25, 'Pargitud auto' ], ground: [ 25, 'Katus' ], robot: [ 40, 'Teine auto' ],
};

export const classOf = rate => { let i = 0; while ( i < AT.length && rate >= AT[ i ] ) i ++; return i; };
export const titleOfClass = i => i === CLASSES.length - 1 ? 'Eeskujulik juht' : i === 0 ? 'Kaskofirma õudusunenägu' : '';
// the board value: points per km, shifted so it is always positive (worker: bk.w / bk.d boards take 1..1500)
export const boardV = rate => Math.max( 1, Math.min( 1500, Math.round( ( rate + 50 ) * 10 ) ) );
export const rateOfV = v => v / 10 - 50;
// ISO week: 2026-W51 -> '202651'
export function weekId( d = new Date() ) {

	const t = new Date( Date.UTC( d.getFullYear(), d.getMonth(), d.getDate() ) ), day = t.getUTCDay() || 7;
	t.setUTCDate( t.getUTCDate() + 4 - day );
	const y = t.getUTCFullYear(), w = Math.ceil( ( ( t - Date.UTC( y, 0, 1 ) ) / 864e5 + 1 ) / 7 );
	return y + String( w ).padStart( 2, '0' );

}

export class Boonus {

	// store: the game's localStorage wrapper; on: { hit( n, label ), cls( i, before ), streakEnd( km ) }
	constructor( store, on = {} ) {

		this.store = store; this.on = on;
		const s = store.get( 'bk', null ) || {};
		this.win = Array.isArray( s.win ) ? s.win.slice( - WINDOW ) : []; // net points of each finished km
		this.curM = s.cm || 0; this.curV = s.cv || 0; // the km being driven
		this.streak = s.st || 0; this.best = s.bs || 0; // metres
		this.wk = s.wk && s.wk.id === weekId() ? s.wk : { id: weekId(), m: 0, v: 0 };
		this.dist = s.ds || {}; // district index -> { m, v }
		this.cls = this.classNow();
		this.wrongT = 0; this.offT = 0; this.acc = 0; this.saveT = 0; this.clean = false; this.lastHit = 0;

	}

	save() { this.store.set( 'bk', { win: this.win, cm: Math.round( this.curM ), cv: + this.curV.toFixed( 2 ), st: Math.round( this.streak ), bs: Math.round( this.best ), wk: { id: this.wk.id, m: Math.round( this.wk.m ), v: + this.wk.v.toFixed( 2 ) }, ds: this.dist } ); }

	km() { return this.win.length + this.curM / 1000; }
	rate() { const k = this.km(); return k > 0 ? ( this.win.reduce( ( a, b ) => a + b, 0 ) + this.curV ) / k : 0; }
	classNow() { return this.km() < MIN_KM ? START : classOf( this.rate() ); }
	mult() { return ( MULT.find( ( [ m ] ) => this.streak >= m ) || [ 0, 1 ] )[ 1 ]; }
	premium() { return PREMIUM[ this.cls ]; }
	weekRate() { return this.wk.m > 0 ? this.wk.v / ( this.wk.m / 1000 ) : 0; }

	// points into the running km, the week and the district
	points( v, district ) {

		this.curV += v;
		if ( this.wk.id !== weekId() ) this.wk = { id: weekId(), m: 0, v: 0 };
		this.wk.v += v;
		if ( district >= 0 ) { const D = this.dist[ district ] || ( this.dist[ district ] = { m: 0, v: 0 } ); D.v = + ( D.v + v ).toFixed( 2 ); }

	}

	metres( m, district ) {

		this.curM += m; this.wk.m += m;
		if ( district >= 0 ) { const D = this.dist[ district ] || ( this.dist[ district ] = { m: 0, v: 0 } ); D.m = Math.round( D.m + m ); }
		while ( this.curM >= 1000 ) { this.curM -= 1000; this.win.push( + this.curV.toFixed( 2 ) ); this.curV = 0; if ( this.win.length > WINDOW ) this.win.shift(); }

	}

	breakStreak() { if ( this.streak >= 1000 && this.on.streakEnd ) this.on.streakEnd( this.streak / 1000 ); this.streak = 0; this.acc = 0; }

	// a hit (main.js, the rising edge of vehicle.impact). neutral: no points, but the streak ends
	hit( kind, impact, neutral, district ) {

		const now = performance.now();
		if ( now - this.lastHit < 400 ) return; // one crash, several contacts
		this.lastHit = now;
		const [ base, label ] = HITS[ kind ] || [ 15, 'Kokkupõrge' ];
		const dv = impact * 15, f = Math.max( 0.3, Math.min( 3, Math.pow( dv / 10, 1.5 ) ) );
		this.breakStreak();
		if ( neutral ) { this.save(); return; }
		const n = Math.round( base * f );
		this.points( - n, district );
		this.on.hit && this.on.hit( n, label );
		this.check();

	}

	// every frame. s: { dt, speed (m/s, signed), x, z, hx, hz (heading), ground (wheels down), lane: { on, wrong, off } | null,
	// neutral, race (a circuit or sprint: no lane rule), district }
	update( s ) {

		this.clean = false;
		if ( ! s.ground || s.dt <= 0 ) return;
		const sp = Math.abs( s.speed ), m = sp * s.dt;
		if ( sp < 1 || sp > 120 ) return;
		if ( s.neutral ) { this.wrongT = this.offT = 0; return; }
		const L = s.lane || { on: false, wrong: false, off: false };
		const wrong = ! s.race && L.wrong, off = L.off;
		this.wrongT = wrong ? this.wrongT + s.dt : 0;
		this.offT = off ? this.offT + s.dt : 0;
		this.metres( m, s.district );
		if ( this.wrongT > GRACE ) {

			if ( this.wrongT - s.dt <= GRACE ) { this.breakStreak(); this.on.hit && this.on.hit( 0, 'Vastassuund' ); }
			this.points( - WRONG_PER_M * m, s.district );

		} else if ( this.offT > GRACE ) {

			if ( this.offT - s.dt <= GRACE ) { this.breakStreak(); this.on.hit && this.on.hit( 0, 'Kõnnitee' ); }
			this.points( - OFF_PER_M * m, s.district );

		} else if ( L.on && sp > 5.5 && ! wrong && ! off ) {

			this.clean = true;
			this.streak += m; this.best = Math.max( this.best, this.streak );
			this.acc += m;
			while ( this.acc >= 100 ) { this.acc -= 100; this.points( PER_100 * this.mult(), s.district ); }

		}

		this.saveT += s.dt;
		if ( this.saveT > 5 ) { this.saveT = 0; this.save(); }
		this.check();

	}

	check() {

		const c = this.classNow();
		if ( c !== this.cls ) { const b = this.cls; this.cls = c; this.save(); this.on.cls && this.on.cls( c, b ); }

	}

	// the scores to send: { board, v } (main.js, with the other leaderboards)
	scores( districtName ) {

		const out = [];
		if ( this.best >= 100 ) out.push( { board: 'bk.seeria', v: Math.round( this.best / 10 ) / 100 } );
		if ( this.wk.m >= WEEK_MIN_KM * 1000 ) out.push( { board: 'bk.w.' + this.wk.id, v: boardV( this.weekRate() ) } );
		for ( const i in this.dist ) { const D = this.dist[ i ]; if ( D.m >= DIST_MIN_KM * 1000 && districtName( + i ) ) out.push( { board: 'bk.d.' + i, v: boardV( D.v / ( D.m / 1000 ) ) } ); }
		return out;

	}

}
