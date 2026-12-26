// The horizon's tables off the main thread (src/horizon.js, src/horizon-core.js).
// In: { url, coarse, F } once -> { map, nx, ny, cell, e0, n0 }; then { id, E, N, eye, o } -> { id, tab }.
import { unzlibSync } from 'fflate';
import { decode, mapPixels, profile, R2 } from './horizon-core.js';
import { blocks, cap } from './skyline-data.js';

let H = null;
self.onmessage = async e => {

	const m = e.data;
	if ( m.url ) {

		try {

			const r = await fetch( m.url );
			if ( ! r.ok ) throw new Error( 'horizon.bin ' + r.status );
			H = decode( unzlibSync( new Uint8Array( await r.arrayBuffer() ) ), m.coarse, m.F );
			for ( let j = 0, k = 0; j < H.ny; j ++ ) for ( let i = 0; i < H.nx; i ++, k ++ ) if ( H.top[ k ] > 19 ) { const c = cap( H.e0 + ( i + 0.5 ) * H.cell - 542000, 6589000 - H.n0 - ( j + 0.5 ) * H.cell, H.cell ); if ( c !== null && H.top[ k ] > c ) H.top[ k ] = c; } // (542000, 6589000: the game's origin)
			const map = mapPixels( H );
			self.postMessage( { map, nx: H.nx, ny: H.ny, cell: H.cell, e0: H.e0, n0: H.n0 }, [ map.buffer ] );

		} catch ( err ) { self.postMessage( { fail: String( err ) } ); }
		return;

	}

	const tab = profile( H, m.E, m.N, m.eye, m.o );
	self.postMessage( { id: m.id, tab, block: blocks( H, m.E, m.N, m.eye, m.o, R2 ) }, [ tab.buffer ] );

};
