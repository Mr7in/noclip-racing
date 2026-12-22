// TRIAL (22 Dec 2026): the benchmark route's baked street surfaces (public/bake, src/bake.js) drawn by three's WebGLRenderer or its WebGPURenderer,
// the same meshes, plain materials, the same camera ride. /proov/webgpu.html?r=webgl | webgpu [&merge=1: one mesh a material for the whole route]
// Measures what the renderer costs on the CPU a frame (the time inside render()), the frame pace and the draw calls. Not the game.
import * as THREE from 'three/webgpu';
const Q = new URLSearchParams( location.search ), MODE = Q.get( 'r' ) || 'webgl', MERGE = Q.has( 'merge' ), SECS = + Q.get( 's' ) || 40, o = document.getElementById( 'o' );
const COL = { asphalt: 0x3a3c40, parking: 0x44464a, walk: 0x8d8a84, paving: 0x9a958c, cobble: 0x77726a, gravel: 0x8f8672, sand: 0xc2b48a, turf: 0x4c7a3a, kerb: 0xa9a9a4, mark: 0xf2f2ee, iron: 0x2a2a2c, rail: 0x55585c, sleeper: 0x5a4a3a, tunnel: 0x666, tunpanel: 0x999, tunlamp: 0xffe, rwall: 0x8a857c, wear: 0x2c2d30, pae: 0xb8ad94, verge: 0x8a8068 };
const TYPES = { Float32Array, Uint32Array, Uint16Array };
async function chunk( key ) {

	const buf = await ( await fetch( '/bake/' + key + '.bin' ) ).arrayBuffer(), dv = new DataView( buf ), n = dv.getUint32( 4, true );
	const head = JSON.parse( new TextDecoder().decode( new Uint8Array( buf, 8, n ) ) ), base = 8 + Math.ceil( n / 8 ) * 8, t = v => new TYPES[ v.$t ]( buf, base + v.o, v.n );
	const out = {}; for ( const k in head.B ) out[ k ] = { p: t( head.B[ k ].p ), uv: t( head.B[ k ].uv ), i: t( head.B[ k ].i ) }; return out;

}
const canvas = document.getElementById( 'c' );
const renderer = MODE === 'webgpu' ? new THREE.WebGPURenderer( { canvas, antialias: true, powerPreference: 'high-performance' } ) : new THREE.WebGPURenderer( { canvas, antialias: true, forceWebGL: true, powerPreference: 'high-performance' } );
// (forceWebGL: three's own WebGL 2 backend under the same renderer; ?r=classic takes the old WebGLRenderer the game uses today)
let R = renderer;
if ( MODE === 'classic' ) { const T = await import( 'three' ); R = new T.WebGLRenderer( { canvas, antialias: true, powerPreference: 'high-performance' } ); }
else await renderer.init();
const T3 = MODE === 'classic' ? await import( 'three' ) : THREE;
const scene = new T3.Scene(); scene.background = new T3.Color( 0x7fb2e6 ); scene.fog = new T3.Fog( 0xbcd3ea, 300, 1100 );
scene.add( new T3.HemisphereLight( 0xcfe2ff, 0x4a4a40, 1.6 ) ); const sun = new T3.DirectionalLight( 0xffffff, 2.5 ); sun.position.set( 0.2, 0.8, 0.56 ); scene.add( sun );
const cam = new T3.PerspectiveCamera( 60, 1, 0.5, 1200 );
const size = () => { const w = innerWidth, h = innerHeight; R.setPixelRatio( Math.min( devicePixelRatio, 2 ) ); R.setSize( w, h, false ); cam.aspect = w / h; cam.updateProjectionMatrix(); }; size(); addEventListener( 'resize', size );
const keys = await ( await fetch( '/bake/index.json' ) ).json(), mats = {}, mat = k => mats[ k ] || ( mats[ k ] = new T3.MeshLambertMaterial( { color: COL[ k ] || 0x888888 } ) );
let tris = 0, meshes = 0; const all = {};
for ( let a = 0; a < keys.length; a += 8 ) {

	const part = await Promise.all( keys.slice( a, a + 8 ).map( chunk ) ); o.textContent = 'laen ' + Math.min( keys.length, a + 8 ) + ' / ' + keys.length;
	for ( const C of part ) for ( const k in C ) {

		const g = new T3.BufferGeometry(); g.setAttribute( 'position', new T3.BufferAttribute( C[ k ].p, 3 ) ); g.setAttribute( 'uv', new T3.BufferAttribute( C[ k ].uv, 2 ) );
		g.setIndex( new T3.BufferAttribute( C[ k ].p.length / 3 > 65535 ? C[ k ].i : new Uint16Array( C[ k ].i ), 1 ) ); g.computeVertexNormals(); tris += C[ k ].i.length / 3;
		if ( MERGE ) ( all[ k ] || ( all[ k ] = [] ) ).push( g ); else { g.computeBoundingSphere(); scene.add( new T3.Mesh( g, mat( k ) ) ); meshes ++; }

	}

}
if ( MERGE ) { const { mergeGeometries } = await import( 'three/addons/utils/BufferGeometryUtils.js' ); for ( const k in all ) { const L = all[ k ].map( g => { if ( g.index.array instanceof Uint16Array ) g.setIndex( new T3.BufferAttribute( new Uint32Array( g.index.array ), 1 ) ); return g; } ); scene.add( new T3.Mesh( mergeGeometries( L ), mat( k ) ) ); meshes ++; } }
const route = await ( await fetch( '/src/bench-route.json' ) ).json(), P = []; for ( let i = 0; i < route.length; i += 2 ) P.push( [ route[ i ], route[ i + 1 ] ] );
const L = [ 0 ]; for ( let i = 1; i < P.length; i ++ ) L.push( L[ i - 1 ] + Math.hypot( P[ i ][ 0 ] - P[ i - 1 ][ 0 ], P[ i ][ 1 ] - P[ i - 1 ][ 1 ] ) );
const at = s => { s = Math.max( 0, Math.min( L[ L.length - 1 ] - 0.01, s ) ); let i = 1; while ( L[ i ] < s ) i ++; const u = ( s - L[ i - 1 ] ) / ( L[ i ] - L[ i - 1 ] ); return [ P[ i - 1 ][ 0 ] + ( P[ i ][ 0 ] - P[ i - 1 ][ 0 ] ) * u, P[ i - 1 ][ 1 ] + ( P[ i ][ 1 ] - P[ i - 1 ][ 1 ] ) * u ]; };
// the ground's height under the route: the mean height of the nearest asphalt is not at hand here, so the camera rides 14 m over sea level + 6 (Sõpruse pst lies at 12..30 m)
const med = a => { const b = [ ...a ].sort( ( x, y ) => x - y ); return b.length ? b[ b.length >> 1 ] : 0; }, pct = ( a, q ) => { const b = [ ...a ].sort( ( x, y ) => x - y ); return b.length ? b[ Math.min( b.length - 1, Math.floor( b.length * q ) ) ] : 0; };
const cpu = [], gap = [], calls = []; let t0 = 0, last = 0, frames = 0, done = false;
function frame( now ) {

	if ( done ) return; requestAnimationFrame( frame );
	if ( ! t0 ) { t0 = now; last = now; return; }
	const t = ( now - t0 ) / 1000, s = ( t / SECS ) * L[ L.length - 1 ], [ x, z ] = at( s ), [ x2, z2 ] = at( s + 40 );
	cam.position.set( x, 45, z ); cam.lookAt( x2, 20, z2 );
	const a = performance.now(); R.render( scene, cam ); const b = performance.now();
	if ( t > 2 ) { cpu.push( b - a ); gap.push( now - last ); const I = R.info.render; calls.push( I.drawCalls !== undefined ? I.drawCalls : I.calls ); } last = now; frames ++;
	if ( t >= SECS ) { done = true; const fps = 1000 / ( gap.reduce( ( p, c ) => p + c, 0 ) / gap.length );
		const res = { mode: MODE + ( MERGE ? '+merge' : '' ), backend: R.backend ? ( R.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2 (three uus)' ) : 'WebGL2 (three vana, mängus praegu)', meshes, tris: Math.round( tris ), drawCalls: Math.round( med( calls ) ), cpuRenderMs: + med( cpu ).toFixed( 2 ), cpuRenderP99: + pct( cpu, 0.99 ).toFixed( 2 ), fps: + fps.toFixed( 1 ), low1: + ( 1000 / pct( gap, 0.99 ) ).toFixed( 1 ), px: canvas.width + 'x' + canvas.height };
		window.__res = res; o.innerHTML = Object.entries( res ).map( ( [ k, v ] ) => k + ': ' + v ).join( '\n' ) + '\n\n<a href="?r=classic">vana WebGL</a>  <a href="?r=webgl">uus WebGL</a>  <a href="?r=webgpu">WebGPU</a>  <a href="?r=webgpu&merge=1">WebGPU liidetud</a>  <a href="?r=classic&merge=1">vana WebGL liidetud</a>'; }
	else if ( frames % 30 === 0 ) o.textContent = MODE + '  ' + t.toFixed( 0 ) + ' / ' + SECS + ' s   render() ' + med( cpu.slice( - 60 ) ).toFixed( 2 ) + ' ms';

}
requestAnimationFrame( frame );
