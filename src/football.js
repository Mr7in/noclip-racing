import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { stagger } from './reveal.js';
import { Ball, BALL_R, carBox } from './ball.js';
import DATA from './football-data.json';

// Football (Martin, 19 Dec 2026): every football pitch of the city gets its lines and goals and a ball to knock about, and
// A. Le Coq Arena is built out as a place: the pitch, the stands as walls, a way in through a corner, and a car football game
// on it (modes.js `startFootball`). Scope and Martin's decisions: project doc `claude/jalgpall-a-le-coq-skoop.md`.
//
// Pitches: src/football-data.json (scripts/football/osm.py + measure.py): the OSM outlines, and where the 12.5 cm orthophoto
// shows a painted rectangle the measured one (`m` 1). A measured pitch gets its markings where the photo has them (the outer
// lines measured, the inner ones laid by the rules of the game scaled to the pitch); a pitch with no paint on the photo gets
// goals and a ball only, since the real field has no lines either; a pitch that is not green on the photo (asphalt, sand, a
// building site, a blurred sheet) is left alone.
//
// The ball (src/ball.js): one per pitch, alive while the car is within 260 m. Out of the pitch's radius, or off the arena's
// roof, it comes back to the centre spot (Martin: "pane raadius väljaku ümber, kust ta spoonib keskele tagasi").

// ---------- A. Le Coq Arena ----------
// The pitch's centre and axis off the photo (measure.py: touchlines 67.95 m apart, the north goal line and the halfway line
// 52.95 m apart; the south goal line lies in the stand's shadow), drawn as the 105 x 68 m it is. Frame: s along the pitch
// (+ = south), v across (+ = west). The stands from the 1 m lidar surface (sheet 587541): the pitch at 11.7 m, the roof's inner
// edge 38.5 m (sides) and 59 m (ends) from the centre at 21.4..22.3 m over the pitch, its outer edge at 63 m and 82 m, about
// 20 m up; the corners closed. The stands' front is taken at the roof's inner edge.
export const ARENA = { x: - 438.89, z: 1724.86, a: 1.3066, l: 105, w: 68, y: 11.7 };
const UX = Math.cos( ARENA.a ), UZ = Math.sin( ARENA.a ), CX = ARENA.x, CZ = ARENA.z, PY = ARENA.y;
const at = ( s, v ) => [ CX + s * UX - v * UZ, CZ + s * UZ + v * UX ];
const sv = ( x, z ) => { const dx = x - CX, dz = z - CZ; return [ dx * UX + dz * UZ, - dx * UZ + dz * UX ]; };
const IA = 58.5, IB = 38, IK = 90.7, OA = 82, OB = 63, OK = 128.5; // inner (stand fronts) and outer (facade) octagons: |s| <= A, |v| <= B, |s| + |v| <= K
const oct = ( A, B, K ) => [ [ - A, - ( K - A ) ], [ - ( K - B ), - B ], [ K - B, - B ], [ A, - ( K - A ) ], [ A, K - A ], [ K - B, B ], [ - ( K - B ), B ], [ - A, K - A ] ];
const INNER = oct( IA, IB, IK ), OUTER = oct( OA, OB, OK );
const inOct = ( s, v, A, B, K ) => Math.abs( s ) <= A && Math.abs( v ) <= B && Math.abs( s ) + Math.abs( v ) <= K;
const inArena = ( x, z ) => { if ( Math.abs( x - CX ) > 110 || Math.abs( z - CZ ) > 110 ) return false; const [ s, v ] = sv( x, z ); return inOct( s, v, OA, OB, OK ); };
// the way in: through the north-east corner (edge 0 of both octagons), 6.4 m wide, 4.6 m of headroom. Which corner the real
// service gate is in could not be read off the photo (the roof covers it): this one opens to the east car park and Jalgpalli tn.
const T_HW = 3.2, T_H = 4.6;
const mid = ( P, i ) => [ ( P[ i ][ 0 ] + P[ i + 1 ][ 0 ] ) / 2, ( P[ i ][ 1 ] + P[ i + 1 ][ 1 ] ) / 2 ];
const T0 = mid( INNER, 0 ), T1 = mid( OUTER, 0 ), T_LEN = Math.hypot( T1[ 0 ] - T0[ 0 ], T1[ 1 ] - T0[ 1 ] ), TD = [ ( T1[ 0 ] - T0[ 0 ] ) / T_LEN, ( T1[ 1 ] - T0[ 1 ] ) / T_LEN ];
const tun = ( s, v ) => { const a = s - T0[ 0 ], b = v - T0[ 1 ]; return [ a * TD[ 0 ] + b * TD[ 1 ], - a * TD[ 1 ] + b * TD[ 0 ] ]; }; // [ along from the pitch side, across ]
const inTunnel = ( s, v, pad = 0 ) => { const [ t, c ] = tun( s, v ); return t > - 1 - pad && t < T_LEN + 1 + pad && Math.abs( c ) < T_HW + pad; };
const RAKE = 0.52, STAND_D = 20, BOARD = 1.1, ROOF_IN = 21.8, ROOF_OUT = 20.2;

// the map's own block of the stadium goes (a convex prism in the passage format, src/passages.js; added in world.js)
export const CUTS = [ [ 'P', 1000, ...oct( OA + 1.5, OB + 1.5, OK + 2 ).flatMap( ( [ s, v ] ) => at( s, v ) ).map( n => + n.toFixed( 2 ) ) ] ];
// no trees, lamps or signs in the stadium, and nothing of the map's (the ground's fence, a lamp) across the 30 m in front of the way in
export function clearAt( x, z ) {

	if ( Math.abs( x - CX ) > 150 || Math.abs( z - CZ ) > 150 ) return false;
	const [ s, v ] = sv( x, z );
	if ( inOct( s, v, OA + 2, OB + 2, OK + 3 ) ) return true;
	const [ t, c ] = tun( s, v );
	return t > 0 && t < T_LEN + 32 && Math.abs( c ) < 5.5;

}
export const ownAt = inArena; // nor the base map's own surfaces

// signed distance to the stand fronts ( < 0 on the floor ) and the outward normal in ( s, v )
const SDF = { d: 0, ns: 0, nv: 0 };
function stand( s, v ) {

	const as = Math.abs( s ), av = Math.abs( v ), f1 = av - IB, f2 = as - IA, f3 = ( as + av - IK ) * Math.SQRT1_2, ss = s < 0 ? - 1 : 1, sg = v < 0 ? - 1 : 1;
	if ( f1 >= f2 && f1 >= f3 ) { SDF.d = f1; SDF.ns = 0; SDF.nv = sg; } else if ( f2 >= f3 ) { SDF.d = f2; SDF.ns = ss; SDF.nv = 0; } else { SDF.d = f3; SDF.ns = ss * Math.SQRT1_2; SDF.nv = sg * Math.SQRT1_2; }
	return SDF;

}

// ---------- pitches of the city ----------
const green = c => !! c && c[ 1 ] > c[ 0 ] + 2 && c[ 1 ] > c[ 2 ] + 8;
export const PITCHES = DATA.filter( P => P.id !== 49512764 && green( P.c ) ).map( ( P, i ) => ( { ...P, i, ux: Math.cos( P.a ), uz: Math.sin( P.a ), turf: green( P.c ) } ) );
PITCHES.push( { id: 49512764, i: PITCHES.length, x: CX, z: CZ, a: ARENA.a, l: 105, w: 68, m: 1, ux: UX, uz: UZ, arena: true, n: 'A. Le Coq Arena' } );
const NEAR = 420, SHOW = 900, BALL_ON = 260, BALL_OFF = 420;
const GRID = new Map();
for ( const P of PITCHES ) { const k = Math.floor( P.x / 512 ) + ',' + Math.floor( P.z / 512 ); if ( ! GRID.has( k ) ) GRID.set( k, [] ); GRID.get( k ).push( P ); }
function near( x, z, r, out ) { out.length = 0; const a = Math.floor( ( x - r ) / 512 ), b = Math.floor( ( x + r ) / 512 ), c = Math.floor( ( z - r ) / 512 ), d = Math.floor( ( z + r ) / 512 ); for ( let i = a; i <= b; i ++ ) for ( let j = c; j <= d; j ++ ) { const L = GRID.get( i + ',' + j ); if ( L ) for ( const P of L ) if ( Math.hypot( P.x - x, P.z - z ) < r + P.l / 2 ) out.push( P ); } return out; }

// what is painted on a pitch of this size, and its goals: the full game from 88 m, the same plan scaled down to 50 m, below
// that a small-sided pitch (penalty box, a small circle)
function plan( P ) {

	const L = P.l, W = P.w;
	if ( L >= 88 ) return { pd: 16.5, pw: 20.16, gd: 5.5, gw: 9.16, ps: 11, r: 9.15, gw2: 3.66, gh: 2.44, corner: 1 };
	if ( L >= 50 ) { const k = Math.min( L / 105, W / 68 ); return { pd: 16.5 * k, pw: 20.16 * k, gd: 5.5 * k, gw: 9.16 * k, ps: 11 * k, r: 9.15 * k, gw2: 2.5, gh: 2, corner: 1 }; }
	return { pd: Math.min( 6, L * 0.16 ), pw: Math.min( W * 0.3, 8 ), gd: 0, gw: 0, ps: 0, r: W > 16 ? 3 : 0, gw2: 1.5, gh: 2, corner: 0 };

}

// the centre lines of the markings in the pitch's frame: polylines [ [ s, v ], ... ]
function markings( P, Q ) {

	const hl = P.l / 2, hw = P.w / 2, out = [];
	const arc = ( cs, cv, r, a0, a1 ) => { const n = Math.max( 4, Math.ceil( Math.abs( a1 - a0 ) * r / 0.8 ) ), p = []; for ( let i = 0; i <= n; i ++ ) { const a = a0 + ( a1 - a0 ) * i / n; p.push( [ cs + Math.cos( a ) * r, cv + Math.sin( a ) * r ] ); } out.push( p ); };
	out.push( [ [ - hl, - hw ], [ hl, - hw ], [ hl, hw ], [ - hl, hw ], [ - hl, - hw ] ] );
	out.push( [ [ 0, - hw ], [ 0, hw ] ] );
	if ( Q.r ) arc( 0, 0, Q.r, 0, Math.PI * 2 );
	for ( const e of [ - 1, 1 ] ) {

		const g = e * hl;
		if ( Q.pd ) out.push( [ [ g, - Q.pw ], [ g - e * Q.pd, - Q.pw ], [ g - e * Q.pd, Q.pw ], [ g, Q.pw ] ] );
		if ( Q.gd ) out.push( [ [ g, - Q.gw ], [ g - e * Q.gd, - Q.gw ], [ g - e * Q.gd, Q.gw ], [ g, Q.gw ] ] );
		if ( Q.ps && Q.r > Q.pd - Q.ps ) { const a = Math.acos( ( Q.pd - Q.ps ) / Q.r ); if ( e < 0 ) arc( g + Q.ps, 0, Q.r, - a, a ); else arc( g - Q.ps, 0, Q.r, Math.PI - a, Math.PI + a ); }
		if ( Q.corner ) for ( const f of [ - 1, 1 ] ) { const a0 = e < 0 ? ( f < 0 ? 0 : - Math.PI / 2 ) : ( f < 0 ? Math.PI / 2 : Math.PI ); arc( g, f * hw, 1, a0, a0 + Math.PI / 2 ); }

	}
	return out;

}

// small mesh builder: quads with a colour, uvs optional
class Geo {

	constructor() { this.p = []; this.c = []; this.u = []; this.i = []; }
	quad( a, b, c, d, col = WHITE, uv = null ) {

		const n = this.p.length / 3;
		for ( const q of [ a, b, c, d ] ) { this.p.push( q[ 0 ], q[ 1 ], q[ 2 ] ); this.c.push( col.r, col.g, col.b ); }
		if ( uv ) this.u.push( ...uv ); else this.u.push( 0, 0, 1, 0, 1, 1, 0, 1 );
		this.i.push( n, n + 1, n + 2, n, n + 2, n + 3 );

	}
	build() {

		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( this.p, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( this.c, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( this.u, 2 ) );
		g.setIndex( this.i ); g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
		return g;

	}

}
const C = h => new THREE.Color( h );
const WHITE = C( 0xf1f1ec ), FRAME = C( 0xf6f6f6 );

function netTex() {

	const c = document.createElement( 'canvas' ); c.width = c.height = 64;
	const x = c.getContext( '2d' ); x.clearRect( 0, 0, 64, 64 ); x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 3;
	x.strokeRect( 0, 0, 64, 64 ); x.beginPath(); x.moveTo( 32, 0 ); x.lineTo( 32, 64 ); x.moveTo( 0, 32 ); x.lineTo( 64, 32 ); x.stroke();
	const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	return t;

}
function stripeTex() { // mown bands across the pitch, as on the photo

	const c = document.createElement( 'canvas' ); c.width = 64; c.height = 8;
	const x = c.getContext( '2d' ); x.fillStyle = '#5d8a38'; x.fillRect( 0, 0, 32, 8 ); x.fillStyle = '#679640'; x.fillRect( 32, 0, 32, 8 );
	const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
	return t;

}
function seatTex() { // rows of seats: a dark tread line, the seats' backs

	const c = document.createElement( 'canvas' ); c.width = 32; c.height = 32;
	const x = c.getContext( '2d' ); x.fillStyle = '#8b8e90'; x.fillRect( 0, 0, 32, 32 ); x.fillStyle = '#4f6f5a'; x.fillRect( 2, 6, 12, 18 ); x.fillRect( 18, 6, 12, 18 ); x.fillStyle = '#5b5e60'; x.fillRect( 0, 28, 32, 4 );
	const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	return t;

}
// a football without anybody's design on it: white, a dark patch round each of the 12 points of an icosahedron
function ballGeo( r ) {

	const g = new THREE.IcosahedronGeometry( r, 4 ), p = g.attributes.position, col = new Float32Array( p.count * 3 );
	const V = new THREE.IcosahedronGeometry( 1, 0 ).attributes.position, pts = [], seen = new Set();
	for ( let i = 0; i < V.count; i ++ ) { const k = V.getX( i ).toFixed( 2 ) + V.getY( i ).toFixed( 2 ) + V.getZ( i ).toFixed( 2 ); if ( ! seen.has( k ) ) { seen.add( k ); pts.push( new THREE.Vector3( V.getX( i ), V.getY( i ), V.getZ( i ) ).normalize() ); } }
	const m = new THREE.Vector3();
	for ( let f = 0; f < p.count; f += 3 ) {

		m.set( 0, 0, 0 ); for ( let k = 0; k < 3; k ++ ) m.x += p.getX( f + k ), m.y += p.getY( f + k ), m.z += p.getZ( f + k );
		m.normalize();
		let best = - 1; for ( const q of pts ) best = Math.max( best, q.dot( m ) );
		const dark = best > 0.936, v = dark ? 0.035 : 0.9;
		for ( let k = 0; k < 3; k ++ ) { col[ ( f + k ) * 3 ] = v; col[ ( f + k ) * 3 + 1 ] = v; col[ ( f + k ) * 3 + 2 ] = dark ? 0.045 : 0.88; }

	}
	g.setAttribute( 'color', new THREE.BufferAttribute( col, 3 ) );
	return g;

}

const idle = () => new Promise( r => setTimeout( r, 0 ) );
const _v = new THREE.Vector3();

export class Football {

	constructor( world, scene ) {

		this.world = world; this.scene = scene;
		this.group = new THREE.Group(); scene.add( this.group );
		this.arenaG = new THREE.Group(); this.arenaG.visible = false; scene.add( this.arenaG );
		this.state = 0; // the arena: 0 not built, 1 building, 2 there
		this.live = new Map(); // pitch index -> { P, g, goals, posts, ball, mesh, ... }
		this.tmp = []; this.cars = []; this.T = 0;
		this.onGoal = null; // ( pitch, goal index, toucher ) (modes.js)
		this.mats = null;
		this.gOut = PY - 0.4;
		// the live city's match on the arena (stage 3; worker/live.js keeps it): on, joined (we are in a team), teams { id: 0 | 1 },
		// owner (the player whose client simulates the ball; 0 nobody), own (the count of hand-overs), score, the last ball packet
		this.mp = { on: false, joined: false, teams: {}, owner: 0, own: 0, score: [ 0, 0 ], sendT: 0, ballT: 0 };
		this.net = null; // main.js: { ready(), me(), send( object ), bin( ArrayBuffer ) } on the live socket
		this.nb = new ArrayBuffer( 32 ); this.nv = new DataView( this.nb );
		this.hook();

	}

	get arena() { return PITCHES[ PITCHES.length - 1 ]; }
	// where the light pillar stands (behind the south goal line, west of the goal) and where a game starts
	get pillar() { const [ x, z ] = at( 55.6, 24 ); return { x, z, y: PY }; }
	start() { const [ x, z ] = at( 22, 0 ); return { x, z, yaw: Math.atan2( - UX, - UZ ) }; }
	gate() { const [ x, z ] = at( T1[ 0 ] + TD[ 0 ] * 14, T1[ 1 ] + TD[ 1 ] * 14 ); const [ ax, az ] = at( T0[ 0 ], T0[ 1 ] ); return { x, z, yaw: Math.atan2( ax - x, az - z ) }; } // outside the way in, facing it
	inside( x, z ) { if ( Math.abs( x - CX ) > 80 || Math.abs( z - CZ ) > 80 ) return false; const [ s, v ] = sv( x, z ); return inOct( s, v, IA, IB, IK ); }
	near( x, z ) { return Math.hypot( x - CX, z - CZ ) < 190; }
	pending( x, z ) { return this.state !== 2 && Math.hypot( x - CX, z - CZ ) < 320; }

	// ---------- the arena's ground and solids ----------
	hook() {

		const W = this.world, me = this;
		const ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), raycast = W.raycast.bind( W ), treesNear = W.treesNear.bind( W );
		this.base = ( x, z ) => ground( x, z, W.height( x, z ) + 3 );
		W.ground = ( x, z, yRef ) => {

			if ( Math.abs( x - CX ) < 110 && Math.abs( z - CZ ) < 110 ) {

				const [ s, v ] = sv( x, z );
				if ( inOct( s, v, OA, OB, OK ) ) {

					if ( ! inOct( s, v, IA, IB, IK ) && inTunnel( s, v ) ) { const t = Math.max( 0, Math.min( 1, tun( s, v )[ 0 ] / T_LEN ) ); return PY + ( me.gOut - PY ) * t * t * ( 3 - 2 * t ); }
					return PY;

				}

			}

			return ground( x, z, yRef );

		};
		W.surface = ( x, z ) => {

			if ( Math.abs( x - CX ) < 110 && Math.abs( z - CZ ) < 110 ) { const [ s, v ] = sv( x, z ); if ( inOct( s, v, OA, OB, OK ) ) return Math.abs( s ) < 55 && Math.abs( v ) < 36.5 ? 0 : 1; }
			return surface( x, z );

		};
		const tmp = {}, tp = new THREE.Vector3();
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			if ( me.bvh && me.box.distanceToPoint( p ) <= ( best ? best.distance : maxD ) ) {

				const h = me.bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: tp.copy( h.point ).clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}

			return best;

		};
		const ray = new THREE.Raycaster();
		W.raycast = ( origin, dir, far ) => {

			let best = raycast( origin, dir, far );
			if ( me.solidMesh && me.box.distanceToPoint( origin ) <= far ) {

				ray.set( origin, dir ); ray.far = best ? best.distance : far; ray.firstHitOnly = true;
				const h = ray.intersectObject( me.solidMesh, false );
				if ( h.length && ( ! best || h[ 0 ].distance < best.distance ) ) best = h[ 0 ];

			}

			return best;

		};
		// goal posts stop a car
		W.treesNear = ( x, z, r, out = [] ) => {

			treesNear( x, z, r, out );
			for ( const L of me.live.values() ) if ( L.posts && Math.abs( L.P.x - x ) < L.P.l / 2 + 12 && Math.abs( L.P.z - z ) < L.P.l / 2 + 12 ) for ( const c of L.posts ) if ( Math.abs( c.x - x ) < r + c.r && Math.abs( c.z - z ) < r + c.r ) out.push( c );
			return out;

		};

	}

	// the world's ground is not drawn inside the stadium (1 m cells, Malls keeps the masks)
	maskCells() {

		const out = [];
		for ( let x = Math.floor( CX - 105 ); x < CX + 105; x ++ ) for ( let z = Math.floor( CZ - 105 ); z < CZ + 105; z ++ ) {

			const [ s, v ] = sv( x + 0.5, z + 0.5 );
			if ( inOct( s, v, OA - 0.8, OB - 0.8, OK - 1.2 ) ) out.push( [ x + 0.5, z + 0.5 ] );

		}
		return out;

	}

	materials() {

		if ( this.mats ) return this.mats;
		const off = ( f ) => ( { polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f } );
		this.mats = {
			line: new THREE.MeshBasicMaterial( { color: 0xe9e9e2, side: THREE.DoubleSide, ...off( - 4 ) } ),
			turf: new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, ...off( - 2 ) } ),
			grass: new THREE.MeshLambertMaterial( { map: stripeTex(), side: THREE.DoubleSide, ...off( - 2 ) } ),
			frame: new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide } ),
			net: new THREE.MeshLambertMaterial( { map: netTex(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide } ),
			ball: new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.42, metalness: 0 } ),
			vc: new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide } ),
			roof: new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide } ),
			seats: new THREE.MeshLambertMaterial( { map: seatTex(), side: THREE.DoubleSide } ),
		};
		this.ballG = ballGeo( BALL_R );
		return this.mats;

	}

	// ---------- per frame: build what is near, drop what is far ----------
	update( dt, x, z ) {

		const d = Math.hypot( x - CX, z - CZ );
		if ( this.state === 0 && d < NEAR + 120 ) { this.state = 1; this.buildArena().catch( e => { console.warn( 'football arena', e ); this.state = 0; } ); }
		this.arenaG.visible = this.state === 2 && d < SHOW + 300;
		this.T -= dt;
		if ( this.T > 0 ) return;
		this.T = 0.5;
		const W = this.world;
		for ( const P of near( x, z, NEAR, this.tmp ) ) {

			if ( this.live.has( P.i ) || ( P.arena && this.state !== 2 ) ) continue;
			if ( ! P.arena && ! ( W.roads && W.roads.rasterAt( P.x, P.z ) ) ) continue; // the streets' heights there first
			const L = { P, busy: true }; this.live.set( P.i, L );
			this.buildPitch( L ).catch( e => { console.warn( 'football pitch', P.id, e ); this.live.delete( P.i ); } );

		}
		for ( const [ i, L ] of this.live ) {

			if ( L.busy ) continue;
			const dd = Math.hypot( L.P.x - x, L.P.z - z ) - L.P.l / 2;
			if ( dd > SHOW && ! L.P.arena ) { this.group.remove( L.g ); L.g.traverse( o => { if ( o.isMesh && o.geometry !== this.ballG ) o.geometry.dispose(); } ); this.live.delete( i ); continue; }
			if ( L.P.arena ) L.keep = !! this.game;
			if ( ( dd < BALL_ON || L.keep ) && ! L.ball ) this.addBall( L );
			else if ( dd > BALL_OFF && L.ball && ! L.keep ) { L.g.remove( L.mesh ); L.ball = null; L.mesh = null; }

		}

	}

	addBall( L ) {

		const M = this.materials();
		L.ball = new Ball();
		L.mesh = new THREE.Mesh( this.ballG, M.ball ); L.mesh.castShadow = true; L.mesh.receiveShadow = true;
		L.g.add( L.mesh );
		this.kickOff( L );

	}

	// the ball back on the centre spot
	kickOff( L ) { if ( ! L.ball ) return; L.ball.reset( L.P.x, L.cy + BALL_R + 0.6, L.P.z ); L.side = 0; L.wait = 0; this.place( L ); }
	// (`err`: what is left of the jump a state from the ball's owner made, eased out so the ball does not hop)
	place( L, dt = 0 ) { L.mesh.position.copy( L.ball.p ); if ( L.err ) { L.mesh.position.add( L.err ); L.err.multiplyScalar( Math.exp( - 12 * dt ) ); } L.mesh.quaternion.copy( L.ball.q ); }

	// ---------- the live city's match (stage 3) ----------
	// The room (worker/live.js) keeps the teams, the score and the clock; the ball is simulated by the client that touched it
	// last. Every client steps the ball against its own car only: another player's hit comes as that player's state.
	get me() { return this.net ? this.net.me() : 0; }
	get playing() { return this.mp.on && this.mp.joined; }
	netJoin() { if ( ! this.net || ! this.net.ready() ) return false; this.net.send( { t: 'fb', a: 'join' } ); return true; }
	netLeave() { if ( this.net && this.mp.joined ) this.net.send( { t: 'fb', a: 'leave' } ); this.mpOff(); }
	mpOff() { const M = this.mp; M.on = false; M.joined = false; M.teams = {}; M.owner = 0; const L = this.live.get( this.arena.i ); if ( L && L.err ) L.err.set( 0, 0, 0 ); this.netTint( false ); }
	// where a player of a team waits for the kick-off: Kodu (0) in the south half facing north, Külalised (1) opposite
	slot( team, i, n ) { const s = team ? - 20 - 7 * Math.floor( i / 6 ) : 20 + 7 * Math.floor( i / 6 ), k = Math.min( n, 6 ), v = ( i % 6 - ( k - 1 ) / 2 ) * 5.5, [ x, z ] = at( s, v ); return { x, z, yaw: team ? Math.atan2( UX, UZ ) : Math.atan2( - UX, - UZ ) }; }
	// the nets in the teams' colours while a match is on: your own goal is your colour (Kodu blue in the south, Külalised orange)
	netTint( on ) { const L = this.live.get( this.arena.i ); if ( L && L.nets ) { L.nets[ 0 ].material.color.set( on ? 0xff9a4d : 0xffffff ); L.nets[ 1 ].material.color.set( on ? 0x6db6ff : 0xffffff ); } }
	// fbs: the match as the room has it
	netState( j ) {

		const M = this.mp, me = this.me;
		M.on = !! j.on; M.teams = j.teams || {}; M.joined = M.teams[ me ] !== undefined; M.score = j.score || [ 0, 0 ]; M.owner = j.owner || 0; M.own = j.own || 0;
		this.netTint( M.on );
		if ( j.k ) { const L = this.live.get( this.arena.i ); if ( L && L.ball ) this.kickOff( L ); }

	}
	// fbg: a goal the room counted. The ball is held in that net, then everyone puts it back on the spot
	netGoal( j ) {

		const M = this.mp, L = this.live.get( this.arena.i );
		M.score = j.score; M.owner = 0; M.own = j.own;
		if ( L && L.ball ) { L.wait = 2.2; L.net = j.team === 0 ? - 1 : 1; }

	}
	// a ball state from its owner (also seen by an onlooker at the arena, who is in no team)
	netBall( v ) {

		const M = this.mp, L = this.live.get( this.arena.i ), owner = v.getUint16( 2, true ), own = v.getUint16( 4, true );
		M.ballT = performance.now();
		if ( ! M.joined ) { M.on = true; M.owner = owner; M.own = own; } // looking on
		else { if ( ( ( own - M.own ) & 65535 ) > 32768 || owner === this.me ) return; M.own = own; M.owner = owner; } // an older hand-over, or our own
		if ( ! L || L.busy ) return;
		if ( ! L.ball ) this.addBall( L );
		const b = L.ball, ox = L.mesh.position.x, oy = L.mesh.position.y, oz = L.mesh.position.z;
		b.p.set( v.getFloat32( 6, true ), v.getFloat32( 10, true ), v.getFloat32( 14, true ) );
		b.v.set( v.getInt16( 18, true ) / 100, v.getInt16( 20, true ) / 100, v.getInt16( 22, true ) / 100 );
		b.q.set( v.getInt16( 24, true ) / 32767, v.getInt16( 26, true ) / 32767, v.getInt16( 28, true ) / 32767, v.getInt16( 30, true ) / 32767 ).normalize();
		if ( ! L.wait ) { L.err = ( L.err || new THREE.Vector3() ).set( ox - b.p.x, oy - b.p.y, oz - b.p.z ); if ( ( v.getUint8( 1 ) & 2 ) || L.err.lengthSq() > 100 ) L.err.set( 0, 0, 0 ); }

	}
	// our state of the ball to the room: `touch` asks for the ball (we hit it), `spot` says it was put back on the centre spot
	netSend( L, touch, spot ) {

		const v = this.nv, b = L.ball, c = ( x, a ) => Math.max( - a, Math.min( a, Math.round( x ) ) );
		v.setUint8( 0, 4 ); v.setUint8( 1, ( touch ? 1 : 0 ) | ( spot ? 2 : 0 ) ); v.setUint16( 2, this.mp.own, true );
		v.setFloat32( 4, b.p.x, true ); v.setFloat32( 8, b.p.y, true ); v.setFloat32( 12, b.p.z, true );
		v.setInt16( 16, c( b.v.x * 100, 32767 ), true ); v.setInt16( 18, c( b.v.y * 100, 32767 ), true ); v.setInt16( 20, c( b.v.z * 100, 32767 ), true );
		v.setInt16( 22, c( b.q.x * 32767, 32767 ), true ); v.setInt16( 24, c( b.q.y * 32767, 32767 ), true ); v.setInt16( 26, c( b.q.z * 32767, 32767 ), true ); v.setInt16( 28, c( b.q.w * 32767, 32767 ), true );
		v.setUint16( 30, Math.floor( performance.now() / 10 ) & 65535, true );
		this.net.bin( this.nb );
		this.mp.sendT = performance.now();

	}

	// a game on the arena (modes.js): the ball on the centre spot and kept while the game runs
	match( on ) { const L = this.live.get( this.arena.i ); this.game = !! on; if ( L && ! L.busy ) { L.keep = !! on; if ( on ) { if ( ! L.ball ) this.addBall( L ); else this.kickOff( L ); } } }

	// ---------- physics, every driven frame ----------
	// cars: the player's (and, with stage 3, the live city's others): { id, pos, quat, vel, angVel, box }
	step( dt, vehicle, others ) {

		if ( dt <= 0 ) return;
		const cars = this.cars; cars.length = 0;
		if ( vehicle ) { if ( this._spec !== vehicle.spec ) { this._spec = vehicle.spec; this._box = carBox( vehicle.spec ); } cars.push( { id: 'me', pos: vehicle.pos, quat: vehicle.quat, vel: vehicle.vel, angVel: vehicle.angVel, box: this._box } ); }
		if ( others ) for ( const c of others ) cars.push( c );
		const M = this.mp, now = performance.now();
		if ( M.on && ! M.joined && now - M.ballT > 5000 ) this.mpOff(); // we were looking on and the match is over
		for ( const L of this.live.values() ) {

			const b = L.ball;
			if ( ! b ) continue;
			// the arena in a live match: players step the ball against their own car, onlookers only watch it
			const A = L.P.arena && M.on, mine = A && M.joined, me = A ? this.me : 0;
			if ( L.wait > 0 ) { L.wait -= dt; if ( L.wait <= 0 ) { this.kickOff( L ); if ( L.err ) L.err.set( 0, 0, 0 ); } else { b.step( dt, L.env, null ); this.inNet( L ); this.place( L, dt ); } continue; }
			const s0 = ( b.p.x - L.P.x ) * L.P.ux + ( b.p.z - L.P.z ) * L.P.uz;
			b.step( dt, L.env, A && ! mine ? null : cars );
			const P = L.P, dx = b.p.x - P.x, dz = b.p.z - P.z, s = dx * P.ux + dz * P.uz, v = - dx * P.uz + dz * P.ux, hl = P.l / 2;
			let touch = false, spot = false;
			if ( mine && b.touch === 'me' && b.touchT <= dt * 1.5 && M.owner !== me ) touch = true; // we hit a ball that was not ours
			const owner = ! A || ( mine && ( M.owner === me || touch ) );
			// a goal: the ball's centre over the goal line between the posts and under the bar (in a match its owner tells the room)
			if ( owner ) for ( const e of [ - 1, 1 ] ) if ( ( s0 - e * hl ) * e <= 0 && ( s - e * hl ) * e > 0 && Math.abs( v ) < L.Q.gw2 && b.p.y - L.cy < L.Q.gh ) {

				L.wait = 2.2; L.net = e;
				if ( A ) { if ( touch ) { this.netSend( L, true, false ); M.own = ( M.own + 1 ) & 65535; M.owner = me; touch = false; } this.net.send( { t: 'fb', a: 'goal', e, own: M.own } ); this.goalSent = performance.now(); }
				else if ( this.onGoal ) this.onGoal( L, e, b.touch, b.touchT );

			}
			// out: over the arena's roof, or away from the pitch (Martin: a radius round the pitch, then back to the centre spot)
			if ( owner && ! L.wait && ( b.out || Math.hypot( dx, dz ) > hl + L.outR || b.p.y < L.cy - 12 ) ) { this.kickOff( L ); spot = true; if ( this.onOut ) this.onOut( L ); }
			if ( mine && ! L.wait ) {

				// the hand-over is counted here as the room counts it; then our state 8 times a second while it moves, once a second at rest
				if ( touch ) { this.netSend( L, true, spot ); M.own = ( M.own + 1 ) & 65535; M.owner = me; }
				else if ( M.owner === me && ( spot || now - M.sendT > ( b.v.lengthSq() > 0.01 ? 125 : 1000 ) ) ) this.netSend( L, false, spot );

			}
			this.place( L, dt );

		}

	}

	// a scored ball stays in the net until it goes back to the centre
	inNet( L ) {

		const b = L.ball, P = L.P, e = L.net, hl = P.l / 2, dx = b.p.x - P.x, dz = b.p.z - P.z;
		let s = dx * P.ux + dz * P.uz, v = - dx * P.uz + dz * P.ux;
		const s1 = Math.max( hl + 0.2, Math.min( hl + 2.0 - BALL_R * 0.4, s * e ) ) * e, v1 = Math.max( - L.Q.gw2 + BALL_R * 0.6, Math.min( L.Q.gw2 - BALL_R * 0.6, v ) );
		if ( s1 !== s || v1 !== v ) { b.p.x = P.x + s1 * P.ux - v1 * P.uz; b.p.z = P.z + s1 * P.uz + v1 * P.ux; b.v.x *= 0.5; b.v.z *= 0.5; }
		b.v.multiplyScalar( 0.94 );

	}

	// ---------- a pitch: markings, turf, goals ----------
	async buildPitch( L ) {

		const P = L.P, W = this.world, M = this.materials(), Q = plan( P );
		L.Q = Q;
		const g = new THREE.Group(); L.g = g;
		const to = ( s, v ) => [ P.x + s * P.ux - v * P.uz, P.z + s * P.uz + v * P.ux ];
		const yRef = P.arena ? PY + 2 : W.height( P.x, P.z ) + 6;
		const gy = ( x, z ) => P.arena ? PY : W.ground( x, z, yRef );
		L.cy = gy( P.x, P.z );
		const hl = P.l / 2, hw = P.w / 2;

		if ( P.m ) {

			// the turf where the photo is green (the map's ground there is whatever the base map calls a sports ground), then the paint
			if ( P.turf && ! P.arena ) {

				const T = new Geo(), col = new THREE.Color().setRGB( P.c[ 0 ] / 255, P.c[ 1 ] / 255, P.c[ 2 ] / 255, THREE.SRGBColorSpace ).multiplyScalar( 0.92 );
				const ns = Math.ceil( ( P.l + 3 ) / 4 ), nv = Math.ceil( ( P.w + 3 ) / 4 ), pt = ( i, j ) => { const [ x, z ] = to( - hl - 1.5 + ( P.l + 3 ) * i / ns, - hw - 1.5 + ( P.w + 3 ) * j / nv ); return [ x, gy( x, z ) + 0.02, z ]; };
				for ( let i = 0; i < ns; i ++ ) for ( let j = 0; j < nv; j ++ ) T.quad( pt( i, j ), pt( i, j + 1 ), pt( i + 1, j + 1 ), pt( i + 1, j ), col );
				const m = new THREE.Mesh( T.build(), M.turf ); m.receiveShadow = true; g.add( m );
				await idle();

			}
			const G = new Geo(), LW = P.l >= 50 ? 0.12 : 0.08, up = P.arena ? 0.03 : 0.045;
			for ( const line of markings( P, Q ) ) {

				// cut to pieces of 2.5 m at most so the paint lies on the ground it crosses
				const pts = [];
				for ( let i = 0; i < line.length; i ++ ) { const a = line[ i ]; if ( i ) { const b = line[ i - 1 ], d = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ), n = P.arena ? 1 : Math.ceil( d / 2.5 ); for ( let k = 1; k < n; k ++ ) pts.push( [ b[ 0 ] + ( a[ 0 ] - b[ 0 ] ) * k / n, b[ 1 ] + ( a[ 1 ] - b[ 1 ] ) * k / n ] ); } pts.push( a ); }
				let prev = null;
				for ( let i = 0; i < pts.length; i ++ ) {

					const a = pts[ Math.max( 0, i - 1 ) ], b = pts[ Math.min( pts.length - 1, i + 1 ) ], d = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1, nx = - ( b[ 1 ] - a[ 1 ] ) / d * LW / 2, nz = ( b[ 0 ] - a[ 0 ] ) / d * LW / 2;
					// a square corner: both sides run to the corner's outside
					const c = pts[ i ], e0 = [ c[ 0 ] + nx, c[ 1 ] + nz ], e1 = [ c[ 0 ] - nx, c[ 1 ] - nz ];
					const w0 = to( e0[ 0 ], e0[ 1 ] ), w1 = to( e1[ 0 ], e1[ 1 ] ), cur = [ [ w0[ 0 ], gy( w0[ 0 ], w0[ 1 ] ) + up, w0[ 1 ] ], [ w1[ 0 ], gy( w1[ 0 ], w1[ 1 ] ) + up, w1[ 1 ] ] ];
					if ( prev ) G.quad( prev[ 0 ], prev[ 1 ], cur[ 1 ], cur[ 0 ] );
					prev = cur;

				}

			}
			// the spots
			const spot = ( s, v, r ) => { const q = [ [ - r, - r ], [ r, - r ], [ r, r ], [ - r, r ] ].map( ( [ a, b ] ) => { const [ x, z ] = to( s + a, v + b ); return [ x, gy( x, z ) + up, z ]; } ); G.quad( q[ 0 ], q[ 3 ], q[ 2 ], q[ 1 ] ); };
			spot( 0, 0, 0.14 ); if ( Q.ps ) { spot( - hl + Q.ps, 0, 0.12 ); spot( hl - Q.ps, 0, 0.12 ); }
			const m = new THREE.Mesh( G.build(), M.line ); m.userData.sh = 1; g.add( m );
			await idle();

		}

		// goals: two posts and a bar (solid for the ball and the car), a net behind
		L.goals = []; L.posts = [];
		let N = new Geo(); const FR = new Geo(), NE = [];
		for ( const e of [ - 1, 1 ] ) {

			if ( P.arena ) { N = new Geo(); NE.push( N ); }

			const posts = [], gs = e * hl, dep = Math.min( 2, Q.gh ), y0 = [ - 1, 1 ].map( f => { const [ x, z ] = to( gs, f * Q.gw2 ); return gy( x, z ); } ), yb = Math.max( ...y0 ) + Q.gh;
			const P3 = ( s, v, y ) => { const [ x, z ] = to( s, v ); return [ x, y, z ]; };
			// a bar of the frame: a square tube, all of a pitch's bars in one mesh (a cylinder each was 14 draw calls a pitch)
			const bar = ( a, b ) => { const A = new THREE.Vector3( ...a ), B = new THREE.Vector3( ...b ), d = B.clone().sub( A ).normalize(), u = Math.abs( d.y ) > 0.9 ? new THREE.Vector3( 1, 0, 0 ) : new THREE.Vector3( 0, 1, 0 ), n1 = new THREE.Vector3().crossVectors( d, u ).normalize().multiplyScalar( 0.06 ), n2 = new THREE.Vector3().crossVectors( d, n1 ).normalize().multiplyScalar( 0.06 );
				const c = [ [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ], [ - 1, 1 ] ].map( ( [ i, j ] ) => n1.clone().multiplyScalar( i ).addScaledVector( n2, j ) );
				for ( let k = 0; k < 4; k ++ ) { const p = c[ k ], q = c[ ( k + 1 ) % 4 ]; FR.quad( A.clone().add( p ).toArray(), A.clone().add( q ).toArray(), B.clone().add( q ).toArray(), B.clone().add( p ).toArray(), FRAME ); } };
			[ - 1, 1 ].forEach( ( f, k ) => {

				const a = P3( gs, f * Q.gw2, y0[ k ] - 0.1 ), b = P3( gs, f * Q.gw2, yb );
				bar( a, b ); posts.push( [ ...a, ...b, 0.06 ] );
				L.posts.push( { x: a[ 0 ], z: a[ 2 ], y: y0[ k ], h: Q.gh, r: 0.07, solid: true, kind: 'metal' } );
				// the net's frame: back stay and the top rail
				const c = P3( gs + e * dep, f * Q.gw2, y0[ k ] );
				bar( b, P3( gs + e * dep * 0.45, f * Q.gw2, yb ) ); bar( P3( gs + e * dep * 0.45, f * Q.gw2, yb ), c );
				// side net
				N.quad( a, c, P3( gs + e * dep * 0.45, f * Q.gw2, yb ), b, WHITE, [ 0, 0, dep / 0.3, 0, dep * 0.45 / 0.3, Q.gh / 0.3, 0, Q.gh / 0.3 ] );

			} );
			const a = P3( gs, - Q.gw2, yb ), b = P3( gs, Q.gw2, yb );
			bar( a, b ); posts.push( [ ...a, ...b, 0.06 ] );
			const w = Q.gw2 * 2 / 0.3;
			N.quad( P3( gs + e * dep, - Q.gw2, y0[ 0 ] ), P3( gs + e * dep, Q.gw2, y0[ 1 ] ), P3( gs + e * dep * 0.45, Q.gw2, yb ), P3( gs + e * dep * 0.45, - Q.gw2, yb ), WHITE, [ 0, 0, w, 0, w, Q.gh / 0.3, 0, Q.gh / 0.3 ] );
			N.quad( P3( gs + e * dep * 0.45, - Q.gw2, yb ), P3( gs + e * dep * 0.45, Q.gw2, yb ), b, a, WHITE, [ 0, 0, w, 0, w, 3, 0, 3 ] );
			const [ cx, cz ] = to( gs, 0 );
			L.goals.push( { x: cx, z: cz, posts } );

		}
		{ const f = new THREE.Mesh( FR.build(), M.frame ); f.castShadow = true; g.add( f ); }
		// the nets: one mesh a pitch; the arena's two apart, each with its own material (tinted in the teams' colours in a match)
		if ( P.arena ) { L.nets = NE.map( n => { const m = new THREE.Mesh( n.build(), M.net.clone() ); m.userData.sh = 1; g.add( m ); return m; } ); this.netTint( this.mp.on ); }
		else { const m = new THREE.Mesh( N.build(), M.net ); m.userData.sh = 1; g.add( m ); }

		// the ball's world there: the ground, the buildings, the goal frames, and in the arena its stands
		const solid = ( p, r ) => W.closest( p, r );
		L.env = P.arena ? { ground: ( x, z ) => W.ground( x, z, PY + 3 ), goals: L.goals, shape: b => this.arenaShape( b ), solid: ( p, r ) => inArena( p.x, p.z ) ? null : W.closest( p, r ) }
			: { ground: ( x, z, y ) => W.ground( x, z, y ), goals: L.goals, solid };
		L.outR = P.arena ? 75 : Math.max( 45, P.l * 0.6 ); // metres past the goal line's distance from the centre
		stagger( g );
		this.group.add( g );
		L.busy = false;

	}

	// the arena for the ball: the advertising boards (a wall 1.1 m high), the stands (a slope a ball rolls back down), their back
	// wall, the roof over them, the way in. Off the top of the roof = out.
	arenaShape( b ) {

		const p = b.p, R = b.r, [ s, v ] = sv( p.x, p.z ), h = p.y - PY;
		if ( ! inOct( s, v, OA + 2, OB + 2, OK + 3 ) ) return;
		const S = stand( s, v );
		if ( S.d < - R ) return;
		const nx = S.ns * UX - S.nv * UZ, nz = S.ns * UZ + S.nv * UX; // outward, in the world
		const [ t, c ] = tun( s, v );
		if ( t > - R && t < T_LEN + R && Math.abs( c ) < T_HW && h < T_H + 0.3 && s < 0 && v < 0 ) {

			// in the way in: its two walls and its ceiling
			const lim = T_HW - R;
			if ( Math.abs( c ) > lim ) { const f = c > 0 ? - 1 : 1, ws = - TD[ 1 ] * f, wv = TD[ 0 ] * f; _v.set( ws * UX - wv * UZ, 0, ws * UZ + wv * UX ); b.bounce( _v, 0.6, Math.abs( c ) - lim ); }
			if ( h > T_H - R ) { _v.set( 0, - 1, 0 ); b.bounce( _v, 0.5, h - ( T_H - R ) ); }
			return;

		}
		if ( S.d < 0.6 && h - R < BOARD - 0.25 ) { _v.set( - nx, 0, - nz ); b.bounce( _v, 0.72, S.d + R ); return; } // the boards
		if ( S.d < 0 ) return;
		if ( h > ROOF_OUT + 0.6 ) { if ( b.v.y < 0 && h < ROOF_IN + R + 0.5 ) b.out = true; return; } // came down on the roof
		const d = Math.min( S.d, STAND_D ), top = BOARD + RAKE * d, k = 1 / Math.hypot( RAKE, 1 );
		const gap = ( h - top ) * k;
		if ( gap < R ) { _v.set( - nx * RAKE * k, k, - nz * RAKE * k ); b.bounce( _v, 0.5, R - gap ); }
		if ( S.d > STAND_D - R ) { _v.set( - nx, 0, - nz ); b.bounce( _v, 0.6, S.d - ( STAND_D - R ) ); } // the back wall
		if ( p.y - PY > ROOF_OUT - 0.8 - R ) { _v.set( 0, - 1, 0 ); b.bounce( _v, 0.5, p.y - PY - ( ROOF_OUT - 0.8 - R ) ); } // the roof's underside

	}

	// ---------- the arena itself ----------
	async buildArena() {

		const W = this.world, M = this.materials(), G = this.arenaG;
		const keys = new Set();
		for ( let x = CX - 150; x <= CX + 150; x += 75 ) for ( let z = CZ - 150; z <= CZ + 150; z += 75 ) keys.add( W.tileKey( x + 542000, - z + 6589000 ).join( ',' ) );
		await Promise.all( [ ...keys ].map( k => { const [ a, b ] = k.split( ',' ).map( Number ); return W.loadTerrain( a, b ); } ) );
		const out = at( T1[ 0 ] + TD[ 0 ] * 2.5, T1[ 1 ] + TD[ 1 ] * 2.5 );
		for ( let t = 0; t < 240 && ! ( W.roads && W.roads.rasterAt( out[ 0 ], out[ 1 ] ) ); t ++ ) await new Promise( r => setTimeout( r, 250 ) );
		this.gOut = this.base( out[ 0 ], out[ 1 ] );
		const P3 = ( q, y ) => { const [ x, z ] = at( q[ 0 ], q[ 1 ] ); return [ x, PY + y, z ]; };
		const lerp = ( a, b, t ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ];
		const solid = new Geo(), vc = new Geo(), roof = new Geo(), seats = new Geo();
		const conc = C( 0xb9b7b0 ), board = C( 0x1d2a3a ), clad = C( 0xdfe1e2 ), base = C( 0x5c6166 ), white = C( 0xf2f3f1 ), apron = C( 0x4a4f52 ), dark = C( 0x30343a ), floorC = C( 0x595d60 );
		const BACK = STAND_D / ( ( OB - IB ) ), topY = BOARD + RAKE * STAND_D; // the stands end 20 m back, the rest is the concourse behind
		// edge 0 has the way in: it is built in two pieces either side of it
		const pieces = i => {

			const a = INNER[ i ], b = INNER[ ( i + 1 ) % 8 ], c = OUTER[ i ], d = OUTER[ ( i + 1 ) % 8 ];
			if ( i !== 0 ) return [ [ a, b, c, d ] ];
			const L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), LO = Math.hypot( d[ 0 ] - c[ 0 ], d[ 1 ] - c[ 1 ] ), f = T_HW / L, fo = T_HW / LO;
			return [ [ a, lerp( a, b, 0.5 - f ), c, lerp( c, d, 0.5 - fo ) ], [ lerp( a, b, 0.5 + f ), b, lerp( c, d, 0.5 + fo ), d ], [ lerp( a, b, 0.5 - f ), lerp( a, b, 0.5 + f ), lerp( c, d, 0.5 - fo ), lerp( c, d, 0.5 + fo ), true ] ];

		};
		for ( let i = 0; i < 8; i ++ ) for ( const [ a, b, c, d, gate ] of pieces( i ) ) {

			const ab = lerp( a, c, BACK ), bb = lerp( b, d, BACK ), len = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
			const y0 = gate ? T_H : - 0.3;
			// the boards and the stand's front, the seats, the wall behind them, the roof, the facade
			if ( ! gate ) vc.quad( P3( a, - 0.3 ), P3( b, - 0.3 ), P3( b, BOARD ), P3( a, BOARD ), board );
			else vc.quad( P3( a, T_H ), P3( b, T_H ), P3( b, T_H + 0.9 ), P3( a, T_H + 0.9 ), conc );
			const r0 = gate ? ( T_H + 0.9 - BOARD ) / RAKE / STAND_D : 0; // over the way in the seats start where the stand is high enough
			const sa = lerp( a, ab, r0 ), sb = lerp( b, bb, r0 ), sy = BOARD + RAKE * STAND_D * r0;
			seats.quad( P3( sa, sy ), P3( sb, sy ), P3( bb, topY ), P3( ab, topY ), WHITE, [ 0, 0, len / 0.55, 0, len / 0.55, STAND_D * ( 1 - r0 ) / 0.8, 0, STAND_D * ( 1 - r0 ) / 0.8 ] );
			if ( gate ) vc.quad( P3( a, T_H + 0.9 ), P3( b, T_H + 0.9 ), P3( sb, sy ), P3( sa, sy ), conc );
			vc.quad( P3( ab, topY ), P3( bb, topY ), P3( bb, ROOF_OUT - 0.4 ), P3( ab, ROOF_OUT - 0.4 ), dark );
			roof.quad( P3( a, ROOF_IN ), P3( b, ROOF_IN ), P3( d, ROOF_OUT ), P3( c, ROOF_OUT ), white );
			roof.quad( P3( a, ROOF_IN - 0.5 ), P3( b, ROOF_IN - 0.5 ), P3( b, ROOF_IN ), P3( a, ROOF_IN ), white );
			vc.quad( P3( c, y0 < 0 ? - 3 : T_H ), P3( d, y0 < 0 ? - 3 : T_H ), P3( d, y0 < 0 ? 3.2 : T_H + 0.6 ), P3( c, y0 < 0 ? 3.2 : T_H + 0.6 ), base );
			vc.quad( P3( c, y0 < 0 ? 3.2 : T_H + 0.6 ), P3( d, y0 < 0 ? 3.2 : T_H + 0.6 ), P3( d, ROOF_OUT ), P3( c, ROOF_OUT ), clad );
			// solid: the stand's front (to the roof: a car does not climb the seats) and the facade
			solid.quad( P3( a, gate ? T_H : - 1 ), P3( b, gate ? T_H : - 1 ), P3( b, 14 ), P3( a, 14 ) );
			solid.quad( P3( c, gate ? T_H : - 4 ), P3( d, gate ? T_H : - 4 ), P3( d, ROOF_OUT ), P3( c, ROOF_OUT ) );
			if ( gate ) {

				// the way in: walls, ceiling, floor
				for ( const [ p, q ] of [ [ a, c ], [ b, d ] ] ) { vc.quad( P3( p, - 1.5 ), P3( q, - 1.5 ), P3( q, T_H ), P3( p, T_H ), conc ); solid.quad( P3( p, - 3 ), P3( q, - 3 ), P3( q, T_H + 1 ), P3( p, T_H + 1 ) ); }
				vc.quad( P3( a, T_H ), P3( b, T_H ), P3( d, T_H ), P3( c, T_H ), dark );
				const n = 8;
				for ( let k = 0; k < n; k ++ ) { const t0 = k / n, t1 = ( k + 1 ) / n, y = t => ( this.gOut - PY ) * t * t * ( 3 - 2 * t ) + 0.02; vc.quad( P3( lerp( a, c, t0 ), y( t0 ) ), P3( lerp( b, d, t0 ), y( t0 ) ), P3( lerp( b, d, t1 ), y( t1 ) ), P3( lerp( a, c, t1 ), y( t1 ) ), floorC ); }

			}

		}
		await idle();
		// the floor: the surround inside the boards, then the grass with its bands
		for ( let i = 0; i < 8; i ++ ) vc.quad( P3( [ 0, 0 ], 0.005 ), P3( INNER[ i ], 0.005 ), P3( INNER[ ( i + 1 ) % 8 ], 0.005 ), P3( [ 0, 0 ], 0.005 ), apron );
		{

			const T = new Geo(), q = [ [ - 56, - 37 ], [ 56, - 37 ], [ 56, 37 ], [ - 56, 37 ] ].map( p => P3( p, 0.012 ) );
			T.quad( q[ 0 ], q[ 3 ], q[ 2 ], q[ 1 ], WHITE, [ 0, 0, 0, 1, 112 / 10.5, 1, 112 / 10.5, 0 ] );
			const m = new THREE.Mesh( T.build(), M.grass ); m.receiveShadow = true; G.add( m );

		}
		const add = ( geo, mat, cast ) => { const m = new THREE.Mesh( geo.build(), mat ); m.receiveShadow = true; m.castShadow = !! cast; G.add( m ); return m; };
		// only the roof throws a shadow (on the stands and the pitch, as at noon on the photo); the walls are single sheets and would shade themselves
		add( vc, M.vc, false ); add( roof, M.roof, true ).receiveShadow = false; add( seats, M.seats, false );
		const sg = solid.build();
		this.bvh = new MeshBVH( sg ); sg.boundsTree = this.bvh; this.box = sg.boundingBox;
		this.solidMesh = new THREE.Mesh( sg, new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ) );
		stagger( G );
		this.state = 2;

	}

}
