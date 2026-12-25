// Experience points (XP): one ledger for everything you do while driving. Every mode reports events with
// xp.award( kind, n ) and this file decides what they are worth, so a new mode only has to send its events.
// Levels 1..50 on a curve that gets steeper: about 30 hours of normal play to reach 30 (since 15 Dec 2026) and some 70 to
// reach 50 (the cap went from 30 to 50 on 19 Dec 2026 for the tuning parts, src/tuning.js: the curve to 30 is the same, it only goes on). Cars open on levels
// (src/badges.js XP_UNLOCKS), and so do titles. The total is kept in the browser and, for a signed-in player, on
// the server (POST /api/xp adds what this device earned since the last sync, so two devices add up).

export const MAX_LEVEL = 50;
const CURVE_LEVEL = 30; // the level the curve is fixed at (TOP), also the old cap
// 15 Dec 2026 (Martin: the cars opened too fast and a level meant nothing): three times the XP to the top and a steeper
// curve. Level 2 takes about ten minutes of driving instead of three, level 5 an evening, level 30 some thirty hours.
const TOP = 90000; // XP for level 30 (was 30 000)
const EXP = 1.7; // was 1.6
const K = TOP / Math.pow( CURVE_LEVEL - 1, EXP );
// the curve before 15 Dec 2026: what a player had reached then (main.js keeps the cars they had opened)
export const levelOfV1 = total => { const K1 = 30000 / Math.pow( CURVE_LEVEL - 1, 1.6 ); let L = 1; while ( L < CURVE_LEVEL && total >= Math.round( K1 * Math.pow( L, 1.6 ) ) ) L ++; return L; };

// total XP needed to reach a level (level 1 = 0)
export const xpFor = L => L <= 1 ? 0 : Math.round( K * Math.pow( Math.min( L, MAX_LEVEL ) - 1, EXP ) );
export const levelOf = total => { let L = 1; while ( L < MAX_LEVEL && total >= xpFor( L + 1 ) ) L ++; return L; };
// 0..1 of the way from this level to the next
export const levelFrac = total => { const L = levelOf( total ); if ( L >= MAX_LEVEL ) return 1; const a = xpFor( L ), b = xpFor( L + 1 ); return ( total - a ) / ( b - a ); };

// What things are worth. `cap` kinds come in continuously (driving, drifting, jumping) and share a per-minute limit,
// so leaving a car on a roundabout does not farm levels; races, records and finds are not capped.
export const XP = {
	km: 10, // per kilometre driven on the ground
	drift: 0.01, // per drift point banked (a 3 000 combo = 30 XP), at most 150 a combo
	driftMax: 150,
	air: 20, // per second in the air on a jump that lands on its wheels
	cam: 5, // past a speed camera above 40 km/h
	record: 50, // a new personal record: jump, drift, drift zone, speed camera
	lap: [ 50, 25, 75, 250 ], // a lap or sprint: base + per km, between min and max
	drag: 20, // a drag run down the strip: over in ten seconds, so far less than a lap
	best: 100, // new personal best time
	rival: 100, // beat the leaderboard ghost
	token: 50, // a TLN badge
	view: 100, // a viewpoint found for the first time
	daily: 200, // the first kilometre of a new day
	fuel: 75, // a fuel station filled up at for the first time
	refuel: 10, // any later fill (once in ten minutes a station)
	chain: 300, // every station of one chain
	fuelAll: 1000, // every station on the map
	charge: 75, // an electric car plugged in at a charging station for the first time
	recharge: 10, // a later full charge (once in ten minutes a station)
	chargeAll: 1000, // every charging station on the map
	wash: 75, // a car wash used for the first time
	rewash: 10, // a dirty car washed at a wash already found (once in ten minutes a wash)
	washAll: 1000, // every wash on the map
	boost: [ 1.25, 300 ], // a full tank: everything earned is worth a quarter more for five minutes
	capPerMin: 450,
};
const CAPPED = new Set( [ 'km', 'drift', 'air', 'cam' ] );
const NOBOOST = new Set( [ 'fuel', 'charge', 'wash', 'daily', 'patrol', 'streak' ] ); // patrol: the server's number, the same on the patrol board

// Titles shown in the profile and next to the name. The level where each one starts.
export const TITLES = [
	[ 1, 'Õpilasjuht' ], [ 3, 'Pühapäevasõitja' ], [ 6, 'Linnasõitja' ], [ 9, 'Kristiine kulgur' ], [ 12, 'Tänavarebane' ],
	[ 15, 'Laagna kanali kiirlane' ], [ 18, 'Ülemiste neljapäevane' ], [ 21, 'Smuuli kuningas' ], [ 24, 'Kloostrimetsa legend' ],
	[ 27, 'Tallinna äss' ], [ 30, 'Linnaringi meister' ],
	[ 35, 'Tuuningumeister' ], [ 40, 'Harjumaa kiireim' ], [ 45, 'Eesti meister' ], [ 50, 'Tallinn Racingu legend' ],
];
export const titleOf = L => { let s = TITLES[ 0 ][ 1 ]; for ( const [ l, n ] of TITLES ) if ( L >= l ) s = n; return s; };
export const titleAt = L => ( TITLES.find( ( [ l ] ) => l === L ) || [] )[ 1 ] || null;

const today = () => { const d = new Date(); return d.getFullYear() + '-' + ( d.getMonth() + 1 ) + '-' + d.getDate(); };

export class Ledger {

	// store: the game's localStorage wrapper; on: { gain( n, label, total ), level( L ), changed() }
	constructor( store, on = {} ) {

		this.store = store; this.on = on;
		const s = store.get( 'xp', null ) || {};
		this.total = Math.max( 0, s.t | 0 );
		this.sent = Math.max( 0, Math.min( this.total, s.s | 0 ) ); // already counted on the server
		this.day = s.d || '';
		this.capMin = 0; this.capUsed = 0; this.kmAcc = 0; this.km = 0; this.dailyKm = 0;
		this.level = levelOf( this.total );
		this.boostT = 0; // performance.now() when the full-tank boost runs out (this session only)
		this.shineT = 0; // ... and when the clean-car boost does (a dirty car washed, src/wash.js); the two add up: +25 % each

	}

	// a full tank: XP is worth more for a while
	boost() { this.boostT = performance.now() + XP.boost[ 1 ] * 1000; this.on.changed && this.on.changed(); }
	boostLeft() { return Math.max( 0, ( this.boostT - performance.now() ) / 1000 ); }
	shine( k = 1 ) { this.shineK = k; this.shineT = performance.now() + XP.boost[ 1 ] * 1000; this.on.changed && this.on.changed(); } // k: 1.4 after a gold medal in the coin wash (+35 %)
	shineLeft() { return Math.max( 0, ( this.shineT - performance.now() ) / 1000 ); }

	save() { this.store.set( 'xp', { t: this.total, s: this.sent, d: this.day } ); }

	// add XP; returns what was actually given (after the cap)
	add( n, label = '', kind = '' ) {

		if ( ! NOBOOST.has( kind ) ) n *= 1 + ( XP.boost[ 0 ] - 1 ) * ( ( this.boostT > performance.now() ) + ( this.shineT > performance.now() ? this.shineK || 1 : 0 ) ); // a full tank, a clean car: a quarter more each
		if ( this.mult ) n *= this.mult( kind ); // career.js: double at the Thursday car meet
		n = Math.round( n );
		if ( ! ( n > 0 ) ) return 0;
		if ( ( kind === 'daily' || kind === 'daily_drive' ) && this.on.event ) this.on.event( kind, n );
		if ( CAPPED.has( kind ) ) {

			const m = Math.floor( performance.now() / 60000 );
			if ( m !== this.capMin ) { this.capMin = m; this.capUsed = 0; }
			n = Math.min( n, XP.capPerMin - this.capUsed );
			if ( n <= 0 ) return 0;
			this.capUsed += n;

		}

		const before = this.level;
		this.total += n;
		this.level = levelOf( this.total );
		this.save();
		this.on.gain && this.on.gain( n, label, kind );
		for ( let L = before + 1; L <= this.level; L ++ ) this.on.level && this.on.level( L );
		this.on.changed && this.on.changed();
		return n;

	}

	// the events of the game. `n` is the event's own number (metres, points, seconds, kilometres...)
	award( kind, n = 1, label ) {

		if ( kind !== 'dist' && this.on.event ) this.on.event( kind, n );
		switch ( kind ) {

			case 'dist': { // metres driven on the ground
				this.kmAcc += n; this.dailyKm += n;
				if ( this.day !== today() && this.dailyKm >= 1000 ) { this.day = today(); this.dailyKm = 0; this.add( XP.daily, 'Päeva esimene sõit', 'daily' ); }
				if ( this.kmAcc >= 100 ) { const k = Math.floor( this.kmAcc / 100 ); this.kmAcc -= k * 100; this.km += k; if ( this.km >= 10 ) { this.add( XP.km, '', 'km' ); this.km -= 10; } }
				return;
			}
			case 'drift': return this.add( Math.min( XP.driftMax, n * XP.drift ), label || 'Drift', 'drift' );
			case 'jump': return this.add( n * XP.air, label || 'Hüpe', 'air' );
			case 'cam': return this.add( XP.cam, '', 'cam' );
			case 'record': return this.add( XP.record, label || 'Uus rekord', 'record' );
			case 'lap': { const [ b, k, lo, hi ] = XP.lap; return this.add( Math.max( lo, Math.min( hi, b + k * n ) ), label || 'Ring läbitud', 'lap' ); }
			case 'drag': return this.add( XP.drag, label || 'Kiirendus läbitud', 'lap' );
			case 'best': return this.add( XP.best, label || 'Uus parim aeg', 'best' );
			case 'rival': return this.add( XP.rival, label || 'Vastane alistatud', 'rival' );
			case 'token': return this.add( XP.token, label || 'Linnamärk', 'token' );
			case 'view': return this.add( XP.view, label || 'Uus vaatekoht', 'view' );
			case 'fuel': return this.add( XP.fuel, label || 'Uus tankla', 'fuel' );
			case 'refuel': return this.add( XP.refuel, label || 'Tangitud', 'fuel' );
			case 'chain': return this.add( XP.chain, label || 'Kett täis', 'fuel' );
			case 'fuelall': return this.add( XP.fuelAll, label || 'Kõik tanklad', 'fuel' );
			case 'charge': return this.add( XP.charge, label || 'Uus laadija', 'charge' );
			case 'recharge': return this.add( XP.recharge, label || 'Laetud', 'charge' );
			case 'chargechain': return this.add( XP.chain, label || 'Võrk täis', 'charge' );
			case 'chargeall': return this.add( XP.chargeAll, label || 'Kõik laadijad', 'charge' );
			case 'wash': return this.add( XP.wash, label || 'Uus pesula', 'wash' );
			case 'rewash': return this.add( XP.rewash, label || 'Auto pestud', 'wash' );
			case 'washchain': return this.add( XP.chain, label || 'Kett täis', 'wash' );
			case 'washall': return this.add( XP.washAll, label || 'Kõik pesulad', 'wash' );
			default: return this.add( n, label, kind );

		}

	}

	// what this device earned that the server has not counted yet
	pending() { return this.total - this.sent; }

	// the server's answer after a sync: its total is the truth (it holds every device's XP)
	synced( serverTotal, sentNow ) {

		this.sent = Math.min( this.total, this.sent + sentNow );
		if ( Number.isFinite( serverTotal ) && serverTotal >= 0 ) {

			const before = this.level, unsent = this.total - this.sent;
			this.total = serverTotal + unsent; this.sent = serverTotal;
			this.level = levelOf( this.total );
			for ( let L = before + 1; L <= this.level; L ++ ) this.on.level && this.on.level( L );

		}

		this.save();
		this.on.changed && this.on.changed();

	}

}
