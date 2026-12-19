// The navigation worker (.claude/rules/nav.md): loads public/nav/graph.bin once and answers route requests, so working out a
// route never takes a frame from the game. Messages in: { id, op: 'route', from: { x, z, hx, hz }, to: { x, z } }
// and { id, op: 'nearest', from, to: [ { x, z, i } ... ] } (the target the car reaches soonest by road). Out: { id, r } / { id, err }.
import { parseGraph, snap, route } from './nav-route.js';

let G = null, ready = null;
function load( url ) {

	if ( ! ready ) ready = fetch( url ).then( r => { if ( ! r.ok ) throw new Error( 'graph ' + r.status ); return r.arrayBuffer(); } ).then( b => ( G = parseGraph( b ) ) );
	return ready;

}

function plan( from, to ) {

	const f = snap( G, from.x, from.z, from.hx || 0, from.hz || 0, 80 ), g = snap( G, to.x, to.z, 0, 0, 120, true );
	if ( ! f || ! g ) return null;
	const R = route( G, f, g );
	if ( ! R ) return null;
	return { pts: R.pts, len: R.len, time: R.time, marks: R.marks.map( m => ( { type: m.type, name: m.name || '', at: m.at, exit: m.exit || 0 } ) ),
		off: [ f.d, g.d ] };

}

self.onmessage = async e => {

	const { id, op, url } = e.data;
	try {

		if ( op === 'init' ) { await load( url ); self.postMessage( { id, r: { built: G.built } } ); return; }
		await ready;
		if ( op === 'route' ) { self.postMessage( { id, r: plan( e.data.from, e.data.to ) } ); return; }
		if ( op === 'nearest' ) {

			let best = null;
			for ( const q of e.data.to ) { const R = plan( e.data.from, q ); if ( R && ( ! best || R.time < best.r.time ) ) best = { i: q.i, r: R }; }
			self.postMessage( { id, r: best } );
			return;

		}

		self.postMessage( { id, err: 'unknown op' } );

	} catch ( err ) { self.postMessage( { id, err: String( err && err.message || err ) } ); }

};
