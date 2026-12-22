// The load ladder's rules (src/ladder.js) on made-up frames: `node scripts/ladder-test.mjs`
import { Ladder } from '../src/ladder.js';
let fail = 0;
const ok = ( c, what ) => { if ( ! c ) { fail ++; console.log( 'FAIL', what ); } };
const make = () => { const log = [], st = { a: 0, b: 0 }; const L = new Ladder( [
	{ name: 'a', can: () => true, on: () => { st.a = 1; }, off: () => { st.a = 0; } },
	{ name: 'no', can: () => false, on: () => { throw new Error( 'taken' ); }, off: () => {} },
	{ name: 'b', can: () => true, on: () => { st.b = 1; }, off: () => { st.b = 0; } },
], ( n, on ) => log.push( ( on ? '+' : '-' ) + n ) ); return { L, log, st }; };
const run = ( L, s, ms, hitchEvery = 0 ) => { for ( let i = 0, n = Math.round( s * 60 ); i < n; i ++ ) L.frame( hitchEvery && i % hitchEvery === 0 ? 180 : ms, 1000 / 60, 1 / 60, true ); };

{ // a light frame takes nothing; a loading hitch every two seconds does not either
	const { L, log } = make(); run( L, 20, 9 ); run( L, 20, 9, 120 ); ok( log.length === 0, 'light frames, hitches: ' + log );
}
{ // a heavy place: one rung a second, lightest first, the rung that cannot be taken skipped, then nothing more to take
	const { L, log, st } = make(); run( L, 5, 17.5 );
	ok( log.join() === '+a,+b' && st.a && st.b && L.step === 2, 'heavy: ' + log );
	// room again: given back in turn, the last taken first, each after the calm time
	run( L, 7, 8 ); ok( log.length === 2, 'given back too soon: ' + log );
	run( L, 2.5, 8 ); ok( log.join() === '+a,+b,-b', 'first back: ' + log );
	run( L, 9, 8 ); ok( log.join() === '+a,+b,-b,-a' && ! st.a && ! st.b && L.step === 0, 'second back: ' + log );
}
{ // a place on the edge: a rung given back and needed again at once waits twice as long the next time
	const { L, log } = make(); run( L, 2, 17.5 ); run( L, 9, 8 ); run( L, 9, 8 );
	ok( L.step === 0, 'both back' );
	run( L, 1, 17.5 ); ok( L.step === 1 && L.calm === 16, 'calm doubled: ' + L.calm );
	run( L, 12, 8 ); ok( L.step === 1, 'held for the longer calm: ' + log ); run( L, 5, 8 ); ok( L.step === 0, 'back after it' );
}
{ // the menu, a trip, the benchmark: frames that do not count leave the window empty; clear( true ) gives everything back
	const { L, st } = make(); run( L, 3, 17.5 ); for ( let i = 0; i < 600; i ++ ) L.frame( 30, 16.7, 1 / 60, false );
	ok( L.step === 2, 'kept while not live' ); L.clear( true ); ok( L.step === 0 && ! st.a && ! st.b, 'cleared' );
}
console.log( fail ? fail + ' failed' : 'ladder: ok' ); process.exit( fail ? 1 : 0 );
