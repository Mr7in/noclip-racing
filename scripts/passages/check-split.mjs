// Which passage boxes would splitPassages (src/passages.js) split although a car carriageway runs along the box
// inside the gap between the two pieces? Those must stay whole (KEEP_WHOLE in src/passages.js), or the building
// closes over the road (Gonsiori under Kaubamaja, Kaardipatrull mxp8mlu8, 15 Dec 2026).
// node scripts/passages/check-split.mjs   (reads public/city/extra.json and the road packs pk_o_*.txt)
import fs from 'fs';
import { splitPassages } from '../../src/passages.js';
const D = new URL( '../../public/city/', import.meta.url ).pathname;
const boxes = JSON.parse( fs.readFileSync( D + 'extra.json' ) ).passages.filter( b => b[ 0 ] !== 'P' && b.length <= 9 );
const ways = [];
for ( const f of fs.readdirSync( D ).filter( f => f.startsWith( 'pk_o_' ) ) ) for ( const line of fs.readFileSync( D + f, 'utf8' ).split( '\n' ) ) {

	if ( ! line ) continue;
	for ( const w of JSON.parse( line.split( '\t' )[ 1 ] ).w || [] ) if ( w[ 0 ] <= 3 && Array.isArray( w[ 7 ] ) ) ways.push( w );

}

const keep = [];
let split = 0;
for ( const b of boxes ) {

	if ( splitPassages( [ b ] ).length < 2 ) continue;
	split ++;
	const [ ox, oz, ux, uz, a0, a1, c0, c1 ] = b;
	const h = Math.min( - c0, c1 ), F = Math.max( - c0, c1 ), w = 2 * h + 1, sgn = c1 > - c0 ? 1 : - 1;
	let along = 0; // metres of car way running along the box (within 20 degrees) inside the gap
	for ( const way of ways ) {

		const P = way[ 7 ];
		for ( let k = 0; k + 3 < P.length; k += 2 ) {

			const dx = P[ k + 2 ] - P[ k ], dz = P[ k + 3 ] - P[ k + 1 ], L = Math.hypot( dx, dz );
			if ( L < 0.1 || Math.abs( ( dx * ux + dz * uz ) / L ) < 0.94 ) continue;
			const n = Math.ceil( L * 4 );
			for ( let i = 0; i < n; i ++ ) {

				const x = P[ k ] + dx * ( i + 0.5 ) / n, z = P[ k + 1 ] + dz * ( i + 0.5 ) / n;
				const a = ( x - ox ) * ux + ( z - oz ) * uz, c = ( - ( x - ox ) * uz + ( z - oz ) * ux ) * sgn;
				if ( a > a0 && a < a1 && c > h + 0.5 && c < F - w ) along += L / n;

			}

		}

	}

	console.log( b[ 0 ], b[ 1 ], 'box', ( a1 - a0 ).toFixed( 1 ), 'm long, car way along it in the gap', along.toFixed( 1 ), 'm' );
	if ( along > 0.5 * ( a1 - a0 ) ) keep.push( [ b[ 0 ], b[ 1 ] ] );

}

console.log( split, 'boxes split (those already in KEEP_WHOLE are not);', 'add to KEEP_WHOLE:', JSON.stringify( keep ) );
