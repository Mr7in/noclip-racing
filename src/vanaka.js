import * as THREE from 'three';
import { stagger, revealed } from './reveal.js';
import { idleStep } from './idle.js';
import * as V from './vanaka-core.js';

// The trail up Vanaka, drawn and hooked into the world (Martin, 26 Dec 2026). The numbers
// are src/vanaka-core.js. Four meshes: the ground in the world's own ground materials, the trail's wear over it, everything that stands in the way, the water.
const NEAR = 420, SHOW = 520;
const rng = s => () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647;

export class Vanaka {

	constructor( world, scene, roads ) {

		this.world = world; this.group = new THREE.Group(); this.group.visible = false; scene.add( this.group );
		this.state = 0; this.onMask = () => {};
		const W = world, ground = W.ground.bind( W ), surface = W.surface.bind( W ), near = W.treesNear.bind( W ), clear = W.treeClear;
		this.base = ( x, z ) => ground( x, z, W.height( x, z ) + 3 );
		// how high the trail stands: its own ground, let into the map's over its outer 5 m
		this.at = ( x, z ) => { const o = V.own( x, z ); if ( ! o ) return null; const y = o.y, t = o.t; return t >= 1 ? y : t <= 0 ? this.base( x, z ) : this.base( x, z ) * ( 1 - t ) + y * t; };
		W.ground = ( x, z, yRef ) => { const y = this.at( x, z ); return y === null ? ground( x, z, yRef ) : V.over( x, z, y, true ); };
		W.fine = ( x, z, yRef ) => { const y = this.at( x, z ); return y === null ? W.ground( x, z, yRef ) : V.over( x, z, y ); }; // what the detailed wheel contact feels: every stone
		W.surface = ( x, z ) => V.surfAt( x, z ) ?? surface( x, z );
		W.pool = V.pool;
		W.treesNear = ( x, z, r, out ) => { const L = near( x, z, r, out ); if ( Math.hypot( x - V.CX, z - V.CZ ) < V.REACH + r ) for ( const s of V.SOLIDS ) if ( Math.abs( s.x - x ) < r && Math.abs( s.z - z ) < r ) L.push( s ); return L; };
		// the map's footpaths that run along the trail, its paving and its street things: not on the trail. A path that only crosses it stays
		const R = roads, near2 = ( x, z ) => Math.hypot( x - V.CX, z - V.CZ ) < V.REACH, on = ( x, z, r ) => near2( x, z ) && V.along( x, z )[ 1 ] < r, was = { goneWay: R.goneWay, bare: R.bare, clearAt: R.clearAt };
		R.goneWay = ( f, c ) => was.goneWay && was.goneWay( f, c ) || this.beside( f );
		R.bare = ( x, z ) => was.bare( x, z ) || on( x, z, 3.2 );
		R.clearAt = ( x, z ) => was.clearAt( x, z ) || on( x, z, 3.4 );
		W.treeClear = ( x, z ) => clear && clear( x, z ) || V.GONE.some( g => Math.abs( g[ 0 ] - x ) < 0.3 && Math.abs( g[ 1 ] - z ) < 0.3 );

	}

	// does a way (x, z, x, z ...) keep the trail company: 12 m of it or half its length within 3 m of the line
	beside( f ) {

		let on = 0, all = 0;
		for ( let k = 0; k + 3 < f.length; k += 2 ) { const l = Math.hypot( f[ k + 2 ] - f[ k ], f[ k + 3 ] - f[ k + 1 ] ), n = Math.max( 1, Math.ceil( l ) ); all += l; if ( Math.hypot( f[ k ] - V.CX, f[ k + 1 ] - V.CZ ) > V.REACH + l ) continue; for ( let q = 0; q < n; q ++ ) { const t = ( q + 0.5 ) / n; if ( V.along( f[ k ] + ( f[ k + 2 ] - f[ k ] ) * t, f[ k + 1 ] + ( f[ k + 3 ] - f[ k + 1 ] ) * t )[ 1 ] < 3 ) on += l / n; } }
		return on > 12 || on > all * 0.5;

	}

	pending( x, z ) { return this.state !== 2 && Math.hypot( x - V.CX, z - V.CZ ) < 260; }

	update( dt, x, z ) {

		const d = Math.hypot( x - V.CX, z - V.CZ );
		if ( this.state === 0 && d < NEAR ) { this.state = 1; this.build().catch( e => { console.warn( 'vanaka', e ); this.state = 0; } ); }
		this.group.visible = this.state === 2 && d < SHOW;
		if ( this.waves && d < SHOW ) { this.waves.offset.x = ( this.waves.offset.x + dt * 0.03 ) % 1; this.waves.offset.y = ( this.waves.offset.y + dt * 0.02 ) % 1; }
		if ( this.state === 2 && ! this.masked && revealed( this.group ) ) { this.masked = true; this.onMask( this.cells() ); }

	}

	// the 1 m squares of the world's ground that go under ours
	cells() {

		const out = [];
		// a metre inside our own edge: the two lie over each other there, so no seam shows the sky
		const q = ( i, j ) => i >= 0 && j >= 0 && i < V.NX - 1 && j < V.NZ - 1 && this.cell( i, j );
		for ( let j = 0; j < V.NZ - 1; j ++ ) for ( let i = 0; i < V.NX - 1; i ++ ) if ( q( i, j ) && q( i - 1, j ) && q( i + 1, j ) && q( i, j - 1 ) && q( i, j + 1 ) && q( i - 1, j - 1 ) && q( i + 1, j + 1 ) && q( i - 1, j + 1 ) && q( i + 1, j - 1 ) ) out.push( [ V.X0 + i + 0.5, V.Z0 + j + 0.5 ] );
		return out;

	}

	async build() {

		const W = this.world, m = W.manifest;
		for ( let t = 0; t < 240 && ! ( W.roads && V.GATES.every( g => W.roads.rasterAt( g[ 0 ], g[ 1 ] ) ) ); t ++ ) await new Promise( r => setTimeout( r, 250 ) );
		// generators: each part is its own idle step (the place constitution, article 2)
		for ( const k of [ 'ground', 'wear', 'things', 'water' ] ) { const g = this[ k ]( m ); while ( ! ( await idleStep( 'vanaka', () => g.next() ) ).done ); }
		stagger( this.group ); this.state = 2;

	}

	add( P, mat, C, cast ) {

		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); if ( C ) g.setAttribute( 'color', new THREE.Float32BufferAttribute( C, C.length / ( P.length / 3 ) ) );
		g.computeVertexNormals(); const o = new THREE.Mesh( g, mat ); o.receiveShadow = true; o.castShadow = !! cast; this.group.add( o ); return o;

	}

	// a node's height as drawn: at the outer edge exactly the world's drawn ground (its 5 m mesh), inside our own
	node( i, j ) {

		const k = j * V.NX + i, c = this.nodes || ( this.nodes = new Float32Array( V.NX * V.NZ ).fill( NaN ) ); if ( c[ k ] === c[ k ] ) return c[ k ];
		const W = this.world, m = W.manifest, x = V.X0 + i, z = V.Z0 + j, t = V.B[ k ] / 250; let y = V.H[ k ] / 100;
		if ( t < 1 ) {

			const ox = ( ( m.gridE - 542000 ) % 5 + 5 ) % 5, oz = ( ( 6589000 - m.gridN ) % 5 + 5 ) % 5, fx = ( x - ox ) / 5, fz = ( z - oz ) / 5, a = Math.floor( fx ), b = Math.floor( fz ), u = fx - a, v = fz - b, g = ( p, q ) => W.visGround( p * 5 + ox, q * 5 + oz );
			y = ( ( g( a, b ) * ( 1 - u ) + g( a + 1, b ) * u ) * ( 1 - v ) + ( g( a, b + 1 ) * ( 1 - u ) + g( a + 1, b + 1 ) * u ) * v ) * ( 1 - t ) + y * t;

		}
		return c[ k ] = y;

	}
	cell( i, j ) { const k = j * V.NX + i, N = V.NONE; return V.H[ k ] !== N && V.H[ k + 1 ] !== N && V.H[ k + V.NX ] !== N && V.H[ k + V.NX + 1 ] !== N; }

	* ground( m ) {

		const tops = new Map();
		for ( let j = 0; j < V.NZ - 1; j ++ ) { if ( j % 24 === 23 ) yield; for ( let i = 0; i < V.NX - 1; i ++ ) if ( this.cell( i, j ) ) {

			const x = V.X0 + i, z = V.Z0 + j, key = Math.floor( ( x + 0.5 + 542000 - m.gridE ) / m.chunk ) + '_' + Math.floor( ( 6589000 - z - 0.5 - m.gridN ) / m.chunk ), a = this.node( i, j ), b = this.node( i + 1, j ), c = this.node( i + 1, j + 1 ), d = this.node( i, j + 1 );
			let T = tops.get( key ); if ( ! T ) tops.set( key, T = [] ); T.push( x, a, z, x, d, z + 1, x + 1, c, z + 1, x, a, z, x + 1, c, z + 1, x + 1, b, z );

		} }
		for ( const [ key, T ] of tops ) { yield; this.add( T, this.world.groundMat( key ) ); }

	}

	// the trail's wear: two wheel tracks in needles, sand and mud, fading out to the sides
	* wear() {

		const P = [], C = [], U = [], L = V.LINE, OFF = [ - 2.6, - 1.7, - 1.15, - 0.75, - 0.35, 0, 0.35, 0.75, 1.15, 1.7, 2.6 ], AL = [ 0, 0.35, 0.8, 1, 0.75, 0.6, 0.75, 1, 0.8, 0.35, 0 ], r = rng( 7 ), W = this.world;
		const ink = { 8: [ 0.56, 0.45, 0.29 ], 9: [ 0.085, 0.06, 0.038 ], 13: [ 0.2, 0.135, 0.078 ], 3: [ 0.3, 0.27, 0.22 ] };
		const drawn = ( x, z ) => { const i = Math.floor( x - V.X0 ), j = Math.floor( z - V.Z0 ); if ( ! this.cell( i, j ) ) return this.world.visGround( x, z ); const a = x - V.X0 - i, b = z - V.Z0 - j, h0 = this.node( i, j ), h1 = this.node( i + 1, j ), h2 = this.node( i, j + 1 ), h3 = this.node( i + 1, j + 1 ); return a > b ? h0 + ( h1 - h0 ) * a + ( h3 - h1 ) * b : h0 + ( h3 - h2 ) * a + ( h2 - h0 ) * b; };
		const row = k => { const a = L[ Math.max( 0, k - 1 ) ], b = L[ Math.min( L.length - 1, k + 1 ) ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), nx = ( b[ 1 ] - a[ 1 ] ) / l, nz = - ( b[ 0 ] - a[ 0 ] ) / l, end = Math.min( 1, k / 4, ( L.length - 1 - k ) / 4 );
			return OFF.map( ( o, q ) => { const x = L[ k ][ 0 ] + nx * o, z = L[ k ][ 1 ] + nz * o, s = V.surfAt( L[ k ][ 0 ], L[ k ][ 1 ] ), c = ink[ s ] || ink[ s === 10 || s === 11 ? 13 : 13 ], g = 0.86 + 0.28 * r(); return [ x, drawn( x, z ) + 0.02, z, c[ 0 ] * g, c[ 1 ] * g, c[ 2 ] * g, AL[ q ] * end * ( s === 8 ? 0.5 : 0.92 ), o, k ]; } ); };
		let was = row( 0 );
		for ( let k = 1; k < L.length; k ++ ) { if ( k % 40 === 39 ) yield; const now = row( k ); for ( let q = 0; q + 1 < OFF.length; q ++ ) for ( const p of [ was[ q ], was[ q + 1 ], now[ q + 1 ], was[ q ], now[ q + 1 ], now[ q ] ] ) { P.push( p[ 0 ], p[ 1 ], p[ 2 ] ); C.push( p[ 3 ], p[ 4 ], p[ 5 ], p[ 6 ] ); U.push( p[ 7 ] / 2, p[ 8 ] / 2 ); } was = now; }
		yield;
		// a grain over it: needles, sand, crumbs (made here: 64 KB)
		const n = 128, px = new Uint8Array( n * n * 4 ); for ( let k = 0; k < n * n; k ++ ) { const v = 165 + 90 * r() * ( r() > 0.25 ? 1 : 0.2 ); px[ k * 4 ] = v; px[ k * 4 + 1 ] = v; px[ k * 4 + 2 ] = v; px[ k * 4 + 3 ] = 255; }
		const T = new THREE.DataTexture( px, n, n ); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = 4; T.needsUpdate = true; yield;
		const o = this.add( P, new THREE.MeshStandardMaterial( { vertexColors: true, map: T, transparent: true, depthWrite: false, roughness: 1, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 2 } ), C );
		o.geometry.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) );

	}

	// rocks, stumps, logs, roots and the gates' posts: one mesh, each exactly as big as what the wheels feel
	* things() {

		const P = [], C = [], r = rng( 11 ), at = ( x, z ) => this.at( x, z ) ?? this.base( x, z );
		const tri = ( a, b, c, k ) => { P.push( ...a, ...b, ...c ); for ( const q of [ a, b, c ] ) { const g = 0.9 + 0.2 * r(); C.push( k[ 0 ] * g, k[ 1 ] * g, k[ 2 ] * g ); } };
		const quad = ( a, b, c, d, k ) => { tri( a, b, c, k ); tri( a, c, d, k ); };
		const ico = new THREE.IcosahedronGeometry( 1, 2 ).attributes.position;
		let nr = 0;
		for ( const [ x, z, a, b, h, yaw ] of V.ROCKS ) {

			if ( ++ nr % 6 === 0 ) yield;

			const y = at( x, z ), c = Math.cos( yaw ), s = Math.sin( yaw ), k = 0.2 + 0.09 * r(), col = [ k * 1.04, k, k * 0.92 ], f1 = r() * 6, f2 = r() * 6;
			const v = q => { let X = ico.getX( q ), Y = ico.getY( q ), Z = ico.getZ( q ); const e = 1 + 0.05 * Math.sin( X * 5 + f1 ) * Math.cos( Z * 4 + f2 ) + 0.035 * Math.sin( Y * 9 + f2 ); X *= a * e; Z *= b * e; return [ x + X * c - Z * s, y + Y * h * e - ( Y < 0 ? 0.1 : 0 ), z + X * s + Z * c ]; };
			for ( let q = 0; q < ico.count; q += 3 ) { const A = v( q ), Bq = v( q + 1 ), Cq = v( q + 2 ); if ( Math.max( A[ 1 ], Bq[ 1 ], Cq[ 1 ] ) > y - 0.12 ) tri( A, Bq, Cq, ( A[ 1 ] + Bq[ 1 ] + Cq[ 1 ] ) / 3 > y + h * 0.72 && r() > 0.45 ? [ 0.09, 0.115, 0.04 ] : col ); } // (moss on some of the tops)

		}
		yield;
		const BARK = [ 0.125, 0.082, 0.052 ], CUT = [ 0.52, 0.38, 0.21 ], ring = ( x, y, z, R, n, f = 0 ) => Array.from( { length: n }, ( _, q ) => { const a = q / n * 2 * Math.PI, e = R * ( 1 + f * Math.sin( q * 2.4 ) ); return [ x + Math.cos( a ) * e, y, z + Math.sin( a ) * e ]; } );
		for ( const [ x, z, R, h ] of V.STUMPS ) {

			const y = at( x, z ), n = 14, rows = [ ring( x, y - 0.15, z, R * 1.5, n, 0.12 ), ring( x, y + h * 0.28, z, R * 1.08, n, 0.05 ), ring( x, y + h, z, R, n, 0.02 ) ];
			for ( let q = 0; q < n; q ++ ) { const w = ( q + 1 ) % n; for ( let e = 0; e < 2; e ++ ) quad( rows[ e ][ q ], rows[ e + 1 ][ q ], rows[ e + 1 ][ w ], rows[ e ][ w ], BARK ); const m = [ x + R * 0.1, y + h + 0.01, z ]; tri( rows[ 2 ][ w ], rows[ 2 ][ q ], m, q % 3 ? CUT : [ 0.42, 0.3, 0.16 ] ); }

		}
		const bar = ( pts, R, n, k, ends ) => { // a tube along points
			const rows = pts.map( ( p, i ) => { const a = pts[ Math.max( 0, i - 1 ) ], b = pts[ Math.min( pts.length - 1, i + 1 ) ], d = new THREE.Vector3( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ).normalize(), s = new THREE.Vector3( d.z, 0, - d.x ).normalize(), u = new THREE.Vector3().crossVectors( d, s ); return Array.from( { length: n }, ( _, q ) => { const t = q / n * 2 * Math.PI, c = Math.cos( t ) * R, e = Math.sin( t ) * R; return [ p[ 0 ] + s.x * c + u.x * e, p[ 1 ] + s.y * c + u.y * e, p[ 2 ] + s.z * c + u.z * e ]; } ); } );
			for ( let i = 0; i + 1 < rows.length; i ++ ) for ( let q = 0; q < n; q ++ ) { const w = ( q + 1 ) % n; quad( rows[ i ][ q ], rows[ i ][ w ], rows[ i + 1 ][ w ], rows[ i + 1 ][ q ], k ); }
			if ( ends ) for ( const [ R0, p, sg ] of [ [ rows[ 0 ], pts[ 0 ], 1 ], [ rows.at( - 1 ), pts.at( - 1 ), - 1 ] ] ) for ( let q = 0; q < n; q ++ ) { const w = ( q + 1 ) % n; sg > 0 ? tri( R0[ w ], R0[ q ], p, CUT ) : tri( R0[ q ], R0[ w ], p, CUT ); }
		};
		yield;
		for ( const [ ax, az, bx, bz, R ] of V.LOGS ) { const ya = V.own( ax, az )?.y ?? at( ax, az ), yb = V.own( bx, bz )?.y ?? at( bx, bz ); bar( [ 0, 0.25, 0.5, 0.75, 1 ].map( t => { const x = ax + ( bx - ax ) * t, z = az + ( bz - az ) * t; return [ x, Math.max( at( x, z ) - R, ya + ( yb - ya ) * t ) + R * 0.85, z ]; } ), R, 12, BARK, true ); }
		for ( const [ ax, az, bx, bz, R ] of V.ROOTS ) { if ( ++ nr % 10 === 0 ) yield; const n = Math.max( 2, Math.ceil( Math.hypot( bx - ax, bz - az ) / 0.45 ) ); bar( Array.from( { length: n + 1 }, ( _, q ) => { const t = q / n, x = ax + ( bx - ax ) * t, z = az + ( bz - az ) * t; return [ x, at( x, z ) + R * 0.55, z ]; } ), R, 7, [ 0.17, 0.115, 0.075 ] ); }
		yield;
		// the gates: two posts with a red and white head either side of the way
		for ( const [ x, z, tx, tz ] of V.GATES ) for ( const sg of [ - 1, 1 ] ) {

			const px = x + tz * 2.9 * sg, pz = z - tx * 2.9 * sg, y = at( px, pz );
			for ( const [ y0, y1, k ] of [ [ - 0.3, 0.7, [ 0.3, 0.2, 0.11 ] ], [ 0.7, 0.86, [ 0.62, 0.05, 0.04 ] ], [ 0.86, 1.02, [ 0.85, 0.85, 0.82 ] ], [ 1.02, 1.18, [ 0.62, 0.05, 0.04 ] ] ] ) bar( [ [ px, y + y0, pz + 0.0001 ], [ px + 0.0001, y + y1, pz ] ], 0.055, 8, k );

		}
		yield;
		this.add( P, new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true } ), C, true );

	}

	* water() {

		const P = [], lv = V.POOL.lv, [ cx, cz ] = V.POOL_AT;
		for ( let x = Math.floor( cx - 14 ); x < cx + 14; x ++ ) for ( let z = Math.floor( cz - 14 ); z < cz + 14; z ++ ) { let wet = false; for ( const [ a, b ] of [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ], [ 0.5, 0.5 ] ] ) if ( V.pool( x + a, z + b ) !== null ) wet = true; if ( wet ) P.push( x, lv, z, x, lv, z + 1, x + 1, lv, z + 1, x, lv, z, x + 1, lv, z + 1, x + 1, lv, z ); }
		yield; const waves = this.ripple(); yield;
		this.pond = this.add( P, new THREE.MeshStandardMaterial( { color: 0x68685a, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.84, envMapIntensity: 1.8, normalMap: waves, normalScale: new THREE.Vector2( 0.12, 0.12 ) } ) ); this.pond.renderOrder = 2;
		this.pond.geometry.setAttribute( 'uv', new THREE.Float32BufferAttribute( P.flatMap( ( v, k ) => k % 3 === 0 ? [ v / 6.5, P[ k + 2 ] / 6.5 ] : [] ), 2 ) );

	}

	// small waves as a normal map that repeats (made here: 64 x 64)
	ripple() {

		const n = 64, px = new Uint8Array( n * n * 4 ), T2 = 2 * Math.PI / n, W = [ [ 1, 2, 0.3 ], [ 4, - 1, 1.9 ], [ - 3, 5, 4 ], [ 7, 3, 2.2 ], [ - 5, 8, 0.7 ], [ 9, - 6, 3.1 ] ];
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) { let a = 0, b = 0; for ( const [ u, v, f ] of W ) { const c = Math.cos( ( u * i + v * j ) * T2 + f ) / 3; a += u * c; b += v * c; } const l = Math.hypot( a / 3, b / 3, 1 ), k = ( j * n + i ) * 4; px[ k ] = 128 + 127 * a / 3 / l; px[ k + 1 ] = 128 + 127 * b / 3 / l; px[ k + 2 ] = 128 + 127 / l; px[ k + 3 ] = 255; }
		const T = this.waves = new THREE.DataTexture( px, n, n ); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.needsUpdate = true; return T;

	}

}
