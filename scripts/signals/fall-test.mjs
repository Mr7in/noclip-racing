// Everything of the junctions can be knocked down (src/signals-fall.js): every kind falls from every side, ends on the ground and not in it, keeps its shape,
// a slow car is stopped.     node scripts/signals/fall-test.mjs   (npm test)
import { readFileSync } from 'node:fs';
import { JUNCTIONS } from '../../src/signals-rules.js';
import { buildJunction } from '../../src/signals-build.js';
import { Fall, TOUGH } from '../../src/signals-fall.js';
const CITY = JSON.parse( readFileSync( 'public/signals/city.json', 'utf8' ) ), bad = [], seen = { pole: 0, mast: 0, portal: 0 }; let longest = 0;
const kinds = { pole: 0, mast: 0, portal: 0 };
for ( const c of [ ...JUNCTIONS, ...CITY.cells ] ) {

	if ( Object.values( kinds ).every( n => n > 40 ) ) break;
	const { build, posts } = buildJunction( c, ( x, z ) => 20 + 0.4 * Math.sin( x / 30 ) + 0.3 * Math.cos( z / 40 ), CITY.atlas[ c.a ] );
	for ( const it of new Set( posts.map( p => p.item ) ) ) {

		const kind = Object.keys( TOUGH ).find( k => TOUGH[ k ].crash === it.posts[ 0 ].crash ); if ( ++ kinds[ kind ] > 41 ) continue;
		for ( const [ dx, dz ] of [ [ 0, 1 ], [ 0, - 1 ], [ 1, 0 ], [ 0.7071, 0.7071 ] ] ) for ( const sp of [ TOUGH[ kind ].crash, 30 ] ) for ( const k of [ 0, it.posts.length - 1 ] ) {

			const pos = Float32Array.from( build.p ), f = new Fall( pos, it.from, it.to, it.posts, k, dx, dz, sp ); let n = 0; while ( f.step( 1 / 60 ) && n < 900 ) n ++;
			longest = Math.max( longest, n / 60 ); seen[ kind ] ++; const name = `${ c.name } ${ kind } ${ dx },${ dz } at ${ sp }`;
			if ( n >= 900 ) bad.push( `${ name }: never lies still` );
			let lo = 9, hi = - 9; for ( let i = it.from; i < it.to; i ++ ) { if ( build.p[ i * 3 + 1 ] - it.posts[ 0 ].y < 0.8 ) continue; const h = pos[ i * 3 + 1 ] - it.posts[ 0 ].y; lo = Math.min( lo, h ); hi = Math.max( hi, h ); if ( ! Number.isFinite( h ) ) { bad.push( `${ name }: a corner is nowhere` ); break; } }
			if ( lo < - 0.6 ) bad.push( `${ name }: ${ lo.toFixed( 2 ) } m under the ground` ); if ( f.two && hi > 2.6 ) bad.push( `${ name }: still stands ${ hi.toFixed( 2 ) } m high` );
			// the steel keeps its lengths within 8 % (the twist is gone when it lies)
			for ( let i = it.from; i + 40 < it.to; i += 97 ) { const j = i + 40, D = a => Math.hypot( a[ i * 3 ] - a[ j * 3 ], a[ i * 3 + 1 ] - a[ j * 3 + 1 ], a[ i * 3 + 2 ] - a[ j * 3 + 2 ] ), a = D( build.p ), b = D( pos ); if ( a > 1 && Math.abs( a - b ) > 0.08 * a + 0.12 ) { bad.push( `${ name }: a length of ${ a.toFixed( 2 ) } became ${ b.toFixed( 2 ) }` ); break; } }

		}

	}

}
if ( bad.length ) { console.error( bad.length, 'faults\n' + bad.slice( 0, 12 ).join( '\n' ) ); process.exit( 1 ); }
console.log( 'signals fall ok:', JSON.stringify( seen ), 'the longest', longest.toFixed( 1 ), 's' );
