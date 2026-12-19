// Navigation (Martin, 19 Dec 2026; project doc claude/navigatsioon-skoop.md): routes on the car network with real traffic
// rules, worked out while the game runs. The graph is public/nav/graph.bin (scripts/nav/build-graph.py). Runs in a worker
// (src/nav-worker.js) and in node (scripts/nav/check.mjs): no DOM, no three.js.
//
// An arc is an edge driven one way: arc = edge * 2 + dir (dir 0: a -> b, 1: b -> a). A route never drives an arc against a
// one-way street, never makes a turn an OSM restriction forbids, never turns round except at a dead end, and uses streets
// open only to destination traffic (vanalinn, yards) only at its very start or end (a heavy cost elsewhere).

export const CLASS_NAMES = [ 'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street',
	'service', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'road' ];

const DEST_COST = 12;
const TURN_ROUND = 25; // seconds: turning the car round where it stands at the start of a route // a destination-only street costs 12 times its time, so a route goes in or out of one but not across
const MAX_V = 130 / 3.6;

export function parseGraph( buf ) {

	const dv = new DataView( buf );
	if ( String.fromCharCode( dv.getUint8( 0 ), dv.getUint8( 1 ), dv.getUint8( 2 ), dv.getUint8( 3 ) ) !== 'NAV1' ) throw new Error( 'not a nav graph' );
	const hl = dv.getUint32( 4, true );
	const H = JSON.parse( new TextDecoder().decode( new Uint8Array( buf, 8, hl ) ) );
	let o = 8 + hl;
	const take = ( T, n ) => { const a = new T( buf, o, n ); o += n * T.BYTES_PER_ELEMENT; return a; };
	const G = { names: H.names, built: H.built, nN: H.nodes, nE: H.edges };
	G.nodeXZ = take( Float32Array, H.nodes * 2 );
	G.edge = take( Int32Array, H.edges * 4 );
	G.len = take( Float32Array, H.edges ).slice();
	G.attr = take( Uint32Array, H.edges );
	G.pts = take( Int32Array, H.pts * 2 );
	G.rest = take( Int32Array, H.rest * 4 );
	G.restN = new Uint8Array( buf, o, H.rest ); o += H.rest + ( ( 4 - H.rest % 4 ) % 4 );
	G.restTo = take( Int32Array, H.restTo );
	build( G );
	const { comp, main } = network( G );
	G.inMain = new Uint8Array( G.nE * 2 ); for ( let a = 0; a < G.nE * 2; a ++ ) G.inMain[ a ] = comp[ a ] === main ? 1 : 0;
	return G;

}

export const edgeClass = ( G, e ) => G.attr[ e ] & 15;
export const edgeOne = ( G, e ) => ( G.attr[ e ] >> 4 ) & 3;
export const edgeRound = ( G, e ) => ( G.attr[ e ] >> 6 ) & 1;
export const edgeDest = ( G, e ) => ( G.attr[ e ] >> 7 ) & 1;
export const edgeSpeed = ( G, e ) => ( G.attr[ e ] >> 8 ) & 255;
export const edgeName = ( G, e ) => G.names[ G.attr[ e ] >>> 16 ];
export const arcOpen = ( G, arc ) => { const o = edgeOne( G, arc >> 1 ); return o === 0 || o === 1 + ( arc & 1 ); };
export const arcFrom = ( G, arc ) => G.edge[ ( arc >> 1 ) * 4 + ( arc & 1 ) ];
export const arcTo = ( G, arc ) => G.edge[ ( arc >> 1 ) * 4 + 1 - ( arc & 1 ) ];

// the arc's points in driving order, game metres: [ x, z, x, z, ... ]
export function arcPoints( G, arc ) {

	const e = arc >> 1, p0 = G.edge[ e * 4 + 2 ], n = G.edge[ e * 4 + 3 ], out = new Array( n * 2 );
	for ( let i = 0; i < n; i ++ ) {

		const k = ( arc & 1 ) ? p0 + n - 1 - i : p0 + i;
		out[ i * 2 ] = G.pts[ k * 2 ] / 10; out[ i * 2 + 1 ] = G.pts[ k * 2 + 1 ] / 10;

	}

	return out;

}

function build( G ) {

	// outgoing arcs per node (CSR), restrictions per ( from edge, via node ), a grid of edges for snapping
	const deg = new Int32Array( G.nN + 1 );
	for ( let e = 0; e < G.nE; e ++ ) { deg[ G.edge[ e * 4 ] + 1 ] ++; deg[ G.edge[ e * 4 + 1 ] + 1 ] ++; }
	for ( let i = 0; i < G.nN; i ++ ) deg[ i + 1 ] += deg[ i ];
	const fill = deg.slice(), out = new Int32Array( deg[ G.nN ] );
	for ( let e = 0; e < G.nE; e ++ ) { out[ fill[ G.edge[ e * 4 ] ] ++ ] = e * 2; out[ fill[ G.edge[ e * 4 + 1 ] ] ++ ] = e * 2 + 1; }
	G.outStart = deg; G.out = out; // every arc leaving the node, open or not (an arc's openness is checked when used)
	G.restOf = new Map();
	for ( let r = 0; r < G.restN.length; r ++ ) {

		const key = G.rest[ r * 4 ] * 4194304 + G.rest[ r * 4 + 1 ];
		let a = G.restOf.get( key ); if ( ! a ) G.restOf.set( key, a = [] ); a.push( r );

	}

	// lengths measured on the stored (thinned) line, so every distance in here is on the same line; each edge's time in seconds
	for ( let e = 0; e < G.nE; e ++ ) {

		const p0 = G.edge[ e * 4 + 2 ], n = G.edge[ e * 4 + 3 ]; let L = 0;
		for ( let i = 1; i < n; i ++ ) L += Math.hypot( G.pts[ ( p0 + i ) * 2 ] - G.pts[ ( p0 + i - 1 ) * 2 ], G.pts[ ( p0 + i ) * 2 + 1 ] - G.pts[ ( p0 + i - 1 ) * 2 + 1 ] ) / 10;
		G.len[ e ] = L;

	}

	G.time = new Float32Array( G.nE );
	for ( let e = 0; e < G.nE; e ++ ) G.time[ e ] = G.len[ e ] / ( edgeSpeed( G, e ) / 3.6 ) * ( edgeDest( G, e ) ? DEST_COST : 1 );
	G.cell = 60; G.grid = new Map();
	for ( let e = 0; e < G.nE; e ++ ) {

		const p0 = G.edge[ e * 4 + 2 ], n = G.edge[ e * 4 + 3 ];
		for ( let i = 0; i + 1 < n; i ++ ) {

			const ax = G.pts[ ( p0 + i ) * 2 ] / 10, az = G.pts[ ( p0 + i ) * 2 + 1 ] / 10, bx = G.pts[ ( p0 + i + 1 ) * 2 ] / 10, bz = G.pts[ ( p0 + i + 1 ) * 2 + 1 ] / 10;
			for ( let cx = Math.floor( Math.min( ax, bx ) / G.cell ); cx <= Math.floor( Math.max( ax, bx ) / G.cell ); cx ++ )
				for ( let cz = Math.floor( Math.min( az, bz ) / G.cell ); cz <= Math.floor( Math.max( az, bz ) / G.cell ); cz ++ ) {

					const k = cx * 100000 + cz; let a = G.grid.get( k ); if ( ! a ) G.grid.set( k, a = [] );
					if ( a[ a.length - 2 ] !== e || a[ a.length - 1 ] !== i ) a.push( e, i );

				}

		}

	}

}

// strongly connected arcs with the turn rules (iterative Tarjan): the main network is where a route can go from anywhere to
// anywhere; snap() keeps to it, so a goal on a cut-off bit of street (a one-way stub the map closed) is never chosen
export function network( G ) {

	const nA = G.nE * 2;
	const succ = a => { const v = arcTo( G, a ), r = []; for ( let k = G.outStart[ v ]; k < G.outStart[ v + 1 ]; k ++ ) if ( turnAllowed( G, a, G.out[ k ] ) ) r.push( G.out[ k ] ); return r; };
	const idx = new Int32Array( nA ).fill( - 1 ), low = new Int32Array( nA ), on = new Uint8Array( nA ), comp = new Int32Array( nA ).fill( - 1 );
	let counter = 0, nc = 0; const st = [];
	for ( let s = 0; s < nA; s ++ ) {

		if ( ! arcOpen( G, s ) || idx[ s ] >= 0 ) continue;
		const work = [ [ s, succ( s ), 0 ] ]; idx[ s ] = low[ s ] = counter ++; st.push( s ); on[ s ] = 1;
		while ( work.length ) {

			const top = work[ work.length - 1 ], v = top[ 0 ], ns = top[ 1 ];
			if ( top[ 2 ] < ns.length ) {

				const w = ns[ top[ 2 ] ++ ];
				if ( idx[ w ] < 0 ) { idx[ w ] = low[ w ] = counter ++; st.push( w ); on[ w ] = 1; work.push( [ w, succ( w ), 0 ] ); } else if ( on[ w ] ) low[ v ] = Math.min( low[ v ], idx[ w ] );

			} else {

				work.pop();
				if ( work.length ) { const u = work[ work.length - 1 ][ 0 ]; low[ u ] = Math.min( low[ u ], low[ v ] ); }
				if ( low[ v ] === idx[ v ] ) { let w; do { w = st.pop(); on[ w ] = 0; comp[ w ] = nc; } while ( w !== v ); nc ++; }

			}

		}

	}

	const size = new Float64Array( nc );
	for ( let a = 0; a < nA; a ++ ) if ( comp[ a ] >= 0 ) size[ comp[ a ] ] += G.len[ a >> 1 ];
	let main = 0; for ( let c = 1; c < nc; c ++ ) if ( size[ c ] > size[ main ] ) main = c;
	return { comp, nc, main, size };

}

// may a car on arc `a` (arriving at its end node) go on into arc `b`?
export function turnAllowed( G, a, b ) {

	if ( ! arcOpen( G, b ) ) return false;
	const v = arcTo( G, a ), ea = a >> 1, eb = b >> 1;
	if ( arcFrom( G, b ) !== v ) return false;
	if ( ea === eb && ( a ^ 1 ) === b ) {

		// turning round on the same street: only where nothing else goes on (a dead end)
		for ( let k = G.outStart[ v ]; k < G.outStart[ v + 1 ]; k ++ ) { const c = G.out[ k ]; if ( c >> 1 !== ea && arcOpen( G, c ) ) return false; }

	}

	const rs = G.restOf.get( ea * 4194304 + v );
	if ( rs ) for ( const r of rs ) {

		const s = G.rest[ r * 4 + 3 ], n = G.restN[ r ];
		let hit = false; for ( let i = 0; i < n; i ++ ) if ( G.restTo[ s + i ] === eb ) hit = true;
		if ( G.rest[ r * 4 + 2 ] === 0 ? hit : ! hit ) return false;

	}

	return true;

}

// heading change from arc a into arc b, degrees, + to the left (game x east, z south: a left turn is counter-clockwise seen from above)
export function turnAngle( G, a, b ) {

	const pa = arcPoints( G, a ), pb = arcPoints( G, b ), n = pa.length;
	const ax = pa[ n - 2 ] - pa[ n - 4 ], az = pa[ n - 1 ] - pa[ n - 3 ], bx = pb[ 2 ] - pb[ 0 ], bz = pb[ 3 ] - pb[ 1 ];
	// with z pointing south, north = -z: heading as a math angle of ( x, -z )
	const h1 = Math.atan2( - az, ax ), h2 = Math.atan2( - bz, bx );
	let d = ( h2 - h1 ) * 180 / Math.PI;
	while ( d > 180 ) d -= 360; while ( d < - 180 ) d += 360;
	return d;

}

function turnCost( G, a, b ) {

	if ( ( a >> 1 ) === ( b >> 1 ) ) return 30;
	const d = turnAngle( G, a, b );
	const v = arcTo( G, a ); let open = 0;
	for ( let k = G.outStart[ v ]; k < G.outStart[ v + 1 ]; k ++ ) if ( arcOpen( G, G.out[ k ] ) ) open ++;
	if ( open <= 2 ) return 0; // no junction, the street just bends
	const ad = Math.abs( d );
	if ( ad < 25 ) return 1;
	return d > 0 ? 7 : 3; // left turns wait for the oncoming lane

}

// where on the network a car at ( x, z ) heading ( hx, hz ) is: the nearest open arc, the way it is driving counts
export function snap( G, x, z, hx = 0, hz = 0, maxD = 60, forGoal = false ) {

	let best = null;
	const r = Math.ceil( maxD / G.cell ), cx = Math.floor( x / G.cell ), cz = Math.floor( z / G.cell ), seen = new Set();
	const hl = Math.hypot( hx, hz );
	for ( let gx = - r; gx <= r; gx ++ ) for ( let gz = - r; gz <= r; gz ++ ) {

		const list = G.grid.get( ( cx + gx ) * 100000 + cz + gz ); if ( ! list ) continue;
		for ( let k = 0; k < list.length; k += 2 ) {

			const e = list[ k ], i = list[ k + 1 ], key = e * 4096 + i; if ( seen.has( key ) ) continue; seen.add( key );
			const p0 = G.edge[ e * 4 + 2 ];
			const ax = G.pts[ ( p0 + i ) * 2 ] / 10, az = G.pts[ ( p0 + i ) * 2 + 1 ] / 10, bx = G.pts[ ( p0 + i + 1 ) * 2 ] / 10, bz = G.pts[ ( p0 + i + 1 ) * 2 + 1 ] / 10;
			const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
			const t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / L2 ) );
			const px = ax + dx * t, pz = az + dz * t, d = Math.hypot( x - px, z - pz );
			if ( d > maxD ) continue;
			// metres along the edge to this point
			let along = 0; for ( let j = 0; j < i; j ++ ) along += Math.hypot( G.pts[ ( p0 + j + 1 ) * 2 ] / 10 - G.pts[ ( p0 + j ) * 2 ] / 10, G.pts[ ( p0 + j + 1 ) * 2 + 1 ] / 10 - G.pts[ ( p0 + j ) * 2 + 1 ] / 10 );
			along += Math.sqrt( L2 ) * t;
			const segL = Math.sqrt( L2 );
			for ( let dir = 0; dir < 2; dir ++ ) {

				const arc = e * 2 + dir; if ( ! arcOpen( G, arc ) || ( G.inMain && ! G.inMain[ arc ] ) ) continue;
				let score = d;
				if ( ! forGoal && hl > 0.1 ) {

					const dot = ( dir ? - 1 : 1 ) * ( dx * hx + dz * hz ) / ( segL * hl );
					score += ( 1 - dot ) * 12; // a car facing the other way needs a turn round: prefer its own carriageway

				}

				if ( ! best || score < best.score ) best = { score, d, arc, headed: ! forGoal && hl > 0.1, x: px, z: pz, at: dir ? G.len[ e ] * ( 1 - along / ( G.len[ e ] || 1 ) ) : along };

			}

		}

	}

	// `at`: metres from the arc's start
	return best;

}

// route from a snapped start to a snapped goal (goal arcs: both ways of its edge, whichever are open)
export function route( G, from, to ) {

	const tx = to.x, tz = to.z;
	const h = arc => { const v = arcTo( G, arc ); return Math.hypot( G.nodeXZ[ v * 2 ] - tx, G.nodeXZ[ v * 2 + 1 ] - tz ) / MAX_V; };
	const eg = to.arc >> 1, goal = new Map(); // arc -> metres from its start to the goal
	for ( let dir = 0; dir < 2; dir ++ ) { const a = eg * 2 + dir; if ( arcOpen( G, a ) ) goal.set( a, dir === ( to.arc & 1 ) ? to.at : G.len[ eg ] - to.at ); }
	const tPerM = arc => G.time[ arc >> 1 ] / ( G.len[ arc >> 1 ] || 1 );

	// same arc, goal ahead: drive straight there
	if ( goal.has( from.arc ) && goal.get( from.arc ) >= from.at ) return finish( G, [ from.arc ], from, to, goal.get( from.arc ) - from.at );

	// g = cost at the END of the arc
	let best = Infinity, bestArc = - 1, startTwin = false;
	const g = new Map(), back = new Map(), heap = [];
	const push = ( arc, c ) => { heap.push( [ c + h( arc ), arc, c ] ); let i = heap.length - 1; while ( i ) { const p = ( i - 1 ) >> 1; if ( heap[ p ][ 0 ] <= heap[ i ][ 0 ] ) break; [ heap[ p ], heap[ i ] ] = [ heap[ i ], heap[ p ] ]; i = p; } };
	const pop = () => { const top = heap[ 0 ], last = heap.pop(); if ( heap.length ) { heap[ 0 ] = last; let i = 0; for ( ;; ) { const l = i * 2 + 1, r = l + 1; let m = i; if ( l < heap.length && heap[ l ][ 0 ] < heap[ m ][ 0 ] ) m = l; if ( r < heap.length && heap[ r ][ 0 ] < heap[ m ][ 0 ] ) m = r; if ( m === i ) break; [ heap[ m ], heap[ i ] ] = [ heap[ i ], heap[ m ] ]; i = m; } } return top; };
	const c0 = ( G.len[ from.arc >> 1 ] - from.at ) * tPerM( from.arc );
	g.set( from.arc, c0 ); push( from.arc, c0 );
	// on a two-way street the car may also turn round where it stands: the other way costs a turn (none without a heading)
	const twin = from.arc ^ 1;
	if ( arcOpen( G, twin ) && ( ! G.inMain || G.inMain[ twin ] ) ) {

		const ct = from.at * tPerM( twin ) + ( from.headed ? TURN_ROUND : 0 );
		if ( goal.has( twin ) && goal.get( twin ) >= G.len[ twin >> 1 ] - from.at ) {

			// the goal is behind the car on the same street
			const cg = ( from.headed ? TURN_ROUND : 0 ) + ( goal.get( twin ) - ( G.len[ twin >> 1 ] - from.at ) ) * tPerM( twin );
			best = cg; bestArc = twin; startTwin = true;

		}

		g.set( twin, ct ); push( twin, ct );

	}
	let done = new Set(), n = 0;
	while ( heap.length ) {

		const [ f, arc, c ] = pop();
		if ( f >= best ) break;
		if ( done.has( arc ) ) continue; done.add( arc );
		if ( ++ n > 400000 ) break;
		for ( let k = G.outStart[ arcTo( G, arc ) ]; k < G.outStart[ arcTo( G, arc ) + 1 ]; k ++ ) {

			const b = G.out[ k ];
			if ( ! turnAllowed( G, arc, b ) ) continue;
			const tc = turnCost( G, arc, b );
			if ( goal.has( b ) ) {

				const cg = c + tc + goal.get( b ) * tPerM( b );
				if ( cg < best ) { best = cg; bestArc = b; back.set( 'goal', arc ); }

			}

			const nc = c + tc + G.time[ b >> 1 ];
			if ( nc < ( g.get( b ) ?? Infinity ) ) { g.set( b, nc ); back.set( b, arc ); push( b, nc ); }

		}

	}

	if ( bestArc < 0 ) return null;
	const start = { ...from, arc: from.arc ^ 1, at: G.len[ from.arc >> 1 ] - from.at };
	if ( startTwin && ! back.has( 'goal' ) ) return finish( G, [ bestArc ], start, to, goal.get( bestArc ), best, true );
	const arcs = [ bestArc ]; let a = back.get( 'goal' );
	while ( a !== undefined ) { arcs.push( a ); if ( a === from.arc || a === ( from.arc ^ 1 ) ) break; a = back.get( a ); }
	arcs.reverse();
	const turned = arcs[ 0 ] !== from.arc;
	return finish( G, arcs, turned ? start : from, to, goal.get( bestArc ), best, turned );

}

// the route's line and its manoeuvres
function finish( G, arcs, from, to, lastAt, cost, turnRound = false ) {

	const pts = [], marks = [];
	let dist = 0;
	const add = ( x, z ) => { const n = pts.length; if ( n ) { const d = Math.hypot( x - pts[ n - 2 ], z - pts[ n - 1 ] ); if ( d < 0.05 ) return; dist += d; } pts.push( x, z ); };
	for ( let i = 0; i < arcs.length; i ++ ) {

		const a = arcs[ i ], p = arcPoints( G, a ), L = G.len[ a >> 1 ];
		const s = i === 0 ? from.at : 0, e = i === arcs.length - 1 ? lastAt : L;
		if ( i > 0 ) {

			const m = manoeuvre( G, arcs[ i - 1 ], a );
			if ( m ) {

				// a ramp or link with no name of its own: say the street it leads onto (the next name within 400 m)
				if ( ! m.name && m.type !== 'roundabout' ) { let L = 0; for ( let j = i; j < arcs.length && L < 400; j ++ ) { const nm = edgeName( G, arcs[ j ] >> 1 ); if ( nm ) { m.name = nm; break; } L += G.len[ arcs[ j ] >> 1 ]; } }
				marks.push( { ...m, at: dist, i } );

			}

		}

		cut( p, s, e, add );

	}

	// two turns the same way within 35 m (a dual carriageway's gap in the middle, two lefts round a block corner): one turn round
	for ( let m = 0; m + 1 < marks.length; m ++ ) {

		const a = marks[ m ], b = marks[ m + 1 ], side = q => /left/.test( q.type ) ? 'l' : /right/.test( q.type ) ? 'r' : '';
		if ( side( a ) && side( a ) === side( b ) && b.at - a.at < 35 && /^(left|sharp_left|right|sharp_right)$/.test( a.type ) && /^(left|sharp_left|right|sharp_right)$/.test( b.type ) ) marks.splice( m, 2, { type: 'uturn', name: b.name, at: a.at, i: a.i } );

	}

	// roundabouts: which exit (open ways out passed while going round, the one taken included)
	for ( let m = 0; m < marks.length; m ++ ) {

		if ( marks[ m ].type !== 'roundabout' ) continue;
		let exit = 0, j = marks[ m ].i;
		for ( ; j < arcs.length && edgeRound( G, arcs[ j ] >> 1 ); j ++ ) {

			const v = arcTo( G, arcs[ j ] );
			for ( let k = G.outStart[ v ]; k < G.outStart[ v + 1 ]; k ++ ) { const c = G.out[ k ]; if ( arcOpen( G, c ) && ! edgeRound( G, c >> 1 ) ) { exit ++; break; } }

		}

		const ex = marks.findIndex( ( q, k ) => k > m && q.type === 'exit' );
		marks[ m ].exit = Math.max( 1, exit ); marks[ m ].name = ex >= 0 ? marks[ ex ].name : '';
		if ( ex >= 0 ) marks.splice( ex, 1 );

	}

	marks.push( { type: 'arrive', at: dist } );
	if ( turnRound && from.headed ) marks.unshift( { type: 'uturn', name: edgeName( G, arcs[ 0 ] >> 1 ), at: 0, i: 0 } );
	return { arcs, pts, len: dist, time: cost, marks, from, to };

}

// the part of a polyline between s and e metres from its start (lengths rescaled to the thinned line)
function cut( p, s, e, add ) {

	let acc = 0;
	const at = ( i, t ) => [ p[ i ] + ( p[ i + 2 ] - p[ i ] ) * t, p[ i + 1 ] + ( p[ i + 3 ] - p[ i + 1 ] ) * t ];
	for ( let i = 0; i + 2 < p.length; i += 2 ) {

		const L = Math.hypot( p[ i + 2 ] - p[ i ], p[ i + 3 ] - p[ i + 1 ] );
		const a0 = acc, a1 = acc + L; acc = a1;
		if ( a1 < s || a0 > e || L < 1e-9 ) continue;
		const t0 = Math.max( 0, ( s - a0 ) / L ), t1 = Math.min( 1, ( e - a0 ) / L );
		add( ...at( i, t0 ) ); add( ...at( i, t1 ) );

	}

}

// what to tell the driver where arc a goes on into arc b (null: nothing to say)
export function manoeuvre( G, a, b ) {

	const v = arcTo( G, a ), ea = a >> 1, eb = b >> 1;
	const name = edgeName( G, eb );
	if ( ea === eb ) return { type: 'uturn', name };
	const ra = edgeRound( G, ea ), rb = edgeRound( G, eb );
	if ( ! ra && rb ) return { type: 'roundabout', name: '' };
	if ( ra && rb ) return null; // going round; the exit is counted when leaving
	const d = turnAngle( G, a, b );
	// other ways on: how many open arcs leave this node besides going back
	let other = 0, straighter = false;
	for ( let k = G.outStart[ v ]; k < G.outStart[ v + 1 ]; k ++ ) {

		const c = G.out[ k ]; if ( c >> 1 === ea || c === b || ! arcOpen( G, c ) ) continue;
		other ++;
		if ( Math.abs( turnAngle( G, a, c ) ) < Math.abs( d ) ) straighter = true;

	}

	if ( ra && ! rb ) return { type: 'exit', name };
	const ad = Math.abs( d );
	if ( ! other ) return null; // a bend
	if ( ad < 20 && ! straighter ) return edgeName( G, ea ) !== name && name ? { type: 'straight', name } : null;
	const side = d > 0 ? 'left' : 'right';
	if ( ad < 45 ) return { type: 'slight_' + side, name };
	if ( ad > 135 ) return { type: 'sharp_' + side, name };
	return { type: side, name };

}
