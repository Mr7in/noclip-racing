import { resolve } from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
// two pages: the game (index.html) and the map faults list for the allow-listed accounts (map/dev/index.html, src/devmap.js)
// the loading screen's script stands inline in index.html: its hints work while the bundle is still loading (src/loadscreen.js)
const loadscreen = { name: 'loadscreen-inline', transformIndexHtml: { order: 'post', handler: h => h.replace( '<!-- loadscreen.js -->', () => {

	// the frame's page as a string inside a script: no </script> may stand in it
	const page = JSON.stringify( readFileSync( resolve( 'src/loadframe.html' ), 'utf8' ).replace( /<!--[^]*?-->\n/, '' ) ).replace( /<\/script/g, '<\\/script' );
	return '<script>' + readFileSync( resolve( 'src/loadscreen.js' ), 'utf8' ).replace( "/*FRAME*/''", () => page ) + '</script>';

} ) } };
// the version of the device's cache of built street chunks (src/bake.js): the map's version and a hash of the code and data a chunk is built from (src/, public/*.json, public/paint), so any change starts it afresh
const bakeVer = () => { const h = createHash( 'sha1' ); for ( const d of [ 'src', 'public', 'public/paint' ] ) for ( const f of readdirSync( resolve( d ) ).sort() ) if ( /\.(js|json)$/.test( f ) ) h.update( f ).update( readFileSync( resolve( d, f ) ) ); return JSON.parse( readFileSync( resolve( 'scripts/city.json' ), 'utf8' ) ).version + '.' + h.digest( 'hex' ).slice( 0, 10 ); };
export default ( { command } ) => ( { define: { __BAKE_VER__: JSON.stringify( command === 'build' ? bakeVer() : 'dev' ) }, plugins: [ loadscreen ], base: './', build: { target: 'es2020', chunkSizeWarningLimit: 2000, rollupOptions: { input: { main: resolve( 'index.html' ), dev: resolve( 'map/dev/index.html' ) } } } } );
