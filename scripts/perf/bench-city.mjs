// The long benchmark's route, "Läbi linna" (src/bench.js, 24 Dec 2026; Martin: Sõpruse pst alone does not show enough, a drive that has the sea, far views,
// the dense centre, the light pillars). Routed by the game's own navigator (src/nav-route.js: the right carriageway, one-way streets, allowed turns) through
// the places below, a two-way street driven 1.6 m right of its centre line, corners rounded and a point every 4 m as scripts/perf/bench-route.mjs does.
// Writes src/bench-city.json: { route: [ x, z, ... ], sections: [ [ name, metres where it ends ], ... ] }.   node scripts/perf/bench-city.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { parseGraph, snap, route, edgeName, edgeOne, arcPoints } from '../../src/nav-route.js';
const buf = readFileSync( new URL( '../../public/nav/graph.bin', import.meta.url ) );
const G = parseGraph( buf.buffer.slice( buf.byteOffset, buf.byteOffset + buf.byteLength ) );
// the nearest point of a street by its name
function on( name, x, z ) {

	let best = null;
	for ( let e = 0; e < G.nE; e ++ ) { if ( edgeName( G, e ) !== name ) continue; const p = arcPoints( G, e * 2 ); for ( let i = 0; i < p.length; i += 2 ) { const d = Math.hypot( p[ i ] - x, p[ i + 1 ] - z ); if ( ! best || d < best[ 2 ] ) best = [ p[ i ], p[ i + 1 ], d ]; } }
	if ( ! best ) throw new Error( 'no street ' + name );
	return best;

}
// [ the section that ENDS here, street, about where ]: the drive starts at the first and passes the rest in order
const VIA = [
	[ '', 'Pirita tee', 3974, - 2204 ],                  // under the Maarjamäe memorial, the bay and the skyline ahead
	[ 'Pirita tee', 'Reidi tee', 2600, - 700 ],           // Russalka: the sea on the right, Lauluväljak and Kadriorg on the left
	[ 'Reidi tee', 'Reidi tee', 1400, - 500 ],            // the harbour, the ferries
	[ 'Sadam ja Viru', 'Viru väljak', 760, - 30 ],        // Viru keskus, the towers of Tornimäe
	[ 'Kesklinn', 'Estonia pst', 420, 330 ],              // Estonia, Kaubamaja, Solaris
	[ 'Vabaduse väljak', 'Kaarli pst', - 60, 520 ],       // the square, Jaani kirik, Toompea over the trees
	[ 'Endla', 'Endla', - 1000, 850 ],                    // down to Kristiine keskus
	[ 'Kristiine', 'Sõpruse pst', - 1515, 1883 ],         // the old benchmark's street from here
	[ 'Sõpruse pst', 'Sõpruse pst', - 1960, 3080 ],       // to A. H. Tammsaare tee, the panel houses
];
const W = VIA.map( v => on( v[ 1 ], v[ 2 ], v[ 3 ] ) );
let from = snap( G, W[ 0 ][ 0 ], W[ 0 ][ 1 ], W[ 1 ][ 0 ] - W[ 0 ][ 0 ], W[ 1 ][ 1 ] - W[ 0 ][ 1 ], 30 );
const P = [], marks = []; let total = 0;
for ( let k = 1; k < W.length; k ++ ) {

	const nx = W[ k + 1 ], hd = nx ? [ nx[ 0 ] - W[ k ][ 0 ], nx[ 1 ] - W[ k ][ 1 ] ] : [ W[ k ][ 0 ] - W[ k - 1 ][ 0 ], W[ k ][ 1 ] - W[ k - 1 ][ 1 ] ]; // (the last one: the way the drive arrives)
	const to = snap( G, W[ k ][ 0 ], W[ k ][ 1 ], hd[ 0 ], hd[ 1 ], 30 );
	const R = route( G, from, to );
	if ( ! R ) throw new Error( 'no route to ' + VIA[ k ][ 1 ] );
	// the leg's points arc by arc, so a two-way street can be driven on its right half
	for ( let a = 0; a < R.arcs.length; a ++ ) {

		const arc = R.arcs[ a ], e = arc >> 1, p = arcPoints( G, arc ), two = edgeOne( G, e ) === 0;
		const s0 = a === 0 ? from.at : 0, s1 = a === R.arcs.length - 1 ? ( ( to.arc === arc ) ? to.at : G.len[ e ] - to.at ) : Infinity;
		let s = 0;
		const put = ( x, z, dx, dz ) => { const l = Math.hypot( dx, dz ) || 1, o = two ? 1.6 : 0; P.push( [ x - dz / l * o, z + dx / l * o ] ); };
		for ( let i = 0; i + 2 < p.length; i += 2 ) {

			const ax = p[ i ], az = p[ i + 1 ], dx = p[ i + 2 ] - ax, dz = p[ i + 3 ] - az, l = Math.hypot( dx, dz ); if ( l < 0.01 ) continue;
			const u0 = Math.max( 0, ( s0 - s ) / l ), u1 = Math.min( 1, ( s1 - s ) / l );
			if ( u1 > u0 ) { put( ax + dx * u0, az + dz * u0, dx, dz ); put( ax + dx * u1, az + dz * u1, dx, dz ); }
			s += l;

		}

	}
	const names = []; for ( const arc of R.arcs ) { const n = edgeName( G, arc >> 1 ) || '?'; if ( names[ names.length - 1 ] !== n ) names.push( n ); }
	total += R.len; marks.push( [ VIA[ k ][ 0 ], total ] );
	console.log( VIA[ k ][ 0 ].padEnd( 16 ), Math.round( R.len ) + ' m', '|', names.join( ', ' ) );
	const last = R.arcs[ R.arcs.length - 1 ];
	from = { arc: last, at: to.arc === last ? to.at : G.len[ last >> 1 ] - to.at, x: to.x, z: to.z, headed: true, score: 0, d: 0 };

}
// points closer than 0.5 m are one; then the corners rounded (at most 18 m of each leg) and a point every 4 m
const Q = [ P[ 0 ] ]; for ( const p of P ) { const q = Q[ Q.length - 1 ]; if ( Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) > 0.5 ) Q.push( p ); }
// a two-way street's 1.6 m step to the side meets a one-way one in a jog of a metre or two with a hairpin in it: such a point is left out
for ( let again = true; again; ) { again = false; for ( let i = 1; i < Q.length - 1; i ++ ) { const a = Q[ i - 1 ], b = Q[ i ], c = Q[ i + 1 ], la = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), lc = Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ), ang = Math.abs( ( ( Math.atan2( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ) - Math.atan2( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) ) * 180 / Math.PI + 540 ) % 360 - 180 ); if ( Math.min( la, lc ) < 6 && ang > 40 ) { Q.splice( i, 1 ); again = true; break; } } }
const R = [ Q[ 0 ] ]; let sharp = 0;
for ( let i = 1; i < Q.length - 1; i ++ ) {

	const a = Q[ i - 1 ], b = Q[ i ], c = Q[ i + 1 ];
	const la = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), lc = Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] );
	const ang = Math.abs( ( ( Math.atan2( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ) - Math.atan2( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) ) * 180 / Math.PI + 540 ) % 360 - 180 );
	if ( ang > 60 ) console.log( '  bend', b.map( Math.round ).join( ',' ), ang.toFixed( 0 ) + ' deg' ), sharp ++;
	const d = Math.min( 18, la / 2.2, lc / 2.2 );
	const p0 = [ b[ 0 ] + ( a[ 0 ] - b[ 0 ] ) / la * d, b[ 1 ] + ( a[ 1 ] - b[ 1 ] ) / la * d ], p1 = [ b[ 0 ] + ( c[ 0 ] - b[ 0 ] ) / lc * d, b[ 1 ] + ( c[ 1 ] - b[ 1 ] ) / lc * d ];
	for ( let k = 0; k <= 6; k ++ ) { const u = k / 6, w = 1 - u; R.push( [ w * w * p0[ 0 ] + 2 * w * u * b[ 0 ] + u * u * p1[ 0 ], w * w * p0[ 1 ] + 2 * w * u * b[ 1 ] + u * u * p1[ 1 ] ] ); }

}
R.push( Q[ Q.length - 1 ] );
const out = [ R[ 0 ] ]; let carry = 0;
for ( let i = 1; i < R.length; i ++ ) {

	const a = R[ i - 1 ], b = R[ i ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); if ( l < 1e-6 ) continue;
	let s = 4 - carry;
	for ( ; s <= l; s += 4 ) out.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * s / l, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * s / l ] );
	carry = l - ( s - 4 );

}
// rounding shortens the line a little: the sections' ends keep their share of the length
const len = ( out.length - 1 ) * 4, k = len / total;
writeFileSync( new URL( '../../src/bench-city.json', import.meta.url ), JSON.stringify( { route: out.flat().map( v => Math.round( v * 10 ) / 10 ), sections: marks.map( ( [ n, m ] ) => [ n, Math.round( m * k ) ] ) } ) );
console.log( out.length, 'points,', len, 'm,', sharp, 'bends over 60 deg;', 'at 36 m/s:', ( len / 36 + 4 ).toFixed( 0 ), 's' );

// CITY=1 (needs public/city): how far outside the game's own carriageways the line runs (the navigator's graph is today's OSM, the game's streets
// are the base map's; scripts/nav/check.mjs has the same test for random routes)
if ( process.env.CITY ) {

	const { readdirSync } = await import( 'node:fs' );
	const DIR = new URL( '../../public/city/', import.meta.url ).pathname, CELL = 40, grid = new Map();
	for ( const f of readdirSync( DIR ) ) {

		if ( ! /^pk_o_/.test( f ) ) continue;
		for ( const line of readFileSync( DIR + f, 'utf8' ).split( '\n' ) ) {

			const tab = line.indexOf( '\t' ); if ( tab < 0 ) continue;
			for ( const w of JSON.parse( line.slice( tab + 1 ) ).w || [] ) {

				const [ kind, width ] = w, S = w[ 7 ]; if ( kind > 3 || ! S ) continue;
				for ( let i = 0; i + 3 < S.length; i += 2 ) { const seg = [ S[ i ], S[ i + 1 ], S[ i + 2 ], S[ i + 3 ], width / 2 ]; for ( let cx = Math.floor( Math.min( S[ i ], S[ i + 2 ] ) / CELL ); cx <= Math.floor( Math.max( S[ i ], S[ i + 2 ] ) / CELL ); cx ++ ) for ( let cz = Math.floor( Math.min( S[ i + 1 ], S[ i + 3 ] ) / CELL ); cz <= Math.floor( Math.max( S[ i + 1 ], S[ i + 3 ] ) / CELL ); cz ++ ) { const k = cx + ',' + cz; let a = grid.get( k ); if ( ! a ) grid.set( k, a = [] ); a.push( seg ); } }

			}

		}

	}
	const off = p => { let best = Infinity; const cx = Math.floor( p[ 0 ] / CELL ), cz = Math.floor( p[ 1 ] / CELL ); for ( let gx = - 1; gx <= 1; gx ++ ) for ( let gz = - 1; gz <= 1; gz ++ ) for ( const [ ax, az, bx, bz, hw ] of grid.get( ( cx + gx ) + ',' + ( cz + gz ) ) || [] ) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9, t = Math.max( 0, Math.min( 1, ( ( p[ 0 ] - ax ) * dx + ( p[ 1 ] - az ) * dz ) / L2 ) ); best = Math.min( best, Math.hypot( p[ 0 ] - ax - dx * t, p[ 1 ] - az - dz * t ) - hw ); } return best; };
	let out0 = 0, out2 = 0; const far = [];
	for ( let i = 0; i < out.length; i ++ ) { const d = off( out[ i ] ); if ( d > 0 ) out0 ++; if ( d > 2 ) { out2 ++; if ( ! far.length || i * 4 - far[ far.length - 1 ][ 0 ] > 40 ) far.push( [ i * 4, Math.round( out[ i ][ 0 ] ), Math.round( out[ i ][ 1 ] ), d.toFixed( 1 ) ] ); } }
	console.log( `off the game's carriageways: ${out0} of ${out.length} points past the edge, ${out2} more than 2 m`, far.map( f => f.join( ' ' ) ).join( ' | ' ) );

}
