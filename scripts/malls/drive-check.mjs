// Drives the centre line of every ramp of the shopping centres (src/malls.js) on the ground hook, the way a car's wheel
// asks for the ground (yRef = the wheel's mount, 0.4 m over what it stands on): no step over 0.25 m, the ramp's own
// height all the way, the deck or floor reached at the end. The Ülemiste garage is driven from the ground to the top
// deck through all its ramps and U-turns. Run: node scripts/malls/drive-check.mjs (part of npm test)
import { readFileSync } from 'fs';
globalThis.document = { createElement: () => ( { getContext: () => ( {} ) } ) };
const DATA = JSON.parse( readFileSync( new URL( '../../src/malls-data.json', import.meta.url ) ) );
const DECK = JSON.parse( readFileSync( new URL( '../../src/airport-deck.json', import.meta.url ) ) );
const KR = JSON.parse( readFileSync( new URL( '../../src/kristiine-data.json', import.meta.url ) ) );
const UL = JSON.parse( readFileSync( new URL( '../../src/ulemiste-data.json', import.meta.url ) ) );
const RO = JSON.parse( readFileSync( new URL( '../../src/rocca-data.json', import.meta.url ) ) );
const MU = JSON.parse( readFileSync( new URL( '../../src/mustika-data.json', import.meta.url ) ) );
// (malls.js with its rules file, src/malls-rules.js: `inPoly`, `Ramp` and `deckClear` live there since 24 Dec 2026)
const src = [ 'malls-rules.js', 'malls.js' ].map( f => readFileSync( new URL( '../../src/' + f, import.meta.url ), 'utf8' )
	.replace( /^import .*$/mg, '' ).replace( /^export \{.*\} from .*$/mg, '' ).replace( /^export /mg, '' ) ).join( '\n' );
const THREE = { Group: class { add() {} }, Vector3: class { constructor() {} }, Raycaster: class {} };
const T1 = await import( '../../src/t1-plan.js' );
const Malls = new Function( 'THREE', 'DATA', 'DECK', 'KR', 'UL', 'RO', 'MU', 'mergeGeometries', 'MeshBVH', 'T1_SITE', 'T1_CUTS', 'Helix', 'STORES', 'LOTS', 'const staggerAdds = g => g, stagger = () => {};\n' + src + '\nreturn Malls;' )( THREE, DATA, DECK, KR, UL, RO, MU, null, null, T1.T1_SITE, T1.T1_CUTS, T1.Helix, [], [] ) /* the stores have no decks: scripts/stores/check.mjs */;
let fails = 0;
const base = ( x, z ) => { // flat ground at the foot of each ramp (the terrain is not loaded here)
	return 0;
};
const world = { ground: () => 0, surface: () => 1, closest: () => null, raycast: () => null, treesNear() {}, setMask() {}, scene: null };
const M = new Malls( world, { add() {} } );
const groundAt = ( x, z, yRef, g ) => { const y = M.groundAt( x, z, yRef, () => g ); return y === null ? g : y; };
function drive( name, pts, g0, endY, startY ) {

	let y = startY !== undefined ? startY : g0, worst = 0, at = null;
	for ( let i = 0; i + 1 < pts.length; i ++ ) {

		const a = pts[ i ], b = pts[ i + 1 ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
		for ( let s = 0; s <= L; s += 0.25 ) {

			const x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * s / L, z = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * s / L;
			const n = groundAt( x, z, y + 0.4, g0 );
			if ( Math.abs( n - y ) > worst ) { worst = Math.abs( n - y ); at = [ x.toFixed( 1 ), z.toFixed( 1 ), y.toFixed( 2 ), n.toFixed( 2 ) ]; }
			y = n;

		}

	}

	const ok = worst <= 0.25 && ( endY === undefined || Math.abs( y - endY ) < 0.3 );
	if ( ! ok ) fails ++;
	console.log( ( ok ? 'ok  ' : 'FAIL' ) + ` ${name}: worst step ${worst.toFixed( 2 )} m${at ? ' at ' + at.join( ' ' ) : ''}, end ${y.toFixed( 2 )}${endY !== undefined ? ' (want ' + endY.toFixed( 2 ) + ')' : ''}` );

}

for ( const S of M.sites ) {

	for ( const r of S.d.ramps ) {

		const p = r.pts, g0 = p[ 0 ][ 2 ] - 0.06, last = p[ p.length - 1 ];
		// lead in 6 m on the ground (or the lower deck), run 6 m on past the top
		const a = p[ 0 ], b = p[ 1 ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), ux = ( b[ 0 ] - a[ 0 ] ) / l, uz = ( b[ 1 ] - a[ 1 ] ) / l;
		const c = p[ p.length - 2 ], m = Math.hypot( last[ 0 ] - c[ 0 ], last[ 1 ] - c[ 1 ] ), vx = ( last[ 0 ] - c[ 0 ] ) / m, vz = ( last[ 1 ] - c[ 1 ] ) / m;
		const path = [ [ a[ 0 ] - ux * 6, a[ 1 ] - uz * 6 ], ...p.map( q => [ q[ 0 ], q[ 1 ] ] ), [ last[ 0 ] + vx * 6, last[ 1 ] + vz * 6 ] ];
		drive( `${S.d.id} ${r.kind} up`, path, r.kind === 'roof' ? 0 : g0, last[ 2 ], r.kind === 'roof' ? a[ 2 ] : g0 );
		drive( `${S.d.id} ${r.kind} down`, path.slice().reverse(), r.kind === 'roof' ? 0 : g0, r.kind === 'roof' ? a[ 2 ] : g0, last[ 2 ] );

	}

	for ( const g of S.d.garages ) {

		if ( g.plan.stack ) { // (Ülemiste: one two-way ramp over itself; in by one door, out by the lower one)

			const lv = g.levels, top = lv[ lv.length - 1 ] + 0.06, G = g.plan;
			drive( `${S.d.id} garage to the top deck`, G.up, lv[ 0 ], top, lv[ 0 ] ); drive( `${S.d.id} garage down and out`, G.down, g.out[ 4 ], g.out[ 4 ], top );
			continue;

		}
		const G = g.plan, P = G.P, lv = g.levels, path = [];
		// in at the ground beside strip A, up every ramp, a U-turn at each end on the level
		path.push( P( G.a0 - 10, G.cA + G.sw / 2 ) );
		for ( let k = 0; k + 1 < lv.length; k ++ ) {

			const even = k % 2 === 0, c = even ? G.cA + G.sw / 2 : G.cB + G.sw / 2, s = even ? [ G.a0, G.a1 ] : [ G.a1, G.a0 ];
			path.push( P( s[ 0 ], c ), P( s[ 1 ], c ) );
			const out = even ? s[ 1 ] + 6 : s[ 1 ] - 6, nc = even ? G.cB + G.sw / 2 : G.cA + G.sw / 2;
			path.push( P( out, c ), P( out, nc ) );

		}

		drive( `${S.d.id} garage to the top deck`, path, lv[ 0 ], lv[ lv.length - 1 ] + 0.06, lv[ 0 ] );

	}

}

// ---------- walls: the real meshes, built in Node, and a car (0.62 m balls at the body, either side) along every way up ----------
{

	const T3 = await import( 'three' );
	const { MeshBVH } = await import( 'three-mesh-bvh' );
	const { mergeGeometries: mg } = await import( 'three/examples/jsm/utils/BufferGeometryUtils.js' );
	const fake = () => new Proxy( {}, { get: ( t, k ) => k === 'measureText' ? () => ( { width: 10 } ) : k === 'createLinearGradient' ? () => ( { addColorStop() {} } ) : () => {} } );
	globalThis.document = { createElement: () => ( { width: 1, height: 1, getContext: fake } ) };
	// Kristiine's own things (src/kristiine.js: columns, the atrium's glass, the walls under the roof ramp) are part of what a car can hit
	const strip = f => readFileSync( new URL( '../../src/' + f, import.meta.url ), 'utf8' ).replace( /^import .*$/mg, '' ).replace( /^export \{.*\} from .*$/mg, '' ).replace( /^export /mg, '' );
	const kicker = ( x, z, dx, dz, o = {} ) => { const l = Math.hypot( dx, dz ) || 1; return { x, z, dx: dx / l, dz: dz / l, len: 5, h: 0.55, w: 7, back: 1.4, ...o }; };
	const CS = new Function( 'KR', 'kicker', strip( 'kristiine-course.js' ) + '\nreturn { COURSE, LEVEL, ROOF, coursePath, kristiineTracks, f, toUV };' )( KR, kicker );
	const kristiineExtras = new Function( 'THREE', 'KR', 'buildVigur', 'kickAt', 'coneGeometry', 'COURSE', 'LEVEL', 'coursePath', 'kristiineTracks', 'F', 'toUV', strip( 'kristiine-rules.js' ) + '\n' + strip( 'kristiine.js' ) + '\nreturn kristiineExtras;' )( T3, KR, null, null, null, CS.COURSE, CS.LEVEL, CS.coursePath, CS.kristiineTracks, CS.f, CS.toUV );
	const KIT = new Function( 'THREE', 'buildCloth', strip( 'mall-kit.js' ) + '\nreturn { mallFacade, lift };' )( T3, () => new T3.Mesh() );
	const Real = new Function( 'THREE', 'DATA', 'DECK', 'KR', 'UL', 'RO', 'MU', 'kristiineExtras', 'mallFacade', 'lift', 'mergeGeometries', 'MeshBVH', 'stagger', 'nextIdle', 'T1_SITE', 'T1_CUTS', 'Helix', 't1Extras', 'STORES', 'LOTS', 'const staggerAdds = g => g;\n' + src + '\nreturn Malls;' )( T3, DATA, DECK, KR, UL, RO, MU, kristiineExtras, KIT.mallFacade, KIT.lift, mg, MeshBVH, () => {}, () => Promise.resolve(), T1.T1_SITE, T1.T1_CUTS, T1.Helix, ( await import( '../../src/t1.js' ) ).t1Extras, [], [] );
	// the game's terrain (smoothed), as world.smoothAt
	const TT = {};
	const smoothAt = ( x, z ) => {
		const E = x + 542002.5, N = 6589002.5 - z /* the files stand 2.5 m north-east: scripts/terrain/model.py */, tx = Math.floor( ( E - 526000 ) / 2000 ), ty = Math.floor( ( N - 6570000 ) / 2000 ), k = tx + '_' + ty;
		if ( ! TT[ k ] ) { try { const b = readFileSync( new URL( `../../public/city/s_${k}.bin`, import.meta.url ) ); TT[ k ] = new Int16Array( b.buffer, b.byteOffset, b.length / 2 ); } catch { TT[ k ] = null; } }
		const d = TT[ k ]; if ( ! d ) return 0;
		const gx = ( E - 526000 - tx * 2000 ) / 5, gy = ( N - 6570000 - ty * 2000 ) / 5, x0 = Math.floor( gx ), y0 = Math.floor( gy ), ax = gx - x0, ay = gy - y0, w = 401;
		return ( ( d[ y0 * w + x0 ] * ( 1 - ax ) + d[ y0 * w + x0 + 1 ] * ax ) * ( 1 - ay ) + ( d[ ( y0 + 1 ) * w + x0 ] * ( 1 - ax ) + d[ ( y0 + 1 ) * w + x0 + 1 ] * ax ) * ay ) / 20;
	};
	// (a ramp that starts outdoors, Mustika's: its open part is one of the map's sunk ramps, src/garage-ramps.json)
	const PIT = JSON.parse( readFileSync( new URL( '../../src/garage-ramps.json', import.meta.url ) ) );
	const PITS = new Function( 'LIST', readFileSync( new URL( '../../src/pits.js', import.meta.url ), 'utf8' ).replace( /^import .*$/mg, '' ).replace( /^export /mg, '' ) + '\nreturn { pitAt, floorAt, along };' )( PIT );
	const W2 = { ground: ( x, z ) => { const P = PITS.pitAt( x, z ); return P ? PITS.floorAt( P, PITS.along( P, x, z ) ) + 0.06 : smoothAt( x, z ) + 0.065; }, surface: () => 1, closest: () => null, raycast: () => null, treesNear() {}, setMask() {}, smoothAt };
	const M2 = new Real( W2, { add() {} } );
	const tmp = {}, P = new T3.Vector3();
	const walls = ( S, path, name, y0 ) => {

		let hits = 0, first = null, y = y0 ?? null;
		for ( let i = 0; i + 1 < path.length; i ++ ) {

			const a = path[ i ], b = path[ i + 1 ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), ux = ( b[ 0 ] - a[ 0 ] ) / L, uz = ( b[ 1 ] - a[ 1 ] ) / L;
			for ( let s = 0; s <= L; s += 0.5 ) {

				const x = a[ 0 ] + ux * s, z = a[ 1 ] + uz * s;
				y = M2.groundAt( x, z, y === null ? undefined : y + 0.4, () => W2.ground( x, z ) ) ?? W2.ground( x, z );
				for ( const o of [ - 0.85, 0, 0.85 ] ) {

					P.set( x - uz * o, y + 0.6, z + ux * o );
					const h = S.bvh.closestPointToPoint( P, tmp, 0, 0.62 );
					if ( h && h.distance < 0.62 ) { hits ++; if ( ! first ) { first = [ P.x.toFixed( 1 ), P.z.toFixed( 1 ), P.y.toFixed( 1 ), 'wall at', tmp.point.x.toFixed( 1 ), tmp.point.z.toFixed( 1 ), tmp.point.y.toFixed( 1 ) ]; } }

				}

			}

		}

		if ( hits ) fails ++;
		console.log( ( hits ? 'FAIL' : 'ok  ' ) + ` ${name}: ${hits ? hits + ' touches of a wall, first at ' + first.join( ' ' ) : 'clear of walls'}` );

	};
	for ( const S of M2.sites ) {

		if ( ! S.d.ramps.length && ! S.d.garages.length && ! S.d.t1 ) continue;
		M2.build( S );
		if ( S.d.t1 ) { // T1: in at the west drum, up every turn; on each level across the bridge, round the deck, out by the link; down the east drum

			const own = W2.ground; W2.ground = x => x < 3050 ? T1.GW : T1.GE; // the 5 m terrain here has the house's foot in it; the game lays the yard flat
			const { f, ring, DRUMS: [ w, e ], LEVELS, GW, GE } = T1, arc = ( D, a0, a1, r = 7.2 ) => { const o = []; for ( let a = a0; a <= a1; a += 5 ) o.push( f( ...ring( D, r, a ) ) ); return o; };
			for ( const r of [ 6.2, 7.2, 8.2 ] ) {

				const inn = [ f( - 1.5, 13.5 ), f( 1.5, 8.8 ), ...arc( w, 296, 304, r ) ], out = [ ...arc( e, 176, 190, 7.2 ), f( 144, 48 ), f( 143.6, 54 ) ];
				const upW = arc( w, - 56, w.knots[ w.knots.length - 1 ][ 0 ] - 14, r ), dnE = arc( e, e.knots[ 0 ][ 0 ] + 14, e.knots[ e.knots.length - 1 ][ 0 ], r );
				drive( `t1 up the west drum, r ${r}`, [ ...inn, ...upW ], GW, LEVELS[ 5 ][ 2 ], GW ); walls( S, [ ...inn, ...upW ], `t1 up the west drum, r ${r}`, GW );
				drive( `t1 down the east drum, r ${r}`, [ ...dnE, ...out ], GE, GE, LEVELS[ 5 ][ 2 ] ); walls( S, [ ...dnE, ...out ], `t1 down the east drum, r ${r}`, LEVELS[ 5 ][ 2 ] );

			}
			LEVELS.forEach( ( [ code, , y ], k ) => {

				const p = [ ...arc( w, - 60 + 360, - 40 + 360 ), f( 10, 4.4 ), f( 47, 5.6 ), f( 148, 5.6 ), f( 148, 21.5 ), f( 70, 21.5 ), f( 62, 14 ), f( 62, 6.2 ), f( 141, 6.2 ), f( 146.7, 14 ), f( 146.7, 30 ), ...arc( e, 128, 150 ) ];
				drive( `t1 ${code} drum to drum`, p, 40, k ? undefined : undefined, y ); walls( S, p, `t1 ${code} drum to drum`, y );

			} );
			W2.ground = own;

		}
		for ( const r of S.d.ramps ) {

			const p = r.pts, a = p[ 0 ], b = p[ 1 ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), ux = ( b[ 0 ] - a[ 0 ] ) / l, uz = ( b[ 1 ] - a[ 1 ] ) / l, e = p[ p.length - 1 ];
			const c = p[ p.length - 2 ], m = Math.hypot( e[ 0 ] - c[ 0 ], e[ 1 ] - c[ 1 ] ), vx = ( e[ 0 ] - c[ 0 ] ) / m, vz = ( e[ 1 ] - c[ 1 ] ) / m;
			const run = r.kind === 'down' ? 4 : 8;
			walls( S, [ [ a[ 0 ] - ux * 8, a[ 1 ] - uz * 8 ], ...p.map( q => [ q[ 0 ], q[ 1 ] ] ), [ e[ 0 ] + vx * run, e[ 1 ] + vz * run ] ], `${S.d.id} ${r.kind} way through`, a[ 2 ] - 0.06 );

		}

		// no open edge: everything a car can reach from the foot of the ramp, in half metres; where the surface drops 0.4 m a wall must stand (Martin, 26 Dec 2026:
		// "on the way down there are gaps, the car falls through": 86 such places round the ramp's mouth, the bridge and the roof ramp)
		if ( S.d.park ) {

			const seen = new Set(), st = [ S.d.ramps[ 0 ].pts[ 2 ].slice() ], open = [], ray = new T3.Ray(), G = ( x, z, y ) => M2.groundAt( x, z, y + 0.4, () => W2.ground( x, z ) ) ?? W2.ground( x, z );
			while ( st.length ) {

				const [ x, z, y ] = st.pop(), k = Math.round( x * 2 ) + ',' + Math.round( z * 2 ) + ',' + Math.round( y ); if ( seen.has( k ) ) continue; seen.add( k );
				for ( const [ dx, dz ] of [ [ 0.5, 0 ], [ - 0.5, 0 ], [ 0, 0.5 ], [ 0, - 0.5 ] ] ) {

					if ( y < 8.2 && x + dx < - 979 || CS.toUV( x + dx, z + dz )[ 0 ] > S.d.park.roofRamp.u + S.d.park.roofRamp.w / 2 && y > 20 ) continue; // out at the foot; the 0.7 m strip between the roof ramp and the deck's edge: no car fits in
					if ( [ 0.35, 0.6 ].some( h => { ray.origin.set( x, y + h, z ); ray.direction.set( dx * 2, 0, dz * 2 ); return S.bvh.raycastFirst( ray, 2, 0, 0.6 ); } ) ) continue;
					const n = G( x + dx, z + dz, y ); if ( n < y - 0.4 ) open.push( [ x + dx, z + dz, y, n ].map( q => q.toFixed( 1 ) ).join( ' ' ) ); else if ( n < y + 0.4 ) st.push( [ x + dx, z + dz, n ] );

				}

			}
			const bad = open.length > 2 || seen.size < 40000; if ( bad ) fails ++;
			console.log( `${bad ? 'FAIL' : 'ok  '} ${S.d.id} edges without a wall: ${open.length} of ${seen.size} places reached${open.length ? ', first at ' + open[ 0 ] : ''}` );

		}

		for ( const g of S.d.garages ) if ( g.plan.stack ) {

			walls( S, g.plan.up, `${S.d.id} garage up`, g.levels[ 0 ] ); walls( S, g.plan.down, `${S.d.id} garage down and out`, g.levels[ g.levels.length - 1 ] + 0.06 );
			// the open ramp round its bend, both lanes (Martin, 26 Dec 2026: the way in stood in the wrong place), and the walls that must stop a car
			for ( const [ name, L ] of [ [ 'in', [ [ 3213.3, 1583 ], [ 3213.3, 1595 ], [ 3213, 1600 ], [ 3211.2, 1602.3 ], [ 3208.4, 1602.8 ], [ 3190, 1602.8 ], [ 3180, 1603 ] ] ], [ 'out', [ [ 3180, 1606 ], [ 3190, 1606.3 ], [ 3207, 1606.2 ], [ 3212.5, 1605.6 ], [ 3216, 1602 ], [ 3217, 1597 ], [ 3217, 1583 ] ] ] ] ) walls( S, L, `ulemiste underground ${name}`, name === 'in' ? 39.7 : 35.6 );
			walls( S, [ [ 3214, 1712 ], [ 3213.5, 1692 ], [ 3213, 1670 ], [ 3214, 1650 ] ], 'ulemiste under the restaurants', 40.5 );
			const closed = ( x, z, y ) => { P.set( x, y + 0.6, z ); const h = S.bvh.closestPointToPoint( P, tmp, 0, 0.62 ); return h && h.distance < 0.62; }, open = [];
			const [ x0, z0, x1, z1 ] = g.box, door = z => g.doors.some( d => z > d[ 0 ] - 0.7 && z < d[ 1 ] + 0.7 );
			for ( let x = x0 + 1; x < x1; x += 0.5 ) for ( const z of [ z0, z1 ] ) if ( ! closed( x, z, W2.ground( x, z ) ) ) open.push( [ x, z ] );
			for ( let z = z0 + 1; z < z1; z += 0.5 ) for ( const x of [ x0, x1 ] ) if ( ! ( x === x1 && door( z ) ) && ! closed( x, z, W2.ground( x, z ) ) ) open.push( [ x, z ] );
			if ( open.length ) fails ++;
			console.log( open.length ? `FAIL ulemiste garage walls: a car gets through at ${open.slice( 0, 5 ).join( ' | ' )} (${open.length})` : 'ok   ulemiste garage walls: closed but for its doors' );

		}

		// the whole way from the street to the top deck: up the outer ramp, across the covered floor, up the inner ramp
		const br = S.d.ramps.find( r => r.kind === 'bridge' ), inn = S.d.ramps.find( r => r.kind === 'inner' );
		if ( br && inn ) {

			const a = inn.pts[ 0 ], c = inn.pts[ 1 ], l = Math.hypot( c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ] ), ux = ( c[ 0 ] - a[ 0 ] ) / l, uz = ( c[ 1 ] - a[ 1 ] ) / l;
			// (Kristiine: not straight across, the atrium stands between: `park.way`, scripts/kristiine/build.py)
			const path = [ ...br.pts.map( q => [ q[ 0 ], q[ 1 ] ] ), ...( ( S.d.park && S.d.park.way ) || [] ), [ a[ 0 ] - ux * 9, a[ 1 ] - uz * 9 ], [ a[ 0 ], a[ 1 ] ], [ c[ 0 ], c[ 1 ] ], [ c[ 0 ] + ux * 8, c[ 1 ] + uz * 8 ] ];
			walls( S, path, `${S.d.id} street to the top deck`, br.pts[ 0 ][ 2 ] - 0.06 );
			drive( `${S.d.id} street to the top deck, heights`, path, br.pts[ 0 ][ 2 ] - 0.06, c[ 2 ] + 0.06, br.pts[ 0 ][ 2 ] - 0.06 );
			if ( S.d.park ) { // Kristiine vigursõit: from the spawn on the roof, down the ramp, over the floor and the bridge into the stop box

				const C = CS.coursePath(), a = C[ 0 ], b = C[ 1 ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), e = C[ C.length - 1 ], q = C[ C.length - 2 ], w = Math.hypot( e[ 0 ] - q[ 0 ], e[ 1 ] - q[ 1 ] );
				const run = [ [ a[ 0 ] - ( b[ 0 ] - a[ 0 ] ) / l * 14, a[ 1 ] - ( b[ 1 ] - a[ 1 ] ) / l * 14 ], ...C.map( p => [ p[ 0 ], p[ 1 ] ] ), [ e[ 0 ] + ( e[ 0 ] - q[ 0 ] ) / w * 18, e[ 1 ] + ( e[ 1 ] - q[ 1 ] ) / w * 18 ] ];
				walls( S, run, 'Kristiine vigursõit', CS.ROOF );
				drive( 'Kristiine vigursõit, heights', run, 7, CS.LEVEL, CS.ROOF ); // (7: the yard under it)

			}

		}

	}

}

process.exit( fails ? 1 : 0 );
