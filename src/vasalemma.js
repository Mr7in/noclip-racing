import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import D from './vasalemma-data.json';
import { kartTrack, gravelMat } from './kart-track.js';
import { SiteGround } from './site-ground.js';
import { canvasTex, box } from './tabasalu.js';
import { carLod, buildStill } from './car.js';
import { TEAMS } from './flags.js';
import { nextIdle } from './idle.js';

// Vasalemma rallikrossirada (Vasalemma alevik, Lääne-Harju vald): Estonia's old rallycross track round the lakes of a limestone quarry (Martin, 20 Dec
// 2026), the layout of the championship round of August 2021, anticlockwise. The lap is src/kart-track.js; what is this place's own:
//   - the ground beside the track (src/site-ground.js, lidar): the causeway between the lakes is narrower than the game's 5 m terrain can draw
//   - the joker lap round the rocks at marshals' post 2: a gravel lane of its own; a lap through it counts, it is not compulsory
//   - the seven marshals' posts, the service park north of the road, the secretariat's cabin, the tower at the line
// Where everything is: scripts/tracks/vasalemma.py.
const X = D.ex, SITE = new SiteGround( D.site );
const Base = kartTrack( D, { id: 'vasalemma', name: 'Vasalemma rallikross', board: 'VASALEMMA  RALLIKROSS', flags: [ 'ee', 't0', 't2', 't4', 't6', 't8' ], gw: 16, level: true, site: SITE, pale: true, rubber: 0.35, tyreRows: [ [ 0xe9e9e4, 0xb3261e ], [ 0xe9e9e4, 0xb3261e, 0xe9e9e4, 0xb3261e, 0x1b1b1c, 0xb3261e, 0xe9e9e4, 0x1b1b1c ] ], // red and white; every other row with black ones among them (Martin)
	intro: 'Vasalemma rallikrossirada: 1,4 km, asfalt ja kruus\nKaks hüpet, start järvede vahel tammil\nJokker on lubatud, aga pikem\nNeli ratast rajalt väljas: ring ei loe' } );

const seg = ( x, z, a, b ) => { const dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); return Math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z ); };
const along = ( P, x, z ) => { let d = 1e9; for ( let i = 0; i + 1 < P.length; i ++ ) d = Math.min( d, seg( x, z, P[ i ], P[ i + 1 ] ) ); return d; };
// the joker's line, rounded ( Catmull-Rom, 4 points a stretch )
const JOKER = new THREE.CatmullRomCurve3( X.joker.map( p => new THREE.Vector3( p[ 0 ], 0, p[ 1 ] ) ) ).getPoints( X.joker.length * 4 ).map( p => [ p.x, p.z ] );
const PATHS = [ [ X.jw, JOKER ] ];
const box2 = ( P, m ) => [ Math.min( ...P.map( p => p[ 0 ] ) ) - m, Math.max( ...P.map( p => p[ 0 ] ) ) + m, Math.min( ...P.map( p => p[ 1 ] ) ) - m, Math.max( ...P.map( p => p[ 1 ] ) ) + m ];
const JB = box2( JOKER, 8 ), inB = ( B, x, z ) => x > B[ 0 ] && x < B[ 1 ] && z > B[ 2 ] && z < B[ 3 ];
const gravelAt = ( x, z ) => inB( JB, x, z ) && along( JOKER, x, z ) < X.jw / 2;
const FIELD = [ ...X.tents, ...X.visitors, X.cabin, X.tower, X.board, ...X.kp ], FB = box2( FIELD, 10 );
const CX = D.P.reduce( ( a, p ) => a + p[ 0 ], 0 ) / D.P.length, CZ = D.P.reduce( ( a, p ) => a + p[ 1 ], 0 ) / D.P.length;
export const vasalemmaClear = ( x, z ) => Math.abs( x - CX ) < 360 && Math.abs( z - CZ ) < 420 && ( ( h => !! h && h.e < 4 )( Base.lane( x, z ) ) || inB( JB, x, z ) && along( JOKER, x, z ) < X.jw / 2 + 2 || inB( FB, x, z ) && FIELD.some( p => Math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < 7 ) );

export class Vasalemma extends Base {

	constructor( world, scene, setEnv ) {

		super( world, scene ); this.setEnv = setEnv;
		// bare limestone and gravel where the 2016 photo has it (the map has lawn round the whole quarry): class 14, limestone dust
		const B = box2( X.rock.flatMap( r => { const o = []; for ( let k = 0; k < r.length; k += 2 ) o.push( [ r[ k ], r[ k + 1 ] ] ); return o; } ), 0 );
		world.sitePaves.push( ( key, arr ) => {

			const m = world.manifest, [ cx, cy ] = key.split( '_' ).map( Number ), x0 = m.gridE + cx * m.chunk - 542000, z0 = 6589000 - m.gridN - cy * m.chunk;
			if ( ! arr || x0 > B[ 1 ] || x0 + m.chunk < B[ 0 ] || z0 < B[ 2 ] || z0 - m.chunk > B[ 3 ] ) return;
			const S = arr.size, f = m.chunk / S;
			for ( let b = 0; b < S; b ++ ) { // a scan line at a time: where the outlines cross it, sorted; inside between each pair

				const z = z0 - ( b + 0.5 ) * f, cut = [];
				for ( const r of X.rock ) for ( let i = 0, j = r.length - 2; i < r.length; j = i, i += 2 ) if ( ( r[ i + 1 ] > z ) !== ( r[ j + 1 ] > z ) ) cut.push( ( r[ j ] - r[ i ] ) * ( z - r[ i + 1 ] ) / ( r[ j + 1 ] - r[ i + 1 ] ) + r[ i ] );
				cut.sort( ( p, q ) => p - q );
				for ( let c = 0; c + 1 < cut.length; c += 2 ) for ( let a = Math.max( 0, Math.ceil( ( cut[ c ] - x0 ) / f - 0.5 ) ); a < S && x0 + ( a + 0.5 ) * f < cut[ c + 1 ]; a ++ ) {

					const q = b * S + a; if ( arr[ q ] === 6 ) continue; // (asphalt stays)
					arr[ q ] = 14; arr.rgba[ q * 4 ] = 14; arr.rgba[ q * 4 + 1 ] = 14; arr.rgba[ q * 4 + 2 ] = 255;

				}

			}

		} );

	}

	covers( x, z ) { return super.covers( x, z ) || gravelAt( x, z ); }
	site( x, z ) { return super.site( x, z ) || gravelAt( x, z ); }
	clear( x, z, m ) { return super.clear( x, z, m ) || vasalemmaClear( x, z ); }
	level( x, z ) { return SITE.at( x, z ) !== null ? 1 : super.level( x, z ); }
	off( v ) { return ! gravelAt( v.pos.x, v.pos.z ) && super.off( v ); } // the joker is part of the track

	hook() {

		super.hook();
		const W = this.world, surface = W.surface.bind( W );
		W.surface = ( x, z ) => { const s = surface( x, z ); return this.state === 2 && s !== 3 && gravelAt( x, z ) && ! this.onTrack( x, z ) ? 3 : s; };

	}

	update( dt, x, z ) {

		super.update( dt, x, z );
		if ( this.small ) this.small.visible = Math.hypot( x - CX, z - CZ ) < 620; // the service park's things: not drawn from the next village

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
		this.buildGravel(); await nextIdle();
		this.buildPaddock(); await nextIdle();
		this.onMask( SITE.maskCells() );
		this.parkCars(); // one at a time, after the race may start
		this.done = true;

	}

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


	pending( x, z ) { return ! this.done && Math.hypot( x - this.cx, z - this.cz ) < 650; }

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

	// the service park, the marshals' posts, the cabin and the tower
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
		// the secretariat by the pre-start, the timekeepers' tower at the line
		for ( const [ q, up ] of [ [ X.cabin, 0 ], [ X.tower, 2.6 ] ] ) {

			const [ x, z, yaw ] = q, y = this.ground( x, z ), s = Math.sin( yaw ), c = Math.cos( yaw ), g = [ box( 3.6, 2.6, 2.3, 0, 1.3 + up, 0, 0xd9d4c4 ), box( 3.8, 0.12, 2.5, 0, 2.66 + up, 0, 0x55575b ), box( 2.4, 0.9, 0.05, 0, 1.6 + up, 1.17, 0x14202c ) ];
			if ( up ) for ( const a of [ - 1.6, 1.6 ] ) for ( const b of [ - 1, 1 ] ) g.push( box( 0.14, up + 0.6, 0.14, a, up / 2 - 0.3, b, 0x74777c ) );
			else g.push( box( 3.6, 0.5, 2.3, 0, - 0.2, 0, 0x55575b ) );
			parts.push( this.set( g, x, z, yaw, y ) ); for ( const a of [ - 1.1, 0, 1.1 ] ) this.post( x + c * a, z - s * a, y, 2.7 + up, 1.1 );

		}
		// a marshals' post: a low stand with a rail, the number board on it
		X.kp.forEach( ( [ x, z, yaw ], k ) => {

			const y = this.ground( x, z ), s = Math.sin( yaw ), c = Math.cos( yaw ), g = [ box( 1.8, 0.9, 1.3, 0, 0.25, 0, 0x8a6a46 ), box( 1.8, 0.06, 0.06, 0, 1.65, 0.6, 0xc9ccd0 ) ];
			for ( const a of [ - 0.87, 0.87 ] ) g.push( box( 0.06, 1.0, 0.06, a, 1.2, 0.6, 0xc9ccd0 ) );
			parts.push( this.set( g, x, z, yaw, y ) ); this.post( x, z, y, 1.4, 0.8 );
			const m = new THREE.Mesh( new THREE.PlaneGeometry( 1.0, 0.6 ), new THREE.MeshLambertMaterial( { map: canvasTex( 160, 96, ( q, w, h ) => { q.fillStyle = '#f3f3ef'; q.fillRect( 0, 0, w, h ); q.strokeStyle = '#16181c'; q.lineWidth = 6; q.strokeRect( 3, 3, w - 6, h - 6 ); q.fillStyle = '#16181c'; q.font = 'bold 58px Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText( 'KP' + ( k + 1 ), w / 2, h / 2 + 4 ); } ) } ) );
			m.position.set( x + s * 0.68, y + 1.25, z + c * 0.68 ); m.rotation.y = yaw; m.userData.sh = 1; G.add( m );

		} );
		mesh( mergeGeometries( parts ), this.mats.vcs, true );
		const atlas = canvasTex( 1024, 64 * R, ( q, w ) => TEAMS.forEach( ( T, i ) => { q.fillStyle = T.a; q.fillRect( 0, i * 64, w, 64 ); q.fillStyle = T.b; q.font = 'bold 44px Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText( T.name, w / 2, i * 64 + 34 ); } ) );
		mesh( mergeGeometries( names ), new THREE.MeshLambertMaterial( { map: atlas } ), false );
		const sign = ( [ x, z, yaw ], w, h, up, W, H, draw ) => {

			const y = this.ground( x, z ), s = Math.sin( yaw ), c = Math.cos( yaw ), m = new THREE.Mesh( new THREE.PlaneGeometry( w, h ), new THREE.MeshLambertMaterial( { map: canvasTex( W, H, draw ), transparent: w === h } ) );
			m.position.set( x + s * 0.06, y + up, z + c * 0.06 ); m.rotation.y = yaw; m.userData.sh = 1; G.add( m );
			const legs = w < 1 ? [ 0 ] : [ - w / 2 + 0.1, w / 2 - 0.1 ]; mesh( this.set( [ ...legs.map( a => box( 0.08, up + h / 2 + 0.3, 0.08, a, ( up + h / 2 ) / 2 - 0.15, 0, 0x74777c ) ), ...( w === h ? [] : [ box( w, h, 0.04, 0, up, 0.02, 0x55575b ) ] ) ], x, z, yaw, y ), this.mats.vcs, true );
			for ( const a of legs ) this.post( x + c * a, z - s * a, y, 2, 0.08 );

		};
		sign( X.board, 3.4, 1.0, 1.7, 544, 160, ( q, w, h ) => { q.fillStyle = '#f3f3ef'; q.fillRect( 0, 0, w, h ); q.fillStyle = '#c8102e'; q.fillRect( 0, 0, w, 14 ); q.fillRect( 0, h - 14, w, 14 ); q.fillStyle = '#16181c'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = 'bold 58px Arial'; q.fillText( 'VASALEMMA', w / 2, 58 ); q.font = 'bold 38px Arial'; q.fillText( 'RALLIKROSSIRADA', w / 2, 112 ); } );
		// where the joker leaves the track
		const [ a, b ] = [ JOKER[ 8 ], JOKER[ 10 ] ], yj = Math.atan2( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ), nx = Math.cos( yj ), nz = - Math.sin( yj ), o = X.jw / 2 + 1.2;
		const at = [ 1, - 1 ].map( s => [ a[ 0 ] + nx * o * s, a[ 1 ] + nz * o * s ] ).sort( ( p, q ) => ( h => h ? h.e : 99 )( Base.lane( ...q ) ) - ( h => h ? h.e : 99 )( Base.lane( ...p ) ) )[ 0 ];
		sign( [ ...at, yj ], 1.8, 0.6, 1.5, 288, 96, ( q, w, h ) => { q.fillStyle = '#1f7a3a'; q.fillRect( 0, 0, w, h ); q.fillStyle = '#f6f6f2'; q.font = 'bold 60px Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText( 'JOKKER', w / 2, h / 2 + 4 ); } );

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
		const RALLY = [ 'golf2', 'rally', 'sierra', 'coupe', 'evo', 'zx', 'golf2', 'touring', 'm3e36', 'rally' ], VIS = [ 'golf2', 'zx', 'touring', 'm3e36', 'coupe', 'rs2', 'golf2', 'sierra' ], PAINT = [ '#8f1f1c', 0, '#2a4c8c', '#c9ccd0', 0, '#1f4a2c', '#d8d4c6', 0 ];
		for ( let k = 0; k < X.tents.length; k ++ ) { const [ x, z, yaw ] = X.tents[ k ]; if ( k % 5 !== 4 ) await put( RALLY[ k % RALLY.length ], x + Math.sin( yaw ) * 0.5, z + Math.cos( yaw ) * 0.5, yaw, 0 ); }
		for ( let k = 0; k < X.visitors.length; k ++ ) await put( VIS[ k % 8 ], ...X.visitors[ k ], PAINT[ k % 8 ] );

	}

}
