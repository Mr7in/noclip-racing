import { paintHexOf } from './car-look.js';
import { piBadge } from './pi.js';
import * as THREE from 'three';
import { track } from './telemetry.js';
import { buildCar, carModel, hasCarModel, carLod, buildStill, LOD_CARS, carColors } from './car.js';
import { emblemOf, hasEmblem, onEmblem } from './avatar.js';
import { staggerAdds } from './reveal.js';

// Live city (multiplayer stage 2, Dec 2026): other drivers in Tallinn at the same time. The worker's rooms
// (worker/live.js) pass on the states of the players within 800 m; this file sends our own state, keeps a short buffer of
// everyone else's and draws them a little in the past, smoothly between the states that came.
// Martin's decisions (claude/multiplayer-skoop.md): only signed-in players are seen (a guest sees the others and is
// unseen), no collisions (a car closer than 6 m and every car during a timed run is see-through), no chat.
//
// Drawing (60 FPS rule): the full model for the nearest FULL_MAX cars within FULL_R metres, a light copy (the parked
// cars' LOD models, src/car.js buildStill) out to 800 m, past that only a dot on the maps. One model is built per frame.

const FULL_R = 150, LITE_R = 800, TAG_R = 150, SEE_THROUGH_R = 6;
const NEAR_FAST = 1000;           // someone within this many metres: we send 4 times a second, else every 5 s
const HZ_NEAR = 4, HZ_SLOW = 2, HZ_ALONE = 0.2;
const DRIVE_R = 0.31;             // wheel radius for the spin of a remote car's wheels

const _v = new THREE.Vector3(), _e = new THREE.Euler( 0, 0, 0, 'YXZ' ), _q = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();

// Catmull-Rom between p1 and p2 (smooth through four states)
const cr = ( p0, p1, p2, p3, t ) => { const t2 = t * t, t3 = t2 * t; return 0.5 * ( 2 * p1 + ( p2 - p0 ) * t + ( 2 * p0 - 5 * p1 + 4 * p2 - p3 ) * t2 + ( 3 * p1 - p0 - 3 * p2 + p3 ) * t3 ); };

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
		this.buf = new ArrayBuffer( 24 ); this.dv = new DataView( this.buf );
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
			ws.send( JSON.stringify( { t: 'hi', tok: this.account.token || undefined, car: this.lastCar || undefined, paint: this.lastPaint ?? 0, lk: this.lastLook || '', lv: this.lv || 0, pi: this.lastPi || 0 } ) );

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
		if ( type === 2 && d.byteLength === 26 ) this.snap( v );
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
		if ( ! r ) { r = { id: p.id, S: [], obj: null, kind: null, x: NaN, y: 0, z: NaN, dist: Infinity }; this.R.set( p.id, r ); }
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

	// a state from the room
	snap( v ) {

		const id = v.getUint16( 1, true ), r = this.R.get( id );
		if ( ! r ) return; // not introduced yet (a guest's state never comes)
		const raw = v.getUint16( 4, true ), now = performance.now(), flags = v.getUint8( 3 );
		if ( r.raw === undefined ) { r.ms = 0; }
		else {

			const d = ( raw - r.raw + 65536 ) % 65536;
			if ( d === 0 || d > 32768 ) return; // late or doubled
			r.ms += d * 10;

		}

		r.raw = raw;
		const cand = now - r.ms;
		// the clock offset: the earliest arrival, creeping up. 21 Dec 2026: 4 ms a packet took ~12 s to follow a phone's latency
		// rising by 200 ms, and all that time the drawn time ran past the newest state (stand, then jump): now up to 20 ms a packet
		r.off = r.off === undefined ? cand : Math.min( cand, r.off + Math.min( 20, Math.max( 4, ( cand - r.off ) * 0.15 ) ) );
		const s = {
			t: r.ms, flags,
			// the room's packet is u8 2, u16 id, then our own state from its byte 1: so byte k of a state is at k + 2 here
			x: v.getFloat32( 6, true ), y: v.getFloat32( 10, true ), z: v.getFloat32( 14, true ),
			yaw: v.getInt16( 18, true ) / 1e4, pitch: v.getInt8( 20 ) / 100, roll: v.getInt8( 21 ) / 100,
			speed: v.getInt16( 22, true ) / 100, steer: v.getInt8( 24 ) / 200, rpm: v.getUint8( 25 ) * 40,
		};
		if ( flags & 32 ) r.S.length = 0; // teleported: no gliding across the city
		// the send interval: falls at once when they speed up (5 s alone -> 4 Hz near us), rises slowly
		if ( r.S.length ) { const d = s.t - r.S[ r.S.length - 1 ].t; r.gap = r.gap === undefined ? d : d < r.gap ? r.gap * 0.4 + d * 0.6 : r.gap * 0.85 + d * 0.15; }
		// a state from someone means they are within 800 m of us: if we were sending every 5 s, answer now so they see us too
		if ( ! this.near ) { this.near = true; this.sentAt = 0; }
		r.S.push( s );
		if ( r.S.length > 12 ) r.S.shift();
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

			// how often: 4 Hz with someone near (2 Hz while the limit guard slows the city), else every five seconds
			this.near = this.dotList.some( d => Math.abs( d.x - me.pos.x ) < NEAR_FAST && Math.abs( d.z - me.pos.z ) < NEAR_FAST ) || [ ...this.R.values() ].some( r => r.dist < NEAR_FAST || now - ( r.seen || 0 ) < 3000 );
			const hz = this.near || this.teams ? ( this.level >= 1 ? HZ_SLOW : HZ_NEAR ) : HZ_ALONE;
			// by the clock, not by frames (a slow frame rate must not slow the sending)
			const since = ( now - ( this.sentAt || 0 ) ) / 1000;
			if ( since >= 1 / hz || ( this.jumped && since >= 1 / HZ_NEAR ) ) { this.sentAt = now; this.send( me ); }

		} else { this.lastCar = me.car; this.lastPaint = me.paint; this.lastLook = me.look || ''; this.lv = me.lv; this.lastPi = me.pi; }

		this.draw( dt, now, me );

	}

	// the map or a respawn moved us: the next state says so (the room lets the jump through, the others do not glide)
	teleported() { this.jumped = true; }

	send( me ) {

		const v = this.dv;
		_e.setFromQuaternion( me.quat, 'YXZ' );
		let f = 0;
		if ( me.brake > 0.1 ) f |= 1; if ( me.reverse ) f |= 2; if ( me.smoke ) f |= 4; if ( me.nitro > 0.05 ) f |= 8;
		if ( this.jumped ) f |= 32; if ( me.run ) f |= 64;
		this.jumped = false;
		const c = ( x, a ) => Math.max( - a, Math.min( a, Math.round( x ) ) );
		v.setUint8( 0, 1 ); v.setUint8( 1, f ); v.setUint16( 2, Math.floor( performance.now() / 10 ) & 0xffff, true );
		v.setFloat32( 4, me.pos.x, true ); v.setFloat32( 8, me.pos.y, true ); v.setFloat32( 12, me.pos.z, true );
		v.setInt16( 16, c( _e.y * 1e4, 32767 ), true ); v.setInt8( 18, c( _e.x * 100, 127 ) ); v.setInt8( 19, c( _e.z * 100, 127 ) );
		v.setInt16( 20, c( me.speed * 100, 32767 ), true ); v.setInt8( 22, c( me.steer * 200, 127 ) ); v.setUint8( 23, Math.max( 0, Math.min( 255, Math.round( me.rpm / 40 ) ) ) );
		try { this.ws.send( this.buf ); } catch { /* closing */ }

	}

	// where a remote car is now: a little in the past (one send interval and a margin), between the states that came
	pose( r, now ) {

		const S = r.S;
		if ( ! S.length ) return false;
		// the delay follows its target at most 25 % faster or slower than real time, so a change of send rate never jumps the car
		const want = Math.max( 300, ( r.gap || 250 ) * 1.15 + 60 ), fdt = r.poseAt ? Math.min( 100, now - r.poseAt ) : 0;
		r.poseAt = now;
		r.del = r.del === undefined ? want : r.del + Math.max( - fdt * 0.25, Math.min( fdt * 0.25, want - r.del ) );
		const T = now - r.off - r.del;
		let i = S.length - 1;
		while ( i > 0 && S[ i - 1 ].t > T ) i --;
		// i: the first state after T (or the last one)
		const b = S[ i ];
		if ( T >= b.t || i === 0 || b.t - S[ i - 1 ].t > 2000 ) {

			// past the newest state: run on along its speed, easing out over 0.8 s, then stand
			const over = Math.max( 0, ( T - b.t ) / 1000 ), ex = ( over < 0.8 ? over - over * over / 1.6 : 0.4 ) * ( i === S.length - 1 ? 1 : 0 ), a = S[ i - 1 ];
			const dt = a ? ( b.t - a.t ) / 1000 : 0, ok = a && dt > 0.05 && dt < 1.5;
			r.x = b.x + ( ok ? ( b.x - a.x ) / dt * ex : 0 ); r.y = b.y; r.z = b.z + ( ok ? ( b.z - a.z ) / dt * ex : 0 );
			r.sp = b.speed; r.st = b.steer;
			_e.set( b.pitch, b.yaw, b.roll ); r.q = ( r.q || new THREE.Quaternion() ).setFromEuler( _e );
			r.s = b;
			return true;

		}

		const a = S[ i - 1 ], a0 = S[ i - 2 ] || a, b1 = S[ i + 1 ] || b, k = ( T - a.t ) / Math.max( 1, b.t - a.t );
		r.x = cr( a0.x, a.x, b.x, b1.x, k ); r.y = cr( a0.y, a.y, b.y, b1.y, k ); r.z = cr( a0.z, a.z, b.z, b1.z, k );
		_e.set( a.pitch, a.yaw, a.roll ); _qa.setFromEuler( _e );
		_e.set( b.pitch, b.yaw, b.roll ); _qb.setFromEuler( _e );
		r.q = ( r.q || new THREE.Quaternion() ).slerpQuaternions( _qa, _qb, k );
		r.s = k < 0.5 ? a : b;
		r.sp = a.speed + ( b.speed - a.speed ) * k; r.st = a.steer + ( b.steer - a.steer ) * k;
		return true;

	}

	draw( dt, now, me ) {

		const list = [];
		for ( const r of this.R.values() ) {

			// gone quiet (Martin, 21 Dec 2026: a driver long gone still stood at an old place). The room only passes on states within
			// 800 m, so silence mostly means they drove off: away once no state came for 2.5 send intervals (at least 2 s, at
			// most the 20 s of old), or at once when the map dots put them 60 m from where we draw them.
			const quiet = now - ( r.seen || 0 ), dot = this.dotOf( r.id );
			const stale = quiet > Math.min( 20000, Math.max( 2000, ( r.gap || 250 ) * 2.5 + 500 ) ) || ( dot && quiet > 1000 && this.dotsAt > r.seen && Math.hypot( dot.x - r.x, dot.z - r.z ) > 60 );
			if ( stale && r.S.length ) { r.S.length = 0; r.raw = undefined; r.off = undefined; r.gap = undefined; r.del = undefined; } // a fresh start when they come back
			if ( ! r.u || stale || ! this.pose( r, now ) ) { r.dist = Infinity; if ( r.obj ) this.drop( r ); this.placeTag( r, false ); continue; }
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
				c.setBrake( s.flags & 1 ? 1 : 0 ); c.setReverse( s.flags & 2 ? 1 : 0 );
				c.nitro && c.nitro( s.flags & 8 ? 1 : 0 );
				c.animate( dt );
				if ( c.shadow ) {

					const gy = this.ground ? this.ground( r.x, r.z, r.y ) : r.y;
					c.shadow.position.set( r.x, gy + 0.1, r.z ); _e.setFromQuaternion( r.q, 'YXZ' ); c.shadow.rotation.z = _e.y;
					c.shadow.visible = Math.abs( r.y - gy ) < 4;

				}

			}

			// see-through: during our own timed run (Martin) and up close, where the cars would sit inside each other
			this.seeThrough( o, !! me.run || r.dist < SEE_THROUGH_R );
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
