import { streakDay } from './streak-core.js';

// Tallinn badges (the TLN tokens hidden around the map) unlock cars: 25 found opens the Celica, 50 the Skyline,
// 75 the Rally1 Yaris and all 100 the F40. Every other car is open from the start.
// A locked car can be looked at in the garage in full detail but not driven.
export const UNLOCKS = [
	{ id: 'celica', n: 25 },
	{ id: 'r34', n: 50 },
	{ id: 'gryaris', n: 75 },
	{ id: 'f40', n: 100 },
];

// The towns in the west have tokens of their own (Martin, 20 Dec 2026): ten with the emblem of Keila open the Opel Omega 3000, ten
// with the emblem of Paldiski the Saab 900 Turbo. They follow the Tallinn badges in the game's token list (`from`), share its store
// and the server's kind 'token', and are counted apart: the Tallinn count stays 0..100 everywhere.
export const TLN_N = 100;
export const TOWNS = [
	{ id: 'keila', name: 'Keila', car: 'omega', from: 100, n: 10, col: '#0a86d0', col2: '#ffcc00', title: 'Keila märgid', pop: 'KEILA MÄRK', unit: 'Keila märki' },
	{ id: 'paldiski', name: 'Paldiski', car: 'saab900', from: 110, n: 10, col: '#1668e8', col2: '#e8201c', title: 'Paldiski märgid', pop: 'PALDISKI MÄRK', unit: 'Paldiski märki' },
];
export const townOfToken = i => TOWNS.find( T => i >= T.from && i < T.from + T.n ) || null;
export const townOfCar = id => TOWNS.find( T => T.car === id ) || null;
export const tlnCount = S => { let n = 0; for ( const i of S ) if ( i < TLN_N ) n ++; return n; };
export const townCount = ( S, T ) => { let n = 0; for ( const i of S ) if ( i >= T.from && i < T.from + T.n ) n ++; return n; };
let townTokens = () => [];
export const setTownTokens = f => { townTokens = f; };
export const townOpen = id => { const T = townOfCar( id ); return ! T || townCount( townTokens(), T ) >= T.n; };

// Cars that open with XP levels (src/xp.js). Ids of cars not in the game yet are simply skipped.
export const XP_UNLOCKS = [
	{ id: 'golf2', lv: 5 },
	{ id: 'm3e36', lv: 8 },
	{ id: 'evo190', lv: 11 },
	{ id: 'rs2', lv: 14 },
	{ id: 'm5e39', lv: 17 },
	{ id: 'fabia', lv: 19 },
	{ id: 'supra', lv: 20 },
	{ id: 'delta', lv: 23 },
	{ id: 'quattro', lv: 25 },
	{ id: 'pikes', lv: 27 },
	{ id: 'f108', lv: 28 },
	{ id: 'i20', lv: 29 },
	{ id: 'fiesta', lv: 30 },
];
// A new player (Dec 2026, from the gamification audit: 21 open cars at the start made a new car worth nothing) starts with
// four cars (career.js STARTERS); the other cars that used to be open from the start come in the first levels, about one
// every ten minutes. Players who played before 7 Dec 2026 keep everything they had (`legacy`).
export const EARLY = [
	{ id: 'porsche', lv: 2 },
	{ id: 'evo', lv: 3 },
	{ id: 'zx', lv: 4 },
	{ id: 'cuda', lv: 6 },
];
let early = false;
// called once at start: false = this player has the full garage from before (nothing changes for them)
export function setNewPlayer( isNew ) {

	if ( ! isNew || early ) return;
	early = true;
	XP_UNLOCKS.push( ...EARLY );
	XP_UNLOCKS.sort( ( a, b ) => a.lv - b.lv );

}
export const isNewPlayer = () => early;
export const levelFor = id => { const u = XP_UNLOCKS.find( x => x.id === id ); return u ? u.lv : 0; };

// how many badges a car needs (0 = always open); never more than the map has
export const needFor = ( id, total = 100 ) => { const u = UNLOCKS.find( x => x.id === id ); return u ? Math.min( u.n, total || u.n ) : 0; };

// Secret cars (src/secret.js): open only once found on the map, and until then not shown anywhere (garage, counts)
export const SECRET_CARS = new Set( [ 'batmobile', 'vandura', 'groupc' ] );
let secretFound = () => false;
export const setSecretCheck = f => { secretFound = f; };
// Cars still on trial: seen and open only behind their flag (?offroad: the first 4x4 and its trail on Vanaka, 26 Dec 2026)
export const TRIAL_CARS = new Set( [ 'defender' ] );
export const OFFROAD = typeof location !== 'undefined' && /[?&]offroad\b/.test( location.search );
export const isHidden = id => SECRET_CARS.has( id ) && ! secretFound( id ) || TRIAL_CARS.has( id ) && ! OFFROAD;
// Cars the rescue mode gives (src/rescue.js): so many callouts answered from its own station. In the mode itself everybody drives them (main.js loan)
export const RESCUE_CARS = { scania: { site: 'fire', n: 6 }, sprinter: { site: 'med', n: 6 } };
let rescueDone = () => 0;
export const setRescueDone = f => { rescueDone = f; };
export const rescueFor = id => RESCUE_CARS[ id ] || null;
export const rescueOpen = id => ! RESCUE_CARS[ id ] || rescueDone( RESCUE_CARS[ id ].site ) >= RESCUE_CARS[ id ].n;
export const isOpen = ( id, found, total, level = 99 ) => rescueOpen( id ) && ! isHidden( id ) && found >= needFor( id, total ) && level >= levelFor( id ) && poltOpen( id ) && townOpen( id ) && streakOpen( id );

// Cars that Polt, the courier firm, gives its couriers (career.js / courier.js LEVELS): open from that courier level on.
// Seen in the garage from the start, locked until the level is reached.
export const POLT_CARS = { golf4: 3 }; // Polt Pro
let poltLevel = () => 0;
export const setPoltLevel = f => { poltLevel = f; };
export const poltFor = id => POLT_CARS[ id ] || 0;
export const poltOpen = id => ! POLT_CARS[ id ] || poltLevel() >= POLT_CARS[ id ];

// Cars the daily streak opens (src/streak-core.js MILES): open from the furthest day the account ever reached
let streakHi = () => 0;
export const setStreakDays = f => { streakHi = f; };
export const streakFor = id => streakDay( id );
export const streakOpen = id => ! streakDay( id ) || streakHi() >= streakDay( id );

// the next car still to come, or null when everything is open
export const nextUnlock = ( found, total ) => UNLOCKS.find( u => found < needFor( u.id, total ) ) || null;

// Tallinn's districts and the towns around it, to count on the big map how many badges are still out there in each.
// A badge belongs to the nearest centre (lat, lon of the middle of the district).
export const DISTRICTS = [
	{ name: 'Kesklinn', lat: 59.4355, lon: 24.7545 },
	{ name: 'Põhja-Tallinn', lat: 59.4495, lon: 24.6975 },
	{ name: 'Haabersti', lat: 59.4265, lon: 24.6215 },
	{ name: 'Kristiine', lat: 59.4225, lon: 24.7115 },
	{ name: 'Mustamäe', lat: 59.4045, lon: 24.6735 },
	{ name: 'Nõmme', lat: 59.3785, lon: 24.6845 },
	{ name: 'Lasnamäe', lat: 59.4335, lon: 24.8435 },
	{ name: 'Pirita', lat: 59.4655, lon: 24.8495 },
	{ name: 'Viimsi', lat: 59.5025, lon: 24.8335 },
	{ name: 'Maardu', lat: 59.4715, lon: 24.9985 },
	{ name: 'Rae', lat: 59.3615, lon: 24.8815 },
	{ name: 'Saue', lat: 59.3515, lon: 24.6215 },
	{ name: 'Harku', lat: 59.4155, lon: 24.5465 },
	{ name: 'Keila', lat: 59.3045, lon: 24.4210 }, // the west (20 Dec 2026); new ones only at the end: the boards bk.d.<n> go by the place in this list
	{ name: 'Paldiski', lat: 59.3515, lon: 24.0560 },
];
