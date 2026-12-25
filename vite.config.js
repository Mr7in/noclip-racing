import { resolve } from 'node:path';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
// two pages: the game (index.html) and the map faults list for the allow-listed accounts (map/dev/index.html, src/devmap.js)
// the loading screen's script stands inline in index.html: its hints work while the bundle is still loading (src/loadscreen.js)
const loadscreen = { name: 'loadscreen-inline', transformIndexHtml: { order: 'post', handler: h => h.replace( '<!-- loadscreen.js -->', () => {

	// the frame's page as a string inside a script: no </script> may stand in it
	const page = JSON.stringify( readFileSync( resolve( 'src/loadframe.html' ), 'utf8' ).replace( /<!--[^]*?-->\n/, '' ) ).replace( /<\/script/g, '<\\/script' );
	return '<script>' + readFileSync( resolve( 'src/loadscreen.js' ), 'utf8' ).replace( "/*FRAME*/''", () => page ) + '</script>';

} ) } };
// the version of the device's cache of built street chunks (src/bake.js): the map's version and a hash of the code and data a chunk is built from (src/, public/*.json, public/paint), so any change starts it afresh
const bakeVer = () => { const h = createHash( 'sha1' ); for ( const d of [ 'src', 'public', 'public/paint' ] ) for ( const f of readdirSync( resolve( d ) ).sort() ) if ( /\.(js|json)$|^rail\.bin$/.test( f ) ) h.update( f ).update( readFileSync( resolve( d, f ) ) ); return JSON.parse( readFileSync( resolve( 'scripts/city.json' ), 'utf8' ) ).version + '.' + h.digest( 'hex' ).slice( 0, 10 ); };
// the versions of the map's files and of the models, in their addresses (src/ver.js; public/_headers keeps both folders for a week): the
// map by city.json (its version and additions), the models by their contents
const cityVer = () => createHash( 'sha1' ).update( readFileSync( resolve( 'scripts/city.json' ) ) ).digest( 'hex' ).slice( 0, 10 );
const modelsVer = () => { const h = createHash( 'sha1' ), dir = d => { for ( const f of readdirSync( d ).sort() ) { const p = resolve( d, f ); if ( statSync( p ).isDirectory() ) dir( p ); else h.update( f ).update( readFileSync( p ) ); } }; if ( existsSync( 'public/models' ) ) dir( resolve( 'public/models' ) ); return h.digest( 'hex' ).slice( 0, 10 ); };
// what World.init and Game.load ask for one after the other is on its way while the game's code still loads (23 Dec 2026)
const early = v => ( { name: 'early-data', transformIndexHtml: ( h, ctx ) => ctx.path !== '/index.html' ? [] : [ ...[ 'manifest.json', 'coarse.bin', 'extra.json', 'game.json' ].map( f => './city/' + f + '?v=' + v ), './sea-shallows.json', './terrain-crisp.json', './terrain-edges.bin', './harbour.json' ].map( href => ( { tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: 'anonymous', href }, injectTo: 'head' } ) ) } );
export default ( { command } ) => ( { define: { __CITY_VER__: JSON.stringify( command === 'build' ? cityVer() : 'dev' ), __MODELS_VER__: JSON.stringify( command === 'build' ? modelsVer() : 'dev' ), __BAKE_VER__: JSON.stringify( command === 'build' ? bakeVer() : 'dev' ) }, plugins: [ loadscreen, early( command === 'build' ? cityVer() : 'dev' ) ], base: './', build: { target: 'es2020', chunkSizeWarningLimit: 2000, rollupOptions: { input: { main: resolve( 'index.html' ), dev: resolve( 'map/dev/index.html' ) } } } } );
