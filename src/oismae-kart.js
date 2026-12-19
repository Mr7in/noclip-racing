import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Tabasalu, canvasTex, trackTex, box } from './tabasalu.js';
import { buildFlags } from './flags.js';
import { rubberStrip } from './racingline.js';
import { TYRE_H } from './raceway.js';
import { stackPost } from './tyrescatter.js';
import D from './oismae-kart-data.json';

// Õismäe kardirada (Paldiski mnt 229a): the real outdoor kart track, 1:1, as a circuit and as a place to drive around.
// scripts/tracks/oismae-kart.py lays it out from the city's base map: the middle line every metre, the real edge either side, the
// least-curvature racing line, the kerbs where that line touches an edge (turn-in, apex, exit), the tyres outside the corners.
// Built on the Tabasalu class (posts, cones, the near / far switch, the terrain wait). What differs:
//   - the width changes along the lap (D.hl left, D.hr right), so every "where on the track" question goes through `lane()`
//   - the kerbs are really there for the wheels (`kerbH`), low enough to ride
//   - track limits: `T.off( vehicle )` is true when all four wheels are beyond the edge and its kerb (modes.js: the lap does not count)

const n = D.P.length, STEP = D.len / n;
const RIB = 0.06;  // the track's top over the terrain
const SKIRT = 0.45; // the asphalt's edge runs down to the ground over this much
const KW = 1.0;    // kerb width, all of it outside the asphalt's edge
const idle = () => new Promise( r => setTimeout( r, 0 ) );
const hash = ( a, b ) => { const h = Math.sin( a * 12.9898 + b * 78.233 ) * 43758.5453; return h - Math.floor( h ); };

// heading ( sin, cos ) and left normal ( cos, - sin ) per point
const HD = D.P.map( ( _, i ) => { const a = D.P[ ( i + n - 1 ) % n ], b = D.P[ ( i + 1 ) % n ]; return Math.atan2( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); } );
const NX = HD.map( h => Math.cos( h ) ), NZ = HD.map( h => - Math.sin( h ) );
const W1 = i => ( ( i % n ) + n ) % n;
const half = ( i, side ) => ( side > 0 ? D.hl : D.hr )[ W1( i ) ];
const pt = ( i, o ) => { const k = W1( i ); return [ D.P[ k ][ 0 ] + NX[ k ] * o, D.P[ k ][ 1 ] + NZ[ k ] * o ]; };

// the kerbs' top height per point and side (0: none), eased over the first and last two metres
const KT = { 1: new Float32Array( n ), [ - 1 ]: new Float32Array( n ) };
for ( const k of D.kerbs ) for ( let q = 0; q < k.m; q ++ ) KT[ k.side ][ W1( k.a + q ) ] = ( k.apex ? 0.06 : 0.04 ) * Math.min( 1, ( q + 1 ) / 3, ( k.m - q ) / 3 );
// over the track's top, e metres beyond the edge
const kerbH = ( i, side, e ) => { const t = KT[ side ][ i ]; return ! t || e < 0 || e > KW ? 0 : e < 0.3 ? 0.012 + ( t - 0.012 ) * e / 0.3 : t; };

// ---- which metre of the lap a place belongs to: a half metre raster over the site, made once ----
const CELL = 0.5, PAD = 17;
const X0 = Math.min( ...D.P.map( p => p[ 0 ] ) ) - PAD, Z0 = Math.min( ...D.P.map( p => p[ 1 ] ) ) - PAD;
const X1 = Math.max( ...D.P.map( p => p[ 0 ] ) ) + PAD, Z1 = Math.max( ...D.P.map( p => p[ 1 ] ) ) + PAD;
const RW = Math.ceil( ( X1 - X0 ) / CELL ), RH = Math.ceil( ( Z1 - Z0 ) / CELL );
let RAS = null;
function raster() {

	RAS = new Int16Array( RW * RH ).fill( - 1 );
	const best = new Float32Array( RW * RH ).fill( 1e9 ), R = 16;
	for ( let i = 0; i < n; i ++ ) {

		const [ x, z ] = D.P[ i ], sx = - NZ[ i ], sz = NX[ i ]; // along: ( sin h, cos h )
		const a0 = Math.max( 0, Math.floor( ( x - R - X0 ) / CELL ) ), a1 = Math.min( RW - 1, Math.ceil( ( x + R - X0 ) / CELL ) );
		const b0 = Math.max( 0, Math.floor( ( z - R - Z0 ) / CELL ) ), b1 = Math.min( RH - 1, Math.ceil( ( z + R - Z0 ) / CELL ) );
		for ( let b = b0; b <= b1; b ++ ) for ( let a = a0; a <= a1; a ++ ) {

			const dx = X0 + ( a + 0.5 ) * CELL - x, dz = Z0 + ( b + 0.5 ) * CELL - z, al = Math.abs( dx * sx + dz * sz );
			if ( al > 1.6 ) continue;
			const o = dx * NX[ i ] + dz * NZ[ i ], e = Math.abs( o ) - half( i, o > 0 ? 1 : - 1 );
			const d = Math.max( e, - 1 ) * 4 + al + Math.abs( o ) * 0.01; // the leg whose asphalt is nearest, then the metre right beside it
			if ( e < 9 && d < best[ b * RW + a ] ) { best[ b * RW + a ] = d; RAS[ b * RW + a ] = i; }

		}

	}

}

// { i, side, e }: the metre of the lap, the side, metres beyond the asphalt's edge (negative: on it); null: nowhere near
const HIT = { i: 0, side: 1, e: 0 };
function lane( x, z ) {

	if ( x <= X0 || x >= X1 || z <= Z0 || z >= Z1 ) return null;
	if ( ! RAS ) raster();
	let i = RAS[ Math.min( RH - 1, Math.floor( ( z - Z0 ) / CELL ) ) * RW + Math.min( RW - 1, Math.floor( ( x - X0 ) / CELL ) ) ];
	if ( i < 0 ) return null;
	const dx = x - D.P[ i ][ 0 ], dz = z - D.P[ i ][ 1 ], o = dx * NX[ i ] + dz * NZ[ i ], al = - dx * NZ[ i ] + dz * NX[ i ];
	const side = o > 0 ? 1 : - 1, j = W1( i + ( al > 0 ? 1 : - 1 ) ), f = Math.min( 1, Math.abs( al ) / STEP );
	HIT.i = i; HIT.side = side; HIT.e = Math.abs( o ) - ( half( i, side ) * ( 1 - f ) + half( j, side ) * f );
	return HIT;

}

const L = {
	T: { P: D.P, hd: HD, n, len: D.len }, gates: D.gates, kerbs: D.kerbs, tyres: [], walls: [], boards: [], poles: [], tents: [], cars: [], lorries: [], misc: [], cones: [],
	start: { x: D.P[ 0 ][ 0 ], z: D.P[ 0 ][ 1 ], yaw: HD[ 0 ] },
	grid: [ 5, 9, 13, 17 ].map( ( m, k ) => { const i = W1( - m ), [ x, z ] = pt( i, k % 2 ? - 1.7 : 1.7 ); return { x, z, yaw: HD[ i ] }; } ),
};
// three cones before the corners one really brakes for, on the outside edge
for ( const c of D.corners ) if ( c.turn >= 80 ) for ( const m of [ 26, 18, 10 ] ) { const i = W1( c.a - m ); if ( ! KT[ - c.dir ][ i ] ) L.cones.push( pt( i, - c.dir * ( half( i, - c.dir ) + 0.9 ) ) ); }
// the floodlights, where the orthophoto shows them (L-EST97)
const lights = () => { for ( const [ E, N ] of [ [ 535369.1, 6585655 ], [ 535449, 6585640 ], [ 535420, 6585622.5 ], [ 535304.4, 6585648 ], [ 535277.5, 6585635 ], [ 535472.9, 6585589.4 ] ] ) {

	const x = E - 542000, z = 6589000 - N, h = lane( x, z );
	if ( h && h.e > 1.7 ) { const k = h.side; L.poles.push( [ x, z, Math.atan2( - NX[ h.i ] * k, - NZ[ h.i ] * k ) ] ); }

} };
const LEG = side => half( 0, side ) + 1.7; // the gantry's legs, beyond any kerb

export class OismaeKart extends Tabasalu {

	constructor( world, scene ) { super( world, scene, null, L ); }

	track() {

		const pts = [];
		for ( let i = 0; i < n; i += 2 ) pts.push( D.P[ i ][ 0 ], D.P[ i ][ 1 ], + this.world.height( D.P[ i ][ 0 ], D.P[ i ][ 1 ] ).toFixed( 2 ) );
		const gates = D.gates.map( g => Math.round( g / 2 ) % ( pts.length / 3 ) );
		this.T = { id: 'oismae-kart', name: 'Õismäe kardirada', len: Math.round( D.len ), pts, gates, gw: 11, gh: 5, back: 11, off: v => this.off( v ),
			intro: 'Õismäe kardirada: 700 m, 12 kurvi\nÄärekivi peale tohib sõita\nNeli ratast rajalt väljas: ring ei loe' };
		return this.T;

	}

	// track limits: every wheel beyond the edge, and beyond the kerb where there is one
	off( v ) {

		const m = this._m || ( this._m = new THREE.Vector3() );
		for ( const w of v.wheels ) {

			m.copy( w.local ).applyQuaternion( v.quat ).add( v.pos );
			const h = lane( m.x, m.z );
			if ( h && h.e < ( KT[ h.side ][ h.i ] ? KW + 0.1 : 0.12 ) ) return false;

		}

		return true;

	}

	buildGrid() {}
	covers( x, z ) { const h = lane( x, z ); return !! h && h.e < 1.5; } // the map's own raceway road under it is not drawn
	site( x, z ) { const h = lane( x, z ); return !! h && h.e < 1.5; }
	// no map trees on the track, its kerbs or in the tyres. Street furniture (m 8): the map has the rows of tyres as 250 m of fence
	// panels 4 to 7 m beside the asphalt; the tyres are built here, so the panels go
	clear( x, z, m = 3 ) { const h = lane( x, z ); return !! h && h.e < m; }
	trackY( x, z ) { return this.world.height( x, z ) + RIB; }
	onTrack( x, z ) { const h = lane( x, z ); return !! h && h.e < 0; }

	hook() {

		const W = this.world, me = this, ground = W.ground.bind( W ), surface = W.surface.bind( W ), treesNear = W.treesNear.bind( W );
		W.ground = ( x, z, yRef ) => {

			const h = me.state === 2 ? lane( x, z ) : null;
			if ( ! h || h.e > KW ) return ground( x, z, yRef );
			if ( h.e <= 0 ) return me.trackY( x, z );
			if ( KT[ h.side ][ h.i ] ) return me.trackY( x, z ) + kerbH( h.i, h.side, h.e );
			return h.e < SKIRT ? Math.max( ground( x, z, yRef ), me.trackY( x, z ) - RIB * h.e / SKIRT ) : ground( x, z, yRef );

		};
		W.surface = ( x, z ) => {

			const h = me.state === 2 ? lane( x, z ) : null;
			return h && h.e <= ( KT[ h.side ][ h.i ] ? KW : 0.1 ) ? 1 : surface( x, z );

		};
		W.treesNear = ( x, z, r, out = [] ) => {

			treesNear( x, z, r, out );
			if ( me.state !== 2 || x < X0 - 20 || x > X1 + 20 || z < Z0 - 20 || z > Z1 + 20 ) return out;
			for ( let i = Math.floor( ( x - r ) / 16 ); i <= Math.floor( ( x + r ) / 16 ); i ++ ) for ( let j = Math.floor( ( z - r ) / 16 ); j <= Math.floor( ( z + r ) / 16 ); j ++ ) {

				const cell = me.cells.get( i + ',' + j );
				if ( cell ) for ( const p of cell ) if ( ! p.down && ! ( p.item && p.item.fallen ) && Math.abs( p.x - x ) < r && Math.abs( p.z - z ) < r ) out.push( p );

			}

			return out;

		};

	}

	update( dt, x, z ) {

		super.update( dt, x, z );
		if ( this.tyreG ) this.tyreG.visible = Math.hypot( x - this.cx, z - this.cz ) < 420; // small things: not drawn from the next district

	}

	async build() {

		const W = this.world, keys = new Set();
		for ( let x = X0; x <= X1 + 100; x += 100 ) for ( let z = Z0; z <= Z1 + 100; z += 100 ) keys.add( W.tileKey( Math.min( x, X1 ) + 542000, - Math.min( z, Z1 ) + 6589000 ).join( ',' ) );
		await Promise.all( [ ...keys ].map( k => { const [ a, b ] = k.split( ',' ).map( Number ); return W.loadTerrain( a, b ); } ) );
		for ( let t = 0; t < 120 && ! ( W.roads && W.roads.rasterAt( D.P[ 0 ][ 0 ], D.P[ 0 ][ 1 ] ) ); t ++ ) await new Promise( r => setTimeout( r, 250 ) );
		this.mats = { vcs: new THREE.MeshLambertMaterial( { vertexColors: true } ) };
		this.buildRibbon(); this.buildKerbs(); this.buildMarkings(); await idle();
		this.buildTyres(); this.buildCones(); await idle();
		this.buildGantry(); lights(); this.buildPoles(); this.buildFlagRow();
		if ( this.T ) { const P = this.T.pts; for ( let i = 0; i < P.length; i += 3 ) P[ i + 2 ] = + W.height( P[ i ], P[ i + 1 ] ).toFixed( 2 ); if ( this.T.rev ) this.T.rev = null; }
		this.state = 2;

	}

	// the track in pieces of about 120 m, so the camera's frustum leaves out what is behind it
	buildRibbon() {

		const C = 8, mat = new THREE.MeshLambertMaterial( { map: trackTex(), emissive: 0x141414, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 6 } );
		for ( let s = 0; s < 6; s ++ ) {

			const a = Math.round( s * n / 6 ), b = Math.round( ( s + 1 ) * n / 6 ), pos = [], uv = [], idx = [], nor = [];
			for ( let i = a; i <= b; i ++ ) {

				const hl = half( i, 1 ), hr = half( i, - 1 );
				for ( let k = - 1; k <= C + 1; k ++ ) {

					const skirt = k < 0 || k > C, f = Math.min( 1, Math.max( 0, k / C ) ), o = hl - f * ( hl + hr ) + ( k < 0 ? SKIRT : k > C ? - SKIRT : 0 ), p = pt( i, o );
					pos.push( p[ 0 ], this.world.height( p[ 0 ], p[ 1 ] ) + ( skirt ? - 0.03 : RIB ), p[ 1 ] ); uv.push( f, i * STEP / 8 ); nor.push( 0, 1, 0 );

				}
				if ( i < b ) for ( let k = 0; k < C + 2; k ++ ) { const q = ( i - a ) * ( C + 3 ) + k, r = q + C + 3; idx.push( q, r + 1, r, q, q + 1, r + 1 ); }

			}

			const g = new THREE.BufferGeometry();
			g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( nor, 3 ) );
			g.setIndex( idx );
			this.add( g, mat, false, 1 );

		}

		const line = D.line.map( p => [ p[ 0 ], p[ 1 ], 0, p[ 2 ] ] ); line.push( line[ 0 ] );
		const rub = rubberStrip( line, 2.6, 0.012, ( x, z ) => this.trackY( x, z ), 0.5 );
		if ( rub ) { rub.frustumCulled = true; this.group.add( rub ); }

	}

	// red and white blocks of a metre, lip at the asphalt, a flat top, a drop into the grass: the same profile the wheels feel
	buildKerbs() {

		const pos = [], col = [], RED = new THREE.Color( 0xd8281e ), WHITE = new THREE.Color( 0xf3f3ef ), E = [ - 0.06, 0.3, KW, KW + 0.08 ];
		for ( const k of D.kerbs ) for ( let q = 0; q + 1 < k.m; q ++ ) {

			const c = q % 2 ? WHITE : RED, row = i => E.map( ( e, r ) => { const w = W1( i ), [ x, z ] = pt( w, k.side * ( half( w, k.side ) + e ) ); return [ x, r === 3 ? this.world.height( x, z ) - 0.05 : this.trackY( x, z ) + ( r ? KT[ k.side ][ w ] : 0.012 ), z ]; } );
			const A = row( k.a + q ), B = row( k.a + q + 1 );
			for ( let r = 0; r < 3; r ++ ) for ( const p of k.side > 0 ? [ A[ r ], B[ r + 1 ], A[ r + 1 ], A[ r ], B[ r ], B[ r + 1 ] ] : [ A[ r ], A[ r + 1 ], B[ r + 1 ], A[ r ], B[ r + 1 ], B[ r ] ] ) { pos.push( ...p ); const s = r === 2 ? 0.75 : 1; col.push( c.r * s, c.g * s, c.b * s ); }

		}

		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) ); g.computeVertexNormals();
		this.add( g, new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 8 } ), false, 2 );

	}

	// white edge lines (10 cm) both sides, the chequered line, the grid
	buildMarkings() {

		const pos = [], col = [], WHITE = [ 0.92, 0.92, 0.9 ], BLACK = [ 0.02, 0.02, 0.02 ], T = L.T;
		const quad = ( P, c ) => { const up = ( P[ 1 ][ 1 ] - P[ 0 ][ 1 ] ) * ( P[ 2 ][ 0 ] - P[ 0 ][ 0 ] ) - ( P[ 1 ][ 0 ] - P[ 0 ][ 0 ] ) * ( P[ 2 ][ 1 ] - P[ 0 ][ 1 ] ) > 0; for ( const k of up ? [ 0, 1, 2, 0, 2, 3 ] : [ 0, 2, 1, 0, 3, 2 ] ) { pos.push( P[ k ][ 0 ], this.trackY( P[ k ][ 0 ], P[ k ][ 1 ] ) + 0.01, P[ k ][ 1 ] ); col.push( ...c ); } };
		for ( let i = 0; i < n; i ++ ) for ( const s of [ 1, - 1 ] ) { const a = half( i, s ), b = half( i + 1, s ); quad( [ pt( i, s * ( a - 0.18 ) ), pt( i, s * ( a - 0.08 ) ), pt( i + 1, s * ( b - 0.08 ) ), pt( i + 1, s * ( b - 0.18 ) ) ], WHITE ); }
		const at = ( m, o ) => { const p = pt( 0, o ), h = T.hd[ 0 ]; return [ p[ 0 ] + Math.sin( h ) * m, p[ 1 ] + Math.cos( h ) * m ]; };
		const w0 = - half( 0, - 1 ), w = half( 0, 1 ) - w0, cells = Math.round( w / 0.5 );
		for ( let r = 0; r < 2; r ++ ) for ( let c = 0; c < cells; c ++ ) quad( [ at( ( r - 1 ) * 0.5, w0 + c * w / cells ), at( ( r - 1 ) * 0.5, w0 + ( c + 1 ) * w / cells ), at( r * 0.5, w0 + ( c + 1 ) * w / cells ), at( r * 0.5, w0 + c * w / cells ) ], ( r + c ) % 2 ? WHITE : BLACK );
		for ( const g of L.grid ) { const s = Math.sin( g.yaw ), c = Math.cos( g.yaw ), bar = ( W, l, ox, oz ) => quad( [ [ ox - W / 2, oz - l / 2 ], [ ox + W / 2, oz - l / 2 ], [ ox + W / 2, oz + l / 2 ], [ ox - W / 2, oz + l / 2 ] ].map( ( [ a, b ] ) => [ g.x + c * a + s * b, g.z - s * a + c * b ] ), WHITE ); bar( 0.1, 1.2, 0.95, 1.4 ); bar( 0.1, 1.2, - 0.95, 1.4 ); bar( 2, 0.1, 0, 2 ); }
		const geo = new THREE.BufferGeometry();
		geo.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); geo.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) );
		geo.setAttribute( 'normal', new THREE.Float32BufferAttribute( pos.map( ( _, k ) => k % 3 === 1 ? 1 : 0 ), 3 ) );
		this.add( geo, new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 8, polygonOffsetUnits: - 16 } ), false, 3 );

	}

	// tyre walls outside the corners, white and dark red tyres as the real track paints them; every stack flies apart when hit
	buildTyres() {

		const prof = []; // three tyres, half the triangles of Tabasalu's stacks
		for ( let k = 0; k < 3; k ++ ) prof.push( new THREE.Vector2( 0.26, k * 0.2 ), new THREE.Vector2( 0.325, k * 0.2 + 0.1 ) );
		prof.push( new THREE.Vector2( 0.26, 0.6 ), new THREE.Vector2( 0.12, 0.6 ) );
		const geo = new THREE.LatheGeometry( prof, 8 ), mat = new THREE.MeshLambertMaterial( { color: 0xffffff } );
		const legs = [ 1, - 1 ].map( s => pt( 0, s * LEG( s ) ) ), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), up = new THREE.Vector3( 0, 1, 0 ), ONE = new THREE.Vector3( 1, 1, 1 );
		this.tyreG = new THREE.Group(); this.group.add( this.tyreG );
		// three patches: east, middle, west, each culled on its own
		const all = []; D.tyres.forEach( row => row.forEach( ( p, k ) => { if ( ! legs.some( l => Math.hypot( l[ 0 ] - p[ 0 ], l[ 1 ] - p[ 1 ] ) < 1.4 ) ) all.push( [ p[ 0 ], p[ 1 ], [ 0xe9e9e4, 0x8e2a24, 0xe9e9e4, 0x1b1b1c ][ Math.floor( k / 2 ) % 4 ] ] ); } ) );
		for ( let s = 0; s < 3; s ++ ) {

			const list = all.filter( p => Math.min( 2, Math.floor( ( p[ 0 ] - X0 ) / ( X1 - X0 ) * 3 ) ) === s );
			if ( ! list.length ) continue;
			const mesh = new THREE.InstancedMesh( geo, mat, list.length );
			mesh.castShadow = mesh.receiveShadow = true; mesh.userData.sh = 1;
			list.forEach( ( [ x, z, color ], i ) => {

				const y = this.ground( x, z );
				mesh.setMatrixAt( i, m.compose( new THREE.Vector3( x, y, z ), q.setFromAxisAngle( up, hash( x, z ) * 6.28 ), ONE ) ); mesh.setColorAt( i, c.setHex( color ) );
				this.solid( stackPost( mesh, i, x, y, z, 3, color, TYRE_H, 0.34 ) );

			} );
			mesh.computeBoundingSphere();
			this.tyreG.add( mesh );

		}

	}

	buildGantry() {

		const s = L.start, hw = ( LEG( 1 ) + LEG( - 1 ) ) / 2, [ gx, gz ] = pt( 0, ( LEG( 1 ) - LEG( - 1 ) ) / 2 ), parts = [];
		for ( const sx of [ - 1, 1 ] ) parts.push( box( 0.4, 5.4, 0.4, sx * hw, 2.7, 0, 0x2b2d31 ), box( 0.8, 0.3, 0.8, sx * hw, 0.15, 0, 0x55575b ) );
		parts.push( box( hw * 2 + 0.8, 0.5, 0.4, 0, 5.2, 0, 0x2b2d31 ) );
		for ( let i = 0; i < Math.floor( hw * 4 ); i ++ ) parts.push( box( 0.5, 0.18, 0.45, - hw + 0.25 + i * 0.5, 5.54, 0, i % 2 ? 0xf3f3ef : 0x151515 ) );
		const grp = new THREE.Group(), y = this.ground( gx, gz );
		grp.add( this.mesh( mergeGeometries( parts ), this.mats.vcs ) );
		const tex = canvasTex( 1024, 128, ( x, w, h ) => {

			x.fillStyle = '#111317'; x.fillRect( 0, 0, w, h );
			x.fillStyle = '#f5b041'; x.fillRect( 0, 0, 22, h ); x.fillRect( w - 22, 0, 22, h );
			x.fillStyle = '#f3f3ef'; x.font = 'bold 74px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( 'ÕISMÄE  KARDIRADA', w / 2, h / 2 + 8 );

		} ), bm = new THREE.MeshLambertMaterial( { map: tex } );
		for ( const b of [ 0, 1 ] ) { const p = new THREE.Mesh( new THREE.PlaneGeometry( hw * 2 - 0.5, 1.05 ), bm ); p.position.set( 0, 5.15, b ? 0.23 : - 0.23 ); p.rotation.y = b ? 0 : Math.PI; p.userData.sh = 1; grp.add( p ); }
		grp.position.set( gx, y, gz ); grp.rotation.y = s.yaw;
		this.group.add( grp );
		for ( const side of [ 1, - 1 ] ) { const [ x, z ] = pt( 0, side * LEG( side ) ); this.post( x, z, y, 5.4, 0.3 ); }

	}

	// Estonia, Tallinn, then the game's racing teams, on the infield along the start
	buildFlagRow() {

		const list = [ 'ee', 'tln', 't0', 't1', 't2', 't3' ].map( ( code, k ) => { const i = 5 + k * 4, [ x, z ] = pt( i, half( i, 1 ) + 3.6 ); return { x, z, y: this.ground( x, z ), code, h: 6 }; } );
		const g = buildFlags( list );
		if ( g ) { this.group.add( g.group ); g.items.forEach( ( it, k ) => this.soft( list[ k ].x, list[ k ].z, list[ k ].y, 6, 0.1, it ) ); }

	}

}
