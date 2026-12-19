// The account's save between two devices (src/cloudsave.js against a worker): node scripts/cloudsave-test.mjs
// Needs `npx wrangler dev --local --port 8787` with a test account (user 'Tester', session token below) in the local D1.
// Not in `npm test`: it needs the running worker. API=http://localhost:8787 TOKEN=...
const API = process.env.API || 'http://localhost:8787', TOKEN = process.env.TOKEN || 'testtoken_aaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const mkLS = init => { const m = new Map( Object.entries( init ) ); return { getItem: k => m.has( k ) ? m.get( k ) : null, setItem: ( k, v ) => m.set( k, String( v ) ), removeItem: k => m.delete( k ), key: i => [ ...m.keys() ][ i ] ?? null, get length() { return m.size; }, m }; };
const realFetch = fetch;
globalThis.fetch = ( u, o ) => realFetch( u.startsWith( '/' ) ? API + u : u, o );
globalThis.document = { visibilityState: 'visible' }; globalThis.addEventListener = () => {}; globalThis.setInterval = () => 0;
const sess = JSON.stringify( { token: TOKEN, username: 'Tester' } );
const dev = async ( name, init ) => { const ls = mkLS( init ); globalThis.localStorage = ls; const m = await import( '../src/cloudsave.js?' + name ); return { ls, m, on() { globalThis.localStorage = ls; } }; };
const wait = ms => new Promise( r => setTimeout( r, ms ) );
let fails = 0; const ok = ( c, what ) => { console.log( c ? 'ok  ' : 'FAIL', what ); if ( ! c ) fails ++; };
await realFetch( API + '/api/save', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify( { set: { car: [ 1, '"rally"' ] } } ) } );

// A: the PC, has played as this account's device: wheels, colours, a plate
const A = await dev( 'A', { 'tsoit2.session': sess, 'tsoit2.wheels': '{"rally":"apex"}', 'tsoit2.colors': '{"rally":2}', 'tsoit2.plate.rally': '123 ABC', 'tsoit2.gfx': '4', 'tsoit2.xp': '{"total":5}' } );
A.on(); await A.m.cloudBoot(); await wait( 400 );
let srv = ( await ( await realFetch( API + '/api/save', { headers: { Authorization: 'Bearer ' + TOKEN } } ) ).json() ).save;
ok( srv.wheels && srv.wheels[ 1 ] === '{"rally":"apex"}', 'first device: its garage goes up' );
ok( srv[ 'plate.rally' ] && srv[ 'plate.rally' ][ 1 ] === '123 ABC', 'the number plate goes up' );
ok( ! srv.gfx && ! srv.xp, 'graphics tier and XP stay out' );
ok( A.ls.getItem( 'tsoit2.car' ) === '"rally"', 'what the account had comes down' );

// B: the phone, a guest who drove a little (its own car and colour), signs in for the first time
const B = await dev( 'B', { 'tsoit2.session': sess, 'tsoit2.colors': '{"touring":1}', 'tsoit2.car': '"touring"', 'tsoit2.onb': '2' } );
B.on(); const c = await B.m.cloudCheck();
ok( c.n >= 3, 'second device: the account would change ' + c.n + ' keys' );
ok( B.ls.getItem( 'tsoit2.wheels' ) === null, 'nothing is written before apply' );
c.apply(); await wait( 400 );
ok( B.ls.getItem( 'tsoit2.wheels' ) === '{"rally":"apex"}' && B.ls.getItem( 'tsoit2.colors' ) === '{"rally":2}' && B.ls.getItem( 'tsoit2.car' ) === '"rally"', 'the account wins what it has' );
srv = ( await ( await realFetch( API + '/api/save', { headers: { Authorization: 'Bearer ' + TOKEN } } ) ).json() ).save;
ok( srv.onb && srv.onb[ 1 ] === '2', 'what only the phone had goes up' );
ok( srv.colors[ 1 ] === '{"rally":2}', 'a guest\'s colours do not overwrite the account' );

// the phone (after its reload) changes the wheel: the PC gets it at its next start
const B2 = await dev( 'B2', Object.fromEntries( B.ls.m ) );
B2.on(); await B2.m.cloudBoot(); B2.ls.setItem( 'tsoit2.wheels', '{"rally":"mesh"}' ); B2.ls.setItem( 'tsoit2.stance', '{"rally":[2,1,0,3]}' ); B2.m.cloudFlush(); await wait( 500 );
const A2 = await dev( 'A2', Object.fromEntries( A.ls.m ) );
A2.on(); await A2.m.cloudBoot();
ok( A2.ls.getItem( 'tsoit2.wheels' ) === '{"rally":"mesh"}' && A2.ls.getItem( 'tsoit2.stance' ) === '{"rally":[2,1,0,3]}', 'a change on the phone reaches the PC' );
// both change different keys: neither loses
A2.ls.setItem( 'tsoit2.music', '0.25' ); A2.m.cloudFlush();
B2.on(); B2.ls.setItem( 'tsoit2.height', '2' ); B2.m.cloudFlush(); await wait( 500 );
srv = ( await ( await realFetch( API + '/api/save', { headers: { Authorization: 'Bearer ' + TOKEN } } ) ).json() ).save;
ok( srv.music[ 1 ] === '0.25' && srv.height[ 1 ] === '2', 'two devices change different keys: both kept' );
// an older value never beats a newer one
await realFetch( API + '/api/save', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify( { set: { height: [ 5, '0' ] } } ) } );
srv = ( await ( await realFetch( API + '/api/save', { headers: { Authorization: 'Bearer ' + TOKEN } } ) ).json() ).save;
ok( srv.height[ 1 ] === '2', 'an older value does not beat a newer one' );
console.log( fails ? fails + ' failed' : 'all ok' ); process.exit( fails ? 1 : 0 );
