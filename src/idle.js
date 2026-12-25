// Loading work between the frames (8 Dec 2026).
//
// Martin's desktop, driving at 144 km/h: 2.5 % of the frames took over 16.7 ms, and at an even 60 FPS each of those is a
// frame shown twice, a hitch you see. They were the frames where loading work (building a street chunk, a world chunk's
// jobs, a facade photo strip) ran inside the frame on top of drawing it. Here that work runs after the frame has gone to
// the screen, in the time left before the next frame the pacer will draw:
//   - main.js calls `slot( start, ms )` at the end of every drawn frame: the next frame starts at start + ms;
//   - a message task runs right after the frame is handed over, and every worker (`onIdle( fn )`, fn( deadline ) does
//     work until the deadline and returns true when it has more to do) and every `nextIdle()` promise gets its turn
//     until 1.2 ms before the next frame;
//   - `starved()`: no idle time of 2 ms or more for 250 ms (a slow machine at its limit): the loop gives the loading a
//     small slice inside the frame again, so the city never stops coming in.

const workers = [], waiting = [];
let deadline = 0, lastIdle = 0, posted = false;
const ch = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;

// 11 Dec 2026: the promises were all resolved in one go (`while ( waiting.length && now < deadline ) waiting.shift()()`:
// resolving takes no time, so the loop emptied the list), and every continuation (shop signs, raceway pieces, mall blocks,
// city limit signs, shop fronts ...) then ran back to back in the microtasks after the task, past the deadline and into the
// next frame. At speed many of them wait at once: that was a late frame every few seconds. Now ONE promise is resolved a
// task, its continuation runs, and the next task looks at the clock again.
let turn = 0; // promise or workers: they alternate task by task
let resolved = 0;// when the last task resolved a promise: the time until the next task is its continuation
export const idleStats = { ms: 0, late: 0, all: 0 }; // (all: never reset, for the benchmark's per-frame account)
// // busy ms in idle time, and tasks that ended past the frame's deadline
function again() { if ( ch && ! posted ) { posted = true; ch.port2.postMessage( 0 ); } }

function run() {

	posted = false;
	let t = performance.now();
	if ( resolved ) { idleStats.ms += t - resolved; idleStats.all += t - resolved; if ( t > deadline + 1.2 ) idleStats.late ++; resolved = 0; }
	if ( deadline - t < 0.6 ) return;
	if ( deadline - t >= 2 ) lastIdle = t;
	// Promises (a facade strip, a shop sign cell, a raceway piece) and workers (the street chunk builder, the world's job
	// queue) take turns, one each a task. Until 11 Dec 2026, evening, a waiting promise always went first and the workers ran
	// only when none was waiting: while facades streamed at speed one always was (every photo strip awaits the next idle
	// time), so the streets and the world were built in ~0.5 ms a frame and Martin drove on grey ground on Mustamäe tee
	// (fpsx i0.5 on the desktop, i0.0 on the phone).
	if ( waiting.length && ( turn ^= 1 ) ) { waiting.shift()(); resolved = performance.now(); again(); return; }
	for ( const w of workers ) {

		if ( performance.now() >= deadline - 0.6 ) break;
		try { w( deadline ); } catch ( e ) { console.warn( 'idle', e ); }

	}
	const e = performance.now();
	idleStats.ms += e - t; idleStats.all += e - t; if ( e > deadline + 1.2 ) idleStats.late ++;
	if ( waiting.length ) again(); // the promise's turn, if time is left

}

if ( ch ) ch.port1.onmessage = run;

// the frame that started at `start` (performance.now() ms) is drawn; the next one comes `ms` later
export function slot( start, ms ) {

	deadline = start + ms - 1.2;
	again();

}

export function onIdle( fn ) { workers.push( fn ); }

// Who the long steps are (25 Dec 2026). A build that waits here runs on, after its turn comes, for as long as its next piece takes, in the idle
// time or, when there is none, inside an animation frame: one piece of 100 ms is a stop of 100 ms whatever it was waiting for. The benchmark's
// "?" hitches at the same seconds of the long drive on two days were these (the frame's own account does not see them). While `idleTrace.on`
// every wait remembers who asked (the call's stack) and every piece over `min` ms that followed is kept: [ performance.now(), ms, who ].
export const idleTrace = { on: false, min: 12, rows: [] };
function who() { try { return new Error().stack.split( '\n' ).slice( 3, 6 ).map( l => l.trim().replace( /^at /, '' ).replace( /\(?https?:\/\/[^/]+\//, '(' ).replace( /\?[tv]=[\w.]+/, '' ) ).join( ' < ' ); } catch { return ''; } }
function timed( r, st ) {

	const a = performance.now(); r();
	queueMicrotask( () => { const d = performance.now() - a, R = idleTrace.rows; if ( d >= idleTrace.min ) { R.push( [ a, d, st ] ); if ( R.length > 300 ) R.shift(); } } ); // (queued after the waiter's own continuation: its piece is over)

}

// resolves in the next idle time (or on the next animation frame when there is none for 300 ms)
export function nextIdle() {

	return new Promise( r => {

		let done = false;
		const st = idleTrace.on ? who() : null;
		const go = () => { if ( ! done ) { done = true; if ( st !== null ) timed( r, st ); else r(); } };
		waiting.push( go );
		setTimeout( () => { if ( ! done ) requestAnimationFrame( go ); }, 300 ); // (300: served one a task now, 11 Dec 2026)

	} );

}

// One step of a place's build in idle time, timed (the place constitution, .claude/rules/place-constitution.md, article 2): `await idleStep( 'vabaduse',
// () => this.buildSquare() )`. `idleSteps[ tag ]` = [ steps, the longest in ms, its number ]; scripts/perf/places.py reads it and fails a place whose
// longest step holds the frame.
export const idleSteps = {};
export async function idleStep( tag, fn ) {

	await nextIdle();
	const t = performance.now(), r = fn(), d = performance.now() - t, q = idleSteps[ tag ] || ( idleSteps[ tag ] = [ 0, 0, 0 ] );
	if ( d > q[ 1 ] ) { q[ 1 ] = d; q[ 2 ] = q[ 0 ]; }
	q[ 0 ] ++; if ( import.meta.env.DEV ) ( q[ 3 ] || ( q[ 3 ] = [] ) ).push( Math.round( d ) ); // every step's ms, for scripts/perf/places.py
	return r;

}

export const starved = () => performance.now() - lastIdle > 250;
export const idleLeft = () => deadline - performance.now();
