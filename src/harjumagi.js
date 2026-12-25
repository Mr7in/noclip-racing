import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { stagger } from './reveal.js';
import D from './harjumagi-data.json';
import { X0, Z0, NX, NZ, R, CL, SM, cellOf, BL, CX, CZ, NEAR, SHOW, ownAt } from './harjumagi-rules.js';
export { ownAt, clearAt, over, wallGone } from './harjumagi-rules.js';
// the bastion's faces: lines the grid steps on (build.py FACES); a wall of our own stands on each, the grid's ragged faces there are not drawn
const FACES = D.faces, onFace = ( x, z, r = 1.6 ) => { for ( let k = 0; k + 1 < FACES.length; k ++ ) { const ax = FACES[ k ][ 0 ], az = FACES[ k ][ 1 ], dx = FACES[ k + 1 ][ 0 ] - ax, dz = FACES[ k + 1 ][ 1 ] - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz ) ) ); if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < r ) return true; } return false; };
// metres into the hill from the nearest face (negative: outside, at its foot)
const depthIn = ( x, z ) => { let b = Infinity, s = 0; for ( let k = 0; k + 1 < FACES.length; k ++ ) { const ax = FACES[ k ][ 0 ], az = FACES[ k ][ 1 ], dx = FACES[ k + 1 ][ 0 ] - ax, dz = FACES[ k + 1 ][ 1 ] - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz ) ) ), d = Math.hypot( x - ax - dx * t, z - az - dz * t ); if ( d < b ) { b = d; s = Math.sign( ( dx * ( z - az ) - dz * ( x - ax ) ) * ( dx * ( D.centre[ 1 ] - az ) - dz * ( D.centre[ 0 ] - ax ) ) ); } } return b * s; };
// the cells behind the walls' tops (the lidar has a sunken way there, 5 m deep): their steps are slopes, on the drawn ground and under the car alike
const SOFT = new Uint8Array( NX * NZ ); for ( let k = 0; k < NX * NZ; k ++ ) if ( CL[ k ] ) { const d = depthIn( X0 + ( k % NX + 0.5 ) * R, Z0 + ( Math.floor( k / NX ) + 0.5 ) * R ); if ( d > 3 && d < 20 ) SOFT[ k ] = 1; }
// how far along the faces' whole line a point is from its two open ends (m; negative: past an end), for the faces left out beside a wall
const endRoom = ( x, z ) => { const e = ( a, b ) => { const L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); return ( ( x - a[ 0 ] ) * ( b[ 0 ] - a[ 0 ] ) + ( z - a[ 1 ] ) * ( b[ 1 ] - a[ 1 ] ) ) / L; }; const n = FACES.length; return Math.min( Math.hypot( x - FACES[ 0 ][ 0 ], z - FACES[ 0 ][ 1 ] ) < 20 ? e( FACES[ 0 ], FACES[ 1 ] ) : 99, Math.hypot( x - FACES[ n - 1 ][ 0 ], z - FACES[ n - 1 ][ 1 ] ) < 20 ? e( FACES[ n - 1 ], FACES[ n - 2 ] ) : 99 ); };
function limeTex() {

	const c = document.createElement( 'canvas' ); c.width = c.height = 256; const x = c.getContext( '2d' ); let s = 9; const rnd = () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647;
	x.fillStyle = '#8d8672'; x.fillRect( 0, 0, 256, 256 );
	for ( let y = 0; y < 256; ) { const rh = 12 + ( rnd() * 12 | 0 ); for ( let cx = - ( rnd() * 30 | 0 ); cx < 256; ) { const cw = 22 + ( rnd() * 40 | 0 ), l = 0.8 + rnd() * 0.3; x.fillStyle = `rgb(${ 205 * l | 0 },${ 196 * l | 0 },${ 170 * l | 0 })`; x.fillRect( cx + 1, y + 1, cw - 2, rh - 2 ); cx += cw; } y += rh; }
	for ( let k = 0; k < 4000; k ++ ) { x.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'; x.fillRect( rnd() * 256, rnd() * 256, 2, 2 ); }
	for ( let k = 0; k < 14; k ++ ) { x.fillStyle = 'rgba(70,90,50,0.10)'; x.fillRect( rnd() * 256, rnd() * 256, 20 + rnd() * 40, 6 + rnd() * 20 ); } // moss
	const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;

}

// the lidar height at a point: bilinear between cell centres, a neighbour a metre or more off the cell's own (a wall) or not ours
// counts as the cell itself
function lidarAt( x, z ) {

	const k0 = cellOf( x, z ), y0 = SM[ k0 ];
	const fx = ( x - X0 ) / R - 0.5, fz = ( z - Z0 ) / R - 0.5, i = Math.floor( fx ), j = Math.floor( fz ), a = fx - i, b = fz - j;
	const h = ( ii, jj ) => { if ( ii < 0 || jj < 0 || ii >= NX || jj >= NZ ) return y0; const k = jj * NX + ii; return CL[ k ] && Math.abs( SM[ k ] - y0 ) < ( SOFT[ k0 ] && SOFT[ k ] ? 4 : 1.5 ) ? SM[ k ] : y0; };
	return ( h( i, j ) * ( 1 - a ) + h( i + 1, j ) * a ) * ( 1 - b ) + ( h( i, j + 1 ) * ( 1 - a ) + h( i + 1, j + 1 ) * a ) * b;

}

// the blend, bilinear between cell centres (cells not ours 0): a step of it per cell was a step of up to 0.8 m in the ground
function blendAt( x, z ) {

	const fx = ( x - X0 ) / R - 0.5, fz = ( z - Z0 ) / R - 0.5, i = Math.floor( fx ), j = Math.floor( fz ), a = fx - i, b = fz - j;
	const t = ( ii, jj ) => ii < 0 || jj < 0 || ii >= NX || jj >= NZ ? 0 : BL[ jj * NX + ii ];
	return ( t( i, j ) * ( 1 - a ) + t( i + 1, j ) * a ) * ( 1 - b ) + ( t( i, j + 1 ) * ( 1 - a ) + t( i + 1, j + 1 ) * a ) * b;

}

const C = hex => new THREE.Color( hex );
const idle = () => new Promise( r => setTimeout( r, 0 ) );

export class Harjumagi {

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
		if ( this.state === 0 && d < NEAR ) { this.state = 1; this.build().catch( e => { console.warn( 'harjumagi', e ); this.state = 0; } ); }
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
		W.surface = ( x, z ) => { const k = cellOf( x, z ); if ( k >= 0 && CL[ k ] ) return CL[ k ] === 2 ? 2 : 0; return surface( x, z ); };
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
		this.conc = new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.95, metalness: 0, emissive: 0x2e2b24, side: THREE.DoubleSide } );
		this.steps = new THREE.MeshStandardMaterial( { color: 0xb9ae96, roughness: 0.95, metalness: 0 } ); // the paths: pale gravel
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
			if ( CL[ k ] >= 1 ) {

				const v = [];
				let edge = false;
				for ( const [ a, b ] of [ [ ci - 1, cj - 1 ], [ ci, cj - 1 ], [ ci - 1, cj ], [ ci, cj ] ] ) { if ( own( a, b ) ) v.push( cy[ b * NX + a ] ); else { edge = true; v.push( vis( X0 + ci * R, Z0 + cj * R ) ); } }
				const soft = [ [ ci - 1, cj - 1 ], [ ci, cj - 1 ], [ ci - 1, cj ], [ ci, cj ] ].every( ( [ a, b ] ) => own( a, b ) && SOFT[ b * NX + a ] );
				if ( Math.max( ...v ) - Math.min( ...v ) < ( soft ? 4 : 2 ) ) return edge ? vis( X0 + ci * R, Z0 + cj * R ) : v.reduce( ( p, q ) => p + q, 0 ) / 4;

			} else {

				// the stands: one smooth sheet over the rows (the texture draws the steps); its edge to the plaza stays a riser
				const v = [];
				for ( const [ a, b ] of [ [ ci - 1, cj - 1 ], [ ci, cj - 1 ], [ ci - 1, cj ], [ ci, cj ] ] ) if ( own( a, b ) ) v.push( cy[ b * NX + a ] );
				if ( Math.max( ...v ) - Math.min( ...v ) < 2 ) return v.reduce( ( p, q ) => p + q, 0 ) / v.length;

			}
			for ( const [ a, b ] of [ [ ci - 1, cj - 1 ], [ ci, cj - 1 ], [ ci - 1, cj ], [ ci, cj ] ] ) {

				if ( ! own( a, b ) ) { const y = vis( X0 + ci * R, Z0 + cj * R ); if ( Math.abs( y - cy[ k ] ) < 1 ) return y; continue; } // our edge meets the world's ground
				const y = cy[ b * NX + a ];
				if ( Math.abs( y - cy[ k ] ) < 1.2 ) { s += y; n ++; }

			}

			return n ? s / n : cy[ k ];

		};
		const tops = new Map(), cP = [], cC = [], tP = [], tU = [], sP = [], sideG = new Map(), gP = [];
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
			if ( CL[ k ] === 2 ) { for ( let q = 1; q < 18; q += 3 ) tri[ q ] += 0.03; tP.push( ...tri ); for ( let q = 1; q < 18; q += 3 ) { tU.push( 0, 0 ); tri[ q ] -= 0.03; } }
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
				if ( dmax < 0.01 ) continue; // (0.05 at our edge left hairlines of sea along the hill)
				if ( dmax > 0.45 ) {

					const room = dmax > 1.2 ? endRoom( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2 ) : 0; // (past a wall's end nothing hides the step: left out there, the sky showed through the hill and a car drove in; Martin, 25 Dec 2026)
					if ( dmax > 1.5 && room > 0 && onFace( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2 ) ) continue; // (the wall stands here)
					if ( dmax > 1.2 && room > 6 && depthIn( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2 ) < 0 && onFace( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2, 14 ) ) continue; // (at a wall's foot: a spike of the old bank. Behind the top nothing is left out: the sea showed through the hill)
					face( gP, null, null, x0, z0, x1, z1, y0, y1, o0, o1 ); // a bank: earth
					if ( dmax > 0.7 ) face( sP, null, null, x0, z0, x1, z1, Math.max( y0, o0 ), Math.max( y1, o1 ), Math.min( y0, o0 ) - 0.3, Math.min( y1, o1 ) - 0.3 );

				} else face( gP, null, null, x0, z0, x1, z1, y0, y1, o0, o1 ); // a low lip between ground cells or to the world's ground: earth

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
		if ( gP.length ) { const Rv = []; for ( let q = 0; q < gP.length; q += 9 ) Rv.push( gP[ q ], gP[ q + 1 ], gP[ q + 2 ], gP[ q + 6 ], gP[ q + 7 ], gP[ q + 8 ], gP[ q + 3 ], gP[ q + 4 ], gP[ q + 5 ] ); mesh( gP.concat( Rv ), null, new THREE.MeshStandardMaterial( { color: 0x5c6b3a, roughness: 1 } ), false ); }
		if ( tP.length ) mesh( tP, null, this.steps, false );
		// ---- the bastion's walls: limestone from under the foot to a parapet over the rampart, 1.7 m thick, on the faces' lines ----
		{
			const P = [], U = [], TH = 0.85, TI = 1.45, quad = ( a, b, c, d, ua, ub, uc, ud ) => { P.push( ...a, ...b, ...c, ...a, ...c, ...d ); U.push( ...ua, ...ub, ...uc, ...ua, ...uc, ...ud ); };
			const solid = ( a, b, c, d ) => sP.push( ...a, ...b, ...c, ...a, ...c, ...d );
			let run = 0;
			for ( let k = 0; k + 1 < FACES.length; k ++ ) {

				const [ ax, az ] = FACES[ k ], [ bx, bz ] = FACES[ k + 1 ], L = Math.hypot( bx - ax, bz - az ), ux = ( bx - ax ) / L, uz = ( bz - az ) / L;
				let nx = - uz, nz = ux; if ( ( D.centre[ 0 ] - ax ) * nx + ( D.centre[ 1 ] - az ) * nz < 0 ) { nx = - nx; nz = - nz; } // into the hill
				const n = Math.ceil( L / 2 ), at = t => { const x = ax + ux * L * t, z = az + uz * L * t, g = ( o ) => this.groundAt( x + nx * o, z + nz * o ) ?? this.base( x + nx * o, z + nz * o ); return [ x, z, Math.min( g( - 2.2 ), g( - 3.2 ) ) - 0.6, Math.max( g( 2.6 ), g( 3.6 ) ) + 0.55 ]; };
				for ( let q = 0; q < n; q ++ ) {

					const [ x0, z0, f0, t0 ] = at( q / n ), [ x1, z1, f1, t1 ] = at( ( q + 1 ) / n ), s0 = run + L * q / n, s1 = run + L * ( q + 1 ) / n, S = 2.6;
					const o = ( x, z, y, w ) => [ x - nx * w, y, z - nz * w ];
					quad( o( x0, z0, f0, TH ), o( x1, z1, f1, TH ), o( x1, z1, t1, TH ), o( x0, z0, t0, TH ), [ s0 / S, f0 / S ], [ s1 / S, f1 / S ], [ s1 / S, t1 / S ], [ s0 / S, t0 / S ] );
					quad( o( x1, z1, t1 - 1.4, - TI ), o( x0, z0, t0 - 1.4, - TI ), o( x0, z0, t0, - TI ), o( x1, z1, t1, - TI ), [ s1 / S, ( t1 - 1.4 ) / S ], [ s0 / S, ( t0 - 1.4 ) / S ], [ s0 / S, t0 / S ], [ s1 / S, t1 / S ] );
					quad( o( x0, z0, t0, TH ), o( x1, z1, t1, TH ), o( x1, z1, t1, - TI ), o( x0, z0, t0, - TI ), [ s0 / S, 0 ], [ s1 / S, 0 ], [ s1 / S, 0.88 ], [ s0 / S, 0.88 ] );
					solid( o( x0, z0, f0, TH ), o( x1, z1, f1, TH ), o( x1, z1, t1, TH ), o( x0, z0, t0, TH ) ); solid( o( x0, z0, t0 - 1.4, - TI ), o( x1, z1, t1 - 1.4, - TI ), o( x1, z1, t1, - TI ), o( x0, z0, t0, - TI ) );

				}
				run += L;

			}
			for ( const [ k, e ] of [ [ 0, 0 ], [ FACES.length - 2, 1 ] ] ) { const [ ax, az ] = FACES[ k ], [ bx, bz ] = FACES[ k + 1 ], L = Math.hypot( bx - ax, bz - az ), nx = - ( bz - az ) / L * TH, nz = ( bx - ax ) / L * TH, x = e ? bx : ax, z = e ? bz : az, g = ( o ) => this.groundAt( x + nx * o, z + nz * o ) ?? this.base( x + nx * o, z + nz * o ), lo = Math.min( g( 3 ), g( - 3 ) ) - 0.6, hi = Math.max( g( 3 ), g( - 3 ) ) + 0.55; quad( [ x - nx, lo, z - nz ], [ x + nx, lo, z + nz ], [ x + nx, hi, z + nz ], [ x - nx, hi, z - nz ], [ 0, lo / 2.6 ], [ 0.65, lo / 2.6 ], [ 0.65, hi / 2.6 ], [ 0, hi / 2.6 ] ); } // (the ends: closed)
			// at each open end the wall turns into the hill, as far as the ground behind it is higher than beside it (the bank past the end is lower)
			for ( const [ k, e ] of [ [ 0, 0 ], [ FACES.length - 2, 1 ] ] ) {

				// (where the high ground's edge really runs behind the north-east end: north, not square to the face)
				const A = FACES[ k + e ], B = FACES[ k + 1 - e ], L = Math.hypot( B[ 0 ] - A[ 0 ], B[ 1 ] - A[ 1 ] ), vx = ( A[ 0 ] - B[ 0 ] ) / L, vz = ( A[ 1 ] - B[ 1 ] ) / L;
				let nx = - vz, nz = vx; if ( ( D.centre[ 0 ] - A[ 0 ] ) * nx + ( D.centre[ 1 ] - A[ 1 ] ) * nz < 0 ) { nx = - nx; nz = - nz; }
				if ( e ) { nx = - 0.05; nz = - 0.9987; }
				let ox = - nz, oz = nx; if ( ox * vx + oz * vz < 0 ) { ox = - ox; oz = - oz; } // o: out past the end
				const sx = A[ 0 ] + ( e ? 0.9 : 0 ) * ox, sz = A[ 1 ] + ( e ? 0.9 : 0 ) * oz; // (outside the ragged edge of the high cells)
				const g = ( x, z ) => this.groundAt( x, z ) ?? this.base( x, z );
				const row = t => { const x = sx + nx * t, z = sz + nz * t, lo = Math.min( g( x + ox * 1.2, z + oz * 1.2 ), g( x + ox * 2.4, z + oz * 2.4 ) ), hi = Math.max( g( x - ox * 1.2, z - oz * 1.2 ), g( x - ox * 2.4, z - oz * 2.4 ) ); return [ x, z, lo - 0.6, Math.max( lo, hi ) + 0.55, hi - lo ]; };
				const rows = [ row( - TH ) ]; for ( let t = 1 - TH; t < 16; t ++ ) { const q = row( t ); rows.push( q ); if ( q[ 4 ] < 2.6 && t > 3 ) break; }
				for ( let q = 0; q < rows.length; q ++ ) if ( q < 4 ) rows[ q ][ 3 ] = Math.max( rows[ q ][ 3 ], row( 2.6 )[ 3 ] );
				for ( let q = rows.length - 2; q >= 0; q -- ) rows[ q ][ 3 ] = Math.max( rows[ q ][ 3 ], rows[ q + 1 ][ 3 ] ); // (the top only falls away from the corner)
				for ( let r = 1; r < rows.length; r ++ ) {

					const p = rows[ r - 1 ], q = rows[ r ], t = r - TH;
					const f = ( r, w, y ) => [ r[ 0 ] + ox * w, y, r[ 1 ] + oz * w ], S = 2.6, s0 = ( t - 1 ) / S, s1 = t / S;
					for ( const w of [ 0.45, - 0.45 ] ) { quad( f( p, w, p[ 2 ] ), f( q, w, q[ 2 ] ), f( q, w, q[ 3 ] ), f( p, w, p[ 3 ] ), [ s0, p[ 2 ] / S ], [ s1, q[ 2 ] / S ], [ s1, q[ 3 ] / S ], [ s0, p[ 3 ] / S ] ); solid( f( p, w, p[ 2 ] ), f( q, w, q[ 2 ] ), f( q, w, q[ 3 ] ), f( p, w, p[ 3 ] ) ); }
					quad( f( p, 0.45, p[ 3 ] ), f( q, 0.45, q[ 3 ] ), f( q, - 0.45, q[ 3 ] ), f( p, - 0.45, p[ 3 ] ), [ s0, 0 ], [ s1, 0 ], [ s1, 0.35 ], [ s0, 0.35 ] );
					if ( r === rows.length - 1 ) quad( f( q, 0.45, q[ 2 ] ), f( q, - 0.45, q[ 2 ] ), f( q, - 0.45, q[ 3 ] ), f( q, 0.45, q[ 3 ] ), [ 0, q[ 2 ] / S ], [ 0.35, q[ 2 ] / S ], [ 0.35, q[ 3 ] / S ], [ 0, q[ 3 ] / S ] );

				}

			}
			// the salient corners: a square pier closes the wedge the two walls leave
			for ( let k = 1; k + 1 < FACES.length; k ++ ) {

				const [ x, z ] = FACES[ k ], g = ( dx, dz ) => this.groundAt( x + dx, z + dz ) ?? this.base( x + dx, z + dz ); let lo = Infinity, hi = - Infinity;
				for ( let a = 0; a < 8; a ++ ) { const y = g( Math.cos( a * 0.785 ) * 4.2, Math.sin( a * 0.785 ) * 4.2 ); lo = Math.min( lo, y ); hi = Math.max( hi, y ); }
				lo -= 0.6; hi += 0.75; const r = 1.7, c = [ [ - r, - r ], [ r, - r ], [ r, r ], [ - r, r ] ].map( ( [ a, b ] ) => [ x + a, z + b ] );
				for ( let e = 0; e < 4; e ++ ) { const p = c[ e ], q = c[ ( e + 1 ) % 4 ]; quad( [ p[ 0 ], lo, p[ 1 ] ], [ q[ 0 ], lo, q[ 1 ] ], [ q[ 0 ], hi, q[ 1 ] ], [ p[ 0 ], hi, p[ 1 ] ], [ e * 1.3, lo / 2.6 ], [ e * 1.3 + 1.3, lo / 2.6 ], [ e * 1.3 + 1.3, hi / 2.6 ], [ e * 1.3, hi / 2.6 ] ); solid( [ p[ 0 ], lo, p[ 1 ] ], [ q[ 0 ], lo, q[ 1 ] ], [ q[ 0 ], hi, q[ 1 ] ], [ p[ 0 ], hi, p[ 1 ] ] ); }
				quad( [ c[ 0 ][ 0 ], hi, c[ 0 ][ 1 ] ], [ c[ 1 ][ 0 ], hi, c[ 1 ][ 1 ] ], [ c[ 2 ][ 0 ], hi, c[ 2 ][ 1 ] ], [ c[ 3 ][ 0 ], hi, c[ 3 ][ 1 ] ], [ 0, 0 ], [ 1.3, 0 ], [ 1.3, 1.3 ], [ 0, 1.3 ] );

			}
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) ); g.computeVertexNormals();
			const w = new THREE.Mesh( g, new THREE.MeshStandardMaterial( { map: limeTex(), roughness: 0.95, emissive: 0x2a271f, side: THREE.DoubleSide } ) ); w.receiveShadow = true; w.castShadow = true; this.group.add( w );
		}
		// ---- the hill's paths: ribbons 2.4 m wide along OSM's lines, on our ground ----
		{
			const P = [];
			for ( const F of D.paths ) for ( let k = 0; k + 3 < F.length; k += 2 ) {

				const ax = F[ k ], az = F[ k + 1 ], bx = F[ k + 2 ], bz = F[ k + 3 ], L = Math.hypot( bx - ax, bz - az ) || 1, n = Math.max( 1, Math.ceil( L / 1.5 ) ), wx = - ( bz - az ) / L * 1.2, wz = ( bx - ax ) / L * 1.2;
				for ( let q = 0; q < n; q ++ ) {

					const t0 = q ? q / n : - 1.2 / L, t1 = q === n - 1 ? 1 + 1.2 / L : ( q + 1 ) / n, x0 = ax + ( bx - ax ) * t0, z0 = az + ( bz - az ) * t0, x1 = ax + ( bx - ax ) * t1, z1 = az + ( bz - az ) * t1;
					const c = [ [ x0 - wx, z0 - wz ], [ x0 + wx, z0 + wz ], [ x1 + wx, z1 + wz ], [ x1 - wx, z1 - wz ] ];
					if ( ! c.every( ( [ x, z ] ) => ownAt( x, z ) && ! onFace( x, z, 1.2 ) ) ) continue;
					const v = c.map( ( [ x, z ] ) => [ x, this.groundAt( x, z ) + 0.05, z ] );
					if ( Math.max( ...v.map( p => p[ 1 ] ) ) - Math.min( ...v.map( p => p[ 1 ] ) ) > 1.6 ) continue;
					P.push( ...v[ 0 ], ...v[ 1 ], ...v[ 2 ], ...v[ 0 ], ...v[ 2 ], ...v[ 3 ] );

				}

			}
			if ( P.length ) { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.computeVertexNormals(); const pm = new THREE.Mesh( g, new THREE.MeshStandardMaterial( { color: 0xb5a98f, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 2 } ) ); pm.receiveShadow = true; this.group.add( pm ); }
		}
		// the walls a car runs into
		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( sP.length ? sP : [ 0, - 99, 0, 0, - 99, 0.01, 0.01, - 99, 0 ], 3 ) );
		this.bvh = new MeshBVH( g ); g.boundsTree = this.bvh;
		g.computeBoundingBox(); this.box = g.boundingBox;
		this.solidMesh = new THREE.Mesh( g, new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ) );

	}

}
