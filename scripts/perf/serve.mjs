// serve.mjs DIR PORT: a built game (vite build --outDir DIR) on its own port, with /api passed on to the live site so the
// photo facades and the map's packs load as they do there. For the before / after shots (scripts/perf/shots.py): vite
// lets only one of its own commands run in a project at a time, and editing a source file reloads a dev page.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
const DIR = process.argv[ 2 ], PORT = + process.argv[ 3 ] || 4190, LIVE = process.env.LIVE || 'https://tallinn.racing';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.ico': 'image/x-icon' };
createServer( async ( req, res ) => {

	const u = new URL( req.url, 'http://x' );
	// the map (public/city) is built by hand and not in git: a clone without it takes it from the live site too
	if ( u.pathname.startsWith( '/api/' ) || ( u.pathname.startsWith( '/city/' ) && ! existsSync( join( DIR, u.pathname ) ) ) ) {

		try {

			if ( req.method !== 'GET' ) { res.writeHead( 204 ); res.end(); return; }
			const r = await fetch( LIVE + u.pathname + u.search );
			res.writeHead( r.status, { 'content-type': r.headers.get( 'content-type' ) || 'application/octet-stream', 'cache-control': 'max-age=86400' } );
			res.end( Buffer.from( await r.arrayBuffer() ) );

		} catch { res.writeHead( 502 ); res.end(); }
		return;

	}

	let f = join( DIR, normalize( decodeURIComponent( u.pathname ) ).replace( /^(\.\.[/\\])+/, '' ) );
	if ( existsSync( f ) && statSync( f ).isDirectory() ) f = join( f, 'index.html' );
	if ( ! existsSync( f ) ) { res.writeHead( 404 ); res.end(); return; }
	res.writeHead( 200, { 'content-type': TYPES[ extname( f ) ] || 'application/octet-stream', 'content-length': statSync( f ).size, 'access-control-allow-origin': '*' } );
	createReadStream( f ).pipe( res );

} ).listen( PORT, '127.0.0.1', () => console.log( 'serving', DIR, 'on', PORT ) );
