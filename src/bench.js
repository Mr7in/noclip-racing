// Benchmark (15 Dec 2026, Martin: the game as a tech demo that runs well on a phone, a mid laptop and a gaming PC).
// One fixed drive every device does the same way: 90 s from Kristiine down Sõpruse pst to Mustamäe at up to 130 km/h. The car
// is not driven by the physics: it is put on the route by the clock (place = time), so a slow device sees the same streets
// at the same second as a fast one and only its frames differ. While it runs the graphics level is locked (no governor),
// the resolution sits at the level's best for the screen (no scaler) and the frame limit is off (main.js does those).
//
//   const bench = new Bench( { t, onDone } )
//   bench.begin( tier )          state 'load': main.js takes the car to bench.start (x, z, yaw)
//   bench.arrived( nowMs )       the trip is over: 'settle' (the car stands, the city streams in), then 'run'
//   bench.drive( vehicle, world, nowMs, dt )   every frame instead of vehicle.update
//   bench.frame( nowMs, jsMs, gpuMs, calls, tris )   after every drawn frame
//   bench.abort()
// The result (onDone( R )): avg = frames drawn / seconds, low = the 1 % low (the rate of the slowest 1 % of the frames),
// p99 = the 99th percentile frame in ms, js / gpu = median frame JS and GPU ms (gpu 0 without the timer), calls / tris =
// the scene pass's averages, stalls = frames over 100 ms, pts = the points (see `points`).
import SOPRUSE from './bench-route.json';
import CITY from './bench-city.json';
import './bench.css';

export const BENCH_VER = 1; // the route, speed or scoring changed: a new number starts the device board afresh
export const BENCH_SECS = 90;
// The drives (24 Dec 2026, Martin: Sõpruse pst alone does not show enough; a longer one with the sea, far views, the dense centre and the light pillars).
// Each has its own `ver`, which is its board on the server (worker/index.js: the performance floor reads ver 1, the short drive, only).
//   sopruse  90 s, 3.1 km: Kristiine, Sõpruse pst, Mustamäe (the first one; every number before 24 Dec is this drive)
//   city    290 s, 10.3 km: Pirita tee under Maarjamäe along the bay, Reidi tee, the harbour, Viru väljak, round Kaubamaja to Estonia pst, Vabaduse
//           väljak, Kaarli pst, Endla, Kristiine, Sõpruse pst to Tammsaare tee (scripts/perf/bench-city.mjs). Its result also says how each stretch
//           went (`sec`), so a slow place has a name.
export const BENCH_ROUTES = {
	sopruse: { ver: BENCH_VER, secs: BENCH_SECS, R: SOPRUSE, sec: null, name: 'Kristiine, Sõpruse pst, Mustamäe' },
	city: { ver: 2, secs: 290, R: CITY.route, sec: CITY.sections, name: 'Läbi linna: Pirita tee, sadam, kesklinn, Kristiine' },
};
const SETTLE = 5, VMAX = 36, RAMP = 8, STEP = 4, STOP = 2.5; // ... ; seconds braking to a stand at the end (not measured) // seconds standing at the start; m/s; seconds to reach it; metres between route points
// how heavy a level is to draw, for the points: the same frame rate is worth more on a higher level
export const TIER_K = [ 0.35, 0.5, 0.65, 0.85, 1, 1.3 ];

// points: the frame rate (three parts average, one part 1 % low) x the level's weight x the root of the megapixels drawn
// (against 1920 x 1080). 60 FPS on Täis at 1080p = 6000.
export function points( avg, low, tier, px ) {

	return Math.round( ( 0.75 * avg + 0.25 * low ) * ( TIER_K[ tier ] || 0.35 ) * Math.sqrt( Math.max( 0.1, px / 2073600 ) ) * 100 );

}

// metres driven t seconds into the run
const distAt = t => t < RAMP ? VMAX * t * t / ( 2 * RAMP ) : VMAX * ( t - RAMP / 2 );
const speedAt = t => t < RAMP ? VMAX * t / RAMP : VMAX;

export class Bench {

	constructor( o ) {

		this.o = o;
		this.state = ''; // '', 'load', 'settle', 'run', 'end' (the 90 s are over: the car brakes to a stand, 'VALMIS' on the bar, then onDone)
		this.tier = 0; this.t0 = 0; this.y = null; this.pitch = 0; this.yaw = 0;
		this.iv = []; this.js = []; this.gpu = []; this.calls = 0; this.tris = 0; this.n = 0; this.last = 0; this.stalls = 0;
		this.hit = []; this.prev = null; this.why = {}; this.loaf = []; this.cals = []; this.calTyp = 0; this.progs = 0; this.warms = 0;
		// The browser's own account of a long frame (Long Animation Frames, Chrome 123+; frames over 50 ms): how long it was, how
		// much of it was the page's scripts and how much style and layout after them, and what started the longest script. The
		// eight longest of a run: [ s into the run, ms, script ms, style + layout ms, the longest script's invoker ].
		try {

			new PerformanceObserver( L => {

				if ( this.state !== 'run' ) return;
				for ( const e of L.getEntries() ) {

					let sc = 0, top = null; for ( const x of e.scripts || [] ) { sc += x.duration; if ( ! top || x.duration > top.duration ) top = x; }
					const lay = e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0;
					this.loaf.push( [ Math.round( ( e.startTime - this.t0 ) / 100 ) / 10, Math.round( e.duration ), Math.round( sc ), Math.round( lay ), top ? String( top.invoker || top.name || '' ).replace( /^https?:\/\/[^/]+/, '' ).slice( 0, 48 ) + ' ' + Math.round( top.duration ) : '' ] );
					this.loaf.sort( ( a, b ) => b[ 1 ] - a[ 1 ] ); if ( this.loaf.length > 8 ) this.loaf.length = 8;

				}

			} ).observe( { type: 'long-animation-frame', buffered: false } );

		} catch { /* not in this browser */ }
		this.hud = document.createElement( 'div' ); this.hud.id = 'bench-hud'; this.hud.hidden = true;
		this.hud.innerHTML = '<b></b><span class="bh-bar"><i></i></span><em></em><small></small>';
		document.body.append( this.hud );
		this.setRoute( 'sopruse' );

	}

	get on() { return this.state !== ''; }

	// which drive: its points, length, version; not while one runs
	setRoute( id ) {

		if ( this.on || ! BENCH_ROUTES[ id ] ) return;
		const D = BENCH_ROUTES[ id ]; this.route = id; this.P = D.R; this.N = D.R.length / 2; this.secs = D.secs; this.ver = D.ver; this.name = D.name; this.sections = D.sec;
		const p = this.at( 0 ); this.start = { x: p[ 0 ], z: p[ 1 ], yaw: p[ 2 ] };
		// the route as a flat [ x, z, ... ] for the menu's map (every 10th point)
		this.line = []; for ( let i = 0; i < this.N; i += 10 ) if ( i * STEP <= distAt( this.secs ) ) this.line.push( this.P[ i * 2 ], this.P[ i * 2 + 1 ] );
		this.km = distAt( this.secs ) / 1000;

	}

	// the place and heading s metres along the route
	at( s ) {

		const ROUTE = this.P, N = this.N, k = Math.max( 0, Math.min( N - 1.001, s / STEP ) ), i = Math.floor( k ), f = k - i;
		const x = ROUTE[ i * 2 ] + ( ROUTE[ i * 2 + 2 ] - ROUTE[ i * 2 ] ) * f, z = ROUTE[ i * 2 + 1 ] + ( ROUTE[ i * 2 + 3 ] - ROUTE[ i * 2 + 1 ] ) * f;
		// the heading over 12 m, so the nose does not twitch at every route point
		const j = Math.min( N - 1, i + 3 ), h = Math.max( 0, i - 1 );
		return [ x, z, Math.atan2( ROUTE[ j * 2 ] - ROUTE[ h * 2 ], ROUTE[ j * 2 + 1 ] - ROUTE[ h * 2 + 1 ] ) ];

	}

	begin( tier, route ) {

		if ( route ) this.setRoute( route );
		this.state = 'load'; this.tier = tier; this.y = null; this.pitch = 0; this.s = 0; this.si = 0;
		// the stretches of a long drive: the frame gaps, draw calls and triangles of each
		this.secs_ = this.sections ? this.sections.map( () => ( { iv: [], calls: 0, tris: 0, n: 0 } ) ) : null;
		this.iv.length = 0; this.js.length = 0; this.gpu.length = 0; this.calls = 0; this.tris = 0; this.n = 0; this.last = 0; this.stalls = 0;
		this.hit.length = 0; this.prev = null; this.why = {}; this.hitN = 0; this.hitS = 0; this.typ = 0; this.jsTyp = 0; this.loaf.length = 0; this.cals.length = 0; this.calTyp = 0; this.progs = 0; this.warms = 0;
		this.shown = null; this.hud.hidden = false; this.paint( this.o.t( 'Laen linna' ), 0, '' );

	}

	arrived( now ) { if ( this.state === 'load' ) { this.state = 'settle'; this.t0 = now; } }

	abort() { if ( this.probe ) this.probe.stop(); this.state = ''; this.R = null; this.hud.hidden = true; this.hud.classList.remove( 'done' ); }

	paint( head, k, fps ) {

		const c = this.hud.children;
		c[ 0 ].textContent = head; c[ 1 ].firstChild.style.width = Math.round( k * 100 ) + '%'; c[ 2 ].textContent = fps;
		c[ 3 ].textContent = this.o.t( 'Jõudlustest' ) + ' | ' + this.o.t( 'ESC katkestab' );

	}

	// the car on the route by the clock; q, up, side: scratch objects of main.js (THREE is not imported here)
	drive( v, world, now, dt, tmp ) {

		if ( this.state === 'settle' && now - this.t0 >= SETTLE * 1000 ) { this.state = 'run'; this.t0 = now; this.last = 0; if ( this.probe ) this.probe.start(); }
		// the end: the numbers are taken at 90 s, then the car brakes to a stand on the route and the bar says so (Martin, 15 Dec
		// 2026: the car just stopped and he could not tell whether the test was over)
		const end = this.state === 'end', te = end ? Math.min( STOP, ( now - this.tEnd ) / 1000 ) : 0;
		// (hold: tests stop the clock at a second of the run, __game.bench.hold = 49)
		const BENCH_SECS = this.secs, run = this.state === 'run', t = run ? ( this.hold ?? Math.min( BENCH_SECS, ( now - this.t0 ) / 1000 ) ) : end ? BENCH_SECS : 0;
		const s = distAt( t ) + VMAX * te - VMAX * te * te / ( 2 * STOP ), sp = run ? speedAt( t ) : end ? VMAX * ( 1 - te / STOP ) : 0, [ x, z, yaw ] = this.at( s );
		this.s = s; if ( this.sections ) while ( this.si < this.sections.length - 1 && s > this.sections[ this.si ][ 1 ] ) this.si ++;
		const g = world.ground( x, z, this.y === null ? world.height( x, z ) + 3 : this.y + 1.5 );
		const was = this.y === null ? g : this.y;
		this.y = this.y === null ? g : this.y + ( g - this.y ) * Math.min( 1, dt * 10 );
		// nose up and down with the road (bridges, the dip under the railway), eased
		const want = sp > 1 && dt > 0 ? Math.max( - 0.2, Math.min( 0.2, - Math.atan2( this.y - was, sp * dt ) ) ) : 0;
		this.pitch += ( want - this.pitch ) * Math.min( 1, dt * 4 );
		let dy = yaw - this.yaw; while ( dy > Math.PI ) dy -= 2 * Math.PI; while ( dy < - Math.PI ) dy += 2 * Math.PI;
		this.yaw = yaw;
		v.pos.set( x, this.y + 0.62, z ); v.vpos.copy( v.pos );
		tmp.e.set( this.pitch, yaw, 0, 'YXZ' ); v.quat.setFromEuler( tmp.e );
		v.vel.set( Math.sin( yaw ) * sp, 0, Math.cos( yaw ) * sp ); v.angVel.set( 0, 0, 0 );
		for ( const w of v.wheels ) { w.omega = sp / ( v.radius || 0.32 ); w.kappa = 0; w.rho = 0; w.slide = 0; w.alpha = 0; }
		v.steer = Math.max( - 0.3, Math.min( 0.3, dt > 0 ? dy / dt * 0.25 : 0 ) );
		v.drift = 0; v.slide = 0; v.throttle = run ? ( t < RAMP ? 0.9 : 0.45 ) : 0; v.boost = 0; v.impact = 0;
		v.gear = sp < 15 ? 2 : sp < 24 ? 3 : sp < 31 ? 4 : 5;
		v.rpm = end ? Math.max( 900, 3800 * ( 1 - te / STOP ) ) : ! run ? 900 : sp >= VMAX ? 3800 : Math.min( 6200, 1800 + 115 * sp ); // up through the revs, then one shift into the cruise
		// the bar on screen
		if ( run ) {

			const left = Math.ceil( BENCH_SECS - t );
			if ( left !== this.shown ) { this.shown = left; const fps = this.live(); this.paint( Math.floor( left / 60 ) + ':' + String( left % 60 ).padStart( 2, '0' ), t / BENCH_SECS, fps ? Math.round( fps ) + ' FPS' : '' ); }
			if ( t >= BENCH_SECS ) { this.R = this.result(); this.state = 'end'; this.tEnd = now; this.shown = null; this.hud.classList.add( 'done' ); this.paint( this.o.t( 'VALMIS' ), 1, this.R ? Math.round( this.R.avg ) + ' FPS' : '' ); }

		} else if ( end ) {

			if ( te >= STOP ) this.finish();

		} else { const left = Math.ceil( SETTLE - ( now - this.t0 ) / 1000 ); if ( left !== this.shown ) { this.shown = left; this.paint( this.o.t( 'Valmis' ) + ' ' + Math.max( 1, left ), 0, '' ); } }

	}

	// the frame rate of the last two seconds (the bar)
	live() { let n = 0, s = 0; for ( let i = this.iv.length - 1; i >= 0 && s < 2000; i -- ) { s += this.iv[ i ]; n ++; } return s > 0 ? n * 1000 / s : 0; }

	// Hitches (16 Dec 2026: the 1 % low was half the average or worse on all three of Martin's devices, and nothing said why).
	// `now` is the frame's START, so the gap to the frame before is that frame's doing: its JS, the loading done in the idle
	// time after it, the card, or the browser's own work after the frame (style, layout, paint: see `loaf`). The frame's own
	// account comes in `F` (main.js `BF`): st = ms per loop stage, idle = idle.js busy ms so far, sh = shadow maps drawn, warm /
	// lets = shaders warmed and meshes let in (reveal.js), tex / geo / prog = textures, geometries and programs the card got.
	// A gap over 1.7 x the usual one (`typ`: the median of the last 240 gaps, taken every 60 frames) + 2 ms is a hitch. Its
	// cause: the biggest loop stage when the frame's JS explains most of what the gap is over the usual, else 'idle' (loading
	// between the frames), else 'gpu' (the card's time over the usual gap), else '?' (outside the game's own code).
	// `why` sums the ms over the usual gap by cause; hitS counts hitches whose frame drew the shadow map; the twelve longest are
	// kept whole in `hit`: [ s into the run, gap ms, JS ms, idle ms, GPU ms, cause, top stages, flags ], flags: S shadow map,
	// W<n> shaders warmed, L<n> meshes let in, T<n> textures, G<n> geometries, P<n> programs new on the card, x<n> the frame's
	// yardstick sum (main.js BF.cal) took n times its usual: the whole thread was slow. progs / warms: the run's totals.
	// (The first version, that morning, took the run's FASTEST gap as the usual one: on the 240 Hz desktop that was one refresh,
	// 4.3 ms, every frame was a "hitch" and every cause read `render`.)
	frame( now, js, gpu, calls, tris, F ) {

		if ( this.state !== 'run' ) return;
		const P = this.prev;
		if ( this.last ) {

			const d = now - this.last, n = this.iv.push( d ); if ( d > 100 ) this.stalls ++;
			let pc = '', pf = ''; // the cause and flags of this gap, for the probe
			if ( this.secs_ ) this.secs_[ this.si ].iv.push( d );
			if ( n >= 60 && n % 60 === 0 ) { const a = this.iv.slice( - 240 ).sort( ( x, y ) => x - y ); this.typ = a[ a.length >> 1 ]; }
			const typ = this.typ;
			if ( P && F && typ && d > typ * 1.7 + 2 ) {

				const idle = F.idle0 - P.idle1, over = d - typ;
				let top = '', tv = 0; for ( const k in P.st ) if ( P.st[ k ] > tv ) { tv = P.st[ k ]; top = k; }
				const cause = P.js - this.jsTyp > over * 0.5 ? top || 'js' : idle > over * 0.5 ? 'idle' : P.gpu > typ * 1.3 ? 'gpu' : '?';
				this.why[ cause ] = ( this.why[ cause ] || 0 ) + over; this.hitN ++; if ( P.sh ) this.hitS ++;
				pc = cause; pf = ( P.sh ? 'S' : '' ) + ( P.warm ? 'W' + P.warm : '' ) + ( P.lets ? 'L' + P.lets : '' ) + ( P.tex ? 'T' + P.tex : '' ) + ( P.geo ? 'G' + P.geo : '' ) + ( P.prog ? 'P' + P.prog : '' );
				const H = this.hit;
				if ( H.length < 12 || d > H[ H.length - 1 ][ 1 ] ) {

					const st = Object.entries( P.st ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 3 ).map( ( [ k, v ] ) => k.slice( 0, 3 ) + v.toFixed( 1 ) ).join( ' ' );
					const fl = ( P.sh ? 'S' : '' ) + ( P.warm ? 'W' + P.warm : '' ) + ( P.lets ? 'L' + P.lets : '' ) + ( P.tex ? 'T' + P.tex : '' ) + ( P.geo ? 'G' + P.geo : '' ) + ( P.prog ? 'P' + P.prog : '' ) + ( this.calTyp && P.cal > this.calTyp * 2.5 ? 'x' + Math.min( 99, Math.round( P.cal / this.calTyp ) ) : '' );
					H.push( [ Math.round( ( this.last - this.t0 ) / 100 ) / 10, Math.round( d * 10 ) / 10, Math.round( P.js * 10 ) / 10, Math.round( idle * 10 ) / 10, Math.round( P.gpu * 10 ) / 10, cause, st, fl ] );
					H.sort( ( a, b ) => b[ 1 ] - a[ 1 ] ); if ( H.length > 12 ) H.length = 12;

				}

			}

			if ( this.probe ) this.probe.frame( ( now - this.t0 ) / 1000, d, P ? P.js : 0, pc, pf );
		}

		if ( F ) { const p = this.prev || ( this.prev = { st: {} } ); p.js = js; p.gpu = gpu; p.idle1 = F.idle1; p.sh = F.sh; p.warm = F.warm; p.lets = F.lets; p.tex = F.tex; p.geo = F.geo; p.prog = F.prog; p.cal = F.cal; if ( this.n > 0 ) { this.progs += F.prog || 0; this.warms += F.warm || 0; } if ( F.cal > 0 ) { this.cals.push( F.cal ); if ( this.cals.length === 120 || this.cals.length % 600 === 0 ) { const a = this.cals.slice( - 600 ).sort( ( x, y ) => x - y ); this.calTyp = a[ a.length >> 1 ]; } } for ( const k in p.st ) p.st[ k ] = 0; for ( const k in F.st ) p.st[ k ] = F.st[ k ]; }
		if ( this.n % 60 === 59 ) { const a = this.js.slice( - 240 ).sort( ( x, y ) => x - y ); this.jsTyp = a[ a.length >> 1 ]; }
		this.last = now;
		this.js.push( js ); if ( gpu > 0 ) this.gpu.push( gpu );
		this.calls += calls; this.tris += tris; this.n ++;
		if ( this.secs_ ) { const q = this.secs_[ this.si ]; q.calls += calls; q.tris += tris; q.n ++; }

	}

	result() {

		const iv = this.iv.slice().sort( ( a, b ) => a - b ), n = iv.length;
		if ( n < 30 ) return null;
		const sum = iv.reduce( ( a, b ) => a + b, 0 ), med = a => { const s = a.slice().sort( ( x, y ) => x - y ); return s.length ? s[ s.length >> 1 ] : 0; };
		const k = Math.max( 1, Math.round( n * 0.01 ) ); let worst = 0; for ( let i = n - k; i < n; i ++ ) worst += iv[ i ];
		const r1 = v => Math.round( v * 10 ) / 10;
		const pr = this.probe ? this.probe.stop() : null; // the run second by second, every gap over 50 ms, every program made (bench-probe.js)
		// a long drive's stretches: [ name, avg FPS, 1 % low, the longest frame in ms, draw calls, thousands of triangles ]
		const sec = this.secs_ ? this.secs_.map( ( q, i ) => { const a = q.iv.slice().sort( ( x, y ) => x - y ), m = a.length; if ( m < 10 ) return [ this.sections[ i ][ 0 ], 0, 0, 0, 0, 0 ]; const t = a.reduce( ( x, y ) => x + y, 0 ), w = Math.max( 1, Math.round( m * 0.01 ) ); let ws = 0; for ( let j = m - w; j < m; j ++ ) ws += a[ j ]; return [ this.sections[ i ][ 0 ], r1( m * 1000 / t ), r1( w * 1000 / ws ), Math.round( a[ m - 1 ] ), Math.round( q.calls / ( q.n || 1 ) ), Math.round( q.tris / ( q.n || 1 ) / 1000 ) ]; } ) : null;
		return { tl: pr ? pr.tl : null, hx: pr ? pr.hx : null, links: pr ? pr.links : null, lf: pr ? pr.lf : null, idle: pr ? pr.idle : null, ver: this.ver, route: this.route, sec, tier: this.tier, avg: r1( n * 1000 / sum ), low: r1( k * 1000 / worst ), p99: r1( iv[ Math.min( n - 1, Math.floor( n * 0.99 ) ) ] ),
			hitN: this.hitN || 0, hitS: this.hitS || 0, why: Object.fromEntries( Object.entries( this.why ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 6 ).map( ( [ k, v ] ) => [ k, Math.round( v ) ] ) ), hit: this.hit.slice(), loaf: this.loaf.slice(), cal: Math.round( ( this.calTyp || 0 ) * 1000 ) / 1000, progs: this.progs, warms: this.warms, pace: r1( this.typ || 0 ),
			js: r1( med( this.js ) ), gpu: r1( med( this.gpu ) ), calls: Math.round( this.calls / this.n ), tris: Math.round( this.tris / this.n ), stalls: this.stalls, frames: n, secs: r1( sum / 1000 ) };

	}

	finish() {

		const R = this.R; this.R = null;
		this.state = ''; this.hud.hidden = true; this.hud.classList.remove( 'done' );
		this.o.onDone( R );

	}

}
