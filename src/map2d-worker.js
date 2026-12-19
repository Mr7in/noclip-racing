// Draws the 2D map's tiles off the main thread (src/map2d.js). In: { base } once, then { id, theme, z, x, y }.
// Out: { id, bmp, nums } (bmp null where the map has nothing under the tile).
import { renderTile, setBase } from './map2d.js';

const make = ( w, h ) => new OffscreenCanvas( w, h );
self.onmessage = e => {

	const m = e.data;
	if ( m.base ) { setBase( m.base ); return; }
	renderTile( m.theme, m.z, m.x, m.y, make ).then( r => {

		if ( ! r ) { self.postMessage( { id: m.id, bmp: null } ); return; }
		const bmp = r.canvas.transferToImageBitmap();
		self.postMessage( { id: m.id, bmp, nums: r.nums }, [ bmp ] );

	} ).catch( () => self.postMessage( { id: m.id, bmp: null, fail: true } ) );

};
