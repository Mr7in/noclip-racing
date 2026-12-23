import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The zoo's children's train (Martin, 23 Dec 2026: "lisa loomaaeda rongirajale rong, see on lasteatraktsioon. sõidad autoga kõrvale ja saad sõita", with a photo of it):
// a black steam-type engine with red wheel rims and one open turquoise wagon under a yellow and white awning, on the map's own closed loop of narrow track (169 m).
// It goes round by itself and halts at its stop. A car that comes near makes it stand; beside it the player may take the driver's seat (Enter / D-pad down / a tap):
// the pedals and the camera are the car's own, one to one, only the train is heavy; the horn is its whistle. The same key ends the ride; the car has stood where it was left.
const T = [ - 4457.32, 1338.92, - 4472.74, 1322.62, - 4486.08, 1308.51, - 4488.59, 1306.54, - 4491.53, 1305.12, - 4494.66, 1304.48, - 4498.05, 1304.62, - 4500.67, 1305.21, - 4503.13, 1306.42, - 4505.51, 1308.11, - 4507.09, 1309.83, - 4508.44, 1311.91, - 4509.52, 1314.69, - 4509.94, 1317.92, - 4509.61, 1320.81, - 4508.24, 1324.25, - 4506.16, 1327.12, - 4477.32, 1357.82, - 4474.69, 1359.82, - 4471.35, 1361.43, - 4468.5, 1361.98, - 4465.24, 1361.8, - 4462.37, 1360.93, - 4460.21, 1359.75, - 4458.37, 1358.3, - 4456.49, 1356.06, - 4455.11, 1353.7, - 4454.32, 1351.14, - 4453.92, 1347.77, - 4454.34, 1344.61, - 4455.53, 1341.57 ];
const N = T.length / 2, S = [ 0 ];
for ( let i = 0; i < N; i ++ ) { const j = ( i + 1 ) % N; S.push( S[ i ] + Math.hypot( T[ 2 * j ] - T[ 2 * i ], T[ 2 * j + 1 ] - T[ 2 * i + 1 ] ) ); }
const LEN = S[ N ], CX = - 4482, CZ = 1333, STOP = 24, CRUISE = 1.9, VMAX = 7, BACK = 2.8, RAIL = 0.2, SHOW = 420;
export const ZOO = [ CX, CZ ];
function on( s, out ) { // the point of the loop at s metres

	s = ( ( s % LEN ) + LEN ) % LEN;
	let i = 0; while ( i < N - 1 && S[ i + 1 ] <= s ) i ++;
	const j = ( i + 1 ) % N, t = ( s - S[ i ] ) / ( S[ i + 1 ] - S[ i ] );
	return out.set( T[ 2 * i ] + ( T[ 2 * j ] - T[ 2 * i ] ) * t, 0, T[ 2 * i + 1 ] + ( T[ 2 * j + 1 ] - T[ 2 * i + 1 ] ) * t );

}

// no tree or street furniture within 3.2 m of the rails (Martin, 23 Dec 2026: trees stood on the track)
export function zooTrackClear( x, z ) {

	if ( x < - 4515 || x > - 4448 || z < 1299 || z > 1367 ) return false;
	for ( let i = 0; i < N; i ++ ) { const j = ( i + 1 ) % N, ax = T[ 2 * i ], az = T[ 2 * i + 1 ], dx = T[ 2 * j ] - ax, dz = T[ 2 * j + 1 ] - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz ) ) ); if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < 3.2 ) return true; }
	return false;

}

const BLACK = 0x272b30, GREY = 0x6d747a, RED = 0xc3202b, WHITE = 0xf1f1ec, STEEL = 0xb9bec2, TEAL = 0x1b8f98, TEAL2 = 0x12727b, SKY = 0x8fd0dc, YEL = 0xf0c630, WOOD = 0x8a6a45, GOLD = 0xc9a54a, SKIN = 0xd9a47e;
const C = new THREE.Color();
function paint( g, hex ) {

	g = g.index ? g.toNonIndexed() : g; g.deleteAttribute( 'uv' ); C.set( hex );
	const n = g.attributes.position.count, a = new Float32Array( n * 3 );
	for ( let i = 0; i < n; i ++ ) a.set( [ C.r, C.g, C.b ], i * 3 );
	g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); return g;

}
// parts in the body's frame: +x forward, y up from the rail's top, z to the right
const box = ( x0, x1, y0, y1, z0, z1, c ) => paint( new THREE.BoxGeometry( x1 - x0, y1 - y0, z1 - z0 ).translate( ( x0 + x1 ) / 2, ( y0 + y1 ) / 2, ( z0 + z1 ) / 2 ), c );
const cylX = ( x0, x1, y, z, r, c, n = 20 ) => paint( new THREE.CylinderGeometry( r, r, x1 - x0, n ).rotateZ( Math.PI / 2 ).translate( ( x0 + x1 ) / 2, y, z ), c );
const cylY = ( x, z, y0, y1, r0, r1, c, n = 14 ) => paint( new THREE.CylinderGeometry( r1, r0, y1 - y0, n ).translate( x, ( y0 + y1 ) / 2, z ), c );
const cylZ = ( x, y, z0, z1, r, c, n = 18 ) => paint( new THREE.CylinderGeometry( r, r, z1 - z0, n ).rotateX( Math.PI / 2 ).translate( x, y, ( z0 + z1 ) / 2 ), c );
function rod( a, b, r, c ) { const A = new THREE.Vector3( ...a ), B = new THREE.Vector3( ...b ), d = B.clone().sub( A ), l = d.length(); return paint( new THREE.CylinderGeometry( r, r, l, 6 ).applyQuaternion( new THREE.Quaternion().setFromUnitVectors( new THREE.Vector3( 0, 1, 0 ), d.divideScalar( l ) ) ).translate( ( A.x + B.x ) / 2, ( A.y + B.y ) / 2, ( A.z + B.z ) / 2 ), c ); }
function person( G, x, y, z, shirt, k = 1, hat = 0 ) { // sitting, facing forward

	G.push( paint( new THREE.CapsuleGeometry( 0.15 * k, 0.28 * k, 3, 10 ).translate( x, y + 0.3 * k, z ), shirt ), paint( new THREE.SphereGeometry( 0.115 * k, 12, 9 ).translate( x + 0.02, y + 0.7 * k, z ), SKIN ), box( x, x + 0.36 * k, y, y + 0.13 * k, z - 0.15 * k, z + 0.15 * k, 0x2f3b52 ) );
	for ( const s of [ - 1, 1 ] ) G.push( rod( [ x, y + 0.44 * k, z + s * 0.17 * k ], [ x + 0.34 * k, y + 0.32 * k, z + s * 0.13 * k ], 0.045 * k, shirt ) );
	G.push( hat ? cylY( x, z, y + 0.76 * k, y + 0.86 * k, 0.12 * k, 0.13 * k, hat, 12 ) : paint( new THREE.SphereGeometry( 0.121 * k, 12, 6, 0, 6.3, 0, 1.4 ).translate( x, y + 0.72 * k, z ), 0x4a3524 ) );

}
function wheel( r, rim, z ) { // a pair on its axle, round the origin

	const G = [ cylZ( 0, 0, - z, z, 0.03, GREY, 8 ) ];
	for ( const s of [ - 1, 1 ] ) {

		const a = s > 0 ? z - 0.02 : - z - 0.05;
		G.push( cylZ( 0, 0, a, a + 0.07, r, 0x2a2d30, 22 ), cylZ( 0, 0, s > 0 ? a + 0.07 : a - 0.012, s > 0 ? a + 0.082 : a, r * 0.86, rim, 22 ), cylZ( 0, 0, s > 0 ? a + 0.08 : a - 0.02, s > 0 ? a + 0.09 : a, r * 0.62, 0x1c1e20, 22 ) );
		for ( let k = 0; k < 4; k ++ ) G.push( paint( new THREE.BoxGeometry( r * 1.3, 0.035, 0.012 ).rotateZ( k * Math.PI / 4 ).translate( 0, 0, s > 0 ? a + 0.095 : a - 0.025 ), rim ) );
		G.push( cylZ( 0, 0, s > 0 ? a + 0.08 : a - 0.04, s > 0 ? a + 0.11 : a, 0.05, STEEL, 10 ) );

	}

	return mergeGeometries( G );

}

function engine() {

	const G = [], W = 0.62; // half width
	G.push( box( - 1.5, 1.42, 0.24, 0.42, - 0.5, 0.5, BLACK ), box( - 1.62, - 0.05, 0.36, 0.44, - W, W, BLACK ) ); // frame, cab floor
	// the cab: back panel, corner posts, a front wall with a window, the arched grey roof
	for ( const z of [ - W, W - 0.05 ] ) { G.push( box( - 1.55, - 1.05, 0.44, 1.92, z, z + 0.05, BLACK ), box( - 0.36, - 0.02, 0.44, 1.92, z, z + 0.05, BLACK ), box( - 1.05, - 0.36, 1.72, 1.92, z, z + 0.05, BLACK ), box( - 1.05, - 0.36, 0.44, 0.56, z, z + 0.05, STEEL ) ); }
	G.push( box( - 1.55, - 1.5, 0.44, 1.1, - W, W, BLACK ), box( - 1.55, - 1.5, 1.72, 1.92, - W, W, BLACK ), box( - 0.07, - 0.02, 0.44, 1.15, - W, W, BLACK ), box( - 0.07, - 0.02, 1.68, 1.92, - W, W, BLACK ), box( - 1.35, - 0.95, 0.44, 0.84, - 0.4, 0.4, WOOD ) );
	for ( let i = 0; i < 8; i ++ ) { // roof strips across an arc

		const a = ( i / 8 - 0.5 ) * 1.5, b = ( ( i + 1 ) / 8 - 0.5 ) * 1.5, R = 1.02, y = 2.12 - R, m = ( a + b ) / 2, w = 2 * R * Math.sin( ( b - a ) / 2 ) + 0.01;
		G.push( paint( new THREE.BoxGeometry( 1.8, 0.04, w ).rotateX( m ).translate( - 0.79, y + R * Math.cos( m ), R * Math.sin( m ) ), GREY ) );

	}
	for ( const x of [ - 1.55, - 0.07 ] ) G.push( box( x, x + 0.05, 1.9, 2.02, - 0.5, 0.5, BLACK ) );
	// boiler, its bands and front plate, saddle, running boards
	G.push( cylX( - 0.02, 1.52, 0.86, 0, 0.4, BLACK, 26 ), cylX( 1.5, 1.58, 0.86, 0, 0.37, 0x23262a, 26 ), cylX( 1.57, 1.6, 0.86, 0, 0.3, 0x0e0f11, 22 ), cylX( 1.59, 1.64, 0.86, 0, 0.05, GOLD, 12 ), box( 0.9, 1.45, 0.4, 0.6, - 0.3, 0.3, BLACK ) );
	for ( const x of [ 0.08, 1.4 ] ) G.push( cylX( x, x + 0.035, 0.86, 0, 0.408, STEEL, 26 ) );
	for ( const s of [ - 1, 1 ] ) {

		G.push( box( - 0.02, 1.3, 0.42, 0.47, s > 0 ? 0.3 : - W, s > 0 ? W : - 0.3, BLACK ), cylX( 0.82, 1.22, 0.33, s * 0.52, 0.1, BLACK, 14 ), cylX( 1.2, 1.24, 0.33, s * 0.52, 0.105, STEEL, 14 ) );
		G.push( rod( [ 0.12, 1.0, s * 0.46 ], [ 1.36, 1.0, s * 0.46 ], 0.014, STEEL ) ); for ( const x of [ 0.12, 0.74, 1.36 ] ) G.push( rod( [ x, 1.0, s * 0.46 ], [ x, 0.95, s * 0.36 ], 0.012, STEEL ) );
		G.push( rod( [ - 1.02, 0.6, s * ( W + 0.05 ) ], [ - 1.02, 1.6, s * ( W + 0.05 ) ], 0.014, STEEL ), rod( [ - 0.39, 0.6, s * ( W + 0.05 ) ], [ - 0.39, 1.6, s * ( W + 0.05 ) ], 0.014, STEEL ), box( - 0.95, - 0.45, 0.16, 0.2, s > 0 ? W - 0.1 : - W - 0.12, s > 0 ? W + 0.12 : - W + 0.1, BLACK ) );

	}
	// chimney with its silver cap, sand dome, bell, lamp
	G.push( cylY( 1.12, 0, 1.2, 1.78, 0.13, 0.17, BLACK, 18 ), cylY( 1.12, 0, 1.76, 1.94, 0.2, 0.22, STEEL, 18 ), cylY( 1.12, 0, 1.935, 1.945, 0.17, 0.17, 0x0b0b0c, 18 ), cylY( 0.62, 0, 1.2, 1.36, 0.13, 0.12, BLACK, 14 ), paint( new THREE.SphereGeometry( 0.12, 14, 8, 0, 6.3, 0, 1.6 ).translate( 0.62, 1.36, 0 ), GOLD ) );
	G.push( box( 1.36, 1.52, 1.24, 1.42, - 0.09, 0.09, BLACK ), cylX( 1.52, 1.55, 1.33, 0, 0.075, 0xfff3c8, 14 ), cylY( 0.3, 0, 1.24, 1.36, 0.08, 0.05, GOLD, 12 ) );
	// the white cow-catcher: a fan of bars
	G.push( box( 1.42, 1.5, 0.28, 0.42, - 0.55, 0.55, RED ) );
	for ( let i = - 5; i <= 5; i ++ ) G.push( rod( [ 1.5, 0.38, i * 0.085 ], [ 2.0 - Math.abs( i ) * 0.045, 0.07, i * 0.1 ], 0.017, WHITE ) );
	for ( const s of [ - 1, 1 ] ) G.push( rod( [ 2.01, 0.07, 0 ], [ 1.775, 0.07, s * 0.5 ], 0.02, WHITE ) );
	person( G, - 1.15, 0.84, 0, RED, 1, 0x2a2d30 );
	return mergeGeometries( G );

}

function wagon() {

	const G = [], X = 1.5, W = 0.66, Y0 = 0.36, Y1 = 1.12;
	G.push( box( - X, X, 0.28, Y0 + 0.02, - W, W, BLACK ), box( - X - 0.32, - X, 0.27, 0.33, - 0.05, 0.05, GREY ), box( X, X + 0.36, 0.27, 0.33, - 0.05, 0.05, GREY ) );
	for ( const s of [ - 1, 1 ] ) { // two panels a side with the way in between them, a light blue stripe, a grey shield on each

		const z0 = s > 0 ? W - 0.05 : - W, z1 = z0 + 0.05, zo = s > 0 ? [ z1, z1 + 0.012 ] : [ z0 - 0.012, z0 ];
		for ( const [ a, b ] of [ [ - X, - 0.3 ], [ 0.3, X ] ] ) {

			G.push( box( a, b, Y0, Y1, z0, z1, TEAL ), box( a, b, Y1, Y1 + 0.03, z0 - 0.01, z1 + 0.01, TEAL2 ), box( a, b, Y0 + 0.12, Y0 + 0.24, ...zo, SKY ) );
			const m = ( a + b ) / 2, sh = new THREE.Shape( [ [ - 0.1, 0.12 ], [ - 0.1, - 0.03 ], [ - 0.06, - 0.11 ], [ 0, - 0.15 ], [ 0.06, - 0.11 ], [ 0.1, - 0.03 ], [ 0.1, 0.12 ] ].map( p => new THREE.Vector2( ...p ) ) );
			for ( const [ k, c, d ] of [ [ 1, 0xd3d8da, 0.014 ], [ 0.72, 0x7f8a90, 0.02 ] ] ) G.push( paint( new THREE.ShapeGeometry( sh ).scale( k, k, 1 ).rotateY( s > 0 ? 0 : Math.PI ).translate( m, 0.84, s > 0 ? z1 + d : z0 - d ), c ) );

		}

	}
	for ( const x of [ - X, X - 0.05 ] ) G.push( box( x, x + 0.05, Y0, Y1, - W, W, TEAL ) );
	for ( const x of [ - 1.15, - 0.48, 0.62 ] ) G.push( box( x - 0.17, x + 0.17, 0.72, 0.77, - 0.56, 0.56, 0x23262a ), box( x - 0.15, x - 0.11, 0.38, 0.72, - 0.5, 0.5, 0x23262a ), box( x - 0.2, x - 0.17, 0.77, 1.16, - 0.56, 0.56, 0x23262a ) );
	for ( const x of [ - X + 0.04, - 0.33, 0.33, X - 0.04 ] ) for ( const s of [ - 1, 1 ] ) G.push( rod( [ x, 0.38, s * ( W - 0.025 ) ], [ x, 1.98, s * ( W - 0.025 ) ], 0.02, 0x17191b ) );
	// the awning: stripes along the arch, the scalloped edge hangs down all round
	const K = 17, x0 = - X - 0.14, w = ( 2 * X + 0.28 ) / K, A = 7, at = i => { const a = ( i / A - 0.5 ) * 1.02, R = 1.52; return [ 2.2 - R + R * Math.cos( a ), R * Math.sin( a ) ]; };
	const P = [ [], [] ], tri = ( c, ...p ) => P[ c ].push( ...p );
	for ( let k = 0; k < K; k ++ ) {

		const a = x0 + k * w, b = a + w, c = k % 2;
		for ( let i = 0; i < A; i ++ ) { const [ y0, z0 ] = at( i ), [ y1, z1 ] = at( i + 1 ); tri( c, a, y0, z0, b, y1, z1, b, y0, z0, a, y0, z0, a, y1, z1, b, y1, z1 ); }
		for ( const i of [ 0, A ] ) { const [ y, z ] = at( i ), n = 6; for ( let j = 0; j < n; j ++ ) { const u = j / n, v = ( j + 1 ) / n, h = t => y - 0.1 - 0.07 * Math.sin( t * Math.PI ); tri( c, a + u * w, y, z, a + u * w, h( u ), z, a + v * w, h( v ), z, a + u * w, y, z, a + v * w, h( v ), z, a + v * w, y, z ); } }

	}
	for ( const x of [ x0, - x0 ] ) for ( let i = 0; i < A; i ++ ) { const [ y0, z0 ] = at( i ), [ y1, z1 ] = at( i + 1 ), m = ( z0 + z1 ) / 2; tri( i % 2, x, y0, z0, x, y0 - 0.1, z0, x, ( y0 + y1 ) / 2 - 0.17, m, x, y0, z0, x, ( y0 + y1 ) / 2 - 0.17, m, x, y1, z1, x, y1, z1, x, ( y0 + y1 ) / 2 - 0.17, m, x, y1 - 0.1, z1 ); }
	P.forEach( ( p, c ) => { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( new Float32Array( p.length / 3 * 2 ), 2 ) ); g.computeVertexNormals(); G.push( paint( g, c ? YEL : WHITE ) ); } );
	person( G, - 1.13, 0.77, - 0.28, 0x2f7fd0, 0.8 ); person( G, - 1.13, 0.77, 0.26, 0xe9a13a, 0.75 ); person( G, 0.64, 0.77, 0.05, 0xd8486b, 0.8 );
	return mergeGeometries( G );

}

export class ZooTrain {

	constructor( world, scene ) {

		this.world = world; this.scene = scene; this.group = null; this.riding = false; this.near = false;
		this.s = STOP; this.v = 0; this.hold = 6; this.laps = 0; this.odo = 0; this.t = 0; this.puffT = 0; this.solid = null;
		this.pos = new THREE.Vector3( CX, 0, CZ ); this.yaw = 0;
		// what the driving camera and the speedometer read instead of the car while riding (main.js `driven`)
		this.body = { vpos: new THREE.Vector3( CX, 0, CZ ), vel: new THREE.Vector3(), angVel: new THREE.Vector3(), quat: new THREE.Quaternion(), yaw: 0, speed: 0, steer: 0 }; this.body.pos = this.body.vpos;
		const W = world, me = this, closest = W.closest.bind( W ), tmp = new THREE.Vector3();
		// a train is no ghost: a car runs up against its two bodies, wherever they are (boxes on the frame's two poses)
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			if ( ! me.group || Math.abs( p.x - CX ) > 60 || Math.abs( p.z - CZ ) > 60 ) return best;
			for ( const b of me.bodies ) {

				const c = Math.cos( b.g.rotation.y ), s = Math.sin( b.g.rotation.y ), dx = p.x - b.g.position.x, dz = p.z - b.g.position.z, y = b.g.position.y;
				const lx = dx * c - dz * s, lz = dx * s + dz * c, qx = Math.max( - b.x, Math.min( b.x, lx ) ), qz = Math.max( - 0.66, Math.min( 0.66, lz ) ), qy = Math.max( y, Math.min( y + 2.1, p.y ) );
				const d = Math.hypot( lx - qx, lz - qz, p.y - qy );
				if ( d >= ( best ? best.distance : maxD ) ) continue;
				tmp.set( b.g.position.x + qx * c + qz * s, qy, b.g.position.z - qx * s + qz * c );
				best = { point: tmp.clone(), distance: d }; if ( target ) target.copy( tmp );

			}

			return best;

		};

	}

	build() {

		const g = this.group = new THREE.Group(), M = new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide } );
		const body = ( geo, x, axles, r, rim, z ) => {

			const b = new THREE.Group(), m = new THREE.Mesh( geo, M ); m.castShadow = true; m.receiveShadow = true; b.add( m );
			const wg = wheel( r, rim, z ), W = axles.map( a => { const w = new THREE.Mesh( wg, M ); w.position.set( a, r, 0 ); b.add( w ); return w; } );
			g.add( b ); return { g: b, x, axles, W, r };

		};
		this.bodies = [ body( engine(), 1.75, [ - 0.8, 0.72 ], 0.21, RED, 0.36 ), body( wagon(), 1.55, [ - 0.85, 0.85 ], 0.15, STEEL, 0.36 ) ];
		// the gold name on the boiler's sides
		const cv = document.createElement( 'canvas' ); cv.width = 256; cv.height = 48;
		const q = cv.getContext( '2d' ); q.fillStyle = '#d8b65a'; q.font = '700 34px Georgia, serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText( 'LOOMAAED', 128, 26 );
		const tx = new THREE.CanvasTexture( cv ); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
		for ( const s of [ - 1, 1 ] ) { const m = new THREE.Mesh( new THREE.PlaneGeometry( 0.86, 0.16 ), new THREE.MeshStandardMaterial( { map: tx, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: - 2 } ) ); m.position.set( 0.72, 0.86, s * 0.412 ); m.rotation.y = s > 0 ? 0 : Math.PI; this.bodies[ 0 ].g.add( m ); }
		// steam: a handful of soft puffs
		const pc = document.createElement( 'canvas' ); pc.width = pc.height = 64; const p2 = pc.getContext( '2d' ), gr = p2.createRadialGradient( 32, 32, 2, 32, 32, 31 ); gr.addColorStop( 0, 'rgba(255,255,255,.75)' ); gr.addColorStop( 1, 'rgba(255,255,255,0)' ); p2.fillStyle = gr; p2.fillRect( 0, 0, 64, 64 );
		const pt = new THREE.CanvasTexture( pc );
		this.puffs = Array.from( { length: 8 }, () => { const s = new THREE.Sprite( new THREE.SpriteMaterial( { map: pt, transparent: true, depthWrite: false, opacity: 0 } ) ); s.visible = false; s.t = 9; g.add( s ); return s; } );
		this.scene.add( g ); this.pose();

	}

	pose() {

		const A = new THREE.Vector3(), B = new THREE.Vector3(), W = this.world, H = p => W.heightSmooth( p.x, p.z ) + RAIL;
		this.bodies.forEach( ( b, i ) => {

			const mid = this.s - i * 3.42;
			on( mid + b.axles[ 0 ], A ); on( mid + b.axles[ 1 ], B ); const ya = H( A ), yb = H( B ), l = Math.hypot( B.x - A.x, B.z - A.z ), ux = ( B.x - A.x ) / l, uz = ( B.z - A.z ) / l, k = - b.axles[ 0 ];
			b.g.position.set( A.x + ux * k, ya + ( yb - ya ) * k / l, A.z + uz * k );
			b.g.rotation.set( 0, Math.atan2( - uz, ux ), Math.atan2( yb - ya, l ), 'YXZ' );
			for ( const w of b.W ) w.rotation.z = - this.odo / b.r;

		} );
		this.pos.copy( this.bodies[ 0 ].g.position ); this.yaw = this.bodies[ 0 ].g.rotation.y;

	}

	// the nearest of the two bodies to a point
	dist( x, z ) { return this.group ? Math.min( ...this.bodies.map( b => Math.hypot( b.g.position.x - x, b.g.position.z - z ) ) ) : 1e9; }

	// a car left on the track or half over it: where it stands clear of the train, 3.4 m off the rails (null: it does already)
	aside( x, z ) { const p = new THREE.Vector3(), b = new THREE.Vector3(); let m = 1e9; for ( let s = 0; s < LEN; s += 0.5 ) { on( s, p ); const d = Math.hypot( p.x - x, p.z - z ); if ( d < m ) { m = d; b.copy( p ); } } if ( m >= 3.3 ) return null; const k = 3.4 / Math.max( 0.01, m ); return m < 0.05 ? [ b.x + 3.4, b.z ] : [ b.x + ( x - b.x ) * k, b.z + ( z - b.z ) * k ]; }

	start() { this.riding = true; this.near = false; this.laps = 0; this.from = this.odo; this.whistle(); }
	stop() { this.riding = false; this.hold = 8; }

	// dt, the car's place and speed; free: the player may be asked now; ctl: gas, brake, steering while riding
	update( dt, x, z, speed, free, ctl ) {

		const d = Math.hypot( x - CX, z - CZ );
		if ( ! this.group ) { if ( d < SHOW ) this.build(); else return; }
		this.group.visible = d < SHOW || this.riding;
		if ( ! this.group.visible || ! dt ) return;
		dt = Math.min( dt, 0.1 );
		const dc = this.dist( x, z );
		this.near = free && ! this.riding && dc < 11 && Math.abs( speed ) < 1.6;
		let want;
		if ( this.riding ) {

			// the car's own pedals, with a train's weight: gas pulls away slowly, let go and it rolls on, the brake stops it and then backs it up, the handbrake is the train's brake
			const gas = ctl.gas || 0, brk = ctl.brk || 0, v = this.v;
			let a = v > 0.01 ? - 0.1 : v < - 0.01 ? 0.1 : 0;
			if ( gas > 0.05 ) a = v < - 0.05 ? 1.5 * gas : 0.85 * gas * Math.max( 0, 1 - v / VMAX );
			if ( brk > 0.05 ) a = v > 0.05 ? - 1.5 * brk : - 0.55 * brk * Math.max( 0, 1 + v / BACK );
			if ( ctl.hand ) a = Math.abs( v ) < 0.05 ? 0 : - 2 * Math.sign( v );
			const w = v + a * dt; this.v = gas < 0.05 && brk < 0.05 && w * v <= 0 || ctl.hand && w * v <= 0 ? 0 : w;
			this.laps = Math.max( 0, Math.floor( ( this.odo - this.from ) / LEN ) );
			const y0 = this.yaw; this.b0 = this.b0 ?? y0; const w0 = Math.atan2( Math.sin( y0 - this.b0 ), Math.cos( y0 - this.b0 ) ) / dt; this.b0 = y0;
			const B = this.body, fx = Math.cos( y0 ), fz = - Math.sin( y0 );
			B.vpos.set( this.pos.x - fx * 1.5, this.pos.y + 0.75, this.pos.z - fz * 1.5 ); B.vel.set( fx * this.v, 0, fz * this.v ); B.yaw = Math.atan2( fx, fz ); B.speed = this.v; B.angVel.y = w0;

		} else {

			// a halt at the stop each time round, and it stands for a car near its track ahead or beside it
			if ( this.hold > 0 ) { this.hold -= dt; want = 0; } else want = CRUISE;
			const to = ( ( STOP - this.s ) % LEN + LEN ) % LEN;
			if ( this.hold <= 0 && to < 0.05 + this.v * dt && this.v > 0 ) this.hold = 14; else if ( this.hold <= 0 && to < 3 ) want = Math.min( want, 0.35 + to * 0.5 );
			if ( dc < 15 ) want = 0;

		}

		if ( ! this.riding ) { const k = want < this.v ? 2.2 : 0.9; this.v += Math.max( - k * dt, Math.min( k * dt, want - this.v ) ); }
		if ( Math.abs( this.v ) > 0.001 ) { this.s = ( this.s + this.v * dt + LEN ) % LEN; this.odo += this.v * dt; this.pose(); }
		// a chuff and a puff for every 0.55 m of way
		this.puffT -= Math.abs( this.v ) * dt / 0.55;
		if ( this.puffT <= 0 && Math.abs( this.v ) > 0.05 ) { this.puffT = 1; const p = this.puffs.find( q => q.t > 1.6 ); if ( p ) { p.t = 0; p.visible = true; p.position.set( 1.12, 1.98, 0 ).applyQuaternion( this.bodies[ 0 ].g.quaternion ).add( this.pos ); } if ( d < 90 || this.riding ) this.chuff( this.riding ? 1 : Math.max( 0, 1 - dc / 60 ) ); }
		for ( const p of this.puffs ) if ( p.t <= 1.6 ) { p.t += dt; p.position.y += dt * 0.9; p.scale.setScalar( 0.35 + p.t * 0.7 ); p.material.opacity = Math.max( 0, 0.5 * ( 1 - p.t / 1.6 ) ); if ( p.t > 1.6 ) p.visible = false; }

	}

	noise( ctx ) { if ( this.nb ) return this.nb; const b = this.nb = ctx.createBuffer( 1, ctx.sampleRate / 2, ctx.sampleRate ), a = b.getChannelData( 0 ); for ( let i = 0; i < a.length; i ++ ) a[ i ] = Math.random() * 2 - 1; return b; }
	chuff( v ) {

		const A = this.audio, c = A && A.ctx; if ( ! c || c.state !== 'running' || v < 0.03 ) return;
		const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; n.buffer = this.noise( c ); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.8;
		g.gain.setValueAtTime( 0, t ); g.gain.linearRampToValueAtTime( 0.16 * v, t + 0.02 ); g.gain.exponentialRampToValueAtTime( 0.001, t + 0.24 );
		n.connect( f ).connect( g ).connect( A.master ); n.start( t ); n.stop( t + 0.26 );

	}

	whistle() {

		const A = this.audio, c = A && A.ctx; if ( ! c || c.state !== 'running' ) return;
		const t = c.currentTime, g = c.createGain(); g.gain.setValueAtTime( 0, t );
		for ( const [ a, b ] of [ [ 0, 0.28 ], [ 0.4, 0.95 ] ] ) { g.gain.setValueAtTime( 0.0001, t + a ); g.gain.linearRampToValueAtTime( 0.09, t + a + 0.05 ); g.gain.setValueAtTime( 0.09, t + b - 0.1 ); g.gain.linearRampToValueAtTime( 0.0001, t + b ); }
		for ( const f of [ 784, 988, 1175 ] ) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect( g ); o.start( t ); o.stop( t + 1 ); }
		g.connect( A.master );

	}

}
