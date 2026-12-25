// A photo page off the main thread: decoded, at the size asked for, packed as BC1 with its mip levels (src/bc1.js).
import { bc1Levels } from './bc1.js';

let cv = null, cx = null;
onmessage = async e => {

	const { id, blob, w: W, h: H } = e.data;
	try {

		const img = await createImageBitmap( blob, W ? { resizeWidth: W, resizeHeight: H, resizeQuality: 'high' } : undefined ), w = img.width, h = img.height;
		if ( w & 3 || h & 3 ) throw new Error( 'size ' + w + 'x' + h ); // the format wants whole blocks
		if ( ! cv ) { cv = new OffscreenCanvas( w, h ); cx = cv.getContext( '2d', { willReadFrequently: true, alpha: false } ); }
		if ( cv.width !== w || cv.height !== h ) { cv.width = w; cv.height = h; }
		cx.drawImage( img, 0, 0 ); img.close();
		const levels = bc1Levels( cx.getImageData( 0, 0, w, h ).data, w, h );
		postMessage( { id, w, h, levels }, levels.map( l => l.buffer ) );

	} catch ( err ) { postMessage( { id, error: String( err && err.message || err ) } ); }

};
