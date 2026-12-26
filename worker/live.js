// Live city (multiplayer stage 2, Dec 2026): other drivers in Tallinn at the same time.
// Plan and Martin's decisions: project doc claude/multiplayer-skoop.md, notes in .claude/rules/backend.md.
//
// LiveLobby (one object, name 'lobby'): which rooms exist and how full they are, the day's usage and the limit guard.
// LiveRoom (one object per room, 'r1', 'r2' ...): up to CAP players on WebSockets (hibernation API, no timers). The room
// does no physics: every client drives its own car and sends its state; the room passes it on to the players within
// NEAR metres and every few seconds gives each player the dots of everyone in the room for the maps.
//
// Binary messages (little endian):
//   client -> room, state, 24 bytes: u8 1, u8 flags, u16 time (sender clock, 10 ms units), f32 x, y, z, i16 yaw x 1e4,
//     i8 pitch x 100, i8 roll x 100, i16 speed x 100 (m/s), i8 steer x 200, u8 rpm / 40
//     flags: 1 brake, 2 reverse, 4 smoke, 8 nitro, 16 flame, 32 teleported (a jump is fine), 64 in a timed run
//   room -> client, state, 26 bytes: u8 2, u16 id, then bytes 1..23 of the client's state
//   room -> client, dots: u8 3, u8 0, u16 n, then n x (u16 id, f32 x, f32 z)
//   since 26 Dec 2026 (a client that says v: 2 in its hi; the two above stay for tabs opened before):
//   client -> room, state, 34 bytes: u8 8, u8 flags, u16 the room's time in ms (mod 65536), f32 x, y, z, i16 yaw, pitch, roll
//     x 1e4, i16 vx, vy, vz x 100 (m/s), i16 yaw rate x 1000 (rad/s), i16 speed x 100, i8 steer x 200, u8 rpm / 40
//   room -> client, state, 36 bytes: u8 9, u16 id, then bytes 1..33 of the client's state
//   client -> room, ping, 9 bytes: u8 6, f64 the client's clock; room -> client, 17 bytes: u8 7, the same f64, f64 the room's clock
// Text messages are JSON: client hi { t: 'hi', tok, car, paint, lv }, car { t: 'car', car, paint };
// room w (welcome), j (join), l (leave), c (car change), lv (limit level), bye (paused).
//
// Car football in A. Le Coq Arena (stage 3, 19 Dec 2026; src/football.js, .claude/rules/places/football.md). The room keeps the
// match: who plays in which team, the score, the clock, and whose ball it is. It still does no physics: the client that
// touched the ball last simulates it (`owner`) and sends its state; `own` counts the hand-overs, so a state from an owner
// who has since lost the ball is dropped. A match runs while two or more seen players have joined.
//   client -> room, ball, 32 bytes: u8 4, u8 flags (1 = I touched it: make me the owner, 2 = put back on the spot, no gliding),
//     u16 own, f32 x, y, z, i16 vx, vy, vz x 100, i16 quaternion x 32767 (x, y, z, w), u16 time
//   room -> client, ball, 34 bytes: u8 5, u8 flags, u16 owner id, u16 own, then bytes 4..31 of the client's
//   client text { t: 'fb', a: 'join' | 'leave' | 'goal' (e: -1 north goal | 1 south goal, own) | 'end' }
//   room text fbs (the match: on, left ms, score, teams { id: 0 Kodu | 1 Külalised }, goals { id: n }, owner, own, k: 1 at a
//     kick-off), fbg (a goal: team, by, u, score, own), fbe (over: why, score, teams, goals).

import { stockPi } from '../src/pi.js';
import { DurableObject } from 'cloudflare:workers';

export const CAP = 64;            // players in one room (Martin, 14 Dec 2026: 64)
const NEAR = 800;                 // full states within this many metres
const DOTS_MS = 5000;             // the map dots this often
const REPORT_MS = 5 * 60000, REPORT_MSGS = 2000; // a room tells the lobby its usage this often
const ROOM_FRESH = 15 * 60000;    // a room that has not reported for this long is treated as empty
const STALE_MS = 90000;           // a player who sent nothing for this long is dropped
const CLOSE = 300;                // farther than this a player gets every FAR_NTH state of one who sends fast
const FAR_NTH = 4;
const MAX_MSGS_10S = 300;         // more than this in ten seconds and the socket is closed
const MAX_SPEED = 130;            // m/s between two states (no teleport flag): faster is ignored
const IDLE_MS = 10000;            // a room with no message for this long hibernates (billing stops)
// car football (see the head of the file): the arena's centre in game metres, how far from it a player or a ball may be,
// the length of a match, the least time between two goals (the ball is held in the net 2.2 s), messages in 10 s for a player
// in a match (the car's 20 a second and the ball's 8)
const FB_X = - 438.89, FB_Z = 1724.86, FB_R = 260, FB_MS = 180000, FB_GOAL_GAP = 2500, FB_MSGS_10S = 420;
const atArena = ( x, z ) => Number.isFinite( x ) && Number.isFinite( z ) && Math.hypot( x - FB_X, z - FB_Z ) < FB_R;

// Where the objects live (26 Dec 2026). An object stays for good in the data centre of its first request, and the first ones,
// 'lobby' and 'r1', were first asked for from the USA: every state went Tallinn - Chicago - Tallinn. So the objects have new names, and
// always the hint: eastern Europe (Warsaw, Stockholm, Frankfurt). Never call get() on these namespaces without it.
// The rooms' own names, 'r1', 'r2' ..., are the same as before for the players.
const HOME = { locationHint: 'eeur' };
export const lobbyOf = env => env.LOBBY.get( env.LOBBY.idFromName( 'eu-lobby' ), HOME );
export const roomOf = ( env, name ) => env.ROOM.get( env.ROOM.idFromName( 'eu-' + name ), HOME );

const dayOf = t => Math.floor( t / 86400000 );
const nextMidnight = t => ( dayOf( t ) + 1 ) * 86400000;

async function sha256( s ) {

	const d = await crypto.subtle.digest( 'SHA-256', new TextEncoder().encode( s ) );
	return [ ...new Uint8Array( d ) ].map( b => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );

}

const piOk = ( pi, car ) => { const s = stockPi( car ); return Number.isInteger( pi ) && s && pi >= s && pi <= s + 320 ? pi : 0; }; // the car's index with its tuning parts, 0 = the factory one
const carOk = c => typeof c === 'string' && /^[a-z0-9_-]{1,24}$/.test( c );
const lookOk = l => typeof l === 'string' && /^[a-z0-9]{0,10}\.[a-z0-9]{0,10}\.[a-z0-9]{0,10}$/.test( l ) ? l : ''; // the streak's paint, wrap and sticker (src/car-look.js)
const paintOk = p => ( Number.isInteger( p ) && p >= 0 && p < 64 ) || ( typeof p === 'string' && /^#[0-9a-f]{6}$/i.test( p ) );

// ---------------------------------------------------------------------------------------------------------------------
export class LiveLobby extends DurableObject {

	constructor( ctx, env ) {

		super( ctx, env );
		this.rooms = {}; this.day = { d: 0, req: 0, gbs: 0 };
		ctx.blockConcurrencyWhile( async () => {

			this.rooms = ( await ctx.storage.get( 'rooms' ) ) || {};
			this.day = ( await ctx.storage.get( 'day' ) ) || { d: dayOf( Date.now() ), req: 0, gbs: 0 };

		} );

	}

	budget() {

		return { req: Number( this.env.LIVE_REQ_DAY ) || 100000, gbs: Number( this.env.LIVE_GBS_DAY ) || 13000 };

	}

	// 0 normal, 1 slower (80 %), 2 paused until 00:00 UTC (95 %)
	level( now = Date.now() ) {

		if ( this.day.d !== dayOf( now ) ) this.day = { d: dayOf( now ), req: 0, gbs: 0 };
		const B = this.budget(), f = Math.max( this.day.req / B.req, this.day.gbs / B.gbs );
		return { level: f >= 0.95 ? 2 : f >= 0.8 ? 1 : 0, until: nextMidnight( now ), used: Math.round( f * 1000 ) / 10 };

	}

	use( req, gbs ) { this.level(); this.day.req += req; this.day.gbs += gbs; }

	live( now = Date.now() ) { return Object.entries( this.rooms ).filter( ( [ , r ] ) => r.n > 0 && now - r.t < ROOM_FRESH ); }

	// the room for a new player: the one asked for (a friend's link) when it has space, else the fullest room with space
	// (a living city, not twenty half-empty rooms), else a new one
	async pick( want ) {

		const now = Date.now();
		this.use( 1, 0 );
		const L = this.level( now );
		if ( L.level >= 2 ) { await this.save(); return { paused: true, until: L.until }; }
		let name = null;
		if ( typeof want === 'string' && /^r\d{1,5}$/.test( want ) && this.rooms[ want ] && ( this.rooms[ want ].n < CAP || now - this.rooms[ want ].t > ROOM_FRESH ) ) name = want;
		if ( ! name ) {

			let best = - 1;
			for ( const [ k, r ] of Object.entries( this.rooms ) ) {

				const n = now - r.t > ROOM_FRESH ? 0 : r.n;
				if ( n < CAP && n > best ) { best = n; name = k; }

			}

		}

		if ( ! name ) { let i = 1; while ( this.rooms[ 'r' + i ] ) i ++; name = 'r' + i; }
		const r = this.rooms[ name ] || ( this.rooms[ name ] = { n: 0, t: now } );
		if ( now - r.t > ROOM_FRESH ) r.n = 0;
		r.n ++; r.t = now; // held until the room reports
		await this.save();
		return { room: name, level: L.level };

	}

	// a room's head count and what it used since its last report
	async report( room, n, req, gbs ) {

		const now = Date.now();
		this.use( 1 + ( req || 0 ), gbs || 0 );
		if ( typeof room === 'string' ) {

			if ( n > 0 ) this.rooms[ room ] = { n, t: now };
			else delete this.rooms[ room ];

		}

		await this.save();
		return this.level( now );

	}

	async count() {

		this.use( 1, 0 );
		const n = this.live().reduce( ( a, [ , r ] ) => a + r.n, 0 );
		const L = this.level();
		await this.save();
		return { n, rooms: this.live().length, level: L.level, until: L.until, used: L.used };

	}

	// the rooms with players in them (GET /api/live/who asks each for its roster)
	async roomNames() { return { rooms: this.live().map( ( [ k ] ) => k ), ...this.level() }; }

	async save() { await this.ctx.storage.put( { rooms: this.rooms, day: this.day } ); }

}

// ---------------------------------------------------------------------------------------------------------------------
export class LiveRoom extends DurableObject {

	constructor( ctx, env ) {

		super( ctx, env );
		this.P = new Map(); // socket -> player
		this.name = null; this.nextId = 1; this.level = 0;
		this.msgs = 0; this.req = 0; this.activeMs = 0; this.lastMsg = 0; this.reportT = Date.now(); this.reporting = false;
		this.M = { on: false, team: new Map(), goals: new Map(), score: [ 0, 0 ], owner: 0, own: 0, t0: 0, goalT: 0 }; // car football: lost with the room's sleep, and so is the match
		// after hibernation: the players come back from their sockets' attachments (positions come with the next state)
		for ( const ws of ctx.getWebSockets() ) {

			const a = ws.deserializeAttachment();
			if ( ! a ) continue;
			this.name = this.name || a.room;
			this.P.set( ws, { ...a, x: NaN, y: 0, z: NaN, t: 0, win: 0, winT: 0, dotsT: 0 } );
			if ( a.id >= this.nextId ) this.nextId = a.id + 1;

		}

	}

	async fetch( request ) {

		if ( request.headers.get( 'Upgrade' ) !== 'websocket' ) return new Response( 'expected websocket', { status: 426 } );
		const url = new URL( request.url );
		this.name = this.name || url.searchParams.get( 'room' );
		this.req ++;
		const pair = new WebSocketPair(), [ client, server ] = Object.values( pair );
		this.ctx.acceptWebSocket( server );
		const p = { id: 0, room: this.name, uid: 0, u: '', car: '', paint: 0, lk: '', lv: 0, pi: 0, vis: false, x: NaN, y: 0, z: NaN, t: 0, win: 0, winT: 0, dotsT: 0, at: Date.now() };
		this.P.set( server, p );
		server.serializeAttachment( this.att( p ) );
		return new Response( null, { status: 101, webSocket: client } );

	}

	att( p ) { return { id: p.id, room: p.room, uid: p.uid, u: p.u, car: p.car, paint: p.paint, lk: p.lk || '', lv: p.lv, pi: p.pi, vis: p.vis, v2: !! p.v2 }; }

	send( ws, m ) { try { ws.send( typeof m === 'string' || m instanceof ArrayBuffer || ArrayBuffer.isView( m ) ? m : JSON.stringify( m ) ); } catch { /* gone */ } }

	toAll( m, but ) { const s = JSON.stringify( m ); for ( const [ ws, q ] of this.P ) if ( ws !== but && q.id ) this.send( ws, s ); }

	headcount() { let n = 0; for ( const q of this.P.values() ) if ( q.id ) n ++; return n; }

	async webSocketMessage( ws, msg ) {

		const now = Date.now();
		this.msgs ++;
		if ( this.lastMsg ) this.activeMs += Math.min( now - this.lastMsg, IDLE_MS );
		this.lastMsg = now;
		const p = this.P.get( ws );
		if ( ! p ) { ws.close( 1011, 'unknown' ); return; }
		// flood: the socket goes
		if ( now - p.winT > 10000 ) { p.winT = now; p.win = 0; }
		if ( ++ p.win > ( this.M.team.has( p.id ) ? FB_MSGS_10S : MAX_MSGS_10S ) ) { this.drop( ws, 1008, 'flood' ); this.report(); return; }

		if ( typeof msg === 'string' ) await this.text( ws, p, msg, now );
		else if ( msg.byteLength === 9 ) this.pong( ws, msg, now );
		else if ( ( msg.byteLength || 0 ) === 32 ) this.ball( ws, p, msg, now );
		else this.state( ws, p, msg, now );

		// players who went silent (a tab put to sleep without a close)
		if ( this.msgs % 50 === 0 ) for ( const [ w, q ] of this.P ) if ( q.id && q.t && now - q.t > STALE_MS ) this.drop( w, 1001, 'stale' );
		if ( this.msgs - ( this.repMsgs || 0 ) >= REPORT_MSGS || now - this.reportT > REPORT_MS ) this.report();

	}

	async text( ws, p, msg, now ) {

		let j; try { j = JSON.parse( msg ); } catch { return; }
		if ( ! j || typeof j !== 'object' ) return;
		if ( j.t === 'hi' && ! p.id ) {

			if ( this.headcount() >= CAP ) { this.send( ws, { t: 'full' } ); ws.close( 4001, 'full' ); this.P.delete( ws ); return; }
			if ( typeof j.tok === 'string' && j.tok.length >= 20 && j.tok.length <= 100 && this.env.DB ) {

				const u = await this.env.DB.prepare( "select u.id, u.username from tokens t join users u on u.id = t.user_id where t.hash = ? and t.kind = 'session' and t.expires_at > ?" ).bind( await sha256( j.tok ), now ).first();
				if ( u && u.username ) { p.uid = u.id; p.u = u.username; p.vis = true; }

			}

			// the same player in a second tab: the old one goes
			if ( p.uid ) for ( const [ w, q ] of this.P ) if ( w !== ws && q.uid === p.uid ) this.drop( w, 4003, 'elsewhere' );
			p.id = this.nextId ++; if ( this.nextId > 65000 ) this.nextId = 1;
			p.car = carOk( j.car ) ? j.car : 'rally'; p.paint = paintOk( j.paint ) ? j.paint : 0; p.lk = lookOk( j.lk );
			p.lv = Number.isInteger( j.lv ) && j.lv > 0 && j.lv < 1000 ? j.lv : 0;
			p.pi = piOk( j.pi, p.car );
			p.t = now; p.v2 = j.v === 2;
			ws.serializeAttachment( this.att( p ) );
			const others = [];
			for ( const q of this.P.values() ) if ( q !== p && q.id && q.vis ) others.push( { id: q.id, u: q.u, car: q.car, paint: q.paint, lk: q.lk || '', lv: q.lv, pi: q.pi } );
			this.send( ws, { t: 'w', id: p.id, room: this.name, vis: p.vis, level: this.level, n: this.headcount(), cap: CAP, near: NEAR, players: others } );
			if ( p.vis ) this.toAll( { t: 'j', id: p.id, u: p.u, car: p.car, paint: p.paint, lk: p.lk || '', lv: p.lv, pi: p.pi }, ws );
			this.dots( ws, p, now );
			this.report();
			return;

		}

		if ( j.t === 'fb' && p.id ) { this.fb( ws, p, j, now ); return; }

		if ( j.t === 'car' && p.id ) {

			if ( ! carOk( j.car ) || ! paintOk( j.paint ) ) return;
			p.car = j.car; p.paint = j.paint; p.lk = lookOk( j.lk ); p.pi = piOk( j.pi, p.car );
			if ( Number.isInteger( j.lv ) && j.lv > 0 && j.lv < 1000 ) p.lv = j.lv;
			ws.serializeAttachment( this.att( p ) );
			if ( p.vis ) this.toAll( { t: 'c', id: p.id, car: p.car, paint: p.paint, lk: p.lk || '', lv: p.lv, pi: p.pi }, ws );

		}

	}

	// what time it is in this room: every client sets its clock by it (src/live-net.js RoomClock)
	pong( ws, msg, now ) {

		const b = msg instanceof ArrayBuffer ? msg : msg.buffer, o = new DataView( new ArrayBuffer( 17 ) );
		if ( new DataView( b ).getUint8( 0 ) !== 6 ) return;
		new Uint8Array( o.buffer ).set( new Uint8Array( b, 1, 8 ), 1 );
		o.setUint8( 0, 7 ); o.setFloat64( 9, now, true );
		this.send( ws, o.buffer );

	}

	// a 34-byte state as the 26-byte packet of the version before (a tab opened before the deploy)
	oldState( p, v ) {

		const o = new DataView( new ArrayBuffer( 26 ) ), c = x => Math.max( - 127, Math.min( 127, Math.round( x ) ) );
		o.setUint8( 0, 2 ); o.setUint16( 1, p.id, true ); o.setUint8( 3, v.getUint8( 1 ) );
		o.setUint16( 4, Math.floor( Date.now() / 10 ) % 65536, true );
		for ( const k of [ 4, 8, 12 ] ) o.setFloat32( k + 2, v.getFloat32( k, true ), true );
		o.setInt16( 18, v.getInt16( 16, true ), true ); o.setInt8( 20, c( v.getInt16( 18, true ) / 100 ) ); o.setInt8( 21, c( v.getInt16( 20, true ) / 100 ) );
		o.setInt16( 22, v.getInt16( 30, true ), true ); o.setInt8( 24, v.getInt8( 32 ) ); o.setUint8( 25, v.getUint8( 33 ) );
		return o.buffer;

	}

	state( ws, p, msg, now ) {

		if ( ! p.id ) return;
		const b = msg instanceof ArrayBuffer ? msg : msg.buffer;
		const n = b ? b.byteLength : 0;
		if ( n !== 24 && n !== 34 ) return;
		const v = new DataView( b ), v2 = n === 34;
		if ( v.getUint8( 0 ) !== ( v2 ? 8 : 1 ) ) return;
		const flags = v.getUint8( 1 ), x = v.getFloat32( 4, true ), y = v.getFloat32( 8, true ), z = v.getFloat32( 12, true );
		if ( ! Number.isFinite( x ) || ! Number.isFinite( y ) || ! Number.isFinite( z ) || Math.abs( x ) > 80000 || Math.abs( z ) > 80000 || Math.abs( y ) > 2000 ) return;
		// a jump the car cannot make: ignored, unless the client says it teleported (the big map, a respawn)
		if ( p.t && Number.isFinite( p.x ) && ! ( flags & 32 ) ) {

			const dt = Math.max( 0.05, ( now - p.t ) / 1000 );
			if ( Math.hypot( x - p.x, z - p.z ) > MAX_SPEED * dt + 30 ) return;

		}

		p.x = x; p.y = y; p.z = z; p.t = now;
		if ( p.vis ) {

			const out = new Uint8Array( n + 2 );
			out[ 0 ] = v2 ? 9 : 2; out[ 1 ] = p.id & 255; out[ 2 ] = p.id >> 8;
			out.set( new Uint8Array( b, 1, n - 1 ), 3 );
			// far players get a thinner stream: a car 300 m away needs no 20 states a second (a teleport always goes through)
			p.seq = ( p.seq || 0 ) + 1;
			const gap = p.sT ? now - p.sT : 1000; p.sT = now; p.gap = p.gap ? p.gap * 0.8 + gap * 0.2 : gap;
			const nth = p.gap > 120 || flags & 32 || p.seq % FAR_NTH === 0;
			let old = null;
			for ( const [ w, q ] of this.P ) {

				if ( w === ws || ! q.id || ! Number.isFinite( q.x ) ) continue;
				const d = Math.hypot( q.x - x, q.z - z );
				if ( d < ( nth ? NEAR : CLOSE ) ) this.send( w, v2 && ! q.v2 ? old || ( old = this.oldState( p, v ) ) : out );

			}

		}

		if ( now - p.dotsT > DOTS_MS ) this.dots( ws, p, now );

	}

	// ---------- car football ----------
	toMatch( m ) { const s = JSON.stringify( m ); for ( const [ ws, q ] of this.P ) if ( q.id && this.M.team.has( q.id ) ) this.send( ws, s ); }

	fbState( now, k ) {

		const M = this.M;
		return { t: 'fbs', on: M.on, left: M.on ? Math.max( 0, M.t0 + FB_MS - now ) : 0, score: M.score, teams: Object.fromEntries( M.team ), goals: Object.fromEntries( M.goals ), owner: M.owner, own: M.own, k: k ? 1 : 0 };

	}

	fb( ws, p, j, now ) {

		const M = this.M;
		if ( M.on && now > M.t0 + FB_MS ) this.fbEnd( 'time' );
		if ( j.a === 'join' ) {

			if ( ! p.vis || ! atArena( p.x, p.z ) ) { this.send( ws, { t: 'fbs', on: false, left: 0, score: [ 0, 0 ], teams: {}, goals: {}, owner: 0, own: M.own, k: 0, no: p.vis ? 'far' : 'guest' } ); return; }
			let kick = false;
			// before a match: a player who signed up alone and drove off is no opponent
			if ( ! M.on ) { const here = new Set(); for ( const q of this.P.values() ) if ( q.id && atArena( q.x, q.z ) ) here.add( q.id ); for ( const id of [ ...M.team.keys() ] ) if ( ! here.has( id ) ) { M.team.delete( id ); M.goals.delete( id ); } }
			if ( ! M.team.has( p.id ) ) {

				let a = 0, b = 0; for ( const t of M.team.values() ) if ( t ) b ++; else a ++;
				M.team.set( p.id, b < a ? 1 : 0 ); M.goals.set( p.id, 0 );
				if ( ! M.on && M.team.size >= 2 ) {

					// the second player is in: the match starts, the teams dealt in the order they came
					M.on = true; M.t0 = now; M.score = [ 0, 0 ]; M.owner = 0; M.own = ( M.own + 1 ) & 65535; M.goalT = 0; kick = true;
					let i = 0; for ( const id of M.team.keys() ) { M.team.set( id, i ++ & 1 ); M.goals.set( id, 0 ); }

				}

			}

			this.toMatch( this.fbState( now, kick ) );
			return;

		}

		if ( j.a === 'leave' ) { this.fbLeave( p.id, now ); return; }
		if ( j.a === 'goal' ) {

			if ( ! M.on || M.owner !== p.id || j.own !== M.own || now - M.goalT < FB_GOAL_GAP || ( j.e !== 1 && j.e !== - 1 ) ) return;
			// Kodu defends the south goal and scores in the north one
			const team = j.e === - 1 ? 0 : 1, by = M.team.get( p.id ) === team ? p.id : 0;
			M.score[ team ] ++; M.goalT = now; M.owner = 0; M.own = ( M.own + 1 ) & 65535;
			if ( by ) M.goals.set( by, ( M.goals.get( by ) || 0 ) + 1 );
			this.toMatch( { t: 'fbg', team, by, u: by ? p.u : '', score: M.score, own: M.own, goals: by ? M.goals.get( by ) : 0 } );

		}

	}

	fbLeave( id, now = Date.now() ) {

		const M = this.M;
		if ( ! M.team.has( id ) ) return;
		if ( M.on && M.team.size <= 2 ) { this.fbEnd( 'left' ); return; } // one player is no match (they all hear it, the leaver too)
		M.team.delete( id ); M.goals.delete( id );
		if ( M.owner === id ) { M.owner = 0; M.own = ( M.own + 1 ) & 65535; }
		this.toMatch( this.fbState( now ) );

	}

	fbEnd( why ) {

		const M = this.M;
		this.toMatch( { t: 'fbe', why, score: M.score, teams: Object.fromEntries( M.team ), goals: Object.fromEntries( M.goals ) } );
		this.M = { on: false, team: new Map(), goals: new Map(), score: [ 0, 0 ], owner: 0, own: ( M.own + 1 ) & 65535, t0: 0, goalT: 0 };

	}

	// the ball's state from the client that simulates it, passed on to everyone at the arena (players and onlookers)
	ball( ws, p, msg, now ) {

		const M = this.M;
		if ( ! p.id || ! M.on || ! M.team.has( p.id ) ) return;
		if ( now > M.t0 + FB_MS ) { this.fbEnd( 'time' ); return; }
		const b = msg instanceof ArrayBuffer ? msg : msg.buffer, v = new DataView( b );
		if ( v.getUint8( 0 ) !== 4 ) return;
		const flags = v.getUint8( 1 ), own = v.getUint16( 2, true ), x = v.getFloat32( 4, true ), y = v.getFloat32( 8, true ), z = v.getFloat32( 12, true );
		if ( ! atArena( x, z ) || ! Number.isFinite( y ) || Math.abs( y ) > 500 || own !== M.own ) return;
		if ( M.owner !== p.id ) {

			if ( ! ( flags & 1 ) ) return;
			M.owner = p.id; M.own = ( M.own + 1 ) & 65535; // the hand-over: the sender counts it the same way

		}

		const out = new Uint8Array( 34 ), o = new DataView( out.buffer );
		out[ 0 ] = 5; out[ 1 ] = flags; o.setUint16( 2, M.owner, true ); o.setUint16( 4, M.own, true );
		out.set( new Uint8Array( b, 4, 28 ), 6 );
		for ( const [ w, q ] of this.P ) if ( w !== ws && q.id && atArena( q.x, q.z ) ) this.send( w, out );

	}

	// everyone in the room for this player's maps
	dots( ws, p, now ) {

		p.dotsT = now;
		const list = [];
		for ( const q of this.P.values() ) if ( q !== p && q.id && q.vis && Number.isFinite( q.x ) ) list.push( q );
		const b = new ArrayBuffer( 4 + 10 * list.length ), v = new DataView( b );
		v.setUint8( 0, 3 ); v.setUint8( 1, this.level ); v.setUint16( 2, list.length, true );
		list.forEach( ( q, i ) => { v.setUint16( 4 + i * 10, q.id, true ); v.setFloat32( 6 + i * 10, q.x, true ); v.setFloat32( 10 + i * 10, q.z, true ); } );
		this.send( ws, b );

	}

	// who is in this room and where (the menu's Live linn page, GET /api/live/who): signed-in players with a position
	roster() {

		// n: everyone in the room, guests too (the page's room list shows how full each is)
		const out = [];
		for ( const q of this.P.values() ) if ( q.id && q.vis && q.u && Number.isFinite( q.x ) ) out.push( { u: q.u, car: q.car, lv: q.lv, pi: q.pi, x: Math.round( q.x ), z: Math.round( q.z ), room: this.name } );
		return { n: this.headcount(), players: out };

	}

	drop( ws, code, why ) {

		const p = this.P.get( ws );
		this.P.delete( ws );
		if ( p && p.id ) this.fbLeave( p.id );
		try { ws.close( code, why ); } catch { /* closed */ }
		if ( p && p.id && p.vis ) this.toAll( { t: 'l', id: p.id } );

	}

	async webSocketClose( ws ) { if ( this.P.has( ws ) ) { this.drop( ws, 1000, 'bye' ); this.report(); } }

	async webSocketError( ws ) { this.webSocketClose( ws ); }

	// head count and usage to the lobby; its answer is the limit guard's level
	async report() {

		if ( this.reporting || ! this.name ) return;
		this.reporting = true;
		const req = this.req + ( this.msgs - ( this.repMsgs || 0 ) ) / 20, gbs = this.activeMs / 1000 * 0.128;
		this.req = 0; this.repMsgs = this.msgs; this.activeMs = 0; this.reportT = Date.now();
		try {

			const lobby = lobbyOf( this.env );
			const L = await lobby.report( this.name, this.headcount(), req + 1, gbs );
			if ( L && L.level !== this.level ) {

				this.level = L.level;
				this.toAll( { t: 'lv', level: L.level, until: L.until } );
				if ( L.level >= 2 ) for ( const ws of [ ...this.P.keys() ] ) { this.send( ws, { t: 'bye', until: L.until } ); this.drop( ws, 4002, 'paused' ); }

			}

		} catch ( e ) { console.warn( 'live report', e && e.message ); } finally { this.reporting = false; }

	}

}
