// The class filter and the stored index against a running worker: node scripts/pi/board-test.mjs (not in npm test). Needs
// `npx wrangler dev --local --port 8787` with user Tester's session (as scripts/cloudsave-test.mjs) and, on track st.test, older
// rows: Teine rally 90000 and f40 80000, Kolmas evo 88000 and golf2 120000.
const API = process.env.API || 'http://localhost:8787', TOKEN = process.env.TOKEN || 'testtoken_aaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const H = { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json', Origin: API };
const get = async q => ( await fetch( API + '/api/' + q, { headers: H } ) ).json(), post = async ( p, b ) => ( await fetch( API + '/api/' + p, { method: 'POST', headers: H, body: JSON.stringify( b ) } ) ).json();
let bad = 0; const ok = ( c, what, x ) => { console.log( c ? 'ok  ' : 'FAIL', what, c ? '' : JSON.stringify( x ) ); if ( ! c ) bad ++; };
const line = B => B.rows.map( r => `${r.rank} ${r.username} ${r.car} ${r.pi}` ).join( ', ' );
let B = await get( 'board?id=st.test' );
ok( line( B ) === '1 Teine f40 1464, 2 Kolmas evo 947', 'old rows get the factory index', B );
B = await get( 'board?id=st.test&cls=B' );
ok( line( B ) === '1 Kolmas evo 947, 2 Teine rally 918' && B.n === 2, 'class B: each driver\'s best in the class, ranked in it', B );
ok( ( await post( 'times', { track: 'st.test', ms: 85000, car: 'rally', pi: 918, assist: 'pro' } ) ).ok, 'a time with its index is taken' );
B = await get( 'board?id=st.test&cls=B' );
ok( B.me && B.me.rank === 1 && B.n === 3 && B.rows[ 0 ].mine, 'my place in the class', B );
await post( 'times', { track: 'st.test', ms: 84000, car: 'rally', pi: 1010, assist: 'pro' } );
B = await get( 'board?id=st.test&cls=A' ); ok( line( B ) === '1 Tester rally 1010', 'a tuned car goes up a class', B );
B = await get( 'board?id=st.test&cls=B' ); ok( B.me && B.me.pi === 918 && B.me.car === 'rally', 'and its factory time stays in its own class', B );
B = await get( 'board?id=st.test' ); ok( B.me.pi === 1010 && B.me.car === 'rally', 'the whole board has the better of the two, the car by its plain name', B );
await post( 'times', { track: 'st.test', ms: 83000, car: 'rally', pi: 1990, assist: 'pro' } );
B = await get( 'board?id=st.test&cls=B' ); ok( B.me.pi === 918 && B.me.v === 83000, 'an impossible index falls back to the factory one', B );
ok( ( await post( 'score', { board: 'drift', v: 5000, car: 'golf2', pi: 500, assist: 'pro' } ) ).ok, 'a score is taken' );
B = await get( 'board?id=drift&cls=D&since=day' ); ok( B.me && B.me.pi === 500, 'class and time filter together', B );
B = await get( 'board?id=drift&cls=S' ); ok( ! B.rows.length && ! B.me, 'an empty class', B );
B = await get( "board?id=drift&cls=x'" ); ok( B.rows.length === 1, 'a bad class is no filter', B );
ok( ( await post( 'sync', { times: [ { track: 'st.b', ms: 90000, car: 'evo' } ], scores: [ { board: 'speed', v: 200, car: 'evo' } ] } ) ).n === 2, 'records brought in at sign-in' );
for ( const p of [ 'leaders', 'player?u=Tester', 'group?ids=st.test,drift', 'board?track=st.test' ] ) { const r = await fetch( API + '/api/' + p, { headers: H } ); ok( r.status === 200, p, r.status ); }
process.exit( bad ? 1 : 0 );
