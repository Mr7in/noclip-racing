import * as THREE from 'three';

// Big textures to the graphics card a strip at a time (8 Dec 2026).
//
// Measured on Martin's desktop (RTX 4060, Chrome, D3D11): one facade photo page of 2048 x 2048 took 20..24 ms to upload,
// all on the frame it was first drawn. Driving at 144 km/h a page came every second or two: those were the 21..35 ms
// frames of the drive. Here the texture's storage is made once (all levels), the photo goes up in strips of 256 rows
// (WebGL 2 takes a sub-rectangle of an image with UNPACK_SKIP_ROWS: 1..3 ms a strip), a frame apart, and the GPU makes
// the mip levels itself on the next frame (generateMipmap, 1 ms). Not with createImageBitmap crops or resizes: those of an
// ImageBitmap run on the main thread (a resize was 16 ms). The game gets the finished texture as an ExternalTexture:
// three.js only binds it. The caller must free it with `freeTexture` (three.js does not delete a texture it did not make).

const STRIP_BYTES = 2.2e6;

let ext = null;
function aniso( gl ) { if ( ext === null ) ext = gl.getExtension( 'EXT_texture_filter_anisotropic' ) || false; return ext; }

// img: an ImageBitmap (sRGB colours); next: () => Promise that resolves on the next frame; alive: () => false to stop
export async function uploadGradually( renderer, img, { anisotropy = 8, next, alive = () => true } ) {

	const gl = renderer.getContext(), st = renderer.state;
	const w = img.width, h = img.height;
	const levels = Math.floor( Math.log2( Math.max( w, h ) ) ) + 1;
	const tex = gl.createTexture();
	const bind = () => st.bindTexture( gl.TEXTURE_2D, tex, gl.TEXTURE0 );
	bind();
	gl.texStorage2D( gl.TEXTURE_2D, levels, gl.SRGB8_ALPHA8, w, h );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
	const a = aniso( gl );
	if ( a ) gl.texParameterf( gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, Math.min( anisotropy, renderer.capabilities.getMaxAnisotropy() ) );
	const t = new THREE.ExternalTexture( tex );
	t.userData.gl = tex;
	const rows = Math.max( 16, Math.floor( STRIP_BYTES / ( w * 4 ) ) );
	try {

		for ( let y = 0; y < h; y += rows ) {

			if ( ! alive() ) { freeTexture( renderer, t ); return null; }
			const n = Math.min( rows, h - y );
			bind();
			// always through renderer.state: three.js keeps its own copy of these switches and skips a call that changes nothing. Set
			// behind its back, the next canvas texture went up unflipped: the Circle K signs stood on their heads (22 Dec 2026)
			st.pixelStorei( gl.UNPACK_FLIP_Y_WEBGL, false );
			st.pixelStorei( gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false );
			st.pixelStorei( gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE );
			st.pixelStorei( gl.UNPACK_ALIGNMENT, 4 );
			st.pixelStorei( gl.UNPACK_SKIP_ROWS, y );
			gl.texSubImage2D( gl.TEXTURE_2D, 0, 0, y, w, n, gl.RGBA, gl.UNSIGNED_BYTE, img );
			st.pixelStorei( gl.UNPACK_SKIP_ROWS, 0 );
			await next();

		}

		if ( ! alive() ) { freeTexture( renderer, t ); return null; }
		bind();
		gl.generateMipmap( gl.TEXTURE_2D );

	} catch ( e ) { st.pixelStorei( gl.UNPACK_SKIP_ROWS, 0 ); freeTexture( renderer, t ); throw e; }

	return t;

}

// Photo pages packed as BC1 (25 Dec 2026): 2048 x 1548 is 17 MB as RGBA with its mip levels, 2.1 MB so. In the old town 208 pages
// stand within reach at Täis, 3.25 GB: Chrome's graphics process ran out of memory and took the game down (performance.md, "Out of
// memory: the photo pages"). Decoded and packed in two workers (src/bc1-worker.js), all levels ready. null = not on this device (phones'
// chips have no BC1) or it failed: the caller goes the old way.
let packers = null, packId = 0; const packWait = new Map();
function s3tc( gl ) { const e = gl.getExtension( 'WEBGL_compressed_texture_s3tc_srgb' ); return e && typeof OffscreenCanvas !== 'undefined' && ! /[?&]nobc\b/.test( location.search ) ? e : null; }
export async function uploadPacked( renderer, blob, { width = 0, height = 0, anisotropy = 8, next, alive = () => true } ) {

	const gl = renderer.getContext(), st = renderer.state, x = s3tc( gl );
	if ( ! x || packers === false ) return null;
	if ( ! packers ) try {

		packers = [ 0, 1 ].map( () => new Worker( new URL( './bc1-worker.js', import.meta.url ), { type: 'module' } ) );
		for ( const w of packers ) {

			w.onmessage = e => { const f = packWait.get( e.data.id ); packWait.delete( e.data.id ); if ( f ) f( e.data ); };
			w.onerror = () => { packers = false; for ( const f of packWait.values() ) f( { error: 'worker' } ); packWait.clear(); };

		}

	} catch { packers = false; return null; }

	const id = ++ packId, r = await new Promise( ok => { packWait.set( id, ok ); packers[ id & 1 ].postMessage( { id, blob, w: width, h: height } ); } );
	if ( r.error ) return null;
	await next();
	if ( ! alive() ) return null;
	const tex = gl.createTexture(), F = x.COMPRESSED_SRGB_S3TC_DXT1_EXT, a = aniso( gl );
	st.bindTexture( gl.TEXTURE_2D, tex, gl.TEXTURE0 );
	gl.texStorage2D( gl.TEXTURE_2D, r.levels.length, F, r.w, r.h );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
	if ( a ) gl.texParameterf( gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, Math.min( anisotropy, renderer.capabilities.getMaxAnisotropy() ) );
	let bytes = 0;
	r.levels.forEach( ( l, i ) => { gl.compressedTexSubImage2D( gl.TEXTURE_2D, i, 0, 0, Math.max( 1, r.w >> i ), Math.max( 1, r.h >> i ), F, l ); bytes += l.length; } );
	const t = new THREE.ExternalTexture( tex );
	t.userData.gl = tex; t.userData.bytes = bytes;
	return t;

}

export function freeTexture( renderer, t ) {

	if ( ! t || ! t.userData.gl ) return;
	renderer.getContext().deleteTexture( t.userData.gl );
	t.userData.gl = null; t.sourceTexture = null;
	t.dispose();

}
