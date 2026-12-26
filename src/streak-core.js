// The daily streak's rules (Martin, 26 Dec 2026), the same file in the worker, the game and the test. .claude/rules/streak.md
// 30 days, one step a day the player opens the game signed in. Two days off in hand; a gap longer than those falls back to the last
// milestone (never to nothing), and the days off are filled again. A car once opened stays open: `hi` is the furthest day ever reached.
export const DAYS = 30, FREE = 2;
// car: null = the model is not in the game yet. The step counts all the same: a player already past it has the car the day it is added here.
export const MILES = [ { d: 3, car: 'm3e46' }, { d: 7, car: 'stratos' }, { d: 14, car: 'rx7' }, { d: 21, car: 'lmgt3' }, { d: 30, car: 'gt40' } ];
export const xpOf = d => MILES.some( m => m.d === d ) || d % 7 === 0 ? 300 : 100;
export const streakDay = id => { const m = MILES.find( q => q.car === id ); return m ? m.d : 0; };
const FMT = new Intl.DateTimeFormat( 'en-CA', { timeZone: 'Europe/Tallinn', year: 'numeric', month: '2-digit', day: '2-digit' } );
// the day's number by Tallinn's clock (days since 1970)
export const dayOf = ms => { const [ y, m, d ] = FMT.format( new Date( ms ) ).split( '-' ).map( Number ); return Math.round( Date.UTC( y, m - 1, d ) / 86400000 ); };
export const floorOf = n => MILES.reduce( ( a, m ) => m.d <= n ? m.d : a, 0 );
// s: { n, last, free, hi } or null; returns the state after opening the game on day `today`, with
// fresh: a new day was counted; used: days off spent now; fell: the day the player fell back from (0 = no)
export function step( s, today ) {

	if ( ! s ) return { n: 1, last: today, free: FREE, hi: 1, fresh: true, used: 0, fell: 0 };
	const o = { n: s.n, last: s.last, free: s.free, hi: s.hi, fresh: false, used: 0, fell: 0 };
	if ( today <= s.last || s.n >= DAYS ) return o;
	const missed = today - s.last - 1;
	if ( missed <= s.free ) { o.used = missed; o.free -= missed; }
	else { const f = floorOf( s.n ); if ( f < s.n ) o.fell = s.n; o.n = f; o.free = FREE; }
	o.n ++; o.last = today; o.hi = Math.max( o.hi, o.n ); o.fresh = true;
	return o;

}
