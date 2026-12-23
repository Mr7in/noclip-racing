// The navigation worker (.claude/rules/nav.md): loads public/nav/graph.bin once and answers route requests, so working out a
// route never takes a frame from the game. Messages in: { id, op: 'route', from: { x, z, hx, hz }, to: { x, z } }
// and { id, op: 'street', x, z } (the nearest point of a street and which way its traffic runs) and { id, op: 'nearest', from, to: [ { x, z, i } ... ] } (the target the car reaches soonest by road). Out: { id, r } / { id, err }.
import { parseGraph, snap, route, arcPoints, edgeOne } from './nav-route.js';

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

// the nearest street to a point: { x, z, yaw } in the lane that drives that way (1.7 m to the right of a two-way street's line)
function street( x, z ) {

	let f = null; for ( const d of [ 60, 240, 900, 4000 ] ) if ( ( f = snap( G, x, z, 0, 0, d ) ) ) break;
	if ( ! f ) return null;
	const P = arcPoints( G, f.arc ); let b = null;
	for ( let i = 0; i + 3 < P.length; i += 2 ) {

		const ax = P[ i ], az = P[ i + 1 ], dx = P[ i + 2 ] - ax, dz = P[ i + 3 ] - az, L = Math.hypot( dx, dz ); if ( L < 0.05 ) continue;
		const u = Math.max( 0, Math.min( 1, ( ( f.x - ax ) * dx + ( f.z - az ) * dz ) / L / L ) ), d = Math.hypot( ax + dx * u - f.x, az + dz * u - f.z );
		if ( ! b || d < b.d ) b = { d, hx: dx / L, hz: dz / L };

	}
	if ( ! b ) return null;
	const o = edgeOne( G, f.arc >> 1 ) ? 0 : 1.7;
	return { x: f.x - b.hz * o, z: f.z + b.hx * o, yaw: Math.atan2( b.hx, b.hz ), d: f.d };

}

self.onmessage = async e => {

	const { id, op, url } = e.data;
	try {

		if ( op === 'init' ) { await load( url ); self.postMessage( { id, r: { built: G.built } } ); return; }
		await ready;
		if ( op === 'route' ) { self.postMessage( { id, r: plan( e.data.from, e.data.to ) } ); return; }
		if ( op === 'street' ) { self.postMessage( { id, r: street( e.data.x, e.data.z ) } ); return; }
		if ( op === 'nearest' ) {

			let best = null;
			for ( const q of e.data.to ) { const R = plan( e.data.from, q ); if ( R && ( ! best || R.time < best.r.time ) ) best = { i: q.i, r: R }; }
			self.postMessage( { id, r: best } );
			return;

		}

		self.postMessage( { id, err: 'unknown op' } );

	} catch ( err ) { self.postMessage( { id, err: String( err && err.message || err ) } ); }

};
