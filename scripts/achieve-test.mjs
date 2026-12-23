// The achievements' list and icons hold together (src/achieve-list.js, src/achieve-icons.js; .claude/rules/achievements.md).
import { readFileSync } from 'node:fs';
import { ACH, GROUPS } from '../src/achieve-list.js';
import { DONE, doneText } from '../src/achieve-done.js';
import { ICON_N, iconInner } from '../src/achieve-icons.js';
import { SHAPES, OWN_SHAPES, decode, encode } from '../src/emblem.js';
const bad = [], ok = ( v, m ) => { if ( ! v ) bad.push( m ); };
const src = readFileSync( new URL( '../src/achievements.js', import.meta.url ), 'utf8' ), all = src + [ 'main', 'modes', 'career', 'raceway', 'airport' ].map( f => readFileSync( new URL( `../src/${f}.js`, import.meta.url ), 'utf8' ) ).join( '\n' );
ACH.forEach( ( a, i ) => {

	ok( a.n === i + 1, `number ${a.n} at place ${i + 1}` );
	for ( const k of [ 'name', 'en', 'what', 'whatEn', 'src' ] ) ok( a[ k ], `${a.n}: no ${k}` );
	ok( a.tiers.length === 1 || a.tiers.length === 3, `${a.n}: ${a.tiers.length} tiers` );
	const T = a.tiers.filter( Number.isFinite ); for ( let k = 1; k < T.length; k ++ ) ok( a.low ? T[ k ] < T[ k - 1 ] : T[ k ] > T[ k - 1 ], `${a.n}: tiers out of order` );
	const s = a.src.replace( '=', '' ); // something has to count it
	ok( a.src[ 0 ] === '=' ? new RegExp( `d\\.${s}\\b` ).test( src ) : new RegExp( `'${s}'|\\.${s} = ` ).test( all ), `${a.n}: nothing counts ${a.src}` );
	for ( const q of [ 'et', 'en' ] ) { // what the notice says was done (achieve-done.js)

		const d = ( DONE.get( a.n ) || {} )[ q ]; ok( d && ! /[—·]/.test( d ), `${a.n}: no text for what was done (${q})` );
		if ( d ) ok( doneText( a.n, 1, q === 'en' ).whole === ( a.tiers.length === 1 ), `${a.n}: a whole sentence is for one-offs only (${q})` );

	}
	ok( ! /[—·]/.test( a.name + a.what + a.en + a.whatEn ), `${a.n}: a dash or a middle dot` );

} );
ok( DONE.size === ACH.length, `${DONE.size} texts of what was done for ${ACH.length} achievements` );
ok( new Set( ACH.map( a => a.src ) ).size === ACH.length, 'a counter used twice' );
ok( GROUPS.reduce( ( s, g ) => s + g.items.length, 0 ) === ACH.length, 'the groups do not hold every achievement once' );
ok( ICON_N === ACH.length, `${ICON_N} icons for ${ACH.length} achievements` );
for ( let n = 1; n <= ICON_N; n ++ ) ok( iconInner( n ) && ! /undefined|NaN/.test( iconInner( n ) ), `icon ${n}` );
ok( SHAPES.length === OWN_SHAPES + ICON_N, 'emblem shapes' );
const code = `${SHAPES.length - 1},128,128,90,0,f5b041,0`; ok( encode( decode( code ) || [] ) === code, 'an emblem with the last shape does not survive' );
const w = readFileSync( new URL( '../worker/index.js', import.meta.url ), 'utf8' ); ok( w.includes( `m[ 1 ] < ${SHAPES.length} ` ), 'worker emblemOk: the number of shapes' ); ok( w.includes( `ACH_N = ${ACH.length}` ), 'worker ACH_N' );
if ( bad.length ) { console.error( 'achievements:\n  ' + bad.join( '\n  ' ) ); process.exit( 1 ); }
console.log( `achievements ok: ${ACH.length}, icons and groups match` );
