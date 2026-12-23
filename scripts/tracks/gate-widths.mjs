// Gates as wide as their own carriageway (Martin, 24 Dec 2026: a wide line over the wrong half of Pirita sild must not count).
// A gate without a width of its own counts a pass up to 22 m from its middle (modes.js `crossed`), so on a dual carriageway the other
// half counted too. This gives every such gate of the street circuits in src/tracks-data.json (`gws` 0) the width of the carriageway
// the lap runs on there; a pass counts within width / 2 + 1.5 m. A measured width is stored with a .1 (11.1), hand-set ones are whole:
// a second run measures only its own again. Fails when a gate still reaches a neighbouring carriageway's middle.
//   node scripts/tracks/gate-widths.mjs [--dry]     after linnaring.py, tondiringid.py, kloostrimetsa.py (needs public/city)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { lapLength, turnAt } from '../../src/gates.js';
const DIR = new URL( '../../public/city/', import.meta.url ).pathname, F = new URL( '../../src/tracks-data.json', import.meta.url );
const D = JSON.parse( readFileSync( F, 'utf8' ) ), segs = [], seen = new Set();
const want = D.flatMap( T => [ T, T.r ].flatMap( L => L.gates.map( k => [ L.pts[ k * 3 ], L.pts[ k * 3 + 1 ] ] ) ) );
for ( const f of readdirSync( DIR ) ) if ( /^pk_o_/.test( f ) ) for ( const line of readFileSync( DIR + f, 'utf8' ).split( '\n' ) ) {

	const tab = line.indexOf( '\t' ); if ( tab < 0 ) continue;
	for ( const w of JSON.parse( line.slice( tab + 1 ) ).w || [] ) {

		const P = w[ 7 ], Y = w[ 9 ]; if ( w[ 0 ] > 3 || ! P || P.length < 4 ) continue;
		const id = P[ 0 ] + ',' + P[ 1 ] + ',' + P.length; if ( seen.has( id ) ) continue; seen.add( id );
		for ( let i = 0; i + 3 < P.length; i += 2 ) if ( want.some( q => Math.abs( q[ 0 ] - P[ i ] ) < 90 && Math.abs( q[ 1 ] - P[ i + 1 ] ) < 90 ) ) segs.push( [ P[ i ], P[ i + 1 ], P[ i + 2 ], P[ i + 3 ], w[ 1 ], w[ 3 ], Y ? Y[ i / 2 ] : null ] );

	}

}
let bad = 0;
for ( const T of D ) for ( const [ nm, L ] of [ [ T.id, T ], [ T.id + '.r', T.r ] ] ) {

	const P = L.pts, n = P.length / 3, { cum, len } = lapLength( P );
	L.gws = L.gates.map( ( k, i ) => {

		const old = L.gws[ i ] || 0; if ( old && Number.isInteger( old ) ) return old; // set by hand
		const x = P[ k * 3 ], z = P[ k * 3 + 1 ], y = P[ k * 3 + 2 ], a = ( k + n - 1 ) % n, b = ( k + 1 ) % n;
		let hx = P[ b * 3 ] - P[ a * 3 ], hz = P[ b * 3 + 1 ] - P[ a * 3 + 1 ]; const l = Math.hypot( hx, hz ); hx /= l; hz /= l;
		const over = []; // where the gate's line meets each carriageway running along the lap: offset of its middle, half its width
		for ( const [ ax, az, bx, bz, w, one, yy ] of segs ) {

			const dx = bx - ax, dz = bz - az, m = Math.hypot( dx, dz ); if ( m < 0.1 || Math.abs( dx * hx + dz * hz ) / m < 0.85 || ( yy !== null && Math.abs( yy - y ) > 3 ) ) continue;
			const t = ( ( x - ax ) * hx + ( z - az ) * hz ) / ( dx * hx + dz * hz ); if ( t < - 0.02 || t > 1.02 ) continue;
			const o = ( ax + dx * t - x ) * - hz + ( az + dz * t - z ) * hx; if ( Math.abs( o ) < 40 ) over.push( [ o, w / 2 ] );

		}
		over.sort( ( p, q ) => Math.abs( p[ 0 ] ) - Math.abs( q[ 0 ] ) );
		if ( ! over.length ) { console.log( 'FAIL', nm, 'gate', i, 'no carriageway at', x, z ); bad ++; return old; }
		const half = Math.abs( over[ 0 ][ 0 ] ) + over[ 0 ][ 1 ] + 0.5, g = Math.floor( Math.max( 8, half * 2 ) ) + 0.1;
		const other = over.find( q => Math.abs( q[ 0 ] - over[ 0 ][ 0 ] ) > 3 ), clash = other && Math.abs( other[ 0 ] ) < g / 2 + 1.5;
		if ( clash ) bad ++;
		console.log( clash ? 'FAIL' : 'ok  ', nm.padEnd( 18 ), 'gate', String( i ).padStart( 2 ), 'at', Math.round( cum[ k ] ), 'm  width', g, ' next carriageway', other ? other[ 0 ].toFixed( 1 ) : '-', ' turn', ( turnAt( P, cum, len, k ) * 57.3 ).toFixed( 1 ), ' off the middle', over[ 0 ][ 0 ].toFixed( 1 ) );
		return g;

	} );

}
if ( ! process.argv.includes( '--dry' ) ) writeFileSync( F, JSON.stringify( D ) );
process.exit( bad ? 1 : 0 );
