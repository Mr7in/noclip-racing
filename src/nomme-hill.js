import * as THREE from 'three';
import { SHEETS, T, TU, at, inBox, floorAt, ROOF } from './nomme-hill-rules.js';
import { staggerAdds, revealed } from './reveal.js';
import { idleStep } from './idle.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SiteGround } from './site-ground.js';

// Nõmme mägi: what lies beside Ehitajate tee on the hill (Martin, 26 Dec 2026: "kõik korda teha, täpselt nii, nagu ta on päriselus; praegu on seal auke, mis
// viskab auto teelt välja metsa"). The road's own height and lean are way-levels.json and road-bank.js; here the footways on both sides and the slope, 22 m out,
// lie on the 1 m bare ground in the road's own frame (scripts/nomme/hill.py). The pits beside the pedestrian tunnel went down to the sea: its mouths are closed round.
const NEAR = 700, SHOW = 1000, CX = - 3330, CZ = 5200;

export class NommeHill {

	constructor( world, scene ) {

		this.world = world; this.state = 0; this.onMask = null;
		this.group = staggerAdds( new THREE.Group() ); this.group.visible = false; scene.add( this.group ); this.hook();

	}

	// the sheet's height at what at() found
	level( q ) {

		const { S, k, t, o } = q, O = S.o; let j = 0; while ( j + 2 < O.length && O[ j + 1 ] < o ) j ++;
		const e = ( o - O[ j ] ) / ( O[ j + 1 ] - O[ j ] ), A = S.h[ k ], B = S.h[ k + 1 ];
		return ( A[ j ] * ( 1 - e ) + A[ j + 1 ] * e ) * ( 1 - t ) + ( B[ j ] * ( 1 - e ) + B[ j + 1 ] * e ) * t;

	}

	hook() {

		const W = this.world, ground = W.ground.bind( W ), surface = W.surface.bind( W );
		W.ground = ( x, z, yRef ) => {

			const q = this.state === 2 ? at( x, z ) : null; if ( ! q ) return ground( x, z, yRef );
			const y = this.level( q );
			if ( inBox( x, z ) ) { const top = floorAt( x, z ) + ROOF; if ( yRef !== undefined && yRef < top - 0.5 ) return ground( x, z, yRef ); return Math.max( top, y ); } // in the tunnel, or on its roof
			return y;

		};
		W.surface = ( x, z ) => { const q = this.state === 2 ? at( x, z ) : null; if ( ! q ) return surface( x, z ); return q.o < q.S.o[ q.S.walk ] ? q.S.side < 0 ? 1 : 2 : inBox( x, z, 3 ) ? surface( x, z ) : 0; };

	}

	soil( key ) { const C = this.soils || ( this.soils = new Map() ); let m = C.get( key ); if ( ! m ) C.set( key, m = Object.assign( this.world.groundMat( key ), { side: THREE.DoubleSide } ) ); return m; }

	// one mesh for each material: the six sheets were 27 draws a frame, on the phone tier too
	join2( from ) {

		const by = new Map(); for ( const m of from.children ) { const k = m.material.uuid + Object.keys( m.geometry.attributes ).sort(); by.has( k ) ? by.get( k ).push( m ) : by.set( k, [ m ] ); }
		for ( const L of by.values() ) { const o = L.length > 1 ? new THREE.Mesh( mergeGeometries( L.map( m => m.geometry ) ), L[ 0 ].material ) : L[ 0 ]; o.receiveShadow = true; o.userData.sh = 1; this.group.add( o ); }

	}

	// the loading screen waits: the map's own ground is left out here, so a half-built hill shows the sky through it
	pending( x, z ) { return ! this.done && Math.hypot( x - CX, z - CZ ) < 420; }

	update( x, z ) {

		const d = Math.hypot( x - CX, z - CZ ); this.group.visible = d < SHOW && this.state > 0;
		if ( d < NEAR && ! this.state ) { this.state = 1; this.build(); }

	}

	async build() {

		const W = this.world, R = W.roads, need = SHEETS.flatMap( S => [ 0, S.f.length - 1 ].map( k => S.f[ k ] ) );
		while ( ! need.every( f => R.rasterAt( f[ 0 ], f[ 1 ] ) && W.gclass.has( SiteGround.key( W, f[ 0 ], f[ 1 ] ) ) ) ) await new Promise( r => setTimeout( r, 250 ) );
		await idleStep( 'nomme-hill', () => this.join() );
		this.state = 2;
		this.parts = new THREE.Group();
		for ( const S of SHEETS ) await idleStep( 'nomme-hill', () => this.sheet( S ) );
		await idleStep( 'nomme-hill', () => this.steps() ); await idleStep( 'nomme-hill', () => this.paths() ); await idleStep( 'nomme-hill', () => this.join2( this.parts ) ); await idleStep( 'nomme-hill', () => this.railings() );
		this.group.visible = true;
		this.done = true;
		while ( ! revealed( this.group ) ) await new Promise( r => setTimeout( r, 120 ) ); // (place constitution, article 8: the world's ground goes last)
		const cells = []; for ( const S of SHEETS ) for ( let k = 0; k + 1 < S.f.length; k ++ ) { const f = S.f[ k ]; for ( let i = - 23; i <= 23; i ++ ) for ( let j = - 23; j <= 23; j ++ ) cells.push( Math.floor( f[ 0 ] + i ) * 65536 + Math.floor( f[ 1 ] + j ) ); }
		const out = []; for ( const c of new Set( cells ) ) { const x = Math.floor( c / 65536 ), z = c - x * 65536; const X = x + 0.5, Z = z + 0.5; if ( [ [ 0, 0 ], [ - 1, 0 ], [ 1, 0 ], [ 0, - 1 ], [ 0, 1 ] ].every( ( [ a, b ] ) => { const q = at( X + a * 2.4, Z + b * 2.4 ); return q && q.o > 6.8 && q.o < q.S.o[ q.S.o.length - 1 ] - 0.6; } ) ) out.push( [ X, Z ] ); }
		if ( this.onMask ) this.onMask( out );

	}

	// the outer rim and the two ends ease into the world's own ground
	join() {

		const W = this.world, vis = ( x, z ) => W.visGround( x, z ) + 0.03;
		for ( const S of SHEETS ) S.f.forEach( ( f, k ) => {

			const s = S.s0 + ( S.s1 - S.s0 ) * k / ( S.f.length - 1 ), end = Math.max( 0, 1 - Math.min( s - 246, 560 - s ) / 9 ), n = S.o.length;
			for ( let j = 0; j < n; j ++ ) {

				const o = S.o[ j ] * S.side, x = f[ 0 ] + f[ 3 ] * o, z = f[ 1 ] - f[ 2 ] * o, w = Math.max( j > S.walk ? end : end * 0.999, j === n - 1 ? 1 : j === n - 2 ? 0.4 : 0 );
				if ( w > 0 && ! inBox( x, z, 2 ) ) { const y = j <= S.walk ? W.ground( x, z, S.h[ k ][ j ] + 1 ) : vis( x, z ); S.h[ k ][ j ] += ( y - S.h[ k ][ j ] ) * w; }

			}

		} );

	}

	sheet( S ) {

		const W = this.world, R = W.roads, n = S.f.length, m = S.o.length, by = new Map(), P = [], v = new THREE.Vector3();
		for ( let k = 0; k < n; k ++ ) for ( let j = 0; j < m; j ++ ) { const f = S.f[ k ], o = S.o[ j ] * S.side; P.push( [ f[ 0 ] + f[ 3 ] * o, S.h[ k ][ j ], f[ 1 ] - f[ 2 ] * o ] ); }
		const nor = i => { const k = i / m | 0, j = i % m, a = P[ Math.max( 0, k - 1 ) * m + j ], b = P[ Math.min( n - 1, k + 1 ) * m + j ], c = P[ k * m + Math.max( 0, j - 1 ) ], d = P[ k * m + Math.min( m - 1, j + 1 ) ]; v.set( ( b[ 1 ] - a[ 1 ] ) * ( d[ 2 ] - c[ 2 ] ) - ( b[ 2 ] - a[ 2 ] ) * ( d[ 1 ] - c[ 1 ] ), ( b[ 2 ] - a[ 2 ] ) * ( d[ 0 ] - c[ 0 ] ) - ( b[ 0 ] - a[ 0 ] ) * ( d[ 2 ] - c[ 2 ] ), ( b[ 0 ] - a[ 0 ] ) * ( d[ 1 ] - c[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( d[ 0 ] - c[ 0 ] ) ).normalize(); if ( v.y < 0 ) v.negate(); return v; };
		const bin = ( key, mat, rep ) => { let B = by.get( key ); if ( ! B ) by.set( key, B = { p: [], n: [], u: [], mat, rep } ); return B; };
		const put = ( B, i ) => { const q = P[ i ]; B.p.push( ...q ); nor( i ); B.n.push( v.x, v.y, v.z ); B.u.push( q[ 0 ] / B.rep, q[ 2 ] / B.rep ); };
		for ( let k = 0; k + 1 < n; k ++ ) for ( let j = 0; j + 1 < m; j ++ ) {

			const a = k * m + j, b = a + 1, c = a + m, d = c + 1, X = ( P[ a ][ 0 ] + P[ d ][ 0 ] ) / 2, Z = ( P[ a ][ 2 ] + P[ d ][ 2 ] ) / 2;
			if ( inBox( X, Z ) && Math.min( P[ a ][ 1 ], P[ b ][ 1 ], P[ c ][ 1 ], P[ d ][ 1 ] ) < floorAt( X, Z ) + ROOF - 0.1 ) continue; // the mouth: open
			const walk = j < S.walk, kerb = j === 0, B = kerb ? bin( 'k', this.kerb || ( this.kerb = new THREE.MeshLambertMaterial( { color: 0xb9b7b0 } ) ), 1 ) : walk ? S.side < 0 ? bin( 'w', R.mats.asphalt, 4 ) : bin( 'p', R.mats.paving, 2.4 ) : bin( SiteGround.key( W, X, Z ), null, 1 );
			for ( const i of S.side > 0 ? [ a, c, d, a, d, b ] : [ a, d, c, a, b, d ] ) put( B, i );

		}
		// the kerb's face down to the asphalt, and a skirt under the outer rim
		const K = by.get( 'k' ), wall = ( i, h, B ) => { const a = P[ i ], b = P[ i + m ], F = [ [ a[ 0 ], a[ 1 ], a[ 2 ] ], [ b[ 0 ], b[ 1 ], b[ 2 ] ], [ b[ 0 ], b[ 1 ] - h, b[ 2 ] ], [ a[ 0 ], a[ 1 ] - h, a[ 2 ] ] ]; const f = S.f[ i / m | 0 ]; for ( const q of [ 0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0 ] ) { B.p.push( ...F[ q ] ); B.n.push( 0, 1, 0 ); B.u.push( 0, 0 ); } };
		for ( let k = 0; k + 1 < n; k ++ ) wall( k * m, 0.3, K );
		// an apron of earth under the outer rim and both ends (from the slope on), a metre out and half a metre down: no crack to the sky where the map's ground begins
		const flap = ( i, j, dx, dz ) => { const a = P[ i ], b = P[ j ], B = bin( SiteGround.key( W, a[ 0 ], a[ 2 ] ), null, 1 ), F = [ a, b, [ b[ 0 ] + dx, b[ 1 ] - 0.6, b[ 2 ] + dz ], [ a[ 0 ] + dx, a[ 1 ] - 0.6, a[ 2 ] + dz ] ]; const up = ( b[ 2 ] - a[ 2 ] ) * dx - ( b[ 0 ] - a[ 0 ] ) * dz > 0; /* seen from above, or it is lit from below: black */ for ( const q of up ? [ 0, 1, 2, 0, 2, 3 ] : [ 0, 2, 1, 0, 3, 2 ] ) { B.p.push( ...F[ q ] ); B.n.push( 0, 1, 0 ); B.u.push( 0, 0 ); } };
		for ( let k = 0; k + 1 < n; k ++ ) { const f = S.f[ k ]; flap( k * m + m - 1, k * m + 2 * m - 1, f[ 3 ] * S.side, - f[ 2 ] * S.side ); }
		for ( const [ k, d ] of [ [ 0, - 1 ], [ n - 1, 1 ] ] ) for ( let j = S.walk; j + 1 < m; j ++ ) flap( k * m + j, k * m + j + 1, S.f[ k ][ 2 ] * d, S.f[ k ][ 3 ] * d );
		for ( const [ key, B ] of by ) {

			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( B.p, 3 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( B.n, 3 ) );
			if ( B.mat ) g.setAttribute( 'uv', new THREE.Float32BufferAttribute( B.u, 2 ) );
			const M = new THREE.Mesh( g, B.mat || this.soil( key ) ); M.receiveShadow = true; M.userData.sh = 1; this.parts.add( M );

		}

	}

	// the stairs from the footway down to the tunnel (OSM 761332587, 36 steps in two flights): treads as one ramp for the car, drawn as steps
	steps() {

		const L = [ [ - 3366.4, 5204.6 ], [ - 3362.8, 5221.1 ], [ - 3374.9, 5224.2 ] ], p = [], q = [], w = 1.0;
		const quad = ( a, b, c, d ) => { for ( const v of [ a, b, c, a, c, d ] ) p.push( ...v ); };
		for ( let i = 0; i < 2; i ++ ) {

			const a = L[ i ], b = L[ i + 1 ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), ux = ( b[ 0 ] - a[ 0 ] ) / l, uz = ( b[ 1 ] - a[ 1 ] ) / l, n = Math.round( l / 0.85 ), Y = s => { const x = a[ 0 ] + ux * s, z = a[ 1 ] + uz * s; return this.world.ground( x, z, 60 ); };
			for ( let k = 0; k < n; k ++ ) { const s0 = l * k / n, s1 = l * ( k + 1 ) / n, y = Math.max( Y( s0 ), Y( s1 ) ) + 0.05, C = ( s, o, h ) => [ a[ 0 ] + ux * s - uz * o, h, a[ 1 ] + uz * s + ux * o ]; quad( C( s0, w, y ), C( s0, - w, y ), C( s1, - w, y ), C( s1, w, y ) ); quad( C( s1, w, y ), C( s1, - w, y ), C( s1, - w, y - 0.7 ), C( s1, w, y - 0.7 ) ); }

		}
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); g.computeVertexNormals();
		const M = new THREE.Mesh( g, new THREE.MeshLambertMaterial( { color: 0xaeaba2, side: THREE.DoubleSide } ) ); M.receiveShadow = true; M.userData.sh = 1; this.parts.add( M );

	}

	// the ways to the tunnel over our ground (OSM 715768172, 972271720), and the box's outer sides where it stands out of the slope
	paths() {

		const W = this.world, p = [], u = [], c = [], w = 1.6;
		for ( const L of [ [ [ - 3370.6, 5210.6 ], [ - 3371.9, 5213.2 ], [ - 3380.1, 5225.3 ], [ - 3382.5, 5228.4 ], [ - 3390, 5240 ] ], [ [ - 3352.4, 5182.2 ], [ - 3347.1, 5174.7 ], [ - 3345.4, 5172 ], [ - 3340.1, 5167.2 ], [ - 3333, 5161.5 ] ] ] ) {

			const S = []; for ( let i = 0; i + 1 < L.length; i ++ ) { const n = Math.ceil( Math.hypot( L[ i + 1 ][ 0 ] - L[ i ][ 0 ], L[ i + 1 ][ 1 ] - L[ i ][ 1 ] ) ); for ( let k = 0; k < n; k ++ ) S.push( [ 0, 1 ].map( q => L[ i ][ q ] + ( L[ i + 1 ][ q ] - L[ i ][ q ] ) * k / n ) ); }
			const R = S.map( ( q, i ) => { const a = S[ Math.max( 0, i - 2 ) ], b = S[ Math.min( S.length - 1, i + 2 ) ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), nx = ( b[ 1 ] - a[ 1 ] ) / l, nz = - ( b[ 0 ] - a[ 0 ] ) / l; return [ - 1, 0, 1 ].map( o => { const x = q[ 0 ] + nx * o * w, z = q[ 1 ] + nz * o * w; return [ x, W.ground( x, z, floorAt( x, z ) + 1.5 ) + 0.05, z, !! at( x, z ) ]; } ); } );
			for ( let i = 0; i + 1 < R.length; i ++ ) for ( let k = 0; k < 2; k ++ ) { const A = R[ i ][ k ], B = R[ i ][ k + 1 ], C = R[ i + 1 ][ k ], D = R[ i + 1 ][ k + 1 ]; if ( ! A[ 3 ] && ! D[ 3 ] ) continue; for ( const q of [ A, C, D, A, D, B ] ) { p.push( q[ 0 ], q[ 1 ], q[ 2 ] ); u.push( q[ 0 ] / 4, q[ 2 ] / 4 ); } }

		}
		const add = ( P, U, m ) => { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); if ( U ) { g.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( P.map( ( _, k ) => k % 3 === 1 ? 1 : 0 ), 3 ) ); } else g.computeVertexNormals(); const M = new THREE.Mesh( g, m ); M.receiveShadow = true; M.userData.sh = 1; this.parts.add( M ); };
		add( p, u, W.roads.mats.asphalt );
		for ( const s of [ - 1, 1 ] ) for ( let k = 0; k + 3 < T.length; k += 3 ) { const o = 2.56 * s, A = [ T[ k ] - TU[ 1 ] * o, T[ k + 1 ] + TU[ 0 ] * o ], B = [ T[ k + 3 ] - TU[ 1 ] * o, T[ k + 4 ] + TU[ 0 ] * o ], a = [ A[ 0 ], T[ k + 2 ] - 0.6, A[ 1 ] ], b = [ B[ 0 ], T[ k + 5 ] - 0.6, B[ 1 ] ], d = [ A[ 0 ], T[ k + 2 ] + ROOF - 0.02, A[ 1 ] ], e = [ B[ 0 ], T[ k + 5 ] + ROOF - 0.02, B[ 1 ] ]; for ( const q of [ a, b, e, a, e, d ] ) c.push( ...q ); }
		// earth against the box's sides, from the slab's edge out to the slope
		const e = []; for ( const s of [ - 1, 1 ] ) { let A = null; for ( let q = 0; q <= 38; q ++ ) { const x = T[ 0 ] + TU[ 0 ] * q * 0.92, z = T[ 1 ] + TU[ 1 ] * q * 0.92, P = [ 2.56, 3.8 ].map( o => { const X = x - TU[ 1 ] * o * s, Z = z + TU[ 0 ] * o * s, h = at( X, Z ), y = h ? this.level( h ) : null; return y === null ? null : [ X, o < 3 ? Math.min( floorAt( X, Z ) + ROOF - 0.04, y + 0.5 ) : y - 0.06, Z ]; } ); if ( A && A[ 0 ] && A[ 1 ] && P[ 0 ] && P[ 1 ] ) for ( const v of s > 0 ? [ A[ 0 ], P[ 1 ], P[ 0 ], A[ 0 ], A[ 1 ], P[ 1 ] ] : [ A[ 0 ], P[ 0 ], P[ 1 ], A[ 0 ], P[ 1 ], A[ 1 ] ] ) e.push( ...v ); A = P; } }
		if ( e.length ) add( e, null, this.soil( SiteGround.key( W, T[ 0 ], T[ 1 ] ) ) );
		add( c, null, new THREE.MeshLambertMaterial( { color: 0xaaa89f, side: THREE.DoubleSide } ) );

	}

	// the pipe railings on both kerbs, from the first bend to the car park, and on the outer edge of the footway over the tunnel (2023 orthophoto). They hold a car
	// as every crash barrier does (src/guardrail.js), so one that slides wide stays on the road
	railings() {

		if ( ! this.rails ) return;
		const run = ( side, o, a, b ) => { const l = []; for ( const S of SHEETS ) if ( S.side === side ) S.f.forEach( ( f, k ) => { const s = S.s0 + ( S.s1 - S.s0 ) * k / ( S.f.length - 1 ); if ( s >= a && s <= b && ( l.length < 2 || Math.hypot( f[ 0 ] + f[ 3 ] * o * side - l[ l.length - 2 ], f[ 1 ] - f[ 2 ] * o * side - l[ l.length - 1 ] ) > 0.5 ) ) l.push( f[ 0 ] + f[ 3 ] * o * side, f[ 1 ] - f[ 2 ] * o * side ); } ); return l; };
		const M = this.rails( [ run( - 1, 5.82, 250, 556 ), run( 1, 5.82, 250, 548 ), run( - 1, 9.1, 305, 339 ), run( - 1, 9.1, 345, 410 ) ], ( x, z ) => this.world.ground( x, z, 90 ) );
		if ( M ) this.group.add( M );

	}

}
