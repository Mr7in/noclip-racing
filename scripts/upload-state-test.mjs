// No code sets the WebGL upload switches (UNPACK_FLIP_Y_WEBGL ...) behind three.js' back: renderer.state.pixelStorei keeps a copy and
// skips a call that changes nothing, so a raw gl.pixelStorei leaves later signs upside down. Run: node scripts/upload-state-test.mjs (npm test)
import { readdirSync, readFileSync } from 'fs';
const dir = new URL( '../src/', import.meta.url ), bad = [];
for ( const f of readdirSync( dir, { recursive: true } ) ) if ( f.endsWith( '.js' ) ) readFileSync( new URL( f, dir ), 'utf8' ).split( '\n' ).forEach( ( l, i ) => { if ( /\bgl\.pixelStorei\(/.test( l ) ) bad.push( `src/${f}:${i + 1}` ); } );
if ( bad.length ) { console.log( 'FAIL raw gl.pixelStorei, use renderer.state.pixelStorei:', bad.join( ', ' ) ); process.exit( 1 ); }
console.log( 'ok   upload switches only through renderer.state' );
