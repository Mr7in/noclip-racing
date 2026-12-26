// The account keeps the player's settings, garage and progress (19 Dec 2026, Martin: "sign in on the phone with the same
// account and everything comes along: progress, settings, the cars' tuning"). See "The account's save" in
// .claude/rules/backend.md.
//
// What is kept is a list of the game's own localStorage keys (`tsoit2.<key>`), each as the text the game stored, with the
// time it last changed on a device. The newest value of a key wins, on the server too (POST /api/save merges key by key).
// Nothing else in the game needs to know: this file reads the storage every few seconds, sends what changed, and
// src/boot.js fetches the account's save BEFORE main.js starts, so every module reads the right values as it always did.
//
// Not kept here, because the account already has them another way: XP (POST /api/xp adds up), what was found on the map
// (/api/found), records and their ghosts (/api/times, /api/sync), the emblem, the driving model, aids and button map
// (/api/prefs). And never: graphics tier and frame limit, the steering wheel's setup, benchmark results (the device's own).
const P = 'tsoit2.';
export const SAVE_KEYS = [
	// settings
	'lang', 'camv', 'cfov', 'tilt', 'susp', 'rush', 'tacho', 'sfx', 'music', 'engsnd3', 'turbosnd', 'seat', 'mapth', 'maplg', 'live', 'shuffle', 'dtune', 'lbgroup', 'rpFrame', 'evcat', 'rival', 'rivalv',
	// the garage: the car, paint, rims, tuning shop wheels and stance, engine parts, ride height, car setups, tuning parts
	'car', 'spot', 'colors', 'rims', 'look', 'wheels', 'stance', 'aero', 'shops', 'shopAsked', 'engine', 'height', 'tune', 'parts', 'partsShown', 'unlocksShown', 'xpkeep', 'starter',
	// progress the server does not hold elsewhere: onboarding, districts, the courier and Polt, the daily run, fuel, battery,
	// dirt, drift zones, jumps, football, speed cameras, Boonusklass, lifetime numbers
	'played', 'onb', 'distDone', 'acp', 'sess', 'cour', 'courBest', 'courR', 'polt', 'daily', 'tank', 'batt', 'dirt1', 'dz1', 'jumps', 'sj1', 'sjs1', 'hp1', 'fb1', 'fbg', 'drift', 'cams', 'evday', 'life', 'bk', 'ach', 'achs', 'drone1', 'drone.n', 'droneInv', 'gig1', 'gigCard',
];
const PREFIX = [ 'plate.' ]; // every car's number plate (car.js writes tsoit2.plate.<id>)
// these change all the time while driving: sent at most every two minutes (and when the page is put away)
const SLOW = new Set( [ 'spot', 'tank', 'batt', 'dirt1', 'life', 'sess', 'played', 'bk', 'ach', 'achs' ] );
const KEYSET = new Set( SAVE_KEYS );
const ours = k => KEYSET.has( k ) || PREFIX.some( p => k.startsWith( p ) && k.length <= 32 );

const get = k => { try { return localStorage.getItem( P + k ); } catch { return null; } };
const put = ( k, v ) => { try { localStorage.setItem( P + k, v ); } catch { /* private mode */ } };
const session = () => { try { const s = JSON.parse( localStorage.getItem( P + 'session' ) || 'null' ); return s && s.token ? s : null; } catch { return null; } };
const who = s => s.username || s.email || '';
const localKeys = () => {

	const out = [ ...SAVE_KEYS ];
	try { for ( let i = 0; i < localStorage.length; i ++ ) { const k = localStorage.key( i ); if ( k && k.startsWith( P ) && ! KEYSET.has( k.slice( P.length ) ) && ours( k.slice( P.length ) ) ) out.push( k.slice( P.length ) ); } } catch { /* private mode */ }
	return out;

};

let stamps = {}; try { stamps = JSON.parse( get( 'saveT' ) || '{}' ) || {}; } catch { stamps = {}; }
const seen = new Map(), dirty = new Set();
let hold = false, lastPush = 0, busy = false, pulled = 0;
const look = () => { for ( const k of localKeys() ) { const v = get( k ); if ( v !== null ) seen.set( k, v ); } };

async function api( method, body, keepalive ) {

	const s = session(); if ( ! s ) return null;
	const r = await fetch( '/api/save', { method, keepalive: !! keepalive, headers: { Authorization: 'Bearer ' + s.token, ...( body ? { 'Content-Type': 'application/json' } : {} ) }, body: body ? JSON.stringify( body ) : undefined } );
	if ( ! r.ok ) throw new Error( 'HTTP ' + r.status );
	return r.json();

}

// What the account's save would change here, and what this device has that the account lacks.
// The device's own stamps count only while they belong to this account (`saveU`): after signing in to another account, or
// for the first time, the account wins every key it has, and only what it does not have goes up.
function diff( j, s ) {

	const remote = ( j && j.save ) || {}, mine = get( 'saveU' ) === who( s ), down = [], up = {};
	// a progress reset by hand (GET /api/me `reset`, main.js checkReset wipes the device and reloads): nothing moves before that
	if ( j && j.reset > ( Number( get( 'resetSeen' ) ) || 0 ) ) return { reset: true, down, up, mine };
	for ( const k of new Set( [ ...localKeys(), ...Object.keys( remote ).filter( ours ) ] ) ) {

		const r = remote[ k ], lv = get( k ), lt = mine ? stamps[ k ] || 0 : 0;
		if ( Array.isArray( r ) && typeof r[ 1 ] === 'string' && r[ 0 ] > lt ) { if ( r[ 1 ] !== lv ) down.push( [ k, r[ 0 ], r[ 1 ] ] ); else stamps[ k ] = r[ 0 ]; }
		else if ( lv !== null && ( ! r || lt > r[ 0 ] ) ) up[ k ] = [ lt || Date.now(), lv ];

	}
	return { down, up, mine };

}

function settle( d, s ) {

	if ( ! d.mine ) dirty.clear(); // a guest's changes are not this account's news
	// the first time a device meets an account's save, what it replaces is kept aside once (tsoit2.saveBak), in case the
	// account was seeded from the wrong device
	if ( ! d.mine && d.down.length && get( 'saveBak' ) === null ) { const b = {}; for ( const [ k ] of d.down ) { const v = get( k ); if ( v !== null ) b[ k ] = v; } if ( Object.keys( b ).length ) put( 'saveBak', JSON.stringify( b ) ); }
	for ( const [ k, t, v ] of d.down ) { put( k, v ); stamps[ k ] = t; dirty.delete( k ); }
	for ( const k in d.up ) stamps[ k ] = d.up[ k ][ 0 ];
	put( 'saveU', who( s ) ); put( 'saveT', JSON.stringify( stamps ) );
	look(); pulled = Date.now();
	if ( Object.keys( d.up ).length ) api( 'POST', { set: d.up } ).catch( () => { for ( const k in d.up ) dirty.add( k ); } );

}

// Before the game starts (src/boot.js): the account's save into this device's storage. Waits at most `ms` for the server;
// too slow, and the game starts with what the device has (cloudCheck brings the rest in later, with a reload).
export async function cloudBoot( ms = 1500 ) {

	const s = session();
	look();
	if ( ! s ) return;
	try {

		const j = await Promise.race( [ api( 'GET' ), new Promise( r => setTimeout( () => r( 'late' ), ms ) ) ] );
		if ( j === 'late' || ! j ) return;
		const d = diff( j, s );
		if ( d.reset ) { hold = true; return; }
		settle( d, s );

	} catch { /* offline: the device's own values */ }

}

// After a sign-in, or when the start-up fetch was too slow: how many keys the account would change here. Nothing is
// written until `apply()` is called, and the page must load again right after it (the game holds the old values in memory
// and would write them back as news).
export async function cloudCheck() {

	const s = session();
	if ( ! s || hold || Date.now() - pulled < 60000 ) return { n: 0, apply() {} };
	try {

		const j = await api( 'GET' ), d = diff( j, s );
		if ( d.reset ) { hold = true; return { n: 0, apply() {} }; }
		if ( ! d.down.length ) { settle( d, s ); return { n: 0, apply() {} }; }
		return { n: d.down.length, apply() { settle( d, s ); hold = true; } };

	} catch { return { n: 0, apply() {} }; }

}

// what changed on this device since the last look goes up
function tick( force ) {

	if ( hold ) return;
	const now = Date.now();
	let news = false;
	for ( const k of localKeys() ) { const v = get( k ); if ( v !== null && v !== seen.get( k ) ) { seen.set( k, v ); stamps[ k ] = now; dirty.add( k ); news = true; } }
	if ( news ) put( 'saveT', JSON.stringify( stamps ) );
	const s = session();
	if ( ! s || busy || ! dirty.size || get( 'saveU' ) !== who( s ) ) return; // (a new sign-in is settled by cloudCheck first)
	const quick = [ ...dirty ].some( k => ! SLOW.has( k ) );
	if ( ! force && now - lastPush < ( quick ? 8000 : 120000 ) ) return;
	const set = {}, sent = [ ...dirty ];
	for ( const k of sent ) { const v = get( k ); if ( v !== null && v.length <= 12000 ) set[ k ] = [ stamps[ k ] || now, v ]; }
	dirty.clear(); lastPush = now; busy = ! force;
	api( 'POST', { set }, force ).catch( () => { for ( const k of sent ) dirty.add( k ); } ).finally( () => { busy = false; } );

}
export function cloudStart() {

	setInterval( tick, 5000 );
	addEventListener( 'visibilitychange', () => { if ( document.visibilityState === 'hidden' ) tick( true ); } );
	addEventListener( 'pagehide', () => tick( true ) );

}
export const cloudFlush = () => tick( true );
