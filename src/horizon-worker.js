// The horizon's tables off the main thread (src/horizon.js, src/horizon-core.js).
// In: { url, coarse, F } once -> { map, nx, ny, cell, e0, n0 }; then { id, E, N, eye, o } -> { id, tab }.
import { unzlibSync } from 'fflate';
import { decode, mapPixels, profile } from './horizon-core.js';

let H = null;
self.onmessage = async e => {

	const m = e.data;
	if ( m.url ) {

		try {

			const r = await fetch( m.url );
			if ( ! r.ok ) throw new Error( 'horizon.bin ' + r.status );
			H = decode( unzlibSync( new Uint8Array( await r.arrayBuffer() ) ), m.coarse, m.F );
			const map = mapPixels( H );
			self.postMessage( { map, nx: H.nx, ny: H.ny, cell: H.cell, e0: H.e0, n0: H.n0 }, [ map.buffer ] );

		} catch ( err ) { self.postMessage( { fail: String( err ) } ); }
		return;

	}

	const tab = profile( H, m.E, m.N, m.eye, m.o );
	self.postMessage( { id: m.id, tab }, [ tab.buffer ] );

};
