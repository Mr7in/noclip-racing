// The live room's car football (worker/live.js) without Cloudflare: node scripts/live-football-test.mjs   (in `npm test`)
// The room is driven with fake sockets: joins, the match starting with the second player, the ball's hand-over, a goal,
// stale and foreign packets dropped, a leaver, the clock, and 64 players in one match.
import { register } from 'node:module';
register( 'data:text/javascript,' + encodeURIComponent( `export async function resolve( s, c, n ) { if ( s === 'cloudflare:workers' ) return { url: 'data:text/javascript,export class DurableObject { constructor( ctx, env ) { this.ctx = ctx; this.env = env; } }', shortCircuit: true }; return n( s, c ); }` ) );
const { LiveRoom, CAP } = await import( '../worker/live.js' );

let bad = 0;
const ok = ( c, m ) => { if ( ! c ) { bad ++; console.error( 'FAIL', m ); } };
const AX = - 438.89, AZ = 1724.86;

function room() {

	let n = 0;
	const env = { DB: { prepare: () => ( { bind: () => ( { first: async () => ( { id: ++ n, username: 'u' + n } ) } ) } ) }, LOBBY: { idFromName: () => 1, get: () => ( { report: async () => ( { level: 0 } ) } ) } };
	const R = new LiveRoom( { getWebSockets: () => [], storage: {} }, env );
	R.name = 'r1';
	return R;

}

let uid = 0;
async function join( R, guest = false, x = AX, z = AZ ) {

	const ws = { out: [], bin: [], closed: 0, send( m ) { if ( typeof m === 'string' ) this.out.push( JSON.parse( m ) ); else this.bin.push( m ); }, close() { this.closed = 1; }, serializeAttachment() {} };
	R.P.set( ws, { id: 0, room: 'r1', uid: 0, u: '', car: '', paint: 0, lv: 0, vis: false, x: NaN, y: 0, z: NaN, t: 0, win: 0, winT: 0, dotsT: 0, at: Date.now() } );
	await R.webSocketMessage( ws, JSON.stringify( { t: 'hi', tok: guest ? undefined : 'token-number-' + String( ++ uid ).padStart( 4, '0' ) + '-xxxxxxxxxx'.repeat( uid % 3 + 1 ), car: 'rally', paint: 0, lv: 3 } ) );
	ws.id = ws.out.find( m => m.t === 'w' ).id;
	const b = new ArrayBuffer( 24 ), v = new DataView( b );
	v.setUint8( 0, 1 ); v.setUint8( 1, 32 ); v.setFloat32( 4, x, true ); v.setFloat32( 8, 12, true ); v.setFloat32( 12, z, true );
	await R.webSocketMessage( ws, b );
	return ws;

}

const say = ( R, ws, o ) => R.webSocketMessage( ws, JSON.stringify( { t: 'fb', ...o } ) );
const balls = ws => ws.bin.filter( m => m.byteLength === 34 );
const last = ( ws, t ) => [ ...ws.out ].reverse().find( m => m.t === t );
function ball( own, flags = 0, x = AX, z = AZ ) {

	const b = new ArrayBuffer( 32 ), v = new DataView( b );
	v.setUint8( 0, 4 ); v.setUint8( 1, flags ); v.setUint16( 2, own, true ); v.setFloat32( 4, x, true ); v.setFloat32( 8, 12.6, true ); v.setFloat32( 12, z, true ); v.setInt16( 16, 1234, true );
	return b;

}

{
	const R = room(), a = await join( R ), b = await join( R ), g = await join( R, true ), far = await join( R, false, 3000, 3000 ), look = await join( R );
	// alone: signed up, no match; a guest and a player far from the arena cannot sign up
	await say( R, a, { a: 'join' } );
	ok( last( a, 'fbs' ) && ! last( a, 'fbs' ).on && last( a, 'fbs' ).teams[ a.id ] === 0, 'alone: in the roster, no match' );
	await say( R, g, { a: 'join' } ); ok( last( g, 'fbs' ).no === 'guest', 'a guest is refused' );
	await say( R, far, { a: 'join' } ); ok( last( far, 'fbs' ).no === 'far', 'a player far away is refused' );
	// the second player: the match starts, one in each team, both told to kick off
	await say( R, b, { a: 'join' } );
	const sa = last( a, 'fbs' ), sb = last( b, 'fbs' );
	ok( sa.on && sb.on && sa.k === 1 && sa.left > 179000 && sa.teams[ a.id ] !== sa.teams[ b.id ], 'two players: a match, a team each' );
	let own = sa.own;
	// nobody owns the ball: a state without the touch flag is dropped, with it the sender becomes the owner
	await R.webSocketMessage( a, ball( own, 0 ) ); ok( balls( b ).length === 0, 'no owner, no flag: dropped' );
	await R.webSocketMessage( a, ball( own, 1 ) ); own = ( own + 1 ) & 65535;
	const pk = new DataView( balls( b ).at( - 1 ).buffer );
	ok( balls( b ).length === 1 && pk.getUint8( 0 ) === 5 && pk.getUint16( 2, true ) === a.id && pk.getUint16( 4, true ) === own && Math.abs( pk.getFloat32( 6, true ) - AX ) < 0.01 && pk.getInt16( 18, true ) === 1234, 'the touch makes an owner, the state is passed on' );
	ok( look.bin.some( m => m.byteLength === 34 ) && ! far.bin.some( m => m.byteLength === 34 ) && a.bin.every( m => m.byteLength !== 34 ), 'an onlooker at the arena gets the ball, a far player and the sender do not' );
	// the owner goes on; b's packet with the old count is dropped; b's touch with the right count takes the ball
	await R.webSocketMessage( a, ball( own ) ); ok( balls( b ).length === 2, 'the owner sends on' );
	await R.webSocketMessage( b, ball( own - 1, 1 ) ); ok( a.bin.every( m => m.byteLength !== 34 ), 'a stale touch is dropped' );
	await R.webSocketMessage( b, ball( own, 1 ) ); own = ( own + 1 ) & 65535;
	ok( new DataView( balls( a ).at( - 1 ).buffer ).getUint16( 2, true ) === b.id, 'b took the ball' );
	await R.webSocketMessage( a, ball( own ) ); ok( balls( b ).length === 2, 'the old owner is no longer passed on' );
	await R.webSocketMessage( b, ball( own, 0, 5000, 5000 ) ); ok( a.bin.filter( m => m.byteLength === 34 ).length === 1, 'a ball far from the arena is dropped' );
	// a goal: only from the owner, with the count; Kodu scores in the north goal (e -1)
	await say( R, a, { a: 'goal', e: - 1, own } ); ok( ! last( a, 'fbg' ), 'a goal from someone who does not own the ball is not counted' );
	await say( R, b, { a: 'goal', e: - 1, own } );
	const G = last( a, 'fbg' ), tb = sa.teams[ b.id ];
	ok( G && G.team === 0 && G.score[ 0 ] === 1 && G.by === ( tb === 0 ? b.id : 0 ) && G.own === ( ( own + 1 ) & 65535 ), 'the goal counts for Kodu, the scorer only when it is his team' );
	await say( R, b, { a: 'goal', e: - 1, own: G.own } ); ok( last( a, 'fbg' ) === G, 'no second goal with nobody owning the ball' );
	// one leaves a match of two: it is over for both
	await say( R, a, { a: 'leave' } );
	ok( last( b, 'fbe' ) && last( b, 'fbe' ).why === 'left' && last( b, 'fbe' ).score[ 0 ] === 1 && ! R.M.on && R.M.team.size === 0, 'a match of two ends when one leaves' );
}

{
	// the clock: after three minutes any message ends it
	const R = room(), a = await join( R ), b = await join( R );
	await say( R, a, { a: 'join' } ); await say( R, b, { a: 'join' } );
	R.M.t0 -= 181000;
	await say( R, a, { a: 'end' } );
	ok( last( a, 'fbe' ) && last( a, 'fbe' ).why === 'time' && last( b, 'fbe' ), 'time ends the match for everyone' );
	// a closed socket leaves the match
	await say( R, a, { a: 'join' } ); await say( R, b, { a: 'join' } ); const c = await join( R ); await say( R, c, { a: 'join' } );
	ok( R.M.on && R.M.team.size === 3, 'three play' );
	await R.webSocketClose( c ); ok( R.M.on && R.M.team.size === 2 && last( a, 'fbs' ).on, 'a closed socket leaves, two play on' );
}

{
	// Martin: the engine must take 64 players in one room. All 64 in one match, 32 a team, the ball passed to 63 each time
	const R = room(), W = [];
	for ( let i = 0; i < CAP; i ++ ) W.push( await join( R, false, AX + ( i % 8 ) * 6 - 21, AZ + ( i >> 3 ) * 9 - 30 ) );
	for ( const w of W ) await say( R, w, { a: 'join' } );
	const S = last( W[ 0 ], 'fbs' ), n0 = Object.values( S.teams ).filter( t => t === 0 ).length;
	ok( S.on && Object.keys( S.teams ).length === CAP && n0 === CAP / 2, '64 players, 32 a team (' + n0 + ')' );
	let own = S.own; const t0 = performance.now(); let n = 0;
	for ( let k = 0; k < 2000; k ++ ) { const w = W[ k % CAP ], touch = k % 7 === 0; await R.webSocketMessage( w, ball( own, 1 ) ); if ( R.M.owner === w.id && R.M.own !== own ) own = R.M.own; n ++; w.win = 0; }
	const ms = ( performance.now() - t0 ) / n;
	ok( W[ 5 ].bin.filter( m => m.byteLength === 34 ).length > 1900, 'every ball state reaches the others' );
	ok( ms < 1, 'a ball state to 63 players costs ' + ms.toFixed( 3 ) + ' ms' );
	console.log( 'live football: a ball state passed to 63 players in', ms.toFixed( 3 ), 'ms' );
}

if ( bad ) { console.error( bad + ' live football test(s) failed' ); process.exit( 1 ); }
console.log( 'live football ok' );
