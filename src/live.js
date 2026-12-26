import { paintHexOf } from './car-look.js';
import { piBadge } from './pi.js';
import * as THREE from 'three';
import { track } from './telemetry.js';
import { buildCar, carModel, hasCarModel, carLod, buildStill, LOD_CARS, carColors } from './car.js';
import { emblemOf, hasEmblem, onEmblem } from './avatar.js';
import { staggerAdds } from './reveal.js';
import { RoomClock, Remote, unwrap, sendHz, CLOSE } from './live-net.js';

// Live city (multiplayer stage 2, Dec 2026): other drivers in Tallinn at the same time. The worker's rooms
// (worker/live.js) pass on the states of the players within 800 m; this file sends our own state and draws everyone else where
// they are now: the newest state run on by its age on the room's clock (src/live-net.js, 26 Dec 2026).
// Martin's decisions (claude/multiplayer-skoop.md): only signed-in players are seen (a guest sees the others and is
// unseen), no collisions (a car that sits inside ours and every car during a timed run is see-through), no chat.
//
// Drawing (60 FPS rule): the full model for the nearest FULL_MAX cars within FULL_R metres, a light copy (the parked
// cars' LOD models, src/car.js buildStill) out to 800 m, past that only a dot on the maps. One model is built per frame.

const FULL_R = 150, LITE_R = 800, TAG_R = 150;
const PING_MS = 2000;             // the room's clock is asked this often (three times in a row at the start)
const DRIVE_R = 0.31;             // wheel radius for the spin of a remote car's wheels

const _v = new THREE.Vector3(), _e = new THREE.Euler( 0, 0, 0, 'YXZ' ), _q = new THREE.Quaternion();

export class Live {

	// o: { scene, camera, hud (element for the name labels), account, ground( x, z, y ), setEnv( car ), specOf( id ), worldToEN( x, z ), isTouch, store }
	constructor( o ) {

		Object.assign( this, o );
		this.group = staggerAdds( new THREE.Group() ); this.group.name = 'live';
		// a player's emblem sticker on their car arrives with their emblem (src/avatar.js asks the server in batches)
		onEmblem( ( name, L ) => { const k = ( name || '' ).toLowerCase(); for ( const r of this.R.values() ) if ( r.obj && r.obj.car && ( r.u || '' ).toLowerCase() === k ) r.obj.car.setEmblem( L ); } );
		this.scene.add( this.group );
		this.R = new Map();          // id -> remote player
		this.ws = null; this.state = 'off'; // off | connecting | on | paused | full
		this.me = 0; this.vis = false; this.room = null; this.level = 0;
		this.on = this.store.get( 'live', 1 ) !== 0;
		this.sendT = 0; this.near = false; this.retryT = 0; this.retryN = 0; this.until = 0;
		this.buf = new ArrayBuffer( 34 ); this.dv = new DataView( this.buf );
		this.clock = new RoomClock(); this.pb = new DataView( new ArrayBuffer( 9 ) ); this.pingT = 0; this.pings = 0; this.closest = Infinity; this.crowd = 0;
		this.lastCar = ''; this.lastPaint = null; this.jumped = false;
		this.fullMax = this.isTouch ? 3 : 6;
		this.pool = new Map();       // car|paint -> [ unused full models ]
		this.dotList = [];           // everyone in the room for the maps: { id, x, z }
		this.building = false;

	}

	setOn( on ) { this.on = on; this.store.set( 'live', on ? 1 : 0 ); if ( ! on ) this.close(); }

	// the number of others in our room the client knows of (the menu shows the lobby's total)
	get others() { let n = 0; for ( const r of this.R.values() ) if ( r.u ) n ++; return n; }

	// ---------- the connection ----------
	connect( room ) {

		if ( this.ws || ! this.on || this.asking ) return;
		// after a failed try: ask the (edge-cached) count first, so a paused city is not knocked on by every player
		if ( this.retryN > 0 && ! this.asked ) {

			this.asking = true;
			fetch( '/api/live/count' ).then( r => r.json() ).then( j => {

				this.asking = false;
				if ( j && j.level >= 2 ) { this.state = 'paused'; this.until = j.until; this.retryAt( j.until + Math.random() * 60000 ); return; }
				if ( j && j.off ) { this.retryAt( Date.now() + 3600000 ); return; }
				this.asked = true; this.connect( room );

			} ).catch( () => { this.asking = false; this.retry(); } );
			return;

		}

		this.asked = false;
		const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
		const q = room || this.wantRoom || new URLSearchParams( location.search ).get( 'room' );
		let ws;
		try { ws = new WebSocket( `${proto}//${location.host}/api/live${q && /^r\d{1,5}$/.test( q ) ? '?room=' + q : ''}` ); } catch { this.retry(); return; }
		ws.binaryType = 'arraybuffer';
		this.ws = ws; this.state = 'connecting';
		ws.onopen = () => {

			this.retryN = 0;
			this.clock.reset(); this.pings = 0; this.ping( performance.now() );
			ws.send( JSON.stringify( { t: 'hi', v: 2, tok: this.account.token || undefined, car: this.lastCar || undefined, paint: this.lastPaint ?? 0, lk: this.lastLook || '', lv: this.lv || 0, pi: this.lastPi || 0 } ) );

		};

		ws.onmessage = e => this.message( e.data );
		ws.onclose = e => {

			if ( this.ws !== ws ) return;
			this.ws = null; this.clear();
			if ( e.code === 4002 ) { this.state = 'paused'; this.retryAt( ( this.until || Date.now() + 3600000 ) + Math.random() * 60000 ); return; }
			if ( e.code === 4003 ) { this.state = 'elsewhere'; this.retryAt( Date.now() + 600000 ); return; } // the same player opened the game in another tab
			if ( e.code === 4001 ) { this.state = 'full'; this.retryAt( Date.now() + 30000 ); return; }
			this.state = 'off';
			this.retry();

		};

		ws.onerror = () => {};

	}

	retry() { this.retryN ++; this.retryAt( Date.now() + Math.min( 300000, 3000 * 2 ** Math.min( 7, this.retryN ) ) * ( 0.75 + Math.random() * 0.5 ) ); }

	retryAt( t ) { this.retryT = t; }

	close() { const ws = this.ws; this.ws = null; if ( ws ) try { ws.close( 1000 ); } catch { /* closed */ } this.clear(); this.state = 'off'; }

	// the Live linn page's pick (15 Dec 2026): that room next time we connect (now, if we are in another)
	join( room ) { this.wantRoom = /^r\d{1,5}$/.test( room || '' ) ? room : null; if ( this.ws && this.room && this.wantRoom && this.room !== this.wantRoom ) { this.close(); this.retryT = 0; } }

	// a new sign-in (or out): the room has to hear who we are again
	reconnect() { if ( this.ws ) { this.close(); this.retryT = Date.now() + 300; } }

	clear() { for ( const id of [ ...this.R.keys() ] ) this.remove( id ); this.dotList = []; this.me = 0; if ( this.onFb ) this.onFb( { t: 'fbx' } ); }

	// car football (src/football.js): its messages ride this socket; a seen (signed-in) player in a room can play
	get canPlay() { return !! ( this.ws && this.ws.readyState === 1 && this.me && this.vis ); }
	sendText( o ) { if ( this.ws && this.ws.readyState === 1 && this.me ) try { this.ws.send( JSON.stringify( o ) ); } catch { /* closing */ } }
	sendBin( b ) { if ( this.ws && this.ws.readyState === 1 && this.me ) try { this.ws.send( b ); } catch { /* closing */ } }
	// the teams of a match on the name labels: { id: 0 Kodu | 1 Külalised }, null when there is none
	setTeams( T ) { this.teams = T || null; for ( const r of this.R.values() ) if ( r.tagE ) { const t = T ? T[ r.id ] : undefined; if ( t === undefined ) delete r.tagE.dataset.team; else r.tagE.dataset.team = t; } }

	message( d ) {

		if ( typeof d === 'string' ) {

			let j; try { j = JSON.parse( d ); } catch { return; }
			switch ( j.t ) {

				case 'w': if ( ! this.tracked ) { this.tracked = 1; track( 'live', j.room, j.vis ? 'seen' : 'guest', j.n ); } this.me = j.id; this.vis = j.vis; this.room = j.room; this.level = j.level; this.state = 'on'; for ( const p of j.players || [] ) this.add( p ); this.sentAt = 0; break;
				case 'j': this.add( j ); this.sentAt = 0; break; // a newcomer sees us at once
				case 'l': this.remove( j.id ); break;
				case 'c': { const r = this.R.get( j.id ); if ( r ) { r.car = j.car; r.paint = j.paint; r.lk = j.lk || ''; r.lv = j.lv || r.lv; r.pi = j.pi || 0; this.drop( r ); this.tag( r ); } break; }
				case 'lv': this.level = j.level; this.until = j.until || 0; break;
				case 'bye': this.until = j.until || 0; break;
				case 'full': this.state = 'full'; break;
				default: if ( typeof j.t === 'string' && j.t.startsWith( 'fb' ) && this.onFb ) this.onFb( j ); // car football (src/football.js)

			}

			return;

		}

		const v = new DataView( d ), type = v.getUint8( 0 );
		if ( type === 9 && d.byteLength === 36 ) this.snap( v );
		else if ( type === 7 && d.byteLength === 17 ) this.clock.pong( v.getFloat64( 1, true ), performance.now(), v.getFloat64( 9, true ) );
		else if ( type === 2 && d.byteLength === 26 ) this.snap( v, true ); // from a tab still on the version before 26 Dec 2026
		else if ( type === 5 && d.byteLength === 34 ) { if ( this.onBall ) this.onBall( v ); }
		else if ( type === 3 ) {

			this.level = v.getUint8( 1 );
			const n = v.getUint16( 2, true ), L = [];
			for ( let i = 0; i < n && 4 + i * 10 + 10 <= d.byteLength; i ++ ) L.push( { id: v.getUint16( 4 + i * 10, true ), x: v.getFloat32( 6 + i * 10, true ), z: v.getFloat32( 10 + i * 10, true ) } );
			this.dotList = L; this.dotsAt = performance.now();

		}

	}

	add( p ) {

		if ( ! p || ! p.id || p.id === this.me ) return;
		let r = this.R.get( p.id );
		if ( ! r ) { r = { id: p.id, net: new Remote(), obj: null, kind: null, x: NaN, y: 0, z: NaN, dist: Infinity }; this.R.set( p.id, r ); }
		r.u = p.u; r.car = p.car; r.paint = p.paint; r.lk = p.lk || ''; r.lv = p.lv || 0; r.pi = p.pi || 0;
		this.tag( r );

	}

	remove( id ) {

		const r = this.R.get( id );
		if ( ! r ) return;
		this.drop( r );
		if ( r.tagE ) r.tagE.remove();
		this.R.delete( id );

	}

	// asks the room what time it is
	ping( now ) { this.pingT = now; this.pings ++; this.pb.setUint8( 0, 6 ); this.pb.setFloat64( 1, now, true ); try { this.ws.send( this.pb.buffer ); } catch { /* closing */ } }

	// a state from the room (layout: the head of worker/live.js; byte k of the sender's state is at k + 2 here).
	// old: the 26-byte one, with no velocity and the sender's own clock
	snap( v, old ) {

		const r = this.R.get( v.getUint16( 1, true ) );
		if ( ! r || ! this.clock.ready ) return; // not introduced yet (a guest's state never comes)
		const now = performance.now(), T = this.clock.now( now ), flags = v.getUint8( 3 );
		const s = { flags, p: new THREE.Vector3( v.getFloat32( 6, true ), v.getFloat32( 10, true ), v.getFloat32( 14, true ) ), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: 0, t: 0 };
		if ( old ) {

			s.speed = v.getInt16( 22, true ) / 100; s.steer = v.getInt8( 24 ) / 200; s.t = T - 60;
			_e.set( v.getInt8( 20 ) / 100, v.getInt16( 18, true ) / 1e4, v.getInt8( 21 ) / 100 ); s.q.setFromEuler( _e );
			const o = r.net.s, dt = o ? ( s.t - o.t ) / 1000 : 0; if ( dt > 0.05 && dt < 1.5 ) s.v.copy( s.p ).sub( o.p ).divideScalar( dt );

		} else {

			s.t = Math.min( T, unwrap( v.getUint16( 4, true ), T ) );
			_e.set( v.getInt16( 20, true ) / 1e4, v.getInt16( 18, true ) / 1e4, v.getInt16( 22, true ) / 1e4 ); s.q.setFromEuler( _e );
			s.v.set( v.getInt16( 24, true ), v.getInt16( 26, true ), v.getInt16( 28, true ) ).divideScalar( 100 );
			s.w = v.getInt16( 30, true ) / 1000; s.speed = v.getInt16( 32, true ) / 100; s.steer = v.getInt8( 34 ) / 200;

		}

		const was = r.net.s;
		if ( ! r.net.push( s, T, !! ( flags & 32 ) ) ) return;
		if ( was ) { const d = s.t - was.t; r.gap = r.gap === undefined ? d : d < r.gap ? r.gap * 0.4 + d * 0.6 : r.gap * 0.85 + d * 0.15; }
		this.age = this.age === undefined ? T - s.t : this.age * 0.95 + ( T - s.t ) * 0.05; // how old a state is when it comes (telemetry)
		// a state from someone means they are within 800 m of us: if we were sending every 5 s, answer now so they see us too
		if ( ! this.near ) { this.near = true; this.sentAt = 0; }
		r.seen = now;

	}

	// ---------- every frame ----------
	// me: { pos (visual), quat, speed, steer, rpm, brake, reverse, smoke, nitro, run, car, paint, lv, playing }
	update( dt, me ) {

		const now = performance.now();
		if ( ! this.ws && this.on && me.playing && Date.now() >= this.retryT ) { this.tok = this.account.token; this.connect(); }
		// signed in or out: the room has to hear who we are again (a guest is not seen)
		if ( this.ws && ( this.account.token || null ) !== ( this.tok || null ) ) { this.close(); this.retryT = 0; }
		if ( this.ws && this.ws.readyState === 1 && this.me ) {

			if ( me.car !== this.lastCar || me.paint !== this.lastPaint || ( me.look || '' ) !== ( this.lastLook || '' ) || me.lv !== this.lv || me.pi !== this.lastPi ) {

				this.lastCar = me.car; this.lastPaint = me.paint; this.lastLook = me.look || ''; this.lv = me.lv; this.lastPi = me.pi;
				this.ws.send( JSON.stringify( { t: 'car', car: me.car, paint: me.paint, lk: me.look || '', lv: me.lv, pi: me.pi } ) );

			}

			if ( now - this.pingT > ( this.pings < 4 ? 250 : PING_MS ) ) this.ping( now );
			// one line a session on how the network does: the round trip to the room and the age of a state on arrival
			if ( ! this.netSaid && this.age !== undefined && this.pings > 20 ) { this.netSaid = 1; track( 'live', 'net', Math.round( this.age ) + ' ms', Math.round( this.clock.rtt ) ); }

			// how often: by the nearest other driver (src/live-net.js sendHz), a trickle of one in five seconds alone
			let d = Infinity, crowd = 0;
			for ( const r of this.R.values() ) { if ( r.dist < d ) d = r.dist; if ( r.dist < CLOSE ) crowd ++; if ( now - ( r.seen || - 1e9 ) < 3000 ) d = Math.min( d, 800 ); }
			for ( const q of this.dotList ) d = Math.min( d, Math.hypot( q.x - me.pos.x, q.z - me.pos.z ) );
			this.near = d < 1000;
			const still = me.vel.lengthSq() < 0.01 && Math.abs( me.w ) < 0.02 && ! me.smoke;
			const gap = 1000 / ( this.teams ? Math.max( 10, sendHz( 0, crowd, this.level, false ) ) : sendHz( d, crowd, this.level, still ) );
			// by the clock, not by frames (a slow frame rate must not slow the sending); 4 ms early is this frame, not the next
			const since = now - ( this.sentAt || 0 );
			if ( this.clock.ready && ( since >= gap - 4 || ( this.jumped && since >= 100 ) ) ) { this.sentAt = since < gap * 2 ? this.sentAt + gap : now; if ( this.sentAt > now ) this.sentAt = now; this.send( me, now ); }

		} else { this.lastCar = me.car; this.lastPaint = me.paint; this.lastLook = me.look || ''; this.lv = me.lv; this.lastPi = me.pi; }

		this.draw( dt, now, me );

	}

	// the map or a respawn moved us: the next state says so (the room lets the jump through, the others do not glide)
	teleported() { this.jumped = true; }

	send( me, now ) {

		const v = this.dv;
		_e.setFromQuaternion( me.quat, 'YXZ' );
		let f = 0;
		if ( me.brake > 0.1 ) f |= 1; if ( me.reverse ) f |= 2; if ( me.smoke ) f |= 4; if ( me.nitro > 0.05 ) f |= 8;
		if ( this.jumped ) f |= 32; if ( me.run ) f |= 64;
		this.jumped = false;
		const c = ( x, a ) => Math.max( - a, Math.min( a, Math.round( x ) ) ), i16 = ( at, x ) => v.setInt16( at, c( x, 32767 ), true );
		v.setUint8( 0, 8 ); v.setUint8( 1, f ); v.setUint16( 2, Math.round( this.clock.now( now ) ) % 65536, true );
		v.setFloat32( 4, me.pos.x, true ); v.setFloat32( 8, me.pos.y, true ); v.setFloat32( 12, me.pos.z, true );
		i16( 16, _e.y * 1e4 ); i16( 18, _e.x * 1e4 ); i16( 20, _e.z * 1e4 );
		i16( 22, me.vel.x * 100 ); i16( 24, me.vel.y * 100 ); i16( 26, me.vel.z * 100 ); i16( 28, me.w * 1000 );
		i16( 30, me.speed * 100 ); v.setInt8( 32, c( me.steer * 200, 127 ) ); v.setUint8( 33, Math.max( 0, Math.min( 255, Math.round( me.rpm / 40 ) ) ) );
		try { this.ws.send( this.buf ); } catch { /* closing */ }

	}

	// where a remote car is now (src/live-net.js Remote)
	pose( r, T, dt ) {

		const n = r.net;
		if ( ! this.clock.ready || ! n.pose( T, dt ) ) return false;
		const s = n.s;
		r.x = n.p.x; r.y = n.p.y; r.z = n.p.z; r.q = n.q; r.s = s;
		const k = 1 - Math.exp( - 14 * dt );
		r.sp = ( r.sp ?? s.speed ) + ( s.speed - ( r.sp ?? s.speed ) ) * k; r.st = ( r.st ?? s.steer ) + ( s.steer - ( r.st ?? s.steer ) ) * k;
		return true;

	}

	// does this car sit inside ours? (side by side and nose to tail stay solid; a little more room to turn solid again)
	inside( r, me, was ) {

		if ( r.dist > 6 ) return false;
		_v.set( r.x - me.pos.x, r.y - me.pos.y, r.z - me.pos.z ).applyQuaternion( _q.copy( me.quat ).invert() );
		const m = was ? 0.25 : 0;
		return Math.abs( _v.x ) < 1.6 + m && Math.abs( _v.z ) < 4 + m && Math.abs( _v.y ) < 2;

	}

	draw( dt, now, me ) {

		const list = [], T = this.clock.ready ? this.clock.now( now ) : 0;
		for ( const r of this.R.values() ) {

			// gone quiet (Martin, 21 Dec 2026: a driver long gone still stood at an old place). The room only passes on states within
			// 800 m, so silence mostly means they drove off: away once no state came for 2.5 send intervals (at least 2 s, at
			// most the 20 s of old), or at once when the map dots put them 60 m from where we draw them.
			const quiet = now - ( r.seen || 0 ), dot = this.dotOf( r.id );
			const stale = quiet > Math.min( 20000, Math.max( 2000, ( r.gap || 250 ) * 2.5 + 500 ) ) || ( dot && quiet > 1000 && this.dotsAt > r.seen && Math.hypot( dot.x - r.x, dot.z - r.z ) > 60 );
			if ( stale && r.net.s ) { r.net.reset(); r.gap = undefined; r.sp = undefined; r.st = undefined; } // a fresh start when they come back
			if ( ! r.u || stale || ! this.pose( r, T, Math.min( 0.25, dt ) ) ) { r.dist = Infinity; if ( r.obj ) this.drop( r ); this.placeTag( r, false ); continue; }
			r.dist = Math.hypot( r.x - me.pos.x, r.z - me.pos.z );
			list.push( r );

		}

		list.sort( ( a, b ) => a.dist - b.dist );
		let full = 0;
		for ( const r of list ) {

			let want = r.dist < FULL_R && full < this.fullMax ? 'full' : r.dist < LITE_R ? 'lite' : null;
			// a little hysteresis: a full car just past 150 m stays full while there is room
			if ( want === 'lite' && r.kind === 'full' && r.dist < FULL_R + 25 && full < this.fullMax ) want = 'full';
			if ( want === 'full' ) full ++;
			if ( want !== r.kind ) {

				if ( ! want ) { this.drop( r ); continue; }
				// a full model is built at most one a frame (and only once its car is loaded); the light copy stands in meanwhile
				if ( want === 'full' ) { if ( ( this.building || ! this.makeFull( r ) ) && ! r.kind ) this.makeLite( r ); } else this.makeLite( r );

			}

			const o = r.obj;
			if ( ! o ) { this.placeTag( r, false ); continue; }
			o.root.position.set( r.x, r.y, r.z );
			o.root.quaternion.copy( r.q );
			const s = r.s || {};
			if ( o.car ) {

				const c = o.car, sp = r.sp ?? s.speed ?? 0;
				c.wheels.forEach( ( w, i ) => { if ( i < 2 ) w.pivot.rotation.y = r.st ?? s.steer ?? 0; w.spin.rotation.x += sp / DRIVE_R * dt; } );
				if ( c.moto ) { c.root.updateMatrixWorld(); c.wheels.forEach( w => { w.pivot.position.y = w.baseY; } ); c.moto.pose( dt, { steer: r.st ?? s.steer ?? 0, thr: 0.4 } ); } // the fork, the swingarm and the rider (moto-look.js)
				c.setBrake( s.flags & 1 ? 1 : 0 ); c.setReverse( s.flags & 2 ? 1 : 0 );
				c.nitro && c.nitro( s.flags & 8 ? 1 : 0 );
				c.animate( dt );
				if ( c.shadow ) {

					const gy = this.ground ? this.ground( r.x, r.z, r.y ) : r.y;
					c.shadow.position.set( r.x, gy + 0.1, r.z ); _e.setFromQuaternion( r.q, 'YXZ' ); c.shadow.rotation.z = _e.y;
					c.shadow.visible = Math.abs( r.y - gy ) < 4;

				}

			}

			// see-through: during our own timed run (Martin) and where the cars would sit inside each other
			this.seeThrough( o, !! me.run || this.inside( r, me, o.ghost ) );
			this.placeTag( r, r.dist < TAG_R && r.dist > 9 && ! me.hideTags );

		}

	}

	dotOf( id ) { for ( const d of this.dotList ) if ( d.id === id ) return d; return null; }

	paintHex( r ) {

		const special = r.lk && paintHexOf( r.lk ); if ( special ) return special;
		if ( typeof r.paint === 'string' ) return r.paint;
		const C = carColors( r.car );
		return C && C.length ? '#' + new THREE.Color( C[ ( r.paint || 0 ) % C.length ] ).getHexString() : '#9aa4ad';

	}

	makeFull( r ) {

		const id = r.car;
		if ( ! this.specOf( id ) ) return false;
		if ( ! hasCarModel( id ) ) { carModel( id ); return false; }
		const key = id + '|' + r.paint + '|' + ( r.lk || '' ), P = this.pool.get( key );
		let o = P && P.pop();
		if ( ! o ) {

			this.building = true;
			const c = buildCar( id, typeof r.paint === 'string' ? r.paint : r.paint || 0 );
			if ( r.lk ) c.setLook( r.lk ); // a gift of the daily streak: paint, wrap, sticker
			if ( c.sit ) c.body.position.y -= c.sit;
			c.root.traverse( m => { if ( m.isMesh ) { m.castShadow = false; m.receiveShadow = true; m.userData.sh = 1; } } );
			this.setEnv && this.setEnv( c );
			o = { key, root: c.root, car: c, shadow: c.shadow, mats: null, ghost: false };
			requestAnimationFrame( () => { this.building = false; } );

		}

		this.drop( r );
		o.car.setEmblem( r.u && hasEmblem( r.u ) ? emblemOf( r.u ) : null );
		r.obj = o; r.kind = 'full';
		this.group.add( o.root ); if ( o.shadow ) this.group.add( o.shadow );
		return true;

	}

	makeLite( r ) {

		const id = r.car, hex = this.paintHex( r );
		this.drop( r );
		const root = new THREE.Group();
		const o = { key: null, root, car: null, mats: null, ghost: false };
		if ( LOD_CARS.has( id ) ) {

			carLod( id ).then( ok => {

				if ( ! ok || r.obj !== o ) return;
				const s = buildStill( id, r.paint === 0 && ! ( r.lk && paintHexOf( r.lk ) ) ? 0 : hex );
				s.root.traverse( m => { if ( m.isMesh ) { m.castShadow = false; m.userData.sh = 1; } } );
				if ( o.box ) { root.remove( o.box ); o.box.material.dispose(); o.box = null; }
				root.add( s.root ); o.still = s; o.mats = null;

			} );

		}

		// the box until (or instead of) the light copy: the car's size, in its paint
		o.box = new THREE.Mesh( Live.boxGeo || ( Live.boxGeo = new THREE.BoxGeometry( 1.75, 1.2, 4.3 ).translate( 0, 0.75, 0 ) ), new THREE.MeshStandardMaterial( { color: hex, roughness: 0.5, metalness: 0.2 } ) );
		o.box.userData.sh = 1;
		root.add( o.box );
		r.obj = o; r.kind = 'lite';
		this.group.add( root );

	}

	drop( r ) {

		const o = r.obj;
		if ( ! o ) return;
		this.group.remove( o.root ); if ( o.shadow ) this.group.remove( o.shadow );
		this.seeThrough( o, false );
		if ( o.car && o.key ) {

			const P = this.pool.get( o.key ) || [];
			if ( P.length < 2 ) { P.push( o ); this.pool.set( o.key, P ); } else o.car.dispose();

		} else {

			if ( o.box ) o.box.material.dispose();
			if ( o.still ) o.still.dispose();

		}

		r.obj = null; r.kind = null;

	}

	// every material of the car swapped for a see-through one in its paint (kept, so the swap back is free)
	seeThrough( o, on ) {

		if ( o.ghost === on ) return;
		o.ghost = on;
		if ( on && ! o.mats ) {

			o.mats = new Map();
			const tint = new THREE.MeshBasicMaterial( { color: 0xbfe3ff, transparent: true, opacity: 0.34, depthWrite: false } );
			o.root.traverse( m => { if ( m.isMesh ) o.mats.set( m, [ m.material, tint ] ); } );

		}

		if ( ! o.mats ) return;
		for ( const [ m, [ real, ghost ] ] of o.mats ) m.material = on ? ghost : real;
		if ( o.shadow ) o.shadow.visible = ! on;

	}

	// the name over a car: an HTML label ("name 12": the level in a chip) moved every frame over the car
	tag( r ) {

		if ( ! this.tagRoot ) {

			this.tagRoot = document.createElement( 'div' ); this.tagRoot.id = 'live-tags';
			( this.hud || document.body ).prepend( this.tagRoot );

		}

		if ( ! r.tagE ) { r.tagE = document.createElement( 'div' ); r.tagE.className = 'lt'; r.tagE.innerHTML = '<b></b><span></span><i></i>'; r.tagE.style.display = 'none'; this.tagRoot.append( r.tagE ); }
		r.tagE.firstChild.textContent = r.u || '';
		{ const p = piBadge( r.car, r.pi, true ); r.tagE.children[ 1 ].replaceChildren( ...( p ? [ p ] : [] ) ); } // the car's class only: name and class (Martin, 21 Dec 2026: no index number over the car)
		r.tagE.lastChild.textContent = r.lv ? r.lv : '';
		r.tagE.lastChild.style.display = r.lv ? '' : 'none';
		if ( this.teams && this.teams[ r.id ] !== undefined ) r.tagE.dataset.team = this.teams[ r.id ];

	}

	placeTag( r, on ) {

		const e = r.tagE;
		if ( ! e ) return;
		if ( on && this.camera ) {

			_v.set( r.x, r.y + 2.1, r.z ).project( this.camera );
			on = _v.z < 1 && Math.abs( _v.x ) < 1.05 && Math.abs( _v.y ) < 1.05;
			if ( on ) e.style.transform = `translate(${ ( ( _v.x + 1 ) / 2 * innerWidth ).toFixed( 1 )}px,${ ( ( 1 - _v.y ) / 2 * innerHeight ).toFixed( 1 )}px) translate(-50%,-100%)`;

		}

		const d = on ? '' : 'none';
		if ( e.style.display !== d ) e.style.display = d;

	}

	// where a player of the room is drawn right now, or null (the achievements: driving together, a hello)
	at( r ) { return r.u && r.dist < LITE_R && Number.isFinite( r.x ) && Number.isFinite( r.z ) ? r : null; }

	// everyone in the room for the maps, in L-EST: { E, N, name, near }
	dots() {

		const out = [];
		for ( const d of this.dotList ) {

			const r = this.R.get( d.id );
			if ( ! r || ! r.u ) continue;
			// a car we see up close: where it is drawn, not where it was five seconds ago
			const x = r.dist < LITE_R && Number.isFinite( r.x ) ? r.x : d.x, z = r.dist < LITE_R && Number.isFinite( r.z ) ? r.z : d.z;
			out.push( { ...this.worldToEN( x, z ), name: r.u, x, z } );

		}

		return out;

	}

}
