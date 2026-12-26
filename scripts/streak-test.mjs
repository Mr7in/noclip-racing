// node scripts/streak-test.mjs: the daily streak's rules (src/streak-core.js)
import { step, dayOf, MILES, DAYS, xpOf } from '../src/streak-core.js';
import { readFileSync } from 'node:fs';
import { CAR_SPECS } from '../src/vehicle.js';
let bad = 0; const ok = ( c, w ) => { if ( ! c ) { bad ++; console.log( 'FAIL', w ); } };
const run = days => days.reduce( ( s, d ) => step( s, d ), null );
const seq = n => Array.from( { length: n }, ( _, i ) => i + 100 );
ok( run( seq( 30 ) ).n === 30, '30 days in a row' ); ok( run( [ ...seq( 30 ), 130, 131 ] ).n === 30 && ! run( [ ...seq( 31 ) ] ).fresh, 'the end stays' );
ok( ! step( run( [ 100 ] ), 100 ).fresh, 'once a day' ); ok( ! step( run( [ 100, 101 ] ), 99 ).fresh, 'a clock turned back gives nothing' );
let s = run( [ 100, 101, 103 ] ); ok( s.n === 3 && s.free === 1 && s.used === 1, 'one day off' );
s = step( s, 105 ); ok( s.n === 4 && s.free === 0, 'the second day off' );
s = step( s, 107 ); ok( s.n === 4 && s.fell === 4 && s.free === 2 && s.hi === 4, 'a third: back to milestone 3, days off refilled' );
s = step( run( seq( 12 ) ), 130 ); ok( s.n === 8 && s.hi === 12 && s.fell === 12, 'day 12, long gone: goes on from 7' );
s = step( run( seq( 2 ) ), 130 ); ok( s.n === 1 && s.fell === 2, 'before the first milestone: from the start' );
s = step( run( seq( 7 ) ), 130 ); ok( s.n === 8 && ! s.fell, 'on a milestone nothing is lost' );
ok( dayOf( Date.UTC( 2026, 11, 25, 21, 59 ) ) + 1 === dayOf( Date.UTC( 2026, 11, 25, 22, 1 ) ), 'winter midnight in Tallinn is 22:00 UTC' );
ok( dayOf( Date.UTC( 2026, 6, 1, 20, 59 ) ) + 1 === dayOf( Date.UTC( 2026, 6, 1, 21, 1 ) ), 'summer midnight is 21:00 UTC' );
for ( let d = 0, p = 0; d < 800; d ++ ) { const q = dayOf( Date.UTC( 2026, 0, 1, 12 ) + d * 86400000 ); if ( p ) ok( q === p + 1, 'day ' + d ); p = q; }
ok( MILES.at( - 1 ).d === DAYS && xpOf( 7 ) === 300 && xpOf( 8 ) === 100, 'milestones' );
for ( const m of MILES ) if ( m.car ) ok( CAR_SPECS.some( c => c.id === m.car ), 'car ' + m.car );
// no empty days: each of the thirty gives a car or a gift, and every gift is a thing the game has
const { GIFTS, giftAt, giftOpen, giftDay, setGiftDays } = await import( '../src/streak-gifts.js' );
const src = f => readFileSync( new URL( '../src/' + f, import.meta.url ), 'utf8' ), look = src( 'car-look.js' ), rims = JSON.parse( src( 'wheels-data.json' ) ), seen = new Set();
for ( let d = 1; d <= DAYS; d ++ ) {

	const g = giftAt( d ), m = MILES.some( q => q.d === d ); ok( !! g !== m, `day ${d}: a gift or a car` ); if ( ! g ) continue;
	ok( ! seen.has( g.kind + g.id ), 'twice: ' + g.id ); seen.add( g.kind + g.id );
	const tab = { paint: 'PAINTS', wrap: 'WRAPS', sticker: 'STICKERS' }[ g.kind ];
	ok( tab ? new RegExp( tab + ' = \\{[^;]*?\\b' + g.id + ': \\{' ).test( look ) : !! rims[ g.id ] && rims[ g.id ].f === 2, 'unknown gift ' + g.id );

}
setGiftDays( () => 9 ); ok( giftOpen( 'paint', 'candy' ) && ! giftOpen( 'wheel', 'retrofan' ) && giftDay( 'paint', 'gold' ) === 29, 'gifts open by the furthest day' );
console.log( bad ? bad + ' failed' : 'streak ok' ); process.exit( bad ? 1 : 0 );
