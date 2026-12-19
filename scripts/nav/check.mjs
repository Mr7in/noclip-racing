// Checks the navigation graph and the router (project doc claude/navigatsioon-skoop.md). In npm test.
//   node scripts/nav/check.mjs [routes]        default 1000 random routes
//   CITY=1 node scripts/nav/check.mjs          also: every route point lies on one of the game's carriageways (needs public/city)
// Fails when: a route drives an arc against a one-way street, takes a turn an OSM restriction forbids, turns round other than
// at a dead end, breaks between two arcs, or when the network that can be reached from anywhere (and back) holds under 97 %
// of the street length. The checks here read the restriction arrays directly, not through the router's own helpers.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { parseGraph, snap, route, arcFrom, arcTo, arcOpen, edgeOne, edgeName, arcPoints, network } from '../../src/nav-route.js';

const buf = readFileSync( new URL( '../../public/nav/graph.bin', import.meta.url ) );
const G = parseGraph( buf.buffer.slice( buf.byteOffset, buf.byteOffset + buf.byteLength ) );
const N = + ( process.argv[ 2 ] || 1000 );
let fail = 0; const bad = m => { fail ++; if ( fail < 20 ) console.log( 'FAIL', m ); };

// ---- strongly connected arcs (turn rules included): src/nav-route.js network() ----
const { comp, nc } = network( G ), nA = G.nE * 2;
const size = new Float64Array( nc ); let total = 0;
for ( let a = 0; a < nA; a ++ ) if ( comp[ a ] >= 0 ) { size[ comp[ a ] ] += G.len[ a >> 1 ]; total += G.len[ a >> 1 ]; }
let main = 0; for ( let c = 1; c < nc; c ++ ) if ( size[ c ] > size[ main ] ) main = c;
const share = size[ main ] / total;
console.log( `graph ${G.built}: ${G.nN} nodes, ${G.nE} edges, ${( total / 1000 ).toFixed( 0 )} km of open arcs; reachable both ways: ${( share * 100 ).toFixed( 2 )} %` );
if ( share < 0.97 ) bad( 'the main network holds only ' + ( share * 100 ).toFixed( 1 ) + ' % of the street length' );
const mainArcs = []; for ( let a = 0; a < nA; a ++ ) if ( comp[ a ] === main ) mainArcs.push( a );

// ---- independent rule checks for one route ----
function restricted( ea, v, eb ) {

	for ( let r = 0; r < G.restN.length; r ++ ) {

		if ( G.rest[ r * 4 ] !== ea || G.rest[ r * 4 + 1 ] !== v ) continue;
		let hit = false; for ( let i = 0; i < G.restN[ r ]; i ++ ) if ( G.restTo[ G.rest[ r * 4 + 3 ] + i ] === eb ) hit = true;
		if ( G.rest[ r * 4 + 2 ] === 0 ? hit : ! hit ) return true;

	}

	return false;

}

const restByVia = new Set(); for ( let r = 0; r < G.restN.length; r ++ ) restByVia.add( G.rest[ r * 4 + 1 ] );
function verify( R, label ) {

	for ( let i = 0; i < R.arcs.length; i ++ ) {

		const a = R.arcs[ i ], o = edgeOne( G, a >> 1 );
		if ( o && o !== 1 + ( a & 1 ) ) bad( `${label}: against a one-way street (edge ${a >> 1})` );
		if ( i === 0 ) continue;
		const p = R.arcs[ i - 1 ], v = arcTo( G, p );
		if ( arcFrom( G, a ) !== v ) bad( `${label}: arcs ${p} and ${a} do not meet` );
		if ( restByVia.has( v ) && restricted( p >> 1, v, a >> 1 ) ) bad( `${label}: forbidden turn at node ${v}` );
		if ( p >> 1 === a >> 1 ) {

			let others = 0; for ( let k = G.outStart[ v ]; k < G.outStart[ v + 1 ]; k ++ ) if ( G.out[ k ] >> 1 !== a >> 1 && arcOpen( G, G.out[ k ] ) ) others ++;
			if ( others ) bad( `${label}: turns round at node ${v}, not a dead end` );

		}

	}

	const n = R.pts.length;
	if ( Math.hypot( R.pts[ 0 ] - R.from.x, R.pts[ 1 ] - R.from.z ) > 1 || Math.hypot( R.pts[ n - 2 ] - R.to.x, R.pts[ n - 1 ] - R.to.z ) > 1 ) bad( `${label}: the line does not run from the start to the goal` );

}

// ---- random routes inside the main network ----
let seed = 7; const rnd = () => ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647;
const at = arc => { const e = arc >> 1, p0 = G.edge[ e * 4 + 2 ], n = G.edge[ e * 4 + 3 ], k = p0 + Math.floor( rnd() * n ); return [ G.pts[ k * 2 ] / 10, G.pts[ k * 2 + 1 ] / 10 ]; };
const routes = []; let none = 0, ms = 0, km = 0;
for ( let i = 0; i < N; i ++ ) {

	const A = at( mainArcs[ Math.floor( rnd() * mainArcs.length ) ] ), B = at( mainArcs[ Math.floor( rnd() * mainArcs.length ) ] );
	const f = snap( G, A[ 0 ], A[ 1 ], rnd() - 0.5, rnd() - 0.5 ), t = snap( G, B[ 0 ], B[ 1 ], 0, 0, 60, true );
	if ( ! f || ! t || comp[ f.arc ] !== main ) continue;
	const t0 = performance.now(); const R = route( G, f, t ); ms = Math.max( ms, performance.now() - t0 );
	if ( ! R ) { none ++; bad( `route ${i}: none found inside the main network` ); continue; }
	verify( R, 'route ' + i ); routes.push( R ); km += R.len / 1000;

}

console.log( `${routes.length} routes, ${km.toFixed( 0 )} km, none found ${none}, slowest ${ms.toFixed( 0 )} ms` );

// ---- every point of every route on a game carriageway (CITY=1) ----
if ( process.env.CITY ) {

	const DIR = new URL( '../../public/city/', import.meta.url ).pathname;
	if ( ! existsSync( DIR + 'manifest.json' ) ) throw new Error( 'CITY=1 needs public/city (node scripts/fetch-city.mjs)' );
	const CELL = 40, grid = new Map(); let pieces = 0;
	for ( const f of readdirSync( DIR ) ) {

		if ( ! /^pk_o_/.test( f ) ) continue;
		for ( const line of readFileSync( DIR + f, 'utf8' ).split( '\n' ) ) {

			const tab = line.indexOf( '\t' ); if ( tab < 0 ) continue;
			for ( const w of JSON.parse( line.slice( tab + 1 ) ).w || [] ) {

				const [ kind, width ] = w, P = w[ 7 ]; if ( kind > 3 || ! P ) continue; pieces ++;
				for ( let i = 0; i + 3 < P.length; i += 2 ) {

					const seg = [ P[ i ], P[ i + 1 ], P[ i + 2 ], P[ i + 3 ], width / 2 ];
					for ( let cx = Math.floor( Math.min( P[ i ], P[ i + 2 ] ) / CELL ); cx <= Math.floor( Math.max( P[ i ], P[ i + 2 ] ) / CELL ); cx ++ )
						for ( let cz = Math.floor( Math.min( P[ i + 1 ], P[ i + 3 ] ) / CELL ); cz <= Math.floor( Math.max( P[ i + 1 ], P[ i + 3 ] ) / CELL ); cz ++ ) {

							const k = cx + ',' + cz; let a = grid.get( k ); if ( ! a ) grid.set( k, a = [] ); a.push( seg );

						}

				}

			}

		}

	}

	const off = p => { // metres outside the nearest carriageway's edge
		let best = Infinity; const cx = Math.floor( p[ 0 ] / CELL ), cz = Math.floor( p[ 1 ] / CELL );
		for ( let gx = - 1; gx <= 1; gx ++ ) for ( let gz = - 1; gz <= 1; gz ++ ) for ( const [ ax, az, bx, bz, hw ] of grid.get( ( cx + gx ) + ',' + ( cz + gz ) ) || [] ) {

			const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9, t = Math.max( 0, Math.min( 1, ( ( p[ 0 ] - ax ) * dx + ( p[ 1 ] - az ) * dz ) / L2 ) );
			best = Math.min( best, Math.hypot( p[ 0 ] - ax - dx * t, p[ 1 ] - az - dz * t ) - hw );

		}

		return best;

	};
	let n = 0, far = 0, worst = [];
	for ( const R of routes ) for ( let i = 0; i < R.pts.length; i += 2 ) {

		const d = off( [ R.pts[ i ], R.pts[ i + 1 ] ] ); n ++;
		if ( d > 6 ) { far ++; if ( worst.length < 400 ) worst.push( [ Math.round( R.pts[ i ] ), Math.round( R.pts[ i + 1 ] ), Math.round( d ) ] ); }

	}

	console.log( `${pieces} game road pieces; route points more than 6 m off any carriageway: ${far} of ${n} (${( far / n * 100 ).toFixed( 2 )} %)` );
	const cells = new Map(); for ( const [ x, z, d ] of worst ) { const k = Math.round( x / 200 ) * 200 + ',' + Math.round( z / 200 ) * 200; cells.set( k, ( cells.get( k ) || 0 ) + 1 ); }
	console.log( 'where (200 m cells, points):', [ ...cells ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 15 ).map( c => c.join( ' ' ) ).join( ' | ' ) );
	if ( far / n > 0.01 ) bad( 'over 1 % of route points lie off the game streets' );

	// one-way streets: the graph's direction against the game's own one-way pieces (oneway is w[3], along the piece's points)
	const ones = new Map();
	for ( const f of readdirSync( DIR ) ) {

		if ( ! /^pk_o_/.test( f ) ) continue;
		for ( const line of readFileSync( DIR + f, 'utf8' ).split( '\n' ) ) {

			const tab = line.indexOf( '\t' ); if ( tab < 0 ) continue;
			for ( const w of JSON.parse( line.slice( tab + 1 ) ).w || [] ) {

				const P = w[ 7 ]; if ( w[ 0 ] > 3 || ! P || ! w[ 3 ] ) continue;
				for ( let i = 0; i + 3 < P.length; i += 2 ) {

					const k = Math.floor( ( P[ i ] + P[ i + 2 ] ) / 2 / CELL ) + ',' + Math.floor( ( P[ i + 1 ] + P[ i + 3 ] ) / 2 / CELL );
					let a = ones.get( k ); if ( ! a ) ones.set( k, a = [] ); a.push( [ P[ i ], P[ i + 1 ], P[ i + 2 ], P[ i + 3 ] ] );

				}

			}

		}

	}

	let agree = 0; const against = [];
	for ( let e = 0; e < G.nE; e ++ ) {

		const o = edgeOne( G, e ); if ( o !== 1 && o !== 2 ) continue;
		const p = arcPoints( G, e * 2 + o - 1 ), i = Math.floor( p.length / 4 ) * 2; if ( i + 3 >= p.length ) continue;
		const x = ( p[ i ] + p[ i + 2 ] ) / 2, z = ( p[ i + 1 ] + p[ i + 3 ] ) / 2, hx = p[ i + 2 ] - p[ i ], hz = p[ i + 3 ] - p[ i + 1 ], hl = Math.hypot( hx, hz ) || 1;
		let best = null; const cx = Math.floor( x / CELL ), cz = Math.floor( z / CELL );
		for ( let gx = - 1; gx <= 1; gx ++ ) for ( let gz = - 1; gz <= 1; gz ++ ) for ( const [ ax, az, bx, bz ] of ones.get( ( cx + gx ) + ',' + ( cz + gz ) ) || [] ) {

			const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / L2 ) );
			const d = Math.hypot( x - ax - dx * t, z - az - dz * t ), c = ( dx * hx + dz * hz ) / Math.sqrt( L2 ) / hl;
			if ( d < 6 && Math.abs( c ) > 0.9 && ( ! best || d < best.d ) ) best = { d, c };

		}

		if ( ! best ) continue;
		if ( best.c > 0 ) agree ++; else against.push( [ edgeName( G, e ) || '(no name)', Math.round( x ), Math.round( z ) ].join( ' ' ) );

	}

	console.log( `one-way streets the game has too: ${agree} the same way, ${against.length} the other way${against.length ? ': ' + against.slice( 0, 10 ).join( ', ' ) : ''}` );
	if ( against.length > ( agree + against.length ) * 0.005 ) bad( 'over 0.5 % of one-way streets run the other way than in the game' );

}

if ( fail ) { console.log( fail, 'failures' ); process.exit( 1 ); }
console.log( 'nav ok' );
