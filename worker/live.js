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
// Text messages are JSON: client hi { t: 'hi', tok, car, paint, lv }, car { t: 'car', car, paint };
// room w (welcome), j (join), l (leave), c (car change), lv (limit level), bye (paused).

import { DurableObject } from 'cloudflare:workers';

export const CAP = 64;            // players in one room (Martin, 14 Dec 2026: 64)
const NEAR = 800;                 // full states within this many metres
const DOTS_MS = 5000;             // the map dots this often
const REPORT_MS = 5 * 60000, REPORT_MSGS = 2000; // a room tells the lobby its usage this often
const ROOM_FRESH = 15 * 60000;    // a room that has not reported for this long is treated as empty
const STALE_MS = 90000;           // a player who sent nothing for this long is dropped
const MAX_MSGS_10S = 90;          // more than this in ten seconds and the socket is closed
const MAX_SPEED = 130;            // m/s between two states (no teleport flag): faster is ignored
const IDLE_MS = 10000;            // a room with no message for this long hibernates (billing stops)

const dayOf = t => Math.floor( t / 86400000 );
const nextMidnight = t => ( dayOf( t ) + 1 ) * 86400000;

async function sha256( s ) {

	const d = await crypto.subtle.digest( 'SHA-256', new TextEncoder().encode( s ) );
	return [ ...new Uint8Array( d ) ].map( b => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );

}

const carOk = c => typeof c === 'string' && /^[a-z0-9_-]{1,24}$/.test( c );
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
		const p = { id: 0, room: this.name, uid: 0, u: '', car: '', paint: 0, lv: 0, vis: false, x: NaN, y: 0, z: NaN, t: 0, win: 0, winT: 0, dotsT: 0, at: Date.now() };
		this.P.set( server, p );
		server.serializeAttachment( this.att( p ) );
		return new Response( null, { status: 101, webSocket: client } );

	}

	att( p ) { return { id: p.id, room: p.room, uid: p.uid, u: p.u, car: p.car, paint: p.paint, lv: p.lv, vis: p.vis }; }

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
		if ( ++ p.win > MAX_MSGS_10S ) { this.drop( ws, 1008, 'flood' ); this.report(); return; }

		if ( typeof msg === 'string' ) await this.text( ws, p, msg, now );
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
			p.car = carOk( j.car ) ? j.car : 'rally'; p.paint = paintOk( j.paint ) ? j.paint : 0;
			p.lv = Number.isInteger( j.lv ) && j.lv > 0 && j.lv < 1000 ? j.lv : 0;
			p.t = now;
			ws.serializeAttachment( this.att( p ) );
			const others = [];
			for ( const q of this.P.values() ) if ( q !== p && q.id && q.vis ) others.push( { id: q.id, u: q.u, car: q.car, paint: q.paint, lv: q.lv } );
			this.send( ws, { t: 'w', id: p.id, room: this.name, vis: p.vis, level: this.level, n: this.headcount(), cap: CAP, near: NEAR, players: others } );
			if ( p.vis ) this.toAll( { t: 'j', id: p.id, u: p.u, car: p.car, paint: p.paint, lv: p.lv }, ws );
			this.dots( ws, p, now );
			this.report();
			return;

		}

		if ( j.t === 'car' && p.id ) {

			if ( ! carOk( j.car ) || ! paintOk( j.paint ) ) return;
			p.car = j.car; p.paint = j.paint;
			if ( Number.isInteger( j.lv ) && j.lv > 0 && j.lv < 1000 ) p.lv = j.lv;
			ws.serializeAttachment( this.att( p ) );
			if ( p.vis ) this.toAll( { t: 'c', id: p.id, car: p.car, paint: p.paint, lv: p.lv }, ws );

		}

	}

	state( ws, p, msg, now ) {

		if ( ! p.id ) return;
		const b = msg instanceof ArrayBuffer ? msg : msg.buffer;
		if ( ! b || b.byteLength !== 24 ) return;
		const v = new DataView( b );
		if ( v.getUint8( 0 ) !== 1 ) return;
		const flags = v.getUint8( 1 ), x = v.getFloat32( 4, true ), y = v.getFloat32( 8, true ), z = v.getFloat32( 12, true );
		if ( ! Number.isFinite( x ) || ! Number.isFinite( y ) || ! Number.isFinite( z ) || Math.abs( x ) > 80000 || Math.abs( z ) > 80000 || Math.abs( y ) > 2000 ) return;
		// a jump the car cannot make: ignored, unless the client says it teleported (the big map, a respawn)
		if ( p.t && Number.isFinite( p.x ) && ! ( flags & 32 ) ) {

			const dt = Math.max( 0.05, ( now - p.t ) / 1000 );
			if ( Math.hypot( x - p.x, z - p.z ) > MAX_SPEED * dt + 30 ) return;

		}

		p.x = x; p.y = y; p.z = z; p.t = now;
		if ( p.vis ) {

			const out = new Uint8Array( 26 );
			out[ 0 ] = 2; out[ 1 ] = p.id & 255; out[ 2 ] = p.id >> 8;
			out.set( new Uint8Array( b, 1, 23 ), 3 );
			for ( const [ w, q ] of this.P ) {

				if ( w === ws || ! q.id || ! Number.isFinite( q.x ) ) continue;
				if ( Math.abs( q.x - x ) < NEAR && Math.abs( q.z - z ) < NEAR && Math.hypot( q.x - x, q.z - z ) < NEAR ) this.send( w, out );

			}

		}

		if ( now - p.dotsT > DOTS_MS ) this.dots( ws, p, now );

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
		for ( const q of this.P.values() ) if ( q.id && q.vis && q.u && Number.isFinite( q.x ) ) out.push( { u: q.u, car: q.car, lv: q.lv, x: Math.round( q.x ), z: Math.round( q.z ), room: this.name } );
		return { n: this.headcount(), players: out };

	}

	drop( ws, code, why ) {

		const p = this.P.get( ws );
		this.P.delete( ws );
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

			const lobby = this.env.LOBBY.get( this.env.LOBBY.idFromName( 'lobby' ) );
			const L = await lobby.report( this.name, this.headcount(), req + 1, gbs );
			if ( L && L.level !== this.level ) {

				this.level = L.level;
				this.toAll( { t: 'lv', level: L.level, until: L.until } );
				if ( L.level >= 2 ) for ( const ws of [ ...this.P.keys() ] ) { this.send( ws, { t: 'bye', until: L.until } ); this.drop( ws, 4002, 'paused' ); }

			}

		} catch ( e ) { console.warn( 'live report', e && e.message ); } finally { this.reporting = false; }

	}

}
