// Boonusklass (Martin, 14 Dec 2026): how cleanly the player drives, in free roam and on Polt courier jobs (every timed run is
// neutral, main.js bkNeutral). Named after the bonus-malus class of
// Estonian car insurance: M3 (worst) .. B0 (start) .. B10 (best), and every class has a monthly insurance premium, so the
// number means something to a player who does not know the term. Doc: claude/boonusklass-skoop.md in the Project.
//
// Points: driving on the carriageway on the right side earns, a hit or the wrong side costs.
//   + PER_100 x streak multiplier for every 100 m on the road (over 20 km/h, not in a neutral area)
//   - a hit: base by what was hit x (dv / 10 m/s)^1.5, between 0.3 and 3 (dv from vehicle.impact = dv / 15)
//   - the wrong side or the pavement / lawn: a steady drain per metre (after a short grace)
// The class comes from one scale, `level` 0..100, that the player sees filling and emptying while driving (Martin, 25 Dec
// 2026: he wanted to feel how well or badly it goes, and M3 came far too easily from a few crashes in the first 5 km). A
// cost of n points takes a share of what is there (exp( -n / LOSS )), so the last class takes real wrecking to reach, and
// clean metres fill it (twice as fast below B0). The points per km live on in the week's and the districts' boards. The clean
// streak (km without an incident) grows the multiplier and is its own leaderboard. Any incident ends the streak, also in a
// neutral area (drift, gymkhana, ski jump, the Harku stunt park), where no points move.

export const CLASSES = [ 'M3', 'M2', 'M1', 'B0', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10' ];
// monthly insurance premium per class, euros
export const PREMIUM = [ 95, 72, 54, 40, 34, 29, 25, 22, 19, 16, 13, 11, 9, 7 ];
// the scale (0..100) at which each class starts (index 1.. of CLASSES; M3 is anything below the first)
const BAND = [ 4, 10, 18, 28, 36, 44, 52, 60, 68, 76, 84, 90, 96 ];
const START_LEVEL = 25; // a new driver: B0, a quarter full
const LOSS = 250; // points that take the scale down to 1/e
const FILL_100 = 0.1; // 100 clean metres, x the streak multiplier: B0 to B10 in about 30 km
// the premium moves with the scale, not in class steps, so every offence costs something one can read (Martin, 26 Dec 2026): a class's PREMIUM in the middle of its band
const MID = CLASSES.map( ( _, i ) => ( ( BAND[ i - 1 ] ?? 0 ) + ( BAND[ i ] ?? 100 ) ) / 2 );
export function premiumAt( v ) { if ( v <= MID[ 0 ] ) return PREMIUM[ 0 ]; for ( let i = 1; i < MID.length; i ++ ) if ( v < MID[ i ] ) return PREMIUM[ i - 1 ] + ( PREMIUM[ i ] - PREMIUM[ i - 1 ] ) * ( v - MID[ i - 1 ] ) / ( MID[ i ] - MID[ i - 1 ] ); return PREMIUM[ PREMIUM.length - 1 ]; }
// where the needle stands on the drawn scale (0..1): a third each for red (the M classes), amber (B0..B2) and green (B3 and better); a new driver is in the amber, near the middle
export const RED_TO = BAND[ 2 ], AMBER_TO = BAND[ 5 ];
export const needleAt = v => v < RED_TO ? v / RED_TO / 3 : v < AMBER_TO ? ( 1 + ( v - RED_TO ) / ( AMBER_TO - RED_TO ) ) / 3 : ( 2 + ( v - AMBER_TO ) / ( 100 - AMBER_TO ) ) / 3;
const EDGE = 0.7; // a class is lost only this far below its start (no flicker on a border)
// the boards: points per km at which each class starts
const AT = [ - 45, - 25, - 10, 2, 3.5, 5, 6.5, 8, 9, 10, 11.5, 13, 14 ];
export const START = 3; // B0
export const WEEK_MIN_KM = 25; // the weekly board needs this much driving in the week
export const DIST_MIN_KM = 5; // a district's board needs this much in the district
const PER_100 = 0.5;
const MULT = [ [ 10000, 3 ], [ 5000, 2 ], [ 2000, 1.5 ], [ 0, 1 ] ]; // streak metres -> multiplier
const GRACE = 1.0; // seconds on the wrong side / off the road before it counts
// speeding (Martin, 26 Dec 2026: obeying the signs makes the insurance cheaper, breaking them dearer): km/h over the limit -> points a metre. 1 km at 30 over costs about half a red light, 1 km flat out about one
const SPEED_PER_M = [ [ 60, 0.045 ], [ 40, 0.032 ], [ 20, 0.02 ], [ 0, 0.01 ] ];
export const speedCost = over => over > 0 ? SPEED_PER_M.find( ( [ v ] ) => over > v )[ 1 ] : 0;
const OBEY = 1.5; // clean metres within a limit the game knows fill the scale this much faster
const FAST = 20; // this far over (km/h) and the clean streak is over
const WRONG_PER_M = 0.05, OFF_PER_M = 0.025; // 100 m wrong = -5, 100 m on the pavement = -2.5

// what was hit (vehicle.hitKind) -> [ base, label ]
const HITS = {
	wall: [ 40, 'Maja' ], rail: [ 5, 'Piire' ], metal: [ 15, 'Post' ], glass: [ 15, 'Ootekoda' ], wood: [ 15, 'Pink' ], plastic: [ 15, 'Tahvel' ],
	tree: [ 25, 'Puu' ], car: [ 25, 'Pargitud auto' ], ground: [ 25, 'Katus' ], robot: [ 40, 'Teine auto' ],
};

const OFFENCES = { red: [ 40, 'Punane tuli' ], ban: [ 30, 'Keelumärk' ] };

export const classOf = rate => { let i = 0; while ( i < AT.length && rate >= AT[ i ] ) i ++; return i; };
export const classAt = ( v, now = - 1 ) => { let i = 0; while ( i < BAND.length && v >= BAND[ i ] ) i ++; return i === now - 1 && v > BAND[ i ] - EDGE ? now : i; };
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

	// store: the game's localStorage wrapper; on: { hit( label, was = the scale before ), cls( i, before ), streakEnd( km ) }
	constructor( store, on = {} ) {

		this.store = store; this.on = on;
		const s = store.get( 'bk', null ) || {};
		this.odo = s.km || 0; // km counted
		this.level = typeof s.q === 'number' ? Math.max( 0, Math.min( 100, s.q ) ) : START_LEVEL;
		if ( typeof s.q !== 'number' && Array.isArray( s.win ) ) { // saved before 25 Dec 2026: the middle of the class its last 50 km give

			this.odo = s.win.length + ( s.cm || 0 ) / 1000;
			if ( this.odo >= 5 ) { const i = classOf( ( s.win.reduce( ( a, b ) => a + b, 0 ) + ( s.cv || 0 ) ) / this.odo ); this.level = ( ( BAND[ i - 1 ] || 0 ) + ( BAND[ i ] || 100 ) ) / 2; }

		}
		this.streak = s.st || 0; this.best = s.bs || 0; // metres
		this.wk = s.wk && s.wk.id === weekId() ? s.wk : { id: weekId(), m: 0, v: 0 };
		this.dist = s.ds || {}; // district index -> { m, v }
		this.cls = classAt( this.level );
		this.wrongT = 0; this.offT = 0; this.acc = 0; this.saveT = 0; this.clean = false; this.drain = false; this.lastHit = 0; this.fast = - 1; this.fastT = 0; // fast: the scale when a stretch of speeding began (-1 none); drain: the wrong side or the pavement is costing right now

	}

	save() { this.store.set( 'bk', { km: + this.odo.toFixed( 2 ), q: + this.level.toFixed( 2 ), st: Math.round( this.streak ), bs: Math.round( this.best ), wk: { id: this.wk.id, m: Math.round( this.wk.m ), v: + this.wk.v.toFixed( 2 ) }, ds: this.dist } ); }

	km() { return this.odo; }
	mult() { return ( MULT.find( ( [ m ] ) => this.streak >= m ) || [ 0, 1 ] )[ 1 ]; }
	premium() { return premiumAt( this.level ); }
	weekRate() { return this.wk.m > 0 ? this.wk.v / ( this.wk.m / 1000 ) : 0; }

	// points into the scale, the week and the district
	points( v, district ) {

		if ( v < 0 ) this.level *= Math.exp( v / LOSS );
		if ( this.wk.id !== weekId() ) this.wk = { id: weekId(), m: 0, v: 0 };
		this.wk.v += v;
		if ( district >= 0 ) { const D = this.dist[ district ] || ( this.dist[ district ] = { m: 0, v: 0 } ); D.v = + ( D.v + v ).toFixed( 2 ); }

	}

	metres( m, district ) {

		this.odo += m / 1000; this.wk.m += m;
		if ( district >= 0 ) { const D = this.dist[ district ] || ( this.dist[ district ] = { m: 0, v: 0 } ); D.m = Math.round( D.m + m ); }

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
		this.cost( Math.round( base * f ), label, district );

	}

	cost( n, label, district ) { const was = this.level; this.points( - n, district ); this.on.hit && this.on.hit( label, was ); this.check(); }

	// a red light, a sign that forbids the way (src/road-rules.js): 'red' | 'ban'. -> the premium before and after, null on neutral ground
	offence( kind, neutral, district ) {

		if ( neutral ) return null;
		const [ n, label ] = OFFENCES[ kind ], a = this.premium();
		this.breakStreak(); this.cost( n, label, district ); this.save();
		return [ a, this.premium() ];

	}

	// every frame. s: { dt, speed (m/s, signed), x, z, hx, hz (heading), ground (wheels down), lane: { on, wrong, off } | null,
	// neutral, race (a circuit or sprint: no lane rule), district, limit (km/h, 0 = none known), over (km/h past the limit and its margin: src/speed-limits.js) }
	update( s ) {

		this.clean = false; this.drain = false; this.speeding = false;
		if ( ! s.ground || s.dt <= 0 ) return;
		const sp = Math.abs( s.speed ), m = sp * s.dt;
		if ( sp < 1 || sp > 120 ) return;
		if ( s.neutral ) { this.wrongT = this.offT = 0; return; }
		const L = s.lane || { on: false, wrong: false, off: false };
		const wrong = ! s.race && L.wrong, off = L.off;
		this.wrongT = wrong ? this.wrongT + s.dt : 0;
		this.offT = off ? this.offT + s.dt : 0;
		this.metres( m, s.district );
		// a stretch of speeding shows its price as one line when it ends
		const over = L.on ? s.over || 0 : 0;
		if ( over > 0 ) { if ( this.fast < 0 ) this.fast = this.level; this.fastT = 0; if ( over > FAST && this.streak ) this.breakStreak(); }
		else if ( this.fast >= 0 && ( this.fastT += s.dt ) > 1.5 ) { const was = this.fast; this.fast = - 1; if ( premiumAt( this.level ) - premiumAt( was ) >= 0.1 ) this.on.hit && this.on.hit( 'Kiiruse ületamine', was ); }
		if ( this.wrongT > GRACE ) {

			if ( this.wrongT - s.dt <= GRACE ) { this.breakStreak(); this.on.hit && this.on.hit( 'Vastassuund', this.level ); }
			this.drain = true;
			this.points( - WRONG_PER_M * m, s.district );

		} else if ( this.offT > GRACE ) {

			if ( this.offT - s.dt <= GRACE ) { this.breakStreak(); this.on.hit && this.on.hit( 'Kõnnitee', this.level ); }
			this.drain = true;
			this.points( - OFF_PER_M * m, s.district );

		} else if ( over > 0 ) {

			this.drain = this.speeding = true;
			this.points( - speedCost( over ) * m, s.district );

		} else if ( L.on && sp > ( s.limit && s.limit <= 30 ? 2.5 : 5.5 ) && ! wrong && ! off ) {

			this.clean = true;
			this.streak += m; this.best = Math.max( this.best, this.streak );
			this.acc += m;
			while ( this.acc >= 100 ) { this.acc -= 100; this.points( PER_100 * this.mult(), s.district ); this.level = Math.min( 100, this.level + FILL_100 * ( s.limit ? OBEY : 1 ) * this.mult() * ( this.level < BAND[ START - 1 ] ? 2 : 1 ) ); }

		}

		this.saveT += s.dt;
		if ( this.saveT > 5 ) { this.saveT = 0; this.save(); }
		this.check();

	}

	check() {

		const c = classAt( this.level, this.cls );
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
