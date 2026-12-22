import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Vigursõit (Martin, 13 Dec 2026: the gymkhana courses were hard to read and had cones only). What the three courses share:
//   - turquoise chevrons painted along the whole driving line (the kind colour of the discipline, src/kinds.js `gym`), so the
//     slalom's weave, the full circles and the way through the ship are drawn on the ground
//   - a painted word before every element (SLAALOM, 360°, KAHEKSA, HÜPE, TAGASIPÖÖRE, STOP)
//   - inflatable pillars to circle (in place of the lone cone), small kickers under an inflatable arch, a painted stop box
//     past the finish line (the clock runs until the car stands still in it: modes.js)
// One painted mesh, one label mesh (one atlas) and one mesh of solids per course: three draw calls.
// The elements are the ones gymkhana events use: slaloms, 180 and 360 degree turns, figure eights, a box to stop in, and from
// Gymkhana GRiD / DiRT 3 the small jumps under inflatables and the obstacles to donut round.

export const VIGUR = 0x2fd6d0;
export const STOP = { len: 20, w: 10, in0: 2.2, in1: 17.8 }; // the box past the line; the car's centre must stand between in0 and in1
const NAVY = 0x12202e, WHITE = 0xf3f5f4, YELLOW = 0xf2c014, DECK = 0x2b2e33;

// a kicker: ( x, z ) is the lip, ( dx, dz ) the way it is driven. Height above the ground under it at a point, or null off it
export function kicker( x, z, dx, dz, o = {} ) { const l = Math.hypot( dx, dz ) || 1; return { x, z, dx: dx / l, dz: dz / l, len: 5, h: 0.55, w: 7, back: 1.4, ...o }; }
export function kickH( k, x, z ) {

	const u = ( x - k.x ) * k.dx + ( z - k.z ) * k.dz + k.len, v = - ( x - k.x ) * k.dz + ( z - k.z ) * k.dx;
	if ( u < 0 || u > k.len + k.back || Math.abs( v ) > k.w / 2 ) return null;
	if ( u <= k.len ) { const s = u / k.len; return k.h * s * s; }
	return k.h * ( 1 - ( u - k.len ) / k.back );

}
export function kickAt( K, x, z ) { for ( const k of K ) { const h = kickH( k, x, z ); if ( h !== null ) return h; } return null; }

// ( x, z ) => true within r of a course's driving line (closed path of [ x, z ] points): the map's lamps, signs and benches
// that stand on the line are left out (roads.js buildProps asks main.js placeClear). Kaardipatrull mxna6mbt, 14 Dec 2026: a
// street lamp of the Vanasadam yard stood in the middle of the Sadama vigursõit lane
export function corridor( paths, r ) {

	const G = new Map(), C = 16, r2 = r * r, key = ( i, j ) => i * 100003 + j;
	for ( const P of paths ) for ( let i = 0; i < P.length; i ++ ) {

		const a = P[ i ], b = P[ ( i + 1 ) % P.length ];
		if ( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) > 30 ) continue; // a jump back to the start of another piece
		const seg = [ a[ 0 ], a[ 1 ], b[ 0 ], b[ 1 ] ];
		for ( let ci = Math.floor( ( Math.min( a[ 0 ], b[ 0 ] ) - r ) / C ); ci <= Math.floor( ( Math.max( a[ 0 ], b[ 0 ] ) + r ) / C ); ci ++ )
			for ( let cj = Math.floor( ( Math.min( a[ 1 ], b[ 1 ] ) - r ) / C ); cj <= Math.floor( ( Math.max( a[ 1 ], b[ 1 ] ) + r ) / C ); cj ++ ) {

				const k = key( ci, cj ); let c = G.get( k ); if ( ! c ) G.set( k, c = [] ); c.push( seg );

			}

	}

	return ( x, z ) => {

		for ( const s of G.get( key( Math.floor( x / C ), Math.floor( z / C ) ) ) || [] ) {

			const dx = s[ 2 ] - s[ 0 ], dz = s[ 3 ] - s[ 1 ], l2 = dx * dx + dz * dz || 1;
			const t = Math.max( 0, Math.min( 1, ( ( x - s[ 0 ] ) * dx + ( z - s[ 1 ] ) * dz ) / l2 ) );
			if ( ( x - s[ 0 ] - dx * t ) ** 2 + ( z - s[ 1 ] - dz * t ) ** 2 < r2 ) return true;

		}

		return false;

	};

}

// the car's place in a track's stop box: gate 0 = { x, z, yaw } (modes.js). true when its centre is inside
export function inStop( g, x, z ) {

	const s = Math.sin( g.yaw ), c = Math.cos( g.yaw ), u = ( x - g.x ) * s + ( z - g.z ) * c, v = ( x - g.x ) * c - ( z - g.z ) * s;
	return u > STOP.in0 && u < STOP.in1 && Math.abs( v ) < STOP.w / 2 - 1;

}

const col = h => { const c = new THREE.Color( h ); return [ c.r, c.g, c.b ]; };
function tint( g, hex ) {

	const n = g.attributes.position.count, c = col( hex ), a = new Float32Array( n * 3 );
	for ( let i = 0; i < n; i ++ ) a.set( c, i * 3 );
	g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) );
	g.deleteAttribute( 'uv' );
	return g;

}

// an inflatable pillar: stacked bands, a rounded top
function pillarGeo( x, y, z, r, h, a = VIGUR, b = NAVY ) {

	const out = [], body = h - r * 0.6, n = Math.max( 3, Math.round( body / 0.75 ) ), bh = body / n;
	for ( let k = 0; k < n; k ++ ) out.push( tint( new THREE.CylinderGeometry( r * ( k === n - 1 ? 0.97 : 1 ), r * ( k ? 1 : 1.06 ), bh, 14, 1, true ).translate( x, y + bh * ( k + 0.5 ), z ).toNonIndexed(), k === 1 ? WHITE : k % 2 ? b : a ) );
	out.push( tint( new THREE.SphereGeometry( r * 0.97, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2 ).scale( 1, 0.6, 1 ).translate( x, y + body, z ).toNonIndexed(), n % 2 ? b : a ) );
	return out;

}

// the arch's beam between two pillar tops
function beamGeo( ax, az, bx, bz, y, r ) {

	const L = Math.hypot( bx - ax, bz - az ), g = new THREE.CylinderGeometry( r, r, L, 10, 1, false ).rotateZ( Math.PI / 2 ).rotateY( - Math.atan2( bz - az, bx - ax ) ).translate( ( ax + bx ) / 2, y, ( az + bz ) / 2 );
	return tint( g.toNonIndexed(), NAVY );

}

// a kicker as a solid: a curved deck with a yellow lip, turquoise sides, a short back
function kickerGeo( k, y0 ) {

	const P = [], C = [], N = 6, hw = k.w / 2;
	const at = ( u, v, h ) => { const x = k.x + k.dx * ( u - k.len ) - k.dz * v, z = k.z + k.dz * ( u - k.len ) + k.dx * v; return [ x, y0( x, z ) + h, z ]; };
	const quad = ( a, b, c, d, hex ) => { const q = col( hex ); for ( const p of [ a, b, c, a, c, d ] ) { P.push( ...p ); C.push( ...q ); } };
	const H = i => k.h * ( i / N ) ** 2 + 0.03;
	for ( let i = 0; i < N; i ++ ) {

		const u0 = k.len * i / N, u1 = k.len * ( i + 1 ) / N;
		quad( at( u0, - hw, H( i ) ), at( u0, hw, H( i ) ), at( u1, hw, H( i + 1 ) ), at( u1, - hw, H( i + 1 ) ), i === N - 1 ? YELLOW : DECK );
		for ( const v of [ - hw, hw ] ) quad( at( u0, v, 0 ), at( u1, v, 0 ), at( u1, v, H( i + 1 ) ), at( u0, v, H( i ) ), VIGUR );

	}

	quad( at( k.len, - hw, H( N ) ), at( k.len, hw, H( N ) ), at( k.len + k.back, hw, 0 ), at( k.len + k.back, - hw, 0 ), NAVY );
	for ( const v of [ - hw, hw ] ) { const q = col( VIGUR ); for ( const p of [ at( k.len, v, 0 ), at( k.len + k.back, v, 0 ), at( k.len, v, H( N ) ) ] ) { P.push( ...p ); C.push( ...q ); } }
	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) );
	g.setAttribute( 'color', new THREE.Float32BufferAttribute( C, 3 ) );
	g.computeVertexNormals();
	return g;

}

// o = {
//   path: [ [ x, z ] ... ] the driving line (3 m apart, closed), yAt( x, z ): what the paint lies on (kickers included),
//   y0( x, z ): the ground without the kickers, stop: gate 0 { x, z, yaw } or null,
//   pillars: [ [ x, z, r, h ] ], kickers: [ kicker() ], labels: [ { text, x, z, dx, dz, w?, h? } ], noChev( x, z ): no chevron here,
//   every: a chevron every so many path points (3), a path point, a label, `stop` and a pillar ( [ , , , , y ] ) may carry a height: then
//   yAt( x, z, y ) is asked for the surface nearest to it (Kristiine: the line runs over itself on two levels),
//   paintLift: metres the paint floats above yAt }
// -> { group, posts: what a car hits (world.treesNear), kickers }
export function buildVigur( o ) {

	const group = new THREE.Group(), lift = o.paintLift === undefined ? 0.05 : o.paintLift, posts = [];
	const C = o.path, n = C.length, yAt = o.yAt, y0 = o.y0 || o.yAt;

	const labels = ( o.labels || [] ).slice();
	if ( o.stop ) { const g = o.stop, sx = Math.sin( g.yaw ), sz = Math.cos( g.yaw ); labels.push( { text: 'STOP', x: g.x + sx * 9, z: g.z + sz * 9, y: g.y, dx: sx, dz: sz, h: 6 } ); }
	const onWord = ( x, z, y ) => labels.some( L => Math.hypot( x - L.x, z - L.z ) < ( L.h || 5.5 ) / 2 + 2.2 && ! ( Math.abs( L.y - y ) > 2 ) ); // no chevron under a word
	// ---- paint: chevrons along the line, the stop box ----
	{

		const P = [], K = [], cy = col( VIGUR ), cs = col( YELLOW );
		const quad = ( a, b, c, d, q, y ) => { for ( const p of [ a, b, c, a, c, d ] ) { P.push( p[ 0 ], yAt( p[ 0 ], p[ 1 ], y ) + lift, p[ 1 ] ); K.push( ...q ); } };
		for ( let i = 2; i < n; i += o.every || 3 ) {

			const p = C[ i ], a = C[ ( i - 1 + n ) % n ], b = C[ o.open ? Math.min( n - 1, i + 1 ) : ( i + 1 ) % n ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1; // (o.open: the line is not a loop)
			if ( onWord( p[ 0 ], p[ 1 ], p[ 2 ] ) || ( o.noChev && o.noChev( p[ 0 ], p[ 1 ] ) ) ) continue;
			const dx = ( b[ 0 ] - a[ 0 ] ) / l, dz = ( b[ 1 ] - a[ 1 ] ) / l, at = ( u, v ) => [ p[ 0 ] + dx * u - dz * v, p[ 1 ] + dz * u + dx * v ];
			for ( const s of [ - 1, 1 ] ) quad( at( 1.25, 0 ), at( - 0.25, 1.35 * s ), at( - 0.95, 1.35 * s ), at( 0.5, 0 ), cy, p[ 2 ] );

		}

		if ( o.stop ) {

			const g = o.stop, sx = Math.sin( g.yaw ), sz = Math.cos( g.yaw ), hw = STOP.w / 2, t = 0.3;
			const at = ( u, v ) => [ g.x + sx * u + sz * v, g.z + sz * u - sx * v ];
			const bar = ( u0, v0, u1, v1 ) => quad( at( u0, v0 ), at( u1, v0 ), at( u1, v1 ), at( u0, v1 ), cs, g.y );
			bar( 0.9, - hw, STOP.len, - hw + t ); bar( 0.9, hw - t, STOP.len, hw ); bar( STOP.len - t, - hw, STOP.len, hw );
			for ( let v = - hw + 1; v < hw - 1; v += 1.6 ) bar( STOP.len - 1.6, v, STOP.len - 0.7, v + 0.8 ); // a hatched end: the far edge of the box

		}

		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) );
		g.setAttribute( 'color', new THREE.Float32BufferAttribute( K, 3 ) );
		g.computeVertexNormals();
		const m = new THREE.Mesh( g, new THREE.MeshLambertMaterial( { vertexColors: true, emissive: 0x0d3f3d, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 2.5, polygonOffsetUnits: - 14 } ) );
		m.renderOrder = 4; m.frustumCulled = false;
		group.add( m );

	}

	// ---- painted words: one atlas, a row each ----
	if ( labels.length ) {

		const words = [ ...new Set( labels.map( l => l.text ) ) ], R = words.length, cw = 1024, rh = 128;
		const cv = document.createElement( 'canvas' ); cv.width = cw; cv.height = rh * R;
		const x = cv.getContext( '2d' ), wide = {};
		x.textBaseline = 'middle'; x.fillStyle = '#f3f5f4';
		words.forEach( ( w, k ) => { let fs = 112; x.font = `900 ${fs}px Arial, sans-serif`; while ( x.measureText( w ).width > cw - 16 && fs > 40 ) { fs -= 4; x.font = `900 ${fs}px Arial, sans-serif`; } wide[ w ] = ( x.measureText( w ).width + 8 ) / cw; x.fillText( w, 4, rh * ( k + 0.5 ) + 4 ); } );
		const tex = new THREE.CanvasTexture( cv ); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
		const P = [], U = [];
		for ( const L of labels ) {

			const l = Math.hypot( L.dx, L.dz ) || 1, dx = L.dx / l, dz = L.dz / l, rx = - dz, rz = dx, k = words.indexOf( L.text );
			const h = L.h || 5.5, w = L.w || Math.min( 9.5, h * ( wide[ L.text ] * cw / rh ) * 0.42 ), // stretched along the road like real road paint, so it reads from a car
				 u1 = wide[ L.text ], v0 = 1 - ( k + 1 ) / R, v1 = 1 - k / R;
			const at = ( a, b ) => { const px = L.x + rx * a + dx * b, pz = L.z + rz * a + dz * b; return [ px, yAt( px, pz, L.y ) + lift + 0.01, pz ]; };
			const q = [ [ at( - w / 2, - h / 2 ), 0, v0 ], [ at( w / 2, - h / 2 ), u1, v0 ], [ at( w / 2, h / 2 ), u1, v1 ], [ at( - w / 2, h / 2 ), 0, v1 ] ];
			for ( const i of [ 0, 1, 2, 0, 2, 3 ] ) { P.push( ...q[ i ][ 0 ] ); U.push( q[ i ][ 1 ], q[ i ][ 2 ] ); }

		}

		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) );
		g.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) );
		g.computeVertexNormals();
		const m = new THREE.Mesh( g, new THREE.MeshLambertMaterial( { map: tex, transparent: true, depthWrite: false, emissive: 0x222222, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 16 } ) );
		m.renderOrder = 6; m.frustumCulled = false;
		group.add( m );

	}

	// ---- solids: pillars, kickers and the arch over each kicker ----
	const G = [];
	const pillar = ( x, z, r, h, yr ) => { const y = y0( x, z, yr ); G.push( ...pillarGeo( x, y, z, r, h ) ); posts.push( { x, z, y, r, h, solid: true, kind: 'plastic' } ); };
	for ( const [ x, z, r = 1.2, h = 3.4, yr ] of o.pillars || [] ) pillar( x, z, r, h, yr );
	for ( const k of o.kickers || [] ) {

		if ( ! k.own ) G.push( kickerGeo( k, y0 ) ); // `own`: the site draws the ramp itself (bussipark.js: trailers)
		if ( k.arch === false ) continue;
		const v = k.w / 2 + 1.5, ax = k.x - k.dz * v, az = k.z + k.dx * v, bx = k.x + k.dz * v, bz = k.z - k.dx * v, ah = k.archH || 4.6;
		pillar( ax, az, 0.7, ah ); pillar( bx, bz, 0.7, ah );
		G.push( beamGeo( ax, az, bx, bz, ( y0( ax, az ) + y0( bx, bz ) ) / 2 + ah - 0.5, 0.62 ) );

	}

	if ( G.length ) {

		for ( const g of G ) if ( ! g.attributes.normal ) g.computeVertexNormals();
		const m = new THREE.Mesh( mergeGeometries( G, false ), new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide } ) );
		m.castShadow = true; m.frustumCulled = false; m.userData.sh = 1;
		group.add( m );

	}

	return { group, posts, kickers: o.kickers || [] };

}
