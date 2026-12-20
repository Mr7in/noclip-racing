import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import D from './jaanimae-data.json';
import { kartTrack, gravelMat } from './kart-track.js';
import { SiteGround } from './site-ground.js';
import { canvasTex, box } from './tabasalu.js';
import { carLod, buildStill } from './car.js';
import { TEAMS } from './flags.js';
import { nextIdle } from './idle.js';

// Jaanimäe rallirada (Jaanimäe Ring, Rahula küla, Saku vald): the gravel track of the folk sprints and the youth rally sprint, as it lay in
// 2007 (Martin, 20 Dec 2026), clockwise. The lap is src/kart-track.js; what is this place's own:
//   - the ground: a 2 m grid off the lidar of 2009 and 2013 (src/site-ground.js), because the earth banks between the legs are the track
//   - the way in from the Rahula - Saku road, the service area on the field beside it, the judges' bus with the notice board, the old building in the middle
// Where everything stands: scripts/tracks/jaanimae.py, read off the 2007 orthophoto.
const X = D.ex, SITE = new SiteGround( D.site );
const Base = kartTrack( D, { id: 'jaanimae', name: 'Jaanimäe rallirada', board: 'JAANIMÄE  RALLIRADA', flags: [ 'ee', 't1', 't3', 't7', 't8' ], gw: 14, level: true, site: SITE, tyres: [ 0x2b2b2c, 0x232324, 0x2f2f30, 0xcfcfc8 ], pale: true, rubber: 0.2,
	intro: 'Jaanimäe rallirada: 2 km kruusa, 26 kurvi\nRada on nagu 2007. aasta rahvasprintidel\nNeli ratast rajalt väljas: ring ei loe' } );

const seg = ( x, z, a, b ) => { const dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); return Math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z ); };
const along = ( P, x, z ) => { let d = 1e9; for ( let i = 0; i + 1 < P.length; i ++ ) d = Math.min( d, seg( x, z, P[ i ], P[ i + 1 ] ) ); return d; };
const inside = ( Q, x, z ) => { let c = false; for ( let i = 0, j = Q.length - 1; i < Q.length; j = i ++ ) if ( ( Q[ i ][ 1 ] > z ) !== ( Q[ j ][ 1 ] > z ) && x < ( Q[ j ][ 0 ] - Q[ i ][ 0 ] ) * ( z - Q[ i ][ 1 ] ) / ( Q[ j ][ 1 ] - Q[ i ][ 1 ] ) + Q[ i ][ 0 ] ) c = ! c; return c; };
const PATHS = [ ...X.paths, [ 5, X.lane ] ];
// gravel beside the track: a 1 m raster, made once
const all = [ ...X.pads.flat(), ...PATHS.flatMap( p => p[ 1 ] ) ], GX = Math.floor( Math.min( ...all.map( p => p[ 0 ] ) ) ) - 4, GZ = Math.floor( Math.min( ...all.map( p => p[ 1 ] ) ) ) - 4;
const GW = Math.ceil( Math.max( ...all.map( p => p[ 0 ] ) ) ) + 4 - GX, GH = Math.ceil( Math.max( ...all.map( p => p[ 1 ] ) ) ) + 4 - GZ;
let RAS = null;
function gravelAt( x, z ) {

	const i = Math.floor( x - GX ), j = Math.floor( z - GZ );
	if ( i < 0 || j < 0 || i >= GW || j >= GH ) return false;
	if ( ! RAS ) { RAS = new Uint8Array( GW * GH ); for ( let b = 0; b < GH; b ++ ) for ( let a = 0; a < GW; a ++ ) { const px = GX + a + 0.5, pz = GZ + b + 0.5; if ( X.pads.some( Q => inside( Q, px, pz ) ) || PATHS.some( ( [ w, P ] ) => along( P, px, pz ) < w / 2 ) ) RAS[ b * GW + a ] = 1; } }
	return RAS[ j * GW + i ] === 1;

}
// the service field and the visitors' parking: no map trees, fences or lamps (today there are heaps of soil with bushes)
const FIELD = [ ...X.tents, ...X.vans, ...X.visitors, X.bus, X.toilets ];
const CX = D.P.reduce( ( a, p ) => a + p[ 0 ], 0 ) / D.P.length, CZ = D.P.reduce( ( a, p ) => a + p[ 1 ], 0 ) / D.P.length;
export const jaanimaeClear = ( x, z ) => Math.abs( x - CX ) < 320 && Math.abs( z - CZ ) < 340 && ( SITE.at( x, z ) !== null || gravelAt( x, z ) || FIELD.some( p => Math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < 9 ) );

export class Jaanimae extends Base {

	constructor( world, scene, setEnv ) {

		super( world, scene ); this.setEnv = setEnv;
		world.ownTrees.push( ...X.trees.map( ( [ x, z, r ] ) => [ x, z, r * 2.6, r ] ) ); // in the middle, as on the 2007 photo: the game's own tree models
		// rough grass on the site, and on the fields by the way in that were mown for the cars in 2007 (ploughed on today's map)
		world.sitePaves.push( ( key, arr ) => {

			const m = world.manifest, [ cx, cy ] = key.split( '_' ).map( Number ), x0 = m.gridE + cx * m.chunk - 542000, z0 = 6589000 - m.gridN - cy * m.chunk;
			if ( ! arr || x0 > CX + 400 || x0 + m.chunk < CX - 400 || z0 < CZ - 400 || z0 - m.chunk > CZ + 400 ) return;
			const S = arr.size, f = m.chunk / S;
			for ( let b = 0; b < S; b ++ ) for ( let a = 0; a < S; a ++ ) {

				const x = x0 + ( a + 0.5 ) * f, z = z0 - ( b + 0.5 ) * f;
				if ( SITE.at( x, z ) === null && ! inside( X.mown, x, z ) ) continue;
				const q = b * S + a; arr[ q ] = 1; arr.rgba[ q * 4 ] = 1; arr.rgba[ q * 4 + 1 ] = 1; arr.rgba[ q * 4 + 2 ] = 255;

			}

		} );

	}

	// the map's own driveway to the track is laid here as gravel; its raceway way lies on the lap
	covers( x, z ) { return super.covers( x, z ) || along( X.paths[ 0 ][ 1 ], x, z ) < 4 || gravelAt( x, z ); }
	site( x, z ) { return super.site( x, z ) || gravelAt( x, z ); }
	clear( x, z, m ) { return super.clear( x, z, m ) || jaanimaeClear( x, z ); }
	level( x, z ) { return SITE.at( x, z ) !== null ? 1 : super.level( x, z ); }

	hook() {

		super.hook();
		const W = this.world, surface = W.surface.bind( W );
		W.surface = ( x, z ) => { const s = surface( x, z ); return this.state === 2 && s !== 3 && gravelAt( x, z ) ? 3 : s; };

	}

	update( dt, x, z ) {

		super.update( dt, x, z );
		if ( this.small ) this.small.visible = Math.hypot( x - X.bus[ 0 ], z - X.bus[ 1 ] ) < 380; // the cars and the tents' insides: not drawn from the next village

	}

	async preparePlace() {

		const W = this.world;
		// every chunk under the site first: the ground's classes and the heights at the rim are theirs
		const keys = new Set(); for ( const r of D.site.rows ) for ( const k of [ 0, r.length - 3 ] ) keys.add( [ D.site.x0 + ( r[ 1 ] + k ) * D.site.cell, D.site.z0 - r[ 0 ] * D.site.cell ].map( v => Math.round( v / 60 ) * 60 ).join() );
		const spots = [ ...keys ].map( k => k.split( ',' ).map( Number ) );
		for ( let t = 0; t < 60 && ! spots.every( p => W.roads.rasterAt( p[ 0 ], p[ 1 ] ) && W.gclass.has( SiteGround.key( W, p[ 0 ], p[ 1 ] ) ) ); t ++ ) await new Promise( r => setTimeout( r, 250 ) );
		SITE.settle( W );
		this.state = 2; // (from here world.ground answers with this ground: what follows stands on it. `pending` waits for `done`)

	}

	async buildPlace() {

		this.buildLand(); await nextIdle();
		this.buildGravel(); this.buildOld(); await nextIdle();
		this.buildPaddock(); await nextIdle();
		this.onMask( SITE.maskCells() );
		this.parkCars(); // one at a time, after the race may start
		this.done = true;

	}

	pending( x, z ) { return ! this.done && Math.hypot( x - this.cx, z - this.cz ) < 650; }

	// the grid, and along both edges of the track a strip from the gravel out over the bank (the grid's cells there are left out)
	buildLand() {

		const n = D.P.length, E = [ - 0.3, 0.6, 1.2, 2.3, 3.6 ], T = [], far = ( a, b ) => Math.abs( ( a - b + n + n / 2 ) % n - n / 2 ) > 25;
		const at = ( i, s, e ) => {

			const [ x, z ] = Base.pt( i, s, e ), h = Base.lane( x, z );
			if ( e < 0 ) return [ x, Base.yOf( i, x, z ) - 0.05, z ];
			if ( h && h.e < 0.6 && far( h.i, i ) ) return [ x, Base.yOf( h.i, x, z ) - 0.15, z ]; // under the next leg
			const g = SITE.at( x, z ) ?? this.world.height( x, z ), y = Base.yOf( i, x, z );
			return [ x, e < 1.2 ? y + ( g - y ) * e / 1.2 : g, z ];

		};
		for ( const s of [ 1, - 1 ] ) {

			let A = E.map( e => at( 0, s, e ) );
			for ( let i = 2; i <= n + 1; i += 2 ) {

				const B = E.map( e => at( Math.min( i, n ) % n, s, e ) );
				for ( let k = 0; k + 1 < E.length; k ++ ) s > 0 ? T.push( [ A[ k ], B[ k + 1 ], A[ k + 1 ] ], [ A[ k ], B[ k ], B[ k + 1 ] ] ) : T.push( [ A[ k ], A[ k + 1 ], B[ k + 1 ] ], [ A[ k ], B[ k + 1 ], B[ k ] ] );
				A = B;

			}

		}

		this.land = SITE.build( this.world, ( x, z ) => { const h = Base.lane( x, z ); return !! h && h.e < 0.6; }, T );
		this.scene.add( this.land ); // not in the group: the world's own ground is cut out here, so this one is always drawn

	}

	// a mesh draped over the ground; under the track's own surface where it meets it
	drape( x, z, up ) { const h = Base.lane( x, z ); return this.ground( x, z ) + ( h && h.e < 0 ? - 0.06 : up ); }

	buildGravel() {

		const P = [], U = [], put = ( p, up ) => { P.push( p[ 0 ], this.drape( p[ 0 ], p[ 1 ], up ), p[ 1 ] ); U.push( p[ 0 ] / 6, p[ 1 ] / 6 ); };
		const tri = ( a, b, c, up ) => {

			const d = [ [ a, b, c ], [ b, c, a ], [ c, a, b ] ].sort( ( p, q ) => Math.hypot( q[ 0 ][ 0 ] - q[ 1 ][ 0 ], q[ 0 ][ 1 ] - q[ 1 ][ 1 ] ) - Math.hypot( p[ 0 ][ 0 ] - p[ 1 ][ 0 ], p[ 0 ][ 1 ] - p[ 1 ][ 1 ] ) )[ 0 ], [ p, q, r ] = d;
			if ( Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) > 2.2 ) { const m = [ ( p[ 0 ] + q[ 0 ] ) / 2, ( p[ 1 ] + q[ 1 ] ) / 2 ]; tri( p, m, r, up ); tri( m, q, r, up ); return; }
			const cw = ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( c[ 0 ] - a[ 0 ] ) > 0; // seen from above
			put( a, up ); put( cw ? c : b, up ); put( cw ? b : c, up );

		};
		for ( const Q of X.pads ) for ( const [ i, j, k ] of THREE.ShapeUtils.triangulateShape( Q.map( p => new THREE.Vector2( ...p ) ), [] ) ) tri( Q[ i ], Q[ j ], Q[ k ], 0.05 );
		for ( const [ w, L ] of PATHS ) {

			// points every 2 m, with the direction at each; two halves across so a lane follows the ground
			const S = []; for ( let i = 0; i + 1 < L.length; i ++ ) { const l = Math.hypot( L[ i + 1 ][ 0 ] - L[ i ][ 0 ], L[ i + 1 ][ 1 ] - L[ i ][ 1 ] ), c = Math.ceil( l / 2 ); for ( let q = 0; q < c; q ++ ) S.push( [ 0, 1 ].map( k => L[ i ][ k ] + ( L[ i + 1 ][ k ] - L[ i ][ k ] ) * q / c ) ); } S.push( L[ L.length - 1 ] );
			const R = S.map( ( p, i ) => { const a = S[ Math.max( 0, i - 2 ) ], b = S[ Math.min( S.length - 1, i + 2 ) ], d = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1, nx = ( b[ 1 ] - a[ 1 ] ) / d, nz = - ( b[ 0 ] - a[ 0 ] ) / d; return [ - 0.5, 0, 0.5 ].map( o => [ p[ 0 ] + nx * o * w, p[ 1 ] + nz * o * w ] ); } );
			for ( let i = 0; i + 1 < R.length; i ++ ) for ( let k = 0; k < 2; k ++ ) { tri( R[ i ][ k ], R[ i + 1 ][ k ], R[ i + 1 ][ k + 1 ], 0.04 ); tri( R[ i ][ k ], R[ i + 1 ][ k + 1 ], R[ i ][ k + 1 ], 0.04 ); }

		}

		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( P.map( ( _, k ) => k % 3 === 1 ? 1 : 0 ), 3 ) );
		this.add( g, gravelMat( true ), false, 1 );

	}

	// parts in a local frame ( x across, z ahead ) turned and set down
	set( parts, x, z, yaw, y = this.ground( x, z ) ) { return mergeGeometries( parts ).rotateY( yaw ).translate( x, y, z ); }

	// the old building in the middle: what was left of it in 2007
	buildOld() {

		const out = [];
		for ( const [ ax, az, bx, bz, h, t ] of X.walls ) {

			const len = Math.hypot( bx - ax, bz - az ), yaw = Math.atan2( bx - ax, bz - az ), N = Math.max( 1, Math.round( len / 5 ) ), s = Math.sin( yaw ), c = Math.cos( yaw );
			for ( let k = 0; k < N; k ++ ) { // in panels, each on its own ground, the tops uneven as a ruin's

				const m = ( k + 0.5 ) * len / N, x = ax + s * m, z = az + c * m, y = this.ground( x, z ), hh = h * ( 0.82 + 0.18 * Math.abs( Math.sin( k * 2.7 + ax ) ) );
				out.push( this.set( [ box( t, hh + 0.8, len / N - 0.04, 0, hh / 2 - 0.4, 0, k % 2 ? 0xc2beb1 : 0xb5b1a4 ), box( t + 0.1, 0.12, len / N - 0.04, 0, hh, 0, 0xa5a195 ) ], x, z, yaw, y ) );
				for ( let q = - len / N / 2; q <= len / N / 2; q += 0.8 ) this.post( x + s * q, z + c * q, y, hh, 0.4 );

			}

		}

		{ const [ x, z, yaw, l, w, h ] = X.shed, s = Math.sin( yaw ), c = Math.cos( yaw ), y = this.ground( x, z );
			out.push( this.set( [ box( w, h + 0.6, l, 0, h / 2 - 0.3, 0, 0xcfc8b6 ), box( w + 0.7, 0.16, l + 0.8, 0, h + 0.06, 0, 0xa9bccb ), box( 0.06, 2.1, 2.4, w / 2 + 0.02, 1.05, - 2, 0x6b4a33 ), box( 0.06, 0.8, 1.2, w / 2 + 0.02, 1.7, 2, 0x22303a ) ], x, z, yaw, y ) );
			for ( let q = - l / 2 + 1; q <= l / 2 - 0.9; q += 1.2 ) for ( const o of [ - 1, 1 ] ) this.post( x + s * q + c * o, z + c * q - s * o, y, h, 1.3 ); }
		this.add( mergeGeometries( out ), new THREE.MeshLambertMaterial( { vertexColors: true, emissive: 0x2b2a26 } ), true ); // (its shaded side read black)
		// the concrete floor between the walls
		const F = X.floor, P = []; for ( const [ a, b, c ] of THREE.ShapeUtils.triangulateShape( F.map( p => new THREE.Vector2( ...p ) ), [] ) ) P.push( ...[ a, c, b ].flatMap( k => [ F[ k ][ 0 ], this.ground( ...F[ k ] ) + 0.1, F[ k ][ 1 ] ] ) );
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.computeVertexNormals(); this.add( g, new THREE.MeshLambertMaterial( { color: 0x9c9a92, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 } ), false, 1 );

	}

	// the service area, the judges' bus and what stands by the start
	buildPaddock() {

		const G = this.small = new THREE.Group(), parts = [], R = TEAMS.length, names = []; this.group.add( G );
		const mesh = ( g, m, cast ) => { const o = new THREE.Mesh( g, m ); o.castShadow = cast; o.receiveShadow = true; o.userData.sh = 1; G.add( o ); return o; };
		const label = ( w, h, ti, x, y, z, ry, at ) => { const f = new THREE.PlaneGeometry( w, h ), uv = f.attributes.uv; for ( let k = 0; k < 4; k ++ ) uv.setY( k, k < 2 ? 1 - ti / R : 1 - ( ti + 1 ) / R ); f.rotateY( ry ); f.translate( x, y, z ); f.rotateY( at[ 2 ] ); f.translate( at[ 0 ], at[ 3 ], at[ 1 ] ); names.push( f ); };
		X.tents.forEach( ( [ x, z, yaw, ti ] ) => {

			const T = TEAMS[ ti ], y = this.ground( x, z ), w = 4.4, d = 6, g = [], s = Math.sin( yaw ), c = Math.cos( yaw ), L2 = ( a, b ) => [ x + c * a + s * b, z - s * a + c * b ];
			const tint = ( q, color ) => { const C = new THREE.Color( color ), a = new Float32Array( q.attributes.position.count * 3 ); for ( let i = 0; i < a.length; i += 3 ) { a[ i ] = C.r; a[ i + 1 ] = C.g; a[ i + 2 ] = C.b; } q.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); q.deleteAttribute( 'uv' ); return q; };
			const roof = new THREE.ConeGeometry( 1, 0.7, 4, 1 ).toNonIndexed(); roof.rotateY( Math.PI / 4 ); roof.scale( w / 1.4142, 1, d / 1.4142 ); roof.translate( 0, 2.95, 0 ); g.push( tint( roof, T.a ) );
			for ( const sx of [ - 1, 1 ] ) for ( const sz of [ - 1, 1 ] ) { g.push( box( 0.07, 2.9, 0.07, sx * w / 2, 1.15, sz * d / 2, 0xb9bcc0 ) ); this.post( ...L2( sx * w / 2, sz * d / 2 ), y, 2.6, 0.12 ); }
			g.push( box( w, 0.34, 0.04, 0, 2.43, - d / 2, T.a ), box( 0.04, 0.34, d, - w / 2, 2.43, 0, T.a ), box( 0.04, 0.34, d, w / 2, 2.43, 0, T.a ), box( w, 2.5, 0.03, 0, 1.0, - d / 2 + 0.02, 0xeeeeea ) );
			g.push( box( w - 0.1, 0.05, d - 0.1, 0, 0.05, 0, 0x2f5f9a ) ); // the fluid-proof mat every car had to stand on (regulations 2007, 3.6)
			g.push( box( 0.95, 1.1, 0.5, - w / 2 + 0.7, 0.58, - d / 2 + 0.45, 0xc3231c ), box( 1.3, 0.05, 0.6, w / 2 - 0.85, 0.82, - d / 2 + 0.45, 0x8a6a46 ) ); for ( let k = 0; k < 3; k ++ ) g.push( box( 0.62, 0.2, 0.62, w / 2 - 0.5, 0.16 + k * 0.22, d / 2 - 0.8, 0x18181a ) );
			for ( let k = - 1.5; k <= 1.5; k ++ ) this.post( ...L2( k, - d / 2 ), y, 2.2, 0.5 );
			parts.push( this.set( g, x, z, yaw, y ) ); label( w - 0.1, 0.32, ti, 0, 2.43, d / 2 + 0.03, 0, [ x, z, yaw, y ] );

		} );
		X.vans.forEach( ( [ x, z, yaw, k ] ) => { // a van with a car trailer behind it, as the folk sprints came

			const y = this.ground( x, z ), s = Math.sin( yaw ), c = Math.cos( yaw ), P = [ 0xf1f1ee, 0x2a4c8c, 0xd9d9d3, 0x8f1f1c, 0xf1f1ee ][ k % 5 ];
			const g = [ box( 2.0, 1.85, 3.7, 0, 1.4, 1.1, P ), box( 1.95, 1.0, 1.1, 0, 0.98, 3.4, P ), box( 1.8, 0.75, 0.08, 0, 1.85, 2.98, 0x14202c ), box( 2.02, 0.5, 0.8, 0, 1.9, 2.4, 0x14202c ), box( 2.04, 0.3, 4.9, 0, 0.5, 1.5, 0x2b2d31 ), box( 0.08, 0.08, 1.2, 0, 0.5, - 1.3, 0x74777c ) ];
			for ( const zz of [ 0, 3.1 ] ) for ( const a of [ - 1, 1 ] ) g.push( box( 0.22, 0.68, 0.68, a * 0.93, 0.34, zz, 0x151517 ) );
			g.push( box( 2.1, 0.1, 4.3, 0, 0.55, - 4, 0x9a9da1 ) ); for ( const zz of [ - 4.5, - 3.8 ] ) for ( const a of [ - 1, 1 ] ) g.push( box( 0.2, 0.55, 0.55, a * 1.12, 0.28, zz, 0x151517 ) );
			parts.push( this.set( g, x, z, yaw, y ) ); for ( let t = - 5.8; t <= 3.6; t += 1.2 ) this.post( x + s * t, z + c * t, y, t < - 1.5 ? 0.9 : 2.2, 1.0 );

		} );
		{ const [ x, z, yaw ] = X.toilets, y = this.ground( x, z ), s = Math.sin( yaw ), c = Math.cos( yaw ), g = []; for ( const a of [ - 0.75, 0.75 ] ) { g.push( box( 1.15, 2.5, 1.15, a, 1.0, 0, 0x2f6fa8 ), box( 1.2, 0.12, 1.2, a, 2.28, 0, 0xe9ebed ), box( 0.8, 1.9, 0.04, a, 1.05, 0.59, 0x3f86c4 ) ); this.post( x + c * a, z - s * a, y, 2.3, 0.65 ); } parts.push( this.set( g, x, z, yaw, y ) ); }
		{ const [ x, z, yaw ] = X.cabin, y = this.ground( x, z ), s = Math.sin( yaw ), c = Math.cos( yaw ); // the timekeepers' cabin, its window on the line
			parts.push( this.set( [ box( 3.6, 2.9, 2.3, 0, 1.15, 0, 0xd9d4c4 ), box( 3.8, 0.12, 2.5, 0, 2.66, 0, 0x55575b ), box( 2.0, 0.9, 0.05, 0, 1.6, 1.17, 0x14202c ), box( 2.2, 0.07, 0.5, 0, 1.12, 1.4, 0x8a6a46 ) ], x, z, yaw, y ) );
			for ( const a of [ - 1.1, 0, 1.1 ] ) this.post( x + c * a, z - s * a, y, 2.7, 1.1 ); }
		mesh( mergeGeometries( parts ), this.mats.vcs, true );
		const atlas = canvasTex( 1024, 64 * R, ( q, w ) => TEAMS.forEach( ( T, i ) => { q.fillStyle = T.a; q.fillRect( 0, i * 64, w, 64 ); q.fillStyle = T.b; q.font = 'bold 44px Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText( T.name, w / 2, i * 64 + 34 ); } ) );
		mesh( mergeGeometries( names ), new THREE.MeshLambertMaterial( { map: atlas } ), false );
		// signs: 30 km/h at the service area (regulations 2007), the notice board by the judges' bus, the board at the road
		const sign = ( [ x, z, yaw ], w, h, up, W, H, draw ) => {

			const y = this.ground( x, z ), s = Math.sin( yaw ), c = Math.cos( yaw ), m = new THREE.Mesh( new THREE.PlaneGeometry( w, h ), new THREE.MeshLambertMaterial( { map: canvasTex( W, H, draw ), transparent: w === h } ) );
			m.position.set( x + s * 0.06, y + up, z + c * 0.06 ); m.rotation.y = yaw; m.userData.sh = 1; G.add( m );
			const legs = w < 1 ? [ 0 ] : [ - w / 2 + 0.1, w / 2 - 0.1 ]; mesh( this.set( [ ...legs.map( a => box( 0.08, up + h / 2 + 0.3, 0.08, a, ( up + h / 2 ) / 2 - 0.15, 0, 0x74777c ) ), ...( w === h ? [] : [ box( w, h, 0.04, 0, up, 0.02, 0x55575b ) ] ) ], x, z, yaw, y ), this.mats.vcs, true );
			for ( const a of legs ) this.post( x + c * a, z - s * a, y, 2, 0.08 );

		};
		sign( X.sign30, 0.7, 0.7, 2.1, 128, 128, ( q, w ) => { q.beginPath(); q.arc( 64, 64, 62, 0, 7 ); q.fillStyle = '#c8102e'; q.fill(); q.beginPath(); q.arc( 64, 64, 48, 0, 7 ); q.fillStyle = '#f6f6f2'; q.fill(); q.fillStyle = '#16181c'; q.font = 'bold 58px Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText( '30', w / 2, 68 ); } );
		sign( X.board, 3.2, 1.0, 1.7, 512, 160, ( q, w, h ) => { q.fillStyle = '#f3f3ef'; q.fillRect( 0, 0, w, h ); q.fillStyle = '#1f7a3a'; q.fillRect( 0, 0, w, 14 ); q.fillRect( 0, h - 14, w, 14 ); q.fillStyle = '#16181c'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = 'bold 58px Arial'; q.fillText( 'JAANIMÄE', w / 2, 58 ); q.font = 'bold 38px Arial'; q.fillText( 'RALLIRADA', w / 2, 112 ); } );
		const [ bx, bz, byaw ] = X.bus, by = this.ground( bx, bz ), bs = Math.sin( byaw ), bc = Math.cos( byaw );
		const N = D.P.length; // the lap drawn small on the notice board
		sign( [ bx + bc * 2.6 + bs * 2, bz - bs * 2.6 + bc * 2, byaw + Math.PI / 2 ], 1.8, 1.2, 1.5, 384, 256, ( q, w, h ) => {

			q.fillStyle = '#e9e6da'; q.fillRect( 0, 0, w, h ); q.fillStyle = '#16181c'; q.font = 'bold 24px Arial'; q.fillText( 'TEADETETAHVEL', 16, 32 ); q.fillStyle = '#fff'; q.fillRect( 16, 46, 170, 196 ); for ( const y of [ 46, 148 ] ) q.fillRect( 202, y, 166, 94 );
			q.strokeStyle = '#8f1f1c'; q.lineWidth = 3; q.beginPath(); for ( let i = 0; i <= N; i += 6 ) { const p = D.P[ i % N ]; q.lineTo( 101 + ( p[ 0 ] - CX ) * 0.6, 146 + ( p[ 1 ] - CZ ) * 0.6 ); } q.stroke();
			q.fillStyle = '#9a9da1'; for ( const y of [ 46, 148 ] ) for ( let k = 0; k < 7; k ++ ) q.fillRect( 212, y + 12 + k * 11, 90 + ( k * 37 ) % 55, 4 );

		} );
		{ // an old white coach with a blue band
			const g = [ box( 2.5, 2.35, 11.6, 0, 1.75, 0, 0xeceae2 ), box( 2.3, 0.16, 11.2, 0, 3.0, 0, 0xd8d6ce ), box( 2.54, 0.34, 11.5, 0, 1.25, 0, 0x2a4c8c ), box( 2.46, 0.3, 11.4, 0, 0.5, 0, 0x2b2d31 ) ];
			for ( const a of [ - 1, 1 ] ) { for ( let k = 0; k < 7; k ++ ) g.push( box( 0.03, 0.85, 1.32, a * 1.26, 2.2, - 4.75 + k * 1.45, 0x1d2a36 ) ); for ( const zz of [ 3.6, - 3.1 ] ) g.push( box( 0.34, 1.0, 1.0, a * 1.1, 0.5, zz, 0x151517 ), box( 0.36, 0.42, 0.42, a * 1.1, 0.5, zz, 0x9a9da1 ) ); g.push( box( 0.4, 0.2, 0.05, a * 0.85, 0.9, 5.82, 0xf6f3d8 ), box( 0.3, 0.3, 0.05, a * 0.95, 1.0, - 5.82, 0x9c1c16 ) ); }
			g.push( box( 2.25, 1.1, 0.05, 0, 2.15, 5.81, 0x1d2a36 ), box( 2.1, 0.8, 0.05, 0, 2.25, - 5.81, 0x1d2a36 ), box( 0.03, 2.0, 0.85, 1.27, 1.45, 5.0, 0x2c3a46 ), box( 2.4, 0.3, 0.2, 0, 0.5, 5.85, 0x55575b ) );
			mesh( this.set( g, bx, bz, byaw, by ), new THREE.MeshLambertMaterial( { vertexColors: true, emissive: 0x1c1c1a } ), true );
		}
		for ( let t = - 5.4; t <= 5.4; t += 1.2 ) this.post( bx + bs * t, bz + bc * t, by, 3.2, 1.15 );

	}

	async parkCars() {

		const put = async ( id, x, z, yaw, color ) => {

			if ( ! await carLod( id ) ) return;
			const c = buildStill( id, color ); if ( this.setEnv ) this.setEnv( c );
			const y = this.ground( x, z ), fx = Math.sin( yaw ), fz = Math.cos( yaw );
			c.root.position.set( x, y + 0.6, z ); c.root.rotation.y = yaw; c.shadow.visible = false; this.small.add( c.root );
			for ( const s of [ - 1.5, - 0.5, 0.5, 1.5 ] ) this.post( x + fx * s, z + fz * s, y, 1.4, 0.55 );
			await nextIdle();

		};
		const RALLY = [ 'golf2', 'rally', 'sierra', 'coupe', 'evo', 'zx', 'golf2', 'porsche', 'touring', 'm3e36' ], VIS = [ 'golf2', 'zx', 'touring', 'm3e36', 'coupe', 'rs2', 'golf2' ], PAINT = [ '#8f1f1c', 0, '#2a4c8c', '#c9ccd0', 0, '#1f4a2c', '#d8d4c6' ];
		for ( let k = 0; k < X.tents.length; k ++ ) { const [ x, z, yaw ] = X.tents[ k ]; if ( k % 5 !== 4 ) await put( RALLY[ k ], x + Math.sin( yaw ) * 0.5, z + Math.cos( yaw ) * 0.5, yaw, 0 ); }
		for ( let k = 0; k < X.visitors.length; k ++ ) await put( VIS[ k ], ...X.visitors[ k ], PAINT[ k ] );

	}

}
