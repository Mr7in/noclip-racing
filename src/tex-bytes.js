// tex-bytes.js : a canvas goes to an sRGB texture as bytes, not as a canvas (Windows / Direct3D).
//
// Measured on Martin's desktop (RTX 4060, Chrome on Direct3D 11, 25 Dec 2026, in the game's own page, each upload followed by a read that waits
// for the graphics process):
//     2D canvas  -> RGBA8 texture          2048 x 2048    1 ms      (copied on the card)
//     2D canvas  -> SRGB8_ALPHA8 texture   1024 x 1024   12..90 ms  2048 x 2048   50..220 ms   4096 x 4096   200..800 ms
//     the same canvas as bytes (getImageData) -> SRGB8_ALPHA8          2048 x 2048    6 ms of JS + 3 ms
//     a decoded picture (ImageBitmap of a file) -> SRGB8_ALPHA8        2048 x 2048    6 ms of JS + 2 ms
// For an sRGB texture Chrome cannot copy a canvas on the card: the graphics process reads the canvas back and stands still meanwhile, the longer
// the busier the card is. The page's JS sees none of it (texSubImage2D returns in 0.1 ms): these were benchmark hitches whose cause read "?",
// 0.1..0.7 s with a few ms of script. Every colour texture painted on a canvas goes that way (three.js CanvasTexture with an sRGB colour space):
// shop boards (1024 x up to 4096 a cell, ten in the centre of the long drive), number plates, signs, 154 uploads and 49 megapixels in one drive.
//
// Here the two WebGL calls three.js makes for such a texture are watched: when the source is a canvas with a 2D context and the texture is an
// sRGB one, the canvas's pixels are read in the page (a few ms, in the frame's own account, where the tools can see them) and sent as bytes.
// The result is the same picture: checked texel by texel on that card with every setting of flip-Y and premultiplied alpha (at most 1/255 apart
// with premultiply on, which the game does not use).
// And the canvases themselves (cpuCanvases): a 2D canvas that is not on the page when its context is asked for (every canvas the game paints a
// texture on) gets `willReadFrequently`, which keeps its pixels in the page's own memory instead of on the card. Painting is done by the
// processor then (a shop board cell of 1024 x 4096 with its text: 3..5 ms), and nothing has to come back from the card to become a texture.
// Measured on the same card through the game's renderer, a fresh canvas texture's first drawn frame:
//     as it was                       1024 x 4096   0.5 ms of JS + 450 ms standing     2048 x 2048   300 ms     1024 x 1024   107 ms
//     processor canvas, sent as bytes 1024 x 4096   13..24 ms of JS + 8..18 ms         2048 x 2048   14..17 + 5..17 ms      1024 x 1024   4 + 9 ms
// Only where the slow path was measured: a Direct3D renderer. Canvases over 9 megapixels are left as they are (reading 4096 x 4096 back in the
// page is 0.4 s itself).
const MOST = 9.5e6;

export function canvasAsBytes( renderer ) {

	const gl = renderer.getContext();
	let name = ''; try { const e = gl.getExtension( 'WEBGL_debug_renderer_info' ); name = String( e ? gl.getParameter( e.UNMASKED_RENDERER_WEBGL ) : gl.getParameter( gl.RENDERER ) ); } catch { /* */ }
	const stats = { on: ( /Direct3D/i.test( name ) || /[?&]texbytes\b/.test( location.search ) ) && typeof gl.texStorage2D === 'function', n: 0, mp: 0, ms: 0, cpu: 0 }; // (?texbytes: the test browser, which has no Direct3D)
	if ( ! stats.on ) return stats;
	const srgb = new WeakSet(); // textures whose storage is an sRGB format
	const isS = f => f === gl.SRGB8_ALPHA8 || f === gl.SRGB8;
	const isCanvas = s => !! s && ( ( typeof HTMLCanvasElement !== 'undefined' && s instanceof HTMLCanvasElement ) || ( typeof OffscreenCanvas !== 'undefined' && s instanceof OffscreenCanvas ) ) && s.width * s.height <= MOST && s.width > 0 && s.height > 0;
	const bound = () => { try { return gl.getParameter( gl.TEXTURE_BINDING_2D ); } catch { return null; } };
	const mark = f => { const t = bound(); if ( t ) { if ( isS( f ) ) srgb.add( t ); else srgb.delete( t ); } };
	// the canvas's pixels, or null when it is not a 2D canvas (a WebGL canvas answers null to getContext( '2d' ))
	const bytes = c => { try { const a = performance.now(), x = c.getContext( '2d' ); if ( ! x || ! x.getImageData ) return null; const d = x.getImageData( 0, 0, c.width, c.height ).data; stats.n ++; stats.mp += c.width * c.height / 1e6; stats.ms += performance.now() - a; return d; } catch { return null; } };

	// texture canvases live in the page's memory (see the head)
	const patch = C => {

		if ( ! C || ! C.prototype || ! C.prototype.getContext ) return;
		const get = C.prototype.getContext;
		C.prototype.getContext = function ( type, opt ) {

			if ( type === '2d' && ! this.isConnected && ( ! opt || opt.willReadFrequently === undefined ) ) { stats.cpu ++; return get.call( this, type, Object.assign( {}, opt, { willReadFrequently: true } ) ); }
			return get.apply( this, arguments );

		};

	};
	patch( typeof HTMLCanvasElement !== 'undefined' ? HTMLCanvasElement : null ); patch( typeof OffscreenCanvas !== 'undefined' ? OffscreenCanvas : null );

	const st = gl.texStorage2D;
	gl.texStorage2D = function ( target, levels, format ) { if ( target === gl.TEXTURE_2D ) mark( format ); return st.apply( this, arguments ); };
	const ti = gl.texImage2D;
	gl.texImage2D = function ( target, level, format, a, b, src ) {

		if ( target === gl.TEXTURE_2D && level === 0 ) mark( format );
		// ( target, level, internalformat, format, type, source )
		if ( arguments.length === 6 && target === gl.TEXTURE_2D && isS( format ) && a === gl.RGBA && b === gl.UNSIGNED_BYTE && isCanvas( src ) ) { const d = bytes( src ); if ( d ) return ti.call( this, target, level, format, src.width, src.height, 0, a, b, d ); }
		return ti.apply( this, arguments );

	};
	const ts = gl.texSubImage2D;
	gl.texSubImage2D = function ( target, level, x, y, a, b, src ) {

		// ( target, level, xoffset, yoffset, format, type, source )
		if ( arguments.length === 7 && target === gl.TEXTURE_2D && a === gl.RGBA && b === gl.UNSIGNED_BYTE && isCanvas( src ) ) { const t = bound(); if ( t && srgb.has( t ) ) { const d = bytes( src ); if ( d ) return ts.call( this, target, level, x, y, src.width, src.height, a, b, d ); } }
		return ts.apply( this, arguments );

	};
	return stats;

}
