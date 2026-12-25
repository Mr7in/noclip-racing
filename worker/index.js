// Tallinn Racing API on Cloudflare Workers + D1: accounts (username, email, password) and leaderboards.
// Everything under /api/ comes here; the game itself is served as static assets.
//
//   POST /api/signup   { username, email, password, lang }  -> { status: 'confirm' }   (confirmation email goes out)
//   POST /api/confirm  { token }                            -> { token, username, email }
//   POST /api/login    { email, password }                  -> { token, username, email }
//   GET  /api/config                                        -> { google: client id or '' }
//   POST /api/google   { id_token, nonce, username? }       -> { token, username, email } or { need: 'username', suggest }   (first time: pick a name)
//   POST /api/logout                                        (Bearer)
//   GET  /api/me                                            (Bearer) -> { username, email, google, password }
//   POST /api/streak                                        (Bearer) -> { n, last, free, hi, fresh, used, fell, today }   the daily streak: counts today once
//   POST /api/google/link   { id_token, nonce }              (Bearer) -> { ok, google: true }   joins a Google account to this one
//   POST /api/google/unlink                                 (Bearer) -> { ok, google: false }  (not for an account without a password)
//   POST /api/forgot   { email, lang }                      -> { ok: true }   (always, whether the email exists or not)
//   GET  /api/reset?token=...                               -> a small page with a new password form
//   POST /api/reset    { token, password }                  -> { ok: true }
//   POST /api/times    { track, ms, car, assist, data?, paint? } (Bearer) -> { ok, kept? }   assist: easy|medium|pro|custom
//                      a lap or sprint that would be the player's new best on its board needs its recording in `data` (checked,
//                      kept as the ghost); without one it is refused ({ ok: false, why: 'ghost' }). Street and daily boards need none.
//   GET  /api/ghost?track=...[&u=name | &rival=1]           -> { username, ms, car, paint, data } the fastest, one player's, or (Bearer) the next one above you
//   GET  /api/ghosts?track=...                              -> [ name, ... ] players with a ghost on the board
//   GET  /api/board?track=...                               -> [ { username, ms, car } ] top ten (the mode intro)
//   POST /api/score    { board, v, car }                    (Bearer) -> { ok: true }   more is better: jumps, drift, speed
//   POST /api/sync     { times: [...], scores: [...] }      (Bearer) -> { ok: true, need: [ track ] }   records set before signing in;
//                      `need`: new bests that came without a recording (send them again through /api/times with `data`)
//   GET  /api/board?id=...[&since=day|week][&cls=D|C|B|A|S|R] (Bearer optional) -> { rows: [ { rank, username, v, car, pi } ], n, me }   pi, cls: src/pi.js
//   GET  /api/leaders                                       (Bearer optional) -> { boards, me, overall, myOverall }
//   GET  /api/group?ids=a,b,...                             (Bearer optional) -> { rows: [ { rank, username, pts, wins, podiums } ], n, me }   a discipline's standings
//   GET  /api/player?u=...                                  -> { username, rows: [ { board, v, car, rank, n } ], overall, xp, ach, found: { views, tokens }, since: 'yyyy-mm', stats }   stats: profileStats
//   GET  /api/found                                         (Bearer) -> { views: [ k ], tokens: [ k ], fuel: [ k ] }
//   POST /api/found    { views: [ k ], tokens: [ k ], fuel: [ k ] } (Bearer) -> { ok: true, views, tokens, fuel }   viewpoints, TLN tokens, fuel stations found
//   POST /api/ev       { pid, sid, device, input, lang, ev: [ [ name, a, b, n, v ] ] }  -> 204   anonymous game events
//   POST /api/bench    { pid, tier, ver, avg, low, w, h, gpu, dev, ... } (Bearer optional) -> { ok, pts, rank, n }   a benchmark run (src/bench.js)
//   GET  /api/bench?tier=0..4[&dev=][&pid=]                 (Bearer optional) -> { rows, n, me }   the board of devices for a level
//   GET  /api/bench/runs?ver=[&pid=]                        (Bearer) -> { runs }   every run of the asker's devices on one drive
//   GET  /api/fuel                                          -> { day, p: { chain: { 95, 98, D, LPG } }, at }   the chains' real fuel prices, read once a day
//   GET  /api/perf/floor                                    -> { limit, ok, devices: [ { name, tier, gpu, p99, low, avg, stalls, at, ok } ] }   the 60 FPS floor (map constitution)

import { step as streakStep, dayOf as streakDayOf } from '../src/streak-core.js';
import { sendMail } from './email.js';
import { fuelPrices, refreshFuel } from './fuel.js';
import { LiveLobby, LiveRoom, CAP } from './live.js';
import { STOCK_PI } from '../src/pi-data.js';
import { stockPi, classRange, classOf } from '../src/pi.js';
export { LiveLobby, LiveRoom };

const DAY = 86400000;
const SESSION_TTL = 180 * DAY, CONFIRM_TTL = 2 * DAY, RESET_TTL = 3600000;
const PBKDF2_ITERATIONS = 100000;   // the most Workers allow
const USERNAME = /^[A-Za-z0-9_.õäöüÕÄÖÜ-]{3,20}$/;
const RENAME_WAIT = 7 * 86400000; // a user name can change once a week (15 Dec 2026)
// when this player may next change the name (0: now)
async function renameAt( env, id ) {

	await env.DB.prepare( 'create table if not exists renames (user_id text primary key, at integer not null, old text)' ).run();
	const r = await env.DB.prepare( 'select at from renames where user_id = ?' ).bind( id ).first();
	return r ? r.at + RENAME_WAIT : 0;

}
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

// boards where more is better, with the values a real run can give
const SCORE_BOARDS = [
	[ /^jump\.dist$/, 8, 3000 ], [ /^jump\.nomme$/, 5, 200 ], [ /^jump\.harku\.[a-z0-9]{1,8}$/, 1, 400 ], [ /^jump\.street\.[a-z0-9]{1,12}$/, 1, 400 ], [ /^jump\.air$/, 0.45, 30 ], [ /^jump\.h$/, 0, 500 ],
	[ /^drift$/, 300, 1e7 ], [ /^zone\.[^\u0000-\u001f]{1,34}$/, 300, 1e7 ], [ /^speed$/, 40, 700 ], [ /^courier$/, 1, 5 ],
	[ /^fb\.goals$/, 1, 100000 ], [ /^fb\.[a-z0-9]{1,12}$/, 1, 120 ], // car football: goals in two minutes (src/football.js)
	[ /^wash\.mynt$/, 1, 4000 ], // Mündipesu: the best coin wash in points (src/coinwash.js)
	[ /^drone\.fotod$/, 1, 60 ], // the drone: landmarks a player has in a picture (src/drone-core.js TARGETS)
	[ /^polt\.shift$/, 1, 2000 ], [ /^polt\.eur$/, 1, 1e6 ], // Polt's pay in euros: the best shift, everything earned (career.js)
	// Boonusklass (src/boonus.js, 14 Dec 2026): the longest clean streak in km; the week's and each district's points per km
	// (shifted: (rate + 50) x 10). Those two hold the current value, not the best: they go down too (SET_BOARD)
	[ /^bk\.seeria$/, 0.1, 5000 ], [ /^bk\.w\.20[0-9]{4}$/, 1, 1500 ], [ /^bk\.d\.[0-9]{1,2}$/, 1, 1500 ],
];
const SET_BOARD = /^bk\.(w|d)\./;
const scoreBoard = b => typeof b === 'string' && b.length <= 40 && SCORE_BOARDS.find( ( [ re ] ) => re.test( b ) );
const isScoreBoard = b => /^(jump\.|fb\.|drift$|zone\.|speed$|courier$|polt\.|patrol|bk\.|drone\.|wash\.)/.test( b );
// overall standings: points for every top ten place on every board
const POINTS = 'case r.rk when 1 then 25 when 2 then 18 when 3 then 15 when 4 then 12 when 5 then 10 when 6 then 8 when 7 then 6 when 8 then 4 when 9 then 2 when 10 then 1 else 0 end';
// every player's best on every board, ranked (ties share a place); time boards hold milliseconds
// (car and assist come from the row that holds the best value: SQLite's bare columns with min / max)
// (a tuned result in another class than the car's factory one is kept beside it under the car's name with the class after it,
// 'evo@A': classKey; CAR_OF takes the class off again)
const CAR_OF = "case when instr(car, '@') then substr(car, 1, instr(car, '@') - 1) else car end";
const RANKED = `with tb as (select user_id, track as board, min(ms) as v, ${ CAR_OF } as car, assist from times group by user_id, track),
sb as (select user_id, board, max(v) as v, ${ CAR_OF } as car, assist from scores group by user_id, board),
r as (
  select board, user_id, v, car, assist, rank() over (partition by board order by v asc) as rk, count(*) over (partition by board) as n from tb
  union all
  select board, user_id, v, car, assist, rank() over (partition by board order by v desc) as rk, count(*) over (partition by board) as n from sb
)`;
// the same ranking over the results set since a moment (?since=day|week on GET /api/board, the boards page's time filter,
// 15 Dec 2026): each driver's best that was set in the window (times and scores keep the best per car with its set_at): rankedPi
const SINCE = { day: 864e5, week: 6048e5 };
// one board's ranking with the performance index each result was driven with (src/pi.js), over the results since a moment
// and / or one car class only: each driver's best in it, ranked among that class. A row without an index (set before
// 20 Dec 2026) counts as its car's factory one.
const PI_OF = `coalesce(pi, case car ${ Object.entries( STOCK_PI ).map( ( [ id, n ] ) => `when '${ id }' then ${ n }` ).join( ' ' ) } else 0 end)`;
const rankedPi = ( cut, cls ) => {

	const w = [];
	if ( cut ) w.push( `set_at >= ${ Math.floor( cut ) }` );
	if ( cls ) { const [ lo, hi ] = cls; w.push( `${ PI_OF } >= ${ Math.max( 1, lo ) }` ); if ( hi < Infinity ) w.push( `${ PI_OF } < ${ hi }` ); }
	const q = RANKED.replace( /\bassist\b/g, 'assist, pi' );
	return w.length ? q.replace( / from (times|scores) group by/g, ( m, tb ) => ` from ${ tb } where ${ w.join( ' and ' ) } group by` ) : q;

};
// the `pi` column of times and scores is made on first use (20 Dec 2026; no migration file: an "add column" cannot run twice)
let piMade = false;
async function piColumns( env ) {

	if ( piMade ) return;
	for ( const tb of [ 'times', 'scores' ] ) {

		const { results } = await env.DB.prepare( `select name from pragma_table_info('${ tb }')` ).all();
		if ( results.some( r => r.name === 'pi' ) ) continue;
		try { await env.DB.prepare( `alter table ${ tb } add column pi integer` ).run(); } catch ( e ) { if ( ! /duplicate column/i.test( String( e && e.message ) ) ) throw e; } // another isolate was first

	}

	piMade = true;

}
// the index a result says it was driven with: the car's factory one, or up to 320 more (all the engine parts give less)
const classKey = ( car, pi ) => pi && classOf( pi ) !== classOf( stockPi( car ) ) ? car + '@' + classOf( pi ) : car;
const cleanPi = ( pi, car ) => { const s = stockPi( car ); return Number.isInteger( pi ) && s && pi >= s && pi <= s + 320 ? pi : s || null; };
const OVERALL = `${RANKED}, o as (select r.user_id, sum(${POINTS}) as pts, sum(r.rk = 1) as wins, sum(r.rk <= 3) as podiums, count(*) as boards from r where r.board not like 'bk.%' group by r.user_id),
ro as (select user_id, pts, wins, podiums, boards, rank() over (order by pts desc, wins desc, podiums desc) as rank from o)`;

const MSG = {
	bad_request: [ 'Vigane päring', 'Bad request' ],
	username: [ 'Kasutajanimi: 3 kuni 20 tähte või numbrit', 'Username: 3 to 20 letters or digits' ],
	email: [ 'See e-posti aadress ei sobi', 'That email address does not look right' ],
	password: [ 'Salasõna peab olema vähemalt 8 märki', 'The password must be at least 8 characters' ],
	username_taken: [ 'See kasutajanimi on juba võetud', 'That username is already taken' ],
	rename_wait: [ 'Kasutajanime saab vahetada kord nädalas', 'You can change your username once a week' ],
	rename_same: [ 'See on juba sinu kasutajanimi', 'That is already your username' ],
	email_taken: [ 'Selle e-postiga konto on juba olemas. Logi sisse.', 'An account with this email already exists. Sign in.' ],
	credentials: [ 'Vale e-post või salasõna', 'Wrong email or password' ],
	unconfirmed: [ 'Kinnita enne oma e-post. Saatsime sulle kirja.', 'Confirm your email first. We sent you a message.' ],
	link: [ 'See link ei kehti enam', 'This link is no longer valid' ],
	auth: [ 'Logi uuesti sisse', 'Sign in again' ],
	rate: [ 'Liiga palju katseid. Proovi natukese aja pärast uuesti.', 'Too many attempts. Try again in a little while.' ],
	mail: [ 'Kirja saatmine ei õnnestunud. Proovi hiljem uuesti.', 'The email could not be sent. Try again later.' ],
	time: [ 'Vigane aeg', 'Invalid time' ],
	score: [ 'Vigane tulemus', 'Invalid result' ],
	not_found: [ 'Ei leitud', 'Not found' ],
	google: [ 'Google\'iga sisselogimine ei õnnestunud. Proovi uuesti.', 'Signing in with Google did not work. Try again.' ],
	google_taken: [ 'See Google\'i konto on juba seotud teise Tallinn Racingu kontoga.', 'This Google account is already linked to another Tallinn Racing account.' ],
	need_pass: [ 'Sellel kontol pole salasõna. Tee enne salasõna (Logi välja > Unustasid salasõna?), siis saad Google\'i seose eemaldada.', 'This account has no password. Set one first (Sign out > Forgot your password?), then you can unlink Google.' ],
	server: [ 'Midagi läks valesti', 'Something went wrong' ],
	patrol_wait: [ 'Oota natuke, enne kui järgmise vea märgid.', 'Wait a moment before marking the next fault.' ],
	patrol_day: [ 'Tänaseks aitab märkimisest, puhka natuke. Homme saad jälle.', 'That is enough marking for today, take a break. Tomorrow you can again.' ],
	patrol_full: [ 'Patrull on hetkel täis. Proovi natukese aja pärast uuesti.', 'The patrol is full right now. Try again in a little while.' ],
	patrol_own: [ 'Enda märget ei saa kontrollida.', 'You cannot check your own mark.' ],
};

class ApiError extends Error {

	constructor( code, status = 400 ) { super( code ); this.code = code; this.status = status; }

}

const json = ( data, status = 200 ) => new Response( JSON.stringify( data ), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } } );

// ---------- crypto ----------
const te = new TextEncoder();
const b64 = { enc: buf => btoa( String.fromCharCode( ...new Uint8Array( buf ) ) ), dec: s => Uint8Array.from( atob( s ), c => c.charCodeAt( 0 ) ) };
const hex = buf => [ ...new Uint8Array( buf ) ].map( b => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );
const sha256 = async s => hex( await crypto.subtle.digest( 'SHA-256', te.encode( s ) ) );
const newToken = () => b64.enc( crypto.getRandomValues( new Uint8Array( 32 ) ) ).replace( /\+/g, '-' ).replace( /\//g, '_' ).replace( /=+$/, '' );

async function pbkdf2( password, salt, iterations ) {

	const key = await crypto.subtle.importKey( 'raw', te.encode( password ), 'PBKDF2', false, [ 'deriveBits' ] );
	return new Uint8Array( await crypto.subtle.deriveBits( { name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256 ) );

}

async function hashPassword( password ) {

	const salt = crypto.getRandomValues( new Uint8Array( 16 ) );
	return [ 'pbkdf2', PBKDF2_ITERATIONS, b64.enc( salt ), b64.enc( await pbkdf2( password, salt, PBKDF2_ITERATIONS ) ) ].join( '$' );

}

async function verifyPassword( password, stored ) {

	const [ kind, iterations, salt, hash ] = String( stored ).split( '$' );
	if ( kind !== 'pbkdf2' ) return false;
	const want = b64.dec( hash ), got = await pbkdf2( password, b64.dec( salt ), + iterations );
	let diff = want.length ^ got.length;
	for ( let i = 0; i < got.length; i ++ ) diff |= got[ i ] ^ want[ i % want.length ];
	return diff === 0;

}


// ---------- robot 4: street photos against the game (src/robot.js, opened as /?robot by a user named in ROBOT_USERS) ----------
// The Mapillary token is the worker's secret MAPILLARY_TOKEN: the page never sees it. Results go to D1 (robot_shots,
// robot_targets); the review reads them from there. Tables are made on first use (also migrations/0009_robot.sql).
let robotMade = false;
class RobotStop extends Error { constructor( msg, status ) { super( msg ); this.status = status; } }
async function robotUser( env, request ) {

	const user = await signedIn( env, request );
	const allow = String( env.ROBOT_USERS || '' ).split( ',' ).map( s => s.trim().toLowerCase() ).filter( Boolean );
	if ( ! allow.includes( String( user.username || '' ).toLowerCase() ) ) throw new RobotStop( 'Konto ' + user.username + ' ei ole workeri ROBOT_USERS nimekirjas', 403 );
	if ( ! robotMade ) {

		await env.DB.batch( [
			env.DB.prepare( 'create table if not exists robot_targets (id text primary key, x real, z real, kind text, why text, shots integer, worst real, at integer not null)' ),
			env.DB.prepare( 'create table if not exists robot_shots (img text primary key, target text not null, x real, z real, h real, d real, taken integer, score real, sky real, green real, grey real, lvl text, over real, over_what text, pic text, at integer not null)' ),
			env.DB.prepare( 'create index if not exists robot_shots_target on robot_shots (target)' ),
			env.DB.prepare( 'create table if not exists robot_verdicts (target text primary key, verdict text not null, note text, at integer not null)' ),
		] );
		robotMade = true;

	}

	return user;

}


// ---------- map faults marked by hand (src/devmarks.js in the game, /map/dev): same allow list as the robot ----------
// A mark: where the car stood (x, y, z, yaw), the camera, kind, severity 1..3, a note, a screenshot in R2 (devmarks/<id>.jpg)
// and a state: uus -> parandamisel -> parandatud -> kontrollitud (or vale). Claude reads them from D1 with the Cloudflare connector.
let devMade = false;
// what "Ehita muudatused" on /map/dev/?kiht=views put into the game: a row a press, the newest counts (delete it = the one before is back)
const VIEWS_LIVE = 'create table if not exists views_live (at integer primary key, user text not null, d text not null)';
const DEV_KINDS = [ 'post', 'auto', 'jooned', 'ulekaik', 'viadukt', 'hupe', 'tee', 'hangub', 'hoone', 'objekt', 'muu' ], DEV_STATES = [ 'uus', 'parandamisel', 'parandatud', 'kontrollitud', 'vale' ];
async function devUser( env, request ) {

	const user = await robotUser( env, request );
	if ( ! devMade ) {

		await env.DB.batch( [
			env.DB.prepare( 'create table if not exists devmarks (id text primary key, user text not null, x real not null, y real, z real not null, yaw real, cam text, kind text not null, sev integer not null, note text, state text not null, pic integer not null default 0, src text, ver text, at integer not null, upd integer not null, wide integer not null default 0)' ),
			env.DB.prepare( 'create index if not exists devmarks_state on devmarks (state)' ),
			env.DB.prepare( 'create table if not exists devviews (id text primary key, d text not null, user text not null, upd integer not null)' ),
			env.DB.prepare( VIEWS_LIVE ),
		] );
		devMade = true;

	}

	return user;

}

// ---------- Kaardipatrull (Martin, 14 Dec 2026): every signed-in player marks map faults; all on autopilot, nobody confirms by hand ----------
// XP: 10 for a new mark, 5 for "me too" (a mark within 25 m that shares a tag), +100 to the first marker once 3 different players
// stand behind a mark or the fix run sets it 'parandatud' (paid once, column paid). Checks: a fixed mark near you, "is it fixed?":
// 20 XP; 3 yes = 'kontrollitud', 2 no = back to 'uus'. Patrol XP also goes on the boards 'patrol' and 'patrol.<district>'
// (scores table, car 'patrol', v adds up). The game adds the XP to its own ledger: the answers carry it, and later XP
// (the +100) waits in patrol_xp until GET /api/patrol/me hands it out.
// Load: one mark per 20 s and 60 a day per player, XP for the first 20 sends a day, 2 000 marks an hour over everyone;
// the heat map and the per-district counts come from the edge cache (5 min). ROBOT_USERS have no per-player limits.
const PATROL = { mark: 10, me2: 5, fixed: 100, check: 20, crowd: 3, near: 25, xpDay: 20, perDay: 60, gapMs: 20000, hour: 2000, checksDay: 30 };
const PATROL_KINDS = [ 'post', 'auto', 'jooned', 'ulekaik', 'viadukt', 'hupe', 'tee', 'hangub', 'hoone', 'objekt', 'muu' ];
const PATROL_DISTRICTS = [ 'Kesklinn', 'Põhja-Tallinn', 'Haabersti', 'Kristiine', 'Mustamäe', 'Nõmme', 'Lasnamäe', 'Pirita', 'Viimsi', 'Maardu', 'Rae', 'Saue', 'Harku', 'Keila', 'Paldiski' ];
const districtSlug = d => d.toLowerCase().replace( /õ/g, 'o' ).replace( /ä/g, 'a' ).replace( /ö/g, 'o' ).replace( /ü/g, 'u' ).replace( /[^a-z]/g, '' );
let patrolMade = false;
async function patrolTables( env ) {

	if ( patrolMade ) return;
	await env.DB.batch( [
		env.DB.prepare( 'create table if not exists devmarks (id text primary key, user text not null, x real not null, y real, z real not null, yaw real, cam text, kind text not null, sev integer not null, note text, state text not null, pic integer not null default 0, src text, ver text, at integer not null, upd integer not null, wide integer not null default 0)' ),
		env.DB.prepare( 'create index if not exists devmarks_state on devmarks (state)' ),
		env.DB.prepare( 'create table if not exists devmark_votes (mark text not null, user_id text not null, at integer not null, primary key (mark, user_id))' ),
		env.DB.prepare( 'create table if not exists devmark_checks (mark text not null, user_id text not null, ok integer not null, at integer not null, primary key (mark, user_id))' ),
		env.DB.prepare( 'create table if not exists patrol_xp (id integer primary key autoincrement, user_id text not null, n integer not null, why text not null, mark text, at integer not null, claimed integer not null default 0)' ),
		env.DB.prepare( 'create index if not exists patrol_xp_user on patrol_xp (user_id, claimed)' ),
	] );
	// columns added for the patrol (migrations/0013): who marked it (user id), the district, the +100 paid
	for ( const c of [ 'uid text', 'd text', 'paid integer not null default 0' ] ) { try { await env.DB.prepare( 'alter table devmarks add column ' + c ).run(); } catch { /* already there */ } }
	patrolMade = true;

}

// a counter that does not throw: how many hits on `key` in this window (this one included)
async function bump( env, key, windowMs ) {

	const now = Date.now();
	const row = await env.DB.prepare( 'insert into rate (key, n, reset_at) values (?1, 1, ?2) on conflict (key) do update set n = case when reset_at < ?3 then 1 else n + 1 end, reset_at = case when reset_at < ?3 then ?2 else reset_at end returning n' ).bind( key, now + windowMs, now ).first();
	return row ? row.n : 1;

}

const isRobot = ( env, user ) => String( env.ROBOT_USERS || '' ).split( ',' ).map( s => s.trim().toLowerCase() ).filter( Boolean ).includes( String( user.username || '' ).toLowerCase() );

// patrol XP on the boards: everything, and the district's own (statements, run in the caller's batch)
function patrolBoards( env, uid, n, d, now ) {

	const up = 'insert into scores (user_id, board, car, v, assist, set_at) values (?1, ?2, \'patrol\', ?3, \'\', ?4) on conflict (user_id, board, car) do update set v = scores.v + excluded.v, set_at = excluded.set_at';
	const q = [ env.DB.prepare( up ).bind( uid, 'patrol', n, now ) ];
	if ( d && PATROL_DISTRICTS.includes( d ) ) q.push( env.DB.prepare( up ).bind( uid, 'patrol.' + districtSlug( d ), n, now ) );
	return q;

}

// XP that waits for its player (the +100): on the boards at once, in the game's ledger when GET /api/patrol/me hands it out
function patrolOwe( env, uid, n, why, mark, d, now ) {

	return [ env.DB.prepare( 'insert into patrol_xp (user_id, n, why, mark, at) values (?1, ?2, ?3, ?4, ?5)' ).bind( uid, n, why, mark, now ), ...patrolBoards( env, uid, n, d, now ) ];

}

const tagsOf = k => String( k || 'muu' ).split( ',' ).filter( x => x && x !== 'muu' );

const num = ( v, lo, hi ) => { const n = Number( v ); if ( ! Number.isFinite( n ) || n < lo || n > hi ) throw new ApiError( 'bad_request' ); return n; };

// ---------- helpers ----------
async function body( request ) {

	let j;
	try { j = await request.json(); } catch { throw new ApiError( 'bad_request' ); }
	if ( ! j || typeof j !== 'object' ) throw new ApiError( 'bad_request' );
	return j;

}

const str = ( v, max ) => { if ( typeof v !== 'string' || v.length > max ) throw new ApiError( 'bad_request' ); return v; };

// at most `limit` hits per `windowMs` for a key
async function rateLimit( env, key, limit, windowMs ) {

	const now = Date.now();
	const row = await env.DB.prepare( 'insert into rate (key, n, reset_at) values (?1, 1, ?2) on conflict (key) do update set n = case when reset_at < ?3 then 1 else n + 1 end, reset_at = case when reset_at < ?3 then ?2 else reset_at end returning n' ).bind( key, now + windowMs, now ).first();
	if ( row && row.n > limit ) throw new ApiError( 'rate', 429 );

}

async function issue( env, userId, kind, ttl ) {

	const token = newToken();
	await env.DB.prepare( 'insert into tokens (hash, user_id, kind, expires_at) values (?, ?, ?, ?)' ).bind( await sha256( token ), userId, kind, Date.now() + ttl ).run();
	return token;

}

// the user behind a token of the given kind, or null
async function lookup( env, token, kind ) {

	if ( typeof token !== 'string' || token.length < 20 || token.length > 100 ) return null;
	return env.DB.prepare( 'select u.id, u.email, u.username, u.confirmed, u.google, u.pass = \'google\' as nopass, t.hash from tokens t join users u on u.id = t.user_id where t.hash = ? and t.kind = ? and t.expires_at > ?' ).bind( await sha256( token ), kind, Date.now() ).first();

}

async function signedIn( env, request ) {

	const h = request.headers.get( 'Authorization' ) || '';
	const user = h.startsWith( 'Bearer ' ) ? await lookup( env, h.slice( 7 ), 'session' ) : null;
	if ( ! user ) throw new ApiError( 'auth', 401 );
	return user;

}

// the signed-in user when a valid session comes along, otherwise null (public reads)
async function maybeUser( env, request ) {

	const h = request.headers.get( 'Authorization' ) || '';
	return h.startsWith( 'Bearer ' ) ? lookup( env, h.slice( 7 ), 'session' ) : null;

}

// ---- Paid unlock: every car at once (Martin, 13 Dec 2026) ----
// One Stripe Payment Link (wrangler vars STRIPE_PAY_LINK = its URL, STRIPE_PAY_LINK_ID = plink_...), no Stripe API key in
// the worker: POST /api/pay sends the signed-in player to the link with their user id as client_reference_id, Stripe calls
// POST /api/stripe/hook when the payment is through, and the hook (checked with the secret STRIPE_WEBHOOK_SECRET) writes
// the purchase. The Stripe account sells other things too, so only sessions of this very link count.
// Any of the three missing = the offer is not shown anywhere.
const PAY_PRICE = '1,99 €';   // VAT included; the amount itself lives in Stripe (the link's price), this is what the button says
const payOn = env => !! ( env.STRIPE_PAY_LINK && env.STRIPE_PAY_LINK_ID && env.STRIPE_WEBHOOK_SECRET );
// ---- the daily streak (Martin, 26 Dec 2026): src/streak-core.js holds the rules, the server the days ----
let streaksMade = false;
async function streakRow( env, userId ) {

	// also in migrations/0025_streak.sql
	if ( ! streaksMade ) { await env.DB.prepare( 'create table if not exists streaks (user_id text primary key references users (id) on delete cascade, n integer not null, last integer not null, free integer not null, hi integer not null, at integer not null)' ).run(); streaksMade = true; }
	const row = await env.DB.prepare( 'select n, last, free, hi, at from streaks where user_id = ?' ).bind( userId ).first();
	if ( ! row ) return null;
	// a progress reset by hand (table resets) starts this over too
	let reset = 0; try { const r = await env.DB.prepare( 'select at from resets where user_id = ?' ).bind( userId ).first(); reset = r ? r.at : 0; } catch { /* no such table */ }
	return reset > row.at ? { gone: true } : row;

}

let purchasesMade = false;
async function purchasesTable( env ) {

	if ( purchasesMade ) return;
	// also in migrations/0012_purchases.sql
	await env.DB.prepare( 'create table if not exists purchases (user_id text not null, what text not null, session text not null unique, amount integer, currency text, at integer not null, primary key (user_id, what))' ).run();
	purchasesMade = true;

}
async function paidFor( env, userId ) {

	if ( ! env.STRIPE_PAY_LINK_ID ) return false;
	await purchasesTable( env );
	return !! await env.DB.prepare( "select 1 from purchases where user_id = ? and what = 'cars'" ).bind( userId ).first();

}
// Stripe's signature header: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">[,v1=...]; five minutes of tolerance
async function stripeSigned( secret, header, text, now = Date.now() ) {

	if ( ! secret || typeof header !== 'string' || header.length > 1000 ) return false;
	let t = '';
	const sigs = [];
	for ( const part of header.split( ',' ) ) { const i = part.indexOf( '=' ), k = part.slice( 0, i ).trim(), v = part.slice( i + 1 ).trim(); if ( k === 't' ) t = v; else if ( k === 'v1' ) sigs.push( v ); }
	if ( ! /^\d{9,11}$/.test( t ) || ! sigs.length || Math.abs( now / 1000 - Number( t ) ) > 300 ) return false;
	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey( 'raw', enc.encode( secret ), { name: 'HMAC', hash: 'SHA-256' }, false, [ 'sign' ] );
	const mac = new Uint8Array( await crypto.subtle.sign( 'HMAC', key, enc.encode( t + '.' + text ) ) );
	const hex = [ ...mac ].map( b => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );
	let ok = false;
	for ( const s of sigs ) { if ( s.length !== hex.length ) continue; let d = 0; for ( let i = 0; i < hex.length; i ++ ) d |= s.charCodeAt( i ) ^ hex.charCodeAt( i ); if ( d === 0 ) ok = true; }
	return ok;

}
// public boards can sit in caches for a moment; personal ones never
const board = ( data, personal ) => new Response( JSON.stringify( data ), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': personal ? 'private, no-store' : 'public, max-age=15' } } );

// the driver-aid preset a record was set with; anything else is stored as unknown
const ASSISTS = [ 'easy', 'medium', 'pro', 'custom' ];
const cleanAssist = a => ASSISTS.includes( a ) ? a : '';

const cleanScore = ( j ) => {

	const b = scoreBoard( j.board ), car = j.car, v = j.v;
	if ( ! b || typeof car !== 'string' || ! car || car.length > 20 || typeof v !== 'number' || ! isFinite( v ) || v < b[ 1 ] || v > b[ 2 ] ) throw new ApiError( 'score' );
	return [ j.board, car, Math.round( v * 100 ) / 100, cleanAssist( j.assist ) ];

};

const cleanTime = ( j ) => {

	const track = j.track, car = j.car, ms = j.ms;
	if ( typeof track !== 'string' || ! track || track.length > 40 || isScoreBoard( track ) || typeof car !== 'string' || ! car || car.length > 20 || ! Number.isInteger( ms ) || ms < 5000 || ms > 3600000 ) throw new ApiError( 'time' );
	return [ track, car, ms, cleanAssist( j.assist ) ];

};

// boards whose new bests must come with their recording (Martin, 10 Dec 2026): laps and sprints; street records and the daily
// drive are timed by career.js without one
const needsGhost = track => ! /^(st\.|daily\.)/.test( track );
const B64 = /^[A-Za-z0-9+/]+=*$/;

// a ghost recording (base64 Float32: x, y, z, quaternion every 0.1 s) checked against the time it claims. It cannot prove the
// gates were passed (the server does not know the tracks), but it must be as long as the time (a sprint's off-road penalty
// makes the clock run faster than the recording), stay on the ground's scale of speeds and not jump about (a respawn moves
// the car a little, a few times at most).
function ghostOk( data, ms ) {

	let s;
	try { s = atob( data ); } catch { return false; }
	if ( s.length % 28 || s.length < 56 ) return false;
	const b = new Uint8Array( s.length );
	for ( let i = 0; i < s.length; i ++ ) b[ i ] = s.charCodeAt( i );
	const f = new Float32Array( b.buffer ), n = f.length / 7, secs = ( n - 1 ) * 0.1, t = ms / 1000;
	if ( secs > t + 0.5 || secs < t * 0.55 - 1 ) return false;
	let jumps = 0, path = 0;
	for ( let i = 0; i < f.length; i ++ ) if ( ! isFinite( f[ i ] ) || Math.abs( f[ i ] ) > 1e6 ) return false;
	for ( let i = 1; i < n; i ++ ) {

		const a = ( i - 1 ) * 7, c = i * 7, d = Math.hypot( f[ c ] - f[ a ], f[ c + 2 ] - f[ a + 2 ] );
		if ( d > 12 ) { if ( d > 90 || ++ jumps > 5 ) return false; } else path += d;

	}

	return path >= 40 && path / Math.max( secs, 1 ) <= 95;

}

const cleanPaint = p => Number.isInteger( p ) && p >= 0 && p < 64 ? String( p ) : typeof p === 'string' && /^#[0-9a-fA-F]{6}$/.test( p ) ? p : null;

// keep a checked recording as the player's ghost on the board when it beats their earlier one
async function keepGhost( env, user, track, ms, car, paint, data ) {

	if ( ! env.R2 || ! await has( env, 'ghosts' ) ) return false;
	const r = await env.DB.prepare( 'insert into ghosts (track, user_id, ms, car, set_at, paint) values (?1, ?2, ?3, ?4, ?5, ?6) on conflict (track, user_id) do update set ms = excluded.ms, car = excluded.car, set_at = excluded.set_at, paint = excluded.paint where excluded.ms < ghosts.ms returning ms' ).bind( track, user.id, ms, car, Date.now(), paint ).first();
	if ( r ) await env.R2.put( 'ghosts/' + track + '/' + user.id, data );
	return !! r;

}

// the player's best on a board so far (any car), or null
async function bestOf( env, user, track ) {

	const r = await env.DB.prepare( 'select min(ms) as ms from times where user_id = ? and track = ?' ).bind( user.id, track ).first();
	return r && r.ms !== null ? r.ms : null;

}

const UPSERT_TIME = 'insert into times (user_id, track, car, ms, assist, set_at, pi) values (?1, ?2, ?3, ?4, ?5, ?6, ?7) on conflict (user_id, track, car) do update set ms = excluded.ms, pi = excluded.pi, assist = excluded.assist, set_at = excluded.set_at where excluded.ms < times.ms';
const UPSERT_SCORE = 'insert into scores (user_id, board, car, v, assist, set_at, pi) values (?1, ?2, ?3, ?4, ?5, ?6, ?7) on conflict (user_id, board, car) do update set v = excluded.v, pi = excluded.pi, assist = excluded.assist, set_at = excluded.set_at where excluded.v > scores.v';
// a Boonusklass week or district board: one row per player (any car), always the latest value
const setScore = ( env, uid, b, car, v, assist, now, pi ) => SET_BOARD.test( b )
	? [ env.DB.prepare( 'delete from scores where user_id = ?1 and board = ?2 and car <> ?3' ).bind( uid, b, car ),
		env.DB.prepare( 'insert into scores (user_id, board, car, v, assist, set_at) values (?1, ?2, ?3, ?4, ?5, ?6) on conflict (user_id, board, car) do update set v = excluded.v, assist = excluded.assist, set_at = excluded.set_at' ).bind( uid, b, car, v, assist, now ) ]
	: [ env.DB.prepare( UPSERT_SCORE ).bind( uid, b, classKey( car, pi ), v, assist, now, pi ) ];

// ---- "Your time was beaten" mails (17 Dec 2026, Martin) ----
// The player in first place on a board (any time board: circuits, sprints, street records, the daily drive; any best-value
// score board: jumps, drift, speed, Polt) gets a mail when someone else goes past them. Only to a confirmed address (a
// Google account's is its Gmail), at most one mail a board a day and three a day in all, never once they turned it off.
// Table mailprefs (migrations/0017_mail.sql, also made on first use): on/off, the unsubscribe key, the mail language.
let mailMade = false;
async function mailTable( env ) {

	if ( mailMade ) return;
	await env.DB.prepare( "create table if not exists mailprefs (user_id text primary key references users (id) on delete cascade, beaten integer not null default 1, key text not null, lang text not null default 'et')" ).run();
	mailMade = true;

}

async function mailPrefs( env, uid ) {

	await mailTable( env );
	await env.DB.prepare( 'insert or ignore into mailprefs (user_id, key) values (?, ?)' ).bind( uid, newToken() ).run();
	return env.DB.prepare( 'select beaten, key, lang from mailprefs where user_id = ?' ).bind( uid ).first();

}

// the language a player's mails go out in: the one their game last sent a record in
async function keepLang( env, uid, lang ) {

	try {

		await mailTable( env );
		await env.DB.prepare( "insert into mailprefs (user_id, key, lang) values (?1, ?2, ?3) on conflict (user_id) do update set lang = excluded.lang where mailprefs.lang <> excluded.lang" ).bind( uid, newToken(), lang === 'en' ? 'en' : 'et' ).run();

	} catch { /* not worth failing a record for */ }

}

const fmtMs = ms => { const s = Math.floor( ms / 1000 ); return Math.floor( s / 60 ) + ':' + String( s % 60 ).padStart( 2, '0' ) + ',' + String( Math.floor( ms % 1000 / 10 ) ).padStart( 2, '0' ); };
// a board's name or a shown value as the game sent it; anything odd falls back to `fb`
const cleanLabel = ( s, fb ) => typeof s === 'string' && s.length > 0 && s.length <= 60 && ! /[\u0000-\u001f<>]/.test( s ) ? s : fb;

// who is first on a board right now (best per player, any car): { user_id, best, email, username, confirmed } or null
const firstOnTimes = ( env, track ) => env.DB.prepare( 'select t.user_id, min(t.ms) as best, u.email, u.username, u.confirmed from times t join users u on u.id = t.user_id where t.track = ? group by t.user_id order by best asc limit 1' ).bind( track ).first();
const firstOnScores = ( env, b ) => env.DB.prepare( 'select s.user_id, max(s.v) as best, u.email, u.username, u.confirmed from scores s join users u on u.id = s.user_id where s.board = ? group by s.user_id order by best desc limit 1' ).bind( b ).first();

async function beatenMail( env, was, by, board, shown, name, link, origin ) {

	try {

		if ( ! was.confirmed ) return;
		const p = await mailPrefs( env, was.user_id );
		if ( ! p || ! p.beaten ) return;
		await rateLimit( env, 'beaten:' + was.user_id + ':' + board, 1, 86400000 );
		await rateLimit( env, 'beaten:' + was.user_id, 3, 86400000 );
		const kind = board.startsWith( 'st.' ) ? 'beaten' : isScoreBoard( board ) ? 'beaten_score' : 'beaten_time';
		const unsub = origin + '/api/unsub?u=' + encodeURIComponent( was.user_id ) + '&k=' + p.key;
		await sendMail( env, kind, p.lang, was.email, link, origin, { street: name, board: name, by, time: shown }, unsub );

	} catch { /* over a limit: no mail */ }

}

async function foundOf( env, id ) {

	const { results } = await env.DB.prepare( 'select kind, k from found where user_id = ? order by k' ).bind( id ).all();
	const of = k => results.filter( r => r.kind === k ).map( r => r.k );
	return { views: of( 'view' ), tokens: of( 'token' ), fuel: of( 'fuel' ), more: { food: of( 'food' ), photo: of( 'photo' ), secret: of( 'secret' ), wash: of( 'wash' ), charge: of( 'charge' ) } };

}

// the xp and ghosts tables (migration 0005) may not be there yet: the boards then work without levels and ghosts.
// Checked once per isolate (a miss is checked again after a minute, so applying the migration takes effect quickly).
let tablesAt = 0, tables = null;
async function has( env, name ) {

	if ( ! tables || ( ! tables.has( 'xp' ) && Date.now() - tablesAt > 60000 ) ) {

		const { results } = await env.DB.prepare( "select name from sqlite_master where type = 'table' and name in ('xp', 'ghosts')" ).all();
		tables = new Set( results.map( r => r.name ) ); tablesAt = Date.now();

	}

	return tables.has( name );

}

// ---- Player emblems (14 Dec 2026, src/emblem.js): "s,x,y,k,r,rrggbb,f" layers joined by ';', at most 24 ----
const EMBLEM_LAYER = /^(\d{1,3}),(\d{1,3}),(\d{1,3}),(\d{1,3}),(\d{1,3}),[0-9a-f]{6},[01]$/;
const emblemOk = c => {

	if ( typeof c !== 'string' || ! c || c.length > 800 ) return false;
	const L = c.split( ';' );
	return L.length <= 24 && L.every( l => { const m = EMBLEM_LAYER.exec( l ); return m && + m[ 1 ] < 223 && + m[ 2 ] <= 256 && + m[ 3 ] <= 256 && + m[ 4 ] >= 10 && + m[ 4 ] <= 250 && + m[ 5 ] < 360; } );

};
// ---- Achievements (src/achievements.js, 20 Dec 2026): one digit (0..3) per achievement, up to three shown on the profile, a title ----
const ACH_N = 211, ACH_RE = /^[0-3]{200,400}$/;
let achMade = false;
async function achTable( env ) {

	if ( achMade ) return;
	await env.DB.prepare( 'create table if not exists achievements (user_id text primary key references users (id) on delete cascade, t text not null, pins text not null, title integer not null, updated_at integer not null)' ).run();
	achMade = true;

}
const achMax = ( a, b ) => { let s = ''; for ( let i = 0; i < Math.max( a.length, b.length ); i ++ ) s += Math.max( + a[ i ] || 0, + b[ i ] || 0 ); return s; };
// what others see of it
function achPublic( r ) {

	if ( ! r ) return null;
	const n = k => r.t.split( k ).length - 1;
	return { pins: r.pins ? r.pins.split( ',' ).map( Number ).map( q => [ q, + r.t[ q - 1 ] || 0 ] ) : [], title: r.title, gold: n( '3' ), silver: n( '2' ), bronze: n( '1' ) };

}

// What a player's page shows of their save (src/profile-page.js, 23 Dec 2026): driving numbers and nothing else. The save also holds
// settings, the number plate and where the car stood last: a new number is named here one by one, never the save passed on.
const PROFILE_COUNTS = [ 'smash', 'tree', 'parked', 'house', 'shelter', 'sink', 'roof', 'roll', 'cam', 'vmax' ];
function profileStats( data ) {

	let S; try { S = JSON.parse( data ); } catch { return null; }
	if ( ! S || typeof S !== 'object' ) return null;
	const get = k => { try { return JSON.parse( S[ k ][ 1 ] ); } catch { return null; } };
	const n = ( v, max = 1e9 ) => typeof v === 'number' && Number.isFinite( v ) && v > 0 ? Math.min( max, Math.round( v * 10 ) / 10 ) : 0;
	const id = v => typeof v === 'string' && /^[a-z0-9]{1,20}$/.test( v );
	const L = get( 'life' ) || {}, A = ( get( 'ach' ) || {} ).c || {}, Q = ( get( 'achs' ) || {} ).cars || {}, D = get( 'distDone' );
	const c = {}; for ( const k of PROFILE_COUNTS ) if ( n( A[ k ] ) ) c[ k ] = n( A[ k ] );
	return {
		km: n( L.km ), races: n( L.races ), ms: n( L.ms, 1e12 ),
		cars: Object.entries( Q ).filter( q => id( q[ 0 ] ) && n( q[ 1 ] ) >= 1 ).map( q => [ q[ 0 ], n( q[ 1 ] ) ] ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 5 ),
		c, orders: n( ( get( 'cour' ) || {} ).n ), streak: n( ( get( 'bk' ) || {} ).bs ) / 1000, dist: Array.isArray( D ) ? Math.min( 99, D.length ) : 0,
	};

}

let emblemMade = false;
async function emblemTable( env ) {

	if ( emblemMade ) return;
	await env.DB.prepare( 'create table if not exists emblems (user_id text primary key references users (id) on delete cascade, code text not null, updated_at integer not null)' ).run();
	emblemMade = true;

}

// ---- Benchmark: the board of devices (src/bench.js, 15 Dec 2026) ----
// A device = a browser's anonymous id (telemetry.js pid). One row per device, graphics level and benchmark version: its best
// run. The points are counted here from the frame rates, the level and the pixels (the same sum as bench.js `points`), so a
// client cannot simply send a number; the frame rates themselves are taken on trust (it is a toy board, nothing is won).
const BENCH_VER = 1, BENCH_K = [ 0.35, 0.5, 0.65, 0.85, 1, 1.3 ];
// the drives of src/bench.js `BENCH_ROUTES` by their version: 1 Sõpruse pst (90 s; the performance floor reads this one only), 2 Läbi linna (290 s, 24 Dec 2026)
const BENCH_VERS = [ 1, 2 ];
const benchPoints = ( avg, low, tier, px ) => Math.round( ( 0.75 * avg + 0.25 * low ) * BENCH_K[ tier ] * Math.sqrt( Math.max( 0.1, px / 2073600 ) ) * 100 );
let benchMade = false;
async function benchTable( env ) {

	if ( benchMade ) return;
	// also in migrations/0016_bench.sql
	await env.DB.batch( [
		env.DB.prepare( 'create table if not exists bench (pid text not null, tier integer not null, ver integer not null, user_id text, dev text not null, gpu text not null, w integer not null, h integer not null, hz integer, avg real not null, low real not null, p99 real, js real, gpums real, calls integer, tris integer, stalls integer, pts integer not null, car text, at integer not null, primary key (pid, tier, ver))' ),
		env.DB.prepare( 'create index if not exists bench_board on bench (ver, tier, pts desc)' ),
		// every run, not only a device's best: the before / after of each engine step, and the run's hitch list (bench.js `hit`)
		env.DB.prepare( 'create table if not exists bench_run (id integer primary key autoincrement, pid text not null, tier integer not null, ver integer not null, dev text, gpu text, w integer, h integer, hz integer, avg real, low real, p99 real, js real, gpums real, calls integer, tris integer, stalls integer, pts integer, car text, hit text, at integer not null)' ),
	] );
	benchMade = true;

}

// the account's save (src/cloudsave.js): one JSON object per account, { key: [ changed at, value ] }; also migrations/0019_saves.sql
let savesMade = false;
async function savesTable( env ) {

	if ( savesMade ) return;
	await env.DB.prepare( 'create table if not exists saves (user_id text primary key, data text not null, updated_at integer not null)' ).run();
	savesMade = true;

}

let prefsMade = false;
async function prefsTable( env ) {

	if ( prefsMade ) return;
	await env.DB.prepare( 'create table if not exists prefs (user_id text primary key, data text not null, updated_at integer not null)' ).run();
	prefsMade = true;

}

// the level column of a board query, or a zero when there is no xp table
const xpCols = ( on, alias ) => on ? [ ', coalesce(x.total, 0) as xp', ` left join xp x on x.user_id = ${alias}.user_id` ] : [ ', 0 as xp', '' ];

const session = async ( env, user ) => ( { token: await issue( env, user.id, 'session', SESSION_TTL ), username: user.username, email: user.email } );

// ---------- Google ----------
// The game sends the player to Google and gets an ID token back in the address (#id_token=...), then posts it here.
// Only the client id is needed (wrangler var GOOGLE_CLIENT_ID), no secret: the token is checked against Google's public keys.
const b64url = s => Uint8Array.from( atob( s.replace( /-/g, '+' ).replace( /_/g, '/' ) ), c => c.charCodeAt( 0 ) );
let gKeys = null, gKeysAt = 0;
async function googleKeys( fresh ) {

	if ( ! gKeys || fresh || Date.now() - gKeysAt > 3600000 ) {

		const r = await fetch( 'https://www.googleapis.com/oauth2/v3/certs' );
		if ( ! r.ok ) throw new ApiError( 'google', 502 );
		gKeys = ( await r.json() ).keys || []; gKeysAt = Date.now();

	}

	return gKeys;

}

// the claims of a Google ID token made for this game and this sign-in ( nonce ), or an error
async function googleClaims( env, idToken, nonce ) {

	const bad = () => new ApiError( 'google', 401 );
	if ( ! env.GOOGLE_CLIENT_ID || typeof idToken !== 'string' || idToken.length > 4000 || typeof nonce !== 'string' || nonce.length < 16 || nonce.length > 100 ) throw bad();
	const part = idToken.split( '.' );
	if ( part.length !== 3 ) throw bad();
	let head, c;
	try { const td = new TextDecoder(); head = JSON.parse( td.decode( b64url( part[ 0 ] ) ) ); c = JSON.parse( td.decode( b64url( part[ 1 ] ) ) ); } catch { throw bad(); }
	if ( head.alg !== 'RS256' ) throw bad();
	let jwk = ( await googleKeys() ).find( k => k.kid === head.kid );
	if ( ! jwk && Date.now() - gKeysAt > 60000 ) jwk = ( await googleKeys( true ) ).find( k => k.kid === head.kid );   // Google changed its keys
	if ( ! jwk ) throw bad();
	const key = await crypto.subtle.importKey( 'jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, [ 'verify' ] );
	let ok = false;
	try { ok = await crypto.subtle.verify( 'RSASSA-PKCS1-v1_5', key, b64url( part[ 2 ] ), te.encode( part[ 0 ] + '.' + part[ 1 ] ) ); } catch { ok = false; }
	const now = Date.now() / 1000;
	if ( ! ok || ( c.iss !== 'https://accounts.google.com' && c.iss !== 'accounts.google.com' ) || c.aud !== env.GOOGLE_CLIENT_ID || ! ( c.exp > now - 30 ) || c.nonce !== nonce ) throw bad();
	if ( typeof c.sub !== 'string' || ! c.sub || typeof c.email !== 'string' || ( c.email_verified !== true && c.email_verified !== 'true' ) ) throw bad();
	const email = c.email.trim().toLowerCase();
	if ( ! EMAIL.test( email ) || email.length > 330 ) throw bad();
	return { sub: c.sub, email };

}

// a free user name made from the email address, or '' when nothing simple is free
async function suggestName( env, email ) {

	let base = email.split( '@' )[ 0 ].replace( /[^A-Za-z0-9_.-]/g, '' ).slice( 0, 16 );
	if ( base.length < 3 ) base = 'driver';
	for ( const tail of [ '', '1', '2', '7', '47', '99' ] ) {

		const name = base + tail;
		if ( ! await env.DB.prepare( 'select 1 from users where username_lower = ?' ).bind( name.toLowerCase() ).first() ) return name;

	}

	return '';

}

// ---------- routes ----------
// Anonymous game events (src/telemetry.js) into Workers Analytics Engine, dataset tallinn_racing_events.
// One data point per event: index = random player id; blobs = event, a, b, country, city, device, input, lang, session;
// doubles = n, v; blob10 = an optional longer text e[5] (dip: everything about the drop in one point, 14 Dec 2026). Free plan: 100 000 data points a day; past that writes are dropped, nothing is billed.
const clip = ( x, n = 60 ) => String( x ?? '' ).slice( 0, n );
async function events( request, env ) {

	let j;
	try { j = await request.json(); } catch { return new Response( null, { status: 400 } ); }
	if ( ! env.EV || ! j || ! Array.isArray( j.ev ) ) return new Response( null, { status: 204 } );
	const cf = request.cf || {};
	const pid = clip( j.pid, 16 ) || 'anon';
	const base = [ clip( cf.country, 4 ), clip( cf.city, 40 ), clip( j.device, 10 ), clip( j.input, 10 ), clip( j.lang, 4 ), clip( j.sid, 12 ) ];
	for ( const e of j.ev.slice( 0, 60 ) ) {

		if ( ! Array.isArray( e ) || typeof e[ 0 ] !== 'string' ) continue;
		const n = + e[ 3 ], v = + e[ 4 ];
		const blobs = [ clip( e[ 0 ], 20 ), clip( e[ 1 ] ), clip( e[ 2 ] ), ...base ];
		if ( typeof e[ 5 ] === 'string' && e[ 5 ] ) blobs.push( clip( e[ 5 ], 160 ) );
		env.EV.writeDataPoint( { indexes: [ pid ], blobs, doubles: [ Number.isFinite( n ) ? n : 0, Number.isFinite( v ) ? v : 0 ] } );

	}

	return new Response( null, { status: 204 } );

}

const routes = {

	// ---- Live city (multiplayer stage 2, worker/live.js) ----
	// the WebSocket: the lobby picks the room (a friend's ?room=, else the fullest with space), the room takes the socket
	async 'GET /api/live'( request, env, ctx, ip ) {

		if ( ! env.LOBBY || ! env.ROOM ) throw new ApiError( 'not_found', 404 );
		if ( request.headers.get( 'Upgrade' ) !== 'websocket' ) throw new ApiError( 'bad_request', 426 );
		const url = new URL( request.url ), o = request.headers.get( 'Origin' );
		if ( o && o !== url.origin && ! /^https?:\/\/localhost(:\d+)?$/.test( o ) ) throw new ApiError( 'bad_request', 403 );
		await rateLimit( env, 'live:' + ip, 40, 600000 );
		const lobby = env.LOBBY.get( env.LOBBY.idFromName( 'lobby' ) );
		const P = await lobby.pick( url.searchParams.get( 'room' ) );
		if ( P.paused ) return json( { code: 'live_paused', until: P.until }, 503 );
		const to = new URL( url ); to.pathname = '/room'; to.search = '?room=' + P.room;
		return env.ROOM.get( env.ROOM.idFromName( P.room ) ).fetch( new Request( to, request ) );

	},

	// how many drive live right now (the menu): kept 20 s at the edge, so the menu costs the lobby next to nothing
	async 'GET /api/live/count'( request, env, ctx ) {

		if ( ! env.LOBBY ) return json( { n: 0, off: true } );
		const url = new URL( request.url ), ck = new Request( url.origin + '/api/live/count' ), hit = await caches.default.match( ck );
		if ( hit ) return hit;
		const r = await env.LOBBY.get( env.LOBBY.idFromName( 'lobby' ) ).count();
		const res = new Response( JSON.stringify( { n: r.n, rooms: r.rooms, level: r.level, until: r.until } ), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=20' } } );
		ctx.waitUntil( caches.default.put( ck, res.clone() ) );
		return res;

	},

	// who drives live right now and where (the menu's Live linn page and its map, 15 Dec 2026, Martin: "show who is online and
	// put them on the map"): every room's signed-in players, kept 15 s at the edge like the count
	async 'GET /api/live/who'( request, env, ctx ) {

		if ( ! env.LOBBY || ! env.ROOM ) return json( { n: 0, players: [], off: true } );
		const url = new URL( request.url ), ck = new Request( url.origin + '/api/live/who' ), hit = await caches.default.match( ck );
		if ( hit ) return hit;
		const L = await env.LOBBY.get( env.LOBBY.idFromName( 'lobby' ) ).roomNames();
		// rooms (15 Dec 2026, the Live linn page lists them): each room's head count and its signed-in drivers
		const names = ( L.rooms || [] ).slice( 0, 20 );
		const lists = await Promise.all( names.map( r => env.ROOM.get( env.ROOM.idFromName( r ) ).roster().catch( () => null ) ) );
		const rooms = names.map( ( id, i ) => { const R = lists[ i ], P = Array.isArray( R ) ? R : R ? R.players : []; return { id, n: R && ! Array.isArray( R ) ? R.n : P.length, cap: CAP, players: P.map( p => ( { ...p, room: id } ) ) }; } );
		const players = rooms.flatMap( r => r.players ).slice( 0, 300 );
		const res = new Response( JSON.stringify( { n: players.length, level: L.level, until: L.until, players, rooms } ), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=15' } } );
		ctx.waitUntil( caches.default.put( ck, res.clone() ) );
		return res;

	},

	// robot 4: which targets are done and judged
	async 'GET /api/robot/state'( request, env ) {

		await robotUser( env, request );
		const done = await env.DB.prepare( 'select id from robot_targets' ).all();
		const v = await env.DB.prepare( 'select target, verdict from robot_verdicts' ).all();
		return json( { done: done.results.map( r => r.id ), verdicts: Object.fromEntries( v.results.map( r => [ r.target, r.verdict ] ) ) } );

	},

	// robot 4: Mapillary's images in a small box (lon0,lat0,lon1,lat1), passed through with the worker's token
	async 'GET /api/robot/mly'( request, env ) {

		await robotUser( env, request );
		if ( ! env.MAPILLARY_TOKEN ) throw new RobotStop( 'Workeril puudub saladus MAPILLARY_TOKEN', 503 );
		const b = String( new URL( request.url ).searchParams.get( 'bbox' ) || '' ).split( ',' ).map( Number );
		if ( b.length !== 4 || b.some( v => ! Number.isFinite( v ) ) || b[ 2 ] - b[ 0 ] > 0.02 || b[ 3 ] - b[ 1 ] > 0.02 || b[ 2 ] <= b[ 0 ] || b[ 3 ] <= b[ 1 ] ) throw new ApiError( 'bad_request' );
		const fields = 'id,captured_at,computed_geometry,computed_compass_angle,camera_type,is_pano,camera_parameters,width,height,thumb_1024_url,sequence,computed_rotation';
		const q = new URLSearchParams( { access_token: env.MAPILLARY_TOKEN, fields, bbox: b.join( ',' ), limit: '400' } );
		const r = await fetch( 'https://graph.mapillary.com/images?' + q );
		if ( ! r.ok ) return json( { code: 'mly', error: 'Mapillary ' + r.status }, 502 );
		const j = await r.json();
		return json( { data: j.data || [] } );

	},

	// robot 4: one photo (a thumb URL from /api/robot/mly), fetched here so the page can read its pixels
	async 'GET /api/robot/img'( request, env ) {

		await robotUser( env, request );
		let u;
		try { u = new URL( new URL( request.url ).searchParams.get( 'u' ) || '' ); } catch { throw new ApiError( 'bad_request' ); }
		if ( u.protocol !== 'https:' || ! /(^|\.)(fbcdn\.net|mapillary\.com)$/.test( u.hostname ) ) throw new ApiError( 'bad_request' );
		const r = await fetch( u.toString() );
		if ( ! r.ok ) return new Response( 'photo ' + r.status, { status: 502 } );
		return new Response( r.body, { headers: { 'Content-Type': r.headers.get( 'content-type' ) || 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } } );

	},

	// Mapillary for the junction builder (scripts/signals, 25 Dec 2026): what stands in one box, read with the worker's token.
	// A job is a row of `mly_jobs` that only the account's owner can write (D1, no route does): a random 32 hex id, a box, an end
	// time. The id opens that box and nothing else, read only. k = features (signs and lights Mapillary placed), images, det (what
	// it saw on one image), pic (one image's pixels).
	async 'GET /api/mly/job'( request, env ) {

		const q = new URL( request.url ).searchParams, id = String( q.get( 'id' ) || '' ), k = q.get( 'k' ), img = String( q.get( 'img' ) || '' );
		if ( ! /^[0-9a-f]{32}$/.test( id ) || ( ( k === 'det' || k === 'pic' ) && ! /^\d{5,20}$/.test( img ) ) ) throw new ApiError( 'bad_request' );
		if ( ! env.MAPILLARY_TOKEN ) throw new RobotStop( 'Workeril puudub saladus MAPILLARY_TOKEN', 503 );
		const job = await env.DB.prepare( 'select x0, y0, x1, y1 from mly_jobs where id = ?1 and until > ?2' ).bind( id, Date.now() ).first();
		if ( ! job ) throw new ApiError( 'not_found', 404 );
		const ask = async ( path, p ) => {

			const r = await fetch( 'https://graph.mapillary.com/' + path + '?' + new URLSearchParams( { access_token: env.MAPILLARY_TOKEN, ...p } ) );
			if ( ! r.ok ) throw new RobotStop( 'Mapillary ' + r.status, 502 );
			return r.json();

		};
		// a part of the job's box (sub = x0,y0,x1,y1): Mapillary refuses or cuts short a box with much in it
		const box = () => {

			const b = q.get( 'sub' ) ? q.get( 'sub' ).split( ',' ).map( Number ) : [ job.x0, job.y0, job.x1, job.y1 ];
			if ( b.length !== 4 || b.some( v => ! Number.isFinite( v ) ) || b[ 0 ] < job.x0 || b[ 1 ] < job.y0 || b[ 2 ] > job.x1 || b[ 3 ] > job.y1 || b[ 0 ] >= b[ 2 ] || b[ 1 ] >= b[ 3 ] ) throw new ApiError( 'bad_request' );
			return b.join( ',' );

		};
		if ( k === 'features' ) return json( { data: ( await ask( 'map_features', { bbox: box(), limit: '2000', fields: 'id,object_value,object_type,geometry,aligned_direction,first_seen_at,last_seen_at,images', ...( /^[a-z0-9,-]{3,300}$/.test( q.get( 'v' ) || '' ) ? { object_values: q.get( 'v' ) } : {} ) } ) ).data || [] } );
		if ( k === 'images' ) return json( { data: ( await ask( 'images', { bbox: box(), limit: String( Math.min( 2000, Math.max( 1, Number( q.get( 'n' ) ) || 2000 ) ) ), fields: 'id,captured_at,computed_geometry,computed_compass_angle,is_pano,sequence', ...( /^\d{4}-\d\d-\d\d$/.test( q.get( 'from' ) || '' ) ? { start_captured_at: q.get( 'from' ) + 'T00:00:00Z' } : {} ) } ) ).data || [] } );
		if ( k !== 'det' && k !== 'pic' ) throw new ApiError( 'bad_request' );
		const im = await ask( img, { fields: 'geometry,computed_geometry,thumb_2048_url' + ( k === 'det' ? ',captured_at,sequence,is_pano,computed_compass_angle,computed_rotation,computed_altitude,camera_parameters,camera_type,width,height' : '' ) } ), c = ( im.computed_geometry || im.geometry || {} ).coordinates || [];
		if ( ! ( c[ 0 ] >= job.x0 && c[ 0 ] <= job.x1 && c[ 1 ] >= job.y0 && c[ 1 ] <= job.y1 ) ) throw new ApiError( 'not_found', 404 );
		if ( k === 'det' ) { // what the photo shows, with the camera's place, turn and lens (the picture's own address stays here)

			const { thumb_2048_url, id: _, ...pose } = im;
			return json( { data: ( await ask( img + '/detections', { fields: 'id,value,geometry' } ) ).data || [], pose } );

		}
		const u = new URL( im.thumb_2048_url || '' );
		if ( u.protocol !== 'https:' || ! /(^|\.)(fbcdn\.net|mapillary\.com)$/.test( u.hostname ) ) throw new ApiError( 'not_found', 404 );
		const r = await fetch( u.toString() );
		if ( ! r.ok ) throw new RobotStop( 'photo ' + r.status, 502 );
		return new Response( r.body, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' } } );

	},

	// robot 4: one photo's result (scores, what stands over the camera, the side by side picture as a JPEG data URL)
	async 'POST /api/robot/shot'( request, env ) {

		await robotUser( env, request );
		const j = await body( request );
		const pic = j.pic == null ? null : str( j.pic, 400000 );
		if ( pic && ! pic.startsWith( 'data:image/jpeg;base64,' ) ) throw new ApiError( 'bad_request' );
		await env.DB.prepare( 'insert or replace into robot_shots (img, target, x, z, h, d, taken, score, sky, green, grey, lvl, over, over_what, pic, at) values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)' ).bind(
			str( String( j.img ), 30 ), str( j.target, 40 ), num( j.x, -1e5, 1e5 ), num( j.z, -1e5, 1e5 ), num( j.h, -1, 361 ), num( j.d, 0, 1000 ), num( j.taken, 0, 1e14 ),
			num( j.score, 0, 10 ), num( j.sky, 0, 10 ), num( j.green, 0, 10 ), num( j.grey, 0, 10 ), str( j.lvl, 10 ), j.over == null ? null : num( j.over, 0, 100 ), j.overWhat == null ? null : str( j.overWhat, 120 ), pic, Date.now() ).run();
		return json( { ok: true } );

	},

	// robot 4: a target is done (its photos sent, or none to be had)
	async 'POST /api/robot/target'( request, env ) {

		await robotUser( env, request );
		const j = await body( request );
		await env.DB.prepare( 'insert or replace into robot_targets (id, x, z, kind, why, shots, worst, at) values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)' ).bind(
			str( j.id, 40 ), num( j.x, -1e5, 1e5 ), num( j.z, -1e5, 1e5 ), str( j.kind, 20 ), str( j.why, 400 ), num( j.shots, 0, 50 ), j.worst == null ? null : num( j.worst, 0, 10 ), Date.now() ).run();
		return json( { ok: true } );

	},


	// map faults: may this account mark them (the game shows the key and the pause button only then)
	async 'GET /api/dev/me'( request, env ) {

		const user = await devUser( env, request );
		return json( { ok: true, username: user.username } );

	},

	// map faults: a new one, with its screenshot. Every signed-in player (Kaardipatrull); a fault already marked close by with a
	// shared tag becomes a "me too" on that one instead (no second row, no picture kept). The answer carries the XP it earned.
	async 'POST /api/dev/mark'( request, env ) {

		const user = await signedIn( env, request );
		await patrolTables( env );
		const robot = isRobot( env, user ), j = await body( request ), now = Date.now();
		// one or more tags: kinds [ ... ] or kind 'a,b'; stored as a comma list in DEV_KINDS order
		const want = new Set( ( Array.isArray( j.kinds ) ? j.kinds.slice( 0, 12 ) : String( j.kind == null ? '' : j.kind ).split( ',' ) ).map( k => String( k ).trim() ) );
		const kind = DEV_KINDS.filter( k => want.has( k ) ).join( ',' ) || 'muu';
		const x = num( j.x, -1e5, 1e5 ), z = num( j.z, -1e5, 1e5 ), d = PATROL_DISTRICTS.includes( j.d ) ? j.d : null;
		if ( ! robot ) {

			if ( await bump( env, 'pm.all', 3600000 ) > PATROL.hour ) throw new ApiError( 'patrol_full', 503 );
			if ( await bump( env, 'pm.gap:' + user.id, PATROL.gapMs ) > 1 ) throw new ApiError( 'patrol_wait', 429 );
			if ( await bump( env, 'pm.day:' + user.id, 86400000 ) > PATROL.perDay ) throw new ApiError( 'patrol_day', 429 );

		}

		const earn = async n => robot || await bump( env, 'pm.xp:' + user.id, 86400000 ) <= PATROL.xpDay ? n : 0;

		// already known? the nearest open mark within 25 m that shares a tag ('muu' alone never merges). Martin's own marks always stand alone.
		const tags = tagsOf( kind );
		let dup = null;
		if ( ! robot && tags.length ) {

			const r = await env.DB.prepare( "select id, kind, uid, user, d, paid, x, z from devmarks where state in ('uus', 'parandamisel') and x between ?1 and ?2 and z between ?3 and ?4 limit 60" ).bind( x - PATROL.near, x + PATROL.near, z - PATROL.near, z + PATROL.near ).all();
			dup = r.results.map( m => ( { m, r: Math.hypot( m.x - x, m.z - z ) } ) ).filter( o => o.r <= PATROL.near && tagsOf( o.m.kind ).some( k => tags.includes( k ) ) ).sort( ( a, b ) => a.r - b.r ).map( o => o.m )[ 0 ] || null;

		}

		if ( dup ) {

			if ( dup.uid === user.id || dup.user === user.username ) return json( { ok: true, id: dup.id, dup: true, own: true, xp: 0 } );
			const v = await env.DB.prepare( 'insert or ignore into devmark_votes (mark, user_id, at) values (?1, ?2, ?3)' ).bind( dup.id, user.id, now ).run();
			if ( ! v.meta || ! v.meta.changes ) return json( { ok: true, id: dup.id, dup: true, again: true, xp: 0 } );
			const xp = await earn( PATROL.me2 ), q = xp ? patrolBoards( env, user.id, xp, d || dup.d, now ) : [];
			const c = await env.DB.prepare( 'select count(*) as n from devmark_votes where mark = ?' ).bind( dup.id ).first();
			const n = 1 + ( c ? c.n : 0 );
			if ( n >= PATROL.crowd && ! dup.paid && dup.uid ) {

				const p = await env.DB.prepare( 'update devmarks set paid = 1 where id = ? and paid = 0' ).bind( dup.id ).run();
				if ( p.meta && p.meta.changes ) q.push( ...patrolOwe( env, dup.uid, PATROL.fixed, 'crowd', dup.id, dup.d, now ) );

			}

			if ( q.length ) await env.DB.batch( q );
			return json( { ok: true, id: dup.id, dup: true, n, xp } );

		}

		const id = Date.now().toString( 36 ) + '-' + [ ...crypto.getRandomValues( new Uint8Array( 3 ) ) ].map( b => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );
		let pic = 0;
		if ( j.pic != null && env.R2 ) {

			const p = str( j.pic, robot ? 900000 : 220000 ); // a player's picture is a 960 px JPEG, ~80..150 kB
			if ( ! p.startsWith( 'data:image/jpeg;base64,' ) ) throw new ApiError( 'bad_request' );
			await env.R2.put( 'devmarks/' + id + '.jpg', b64.dec( p.slice( 23 ) ), { httpMetadata: { contentType: 'image/jpeg' } } );
			pic = 1;

		}

		const xp = await earn( PATROL.mark );
		await env.DB.batch( [
			env.DB.prepare( 'insert into devmarks (id, user, x, y, z, yaw, cam, kind, sev, note, state, pic, src, ver, at, upd, wide, uid, d) values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?15, ?16, ?17, ?18)' ).bind(
				id, user.username, x, j.y == null ? null : num( j.y, -1e3, 1e3 ), z, j.yaw == null ? null : num( j.yaw, -10, 10 ),
				j.cam == null ? null : str( JSON.stringify( j.cam ), 400 ), kind, Math.round( num( j.sev == null ? 2 : j.sev, 1, 3 ) ), robot ? str( j.note == null ? '' : String( j.note ), 2000 ) : '', // players: quick tags only, no free text
				'uus', pic, str( j.src == null ? 'mäng' : String( j.src ), 20 ), j.ver == null ? null : str( String( j.ver ), 40 ), now, j.wide === 0 ? 0 : 1, user.id, d ),
			...( xp ? patrolBoards( env, user.id, xp, d, now ) : [] ),
		] );
		return json( { ok: true, id, xp } );

	},

	// Kaardipatrull: XP waiting for this player (+100 for a fault fixed or backed by 3 players), handed out once, and their numbers
	async 'GET /api/patrol/me'( request, env ) {

		const user = await signedIn( env, request );
		await patrolTables( env );
		const now = Date.now();
		// marks the fix run set 'parandatud' (straight in D1, or on /map/dev) are paid here, once
		const fixed = await env.DB.prepare( "select id, d from devmarks where uid = ? and paid = 0 and state in ('parandatud', 'kontrollitud')" ).bind( user.id ).all();
		for ( const m of fixed.results ) {

			const p = await env.DB.prepare( 'update devmarks set paid = 1 where id = ? and paid = 0' ).bind( m.id ).run();
			if ( p.meta && p.meta.changes ) await env.DB.batch( patrolOwe( env, user.id, PATROL.fixed, 'fixed', m.id, m.d, now ) );

		}

		const [ O, M, V, C ] = await env.DB.batch( [
			env.DB.prepare( 'update patrol_xp set claimed = 1 where user_id = ? and claimed = 0 returning n, why' ).bind( user.id ),
			env.DB.prepare( "select count(*) as n, sum(state in ('parandatud', 'kontrollitud')) as fixed from devmarks where uid = ?" ).bind( user.id ),
			env.DB.prepare( 'select count(*) as n from devmark_votes where user_id = ?' ).bind( user.id ),
			env.DB.prepare( 'select count(*) as n from devmark_checks where user_id = ?' ).bind( user.id ),
		] );
		const m = M.results[ 0 ] || {};
		return json( { owed: O.results.map( r => ( { n: r.n, why: r.why } ) ), marks: m.n || 0, fixed: m.fixed || 0, votes: ( V.results[ 0 ] || {} ).n || 0, checks: ( C.results[ 0 ] || {} ).n || 0 } );

	},

	// Kaardipatrull's public picture: open faults on a 50 m grid, and per district how many are open and how many wait for a check.
	// Computed at most once in 5 minutes per data centre (edge cache), never per player.
	async 'GET /api/patrol/heat'( request, env, ctx ) {

		const url = new URL( request.url ), cache = caches.default, ck = new Request( url.origin + '/api/patrol/heat?v=1' );
		const hit = await cache.match( ck );
		if ( hit ) return hit;
		await patrolTables( env );
		const [ H, D ] = await env.DB.batch( [
			env.DB.prepare( "select cast(round(x / 50) as integer) as cx, cast(round(z / 50) as integer) as cz, count(*) as n from devmarks where state in ('uus', 'parandamisel') group by cx, cz order by n desc limit 2500" ),
			env.DB.prepare( 'select d, state, count(*) as n from devmarks group by d, state' ),
		] );
		const dist = {}, tot = { open: 0, fixed: 0, check: 0, all: 0 };
		for ( const r of D.results ) {

			const k = r.d || '', o = dist[ k ] || ( dist[ k ] = { open: 0, check: 0, fixed: 0 } );
			if ( r.state === 'uus' || r.state === 'parandamisel' ) { o.open += r.n; tot.open += r.n; }
			if ( r.state === 'parandatud' ) { o.check += r.n; tot.check += r.n; }
			if ( r.state === 'parandatud' || r.state === 'kontrollitud' ) { o.fixed += r.n; tot.fixed += r.n; }
			tot.all += r.n;

		}

		delete dist[ '' ];
		const res = new Response( JSON.stringify( { cell: 50, cells: H.results.map( r => [ r.cx, r.cz, r.n ] ), dist, tot, at: Date.now() } ), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' } } );
		ctx.waitUntil( cache.put( ck, res.clone() ) );
		return res;

	},

	// Kaardipatrull's check tasks: fixed faults near (x, z) this player did not mark and has not checked yet (no pictures, no notes)
	async 'GET /api/patrol/tasks'( request, env ) {

		const user = await signedIn( env, request );
		await patrolTables( env );
		const u = new URL( request.url ).searchParams, x = num( u.get( 'x' ) || 0, -1e5, 1e5 ), z = num( u.get( 'z' ) || 0, -1e5, 1e5 ), d = u.get( 'd' );
		const inD = PATROL_DISTRICTS.includes( d );
		const r = await env.DB.prepare( `select id, x, z, yaw, kind, d from devmarks where state = 'parandatud' and (uid is null or uid != ?1) and user != ?2 and id not in (select mark from devmark_checks where user_id = ?1)${inD ? ' and d = ?5' : ''} order by (x - ?3) * (x - ?3) + (z - ?4) * (z - ?4) limit 8` ).bind( user.id, user.username, x, z, ...( inD ? [ d ] : [] ) ).all();
		return json( { tasks: r.results } );

	},

	// Kaardipatrull: "is it fixed?" at a fixed fault. 3 yes = 'kontrollitud', 2 no = back to 'uus' for the next fix run.
	async 'POST /api/patrol/check'( request, env ) {

		const user = await signedIn( env, request );
		await patrolTables( env );
		const j = await body( request ), id = str( j.id, 40 ), ok = j.ok ? 1 : 0, now = Date.now();
		const m = await env.DB.prepare( 'select id, uid, user, d, state from devmarks where id = ?' ).bind( id ).first();
		if ( ! m ) throw new ApiError( 'not_found', 404 );
		if ( m.uid === user.id || m.user === user.username ) throw new ApiError( 'patrol_own', 403 );
		if ( m.state !== 'parandatud' ) return json( { ok: true, xp: 0, state: m.state } );
		const v = await env.DB.prepare( 'insert or ignore into devmark_checks (mark, user_id, ok, at) values (?1, ?2, ?3, ?4)' ).bind( id, user.id, ok, now ).run();
		if ( ! v.meta || ! v.meta.changes ) return json( { ok: true, xp: 0, state: m.state, again: true } );
		const xp = isRobot( env, user ) || await bump( env, 'pc.day:' + user.id, 86400000 ) <= PATROL.checksDay ? PATROL.check : 0;
		const c = await env.DB.prepare( 'select sum(ok) as yes, sum(1 - ok) as no from devmark_checks where mark = ?' ).bind( id ).first();
		let state = m.state;
		if ( c && c.yes >= 3 ) state = 'kontrollitud'; else if ( c && c.no >= 2 ) state = 'uus';
		const q = xp ? patrolBoards( env, user.id, xp, m.d, now ) : [];
		if ( state !== m.state ) q.push( env.DB.prepare( 'update devmarks set state = ?1, upd = ?2 where id = ?3' ).bind( state, now, id ) );
		if ( state === 'uus' ) q.push( env.DB.prepare( 'delete from devmark_checks where mark = ?' ).bind( id ) ); // the next fix is checked afresh
		if ( q.length ) await env.DB.batch( q );
		return json( { ok: true, xp, state } );

	},

	// map faults: all of them (newest first), without the pictures
	// Map health (migrations/0018, scripts/health/store.mjs): the map agents read their results here with plain curl; they
	// write through the D1 connector. Nothing private: squares, finds and the day's score.
	async 'GET /api/map/health'( request, env ) {

		const u = new URL( request.url ), det = ( u.searchParams.get( 'd' ) || '' ).slice( 0, 24 );
		if ( det === 'verdicts' ) return json( { rows: ( await env.DB.prepare( 'select key, det, verdict, why, day from map_verdicts' ).all() ).results } );
		if ( ! /^[a-z0-9-]+$/.test( det ) ) throw new ApiError( 'bad_request', 400 );
		return json( { rows: ( await env.DB.prepare( 'select key, x, z, at, rev, city, n, data from map_squares where det = ?' ).bind( det ).all() ).results } );

	},

	// writes: scripts/health/store.mjs with the key that lives in D1 itself (table map_kv, k = 'key': whoever can read the
	// database with the D1 connector may write map health; the key is in no file and no variable)
	async 'POST /api/map/health'( request, env ) {

		const key = ( request.headers.get( 'Authorization' ) || '' ).replace( /^Bearer\s+/i, '' );
		const row = await env.DB.prepare( "select v from map_kv where k = 'key'" ).first();
		if ( ! row || ! key || key.length < 24 || key !== row.v ) throw new ApiError( 'bad_request', 403 );
		const j = await request.json(), st = [], now = Date.now(), out = { ok: true };
		const det = String( j.det || '' );
		if ( j.rows && ! /^[a-z0-9-]{1,24}$/.test( det ) ) throw new ApiError( 'bad_request', 400 );
		for ( const r of ( j.rows || [] ).slice( 0, 400 ) ) st.push( env.DB.prepare( 'insert into map_squares (det, key, x, z, at, rev, city, n, data) values (?,?,?,?,?,?,?,?,?) on conflict (det, key) do update set x = excluded.x, z = excluded.z, at = excluded.at, rev = excluded.rev, city = excluded.city, n = excluded.n, data = excluded.data' )
			.bind( det, String( r.key ).slice( 0, 40 ), + r.x || 0, + r.z || 0, String( r.at || '' ).slice( 0, 30 ), r.rev ? String( r.rev ).slice( 0, 16 ) : null, r.city ? String( r.city ).slice( 0, 70 ) : null, r.n | 0, String( r.data ).slice( 0, 60000 ) ) );
		for ( const v of ( j.verdicts || [] ).slice( 0, 400 ) ) st.push( env.DB.prepare( 'insert into map_verdicts (key, det, verdict, why, day) values (?,?,?,?,?) on conflict (key) do update set det = excluded.det, verdict = excluded.verdict, why = excluded.why, day = excluded.day' )
			.bind( String( v.key ).slice( 0, 40 ), v.det ? String( v.det ).slice( 0, 24 ) : null, String( v.verdict ).slice( 0, 24 ), String( v.why || '' ).slice( 0, 4000 ), String( v.day || '' ).slice( 0, 12 ) ) );
		if ( j.score ) { const c = j.score; st.push( env.DB.prepare( 'insert or replace into map_score (day, at, rev, tested_km, clean_km, total_km, city_km, places, squares, squares_all, extra) values (?,?,?,?,?,?,?,?,?,?,?)' )
			.bind( String( c.day ).slice( 0, 10 ), new Date( now ).toISOString(), c.rev ? String( c.rev ).slice( 0, 16 ) : null, + c.tested_km || 0, + c.clean_km || 0, + c.total_km || 0, + c.city_km || 0, c.places | 0, c.squares | 0, c.squares_all | 0, JSON.stringify( c.extra || {} ).slice( 0, 8000 ) ) ); }
		for ( let i = 0; i < st.length; i += 90 ) await env.DB.batch( st.slice( i, i + 90 ) );
		// the lease: one run at a time ships map changes; a holder silent for 150 min has gone
		if ( j.lease ) {

			const h = String( j.lease.holder || '' ).slice( 0, 60 ), cur = await env.DB.prepare( 'select holder, what, at from map_lease where id = 1' ).first();
			if ( j.lease.release ) { if ( cur && cur.holder === h ) await env.DB.prepare( 'delete from map_lease where id = 1' ).run(); out.lease = null; }
			else if ( cur && cur.holder !== h && now - cur.at < 150 * 60e3 ) { out.ok = false; out.lease = cur; }
			else { await env.DB.prepare( 'insert or replace into map_lease (id, holder, what, at) values (1, ?, ?, ?)' ).bind( h, String( j.lease.what || '' ).slice( 0, 200 ), now ).run(); out.lease = { holder: h, at: now }; }

		}

		out.written = st.length;
		return json( out );

	},

	async 'GET /api/map/score'( request, env ) {

		const r = await env.DB.batch( [ env.DB.prepare( 'select * from map_score order by day desc limit 90' ), env.DB.prepare( 'select holder, what, at from map_lease where id = 1' ),
			env.DB.prepare( 'select det, count(*) c, sum(n) n, max(at) at from map_squares group by det' ) ] );
		return json( { days: r[ 0 ].results, lease: r[ 1 ].results[ 0 ] || null, detectors: r[ 2 ].results } );

	},

	async 'GET /api/dev/marks'( request, env ) {

		await devUser( env, request );
		const r = await env.DB.prepare( 'select id, user, x, y, z, yaw, cam, kind, sev, note, state, pic, src, ver, at, upd, wide from devmarks order by at desc limit 2000' ).all();
		return json( { marks: r.results } );

	},

	// the viewpoint review on /map/dev/?kiht=views (src/devviews.js): Martin's corrections, one row a viewpoint. id: its index in
	// src/poi-data.json, or n<time> for a new one; d: JSON { st, x, z, a, m, cam, aim: [ x, z, h ] each (the camera's start, the middle of its curve, its end, what it looks at), name, note }; no d = taken back
	async 'GET /api/dev/views'( request, env ) {

		await devUser( env, request );
		const r = await env.DB.prepare( 'select id, d, upd from devviews' ).all();
		const l = await env.DB.prepare( 'select at, d from views_live order by at desc limit 1' ).first();
		return json( { views: r.results.map( q => ( { id: q.id, upd: q.upd, d: JSON.parse( q.d ) } ) ), live: l ? { at: l.at, ...JSON.parse( l.d ) } : null } );

	},

	async 'POST /api/dev/view'( request, env ) {

		const user = await devUser( env, request ), j = await body( request ), id = str( j.id, 24 );
		if ( ! /^(\d{1,3}|n\d{1,16})$/.test( id ) ) throw new ApiError( 'bad_request' );
		if ( ! j.d ) { await env.DB.prepare( 'delete from devviews where id = ?' ).bind( id ).run(); return json( { ok: true } ); }
		const n = v => { v = Number( v ); if ( ! Number.isFinite( v ) || Math.abs( v ) > 200000 ) throw new ApiError( 'bad_request' ); return Math.round( v * 10 ) / 10; };
		const q = j.d, d = {};
		if ( [ 'ok', 'muuda', 'kustuta' ].includes( q.st ) ) d.st = q.st;
		if ( q.x != null && q.z != null ) { d.x = n( q.x ); d.z = n( q.z ); }
		for ( const k of [ 'a', 'm', 'cam', 'aim' ] ) if ( Array.isArray( q[ k ] ) && q[ k ].length === 3 ) d[ k ] = q[ k ].map( n );
		if ( q.name ) d.name = str( String( q.name ), 60 );
		if ( q.note ) d.note = str( String( q.note ), 2000 );
		await env.DB.prepare( 'insert into devviews (id, d, user, upd) values (?1, ?2, ?3, ?4) on conflict (id) do update set d = ?2, user = ?3, upd = ?4' ).bind( id, JSON.stringify( d ), user.username, Date.now() ).run();
		return json( { ok: true } );

	},

	// the viewpoints into the game: the page sends every changed point worked out in full (src/devviews.js `built`); a new one gets the first
	// free index from 48 up and keeps it for good, for players' found lists go by the index
	async 'POST /api/dev/publish'( request, env ) {

		const user = await devUser( env, request ), j = await body( request );
		if ( ! Array.isArray( j.list ) || j.list.length > 64 ) throw new ApiError( 'bad_request' );
		const n = v => { if ( typeof v !== 'number' || ! Number.isFinite( v ) || Math.abs( v ) > 200000 ) throw new ApiError( 'bad_request' ); return Math.round( v * 10 ) / 10; };
		const p3 = a => { if ( ! Array.isArray( a ) || a.length !== 3 ) throw new ApiError( 'bad_request' ); return a.map( n ); };
		const l = await env.DB.prepare( 'select d from views_live order by at desc limit 1' ).first(), was = l ? JSON.parse( l.d ) : {}, ids = was.ids || {}, list = [];
		for ( const q of j.list ) {

			const id = str( String( ( q && q.id ) ?? '' ), 24 ), o = {};
			if ( /^\d{1,2}$/.test( id ) && + id < 48 ) o.i = + id;
			else if ( /^n\d{1,16}$/.test( id ) ) { if ( ids[ id ] === undefined ) { const k = Math.max( 47, ...Object.values( ids ) ) + 1; if ( k > 63 ) throw new ApiError( 'bad_request' ); ids[ id ] = k; } o.i = ids[ id ]; }
			else throw new ApiError( 'bad_request' );
			o.id = id;
			if ( q.name ) o.name = str( String( q.name ), 60 );
			if ( q.x != null ) { o.x = n( q.x ); o.z = n( q.z ); }
			if ( q.off ) o.off = true;
			if ( q.a ) for ( const k of [ 'a', 'm', 'b', 'aim' ] ) o[ k ] = p3( q[ k ] );
			list.push( o );

		}
		const at = Date.now(), d = { list, ids };
		await env.DB.prepare( 'insert into views_live (at, user, d) values (?1, ?2, ?3)' ).bind( at, user.username, JSON.stringify( d ) ).run();
		return json( { ok: true, live: { at, ...d } } );

	},

	// what the game reads at its start (src/modes.js load)
	async 'GET /api/views'( request, env ) {

		// never cached: a hit in the edge cache went out with the zone's own max-age of 4 hours, and a press of the button must show at the next start
		let l = null; try { l = await env.DB.prepare( 'select at, d from views_live order by at desc limit 1' ).first(); } catch { /* nothing published yet */ }
		return new Response( JSON.stringify( l ? { at: l.at, list: JSON.parse( l.d ).list } : { at: 0, list: [] } ), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } } );

	},

	// map faults: change the state (and the note, if one comes along)
	async 'POST /api/dev/state'( request, env ) {

		await devUser( env, request );
		const j = await body( request );
		if ( ! DEV_STATES.includes( j.state ) ) throw new ApiError( 'bad_request' );
		const id = str( j.id, 40 );
		if ( j.note != null ) await env.DB.prepare( 'update devmarks set state = ?1, note = ?2, upd = ?3 where id = ?4' ).bind( j.state, str( String( j.note ), 2000 ), Date.now(), id ).run();
		else await env.DB.prepare( 'update devmarks set state = ?1, upd = ?2 where id = ?3' ).bind( j.state, Date.now(), id ).run();
		return json( { ok: true } );

	},

	// map faults: one screenshot (not public: the allow list again)
	async 'GET /api/dev/pic'( request, env ) {

		await devUser( env, request );
		const id = str( new URL( request.url ).searchParams.get( 'id' ) || '', 40 );
		const o = env.R2 ? await env.R2.get( 'devmarks/' + id + '.jpg' ) : null;
		if ( ! o ) return new Response( 'not found', { status: 404 } );
		return new Response( o.body, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } } );

	},

	'POST /api/ev': events,

	async 'POST /api/signup'( request, env, ctx, ip, origin ) {

		const j = await body( request );
		const username = str( j.username, 40 ).trim(), email = str( j.email, 330 ).trim().toLowerCase(), password = str( j.password, 200 );
		if ( ! USERNAME.test( username ) ) throw new ApiError( 'username' );
		if ( ! EMAIL.test( email ) ) throw new ApiError( 'email' );
		if ( password.length < 8 ) throw new ApiError( 'password' );
		await rateLimit( env, 'signup:' + ip, 6, 3600000 );

		// accounts that were never confirmed give their name and email back after two days
		await env.DB.prepare( 'delete from users where confirmed = 0 and created_at < ?' ).bind( Date.now() - CONFIRM_TTL ).run();

		const lower = username.toLowerCase();
		const mine = await env.DB.prepare( 'select id, confirmed from users where email = ?' ).bind( email ).first();
		if ( mine && mine.confirmed ) throw new ApiError( 'email_taken', 409 );
		const other = await env.DB.prepare( 'select id from users where username_lower = ?' ).bind( lower ).first();
		if ( other && ( ! mine || other.id !== mine.id ) ) throw new ApiError( 'username_taken', 409 );

		const pass = await hashPassword( password );
		let id = mine && mine.id;
		if ( id ) {

			// signing up again before confirming: the newest name and password win, old links stop working
			await env.DB.batch( [
				env.DB.prepare( 'update users set username = ?, username_lower = ?, pass = ? where id = ?' ).bind( username, lower, pass, id ),
				env.DB.prepare( "delete from tokens where user_id = ? and kind = 'confirm'" ).bind( id ),
			] );

		} else {

			id = crypto.randomUUID();
			try { await env.DB.prepare( 'insert into users (id, email, username, username_lower, pass, created_at) values (?, ?, ?, ?, ?, ?)' ).bind( id, email, username, lower, pass, Date.now() ).run(); } catch { throw new ApiError( 'username_taken', 409 ); }

		}

		const token = await issue( env, id, 'confirm', CONFIRM_TTL );
		if ( ! await sendMail( env, 'confirm', j.lang, email, origin + '/#confirm=' + token, origin ) ) throw new ApiError( 'mail', 502 );
		return json( { status: 'confirm' } );

	},

	// the link in the email opens the game with #confirm=token, and the game posts the token here
	async 'POST /api/confirm'( request, env ) {

		const j = await body( request );
		const user = await lookup( env, j.token, 'confirm' );
		if ( ! user ) throw new ApiError( 'link', 410 );
		await env.DB.batch( [
			env.DB.prepare( 'update users set confirmed = 1 where id = ?' ).bind( user.id ),
			env.DB.prepare( 'delete from tokens where hash = ?' ).bind( user.hash ),
		] );
		return json( await session( env, user ) );

	},

	async 'POST /api/login'( request, env, ctx, ip ) {

		const j = await body( request );
		const email = str( j.email, 330 ).trim().toLowerCase(), password = str( j.password, 200 );
		await rateLimit( env, 'login:' + ip, 12, 600000 );
		await rateLimit( env, 'login:' + email, 12, 600000 );
		const user = await env.DB.prepare( 'select id, email, username, pass, confirmed from users where email = ?' ).bind( email ).first();
		if ( ! user || ! await verifyPassword( password, user.pass ) ) throw new ApiError( 'credentials', 401 );
		if ( ! user.confirmed ) throw new ApiError( 'unconfirmed', 403 );
		return json( await session( env, user ) );

	},

	// what the game needs to know before it draws the sign-in form
	async 'GET /api/config'( request, env ) {

		return new Response( JSON.stringify( { google: env.GOOGLE_CLIENT_ID || '', pay: payOn( env ) ? PAY_PRICE : '' } ), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' } } );

	},

	// Signing in with Google. A Google account seen before signs in; one with the email of an existing account is joined to it;
	// a new one first picks a user name (the game asks and posts the same token again with `username`).
	async 'POST /api/google'( request, env, ctx, ip ) {

		const j = await body( request );
		await rateLimit( env, 'google:' + ip, 30, 600000 );
		const g = await googleClaims( env, j.id_token, j.nonce );
		let user = await env.DB.prepare( 'select id, email, username from users where google = ?' ).bind( g.sub ).first();
		if ( user ) return json( await session( env, user ) );

		const mine = await env.DB.prepare( 'select id, email, username, confirmed from users where email = ?' ).bind( g.email ).first();
		if ( mine && mine.confirmed ) {

			await env.DB.prepare( 'update users set google = ? where id = ?' ).bind( g.sub, mine.id ).run();
			return json( await session( env, mine ) );

		}

		// an account with this email that was never confirmed may be somebody else's try: Google's word on the address wins
		if ( j.username === undefined || j.username === null ) return json( { need: 'username', suggest: await suggestName( env, g.email ) } );
		const username = str( j.username, 40 ).trim(), lower = username.toLowerCase();
		if ( ! USERNAME.test( username ) ) throw new ApiError( 'username' );
		const other = await env.DB.prepare( 'select id from users where username_lower = ?' ).bind( lower ).first();
		if ( other && ( ! mine || other.id !== mine.id ) ) throw new ApiError( 'username_taken', 409 );
		if ( mine ) await env.DB.prepare( 'delete from users where id = ? and confirmed = 0' ).bind( mine.id ).run();
		const id = crypto.randomUUID();
		try { await env.DB.prepare( "insert into users (id, email, username, username_lower, pass, confirmed, google, created_at) values (?, ?, ?, ?, 'google', 1, ?, ?)" ).bind( id, g.email, username, lower, g.sub, Date.now() ).run(); } catch { throw new ApiError( 'username_taken', 409 ); }
		return json( await session( env, { id, username, email: g.email } ) );

	},

	// a signed-in account (email + password) joins a Google account, whatever its email: later Google sign-ins land here
	async 'POST /api/google/link'( request, env, ctx, ip ) {

		const user = await signedIn( env, request );
		const j = await body( request );
		await rateLimit( env, 'glink:' + ip, 20, 600000 );
		const g = await googleClaims( env, j.id_token, j.nonce );
		const other = await env.DB.prepare( 'select id from users where google = ?' ).bind( g.sub ).first();
		if ( other && other.id !== user.id ) throw new ApiError( 'google_taken', 409 );
		await env.DB.prepare( 'update users set google = ? where id = ?' ).bind( g.sub, user.id ).run();
		return json( { ok: true, google: true } );

	},

	// drops the Google link; an account made with Google has no password and would be locked out, so it must set one first
	async 'POST /api/google/unlink'( request, env ) {

		const user = await signedIn( env, request );
		if ( user.nopass ) throw new ApiError( 'need_pass', 409 );
		await env.DB.prepare( 'update users set google = null where id = ?' ).bind( user.id ).run();
		return json( { ok: true, google: false } );

	},

	async 'POST /api/logout'( request, env ) {

		const user = await signedIn( env, request );
		await env.DB.prepare( 'delete from tokens where hash = ?' ).bind( user.hash ).run();
		return json( { ok: true } );

	},

	async 'GET /api/me'( request, env ) {

		const user = await signedIn( env, request );
		// a progress reset done by hand (table resets, made on first use): the game wipes the device's progress once
		await env.DB.prepare( 'create table if not exists resets (user_id text primary key, at integer not null)' ).run();
		const r = await env.DB.prepare( 'select at from resets where user_id = ?' ).bind( user.id ).first();
		return json( { username: user.username, email: user.email, google: !! user.google, password: ! user.nopass, reset: r ? r.at : 0, paid: await paidFor( env, user.id ), renameAt: await renameAt( env, user.id ) } );

	},

	// the game was opened by a signed-in player: counts the day once (Tallinn's clock). `fresh` says this call counted it: only then is there XP
	async 'POST /api/streak'( request, env ) {

		const user = await signedIn( env, request );
		await rateLimit( env, 'streak:' + user.id, 120, 3600000 );
		const now = Date.now(), today = streakDayOf( now ), row = await streakRow( env, user.id ), gone = !! ( row && row.gone ), s = streakStep( gone ? null : row, today );
		if ( s.fresh ) {

			// two tabs at once: the row changes for the first one only
			const r = await env.DB.prepare( 'insert into streaks (user_id, n, last, free, hi, at) values (?1, ?2, ?3, ?4, ?5, ?6) on conflict (user_id) do update set n = excluded.n, last = excluded.last, free = excluded.free, hi = excluded.hi, at = excluded.at where streaks.last < excluded.last or ?7 = 1' ).bind( user.id, s.n, s.last, s.free, s.hi, now, gone ? 1 : 0 ).run();
			if ( ! ( r.meta && r.meta.changes ) ) { const q = await streakRow( env, user.id ); return json( { ...streakStep( q, today ), today } ); }

		}
		return json( { ...s, today } );

	},

	async 'POST /api/forgot'( request, env, ctx, ip, origin ) {

		const j = await body( request );
		const email = str( j.email, 330 ).trim().toLowerCase();
		if ( ! EMAIL.test( email ) ) throw new ApiError( 'email' );
		await rateLimit( env, 'forgot:' + ip, 5, 3600000 );
		await rateLimit( env, 'forgot:' + email, 3, 3600000 );
		const user = await env.DB.prepare( 'select id from users where email = ?' ).bind( email ).first();
		if ( user ) {

			await env.DB.prepare( "delete from tokens where user_id = ? and kind = 'reset'" ).bind( user.id ).run();
			const token = await issue( env, user.id, 'reset', RESET_TTL );
			ctx.waitUntil( sendMail( env, 'reset', j.lang, email, origin + '/api/reset?lang=' + ( j.lang === 'en' ? 'en' : 'et' ) + '&token=' + token, origin ) );

		}

		return json( { ok: true } );

	},

	// the record mails' off switch (link in every mail, and List-Unsubscribe one-click). GET shows the state and a button,
	// so a link scanner opening the page changes nothing; POST without `on` (the one-click) turns them off, on=1 back on.
	async 'GET /api/unsub'( request, env ) {

		const r = await unsubRow( env, new URL( request.url ) );
		return new Response( unsubPage( r ), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' } } );

	},

	async 'POST /api/unsub'( request, env, ctx, ip ) {

		await rateLimit( env, 'unsub:' + ip, 30, 3600000 );
		const url = new URL( request.url ), r = await unsubRow( env, url );
		if ( ! r ) throw new ApiError( 'link', 410 );
		const on = url.searchParams.get( 'on' ) === '1' ? 1 : 0;
		await env.DB.prepare( 'update mailprefs set beaten = ? where user_id = ?' ).bind( on, r.user_id ).run();
		return json( { ok: true, on: !! on } );

	},

	async 'GET /api/reset'( request ) {

		const u = new URL( request.url );
		return new Response( resetPage( u.searchParams.get( 'lang' ) === 'en' ? 'en' : 'et' ), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' } } );

	},

	async 'POST /api/reset'( request, env, ctx, ip ) {

		const j = await body( request );
		const password = str( j.password, 200 );
		if ( password.length < 8 ) throw new ApiError( 'password' );
		await rateLimit( env, 'reset:' + ip, 10, 3600000 );
		const user = await lookup( env, j.token, 'reset' );
		if ( ! user ) throw new ApiError( 'link', 410 );
		// the link came by email, so the address is confirmed as well; every old session and link is dropped
		await env.DB.batch( [
			env.DB.prepare( 'update users set pass = ?, confirmed = 1 where id = ?' ).bind( await hashPassword( password ), user.id ),
			env.DB.prepare( 'delete from tokens where user_id = ?' ).bind( user.id ),
		] );
		return json( { ok: true } );

	},

	// a finished lap or sprint: the best time per player, track and car is kept
	async 'POST /api/times'( request, env, ctx, ip, origin ) {

		const user = await signedIn( env, request );
		const j = await body( request );
		const [ track, car, ms, assist ] = cleanTime( j );
		await rateLimit( env, 'times:' + user.id, 120, 3600000 );
		// who was first on this board before this time (they get a mail if it goes past them)
		const was = await firstOnTimes( env, track );
		// a new best on a lap or sprint board goes on the board only with a recording that holds up (it becomes the ghost)
		let data = null;
		if ( needsGhost( track ) ) {

			const mine = await bestOf( env, user, track );
			if ( mine === null || ms < mine ) {

				data = typeof j.data === 'string' && j.data.length <= 1200000 && B64.test( j.data ) ? j.data : null;
				if ( ! data || ! ghostOk( data, ms ) ) return json( { ok: false, why: 'ghost' } );

			}

		}

		await piColumns( env );
		await env.DB.prepare( UPSERT_TIME ).bind( user.id, track, classKey( car, cleanPi( j.pi, car ) ), ms, assist, Date.now(), cleanPi( j.pi, car ) ).run();
		const kept = data ? await keepGhost( env, user, track, ms, car, cleanPaint( j.paint ), data ) : false;
		ctx.waitUntil( keepLang( env, user.id, j.lang ) );
		if ( was && was.user_id !== user.id && ms < was.best ) {

			// a lap or sprint with a kept ghost: the mail's button opens the event against the new leader's ghost
			const link = kept ? origin + '/?ghost=' + encodeURIComponent( track + '~' + user.username ) : origin + '/';
			const fb = track.startsWith( 'st.' ) ? track.slice( 3 ).replace( /\.(a|b)$/, '' ) : track;
			ctx.waitUntil( beatenMail( env, was, user.username, track, fmtMs( ms ), cleanLabel( j.name, cleanLabel( j.street, fb ) ), link, origin ) );

		}

		return json( { ok: true, kept } );

	},

	// a jump, a drift combo or a speed camera record: the best value per player, board and car is kept
	async 'POST /api/score'( request, env, ctx, ip, origin ) {

		const user = await signedIn( env, request );
		const j = await body( request );
		const [ b, car, v, assist ] = cleanScore( j );
		await rateLimit( env, 'score:' + user.id, 300, 3600000 );
		// boards that hold the latest value (Boonusklass week and districts) do not mail: they go down as well as up
		const was = SET_BOARD.test( b ) ? null : await firstOnScores( env, b );
		await piColumns( env );
		await env.DB.batch( setScore( env, user.id, b, car, v, assist, Date.now(), cleanPi( j.pi, car ) ) );
		ctx.waitUntil( keepLang( env, user.id, j.lang ) );
		if ( was && was.user_id !== user.id && v > was.best ) ctx.waitUntil( beatenMail( env, was, user.username, b, cleanLabel( j.shown, String( v ) ), cleanLabel( j.name, b ), origin + '/', origin ) );
		return json( { ok: true } );

	},

	// viewpoints (19) and TLN tokens (100) a player has found: the lists only grow, the server answers with the full lists
	async 'POST /api/found'( request, env ) {

		const user = await signedIn( env, request );
		const j = await body( request );
		await rateLimit( env, 'found:' + user.id, 60, 3600000 );
		const ok = ( a, max ) => Array.isArray( a ) ? [ ...new Set( a.filter( i => Number.isInteger( i ) && i >= 0 && i < max ) ) ].slice( 0, max ) : [];
		const now = Date.now(), q = [];
		for ( const k of ok( j.views, 64 ) ) q.push( env.DB.prepare( 'insert or ignore into found (user_id, kind, k, found_at) values (?, ?, ?, ?)' ).bind( user.id, 'view', k, now ) );
		for ( const k of ok( j.tokens, 512 ) ) q.push( env.DB.prepare( 'insert or ignore into found (user_id, kind, k, found_at) values (?, ?, ?, ?)' ).bind( user.id, 'token', k, now ) );
		// fuel stations: the key is a place on the map (src/fuel-stations.js), at most 256 of them
		const fuel = Array.isArray( j.fuel ) ? [ ...new Set( j.fuel.filter( i => Number.isInteger( i ) && Math.abs( i ) < 16777216 ) ) ].slice( 0, 256 ) : [];
		for ( const k of fuel ) q.push( env.DB.prepare( 'insert or ignore into found (user_id, kind, k, found_at) values (?, ?, ?, ?)' ).bind( user.id, 'fuel', k, now ) );
		// career.js (Dec 2026): food places (a map key like the stations, at most 512) and viewpoint photos (index)
		const more = j.more && typeof j.more === 'object' ? j.more : {};
		// a place on the map west of x -20 km (Paldiski, Keila-Joa) has a negative key; an index (photo, secret: top 64) never has
		const keys = ( a, max, top ) => Array.isArray( a ) ? [ ...new Set( a.filter( i => Number.isInteger( i ) && i < top && i > ( top > 64 ? - top : - 1 ) ) ) ].slice( 0, max ) : [];
		for ( const k of keys( more.food, 512, 16777216 ) ) q.push( env.DB.prepare( 'insert or ignore into found (user_id, kind, k, found_at) values (?, ?, ?, ?)' ).bind( user.id, 'food', k, now ) );
		for ( const k of keys( more.photo, 64, 64 ) ) q.push( env.DB.prepare( 'insert or ignore into found (user_id, kind, k, found_at) values (?, ?, ?, ?)' ).bind( user.id, 'photo', k, now ) );
		// secret cars found on the map (src/secret.js SPOTS index)
		for ( const k of keys( more.secret, 64, 64 ) ) q.push( env.DB.prepare( 'insert or ignore into found (user_id, kind, k, found_at) values (?, ?, ?, ?)' ).bind( user.id, 'secret', k, now ) );
		// car washes (src/wash.js): a map key like the stations
		for ( const k of keys( more.wash, 256, 16777216 ) ) q.push( env.DB.prepare( 'insert or ignore into found (user_id, kind, k, found_at) values (?, ?, ?, ?)' ).bind( user.id, 'wash', k, now ) );
		// EV charging stations (src/charge-stations.js): a map key like the stations
		for ( const k of keys( more.charge, 512, 16777216 ) ) q.push( env.DB.prepare( 'insert or ignore into found (user_id, kind, k, found_at) values (?, ?, ?, ?)' ).bind( user.id, 'charge', k, now ) );
		if ( q.length ) await env.DB.batch( q );
		return json( { ok: true, ...await foundOf( env, user.id ) } );

	},

	async 'GET /api/found'( request, env ) {

		const user = await signedIn( env, request );
		return board( await foundOf( env, user.id ), true );

	},

	// records the player set on this device before signing in; bad entries are skipped, not fatal
	async 'POST /api/sync'( request, env ) {

		const user = await signedIn( env, request );
		const j = await body( request );
		const T = Array.isArray( j.times ) ? j.times.slice( 0, 200 ) : [], S = Array.isArray( j.scores ) ? j.scores.slice( 0, 200 ) : [];
		await rateLimit( env, 'sync:' + user.id, 30, 3600000 );
		await piColumns( env );
		const now = Date.now(), q = [];
		// a time that would be a new best on a lap or sprint board needs its recording: those come back in `need`
		const need = [], mineQ = T.length ? ( await env.DB.prepare( 'select track, min(ms) as ms from times where user_id = ? group by track' ).bind( user.id ).all() ).results : [];
		const mine = new Map( mineQ.map( r => [ r.track, r.ms ] ) );
		for ( const e of T ) {

			try {

				if ( ! e || typeof e !== 'object' ) continue;
				const c = cleanTime( e ), m = mine.get( c[ 0 ] );
				if ( needsGhost( c[ 0 ] ) && ( m === undefined || c[ 2 ] < m ) ) { if ( need.length < 40 ) need.push( c[ 0 ] ); continue; }
				q.push( env.DB.prepare( UPSERT_TIME ).bind( user.id, ...c, now, cleanPi( e.pi, c[ 1 ] ) ) );

			} catch { /* skip */ }

		}

		for ( const e of S ) { try { if ( e && typeof e === 'object' ) { const [ b, car, v, a ] = cleanScore( e ); q.push( ...setScore( env, user.id, b, car, v, a, now, cleanPi( e.pi, car ) ) ); } } catch { /* skip */ } }
		if ( q.length ) await env.DB.batch( q );
		return json( { ok: true, n: q.length, need } );

	},

	// XP: a device adds what it earned since its last sync. A real player earns about 3 000 XP an hour (src/xp.js), so
	// one call adds at most what could be earned since the last one (4 XP a second, plus 2 000 for races and finds,
	// up to a day's worth); the first sync of an account may bring up to 40 000 from before signing in.
	async 'POST /api/xp'( request, env ) {

		const user = await signedIn( env, request );
		const j = await body( request );
		const add = Number.isInteger( j.add ) && j.add > 0 ? j.add : 0;
		if ( ! await has( env, 'xp' ) ) throw new ApiError( 'not_found', 404 );
		await rateLimit( env, 'xp:' + user.id, 90, 3600000 );
		const now = Date.now(), row = await env.DB.prepare( 'select total, updated_at from xp where user_id = ?' ).bind( user.id ).first();
		const max = row ? Math.min( 80000, 2000 + Math.floor( ( now - row.updated_at ) / 1000 ) * 4 ) : 40000;
		const n = Math.min( add, max );
		const r = await env.DB.prepare( 'insert into xp (user_id, total, updated_at) values (?1, ?2, ?3) on conflict (user_id) do update set total = total + excluded.total, updated_at = excluded.updated_at returning total' ).bind( user.id, n, now ).first();
		// what was not counted is dropped on the device too (added = everything sent), so it is not sent again and again
		return json( { total: r.total, added: add } );

	},

	async 'GET /api/xp'( request, env ) {

		const user = await signedIn( env, request );
		if ( ! await has( env, 'xp' ) ) throw new ApiError( 'not_found', 404 );
		const row = await env.DB.prepare( 'select total from xp where user_id = ?' ).bind( user.id ).first();
		return board( { total: row ? row.total : 0, added: 0 }, true );

	},

	// off to Stripe to open every car: the answer is the payment page of this player
	async 'POST /api/pay'( request, env ) {

		const user = await signedIn( env, request );
		if ( ! payOn( env ) ) throw new ApiError( 'not_found', 404 );
		await rateLimit( env, 'pay:' + user.id, 20, 3600000 );
		if ( await paidFor( env, user.id ) ) return json( { paid: true } );
		const j = await body( request );
		const q = new URLSearchParams( { client_reference_id: user.id, prefilled_email: user.email, locale: j.lang === 'en' ? 'en' : 'et' } );
		return json( { url: env.STRIPE_PAY_LINK + '?' + q } );

	},

	// Stripe's webhook. Answers 200 to everything that is signed (Stripe retries anything else), acts on a paid session only.
	async 'POST /api/stripe/hook'( request, env ) {

		const text = await request.text();
		if ( text.length > 200000 || ! await stripeSigned( env.STRIPE_WEBHOOK_SECRET, request.headers.get( 'Stripe-Signature' ), text ) ) throw new ApiError( 'bad_request', 400 );
		let ev = null;
		try { ev = JSON.parse( text ); } catch { throw new ApiError( 'bad_request', 400 ); }
		const s = ev && ev.data && ev.data.object;
		if ( ! s || ( ev.type !== 'checkout.session.completed' && ev.type !== 'checkout.session.async_payment_succeeded' ) ) return json( { ok: true, skip: 'type' } );
		if ( ! env.STRIPE_PAY_LINK_ID || s.payment_link !== env.STRIPE_PAY_LINK_ID ) return json( { ok: true, skip: 'link' } );
		if ( s.payment_status !== 'paid' ) return json( { ok: true, skip: 'unpaid' } );
		const uid = typeof s.client_reference_id === 'string' && s.client_reference_id.length <= 64 ? s.client_reference_id : '';
		const user = uid ? await env.DB.prepare( 'select id from users where id = ?' ).bind( uid ).first() : null;
		// a payment nobody can be credited with (the link opened outside the game): say so in the log, Martin refunds it by hand
		if ( ! user ) { console.error( 'stripe: paid session without a known player', s.id, uid ); return json( { ok: true, skip: 'user' } ); }
		await purchasesTable( env );
		await env.DB.prepare( "insert into purchases (user_id, what, session, amount, currency, at) values (?1, 'cars', ?2, ?3, ?4, ?5) on conflict do nothing" ).bind( user.id, String( s.id ).slice( 0, 100 ), Number.isInteger( s.amount_total ) ? s.amount_total : null, typeof s.currency === 'string' ? s.currency.slice( 0, 8 ) : null, Date.now() ).run();
		return json( { ok: true } );

	},

	// a player's settings (src/main.js prefsSync: driving model + driver aids), one small JSON per account.
	// The table is made on first use (also in migrations/0007_prefs.sql).
	async 'GET /api/prefs'( request, env ) {

		const user = await signedIn( env, request );
		await prefsTable( env );
		const row = await env.DB.prepare( 'select data from prefs where user_id = ?' ).bind( user.id ).first();
		let prefs = null;
		try { prefs = row ? JSON.parse( row.data ) : null; } catch { prefs = null; }
		return board( { prefs }, true );

	},

	async 'POST /api/prefs'( request, env ) {

		const user = await signedIn( env, request );
		const j = await body( request );
		const data = JSON.stringify( j.prefs ?? null );
		if ( ! j.prefs || typeof j.prefs !== 'object' || Array.isArray( j.prefs ) || data.length > 4000 ) throw new ApiError( 'bad_request' );
		await rateLimit( env, 'prefs:' + user.id, 120, 3600000 );
		await prefsTable( env );
		await env.DB.prepare( 'insert into prefs (user_id, data, updated_at) values (?1, ?2, ?3) on conflict (user_id) do update set data = excluded.data, updated_at = excluded.updated_at' ).bind( user.id, data, Date.now() ).run();
		return json( { ok: true } );

	},

	// The account's save (src/cloudsave.js): settings, garage and progress that live in the browser's storage, kept per key
	// with the time the key last changed on a device. GET gives all of it; POST merges key by key, the newer one wins, so two
	// devices never overwrite each other's other keys. A progress reset by hand (table resets) empties it.
	async 'GET /api/save'( request, env ) {

		const user = await signedIn( env, request );
		await savesTable( env );
		await env.DB.prepare( 'create table if not exists resets (user_id text primary key, at integer not null)' ).run();
		const [ row, rs ] = await Promise.all( [ env.DB.prepare( 'select data, updated_at from saves where user_id = ?' ).bind( user.id ).first(), env.DB.prepare( 'select at from resets where user_id = ?' ).bind( user.id ).first() ] );
		const reset = rs ? rs.at : 0;
		let save = {};
		if ( row && reset > row.updated_at ) await env.DB.prepare( 'delete from saves where user_id = ?' ).bind( user.id ).run();
		else if ( row ) try { save = JSON.parse( row.data ) || {}; } catch { save = {}; }
		return board( { save, reset }, true );

	},

	async 'POST /api/save'( request, env ) {

		const user = await signedIn( env, request );
		const j = await body( request ), set = j.set;
		if ( ! set || typeof set !== 'object' || Array.isArray( set ) ) throw new ApiError( 'bad_request' );
		const keys = Object.keys( set ), now = Date.now();
		if ( ! keys.length || keys.length > 150 ) throw new ApiError( 'bad_request' );
		for ( const k of keys ) {

			const e = set[ k ];
			if ( ! /^[A-Za-z0-9_.]{1,32}$/.test( k ) || ! Array.isArray( e ) || e.length !== 2 || ! Number.isFinite( e[ 0 ] ) || e[ 0 ] <= 0 || typeof e[ 1 ] !== 'string' || e[ 1 ].length > 12000 ) throw new ApiError( 'bad_request' );

		}
		await rateLimit( env, 'save:' + user.id, 300, 3600000 );
		await savesTable( env );
		const row = await env.DB.prepare( 'select data from saves where user_id = ?' ).bind( user.id ).first();
		let cur = {};
		try { cur = row ? JSON.parse( row.data ) || {} : {}; } catch { cur = {}; }
		// a device's clock may run ahead: never later than now, or its values would win for ever
		for ( const k of keys ) { const t = Math.min( now, Math.round( set[ k ][ 0 ] ) ); if ( ! cur[ k ] || t > cur[ k ][ 0 ] ) cur[ k ] = [ t, set[ k ][ 1 ] ]; }
		const data = JSON.stringify( cur );
		if ( data.length > 200000 || Object.keys( cur ).length > 300 ) throw new ApiError( 'bad_request' );
		await env.DB.prepare( 'insert into saves (user_id, data, updated_at) values (?1, ?2, ?3) on conflict (user_id) do update set data = excluded.data, updated_at = excluded.updated_at' ).bind( user.id, data, now ).run();
		return json( { ok: true } );

	},

	// ghost cars come with their time now (POST /api/times); an older page's separate upload is let through and dropped
	async 'POST /api/ghost'() { return json( { ok: true, kept: false } ); },

	// a ghost to race: the board's fastest, one player's (?u=name), or (?rival=1, signed in) the one just above you
	// (the slowest one on the board while you have no time there)
	async 'GET /api/ghost'( request, env ) {

		const u = new URL( request.url ), track = u.searchParams.get( 'track' ) || '', name = u.searchParams.get( 'u' ), rival = u.searchParams.get( 'rival' ) === '1';
		if ( ! track || track.length > 40 || ( name && name.length > 20 ) ) throw new ApiError( 'bad_request' );
		if ( ! await has( env, 'ghosts' ) || ! env.R2 ) return board( { data: null }, false );
		const COLS = 'select g.user_id, g.ms, g.car, g.paint, u.username from ghosts g join users u on u.id = g.user_id where g.track = ?1';
		let g, personal = false;
		if ( name ) g = await env.DB.prepare( COLS + ' and u.username = ?2' ).bind( track, name ).first();
		else if ( rival ) {

			const me = await maybeUser( env, request );
			personal = true;
			const mine = me ? await bestOf( env, me, track ) : null;
			g = mine === null
				? await env.DB.prepare( COLS + ( me ? ' and g.user_id != ?2' : ' and ?2 is null' ) + ' order by g.ms desc limit 1' ).bind( track, me ? me.id : null ).first()
				: await env.DB.prepare( COLS + ' and g.user_id != ?2 and g.ms < ?3 order by g.ms desc limit 1' ).bind( track, me.id, mine ).first();

		} else g = await env.DB.prepare( COLS + ' order by g.ms asc limit 1' ).bind( track ).first();
		if ( ! g ) return board( { data: null }, personal );
		const o = await env.R2.get( 'ghosts/' + track + '/' + g.user_id );
		if ( ! o ) return board( { data: null }, personal );
		const paint = g.paint === null || g.paint === undefined ? null : /^\d+$/.test( g.paint ) ? Number( g.paint ) : g.paint;
		return new Response( JSON.stringify( { username: g.username, ms: g.ms, car: g.car, paint, data: await o.text() } ), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': personal ? 'private, no-store' : 'public, max-age=60' } } );

	},

	// who has a ghost on a board (the intro's leaderboard marks them: race that player)
	async 'GET /api/ghosts'( request, env ) {

		const track = new URL( request.url ).searchParams.get( 'track' ) || '';
		if ( ! track || track.length > 40 ) throw new ApiError( 'bad_request' );
		if ( ! await has( env, 'ghosts' ) ) return board( [], false );
		const { results } = await env.DB.prepare( 'select u.username from ghosts g join users u on u.id = g.user_id where g.track = ? order by g.ms asc limit 100' ).bind( track ).all();
		return board( results.map( r => r.username ), false );

	},

	// one board. ?track= is the short form of the mode intro (top ten times); ?id= is the full board with your place
	async 'GET /api/board'( request, env ) {

		const u = new URL( request.url ), track = u.searchParams.get( 'track' );
		if ( track !== null ) {

			if ( ! track || track.length > 40 ) throw new ApiError( 'bad_request' );
			const { results } = await env.DB.prepare( `select u.username, min(t.ms) as ms, ${ CAR_OF.replace( /\bcar\b/g, 't.car' ) } as car, t.assist from times t join users u on u.id = t.user_id where t.track = ? group by t.user_id order by ms asc limit 10` ).bind( track ).all();
			return board( results, false );

		}

		const id = u.searchParams.get( 'id' ) || '';
		if ( ! id || id.length > 40 ) throw new ApiError( 'bad_request' );
		const me = await maybeUser( env, request ), [ xc, xj ] = xpCols( await has( env, 'xp' ), 'r' );
		const since = SINCE[ u.searchParams.get( 'since' ) ], cls = classRange( u.searchParams.get( 'cls' ) ), R = rankedPi( since && Date.now() - since, cls );
		await piColumns( env );
		const { results } = await env.DB.prepare( `${R} select r.rk as rank, u.username, r.v, r.car, r.pi, r.assist, r.n, r.user_id = ?2 as mine${xc} from r join users u on u.id = r.user_id${xj} where r.board = ?1 and (r.rk <= 50 or r.user_id = ?2) order by r.rk, u.username_lower` ).bind( id, me ? me.id : '' ).all();
		const mine = results.find( r => r.mine ) || null;
		const rows = results.filter( r => r.rank <= 50 ).map( ( { rank, username, v, car, pi, assist, mine, xp } ) => ( { rank, username, v, car, pi: pi || stockPi( car ), assist, mine: !! mine, xp } ) );
		return board( { id, n: results.length ? results[ 0 ].n : 0, rows, me: mine && { rank: mine.rank, v: mine.v, car: mine.car, pi: mine.pi || stockPi( mine.car ), assist: mine.assist } }, !! me );

	},

	// the front page of the leaderboards: the leader of every board, your place on each, and the overall standings
	async 'GET /api/leaders'( request, env ) {

		const me = await maybeUser( env, request ), uid = me ? me.id : '', xon = await has( env, 'xp' ), [ xc, xj ] = xpCols( xon, 'r' ), [ oc, oj ] = xpCols( xon, 'ro' );
		const [ L, O ] = await env.DB.batch( [
			env.DB.prepare( `${RANKED} select r.board, r.rk, u.username, r.v, r.car, r.assist, r.n, r.user_id = ?1 as mine${xc} from r join users u on u.id = r.user_id${xj} where r.rk = 1 or r.user_id = ?1 order by r.board, r.rk, u.username_lower` ).bind( uid ),
			env.DB.prepare( `${OVERALL} select ro.rank, u.username, ro.pts, ro.wins, ro.podiums, ro.boards, ro.user_id = ?1 as mine${oc} from ro join users u on u.id = ro.user_id${oj} where ro.rank <= 20 or ro.user_id = ?1 order by ro.rank, u.username_lower` ).bind( uid ),
		] );
		const boards = {}, mine = {};
		for ( const r of L.results ) {

			if ( r.rk === 1 && ! boards[ r.board ] ) boards[ r.board ] = { username: r.username, v: r.v, car: r.car, assist: r.assist, n: r.n, xp: r.xp };
			if ( r.mine ) mine[ r.board ] = { rank: r.rk, v: r.v, car: r.car, assist: r.assist };

		}

		const ov = O.results.map( ( { rank, username, pts, wins, podiums, boards, mine, xp } ) => ( { rank, username, pts, wins, podiums, boards, mine: !! mine, xp } ) );
		return board( { boards, me: me ? mine : null, overall: ov.filter( r => r.rank <= 20 ), myOverall: ov.find( r => r.mine ) || null }, !! me );

	},

	// a discipline's standings (Martin, 14 Dec 2026: every mode gets its own page with a leaderboard): the overall points, but
	// only over the boards the game sends (?ids=a,b,c: the discipline's circuits, sprints, drift areas, jumps...)
	async 'GET /api/group'( request, env ) {

		const ids = [ ...new Set( ( new URL( request.url ).searchParams.get( 'ids' ) || '' ).split( ',' ).filter( Boolean ) ) ];
		if ( ! ids.length || ids.length > 200 || ids.some( b => b.length > 40 ) ) throw new ApiError( 'bad_request' );
		const me = await maybeUser( env, request ), uid = me ? me.id : '', [ oc, oj ] = xpCols( await has( env, 'xp' ), 'ro' );
		const { results } = await env.DB.prepare( `${RANKED}, f as (select * from r where board in (select value from json_each(?1))),
o as (select r.user_id, sum(${POINTS}) as pts, sum(r.rk = 1) as wins, sum(r.rk <= 3) as podiums, count(*) as boards from f r group by r.user_id),
ro as (select user_id, pts, wins, podiums, boards, rank() over (order by pts desc, wins desc, podiums desc) as rank, count(*) over () as n from o)
select ro.rank, u.username, ro.pts, ro.wins, ro.podiums, ro.boards, ro.n, ro.user_id = ?2 as mine${oc} from ro join users u on u.id = ro.user_id${oj} where ro.rank <= 20 or ro.user_id = ?2 order by ro.rank, u.username_lower` ).bind( JSON.stringify( ids ), uid ).all();
		const rows = results.map( ( { rank, username, pts, wins, podiums, boards, mine, xp } ) => ( { rank, username, pts, wins, podiums, boards, mine: !! mine, xp } ) );
		return board( { n: results.length ? results[ 0 ].n : 0, rows: rows.filter( r => r.rank <= 20 ), me: rows.find( r => r.mine ) || null }, !! me );

	},

	// one player's page: their best on every board and their place there
	// ---- Player emblems ----
	// a benchmark run: { pid, tier, ver, avg, low, p99, js, gpums, calls, tris, stalls, w, h, hz, gpu, dev, car } -> { ok, pts, rank, n }
	// (kept when it beats the device's best on that level; a signed-in player's name goes on the row)
	async 'POST /api/bench'( request, env, ctx, ip ) {

		const j = await body( request );
		const pid = str( j.pid, 16 ), dev = str( j.dev, 10 ), gpu = str( j.gpu, 80 ).replace( /[\u0000-\u001f<>]/g, '' ).trim() || 'GPU';
		if ( ! /^[a-z0-9]{4,16}$/.test( pid ) || ! [ 'desktop', 'phone', 'tablet' ].includes( dev ) ) throw new ApiError( 'bad_request' );
		const tier = num( j.tier, 0, 5 ), ver = num( j.ver, 1, 99 );
		if ( ! Number.isInteger( tier ) || ! BENCH_VERS.includes( ver ) ) throw new ApiError( 'bad_request' );
		const avg = num( j.avg, 1, 400 ), low = num( j.low, 0.1, 400 ), w = Math.round( num( j.w, 100, 16000 ) ), h = Math.round( num( j.h, 100, 16000 ) );
		if ( low > avg + 0.5 ) throw new ApiError( 'bad_request' );
		const opt = ( v, hi ) => { const n = Number( v ); return Number.isFinite( n ) && n >= 0 && n <= hi ? n : null; };
		const me = await robotUser( env, request ); // Martin's own tool for now (15 Dec 2026): ROBOT_USERS only
		await rateLimit( env, 'bench:' + ip, 30, 3600000 );
		await benchTable( env );
		const pts = benchPoints( avg, low, tier, w * h ), now = Date.now();
		await env.DB.prepare( `insert into bench (pid, tier, ver, user_id, dev, gpu, w, h, hz, avg, low, p99, js, gpums, calls, tris, stalls, pts, car, at) values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)
			on conflict (pid, tier, ver) do update set user_id = coalesce(excluded.user_id, bench.user_id), dev = excluded.dev, gpu = excluded.gpu, w = excluded.w, h = excluded.h, hz = excluded.hz, avg = excluded.avg, low = excluded.low, p99 = excluded.p99, js = excluded.js, gpums = excluded.gpums, calls = excluded.calls, tris = excluded.tris, stalls = excluded.stalls, pts = excluded.pts, car = excluded.car, at = excluded.at
			where excluded.pts > bench.pts` )
			.bind( pid, tier, ver, me ? me.id : null, dev, gpu, w, h, opt( j.hz, 1000 ), avg, low, opt( j.p99, 60000 ), opt( j.js, 60000 ), opt( j.gpums, 60000 ), opt( j.calls, 1e6 ), opt( j.tris, 1e9 ), opt( j.stalls, 1e5 ), pts, typeof j.car === 'string' ? j.car.slice( 0, 24 ) : null, now ).run();
		// the run itself, kept whatever its points (hit: { pace, hitN, why, hit, sec: the long drive's stretches } as JSON, at most 40 kB)
		let hit = null; try { if ( j.hit && typeof j.hit === 'object' ) { hit = JSON.stringify( j.hit ); if ( hit.length > 60000 ) { delete j.hit.lf; delete j.hit.idle; hit = JSON.stringify( j.hit ); } if ( hit.length > 60000 ) { delete j.hit.links; delete j.hit.hx; hit = JSON.stringify( j.hit ); if ( hit.length > 60000 ) hit = null; } } } catch { hit = null; }
		await env.DB.prepare( 'insert into bench_run (pid, tier, ver, dev, gpu, w, h, hz, avg, low, p99, js, gpums, calls, tris, stalls, pts, car, hit, at) values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)' )
			.bind( pid, tier, ver, dev, gpu, w, h, opt( j.hz, 1000 ), avg, low, opt( j.p99, 60000 ), opt( j.js, 60000 ), opt( j.gpums, 60000 ), opt( j.calls, 1e6 ), opt( j.tris, 1e9 ), opt( j.stalls, 1e5 ), pts, typeof j.car === 'string' ? j.car.slice( 0, 24 ) : null, hit, now ).run();
		const r = await env.DB.prepare( 'select (select count(*) from bench where ver = ?1 and tier = ?2) as n, (select count(*) from bench b where b.ver = ?1 and b.tier = ?2 and b.pts > m.pts) + 1 as rank, m.pts as best from bench m where m.pid = ?3 and m.tier = ?2 and m.ver = ?1' ).bind( ver, tier, pid ).first();
		return json( { ok: true, pts, best: r ? r.best : pts, rank: r ? r.rank : 0, n: r ? r.n : 0 } );

	},

	// one level's board of devices: ?tier=0..4[&ver=][&dev=desktop|phone|tablet][&pid=] -> { rows: [ { rank, username, dev, gpu, w, h, avg, low, pts, mine } ] (top 50), n, me }
	async 'GET /api/bench'( request, env ) {

		const q = new URL( request.url ).searchParams;
		const tier = num( q.get( 'tier' ), 0, 5 ), ver = q.get( 'ver' ) ? num( q.get( 'ver' ), 1, 99 ) : BENCH_VER, dev = q.get( 'dev' ) || '', pid = q.get( 'pid' ) || '';
		if ( dev && ! [ 'desktop', 'phone', 'tablet' ].includes( dev ) ) throw new ApiError( 'bad_request' );
		if ( pid && ! /^[a-z0-9]{4,16}$/.test( pid ) ) throw new ApiError( 'bad_request' );
		const me = await robotUser( env, request ), uid = me.id;
		await benchTable( env );
		const base = `with r as (select b.*, rank() over (order by b.pts desc) as rank, count(*) over () as n from bench b where b.ver = ?1 and b.tier = ?2 and (?3 = '' or b.dev = ?3))`;
		const { results } = await env.DB.prepare( `${base} select r.rank, r.n, u.username, r.dev, r.gpu, r.w, r.h, r.avg, r.low, r.pts, (r.pid = ?4 or (?5 <> '' and r.user_id = ?5)) as mine from r left join users u on u.id = r.user_id order by r.rank, r.at limit 50` ).bind( ver, tier, dev, pid, uid ).all();
		const mine = pid || uid ? await env.DB.prepare( `${base} select r.rank, r.pts, r.avg, r.low from r where r.pid = ?4 or (?5 <> '' and r.user_id = ?5) order by r.rank limit 1` ).bind( ver, tier, dev, pid, uid ).first() : null;
		const n = results.length ? results[ 0 ].n : 0;
		return json( { tier, ver, n, rows: results.map( r => ( { rank: r.rank, username: r.username || '', dev: r.dev, gpu: r.gpu, w: r.w, h: r.h, avg: r.avg, low: r.low, pts: r.pts, mine: !! r.mine } ) ), me: mine ? { rank: mine.rank, pts: mine.pts, avg: mine.avg, low: mine.low } : null } );

	},

	// Every run of one drive by the asker's own devices, newest first (Martin, 24 Dec 2026: the board showed one row a device, its best, so he could
	// not tell whether a new number was better or worse than before): ?ver=[&pid=] -> { runs: [ { id, pid, tier, dev, gpu, w, h, hz, avg, low, p99, stalls, pts, at } ] }
	// His devices are this browser's pid and every pid that has a board row under his account (a run row itself holds no account).
	async 'GET /api/bench/runs'( request, env ) {

		const q = new URL( request.url ).searchParams;
		const ver = q.get( 'ver' ) ? num( q.get( 'ver' ), 1, 99 ) : BENCH_VER, pid = q.get( 'pid' ) || '';
		if ( pid && ! /^[a-z0-9]{4,16}$/.test( pid ) ) throw new ApiError( 'bad_request' );
		const me = await robotUser( env, request );
		await benchTable( env );
		const { results } = await env.DB.prepare( `select id, pid, tier, dev, gpu, w, h, hz, avg, low, p99, stalls, pts, at from bench_run
			where ver = ?1 and (pid = ?2 or pid in (select pid from bench where user_id = ?3)) order by at desc limit 120` ).bind( ver, pid, me.id ).all();
		return json( { ver, runs: results } );

	},

	// the fuel chains' prices of the day for the stations' boards (worker/fuel.js); kept an hour at the edge
	async 'GET /api/fuel'( request, env, ctx ) {

		const url = new URL( request.url ), cache = caches.default, ck = new Request( url.origin + '/api/fuel' ), hit = await cache.match( ck );
		if ( hit ) return hit;
		const j = await fuelPrices( env, ctx );
		const out = new Response( JSON.stringify( j ), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=' + ( j.at ? 3600 : 300 ) } } );
		ctx.waitUntil( cache.put( ck, out.clone() ) );
		return out;

	},

	// The performance floor of the map constitution (.claude/rules/map-constitution.md, Martin 22 Dec 2026): no new map detail while
	// a contract device misses it. The newest benchmark run of each contract device on its own level; a device passes when the
	// p99 frame is at most 16.7 ms (60 FPS) and no frame took over 100 ms. Public like /api/map/score; holds no player data.
	async 'GET /api/perf/floor'( request, env ) {

		await benchTable( env );
		const LIMIT = 16.7;
		const want = [ [ 'laptop UHD 630, Mini', 'desktop', 0, '%UHD%' ], [ 'phone, Kerge', 'phone', 2, '%' ], [ 'desktop RTX 4060, Täis', 'desktop', 4, '%RTX%' ] ];
		const r = await env.DB.batch( want.map( w => env.DB.prepare( 'select gpu, w, h, hz, avg, low, p99, js, gpums, calls, tris, stalls, at from bench_run where ver = ?1 and dev = ?2 and tier = ?3 and gpu like ?4 order by at desc limit 1' ).bind( BENCH_VER, w[ 1 ], w[ 2 ], w[ 3 ] ) ) );
		const devices = want.map( ( w, i ) => {

			const row = r[ i ].results[ 0 ];
			if ( ! row ) return { name: w[ 0 ], tier: w[ 2 ], ok: false, missing: true };
			return { name: w[ 0 ], tier: w[ 2 ], ...row, ok: row.p99 <= LIMIT && ! row.stalls };

		} );
		return json( { limit: LIMIT, ok: devices.every( d => d.ok ), devices } );

	},

	// several players' emblems at once: ?u=name1,name2 (up to 60) -> { emblems: { name: code } }; players without one are left out
	async 'GET /api/emblems'( request, env ) {

		const names = [ ...new Set( ( new URL( request.url ).searchParams.get( 'u' ) || '' ).split( ',' ).map( s => s.trim().toLowerCase() ).filter( s => s && s.length <= 20 ) ) ].slice( 0, 60 );
		if ( ! names.length ) return json( { emblems: {} } );
		await emblemTable( env );
		const { results } = await env.DB.prepare( `select u.username, e.code from emblems e join users u on u.id = e.user_id where u.username_lower in (select value from json_each(?))` ).bind( JSON.stringify( names ) ).all();
		const emblems = {};
		for ( const r of results ) emblems[ r.username ] = r.code;
		return new Response( JSON.stringify( { emblems } ), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=30' } } );

	},

	// how many players hold each achievement: { n: players, s: [ [ bronze, silver, gold ], ... ] } (each player in one tier); kept 15 minutes
	async 'GET /api/ach'( request, env, ctx ) {

		const url = new URL( request.url ), cache = caches.default, ck = new Request( url.origin + '/api/ach?v=1' ), hit = await cache.match( ck );
		if ( hit ) return hit;
		await achTable( env );
		const { results } = await env.DB.prepare( 'select t from achievements' ).all(), s = Array.from( { length: ACH_N }, () => [ 0, 0, 0 ] );
		for ( const r of results ) for ( let i = 0; i < ACH_N; i ++ ) { const v = + r.t[ i ] || 0; if ( v ) s[ i ][ v - 1 ] ++; }
		const out = new Response( JSON.stringify( { n: results.length, s } ), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=900' } } );
		ctx.waitUntil( cache.put( ck, out.clone() ) );
		return out;

	},

	// the signed-in player's: POST { t, pins, title }, answers with the tiers of all their devices together (never down)
	async 'POST /api/ach'( request, env ) {

		const user = await signedIn( env, request );
		const j = await body( request );
		if ( typeof j.t !== 'string' || ! ACH_RE.test( j.t ) ) throw new ApiError( 'bad_request' );
		await rateLimit( env, 'ach:' + user.id, 240, 3600000 );
		await achTable( env );
		const old = await env.DB.prepare( 'select t, updated_at from achievements where user_id = ?' ).bind( user.id ).first();
		// a progress reset by hand (table resets) starts this over too
		let reset = 0; try { const r = await env.DB.prepare( 'select at from resets where user_id = ?' ).bind( user.id ).first(); reset = r ? r.at : 0; } catch { /* no such table */ }
		const tiers = old && old.updated_at >= reset ? achMax( old.t, j.t ) : j.t;
		const has = n => Number.isInteger( n ) && n >= 1 && n <= tiers.length && + tiers[ n - 1 ] > 0;
		const pins = ( Array.isArray( j.pins ) ? j.pins : [] ).filter( has ).slice( 0, 3 ).join( ',' ), title = has( j.title ) && tiers[ j.title - 1 ] === '3' ? j.title : 0;
		await env.DB.prepare( 'insert into achievements (user_id, t, pins, title, updated_at) values (?1, ?2, ?3, ?4, ?5) on conflict (user_id) do update set t = excluded.t, pins = excluded.pins, title = excluded.title, updated_at = excluded.updated_at' ).bind( user.id, tiers, pins, title, Date.now() ).run();
		return json( { t: tiers } );

	},

	// the signed-in player's own emblem: GET reads it, POST { code } keeps it ('' takes it off)
	async 'GET /api/emblem'( request, env ) {

		const user = await signedIn( env, request );
		await emblemTable( env );
		const row = await env.DB.prepare( 'select code from emblems where user_id = ?' ).bind( user.id ).first();
		return json( { code: row ? row.code : '' } );

	},

	// a new user name (Martin, 15 Dec 2026): once a week. Boards, ghosts and the live city read the name through users, so the
	// old name is gone everywhere at once. Table renames (made on first use): the last change per player.
	async 'POST /api/username'( request, env ) {

		const user = await signedIn( env, request );
		const j = await body( request );
		const username = str( j.username, 40 ).trim(), lower = username.toLowerCase();
		if ( ! USERNAME.test( username ) ) throw new ApiError( 'username' );
		if ( username === user.username ) throw new ApiError( 'rename_same' );
		await rateLimit( env, 'rename:' + user.id, 20, 3600000 );
		const next = await renameAt( env, user.id ), now = Date.now();
		if ( next > now ) return json( { code: 'rename_wait', until: next, error: MSG.rename_wait[ j.lang === 'en' ? 1 : 0 ] }, 429 );
		const other = await env.DB.prepare( 'select id from users where username_lower = ?' ).bind( lower ).first();
		if ( other && other.id !== user.id ) throw new ApiError( 'username_taken', 409 );
		try {

			await env.DB.batch( [
				env.DB.prepare( 'update users set username = ?, username_lower = ? where id = ?' ).bind( username, lower, user.id ),
				env.DB.prepare( 'insert into renames (user_id, at, old) values (?1, ?2, ?3) on conflict (user_id) do update set at = excluded.at, old = excluded.old' ).bind( user.id, now, user.username ),
			] );

		} catch { throw new ApiError( 'username_taken', 409 ); }
		return json( { username, renameAt: now + RENAME_WAIT } );

	},

	async 'POST /api/emblem'( request, env ) {

		const user = await signedIn( env, request );
		const j = await body( request );
		const code = typeof j.code === 'string' ? j.code : null;
		if ( code === null || ( code && ! emblemOk( code ) ) ) throw new ApiError( 'bad_request' );
		await rateLimit( env, 'emblem:' + user.id, 120, 3600000 );
		await emblemTable( env );
		if ( ! code ) await env.DB.prepare( 'delete from emblems where user_id = ?' ).bind( user.id ).run();
		else await env.DB.prepare( 'insert into emblems (user_id, code, updated_at) values (?1, ?2, ?3) on conflict (user_id) do update set code = excluded.code, updated_at = excluded.updated_at' ).bind( user.id, code, Date.now() ).run();
		return json( { ok: true } );

	},

	async 'GET /api/player'( request, env ) {

		const name = ( new URL( request.url ).searchParams.get( 'u' ) || '' ).toLowerCase();
		if ( ! name || name.length > 20 ) throw new ApiError( 'bad_request' );
		const user = await env.DB.prepare( 'select id, username, created_at from users where username_lower = ? and confirmed = 1' ).bind( name ).first();
		if ( ! user ) throw new ApiError( 'not_found', 404 );
		const xon = await has( env, 'xp' );
		await achTable( env ); await savesTable( env );
		const [ R, O, F, X, A, S ] = await env.DB.batch( [
			env.DB.prepare( `${RANKED} select board, v, car, assist, rk as rank, n from r where user_id = ? order by rk, board` ).bind( user.id ),
			env.DB.prepare( `${OVERALL} select rank, pts, wins, podiums, boards from ro where user_id = ?` ).bind( user.id ),
			env.DB.prepare( 'select kind, count(*) as n from found where user_id = ? group by kind' ).bind( user.id ),
			xon ? env.DB.prepare( 'select total from xp where user_id = ?' ).bind( user.id ) : env.DB.prepare( 'select 0 as total' ),
			env.DB.prepare( 'select t, pins, title from achievements where user_id = ?' ).bind( user.id ),
			env.DB.prepare( 'select data, updated_at from saves where user_id = ?' ).bind( user.id ),
		] );
		// a save from before a progress reset by hand is not this player's any more
		let reset = 0; try { const r = await env.DB.prepare( 'select at from resets where user_id = ?' ).bind( user.id ).first(); reset = r ? r.at : 0; } catch { /* no such table */ }
		const sv = S.results[ 0 ], stats = sv && sv.updated_at >= reset ? profileStats( sv.data ) : null;
		const fc = k => ( F.results.find( r => r.kind === k ) || { n: 0 } ).n;
		return board( { username: user.username, xp: ( X.results[ 0 ] || { total: 0 } ).total, rows: R.results, overall: O.results[ 0 ] || null, ach: achPublic( A.results[ 0 ] ), stats, since: user.created_at ? new Date( user.created_at ).toISOString().slice( 0, 7 ) : '', found: { views: fc( 'view' ), tokens: fc( 'token' ) } }, false );

	},

};

// ---------- the record mails' off switch ----------
async function unsubRow( env, url ) {

	const u = url.searchParams.get( 'u' ), k = url.searchParams.get( 'k' );
	if ( ! u || ! k || u.length > 100 || k.length > 100 ) return null;
	await mailTable( env );
	return env.DB.prepare( 'select user_id, beaten, lang from mailprefs where user_id = ? and key = ?' ).bind( u, k ).first();

}

function unsubPage( r ) {

	const lang = r && r.lang === 'en' ? 'en' : 'et';
	const T = lang === 'en'
		? { title: 'Leaderboard emails', on: 'You get an email when someone beats your first place on a leaderboard.', off: 'Leaderboard emails are off. You will not get them any more.', stop: 'Turn off', start: 'Turn back on', bad: 'This link does not work any more.', back: 'Back to the game' }
		: { title: 'Edetabeli kirjad', on: 'Sa saad kirja, kui keegi sõidab edetabelis sinu esikohast üle.', off: 'Edetabeli kirjad on välja lülitatud. Neid sulle enam ei tule.', stop: 'Lülita välja', start: 'Lülita uuesti sisse', bad: 'See link enam ei tööta.', back: 'Tagasi mängu' };
	return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Tallinn Racing</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0c10;color:#eef0f2;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Arial,sans-serif;padding:16px}
main{width:100%;max-width:420px;background:#12151b;padding:0 0 28px}
img{display:block;width:100%;height:auto}
h1{font-size:22px;margin:12px 28px 16px}
p{margin:0 28px 8px}
button,a.btn{display:inline-block;margin-top:16px;margin-right:8px;padding:14px 28px;font:bold 16px/20px inherit;letter-spacing:2px;text-transform:uppercase;color:#fff;background:#e0442e;border:0;cursor:pointer;text-decoration:none}
a.btn{background:#2a2f3a}
button:disabled{opacity:.5;cursor:default}
</style>
</head>
<body>
<main>
<img src="/logo.png" width="600" height="150" alt="Tallinn Racing">
<h1>${T.title}</h1>
${ r ? `<p id="s">${ r.beaten ? T.on : T.off }</p>
<p><button id="b">${ r.beaten ? T.stop : T.start }</button><a class="btn" href="/">${T.back}</a></p>
<script>
let on = ${ r.beaten ? 1 : 0 };
const b = document.getElementById( 'b' ), s = document.getElementById( 's' );
b.onclick = async () => {
	b.disabled = true;
	try {
		const q = new URLSearchParams( location.search ); q.set( 'on', on ? '0' : '1' );
		const r = await fetch( '/api/unsub?' + q, { method: 'POST' } );
		if ( r.ok ) { on = on ? 0 : 1; s.textContent = on ? ${JSON.stringify( T.on )} : ${JSON.stringify( T.off )}; b.textContent = on ? ${JSON.stringify( T.stop )} : ${JSON.stringify( T.start )}; }
	} finally { b.disabled = false; }
};
</script>` : `<p>${T.bad}</p><p><a class="btn" href="/">${T.back}</a></p>` }
</main>
</body>
</html>`;

}

// ---------- the new password page (opened from the reset email) ----------
function resetPage( lang ) {

	const T = lang === 'en'
		? { title: 'Choose a new password', label: 'New password', hint: 'At least 8 characters', save: 'Save', done: 'Your password is changed. Sign in with the new one.', back: 'Back to the game' }
		: { title: 'Vali uus salasõna', label: 'Uus salasõna', hint: 'Vähemalt 8 märki', save: 'Salvesta', done: 'Salasõna on vahetatud. Logi uue salasõnaga sisse.', back: 'Tagasi mängu' };
	return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Tallinn Racing</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0c10;color:#eef0f2;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Arial,sans-serif;padding:16px}
main{width:100%;max-width:420px;background:#12151b;padding:0 0 28px}
img{display:block;width:100%;height:auto}
h1{font-size:22px;margin:12px 28px 16px}
form,p{margin:0 28px}
label{display:block;font-size:13px;color:#8a8f98;margin-bottom:6px}
input{width:100%;padding:12px;font:inherit;color:#eef0f2;background:#0b0c10;border:1px solid #2a2f3a;border-radius:0}
input:focus{outline:2px solid #e0442e;outline-offset:1px}
button,a.btn{display:inline-block;margin-top:16px;padding:14px 28px;font:bold 16px/20px inherit;letter-spacing:2px;text-transform:uppercase;color:#fff;background:#e0442e;border:0;cursor:pointer;text-decoration:none}
button:disabled{opacity:.5;cursor:default}
#msg{min-height:24px;margin-top:12px;color:#f0a79b}
</style>
</head>
<body>
<main>
<img src="/logo.png" width="600" height="150" alt="Tallinn Racing">
<h1>${T.title}</h1>
<form id="f">
<label for="p">${T.label} | ${T.hint}</label>
<input id="p" type="password" autocomplete="new-password" minlength="8" maxlength="200" required autofocus>
<button id="b">${T.save}</button>
<div id="msg" role="alert"></div>
</form>
<p id="done" hidden>${T.done}<br><a class="btn" href="/">${T.back}</a></p>
</main>
<script>
const f = document.getElementById( 'f' ), b = document.getElementById( 'b' ), msg = document.getElementById( 'msg' );
f.onsubmit = async e => {
	e.preventDefault(); b.disabled = true; msg.textContent = '';
	try {
		const r = await fetch( '/api/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify( { token: new URLSearchParams( location.search ).get( 'token' ), password: document.getElementById( 'p' ).value, lang: ${JSON.stringify( lang )} } ) } );
		const j = await r.json();
		if ( ! r.ok ) throw new Error( j.error );
		f.hidden = true; document.getElementById( 'done' ).hidden = false;
	} catch ( err ) { msg.textContent = err.message; b.disabled = false; }
};
</script>
</body>
</html>`;

}

// Files in the R2 bucket. Anyone may read (the answer is kept in the edge cache, so a file costs one R2 read per
// data centre, not one per player); writing needs the upload key, whose SHA-256 is R2_UPLOAD_SHA.
async function r2File( request, env, ctx, url ) {

	const key = decodeURIComponent( url.pathname.slice( 8 ) );
	if ( ! env.R2 || ! key ) return new Response( 'no bucket', { status: 503 } );
	if ( request.method === 'GET' || request.method === 'HEAD' ) {

		const cache = caches.default, ck = new Request( url.origin + url.pathname );
		const hit = await cache.match( ck );
		if ( hit ) return hit;
		const o = await env.R2.get( key );
		if ( ! o ) return new Response( 'not found', { status: 404 } );
		const h = new Headers( { 'Cache-Control': 'public, max-age=31536000, immutable', ETag: o.httpEtag, 'Content-Length': String( o.size ) } );
		o.writeHttpMetadata( h );
		const res = new Response( o.body, { headers: h } );
		ctx.waitUntil( cache.put( ck, res.clone() ) );
		return res;

	}

	if ( request.method === 'PUT' ) {

		const d = await crypto.subtle.digest( 'SHA-256', new TextEncoder().encode( request.headers.get( 'x-upload-key' ) || '' ) );
		const hex = [ ...new Uint8Array( d ) ].map( b => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );
		if ( ! env.R2_UPLOAD_SHA || hex !== env.R2_UPLOAD_SHA ) return new Response( 'forbidden', { status: 403 } );
		await env.R2.put( key, request.body, { httpMetadata: { contentType: request.headers.get( 'content-type' ) || 'application/octet-stream' } } );
		return new Response( 'ok' );

	}

	return new Response( 'method', { status: 405 } );

}

// The pages whose first language follows the visitor's country (Martin, 20 Dec 2026): Estonian from an Estonian IP, English from
// anywhere else. The language goes on <html data-geo>, read by src/i18n.js, src/loadscreen.js, privacy.html and terms.html before
// anything is drawn; the player's own choice (localStorage) wins there. The ETag carries the language, so a browser that comes
// back from another country does not keep the old page.
// the game's link preview in English (index.html has it in Estonian); ?lang= in the link decides before the country
const META_EN = {
	'description': 'Drive the real streets of Tallinn in your browser: circuits, drifting, jumps and more than 30 cars.',
	'og:description': 'Real Tallinn. Real streets. Drive it in your browser.', 'twitter:description': 'Real Tallinn. Real streets. Drive it in your browser.',
	'og:image:alt': 'Tallinn Racing: a Nissan Skyline R34 on Freedom Square', 'og:locale': 'en_US',
};
const PAGES = new Set( [ '/', '/privacy', '/terms' ] );
async function page( request, env ) {

	const country = request.cf && request.cf.country;
	if ( ! country || ( request.method !== 'GET' && request.method !== 'HEAD' ) ) return env.ASSETS.fetch( request );
	const geo = country === 'EE' ? 'et' : 'en', h = new Headers( request.headers );
	h.delete( 'If-None-Match' ); h.delete( 'If-Modified-Since' );
	const r = await env.ASSETS.fetch( new Request( request, { headers: h } ) );
	if ( r.status !== 200 ) return r;
	const out = new Response( r.body, r ), tag = ( r.headers.get( 'ETag' ) || '' ).replace( /^W\/|"/g, '' );
	out.headers.set( 'Cache-Control', 'private, max-age=0, must-revalidate' );
	if ( tag ) {

		out.headers.set( 'ETag', `W/"${tag}-${geo}"` );
		if ( ( request.headers.get( 'If-None-Match' ) || '' ).includes( `"${tag}-${geo}"` ) ) return new Response( null, { status: 304, headers: out.headers } );

	}

	const q = new URL( request.url ).searchParams.get( 'lang' ), rw = new HTMLRewriter().on( 'html', { element( e ) { e.setAttribute( 'data-geo', geo ); } } );
	if ( ( q === 'et' || q === 'en' ? q : geo ) === 'en' ) rw.on( 'meta', { element( e ) { const v = META_EN[ e.getAttribute( 'property' ) || e.getAttribute( 'name' ) ]; if ( v && new URL( request.url ).pathname === '/' ) e.setAttribute( 'content', v ); } } );
	return rw.transform( out );

}

export default {

	async fetch( request, env, ctx ) {

		const url = new URL( request.url );
		if ( PAGES.has( url.pathname ) ) return page( request, env );
		// a replay clip's link (src/replay.js): tallinn.racing/c/<code> opens the game at the clip's place
		if ( url.pathname.startsWith( '/c/' ) || url.pathname === '/c' ) { const code = url.pathname.slice( 3 ).toLowerCase().replace( /[^0-9a-z]/g, '' ).slice( 0, 8 ); return Response.redirect( url.origin + '/' + ( code ? '?c=' + code : '' ), 302 ); }
		if ( url.pathname.startsWith( '/api/r2/' ) ) return r2File( request, env, ctx, url );
		const handler = routes[ request.method + ' ' + url.pathname ];
		let lang = url.searchParams.get( 'lang' ) === 'en' ? 'en' : 'et';
		try {

			if ( ! handler ) throw new ApiError( 'not_found', 404 );
			if ( request.method === 'POST' ) {

				// the game talks to its own origin only
				const o = request.headers.get( 'Origin' );
				if ( o && o !== url.origin ) throw new ApiError( 'bad_request', 403 );
				try { const j = await request.clone().json(); if ( j && j.lang === 'en' ) lang = 'en'; } catch { /* the handler reports it */ }

			}

			return await handler( request, env, ctx, request.headers.get( 'CF-Connecting-IP' ) || 'local', url.origin );

		} catch ( e ) {

			if ( e instanceof RobotStop ) return json( { code: 'robot', error: e.message }, e.status );
			const code = e instanceof ApiError ? e.code : 'server';
			if ( code === 'server' ) console.error( e && e.stack || e );
			return json( { code, error: MSG[ code ][ lang === 'en' ? 1 : 0 ] }, e instanceof ApiError ? e.status : 500 );

		}

	},

	// once a day: the fuel prices; drop expired tokens, old counters and accounts that were never confirmed
	async scheduled( event, env ) {

		const now = Date.now();
		try { await refreshFuel( env, 3600000 ); } catch ( e ) { console.error( 'fuel prices', String( e ) ); }
		await env.DB.batch( [
			env.DB.prepare( 'delete from tokens where expires_at < ?' ).bind( now ),
			env.DB.prepare( 'delete from rate where reset_at < ?' ).bind( now ),
			env.DB.prepare( 'delete from users where confirmed = 0 and created_at < ?' ).bind( now - CONFIRM_TTL ),
		] );

	},

};
