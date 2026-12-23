import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { stagger } from './reveal.js';
import D from './maarjamae-data.json';

// Maarjamäe memorial on Pirita tee (Kaardipatrull mxn9ttet, 17 Dec 2026): the sunken plaza (11.2 m) between two stepped concrete
// stands, the grass wedge with its 10 m wall at the plaza's north-east corner and the retaining walls down to Pirita tee. The 5 m
// terrain smoothed them into low round hills (a player saw slanted blocks and stuck there). Here they are laid from the 1 m lidar
// (src/maarjamae-data.json, scripts/maarjamae/build.py): a 1 m grid of our own ground (hooked into world.ground / surface; the
// world's ground is masked there) on 0.5 m cells, the stands one smooth sheet whose texture draws the rows of steps (v = height),
// a face wherever two cells part by 2 m+, solid where it is a wall. Over 3 m in from our edge the heights blend into the world's ground.

// the plaza's edge over Pirita tee's slope hangs free (landmark 'marjaplatvorm' draws the concrete): no faces of the grid there, they stood as a ragged curtain
const EDGE = [ 4031.6, - 2160.2, 4012, - 2181.4, 3999, - 2194.2, 3989.8, - 2172.9, 3980.6, - 2150.3, 3995, - 2138.6, 4015, - 2121.2 ];
const onEdge = ( x, z ) => { for ( let k = 0; k + 3 < EDGE.length; k += 2 ) { const ax = EDGE[ k ], az = EDGE[ k + 1 ], dx = EDGE[ k + 2 ] - ax, dz = EDGE[ k + 3 ] - az, L = dx * dx + dz * dz, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / L ) ); if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < 2.6 ) return true; } return false; };
const X0 = D.x0, Z0 = D.z0, NX = D.nx, NZ = D.nz, R = D.r || 1, CX = 4028, CZ = - 2156, NEAR = 650, SHOW = 1100;
const LH = new Float32Array( NX * NZ ), CL = new Uint8Array( NX * NZ ), BL = new Float32Array( NX * NZ );
for ( let k = 0; k < NX * NZ; k ++ ) { LH[ k ] = D.h[ k ] / 10; CL[ k ] = + D.c[ k ]; }
// blend: 1 from 3 m in from the edge, less on the cells next to it (chessboard distance to a cell that is not ours)
{

	const RB = Math.round( 3 / R );
	for ( let j = 0; j < NZ; j ++ ) for ( let i = 0; i < NX; i ++ ) {

		if ( ! CL[ j * NX + i ] ) continue;
		let m = RB + 1;
		for ( let b = - RB; b <= RB; b ++ ) for ( let a = - RB; a <= RB; a ++ ) {

			const ii = i + a, jj = j + b;
			if ( ii < 0 || jj < 0 || ii >= NX || jj >= NZ || ! CL[ jj * NX + ii ] ) m = Math.min( m, Math.max( Math.abs( a ), Math.abs( b ) ) );

		}
		BL[ j * NX + i ] = m > RB ? 1 : m / ( RB + 1 );

	}

}

// the lidar is noisy (+-0.2 m): a mean over 1 m round each cell (2 m on the stands, whose slope is a plane), our cells on its level
const SM = new Float32Array( NX * NZ );
for ( let j = 0; j < NZ; j ++ ) for ( let i = 0; i < NX; i ++ ) {

	const k = j * NX + i; if ( ! CL[ k ] ) continue;
	let s = 0, n = 0;
	const RR = Math.round( ( CL[ k ] === 2 ? 2 : 1 ) / R ), T = CL[ k ] === 2 ? 1.4 : 0.8;
	for ( let b = - RR; b <= RR; b ++ ) for ( let a = - RR; a <= RR; a ++ ) {

		const ii = i + a, jj = j + b; if ( ii < 0 || jj < 0 || ii >= NX || jj >= NZ ) continue;
		const q = jj * NX + ii; if ( CL[ q ] && Math.abs( LH[ q ] - LH[ k ] ) < T ) { s += LH[ q ]; n ++; }

	}
	SM[ k ] = s / n;

}

const cellOf = ( x, z ) => { const i = Math.floor( ( x - X0 ) / R ), j = Math.floor( ( z - Z0 ) / R ); return i < 0 || j < 0 || i >= NX || j >= NZ ? - 1 : j * NX + i; };
export function ownAt( x, z ) { const k = cellOf( x, z ); return k >= 0 && CL[ k ] > 0; }
export const clearAt = ownAt; // no trees or street furniture on the stands and the walls

// the lidar height at a point: bilinear between cell centres, a neighbour a metre or more off the cell's own (a wall) or not ours
// counts as the cell itself
function lidarAt( x, z ) {

	const k0 = cellOf( x, z ), y0 = SM[ k0 ];
	const fx = ( x - X0 ) / R - 0.5, fz = ( z - Z0 ) / R - 0.5, i = Math.floor( fx ), j = Math.floor( fz ), a = fx - i, b = fz - j;
	const h = ( ii, jj ) => { if ( ii < 0 || jj < 0 || ii >= NX || jj >= NZ ) return y0; const k = jj * NX + ii; return CL[ k ] && Math.abs( SM[ k ] - y0 ) < 1.5 ? SM[ k ] : y0; };
	return ( h( i, j ) * ( 1 - a ) + h( i + 1, j ) * a ) * ( 1 - b ) + ( h( i, j + 1 ) * ( 1 - a ) + h( i + 1, j + 1 ) * a ) * b;

}

// the stands' rows: a light tread and a dark riser line every 0.42 m of rise (v = height / 0.42, so the lines follow the contours)
function stepTex() {

	const c = document.createElement( 'canvas' ); c.width = 8; c.height = 64;
	const x = c.getContext( '2d' );
	x.fillStyle = '#b8b5ad'; x.fillRect( 0, 0, 8, 64 );
	x.fillStyle = '#8c8982'; x.fillRect( 0, 0, 8, 14 );
	x.fillStyle = '#6f6c66'; x.fillRect( 0, 0, 8, 3 );
	const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
	return t;

}

// the blend, bilinear between cell centres (cells not ours 0): a step of it per cell was a step of up to 0.8 m in the ground
function blendAt( x, z ) {

	const fx = ( x - X0 ) / R - 0.5, fz = ( z - Z0 ) / R - 0.5, i = Math.floor( fx ), j = Math.floor( fz ), a = fx - i, b = fz - j;
	const t = ( ii, jj ) => ii < 0 || jj < 0 || ii >= NX || jj >= NZ ? 0 : BL[ jj * NX + ii ];
	return ( t( i, j ) * ( 1 - a ) + t( i + 1, j ) * a ) * ( 1 - b ) + ( t( i, j + 1 ) * ( 1 - a ) + t( i + 1, j + 1 ) * a ) * b;

}

const C = hex => new THREE.Color( hex );
const idle = () => new Promise( r => setTimeout( r, 0 ) );

export class Maarjamae {

	constructor( world, scene ) {

		this.world = world;
		this.group = new THREE.Group(); this.group.visible = false;
		scene.add( this.group );
		this.state = 0;
		this.hook();

	}

	pending( x, z ) { return this.state !== 2 && Math.hypot( x - CX, z - CZ ) < 300; }

	update( dt, x, z ) {

		const d = Math.hypot( x - CX, z - CZ );
		if ( this.state === 0 && d < NEAR ) { this.state = 1; this.build().catch( e => { console.warn( 'maarjamae', e ); this.state = 0; } ); }
		this.group.visible = this.state === 2 && d < SHOW;

	}

	// the world's ground goes under every cell of ours (1 m cells, Malls.addMask)
	maskCells() {

		const out = [];
		// a 1 m cell all of whose small cells are ours (a cell half ours keeps the world's ground: no hole beside our edge)
		for ( let z = Math.floor( Z0 ); z < Z0 + NZ * R; z ++ ) for ( let x = Math.floor( X0 ); x < X0 + NX * R; x ++ ) {

			let all = true;
			for ( let b = 0.25; b < 1; b += R ) for ( let a = 0.25; a < 1; a += R ) if ( ! ownAt( x + a, z + b ) ) all = false;
			if ( all ) out.push( [ x + 0.5, z + 0.5 ] );

		}
		return out;

	}

	hook() {

		const W = this.world, me = this;
		const ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), raycast = W.raycast.bind( W );
		this.base = ( x, z ) => ground( x, z, W.height( x, z ) + 3 );
		this.groundAt = ( x, z ) => {

			const k = cellOf( x, z );
			if ( k < 0 || ! CL[ k ] ) return null;
			const L = lidarAt( x, z ), t = blendAt( x, z );
			return t >= 1 ? L : me.base( x, z ) + ( L - me.base( x, z ) ) * t;

		};
		W.ground = ( x, z, yRef ) => { const y = me.groundAt( x, z ); return y !== null ? y : ground( x, z, yRef ); };
		W.surface = ( x, z ) => { const k = cellOf( x, z ); if ( k >= 0 && CL[ k ] === 2 ) return 2; return surface( x, z ); };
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

	}

	async build() {

		const W = this.world, m = W.manifest;
		const keys = new Set();
		for ( let x = X0 - 50; x <= X0 + NX * R + 50; x += 50 ) for ( let z = Z0 - 50; z <= Z0 + NZ * R + 50; z += 50 ) keys.add( W.tileKey( x + 542000, - z + 6589000 ).join( ',' ) );
		await Promise.all( [ ...keys ].map( k => { const [ a, b ] = k.split( ',' ).map( Number ); return W.loadTerrain( a, b ); } ) );
		const need = [ [ X0, Z0 ], [ X0 + NX * R, Z0 ], [ X0, Z0 + NZ * R ], [ X0 + NX * R, Z0 + NZ * R ], [ CX, CZ ] ];
		for ( let t = 0; t < 240 && ! ( W.roads && need.every( ( [ x, z ] ) => W.roads.rasterAt( x, z ) ) ); t ++ ) await new Promise( r => setTimeout( r, 250 ) );
		this.conc = new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.92, metalness: 0, emissive: 0x3a3934, side: THREE.DoubleSide } );
		this.steps = new THREE.MeshStandardMaterial( { map: stepTex(), roughness: 0.9, metalness: 0, emissive: 0x1a1a18 } );
		this.buildGround(); await idle();
		stagger( this.group );
		this.state = 2;

	}

	// ---------- the 1 m grid: per cell its own quad, faces between cells that part ----------
	buildGround() {

		const W = this.world, m = W.manifest;
		const keyOf = ( x, z ) => { const E = x + 542000, N = 6589000 - z; return Math.floor( ( E - m.gridE ) / m.chunk ) + '_' + Math.floor( ( N - m.gridN ) / m.chunk ); };
		// the world's drawn ground where ours meets it: the 5 m mesh (world.js loadChunk) has visGround at its nodes, linear between
		const ox = ( ( m.gridE - 542000 ) % 5 + 5 ) % 5, oz = ( ( 6589000 - m.gridN ) % 5 + 5 ) % 5;
		const vis = ( x, z ) => {

			const fx = ( x - ox ) / 5, fz = ( z - oz ) / 5, i = Math.floor( fx ), j = Math.floor( fz ), a = fx - i, b = fz - j;
			const g = ( ii, jj ) => W.visGround( ii * 5 + ox, jj * 5 + oz );
			return ( g( i, j ) * ( 1 - a ) + g( i + 1, j ) * a ) * ( 1 - b ) + ( g( i, j + 1 ) * ( 1 - a ) + g( i + 1, j + 1 ) * a ) * b;

		};
		const cy = new Float32Array( NX * NZ ); // the cell's own level (centre, blended)
		for ( let k = 0; k < NX * NZ; k ++ ) if ( CL[ k ] ) cy[ k ] = this.groundAt( X0 + ( k % NX + 0.5 ) * R, Z0 + ( Math.floor( k / NX ) + 0.5 ) * R );
		const own = ( i, j ) => i >= 0 && j >= 0 && i < NX && j < NZ && CL[ j * NX + i ] > 0;
		// a corner of cell ( i, j ): concrete cells are flat (steps); ground cells take the mean of the cells round the corner on their
		// level (within 1 m), cells not ours count as the world's ground there
		const corner = ( i, j, ci, cj ) => {

			const k = j * NX + i;
			let s = 0, n = 0;
			if ( CL[ k ] === 1 ) {

				const v = [];
				let edge = false;
				for ( const [ a, b ] of [ [ ci - 1, cj - 1 ], [ ci, cj - 1 ], [ ci - 1, cj ], [ ci, cj ] ] ) { if ( own( a, b ) ) v.push( cy[ b * NX + a ] ); else { edge = true; v.push( vis( X0 + ci * R, Z0 + cj * R ) ); } }
				if ( Math.max( ...v ) - Math.min( ...v ) < 2 ) return edge ? vis( X0 + ci * R, Z0 + cj * R ) : v.reduce( ( p, q ) => p + q, 0 ) / 4;

			} else {

				// the stands: one smooth sheet over the rows (the texture draws the steps); its edge to the plaza stays a riser
				const v = [];
				for ( const [ a, b ] of [ [ ci - 1, cj - 1 ], [ ci, cj - 1 ], [ ci - 1, cj ], [ ci, cj ] ] ) if ( own( a, b ) ) v.push( cy[ b * NX + a ] );
				if ( Math.max( ...v ) - Math.min( ...v ) < 2 ) return v.reduce( ( p, q ) => p + q, 0 ) / v.length;

			}
			for ( const [ a, b ] of [ [ ci - 1, cj - 1 ], [ ci, cj - 1 ], [ ci - 1, cj ], [ ci, cj ] ] ) {

				if ( ! own( a, b ) ) { if ( CL[ k ] === 2 ) continue; const y = vis( X0 + ci * R, Z0 + cj * R ); if ( Math.abs( y - cy[ k ] ) < 1 ) return y; continue; } // our edge meets the world's ground
				const y = cy[ b * NX + a ];
				if ( Math.abs( y - cy[ k ] ) < 1.2 ) { s += y; n ++; }

			}

			return n ? s / n : cy[ k ];

		};
		const tops = new Map(), cP = [], cC = [], tP = [], tU = [], sP = [], sideG = new Map();
		const cellCorners = new Map();
		const cornersOf = ( i, j ) => {

			const k = j * NX + i; let c = cellCorners.get( k );
			if ( ! c ) cellCorners.set( k, c = [ corner( i, j, i, j ), corner( i, j, i + 1, j ), corner( i, j, i + 1, j + 1 ), corner( i, j, i, j + 1 ) ] );
			return c;

		};
		const shade = ( y, k ) => { const band = Math.floor( y / 0.42 ) % 2; return band ? C( 0xb9b7b0 ) : C( 0xa3a19a ); };
		const WALL = C( 0xc9c6bd );
		const push = ( P, Cc, p, col ) => { P.push( ...p ); if ( Cc ) for ( let q = 0; q < p.length / 3; q ++ ) Cc.push( col.r, col.g, col.b ); };
		// a vertical quad along the cell edge p0 -> p1 between tops ya0, ya1 and bottoms yb0, yb1, facing the lower side
		// (wound so its normal points to the lower side: nx, nz; lit like a wall, not from behind)
		let NX_ = 0, NZ_ = 0;
		const face = ( P, Cc, col, x0, z0, x1, z1, ya0, ya1, yb0, yb1 ) => {

			if ( ! P ) return;
			// the first triangle's normal: ( x1 - x0, ya1 - ya0, z1 - z0 ) x ( x1 - x0, yb1 - ya0, z1 - z0 ); its horizontal part
			const ex = x1 - x0, ez = z1 - z0, nx = ez, nz = - ex; // for a top above the bottom this winding faces ( ez, -ex ) (three.js: ( c - b ) x ( a - b ))
			const flip = ( nx * NX_ + nz * NZ_ ) * ( ( ya0 + ya1 ) - ( yb0 + yb1 ) ) < 0;
			const v = flip ? [ x0, ya0, z0, x1, yb1, z1, x1, ya1, z1, x0, ya0, z0, x0, yb0, z0, x1, yb1, z1 ] : [ x0, ya0, z0, x1, ya1, z1, x1, yb1, z1, x0, ya0, z0, x1, yb1, z1, x0, yb0, z0 ];
			push( P, Cc, v, col );

		};
		for ( let j = 0; j < NZ; j ++ ) for ( let i = 0; i < NX; i ++ ) {

			const k = j * NX + i;
			if ( ! CL[ k ] ) continue;
			const [ a, b, c, d ] = cornersOf( i, j ), x = X0 + i * R, z = Z0 + j * R;
			const tri = [ x, a, z, x, d, z + R, x + R, c, z + R, x, a, z, x + R, c, z + R, x + R, b, z ];
			if ( CL[ k ] === 2 ) { tP.push( ...tri ); for ( let q = 1; q < 18; q += 3 ) tU.push( ( tri[ q - 1 ] + tri[ q + 1 ] ) * 0.3, tri[ q ] / 0.42 ); }
			else { const key = keyOf( x + R / 2, z + R / 2 ); let T = tops.get( key ); if ( ! T ) tops.set( key, T = [] ); T.push( ...tri ); }
			// the four edges: to a cell of ours only once (from the lower index), to the world's ground always
			const E = [ [ 1, 0, x + R, z, x + R, z + R, b, c, 0, 3 ], [ 0, 1, x, z + R, x + R, z + R, d, c, 0, 1 ], [ - 1, 0, x, z, x, z + R, a, d, 1, 2 ], [ 0, - 1, x, z, x + R, z, a, b, 3, 2 ] ];
			for ( const [ di, dj, x0, z0, x1, z1, y0, y1, n0, n1 ] of E ) {

				const ii = i + di, jj = j + dj;
				let o0, o1;
				if ( own( ii, jj ) ) {

					if ( jj * NX + ii < k ) continue;
					const o = cornersOf( ii, jj );
					// the neighbour's corners on this edge, in the same order (x0, z0) -> (x1, z1)
					if ( di === 1 ) { o0 = o[ 0 ]; o1 = o[ 3 ]; } else if ( dj === 1 ) { o0 = o[ 0 ]; o1 = o[ 1 ]; } else if ( di === - 1 ) { o0 = o[ 1 ]; o1 = o[ 2 ]; } else { o0 = o[ 3 ]; o1 = o[ 2 ]; }

				} else { o0 = vis( x0, z0 ); o1 = vis( x1, z1 ); }
				const dmax = Math.max( Math.abs( y0 - o0 ), Math.abs( y1 - o1 ) );
				{ const up = y0 + y1 > o0 + o1; NX_ = up ? di : - di; NZ_ = up ? dj : - dj; } // toward the lower cell
				if ( dmax < ( own( ii, jj ) ? 0.01 : 0.05 ) ) continue;
				if ( dmax > 0.45 || CL[ k ] === 2 || ( own( ii, jj ) && CL[ jj * NX + ii ] === 2 ) ) {

					if ( dmax < 1.5 || ! onEdge( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2 ) ) face( cP, cC, dmax > 0.45 ? WALL : shade( Math.min( y0, o0 ), k ), x0, z0, x1, z1, y0, y1, o0, o1 );
					if ( dmax > 0.7 ) face( sP, null, null, x0, z0, x1, z1, Math.max( y0, o0 ), Math.max( y1, o1 ), Math.min( y0, o0 ) - 0.3, Math.min( y1, o1 ) - 0.3 );

				} else face( cP, cC, WALL, x0, z0, x1, z1, y0, y1, o0, o1 ); // a low lip between ground cells or to the world's ground: a concrete edge

			}

		}

		const mesh = ( P, Cc, mat, cast ) => {

			const g = new THREE.BufferGeometry();
			g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) );
			if ( Cc ) g.setAttribute( 'color', new THREE.Float32BufferAttribute( Cc, 3 ) );
			g.computeVertexNormals();
			const me = new THREE.Mesh( g, mat ); me.receiveShadow = true; me.castShadow = cast;
			this.group.add( me );
			return g;

		};
		// ground cells: the world's own ground material per chunk (grass and its classes as round them); the small faces between
		// ground cells too, doubled so either winding shows
		for ( const [ key, T ] of tops ) mesh( T, null, W.groundMat( key ), false );
		for ( const [ key, T ] of sideG ) { const R = []; for ( let q = 0; q < T.length; q += 9 ) R.push( T[ q ], T[ q + 1 ], T[ q + 2 ], T[ q + 6 ], T[ q + 7 ], T[ q + 8 ], T[ q + 3 ], T[ q + 4 ], T[ q + 5 ] ); mesh( T.concat( R ), null, W.groundMat( key ), false ); }
		mesh( cP, cC, this.conc, true );
		{ const g = mesh( tP, null, this.steps, true ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( tU, 2 ) ); }
		// the walls a car runs into
		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( sP.length ? sP : [ 0, - 99, 0, 0, - 99, 0.01, 0.01, - 99, 0 ], 3 ) );
		this.bvh = new MeshBVH( g ); g.boundsTree = this.bvh;
		g.computeBoundingBox(); this.box = g.boundingBox;
		this.solidMesh = new THREE.Mesh( g, new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ) );

	}

}
