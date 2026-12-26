// Map health, generator invariants: classes of fault that were fixed once and must not come back. Plain Node on the packed map and the src data, run in `npm test`.
// Each block is one shipped cause (project doc claude/kaardiagent-skoop.md, "Raamistik 2"). What only a browser can tell is in golden.json.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import assert from 'node:assert/strict';
import { blendForks, forkWays, STEEP } from '../../src/forks.js';
import { WEST_ID, wayIds } from '../../src/way-ids.js';
import { levelTram } from '../../src/tram-decks.js';
import { groundDip } from '../../src/ground-dip.js';
const ROOT = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' ), N = 250;
const run = g => { let r; do r = g.next(); while ( ! r.done ); return r.value; };

// the street raster as roads.js fills it (pass 1): every cell takes the height of the nearest axis
function raster( ways ) {

	const V = new Float32Array( N * N ).fill( NaN ), A = new Float32Array( N * N ).fill( NaN ), D = new Float32Array( N * N ).fill( 1e9 );
	for ( const w of ways ) for ( let s = 0; s * 2 + 3 < w.p.length; s ++ ) {

		const ai = w.p[ s * 2 ], aj = w.p[ s * 2 + 1 ], dx = w.p[ s * 2 + 2 ] - ai, dy = w.p[ s * 2 + 3 ] - aj, l2 = dx * dx + dy * dy || 1, fn = typeof w.hw === 'function', H = ( fn ? Math.max( w.hw( s, 0 ), w.hw( s, 1 ) ) : w.hw ) + 0.25;
		for ( let j = Math.max( 0, Math.floor( Math.min( aj, aj + dy ) - H ) ); j <= Math.min( N - 1, Math.ceil( Math.max( aj, aj + dy ) + H ) ); j ++ ) for ( let i = Math.max( 0, Math.floor( Math.min( ai, ai + dx ) - H ) ); i <= Math.min( N - 1, Math.ceil( Math.max( ai, ai + dx ) + H ) ); i ++ ) {

			const t = Math.max( 0, Math.min( 1, ( ( i + 0.5 - ai ) * dx + ( j + 0.5 - aj ) * dy ) / l2 ) ), d = Math.hypot( ai + dx * t - i - 0.5, aj + dy * t - j - 0.5 ), k = j * N + i;
			if ( d > ( fn ? w.hw( s, t ) + 0.25 : H ) || d >= D[ k ] ) continue;
			D[ k ] = d; V[ k ] = w.y[ s ] + ( w.y[ s + 1 ] - w.y[ s ] ) * t; A[ k ] = Math.atan2( dy, dx );

		}

	}
	return { V, A };

}
const edges = V => { let n = 0; for ( let j = 0; j < N - 1; j ++ ) for ( let i = 0; i < N - 1; i ++ ) for ( const o of [ 1, N ] ) { const e = Math.abs( V[ j * N + i + o ] - V[ j * N + i ] ); if ( e > STEEP * 1.1 && e < 0.8 ) n ++; } return n; };

// 1. Two streets over each other run over from one to the other without an edge (19 Dec 2026: 80 of 154 jumps on the map)
{

	const two = [ { p: [ 20, 100, 200, 100 ], y: [ 5, 5 ], hw: 3, open: [ true, true ], ends: [ false, false ] }, { p: [ 20, 100, 200, 112 ], y: [ 5, 5.6 ], hw: 2, open: [ true, true ], ends: [ false, false ] } ];
	const { V, A } = raster( two ), axis = V[ 100 * N + 190 ];
	assert.ok( edges( V ) > 20, 'the made-up fork has an edge to begin with' );
	assert.ok( run( blendForks( two, V, A, N ) ), 'blendForks changes a fork' );
	assert.equal( edges( V ), 0, 'a blended fork has no edge' );
	assert.equal( V[ 100 * N + 190 ], axis, 'past the fork each street keeps its own height' );
	// a wall between them, and a street two metres higher, stay as they are
	const r = raster( two ), b = edges( r.V ); run( blendForks( two, r.V, r.A, N, () => true ) ); assert.equal( edges( r.V ), b );

}
{

	// the packed map, every chunk's streets (what stays: a few streets out of town that climb steeper than STEEP by themselves)
	let before = 0, after = 0, chunks = 0, seams = 0;
	const RIM = new Map(), WAYS = new Map(), BED = new Map(), BEDG = [];
	const dir = path.join( ROOT, 'public', 'city' );
	for ( const f of fs.readdirSync( dir ).filter( f => /^pk_o_.*\.txt$/.test( f ) ) ) for ( const line of fs.readFileSync( path.join( dir, f ), 'utf8' ).split( '\n' ) ) {

		const t = line.indexOf( '\t' ); if ( t < 0 ) continue;
		const d = JSON.parse( line.slice( t + 1 ) || '{}' ), [ a, b ] = line.slice( 0, t ).split( '_' ).map( Number ), w0 = ( d.w || [] ).find( w => w[ 0 ] <= 3 && ! w[ 4 ] );
		wayIds( d, 40500 + a * N, 5993000 + b * N );
		levelTram( d );
		for ( const w of d.w || [] ) if ( w[ 4 ] === 1 && w[ 10 ] && w[ 9 ] ) BED.set( w[ 12 ], [ ...( BED.get( w[ 12 ] ) || [] ), w ] );
		if ( d.g && d.gi ) d.gi.forEach( ( id, q ) => { const G = d.g, k = q * 10; if ( G[ k + 7 ] === 1 ) for ( const e of [ 0, 3 ] ) BEDG.push( [ id, G[ k + e ], G[ k + e + 1 ], G[ k + e + 2 ] ] ); } );
		for ( const w of d.w || [] ) if ( w[ 12 ] != null ) { const x = w[ 7 ][ 0 ], z = w[ 7 ][ 1 ], B = WAYS.get( w[ 12 ] ); if ( ! B ) WAYS.set( w[ 12 ], [ [ x, z ] ] ); else B.push( [ x, z ] ); }
		if ( ! w0 ) continue;
		const ox = a * N - 501500, oz = 596000 - b * N;
		const ways = forkWays( d, ( x, z ) => [ x - ox, oz - z ] ), { V, A } = raster( ways );
		const n = edges( V );
		run( blendForks( ways, V, A, N ) ); if ( n ) { before += n; after += edges( V ); chunks ++; }
		RIM.set( a + '_' + b, { e: V.filter( ( _, k ) => k % N === N - 1 ), w: V.filter( ( _, k ) => k % N === 0 ), n: V.slice( N * ( N - 1 ) ), s: V.slice( 0, N ) } );

	}
	console.log( `forks: ${ chunks } chunks with an edge between two streets, ${ before } -> ${ after } cell edges` );
	// 2. the two chunks of a seam come to one height (19 Dec 2026: 30 seams in the city stood 0.15..0.7 m apart, each chunk had blended without the other's streets)
	for ( const [ k, c ] of RIM ) { const [ a, b ] = k.split( '_' ).map( Number ); for ( const [ n, p, q ] of [ [ ( a + 1 ) + '_' + b, 'e', 'w' ], [ a + '_' + ( b + 1 ), 'n', 's' ] ] ) { const o = RIM.get( n ); if ( o ) for ( let i = 0; i < N; i ++ ) { const e = Math.abs( c[ p ][ i ] - o[ q ][ i ] ); if ( e > 0.22 && e < 1 ) seams ++; } } }
	console.log( `seams: ${ seams } cells over 0.22 m on the whole map` );
	assert.ok( seams <= 4, 'streets step at the chunk seams (forks.js PAD)' );
	// 2b. a way id names one way (19 Dec 2026: the west's build numbered from 0 again, 6 400 ids named two ways and the hand lists by id hit the wrong one: src/way-ids.js)
	const twice = []; for ( const [ id, P ] of WAYS ) { const on = new Set( [ 0 ] ), todo = [ 0 ]; while ( todo.length ) { const p = P[ todo.pop() ]; P.forEach( ( q, i ) => { if ( ! on.has( i ) && Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) < 3000 ) { on.add( i ); todo.push( i ); } } ); } if ( on.size < P.length ) twice.push( id ); }
	console.log( `way ids: ${ WAYS.size }, ${ twice.length } of them name two ways` );
	assert.equal( twice.length, 0, 'a way id names two ways: ' + twice.slice( 0, 5 ) );
	// 2c. a tram bed on a bridge has one height on both sides of a chunk seam (19 Dec 2026: 0.31 m across the lanes of the Pärnu mnt viaduct; src/tram-decks.js)
	let beds = 0, off = 0;
	for ( const [ id, x, z, y ] of BEDG ) for ( const w of BED.get( id ) || [] ) for ( let k = 0, f = w[ 7 ]; k + 3 < f.length; k += 2 ) {

		const dx = f[ k + 2 ] - f[ k ], dz = f[ k + 3 ] - f[ k + 1 ], t = ( ( x - f[ k ] ) * dx + ( z - f[ k + 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 );
		if ( t < 0 || t > 1 || Math.hypot( f[ k ] + dx * t - x, f[ k + 1 ] + dz * t - z ) > 0.6 ) continue;
		beds ++; if ( Math.abs( w[ 9 ][ k / 2 ] * ( 1 - t ) + w[ 9 ][ k / 2 + 1 ] * t - y ) > 0.1 ) { off ++; if ( process.env.SHOW ) console.log( id, x, z, y, w[ 9 ][ k / 2 ] ); }

	}
	console.log( `tram beds on decks: ${ beds } points over a seam, ${ off } at two heights` );
	assert.ok( beds > 0 && off === 0, 'a tram bed stands at two heights at a chunk seam' );
	assert.ok( before > 0 && after < before * 0.1, 'streets over each other leave edges again (src/forks.js)' );

}
// 3. The ground correction of a wall leaves a street alone whose own height is right (19 Dec 2026: 993 street points beside walls went 0.3 m and more off the bare ground)
{

	const { setOffStreets, liftData } = await import( '../../src/walls.js' );
	const T = { CE: new Float32Array( 252 * 252 ).fill( 2 ), cl: new Uint16Array( N * N ), lists: [], S: [], ox: 0, oz: 250 }, d = () => ( { w: [ [ 2, 6, 2, 0, 0, 0, 0, [ 20, 100, 60, 100, 100, 100 ], 0, [ 5, 5, 5 ] ] ] } );
	const a = d(), b = d();
	setOffStreets( [] ); liftData( a, T, () => 5 ); assert.deepEqual( a.w[ 0 ][ 9 ], [ 5, 5, 5 ] );
	setOffStreets( [ 20, 100, 60, 100, 100, 100 ] ); liftData( b, T, () => 5 ); assert.deepEqual( b.w[ 0 ][ 9 ], [ 7, 7, 7 ] );

}
// 4. Where a deck's end dips under the street it runs into the street carries the car (19 Dec 2026: 0.85 m down at 4010,12)
{

	const { overDeck } = await import( '../../src/road-profile.js' );
	assert.equal( overDeck( 42.46, 43.3, 42.9 ), 43.3, 'the street over a deck\'s end' );
	assert.equal( overDeck( 43.3, 37, 43.4 ), 43.3, 'the street under a viaduct leaves the deck alone' );
	assert.equal( overDeck( 40, 46, 40.3 ), 40, 'a bank far above the deck does too' );
	assert.equal( overDeck( 40, NaN, 40.3 ), 40, 'no street there' );

}
// 5. The base map's carriageway beside a lower street follows the ground (19 Dec 2026: its 6 m triangles stood 0.15..0.3 m over the outer lanes of some 20 streets) and has no hole or sliver
{

	const { AreaGrid, layOnGrid } = await import( '../../src/area-grid.js' );
	// a street at 5 m under x = 23, ground at 5.4 m from x = 24.5 on; the area: a concave outline at odd coordinates
	const h = ( x, z ) => 5 + z * 0.02 + 0.4 * Math.max( 0, Math.min( 1, ( x - 23 ) / 1.5 ) ), tris = [ [ [ 3.1, 2.2 ], [ 61.3, 4.7 ], [ 30.2, 20.9 ] ], [ [ 3.1, 2.2 ], [ 30.2, 20.9 ], [ 7.7, 58.1 ] ], [ [ 30.2, 20.9 ], [ 61.3, 4.7 ], [ 66.6, 49.3 ] ] ];
	const lay = ribbon => { const B = { p: [], i: [], v( x, z, l, y ) { this.p.push( [ x, y + l, z ] ); return this.p.length - 1; } }; run( layOnGrid( B, tris, 0, new AreaGrid( h, null, null, ribbon, ribbon && ( ( x, z, s ) => ribbon( x ) && ribbon( x + s ) ) ), () => assert.fail( 'no wall here' ) ) ); return B; };
	const flat = ( a, b, c ) => ( ( b[ 2 ] - a[ 2 ] ) * ( c[ 0 ] - a[ 0 ] ) - ( b[ 0 ] - a[ 0 ] ) * ( c[ 2 ] - a[ 2 ] ) ) / 2, B = lay( null ), P = B.p;
	let sum = 0, off = 0, steep = 0;
	for ( let k = 0; k < B.i.length; k += 3 ) {

		const a = P[ B.i[ k ] ], b = P[ B.i[ k + 1 ] ], c = P[ B.i[ k + 2 ] ], A = flat( a, b, c ), nx = ( b[ 1 ] - a[ 1 ] ) * ( c[ 2 ] - a[ 2 ] ) - ( b[ 2 ] - a[ 2 ] ) * ( c[ 1 ] - a[ 1 ] );
		assert.ok( A > 0, 'every piece looks up' ); sum += A; steep = Math.max( steep, A > 1e-3 ? Math.abs( nx ) / 2 / A : 0 );
		off = Math.max( off, Math.abs( ( a[ 1 ] + b[ 1 ] + c[ 1 ] ) / 3 - h( ( a[ 0 ] + b[ 0 ] + c[ 0 ] ) / 3, ( a[ 2 ] + b[ 2 ] + c[ 2 ] ) / 3 ) ) );

	}
	const want = tris.reduce( ( s, t ) => s + Math.abs( flat( ...t.map( p => [ p[ 0 ], 0, p[ 1 ] ] ) ) ), 0 );
	assert.ok( Math.abs( sum - want ) < 0.1, `the area is covered once: ${ sum } of ${ want }` );
	assert.ok( off < 0.12, `it follows the ground: ${ off }` );
	assert.ok( steep < 0.4, `no steep sliver: ${ steep }` );
	const R = lay( x => x < 23 ), x0 = Math.min( ...R.p.map( p => p[ 0 ] ) );
	assert.ok( x0 > 21 && x0 <= 23, 'nothing is laid inside a street\'s own ribbon, and no gap is left beside it' );
	assert.ok( R.p.every( p => p[ 0 ] > 23 || p[ 1 ] < h( p[ 0 ], p[ 2 ] ) + 0.06 ), 'the bank beside it starts at its edge, not on its lane' );
	assert.ok( /polygonOn\( flat, 0\.069, GRID4/.test( fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' ) ), 'roads.js lays area type 4 on the grid' );

}
// 6. A yard, footway or path laid from higher ground over a lane is laid again off it (19 Dec 2026: 0.15..0.35 m lips on some 30 lanes), and stays whole
{

	const { markOf, lips, relay } = await import( '../../src/relay.js' ), { AreaGrid } = await import( '../../src/area-grid.js' );
	const arr = () => ( { a: [], length: 0, push( ...v ) { for ( const q of v ) this.a[ this.length ++ ] = q; return this.length; } } );
	const make = () => ( { p: arr(), uv: arr(), i: arr(), v( x, z, l, y ) { this.p.push( x, y + l, z ); this.uv.push( x, z ); return this.p.length / 3 - 1; } } );
	const h = x => 5 + 0.4 * Math.max( 0, Math.min( 1, ( x - 23 ) / 0.5 ) ), inRib = x => x < 23, street = x => x < 23 ? 5 : NaN;
	const B = make(), put = ( ...P ) => B.i.push( ...P.map( ( [ x, z ] ) => B.v( x, z, 0.07, h( x ) ) ) );
	put( [ 40, 1 ], [ 46, 1 ], [ 40, 6 ] ); // another yard, off the lane: stays as it is
	const m = markOf( B ); put( [ 18.3, 2 ], [ 29.1, 3 ], [ 19.2, 13.7 ] ); put( [ 60, 1 ], [ 66, 1 ], [ 60, 6 ] );
	const on = lips( B, m, inRib, street );
	assert.ok( on && on( 3 ) && ! on( 6 ), 'the yard over the lane is found, the one beside it is not' );
	run( relay( B, m, on, 0.07, new AreaGrid( h, null, null, inRib, null ) ) );
	assert.equal( lips( B, { i: 0 }, inRib, street ), null, 'nothing of it stands over the lane any more' );
	let sum = 0; for ( let t = 0; t < B.i.length; t += 3 ) { const [ a, b, c ] = [ 0, 1, 2 ].map( k => B.i.a[ t + k ] * 3 ), P = B.p.a; sum += Math.abs( ( P[ b ] - P[ a ] ) * ( P[ c + 2 ] - P[ a + 2 ] ) - ( P[ c ] - P[ a ] ) * ( P[ b + 2 ] - P[ a + 2 ] ) ) / 2; }
	assert.ok( Math.abs( sum - 30 - Math.abs( 10.8 * 11.7 - 0.9 * 1 ) / 2 ) < 0.1, `its area is covered once: ${ sum }` );

}
// 7. A triangle that hangs down an embankment does not darken the level asphalt it shares corners with (19 Dec 2026: dark wedges over the lanes of Peterburi tee, 2525,1415)
{

	const { normalsOf } = await import( '../../src/flat-normals.js' );
	const P = [ 0, 0, 0, 5, 0, 0, 0, 0, 5, 5, 0, 5, 9, - 8, 0, 20, 0, 0, 20, 8, 0, 24, 0, 4 ], I = [ 0, 2, 1, 1, 2, 3, 1, 3, 4, 5, 7, 6 ], N3 = normalsOf( P, I );
	for ( const k of [ 0, 1, 2, 3 ] ) assert.ok( N3[ k * 3 + 1 ] > 0.999, 'the level corners point straight up' );
	for ( const k of [ 4, 5 ] ) assert.ok( Math.abs( N3[ k * 3 + 1 ] ) < 0.9 && Math.abs( Math.hypot( N3[ k * 3 ], N3[ k * 3 + 1 ], N3[ k * 3 + 2 ] ) - 1 ) < 1e-5, 'a corner with steep triangles only keeps their own' );
	assert.ok( /mesh\( this\.mats\[ k \], order\[ k \], LAID\.has\( k \) \)/.test( fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' ) ), 'roads.js builds the laid surfaces with them' );

}
// 8. Between two surfaces on a walled embankment nothing is left open down to the ground at its foot (19 Dec 2026: 2515,1415; 4778,-266)
{

	const { groundGaps } = await import( '../../src/ground-gaps.js' );
	const N = 50, W = 100, corr = new Uint8Array( N * N ).fill( 1 ), yOf = u => 45 + u * 0.01; // carriageways v < 40 and v >= 50, the slit between them; a lower yard from v 80 on behind a wall
	const top = ( u, v ) => v >= 80 ? 38 : v >= 40 && v < 50 || v >= 70 ? NaN : yOf( u );
	const go = ( g, o = () => false, c = corr ) => run( groundGaps( { N, ox: 0, oz: 0, corr: c, G5: a => g + a * 0.1, top, out: o } ) );
	const A = go( 37 ), own = A.filter( q => q.f === 2 ), m2 = L => L.reduce( ( s, q ) => s + ( q[ 2 ] - q[ 0 ] ) * ( q[ 3 ] - q[ 1 ] ), 0 );
	assert.equal( m2( own ), 50 * 5, 'the whole slit is closed, and nothing over the wall towards the lower yard' );
	assert.ok( A.every( q => q.slice( 4 ).every( ( y, k ) => Math.abs( y - yOf( ( k & 1 ? q[ 2 ] : q[ 0 ] ) * 2 ) ) < 0.05 ) ), 'at the level of its two sides' );
	assert.equal( go( 44.9 ).length, 0, 'nothing is laid where the ground itself closes it' );
	assert.equal( go( 37, () => true ).length, 0, 'nor on a deck, a tunnel or the fine ground by a wall' );
	assert.equal( go( 37, undefined, new Uint8Array( N * N ) ).length, 0, 'nor away from walled streets' );

}
// 9. With everything laid, no surface stands over a lane, whichever layer it came from and also beside a wall (19 Dec 2026, night: 0.15..0.35 m on some 20 lanes; src/lane-cap.js)
{

	const { ceiling, capUnder } = await import( '../../src/lane-cap.js' );
	const arr = () => ( { a: [], length: 0, push( ...v ) { for ( const q of v ) this.a[ this.length ++ ] = q; return this.length; } } );
	const B = { p: arr(), uv: arr(), i: arr(), v( x, z, l, y ) { this.p.push( x, y + l, z ); this.uv.push( x, z ); return this.p.length / 3 - 1; } };
	// a lane east of x 20 at 5 m (climbing 2 % north) between z 0 and - 60; a surface comes down over it from the west: 2 m up at x 14, level with the lane at x 26; and a wall's top 4 m up
	const S = 120, lane = ( u, v ) => u >= 40 && u < 56 ? 5 + ( v + 0.5 ) * 0.01 : NaN, Y = x => 5.08 + Math.max( 0, 26 - x ) * 0.1;
	const ids = [ [ 14, - 10 ], [ 26, - 10 ], [ 26, - 22 ], [ 14, - 22 ] ].map( ( [ x, z ] ) => B.v( x, z, 0, Y( x ) - z * 0.02 ) ); B.i.push( ids[ 0 ], ids[ 1 ], ids[ 2 ], ids[ 0 ], ids[ 2 ], ids[ 3 ] );
	const far = [ [ 21, - 12 ], [ 25, - 12 ], [ 25, - 20 ] ].map( ( [ x, z ] ) => B.v( x, z, 0, 9 ) ); B.i.push( ...far );
	const bad = []; for ( let v = 20; v < 44; v ++ ) for ( let u = 40; u < 52; u ++ ) if ( Y( ( u + 0.5 ) / 2 ) - 5.08 > 0.06 ) bad.push( u, v );
	const before = B.i.length, area = () => { let s = 0; for ( let t = 0; t < B.i.length; t += 3 ) { const [ a, b, c ] = [ 0, 1, 2 ].map( k => B.i.a[ t + k ] * 3 ), P = B.p.a; s += ( ( P[ b ] - P[ a ] ) * ( P[ c + 2 ] - P[ a + 2 ] ) - ( P[ c ] - P[ a ] ) * ( P[ b + 2 ] - P[ a + 2 ] ) ) / 2; } return s; }, A0 = area();
	const top = ceiling( bad, S, 0, 0, lane ); run( capUnder( B, 0.08, top, S, 0, 0 ) );
	assert.ok( B.i.length > before && Math.abs( area() - A0 ) < 1e-6, 'the surface is cut finer and covers what it did' );
	let worst = 0, low = 0;
	for ( let t = 0; t < B.i.length; t += 3 ) { const q = [ 0, 1, 2 ].map( k => B.i.a[ t + k ] * 3 ), x = q.reduce( ( s, k ) => s + B.p.a[ k ], 0 ) / 3, y = q.reduce( ( s, k ) => s + B.p.a[ k + 1 ], 0 ) / 3, z = q.reduce( ( s, k ) => s + B.p.a[ k + 2 ], 0 ) / 3; if ( y > 8 || x < 20.3 ) continue; worst = Math.max( worst, y - 5 + z * 0.02 ); low = Math.min( low, y - 5 + z * 0.02 ); }
	assert.ok( worst < 0.16 && low >= 0, `over the lane it lies on the lane: ${ worst }` );
	assert.ok( far.every( i => B.p.a[ i * 3 + 1 ] === 9 ), 'what stands on a wall metres above stays' );
	// no crack: both sides of every edge in the middle of the surface are the same two corners
	const E = new Map(); for ( let t = 0; t < B.i.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) { const i = B.i.a[ t + k ], j = B.i.a[ t + ( k + 1 ) % 3 ], e = Math.min( i, j ) + '_' + Math.max( i, j ); E.set( e, ( E.get( e ) || 0 ) + 1 ); }
	for ( const [ e, n ] of E ) if ( n === 1 ) { const [ i, j ] = e.split( '_' ).map( Number ), at = k => [ B.p.a[ k * 3 ], B.p.a[ k * 3 + 2 ] ], [ a, b ] = [ at( i ), at( j ) ]; assert.ok( B.p.a[ i * 3 + 1 ] === 9 || [ [ 0, 14 ], [ 0, 26 ], [ 1, - 10 ], [ 1, - 22 ] ].some( ( [ c, w ] ) => Math.abs( a[ c ] - w ) < 1e-6 && Math.abs( b[ c ] - w ) < 1e-6 ), 'an edge inside has a triangle on both sides' ); }
	assert.ok( /capUnder\( B\[ k \]/.test( fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' ) ), 'roads.js runs it over the laid surfaces' );

}
// 10. The harbour basins are sea (20 Dec 2026: 150 ha of Kopli, Paljassaare, Noblessner and the bay off Vääna were lawn; scripts/sea/basins.py). Node = the pixel of h_*.bin
{

	const SH = JSON.parse( fs.readFileSync( path.join( ROOT, 'public', 'sea-shallows.json' ), 'utf8' ) ), T = 400;
	const sea = ( x, z ) => { const e = Math.round( ( x + 542000 - 526000 + 2.5 ) / 5 ), n = Math.round( ( 6589000 - z - 6570000 + 2.5 ) / 5 ), l = SH[ Math.floor( e / T ) + '_' + Math.floor( n / T ) ] || [], k = ( n % T ) * ( T + 1 ) + e % T; for ( let i = 0; i < l.length; i += 2 ) if ( k >= l[ i ] && k < l[ i ] + l[ i + 1 ] ) return true; return false; };
	for ( const [ x, z ] of [ [ - 4692, - 2278 ], [ - 4815, - 2487 ], [ - 562, - 1982 ], [ - 122, - 2242 ], [ - 1058, - 2232 ], [ - 2048, - 2268 ], [ - 1718, - 2488 ], [ - 4222, - 1892 ], [ 2, - 1832 ], [ - 7712, - 1608 ], [ - 15498, - 3472 ] ] ) assert.ok( sea( x, z ), `the basin at ${ x }, ${ z } is sea` );
	for ( const [ x, z ] of [ [ - 560, - 1700 ], [ - 4300, - 2350 ], [ 298, - 67 ] ] ) assert.ok( ! sea( x, z ), `${ x }, ${ z } is land` );

}
// 11. Hand and lidar rows of way heights run on evenly: one point 0.35 m+ off both its neighbours within 12 m is a point a run forgot (20 Dec 2026: the eased rim of a
// second run undid the first in single points). 48 real or old ones stand; the two streets whose own height was 0.5..3 m off the ground stay on it
{

	const W = JSON.parse( fs.readFileSync( path.join( ROOT, 'src', 'way-levels.json' ), 'utf8' ) ).ways; let kinks = 0;
	for ( const P of Object.values( W ) ) for ( let i = 1; i + 1 < P.length; i ++ ) {

		const [ a, b, c ] = [ P[ i - 1 ], P[ i ], P[ i + 1 ] ], u = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), v = Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] );
		if ( u <= 12 && v <= 12 && u + v > 1 && Math.abs( b[ 2 ] - ( a[ 2 ] * v + c[ 2 ] * u ) / ( u + v ) ) > 0.35 ) kinks ++;

	}
	assert.ok( kinks <= 48, `way-levels.json: ${ kinks } kinks, 48 stood` );
	const at = ( id, x, z ) => W[ id ].reduce( ( m, p ) => Math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < Math.hypot( m[ 0 ] - x, m[ 1 ] - z ) ? p : m )[ 2 ];
	assert.ok( Math.abs( at( 18726, 5505, - 337 ) - 36.2 ) < 0.2, 'the car park lane at 5505, -337 lies on its ground' );
	assert.ok( Math.abs( at( 10922, 8247.8, - 2006.3 ) - 35.6 ) < 0.15, 'no hump at 8248, -2006' );

}
// 12. The 5 m ground mesh stays under a street all the way to its kerb, on a slope too, and no node goes down more than it takes (20 Dec 2026: a lawn that ate the kerb in
// waves at 4096,-1503; -4421,5371; 6131,-498; src/ground-dip.js)
{

	const { groundDip } = await import( '../../src/ground-dip.js' );
	const N = 50, M = 11, y0 = 20;
	// a level street 6 m wide, askew to the mesh, on ground that climbs across it: 1 : 4, and a 1 : 2 bank
	for ( const [ g, high ] of [ [ 0.25, 2.1 ], [ 0.5, 4.4 ] ] ) {

		const V = new Float32Array( N * N ).fill( NaN ), side = ( x, y ) => ( x - 22 ) * 0.96 + ( y - 25 ) * 0.28, H = ( a, b ) => y0 - 0.1 + Math.max( - 2, side( a * 5, b * 5 ) ) * g;
		for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) if ( Math.abs( side( i + 0.5, j + 0.5 ) ) < 3 ) V[ j * N + i ] = y0;
		const dip = run( groundDip( { N, V, G5: H } ) );
		const at = ( x, y ) => { const a = Math.floor( x / 5 ), b = Math.floor( y / 5 ), u = x / 5 - a, v = y / 5 - b, G = ( p, q ) => H( p, q ) - ( dip ? dip[ q * M + p ] : 0 ); return u > v ? G( a, b ) * ( 1 - u ) + G( a + 1, b ) * ( u - v ) + G( a + 1, b + 1 ) * v : G( a, b ) * ( 1 - v ) + G( a, b + 1 ) * ( v - u ) + G( a + 1, b + 1 ) * u; };
		let worst = - 9; for ( let y = 1; y < N - 1; y += 0.5 ) for ( let x = 1; x < N - 1; x += 0.5 ) if ( Math.abs( side( x, y ) ) < 2.6 ) worst = Math.max( worst, at( x, y ) - y0 );
		assert.ok( worst < 0.1, `slope ${ g }: the ground stands ${ worst.toFixed( 2 ) } m over the street's level, the asphalt 0.07` );
		assert.ok( dip && Math.max( ...dip ) <= high, `the bank beside it goes down no more than it takes: ${ Math.max( ...dip ).toFixed( 2 ) } m` );
		for ( let b = 0; b < M; b ++ ) for ( let a = 0; a < M; a ++ ) if ( side( a * 5, b * 5 ) > 10 || side( a * 5, b * 5 ) < - 5 ) assert.equal( dip[ b * M + a ], 0, 'nodes away from it stay' );

	}
	const R = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.ok( /groundDip\( \{/.test( R ) && /n\.dip\[ \( j - dy \* 50 \) \* 51/.test( R ), 'roads.js runs it, and a node on a chunk seam takes what either side asks' );

}
// 13. Everything the car can stand on between a bridge's drawn surfaces is drawn, and a sheet on a sloping deck slopes with it (20 Dec 2026: pale squares and rows of dark
// teeth along the tram bed of the Pärnu mnt viaduct, an open slit at its south end; src/deck-gaps.js)
{

	const { deckGaps, deckLevel } = await import( '../../src/deck-gaps.js' ), { groundGaps } = await import( '../../src/ground-gaps.js' );
	const N = 40, V = new Float32Array( N * N ).fill( NaN ), y = v => 20 + v * 0.05;
	for ( let j = 0; j < 30; j ++ ) for ( let i = 5; i < 30; i ++ ) V[ j * N + i ] = y( j + 0.5 ); // the slab, climbing 5 % north, ends at 30 m north; the street goes on there
	const drawn = ( u, v ) => v >= 62 ? u >= 10 && u < 60 : v < 58 && ( u >= 12 && u < 30 || u >= 33 && u < 58 ); // a carriageway and a tram bed 1.5 m apart, the parapet's strip outside them
	const R = deckGaps( N, ( i, j ) => V[ j * N + i ], drawn ), on = new Set(); for ( const [ a, v, b ] of R ) for ( let u = a; u < b; u ++ ) on.add( v * 80 + u );
	for ( let v = 0; v < 58; v ++ ) for ( let u = 30; u < 33; u ++ ) assert.ok( on.has( v * 80 + u ), 'the strip between carriageway and tram bed is closed' );
	for ( let u = 14; u < 56; u ++ ) assert.ok( on.has( 58 * 80 + u ) && on.has( 59 * 80 + u ), 'and the slit between the deck\'s end and the street' );
	assert.ok( ! on.has( 20 * 80 + 10 ) && ! on.has( 20 * 80 + 59 ), 'the parapet\'s strip is not' );
	for ( const [ u, v ] of [ [ 12, 10 ], [ 12.5, 11 ], [ 20, 25.05 ] ] ) assert.ok( Math.abs( deckLevel( V, N, u, v, y( Math.floor( v ) + 0.5 ) ) - y( v ) ) < 1e-4, 'a corner lies on the slope' );
	// a pocket that is not walled between two walled stretches (52,2157) is closed like them
	const n = 50, corr = new Uint8Array( n * n ).fill( 1 ); for ( let j = 20; j < 26; j ++ ) for ( let i = 22; i < 26; i ++ ) corr[ j * n + i ] = 0;
	const G = run( groundGaps( { N: n, ox: 0, oz: 0, corr, G5: () => 18, top: u => u >= 40 && u < 56 ? NaN : 20, out: () => false } ) ).filter( q => q.f === 2 );
	assert.equal( G.reduce( ( s, q ) => s + ( q[ 2 ] - q[ 0 ] ) * ( q[ 3 ] - q[ 1 ] ), 0 ), 8 * n, 'the whole opening is closed' );

}
// 14. The drawn ground's asphalt edge is straight, also where a class was changed in the client (20 Dec 2026, mark mxvkiz0t: half metre teeth along every big road out of
// town, the shoulder's paving turned into asphalt without the cells' shares; src/class-cells.js)
{

	const { cellCover, moveShare, coverCell, areaCover, straighten } = await import( '../../src/class-cells.js' );
	const S = 120, f = 0.5, dist = ( a, b ) => ( a - 60 ) * 0.28 + ( b - 60 ) * 0.96; // in cells, beyond the edge
	const make = () => { const arr = new Uint8Array( S * S ); arr.size = S; arr.rgba = new Uint8Array( S * S * 4 ).fill( 255 ); return arr; };
	// as the shader scores it: the share of asphalt against the best other class; the edge's offset from the true line in each column
	const bow = arr => { const P = arr.rgba, sh = ( a, b ) => { const o = ( b * S + a ) * 4, s = P[ o ] === P[ o + 1 ] ? 1 : P[ o + 2 ] / 255; return P[ o ] === 6 ? s : P[ o + 1 ] === 6 ? 1 - s : 0; }; let lo = 9, hi = - 9;
		for ( let a = 20; a < 100; a += 0.25 ) for ( let b = 30; b < 90; b += 0.02 ) { const at = v => { const i = Math.floor( a ), j = Math.floor( v ), u = a - i, w = v - j; return ( sh( i, j ) * ( 1 - u ) + sh( i + 1, j ) * u ) * ( 1 - w ) + ( sh( i, j + 1 ) * ( 1 - u ) + sh( i + 1, j + 1 ) * u ) * w; }; if ( at( b ) >= 0.5 && at( b + 0.02 ) < 0.5 ) { const d = dist( a, b ) * f; lo = Math.min( lo, d ); hi = Math.max( hi, d ); } } return hi - lo; };
	const A = make(), B = make(), C = make();
	for ( let b = 0; b < S; b ++ ) for ( let a = 0; a < S; a ++ ) {

		const q = b * S + a, k = areaCover( ( x, z ) => dist( x / f, z / f ) < 0, a * f, b * f, f );
		for ( const [ arr, c ] of [ [ A, 7 ], [ B, 7 ], [ C, 0 ] ] ) { arr[ q ] = arr.rgba[ q * 4 ] = arr.rgba[ q * 4 + 1 ] = 1; coverCell( arr, q, c, k ); }
		if ( A[ q ] === 7 ) A.rgba[ q * 4 ] = 6; // the old way: only the cell's main class
		moveShare( B, q, 7, 6, 1 ); coverCell( C, q, 6, cellCover( dist( a, b ) * f, f ) );

	}
	assert.ok( bow( A ) > 0.2, `the old way has teeth (${ bow( A ).toFixed( 3 ) } m)` );
	for ( const arr of [ B, C ] ) { assert.ok( straighten( arr ) > 100 ); assert.ok( bow( arr ) < 0.05, `an asphalt edge bows ${ bow( arr ).toFixed( 3 ) } m` ); }
	const R = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.ok( /moveShare\( arr, q, 7, 6, k \)/.test( R ) && /straightenSteps\( arr \)/.test( R ), 'roads.js uses them' );

}
// 15. A viewpoint's light pillar stands where a car can stop: at a car way, or at one of the places looked at by hand (20 Dec 2026, mark mxvkn6lh: cliff edge, forest, over the river)
{

	const V = JSON.parse( fs.readFileSync( path.join( ROOT, 'src', 'poi-data.json' ), 'utf8' ) ).views, dir = path.join( ROOT, 'public', 'city' );
	const OPEN = new Set( [ 'Vääna-Jõesuu sild', /* on the footway to the bridge: a car drives there over the open ground (20 Dec 2026) */ 'Raekoja plats', 'Noblessner', 'Tabasalu kardirada', 'Meriküla', 'Maarjamäe', 'Muuga sadam', 'Väike-Õismäe', 'Vabaduse väljak', 'Keila-Joa juga' ] ), D = V.map( () => 1e9 ); // squares, quays, yards
	for ( const f of fs.readdirSync( dir ).filter( f => /^pk_o_.*\.txt$/.test( f ) ) ) for ( const line of fs.readFileSync( path.join( dir, f ), 'utf8' ).split( '\n' ) ) {

		const t = line.indexOf( '\t' ); if ( t < 0 ) continue;
		const [ a, b ] = line.slice( 0, t ).split( '_' ).map( Number ), cx = a * 250 - 501375, cz = 595875 - b * 250, near = V.map( ( v, i ) => i ).filter( i => Math.abs( V[ i ][ 1 ] - cx ) < 160 && Math.abs( V[ i ][ 2 ] - cz ) < 160 );
		if ( ! near.length ) continue;
		for ( const w of JSON.parse( line.slice( t + 1 ) || '{}' ).w || [] ) if ( w[ 0 ] <= 3 ) for ( let k = 0, F = w[ 7 ]; k + 3 < F.length; k += 2 ) for ( const i of near ) {

			const [ , x, z ] = V[ i ], dx = F[ k + 2 ] - F[ k ], dz = F[ k + 3 ] - F[ k + 1 ], u = Math.max( 0, Math.min( 1, ( ( x - F[ k ] ) * dx + ( z - F[ k + 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) );
			D[ i ] = Math.min( D[ i ], Math.hypot( F[ k ] + dx * u - x, F[ k + 1 ] + dz * u - z ) - w[ 1 ] / 2 );

		}

	}
	V.forEach( ( v, i ) => assert.ok( OPEN.has( v[ 0 ] ) || D[ i ] < 5, `viewpoint ${ v[ 0 ] }: ${ D[ i ].toFixed( 0 ) } m from any car way` ) );

}
// 16. The strip between two carriageways over a road tunnel is closed (no ground is drawn there), the roof past the road's edge is left alone (20 Dec 2026: 1 m of open strip in the
// ring road's lanes at -10181,14035; src/ground-gaps.js `bare`)
{

	const { groundGaps } = await import( '../../src/ground-gaps.js' ), N = 50;
	const tun = ( i, j ) => j >= 15 && j < 35, go = ( level, lo ) => run( groundGaps( { N, ox: 0, oz: 0, corr: new Uint8Array( N * N ), G5: () => 20, bare: tun, top: ( u, v ) => u >= 20 && u < 40 || u >= 42 && u < 70 ? level : NaN, out: ( i, j, y ) => tun( i, j ) && ! ( y > lo + 4 ) } ) ).filter( q => q.f === 2 );
	const G = go( 20, 14 );
	assert.equal( G.reduce( ( s, q ) => s + ( q[ 2 ] - q[ 0 ] ) * ( q[ 3 ] - q[ 1 ] ), 0 ), 20, 'the 1 m strip over the 20 m of tunnel, and nothing else' );
	assert.ok( G.every( q => q[ 0 ] >= 20 && q[ 2 ] <= 21 && Math.abs( q[ 4 ] - 20 ) < 0.03 ), 'at the lanes\' level' );
	assert.equal( go( 20, 18 ).length, 0, 'the tunnel\'s own floor and mouth stay' );

}
// 17. A main street does not jump up or down over one or two of its vertices: the map read a pipe bridge or a crown over it as the road (10437,-1270: 1.5 m), or two corrected runs left the
// stretch between them at the map's old height (20 Dec 2026). Over 12 % with a bend of 12 %+ beside it, 0.7 m+, streets of kinds 1 and 2 with the rows of way-levels.json
{

	const LV = JSON.parse( fs.readFileSync( path.join( ROOT, 'src', 'way-levels.json' ), 'utf8' ) ), W = LV.ways, dir = path.join( ROOT, 'public', 'city' ), bad = new Set(), bend = new Set(), side = new Map(), knot = new Map(); let used = new Set();
	// (the west's profiles have no way id: roads.js `westLevel` finds them by place and the map's own height, and so does this)
	const WB = LV.west.map( P => [ P, Math.min( ...P.map( q => q[ 0 ] ) ) - 1, Math.max( ...P.map( q => q[ 0 ] ) ) + 1, Math.min( ...P.map( q => q[ 1 ] ) ) - 1, Math.max( ...P.map( q => q[ 1 ] ) ) + 1 ] );
	const west = ( x, z, y ) => { for ( const [ P, a, b, c, e ] of WB ) if ( x > a && x < b && z > c && z < e ) for ( let i = 0; i + 1 < P.length; i ++ ) { const p = P[ i ], q = P[ i + 1 ], dx = q[ 0 ] - p[ 0 ], dz = q[ 1 ] - p[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - p[ 0 ] ) * dx + ( z - p[ 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ), v = p[ 2 ] + ( q[ 2 ] - p[ 2 ] ) * t; if ( Math.hypot( p[ 0 ] + dx * t - x, p[ 1 ] + dz * t - z ) < 0.5 && Math.abs( v + p[ 3 ] + ( q[ 3 ] - p[ 3 ] ) * t - y ) < 0.25 ) { used.add( P ); return v; } } return y; };
	const lev = ( P, x, z, y ) => { let b = 0.8; for ( let i = 0; i + 1 < P.length; i ++ ) { const a = P[ i ], c = P[ i + 1 ], dx = c[ 0 ] - a[ 0 ], dz = c[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ), e = Math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z ); if ( e < b ) { b = e; y = a[ 2 ] + ( c[ 2 ] - a[ 2 ] ) * t; } } return y; };
	for ( const f of fs.readdirSync( dir ).filter( f => /^pk_o_.*\.txt$/.test( f ) ) ) for ( const line of fs.readFileSync( path.join( dir, f ), 'utf8' ).split( '\n' ) ) {

		const t = line.indexOf( '\t' ); if ( t < 0 ) continue;
		const d = JSON.parse( line.slice( t + 1 ) || '{}' ), [ a, b ] = line.slice( 0, t ).split( '_' ).map( Number );
		wayIds( d, 40500 + a * N, 5993000 + b * N );
		for ( const w of d.w || [] ) {

			if ( w[ 0 ] === 3 && w[ 12 ] >= WEST_ID && Array.isArray( w[ 9 ] ) ) w[ 9 ].forEach( ( y, k ) => west( w[ 7 ][ 2 * k ], w[ 7 ][ 2 * k + 1 ], y ) );
			if ( w[ 0 ] <= 3 && ! w[ 4 ] && ! w[ 10 ] && Array.isArray( w[ 9 ] ) ) w[ 9 ].forEach( ( y0, k ) => { const x = w[ 7 ][ 2 * k ], z = w[ 7 ][ 2 * k + 1 ], key = Math.round( x * 2 ) + '_' + Math.round( z * 2 ), P = W[ w[ 12 ] ]; knot.has( key ) || knot.set( key, [] ); knot.get( key ).push( [ x, z, y0, P ? lev( P, x, z, y0 ) : w[ 12 ] >= WEST_ID ? west( x, z, y0 ) : y0, w[ 12 ] ] ); } );
			if ( w[ 0 ] > 2 || w[ 4 ] || w[ 10 ] || ! w[ 9 ] ) continue;
			const F = w[ 7 ], P = W[ w[ 12 ] ], Y = P ? w[ 9 ].map( ( y, k ) => lev( P, F[ 2 * k ], F[ 2 * k + 1 ], y ) ) : w[ 12 ] >= WEST_ID ? w[ 9 ].map( ( y, k ) => west( F[ 2 * k ], F[ 2 * k + 1 ], y ) ) : w[ 9 ], L = k => Math.hypot( F[ 2 * k ] - F[ 2 * k - 2 ], F[ 2 * k + 1 ] - F[ 2 * k - 1 ] ), g = k => ( Y[ k ] - Y[ k - 1 ] ) / Math.max( 1, L( k ) );
			Y.forEach( ( y, k ) => { const key = Math.floor( F[ 2 * k ] / 10 ) + '_' + Math.floor( F[ 2 * k + 1 ] / 10 ); side.has( key ) || side.set( key, [] ); side.get( key ).push( [ F[ 2 * k ], F[ 2 * k + 1 ], y, w[ 12 ] ] ); } );
			for ( let k = 1; k < Y.length; k ++ ) if ( L( k ) > 3 && Math.abs( Y[ k ] - Y[ k - 1 ] ) > 0.7 && Math.abs( g( k ) ) > 0.12 && ( k > 1 && Math.abs( g( k ) - g( k - 1 ) ) > 0.12 || k + 1 < Y.length && Math.abs( g( k ) - g( k + 1 ) ) > 0.12 ) ) bad.add( w[ 12 ] + '@' + Math.round( F[ 2 * k ] ) + ',' + Math.round( F[ 2 * k + 1 ] ) );
			// 18. nor does it bend by more than 1 m over 15 m each way (20 Dec 2026: crowns, hedges and old banks read into 266 places of the kind-1 and 2 streets; bare-ways.py NEAR)
			const S = [ 0 ]; for ( let k = 1; k < Y.length; k ++ ) S.push( S[ k - 1 ] + L( k ) );
			const at = s => { let k = 1; while ( k < S.length - 1 && S[ k ] < s ) k ++; return Y[ k - 1 ] + ( Y[ k ] - Y[ k - 1 ] ) * ( s - S[ k - 1 ] ) / ( S[ k ] - S[ k - 1 ] || 1 ); };
			for ( let s = 15; s < S[ S.length - 1 ] - 15; s += 5 ) if ( Math.abs( at( s - 15 ) + at( s + 15 ) - 2 * at( s ) ) > 1 ) { let k = 1; while ( S[ k ] < s ) k ++; bend.add( w[ 12 ] + '@' + Math.round( F[ 2 * k ] / 50 ) * 50 + ',' + Math.round( F[ 2 * k + 1 ] / 50 ) * 50 ); }

		}

	}
	assert.ok( bad.size <= 1, `main streets with a jump in their own height: ${ [ ...bad ].join( ' ' ) } (one real bank stands, 9478,-4468)` );
	console.log( `main streets: ${ bend.size } places bend over 1 m in 15 m, ${ LV.west.length - used.size } of the west's ${ LV.west.length } profiles find no way` );
	if ( process.env.LIST ) console.log( 'bends', [ ...bend ].join( ' ' ) );
	// (92 until side-ways.py laid some real banks on their ground, 20 Dec 2026: 1256@7370,-2155; 3250@706,-1208; 4266@-5174,7045; 5802@5241,-6724; 10368@8092,-11773; 5670@9415,-6613: kinks.py, which knows the ground, lists none of them)
	assert.ok( bend.size <= 100, 'streets with a hump or dip of their own: ' + [ ...bend ].join( ' ' ) );
	// 19. a ramp leaves a big road level with it: two main ways side by side (centres 3..9 m apart) stand no more than 0.6 m apart in height (20 Dec 2026: the loops by Saku sank straight from the fork, 3 m under
	// the ring road 8 m away, with concrete walls between; a bus stop lane 1.6 m under Narva mnt). What is left is real: ramps between walls (Haabersti, Ülemiste, T1), ways over and under each other
	const apart = new Set();
	for ( const [ key, A ] of side ) { const [ i, j ] = key.split( '_' ).map( Number ); for ( let a = - 1; a <= 1; a ++ ) for ( let b = - 1; b <= 1; b ++ ) for ( const q of side.get( ( i + a ) + '_' + ( j + b ) ) || [] ) for ( const p of A ) if ( p[ 3 ] < q[ 3 ] && Math.abs( p[ 2 ] - q[ 2 ] ) > 0.6 ) { const d = Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ); if ( d > 3 && d < 9 ) apart.add( Math.round( p[ 0 ] / 50 ) * 50 + ',' + Math.round( p[ 1 ] / 50 ) * 50 ); } }
	console.log( `main ways side by side over 0.6 m apart in height: ${ apart.size } places` + ( process.env.LIST ? ' ' + [ ...apart ].join( ' ' ) : '' ) );
	// (1256@7370,-2155, 10363@8012,-11836 and 65 / 38172@-9057,13512 are real banks on the bare ground: 122 -> 124)
	assert.ok( apart.size <= 124, 'main ways side by side at two heights: a ramp that sinks from its fork? LIST=1 names the places (133 before 20 Dec 2026)' );
	// 21. streets and lanes beside a big road that the map had 0.45..2.3 m off the level ground between the two (scripts/levels/side-ways.py, 20 Dec 2026, evening): their rows stay on the bare ground. [ way, x, z, height ]
	for ( const [ id, x, z, y ] of [ [ 21164, 4940.46, -2944.67, 4.61 ], [ 4518, 1216.58, -367.24, 1.84 ], [ 23296, -5216.87, 8270.87, 40.39 ], [ 18238, 11141.07, 2032.37, 32.08 ], [ 40952, -1968.5, 4563.63, 29.98 ], [ 39495, -3163.23, 363.46, 3.29 ], [ 8084, 14755.9, -1847.14, 35.29 ], [ 13325, -11564.74, 2536.56, 29.64 ], [ 38172, -9040.05, 13497.25, 38.27 ], [ 24067, 17279.97, -6916.29, 18.6 ] ] ) assert.ok( W[ id ] && Math.abs( lev( W[ id ], x, z, 1e3 ) - y ) < 0.15, `way ${ id } at ${ x }, ${ z } left the ground beside the street (${ y } m)` );
	// 24. streets that share a node on the map still meet there with the rows of way-levels.json: 33 nodes had one street brought to its real height and the other left at the map's, up to 1.1 m apart
	// (20 Dec 2026, night; -120,739; -5538,2164; the step at -10000,12979 on the old map's west edge). After new rows run scripts/levels/nodes.py fix. T1's tunnel is two levels on purpose
	const loose = []; for ( const A of knot.values() ) for ( const p of A ) for ( const q of A ) if ( p[ 4 ] < q[ 4 ] && Math.abs( p[ 2 ] - q[ 2 ] ) < 0.05 && Math.abs( p[ 3 ] - q[ 3 ] ) > 0.11 && Math.hypot( p[ 0 ] - 2938, p[ 1 ] - 1320 ) > 45 ) loose.push( `${ p[ 4 ] } / ${ q[ 4 ] } at ${ p[ 0 ] },${ p[ 1 ] }: ${ p[ 3 ].toFixed( 2 ) } / ${ q[ 3 ].toFixed( 2 ) }` );
	assert.deepEqual( loose, [], 'streets that share a node at two heights: python3 scripts/levels/nodes.py fix' );
	assert.ok( used.size === LV.west.length, 'a west profile in way-levels.json lies on no way: after a new west build run bare-ways.py again' );

}
// 20. A street past a chunk's seam shapes the ground on this side as it would without the seam (20 Dec 2026: a 1.2 m upright face 75 m long at the asphalt's edge, -13750,21445; src/rim-seeds.js)
{

	const { rimSeeds, clearOf } = await import( '../../src/rim-seeds.js' ), N = 50, piece = [ - 2, - 60, 11, - 2, 20, 11, 1.75 ]; // a street 2 m west of the chunk, 1 m over level ground at 10
	const S = rimSeeds( { N, ox: 0, oz: 0, pieces: [ piece ], base: () => 10 } ), at = k => { for ( let q = 0; q < S.length; q += 3 ) if ( S[ q ] === k ) return [ S[ q + 1 ], S[ q + 2 ] ]; };
	for ( let j = 0; j < N; j ++ ) assert.deepEqual( at( j * N ), [ 0.75, 1 ], 'every cell on the seam knows the street 0.75 m away' );
	// in a chunk with a wall the seam keeps it too, except beside the wall and the cells it holds (20 Dec 2026, night: such a chunk took nothing at all, faces of up to 1.25 m, 134,250; 13750,-1944)
	const C = clearOf( S, { N, ox: 0, oz: 0, walls: [ 5, - 4, 0, 5, 0, 0, 0, 0 ], held: k => k === 30 * N } ), has = j => { for ( let q = 0; q < C.length; q += 3 ) if ( C[ q ] === j * N ) return true; return false; };
	assert.ok( ! has( 2 ) && ! has( 14 ) && has( 20 ) && ! has( 30 ) && ! has( 26 ) && has( 40 ), 'clear of the wall and of the cells held' );
	assert.deepEqual( rimSeeds( { N, ox: 0, oz: 0, pieces: [ [ 10, - 10, 11, 10, - 40, 11, 1.75 ], [ - 30, - 60, 11, - 30, 20, 11, 1.75 ] ], base: () => 10 } ), [], 'a street inside is on the raster, one 28 m away does not reach' );

}
// 22. A port's flat quays are one level on both sides of a chunk's seam and flat to their edge (20 Dec 2026: the neighbours' street pieces kept the map's heights, the quays sank to 1.5 m at the water: 38 jumps
// on the D-terminal's queue lanes alone, 8 round 1250,-1125; src/quay-level.js, scripts/harbour/quay-lidar.py)
{

	const { quayLevel, onClimb } = await import( '../../src/quay-level.js' ), base = () => 2.5, flat = x => x < 100;
	const g = ( ax, ay, bx, by, level = 0 ) => [ ax, 0, ay, bx, 0, by, 2.25, level, 3, 0 ];
	const d = { g: [ ...g( 0, 1.8, 50, 1.9 ), ...g( 90, 1.8, 130, 1.9 ), ...g( 60, 3.4, 80, 3.4, 1 ), ...g( 50, 1.9, 60, 3.4 ) ], gi: [ 1, 2, 3, 4 ], w: [], jc: [ 60, 0, 2, 2.5, 0 ] };
	quayLevel( d, flat, base );
	assert.deepEqual( [ d.g[ 2 ], d.g[ 5 ] ], [ 2.5, 2.5 ], 'a neighbour\'s street on the quay lies on it' );
	assert.deepEqual( [ d.g[ 12 ], d.g[ 15 ] ], [ 2.5, 1.9 ], 'past the quays it keeps the map\'s height' );
	assert.deepEqual( [ d.g[ 22 ], d.g[ 25 ] ], [ 3.4, 3.4 ], 'the linkspan stays' );
	assert.ok( Math.abs( d.g[ 35 ] - 3.4 ) < 1e-6 && Math.abs( d.g[ 32 ] - 2.8 ) < 1e-6 && d.jc[ 3 ] === 3.4, 'the street to its hinge climbs' );
	assert.ok( Math.abs( onClimb( d.climb, 55, 1, 2.5 ) - 3.1 ) < 1e-6 && onClimb( d.climb, 55, 5, 2.5 ) === 2.5, 'and takes the quay up over its own width' );
	const H = JSON.parse( fs.readFileSync( path.join( ROOT, 'public', 'harbour.json' ), 'utf8' ) ).nodes, T = JSON.parse( fs.readFileSync( path.join( ROOT, 'public', 'city', 'manifest.json' ), 'utf8' ) ).terrain, M = new Map();
	for ( const [ k, l ] of Object.entries( H ) ) { const [ tx, ty ] = k.split( '_' ).map( Number ); for ( let i = 0; i < l.length; i += 3 ) M.set( ( T.e0 + tx * 2000 + l[ i ] % 401 * 5 - 542000 ) + '_' + ( 6589000 - ( T.n0 + ty * 2000 + Math.floor( l[ i ] / 401 ) * 5 ) ), l[ i + 2 ] / 10 ); }
	// nodes at the water's edge, the level the 1 m lidar has there
	for ( const [ x, z, y ] of [ [ 1510, -1205, 2.5 ], [ 1500, -1200, 2.5 ], [ 1310, -1340, 2.5 ], [ 1300, -1385, 2.5 ], [ 1265, -965, 3.3 ] ] ) assert.ok( Math.abs( M.get( x + '_' + z ) - y ) < 0.25, `the quay at ${ x },${ z } stands at ${ M.get( x + '_' + z ) }, not ${ y } (scripts/harbour/quay-lidar.py after build-harbour.py)` );

}
// 23. The wheel follows the drawn street: no 0.5 m treads on a hill, a kerb stays a step, and the street's own 1 m raster does not hold the car over the asphalt (20 Dec 2026: 18 -> 7 jumps in 18 squares, src/wheel-level.js)
{

	const { treadAt, carried, gentle } = await import( '../../src/wheel-level.js' ), G = 12, grid = f => Float32Array.from( { length: G * G }, ( _, k ) => f( k % G + 0.5, Math.floor( k / G ) + 0.5 ) );
	for ( const [ a, b ] of [ [ 0.075, 0 ], [ 0, - 0.06 ], [ 0.05, 0.05 ] ] ) { const T = grid( ( x, y ) => 20 + a * x + b * y ); for ( let t = 1; t < 11; t += 0.13 ) assert.ok( Math.abs( treadAt( T, G, t, 5.3 ) - 20 - a * t - b * 5.3 ) < 1e-4, 'an even slope is even under the wheel' ); }
	const K = grid( x => x < 6 ? 20 : 20.12 ); assert.ok( Math.abs( treadAt( K, G, 5.95, 5 ) - 20 ) < 1e-5 && Math.abs( treadAt( K, G, 6.05, 5 ) - 20.12 ) < 1e-5, 'a kerb is a step, not a ramp, and nothing runs past it' );
	const E = grid( x => x < 6 ? 20 + 0.08 * x : NaN ); assert.ok( Math.abs( treadAt( E, G, 6.3, 5.5 ) - 20 - 0.08 * 6.3 ) < 1e-4 && treadAt( E, G, 7.6, 5.5 ) !== treadAt( E, G, 7.6, 5.5 ), 'the edge keeps the slope for a quarter of a metre, then nothing' );
	// a raised pavement's kerb by an edge is no slope to run on past the edge (21 Dec 2026: 0.16..0.2 m on the lane at 9998,-4298; 5170,-9499; -21176,-250)
	for ( const t of [ 6.1, 6.24 ] ) { const P = grid( x => x < 5 ? 20 : x < 6 ? 20.08 : NaN ); assert.ok( Math.abs( treadAt( P, G, t, 5.5 ) - 20.08 ) < 1e-5, 'a kerb beside an edge is not run on past the edge' );
		const Q = grid( ( x, y ) => y < 5 ? 20 : y < 6 ? 20.08 : NaN ); assert.ok( Math.abs( treadAt( Q, G, 5.5, t ) - 20.08 ) < 1e-5, 'nor along the other axis' ); }
	assert.equal( gentle( 0.2, 0.3 ), 0 ); assert.equal( carried( 10, 10.09 ), 10 ); assert.ok( Math.abs( carried( 10, 10.3 ) - 10.18 ) < 1e-9 );
	const R = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' ); assert.ok( /treadAt\( T, G, gx, gy \)/.test( R ) && /carried\( p, v \+ 0\.065 \)/.test( R ), 'roads.js paveOne / driveY use them' );

}
// 25. The terrain stands at its true place: public/terrain-edges.bin holds, for every tile, the neighbours' heights along its east and north edge as the tiles are now (world.js `centre`,
// scripts/terrain/model.py). After a map build or scripts/city-add without model.py the file is stale and every seam of the 5 m terrain is off (18 Dec 2026: the whole terrain stood 2.5 m north-east,
// up to 1.7 m wrong on any bank; detector 3 of framework 2, 20 Dec 2026)
{

	const zlib = await import( 'node:zlib' ), C = path.join( ROOT, 'public', 'city' ), T = JSON.parse( fs.readFileSync( path.join( C, 'manifest.json' ), 'utf8' ) ).terrain;
	const W = fs.readFileSync( path.join( ROOT, 'src', 'world.js' ), 'utf8' );
	assert.ok( /if \( this\.edges \) \{ data = this\.centre\( key, data, false \); e\.smooth = this\.centre\( key, e\.smooth, true \); \}/.test( W ), 'world.js moves every tile to its true place as it loads' );
	if ( ! T.centred ) {

		const tx0 = T.tx0 || 0, ty0 = T.ty0 || 0, nx = T.nx || T.tiles, ny = T.ny || T.tiles, S = T.tile + 1, R = 2 * S + 1, SEA = - 6;
		const b = zlib.inflateSync( fs.readFileSync( path.join( ROOT, 'public', 'terrain-edges.bin' ) ) ), n = b.length / 2;
		assert.equal( n, nx * ny * 2 * R, 'terrain-edges.bin has one row of edges per tile of the manifest (python3 scripts/terrain/model.py)' );
		const X = new Int16Array( n ); for ( let i = 0, a = 0; i < n; i ++ ) { a = i % R ? a : 0; a += ( b[ i ] | b[ n + i ] << 8 ) << 16 >> 16; X[ i ] = a; }
		const SH = JSON.parse( fs.readFileSync( path.join( ROOT, 'public', 'sea-shallows.json' ), 'utf8' ) ), cache = new Map(); // (every tile; a row of tiles at a time is kept)
		const raw = ( p, tx, ty ) => { const k = p + tx + '_' + ty; if ( cache.has( k ) ) return cache.get( k ); const f = path.join( C, `${ p }_${ tx }_${ ty }.bin` ); let a = null;
			if ( fs.existsSync( f ) ) { const q = fs.readFileSync( f ); a = Float32Array.from( new Int16Array( q.buffer.slice( q.byteOffset, q.byteOffset + q.length ) ) ); if ( p === 's' ) for ( let i = 0; i < a.length; i ++ ) a[ i ] /= 2; const l = SH[ tx + '_' + ty ] || [];
				for ( let i = 0; i < l.length; i += 2 ) for ( let m = l[ i ]; m < l[ i ] + l[ i + 1 ]; m ++ ) a[ m ] = p === 'h' ? SEA : Math.min( a[ m ], SEA ); }
			if ( cache.size > 400 ) cache.delete( cache.keys().next().value ); cache.set( k, a ); return a; };
		let tiles = 0, bad = 0, first = '';
		for ( let ty = ty0; ty < ty0 + ny; ty ++ ) for ( let tx = tx0; tx < tx0 + nx; tx ++ ) {

			for ( const [ p, k, s ] of [ [ 'h', 1, 0 ], [ 's', 2, 1 ] ] ) {

				const a = raw( p, tx, ty ); if ( ! a ) continue;
				const e = raw( p, tx + 1, ty ), no = raw( p, tx, ty + 1 ), c = raw( p, tx + 1, ty + 1 ), o = ( ( ( ty - ty0 ) * nx + tx - tx0 ) * 2 + s ) * R;
				// model.py `_wide`: the tile padded by its own edge, then the neighbours' second column / row
				const col = j => j < S ? ( e ? e[ j * S + 1 ] : a[ j * S + S - 1 ] ) : ( c ? c[ S + 1 ] : no ? no[ S + S - 1 ] : e ? e[ ( S - 1 ) * S + 1 ] : a[ S * S - 1 ] );
				const row = i => i < S ? ( no ? no[ S + i ] : a[ ( S - 1 ) * S + i ] ) : col( S );
				tiles ++;
				for ( let j = 0; j < S; j += 8 ) if ( Math.abs( X[ o + j ] - Math.round( col( j ) * k ) ) > 1 ) { bad ++; first ||= `${ p }_${ tx }_${ ty } east ${ j }: ${ X[ o + j ] } / ${ Math.round( col( j ) * k ) }`; }
				for ( let i = 0; i < S; i += 8 ) if ( Math.abs( X[ o + R - 1 - i ] - Math.round( row( i ) * k ) ) > 1 ) { bad ++; first ||= `${ p }_${ tx }_${ ty } north ${ i }: ${ X[ o + R - 1 - i ] } / ${ Math.round( row( i ) * k ) }`; }

			}

		}
		assert.ok( tiles > 100, 'terrain tiles found' );
		assert.equal( bad, 0, `terrain-edges.bin is stale (${ bad } samples, first ${ first }): python3 scripts/terrain/model.py after a map build or city-add` );

	}

}
// 26. A car way the map drew through a solid house passes under it (21 Dec 2026: 50 arches into yards, roads under a wing, a car wash; the car drove into a wall. scripts/health/houses.py,
// scripts/passages/house-cuts.py -> src/house-passages.json, cut by world.js like extra.json's passages). Every box stands over a way, at the way's level, with headroom; and a low shed
// wholly under the headroom is just gone, no ceiling hung in the air over it (the first version's floating slab at -702,3881).
{

	const { passageCaps } = await import( '../../src/passages.js' );
	const HP = JSON.parse( fs.readFileSync( path.join( ROOT, 'src', 'house-passages.json' ), 'utf8' ) );
	assert.ok( HP.length >= 50, `house passages: ${ HP.length }` );
	for ( const b of HP ) {

		assert.equal( b.length, 9, 'a house passage box has 9 numbers' );
		const [ , , ux, uz, a0, a1, c0, c1 ] = b;
		assert.ok( Math.abs( Math.hypot( ux, uz ) - 1 ) < 1e-3 && a1 - a0 >= 6 && a1 - a0 < 80 && c1 - c0 > 2 && c1 - c0 < 15, 'house passage box ' + b.join( ',' ) );

	}
	const box = [ 0, 0, 1, 0, - 1, 10, - 2, 2, 13.8 ];
	const piece = ( y0, y1 ) => ( { box, poly: [ [ 0, y0, - 2, 0, 0 ], [ 9, y0, - 2, 0, 0 ], [ 9, y1, 2, 0, 0 ], [ 0, y1, 2, 0, 0 ] ] } );
	assert.ok( passageCaps( [ piece( 10, 13.8 ) ], () => 'a' ).some( q => q.ceiling ), 'a house over the passage gets a ceiling' );
	assert.equal( passageCaps( [ piece( 10, 12 ) ], () => 'a' ).length, 0, 'a shed under the headroom gets no ceiling or walls' );
	console.log( `house passages: ${ HP.length } boxes` );

}
// 27. Two street surfaces laid level on one raster do not share a depth offset (21 Dec 2026, detector 4, scripts/health/flat.py: a sett street on an asphalt junction, a sett crossing
// over a lane, 2 600 m2 of cobble and asphalt within 3 mm in 14 squares fought in blotches from a hundred metres out). Those that are drawn alike on purpose (asphalt, parking) may.
{

	const src = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' ), off = {};
	for ( const m of src.matchAll( /^\s*(\w+): surfaceMat\( T\.\w+, ([-\d. ]+), ([-\d. ]+)/gm ) ) off[ m[ 1 ] ] = m[ 2 ].replace( / /g, '' ) + '|' + m[ 3 ].replace( / /g, '' );
	assert.ok( off.asphalt && off.cobble, 'roads.js surfaceMat offsets read: ' + JSON.stringify( off ) );
	assert.notEqual( off.cobble, off.asphalt, 'cobble and asphalt share a polygon offset: they fight where they lie level' );
	// and none of the others either (21 Dec 2026, 08:14 run: kerb and asphalt 6 600 m2, paving and the asphalt footway 3 900 m2, gravel and sand 470 m2 level with one offset)
	const w = src.match( /this\.mats\.walk = surfaceMat\( T\.\w+, ([-\d. ]+), ([-\d. ]+)/ ), k = src.match( /kerb: kerbMat\([^\n]*polygonOffsetFactor: ([-\d. ]+), polygonOffsetUnits: ([-\d. ]+)/ );
	assert.ok( w && k, 'walk and kerb offsets read' ); off.walk = w[ 1 ].replace( / /g, '' ) + '|' + w[ 2 ].replace( / /g, '' ); off.kerb = k[ 1 ].replace( / /g, '' ) + '|' + k[ 2 ].replace( / /g, '' );
	for ( const a of Object.keys( off ) ) for ( const b of Object.keys( off ) ) if ( a < b && ! ( a === 'asphalt' && b === 'parking' ) ) assert.notEqual( off[ a ], off[ b ], `${ a } and ${ b } share a polygon offset: they fight where they lie level` );
	console.log( 'street surface offsets: ' + JSON.stringify( off ) );

}
// 28. The base map's asphalt carriageway goes under a street of setts or gravel (21 Dec 2026, detector 4: the two crossed a cm over, a cm under and showed through
// each other, asphalt vs gravel 3 600 m2, vs setts 2 800 m2). ribbonMask( surfaced ) holds those streets alone; AreaGrid's sink lays every node inside them under the street,
// on the finest cells.
{

	const { ribbonMask } = await import( '../../src/ribbons.js' ), { AreaGrid } = await import( '../../src/area-grid.js' );
	const way = surf => [ 3, 4, 1, 0, 0, 0, surf, [ 10, 2, 40, 2 ], 0, [ 0, 0 ], 0, null, 1 ], cell = ( x, z ) => [ x, z ];
	const S = ribbonMask( [ way( 2 ) ], cell, 50, null, 0, false, true ), A = ribbonMask( [ way( 2 ) ], cell, 50 ), S0 = ribbonMask( [ way( 0 ) ], cell, 50, null, 0, false, true );
	assert.ok( S && S[ 2 * 100 * 2 + 40 ], 'a gravel street is in the surfaced mask' ); assert.equal( A, null, 'a gravel street is not in the asphalt mask' ); assert.equal( S0, null, 'an asphalt street is not in the surfaced mask' );
	const inS = ( x, z ) => x > 10 && x < 40 && Math.abs( z - 2 ) < 2;
	const G = new AreaGrid( () => 1, null, null, null, null, false, ( x, z ) => inS( x, z ) ? 0.94 : NaN ), c = G.at( 3, 0 );
	assert.equal( c.f, 8, 'a cell a gravel street crosses is cut finest' );
	for ( let j = 0; j <= 8; j ++ ) for ( let i = 0; i <= 8; i ++ ) { const x = 15 + i * 0.625, z = j * 0.625; assert.ok( inS( x, z ) ? c.y[ j * 9 + i ] <= 0.94 : c.y[ j * 9 + i ] === 1, `node ${ x }, ${ z }: ${ c.y[ j * 9 + i ] }` ); }
	console.log( 'base map asphalt under surfaced streets: ok' );

}
// 29. The map's paved areas go where the airport lays its own paving (21 Dec 2026, detector 4: the base map's car parks, yards and carriageway under the terminal's apron crossed
// the concrete a cm over, a cm under, 1 300 m2 of dark blotches at 3599,2149). main.js hands roads.js the airport's mask (`roads.over`); roads.js asks it in the area loop and in GRID4.
{

	const main = fs.readFileSync( path.join( ROOT, 'src', 'main.js' ), 'utf8' ), roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	// (24 Dec 2026: the hooks are src/place-rules.js `ROAD_RULES`, answered from data alone; main.js assigns them to roads.js)
	const rules = fs.readFileSync( path.join( ROOT, 'src', 'place-rules.js' ), 'utf8' );
	assert.match( rules, /^\tover: .*\[ airportOver, fuelOver, freedomOver, harjuOver, hillOver, \.\.\.KARTS\.map\( k => k\.over \) \]/m, 'place-rules.js gives roads.js the airport paving, the forecourts, Vabaduse väljak\'s cover, Harjumägi\'s moved ground, Nõmme mägi and the kart tracks (roads.over)' );
	assert.match( main, /Object\.assign\( roads, ROAD_RULES \)/, 'main.js wires place-rules.js into roads.js' );
	assert.match( ( fs.readFileSync( path.join( ROOT, 'src', 'kart-track.js' ), 'utf8' ) + fs.readFileSync( path.join( ROOT, 'src', 'kart-rules.js' ), 'utf8' ) ), /get over\(\)/, 'kart-track.js tells roads.js where its asphalt lies (the car park under Õismäe\'s track, -6544,3357)' );
	assert.ok( ( roads.match( /this\.over && this\.over\.near\(/g ) || [] ).length >= 2, 'roads.js asks roads.over in the area loop and for GRID4' );
	const D = JSON.parse( fs.readFileSync( path.join( ROOT, 'src', 'airport-data.json' ), 'utf8' ) );
	const inP = ( f, x, z ) => { let r = false; for ( let i = 0, j = f.length - 1; i < f.length; j = i ++ ) if ( ( f[ i ][ 1 ] > z ) !== ( f[ j ][ 1 ] > z ) && x < ( f[ j ][ 0 ] - f[ i ][ 0 ] ) * ( z - f[ i ][ 1 ] ) / ( f[ j ][ 1 ] - f[ i ][ 1 ] ) + f[ i ][ 0 ] ) r = ! r; return r; };
	for ( const [ x, z ] of [ [ 3599, 2149 ], [ 3467, 2142 ], [ 3672, 2238 ] ] ) assert.ok( D.apron.some( a => inP( a, x, z ) ), `the terminal apron covers ${ x }, ${ z }` );
	console.log( 'airport paving over the map: ok' );

}
// 30. A service way's asphalt goes under a base map paved yard, and a footway of paving across a car street goes under the street's asphalt (21 Dec 2026, detector 4:
// draped on different grids the two crossed a cm over, a cm under, 600 m2 of asphalt / paving blotches in 14 squares, 4674,-429 and -9944,14105). PAVE_SINK must be more than
// the 3 cm band the two crossed in.
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' ), m = roads.match( /^export const PAVE_SINK = ([0-9.]+);/m );
	assert.ok( m && + m[ 1 ] > 0.035 && + m[ 1 ] < 0.1, 'PAVE_SINK is 4..10 cm' );
	assert.match( roads, /stripLaid\( pts, hw, lift, step, near, yOn, fork = null, drop = null \)/, 'stripLaid takes drop( x, z )' );
	assert.match( roads, /top\.stripLaid\( pts, HW, 0\.07, 4, nearNode, laid, forkNear, sunk \)/, 'a street ribbon is laid with the paved yards it crosses (sunk)' );
	assert.match( roads, /q\.r >= 2 && q\.x0 < x1/, 'sunk looks at the base map paving and footways (RANK 3: types 1, 2, 6; RANK 2: type 5, test 38)' );
	assert.match( roads, /if \( xing \) \{ const P = b\.p\.a; for \( let k = m\.p;[^}]*PAVE_SINK/, 'a footway across a car street goes under its asphalt (xing)' );
	console.log( 'paving and asphalt that crossed: ok' );

}
// 31. A street's own footway band (OSM sidewalk tag) is not laid where the base map already draws the ground beside the street (21 Dec 2026, detector 4: the band's paving
// lay under the base map's asphalt footway on another grid and the two crossed, light paving in the walk in blotches; 12 squares paving / walk 770 -> 134 m2, 4584,-38; 3455,2027).
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /const based = A4 \? \( x, z, s, ux, uz \) => \{ for \( const e of \[ 0\.9, 2\.0 \] \)/, 'the band asks A4 at 0.9 and 2 m past the edge (based)' );
	assert.match( roads, /const keepP = \( x, z, s, ux, uz \) => keepK\( x, z, s, ux, uz \) && ! onStreet\( x, z, s, ux, uz \) && ! \( based && based\( x, z, s, ux, uz \) \);/, 'keepP leaves the band out where the base map draws (based)' );
	console.log( 'footway band under the base map: ok' );

}
// 32. A base map asphalt yard (type 0) goes under a paved yard, square or island like OSM parking does, but keeps its part within 1.5 m of a street (21 Dec 2026, detector 4:
// roads.parking / roads.paving crossed, 10 squares 625 -> 164 m2, 99,771; -811,906; without the street margin the paving's edge was a 0.16 m step on a service lane, 101.9,407.2).
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /const RANK = \{ 1: 3, 2: 3, 6: 3, 5: 2, 3: 1, 0: 1 \};/, 'RANK ranks the base map yards (0) with OSM parking (3)' );
	assert.match( roads, /const lane = type === 0 && onRoad \? /, 'a yard keeps its part beside a street (lane)' );
	console.log( 'yards under paving: ok' );

}
// 33. A junction's asphalt hull goes PAVE_SINK under a street of setts or gravel (21 Dec 2026, detector 4: the hull and the street's own ribbon crossed a cm over, a cm under,
// asphalt blotches at every junction of the old town; 5 squares asphalt / cobble 707 -> 167 m2, 280,-293; 348,-443). And detector 4 does not count two faces seen from
// opposite sides (a sign's accent strip under its box): they never show at once.
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /B\.asphalt\.v\( x, z, 0\.071, capY\( x, z, y \) - \( hullSinks && hullSinks\( x, z \) \? PAVE_SINK : 0 \) \)/, 'the hull sinks under setts and gravel (hullSinks)' );
	const flat = fs.readFileSync( path.join( ROOT, 'scripts', 'health', 'roll-flat.js' ), 'utf8' );
	assert.match( flat, /F\[ ord\[ a \] \] \* F\[ ord\[ b \] \] < 0/, 'detector 4 leaves out faces seen from opposite sides' );
	console.log( 'junction hulls under setts: ok' );

}
// 34. A gravel track or path across the base map's asphalt (carriageway, car park, yard) where no car way's ribbon is goes under it like a crossing (21 Dec 2026, detector 4:
// asphalt / gravel crossed a cm over, a cm under; 5 squares 332 -> 100 m2, 9222,-324; 6626,-1893).
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /scanFill\( flat, ox, oz, N, A4, bit, true, T4, bit === 1 \? 1 : 2 \)/, 'T4 holds the base map asphalt (types 4, 3, 0) as 1, its paving and footways as 2' );
	assert.match( roads, /if \( xing \) \{ const P = b\.p\.a; for \( let k = m\.p;[^}]*inX\([^}]*PAVE_SINK/, 'a path across the base map asphalt goes under it (inX)' );
	console.log( 'gravel across base map asphalt: ok' );

}
// 35. Where an asphalt street meets a smaller street of setts (or the other way round), the smaller street's ribbon goes PAVE_SINK under the bigger one's inside it,
// and the junction hull stays up where the bigger asphalt street wins (21 Dec 2026, detector 4: the two ribbons crossed a cm over, a cm under; 3 squares asphalt / cobble
// 150 -> 69 m2, 877,-390; 1411,468; 1036,-219). Two of one kind are left alone (sunk, the loser met the yard under it: 182,1136). Gravel left
// alone: its sunk end crossed the hull in the band where it slopes (-21465,-144). Masks 1 m inside: a sett lane 0.4 m into a main street alongside it tilted (1859,759).
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /const surfLoses = RIBS \? \( kind => \( x, z \) => \{ const a = kAt\( KA, x, z \); return a && a < kind \? PAVE_SINK : 0; \}/, 'a surfaced street sinks inside a bigger asphalt one (surfLoses)' );
	assert.match( roads, /const asphLoses = RIBS \? \( kind => \( x, z \) => \{ const a = kAt\( KS, x, z \); return a && a < kind \? PAVE_SINK : 0; \}/, 'an asphalt street sinks inside a bigger surfaced one (asphLoses)' );
	assert.match( roads, /const hullSinks = RIBS \? \( x, z \) => \{ if \( ! inRibS\( x - ox, oz - z \) \) return false; const s = kAt\( KS, x, z \), a = kAt\( KA, x, z \); return ! \( s && a && a < s \); \}/, 'the hull sinks in the whole surfaced ribbon, stays up only where a bigger asphalt street wins' );
	assert.match( roads, /const lose = RIBS && ! w\[ 10 \] && kind <= 3 && surf !== 2 \? \( surf \? surfLoses\( kind \) : asphLoses\( kind \) \) : null;/, 'every car way but gravel asks who wins (lose)' );
	assert.match( roads, /w => w\[ 0 \] !== k \|\| sf && w\[ 6 \] !== 1 \|\| this\.hidden && hiddenWay\( this\.hidden, w\[ 7 \], 2 \), 1, false, sf \)/, 'KS holds setts only, both masks 1 m inside the edge' );
	assert.match( roads, /top\.stripLaid\( pts, HW, 0\.07, 4, nearNode, laid, forkNear, sunk \)/, 'the ribbon is laid with the sink' );
	console.log( 'asphalt street vs setts street: ok' );

}
// 36. A base map asphalt yard (type 0) or OSM car park (type 3) is left out under a car way of gravel or setts (OSM `surface`, inRibS) (22 Dec 2026, detector 4: the yard
// draped on the ground and the street on its raster crossed a cm over, a cm under; 13 squares gravel / parking -369 m2, setts / parking -113 m2, all 2 066 -> 1 584 m2,
// -637,2170; 1087,466; 1194,220). Sinking the street 6 cm instead did not work: it then lay level with the carriageway and the junction hull sunk under it (+130 m2).
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /const underS = inRibS && \( type === 0 \|\| type === 3 \) \? \( under \? \( x, z \) => under\( x, z \) \|\| inRibS\( x - ox, oz - z \) : \( x, z \) => inRibS\( x - ox, oz - z \) \) : under;/, 'yards leave out the surfaced ribbon (underS)' );
	assert.match( roads, /B\.parking\.polygon\( flat, l, fy, cy, wallCut, 36, underS, onRoad \)/, 'the yard is laid with underS' );
	console.log( 'yards under gravel and setts streets: ok' );

}
// 37. A street's ribbon goes OVER_SINK under a module's own paving (`roads.over`: the airport's apron, a fuel station's forecourt slab, a kart track), and still carries the car at the
// street's level there (22 Dec 2026, detector 4: the ribbon on the street raster and the slab on its own grid crossed a cm over, a cm under; 12 squares 1 480 -> 1 019 m2, airport
// 4_2 436 -> 155 m2, 3605,2137; 7716,8547). PAVE_SINK left the ribbon inside the slab where the raster lies a few cm over the ground (-17945,13838). OVER_SINK stays under
// LAG + 7 cm, so the drawn ribbon never drops past the raster's hold.
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	const os = +( roads.match( /export const OVER_SINK = ([\d.]+);/ ) || [] )[ 1 ], ps = +( roads.match( /export const PAVE_SINK = ([\d.]+);/ ) || [] )[ 1 ];
	const lag = +( fs.readFileSync( path.join( ROOT, 'src', 'wheel-level.js' ), 'utf8' ).match( /export const LAG = ([\d.]+);/ ) || [] )[ 1 ];
	assert.ok( os > 0.085 + ps / 2 && os < lag + 0.07, `OVER_SINK ${ os } must lie under a forecourt slab (8.5 cm) and within LAG + 7 cm` );
	assert.match( roads, /const sunk = ovr4 \? \( sunk1 \? \( x, z \) => ovr4\( x, z \) \? OVER_SINK : sunk1\( x, z \)/, 'the ribbon sinks under roads.over' );
	assert.match( roads, /if \( any && ovr4 && R0 \) for[\s\S]{0,200}carryRow\( R0, TOP, N, G, PM, j, ox, oz, ovr4 \)/, 'the car stays at the street level there' );
	assert.match( fs.readFileSync( path.join( ROOT, 'src', 'build-loops.js' ), 'utf8' ), /export function carryRow[\s\S]{0,600}TOP\[ e \] = r \+ 0\.07;/, 'carryRow lifts to the street level' );
	console.log( 'streets under a module\'s own paving: ok' );

}
// 38. A service way's asphalt goes under a base map asphalt footway (type 5, RANK 2) too (22 Dec 2026, detector 4: the way's ribbon on the street raster and the footway on its own grid
// crossed a cm over, a cm under, dark blotches in the lane: asphalt / walk 424 -> 178 m2 in 10 squares, 6045,-283; 2543,290; 1222,-1158). The footway is laid over the asphalt
// (0.073 > 0.07) and RANK keeps it under paving, so the sunk ribbon has one surface over it.
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	const R = ( roads.match( /const RANK = \{([^}]*)\};/ ) || [] )[ 1 ] || '', rank = t => +( ( R.match( new RegExp( '\\b' + t + ': (\\d)' ) ) || [] )[ 1 ] );
	assert.ok( rank( 5 ) >= 2 && rank( 1 ) > rank( 5 ), 'RANK: footway (5) at 2 or more, under paving (1)' );
	assert.match( roads, /const P = ARV\.filter\( q => q\.r >= 2 && /, 'a service way sinks under base map footways as under paving' );
	assert.match( roads, /if \( type === 5 \) \{ const m = markOf\( B\.walk \); B\.walk\.polygon\( flat, 0\.073,/, 'the footway lies over the street asphalt (7.3 cm)' );
	console.log( 'service ways under base map footways: ok' );

}
// 39. The base map's carriageway (type 4, GRID4) is left out under a base map paved yard, square or island (types 1, 2) except within 1.5 m of a street, and never under a footway (5, 6:
// a footway on a bridge or in a tunnel lies over the carriageway it crosses) (22 Dec 2026, detector 4: the two on different grids crossed a cm over, a cm under, asphalt shards in a paved
// median or yard: 13 squares asphalt / paving 219 -> 118 m2, 3861,-1165; 7408,-275; -4907,2096). GRIDS (relayed surfaces) keeps the old mask.
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /const GRID4 = new AreaGrid\( [^;]*pav4 !== null && pav4\( x, z \)/, 'GRID4 asks pav4' );
	assert.match( roads, /const P4 = ARV\.filter\( q => \( q\.t === 1 \|\| q\.t === 2 \) && ! q\.nb \);/, 'pav4 holds paved yards and islands only, no footways' );
	assert.match( roads, /pav4 = \( x, z \) => \{[^\n]*return ! \( lane && lane\( x, z \) \)/, 'the carriageway stays within 1.5 m of a street' );
	assert.match( roads, /const GRIDS = new AreaGrid\( [^;]*, cutSH, u4base, /, 'GRIDS keeps the mask without pav4' );
	console.log( 'carriageway under base map paving: ok' );

}
// 40. A railway viaduct's pier cap reaches into the deck slab along all of it and stays inside it (22 Dec 2026, detector 4: the cap's top lay in the deck's underside, one plane
// in two greys, on a sloped deck crossing it: 25 places, 280 m2, 1434,1946; 1484,-1359; -847,937; all gone in 8 squares).
{

	const st = fs.readFileSync( path.join( ROOT, 'src', 'structures.js' ), 'utf8' );
	assert.match( st, /yc = Math\.min\( tHi - TH \+ 0\.08, tLo - 0\.2 \)/, 'the cap top 8 cm over the highest underside along it, 0.2 m under the lowest top' );
	assert.match( st, /new THREE\.BoxGeometry\( PT \+ 0\.8, yc - y1, half \* 2 \+ 0\.8 \)[^;]*translate\( x, \( y1 \+ yc \) \/ 2, z \)/, 'the cap box runs from y1 to yc' );
	assert.match( st, /for \( const e of \[ - half - 0\.4, - half, 0, half, half \+ 0\.4 \] \)/, 'the deck is read over the cap\'s whole length' );
	console.log( 'pier caps inside the deck: ok' );

}
// 41. Road paint lies at least 2 cm over the highest asphalt layer (22 Dec 2026, detector 4: paint at 7.8 cm over asphalt laid at 6.8..7.1 cm, but the paint reads its
// height off the street rasters and the asphalt is drawn on its own grids (ribbons, GRID4, junction hulls), up to 2 cm apart: the paint sank under the asphalt in patches,
// asphalt / paint 280 -> 23 m2 in 12 squares, 1767,-209; -163,543).
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	const lifts = re => [ ...roads.matchAll( re ) ].map( m => +m[ 1 ] );
	const paint = [ ...lifts( /B\.mark\.strip\([^;\n]*, (0\.\d+), [\d.]+(?:, \w+)? \)/g ), ...lifts( /B\.mark\.rect\([^;\n]*, (0\.\d+) \)/g ), ...lifts( /B\.mark\.v\([^;\n]*?, (0\.\d+), \w+ \)/g ), ...lifts( /poly\( B\.mark, \w+, (0\.\d+) \)/g ) ];
	const asph = [ ...lifts( /B\.asphalt\.(?:polygon|polygonOn|strip)\([^;\n]*?, (0\.0\d+), /g ), ...lifts( /A\.v\( x, z, (0\.0\d+),/g ) ];
	assert.ok( paint.length >= 8 && asph.length >= 5, 'paint and asphalt lifts found: ' + paint.length + ' / ' + asph.length );
	const lo = Math.min( ...paint ), hi = Math.max( ...asph.filter( v => v < 0.09 ) );
	assert.ok( lo >= hi + 0.02, 'paint ' + lo + ' at least 2 cm over asphalt ' + hi );
	console.log( 'paint over asphalt: ok (' + lo + ' over ' + hi + ')' );

}
// 42. A track or path of setts, gravel, sand or turf across the base map's paving or footways (types 1, 2, 5, 6) goes PAVE_SINK under them as across its asphalt
// (22 Dec 2026, detector 4: the two crossed a cm over, a cm under; 8 squares cobble / paving 215 -> 78 m2, gravel / paving 101 -> 18, gravel / walk 45 -> 20; 211,159; 90,316).
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /type !== 4 && type !== 3 && type !== 0 && type !== 1 && type !== 2 && type !== 5 && type !== 6/, 'the base map paved yards (type 1) are read into T4 too' );
	assert.match( roads, /const bit = type === 4 \|\| type === 3 \|\| type === 0 \? 1 : type === 1 \? 0 : 2;/, 'type 1 marks only T4 (2), not A4' );
	assert.match( roads, /const soft = b !== B\.paving && b !== B\.asphalt && b !== B\.walk;/, 'only a soft track goes under the paving' );
	assert.match( roads, /T4\[ j \* N \+ i \] === 1 \|\| soft && T4\[ j \* N \+ i \] === 2/, 'inX takes the paving for a soft track' );
	console.log( 'soft tracks under base map paving: ok' );

}
// 43. Vabaduse väljak's cover is the square's own paving: the base map's paved areas and raised pavements are left out under it and the car stands on the cover
// (22 Dec 2026, detector 4: laid on its own 1 m grid 3.5 cm over them, the two crossed and the paving showed through, 285..565 m2 at 219,330; 1 716 -> 52 metre cells where
// anything lay within 1 cm of the cover or over it, all now on its rim).
{

	const main = fs.readFileSync( path.join( ROOT, 'src', 'main.js' ), 'utf8' ), vab = ( fs.readFileSync( path.join( ROOT, 'src', 'vabaduse.js' ), 'utf8' ) + fs.readFileSync( path.join( ROOT, 'src', 'vabaduse-rules.js' ), 'utf8' ) ), roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	{ const rules = fs.readFileSync( path.join( ROOT, 'src', 'place-rules.js' ), 'utf8' ); // (24 Dec 2026: the hooks live in src/place-rules.js)
		assert.match( rules, /\tover: [^\n]*freedomOver/, 'the square\'s cover is one of roads.over' );
		assert.match( rules, /\toverSW: \{.*freedomOver\.at/, 'and of the raised pavements' ); }
	assert.match( vab, /if \( ! rim && ! coverCell\( x0 \+ i \+ 0\.5, z0 \+ j \+ 0\.5 \) \) continue;/, 'buildSquare lays the cells `over` names, no others' );
	assert.match( vab, /at: \( x, z \) => coverCell\( x, z \)/, 'over.at is the cover\'s cells' );
	assert.match( vab, /if \( me\.coverH && coverCell\( x, z \) \) \{ const c = me\.coverAt\( x, z \); if \( c === c \) return c; \}/, 'the car stands on the cover' );
	assert.match( roads, /if \( swOver && swOver\( \( V\[ a \* 2 \]/, 'raised pavement triangles go under the cover' );
	assert.match( roads, /if \( swOver && pts\.some\( q => swOver\( q\[ 0 \], q\[ 1 \] \) \) \)/, 'and their kerbs' );
	console.log( 'Vabaduse väljak\'s cover over the map: ok' );

}
// 44. Railway sleepers lie on the ballast bed's own plane across, 5.5 cm over it (22 Dec 2026, detector 4: laid on the terrain's curve they crossed the bed, which has a
// vertex only at its two edges, a cm over, a cm under; half-buried sleepers in the rail yards, gravel / sleeper 287 -> 49 m2 in 23 squares).
{

	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /rect\( x, z, ax, az, ha, hc, lift, yAt = null \)/, 'Builder.rect takes a height function' );
	assert.match( roads, /B\.gravel\.strip\( pts, - hg - 1\.0, hg \+ 1\.0, 0\.085, 3 \);/, 'the bed is laid 0.085 over the terrain, edges at hg + 1' );
	assert.match( roads, /e = hg \+ 1\.0;/, 'the sleepers read the bed at its own edges' );
	assert.match( roads, /B\.sleeper\.rect\( x0, z0, ax \/ l, az \/ l, 0\.12, hg \+ 0\.32, 0\.14, bedY \);/, 'sleepers on the bed plane, 0.14 (5.5 cm over the bed)' );
	console.log( 'sleepers on the ballast bed: ok' );

}
// 45. An area that runs on over a chunk seam goes under the neighbour's higher areas there too (22 Dec 2026, detector 4: an OSM car park listed whole in one chunk ran on over the
// next chunk's paved yard, which `underOf` did not know, and the two crossed: parking / paving -3287,3241 34 -> 1 m2, -2687,-1262 29 -> 2 m2; 12 squares 109 -> 41 m2). The list
// must be the one the packed map gives (a new map build: run scripts/areas/cross-areas.mjs again).
{

	const { execFileSync } = await import( 'node:child_process' ), tmp = path.join( ROOT, '.cache', 'area-over-test.json' );
	fs.mkdirSync( path.dirname( tmp ), { recursive: true } );
	execFileSync( process.execPath, [ path.join( ROOT, 'scripts', 'areas', 'cross-areas.mjs' ), tmp ], { cwd: ROOT } );
	assert.equal( fs.readFileSync( tmp, 'utf8' ), fs.readFileSync( path.join( ROOT, 'public', 'area-over.json' ), 'utf8' ), 'public/area-over.json is the packed map\'s (node scripts/areas/cross-areas.mjs)' );
	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /if \( O && d && O\.chk === \( d\.a \|\| \[\] \)\.length \) d\.ao = O\.a;/, 'the list is taken only for the pack it was made for' );
	assert.match( roads, /ARV\.push\( \{ r: RANK\[ type \], t: type, flat, x0, x1, z0, z1, nb: true \} \);/, 'the neighbours\' areas join ARV' );
	assert.match( roads, /ARV\.filter\( q => \( q\.t === 1 \|\| q\.t === 2 \) && ! q\.nb \)/, 'but not GRID4\'s pav4 (this chunk\'s own carriageway)' );
	console.log( 'areas over a chunk seam: ok' );

}
// 46. The 5 m ground mesh goes 3 cm under the laid surfaces off the streets too (22 Dec 2026, detector 4: the ground crossed yards, car parks, footways and paving on every hollow and
// bank, a cm over and a cm under; surfaces / world.ground 557 -> 129 m2 in 10 squares). groundDip's `A` (roads.js laidTops of c.upY): a patch at 0.10 with the ground at 0.20 over it.
{

	const N = 250, V = new Float32Array( N * N ).fill( NaN ), A = new Float32Array( N * N ).fill( NaN );
	for ( let j = 100; j < 120; j ++ ) for ( let i = 100; i < 120; i ++ ) A[ j * N + i ] = 0.10;
	const run = a => { const it = groundDip( { N, V, A: a, G5: () => 0.20 } ); let r; do r = it.next(); while ( ! r.done ); return r.value; };
	const dip = run( A ), M = N / 5 + 1;
	assert.ok( dip, 'the ground goes down under a laid surface' );
	const node = ( a, b ) => 0.20 - dip[ b * M + a ];
	for ( let b = 21; b <= 23; b ++ ) for ( let a = 21; a <= 23; a ++ ) assert.ok( node( a, b ) <= 0.07 + 1e-4, 'node ' + a + ',' + b + ' 3 cm under the surface: ' + node( a, b ).toFixed( 3 ) );
	assert.ok( node( 10, 10 ) === 0.20 && node( 30, 30 ) === 0.20, 'nodes away from it stay' );
	assert.equal( run( null ), null, 'without surfaces nothing moves' );
	const roads = fs.readFileSync( path.join( ROOT, 'src', 'roads.js' ), 'utf8' );
	assert.match( roads, /groundDip\( \{ N, V: n\.roadY, A: laidTops\( n\.upY, N \),/, 'roads.js passes the laid tops' );
	console.log( 'ground under the laid surfaces: ok' );

}
// 47. The speed cameras are the register's (23 Dec 2026, src/speedcams.js): the first twelve keep their index (players' best speeds hang on it), every real one is in the game's
// list once, its cabin stands once in the furniture and clear of the lanes, and all lie inside the play area.
{

	const { CAMS, applyCams, camCount, camProps } = await import( '../../src/speedcams.js' );
	const G = JSON.parse( fs.readFileSync( path.join( ROOT, 'public', 'city', 'game.json' ), 'utf8' ) ), old = G.cams.slice( 0, 12 ).map( c => c.slice() ), d = applyCams( G );
	old.forEach( ( c, i ) => assert.deepEqual( d.cams[ i ].slice( 0, 2 ), c, 'camera ' + i + ' keeps its place' ) );
	assert.equal( applyCams( d ).cams.length, 30, 'twelve old ones and 18 new, also when run twice' );
	assert.deepEqual( camCount( d.cams, { 0: 90, 7: 120 } ), [ 1, CAMS.length ], 'only real cameras count' );
	assert.ok( d.cams.every( c => c[ 4 ] || CAMS.some( q => q[ 0 ] === c[ 2 ] ) ), 'every camera that catches is in the register' );
	const AREA = JSON.parse( fs.readFileSync( path.join( ROOT, 'scripts', 'area.json' ), 'utf8' ) );
	for ( const [ name, x, z, , ax, az ] of CAMS ) {

		assert.equal( d.cams.filter( c => c[ 2 ] === name ).length, 1, name + ' once' );
		let c = false; const e = x + 542000, n = 6589000 - z;
		for ( let i = 0, j = AREA.length - 1; i < AREA.length; j = i ++ ) if ( ( AREA[ i ][ 1 ] > n ) !== ( AREA[ j ][ 1 ] > n ) && e < ( AREA[ j ][ 0 ] - AREA[ i ][ 0 ] ) * ( n - AREA[ i ][ 1 ] ) / ( AREA[ j ][ 1 ] - AREA[ i ][ 1 ] ) + AREA[ i ][ 0 ] ) c = ! c;
		assert.ok( c, name + ' inside the area' );
		assert.ok( Math.hypot( x - ax, z - az ) < 16, name + ' by its road' );
		const e0 = 40500 + Math.floor( ( e - 40500 ) / 250 ) * 250, n0 = 5993000 + Math.floor( ( n - 5993000 ) / 250 ) * 250;
		const P = { p: [ 4, x + 1, z, 0, 4, x, z - 1, 1, 1, x, z + 5, 0 ] }; camProps( P, e0, n0 );
		assert.equal( P.p.filter( ( v, k ) => k % 4 === 0 && v === 4 && Math.hypot( P.p[ k + 1 ] - x, P.p[ k + 2 ] - z ) < 5 ).length, 1, name + ': one cabin' );

	}
	console.log( 'speed cameras: ok (' + CAMS.length + ' real ones)' );

}
console.log( 'map invariants: ok' );
