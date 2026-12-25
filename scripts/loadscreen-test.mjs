// The loading screen's hints and pictures (src/loadscreen.js): 53 hints in both languages, every {key} is a real action with the
// default key the hint shows before the bundle is in, Martin's wording rules, every picture there in both sizes.
import { readFileSync, existsSync } from 'node:fs';
const page = readFileSync( 'src/loadframe.html', 'utf8' ), host = readFileSync( 'src/loadscreen.js', 'utf8' );
const noop = () => {}, win = {}, sandbox = { window: win, parent: { postMessage: noop }, addEventListener: noop, matchMedia: () => ( { matches: false } ), document: { getElementById: () => ( { addEventListener: noop, children: [] } ) } };
new Function( ...Object.keys( sandbox ), page.split( '<script>' )[ 1 ].split( '</script>' )[ 0 ] )( ...Object.values( sandbox ) );
const { TIPS: tips, KEYS: keys } = win.hints, pics = new Function( host.slice( host.indexOf( 'const PICS' ), host.indexOf( 'const NEAR' ) ) + 'return PICS;' )(), bad = [];
for ( const id in keys ) if ( ! host.includes( `'${id}'` ) ) bad.push( 'loadscreen.js sends no name for {' + id + '}' );
if ( ! host.includes( "/*FRAME*/''" ) ) bad.push( 'loadscreen.js: the place for the frame is gone' );
if ( tips.length !== 53 ) bad.push( `${tips.length} hints, not 53` );
const ctl = readFileSync( 'src/controls.js', 'utf8' ), NAME = { Space: 'Tühik', ShiftLeft: 'Shift' };
const ids = new Set();
for ( const p of tips ) for ( const s of [ ...p.h, p.et, p.en, ...( p.m || [] ) ] ) {

	if ( ! s ) bad.push( 'empty text: ' + p.et );
	if ( /[·—–]/.test( s ) || /\btase/i.test( s ) ) bad.push( 'wording: ' + s );
	if ( s.length > 135 ) bad.push( `long (${s.length}): ` + s );
	for ( const m of s.matchAll( /\{(\w+)\}/g ) ) ids.add( m[ 1 ] );

}
for ( const p of tips ) if ( /\{/.test( p.et ) && p.m === undefined ) bad.push( 'a key on a touch screen: ' + p.et );
for ( const id of ids ) {

	const m = ctl.match( new RegExp( `id: '${id}',.*?key: \\[ '(\\w*)'` ) ), want = m && ( NAME[ m[ 1 ] ] || m[ 1 ].replace( 'Key', '' ) );
	if ( ! m || keys[ id ] !== want ) bad.push( `key ${id}: ${keys[ id ]}, controls.js has ${want}` );

}
if ( pics.length !== 17 ) bad.push( `${pics.length} pictures, not 17` );
for ( const q of pics ) for ( const f of [ '', '-s' ] ) if ( ! existsSync( `public/loading/${q[ 0 ]}${f}.webp` ) ) bad.push( 'no picture ' + q[ 0 ] + f );
if ( bad.length ) { console.error( 'loadscreen-test:\n' + bad.join( '\n' ) ); process.exit( 1 ); }
console.log( `loadscreen-test: ${tips.length} hints, ${ids.size} keys, ${pics.length} pictures` );
