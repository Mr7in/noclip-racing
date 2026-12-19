// Closes the navigation graph's edges the game has no street for (run after build-graph.py, needs public/city).
// The game's map was built from OSM of early December 2026 and moved onto the city's base map; the graph is today's OSM.
// Where OSM has changed since (Paldiski mnt by Mustamäe tee was redrawn ~25 m off) or the map left a street out, a route
// must not send the car there. An edge with over 30 % of its length more than 6 m outside every game carriageway gets
// oneway = 3 (neither way open, src/nav-route.js arcOpen).
//   node scripts/nav/game-match.mjs [public/nav/graph.bin]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parseGraph, arcPoints, edgeName, CLASS_NAMES, edgeClass } from '../../src/nav-route.js';

const FILE = process.argv[ 2 ] || new URL( '../../public/nav/graph.bin', import.meta.url ).pathname;
const buf = readFileSync( FILE ), ab = buf.buffer.slice( buf.byteOffset, buf.byteOffset + buf.byteLength );
const G = parseGraph( ab.slice( 0 ) );
const CELL = 40, grid = new Map(), DIR = new URL( '../../public/city/', import.meta.url ).pathname;
for ( const f of readdirSync( DIR ) ) {

	if ( ! /^pk_o_/.test( f ) ) continue;
	for ( const line of readFileSync( DIR + f, 'utf8' ).split( '\n' ) ) {

		const t = line.indexOf( '\t' ); if ( t < 0 ) continue;
		for ( const w of JSON.parse( line.slice( t + 1 ) ).w || [] ) {

			const P = w[ 7 ]; if ( w[ 0 ] > 3 || ! P ) continue;
			for ( let i = 0; i + 3 < P.length; i += 2 ) {

				const s = [ P[ i ], P[ i + 1 ], P[ i + 2 ], P[ i + 3 ], w[ 1 ] / 2 ];
				for ( let cx = Math.floor( Math.min( P[ i ], P[ i + 2 ] ) / CELL ); cx <= Math.floor( Math.max( P[ i ], P[ i + 2 ] ) / CELL ); cx ++ )
					for ( let cz = Math.floor( Math.min( P[ i + 1 ], P[ i + 3 ] ) / CELL ); cz <= Math.floor( Math.max( P[ i + 1 ], P[ i + 3 ] ) / CELL ); cz ++ ) {

						const k = cx + ',' + cz; let a = grid.get( k ); if ( ! a ) grid.set( k, a = [] ); a.push( s );

					}

			}

		}

	}

}

const off = ( x, z ) => {

	let b = 1e9; const cx = Math.floor( x / CELL ), cz = Math.floor( z / CELL );
	for ( let gx = - 1; gx <= 1; gx ++ ) for ( let gz = - 1; gz <= 1; gz ++ ) for ( const [ ax, az, bx, bz, hw ] of grid.get( ( cx + gx ) + ',' + ( cz + gz ) ) || [] ) {

		const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1e-9, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / L ) );
		b = Math.min( b, Math.hypot( x - ax - dx * t, z - az - dz * t ) - hw );

	}

	return b;

};

// the attr array's place in the file: header, nodes, edges, lengths, then attrs
const dv = new DataView( ab ), hl = dv.getUint32( 4, true ), at0 = 8 + hl + G.nN * 8 + G.nE * 16 + G.nE * 4;
const out = Buffer.from( ab );
let closed = 0, km = 0;
for ( let e = 0; e < G.nE; e ++ ) {

	const p = arcPoints( G, e * 2 ); let n = 0, bad = 0;
	for ( let i = 0; i + 2 < p.length; i += 2 ) {

		const L = Math.hypot( p[ i + 2 ] - p[ i ], p[ i + 3 ] - p[ i + 1 ] ), k = Math.max( 1, Math.ceil( L / 5 ) );
		for ( let j = 0; j < k; j ++ ) { n ++; if ( off( p[ i ] + ( p[ i + 2 ] - p[ i ] ) * j / k, p[ i + 1 ] + ( p[ i + 3 ] - p[ i + 1 ] ) * j / k ) > 6 ) bad ++; }

	}

	const a = out.readUInt32LE( at0 + e * 4 );
	if ( n && bad / n > 0.3 ) {

		out.writeUInt32LE( ( a | ( 3 << 4 ) ) >>> 0, at0 + e * 4 ); closed ++; km += G.len[ e ] / 1000;
		console.log( '  closed', e, edgeName( G, e ) || '(no name)', CLASS_NAMES[ edgeClass( G, e ) ], Math.round( G.len[ e ] ), 'm at', Math.round( p[ 0 ] ), Math.round( p[ 1 ] ) );

	}

}

writeFileSync( FILE, out );
console.log( closed, 'edges closed,', km.toFixed( 1 ), 'km: not streets in the game' );
