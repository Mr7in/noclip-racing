// The link previews (Open Graph, 1200 x 630): the game's public/og.jpg and Polt's public/polt/og-et.jpg, og-en.jpg, drawn from
// scripts/og/og.html over the game's own loading picture and Polt's photo. Run: node scripts/og/build.mjs (needs playwright-core
// and Chrome, CHROME=/path). Raise ?v= where the pictures are linked after a change: chat apps keep a picture by its address.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const T = { html: 'text/html', css: 'text/css', webp: 'image/webp', woff2: 'font/woff2' };
// fonts.css names its files from the site's root (/fonts/...)
const srv = createServer( async ( q, r ) => { const p = q.url.split( '?' )[ 0 ]; try { const b = await readFile( '.' + ( p.startsWith( '/fonts/' ) ? '/public' + p : p ) ); r.setHeader( 'Content-Type', T[ p.split( '.' ).pop() ] || 'text/plain' ); r.end( b ); } catch { r.statusCode = 404; r.end(); } } ).listen( 8123 );
const b = await chromium.launch( { executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: [ '--no-sandbox', '--no-proxy-server' ] } );
for ( const [ k, f ] of [ [ 'game', 'public/og.jpg' ], [ 'polt-et', 'public/polt/og-et.jpg' ], [ 'polt-en', 'public/polt/og-en.jpg' ] ] ) {

	const p = await b.newPage( { viewport: { width: 1200, height: 630 } } );
	await p.goto( 'http://localhost:8123/scripts/og/og.html#' + k, { waitUntil: 'networkidle' } );
	await p.evaluate( () => document.fonts.ready );
	await p.screenshot( { path: f, type: 'jpeg', quality: 88 } );
	await p.close();

}
await b.close(); srv.close();
