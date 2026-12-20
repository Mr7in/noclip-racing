import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
// two pages: the game (index.html) and the map faults list for the allow-listed accounts (map/dev/index.html, src/devmap.js)
// the loading screen's script stands inline in index.html: its hints work while the bundle is still loading (src/loadscreen.js)
const loadscreen = { name: 'loadscreen-inline', transformIndexHtml: { order: 'post', handler: h => h.replace( '<!-- loadscreen.js -->', () => {

	// the frame's page as a string inside a script: no </script> may stand in it
	const page = JSON.stringify( readFileSync( resolve( 'src/loadframe.html' ), 'utf8' ).replace( /<!--[^]*?-->\n/, '' ) ).replace( /<\/script/g, '<\\/script' );
	return '<script>' + readFileSync( resolve( 'src/loadscreen.js' ), 'utf8' ).replace( "/*FRAME*/''", () => page ) + '</script>';

} ) } };
export default { plugins: [ loadscreen ], base: './', build: { target: 'es2020', chunkSizeWarningLimit: 2000, rollupOptions: { input: { main: resolve( 'index.html' ), dev: resolve( 'map/dev/index.html' ) } } } };
